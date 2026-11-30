/* Kerangka dashboard satu peran, bentuknya sama dengan aplikasi Admin: sidebar hijau, bilah atas, area isi, menu bawah di HP.
   Hanya tampil untuk akun dengan peran yang sama; selain itu kembali ke halaman login.
   Isi tiap peran ada di modul panel (shared/<peran>.js): PCM.panels[peran] = { nav: [...], view: function (id, el, ctx) }. */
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
        '<p class="acct">Akun: ' + esc(p.email || '-') + ' · Unit: ' + esc(p.unit || '-') + '</p>' +
      '</div>';
  }

  PCM.auth.requireRole(role, '../').then(function (p) {
    var mod = (PCM.panels && PCM.panels[role]) || {};
    var nav = mod.nav || NAV_DEFAULT;
    var nama = p.nama || p.email || 'pengguna';
    var ini = U.initial(p.nama || p.email);

    root.innerHTML =
      '<div class="app" id="shell">' +
        '<aside class="side" id="side" aria-label="Menu">' +
          '<div class="brand"><div class="brand-mark"><img data-emblem="white" alt="Logo Muhammadiyah"></div>' +
            '<div class="brand-t"><b>Sistem Informasi</b><span>PCM Gombong</span></div></div>' +
          '<nav class="nav" id="nav"></nav>' +
          '<div class="side-foot">' +
            '<div class="ucard"><div class="av">' + esc(ini) + '</div><div class="t"><b>' + esc(nama) + '</b><span>' + esc(R.label) + '</span></div></div>' +
            '<button class="side-btn m-only" type="button" data-act="themeRow">' + U.themeLabel() + '</button>' +
            '<button class="side-btn" type="button" data-act="logout" title="Keluar">' + ic('logout', 'i-s') + '<span class="lbl">Keluar</span></button>' +
          '</div>' +
        '</aside>' +
        '<div class="main">' +
          '<header class="top">' +
            '<div class="top-mark"><img data-emblem="auto" alt="Logo Muhammadiyah"></div>' +
            '<div class="top-ttl"><h1 id="pageTitle">' + esc(nav[0].t) + '</h1></div>' +
            '<button class="icon-btn" type="button" data-act="theme" aria-label="Ganti mode terang atau gelap"></button>' +
            '<div class="who"><div class="av">' + esc(ini) + '</div><div class="t"><b>' + esc(nama) + '</b><span>' + esc(R.label) + '</span></div></div>' +
          '</header>' +
          '<main class="view" id="view"></main>' +
        '</div>' +
        '<nav class="bnav" id="bnav" aria-label="Navigasi bawah" style="grid-template-columns:repeat(' + (nav.length + 1) + ',minmax(0,1fr))"></nav>' +
      '</div>';

    var navEl = document.getElementById('nav'), bnav = document.getElementById('bnav');
    var view = document.getElementById('view'), title = document.getElementById('pageTitle');

    function current() {
      var id = (location.hash || '').replace(/^#/, '');
      for (var i = 0; i < nav.length; i++) if (nav[i].id === id) return nav[i];
      return nav[0];
    }

    function paintNav(cur) {
      navEl.innerHTML = '<div class="nav-label">Menu utama</div>' + nav.map(function (m) {
        var on = m.id === cur.id;
        return '<a href="#' + m.id + '" class="' + (on ? 'on' : '') + '" title="' + esc(m.t) + '"' + (on ? ' aria-current="page"' : '') + '>' +
          ic(m.i) + '<span class="lbl">' + esc(m.t) + '</span></a>';
      }).join('');
      bnav.innerHTML = nav.map(function (m) {
        var on = m.id === cur.id;
        return '<a href="#' + m.id + '" class="' + (on ? 'on' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' +
          ic(m.i) + '<span class="lbl">' + esc(m.s || m.t) + '</span></a>';
      }).join('') + '<button type="button" data-act="logout" aria-label="Keluar">' + ic('logout') + '<span class="lbl">Keluar</span></button>';
    }

    function show() {
      var cur = current();
      paintNav(cur);
      title.textContent = cur.t;
      document.title = cur.t + ' · ' + R.label + ' · PCM Gombong';
      view.scrollTop = 0;
      window.scrollTo(0, 0);
      var ctx = { p: p, esc: esc, ic: ic, ui: U, role: role, R: R };
      if (mod.view) mod.view(cur.id, view, ctx); else kosong(view, ctx);
    }

    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-act="logout"]');
      if (!b) return;
      PCM.auth.signOut().then(function () { location.replace('../'); });
    });
    window.addEventListener('hashchange', show);

    U.applyTheme(U.lsGet('simrat-theme'));
    U.logos().then(function () { U.paintEmblems(); });
    show();
  });
})();
