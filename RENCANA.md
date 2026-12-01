# Rencana dan catatan struktur

Diperbarui 1 Desember 2026 (tahap 4: Superadmin tanpa kunci ganda, menu 6 peran di Admin, dashboard Admin bersih, deploy GitHub Pages).

## Prinsip
Sistem ini satu kesatuan. Satu database (Supabase proyek `sekretariat-pcm-gombong`), satu data surat. Aplikasi Sekretariat yang sudah berjalan tidak dibangun ulang. Yang ditambahkan: pilihan peran sebelum login, halaman per peran, dan pintu masuk `/admin`. Semua halaman membaca data yang sama.

## Alur masuk
1. Halaman awal (`index.html`): satu dropdown "Pilih peran". Setelah dibuka tampil enam bar: Sekretaris, Bendahara, Majelis, PRM, ORTOM, AUM. Memilih satu bar memunculkan form login di halaman yang sama (username atau email dan kata sandi; username tanpa "@" dibaca sebagai `username@pcmgombong.or.id`). Peran yang berhasil login diingat di perangkat (kunci `pcm-role`). Kalau sesi login masih aktif, halaman awal langsung masuk ke dashboard peran akun itu.
2. Halaman login per peran (`<peran>/index.html`) tetap ada sebagai tautan langsung, isinya form yang sama.
3. Dashboard peran (`<peran>/dashboard.html`): hanya terbuka untuk akun dengan peran yang sama. Akun lain dikembalikan ke halaman awal, lalu diteruskan ke dashboard perannya sendiri. Tombol Keluar juga kembali ke halaman awal.
4. Superadmin (akun dengan `role = 'admin'`) boleh masuk ke ke-6 panel peran tanpa kunci dan tanpa login ulang. Ada dua jalan: menu samping aplikasi Admin yang berisi enam dropdown peran (Sekretaris, Bendahara, Majelis, PRM, ORTOM, AUM; item panel membuka panel peran dengan sesi Admin disalin dan langsung ke halaman yang dipilih), atau login biasa lewat dropdown peran dengan akun admin untuk peran mana pun. Di panel, label pengguna tampil "Admin · <peran>", sidebar memuat bagian "Panel peran" untuk pindah antar panel dan tautan "Kembali ke Admin" (menyalin sesi terbaru kembali ke aplikasi Admin). Keluar dari panel menghapus kedua sesi.
5. Admin tidak memilih peran. Tautan "Masuk sebagai Admin" di halaman awal membuka `admin/`, yaitu aplikasi Sistem Informasi Sekretariat lengkap dengan layar login sendiri (email dan kata sandi). Aplikasi ini hanya terbuka untuk akun dengan `role = 'admin'`.

