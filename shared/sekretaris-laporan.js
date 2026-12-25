/* Laporan Sekretaris: Excel daftar surat masuk dan surat keluar, lembar disposisi surat masuk, dan cetak notulensi rapat.
   Lembar disposisi dan notulensi memakai kertas A4 ber-kop yang sama dengan surat (PCM.kertas): kop dan footer diambil dari kertas itu,
   dan cetaknya lewat jalur yang sama (tombol Cetak, salinan ke #printHost, aturan cetak di shared/app.css).
   Pustaka Excel (SheetJS) dimuat dari cdnjs hanya saat tombol Unduh Excel ditekan, seperti di panel Bendahara. */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.sek = PCM.sek || {};
  var L = PCM.sek.laporan = {};
  var K = PCM.kit, esc = PCM.ui.esc, ic = PCM.ui.ic;

  /* ---------- Excel ---------- */
  var XLSX_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', xlsxP = null;
  function muatXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!xlsxP) xlsxP = new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = XLSX_SRC;
      sc.onload = function () { res(window.XLSX); };
      sc.onerror = function () { xlsxP = null; rej(new Error('Modul Excel gagal dimuat. Periksa internet.')); };
      document.head.appendChild(sc);
    });
    return xlsxP;
  }

  /* ---------- PDF ---------- */
  var PDF_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', pdfP = null;
  function muatPdf() {
    if (window.jspdf) return Promise.resolve(window.jspdf);
    if (!pdfP) pdfP = new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = PDF_SRC;
      sc.onload = function () { res(window.jspdf); };
      sc.onerror = function () { pdfP = null; rej(new Error('Pembuat PDF gagal dimuat. Periksa internet.')); };
      document.head.appendChild(sc);
    });
    return pdfP;
  }
  /* font bawaan PDF hanya memuat huruf Latin: simbol lain dibuang atau diganti yang setara */
  function pdfTeks(v) { return String(v == null ? '' : v).replace(/²/g, '2').replace(/×/g, 'x').replace(/−/g, '-').replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, ''); }

  /* kop surat PDF: logo dan tulisan Arab digambar lewat kanvas (font bawaan PDF tidak punya huruf Arab); gambar yang gagal dimuat dilewati dan kop tetap tercetak */
  var KOP_BIRU = [43, 57, 142], KOP_ARAB = 'الرئاسة الفرعية للجمعية المحمدية';
  function muatGambar(src) {
    return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; });
  }
  function kopGambar() {
    var hasil = { logo: null, arab: null };
    return muatGambar(PCM.ui.root + 'kop-logo.webp').then(function (im) {
      try {
        if (im && im.naturalWidth) {
          var k = Math.min(1, 420 / im.naturalHeight), c = document.createElement('canvas');
          c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          hasil.logo = { url: c.toDataURL('image/png'), w: c.width, h: c.height };
        }
      } catch (e) { hasil.logo = null; }
      try {
        var fnt = '600 72px "Noto Naskh Arabic","Amiri","Traditional Arabic","Geeza Pro",serif', c2 = document.createElement('canvas'), g = c2.getContext('2d');
        g.font = fnt; g.direction = 'rtl';
        var w = Math.ceil(g.measureText(KOP_ARAB).width) + 16;
        if (w > 16) {
          c2.width = w; c2.height = 130;
          g = c2.getContext('2d'); g.font = fnt; g.direction = 'rtl'; g.textAlign = 'right'; g.fillStyle = '#2B398E';
          g.fillText(KOP_ARAB, w - 8, 90);
          hasil.arab = { url: c2.toDataURL('image/png'), w: c2.width, h: c2.height };
        }
      } catch (e) { hasil.arab = null; }
      return hasil;
    });
  }

  /* semua baris sebuah tabel surat, per 1000 baris (batas satu permintaan), urut tetap menurut id supaya halaman tidak bergeser */
  function semua(tabel, cols) {
    var hasil = [];
    function halaman(n) {
      return PCM.data.select(tabel, 'select=' + encodeURIComponent(cols) + '&order=id.asc&limit=1000&offset=' + n).then(function (r) {
        hasil = hasil.concat(r || []);
        return (r || []).length === 1000 && n < 50000 ? halaman(n + 1000) : hasil;
      });
    }
    return halaman(0);
  }

  var JENIS = {
    masuk: {
      judul: 'Surat masuk', berkas: 'Surat-Masuk', tabel: 'surat_masuk', tanggal: 't',
      cols: 'id,agenda:data->>agenda,no:data->>no,tglSurat:data->>tglSurat,t:data->>t,asal:data->>ent,kat:data->>kat,kepada:data->>kepada,perihal:data->>perihal,lamp:data->>lamp,status:data->>status,arah:data->>arah,tuj:data->tujuan,dana:data->>danaDiajukan',
      kepala: [['Agenda', 8], ['Diterima', 12], ['Nomor surat', 24], ['Tanggal surat', 12], ['Pengirim', 30], ['Kelompok', 14], ['Ditujukan kepada', 24], ['Perihal', 44], ['Lampiran', 9], ['Tujuan penanganan', 34], ['Status', 22], ['Diteruskan ke Bendahara', 14]],
      kolStatus: 10, kolKel: 5
    },
    keluar: {
      judul: 'Surat keluar', berkas: 'Surat-Keluar', tabel: 'surat_keluar', tanggal: 'tglSurat',
      cols: 'id,no:data->>no,tglSurat:data->>tglSurat,t:data->>t,tujuan:data->>ent,kat:data->>kat,perihal:data->>perihal,tpl:data->>tpl,pembuat:data->>pembuat,status:data->>status,mendesak:data->>mendesak,metode:data->>metode,ekspedisi:data->>ekspedisi,penerima:data->>penerima',
      kepala: [['Nomor surat', 24], ['Tanggal surat', 12], ['Tujuan', 30], ['Kelompok', 14], ['Perihal', 44], ['Jenis surat', 18], ['Dibuat oleh', 24], ['Sifat', 10], ['Status', 26], ['Cara kirim', 14], ['Keterangan pengiriman', 26], ['Penerima (bukti terima)', 24]],
      kolStatus: 8, kolKel: 3
    }
  };

  function waktuSurat(r, jenis) {
    var n = Number(r[JENIS[jenis].tanggal]) || Number(r.t) || 0;
    return n;
  }
  /* nomor seri tanggal Excel (hari sejak 30 Des 1899) dari tanggal kalender setempat, supaya sel berformat tanggal tanpa bergantung versi pustaka */
  function serial(t) {
    var d = new Date(Number(t));
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) + 25569;
  }
  function namaTujuan(r) {
    var tj = Array.isArray(r.tuj) ? r.tuj : [];
    if (tj.length) return tj.map(function (u) { return (u.n || '-') + (u.done ? ' (sudah diterima)' : ' (belum diterima)'); }).join('; ');
    return r.arah === 'unit' ? '' : 'PCM / cabang · ditangani Sekretaris';
  }

  function buatBuku(X, jenis, rows, label) {
    var J = JENIS[jenis], U = X.utils, L2 = PCM.sek.label || {}, ST = (jenis === 'masuk' ? L2.masuk : L2.keluar) || {};
    function A(c, r) { return U.encode_cell({ c: c, r: r }); }
    function put(ws, c, r, v, f, z) {
      var cell = ws[A(c, r)] = typeof v === 'number' ? { t: 'n', v: v } : { t: 's', v: String(v == null ? '' : v) };
      if (f) cell.f = f;
      if (z) cell.z = z;
      return cell;
    }
    function tgl(ws, c, r, t) {
      if (!Number(t)) { put(ws, c, r, ''); return; }
      ws[A(c, r)] = { t: 'n', v: serial(t), z: 'dd/mm/yyyy' };
    }
    function selesai(ws, c, r, lebar) {
      ws['!ref'] = U.encode_range({ s: { c: 0, r: 0 }, e: { c: c, r: r } });
      ws['!cols'] = lebar.map(function (w) { return { wch: w }; });
      return ws;
    }
    var D = {};
    J.kepala.forEach(function (k, c) { put(D, c, 0, k[0]); });
    rows.forEach(function (r, i) {
      var y = i + 1, st = ST[r.status] || r.status || '';
      if (jenis === 'masuk') {
        put(D, 0, y, r.agenda || '');
        tgl(D, 1, y, r.t); put(D, 2, y, r.no || ''); tgl(D, 3, y, r.tglSurat);
        put(D, 4, y, r.asal || ''); put(D, 5, y, r.kat || ''); put(D, 6, y, r.kepada || ''); put(D, 7, y, r.perihal || '');
        put(D, 8, y, Number(r.lamp) || 0); put(D, 9, y, namaTujuan(r)); put(D, 10, y, st); put(D, 11, y, r.dana === 'true' ? 'Ya' : '');
      } else {
        put(D, 0, y, r.no || '(belum bernomor)'); tgl(D, 1, y, r.tglSurat || r.t);
        put(D, 2, y, r.tujuan || ''); put(D, 3, y, r.kat || ''); put(D, 4, y, r.perihal || ''); put(D, 5, y, r.tpl || '');
        put(D, 6, y, r.pembuat || ''); put(D, 7, y, r.mendesak === 'true' ? 'Mendesak' : 'Biasa'); put(D, 8, y, st);
        put(D, 9, y, r.metode || ''); put(D, 10, y, r.ekspedisi || ''); put(D, 11, y, r.penerima || '');
      }
    });
    selesai(D, J.kepala.length - 1, rows.length, J.kepala.map(function (k) { return k[1]; }));
    D['!autofilter'] = { ref: 'A1:' + A(J.kepala.length - 1, rows.length) };

    /* ringkasan: hitungan per status dan per kelompok, ditulis sebagai rumus COUNTIF ke lembar data supaya ikut berubah bila lembar diedit */
    var R = {}, sheet = "'" + J.judul + "'", akhir = rows.length + 1, r0 = 0;
    function kolHuruf(c) { return A(c, 0).replace(/\d+/g, ''); }
    put(R, 0, r0++, 'Ringkasan ' + J.judul.toLowerCase() + ' PCM Gombong');
    put(R, 0, r0++, 'Periode: ' + label);
    r0++;
    function blok(judul, nilai, kolData) {
      put(R, 0, r0, judul); put(R, 1, r0, 'Jumlah'); r0++;
      var awal = r0;
      nilai.forEach(function (v) {
        var n = rows.filter(function (r) { return kolData === J.kolStatus ? ((ST[r.status] || r.status || '') === v) : ((r.kat || '') === v); }).length;
        put(R, 0, r0, v);
        put(R, 1, r0, n, 'COUNTIF(' + sheet + '!' + kolHuruf(kolData) + '2:' + kolHuruf(kolData) + akhir + ',A' + (r0 + 1) + ')');
        r0++;
      });
      put(R, 0, r0, 'Jumlah'); put(R, 1, r0, rows.length, 'SUM(B' + (awal + 1) + ':B' + r0 + ')');
      r0 += 2;
    }
    var statusList = Object.keys(ST).map(function (k) { return ST[k]; }).filter(function (v) { return jenis === 'masuk' || v !== ST.draft; });
    blok('Status', statusList, J.kolStatus);
    blok('Kelompok', ['Persyarikatan', 'PRM', 'AUM', 'Ortom', 'Majelis', 'Pemerintah', 'Umum'], J.kolKel);
    selesai(R, 1, r0 - 1, [34, 12]);

    var wb = U.book_new();
    U.book_append_sheet(wb, R, 'Ringkasan');
    U.book_append_sheet(wb, D, J.judul);
    return wb;
  }

  /* dialog pilih periode lalu unduh. daftar = surat yang sudah dimuat panel (hanya untuk mengetahui tahun yang tersedia) */
  L.excel = function (jenis, daftar) {
    var J = JENIS[jenis], BLN = K.BULAN, now = new Date();
    var tahun = {};
    (daftar || []).forEach(function (r) { var n = waktuSurat(r, jenis); if (n) tahun[new Date(n).getFullYear()] = 1; });
    tahun[now.getFullYear()] = 1;
    var ty = Object.keys(tahun).map(Number).sort(function (a, b) { return b - a; });
    var F = K.F;
    return K.form('Unduh Excel · ' + J.judul,
      '<div class="fgrid">' +
        F('Tahun', K.sel('xlTahun', [['semua', 'Semua tahun']].concat(ty.map(function (y) { return [String(y), String(y)]; })), String(now.getFullYear())), { f: 'xlTahun' }) +
        F('Bulan', K.sel('xlBulan', [['semua', 'Semua bulan']].concat(BLN.map(function (b, i) { return [String(i), b]; })), 'semua'), { f: 'xlBulan' }) +
      '</div><p class="hint" style="margin:10px 0 0">Berkas Excel berisi satu lembar daftar ' + esc(J.judul.toLowerCase()) + ' (semua status dan kelompok, bisa disaring di Excel) dan satu lembar Ringkasan. ' +
      (jenis === 'masuk' ? 'Dipakai sebagai buku agenda surat masuk.' : 'Surat yang masih draft tidak ikut.') + '</p>',
      'Unduh Excel', function (m) {
        var y = m.$('#xlTahun').value, b = m.$('#xlBulan').value;
        if (y === 'semua' && b !== 'semua') throw new Error('Pilih tahunnya untuk memilih bulan.');
        return muatXlsx().then(function (X) {
          return semua(J.tabel, J.cols).then(function (rows) {
            rows = rows.filter(function (r) {
              if (jenis === 'keluar' && r.status === 'draft') return false;
              var n = waktuSurat(r, jenis), d = new Date(n);
              if (y !== 'semua' && (!n || String(d.getFullYear()) !== y)) return false;
              if (b !== 'semua' && String(d.getMonth()) !== b) return false;
              return true;
            });
            rows.sort(function (p, q) {
              var a = waktuSurat(p, jenis) - waktuSurat(q, jenis);
              return a || (Number(p.agenda) || 0) - (Number(q.agenda) || 0);
            });
            if (!rows.length) throw new Error('Tidak ada ' + J.judul.toLowerCase() + ' pada periode itu.');
            var label = (b === 'semua' ? '' : BLN[Number(b)] + ' ') + (y === 'semua' ? 'semua tahun' : y);
            var nama = J.berkas + '-PCM-Gombong-' + (y === 'semua' ? 'Semua' : y + (b === 'semua' ? '' : '-' + String(Number(b) + 1).padStart(2, '0'))) + '.xlsx';
            X.writeFile(buatBuku(X, jenis, rows, label), nama);
            K.toast('Excel ' + J.judul.toLowerCase() + ' ' + label + ' diunduh (' + rows.length + ' surat).');
          });
        });
      });
  };

  /* Excel inventaris kantor dan aset PCM: dua lembar, kolom total berupa rumus supaya ikut berubah bila angka diedit */
  L.excelAset = function (inv, aset) {
    var H = PCM.sek.asetHitung;
    return muatXlsx().then(function (X) {
      var U = X.utils;
      function A(c, r) { return U.encode_cell({ c: c, r: r }); }
      function put(ws, c, r, v, f, z) {
        var cell = ws[A(c, r)] = typeof v === 'number' ? { t: 'n', v: v } : { t: 's', v: String(v == null ? '' : v) };
        if (f) cell.f = f;
        if (z) cell.z = z;
      }
      function selesai(ws, c, r, lebar) {
        ws['!ref'] = U.encode_range({ s: { c: 0, r: 0 }, e: { c: c, r: r } });
        ws['!cols'] = lebar.map(function (w) { return { wch: w }; });
        return ws;
      }
      var angka = function (v) { return Number(v) || 0; };
      var I = {}, r;
      ['No', 'Nama barang', 'Jumlah', 'Satuan', 'Kondisi', 'Tahun beli', 'Pengadaan', 'Nilai satuan (Rp)', 'Total nilai (Rp)', 'Lokasi', 'Keterangan'].forEach(function (h, c) { put(I, c, 0, h); });
      inv.forEach(function (x, i) {
        r = i + 1;
        put(I, 0, r, i + 1); put(I, 1, r, x.nama); put(I, 2, r, angka(x.jumlah)); put(I, 3, r, x.satuan); put(I, 4, r, x.kondisi); put(I, 5, r, String(x.tahun || ''));
        put(I, 6, r, x.pengadaan); put(I, 7, r, angka(x.nilai)); put(I, 8, r, H.nilaiInv(x), 'C' + (r + 1) + '*H' + (r + 1)); put(I, 9, r, x.lokasi); put(I, 10, r, x.ket);
      });
      var ti = inv.length + 1;
      put(I, 1, ti, 'TOTAL'); put(I, 8, ti, inv.reduce(function (a, x) { return a + H.nilaiInv(x); }, 0), inv.length ? 'SUM(I2:I' + ti + ')' : null);
      selesai(I, 10, ti, [5, 30, 9, 9, 13, 10, 12, 16, 17, 18, 30]);
      var T = {};
      ['No', 'Jenis', 'Nama aset', 'Status', 'Lokasi', 'No. sertifikat / BPKB', 'Tahun', 'Luas tanah (m2)', 'Nilai per m2 (Rp)', 'Nilai tanah (Rp)', 'Luas bangunan (m2)', 'Nilai bangunan (Rp)', 'Merk / No. polisi', 'Nilai lain (Rp)', 'Total nilai (Rp)', 'Keterangan'].forEach(function (h, c) { put(T, c, 0, h); });
      aset.forEach(function (a, i) {
        r = i + 1;
        var R1 = r + 1, tanah = a.jenis === 'Tanah' || a.jenis === 'Tanah & bangunan', bang = a.jenis === 'Bangunan' || a.jenis === 'Tanah & bangunan', lain = a.jenis === 'Kendaraan' || a.jenis === 'Lainnya';
        put(T, 0, r, i + 1); put(T, 1, r, a.jenis); put(T, 2, r, a.nama); put(T, 3, r, a.status); put(T, 4, r, a.lokasi); put(T, 5, r, a.sertifikat); put(T, 6, r, String(a.tahun || ''));
        put(T, 7, r, tanah ? angka(a.luasTanah) : 0); put(T, 8, r, tanah ? angka(a.nilaiM2) : 0); put(T, 9, r, H.nilaiTanah(a), 'H' + R1 + '*I' + R1);
        put(T, 10, r, bang ? angka(a.luasBangunan) : 0); put(T, 11, r, bang ? angka(a.nilaiBangunan) : 0);
        put(T, 12, r, [a.merk, a.nopol].filter(Boolean).join(' · ')); put(T, 13, r, lain ? angka(a.nilai) : 0);
        put(T, 14, r, H.nilaiAset(a), 'J' + R1 + '+L' + R1 + '+N' + R1); put(T, 15, r, a.ket);
      });
      var ta = aset.length + 1;
      put(T, 2, ta, 'TOTAL'); put(T, 14, ta, aset.reduce(function (s, a) { return s + H.nilaiAset(a); }, 0), aset.length ? 'SUM(O2:O' + ta + ')' : null);
      selesai(T, 15, ta, [5, 17, 32, 11, 24, 18, 8, 13, 15, 16, 13, 16, 22, 15, 17, 30]);
      var wb = U.book_new();
      U.book_append_sheet(wb, I, 'Inventaris');
      U.book_append_sheet(wb, T, 'Aset PCM');
      X.writeFile(wb, 'Inventaris-Aset-PCM-Gombong-' + K.iso() + '.xlsx');
      K.toast('Excel inventaris dan aset diunduh (' + inv.length + ' barang, ' + aset.length + ' aset).');
    });
  };

  /* PDF inventaris kantor dan aset PCM siap cetak: kop, dua daftar bernilai, total, dan kolom tanda tangan (oleh = jabatan yang menyerahkan: Sekretaris atau Bendahara) */
  L.pdfAset = function (inv, aset, oleh) {
    var H = PCM.sek.asetHitung;
    return Promise.all([muatPdf(), kopGambar()]).then(function (hs) {
      var lib = hs[0], gb = hs[1];
      var doc = new lib.jsPDF({ unit: 'mm', format: 'a4' }), y = 0, BAWAH = 276, T = pdfTeks, B = KOP_BIRU;
      var angka = function (v) { return Number(v) || 0; };
      var N = function (v) { return T(K.num(Math.round(angka(v)))); };
      var KI = [['No', 15], ['Nama barang', 22], ['Jumlah', 98, 'right'], ['Kondisi', 101], ['Tahun', 125], ['Harga (Rp)', 164, 'right'], ['Total (Rp)', 195, 'right']];
      var KA = [['No', 15], ['Jenis', 22], ['Nama aset dan rincian', 52], ['Nilai total (Rp)', 195, 'right']];
      function kop() {
        var x0 = 15, lg = gb.logo;
        if (lg) { var lh = 24, lw = lh * lg.w / lg.h; doc.addImage(lg.url, 'PNG', 15, 9, lw, lh); x0 = 15 + lw + 4; }
        doc.setTextColor(B[0], B[1], B[2]); doc.setDrawColor(B[0], B[1], B[2]);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
        ['PIMPINAN CABANG', 'MUHAMMADIYAH', 'GOMBONG'].forEach(function (t, i) { doc.text(t, x0, 16.5 + i * 6.2); });
        doc.setLineWidth(0.5); doc.line(100, 11, 100, 31);
        if (gb.arab) { var ah = 8; doc.addImage(gb.arab.url, 'PNG', 104, 11, ah * gb.arab.w / gb.arab.h, ah); }
        doc.setFontSize(11); doc.text('THE BRANCH BOARD', 104, 25); doc.text('OF MUHAMMADIYAH GOMBONG', 104, 30.2);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
        doc.text('Jl. Mawar No. 04 Dk. Keputihan RT 01 RW 01, Gombong, Kebumen, Jawa Tengah 54411', 105, 38.5, { align: 'center' });
        doc.text('Call Center 0287 4760 413 | +62 822 4235 2088 | sekrepcmgb@gmail.com | www.pcmgombong.or.id', 105, 42.3, { align: 'center' });
        doc.setLineWidth(0.9); doc.line(15, 46, 195, 46); doc.setLineWidth(0.25); doc.line(15, 47.4, 195, 47.4);
        doc.setTextColor(0, 0, 0); doc.setDrawColor(0, 0, 0);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('DAFTAR INVENTARIS DAN ASET KANTOR', 105, 56, { align: 'center' });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text('Per ' + T(K.tglPanjang(Date.now())), 105, 62, { align: 'center' });
        y = 70;
      }
      function kepala(kol) {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
        kol.forEach(function (c) { doc.text(T(c[0]), c[1], y, c[2] ? { align: c[2] } : undefined); });
        doc.setLineWidth(0.3); doc.line(15, y + 2, 195, y + 2); doc.setFont('helvetica', 'normal'); y += 7;
      }
      function pastikan(h, kol) {
        if (y + h <= BAWAH) return;
        doc.addPage(); y = 20;
        if (kol) kepala(kol);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
      }
      function judul(t, kol) {
        pastikan(26); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(T(t), 15, y); y += 6; kepala(kol); doc.setFontSize(9);
      }
      kop();
      /* ---- inventaris kantor ---- */
      judul('A. Inventaris kantor', KI);
      if (!inv.length) { doc.text('Belum ada inventaris.', 22, y); y += 7; }
      inv.forEach(function (x, i) {
        var nm = doc.splitTextToSize(T(x.nama || '-'), 58);
        var ket = T([x.pengadaan, x.lokasi].filter(Boolean).join(' - ')), kl = ket ? doc.splitTextToSize(ket, 58) : [];
        var h = nm.length * 4 + kl.length * 3.4 + 2;
        pastikan(h, KI);
        doc.text(String(i + 1), 15, y); doc.text(nm, 22, y);
        doc.text(T(K.num(angka(x.jumlah)) + ' ' + (x.satuan || 'unit')), 98, y, { align: 'right' });
        doc.text(T(x.kondisi || '-'), 101, y); doc.text(T(x.tahun || '-'), 125, y);
        doc.text(N(x.nilai), 164, y, { align: 'right' }); doc.text(N(H.nilaiInv(x)), 195, y, { align: 'right' });
        if (kl.length) { doc.setFontSize(8); doc.text(kl, 22, y + nm.length * 4 - 0.4); doc.setFontSize(9); }
        y += h;
      });
      var cnt = function (c) { return inv.filter(function (x) { return x.kondisi === c; }).reduce(function (a, x) { return a + angka(x.jumlah); }, 0); };
      var totInv = inv.reduce(function (a, x) { return a + H.nilaiInv(x); }, 0);
      pastikan(14);
      doc.setLineWidth(0.3); doc.line(15, y, 195, y); y += 5;
      doc.setFont('helvetica', 'bold'); doc.text('Total nilai inventaris', 22, y); doc.text(N(totInv), 195, y, { align: 'right' }); y += 5;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
      doc.text(T(K.num(inv.length) + ' jenis barang, ' + K.num(cnt('Baik')) + ' unit kondisi baik, ' + K.num(cnt('Rusak ringan') + cnt('Rusak berat')) + ' unit rusak.'), 22, y); doc.setFontSize(9); y += 10;
      /* ---- aset PCM ---- */
      judul('B. Aset PCM Gombong (tanah, bangunan, kendaraan)', KA);
      if (!aset.length) { doc.text('Belum ada aset PCM.', 22, y); y += 7; }
      aset.forEach(function (a, i) {
        var tanah = a.jenis === 'Tanah' || a.jenis === 'Tanah & bangunan', bang = a.jenis === 'Bangunan' || a.jenis === 'Tanah & bangunan', lain = a.jenis === 'Kendaraan' || a.jenis === 'Lainnya';
        var jn = doc.splitTextToSize(T(a.jenis || '-'), 27), nm = doc.splitTextToSize(T(a.nama || '-'), 100);
        var info = T([a.status, a.lokasi, a.sertifikat ? 'Sertifikat ' + a.sertifikat : '', a.tahun ? 'Tahun ' + a.tahun : '', lain ? a.merk : '', a.nopol].filter(Boolean).join(' - '));
        var rinci = [];
        if (tanah) rinci.push('Tanah ' + K.num(angka(a.luasTanah)) + ' m2 x Rp ' + K.num(angka(a.nilaiM2)) + ' = Rp ' + K.num(H.nilaiTanah(a)));
        if (bang) rinci.push('Bangunan ' + (angka(a.luasBangunan) ? K.num(angka(a.luasBangunan)) + ' m2, ' : '') + 'Rp ' + K.num(angka(a.nilaiBangunan)));
        var tambahan = [info].concat(rinci).filter(Boolean).reduce(function (m, t) { return m.concat(doc.splitTextToSize(T(t), 100)); }, []);
        var h = Math.max(jn.length * 4, nm.length * 4 + tambahan.length * 3.4) + 2;
        pastikan(h, KA);
        doc.text(String(i + 1), 15, y); doc.text(jn, 22, y); doc.text(nm, 52, y); doc.text(N(H.nilaiAset(a)), 195, y, { align: 'right' });
        if (tambahan.length) { doc.setFontSize(8); doc.text(tambahan, 52, y + nm.length * 4 - 0.4); doc.setFontSize(9); }
        y += h;
      });
      var totAset = aset.reduce(function (a, x) { return a + H.nilaiAset(x); }, 0);
      pastikan(14);
      doc.setLineWidth(0.3); doc.line(15, y, 195, y); y += 5;
      doc.setFont('helvetica', 'bold'); doc.text('Total nilai aset', 52, y); doc.text(N(totAset), 195, y, { align: 'right' }); y += 5;
      doc.text('Total inventaris dan aset', 52, y); doc.text(N(totInv + totAset), 195, y, { align: 'right' }); y += 10;
      doc.setFont('helvetica', 'normal');
      /* ---- tanda tangan ---- */
      pastikan(32); doc.setFontSize(10);
      doc.text('Gombong, ' + T(K.tglPanjang(Date.now())), 195, y, { align: 'right' }); y += 6;
      doc.text(T(oleh || 'Sekretaris'), 50, y, { align: 'center' }); doc.text('Ketua', 160, y, { align: 'center' }); y += 24;
      doc.text('(................................)', 50, y, { align: 'center' }); doc.text('(................................)', 160, y, { align: 'center' });
      var hal = doc.getNumberOfPages();
      for (var i = 1; i <= hal; i++) {
        doc.setPage(i);
        doc.setDrawColor(B[0], B[1], B[2]); doc.setTextColor(B[0], B[1], B[2]); doc.setLineWidth(0.3); doc.line(15, 282, 195, 282);
        doc.setFontSize(6.5); doc.text('Jl. Mawar No. 04 Dk. Keputihan RT 01 RW 01, Gombong, Kebumen 54411 | 0287 4760 413 | sekrepcmgb@gmail.com | www.pcmgombong.or.id', 105, 286, { align: 'center' });
        doc.setDrawColor(0, 0, 0); doc.setTextColor(0, 0, 0); doc.setFontSize(8);
        doc.text('Inventaris dan aset PCM Gombong', 15, 292); doc.text('Halaman ' + i + ' dari ' + hal, 195, 292, { align: 'right' });
      }
      doc.save('Inventaris-Aset-PCM-Gombong-' + K.iso() + '.pdf');
      K.toast('PDF inventaris dan aset diunduh (' + inv.length + ' barang, ' + aset.length + ' aset).');
    });
  };

  /* ---------- kertas ber-kop untuk lembar disposisi dan notulensi ---------- */
  function kertas(isi) {
    var tmp = document.createElement('div');
    tmp.innerHTML = PCM.kertas.html({ tpl: 'Bebas', isi: '', ts: Date.now() });
    var kop = tmp.querySelector('.kop'), foot = tmp.querySelector('.lft');
    return '<div class="kw"><div class="paper">' + (kop ? kop.outerHTML : '') + '<div class="lpad dsp">' + isi + '</div>' + (foot ? foot.outerHTML : '') + '</div></div>';
  }
  function jendela(judul, isi) {
    var m = K.modal(judul, '<div class="stack">' + kertas(isi) + '</div>',
      '<button class="btn" type="button" data-close>Tutup</button><button class="btn lime" type="button" data-cetak>' + ic('print', 'i-s') + 'Cetak / Simpan PDF</button>', false);
    m.$('[data-cetak]').addEventListener('click', function () { window.print(); });
    return m;
  }
  function kotak(t) { return '<div class="dsp-c"><i></i><span>' + esc(t) + '</span></div>'; }
  function tglPanjang(t) { return Number(t) ? K.tglPanjang(Number(t)) : '-'; }

  /* ---------- lembar disposisi surat masuk ---------- */
  L.disposisi = function (x) {
    var P = PCM.master.PEJABAT, tj = Array.isArray(x.tuj) ? x.tuj : [];
    var tujuan = tj.length ? tj.map(function (u) { return u.n; }).join(', ') : (x.arah === 'pcm' || x.status === 'di_sekretaris' ? 'PCM / cabang · ditangani Sekretaris' : '');
    function baris(l, v) { return '<tr><td class="l">' + esc(l) + '</td><td colspan="3">' + (v ? esc(v) : '&nbsp;') + '</td></tr>'; }
    function baris2(l1, v1, l2, v2) { return '<tr><td class="l">' + esc(l1) + '</td><td>' + (v1 ? esc(v1) : '&nbsp;') + '</td><td class="l">' + esc(l2) + '</td><td>' + (v2 ? esc(v2) : '-') + '</td></tr>'; }
    var kepada = ['Ketua', 'Wakil Ketua', 'Sekretaris', 'Wakil Sekretaris', 'Bendahara', 'Wakil Bendahara', 'Majelis / Lembaga', 'ORTOM', 'PRM', 'AUM'];
    var instruksi = ['Untuk diketahui', 'Tindak lanjuti', 'Hadiri / wakili', 'Jawab / balas', 'Koordinasikan', 'Siapkan bahan', 'Teruskan permohonan dana ke Bendahara', 'Arsipkan'];
    var isi = '<div class="dsp-j">LEMBAR DISPOSISI</div>' +
      '<table class="dsp-t">' +
        baris2('Nomor agenda', x.agenda, 'Tanggal diterima', tglPanjang(x.t)) + baris2('Nomor surat', x.no, 'Tanggal surat', tglPanjang(x.tglSurat)) +
        baris2('Asal surat', x.asal ? x.asal + (x.kat ? ' (' + x.kat + ')' : '') : '', 'Lampiran', Number(x.lamp) ? x.lamp + ' lembar' : '-') + baris('Perihal', x.perihal) +
        (x.ring ? baris('Ringkasan', x.ring) : '') +
        (tujuan ? baris('Tujuan di sistem', tujuan) : '') +
        '<tr><td class="l">Sifat</td><td colspan="3"><div class="dsp-sf">' + ['Biasa', 'Penting', 'Segera', 'Rahasia'].map(kotak).join('') + '</div></td></tr>' +
      '</table>' +
      '<div class="dsp-2"><div><div class="dsp-h">Diteruskan kepada</div><div class="dsp-kp">' + kepada.map(kotak).join('') + '</div></div>' +
        '<div><div class="dsp-h">Instruksi</div>' + instruksi.map(kotak).join('') + '</div></div>' +
      '<div class="dsp-cat"><div class="dsp-h">Catatan / arahan</div></div>' +
      '<div class="dsp-ft"><div class="dsp-bt">Batas waktu tindak lanjut:<br>………………………………</div>' +
      '<div class="dsp-ttd"><div>Gombong, ………………………… 20……</div><div>' + esc(P.ketua[0]) + ' PCM Gombong</div><div class="dsp-sp"></div><b>' + esc(P.ketua[1]) + '</b><div>NBM. ' + esc(P.ketua[2]) + '</div></div></div>';
    return jendela('Lembar disposisi', isi);
  };

  /* ---------- notulensi rapat ---------- */
  L.notulensi = function (r, rapat) {
    var P = PCM.master.PEJABAT;
    function bag(h, t) {
      return t ? '<div class="dsp-h dsp-bh">' + esc(h) + '</div><div class="dsp-tx">' + esc(t) + '</div>' : '';
    }
    function baris(l, v) { return v ? '<tr><td class="k">' + esc(l) + '</td><td class="c">:</td><td>' + esc(v) + '</td></tr>' : ''; }
    var d = r.tanggal ? new Date(K.fromIso(String(r.tanggal).slice(0, 10))) : null;
    var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    var hari = d && !isNaN(d) ? HARI[d.getDay()] + ', ' + K.tglPanjang(r.tanggal) : '';
    var isi = '<div class="dsp-j">NOTULENSI RAPAT</div>' +
      '<table class="dsp-n">' + baris('Acara', r.judul) + baris('Hari, tanggal', hari) + baris('Waktu', rapat && rapat.jam ? rapat.jam + ' WIB' : '') +
        baris('Tempat', rapat && rapat.tempat) + baris('Peserta hadir', r.peserta) + '</table>' +
      bag('Pembahasan', r.isi) + bag('Keputusan', r.keputusan) + bag('Tindak lanjut', r.tindak_lanjut) +
      (!r.isi && !r.keputusan && !r.tindak_lanjut ? '<div class="dsp-tx">Belum ada isi pembahasan.</div>' : '') +
      '<div class="dsp-ttd2"><div><div>Mengetahui,</div><div>' + esc(P.ketua[0]) + '</div><div class="dsp-sp"></div><b>' + esc(P.ketua[1]) + '</b></div>' +
        '<div><div>Gombong, ' + esc(K.tglPanjang(Date.now())) + '</div><div>Notulis,</div><div class="dsp-sp"></div><b>' + esc(P.sek[1]) + '</b></div></div>';
    return jendela('Notulensi rapat', isi);
  };
})();
