/* Halaman Kas Bon untuk akun Sekretaris, Majelis, PRM, ORTOM, dan AUM (juga Superadmin yang membuka panel peran).
   Alurnya sama dengan menu Kas Bon di aplikasi Admin: ajukan uang muka, Bendahara menyetujui dan menyerahkan uang,
   lalu peminjam memfoto setiap nota yang dibayar dengan uang itu. Nota masuk ke rekap pengeluaran Bendahara dan memotong
   sisa kas bon. Semua lewat fungsi database kasbon_ajukan_role, kasbon_daftar_role, dan kasbon_nota_role, yang memeriksa
   role dan hanya menampilkan kas bon milik akun itu sendiri. Foto nota ke bucket scan, jalur berawalan huruf b. */
(function () {
  'use strict';
  var PCM = window.PCM;
  var ST = { diajukan: 'Menunggu persetujuan', berjalan: 'Berjalan', selesai: 'Selesai', ditolak: 'Ditolak' };
  var PILL = { diajukan: 'p-wait', berjalan: 'p-proc', selesai: 'p-done', ditolak: 'p-late' };
  var KAT = ['Sekretariat', 'Majelis', 'Hutang', 'Lain-lain'];

  /* kabar perubahan status: dibandingkan dengan keadaan saat terakhir membuka halaman ini (disimpan di browser, per akun) */
  var KABAR = { berjalan: 'disetujui, uangnya bisa diambil', ditolak: 'ditolak', selesai: 'ditutup Bendahara', diajukan: 'menunggu persetujuan' };
  function kunciLihat(p) { return 'pcm-kb-lihat-' + String((p && (p.id || p.email)) || ''); }
  function bacaLihat(p) {
    try { var j = JSON.parse(localStorage.getItem(kunciLihat(p)) || 'null'); return j && typeof j === 'object' ? j : null; } catch (e) { return null; }
  }
  function simpanLihat(p, daftar) {
    try { var o = {}; daftar.forEach(function (k) { o[k.id] = k.status; }); localStorage.setItem(kunciLihat(p), JSON.stringify(o)); } catch (e) {}
  }
  /* kas bon yang statusnya beda dari yang terakhir dilihat; belum pernah membuka halaman ini = tidak ada kabar */
  function berubah(p, daftar) {
    var l = bacaLihat(p);
    return l ? daftar.filter(function (k) { return l[k.id] !== k.status; }) : [];
  }
  function pantau(ctx) {
    if (pantau.jalan) return;
    pantau.jalan = true;
    function cek() {
      if (document.hidden || location.hash === '#kasbon') return;
      PCM.data.rpc('kasbon_daftar_role', {}).then(function (r) { ctx.lencana('kasbon', berubah(ctx.p, Array.isArray(r) ? r : []).length); }, function () {});
    }
    setTimeout(cek, 1500);
    setInterval(cek, 120000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) cek(); });
  }

  function view(el, ctx) {
    var K = PCM.kit, esc = ctx.esc, ic = ctx.ic, rp = K.rp, F = K.F;
    var mine = (view.n = (view.n || 0) + 1);
    var daftar = [];

    function pesan(e) { return (e && e.message) || 'Gagal. Coba lagi.'; }

    function kartu(k) {
      var pakai = Number(k.terpakai) || 0, nom = Number(k.nominal) || 0, sisa = nom - pakai;
      var pct = nom ? Math.min(100, Math.round(pakai / nom * 100)) : 0, st = k.status;
      var notas = Array.isArray(k.notaList) ? k.notaList : [];
      var badan = (st === 'diajukan' || st === 'ditolak')
        ? '<div>Diminta: <b>' + rp(nom) + '</b>' + (k.alasan ? '<div class="hint">Alasan ditolak: ' + esc(k.alasan) + '</div>' : '') +
          (st === 'diajukan' ? '<div class="hint">Menunggu Bendahara. Setelah disetujui dan uang diterima, Anda bisa memfoto nota.</div>' : '') + '</div>'
        : '<div class="kb-bar' + (sisa < 0 ? ' over' : '') + '"><i style="width:' + pct + '%"></i></div>' +
          '<div class="kb-nums"><div><span class="hint">Uang muka</span><b>' + rp(nom) + '</b></div><div><span class="hint">Terpakai (nota)</span><b>' + rp(pakai) + '</b></div>' +
          '<div><span class="hint">' + (sisa < 0 ? 'Kurang (ditalangi)' : 'Sisa') + '</span><b>' + rp(Math.abs(sisa)) + '</b></div></div>' +
          (notas.length ? '<div class="kb-notas">' + notas.map(function (x) {
            return '<div><span>' + esc(K.tgl(Number(x.t))) + ' · ' + esc(x.uraian || '') + '</span><b class="mono">' + rp(Number(x.nominal) || 0) + '</b></div>';
          }).join('') + '</div>' : '<span class="hint">Belum ada nota.</span>');
      var foot = st === 'berjalan'
        ? '<button class="btn sm lime" type="button" data-nota="' + esc(k.id) + '">' + ic('cam', 'i-s') + 'Foto nota</button>'
        : (st === 'selesai' && k.selesai ? '<span class="hint">Ditutup ' + esc(K.tgl(Number(k.selesai.t))) +
          (Number(k.selesai.sisa) > 0 ? ' · sisa ' + rp(Number(k.selesai.sisa)) + ' dikembalikan' : Number(k.selesai.sisa) < 0 ? ' · kurang ' + rp(-Number(k.selesai.sisa)) + ' ditalangi kas' : '') + '</span>' : '');
      return '<div class="kb-card"><div class="hd"><div style="min-width:0"><b>' + esc(k.keperluan || '-') + '</b><div class="hint">' + esc(k.penerima || '-') + ' · ' + esc(K.tgl(Number(k.t))) +
        '</div></div><span class="pill ' + (PILL[st] || 'p-wait') + '">' + esc(ST[st] || st || '-') + '</span></div>' + badan +
        (foot ? '<div class="toolbar">' + foot + '</div>' : '') + '</div>';
    }

    function gambar() {
      el.innerHTML =
        '<div class="card"><div class="card-h"><h2>Kas Bon</h2><button class="btn lime sm" type="button" id="kbAjukan">' + ic('plus', 'i-s') + 'Ajukan kas bon</button></div>' +
        '<div class="card-b stack"><p class="hint" style="margin:0">Butuh uang muka (mis. transport ke luar kota)? Ajukan di sini. Setelah Bendahara menyetujui dan menyerahkan uangnya, foto setiap nota yang dibayar dengan uang itu (bensin, tol, makan). ' +
        'Nota langsung masuk rekap pengeluaran Bendahara dan memotong sisa kas bon. Yang tampil hanya kas bon Anda sendiri.</p>' +
        '<div class="stack" id="kbList">' + (daftar.length ? daftar.map(kartu).join('') : '<p class="hint" style="margin:0">Belum ada kas bon. Tekan <b>Ajukan kas bon</b> untuk memulai.</p>') + '</div></div></div>';
      document.getElementById('kbAjukan').addEventListener('click', formAjukan);
      [].forEach.call(el.querySelectorAll('[data-nota]'), function (b) {
        b.addEventListener('click', function () {
          var k = daftar.filter(function (x) { return x.id === b.getAttribute('data-nota'); })[0];
          if (k) formNota(k);
        });
      });
    }

    function muat() {
      el.innerHTML = '<div class="card"><div class="empty">Memuat kas bon…</div></div>';
      return PCM.data.rpc('kasbon_daftar_role', {}).then(function (r) {
        if (mine !== view.n) return;
        daftar = Array.isArray(r) ? r : [];
        var kabar = berubah(ctx.p, daftar);
        simpanLihat(ctx.p, daftar);
        gambar();
        if (ctx.lencana) ctx.lencana('kasbon', 0);
        kabar.slice(0, 3).forEach(function (k) { K.toast('Kas bon ' + String(k.keperluan || '-').slice(0, 40) + ': ' + (KABAR[k.status] || k.status)); });
        if (kabar.length > 3) K.toast('Dan ' + (kabar.length - 3) + ' kas bon lain berubah statusnya.');
      }, function (e) {
        if (mine !== view.n) return;
        el.innerHTML = '<div class="card restricted">' + ic('alert') + '<h2>Kas bon belum bisa dimuat</h2><p class="hint">' + esc(pesan(e)) + '</p>' +
          '<button class="btn" type="button" id="kbUlang">Coba lagi</button></div>';
        document.getElementById('kbUlang').addEventListener('click', muat);
      });
    }

    function formAjukan() {
      var m = K.form('Ajukan kas bon',
        '<div class="fgrid">' +
          F('Nama penerima', K.inp('kbPen', ctx.p.nama || '', 'maxlength="120" placeholder="mis. Ahmad (Majelis Tabligh)"'), { f: 'kbPen', req: true }) +
          F('Uang yang diperlukan (Rp)', K.inp('kbNom', '', 'inputmode="numeric" autocomplete="off" placeholder="1.000.000"'), { f: 'kbNom', req: true }) +
          F('Keperluan', K.inp('kbKep', '', 'maxlength="300" placeholder="mis. Transport rapat koordinasi PWM di Semarang"'), { f: 'kbKep', req: true, full: true }) +
        '</div><p class="hint" style="margin:0">Pengajuan menunggu persetujuan Bendahara.</p>', 'Ajukan',
        function (mm) {
          var pen = K.v(mm.root, 'kbPen'), kep = K.v(mm.root, 'kbKep'), n = K.n(mm.root, 'kbNom');
          if (!pen) throw new Error('Isi nama penerima.');
          if (!n) throw new Error('Isi jumlah uang.');
          if (n > 1000000000) throw new Error('Jumlah kas bon paling banyak Rp 1.000.000.000.');
          if (!kep) throw new Error('Isi keperluan.');
          return PCM.data.rpc('kasbon_ajukan_role', { p_penerima: pen, p_keperluan: kep, p_nominal: n }).then(function () {
            K.toast('Kas bon diajukan. Menunggu persetujuan Bendahara.');
            muat();
          });
        });
      K.angka(m.$('#kbNom'));
    }

    function formNota(k) {
      var sisa = (Number(k.nominal) || 0) - (Number(k.terpakai) || 0);
      var m = K.form('Foto nota kas bon',
        '<div class="stack"><div class="su-note">' + ic('receipt') + '<span><b>' + esc(k.keperluan || '') + '</b> · ' + esc(k.penerima || '') + '<br>Sisa kas bon: <b>' + rp(sisa) + '</b></span></div>' +
        '<div class="fgrid">' +
          F('Tanggal nota', K.inp('knTgl', K.iso(), 'type="date"'), { f: 'knTgl', req: true }) +
          F('Nominal di nota (Rp)', K.inp('knNom', '', 'inputmode="numeric" autocomplete="off" placeholder="0"'), { f: 'knNom', req: true }) +
          F('Uraian', K.inp('knUr', '', 'maxlength="300" placeholder="mis. Bensin Gombong–Semarang"'), { f: 'knUr', req: true, full: true }) +
          F('Kategori', K.sel('knKat', KAT, 'Lain-lain'), { f: 'knKat', req: true }) +
          F('Foto nota (maks 6)', '<input class="in" id="knFoto" type="file" accept="image/png,image/jpeg" capture="environment" multiple>', { f: 'knFoto', req: true, full: true, hint: 'Foto dikecilkan otomatis. Hanya foto, bukan PDF.' }) +
        '</div></div>', 'Kirim nota',
        function (mm) {
          var tgl = K.v(mm.root, 'knTgl'), n = K.n(mm.root, 'knNom'), ur = K.v(mm.root, 'knUr'), kat = K.v(mm.root, 'knKat'), files = mm.$('#knFoto').files;
          if (!files.length) throw new Error('Foto notanya dulu.');
          if (files.length > 6) throw new Error('Foto nota maksimal 6.');
          if (!tgl) throw new Error('Isi tanggal nota.');
          if (!n) throw new Error('Isi nominal nota.');
          if (!ur) throw new Error('Isi uraian.');
          var dir = 'b' + K.uid(16), naik = [];
          return [].slice.call(files).reduce(function (p, f) {
            return p.then(function () {
              return K.kecil(f, 1800, 0.85).then(function (b) {
                if (b.type !== 'image/jpeg') throw new Error('Hanya foto yang bisa dikirim sebagai nota.');
                var path = dir + '/' + K.uid(16) + '.jpg';
                return PCM.data.upload('scan', path, b).then(function () { naik.push('sb:' + path); });
              });
            });
          }, Promise.resolve()).then(function () {
            return PCM.data.rpc('kasbon_nota_role', { p_kasbon: k.id, p_t: K.fromIso(tgl), p_kat: kat, p_sub: '', p_uraian: ur, p_nominal: n, p_nota: naik });
          }).then(function () {
            K.toast('Nota ' + rp(n) + ' terkirim ke Bendahara.');
            muat();
          }, function (e) {
            if (naik.length) PCM.data.removeFile('scan', naik.map(function (x) { return x.slice(3); }));
            throw e;
          });
        });
      K.angka(m.$('#knNom'));
    }

    muat();
  }

  PCM.kasbon = { view: view, pantau: pantau };
})();
