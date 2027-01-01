import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { safeParseJson } from '../lib/httpSafe';

const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let inFlightScriptPromise: Promise<boolean> | null = null;

/**
 * Helper to dynamically load Razorpay Checkout Script with deduplication & timeout.
 */
export function loadRazorpayScript(timeoutMs = 12000): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as any).Razorpay) return Promise.resolve(true);
  if (inFlightScriptPromise) return inFlightScriptPromise;

  inFlightScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    );
    if (existing && existing.dataset.failed === 'true') {
      existing.remove();
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      script.dataset.failed = 'true';
      inFlightScriptPromise = null;
      resolve(false);
    }, timeoutMs);

    script.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      inFlightScriptPromise = null;
      resolve(Boolean((window as any).Razorpay));
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      script.dataset.failed = 'true';
      inFlightScriptPromise = null;
      resolve(false);
    };

    document.body.appendChild(script);
  });

  return inFlightScriptPromise;
}

export interface RazorpayOptions {
  key: string;
  order_id?: string;
  subscription_id?: string;
  name: string;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  handler: (response: any) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

export interface InitiatePaymentParams {
  planId: 'starter' | 'growth' | 'enterprise';
  planName: string;
  businessId?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  onSuccess: (paymentId: string, subscriptionId: string) => void;
  onError: (errorMsg: string) => void;
}

/**
 * Initiates Razorpay checkout powered by Supabase Edge Functions backend
 */
export async function initiateRazorpayPayment(params: InitiatePaymentParams): Promise<void> {
  const isLoaded = await loadRazorpayScript();
  if (!isLoaded) {
    params.onError('Payment checkout failed to load. Please check your internet connection.');
    return;
  }

  try {
    let paymentData: any = null;
    const planAmount = params.planId === 'starter' ? 99 : 499;

    // 1. Primary: Use Supabase Edge Function (razorpay-subscription for recurring plans)
    if (isSupabaseConfigured) {
      try {
        const { data: subData, error: subErr } = await supabase.functions.invoke('razorpay-subscription', {
          body: {
            plan: params.planId,
            businessId: params.businessId || 'default_biz',
            customerEmail: params.customerEmail,
            customerPhone: params.customerPhone,
          },
        });

        if (!subErr && (subData?.subscriptionId || subData?.id)) {
          paymentData = {
            ...subData,
            isSubscription: true,
            id: subData.subscriptionId || subData.id,
          };
        } else if (subErr) {
          console.warn('[Supabase Edge Function razorpay-subscription]:', subErr);
        }
      } catch (e) {
        console.warn('Error invoking Supabase razorpay-subscription:', e);
      }
    }

    // 2. Secondary: Fallback to Supabase Edge Function (razorpay-order) if subscription unavailable
    if (!paymentData && isSupabaseConfigured) {
      try {
        const { data: edgeData, error: edgeErr } = await supabase.functions.invoke('razorpay-order', {
          body: {
            plan: params.planId,
            amount: planAmount,
            businessId: params.businessId || 'default_biz',
          },
        });

        if (!edgeErr && edgeData?.id) {
          paymentData = { ...edgeData, isSubscription: false };
        } else if (edgeErr) {
          console.warn('[Supabase Edge Function razorpay-order]:', edgeErr);
        }
      } catch (e) {
        console.warn('Error invoking Supabase razorpay-order:', e);
      }
    }

    // 3. Fallback: Use Vercel Serverless Function (/api/razorpay/create-subscription or create-order)
    if (!paymentData) {
      const authHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isSupabaseConfigured) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          authHeaders.Authorization = `Bearer ${session.access_token}`;
        }
      }

