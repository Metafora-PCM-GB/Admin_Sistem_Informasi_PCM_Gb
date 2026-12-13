/* Rekap sertifikat tanah dan bangunan: satu baris untuk satu tanah atau bangunan, memuat nomor dokumen, luas, lokasi, titik koordinat, atas nama, tanggal dan harga perolehan,
   tempat penyimpanan, masa berlaku, fungsi, dan kelengkapan isian. Dipakai di dua tempat dengan komponen yang sama:
   - menu Aset di panel AUM (tab Sertifikat): hanya milik AUM itu, dengan tombol Ubah per baris;
   - dashboard Majelis Wakaf (tab Rekap sertifikat): seluruh AUM, dikelompokkan per AUM, hanya-baca. Datanya dari fungsi database aset_aum_sertifikat.
   Bisa disaring (jenis, belum lengkap, pencarian) dan diunduh sebagai CSV yang dibuka langsung di Excel (pemisah titik koma, UTF-8 dengan BOM).
   Komponen ini tidak menyimpan apa pun; datanya selalu dari baris tabel aset yang diberikan pemanggil. */
(function () {
  'use strict';
  var PCM = window.PCM, C = PCM.asetJenis;

  function s(x) { return x == null ? '' : String(x).trim(); }
  function n(x) { return Number(x) || 0; }
  function jenisNama(a) { return C.J[a.jenis] ? C.J[a.jenis].judul : s(a.jenis); }
  function dokPendek(a) { return C.DM[a.jenis_dokumen] ? C.DM[a.jenis_dokumen].s : ''; }
  function dokNama(a) { return C.DM[a.jenis_dokumen] ? C.DM[a.jenis_dokumen].n : ''; }
  function asalNama(a) { return C.AM[a.asal_perolehan] ? C.AM[a.asal_perolehan].n : ''; }
  /* hanya lima jenis ini yang sudah berupa sertifikat hak atas tanah; AJB, AIW, girik, dan "belum" masih perlu ditindaklanjuti */
  var SERT = { shm: 1, wakaf: 1, hgb: 1, hp: 1, hpl: 1 }, BELUM = { belum: 1, ajb: 1, aiw: 1, girik: 1 };
  var BATAS = 730; // hari: masa berlaku yang habis dalam dua tahun dianggap hampir habis

  /* hari menuju berlaku_sampai (negatif = sudah lewat), atau null bila tidak diisi */
  function sisaHari(a) {
    var t = s(a.berlaku_sampai);
    return /^\d{4}-\d{2}-\d{2}/.test(t) ? PCM.kit.hari(t) : null;
  }

  function ringkas(list) {
    var r = { total: list.length, tanah: 0, bangunan: 0, luasTanah: 0, harga: 0, nilai: 0, lengkap: 0, kurang: 0, sertifikat: 0, belum: 0, segera: 0, dok: {} };
    list.forEach(function (a) {
      if (a.jenis === 'tanah') { r.tanah++; r.luasTanah += n(a.luas_m2); } else if (a.jenis === 'bangunan') r.bangunan++;
      r.harga += n(a.harga_perolehan); r.nilai += n(a.nilai);
      if (C.kurang(a).length) r.kurang++; else r.lengkap++;
      if (SERT[a.jenis_dokumen]) r.sertifikat++;
      if (BELUM[a.jenis_dokumen] || !s(a.jenis_dokumen)) r.belum++;
      var d = sisaHari(a);
      if (d != null && d <= BATAS) r.segera++;
      if (s(a.jenis_dokumen)) r.dok[a.jenis_dokumen] = (r.dok[a.jenis_dokumen] || 0) + 1;
    });
    return r;
  }

  /* ---------- CSV ---------- */
  function sel(v) {
    v = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(v) && !/^-\d+(?:[.,]\d+)?$/.test(v)) v = "'" + v; // sel yang diawali = + - @ dibaca Excel sebagai rumus (angka negatif murni, mis. garis lintang, dibiarkan)
    return /[";\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  /* garis lintang (0) atau bujur (1) untuk CSV: koma desimal supaya terbaca sebagai angka di Excel yang berpemisah titik koma */
  function koorSel(a, i) { return C.koorAda(a) ? C.koorTeks(a).split(', ')[i].replace('.', ',') : ''; }
  var HEAD = ['AUM', 'Kelompok AUM', 'Jenis aset', 'Nama aset', 'Jenis dokumen', 'Nomor dokumen', 'NIB', 'Luas (m²)', 'Lokasi', 'Latitude', 'Longitude', 'Atas nama', 'Asal perolehan',
    'Tanggal perolehan', 'Tahun beli', 'Harga perolehan (Rp)', 'Nilai tercatat (Rp)', 'Berlaku sampai', 'Disimpan di', 'Fungsi', 'Keterangan', 'Kelengkapan'];
  function csv(list) {
    var rows = [HEAD.map(sel).join(';')];
    list.forEach(function (a) {
      var k = C.kurang(a);
      rows.push([s(a.unit), s(a.kelompok), jenisNama(a), s(a.nama), dokNama(a), s(a.no_dokumen), s(a.nib), a.luas_m2 == null ? '' : n(a.luas_m2), s(a.lokasi), koorSel(a, 0), koorSel(a, 1), s(a.atas_nama), asalNama(a),
        s(a.tgl_perolehan).slice(0, 10), a.tahun_beli || '', a.harga_perolehan == null ? '' : n(a.harga_perolehan), a.nilai == null ? '' : n(a.nilai), s(a.berlaku_sampai).slice(0, 10),
        s(a.penyimpanan), s(a.fungsi), s(a.keterangan), k.length ? 'Belum diisi: ' + k.join(', ') : 'Lengkap'].map(sel).join(';'));
    });
    return rows.join('\r\n') + '\r\n';
  }
  function namaBerkas(unit) {
    var slug = s(unit).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'seluruh-aum';
    return 'rekap-sertifikat-' + slug + '-' + PCM.kit.iso() + '.csv';
  }
  function unduh(list, nama) {
    var blob = new Blob(['﻿' + csv(list)], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = nama; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  /* ---------- tampilan ---------- */
  function saring(list, S) {
    var q = S.q.trim().toLowerCase();
    return list.filter(function (a) {
      if (S.j && a.jenis !== S.j) return false;
      if (S.kurang && !C.kurang(a).length) return false;
      if (!q) return true;
      return [a.unit, a.kelompok, a.nama, a.no_dokumen, a.nib, a.atas_nama, a.lokasi, a.penyimpanan, a.fungsi, dokNama(a), C.koorTeks(a)].map(s).join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }

  /* o: { esc, ic, unit (kelompokkan per AUM), aksi (fungsi bila ada tombol Ubah), berkas (nama AUM untuk nama berkas CSV) } */
  function panel(host, list, o) {
    var K = PCM.kit, esc = o.esc, ic = o.ic, num = K.num, rp = K.rp;
    var S = { q: '', j: '', kurang: false };
    var R = ringkas(list);

    function kpi(a) {
      return '<div class="keu-kpi n4 as-sk">' + a.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b>' + (x[2] ? '<small class="hint">' + esc(x[2]) + '</small>' : '') + '</div>'; }).join('') + '</div>';
    }
    function dokRingkas() {
      var p = C.DOK.filter(function (d) { return R.dok[d.k]; }).map(function (d) { return '<span class="as-ch">' + esc(d.s) + ' <b>' + num(R.dok[d.k]) + '</b></span>'; });
      var tanpa = R.total - Object.keys(R.dok).reduce(function (t, k) { return t + R.dok[k]; }, 0);
      if (tanpa > 0) p.push('<span class="as-ch">Dokumen belum diisi <b>' + num(tanpa) + '</b></span>');
      return p.length ? '<div class="as-dokrk" aria-label="Jumlah menurut jenis dokumen">' + p.join('') + '</div>' : '';
    }
    function atas() {
      return kpi([
        ['Tanah dan bangunan', num(R.total), 'Tanah ' + num(R.tanah) + ' · bangunan ' + num(R.bangunan)],
        ['Luas tanah', num(R.luasTanah) + ' m²', 'Harga perolehan ' + (R.harga > 0 ? rp(R.harga) : 'belum diisi')],
        ['Data lengkap', num(R.lengkap) + ' dari ' + num(R.total), R.total ? Math.round(R.lengkap / R.total * 100) + '% terisi penuh' : ''],
        ['Perlu tindak lanjut', num(R.belum + R.segera), 'Belum bersertifikat ' + num(R.belum) + ' · masa berlaku hampir habis ' + num(R.segera)]
      ]) + dokRingkas();
    }
    function bar() {
      function chip(label, on, a, v) { return '<button class="chip' + (on ? ' on' : '') + '" type="button" data-sr="' + a + '"' + (v != null ? ' data-v="' + v + '"' : '') + ' aria-pressed="' + on + '">' + esc(label) + '</button>'; }
      return '<div class="toolbar"><div class="search">' + ic('search') + '<input class="in" id="srQ" type="search" placeholder="Cari nama, nomor, atas nama, lokasi" aria-label="Cari sertifikat" value="' + esc(S.q) + '" autocomplete="off"></div>' +
        '<button class="btn sm" type="button" data-sr="unduh">' + ic('down', 'i-s') + 'Unduh CSV</button></div>' +
        '<div class="chips scroller" role="group" aria-label="Saring">' + chip('Semua', !S.j && !S.kurang, 'j', '') + chip('Tanah (' + num(R.tanah) + ')', S.j === 'tanah', 'j', 'tanah') + chip('Bangunan (' + num(R.bangunan) + ')', S.j === 'bangunan', 'j', 'bangunan') +
        chip('Belum lengkap (' + num(R.kurang) + ')', S.kurang, 'kurang') + '</div>';
    }

    function baris(a, no) {
      var k = C.kurang(a), d = sisaHari(a), dp = dokPendek(a);
      var jmlBidang = a.jenis === 'tanah' && n(a.jumlah) > 1 ? ' · ' + num(a.jumlah) + ' bidang' : '';
      var dokSel = dp ? '<span class="pill ' + (SERT[a.jenis_dokumen] ? 'p-done' : 'p-wait') + '" title="' + esc(dokNama(a)) + '">' + esc(dp) + '</span>' : '<span class="hint">belum diisi</span>';
      var tglp = s(a.tgl_perolehan) ? K.tgl(a.tgl_perolehan) : a.tahun_beli ? String(a.tahun_beli) : '';
      var asal = asalNama(a);
      var hab = '';
      if (s(a.berlaku_sampai)) {
        hab = K.tgl(a.berlaku_sampai);
        if (d != null && d < 0) hab += '<small class="hint sr-lewat">sudah lewat</small>';
        else if (d != null && d <= BATAS) hab += '<small class="hint sr-lewat">hampir habis</small>';
      }
      /* isi sel dibungkus .sv supaya di HP (tabel jadi kartu) label dan isinya jadi dua kolom; sel kosong disembunyikan di HP */
      function td(l, v, c) { var kosong = v === '' || v == null; return '<td class="' + (c ? c + ' ' : '') + (kosong ? 'kosong' : '') + '" data-l="' + esc(l) + '"><div class="sv">' + (kosong ? '<span class="sr-k">–</span>' : v) + '</div></td>'; }
      return '<tr data-id="' + esc(a.id) + '"><td class="n" data-l="No">' + no + '</td>' +
        '<td class="nm" data-l="Aset"><b>' + esc(a.nama) + '</b><span class="hint">' + esc(jenisNama(a) + jmlBidang) + '</span></td>' +
        td('Dokumen', dokSel + (s(a.no_dokumen) ? '<span class="sr-no">' + esc(a.no_dokumen) + '</span>' : '') + (s(a.nib) ? '<small class="hint">NIB ' + esc(a.nib) + '</small>' : ''), 'sr-dok') +
        td('Atas nama', esc(s(a.atas_nama))) +
        td('Luas', n(a.luas_m2) > 0 ? num(a.luas_m2) + ' m²' : '', 'num') +
        td('Lokasi', esc(s(a.lokasi))) +
        td('Koordinat', C.koorAda(a) ? '<a class="as-peta" href="' + esc(C.petaUrl(a)) + '" target="_blank" rel="noopener noreferrer" title="Buka di Google Maps">' + esc(C.koorTeks(a)) + '</a><small class="hint">buka di peta</small>' : '', 'sr-koor') +
        td('Perolehan', (asal ? esc(asal) : '') + (tglp ? '<small class="hint">' + esc(tglp) + '</small>' : '')) +
        td('Harga perolehan', a.harga_perolehan == null ? '' : esc(rp(a.harga_perolehan)), 'num') +
        td('Nilai tercatat', n(a.nilai) > 0 ? esc(rp(a.nilai)) : '', 'num') +
        td('Berlaku sampai', hab) +
        td('Disimpan di', esc(s(a.penyimpanan))) +
        td('Fungsi', esc(s(a.fungsi)), 'sr-fn') +
        '<td data-l="Kelengkapan"><div class="sv">' + (k.length ? '<span class="pill p-wait" title="' + esc('Belum diisi: ' + k.join(', ')) + '">Kurang ' + k.length + '</span><small class="hint">' + esc(k.join(', ')) + '</small>' : '<span class="pill p-done">Lengkap</span>') + '</div></td>' +
        (o.aksi ? '<td class="act-c"><button class="btn xs" type="button" data-sr="ubah" data-id="' + esc(a.id) + '" aria-label="Ubah ' + esc(a.nama) + '">Ubah</button></td>' : '') + '</tr>';
    }
    function tabel() {
      var rows = saring(list, S);
      if (!list.length) return o.kosong || '<div class="empty">Belum ada tanah atau bangunan yang dicatat.</div>';
      if (!rows.length) return '<div class="empty">Tidak ada data yang cocok dengan pencarian atau saringan.</div>';
      var kolom = 14 + (o.aksi ? 1 : 0), out = [], no = 0, urut = [], idx = {};
      rows.forEach(function (a) {
        var u = s(a.unit_id) || s(a.unit);
        if (!idx.hasOwnProperty(u)) { idx[u] = []; urut.push(u); }
        idx[u].push(a);
      });
      urut.forEach(function (u, ui) {
        var g = idx[u], T = ringkas(g);
        if (o.unit && ui > 0) out.push('<tr class="as-gap" aria-hidden="true"><td colspan="' + kolom + '"></td></tr>');
        if (o.unit) out.push('<tr class="as-grp"><td colspan="' + kolom + '">' + (n(g[0].urut) ? n(g[0].urut) + ' · ' : '') + esc(g[0].unit) + ' <span class="hint">· ' + esc(s(g[0].kelompok)) + ' · ' + num(g.length) + ' catatan · tanah ' + num(T.luasTanah) + ' m²</span></td></tr>');
        g.forEach(function (a) { out.push(baris(a, ++no)); });
      });
      var Tt = ringkas(rows);
      out.push('<tr class="as-total"><td class="n"></td><td class="nm" data-l="Total"><b>Total ' + num(rows.length) + ' catatan</b><span class="hint">luas hanya tanah</span></td><td></td><td></td>' +
        '<td class="num" data-l="Luas tanah"><b>' + num(Tt.luasTanah) + ' m²</b></td><td></td><td></td><td></td>' +
        '<td class="num" data-l="Harga perolehan"><b>' + (Tt.harga > 0 ? esc(rp(Tt.harga)) : '–') + '</b></td><td class="num" data-l="Nilai tercatat"><b>' + (Tt.nilai > 0 ? esc(rp(Tt.nilai)) : '–') + '</b></td><td></td><td></td><td></td><td></td>' + (o.aksi ? '<td></td>' : '') + '</tr>');
      return '<div class="tbl-wrap"><table class="tbl lst as-sert" aria-label="Rekap sertifikat"><thead><tr><th class="n">No</th><th>Aset</th><th>Dokumen</th><th>Atas nama</th><th class="num">Luas</th><th>Lokasi</th><th>Koordinat</th>' +
        '<th>Perolehan</th><th class="num">Harga perolehan</th><th class="num">Nilai tercatat</th><th>Berlaku sampai</th><th>Disimpan di</th><th>Fungsi</th><th>Kelengkapan</th>' + (o.aksi ? '<th></th>' : '') + '</tr></thead><tbody>' + out.join('') + '</tbody></table></div>';
    }

    host.innerHTML = '<div class="card"><div class="card-h"><h2>Rekap sertifikat tanah dan bangunan</h2><span class="hint">' + (o.unit ? 'seluruh AUM · ' : '') + num(R.total) + ' catatan</span></div>' +
      '<div class="card-b stack as-srb">' + atas() + '<div id="srBar">' + bar() + '</div></div><div id="srTabel">' + tabel() + '</div></div>';

    function segar() { var t = host.querySelector('#srTabel'), b = host.querySelector('#srBar'); if (t) t.innerHTML = tabel(); if (b) { var q = b.querySelector('#srQ'), f = q && document.activeElement === q; b.innerHTML = bar(); if (f) { var q2 = b.querySelector('#srQ'); q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); } } }
    host.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-sr]') : null;
      if (!b || !host.contains(b)) return;
      var a = b.getAttribute('data-sr');
      if (a === 'j') { S.j = b.getAttribute('data-v') || ''; if (!S.j) S.kurang = false; segar(); }
      else if (a === 'kurang') { S.kurang = !S.kurang; segar(); }
      else if (a === 'unduh') unduh(saring(list, S), namaBerkas(o.berkas));
      else if (a === 'ubah' && o.aksi) { var r = list.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; if (r) o.aksi(r); }
    });
    host.addEventListener('input', function (e) {
      if (!e.target || e.target.id !== 'srQ') return;
      S.q = e.target.value;
      var t = host.querySelector('#srTabel'); if (t) t.innerHTML = tabel();
    });
  }

  PCM.asetSertifikat = { panel: panel, ringkas: ringkas, saring: saring, csv: csv, unduh: unduh, namaBerkas: namaBerkas, HEAD: HEAD };
})();
