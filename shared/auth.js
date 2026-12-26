/* Login Supabase tanpa library: memakai REST API Auth (GoTrue) dan PostgREST langsung.
   Sesi disimpan di sessionStorage pada kunci "pcm-auth": hanya hidup di tab yang sedang dipakai. Tautan yang dibuka di tab, jendela,
   atau perangkat lain, dan tautan yang dibagikan, selalu meminta login dulu. Sesi lama di localStorage (versi sebelumnya) dibuang.
   Fitur "Ingat perangkat ini" hanya mengingat username per peran (kunci "pcm-perangkat" di localStorage); kata sandi tidak pernah disimpan
   dan tetap diisi setiap kali masuk. Peran dibaca dari kolom role di tabel public.profil, dan tabel itu dilindungi RLS,
   jadi peran tidak bisa dipalsukan dari browser.
   Ganti kata sandi sendiri: ubahSandi(lama, baru). Kata sandi lama diperiksa dengan masuk sekali lagi; sesi pemeriksa itu dipakai
   untuk mengganti kata sandi lalu dibuang, jadi tidak terhalang batas usia sesi tab. Saat masuk, bila kata sandi sama dengan
   username (kata sandi sementara dari Admin), tab diberi penanda ya/tidak (bukan kata sandinya) supaya panel mengingatkan untuk menggantinya. */