## Struktur folder
- `index.html`: pilih peran.
- `sekretaris/`, `bendahara/`, `majelis/`, `prm/`, `ortom/`, `aum/`: masing-masing berisi `index.html` (login) dan `dashboard.html`.
- `admin/index.html`: aplikasi Sistem Informasi Sekretariat (sama dengan yang berjalan di Vercel) ditambah kertas surat baru (kop, basmalah, TTD, stempel, footer). Memakai Supabase Auth bawaan aplikasi itu. Menu samping Admin (Superadmin) berisi: Dashboard, enam dropdown peran, dan Pengaturan. Isi dropdown: Sekretaris = Surat Masuk, Disposisi, Surat Keluar, Tracking Surat, Inventaris & Aset, Laporan (halaman aplikasi Admin) ditambah Dashboard, Buat Surat, Jadwal Rapat, Notulensi Rapat, Arsip Dokumen (membuka panel Sekretaris); Bendahara = Keuangan dan Kas Bon (halaman Admin) ditambah Dashboard, Pemasukan, Pengeluaran, Nota dan Riwayat, Buat Surat (panel); Majelis, PRM, ORTOM, AUM = semua menu panel masing-masing (AUM ditambah Aset). Daftar item panel ada di konstanta `NAV_G` di `admin/index.html` dan harus mengikuti `nav` tiap panel di `shared/*.js` (dicek tes). Dashboard Admin berisi hero (logo, angka surat 6 bulan, grafik Arus surat, tiga ringkasan) lalu tiga kartu pratinjau (Surat Masuk, Surat Keluar, Keuangan) yang tersambung ke halaman Sekretaris dan Bendahara, tanpa daftar tugas panjang. Dashboard keenam panel peran memakai hero yang sama (pembantu `PCM.kit.hero` di `shared/kit.js`, kelas CSS sama dengan Admin), diisi sesuai bidang: Sekretaris = surat tercatat dan arus surat; Bendahara = saldo kas, arus kas 6 bulan, kas bon belum kembali, permohonan dana menunggu, setoran AUM bulan ini; Majelis, PRM, ORTOM, AUM = agenda mendatang unit terpilih, grafik kegiatan (3 bulan lalu sampai 2 bulan ke depan), kegiatan terlaksana, dokumentasi, dan nilai aset (AUM). Tanpa unit terpilih, hero unit menampilkan jumlah unit dan ajakan memilih satu kartu. Menu Surat Mendesak (formulir dan tombolnya) sudah dihapus pada 1 Desember 2026; menu "Pengaturan" (Superadmin: sambungan Telegram dan ganti kunci, dibuka dengan kunci Superadmin) menempati tempatnya. Surat lama yang berlabel mendesak tetap tampil di Surat Keluar dan Tracking dengan label MENDESAK; Admin tidak lagi bisa membuat surat baru berlabel itu.
- `shared/`: `config.js` (alamat dan kunci publik Supabase), `auth.js` (login dan sesi halaman peran, `PCM.auth.api`), `data.js` (baca, tulis, hapus baris, panggil fungsi database, unggah dan buka berkas), `ui.js` (ikon, tema terang/gelap, logo), `kit.js` (format tanggal dan rupiah, tanggal Hijriah, dialog, form, pengecil foto), `master.js` (daftar jenis surat, kode, pokok masalah, kategori keuangan, bank, e-wallet; sama dengan aplikasi Admin), `surat.js` (menu Buat Surat dipakai ke-6 peran), `sekretaris.js` dan `sekretaris-ekstra.js`, `bendahara.js`, `unit.js` (Majelis, PRM, ORTOM, AUM), `aset.js` (menu Aset AUM), `dashboard.js` (kerangka halaman), `picker.js`, `login.js`, `roles.css` (tambahan gaya).
- Gambar (`kop-*.webp`, `logo-*`) ada di akar repo, dipakai semua halaman.
- `.github/workflows/deploy.yml`: deploy manual ke GitHub Pages.

## Tampilan
Acuan tampilan dan cara pakai (UI/UX) adalah aplikasi Admin (`admin/index.html`, hasil transfer proyek lama). Halaman peran meniru bentuknya: layar masuk dua panel (form dan panel hijau merek), sidebar hijau tua dengan menu aktif bergaris lime, bilah atas dengan judul, tombol bulan/matahari, dan kartu pengguna, kartu putih membulat, ringkasan (KPI), tab, tabel, serta menu bawah di HP. Mode terang/gelap memakai kunci `simrat-theme` yang sama dengan aplikasi Admin.
- `shared/app.css` adalah salinan apa adanya dari blok `<style>` di `admin/index.html` (baris 12 sampai 731). Jangan diubah. Kalau tampilan aplikasi Admin berubah, salin ulang blok itu. Tambahan khusus halaman peran ditulis di `shared/roles.css`.
- Ikon di `shared/ui.js` disalin dari objek `I` di aplikasi Admin.
- Tiap peran punya modul panel: `PCM.panels[peran] = { nav: [...], view: function (id, el, ctx), keluar: function () }`. Item menu bertanda `bar: true` tampil di menu bawah HP (maksimal 5 ikon, tanpa tombol Keluar); item lain hanya ada di menu garis tiga. `keluar` (opsional) dipanggil sebelum Keluar. Peran tanpa modul memakai kartu "Modul belum diisi".
- Menu garis tiga (HP) memuat semua menu, tombol Mode gelap, dan Keluar. Di desktop semua menu ada di sidebar. Menu bawah HP:
  - Sekretaris: Beranda, Surat (buat surat), Masuk, Keluar, Rapat. Notulensi dan Arsip hanya di menu garis tiga.
  - Bendahara: Beranda, Masuk (pemasukan), Keluar (pengeluaran), Riwayat (nota dan riwayat), Surat.
  - Majelis, PRM, ORTOM: Beranda, Surat, Agenda, Terdekat, Dokumen. Sejarah, Profil, Struktur, Kegiatan Terlaksana ada di menu garis tiga.
  - AUM: Beranda, Surat, Aset, Agenda, Dokumen. Menu Aset juga ada di sidebar desktop.
