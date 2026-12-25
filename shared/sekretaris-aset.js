/* Menu Aset Kantor panel Sekretaris: inventaris kantor (barang) dan aset milik PCM Gombong (tanah, bangunan, kendaraan).
   Datanya di tabel inventaris (kolom data berisi jsonb), tabel yang sama dengan menu Inventaris dan Aset di aplikasi Admin,
   jadi perubahan dari sini langsung terlihat di sana dan sebaliknya. Akun Sekretaris hanya bisa membaca dan menulis barang kantor
   serta aset berpemilik "PCM Gombong"; aset AUM, PRM, dan Ortom tidak terlihat (diatur RLS, bukan di sini).
   Dengan opsi { lihat: true } (dipakai panel Bendahara) tampilannya hanya-baca: tanpa tombol tambah, ubah, dan hapus, dan Excel serta PDF tetap bisa diunduh.
   Hak baca Bendahara datang dari kebijakan inventaris_baca_bendahara (SELECT saja); menulis tetap hanya Sekretaris. */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.sek = PCM.sek || {};

  var PEMILIK = 'PCM Gombong';
  var KONDISI = ['Baik', 'Rusak ringan', 'Rusak berat'], PENGADAAN = ['Pembelian', 'Hibah', 'Wakaf', 'Lainnya'];
  var JENIS = ['Tanah', 'Bangunan', 'Tanah & bangunan', 'Kendaraan', 'Lainnya'], STATUS = ['Wakaf', 'Hak milik', 'HGB', 'Hak pakai', 'Sewa', 'Lainnya'];

  function adaTanah(j) { return j === 'Tanah' || j === 'Tanah & bangunan'; }
  function adaBang(j) { return j === 'Bangunan' || j === 'Tanah & bangunan'; }
  function adaLain(j) { return j === 'Kendaraan' || j === 'Lainnya'; }
  function angka(v) { return Number(v) || 0; }
  function nilaiTanah(a) { return adaTanah(a.jenis) ? angka(a.luasTanah) * angka(a.nilaiM2) : 0; }
  function nilaiAset(a) { return nilaiTanah(a) + (adaBang(a.jenis) ? angka(a.nilaiBangunan) : 0) + (adaLain(a.jenis) ? angka(a.nilai) : 0); }
  function nilaiInv(x) { return angka(x.jumlah) * angka(x.nilai); }
  function urut(a, b) { return String(a.nama || '').localeCompare(String(b.nama || ''), 'id'); }

  PCM.sek.asetHitung = { nilaiAset: nilaiAset, nilaiInv: nilaiInv, nilaiTanah: nilaiTanah };

  PCM.sek.aset = function (el, ctx, opsi) {
    var K = PCM.kit, esc = ctx.esc, ic = ctx.ic, F = K.F, rp = K.rp, num = K.num, LIHAT = !!(opsi && opsi.lihat);
    var S = { inv: [], aset: [], tab: 'inv', ada: false };

    function muat() { el.innerHTML = '<div class="card"><div class="empty" role="status">Memuat…</div></div>'; }
    function galat(e) {
      el.innerHTML = '<div class="card restricted" role="alert">' + ic('alert') + '<h2>Data belum bisa dimuat</h2><p class="hint">' + esc((e && e.message) || 'Periksa koneksi internet.') +
        '</p><button class="btn" type="button" id="muatUlang">Coba lagi</button></div>';
      document.getElementById('muatUlang').addEventListener('click', load);
    }

    function load() {
      muat();
      /* semua halaman (per 1000 baris), supaya daftar dan Excel tidak terpotong diam-diam bila data banyak */
      PCM.data.listAll('inventaris', 'id,data').then(function (rows) {
        var semua = (rows || []).map(function (r) { var d = Object.assign({}, r.data || {}); d.id = r.id; return d; });
        S.inv = semua.filter(function (x) { return x.tipe === 'inv'; }).sort(urut);
        S.aset = semua.filter(function (x) { return x.tipe === 'aset' && x.pemilik === PEMILIK; }).sort(urut);
        S.ada = true;
        draw();
      }, galat);
    }

    function pillKondisi(k) { return '<span class="pill ' + (k === 'Baik' ? 'p-done' : k === 'Rusak ringan' ? 'p-wait' : 'p-urg') + '">' + esc(k || '-') + '</span>'; }

    function kpi() {
      var k = function (l, v) { return '<div><span>' + esc(l) + '</span><b>' + v + '</b></div>'; };
      if (S.tab === 'inv') {
        var cnt = function (c) { return S.inv.filter(function (x) { return x.kondisi === c; }).reduce(function (a, x) { return a + angka(x.jumlah); }, 0); };
        return '<div class="sak" role="group" aria-label="Ringkasan inventaris kantor">' + k('Jenis barang', num(S.inv.length)) + k('Kondisi baik', num(cnt('Baik')) + ' unit') + k('Rusak', num(cnt('Rusak ringan') + cnt('Rusak berat')) + ' unit') +
          k('Total nilai', rupiah(S.inv.reduce(function (a, x) { return a + nilaiInv(x); }, 0))) + '</div>';
      }
      var tb = S.aset.filter(function (a) { return !adaLain(a.jenis); }), kl = S.aset.filter(function (a) { return adaLain(a.jenis); });
      var jum = function (l) { return rupiah(l.reduce(function (a, x) { return a + nilaiAset(x); }, 0)); };
      return '<div class="sak" role="group" aria-label="Ringkasan aset PCM">' + k('Jumlah aset', num(S.aset.length)) + k('Tanah dan bangunan', jum(tb)) + k('Kendaraan dan lainnya', jum(kl)) + k('Total nilai', jum(S.aset)) + '</div>';
    }

    function barisInv(x) {
      var info = [num(angka(x.jumlah)) + ' ' + (x.satuan || 'unit'), x.tahun ? 'Tahun ' + x.tahun : '', x.pengadaan || '', x.lokasi || ''].filter(Boolean).map(esc).join(' · ');
      return '<div class="task top-al" role="listitem" data-id="' + esc(x.id) + '"><div class="tg" style="width:104px">' + pillKondisi(x.kondisi) + '</div>' +
        '<div class="tx"><b>' + esc(x.nama) + '</b><small>' + info + '</small>' + (x.ket ? '<small>' + esc(x.ket) + '</small>' : '') + '</div>' +
        '<div class="tside"><span class="sas-n" title="Jumlah × nilai satuan"><span class="sr">Total nilai: </span>' + rupiah(nilaiInv(x)) + '</span>' + aksi() + '</div></div>';
    }
    function barisAset(a) {
      var info = [a.status, a.lokasi, a.sertifikat ? 'Sertifikat ' + a.sertifikat : '', a.tahun ? 'Tahun ' + a.tahun : '', adaLain(a.jenis) ? a.merk : '', a.nopol].filter(Boolean).map(esc).join(' · ');
      var rinci = [];
      if (adaTanah(a.jenis)) rinci.push('Tanah ' + num(angka(a.luasTanah)) + ' m² × ' + rp(angka(a.nilaiM2)) + ' = ' + rp(nilaiTanah(a)));
      if (adaBang(a.jenis)) rinci.push('Bangunan ' + (angka(a.luasBangunan) ? num(angka(a.luasBangunan)) + ' m² · ' : '') + rp(angka(a.nilaiBangunan)));
      return '<div class="task top-al" role="listitem" data-id="' + esc(a.id) + '"><div class="tg" style="width:104px"><span class="pill p-proc">' + esc(a.jenis || '-') + '</span></div>' +
        '<div class="tx"><b>' + esc(a.nama) + '</b>' + (info ? '<small>' + info + '</small>' : '') + (rinci.length ? '<small>' + esc(rinci.join(' · ')) + '</small>' : '') + (a.ket ? '<small>' + esc(a.ket) + '</small>' : '') + '</div>' +
        '<div class="tside"><span class="sas-n" title="Total nilai aset"><span class="sr">Total nilai: </span>' + rupiah(nilaiAset(a)) + '</span>' + aksi() + '</div></div>';
    }
    function aksi() {
      if (LIHAT) return '';
      return '<span class="sas-b"><button class="btn sm ghost" type="button" data-a="ubah">Ubah</button><button class="btn sm ghost" type="button" data-a="hapus" aria-label="Hapus">' + ic('trash', 'i-s') + '</button></span>';
    }
    /* "Rp" dan angkanya tidak boleh terpisah baris */
    function rupiah(n) { return esc(rp(n)).replace('Rp ', 'Rp&nbsp;'); }

    function draw() {
      var inv = S.tab === 'inv', list = inv ? S.inv : S.aset;
      el.innerHTML =
        '<div class="card"><div class="card-h"><h2>Aset kantor PCM' + (LIHAT ? ' (hanya lihat)' : '') + '</h2><div class="hacts' + (LIHAT ? '' : ' h3') + '">' +
          '<button class="btn ghost sm" type="button" id="saXls" title="Unduh inventaris dan aset sebagai Excel">' + ic('doc', 'i-s') + 'Unduh Excel</button>' +
          '<button class="btn ghost sm" type="button" id="saPdf" title="Unduh daftar inventaris dan aset sebagai PDF siap cetak dan tanda tangan"' + (sibukPdf ? ' disabled aria-busy="true"' : '') + '>' + ic('print', 'i-s') + 'Unduh PDF</button>' +
          (LIHAT ? '' : '<button class="btn lime sm" type="button" data-a="tambah">' + ic('plus', 'i-s') + (inv ? 'Tambah barang' : 'Tambah aset') + '</button>') + '</div></div>' +
        '<div class="card-b"><div class="chips scroller" role="group" aria-label="Pilih daftar">' +
          [['inv', 'Inventaris kantor', S.inv.length], ['aset', 'Aset PCM', S.aset.length]].map(function (c) {
            return '<button class="chip ' + (S.tab === c[0] ? 'on' : '') + '" type="button" data-t="' + c[0] + '" aria-pressed="' + (S.tab === c[0]) + '">' + c[1] + ' <span class="mono">' + c[2] + '</span></button>';
          }).join('') + '</div>' + kpi() +
          '<p class="hint" style="margin:10px 0 0">' + (inv ? 'Barang milik kantor PCM: perabot, elektronik, peralatan.' : 'Tanah, bangunan, dan kendaraan atas nama PCM Gombong. Aset AUM, PRM, dan Ortom dicatat unitnya masing-masing.') + '</p>' +
          (LIHAT ? '<p class="hint" id="saLihat" style="margin:6px 0 0"><b>Hanya untuk dilihat.</b> Sekretaris yang menambah, mengubah, dan menghapus data ini. Anda bisa mengunduh Excel untuk laporan.</p>' : '') + '</div>' +
        '<div id="saList" class="sas"' + (list.length ? ' role="list" aria-label="' + (inv ? 'Daftar inventaris kantor' : 'Daftar aset PCM') + '"' : '') + '>' + (list.length ? list.map(inv ? barisInv : barisAset).join('') :
          '<div class="empty">' + (LIHAT ? (inv ? 'Belum ada inventaris. Sekretaris yang mencatatnya.' : 'Belum ada aset PCM. Sekretaris yang mencatatnya.') : (inv ? 'Belum ada inventaris. Tambahkan dengan tombol di atas.' : 'Belum ada aset PCM. Tambahkan dengan tombol di atas.')) + '</div>') + '</div></div>';
      document.getElementById('saXls').addEventListener('click', unduh);
      document.getElementById('saPdf').addEventListener('click', unduhPdf);
    }

    /* PDF: tombol ditahan selama pembuatan supaya klik ganda tidak menghasilkan dua berkas */
    var sibukPdf = false;
    function unduhPdf() {
      if (sibukPdf) return;
      if (!S.inv.length && !S.aset.length) { K.toast('Belum ada data untuk diunduh.'); return; }
      if (!PCM.sek.laporan || !PCM.sek.laporan.pdfAset) { K.toast('Fitur PDF belum siap.'); return; }
      function atur(sibuk) {
        sibukPdf = sibuk;
        var b = document.getElementById('saPdf');
        if (b) { b.disabled = sibuk; if (sibuk) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); }
      }
      atur(true);
      PCM.sek.laporan.pdfAset(S.inv, S.aset, LIHAT ? 'Bendahara' : 'Sekretaris').then(null, function (e) { K.toast('Gagal membuat PDF: ' + ((e && e.message) || e)); }).then(function () { setTimeout(function () { atur(false); }, 800); });
    }

    function unduh() {
      if (!S.inv.length && !S.aset.length) { K.toast('Belum ada data untuk diunduh.'); return; }
      if (!PCM.sek.laporan || !PCM.sek.laporan.excelAset) { K.toast('Fitur Excel belum siap.'); return; }
      PCM.sek.laporan.excelAset(S.inv, S.aset).then(null, function (e) { K.toast(e.message || 'Gagal membuat Excel.'); });
    }

    function n(m, id) { return K.n(m.root, id); }
    function bacaForm(m, inv) {
      if (inv) return { jumlah: n(m, 'invJml'), nilai: n(m, 'invNilai') };
      var j = K.v(m.root, 'asJenis');
      return { jenis: j, luasTanah: n(m, 'asLuasT'), nilaiM2: n(m, 'asM2'), nilaiBangunan: n(m, 'asNilaiB'), nilai: n(m, 'asNilai') };
    }

    function formInv(x) {
      var baru = !x; x = x || { jumlah: 1, satuan: 'unit', kondisi: 'Baik', pengadaan: 'Pembelian', lokasi: 'Kantor PCM', tahun: new Date().getFullYear() };
      var m = K.form(baru ? 'Tambah inventaris' : 'Ubah inventaris',
        '<div class="fgrid">' +
          F('Nama barang', K.inp('invNama', x.nama, 'maxlength="200" placeholder="mis. AC Split 1 PK"'), { f: 'invNama', req: true, full: true }) +
          F('Jumlah', K.inp('invJml', x.jumlah ? num(x.jumlah) : '', 'inputmode="numeric" autocomplete="off"'), { f: 'invJml', req: true }) +
          F('Satuan', K.inp('invSat', x.satuan, 'maxlength="30" placeholder="unit / buah / set"'), { f: 'invSat' }) +
          F('Kondisi', K.sel('invKond', KONDISI, x.kondisi || 'Baik'), { f: 'invKond' }) +
          F('Tahun beli', K.inp('invThn', x.tahun || '', 'inputmode="numeric" autocomplete="off" maxlength="4" placeholder="2024"'), { f: 'invThn' }) +
          F('Cara pengadaan', K.sel('invPeng', PENGADAAN, x.pengadaan || 'Pembelian'), { f: 'invPeng' }) +
          F('Nilai satuan (Rp)', K.inp('invNilai', x.nilai ? num(x.nilai) : '', 'inputmode="numeric" autocomplete="off"'), { f: 'invNilai' }) +
          F('Lokasi', K.inp('invLok', x.lokasi, 'maxlength="150" placeholder="mis. Ruang rapat"'), { f: 'invLok', full: true }) +
          F('Keterangan', K.inp('invKet', x.ket, 'maxlength="500"'), { f: 'invKet', full: true }) +
          '<div class="field full"><span class="hint">Total nilai: <b id="invTot">' + esc(rp(nilaiInv(x))) + '</b></span></div>' +
        '</div>', 'Simpan',
        function (mm) {
          var nama = K.v(mm.root, 'invNama'), jml = n(mm, 'invJml');
          if (!nama) throw new Error('Isi nama barang.');
          if (!(jml > 0)) throw new Error('Isi jumlah barang.');
          var thn = K.v(mm.root, 'invThn').replace(/\D/g, '').slice(0, 4);
          return simpan(x, {
            tipe: 'inv', nama: nama, jumlah: jml, satuan: K.v(mm.root, 'invSat'), kondisi: K.v(mm.root, 'invKond'), tahun: thn ? Number(thn) : '',
            pengadaan: K.v(mm.root, 'invPeng'), nilai: n(mm, 'invNilai') || '', lokasi: K.v(mm.root, 'invLok'), ket: K.v(mm.root, 'invKet')
          }, baru, 'Inventaris');
        });
      K.angka(m.$('#invJml'), 9); K.angka(m.$('#invNilai'), 13);
      var tot = function () { m.$('#invTot').textContent = rp(nilaiInv(bacaForm(m, true))); };
      m.$('#invJml').addEventListener('input', tot); m.$('#invNilai').addEventListener('input', tot);
    }

    function formAset(x) {
      var baru = !x; x = x || { jenis: 'Tanah & bangunan', status: 'Wakaf' };
      var tampil = function (g, j) { return g === 'tanah' ? adaTanah(j) : g === 'bang' ? adaBang(j) : g === 'kend' ? j === 'Kendaraan' : adaLain(j); };
      var gr = function (g, html) { return html.replace('<div class="field', '<div data-g="' + g + '" style="' + (tampil(g, x.jenis) ? '' : 'display:none') + '" class="field'); };
      var uang = function (v) { return v === '' || v == null ? '' : num(v); };
      var m = K.form(baru ? 'Tambah aset PCM' : 'Ubah aset PCM',
        '<div class="fgrid">' +
          F('Jenis aset', K.sel('asJenis', JENIS, x.jenis), { f: 'asJenis' }) +
          F('Status kepemilikan', K.sel('asStatus', STATUS, x.status || 'Wakaf'), { f: 'asStatus' }) +
          F('Nama atau uraian aset', K.inp('asNama', x.nama, 'maxlength="300" placeholder="mis. Tanah dan gedung kantor PCM"'), { f: 'asNama', req: true, full: true }) +
          F('Tahun perolehan', K.inp('asThn', x.tahun || '', 'inputmode="numeric" autocomplete="off" maxlength="4"'), { f: 'asThn' }) +
          F('No. sertifikat atau BPKB', K.inp('asSert', x.sertifikat, 'maxlength="100"'), { f: 'asSert' }) +
          F('Lokasi atau alamat', K.inp('asLok', x.lokasi, 'maxlength="300"'), { f: 'asLok', full: true }) +
          gr('tanah', F('Luas tanah (m²)', K.inp('asLuasT', uang(x.luasTanah), 'inputmode="numeric" autocomplete="off"'), { f: 'asLuasT' })) +
          gr('tanah', F('Nilai tanah per m² (Rp)', K.inp('asM2', uang(x.nilaiM2), 'inputmode="numeric" autocomplete="off"'), { f: 'asM2' })) +
          gr('bang', F('Luas bangunan (m²)', K.inp('asLuasB', uang(x.luasBangunan), 'inputmode="numeric" autocomplete="off"'), { f: 'asLuasB' })) +
          gr('bang', F('Nilai bangunan (Rp)', K.inp('asNilaiB', uang(x.nilaiBangunan), 'inputmode="numeric" autocomplete="off"'), { f: 'asNilaiB' })) +
          gr('kend', F('Merk atau tipe', K.inp('asMerk', x.merk, 'maxlength="100" placeholder="mis. Toyota Avanza"'), { f: 'asMerk' })) +
          gr('kend', F('No. polisi', K.inp('asNopol', x.nopol, 'maxlength="20" placeholder="AA 1234 XX"'), { f: 'asNopol' })) +
          gr('lain', F('Nilai (Rp)', K.inp('asNilai', uang(x.nilai), 'inputmode="numeric" autocomplete="off"'), { f: 'asNilai' })) +
          F('Keterangan', K.inp('asKet', x.ket, 'maxlength="500"'), { f: 'asKet', full: true }) +
          '<div class="field full"><span class="hint"><span id="asTanahT"></span>Total nilai aset: <b id="asTot"></b></span></div>' +
        '</div>', 'Simpan',
        function (mm) {
          var nama = K.v(mm.root, 'asNama'), j = K.v(mm.root, 'asJenis');
          if (!nama) throw new Error('Isi nama aset.');
          var thn = K.v(mm.root, 'asThn').replace(/\D/g, '').slice(0, 4);
          return simpan(x, {
            tipe: 'aset', pemilik: PEMILIK, jenis: j, nama: nama, status: K.v(mm.root, 'asStatus'), tahun: thn ? Number(thn) : '', sertifikat: K.v(mm.root, 'asSert'), lokasi: K.v(mm.root, 'asLok'),
            luasTanah: adaTanah(j) ? (n(mm, 'asLuasT') || '') : '', nilaiM2: adaTanah(j) ? (n(mm, 'asM2') || '') : '',
            luasBangunan: adaBang(j) ? (n(mm, 'asLuasB') || '') : '', nilaiBangunan: adaBang(j) ? (n(mm, 'asNilaiB') || '') : '',
            merk: j === 'Kendaraan' ? K.v(mm.root, 'asMerk') : '', nopol: j === 'Kendaraan' ? K.v(mm.root, 'asNopol') : '', nilai: adaLain(j) ? (n(mm, 'asNilai') || '') : '', ket: K.v(mm.root, 'asKet')
          }, baru, 'Aset');
        });
      ['#asLuasT', '#asM2', '#asLuasB', '#asNilaiB', '#asNilai'].forEach(function (s) { K.angka(m.$(s)); });
      function hitung() {
        var o = bacaForm(m, false);
        m.$('#asTot').textContent = rp(nilaiAset(o));
        m.$('#asTanahT').textContent = adaTanah(o.jenis) ? 'Nilai tanah = luas × nilai per m² = ' + rp(nilaiTanah(o)) + ' · ' : '';
      }
      function atur() {
        var j = m.$('#asJenis').value;
        [].forEach.call(m.root.querySelectorAll('[data-g]'), function (d) { d.style.display = tampil(d.getAttribute('data-g'), j) ? '' : 'none'; });
        hitung();
      }
      m.$('#asJenis').addEventListener('change', atur);
      m.root.addEventListener('input', function (e) { if (e.target.tagName === 'INPUT') hitung(); });
      hitung();
    }

    /* id dibuat di sini (i + 16 karakter acak, seperti aplikasi Admin); isi data harus memuat id yang sama dengan kolom id (diperiksa RLS) */
    function simpan(lama, isi, baru, kata) {
      var nama = (ctx.p && (ctx.p.nama || ctx.p.email)) || 'Sekretaris', t = Date.now();
      var d = Object.assign({}, lama || {}, isi);
      d.diubah = t; d.oleh = nama;
      if (baru) { d.id = 'i' + K.hex16(); d.dibuat = t; }
      var job = baru ? PCM.data.insert('inventaris', { id: d.id, data: d }) : PCM.data.update('inventaris', 'id=eq.' + encodeURIComponent(d.id), { data: d, diubah: new Date(t).toISOString() });
      return job.then(function () { K.toast(kata + (baru ? ' ditambahkan.' : ' diubah.')); S.tab = isi.tipe; load(); });
    }

    el.onclick = function (e) {
      var c = e.target.closest('[data-t]');
      if (c) {
        S.tab = c.getAttribute('data-t'); draw();
        /* draw() membangun ulang isi: kembalikan fokus papan ketik ke pilihan yang baru ditekan */
        var nb = el.querySelector('[data-t="' + S.tab + '"]'); if (nb) nb.focus();
        return;
      }
      var b = e.target.closest('[data-a]');
      if (!b || LIHAT) return;
      var a = b.getAttribute('data-a'), box = b.closest('[data-id]'), id = box && box.getAttribute('data-id');
      var inv = S.tab === 'inv', r = id && (inv ? S.inv : S.aset).filter(function (x) { return x.id === id; })[0];
      if (a === 'tambah') (inv ? formInv : formAset)();
      else if (a === 'ubah' && r) (inv ? formInv : formAset)(r);
      else if (a === 'hapus' && r) {
        K.konfirmasi(inv ? 'Hapus inventaris' : 'Hapus aset', '"' + r.nama + '" dihapus permanen dan tidak bisa dikembalikan.', 'Hapus', true).then(function (ok) {
          if (ok) PCM.data.remove('inventaris', 'id=eq.' + encodeURIComponent(id)).then(function () { K.toast('Dihapus.'); load(); }, function (er) { K.toast(er.message || 'Gagal menghapus.'); });
        });
      }
    };
    load();
  };
})();
