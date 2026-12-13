/* Daftar jenis aset yang dicatat AUM, dipakai bersama oleh menu Aset di panel AUM (shared/aset.js) dan dashboard Majelis Wakaf (shared/aset-aum.js).
   Satu tempat supaya kedua halaman selalu sama. Menambah jenis baru: tambahkan satu baris di LIST di bawah dan satu nilai di constraint
   public.aset.aset_jenis_check (serta aturan nilai di fungsi aset_aum_ringkasan dan aset_aum_rincian bila nilainya seluruhnya); halaman lain mengikuti sendiri.

   Pembagian mengikuti acuan resmi: KUHPerdata pasal 504-518 (benda tidak bergerak dan bergerak), penggolongan barang Permendagri 108/2016 dan PMK 109/PMK.06/2009
   (tanah; peralatan dan mesin; gedung dan bangunan; jalan, irigasi, dan jaringan; aset tetap lainnya; konstruksi dalam pengerjaan; persediaan; aset tak berwujud),
   serta PSAK 19 untuk aset tak berwujud. Dengan tenaga (karyawan, pengajar, dan seterusnya) jadi empat kelompok: tenaga, barang tidak bergerak, barang bergerak, aset lainnya.
   Tiga kelompok barang membawa warna (lolos validator palet, terang dan gelap); tenaga memakai warna keempat. Jenis di dalam satu kelompok memakai warna kelompoknya,
   dibedakan oleh nama dan letaknya, bukan oleh warna tambahan.
   Aturan nilai: seluruh = nilai seluruh catatan (tanah, bangunan, jalan dan jaringan, aset tak berwujud, konstruksi dalam pengerjaan); jenis lain = nilai per unit x jumlah. */
