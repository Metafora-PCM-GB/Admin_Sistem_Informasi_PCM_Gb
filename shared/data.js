/* Baca data bersama dari Supabase untuk halaman peran (hanya baca).
   Data yang sama dikelola aplikasi Admin (admin/). Siapa boleh membaca diatur RLS di database,
   bukan di sini. Menulis surat dari halaman peran belum ada: nomor surat harus lewat fungsi
   database ambil_nomor supaya tidak bentrok, itu tahap berikutnya. */
(function () {
  'use strict';
  var PCM = window.PCM, A = PCM.auth;

  function must(r, what) {
    if (!r.ok) {
      var why = r.status === 401 || r.status === 403 ? 'tidak ada izin atau sesi habis' : (r.json && r.json.message) || 'kode ' + r.status;
      throw new Error(what + ' gagal: ' + why);
    }
    return r.json;
  }

  /* daftar ringan tanpa isi scan. cols contoh: "id,perihal:data->>perihal". Terbaru dulu.
     headers (opsional): tambahan header, mis. {'x-bendahara': token} untuk data keuangan. */
  function list(table, cols, limit, headers) {
    return A.api('/rest/v1/' + table + '?select=' + encodeURIComponent(cols) + '&order=diubah.desc&limit=' + (limit || 500), { headers: headers }).then(function (r) {
      return must(r, 'Memuat daftar') || [];
    });
  }

  /* panggil fungsi database (RPC) milik pengguna yang sedang masuk */
  function rpc(name, body) {
    return A.api('/rest/v1/rpc/' + name, { method: 'POST', body: body || {} }).then(function (r) {
      /* galat dari fungsi database (mis. "Terlalu banyak percobaan") dibawa apa adanya */
      if (!r.ok && r.status !== 401 && r.status !== 403 && r.json && r.json.message) throw new Error(r.json.message);
      return must(r, 'Panggilan ' + name);
    });
  }

  PCM.data = { list: list, rpc: rpc };
})();
