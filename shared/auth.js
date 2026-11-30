/* Login Supabase tanpa library: memakai REST API Auth (GoTrue) dan PostgREST langsung.
   Sesi disimpan di localStorage pada kunci "pcm-auth". Peran dibaca dari kolom role di tabel public.profil,
   dan tabel itu dilindungi RLS, jadi peran tidak bisa dipalsukan dari browser. */
(function () {
  'use strict';
  var PCM = (window.PCM = window.PCM || {});
  var C = PCM.config || {};
  var KEY = 'pcm-auth';

  PCM.roles = {
    admin: { label: 'Admin' },
    sekretaris: { label: 'Sekretaris' },
    bendahara: { label: 'Bendahara' },
    majelis: { label: 'Majelis' },
    prm: { label: 'PRM' },
    ortom: { label: 'ORTOM' },
    aum: { label: 'AUM' }
  };

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function store(s) { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch (e) {} }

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
    try { sessionStorage.removeItem('simrat-session'); } catch (e) {}
    if (!s) return Promise.resolve();
    return req('/auth/v1/logout?scope=local', { method: 'POST', token: s.access_token }).then(function () {}, function () {});
  }

  /* masuk untuk satu peran: gagal bila akun bukan peran itu */
  function login(role, id, pw) {
    var lab = (PCM.roles[role] || {}).label || role;
    return signIn(id, pw).then(profile).then(function (p) {
      if (!p || !p.aktif || !p.role) {
        return signOut().then(function () { throw new Error('Akun ini belum diberi akses. Hubungi admin.'); });
      }
      if (p.role !== role) {
        return signOut().then(function () {
          throw new Error(role === 'admin'
            ? 'Akun ini bukan akun Admin. Pilih peran Anda di halaman awal.'
            : 'Akun ini bukan akun ' + lab + '. Pilih peran yang sesuai di halaman awal.');
        });
      }
      return p;
    });
  }

  /* penjaga halaman: lolos hanya untuk akun dengan peran yang sama, selain itu kembali ke halaman login */
  function requireRole(role, loginUrl) {
    function go() { location.replace(loginUrl); return new Promise(function () {}); }
    if (!load()) return go();
    return profile().then(function (p) {
      if (p && p.aktif && p.role === role) {
        document.documentElement.classList.remove('pcm-wait');
        return p;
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
      return req(path, { method: o.method, body: o.body, headers: o.headers, token: t, raw: o.raw });
    });
  }

  PCM.auth = {
    api: api,
    login: login,
    profile: profile,
    requireRole: requireRole,
    signOut: signOut,
    hasSession: function () { return !!load(); }
  };
})();
