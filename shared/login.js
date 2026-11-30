/* Halaman login satu peran. Peran dan tujuan setelah login dibaca dari <body data-role data-next>. */
(function () {
  'use strict';
  var PCM = window.PCM, d = document.body.dataset;
  var role = d.role, next = d.next || 'dashboard.html';
  var R = PCM.roles[role];
  var root = document.getElementById('app');
  if (!R || !root) return;

  var admin = role === 'admin';
  var eye = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var eyeOff = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.7A9.8 9.8 0 0 1 12 5.5c6.4 0 10 6.5 10 6.5a17 17 0 0 1-3.2 4M6.5 7.6A16.6 16.6 0 0 0 2 12s3.6 6.5 10 6.5c1.6 0 3-.4 4.2-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

  root.innerHTML =
    '<div class="login">' +
      '<div class="lg-form">' +
        '<header class="lg-head"><img src="../kop-logo.webp" alt=""><div><b>PCM Gombong</b><span>Sistem Informasi</span></div></header>' +
        '<main class="lg-main"><form class="lg-card" id="f" novalidate>' +
          '<p class="eyebrow">' + (admin ? 'Khusus pengelola' : 'Masuk sebagai') + '</p>' +
          '<h1>' + R.label + '</h1>' +
          '<p class="lead">Masukkan username atau email dan kata sandi akun ' + R.label + '.</p>' +
          '<div class="lg-err" id="err" role="alert" hidden></div>' +
          '<div class="field"><label for="u">Username atau email</label>' +
            '<input class="in" id="u" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></div>' +
          '<div class="field"><label for="p">Kata sandi</label>' +
            '<div class="pw"><input class="in" id="p" name="password" type="password" autocomplete="current-password" required>' +
            '<button type="button" id="t" aria-label="Tampilkan kata sandi">' + eye + '</button></div></div>' +
          '<button class="btn" type="submit" id="go">Masuk</button>' +
          (admin ? '' : '<a class="back" href="../">&larr; Pilih peran lain</a>') +
        '</form></main>' +
        '<footer class="lg-footer">&copy; Pimpinan Cabang Muhammadiyah Gombong</footer>' +
      '</div>' +
      '<aside class="lg-brand"><img src="../logo-pcm-gombong-putih.webp" alt="PCM Gombong">' +
        '<p class="lg-tag"><b>Pimpinan Cabang Muhammadiyah Gombong</b>Kabupaten Kebumen, Jawa Tengah</p></aside>' +
    '</div>';

  var f = document.getElementById('f'), u = document.getElementById('u'), p = document.getElementById('p');
  var err = document.getElementById('err'), go = document.getElementById('go'), t = document.getElementById('t');

  function show(msg) { err.textContent = msg; err.hidden = !msg; }

  t.addEventListener('click', function () {
    var on = p.type === 'password';
    p.type = on ? 'text' : 'password';
    t.innerHTML = on ? eyeOff : eye;
    t.setAttribute('aria-label', on ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
  });

  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!u.value.trim() || !p.value) { show('Isi username atau email dan kata sandi.'); (u.value.trim() ? p : u).focus(); return; }
    show('');
    go.disabled = true;
    go.textContent = 'Memeriksa…';
    PCM.auth.login(role, u.value, p.value).then(
      function () { location.replace(next); },
      function (ex) { show(ex.message || 'Login gagal. Coba lagi.'); go.disabled = false; go.textContent = 'Masuk'; p.select(); }
    );
  });

  /* sudah login dengan peran yang sama: langsung masuk */
  if (PCM.auth.hasSession()) {
    PCM.auth.profile().then(function (pr) {
      if (pr && pr.aktif && pr.role === role) location.replace(next);
    });
  }
  u.focus();
})();
