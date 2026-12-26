/* Menu Aset untuk peran AUM, PRM, dan ORTOM, dan menu Tambah Aset untuk Majelis Pendayagunaan Wakaf (o.peran = 'majelis'; dipasang unit.js). Isinya per unit yang dipilih (o.peran menentukan): pencatatan aset menurut jenis dalam tiga kelompok barang (barang tidak bergerak: tanah, bangunan,
   jalan dan jaringan; barang bergerak: kendaraan, mesin, elektronik, mebel, alat kesehatan, buku, barang lainnya; aset lainnya: aset tak berwujud,
   konstruksi dalam pengerjaan, persediaan; daftar lengkapnya di shared/aset-jenis.js), tenaga yang dicatat per orang (nama, bidang atau jabatan, usia, masa kerja, aktif atau tidak di Muhammadiyah; jenis tenaganya mengikuti jenis AUM:
   Pendidikan = pengajar, karyawan, tenaga IT, tenaga tambahan; Kesehatan = dokter, dokter spesialis, perawat, karyawan, tenaga IT, tenaga tambahan; Ekonomi dan Sosial = tenaga dan pegawai; PRM = tenaga dan pegawai),
   serta untuk AUM Pendidikan: siswa per tingkat (sekolah) atau mahasiswa per program studi semester 1-8, jumlah fakultas, jumlah prodi, dan alumni tercatat (perguruan tinggi).
   Tenaga hanya untuk AUM dan PRM; menu Aset ORTOM dan menu Tambah Aset Majelis Wakaf memuat catatan aset, ringkasan, dan sertifikat, dengan teks yang menyebut ORTOM atau Majelis.
   Tiap catatan aset memuat fungsinya di AUM, asal perolehan, merek atau tipe dan letak (barang bergerak), serta dokumen kepemilikan, tanggal dan harga perolehan,
   dan tempat simpan (tanah dan bangunan). Tab Sertifikat merekap tanah dan bangunan milik AUM itu (komponen di shared/aset-sertifikat.js).
   Tiap tab jenis diawali tiga penjelasan: untuk apa jenis itu di AUM, apa saja yang dicatat, dan cara menghitungnya.
   Tabel: aset (RLS private.aset_boleh: unit_boleh, dan unit Majelis hanya bila berfitur aset_unit), unit_tenaga, aum_siswa, aum_prodi, dan aum_data (alumni) dengan RLS private.unit_boleh. */
