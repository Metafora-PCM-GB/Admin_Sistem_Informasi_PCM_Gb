/* Dashboard Aset AUM: ringkasan seluruh aset dan tenaga seluruh AUM, dilihat dari panel Majelis.
   Aset dibagi empat kelompok (acuan: KUHPerdata pasal 504-518, Permendagri 108/2016, PMK 109/2009, PSAK 19): Tenaga (pengajar, dokter, perawat, karyawan, tenaga IT, tenaga tambahan, pegawai, dihitung dari daftar per orang di unit_tenaga,
   tenaga tambahan, serta mahasiswa dan alumni bagi perguruan tinggi), Barang tidak bergerak (tanah, bangunan, jalan dan jaringan), Barang bergerak
   (kendaraan, mesin, elektronik, mebel, alat kesehatan, buku, barang lainnya), dan Aset lainnya (aset tak berwujud, konstruksi dalam pengerjaan, persediaan).
   Daftar jenis ada di shared/aset-jenis.js.
   KHUSUS akun Majelis induk (login "majelis"), akun Majelis Pendayagunaan Wakaf, dan Superadmin; majelis lain tidak. Batas sebenarnya dijaga database: data hanya keluar lewat tiga fungsi
   (aset_aum_boleh, aset_aum_ringkasan, aset_aum_rincian, aset_aum_sertifikat) yang memeriksa akun pemanggil; tabel aset, aum_data, dan aum_prodi tetap terkunci per AUM.
   Halaman ini hanya-baca: aset dan tenaga diisi dan diubah oleh AUM masing-masing lewat menu Aset di panel AUM.
   Dua tab: Ringkasan aset (kartu "Cara membaca halaman ini", grafik, tabel per AUM, Rincian) dan Rekap sertifikat (semua tanah dan bangunan seluruh AUM: nomor dokumen, luas,
   lokasi, atas nama, tanggal dan harga perolehan, tempat simpan; komponen di shared/aset-sertifikat.js, data dari fungsi aset_aum_sertifikat, bisa diunduh sebagai CSV).
   Urutan AUM mengikuti kolom unit.urut (urutan resmi daftar AUM); AUM yang belum mengisi data tetap tampil dengan angka kosong. */
