/* Panel Sekretaris: membaca surat masuk dan surat keluar dari tabel bersama (sama dengan yang diisi lewat Admin).
   Tahap ini hanya menampilkan. Hak baca diatur RLS di database: akun peran lain tidak akan mendapat data.
   Tampilan memakai kelas aplikasi Admin (hero, kartu, baris daftar, chip). */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.panels = PCM.panels || {};
  PCM.sek = PCM.sek || {};

  /* Alur surat masuk: dicatat Sekretaris (menunggu = belum diarahkan) lalu diarahkan ke PCM/cabang (berhenti di Sekretaris)
     atau ke Majelis/ORTOM/PRM/AUM (berhenti di unit tujuan). */
  var MASUK = { menunggu: 'Belum diarahkan', di_sekretaris: 'Ditangani Sekretaris', diteruskan: 'Diteruskan ke unit', selesai: 'Selesai' };
  var MASUK_PILL = { menunggu: 'p-wait', di_sekretaris: 'p-proc', diteruskan: 'p-proc', selesai: 'p-done' };
  var MASUK_TAHAP = [['Semua', null], ['Belum diarahkan', ['menunggu']], ['Di Sekretaris', ['di_sekretaris']], ['Di unit', ['diteruskan']], ['Selesai', ['selesai']]];
  var JENIS_UNIT = { majelis: 'Majelis dan lembaga', ortom: 'ORTOM', prm: 'PRM', aum: 'AUM' };
  var CARA_KIRIM = ['Antar langsung', 'WhatsApp', 'Email', 'Pos', 'Kurir'];
  /* Setelah ACC, Sekretaris yang memproses surat keluar: cetak & tanda tangan, scan, kirim, lalu catat bukti terima */
  var KELUAR = {
    draft: 'Draft', perlu_revisi: 'Perlu revisi', menunggu_acc: 'Menunggu ACC', ditolak: 'Ditolak', dikirim_staf: 'Menunggu dicetak', dicetak: 'Dicetak · menunggu scan',
    discan: 'Discan · siap kirim', dikirim: 'Dikirim · menunggu bukti terima', diterima: 'Diterima tujuan'
  };
  var LANGKAH = { dikirim_staf: 'Berikutnya: cetak & tanda tangan', dicetak: 'Berikutnya: unggah scan', discan: 'Berikutnya: kirim ke tujuan', dikirim: 'Berikutnya: catat bukti terima' };
  var KELUAR_PILL = { draft: 'p-wait', perlu_revisi: 'p-late', menunggu_acc: 'p-wait', ditolak: 'p-late', dikirim_staf: 'p-proc', dicetak: 'p-proc', discan: 'p-proc', dikirim: 'p-proc', diterima: 'p-done' };
  var PROSES = ['dikirim_staf', 'dicetak', 'discan', 'dikirim'];
  /* nama tahap untuk laporan Excel (shared/sekretaris-laporan.js) */
  PCM.sek.label = { masuk: MASUK, keluar: KELUAR };
  var KATS = ['Persyarikatan', 'PRM', 'AUM', 'Ortom', 'Majelis', 'Pemerintah', 'Umum'];
  var KCOL = { Persyarikatan: 'var(--c1)', PRM: 'var(--c2)', AUM: 'var(--c3)', Ortom: 'var(--c4)', Majelis: 'var(--c6)', Pemerintah: 'var(--c5)', Umum: 'var(--c7)' };
  var BATAS = 100;

  function tgl(t) {
    var n = Number(t);
    if (!n) return '-';
    return new Date(n).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function baru(a, b) { return Number(b.t || 0) - Number(a.t || 0); }
  function urg(r) { return r.mendesak === 'true' || r.mendesak === true; }

  /* Batas macet sama dengan aplikasi Admin: belum diarahkan 24 jam, belum di-ACC 24 jam,
     belum ada bukti terima 2 hari (surat mendesak 3 jam). Mengembalikan alasan, atau teks kosong bila tidak macet. */
  var JAM = 36e5, HARI = 24 * JAM;
  function macet(x, masuk) {
    var n = Date.now(), t = Number(x.t);
    if (!t) return '';
    if (masuk) {
      if (x.status === 'menunggu' && n - t > HARI) return 'Belum diarahkan lebih dari 24 jam';
      var a = Number(x.arahT) || t;
      if (x.status === 'di_sekretaris' && n - a > 2 * HARI) return 'Belum ditandai selesai lebih dari 2 hari';
      if (x.status === 'diteruskan' && n - a > 2 * HARI) return 'Belum diterima unit tujuan lebih dari 2 hari';
      return '';
    }
    if (x.status === 'ditolak' || x.status === 'perlu_revisi' || x.status === 'draft') return '';
    if (x.status === 'menunggu_acc') return n - t > HARI ? (x.oleh_role === 'sekretaris' ? 'Belum di-ACC lebih dari 24 jam · bisa ACC mandiri' : 'Belum di-ACC Superadmin lebih dari 24 jam') : '';
    if (x.status !== 'diterima' && n - t > (urg(x) ? 3 * JAM : 2 * HARI)) return urg(x) ? 'Surat mendesak belum diterima lebih dari 3 jam' : 'Belum ada bukti terima lebih dari 2 hari';
    return '';
  }
  function tandaMacet(x, masuk) {
    var a = macet(x, masuk);
    var h = a.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    return a ? '<span class="mk"><span class="pill p-late" title="' + h + '">Macet</span><small>' + h + '</small></span>' : '';
  }

  /* Daftar surat disimpan sebentar supaya pindah menu tidak mengunduh ulang, tetapi tidak boleh basi:
     habis 15 detik, atau segera dibuang lewat PCM.sek.segar() setelah surat baru dikirim dari menu Buat Surat. */
  var cache = null, cacheT = 0, TTL = 15000;
  PCM.sek.segar = function () { cache = null; };
  /* daftar unit tujuan surat masuk (fungsi database unit_tujuan), diunduh sekali lalu dipakai ulang */
  var unitCache = null;
  function unitList() {
    if (!unitCache) unitCache = PCM.data.rpc('unit_tujuan', {}).then(function (r) { return Array.isArray(r) ? r : []; }, function (e) { unitCache = null; throw e; });
    return unitCache;
  }
  function muat(force) {
    if (cache && !force && Date.now() - cacheT < TTL) return cache;
    cacheT = Date.now();
    cache = Promise.all([
      PCM.data.list('surat_masuk', 'id,no:data->>no,agenda:data->>agenda,perihal:data->>perihal,asal:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,dana:data->>danaDiajukan,arah:data->>arah,arahT:data->>arahT,tuj:data->tujuan', 1000),
      PCM.data.list('surat_keluar', 'id,no:data->>no,perihal:data->>perihal,tujuan:data->>ent,kat:data->>kat,t:data->>t,tglSurat:data->>tglSurat,status:data->>status,mendesak:data->>mendesak,oleh_role:data->>oleh_role,metode:data->>metode', 1000),
      PCM.data.select('rapat', 'select=id,judul,tanggal,jam,tempat&status=eq.terjadwal&order=tanggal.asc&limit=5').then(null, function () { return []; })
    ]).then(function (x) {
      /* draft hanya milik pembuatnya (daftar "Surat yang saya buat"), bukan bagian alur surat keluar */
      return { masuk: x[0].sort(baru), keluar: x[1].filter(function (r) { return r.status !== 'draft'; }).sort(baru), rapat: x[2] };
    });
    cache.then(null, function () { cache = null; });
    return cache;
  }

  PCM.panels.sekretaris = {
    /* menu bawah di HP: 5 pertama; Notulensi, Arsip, dan Aset hanya di menu garis 3 */
    nav: [
      { id: 'dashboard', t: 'Dashboard', s: 'Beranda', i: 'home', bar: true },
      { id: 'surat', t: 'Buat Surat', s: 'Buat', i: 'doc', bar: true },
      { id: 'masuk', t: 'Surat Masuk', s: 'Masuk', i: 'inbox', bar: true },
      { id: 'keluar', t: 'Surat Keluar', s: 'Keluar', i: 'send', bar: true },
      { id: 'arsipsurat', t: 'Arsip Surat Keluar', s: 'Arsip surat', i: 'archive' },
      { id: 'rapat', t: 'Jadwal Rapat', s: 'Rapat', i: 'cal', bar: true },
      { id: 'notulensi', t: 'Notulensi Rapat', s: 'Notulensi', i: 'pen' },
      { id: 'arsip', t: 'Arsip Dokumen', s: 'Arsip', i: 'archive' },
      { id: 'aset', t: 'Aset Kantor', s: 'Aset', i: 'box' },
      { id: 'kasbon', t: 'Kas Bon', s: 'Kas bon', i: 'receipt' }
    ],
    view: function (id, el, ctx) {
      var esc = ctx.esc, ic = ctx.ic;
      if (id === 'surat') { PCM.surat.view(el, ctx, { asal: 'Sekretaris PCM' }); return; }
      if (id === 'rapat') { PCM.sek.rapat(el, ctx); return; }
      if (id === 'notulensi') { PCM.sek.notulensi(el, ctx); return; }
      if (id === 'arsip') { PCM.sek.arsip(el, ctx); return; }
      if (id === 'aset') { PCM.sek.aset(el, ctx); return; }
      if (id === 'kasbon') { PCM.kasbon.view(el, ctx); return; }
      var UI = { mQ: '', mKat: 'Semua', mTahap: 'Semua', kQ: '', kF: 'Semua', aQ: '', aTh: 'Semua', aSt: 'Semua' };

      function pill(map, cls, s) { return '<span class="pill ps ' + (cls[s] || 'p-wait') + '">' + esc(map[s] || s || '-') + '</span>'; }
      function kat(k, teks) {
        return '<span class="kat" title="' + esc(k || '') + '"><i style="background:' + (KCOL[k] || 'var(--c7)') + '"></i>' + esc(teks || k || '-') + '</span>';
      }
      /* label tahap surat masuk; bila diteruskan ke unit, tampil berapa unit yang sudah menerima */
      function pillMasuk(x) {
        var tj = Array.isArray(x.tuj) ? x.tuj : [];
        if (x.status === 'diteruskan' && tj.length) {
          var n = tj.filter(function (u) { return u && u.done; }).length;
          return '<span class="pill ps p-proc" title="' + esc(tj.map(function (u) { return u.n + (u.done ? ' (diterima)' : ' (belum)'); }).join(', ')) + '">Diteruskan · ' + n + '/' + tj.length + ' diterima</span>';
        }
        return pill(MASUK, MASUK_PILL, x.status);
      }
      function tujuanTeks(x) {
        var tj = Array.isArray(x.tuj) ? x.tuj : [];
        if (tj.length) return tj.map(function (u) { return (u.n || '-') + (u.done ? ' · sudah diterima ' + waktu(u.t) + (u.oleh ? ' (' + u.oleh + ')' : '') : ' · belum diterima'); }).join('\n');
        return x.arah === 'pcm' || x.status === 'di_sekretaris' ? 'PCM / cabang · ditangani Sekretaris' : '';
      }
      function unggahScan(files, dir) {
        var naik = [], K = PCM.kit;
        return [].slice.call(files).reduce(function (p, f) {
          return p.then(function () {
            return K.kecil(f, 1800, 0.85).then(function (b) {
              if (b.type !== 'image/jpeg') throw new Error('Hanya foto yang bisa dilampirkan sebagai scan.');
              var path = dir + '/' + K.uid(16) + '.jpg';
              return PCM.data.upload('scan', path, b).then(function () { naik.push('sb:' + path); });
            });
          });
        }, Promise.resolve()).then(function () { return naik; }, function (e) {
          if (naik.length) PCM.data.removeFile('scan', naik.map(function (s) { return s.slice(3); }));
          throw e;
        });
      }

      /* pilihan tujuan surat masuk: PCM/cabang (berhenti di Sekretaris) atau unit Majelis/ORTOM/PRM/AUM (berhenti di unit tujuan) */
      function arahHtml(val) {
        var K = PCM.kit, F = K.F;
        return F('Surat ini untuk siapa?', K.sel('cmArah', [['pcm', 'PCM / cabang · berhenti di Sekretaris'], ['unit', 'Majelis, ORTOM, PRM, atau AUM · diteruskan ke unit']], val || 'pcm'), { f: 'cmArah', req: true, full: true }) +
          '<div class="field full" id="cmUnitBox" style="display:none"><label for="cmUnitQ">Unit tujuan <em>*</em></label>' +
          '<input class="in" id="cmUnitQ" type="search" placeholder="Cari unit" autocomplete="off" aria-label="Cari unit tujuan">' +
          '<div id="cmUnits" class="stack" style="max-height:220px;overflow:auto;padding:4px 0"><div class="hint">Memuat daftar unit…</div></div>' +
          '<span class="hint">Centang satu atau lebih. Surat berhenti di unit yang dipilih setelah unit itu menerimanya; Sekretaris tetap memantau status dan riwayatnya.</span></div>';
      }
      /* pasang perilaku pilihan tujuan di dialog mm; hasilnya fungsi yang mengembalikan {arah, tujuan} atau melempar galat bila belum memilih unit */
      function arahPasang(mm, awal) {
        var pilih = {}, sudah = false;
        (awal || []).forEach(function (id) { pilih[id] = true; });
        var sel = mm.$('#cmArah'), box = mm.$('#cmUnitBox'), list = mm.$('#cmUnits'), q = mm.$('#cmUnitQ');
        function saring() {
          var s = q.value.trim().toLowerCase();
          [].forEach.call(list.querySelectorAll('[data-row]'), function (r) { r.style.display = !s || r.getAttribute('data-row').indexOf(s) >= 0 ? '' : 'none'; });
        }
        function buka() {
          box.style.display = sel.value === 'unit' ? '' : 'none';
          if (sel.value !== 'unit' || sudah) return;
          sudah = true;
          unitList().then(function (us) {
            var per = {};
            us.forEach(function (u) { (per[u.jenis] = per[u.jenis] || []).push(u); });
            list.innerHTML = ['majelis', 'ortom', 'prm', 'aum'].filter(function (j) { return per[j]; }).map(function (j) {
              return '<div><div class="hint"><b>' + esc(JENIS_UNIT[j]) + '</b></div>' + per[j].map(function (u) {
                return '<label class="chk" data-row="' + esc(String(u.nama).toLowerCase()) + '"><input type="checkbox" data-u="' + esc(u.id) + '"' + (pilih[u.id] ? ' checked' : '') + '> ' + esc(u.nama) + '</label>';
              }).join('') + '</div>';
            }).join('') || '<div class="hint">Belum ada unit terdaftar.</div>';
            saring();
          }, function (e) { sudah = false; list.innerHTML = '<div class="hint">Daftar unit belum bisa dimuat: ' + esc((e && e.message) || 'coba lagi.') + '</div>'; });
        }
        sel.addEventListener('change', buka);
        q.addEventListener('input', saring);
        q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); } });
        list.addEventListener('change', function (e) { var c = e.target.closest('[data-u]'); if (c) pilih[c.getAttribute('data-u')] = c.checked; });
        buka();
        return function () {
          if (sel.value !== 'unit') return { arah: 'pcm', tujuan: [] };
          var ids = Object.keys(pilih).filter(function (k) { return pilih[k]; });
          if (!ids.length) throw new Error('Pilih minimal satu unit tujuan.');
          return { arah: 'unit', tujuan: ids };
        };
      }
      function formArahkan(x, selesai) {
        var K = PCM.kit, tj = Array.isArray(x.tuj) ? x.tuj : [], ambil;
        var baru = x.status === 'menunggu';
        var m = K.form(baru ? 'Arahkan surat masuk' : 'Arahkan ulang surat masuk',
          '<div class="stack"><div><b>' + esc(x.perihal || '(tanpa perihal)') + '</b><div class="hint">' + esc(x.asal || '-') + ' · ' + esc(x.no || '-') + '</div></div>' + arahHtml(x.status === 'diteruskan' && tj.length ? 'unit' : 'pcm') + '</div>', 'Simpan',
          function () {
            var a = ambil();
            return PCM.data.rpc('surat_masuk_arahkan', { p_id: x.id, p: a }).then(function () {
              K.toast(a.arah === 'unit' ? 'Surat diteruskan ke ' + a.tujuan.length + ' unit.' : 'Surat ditangani Sekretaris.');
              PCM.sek.segar();
              selesai();
            });
          });
        ambil = arahPasang(m, tj.map(function (u) { return u.id; }));
      }

      /* rincian satu surat: isi diambil saat dibuka supaya daftar tetap ringan; tombol tindakan sesuai tahap surat */
      function waktu(t) {
        var n = Number(t);
        return n ? new Date(n).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
      }
      /* jalur foto scan di bucket scan (tersimpan sebagai "sb:jalur"); data lama berbentuk lain diabaikan */
      function fotoScan(x) {
        var a = Array.isArray(x.pages) && x.pages.length ? x.pages : (x.scan ? [x.scan] : []);
        return a.filter(function (s) { return typeof s === 'string' && s.indexOf('sb:') === 0; }).map(function (s) { return s.slice(3); });
      }
      /* scan surat keluar yang sudah bertanda tangan (diunggah Sekretaris, atau surat yang dicatat dari scan) */
      function fotoKirim(x) {
        var a = Array.isArray(x.pagesK) && x.pagesK.length ? x.pagesK : (x.scanKirim ? [x.scanKirim] : (x.scanAsal ? [x.scanAsal] : []));
        return a.filter(function (s) { return typeof s === 'string' && s.indexOf('sb:') === 0; }).map(function (s) { return s.slice(3); });
      }
      /* surat keluar yang sudah bernomor dan lolos ACC bisa dilihat di kertas surat dan dicetak; surat yang berasal dari scan memakai berkas scan, bukan kertas ini */
      function bisaLihat(x) {
        return !!(PCM.kertas && x.no && x.status !== 'menunggu_acc' && x.status !== 'ditolak' && x.sumber !== 'scan');
      }
      /* ACC mandiri: akun Sekretaris dan Superadmin (hak atas semua peran), untuk surat yang dibuat Sekretaris dan masih menunggu ACC (database memeriksa ulang) */
      function bisaAccMandiri(x) { return x.oleh_role === 'sekretaris' && !x.no && x.status === 'menunggu_acc'; }
      /* hapus surat: Superadmin boleh semua; Sekretaris hanya surat keluar buatannya sendiri yang belum diterbitkan. Database memeriksa ulang. */
      function bisaHapus(x, m) {
        var pr = ctx.p || {};
        if (pr.role === 'admin') return true;
        return !m && !x.no && (x.status === 'menunggu_acc' || x.status === 'ditolak') && !!x.oleh && x.oleh === pr.id;
      }
      function rincian(jenis, id) {
        var m = jenis === 'm';
        var cols = m
          ? 'id,no:data->>no,agenda:data->>agenda,perihal:data->>perihal,asal:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,ring:data->>ring,isi:data->>isi,kepada:data->>kepada,lamp:data->>lamp,log:data->log,scan:data->>scan,pages:data->scanPages,arah:data->>arah,arahT:data->>arahT,tuj:data->tujuan,tglSurat:data->>tglSurat'
          : 'id,no:data->>no,perihal:data->>perihal,tujuan:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,tpl:data->>tpl,isi:data->>isi,pembuat:data->>pembuat,catatan:data->>catStaf,lamp:data->>lamp,mendesak:data->>mendesak,hijri:data->>hijri,log:data->log,ent:data->>ent,di:data->>di,tglSurat:data->>tglSurat,ttd:data->>ttd,unsur:data->>unsur,penerbit:data->>penerbit,sumber:data->>sumber,oleh:data->>oleh_uid,oleh_role:data->>oleh_role,metode:data->>metode,ekspedisi:data->>ekspedisi,revisi:data->revisi->>catatan,qr:data->>qr,penerima:data->>penerima,scanKirim:data->>scanKirim,pagesK:data->scanPages,scanTerima:data->>scanTerima,scanAsal:data->>scan';
        var md = PCM.kit.modal(m ? 'Rincian surat masuk' : 'Rincian surat keluar', '<div id="rcBody"><div class="empty">Memuat…</div></div>',
          '<button class="btn" type="button" data-close>Tutup</button>', false);
        function baris(l, v) {
          return v ? '<div><div class="hint">' + esc(l) + '</div><div style="overflow-wrap:anywhere;white-space:pre-wrap">' + esc(v) + '</div></div>' : '';
        }
        PCM.data.select(m ? 'surat_masuk' : 'surat_keluar', 'select=' + encodeURIComponent(cols) + '&id=eq.' + encodeURIComponent(id)).then(function (rows) {
          var box = md.$('#rcBody'), x = rows && rows[0];
          if (!box) return;
          if (!x) { box.innerHTML = '<div class="empty">Surat tidak ditemukan.</div>'; return; }
          var log = Array.isArray(x.log) ? x.log.slice().sort(function (a, b) { return Number(a.t) - Number(b.t); }) : [];
          var tj = Array.isArray(x.tuj) ? x.tuj : [], aksi = '';
          if (m) {
            if (x.status === 'menunggu' || x.status === 'di_sekretaris' || (x.status === 'diteruskan' && !tj.some(function (u) { return u.done; }))) {
              aksi += '<button class="btn sm lime" type="button" id="rcArah">' + ic('forward', 'i-s') + (x.status === 'menunggu' ? 'Arahkan surat' : 'Arahkan ulang') + '</button>';
            }
            if (x.status === 'di_sekretaris') aksi += '<button class="btn sm" type="button" id="rcSelesai">' + ic('check', 'i-s') + 'Tandai selesai</button>';
            if (x.status === 'diteruskan') tj.forEach(function (u) {
              if (!u.done) aksi += '<button class="btn sm" type="button" data-terima="' + esc(u.id) + '">' + ic('check', 'i-s') + 'Catat diterima: ' + esc(u.n) + '</button>';
            });
          } else {
            if (x.status === 'menunggu_acc' && bisaAccMandiri(x)) aksi = '<button class="btn sm lime" type="button" id="rcAccMandiri">' + ic('check', 'i-s') + 'ACC mandiri &amp; terbitkan</button>';
            if (x.status === 'dikirim_staf') aksi = '<button class="btn sm lime" type="button" id="rcCetak">' + ic('doc', 'i-s') + 'Sudah dicetak &amp; ditandatangani</button>';
            if (x.status === 'dicetak') aksi = '<button class="btn sm lime" type="button" id="rcScanUp">' + ic('cam', 'i-s') + 'Unggah scan bertanda tangan</button>';
            if (x.status === 'discan') aksi = '<button class="btn sm lime" type="button" id="rcKirim">' + ic('send', 'i-s') + 'Kirim ke tujuan</button>';
            if (x.status === 'dikirim') aksi = '<button class="btn sm lime" type="button" id="rcTerima">' + ic('check', 'i-s') + 'Catat bukti terima</button>';
          }
          box.innerHTML = '<div class="stack">' +
            '<div class="hint">' + (m ? 'Agenda ' + esc(x.agenda || '-') + ' · ' : '') + kat(x.kat, m ? x.asal : x.tujuan) + '</div>' +
            '<div><b>' + esc(x.perihal || '(tanpa perihal)') + '</b></div>' +
            '<div>' + (urg(x) ? '<span class="pill p-urg">MENDESAK</span> ' : '') + (m ? pillMasuk(x) : pill(KELUAR, KELUAR_PILL, x.status)) + '</div>' +
            (!m && LANGKAH[x.status] ? '<div class="hint">' + esc(LANGKAH[x.status]) + ' (dikerjakan Sekretaris)</div>' : '') +
            (!m && x.status === 'menunggu_acc' ? '<div class="hint">' + (x.oleh_role === 'sekretaris' ? 'Surat buatan Sekretaris: bisa disetujui sendiri (ACC mandiri) atau oleh Superadmin.' : 'Menunggu ACC Superadmin.') + '</div>' : '') +
            (macet(x, m) ? '<div class="hint"><b>Macet:</b> ' + esc(macet(x, m)) + '</div>' : '') +
            baris('Nomor surat', x.no || (m ? '' : '(belum bernomor)')) +
            baris(m ? 'Diterima' : 'Tanggal', tgl(x.t)) +
            baris(m ? 'Pengirim' : 'Tujuan', m ? x.asal : x.tujuan) +
            baris('Jenis surat', x.tpl) + baris('Dibuat oleh', x.pembuat) + baris('Tanggal Hijriah', x.hijri) +
            baris('Lampiran', Number(x.lamp) ? x.lamp + ' lembar' : '') +
            baris('Ringkasan', x.ring) + baris('Ditujukan kepada', x.kepada) + baris('Tujuan surat', m ? tujuanTeks(x) : '') +
            baris('Catatan', x.catatan) + (x.status === 'perlu_revisi' ? '<div class="hint"><b>Catatan revisi dari Superadmin:</b> ' + esc(x.revisi || 'tidak dicatat') + '. Surat diperbaiki oleh pembuatnya.</div>' : '') +
            baris('Cara kirim', x.metode) + baris('Keterangan pengiriman', x.ekspedisi) + baris('Penerima', x.penerima) + baris('Isi surat', x.isi) +
            (!m && bisaLihat(x) ? '<div><button class="btn sm lime" type="button" id="rcLihat">' + ic('doc', 'i-s') + 'Lihat surat · Cetak</button></div>' : '') +
            (aksi ? '<div class="stack" id="rcAksi">' + aksi + '</div>' : '') +
            (!m && fotoKirim(x).length ? '<div><button class="btn sm" type="button" id="rcScanK">' + ic('cam', 'i-s') + 'Lihat scan surat (' + fotoKirim(x).length + ' halaman)</button></div>' : '') +
            (!m && x.scanTerima && String(x.scanTerima).indexOf('sb:') === 0 ? '<div><button class="btn sm" type="button" id="rcBukti">' + ic('cam', 'i-s') + 'Lihat bukti terima</button></div>' : '') +
            (bisaHapus(x, m) ? '<div><button class="btn sm ghost" type="button" id="rcHapus">' + ic('x', 'i-s') + 'Hapus surat</button></div>' : '') +
            (m && PCM.sek.laporan ? '<div><button class="btn sm" type="button" id="rcDispo">' + ic('print', 'i-s') + 'Lembar disposisi</button></div>' : '') +
            (m && fotoScan(x).length ? '<div><button class="btn sm" type="button" id="rcScan">' + ic('cam', 'i-s') + 'Lihat scan (' + fotoScan(x).length + ' halaman)</button></div>' : '') +
            (log.length ? '<div><div class="hint">Riwayat</div>' + log.map(function (l) {
              return '<div style="margin-top:6px"><span class="hint">' + esc(waktu(l.t)) + '</span><br><b>' + esc(l.aksi || '') + '</b>' + (l.cat ? '<br><span class="hint">' + esc(l.cat) + '</span>' : '') + '</div>';
            }).join('') + '</div>' : '') +
            '</div>';
          var bd = md.$('#rcDispo');
          if (bd) bd.addEventListener('click', function () { PCM.sek.laporan.disposisi(x); });
          var bl = md.$('#rcLihat');
          if (bl) bl.addEventListener('click', function () { PCM.kertas.tampil(x); });
          var bh = md.$('#rcHapus');
          if (bh) bh.addEventListener('click', function () {
            PCM.kit.konfirmasi('Hapus surat?', 'Surat "' + (x.perihal || '') + '"' + (x.no ? ' (' + x.no + ')' : '') + ' dihapus permanen dan tidak bisa dikembalikan.' +
              (x.no ? ' Nomor ini tidak dipakai lagi untuk surat lain.' : ''), 'Hapus surat', true).then(function (ya) {
              if (!ya) return;
              bh.disabled = true;
              PCM.data.rpc('hapus_surat', { p_jenis: m ? 'masuk' : 'keluar', p_id: x.id }).then(function (r) {
                var jalur = (r && r.scan) || [];
                /* surat sudah terhapus di database; gagal menghapus file scan tidak boleh tampil sebagai surat belum terhapus */
                return jalur.length ? Promise.resolve(PCM.data.removeFile('scan', jalur)).catch(function () {}) : null;
              }).then(function () {
                PCM.sek.segar(); md.close(); PCM.kit.toast('Surat dihapus.'); muat(true); load();
              }, function (e) {
                bh.disabled = false; PCM.kit.toast('Surat belum terhapus: ' + (e && e.message ? e.message : 'coba lagi.'));
              });
            });
          });
          var bs = md.$('#rcScan');
          if (bs) bs.addEventListener('click', function () {
            PCM.kit.galeri('Scan surat ' + (x.no || ''), fotoScan(x).map(function (p, i) { return { path: p, nama: 'Halaman ' + (i + 1), tipe: 'image/jpeg' }; }), 'scan');
          });
          var bk = md.$('#rcScanK');
          if (bk) bk.addEventListener('click', function () {
            PCM.kit.galeri('Scan surat ' + (x.no || ''), fotoKirim(x).map(function (p, i) { return { path: p, nama: 'Halaman ' + (i + 1), tipe: 'image/jpeg' }; }), 'scan');
          });
          var bb = md.$('#rcBukti');
          if (bb) bb.addEventListener('click', function () {
            PCM.kit.galeri('Bukti terima ' + (x.no || ''), [{ path: String(x.scanTerima).slice(3), nama: 'Bukti terima', tipe: 'image/jpeg' }], 'scan');
          });

          /* ---- tindakan Sekretaris ---- */
          var K = PCM.kit;
          function usai(pesan) { PCM.sek.segar(); md.close(); K.toast(pesan); muat(true); load(); }
          function gagal(tombol, e) { if (tombol) tombol.disabled = false; K.toast((e && e.message) || 'Gagal, coba lagi.'); }
          function langkah(p) { return PCM.data.rpc('surat_keluar_langkah', { p_id: x.id, p: p }); }
          var ba = md.$('#rcArah');
          if (ba) ba.addEventListener('click', function () { formArahkan(x, function () { md.close(); muat(true); load(); }); });
          var bse = md.$('#rcSelesai');
          if (bse) bse.addEventListener('click', function () {
            K.konfirmasi('Tandai selesai?', 'Surat ini untuk PCM/cabang dan berhenti di Sekretaris. Tandai selesai bila sudah ditindaklanjuti.', 'Tandai selesai').then(function (ya) {
              if (!ya) return;
              bse.disabled = true;
              PCM.data.rpc('surat_masuk_selesai', { p_id: x.id }).then(function () { usai('Surat ditandai selesai.'); }, function (e) { gagal(bse, e); });
            });
          });
          [].forEach.call(md.root.querySelectorAll('[data-terima]'), function (b) {
            b.addEventListener('click', function () {
              var u = tj.filter(function (t) { return t.id === b.getAttribute('data-terima'); })[0];
              K.konfirmasi('Catat sudah diterima?', 'Catat bahwa ' + (u ? u.n : 'unit ini') + ' sudah menerima surat ini. Riwayat mencatat Anda yang mengisi.', 'Catat diterima').then(function (ya) {
                if (!ya) return;
                b.disabled = true;
                PCM.data.rpc('surat_masuk_terima', { p_id: x.id, p_unit: b.getAttribute('data-terima') }).then(function () { usai('Penerimaan dicatat.'); }, function (e) { gagal(b, e); });
              });
            });
          });
          var bam = md.$('#rcAccMandiri');
          if (bam) bam.addEventListener('click', function () {
            var sup = (ctx.p || {}).role === 'admin';
            K.konfirmasi('ACC mandiri?', sup ? 'Surat langsung bernomor dan masuk antrean cetak Sekretaris. Terbitkan sekarang?' : 'Surat langsung bernomor dan tidak bisa dihapus Sekretaris lagi. Superadmin diberi tahu. Terbitkan sekarang?', 'Terbitkan').then(function (ya) {
              if (!ya) return;
              bam.disabled = true;
              PCM.data.rpc('acc_mandiri', { p_id: x.id }).then(function () { usai('Surat diterbitkan lewat ACC mandiri. Siap dicetak.'); if (!sup) PCM.data.kabarTele(x.id).then(function (t) { if (t) K.toast(t.trim()); }); }, function (e) { gagal(bam, e); });
            });
          });
          var bc = md.$('#rcCetak');
          if (bc) bc.addEventListener('click', function () {
            K.konfirmasi('Surat sudah dicetak?', 'Tandai bahwa surat sudah dicetak, ditandatangani, dan distempel. Langkah berikutnya: unggah scan.', 'Sudah dicetak').then(function (ya) {
              if (!ya) return;
              bc.disabled = true;
              langkah({ aksi: 'cetak' }).then(function () { usai('Surat ditandai sudah dicetak.'); }, function (e) { gagal(bc, e); });
            });
          });
          var bu = md.$('#rcScanUp');
          if (bu) bu.addEventListener('click', function () {
            K.form('Unggah scan surat',
              '<div class="stack"><div class="hint">Foto surat yang sudah ditandatangani dan distempel, satu foto per halaman (maks 3).</div>' +
              K.F('Foto scan', '<input class="in" id="scFoto" type="file" accept="image/png,image/jpeg" capture="environment" multiple>', { f: 'scFoto', req: true, full: true, hint: 'Foto dikecilkan otomatis. Hanya foto, bukan PDF.' }) + '</div>', 'Unggah',
              function (mm) {
                var files = mm.$('#scFoto').files;
                if (!files.length) throw new Error('Pilih foto scan surat.');
                if (files.length > 3) throw new Error('Foto scan maksimal 3.');
                return unggahScan(files, x.id).then(function (naik) {
                  return langkah({ aksi: 'scan', scan: naik }).then(null, function (e) {
                    PCM.data.removeFile('scan', naik.map(function (s) { return s.slice(3); }));
                    throw e;
                  });
                }).then(function () { usai('Scan tersimpan. Surat siap dikirim.'); });
              });
          });
          var bkr = md.$('#rcKirim');
          if (bkr) bkr.addEventListener('click', function () {
            K.form('Kirim surat ke tujuan',
              '<div class="stack"><div class="hint">' + esc(x.tujuan || '') + '</div>' + K.F('Cara kirim', K.sel('krCara', CARA_KIRIM, CARA_KIRIM[0]), { f: 'krCara', req: true, full: true }) +
              K.F('Keterangan pengiriman (opsional)', K.inp('krEks', '', 'maxlength="200" autocomplete="off" placeholder="mis. JNE resi 0123456789, atau alamat email tujuan"'), { f: 'krEks', full: true, hint: 'Nama kurir dan nomor resi, atau alamat email yang dituju, supaya mudah dilacak.' }) + '</div>', 'Tandai terkirim',
              function (mm) {
                return langkah({ aksi: 'kirim', metode: K.v(mm.root, 'krCara'), ekspedisi: K.v(mm.root, 'krEks') }).then(function () { usai('Surat ditandai terkirim.'); });
              });
          });
          var bt = md.$('#rcTerima');
          if (bt) bt.addEventListener('click', function () {
            K.form('Catat bukti terima',
              '<div class="stack"><div class="hint">' + esc(x.tujuan || '') + '</div>' +
              K.F('Nama penerima', K.inp('btNama', '', 'maxlength="120" autocomplete="off" placeholder="mis. Bapak Ahmad, staf TU"'), { f: 'btNama', req: true, full: true }) +
              K.F('Foto bukti terima', '<input class="in" id="btFoto" type="file" accept="image/png,image/jpeg" capture="environment">', { f: 'btFoto', req: true, full: true, hint: 'Foto tanda terima atau surat yang sudah distempel penerima.' }) + '</div>', 'Simpan bukti',
              function (mm) {
                var nama = K.v(mm.root, 'btNama'), files = mm.$('#btFoto').files;
                if (!nama) throw new Error('Isi nama penerima.');
                if (!files.length) throw new Error('Pilih foto bukti terima.');
                return unggahScan([files[0]], x.id).then(function (naik) {
                  return langkah({ aksi: 'terima', penerima: nama, scan: naik }).then(null, function (e) {
                    PCM.data.removeFile('scan', naik.map(function (s) { return s.slice(3); }));
                    throw e;
                  });
                }).then(function () { usai('Bukti terima tersimpan. Surat selesai.'); });
              });
          });
        }, function (e) {
          var box = md.$('#rcBody');
          if (box) box.innerHTML = '<div class="empty">Rincian belum bisa dimuat: ' + esc(e.message || 'periksa koneksi.') + '</div>';
        });
      }

      function load() {
        el.innerHTML = '<div class="card"><div class="empty">Memuat surat…</div></div>';
        muat().then(function (D) { draw(D); }, function (e) {
          el.innerHTML = '<div class="card restricted">' + ic('alert') + '<h2>Surat belum bisa dimuat</h2>' +
            '<p class="hint">' + esc(e.message || 'Periksa koneksi internet.') + '</p>' +
            '<button class="btn" type="button" id="muatUlang">Coba lagi</button></div>';
          document.getElementById('muatUlang').addEventListener('click', function () { muat(true); load(); });
        });
      }

      function rapatTerdekat(rs) {
        if (!rs.length) return '<div class="empty">Belum ada rapat terjadwal.</div>';
        return rs.map(function (r) {
          var d = PCM.kit.hari(r.tanggal), b = d === 0 ? ['Hari ini', 'p-urg'] : d === 1 ? ['Besok', 'p-wait'] : d > 0 ? ['H-' + d, 'p-proc'] : ['Terlewat', 'p-late'];
          return '<div class="task"><div class="tx"><b>' + esc(r.judul) + '</b><small>' + esc(PCM.kit.tglPanjang(r.tanggal)) + (r.jam ? ' · ' + esc(r.jam.slice(0, 5)) + ' WIB' : '') + (r.tempat ? ' · ' + esc(r.tempat) : '') + '</small></div>' +
            '<span class="pill pd ' + b[1] + '">' + b[0] + '</span></div>';
        }).join('');
      }

      /* ---------- dashboard ---------- */
      function dashboard(D) {
        var m = D.masuk, k = D.keluar;
        var menunggu = m.filter(function (r) { return r.status === 'menunggu'; }).length;
        var acc = k.filter(function (r) { return r.status === 'menunggu_acc'; }).length;
        var proses = k.filter(function (r) { return PROSES.indexOf(r.status) >= 0; }).length;
        var now = new Date(), y = now.getFullYear(), mo = now.getMonth();
        var tfT = function (r) { return r.t; }, pm = PCM.kit.perBulan(m, tfT), pk = PCM.kit.perBulan(k, tfT);
        var sm = pm.v.reduce(function (x, y2) { return x + y2; }, 0), sk = pk.v.reduce(function (x, y2) { return x + y2; }, 0);
        var bulanIni = m.filter(function (r) { var d = new Date(Number(r.t)); return d.getFullYear() === y && d.getMonth() === mo; }).length;
        var terbaruM = m.slice(0, 5).map(function (r) {
          return '<div class="task"><div class="tx"><b>' + esc(r.perihal || '(tanpa perihal)') + '</b><small>' + kat(r.kat, r.asal) + ' · ' + esc(tgl(r.t)) + '</small></div>' +
            pillMasuk(r) + '</div>';
        }).join('') || '<div class="empty">Belum ada surat masuk.</div>';
        var terbaruK = k.slice(0, 5).map(function (r) {
          return '<div class="task"><div class="tx"><b>' + esc(r.perihal || '(tanpa perihal)') + '</b><small>' +
            (r.no ? '<span class="mono">' + esc(r.no) + '</span> · ' : '') + esc(r.tujuan || '-') + ' · ' + esc(tgl(r.t)) + '</small></div>' +
            (urg(r) ? '<span class="pill p-urg">MENDESAK</span>' : '') + pill(KELUAR, KELUAR_PILL, r.status) + '</div>';
        }).join('') || '<div class="empty">Belum ada surat keluar.</div>';

        var perhatian = [];
        m.forEach(function (r) { var a = macet(r, true); if (a) perhatian.push({ j: 'm', r: r, a: a }); });
        k.forEach(function (r) { var a = macet(r, false); if (a) perhatian.push({ j: 'k', r: r, a: a }); });
        perhatian.sort(function (a, b) { return Number(a.r.t) - Number(b.r.t); });
        var kartuPerhatian = '<div class="card" id="perhatian"><div class="card-h"><h2>Perlu perhatian</h2><span class="hint">Macet jika: belum diarahkan atau di-ACC 24 jam · belum ada bukti terima 2 hari · surat mendesak 3 jam</span></div><div>' +
          (perhatian.length ? perhatian.slice(0, 6).map(function (p) {
            return '<div class="task"><div class="tx"><b>' + esc(p.r.perihal || '(tanpa perihal)') + '</b><small>' + (p.j === 'm' ? 'Surat masuk' : 'Surat keluar') + ' · ' + esc(p.a) + '</small></div>' +
              '<button class="btn xs" type="button" data-j="' + p.j + '" data-buka="' + esc(p.r.id) + '" aria-label="Buka rincian surat">Detail</button></div>';
          }).join('') + (perhatian.length > 6 ? '<div class="hint" style="padding:8px 16px">Dan ' + (perhatian.length - 6) + ' surat lain. Buka Surat Masuk atau Surat Keluar untuk melihat semuanya.</div>' : '')
            : '<div class="empty">Tidak ada surat yang macet.</div>') + '</div></div>';
        el.innerHTML =
          PCM.kit.hero({
            tag: 'Sekretaris', eyebrow: 'Surat tercatat · 6 bulan terakhir', big: sm + sk,
            sub: [['var(--lime)', sm + ' masuk'], ['rgba(232,245,238,.6)', sk + ' keluar'], [null, bulanIni + ' masuk bulan ini']],
            aksi: '<a class="btn lime" href="#surat">' + ic('plus') + 'Buat Surat Keluar</a>',
            grafik: { judul: 'Arus surat', sub: 'per bulan', legend: [['var(--lime)', 'Masuk'], ['rgba(232,245,238,.6)', 'Keluar']], labels: pm.labels, a: pm.v, b: pk.v, min: 5 },
            stat: [
              [menunggu, 'Surat masuk belum diarahkan', '#masuk', menunggu > 0, 'forward'],
              [acc, 'Menunggu ACC', '#keluar', acc > 0, 'shield'],
              [proses, 'Surat keluar perlu diproses', '#keluar', proses > 0, 'send']
            ]
          }) +
          kartuPerhatian +
          '<div class="dash-low two">' +
            '<div class="card"><div class="card-h"><h2>Surat masuk terbaru</h2><a class="btn ghost sm" href="#masuk">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + terbaruM + '</div></div>' +
            '<div class="card"><div class="card-h"><h2>Surat keluar terbaru</h2><a class="btn ghost sm" href="#keluar">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + terbaruK + '</div></div>' +
          '</div>' +
          '<div class="card"><div class="card-h"><h2>Jadwal rapat terdekat</h2><a class="btn ghost sm" href="#rapat">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + rapatTerdekat(D.rapat || []) + '</div></div>' +
          '<p class="hint">Surat masuk hanya dicatat di sini dan diarahkan ke PCM/cabang (berhenti di Sekretaris) atau ke Majelis, ORTOM, PRM, AUM (berhenti di unit). Surat keluar dari semua peran, setelah ACC Superadmin, dicetak, discan, dan dikirim oleh Sekretaris.</p>';
        el.onclick = function (e) {
          var b = e.target.closest('[data-j][data-buka]');
          if (b) rincian(b.getAttribute('data-j'), b.getAttribute('data-buka'));
        };
      }

      /* teruskan surat masuk ke Bendahara sebagai permohonan dana (fungsi database dana_teruskan); sesudah itu muncul di tab Permohonan dana Bendahara */
      function teruskanDana(x, selesai) {
        var K = PCM.kit, F = K.F;
        var m = K.form('Teruskan ke Bendahara',
          '<div class="stack"><div><b>' + esc(x.perihal || '(tanpa perihal)') + '</b><div class="hint">' + esc(x.asal || '-') + ' · ' + esc(x.no || '-') + '</div></div>' +
          F('Nominal yang diminta (Rp)', K.inp('kdNom', '', 'inputmode="numeric" autocomplete="off" placeholder="Kosongkan bila tidak disebut di surat"'), { f: 'kdNom' }) +
          F('Catatan untuk Bendahara', K.inp('kdCat', '', 'maxlength="300" placeholder="mis. Disetujui rapat pimpinan, maksimal Rp 500.000"'), { f: 'kdCat' }) + '</div>', 'Teruskan',
          function (mm) {
            return PCM.data.rpc('dana_teruskan', { p_mid: x.id, p_no: x.no || '', p_dari: x.asal || '', p_perihal: x.perihal || '', p_nominal: K.n(mm.root, 'kdNom'), p_catatan: K.v(mm.root, 'kdCat') }).then(function () {
              K.toast('Diteruskan ke Bendahara.');
              selesai();
            });
          });
        K.angka(m.$('#kdNom'));
      }

      /* catat surat masuk yang baru tiba (fungsi database catat_surat_masuk_role): nomor agenda diberikan database,
         Superadmin mendapat pemberitahuan surat masuk. Foto scan opsional, naik ke bucket scan berawalan huruf m. */
      var norm = function (s) { return String(s || '').replace(/\s+/g, '').toUpperCase(); };
      function catat(D, selesai) {
        var K = PCM.kit, F = K.F, dupOk = '', ambilArah;
        var fm = K.form('Catat surat masuk',
          '<div class="fgrid">' +
            F('Nomor surat', K.inp('cmNo', '', 'maxlength="120" autocomplete="off" placeholder="mis. 041/EDR/II.0/E/2026"'), { f: 'cmNo', req: true }) +
            F('Tanggal surat', K.inp('cmTgl', K.iso(), 'type="date"'), { f: 'cmTgl', req: true }) +
            F('Pengirim', K.inp('cmEnt', '', 'maxlength="300" autocomplete="off" placeholder="mis. PWM Jawa Tengah"'), { f: 'cmEnt', req: true, full: true }) +
            F('Kelompok pengirim', K.sel('cmKat', KATS, 'Umum'), { f: 'cmKat', req: true }) +
            F('Lampiran (lembar)', K.inp('cmLamp', '0', 'type="number" min="0" max="999" inputmode="numeric"'), { f: 'cmLamp' }) +
            F('Perihal', K.inp('cmPer', '', 'maxlength="300" autocomplete="off" placeholder="mis. Edaran Gerakan Jamaah dan Dakwah Jamaah"'), { f: 'cmPer', req: true, full: true }) +
            F('Ditujukan kepada', K.inp('cmKpd', 'PCM Gombong', 'maxlength="200"'), { f: 'cmKpd', full: true }) +
            F('Ringkasan isi (opsional)', K.ta('cmRing', '', 3, 'maxlength="1000" placeholder="Satu atau dua kalimat tentang isi surat"'), { f: 'cmRing', full: true }) +
            F('Foto scan (opsional, maks 3)', '<input class="in" id="cmFoto" type="file" accept="image/png,image/jpeg" capture="environment" multiple>', { f: 'cmFoto', full: true, hint: 'Foto dikecilkan otomatis. Hanya foto, bukan PDF.' }) +
            arahHtml('pcm') +
          '</div><p class="hint" style="margin:0">Nomor agenda diberikan otomatis. Surat untuk PCM/cabang berhenti di Sekretaris; surat untuk Majelis, ORTOM, PRM, atau AUM berhenti di unit tujuan setelah diterima. Superadmin mendapat pemberitahuan.</p>', 'Catat surat',
          function (mm) {
            var no = K.v(mm.root, 'cmNo'), ent = K.v(mm.root, 'cmEnt'), per = K.v(mm.root, 'cmPer'), files = mm.$('#cmFoto').files;
            if (!no) throw new Error('Isi nomor surat.');
            if (!ent) throw new Error('Isi pengirim surat.');
            if (!per) throw new Error('Isi perihal surat.');
            if (files.length > 3) throw new Error('Foto scan maksimal 3.');
            var ar = ambilArah();
            var tglMs = K.fromIso(K.v(mm.root, 'cmTgl'));
            if (!tglMs) throw new Error('Isi tanggal surat.');
            var dup = D.masuk.filter(function (x) { return norm(x.no) === norm(no); })[0];
            if (dup && dupOk !== norm(no)) {
              dupOk = norm(no);
              throw new Error('Nomor ini sudah tercatat di agenda ' + (dup.agenda || '-') + '. Tekan Catat surat sekali lagi bila memang surat lain.');
            }
            var dir = 'm' + K.uid(16), naik = [];
            return [].slice.call(files).reduce(function (p, f) {
              return p.then(function () {
                return K.kecil(f, 1800, 0.85).then(function (b) {
                  if (b.type !== 'image/jpeg') throw new Error('Hanya foto yang bisa dilampirkan sebagai scan.');
                  var path = dir + '/' + K.uid(16) + '.jpg';
                  return PCM.data.upload('scan', path, b).then(function () { naik.push('sb:' + path); });
                });
              });
            }, Promise.resolve()).then(function () {
              return PCM.data.rpc('catat_surat_masuk_role', { p: {
                no: no, ent: ent, perihal: per, kat: K.v(mm.root, 'cmKat'), kepada: K.v(mm.root, 'cmKpd'), ring: K.v(mm.root, 'cmRing'),
                lamp: String(Math.max(0, Math.min(999, Number(K.v(mm.root, 'cmLamp')) || 0))), tglSurat: String(tglMs), scan: naik, dupOk: dupOk === norm(no) ? 'true' : '',
                arah: ar.arah, tujuan: ar.tujuan
              } });
            }).then(function (r) {
              K.toast('Surat masuk dicatat, agenda ' + ((r && r.agenda) || '') + '. ' + (ar.arah === 'unit' ? 'Diteruskan ke ' + ar.tujuan.length + ' unit.' : 'Ditangani Sekretaris.'));
              PCM.sek.segar();
              selesai();
            }, function (e) {
              if (naik.length) PCM.data.removeFile('scan', naik.map(function (x) { return x.slice(3); }));
              var pesan = (e && e.message) || 'Gagal mencatat surat.';
              if (/^DUPLIKAT: /.test(pesan)) { dupOk = norm(no); pesan = pesan.replace(/^DUPLIKAT: /, '') + ' Tekan Catat surat sekali lagi bila memang surat lain.'; }
              throw new Error(pesan);
            });
          });
        ambilArah = arahPasang(fm, []);
      }

      /* ---------- surat masuk ---------- */
      function cocokTahap(x) {
        var t = MASUK_TAHAP.filter(function (a) { return a[0] === UI.mTahap; })[0];
        return !t || !t[1] || t[1].indexOf(x.status) >= 0;
      }
      function masukRows(D) {
        var q = UI.mQ.trim().toLowerCase();
        var list = D.masuk.filter(function (x) {
          return (UI.mKat === 'Semua' || x.kat === UI.mKat) && cocokTahap(x) && (!q || ((x.no || '') + ' ' + (x.perihal || '') + ' ' + (x.asal || '')).toLowerCase().indexOf(q) >= 0);
        });
        var sum = '<div class="list-sum"><span>' + list.length + ' dari ' + D.masuk.length + ' surat' + (UI.mKat !== 'Semua' ? ' · ' + esc(UI.mKat) : '') + (UI.mTahap !== 'Semua' ? ' · ' + esc(UI.mTahap) : '') +
          (q ? ' · cocok dengan “' + esc(UI.mQ.trim()) + '”' : '') + '</span><span>' + (list.length > BATAS ? 'Menampilkan ' + BATAS + ' terbaru' : 'Terbaru di atas') + '</span></div>';
        if (!list.length) return sum + '<div class="empty">Tidak ada surat masuk yang cocok.</div>';
        return sum + '<div class="row head"><span class="ag">Agenda</span><span>Nomor & tanggal</span><span>Perihal & pengirim</span><span>Status</span><span></span></div>' +
          list.slice(0, BATAS).map(function (x) {
            return '<div class="row click" data-buka="' + esc(x.id) + '"><span class="ag mono">' + esc(x.agenda || '-') + '</span>' +
              '<div class="meta"><span class="no">' + esc(x.no || '-') + '</span><span class="hint">Diterima ' + esc(tgl(x.t)) + '</span></div>' +
              '<div class="per">' + esc(x.perihal || '(tanpa perihal)') + '<small>' + kat(x.kat, x.asal) + '</small></div>' +
              '<div class="st">' + pillMasuk(x) + tandaMacet(x, true) + '</div><span class="act" style="display:flex;flex-direction:column;gap:6px;align-items:stretch">' +
              '<button class="btn xs" type="button" data-buka="' + esc(x.id) + '" aria-label="Buka rincian surat">Detail</button>' +
              (x.status === 'menunggu' ? '<button class="btn xs lime" type="button" data-arah="' + esc(x.id) + '" aria-label="Arahkan surat ke PCM atau unit">Arahkan</button>' : '') +
              (x.dana === 'true' ? '<span class="pill p-done" title="Sudah diteruskan ke Bendahara sebagai permohonan dana">Diteruskan</span>' :
                '<button class="btn xs ghost" type="button" data-dana="' + esc(x.id) + '" aria-label="Teruskan ke Bendahara sebagai permohonan dana" title="Teruskan ke Bendahara sebagai permohonan dana">' + ic('wallet', 'i-s') + 'Dana</button>') + '</span></div>';
          }).join('');
      }
      function masuk(D) {
        el.innerHTML =
          '<div class="card"><div class="card-h"><h2>Arsip surat masuk</h2><div class="hacts"><button class="btn ghost sm" type="button" id="mXls" title="Unduh daftar surat masuk sebagai Excel (buku agenda)">' + ic('doc', 'i-s') + 'Unduh Excel</button><button class="btn lime sm" type="button" id="mCatat">' + ic('plus', 'i-s') + 'Catat surat masuk</button></div></div>' +
          '<div class="card-b" style="display:flex;flex-direction:column;gap:12px">' +
            '<div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="mQ" type="search" placeholder="Cari nomor, perihal, atau pengirim" aria-label="Cari surat masuk"></div></div>' +
            '<div class="chips scroller" role="group" aria-label="Tahap surat" id="mTahap"></div>' +
            '<div class="chips scroller" role="group" aria-label="Kelompok pengirim" id="mChips"></div>' +
          '</div><div class="rows" id="mList"></div></div>';
        var chips = document.getElementById('mChips'), list = document.getElementById('mList'), tahap = document.getElementById('mTahap');
        function paint() {
          tahap.innerHTML = MASUK_TAHAP.map(function (t) {
            var n = D.masuk.filter(function (x) { return !t[1] || t[1].indexOf(x.status) >= 0; }).length;
            return '<button class="chip ' + (UI.mTahap === t[0] ? 'on' : '') + '" type="button" data-t="' + esc(t[0]) + '" aria-pressed="' + (UI.mTahap === t[0]) + '">' + esc(t[0]) + ' <span class="mono">' + n + '</span></button>';
          }).join('');
          chips.innerHTML = ['Semua'].concat(KATS).map(function (k) {
            var n = k === 'Semua' ? D.masuk.length : D.masuk.filter(function (x) { return x.kat === k; }).length;
            return '<button class="chip ' + (UI.mKat === k ? 'on' : '') + '" type="button" data-k="' + esc(k) + '" aria-pressed="' + (UI.mKat === k) + '">' +
              (k !== 'Semua' ? '<i style="background:' + KCOL[k] + '"></i>' : '') + esc(k) + ' <span class="mono">' + n + '</span></button>';
          }).join('');
          list.innerHTML = masukRows(D);
        }
        chips.addEventListener('click', function (e) {
          var b = e.target.closest('[data-k]');
          if (b) { UI.mKat = b.getAttribute('data-k'); paint(); }
        });
        tahap.addEventListener('click', function (e) {
          var b = e.target.closest('[data-t]');
          if (b) { UI.mTahap = b.getAttribute('data-t'); paint(); }
        });
        document.getElementById('mQ').addEventListener('input', function (e) { UI.mQ = e.target.value; list.innerHTML = masukRows(D); });
        document.getElementById('mXls').addEventListener('click', function () { PCM.sek.laporan.excel('masuk', D.masuk); });
        document.getElementById('mCatat').addEventListener('click', function () {
          catat(D, function () { muat(true); load(); });
        });
        list.addEventListener('click', function (e) {
          var ar = e.target.closest('[data-arah]');
          if (ar) {
            var xa = D.masuk.filter(function (r) { return r.id === ar.getAttribute('data-arah'); })[0];
            if (xa) formArahkan(xa, function () { muat(true); load(); });
            return;
          }
          var b = e.target.closest('[data-dana]');
          if (b) {
            var x = D.masuk.filter(function (r) { return r.id === b.getAttribute('data-dana'); })[0];
            if (x) teruskanDana(x, function () { x.dana = 'true'; list.innerHTML = masukRows(D); });
            return;
          }
          var o = e.target.closest('[data-buka]');
          if (o) rincian('m', o.getAttribute('data-buka'));
        });
        paint();
      }

      /* ---------- surat keluar ---------- */
      function cocokK(x, f) {
        if (f === 'Semua') return true;
        if (f === 'Selesai') return x.status === 'diterima';
        if (f === 'Menunggu ACC') return x.status === 'menunggu_acc' || x.status === 'ditolak' || x.status === 'perlu_revisi';
        return PROSES.indexOf(x.status) >= 0;
      }
      function keluarRows(D) {
        var q = UI.kQ.trim().toLowerCase();
        var list = D.keluar.filter(function (x) {
          return cocokK(x, UI.kF) && (!q || ((x.no || '') + ' ' + (x.perihal || '') + ' ' + (x.tujuan || '')).toLowerCase().indexOf(q) >= 0);
        });
        var sum = '<div class="list-sum"><span>' + list.length + ' dari ' + D.keluar.length + ' surat' + (UI.kF !== 'Semua' ? ' · ' + esc(UI.kF) : '') +
          (q ? ' · cocok dengan “' + esc(UI.kQ.trim()) + '”' : '') + '</span><span>' + (list.length > BATAS ? 'Menampilkan ' + BATAS + ' terbaru' : 'Terbaru di atas') + '</span></div>';
        if (!list.length) return sum + '<div class="empty">Tidak ada surat keluar yang cocok.</div>';
        return sum + '<div class="row head"><span class="ag">Jenis</span><span>Nomor & tanggal</span><span>Perihal & tujuan</span><span>Status</span><span></span></div>' +
          list.slice(0, BATAS).map(function (x) {
            return '<div class="row click" data-buka="' + esc(x.id) + '"><span class="ag ic' + (urg(x) ? ' urg' : '') + '" title="' + (urg(x) ? 'Mendesak' : 'Surat keluar') + '">' + ic(urg(x) ? 'bolt' : 'send') + '</span>' +
              '<div class="meta"><span class="no">' + esc(x.no || '(belum bernomor)') + '</span><span class="hint">' + esc(tgl(x.t)) + '</span></div>' +
              '<div class="per">' + esc(x.perihal || '(tanpa perihal)') + '<small>' + kat(x.kat, x.tujuan) + '</small></div>' +
              '<div class="st">' + (urg(x) ? '<span class="pill p-urg">MENDESAK</span>' : '') + pill(KELUAR, KELUAR_PILL, x.status) + tandaMacet(x, false) +
                (LANGKAH[x.status] ? '<small class="hint" style="display:block;margin-top:4px">' + esc(LANGKAH[x.status]) + '</small>' : '') + '</div>' +
              '<span class="act"><button class="btn xs" type="button" data-buka="' + esc(x.id) + '" aria-label="Buka rincian surat">Detail</button></span></div>';
          }).join('');
      }
      function keluar(D) {
        el.innerHTML =
          '<div class="card"><div class="card-h"><h2>Surat keluar</h2><div class="hacts"><button class="btn ghost sm" type="button" id="kXls" title="Unduh daftar surat keluar sebagai Excel">' + ic('doc', 'i-s') + 'Unduh Excel</button></div></div>' +
          '<div class="card-b" style="display:flex;flex-direction:column;gap:12px">' +
            '<div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="kQ" type="search" placeholder="Cari nomor, perihal, atau tujuan" aria-label="Cari surat keluar"></div></div>' +
            '<div class="chips" role="group" aria-label="Saring tahap" id="kChips"></div>' +
          '</div><div class="rows" id="kList"></div></div>';
        var chips = document.getElementById('kChips'), list = document.getElementById('kList');
        function paint() {
          chips.innerHTML = ['Semua', 'Menunggu ACC', 'Dalam proses', 'Selesai'].map(function (f) {
            return '<button class="chip ' + (UI.kF === f ? 'on' : '') + '" type="button" data-f="' + f + '" aria-pressed="' + (UI.kF === f) + '">' + f + '</button>';
          }).join('');
          list.innerHTML = keluarRows(D);
        }
        chips.addEventListener('click', function (e) {
          var b = e.target.closest('[data-f]');
          if (b) { UI.kF = b.getAttribute('data-f'); paint(); }
        });
        document.getElementById('kXls').addEventListener('click', function () { PCM.sek.laporan.excel('keluar', D.keluar); });
        document.getElementById('kQ').addEventListener('input', function (e) { UI.kQ = e.target.value; list.innerHTML = keluarRows(D); });
        list.addEventListener('click', function (e) {
          var o = e.target.closest('[data-buka]');
          if (o) rincian('k', o.getAttribute('data-buka'));
        });
        paint();
      }


      /* ---------- arsip surat keluar: surat yang sudah dikirim masuk sendiri, tanpa langkah tambahan ---------- */
      var ARSIP_ST = [['Semua', null], ['Dalam pengiriman', ['dikirim']], ['Diterima tujuan', ['diterima']]];
      function tglIso(t) {
        var n = Number(t);
        if (!n) return '';
        var d = new Date(n);
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      }
      function arsipTersedia(D) {
        return D.keluar.filter(function (x) { return x.status === 'dikirim' || x.status === 'diterima'; });
      }
      function arsipRows(D) {
        var q = UI.aQ.trim().toLowerCase();
        var all = arsipTersedia(D);
        var list = all.filter(function (x) {
          var tg = x.tglSurat || x.t;
          if (UI.aTh !== 'Semua' && String(new Date(Number(tg)).getFullYear()) !== UI.aTh) return false;
          var st = ARSIP_ST.filter(function (a) { return a[0] === UI.aSt; })[0];
          if (st && st[1] && st[1].indexOf(x.status) < 0) return false;
          return !q || ((x.no || '') + ' ' + (x.perihal || '') + ' ' + (x.tujuan || '') + ' ' + tgl(tg) + ' ' + tglIso(tg)).toLowerCase().indexOf(q) >= 0;
        }).sort(function (a, b) { return Number(b.tglSurat || b.t || 0) - Number(a.tglSurat || a.t || 0); });
        var sum = '<div class="list-sum"><span>' + list.length + ' dari ' + all.length + ' surat terkirim' + (q ? ' · cocok dengan “' + esc(UI.aQ.trim()) + '”' : '') +
          '</span><span>' + (list.length > BATAS ? 'Menampilkan ' + BATAS + ' terbaru' : 'Tanggal surat terbaru di atas') + '</span></div>';
        if (!list.length) return sum + '<div class="empty">' + (all.length ? 'Tidak ada surat yang cocok.' : 'Belum ada surat yang terkirim. Surat masuk ke arsip ini otomatis begitu ditandai terkirim.') + '</div>';
        return sum + '<div class="row head"><span class="ag">Jenis</span><span>Nomor & tanggal surat</span><span>Perihal & tujuan</span><span>Status</span><span></span></div>' +
          list.slice(0, BATAS).map(function (x) {
            return '<div class="row click" data-buka="' + esc(x.id) + '"><span class="ag ic" title="Surat keluar">' + ic('send') + '</span>' +
              '<div class="meta"><span class="no">' + esc(x.no || '-') + '</span><span class="hint">' + esc(tgl(x.tglSurat || x.t)) + '</span></div>' +
              '<div class="per">' + esc(x.perihal || '(tanpa perihal)') + '<small>' + kat(x.kat, x.tujuan) + (x.metode ? ' · ' + esc(x.metode) : '') + '</small></div>' +
              '<div class="st">' + pill(KELUAR, KELUAR_PILL, x.status) + '</div>' +
              '<span class="act"><button class="btn xs" type="button" data-buka="' + esc(x.id) + '" aria-label="Buka rincian surat">Detail</button></span></div>';
          }).join('');
      }
      /* riwayat aktivitas semua surat keluar, hanya untuk Superadmin (fungsi database audit_surat) */
      function auditHtml(rows, lagi) {
        if (!rows.length) return '<div class="empty">Belum ada aktivitas tercatat.</div>';
        return rows.map(function (a) {
          return '<div class="task"><div class="tx"><b>' + esc(a.aksi || '') + '</b><small>' + esc(waktu(a.t)) + (a.oleh ? ' · ' + esc(a.oleh) : '') +
            '</small><small>' + (a.no ? '<span class="mono">' + esc(a.no) + '</span> · ' : '') + esc(a.perihal || '(tanpa perihal)') + '</small>' +
            (a.cat ? '<small>' + esc(a.cat) + '</small>' : '') + '</div>' +
            (a.hapus ? '' : '<button class="btn xs" type="button" data-buka="' + esc(a.id) + '" aria-label="Buka rincian surat">Detail</button>') + '</div>';
        }).join('') + (lagi ? '<div style="padding:12px 16px"><button class="btn sm" type="button" id="auLagi">Muat lebih lama</button></div>' : '');
      }
      function arsipSurat(D) {
        var tahun = {};
        arsipTersedia(D).forEach(function (x) { var y = new Date(Number(x.tglSurat || x.t)).getFullYear(); if (y) tahun[y] = 1; });
        var yrs = ['Semua'].concat(Object.keys(tahun).sort().reverse());
        var super_ = (ctx.p || {}).role === 'admin';
        el.innerHTML =
          '<div class="card"><div class="card-h"><h2>Arsip surat keluar</h2></div>' +
          '<div class="card-b" style="display:flex;flex-direction:column;gap:12px">' +
            '<p class="hint" style="margin:0">Surat yang sudah ditandai terkirim masuk ke arsip ini otomatis dan tersimpan permanen. Cari berdasarkan nomor, tanggal, perihal, atau tujuan.</p>' +
            '<div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="aQ" type="search" placeholder="Cari nomor, tanggal, perihal, atau tujuan" aria-label="Cari arsip surat keluar" value="' + esc(UI.aQ) + '"></div></div>' +
            '<div class="chips" role="group" aria-label="Saring status" id="aSt"></div>' +
            '<div class="chips scroller" role="group" aria-label="Saring tahun surat" id="aTh"></div>' +
          '</div><div class="rows" id="aList"></div></div>' +
          (super_ ? '<div class="card"><div class="card-h"><h2>Riwayat aktivitas surat</h2><span class="hint">Khusus Superadmin</span></div><div id="auBox"><div class="empty">Memuat…</div></div></div>' : '');
        var st = document.getElementById('aSt'), th = document.getElementById('aTh'), list = document.getElementById('aList');
        function paint() {
          st.innerHTML = ARSIP_ST.map(function (a) { return '<button class="chip ' + (UI.aSt === a[0] ? 'on' : '') + '" type="button" data-s="' + esc(a[0]) + '" aria-pressed="' + (UI.aSt === a[0]) + '">' + esc(a[0]) + '</button>'; }).join('');
          th.innerHTML = yrs.map(function (y) { return '<button class="chip ' + (UI.aTh === y ? 'on' : '') + '" type="button" data-y="' + y + '" aria-pressed="' + (UI.aTh === y) + '">' + (y === 'Semua' ? 'Semua tahun' : y) + '</button>'; }).join('');
          list.innerHTML = arsipRows(D);
        }
        st.addEventListener('click', function (e) { var b = e.target.closest('[data-s]'); if (b) { UI.aSt = b.getAttribute('data-s'); paint(); } });
        th.addEventListener('click', function (e) { var b = e.target.closest('[data-y]'); if (b) { UI.aTh = b.getAttribute('data-y'); paint(); } });
        document.getElementById('aQ').addEventListener('input', function (e) { UI.aQ = e.target.value; list.innerHTML = arsipRows(D); });
        list.addEventListener('click', function (e) { var o = e.target.closest('[data-buka]'); if (o) rincian('k', o.getAttribute('data-buka')); });
        paint();
        if (!super_) return;
        var box = document.getElementById('auBox'), semua = [], LIM = 100;
        function muatAudit(sebelum) {
          PCM.data.rpc('audit_surat', { p_limit: LIM, p_sebelum: sebelum || null }).then(function (r) {
            if (!box.isConnected) return;
            r = Array.isArray(r) ? r : [];
            semua = semua.concat(r);
            box.innerHTML = auditHtml(semua, r.length === LIM);
            var lg = document.getElementById('auLagi');
            if (lg) lg.addEventListener('click', function () { lg.disabled = true; muatAudit(semua[semua.length - 1].t); });
          }, function (e) { if (box.isConnected) box.innerHTML = '<div class="empty">Riwayat belum bisa dimuat: ' + esc((e && e.message) || 'periksa koneksi.') + '</div>'; });
        }
        box.addEventListener('click', function (e) { var o = e.target.closest('[data-buka]'); if (o) rincian('k', o.getAttribute('data-buka')); });
        muatAudit(null);
      }

      function draw(D) {
        if (id === 'masuk') masuk(D); else if (id === 'keluar') keluar(D); else if (id === 'arsipsurat') arsipSurat(D); else dashboard(D);
      }
      load();
    }
  };
})();
