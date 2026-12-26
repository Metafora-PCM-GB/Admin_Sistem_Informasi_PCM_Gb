/* Profil akun: nama tampilan dan foto profil milik akun yang sedang masuk, untuk semua peran.
   Nama disimpan di profil.nama, foto di tabel profil_foto (gambar persegi 256 px, JPEG, berbentuk URL data).
   Keduanya ditulis lewat satu fungsi database, simpan_profil_saya, yang memeriksa ulang isinya; tabel profil sendiri tetap tidak bisa diubah langsung.
   Foto hanya dibaca pemiliknya. Salinan foto disimpan di sessionStorage tab ini supaya tidak berkedip saat halaman dimuat ulang.
   Nama juga dicatat fungsi surat dan kas sebagai pelaku, jadi catatan baru memakai nama baru dan catatan lama tetap nama lama.
   Dipakai shared/dashboard.js: PCM.profil.buka({ p, label, foto, simpan }) membuka dialog; simpan({nama, foto}) dipanggil sesudah berhasil. */
(function () {
  'use strict';
  var PCM = window.PCM, U = PCM.ui, esc = U.esc, ic = U.ic;
  var FOTO_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/]+={0,2}$/;
  var SISI = 256, MAKS_BERKAS = 15 * 1024 * 1024;

  /* hanya gambar kecil bentuk URL data yang dipasang ke halaman */
  function aman(f) { return typeof f === 'string' && f.length <= 150000 && FOTO_OK.test(f) ? f : ''; }

  function kunci(p) { return 'pcm-foto:' + (p && p.id || ''); }
  function simpanSalinan(p, f) {
    try { if (f) sessionStorage.setItem(kunci(p), f); else sessionStorage.removeItem(kunci(p)); } catch (e) {}
  }
  /* foto terakhir yang diketahui tab ini; kosong bila belum ada */
  function salinan(p) { try { return aman(sessionStorage.getItem(kunci(p))); } catch (e) { return ''; } }

  /* ambil foto dari database; gagal berarti tampil inisial saja, tidak mengganggu halaman */
  function muat(p) {
    return PCM.data.select('profil_foto', 'select=foto&id=eq.' + encodeURIComponent(p.id)).then(function (rows) {
      var f = aman(rows && rows[0] && rows[0].foto);
      simpanSalinan(p, f);
      return f;
    }, function () { return salinan(p); });
  }

  /* isi lingkaran avatar: foto bila ada, inisial bila tidak */
  function isiAvatar(ini, foto) { return foto ? '<img src="' + foto + '" alt="">' : esc(ini); }

  /* pangkas persegi dari tengah, kecilkan ke SISI px, simpan sebagai JPEG (latar putih untuk PNG transparan) */
  function pangkas(file) {
    return new Promise(function (res, rej) {
      if (!file || !(file.type ? /^image\/(jpeg|png)$/.test(file.type) : /\.(jpe?g|png)$/i.test(file.name || ''))) return rej(new Error('Foto harus berformat JPG atau PNG.'));
      if (file.size > MAKS_BERKAS) return rej(new Error('Foto lebih dari 15 MB. Pilih foto yang lebih kecil.'));
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(url);
        var s = Math.min(im.naturalWidth, im.naturalHeight);
        if (!s) return rej(new Error('Foto tidak bisa dibaca. Coba foto lain.'));
        var c = document.createElement('canvas'), g;
        c.width = c.height = SISI;
        g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, SISI, SISI);
        g.imageSmoothingQuality = 'high';
        g.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, SISI, SISI);
        var u = c.toDataURL('image/jpeg', 0.86);
        if (!aman(u)) return rej(new Error('Foto tidak bisa diproses. Coba foto lain.'));
        res(u);
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Foto tidak bisa dibaca. Coba foto lain.')); };
      im.src = url;
    });
  }

  function rapikan(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  /* dialog Profil akun. o: { p, label, foto, simpan } */
  function buka(o) {
    var K = PCM.kit, p = o.p;
    var st = { foto: aman(o.foto), baru: '', hapus: false };
    var unit = !!p.unit;
    var lokal = String(p.email || '').split('@')[0];

    function tampil() { return st.hapus ? '' : (st.baru || st.foto); }

    var m = K.form('Profil akun',
      '<div class="stack">' +
        '<div class="pf-foto">' +
          '<div class="av pf-av" id="pfAv" aria-hidden="true"></div>' +
          '<div class="pf-aksi">' +
            '<div class="pf-btn">' +
              '<button class="btn sm" type="button" id="pfPilih">' + ic('cam', 'i-s') + '<span id="pfPilihT">Ganti foto</span></button>' +
              '<button class="btn sm ghost" type="button" id="pfHapus">Hapus foto</button>' +
            '</div>' +
            '<span class="hint" id="pfHint">Foto dipangkas persegi dari bagian tengah dan dikecilkan otomatis. JPG atau PNG.</span>' +
          '</div>' +
        '</div>' +
        '<div class="field"><label for="pfNama">Nama tampilan</label>' +
          '<input class="in" id="pfNama" type="text" maxlength="60" autocomplete="off" value="' + esc(p.nama || '') + '" aria-describedby="pfNamaH">' +
          '<span class="hint" id="pfNamaH">Tampil di bilah atas dan menu samping, dan dicatat sebagai pelaku pada riwayat surat dan kas yang baru.' + (unit ? ' Nama resmi unit di data dan surat tidak berubah.' : '') + '</span></div>' +
        '<p class="pf-info">Akun: ' + esc(lokal || '-') + ' · ' + esc(o.label || '') + '</p>' +
        '<input type="file" id="pfFile" accept="image/png,image/jpeg" hidden>' +
      '</div>',
      'Simpan',
      function (mm) {
        var nama = rapikan(mm.$('#pfNama').value);
        if (nama.length < 2) throw new Error('Nama minimal 2 karakter.');
        if (nama.length > 60) throw new Error('Nama maksimal 60 karakter.');
        if (/[<>\u0000-\u001f\u007f]/.test(nama)) throw new Error('Nama tidak boleh memuat tanda < atau >.');
        if (nama === rapikan(p.nama) && !st.baru && !st.hapus) return;
        return PCM.data.rpc('simpan_profil_saya', { p_nama: nama, p_foto: st.hapus ? null : (st.baru || null), p_hapus_foto: st.hapus }).then(function () {
          var f = tampil();
          simpanSalinan(p, f);
          K.toast('Profil tersimpan.');
          if (o.simpan) o.simpan({ nama: nama, foto: f });
        });
      });

    var av = m.$('#pfAv'), pilih = m.$('#pfPilih'), hapus = m.$('#pfHapus'), file = m.$('#pfFile');
    function gambar() {
      var f = tampil();
      av.innerHTML = isiAvatar(U.initial(rapikan(m.$('#pfNama').value) || p.nama || p.email), f);
      hapus.hidden = !f;
      m.$('#pfPilihT').textContent = f ? 'Ganti foto' : 'Pilih foto';
    }
    gambar();
    m.$('#pfNama').addEventListener('input', function () { if (!tampil()) gambar(); });
    pilih.addEventListener('click', function () { file.click(); });
    hapus.addEventListener('click', function () { st.baru = ''; st.hapus = true; gambar(); pilih.focus(); });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      m.error('');
      pangkas(f).then(function (u) { st.baru = u; st.hapus = false; gambar(); }, function (e) { m.error(e.message); });
    });
    return m;
  }

  /* dipanggil saat keluar: salinan foto di tab ini dibuang */
  function lupa(p) { simpanSalinan(p, ''); }

  PCM.profil = { aman: aman, salinan: salinan, muat: muat, lupa: lupa, isiAvatar: isiAvatar, pangkas: pangkas, buka: buka };
})();