(function () {
  'use strict';
  var PCM = window.PCM, C = PCM.asetJenis, G = C.G, LIST = C.LIST, TG = C.TENAGA;

  var TOP = 8;
  var TOKEN = 0;
  var S = { q: '', kel: '', tampil: 'kelompok', hal: 'ringkasan' };

  function n(x) { return Number(x) || 0; }
  /* satu jenis dari ringkasan satu AUM: { catatan, unit, nilai, luas } atau null */
  function jen(a, k) { return a && a.jenis && a.jenis[k] ? a.jenis[k] : null; }
  function nilaiAum(a) { return LIST.reduce(function (s, j) { var x = jen(a, j.k); return s + (x ? n(x.nilai) : 0); }, 0); }
  /* tenaga satu AUM; semua angka dipaksa ke bilangan supaya data kosong atau rusak tidak memecah tampilan */
  function ten(a) {
    var t = (a && a.tenaga) || {};
    var o = { karyawan: n(t.karyawan), pengajar: n(t.pengajar), teknisi_it: n(t.teknisi_it), tambahan: n(t.tambahan), dokter: n(t.dokter), spesialis: n(t.spesialis), perawat: n(t.perawat), pegawai: n(t.pegawai), aktif: n(t.aktif_muhammadiyah), siswa: n(t.siswa), alumni: n(t.alumni), mahasiswa: n(t.mahasiswa), prodi: n(t.prodi), fakultas: n(t.fakultas) };
    o.total = t.total != null ? n(t.total) : o.karyawan + o.pengajar + o.teknisi_it + o.tambahan + o.dokter + o.spesialis + o.perawat + o.pegawai;
    return o;
  }
  function pct(x, total) {
    if (!(total > 0) || !(x > 0)) return '0%';
    var p = x / total * 100;
    return p < 1 ? '<1%' : Math.round(p) + '%';
  }
  function besar(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }

  /* jumlah dari sekumpulan AUM: per jenis (t.j), per kelompok (t.g), tenaga (t.ten); kondTot = unit yang kondisinya memang dicatat */
  function jumlah(list) {
    var t = { aum: list.length, terdata: 0, tAum: 0, catatan: 0, nilai: 0, j: {}, g: {}, baik: 0, rr: 0, rb: 0, kondTot: 0, diubah: '',
      ten: { karyawan: 0, pengajar: 0, teknisi_it: 0, tambahan: 0, dokter: 0, spesialis: 0, perawat: 0, pegawai: 0, aktif: 0, siswa: 0, total: 0, alumni: 0, mahasiswa: 0, prodi: 0, fakultas: 0 } };
    LIST.forEach(function (j) { t.j[j.k] = { catatan: 0, unit: 0, nilai: 0, luas: 0 }; });
    G.forEach(function (g) { t.g[g.k] = { nilai: 0, unit: 0, catatan: 0 }; });
    list.forEach(function (a) {
      if (n(a.catatan) > 0) t.terdata++;
      t.catatan += n(a.catatan);
      LIST.forEach(function (j) {
        var x = jen(a, j.k);
        if (!x) return;
        var d = t.j[j.k], g = t.g[j.g];
        d.catatan += n(x.catatan); d.unit += n(x.unit); d.nilai += n(x.nilai); d.luas += n(x.luas);
        g.nilai += n(x.nilai); g.catatan += n(x.catatan);
        if (j.hitung) g.unit += n(x.unit);
        if (j.kond) t.kondTot += n(x.unit);
        t.nilai += n(x.nilai);
      });
      var e = ten(a);
      Object.keys(t.ten).forEach(function (k) { t.ten[k] += e[k]; });
      if (e.total > 0) t.tAum++;
      t.baik += n(a.kondisi_baik); t.rr += n(a.kondisi_rusak_ringan); t.rb += n(a.kondisi_rusak_berat);
      if (a.diubah && String(a.diubah) > t.diubah) t.diubah = String(a.diubah);
    });
    return t;
  }

  /* apakah akun ini boleh melihat? Dipakai panel Majelis untuk menampilkan menu; kegagalan dianggap tidak boleh */
  function boleh(D) {
    return D.rpc('aset_aum_boleh').then(function (r) { return r === true; }, function () { return false; });
  }

  function view(el, ctx) {
    var K = PCM.kit, D = PCM.data, esc = ctx.esc, ic = ctx.ic, rp = K.rp, num = K.num;
    var tkn = ++TOKEN, list = [], waktu = '', sert = null, sertGalat = '';

    function hidup() { return tkn === TOKEN && el.isConnected; }
    function ang(x) { return n(x) > 0 ? num(x) : '–'; }

    function kosongKartu(judul, pesan, aksi) {
      el.innerHTML = '<div class="card restricted">' + ic('shield') + '<h2>' + esc(judul) + '</h2><p class="hint">' + esc(pesan) + '</p>' + (aksi || '') + '</div>';
    }

    function muat() {
      tip = null; sert = null; sertGalat = '';
      el.innerHTML = '<div class="card"><div class="empty">Memuat aset seluruh AUM…</div></div>';
      D.rpc('aset_aum_ringkasan').then(function (r) {
        if (!hidup()) return;
        list = Array.isArray(r) ? r : [];
        waktu = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
        draw();
      }).then(null, function (e) {
        if (!hidup()) return;
        var m = (e && e.message) || '';
        if (/izin|diizinkan/i.test(m)) {
          kosongKartu('Khusus Majelis dan Majelis Pendayagunaan Wakaf', 'Aset seluruh AUM hanya dapat dilihat oleh akun Majelis (induk) dan akun Majelis Pendayagunaan Wakaf. Setiap AUM tetap mengelola asetnya sendiri di panel AUM.');
        } else {
          kosongKartu('Aset AUM belum bisa dimuat', m || 'Periksa koneksi internet, lalu coba lagi.', '<button class="btn" type="button" data-as="muat">Coba lagi</button>');
        }
      });
    }

    /* ---------- grafik ----------
       Warna seri (barang tidak bergerak, barang bergerak, aset lainnya) hanya dipakai untuk kelompok aset; tenaga memakai warna keempat; kelengkapan data memakai tinta netral,
       kondisi memakai warna status. Tiap grafik punya teks lengkap (legenda, angka, tabel di bawah) dan tooltip untuk kursor, sentuhan, dan papan ketik. */
    var tip = null;
    function gn(T, k) { return T.g[k].nilai; }
    /* baris tooltip: tiap kelompok (warna kelompok) disusul jenis yang berisi, lalu bagian dari total. hanya = kunci kelompok bila yang ditampilkan satu kelompok saja */
    function barisGol(T, semua, hanya) {
      var r = [];
      G.forEach(function (g) {
        if (hanya && hanya !== g.k) return;
        if (!(gn(T, g.k) > 0)) return;
        if (!hanya) r.push([g.judul, rp(gn(T, g.k)), g.warna]);
        g.jenis.forEach(function (j) { if (T.j[j.k].nilai > 0) r.push([(hanya ? '' : '  ') + j.judul, rp(T.j[j.k].nilai), hanya ? g.warna : null]); });
      });
      if (!r.length) r.push(['Belum ada aset tercatat', '–']);
      if (hanya && gn(T, hanya) > 0) r.push(['Total nilai', rp(gn(T, hanya)), null]);
      r.push(['Bagian dari total', pct(hanya ? gn(T, hanya) : T.nilai, semua)]);
      return r;
    }
    function tt(judul, baris) { return ' data-tt="' + esc(JSON.stringify([judul, baris])) + '"'; }
    function tipTampil(t) {
      var d;
      try { d = JSON.parse(t.getAttribute('data-tt')); } catch (x) { return; }
      if (!tip || !tip.isConnected) {
        var host = el.querySelector('.as-page') || el;
        tip = document.createElement('div'); tip.className = 'as-tip'; tip.setAttribute('role', 'tooltip');
        host.appendChild(tip);
      }
      tip.innerHTML = '<b>' + esc(d[0]) + '</b>' + (d[1] || []).map(function (r) {
        return '<span>' + (r[2] ? '<i style="background:' + r[2] + '"></i>' : '') + esc(r[0]) + '<em>' + esc(r[1]) + '</em></span>';
      }).join('');
      tip.hidden = false;
      var a = t.querySelector('.as-track') || t, r = a.getBoundingClientRect();
      var w = tip.offsetWidth, h = tip.offsetHeight;
      var x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
      var y = r.top - h - 8; if (y < 8) y = r.bottom + 8;
      tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(y) + 'px';
    }
    function tipSembunyi() { if (tip) tip.hidden = true; }

    /* bar bertumpuk tiga kelompok aset: ujung membulat, sela 2 px, tumbuh dari kiri */
    function tumpuk(T, lebar, cls) {
      var seg = G.map(function (g) {
        var v = gn(T, g.k);
        return v > 0 ? '<i style="flex:' + v + ' 1 0;background:' + g.warna + '"></i>' : '';
      }).join('');
      return '<span class="as-track ' + (cls || '') + '" style="width:' + lebar + '%">' + seg + '</span>';
    }

    function legend(T) {
      return '<div class="as-leg">' + G.map(function (g) {
        var v = T ? gn(T, g.k) : 0;
        return '<div><span class="sw" style="background:' + g.warna + '"></span><span class="lb">' + esc(g.judul) + '</span>' +
          (T ? '<b>' + esc(rp(v)) + '</b><small>' + esc(pct(v, T.nilai)) + ' dari total</small>' : '') + '</div>';
      }).join('') + '</div>';
    }

    /* cincin komposisi: tiga busur dengan ujung membulat, total di tengah */
    function donat(T) {
      var R = 80, SW = 11, GAP = 5, MIN = SW + GAP + 2, C2 = 2 * Math.PI * R, off = 0;
      var bag = G.map(function (g) { return { g: g, v: gn(T, g.k) }; }).filter(function (p) { return p.v > 0; });
      var banyak = bag.length > 1;
      // Irisan sangat kecil diberi lebar minimum supaya tetap terlihat; irisan lain menyusut tipis agar tidak saling menimpa.
      var slot = bag.map(function (p) { return T.nilai > 0 ? p.v / T.nilai * C2 : 0; });
      if (banyak) {
        var kecil = 0, besarT = 0;
        slot.forEach(function (l) { if (l < MIN) kecil += MIN; else besarT += l; });
        var skala = besarT > 0 ? (C2 - kecil) / besarT : 1;
        slot = slot.map(function (l) { return l < MIN ? MIN : l * skala; });
      }
      var busur = T.nilai > 0 ? bag.map(function (p, i) {
        var len = slot[i];
        var dash = banyak ? Math.max(0.1, len - SW - GAP) : C2;
        var mulai = off + (banyak ? (SW + GAP) / 2 : 0);
        off += len;
        var ket = p.g.judul + ' ' + rp(p.v) + ', ' + pct(p.v, T.nilai) + ' dari total';
        return '<circle class="as-arc" cx="100" cy="100" r="' + R + '" fill="none" stroke="' + p.g.warna + '" stroke-width="' + SW + '" stroke-linecap="' + (banyak ? 'round' : 'butt') +
          '" stroke-dasharray="' + dash.toFixed(2) + ' ' + (C2 - dash + 1).toFixed(2) + '" stroke-dashoffset="' + (-mulai).toFixed(2) + '" transform="rotate(-90 100 100)" tabindex="0" role="img" aria-label="' + esc(ket) + '"' +
          tt(p.g.judul, barisGol(T, T.nilai, p.g.k)) + '/>';
      }).join('') : '';
      var pusat = '<div class="as-dc"><small>Total aset</small><b>' + esc('Rp ' + K.singkat(T.nilai)) + '</b></div>';
      return '<div class="as-donut"><svg viewBox="0 0 200 200" aria-hidden="false" role="group" aria-label="Komposisi nilai aset menurut kelompok">' +
        '<circle cx="100" cy="100" r="' + R + '" fill="none" stroke="var(--line)" stroke-width="' + SW + '"/>' + busur + '</svg>' + pusat + '</div>';
    }

    function komposisi(T) {
      var kon = T.baik + T.rr + T.rb, tot = T.kondTot, tak = Math.max(0, tot - kon);
      function kc(label, v, warna) {
        return '<div><span><i class="as-dot" style="background:' + warna + '"></i>' + esc(label) + '</span><b>' + num(v) + '</b><small>' + esc(pct(v, kon)) + ' dari ' + num(kon) + ' unit</small></div>';
      }
      var bar = kon > 0 ? '<div class="as-cond" role="img" aria-label="Kondisi: baik ' + num(T.baik) + ', rusak ringan ' + num(T.rr) + ', rusak berat ' + num(T.rb) + ' unit">' +
        [['Baik', T.baik, 'var(--green)'], ['Rusak ringan', T.rr, 'var(--gold)'], ['Rusak berat', T.rb, 'var(--red)']].map(function (s) {
          return s[1] > 0 ? '<i style="flex:' + s[1] + ' 1 0;background:' + s[2] + '" tabindex="0"' + tt(s[0], [['Jumlah', num(s[1]) + ' unit', s[2]], ['Bagian', pct(s[1], kon)]]) + '></i>' : '';
        }).join('') + '</div>' : '<div class="as-cond kosong" role="img" aria-label="Belum ada data kondisi"></div>';
      return '<div class="as-2">' +
        '<div class="card"><div class="card-h"><h2>Komposisi nilai aset</h2></div><div class="card-b">' +
          '<div class="as-komp">' + donat(T) + (T.nilai > 0 ? legend(T) : '<p class="hint" style="margin:0">Belum ada nilai aset tercatat. Angka muncul setelah AUM mengisi menu Aset di panelnya.</p>') + '</div>' +
        '</div></div>' +
        '<div class="card"><div class="card-h"><h2>Kondisi aset</h2></div><div class="card-b stack">' +
          '<div class="as-lead">' + (kon > 0 ? '<b>' + esc(pct(T.baik, kon)) + '</b><span>dalam kondisi baik</span>' : '<span>Belum ada data kondisi</span>') + '</div>' +
          bar + '<div class="keu-kpi n3 as-kon">' + kc('Baik', T.baik, 'var(--green)') + kc('Rusak ringan', T.rr, 'var(--gold)') + kc('Rusak berat', T.rb, 'var(--red)') + '</div>' +
          (tak > 0 ? '<p class="hint" style="margin:0">' + num(tak) + ' unit belum dicatat kondisinya.</p>' : '') +
          '<p class="hint" style="margin:0">Kondisi dicatat untuk bangunan, jalan dan jaringan, kendaraan, mesin, elektronik, mebel, alat kesehatan, dan barang lainnya. Tanah, buku, aset tak berwujud, konstruksi dalam pengerjaan, dan persediaan tidak dinilai kondisinya.</p>' +
        '</div></div></div>';
    }

    /* kartu Tenaga: jumlah orang menurut jenis tenaga; bila ada perguruan tinggi yang mengisi, di bawahnya mahasiswa, alumni, prodi, dan fakultas */
    function kpi(items) {
      return '<div class="keu-kpi n4 as-ak">' + items.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b>' + (x[2] ? '<small class="hint">' + esc(x[2]) + '</small>' : '') + '</div>'; }).join('') + '</div>';
    }
    function tenagaKartu(T) {
      var x = T.ten, mx = TG.bagian.reduce(function (m, b) { return Math.max(m, x[b.k]); }, 0);
      var ada = TG.bagian.filter(function (b) { return x[b.k] > 0; });
      var baris = (ada.length ? ada : TG.bagian).map(function (b) {
        var v = x[b.k], lebar = mx > 0 && v > 0 ? Math.max(1.5, v / mx * 100) : 0;
        var sub = b.ket ? b.ket : '';
        return '<div class="as-jr' + (v > 0 ? '' : ' kosong') + '" role="group" aria-label="' + esc(b.judul + ': ' + (v > 0 ? num(v) + ' orang' : 'belum diisi')) + '">' +
          '<div class="jn"><b>' + esc(b.judul) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>' +
          '<div class="jb" aria-hidden="true">' + (lebar ? '<span class="as-track" style="width:' + lebar + '%"><i style="flex:1 1 0"></i></span>' : '') + '</div>' +
          '<div class="jv"><b>' + (v > 0 ? esc(num(v)) + ' orang' : '–') + '</b><small>' + (v > 0 ? esc(pct(v, x.total)) + ' dari tenaga' : 'belum diisi') + '</small></div></div>';
      }).join('');
      var akad = x.mahasiswa > 0 || x.alumni > 0 || x.prodi > 0 || x.fakultas > 0;
      var sis = x.siswa > 0;
      return '<div class="card"><div class="card-h"><h2>Tenaga</h2><span class="hint">' + T.tAum + ' dari ' + T.aum + ' AUM sudah mengisi data tenaga · ' + num(x.aktif) + ' orang aktif Muhammadiyah</span></div><div class="card-b as-jenis as-tenaga">' +
        '<div class="as-jg" style="--gc:' + TG.warna + '"><div class="as-jh"><i class="sw" style="background:' + TG.warna + '"></i><b>Tenaga seluruh AUM</b><span>' + (x.total > 0 ? esc(num(x.total)) + ' orang' : '–') + '</span></div>' +
        '<p class="as-jk">' + esc(TG.ket) + '</p>' + baris + '</div>' +
        (akad ? '<div class="as-jg" style="--gc:' + TG.warna + '"><div class="as-jh"><i class="sw" style="background:' + TG.warna + '"></i><b>Akademik perguruan tinggi</b><span>' + esc(num(x.mahasiswa)) + ' mahasiswa</span></div>' +
          kpi([['Mahasiswa aktif', num(x.mahasiswa), 'semester 1-8'], ['Alumni tercatat', num(x.alumni)], ['Program studi', num(x.prodi)], ['Fakultas', num(x.fakultas)]]) + '</div>' : '') +
        (sis ? '<div class="as-jg" style="--gc:' + TG.warna + '"><div class="as-jh"><i class="sw" style="background:' + TG.warna + '"></i><b>Siswa sekolah</b><span>' + esc(num(x.siswa)) + ' siswa</span></div>' +
          kpi([['Siswa aktif', num(x.siswa), 'semua tingkat']]) + '</div>' : '') +
        '</div></div>';
    }

    /* semua jenis aset yang dapat dicatat, dikelompokkan menurut kelompok; jenis yang belum dicatat siapa pun tetap tampil */
    function jenisKartu(T) {
      var mx = LIST.reduce(function (m, j) { return Math.max(m, T.j[j.k].nilai); }, 0);
      var grup = G.map(function (g) {
        var gt = T.g[g.k];
        var baris = g.jenis.map(function (j) {
          var d = T.j[j.k], ada = d.catatan > 0;
          var sub = ada ? num(d.catatan) + ' catatan · ' + (j.lahan && d.luas > 0 ? num(d.luas) + ' m² · ' : '') + num(d.unit) + ' ' + j.satuan : 'Belum dicatat oleh AUM mana pun';
          var lebar = mx > 0 && d.nilai > 0 ? Math.max(1.5, d.nilai / mx * 100) : 0;
          return '<div class="as-jr' + (ada ? '' : ' kosong') + '" role="group" aria-label="' + esc(j.judul + ': ' + (ada ? rp(d.nilai) + ', ' + sub : 'belum dicatat')) + '">' +
            '<div class="jn"><b>' + esc(j.judul) + '</b><small>' + esc(sub) + '</small><small class="fk">' + esc(j.fungsi) + '</small></div>' +
            '<div class="jb" aria-hidden="true">' + (lebar ? '<span class="as-track" style="width:' + lebar + '%"><i style="flex:1 1 0"></i></span>' : '') + '</div>' +
            '<div class="jv"><b>' + (d.nilai > 0 ? esc(rp(d.nilai)) : '–') + '</b><small>' + (d.nilai > 0 ? esc(pct(d.nilai, T.nilai)) + ' dari total' : 'belum ada nilai') + '</small></div></div>';
        }).join('');
        return '<div class="as-jg" style="--gc:' + g.warna + '"><div class="as-jh"><i class="sw" style="background:' + g.warna + '"></i><b>' + esc(g.judul) + '</b>' +
          '<span>' + (gt.nilai > 0 ? esc(rp(gt.nilai)) : '–') + '</span><small>' + esc(pct(gt.nilai, T.nilai)) + '</small></div><p class="as-jk">' + esc(g.ket) + '</p>' + baris + '</div>';
      }).join('');
      return '<div class="card"><div class="card-h"><h2>Nilai menurut jenis aset</h2><span class="hint">' + LIST.length + ' jenis aset yang dapat dicatat AUM, beserta fungsinya</span></div><div class="card-b as-jenis as-brg">' + grup + '</div></div>';
    }

    /* tiap kelompok satu baris: nama, titik kelengkapan (satu titik tiap AUM), batang nilai bertumpuk, nilai */
    function perKelompok() {
      var urut = [], idx = {};
      list.forEach(function (a) {
        var g = a.kelompok || 'Lainnya';
        if (!idx.hasOwnProperty(g)) { idx[g] = []; urut.push(g); }
        idx[g].push(a);
      });
      var all = jumlah(list), tg = urut.map(function (g) { return jumlah(idx[g]); });
      var mx = tg.reduce(function (m, T) { return Math.max(m, T.nilai); }, 0);
      var baris = urut.map(function (g, i) {
        var T = tg[i];
        var titik = idx[g].map(function (a) {
          var ada = n(a.catatan) > 0;
          return '<i class="as-d' + (ada ? ' on' : '') + '"' + tt(n(a.urut) + '. ' + a.nama, [[ada ? 'Terdata' : 'Belum diisi', ada ? num(a.catatan) + ' catatan' : '–'], ['Nilai', ada ? rp(nilaiAum(a)) : '–']]) + '></i>';
        }).join('');
        var lebar = mx > 0 && T.nilai > 0 ? Math.max(1.5, T.nilai / mx * 100) : 0;
        return '<div class="as-kr" role="group" aria-label="' + esc(g + ': ' + rp(T.nilai) + ', ' + T.terdata + ' dari ' + T.aum + ' AUM sudah mengisi') + '">' +
          '<div class="kn"><b>' + esc(g) + '</b><small>' + T.terdata + ' dari ' + T.aum + ' AUM sudah mengisi</small></div>' +
          '<div class="kd" aria-hidden="true">' + titik + '</div>' +
          '<div class="kb"' + (T.nilai > 0 ? tt(g, barisGol(T, all.nilai)) : '') + '>' + (lebar ? tumpuk(T, lebar) : '<span class="as-track none"></span>') + '</div>' +
          '<div class="kv"><b>' + (T.nilai > 0 ? esc(rp(T.nilai)) : '–') + '</b><small>' + esc(pct(T.nilai, all.nilai)) + ' dari total</small></div></div>';
      }).join('');
      return '<div class="card"><div class="card-h"><h2>Per kelompok AUM</h2>' + legend() + '</div><div class="card-b"><div class="as-kel">' + baris +
        '</div><p class="as-key"><i class="as-d on"></i> sudah mengisi <i class="as-d"></i> belum mengisi</p></div></div>';
    }

    function peringkat() {
      var rows = list.filter(function (a) { return nilaiAum(a) > 0; }).sort(function (a, b) { return nilaiAum(b) - nilaiAum(a) || n(a.urut) - n(b.urut); });
      var tampil = rows.slice(0, TOP), mx = tampil.length ? nilaiAum(tampil[0]) : 0, all = jumlah(list);
      var body = tampil.length ? '<div class="as-rank">' + tampil.map(function (a, i) {
        var v = nilaiAum(a);
        var T = jumlah([a]);
        var ket = a.nama + ': ' + rp(v) + ' (' + G.map(function (g) { return g.judul + ' ' + rp(gn(T, g.k)); }).join(', ') + '). Tekan untuk melihat rincian.';
        return '<button type="button" class="as-rk" data-as="rinci" data-id="' + esc(a.id) + '" aria-label="' + esc(ket) + '"' +
          tt(a.nama, barisGol(T, all.nilai)) + '>' +
          '<span class="rn">' + (i + 1) + '</span><span class="nm">' + esc(a.nama) + '</span>' +
          '<span class="tr">' + tumpuk(T, Math.max(1.5, v / mx * 100)) + '</span>' +
          '<span class="v">' + esc(K.singkat(v)) + '</span></button>';
      }).join('') + '</div>' + (rows.length > TOP ? '<p class="hint" style="margin:10px 0 0">' + TOP + ' AUM dengan nilai tertinggi dari ' + rows.length + ' AUM yang sudah mengisi. Daftar lengkap ada di tabel di bawah.</p>' : '')
        : '<div class="empty">Belum ada AUM yang mengisi data aset.</div>';
      return '<div class="card"><div class="card-h"><h2>Nilai aset tertinggi</h2>' + legend() + '</div><div class="card-b">' + body + '</div></div>';
    }

    /* ---------- tabel semua AUM, urut sesuai daftar resmi ----------
       Dua tampilan: per kelompok (empat kolom ringkas) dan per jenis (satu kolom untuk tiap jenis aset). Kolom tengah dibuat dari daftar kolom, jadi baris AUM,
       subtotal kelompok, dan total selalu memakai kolom yang sama. */
    function dataPill(a) {
      if (n(a.catatan) > 0) return '<span class="pill p-done">Terdata · ' + num(a.catatan) + '</span>';
      return ten(a).total > 0 ? '<span class="pill p-wait">Tenaga saja</span>' : '<span class="pill p-wait">Belum diisi</span>';
    }
    function sel() {
      var q = S.q.trim().toLowerCase();
      return list.filter(function (a) {
        return (!S.kel || (a.kelompok || 'Lainnya') === S.kel) && (!q || (String(a.nama) + ' ' + String(a.kelompok || '')).toLowerCase().indexOf(q) >= 0);
      });
    }
    function kecil(t) { return t ? '<small class="hint">' + esc(t) + '</small>' : ''; }
    function sing(v) { return v > 0 ? 'Rp ' + K.singkat(v) : ''; }
    function sat(d, j) { return d.unit > 0 ? num(d.unit) + ' ' + j.satuan : ''; }
    var K1 = {
      tenaga: { th: 'Tenaga<small class="hint">orang</small>', td: function (T) { return '<td class="num hs">' + ang(T.ten.total) + kecil(T.ten.total > 0 ? num(T.ten.aktif) + ' aktif Muhammadiyah' : '') + '</td>'; } },
      tetap: { th: 'Barang tidak bergerak<small class="hint">luas tanah</small>', td: function (T) {
        var tn = T.j.tanah, bg = T.j.bangunan, jr = T.j.jaringan;
        var k = [tn.unit > 0 ? num(tn.unit) + ' bidang' : '', bg.unit > 0 ? num(bg.unit) + ' bangunan' : '', jr.unit > 0 ? num(jr.unit) + ' jaringan' : ''].filter(Boolean).join(' · ');
        return '<td class="num hs">' + (tn.luas > 0 ? num(tn.luas) + ' m²' : '–') + kecil(k) + '</td>'; } },
      gerak: { th: 'Barang bergerak<small class="hint">unit</small>', td: function (T) { return '<td class="num hs">' + ang(T.g.gerak.unit) + kecil(sing(T.g.gerak.nilai)) + '</td>'; } },
      lain: { th: 'Aset lainnya<small class="hint">nilai</small>', td: function (T) { var g = T.g.lain; return '<td class="num hs">' + (g.nilai > 0 ? esc(sing(g.nilai)) : '–') + kecil(g.catatan > 0 ? num(g.catatan) + ' catatan' : '') + '</td>'; } }
    };
    function kolom() {
      if (S.tampil === 'jenis') {
        return [{ th: K1.tenaga.th, td: K1.tenaga.td, rs: 2 }].concat(LIST.map(function (j) {
          return { th: esc(j.tab) + '<small class="hint">' + (j.k === 'tanah' ? 'm²' : esc(j.satuan)) + '</small>', g: j.g, j: j, td: function (T) {
            var d = T.j[j.k];
            return '<td class="num hs">' + (j.k === 'tanah' ? (d.luas > 0 ? num(d.luas) : ang(d.unit)) : ang(d.unit)) + '</td>'; } };
        }));
      }
      return [K1.tenaga, K1.tetap, K1.gerak, K1.lain];
    }
    /* ringkasan satu baris untuk HP: tenaga lalu tiap jenis yang berisi */
    function ringkasAum(A) {
      var p = [];
      if (A.ten.total > 0) p.push('Tenaga ' + num(A.ten.total));
      LIST.forEach(function (j) {
        var d = A.j[j.k];
        if (!d.catatan) return;
        p.push(j.k === 'tanah' ? 'Tanah ' + (d.luas > 0 ? num(d.luas) + ' m²' : num(d.unit) + ' bidang') : j.tab + ' ' + num(d.unit));
      });
      return p.length ? p.join(' · ') : 'Belum ada data';
    }
    function rowTot(label, T, cls, kol) {
      return '<tr class="' + cls + '"><td class="n"></td><td class="nm"><b>' + esc(label) + '</b></td>' + kol.map(function (c) { return c.td(T); }).join('') +
        '<td class="num"><b>' + (T.nilai > 0 ? esc(rp(T.nilai)) : '–') + '</b></td>' + (S.tampil === 'jenis' ? '' : '<td class="hs"></td>') + '<td></td></tr>';
    }
    function kepalaTabel(kol) {
      var jenisTampil = S.tampil === 'jenis';
      if (!jenisTampil) {
        return '<tr><th class="n">No</th><th>AUM</th>' + kol.map(function (c) { return '<th class="num hs">' + c.th + '</th>'; }).join('') + '<th class="num">Total nilai</th><th class="hs">Data</th><th></th></tr>';
      }
      /* dua baris kepala: baris atas memberi nama kelompok dan lebarnya, baris bawah nama jenis */
      var atas = '<tr><th class="n" rowspan="2">No</th><th rowspan="2">AUM</th><th class="num hs" rowspan="2">' + kol[0].th + '</th>' +
        G.map(function (g) { return '<th class="num hs gh" colspan="' + g.jenis.length + '" style="--gc:' + g.warna + '">' + esc(g.judul) + '</th>'; }).join('') +
        '<th class="num" rowspan="2">Total nilai</th><th rowspan="2"></th></tr>';
      var bawah = '<tr>' + kol.slice(1).map(function (c) { return '<th class="num hs jn" style="--gc:' + C.GM[c.g].warna + '">' + c.th + '</th>'; }).join('') + '</tr>';
      return atas + bawah;
    }
    function tabelIsi() {
      var rows = sel();
      if (!rows.length) return '<div class="empty">Tidak ada AUM yang cocok dengan pencarian.</div>';
      var kol = kolom(), jenisTampil = S.tampil === 'jenis', span = kol.length + (jenisTampil ? 4 : 5);
      var out = [], urut = [], idx = {};
      rows.forEach(function (a) {
        var g = a.kelompok || 'Lainnya';
        if (!idx.hasOwnProperty(g)) { idx[g] = []; urut.push(g); }
        idx[g].push(a);
      });
      urut.forEach(function (g, gi) {
        var T = jumlah(idx[g]);
        /* jarak antar kelompok (Kesehatan, Pendidikan, dan lain-lain) bila tampil lebih dari satu kelompok, mis. pada pilihan Semua */
        if (gi > 0) out.push('<tr class="as-gap" aria-hidden="true"><td colspan="' + span + '"></td></tr>');
        out.push('<tr class="as-grp"><td colspan="' + span + '">' + esc(g) + ' <span class="hint">· ' + T.aum + ' AUM · ' + T.terdata + ' sudah mengisi</span></td></tr>');
        idx[g].forEach(function (a) {
          var A = jumlah([a]), tot = A.nilai;
          out.push('<tr><td class="n">' + n(a.urut) + '</td><td class="nm"><b>' + esc(a.nama) + '</b>' + (a.kampus ? '<span class="hint">Perguruan tinggi</span>' : '') +(a.alih_kelola ? '<span class="hint">Dalam proses alih kelola</span>' : '') +
            '<span class="as-sm">' + dataPill(a) + '<span>' + esc(ringkasAum(A)) + '</span></span></td>' +
            kol.map(function (c) { return c.td(A); }).join('') +
            '<td class="num">' + (tot > 0 ? esc(rp(tot)) : '–') + '</td>' + (jenisTampil ? '' : '<td class="hs">' + dataPill(a) + '</td>') +
            '<td class="act-c"><button class="btn xs" type="button" data-as="rinci" data-id="' + esc(a.id) + '" aria-label="Lihat rincian aset ' + esc(a.nama) + '">Rincian</button></td></tr>');
        });
        if (idx[g].length > 1) out.push(rowTot('Subtotal ' + g, T, 'as-sub', kol));
      });
      out.push(rowTot(sel().length === list.length ? 'Total seluruh AUM' : 'Total yang ditampilkan', jumlah(rows), 'as-total', kol));
      return '<div class="tbl-wrap"><table class="tbl lst as-tbl' + (jenisTampil ? ' lengkap' : '') + '" aria-label="Aset per AUM"><thead>' + kepalaTabel(kol) + '</thead><tbody>' + out.join('') + '</tbody></table></div>';
    }
    function kelompokList() {
      var u = [];
      list.forEach(function (a) { var g = a.kelompok || 'Lainnya'; if (u.indexOf(g) < 0) u.push(g); });
      return u;
    }
    function chips() {
      return '<div class="chips scroller" role="group" aria-label="Saring menurut kelompok">' + [''].concat(kelompokList()).map(function (g) {
        return '<button class="chip' + (S.kel === g ? ' on' : '') + '" type="button" data-as="kel" data-k="' + esc(g) + '" aria-pressed="' + (S.kel === g) + '">' + esc(g || 'Semua') + '</button>';
      }).join('') + '</div>';
    }
    function pilihTampil() {
      return '<div class="chips as-tampil" role="group" aria-label="Tampilan tabel">' + [['kelompok', 'Per kelompok aset'], ['jenis', 'Per jenis aset']].map(function (v) {
        return '<button class="chip' + (S.tampil === v[0] ? ' on' : '') + '" type="button" data-as="tampil" data-v="' + v[0] + '" aria-pressed="' + (S.tampil === v[0]) + '">' + esc(v[1]) + '</button>';
      }).join('') + '</div>';
    }
    function tabelKartu(T) {
      return '<div class="card"><div class="card-h"><h2>Daftar aset per AUM</h2><span class="hint">' + T.aum + ' AUM · urutan resmi' + (T.diubah ? ' · data terbaru diubah ' + esc(K.tglPanjang(T.diubah)) : '') + '</span></div>' +
        '<div class="card-b stack"><div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="asQ" type="search" placeholder="Cari nama AUM atau kelompok" aria-label="Cari AUM" value="' + esc(S.q) + '" autocomplete="off"></div>' + pilihTampil() + '</div>' + chips() + '</div>' +
        '<div id="asTabel">' + tabelIsi() + '</div></div>';
    }

    /* kartu penjelasan: bagaimana angka di halaman ini dihitung dan apa isinya; boleh dilipat, pilihan diingat per peramban */
    function cara() {
      var buka = true;
      try { buka = localStorage.getItem('pcm.asetCara') !== '0'; } catch (x) {}
      return '<details class="card as-cara"' + (buka ? ' open' : '') + '><summary><h2>Cara membaca halaman ini</h2><span class="hint">Apa isi tiap angka dan bagaimana dihitung</span>' + ic('chev') + '</summary>' +
        '<div class="card-b as-cr">' + C.CARA.map(function (c) { return '<div><b>' + esc(c[0]) + '</b><p>' + esc(c[1]) + '</p></div>'; }).join('') + '</div></details>';
    }
    function tabHal() {
      return '<div class="keu-tabs as-hal" role="tablist" aria-label="Isi halaman">' + [['ringkasan', 'Ringkasan aset'], ['sertifikat', 'Rekap sertifikat']].map(function (v) {
        var on = S.hal === v[0];
        return '<button class="chip' + (on ? ' on' : '') + '" type="button" role="tab" aria-selected="' + on + '" data-as="hal" data-h="' + v[0] + '">' + esc(v[1]) + '</button>';
      }).join('') + '</div>';
    }
    /* tab Rekap sertifikat: datanya dimuat sekali dari aset_aum_sertifikat, lalu disaring di peramban */
    function sertTampil() {
      var host = document.getElementById('asSert');
      if (!host) return;
      if (sertGalat) {
        host.innerHTML = '<div class="card restricted">' + ic('shield') + '<h2>Rekap sertifikat belum bisa dimuat</h2><p class="hint">' + esc(sertGalat) + '</p><button class="btn" type="button" data-as="sertulang">Coba lagi</button></div>';
        return;
      }
      if (sert === null) { host.innerHTML = '<div class="card"><div class="empty">Memuat rekap sertifikat…</div></div>'; muatSert(); return; }
      PCM.asetSertifikat.panel(host, sert, { esc: esc, ic: ic, unit: true, berkas: 'seluruh-aum',
        kosong: '<div class="empty">Belum ada AUM yang mencatat tanah atau bangunan. Data diisi oleh AUM lewat menu Aset di panelnya.</div>' });
    }
    var muatanSert = false;
    function muatSert() {
      if (muatanSert) return;
      muatanSert = true;
      D.rpc('aset_aum_sertifikat').then(function (r) {
        muatanSert = false;
        if (!hidup()) return;
        sert = Array.isArray(r) ? r : [];
        if (S.hal === 'sertifikat') sertTampil();
      }, function (e) {
        muatanSert = false;
        if (!hidup()) return;
        sertGalat = (e && e.message) || 'Periksa koneksi internet, lalu coba lagi.';
        if (S.hal === 'sertifikat') sertTampil();
      });
    }

    function draw() {
      var T = jumlah(list);
      if (!list.length) {
        kosongKartu('Belum ada AUM terdaftar', 'Daftar AUM di database masih kosong.');
        return;
      }
      var tn = T.j.tanah, bg = T.j.bangunan, jr = T.j.jaringan;
      var rinciTetap = ['Tanah ' + num(tn.unit) + ' bidang', 'Bangunan ' + num(bg.unit)].concat(jr.unit > 0 ? ['Jalan dan jaringan ' + num(jr.unit)] : []).join(' · ');
      el.innerHTML = '<div class="unit-body as-page">' +
        K.hero({
          tag: 'Aset AUM', eyebrow: 'Nilai aset tercatat seluruh AUM', big: rp(T.nilai), kecil: true,
          judul: T.terdata + ' dari ' + T.aum + ' AUM sudah mengisi data aset',
          teks: 'Dihitung dari menu Aset tiap AUM. Halaman ini hanya untuk dilihat; data diubah oleh AUM masing-masing.',
          sub: [[null, 'Diperbarui pukul ' + waktu]],
          aksi: '<button class="btn glass" type="button" data-as="muat">' + ic('forward', 'i-s') + 'Muat ulang</button>',
          stat: [
            [num(T.ten.total) + ' orang', T.ten.total > 0 ? 'Tenaga · ' + num(T.ten.aktif) + ' aktif Muhammadiyah' : 'Tenaga · belum diisi', '#asetaum', false, 'users'],
            [num(tn.luas) + ' m²', 'Barang tidak bergerak · ' + rp(T.g.tetap.nilai) + ' · ' + rinciTetap, '#asetaum', false, 'home'],
            [num(T.g.gerak.unit) + ' unit', 'Barang bergerak · ' + rp(T.g.gerak.nilai), '#asetaum', false, 'grid'],
            [num(T.g.lain.catatan) + ' catatan', 'Aset lainnya · ' + rp(T.g.lain.nilai), '#asetaum', false, 'box']
          ]
        }) + tabHal() + (S.hal === 'sertifikat' ? '<div id="asSert"></div>' : cara() + komposisi(T) + tenagaKartu(T) + jenisKartu(T) + perKelompok() + peringkat() + tabelKartu(T)) + '</div>';
      var cr = el.querySelector('.as-cara');
      if (cr) cr.addEventListener('toggle', function () { try { localStorage.setItem('pcm.asetCara', cr.open ? '1' : '0'); } catch (x) {} });
      if (S.hal === 'sertifikat') sertTampil();
    }

    /* ---------- rincian satu AUM ----------
       Atas: spanduk total dengan bar kelompok, lalu empat kartu (tenaga, barang tidak bergerak, barang bergerak, aset lainnya), masing-masing berwarna.
       Bawah: tiap kelompok satu judul, di dalamnya tiap jenis satu bagian dengan warna kelompok yang sama; tiap aset satu baris dengan jarak antar baris. */
    function rincian(id) {
      var a = list.filter(function (x) { return x.id === id; })[0];
      if (!a) return;
      tipSembunyi();
      var md = K.modal('Aset · ' + a.nama, '<div id="asRin"><div class="empty">Memuat rincian…</div></div>', '<button class="btn" type="button" data-close>Tutup</button>', false);
      D.rpc('aset_aum_rincian', { p_unit: id }).then(function (r) {
        var box = md.$('#asRin');
        if (!box) return;
        var items = (r && Array.isArray(r.aset)) ? r.aset : [];
        var tn = ten(r || {}), prodi = (r && Array.isArray(r.prodi)) ? r.prodi : [];
        if (!items.length && tn.total === 0 && !prodi.length && !tn.siswa) {
          box.innerHTML = '<div class="empty">AUM ini belum mengisi data aset maupun tenaga. Data diisi oleh AUM sendiri lewat menu Aset di panel AUM.</div>';
          return;
        }
        /* angka kartu dihitung dari daftar yang sama dengan yang ditampilkan di bawahnya, jadi selalu cocok */
        var d = {}, gt = {}, tot = 0;
        LIST.forEach(function (j) { d[j.k] = { catatan: 0, unit: 0, nilai: 0, luas: 0 }; });
        G.forEach(function (g) { gt[g.k] = { nilai: 0, unit: 0, catatan: 0 }; });
        items.forEach(function (x) {
          var j = C.J[x.jenis];
          if (!j) return;
          var q = d[j.k], g = gt[j.g];
          q.catatan++; q.unit += n(x.jumlah); q.nilai += n(x.total); q.luas += n(x.luas_m2);
          g.catatan++; g.nilai += n(x.total); if (j.hitung) g.unit += n(x.jumlah);
          tot += n(x.total);
        });
        var jenisAda = LIST.filter(function (j) { return d[j.k].catatan > 0; }).length;

        function bar() {
          var seg = G.map(function (g) { return gt[g.k].nilai > 0 ? '<i style="flex:' + gt[g.k].nilai + ' 1 0;background:' + g.warna + '"></i>' : ''; }).join('');
          return '<span class="as-track" role="img" aria-label="Komposisi nilai menurut kelompok">' + (seg || '<i style="flex:1 1 0;background:var(--line)"></i>') + '</span>';
        }
        function kartuTenaga() {
          var sub = tn.total > 0 ? num(tn.aktif) + ' aktif Muhammadiyah' : 'Belum diisi AUM';
          return '<div class="as-sc" style="--gc:' + TG.warna + '"><span><i class="sw" style="background:' + TG.warna + '"></i>Tenaga</span>' +
            '<b>' + esc(num(tn.total)) + ' orang</b><small>' + esc(sub) + '</small></div>';
        }
        function kartu(g) {
          var t = gt[g.k], sub;
          if (g.k === 'tetap') sub = num(d.tanah.luas) + ' m² tanah · ' + num(d.tanah.unit) + ' bidang · ' + num(d.bangunan.unit) + ' bangunan';
          else if (g.k === 'gerak') sub = num(t.unit) + ' unit';
          else sub = num(d.takberwujud.catatan) + ' hak · ' + num(d.kdp.catatan) + ' pekerjaan · ' + num(d.persediaan.catatan) + ' persediaan';
          return '<div class="as-sc" style="--gc:' + g.warna + '"><span><i class="sw" style="background:' + g.warna + '"></i>' + esc(g.judul) + '</span>' +
            '<b>' + esc(rp(t.nilai)) + '</b><small>' + esc(sub) + '</small>' +
            '<em class="pb" aria-hidden="true"><i style="width:' + (tot > 0 ? Math.max(t.nilai > 0 ? 2 : 0, Math.round(t.nilai / tot * 100)) : 0) + '%"></i></em><small>' + esc(pct(t.nilai, tot)) + ' dari total nilai</small></div>';
        }
        function bagian(j) {
          var g = C.GM[j.g], l = items.filter(function (x) { return x.jenis === j.k; }), q = d[j.k];
          var meta = num(q.catatan) + ' catatan · ' + num(q.unit) + ' ' + j.satuan + (j.lahan && q.luas > 0 ? ' · ' + num(q.luas) + ' m²' : '');
          var isi = l.map(function (x) {
            var ch = [], pil = [];
            var asal = C.AM[x.asal_perolehan], dk = C.DM[x.jenis_dokumen];
            if (j.merek && x.merek) ch.push('Merek <b>' + esc(x.merek) + '</b>');
            if (x.tgl_perolehan) ch.push('Perolehan <b>' + esc(K.tgl(x.tgl_perolehan)) + '</b>');
            else if (x.tahun_beli) ch.push('Tahun <b>' + esc(x.tahun_beli) + '</b>');
            if (asal) ch.push('Asal <b>' + esc(asal.n) + '</b>');
            if (j.dok && x.harga_perolehan != null) ch.push('Harga perolehan <b>' + esc(rp(x.harga_perolehan)) + '</b>');
            if (j.kond && x.kondisi) pil.push('<span class="pill ' + (x.kondisi === 'baik' ? 'p-done' : x.kondisi === 'rusak berat' ? 'p-late' : 'p-wait') + '">' + esc(besar(x.kondisi)) + '</span>');
            if (x.lokasi) ch.push((j.lahan ? 'Lokasi ' : 'Di ') + '<b>' + esc(x.lokasi) + '</b>');
            if (j.lahan && n(x.luas_m2) > 0) ch.push('Luas <b>' + num(x.luas_m2) + ' m²</b>');
            if (j.peta && C.koorAda(x)) ch.push('Koordinat <b><a class="as-peta" href="' + esc(C.petaUrl(x)) + '" target="_blank" rel="noopener noreferrer" title="Buka di Google Maps">' + esc(C.koorTeks(x)) + '</a></b>');
            ch.push((j.k === 'tanah' ? 'Bidang ' : 'Jumlah ') + '<b>' + num(x.jumlah) + (j.k === 'tanah' ? '' : ' ' + esc(j.satuan)) + '</b>');
            if (j.dok) {
              if (dk) pil.push('<span class="pill ' + (/^(shm|wakaf|hgb|hp|hpl)$/.test(x.jenis_dokumen) ? 'p-done' : 'p-wait') + '" title="' + esc(dk.n) + '">' + esc(dk.s) + '</span>');
              else pil.push('<span class="pill p-wait">Dokumen belum diisi</span>');
              if (x.no_dokumen) ch.push('No. <b>' + esc(x.no_dokumen) + '</b>');
              if (x.nib) ch.push('NIB <b>' + esc(x.nib) + '</b>');
              if (x.atas_nama) ch.push('Atas nama <b>' + esc(x.atas_nama) + '</b>');
              if (x.berlaku_sampai) ch.push('Berlaku sampai <b>' + esc(K.tgl(x.berlaku_sampai)) + '</b>');
              if (x.penyimpanan) ch.push('Disimpan di <b>' + esc(x.penyimpanan) + '</b>');
            }
            return '<li class="as-it"><div class="at"><b>' + esc(x.nama) + '</b>' + (x.fungsi ? '<span class="hint">Fungsi: ' + esc(x.fungsi) + '</span>' : '') + (x.keterangan ? '<span class="hint">' + esc(x.keterangan) + '</span>' : '') + '</div>' +
              '<div class="as-v"><b>' + esc(rp(x.total)) + '</b><small>' + (j.seluruh ? 'nilai seluruhnya' : num(x.jumlah) + ' × ' + esc(rp(x.nilai))) + '</small></div>' +
              '<div class="am">' + pil.join('') + ch.map(function (c) { return '<span class="as-ch">' + c + '</span>'; }).join('') + '</div></li>';
          }).join('');
          return '<section class="as-sec" aria-label="' + esc(j.judul) + '"><header class="as-sh"><h4>' + esc(j.judul) + '</h4>' +
            '<span class="m">' + esc(meta) + '</span><b>' + esc(rp(q.nilai)) + '</b></header><ul class="as-its">' + isi + '</ul></section>';
        }
        function kelompokBlok(g) {
          var ada = g.jenis.filter(function (j) { return d[j.k].catatan > 0; });
          if (!ada.length) return '';
          return '<div class="as-gs" style="--gc:' + g.warna + '"><h3 class="as-gh"><i class="sw" style="background:' + g.warna + '"></i>' + esc(g.judul) +
            '<span>' + esc(rp(gt[g.k].nilai)) + '</span></h3>' + ada.map(bagian).join('') + '</div>';
        }
        function tenagaBlok() {
          if (tn.total === 0 && !prodi.length && tn.alumni === 0 && !tn.siswa) return '';
          var baris = TG.bagian.filter(function (b) { return tn[b.k] > 0; }).map(function (b) {
            return '<li class="as-it as-tn"><div class="at"><b>' + esc(b.judul) + '</b>' + (b.ket ? '<span class="hint">' + esc(b.ket) + '</span>' : '') + '</div>' +
              '<div class="as-v"><b>' + esc(num(tn[b.k])) + ' orang</b><small>' + esc(pct(tn[b.k], tn.total)) + ' dari tenaga</small></div></li>';
          }).join('');
          var mhs = prodi.reduce(function (s, p) { return s + n(p.mahasiswa); }, 0);
          var akad = '';
          if (prodi.length || tn.alumni > 0) {
            akad = '<section class="as-sec" aria-label="Akademik"><header class="as-sh"><h4>Akademik</h4><span class="m">' + num(prodi.length) + ' program studi · alumni ' + num(tn.alumni) + '</span><b>' + esc(num(mhs)) + ' mahasiswa</b></header>' +
              '<ul class="as-its">' + prodi.map(function (p) {
                var smt = Array.isArray(p.smt) ? p.smt : [];
                return '<li class="as-it as-tn"><div class="at"><b>' + esc(p.prodi) + '</b><span class="hint">' + esc(p.fakultas) + '</span></div>' +
                  '<div class="as-v"><b>' + esc(num(p.mahasiswa)) + ' mahasiswa</b><small>semester 1-8</small></div>' +
                  '<div class="am">' + smt.map(function (v, i) { return '<span class="as-ch">Smt ' + (i + 1) + ' <b>' + num(v) + '</b></span>'; }).join('') + '</div></li>';
              }).join('') + '</ul></section>';
          }
          return '<div class="as-gs" style="--gc:' + TG.warna + '"><h3 class="as-gh"><i class="sw" style="background:' + TG.warna + '"></i>Tenaga<span>' + esc(num(tn.total)) + ' orang</span></h3>' +
            (baris ? '<section class="as-sec" aria-label="Tenaga"><header class="as-sh"><h4>Tenaga AUM</h4><span class="m">' + num(tn.aktif) + ' aktif Muhammadiyah</span><b>' + esc(num(tn.total)) + ' orang</b></header><ul class="as-its">' + baris + '</ul></section>' : '') + akad + (tn.siswa > 0 ? '<section class="as-sec" aria-label="Siswa"><header class="as-sh"><h4>Siswa</h4><span class="m">semua tingkat</span><b>' + esc(num(tn.siswa)) + ' siswa</b></header></section>' : '') + '</div>';
        }
        box.innerHTML = '<div class="as-rin">' +
          '<div class="as-ban"><div class="bt"><span>Total nilai aset</span><b>' + esc(rp(tot)) + '</b><small>' + num(items.length) + ' catatan · ' + num(jenisAda) + ' dari ' + LIST.length + ' jenis aset</small></div>' +
          '<div class="bb">' + bar() + '<div class="bl">' + G.map(function (g) { return '<span><i class="sw" style="background:' + g.warna + '"></i>' + esc(g.pendek) + ' ' + esc(pct(gt[g.k].nilai, tot)) + '</span>'; }).join('') + '</div></div></div>' +
          '<div class="as-sum">' + kartuTenaga() + G.map(kartu).join('') + '</div>' +
          tenagaBlok() + G.map(kelompokBlok).join('') + '</div>';
      }, function (e) {
        var box = md.$('#asRin');
        if (box) box.innerHTML = '<div class="empty">Rincian belum bisa dimuat: ' + esc((e && e.message) || 'periksa koneksi internet.') + '</div>';
      });
    }

    /* pendengar dipasang sebagai properti elemen: dashboard.js mengosongkannya saat pindah menu */
    el.onclick = function (e) {
      var b = e.target.closest ? e.target.closest('[data-as]') : null;
      if (!b || !el.contains(b)) return;
      var a = b.getAttribute('data-as');
      if (a === 'muat') { muat(); return; }
      if (a === 'sertulang') { sert = null; sertGalat = ''; sertTampil(); return; }
      if (a === 'hal') {
        var h = b.getAttribute('data-h') === 'sertifikat' ? 'sertifikat' : 'ringkasan';
        if (h !== S.hal) { S.hal = h; tipSembunyi(); draw(); }
        return;
      }
      if (a === 'rinci') { rincian(b.getAttribute('data-id')); return; }
      if (a === 'kel' || a === 'tampil') {
        if (a === 'kel') S.kel = b.getAttribute('data-k') || '';
        else S.tampil = b.getAttribute('data-v') === 'jenis' ? 'jenis' : 'kelompok';
        var t = document.getElementById('asTabel');
        if (t) t.innerHTML = tabelIsi();
        [].forEach.call(el.querySelectorAll('[data-as="' + a + '"]'), function (c) {
          var on = a === 'kel' ? (c.getAttribute('data-k') || '') === S.kel : c.getAttribute('data-v') === S.tampil;
          c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on));
        });
      }
    };
    el.oninput = function (e) {
      if (!e.target || e.target.id !== 'asQ') return;
      S.q = e.target.value;
      var t = document.getElementById('asTabel');
      if (t) t.innerHTML = tabelIsi();
    };

    /* tooltip grafik: kursor, sentuhan, dan papan ketik. addEventListener (bukan properti) karena pendengar ini ikut dilepas sendiri bila halaman sudah ditinggalkan */
    if (el._asOff) el._asOff();
    function sasaran(e) { var t = e.target && e.target.closest ? e.target.closest('[data-tt]') : null; return t && el.contains(t) ? t : null; }
    function ada() { return el.querySelector('.as-page') !== null; }
    function over(e) { var t = sasaran(e); if (t) tipTampil(t); }
    function out(e) { if (e.pointerType === 'touch') return; if (sasaran(e)) tipSembunyi(); }
    function luar(e) { if (!ada()) { lepas(); return; } if (!sasaran(e)) tipSembunyi(); }
    /* kursor yang keluar dari sasaran tidak ikut bergulir, jadi tooltip disembunyikan; fokus papan ketik tetap di sasarannya, jadi tooltip ikut dipindahkan */
    function gulir() {
      if (!ada()) { lepas(); return; }
      var f = document.activeElement, t = f && f.closest ? f.closest('[data-tt]') : null;
      if (t && el.contains(t)) tipTampil(t); else tipSembunyi();
    }
    function lepas() {
      el.removeEventListener('pointerover', over); el.removeEventListener('pointerout', out);
      el.removeEventListener('focusin', over); el.removeEventListener('focusout', out);
      document.removeEventListener('pointerdown', luar, true); window.removeEventListener('scroll', gulir, true);
      el._asOff = null;
    }
    el.addEventListener('pointerover', over); el.addEventListener('pointerout', out);
    el.addEventListener('focusin', over); el.addEventListener('focusout', out);
    document.addEventListener('pointerdown', luar, true); window.addEventListener('scroll', gulir, true);
    el._asOff = lepas;

    muat();
  }

  PCM.asetAum = { view: view, boleh: boleh };
})();
