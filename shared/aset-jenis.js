/* Daftar jenis aset yang dicatat AUM, dipakai bersama oleh menu Aset di panel AUM (shared/aset.js) dan dashboard Majelis Wakaf (shared/aset-aum.js).
   Satu tempat supaya kedua halaman selalu sama. Menambah jenis baru: tambahkan satu baris di LIST di bawah dan satu nilai di constraint
   public.aset.aset_jenis_check (database); halaman lain mengikuti sendiri.
   Tiga golongan membawa warna (lolos validator palet, terang dan gelap); jenis di dalam satu golongan memakai warna golongannya,
   dibedakan oleh nama dan letaknya, bukan oleh warna tambahan. Aturan nilai: tanah dan bangunan = nilai seluruh catatan; jenis lain = nilai per unit x jumlah. */
(function () {
  'use strict';
  var PCM = window.PCM;

  var G = [
    { k: 'barang', judul: 'Barang dan peralatan', pendek: 'Barang', warna: 'var(--as1)' },
    { k: 'tanah', judul: 'Tanah dan bangunan', pendek: 'Tanah', warna: 'var(--as2)' },
    { k: 'kendaraan', judul: 'Kendaraan', pendek: 'Kendaraan', warna: 'var(--as3)' }
  ];

  /* Urutan LIST = urutan tab di menu Aset AUM.
     kata: sebutan dalam kalimat (tombol Tambah, judul isian). g: golongan. lahan: nilai seluruhnya dan punya luas dan lokasi. kond: dicatat kondisinya (baik, rusak ringan, rusak berat).
     hitung: jumlahnya ikut "unit" golongan (buku dihitung eksemplar, jadi tidak dicampur dengan unit peralatan). */
  var LIST = [
    { k: 'tanah', g: 'tanah', judul: 'Tanah', tab: 'Tanah', kata: 'tanah', satuan: 'bidang', lahan: true, kond: false, hitung: true,
      nama: 'Nama atau letak tanah', ph: 'mis. Tanah kampus 1 Gombong', nilai: 'Harga atau nilai seluruhnya (Rp)', jumlah: 'Jumlah bidang tanah (tersebar)', luas: 'Luas seluruhnya (m²)', lokasi: 'mis. Desa Semanding, Gombong' },
    { k: 'bangunan', g: 'tanah', judul: 'Bangunan', tab: 'Bangunan', kata: 'bangunan', satuan: 'bangunan', lahan: true, kond: true, hitung: true,
      nama: 'Nama bangunan', ph: 'mis. Gedung kuliah A, ruang kelas, asrama, masjid', nilai: 'Harga atau nilai seluruhnya (Rp)', jumlah: 'Jumlah bangunan', luas: 'Luas bangunan (m²)', lokasi: 'mis. Kampus 1 Gombong, lantai 2' },
    { k: 'kendaraan', g: 'kendaraan', judul: 'Kendaraan', tab: 'Kendaraan', kata: 'kendaraan', satuan: 'unit', lahan: false, kond: true, hitung: true,
      nama: 'Jenis kendaraan', ph: 'mis. Bus, minibus, ambulans, sepeda motor', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'mesin', g: 'barang', judul: 'Mesin dan peralatan', tab: 'Mesin dan peralatan', kata: 'mesin atau peralatan', satuan: 'unit', lahan: false, kond: true, hitung: true,
      nama: 'Nama mesin atau peralatan', ph: 'mis. genset, pompa air, mesin jahit, alat berat', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'elektronik', g: 'barang', judul: 'Elektronik dan komputer', tab: 'Elektronik', kata: 'barang elektronik', satuan: 'unit', lahan: false, kond: true, hitung: true,
      nama: 'Nama barang elektronik', ph: 'mis. laptop, proyektor, AC, CCTV, server', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'mebel', g: 'barang', judul: 'Mebel dan perlengkapan', tab: 'Mebel', kata: 'mebel', satuan: 'unit', lahan: false, kond: true, hitung: true,
      nama: 'Nama mebel atau perlengkapan', ph: 'mis. meja, kursi, lemari arsip, papan tulis', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'medis', g: 'barang', judul: 'Alat kesehatan dan laboratorium', tab: 'Alat kesehatan', kata: 'alat kesehatan atau laboratorium', satuan: 'unit', lahan: false, kond: true, hitung: true,
      nama: 'Nama alat', ph: 'mis. tempat tidur pasien, USG, mikroskop, alat praktikum', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'buku', g: 'barang', judul: 'Buku dan koleksi', tab: 'Buku', kata: 'buku atau koleksi', satuan: 'eksemplar', lahan: false, kond: false, hitung: false,
      nama: 'Judul atau jenis koleksi', ph: 'mis. buku perpustakaan, jurnal, kitab, Al-Qur’an', nilai: 'Harga atau nilai per eksemplar (Rp)', jumlah: 'Jumlah (eksemplar)' },
    { k: 'barang', g: 'barang', judul: 'Barang lainnya', tab: 'Lainnya', kata: 'barang lainnya', satuan: 'unit', lahan: false, kond: true, hitung: true,
      nama: 'Nama barang', ph: 'mis. peralatan dapur, alat olahraga, alat musik', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' }
  ];

  var J = {}, GM = {};
  LIST.forEach(function (j) { J[j.k] = j; });
  G.forEach(function (g) { GM[g.k] = g; g.jenis = LIST.filter(function (j) { return j.g === g.k; }); });

  /* nilai satu catatan aset: tanah dan bangunan = nilai seluruhnya, lainnya = nilai per unit x jumlah */
  function total(a) {
    var x = Number(a && a.nilai) || 0, j = J[a && a.jenis];
    return j && j.lahan ? x : x * (Number(a && a.jumlah) || 0);
  }

  PCM.asetJenis = { G: G, LIST: LIST, J: J, GM: GM, total: total };
})();
