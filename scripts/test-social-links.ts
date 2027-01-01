import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_SOCIAL_SECTION_TITLE,
  buildWhatsAppChatUrl,
  getVisibleSocialButtons,
  hasVisibleSocialLinks,
  normalizeWhatsAppNumber,
  sanitizeHttpsUrl,
  sanitizeSocialLinks,
  validateSocialLinksInput,
} from '../src/lib/socialLinks';
import { SocialQuickLinksBar } from '../src/components/public/SocialQuickLinksBar';

function runTests() {
  // 1. HTTPS URL sanitization
  assert.equal(sanitizeHttpsUrl('https://instagram.com/zellonai'), 'https://instagram.com/zellonai');
  assert.equal(sanitizeHttpsUrl('  https://facebook.com/myshop  '), 'https://facebook.com/myshop');
  assert.equal(sanitizeHttpsUrl('http://insecure.example.com'), '', 'http:// must be rejected');
  assert.equal(sanitizeHttpsUrl('javascript:alert(1)'), '', 'javascript: must be rejected');
  assert.equal(sanitizeHttpsUrl('JAVASCRIPT:alert(1)'), '', 'uppercase JAVASCRIPT: must be rejected');
  assert.equal(sanitizeHttpsUrl('data:text/html,<script>alert(1)</script>'), '', 'data: must be rejected');
  assert.equal(sanitizeHttpsUrl('vbscript:msgbox(1)'), '', 'vbscript: must be rejected');
  assert.equal(sanitizeHttpsUrl('ftp://files.example.com'), '', 'ftp: must be rejected');
  assert.equal(sanitizeHttpsUrl('instagram.com/no-scheme'), '', 'missing https:// must be rejected');
  assert.equal(sanitizeHttpsUrl('https://user:pass@example.com'), '', 'embedded credentials must be rejected');
  assert.equal(sanitizeHttpsUrl('not a url'), '', 'malformed URL must be rejected');
  assert.equal(sanitizeHttpsUrl(''), '');
  assert.equal(sanitizeHttpsUrl(null), '');

  // 2. WhatsApp number normalization
  assert.equal(normalizeWhatsAppNumber('919341718066'), '919341718066');
  assert.equal(normalizeWhatsAppNumber('+91 93417-18066'), '919341718066');
  assert.equal(normalizeWhatsAppNumber('9341718066'), '919341718066', '10-digit Indian mobile auto-prefixes 91');
  assert.equal(normalizeWhatsAppNumber('09341718066'), '919341718066', '11-digit 0-prefixed mobile normalizes to 91');
  assert.equal(normalizeWhatsAppNumber('00919341718066'), '919341718066', '00 international prefix stripped');
  assert.equal(normalizeWhatsAppNumber('14155551234'), '14155551234', 'international E.164 preserved');
  assert.equal(normalizeWhatsAppNumber('12345'), '', 'too short rejected');
  assert.equal(normalizeWhatsAppNumber('1234567890123456'), '', 'too long rejected');
  assert.equal(normalizeWhatsAppNumber('javascript:919341718066'), '', 'alphabetic scheme rejected');
  assert.equal(normalizeWhatsAppNumber(''), '');

  // 3. WhatsApp URL building & prefill encoding
  assert.equal(
    buildWhatsAppChatUrl('+91 93417 18066', 'Hi, I just visited & scanned your QR!'),
    'https://wa.me/919341718066?text=Hi%2C%20I%20just%20visited%20%26%20scanned%20your%20QR!'
  );
  assert.equal(buildWhatsAppChatUrl('919341718066', ''), 'https://wa.me/919341718066');
  assert.equal(buildWhatsAppChatUrl('bad', 'Hello'), '');

  // 4. Config sanitization & defaults
  const sanitizedEmpty = sanitizeSocialLinks(undefined);
  assert.equal(sanitizedEmpty.show_social_below_feedback, true);
  assert.equal(sanitizedEmpty.social_section_title, DEFAULT_SOCIAL_SECTION_TITLE);
  assert.equal(hasVisibleSocialLinks(sanitizedEmpty), false);

  const sanitizedMixed = sanitizeSocialLinks({
    whatsapp_number: '+91 93417-18066',
    whatsapp_prefill: 'Hello from QR',
    instagram_url: 'javascript:alert(1)',
    facebook_url: 'https://facebook.com/zellonai',
    website_url: 'http://unsafe.example.com',
    youtube_url: 'https://youtube.com/@zellonai',
    x_url: 'https://x.com/zellonai',
    show_social_below_feedback: true,
    social_section_title: 'Follow Our Shop',
  });
  assert.equal(sanitizedMixed.whatsapp_number, '919341718066');
  assert.equal(sanitizedMixed.instagram_url, undefined);
  assert.equal(sanitizedMixed.website_url, undefined);
  assert.equal(sanitizedMixed.facebook_url, 'https://facebook.com/zellonai');
  assert.equal(sanitizedMixed.youtube_url, 'https://youtube.com/@zellonai');
  assert.equal(sanitizedMixed.x_url, 'https://x.com/zellonai');

  // 5. Validation errors for dashboard form
  const errors = validateSocialLinksInput({
    instagram_url: 'http://instagram.com/shop',
    facebook_url: 'javascript:void(0)',
    whatsapp_number: '123',
    website_url: 'https://zellonai.online',
  });
  assert.ok(errors.instagram_url, 'http instagram should fail validation');
  assert.ok(errors.facebook_url, 'javascript facebook should fail validation');
  assert.ok(errors.whatsapp_number, 'short whatsapp should fail validation');
  assert.equal(errors.website_url, undefined, 'valid https website should pass');

  // 6. Visibility toggle & ordering
  assert.equal(getVisibleSocialButtons({ ...sanitizedMixed, show_social_below_feedback: false }).length, 0);
  const visible = getVisibleSocialButtons(sanitizedMixed);
  assert.deepEqual(
    visible.map((b) => b.platform),
    ['whatsapp', 'facebook', 'youtube', 'x']
  );

  // 7. Conditional rendering tests (backward compatibility)
  const emptyMarkup = renderToStaticMarkup(React.createElement(SocialQuickLinksBar, { socialLinks: undefined }));
  assert.equal(emptyMarkup, '', 'Empty socialLinks must render nothing');

  const hiddenMarkup = renderToStaticMarkup(
    React.createElement(SocialQuickLinksBar, {
      socialLinks: { whatsapp_number: '919341718066', show_social_below_feedback: false },
    })
  );
  assert.equal(hiddenMarkup, '', 'Hidden toggle must render nothing');

  const activeMarkup = renderToStaticMarkup(
    React.createElement(SocialQuickLinksBar, {
      socialLinks: {
        whatsapp_number: '+91 93417-18066',
        whatsapp_prefill: 'Hi there',
        instagram_url: 'https://instagram.com/myshop',
        facebook_url: 'javascript:alert(1)',
        website_url: 'https://myshop.in',
        social_section_title: 'Connect With Us',
      },
      variant: 'dark-pro',
    })
  );
  assert.ok(activeMarkup.includes('Connect With Us'), 'Section title should render');
  assert.ok(activeMarkup.includes('https://wa.me/919341718066?text=Hi%20there'), 'Safe WhatsApp link should render');
  assert.ok(activeMarkup.includes('https://instagram.com/myshop'), 'Valid Instagram link should render');
  assert.ok(activeMarkup.includes('https://myshop.in'), 'Valid Website link should render');
  assert.ok(!activeMarkup.includes('javascript:'), 'Unsafe javascript: URL must never render');
  assert.ok(!activeMarkup.includes('Facebook'), 'Invalid Facebook link must not render');
  assert.ok(activeMarkup.includes('rel="noopener noreferrer"'), 'External links must include rel=noopener noreferrer');
  assert.ok(activeMarkup.includes('#07221B'), 'Dark Pro surface styling should apply when variant=dark-pro');

  console.log('ALL SOCIAL QUICK LINKS TESTS PASSED (7/7 groups)');
}

runTests();
