import QRCode from 'qrcode';

export type PosterSize = 'a5' | 'a4';
export type PosterLanguage = 'hinglish' | 'english';

export interface PosterSpec {
  size: PosterSize;
  label: string;
  dimensionsLabel: string;
  widthPx: number;
  heightPx: number;
  widthMm: number;
  heightMm: number;
}

export const POSTER_SPECS: Record<PosterSize, PosterSpec> = {
  a5: {
    size: 'a5',
    label: 'A5 Counter Stand',
    dimensionsLabel: '148 × 210 mm (300 DPI)',
    widthPx: 1748,
    heightPx: 2480,
    widthMm: 148,
    heightMm: 210,
  },
  a4: {
    size: 'a4',
    label: 'A4 Wall Poster',
    dimensionsLabel: '210 × 297 mm (300 DPI)',
    widthPx: 2480,
    heightPx: 3508,
    widthMm: 210,
    heightMm: 297,
  },
};

export interface PosterRenderOptions {
  businessName: string;
  reviewLink: string;
  brandColor?: string;
  size?: PosterSize;
  footerLanguage?: PosterLanguage;
}

export function getPosterFooterParts(language: PosterLanguage = 'hinglish'): {
  prefix: string;
  brandDomain: string;
  fullText: string;
} {
  const prefix =
    language === 'english'
      ? 'Get a Free Review QR for your shop → '
      : 'Apni dukan ke liye aisa Free QR banwayein → ';
  const brandDomain = 'zellonai.online';
  return {
    prefix,
    brandDomain,
    fullText: `${prefix}${brandDomain}`,
  };
}

export function getPosterFileName(
  businessName: string,
  size: PosterSize,
  ext: 'png' | 'pdf'
): string {
  const safeBase =
    (businessName || 'zellonai-shop')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'zellonai-shop';
  return `${safeBase}-review-qr-${size}.${ext}`;
}

export function extractDisplayReviewPath(reviewLink: string): string {
  try {
    const parsed = new URL(reviewLink);
    return `${parsed.host}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return reviewLink;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeHexColor(hex?: string): string {
  if (hex && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return hex.trim();
  }
  return '#4f46e5';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < 5; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['Your Business'];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        // Word itself exceeds maxWidth — truncate gracefully
        let clipped = word;
        while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        lines.push(`${clipped}…`);
        current = '';
      }
      if (lines.length === maxLines) {
        break;
      }
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  } else if (current && lines.length === maxLines) {
    // Append ellipsis to last line if text was truncated
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}…`;
  }

  return lines;
}

/**
 * Generates a crisp local QR code Data URL without relying on external image servers.
 */