(function () {
  'use strict';
  var PCM = window.PCM;
  var C = PCM.asetJenis;

  var KOND = ['baik', 'rusak ringan', 'rusak berat'];
  var SMT = [1, 2, 3, 4, 5, 6, 7, 8];
  var TAB = 'ringkasan', LAST = '', TOKEN = 0;

  var total = C.total;
  function bersih(e) {
    var m = (e && e.message) || '';
    if (/duplicate key|unique/i.test(m)) return new Error('Program studi itu sudah ada di AUM ini.');
    return e;
  }

  function view(el, ctx, o) {
    var K = o.K, D = o.D, u = o.unit, esc = ctx.esc, ic = ctx.ic, F = K.F, rp = K.rp, num = K.num;
    var LB = { aum: 'AUM', prm: 'PRM', ortom: 'ORTOM', majelis: 'Majelis' }[o.peran || 'aum'] || 'AUM', aumP = LB === 'AUM', nmU = o.nama || u.nama;
    var kampus = aumP && !!u.kampus, sekolah = aumP && u.kelompok === 'Pendidikan' && !u.kampus;
    var KAT = C.tenagaUntuk(o.peran || 'aum', u.kelompok), tenagaP = KAT.length > 0;
    function seb(t) { return C.sebut(t, LB); }
    function cth(jenis, kunci) { return C.contoh(jenis, kunci, LB); }
    var tkn = ++TOKEN, data = null;
    el.innerHTML = '<div class="card"><div class="empty">Memuat data aset…</div></div>';

    function muat() {
      return Promise.all([
        D.selectAll('aset', 'select=*&unit_id=eq.' + u.id + '&order=nama.asc'),
        kampus ? D.select('aum_prodi', 'select=*&unit_id=eq.' + u.id + '&order=fakultas.asc,prodi.asc') : Promise.resolve([]),
        kampus ? D.select('aum_data', 'select=*&unit_id=eq.' + u.id) : Promise.resolve([]),
        tenagaP ? D.selectAll('unit_tenaga', 'select=*&unit_id=eq.' + u.id + '&order=nama.asc') : Promise.resolve([]),
        sekolah ? D.select('aum_siswa', 'select=*&unit_id=eq.' + u.id + '&order=tingkat.asc') : Promise.resolve([])
      ]).then(function (r) {
        if (tkn !== TOKEN || !el.isConnected) return false;
        data = { aset: r[0], prodi: r[1], sdm: r[2][0] || { alumni: 0 }, tenaga: r[3], siswa: r[4] };
        return true;
      });
    }
    function segarkan() { return muat().then(function (ok) { if (ok) draw(); }); }
    function galat(e) {
      if (tkn !== TOKEN || !el.isConnected) return;
      el.innerHTML = '<div class="card"><div class="empty" role="alert">Data aset belum bisa dimuat: ' + esc((e && e.message) || 'periksa koneksi internet.') +
        '<div style="margin-top:10px"><button class="btn sm" type="button" data-retry>Coba lagi</button></div></div></div>';
      el.querySelector('[data-retry]').addEventListener('click', function () {
        el.innerHTML = '<div class="card"><div class="empty">Memuat data aset…</div></div>';
        muat().then(function (ok) { if (ok) draw(); }, galat);
      });
    }

    function sumJenis(j) { return data.aset.filter(function (a) { return a.jenis === j; }); }
    function totalSmt(prodi, n) { return prodi.reduce(function (a, p) { return a + (Number(p['smt' + n]) || 0); }, 0); }
    function mhsTotal(prodi) { return SMT.reduce(function (a, n) { return a + totalSmt(prodi, n); }, 0); }
    function distinct(list, f) { var m = {}; list.forEach(function (x) { m[f(x)] = 1; }); return Object.keys(m).length; }

    function kpi(items) {
      return '<div class="keu-kpi n4">' + items.map(function (x) { return '<div' + (x[4] ? ' class="' + x[4] + '"' : '') + '><span>' + (x[3] ? '<i class="sw" style="background:' + x[3] + '"></i> ' : '') + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b>' + (x[2] ? '<small class="hint">' + esc(x[2]) + '</small>' : '') + '</div>'; }).join('') + '</div>';
    }

    function draw() {
      /* tab: empat tombol (Ringkasan, Sertifikat, Daftar per jenis, Tenaga); jenis aset dipilih lewat kotak pilih yang dikelompokkan menurut golongan */
      var dalamJenis = !!C.J[TAB];
      if (dalamJenis) LAST = TAB;
      var tabs = [['ringkasan', 'Ringkasan'], ['sertifikat', 'Sertifikat'], ['daftar', 'Daftar per jenis']].concat(tenagaP ? [['sdm', kampus ? 'Tenaga dan akademik' : sekolah ? 'Tenaga dan siswa' : 'Tenaga']] : []);
      var pilih = '';
      if (dalamJenis) {
        pilih = '<div class="as-pick"><label for="asPj">Jenis aset</label><select id="asPj" class="in">' + C.G.map(function (g) {
          return '<optgroup label="' + esc(g.judul) + '">' + g.jenis.map(function (j) {
            return '<option value="' + j.k + '"' + (j.k === TAB ? ' selected' : '') + '>' + esc(j.tab) + ' (' + sumJenis(j.k).length + ')</option>';
          }).join('') + '</optgroup>';
        }).join('') + '</select><span class="hint">' + C.LIST.length + ' jenis dalam ' + C.G.length + ' kelompok</span></div>';
      }
      el.innerHTML = '<div class="card"><div class="card-h"><h2>Aset · ' + esc(nmU) + '</h2></div><div class="card-b"><div class="keu-tabs as-tabs" role="tablist">' +
        tabs.map(function (t) {
          var on = t[0] === 'daftar' ? dalamJenis : TAB === t[0];
          return '<button class="chip' + (on ? ' on' : '') + '" type="button" role="tab" aria-selected="' + on + '" data-t="' + t[0] + '">' + esc(t[1]) + '</button>';
        }).join('') +
        '</div>' + pilih + '</div></div><div class="unit-body" id="asBody"></div>';
      el.querySelector('.keu-tabs').addEventListener('click', function (e) {
        var b = e.target.closest('[data-t]');
        if (!b) return;
        var k = b.getAttribute('data-t');
        TAB = k === 'daftar' ? (LAST || C.LIST[0].k) : k;
        draw();
        var nb = el.querySelector('.keu-tabs [data-t="' + k + '"]'); if (nb) nb.focus();
      });
      var pj = document.getElementById('asPj');
      if (pj) pj.addEventListener('change', function () {
        TAB = pj.value; draw();
        var np = document.getElementById('asPj'); if (np) np.focus();
      });
      var box = document.getElementById('asBody');
      if (TAB === 'ringkasan') ringkasan(box);
      else if (TAB === 'sertifikat') sertifikat(box);
      else if (TAB === 'sdm') sdm(box);
      else daftar(box, TAB);
    }

    /* ---------- ringkasan ---------- */
    function jmlJ(list) { return list.reduce(function (a, x) { return a + (Number(x.jumlah) || 0); }, 0); }
    function nilJ(list) { return list.reduce(function (a, x) { return a + total(x); }, 0); }
    function ringkasan(box) {
      var A = data.aset, nilai = nilJ(A);
      var gol = {};
      C.G.forEach(function (g) {
        var l = A.filter(function (x) { return C.J[x.jenis] && C.J[x.jenis].g === g.k; });
        gol[g.k] = { l: l, nilai: nilJ(l), unit: jmlJ(l.filter(function (x) { return C.J[x.jenis].hitung; })) };
      });
      var tn = sumJenis('tanah'), bg = sumJenis('bangunan');
      var luas = tn.reduce(function (a, x) { return a + (Number(x.luas_m2) || 0); }, 0);
      var s = data.sdm;
      function kondisi(jenis) {
        var l = A.filter(function (x) { return jenis.indexOf(x.jenis) >= 0; });
        return KOND.map(function (k) { return jmlJ(l.filter(function (x) { return x.kondisi === k; })); });
      }
      function kj(g) { return C.GM[g].jenis.filter(function (j) { return j.kond; }).map(function (j) { return j.k; }); }
      var blok = [['Kondisi barang tidak bergerak (unit)', kj('tetap')], ['Kondisi barang bergerak (unit)', kj('gerak')]];
      var gAwal = '';
      var jenisBaris = C.LIST.map(function (j) {
        var l = sumJenis(j.k);
        var kepala = '';
        if (j.g !== gAwal) {
          gAwal = j.g;
          kepala = '<tr class="as-jgh"><td colspan="5"><i class="sw" style="background:' + C.GM[j.g].warna + '"></i>' + esc(C.GM[j.g].judul) + '</td></tr>';
        }
        return kepala + '<tr><td><button class="as-go" type="button" data-go="' + j.k + '" aria-label="Buka daftar ' + esc(j.judul.toLowerCase()) + '"><i class="sw" style="background:' + C.GM[j.g].warna + '"></i>' + esc(j.judul) + '</button></td>' +
          '<td class="num">' + (l.length ? num(l.length) : '–') + '</td><td class="num">' + (l.length ? num(jmlJ(l)) + ' ' + esc(j.satuan) : '–') + '</td>' +
          '<td class="num">' + (j.lahan && l.reduce(function (a, x) { return a + (Number(x.luas_m2) || 0); }, 0) > 0 ? num(l.reduce(function (a, x) { return a + (Number(x.luas_m2) || 0); }, 0)) : '–') + '</td><td class="num">' + (l.length ? rp(nilJ(l)) : '–') + '</td></tr>';
      }).join('');
      var h = '<div class="card"><div class="card-h"><h2>Nilai aset tercatat</h2></div><div class="card-b stack">' +
        kpi([
          ['Total nilai aset', rp(nilai), 'Semua jenis aset · ' + num(A.length) + ' catatan', 'var(--ink)', 'as-tot'],
          [C.GM.tetap.judul, num(luas) + ' m²', 'Tanah ' + num(jmlJ(tn)) + ' bidang · bangunan ' + num(jmlJ(bg)) + ' · ' + rp(gol.tetap.nilai), C.GM.tetap.warna],
          [C.GM.gerak.judul, num(gol.gerak.unit) + ' unit', rp(gol.gerak.nilai) + ' · ' + num(gol.gerak.l.length) + ' catatan', C.GM.gerak.warna],
          [C.GM.lain.judul, rp(gol.lain.nilai), num(gol.lain.l.length) + ' catatan · tak berwujud, pekerjaan, persediaan', C.GM.lain.warna]
        ]) +
        '<div class="keu-rek">' + blok.map(function (b) {
          var v = kondisi(b[1]);
          return '<div><h3>' + esc(b[0]) + '</h3><dl>' + KOND.map(function (k, i) { return '<dt>' + esc(k.charAt(0).toUpperCase() + k.slice(1)) + '</dt><dd>' + num(v[i]) + '</dd>'; }).join('') + '</dl></div>';
        }).join('') + '</div></div></div>' +
        '<div class="card"><div class="card-h"><h2>Aset menurut jenis</h2><span class="hint">Tekan nama jenis untuk membuka daftarnya</span></div><div class="tbl-wrap"><table class="tbl lst as-jenis"><thead><tr><th>Jenis aset</th><th class="num">Catatan</th><th class="num">Jumlah</th><th class="num">Luas (m²)</th><th class="num">Nilai</th></tr></thead><tbody>' + jenisBaris +
        '<tr class="as-tr"><td><b>Total</b></td><td class="num"><b>' + num(A.length) + '</b></td><td></td><td></td><td class="num"><b>' + rp(nilai) + '</b></td></tr></tbody></table></div></div>' +
        panduan() +
        (tenagaP ? '<div class="card"><div class="card-h"><h2>Tenaga</h2><a class="btn ghost sm" href="#" data-go="sdm">Kelola ' + ic('arrow', 'i-s') + '</a></div><div class="card-b stack">' + ringkasTenaga() + '</div></div>' : '');
      if (sekolah) {
        h += '<div class="card"><div class="card-h"><h2>Siswa</h2></div><div class="card-b">' +
          kpi([['Siswa aktif', num(siswaTotal()), data.siswa.length ? 'di ' + num(data.siswa.length) + ' tingkat' : 'belum diisi'], ['Tingkat', num(data.siswa.length)]]) + '</div></div>';
      }
      if (kampus) {
        h += '<div class="card"><div class="card-h"><h2>Akademik</h2></div><div class="card-b stack">' +
          kpi([['Mahasiswa aktif', num(mhsTotal(data.prodi)), 'Semester 1-8'], ['Fakultas', num(distinct(data.prodi, function (p) { return p.fakultas; }))], ['Program studi', num(data.prodi.length)], ['Alumni tercatat', num(s.alumni)]]) +
          '<div><h3 class="unit-g">Mahasiswa per semester</h3><div class="smt-grid">' +
          SMT.map(function (n) { return '<div><span>Smt ' + n + '</span><b>' + num(totalSmt(data.prodi, n)) + '</b></div>'; }).join('') + '</div></div></div></div>';
      }
      box.innerHTML = h;
      box.onclick = function (e) {
        var b = e.target.closest ? e.target.closest('[data-go]') : null;
        if (b) { e.preventDefault(); TAB = b.getAttribute('data-go'); draw(); }
      };
    }

    /* ---------- ringkasan tenaga: dipakai tab Ringkasan dan tab Tenaga ---------- */
    function rata(list, f) {
      var v = list.map(function (x) { return x[f]; }).filter(function (x) { return x != null && x !== ''; }).map(Number);
      return v.length ? v.reduce(function (a, x) { return a + x; }, 0) / v.length : null;
    }
    function tahun(x) { return x == null ? '–' : (Math.round(x * 10) / 10).toLocaleString('id-ID') + ' tahun'; }
    /* kalimat cara hitung tenaga: bagian mahasiswa atau siswa hanya untuk AUM Pendidikan, tidak untuk PRM dan AUM lain */
    function caraTenaga() {
      var t = 'Dihitung dalam orang dan tidak ikut nilai rupiah.';
      if (kampus) return t + ' Ditambah mahasiswa per semester, program studi, fakultas, dan alumni.';
      if (sekolah) return t + ' Ditambah siswa per tingkat.';
      return t;
    }
    function siswaTotal() { return data.siswa.reduce(function (a, x) { return a + (Number(x.jumlah) || 0); }, 0); }
    function ringkasTenaga() {
      var T = data.tenaga, aktifM = T.filter(function (t) { return t.aktif_muhammadiyah; }).length;
      return kpi([
        ['Total tenaga', num(T.length) + ' orang', T.length ? (KAT.length > 1 ? 'dari ' + num(KAT.filter(function (k) { return T.some(function (t) { return t.kategori === k; }); }).length) + ' jenis tenaga' : '') : 'belum diisi'],
        ['Aktif Muhammadiyah', num(aktifM) + ' orang', T.length ? num(Math.round(aktifM / T.length * 100)) + '% dari tenaga' : ''],
        ['Rata-rata usia', tahun(rata(T, 'usia')), rata(T, 'usia') == null ? 'belum diisi' : ''],
        ['Rata-rata masa kerja', tahun(rata(T, 'masa_kerja')), rata(T, 'masa_kerja') == null ? 'belum diisi' : '']
      ]) + '<div class="keu-rek"><div><h3>Menurut jenis tenaga</h3><dl>' + KAT.map(function (k) {
        var l = T.filter(function (t) { return t.kategori === k; });
        return '<dt>' + esc(C.tenagaJudul(k, kampus)) + '</dt><dd>' + num(l.length) + ' orang' + (l.length ? ' · ' + num(l.filter(function (t) { return t.aktif_muhammadiyah; }).length) + ' aktif' : '') + '</dd>';
      }).join('') + '</dl></div></div>';
    }

    /* panduan: tiap kelompok dan jenis dijelaskan untuk apa, apa yang dicatat, dan cara menghitungnya; teks dari shared/aset-jenis.js */
    function panduan() {
      var T = C.TENAGA;
      return '<div class="card"><div class="card-h"><h2>Panduan jenis aset</h2><span class="hint">Untuk apa, apa yang dicatat, dan cara menghitungnya</span></div><div class="card-b as-jenis as-pandu">' +
        C.G.map(function (g) {
          return '<div class="as-jg" style="--gc:' + g.warna + '"><div class="as-jh"><i class="sw" style="background:' + g.warna + '"></i><b>' + esc(g.judul) + '</b></div><p class="as-jk">' + esc(seb(g.fungsi)) + ' ' + esc(seb(g.cara)) + '</p>' +
            g.jenis.map(function (j) {
              return '<div class="as-pd"><b>' + esc(j.judul) + '</b><span>' + esc(cth(j.k, 'fungsi')) + '</span><div class="pr"><em class="pk">Dicatat</em><i class="pt" aria-hidden="true">:</i><p>' + esc(cth(j.k, 'isi')) + '</p></div><div class="pr"><em class="pk">Cara hitung</em><i class="pt" aria-hidden="true">:</i><p>' + esc(cth(j.k, 'cara')) + '</p></div></div>';
            }).join('') + '</div>';
        }).join('') +
        (tenagaP ? '<div class="as-jg" style="--gc:' + T.warna + '"><div class="as-jh"><i class="sw" style="background:' + T.warna + '"></i><b>' + esc(T.judul) + '</b></div><p class="as-jk">' + esc(seb(T.fungsi)) + ' ' + esc(seb(caraTenaga())) + '</p></div>' : '') +
        '</div></div>';
    }

    /* ---------- sertifikat: rekap tanah dan bangunan unit ini ---------- */
    function sertifikat(box) {
      var rows = data.aset.filter(function (x) { return x.jenis === 'tanah' || x.jenis === 'bangunan'; }).map(function (x) {
        return Object.assign({}, x, { unit: nmU, unit_id: u.id, kelompok: u.kelompok || '', jenis_dokumen: x.jenis_dokumen, nilai: x.nilai });
      }).sort(function (a, b) { return (a.jenis === 'tanah' ? 0 : 1) - (b.jenis === 'tanah' ? 0 : 1) || String(a.nama).localeCompare(String(b.nama), 'id'); });
      box.innerHTML = '<div class="card"><div class="card-h"><h2>Sertifikat · ' + esc(nmU) + '</h2><span class="lock-left">' +
        '<button class="btn lime sm" type="button" data-tambah="tanah">' + ic('plus', 'i-s') + 'Tambah tanah</button><button class="btn sm" type="button" data-tambah="bangunan">' + ic('plus', 'i-s') + 'Tambah bangunan</button></span></div>' +
        '<div class="card-b"><p class="hint" style="margin:0">Satu baris untuk satu tanah atau bangunan. Isi nomor sertifikat, atas nama, tanggal dan harga perolehan, serta tempat penyimpanan lewat tombol Ubah pada baris. ' +
        'Tanah yang punya beberapa sertifikat dicatat satu per satu.' + (aumP ? ' Majelis Pendayagunaan Wakaf melihat rekap ini untuk seluruh AUM.' : '') + '</p></div></div><div id="srHost"></div>';
      PCM.asetSertifikat.panel(document.getElementById('srHost'), rows, {
        esc: esc, ic: ic, unit: false, berkas: nmU,
        aksi: function (r) { var a = data.aset.filter(function (x) { return x.id === r.id; })[0]; if (a) formAset(a.jenis, a); },
        kosong: '<div class="empty">Belum ada tanah atau bangunan. Tekan Tambah tanah, lalu isi data sertifikatnya.</div>'
      });
      box.onclick = function (e) {
        var b = e.target.closest ? e.target.closest('[data-tambah]') : null;
        if (b) formAset(b.getAttribute('data-tambah'));
      };
    }

    /* ---------- daftar satu jenis aset ---------- */
    function digit(s) { return String(s || '').replace(/\D/g, ''); }
    function tglIso(x) { return x ? String(x).slice(0, 10) : ''; }
    function baris2(label, v) { return v ? '<div class="hint">' + esc(label) + ': ' + esc(v) + '</div>' : ''; }

    function daftar(box, jenis) {
      var J = C.J[jenis], list = sumJenis(jenis), lahan = J.lahan, seluruh = J.seluruh;
      var sum = nilJ(list), jml = jmlJ(list), luas = list.reduce(function (a, x) { return a + (Number(x.luas_m2) || 0); }, 0);
      /* kolom nama memuat merek, fungsi, letak, dan keterangan di bawah nama supaya satu baris tetap rapat */
      function nm(a) {
        return '<b>' + esc(a.nama) + '</b>' + (J.merek ? baris2('Merek atau tipe', a.merek) : '') + baris2('Fungsi', a.fungsi) + (J.tempat ? baris2('Ditempatkan di', a.lokasi) : '') + (a.keterangan ? '<div class="hint">' + esc(a.keterangan) + '</div>' : '');
      }
      function perolehan(a) {
        var w = a.tgl_perolehan ? K.tgl(a.tgl_perolehan) : a.tahun_beli ? String(a.tahun_beli) : '–', asal = C.AM[a.asal_perolehan];
        return esc(w) + (asal ? '<div class="hint">' + esc(asal.n) + '</div>' : '');
      }
      function koordinat(a) {
        return C.koorAda(a) ? '<a class="as-peta" href="' + esc(C.petaUrl(a)) + '" target="_blank" rel="noopener noreferrer" title="Buka di Google Maps">' + esc(C.koorTeks(a)) + '</a>' : '<span class="hint">–</span>';
      }
      function dokumen(a) {
        var d = C.DM[a.jenis_dokumen];
        return d ? '<span class="pill ' + (/^(shm|wakaf|hgb|hp|hpl)$/.test(a.jenis_dokumen) ? 'p-done' : 'p-wait') + '" title="' + esc(d.n) + '">' + esc(d.s) + '</span>' + (a.no_dokumen ? '<div class="hint">' + esc(a.no_dokumen) + '</div>' : '') : '<span class="hint">belum diisi</span>';
      }
      var cols = [{ h: J.nama, v: nm }];
      if (lahan) {
        if (J.tempat === false) cols.push({ h: 'Lokasi', v: function (a) { return esc(a.lokasi || ''); } });
        cols.push({ h: 'Luas (m²)', c: 'num', v: function (a) { return num(a.luas_m2); }, f: num(luas) });
        cols.push({ h: jenis === 'tanah' ? 'Bidang' : 'Jumlah', c: 'num', v: function (a) { return num(a.jumlah); }, f: num(jml) });
        if (J.peta) cols.push({ h: 'Koordinat', v: koordinat });
        if (J.dok) cols.push({ h: 'Dokumen', v: dokumen });
        cols.push({ h: 'Perolehan', v: perolehan });
        if (J.kond) cols.push({ h: 'Kondisi', v: function (a) { return esc(a.kondisi || '–'); } });
      } else {
        cols.push({ h: 'Perolehan', v: perolehan });
        if (!seluruh) cols.push({ h: 'Nilai per unit', c: 'num', v: function (a) { return rp(a.nilai); } });
        if (J.kond) cols.push({ h: 'Kondisi', v: function (a) { return esc(a.kondisi || '–'); } });
        cols.push({ h: 'Jumlah', c: 'num', v: function (a) { return num(a.jumlah); }, f: num(jml) });
      }
      cols.push({ h: seluruh ? 'Nilai' : 'Total nilai', c: 'num nilai', v: function (a) { return rp(total(a)); }, f: rp(sum) });
      var head = cols.map(function (c) { return '<th' + (c.c ? ' class="' + c.c + '"' : '') + '>' + esc(c.h) + '</th>'; }).join('') + '<th></th>';
      var rows = list.map(function (a) {
        var act = '<td class="act-c"><button class="btn xs" type="button" data-a="ubah" data-id="' + esc(a.id) + '">Ubah</button> <button class="btn xs ghost" type="button" data-a="hapus" data-id="' + esc(a.id) + '" aria-label="Hapus">' + ic('trash', 'i-s') + '</button></td>';
        return '<tr>' + cols.map(function (c) { return '<td' + (c.c ? ' class="' + c.c + '"' : '') + '>' + c.v(a) + '</td>'; }).join('') + act + '</tr>';
      }).join('');
      var foot = '<tr class="as-tr">' + cols.map(function (c, i) { return i === 0 ? '<td><b>Total</b></td>' : c.f != null ? '<td class="' + (c.c || 'num') + '"><b>' + c.f + '</b></td>' : '<td></td>'; }).join('') + '<td></td></tr>';
      var info = '<div class="as-info" style="--gc:' + C.GM[J.g].warna + '"><div><span>Untuk apa</span><p>' + esc(cth(jenis, 'fungsi')) + '</p></div><div><span>Yang dicatat</span><p>' + esc(cth(jenis, 'isi')) + '</p></div><div><span>Cara menghitung</span><p>' + esc(cth(jenis, 'cara')) + '</p></div></div>';
      box.innerHTML = '<div class="card"><div class="card-h"><h2>' + esc(J.judul) + ' · ' + esc(nmU) + '</h2><button class="btn lime sm" type="button" id="asTambah">' + ic('plus', 'i-s') + 'Tambah ' + esc(J.kata) + '</button></div>' + info +
        (list.length ? '<div class="tbl-wrap"><table class="tbl lst as-daftar"><thead><tr>' + head + '</tr></thead><tbody>' + rows + foot + '</tbody></table></div>'
          : '<div class="empty">Belum ada data ' + esc(J.kata) + '. Tekan Tambah.</div>') + '</div>';
      document.getElementById('asTambah').addEventListener('click', function () { formAset(jenis); });
      box.onclick = function (e) {
        var b = e.target.closest ? e.target.closest('[data-a]') : null;
        if (!b) return;
        var a = list.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0];
        if (!a) return;
        if (b.getAttribute('data-a') === 'ubah') formAset(jenis, a);
        else K.konfirmasi('Hapus data', 'Hapus "' + a.nama + '" dari daftar ' + J.kata + '? Tidak bisa dikembalikan.', 'Hapus', true).then(function (ok) {
          if (!ok) return;
          D.remove('aset', 'id=eq.' + a.id).then(function () { K.toast('Data dihapus.'); segarkan(); }, function (er) { K.toast(er.message || 'Gagal menghapus.'); });
        });
      };
    }

    /* Isian satu catatan aset, dibagi bagian: identitas (nama, merek, fungsi, letak), jumlah dan nilai, perolehan, dan khusus tanah dan bangunan dokumen kepemilikan. */
    function formAset(jenis, a) {
      var J = C.J[jenis], baru = !a, lahan = J.lahan, dok = J.dok, letak = lahan || J.tempat;
      a = a || { jumlah: 1 };
      function sec(t) { return '<p class="fsec">' + esc(t) + '</p>'; }
      var asalOpt = [['', 'Belum diisi']].concat(C.ASAL.map(function (x) { return [x.k, x.n]; }));
      var dokOpt = [['', 'Belum diisi']].concat(C.dokUntuk(jenis).map(function (x) { return [x.k, x.n]; }));
      var m = K.form((baru ? 'Tambah ' : 'Ubah ') + J.kata, '<div class="fgrid">' +
        F(J.nama, K.inp('asNama', a.nama || '', 'maxlength="300" placeholder="' + esc(cth(jenis, 'ph')) + '"'), { f: 'asNama', req: true, full: true }) +
        (J.merek ? F('Merek, tipe, atau spesifikasi', K.inp('asMerek', a.merek || '', 'maxlength="200" placeholder="' + esc(cth(jenis, 'mph')) + '"'), { f: 'asMerek', full: true }) : '') +
        F('Fungsi atau penggunaan di ' + LB, K.inp('asFungsi', a.fungsi || '', 'maxlength="500" placeholder="' + esc(cth(jenis, 'fph')) + '"'), { f: 'asFungsi', full: true, hint: 'Dipakai untuk apa di ' + LB + ' ini.' }) +
        (letak ? F(lahan ? 'Lokasi' : 'Ditempatkan di', K.inp('asLok', a.lokasi || '', 'maxlength="300" placeholder="' + esc(lahan ? cth(jenis, 'lokasi') : cth(jenis, 'tempat')) + '"'), { f: 'asLok', full: true }) : '') +
        (J.peta ? F('Titik koordinat', K.inp('asKoor', C.koorTeks(a), 'maxlength="60" autocomplete="off" inputmode="text" placeholder="mis. -7.6050, 109.5100"'), { f: 'asKoor', full: true, hint: 'Boleh dikosongkan. Di Google Maps tekan lama atau klik kanan pada titik lokasi, lalu salin dua angka yang muncul (garis lintang, garis bujur) dan tempel di sini.' }) : '') +
        sec('Jumlah dan nilai') +
        F(J.jumlah, K.inp('asJml', a.jumlah == null ? 1 : a.jumlah, 'inputmode="numeric" autocomplete="off"'), { f: 'asJml' }) +
        F(J.nilai, K.inp('asNilai', a.nilai ? Number(a.nilai).toLocaleString('id-ID') : '', 'inputmode="numeric" autocomplete="off" placeholder="0"'), { f: 'asNilai' }) +
        (lahan ? F(J.luas, K.inp('asLuas', a.luas_m2 ? Number(a.luas_m2).toLocaleString('id-ID') : '', 'inputmode="numeric" autocomplete="off" placeholder="0"'), { f: 'asLuas' }) : '') +
        (J.kond ? F('Kondisi', K.sel('asKond', KOND.map(function (k) { return [k, k.charAt(0).toUpperCase() + k.slice(1)]; }), a.kondisi || 'baik'), { f: 'asKond' }) : '') +
        sec('Perolehan') +
        F('Asal perolehan', K.sel('asAsal', asalOpt, a.asal_perolehan || ''), { f: 'asAsal' }) +
        (dok ? F('Tanggal perolehan', K.inp('asTgl', tglIso(a.tgl_perolehan), 'type="date" min="1900-01-01" max="2200-12-31"'), { f: 'asTgl' }) : '') +
        F('Tahun beli', K.inp('asTh', a.tahun_beli || '', 'inputmode="numeric" maxlength="4" placeholder="mis. 2021" autocomplete="off"'), { f: 'asTh', hint: dok ? 'Boleh kosong bila tanggal perolehan diisi.' : '' }) +
        (dok ? F('Harga perolehan (Rp)', K.inp('asHarga', a.harga_perolehan != null ? Number(a.harga_perolehan).toLocaleString('id-ID') : '', 'inputmode="numeric" autocomplete="off" placeholder="0"'), { f: 'asHarga', hint: 'Tanah wakaf atau hibah boleh diisi 0 atau dikosongkan.' }) : '') +
        (dok ? sec('Dokumen kepemilikan') +
          F('Jenis dokumen', K.sel('asDok', dokOpt, a.jenis_dokumen || ''), { f: 'asDok' }) +
          F('Nomor dokumen', K.inp('asNoDok', a.no_dokumen || '', 'maxlength="100" placeholder="mis. 01234 atau 11.04.10.02.1.00123"'), { f: 'asNoDok' }) +
          (jenis === 'tanah' ? F('NIB (Nomor Identifikasi Bidang)', K.inp('asNib', a.nib || '', 'maxlength="50" inputmode="numeric" autocomplete="off"'), { f: 'asNib' }) : '') +
          F('Atas nama', K.inp('asAn', a.atas_nama || '', 'maxlength="200" placeholder="mis. Persyarikatan Muhammadiyah"'), { f: 'asAn' }) +
          F('Berlaku sampai', K.inp('asBerlaku', tglIso(a.berlaku_sampai), 'type="date" min="1900-01-01" max="2300-12-31"'), { f: 'asBerlaku', hint: 'Isi untuk HGB, Hak Pakai, atau HPL.' }) +
          F('Dokumen asli disimpan di', K.inp('asSimpan', a.penyimpanan || '', 'maxlength="300" placeholder="mis. Brankas kantor PCM, Bank BSI Gombong, notaris"'), { f: 'asSimpan', full: true }) : '') +
        F('Keterangan', K.inp('asKet', a.keterangan || '', 'maxlength="1000"'), { f: 'asKet', full: true }) +
        '</div>', baru ? 'Tambah' : 'Simpan', function (mm) {
          var nama = K.v(mm.root, 'asNama');
          if (!nama) throw new Error('Isi ' + J.nama.toLowerCase() + '.');
          var th = digit(K.v(mm.root, 'asTh')), tgl = dok ? K.v(mm.root, 'asTgl') : '', bs = dok ? K.v(mm.root, 'asBerlaku') : '';
          if (th && (Number(th) < 1900 || Number(th) > 2200)) throw new Error('Tahun beli harus antara 1900 dan 2200.');
          if (tgl) {
            var y = Number(tgl.slice(0, 4));
            if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl) || y < 1900 || y > 2200) throw new Error('Tanggal perolehan harus antara tahun 1900 dan 2200.');
            if (th && Number(th) !== y) throw new Error('Tahun beli tidak sama dengan tanggal perolehan. Samakan, atau kosongkan tahun beli.');
            th = String(y);
          }
          if (bs && (!/^\d{4}-\d{2}-\d{2}$/.test(bs) || Number(bs.slice(0, 4)) < 1900)) throw new Error('Tanggal masa berlaku tidak valid.');
          if (tgl && bs && bs < tgl) throw new Error('Masa berlaku tidak boleh lebih awal dari tanggal perolehan.');
          var koor = J.peta ? C.bacaKoor(K.v(mm.root, 'asKoor')) : { kosong: true };
          if (koor.err) throw new Error(koor.err);
          var rec = {
            nama: nama, tahun_beli: th ? Number(th) : null, nilai: K.n(mm.root, 'asNilai'), jumlah: K.n(mm.root, 'asJml'),
            kondisi: J.kond ? K.v(mm.root, 'asKond') : null, luas_m2: lahan ? K.n(mm.root, 'asLuas') : null,
            lokasi: letak ? (K.v(mm.root, 'asLok') || null) : null, keterangan: K.v(mm.root, 'asKet') || null,
            fungsi: K.v(mm.root, 'asFungsi') || null, asal_perolehan: K.v(mm.root, 'asAsal') || null
          };
          if (J.merek) rec.merek = K.v(mm.root, 'asMerek') || null;
          if (J.peta) { rec.latitude = koor.kosong ? null : koor.lat; rec.longitude = koor.kosong ? null : koor.lng; }
          if (dok) {
            var hg = digit(K.v(mm.root, 'asHarga'));
            rec.tgl_perolehan = tgl || null; rec.harga_perolehan = hg === '' ? null : Number(hg);
            rec.jenis_dokumen = K.v(mm.root, 'asDok') || null; rec.no_dokumen = K.v(mm.root, 'asNoDok') || null;
            rec.nib = jenis === 'tanah' ? (K.v(mm.root, 'asNib') || null) : null;
            rec.atas_nama = K.v(mm.root, 'asAn') || null; rec.berlaku_sampai = bs || null; rec.penyimpanan = K.v(mm.root, 'asSimpan') || null;
          }
          var job = baru ? D.insert('aset', Object.assign({ unit_id: u.id, jenis: jenis }, rec)) : D.update('aset', 'id=eq.' + a.id, rec);
          return job.then(function () { K.toast('Data tersimpan.'); return segarkan(); });
        });
      K.angka(m.$('#asNilai'));
      K.angka(m.$('#asJml'), 9);
      if (lahan) K.angka(m.$('#asLuas'));
      if (dok) K.angka(m.$('#asHarga'));
    }

    /* ---------- tenaga dan akademik ---------- */
    function simpanSdm(patch) {
      return D.update('aum_data', 'unit_id=eq.' + u.id, patch).then(null, function (e) {
        if (/^Perubahan tidak tersimpan/.test(e.message || '')) return D.insert('aum_data', Object.assign({ unit_id: u.id }, patch));
        throw e;
      });
    }

    /* satu kartu per jenis tenaga: daftar orang dengan usia, masa kerja, dan aktif atau tidaknya di Muhammadiyah */
    function kartuTenaga(k) {
      var l = data.tenaga.filter(function (t) { return t.kategori === k; }), jd = C.tenagaJudul(k, kampus), kt = C.tenagaKata(k, kampus);
      var ket = C.TM[k] && C.TM[k].ket ? C.TM[k].ket : '';
      var aktifM = l.filter(function (t) { return t.aktif_muhammadiyah; }).length;
      var rows = l.map(function (t) {
        return '<tr><td><b>' + esc(t.nama) + '</b>' + (t.bidang ? '<div class="hint">' + esc(t.bidang) + '</div>' : '') + (t.keterangan ? '<div class="hint">' + esc(t.keterangan) + '</div>' : '') + '</td>' +
          '<td class="num">' + (t.usia != null ? num(t.usia) + ' th' : '–') + '</td><td class="num">' + (t.masa_kerja != null ? num(t.masa_kerja) + ' th' : '–') + '</td>' +
          '<td>' + (t.aktif_muhammadiyah ? '<span class="pill p-done">Aktif</span>' : '<span class="hint">Tidak aktif</span>') + '</td>' +
          '<td class="act-c"><button class="btn xs" type="button" data-t="ubah" data-id="' + esc(t.id) + '">Ubah</button> <button class="btn xs ghost" type="button" data-t="hapus" data-id="' + esc(t.id) + '" aria-label="Hapus ' + esc(t.nama) + '">' + ic('trash', 'i-s') + '</button></td></tr>';
      }).join('');
      var foot = '<tr class="as-tr"><td><b>' + num(l.length) + ' orang</b></td><td class="num"><b>' + tahun(rata(l, 'usia')) + '</b><div class="hint">rata-rata</div></td><td class="num"><b>' + tahun(rata(l, 'masa_kerja')) + '</b><div class="hint">rata-rata</div></td>' +
        '<td><b>' + num(aktifM) + ' aktif</b></td><td></td></tr>';
      return '<div class="card" data-kat="' + k + '"><div class="card-h"><h2>' + esc(jd) + (ket && k !== 'pengajar' ? ' <span class="hint">' + esc(ket) + '</span>' : '') + '</h2>' +
        '<button class="btn lime sm" type="button" data-tambah-t="' + k + '">' + ic('plus', 'i-s') + 'Tambah ' + esc(kt) + '</button></div>' +
        (l.length ? '<div class="tbl-wrap"><table class="tbl lst as-tenaga-t"><thead><tr><th>Nama</th><th class="num">Usia</th><th class="num">Masa kerja</th><th>Aktif Muhammadiyah</th><th></th></tr></thead><tbody>' + rows + foot + '</tbody></table></div>'
          : '<div class="empty">Belum ada data ' + esc(kt) + '. Tekan Tambah, lalu isi nama, usia, masa kerja, dan aktif atau tidaknya di Muhammadiyah.</div>') + '</div>';
    }

    function sdm(box) {
      box.innerHTML = '<div class="card"><div class="card-h"><h2>Tenaga · ' + esc(nmU) + '</h2></div><div class="card-b stack">' + ringkasTenaga() +
        '<p class="hint" style="margin:0">Satu baris untuk satu orang. Usia dan masa kerja diisi dalam tahun saat data dicatat; perbarui bila sudah berganti tahun. Rata-rata dihitung dari yang sudah diisi.</p></div></div>' +
        KAT.map(kartuTenaga).join('') +
        (sekolah ? kartuSiswa() : '') +
        (kampus ? akademik() : '');
      box.onclick = function (e) {
        var t = e.target.closest ? e.target.closest('[data-tambah-t],[data-t],[data-sw],[data-sw-tambah],[data-p],#prTambah,#alEd') : null;
        if (!t) return;
        var id = t.getAttribute('data-id');
        if (t.hasAttribute('data-tambah-t')) { formTenaga(t.getAttribute('data-tambah-t')); return; }
        if (t.hasAttribute('data-t')) {
          var x = data.tenaga.filter(function (r) { return r.id === id; })[0];
          if (!x) return;
          if (t.getAttribute('data-t') === 'ubah') formTenaga(x.kategori, x);
          else K.konfirmasi('Hapus data', 'Hapus "' + x.nama + '" dari daftar ' + C.tenagaKata(x.kategori, kampus) + '? Tidak bisa dikembalikan.', 'Hapus', true).then(function (ok) {
            if (!ok) return;
            D.remove('unit_tenaga', 'id=eq.' + x.id).then(function () { K.toast('Data dihapus.'); segarkan(); }, function (er) { K.toast(er.message || 'Gagal menghapus.'); });
          });
          return;
        }
        if (t.hasAttribute('data-sw-tambah')) { formSiswa(); return; }
        if (t.hasAttribute('data-sw')) {
          var w = data.siswa.filter(function (r) { return r.id === id; })[0];
          if (!w) return;
          if (t.getAttribute('data-sw') === 'ubah') formSiswa(w);
          else K.konfirmasi('Hapus tingkat', 'Hapus "' + w.tingkat + '" beserta jumlah siswanya? Tidak bisa dikembalikan.', 'Hapus', true).then(function (ok) {
            if (!ok) return;
            D.remove('aum_siswa', 'id=eq.' + w.id).then(function () { K.toast('Tingkat dihapus.'); segarkan(); }, function (er) { K.toast(er.message || 'Gagal menghapus.'); });
          });
          return;
        }
        if (t.id === 'alEd') { formAlumni(); return; }
        if (t.id === 'prTambah') { formProdi(); return; }
        if (t.hasAttribute('data-p')) {
          var p = data.prodi.filter(function (r) { return r.id === id; })[0];
          if (!p) return;
          if (t.getAttribute('data-p') === 'ubah') formProdi(p);
          else K.konfirmasi('Hapus program studi', 'Hapus "' + p.prodi + '" beserta jumlah mahasiswanya? Tidak bisa dikembalikan.', 'Hapus', true).then(function (ok) {
            if (!ok) return;
            D.remove('aum_prodi', 'id=eq.' + p.id).then(function () { K.toast('Program studi dihapus.'); segarkan(); }, function (er) { K.toast(er.message || 'Gagal menghapus.'); });
          });
        }
      };
    }

    /* isian satu orang tenaga. Nama wajib; usia dan masa kerja boleh dikosongkan dan diisi belakangan. */
    function formTenaga(kat, t) {
      var baru = !t, B = C.TM[kat], kt = C.tenagaKata(kat, kampus);
      t = t || {};
      var bidangLabel = kat === 'pengajar' && kampus ? 'Program studi atau jabatan' : B.bidang;
      var bph = kat === 'pengajar' && kampus ? 'mis. Dosen Teknik Informatika, ketua program studi' : B.bph;
      var m = K.form((baru ? 'Tambah ' : 'Ubah ') + kt,
        '<div class="fgrid">' +
        F('Nama', K.inp('tnNama', t.nama || '', 'maxlength="200" autocomplete="off"'), { f: 'tnNama', req: true, full: true }) +
        F(bidangLabel, K.inp('tnBidang', t.bidang || '', 'maxlength="200" autocomplete="off" placeholder="' + esc(bph) + '"'), { f: 'tnBidang', full: true }) +
        F('Usia (tahun)', K.inp('tnUsia', t.usia == null ? '' : t.usia, 'inputmode="numeric" autocomplete="off" placeholder="mis. 35"'), { f: 'tnUsia' }) +
        F('Masa kerja (tahun)', K.inp('tnMasa', t.masa_kerja == null ? '' : t.masa_kerja, 'inputmode="numeric" autocomplete="off" placeholder="mis. 7"'), { f: 'tnMasa', hint: 'Sudah berapa tahun bekerja di ' + LB + ' ini. Isi 0 bila baru.' }) +
        '<label class="chk field full"><input type="checkbox" id="tnAktif"' + (t.aktif_muhammadiyah ? ' checked' : '') + '> Aktif di Muhammadiyah (anggota, pengurus, atau mengikuti kegiatan persyarikatan)</label>' +
        F('Keterangan', K.inp('tnKet', t.keterangan || '', 'maxlength="500"'), { f: 'tnKet', full: true }) +
        '</div>', baru ? 'Tambah' : 'Simpan', function (mm) {
          var nama = K.v(mm.root, 'tnNama');
          if (!nama) throw new Error('Isi nama.');
          var us = digit(K.v(mm.root, 'tnUsia')), mk = digit(K.v(mm.root, 'tnMasa'));
          if (us !== '' && (Number(us) < 15 || Number(us) > 100)) throw new Error('Usia harus antara 15 dan 100 tahun.');
          if (mk !== '' && Number(mk) > 70) throw new Error('Masa kerja paling lama 70 tahun.');
          if (us !== '' && mk !== '' && Number(mk) > Number(us) - 14) throw new Error('Masa kerja tidak masuk akal untuk usia itu. Periksa lagi usia dan masa kerja.');
          var rec = {
            nama: nama, bidang: K.v(mm.root, 'tnBidang') || null, usia: us === '' ? null : Number(us), masa_kerja: mk === '' ? null : Number(mk),
            aktif_muhammadiyah: !!mm.$('#tnAktif').checked, keterangan: K.v(mm.root, 'tnKet') || null
          };
          var job = baru ? D.insert('unit_tenaga', Object.assign({ unit_id: u.id, kategori: kat }, rec)) : D.update('unit_tenaga', 'id=eq.' + t.id, rec);
          return job.then(function () { K.toast('Data tersimpan.'); return segarkan(); });
        });
      K.angka(m.$('#tnUsia'), 3);
      K.angka(m.$('#tnMasa'), 2);
    }

    /* siswa per tingkat untuk AUM Pendidikan yang bukan perguruan tinggi */
    function kartuSiswa() {
      var l = data.siswa;
      return '<div class="card" id="siswaKartu"><div class="card-h"><h2>Siswa per tingkat</h2><button class="btn lime sm" type="button" data-sw-tambah>' + ic('plus', 'i-s') + 'Tambah tingkat</button></div>' +
        '<div class="card-b">' + kpi([['Siswa aktif', num(siswaTotal()), l.length ? 'di ' + num(l.length) + ' tingkat' : 'belum diisi'], ['Tingkat', num(l.length)]]) + '</div>' +
        (l.length ? '<div class="tbl-wrap"><table class="tbl lst"><thead><tr><th>Tingkat atau kelas</th><th class="num">Jumlah siswa</th><th></th></tr></thead><tbody>' +
          l.map(function (w) {
            return '<tr><td><b>' + esc(w.tingkat) + '</b></td><td class="num">' + num(w.jumlah) + '</td><td class="act-c"><button class="btn xs" type="button" data-sw="ubah" data-id="' + esc(w.id) + '">Ubah</button> <button class="btn xs ghost" type="button" data-sw="hapus" data-id="' + esc(w.id) + '" aria-label="Hapus ' + esc(w.tingkat) + '">' + ic('trash', 'i-s') + '</button></td></tr>';
          }).join('') + '<tr class="as-tr"><td><b>Total</b></td><td class="num"><b>' + num(siswaTotal()) + '</b></td><td></td></tr></tbody></table></div>'
          : '<div class="empty">Belum ada data siswa. Tekan Tambah tingkat, lalu isi jumlah siswa tiap tingkat atau kelas.</div>') + '</div>';
    }

    function formSiswa(w) {
      var baru = !w;
      w = w || {};
      var m = K.form(baru ? 'Tambah tingkat siswa' : 'Ubah tingkat siswa', '<div class="fgrid">' +
        F('Tingkat atau kelas', K.inp('swTingkat', w.tingkat || '', 'maxlength="100" list="swList" autocomplete="off" placeholder="mis. Kelas 1"'), { f: 'swTingkat', req: true }) +
        '<datalist id="swList">' + C.TINGKAT.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
        F('Jumlah siswa', K.inp('swJml', w.jumlah == null ? 0 : w.jumlah, 'inputmode="numeric" autocomplete="off"'), { f: 'swJml' }) + '</div>', baru ? 'Tambah' : 'Simpan', function (mm) {
          var tk = K.v(mm.root, 'swTingkat');
          if (!tk) throw new Error('Isi tingkat atau kelas.');
          var rec = { tingkat: tk, jumlah: K.n(mm.root, 'swJml') };
          if (rec.jumlah > 100000) throw new Error('Jumlah siswa paling banyak 100.000 per tingkat.');
          var job = baru ? D.insert('aum_siswa', Object.assign({ unit_id: u.id }, rec)) : D.update('aum_siswa', 'id=eq.' + w.id, rec);
          return job.then(function () { K.toast('Data siswa tersimpan.'); return segarkan(); }, function (e) {
            if (/duplicate key|unique/i.test((e && e.message) || '')) throw new Error('Tingkat itu sudah ada di ' + LB + ' ini.');
            throw e;
          });
        });
      K.angka(m.$('#swJml'), 6);
    }

    function formAlumni() {
      var m = K.form('Ubah jumlah alumni', '<div class="fgrid">' + F('Alumni tercatat', K.inp('alJml', data.sdm.alumni || 0, 'inputmode="numeric" autocomplete="off"'), { f: 'alJml' }) + '</div>', 'Simpan', function (mm) {
        return simpanSdm({ alumni: K.n(mm.root, 'alJml') }).then(function () { K.toast('Data alumni tersimpan.'); return segarkan(); });
      });
      K.angka(m.$('#alJml'), 9);
    }

    function akademik() {
      var pr = data.prodi, s = data.sdm;
      return '<div class="card"><div class="card-h"><h2>Mahasiswa per program studi</h2><span class="lock-left"><button class="btn sm" type="button" id="alEd">' + ic('pen', 'i-s') + 'Ubah alumni</button><button class="btn lime sm" type="button" id="prTambah">' + ic('plus', 'i-s') + 'Tambah prodi</button></span></div><div class="card-b stack">' +
        kpi([['Mahasiswa aktif', num(mhsTotal(pr)), 'Semester 1-8'], ['Fakultas', num(distinct(pr, function (p) { return p.fakultas; }))], ['Program studi', num(pr.length)], ['Alumni tercatat', num(s.alumni)]]) + '</div>' +
        (pr.length ? '<div class="tbl-wrap"><table class="tbl lst"><thead><tr><th>Fakultas</th><th>Program studi</th>' + SMT.map(function (n) { return '<th class="num">Smt ' + n + '</th>'; }).join('') + '<th class="num">Total</th><th></th></tr></thead><tbody>' +
          pr.map(function (p) {
            var t = SMT.reduce(function (a, n) { return a + (Number(p['smt' + n]) || 0); }, 0);
            return '<tr><td>' + esc(p.fakultas) + '</td><td>' + esc(p.prodi) + '</td>' + SMT.map(function (n) { return '<td class="num">' + num(p['smt' + n]) + '</td>'; }).join('') +
              '<td class="num"><b>' + num(t) + '</b></td><td class="act-c"><button class="btn xs" type="button" data-p="ubah" data-id="' + esc(p.id) + '">Ubah</button> <button class="btn xs ghost" type="button" data-p="hapus" data-id="' + esc(p.id) + '" aria-label="Hapus">' + ic('trash', 'i-s') + '</button></td></tr>';
          }).join('') +
          '<tr><td><b>Total</b></td><td></td>' + SMT.map(function (n) { return '<td class="num"><b>' + num(totalSmt(pr, n)) + '</b></td>'; }).join('') + '<td class="num"><b>' + num(mhsTotal(pr)) + '</b></td><td></td></tr></tbody></table></div>'
          : '<div class="empty">Belum ada program studi. Tekan Tambah prodi, lalu isi jumlah mahasiswa tiap semester.</div>') + '</div>';
    }

    function formProdi(p) {
      var baru = !p;
      p = p || {};
      var fak = [];
      data.prodi.forEach(function (x) { if (fak.indexOf(x.fakultas) < 0) fak.push(x.fakultas); });
      var m = K.form(baru ? 'Tambah program studi' : 'Ubah program studi', '<div class="fgrid">' +
        F('Fakultas', K.inp('prFak', p.fakultas || '', 'maxlength="200" list="prFakList" autocomplete="off" placeholder="mis. Fakultas Teknik dan Sains"'), { f: 'prFak', req: true }) +
        '<datalist id="prFakList">' + fak.map(function (f) { return '<option value="' + esc(f) + '">'; }).join('') + '</datalist>' +
        F('Program studi', K.inp('prNama', p.prodi || '', 'maxlength="200" placeholder="mis. Teknik Informatika"'), { f: 'prNama', req: true }) +
        SMT.map(function (n) { return F('Mahasiswa semester ' + n, K.inp('prS' + n, p['smt' + n] || 0, 'inputmode="numeric" autocomplete="off"'), { f: 'prS' + n }); }).join('') +
        '</div>', baru ? 'Tambah' : 'Simpan', function (mm) {
          var fakultas = K.v(mm.root, 'prFak'), nama = K.v(mm.root, 'prNama');
          if (!fakultas) throw new Error('Isi nama fakultas.');
          if (!nama) throw new Error('Isi nama program studi.');
          var rec = { fakultas: fakultas, prodi: nama };
          SMT.forEach(function (n) { rec['smt' + n] = K.n(mm.root, 'prS' + n); });
          var job = baru ? D.insert('aum_prodi', Object.assign({ unit_id: u.id }, rec)) : D.update('aum_prodi', 'id=eq.' + p.id, rec);
          return job.then(function () { K.toast('Program studi tersimpan.'); return segarkan(); }, function (e) { throw bersih(e); });
        });
      SMT.forEach(function (n) { K.angka(m.$('#prS' + n), 7); });
    }

    muat().then(function (ok) { if (ok) draw(); }, galat);
  }

  PCM.aset = { view: view };
})();
