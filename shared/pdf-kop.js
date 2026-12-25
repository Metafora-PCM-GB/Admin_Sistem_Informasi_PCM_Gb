/* Bahan bersama untuk PDF dan Excel di panel Bendahara dan Sekretaris.
   1. PCM.pdf.muat('pdf' | 'xlsx'): memuat jsPDF atau SheetJS hanya saat dibutuhkan. Berkas di folder vendor/ dicoba lebih dulu,
      cdnjs menjadi cadangan bila berkas itu gagal dimuat. Kegagalan tidak disimpan, jadi klik berikutnya mencoba lagi.
   2. PCM.pdf.gambar(): logo dan tulisan Arab kop, digambar lewat kanvas (font bawaan PDF tidak punya huruf Arab).
      Gambar yang gagal dimuat dilewati dan kop tetap tercetak.
   3. PCM.pdf.kop(doc, gb, skala): kop surat PCM Gombong di bagian atas halaman, skala 1 untuk A4 tegak, lebih kecil untuk kertas lain.
   4. PCM.pdf.kaki(doc, kiri): garis, alamat, nama dokumen, dan nomor halaman di kaki setiap halaman. */
(function () {
  'use strict';
  var PCM = window.PCM;
  var P = PCM.pdf = {};

  var CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
  var SUMBER = {
    pdf: { global: 'jspdf', pesan: 'Pembuat PDF gagal dimuat. Periksa internet.', url: ['vendor/jspdf.umd.min.js', CDN + 'jspdf/2.5.1/jspdf.umd.min.js'] },
    xlsx: { global: 'XLSX', pesan: 'Modul Excel gagal dimuat. Periksa internet.', url: ['vendor/xlsx.full.min.js', CDN + 'xlsx/0.18.5/xlsx.full.min.js'] }
  };
  var TUNGGU = {};

  function alamat(u) { return /^https?:/.test(u) ? u : PCM.ui.root + u; }
  function skrip(src) {
    return new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = src;
      sc.onload = function () { res(); };
      sc.onerror = function () { if (sc.parentNode) sc.parentNode.removeChild(sc); rej(new Error('gagal: ' + src)); };
      document.head.appendChild(sc);
    });
  }
  P.muat = function (kunci) {
    var s = SUMBER[kunci];
    if (!s) return Promise.reject(new Error('Pustaka tidak dikenal: ' + kunci));
    if (window[s.global]) return Promise.resolve(window[s.global]);
    if (!TUNGGU[kunci]) {
      var coba = function (i) {
        if (i >= s.url.length) return Promise.reject(new Error(s.pesan));
        return skrip(alamat(s.url[i])).then(function () {
          if (!window[s.global]) throw new Error('kosong');
          return window[s.global];
        }).catch(function () { return coba(i + 1); });
      };
      TUNGGU[kunci] = coba(0).catch(function (e) { TUNGGU[kunci] = null; throw e; });
    }
    return TUNGGU[kunci];
  };

  /* ---------- kop surat ---------- */
  var BIRU = [43, 57, 142], ARAB = 'الرئاسة الفرعية للجمعية المحمدية';
  function muatGambar(src) {
    return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; });
  }
  P.biru = BIRU;
  P.gambar = function () {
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
        var w = Math.ceil(g.measureText(ARAB).width) + 16;
        if (w > 16) {
          c2.width = w; c2.height = 130;
          g = c2.getContext('2d'); g.font = fnt; g.direction = 'rtl'; g.textAlign = 'right'; g.fillStyle = '#2B398E';
          g.fillText(ARAB, w - 8, 90);
          hasil.arab = { url: c2.toDataURL('image/png'), w: c2.width, h: c2.height };
        }
      } catch (e) { hasil.arab = null; }
      return hasil;
    });
  };

  /* Menggambar kop di halaman yang sedang aktif dan mengembalikan posisi bawah kop (mm).
     Pada skala 1 posisinya: logo (15, 9) setinggi 24, nama tiga baris, garis tegak di x 100, tulisan Arab dan padanan Inggris di kanan,
     alamat dan kontak di tengah, lalu garis ganda di y 46 dan 47,4. Skala lain memperkecil semuanya dari batas atas 8 mm. */
  P.kop = function (doc, gb, skala) {
    var s = skala || 1, B = BIRU, lg = gb && gb.logo, ar = gb && gb.arab;
    function v(y) { return 8 + (y - 8) * s; }
    var xKiri = 15, xGaris = 15 + 85 * s, xKanan = 15 + 89 * s, xNama = 15;
    if (lg) { var lh = 24 * s, lw = lh * lg.w / lg.h; doc.addImage(lg.url, 'PNG', 15, v(9), lw, lh, 'kop-logo', 'FAST'); xNama = 15 + lw + 4 * s; }
    doc.setTextColor(B[0], B[1], B[2]); doc.setDrawColor(B[0], B[1], B[2]);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14 * s);
    ['PIMPINAN CABANG', 'MUHAMMADIYAH', 'GOMBONG'].forEach(function (t, i) { doc.text(t, xNama, v(16.5 + i * 6.2)); });
    doc.setLineWidth(0.5 * Math.max(s, 0.6)); doc.line(xGaris, v(11), xGaris, v(31));
    if (ar) { var ah = 8 * s; doc.addImage(ar.url, 'PNG', xKanan, v(11), ah * ar.w / ar.h, ah, 'kop-arab', 'FAST'); }
    doc.setFontSize(11 * s); doc.text('THE BRANCH BOARD', xKanan, v(25)); doc.text('OF MUHAMMADIYAH GOMBONG', xKanan, v(30.2));
    doc.setFont('helvetica', 'normal'); doc.setFontSize(Math.max(6.5, 7.5 * s));
    doc.text('Jl. Mawar No. 04 Dk. Keputihan RT 01 RW 01, Gombong, Kebumen, Jawa Tengah 54411', 105, v(38.5), { align: 'center' });
    doc.text('Call Center 0287 4760 413 | +62 822 4235 2088 | sekrepcmgb@gmail.com | www.pcmgombong.or.id', 105, v(42.3), { align: 'center' });
    doc.setLineWidth(0.9 * Math.max(s, 0.6)); doc.line(xKiri, v(46), 195, v(46)); doc.setLineWidth(0.25); doc.line(xKiri, v(47.4), 195, v(47.4));
    doc.setTextColor(0, 0, 0); doc.setDrawColor(0, 0, 0);
    return v(47.4);
  };

  /* kaki di setiap halaman: garis biru di y 282, alamat di y 286, nama dokumen di kiri dan "Halaman i dari n" di kanan di y 292 */
  P.kaki = function (doc, kiri) {
    var B = BIRU, hal = doc.getNumberOfPages();
    for (var i = 1; i <= hal; i++) {
      doc.setPage(i);
      doc.setDrawColor(B[0], B[1], B[2]); doc.setTextColor(B[0], B[1], B[2]); doc.setLineWidth(0.3); doc.line(15, 282, 195, 282);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5);
      doc.text('Jl. Mawar No. 04 Dk. Keputihan RT 01 RW 01, Gombong, Kebumen 54411 | 0287 4760 413 | sekrepcmgb@gmail.com | www.pcmgombong.or.id', 105, 286, { align: 'center' });
      doc.setDrawColor(0, 0, 0); doc.setTextColor(0, 0, 0); doc.setFontSize(8);
      doc.text(kiri, 15, 292); doc.text('Halaman ' + i + ' dari ' + hal, 195, 292, { align: 'right' });
    }
  };
})();
