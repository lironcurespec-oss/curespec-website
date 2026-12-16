/* Curespec cookie consent
   - Reads/writes the stored choice (localStorage)
   - Renders a bottom bar (first visit) and a preferences modal (any time)
   - Updates Google Consent Mode v2 via gtag('consent', ...)
   - Only loads Meta Pixel / Microsoft Clarity once the matching category is granted
   - Exposes no tracking call of its own beyond what was already on each page
*/
(function () {
  'use strict';

  var STORAGE_KEY = 'curespec_consent_v1';
  var META_PIXEL_ID = '1387872630185592';
  var CLARITY_ID = 'w3dtjamm68';

  var isHebrew = (document.documentElement.lang || '').toLowerCase().indexOf('he') === 0;

  var STR = {
    en: {
      title: 'We use cookies',
      body: 'We use cookies to run this site and, with your permission, to understand how it is used and to measure our campaigns. Essential cookies are always on and cannot be switched off.',
      acceptAll: 'Accept All',
      rejectAll: 'Reject All',
      manage: 'Manage Preferences',
      modalTitle: 'Cookie Preferences',
      essentialTitle: 'Essential',
      essentialDesc: 'Required for the site to work (e.g. remembering this choice). Always on.',
      analyticsTitle: 'Analytics',
      analyticsDesc: 'Helps us understand how visitors use the site (Google Analytics, Microsoft Clarity).',
      marketingTitle: 'Marketing',
      marketingDesc: 'Used to measure and improve our ad campaigns (Google Ads, Meta).',
      save: 'Save Preferences',
      close: 'Close'
    },
    he: {
      title: 'אנחנו משתמשים בעוגיות',
      body: 'אנחנו משתמשים בעוגיות כדי להפעיל את האתר, ובכפוף להסכמתכם, כדי להבין כיצד הוא בשימוש ולמדוד את הקמפיינים שלנו. עוגיות חיוניות תמיד פעילות ולא ניתן לכבות אותן.',
      acceptAll: 'אישור הכול',
      rejectAll: 'דחיית הכול',
      manage: 'ניהול העדפות',
      modalTitle: 'העדפות עוגיות',
      essentialTitle: 'חיוניות',
      essentialDesc: 'נדרשות להפעלת האתר (למשל, זכירת הבחירה הזו). תמיד פעילות.',
      analyticsTitle: 'אנליטיקס',
      analyticsDesc: 'עוזר לנו להבין כיצד מבקרים משתמשים באתר (Google Analytics, Microsoft Clarity).',
      marketingTitle: 'שיווק',
      marketingDesc: 'משמש למדידה ולשיפור הקמפיינים הפרסומיים שלנו (Google Ads, Meta).',
      save: 'שמירת העדפות',
      close: 'סגירה'
    }
  };
  var T = isHebrew ? STR.he : STR.en;

  function readConsent() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (typeof parsed.analytics === 'boolean' && typeof parsed.marketing === 'boolean') return parsed;
      return null;
    } catch (e) { return null; }
  }

  function writeConsent(analytics, marketing) {
    var value = { analytics: !!analytics, marketing: !!marketing, ts: Date.now() };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch (e) { /* storage unavailable, choice still applied for this page view */ }
    return value;
  }

  function updateGtagConsent(analytics, marketing) {
    if (typeof window.gtag !== 'function') return;
    var g = marketing ? 'granted' : 'denied';
    var a = analytics ? 'granted' : 'denied';
    window.gtag('consent', 'update', {
      'ad_storage': g,
      'ad_user_data': g,
      'ad_personalization': g,
      'analytics_storage': a
    });
  }

  function insertScript(t) {
    var y = document.getElementsByTagName('script')[0];
    if (y && y.parentNode) { y.parentNode.insertBefore(t, y); }
    else { (document.head || document.documentElement).appendChild(t); }
  }

  function loadClarity() {
    if (window.clarity) return;
    (function (c, l, a, r, i, t) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
      insertScript(t);
    })(window, document, 'clarity', 'script', CLARITY_ID);
  }

  function loadMetaPixel() {
    if (window.fbq) return;
    (function (f, b, e, v, n, t) {
      if (f.fbq) return;
      n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = true; t.src = v;
      insertScript(t);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    /* Disable Meta's automatic DOM scraping / advanced matching: Curespec pages collect
       health-related fields alongside name/email/phone, and we do not want the pixel
       auto-detecting and hashing page form fields on its own. */
    window.fbq('set', 'autoConfig', false, META_PIXEL_ID);
    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
  }

  function applyConsent(analytics, marketing) {
    updateGtagConsent(analytics, marketing);
    if (analytics) loadClarity();
    if (marketing) loadMetaPixel();
  }

  /* ---------- UI ---------- */

  var banner, modal, backdrop;

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in attrs) { if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]); }
    if (html !== undefined) e.innerHTML = html;
    return e;
  }

  function buildBanner() {
    banner = el('div', { id: 'cc-banner', role: 'dialog', 'aria-live': 'polite', 'aria-label': T.title });
    banner.innerHTML =
      '<div class="cc-banner-inner">' +
        '<div class="cc-banner-text"><strong>' + T.title + '</strong><p>' + T.body + '</p></div>' +
        '<div class="cc-banner-actions">' +
          '<button type="button" class="cc-btn cc-btn-ghost" data-cc="manage">' + T.manage + '</button>' +
          '<button type="button" class="cc-btn cc-btn-outline" data-cc="reject">' + T.rejectAll + '</button>' +
          '<button type="button" class="cc-btn cc-btn-primary" data-cc="accept">' + T.acceptAll + '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(banner);
    banner.addEventListener('click', onBannerClick);
  }

  function hideBanner() {
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
  }

  function onBannerClick(e) {
    var action = e.target && e.target.getAttribute && e.target.getAttribute('data-cc');
    if (!action) return;
    if (action === 'accept') {
      var v = writeConsent(true, true);
      applyConsent(v.analytics, v.marketing);
      hideBanner();
    } else if (action === 'reject') {
      var v2 = writeConsent(false, false);
      applyConsent(v2.analytics, v2.marketing);
      hideBanner();
    } else if (action === 'manage') {
      openModal();
    }
  }

  function buildModal(current) {
    var c = current || { analytics: false, marketing: false };
    backdrop = el('div', { id: 'cc-backdrop' });
    modal = el('div', { id: 'cc-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': T.modalTitle });
    modal.innerHTML =
      '<div class="cc-modal-inner">' +
        '<div class="cc-modal-head"><h2>' + T.modalTitle + '</h2>' +
          '<button type="button" class="cc-close" data-cc="close" aria-label="' + T.close + '">&times;</button>' +
        '</div>' +
        '<div class="cc-modal-body">' +
          '<div class="cc-row">' +
            '<div class="cc-row-text"><strong>' + T.essentialTitle + '</strong><p>' + T.essentialDesc + '</p></div>' +
            '<label class="cc-switch cc-switch-locked"><input type="checkbox" checked disabled><span></span></label>' +
          '</div>' +
          '<div class="cc-row">' +
            '<div class="cc-row-text"><strong>' + T.analyticsTitle + '</strong><p>' + T.analyticsDesc + '</p></div>' +
            '<label class="cc-switch"><input type="checkbox" id="cc-toggle-analytics"' + (c.analytics ? ' checked' : '') + '><span></span></label>' +
          '</div>' +
          '<div class="cc-row">' +
            '<div class="cc-row-text"><strong>' + T.marketingTitle + '</strong><p>' + T.marketingDesc + '</p></div>' +
            '<label class="cc-switch"><input type="checkbox" id="cc-toggle-marketing"' + (c.marketing ? ' checked' : '') + '><span></span></label>' +
          '</div>' +
        '</div>' +
        '<div class="cc-modal-actions">' +
          '<button type="button" class="cc-btn cc-btn-outline" data-cc="reject">' + T.rejectAll + '</button>' +
          '<button type="button" class="cc-btn cc-btn-outline" data-cc="accept">' + T.acceptAll + '</button>' +
          '<button type="button" class="cc-btn cc-btn-primary" data-cc="save">' + T.save + '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(backdrop);
    document.body.appendChild(modal);
    backdrop.addEventListener('click', closeModal);
    modal.addEventListener('click', onModalClick);
  }

  function onModalClick(e) {
    var action = e.target && e.target.getAttribute && e.target.getAttribute('data-cc');
    if (!action) return;
    if (action === 'close') { closeModal(); return; }
    if (action === 'accept') {
      var v = writeConsent(true, true);
      applyConsent(v.analytics, v.marketing);
      closeModal(); hideBanner();
      return;
    }
    if (action === 'reject') {
      var v2 = writeConsent(false, false);
      applyConsent(v2.analytics, v2.marketing);
      closeModal(); hideBanner();
      return;
    }
    if (action === 'save') {
      var analyticsEl = document.getElementById('cc-toggle-analytics');
      var marketingEl = document.getElementById('cc-toggle-marketing');
      var v3 = writeConsent(analyticsEl && analyticsEl.checked, marketingEl && marketingEl.checked);
      applyConsent(v3.analytics, v3.marketing);
      closeModal(); hideBanner();
    }
  }

  function closeModal() {
    if (modal && modal.parentNode) modal.parentNode.removeChild(modal);
    if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    modal = null; backdrop = null;
  }

  function openModal() {
    if (modal) return;
    buildModal(readConsent());
  }

  /* Footer "Cookie Settings" link, present on every page */
  function wireFooterLink() {
    var links = document.querySelectorAll('.cc-settings-link');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function (e) {
        e.preventDefault();
        openModal();
      });
    }
  }

  function init() {
    wireFooterLink();
    var stored = readConsent();
    if (stored) {
      // Re-affirm consent state for gtag and load any script that should already be active
      applyConsent(stored.analytics, stored.marketing);
    } else {
      buildBanner();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
