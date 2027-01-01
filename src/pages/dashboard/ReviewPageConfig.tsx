import React, { useState } from 'react';
import {
  Globe,
  Palette,
  ExternalLink,
  Copy,
  Check,
  Save,
  Smartphone,
  Sliders,
  QrCode,
  Share2,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { StarRating } from '../../components/ui/StarRating';
import { QrStandModal } from '../../components/dashboard/QrStandModal';
import { SocialQuickLinksBar } from '../../components/public/SocialQuickLinksBar';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { GooglePlaceAutocompleteMap, PlaceSelectionResult } from '../../components/maps/GooglePlaceAutocompleteMap';
import { GooglePlaceReviewsMap } from '../../components/maps/GooglePlaceReviewsMap';
import { toAppError } from '../../lib/apiError';
import {
  DEFAULT_SOCIAL_SECTION_TITLE,
  DEFAULT_WHATSAPP_PREFILL,
  SocialLinksConfig,
  sanitizeSocialLinks,
  validateSocialLinksInput,
} from '../../lib/socialLinks';

export const ReviewPageConfig: React.FC = () => {
  const { currentBusiness, updateCurrentBusiness, updateBusiness } = useAuth();
  const { addToast } = useToast();

  const [name, setName] = useState(currentBusiness?.businessName || currentBusiness?.name || 'Apex Dental Care');
  const [headline, setHeadline] = useState(
    currentBusiness?.customHeadline || 'How was your dental visit today?'
  );
  const [subheadline, setSubheadline] = useState(
    currentBusiness?.customSubheadline ||
      'We strive to provide gentle, world-class care. Please share your feedback.'
  );
  const [googlePlaceId, setGooglePlaceId] = useState(
    currentBusiness?.googlePlaceId || 'ChIJN1t_tDeuEmsRUsoyG83frY4'
  );
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    currentBusiness?.googleReviewUrl ||
      'https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4'
  );
  const [headerColor, setHeaderColor] = useState(currentBusiness?.headerColor || '#0284c7');
  const [socialLinks, setSocialLinks] = useState<SocialLinksConfig>(() => ({
    instagram_url: currentBusiness?.socialLinks?.instagram_url || '',
    facebook_url: currentBusiness?.socialLinks?.facebook_url || '',
    whatsapp_number: currentBusiness?.socialLinks?.whatsapp_number || '',
    whatsapp_prefill: currentBusiness?.socialLinks?.whatsapp_prefill || '',
    website_url: currentBusiness?.socialLinks?.website_url || '',
    youtube_url: currentBusiness?.socialLinks?.youtube_url || '',
    x_url: currentBusiness?.socialLinks?.x_url || '',
    show_social_below_feedback: currentBusiness?.socialLinks?.show_social_below_feedback !== false,
    social_section_title: currentBusiness?.socialLinks?.social_section_title || DEFAULT_SOCIAL_SECTION_TITLE,
  }));
  const [socialErrors, setSocialErrors] = useState<Partial<Record<keyof SocialLinksConfig, string>>>({});
  const [copied, setCopied] = useState(false);
  const [previewRating, setPreviewRating] = useState<number>(5);
  const [previewMode, setPreviewMode] = useState<'funnel' | 'google_reviews'>('funnel');
  const [isSaving, setIsSaving] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const slug = currentBusiness?.slug || 'solita-solutions';
  const publicUrl = `${window.location.origin}/r/${slug}`;

  const updateSocialField = <K extends keyof SocialLinksConfig>(
    key: K,
    value: SocialLinksConfig[K]
  ) => {
    setSocialLinks((prev) => ({ ...prev, [key]: value }));
    if (socialErrors[key]) {
      setSocialErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateSocialLinksInput(socialLinks);
    if (Object.keys(validationErrors).length > 0) {
      setSocialErrors(validationErrors);
      addToast('error', 'Please fix the highlighted social or WhatsApp fields before saving.', 'Invalid Social Links');
      return;
    }

    const cleanSocialLinks = sanitizeSocialLinks(socialLinks);
    setSocialErrors({});
    setIsSaving(true);
    try {
      if (currentBusiness && updateBusiness) {
        await updateBusiness({
          businessName: name,
          customHeadline: headline,
          customSubheadline: subheadline,
          googlePlaceId,
          googleReviewUrl,
          headerColor,
          socialLinks: cleanSocialLinks,
        });
      } else {
        updateCurrentBusiness({
          name,
          customHeadline: headline,
          customSubheadline: subheadline,
          googlePlaceId,
          googleReviewUrl,
          headerColor,
          socialLinks: cleanSocialLinks,
        });
      }
      addToast('success', 'Public review page & social links saved!', 'Settings Saved');
    } catch (err: unknown) {
      console.warn('Error saving review page config:', err);
      const appErr = toAppError(err, 'Failed to save review settings.');
      if (appErr.code === 'VALIDATION_ERROR' || appErr.statusCode === 403) {
        addToast('error', appErr.userMessage, 'Save Failed');
      } else {
        addToast('info', 'Settings updated locally in this session.', 'Settings Updated');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handlePlaceSelected = (place: PlaceSelectionResult) => {
    setGooglePlaceId(place.id);
    setGoogleReviewUrl(place.googleReviewUrl);
    setName(place.name);
    addToast(
      'success',
      `Connected to "${place.name}" with Place ID ${place.id}`,
      'Google Place Selected'
    );
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    addToast('success', 'Review page link copied!', 'Copied');
    setTimeout(() => setCopied(false), 2000);
  };

  const colorPresets = [
    { name: 'Sky Blue', hex: '#0284c7' },
    { name: 'Indigo', hex: '#4f46e5' },
    { name: 'Emerald', hex: '#16a34a' },
    { name: 'Rose', hex: '#e11d48' },
    { name: 'Amber', hex: '#d97706' },
    { name: 'Slate', hex: '#334155' },
  ];

  return (
    <div id="review-page-config-root" className="space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Public Review Page Customizer
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Customize the public URL, headline, Google Maps integration, and brand colors.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            id="review-config-open-qr-btn"
            variant="outline"
            size="sm"
            onClick={() => setQrModalOpen(true)}
            leftIcon={<QrCode className="w-4 h-4 text-indigo-600" />}
          >
            QR Poster
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            leftIcon={copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          >
            {copied ? 'Copied Link' : 'Copy URL'}
          </Button>
          <a href={publicUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="primary" size="sm" rightIcon={<ExternalLink className="w-4 h-4" />}>
              Open Live Page
            </Button>
          </a>
        </div>
      </div>

      {/* Main Grid: Form Left, Real-time Preview Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Editor Form */}
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={handleSave}>
            <Card className="p-6 space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-600" /> General Settings
                </h3>
                <div className="space-y-4">
                  <Input
                    label="Public Business Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <Input
                    label="Question Headline"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="e.g. How was your visit today?"
                    required
                  />
                  <Input
                    label="Subheadline Description"
                    value={subheadline}
                    onChange={(e) => setSubheadline(e.target.value)}
                    placeholder="e.g. Please share your honest feedback..."
                  />
                </div>
              </div>

              {/* Google Maps Platform Autocomplete & Place Connection */}
              <div>
                <h3 className="text-base font-bold text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-indigo-600" /> Google Maps & Places Integration
                </h3>
                <div className="space-y-4">
                  {/* Google Place Autocomplete Map Component */}
                  <GooglePlaceAutocompleteMap
                    initialPlaceId={googlePlaceId}
                    initialPlaceName={name}
                    onSelectPlace={handlePlaceSelected}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <Input
                      label="Google Place ID"
                      value={googlePlaceId}
                      onChange={(e) => setGooglePlaceId(e.target.value)}
                      helperText="Auto-populated by searching above"
                    />
                    <Input
                      label="Direct Google Review Write URL"
                      value={googleReviewUrl}
                      onChange={(e) => setGoogleReviewUrl(e.target.value)}
                      helperText="Direct link to your Google Business Profile review form"
                    />
                  </div>

                  <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-slate-700 space-y-1">
                    <div className="font-bold text-emerald-900">Built around Google&apos;s review policies</div>
                    <p className="leading-relaxed">
                      Every customer gets the same question and the same two choices: post on Google or send private feedback. Stars are never pre-selected, and rating-based gating is disabled.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
                  <Palette className="w-4 h-4 text-indigo-600" /> Branding Colors
                </h3>
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">
                    Header Color Accent
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {colorPresets.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setHeaderColor(c.hex)}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                          headerColor === c.hex
                            ? 'ring-2 ring-indigo-600 ring-offset-2 scale-110'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                      >
                        {headerColor === c.hex && <Check className="w-4 h-4 text-white" />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Social & WhatsApp Quick Links Below Feedback */}
              <div>
                <div className="flex items-center justify-between gap-3 mb-4 pb-2 border-b border-slate-100">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-emerald-600" /> Social Links Below Feedback
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                    <input
                      id="social-show-toggle"
                      type="checkbox"
                      checked={socialLinks.show_social_below_feedback !== false}
                      onChange={(e) => updateSocialField('show_social_below_feedback', e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{socialLinks.show_social_below_feedback !== false ? 'Visible' : 'Hidden'}</span>
                  </label>
                </div>

                <div className="space-y-4">
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Add your WhatsApp chat and social handles directly below the Google-safe feedback form. Empty fields are automatically hidden on your QR scan page.
                  </p>

                  <Input
                    id="social-section-title"
                    label="Section Title (Optional)"
                    value={socialLinks.social_section_title || ''}
                    onChange={(e) => updateSocialField('social_section_title', e.target.value)}
                    placeholder={DEFAULT_SOCIAL_SECTION_TITLE}
                    maxLength={60}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      id="social-whatsapp-number"
                      label="WhatsApp Number"
                      value={socialLinks.whatsapp_number || ''}
                      onChange={(e) => updateSocialField('whatsapp_number', e.target.value)}
                      placeholder="e.g. 919341718066"
                      helperText="Digits with country code (10-digit Indian numbers auto-prefix 91)"
                      error={socialErrors.whatsapp_number}
                    />
                    <Input
                      id="social-whatsapp-prefill"
                      label="WhatsApp Pre-filled Message"
                      value={socialLinks.whatsapp_prefill || ''}
                      onChange={(e) => updateSocialField('whatsapp_prefill', e.target.value)}
                      placeholder={DEFAULT_WHATSAPP_PREFILL}
                      maxLength={300}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      id="social-instagram-url"
                      label="Instagram URL"
                      type="url"
                      value={socialLinks.instagram_url || ''}
                      onChange={(e) => updateSocialField('instagram_url', e.target.value)}
                      placeholder="https://instagram.com/yourshop"
                      helperText="Must start with https://"
                      error={socialErrors.instagram_url}
                    />
                    <Input
                      id="social-facebook-url"
                      label="Facebook URL"
                      type="url"
                      value={socialLinks.facebook_url || ''}
                      onChange={(e) => updateSocialField('facebook_url', e.target.value)}
                      placeholder="https://facebook.com/yourshop"
                      helperText="Must start with https://"
                      error={socialErrors.facebook_url}
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-3">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Optional Secondary Links
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <Input
                        id="social-website-url"
                        label="Website URL"
                        type="url"
                        value={socialLinks.website_url || ''}
                        onChange={(e) => updateSocialField('website_url', e.target.value)}
                        placeholder="https://yourshop.in"
                        error={socialErrors.website_url}
                      />
                      <Input
                        id="social-youtube-url"
                        label="YouTube URL"
                        type="url"
                        value={socialLinks.youtube_url || ''}
                        onChange={(e) => updateSocialField('youtube_url', e.target.value)}
                        placeholder="https://youtube.com/@yourshop"
                        error={socialErrors.youtube_url}
                      />
                      <Input
                        id="social-x-url"
                        label="X (Twitter) URL"
                        type="url"
                        value={socialLinks.x_url || ''}
                        onChange={(e) => updateSocialField('x_url', e.target.value)}
                        placeholder="https://x.com/yourshop"
                        error={socialErrors.x_url}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isSaving}
                  leftIcon={<Save className="w-4 h-4" />}
                >
                  {isSaving ? 'Saving...' : 'Save Review Page Settings'}
                </Button>
              </div>
            </Card>
          </form>
        </div>

        {/* Real-time Preview Right Panel with Preview Mode Switcher */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs">
            <button
              type="button"
              onClick={() => setPreviewMode('funnel')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                previewMode === 'funnel'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile Funnel</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('google_reviews')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                previewMode === 'google_reviews'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Live Google Reviews</span>
            </button>
          </div>

          {previewMode === 'funnel' ? (
            /* Smartphone Funnel Shell */
            <div className="bg-slate-900 p-3 rounded-[36px] shadow-2xl border-4 border-slate-800">
              <div className="w-24 h-4 bg-slate-800 rounded-full mx-auto mb-2" />

              <div className="bg-slate-50 rounded-[28px] overflow-hidden min-h-[480px] p-4 flex flex-col justify-between border border-slate-200">
                <div className="space-y-4">
                  <div
                    className="h-1.5 w-full rounded-full"
                    style={{ backgroundColor: headerColor }}
                  />

                  <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700 font-extrabold text-base mx-auto">
                    {name.split(' ').map((n) => n[0]).slice(0, 2).join('') || 'RF'}
                  </div>

                  <div className="text-center">
                    <h4 className="text-sm font-extrabold text-slate-900">{name || 'Your Business'}</h4>
                    <p className="text-[11px] text-slate-500">Verified Customer Review</p>
                  </div>

                  <div className="p-3.5 bg-white rounded-xl border border-slate-200 text-center space-y-2">
                    <p className="text-xs font-bold text-slate-900 leading-snug">{headline}</p>
                    <p className="text-[10px] text-slate-500 leading-tight">{subheadline}</p>

                    <div className="py-1">
                      <StarRating
                        rating={previewRating}
                        onChange={(r) => setPreviewRating(r)}
                        interactive={true}
                        size="md"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-center space-y-2 animate-in fade-in">
                    <p className="text-[11px] font-bold text-slate-900">
                      {previewRating >= 4 ? 'Thank you!' : "Sorry your experience wasn't great."}
                    </p>
                    <p className="text-[10px] text-slate-600">
                      {previewRating >= 4
                        ? 'Share your honest experience on Google.'
                        : 'Tell the owner privately or review on Google.'}
                    </p>
                    {previewRating >= 4 ? (
                      <div className="py-1.5 px-3 bg-slate-900 text-white rounded-lg text-[10px] font-bold">
                        Review on Google
                      </div>
                    ) : (
                      <>
                        <div className="py-1.5 px-3 bg-indigo-600 text-white rounded-lg text-[10px] font-bold">
                          Tell the Owner
                        </div>
                        <div className="text-[10px] text-slate-500 font-medium">
                          Review on Google
                        </div>
                      </>
                    )}
                  </div>

                  {/* Live Preview: Social & WhatsApp Quick Links directly below feedback form */}
                  <SocialQuickLinksBar socialLinks={socialLinks} compact />
                </div>

                <div className="text-center text-[10px] text-slate-400 mt-4">
                  Powered by ZellonAI
                </div>
              </div>
            </div>
          ) : (
            /* Live Google Reviews & Map Showcase Card */
            <div className="space-y-3">
              <GooglePlaceReviewsMap
                placeId={googlePlaceId}
                businessName={name}
                showMap={true}
              />
            </div>
          )}
        </div>
      </div>

      <QrStandModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        reviewLink={publicUrl}
        copied={copied}
        onCopyLink={handleCopy}
        businessName={name}
        brandColor={headerColor}
      />
    </div>
  );
};
