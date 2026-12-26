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
     headers (opsional): tambahan header untuk permintaan khusus. */
  function list(table, cols, limit, headers) {
    return A.api('/rest/v1/' + table + '?select=' + encodeURIComponent(cols) + '&order=diubah.desc&limit=' + (limit || 500), { headers: headers }).then(function (r) {
      return must(r, 'Memuat daftar') || [];
    });
  }

  /* semua baris sebuah tabel, dibaca per halaman supaya tidak terpotong batas baris tiap permintaan di server (umumnya 1000).
     Urutan tetap (diubah menurun, lalu id) agar halaman tidak bergeser. Berhenti saat halaman kosong; batas 100 halaman menjaga dari putaran tanpa ujung.
     Baris ber-id yang sudah pernah datang dibuang dan halaman tanpa baris baru menghentikan pembacaan, supaya perantara yang mengabaikan offset
     (cache atau proxy) tidak menggandakan baris, yang untuk keuangan berarti saldo berlipat. */
  function listAll(table, cols, headers, per) {
    per = per || 1000;
    var out = [], hal = 0, ada = {};
    function ambil(off) {
      return A.api('/rest/v1/' + table + '?select=' + encodeURIComponent(cols) + '&order=diubah.desc,id.asc&limit=' + per + '&offset=' + off, { headers: headers }).then(function (r) {
        var rows = must(r, 'Memuat daftar') || [], baru = 0;
        rows.forEach(function (x) {
          var k = x && x.id;
          if (k !== undefined && k !== null) { if (ada[k]) return; ada[k] = true; }
          out.push(x); baru++;
        });
        if (!rows.length || !baru || ++hal >= 100) return out;
        return ambil(off + rows.length);
      });
    }
    return ambil(0);
  }

  /* baca bebas: query berupa teks PostgREST, mis. "select=*&order=urut.asc" */
  function select(table, query, headers) {
    return A.api('/rest/v1/' + table + '?' + (query || 'select=*'), { headers: headers }).then(function (r) {
      return must(r, 'Memuat ' + table) || [];
    });
  }

  /* seperti select, tetapi dibaca per halaman sampai habis, supaya daftar panjang tidak terpotong batas baris server (umumnya 1000).
     query boleh memuat order=; id ditambahkan sebagai penentu urutan terakhir agar halaman tidak bergeser. Sertakan kolom id di select=.
     Halaman di bawah 500 baris dianggap halaman terakhir (batas server diandaikan tidak di bawah 500). */
  function selectAll(table, query) {
    var per = 1000, out = [], ada = {}, hal = 0;
    var q = /(^|&)order=/.test(query) ? query.replace(/(^|&)(order=[^&]*)/, '$1$2,id.asc') : query + '&order=id.asc';
    function ambil(off) {
      return select(table, q + '&limit=' + per + '&offset=' + off).then(function (rows) {
        var baru = 0;
        rows.forEach(function (x) {
          var k = x && x.id;
          if (k !== undefined && k !== null) { if (ada[k]) return; ada[k] = true; }
          out.push(x); baru++;
        });
        if (rows.length < 500 || !baru || ++hal >= 100) return out;
        return ambil(off + rows.length);
      });
    }
    return ambil(0);
  }

  /* panggil fungsi database (RPC) milik pengguna yang sedang masuk */
  function rpc(name, body, headers) {
    return A.api('/rest/v1/rpc/' + name, { method: 'POST', body: body || {}, headers: headers }).then(function (r) {
      return fail(r, 'Panggilan ' + name);
    });
  }

  /* panggil Edge Function milik pengguna yang sedang masuk. Tidak pernah menolak: hasilnya selalu {ok, pesan},
     karena fungsi ini dipakai untuk kabar tambahan (mis. Telegram) yang tidak boleh menggagalkan alur utama. */
  function fn(name, body) {
    return A.api('/functions/v1/' + name, { method: 'POST', body: body || {} }).then(function (r) {
      var j = r.json || {};
      if (r.ok && j.ok !== false) return { ok: true, pesan: j.pesan || '' };
      return { ok: false, pesan: j.pesan || j.message || j.msg || ('kode ' + r.status) };
    }, function (e) { return { ok: false, pesan: (e && e.message) || 'tidak terhubung' }; });
  }

  /* Kabari Pimpinan lewat Telegram tentang satu surat keluar (menunggu ACC, atau pemberitahuan ACC mandiri). Hanya kabar tambahan:
     Pimpinan tetap menerima surat itu di aplikasi, jadi galat (bot belum dipasang, Telegram belum tersambung, jaringan) tidak
     pernah menggagalkan alur dan tidak ditampilkan. Hasil: teks tambahan untuk pesan sukses, atau teks kosong. */
  function kabarTele(id) {
    if (!id) return Promise.resolve('');
    return fn('telegram', { aksi: 'ajukan', id: id }).then(function (h) {
      return h && h.ok && !/sudah diberitahukan/i.test(h.pesan || '') ? ' Pimpinan juga diberi tahu lewat Telegram.' : '';
    }, function () { return ''; });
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
  /* extra (opsional): header tambahan untuk permintaan khusus */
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

  PCM.data = { list: list, listAll: listAll, select: select, selectAll: selectAll, rpc: rpc, fn: fn, kabarTele: kabarTele, insert: insert, update: update, remove: remove, upload: upload, removeFile: removeFile, signed: signed };
})();
