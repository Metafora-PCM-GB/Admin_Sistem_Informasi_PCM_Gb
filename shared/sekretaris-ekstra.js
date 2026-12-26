/* Tambahan panel Sekretaris: jadwal rapat, notulensi rapat, arsip dokumen.
   Datanya di tabel rapat, notulensi, arsip_dokumen (RLS: hanya akun Sekretaris dan Admin). Berkas arsip disimpan di
   bucket berkas, folder sekretaris/. */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.sek = PCM.sek || {};

  var JENIS_RAPAT = ['Rapat Pleno', 'Rapat Harian', 'Rapat Koordinasi', 'Rapat Majelis/Lembaga', 'Rapat dengan PRM/AUM/Ortom', 'Lainnya'];
  var KAT_ARSIP = ['Surat Masuk', 'Surat Keluar', 'SK dan Keputusan', 'Laporan', 'Notulensi', 'Proposal', 'Pedoman dan Peraturan', 'Lainnya'];

  function muat(el) { el.innerHTML = '<div class="card"><div class="empty">Memuat…</div></div>'; }
  function galat(el, ctx, e, ulang) {
    el.innerHTML = '<div class="card restricted">' + ctx.ic('alert') + '<h2>Data belum bisa dimuat</h2><p class="hint">' + ctx.esc(e.message || 'Periksa koneksi internet.') +
      '</p><button class="btn" type="button" id="muatUlang">Coba lagi</button></div>';
    document.getElementById('muatUlang').addEventListener('click', ulang);
  }
  function hapusJalan(K, judul, pesan, fn) {
    K.konfirmasi(judul, pesan, 'Hapus', true).then(function (ok) {
      if (ok) Promise.resolve().then(fn).then(null, function (e) { K.toast(e.message || 'Gagal menghapus.'); });
    });
  }

  /* ---------- jadwal rapat ---------- */
  PCM.sek.rapat = function (el, ctx) {
    var K = PCM.kit, esc = ctx.esc, ic = ctx.ic, F = K.F;
    var S = { rows: [], f: 'terjadwal' };

    function load() {
      muat(el);
      PCM.data.select('rapat', 'select=*&order=tanggal.asc&limit=500').then(function (r) { S.rows = r; draw(); }, function (e) { galat(el, ctx, e, load); });
    }

    function badge(r) {
      if (r.status === 'selesai') return ['Selesai', 'p-done'];
      if (r.status === 'batal') return ['Dibatalkan', 'p-late'];
      var d = K.hari(r.tanggal);
      if (d === 0) return ['Hari ini', 'p-urg'];
      if (d === 1) return ['Besok', 'p-wait'];
      return d > 0 ? ['H-' + d, 'p-proc'] : ['Terlewat', 'p-late', 'Terlewat ' + (-d) + ' hari'];
    }

    function draw() {
      var rows = S.rows, hit = function (s) { return rows.filter(function (r) { return r.status === s; }).length; };
      var chips = [['terjadwal', 'Akan datang', hit('terjadwal')], ['selesai', 'Selesai', hit('selesai')], ['batal', 'Dibatalkan', hit('batal')], ['semua', 'Semua', rows.length]];
      var list = rows.filter(function (r) { return S.f === 'semua' || r.status === S.f; });
      list.sort(function (a, b) { var c = a.tanggal < b.tanggal ? -1 : a.tanggal > b.tanggal ? 1 : 0; return S.f === 'terjadwal' ? c : -c; });
      el.innerHTML =
        '<div class="card"><div class="card-h"><h2>Jadwal rapat</h2><button class="btn lime sm" type="button" data-a="tambah">' + ic('plus', 'i-s') + 'Tambah jadwal rapat</button></div>' +
        '<div class="card-b"><div class="chips scroller" role="group" aria-label="Saring rapat">' +
          chips.map(function (c) { return '<button class="chip ' + (S.f === c[0] ? 'on' : '') + '" type="button" data-f="' + c[0] + '" aria-pressed="' + (S.f === c[0]) + '">' + c[1] + ' <span class="mono">' + c[2] + '</span></button>'; }).join('') +
        '</div></div><div id="rpList">' +
        (list.length ? list.map(function (r) {
          var b = badge(r);
          return '<div class="task top-al"><div class="tg" style="width:96px"><span class="pill ' + b[1] + '"' + (b[2] ? ' title="' + esc(b[2]) + '"' : '') + '>' + esc(b[0]) + '</span></div>' +
            '<div class="tx"><b>' + esc(r.judul) + '</b><small>' + esc(K.tglPanjang(r.tanggal)) + (r.jam ? ' · ' + esc(r.jam.slice(0, 5)) + ' WIB' : '') + (r.tempat ? ' · ' + esc(r.tempat) : '') + (r.jenis ? ' · ' + esc(r.jenis) : '') + '</small>' +
              (r.peserta ? '<small>Peserta: ' + esc(r.peserta) + '</small>' : '') + (r.catatan ? '<small>' + esc(r.catatan) + '</small>' : '') + '</div>' +
            '<div class="tside" data-id="' + esc(r.id) + '">' +
              (r.status === 'terjadwal' ? '<button class="btn sm lime" type="button" data-a="undang">' + ic('doc', 'i-s') + 'Buat undangan</button><button class="btn sm" type="button" data-a="selesai">' + ic('check', 'i-s') + 'Selesai</button><button class="btn sm" type="button" data-a="batal">Batalkan</button>' : '') +
              (r.status === 'selesai' ? '<button class="btn sm" type="button" data-a="notulen">' + ic('pen', 'i-s') + 'Notulensi</button>' : '') +
              (r.status === 'batal' ? '<button class="btn sm" type="button" data-a="aktif">Jadwalkan lagi</button>' : '') +
              '<button class="btn sm ghost" type="button" data-a="ubah">Ubah</button><button class="btn sm ghost" type="button" data-a="hapus" aria-label="Hapus">' + ic('trash', 'i-s') + '</button>' +
            '</div></div>';
        }).join('') : '<div class="empty">' + (rows.length ? 'Tidak ada rapat di kelompok ini.' : 'Belum ada jadwal rapat. Tambahkan dengan tombol di atas.') + '</div>') +
        '</div></div>';
    }

    function formRapat(r) {
      r = r || {};
      K.form(r.id ? 'Ubah jadwal rapat' : 'Tambah jadwal rapat',
        '<div class="fgrid">' +
          F('Nama rapat', K.inp('rpJudul', r.judul, 'maxlength="300" placeholder="mis. Rapat Pleno Bulanan"'), { f: 'rpJudul', req: true, full: true }) +
          F('Tanggal', K.inp('rpTgl', r.tanggal || K.iso(), 'type="date"'), { f: 'rpTgl', req: true }) +
          F('Jam (WIB)', K.inp('rpJam', r.jam ? r.jam.slice(0, 5) : '', 'type="time"'), { f: 'rpJam' }) +
          F('Tempat', K.inp('rpTempat', r.tempat, 'maxlength="200" placeholder="mis. Kantor PCM Gombong"'), { f: 'rpTempat' }) +
          F('Jenis rapat', K.sel('rpJenis', JENIS_RAPAT, r.jenis || JENIS_RAPAT[0]), { f: 'rpJenis' }) +
          F('Peserta', K.ta('rpPes', r.peserta, 3, 'maxlength="1000"'), { f: 'rpPes', full: true }) +
          F('Agenda atau catatan', K.ta('rpCat', r.catatan, 3, 'maxlength="2000"'), { f: 'rpCat', full: true }) +
        '</div>', 'Simpan',
        function (m) {
          var rec = { judul: K.v(m.root, 'rpJudul'), tanggal: K.v(m.root, 'rpTgl'), jam: K.v(m.root, 'rpJam') || null, tempat: K.v(m.root, 'rpTempat') || null,
            jenis: K.v(m.root, 'rpJenis') || null, peserta: K.v(m.root, 'rpPes') || null, catatan: K.v(m.root, 'rpCat') || null };
          if (!rec.judul) throw new Error('Isi nama rapat.');
          if (!rec.tanggal) throw new Error('Isi tanggal rapat.');
          return (r.id ? PCM.data.update('rapat', 'id=eq.' + encodeURIComponent(r.id), rec) : PCM.data.insert('rapat', rec)).then(function () {
            K.toast(r.id ? 'Jadwal rapat diubah.' : 'Jadwal rapat ditambahkan.');
            S.f = r.id ? S.f : 'terjadwal';
            load();
          });
        });
    }

    function ubahStatus(id, st, pesan) {
      PCM.data.update('rapat', 'id=eq.' + encodeURIComponent(id), { status: st }).then(function () { K.toast(pesan); load(); }, function (e) { K.toast(e.message); });
    }

    /* isian awal menu Buat Surat dari satu rapat: nama rapat, hari dan tanggal, jam, tempat. Yang belum diketahui tetap [isi] supaya terlihat. */
    function undangan(r) {
      var T = (PCM.master.TPL.Undangan || {}).isi || '';
      var hariTgl = new Date(r.tanggal + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long' }) + ', ' + K.tglPanjang(r.tanggal);
      var jam = r.jam ? r.jam.slice(0, 5).replace(':', '.') : '';
      var isi = T
        .replace('[kegiatan]', function () { return r.judul; })
        .replace(/(Hari, Tanggal\s*:\s*)\[isi\]/, function (m, a) { return a + hariTgl; })
        .replace(/(Pukul )\[isi\]/, function (m, a) { return jam ? a + jam : m; })
        .replace(/(Tempat\s*:\s*)\[isi\]/, function (m, a) { return r.tempat ? a + r.tempat : m; })
        .replace(/(Acara\s*:\s*)\[isi\]/, function (m, a) { return a + r.judul; });
      return { tpl: 'Undangan', per: 'Undangan ' + r.judul, isi: isi, dari: 'jadwal rapat', info: 'Terisi dari jadwal rapat "' + r.judul + '". Lengkapi tujuan surat, lalu periksa isinya.' };
    }

    el.onclick = function (e) {
      var f = e.target.closest('[data-f]');
      if (f) { S.f = f.getAttribute('data-f'); draw(); return; }
      var b = e.target.closest('[data-a]');
      if (!b) return;
      var a = b.getAttribute('data-a'), box = b.closest('[data-id]'), id = box && box.getAttribute('data-id');
      var r = id && S.rows.filter(function (x) { return x.id === id; })[0];
      if (a === 'undang' && r) { PCM.surat.awal = undangan(r); location.hash = '#surat'; }
      else if (a === 'tambah') formRapat();
      else if (a === 'ubah' && r) formRapat(r);
      else if (a === 'selesai') ubahStatus(id, 'selesai', 'Rapat ditandai selesai.');
      else if (a === 'batal') K.konfirmasi('Batalkan rapat', 'Rapat ini ditandai dibatalkan. Datanya tetap tersimpan.', 'Batalkan rapat', true).then(function (ok) { if (ok) ubahStatus(id, 'batal', 'Rapat dibatalkan.'); });
      else if (a === 'aktif') ubahStatus(id, 'terjadwal', 'Rapat dijadwalkan lagi.');
      else if (a === 'hapus' && r) hapusJalan(K, 'Hapus jadwal rapat', 'Jadwal "' + r.judul + '" dihapus permanen. Notulensinya tidak ikut terhapus.', function () {
        return PCM.data.remove('rapat', 'id=eq.' + encodeURIComponent(id)).then(function () { K.toast('Jadwal rapat dihapus.'); load(); });
      });
      else if (a === 'notulen') { PCM.sek.notulenDari = id; location.hash = '#notulensi'; }
    };
    load();
  };

  /* ---------- notulensi rapat ---------- */
  PCM.sek.notulensi = function (el, ctx) {
    var K = PCM.kit, esc = ctx.esc, ic = ctx.ic, F = K.F;
    var S = { rows: [], rapat: [], q: '' };

    function load() {
      muat(el);
      Promise.all([
        PCM.data.select('notulensi', 'select=*&order=tanggal.desc&limit=500'),
        PCM.data.select('rapat', 'select=id,judul,tanggal,jam,tempat,peserta&order=tanggal.desc&limit=300')
      ]).then(function (x) {
        S.rows = x[0]; S.rapat = x[1]; draw();
        if (PCM.sek.notulenDari) { var id = PCM.sek.notulenDari; PCM.sek.notulenDari = null; formNotulen(null, id); }
      }, function (e) { galat(el, ctx, e, load); });
    }
    function judulRapat(id) { var r = S.rapat.filter(function (x) { return x.id === id; })[0]; return r ? r.judul : ''; }

    function rows() {
      var q = S.q.trim().toLowerCase();
      var list = S.rows.filter(function (r) { return !q || ((r.judul || '') + ' ' + (r.isi || '') + ' ' + (r.keputusan || '')).toLowerCase().indexOf(q) >= 0; });
      if (!list.length) return '<div class="empty">' + (S.rows.length ? 'Tidak ada notulensi yang cocok.' : 'Belum ada notulensi. Tambahkan setelah rapat selesai.') + '</div>';
      return list.map(function (r) {
        var ra = r.rapat_id ? judulRapat(r.rapat_id) : '';
        return '<div class="task top-al"><div class="tg" style="width:96px"><span class="pill p-proc">' + esc(K.tgl(r.tanggal)) + '</span></div>' +
          '<div class="tx"><b>' + esc(r.judul) + '</b><small>' + (ra ? 'Rapat: ' + esc(ra) + ' · ' : '') + (r.peserta ? 'Peserta: ' + esc(r.peserta.length > 90 ? r.peserta.slice(0, 90) + '…' : r.peserta) : 'Peserta belum dicatat') + '</small>' +
            (r.keputusan ? '<small>Keputusan: ' + esc(r.keputusan.length > 120 ? r.keputusan.slice(0, 120) + '…' : r.keputusan) + '</small>' : '') + '</div>' +
          '<div class="tside" data-id="' + esc(r.id) + '"><button class="btn sm" type="button" data-a="lihat">Buka</button><button class="btn sm ghost" type="button" data-a="ubah">Ubah</button>' +
            '<button class="btn sm ghost" type="button" data-a="hapus" aria-label="Hapus">' + ic('trash', 'i-s') + '</button></div></div>';
      }).join('');
    }
    function draw() {
      el.innerHTML =
        '<div class="card"><div class="card-h"><h2>Notulensi rapat</h2><button class="btn lime sm" type="button" data-a="tambah">' + ic('plus', 'i-s') + 'Tambah notulensi</button></div>' +
        '<div class="card-b"><div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="ntQ" type="search" placeholder="Cari judul, isi, atau keputusan" aria-label="Cari notulensi" value="' + esc(S.q) + '"></div></div></div>' +
        '<div id="ntList">' + rows() + '</div></div>';
      document.getElementById('ntQ').addEventListener('input', function (e) { S.q = e.target.value; document.getElementById('ntList').innerHTML = rows(); });
    }

    function formNotulen(r, rapatId) {
      r = r || {};
      var rid = r.rapat_id || rapatId || '';
      var rp = rid ? S.rapat.filter(function (x) { return x.id === rid; })[0] : null;
      var m = K.form(r.id ? 'Ubah notulensi' : 'Tambah notulensi',
        '<div class="fgrid">' +
          F('Rapat terkait', K.sel('ntRapat', [['', '— tanpa jadwal rapat —']].concat(S.rapat.map(function (x) { return [x.id, K.tgl(x.tanggal) + ' · ' + x.judul]; })), rid), { f: 'ntRapat', full: true, hint: 'Memilih rapat mengisi judul, tanggal, dan peserta otomatis.' }) +
          F('Judul', K.inp('ntJudul', r.judul || (rp ? 'Notulensi ' + rp.judul : ''), 'maxlength="300"'), { f: 'ntJudul', req: true, full: true }) +
          F('Tanggal rapat', K.inp('ntTgl', r.tanggal || (rp ? rp.tanggal : K.iso()), 'type="date"'), { f: 'ntTgl', req: true }) +
          F('Peserta hadir', K.ta('ntPes', r.peserta || (rp && rp.peserta) || '', 3, 'maxlength="2000"'), { f: 'ntPes', full: true }) +
          F('Isi pembahasan', K.ta('ntIsi', r.isi, 8, 'maxlength="20000"'), { f: 'ntIsi', full: true }) +
          F('Keputusan', K.ta('ntKep', r.keputusan, 4, 'maxlength="10000"'), { f: 'ntKep', full: true }) +
          F('Tindak lanjut (siapa, kapan)', K.ta('ntTl', r.tindak_lanjut, 4, 'maxlength="10000"'), { f: 'ntTl', full: true }) +
        '</div>', 'Simpan',
        function (m) {
          var rec = { rapat_id: K.v(m.root, 'ntRapat') || null, judul: K.v(m.root, 'ntJudul'), tanggal: K.v(m.root, 'ntTgl'), peserta: K.v(m.root, 'ntPes') || null,
            isi: m.$('#ntIsi').value.trim() || null, keputusan: m.$('#ntKep').value.trim() || null, tindak_lanjut: m.$('#ntTl').value.trim() || null };
          if (!rec.judul) throw new Error('Isi judul notulensi.');
          if (!rec.tanggal) throw new Error('Isi tanggal rapat.');
          return (r.id ? PCM.data.update('notulensi', 'id=eq.' + encodeURIComponent(r.id), rec) : PCM.data.insert('notulensi', rec)).then(function () {
            K.toast('Notulensi tersimpan.'); load();
          });
        });
      m.$('#ntRapat').addEventListener('change', function (e) {
        var x = S.rapat.filter(function (y) { return y.id === e.target.value; })[0];
        if (!x) return;
        if (!m.$('#ntJudul').value.trim()) m.$('#ntJudul').value = 'Notulensi ' + x.judul;
        m.$('#ntTgl').value = x.tanggal;
        if (!m.$('#ntPes').value.trim() && x.peserta) m.$('#ntPes').value = x.peserta;
      });
    }

    function lihat(r) {
      function bag(h, t) { return t ? '<h3 style="margin:14px 0 4px;font-size:13px">' + h + '</h3><div style="white-space:pre-wrap;overflow-wrap:anywhere">' + esc(t) + '</div>' : ''; }
      var ra = r.rapat_id ? judulRapat(r.rapat_id) : '';
      var mm = K.modal(r.judul, '<div class="stack"><div class="hint">' + esc(K.tglPanjang(r.tanggal)) + (ra ? ' · Rapat: ' + esc(ra) : '') + '</div>' +
        bag('Peserta hadir', r.peserta) + bag('Isi pembahasan', r.isi) + bag('Keputusan', r.keputusan) + bag('Tindak lanjut', r.tindak_lanjut) +
        (!r.isi && !r.keputusan && !r.tindak_lanjut ? '<div class="hint">Belum ada isi pembahasan.</div>' : '') + '</div>',
        '<button class="btn" type="button" data-close>Tutup</button>' + (PCM.sek.laporan ? '<button class="btn lime" type="button" data-cetak>' + ic('print', 'i-s') + 'Cetak notulensi</button>' : ''));
      var bc = mm.$('[data-cetak]');
      if (bc) bc.addEventListener('click', function () { PCM.sek.laporan.notulensi(r, r.rapat_id ? S.rapat.filter(function (x) { return x.id === r.rapat_id; })[0] : null); });
    }

    el.onclick = function (e) {
      var b = e.target.closest('[data-a]');
      if (!b) return;
      var a = b.getAttribute('data-a'), box = b.closest('[data-id]'), id = box && box.getAttribute('data-id');
      var r = id && S.rows.filter(function (x) { return x.id === id; })[0];
      if (a === 'tambah') formNotulen();
      else if (a === 'ubah' && r) formNotulen(r);
      else if (a === 'lihat' && r) lihat(r);
      else if (a === 'hapus' && r) hapusJalan(K, 'Hapus notulensi', 'Notulensi "' + r.judul + '" dihapus permanen.', function () {
        return PCM.data.remove('notulensi', 'id=eq.' + encodeURIComponent(id)).then(function () { K.toast('Notulensi dihapus.'); load(); });
      });
    };
    load();
  };

  /* ---------- arsip dokumen ---------- */
  PCM.sek.arsip = function (el, ctx) {
    var K = PCM.kit, esc = ctx.esc, ic = ctx.ic, F = K.F;
    var S = { rows: [], q: '', kat: 'Semua' };

    function load() {
      muat(el);
      PCM.data.select('arsip_dokumen', 'select=*&order=dibuat.desc&limit=1000').then(function (r) { S.rows = r; draw(); }, function (e) { galat(el, ctx, e, load); });
    }
    function rows() {
      var q = S.q.trim().toLowerCase();
      var list = S.rows.filter(function (r) {
        return (S.kat === 'Semua' || r.kategori === S.kat) && (!q || ((r.judul || '') + ' ' + (r.nomor || '') + ' ' + (r.keterangan || '')).toLowerCase().indexOf(q) >= 0);
      });
      if (!list.length) return '<div class="empty">' + (S.rows.length ? 'Tidak ada dokumen yang cocok.' : 'Belum ada arsip dokumen. Tambahkan dengan tombol di atas.') + '</div>';
      return list.map(function (r) {
        var nb = (r.berkas || []).length, link = K.aman(r.tautan);
        return '<div class="task top-al"><div class="tg" style="width:96px"><span class="pill p-proc">' + esc(r.kategori || 'Lainnya') + '</span></div>' +
          '<div class="tx"><b>' + esc(r.judul) + '</b><small>' + (r.nomor ? '<span class="mono">' + esc(r.nomor) + '</span> · ' : '') + (r.tahun ? 'Tahun ' + esc(r.tahun) + ' · ' : '') + (nb ? nb + ' berkas' : 'Tanpa berkas') + (link ? ' · tautan' : '') + '</small>' +
            (r.keterangan ? '<small>' + esc(r.keterangan) + '</small>' : '') + '</div>' +
          '<div class="tside" data-id="' + esc(r.id) + '">' +
            (nb ? '<button class="btn sm" type="button" data-a="berkas">' + ic('doc', 'i-s') + 'Buka berkas</button>' : '') +
            (link ? '<a class="btn sm" href="' + esc(link) + '" target="_blank" rel="noopener">' + ic('link', 'i-s') + 'Tautan</a>' : '') +
            '<button class="btn sm ghost" type="button" data-a="ubah">Ubah</button><button class="btn sm ghost" type="button" data-a="hapus" aria-label="Hapus">' + ic('trash', 'i-s') + '</button></div></div>';
      }).join('');
    }
    function draw() {
      el.innerHTML =
        '<div class="card"><div class="card-h"><h2>Arsip dokumen</h2><button class="btn lime sm" type="button" data-a="tambah">' + ic('plus', 'i-s') + 'Tambah dokumen</button></div>' +
        '<div class="card-b stack"><div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="arQ" type="search" placeholder="Cari judul, nomor, atau keterangan" aria-label="Cari arsip" value="' + esc(S.q) + '"></div></div>' +
        '<div class="chips scroller" id="arChips" role="group" aria-label="Kategori"></div></div><div id="arList">' + rows() + '</div></div>';
      var chips = document.getElementById('arChips');
      function paint() {
        chips.innerHTML = ['Semua'].concat(KAT_ARSIP).map(function (k) {
          var n = k === 'Semua' ? S.rows.length : S.rows.filter(function (r) { return r.kategori === k; }).length;
          return '<button class="chip ' + (S.kat === k ? 'on' : '') + '" type="button" data-k="' + esc(k) + '" aria-pressed="' + (S.kat === k) + '">' + esc(k) + ' <span class="mono">' + n + '</span></button>';
        }).join('');
      }
      paint();
      chips.addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) { S.kat = b.getAttribute('data-k'); paint(); document.getElementById('arList').innerHTML = rows(); } });
      document.getElementById('arQ').addEventListener('input', function (e) { S.q = e.target.value; document.getElementById('arList').innerHTML = rows(); });
    }

    function formArsip(r) {
      r = r || {};
      var ada = (r.berkas || []).slice();
      K.form(r.id ? 'Ubah dokumen' : 'Tambah dokumen arsip',
        '<div class="fgrid">' +
          F('Judul dokumen', K.inp('arJudul', r.judul, 'maxlength="300"'), { f: 'arJudul', req: true, full: true }) +
          F('Kategori', K.sel('arKat', KAT_ARSIP, r.kategori || KAT_ARSIP[0]), { f: 'arKat' }) +
          F('Nomor dokumen', K.inp('arNo', r.nomor, 'maxlength="120"'), { f: 'arNo' }) +
          F('Tahun', K.inp('arThn', r.tahun || new Date().getFullYear(), 'type="number" min="1900" max="2200" inputmode="numeric"'), { f: 'arThn' }) +
          F('Tautan (opsional)', K.inp('arLink', r.tautan, 'type="url" maxlength="500" placeholder="https://…"'), { f: 'arLink' }) +
          F('Keterangan', K.ta('arKet', r.keterangan, 3, 'maxlength="2000"'), { f: 'arKet', full: true }) +
          (ada.length ? '<div class="field full"><label>Berkas tersimpan</label>' + ada.map(function (b, i) {
            return '<label class="chk"><input type="checkbox" data-hapus="' + i + '"> Hapus ' + esc(b.nama || 'berkas ' + (i + 1)) + '</label>';
          }).join('') + '</div>' : '') +
          F('Tambah berkas (foto atau PDF, maks 8 berkas)', '<input class="in" id="arFile" type="file" accept="image/png,image/jpeg,application/pdf" multiple>', { f: 'arFile', full: true }) +
        '</div>', 'Simpan',
        function (m) {
          var judul = K.v(m.root, 'arJudul'), link = K.v(m.root, 'arLink');
          if (!judul) throw new Error('Isi judul dokumen.');
          if (link && !K.aman(link)) throw new Error('Tautan harus diawali http:// atau https://');
          var buang = [].map.call(m.root.querySelectorAll('[data-hapus]:checked'), function (c) { return Number(c.getAttribute('data-hapus')); });
          var tetap = ada.filter(function (b, i) { return buang.indexOf(i) < 0; });
          var hapusPath = ada.filter(function (b, i) { return buang.indexOf(i) >= 0; }).map(function (b) { return b.path; });
          return K.unggah('sekretaris', m.$('#arFile').files).then(function (baru) {
            var rec = { judul: judul, kategori: K.v(m.root, 'arKat'), nomor: K.v(m.root, 'arNo') || null, tahun: K.n(m.root, 'arThn') || null,
              tautan: link || null, keterangan: K.v(m.root, 'arKet') || null, berkas: tetap.concat(baru) };
            return (r.id ? PCM.data.update('arsip_dokumen', 'id=eq.' + encodeURIComponent(r.id), rec) : PCM.data.insert('arsip_dokumen', rec)).then(function () {
              if (hapusPath.length) PCM.data.removeFile('berkas', hapusPath);
              K.toast('Dokumen tersimpan.'); load();
            }, function (e) { if (baru.length) PCM.data.removeFile('berkas', baru.map(function (b) { return b.path; })); throw e; });
          });
        });
    }

    el.onclick = function (e) {
      var b = e.target.closest('[data-a]');
      if (!b) return;
      var a = b.getAttribute('data-a'), box = b.closest('[data-id]'), id = box && box.getAttribute('data-id');
      var r = id && S.rows.filter(function (x) { return x.id === id; })[0];
      if (a === 'tambah') formArsip();
      else if (a === 'ubah' && r) formArsip(r);
      else if (a === 'berkas' && r) K.galeri(r.judul, r.berkas || []);
      else if (a === 'hapus' && r) hapusJalan(K, 'Hapus dokumen', 'Dokumen "' + r.judul + '" dan berkasnya dihapus permanen.', function () {
        return PCM.data.remove('arsip_dokumen', 'id=eq.' + encodeURIComponent(id)).then(function () {
          if ((r.berkas || []).length) PCM.data.removeFile('berkas', r.berkas.map(function (x) { return x.path; }));
          K.toast('Dokumen dihapus.'); load();
        });
      });
    };
    load();
  };
})();
