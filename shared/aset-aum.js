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

    /* ---------- bagian-bagian halaman ---------- */
    function legend(withVal, T) {
      return '<div class="as-leg">' + JENIS.map(function (j) {
        var v = withVal ? (j.k === 'barang' ? T.barangNilai : j.k === 'tanah' ? T.tanahNilai : T.kendNilai) : 0;
        return '<div><span class="sw" style="background:' + j.warna + '"></span><span class="lb">' + esc(j.judul) + '</span>' +
          (withVal ? '<b>' + esc(rp(v)) + '</b><small>' + esc(pct(v, T.nilai)) + ' dari total</small>' : '') + '</div>';
      }).join('') + '</div>';
    }

    function komposisi(T) {
      var seg = JENIS.map(function (j) {
        var v = j.k === 'barang' ? T.barangNilai : j.k === 'tanah' ? T.tanahNilai : T.kendNilai;
        return v > 0 ? '<i style="flex:' + v + ' 1 0;background:' + j.warna + '"></i>' : '';
      }).join('');
      var kon = T.baik + T.rr + T.rb;
      function kc(label, v, warna) {
        return '<div><span><i class="as-dot" style="background:' + warna + '"></i>' + esc(label) + '</span><b>' + num(v) + '</b><small>' + esc(pct(v, kon)) + ' dari ' + num(kon) + ' unit</small></div>';
      }
      var ringkas = 'Komposisi nilai aset: ' + JENIS.map(function (j) {
        var v = j.k === 'barang' ? T.barangNilai : j.k === 'tanah' ? T.tanahNilai : T.kendNilai;
        return j.judul + ' ' + pct(v, T.nilai);
      }).join(', ');
      return '<div class="as-2">' +
        '<div class="card"><div class="card-h"><h2>Komposisi nilai aset</h2><span class="hint">Seluruh AUM</span></div><div class="card-b stack">' +
          (T.nilai > 0 ? '<div class="as-stack" role="img" aria-label="' + esc(ringkas) + '">' + seg + '</div>' + legend(true, T)
            : '<div class="as-stack kosong" role="img" aria-label="Belum ada nilai aset tercatat"></div><p class="hint" style="margin:0">Belum ada nilai aset tercatat. Angka muncul setelah AUM mengisi menu Aset di panelnya.</p>') +
        '</div></div>' +
        '<div class="card"><div class="card-h"><h2>Kondisi barang dan kendaraan</h2><span class="hint">Dalam unit</span></div><div class="card-b">' +
          '<div class="keu-kpi n3 as-kon">' + kc('Baik', T.baik, 'var(--green)') + kc('Rusak ringan', T.rr, 'var(--gold)') + kc('Rusak berat', T.rb, 'var(--red)') + '</div>' +
        '</div></div></div>';
    }

    function perKelompok() {
      var urut = [], idx = {};
      list.forEach(function (a) {
        var g = a.kelompok || 'Lainnya';
        if (!idx.hasOwnProperty(g)) { idx[g] = []; urut.push(g); }
        idx[g].push(a);
      });
      var all = jumlah(list), tiles = urut.map(function (g) {
        var T = jumlah(idx[g]);
        return '<div class="as-k"><span class="eb">' + esc(g) + '</span><b>' + esc(rp(T.nilai)) + '</b>' +
          '<div class="as-meter" aria-hidden="true"><i style="width:' + (all.nilai > 0 ? Math.max(T.nilai > 0 ? 2 : 0, T.nilai / all.nilai * 100) : 0) + '%"></i></div>' +
          '<small>' + T.aum + ' AUM · ' + T.terdata + ' sudah mengisi · ' + esc(pct(T.nilai, all.nilai)) + ' dari total</small></div>';
      }).join('');
      return '<div class="card"><div class="card-h"><h2>Per kelompok AUM</h2><span class="hint">' + urut.length + ' kelompok</span></div><div class="card-b"><div class="as-kel">' + tiles + '</div></div></div>';
    }

    function peringkat() {
      var rows = list.filter(function (a) { return nilaiAum(a) > 0; }).sort(function (a, b) { return nilaiAum(b) - nilaiAum(a) || n(a.urut) - n(b.urut); });
      var tampil = rows.slice(0, TOP), mx = tampil.length ? nilaiAum(tampil[0]) : 0;
      var body = tampil.length ? '<div class="as-rank">' + tampil.map(function (a, i) {
        var v = nilaiAum(a);
        var segs = JENIS.map(function (j) { var x = nilaiJenis(a, j.k); return x > 0 ? '<i style="flex:' + x + ' 1 0;background:' + j.warna + '"></i>' : ''; }).join('');
        var ket = a.nama + ': ' + rp(v) + ' (' + JENIS.map(function (j) { return j.judul + ' ' + rp(nilaiJenis(a, j.k)); }).join(', ') + '). Tekan untuk melihat rincian.';
        return '<button type="button" class="as-rk" data-as="rinci" data-id="' + esc(a.id) + '" title="' + esc(ket) + '" aria-label="' + esc(ket) + '">' +
          '<span class="rn">' + (i + 1) + '</span><span class="nm">' + esc(a.nama) + '</span>' +
          '<span class="tr"><span class="as-track" style="width:' + Math.max(1.5, v / mx * 100) + '%">' + segs + '</span></span>' +
          '<span class="v">' + esc(K.singkat(v)) + '</span></button>';
      }).join('') + '</div>' + (rows.length > TOP ? '<p class="hint" style="margin:10px 0 0">' + TOP + ' AUM dengan nilai tertinggi dari ' + rows.length + ' AUM yang sudah mengisi. Daftar lengkap ada di tabel di bawah.</p>' : '')
        : '<div class="empty">Belum ada AUM yang mengisi data aset.</div>';
      return '<div class="card"><div class="card-h"><h2>Nilai aset tertinggi</h2>' + legend(false) + '</div><div class="card-b">' + body + '</div></div>';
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
          teks: 'Dihitung dari menu Aset tiap AUM: barang, tanah, dan kendaraan. Halaman ini hanya untuk dilihat; data diubah oleh AUM masing-masing.',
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

    muat();
  }

  PCM.asetAum = { view: view, boleh: boleh };
})();
