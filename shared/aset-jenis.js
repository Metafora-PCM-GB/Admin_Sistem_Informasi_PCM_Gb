/* Daftar jenis aset yang dicatat AUM, PRM, dan ORTOM, dipakai bersama oleh menu Aset di panel ketiganya (shared/aset.js), rekap sertifikat (shared/aset-sertifikat.js), dan dashboard Majelis Wakaf (shared/aset-aum.js). Menu Aset yang sama juga dipasang untuk Majelis Pendayagunaan Wakaf (unit.js, menu Tambah Aset).
   Satu tempat supaya ketiga halaman selalu sama. Menambah jenis baru: tambahkan satu baris di LIST di bawah dan satu nilai di constraint
   public.aset.aset_jenis_check (serta aturan nilai di fungsi aset_aum_ringkasan dan aset_aum_rincian bila nilainya seluruhnya); halaman lain mengikuti sendiri.

   Pembagian mengikuti acuan resmi: KUHPerdata pasal 504-518 (benda tidak bergerak dan bergerak), penggolongan barang Permendagri 108/2016 dan PMK 109/PMK.06/2009
   (tanah; peralatan dan mesin; gedung dan bangunan; jalan, irigasi, dan jaringan; aset tetap lainnya; konstruksi dalam pengerjaan; persediaan; aset tak berwujud),
   serta PSAK 19 untuk aset tak berwujud. Dengan tenaga (karyawan, pengajar, dan seterusnya) jadi empat kelompok: tenaga, barang tidak bergerak, barang bergerak, aset lainnya.
   Tiga kelompok barang membawa warna (lolos validator palet, terang dan gelap); tenaga memakai warna keempat. Jenis di dalam satu kelompok memakai warna kelompoknya,
   dibedakan oleh nama dan letaknya, bukan oleh warna tambahan.
   Aturan nilai: seluruh = nilai seluruh catatan (tanah, bangunan, jalan dan jaringan, aset tak berwujud, konstruksi dalam pengerjaan); jenis lain = nilai per unit x jumlah.

   Tiap jenis membawa tiga teks penjelasan yang ditampilkan di kedua halaman: fungsi (untuk apa di AUM), isi (apa saja yang dicatat), cara (bagaimana dihitung).
   Rincian per catatan (kolom tabel aset): semua jenis punya fungsi, asal perolehan, dan keterangan; barang bergerak punya merek atau tipe dan tempat; tanah dan bangunan
   punya dokumen kepemilikan (jenis, nomor, NIB, atas nama, masa berlaku, tempat simpan) serta tanggal dan harga perolehan, yang direkap di shared/aset-sertifikat.js. */
