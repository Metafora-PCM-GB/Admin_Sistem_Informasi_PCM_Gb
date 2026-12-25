Pustaka pihak ketiga yang disimpan di repo supaya PDF dan Excel tetap jalan
tanpa bergantung pada cdnjs. Berkas di sini tidak diubah.

jspdf.umd.min.js     jsPDF 2.5.1 (lisensi MIT, lihat LICENSE-jspdf.txt)
                     sumber: https://github.com/parallax/jsPDF, tag v2.5.1, dist/jspdf.umd.min.js
xlsx.full.min.js     SheetJS Community Edition 0.18.5 (lisensi Apache-2.0, lihat LICENSE-sheetjs.txt)
                     sumber: https://github.com/SheetJS/sheetjs, tag v0.18.5, dist/xlsx.full.min.js

Keduanya dimuat oleh shared/pdf-kop.js (PCM.pdf.muat). Urutannya: berkas di folder ini
dulu, lalu cdnjs sebagai cadangan bila berkas di sini gagal dimuat.
Untuk memperbarui versi: ganti berkas, perbarui nomor versi di sini dan di shared/pdf-kop.js.
