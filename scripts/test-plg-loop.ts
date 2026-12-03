import {
  extractDisplayReviewPath,
  generateQrDataUrl,
  getPosterFileName,
  getPosterFooterParts,
  POSTER_SPECS,
} from '../src/lib/qrPosterGenerator';
import { buildSignupUrlWithRef } from '../src/lib/referralTracker';
import { ZELLONAI_THANKYOU_REF_URL } from '../src/components/public/ThankYouViralHook';

function assert(condition: boolean, label: string) {
  if (!condition) {
    console.error(`✗ FAIL: ${label}`);
    process.exitCode = 1;
  } else {
    console.log(`✓ PASS: ${label}`);
  }
}

async function main() {
  console.log('--- Testing ZellonAI PLG Loop Components & Helpers ---');

  assert(POSTER_SPECS.a5.widthPx === 1748 && POSTER_SPECS.a5.heightPx === 2480, 'A5 poster dimensions match 300 DPI');
  assert(POSTER_SPECS.a4.widthPx === 2480 && POSTER_SPECS.a4.heightPx === 3508, 'A4 poster dimensions match 300 DPI');
  assert(POSTER_SPECS.a5.widthMm === 148 && POSTER_SPECS.a5.heightMm === 210, 'A5 PDF size is 148x210 mm');
  assert(POSTER_SPECS.a4.widthMm === 210 && POSTER_SPECS.a4.heightMm === 297, 'A4 PDF size is 210x297 mm');

  const hinglish = getPosterFooterParts('hinglish');
  assert(
    hinglish.fullText === 'Apni dukan ke liye aisa Free QR banwayein → zellonai.online',
    'Hinglish poster footer text matches spec'
  );

  const english = getPosterFooterParts('english');
  assert(
    english.fullText === 'Get a Free Review QR for your shop → zellonai.online',
    'English poster footer text matches spec'
  );

  assert(
    getPosterFileName('Solita Solutions', 'a5', 'pdf') === 'solita-solutions-review-qr-a5.pdf',
    'PDF filename sanitizes shop name'
  );
  assert(
    getPosterFileName('Apex Dental Care', 'a4', 'png') === 'apex-dental-care-review-qr-a4.png',
    'PNG filename sanitizes shop name'
  );

  assert(
    extractDisplayReviewPath('https://zellonai.online/r/solita/') === 'zellonai.online/r/solita',
    'Display path strips trailing slash cleanly'
  );

  const qrUrl = await generateQrDataUrl('https://zellonai.online/r/solita', 256);
  assert(qrUrl.startsWith('data:image/png;base64,'), 'Local QR generator produces PNG data URL');

  assert(
    ZELLONAI_THANKYOU_REF_URL === 'https://zellonai.online/?ref=qr_thankyou',
    'Thank-you viral CTA URL includes ?ref=qr_thankyou'
  );
  assert(
    buildSignupUrlWithRef('/signup', 'qr_thankyou') === '/signup?ref=qr_thankyou',
    'Signup URL helper preserves ref parameter'
  );

  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  pdf.addImage(qrUrl, 'PNG', 10, 10, 50, 50);
  const pdfOutput = pdf.output('arraybuffer');
  assert(pdfOutput.byteLength > 500, 'jsPDF successfully generates A5 PDF output');

  console.log('--- ALL PLG TESTS COMPLETED ---');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
