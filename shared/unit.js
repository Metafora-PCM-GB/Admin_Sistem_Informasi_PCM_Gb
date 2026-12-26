/* Panel untuk empat peran yang mengelola banyak unit: Majelis, PRM, ORTOM, dan AUM.
   Satu akun peran memegang semua unit sejenis (14 majelis dan lembaga, 15 PRM, 7 ORTOM, 26 AUM). Pilih satu unit di kotak "aktif",
   lalu menu di bawahnya bekerja untuk unit itu: buat surat, sejarah, profil, struktur, agenda, kegiatan terdekat, kegiatan terlaksana,
   dokumentasi. AUM, PRM, dan ORTOM punya menu Aset tambahan (shared/aset.js); tenaga dan akademik di menu itu hanya untuk AUM. Siapa boleh baca dan tulis diputuskan RLS di database
   (tabel unit, kegiatan, dokumentasi: hanya peran yang sama atau admin), bukan di sini.
   Dua jenis akun: akun induk (profil.unit kosong, mis. username "prm") membawahi semua unit sejenis dan memakai kotak pilih unit;
   akun unit (profil.unit berisi id unit, mis. "prm-wero") hanya melihat unitnya sendiri. Akun unit langsung masuk ke unitnya, tanpa kotak
   pilih unit, kartu unit lain, atau ringkasan semua unit. Batas sebenarnya dijaga RLS (private.unit_saya), bukan tampilan ini.
   Khusus akun Majelis induk, akun Majelis Pendayagunaan Wakaf, dan Superadmin (majelis lain tidak): menu Aset AUM, ringkasan aset seluruh AUM (shared/aset-aum.js).
   Menu itu hanya dipasang bila database menjawab boleh (fungsi aset_aum_boleh); akun lain tidak melihatnya.
   Khusus unit Majelis Pendayagunaan Wakaf (unit berfitur aset_unit; majelis lain tidak): menu Tambah Aset di paling bawah daftar menu, mencatat aset Wakaf sendiri dengan isi yang sama seperti menu Aset
   AUM dan PRM (shared/aset.js, tanpa tenaga). Daftar unit berfitur itu ditanyakan ke database (fungsi unit_fitur_saya), bukan dari nama unit, dan database menolak catatan aset untuk unit Majelis lain (private.aset_boleh).
   Untuk akun induk dan Superadmin menu itu muncul setelah kartu Wakaf dipilih dan hilang saat unit lain dipilih.
   Superadmin juga membukanya dari grup AUM di aplikasi Admin (panel AUM, id asetaum), tanpa membuka panel Majelis.
   Dashboard akun induk dan Superadmin: sebelum ada yang dipilih hanya kartu unit; sesudah dipilih kartu disembunyikan, dashboard fokus ke unit itu
   dan judul halaman menjadi "Dashboard <nama unit>"; tombol "Ganti ..." di hero kembali ke kartu. Pilihan hanya diingat saat halaman dimuat ulang. */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.panels = PCM.panels || {};

  var LABEL = { majelis: 'Majelis', prm: 'PRM', ortom: 'ORTOM', aum: 'AUM' };
  var URUT_GRUP = ['Majelis', 'Lembaga', 'Pendidikan', 'Kesehatan', 'Ekonomi dan Keuangan', 'Sosial dan Kesejahteraan'];
  var JABATAN = ['Ketua', 'Wakil Ketua', 'Sekretaris', 'Wakil Sekretaris', 'Bendahara', 'Wakil Bendahara', 'Anggota'];

  function buat(role) {
    var KEY = 'pcm-unit-' + role, aum = role === 'aum', punyaAset = aum || role === 'prm' || role === 'ortom';
    var S = { units: null, id: '', tahun: null, terdekat: 'semua', wakaf: [], unitAkun: '' };
    var host = null, ctx = null, cur = 'dashboard', R = 0;
    /* pilihan unit diingat hanya saat halaman dimuat ulang atau tombol kembali; membuka peran dari menu selalu mulai dari kartu */
    function segar() {
      try { var n = performance.getEntriesByType('navigation')[0]; return !(n && (n.type === 'reload' || n.type === 'back_forward')); } catch (e) { return true; }
    }
    try { if (segar()) sessionStorage.removeItem(KEY); else S.id = sessionStorage.getItem(KEY) || ''; } catch (e) {}

    function K() { return PCM.kit; }
    function D() { return PCM.data; }
    function esc(s) { return ctx.esc(s); }
    function ic(n, c) { return ctx.ic(n, c); }

    function setAktif(id) {
      S.id = id || '';
      try { if (id) sessionStorage.setItem(KEY, id); else sessionStorage.removeItem(KEY); } catch (e) {}
      /* menu Tambah Aset Wakaf muncul dan hilang menurut unit yang dipilih */
      if (role === 'majelis' && ctx && ctx.menu) ctx.menu();
    }
    /* unit Wakaf sedang aktif: akun unit memakai unitnya sendiri, akun induk dan Superadmin memakai kartu yang dipilih */
    function wakafAktif() { var id = S.id || S.unitAkun; return role === 'majelis' && !!id && S.wakaf.indexOf(id) >= 0; }
    function aktif() {
      var l = S.units || [];
      for (var i = 0; i < l.length; i++) if (l[i].id === S.id) return l[i];
      return null;
    }
    function asalOf(u) { return role === 'prm' ? 'PRM ' + u.nama : u.nama; }
    function tampilNama(u) { return role === 'majelis' ? u.nama.replace(/^(Majelis|Lembaga)\s+/i, '') : u.nama; }
    function eyebrow(u) { return role === 'majelis' ? (u.kelompok || 'Majelis') : LABEL[role]; }

    /* akun unit: id unit yang mengikat akun ini; kosong untuk akun induk */
    function terikat() { return !!(ctx && ctx.p && ctx.p.unit) ? String(ctx.p.unit) : ''; }

    function muatUnit() {
      if (S.units) return Promise.resolve();
      var ikat = terikat();
      return D().select('unit', 'select=*&jenis=eq.' + role + '&aktif=eq.true&order=nama.asc' + (ikat ? '&id=eq.' + encodeURIComponent(ikat) : '')).then(function (rows) {
        S.units = rows.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama), 'id', { numeric: true }); });
        if (ikat) {
          S.units = S.units.filter(function (u) { return u.id === ikat; });
          setAktif(S.units.length ? ikat : '');
        } else if (S.id && !aktif()) setAktif('');
      });
    }

    function grup() {
      var out = [], idx = {};
      (S.units || []).forEach(function (u) {
        var g = u.kelompok || '';
        if (!idx.hasOwnProperty(g)) { idx[g] = { nama: g, list: [] }; out.push(idx[g]); }
        idx[g].list.push(u);
      });
      out.sort(function (a, b) {
        var x = URUT_GRUP.indexOf(a.nama), y = URUT_GRUP.indexOf(b.nama);
        return (x < 0 ? 99 : x) - (y < 0 ? 99 : y) || a.nama.localeCompare(b.nama);
      });
      return out;
    }

    /* ---------- kerangka tampilan ---------- */
    function barHtml() {
      var g = grup(), multi = g.length > 1;
      var opts = '<option value="">Pilih ' + esc(LABEL[role]) + '…</option>' + g.map(function (x) {
        var o = x.list.map(function (u) { return '<option value="' + esc(u.id) + '"' + (u.id === S.id ? ' selected' : '') + '>' + esc(u.nama) + '</option>'; }).join('');
        return x.nama && multi ? '<optgroup label="' + esc(x.nama) + '">' + o + '</optgroup>' : o;
      }).join('');
      return '<div class="unit-bar"><span class="eb">' + esc(LABEL[role]) + ' aktif</span>' +
        '<select class="in" id="unSel" aria-label="Pilih ' + esc(LABEL[role]) + '">' + opts + '</select></div>';
    }
    function frame(tanpaBar) {
      host.innerHTML = (tanpaBar || terikat() ? '' : barHtml()) + '<div class="unit-body" id="unBody"></div>';
      var sel = document.getElementById('unSel');
      if (sel) sel.addEventListener('change', function () { setAktif(sel.value); render(cur); });
      return document.getElementById('unBody');
    }
    function perluUnit(body) {
      var u = aktif();
      if (u) return u;
      body.innerHTML = '<div class="card"><div class="empty">Pilih ' + esc(LABEL[role]) + ' di kotak atas untuk melihat dan mengelola datanya.</div></div>';
      return null;
    }
    function gagal(box, e) {
      if (!box || !box.isConnected) return;
      box.innerHTML = '<div class="empty" role="alert">Data belum bisa dimuat: ' + esc((e && e.message) || 'periksa koneksi internet.') +
        '<div style="margin-top:10px"><button class="btn sm" type="button" data-retry>Coba lagi</button></div></div>';
      var b = box.querySelector('[data-retry]');
      if (b) b.addEventListener('click', function () { render(cur); });
    }
    function paragraf(t) {
      return String(t).split(/\n{2,}/).map(function (p) { return '<p style="margin:0 0 10px;white-space:normal;overflow-wrap:anywhere">' + esc(p.trim()).replace(/\n/g, '<br>') + '</p>'; }).join('');
    }
    function hn(t) {
      var d = K().hari(t);
      if (d === 0) return '<span class="pill p-proc">Hari ini</span>';
      if (d === 1) return '<span class="pill p-wait">Besok</span>';
      if (d > 1) return '<span class="pill p-wait">H-' + d + '</span>';
      return '<span class="pill p-late">Lewat ' + (-d) + ' hari</span>';
    }
    function waktu(k) { return [k.jam ? k.jam : '', k.tempat || ''].filter(Boolean).join(' · '); }
    function kosongkan(v) { v = (v || '').trim(); return v ? v : null; }
    function patchUnit(u, patch) {
      return D().update('unit', 'id=eq.' + u.id, patch).then(function (row) {
        for (var k in row) if (Object.prototype.hasOwnProperty.call(row, k)) u[k] = row[k];
        return row;
      });
    }

    /* ---------- dashboard: kartu unit dan ringkasan unit aktif ---------- */
    function gridHtml() {
      var g = grup();
      return g.map(function (x) {
        return (x.nama && g.length > 1 ? '<h3 class="unit-g">' + esc(x.nama) + ' <span class="hint">· ' + x.list.length + '</span></h3>' : '') +
          '<div class="unit-grid">' + x.list.map(function (u) {
            return '<button type="button" class="unit-card' + (u.id === S.id ? ' on' : '') + '" data-u="' + esc(u.id) + '" aria-pressed="' + (u.id === S.id) + '">' +
              '<span class="eb">' + esc(eyebrow(u)) + '</span><b>' + esc(tampilNama(u)) + '</b>' +
              (role === 'prm' && u.ketua ? '<small>Ketua: ' + esc(u.ketua) + '</small>' : '') +
              (aum && u.kampus ? '<small>Perguruan tinggi</small>' : '') +
              (aum && u.alih_kelola ? '<small>Dalam proses alih kelola</small>' : '') + '</button>';
          }).join('') + '</div>';
      }).join('');
    }

    /* judul bilah atas dan tab: "Dashboard <nama unit>" bila ada unit terpilih */
    function judulHalaman(u) {
      var t = u ? 'Dashboard ' + asalOf(u) : 'Dashboard';
      var h = document.getElementById('pageTitle');
      if (h) h.textContent = t;
      document.title = t + ' · ' + ((ctx && ctx.R && ctx.R.label) || LABEL[role]) + ' · PCM Gombong';
    }

    function vDash() {
      var mine = R, body = frame(true), u = aktif();
      var jml = (S.units || []).length;
      var pilih = !u && !terikat();   /* kartu unit hanya tampil sebelum ada yang dipilih */
      judulHalaman(u);
      body.innerHTML =
        '<div class="unit-body" id="unHero">' + (u ? '<div class="card"><div class="card-b"><div class="empty">Memuat…</div></div></div>' : heroKosong(jml)) + '</div>' +
        (pilih ? '<div class="card"><div class="card-h"><h2>' + esc(role === 'majelis' ? 'Majelis dan lembaga' : LABEL[role]) + ' · ' + jml + '</h2>' +
          '<span class="hint">Pilih satu kartu untuk mulai</span></div>' +
          '<div class="card-b stack" id="unGrid">' + (jml ? gridHtml() : '<div class="empty">Belum ada data ' + esc(LABEL[role]) + ' di database.</div>') + '</div></div>' : '');
      var gr = document.getElementById('unGrid');
      if (gr) gr.addEventListener('click', function (e) {
        var b = e.target.closest('[data-u]');
        if (!b) return;
        setAktif(b.getAttribute('data-u'));
        render('dashboard');
        window.scrollTo(0, 0);
      });
      var hb = document.getElementById('unHero');
      if (hb) hb.addEventListener('click', function (e) {
        if (!e.target.closest('[data-un="ganti"]')) return;
        setAktif('');
        render('dashboard');
        window.scrollTo(0, 0);
      });
      if (u) hero(u, mine);
    }

    /* hero tanpa unit terpilih: jumlah unit dan ajakan memilih satu */
    function heroKosong(jml) {
      return K().hero({
        tag: LABEL[role], eyebrow: (role === 'majelis' ? 'Majelis dan lembaga' : LABEL[role]) + ' terdaftar', big: jml,
        judul: 'Pilih satu kartu untuk mulai', teks: 'Setelah dipilih, agenda, kegiatan, dokumentasi, dan surat di menu kiri bekerja untuk ' + LABEL[role] + ' itu.'
      });
    }

    function hero(u, mine) {
      var box = document.getElementById('unHero');
      var reqs = [
        D().selectAll('kegiatan', 'select=id,judul,tanggal,jam,tempat,status&unit_id=eq.' + u.id + '&order=tanggal.asc,jam.asc'),
        D().selectAll('dokumentasi', 'select=id&unit_id=eq.' + u.id)
      ];
      if (punyaAset) reqs.push(D().selectAll('aset', 'select=id,jenis,nilai,jumlah&unit_id=eq.' + u.id));
      var iM = reqs.push(D().rpc('surat_masuk_unit_saya', { p_peran: role }).then(null, function () { return []; })) - 1;
      Promise.all(reqs).then(function (r) {
        if (mine !== R || !box.isConnected) return;
        var baruM = (Array.isArray(r[iM]) ? r[iM] : []).filter(function (x) { return tujuanSaya(x).some(function (t) { return t.id === u.id && !t.done; }); });
        var kartuM = baruM.length ? '<div class="card"><div class="card-h"><h2>Surat masuk menunggu diterima · ' + baruM.length + '</h2><a class="btn ghost sm" href="#masuk">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' +
          baruM.slice(0, 3).map(function (x) {
            return '<div class="task"><div class="tx"><b>' + esc(x.perihal || '(tanpa perihal)') + '</b><small>' + esc(x.ent || '-') + ' · ' + esc(tglMs(x.t)) + '</small></div><span class="pill ps p-wait">Belum diterima</span></div>';
          }).join('') + '</div></div>' : '';
        var keg = r[0], dok = r[1], next = keg.filter(function (k) { return k.status === 'agenda' && K().hari(k.tanggal) >= 0; });
        var selesai = keg.filter(function (k) { return k.status === 'terlaksana'; });
        var thn = String(new Date().getFullYear());
        var stat = [
          [selesai.length, 'Kegiatan terlaksana', '#terlaksana', false, 'check'],
          [dok.length, 'Dokumentasi', '#dokumentasi', false, 'photo']
        ];
        if (punyaAset) {
          var tot = r[2].reduce(function (a, x) { return a + (PCM.asetJenis ? PCM.asetJenis.total(x) : (x.jenis === 'tanah' || x.jenis === 'bangunan' ? Number(x.nilai) : Number(x.nilai) * Number(x.jumlah))); }, 0);
          stat.push([K().rp(tot), 'Nilai aset tercatat', '#aset', false, 'box']);
        } else stat.push([selesai.filter(function (k) { return String(k.tanggal).slice(0, 4) === thn; }).length, 'Terlaksana tahun ini', '#terlaksana', false, 'cal']);
        /* grafik: 3 bulan lalu sampai 2 bulan ke depan; kolom hijau terlaksana, kolom putih pucat agenda */
        var tfT = function (k) { return k.tanggal; };
        var gl = K().perBulan(selesai, tfT, 6, null, -3);
        var ga = K().perBulan(keg.filter(function (k) { return k.status === 'agenda'; }), tfT, 6, null, -3);
        box.innerHTML = K().hero({
          tag: LABEL[role], eyebrow: 'Agenda mendatang', big: next.length, judul: asalOf(u),
          sub: [u.ketua ? [null, 'Ketua: ' + u.ketua] : null, role === 'majelis' && u.kelompok ? [null, u.kelompok] : null],
          aksi: '<a class="btn lime" href="#surat">' + ic('doc', 'i-s') + 'Buat surat</a><a class="btn glass" href="#agenda">' + ic('cal', 'i-s') + 'Agenda</a>' +
            (terikat() ? '' : '<button class="btn glass" type="button" data-un="ganti">' + ic('users', 'i-s') + 'Ganti ' + esc(LABEL[role]) + '</button>'),
          grafik: { judul: 'Kegiatan', sub: 'per bulan', legend: [['var(--lime)', 'Terlaksana'], ['rgba(232,245,238,.6)', 'Agenda']], labels: gl.labels, a: gl.v, b: ga.v, min: 5, fokus: 3 },
          stat: stat
        }) + kartuM + (next.length ? '<div class="card"><div class="card-h"><h2>Agenda terdekat</h2><a class="btn ghost sm" href="#terdekat">Semua ' + ic('arrow', 'i-s') + '</a></div><div>' + next.slice(0, 3).map(function (k) {
          return '<div class="task"><div class="tx"><b>' + esc(k.judul) + '</b><small>' + esc(K().tglPanjang(k.tanggal)) + (waktu(k) ? ' · ' + esc(waktu(k)) : '') + '</small></div>' + hn(k.tanggal) + '</div>';
        }).join('') + '</div></div>' : '');
      }).then(null, function (e) { gagal(box, e); });
    }

    /* ---------- surat ---------- */
    function vSurat() {
      var body = frame(), u = aktif();
      PCM.surat.view(body, ctx, { asal: u ? asalOf(u) : '', asalList: (S.units || []).map(asalOf), asalKunci: !!terikat() });
    }

    /* ---------- sejarah ---------- */
    function vSejarah() {
      var body = frame(), u = perluUnit(body);
      if (!u) return;
      body.innerHTML = '<div class="card"><div class="card-h"><h2>Sejarah · ' + esc(u.nama) + '</h2><button class="btn lime sm" type="button" id="unEd">' + ic('pen', 'i-s') + 'Ubah</button></div>' +
        '<div class="card-b">' + (u.sejarah ? paragraf(u.sejarah) : '<div class="empty">Belum ada sejarah. Tekan Ubah untuk menulis.</div>') + '</div></div>';
      document.getElementById('unEd').addEventListener('click', function () {
        var k = K();
        k.form('Ubah sejarah · ' + u.nama, k.F('Sejarah', k.ta('sjIsi', u.sejarah || '', 14, 'maxlength="20000"'), { f: 'sjIsi', full: true, hint: 'Pisahkan paragraf dengan satu baris kosong.' }), 'Simpan', function (m) {
          return patchUnit(u, { sejarah: kosongkan(m.$('#sjIsi').value) }).then(function () { k.toast('Sejarah tersimpan.'); render(cur); });
        });
      });
    }

    /* ---------- profil ---------- */
    function vProfil() {
      var body = frame(), u = perluUnit(body);
      if (!u) return;
      function baris(l, v) { return '<dt>' + esc(l) + '</dt><dd>' + (v ? esc(v) : '<span class="hint">Belum diisi</span>') + '</dd>'; }
      body.innerHTML = '<div class="card"><div class="card-h"><h2>Profil · ' + esc(u.nama) + '</h2><button class="btn lime sm" type="button" id="unEd">' + ic('pen', 'i-s') + 'Ubah</button></div>' +
        '<div class="card-b stack"><dl class="unit-dl">' + baris('Nama', u.nama) + (u.kelompok ? baris('Kelompok', u.kelompok) : '') +
          baris(role === 'prm' ? 'Ketua PRM' : aum ? 'Pimpinan' : 'Ketua', u.ketua) + baris('Alamat', u.alamat) + baris('Kontak', u.kontak) +
          (aum ? baris('Jenis', u.kampus ? 'Perguruan tinggi' : 'Bukan perguruan tinggi') : '') +
          (aum && u.alih_kelola ? baris('Status', 'Dalam proses alih kelola') : '') + '</dl>' +
          '<div><h3 class="unit-g">Tentang</h3>' + (u.profil ? paragraf(u.profil) : '<p class="hint" style="margin:0">Belum ada profil singkat.</p>') + '</div></div></div>';
      document.getElementById('unEd').addEventListener('click', function () {
        var k = K(), F = k.F;
        k.form('Ubah profil · ' + u.nama,
          '<div class="fgrid">' +
            F(role === 'prm' ? 'Ketua PRM' : aum ? 'Pimpinan' : 'Ketua', k.inp('pfKetua', u.ketua || '', 'maxlength="200"'), { f: 'pfKetua' }) +
            F('Kontak (telepon atau email)', k.inp('pfKontak', u.kontak || '', 'maxlength="200"'), { f: 'pfKontak' }) +
            F('Alamat', k.inp('pfAlamat', u.alamat || '', 'maxlength="500"'), { f: 'pfAlamat', full: true }) +
            F('Profil singkat', k.ta('pfProfil', u.profil || '', 8, 'maxlength="10000"'), { f: 'pfProfil', full: true }) +
            (aum ? '<label class="chk field full"><input type="checkbox" id="pfKampus"' + (u.kampus ? ' checked' : '') + '> Perguruan tinggi (tampilkan data fakultas, prodi, dan mahasiswa di menu Aset)</label>' : '') +
            (aum ? '<label class="chk field full"><input type="checkbox" id="pfAlih"' + (u.alih_kelola ? ' checked' : '') + '> Masih dalam proses alih kelola (belum resmi menjadi milik Muhammadiyah)</label>' : '') +
          '</div>', 'Simpan', function (m) {
            var patch = { ketua: kosongkan(m.$('#pfKetua').value), kontak: kosongkan(m.$('#pfKontak').value), alamat: kosongkan(m.$('#pfAlamat').value), profil: kosongkan(m.$('#pfProfil').value) };
            if (aum) patch.kampus = m.$('#pfKampus').checked;
            if (aum) patch.alih_kelola = m.$('#pfAlih').checked;
            return patchUnit(u, patch).then(function () { k.toast('Profil tersimpan.'); render(cur); });
          });
      });
    }

    /* ---------- struktur organisasi ---------- */
    function vStruktur() {
      var body = frame(), u = perluUnit(body);
      if (!u) return;
      var st = Array.isArray(u.struktur) ? u.struktur : [];
      body.innerHTML = '<div class="card"><div class="card-h"><h2>Struktur · ' + esc(u.nama) + '</h2><button class="btn lime sm" type="button" id="unEd">' + ic('pen', 'i-s') + 'Ubah</button></div>' +
        (st.length ? '<div class="tbl-wrap"><table class="tbl lst"><thead><tr><th>Jabatan</th><th>Nama</th></tr></thead><tbody>' +
          st.map(function (r) { return '<tr><td>' + esc(r.jabatan || '') + '</td><td>' + esc(r.nama || '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<div class="empty">Struktur belum diisi. Tekan Ubah untuk menambahkan jabatan.</div>') + '</div>';
      document.getElementById('unEd').addEventListener('click', function () {
        var k = K();
        var awal = st.length ? st : [{ jabatan: 'Ketua', nama: u.ketua || '' }, { jabatan: 'Sekretaris', nama: '' }, { jabatan: 'Bendahara', nama: '' }];
        var m = k.form('Ubah struktur · ' + u.nama,
          '<div class="stack"><div id="stRows" class="stack" style="gap:8px"></div>' +
          '<div><button class="btn sm" type="button" id="stAdd">' + ic('plus', 'i-s') + 'Tambah jabatan</button></div>' +
          '<datalist id="stJab">' + JABATAN.map(function (j) { return '<option value="' + esc(j) + '">'; }).join('') + '</datalist></div>', 'Simpan', function (mm) {
            var out = [];
            [].forEach.call(mm.root.querySelectorAll('.st-row'), function (r) {
              var j = r.querySelector('[data-j]').value.trim().slice(0, 120), n = r.querySelector('[data-n]').value.trim().slice(0, 120);
              if (j || n) out.push({ jabatan: j, nama: n });
            });
            if (out.length > 80) throw new Error('Maksimal 80 baris.');
            return patchUnit(u, { struktur: out }).then(function () { k.toast('Struktur tersimpan.'); render(cur); });
          });
        var rows = m.$('#stRows');
        function tambah(j, n) {
          var d = document.createElement('div');
          d.className = 'st-row';
          d.innerHTML = '<input class="in" data-j list="stJab" maxlength="120" placeholder="Jabatan" aria-label="Jabatan" value="' + esc(j || '') + '">' +
            '<input class="in" data-n maxlength="120" placeholder="Nama" aria-label="Nama" value="' + esc(n || '') + '">' +
            '<button class="icon-btn" type="button" data-del aria-label="Hapus baris">' + ic('x') + '</button>';
          rows.appendChild(d);
        }
        awal.forEach(function (r) { tambah(r.jabatan, r.nama); });
        m.$('#stAdd').addEventListener('click', function () { tambah('', ''); rows.lastChild.querySelector('[data-j]').focus(); });
        rows.addEventListener('click', function (e) { var b = e.target.closest('[data-del]'); if (b) b.parentNode.remove(); });
      });
    }

    /* ---------- agenda kegiatan ---------- */
    function formAgenda(u, k0) {
      var k = K(), F = k.F, baru = !k0;
      k0 = k0 || {};
      k.form(baru ? 'Tambah agenda · ' + u.nama : 'Ubah agenda', '<div class="fgrid">' +
        F('Nama kegiatan', k.inp('agJudul', k0.judul || '', 'maxlength="300" placeholder="mis. Pengajian Ahad Pagi"'), { f: 'agJudul', req: true, full: true }) +
        F('Tanggal', k.inp('agTgl', k0.tanggal ? k.iso(k0.tanggal) : k.iso(), 'type="date"'), { f: 'agTgl', req: true }) +
        F('Jam', k.inp('agJam', k0.jam || '', 'type="time"'), { f: 'agJam' }) +
        F('Tempat', k.inp('agTempat', k0.tempat || '', 'maxlength="300"'), { f: 'agTempat', full: true }) +
        F('Keterangan', k.ta('agDes', k0.deskripsi || '', 4, 'maxlength="5000"'), { f: 'agDes', full: true }) +
      '</div>', baru ? 'Tambah' : 'Simpan', function (m) {
        var judul = k.v(m.root, 'agJudul'), tgl = k.v(m.root, 'agTgl');
        if (!judul) throw new Error('Isi nama kegiatan.');
        if (!tgl) throw new Error('Isi tanggal kegiatan.');
        var rec = { judul: judul, tanggal: tgl, jam: kosongkan(k.v(m.root, 'agJam')), tempat: kosongkan(k.v(m.root, 'agTempat')), deskripsi: kosongkan(m.$('#agDes').value) };
        var job = baru ? D().insert('kegiatan', Object.assign({ unit_id: u.id }, rec)) : D().update('kegiatan', 'id=eq.' + k0.id, rec);
        return job.then(function () { k.toast(baru ? 'Agenda ditambahkan.' : 'Agenda tersimpan.'); render(cur); });
      });
    }
    function formSelesai(kg) {
      var k = K(), F = k.F;
      k.form('Tandai terlaksana', '<div class="stack"><div><b>' + esc(kg.judul) + '</b></div><div class="fgrid">' +
        F('Tanggal pelaksanaan', k.inp('slTgl', k.iso(kg.tanggal), 'type="date"'), { f: 'slTgl', req: true }) +
        F('Hasil atau catatan kegiatan', k.ta('slHasil', kg.hasil || '', 6, 'maxlength="5000"'), { f: 'slHasil', full: true, hint: 'Opsional: jumlah peserta, hasil, keputusan.' }) +
        '</div></div>', 'Tandai selesai', function (m) {
          var tgl = k.v(m.root, 'slTgl');
          if (!tgl) throw new Error('Isi tanggal pelaksanaan.');
          return D().update('kegiatan', 'id=eq.' + kg.id, { status: 'terlaksana', tanggal: tgl, hasil: kosongkan(m.$('#slHasil').value) }).then(function () {
            k.toast('Kegiatan ditandai terlaksana.'); render(cur);
          });
        });
    }
    function formHasil(kg) {
      var k = K(), F = k.F;
      k.form('Ubah hasil kegiatan', '<div class="stack"><div><b>' + esc(kg.judul) + '</b></div>' +
        F('Hasil atau catatan', k.ta('slHasil', kg.hasil || '', 8, 'maxlength="5000"'), { f: 'slHasil', full: true }) + '</div>', 'Simpan', function (m) {
          return D().update('kegiatan', 'id=eq.' + kg.id, { hasil: kosongkan(m.$('#slHasil').value) }).then(function () { k.toast('Hasil tersimpan.'); render(cur); });
        });
    }
    function hapusKegiatan(kg) {
      return K().konfirmasi('Hapus kegiatan', 'Hapus "' + kg.judul + '"? Data ini tidak bisa dikembalikan.', 'Hapus', true).then(function (ok) {
        if (!ok) return;
        return D().remove('kegiatan', 'id=eq.' + kg.id).then(function () { K().toast('Kegiatan dihapus.'); render(cur); }, function (e) { K().toast(e.message || 'Gagal menghapus.'); });
      });
    }
    function gantiStatus(kg, status, judul, pesan, label) {
      return K().konfirmasi(judul, pesan, label, status === 'batal').then(function (ok) {
        if (!ok) return;
        return D().update('kegiatan', 'id=eq.' + kg.id, { status: status }).then(function () { render(cur); }, function (e) { K().toast(e.message || 'Gagal menyimpan.'); });
      });
    }
    function aksiKegiatan(list, e) {
      var b = e.target.closest('[data-a]');
      if (!b) return null;
      var kg = list.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
      return kg ? { a: b.getAttribute('data-a'), kg: kg } : null;
    }

    function vAgenda() {
      var mine = R, body = frame(), u = perluUnit(body);
      if (!u) return;
      body.innerHTML = '<div class="card"><div class="empty">Memuat…</div></div>';
      D().selectAll('kegiatan', 'select=*&unit_id=eq.' + u.id + '&order=tanggal.asc,jam.asc').then(function (keg) {
        if (mine !== R) return;
        var ag = keg.filter(function (x) { return x.status === 'agenda'; }), bt = keg.filter(function (x) { return x.status === 'batal'; });
        function baris(x, batal) {
          return '<div class="task"><div class="tg" style="width:96px"><b class="mono" style="font-size:12.5px">' + esc(K().tgl(x.tanggal)) + '</b></div>' +
            '<div class="tx"><b>' + esc(x.judul) + '</b><small>' + (esc(waktu(x)) || 'Waktu dan tempat belum diisi') + '</small>' + (x.deskripsi ? '<small>' + esc(x.deskripsi) + '</small>' : '') + '</div>' +
            '<div class="tside">' + (batal ? '<span class="pill p-late">Dibatalkan</span>' : hn(x.tanggal)) +
              (batal ? '<button class="btn xs" type="button" data-a="aktif" data-id="' + esc(x.id) + '">Aktifkan lagi</button>' :
                '<button class="btn xs lime" type="button" data-a="selesai" data-id="' + esc(x.id) + '">' + ic('check', 'i-s') + 'Selesai</button>' +
                '<button class="btn xs" type="button" data-a="ubah" data-id="' + esc(x.id) + '">Ubah</button>' +
                '<button class="btn xs ghost" type="button" data-a="batal" data-id="' + esc(x.id) + '">Batalkan</button>') +
              '<button class="btn xs ghost" type="button" data-a="hapus" data-id="' + esc(x.id) + '" aria-label="Hapus">' + ic('trash', 'i-s') + '</button></div></div>';
        }
        body.innerHTML = '<div class="card"><div class="card-h"><h2>Agenda kegiatan · ' + esc(u.nama) + '</h2><button class="btn lime sm" type="button" id="agTambah">' + ic('plus', 'i-s') + 'Tambah agenda</button></div>' +
          (ag.length ? ag.map(function (x) { return baris(x, false); }).join('') : '<div class="empty">Belum ada agenda. Tekan Tambah agenda.</div>') + '</div>' +
          (bt.length ? '<div class="card"><div class="card-h"><h2>Dibatalkan</h2></div>' + bt.map(function (x) { return baris(x, true); }).join('') + '</div>' : '');
        document.getElementById('agTambah').addEventListener('click', function () { formAgenda(u); });
        body.addEventListener('click', function (e) {
          var h = aksiKegiatan(keg, e);
          if (!h) return;
          if (h.a === 'selesai') formSelesai(h.kg);
          else if (h.a === 'ubah') formAgenda(u, h.kg);
          else if (h.a === 'batal') gantiStatus(h.kg, 'batal', 'Batalkan kegiatan', 'Batalkan "' + h.kg.judul + '"? Kegiatan tetap tersimpan di daftar Dibatalkan.', 'Batalkan kegiatan');
          else if (h.a === 'aktif') gantiStatus(h.kg, 'agenda', 'Aktifkan lagi', 'Kembalikan "' + h.kg.judul + '" ke daftar agenda?', 'Aktifkan');
          else if (h.a === 'hapus') hapusKegiatan(h.kg);
        });
      }).then(null, function (e) { gagal(body, e); });
    }

    /* ---------- info kegiatan terdekat (semua unit sejenis) ---------- */
    function vTerdekat() {
      var mine = R, body = frame(true), u = aktif();
      body.innerHTML = '<div class="card"><div class="empty">Memuat…</div></div>';
      var hariIni = K().iso();
      /* mendatang dan sudah lewat dibaca terpisah: bila ratusan agenda lama belum ditandai, yang mendatang tidak ikut terpotong batas baris */
      Promise.all([
        D().select('kegiatan', 'select=*&status=eq.agenda&tanggal=gte.' + hariIni + '&order=tanggal.asc,jam.asc&limit=500'),
        D().select('kegiatan', 'select=*&status=eq.agenda&tanggal=lt.' + hariIni + '&order=tanggal.desc,jam.desc&limit=30')
      ]).then(function (hasil) {
        if (mine !== R) return;
        var keg = hasil[0].concat(hasil[1]);
        var nama = {};
        (S.units || []).forEach(function (x) { nama[x.id] = x; });
        var satu = (terikat() || S.terdekat === 'satu') && u;
        var list = keg.filter(function (x) { return nama[x.unit_id] && (!satu || x.unit_id === u.id); });
        var lewat = list.filter(function (x) { return K().hari(x.tanggal) < 0; });
        var depan = list.filter(function (x) { return K().hari(x.tanggal) >= 0; });
        var G = [['Hari ini', 0, 0], ['Besok', 1, 1], ['Minggu ini', 2, 7], ['30 hari ke depan', 8, 30], ['Setelahnya', 31, 99999]];
        function item(x) {
          var un = nama[x.unit_id];
          return '<div class="task"><div class="tg" style="width:96px"><b class="mono" style="font-size:12.5px">' + esc(K().tgl(x.tanggal)) + '</b></div>' +
            '<div class="tx"><b>' + esc(x.judul) + '</b><small>' + (satu ? '' : esc(un.nama) + ' · ') + (esc(waktu(x)) || 'Waktu dan tempat belum diisi') + '</small></div>' +
            '<div class="tside">' + hn(x.tanggal) + (satu ? '' : '<button class="btn xs" type="button" data-buka="' + esc(x.unit_id) + '">Buka</button>') + '</div></div>';
        }
        var h = '<div class="card"><div class="card-h"><h2>Info kegiatan terdekat' + (terikat() && u ? ' · ' + esc(u.nama) : '') + '</h2>' + (terikat() ? '' : '<div class="chips" role="group" aria-label="Cakupan">' +
          '<button class="chip' + (!satu ? ' on' : '') + '" type="button" data-sc="semua">Semua ' + esc(LABEL[role]) + '</button>' +
          (u ? '<button class="chip' + (satu ? ' on' : '') + '" type="button" data-sc="satu">Hanya ' + esc(tampilNama(u)) + '</button>' : '') + '</div>') + '</div>' +
          (depan.length ? '' : '<div class="empty">Tidak ada agenda mendatang.</div>') + '</div>';
        G.forEach(function (g) {
          var l = depan.filter(function (x) { var d = K().hari(x.tanggal); return d >= g[1] && d <= g[2]; });
          if (l.length) h += '<div class="card"><div class="card-h"><h2>' + g[0] + '</h2><span class="hint">' + l.length + ' kegiatan</span></div>' + l.map(item).join('') + '</div>';
        });
        if (lewat.length) h += '<div class="card"><div class="card-h"><h2>Tanggal sudah lewat, belum ditandai</h2><span class="hint">Tandai selesai atau batalkan di menu Agenda</span></div>' + lewat.slice(0, 30).map(item).join('') + '</div>';
        body.innerHTML = h;
        body.addEventListener('click', function (e) {
          var sc = e.target.closest('[data-sc]'), bk = e.target.closest('[data-buka]');
          if (sc) { S.terdekat = sc.getAttribute('data-sc'); render('terdekat'); }
          if (bk) { setAktif(bk.getAttribute('data-buka')); location.hash = '#agenda'; }
        });
      }).then(null, function (e) { gagal(body, e); });
    }

    /* ---------- kegiatan terlaksana ---------- */
    function vTerlaksana() {
      var mine = R, body = frame(), u = perluUnit(body);
      if (!u) return;
      body.innerHTML = '<div class="card"><div class="empty">Memuat…</div></div>';
      Promise.all([
        D().selectAll('kegiatan', 'select=*&unit_id=eq.' + u.id + '&status=eq.terlaksana&order=tanggal.desc,jam.desc'),
        D().selectAll('dokumentasi', 'select=id,kegiatan_id&unit_id=eq.' + u.id)
      ]).then(function (r) {
        if (mine !== R) return;
        var keg = r[0], dok = r[1], per = {};
        dok.forEach(function (d) { if (d.kegiatan_id) per[d.kegiatan_id] = (per[d.kegiatan_id] || 0) + 1; });
        var tahun = []; keg.forEach(function (x) { var y = String(x.tanggal).slice(0, 4); if (tahun.indexOf(y) < 0) tahun.push(y); });
        if (S.tahun !== 'semua' && tahun.indexOf(S.tahun) < 0) S.tahun = tahun[0] || 'semua';
        var l = keg.filter(function (x) { return S.tahun === 'semua' || String(x.tanggal).slice(0, 4) === S.tahun; });
        body.innerHTML = '<div class="card"><div class="card-h"><h2>Kegiatan terlaksana · ' + esc(u.nama) + '</h2>' +
          (tahun.length > 1 ? '<div class="chips scroller" role="group" aria-label="Tahun">' + ['semua'].concat(tahun).map(function (y) {
            return '<button class="chip' + (S.tahun === y ? ' on' : '') + '" type="button" data-y="' + y + '">' + (y === 'semua' ? 'Semua tahun' : y) + '</button>'; }).join('') + '</div>' : '') + '</div>' +
          (l.length ? l.map(function (x) {
            return '<div class="task top-al"><div class="tg" style="width:96px"><b class="mono" style="font-size:12.5px">' + esc(K().tgl(x.tanggal)) + '</b></div>' +
              '<div class="tx"><b>' + esc(x.judul) + '</b><small>' + (esc(waktu(x)) || '') + '</small>' +
              (x.hasil ? '<small style="white-space:pre-wrap;color:var(--ink);margin-top:4px">' + esc(x.hasil) + '</small>' : '<small>Hasil belum dicatat.</small>') + '</div>' +
              '<div class="tside"><span class="pill p-done">' + (per[x.id] ? per[x.id] + ' dokumentasi' : 'Terlaksana') + '</span>' +
              '<button class="btn xs" type="button" data-a="hasil" data-id="' + esc(x.id) + '">Ubah hasil</button>' +
              '<button class="btn xs" type="button" data-a="dok" data-id="' + esc(x.id) + '">' + ic('photo', 'i-s') + 'Dokumentasi</button>' +
              '<button class="btn xs ghost" type="button" data-a="hapus" data-id="' + esc(x.id) + '" aria-label="Hapus">' + ic('trash', 'i-s') + '</button></div></div>';
          }).join('') : '<div class="empty">Belum ada kegiatan terlaksana. Tandai agenda yang sudah berlangsung dengan tombol Selesai di menu Agenda.</div>') + '</div>';
        body.addEventListener('click', function (e) {
          var y = e.target.closest('[data-y]');
          if (y) { S.tahun = y.getAttribute('data-y'); render('terlaksana'); return; }
          var h = aksiKegiatan(keg, e);
          if (!h) return;
          if (h.a === 'hasil') formHasil(h.kg);
          else if (h.a === 'hapus') hapusKegiatan(h.kg);
          else if (h.a === 'dok') { S.preKeg = h.kg.id; location.hash = '#dokumentasi'; }
        });
      }).then(null, function (e) { gagal(body, e); });
    }

    /* ---------- dokumentasi ---------- */
    function formDok(u, d, kegList, pre) {
      var k = K(), F = k.F, baru = !d;
      d = d || {};
      var awal = (Array.isArray(d.berkas) ? d.berkas : []).slice(), gone = {};
      var opsiKeg = [['', 'Tidak terkait kegiatan']].concat(kegList.map(function (x) { return [x.id, k.tgl(x.tanggal) + ' · ' + x.judul]; }));
      var m = k.form(baru ? 'Tambah dokumentasi · ' + u.nama : 'Ubah dokumentasi',
        '<div class="fgrid">' +
          F('Judul', k.inp('dkJudul', d.judul || '', 'maxlength="300" placeholder="mis. Dokumentasi Pengajian Akbar"'), { f: 'dkJudul', req: true, full: true }) +
          F('Tanggal', k.inp('dkTgl', d.tanggal ? k.iso(d.tanggal) : k.iso(), 'type="date"'), { f: 'dkTgl' }) +
          F('Kegiatan terkait', k.sel('dkKeg', opsiKeg, d.kegiatan_id || pre || ''), { f: 'dkKeg' }) +
          F('Keterangan', k.ta('dkKet', d.keterangan || '', 4, 'maxlength="5000"'), { f: 'dkKet', full: true }) +
          F('Tautan (opsional)', k.inp('dkLink', d.tautan || '', 'type="url" maxlength="500" placeholder="https://… (Google Drive, YouTube, dan lain-lain)"'), { f: 'dkLink', full: true }) +
          '<div class="field full" id="dkAda"></div>' +
          F('Tambah foto atau PDF (maks 8)', '<input class="in" id="dkFile" type="file" accept="image/png,image/jpeg,application/pdf" multiple>', { f: 'dkFile', full: true, hint: 'Foto dikecilkan otomatis. PDF maksimal 8 MB.' }) +
        '</div>', baru ? 'Simpan' : 'Simpan perubahan', function (mm) {
          var judul = k.v(mm.root, 'dkJudul'), link = k.v(mm.root, 'dkLink');
          if (!judul) throw new Error('Isi judul dokumentasi.');
          if (link && !k.aman(link)) throw new Error('Tautan harus diawali http:// atau https://');
          var files = mm.$('#dkFile').files;
          return k.unggah(role + '/' + u.id, files).then(function (baruFile) {
            var keep = awal.filter(function (b) { return !gone[b.path]; });
            var rec = { judul: judul, tanggal: k.v(mm.root, 'dkTgl') || null, kegiatan_id: k.v(mm.root, 'dkKeg') || null, keterangan: kosongkan(mm.$('#dkKet').value), tautan: link || null, berkas: keep.concat(baruFile) };
            var job = baru ? D().insert('dokumentasi', Object.assign({ unit_id: u.id }, rec)) : D().update('dokumentasi', 'id=eq.' + d.id, rec);
            return job.then(function () {
              var buang = awal.filter(function (a) { return gone[a.path]; }).map(function (a) { return a.path; });
              if (buang.length) D().removeFile('berkas', buang);
              S.preKeg = '';
              k.toast('Dokumentasi tersimpan.');
              render(cur);
            }, function (e) {
              if (baruFile.length) D().removeFile('berkas', baruFile.map(function (b) { return b.path; }));
              throw e;
            });
          });
        });
      var ada = m.$('#dkAda');
      ada.innerHTML = awal.length ? '<label>Berkas tersimpan (hilangkan centang untuk menghapus)</label>' + awal.map(function (b, i) {
        return '<label class="chk"><input type="checkbox" data-i="' + i + '" checked> ' + esc(b.nama || 'Berkas') + '</label>'; }).join('') : '';
      ada.addEventListener('change', function (e) {
        var c = e.target.closest('[data-i]');
        if (!c) return;
        var b = awal[Number(c.getAttribute('data-i'))];
        if (b) gone[b.path] = !c.checked;
      });
    }

    function vDokumentasi() {
      var mine = R, body = frame(), u = perluUnit(body);
      if (!u) return;
      body.innerHTML = '<div class="card"><div class="empty">Memuat…</div></div>';
      Promise.all([
        D().selectAll('dokumentasi', 'select=*&unit_id=eq.' + u.id + '&order=tanggal.desc.nullslast,dibuat.desc'),
        D().selectAll('kegiatan', 'select=id,judul,tanggal,status&unit_id=eq.' + u.id + '&status=neq.batal&order=tanggal.desc')
      ]).then(function (r) {
        if (mine !== R) return;
        var dok = r[0], keg = r[1], kn = {};
        keg.forEach(function (x) { kn[x.id] = x; });
        body.innerHTML = '<div class="card"><div class="card-h"><h2>Dokumentasi · ' + esc(u.nama) + '</h2><button class="btn lime sm" type="button" id="dkTambah">' + ic('plus', 'i-s') + 'Tambah dokumentasi</button></div>' +
          (dok.length ? dok.map(function (d) {
            var b = Array.isArray(d.berkas) ? d.berkas : [], kg = d.kegiatan_id ? kn[d.kegiatan_id] : null;
            return '<div class="task top-al"><div class="tx"><b>' + esc(d.judul) + '</b>' +
              '<small>' + esc(d.tanggal ? K().tglPanjang(d.tanggal) : 'Tanpa tanggal') + (kg ? ' · ' + esc(kg.judul) : '') + '</small>' +
              (d.keterangan ? '<small style="white-space:pre-wrap;color:var(--ink);margin-top:4px">' + esc(d.keterangan) + '</small>' : '') +
              (K().aman(d.tautan) ? '<small><a class="dk-lnk" href="' + esc(d.tautan) + '" target="_blank" rel="noopener">' + esc(d.tautan) + '</a></small>' : '') +
              (b.length ? '<div class="dk-th" data-th="' + esc(d.id) + '">' + b.slice(0, 4).map(function () { return '<span class="dk-ph"></span>'; }).join('') + '</div>' : '') + '</div>' +
              '<div class="tside">' + (b.length ? '<button class="btn xs" type="button" data-a="lihat" data-id="' + esc(d.id) + '">' + ic('photo', 'i-s') + b.length + ' berkas</button>' : '') +
              '<button class="btn xs" type="button" data-a="ubah" data-id="' + esc(d.id) + '">Ubah</button>' +
              '<button class="btn xs ghost" type="button" data-a="hapus" data-id="' + esc(d.id) + '" aria-label="Hapus">' + ic('trash', 'i-s') + '</button></div></div>';
          }).join('') : '<div class="empty">Belum ada dokumentasi. Tambahkan foto atau tautan kegiatan.</div>') + '</div>';
        document.getElementById('dkTambah').addEventListener('click', function () { formDok(u, null, keg, S.preKeg); });
        if (S.preKeg) { var p = S.preKeg; S.preKeg = ''; formDok(u, null, keg, p); }
        thumbs(body, dok);
        body.addEventListener('click', function (e) {
          var b = e.target.closest('[data-a]');
          if (!b) return;
          var d = dok.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
          if (!d) return;
          var a = b.getAttribute('data-a');
          if (a === 'lihat') K().galeri(d.judul, d.berkas || []);
          else if (a === 'ubah') formDok(u, d, keg);
          else if (a === 'hapus') {
            K().konfirmasi('Hapus dokumentasi', 'Hapus "' + d.judul + '" beserta foto dan berkasnya? Tidak bisa dikembalikan.', 'Hapus', true).then(function (ok) {
              if (!ok) return;
              D().remove('dokumentasi', 'id=eq.' + d.id).then(function () {
                var ps = (d.berkas || []).map(function (x) { return x.path; });
                if (ps.length) D().removeFile('berkas', ps);
                K().toast('Dokumentasi dihapus.'); render(cur);
              }, function (er) { K().toast(er.message || 'Gagal menghapus.'); });
            });
          }
        });
      }).then(null, function (e) { gagal(body, e); });
    }

    /* gambar kecil di daftar dokumentasi (alamat sementara dari storage) */
    function thumbs(root, dok) {
      var paths = [];
      dok.forEach(function (d) { (d.berkas || []).slice(0, 4).forEach(function (b) { paths.push(b.path); }); });
      if (!paths.length) return;
      D().signed('berkas', paths.slice(0, 80)).then(function (u) {
        dok.forEach(function (d) {
          var box = root.querySelector('[data-th="' + d.id + '"]');
          if (!box) return;
          box.innerHTML = (d.berkas || []).slice(0, 4).map(function (b) {
            var url = u[b.path];
            if (!url) return '<span class="dk-ph"></span>';
            return b.tipe === 'application/pdf' ? '<a class="dk-pdf" target="_blank" rel="noopener" href="' + esc(url) + '">PDF</a>'
              : '<a href="' + esc(url) + '" target="_blank" rel="noopener"><img src="' + esc(url) + '" alt="' + esc(b.nama || 'Foto') + '" loading="lazy"></a>';
          }).join('');
        });
      });
    }

    /* ---------- surat masuk untuk unit ----------
       Surat masuk dicatat Sekretaris lalu diarahkan ke unit. Surat berhenti di unit tujuan setelah unit menerimanya.
       Akun peran ini melihat surat yang ditujukan ke unit sejenis (fungsi database surat_masuk_unit_saya). */
    function tglMs(t) {
      var n = Number(t);
      return n ? new Date(n).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
    }
    function tujuanSaya(x) { return (Array.isArray(x.tujuan) ? x.tujuan : []).filter(function (t) { return t && t.jenis === role; }); }
    function vMasuk() {
      var mine = R, body = frame(), u = aktif();
      body.innerHTML = '<div class="card"><div class="empty">Memuat surat masuk…</div></div>';
      D().rpc('surat_masuk_unit_saya', { p_peran: role }).then(function (rows) {
        if (mine !== R) return;
        rows = Array.isArray(rows) ? rows : [];
        var semua = !terikat() && (!u || !!S.mSemua);
        var list = rows.filter(function (x) { return semua || tujuanSaya(x).some(function (t) { return t.id === u.id; }); });
        var belum = list.filter(function (x) { return tujuanSaya(x).some(function (t) { return !t.done && (semua || t.id === u.id); }); }).length;
        body.innerHTML = '<div class="card"><div class="card-h"><h2>Surat masuk' + (u && !semua ? ' · ' + esc(u.nama) : '') + '</h2>' +
          (u && !terikat() ? '<button class="btn ghost sm" type="button" id="msSemua">' + (semua ? 'Hanya ' + esc(tampilNama(u)) : 'Semua ' + esc(LABEL[role])) + '</button>' : '') + '</div>' +
          '<div class="card-b"><p class="hint" style="margin:0">Surat yang diarahkan Sekretaris ke ' + (role === 'majelis' ? 'Majelis dan lembaga' : esc(LABEL[role])) + '. ' +
          (belum ? belum + ' surat belum dicatat diterima.' : 'Semua surat sudah diterima.') + ' Surat berhenti di sini setelah diterima; Sekretaris tetap melihat statusnya.' +
          (rows.length >= 200 ? ' Yang tampil 200 surat terbaru; surat yang lebih lama tetap tersimpan.' : '') + '</p></div>' +
          (list.length ? list.map(function (x) {
            var t = tujuanSaya(x), mereka = u && !semua ? t.filter(function (z) { return z.id === u.id; }) : t;
            var sudah = mereka.filter(function (z) { return z.done; }).length;
            var pill = sudah === mereka.length ? '<span class="pill p-done">Diterima</span>' : '<span class="pill p-wait">Belum diterima' + (mereka.length > 1 ? ' · ' + sudah + '/' + mereka.length : '') + '</span>';
            return '<div class="task top-al"><div class="tx"><b>' + esc(x.perihal || '(tanpa perihal)') + '</b>' +
              '<small>' + esc(x.ent || '-') + (x.no ? ' · ' + esc(x.no) : '') + ' · diterima PCM ' + esc(tglMs(x.t)) + '</small>' +
              '<small>Untuk: ' + esc(t.map(function (z) { return z.n; }).join(', ')) + '</small></div>' +
              '<div class="tside">' + pill + '<button class="btn xs" type="button" data-id="' + esc(x.id) + '">Detail</button></div></div>';
          }).join('') : '<div class="empty">' + (rows.length ? 'Tidak ada surat untuk ' + esc(u ? u.nama : LABEL[role]) + '.' : 'Belum ada surat masuk yang diarahkan ke ' + esc(LABEL[role]) + '.') + '</div>') + '</div>';
        var bs = document.getElementById('msSemua');
        if (bs) bs.addEventListener('click', function () { S.mSemua = !S.mSemua; vMasuk(); });
        body.addEventListener('click', function (e) {
          var b = e.target.closest('[data-id]');
          if (b) bukaMasuk(b.getAttribute('data-id'));
        });
      }).then(null, function (e) { gagal(body, e); });
    }
    function bukaMasuk(id) {
      var k = K();
      var md = k.modal('Surat masuk', '<div id="msBody"><div class="empty">Memuat…</div></div>', '<button class="btn" type="button" data-close>Tutup</button>', false);
      function baris(l, v) { return v ? '<div><div class="hint">' + esc(l) + '</div><div style="overflow-wrap:anywhere;white-space:pre-wrap">' + esc(v) + '</div></div>' : ''; }
      D().rpc('surat_masuk_unit_rincian', { p_id: id, p_peran: role }).then(function (x) {
        var box = md.$('#msBody');
        if (!box) return;
        if (!x || !x.id) { box.innerHTML = '<div class="empty">Surat tidak ditemukan atau bukan untuk ' + esc(LABEL[role]) + '.</div>'; return; }
        var tj = Array.isArray(x.tujuan) ? x.tujuan : [], mereka = tj.filter(function (t) { return t.jenis === role; });
        var log = Array.isArray(x.log) ? x.log : [];
        box.innerHTML = '<div class="stack">' +
          '<div><b>' + esc(x.perihal || '(tanpa perihal)') + '</b></div>' +
          baris('Pengirim', x.ent) + baris('Nomor surat', x.no) + baris('Tanggal surat', tglMs(x.tglSurat)) + baris('Diterima PCM', tglMs(x.t)) +
          baris('Ditujukan kepada', x.kepada) + baris('Lampiran', Number(x.lamp) ? x.lamp + ' lembar' : '') + baris('Ringkasan', x.ring) + baris('Isi surat', x.isi) +
          '<div><div class="hint">Unit tujuan</div>' + tj.map(function (t) {
            return '<div class="task"><div class="tx"><b>' + esc(t.n) + '</b><small>' + (t.done ? 'Sudah diterima ' + esc(tglMs(t.t)) : 'Belum diterima') + '</small></div>' +
              (!t.done && t.jenis === role && x.status === 'diteruskan' && (!terikat() || t.id === terikat()) ? '<button class="btn xs lime" type="button" data-terima="' + esc(t.id) + '">Terima</button>' : '') + '</div>';
          }).join('') + '</div>' +
          (Array.isArray(x.scans) && x.scans.length ? '<div><button class="btn sm" type="button" id="msScan">' + ic('cam', 'i-s') + 'Lihat scan (' + x.scans.length + ' halaman)</button></div>' : '') +
          (log.length ? '<div><div class="hint">Riwayat</div>' + log.map(function (l) {
            var d = Number(l.t);
            return '<div style="margin-top:6px"><span class="hint">' + esc(d ? new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '') + '</span><br><b>' + esc(l.aksi || '') + '</b>' + (l.cat ? '<br><span class="hint">' + esc(l.cat) + '</span>' : '') + '</div>';
          }).join('') + '</div>' : '') + '</div>';
        var bs = md.$('#msScan');
        if (bs) bs.addEventListener('click', function () {
          k.galeri('Scan surat ' + (x.no || ''), x.scans.map(function (p, i) { return { path: p, nama: 'Halaman ' + (i + 1), tipe: 'image/jpeg' }; }), 'scan');
        });
        [].forEach.call(md.root.querySelectorAll('[data-terima]'), function (b) {
          b.addEventListener('click', function () {
            var t = mereka.filter(function (z) { return z.id === b.getAttribute('data-terima'); })[0];
            k.konfirmasi('Terima surat?', 'Catat bahwa ' + (t ? t.n : 'unit ini') + ' sudah menerima surat ini. Setelah itu surat berhenti di sini.', 'Terima').then(function (ya) {
              if (!ya) return;
              b.disabled = true;
              D().rpc('surat_masuk_terima', { p_id: x.id, p_unit: b.getAttribute('data-terima') }).then(function () {
                md.close(); k.toast('Surat diterima.'); render(cur);
              }, function (er) { b.disabled = false; k.toast((er && er.message) || 'Gagal, coba lagi.'); });
            });
          });
        });
      }).then(null, function (e) {
        var box = md.$('#msBody');
        if (box) box.innerHTML = '<div class="empty">Surat belum bisa dimuat: ' + esc((e && e.message) || 'periksa koneksi internet.') + '</div>';
      });
    }

    /* ---------- aset (AUM, PRM, dan ORTOM) ---------- */
    function vAset() {
      var body = frame(), u = perluUnit(body);
      if (!u) return;
      PCM.aset.view(body, ctx, { unit: u, peran: role, nama: asalOf(u), K: K(), D: D(), refreshUnit: function () { render(cur); } });
    }

    /* ---------- Tambah Aset khusus Majelis Pendayagunaan Wakaf ---------- */
    function vAsetWakaf() {
      var body = frame(), u = perluUnit(body);
      if (!u) return;
      if (S.wakaf.indexOf(u.id) < 0) {
        body.innerHTML = '<div class="card"><div class="empty">Menu Tambah Aset hanya untuk Majelis Pendayagunaan Wakaf. Pilih Majelis Pendayagunaan Wakaf di kartu Dashboard.</div></div>';
        return;
      }
      PCM.aset.view(body, ctx, { unit: u, peran: 'majelis', nama: asalOf(u), K: K(), D: D(), refreshUnit: function () { render(cur); } });
    }

    var VIEWS = {
      dashboard: vDash, surat: vSurat, masuk: vMasuk, sejarah: vSejarah, profil: vProfil, struktur: vStruktur, agenda: vAgenda,
      terdekat: vTerdekat, terlaksana: vTerlaksana, dokumentasi: vDokumentasi, aset: vAset, asetwakaf: vAsetWakaf
    };
    function render(id) {
      cur = id;
      R++;
      if (terikat() && !aktif()) {
        host.innerHTML = '<div class="card"><div class="empty">Unit untuk akun ini tidak ditemukan atau sudah dinonaktifkan. Hubungi Admin PCM.</div></div>';
        return;
      }
      (VIEWS[id] || vDash)();
    }

    /* menu: yang bertanda bar tampil di menu bawah HP (maks 5); sisanya hanya di menu garis tiga */
    var nav = [
      { id: 'dashboard', t: 'Dashboard', s: 'Beranda', i: 'home', bar: true },
      { id: 'surat', t: 'Buat Surat', s: 'Surat', i: 'doc', bar: true },
      { id: 'masuk', t: 'Surat Masuk', s: 'Masuk', i: 'inbox', bar: true }
    ];
    if (punyaAset) nav.push({ id: 'aset', t: 'Aset', s: 'Aset', i: 'box', bar: true });
    nav.push(
      { id: 'sejarah', t: 'Sejarah', s: 'Sejarah', i: 'book' },
      { id: 'profil', t: 'Profil', s: 'Profil', i: 'user' },
      { id: 'struktur', t: 'Struktur', s: 'Struktur', i: 'tree' },
      { id: 'agenda', t: 'Agenda Kegiatan', s: 'Agenda', i: 'cal', bar: !punyaAset },
      { id: 'terdekat', t: 'Info Kegiatan Terdekat', s: 'Terdekat', i: 'clock' },
      { id: 'terlaksana', t: 'Kegiatan Terlaksana', s: 'Terlaksana', i: 'check' },
      { id: 'dokumentasi', t: 'Dokumentasi', s: 'Dokumen', i: 'photo', bar: true },
      { id: 'kasbon', t: 'Kas Bon', s: 'Kas bon', i: 'receipt' }
    );
    /* paling bawah: hanya untuk Majelis Pendayagunaan Wakaf; tampil() dibaca dashboard.js tiap menu digambar */
    if (role === 'majelis') nav.push({ id: 'asetwakaf', t: 'Tambah Aset', s: 'Tambah Aset', i: 'plus', tampil: wakafAktif });

    /* pasang menu Aset AUM bila database menjawab boleh (Majelis induk, Majelis Wakaf, dan Superadmin) */
    function siapAsetAum() {
      return PCM.asetAum.boleh(D()).then(function (ya) {
        if (!ya) return;
        for (var i = 0; i < nav.length; i++) if (nav[i].id === 'asetaum') return;
        var at = 0;
        nav.forEach(function (m, i) { if (m.id === 'masuk') at = i + 1; if (m.id === 'agenda' && role === 'majelis') m.bar = false; });
        /* di panel AUM menu bawah HP sudah penuh (lima): Aset AUM hanya di menu garis tiga */
        nav.splice(at, 0, { id: 'asetaum', t: 'Aset AUM', s: 'Aset AUM', i: 'building', bar: role === 'majelis' });
      });
    }

    return {
      nav: nav,
      /* dipanggil dashboard.js sebelum menu digambar: pasang menu yang hanya berlaku bagi akun tertentu (Aset AUM, Tambah Aset Wakaf) */
      siap: function (p) {
        var kerja = [];
        /* unit berfitur aset_unit (Majelis Pendayagunaan Wakaf) yang boleh dibuka akun ini; gagal berarti menu Tambah Aset tidak dipasang */
        if (role === 'majelis') {
          S.unitAkun = p && p.unit ? String(p.unit) : '';
          kerja.push(D().rpc('unit_fitur_saya', { p_fitur: 'aset_unit' }).then(function (r) { S.wakaf = Array.isArray(r) ? r.map(String) : []; }, function () { S.wakaf = []; }));
        }
        /* panel Majelis: semua akun Majelis bertanya (hanya induk dan Wakaf yang lolos). Panel AUM: hanya Superadmin, akun AUM biasa tidak bertanya ke database */
        if (PCM.asetAum && (role === 'majelis' || (role === 'aum' && p && p.role === 'admin'))) kerja.push(siapAsetAum());
        return kerja.length ? Promise.all(kerja) : null;
      },
      view: function (id, el, c) {
        host = el; ctx = c; cur = id;
        var mine = ++R;
        if (id === 'kasbon') { PCM.kasbon.view(el, c); return; }
        if (id === 'asetaum') { PCM.asetAum.view(el, c); return; }
        if (S.units) { render(id); return; }
        el.innerHTML = '<div class="card"><div class="empty">Memuat daftar ' + c.esc(LABEL[role]) + '…</div></div>';
        muatUnit().then(function () { if (mine === R) render(id); }, function (e) {
          if (mine !== R) return;
          el.innerHTML = '<div class="card"><div class="empty" role="alert">Daftar ' + c.esc(LABEL[role]) + ' belum bisa dimuat: ' + c.esc(e.message || 'periksa koneksi internet.') +
            '<div style="margin-top:10px"><button class="btn sm" type="button" data-retry>Coba lagi</button></div></div></div>';
          var b = el.querySelector('[data-retry]');
          if (b) b.addEventListener('click', function () { PCM.panels[role].view(id, el, c); });
        });
      }
    };
  }

  ['majelis', 'prm', 'ortom', 'aum'].forEach(function (r) { PCM.panels[r] = buat(r); });
})();