- Sekretaris: Dashboard, Buat Surat, Surat Masuk, Surat Keluar (cari dan saring), Jadwal Rapat (tambah, ubah, selesai, batal, hapus), Notulensi Rapat, Arsip Dokumen (tautan atau unggah berkas). Dashboard menampilkan rapat terdekat.
- Bendahara: Dashboard (ringkasan periode dengan pilihan bulan dan tahun, pengeluaran hari ini, minggu ini, bulan ini, tahun ini, pemasukan per AUM, tunai dan transfer per bank atau e-wallet, diagram alur kas hijau untuk pemasukan dan merah untuk pengeluaran), Pemasukan dan Pengeluaran (catat transaksi, saringan tunai atau transfer lalu bank atau e-wallet lalu nama, selisih periode), Nota dan Riwayat (buku kas, Setoran AUM, nota, kas bon, permohonan dana; transaksi hanya bisa dibatalkan). Tab Setoran AUM sama dengan di aplikasi Admin: pilihan Infak AUM dan SWO AUM, jumlah AUM yang sudah dan belum setor di bulan terpilih, dan tabel tiap AUM per bulan selama setahun dalam ribu rupiah, Buat Surat. Kunci PIN tidak lagi habis dalam 15 menit: sesi PIN Bendahara berlaku 7 hari, tetap terbuka saat halaman dimuat ulang, dan berakhir saat tombol Kunci atau Keluar ditekan. Akun Superadmin tidak memakai PIN ini: data keuangan langsung terbuka di panel Bendahara maupun menu Bendahara di aplikasi Admin.
- Majelis, PRM, ORTOM, AUM (modul `unit.js`): Dashboard berisi kartu unit (Majelis dan Lembaga, 15 PRM dengan nama ketua, 7 ORTOM, 26 AUM per kelompok), pilih satu unit lalu menu bekerja untuk unit itu: Buat Surat (pengirim terisi nama unit), Sejarah, Profil, Struktur, Agenda Kegiatan, Info Kegiatan Terdekat (semua unit sejenis), Kegiatan Terlaksana, Dokumentasi (foto atau PDF dan tautan). AUM punya menu Aset: ringkasan nilai, barang, tanah, kendaraan, SDM (karyawan, dosen, teknisi IT, tenaga tambahan), dan khusus perguruan tinggi (centang di Profil) fakultas, program studi, mahasiswa semester 1 sampai 8, alumni.

## Database (proyek lama yang dipakai terus)
- Supabase proyek `sekretariat-pcm-gombong` (ref `omxtiryjertxhigvmqvx`, ap-southeast-1), sudah dipindah ke organisasi "Metafora-PCM-GB's Org" (akun `metaforapcmgb@gmail.com`).
- Tabel yang sudah ada dan tidak diubah: `surat_masuk`, `surat_keluar`, `keuangan`, `inventaris` (satu baris = satu dokumen jsonb di kolom `data`), `notifikasi`, `nomor`, `pengaturan`, `profil`. Fungsi dan edge function lama (`ambil_nomor`, `setujui_keluar`, `telegram`, `baca-surat`, dan seterusnya) tetap seperti semula.
- Tambahan (migrasi `peran_baru_tambahan`, hanya menambah):
  - Kolom `profil.role` (`admin`, `sekretaris`, `bendahara`, `majelis`, `prm`, `ortom`, `aum`), `profil.unit`, `profil.aktif`.
  - Akun lama dengan `peran = 'sek'` otomatis diberi `role = 'admin'`.
  - Fungsi `private.role_saya()` dan dua kebijakan baca: akun dengan `role = 'sekretaris'` boleh membaca `surat_masuk` dan `surat_keluar`. Peran lain belum diberi hak apa pun.
