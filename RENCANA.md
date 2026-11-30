# Rencana dan catatan struktur

Diperbarui 1 Desember 2026.

## Prinsip
Sistem ini satu kesatuan. Satu database (Supabase proyek `sekretariat-pcm-gombong`), satu data surat. Aplikasi Sekretariat yang sudah berjalan tidak dibangun ulang. Yang ditambahkan: pilihan peran sebelum login, halaman per peran, dan pintu masuk `/admin`. Semua halaman membaca data yang sama.

## Alur masuk
1. Halaman awal (`index.html`): satu dropdown "Pilih peran". Setelah dibuka tampil enam bar: Sekretaris, Bendahara, Majelis, PRM, ORTOM, AUM. Memilih satu bar memunculkan form login di halaman yang sama (username atau email dan kata sandi; username tanpa "@" dibaca sebagai `username@pcmgombong.or.id`). Peran yang berhasil login diingat di perangkat (kunci `pcm-role`). Kalau sesi login masih aktif, halaman awal langsung masuk ke dashboard peran akun itu.
2. Halaman login per peran (`<peran>/index.html`) tetap ada sebagai tautan langsung, isinya form yang sama.
3. Dashboard peran (`<peran>/dashboard.html`): hanya terbuka untuk akun dengan peran yang sama. Akun lain dikembalikan ke halaman awal, lalu diteruskan ke dashboard perannya sendiri. Tombol Keluar juga kembali ke halaman awal.
4. Admin tidak memilih peran. Tautan "Masuk sebagai Admin" di halaman awal membuka `admin/`, yaitu aplikasi Sistem Informasi Sekretariat lengkap dengan layar login sendiri (email dan kata sandi). Aplikasi ini hanya terbuka untuk akun dengan `role = 'admin'`.

## Struktur folder
- `index.html`: pilih peran.
- `sekretaris/`, `bendahara/`, `majelis/`, `prm/`, `ortom/`, `aum/`: masing-masing berisi `index.html` (login) dan `dashboard.html`.
- `admin/index.html`: aplikasi Sistem Informasi Sekretariat (sama dengan yang berjalan di Vercel) ditambah kertas surat baru (kop, basmalah, TTD, stempel, footer). Memakai Supabase Auth bawaan aplikasi itu.
- `shared/`: `config.js` (alamat dan kunci publik Supabase), `auth.js` (login dan sesi halaman peran, `PCM.auth.api`), `data.js` (daftar dan panggilan fungsi database, hanya baca), `ui.js` (ikon, tema terang/gelap, logo), `picker.js` (dropdown peran di halaman awal), `login.js` (layar masuk per peran), `dashboard.js` (kerangka: sidebar, bilah atas, menu bawah HP), `sekretaris.js` (panel surat di halaman Sekretaris), `bendahara.js` (panel keuangan di halaman Bendahara), `app.css` (salinan CSS aplikasi Admin), `roles.css` (tambahan khusus halaman peran).
- Gambar (`kop-*.webp`, `logo-*`) ada di akar repo, dipakai semua halaman.
- `.github/workflows/deploy.yml`: deploy manual ke GitHub Pages.

## Tampilan
Acuan tampilan dan cara pakai (UI/UX) adalah aplikasi Admin (`admin/index.html`, hasil transfer proyek lama). Halaman peran meniru bentuknya: layar masuk dua panel (form dan panel hijau merek), sidebar hijau tua dengan menu aktif bergaris lime, bilah atas dengan judul, tombol bulan/matahari, dan kartu pengguna, kartu putih membulat, ringkasan (KPI), tab, tabel, serta menu bawah di HP. Mode terang/gelap memakai kunci `simrat-theme` yang sama dengan aplikasi Admin.
- `shared/app.css` adalah salinan apa adanya dari blok `<style>` di `admin/index.html` (baris 12 sampai 731). Jangan diubah. Kalau tampilan aplikasi Admin berubah, salin ulang blok itu. Tambahan khusus halaman peran ditulis di `shared/roles.css`.
- Ikon di `shared/ui.js` disalin dari objek `I` di aplikasi Admin.
- Tiap peran punya modul panel: `PCM.panels[peran] = { nav: [...], view: function (id, el, ctx) }`. Peran tanpa modul otomatis memakai kartu "Modul belum diisi" dengan satu menu Dashboard.
- Menu Sekretaris: Dashboard, Surat Masuk, Surat Keluar (cari dan saring, hanya baca). Menu Bendahara: satu halaman dengan PIN, filter bulan dan tahun, ringkasan, rekap per kategori, tab Buku kas, Kas bon, Permohonan dana.

