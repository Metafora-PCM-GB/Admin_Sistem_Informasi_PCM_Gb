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

  /* daftar ringan tanpa isi scan. cols contoh: "id,perihal:data->>perihal". Terbaru dulu. */
  function list(table, cols, limit) {
    return A.api('/rest/v1/' + table + '?select=' + encodeURIComponent(cols) + '&order=diubah.desc&limit=' + (limit || 500)).then(function (r) {
      return must(r, 'Memuat daftar') || [];
    });
  }

  PCM.data = { list: list };
})();