export async function generateQrDataUrl(reviewLink: string, width = 512): Promise<string> {
  return QRCode.toDataURL(reviewLink, {
    width,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

/**
 * Renders a high-resolution (300 DPI) printable A5/A4 "Billboard" QR poster to an offscreen Canvas.
 */
export async function renderQrPosterCanvas(options: PosterRenderOptions): Promise<HTMLCanvasElement> {
  const size = options.size || 'a5';
  const spec = POSTER_SPECS[size];
  const s = spec.widthPx / 1748; // Normalized against A5 300 DPI baseline
  const accent = normalizeHexColor(options.brandColor);
  const shopName = (options.businessName || 'Your Business').trim();
  const footerParts = getPosterFooterParts(options.footerLanguage || 'hinglish');
  const displayPath = extractDisplayReviewPath(options.reviewLink);

  if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
    try {
      await (document as any).fonts.ready;
    } catch {
      // Proceed with fallback sans-serif
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = spec.widthPx;
  canvas.height = spec.heightPx;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas context for poster export.');
  }

  const W = spec.widthPx;
  const H = spec.heightPx;
  const fontFamily = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  // 1. White Print Background & Subtle Outer Frame
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative corner glow (light & printer-friendly)
  const bgGlow = ctx.createRadialGradient(W / 2, 0, 50 * s, W / 2, 0, 950 * s);
  bgGlow.addColorStop(0, `${accent}14`);
  bgGlow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, W, 950 * s);

  // Outer card trim guide
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = Math.max(2, 4 * s);
  drawRoundedRect(ctx, 44 * s, 44 * s, W - 88 * s, H - 88 * s, 56 * s);
  ctx.stroke();

  // Top brand accent strip clipped inside top edge
  ctx.save();
  drawRoundedRect(ctx, 44 * s, 44 * s, W - 88 * s, H - 88 * s, 56 * s);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.fillRect(44 * s, 44 * s, W - 88 * s, 44 * s);
  ctx.restore();

  // 2. Top Category Pill ("SHARE YOUR FEEDBACK")
  const pillY = 165 * s;
  const pillW = 540 * s;
  const pillH = 66 * s;
  ctx.fillStyle = `${accent}15`;
  ctx.strokeStyle = `${accent}40`;
  ctx.lineWidth = 2.5 * s;
  drawRoundedRect(ctx, (W - pillW) / 2, pillY, pillW, pillH, 33 * s);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = `800 ${Math.round(28 * s)}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RATE YOUR EXPERIENCE', W / 2, pillY + pillH / 2 + 1 * s);

  // 3. Shop Name at the Top (auto-wrapped up to 2 lines)
  const shopFontSize = shopName.length > 26 ? Math.round(78 * s) : Math.round(94 * s);
  ctx.font = `800 ${shopFontSize}px ${fontFamily}`;
  ctx.fillStyle = '#0f172a';
  const nameLines = wrapTextLines(ctx, shopName, W - 220 * s, 2);
  const lineHeight = shopFontSize * 1.18;
  const nameStartY = nameLines.length === 1 ? 335 * s : 300 * s;

  nameLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, nameStartY + idx * lineHeight);
  });

  // 4. Five Golden Stars Row
  const starsY = nameLines.length === 1 ? 455 * s : 495 * s;
  const starGap = 96 * s;
  const starStartX = W / 2 - starGap * 2;
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 3 * s;
  for (let i = 0; i < 5; i++) {
    drawStar(ctx, starStartX + i * starGap, starsY, 36 * s, 16 * s);
  }

  // 5. Center Scannable QR Code Frame
  const qrCanvasSize = Math.round(920 * s);
  const qrOffscreen = document.createElement('canvas');
  await QRCode.toCanvas(qrOffscreen, options.reviewLink, {
    width: qrCanvasSize,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });

  const qrBoxPad = 56 * s;
  const qrBoxSize = qrCanvasSize + qrBoxPad * 2;
  const qrBoxX = (W - qrBoxSize) / 2;
  const qrBoxY = Math.round(575 * s);

  // Subtle drop shadow behind QR card
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.10)';
  ctx.shadowBlur = 44 * s;
  ctx.shadowOffsetY = 18 * s;
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 52 * s);
  ctx.fill();
  ctx.restore();

  // Crisp dark border around QR card
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10 * s;
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 52 * s);
  ctx.stroke();

  ctx.drawImage(qrOffscreen, qrBoxX + qrBoxPad, qrBoxY + qrBoxPad, qrCanvasSize, qrCanvasSize);

  // 6. Primary Call-To-Action ("Scan to Review Us")
  const ctaY = qrBoxY + qrBoxSize + 125 * s;
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 ${Math.round(86 * s)}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Scan to Review Us', W / 2, ctaY);

  ctx.fillStyle = '#475569';
  ctx.font = `600 ${Math.round(36 * s)}px ${fontFamily}`;
  ctx.fillText('Point your phone camera at the QR code • Takes 10 seconds', W / 2, ctaY + 86 * s);

  // Clean short link badge
  const linkPillY = ctaY + 148 * s;
  ctx.font = `700 ${Math.round(30 * s)}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  const linkTextW = ctx.measureText(displayPath).width;
  const linkPillW = Math.min(W - 220 * s, linkTextW + 84 * s);
  const linkPillH = 68 * s;

  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.5 * s;
  drawRoundedRect(ctx, (W - linkPillW) / 2, linkPillY, linkPillW, linkPillH, 34 * s);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.fillText(displayPath, W / 2, linkPillY + linkPillH / 2 + 1 * s, linkPillW - 48 * s);

  // 7. Non-Intrusive Branded Viral Footer
  const footerDividerY = H - 178 * s;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(140 * s, footerDividerY);
  ctx.lineTo(W - 140 * s, footerDividerY);
  ctx.stroke();

  const footerCenterY = H - 112 * s;
  const prefixFont = `600 ${Math.round(30 * s)}px ${fontFamily}`;
  const domainFont = `800 ${Math.round(31 * s)}px ${fontFamily}`;

  ctx.font = prefixFont;
  const prefixW = ctx.measureText(footerParts.prefix).width;
  ctx.font = domainFont;
  const domainW = ctx.measureText(footerParts.brandDomain).width;
  const totalFooterW = prefixW + domainW;
  const footerStartX = (W - totalFooterW) / 2;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = prefixFont;
  ctx.fillStyle = '#64748b';
  ctx.fillText(footerParts.prefix, footerStartX, footerCenterY);

  ctx.font = domainFont;
  ctx.fillStyle = accent;
  ctx.fillText(footerParts.brandDomain, footerStartX + prefixW, footerCenterY);

  return canvas;
}

/**
 * Triggers a high-resolution PNG download of the printable billboard QR poster.
 */
export async function downloadPosterPng(options: PosterRenderOptions): Promise<void> {
  const size = options.size || 'a5';
  const canvas = await renderQrPosterCanvas(options);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result);
        return;
      }
      // Fallback for mobile WebViews where canvas.toBlob returns null
      try {
        const dataUrl = canvas.toDataURL('image/png');
        const [meta, b64] = dataUrl.split(',');
        const mime = meta?.match(/:(.*?);/)?.[1] || 'image/png';
        const bin = atob(b64 || '');
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        resolve(new Blob([arr], { type: mime }));
      } catch {
        reject(new Error('Failed to encode PNG poster.'));
      }
    }, 'image/png');
  });

  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = getPosterFileName(options.businessName, size, 'png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Generates and downloads an exact A5 or A4 print-ready PDF using lazy-loaded jsPDF.
 */
export async function downloadPosterPdf(options: PosterRenderOptions): Promise<void> {
  const size = options.size || 'a5';
  const spec = POSTER_SPECS[size];
  const canvas = await renderQrPosterCanvas(options);
  const imgData = canvas.toDataURL('image/png');

  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: size,
    compress: true,
  });

  pdf.setProperties({
    title: `${options.businessName || 'ZellonAI'} — Review QR Poster`,
    subject: 'Printable Customer Review QR Poster',
    creator: 'ZellonAI (zellonai.online)',
  });

  pdf.addImage(imgData, 'PNG', 0, 0, spec.widthMm, spec.heightMm, undefined, 'FAST');
  pdf.save(getPosterFileName(options.businessName, size, 'pdf'));
}