- Tahap 2 (migrasi `bendahara_role_baca_keuangan`): fungsi `buka_bendahara` kini menerima juga akun `role = 'bendahara'` (penjaga peran saja yang berubah, isinya sama), dan ada kebijakan baca `keuangan: baca bendahara` yang hanya meloloskan role bendahara saat sesi PIN aktif. Tidak ada hak tulis. Sekretaris dan role lain tetap tidak bisa membaca keuangan.
- Tahap 3 (migrasi `modul_peran_tabel`, `modul_peran_seed_unit`, `modul_peran_fungsi`, `modul_peran_perbaiki_kas`, hanya menambah):
  - Tabel baru: `unit` (majelis, prm, ortom, aum; sudah berisi 14 majelis dan lembaga, 15 PRM dengan ketua, 7 ORTOM, 26 AUM), `kegiatan`, `dokumentasi`, `aset`, `aum_prodi`, `aum_data`, `rapat`, `notulensi`, `arsip_dokumen`. RLS: tabel unit hanya terbaca dan terubah oleh peran yang sama atau admin, anak-tabelnya lewat `private.unit_boleh()`, rapat, notulensi, dan arsip hanya untuk peran sekretaris atau admin.
  - Bucket privat `berkas` (maks 8 MB; jpeg, png, webp, pdf): folder = nama peran, tiap peran hanya membaca, mengunggah, dan menghapus di foldernya; admin bisa membaca semua.
  - Fungsi `buat_surat_peran(p)` dan `surat_peran_saya()`: ke-6 peran membuat surat keluar berstatus menunggu ACC tanpa nomor (nomor terbit saat Superadmin menyetujui di aplikasi Admin, sama dengan alur Sekretariat). Surat disimpan di tabel `surat_keluar` yang sama.
  - Fungsi `catat_kas(p)` dan `batalkan_kas(p_id, p_alasan)` untuk peran bendahara dengan sesi PIN aktif; kas baru punya kolom opsional `metode` (tunai atau transfer), `via` (Bank atau E-Wallet), `kanal` (nama bank atau e-wallet). `buka_bendahara` untuk peran bendahara membuat sesi 7 hari.
  - Kebijakan storage bucket `scan` untuk nota: peran bendahara boleh membaca dan mengunggah berkas yang namanya diawali `u` (nama transaksi kas).
- Akun hanya dengan `role` (tanpa `peran` lama) tidak bisa memakai fungsi lama: semua RPC menolaknya. Akun baru dari pendaftaran mandiri tidak punya peran sama sekali dan tidak bisa membaca apa pun.
- Tahap 4 (migrasi `admin_tanpa_kunci_surat_bendahara`, hanya melonggarkan untuk Superadmin; peran lain tidak berubah):
  - `bendahara_aktif()` mengembalikan benar untuk akun Superadmin (`peran = 'sek'` dan `role = 'admin'`) tanpa header `x-bendahara`. Akun Bendahara tetap wajib PIN.
  - `setujui_keluar` dan `tolak_keluar` hanya memeriksa `peran_saya() = 'sek'`; kunci Superadmin tidak lagi diminta (nilai `p_pin` diabaikan). `cek_kunci`, `kunci_benar`, dan `atur_kunci` tidak berubah: kunci Superadmin masih dipakai untuk pengaturan Telegram dan "ganti kunci" (edge function `telegram` memeriksanya).
  - `catat_kas` dan `batalkan_kas` menerima peran `bendahara` atau `admin`.
  - `buat_surat_peran`: Superadmin boleh membuat surat atas nama peran lain lewat panel (klien mengirim `peran`; nilai `admin` atau di luar enam peran ditolak).
  - Kebijakan storage `berkas` (unggah, hapus) dan `scan` (baca, unggah nota) juga meloloskan Superadmin; folder `berkas` tetap harus salah satu dari enam peran.
- Hanya kunci publik (publishable) yang ada di repo. Jangan pernah memasukkan kunci `service_role` ke repo atau halaman.

## Membuat akun
1. Supabase → Authentication → Users → Add user (centang auto-confirm). Email boleh `username@pcmgombong.or.id`.
2. Baris `profil` dibuat otomatis tanpa peran. Beri peran lewat SQL, contoh: `update public.profil set role='sekretaris', nama='Nama' where id='<uuid akun>';`
3. Matikan "Allow new users to sign up" di Supabase → Authentication → Sign In / Providers, supaya orang luar tidak bisa mendaftar sendiri.

## Akun peran (dibuat 1 Desember 2026)
Enam akun uji sudah ada: `sekretaris`, `bendahara`, `majelis`, `prm`, `ortom`, `aum` (login pakai username saja; dibaca sebagai `<username>@pcmgombong.or.id`). Kata sandi sementara, wajib diganti sebelum dipakai sungguhan. Saat ini hanya `sekretaris` yang bisa membaca data (surat masuk dan surat keluar); lima akun lain belum punya hak apa pun.

