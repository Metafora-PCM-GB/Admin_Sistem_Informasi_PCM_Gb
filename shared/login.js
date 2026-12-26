/* Halaman login satu peran. Bentuknya sama dengan layar masuk aplikasi Admin (panel form + panel merek hijau).
   Peran dan tujuan setelah login dibaca dari <body data-role data-next>. Tidak pernah masuk otomatis: setiap kali dibuka harus login dulu.
   "Ingat perangkat ini" hanya mengisi username; kata sandi tetap diketik. */
(function () {
  'use strict';
  var PCM = window.PCM, U = PCM.ui, ic = U.ic, esc = U.esc, d = document.body.dataset;
  var role = d.role, next = d.next || 'dashboard.html';
  var R = PCM.roles[role];
  var root = document.getElementById('app');
  if (!R || !root) return;

  function draw() {
    var alt = 'PCM Gombong · Besar Membesarkan · CRM Award 2025 Best of the Best';
    root.innerHTML =
      '<div class="login" id="login">' +
        '<section class="lg-form" role="main">' +
          '<div class="lg-head"><img data-emblem="auto" alt="Logo Muhammadiyah"><div><b>Sistem Informasi</b><span>PCM Gombong</span></div></div>' +
          '<div class="lg-main"><form class="lg-card" id="f" novalidate>' +
            '<div><span class="pill p-done">' + esc(R.label) + '</span><h1>Masuk</h1></div>' +
            '<p class="lead">Masuk sebagai ' + esc(R.label) + '. Pakai username atau email dan kata sandi dari Admin.</p>' +
            '<div class="lg-err" id="err" role="alert" hidden></div>' +
            '<div class="field"><label for="u">Username atau email</label>' +
              '<input class="in" id="u" name="username" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="' + esc(R.contoh ? 'mis. ' + R.contoh : 'username') + '" required></div>' +
            '<div class="field"><label for="p">Kata sandi</label>' +
              '<div class="pw"><input class="in" id="p" name="password" type="password" autocomplete="new-password" placeholder="••••••••" required>' +
              '<button type="button" id="t" aria-label="Tampilkan kata sandi">' + ic('eye') + '</button></div></div>' +
            '<div class="field"><label class="chk"><input type="checkbox" id="rem">Ingat perangkat ini</label>' +
              '<span class="hint">Hanya username yang diingat di perangkat ini. Kata sandi tetap diisi setiap masuk.</span></div>' +
            '<div class="lg-row"><a class="linkbtn" href="../">&larr; Pilih peran lain</a></div>' +
            '<button class="btn pri big block" type="submit" id="go">Masuk ' + ic('arrow') + '</button>' +
          '</form></div>' +
          '<footer class="lg-footer"><span>&copy; ' + new Date().getFullYear() + ' Pimpinan Cabang Muhammadiyah Gombong</span>' +
            '<button class="lg-theme-btn" type="button" data-act="themeRow">' + U.themeLabel() + '</button></footer>' +
        '</section>' +
        '<aside class="lg-brand" aria-label="PCM Gombong">' +
          '<img class="lg-banner" src="' + U.LOGO.banner + '" alt="' + alt + '">' +
          '<p class="lg-tag"><b>Sistem Informasi PCM Gombong</b><span>Halaman ' + esc(R.label) + ' Pimpinan Cabang Muhammadiyah Gombong.</span></p>' +
        '</aside>' +
      '</div>';
    U.paintEmblems();

    var f = document.getElementById('f'), u = document.getElementById('u'), p = document.getElementById('p');
    var err = document.getElementById('err'), go = document.getElementById('go'), t = document.getElementById('t'), rem = document.getElementById('rem');
    var goHtml = go.innerHTML;
    var tersimpan = PCM.auth.akunIngat(role);
    if (tersimpan) { u.value = tersimpan; rem.checked = true; }

    function show(msg) {
      err.textContent = msg; err.hidden = !msg;
      [u, p].forEach(function (x) {
        if (msg) { x.setAttribute('aria-invalid', 'true'); x.setAttribute('aria-describedby', 'err'); }
        else { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); }
      });
    }

    t.addEventListener('click', function () {
      var on = p.type === 'password';
      p.type = on ? 'text' : 'password';
      t.innerHTML = ic(on ? 'eyeoff' : 'eye');
      t.setAttribute('aria-label', on ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    });

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!u.value.trim() || !p.value) { show('Isi username atau email dan kata sandi.'); (u.value.trim() ? p : u).focus(); return; }
      show('');
      go.disabled = true;
      go.textContent = 'Memeriksa…';
      PCM.auth.login(role, u.value, p.value).then(
        function () { PCM.auth.ingatAkun(role, rem.checked ? u.value : ''); location.replace(next); },
        function (ex) { show(ex.message || 'Login gagal. Coba lagi.'); go.disabled = false; go.innerHTML = goHtml; p.select(); }
      );
    });

    (u.value ? p : u).focus();
  }

  U.logos().then(draw);
})();
