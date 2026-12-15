import { supabase } from '../lib/supabase';
import type { BlogPost } from './blogService';

export class AdminForbiddenError extends Error {
  public readonly status: number;

  constructor(message = 'Forbidden: Super Admin access required.', status = 403) {
    super(message);
    this.name = 'AdminForbiddenError';
    this.status = status;
  }
}

export interface AdminOverviewKpis {
  totalShops: number;
  freeShopsCount: number;
  paidShopsCount: number;
  activePaidSubscriptions: number;
  estimatedMrrInr: number;
  totalReviews: number;
  totalQrScans: number;
  totalPartners: number;
  pendingPayoutAmountInr: number;
  pendingPayoutCount: number;
}

export interface AdminActivityItem {
  id: string;
  type: 'shop_signup' | 'paid_subscription' | 'payout_request';
  title: string;
  subtitle: string;
  amount?: number;
  createdAt: string;
}

export interface AdminOverviewResponse {
  authorized: boolean;
  email?: string;
  userId?: string;
  kpis: AdminOverviewKpis;
  recentActivity: AdminActivityItem[];
}

export interface AdminShopRow {
  id: string;
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  slug: string;
  plan: string;
  status: string;
  isActive: boolean;
  subscriptionId: string | null;
  referredBy: string | null;
  totalReviews: number;
  filterCategory: 'paid' | 'free' | 'expired';
  trialEndsAt: string;
  createdAt: string;
}

export interface AdminPartnerRow {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  referralCode: string;
  upiId: string | null;
  totalSignups: number;
  paidConversions: number;
  totalEarned: number;
  pendingBalance: number;
  createdAt: string;
}

export interface AdminReferralRow {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerEmail: string;
  partnerCode: string;
  referredBusinessId: string | null;
  referredBusinessName: string;
  status: 'signed_up' | 'subscribed_paid' | 'rejected';
  commissionAmount: number;
  totalCommissionEarned?: number;
  rewardedMonthsCount?: number;
  lastPlan?: string | null;
  creditedAt: string | null;
  createdAt: string;
}

export interface AdminPayoutRow {
  id: string;
  partnerId: string;
  partnerName: string;
  partnerEmail: string;
  referralCode: string;
  upiId: string;
  amount: number;
  status: 'pending' | 'paid';
  utrNumber: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface AdminWebhookLogRow {
  id: string;
  event_type: string;
  payload: Record<string, unknown>;
  status: 'success' | 'failed';
  error_message: string | null;
  created_at: string;
}

export interface AdminAuditLogRow {
  id: string;
  admin_user_id: string | null;
  admin_email: string;
  action: string;
  target_type: string;
  target_id: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

async function getAccessToken(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.access_token) {
    throw new AdminForbiddenError('Authentication session expired. Please sign in again.', 401);
  }
  return data.session.access_token;
}

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();

  const response = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (response.status === 401 || response.status === 403) {
    const body = isJson ? await response.json().catch(() => ({})) : {};
    throw new AdminForbiddenError(
      body.error || 'Access Denied: Your account does not have Super Admin privileges.',
      response.status
    );
  }

  if (!isJson) {
    const text = await response.text().catch(() => '');
    if (text.includes('import type') || response.status === 404) {
      throw new Error(
        'Admin API serverless route is unreachable in local Vite mode. Run with `vercel dev` or test on your deployed Vercel preview/production URL.'
      );
    }
    throw new Error(`Unexpected response from Admin API (HTTP ${response.status}).`);
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `Admin API request failed (HTTP ${response.status}).`);
  }

  return data as T;
}

export const adminApiService = {
  async verifyAdminAccess(): Promise<{ authorized: boolean; email?: string; userId?: string }> {
    return adminFetch<{ authorized: boolean; email?: string; userId?: string }>(
      '/api/admin/overview?verifyOnly=1',
      { method: 'GET' }
    );
  },

  async getOverview(): Promise<AdminOverviewResponse> {
    return adminFetch<AdminOverviewResponse>('/api/admin/overview', { method: 'GET' });
  },

  async getShops(): Promise<{ shops: AdminShopRow[] }> {
    return adminFetch<{ shops: AdminShopRow[] }>('/api/admin/shops', { method: 'GET' });
  },

  async overrideShopPlan(params: {
    businessId: string;
    action: 'activate_pro' | 'activate_starter' | 'deactivate';
    plan?: string;
    reason?: string;
  }): Promise<{ success: boolean; shop: any }> {
    return adminFetch<{ success: boolean; shop: any }>('/api/admin/shops', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async getPartnersAndReferrals(): Promise<{
    partners: AdminPartnerRow[];
    referrals: AdminReferralRow[];
  }> {
    return adminFetch<{ partners: AdminPartnerRow[]; referrals: AdminReferralRow[] }>(
      '/api/admin/partners',
      { method: 'GET' }
    );
  },

  async verifyOrRejectReferral(params: {
    referralId: string;
    action: 'approve' | 'reject';
  }): Promise<{ success: boolean; referral: any }> {
    return adminFetch<{ success: boolean; referral: any }>('/api/admin/partners', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async getPayouts(): Promise<{ payouts: AdminPayoutRow[] }> {
    return adminFetch<{ payouts: AdminPayoutRow[] }>('/api/admin/payouts', { method: 'GET' });
  },

  async markPayoutPaid(params: {
    payoutRequestId: string;
    utrNumber: string;
  }): Promise<{ success: boolean; payout: any; emailSent: boolean }> {
    return adminFetch<{ success: boolean; payout: any; emailSent: boolean }>(
      '/api/admin/payouts',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
  },

  async getLogs(status: 'all' | 'success' | 'failed' = 'all'): Promise<{
    webhookLogs: AdminWebhookLogRow[];
    auditLogs: AdminAuditLogRow[];
  }> {
    return adminFetch<{
      webhookLogs: AdminWebhookLogRow[];
      auditLogs: AdminAuditLogRow[];
    }>(`/api/admin/logs?status=${encodeURIComponent(status)}`, { method: 'GET' });
  },

  async getBlogs(): Promise<{ blogs: BlogPost[] }> {
    return adminFetch<{ blogs: BlogPost[] }>('/api/admin/blogs', { method: 'GET' });
  },

  async createBlog(payload: {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    coverImage?: string | null;
    category: string;
    tags: string[];
    authorName?: string;
    isPublished: boolean;
  }): Promise<{ success: boolean; blog: BlogPost }> {
    return adminFetch<{ success: boolean; blog: BlogPost }>('/api/admin/blogs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateBlog(
    id: string,
    payload: Partial<{
      title: string;
      slug: string;
      excerpt: string;
      content: string;
      coverImage: string | null;
      category: string;
      tags: string[];
      authorName: string;
      isPublished: boolean;
    }>
  ): Promise<{ success: boolean; blog: BlogPost }> {
    return adminFetch<{ success: boolean; blog: BlogPost }>(
      `/api/admin/blogs/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
  },

  async deleteBlog(id: string): Promise<{ success: boolean; id: string }> {
    return adminFetch<{ success: boolean; id: string }>(
      `/api/admin/blogs/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    );
  },
};
