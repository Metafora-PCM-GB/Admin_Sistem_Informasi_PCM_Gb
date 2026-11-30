/* Dashboard satu peran (kerangka). Hanya tampil untuk akun dengan peran yang sama; selain itu kembali ke halaman login. */
(function () {
  'use strict';
  var PCM = window.PCM, role = document.body.dataset.role;
  var R = PCM.roles[role], root = document.getElementById('app');
  if (!R || !root) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  PCM.auth.requireRole(role, './').then(function (p) {
    var nama = p.nama || p.email || 'pengguna';
    root.innerHTML =
      '<div class="dash">' +
        '<header class="dash-top">' +
          '<div class="lg-head"><img src="../kop-logo.webp" alt=""><div><b>PCM Gombong</b><span>Sistem Informasi</span></div></div>' +
          '<div class="dash-user"><span class="chip">' + esc(R.label) + '</span><span class="who">' + esc(nama) + '</span>' +
            '<button class="btn ghost" type="button" id="out">Keluar</button></div>' +
        '</header>' +
        '<main class="dash-main">' +
          '<h1>Halaman ' + esc(R.label) + '</h1>' +
          '<p class="lead">Selamat datang, ' + esc(nama) + '.</p>' +
          '<section class="empty" id="panel"><h2>Modul belum diisi</h2>' +
            '<p>Halaman ini sudah terkunci khusus untuk akun ' + esc(R.label) + '. Modul untuk bidang ini akan ditambahkan di tahap berikutnya.</p></section>' +
          '<dl class="acct"><dt>Akun</dt><dd>' + esc(p.email || '-') + '</dd><dt>Unit</dt><dd>' + esc(p.unit || '-') + '</dd></dl>' +
        '</main>' +
      '</div>';
    /* modul peran (mis. shared/sekretaris.js) mengisi #panel dengan data bersama */
    var panel = PCM.panels && PCM.panels[role];
    if (panel) panel(document.getElementById('panel'), p, esc);
    document.getElementById('out').addEventListener('click', function () {
      PCM.auth.signOut().then(function () { location.replace('./'); });
    });
  });
})();
