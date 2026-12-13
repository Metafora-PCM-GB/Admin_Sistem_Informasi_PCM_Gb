/* Dashboard Aset AUM: ringkasan semua jenis aset (tanah, bangunan, kendaraan, mesin dan peralatan, elektronik, mebel, alat kesehatan, buku,
   barang lainnya; daftar di shared/aset-jenis.js) seluruh AUM, dilihat dari panel Majelis.
   KHUSUS akun Majelis Pendayagunaan Wakaf (dan Superadmin). Batas sebenarnya dijaga database: data hanya keluar lewat tiga fungsi
   (aset_aum_boleh, aset_aum_ringkasan, aset_aum_rincian) yang memeriksa akun pemanggil; tabel aset tetap terkunci per AUM.
   Halaman ini hanya-baca: aset diisi dan diubah oleh AUM masing-masing lewat menu Aset di panel AUM.
   Urutan AUM mengikuti kolom unit.urut (urutan resmi daftar AUM); AUM yang belum mengisi data tetap tampil dengan angka kosong. */
(function () {
  'use strict';
  var PCM = window.PCM, C = PCM.asetJenis, G = C.G, LIST = C.LIST;

  var TOP = 8;
  var TOKEN = 0;
  var S = { q: '', kel: '' };

  function n(x) { return Number(x) || 0; }
  /* satu jenis dari ringkasan satu AUM: { catatan, unit, nilai, luas } atau null */
  function jen(a, k) { return a && a.jenis && a.jenis[k] ? a.jenis[k] : null; }
  function nilaiAum(a) { return LIST.reduce(function (s, j) { var x = jen(a, j.k); return s + (x ? n(x.nilai) : 0); }, 0); }
  function pct(x, total) {
    if (!(total > 0) || !(x > 0)) return '0%';
    var p = x / total * 100;
    return p < 1 ? '<1%' : Math.round(p) + '%';
  }
  function besar(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : t; }

  /* jumlah dari sekumpulan AUM: per jenis (t.j) dan per golongan (t.g); kondTot = unit yang kondisinya memang dicatat */
  function jumlah(list) {
    var t = { aum: list.length, terdata: 0, catatan: 0, nilai: 0, j: {}, g: {}, baik: 0, rr: 0, rb: 0, kondTot: 0, diubah: '' };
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
    var tkn = ++TOKEN, list = [], waktu = '';

    function hidup() { return tkn === TOKEN && el.isConnected; }
    function ang(x) { return n(x) > 0 ? num(x) : '–'; }

    function kosongKartu(judul, pesan, aksi) {
      el.innerHTML = '<div class="card restricted">' + ic('shield') + '<h2>' + esc(judul) + '</h2><p class="hint">' + esc(pesan) + '</p>' + (aksi || '') + '</div>';
    }

    function muat() {
      tip = null;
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
          kosongKartu('Khusus Majelis Pendayagunaan Wakaf', 'Aset seluruh AUM hanya dapat dilihat oleh akun Majelis Pendayagunaan Wakaf. Setiap AUM tetap mengelola asetnya sendiri di panel AUM.');
        } else {
          kosongKartu('Aset AUM belum bisa dimuat', m || 'Periksa koneksi internet, lalu coba lagi.', '<button class="btn" type="button" data-as="muat">Coba lagi</button>');
        }
      });
    }

    /* ---------- grafik ----------
       Warna seri (barang dan peralatan, tanah dan bangunan, kendaraan) hanya dipakai untuk golongan aset; kelengkapan data memakai tinta netral, kondisi memakai warna status.
       Tiap grafik punya teks lengkap (legenda, angka, tabel di bawah) dan tooltip untuk kursor, sentuhan, dan papan ketik. */
    var tip = null;
    function gn(T, k) { return T.g[k].nilai; }
    /* baris tooltip: nilai tiap golongan (warna golongan), lalu bagian dari total */
    function barisGol(T, semua) {
      return G.map(function (g) { return [g.judul, rp(gn(T, g.k)), g.warna]; }).concat([['Bagian dari total', pct(T.nilai, semua)]]);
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

    /* bar bertumpuk tiga golongan aset: ujung membulat, sela 2 px, tumbuh dari kiri */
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
      var R = 78, SW = 16, GAP = 5, MIN = SW + GAP + 2, C2 = 2 * Math.PI * R, off = 0;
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
          tt(p.g.judul, [['Nilai', rp(p.v), p.g.warna], ['Bagian dari total', pct(p.v, T.nilai)]]) + '/>';
      }).join('') : '';
      var pusat = '<div class="as-dc"><small>Total aset</small><b>' + esc('Rp ' + K.singkat(T.nilai)) + '</b></div>';
      return '<div class="as-donut"><svg viewBox="0 0 200 200" aria-hidden="false" role="group" aria-label="Komposisi nilai aset menurut golongan">' +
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
          '<p class="hint" style="margin:0">Kondisi dicatat untuk bangunan, kendaraan, mesin, elektronik, mebel, alat kesehatan, dan barang lainnya. Tanah dan buku tidak dinilai kondisinya.</p>' +
        '</div></div></div>';
    }

    /* semua jenis aset yang dapat dicatat, dikelompokkan menurut golongan; jenis yang belum dicatat siapa pun tetap tampil */
    function jenisKartu(T) {
      var mx = LIST.reduce(function (m, j) { return Math.max(m, T.j[j.k].nilai); }, 0);
      var grup = G.map(function (g) {
        var gt = T.g[g.k];
        var baris = g.jenis.map(function (j) {
          var d = T.j[j.k], ada = d.catatan > 0;
          var sub = ada ? num(d.catatan) + ' catatan · ' + (j.lahan && d.luas > 0 ? num(d.luas) + ' m² · ' : '') + num(d.unit) + ' ' + j.satuan : 'Belum dicatat oleh AUM mana pun';
          var lebar = mx > 0 && d.nilai > 0 ? Math.max(1.5, d.nilai / mx * 100) : 0;
          return '<div class="as-jr' + (ada ? '' : ' kosong') + '" role="group" aria-label="' + esc(j.judul + ': ' + (ada ? rp(d.nilai) + ', ' + sub : 'belum dicatat')) + '">' +
            '<div class="jn"><b>' + esc(j.judul) + '</b><small>' + esc(sub) + '</small></div>' +
            '<div class="jb" aria-hidden="true">' + (lebar ? '<span class="as-track" style="width:' + lebar + '%"><i style="flex:1 1 0;background:' + g.warna + '"></i></span>' : '') + '</div>' +
            '<div class="jv"><b>' + (d.nilai > 0 ? esc(rp(d.nilai)) : '–') + '</b><small>' + (d.nilai > 0 ? esc(pct(d.nilai, T.nilai)) + ' dari total' : 'belum ada nilai') + '</small></div></div>';
        }).join('');
        return '<div class="as-jg" style="--gc:' + g.warna + '"><div class="as-jh"><i class="sw" style="background:' + g.warna + '"></i><b>' + esc(g.judul) + '</b>' +
          '<span>' + (gt.nilai > 0 ? esc(rp(gt.nilai)) : '–') + '</span><small>' + esc(pct(gt.nilai, T.nilai)) + '</small></div>' + baris + '</div>';
      }).join('');
      return '<div class="card"><div class="card-h"><h2>Nilai menurut jenis aset</h2><span class="hint">' + LIST.length + ' jenis aset yang dapat dicatat AUM</span></div><div class="card-b as-jenis">' + grup + '</div></div>';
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

    /* ---------- tabel semua AUM, urut sesuai daftar resmi ---------- */
    function dataPill(a) {
      return n(a.catatan) > 0 ? '<span class="pill p-done">Terdata · ' + num(a.catatan) + '</span>' : '<span class="pill p-wait">Belum diisi</span>';
    }
    function sel() {
      var q = S.q.trim().toLowerCase();
      return list.filter(function (a) {
        return (!S.kel || (a.kelompok || 'Lainnya') === S.kel) && (!q || (String(a.nama) + ' ' + String(a.kelompok || '')).toLowerCase().indexOf(q) >= 0);
      });
    }
    /* sel Tanah dan bangunan: luas tanah, lalu jumlah bidang dan bangunan di baris kecil */
    function selTanah(T) {
      var tn = T.j.tanah, bg = T.j.bangunan;
      var kecil = [tn.unit > 0 ? num(tn.unit) + ' bidang' : '', bg.unit > 0 ? num(bg.unit) + ' bangunan' : ''].filter(Boolean).join(' · ');
      return '<td class="num hs">' + (tn.luas > 0 ? num(tn.luas) + ' m²' : '–') + (kecil ? '<small class="hint">' + esc(kecil) + '</small>' : '') + '</td>';
    }
    function rowTot(label, T, cls) {
      return '<tr class="' + cls + '"><td class="n"></td><td class="nm"><b>' + esc(label) + '</b></td><td class="num hs">' + ang(T.g.barang.unit) + '</td>' + selTanah(T) + '<td class="num hs">' + ang(T.g.kendaraan.unit) +
        '</td><td class="num"><b>' + (T.nilai > 0 ? esc(rp(T.nilai)) : '–') + '</b></td><td class="hs"></td><td></td></tr>';
    }
    function tabelIsi() {
      var rows = sel();
      if (!rows.length) return '<div class="empty">Tidak ada AUM yang cocok dengan pencarian.</div>';
      var out = [], urut = [], idx = {};
      rows.forEach(function (a) {
        var g = a.kelompok || 'Lainnya';
        if (!idx.hasOwnProperty(g)) { idx[g] = []; urut.push(g); }
        idx[g].push(a);
      });
      urut.forEach(function (g) {
        var T = jumlah(idx[g]);
        out.push('<tr class="as-grp"><td colspan="8">' + esc(g) + ' <span class="hint">· ' + T.aum + ' AUM · ' + T.terdata + ' sudah mengisi</span></td></tr>');
        idx[g].forEach(function (a) {
          var A = jumlah([a]), tot = A.nilai;
          out.push('<tr><td class="n">' + n(a.urut) + '</td><td class="nm"><b>' + esc(a.nama) + '</b>' + (a.kampus ? '<span class="hint">Perguruan tinggi</span>' : '') +
            '<span class="as-sm">' + dataPill(a) + '<span>' + (n(a.catatan) > 0 ? 'Barang ' + num(A.g.barang.unit) + ' · Tanah ' + num(A.j.tanah.luas) + ' m² · Bangunan ' + num(A.j.bangunan.unit) + ' · Kendaraan ' + num(A.g.kendaraan.unit) : 'Aset belum dicatat') + '</span></span></td>' +
            '<td class="num hs">' + ang(A.g.barang.unit) + '</td>' + selTanah(A) + '<td class="num hs">' + ang(A.g.kendaraan.unit) +
            '</td><td class="num">' + (tot > 0 ? esc(rp(tot)) : '–') + '</td><td class="hs">' + dataPill(a) + '</td>' +
            '<td class="act-c"><button class="btn xs" type="button" data-as="rinci" data-id="' + esc(a.id) + '" aria-label="Lihat rincian aset ' + esc(a.nama) + '">Rincian</button></td></tr>');
        });
        if (idx[g].length > 1) out.push(rowTot('Subtotal ' + g, T, 'as-sub'));
      });
      out.push(rowTot(sel().length === list.length ? 'Total seluruh AUM' : 'Total yang ditampilkan', jumlah(rows), 'as-total'));
      return '<div class="tbl-wrap"><table class="tbl lst as-tbl" aria-label="Aset per AUM"><thead><tr><th class="n">No</th><th>AUM</th><th class="num hs">Barang dan peralatan (unit)</th><th class="num hs">Tanah dan bangunan</th><th class="num hs">Kendaraan (unit)</th><th class="num">Total nilai</th><th class="hs">Data</th><th></th></tr></thead><tbody>' + out.join('') + '</tbody></table></div>';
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
    function tabelKartu(T) {
      return '<div class="card"><div class="card-h"><h2>Daftar aset per AUM</h2><span class="hint">' + T.aum + ' AUM · urutan resmi' + (T.diubah ? ' · data terbaru diubah ' + esc(K.tglPanjang(T.diubah)) : '') + '</span></div>' +
        '<div class="card-b stack"><div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="asQ" type="search" placeholder="Cari nama AUM atau kelompok" aria-label="Cari AUM" value="' + esc(S.q) + '" autocomplete="off"></div></div>' + chips() + '</div>' +
        '<div id="asTabel">' + tabelIsi() + '</div></div>';
    }

    function draw() {
      var T = jumlah(list);
      if (!list.length) {
        kosongKartu('Belum ada AUM terdaftar', 'Daftar AUM di database masih kosong.');
        return;
      }
      el.innerHTML = '<div class="unit-body as-page">' +
        K.hero({
          tag: 'Majelis Pendayagunaan Wakaf', eyebrow: 'Nilai aset tercatat seluruh AUM', big: rp(T.nilai), kecil: true,
          judul: T.terdata + ' dari ' + T.aum + ' AUM sudah mengisi data aset',
          teks: 'Dihitung dari menu Aset tiap AUM. Halaman ini hanya untuk dilihat; data diubah oleh AUM masing-masing.',
          sub: [[null, 'Diperbarui pukul ' + waktu]],
          aksi: '<button class="btn glass" type="button" data-as="muat">' + ic('forward', 'i-s') + 'Muat ulang</button>',
          stat: [
            [num(T.g.barang.unit) + ' unit', 'Barang dan peralatan · ' + rp(T.g.barang.nilai), '#asetaum', false, 'grid'],
            [num(T.j.tanah.luas) + ' m²', 'Tanah ' + num(T.j.tanah.unit) + ' bidang · Bangunan ' + num(T.j.bangunan.unit), '#asetaum', false, 'home'],
            [num(T.g.kendaraan.unit) + ' unit', 'Kendaraan · ' + rp(T.g.kendaraan.nilai), '#asetaum', false, 'send']
          ]
        }) + komposisi(T) + jenisKartu(T) + perKelompok() + peringkat() + tabelKartu(T) + '</div>';
    }

    /* ---------- rincian satu AUM ----------
       Atas: empat kartu ringkasan (total, lalu tiga golongan, masing-masing berwarna). Bawah: tiap jenis aset satu bagian,
       judul bagian memakai warna golongan yang sama dengan kartu di atas, dan tiap aset satu kartu dengan jarak antar kartu. */
    function rincian(id) {
      var a = list.filter(function (x) { return x.id === id; })[0];
      if (!a) return;
      tipSembunyi();
      var md = K.modal('Aset · ' + a.nama, '<div id="asRin"><div class="empty">Memuat rincian…</div></div>', '<button class="btn" type="button" data-close>Tutup</button>', false);
      D.rpc('aset_aum_rincian', { p_unit: id }).then(function (r) {
        var box = md.$('#asRin');
        if (!box) return;
        var items = (r && Array.isArray(r.aset)) ? r.aset : [];
        if (!items.length) {
          box.innerHTML = '<div class="empty">AUM ini belum mengisi data aset. Data diisi oleh AUM sendiri lewat menu Aset di panel AUM.</div>';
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
        /* bagian mengikuti urutan golongan di kartu atas: barang dan peralatan, tanah dan bangunan, kendaraan */
        var ada = [];
        G.forEach(function (g) { g.jenis.forEach(function (j) { if (d[j.k].catatan > 0) ada.push(j); }); });
        function kartu(g) {
          var t = gt[g.k], sub;
          if (g.k === 'tanah') sub = num(d.tanah.luas) + ' m² tanah · ' + num(d.tanah.unit) + ' bidang · ' + num(d.bangunan.unit) + ' bangunan';
          else sub = num(t.unit) + ' unit';
          return '<div class="as-sc" style="--gc:' + g.warna + '"><span><i class="sw" style="background:' + g.warna + '"></i>' + esc(g.judul) + '</span>' +
            '<b>' + esc(rp(t.nilai)) + '</b><small>' + esc(sub) + ' · ' + num(t.catatan) + ' catatan</small>' +
            '<em class="pb" aria-hidden="true"><i style="width:' + (tot > 0 ? Math.max(t.nilai > 0 ? 2 : 0, Math.round(t.nilai / tot * 100)) : 0) + '%"></i></em><small>' + esc(pct(t.nilai, tot)) + ' dari total nilai</small></div>';
        }
        function bagian(j) {
          var g = C.GM[j.g], l = items.filter(function (x) { return x.jenis === j.k; }), q = d[j.k];
          var meta = num(q.catatan) + ' catatan · ' + num(q.unit) + ' ' + j.satuan + (j.lahan && q.luas > 0 ? ' · ' + num(q.luas) + ' m²' : '');
          var isi = l.map(function (x) {
            var ch = [];
            if (x.tahun_beli) ch.push('Tahun beli <b>' + esc(x.tahun_beli) + '</b>');
            if (j.kond && x.kondisi) ch.push('<span class="pill ' + (x.kondisi === 'baik' ? 'p-done' : x.kondisi === 'rusak berat' ? 'p-late' : 'p-wait') + '">' + esc(besar(x.kondisi)) + '</span>');
            if (j.lahan && x.lokasi) ch.push('Lokasi <b>' + esc(x.lokasi) + '</b>');
            if (j.lahan && n(x.luas_m2) > 0) ch.push('Luas <b>' + num(x.luas_m2) + ' m²</b>');
            ch.push((j.k === 'tanah' ? 'Bidang ' : 'Jumlah ') + '<b>' + num(x.jumlah) + (j.k === 'tanah' ? '' : ' ' + esc(j.satuan)) + '</b>');
            return '<li class="as-it"><div class="at"><b>' + esc(x.nama) + '</b>' + (x.keterangan ? '<span class="hint">' + esc(x.keterangan) + '</span>' : '') + '</div>' +
              '<div class="av"><b>' + esc(rp(x.total)) + '</b><small>' + (j.lahan ? 'nilai seluruhnya' : num(x.jumlah) + ' × ' + esc(rp(x.nilai))) + '</small></div>' +
              '<div class="am">' + ch.map(function (c) { return c.indexOf('<span class="pill') === 0 ? c : '<span class="as-ch">' + c + '</span>'; }).join('') + '</div></li>';
          }).join('');
          return '<section class="as-sec" style="--gc:' + g.warna + '" aria-label="' + esc(j.judul) + '"><header class="as-sh"><i class="sw" style="background:' + g.warna + '"></i><h3>' + esc(j.judul) + '</h3>' +
            '<span class="m">' + esc(meta) + '</span><b>' + esc(rp(q.nilai)) + '</b></header><ul class="as-its">' + isi + '</ul></section>';
        }
        box.innerHTML = '<div class="as-rin"><div class="as-sum">' +
          '<div class="as-sc tot"><span>Total nilai</span><b>' + esc(rp(tot)) + '</b><small>' + num(items.length) + ' catatan · ' + num(ada.length) + ' dari ' + LIST.length + ' jenis aset</small></div>' +
          G.map(kartu).join('') + '</div>' + ada.map(bagian).join('') + '</div>';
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
      if (a === 'rinci') { rincian(b.getAttribute('data-id')); return; }
      if (a === 'kel') {
        S.kel = b.getAttribute('data-k') || '';
        var t = document.getElementById('asTabel');
        if (t) t.innerHTML = tabelIsi();
        [].forEach.call(el.querySelectorAll('[data-as="kel"]'), function (c) {
          var on = (c.getAttribute('data-k') || '') === S.kel;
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
