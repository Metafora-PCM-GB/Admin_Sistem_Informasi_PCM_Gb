# Sistem Informasi PCM Gombong

Sistem informasi terpadu Pimpinan Cabang Muhammadiyah (PCM) Gombong: persuratan, keuangan, kegiatan unit, dan aset dalam satu aplikasi web dengan satu database. Setiap pengguna masuk lewat peran dan unitnya sendiri, dan hanya melihat data miliknya.

- Situs: <https://metafora-pcm-gb.github.io/Admin_Sistem_Informasi_PCM_Gb/>
- Repo: `Metafora-PCM-GB/admin_sistem_informasi_pcm_gb`
- Database: Supabase proyek `sekretariat-pcm-gombong` (ref `omxtiryjertxhigvmqvx`)
- Catatan rancangan dan riwayat tahap lengkap: [`RENCANA.md`](RENCANA.md)

## Isi

1. [Gambaran umum](#gambaran-umum)
2. [Tampilan](#tampilan)
3. [Peran dan panel](#peran-dan-panel)
4. [Fitur utama](#fitur-utama)
5. [Teknologi](#teknologi)
6. [Struktur folder](#struktur-folder)
7. [Database dan keamanan](#database-dan-keamanan)
8. [Akun dan login](#akun-dan-login)
9. [Menjalankan di komputer sendiri](#menjalankan-di-komputer-sendiri)
10. [Deploy](#deploy)
11. [Pengujian](#pengujian)
12. [Aturan saat mengubah kode](#aturan-saat-mengubah-kode)
13. [Batasan dan yang belum dikerjakan](#batasan-dan-yang-belum-dikerjakan)

## Gambaran umum

Sistem ini satu kesatuan: satu database, satu data surat, satu tampilan. Halaman awal meminta pengguna memilih peran, lalu form login muncul di halaman yang sama. Setelah masuk, pengguna diarahkan ke dashboard perannya. Superadmin (akun dengan `role = 'admin'`) memakai aplikasi Admin dan boleh membuka semua panel peran.

Aplikasi berupa situs statis (HTML, CSS, JavaScript tanpa proses build) yang berbicara langsung ke Supabase. Keamanan data dijaga oleh aturan Row Level Security (RLS) dan fungsi database, bukan oleh kode di browser.

## Tampilan

Tangkapan layar di bawah diambil pada 14 Desember 2026 dari versi terbaru (sampai Tahap 32). Aplikasi dijalankan dengan server tiruan dan data contoh, bukan data produksi, jadi nama, angka, dan surat yang tampil hanya contoh. Huruf pada gambar adalah huruf cadangan karena Google Fonts tidak dimuat di tempat gambar diambil; di situs hidup huruf memakai Cabin. Berkas gambar ada di [`docs/img/`](docs/img).

Warna aplikasi berjalan dari biru tua ke biru laut, tosca, lalu hijau di mode terang dan gelap. Mode gelap memakai permukaan netral dengan garis tipis. Tampilan HP memakai menu bawah lima ikon dan menu garis tiga.

### Masuk dan dashboard

![Halaman awal](docs/img/01-halaman-awal.webp)

*Halaman awal: pilih peran, lalu isi username atau email dan kata sandi.*

| Dashboard Sekretaris: arus surat, surat macet, surat masuk dan keluar terbaru | Aplikasi Admin (Superadmin): dropdown ke semua panel peran di menu samping |
| --- | --- |
| ![Dashboard Sekretaris](docs/img/02-sekretaris.webp) | ![Aplikasi Admin](docs/img/06-admin.webp) |

| Buat Surat: nomor otomatis dan pratinjau kertas surat resmi dengan QR | Panel PRM: kartu 15 unit, pilih satu untuk mulai bekerja |
| --- | --- |
| ![Buat Surat](docs/img/07-buat-surat.webp) | ![Panel PRM](docs/img/08-unit-prm.webp) |

### Keuangan

![Dashboard Bendahara](docs/img/03-bendahara.webp)

*Dashboard Bendahara: saldo kas, arus kas per bulan, ringkasan periode, dan Perjalanan saldo (garis saldo kas di akhir tiap hari).*

| Alur kas, mode terang: pemasukan dan pengeluaran sebagai dua daftar batang pada satu skala | Alur kas, mode gelap |
| --- | --- |
| ![Alur kas terang](docs/img/04-bendahara-alur-terang.webp) | ![Alur kas gelap](docs/img/05-bendahara-alur-gelap.webp) |

### Aset

| Menu Aset di PRM: nilai aset tercatat, kondisi barang, dan daftar per jenis | Formulir Tambah tanah: fungsi, lokasi, titik koordinat dari Google Maps |
| --- | --- |
| ![Aset PRM](docs/img/09-aset-prm.webp) | ![Formulir tanah](docs/img/10-form-tanah.webp) |

| Dashboard Aset AUM (akun Majelis induk, Majelis Pendayagunaan Wakaf, dan Superadmin) | Tab Rekap sertifikat: nomor, atas nama, luas, lokasi, koordinat, kelengkapan |
| --- | --- |
| ![Aset AUM](docs/img/11-aset-aum.webp) | ![Rekap sertifikat](docs/img/12-rekap-sertifikat.webp) |

### Mode gelap dan HP

![Mode gelap](docs/img/13-gelap-sekretaris.webp)

*Mode gelap (dashboard Sekretaris). Terang dan gelap berlaku di semua panel.*

| Sekretaris | Bendahara: Perjalanan saldo | Bendahara: Alur kas, gelap | Aset PRM | Aset AUM |
| --- | --- | --- | --- | --- |
| ![Sekretaris di HP](docs/img/14-hp-sekretaris.webp) | ![Bendahara saldo di HP](docs/img/15-hp-bendahara-saldo.webp) | ![Bendahara alur kas gelap di HP](docs/img/16-hp-bendahara-alur-gelap.webp) | ![Aset PRM di HP](docs/img/17-hp-aset-prm.webp) | ![Aset AUM di HP](docs/img/18-hp-aset-wakaf.webp) |

## Peran dan panel

| Peran | Folder | Untuk siapa | Isi utama |
| --- | --- | --- | --- |
| Superadmin | `admin/` | Pimpinan dan pengelola sistem | Aplikasi Admin penuh: surat masuk dan keluar, ACC, tracking, laporan, keuangan, templat surat, pengaturan, reset kata sandi, inventaris PCM. Menu samping memuat dropdown ke semua panel peran. |
| Sekretaris | `sekretaris/` | Sekretariat PCM | Buat Surat, Surat Masuk (catat, lihat scan, unduh Excel, lembar disposisi), Surat Keluar (unduh Excel), Jadwal Rapat, Notulensi (cetak), Arsip Dokumen, Aset Kantor (inventaris kantor dan aset atas nama PCM Gombong, unduh Excel dan PDF), Kas Bon |
| Bendahara | `bendahara/` | Bendahara PCM | Dashboard keuangan, Pemasukan, Pengeluaran (dengan anggaran tahunan), Nota dan Riwayat (lima tab: Buku kas, Setoran AUM, Nota, Piutang dan hutang, Pencocokan; kunci periode), Aset (hanya lihat, unduh Excel dan PDF), Kas Bon (kas bon dan permohonan dana), koreksi uraian, kwitansi PDF, unduhan Excel dan PDF nota |
| Majelis | `majelis/` | 13 majelis dan lembaga | Dashboard unit, Buat Surat, Sejarah, Profil, Struktur, Agenda, Kegiatan, Dokumentasi, Kas Bon. Akun Majelis induk dan Majelis Pendayagunaan Wakaf juga punya dashboard Aset AUM (majelis lain tidak). Hanya Majelis Pendayagunaan Wakaf yang punya menu Tambah Aset, paling bawah di menunya. |
| PRM | `prm/` | 15 Pimpinan Ranting | Sama dengan Majelis, ditambah menu Aset dan daftar tenaga dan pegawai per orang |
| ORTOM | `ortom/` | 7 organisasi otonom | Sama dengan Majelis, ditambah menu Aset (tanpa daftar tenaga dan pegawai) |
| AUM | `aum/` | 26 amal usaha | Sama dengan PRM, ditambah daftar tenaga per orang menurut jenis AUM, siswa per tingkat (sekolah), serta mahasiswa dan alumni (kampus) di menu Aset |

Setiap peran punya satu akun induk yang membawahi semua unit sejenis, dan setiap unit punya akun sendiri yang hanya terikat ke unitnya.

## Fitur utama

**Persuratan**
- Surat masuk dan surat keluar tersimpan bersama untuk semua peran.
- Buat Surat sama di semua peran: 10 jenis templat dengan kertas surat resmi (kop, basmalah, tanda tangan, stempel, footer), penomoran otomatis, 13 pilihan penandatangan, draf tersimpan di browser.
- Alur surat keluar: draf, revisi, ACC (Superadmin atau Sekretaris untuk surat sendiri), nomor terbit saat ACC, QR validasi dan halaman verifikasi publik (`verifikasi.html`), ekspedisi dengan resi, arsip, dan riwayat audit.
- Templat surat diatur Superadmin. Notifikasi lewat lonceng di aplikasi Admin dan bot Telegram.
- Pembaca surat berbasis AI (fungsi server `baca-surat`) untuk mengisi data dari foto scan.
- Sekretaris bisa mengunduh Excel surat masuk atau surat keluar per tahun dan bulan (satu lembar data yang bisa disaring, satu lembar Ringkasan berumus) sebagai buku agenda. Tiap surat masuk punya tombol Lembar disposisi: formulir satu halaman A4 berkop (nomor agenda, asal, sifat, diteruskan kepada, batas waktu, tanda tangan Ketua) untuk dicetak atau disimpan sebagai PDF. Lembar ini hanya formulir cetak, bukan alur disposisi di aplikasi. Notulensi rapat bisa dicetak berkop lewat tombol Cetak notulensi (cetak atau Simpan PDF dari dialog cetak peramban).

**Keuangan**
- Pemasukan dan pengeluaran dicatat lewat fungsi database. Transaksi tidak bisa diubah, hanya dibatalkan dengan alasan lalu dicatat ulang.
- Dashboard periode dengan diagram Alur kas (pemasukan dan pengeluaran sebagai dua daftar batang pada satu skala) dan Perjalanan saldo (garis saldo kas harian), tunai dan transfer per bank atau e-wallet, Setoran AUM (Infak dan SWO), nota foto atau PDF.
- Kas bon dan permohonan dana dari semua peran, disetujui dan dicairkan Bendahara lewat menu Kas Bon (tidak lagi di Riwayat).
- Menu Aset di Bendahara hanya untuk melihat barang kantor dan aset PCM Gombong serta mengunduh Excel dan PDF; datanya dikelola Sekretaris, dan database hanya mengizinkan Bendahara membaca.
- Pemilih tahun di Pemasukan, Pengeluaran, dan Riwayat berisi daftar tetap dari tahun transaksi paling awal sampai tahun depan.
- Unduhan Excel keuangan (ringkasan, buku kas, pemasukan, pengeluaran, kas bon) dan PDF gabungan nota.

**Unit (Majelis, PRM, ORTOM, AUM)**
- Dashboard awal berisi kartu unit; setelah satu unit dipilih kartu disembunyikan dan dashboard fokus ke unit itu (judul "Dashboard <nama unit>", tombol Ganti untuk memilih lagi). Lalu profil, sejarah, struktur, agenda, kegiatan terdekat dan terlaksana, dokumentasi foto atau PDF.
- Surat dari unit otomatis memakai nama unit sebagai pengirim.

**Aset**
- Menu Aset ada di AUM, PRM, dan ORTOM. Mencatat 13 jenis aset dalam tiga kelompok: tidak bergerak (tanah, bangunan, jalan dan jaringan), bergerak (kendaraan, mesin dan peralatan, elektronik dan komputer, mebel, alat kesehatan dan laboratorium, buku dan koleksi, barang lainnya), dan aset lainnya (tak berwujud, konstruksi dalam pengerjaan, persediaan).
- Tiap catatan memuat fungsi, merek, asal dan tanggal perolehan, harga perolehan, lokasi, dan untuk tanah dan bangunan dokumen kepemilikan (jenis, nomor, NIB, atas nama, masa berlaku, tempat penyimpanan) serta titik koordinat yang tertaut ke Google Maps.
- Tab Ringkasan, daftar per jenis, dan Sertifikat. Unit yang punya tenaga juga punya tab Tenaga: tiap orang dicatat sendiri dengan nama, bidang atau jabatan, usia (tahun), masa kerja (tahun), dan aktif atau tidaknya di Muhammadiyah. Jenis tenaga mengikuti unit: AUM Pendidikan (guru atau dosen, karyawan, tenaga IT, tenaga tambahan), AUM Kesehatan (dokter, dokter spesialis, perawat, karyawan, tenaga IT, tenaga tambahan), AUM Ekonomi, AUM Sosial, dan semua PRM (tenaga dan pegawai). Ringkasan menampilkan total tenaga, jumlah aktif Muhammadiyah, serta rata-rata usia dan masa kerja. Sekolah mencatat siswa per tingkat atau kelas; kampus mencatat mahasiswa per program studi dan alumni. Usia dan masa kerja berupa angka tahun yang diisi tangan, jadi perlu diperbarui tiap tahun.
- Menu Tambah Aset khusus Majelis Pendayagunaan Wakaf (paling bawah di menunya) berisi isian yang sama dengan menu Aset unit lain, tanpa tenaga. Akun Majelis induk dan Superadmin membukanya setelah memilih kartu Majelis Pendayagunaan Wakaf. Majelis lain tidak punya menu ini dan database menolak penyimpanan aset dari majelis selain Wakaf.
- Dashboard Aset AUM (khusus akun Majelis induk, Majelis Pendayagunaan Wakaf, dan Superadmin) menampilkan nilai aset seluruh 26 AUM: kartu total, komposisi per jenis, kondisi, peringkat, tabel 26 AUM, jendela Rincian, dan Rekap sertifikat dengan unduhan CSV. Superadmin membukanya langsung dari grup AUM di aplikasi Admin (menu Aset AUM), tanpa lewat panel Majelis. Aset PRM dan ORTOM tidak ikut dashboard ini. Dashboard hanya menampilkan jumlah tenaga (total, aktif Muhammadiyah, per jenis) dan siswa, tanpa nama orang.
- Acuan pembagian: KUHPerdata pasal 504 sampai 518, Permendagri 108/2016, dan PMK 109/PMK.06/2009.
- Menu Aset Kantor di panel Sekretaris mencatat dua hal: Inventaris kantor (barang milik kantor PCM: nama, jumlah, kondisi, tahun, asal pengadaan, nilai satuan, lokasi) dan Aset PCM (hanya aset berpemilik "PCM Gombong": tanah, bangunan, kendaraan, dan lainnya, dengan nilai tanah dihitung luas dikali nilai per meter persegi). Sekretaris bisa menambah, mengubah, menghapus, dan mengunduh Excel keduanya. Tombol Unduh PDF membuat daftar inventaris dan aset siap cetak (A4, kop surat lengkap dengan logo, alamat dan kontak PCM Gombong, total nilai, kolom tanda tangan penyusun dan Ketua) dengan pustaka jsPDF dari folder `vendor/` (kop surat yang sama juga dipakai di PDF Buku Kas dan Kwitansi Bendahara); Bendahara juga punya tombol ini di menu Aset. Data memakai tabel `inventaris` yang sama dengan menu Inventaris di aplikasi Admin, jadi Superadmin melihat catatan yang sama. Aset AUM, PRM, dan ORTOM tidak terbuka untuk Sekretaris.

**Akun**
- Tiap pengguna bisa mengganti kata sandi sendiri. Superadmin bisa mereset kata sandi akun peran dan unit.
- Tiap pengguna bisa mengganti nama tampilan dan foto profilnya sendiri (klik kartu akun di sidebar atau nama di bilah atas). Nama itu juga yang dicatat sebagai pelaku pada riwayat baru surat dan kas.
- Sesi login hanya hidup di tab yang dipakai, dan tautan yang dibagikan selalu meminta login.

## Teknologi

- Front end: HTML, CSS, dan JavaScript biasa, tanpa framework dan tanpa build. Tema gradasi biru ke hijau dengan mode terang dan gelap (gelap netral), tampilan HP dengan menu bawah dan menu garis tiga.
- Back end: [Supabase](https://supabase.com) (PostgreSQL dengan RLS, Auth, Storage, Edge Functions).
- Pustaka luar: `supabase-js` 2.45.4 (jsDelivr). `xlsx` 0.18.5 dan `jsPDF` 2.5.1 disimpan di folder `vendor/` (lisensi dan sumber di `vendor/README.txt`) dan dimuat hanya saat tombol unduh ditekan; bila berkas lokal gagal dimuat, cdnjs dipakai sebagai cadangan. Font Cabin (semua teks dan angka di antarmuka) dari Google Fonts; kertas surat tetap memakai Times New Roman dan Noto Naskh Arabic (khusus kop Arab).
- Hosting: GitHub Pages, dideploy lewat GitHub Actions.

## Struktur folder

```
index.html              Pilih peran dan login
verifikasi.html         Halaman publik untuk memindai QR surat
admin/index.html        Aplikasi Admin (Superadmin)
sekretaris/ bendahara/ majelis/ prm/ ortom/ aum/
                        index.html (login) dan dashboard.html (panel peran)
shared/                 Kode bersama semua panel
  config.js             Alamat dan kunci publik Supabase
  auth.js, login.js, picker.js   Login, sesi, pilih peran dan unit
  data.js               Baca, tulis, panggil fungsi database, unggah berkas
  ui.js, kit.js, master.js       Ikon dan tema, bantuan tampilan, daftar jenis surat dan kategori
  app.css, roles.css    Gaya (app.css salinan dari Admin, roles.css khusus panel peran)
  dashboard.js          Rangka panel: sidebar, bilah atas, menu bawah HP
  surat.js, kertas.js, qr.js     Buat Surat, kertas surat, QR validasi
  sekretaris.js, sekretaris-ekstra.js, sekretaris-laporan.js, sekretaris-aset.js, bendahara.js, bendahara-ekstra.js, kasbon.js
  unit.js               Panel Majelis, PRM, ORTOM, AUM
  aset-jenis.js, aset.js, aset-sertifikat.js, aset-aum.js
                        Menu Aset unit dan dashboard Aset AUM
kop-*.webp, logo-*      Gambar kop surat dan logo
docs/img/               Tangkapan layar untuk README
.github/workflows/deploy.yml   Deploy manual ke GitHub Pages
RENCANA.md              Catatan rancangan, riwayat tahap, dan keputusan
```

Setiap panel memasang modul `PCM.panels[peran] = { nav, view, keluar }`. Item menu bertanda `bar: true` tampil di menu bawah HP (maksimal 5 ikon).

## Database dan keamanan

- **Tabel utama**: `surat_masuk`, `surat_keluar`, `keuangan`, `inventaris`, `notifikasi`, `nomor`, `pengaturan`, `profil`, `unit`, `kegiatan`, `dokumentasi`, `aset`, `aum_prodi`, `aum_data`, `unit_tenaga`, `aum_siswa`, `rapat`, `notulensi`, `arsip_dokumen`, dan tabel kas bon.
- **RLS aktif di semua tabel.** Tiap peran hanya membaca dan menulis datanya sendiri. Aturan akses unit memakai `private.unit_boleh()`: akun induk untuk semua unit sejenis, akun unit hanya untuk unitnya.
- **Aksi penting lewat fungsi `SECURITY DEFINER`** yang memeriksa peran ulang di sisi database (membuat dan menghapus surat, ACC, mencatat dan membatalkan kas, kas bon, menghapus surat, reset kata sandi). Role anonim hanya boleh menjalankan segelintir fungsi bantu.
- **Aset Kantor untuk Sekretaris**: tabel `inventaris` punya empat kebijakan tambahan (`inventaris_sekretaris_baca`, `_tambah`, `_ubah`, `_hapus`) yang memakai fungsi `private.inventaris_sekretaris(data)`. Role `sekretaris` hanya boleh membaca dan menulis baris bertipe `inv` (barang kantor) atau bertipe `aset` dengan pemilik "PCM Gombong"; pemilik atau tipe tidak boleh diubah keluar dari batas itu. Kebijakan Superadmin lama tidak diubah.
- **Aset AUM untuk Wakaf**: fungsi `aset_aum_ringkasan`, `aset_aum_rincian`, dan `aset_aum_sertifikat` hanya menjawab Superadmin, akun Majelis induk (login `majelis`, tanpa unit), dan Majelis Pendayagunaan Wakaf, dan hanya memuat unit AUM. Fungsi `unit_fitur_saya` memberi tahu aplikasi unit mana yang berhak memakai fitur tertentu (fitur `aset_unit` untuk menu Tambah Aset Wakaf).
- **Storage**: bucket privat `berkas` (folder per unit di dalam folder peran, maksimal 8 MB) dan bucket `scan` untuk nota dan scan surat. Aplikasi hanya menerima foto JPG atau PNG (dikecilkan menjadi JPG sebelum diunggah) dan dokumen PDF.
- **Kunci**: `shared/config.js` hanya berisi kunci publishable, yang memang publik. **Jangan pernah menaruh kunci `service_role` di repo atau halaman web.**
- Matikan "Allow new users to sign up" di Supabase Auth supaya orang luar tidak bisa mendaftar sendiri.

## Akun dan login

- Halaman awal: pilih peran, lalu isi username atau email dan kata sandi. Username tanpa `@` dibaca sebagai `username@pcmgombong.or.id`.
- Akun baru dibuat di Supabase (Authentication, Users, Add user, centang auto-confirm). Baris `profil` terbentuk otomatis tanpa peran, lalu peran diberikan lewat SQL:

  ```sql
  update public.profil set role = 'sekretaris', nama = 'Nama' where id = '<uuid akun>';
  ```

  Nilai `role` yang sah: `admin`, `sekretaris`, `bendahara`, `majelis`, `prm`, `ortom`, `aum`. Akun unit juga mengisi `profil.unit`.
- Kata sandi awal akun peran dan unit sama dengan username. Pengingat kuning muncul sampai kata sandi diganti lewat tombol Ganti kata sandi di menu samping.
- Akun tanpa peran tidak bisa membaca apa pun.

## Menjalankan di komputer sendiri

Situs ini statis, jadi cukup disajikan oleh server web apa saja:

```bash
git clone https://github.com/Metafora-PCM-GB/admin_sistem_informasi_pcm_gb.git
cd admin_sistem_informasi_pcm_gb
python3 -m http.server 8000
```

Buka <http://localhost:8000/>. Halaman memuat data dari Supabase proyek yang sama dengan situs hidup, jadi butuh koneksi internet dan akun yang sah. Hati-hati: data yang diubah dari halaman lokal ikut mengubah database sungguhan.

## Deploy

Deploy berjalan manual lewat GitHub Actions:

1. Satu kali di awal: Settings, Pages, Source = GitHub Actions.
2. Tab Actions, pilih "Deploy ke GitHub Pages", lalu Run workflow. Atau dari terminal: `gh workflow run deploy.yml --ref main`.

Workflow mengunggah isi repo apa adanya ke GitHub Pages. Perubahan database (migrasi) dijalankan terpisah di Supabase dan tidak ikut deploy.

## Pengujian

- Pengujian otomatis memakai browser tanpa kepala (Playwright) dengan tiruan Supabase: menu dan hak tampil tiap peran, angka dan tabel dibandingkan dengan hitungan terpisah dari data, isian formulir terhadap data uji, tampilan HP 390 px dan mode gelap, dan uji kepekaan (kesalahan sengaja harus ketahuan). Berkas uji tidak disimpan di repo ini.
- Hak akses database diuji dengan simulasi login tiap akun di dalam transaksi yang dibatalkan, jadi tidak ada data uji yang tersisa di produksi.
- Uji login nyata ke situs hidup dilakukan oleh pengelola, karena kata sandi tidak dipegang pengembang. Daftar dan hasilnya ada di spreadsheet "Uji Aset AUM Majelis Wakaf" dan "Akun Peran PCM Gombong" (di luar repo).

## Aturan saat mengubah kode

- `shared/app.css` adalah salinan blok `<style>` di `admin/index.html`. Jangan diubah. Tambahan gaya panel peran ditulis di `shared/roles.css`.
- Jangan membangun ulang aplikasi Admin. Tampilan panel peran meniru bentuknya.
- Catat setiap tahap perubahan dan keputusan pengelola di `RENCANA.md`.
- Data percobaan bertanda `UJI-SEMENTARA` di tabel `aset` sengaja dipertahankan sampai pengelola meminta dihapus.
- Perubahan database dibuat sebagai migrasi bernama, lalu diuji dengan simulasi login per peran di dalam transaksi yang dibatalkan.

## Batasan dan yang belum dikerjakan

- Login nyata ke akun peran dan unit belum diuji di situs hidup. Kata sandi sementara harus diganti sebelum dipakai sungguhan.
- Menu Aset belum ada di panel Majelis (di luar dashboard Aset AUM dan menu Tambah Aset Wakaf), Bendahara, dan Admin. Sekretaris punya menu Aset Kantor sendiri (inventaris kantor dan aset PCM Gombong).
- Aset PRM dan ORTOM belum masuk dashboard Majelis Wakaf, yang sengaja hanya untuk 26 AUM.
- Rekap sertifikat Majelis Wakaf: judul tiap AUM ikut tergeser saat tabel digeser mendatar dan baris data tinggi. Perbaikan ditahan atas permintaan pengelola.
- Bot Telegram sudah terpasang di Supabase tetapi belum diaktifkan (butuh token dari BotFather).
- Tanda tangan gambar Wakil Ketua, Wakil Sekretaris, Bendahara, dan Wakil Bendahara belum ada, dan ketentuan isi surat rinci per peran masih menunggu dari pengurus.
- Notifikasi email dan WhatsApp tidak dibuat karena butuh layanan pihak ketiga.

Daftar lengkap dan terbaru ada di bagian "Belum dikerjakan" pada [`RENCANA.md`](RENCANA.md).
