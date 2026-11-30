/* Panel Bendahara (hanya baca). Data keuangan dikunci PIN Bendahara yang sama dengan aplikasi Sekretariat:
   PIN diperiksa server (fungsi buka_bendahara), sesi berlaku 15 menit, dan tabel keuangan hanya terbaca
   selama sesi itu aktif. Tidak ada pembuatan atau perubahan data dari halaman ini. */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.panels = PCM.panels || {};

  var MS = 15 * 60e3;
  var COLS = 'id,tipe:data->>tipe,jenis:data->>jenis,t:data->>t,kat:data->>kat,sub:data->>sub,uraian:data->>uraian,' +
    'nominal:data->>nominal,batal:data->batal,status:data->>status,penerima:data->>penerima,keperluan:data->>keperluan,' +
    'kasbon:data->>kasbon,perihal:data->>perihal,dari:data->>dari';

  function rp(n) { return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID'); }
  function tgl(t) {
    var n = Number(t);
    if (!n) return '-';
    return new Date(n).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function nom(r) { return Number(r.nominal) || 0; }
  function terbaru(a, b) { return Number(b.t || 0) - Number(a.t || 0); }

  PCM.panels.bendahara = function (el, p, esc) {
    if (!el) return;
    var token = '', until = 0, tick = null;

    function stop() { if (tick) { clearInterval(tick); tick = null; } }

    function kunci(pesan) {
      stop();
      token = '';
      until = 0;
      el.className = 'empty panel';
      el.innerHTML =
        '<div><h2>Kunci Bendahara</h2>' +
        '<p class="muted">Data keuangan dikunci. Masukkan PIN Bendahara untuk membukanya selama 15 menit.</p></div>' +
        '<form class="pinform" id="bdF" novalidate>' +
          '<div class="lg-err" id="bdErr" role="alert"' + (pesan ? '' : ' hidden') + '>' + esc(pesan || '') + '</div>' +
          '<div class="field"><label for="bdPin">PIN Bendahara</label>' +
            '<input class="in" id="bdPin" name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8"></div>' +
          '<button class="btn" type="submit" id="bdGo">Buka</button>' +
        '</form>';
      var f = document.getElementById('bdF'), pin = document.getElementById('bdPin');
      var err = document.getElementById('bdErr'), go = document.getElementById('bdGo');
      function tampil(m) { err.textContent = m; err.hidden = !m; }
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = pin.value.trim();
        if (!/^\d{4,8}$/.test(v)) { tampil('PIN berupa 4 sampai 8 angka.'); pin.focus(); return; }
        tampil('');
        go.disabled = true;
        go.textContent = 'Memeriksa…';
        PCM.data.rpc('buka_bendahara', { p_pin: v }).then(function (r) {
          if (r && r.baru) { throw new Error('PIN Bendahara belum dibuat. Buat dulu di aplikasi Sekretariat.'); }
          if (!r || !r.ok || !r.token) { throw new Error('PIN salah.'); }
          token = r.token;
          until = Date.now() + MS - 5000;
          return muat();
        }).then(null, function (ex) {
          tampil(ex.message || 'Gagal membuka. Coba lagi.');
          go.disabled = false;
          go.textContent = 'Buka';
          pin.value = '';
          pin.focus();
        });
      });
      pin.focus();
    }

    function tutup(pesan) {
      var ada = token;
      kunci(pesan);
      if (ada) PCM.data.rpc('tutup_bendahara').then(function () {}, function () {});
    }

    function muat() {
      el.className = 'empty panel';
      el.innerHTML = '<p class="muted">Memuat data keuangan…</p>';
      return PCM.data.list('keuangan', COLS, 2000, { 'x-bendahara': token }).then(function (rows) {
        if (!token) return;
        isi(rows);
        stop();
        tick = setInterval(sisa, 1000);
      }, function (e) {
        throw new Error('Data keuangan belum bisa dimuat: ' + (e.message || 'periksa koneksi internet.'));
      });
    }

    function sisa() {
      var s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      if (s <= 0) { tutup('Terkunci otomatis setelah 15 menit. Masukkan PIN lagi.'); return; }
      var n = document.getElementById('bdSisa');
      if (n) n.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    }

    function isi(rows) {
      var kas = rows.filter(function (r) { return r.tipe === 'kas' && !r.batal; });
      var now = new Date(), y = now.getFullYear(), m = now.getMonth();
      function bulanIni(r) { var d = new Date(Number(r.t)); return d.getFullYear() === y && d.getMonth() === m; }
      function jumlah(list, j) {
        return list.filter(function (r) { return r.jenis === j; }).reduce(function (a, r) { return a + nom(r); }, 0);
      }
      var saldo = jumlah(kas, 'masuk') - jumlah(kas, 'keluar');
      var bln = kas.filter(bulanIni);

      var kasbon = rows.filter(function (r) { return r.tipe === 'kasbon' && r.status === 'berjalan'; }).map(function (k) {
        var pakai = kas.filter(function (r) { return r.kasbon === k.id; }).reduce(function (a, r) { return a + nom(r); }, 0);
        return { k: k, sisa: Math.max(0, nom(k) - pakai) };
      });
      var kbTotal = kasbon.reduce(function (a, x) { return a + x.sisa; }, 0);
      var dana = rows.filter(function (r) { return r.tipe === 'dana' && r.status === 'menunggu'; });

      function feed(judul, items, kosong) {
        return '<section class="sec"><h2>' + judul + '</h2>' +
          (items ? '<ul class="feed">' + items + '</ul>' : '<p class="muted">' + kosong + '</p>') + '</section>';
      }
      var trx = kas.slice().sort(terbaru).slice(0, 8).map(function (r) {
        var keluar = r.jenis === 'keluar';
        return '<li><div><b>' + esc(r.uraian || r.kat || '(tanpa uraian)') + '</b>' +
          '<small>' + esc([r.kat, r.sub].filter(Boolean).join(' · ') || '-') + ' · ' + esc(tgl(r.t)) + '</small></div>' +
          '<span class="tag' + (keluar ? ' out' : '') + '">' + (keluar ? '− ' : '+ ') + esc(rp(nom(r))) + '</span></li>';
      }).join('');
      var kb = kasbon.map(function (x) {
        return '<li><div><b>' + esc(x.k.keperluan || '(tanpa keperluan)') + '</b>' +
          '<small>' + esc(x.k.penerima || '-') + ' · ' + esc(tgl(x.k.t)) + '</small></div>' +
          '<span class="tag">sisa ' + esc(rp(x.sisa)) + '</span></li>';
      }).join('');
      var dn = dana.map(function (r) {
        return '<li><div><b>' + esc(r.perihal || '(tanpa perihal)') + '</b>' +
          '<small>' + esc(r.dari || '-') + ' · ' + esc(tgl(r.t)) + '</small></div>' +
          '<span class="tag">' + esc(rp(nom(r))) + '</span></li>';
      }).join('');

      el.className = 'empty panel';
      el.innerHTML =
        '<div class="lockbar"><span>Terbuka. Terkunci otomatis dalam <span id="bdSisa">15:00</span></span>' +
          '<button class="btn ghost" type="button" id="bdKunci">Kunci sekarang</button></div>' +
        '<div class="stats rp">' +
          '<div class="stat"><b class="nw">' + esc(rp(saldo)) + '</b><span>Saldo kas</span></div>' +
          '<div class="stat"><b class="nw">' + esc(rp(jumlah(bln, 'masuk'))) + '</b><span>Pemasukan bulan ini</span></div>' +
          '<div class="stat"><b class="nw">' + esc(rp(jumlah(bln, 'keluar'))) + '</b><span>Pengeluaran bulan ini</span></div>' +
          '<div class="stat"><b class="nw">' + esc(rp(kbTotal)) + '</b><span>Kas bon berjalan (' + kasbon.length + ')</span></div>' +
          '<div class="stat"><b>' + dana.length + '</b><span>Dana menunggu</span></div>' +
        '</div>' +
        feed('Transaksi kas terbaru', trx, 'Belum ada transaksi.') +
        feed('Kas bon berjalan', kb, 'Tidak ada kas bon berjalan.') +
        feed('Pengajuan dana menunggu', dn, 'Tidak ada pengajuan dana.') +
        '<p class="muted note">Data ini sama dengan yang dikelola Admin di menu Bendahara. Halaman ini hanya menampilkan, dan hanya terbaca selama PIN terbuka.</p>';
      document.getElementById('bdKunci').addEventListener('click', function () { tutup(''); });
      sisa();
    }

    kunci('');
  };
})();
