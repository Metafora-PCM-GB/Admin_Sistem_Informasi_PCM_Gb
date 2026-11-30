/* Baca dan tulis data bersama di Supabase untuk halaman peran.
   Data surat dan keuangan sama dengan yang dikelola aplikasi Admin (admin/). Siapa boleh membaca atau menulis
   diatur RLS dan fungsi database, bukan di sini: kode di browser hanya meminta, database yang memutuskan.
   Nomor surat tidak dibuat di sini: surat dari halaman peran masuk sebagai "menunggu ACC" lewat fungsi
   buat_surat_peran, nomor terbit saat Superadmin menyetujui. */
(function () {
  'use strict';
  var PCM = window.PCM, A = PCM.auth, C = PCM.config || {};

  function must(r, what) {
    if (!r.ok) {
      var why = r.status === 401 || r.status === 403 ? 'tidak ada izin atau sesi habis' : (r.json && r.json.message) || 'kode ' + r.status;
      throw new Error(what + ' gagal: ' + why);
    }
    return r.json;
  }

  /* galat dari database yang sengaja ditulis untuk pengguna (fungsi atau batasan) dibawa apa adanya */
  function fail(r, what) {
    if (!r.ok && r.status !== 401 && r.status !== 403 && r.json && r.json.message && r.json.code !== '42501') throw new Error(r.json.message);
    return must(r, what);
  }

  /* daftar ringan tanpa isi scan. cols contoh: "id,perihal:data->>perihal". Terbaru dulu.
     headers (opsional): tambahan header, mis. {'x-bendahara': token} untuk data keuangan. */
  function list(table, cols, limit, headers) {
    return A.api('/rest/v1/' + table + '?select=' + encodeURIComponent(cols) + '&order=diubah.desc&limit=' + (limit || 500), { headers: headers }).then(function (r) {
      return must(r, 'Memuat daftar') || [];
    });
  }

  /* baca bebas: query berupa teks PostgREST, mis. "select=*&order=urut.asc" */
  function select(table, query, headers) {
    return A.api('/rest/v1/' + table + '?' + (query || 'select=*'), { headers: headers }).then(function (r) {
      return must(r, 'Memuat ' + table) || [];
    });
  }

  /* panggil fungsi database (RPC) milik pengguna yang sedang masuk */
  function rpc(name, body, headers) {
    return A.api('/rest/v1/rpc/' + name, { method: 'POST', body: body || {}, headers: headers }).then(function (r) {
      return fail(r, 'Panggilan ' + name);
    });
  }

  var REP = { Prefer: 'return=representation' };
  function insert(table, rec) {
    return A.api('/rest/v1/' + table, { method: 'POST', body: rec, headers: REP }).then(function (r) {
      var j = fail(r, 'Menyimpan');
      return Array.isArray(j) ? j[0] : j;
    });
  }
  /* filter: teks PostgREST, mis. "id=eq.<uuid>" */
  function update(table, filter, patch) {
    return A.api('/rest/v1/' + table + '?' + filter, { method: 'PATCH', body: patch, headers: REP }).then(function (r) {
      var j = fail(r, 'Mengubah');
      if (!j || !j.length) throw new Error('Perubahan tidak tersimpan: data tidak ditemukan atau tidak ada izin.');
      return j[0];
    });
  }
  function remove(table, filter) {
    return A.api('/rest/v1/' + table + '?' + filter, { method: 'DELETE', headers: REP }).then(function (r) {
      var j = fail(r, 'Menghapus');
      if (!j || !j.length) throw new Error('Tidak ada data yang terhapus: data tidak ditemukan atau tidak ada izin.');
      return j;
    });
  }

  /* ---------- penyimpanan berkas ---------- */
  function encPath(p) { return p.split('/').map(encodeURIComponent).join('/'); }
  /* extra (opsional): header tambahan, mis. {'x-bendahara': token} untuk bucket yang aturannya mensyaratkan PIN Bendahara */
  function plus(base, extra) { if (extra) for (var k in extra) base[k] = extra[k]; return base; }
  function upload(bucket, path, blob, extra) {
    return A.api('/storage/v1/object/' + bucket + '/' + encPath(path), {
      method: 'POST', raw: true, body: blob, headers: plus({ 'Content-Type': blob.type || 'application/octet-stream', 'x-upsert': 'false' }, extra)
    }).then(function (r) {
      if (!r.ok) throw new Error('Unggah gagal: ' + ((r.json && (r.json.message || r.json.error)) || 'kode ' + r.status));
      return path;
    });
  }
  function removeFile(bucket, paths) {
    return A.api('/storage/v1/object/' + bucket, { method: 'DELETE', body: { prefixes: paths } }).then(function () {}, function () {});
  }
  var SIGNED = {};
  /* alamat sementara untuk melihat berkas pribadi; hasil disimpan di memori supaya tidak diminta ulang */
  function signed(bucket, paths, extra) {
    var need = paths.filter(function (p) { return !SIGNED[bucket + '/' + p]; });
    var done = need.length ? A.api('/storage/v1/object/sign/' + bucket, { method: 'POST', headers: plus({}, extra), body: { expiresIn: 3600, paths: need } }).then(function (r) {
      if (!r.ok || !Array.isArray(r.json)) return;
      r.json.forEach(function (x) {
        if (x && x.signedURL && x.path) SIGNED[bucket + '/' + x.path] = C.url + '/storage/v1' + x.signedURL;
      });
    }, function () {}) : Promise.resolve();
    return done.then(function () {
      var out = {};
      paths.forEach(function (p) { out[p] = SIGNED[bucket + '/' + p] || null; });
      return out;
    });
  }

  PCM.data = { list: list, select: select, rpc: rpc, insert: insert, update: update, remove: remove, upload: upload, removeFile: removeFile, signed: signed };
})();
