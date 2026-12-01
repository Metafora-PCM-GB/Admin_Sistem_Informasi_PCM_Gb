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

  /* Daftar surat disimpan sebentar supaya pindah menu tidak mengunduh ulang, tetapi tidak boleh basi:
     habis 15 detik, atau segera dibuang lewat PCM.sek.segar() setelah surat baru dikirim dari menu Buat Surat. */
  var cache = null, cacheT = 0, TTL = 15000;
  PCM.sek.segar = function () { cache = null; };
  function muat(force) {
    if (cache && !force && Date.now() - cacheT < TTL) return cache;
    cacheT = Date.now();
    cache = Promise.all([
      PCM.data.list('surat_masuk', 'id,no:data->>no,agenda:data->>agenda,perihal:data->>perihal,asal:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,dana:data->>danaDiajukan', 1000),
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
      function rincian(jenis, id) {
        var m = jenis === 'm';
        var cols = m
          ? 'id,no:data->>no,agenda:data->>agenda,perihal:data->>perihal,asal:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,ring:data->>ring,isi:data->>isi,kepada:data->>kepada,lamp:data->>lamp,dispo:data->dispo,log:data->log'
          : 'id,no:data->>no,perihal:data->>perihal,tujuan:data->>ent,kat:data->>kat,t:data->>t,status:data->>status,tpl:data->>tpl,isi:data->>isi,pembuat:data->>pembuat,catatan:data->>catStaf,lamp:data->>lamp,mendesak:data->>mendesak,hijri:data->>hijri,log:data->log';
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
            baris('Nomor surat', x.no || (m ? '' : '(belum bernomor)')) +
            baris(m ? 'Diterima' : 'Tanggal', tgl(x.t)) +
            baris(m ? 'Pengirim' : 'Tujuan', m ? x.asal : x.tujuan) +
            baris('Jenis surat', x.tpl) + baris('Dibuat oleh', x.pembuat) + baris('Tanggal Hijriah', x.hijri) +
            baris('Lampiran', Number(x.lamp) ? x.lamp + ' lembar' : '') +
            baris('Ringkasan', x.ring) + baris('Ditujukan kepada', x.kepada) + baris('Disposisi', dsp) +
            baris('Catatan staf', x.catatan) + baris('Isi surat', x.isi) +
            (log.length ? '<div><div class="hint">Riwayat</div>' + log.map(function (l) {
              return '<div style="margin-top:6px"><span class="hint">' + esc(waktu(l.t)) + '</span><br><b>' + esc(l.aksi || '') + '</b>' + (l.cat ? '<br><span class="hint">' + esc(l.cat) + '</span>' : '') + '</div>';
            }).join('') + '</div>' : '') +
            '</div>';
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
          '<div class="dash-low two">' +
            '<div class="card"><div class="card-h"><h2>Surat masuk terbaru</h2><a class="btn ghost sm" href="#masuk">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + terbaruM + '</div></div>' +
            '<div class="card"><div class="card-h"><h2>Surat keluar terbaru</h2><a class="btn ghost sm" href="#keluar">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + terbaruK + '</div></div>' +
          '</div>' +
          '<div class="card"><div class="card-h"><h2>Jadwal rapat terdekat</h2><a class="btn ghost sm" href="#rapat">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + rapatTerdekat(D.rapat || []) + '</div></div>' +
          '<p class="hint">Surat masuk dan surat keluar sama dengan yang dikelola Admin. Surat baru dari halaman ini menunggu ACC Superadmin.</p>';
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
              '<div class="st">' + pill(MASUK, MASUK_PILL, x.status) + '</div><span class="act" style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">' +
              '<button class="btn xs" type="button" data-buka="' + esc(x.id) + '" aria-label="Buka rincian surat">Detail</button>' +
              (x.dana === 'true' ? '<span class="pill p-done" title="Sudah diteruskan ke Bendahara sebagai permohonan dana">Diteruskan</span>' :
                '<button class="btn xs ghost" type="button" data-dana="' + esc(x.id) + '" aria-label="Teruskan ke Bendahara sebagai permohonan dana" title="Teruskan ke Bendahara sebagai permohonan dana">' + ic('wallet', 'i-s') + 'Dana</button>') + '</span></div>';
          }).join('');
      }
      function masuk(D) {
        el.innerHTML =
          '<div class="card"><div class="card-h"><h2>Arsip surat masuk</h2></div>' +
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
              '<div class="st">' + (urg(x) ? '<span class="pill p-urg">MENDESAK</span>' : '') + pill(KELUAR, KELUAR_PILL, x.status) + '</div>' +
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
