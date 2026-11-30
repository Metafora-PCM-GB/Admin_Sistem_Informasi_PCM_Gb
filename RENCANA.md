# Rencana dan catatan struktur

Diperbarui 30 November 2026.

## Alur masuk
1. Halaman awal (`index.html`): pengguna memilih peran: Sekretaris, Bendahara, Majelis, PRM, ORTOM, atau AUM.
2. Halaman login peran (`<peran>/index.html`): pengguna mengisi username atau email dan kata sandi. Username tanpa "@" dibaca sebagai `username@pcmgombong.or.id`.
3. Dashboard peran (`<peran>/dashboard.html`): hanya terbuka untuk akun dengan peran yang sama. Selain itu dilempar kembali ke halaman login.
4. Admin tidak memilih peran. Tautan "Masuk sebagai Admin" di halaman awal membuka `admin/`. Setelah login, aplikasi lengkap (`admin/app.html`) terbuka. Aplikasi ini hanya untuk akun admin.

## Struktur folder
- `index.html`: pilih peran.
- `sekretaris/`, `bendahara/`, `majelis/`, `prm/`, `ortom/`, `aum/`: masing-masing berisi `index.html` (login) dan `dashboard.html`.
- `admin/index.html`: login admin. `admin/app.html`: aplikasi sistem informasi yang lama.
- `shared/`: `config.js` (alamat dan kunci publik Supabase), `auth.js` (login, sesi, `PCM.auth.api`), `data.js` (baca/simpan surat ke Supabase), `login.js`, `dashboard.js`, `sekretaris.js` (panel surat di halaman Sekretaris), `style.css`.
- Gambar (`kop-*.webp`, `logo-*`) ada di akar repo, dipakai semua halaman.
- `.github/workflows/deploy.yml`: deploy manual ke GitHub Pages.

## Login dan database
- Supabase, proyek `pcm-gombong` (ref `pabuyxjeyyudmwokzxai`, wilayah ap-southeast-1), akun `metaforapcmgb@gmail.com`.
- Tabel `public.profiles` menyimpan peran tiap akun: `admin`, `sekretaris`, `bendahara`, `majelis`, `prm`, `ortom`, `aum`. RLS aktif: pengguna hanya melihat profilnya sendiri, hanya admin melihat dan mengubah semua.
- Data surat bersama (tahap 1): tabel `surat_masuk`, `surat_keluar` (satu baris = satu surat, isinya di kolom `data` jsonb) dan `pengaturan` (penghitung nomor). Admin boleh baca, tambah, ubah, hapus. Sekretaris hanya boleh membaca surat. Peran lain tidak melihat apa pun. Waktu dan pengubah diisi server.
- Aplikasi admin memuat surat dari tabel saat dibuka dan menyimpan perubahan (hanya surat yang berubah) setelah tiap aksi. Bila memuat gagal, aplikasi tidak jalan dan tidak menulis apa pun. Penghapusan massal ditahan.
- Akun baru otomatis dibuatkan profil tanpa peran. Tanpa peran berarti tidak bisa masuk ke halaman mana pun.
- Hanya kunci publik (anon) yang ada di repo. Jangan pernah memasukkan kunci `service_role` ke repo atau halaman.

## Membuat akun
1. Supabase → Authentication → Users → Add user (centang auto-confirm). Email boleh `username@pcmgombong.or.id`.
2. Beri peran lewat SQL: `update public.profiles set role='admin', nama='Nama' where email='...';`
3. Matikan "Allow new users to sign up" di Supabase → Authentication → Sign In / Providers, supaya orang luar tidak bisa mendaftar sendiri.

## Batasan yang harus diingat
- Penjaga halaman berjalan di browser. Ia mencegah pengguna biasa masuk, tetapi file `admin/app.html` tetap bisa diunduh kalau situsnya publik. Selama isinya hanya data contoh, itu tidak berbahaya.
- Hanya surat masuk dan surat keluar yang sudah di Supabase. Keuangan (kas, setoran AUM, kas bon, dana) dan inventaris masih contoh di `localStorage` browser. Itu tahap 2.
- Database dimulai kosong. Tombol "Isi data contoh" di aplikasi admin mengisi surat contoh hanya saat tabel masih kosong. Nomor urut awal mengikuti prototipe (011), sesuaikan bila perlu.
- Scan surat disimpan langsung di kolom `data` (base64). Cukup untuk uji, tetapi berat. Nanti dipindah ke Supabase Storage.
- Penghitung nomor dan id belum atomik. Aman selama hanya satu admin yang menulis. Sebelum Sekretaris ikut menulis, nomor harus diambil lewat fungsi database.
- Tidak ada pembaruan otomatis: perubahan dari akun lain terlihat setelah halaman dimuat ulang.
- Halaman peran lain masih kerangka (login dan dashboard kosong). Halaman Sekretaris menampilkan angka dan daftar surat, hanya baca.
- GitHub Pages untuk repo privat butuh paket berbayar. Alternatif: Vercel atau Cloudflare Pages.

## Belum dikerjakan
- Tahap 2: pindahkan keuangan (Bendahara) dan inventaris ke tabel Supabase dengan RLS, lalu panel Bendahara di halamannya.
- Beri Sekretaris hak menulis surat (setelah nomor atomik), lalu isi modul peran lain.
- Pindahkan scan ke Storage.
- Folder bidang lain. Daftar bidang belum ada: minta ke pengurus, lalu buat satu folder per bidang dengan pola yang sama (`index.html` dan `dashboard.html`, tambahkan di `PCM.roles` dan di cek peran tabel `profiles`).
- Pengingat terjadwal: 1 Desember 2026, 08.00 WIB, menanyakan daftar bidang lain.

## Catatan
- Repo ini privat karena memuat gambar TTD dan stempel resmi PCM. Jangan dijadikan publik tanpa pertimbangan.
