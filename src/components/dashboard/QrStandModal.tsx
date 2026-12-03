import React, { useEffect, useState } from 'react';
import { Copy, Check, Download, FileText, Printer, Star, Sparkles } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  downloadPosterPdf,
  downloadPosterPng,
  extractDisplayReviewPath,
  generateQrDataUrl,
  getPosterFooterParts,
  POSTER_SPECS,
  PosterLanguage,
  PosterSize,
  printPoster,
} from '../../lib/qrPosterGenerator';

export interface QrStandModalProps {
  isOpen: boolean;
  onClose: () => void;
  reviewLink: string;
  copied: boolean;
  onCopyLink: () => void;
  businessName?: string;
  brandColor?: string;
}

export const QrStandModal: React.FC<QrStandModalProps> = ({
  isOpen,
  onClose,
  reviewLink,
  copied,
  onCopyLink,
  businessName,
  brandColor,
}) => {
  const { currentBusiness } = useAuth();
  const { addToast } = useToast();

  const resolvedBusinessName =
    businessName?.trim() ||
    currentBusiness?.businessName ||
    currentBusiness?.name ||
    'Your Business';
  const resolvedBrandColor = brandColor || currentBusiness?.headerColor || '#4f46e5';

  const [posterSize, setPosterSize] = useState<PosterSize>('a5');
  const [footerLanguage, setFooterLanguage] = useState<PosterLanguage>('hinglish');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [exportingType, setExportingType] = useState<'png' | 'pdf' | 'print' | null>(null);

  useEffect(() => {
    let active = true;
    if (!isOpen || !reviewLink) return;

    generateQrDataUrl(reviewLink, 512)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.warn('[QrStandModal] Local QR generation error:', err);
      });

    return () => {
      active = false;
    };
  }, [isOpen, reviewLink]);

  const footerParts = getPosterFooterParts(footerLanguage);
  const displayPath = extractDisplayReviewPath(reviewLink);

  const handleDownloadPng = async () => {
    if (exportingType) return;
    setExportingType('png');
    try {
      await downloadPosterPng({
        businessName: resolvedBusinessName,
        reviewLink,
        brandColor: resolvedBrandColor,
        size: posterSize,
        footerLanguage,
      });
      addToast(
        'success',
        `${POSTER_SPECS[posterSize].label} PNG poster downloaded (300 DPI).`,
        'PNG Downloaded'
      );
    } catch (err: any) {
      addToast('error', err?.message || 'Failed to generate PNG poster.', 'Export Error');
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (exportingType) return;
    setExportingType('pdf');
    try {
      await downloadPosterPdf({
        businessName: resolvedBusinessName,
        reviewLink,
        brandColor: resolvedBrandColor,
        size: posterSize,
        footerLanguage,
      });
      addToast(
        'success',
        `Print-ready ${posterSize.toUpperCase()} PDF poster downloaded.`,
        'PDF Downloaded'
      );
    } catch (err: any) {
      addToast('error', err?.message || 'Failed to generate PDF poster.', 'Export Error');
    } finally {
      setExportingType(null);
    }
  };

  const handlePrint = async () => {
    if (exportingType) return;
    setExportingType('print');
    try {
      await printPoster({
        businessName: resolvedBusinessName,
        reviewLink,
        brandColor: resolvedBrandColor,
        size: posterSize,
        footerLanguage,
      });
    } catch (err: any) {
      addToast('error', err?.message || 'Failed to open print dialog.', 'Print Error');
    } finally {
      setExportingType(null);
    }
  };

  return (
    <Modal
      id="qr-stand-modal"
      isOpen={isOpen}
      onClose={onClose}
      title="Printable Counter QR Poster"
      description="Download a print-ready A5 or A4 billboard poster to paste on your shop counter or billing desk."
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* Size & Tagline Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
          <div className="flex items-center gap-1.5" role="group" aria-label="Poster paper size">
            {(['a5', 'a4'] as PosterSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setPosterSize(sz)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  posterSize === sz
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {sz.toUpperCase()} ({sz === 'a5' ? 'Counter' : 'Wall'})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="Poster footer language">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">Footer:</span>
            <button
              type="button"
              onClick={() => setFooterLanguage('hinglish')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                footerLanguage === 'hinglish'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              Hinglish
            </button>
            <button
              type="button"
              onClick={() => setFooterLanguage('english')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                footerLanguage === 'english'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              English
            </button>
          </div>
        </div>

        {/* Live Billboard Poster Preview */}
        <div className="bg-slate-100/80 p-3 sm:p-5 rounded-2xl border border-slate-200/70 flex justify-center">
          <div
            id="qr-billboard-preview"
            className="w-full max-w-[330px] bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden text-center flex flex-col"
          >
            {/* Top Brand Accent Bar */}
            <div className="h-2.5 w-full" style={{ backgroundColor: resolvedBrandColor }} />

            <div className="px-5 pt-5 pb-4 flex flex-col items-center">
              {/* Top Pill */}
              <span
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border"
                style={{
                  color: resolvedBrandColor,
                  backgroundColor: `${resolvedBrandColor}12`,
                  borderColor: `${resolvedBrandColor}33`,
                }}
              >
                <Sparkles className="w-2.5 h-2.5" />
                Rate Your Experience
              </span>

              {/* Shop Name */}
              <h4 className="mt-2.5 text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight leading-snug break-words max-w-full">
                {resolvedBusinessName}
              </h4>

              {/* 5 Golden Stars */}
              <div className="flex items-center justify-center gap-1 mt-2 mb-3.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className="w-4 h-4 fill-amber-400 text-amber-500"
                  />
                ))}
              </div>

              {/* Scannable QR Box */}
              <div className="p-3 bg-white rounded-2xl border-[3px] border-slate-900 shadow-sm flex items-center justify-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`${resolvedBusinessName} Review QR Code`}
                    className="w-40 h-40 sm:w-44 sm:h-44 object-contain"
                  />
                ) : (
                  <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-lg bg-slate-100 animate-pulse" />
                )}
              </div>

              {/* Primary CTA */}
              <p className="mt-4 text-lg font-extrabold text-slate-900 tracking-tight">
                Scan to Review Us
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                Open your phone camera &amp; scan • Takes 10 seconds
              </p>

              {/* Clean Review Path Pill */}
              <div className="mt-2.5 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 max-w-full truncate">
                <span
                  className="text-[10px] font-mono font-bold truncate"
                  style={{ color: resolvedBrandColor }}
                >
                  {displayPath}
                </span>
              </div>
            </div>

            {/* Subtle Branded PLG Footer */}
            <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70 text-[10px] leading-snug text-slate-500 font-medium">
              <span>{footerParts.prefix}</span>
              <span className="font-extrabold" style={{ color: resolvedBrandColor }}>
                {footerParts.brandDomain}
              </span>
            </div>
          </div>
        </div>

        {/* Format Spec Hint */}
        <p className="text-[11px] text-center text-slate-500">
          Print-ready <strong className="text-slate-700">{POSTER_SPECS[posterSize].label}</strong> ({POSTER_SPECS[posterSize].dimensionsLabel})
        </p>

        {/* Export & Share Actions */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Button
            id="qr-download-pdf-btn"
            variant="primary"
            size="sm"
            isLoading={exportingType === 'pdf'}
            disabled={Boolean(exportingType)}
            onClick={handleDownloadPdf}
            leftIcon={<FileText className="w-3.5 h-3.5" />}
            className="text-xs font-bold"
          >
            Download PDF
          </Button>
          <Button
            id="qr-download-png-btn"
            variant="secondary"
            size="sm"
            isLoading={exportingType === 'png'}
            disabled={Boolean(exportingType)}
            onClick={handleDownloadPng}
            leftIcon={<Download className="w-3.5 h-3.5" />}
            className="text-xs font-bold"
          >
            Download PNG
          </Button>
          <Button
            id="qr-print-poster-btn"
            variant="outline"
            size="sm"
            isLoading={exportingType === 'print'}
            disabled={Boolean(exportingType)}
            onClick={handlePrint}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            className="text-xs font-semibold"
          >
            Print
          </Button>
          <Button
            id="qr-copy-link-btn"
            variant="outline"
            size="sm"
            onClick={onCopyLink}
            leftIcon={copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            className="text-xs font-semibold"
          >
            {copied ? 'Copied' : 'Copy Link'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
