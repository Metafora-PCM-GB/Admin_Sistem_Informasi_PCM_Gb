/* Pembuat kode QR (mode byte, UTF-8, versi 1 sampai 12) tanpa pustaka luar, untuk kode validasi di surat. Hasilnya SVG yang bisa
   dicetak tajam. Cara kerja mengikuti spesifikasi QR Model 2 (ISO/IEC 18004): data -> Reed-Solomon -> pola fungsi -> topeng terbaik.
   PCM.qr.matriks(teks, tingkat) memberi larik baris berisi true (gelap); PCM.qr.svg(teks, opsi) memberi teks <svg>.
   Tingkat koreksi galat: 'L', 'M' (bawaan), 'Q', 'H'. Tes memeriksa hasilnya dengan pembaca QR sungguhan. */
(function () {
  'use strict';
  var PCM = window.PCM = window.PCM || {};

  var MAXV = 12;
  var ECC_BLOK = { /* byte koreksi per blok, indeks = versi */
    L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24],
    M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22],
    Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26],
    H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28]
  };
  var JML_BLOK = { /* jumlah blok koreksi, indeks = versi */
    L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4],
    M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8],
    Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10],
    H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11]
  };
  var BIT_FORMAT = { L: 1, M: 0, Q: 3, H: 2 };

  function modulMentah(v) {
    var r = (16 * v + 128) * v + 64;
    if (v >= 2) {
      var na = Math.floor(v / 7) + 2;
      r -= (25 * na - 10) * na - 55;
      if (v >= 7) r -= 36;
    }
    return r;
  }
  function kapData(v, t) {
    return Math.floor(modulMentah(v) / 8) - ECC_BLOK[t][v] * JML_BLOK[t][v];
  }
  function utf8(s) {
    var b = [], i, c;
    s = unescape(encodeURIComponent(String(s)));
    for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); b.push(c & 255); }
    return b;
  }
  function kali(x, y) { /* perkalian di GF(256) dengan polinomial 0x11D */
    var z = 0, i;
    for (i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; }
    return z & 255;
  }
  function pembagi(derajat) {
    var h = [], i, j, akar = 1;
    for (i = 0; i < derajat; i++) h.push(0);
    h[derajat - 1] = 1;
    for (i = 0; i < derajat; i++) {
      for (j = 0; j < derajat; j++) {
        h[j] = kali(h[j], akar);
        if (j + 1 < derajat) h[j] ^= h[j + 1];
      }
      akar = kali(akar, 2);
    }
    return h;
  }
  function sisa(data, pb) {
    var h = [], i;
    for (i = 0; i < pb.length; i++) h.push(0);
    data.forEach(function (b) {
      var f = b ^ h.shift();
      h.push(0);
      pb.forEach(function (k, n) { h[n] ^= kali(k, f); });
    });
    return h;
  }
  function bit(x, i) { return ((x >>> i) & 1) !== 0; }

  /* data (byte) -> data + koreksi galat, disisipkan antarblok */
  function sisipkan(data, v, t) {
    var nb = JML_BLOK[t][v], el = ECC_BLOK[t][v], raw = Math.floor(modulMentah(v) / 8);
    var pendek = nb - raw % nb, lenPendek = Math.floor(raw / nb), blok = [], pb = pembagi(el), i, k = 0;
    for (i = 0; i < nb; i++) {
      var d = data.slice(k, k + lenPendek - el + (i < pendek ? 0 : 1));
      k += d.length;
      var e = sisa(d, pb);
      if (i < pendek) d.push(0);
      blok.push(d.concat(e));
    }
    var out = [];
    for (i = 0; i < blok[0].length; i++) {
      blok.forEach(function (b, j) { if (i !== lenPendek - el || j >= pendek) out.push(b[i]); });
    }
    return out;
  }

  function posisiAlign(v) {
    if (v === 1) return [];
    var n = Math.floor(v / 7) + 2, uk = v * 4 + 17;
    var langkah = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6], p;
    for (p = uk - 7; r.length < n; p -= langkah) r.splice(1, 0, p);
    return r;
  }

  function bangun(data, v, t, topeng) {
    var uk = v * 4 + 17, m = [], fn = [], y, x;
    for (y = 0; y < uk; y++) { m.push([]); fn.push([]); for (x = 0; x < uk; x++) { m[y].push(false); fn[y].push(false); } }
    function fungsi(px, py, gelap) { m[py][px] = gelap; fn[py][px] = true; }
    function finder(cx, cy) {
      var dx, dy, d, xx, yy;
      for (dy = -4; dy <= 4; dy++) for (dx = -4; dx <= 4; dx++) {
        d = Math.max(Math.abs(dx), Math.abs(dy)); xx = cx + dx; yy = cy + dy;
        if (xx >= 0 && xx < uk && yy >= 0 && yy < uk) fungsi(xx, yy, d !== 2 && d !== 4);
      }
    }
    function align(cx, cy) {
      var dx, dy;
      for (dy = -2; dy <= 2; dy++) for (dx = -2; dx <= 2; dx++) fungsi(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    function formatBits(mk) {
      var d = (BIT_FORMAT[t] << 3) | mk, rem = d, i, bits;
      for (i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      bits = ((d << 10) | rem) ^ 0x5412;
      for (i = 0; i <= 5; i++) fungsi(8, i, bit(bits, i));
      fungsi(8, 7, bit(bits, 6)); fungsi(8, 8, bit(bits, 7)); fungsi(7, 8, bit(bits, 8));
      for (i = 9; i < 15; i++) fungsi(14 - i, 8, bit(bits, i));
      for (i = 0; i < 8; i++) fungsi(uk - 1 - i, 8, bit(bits, i));
      for (i = 8; i < 15; i++) fungsi(8, uk - 15 + i, bit(bits, i));
      fungsi(8, uk - 8, true);
    }
    function versiBits() {
      if (v < 7) return;
      var rem = v, i, bits, a, b;
      for (i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      bits = (v << 12) | rem;
      for (i = 0; i < 18; i++) {
        a = uk - 11 + i % 3; b = Math.floor(i / 3);
        fungsi(a, b, bit(bits, i)); fungsi(b, a, bit(bits, i));
      }
    }
    var i, j;
    for (i = 0; i < uk; i++) { fungsi(6, i, i % 2 === 0); fungsi(i, 6, i % 2 === 0); }
    finder(3, 3); finder(uk - 4, 3); finder(3, uk - 4);
    var ap = posisiAlign(v), na = ap.length;
    for (i = 0; i < na; i++) for (j = 0; j < na; j++) {
      if (!((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0))) align(ap[i], ap[j]);
    }
    formatBits(0); versiBits();

    var semua = sisipkan(data, v, t), n = 0, kanan, vert, jj, atas;
    for (kanan = uk - 1; kanan >= 1; kanan -= 2) {
      if (kanan === 6) kanan = 5;
      for (vert = 0; vert < uk; vert++) for (jj = 0; jj < 2; jj++) {
        x = kanan - jj; atas = ((kanan + 1) & 2) === 0; y = atas ? uk - 1 - vert : vert;
        if (!fn[y][x] && n < semua.length * 8) { m[y][x] = bit(semua[n >>> 3], 7 - (n & 7)); n++; }
      }
    }
    function pakaiTopeng(mk) {
      var yy, xx, inv;
      for (yy = 0; yy < uk; yy++) for (xx = 0; xx < uk; xx++) {
        switch (mk) {
          case 0: inv = (xx + yy) % 2 === 0; break;
          case 1: inv = yy % 2 === 0; break;
          case 2: inv = xx % 3 === 0; break;
          case 3: inv = (xx + yy) % 3 === 0; break;
          case 4: inv = (Math.floor(xx / 3) + Math.floor(yy / 2)) % 2 === 0; break;
          case 5: inv = xx * yy % 2 + xx * yy % 3 === 0; break;
          case 6: inv = (xx * yy % 2 + xx * yy % 3) % 2 === 0; break;
          default: inv = ((xx + yy) % 2 + xx * yy % 3) % 2 === 0;
        }
        if (!fn[yy][xx] && inv) m[yy][xx] = !m[yy][xx];
      }
    }
    function penalti() {
      var p = 0, a, b, run, gelap = 0, w;
      function garis(get) { /* aturan 1 (deret sewarna) dan 3 (pola mirip penanda) di satu baris atau kolom */
        var s = [], q, r = 1, h = 0;
        for (q = 0; q < uk; q++) s.push(get(q) ? 1 : 0);
        for (q = 1; q < uk; q++) {
          if (s[q] === s[q - 1]) { r++; if (r === 5) h += 3; else if (r > 5) h++; } else r = 1;
        }
        for (q = 0; q + 11 <= uk; q++) {
          if (s[q] && !s[q + 1] && s[q + 2] && s[q + 3] && s[q + 4] && !s[q + 5] && s[q + 6] &&
            !s[q + 7] && !s[q + 8] && !s[q + 9] && !s[q + 10]) h += 40;
          if (!s[q] && !s[q + 1] && !s[q + 2] && !s[q + 3] && s[q + 4] && !s[q + 5] && s[q + 6] &&
            s[q + 7] && s[q + 8] && !s[q + 9] && s[q + 10]) h += 40;
        }
        return h;
      }
      for (a = 0; a < uk; a++) {
        p += garis(function (q) { return m[a][q]; });
        p += garis(function (q) { return m[q][a]; });
      }
      for (a = 0; a < uk - 1; a++) for (b = 0; b < uk - 1; b++) {
        w = m[a][b];
        if (w === m[a][b + 1] && w === m[a + 1][b] && w === m[a + 1][b + 1]) p += 3;
      }
      for (a = 0; a < uk; a++) for (b = 0; b < uk; b++) if (m[a][b]) gelap++;
      run = Math.ceil(Math.abs(gelap * 20 - uk * uk * 10) / (uk * uk)) - 1;
      return p + Math.max(run, 0) * 10;
    }
    if (topeng < 0) {
      var min = 1e9, k, pn;
      for (k = 0; k < 8; k++) {
        pakaiTopeng(k); formatBits(k);
        pn = penalti();
        if (pn < min) { topeng = k; min = pn; }
        pakaiTopeng(k);
      }
    }
    pakaiTopeng(topeng); formatBits(topeng);
    return m;
  }

  function matriks(teks, tingkat, versiMin, topengPaksa) {
    var t = ECC_BLOK[tingkat] ? tingkat : 'M', b = utf8(teks), v, pjgCnt, kap;
    for (v = Math.max(1, versiMin || 1); v <= MAXV; v++) {
      pjgCnt = v <= 9 ? 8 : 16;
      kap = kapData(v, t) * 8;
      if (4 + pjgCnt + b.length * 8 <= kap) break;
    }
    if (v > MAXV) throw new Error('Teks terlalu panjang untuk kode QR');
    var bits = [];
    function dorong(nilai, jml) { var i; for (i = jml - 1; i >= 0; i--) bits.push((nilai >>> i) & 1); }
    dorong(4, 4); dorong(b.length, pjgCnt);
    b.forEach(function (x) { dorong(x, 8); });
    dorong(0, Math.min(4, kap - bits.length));
    while (bits.length % 8) bits.push(0);
    var data = [], i;
    for (i = 0; i < bits.length; i += 8) {
      data.push(bits[i] * 128 + bits[i + 1] * 64 + bits[i + 2] * 32 + bits[i + 3] * 16 + bits[i + 4] * 8 + bits[i + 5] * 4 + bits[i + 6] * 2 + bits[i + 7]);
    }
    for (i = 0; data.length < kap / 8; i++) data.push(i % 2 === 0 ? 0xEC : 0x11);
    return bangun(data, v, t, topengPaksa == null ? -1 : topengPaksa);
  }

  /* SVG: satu <path> berisi semua kotak gelap; border = lebar tepi putih dalam modul (spesifikasi minta 4) */
  function svg(teks, opsi) {
    opsi = opsi || {};
    var m = matriks(teks, opsi.tingkat || 'M'), uk = m.length, bd = opsi.border == null ? 4 : opsi.border, d = [], x, y, mulai, tot = uk + bd * 2;
    for (y = 0; y < uk; y++) {
      mulai = -1;
      for (x = 0; x <= uk; x++) {
        if (x < uk && m[y][x]) { if (mulai < 0) mulai = x; }
        else if (mulai >= 0) { d.push('M' + (mulai + bd) + ' ' + (y + bd) + 'h' + (x - mulai) + 'v1h-' + (x - mulai) + 'z'); mulai = -1; }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + tot + ' ' + tot + '" shape-rendering="crispEdges"' +
      (opsi.kelas ? ' class="' + opsi.kelas + '"' : '') + ' role="img" aria-label="' + (opsi.label || 'Kode QR validasi surat') + '">' +
      '<rect width="' + tot + '" height="' + tot + '" fill="#fff"/><path d="' + d.join('') + '" fill="#000"/></svg>';
  }

  PCM.qr = { matriks: matriks, svg: svg };
})();