(function () {
  'use strict';
  var PCM = window.PCM;

  /* urutan = urutan di kartu dan tab: barang tidak bergerak, barang bergerak, aset lainnya */
  var G = [
    { k: 'tetap', judul: 'Barang tidak bergerak', pendek: 'Tidak bergerak', warna: 'var(--as2)', ket: 'Tanah, bangunan, serta jalan dan jaringan yang menyatu dengan tanah' },
    { k: 'gerak', judul: 'Barang bergerak', pendek: 'Bergerak', warna: 'var(--as1)', ket: 'Kendaraan, mesin, elektronik, mebel, alat kesehatan, buku, dan barang lain yang dapat dipindahkan' },
    { k: 'lain', judul: 'Aset lainnya', pendek: 'Lainnya', warna: 'var(--as3)', ket: 'Aset tak berwujud, pekerjaan yang belum selesai, dan persediaan' }
  ];

  /* Tenaga bukan barang, jadi tidak ikut nilai rupiah: dihitung dalam orang. Kunci mengikuti objek tenaga dari database. */
  var TENAGA = {
    judul: 'Tenaga', warna: 'var(--as4)', ket: 'Karyawan, tenaga pengajar, teknisi IT, dan tenaga tambahan',
    bagian: [
      { k: 'karyawan', judul: 'Karyawan', ket: 'tenaga kependidikan dan pegawai' },
      { k: 'pengajar', judul: 'Tenaga pengajar', ket: 'dosen atau guru' },
      { k: 'teknisi_it', judul: 'Teknisi IT', ket: '' },
      { k: 'tambahan', judul: 'Tenaga tambahan', ket: 'honorer atau paruh waktu' }
    ]
  };

  /* Urutan LIST = urutan tab di menu Aset AUM.
     kata: sebutan dalam kalimat (tombol Tambah, judul isian). g: kelompok. seluruh: nilai yang diisi adalah nilai seluruh catatan, bukan per unit.
     lahan: punya luas dan lokasi. kond: dicatat kondisinya (baik, rusak ringan, rusak berat).
     hitung: jumlahnya ikut "unit" kelompok (buku, persediaan, dan hak dihitung sendiri, jadi tidak dicampur dengan unit peralatan). */
  var LIST = [
    { k: 'tanah', g: 'tetap', judul: 'Tanah', tab: 'Tanah', kata: 'tanah', satuan: 'bidang', seluruh: true, lahan: true, kond: false, hitung: true,
      nama: 'Nama atau letak tanah', ph: 'mis. Tanah kampus 1 Gombong', nilai: 'Harga atau nilai seluruhnya (Rp)', jumlah: 'Jumlah bidang tanah (tersebar)', luas: 'Luas seluruhnya (m²)', lokasi: 'mis. Desa Semanding, Gombong' },
    { k: 'bangunan', g: 'tetap', judul: 'Bangunan', tab: 'Bangunan', kata: 'bangunan', satuan: 'bangunan', seluruh: true, lahan: true, kond: true, hitung: true,
      nama: 'Nama bangunan', ph: 'mis. Gedung kuliah A, ruang kelas, asrama, masjid', nilai: 'Harga atau nilai seluruhnya (Rp)', jumlah: 'Jumlah bangunan', luas: 'Luas bangunan (m²)', lokasi: 'mis. Kampus 1 Gombong, lantai 2' },
    { k: 'jaringan', g: 'tetap', judul: 'Jalan, jembatan, dan jaringan', tab: 'Jalan dan jaringan', kata: 'jalan atau jaringan', satuan: 'paket', seluruh: true, lahan: true, kond: true, hitung: true,
      nama: 'Nama jalan, jembatan, atau jaringan', ph: 'mis. jalan lingkungan, pagar keliling, instalasi listrik, jaringan air bersih, jaringan internet', nilai: 'Harga atau nilai seluruhnya (Rp)', jumlah: 'Jumlah (paket atau ruas)', luas: 'Luas (m²), bila ada', lokasi: 'mis. Kampus 1 Gombong, sisi barat' },
    { k: 'kendaraan', g: 'gerak', judul: 'Kendaraan', tab: 'Kendaraan', kata: 'kendaraan', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true,
      nama: 'Jenis kendaraan', ph: 'mis. Bus, minibus, ambulans, sepeda motor', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'mesin', g: 'gerak', judul: 'Mesin dan peralatan', tab: 'Mesin dan peralatan', kata: 'mesin atau peralatan', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true,
      nama: 'Nama mesin atau peralatan', ph: 'mis. genset, pompa air, mesin jahit, alat berat', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'elektronik', g: 'gerak', judul: 'Elektronik dan komputer', tab: 'Elektronik', kata: 'barang elektronik', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true,
      nama: 'Nama barang elektronik', ph: 'mis. laptop, proyektor, AC, CCTV, server', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'mebel', g: 'gerak', judul: 'Mebel dan perlengkapan', tab: 'Mebel', kata: 'mebel', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true,
      nama: 'Nama mebel atau perlengkapan', ph: 'mis. meja, kursi, lemari arsip, papan tulis', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'medis', g: 'gerak', judul: 'Alat kesehatan dan laboratorium', tab: 'Alat kesehatan', kata: 'alat kesehatan atau laboratorium', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true,
      nama: 'Nama alat', ph: 'mis. tempat tidur pasien, USG, mikroskop, alat praktikum', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'buku', g: 'gerak', judul: 'Buku dan koleksi', tab: 'Buku', kata: 'buku atau koleksi', satuan: 'eksemplar', seluruh: false, lahan: false, kond: false, hitung: false,
      nama: 'Judul atau jenis koleksi', ph: 'mis. buku perpustakaan, jurnal, kitab, Al-Qur’an', nilai: 'Harga atau nilai per eksemplar (Rp)', jumlah: 'Jumlah (eksemplar)' },
    { k: 'barang', g: 'gerak', judul: 'Barang lainnya', tab: 'Barang lainnya', kata: 'barang lainnya', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true,
      nama: 'Nama barang', ph: 'mis. peralatan dapur, alat olahraga, alat musik', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' },
    { k: 'takberwujud', g: 'lain', judul: 'Aset tak berwujud', tab: 'Tak berwujud', kata: 'aset tak berwujud', satuan: 'hak', seluruh: true, lahan: false, kond: false, hitung: false,
      nama: 'Nama hak, lisensi, atau perangkat lunak', ph: 'mis. lisensi perangkat lunak, sistem informasi, hak cipta, merek, hak sewa', nilai: 'Harga atau nilai seluruhnya (Rp)', jumlah: 'Jumlah (lisensi atau hak)' },
    { k: 'kdp', g: 'lain', judul: 'Konstruksi dalam pengerjaan', tab: 'Dalam pengerjaan', kata: 'pekerjaan konstruksi', satuan: 'pekerjaan', seluruh: true, lahan: true, kond: false, hitung: false,
      nama: 'Nama pekerjaan atau bangunan', ph: 'mis. pembangunan gedung lantai 3, renovasi masjid', nilai: 'Biaya yang sudah dikeluarkan (Rp)', jumlah: 'Jumlah pekerjaan', luas: 'Luas rencana (m²), bila ada', lokasi: 'mis. Kampus 2 Gombong' },
    { k: 'persediaan', g: 'lain', judul: 'Persediaan', tab: 'Persediaan', kata: 'persediaan', satuan: 'unit', seluruh: false, lahan: false, kond: false, hitung: false,
      nama: 'Nama persediaan', ph: 'mis. obat dan alat habis pakai, alat tulis, bahan praktikum, bahan makanan', nilai: 'Harga atau nilai per unit (Rp)', jumlah: 'Jumlah (unit)' }
  ];

  var J = {}, GM = {};
  LIST.forEach(function (j) { J[j.k] = j; });
  G.forEach(function (g) { GM[g.k] = g; g.jenis = LIST.filter(function (j) { return j.g === g.k; }); });

  /* nilai satu catatan aset: jenis "seluruh" = nilai seluruhnya, lainnya = nilai per unit x jumlah */
  function total(a) {
    var x = Number(a && a.nilai) || 0, j = J[a && a.jenis];
    return j && j.seluruh ? x : x * (Number(a && a.jumlah) || 0);
  }

  PCM.asetJenis = { G: G, LIST: LIST, J: J, GM: GM, TENAGA: TENAGA, total: total };
})();
