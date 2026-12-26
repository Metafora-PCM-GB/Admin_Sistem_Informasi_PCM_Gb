/* Kerangka dashboard satu peran, bentuknya sama dengan aplikasi Admin: sidebar hijau, bilah atas, area isi, menu bawah di HP.
   Hanya tampil untuk akun dengan peran yang sama; selain itu kembali ke halaman login.
   Isi tiap peran ada di modul panel (shared/<peran>.js): PCM.panels[peran] = { nav: [...], view: function (id, el, ctx) }.
   Modul boleh punya siap(p): dipanggil sekali sebelum menu digambar, untuk menambah menu yang hanya berlaku bagi akun tertentu.
   Item nav boleh punya tampil(): fungsi yang dibaca tiap menu digambar; bila menjawab salah item itu tidak tampil di menu samping (mis. Tambah Aset yang hanya muncul untuk unit Wakaf).
   Panel memanggil ctx.menu() setelah keadaannya berubah (mis. unit yang dipilih) supaya menu samping digambar ulang tanpa memuat ulang isi halaman.
   Menu bawah di HP maksimal 5 ikon: item nav yang diberi bar:true, atau 5 item pertama bila tidak ada yang diberi tanda.
   Sisanya, mode gelap, Ganti kata sandi, dan Keluar ada di menu samping yang dibuka tombol garis 3 di bilah atas (HP).
   Akun yang masuk dengan kata sandi sementara (sama dengan username) melihat pengingat di atas isi sampai kata sandinya diganti. */
