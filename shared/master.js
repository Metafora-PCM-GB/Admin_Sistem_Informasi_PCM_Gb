/* Daftar acuan yang sama dengan aplikasi Admin (admin/index.html): kelompok tujuan surat, jenis surat beserta isi
   bakunya, kode khusus, pokok masalah. Disalin apa adanya supaya surat dari halaman peran seragam dengan surat Admin.
   Daftar kategori keuangan dan bank/e-wallet ditambahkan di bawahnya. */
(function () {
  'use strict';
  var PCM = (window.PCM = window.PCM || {});
  const MASTER={
   'Persyarikatan':['PP Muhammadiyah','PWM Jawa Tengah','PDM Kebumen','PCM Sempor','PCM Kuwarasan','PCM Buayan','PCM Rowokele','PCM Karanganyar','PCM Puring','PCM Adimulyo','PCA Gombong'],
   'PRM':['PRM Semanding','PRM Kalitengah','PRM Gombong 1','PRM Gombong 2','PRM Klopogodo','PRM Semondo','PRM Wero','PRM Sidayu','PRM Kemukus','PRM Kedungpuji','PRM Wonokriyo','PRM Patemon','PRM Panjangsari','PRM Banjarsari','PRM Wonosigro'],
   'AUM':['RS PKU Muhammadiyah Gombong','RS PKU Muhammadiyah Amanah Sumpiuh','RS PKU Muhammadiyah Aghisna Kroya','RSU Aghisna Medika Sidareja','RSU Aisyiyah Purworejo','RSU Rizki Amalia Medika','Klinik Pratama Keluarga Sempor','Klinik Pratama PKU Tambak','UNIMUGO','SMA Muhammadiyah Gombong','SMP Muhammadiyah Gombong','SD Kreatif Muhammadiyah Gombong','MI Muhammadiyah Klopogodo','MI Muhammadiyah Kalitengah','MI Muhammadiyah Semondo','TK Kreatif Muhammadiyah Gombong','Ponpes Wiriosoedarmo','Ponpes Diponegoro Klopogodo','Ponpes Mujahidin Kalitengah','Pondok AmanahQU','BTM Lilis Nuryani','Surya Mart','Nururrohmah Mart','Lilis Nuryani Mart','Dapur MBG/SPPG Rowokele','Panti Asuhan Yatim Dhuafa'],
   'Ortom':['Aisyiyah','Pemuda Muhammadiyah','Nasyiatul Aisyiyah','IPM','IMM','Tapak Suci','Hizbul Wathan'],
   'Majelis':['Majelis Tarjih dan Tajdid','Majelis Tabligh','Majelis Pendidikan Tinggi Penelitian dan Pengembangan','Majelis Pendidikan Dasar Menengah dan Pendidikan Nonformal','Majelis Pembinaan Kader dan Sumber Daya Insani','Majelis Pembinaan Kesehatan Umum','Majelis Pembinaan Kesejahteraan Sosial','Majelis Ekonomi, Bisnis, dan Pariwisata','Majelis Pendayagunaan Wakaf','Majelis Pemberdayaan Masyarakat','Majelis Hukum dan Hak Asasi Manusia','Majelis Lingkungan Hidup','Majelis Pustaka dan Informasi','Lembaga Pengembangan Cabang/Ranting dan Pembinaan Masjid'],
   'Pemerintah':['Pemerintah Desa/Kelurahan','Kecamatan Gombong','Pemkab Kebumen','Instansi lain'],
   'Umum':['Perorangan','Perusahaan','Organisasi lain']
  };
  const TPL={
   'Undangan':{kode:'',masalah:'A',isi:'Sehubungan dengan [kegiatan], Pimpinan Cabang Muhammadiyah Gombong dengan ini mengundang Bapak/Ibu/Saudara/i untuk hadir dalam acara yang akan diselenggarakan pada :\n▪ Hari, Tanggal : [isi]\n▪ Waktu        : Pukul [isi] WIB\n▪ Tempat       : [isi]\n▪ Acara        : [isi]'},
   'Pemberitahuan':{kode:'',masalah:'A',isi:'Berkenaan akan dilaksanakannya [kegiatan] yang insya Allah akan dilaksanakan pada :\n▪ Hari/ tanggal : [isi]\n▪ Waktu         : Pukul [isi] WIB\n▪ Tempat        : [isi]\n\nMaka dengan ini kami Pimpinan Cabang Muhammadiyah Gombong memberitahukan kepada [tujuan] [isi pemberitahuan].\n\nDemikian pemberitahuan ini kami sampaikan. Atas perhatiannya kami sampaikan terima kasih.'},
   'Surat Edaran':{kode:'EDR',masalah:'A',isi:'Menindaklanjuti [surat rujukan, nomor, dan perihal]. Berdasarkan hal tersebut maka Pimpinan Cabang Muhammadiyah Gombong menyampaikan kepada [tujuan] dengan ketentuan sebagai berikut :\n1. [isi]\n2. [isi]\n3. [isi]\n\nDemikian edaran ini kami sampaikan. Atas perhatiannya kami haturkan terima kasih.'},
   'Himbauan':{kode:'HIM',masalah:'A',isi:'Berkenaan akan dilaksanakannya [kegiatan] yang insya Allah akan dilaksanakan pada :\n▪ Hari/ tanggal : [isi]\n▪ Waktu         : Pukul [isi] WIB - Selesai\n▪ Tempat        : [isi]\n\nMaka dengan ini kami Pimpinan Cabang Muhammadiyah Gombong menghimbau kepada [tujuan] untuk [isi himbauan].\n\nDemikian himbauan ini kami sampaikan. Atas perhatiannya kami sampaikan terima kasih.'},
   'Permohonan':{kode:'',masalah:'A',isi:'Sehubungan dengan akan dilaksanakannya [kegiatan] yang akan dilaksanakan pada :\n▪ Hari, Tanggal : [isi]\n▪ Waktu         : Pukul [isi] WIB – Selesai\n▪ Tempat        : [isi]\n\nMaka Pimpinan Cabang Muhammadiyah Gombong meminta kepada [tujuan] untuk berkenan [isi permohonan].\n\nDemikian permohonan ini kami sampaikan, atas terkabulnya permohonan kami haturkan terima kasih.'},
   'Balasan Surat':{kode:'',masalah:'A',isi:'Menindaklanjuti surat [pengirim] nomor [nomor surat] tentang [perihal]. Sehubungan dengan hal tersebut maka Pimpinan Cabang Muhammadiyah Gombong [jawaban].\n\nDemikian hal ini kami sampaikan. Atas perhatiannya kami ucapkan terima kasih.'},
   'Surat Tugas':{kode:'TGS',masalah:'D',judul:'SURAT TUGAS',isi:'Pimpinan Cabang Muhammadiyah Gombong, dengan ini memberikan tugas kepada :\n1. Nama    : [isi]\n   NBM     : [isi]\n   Jabatan : [isi]\n   No Wa   : [isi]\n   Tugas   : [isi]\n\nSurat tugas ini berlaku mulai tanggal [isi] sampai dengan [isi] dan dapat diperpanjang sesuai kebutuhan serta ketentuan yang berlaku.\n\nDemikian surat tugas ini disampaikan kepada yang bersangkutan untuk dilaksanakan sebagaimana mestinya.'},
   'Rekomendasi':{kode:'REK',masalah:'D',judul:'SURAT REKOMENDASI',isi:'Yang bertanda tangan di bawah ini:\nPimpinan Cabang Muhammadiyah Gombong\n\nMemberikan rekomendasi kepada saudara :\n▪ Nama               : [isi]\n▪ Tempat/ Tgl. Lahir : [isi]\n▪ Alamat             : [isi]\n▪ Jenis Kelamin      : [isi]\n▪ Asal AUM           : [isi]\n▪ Keperluan          : [isi]\n\nDemikian surat rekomendasi ini dibuat, dengan harapan bisa dipergunakan sebagaimana mestinya. Terima kasih.'},
   'Surat Keputusan (SK)':{kode:'KEP',masalah:'B',judul:'KEPUTUSAN PIMPINAN CABANG MUHAMMADIYAH GOMBONG',isi:'Pimpinan Cabang Muhammadiyah Gombong, setelah menimbang dan mengingat ketentuan yang berlaku,\n\nMEMUTUSKAN\nMenetapkan : [isi keputusan]\n\nKeputusan ini berlaku sejak tanggal ditetapkan.'},
   'Bebas':{kode:'',masalah:'A',isi:''}
  };
  const KODE_KHUSUS=[['','Surat biasa (tanpa kode)'],['QDH','QDH · Qaidah'],['PRN','PRN · Peraturan'],['PED','PED · Pedoman'],['KTN','KTN · Ketentuan Majelis'],['KEP','KEP · Keputusan'],['INS','INS · Instruksi'],['MLM','MLM · Maklumat'],['EDR','EDR · Edaran'],['PER','PER · Pernyataan'],['KET','KET · Keterangan'],['REK','REK · Rekomendasi'],['SRN','SRN · Seruan'],['HIM','HIM · Himbauan'],['KSA','KSA · Surat Kuasa'],['TGS','TGS · Surat Tugas']];
  const MASALAH=[['A','Umum dan Tata Usaha'],['B','Organisasi'],['C','Keuangan, Perlengkapan/Perbekalan'],['D','Personalia'],['E','Keagamaan, Dakwah/Tabligh, dan Penyiaran'],['F','Pendidikan, Penelitian, dan Latihan'],['G','Perekonomian'],['H','Kesehatan, Sosial dan Kemasyarakatan'],['I','Hukum, Perundang-Undangan, Hak Asasi Manusia'],['J','Hubungan Luar/Masyarakat'],['K','Wakaf, Zakat, Infak, dan Sedekah'],['L','Pemberdayaan Masyarakat'],['M','Kepustakaan, Informasi, dan Digitalisasi'],['N','Seni Budaya dan Olahraga'],['O','Lain-lain']];

  /* penandatangan surat. Nama atau NBM yang kosong dicetak titik-titik untuk diisi tangan; isi di sini bila sudah ada.
     Hanya Ketua dan Sekretaris yang punya gambar tanda tangan (kop-ttd-*.webp); yang lain dicetak sebagai kolom kosong bernama. */
  const PEJABAT = {
    ketua: ['Ketua', 'Ir. H. M. Yahya Fuad, SE.', '785 135'],
    wakil: ['Wakil Ketua', 'Widijantoro Triatmadji, S.Pd., M.M.', '883 818'],
    sek: ['Sekretaris', 'Muhammad Ramli, S.H.I., M.H.', '975 267'],
    wsek: ['Wakil Sekretaris', '', ''],
    bend: ['Bendahara', '', ''],
    wbend: ['Wakil Bendahara', '', '']
  };
  /* pilihan "Ditandatangani": [nilai tersimpan, tulisan di pilihan, siapa yang tercetak, dari kiri ke kanan].
     Nilai ketua dan wakil adalah bawaan lama (sudah tersimpan di surat yang terbit), jadi artinya tidak boleh berubah: Ketua atau Wakil Ketua bersama Sekretaris.
     Daftar yang sama dipakai aplikasi Admin (admin/index.html) dan fungsi database buat_surat_peran, ketiganya harus sama. */
  const TTD = [
    ['ketua', 'Ketua & Sekretaris', ['ketua', 'sek']],
    ['wakil', 'Wakil Ketua & Sekretaris', ['wakil', 'sek']],
    ['ketua+wsek', 'Ketua & Wakil Sekretaris', ['ketua', 'wsek']],
    ['wakil+wsek', 'Wakil Ketua & Wakil Sekretaris', ['wakil', 'wsek']],
    ['ketua+bend', 'Ketua & Bendahara', ['ketua', 'bend']],
    ['wakil+bend', 'Wakil Ketua & Bendahara', ['wakil', 'bend']],
    ['sek+bend', 'Sekretaris & Bendahara', ['sek', 'bend']],
    ['saja:ketua', 'Ketua saja', ['ketua']],
    ['saja:wakil', 'Wakil Ketua saja', ['wakil']],
    ['saja:sek', 'Sekretaris saja', ['sek']],
    ['saja:wsek', 'Wakil Sekretaris saja', ['wsek']],
    ['saja:bend', 'Bendahara saja', ['bend']],
    ['saja:wbend', 'Wakil Bendahara saja', ['wbend']]
  ];

  PCM.master = {
    MASTER: MASTER,
    KATS: Object.keys(MASTER),
    TPL: TPL,
    KODE_KHUSUS: KODE_KHUSUS,
    MASALAH: MASALAH,
    PEJABAT: PEJABAT,
    TTD: TTD,
    /* kategori keuangan seperti aplikasi Admin; sub-pilihan pemasukan Infak/SWO AUM = daftar AUM */
    KEU: {
      masuk: { 'Infak AUM': MASTER.AUM, 'SWO AUM': MASTER.AUM, 'Infak Umum': ['Dana share kegiatan', 'Infak personal', 'Lain-lain'], 'Piutang': [] },
      keluar: { 'Sekretariat': [], 'Majelis': MASTER.Majelis, 'Hutang': [], 'Lain-lain': [] }
    },
    BANK: ['BSI', 'BRI', 'BNI', 'BCA', 'Mandiri', 'BPD Jateng', 'Muamalat', 'BTM'],
    EWALLET: ['DANA', 'OVO', 'GoPay', 'ShopeePay', 'LinkAja'],
    tplSiap: false
  };

  /* Templat surat diatur Superadmin (tabel templat_surat, menu Templat Surat di aplikasi Admin). Daftar bawaan di atas dipakai bila tabel
     tak terbaca. TPL diubah di tempat (objek yang sama) supaya semua yang memegang acuan PCM.master.TPL ikut berubah. Templat yang
     dinonaktifkan (aktif:false) tidak muncul di pilihan Jenis surat, tetapi tetap ada supaya surat lama tetap tercetak dengan judulnya. */
  PCM.master.namaTpl = function () {
    return Object.keys(TPL).filter(function (n) { return TPL[n].aktif !== false; });
  };
  var tplJanji = null;
  PCM.master.muatTpl = function (segar) {
    if (tplJanji && !segar) return tplJanji;
    function selesai() { PCM.master.tplSiap = true; return TPL; }
    if (!PCM.data || !PCM.data.select) { return Promise.resolve(selesai()); }
    tplJanji = PCM.data.select('templat_surat', 'select=nama,kode,masalah,judul,isi,urut,aktif&order=urut.asc,nama.asc&limit=200').then(function (rows) {
      if (Array.isArray(rows) && rows.length) {
        var baru = {};
        rows.forEach(function (r) {
          if (!r || !r.nama) return;
          baru[r.nama] = { kode: r.kode || '', masalah: r.masalah || 'A', isi: r.isi || '', aktif: r.aktif !== false };
          if (r.judul) baru[r.nama].judul = r.judul;
        });
        if (!baru.Bebas) baru.Bebas = { kode: '', masalah: 'A', isi: '', aktif: true };
        Object.keys(TPL).forEach(function (k) { delete TPL[k]; });
        Object.keys(baru).forEach(function (k) { TPL[k] = baru[k]; });
      }
      return selesai();
    }, function () { tplJanji = null; return selesai(); });
    return tplJanji;
  };
})();
