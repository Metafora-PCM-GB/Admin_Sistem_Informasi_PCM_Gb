/* Buat surat keluar dari halaman peran (dipakai ke-6 peran). Surat masuk ke tabel surat_keluar yang sama dengan aplikasi Admin,
   lewat fungsi database buat_surat_peran: statusnya "menunggu ACC" dan nomornya kosong. Nomor terbit saat Superadmin menyetujui
   di aplikasi Admin, jadi nomor tidak bisa bentrok. Khusus akun Sekretaris (tempat persuratan) dan Superadmin (hak atas semua peran): surat buatannya boleh disetujui
   sendiri (ACC mandiri) lewat acc_mandiri atau lewat opsi accMandiri saat membuat surat; bila Sekretaris yang menerbitkan, Superadmin diberi notifikasi di aplikasi Admin. Ketentuan isi surat yang lebih rinci menyusul; jenis, kode, dan pokok masalah
   memakai daftar yang sama dengan aplikasi Admin (shared/master.js).
   Draft: surat bisa disimpan sebagai draft di server (status draft, belum ada notifikasi) lalu dilanjutkan. Bila Superadmin meminta revisi
   (status perlu_revisi, ada catatan), pembuat memperbaiki lewat form yang sama lalu mengajukan ulang. */
(function () {
  'use strict';
  var PCM = window.PCM;

  var ST = {
    draft: ['Draft', 'p-wait'], perlu_revisi: ['Perlu revisi', 'p-late'],
    menunggu_acc: ['Menunggu ACC', 'p-wait'], ditolak: ['Ditolak', 'p-late'], dikirim_staf: ['Menunggu cetak', 'p-proc'],
    dicetak: ['Dicetak & TTD', 'p-proc'], discan: ['Discan · siap kirim', 'p-proc'], dikirim: ['Dalam pengiriman', 'p-proc'], diterima: ['Diterima tujuan', 'p-done']
  };
  var IDLE = /\[[^\]]*\]/;

  /* opts: { asal: teks pengirim bawaan, asalList: [nama] untuk saran, asalKunci: true mengunci kolom Dari (akun unit), kunci: gambar ulang saat unit berganti } */
  function view(el, ctx, opts) {
    opts = opts || {};
    var K = PCM.kit, M = PCM.master, esc = ctx.esc, ic = ctx.ic, F = K.F;
    /* daftar Jenis surat diatur Superadmin (tabel templat_surat): tunggu sampai terbaca sekali, lalu gambar form */
    if (!M.tplSiap && M.muatTpl) {
      el.innerHTML = '<div class="empty" data-tplwait>Memuat…</div>';
      M.muatTpl().then(function () { if (el.querySelector('[data-tplwait]')) view(el, ctx, opts); });
      return;
    }
    var tplNames = M.namaTpl ? M.namaTpl() : Object.keys(M.TPL);
    var tplAwal = tplNames.indexOf('Undangan') >= 0 ? 'Undangan' : (tplNames[0] || 'Bebas');
    /* pilihan Ditandatangani dikelompokkan: dua penandatangan lalu satu penandatangan (daftarnya di shared/master.js) */
    function ttdSel(id, val) {
      return '<select class="in" id="' + id + '">' + [[2, 'Dua tanda tangan'], [1, 'Satu tanda tangan']].map(function (g) {
        return '<optgroup label="' + g[1] + '">' + M.TTD.filter(function (t) { return t[2].length === g[0]; }).map(function (t) {
          return '<option value="' + esc(t[0]) + '"' + (t[0] === val ? ' selected' : '') + '>' + esc(t[1]) + '</option>';
        }).join('') + '</optgroup>';
      }).join('') + '</select>';
    }
    function ttdLabel(k) {
      for (var i = 0; i < M.TTD.length; i++) if (M.TTD[i][0] === k) return M.TTD[i][1];
      return M.TTD[0][1];
    }
    var lastTpl = '', editing = null; /* editing: surat sendiri yang sedang diubah ({ id, status, revisi }) */
    /* ACC mandiri hanya untuk akun Sekretaris dan Superadmin (Superadmin punya hak atas semua peran, jadi tombolnya ada di keenam panel).
       Surat Superadmin terbit lewat jalur Admin: tanpa notifikasi ke dirinya sendiri dan tanpa kabar Telegram. */
    var sup = !!(ctx.p && ctx.p.role === 'admin');
    var mandiri = ctx.role === 'sekretaris' || sup;

    el.innerHTML =
      '<div class="card"><div class="card-h"><h2>Buat surat keluar</h2></div><div class="card-b stack">' +
        '<p class="hint" style="margin:0">' + (sup
          ? 'Sebagai Superadmin, surat yang Anda buat langsung disetujui (ACC mandiri): nomor terbit, lalu Sekretaris mencetak, menandatangani, memindai, mengirim, dan mencatat bukti terimanya. Anda tidak perlu menyetujuinya lagi di aplikasi Admin; posisinya bisa dipantau di menu Surat Keluar aplikasi Admin.'
          : mandiri
          ? 'Sebagai Sekretaris, surat yang Anda buat langsung disetujui sendiri (ACC mandiri): nomor terbit dan surat siap dicetak, ditandatangani, discan, dikirim, dan dicatat bukti terimanya. Superadmin otomatis mendapat notifikasi di aplikasi Admin.'
          : 'Surat dikirim ke Superadmin untuk disetujui (ACC), lalu bernomor dan diproses Sekretaris (dicetak, ditandatangani, discan, dikirim, dan dicatat bukti terimanya). Nomor surat terbit setelah disetujui.') +
          ' Isian tersimpan otomatis di perangkat ini sampai surat terkirim. Tekan Simpan draft untuk menyimpannya di akun supaya bisa dilanjutkan nanti dari daftar "Surat yang saya buat". Bila Superadmin meminta revisi, catatannya muncul di daftar itu: perbaiki surat lalu ajukan lagi. Surat yang belum disetujui masih bisa dihapus.</p>' +
        '<div class="lg-err" id="srErr" role="alert" hidden></div>' +
        '<div class="reading neutral" id="srEdit" hidden style="flex-wrap:wrap"></div>' +
        '<div class="fgrid">' +
          F('Jenis surat', K.sel('srTpl', tplNames, tplAwal), { f: 'srTpl', req: true }) +
          F('Tanggal surat', K.inp('srTgl', K.iso(), 'type="date"'), { f: 'srTgl', id: 'srTgl', req: true }) +
          F('Kelompok tujuan', K.sel('srKat', M.KATS, 'PRM'), { f: 'srKat' }) +
          F('Tujuan surat', K.inp('srEnt', '', 'list="srEntList" autocomplete="off" placeholder="mis. PRM Semanding"'), { f: 'srEnt', req: true }) +
          '<datalist id="srEntList"></datalist>' +
          F('Perihal', K.inp('srPer', '', 'maxlength="300" placeholder="mis. Undangan Pengajian Akbar"'), { f: 'srPer', req: true, full: true }) +
          F('Dari (pengirim surat)', K.inp('srAsal', opts.asal || '', 'maxlength="200" list="srAsalList" autocomplete="off" placeholder="mis. PRM Wero"' + (opts.asalKunci ? ' readonly' : '')), { f: 'srAsal', hint: opts.asalKunci ? 'Terkunci: surat selalu atas nama unit akun ini.' : 'Dicatat di surat sebagai asal pengajuan.' }) +
          '<datalist id="srAsalList">' + (opts.asalList || []).map(function (a) { return '<option value="' + esc(a) + '">'; }).join('') + '</datalist>' +
          F('Lampiran (lembar)', K.inp('srLamp', '0', 'type="number" min="0" max="999" inputmode="numeric"'), { f: 'srLamp' }) +
          F('Kode QR validasi', K.sel('srQr', [['ya', 'Dengan QR'], ['tidak', 'Tanpa QR']], 'ya'), { f: 'srQr', hint: 'Dengan QR: kode untuk memeriksa keaslian surat tercetak di bawah tanda tangan. Sekretaris masih bisa mengganti saat mencetak.' }) +
          F('Isi surat', K.ta('srIsi', '', 11, 'maxlength="20000"'), { f: 'srIsi', full: true, hint: 'Bagian dalam tanda [ ] adalah isian yang harus diganti.' }) +
          F('Catatan untuk Admin (tidak tercetak)', K.inp('srCat', '', 'maxlength="1000" placeholder="mis. mohon diproses sebelum hari Jumat"'), { f: 'srCat', full: true }) +
        '</div>' +
        '<details class="adv"><summary>Pengaturan nomor dan tanda tangan</summary><div class="fgrid" style="margin-top:12px">' +
          F('Kode khusus', K.sel('srKode', M.KODE_KHUSUS, ''), { f: 'srKode' }) +
          F('Pokok masalah', K.sel('srMas', M.MASALAH.map(function (m) { return [m[0], m[0] + ' · ' + m[1]]; }), 'A'), { f: 'srMas' }) +
          F('Ditandatangani', ttdSel('srTtd', 'ketua'), { f: 'srTtd', hint: 'Yang tercetak di surat hanya penandatangan yang dipilih, beserta stempel.' }) +
        '</div></details>' +
        '<div class="toolbar">' +
          '<button class="btn" type="button" id="srDraf">' + ic('doc', 'i-s') + 'Simpan draft</button>' +
          (mandiri ? '<button class="btn lime big" type="button" id="srAcc">' + ic('check', 'i-s') + 'ACC mandiri &amp; terbitkan</button>'
            : '<button class="btn lime big" type="button" id="srKirim">' + ic('send', 'i-s') + 'Kirim untuk disetujui</button>') +
          '<button class="btn ghost" type="button" id="srKosong" hidden>Kosongkan form</button>' +
          '<span class="hint" id="srOk" role="status"></span></div>' +
      '</div></div>' +
      '<div class="card"><div class="card-h"><h2>Surat yang saya buat</h2><button class="btn ghost sm" type="button" id="srMuat">Muat ulang</button></div><div id="srList"><div class="empty">Memuat…</div></div></div>';

    var $ = function (id) { return document.getElementById(id); };
    var err = $('srErr');
    function tampil(m) { err.textContent = m || ''; err.hidden = !m; if (m) err.scrollIntoView({ block: 'nearest' }); }

    function isiTpl() {
      var t = M.TPL[$('srTpl').value] || M.TPL.Bebas;
      $('srKode').value = t.kode || '';
      $('srMas').value = t.masalah || 'A';
      var cur = $('srIsi').value.trim();
      var prev = lastTpl ? (M.TPL[lastTpl] || {}).isi || '' : '';
      if (!cur || cur === prev.trim()) $('srIsi').value = t.isi || '';
      lastTpl = $('srTpl').value;
      if (t.judul) $('srPer').placeholder = 'mis. ' + t.judul.toLowerCase();
    }
    function isiSaran() {
      var l = M.MASTER[$('srKat').value] || [];
      $('srEntList').innerHTML = l.map(function (a) { return '<option value="' + esc(a) + '">'; }).join('');
    }
    function tglInfo() {
      var d = $('srTgl').value;
      var h = d ? K.hijri(K.fromIso(d)) : '';
      var f = $('f_srTgl').querySelector('.hint');
      if (!f) { f = document.createElement('span'); f.className = 'hint'; $('f_srTgl').appendChild(f); }
      f.textContent = h ? 'Hijriah: ' + h : '';
    }
    $('srTpl').addEventListener('change', isiTpl);
    $('srKat').addEventListener('change', isiSaran);
    $('srTgl').addEventListener('change', tglInfo);
    isiTpl(); isiSaran(); tglInfo();

    /* ---------- draf otomatis: isian form disimpan di perangkat (per akun dan peran) supaya tidak hilang bila halaman tertutup ---------- */
    var DKEY = 'pcm-draf-surat:' + ((ctx.p && (ctx.p.id || ctx.p.email)) || '-') + ':' + (ctx.role || '');
    var FIELDS = ['srTpl', 'srTgl', 'srKat', 'srEnt', 'srPer', 'srAsal', 'srLamp', 'srIsi', 'srCat', 'srKode', 'srMas', 'srTtd', 'srQr'];
    var tDraf = null;
    function bacaDraf() {
      try {
        var d = JSON.parse(localStorage.getItem(DKEY) || 'null');
        if (d && d.v && Date.now() - d.t < 30 * 864e5) return d;
      } catch (e) {}
      return null;
    }
    function hapusDraf() { clearTimeout(tDraf); try { localStorage.removeItem(DKEY); } catch (e) {} $('srKosong').hidden = true; }
    function simpanDrafSekarang() {
      clearTimeout(tDraf);
      if (!$('srPer') || editing) return;
      var v = {};
      FIELDS.forEach(function (f) { v[f] = $(f).value; });
      var t = M.TPL[v.srTpl] || M.TPL.Bebas;
      var kosong = !v.srPer.trim() && !v.srEnt.trim() && !v.srCat.trim() && v.srIsi.trim() === (t.isi || '').trim();
      try { if (kosong) localStorage.removeItem(DKEY); else localStorage.setItem(DKEY, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {}
      $('srKosong').hidden = kosong;
    }
    function simpanDraf() { clearTimeout(tDraf); tDraf = setTimeout(simpanDrafSekarang, 400); }
    FIELDS.forEach(function (f) { $(f).addEventListener('input', simpanDraf); $(f).addEventListener('change', simpanDraf); });
    if (PCM.surat._ph) window.removeEventListener('pagehide', PCM.surat._ph);
    PCM.surat._ph = simpanDrafSekarang;
    window.addEventListener('pagehide', simpanDrafSekarang);

    function pulihkan(d) {
      FIELDS.forEach(function (f) {
        var n = $(f), val = d.v[f];
        if (val == null || (f === 'srTgl' && val < K.iso())) return; /* tanggal lampau tidak dipulihkan: surat selalu bertanggal hari ini atau sesudahnya */
        if (n.tagName === 'SELECT' && !Array.prototype.some.call(n.options, function (o) { return o.value === val; })) return;
        n.value = val;
      });
      lastTpl = $('srTpl').value; isiSaran(); tglInfo();
      $('srOk').textContent = 'Draf dipulihkan (disimpan ' + new Date(d.t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ').';
      $('srKosong').hidden = false;
    }
    function resetForm() {
      $('srPer').value = ''; $('srEnt').value = ''; $('srCat').value = ''; $('srLamp').value = '0'; $('srQr').value = 'ya'; $('srIsi').value = ''; lastTpl = '';
      $('srTpl').value = tplAwal; $('srTgl').value = K.iso(); isiTpl(); tglInfo();
    }
    function bannerEdit() {
      var b = $('srEdit');
      if (!editing) { b.hidden = true; b.innerHTML = ''; return; }
      b.hidden = false;
      b.innerHTML = '<span style="flex:1;min-width:200px">' + (editing.status === 'perlu_revisi'
        ? '<b>Perbaiki surat ini.</b> Catatan Superadmin: ' + esc(editing.revisi || '-')
        : '<b>Draft tersimpan.</b> Lanjutkan mengisi, lalu simpan lagi atau ajukan bila sudah siap.') +
        '</span><button class="btn xs ghost" type="button" id="srBatalUbah">Selesai ubah</button>';
      $('srBatalUbah').addEventListener('click', function () { editing = null; resetForm(); bannerEdit(); $('srOk').textContent = ''; });
    }
    $('srKosong').addEventListener('click', function () {
      K.konfirmasi('Kosongkan form', 'Semua isian yang belum terkirim dihapus dari form dan dari draf di perangkat ini. Draft yang sudah disimpan di akun tidak ikut terhapus.', 'Kosongkan', true).then(function (ok) {
        if (!ok) return;
        editing = null; bannerEdit(); resetForm();
        hapusDraf(); $('srOk').textContent = 'Form dikosongkan.';
      });
    });
    /* isian awal dari menu lain (mis. tombol Buat undangan di Jadwal Rapat); mengalahkan draf bila pengguna setuju */
    function terapkanAwal(a) {
      $('srTpl').value = a.tpl || tplAwal; lastTpl = ''; isiTpl();
      if (a.per) $('srPer').value = a.per;
      if (a.isi) $('srIsi').value = a.isi;
      lastTpl = $('srTpl').value;
      $('srOk').textContent = a.info || '';
      simpanDrafSekarang();
      $('srEnt').focus();
    }
    var awal = PCM.surat.awal, draf = bacaDraf();
    PCM.surat.awal = null;
    if (awal && draf) {
      K.konfirmasi('Ganti draf surat?', 'Ada draf surat yang belum terkirim. Ganti dengan isian dari ' + (awal.dari || 'menu sebelumnya') + '? Pilih Batal untuk tetap memakai draf lama.', 'Ganti draf').then(function (ok) {
        if (ok) terapkanAwal(awal); else pulihkan(draf);
      });
    } else if (awal) terapkanAwal(awal);
    else if (draf) pulihkan(draf);

    /* Daftar surat buatan akun ini. Sama di ke-6 peran: Detail untuk semua surat, Hapus hanya untuk surat yang belum diterbitkan
       (menunggu ACC atau ditolak, belum bernomor). Database memeriksa ulang hak hapus lewat fungsi hapus_surat. */
    var daftar = {};
    function bisaHapus(r) { return !!r && !r.no && (r.status === 'draft' || r.status === 'perlu_revisi' || r.status === 'menunggu_acc' || r.status === 'ditolak'); }
    function bisaUbah(r) { return !!r && (r.status === 'draft' || r.status === 'perlu_revisi'); }
    /* Sekretaris boleh menyetujui sendiri surat buatannya yang masih draft, perlu revisi, atau menunggu ACC (surat ditolak tidak diajukan ulang, dibuat baru) */
    function bisaAcc(r) { return mandiri && !!r && !r.no && (r.status === 'menunggu_acc' || r.status === 'draft' || r.status === 'perlu_revisi'); }
    /* peran lain mengajukan draft atau surat revisi ke Superadmin */
    function bisaAjukan(r) { return !mandiri && bisaUbah(r); }
    function ajukanSurat(r, tombol, selesai) {
      K.konfirmasi('Kirim untuk disetujui?', 'Surat "' + (r.perihal || '(tanpa perihal)') + '" dikirim ke Superadmin untuk diperiksa. Superadmin mendapat notifikasi, dan surat tidak bisa diubah lagi sampai ada keputusan.', 'Kirim').then(function (ya) {
        if (!ya) return;
        if (tombol) tombol.disabled = true;
        PCM.data.rpc('ajukan_surat', { p_id: r.id, p_mandiri: false }).then(function () {
          if (PCM.sek && PCM.sek.segar) PCM.sek.segar();
          if (editing && editing.id === r.id) { editing = null; bannerEdit(); resetForm(); }
          if (selesai) selesai();
          K.toast('Surat terkirim, menunggu ACC Superadmin.');
          PCM.data.kabarTele(r.id).then(function (t) { if (t) K.toast(t.trim()); });
          muatList();
        }, function (e) {
          if (tombol) tombol.disabled = false;
          K.toast('Surat belum terkirim: ' + ((e && e.message) || 'coba lagi.'));
        });
      });
    }
    function pesanAcc() {
      return sup ? 'langsung bernomor dan masuk antrean cetak Sekretaris.' : 'langsung bernomor dan tidak bisa dihapus Sekretaris lagi. Superadmin diberi tahu.';
    }
    function accSurat(r, tombol, selesai) {
      K.konfirmasi('ACC mandiri?', 'Surat "' + (r.perihal || '(tanpa perihal)') + '" ' + pesanAcc() + ' Terbitkan sekarang?', 'Terbitkan').then(function (ya) {
        if (!ya) return;
        if (tombol) tombol.disabled = true;
        (r.status === 'menunggu_acc' ? PCM.data.rpc('acc_mandiri', { p_id: r.id }) : PCM.data.rpc('ajukan_surat', { p_id: r.id, p_mandiri: true })).then(function () {
          if (editing && editing.id === r.id) { editing = null; bannerEdit(); resetForm(); }
          if (PCM.sek && PCM.sek.segar) PCM.sek.segar();
          if (selesai) selesai();
          K.toast('Surat diterbitkan lewat ACC mandiri.');
          if (!sup) PCM.data.kabarTele(r.id).then(function (t) { if (t) K.toast(t.trim()); });
          muatList();
        }, function (e) {
          if (tombol) tombol.disabled = false;
          K.toast('Surat belum diterbitkan: ' + ((e && e.message) || 'coba lagi.'));
        });
      });
    }
    function pesanHapus(r) {
      return 'Surat "' + (r.perihal || '(tanpa perihal)') + '" dihapus permanen dan tidak bisa dikembalikan. Superadmin akan diberi tahu.';
    }
    function hapusSurat(r, tombol, selesai) {
      K.konfirmasi('Hapus surat?', pesanHapus(r), 'Hapus surat', true).then(function (ya) {
        if (!ya) return;
        if (tombol) tombol.disabled = true;
        PCM.data.rpc('hapus_surat', { p_jenis: 'keluar', p_id: r.id }).then(function () {
          if (PCM.sek && PCM.sek.segar) PCM.sek.segar(); /* daftar Surat Keluar Sekretaris harus ikut menyusut */
          if (selesai) selesai();
          K.toast('Surat dihapus.');
          muatList();
        }, function (e) {
          if (tombol) tombol.disabled = false;
          K.toast('Surat belum terhapus: ' + ((e && e.message) || 'coba lagi.'));
        });
      });
    }
    /* muat draft atau surat perlu revisi ke form supaya bisa diperbaiki */
    function ubah(id, selesai) {
      PCM.data.rpc('surat_peran_rincian', { p_id: id }).then(function (x) {
        if (!x || !bisaUbah(x)) { K.toast('Surat ini sudah tidak bisa diubah.'); return; }
        function set(f, v) {
          var n = $(f);
          if (!n || v == null) return;
          if (n.tagName === 'SELECT' && !Array.prototype.some.call(n.options, function (o) { return o.value === String(v); })) {
            var op = document.createElement('option'); op.value = v; op.textContent = v; n.appendChild(op);
          }
          n.value = v;
        }
        set('srTpl', x.tpl || 'Bebas'); lastTpl = $('srTpl').value;
        set('srTgl', Number(x.tglSurat) ? K.iso(Number(x.tglSurat)) : K.iso());
        set('srKat', x.kat || 'Umum'); isiSaran();
        set('srEnt', x.ent || ''); set('srPer', x.perihal || ''); set('srAsal', x.asal || '');
        set('srLamp', String(Number(x.lamp) || 0)); set('srIsi', x.isi || ''); set('srCat', x.catatan || '');
        set('srKode', x.kode || ''); set('srMas', x.masalah || 'A'); set('srTtd', x.ttd || 'ketua'); set('srQr', String(x.qr) === 'false' ? 'tidak' : 'ya');
        tglInfo();
        editing = { id: x.id, status: x.status, revisi: x.revisi || '' };
        bannerEdit();
        $('srOk').textContent = '';
        if (selesai) selesai();
        el.scrollIntoView({ block: 'start' });
        $('srPer').focus();
      }, function (e) { K.toast('Surat belum bisa dimuat: ' + ((e && e.message) || 'coba lagi.')); });
    }
    function waktu(t) {
      var n = Number(t);
      return n ? new Date(n).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
    }
    function rincian(id) {
      var md = K.modal('Rincian surat', '<div id="srRcBody"><div class="empty">Memuat…</div></div>', '<button class="btn" type="button" data-close>Tutup</button>', false);
      function baris(l, v) {
        return v ? '<div><div class="hint">' + esc(l) + '</div><div style="overflow-wrap:anywhere;white-space:pre-wrap">' + esc(v) + '</div></div>' : '';
      }
      PCM.data.rpc('surat_peran_rincian', { p_id: id }).then(function (x) {
        var box = md.$('#srRcBody');
        if (!box) return;
        if (!x) { box.innerHTML = '<div class="empty">Surat tidak ditemukan.</div>'; return; }
        var s = ST[x.status] || [x.status || '-', 'p-wait'];
        var log = Array.isArray(x.log) ? x.log.slice().sort(function (a, b) { return Number(a.t) - Number(b.t); }) : [];
        box.innerHTML = '<div class="stack">' +
          '<div class="hint">' + esc(x.kat || '-') + ' · ke ' + esc(x.ent || '-') + '</div>' +
          '<div><b>' + esc(x.perihal || '(tanpa perihal)') + '</b></div>' +
          '<div><span class="pill ' + s[1] + '">' + esc(s[0]) + '</span></div>' +
          (x.tolak ? '<div class="hint"><b>Alasan ditolak:</b> ' + esc(x.alasan || 'tidak dicatat') + '</div>' : '') +
          baris('Nomor surat', x.no || '(belum bernomor, terbit setelah disetujui)') +
          baris('Tanggal surat', Number(x.tglSurat) ? K.tgl(x.tglSurat) : '') + baris('Tanggal Hijriah', x.hijri) +
          baris('Jenis surat', x.tpl) + baris('Dari', x.asal) + baris('Dibuat oleh', x.pembuat) +
          (x.status === 'perlu_revisi' ? '<div class="hint"><b>Catatan revisi dari Superadmin:</b> ' + esc(x.revisi || 'tidak dicatat') + '</div>' : '') +
          baris('Ditandatangani', x.ttd ? ttdLabel(x.ttd) : '') +
          baris('Lampiran', Number(x.lamp) ? x.lamp + ' lembar' : '') +
          baris('Cara kirim', x.metode) + baris('Keterangan pengiriman', x.ekspedisi) + baris('Penerima', x.penerima) +
          baris('Catatan untuk Admin', x.catatan) + baris('Isi surat', x.isi) +
          (bisaUbah(x) ? '<div><button class="btn sm" type="button" id="srRcUbah">' + ic('pen', 'i-s') + (x.status === 'perlu_revisi' ? 'Perbaiki surat' : 'Ubah draft') + '</button></div>' : '') +
          (bisaAjukan(x) ? '<div><button class="btn sm lime" type="button" id="srRcAjukan">' + ic('send', 'i-s') + (x.status === 'perlu_revisi' ? 'Ajukan ulang' : 'Kirim untuk disetujui') + '</button></div>' : '') +
          (bisaAcc(x) ? '<div><button class="btn sm lime" type="button" id="srRcAcc">' + ic('check', 'i-s') + 'ACC mandiri &amp; terbitkan</button></div>' : '') +
          (bisaHapus(x) ? '<div><button class="btn sm ghost" type="button" id="srRcHapus">' + ic('x', 'i-s') + 'Hapus surat</button></div>' : '') +
          (log.length ? '<div><div class="hint">Riwayat</div>' + log.map(function (l) {
            return '<div style="margin-top:6px"><span class="hint">' + esc(waktu(l.t)) + '</span><br><b>' + esc(l.aksi || '') + '</b>' + (l.cat ? '<br><span class="hint">' + esc(l.cat) + '</span>' : '') + '</div>';
          }).join('') + '</div>' : '') +
          '</div>';
        var bh = md.$('#srRcHapus');
        if (bh) bh.addEventListener('click', function () { hapusSurat(x, bh, function () { md.close(); }); });
        var ba = md.$('#srRcAcc');
        if (ba) ba.addEventListener('click', function () { accSurat(x, ba, function () { md.close(); }); });
        var bu = md.$('#srRcUbah');
        if (bu) bu.addEventListener('click', function () { ubah(x.id, function () { md.close(); }); });
        var bj = md.$('#srRcAjukan');
        if (bj) bj.addEventListener('click', function () { ajukanSurat(x, bj, function () { md.close(); }); });
      }, function (e) {
        var box = md.$('#srRcBody');
        if (box) box.innerHTML = '<div class="empty">Rincian belum bisa dimuat: ' + esc((e && e.message) || 'periksa koneksi.') + '</div>';
      });
    }
    function muatList() {
      var box = $('srList');
      PCM.data.rpc('surat_peran_saya').then(function (rows) {
        if (!box.isConnected) return;
        daftar = {};
        if (!rows.length) { box.innerHTML = '<div class="empty">Belum ada surat dari akun ini.</div>'; return; }
        box.innerHTML = rows.map(function (r) {
          daftar[r.id] = r;
          var s = ST[r.status] || [r.status || '-', 'p-wait'];
          return '<div class="task" data-sid="' + esc(r.id) + '"><div class="tx"><b>' + esc(r.perihal || '(tanpa perihal)') + '</b><small>' +
            (r.no ? '<span class="mono">' + esc(r.no) + '</span> · ' : '') + esc(r.tpl || 'Surat') + ' · ke ' + esc(r.ent || '-') + ' · ' + esc(K.tgl(r.t)) + '</small>' +
            (r.status === 'ditolak' && r.alasan ? '<small>Alasan ditolak: ' + esc(r.alasan) + '</small>' : '') +
            (r.status === 'perlu_revisi' ? '<small>Catatan revisi: ' + esc(r.revisi || 'tidak dicatat') + '</small>' : '') + '</div>' +
            '<div class="tside"><span class="pill ps ' + s[1] + '">' + esc(s[0]) + '</span>' +
            '<button class="btn xs" type="button" data-buka="' + esc(r.id) + '" aria-label="Buka rincian surat">Detail</button>' +
            (bisaUbah(r) ? '<button class="btn xs" type="button" data-ubah="' + esc(r.id) + '" aria-label="' + (r.status === 'draft' ? 'Ubah draft' : 'Perbaiki surat') + '">' + (r.status === 'draft' ? 'Ubah' : 'Perbaiki') + '</button>' : '') +
            (bisaAjukan(r) ? '<button class="btn xs lime" type="button" data-ajukan="' + esc(r.id) + '" aria-label="Kirim untuk disetujui">Ajukan</button>' : '') +
            (bisaAcc(r) ? '<button class="btn xs lime" type="button" data-acc="' + esc(r.id) + '" aria-label="ACC mandiri surat">ACC mandiri</button>' : '') +
            (bisaHapus(r) ? '<button class="btn xs ghost" type="button" data-hapus="' + esc(r.id) + '" aria-label="Hapus surat">Hapus</button>' : '') + '</div></div>';
        }).join('') + (rows.length >= 100 ? '<p class="hint" style="margin:8px 0 0">Menampilkan 100 surat terbaru. Surat yang lebih lama tetap tersimpan.</p>' : '');
      }, function (e) {
        if (box.isConnected) box.innerHTML = '<div class="empty">Daftar belum bisa dimuat: ' + esc(e.message || 'periksa koneksi.') + '</div>';
      });
    }
    $('srList').addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-buka],[data-hapus],[data-acc],[data-ubah],[data-ajukan]');
      if (!b) return;
      if (b.dataset.buka) { rincian(b.dataset.buka); return; }
      if (b.dataset.ubah) { ubah(b.dataset.ubah); return; }
      if (b.dataset.ajukan) { var rj = daftar[b.dataset.ajukan]; if (rj && bisaAjukan(rj)) ajukanSurat(rj, b); return; }
      if (b.dataset.acc) { var ra = daftar[b.dataset.acc]; if (ra && bisaAcc(ra)) accSurat(ra, b); return; }
      var r = daftar[b.dataset.hapus];
      if (r && bisaHapus(r)) hapusSurat(r, b);
    });
    $('srMuat').addEventListener('click', muatList);

    /* Tombol: Simpan draft (semua peran), lalu ACC mandiri (hanya Sekretaris dan Superadmin) atau Kirim untuk disetujui (peran lain) */
    var kirim = $('srKirim'), kirimHtml = kirim ? kirim.innerHTML : '', accBtn = $('srAcc'), accHtml = accBtn ? accBtn.innerHTML : '', drafBtn = $('srDraf'), drafHtml = drafBtn.innerHTML;
    function kunci(on) { if (kirim) kirim.disabled = on; if (accBtn) accBtn.disabled = on; drafBtn.disabled = on; }
    function pulih() { kunci(false); if (kirim) kirim.innerHTML = kirimHtml; if (accBtn) accBtn.innerHTML = accHtml; drafBtn.innerHTML = drafHtml; }
    /* mode: 'draft' = simpan draft; 'acc' = ACC mandiri (hanya Sekretaris dan Superadmin), nomor terbit sekarang; 'kirim' = menunggu ACC Superadmin */
    function ajukan(mode) {
      var draft = mode === 'draft', acc = mode === 'acc';
      tampil(''); $('srOk').textContent = '';
      var per = K.v(el, 'srPer'), ent = K.v(el, 'srEnt'), isi = $('srIsi').value;
      if (!K.v(el, 'srTgl')) { tampil('Isi tanggal surat.'); return; }
      if (!draft && !ent) { tampil('Isi tujuan surat.'); $('srEnt').focus(); return; }
      if (!per) { tampil('Isi perihal surat.'); $('srPer').focus(); return; }
      function proses() {
        var tombol = draft ? drafBtn : acc ? accBtn : kirim;
        kunci(true); tombol.textContent = draft ? 'Menyimpan…' : acc ? 'Menerbitkan…' : 'Mengirim…';
        var tg = K.fromIso(K.v(el, 'srTgl'));
        var p = {
          perihal: per, ent: ent, kat: K.v(el, 'srKat'), tpl: K.v(el, 'srTpl'), kode: K.v(el, 'srKode'), masalah: K.v(el, 'srMas'),
          peran: ctx.role, /* dipakai server hanya bila pembuatnya akun Admin: surat dicatat atas nama panel yang sedang dibuka */
          isi: isi, asal: K.v(el, 'srAsal'), catatan: K.v(el, 'srCat'), ttd: K.v(el, 'srTtd'), qr: K.v(el, 'srQr') !== 'tidak', tglSurat: tg, hijri: K.hijri(tg),
          lamp: Math.max(0, Math.min(999, Number(K.v(el, 'srLamp')) || 0))
        };
        if (acc) p.accMandiri = true;
        if (draft) p.draft = true;
        if (editing) p.id = editing.id;
        PCM.data.rpc('buat_surat_peran', { p: p }).then(function (id) {
          pulih();
          if (PCM.sek && PCM.sek.segar) PCM.sek.segar(); /* daftar Surat Keluar Sekretaris harus memuat surat baru ini */
          if (draft) {
            editing = { id: id, status: editing ? editing.status : 'draft', revisi: editing ? editing.revisi : '' };
            bannerEdit(); hapusDraf();
            $('srOk').textContent = 'Draft disimpan. Lanjutkan kapan saja dari daftar "Surat yang saya buat".';
            K.toast('Draft disimpan.');
          } else {
            editing = null; bannerEdit(); resetForm(); hapusDraf();
            var ok = acc ? (sup ? 'Surat diterbitkan (ACC mandiri). Sekretaris akan mencetak dan mengirimnya; pantau posisinya di menu Surat Keluar aplikasi Admin.' : 'Surat diterbitkan (ACC mandiri). Siap dicetak di menu Surat Keluar. Superadmin sudah diberi notifikasi.') : 'Surat terkirim. Menunggu ACC Superadmin, yang sudah diberi notifikasi.';
            $('srOk').textContent = ok;
            K.toast(acc ? 'Surat diterbitkan lewat ACC mandiri.' : 'Surat terkirim, menunggu ACC Superadmin.');
            if (!(acc && sup)) PCM.data.kabarTele(id).then(function (t) { if (t && $('srOk').textContent === ok) $('srOk').textContent = ok + t; });
          }
          muatList();
        }, function (e) {
          pulih();
          tampil(e.message || (draft ? 'Draft gagal disimpan. Coba lagi.' : acc ? 'Surat gagal diterbitkan. Coba lagi.' : 'Surat gagal dikirim. Coba lagi.'));
        });
      }
      function lanjut() {
        if (!acc) { proses(); return; }
        K.konfirmasi('ACC mandiri?', 'Surat ' + pesanAcc() + ' Terbitkan sekarang?', 'Terbitkan').then(function (ok) { if (ok) proses(); });
      }
      if (!draft && IDLE.test(isi)) {
        K.konfirmasi('Isi surat belum lengkap', 'Masih ada bagian dalam tanda [ ] yang belum diganti. Tetap ' + (acc ? 'terbitkan' : 'kirim') + '?', acc ? 'Tetap terbitkan' : 'Tetap kirim').then(function (ok) { if (ok) lanjut(); });
      } else lanjut();
    }
    drafBtn.addEventListener('click', function () { ajukan('draft'); });
    if (kirim) kirim.addEventListener('click', function () { ajukan('kirim'); });
    if (accBtn) accBtn.addEventListener('click', function () { ajukan('acc'); });
    muatList();
  }

  PCM.surat = { view: view, NAV: { id: 'surat', t: 'Buat Surat', s: 'Surat', i: 'doc' } };
})();
