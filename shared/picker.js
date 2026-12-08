/* Halaman awal: satu dropdown peran. Peran dipilih dari daftar, lalu form login muncul di halaman yang sama.
   Peran terakhir yang berhasil login diingat di perangkat (kunci pcm-role). Halaman ini tidak pernah masuk otomatis:
   setiap kali dibuka harus login dulu, walau tab ini sudah punya sesi. "Ingat perangkat ini" hanya mengisi username
   (per peran) di form; kata sandi tetap diketik setiap kali. */
(function () {
  'use strict';
  var PCM = window.PCM, U = PCM.ui, ic = U.ic, esc = U.esc;
  var mount = document.getElementById('pickMount');
  if (!mount) return;

  var KEY = 'pcm-role';
  var ROLES = [
    { k: 'sekretaris', l: 'Sekretaris', d: 'Surat masuk, surat keluar, dan arsip', i: 'mail' },
    { k: 'bendahara', l: 'Bendahara', d: 'Keuangan dan pembukuan', i: 'wallet' },
    { k: 'majelis', l: 'Majelis', d: 'Majelis dan lembaga Pimpinan Cabang', i: 'users' },
    { k: 'prm', l: 'PRM', d: 'Pimpinan Ranting Muhammadiyah', i: 'house' },
    { k: 'ortom', l: 'ORTOM', d: 'Organisasi otonom Muhammadiyah', i: 'flag' },
    { k: 'aum', l: 'AUM', d: 'Amal usaha Muhammadiyah', i: 'building' }
  ];
  function find(k) { for (var i = 0; i < ROLES.length; i++) if (ROLES[i].k === k) return ROLES[i]; return null; }

  var cur = null;

  function inner(r) {
    return '<span class="pk-ic">' + ic(r.i) + '</span><span class="pk-t"><b>' + esc(r.l) + '</b><small>' + esc(r.d) + '</small></span>';
  }

  function draw() {
    mount.innerHTML =
      '<div class="field"><label id="ddLbl">Peran</label>' +
        '<div class="dd" id="dd">' +
          '<button type="button" class="dd-btn" id="ddBtn" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="ddLbl ddBtn"></button>' +
          '<div class="dd-list" id="ddList" role="listbox" aria-labelledby="ddLbl"><div class="dd-clip"><div class="dd-box">' +
            ROLES.map(function (r, n) {
              return '<button type="button" class="pk-item" role="option" style="--i:' + n + '" data-k="' + r.k + '" aria-selected="false">' + inner(r) + '</button>';
            }).join('') +
          '</div></div></div>' +
        '</div></div>' +
      '<form class="pk-form" id="f" novalidate hidden>' +
        '<div class="lg-err" id="err" role="alert" hidden></div>' +
        '<div class="field"><label for="u">Username atau email</label>' +
          '<input class="in" id="u" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="username" required></div>' +
        '<div class="field"><label for="p">Kata sandi</label>' +
          '<div class="pw"><input class="in" id="p" name="password" type="password" autocomplete="current-password" placeholder="••••••••" required>' +
          '<button type="button" id="t" aria-label="Tampilkan kata sandi">' + ic('eye') + '</button></div></div>' +
        '<div class="field"><label class="chk"><input type="checkbox" id="rem">Ingat perangkat ini</label>' +
          '<span class="hint">Hanya username yang diingat di perangkat ini. Kata sandi tetap diisi setiap masuk.</span></div>' +
        '<button class="btn pri big block" type="submit" id="go">Masuk ' + ic('arrow') + '</button>' +
      '</form>';

    var dd = document.getElementById('dd'), btn = document.getElementById('ddBtn'), list = document.getElementById('ddList');
    var f = document.getElementById('f'), u = document.getElementById('u'), p = document.getElementById('p');
    var err = document.getElementById('err'), go = document.getElementById('go'), t = document.getElementById('t'), rem = document.getElementById('rem');
    var goHtml = go.innerHTML;

    /* username yang diingat untuk peran terpilih: isi form, kata sandi dikosongkan */
    function isiIngat() {
      var v = cur ? PCM.auth.akunIngat(cur) : '';
      u.value = v; p.value = ''; rem.checked = !!v;
      u.placeholder = cur && PCM.roles[cur] && PCM.roles[cur].contoh ? 'mis. ' + PCM.roles[cur].contoh : 'username';
    }

    function show(msg) { err.textContent = msg; err.hidden = !msg; }

    function paint() {
      var r = cur && find(cur);
      var chev = '<span class="dd-chev">' + ic('chev') + '</span>';
      btn.innerHTML = r
        ? inner(r) + chev
        : '<span class="pk-ic dim">' + ic('user') + '</span><span class="pk-t"><b class="ph">Pilih peran</b><small>Sekretaris, Bendahara, Majelis, PRM, ORTOM, AUM</small></span>' + chev;
      btn.classList.toggle('has', !!r);
      [].forEach.call(list.querySelectorAll('.pk-item'), function (o) { o.setAttribute('aria-selected', String(o.getAttribute('data-k') === cur)); });
      f.hidden = !r;
    }

    function isOpen() { return dd.classList.contains('open'); }
    function open(on) {
      dd.classList.toggle('open', on);
      btn.setAttribute('aria-expanded', String(on));
    }

    btn.addEventListener('click', function () { open(!isOpen()); });
    list.addEventListener('click', function (e) {
      var o = e.target.closest('[data-k]');
      if (!o) return;
      var changed = cur !== o.getAttribute('data-k');
      cur = o.getAttribute('data-k');
      paint(); open(false); show('');
      if (changed) isiIngat();
      (u.value ? p : u).focus();
    });
    document.addEventListener('click', function (e) { if (!dd.contains(e.target)) open(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) { open(false); btn.focus(); } });

    t.addEventListener('click', function () {
      var on = p.type === 'password';
      p.type = on ? 'text' : 'password';
      t.innerHTML = ic(on ? 'eyeoff' : 'eye');
      t.setAttribute('aria-label', on ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    });

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!cur) { show('Pilih peran dulu.'); return; }
      if (!u.value.trim() || !p.value) { show('Isi username atau email dan kata sandi.'); (u.value.trim() ? p : u).focus(); return; }
      show('');
      go.disabled = true;
      go.textContent = 'Memeriksa…';
      var role = cur;
      PCM.auth.login(role, u.value, p.value).then(
        function () { U.lsSet(KEY, role); PCM.auth.ingatAkun(role, rem.checked ? u.value : ''); location.replace(role + '/dashboard.html'); },
        function (ex) { show(ex.message || 'Login gagal. Coba lagi.'); go.disabled = false; go.innerHTML = goHtml; p.select(); }
      );
    });

    /* peran terakhir diingat: dropdown langsung menampilkannya */
    var saved = U.lsGet(KEY);
    if (saved && find(saved)) cur = saved;
    paint();
    isiIngat();
    if (cur) (u.value ? p : u).focus();
  }

  U.logos().then(function () { draw(); U.paintEmblems(); });
})();