/**
 * Opens a clean print-only dialog containing just the formatted A5/A4 poster.
 */
export async function printPoster(options: PosterRenderOptions): Promise<void> {
  const size = options.size || 'a5';
  const spec = POSTER_SPECS[size];
  const canvas = await renderQrPosterCanvas(options);
  const dataUrl = canvas.toDataURL('image/png');

  const printWin = window.open('', '_blank', 'width=820,height=1040');
  if (!printWin) {
    // Fallback if popup is blocked
    window.print();
    return;
  }

  const safeTitle = escapeHtml(options.businessName || 'ZellonAI');
  printWin.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${safeTitle} — QR Poster (${size.toUpperCase()})</title>
        <style>
          @page { size: ${spec.size} portrait; margin: 0; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          html, body { width: 100%; height: 100%; background: #ffffff; display: flex; align-items: center; justify-content: center; }
          img { width: ${spec.widthMm}mm; height: ${spec.heightMm}mm; max-width: 100vw; max-height: 100vh; object-fit: contain; display: block; }
        </style>
      </head>
      <body>
        <img id="poster-img" src="${dataUrl}" alt="Printable Review QR Poster" />
        <script>
          const img = document.getElementById('poster-img');
          const triggerPrint = () => {
            window.focus();
            window.print();
          };
          if (img.complete) setTimeout(triggerPrint, 100);
          else img.onload = () => setTimeout(triggerPrint, 100);
        </script>
      </body>
    </html>
  `);
  printWin.document.close();
}
