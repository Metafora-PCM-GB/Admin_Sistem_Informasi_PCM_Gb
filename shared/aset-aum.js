/* Dashboard Aset AUM: ringkasan aset (barang, tanah, kendaraan) seluruh AUM, dilihat dari panel Majelis.
   KHUSUS akun Majelis Pendayagunaan Wakaf (dan Superadmin). Batas sebenarnya dijaga database: data hanya keluar lewat tiga fungsi
   (aset_aum_boleh, aset_aum_ringkasan, aset_aum_rincian) yang memeriksa akun pemanggil; tabel aset tetap terkunci per AUM.
   Halaman ini hanya-baca: aset diisi dan diubah oleh AUM masing-masing lewat menu Aset di panel AUM.
   Urutan AUM mengikuti kolom unit.urut (urutan resmi daftar AUM); AUM yang belum mengisi data tetap tampil dengan angka kosong. */
(function () {
  'use strict';
  var PCM = window.PCM;

  var JENIS = [
    { k: 'barang', judul: 'Barang', warna: 'var(--as1)' },
    { k: 'tanah', judul: 'Tanah', warna: 'var(--as2)' },
    { k: 'kendaraan', judul: 'Kendaraan', warna: 'var(--as3)' }
  ];
  var TOP = 8;
  var TOKEN = 0;
  var S = { q: '', kel: '' };

  function n(x) { return Number(x) || 0; }
  function nilaiAum(a) { return n(a.barang_nilai) + n(a.tanah_nilai) + n(a.kendaraan_nilai); }
  function nilaiJenis(a, k) { return n(a[k + '_nilai']); }
  function pct(x, total) {
    if (!(total > 0) || !(x > 0)) return '0%';
    var p = x / total * 100;
    return p < 1 ? '<1%' : Math.round(p) + '%';
  }

  /* jumlah dari sekumpulan AUM */
  function jumlah(list) {
    var t = { aum: list.length, terdata: 0, catatan: 0, nilai: 0, barangUnit: 0, barangNilai: 0, tanahLuas: 0, tanahBidang: 0, tanahNilai: 0, kendUnit: 0, kendNilai: 0, baik: 0, rr: 0, rb: 0, diubah: '' };
    list.forEach(function (a) {
      if (n(a.catatan) > 0) t.terdata++;
      t.catatan += n(a.catatan);
      t.nilai += nilaiAum(a);
      t.barangUnit += n(a.barang_unit); t.barangNilai += n(a.barang_nilai);
      t.tanahLuas += n(a.tanah_luas); t.tanahBidang += n(a.tanah_bidang); t.tanahNilai += n(a.tanah_nilai);
      t.kendUnit += n(a.kendaraan_unit); t.kendNilai += n(a.kendaraan_nilai);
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
       Warna seri (barang, tanah, kendaraan) hanya dipakai untuk jenis aset; kelengkapan data memakai tinta netral, kondisi memakai warna status.
       Tiap grafik punya teks lengkap (legenda, angka, tabel di bawah) dan tooltip untuk kursor, sentuhan, dan papan ketik. */
    var tip = null;
    function jn(T, k) { return k === 'barang' ? T.barangNilai : k === 'tanah' ? T.tanahNilai : T.kendNilai; }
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

    /* bar bertumpuk tiga jenis aset: ujung membulat, sela 2 px, tumbuh dari kiri */
    function tumpuk(T, lebar, cls) {
      var seg = JENIS.map(function (j) {
        var v = jn(T, j.k);
        return v > 0 ? '<i style="flex:' + v + ' 1 0;background:' + j.warna + '"></i>' : '';
      }).join('');
      return '<span class="as-track ' + (cls || '') + '" style="width:' + lebar + '%">' + seg + '</span>';
    }

    function legend(T) {
      return '<div class="as-leg">' + JENIS.map(function (j) {
        var v = T ? jn(T, j.k) : 0;
        return '<div><span class="sw" style="background:' + j.warna + '"></span><span class="lb">' + esc(j.judul) + '</span>' +
          (T ? '<b>' + esc(rp(v)) + '</b><small>' + esc(pct(v, T.nilai)) + ' dari total</small>' : '') + '</div>';
      }).join('') + '</div>';
    }

    /* cincin komposisi: tiga busur dengan ujung membulat, total di tengah */
    function donat(T) {
      var R = 78, SW = 16, GAP = 5, MIN = SW + GAP + 2, C = 2 * Math.PI * R, off = 0;
      var bag = JENIS.map(function (j) { return { j: j, v: jn(T, j.k) }; }).filter(function (p) { return p.v > 0; });
      var banyak = bag.length > 1;
      // Irisan sangat kecil diberi lebar minimum supaya tetap terlihat; irisan lain menyusut tipis agar tidak saling menimpa.
      var slot = bag.map(function (p) { return T.nilai > 0 ? p.v / T.nilai * C : 0; });
      if (banyak) {
        var kecil = 0, besar = 0;
        slot.forEach(function (l) { if (l < MIN) kecil += MIN; else besar += l; });
        var skala = besar > 0 ? (C - kecil) / besar : 1;
        slot = slot.map(function (l) { return l < MIN ? MIN : l * skala; });
      }
      var busur = T.nilai > 0 ? bag.map(function (p, i) {
        var len = slot[i];
        var dash = banyak ? Math.max(0.1, len - SW - GAP) : C;
        var mulai = off + (banyak ? (SW + GAP) / 2 : 0);
        off += len;
        var ket = p.j.judul + ' ' + rp(p.v) + ', ' + pct(p.v, T.nilai) + ' dari total';
        return '<circle class="as-arc" cx="100" cy="100" r="' + R + '" fill="none" stroke="' + p.j.warna + '" stroke-width="' + SW + '" stroke-linecap="' + (banyak ? 'round' : 'butt') +
          '" stroke-dasharray="' + dash.toFixed(2) + ' ' + (C - dash + 1).toFixed(2) + '" stroke-dashoffset="' + (-mulai).toFixed(2) + '" transform="rotate(-90 100 100)" tabindex="0" role="img" aria-label="' + esc(ket) + '"' +
          tt(p.j.judul, [['Nilai', rp(p.v), p.j.warna], ['Bagian dari total', pct(p.v, T.nilai)]]) + '/>';
      }).join('') : '';
      var pusat = '<div class="as-dc"><small>Total aset</small><b>' + esc('Rp ' + K.singkat(T.nilai)) + '</b></div>';
      return '<div class="as-donut"><svg viewBox="0 0 200 200" aria-hidden="false" role="group" aria-label="Komposisi nilai aset menurut jenis">' +
        '<circle cx="100" cy="100" r="' + R + '" fill="none" stroke="var(--line)" stroke-width="' + SW + '"/>' + busur + '</svg>' + pusat + '</div>';
    }

    function komposisi(T) {
      var kon = T.baik + T.rr + T.rb, tot = T.barangUnit + T.kendUnit, tak = Math.max(0, tot - kon);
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
        '<div class="card"><div class="card-h"><h2>Kondisi barang dan kendaraan</h2></div><div class="card-b stack">' +
          '<div class="as-lead">' + (kon > 0 ? '<b>' + esc(pct(T.baik, kon)) + '</b><span>dalam kondisi baik</span>' : '<span>Belum ada data kondisi</span>') + '</div>' +
          bar + '<div class="keu-kpi n3 as-kon">' + kc('Baik', T.baik, 'var(--green)') + kc('Rusak ringan', T.rr, 'var(--gold)') + kc('Rusak berat', T.rb, 'var(--red)') + '</div>' +
          (tak > 0 ? '<p class="hint" style="margin:0">' + num(tak) + ' unit belum dicatat kondisinya.</p>' : '') +
        '</div></div></div>';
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
          '<div class="kb"' + (T.nilai > 0 ? tt(g, JENIS.map(function (j) { return [j.judul, rp(jn(T, j.k)), j.warna]; }).concat([['Bagian dari total', pct(T.nilai, all.nilai)]])) : '') + '>' + (lebar ? tumpuk(T, lebar) : '<span class="as-track none"></span>') + '</div>' +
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
        var ket = a.nama + ': ' + rp(v) + ' (' + JENIS.map(function (j) { return j.judul + ' ' + rp(nilaiJenis(a, j.k)); }).join(', ') + '). Tekan untuk melihat rincian.';
        return '<button type="button" class="as-rk" data-as="rinci" data-id="' + esc(a.id) + '" aria-label="' + esc(ket) + '"' +
          tt(a.nama, JENIS.map(function (j) { return [j.judul, rp(nilaiJenis(a, j.k)), j.warna]; }).concat([['Bagian dari total', pct(v, all.nilai)]])) + '>' +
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
    function rowTot(label, T, cls) {
      return '<tr class="' + cls + '"><td class="n"></td><td class="nm"><b>' + esc(label) + '</b></td><td class="num hs">' + ang(T.barangUnit) + '</td><td class="num hs">' + (T.tanahLuas > 0 ? num(T.tanahLuas) + ' m²' : '–') + '</td><td class="num hs">' + ang(T.kendUnit) +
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
          var tot = nilaiAum(a);
          out.push('<tr><td class="n">' + n(a.urut) + '</td><td class="nm"><b>' + esc(a.nama) + '</b>' + (a.kampus ? '<span class="hint">Perguruan tinggi</span>' : '') +
            '<span class="as-sm">' + dataPill(a) + '<span>' + (n(a.catatan) > 0 ? 'Barang ' + num(a.barang_unit) + ' · Tanah ' + num(a.tanah_luas) + ' m² · Kendaraan ' + num(a.kendaraan_unit) : 'Aset belum dicatat') + '</span></span></td>' +
            '<td class="num hs">' + ang(a.barang_unit) + '</td><td class="num hs">' + (n(a.tanah_luas) > 0 ? num(a.tanah_luas) + ' m²' : '–') + (n(a.tanah_bidang) > 0 ? '<small class="hint">' + num(a.tanah_bidang) + ' bidang</small>' : '') + '</td><td class="num hs">' + ang(a.kendaraan_unit) +
            '</td><td class="num">' + (tot > 0 ? esc(rp(tot)) : '–') + '</td><td class="hs">' + dataPill(a) + '</td>' +
            '<td class="act-c"><button class="btn xs" type="button" data-as="rinci" data-id="' + esc(a.id) + '" aria-label="Lihat rincian aset ' + esc(a.nama) + '">Rincian</button></td></tr>');
        });
        if (idx[g].length > 1) out.push(rowTot('Subtotal ' + g, T, 'as-sub'));
      });
      out.push(rowTot(sel().length === list.length ? 'Total seluruh AUM' : 'Total yang ditampilkan', jumlah(rows), 'as-total'));
      return '<div class="tbl-wrap"><table class="tbl lst as-tbl" aria-label="Aset per AUM"><thead><tr><th class="n">No</th><th>AUM</th><th class="num hs">Barang (unit)</th><th class="num hs">Tanah</th><th class="num hs">Kendaraan (unit)</th><th class="num">Total nilai</th><th class="hs">Data</th><th></th></tr></thead><tbody>' + out.join('') + '</tbody></table></div>';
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
            [num(T.barangUnit) + ' unit', 'Barang · ' + rp(T.barangNilai), '#asetaum', false, 'grid'],
            [num(T.tanahLuas) + ' m²', 'Tanah · ' + num(T.tanahBidang) + ' bidang', '#asetaum', false, 'home'],
            [num(T.kendUnit) + ' unit', 'Kendaraan · ' + rp(T.kendNilai), '#asetaum', false, 'send']
          ]
        }) + komposisi(T) + perKelompok() + peringkat() + tabelKartu(T) + '</div>';
    }

    /* ---------- rincian satu AUM ---------- */
    function rincian(id) {
      var a = list.filter(function (x) { return x.id === id; })[0];
      if (!a) return;
      tipSembunyi();
      var md = K.modal('Aset · ' + a.nama, '<div id="asRin"><div class="empty">Memuat rincian…</div></div>', '<button class="btn" type="button" data-close>Tutup</button>', false);
      D.rpc('aset_aum_rincian', { p_unit: id }).then(function (r) {
        var box = md.$('#asRin');
        if (!box) return;
        var items = (r && Array.isArray(r.aset)) ? r.aset : [];
        function tabel(j) {
          var l = items.filter(function (x) { return x.jenis === j.k; });
          if (!l.length) return '';
          var tanah = j.k === 'tanah', sum = l.reduce(function (s, x) { return s + n(x.total); }, 0);
          var head = tanah
            ? '<th>Nama atau letak</th><th>Lokasi</th><th class="num">Luas (m²)</th><th class="num">Bidang</th><th class="num">Tahun beli</th><th class="num">Nilai</th>'
            : '<th>Nama</th><th class="num">Tahun beli</th><th class="num">Nilai per unit</th><th>Kondisi</th><th class="num">Jumlah</th><th class="num">Total nilai</th>';
          var body = l.map(function (x) {
            var nm = '<td><b>' + esc(x.nama) + '</b>' + (x.keterangan ? '<div class="hint">' + esc(x.keterangan) + '</div>' : '') + '</td>';
            return tanah
              ? '<tr>' + nm + '<td>' + esc(x.lokasi || '–') + '</td><td class="num">' + num(x.luas_m2) + '</td><td class="num">' + num(x.jumlah) + '</td><td class="num">' + (x.tahun_beli || '–') + '</td><td class="num">' + esc(rp(x.nilai)) + '</td></tr>'
              : '<tr>' + nm + '<td class="num">' + (x.tahun_beli || '–') + '</td><td class="num">' + esc(rp(x.nilai)) + '</td><td>' + esc(x.kondisi || '–') + '</td><td class="num">' + num(x.jumlah) + '</td><td class="num">' + esc(rp(x.total)) + '</td></tr>';
          }).join('');
          return '<div><h3 class="unit-g"><i class="sw" style="background:' + j.warna + '"></i>' + esc(j.judul) + ' <span class="hint">· ' + l.length + ' catatan · ' + esc(rp(sum)) + '</span></h3>' +
            '<div class="tbl-wrap"><table class="tbl lst as-det" aria-label="Daftar ' + esc(j.judul.toLowerCase()) + '"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div></div>';
        }
        box.innerHTML = '<div class="stack"><div class="keu-kpi n4">' +
          '<div><span>Total nilai</span><b>' + esc(rp(nilaiAum(a))) + '</b><small class="hint">' + num(a.catatan) + ' catatan</small></div>' +
          '<div><span>Barang</span><b>' + num(a.barang_unit) + ' unit</b><small class="hint">' + esc(rp(a.barang_nilai)) + '</small></div>' +
          '<div><span>Tanah</span><b>' + num(a.tanah_luas) + ' m²</b><small class="hint">' + num(a.tanah_bidang) + ' bidang · ' + esc(rp(a.tanah_nilai)) + '</small></div>' +
          '<div><span>Kendaraan</span><b>' + num(a.kendaraan_unit) + ' unit</b><small class="hint">' + esc(rp(a.kendaraan_nilai)) + '</small></div></div>' +
          (items.length ? JENIS.map(tabel).join('') : '<div class="empty">AUM ini belum mengisi data aset. Data diisi oleh AUM sendiri lewat menu Aset di panel AUM.</div>') + '</div>';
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
    function gulir() { if (!ada()) { lepas(); return; } tipSembunyi(); }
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