      try {
        const subRes = await fetch('/api/razorpay/create-subscription', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            plan: params.planId,
            businessId: params.businessId || 'default_biz',
          }),
        });

        if (subRes.ok) {
          const parsedSub = await safeParseJson(subRes);
          if (parsedSub.data?.id) {
            paymentData = { ...parsedSub.data, isSubscription: true, id: parsedSub.data.id };
          }
        }
      } catch (e) {
        console.warn('Fallback create-subscription failed:', e);
      }

      if (!paymentData) {
        const orderRes = await fetch('/api/razorpay/create-order', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            plan: params.planId,
            amount: planAmount,
            businessId: params.businessId || 'default_biz',
          }),
        });

        const parsedOrder = await safeParseJson<{ error?: string }>(orderRes);
        if (!orderRes.ok || !parsedOrder.data) {
          throw new Error(
            parsedOrder.data?.error || 'Failed to initialize payment session. Please try again.'
          );
        }
        paymentData = parsedOrder.data;
      }
    }

    const razorpayKey =
      paymentData.keyId ||
      (import.meta as any).env?.VITE_RAZORPAY_KEY_ID ||
      '';

    if (!razorpayKey) {
      throw new Error('Payment gateway configuration is temporarily unavailable.');
    }

    // 4. Open Razorpay Checkout Modal
    const options: RazorpayOptions = {
      key: razorpayKey,
      ...(paymentData.isSubscription ? { subscription_id: paymentData.id } : { order_id: paymentData.id }),
      name: 'ZellonAI',
      description: `${params.planName} — Monthly Subscription`,
      prefill: {
        name: params.customerName || '',
        email: params.customerEmail || '',
        contact: params.customerPhone || '',
      },
      notes: {
        platform: 'ZellonAI',
        plan: params.planId,
        businessId: params.businessId || '',
      },
      theme: {
        color: '#4f46e5', // ZellonAI Indigo
      },
      handler: async (paymentResponse: any) => {
        try {
          let verified = false;

          // 5. Verify signature via Supabase Edge Function (razorpay-verify)
          if (isSupabaseConfigured) {
            try {
              const { data: vData, error: vErr } = await supabase.functions.invoke('razorpay-verify', {
                body: {
                  razorpay_order_id: paymentResponse.razorpay_order_id,
                  razorpay_subscription_id: paymentResponse.razorpay_subscription_id || (paymentData.isSubscription ? paymentData.id : undefined),
                  razorpay_payment_id: paymentResponse.razorpay_payment_id,
                  razorpay_signature: paymentResponse.razorpay_signature,
                  businessId: params.businessId,
                  plan: params.planId,
                  customerEmail: params.customerEmail,
                  ownerName: params.customerName,
                },
              });

              if (!vErr && vData?.success) {
                verified = true;
              } else if (vErr) {
                console.warn('[Supabase razorpay-verify error]:', vErr);
              }
            } catch (e) {
              console.warn('Error invoking Supabase razorpay-verify:', e);
            }
          }

          // Fallback verification via Vercel serverless function
          if (!verified) {
            const isSub = Boolean(paymentResponse.razorpay_subscription_id || paymentData.isSubscription);
            const verifyEndpoint = isSub
              ? '/api/razorpay/verify-subscription'
              : '/api/razorpay/verify-payment';
            const verifyPayload = isSub
              ? {
                  razorpay_subscription_id: paymentResponse.razorpay_subscription_id || paymentData.id,
                  razorpay_payment_id: paymentResponse.razorpay_payment_id,
                  razorpay_signature: paymentResponse.razorpay_signature,
                  businessId: params.businessId,
                }
              : {
                  razorpay_order_id: paymentResponse.razorpay_order_id,
                  razorpay_payment_id: paymentResponse.razorpay_payment_id,
                  razorpay_signature: paymentResponse.razorpay_signature,
                  businessId: params.businessId,
                };

            const verifyHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
            if (isSupabaseConfigured) {
              const { data: { session } } = await supabase.auth.getSession();
              if (session?.access_token) {
                verifyHeaders.Authorization = `Bearer ${session.access_token}`;
              }
            }

            const verifyRes = await fetch(verifyEndpoint, {
              method: 'POST',
              headers: verifyHeaders,
              body: JSON.stringify(verifyPayload),
            });
            const parsedVerify = await safeParseJson<{ success?: boolean; error?: string }>(verifyRes);
            if (verifyRes.ok && parsedVerify.data?.success) {
              verified = true;
            } else {
              params.onError(
                parsedVerify.data?.error || 'Payment signature verification failed. Please contact support.'
              );
              return;
            }
          }

          if (verified) {
            params.onSuccess(
              paymentResponse.razorpay_payment_id,
              paymentResponse.razorpay_subscription_id || paymentResponse.razorpay_order_id || 'payment_success'
            );
          }
        } catch (err: any) {
          params.onError(err.message || 'Error verifying payment with server.');
        }
      },
      modal: {
        ondismiss: () => {
          params.onError('Payment window was closed before completion.');
        },
      },
    };

    const rzp = new (window as any).Razorpay(options);
    rzp.open();
  } catch (err: any) {
    params.onError(err.message || 'Payment initiation failed.');
  }
}
