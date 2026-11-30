/* Panel Sekretaris: membaca surat masuk dan surat keluar dari tabel bersama (sama dengan yang diisi lewat Admin).
   Tahap 1 hanya menampilkan. Hak baca diatur RLS: akun lain tidak akan mendapat data. */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.panels = PCM.panels || {};

  var MASUK = { menunggu: 'Menunggu disposisi', didisposisi: 'Didisposisi', selesai: 'Selesai' };
  var KELUAR = {
    menunggu_acc: 'Menunggu ACC', ditolak: 'Ditolak', dikirim_staf: 'Menunggu cetak', dicetak: 'Dicetak & TTD',
    discan: 'Discan · siap kirim', dikirim: 'Dalam pengiriman', diterima: 'Diterima tujuan'
  };

  function tgl(t) {
    var n = Number(t);
    if (!n) return '-';
    return new Date(n).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function baru(a, b) { return Number(b.t || 0) - Number(a.t || 0); }

  PCM.panels.sekretaris = function (el, p, esc) {
    if (!el) return;

    function daftar(judul, rows, pihak, label) {
      var items = rows.slice().sort(baru).slice(0, 8).map(function (r) {
        return '<li><div><b>' + esc(r.perihal || '(tanpa perihal)') + '</b>' +
          '<small>' + esc(pihak(r) || '-') + ' · ' + esc(tgl(r.t)) + (r.no ? ' · ' + esc(r.no) : '') + '</small></div>' +
          '<span class="tag">' + esc(label[r.status] || r.status || '-') + '</span></li>';
      }).join('');
      return '<section class="sec"><h2>' + judul + '</h2>' +
        (items ? '<ul class="feed">' + items + '</ul>' : '<p class="muted">Belum ada surat.</p>') + '</section>';
    }

    function muat() {
      el.className = 'empty panel';
      el.innerHTML = '<p class="muted">Memuat surat…</p>';
      Promise.all([
        PCM.data.list('surat_masuk', 'id,no:data->>no,perihal:data->>perihal,asal:data->>ent,t:data->>t,status:data->>status', 1000),
        PCM.data.list('surat_keluar', 'id,no:data->>no,perihal:data->>perihal,tujuan:data->>ent,t:data->>t,status:data->>status', 1000)
      ]).then(function (x) {
        var m = x[0], k = x[1];
        el.innerHTML =
          '<div class="stats">' +
            '<div class="stat"><b>' + m.length + '</b><span>Surat masuk</span></div>' +
            '<div class="stat"><b>' + k.length + '</b><span>Surat keluar</span></div>' +
            '<div class="stat"><b>' + m.filter(function (r) { return r.status === 'menunggu'; }).length + '</b><span>Menunggu disposisi</span></div>' +
          '</div>' +
          daftar('Surat masuk terbaru', m, function (r) { return r.asal; }, MASUK) +
          daftar('Surat keluar terbaru', k, function (r) { return r.tujuan; }, KELUAR) +
          '<p class="muted note">Data ini sama dengan yang dikelola Admin. Untuk sementara halaman ini hanya menampilkan.</p>';
      }, function (e) {
        el.innerHTML = '<h2>Surat belum bisa dimuat</h2><p class="muted">' + esc(e.message || 'Periksa koneksi internet.') + '</p>' +
          '<button class="btn ghost" type="button" id="muatUlang">Coba lagi</button>';
        document.getElementById('muatUlang').addEventListener('click', muat);
      });
    }
    muat();
  };
})();
