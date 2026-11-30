/* Panel Sekretaris: membaca surat masuk dan surat keluar dari tabel bersama (sama dengan yang diisi lewat Admin).
   Tahap ini hanya menampilkan. Hak baca diatur RLS di database: akun peran lain tidak akan mendapat data.
   Tampilan memakai kelas aplikasi Admin (hero, kartu, baris daftar, chip). */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.panels = PCM.panels || {};

  var MASUK = { menunggu: 'Menunggu disposisi', didisposisi: 'Didisposisi', selesai: 'Selesai' };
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

  var cache = null;
  function muat(force) {
    if (cache && !force) return cache;
    cache = Promise.all([
      PCM.data.list('surat_masuk', 'id,no:data->>no,agenda:data->>agenda,perihal:data->>perihal,asal:data->>ent,kat:data->>kat,t:data->>t,status:data->>status', 1000),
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
      { id: 'arsip', t: 'Arsip Dokumen', s: 'Arsip', i: 'archive' }
    ],
    view: function (id, el, ctx) {
      var esc = ctx.esc, ic = ctx.ic;
      if (id === 'surat') { PCM.surat.view(el, ctx, { asal: 'Sekretaris PCM' }); return; }
      if (id === 'rapat') { PCM.sek.rapat(el, ctx); return; }
      if (id === 'notulensi') { PCM.sek.notulensi(el, ctx); return; }
      if (id === 'arsip') { PCM.sek.arsip(el, ctx); return; }
      var UI = { mQ: '', mKat: 'Semua', kQ: '', kF: 'Semua' };

      function pill(map, cls, s) { return '<span class="pill ' + (cls[s] || 'p-wait') + '">' + esc(map[s] || s || '-') + '</span>'; }
      function kat(k, teks) {
        return '<span class="kat" title="' + esc(k || '') + '"><i style="background:' + (KCOL[k] || 'var(--c7)') + '"></i>' + esc(teks || k || '-') + '</span>';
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
        var bulanIni = m.filter(function (r) { var d = new Date(Number(r.t)); return d.getFullYear() === y && d.getMonth() === mo; }).length;
        function hs(n, label, href, warn, icon) {
          return '<a href="' + href + '" class="' + (warn ? 'warn' : '') + '">' + ic(icon) +
            '<span style="display:flex;flex-direction:column;gap:3px"><b>' + n + '</b><span>' + esc(label) + '</span></span></a>';
        }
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
          '<section class="hero">' +
            '<div class="hero-top"><div class="hero-logo"><img src="' + ctx.ui.LOGO.banner + '" alt="PCM Gombong"></div><span class="hero-tag">Sekretaris</span></div>' +
            '<div class="hero-grid one"><div class="hero-num"><span class="eyebrow">Surat tercatat</span>' +
              '<span class="big">' + (m.length + k.length) + '</span>' +
              '<div class="hero-sub"><span><i style="background:var(--lime)"></i>' + m.length + ' masuk</span><span><i style="background:#fff"></i>' + k.length + ' keluar</span><span>' + bulanIni + ' masuk bulan ini</span></div>' +
            '</div></div>' +
            '<div class="hstats">' +
              hs(menunggu, 'Menunggu disposisi', '#masuk', menunggu > 0, 'forward') +
              hs(acc, 'Menunggu ACC', '#keluar', acc > 0, 'shield') +
              hs(proses, 'Surat keluar dalam proses', '#keluar', false, 'send') +
            '</div>' +
          '</section>' +
          '<div class="dash-low two">' +
            '<div class="card"><div class="card-h"><h2>Surat masuk terbaru</h2><a class="btn ghost sm" href="#masuk">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + terbaruM + '</div></div>' +
            '<div class="card"><div class="card-h"><h2>Surat keluar terbaru</h2><a class="btn ghost sm" href="#keluar">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + terbaruK + '</div></div>' +
          '</div>' +
          '<div class="card"><div class="card-h"><h2>Jadwal rapat terdekat</h2><a class="btn ghost sm" href="#rapat">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + rapatTerdekat(D.rapat || []) + '</div></div>' +
          '<p class="hint">Surat masuk dan surat keluar sama dengan yang dikelola Admin. Surat baru dari halaman ini menunggu ACC Superadmin.</p>';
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
            return '<div class="row"><span class="ag mono">' + esc(x.agenda || '-') + '</span>' +
              '<div class="meta"><span class="no">' + esc(x.no || '-') + '</span><span class="hint">Diterima ' + esc(tgl(x.t)) + '</span></div>' +
              '<div class="per">' + esc(x.perihal || '(tanpa perihal)') + '<small>' + kat(x.kat, x.asal) + '</small></div>' +
              '<div class="st">' + pill(MASUK, MASUK_PILL, x.status) + '</div><span class="act"></span></div>';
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
            return '<div class="row"><span class="ag ic' + (urg(x) ? ' urg' : '') + '" title="' + (urg(x) ? 'Mendesak' : 'Surat keluar') + '">' + ic(urg(x) ? 'bolt' : 'send') + '</span>' +
              '<div class="meta"><span class="no">' + esc(x.no || '(belum bernomor)') + '</span><span class="hint">' + esc(tgl(x.t)) + '</span></div>' +
              '<div class="per">' + esc(x.perihal || '(tanpa perihal)') + '<small>' + kat(x.kat, x.tujuan) + '</small></div>' +
              '<div class="st">' + (urg(x) ? '<span class="pill p-urg">MENDESAK</span>' : '') + pill(KELUAR, KELUAR_PILL, x.status) + '</div><span class="act"></span></div>';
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
        paint();
      }

      function draw(D) {
        if (id === 'masuk') masuk(D); else if (id === 'keluar') keluar(D); else dashboard(D);
      }
      load();
    }
  };
})();