(function () {
  'use strict';
  var PCM = (window.PCM = window.PCM || {});
  var C = PCM.config || {};
  var KEY = 'pcm-auth';

  PCM.roles = {
    admin: { label: 'Admin' },
    sekretaris: { label: 'Sekretaris' },
    bendahara: { label: 'Bendahara' },
    majelis: { label: 'Majelis', contoh: 'majelis-tabligh' },
    prm: { label: 'PRM', contoh: 'prm-wero' },
    ortom: { label: 'ORTOM', contoh: 'ortom-tapak-suci' },
    aum: { label: 'AUM', contoh: 'aum-unimugo' }
  };

  /* sesi lama yang tersimpan permanen di perangkat (localStorage) dibuang supaya tidak ada yang masuk otomatis */
  try { localStorage.removeItem(KEY); localStorage.removeItem('simrat-auth'); localStorage.removeItem('simrat-ingat'); } catch (e) {}

  function load() { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function store(s) { try { if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY); } catch (e) {} }

  /* penanda "kata sandi masih sementara": hanya ya/tidak per tab, bukan kata sandinya */
  var SEM = 'pcm-sandi-sementara';
  function tandaiSementara(id, pw) {
    var u = String(id || '').trim().toLowerCase(), l = u.indexOf('@') > -1 ? u.split('@')[0] : u, w = String(pw || '').toLowerCase();
    try { if (w && (w === l || w === u)) sessionStorage.setItem(SEM, '1'); else sessionStorage.removeItem(SEM); } catch (e) {}
  }
  function sandiSementara() { try { return sessionStorage.getItem(SEM) === '1'; } catch (e) { return false; } }

  /* ingat perangkat: hanya username per peran, bukan sesi dan bukan kata sandi */
  var DEV = 'pcm-perangkat';
  function devGet() {
    try { var d = JSON.parse(localStorage.getItem(DEV) || 'null'); return d && typeof d === 'object' ? d : {}; } catch (e) { return {}; }
  }
  function akunIngat(role) { var v = devGet()[role]; return typeof v === 'string' ? v : ''; }
  function ingatAkun(role, id) {
    var d = devGet(), v = String(id || '').trim().slice(0, 200);
    if (v) d[role] = v; else delete d[role];
    try { if (Object.keys(d).length) localStorage.setItem(DEV, JSON.stringify(d)); else localStorage.removeItem(DEV); } catch (e) {}
  }

  function toEmail(v) {
    v = String(v || '').trim();
    return v.indexOf('@') > -1 ? v : v.toLowerCase() + '@' + C.domain;
  }

  function req(path, o) {
    o = o || {};
    var h = { apikey: C.key, 'Content-Type': 'application/json' };
    if (o.token) h.Authorization = 'Bearer ' + o.token;
    if (o.headers) for (var k in o.headers) h[k] = o.headers[k];
    return fetch(C.url + path, {
      method: o.method || 'GET',
      headers: h,
      body: o.raw ? o.body : (o.body ? JSON.stringify(o.body) : undefined)
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) {}
        return { ok: r.ok, status: r.status, json: j };
      });
    });
  }

  function keep(j) {
    var s = {
      access_token: j.access_token,
      refresh_token: j.refresh_token,
      expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
      user: { id: j.user && j.user.id, email: j.user && j.user.email }
    };
    store(s);
    return s;
  }

  function signIn(id, pw) {
    return req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: toEmail(id), password: pw } }).then(
      function (r) {
        if (r.ok && r.json && r.json.access_token) return keep(r.json);
        throw new Error(
          r.status === 400 || r.status === 401 ? 'Username/email atau kata sandi salah.'
          : r.status === 429 ? 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
          : 'Login gagal. Coba lagi.'
        );
      },
      function () { throw new Error('Tidak bisa terhubung ke server. Periksa koneksi internet.'); }
    );
  }

  /* access token yang masih berlaku; diperbarui lewat refresh token bila hampir habis */
  function token() {
    var s = load();
    if (!s) return Promise.resolve(null);
    if (s.expires_at - Math.floor(Date.now() / 1000) > 60) return Promise.resolve(s.access_token);
    return req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } }).then(
      function (r) {
        if (r.ok && r.json && r.json.access_token) return keep(r.json).access_token;
        if (r.status === 400 || r.status === 401) store(null);
        return null;
      },
      function () { return null; }
    );
  }

  function profile() {
    return token().then(function (t) {
      var s = load();
      if (!t || !s || !s.user) return null;
      return req('/rest/v1/profil?select=id,nama,unit,role,aktif&id=eq.' + encodeURIComponent(s.user.id), { token: t }).then(
        function (r) {
          if (!(r.ok && r.json && r.json[0])) return null;
          r.json[0].email = s.user.email;
          return r.json[0];
        },
        function () { return null; }
      );
    });
  }

  function signOut() {
    var s = load();
    store(null);
    try { sessionStorage.removeItem('simrat-session'); sessionStorage.removeItem(SEM); } catch (e) {}
    if (!s) return Promise.resolve();
    return req('/auth/v1/logout?scope=local', { method: 'POST', token: s.access_token }).then(function () {}, function () {});
  }

  /* Superadmin yang memakai verifikasi dua langkah: database menjawab peran_saya kosong untuk sesi yang belum memasukkan kode */
  function kurangKode() {
    return token().then(function (t) {
      return req('/rest/v1/rpc/peran_saya', { method: 'POST', token: t, body: {} }).then(
        function (r) { return !!(r.ok && r.json === null); },
        function () { return false; }
      );
    });
  }

  /* masuk untuk satu peran: gagal bila akun bukan peran itu */
  function login(role, id, pw) {
    var lab = (PCM.roles[role] || {}).label || role;
    return signIn(id, pw).then(profile).then(function (p) {
      if (!p || !p.aktif || !p.role) {
        return signOut().then(function () { throw new Error('Akun ini belum diberi akses. Hubungi admin.'); });
      }
      /* akun Admin (Superadmin) boleh masuk ke panel peran mana pun */
      if (p.role !== role && p.role !== 'admin') {
        return signOut().then(function () {
          throw new Error(role === 'admin'
            ? 'Akun ini bukan akun Admin. Pilih peran Anda di halaman awal.'
            : 'Akun ini bukan akun ' + lab + '. Pilih peran yang sesuai di halaman awal.');
        });
      }
      function lanjut() { tandaiSementara(id, pw); return p; }
      if (p.role !== 'admin') return lanjut();
      return kurangKode().then(function (kurang) {
        if (!kurang) return lanjut();
        return signOut().then(function () { throw new Error('Akun ini memakai verifikasi dua langkah. Masuk lewat halaman Admin, lalu buka panel dari sana.'); });
      });
    });
  }

  /* ganti kata sandi akun yang sedang masuk. Gagal dengan pesan bahasa Indonesia yang bisa langsung ditampilkan. */
  function ubahSandi(lama, baru) {
    var s = load();
    if (!s || !s.user || !s.user.email) return Promise.reject(new Error('Sesi habis. Masuk lagi.'));
    function putus() { throw new Error('Tidak bisa terhubung ke server. Periksa koneksi internet.'); }
    return req('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: s.user.email, password: lama } }).then(function (r) {
      if (r.status === 429) throw new Error('Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
      if (!(r.ok && r.json && r.json.access_token)) throw new Error('Kata sandi lama salah.');
      var t = r.json.access_token;
      return req('/auth/v1/user', { method: 'PUT', token: t, body: { password: baru } }).then(function (u) {
        req('/auth/v1/logout?scope=local', { method: 'POST', token: t }).then(function () {}, function () {});
        if (u.ok) { try { sessionStorage.removeItem(SEM); } catch (e) {} return true; }
        var m = (u.json && (u.json.msg || u.json.message || u.json.error_description)) || '', c = (u.json && (u.json.error_code || u.json.code)) || '';
        throw new Error(
          c === 'same_password' || /different from the old/i.test(m) ? 'Kata sandi baru harus berbeda dari yang lama.'
          : c === 'weak_password' || /weak|at least/i.test(m) ? 'Kata sandi baru terlalu lemah. Pakai minimal 8 karakter dan jangan sama dengan username.'
          : c === 'insufficient_aal' || /aal2/i.test(m) ? 'Akun ini memakai verifikasi dua langkah, jadi kata sandi tidak bisa diganti dari panel ini.'
          : u.status === 429 ? 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.'
          : 'Kata sandi gagal diganti. Coba lagi.'
        );
      }, putus);
    }, putus);
  }

  /* penjaga halaman: lolos untuk akun dengan peran yang sama dan untuk akun Admin (Superadmin), selain itu kembali ke halaman login */
  function requireRole(role, loginUrl) {
    function go() { location.replace(loginUrl); return new Promise(function () {}); }
    if (!load()) return go();
    return profile().then(function (p) {
      if (p && p.aktif && (p.role === role || (p.role === 'admin' && role !== 'admin'))) {
        var buka = function () { document.documentElement.classList.remove('pcm-wait'); return p; };
        if (p.role !== 'admin') return buka();
        return kurangKode().then(function (kurang) { return kurang ? go() : buka(); });
      }
      return go();
    });
  }

  /* panggilan REST bagi pengguna yang sedang masuk (dipakai shared/data.js).
     Hasil: {ok,status,json}. Tanpa sesi yang berlaku: ditolak dengan pesan sesi habis. */
  function api(path, o) {
    o = o || {};
    return token().then(function (t) {
      if (!t) throw new Error('Sesi habis. Masuk lagi.');
      return req(path, { method: o.method, body: o.body, headers: o.headers, token: t, raw: o.raw }).then(null, function (e) {
        /* fetch menolak hanya saat jaringan putus atau server tidak terjangkau: pesan bawaan browser (Failed to fetch) diganti kalimat yang jelas */
        var err = new Error('Tidak ada koneksi internet. Periksa jaringan lalu coba lagi.');
        err.jaringan = true;
        throw err;
      });
    });
  }

  /* Admin pindah dari panel peran kembali ke aplikasi Admin: sesi terbaru dikembalikan ke penyimpanan aplikasi Admin
     (kunci simrat-auth, juga di sessionStorage tab ini) supaya token penyegar yang dipakai kedua halaman tetap satu garis dan tidak saling membatalkan. */
  function keAdmin() {
    var s = load();
    if (!s) return;
    var u = null;
    try { u = JSON.parse(sessionStorage.getItem('pcm-admin-user') || 'null'); } catch (e) {}
    var j = JSON.stringify({
      access_token: s.access_token, token_type: 'bearer', expires_in: 3600, expires_at: s.expires_at, refresh_token: s.refresh_token,
      user: u || { id: s.user && s.user.id, email: s.user && s.user.email, aud: 'authenticated', role: 'authenticated' }
    });
    try { sessionStorage.setItem('simrat-auth', j); } catch (e) {}
  }
  /* Keluar dari akun Admin lewat panel peran: sesi di penyimpanan aplikasi Admin ikut dihapus */
  function bersihAdmin() {
    try { localStorage.removeItem('simrat-auth'); sessionStorage.removeItem('simrat-auth'); sessionStorage.removeItem('pcm-admin-user'); } catch (e) {}
  }

  PCM.auth = {
    api: api,
    keAdmin: keAdmin,
    bersihAdmin: bersihAdmin,
    login: login,
    ubahSandi: ubahSandi,
    sandiSementara: sandiSementara,
    profile: profile,
    requireRole: requireRole,
    signOut: signOut,
    akunIngat: akunIngat,
    ingatAkun: ingatAkun,
    hasSession: function () { return !!load(); }
  };
})();