(function () {
  'use strict';
  var PCM = window.PCM;

  /* urutan = urutan di kartu dan tab: barang tidak bergerak, barang bergerak, aset lainnya */
  var G = [
    { k: 'tetap', judul: 'Barang tidak bergerak', pendek: 'Tidak bergerak', warna: 'var(--as2)', ket: 'Tanah, bangunan, serta jalan dan jaringan yang menyatu dengan tanah',
      fungsi: 'Tempat AUM berdiri dan beroperasi. Menempel pada tanah dan tidak bisa dipindahkan tanpa merusaknya, jadi buktinya (sertifikat) dicatat bersama.',
      cara: 'Nilai tiap catatan diisi seluruhnya. Ukuran dalam m²; unit = bidang tanah dan jumlah bangunan.' },
    { k: 'gerak', judul: 'Barang bergerak', pendek: 'Bergerak', warna: 'var(--as1)', ket: 'Kendaraan, mesin, elektronik, mebel, alat kesehatan, buku, dan barang lain yang dapat dipindahkan',
      fungsi: 'Alat dan perlengkapan untuk menjalankan layanan AUM sehari-hari. Bisa dipindahkan antarruang atau antargedung.',
      cara: 'Nilai = nilai per unit x jumlah. Dihitung dalam unit; buku dihitung eksemplar dan tidak dicampur ke unit peralatan.' },
    { k: 'lain', judul: 'Aset lainnya', pendek: 'Lainnya', warna: 'var(--as3)', ket: 'Aset tak berwujud, pekerjaan yang belum selesai, dan persediaan',
      fungsi: 'Aset yang tidak berbentuk barang jadi: hak dan program, pekerjaan yang masih berjalan, dan stok yang akan habis dipakai.',
      cara: 'Dihitung dalam nilai rupiah dan banyaknya catatan. Tidak dicampur ke unit barang.' }
  ];

  /* Tenaga bukan barang, jadi tidak ikut nilai rupiah: dihitung dalam orang. Kunci mengikuti objek tenaga dari database (fungsi aset_aum_ringkasan)
     dan kolom unit_tenaga.kategori. Tiap orang dicatat sendiri: nama, bidang atau jabatan, usia, masa kerja, dan aktif atau tidak di Muhammadiyah. */
  var TENAGA = {
    judul: 'Tenaga', warna: 'var(--as4)', ket: 'Pengajar, tenaga kesehatan, karyawan, tenaga IT, tenaga tambahan, dan pegawai',
    fungsi: 'Orang yang menjalankan layanan AUM atau PRM. Dicatat satu per satu: nama, usia, masa kerja, dan aktif atau tidaknya di Muhammadiyah.',
    cara: 'Dihitung dalam orang dan tidak ikut nilai rupiah.',
    bagian: [
      { k: 'pengajar', judul: 'Tenaga pengajar', ket: 'guru atau dosen', kata: 'tenaga pengajar', bidang: 'Mata pelajaran atau jabatan', bph: 'mis. Guru Matematika, wali kelas 3, kepala sekolah' },
      { k: 'dokter', judul: 'Dokter', ket: 'dokter umum', kata: 'dokter', bidang: 'Bidang atau jabatan', bph: 'mis. Dokter IGD, dokter jaga, kepala klinik' },
      { k: 'spesialis', judul: 'Dokter spesialis', ket: '', kata: 'dokter spesialis', bidang: 'Spesialisasi', bph: 'mis. Spesialis anak, spesialis penyakit dalam' },
      { k: 'perawat', judul: 'Perawat', ket: '', kata: 'perawat', bidang: 'Bidang atau jabatan', bph: 'mis. Perawat rawat inap, kepala ruang' },
      { k: 'karyawan', judul: 'Karyawan', ket: 'tenaga kependidikan dan pegawai', kata: 'karyawan', bidang: 'Bagian atau jabatan', bph: 'mis. Tata usaha, keuangan, petugas keamanan' },
      { k: 'teknisi_it', judul: 'Tenaga IT', ket: '', kata: 'tenaga IT', bidang: 'Bidang atau jabatan', bph: 'mis. Admin jaringan, operator sistem informasi' },
      { k: 'tambahan', judul: 'Tenaga tambahan', ket: 'honorer atau paruh waktu', kata: 'tenaga tambahan', bidang: 'Bagian atau jabatan', bph: 'mis. Petugas kebersihan, sopir, penjaga' },
      { k: 'pegawai', judul: 'Tenaga dan pegawai', ket: '', kata: 'tenaga atau pegawai', bidang: 'Bagian atau jabatan', bph: 'mis. Kasir, staf administrasi, marbot' }
    ]
  };
  var TM = {};
  TENAGA.bagian.forEach(function (b) { TM[b.k] = b; });
  /* Jenis tenaga yang diisi tiap unit. PRM dan AUM Ekonomi serta Sosial: tenaga dan pegawai. AUM Pendidikan: pengajar (guru atau dosen), karyawan, tenaga IT, tenaga tambahan.
     AUM Kesehatan: dokter, dokter spesialis, perawat, karyawan, tenaga IT, tenaga tambahan. Majelis dan ORTOM tidak mencatat tenaga.
     Aturan yang sama dijaga database (trigger tenaga_cek), jadi daftar ini hanya menentukan apa yang ditampilkan. */
  function tenagaUntuk(peran, kelompok) {
    if (peran === 'prm') return ['pegawai'];
    if (peran !== 'aum') return [];
    if (kelompok === 'Pendidikan') return ['pengajar', 'karyawan', 'teknisi_it', 'tambahan'];
    if (kelompok === 'Kesehatan') return ['dokter', 'spesialis', 'perawat', 'karyawan', 'teknisi_it', 'tambahan'];
    return ['pegawai'];
  }
  /* nama jenis tenaga untuk satu unit: pengajar berarti dosen di perguruan tinggi dan guru di sekolah */
  function tenagaJudul(k, kampus) {
    if (k === 'pengajar') return kampus ? 'Dosen' : 'Guru';
    return TM[k] ? TM[k].judul : k;
  }
  /* kata untuk tombol dan judul isian: "Tambah guru", "Tambah dokter spesialis" */
  function tenagaKata(k, kampus) {
    if (k === 'pengajar') return kampus ? 'dosen' : 'guru';
    return TM[k] ? TM[k].kata : k;
  }
  /* tingkat siswa yang disarankan di isian siswa (daftar pilihan, tetap boleh diketik sendiri) */
  var TINGKAT = ['Kelompok A', 'Kelompok B'].concat([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return 'Kelas ' + n; }));

  /* Jenis dokumen kepemilikan (kolom aset.jenis_dokumen; nilai sama dengan constraint aset_jenis_dokumen_check). s = singkatan untuk tabel. */
  var DOK = [
    { k: 'shm', s: 'SHM', n: 'Sertifikat Hak Milik (SHM)' },
    { k: 'wakaf', s: 'Wakaf', n: 'Sertifikat tanah wakaf' },
    { k: 'hgb', s: 'HGB', n: 'Hak Guna Bangunan (HGB)' },
    { k: 'hp', s: 'HP', n: 'Hak Pakai (HP)' },
    { k: 'hpl', s: 'HPL', n: 'Hak Pengelolaan (HPL)' },
    { k: 'ajb', s: 'AJB', n: 'Akta Jual Beli (belum balik nama)' },
    { k: 'aiw', s: 'AIW', n: 'Akta Ikrar Wakaf (belum bersertifikat)' },
    { k: 'girik', s: 'Girik', n: 'Girik atau Letter C' },
    { k: 'pbg', s: 'PBG', n: 'PBG atau IMB (izin bangunan)' },
    { k: 'belum', s: 'Belum', n: 'Belum bersertifikat' },
    { k: 'lain', s: 'Lainnya', n: 'Dokumen lainnya' }
  ];
  var DM = {};
  DOK.forEach(function (d) { DM[d.k] = d; });
  /* dokumen yang pantas untuk tiap jenis (bangunan tidak memakai akta tanah) */
  var DOK_BANGUNAN = ['shm', 'wakaf', 'hgb', 'hp', 'hpl', 'pbg', 'belum', 'lain'];

  /* Asal perolehan (kolom aset.asal_perolehan; nilai sama dengan constraint aset_asal_perolehan_check) */
  var ASAL = [
    { k: 'beli', n: 'Dibeli' }, { k: 'wakaf', n: 'Wakaf' }, { k: 'hibah', n: 'Hibah' }, { k: 'waris', n: 'Waris' },
    { k: 'tukar', n: 'Tukar guling' }, { k: 'bangun', n: 'Dibangun sendiri' }, { k: 'lain', n: 'Lainnya' }
  ];
  var AM = {};
  ASAL.forEach(function (a) { AM[a.k] = a; });

  /* Urutan LIST = urutan tab di menu Aset AUM.
     kata: sebutan dalam kalimat (tombol Tambah, judul isian). g: kelompok. seluruh: nilai yang diisi adalah nilai seluruh catatan, bukan per unit.
     lahan: punya luas dan lokasi. kond: dicatat kondisinya (baik, rusak ringan, rusak berat).
     hitung: jumlahnya ikut "unit" kelompok (buku, persediaan, dan hak dihitung sendiri, jadi tidak dicampur dengan unit peralatan).
     dok: punya dokumen kepemilikan, tanggal dan harga perolehan (masuk rekap sertifikat). merek: punya isian merek atau tipe. tempat: punya isian letak barang (kolom lokasi).
     peta: punya titik koordinat (kolom latitude dan longitude) untuk barang tidak bergerak.
     fungsi, isi, cara: tiga teks penjelasan; fph: contoh isian fungsi; mph: contoh isian merek. */
  var LIST = [
    { k: 'tanah', g: 'tetap', judul: 'Tanah', tab: 'Tanah', kata: 'tanah', satuan: 'bidang', seluruh: true, lahan: true, kond: false, hitung: true, dok: true, merek: false, tempat: false, peta: true,
      nama: 'Nama atau letak tanah', ph: 'mis. Tanah kampus 1 Gombong', nilai: 'Nilai tercatat seluruhnya (Rp)', jumlah: 'Jumlah bidang tanah (tersebar)', luas: 'Luas seluruhnya (m²)', lokasi: 'mis. Desa Semanding, Gombong',
      fungsi: 'Lahan tempat gedung, halaman, dan kegiatan AUM berdiri. Dasar kepemilikan AUM, jadi tiap bidang dicatat bersama sertifikatnya.',
      isi: 'Tanah milik, tanah wakaf, tanah hak guna bangunan atau hak pakai, baik yang sudah dibangun maupun lahan kosong, parkir, kebun, dan lapangan.',
      cara: 'Satu catatan untuk satu bidang atau satu sertifikat. Nilai diisi seluruhnya, bukan per m². Luas dalam m². Titik koordinat boleh diisi dari Google Maps.',
      fph: 'mis. Lokasi gedung kuliah, lapangan upacara, dan parkir' },
    { k: 'bangunan', g: 'tetap', judul: 'Bangunan', tab: 'Bangunan', kata: 'bangunan', satuan: 'bangunan', seluruh: true, lahan: true, kond: true, hitung: true, dok: true, merek: false, tempat: false, peta: true,
      nama: 'Nama bangunan', ph: 'mis. Gedung kuliah A, ruang kelas, asrama, masjid', nilai: 'Nilai tercatat seluruhnya (Rp)', jumlah: 'Jumlah bangunan', luas: 'Luas bangunan (m²)', lokasi: 'mis. Kampus 1 Gombong, lantai 2',
      fungsi: 'Gedung dan ruang tempat layanan AUM dijalankan: ruang kelas, kantor, ruang rawat, masjid, asrama, gudang.',
      isi: 'Gedung, ruang kelas, kantor, rumah sakit atau klinik, masjid dan musala, asrama, gudang, rumah dinas, toko.',
      cara: 'Satu catatan untuk satu gedung. Nilai diisi seluruhnya (harga bangun atau nilai taksiran). Luas = luas lantai (m²). Kondisi dicatat. Titik koordinat gedung boleh diisi.',
      fph: 'mis. Ruang kuliah dan laboratorium, lantai 1 sampai 3' },
    { k: 'jaringan', g: 'tetap', judul: 'Jalan, jembatan, dan jaringan', tab: 'Jalan dan jaringan', kata: 'jalan atau jaringan', satuan: 'paket', seluruh: true, lahan: true, kond: true, hitung: true, dok: false, merek: false, tempat: false, peta: true,
      nama: 'Nama jalan, jembatan, atau jaringan', ph: 'mis. jalan lingkungan, pagar keliling, instalasi listrik, jaringan air bersih, jaringan internet', nilai: 'Nilai tercatat seluruhnya (Rp)', jumlah: 'Jumlah (paket atau ruas)', luas: 'Luas (m²), bila ada', lokasi: 'mis. Kampus 1 Gombong, sisi barat',
      fungsi: 'Prasarana yang menunjang bangunan dan lahan: akses jalan, pagar, listrik, air, dan jaringan internet.',
      isi: 'Jalan lingkungan, jembatan, pagar keliling, saluran air dan drainase, instalasi listrik, jaringan air bersih, jaringan internet dan telepon.',
      cara: 'Satu catatan untuk satu paket atau ruas. Nilai diisi seluruhnya. Kondisi dicatat. Titik koordinat boleh diisi satu titik, mis. awal ruas.',
      fph: 'mis. Akses jalan ke gedung utama dan pagar sisi barat' },
    { k: 'kendaraan', g: 'gerak', judul: 'Kendaraan', tab: 'Kendaraan', kata: 'kendaraan', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true, dok: false, merek: true, tempat: true,
      nama: 'Jenis kendaraan', ph: 'mis. Bus, minibus, ambulans, sepeda motor', nilai: 'Nilai per unit (Rp)', jumlah: 'Jumlah (unit)', mph: 'mis. Toyota Hiace 2019, nopol AA 1234 XY',
      fungsi: 'Sarana angkut layanan AUM: antar-jemput, ambulans, kendaraan operasional, dan pengiriman barang.',
      isi: 'Bus, minibus, mobil operasional, ambulans, mobil jenazah, truk, pikap, sepeda motor.',
      cara: 'Nilai per unit x jumlah. Bila tahun atau tipenya berbeda, catat terpisah supaya nilainya tepat. Nomor polisi cukup di kolom merek dan tipe.',
      fph: 'mis. Antar-jemput mahasiswa, layanan ambulans' },
    { k: 'mesin', g: 'gerak', judul: 'Mesin dan peralatan', tab: 'Mesin dan peralatan', kata: 'mesin atau peralatan', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true, dok: false, merek: true, tempat: true,
      nama: 'Nama mesin atau peralatan', ph: 'mis. genset, pompa air, mesin jahit, alat berat', nilai: 'Nilai per unit (Rp)', jumlah: 'Jumlah (unit)', mph: 'mis. Genset Honda 5 kVA',
      fungsi: 'Peralatan yang menggerakkan atau menunjang layanan dan produksi: listrik cadangan, pompa, alat bengkel, mesin usaha.',
      isi: 'Genset, pompa air, mesin jahit, mesin produksi, alat bengkel, alat berat, mesin pendingin.',
      cara: 'Nilai per unit x jumlah. Kondisi dicatat.',
      fph: 'mis. Listrik cadangan saat padam, pengolahan produk usaha' },
    { k: 'elektronik', g: 'gerak', judul: 'Elektronik dan komputer', tab: 'Elektronik', kata: 'barang elektronik', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true, dok: false, merek: true, tempat: true,
      nama: 'Nama barang elektronik', ph: 'mis. laptop, proyektor, AC, CCTV, server', nilai: 'Nilai per unit (Rp)', jumlah: 'Jumlah (unit)', mph: 'mis. Laptop ASUS Vivobook 14',
      fungsi: 'Perangkat untuk administrasi, belajar-mengajar, layanan, dan keamanan.',
      isi: 'Komputer, laptop, server, printer, proyektor, AC, CCTV, televisi, perangkat jaringan.',
      cara: 'Nilai per unit x jumlah. Kondisi dicatat.',
      fph: 'mis. Praktikum komputer, presentasi di ruang kuliah' },
    { k: 'mebel', g: 'gerak', judul: 'Mebel dan perlengkapan', tab: 'Mebel', kata: 'mebel', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true, dok: false, merek: true, tempat: true,
      nama: 'Nama mebel atau perlengkapan', ph: 'mis. meja, kursi, lemari arsip, papan tulis', nilai: 'Nilai per unit (Rp)', jumlah: 'Jumlah (unit)', mph: 'mis. Kursi lipat besi',
      fungsi: 'Perabot tempat belajar, bekerja, beristirahat, dan melayani.',
      isi: 'Meja, kursi, lemari arsip, papan tulis, rak, tempat tidur asrama, sofa.',
      cara: 'Nilai per unit x jumlah. Kondisi dicatat.',
      fph: 'mis. Perabot ruang kelas 3A' },
    { k: 'medis', g: 'gerak', judul: 'Alat kesehatan dan laboratorium', tab: 'Alat kesehatan', kata: 'alat kesehatan atau laboratorium', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true, dok: false, merek: true, tempat: true,
      nama: 'Nama alat', ph: 'mis. tempat tidur pasien, USG, mikroskop, alat praktikum', nilai: 'Nilai per unit (Rp)', jumlah: 'Jumlah (unit)', mph: 'mis. USG Mindray DC-70',
      fungsi: 'Alat untuk layanan kesehatan, pemeriksaan, dan praktikum.',
      isi: 'Tempat tidur pasien, USG, EKG, ventilator, mikroskop, alat laboratorium dan praktikum, alat gigi.',
      cara: 'Nilai per unit x jumlah. Kondisi dicatat.',
      fph: 'mis. Pemeriksaan kandungan di poli, praktikum anatomi' },
    { k: 'buku', g: 'gerak', judul: 'Buku dan koleksi', tab: 'Buku', kata: 'buku atau koleksi', satuan: 'eksemplar', seluruh: false, lahan: false, kond: false, hitung: false, dok: false, merek: false, tempat: true,
      nama: 'Judul atau jenis koleksi', ph: 'mis. buku perpustakaan, jurnal, kitab, Al-Qur’an', nilai: 'Nilai per eksemplar (Rp)', jumlah: 'Jumlah (eksemplar)',
      fungsi: 'Sumber belajar, rujukan, dan bacaan pengguna AUM.',
      isi: 'Buku perpustakaan, jurnal, kitab, Al-Qur’an, koleksi referensi.',
      cara: 'Dihitung dalam eksemplar, terpisah dari unit peralatan. Kondisi tidak dicatat.',
      fph: 'mis. Perpustakaan pusat, koleksi rujukan mahasiswa' },
    { k: 'barang', g: 'gerak', judul: 'Barang lainnya', tab: 'Barang lainnya', kata: 'barang lainnya', satuan: 'unit', seluruh: false, lahan: false, kond: true, hitung: true, dok: false, merek: true, tempat: true,
      nama: 'Nama barang', ph: 'mis. peralatan dapur, alat olahraga, alat musik', nilai: 'Nilai per unit (Rp)', jumlah: 'Jumlah (unit)', mph: 'mis. Set alat musik rebana',
      fungsi: 'Barang pendukung yang tidak termasuk jenis di atas.',
      isi: 'Peralatan dapur dan kantin, alat olahraga, alat musik, perlengkapan ibadah, seragam.',
      cara: 'Nilai per unit x jumlah. Kondisi dicatat.',
      fph: 'mis. Kegiatan olahraga siswa, dapur kantin' },
    { k: 'takberwujud', g: 'lain', judul: 'Aset tak berwujud', tab: 'Tak berwujud', kata: 'aset tak berwujud', satuan: 'hak', seluruh: true, lahan: false, kond: false, hitung: false, dok: false, merek: false, tempat: false,
      nama: 'Nama hak, lisensi, atau perangkat lunak', ph: 'mis. lisensi perangkat lunak, sistem informasi, hak cipta, merek, hak sewa', nilai: 'Nilai tercatat seluruhnya (Rp)', jumlah: 'Jumlah (lisensi atau hak)',
      fungsi: 'Hak atau program yang dipakai AUM tetapi tidak berbentuk barang.',
      isi: 'Lisensi perangkat lunak, sistem informasi, hak cipta, merek dagang, izin operasional, hak sewa jangka panjang.',
      cara: 'Nilai diisi seluruhnya: harga lisensi atau biaya pengembangan.',
      fph: 'mis. Sistem informasi akademik, lisensi antivirus' },
    { k: 'kdp', g: 'lain', judul: 'Konstruksi dalam pengerjaan', tab: 'Dalam pengerjaan', kata: 'pekerjaan konstruksi', satuan: 'pekerjaan', seluruh: true, lahan: true, kond: false, hitung: false, dok: false, merek: false, tempat: false,
      nama: 'Nama pekerjaan atau bangunan', ph: 'mis. pembangunan gedung lantai 3, renovasi masjid', nilai: 'Biaya yang sudah dikeluarkan (Rp)', jumlah: 'Jumlah pekerjaan', luas: 'Luas rencana (m²), bila ada', lokasi: 'mis. Kampus 2 Gombong',
      fungsi: 'Pekerjaan bangunan atau jaringan yang belum selesai. Setelah selesai, pindahkan ke Bangunan atau Jalan dan jaringan.',
      isi: 'Pembangunan gedung baru, renovasi besar, perluasan masjid atau ruang kelas yang masih berjalan.',
      cara: 'Nilai = biaya yang sudah dikeluarkan sampai saat dicatat.',
      fph: 'mis. Tambahan ruang rawat inap lantai 3' },
    { k: 'persediaan', g: 'lain', judul: 'Persediaan', tab: 'Persediaan', kata: 'persediaan', satuan: 'unit', seluruh: false, lahan: false, kond: false, hitung: false, dok: false, merek: false, tempat: true,
      nama: 'Nama persediaan', ph: 'mis. obat dan alat habis pakai, alat tulis, bahan praktikum, bahan makanan', nilai: 'Nilai per unit (Rp)', jumlah: 'Jumlah (unit)',
      fungsi: 'Barang habis pakai yang disimpan untuk dipakai atau dijual.',
      isi: 'Obat dan alat habis pakai, alat tulis, bahan praktikum, bahan makanan, barang dagangan toko.',
      cara: 'Nilai per unit x jumlah (sisa stok saat dicatat). Kondisi tidak dicatat.',
      fph: 'mis. Bahan praktikum semester ganjil' }
  ];

  var J = {}, GM = {};
  LIST.forEach(function (j) { J[j.k] = j; });
  G.forEach(function (g) { GM[g.k] = g; g.jenis = LIST.filter(function (j) { return j.g === g.k; }); });

  /* nilai satu catatan aset: jenis "seluruh" = nilai seluruhnya, lainnya = nilai per unit x jumlah */
  function total(a) {
    var x = Number(a && a.nilai) || 0, j = J[a && a.jenis];
    return j && j.seluruh ? x : x * (Number(a && a.jumlah) || 0);
  }

  /* dokumen yang boleh dipilih untuk satu jenis */
  function dokUntuk(jenis) {
    return jenis === 'bangunan' ? DOK.filter(function (d) { return DOK_BANGUNAN.indexOf(d.k) >= 0; }) : DOK.filter(function (d) { return d.k !== 'pbg'; });
  }

  /* Daftar isian dokumen yang belum terisi pada satu tanah atau bangunan (kosong = lengkap).
     Wajib: jenis dokumen, nomor dokumen (kecuali "belum bersertifikat"), atas nama, tanggal atau tahun perolehan, tempat simpan, luas, dan lokasi.
     Harga perolehan tidak wajib (tanah wakaf tidak dibeli); masa berlaku tidak wajib. */
  function kurang(a) {
    var m = [];
    if (!a) return m;
    function ada(x) { return x != null && String(x).trim() !== ''; }
    if (!ada(a.jenis_dokumen)) m.push('jenis dokumen');
    if (a.jenis_dokumen !== 'belum' && !ada(a.no_dokumen)) m.push('nomor dokumen');
    if (!ada(a.atas_nama)) m.push('atas nama');
    if (!ada(a.tgl_perolehan) && !ada(a.tahun_beli)) m.push('tanggal perolehan');
    if (!ada(a.penyimpanan)) m.push('tempat simpan');
    if (!(Number(a.luas_m2) > 0)) m.push('luas');
    if (!ada(a.lokasi)) m.push('lokasi');
    return m;
  }

  /* Titik koordinat barang tidak bergerak: kolom latitude (garis lintang) dan longitude (garis bujur), derajat desimal.
     Boleh kosong; bila diisi harus lengkap berpasangan. Isian di formulir satu kolom, mis. "-7.6050, 109.5100" (salinan dari Google Maps). */
  function d6(x) { return String(Math.round(Number(x) * 1e6) / 1e6); }
  function koorAda(a) {
    return !!a && a.latitude != null && a.longitude != null && String(a.latitude).trim() !== '' && String(a.longitude).trim() !== '' &&
      isFinite(Number(a.latitude)) && isFinite(Number(a.longitude));
  }
  function koorTeks(a) { return koorAda(a) ? d6(a.latitude) + ', ' + d6(a.longitude) : ''; }
  /* Tautan Google Maps. Isinya hanya angka, jadi aman dipasang di href. */
  function petaUrl(a) { return koorAda(a) ? 'https://www.google.com/maps?q=' + d6(a.latitude) + ',' + d6(a.longitude) : ''; }
  var KOOR_CONTOH = 'Tulis dua angka dipisah koma, garis lintang lebih dulu lalu garis bujur, mis. -7.6050, 109.5100.';
  /* Membaca isian koordinat. Menerima "-7.6050, 109.5100", "-7,6050 109,5100", atau "-7.6050; 109.5100" (titik atau koma desimal, tanda ° dibuang).
     Hasil: {kosong:true} bila kosong, {err:'pesan'} bila salah, {lat, lng} dibulatkan enam desimal. */
  function bacaKoor(teks) {
    var t = String(teks == null ? '' : teks).replace(/−/g, '-').replace(/°/g, '').trim();
    if (!t) return { kosong: true };
    var a, angka = /^-?\d+(?:[.,]\d+)?$/, koma = (t.match(/,/g) || []).length;
    /* titik koma memisahkan dua angka; tanpa titik koma, satu koma memisahkan keduanya; selain itu spasi yang memisahkan dan koma berarti desimal */
    if (t.indexOf(';') >= 0) a = t.split(';').map(function (x) { return x.trim(); });
    else if (koma === 1) a = t.split(',').map(function (x) { return x.trim(); });
    else { a = t.split(/\s+/); if (a.length === 2) a[0] = a[0].replace(/,$/, ''); }
    if (!a || a.length !== 2 || !angka.test(a[0]) || !angka.test(a[1])) return { err: 'Titik koordinat tidak terbaca. ' + KOOR_CONTOH };
    var lat = Number(a[0].replace(',', '.')), lng = Number(a[1].replace(',', '.'));
    if (!(Math.abs(lat) <= 90)) return { err: 'Garis lintang harus antara -90 dan 90. ' + KOOR_CONTOH };
    if (!(Math.abs(lng) <= 180)) return { err: 'Garis bujur harus antara -180 dan 180. ' + KOOR_CONTOH };
    return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
  }

  /* Semua teks penjelasan ditulis untuk AUM. Menu Aset di panel PRM dan ORTOM memakai teks yang sama dengan kata AUM diganti PRM atau ORTOM. */
  function sebut(t, label) { return label && label !== 'AUM' ? String(t == null ? '' : t).replace(/\bAUM\b/g, label) : t; }
  /* Contoh isian dan teks penjelasan untuk PRM dan ORTOM. Teks asli ditulis untuk AUM (kampus, rumah sakit, sekolah), jadi tiap jenis yang contohnya khas AUM
     diganti contoh umum organisasi (masjid, kantor, aula, pengajian). Kunci: ph (contoh nama), lokasi, fph (contoh fungsi), mph (contoh merek), tempat (contoh "Ditempatkan di"),
     fungsi, isi, cara (teks penjelasan). Kunci yang tidak ada di sini memakai teks asli dengan kata AUM diganti PRM atau ORTOM. Hanya teks bantu, tidak ikut disimpan. */
  var UMUM = {
    tanah: { ph: 'mis. Tanah masjid, tanah kantor, tanah wakaf pemakaman', lokasi: 'mis. Desa Semanding, Gombong', fph: 'mis. Lahan masjid, halaman kantor, dan lapangan kegiatan' },
    bangunan: { ph: 'mis. Masjid, kantor, aula pertemuan, gudang', lokasi: 'mis. Dusun Semanding, lantai 1', fph: 'mis. Tempat ibadah, rapat, dan pengajian',
      fungsi: 'Gedung dan ruang tempat kegiatan AUM dijalankan: masjid, kantor, aula, ruang pertemuan, gudang.',
      isi: 'Masjid dan musala, kantor, aula, ruang pertemuan, gedung TPA atau pendidikan, gudang, rumah dinas, toko.' },
    jaringan: { lokasi: 'mis. Masjid Al-Ikhlas, sisi barat', fph: 'mis. Akses jalan ke masjid dan pagar sisi barat',
      ph: 'mis. jalan lingkungan, pagar keliling, instalasi listrik, jaringan air bersih',
      fungsi: 'Prasarana yang menunjang bangunan dan lahan: akses jalan, pagar, listrik, dan air.',
      isi: 'Jalan lingkungan, jembatan, pagar keliling, saluran air dan drainase, instalasi listrik, jaringan air bersih.' },
    kendaraan: { ph: 'mis. Mobil operasional, mobil jenazah, sepeda motor', mph: 'mis. Honda Beat 2021, nopol AA 1234 XY', fph: 'mis. Kegiatan dakwah keliling, layanan jenazah',
      fungsi: 'Sarana angkut kegiatan dan layanan AUM: operasional, ambulans, kendaraan dakwah, dan pengiriman barang.',
      isi: 'Mobil operasional, ambulans, mobil jenazah, pikap, sepeda motor, mobil dakwah.' },
    mesin: { ph: 'mis. genset, pompa air, mesin pemotong rumput, mesin jahit', fph: 'mis. Listrik cadangan saat padam, pompa air masjid',
      fungsi: 'Peralatan yang menunjang kegiatan dan layanan: listrik cadangan, pompa air, alat kebersihan, mesin usaha.',
      isi: 'Genset, pompa air, mesin jahit, mesin pemotong rumput, mesin usaha kecil, alat bengkel.' },
    elektronik: { ph: 'mis. laptop, proyektor, sound system, CCTV, printer', fph: 'mis. Administrasi kantor, sound system pengajian',
      fungsi: 'Perangkat untuk administrasi, kegiatan, pengajian, dan keamanan.',
      isi: 'Komputer, laptop, printer, proyektor, sound system, AC, CCTV, televisi.' },
    mebel: { ph: 'mis. meja, kursi, lemari arsip, karpet, rak', fph: 'mis. Perabot ruang rapat',
      fungsi: 'Perabot tempat bekerja, rapat, beribadah, dan melayani.',
      isi: 'Meja, kursi, lemari arsip, rak, karpet, tikar, papan tulis.' },
    medis: { ph: 'mis. tensimeter, timbangan, kursi roda, kotak P3K', mph: 'mis. Tensimeter digital Omron', fph: 'mis. Layanan kesehatan warga, pemeriksaan di posyandu',
      fungsi: 'Alat untuk kegiatan kesehatan dan sosial: pemeriksaan dasar, posyandu, dan pertolongan pertama.',
      isi: 'Tensimeter, timbangan, kursi roda, tongkat, kotak P3K, alat pemeriksaan dasar.' },
    buku: { ph: 'mis. buku pengajian, kitab, Al-Qur’an, buku perpustakaan masjid', fph: 'mis. Perpustakaan masjid, bahan pengajian',
      fungsi: 'Sumber belajar, rujukan, dan bacaan jamaah.',
      isi: 'Buku pengajian, kitab, Al-Qur’an, buku perpustakaan masjid, koleksi rujukan.' },
    barang: { ph: 'mis. peralatan dapur, alat olahraga, alat musik, perlengkapan ibadah', fph: 'mis. Kegiatan olahraga pemuda, dapur acara',
      isi: 'Peralatan dapur, alat olahraga, alat musik, perlengkapan ibadah, seragam, perlengkapan acara.' },
    takberwujud: { ph: 'mis. lisensi perangkat lunak, domain situs web, hak cipta, merek, hak sewa', fph: 'mis. Situs web organisasi, lisensi antivirus',
      isi: 'Lisensi perangkat lunak, domain dan situs web, hak cipta, merek, izin, hak sewa jangka panjang.' },
    kdp: { ph: 'mis. pembangunan aula, renovasi masjid', lokasi: 'mis. Dusun Semanding', fph: 'mis. Pembangunan aula lantai 2',
      isi: 'Pembangunan gedung baru, renovasi besar, perluasan masjid atau aula yang masih berjalan.' },
    persediaan: { ph: 'mis. alat tulis, bahan konsumsi acara, barang dagangan, bahan kegiatan', fph: 'mis. Bahan kegiatan Ramadan',
      isi: 'Alat tulis, bahan konsumsi acara, bahan kegiatan, barang dagangan, perlengkapan habis pakai.' }
  };
  var TEMPAT_UMUM = 'mis. Ruang rapat, gudang, kantor', TEMPAT_AUM = 'mis. Ruang kelas 3A, gudang lantai 1';
  /* Satu teks untuk satu jenis. Label AUM memakai teks asli; PRM dan ORTOM memakai UMUM bila ada, kalau tidak teks asli dengan kata AUM diganti label. */
  function contoh(jenis, kunci, label) {
    var aum = !label || label === 'AUM', u = !aum && UMUM[jenis] && UMUM[jenis][kunci];
    if (kunci === 'tempat') return aum ? TEMPAT_AUM : TEMPAT_UMUM;
    return sebut(u || (J[jenis] || {})[kunci] || '', label);
  }

  /* Cara membaca dashboard Majelis (kartu "Cara membaca halaman ini"); satu tempat supaya teksnya tidak berbeda dari aturan di atas. */
  var CARA = [
    ['Empat kelompok', 'Tenaga dihitung dalam orang. Tiga kelompok barang dihitung dalam rupiah: barang tidak bergerak (tanah, bangunan, jalan dan jaringan), barang bergerak (kendaraan, mesin, elektronik, mebel, alat kesehatan, buku, barang lainnya), dan aset lainnya (aset tak berwujud, pekerjaan yang belum selesai, persediaan).'],
    ['Nilai aset', 'Jumlah nilai semua catatan barang, tidak termasuk tenaga. Tanah, bangunan, jalan dan jaringan, aset tak berwujud, dan konstruksi dalam pengerjaan diisi nilai seluruhnya; jenis lain dihitung nilai per unit x jumlah.'],
    ['Unit dan ukuran', 'Barang tidak bergerak diukur dengan luas (m²), bidang, dan jumlah bangunan. Barang bergerak dihitung dalam unit; buku dihitung eksemplar dan tidak dicampur ke unit peralatan.'],
    ['Fungsi tiap aset', 'Setiap catatan memuat fungsinya di AUM (dipakai untuk apa), merek atau tipe untuk barang bergerak, dan asal perolehan. Tekan Rincian pada tabel untuk melihatnya per AUM.'],
    ['Rekap sertifikat', 'Tab Rekap sertifikat menampilkan nomor sertifikat, luas, lokasi, titik koordinat (tautan ke peta), atas nama, tanggal dan harga perolehan, serta tempat penyimpanan semua tanah dan bangunan. Bisa diunduh sebagai CSV untuk Excel.'],
    ['Sumber data', 'Diisi oleh AUM masing-masing lewat menu Aset di panelnya. Halaman ini hanya untuk dilihat. AUM yang belum mengisi tetap tampil dengan angka kosong.']
  ];

  PCM.asetJenis = { G: G, LIST: LIST, J: J, GM: GM, TENAGA: TENAGA, TM: TM, tenagaUntuk: tenagaUntuk, tenagaJudul: tenagaJudul, tenagaKata: tenagaKata, TINGKAT: TINGKAT, total: total, DOK: DOK, DM: DM, ASAL: ASAL, AM: AM, dokUntuk: dokUntuk, kurang: kurang, CARA: CARA, sebut: sebut, contoh: contoh, koorAda: koorAda, koorTeks: koorTeks, petaUrl: petaUrl, bacaKoor: bacaKoor };
})();