## Database (proyek lama yang dipakai terus)
- Supabase proyek `sekretariat-pcm-gombong` (ref `omxtiryjertxhigvmqvx`, ap-southeast-1), sudah dipindah ke organisasi "Metafora-PCM-GB's Org" (akun `metaforapcmgb@gmail.com`).
- Tabel yang sudah ada dan tidak diubah: `surat_masuk`, `surat_keluar`, `keuangan`, `inventaris` (satu baris = satu dokumen jsonb di kolom `data`), `notifikasi`, `nomor`, `pengaturan`, `profil`. Fungsi dan edge function lama (`ambil_nomor`, `setujui_keluar`, `telegram`, `baca-surat`, dan seterusnya) tetap seperti semula.
- Tambahan (migrasi `peran_baru_tambahan`, hanya menambah):
  - Kolom `profil.role` (`admin`, `sekretaris`, `bendahara`, `majelis`, `prm`, `ortom`, `aum`), `profil.unit`, `profil.aktif`.
  - Akun lama dengan `peran = 'sek'` otomatis diberi `role = 'admin'`.
  - Fungsi `private.role_saya()` dan dua kebijakan baca: akun dengan `role = 'sekretaris'` boleh membaca `surat_masuk` dan `surat_keluar`. Peran lain belum diberi hak apa pun.
- Tahap 2 (migrasi `bendahara_role_baca_keuangan`): fungsi `buka_bendahara` kini menerima juga akun `role = 'bendahara'` (penjaga peran saja yang berubah, isinya sama), dan ada kebijakan baca `keuangan: baca bendahara` yang hanya meloloskan role bendahara saat sesi PIN aktif. Tidak ada hak tulis. Sekretaris dan role lain tetap tidak bisa membaca keuangan.
- Akun hanya dengan `role` (tanpa `peran` lama) tidak bisa memakai fungsi lama: semua RPC menolaknya. Akun baru dari pendaftaran mandiri tidak punya peran sama sekali dan tidak bisa membaca apa pun.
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
- Halaman peran masih hanya baca. Sekretaris belum bisa membuat atau mengubah surat dari halamannya: penulisan harus lewat fungsi database (`ambil_nomor` dan seterusnya) supaya nomor tidak bentrok.
- Halaman Bendahara hanya menampilkan: saldo awal dan akhir, pemasukan dan pengeluaran per periode (bulan atau setahun), rekap per kategori, kas bon (peminjam, terpakai, sisa), permohonan dana, dan buku kas. Belum ada Setoran AUM, Nota, ekspor Excel/PDF, dan penulisan data. Datanya terbuka setelah PIN Bendahara yang sama dengan aplikasi Sekretariat dimasukkan, dan terkunci lagi setelah 15 menit. Bila sesi PIN dicabut dari tempat lain, server hanya mengembalikan daftar kosong tanpa pesan galat, jadi halaman mengandalkan hitung mundur 15 menitnya sendiri.
- Halaman Majelis, PRM, ORTOM, dan AUM masih kerangka: login dan kerangka dashboard sudah sama dengan aplikasi Admin, isinya kartu "Modul belum diisi".
- Tes otomatis memakai tiruan Supabase karena sandbox tidak bisa menjangkau CDN supabase-js. Login nyata ke Supabase belum diuji sampai akun asli dibuat.
- GitHub Pages untuk repo privat butuh paket berbayar. Alternatif: Vercel atau Cloudflare Pages. Situs Vercel `sekretariat-pcm-gombong` masih memakai file lama sampai dideploy ulang dari repo ini.
- Workflow deploy GitHub Pages belum pernah dijalankan.

## Belum dikerjakan
- Uji login nyata ke enam akun peran, lalu ganti kata sandi sementara mereka sebelum dipakai sungguhan.
- Beri akun admin (email) lewat SQL: `update public.profil set role='admin' where id='<uuid akun>';`.
- Panel Bendahara: setoran AUM per bulan (butuh daftar AUM), inventaris dan aset, laporan. Menulis (catat kas, kas bon, dana) menunggu hak tulis lewat fungsi database.
- Beri Sekretaris hak menulis surat lewat fungsi database.
- Isi halaman peran lain. Folder bidang lain: daftar bidang belum ada. Minta ke pengurus, lalu buat satu folder per bidang dengan pola yang sama (`index.html` dan `dashboard.html`, tambahkan di `PCM.roles` dan di cek `profil.role`).
- Proyek Supabase `pcm-gombong` (ref `pabuyxjeyyudmwokzxai`) adalah percobaan yang ditinggalkan dan kosong. Hapus lewat dashboard Supabase.

## Catatan
- Repo ini privat karena memuat gambar TTD dan stempel resmi PCM. Jangan dijadikan publik tanpa pertimbangan.
- Salinan aplikasi lama tanpa kertas surat baru ada di riwayat git (commit `b62baa6`, file `sistem-asli.html`).