(function () {
  'use strict';
  var PCM = window.PCM, U = PCM.ui, ic = U.ic, esc = U.esc, role = document.body.dataset.role;
  var R = PCM.roles[role], root = document.getElementById('app');
  if (!R || !root) return;

  var NAV_DEFAULT = [{ id: 'dashboard', t: 'Dashboard', s: 'Beranda', i: 'home' }];

  /* tampilan bawaan untuk peran yang modulnya belum ada */
  function kosong(el, ctx) {
    var p = ctx.p;
    el.innerHTML =
      '<div class="card restricted">' + ic('shield') +
        '<h2>Modul ' + esc(R.label) + ' belum diisi</h2>' +
        '<p class="hint">Halaman ini sudah terkunci khusus untuk akun ' + esc(R.label) + '. Modul untuk bidang ini ditambahkan di tahap berikutnya.</p>' +
        '<p class="acct">Akun: ' + esc(p.email || '-') + ' · Unit: ' + esc(p.unit ? (p.nama || 'terikat') : '-') + '</p>' +
      '</div>';
  }

  PCM.auth.requireRole(role, '../').then(function (p) {
    /* panel boleh menyiapkan menunya dulu (mis. memasang menu yang hanya untuk akun tertentu); gagal di sana tidak menahan halaman */
    var m0 = (PCM.panels && PCM.panels[role]) || {};
    if (!m0.siap) return p;
    return Promise.resolve().then(function () { return m0.siap(p); }).then(null, function () {}).then(function () { return p; });
  }).then(function (p) {
    var mod = (PCM.panels && PCM.panels[role]) || {};
    var nav = mod.nav || NAV_DEFAULT;
    var bar = nav.filter(function (m) { return m.bar; });
    if (!bar.length) bar = nav.slice(0, 5);
    bar = bar.slice(0, 5);
    var nama = p.nama || p.email || 'pengguna';
    var admin = p.role === 'admin';
    var PANEL = [['sekretaris', 'Sekretaris', 'mail'], ['bendahara', 'Bendahara', 'wallet'], ['majelis', 'Majelis', 'users'], ['prm', 'PRM', 'house'], ['ortom', 'ORTOM', 'flag'], ['aum', 'AUM', 'building']];
    var label = admin ? 'Admin · ' + R.label : R.label;
    var ini = U.initial(p.nama || p.email);
    var foto = PCM.profil ? PCM.profil.salinan(p) : '';

    /* kartu akun (menu samping) dan nama di bilah atas adalah tombol yang membuka dialog Profil akun */
    function idIsi() {
      return '<div class="av">' + (PCM.profil ? PCM.profil.isiAvatar(ini, foto) : esc(ini)) + '</div><div class="t"><b>' + esc(nama) + '</b><span>' + esc(label) + '</span></div>';
    }
    function idLabel() { return 'Profil akun ' + nama + ', ' + label + '. Ubah nama dan foto profil'; }
    function paintIdentitas() {
      [].forEach.call(document.querySelectorAll('[data-act="profil"]'), function (b) { b.innerHTML = idIsi(); b.setAttribute('aria-label', idLabel()); });
    }

    root.innerHTML =
      '<a class="skip" id="skip" href="#view">Lewati ke isi halaman</a>' +
      '<div class="app" id="shell">' +
        '<aside class="side" id="side" aria-label="Menu">' +
          '<a class="brand" href="#' + esc(nav[0].id) + '" title="Ke halaman utama"><div class="brand-mark"><img data-emblem="white" alt="Logo Muhammadiyah"></div>' +
            '<div class="brand-t"><b>Sistem Informasi</b><span>PCM Gombong</span></div></a>' +
          '<nav class="nav" id="nav" aria-label="Menu utama"></nav>' +
          '<div class="side-foot">' +
            '<button class="ucard" type="button" data-act="profil" title="Ubah nama dan foto profil" aria-label="' + esc(idLabel()) + '">' + idIsi() + '</button>' +
            '<button class="side-btn m-only" type="button" data-act="themeRow">' + U.themeLabel() + '</button>' +
            '<button class="side-btn" type="button" data-act="sandi" title="Ganti kata sandi">' + ic('key', 'i-s') + '<span class="lbl">Ganti kata sandi</span></button>' +
            '<button class="side-btn" type="button" data-act="logout" title="Keluar">' + ic('logout', 'i-s') + '<span class="lbl">Keluar</span></button>' +
          '</div>' +
        '</aside>' +
        '<div class="main">' +
          '<header class="top">' +
            '<button class="icon-btn menu-btn" type="button" data-act="menu" id="menuBtn" aria-label="Buka menu" aria-controls="side" aria-expanded="false">' + ic('menu') + '</button>' +
            '<a class="top-mark" href="#' + esc(nav[0].id) + '" aria-label="Ke halaman utama"><img data-emblem="auto" alt="Logo Muhammadiyah"></a>' +
            '<div class="top-ttl"><h1 id="pageTitle">' + esc(nav[0].t) + '</h1></div>' +
            '<button class="icon-btn" type="button" id="themeBtn" data-act="theme" aria-label="Ganti mode terang atau gelap"></button>' +
            '<button class="who" type="button" data-act="profil" title="Ubah nama dan foto profil" aria-label="' + esc(idLabel()) + '">' + idIsi() + '</button>' +
          '</header>' +
          (PCM.auth.sandiSementara() ? '<div class="sandi-note" id="sandiNote" role="status">' + ic('key', 'i-s') +
            '<span><b>Kata sandi akun ini masih sementara</b> (sama dengan username). Ganti sekarang supaya akun tidak mudah dimasuki orang lain.</span>' +
            '<button class="btn lime sm" type="button" data-act="sandi">Ganti sekarang</button>' +
            '<button class="btn ghost sm" type="button" data-act="sandiNanti">Nanti</button></div>' : '') +
          '<main class="view" id="view"></main>' +
        '</div>' +
        '<nav class="bnav" id="bnav" aria-label="Navigasi bawah" style="grid-template-columns:repeat(' + bar.length + ',minmax(0,1fr))"></nav>' +
        '<div class="scrim" id="scrim" hidden></div>' +
      '</div>';

    var navEl = document.getElementById('nav'), bnav = document.getElementById('bnav');
    var view = document.getElementById('view'), title = document.getElementById('pageTitle');
    /* tautan "Lewati ke isi halaman": alamat halaman memakai hash sebagai rute, jadi fokus dipindah lewat skrip, hash tidak diubah */
    document.getElementById('skip').addEventListener('click', function (e) {
      e.preventDefault();
      view.setAttribute('tabindex', '-1');
      view.focus({ preventScroll: false });
    });

    function current() {
      var id = (location.hash || '').replace(/^#/, '');
      for (var i = 0; i < nav.length; i++) if (nav[i].id === id) return nav[i];
      return nav[0];
    }

    /* lencana jumlah yang menunggu tindakan: panel mengisinya lewat ctx.lencana(id, jumlah); tampil di menu samping, menu bawah, dan judul tab */
    var badges = {};
    function lencana(n) { return n > 0 ? '<span class="count">' + (n > 99 ? '99+' : n) + '<span class="sr"> menunggu</span></span>' : ''; }
    function jumlahLencana() { var t = 0; for (var k in badges) t += badges[k] || 0; return t; }
    function judulTab(cur) {
      var n = jumlahLencana();
      document.title = (n > 0 ? '(' + n + ') ' : '') + cur.t + ' · ' + R.label + ' · PCM Gombong';
    }
    function setLencana(id, n) { n = Math.max(0, Number(n) || 0); if ((badges[id] || 0) === n) return; badges[id] = n; paintNav(current()); }
    function paintNav(cur) {
      navEl.innerHTML = '<div class="nav-label">Menu utama</div>' + nav.filter(function (m) { return !m.tampil || m.tampil(); }).map(function (m) {
        var on = m.id === cur.id;
        return '<a href="#' + m.id + '" class="' + (on ? 'on' : '') + '" title="' + esc(m.t) + '"' + (on ? ' aria-current="page"' : '') + '>' +
          ic(m.i) + '<span class="lbl">' + esc(m.t) + '</span>' + lencana(badges[m.id]) + '</a>';
      }).join('');
      /* akun Admin: pindah ke panel peran lain atau kembali ke aplikasi Admin, tanpa kunci */
      if (admin) {
        navEl.innerHTML += '<div class="nav-label">Panel peran</div><div class="nav-panel">' + PANEL.map(function (x) {
          var on = x[0] === role;
          return '<a href="../' + x[0] + '/dashboard.html" class="' + (on ? 'on' : '') + '" data-pindah title="' + esc(x[1]) + '">' + ic(x[2]) + '<span class="lbl">' + esc(x[1]) + '</span></a>';
        }).join('') + '<a href="../admin/" data-act="keAdmin" title="Kembali ke Admin">' + ic('shield') + '<span class="lbl">Kembali ke Admin</span></a></div>';
      }
      bnav.innerHTML = bar.map(function (m) {
        var on = m.id === cur.id;
        return '<a href="#' + m.id + '" class="' + (on ? 'on' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' +
          ic(m.i) + '<span class="lbl">' + esc(m.s || m.t) + '</span>' + lencana(badges[m.id]) + '</a>';
      }).join('');
      /* menu yang hanya ada di laci (tidak di menu bawah) punya lencana: tombol garis tiga diberi titik */
      var tersembunyi = nav.some(function (m) { return badges[m.id] > 0 && bar.indexOf(m) < 0; });
      if (menuBtn) menuBtn.classList.toggle('ada', tersembunyi);
      judulTab(cur);
    }

    var side = document.getElementById('side'), scrim = document.getElementById('scrim'), menuBtn = document.getElementById('menuBtn');
    function drawer(on) {
      side.classList.toggle('open', on);
      scrim.hidden = !on;
      menuBtn.setAttribute('aria-expanded', String(on));
      menuBtn.setAttribute('aria-label', on ? 'Tutup menu' : 'Buka menu');
      menuBtn.innerHTML = ic(on ? 'x' : 'menu');
    }

    function show() {
      var cur = current();
      drawer(false);
      paintNav(cur);
      title.textContent = cur.t;
      judulTab(cur);
      view.classList.toggle('dashc', cur.id === 'dashboard');
      view.scrollTop = 0;
      window.scrollTo(0, 0);
      var ctx = { p: p, esc: esc, ic: ic, ui: U, role: role, R: R, menu: function () { paintNav(current()); },
        lencana: setLencana };
      /* satu elemen isi dipakai semua menu: pendengar tingkat-elemen milik menu sebelumnya (mis. Jadwal Rapat) tidak boleh tertinggal
         dan menangkap klik di menu berikutnya */
      view.onclick = view.oninput = view.onchange = view.onsubmit = view.onkeydown = null;
      if (mod.view) mod.view(cur.id, view, ctx); else kosong(view, ctx);
    }

    /* ganti kata sandi sendiri: lama diperiksa dulu, baru minimal 8 karakter, tidak sama dengan username atau yang lama */
    function gantiSandi() {
      var K = PCM.kit;
      var lokal = String(p.email || '').split('@')[0].toLowerCase();
      var f = function (id, lab, auto) {
        return '<div class="field"><label for="' + id + '">' + lab + '</label><input class="in" id="' + id + '" type="password" autocomplete="' + auto + '" autocapitalize="none" spellcheck="false"></div>';
      };
      K.form('Ganti kata sandi',
        '<div class="stack">' + f('sdLama', 'Kata sandi sekarang', 'current-password') + f('sdBaru', 'Kata sandi baru', 'new-password') + f('sdUlang', 'Ulangi kata sandi baru', 'new-password') +
        '<label class="chk"><input type="checkbox" id="sdLihat">Tampilkan kata sandi</label>' +
        '<span class="hint">Minimal 8 karakter dan jangan sama dengan username. Sesudah diganti, pakai kata sandi baru saat masuk berikutnya.</span></div>',
        'Ganti kata sandi',
        function (m) {
          var lama = m.$('#sdLama').value, baru = m.$('#sdBaru').value, ulang = m.$('#sdUlang').value;
          if (!lama || !baru || !ulang) throw new Error('Isi ketiga kolom.');
          if (baru.length < 8) throw new Error('Kata sandi baru minimal 8 karakter.');
          if (lokal && baru.toLowerCase() === lokal) throw new Error('Kata sandi baru tidak boleh sama dengan username.');
          if (baru === lama) throw new Error('Kata sandi baru harus berbeda dari yang sekarang.');
          if (baru !== ulang) throw new Error('Pengulangan kata sandi baru tidak sama.');
          return PCM.auth.ubahSandi(lama, baru).then(function () {
            var n = document.getElementById('sandiNote'); if (n) n.remove();
            K.toast('Kata sandi sudah diganti. Pakai yang baru saat masuk berikutnya.');
          });
        });
      var lihat = document.getElementById('sdLihat');
      if (lihat) lihat.addEventListener('change', function () {
        ['sdLama', 'sdBaru', 'sdUlang'].forEach(function (id) { var i = document.getElementById(id); if (i) i.type = lihat.checked ? 'text' : 'password'; });
      });
    }

    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target : null;
      if (!t) return;
      if (t.closest('[data-act="sandi"]')) { drawer(false); gantiSandi(); return; }
      if (t.closest('[data-act="sandiNanti"]')) { var n = document.getElementById('sandiNote'); if (n) n.remove(); return; }
      if (t.closest('[data-act="profil"]')) {
        drawer(false);
        if (PCM.profil) PCM.profil.buka({
          p: p, label: label, foto: foto,
          simpan: function (h) { p.nama = h.nama; nama = h.nama; ini = U.initial(h.nama); foto = h.foto; paintIdentitas(); }
        });
        return;
      }
      if (t.closest('[data-act="menu"]')) { drawer(!side.classList.contains('open')); return; }
      if (t.id === 'scrim') { drawer(false); return; }
      if (t.closest('[data-act="keAdmin"]')) { e.preventDefault(); PCM.auth.keAdmin(); location.href = '../admin/'; return; }
      if (t.closest('#nav a')) { drawer(false); return; }
      /* logo dan nama di sidebar (dan logo kecil di bilah atas pada HP) = ke halaman utama (menu pertama); bila sudah di sana, muat ulang tampilannya */
      if (t.closest('.side .brand, .top .top-mark')) { e.preventDefault(); drawer(false); if (current() === nav[0] && location.hash === '#' + nav[0].id) show(); else location.hash = '#' + nav[0].id; return; }
      if (t.closest('[data-act="logout"]')) {
        /* panel boleh menutup sesinya dulu sebelum akun keluar; gagal di sana tidak boleh menahan Keluar */
        var dulu = mod.keluar ? Promise.resolve().then(function () { return mod.keluar(); }).then(null, function () {}) : Promise.resolve();
        if (PCM.profil) PCM.profil.lupa(p);
        dulu.then(function () { return PCM.auth.signOut(); }).then(function () { if (admin) PCM.auth.bersihAdmin(); location.replace('../'); });
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && side.classList.contains('open')) { drawer(false); menuBtn.focus(); }
    });
    window.addEventListener('resize', function () { if (window.innerWidth >= 700) drawer(false); });
    window.addEventListener('hashchange', show);

    U.applyTheme(U.lsGet('simrat-theme'));
    U.logos().then(function () { U.paintEmblems(); });
    if (PCM.profil) PCM.profil.muat(p).then(function (f) { if (f !== foto) { foto = f; paintIdentitas(); } });
    show();
    /* peminta kas bon (Sekretaris, Majelis, PRM, ORTOM, AUM): lencana pada menu Kas Bon bila ada kas bon yang statusnya berubah sejak terakhir dilihat */
    if (role !== 'bendahara' && PCM.kasbon && PCM.kasbon.pantau && nav.some(function (m) { return m.id === 'kasbon'; })) PCM.kasbon.pantau({ p: p, lencana: setLencana });
  });
})();
