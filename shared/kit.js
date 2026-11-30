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

  PCM.kit = {
    BULAN: BULAN, BLN: BLN, rp: rp, num: num, tgl: tgl, tglPanjang: tglPanjang, iso: iso, fromIso: fromIso, hari: hari, hijri: hijri,
    uid: uid, hex16: hex16, unggah: unggah, aman: aman, galeri: galeri, toast: toast, modal: modal, form: form, konfirmasi: konfirmasi, kecil: kecil, ext: ext,
    opt: opt, F: F, inp: inp, ta: ta, sel: sel, v: v, n: n, angka: angka
  };
})();
