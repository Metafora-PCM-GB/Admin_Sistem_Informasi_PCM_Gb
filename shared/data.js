/* Data surat bersama di Supabase (tabel surat_masuk, surat_keluar, pengaturan).
   Aplikasi tetap bekerja dengan satu objek S di memori. Setiap save() membandingkan S dengan
   salinan terakhir yang diketahui server, lalu hanya mengirim surat yang berubah (tambah, ubah, hapus).
   Aturan dasar: yang tidak pernah berhasil dimuat tidak pernah dihapus, dan bila memuat gagal,
   penyimpanan tidak dimulai. Siapa boleh membaca atau menulis diatur RLS di database, bukan di sini. */
(function () {
  'use strict';
  var PCM = window.PCM, A = PCM.auth;
  var T = { masuk: 'surat_masuk', keluar: 'surat_keluar' };
  var snap = { masuk: {}, keluar: {}, meta: null };
  var bound = null, timer = null, chain = Promise.resolve(), dirty = false, running = false, halted = false, fails = 0;
  var listener = function () {};

  function status(s, msg) { try { listener(s, msg || ''); } catch (e) {} }

  function must(r, what) {
    if (!r.ok) {
      var why = r.status === 401 || r.status === 403 ? 'tidak ada izin atau sesi habis' : (r.json && r.json.message) || 'kode ' + r.status;
      throw new Error(what + ' gagal: ' + why);
    }
    return r.json;
  }

  /* ambil semua baris, per halaman */
  function page(path, step) {
    var out = [], from = 0;
    function next() {
      return A.api(path + '&limit=' + step + '&offset=' + from).then(function (r) {
        var j = must(r, 'Memuat data') || [];
        out = out.concat(j);
        if (j.length === step) { from += step; return next(); }
        return out;
      });
    }
    return next();
  }

  function metaOf(S) { return { seq: S.seq, id: S.id }; }
  function byNew(a, b) { return (b.t || 0) - (a.t || 0); }

  /* muat semua surat dan penghitung nomor. Gagal: lempar galat, jangan lanjut. */
  function load() {
    return Promise.all([
      page('/rest/v1/' + T.masuk + '?select=id,data&order=dibuat.asc', 1000),
      page('/rest/v1/' + T.keluar + '?select=id,data&order=dibuat.asc', 1000),
      A.api('/rest/v1/pengaturan?select=nilai&kunci=eq.seq').then(function (r) { return must(r, 'Memuat pengaturan'); })
    ]).then(function (x) {
      function rows(list) {
        return list.map(function (r) { var d = r.data || {}; d.id = r.id; return d; }).sort(byNew);
      }
      return { masuk: rows(x[0]), keluar: rows(x[1]), meta: x[2] && x[2][0] ? x[2][0].nilai : null };
    });
  }

  /* jadikan keadaan S sekarang sebagai "sudah ada di server" */
  function bind(S) {
    bound = S;
    snap = { masuk: {}, keluar: {}, meta: JSON.stringify(metaOf(S)) };
    ['masuk', 'keluar'].forEach(function (n) {
      (S[n] || []).forEach(function (x) { snap[n][x.id] = JSON.stringify(x); });
    });
    dirty = false;
  }

  function chunks(items, maxChars, maxRows) {
    var out = [], cur = [], size = 0;
    items.forEach(function (it) {
      if (cur.length && (size + it.len > maxChars || cur.length >= maxRows)) { out.push(cur); cur = []; size = 0; }
      cur.push(it); size += it.len;
    });
    if (cur.length) out.push(cur);
    return out;
  }

  function sync() {
    if (halted) return Promise.resolve(false);
    if (!bound || !dirty) return Promise.resolve(true);
    var S = bound, steps = [];
    dirty = false; running = true;

    /* pengaman: penghapusan massal hampir pasti salah (mis. S terkosongkan karena galat), jadi ditahan */
    var known = 0, gone = 0;
    ['masuk', 'keluar'].forEach(function (n) {
      var have = {};
      (S[n] || []).forEach(function (x) { have[x.id] = 1; });
      Object.keys(snap[n]).forEach(function (id) { known++; if (!have[id]) gone++; });
    });
    if (gone > 3 && gone > known / 2) {
      running = false; halted = true;
      status('gagal', 'Penghapusan ' + gone + ' surat sekaligus ditahan demi keamanan. Muat ulang halaman.');
      return Promise.resolve(false);
    }

    ['masuk', 'keluar'].forEach(function (n) {
      var cur = {}, up = [], del = [];
      (S[n] || []).forEach(function (x) {
        var s = JSON.stringify(x);
        cur[x.id] = s;
        if (snap[n][x.id] !== s) up.push({ id: x.id, data: x, len: s.length, s: s });
      });
      Object.keys(snap[n]).forEach(function (id) { if (!(id in cur)) del.push(id); });

      chunks(up, 1500000, 25).forEach(function (grp) {
        steps.push(function () {
          return A.api('/rest/v1/' + T[n] + '?on_conflict=id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: grp.map(function (g) { return { id: g.id, data: g.data }; })
          }).then(function (r) {
            must(r, 'Menyimpan surat');
            grp.forEach(function (g) { snap[n][g.id] = g.s; });
          });
        });
      });
      if (del.length) {
        steps.push(function () {
          var list = del.map(function (i) { return '"' + String(i).replace(/"/g, '') + '"'; }).join(',');
          return A.api('/rest/v1/' + T[n] + '?id=in.(' + list + ')', { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
            .then(function (r) { must(r, 'Menghapus surat'); del.forEach(function (i) { delete snap[n][i]; }); });
        });
      }
    });

    var meta = JSON.stringify(metaOf(S));
    if (meta !== snap.meta) {
      steps.push(function () {
        return A.api('/rest/v1/pengaturan?on_conflict=kunci', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: [{ kunci: 'seq', nilai: metaOf(S) }]
        }).then(function (r) { must(r, 'Menyimpan penghitung nomor'); snap.meta = meta; });
      });
    }

    return steps.reduce(function (p, f) { return p.then(f); }, Promise.resolve()).then(
      function () { running = false; fails = 0; if (!dirty) status('tersimpan'); return true; },
      function (e) {
        running = false; dirty = true; fails++;
        status('gagal', e.message || 'Tidak bisa menyimpan');
        clearTimeout(timer);
        timer = setTimeout(flush, Math.min(60000, 4000 * fails));
        return false;
      }
    );
  }

  function flush() {
    clearTimeout(timer);
    chain = chain.then(sync);
    return chain;
  }

  /* panggil setiap kali S berubah */
  function save(S) {
    if (S) bound = S;   // aplikasi boleh mengganti objek S; yang dikirim selalu yang terbaru
    if (!bound || halted) return;
    dirty = true;
    status('menyimpan');
    clearTimeout(timer);
    timer = setTimeout(flush, 600);
  }

  /* daftar ringan untuk halaman peran (tanpa isi scan). cols contoh: "id,perihal:data->>perihal" */
  function list(table, cols, limit) {
    return A.api('/rest/v1/' + table + '?select=' + encodeURIComponent(cols) + '&order=dibuat.desc&limit=' + (limit || 500)).then(function (r) {
      return must(r, 'Memuat daftar') || [];
    });
  }

  PCM.data = {
    load: load,
    bind: bind,
    save: save,
    flush: flush,
    list: list,
    pending: function () { return dirty || running || halted; },
    onStatus: function (f) { listener = f || function () {}; }
  };
})();
