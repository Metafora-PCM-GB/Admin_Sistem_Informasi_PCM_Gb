/* Panel Bendahara (hanya baca). Data keuangan dikunci PIN Bendahara yang sama dengan aplikasi Admin:
   PIN diperiksa server (fungsi buka_bendahara), sesi berlaku 15 menit, dan tabel keuangan hanya terbaca
   selama sesi itu aktif. Tidak ada pembuatan atau perubahan data dari halaman ini.
   Tampilan mengikuti menu Bendahara di aplikasi Admin: ringkasan periode, rekap, lalu tab Buku kas, Kas bon, Permohonan dana. */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.panels = PCM.panels || {};

  var MS = 15 * 60e3;
  var COLS = 'id,tipe:data->>tipe,jenis:data->>jenis,t:data->>t,kat:data->>kat,sub:data->>sub,uraian:data->>uraian,' +
    'nominal:data->>nominal,batal:data->batal,status:data->>status,penerima:data->>penerima,keperluan:data->>keperluan,' +
    'kasbon:data->>kasbon,perihal:data->>perihal,dari:data->>dari,no:data->>no';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var KAT_MASUK = ['Infak AUM', 'SWO AUM', 'Infak Umum', 'Piutang'];
  var KAT_KELUAR = ['Sekretariat', 'Majelis', 'Hutang', 'Lain-lain'];
  var KB_ST = { diajukan: 'Menunggu persetujuan', berjalan: 'Berjalan', selesai: 'Selesai', ditolak: 'Ditolak' };
  var KB_PILL = { diajukan: 'p-wait', berjalan: 'p-proc', selesai: 'p-done', ditolak: 'p-late' };
  var DANA_ST = { menunggu: 'Menunggu', dicairkan: 'Sudah dicairkan', ditolak: 'Ditolak' };
  var DANA_PILL = { menunggu: 'p-wait', dicairkan: 'p-done', ditolak: 'p-late' };

  function rp(n) { return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID'); }
  function tgl(t) {
    var n = Number(t);
    if (!n) return '-';
    return new Date(n).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function nom(r) { return Number(r.nominal) || 0; }
  function inPer(t, y, m) { var d = new Date(Number(t)); return d.getFullYear() === y && (m === 'all' || d.getMonth() === m); }
  function perStart(y, m) { return new Date(y, m === 'all' ? 0 : m, 1).getTime(); }
  function perLabel(y, m) { return m === 'all' ? 'Tahun ' + y : BULAN[m] + ' ' + y; }
  function jumlah(list, j, k) {
    return list.filter(function (r) { return !r.batal && r.jenis === j && (!k || r.kat === k); }).reduce(function (a, r) { return a + nom(r); }, 0);
  }

  var S = { token: '', until: 0, tick: null, rows: null, tab: 'kas', y: new Date().getFullYear(), m: new Date().getMonth() };
  var host = null, ctx = null;

  function stop() { if (S.tick) { clearInterval(S.tick); S.tick = null; } }

  function kunci(pesan) {
    var esc = ctx.esc, ic = ctx.ic;
    stop();
    S.token = ''; S.until = 0; S.rows = null;
    host.innerHTML =
      '<div class="card lock-card">' + ic('wallet') + '<h2>Menu Bendahara terkunci</h2>' +
        '<p class="hint" style="margin:0">Data keuangan dikunci. Masukkan PIN Bendahara untuk membukanya selama 15 menit.</p>' +
        '<form id="bdF" novalidate>' +
          '<div class="lg-err" id="bdErr" role="alert"' + (pesan ? '' : ' hidden') + '>' + esc(pesan || '') + '</div>' +
          '<div class="field"><label for="bdPin">PIN Bendahara (4–8 angka)</label>' +
            '<input class="in pin" id="bdPin" name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="••••••"></div>' +
          '<button class="btn lime" type="submit" id="bdGo">' + ic('key') + 'Buka</button>' +
        '</form></div>';
    var f = document.getElementById('bdF'), pin = document.getElementById('bdPin');
    var err = document.getElementById('bdErr'), go = document.getElementById('bdGo');
    var goHtml = go.innerHTML;
    function tampil(m) { err.textContent = m; err.hidden = !m; }
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = pin.value.trim();
      if (!/^\d{4,8}$/.test(v)) { tampil('PIN berupa 4 sampai 8 angka.'); pin.focus(); return; }
      tampil('');
      go.disabled = true;
      go.textContent = 'Memeriksa…';
      PCM.data.rpc('buka_bendahara', { p_pin: v }).then(function (r) {
        if (r && r.baru) { throw new Error('PIN Bendahara belum dibuat. Buat dulu di aplikasi Admin.'); }
        if (!r || !r.ok || !r.token) { throw new Error('PIN salah.'); }
        S.token = r.token;
        S.until = Date.now() + MS - 5000;
        return muat();
      }).then(null, function (ex) {
        var pesanGagal = ex.message || 'Gagal membuka. Coba lagi.';
        /* PIN benar tetapi data gagal dimuat: layar sudah diganti, jadi gambar ulang kunci dan tutup sesi di server */
        if (S.token) { tutup(pesanGagal); return; }
        S.until = 0;
        tampil(pesanGagal);
        go.disabled = false;
        go.innerHTML = goHtml;
        pin.value = '';
        pin.focus();
      });
    });
    pin.focus();
  }

  function tutup(pesan) {
    var ada = S.token;
    kunci(pesan);
    if (ada) PCM.data.rpc('tutup_bendahara').then(function () {}, function () {});
  }

  function muat() {
    host.innerHTML = '<div class="card"><div class="empty">Memuat data keuangan…</div></div>';
    return PCM.data.list('keuangan', COLS, 2000, { 'x-bendahara': S.token }).then(function (rows) {
      if (!S.token) return;
      S.rows = rows;
      isi();
      stop();
      S.tick = setInterval(sisa, 1000);
    }, function (e) {
      throw new Error('Data keuangan belum bisa dimuat: ' + (e.message || 'periksa koneksi internet.'));
    });
  }

  function sisa() {
    var s = Math.max(0, Math.ceil((S.until - Date.now()) / 1000));
    if (s <= 0) { tutup('Terkunci otomatis setelah 15 menit. Masukkan PIN lagi.'); return; }
    var n = document.getElementById('bdSisa');
    if (n) n.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  function isi() {
    var esc = ctx.esc, ic = ctx.ic, rows = S.rows, y = S.y, m = S.m;
    var kas = rows.filter(function (r) { return r.tipe === 'kas'; });
    var list = kas.filter(function (r) { return inPer(r.t, y, m); }).sort(function (a, b) { return Number(a.t) - Number(b.t); });
    var t0 = perStart(y, m);
    var awal = kas.filter(function (r) { return !r.batal && Number(r.t) < t0; })
      .reduce(function (a, r) { return a + (r.jenis === 'masuk' ? nom(r) : -nom(r)); }, 0);
    var tm = jumlah(list, 'masuk'), tk = jumlah(list, 'keluar');

    function pakai(id) { return kas.filter(function (r) { return !r.batal && r.kasbon === id; }).reduce(function (a, r) { return a + nom(r); }, 0); }
    var kasbon = rows.filter(function (r) { return r.tipe === 'kasbon'; }).sort(function (a, b) { return Number(b.t) - Number(a.t); });
    var kbOut = kasbon.filter(function (k) { return k.status === 'berjalan'; })
      .reduce(function (a, k) { return a + Math.max(0, nom(k) - pakai(k.id)); }, 0);
    var nKb = kasbon.filter(function (k) { return k.status === 'diajukan'; }).length;
    var dana = rows.filter(function (r) { return r.tipe === 'dana'; }).sort(function (a, b) { return Number(b.t) - Number(a.t); });
    var nDana = dana.filter(function (r) { return r.status === 'menunggu'; }).length;

    function rek(j, kats) {
      return '<div><h3>' + (j === 'masuk' ? 'Pemasukan' : 'Pengeluaran') + '</h3><dl>' +
        kats.map(function (k) { return '<dt>' + esc(k) + '</dt><dd>' + rp(jumlah(list, j, k)) + '</dd>'; }).join('') +
        '<dt class="tot">Total</dt><dd class="tot">' + rp(jumlah(list, j)) + '</dd></dl></div>';
    }

    var tabs = [['kas', 'Buku kas'], ['kasbon', 'Kas bon' + (nKb ? ' (' + nKb + ')' : '')], ['dana', 'Permohonan dana' + (nDana ? ' (' + nDana + ')' : '')]];
    var body;
    if (S.tab === 'kasbon') body = tabKasbon(kasbon, pakai);
    else if (S.tab === 'dana') body = tabDana(dana);
    else body = tabKas(list, awal);

    var tahun = [y - 2, y - 1, y, y + 1];
    host.innerHTML =
      '<div class="card"><div class="card-h lap-h"><h2>Bendahara · ' + esc(perLabel(y, m)) + '</h2>' +
        '<div class="lap-ctl"><select class="in" id="bdBln" style="width:auto;border-radius:999px" aria-label="Bulan">' +
          '<option value="all"' + (m === 'all' ? ' selected' : '') + '>Setahun</option>' +
          BULAN.map(function (b, i) { return '<option value="' + i + '"' + (m === i ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select>' +
        '<select class="in" id="bdThn" style="width:auto;border-radius:999px" aria-label="Tahun">' +
          tahun.map(function (v) { return '<option' + (v === y ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></div>' +
        '<div class="lap-ctl"><span class="hint">Terkunci otomatis dalam <b class="cd" id="bdSisa">15:00</b></span>' +
          '<button class="btn sm ghost" type="button" id="bdKunci" title="Kunci menu Bendahara sekarang">' + ic('lock', 'i-s') + 'Kunci</button></div></div>' +
      '<div class="card-b stack">' +
        '<div class="keu-kpi">' +
          '<div><span>Saldo awal</span><b>' + rp(awal) + '</b></div>' +
          '<div class="km"><span>Pemasukan</span><b>' + rp(tm) + '</b></div>' +
          '<div class="kk"><span>Pengeluaran</span><b>' + rp(tk) + '</b></div>' +
          '<div><span>Saldo akhir</span><b>' + rp(awal + tm - tk) + '</b></div>' +
          '<div class="kb"><span>Kas bon berjalan</span><b>' + rp(kbOut) + '</b></div>' +
        '</div>' +
        (kbOut ? '<p class="hint" style="margin:0">Uang di tangan Bendahara = saldo akhir − sisa kas bon yang masih dipegang peminjam = <b>' + rp(awal + tm - tk - kbOut) + '</b>.</p>' : '') +
        '<div class="keu-rek">' + rek('masuk', KAT_MASUK) + rek('keluar', KAT_KELUAR) + '</div>' +
        '<p class="hint" style="margin:0">Data ini sama dengan yang dikelola Admin di menu Bendahara. Halaman ini hanya menampilkan, dan hanya terbaca selama PIN terbuka.</p>' +
      '</div></div>' +
      '<div class="card"><div class="card-h"><div class="keu-tabs">' +
        tabs.map(function (t) { return '<button class="chip ' + (S.tab === t[0] ? 'on' : '') + '" type="button" data-t="' + t[0] + '">' + esc(t[1]) + '</button>'; }).join('') +
      '</div></div>' + body + '</div>';

    document.getElementById('bdKunci').addEventListener('click', function () { tutup(''); });
    document.getElementById('bdBln').addEventListener('change', function (e) { S.m = e.target.value === 'all' ? 'all' : Number(e.target.value); isi(); });
    document.getElementById('bdThn').addEventListener('change', function (e) { S.y = Number(e.target.value); isi(); });
    [].forEach.call(host.querySelectorAll('.keu-tabs [data-t]'), function (b) {
      b.addEventListener('click', function () { S.tab = b.getAttribute('data-t'); isi(); });
    });
    sisa();
  }

  function tabKas(list, awal) {
    var esc = ctx.esc, sal = awal;
    var trs = list.map(function (x) {
      if (!x.batal) sal += x.jenis === 'masuk' ? nom(x) : -nom(x);
      var alasan = x.batal && x.batal.alasan ? x.batal.alasan : '';
      return '<tr class="' + (x.batal ? 'batal' : '') + '"><td>' + esc(tgl(x.t)) + '</td>' +
        '<td>' + esc(x.kat || '-') + (x.sub ? '<div class="hint">' + esc(x.sub) + '</div>' : '') + '</td>' +
        '<td>' + esc(x.uraian || '') + (x.batal ? '<div class="hint">Dibatalkan' + (alasan ? ': ' + esc(alasan) : '') + '</div>' : '') + '</td>' +
        '<td class="num">' + (x.jenis === 'masuk' ? rp(nom(x)) : '') + '</td>' +
        '<td class="num">' + (x.jenis === 'keluar' ? rp(nom(x)) : '') + '</td>' +
        '<td class="num">' + (x.batal ? '' : rp(sal)) + '</td></tr>';
    }).join('');
    return '<div class="tbl-wrap"><table class="tbl keu"><colgroup><col style="width:110px"><col style="width:190px"><col><col style="width:140px"><col style="width:140px"><col style="width:150px"></colgroup>' +
      '<thead><tr><th>Tanggal</th><th>Kategori</th><th>Uraian</th><th class="num">Masuk</th><th class="num">Keluar</th><th class="num">Saldo</th></tr></thead><tbody>' +
      '<tr><td></td><td></td><td><b>Saldo awal</b></td><td></td><td></td><td class="num"><b>' + rp(awal) + '</b></td></tr>' +
      (trs || '<tr><td colspan="6" class="empty">Belum ada transaksi di periode ini.</td></tr>') + '</tbody></table></div>';
  }

  function tabKasbon(kasbon, pakai) {
    var esc = ctx.esc;
    if (!kasbon.length) return '<div class="empty">Belum ada kas bon.</div>';
    return '<div class="tbl-wrap"><table class="tbl lst"><thead><tr><th>Peminjam</th><th>Keperluan</th><th>Tanggal</th><th class="num">Nominal</th><th class="num">Terpakai</th><th class="num">Sisa</th><th>Status</th></tr></thead><tbody>' +
      kasbon.map(function (k) {
        var t = pakai(k.id), sisa = Math.max(0, nom(k) - t), aktif = k.status === 'berjalan';
        return '<tr><td>' + esc(k.penerima || '-') + '</td><td>' + esc(k.keperluan || '-') + '</td><td>' + esc(tgl(k.t)) + '</td>' +
          '<td class="num">' + rp(nom(k)) + '</td><td class="num">' + (aktif || k.status === 'selesai' ? rp(t) : '') + '</td><td class="num">' + (aktif ? '<b>' + rp(sisa) + '</b>' : '') + '</td>' +
          '<td><span class="pill ' + (KB_PILL[k.status] || 'p-wait') + '">' + esc(KB_ST[k.status] || k.status || '-') + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function tabDana(dana) {
    var esc = ctx.esc;
    if (!dana.length) return '<div class="empty">Belum ada permohonan dana.</div>';
    return dana.map(function (r) {
      return '<div class="task"><span class="tg"><span class="pill ' + (DANA_PILL[r.status] || 'p-wait') + '">' + esc(DANA_ST[r.status] || r.status || '-') + '</span></span>' +
        '<div class="tx"><b>' + esc(r.perihal || '(tanpa perihal)') + '</b><small>' + esc(r.dari || '-') + ' · ' + esc(tgl(r.t)) + (r.no ? ' · ' + esc(r.no) : '') + '</small></div>' +
        '<span class="mono"><b>' + rp(nom(r)) + '</b></span></div>';
    }).join('');
  }

  PCM.panels.bendahara = {
    nav: [{ id: 'bendahara', t: 'Bendahara', s: 'Bendahara', i: 'wallet' }],
    view: function (id, el, c) {
      host = el; ctx = c;
      /* sesi PIN yang masih berlaku dipakai lagi, mis. saat berpindah halaman di dalam peran ini */
      if (S.token && S.rows && Date.now() < S.until) { isi(); } else { kunci(''); }
    }
  };
})();
