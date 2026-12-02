/* Panel Sekretaris: membaca surat masuk dan surat keluar dari tabel bersama (sama dengan yang diisi lewat Admin).
   Tahap ini hanya menampilkan. Hak baca diatur RLS di database: akun peran lain tidak akan mendapat data.
   Tampilan memakai kelas aplikasi Admin (hero, kartu, baris daftar, chip). */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.panels = PCM.panels || {};
  PCM.sek = PCM.sek || {};

  var MASUK ={ menunggu: 'Menunggu disposisi', didisposisi: 'Didisposisi', selesai: 'Selesai' };
  var MASUK_PILL = { menunggu: 'p-wait', didisposisi: 'p-proc', selesai: 'p-done' };
  var KELUAR = {
    menunggu_acc: 'Menunggu ACC', ditolak: 'Ditolak', dikirim_staf: 'Menunggu cetak', dicetak: 'Dicetak & TTD',
    discan: 'Discan · siap kirim', dikirim: 'Dalam pengiriman', diterima: 'Diterima tujuan'
  };
  var KELUAR_PILL = { menunggu_acc: 'p-wait', ditolak: 'p-late', dikirim_staf: 'p-proc', dicetak: 'p-proc', discan: 'p-proc', dikirim: 'p-proc', diterima: 'p-done' };
  var PROSES = ['dikirim_staf', 'dicetak', 'discan', 'dikirim'];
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

  /* Batas macet sama dengan aplikasi Admin: belum didisposisi 24 jam, disposisi belum disampaikan 24 jam, belum di-ACC 24 jam,
     belum ada bukti terima 2 hari (surat mendesak 3 jam). Mengembalikan alasan, atau teks kosong bila tidak macet. */
  var JAM = 36e5, HARI = 24 * JAM;
  function macet(x, masuk) {
    var n = Date.now(), t = Number(x.t);
    if (!t) return '';
    if (masuk) {
      if (x.status === 'menunggu' && n - t > HARI) return 'Belum didisposisi lebih dari 24 jam';
      var d = Number(x.dispoT);
      if (x.status === 'didisposisi' && d && n - d > HARI) return 'Disposisi belum disampaikan lebih dari 24 jam';
      return '';
    }
    if (x.status === 'ditolak') return '';
    if (x.status === 'menunggu_acc') return n - t > HARI ? 'Belum di-ACC Superadmin lebih dari 24 jam' : '';
    if (x.status !== 'diterima' && n - t > (urg(x) ? 3 * JAM : 2 * HARI)) return urg(x) ? 'Surat mendesak belum diterima lebih dari 3 jam' : 'Belum ada bukti terima lebih dari 2 hari';
    return '';
  }
  function tandaMacet(x, masuk) {
    var a = macet(x, masuk);
    return a ? '<span class="pill p-late" title="' + a.replace(/"/g, '&quot;') + '">Macet</span>' : '';
  }

  /* Daftar surat disimpan sebentar supaya pindah menu tidak mengunduh ulang, tetapi tidak boleh basi:
     habis 15 detik, atau segera dibuang lewat PCM.sek.segar() setelah surat baru dikirim dari menu Buat Surat. */
  var cache = null, cacheT = 0, TTL = 15000;
  PCM.sek.segar = function () { cache = null; };
  function muat(force) {
    if (cache && !force && Date.now() - cacheT < TTL) return cache;
    cacheT = Date.now();
    cache = Promise.all([
      PCM.data.list('surat_masuk', 'id,no:data->>no,agenda:data->>agenda,perihal:data->>perihal,asal:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,dana:data->>danaDiajukan,dispoT:data->dispo->>t', 1000),
      PCM.data.list('surat_keluar', 'id,no:data->>no,perihal:data->>perihal,tujuan:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,mendesak:data->>mendesak', 1000),
      PCM.data.select('rapat', 'select=id,judul,tanggal,jam,tempat&status=eq.terjadwal&order=tanggal.asc&limit=5').then(null, function () { return []; })
    ]).then(function (x) {
      return { masuk: x[0].sort(baru), keluar: x[1].sort(baru), rapat: x[2] };
    });
    cache.then(null, function () { cache = null; });
    return cache;
  }

  PCM.panels.sekretaris = {
    /* menu bawah di HP: 5 pertama; Notulensi dan Arsip hanya di menu garis 3 */
    nav: [
      { id: 'dashboard', t: 'Dashboard', s: 'Beranda', i: 'home', bar: true },
      { id: 'surat', t: 'Buat Surat', s: 'Buat', i: 'doc', bar: true },
      { id: 'masuk', t: 'Surat Masuk', s: 'Masuk', i: 'inbox', bar: true },
      { id: 'keluar', t: 'Surat Keluar', s: 'Keluar', i: 'send', bar: true },
      { id: 'rapat', t: 'Jadwal Rapat', s: 'Rapat', i: 'cal', bar: true },
      { id: 'notulensi', t: 'Notulensi Rapat', s: 'Notulensi', i: 'pen' },
      { id: 'arsip', t: 'Arsip Dokumen', s: 'Arsip', i: 'archive' },
      { id: 'kasbon', t: 'Kas Bon', s: 'Kas bon', i: 'receipt' }
    ],
    view: function (id, el, ctx) {
      var esc = ctx.esc, ic = ctx.ic;
      if (id === 'surat') { PCM.surat.view(el, ctx, { asal: 'Sekretaris PCM' }); return; }
      if (id === 'rapat') { PCM.sek.rapat(el, ctx); return; }
      if (id === 'notulensi') { PCM.sek.notulensi(el, ctx); return; }
      if (id === 'arsip') { PCM.sek.arsip(el, ctx); return; }
      if (id === 'kasbon') { PCM.kasbon.view(el, ctx); return; }
      var UI = { mQ: '', mKat: 'Semua', kQ: '', kF: 'Semua' };

      function pill(map, cls, s) { return '<span class="pill ' + (cls[s] || 'p-wait') + '">' + esc(map[s] || s || '-') + '</span>'; }
      function kat(k, teks) {
        return '<span class="kat" title="' + esc(k || '') + '"><i style="background:' + (KCOL[k] || 'var(--c7)') + '"></i>' + esc(teks || k || '-') + '</span>';
      }
      /* rincian satu surat (hanya baca): isi diambil saat dibuka supaya daftar tetap ringan */
      function waktu(t) {
        var n = Number(t);
        return n ? new Date(n).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
      }
      /* jalur foto scan di bucket scan (tersimpan sebagai "sb:jalur"); data lama berbentuk lain diabaikan */
      function fotoScan(x) {
        var a = Array.isArray(x.pages) && x.pages.length ? x.pages : (x.scan ? [x.scan] : []);
        return a.filter(function (s) { return typeof s === 'string' && s.indexOf('sb:') === 0; }).map(function (s) { return s.slice(3); });
      }
      /* surat keluar yang sudah bernomor dan lolos ACC bisa dilihat di kertas surat dan dicetak; surat yang berasal dari scan memakai berkas scan, bukan kertas ini */
      function bisaLihat(x) {
        return !!(PCM.kertas && x.no && x.status !== 'menunggu_acc' && x.status !== 'ditolak' && x.sumber !== 'scan');
      }
      /* hapus surat: Superadmin boleh semua; Sekretaris hanya surat keluar buatannya sendiri yang belum diterbitkan. Database memeriksa ulang. */
      function bisaHapus(x, m) {
        var pr = ctx.p || {};
        if (pr.role === 'admin') return true;
        return !m && !x.no && (x.status === 'menunggu_acc' || x.status === 'ditolak') && !!x.oleh && x.oleh === pr.id;
      }
      function rincian(jenis, id) {
        var m = jenis === 'm';
        var cols = m
          ? 'id,no:data->>no,agenda:data->>agenda,perihal:data->>perihal,asal:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,ring:data->>ring,isi:data->>isi,kepada:data->>kepada,lamp:data->>lamp,dispo:data->dispo,log:data->log,scan:data->>scan,pages:data->scanPages'
          : 'id,no:data->>no,perihal:data->>perihal,tujuan:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,tpl:data->>tpl,isi:data->>isi,pembuat:data->>pembuat,catatan:data->>catStaf,lamp:data->>lamp,mendesak:data->>mendesak,hijri:data->>hijri,log:data->log,ent:data->>ent,di:data->>di,tglSurat:data->>tglSurat,ttd:data->>ttd,unsur:data->>unsur,penerbit:data->>penerbit,sumber:data->>sumber,oleh:data->>oleh_uid';
        var md = PCM.kit.modal(m ? 'Rincian surat masuk' : 'Rincian surat keluar', '<div id="rcBody"><div class="empty">Memuat…</div></div>',
          '<button class="btn" type="button" data-close>Tutup</button>', false);
        function baris(l, v) {
          return v ? '<div><div class="hint">' + esc(l) + '</div><div style="overflow-wrap:anywhere;white-space:pre-wrap">' + esc(v) + '</div></div>' : '';
        }
        PCM.data.select(m ? 'surat_masuk' : 'surat_keluar', 'select=' + encodeURIComponent(cols) + '&id=eq.' + encodeURIComponent(id)).then(function (rows) {
          var box = md.$('#rcBody'), x = rows && rows[0];
          if (!box) return;
          if (!x) { box.innerHTML = '<div class="empty">Surat tidak ditemukan.</div>'; return; }
          var dsp = '';
          if (m && x.dispo && Array.isArray(x.dispo.tujuan)) {
            dsp = x.dispo.tujuan.map(function (t) { return (t.n || '-') + (t.done ? ' (sudah disampaikan)' : ' (belum disampaikan)'); }).join('\n') +
              (Array.isArray(x.dispo.ins) && x.dispo.ins.length ? '\nInstruksi: ' + x.dispo.ins.join(', ') : '') + (x.dispo.cat ? '\nCatatan: ' + x.dispo.cat : '');
          }
          var log = Array.isArray(x.log) ? x.log.slice().sort(function (a, b) { return Number(a.t) - Number(b.t); }) : [];
          box.innerHTML = '<div class="stack">' +
            '<div class="hint">' + (m ? 'Agenda ' + esc(x.agenda || '-') + ' · ' : '') + kat(x.kat, m ? x.asal : x.tujuan) + '</div>' +
            '<div><b>' + esc(x.perihal || '(tanpa perihal)') + '</b></div>' +
            '<div>' + (urg(x) ? '<span class="pill p-urg">MENDESAK</span> ' : '') + pill(m ? MASUK : KELUAR, m ? MASUK_PILL : KELUAR_PILL, x.status) + '</div>' +
            (macet(Object.assign({}, x, { dispoT: x.dispo && x.dispo.t }), m) ? '<div class="hint"><b>Macet:</b> ' + esc(macet(Object.assign({}, x, { dispoT: x.dispo && x.dispo.t }), m)) + '</div>' : '') +
            baris('Nomor surat', x.no || (m ? '' : '(belum bernomor)')) +
            baris(m ? 'Diterima' : 'Tanggal', tgl(x.t)) +
            baris(m ? 'Pengirim' : 'Tujuan', m ? x.asal : x.tujuan) +
            baris('Jenis surat', x.tpl) + baris('Dibuat oleh', x.pembuat) + baris('Tanggal Hijriah', x.hijri) +
            baris('Lampiran', Number(x.lamp) ? x.lamp + ' lembar' : '') +
            baris('Ringkasan', x.ring) + baris('Ditujukan kepada', x.kepada) + baris('Disposisi', dsp) +
            baris('Catatan staf', x.catatan) + baris('Isi surat', x.isi) +
            (!m && bisaLihat(x) ? '<div><button class="btn sm lime" type="button" id="rcLihat">' + ic('doc', 'i-s') + 'Lihat surat · Cetak</button></div>' : '') +
            (bisaHapus(x, m) ? '<div><button class="btn sm ghost" type="button" id="rcHapus">' + ic('x', 'i-s') + 'Hapus surat</button></div>' : '') +
            (m && fotoScan(x).length ? '<div><button class="btn sm" type="button" id="rcScan">' + ic('cam', 'i-s') + 'Lihat scan (' + fotoScan(x).length + ' halaman)</button></div>' : '') +
            (log.length ? '<div><div class="hint">Riwayat</div>' + log.map(function (l) {
              return '<div style="margin-top:6px"><span class="hint">' + esc(waktu(l.t)) + '</span><br><b>' + esc(l.aksi || '') + '</b>' + (l.cat ? '<br><span class="hint">' + esc(l.cat) + '</span>' : '') + '</div>';
            }).join('') + '</div>' : '') +
            '</div>';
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
            '<span class="pill ' + b[1] + '">' + b[0] + '</span></div>';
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
            pill(MASUK, MASUK_PILL, r.status) + '</div>';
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
        var kartuPerhatian = '<div class="card" id="perhatian"><div class="card-h"><h2>Perlu perhatian</h2><span class="hint" title="Disposisi 24 jam · ACC 24 jam · bukti terima 2 hari · mendesak 3 jam">batas 24 jam · 2 hari · 3 jam</span></div><div>' +
          (perhatian.length ? perhatian.slice(0, 6).map(function (p) {
            return '<div class="task"><div class="tx"><b>' + esc(p.r.perihal || '(tanpa perihal)') + '</b><small>' + (p.j === 'm' ? 'Surat masuk' : 'Surat keluar') + ' · ' + esc(p.a) + '</small></div>' +
              '<button class="btn xs" type="button" data-j="' + p.j + '" data-buka="' + esc(p.r.id) + '" aria-label="Buka rincian surat">Detail</button></div>';
          }).join('') + (perhatian.length > 6 ? '<div class="hint" style="padding:8px 16px">Dan ' + (perhatian.length - 6) + ' surat lain. Buka Surat Masuk atau Surat Keluar untuk melihat semuanya.</div>' : '')
            : '<div class="empty">Tidak ada surat yang macet.</div>') + '</div></div>';
        el.innerHTML =
          PCM.kit.hero({
            tag: 'Sekretaris', eyebrow: 'Surat tercatat · 6 bulan terakhir', big: sm + sk,
            sub: [['var(--lime)', sm + ' masuk'], ['#fff', sk + ' keluar'], [null, bulanIni + ' masuk bulan ini']],
            aksi: '<a class="btn lime" href="#surat">' + ic('plus') + 'Buat Surat Keluar</a>',
            grafik: { judul: 'Arus surat', sub: 'per bulan', legend: [['var(--lime)', 'Masuk'], ['#fff', 'Keluar']], labels: pm.labels, a: pm.v, b: pk.v, min: 5, badge: pm.v[pm.v.length - 1] + ' bulan ini' },
            stat: [
              [menunggu, 'Menunggu disposisi', '#masuk', menunggu > 0, 'forward'],
              [acc, 'Menunggu ACC', '#keluar', acc > 0, 'shield'],
              [proses, 'Surat keluar dalam proses', '#keluar', false, 'send']
            ]
          }) +
          kartuPerhatian +
          '<div class="dash-low two">' +
            '<div class="card"><div class="card-h"><h2>Surat masuk terbaru</h2><a class="btn ghost sm" href="#masuk">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + terbaruM + '</div></div>' +
            '<div class="card"><div class="card-h"><h2>Surat keluar terbaru</h2><a class="btn ghost sm" href="#keluar">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + terbaruK + '</div></div>' +
          '</div>' +
          '<div class="card"><div class="card-h"><h2>Jadwal rapat terdekat</h2><a class="btn ghost sm" href="#rapat">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + rapatTerdekat(D.rapat || []) + '</div></div>' +
          '<p class="hint">Surat masuk dan surat keluar sama dengan yang dikelola Admin. Surat baru dari halaman ini menunggu ACC Superadmin.</p>';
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
         Superadmin mendapat pemberitahuan untuk disposisi. Foto scan opsional, naik ke bucket scan berawalan huruf m. */
      var norm = function (s) { return String(s || '').replace(/\s+/g, '').toUpperCase(); };
      function catat(D, selesai) {
        var K = PCM.kit, F = K.F, dupOk = '';
        K.form('Catat surat masuk',
          '<div class="fgrid">' +
            F('Nomor surat', K.inp('cmNo', '', 'maxlength="120" autocomplete="off" placeholder="mis. 041/EDR/II.0/E/2026"'), { f: 'cmNo', req: true }) +
            F('Tanggal surat', K.inp('cmTgl', K.iso(), 'type="date"'), { f: 'cmTgl', req: true }) +
            F('Pengirim', K.inp('cmEnt', '', 'maxlength="300" autocomplete="off" placeholder="mis. PWM Jawa Tengah"'), { f: 'cmEnt', req: true, full: true }) +
            F('Kelompok pengirim', K.sel('cmKat', KATS, 'Umum'), { f: 'cmKat', req: true }) +
            F('Lampiran (lembar)', K.inp('cmLamp', '0', 'type="number" min="0" max="999" inputmode="numeric"'), { f: 'cmLamp' }) +
            F('Perihal', K.inp('cmPer', '', 'maxlength="300" autocomplete="off" placeholder="mis. Edaran Gerakan Jamaah dan Dakwah Jamaah"'), { f: 'cmPer', req: true, full: true }) +
            F('Ditujukan kepada', K.inp('cmKpd', 'PCM Gombong', 'maxlength="200"'), { f: 'cmKpd', full: true }) +
            F('Ringkasan isi (opsional)', K.ta('cmRing', '', 3, 'maxlength="1000" placeholder="Satu atau dua kalimat tentang isi surat"'), { f: 'cmRing', full: true }) +
            F('Foto scan (opsional, maks 3)', '<input class="in" id="cmFoto" type="file" accept="image/*" capture="environment" multiple>', { f: 'cmFoto', full: true, hint: 'Foto dikecilkan otomatis. Hanya foto, bukan PDF.' }) +
          '</div><p class="hint" style="margin:0">Nomor agenda diberikan otomatis. Superadmin langsung mendapat pemberitahuan untuk disposisi.</p>', 'Catat surat',
          function (mm) {
            var no = K.v(mm.root, 'cmNo'), ent = K.v(mm.root, 'cmEnt'), per = K.v(mm.root, 'cmPer'), files = mm.$('#cmFoto').files;
            if (!no) throw new Error('Isi nomor surat.');
            if (!ent) throw new Error('Isi pengirim surat.');
            if (!per) throw new Error('Isi perihal surat.');
            if (files.length > 3) throw new Error('Foto scan maksimal 3.');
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
                lamp: String(Math.max(0, Math.min(999, Number(K.v(mm.root, 'cmLamp')) || 0))), tglSurat: String(tglMs), scan: naik, dupOk: dupOk === norm(no) ? 'true' : ''
              } });
            }).then(function (r) {
              K.toast('Surat masuk dicatat, agenda ' + ((r && r.agenda) || '') + '. Superadmin diberi tahu.');
              PCM.sek.segar();
              selesai();
            }, function (e) {
              if (naik.length) PCM.data.removeFile('scan', naik.map(function (x) { return x.slice(3); }));
              var pesan = (e && e.message) || 'Gagal mencatat surat.';
              if (/^DUPLIKAT: /.test(pesan)) { dupOk = norm(no); pesan = pesan.replace(/^DUPLIKAT: /, '') + ' Tekan Catat surat sekali lagi bila memang surat lain.'; }
              throw new Error(pesan);
            });
          });
      }

      /* ---------- surat masuk ---------- */
      function masukRows(D) {
        var q = UI.mQ.trim().toLowerCase();
        var list = D.masuk.filter(function (x) {
          return (UI.mKat === 'Semua' || x.kat === UI.mKat) && (!q || ((x.no || '') + ' ' + (x.perihal || '') + ' ' + (x.asal || '')).toLowerCase().indexOf(q) >= 0);
        });
        var sum = '<div class="list-sum"><span>' + list.length + ' dari ' + D.masuk.length + ' surat' + (UI.mKat !== 'Semua' ? ' · ' + esc(UI.mKat) : '') +
          (q ? ' · cocok dengan “' + esc(UI.mQ.trim()) + '”' : '') + '</span><span>' + (list.length > BATAS ? 'Menampilkan ' + BATAS + ' terbaru' : 'Terbaru di atas') + '</span></div>';
        if (!list.length) return sum + '<div class="empty">Tidak ada surat masuk yang cocok.</div>';
        return sum + '<div class="row head"><span class="ag">Agenda</span><span>Nomor & tanggal</span><span>Perihal & pengirim</span><span>Status</span><span></span></div>' +
          list.slice(0, BATAS).map(function (x) {
            return '<div class="row click" data-buka="' + esc(x.id) + '"><span class="ag mono">' + esc(x.agenda || '-') + '</span>' +
              '<div class="meta"><span class="no">' + esc(x.no || '-') + '</span><span class="hint">Diterima ' + esc(tgl(x.t)) + '</span></div>' +
              '<div class="per">' + esc(x.perihal || '(tanpa perihal)') + '<small>' + kat(x.kat, x.asal) + '</small></div>' +
              '<div class="st">' + pill(MASUK, MASUK_PILL, x.status) + tandaMacet(x, true) + '</div><span class="act" style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">' +
              '<button class="btn xs" type="button" data-buka="' + esc(x.id) + '" aria-label="Buka rincian surat">Detail</button>' +
              (x.dana === 'true' ? '<span class="pill p-done" title="Sudah diteruskan ke Bendahara sebagai permohonan dana">Diteruskan</span>' :
                '<button class="btn xs ghost" type="button" data-dana="' + esc(x.id) + '" aria-label="Teruskan ke Bendahara sebagai permohonan dana" title="Teruskan ke Bendahara sebagai permohonan dana">' + ic('wallet', 'i-s') + 'Dana</button>') + '</span></div>';
          }).join('');
      }
      function masuk(D) {
        el.innerHTML =
          '<div class="card"><div class="card-h"><h2>Arsip surat masuk</h2><button class="btn lime sm" type="button" id="mCatat">' + ic('plus', 'i-s') + 'Catat surat masuk</button></div>' +
          '<div class="card-b" style="display:flex;flex-direction:column;gap:12px">' +
            '<div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="mQ" type="search" placeholder="Cari nomor, perihal, atau pengirim" aria-label="Cari surat masuk"></div></div>' +
            '<div class="chips scroller" role="group" aria-label="Kelompok pengirim" id="mChips"></div>' +
          '</div><div class="rows" id="mList"></div></div>';
        var chips = document.getElementById('mChips'), list = document.getElementById('mList');
        function paint() {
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
        document.getElementById('mQ').addEventListener('input', function (e) { UI.mQ = e.target.value; list.innerHTML = masukRows(D); });
        document.getElementById('mCatat').addEventListener('click', function () {
          catat(D, function () { muat(true); load(); });
        });
        list.addEventListener('click', function (e) {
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
        if (f === 'Mendesak') return urg(x);
        if (f === 'Selesai') return x.status === 'diterima';
        if (f === 'Menunggu ACC') return x.status === 'menunggu_acc' || x.status === 'ditolak';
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
              '<div class="st">' + (urg(x) ? '<span class="pill p-urg">MENDESAK</span>' : '') + pill(KELUAR, KELUAR_PILL, x.status) + tandaMacet(x, false) + '</div>' +
              '<span class="act"><button class="btn xs" type="button" data-buka="' + esc(x.id) + '" aria-label="Buka rincian surat">Detail</button></span></div>';
          }).join('');
      }
      function keluar(D) {
        el.innerHTML =
          '<div class="card"><div class="card-h"><h2>Surat keluar</h2></div>' +
          '<div class="card-b" style="display:flex;flex-direction:column;gap:12px">' +
            '<div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="kQ" type="search" placeholder="Cari nomor, perihal, atau tujuan" aria-label="Cari surat keluar"></div></div>' +
            '<div class="chips" role="group" aria-label="Saring tahap" id="kChips"></div>' +
          '</div><div class="rows" id="kList"></div></div>';
        var chips = document.getElementById('kChips'), list = document.getElementById('kList');
        function paint() {
          chips.innerHTML = ['Semua', 'Menunggu ACC', 'Dalam proses', 'Mendesak', 'Selesai'].map(function (f) {
            return '<button class="chip ' + (UI.kF === f ? 'on' : '') + '" type="button" data-f="' + f + '" aria-pressed="' + (UI.kF === f) + '">' + f + '</button>';
          }).join('');
          list.innerHTML = keluarRows(D);
        }
        chips.addEventListener('click', function (e) {
          var b = e.target.closest('[data-f]');
          if (b) { UI.kF = b.getAttribute('data-f'); paint(); }
        });
        document.getElementById('kQ').addEventListener('input', function (e) { UI.kQ = e.target.value; list.innerHTML = keluarRows(D); });
        list.addEventListener('click', function (e) {
          var o = e.target.closest('[data-buka]');
          if (o) rincian('k', o.getAttribute('data-buka'));
        });
        paint();
      }

      function draw(D) {
        if (id === 'masuk') masuk(D); else if (id === 'keluar') keluar(D); else dashboard(D);
      }
      load();
    }
  };
})();
