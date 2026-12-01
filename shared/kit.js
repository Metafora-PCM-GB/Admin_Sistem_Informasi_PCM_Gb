/* Bantuan umum untuk panel peran: format tanggal dan rupiah, tanggal Hijriah, kotak dialog, pesan singkat,
   pengecil foto, dan pembuat isian form. Bentuk dialog dan pesan sama dengan aplikasi Admin (kelas modal, sheet, toast). */
(function () {
  'use strict';
  var PCM = window.PCM, U = PCM.ui, esc = U.esc, ic = U.ic;

  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var HIJRI_M = ['Muharram', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir', 'Rajab', "Sya'ban", 'Ramadhan', 'Syawal', "Dzulqa'dah", 'Dzulhijjah'];

  function rp(n) { return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID'); }
  function num(n) { return Math.round(Number(n) || 0).toLocaleString('id-ID'); }
  function pad(n) { return String(n).padStart(2, '0'); }
  /* t: waktu epoch (ms) atau teks tanggal "2026-12-01" */
  function toDate(t) {
    if (typeof t === 'string' && /^\d{4}-\d{2}-\d{2}/.test(t)) { var p = t.slice(0, 10).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 9, 0); }
    return new Date(Number(t));
  }
  function tgl(t) {
    if (t == null || t === '' || (typeof t !== 'string' && !Number(t))) return '-';
    var d = toDate(t);
    return isNaN(d) ? '-' : d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear();
  }
  function tglPanjang(t) { var d = toDate(t); return isNaN(d) ? '-' : d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); }
  function iso(t) { var d = t == null ? new Date() : toDate(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fromIso(s) { if (!s) return null; var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 9, 0).getTime(); }
  /* selisih hari kalender dari hari ini; 0 = hari ini */
  function hari(t) {
    var d = toDate(t), n = new Date();
    return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
  }
  function uid(n) {
    var s = (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)).replace(/-/g, '');
    return s.slice(0, n || 20);
  }
  function hex16() {
    if (window.crypto && crypto.getRandomValues) {
      var a = new Uint8Array(8); crypto.getRandomValues(a);
      return [].map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    }
    return (Math.random().toString(16).slice(2) + '0000000000000000').slice(0, 16);
  }

  var hf = null;
  try { hf = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }); }
  catch (e) { try { hf = new Intl.DateTimeFormat('en-u-ca-islamic-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }); } catch (e2) { hf = null; } }
  function hijri(t) {
    if (!hf) return '';
    try {
      var p = hf.formatToParts(toDate(t)), g = function (k) { var x = p.filter(function (o) { return o.type === k; })[0]; return x ? parseInt(x.value, 10) : NaN; };
      var d = g('day'), m = g('month'), y = g('year');
      return d && m && y ? d + ' ' + HIJRI_M[m - 1] + ' ' + y + ' H' : '';
    } catch (e) { return ''; }
  }

  /* ---------- pesan singkat ---------- */
  function toast(msg) {
    var box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = ic('info') + '<span>' + esc(msg) + '</span>';
    box.appendChild(t);
    setTimeout(function () { t.remove(); }, 3600);
  }

  /* ---------- dialog ---------- */
  var openCount = 0;
  function modal(title, body, foot, narrow) {
    var root = document.createElement('div');
    root.className = 'modal';
    var last = document.activeElement;
    root.innerHTML =
      '<div class="sheet ' + (narrow === false ? '' : 'narrow') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
        '<div class="sheet-h"><h2>' + esc(title) + '</h2><button class="icon-btn" type="button" data-close aria-label="Tutup">' + ic('x') + '</button></div>' +
        '<div class="sheet-b"><div class="lg-err" data-err role="alert" hidden></div>' + body + '</div>' +
        (foot ? '<div class="sheet-f">' + foot + '</div>' : '') +
      '</div>';
    document.body.appendChild(root);
    document.body.style.overflow = 'hidden';
    openCount++;
    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      if (api.onClose) api.onClose();
      root.remove();
      if (--openCount <= 0) { openCount = 0; document.body.style.overflow = ''; }
      if (last && document.contains(last)) { try { last.focus({ preventScroll: true }); } catch (e) {} }
    }
    function onKey(e) { if (e.key === 'Escape' && root.parentNode && root === lastModal()) close(); }
    function lastModal() { var all = document.querySelectorAll('.modal'); return all[all.length - 1]; }
    document.addEventListener('keydown', onKey);
    root.addEventListener('click', function (e) {
      if (e.target === root || (e.target.closest && e.target.closest('[data-close]'))) close();
    });
    var first = root.querySelector('input:not([type=hidden]),select,textarea');
    var h = root.querySelector('.sheet-h .icon-btn');
    setTimeout(function () { try { (first || h).focus({ preventScroll: true }); } catch (e) {} }, 0);
    var api = {
      onClose: null,
      root: root,
      close: close,
      $: function (sel) { return root.querySelector(sel); },
      error: function (msg) { var e = root.querySelector('[data-err]'); e.textContent = msg || ''; e.hidden = !msg; if (msg) root.querySelector('.sheet-b').scrollIntoView({ block: 'start' }); }
    };
    return api;
  }

  /* dialog isian: tombol Batal dan Simpan; fn() mengembalikan janji, dialog menutup bila berhasil */
  function form(title, body, saveLabel, fn, narrow) {
    var m = modal(title, body,
      '<button class="btn" type="button" data-close>Batal</button><button class="btn lime" type="button" data-save>' + ic('check', 'i-s') + esc(saveLabel || 'Simpan') + '</button>', narrow);
    var b = m.$('[data-save]'), html = b.innerHTML;
    function go() {
      m.error('');
      b.disabled = true; b.textContent = 'Menyimpan…';
      Promise.resolve().then(function () { return fn(m); }).then(function () { m.close(); }, function (e) {
        b.disabled = false; b.innerHTML = html;
        m.error((e && e.message) || 'Gagal menyimpan. Coba lagi.');
      });
    }
    b.addEventListener('click', go);
    m.root.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'file' && e.target.type !== 'checkbox' && !b.disabled) { e.preventDefault(); go(); }
    });
    return m;
  }

  /* konfirmasi: janji true bila diteruskan, false bila dibatalkan atau ditutup */
  function konfirmasi(title, pesan, label, bahaya) {
    return new Promise(function (res) {
      var ok = false;
      var m = modal(title, '<p style="margin:0">' + esc(pesan) + '</p>',
        '<button class="btn" type="button" data-close>Batal</button><button class="btn ' + (bahaya ? 'urg' : 'lime') + '" type="button" data-ok>' + esc(label || 'Lanjut') + '</button>');
      m.onClose = function () { res(ok); };
      m.$('[data-ok]').addEventListener('click', function () { ok = true; m.close(); });
    });
  }

  /* ---------- foto ---------- */
  /* kecilkan foto ke JPEG (sisi terpanjang max px); PDF dikembalikan apa adanya */
  function kecil(file, max, q) {
    return new Promise(function (res, rej) {
      if (file.type === 'application/pdf') {
        if (file.size > 8 * 1024 * 1024) return rej(new Error('Berkas PDF melebihi 8 MB.'));
        return res(file);
      }
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, (max || 1600) / Math.max(im.width, im.height));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? res(b) : rej(new Error('Foto tidak bisa diproses.')); }, 'image/jpeg', q || 0.85);
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Berkas bukan gambar atau PDF yang bisa dibaca.')); };
      im.src = url;
    });
  }
  function ext(blob) { return blob.type === 'application/pdf' ? 'pdf' : 'jpg'; }


  /* ---------- berkas (bucket berkas, folder = nama peran) ---------- */
  var MAKS = 8;
  /* unggah beberapa berkas ke folder; hasil [{path,nama,tipe}]. Bila ada yang gagal, yang sudah naik dibuang lagi. */
  function unggah(folder, files) {
    var arr = [].slice.call(files || []);
    if (arr.length > MAKS) return Promise.reject(new Error('Maksimal ' + MAKS + ' berkas sekali unggah.'));
    var out = [];
    return arr.reduce(function (p, f) {
      return p.then(function () {
        return kecil(f, 1600, 0.85).then(function (b) {
          var path = folder + '/' + uid() + '.' + ext(b);
          return PCM.data.upload('berkas', path, b).then(function () { out.push({ path: path, nama: String(f.name || 'berkas').slice(0, 120), tipe: b.type }); });
        });
      });
    }, Promise.resolve()).then(function () { return out; }, function (e) {
      if (out.length) PCM.data.removeFile('berkas', out.map(function (o) { return o.path; }));
      throw e;
    });
  }
  function aman(u) { return /^https?:\/\//i.test(String(u || '')) ? u : ''; }
  /* lihat berkas: foto tampil, PDF jadi tautan */
  function galeri(judul, items, bucket) {
    bucket = bucket || 'berkas';
    var m = modal(judul, '<div class="stack" id="glr"><div class="empty">Memuat…</div></div>', '<button class="btn" type="button" data-close>Tutup</button>');
    PCM.data.signed(bucket, items.map(function (i) { return i.path; })).then(function (u) {
      var box = m.$('#glr');
      if (!box) return;
      box.innerHTML = items.map(function (i) {
        var url = u[i.path];
        if (!url) return '<div class="hint">' + esc(i.nama || 'Berkas') + ' tidak bisa dibuka.</div>';
        return i.tipe === 'application/pdf'
          ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(url) + '">' + ic('doc', 'i-s') + esc(i.nama || 'Berkas PDF') + '</a>'
          : '<a href="' + esc(url) + '" target="_blank" rel="noopener"><img src="' + esc(url) + '" alt="' + esc(i.nama || 'Foto') + '" style="max-width:100%;border-radius:12px;border:1px solid var(--line)"></a>';
      }).join('') || '<div class="empty">Tidak ada berkas.</div>';
    });
    return m;
  }

  /* ---------- isian form ---------- */
  function opt(list, val) {
    return list.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('');
  }
  function F(label, inner, o) {
    o = o || {};
    return '<div class="field' + (o.full ? ' full' : '') + '"' + (o.id ? ' id="f_' + o.id + '"' : '') + '><label' + (o.f ? ' for="' + o.f + '"' : '') + '>' + esc(label) + (o.req ? ' <em>*</em>' : '') + '</label>' + inner + (o.hint ? '<span class="hint">' + esc(o.hint) + '</span>' : '') + '</div>';
  }
  function inp(id, val, attrs) { return '<input class="in" id="' + id + '" value="' + esc(val == null ? '' : val) + '" ' + (attrs || '') + '>'; }
  function ta(id, val, rows, attrs) { return '<textarea class="in" id="' + id + '" rows="' + (rows || 4) + '" ' + (attrs || '') + '>' + esc(val == null ? '' : val) + '</textarea>'; }
  function sel(id, list, val, attrs) { return '<select class="in" id="' + id + '" ' + (attrs || '') + '>' + opt(list, val) + '</select>'; }
  function v(root, id) { var e = root.querySelector('#' + id); return e ? String(e.value).trim() : ''; }
  function n(root, id) { var s = v(root, id).replace(/\D/g, ''); return s ? Number(s) : 0; }

  /* isian angka: tanda ribuan otomatis saat mengetik (hanya angka bulat) */
  function angka(el, maks) {
    el.addEventListener('input', function () {
      var d = el.value.replace(/\D/g, '').slice(0, maks || 13);
      el.value = d ? Number(d).toLocaleString('id-ID') : '';
    });
  }

  /* ---------- hero dashboard: bentuk dan kelas sama dengan dashboard aplikasi Admin ----------
     Dipakai dashboard keenam peran. Tiap peran mengisi angka, grafik, dan tiga ringkasan sesuai bidangnya. */
  var heroTampil = false;
  /* n bulan berurutan; mulai = geseran bulan pertama dari bulan ini (bawaan: n bulan terakhir, bulan ini paling kanan) */
  function bulanN(n, mulai) {
    var d = new Date(), out = [], st = mulai == null ? -(n - 1) : mulai;
    for (var i = 0; i < n; i++) { var t = new Date(d.getFullYear(), d.getMonth() + st + i, 1); out.push({ y: t.getFullYear(), m: t.getMonth(), label: BLN[t.getMonth()] }); }
    return out;
  }
  /* hitungan (atau jumlah nilai(r)) per bulan: { labels: [...], v: [...] } */
  function perBulan(list, tf, n, nilai, mulai) {
    var bl = bulanN(n || 6, mulai), v = bl.map(function () { return 0; });
    list.forEach(function (r) {
      var d = toDate(tf(r));
      if (isNaN(d)) return;
      for (var i = 0; i < bl.length; i++) if (bl[i].y === d.getFullYear() && bl[i].m === d.getMonth()) { v[i] += nilai ? nilai(r) : 1; break; }
    });
    return { labels: bl.map(function (b) { return b.label; }), v: v };
  }
  /* Rp 2.500.000 -> "2,5 jt" untuk sumbu grafik */
  function singkat(x) {
    var a = Math.abs(x), z = x < 0 ? '−' : '';
    function f(q, u) { return z + String(Math.round(q * 10) / 10).replace('.', ',') + ' ' + u; }
    if (a >= 1e9) return f(a / 1e9, 'M');
    if (a >= 1e6) return f(a / 1e6, 'jt');
    if (a >= 1e3) return f(a / 1e3, 'rb');
    return z + String(Math.round(a));
  }
  function nice(max) {
    if (!(max > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log(max) / Math.LN10)), f = max / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  /* c: { judul, sub, legend: [[warna, nama], [warna, nama]], labels, a, b, min, fmt, kiri, fokus, badge }
     a = garis hijau bergaris isi, b = garis putih putus-putus */
  function grafik(c) {
    var ph = window.matchMedia && matchMedia('(max-width:699px)').matches;
    var W = ph ? 300 : 520, H = ph ? 170 : 176, L = c.kiri || 30, Rt = 12, T = 24, B = 24, n = c.labels.length;
    var top = nice(Math.max.apply(null, [c.min || 1].concat(c.a, c.b))), fmt = c.fmt || String;
    var X = function (i) { return L + i * (W - L - Rt) / (n - 1); }, Y = function (v) { return T + (H - T - B) * (1 - v / top); };
    var pts = function (a) { return a.map(function (v, i) { return X(i).toFixed(1) + ',' + Y(v).toFixed(1); }); };
    var pa = pts(c.a), pb = pts(c.b), fo = c.fokus == null ? n - 1 : c.fokus, g = '', k;
    for (k = 0; k <= 2; k++) {
      var v = top * k / 2, y = Y(v).toFixed(1);
      g += '<line x1="' + L + '" x2="' + (W - Rt) + '" y1="' + y + '" y2="' + y + '" style="stroke:rgba(255,255,255,.08)"/>' +
        '<text x="' + (L - 8) + '" y="' + (+y + 4) + '" text-anchor="end" style="fill:var(--hero-muted);font-size:11px">' + esc(fmt(v)) + '</text>';
    }
    var xl = c.labels.map(function (l, i) { return '<text x="' + X(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" style="fill:var(--hero-muted);font-size:11px">' + esc(l) + '</text>'; }).join('');
    var lx = X(fo), ly = Y(c.a[fo]), bw = Math.max(78, 16 + String(c.badge || '').length * 6.4), by = Math.max(2, ly - 30);
    return '<div class="hero-card spot"><div class="hc-h"><b>' + esc(c.judul) + '</b><span>' + esc(c.sub || '') + '</span><span class="legend">' +
      c.legend.map(function (l) { return '<span><i style="background:' + l[0] + '"></i>' + esc(l[1]) + '</span>'; }).join('') + '</span></div>' +
      '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik ' + esc(c.judul.toLowerCase()) + ' ' + esc(c.sub || '') + '"><defs><linearGradient id="hgm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9F24D" stop-opacity=".42"/><stop offset="1" stop-color="#C9F24D" stop-opacity="0"/></linearGradient></defs>' + g +
      '<polygon points="' + X(0) + ',' + Y(0) + ' ' + pa.join(' ') + ' ' + X(n - 1) + ',' + Y(0) + '" style="fill:url(#hgm)"/>' +
      '<polyline points="' + pa.join(' ') + '" style="fill:none;stroke:var(--lime);stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round"/>' +
      '<polyline points="' + pb.join(' ') + '" style="fill:none;stroke:#fff;stroke-opacity:.7;stroke-width:1.8;stroke-dasharray:5 4;stroke-linejoin:round"/>' +
      '<circle cx="' + lx + '" cy="' + ly + '" r="5" style="fill:var(--lime);stroke:var(--deep);stroke-width:2"/>' +
      '<rect x="' + Math.max(2, lx - bw - 8) + '" y="' + by + '" width="' + bw + '" height="20" rx="10" style="fill:rgba(3,33,26,.9);stroke:rgba(201,242,77,.4)"/>' +
      '<text x="' + (Math.max(2, lx - bw - 8) + bw / 2) + '" y="' + (by + 14) + '" text-anchor="middle" style="fill:var(--hero-ink);font-size:11px;font-weight:600">' + esc(c.badge || '') + '</text>' + xl + '</svg></div>';
  }
  /* o: { tag, eyebrow, big, kecil (angka rupiah: huruf lebih kecil), judul, teks, sub: [[warna|null, teks]], aksi: html,
          grafik: c, stat: [[angka, nama, href, peringatan, ikon]] } */
  function hero(o) {
    var logo = U.LOGO.banner, ch = o.grafik ? grafik(o.grafik) : '', anim = heroTampil ? '' : ' anim';
    heroTampil = true;
    var sub = (o.sub || []).filter(Boolean).map(function (s) { return '<span>' + (s[0] ? '<i style="background:' + s[0] + '"></i>' : '') + esc(s[1]) + '</span>'; }).join('');
    var st = (o.stat || []).map(function (a) {
      return '<a href="' + a[2] + '" class="' + (a[3] ? 'warn' : '') + '">' + ic(a[4] || 'arrow') + '<span style="display:flex;flex-direction:column;gap:3px"><b>' + esc(a[0]) + '</b><span>' + esc(a[1]) + '</span></span></a>';
    }).join('');
    return '<section class="hero' + anim + '">' +
      '<div class="hero-top">' + (logo ? '<div class="hero-logo"><img src="' + esc(logo) + '" alt="PCM Gombong · Besar Membesarkan"></div>' : '') + (o.tag ? '<span class="hero-tag plain">' + esc(o.tag) + '</span>' : '') + '</div>' +
      '<div class="hero-grid' + (ch ? '' : ' one') + '"><div class="hero-num"><span class="eyebrow">' + esc(o.eyebrow) + '</span>' +
        '<span class="big' + (o.kecil ? ' rp' : '') + '">' + esc(o.big) + '</span>' + (o.judul ? '<h2>' + esc(o.judul) + '</h2>' : '') + (o.teks ? '<p>' + esc(o.teks) + '</p>' : '') +
        (sub ? '<div class="hero-sub">' + sub + '</div>' : '') + (o.aksi ? '<div class="hero-actions">' + o.aksi + '</div>' : '') + '</div>' + ch + '</div>' +
      (st ? '<div class="hstats">' + st + '</div>' : '') + '</section>';
  }

  PCM.kit = {
    hero: hero, perBulan: perBulan, singkat: singkat,
    BULAN: BULAN, BLN: BLN, rp: rp, num: num, tgl: tgl, tglPanjang: tglPanjang, iso: iso, fromIso: fromIso, hari: hari, hijri: hijri,
    uid: uid, hex16: hex16, unggah: unggah, aman: aman, galeri: galeri, toast: toast, modal: modal, form: form, konfirmasi: konfirmasi, kecil: kecil, ext: ext,
    opt: opt, F: F, inp: inp, ta: ta, sel: sel, v: v, n: n, angka: angka
  };
})();
