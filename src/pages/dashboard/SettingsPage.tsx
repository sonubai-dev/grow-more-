import React, { useState } from 'react';
import {
  Bell,
  Users,
  CreditCard,
  Key,
  ShieldCheck,
  CheckCircle2,
  Save,
  Plus,
  Mail,
  Smartphone,
  Check,
  Sparkles
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  sendNegativeReviewAlert,
  sendSubscriptionSuccessEmail,
  sendSubscriptionFailedEmail,
  sendSubscriptionReminderEmail,
  sendEnterpriseLeadEmail,
} from '../../services/emailService';
import { initiateRazorpayPayment } from '../../services/razorpayService';
import { calculateTrialStatus, hasLowRatingEmailAlerts } from '../../lib/trialHelper';

export const SettingsPage: React.FC = () => {
  const { currentBusiness, user, updateBusiness, updateCurrentBusiness } = useAuth();
  const { addToast } = useToast();

  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(true);
  const [alertPhone, setAlertPhone] = useState(currentBusiness?.phone || '');
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Staff Manager');

  const [currentPlan, setCurrentPlan] = useState<'starter' | 'growth' | 'enterprise'>(
    (currentBusiness?.plan?.toLowerCase() as 'starter' | 'growth' | 'enterprise') || 'starter'
  );
  const [planModalOpen, setPlanModalOpen] = useState(false);

  React.useEffect(() => {
    if (currentBusiness?.plan) {
      const p = currentBusiness.plan.toLowerCase();
      if (p.includes('growth')) setCurrentPlan('growth');
      else if (p.includes('enterprise')) setCurrentPlan('enterprise');
      else setCurrentPlan('starter');
    }
  }, [currentBusiness?.plan]);

  const planDetails = {
    starter: { name: 'Starter (₹99)', price: '₹99 / month', locations: '1 Location' },
    growth: { name: 'Growth (₹499)', price: '₹499 / month', locations: 'Up to 3 Locations' },
    enterprise: { name: 'Enterprise Plan', price: 'Custom (Coming Soon)', locations: 'Unlimited Locations' },
  };

  const trialStatus = calculateTrialStatus(currentBusiness);
  const canUseNegativeEmailAlerts = hasLowRatingEmailAlerts(currentBusiness);

  const [teamMembers, setTeamMembers] = useState([
    { 
      name: currentBusiness?.ownerName || user?.displayName || 'Business Owner', 
      email: user?.email || currentBusiness?.email || '', 
      role: 'Owner', 
      status: 'Active' 
    }
  ]);

  const [testingEmail, setTestingEmail] = useState(false);

  const handleTestEmail = async () => {
    if (!canUseNegativeEmailAlerts) {
      addToast(
        'info',
        '1–3★ low-rating email alerts are disabled on Starter (₹99) and trial accounts. Upgrade to Growth (₹499) to enable email alerts.',
        'Growth (₹499) Feature'
      );
      setPlanModalOpen(true);
      return;
    }

    const targetEmail = currentBusiness?.email || 'delivered@resend.dev';
    setTestingEmail(true);
    try {
      const res = await sendNegativeReviewAlert({
        to: targetEmail,
        businessName: currentBusiness?.businessName || currentBusiness?.name || 'My Local Business',
        customerName: 'Alex Customer (Sample)',
        customerEmail: 'alex.sample@gmail.com',
        customerPhone: '+1 (555) 019-2831',
        rating: 2,
        comment: 'This is a test negative review alert to verify your Resend email integration is working!',
        businessId: currentBusiness?.id,
        plan: currentBusiness?.plan,
        status: currentBusiness?.status,
      });

      if (res.success) {
        addToast('success', `Test email dispatched to ${targetEmail}! Check your inbox.`, 'Email Delivered');
      } else {
        addToast('error', res.error || 'Failed to send test email', 'Email Notice');
      }
    } catch (err: any) {
      addToast('error', err.message || 'Error triggering test email', 'Email Error');
    } finally {
      setTestingEmail(false);
    }
  };

  const handleSaveNotifications = (e: React.FormEvent) => {
    e.preventDefault();
    addToast('success', 'Notification preferences saved!', 'Preferences Saved');
  };

  const handleInviteTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    setTeamMembers((prev) => [
      ...prev,
      { name: inviteEmail.split('@')[0], email: inviteEmail, role: inviteRole, status: 'Invited' },
    ]);
    setInviteEmail('');
    setInviteModalOpen(false);
    addToast('success', `Invitation sent to ${inviteEmail}`, 'Invite Sent');
  };


  const [processingPayment, setProcessingPayment] = useState(false);
  const [enterpriseModalOpen, setEnterpriseModalOpen] = useState(false);
  const [enterpriseMessage, setEnterpriseMessage] = useState('');
  const [sendingEnterprise, setSendingEnterprise] = useState(false);

  const handleSelectPlan = async (plan: 'starter' | 'growth' | 'enterprise') => {
    if (plan === currentPlan) {
      setPlanModalOpen(false);
      return;
    }

    if (plan === 'enterprise') {
      setPlanModalOpen(false);
      addToast(
        'info',
        'Enterprise Plan (Unlimited Locations) is Coming Soon! Currently you can use Starter (1 location) or upgrade to Growth (up to 3 locations).',
        'Enterprise Coming Soon'
      );
      setEnterpriseModalOpen(true);
      return;
    }

    setProcessingPayment(true);
    setPlanModalOpen(false);

    await initiateRazorpayPayment({
      planId: plan,
      planName: planDetails[plan].name,
      businessId: currentBusiness?.id,
      customerName: currentBusiness?.ownerName || '',
      customerEmail: currentBusiness?.email || '',
      customerPhone: currentBusiness?.phone || '',
      onSuccess: async (paymentId, subscriptionId) => {
        setProcessingPayment(false);
        try {
          if (currentBusiness?.id) {
            await updateBusiness({
              id: currentBusiness.id,
              plan,
              status: 'active',
              subscriptionId,
            });
            updateCurrentBusiness({
              plan,
              status: 'active',
              subscriptionId,
            });
          }
          setCurrentPlan(plan);
          addToast(
            'success',
            `Successfully activated ${planDetails[plan].name}! (Sub ID: ${subscriptionId})`,
            'Subscription Updated'
          );
          sendSubscriptionSuccessEmail({
            to: currentBusiness?.email || user?.email || '',
            ownerName: currentBusiness?.ownerName || user?.name || '',
            planName: planDetails[plan].name,
            amount: plan === 'starter' ? '₹99 / month' : '₹499 / month',
            paymentId,
            subscriptionId,
            businessName: currentBusiness?.businessName || currentBusiness?.name,
          }).catch(console.warn);
        } catch (error: any) {
          addToast('error', error.message || 'Failed to update plan', 'Update Error');
        }
      },
      onError: (errorMsg) => {
        setProcessingPayment(false);
        addToast('error', errorMsg, 'Payment Notice');
        sendSubscriptionFailedEmail({
          to: currentBusiness?.email || user?.email || '',
          ownerName: currentBusiness?.ownerName || user?.name || '',
          planName: planDetails[plan].name,
          amount: plan === 'starter' ? '₹99 / month' : '₹499 / month',
          reason: errorMsg,
          businessName: currentBusiness?.businessName || currentBusiness?.name,
        }).catch(console.warn);
      },
    });
  };

  const handleEnterpriseSubmit = async () => {
    setSendingEnterprise(true);
    await sendEnterpriseLeadEmail({
      adminEmail: 'help.solita@gmail.com',
      customerName: currentBusiness?.ownerName || 'Unknown Owner',
      customerEmail: currentBusiness?.email || 'No email',
      customerPhone: currentBusiness?.phone || 'No phone',
      businessName: currentBusiness?.name || 'Unknown Business',
      message: enterpriseMessage,
    });
    setSendingEnterprise(false);
    setEnterpriseModalOpen(false);
    setEnterpriseMessage('');
    addToast('success', 'Your request has been sent! Our team will contact you shortly.', 'Request Sent');
  };

  return (
    <div id="settings-page-root" className="space-y-8 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Account & System Settings
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Configure notification thresholds, team members, and billing subscription.
        </p>
      </div>

      {/* Notifications Card */}
      <form onSubmit={handleSaveNotifications}>
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Urgent Complaint & Review Alerts</h3>
              <p className="text-xs text-slate-500">Decide when your management team is notified</p>
            </div>
          </div>

          <div className="space-y-4">
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors ${
                canUseNegativeEmailAlerts
                  ? 'border-slate-200 hover:bg-slate-50 cursor-pointer'
                  : 'border-slate-200 bg-slate-50/70 opacity-85 cursor-not-allowed'
              }`}
            >
              <input
                type="checkbox"
                checked={canUseNegativeEmailAlerts && emailAlerts}
                disabled={!canUseNegativeEmailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
                className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50"
              />
              <div className="text-sm flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">Instant Email on Negative (1–3 Stars) Feedback</span>
                  {!canUseNegativeEmailAlerts && (
                    <Badge variant="warning" size="sm">Growth (₹499) Plan</Badge>
                  )}
                </div>
                <span className="text-xs text-slate-500 block mt-0.5">
                  {canUseNegativeEmailAlerts
                    ? 'Sends the customer comment and contact information immediately to your inbox.'
                    : 'Starter (₹99) includes Welcome & Payment Confirmation emails and private dashboard inbox. Upgrade to Growth (₹499) for instant 1–3★ low-rating email alerts.'}
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={smsAlerts}
                onChange={(e) => setSmsAlerts(e.target.checked)}
                className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div className="text-sm">
                <span className="font-bold text-slate-900 block">Instant SMS Text Alert</span>
                <span className="text-xs text-slate-500">Sends text ping to on-duty manager for immediate resolution.</span>
              </div>
            </label>

            {smsAlerts && (
              <div className="pl-8">
                <Input
                  label="SMS Alert Phone Number"
                  value={alertPhone}
                  onChange={(e) => setAlertPhone(e.target.value)}
                  leftIcon={<Smartphone className="w-4 h-4" />}
                />
              </div>
            )}

            <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={weeklyDigest}
                onChange={(e) => setWeeklyDigest(e.target.checked)}
                className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <div className="text-sm">
                <span className="font-bold text-slate-900 block">Weekly Reputation & Google Growth Digest</span>
                <span className="text-xs text-slate-500">Summary of total ratings, click conversions, and response times every Monday.</span>
              </div>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            {canUseNegativeEmailAlerts ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={testingEmail}
                onClick={handleTestEmail}
                leftIcon={<Mail className="w-4 h-4" />}
              >
                Send Test Alert Email (Resend)
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPlanModalOpen(true)}
                leftIcon={<Sparkles className="w-4 h-4 text-indigo-600" />}
              >
                Upgrade to Growth (₹499) for Email Alerts
              </Button>
            )}
            <Button type="submit" variant="primary" size="sm" leftIcon={<Save className="w-4 h-4" />}>
              Save Notification Preferences
            </Button>
          </div>
        </Card>
      </form>

      {/* Team Members Card */}
      <Card className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Team & Staff Access</h3>
              <p className="text-xs text-slate-500">Invite receptionists or managers to view feedback</p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setInviteModalOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Invite Member
          </Button>
        </div>

        <div className="divide-y divide-slate-100">
          {teamMembers.map((member, i) => (
            <div key={i} className="py-3 flex items-center justify-between text-sm">
              <div>
                <div className="font-semibold text-slate-900">{member.name}</div>
                <div className="text-xs text-slate-500">{member.email}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-slate-600">{member.role}</span>
                <Badge variant={member.status === 'Active' ? 'success' : 'default'} size="sm">
                  {member.status}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Current Plan Card */}
      <Card className="p-6 sm:p-8 space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${trialStatus.isExpired ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Current Subscription</h3>
              <p className="text-xs text-slate-500">{planDetails[currentPlan]?.name || 'ZellonAI Starter'}</p>
            </div>
          </div>
          <Badge variant={trialStatus.isActiveSubscription ? 'success' : (trialStatus.isExpired ? 'error' : 'warning')} size="md">
            {trialStatus.isActiveSubscription ? 'Active Subscription' : (trialStatus.isExpired ? 'Trial Expired' : `${trialStatus.daysRemaining}d Trial Left`)}
          </Badge>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div>
            <span className="text-2xl font-extrabold text-slate-900">{planDetails[currentPlan]?.price || '₹99 / month'}</span>
            <p className="text-xs text-slate-500 mt-0.5">
              {planDetails[currentPlan]?.locations || '1 Location'} •{' '}
              {trialStatus.isTrial
                ? `14-Day Free Trial (Day ${trialStatus.dayNumber} of 14 • Ends on ${trialStatus.trialEndsDate.toLocaleDateString()})`
                : (trialStatus.isExpired
                  ? 'Trial expired. Please activate subscription to continue.'
                  : `Active billing • Renews on ${trialStatus.trialEndsDate.toLocaleDateString()}`)}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {!trialStatus.isActiveSubscription && (
              <Button
                variant="primary"
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                onClick={() => handleSelectPlan('starter')}
                disabled={processingPayment}
              >
                {processingPayment ? 'Processing...' : 'Activate ₹99/mo Plan'}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPlanModalOpen(true)}
              disabled={processingPayment}
            >
              Change Plan
            </Button>
          </div>
        </div>
      </Card>

      {/* Change Plan Modal */}
      <Modal
        isOpen={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title="Select Subscription Plan"
        description="Choose the right plan for your business footprint and location needs."
      >
        <div className="space-y-3 pt-2">
          {[
            {
              id: 'starter' as const,
              name: 'Starter',
              price: '₹99',
              desc: '1 Business Location, standard review routing, QR generator & private dashboard inbox.',
            },
            {
              id: 'growth' as const,
              name: 'Growth (Recommended)',
              price: '₹499',
              desc: 'Up to 3 Locations, instant 1–3★ low-rating email alerts & custom branding.',
            },
            {
              id: 'enterprise' as const,
              name: 'Enterprise (Coming Soon)',
              price: 'Custom',
              desc: 'Unlimited Locations, multi-tenant portal, webhooks & priority SLA. (Launching Soon)',
            },
          ].map((plan) => {
            const isSelected = currentPlan === plan.id;
            const isEnterprise = plan.id === 'enterprise';
            return (
              <div
                key={plan.id}
                onClick={() => handleSelectPlan(plan.id)}
                className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{plan.name}</span>
                    {isSelected && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white">
                        Current
                      </span>
                    )}
                    {isEnterprise && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                        Coming Soon
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{plan.desc}</p>
                </div>
                <div className="text-right shrink-0 pl-3">
                  <span className="text-lg font-black text-slate-900">{plan.price}</span>
                  <span className="text-xs text-slate-400">/mo</span>
                </div>
              </div>
            );
          })}
          <div className="pt-3 flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setPlanModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Enterprise Lead Modal */}
      <Modal
        isOpen={enterpriseModalOpen}
        onClose={() => setEnterpriseModalOpen(false)}
        title="Upgrade to Enterprise"
        description="Our team will reach out to set up your custom multi-tenant solution."
      >
        <div className="space-y-4 pt-2">
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1.5">
              Any specific requirements? (Optional)
            </label>
            <textarea
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              rows={4}
              placeholder="Tell us about your locations, expected volume, or feature needs..."
              value={enterpriseMessage}
              onChange={(e) => setEnterpriseMessage(e.target.value)}
            />
          </div>
          <div className="pt-3 flex justify-end gap-3">
            <Button variant="outline" size="sm" onClick={() => setEnterpriseModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleEnterpriseSubmit} disabled={sendingEnterprise}>
              {sendingEnterprise ? 'Sending...' : 'Send Request'}
            </Button>
          </div>
        </div>
      </Modal>


      {/* Invite Member Modal */}
      <Modal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Invite Team Member"
        description="Grant a staff member access to view and resolve incoming reviews."
      >
        <form onSubmit={handleInviteTeam} className="space-y-4">
          <Input
            label="Staff Email"
            type="email"
            placeholder="colleague@yourclinic.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            required
            leftIcon={<Mail className="w-4 h-4" />}
          />

          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1.5">
              Role & Permissions
            </label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="Office Manager">Office Manager (Full Feedback & Settings)</option>
              <option value="Staff Lead">Staff Lead (View & Resolve Tickets)</option>
              <option value="Viewer">Viewer (Read-Only Analytics)</option>
            </select>
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end gap-2">
            <Button variant="outline" size="sm" type="button" onClick={() => setInviteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
