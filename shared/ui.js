/* Bagian tampilan bersama halaman peran: ikon, tema terang/gelap, dan logo.
   Ikon dan cara kerja tema disalin dari aplikasi Admin (admin/index.html) supaya tampilannya sama.
   Kunci tema `simrat-theme` sama dengan aplikasi Admin, jadi pilihan terang/gelap ikut di semua halaman. */
(function () {
  'use strict';
  var PCM = window.PCM = window.PCM || {};
  var ROOT = new URL('../', document.currentScript.src).href;

  var I={
   home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
   inbox:'<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5.5 5h13l1.5 8v6H4v-6z"/>',
   send:'<path d="M4 12l16-8-6 16-3-7z"/><path d="M11 13l9-9"/>',
   bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
   search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/>',
   chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
   forward:'<path d="M15 5l6 6-6 6"/><path d="M21 11H9a6 6 0 0 0-6 6v2"/>',
   cam:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
   alert:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
   check:'<path d="M5 12l5 5 9-10"/>',
   lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
   doc:'<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
   plus:'<path d="M12 5v14M5 12h14"/>',
   x:'<path d="M6 6l12 12M18 6L6 18"/>',
   sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
   moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
   logout:'<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
   eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
   eyeoff:'<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A16.5 16.5 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
   user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
   shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
   grid:'<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
   info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>',
   arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
   clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
   wa:'<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.3 2 2.2 4.1 4.5 4.6l1.2-1.2 1.8.8c-.2 1.2-1.2 1.9-2.3 1.8C10.9 15.2 8.4 12.6 8 10.4c-.1-1.1.6-2 1.7-2.2l.8 1.8z"/>',
   key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
   tg:'<path d="M21 4L3 11l6 2.2L18 7l-7 7.6.3 5.4 3.2-4 4.5 3.5z"/>'
  };
  I.wallet='<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/><path d="M16 13.5h2"/>';
  I.receipt='<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>';
  I.box='<path d="M3 7.5l9-4.5 9 4.5-9 4.5z"/><path d="M3 7.5v9l9 4.5 9-4.5v-9"/><path d="M12 12v9"/>';
  I.users='<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1"/><path d="M16 5.5a3 3 0 0 1 0 5.5M18 14.5a5 5 0 0 1 3 4.5v1"/>';
  I.flag='<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>';
  I.building='<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-4h4v4"/>';
  I.house='<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>';
  I.chev='<path d="M6 9l6 6 6-6"/>';
  I.mail='<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>';
  I.menu='<path d="M4 7h16M4 12h16M4 17h16"/>';
  I.cal='<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>';
  I.pen='<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>';
  I.archive='<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>';
  I.down='<path d="M12 4v14M6 12l6 6 6-6"/>';
  I.up='<path d="M12 20V6M6 12l6-6 6 6"/>';
  /* Bendahara: koin berlambang dolar dengan panah masuk (turun ke koin) dan keluar (naik dari koin) */
  I.masuk='<circle cx="12" cy="6.2" r="4.7" stroke-width="1.5"/><path stroke-width="1.1" d="M12 3.6v5.2M13.4 4.9 c-.3-.4-.8-.6-1.4-.6-.8 0-1.4.4-1.4 1 0 1.3 2.9.7 2.9 2 0 .6-.6 1-1.5 1-.6 0-1.1-.2-1.4-.6"/><path d="M12 13.5v7M8.8 17.8l3.2 3.2 3.2-3.2"/>';
  I.keluar='<circle cx="12" cy="17.8" r="4.7" stroke-width="1.5"/><path stroke-width="1.1" d="M12 15.2v5.2M13.4 16.5 c-.3-.4-.8-.6-1.4-.6-.8 0-1.4.4-1.4 1 0 1.3 2.9.7 2.9 2 0 .6-.6 1-1.5 1-.6 0-1.1-.2-1.4-.6"/><path d="M12 10.5v-7M8.8 6.2L12 3l3.2 3.2"/>';
  I.book='<path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>';
  I.tree='<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>';
  I.photo='<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>';
  I.pin='<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>';
  I.car='<path d="M3 15v-4l2-5h14l2 5v4"/><path d="M3 15h18v3H3z"/><circle cx="7.5" cy="18" r="1.5"/><circle cx="16.5" cy="18" r="1.5"/>';
  I.cap='<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/>';
  I.trash='<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>';
  I.cash='<rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.5"/>';
  I.bank='<path d="M3 9l9-5 9 5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>';
  I.phone='<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>';
  I.print='<path d="M7 9V4h10v5M7 17H5v-6h14v6h-2"/><path d="M7 14h10v6H7z"/>';
  I.link='<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>';

  function ic(n, cls) {
    return '<svg class="i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[n] || '') + '</svg>';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- tema ---------- */
  var THEME_KEY = 'simrat-theme';
  function curTheme() {
    var t = document.documentElement.dataset.theme;
    if (t) return t;
    return (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  function themeLabel() {
    var d = curTheme() === 'dark';
    return ic(d ? 'sun' : 'moon', 'i-s') + '<span class="lbl">' + (d ? 'Mode terang' : 'Mode gelap') + '</span>';
  }
  function applyTheme(t) {
    if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    var d = curTheme() === 'dark';
    [].forEach.call(document.querySelectorAll('[data-act="themeRow"]'), function (b) { b.innerHTML = themeLabel(); });
    [].forEach.call(document.querySelectorAll('[data-act="theme"]'), function (b) {
      b.innerHTML = ic(d ? 'sun' : 'moon');
      b.setAttribute('aria-label', d ? 'Ganti ke mode terang' : 'Ganti ke mode gelap');
      b.title = d ? 'Mode terang' : 'Mode gelap';
    });
    paintEmblems();
  }
  function toggleTheme() {
    var t = curTheme() === 'dark' ? 'light' : 'dark';
    lsSet(THEME_KEY, t);
    applyTheme(t);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-act="theme"],[data-act="themeRow"]');
    if (b) toggleTheme();
  });
  if (window.matchMedia) {
    try {
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        if (!lsGet(THEME_KEY)) applyTheme(null);
      });
    } catch (e) {}
  }

  /* ---------- logo: file putih transparan dari PCM; versi hijau dibuat untuk latar terang ---------- */
  var LOGO = { emblem: null, emblemGreen: null, banner: ROOT + 'logo-pcm-gombong-banner.svg' };
  function loadImg(src) {
    return new Promise(function (r) { var i = new Image(); i.onload = function () { r(i); }; i.onerror = function () { r(null); }; i.src = src; });
  }
  function trimAlpha(im, maxSide) {
    var c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    var d = g.getImageData(0, 0, c.width, c.height).data, x0 = c.width, x1 = 0, y0 = c.height, y1 = 0, x, y;
    for (y = 0; y < c.height; y++) for (x = 0; x < c.width; x++) {
      if (d[(y * c.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 <= x0) return null;
    var pad = 4, sx = Math.max(0, x0 - pad), sy = Math.max(0, y0 - pad);
    var sw = Math.min(c.width - sx, x1 - x0 + 1 + 2 * pad), sh = Math.min(c.height - sy, y1 - y0 + 1 + 2 * pad);
    var k = Math.min(1, maxSide / Math.max(sw, sh)), o = document.createElement('canvas');
    o.width = Math.round(sw * k); o.height = Math.round(sh * k);
    var og = o.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(c, sx, sy, sw, sh, 0, 0, o.width, o.height);
    return o;
  }
  function tint(cv, color) {
    var o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height;
    var g = o.getContext('2d'); g.drawImage(cv, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, o.width, o.height);
    return o;
  }
  var logoP = null;
  function logos() {
    if (logoP) return logoP;
    var limit = new Promise(function (r) { setTimeout(r, 2500); });
    logoP = Promise.race([
      loadImg(ROOT + 'logo-muhammadiyah-putih.webp').then(function (e) {
        try {
          if (e) {
            var c = trimAlpha(e, 480);
            if (c) { LOGO.emblem = c.toDataURL('image/png'); LOGO.emblemGreen = tint(c, '#07655E').toDataURL('image/png'); }
          }
        } catch (err) {}
        return LOGO;
      }),
      limit.then(function () { return LOGO; })
    ]);
    return logoP;
  }
  /* <img data-emblem="auto"> ikut tema (hijau di latar terang); data-emblem="white" selalu putih (sidebar) */
  function paintEmblems() {
    var auto = curTheme() === 'dark' ? LOGO.emblem : LOGO.emblemGreen;
    [].forEach.call(document.querySelectorAll('img[data-emblem]'), function (im) {
      var s = im.getAttribute('data-emblem') === 'white' ? LOGO.emblem : auto;
      if (s) im.src = s; else im.removeAttribute('src');
    });
  }

  PCM.ui = {
    root: ROOT, I: I, ic: ic, esc: esc, lsGet: lsGet, lsSet: lsSet,
    curTheme: curTheme, themeLabel: themeLabel, applyTheme: applyTheme, logos: logos, paintEmblems: paintEmblems, LOGO: LOGO,
    initial: function (s) {
      var w = String(s || '').replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean);
      if (!w.length) return '?';
      return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase();
    }
  };
  applyTheme(lsGet(THEME_KEY));
})();