## Batasan yang harus diingat
- Penjaga halaman berjalan di browser. Yang benar-benar melindungi data adalah RLS di database. File halaman tetap bisa diunduh kalau situsnya publik, tetapi tanpa akun yang sah isinya tidak bisa membaca data.
- Akun lama dengan `peran = 'staf'` (Majelis) belum punya `role`, jadi tidak bisa masuk `/admin` maupun halaman peran mana pun. Situs Vercel lama tidak diubah dan tetap bisa dipakai akun itu sampai Majelis punya halaman sendiri.
- Surat dari halaman peran tidak langsung bernomor: statusnya menunggu ACC Superadmin dan nomor terbit di aplikasi Admin. Ketentuan isi surat per peran masih memakai jenis, kode, dan pokok masalah dari aplikasi Admin sampai ketentuan rinci diterima.
- Halaman Bendahara mencatat lewat fungsi database, bukan langsung ke tabel. Transaksi tidak bisa diubah, hanya dibatalkan (alasan wajib) dan dicatat ulang. Kas bon dan permohonan dana masih hanya dibaca. Transaksi lama tanpa data tunai atau transfer ditampilkan sebagai "cara bayar belum dicatat".
- Akun peran Majelis, PRM, ORTOM, dan AUM masing-masing satu akun koordinator yang memegang semua unit sejenis; belum ada akun per unit. Siapa yang mengisi data unit mana belum dibedakan.
- Tes otomatis memakai tiruan Supabase karena sandbox tidak bisa menjangkau CDN supabase-js. Login nyata ke Supabase belum diuji sampai akun asli dibuat.
- Akibat Superadmin tanpa kunci kedua: siapa pun yang memegang kata sandi akun Superadmin kini bisa menyetujui atau menolak surat dan membuka keuangan. Kata sandi akun itu harus kuat dan tidak dibagikan. Bendahara tetap memakai PIN-nya sendiri.
- Situs hidup ada di GitHub Pages (`https://metafora-pcm-gb.github.io/Admin_Sistem_Informasi_PCM_Gb/`), dideploy lewat workflow `deploy.yml` (jalankan manual dari tab Actions, sumber Pages = GitHub Actions). Situs Vercel `sekretariat-pcm-gombong` masih memakai file lama dan tidak dipakai lagi dari repo ini (aplikasi GitHub Vercel belum punya akses ke organisasi).

## Belum dikerjakan
- Uji login nyata ke enam akun peran, lalu ganti kata sandi sementara mereka sebelum dipakai sungguhan.
- Beri akun admin (email) lewat SQL: `update public.profil set role='admin' where id='<uuid akun>';`.
- Panel Bendahara: kas bon dan permohonan dana belum bisa diajukan atau disetujui dari halaman peran, inventaris dan laporan cetak belum ada.
- Ketentuan membuat surat yang rinci (menyusul dari pengurus): isi baku per jenis, siapa menandatangani, alur persetujuan per peran.
- Tombol "Ganti PIN Bendahara" di menu Bendahara aplikasi Admin sudah dihapus (permintaan pengelola), dan panel Bendahara tidak punya fitur ganti PIN. Sampai ada tempat baru, PIN diganti lewat fungsi database `atur_kunci_bendahara(p_lama, p_baru)`. Nama "Pak Ramli" juga dihapus dari seluruh teks aplikasi Admin (diganti "Superadmin"); nama penandatangan resmi di kertas surat tidak diubah.
- Matikan "Allow new users to sign up" (masih menyala) dan nyalakan perlindungan kata sandi bocor di Supabase → Authentication.
- Isi menu Admin akan disesuaikan lagi (permintaan pengelola): termasuk menu Superadmin yang belum ada di enam peran.
- Aturan penyimpanan nota: kebijakan storage `scan` untuk Bendahara masih mensyaratkan sesi PIN aktif (`bendahara_aktif()` membaca header `x-bendahara`). Belum teruji apakah Storage Supabase meneruskan header itu. Bila unggah atau lihat nota gagal di dunia nyata, kebijakan itu perlu dilonggarkan menjadi cukup peran bendahara (data keuangan di tabel `keuangan` tetap terkunci PIN).
- Folder bidang lain: daftar bidang belum ada. Minta ke pengurus, lalu buat satu folder per bidang dengan pola yang sama (`index.html` dan `dashboard.html`, tambahkan di `PCM.roles` dan di cek `profil.role`).
- Proyek Supabase `pcm-gombong` (ref `pabuyxjeyyudmwokzxai`) adalah percobaan yang ditinggalkan dan kosong. Hapus lewat dashboard Supabase.

## Catatan
- Repo ini sudah dijadikan publik supaya GitHub Pages bisa dipakai tanpa paket berbayar. Konsekuensinya gambar TTD dan stempel resmi PCM (`kop-ttd-*.webp`, `kop-stempel.webp`) dan seluruh kode bisa dilihat siapa saja. Data tetap aman di database (RLS), tetapi pertimbangkan mengganti gambar TTD dan stempel dengan versi yang boleh dibuka publik, atau memindahkan situs ke hosting dengan repo privat.
- Salinan aplikasi lama tanpa kertas surat baru ada di riwayat git (commit `b62baa6`, file `sistem-asli.html`).
