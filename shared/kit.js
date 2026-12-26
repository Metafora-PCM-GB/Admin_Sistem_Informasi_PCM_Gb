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
    function onKey(e) {
      if (!root.parentNode || root !== lastModal()) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      /* perangkap fokus (WCAG 2.4.3): Tab dan Shift+Tab berputar di dalam dialog, tidak lari ke halaman di belakangnya */
      var f = [].filter.call(root.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'), function (n) {
        return !n.hidden && (n.offsetParent !== null || n === document.activeElement);
      });
      if (!f.length) return;
      var i = f.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : (i === -1 || i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    }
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
  /* foto yang boleh diunggah hanya JPG dan PNG; bila peramban tidak memberi jenis berkas, dilihat dari akhiran nama */
  function fotoSah(f) { return !!f && (f.type ? /^image\/(jpeg|png)$/.test(f.type) : /\.(jpe?g|png)$/i.test(f.name || '')); }

  /* kecilkan foto ke JPEG (sisi terpanjang max px); PDF dikembalikan apa adanya */
  function kecil(file, max, q) {
    return new Promise(function (res, rej) {
      if (file.type === 'application/pdf') {
        if (file.size > 8 * 1024 * 1024) return rej(new Error('Berkas PDF melebihi 8 MB.'));
        return res(file);
      }
      if (!fotoSah(file)) return rej(new Error('Foto harus berformat JPG atau PNG.'));
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, (max || 1600) / Math.max(im.width, im.height));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        var g = c.getContext('2d');
        /* JPEG tidak punya transparansi: tanpa alas putih, bagian bening PNG (logo) menjadi hitam */
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(im, 0, 0, c.width, c.height);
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
  /* ---------- grafik hero: kolom berpasangan per bulan ----------
     c: { judul, sub, legend: [[_, nama a], [_, nama b]], labels, a, b, min, fmt (angka singkat sumbu), full (angka utuh untuk tooltip dan tabel), kiri (lebar sumbu), fokus (indeks bulan yang disorot, bawaan terakhir) }
     a = kolom hijau limau (utama), b = kolom putih pucat (pembanding). Kolom tumbuh dari dasar, ujung atas membulat. Tiap bulan punya area sentuh untuk tooltip (sentuh, kursor, atau Tab), dan tabel tersembunyi untuk pembaca layar. */
  var GWA = 'var(--lime)', GWB = 'rgba(232,245,238,.6)';
  function gNice(max) {
    if (!(max > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log(max) / Math.LN10)), f = max / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  }
  /* batas atas sumbu untuk hitungan bulat: nilai yang tengahnya juga bulat (4, 6, 8, 10, 12, 16, 20 ...) */
  function gAtasBulat(mx) {
    var t = [4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 100];
    for (var i = 0; i < t.length; i++) if (mx <= t[i]) return t[i];
    return gNice(mx);
  }
  /* kolom dengan ujung atas membulat 4 px dan dasar rata */
  function gKolom(x, y, w, h) {
    if (!(h > 0)) return '';
    var r = Math.min(4, w / 2, h), f = function (n) { return Math.round(n * 10) / 10; };
    return 'M' + f(x) + ',' + f(y + h) + 'V' + f(y + r) + 'Q' + f(x) + ',' + f(y) + ' ' + f(x + r) + ',' + f(y) + 'H' + f(x + w - r) + 'Q' + f(x + w) + ',' + f(y) + ' ' + f(x + w) + ',' + f(y + r) + 'V' + f(y + h) + 'Z';
  }
  function grafik(c) {
    var ph = window.matchMedia && matchMedia('(max-width:699px)').matches;
    var W = ph ? 300 : 520, H = ph ? 184 : 156, L = c.kiri || 30, Rt = 6, T = 22, B = 24, n = c.labels.length;
    var fmt = c.fmt || String, full = c.full || fmt, nm = [c.legend[0][1], c.legend[1][1]];
    var semua = c.a.concat(c.b), mx = Math.max.apply(null, semua.concat([0]));
    var bulat = !c.fmt && semua.every(function (v) { return v % 1 === 0; });
    var top = bulat ? gAtasBulat(mx) : gNice(Math.max(mx, c.min || 1));
    var pw = W - L - Rt, bw = pw / n, kw = Math.max(7, Math.min(20, bw * 0.34)), cel = 2, gw = kw * 2 + cel;
    var Y = function (v) { return T + (H - T - B) * (1 - v / top); }, dasar = Y(0);
    var fo = c.fokus == null ? n - 1 : c.fokus, g = '', k;
    var sorot = '<rect x="' + (L + fo * bw + 2).toFixed(1) + '" y="' + (T - 6) + '" width="' + (bw - 4).toFixed(1) + '" height="' + (H - B - T + 6) + '" rx="8" style="fill:rgba(255,255,255,.06)"/>';
    for (k = 0; k <= 2; k++) {
      var v = top * k / 2, y = Y(v).toFixed(1);
      g += '<line x1="' + L + '" x2="' + (W - Rt) + '" y1="' + y + '" y2="' + y + '" style="stroke:rgba(255,255,255,' + (k ? '.09' : '.22') + ');stroke-width:1"/>' +
        '<text x="' + (L - 8) + '" y="' + (+y + 4) + '" text-anchor="end" style="fill:var(--hero-muted);font-size:11px">' + esc(fmt(v)) + '</text>';
    }
    var kol = '', lab = '', xl = '', hit = '', cap = '';
    c.labels.forEach(function (l, i) {
      var x0 = L + i * bw + (bw - gw) / 2, va = c.a[i], vb = c.b[i], ha = Math.max(va > 0 ? 2 : 0, dasar - Y(va)), hb = Math.max(vb > 0 ? 2 : 0, dasar - Y(vb));
      var d = (i * 45) + 'ms'; kol += '<path class="gt" d="' + gKolom(x0, T, kw, dasar - T) + '"/><path class="gt" d="' + gKolom(x0 + kw + cel, T, kw, dasar - T) + '"/>';
      kol += '<path class="gb" style="fill:' + GWA + ';animation-delay:' + d + '" d="' + gKolom(x0, dasar - ha, kw, ha) + '"/>' +
        '<path class="gb" style="fill:' + GWB + ';animation-delay:' + d + '" d="' + gKolom(x0 + kw + cel, dasar - hb, kw, hb) + '"/>';
      if (i === fo && (va > 0 || vb > 0)) {
        var atasA = va >= vb, nilai = atasA ? va : vb, cx = x0 + (atasA ? kw / 2 : kw + cel + kw / 2), cy = Math.max(11, dasar - (atasA ? ha : hb) - 6);
        cap = '<text x="' + cx.toFixed(1) + '" y="' + cy.toFixed(1) + '" text-anchor="middle" style="fill:var(--hero-ink);font-size:11px;font-weight:700">' + esc(fmt(nilai)) + '</text>';
      }
      xl += '<text x="' + (L + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle" style="fill:' + (i === fo ? 'var(--hero-ink)' : 'var(--hero-muted)') + ';font-size:11px;font-weight:' + (i === fo ? 700 : 400) + '">' + esc(l) + '</text>';
      hit += '<rect class="gx" tabindex="0" data-i="' + i + '" x="' + (L + i * bw).toFixed(1) + '" y="' + (T - 6) + '" width="' + bw.toFixed(1) + '" height="' + (H - B - T + 6) + '" rx="8" aria-label="' + esc(l + ': ' + nm[0] + ' ' + full(va) + ', ' + nm[1] + ' ' + full(vb)) + '"/>';
    });
    var data = { l: c.labels, n: nm, v: [c.a.map(full), c.b.map(full)] };
    var tab = '<div class="gtab"><table><caption>' + esc(c.judul + ' ' + (c.sub || '')) + '</caption><thead><tr><th></th><th>' + esc(nm[0]) + '</th><th>' + esc(nm[1]) + '</th></tr></thead><tbody>' +
      c.labels.map(function (l, i) { return '<tr><th>' + esc(l) + '</th><td>' + esc(full(c.a[i])) + '</td><td>' + esc(full(c.b[i])) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    return '<div class="hero-card spot" data-g="' + esc(JSON.stringify(data)) + '"><div class="hc-h"><b>' + esc(c.judul) + '</b><span>' + esc(c.sub || '') + '</span><span class="legend">' +
      '<span><i style="background:' + GWA + '"></i>' + esc(nm[0]) + '</span><span><i style="background:' + GWB + '"></i>' + esc(nm[1]) + '</span></span></div>' +
      '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik ' + esc(c.judul.toLowerCase()) + ' ' + esc(c.sub || '') + ', ' + n + ' bulan, rincian ada di tabel">' + sorot + g + kol + cap + xl + hit + '</svg>' + tab + '</div>';
  }
  /* tooltip: kursor, sentuh, atau fokus papan ketik pada satu bulan */
  var gTip = null;
  function gTutup() { if (gTip && gTip.parentNode) gTip.parentNode.removeChild(gTip); gTip = null; }
  function gBuka(r) {
    var card = r.closest('.hero-card'), d, i = +r.getAttribute('data-i');
    try { d = JSON.parse(card.getAttribute('data-g')); } catch (e) { return; }
    gTutup();
    var t = document.createElement('div');
    t.className = 'gtip';
    t.innerHTML = '<b>' + esc(d.l[i]) + '</b>' + d.n.map(function (nama, s) { return '<span><i style="background:' + (s ? GWB : GWA) + '"></i>' + esc(nama) + '<em>' + esc(d.v[s][i]) + '</em></span>'; }).join('');
    card.appendChild(t);
    var cr = card.getBoundingClientRect(), rr = r.getBoundingClientRect(), w = t.offsetWidth;
    t.style.left = Math.max(6, Math.min(cr.width - w - 6, rr.left - cr.left + rr.width / 2 - w / 2)) + 'px';
    t.style.top = Math.max(4, rr.top - cr.top - t.offsetHeight - 2) + 'px';
    gTip = t;
  }
  if (!window.__gTipPasang) {
    window.__gTipPasang = true;
    document.addEventListener('pointerover', function (e) {
      var r = e.target.closest && e.target.closest('.gx');
      if (r) gBuka(r); else if (gTip) gTutup();
    });
    document.addEventListener('focusin', function (e) { if (e.target.classList && e.target.classList.contains('gx')) gBuka(e.target); });
    document.addEventListener('focusout', function (e) { if (e.target.classList && e.target.classList.contains('gx')) gTutup(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') gTutup(); });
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
