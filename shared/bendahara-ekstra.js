/* Tambahan panel Bendahara yang memakai tabel keuangan_ekstra: kunci periode, koreksi uraian, kwitansi,
   riwayat cocokkan saldo, anggaran tahunan, piutang dan hutang.
   Dimuat sebelum bendahara.js. bendahara.js memanggilnya lewat PCM.bend dan menyerahkan objek A berisi keadaan panel
   (S) dan fungsi bantu miliknya. Semua penulisan lewat fungsi database (kunci_periode, koreksi_uraian, kwitansi_nomor,
   rekon_simpan, anggaran_simpan, utang_catat, utang_bayar, utang_batal); tabelnya hanya bisa dibaca dari sini. */
(function () {
  'use strict';
  var PCM = window.PCM;
  var B = PCM.bend = {};
  var KAT_ANG = ['Sekretariat', 'Majelis', 'Hutang', 'Lain-lain'];

  B.COLS = 'id,tipe:data->>tipe,y:data->>y,m:data->>m,aktif:data->>aktif,kat:data->>kat,kas:data->>kas,uraian:data->>uraian,asal:data->>asal,alasan:data->>alasan,' +
    'oleh:data->>oleh,t:data->>t,riwayat:data->riwayat,no:data->>no,nominal:data->>nominal,jenis:data->>jenis,pihak:data->>pihak,ket:data->>ket,' +
    'tempo:data->>tempo,bayar:data->bayar,batal:data->batal,baris:data->baris,catatan:data->>catatan,selisih:data->>selisih';

  function pad2(n) { return String(n).padStart(2, '0'); }
  /* bulan pembukuan menurut WIB, sama dengan perhitungan di database */
  function kunciBulan(t) { return new Date(Number(t) + 7 * 36e5).toISOString().slice(0, 7); }
  function nomor(v) { return Number(v) || 0; }
  function ekstra(S, tipe) { return (S.eks || []).filter(function (e) { return e.tipe === tipe; }); }
  function tglJam(A, t) { var d = new Date(Number(t)); return Number(t) ? A.K().tgl(Number(t)) + ' ' + pad2(d.getHours()) + '.' + pad2(d.getMinutes()) : ''; }

  /* dipanggil setiap kali data selesai dimuat: peta periode terkunci, dan uraian koreksi menimpa uraian asli di tampilan */
  B.olah = function (S) {
    var kor = {};
    S.kunci = {};
    (S.eks || []).forEach(function (e) {
      if (e.tipe === 'kunci' && String(e.aktif) === 'true') S.kunci[String(e.id).slice(6)] = e;
      if (e.tipe === 'koreksi') kor[e.kas] = e;
    });
    S.rows.forEach(function (r) {
      if (r.tipe === 'kas' && kor[r.id] && kor[r.id].uraian) { r.uraianAsal = r.uraian; r.uraian = kor[r.id].uraian; r.koreksi = kor[r.id]; }
    });
  };
  B.terkunci = function (S, t) { return !!(S.kunci && S.kunci[kunciBulan(t)]); };
  B.kunciPeriode = function (S) { return S.m === 'all' || !S.kunci ? null : S.kunci[S.y + '-' + pad2(S.m + 1)] || null; };

  /* ---------- kunci periode ---------- */
  B.formKunci = function (A) {
    var S = A.S, k = A.K(), F = k.F, esc = A.ctx.esc;
    if (S.m === 'all') { k.toast('Pilih satu bulan dulu. Kunci berlaku per bulan.'); return; }
    var e = B.kunciPeriode(S), lbl = A.perLabel(S.y, S.m), buka = !!e;
    var info = buka
      ? '<p style="margin:0"><b>' + esc(lbl) + '</b> sedang dikunci' + (e.oleh ? ' oleh ' + esc(e.oleh) : '') + (Number(e.t) ? ' pada ' + esc(tglJam(A, e.t)) : '') + '.</p>' +
        '<p class="hint" style="margin:0">Selama terkunci, transaksi bulan itu tidak bisa dicatat, dibatalkan, atau dikoreksi uraiannya. Membuka kunci dicatat beserta alasannya.</p>'
      : '<p style="margin:0">Kunci <b>' + esc(lbl) + '</b> setelah bukunya dicocokkan dan dilaporkan.</p>' +
        '<p class="hint" style="margin:0">Selama terkunci, transaksi bulan itu tidak bisa dicatat, dibatalkan, atau dikoreksi uraiannya. Kunci bisa dibuka lagi dengan alasan, dan setiap kunci atau buka kunci tercatat.</p>';
    k.form(buka ? 'Buka kunci periode' : 'Kunci periode',
      '<div class="stack">' + info + F(buka ? 'Alasan membuka kunci' : 'Catatan (opsional)', k.inp('kpAl', '', 'maxlength="300" placeholder="' + (buka ? 'mis. Ada nota yang terlewat' : 'mis. Laporan bulan ini sudah diserahkan') + '"'), { f: 'kpAl', req: buka }) + '</div>',
      buka ? 'Buka kunci' : 'Kunci periode',
      function (mm) {
        var al = k.v(mm.root, 'kpAl');
        if (buka && !al) throw new Error('Isi alasan membuka kunci.');
        return PCM.data.rpc('kunci_periode', { p_y: S.y, p_m: S.m + 1, p_kunci: !buka, p_alasan: al || null }, A.hdr()).then(A.muat).then(function () {
          k.toast(buka ? 'Kunci ' + lbl + ' dibuka.' : lbl + ' dikunci.'); A.ulang();
        });
      });
  };

  /* ---------- koreksi uraian ---------- */
  B.formKoreksi = function (A, r) {
    var k = A.K(), F = k.F, esc = A.ctx.esc;
    k.form('Koreksi uraian',
      '<div class="stack"><p class="hint" style="margin:0">Hanya uraian yang bisa dikoreksi. Nominal, tanggal, dan kategori tetap; bila salah, batalkan lalu catat ulang. Uraian asli tetap tersimpan dan koreksinya tercatat beserta alasannya.</p>' +
      '<div><b>' + esc(r.uraian || '') + '</b><div class="hint">' + esc(k.tgl(Number(r.t))) + ' · ' + esc(r.kat || '') + ' · ' + A.rp(A.nom(r)) + '</div></div>' +
      F('Uraian baru', k.inp('koUr', r.uraian || '', 'maxlength="500"'), { f: 'koUr', req: true }) +
      F('Alasan koreksi', k.inp('koAl', '', 'maxlength="300" placeholder="mis. Salah ketik nama"'), { f: 'koAl', req: true }) + '</div>',
      'Simpan koreksi',
      function (mm) {
        var ur = k.v(mm.root, 'koUr'), al = k.v(mm.root, 'koAl');
        if (!ur) throw new Error('Isi uraian baru.');
        if (ur === (r.uraian || '')) throw new Error('Uraian baru sama dengan uraian sekarang.');
        if (!al) throw new Error('Isi alasan koreksi.');
        return PCM.data.rpc('koreksi_uraian', { p_id: r.id, p_uraian: ur, p_alasan: al }, A.hdr()).then(A.muat).then(function () { k.toast('Uraian dikoreksi.'); A.ulang(); });
      });
  };

  /* ---------- kwitansi pemasukan (PDF A5) ---------- */
  var SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  function terbilang(n) {
    n = Math.floor(n);
    if (n < 12) return SATUAN[n];
    if (n < 20) return terbilang(n - 10) + ' belas';
    if (n < 100) return terbilang(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + terbilang(n % 10) : '');
    if (n < 200) return 'seratus' + (n > 100 ? ' ' + terbilang(n - 100) : '');
    if (n < 1000) return terbilang(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + terbilang(n % 100) : '');
    if (n < 2000) return 'seribu' + (n > 1000 ? ' ' + terbilang(n - 1000) : '');
    var u = [[1e12, 'triliun'], [1e9, 'miliar'], [1e6, 'juta'], [1e3, 'ribu']];
    for (var i = 0; i < u.length; i++) {
      if (n >= u[i][0]) return terbilang(Math.floor(n / u[i][0])) + ' ' + u[i][1] + (n % u[i][0] ? ' ' + terbilang(n % u[i][0]) : '');
    }
    return '';
  }
  B.terbilang = function (n) { var s = n > 0 ? terbilang(n) : 'nol'; return s.charAt(0).toUpperCase() + s.slice(1) + ' rupiah'; };

  B.kwitansi = function (A, r) {
    var k = A.K();
    return PCM.data.rpc('kwitansi_nomor', { p_id: r.id }, A.hdr()).then(function (no) {
      return Promise.all([A.pdf(), A.gambarKop()]).then(function (hs) {
        var lib = hs[0], gb = hs[1];
        var T = A.pdfTeks, doc = new lib.jsPDF({ unit: 'mm', format: 'a5', orientation: 'landscape' }), y = 16, v = A.nom(r);
        /* kop surat versi kecil (kertas A5 mendatar), lalu judul dan nomor kwitansi */
        y = PCM.pdf.kop(doc, gb, 0.72) + 9;
        doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text('KWITANSI', 105, y, { align: 'center' }); y += 6;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text('No. ' + T(no), 105, y, { align: 'center' }); y += 9;
        var cara = r.metode === 'transfer' ? 'Transfer ' + (r.via === 'E-Wallet' ? 'e-wallet ' : 'bank ') + (r.kanal || '') : r.metode === 'tunai' ? 'Tunai' : '';
        var baris = [
          ['Telah terima dari', r.sub || r.kat || '-'],
          ['Uang sejumlah', B.terbilang(v)],
          ['Untuk pembayaran', (r.kat || '') + (r.sub ? ' - ' + r.sub : '') + (r.uraian ? ': ' + r.uraian : '')]
        ];
        if (cara) baris.push(['Cara bayar', cara]);
        baris.forEach(function (b) {
          var isi = doc.splitTextToSize(T(b[1]), 130);
          /* kertas A5 hanya muat sampai empat baris per isian (uraian bisa 500 huruf): sisanya dipotong dengan tanda titik tiga */
          if (isi.length > 4) { isi = isi.slice(0, 4); isi[3] = isi[3].replace(/\s*\S{0,3}$/, '') + '...'; }
          doc.setFont('helvetica', 'bold'); doc.text(b[0], 15, y); doc.setFont('helvetica', 'normal'); doc.text(':', 52, y);
          doc.text(isi, 56, y); y += Math.max(1, isi.length) * 5 + 3;
        });
        y += 3; doc.setLineWidth(0.4); doc.line(15, y, 85, y);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('Rp ' + k.num(v), 50, y + 8, { align: 'center' });
        doc.line(15, y + 12, 85, y + 12);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
        doc.text('Gombong, ' + T(k.tglPanjang(Number(r.t))), 195, y, { align: 'right' });
        doc.text('Bendahara', 160, y + 7, { align: 'center' });
        doc.text('(................................)', 160, y + 30, { align: 'center' });
        doc.setFontSize(8); doc.text('Nomor kwitansi tercatat di sistem keuangan PCM Gombong.', 15, 140);
        doc.save('Kwitansi-' + String(no).replace(/[^A-Za-z0-9]+/g, '-') + '.pdf');
        k.toast('Kwitansi ' + no + ' diunduh.');
      });
    }).catch(function (e) { k.toast('Kwitansi gagal dibuat: ' + ((e && e.message) || e)); });
  };

  /* ---------- anggaran tahunan per kategori pengeluaran ---------- */
  function anggaranTahun(S) {
    var ang = {};
    ekstra(S, 'anggaran').forEach(function (e) { if (nomor(e.y) === S.y) ang[e.kat] = nomor(e.nominal); });
    return ang;
  }
  function pakaiTahun(A) {
    var p = {};
    A.kas().forEach(function (r) { if (A.ok(r) && r.jenis === 'keluar' && new Date(Number(r.t)).getFullYear() === A.S.y) p[r.kat] = (p[r.kat] || 0) + A.nom(r); });
    return p;
  }
  B.htmlAnggaran = function (A) {
    var esc = A.ctx.esc, rp = A.rp, S = A.S, ang = anggaranTahun(S), pk = pakaiTahun(A);
    var ada = KAT_ANG.some(function (c) { return ang[c] > 0; });
    var isi = KAT_ANG.map(function (c) {
      var a = ang[c] || 0, p = pk[c] || 0, pct = a > 0 ? p / a : 0, lebih = a > 0 && p > a;
      var ket = a > 0 ? (lebih ? '<span style="color:var(--red)">Melebihi ' + rp(p - a) + '</span>' : 'Sisa ' + rp(a - p)) : (p > 0 ? 'Belum ada anggaran' : '<span class="hint">Belum diatur</span>');
      return '<div class="ang-r" data-kat="' + esc(c) + '"><div class="ang-t"><b>' + esc(c) + '</b><span>' + rp(p) + (a > 0 ? ' dari ' + rp(a) : '') + '</span></div>' +
        (a > 0 ? '<div class="kb-bar' + (lebih ? ' over' : pct >= 0.8 ? ' warn' : '') + '"><i style="width:' + Math.min(100, Math.round(pct * 100)) + '%"></i></div>' : '') +
        '<div class="hint ang-s">' + (a > 0 ? Math.round(pct * 100) + '% terpakai · ' : '') + ket + '</div></div>';
    }).join('');
    return '<div class="card" id="bdAng"><div class="card-h"><h2>Anggaran ' + S.y + '</h2><button class="btn sm" type="button" id="bdAngAtur">' + A.ctx.ic('pen', 'i-s') + 'Atur anggaran</button></div>' +
      '<div class="card-b stack">' + (ada ? '' : '<p class="hint" style="margin:0">Belum ada anggaran ' + S.y + '. Atur anggaran tiap kategori pengeluaran untuk melihat sisa dan peringatan saat hampir habis. Terpakai dihitung dari seluruh pengeluaran tahun ' + S.y + '.</p>') +
      '<div class="ang">' + isi + '</div></div></div>';
  };
  B.pasangAnggaran = function (A, root) {
    var b = root.querySelector('#bdAngAtur');
    if (b) b.addEventListener('click', function () { B.formAnggaran(A); });
  };
  B.formAnggaran = function (A) {
    var k = A.K(), F = k.F, S = A.S, ang = anggaranTahun(S);
    var m = k.form('Atur anggaran ' + S.y,
      '<div class="stack"><p class="hint" style="margin:0">Isi batas pengeluaran setahun untuk tiap kategori. Kosongkan atau isi 0 untuk menghapus anggaran kategori itu.</p><div class="fgrid">' +
      KAT_ANG.map(function (c, i) { return F(c, k.inp('agK' + i, ang[c] ? Number(ang[c]).toLocaleString('id-ID') : '', 'inputmode="numeric" autocomplete="off" placeholder="0"'), { f: 'agK' + i }); }).join('') + '</div></div>',
      'Simpan anggaran',
      function (mm) {
        var ubah = [];
        KAT_ANG.forEach(function (c, i) { var n = k.n(mm.root, 'agK' + i); if (n !== (ang[c] || 0)) ubah.push([c, n]); });
        if (!ubah.length) throw new Error('Belum ada angka yang berubah.');
        return ubah.reduce(function (p, x) { return p.then(function () { return PCM.data.rpc('anggaran_simpan', { p_y: S.y, p_kat: x[0], p_nominal: x[1] }, A.hdr()); }); }, Promise.resolve())
          .then(A.muat).then(function () { k.toast('Anggaran ' + S.y + ' disimpan.'); A.ulang(); });
      });
    KAT_ANG.forEach(function (c, i) { var el = m.$('#agK' + i); if (el) k.angka(el); });
  };

  /* ---------- riwayat cocokkan saldo ---------- */
  B.simpanRekon = function (A, baris, catatan) {
    return PCM.data.rpc('rekon_simpan', { p: { baris: baris, catatan: catatan || '' } }, A.hdr()).then(A.muat);
  };
  B.htmlRekon = function (A) {
    var esc = A.ctx.esc, rpS = A.rpS, list = ekstra(A.S, 'rekon').sort(function (a, b) { return Number(b.t) - Number(a.t); });
    var kepala = '<div class="card-b" style="padding-bottom:0"><button class="btn sm" type="button" id="bdCocokBaru">' + A.ctx.ic('check', 'i-s') + 'Cocokkan saldo sekarang</button></div>';
    if (!list.length) return kepala + '<div class="empty">Belum ada hasil pencocokan yang disimpan. Isi saldo sebenarnya di Cocokkan saldo, lalu tekan Simpan hasil.</div>';
    return kepala + '<div class="card-b stack">' + list.map(function (e) {
      var sel = nomor(e.selisih), bs = Array.isArray(e.baris) ? e.baris : [];
      return '<div class="hs" data-rk="' + esc(e.id) + '"><div class="hs-h"><div><b>' + esc(tglJam(A, e.t)) + '</b><div class="hint">Dicocokkan oleh ' + esc(e.oleh || '-') + '</div></div>' +
        (sel === 0 ? '<span class="pill p-done">Cocok</span>' : '<span class="pill ' + (sel > 0 ? 'p-proc' : 'p-late') + '">Selisih ' + (sel > 0 ? '+' : '') + rpS(sel) + '</span>') + '</div>' +
        bs.map(function (b) {
          var s = nomor(b.selisih);
          return '<div class="hs-r"><span>' + esc(b.label || '') + '</span><b' + (s ? ' style="color:var(--' + (s > 0 ? 'green' : 'red') + ')"' : '') + '>' + (s === 0 ? 'Cocok' : (s > 0 ? '+' : '') + rpS(s)) + '</b>' +
            '<span class="hint">buku ' + rpS(nomor(b.buku)) + ' · sebenarnya ' + rpS(nomor(b.nyata)) + '</span></div>';
        }).join('') + (e.catatan ? '<div class="hint">Catatan: ' + esc(e.catatan) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  };

  /* ---------- piutang dan hutang ---------- */
  function utangList(A) {
    var byId = {}; A.kas().forEach(function (r) { byId[r.id] = r; });
    return ekstra(A.S, 'utang').map(function (u) {
      var tb = (Array.isArray(u.bayar) ? u.bayar : []).reduce(function (a, b) { var c = byId[b.kas]; return c && A.ok(c) ? a + A.nom(c) : a; }, 0), nm = nomor(u.nominal);
      var batal = !!(u.batal && typeof u.batal === 'object'), sisa = batal ? 0 : Math.max(0, nm - tb), tempo = Number(u.tempo) || 0;
      return { u: u, nm: nm, tb: tb, sisa: sisa, batal: batal, tempo: tempo, lewat: !batal && sisa > 0 && tempo > 0 && new Date(tempo).setHours(23, 59, 59, 999) < Date.now() };
    }).sort(function (a, b) {
      var ra = a.batal ? 2 : a.sisa > 0 ? 0 : 1, rb = b.batal ? 2 : b.sisa > 0 ? 0 : 1;
      if (ra !== rb) return ra - rb;
      if (ra === 0 && (a.tempo || b.tempo)) return (a.tempo || 9e15) - (b.tempo || 9e15);
      return Number(b.u.t) - Number(a.u.t);
    });
  }
  B.ringkasUtang = function (A) {
    var l = utangList(A).filter(function (x) { return !x.batal && x.sisa > 0; });
    function jml(j) { return l.filter(function (x) { return x.u.jenis === j; }).reduce(function (a, x) { return a + x.sisa; }, 0); }
    return { piutang: jml('piutang'), hutang: jml('hutang'), lewat: l.filter(function (x) { return x.lewat; }) };
  };
  B.htmlUtang = function (A) {
    var esc = A.ctx.esc, rp = A.rp, k = A.K(), l = utangList(A), r = B.ringkasUtang(A);
    var atas = '<div class="card-b stack"><div class="keu-kpi ut-kpi">' +
      '<div class="km"><span>Piutang belum diterima</span><b>' + rp(r.piutang) + '</b></div>' +
      '<div class="kk"><span>Hutang belum dibayar</span><b>' + rp(r.hutang) + '</b></div>' +
      '<div class="' + (r.lewat.length ? 'kk' : '') + '"><span>Lewat jatuh tempo</span><b>' + r.lewat.length + '</b></div></div>' +
      '<div><button class="btn lime sm" type="button" id="bdUtBaru">' + A.ctx.ic('plus', 'i-s') + 'Catat piutang atau hutang</button></div>' +
      '<p class="hint" style="margin:0">Piutang adalah uang PCM yang belum diterima, hutang adalah uang PCM yang belum dibayar. Pelunasannya dicatat sebagai pemasukan kategori Piutang atau pengeluaran kategori Hutang lewat tombol Terima atau Bayar, supaya saldo kas ikut berubah.</p></div>';
    if (!l.length) return atas + '<div class="empty">Belum ada catatan piutang atau hutang.</div>';
    return atas + '<div class="ut">' + l.map(function (x) {
      var u = x.u, piu = u.jenis === 'piutang', pct = x.nm > 0 ? Math.min(100, Math.round(x.tb / x.nm * 100)) : 0;
      var st = x.batal ? '<span class="pill">Dibatalkan</span>' : x.sisa === 0 ? '<span class="pill p-done">Lunas</span>' : x.lewat ? '<span class="pill p-late">Lewat jatuh tempo</span>' : '<span class="pill p-proc">Berjalan</span>';
      return '<div class="ut-r' + (x.batal ? ' batal' : '') + '" data-ut="' + esc(u.id) + '"><div class="ut-i"><div class="ut-p"><span class="pill ' + (piu ? 'p-proc' : 'p-wait') + '">' + (piu ? 'Piutang' : 'Hutang') + '</span> <b>' + esc(u.pihak || '') + '</b> ' + st + '</div>' +
        (u.ket ? '<div class="hint">' + esc(u.ket) + '</div>' : '') +
        '<div class="hint">Dicatat ' + esc(tglJam(A, u.t)) + ' oleh ' + esc(u.oleh || '-') + (x.tempo ? ' · jatuh tempo ' + esc(k.tgl(x.tempo)) : '') + '</div>' +
        (x.batal && u.batal && u.batal.alasan ? '<div class="hint">Dibatalkan oleh ' + esc(u.batal.oleh || '-') + ': ' + esc(u.batal.alasan) + '</div>' : '') + '</div>' +
        '<div class="ut-n"><b>' + rp(x.sisa) + '</b><div class="hint">sisa dari ' + rp(x.nm) + '</div>' + (x.tb ? '<div class="hint">terbayar ' + rp(x.tb) + '</div>' : '') + '</div>' +
        (x.batal ? '' : '<div class="kb-bar ut-b"><i style="width:' + pct + '%"></i></div>') +
        (x.batal || x.sisa === 0 ? '' : '<div class="ut-a"><button class="btn xs" type="button" data-ut-bayar="' + esc(u.id) + '">' + (piu ? 'Terima' : 'Bayar') + '</button>' +
          (x.tb ? '' : '<button class="btn xs ghost" type="button" data-ut-batal="' + esc(u.id) + '">Batalkan</button>') + '</div>') + '</div>';
    }).join('') + '</div>';
  };
  B.pasangUtang = function (A, root) {
    var S = A.S;
    function cari(id) { return utangList(A).filter(function (x) { return x.u.id === id; })[0]; }
    var nb = root.querySelector('#bdUtBaru');
    if (nb) nb.addEventListener('click', function () { B.formUtang(A); });
    [].forEach.call(root.querySelectorAll('[data-ut-bayar]'), function (b) {
      b.addEventListener('click', function () {
        var x = cari(b.getAttribute('data-ut-bayar')); if (!x) return;
        A.formKas(x.u.jenis === 'hutang' ? 'keluar' : 'masuk', null, { id: x.u.id, jenis: x.u.jenis, pihak: x.u.pihak, sisa: x.sisa });
      });
    });
    [].forEach.call(root.querySelectorAll('[data-ut-batal]'), function (b) {
      b.addEventListener('click', function () {
        var x = cari(b.getAttribute('data-ut-batal')); if (!x) return;
        A.formAlasan('Batalkan catatan', '<b>' + A.ctx.esc(x.u.pihak || '') + '</b> · ' + A.rp(x.nm) + '. Catatan ditandai batal dan tidak dihitung lagi.', 'Alasan', 'mis. Salah catat',
          function (al) { return A.jalankan(PCM.data.rpc('utang_batal', { p_id: x.u.id, p_alasan: al }, A.hdr()), 'Catatan dibatalkan.'); });
      });
    });
  };
  B.formUtang = function (A) {
    var k = A.K(), F = k.F, S = A.S;
    var m = k.form('Catat piutang atau hutang',
      '<div class="stack"><div class="fgrid">' +
        F('Jenis', k.sel('utJn', ['Hutang', 'Piutang'], 'Hutang'), { f: 'utJn', req: true }) +
        F('Nominal (Rp)', k.inp('utNom', '', 'inputmode="numeric" autocomplete="off" placeholder="0"'), { f: 'utNom', req: true }) +
        F('Nama pihak', k.inp('utPh', '', 'maxlength="120" placeholder="mis. CV Percetakan Gombong"'), { f: 'utPh', req: true }) +
        F('Jatuh tempo (opsional)', k.inp('utTp', '', 'type="date"'), { f: 'utTp' }) +
        F('Keterangan (opsional)', k.inp('utKt', '', 'maxlength="300" placeholder="mis. Cetak buletin Ramadan"'), { f: 'utKt', full: true }) +
      '</div><p class="hint" style="margin:0">Mencatat tidak mengubah saldo kas. Saldo berubah saat pelunasan dicatat lewat tombol Bayar atau Terima.</p></div>',
      'Simpan',
      function (mm) {
        var jn = mm.$('#utJn').value === 'Piutang' ? 'piutang' : 'hutang', nm = k.n(mm.root, 'utNom'), ph = k.v(mm.root, 'utPh'), tp = k.v(mm.root, 'utTp'), kt = k.v(mm.root, 'utKt');
        if (!nm) throw new Error('Isi nominal.');
        if (!ph) throw new Error('Isi nama pihak.');
        var t = tp ? k.fromIso(tp) : null;
        return PCM.data.rpc('utang_catat', { p: { jenis: jn, pihak: ph, ket: kt, nominal: String(nm), tempo: t ? String(t) : '' } }, A.hdr()).then(A.muat).then(function () {
          S.tab = 'utang'; k.toast((jn === 'hutang' ? 'Hutang ' : 'Piutang ') + A.rp(nm) + ' tercatat.'); A.ulang();
        });
      });
    k.angka(m.$('#utNom'));
  };

  /* ---------- pengingat di Dashboard ---------- */
  B.pengingat = function (A) {
    var esc = A.ctx.esc, rp = A.rp, S = A.S, out = [], r = B.ringkasUtang(A);
    if (r.lewat.length) {
      out.push('<b>' + r.lewat.length + ' piutang atau hutang lewat jatuh tempo (sisa ' + rp(r.lewat.reduce(function (a, x) { return a + x.sisa; }, 0)) + '):</b> ' +
        esc(r.lewat.map(function (x) { return (x.u.jenis === 'hutang' ? 'hutang ke ' : 'piutang dari ') + (x.u.pihak || '-'); }).join(', ')) + '. <a href="#riwayat" data-ke-tab="utang">Buka Piutang dan hutang</a>.');
    }
    var ang = anggaranTahun(S), pk = pakaiTahun(A), lebih = KAT_ANG.filter(function (c) { return ang[c] > 0 && (pk[c] || 0) > ang[c]; });
    if (lebih.length) out.push('<b>Anggaran ' + S.y + ' terlampaui:</b> ' + esc(lebih.map(function (c) { return c + ' (' + rp(pk[c]) + ' dari ' + rp(ang[c]) + ')'; }).join(', ')) + '. <a href="#keluar">Buka Pengeluaran</a>.');
    return out.length ? '<p class="hint" style="margin:0" id="bdEkstra">' + out.join('<br>') + '</p>' : '';
  };
})();
