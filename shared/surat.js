/* Buat surat keluar dari halaman peran (dipakai ke-6 peran). Surat masuk ke tabel surat_keluar yang sama dengan aplikasi Admin,
   lewat fungsi database buat_surat_peran: statusnya "menunggu ACC" dan nomornya kosong. Nomor terbit saat Superadmin menyetujui
   di aplikasi Admin, jadi nomor tidak bisa bentrok. Ketentuan isi surat yang lebih rinci menyusul; jenis, kode, dan pokok masalah
   memakai daftar yang sama dengan aplikasi Admin (shared/master.js). */
(function () {
  'use strict';
  var PCM = window.PCM;

  var ST = {
    menunggu_acc: ['Menunggu ACC', 'p-wait'], ditolak: ['Ditolak', 'p-late'], dikirim_staf: ['Menunggu cetak', 'p-proc'],
    dicetak: ['Dicetak & TTD', 'p-proc'], discan: ['Discan · siap kirim', 'p-proc'], dikirim: ['Dalam pengiriman', 'p-proc'], diterima: ['Diterima tujuan', 'p-done']
  };
  var IDLE = /\[[^\]]*\]/;

  /* opts: { asal: teks pengirim bawaan, asalList: [nama] untuk saran, kunci: gambar ulang saat unit berganti } */
  function view(el, ctx, opts) {
    opts = opts || {};
    var K = PCM.kit, M = PCM.master, esc = ctx.esc, ic = ctx.ic, F = K.F;
    var tplNames = Object.keys(M.TPL);
    var lastTpl = '';

    el.innerHTML =
      '<div class="card"><div class="card-h"><h2>Buat surat keluar</h2></div><div class="card-b stack">' +
        '<p class="hint" style="margin:0">Surat dikirim ke Superadmin untuk disetujui (ACC), lalu bernomor dan diproses Majelis di aplikasi Admin. Nomor surat terbit setelah disetujui. Ketentuan isi surat yang lebih rinci menyusul. Isian tersimpan otomatis di perangkat ini sampai surat terkirim.</p>' +
        '<div class="lg-err" id="srErr" role="alert" hidden></div>' +
        '<div class="fgrid">' +
          F('Jenis surat', K.sel('srTpl', tplNames, 'Undangan'), { f: 'srTpl', req: true }) +
          F('Tanggal surat', K.inp('srTgl', K.iso(), 'type="date"'), { f: 'srTgl', id: 'srTgl', req: true }) +
          F('Kelompok tujuan', K.sel('srKat', M.KATS, 'PRM'), { f: 'srKat' }) +
          F('Tujuan surat', K.inp('srEnt', '', 'list="srEntList" autocomplete="off" placeholder="mis. PRM Semanding"'), { f: 'srEnt', req: true }) +
          '<datalist id="srEntList"></datalist>' +
          F('Perihal', K.inp('srPer', '', 'maxlength="300" placeholder="mis. Undangan Pengajian Akbar"'), { f: 'srPer', req: true, full: true }) +
          F('Dari (pengirim surat)', K.inp('srAsal', opts.asal || '', 'maxlength="200" list="srAsalList" autocomplete="off" placeholder="mis. PRM Wero"'), { f: 'srAsal', hint: 'Dicatat di surat sebagai asal pengajuan.' }) +
          '<datalist id="srAsalList">' + (opts.asalList || []).map(function (a) { return '<option value="' + esc(a) + '">'; }).join('') + '</datalist>' +
          F('Lampiran (lembar)', K.inp('srLamp', '0', 'type="number" min="0" max="999" inputmode="numeric"'), { f: 'srLamp' }) +
          F('Isi surat', K.ta('srIsi', '', 11, 'maxlength="20000"'), { f: 'srIsi', full: true, hint: 'Bagian dalam tanda [ ] adalah isian yang harus diganti.' }) +
          F('Catatan untuk Admin (tidak tercetak)', K.inp('srCat', '', 'maxlength="1000" placeholder="mis. mohon diproses sebelum hari Jumat"'), { f: 'srCat', full: true }) +
        '</div>' +
        '<details class="adv"><summary>Pengaturan nomor dan tanda tangan</summary><div class="fgrid" style="margin-top:12px">' +
          F('Kode khusus', K.sel('srKode', M.KODE_KHUSUS, ''), { f: 'srKode' }) +
          F('Pokok masalah', K.sel('srMas', M.MASALAH.map(function (m) { return [m[0], m[0] + ' · ' + m[1]]; }), 'A'), { f: 'srMas' }) +
          F('Ditandatangani', K.sel('srTtd', [['ketua', 'Ketua'], ['wakil', 'Wakil Ketua']], 'ketua'), { f: 'srTtd' }) +
        '</div></details>' +
        '<div class="toolbar"><button class="btn lime big" type="button" id="srKirim">' + ic('send', 'i-s') + 'Kirim untuk disetujui</button>' +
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
    var FIELDS = ['srTpl', 'srTgl', 'srKat', 'srEnt', 'srPer', 'srAsal', 'srLamp', 'srIsi', 'srCat', 'srKode', 'srMas', 'srTtd'];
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
      if (!$('srPer')) return;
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
    $('srKosong').addEventListener('click', function () {
      K.konfirmasi('Kosongkan form', 'Semua isian yang belum terkirim dihapus dari form dan dari draf.', 'Kosongkan', true).then(function (ok) {
        if (!ok) return;
        $('srPer').value = ''; $('srEnt').value = ''; $('srCat').value = ''; $('srLamp').value = '0'; $('srIsi').value = ''; lastTpl = '';
        $('srTpl').value = 'Undangan'; $('srTgl').value = K.iso(); isiTpl(); tglInfo();
        hapusDraf(); $('srOk').textContent = 'Form dikosongkan.';
      });
    });
    /* isian awal dari menu lain (mis. tombol Buat undangan di Jadwal Rapat); mengalahkan draf bila pengguna setuju */
    function terapkanAwal(a) {
      $('srTpl').value = a.tpl || 'Undangan'; lastTpl = ''; isiTpl();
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

    function muatList() {
      var box = $('srList');
      PCM.data.rpc('surat_peran_saya').then(function (rows) {
        if (!box.isConnected) return;
        if (!rows.length) { box.innerHTML = '<div class="empty">Belum ada surat dari akun ini.</div>'; return; }
        box.innerHTML = rows.map(function (r) {
          var s = ST[r.status] || [r.status || '-', 'p-wait'];
          return '<div class="task"><div class="tx"><b>' + esc(r.perihal || '(tanpa perihal)') + '</b><small>' +
            (r.no ? '<span class="mono">' + esc(r.no) + '</span> · ' : '') + esc(r.tpl || 'Surat') + ' · ke ' + esc(r.ent || '-') + ' · ' + esc(K.tgl(r.t)) + '</small></div>' +
            '<span class="pill ' + s[1] + '">' + esc(s[0]) + '</span></div>';
        }).join('');
      }, function (e) {
        if (box.isConnected) box.innerHTML = '<div class="empty">Daftar belum bisa dimuat: ' + esc(e.message || 'periksa koneksi.') + '</div>';
      });
    }
    $('srMuat').addEventListener('click', muatList);

    var kirim = $('srKirim'), kirimHtml = kirim.innerHTML;
    kirim.addEventListener('click', function () {
      tampil(''); $('srOk').textContent = '';
      var per = K.v(el, 'srPer'), ent = K.v(el, 'srEnt'), isi = $('srIsi').value;
      if (!K.v(el, 'srTgl')) { tampil('Isi tanggal surat.'); return; }
      if (!ent) { tampil('Isi tujuan surat.'); $('srEnt').focus(); return; }
      if (!per) { tampil('Isi perihal surat.'); $('srPer').focus(); return; }
      function proses() {
        kirim.disabled = true; kirim.textContent = 'Mengirim…';
        var tg = K.fromIso(K.v(el, 'srTgl'));
        PCM.data.rpc('buat_surat_peran', {
          p: {
            perihal: per, ent: ent, kat: K.v(el, 'srKat'), tpl: K.v(el, 'srTpl'), kode: K.v(el, 'srKode'), masalah: K.v(el, 'srMas'),
            peran: ctx.role, /* dipakai server hanya bila pembuatnya akun Admin: surat dicatat atas nama panel yang sedang dibuka */
            isi: isi, asal: K.v(el, 'srAsal'), catatan: K.v(el, 'srCat'), ttd: K.v(el, 'srTtd'), tglSurat: tg, hijri: K.hijri(tg),
            lamp: Math.max(0, Math.min(999, Number(K.v(el, 'srLamp')) || 0))
          }
        }).then(function () {
          kirim.disabled = false; kirim.innerHTML = kirimHtml;
          $('srPer').value = ''; $('srEnt').value = ''; $('srCat').value = ''; $('srLamp').value = '0'; $('srIsi').value = ''; lastTpl = '';
          isiTpl(); hapusDraf();
          if (PCM.sek && PCM.sek.segar) PCM.sek.segar(); /* daftar Surat Keluar Sekretaris harus memuat surat baru ini */
          $('srOk').textContent = 'Surat terkirim. Menunggu ACC Superadmin.';
          K.toast('Surat terkirim, menunggu ACC Superadmin.');
          muatList();
        }, function (e) {
          kirim.disabled = false; kirim.innerHTML = kirimHtml;
          tampil(e.message || 'Surat gagal dikirim. Coba lagi.');
        });
      }
      if (IDLE.test(isi)) {
        K.konfirmasi('Isi surat belum lengkap', 'Masih ada bagian dalam tanda [ ] yang belum diganti. Tetap kirim?', 'Tetap kirim').then(function (ok) { if (ok) proses(); });
      } else proses();
    });
    muatList();
  }

  PCM.surat = { view: view, NAV: { id: 'surat', t: 'Buat Surat', s: 'Surat', i: 'doc' } };
})();
