import React, { useState, useEffect } from 'react';
import { Check, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';
import { getBaseTemplates, TemplateOption, BusinessData } from '../../lib/templateEngine';

interface ReviewTemplateGeneratorProps {
  businessData: BusinessData;
  onContinueToGoogle: () => void;
  isRedirecting: boolean;
}

export const ReviewTemplateGenerator: React.FC<ReviewTemplateGeneratorProps> = ({
  businessData,
  onContinueToGoogle,
  isRedirecting,
}) => {
  const [templates, setTemplates] = useState<TemplateOption[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showPopup, setShowPopup] = useState(false);

  useEffect(() => {
    setTemplates(getBaseTemplates(businessData));
    setSelectedId(null);
    setCopiedId(null);
    setShowPopup(false);
  }, [businessData.businessName, businessData.category, businessData.location]);

  const handleRefresh = () => {
    setTemplates(getBaseTemplates(businessData));
    setSelectedId(null);
    setCopiedId(null);
    setShowPopup(false);
  };

  const handleSelectTemplate = async (template: TemplateOption) => {
    setSelectedId(template.id);
    setShowPopup(true);
    try {
      await navigator.clipboard.writeText(template.text);
      setCopiedId(template.id);
    } catch {
      setCopiedId(null);
    }
  };

  const selectedTemplate = templates.find((t) => t.id === selectedId) || null;

  const GoogleGIcon = () => (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );

  const labelFor = (type: TemplateOption['type']) =>
    type === 'short' ? 'Short' : type === 'detailed' ? 'Detailed' : 'Helpful';

  return (
    <div className="w-full space-y-4 text-left animate-in fade-in duration-200">
      <div className="text-center space-y-1">
        <h3 className="text-base sm:text-lg font-bold text-slate-900">
          Thank you for visiting!
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
          Tap any template below to copy it and open Google — or write your own words freely.
        </p>
      </div>

      <div className="flex items-center justify-between pt-1">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Pick a template
        </span>
        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          More options
        </button>
      </div>

      <div className="space-y-2.5">
        {templates.map((template) => {
          const isSelected = selectedId === template.id;
          const isCopied = copiedId === template.id;
          return (
            <button
              key={template.id}
              type="button"
              onClick={() => handleSelectTemplate(template)}
              className={`w-full text-left p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer active:scale-[0.99] ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {labelFor(template.type)}
                </span>
                {isSelected && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    <Check className="w-3 h-3" />
                    {isCopied ? 'Copied' : 'Selected'}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {template.text}
              </p>
            </button>
          );
        })}
      </div>

      <div className="pt-1 text-center">
        <button
          type="button"
          id="skip-templates-google-btn"
          onClick={onContinueToGoogle}
          disabled={isRedirecting}
          className="text-xs font-medium text-slate-500 hover:text-indigo-600 underline underline-offset-2 cursor-pointer"
        >
          Or skip templates and write your own review on Google
        </button>
      </div>

      {/* Instant Popup Modal when a template is tapped */}
      {showPopup && selectedTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Review template copied"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
          onClick={() => setShowPopup(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4 relative animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close popup"
              onClick={() => setShowPopup(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1.5 pr-6">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                <Check className="w-3 h-3" />
                {copiedId === selectedTemplate.id ? 'Copied to clipboard' : 'Template selected'}
              </span>
              <h4 className="text-base font-bold text-slate-900">
                Ready to post on Google?
              </h4>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed max-h-36 overflow-y-auto">
              {selectedTemplate.text}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                id="leave-google-review-btn"
                onClick={() => {
                  setShowPopup(false);
                  onContinueToGoogle();
                }}
                disabled={isRedirecting}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold text-sm rounded-xl shadow-sm transition-all cursor-pointer disabled:opacity-75"
              >
                {isRedirecting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Opening Google...</span>
                  </>
                ) : (
                  <>
                    <GoogleGIcon />
                    <span>Review on Google</span>
                    <ExternalLink className="w-4 h-4 text-slate-400" />
                  </>
                )}
              </button>
              <p className="text-[11px] text-center text-slate-500">
                Paste or edit it freely in your own words on Google.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
