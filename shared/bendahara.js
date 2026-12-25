/* Panel Bendahara. Data keuangan sama dengan menu Bendahara di aplikasi Admin (tabel keuangan).
   Tidak ada PIN: akun Bendahara dan Superadmin masuk lewat login dan role, dan database (fungsi bendahara_aktif) meloloskan
   hanya kedua role itu. Mencatat pemasukan, pengeluaran, dan pembatalan lewat fungsi database catat_kas dan batalkan_kas, yang
   memeriksa role. Transaksi yang sudah tercatat tidak bisa diubah, hanya dibatalkan. */
(function () {
  'use strict';
  var PCM = window.PCM;
  PCM.panels = PCM.panels || {};

  var COLS = 'id,tipe:data->>tipe,jenis:data->>jenis,t:data->>t,kat:data->>kat,sub:data->>sub,uraian:data->>uraian,' +
    'nominal:data->>nominal,batal:data->batal,status:data->>status,penerima:data->>penerima,keperluan:data->>keperluan,' +
    'kasbon:data->>kasbon,perihal:data->>perihal,dari:data->>dari,no:data->>no,nota:data->nota,metode:data->>metode,via:data->>via,kanal:data->>kanal,alasan:data->>alasan,catatan:data->>catatan,selesai:data->selesai,oleh:data->>oleh,dibuat:data->>dibuat';
  var KAT_MASUK = ['Infak AUM', 'SWO AUM', 'Infak Umum', 'Piutang'];
  var KAT_KELUAR = ['Sekretariat', 'Majelis', 'Hutang', 'Lain-lain'];
  var KB_ST = { diajukan: 'Menunggu persetujuan', berjalan: 'Berjalan', selesai: 'Selesai', ditolak: 'Ditolak' };
  var KB_PILL = { diajukan: 'p-wait', berjalan: 'p-proc', selesai: 'p-done', ditolak: 'p-late' };
  var DANA_ST = { menunggu: 'Menunggu', dicairkan: 'Sudah dicairkan', ditolak: 'Ditolak' };
  var DANA_PILL = { menunggu: 'p-wait', dicairkan: 'p-done', ditolak: 'p-late' };
  var SS = 'pcm-bend';

  function K() { return PCM.kit; }
  function rp(n) { return K().rp(n); }
  function nom(r) { return Number(r.nominal) || 0; }
  /* saldo bertanda: minus ditulis −Rp 500.000 (sama dengan Selisih), bukan Rp -500.000 */
  function rpS(n) { n = Math.round(Number(n) || 0); return n < 0 ? '−' + rp(-n) : rp(n); }
  function jamTxt(t) { var d = new Date(Number(t)); return !Number(t) || isNaN(d) ? '' : String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0'); }
  function tglJam(t) { return Number(t) ? K().tgl(Number(t)) + ' ' + jamTxt(t) : ''; }
  /* siapa mencatat dan siapa membatalkan, beserta waktunya */
  function jejak(r) {
    var esc = ctx.esc;
    var kor = r.koreksi ? '<div class="hint">Uraian dikoreksi oleh ' + esc(r.koreksi.oleh || '-') + (Number(r.koreksi.t) ? ' · ' + esc(tglJam(r.koreksi.t)) : '') + ' (asli: “' + esc(r.uraianAsal || '') + '”)' + (r.koreksi.alasan ? '. Alasan: ' + esc(r.koreksi.alasan) : '') + '</div>' : '';
    return (r.oleh ? '<div class="hint">Dicatat oleh ' + esc(r.oleh) + (Number(r.dibuat) ? ' · ' + esc(tglJam(r.dibuat)) : '') + '</div>' : '') + kor;
  }
  function batalTxt(r) {
    var esc = ctx.esc, b = r.batal && typeof r.batal === 'object' ? r.batal : null;
    if (!r.batal) return '';
    return 'Dibatalkan' + (b && b.oleh ? ' oleh ' + esc(b.oleh) : '') + (b && Number(b.t) ? ' · ' + esc(tglJam(b.t)) : '') + (b && b.alasan ? ': ' + esc(b.alasan) : '');
  }
  /* pencarian: uraian, rincian, kategori, nama bank, pencatat, atau nominal (minimal 3 angka) */
  function cocok(r, q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return true;
    if ([r.uraian, r.sub, r.kat, r.kanal, r.oleh].join(' ').toLowerCase().indexOf(q) >= 0) return true;
    var d = q.replace(/\D/g, '');
    return d.length >= 3 && String(Math.round(nom(r))).indexOf(d) >= 0;
  }
  /* umur kas bon yang masih beredar */
  var HARI_KB = 30;
  function umurKb(k) { return Math.max(0, Math.floor((Date.now() - Number(k.t)) / 864e5)); }
  function kbTua() {
    return S.rows.filter(function (r) { return r.tipe === 'kasbon' && r.status === 'berjalan' && umurKb(r) > HARI_KB && nom(r) - terpakaiKb(r.id) > 0; });
  }
  function inPer(t, y, m) { var d = new Date(Number(t)); return d.getFullYear() === y && (m === 'all' || d.getMonth() === m); }
  function perStart(y, m) { return new Date(y, m === 'all' ? 0 : m, 1).getTime(); }
  function perLabel(y, m) { return m === 'all' ? 'Tahun ' + y : K().BULAN[m] + ' ' + y; }
  function ok(r) { return !r.batal; }
  /* data lama memakai kategori gabungan "Infak/SWO AUM"; di laporan setoran dihitung sebagai Infak AUM (data di database tidak diubah) */
  function katAum(r) { return r.kat === 'Infak/SWO AUM' ? 'Infak AUM' : r.kat; }
  function jumlah(list, j, k) {
    return list.filter(function (r) { return ok(r) && r.jenis === j && (!k || katAum(r) === k); }).reduce(function (a, r) { return a + nom(r); }, 0);
  }
  /* login dan role sudah cukup: tidak ada header PIN */
  function hdr() { return {}; }

  var S = { rows: null, tab: 'kas', setor: 'Infak AUM', y: new Date().getFullYear(), m: new Date().getMonth(), metode: 'semua', via: 'semua', kanal: 'semua', cari: '' };
  var host = null, ctx = null, cur = 'dashboard', R = 0;

  function muat() {
    /* kunci periode, koreksi, anggaran, piutang dan hutang ada di tabel lain dan dibaca bersamaan; bila gagal dibaca, panel tetap jalan dan database tetap menjaga periode terkunci */
    var tambahan = PCM.data.listAll('keuangan_ekstra', PCM.bend.COLS, hdr()).then(function (e) { return { rows: e, gagal: false }; }, function () { return { rows: S.eks || [], gagal: true }; });
    return PCM.data.listAll('keuangan', COLS, hdr()).then(function (rows) {
      return tambahan.then(function (x) { S.eks = x.rows; S.eksGagal = x.gagal; S.rows = rows; PCM.bend.olah(S); tandai(); });
    }, function (e) {
      throw new Error('Data keuangan belum bisa dimuat: ' + (e.message || 'periksa koneksi internet.'));
    });
  }
  /* bahan yang diserahkan ke PCM.bend (shared/bendahara-ekstra.js) */
  function api() {
    return { S: S, ctx: ctx, K: K, rp: rp, rpS: rpS, nom: nom, ok: ok, kas: kas, hdr: hdr, muat: muat, ulang: function () { render(cur); }, perLabel: perLabel,
      formKas: formKas, formCocok: formCocok, formAlasan: formAlasan, jalankan: jalankan, pdfTeks: pdfTeks,
      pdf: function () { return muatSkrip('pdf', 'jspdf', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'Pembuat PDF gagal dimuat. Periksa internet.'); } };
  }
  function kunci(r) { return PCM.bend.terkunci(S, r.t); }

  /* ---------- pantauan: kas bon dan permohonan dana yang menunggu keputusan ---------- */
  var PANTAU = { timer: null, pasang: false };
  function menunggu() {
    var n = 0;
    (S.rows || []).forEach(function (r) { if ((r.tipe === 'kasbon' && r.status === 'diajukan') || (r.tipe === 'dana' && r.status === 'menunggu')) n++; });
    return n;
  }
  /* lencana di menu Kas Bon dan judul tab */
  function tandai() { if (ctx && ctx.lencana) ctx.lencana('kasbon', menunggu()); }
  function sibuk() { var a = document.activeElement; return !!document.querySelector('.modal') || !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
  /* tiap menit (hanya saat tab terlihat): tanya ringan ada yang menunggu; bila ada yang baru, muat ulang data, beri kabar, dan segarkan layar yang terpengaruh */
  function periksa() {
    if (!S.rows || document.hidden) return Promise.resolve();
    return PCM.data.select('keuangan', 'select=id,tipe:data->>tipe,status:data->>status,penerima:data->>penerima,perihal:data->>perihal&data->>status=in.(diajukan,menunggu)', hdr()).then(function (rs) {
      var pend = rs.filter(function (r) { return (r.tipe === 'kasbon' && r.status === 'diajukan') || (r.tipe === 'dana' && r.status === 'menunggu'); });
      var baru = pend.filter(function (r) { return !S.rows.some(function (x) { return x.id === r.id && x.status === r.status; }); });
      if (!baru.length && pend.length === menunggu()) return null;
      return muat().then(function () {
        baru.slice(0, 3).forEach(function (r) { K().toast(r.tipe === 'kasbon' ? 'Kas bon baru diajukan: ' + (r.penerima || '-') : 'Permohonan dana baru: ' + (r.perihal || '-')); });
        if (baru.length > 3) K().toast('Dan ' + (baru.length - 3) + ' pengajuan baru lainnya.');
        if (!sibuk() && (cur === 'dashboard' || cur === 'kasbon' || cur === 'riwayat')) render(cur);
      });
    }).then(null, function () {});
  }
  function mulaiPantau() {
    if (PANTAU.pasang) return;
    PANTAU.pasang = true;
    PANTAU.timer = setInterval(periksa, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) periksa(); });
  }

  /* ---------- bagian umum ---------- */
  function kas() { return S.rows.filter(function (r) { return r.tipe === 'kas'; }); }
  function periode() {
    return kas().filter(function (r) { return inPer(r.t, S.y, S.m); }).sort(function (a, b) { return Number(a.t) - Number(b.t); });
  }
  function awalPeriode() {
    var t0 = perStart(S.y, S.m);
    return kas().filter(function (r) { return ok(r) && Number(r.t) < t0; }).reduce(function (a, r) { return a + (r.jenis === 'masuk' ? nom(r) : -nom(r)); }, 0);
  }
  /* sebelum bulan dipilih sendiri: bila bulan ini belum ada transaksi, buka bulan terakhir yang ada transaksinya */
  function perAwal() {
    if (S.pilih) return;
    var ks = kas(), n = new Date();
    if (!ks.length) return;
    if (ks.some(function (r) { return inPer(r.t, n.getFullYear(), n.getMonth()); })) { S.y = n.getFullYear(); S.m = n.getMonth(); return; }
    var d = new Date(Math.max.apply(null, ks.map(function (r) { return Number(r.t); })));
    S.y = d.getFullYear(); S.m = d.getMonth();
  }
  /* Daftar tahun di pemilih: dari tahun transaksi paling awal sampai tahun depan (anggaran disusun per tahun, jadi bulan Desember perlu tahun depan).
     Tahun yang sedang dipilih selalu ikut ada. Tanpa transaksi sama sekali: tahun lalu, tahun ini, tahun depan. */
  function daftarTahun() {
    var skrg = new Date().getFullYear(), tahunAda = [];
    (S.rows || []).forEach(function (r) {
      var t = Number(r && r.t);
      if (isFinite(t) && t > 0) tahunAda.push(new Date(t).getFullYear());
    });
    (S.eks || []).forEach(function (e) {
      var y = Number(e && e.y);
      if (isFinite(y) && y >= 2000 && y <= skrg + 1) tahunAda.push(y);
    });
    tahunAda = tahunAda.filter(function (v) { return v >= 2000 && v <= skrg + 1; });
    var awal = tahunAda.length ? Math.min.apply(null, tahunAda) : skrg - 1;
    var mulai = Math.min(awal, S.y), akhir = Math.max(skrg + 1, S.y), hasil = [];
    for (var v = mulai; v <= akhir; v++) hasil.push(v);
    return hasil;
  }
  function judulBar(judul, extra) {
    var ic = ctx.ic, esc = ctx.esc, y = S.y, m = S.m, BL = K().BULAN;
    var tahun = daftarTahun();
    return '<div class="card-h lap-h bd-bar"><h2>' + esc(judul) + ' · ' + esc(perLabel(y, m)) + '</h2>' +
      '<div class="lap-ctl"><select class="in" id="bdBln" style="width:auto;border-radius:999px" aria-label="Bulan">' +
        '<option value="all"' + (m === 'all' ? ' selected' : '') + '>Setahun</option>' +
        BL.map(function (b, i) { return '<option value="' + i + '"' + (m === i ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select>' +
      '<select class="in" id="bdThn" style="width:auto;border-radius:999px" aria-label="Tahun">' +
        tahun.map(function (v) { return '<option' + (v === y ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></div>' +
      '<div class="lap-ctl">' + (extra || '') + '</div></div>';
  }
  function pasangBar() {
    var bl = document.getElementById('bdBln'), th = document.getElementById('bdThn');
    if (bl) bl.addEventListener('change', function (e) { S.pilih = true; S.m = e.target.value === 'all' ? 'all' : Number(e.target.value); render(cur); });
    if (th) th.addEventListener('change', function (e) { S.pilih = true; S.y = Number(e.target.value); render(cur); });
  }

  /* hari ini, minggu ini (Senin–Minggu), bulan ini, tahun ini */
  function jendela() {
    var n = new Date(), h0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
    var mg = new Date(h0); mg.setDate(mg.getDate() - ((mg.getDay() + 6) % 7));
    var mg0 = mg.getTime(), mg1 = new Date(mg.getFullYear(), mg.getMonth(), mg.getDate() + 7).getTime();
    return [
      ['Hari ini', h0, h0 + 864e5], ['Minggu ini', mg0, mg1],
      ['Bulan ini', new Date(n.getFullYear(), n.getMonth(), 1).getTime(), new Date(n.getFullYear(), n.getMonth() + 1, 1).getTime()],
      ['Tahun ini', new Date(n.getFullYear(), 0, 1).getTime(), new Date(n.getFullYear() + 1, 0, 1).getTime()]
    ];
  }
  function dalam(list, a, b, j) {
    return list.filter(function (r) { var t = Number(r.t); return ok(r) && r.jenis === j && t >= a && t < b; }).reduce(function (s, r) { return s + nom(r); }, 0);
  }

  /* tunai/transfer; transfer dirinci Bank dan E-Wallet beserta nama */
  function cara(list, j) {
    var o = { tunai: 0, transfer: 0, lain: 0, via: { 'Bank': { total: 0, k: {} }, 'E-Wallet': { total: 0, k: {} } } };
    list.filter(function (r) { return ok(r) && r.jenis === j; }).forEach(function (r) {
      var v = nom(r);
      if (r.metode === 'tunai') o.tunai += v;
      else if (r.metode === 'transfer') {
        o.transfer += v;
        var g = o.via[r.via === 'E-Wallet' ? 'E-Wallet' : 'Bank'], nm = r.kanal || 'Tidak disebut';
        g.total += v; g.k[nm] = (g.k[nm] || 0) + v;
      } else o.lain += v;
    });
    return o;
  }
  /* satu blok rekap (judul, batang + keterangan, daftar baris, Total). Kedua blok di .keu-rek.bd memakai empat baris yang sama
     (judul, batang, daftar, Total) lewat subgrid, jadi Total dan batang sejajar walau jumlah barisnya beda. */
  function rkBlok(judul, vis, baris, total) {
    return '<div class="rk"><h3>' + ctx.esc(judul) + '</h3><div class="cb-vis">' + vis + '</div><dl class="rk-r">' + baris + '</dl>' +
      '<dl class="rk-t"><dt class="tot">Total</dt><dd class="tot">' + rp(total) + '</dd></dl></div>';
  }
  function visHb(segs, ttl) {
    return ttl > 0 ? hb(segs) + legendaHb(segs, ttl) : hb([]) + '<div class="hl"><span>Belum ada transaksi</span></div>';
  }
  function rekCara(judul, o) {
    var esc = ctx.esc, ttl = o.tunai + o.transfer + o.lain,
      h = '<dt>Tunai (cash)</dt><dd>' + rp(o.tunai) + '</dd><dt>Transfer</dt><dd>' + rp(o.transfer) + '</dd>';
    ['Bank', 'E-Wallet'].forEach(function (g) {
      var G = o.via[g];
      if (!G.total) return;
      h += '<dt class="sub">' + g + '</dt><dd class="sub">' + rp(G.total) + '</dd>';
      Object.keys(G.k).sort(function (a, b) { return G.k[b] - G.k[a]; }).forEach(function (nm) {
        h += '<dt class="sub2">' + esc(nm) + '</dt><dd class="sub2">' + rp(G.k[nm]) + '</dd>';
      });
    });
    if (o.lain) h += '<dt>Cara bayar belum dicatat</dt><dd>' + rp(o.lain) + '</dd>';
    return rkBlok(judul, visHb(segCara(o), ttl), h, ttl);
  }
  function rekKategori(judul, kats, list, j, tot) {
    var segs = kats.map(function (k, i) { return { n: k, v: jumlah(list, j, k), c: 'var(--c' + (i % 5 + 1) + ')' }; });
    return rkBlok(judul, visHb(segs, segs.reduce(function (a, x) { return a + x.v; }, 0)),
      kats.map(function (k) { return '<dt>' + ctx.esc(k) + '</dt><dd>' + rp(jumlah(list, j, k)) + '</dd>'; }).join(''), tot);
  }

  /* ---------- batang bertumpuk (satu gaya untuk seluruh diagram batang di panel Bendahara) ----------
     segs: [{ n: nama, v: nilai, c: warna }], lebar: persen lebar batang di dalam lintasan (bawaan 100), kls: 'sm' untuk batang tipis.
     Tiap potongan punya sela 2 px dan keterangan (title); ringkasan teksnya ada di aria-label untuk pembaca layar. */
  function persenTxt(v, tot) { return tot > 0 ? (Math.round(v / tot * 1000) / 10).toLocaleString('id-ID') + '%' : '0%'; }
  function hb(segs, lebar, kls) {
    var esc = ctx.esc, ada = segs.filter(function (s) { return s.v > 0; }), tot = ada.reduce(function (a, s) { return a + s.v; }, 0);
    if (!tot) return '<div class="hb' + (kls ? ' ' + kls : '') + '" role="img" aria-label="Belum ada nilai"></div>';
    var lbl = ada.map(function (s) { return s.n + ' ' + rp(s.v) + ' (' + persenTxt(s.v, tot) + ')'; }).join(', ');
    return '<div class="hb' + (kls ? ' ' + kls : '') + '" role="img" aria-label="' + esc(lbl) + '"><div class="hb-f" style="width:' + (lebar == null ? 100 : Math.max(2, lebar)) + '%">' +
      ada.map(function (s) { return '<i style="flex:' + s.v + ' 1 0;background:' + s.c + '" title="' + esc(s.n + ': ' + rp(s.v) + ' (' + persenTxt(s.v, tot) + ')') + '"></i>'; }).join('') + '</div></div>';
  }
  function legendaHb(segs, tot) {
    var esc = ctx.esc;
    return '<div class="hl">' + segs.filter(function (s) { return s.v > 0; }).map(function (s) {
      return '<span><i style="background:' + s.c + '"></i>' + esc(s.n) + ' <b>' + esc(persenTxt(s.v, tot)) + '</b></span>';
    }).join('') + '</div>';
  }
  var C_TUNAI = 'var(--c2)', C_BANK = 'var(--c1)', C_EWAL = 'var(--c3)', C_LAIN = 'var(--line-2)';
  function segCara(o) {
    return [{ n: 'Tunai', v: o.tunai, c: C_TUNAI }, { n: 'Bank', v: o.via.Bank.total, c: C_BANK }, { n: 'E-Wallet', v: o.via['E-Wallet'].total, c: C_EWAL }, { n: 'Belum dicatat', v: o.lain, c: C_LAIN }];
  }

  /* ---------- diagram alur kas: dua daftar batang berdampingan, pemasukan di kiri dan pengeluaran di kanan ----------
     Kedua sisi memakai satu skala, jadi panjang batang bisa dibandingkan langsung. Di atasnya satu batang bertumpuk menunjukkan
     pemasukan dipakai untuk apa (pengeluaran dan sisa kas), atau pengeluaran dibayar dari mana bila melebihi pemasukan. */
  function diagram(list) {
    var esc = ctx.esc;
    /* kategori di luar daftar baku (data lama atau kategori baru) tetap dihitung, supaya jumlah di diagram sama dengan ringkasan di atasnya */
    function daftar(j, baku, c) {
      var o = {};
      list.forEach(function (r) { if (ok(r) && r.jenis === j && baku.indexOf(katAum(r)) < 0) { var k = katAum(r) || 'Tanpa kategori'; o[k] = (o[k] || 0) + nom(r); } });
      return baku.map(function (k) { return { n: k, v: jumlah(list, j, k), c: c }; }).concat(Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).map(function (k) { return { n: k, v: o[k], c: c }; })).filter(function (x) { return x.v > 0; });
    }
    var kiri = daftar('masuk', KAT_MASUK, 'g'), kanan = daftar('keluar', KAT_KELUAR, 'r');
    var tm = kiri.reduce(function (a, x) { return a + x.v; }, 0), tk = kanan.reduce(function (a, x) { return a + x.v; }, 0), sel = tm - tk;
    if (!tm && !tk) return '<div class="empty">Belum ada transaksi di periode ini.</div>';
    if (sel < 0) kiri.push({ n: 'Dari saldo lalu', v: -sel, c: 'n', ket: 'Pengeluaran melebihi pemasukan' });
    if (sel > 0) kanan.push({ n: 'Sisa kas', v: sel, c: 'n', ket: 'Pemasukan dikurangi pengeluaran' });
    var maks = Math.max.apply(null, kiri.concat(kanan).map(function (x) { return x.v; }).concat([1])), total = Math.max(tm, tk);
    function baris(x, tot) {
      var ket = x.c === 'n' ? x.ket : persenTxt(x.v, tot) + ' dari total ' + (x.c === 'g' ? 'pemasukan' : 'pengeluaran');
      return '<div class="ak-r ' + x.c + '" role="group" aria-label="' + esc(x.n + ': ' + rp(x.v) + (x.c === 'n' ? '' : ' (' + persenTxt(x.v, tot) + ')')) + '">' +
        '<div class="ak-n"><b>' + esc(x.n) + '</b><small>' + esc(ket) + '</small></div><div class="ak-v">' + esc(rp(x.v)) + '</div>' +
        '<div class="ak-b" aria-hidden="true"><span style="width:' + Math.max(1.5, Math.round(x.v / maks * 1000) / 10) + '%"></span></div></div>';
    }
    function kolom(judul, kls, tot, items, tt) {
      return '<div class="ak-k"><div class="ak-h"><i class="sw ' + kls + '"></i><b>' + judul + '</b><span>' + esc(rp(tot)) + '</span></div>' +
        items.map(function (x) { return baris(x, tt); }).join('') + '</div>';
    }
    var segs = sel >= 0
      ? [{ n: 'Pengeluaran', v: tk, c: 'var(--c5)' }, { n: 'Sisa kas', v: sel, c: 'var(--bar-b)' }]
      : [{ n: 'Dari pemasukan', v: tm, c: 'var(--c3)' }, { n: 'Dari saldo lalu', v: -sel, c: 'var(--c7)' }];
    return '<div class="ak-top"><div class="ak-th"><b>' + (sel >= 0 ? 'Pemasukan dipakai untuk' : 'Pengeluaran dibayar dari') + '</b><span class="hint">Rp ' + esc(K().singkat(total)) + ' = 100%</span></div>' +
      hb(segs, 100) + legendaHb(segs, total) + '</div>' +
      '<div class="ak">' + kolom('Pemasukan', 'g', tm, kiri, tm) + kolom('Pengeluaran', 'r', tk, kanan, tk) + '</div>';
  }

  /* ---------- perjalanan saldo: garis dan area saldo kas di akhir tiap hari (tiap bulan bila yang dipilih satu tahun) ----------
     Satu satuan gambar = satu piksel layar (lebar mengikuti kartu). Skala vertikal dipotong ke rentang saldo supaya naik turunnya terlihat;
     sorot satu hari dengan kursor untuk melihat saldonya. */
  function garisSaldo(list, awal, wPaksa) {
    var esc = ctx.esc, ks = K(), tm = jumlah(list, 'masuk'), tk = jumlah(list, 'keluar');
    if (!tm && !tk) return '';
    var thn = S.y, bln = S.m, tahun = bln === 'all', now = new Date(), BL = ks.BLN;
    var per = tahun ? 12 : new Date(thn, bln + 1, 0).getDate(), delta = [];
    for (var q = 0; q <= per; q++) delta.push(0);
    var terakhir = 0;
    list.forEach(function (r) {
      if (!ok(r)) return;
      var t = new Date(Number(r.t)), i = tahun ? t.getMonth() + 1 : t.getDate();
      delta[i] += r.jenis === 'masuk' ? nom(r) : -nom(r);
      terakhir = Math.max(terakhir, i);
    });
    var sampai = tahun ? (now.getFullYear() === thn ? now.getMonth() + 1 : per) : (now.getFullYear() === thn && now.getMonth() === bln ? now.getDate() : per);
    var n = Math.max(sampai, terakhir, 1), v = [awal];
    for (var i = 1; i <= n; i++) v.push(v[i - 1] + delta[i]);
    var akhir = v[n], lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
    var W = wPaksa || Math.min(Math.max(300, (host && host.clientWidth ? host.clientWidth : 900) - 86), 860);
    var H = 196, L = W < 420 ? 50 : 56, Rt = 66, T = 28, B = 26, yA = T + 6, yB = H - B - 6;
    function nice(x) { var p = Math.pow(10, Math.floor(Math.log(x) / Math.LN10)), f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
    var span = hi - lo || Math.max(Math.abs(hi) * 0.2, 1000), step = nice(span / 3), t0 = Math.floor(lo / step) * step, t1 = Math.ceil(hi / step) * step;
    if (t1 === t0) t1 = t0 + step;
    if ((t1 - t0) / step > 5) { step *= 2; t0 = Math.floor(lo / step) * step; t1 = Math.ceil(hi / step) * step; }
    function f1(x) { return Math.round(x * 10) / 10; }
    function X(i) { return L + (W - L - Rt) * i / n; }
    function Y(val) { return yB - (val - t0) / (t1 - t0) * (yB - yA); }
    var g = '', tk0;
    for (tk0 = t0; tk0 <= t1 + step / 1000; tk0 += step) {
      g += '<line class="gl" x1="' + L + '" x2="' + f1(W - Rt) + '" y1="' + f1(Y(tk0)) + '" y2="' + f1(Y(tk0)) + '"/><text class="yl" x="' + (L - 8) + '" y="' + f1(Y(tk0) + 4) + '">' + esc(ks.singkat(Math.round(tk0))) + '</text>';
    }
    var jarang = W < 420 ? 2 : 1;
    for (var j = 1; j <= n; j++) {
      var tampil = tahun ? (j - 1) % jarang === 0 : (j === 1 || j % 5 === 0);
      if (tampil) g += '<text class="xl" x="' + f1(X(j)) + '" y="' + (H - 7) + '">' + (tahun ? BL[j - 1] : j) + '</text>';
    }
    var tit = '', area = 'M' + f1(X(0)) + ',' + f1(yB + 6);
    v.forEach(function (val, k) { tit += (k ? 'L' : 'M') + f1(X(k)) + ',' + f1(Y(val)); area += 'L' + f1(X(k)) + ',' + f1(Y(val)); });
    area += 'L' + f1(X(n)) + ',' + f1(yB + 6) + 'Z';
    g += '<path class="ar" d="' + area + '"/><path class="ln" d="' + tit + '"/>';
    var sorot = '';
    for (var h = 1; h <= n; h++) {
      var xh = X(h), w = (W - L - Rt) / n, lbl = tahun ? BL[h - 1] : h + ' ' + BL[bln], dl = delta[h];
      var ket = (tahun ? 'Akhir ' + ks.BULAN[h - 1] : lbl) + ': ' + rpS(v[h]) + (dl ? ' (' + (dl > 0 ? '+' : '−') + rp(Math.abs(dl)) + ')' : '');
      var kanan = xh > W * 0.6;
      sorot += '<g class="sp"><rect class="sh" x="' + f1(xh - w / 2) + '" y="' + T + '" width="' + f1(w) + '" height="' + f1(H - B - T + 6) + '"><title>' + esc(ket) + '</title></rect>' +
        '<line class="sx" x1="' + f1(xh) + '" x2="' + f1(xh) + '" y1="' + yA + '" y2="' + f1(yB) + '"/><circle class="sd" cx="' + f1(xh) + '" cy="' + f1(Y(v[h])) + '" r="4"/>' +
        '<text class="sv" x="' + f1(kanan ? xh + 6 : xh - 6) + '" y="14" text-anchor="' + (kanan ? 'end' : 'start') + '">' + esc(lbl + ' · Rp ' + ks.singkat(v[h])) + '</text></g>';
    }
    g += sorot + '<circle class="p0" cx="' + f1(X(0)) + '" cy="' + f1(Y(awal)) + '" r="4"/><circle class="p1" cx="' + f1(X(n)) + '" cy="' + f1(Y(akhir)) + '" r="5"/>' +
      '<text class="ev" x="' + f1(X(n) + 11) + '" y="' + f1(Y(akhir) + 4) + '">' + esc(ks.singkat(akhir)) + '</text>';
    var defs = '<defs><linearGradient id="sgL" gradientUnits="userSpaceOnUse" x1="' + L + '" x2="' + f1(W - Rt) + '" y1="0" y2="0"><stop offset="0" style="stop-color:var(--bar-a)"/><stop offset="1" style="stop-color:var(--bar-b)"/></linearGradient>' +
      '<linearGradient id="sgA" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + yA + '" y2="' + f1(yB + 6) + '"><stop offset="0" style="stop-color:var(--bar-b);stop-opacity:.30"/><stop offset="1" style="stop-color:var(--bar-b);stop-opacity:0"/></linearGradient></defs>';
    return '<svg class="sg" viewBox="0 0 ' + f1(W) + ' ' + H + '" style="max-width:' + f1(W) + 'px" role="img" aria-label="Perjalanan saldo ' + esc(perLabel(thn, bln)) + ': dari ' + esc(rpS(awal)) + ' menjadi ' + esc(rpS(akhir)) + ', terendah ' + esc(rpS(lo)) + ', tertinggi ' + esc(rpS(hi)) + '">' + defs + g + '</svg>';
  }

  /* lebar gambar diukur dari kartu yang sudah tampil; bila beda dari perkiraan awal, gambar dibuat ulang supaya satu satuan gambar tepat satu piksel */
  function ukurUlang(list, awal) {
    var j = host.querySelector('.jb-box');
    function lebar(el) { var cs = getComputedStyle(el), isi = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0); return Math.min(860, Math.max(300, Math.floor(isi))); }
    if (j) { var sj = j.querySelector('svg'), wj = lebar(j); if (sj && Math.abs(sj.viewBox.baseVal.width - wj) > 2) sj.outerHTML = garisSaldo(list, awal, wj); }
  }

  function kbTuaInfo() {
    var tua = kbTua(), esc = ctx.esc;
    if (!tua.length) return '';
    var sisa = tua.reduce(function (a, k) { return a + nom(k) - terpakaiKb(k.id); }, 0);
    return '<p class="hint" style="margin:0" id="bdKbTua"><b>' + tua.length + ' kas bon lebih dari ' + HARI_KB + ' hari belum selesai (sisa ' + rp(sisa) + '):</b> ' +
      esc(tua.map(function (k) { return (k.penerima || '-') + ' ' + umurKb(k) + ' hari'; }).join(', ')) + '. <a href="#kasbon">Buka Kas Bon</a>.</p>';
  }


  /* ---------- cocokkan saldo buku dengan uang dan rekening yang sebenarnya (tidak disimpan) ---------- */
  function saldoCara() {
    var g = {}, urut = [];
    function add(kunci, nama, v) { if (!g[kunci]) { g[kunci] = { nama: nama, v: 0 }; urut.push(kunci); } g[kunci].v += v; }
    kas().filter(ok).forEach(function (r) {
      var v = r.jenis === 'masuk' ? nom(r) : -nom(r);
      if (r.metode === 'tunai') add('t', 'Tunai (kas di tangan)', v);
      else if (r.metode === 'transfer') { var ew = r.via === 'E-Wallet'; add((ew ? 'e:' : 'b:') + (r.kanal || ''), (ew ? 'E-Wallet ' : 'Bank ') + (r.kanal || '(nama tidak dicatat)'), v); }
      else add('x', 'Data lama tanpa cara bayar', v);
    });
    return urut.sort(function (a, b) { return a === 't' ? -1 : b === 't' ? 1 : a === 'x' ? 1 : b === 'x' ? -1 : g[a].nama < g[b].nama ? -1 : 1; }).map(function (x) { return { id: x, nama: g[x].nama, v: g[x].v }; });
  }
  function formCocok() {
    var k = K(), esc = ctx.esc, baris = saldoCara();
    var kb = S.rows.filter(function (r) { return r.tipe === 'kasbon' && r.status === 'berjalan'; }).reduce(function (a, b) { return a + Math.max(0, nom(b) - terpakaiKb(b.id)); }, 0);
    baris.forEach(function (b) { if (b.id === 't') b.v -= kb; });
    var isi = baris.length ? '<div class="tbl-wrap"><table class="tbl lst"><thead><tr><th>Kas atau rekening</th><th class="num">Menurut buku</th><th class="num">Sebenarnya</th><th class="num">Selisih</th></tr></thead><tbody>' +
      baris.map(function (b, i) {
        return '<tr data-i="' + i + '"><td>' + esc(b.nama) + '</td><td class="num">' + rpS(b.v) + '</td>' +
          '<td class="num">' + (b.id === 'x' ? '<span class="hint">tidak bisa dicocokkan</span>' : '<input class="in" inputmode="numeric" autocomplete="off" id="ck' + i + '" aria-label="Saldo sebenarnya ' + esc(b.nama) + '" placeholder="0" style="max-width:160px;text-align:right">') + '</td>' +
          '<td class="num" id="cs' + i + '"><span class="hint">–</span></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="empty">Belum ada transaksi.</div>';
    var m = k.modal('Cocokkan saldo', '<div class="stack"><p class="hint" style="margin:0">Isi uang tunai yang dihitung dan saldo tiap rekening atau e-wallet sekarang. Selisih menunjukkan transaksi yang mungkin salah catat atau belum dicatat. ' +
      (kb ? 'Kas bon yang masih dipegang peminjam (' + rp(kb) + ') sudah dikurangkan dari tunai, dengan anggapan diserahkan tunai. ' : '') + 'Tekan Simpan hasil bila ingin menyimpan pencocokan ini ke riwayat (menu Riwayat, tab Pencocokan).</p>' + isi +
      (baris.length ? '<div class="field"><label for="ckCat">Catatan (opsional)</label><input class="in" id="ckCat" maxlength="300" autocomplete="off" placeholder="mis. Selisih Rp 50.000 sedang dicari"></div>' : '') + '</div>',
      '<button class="btn" type="button" data-close>Tutup</button>' + (baris.length ? '<button class="btn lime" type="button" id="ckSimpan">' + ctx.ic('check', 'i-s') + 'Simpan hasil</button>' : ''), false);
    var sv = m.$('#ckSimpan');
    if (sv) sv.addEventListener('click', function () {
      var arr = [];
      baris.forEach(function (b, i) {
        var el = m.$('#ck' + i), d = el ? el.value.replace(/\D/g, '') : '';
        if (d) arr.push({ label: b.nama, buku: b.v, nyata: Number(d) });
      });
      m.error('');
      if (!arr.length) { m.error('Isi saldo sebenarnya minimal satu baris sebelum menyimpan.'); return; }
      sv.disabled = true;
      PCM.bend.simpanRekon(api(), arr, m.$('#ckCat').value.trim()).then(function () {
        m.close(); K().toast('Hasil pencocokan disimpan.'); render(cur);
      }, function (e) { sv.disabled = false; m.error((e && e.message) || 'Gagal menyimpan. Coba lagi.'); });
    });
    baris.forEach(function (b, i) {
      var el = m.$('#ck' + i);
      if (!el) return;
      k.angka(el);
      el.addEventListener('input', function () {
        var d = el.value.replace(/\D/g, ''), c = m.$('#cs' + i);
        if (!d) { c.innerHTML = '<span class="hint">–</span>'; return; }
        var sel = Number(d) - b.v;
        c.innerHTML = sel === 0 ? '<span class="pill p-done">Cocok</span>' : '<b style="color:var(--' + (sel > 0 ? 'green' : 'red') + ')">' + (sel > 0 ? '+' : '−') + rp(Math.abs(sel)) + '</b><div class="hint">' + (sel > 0 ? 'Lebih' : 'Kurang') + '</div>';
      });
    });
  }

  /* ---------- dashboard ---------- */
  function vDashboard() {
    var esc = ctx.esc, list = periode(), awal = awalPeriode();
    var tm = jumlah(list, 'masuk'), tk = jumlah(list, 'keluar'), sel = tm - tk;
    var all = kas();
    function pakai(id) { return all.filter(function (r) { return ok(r) && r.kasbon === id; }).reduce(function (a, r) { return a + nom(r); }, 0); }
    var kbOut = S.rows.filter(function (r) { return r.tipe === 'kasbon' && r.status === 'berjalan'; })
      .reduce(function (a, k) { return a + Math.max(0, nom(k) - pakai(k.id)); }, 0);
    var win = jendela();

    /* pemasukan dari AUM */
    var aum = {};
    list.filter(function (r) { return ok(r) && r.jenis === 'masuk' && (katAum(r) === 'Infak AUM' || katAum(r) === 'SWO AUM'); }).forEach(function (r) {
      var n = r.sub || '(tanpa nama AUM)';
      aum[n] = aum[n] || { infak: 0, swo: 0 };
      aum[n][katAum(r) === 'Infak AUM' ? 'infak' : 'swo'] += nom(r);
    });
    var names = Object.keys(aum).sort(function (a, b) { return (aum[b].infak + aum[b].swo) - (aum[a].infak + aum[a].swo); });
    var maks = names.length ? aum[names[0]].infak + aum[names[0]].swo : 1, totAum = names.reduce(function (a, n) { return a + aum[n].infak + aum[n].swo; }, 0);
    var belum = PCM.master.MASTER.AUM.filter(function (n) { return !aum[n]; });

    /* hero: saldo kas sekarang dan arus kas 6 bulan terakhir, tidak ikut pilihan bulan dan tahun di bawahnya */
    var hk = K(), hn = new Date(), bulanIni = all.filter(function (r) { return inPer(r.t, hn.getFullYear(), hn.getMonth()); });
    var tfT = function (r) { return r.t; };
    var gm = hk.perBulan(all.filter(function (r) { return ok(r) && r.jenis === 'masuk'; }), tfT, 6, nom);
    var gk = hk.perBulan(all.filter(function (r) { return ok(r) && r.jenis === 'keluar'; }), tfT, 6, nom);
    var danaTunggu = S.rows.filter(function (r) { return r.tipe === 'dana' && r.status === 'menunggu'; }).length;
    var heroHtml = hk.hero({
      tag: 'Bendahara', eyebrow: 'Saldo kas PCM', big: rpS(jumlah(all, 'masuk') - jumlah(all, 'keluar')), kecil: true,
      sub: [['var(--lime)', 'Masuk ' + rp(jumlah(bulanIni, 'masuk')) + ' bulan ini'], ['rgba(232,245,238,.6)', 'Keluar ' + rp(jumlah(bulanIni, 'keluar')) + ' bulan ini']],
      aksi: '<a class="btn lime" href="#masuk">' + ctx.ic('plus') + 'Catat Pemasukan</a><a class="btn glass" href="#keluar">' + ctx.ic('plus') + 'Catat Pengeluaran</a>',
      grafik: { judul: 'Arus kas', sub: 'per bulan', legend: [['var(--lime)', 'Pemasukan'], ['rgba(232,245,238,.6)', 'Pengeluaran']], labels: gm.labels, a: gm.v, b: gk.v, min: 100000, fmt: hk.singkat, full: rp, kiri: 46 },
      stat: [
        [rp(kbOut), 'Kas bon belum kembali', '#riwayat', kbOut > 0, 'wallet'],
        [danaTunggu, 'Permohonan dana menunggu', '#riwayat', danaTunggu > 0, 'doc'],
        [rp(jumlah(bulanIni, 'masuk', 'Infak AUM') + jumlah(bulanIni, 'masuk', 'SWO AUM')), 'Setoran AUM bulan ini', '#masuk', false, 'masuk']
      ]
    });

    host.innerHTML = heroHtml +
      '<div class="card">' + judulBar('Ringkasan keuangan', '<button class="btn sm" type="button" id="bdCocok" title="Cocokkan saldo buku dengan uang dan rekening yang sebenarnya">' + ctx.ic('check', 'i-s') + 'Cocokkan saldo</button>') + '<div class="card-b stack">' +
        '<div class="keu-kpi">' +
          '<div' + (awal < 0 ? ' class="kk"' : '') + '><span>Saldo awal</span><b>' + rpS(awal) + '</b></div>' +
          '<div class="km"><span>Pemasukan</span><b>' + rp(tm) + '</b></div>' +
          '<div class="kk"><span>Pengeluaran</span><b>' + rp(tk) + '</b></div>' +
          '<div class="' + (sel >= 0 ? 'km' : 'kk') + '"><span>Selisih</span><b>' + (sel >= 0 ? '+' : '−') + rp(Math.abs(sel)) + '</b></div>' +
          '<div' + (awal + sel < 0 ? ' class="kk"' : '') + '><span>Saldo akhir</span><b>' + rpS(awal + sel) + '</b></div>' +
        '</div>' +
          (tm || tk ? '<div class="jb-box"><div class="jb-h"><b>Perjalanan saldo</b><span class="hint">Saldo kas di akhir tiap ' + (S.m === 'all' ? 'bulan' : 'hari') + '</span></div>' + garisSaldo(list, awal) + '</div>' : '') +
        (kbOut ? '<p class="hint" style="margin:0">Kas bon yang masih dipegang peminjam: <b>' + rp(kbOut) + '</b>. Uang di tangan Bendahara = saldo akhir − kas bon = <b>' + rpS(awal + sel - kbOut) + '</b>.</p>' : '') +
        kbTuaInfo() + PCM.bend.pengingat(api()) +
      '</div></div>' +
      '<div class="card"><div class="card-h"><h2>Pengeluaran dan pemasukan terkini</h2><span class="hint">Tidak terpengaruh pilihan bulan dan tahun</span></div><div class="card-b">' +
        '<div class="keu-kpi n4">' + win.map(function (w) {
          var o = dalam(all, w[1], w[2], 'keluar'), i = dalam(all, w[1], w[2], 'masuk');
          return '<div class="kk"><span>Pengeluaran ' + esc(w[0].toLowerCase()) + '</span><b>' + rp(o) + '</b><small class="hint">Masuk ' + rp(i) + '</small>' +
            hb([{ n: 'Pengeluaran', v: o, c: 'var(--c5)' }, { n: 'Pemasukan', v: i, c: 'var(--c3)' }], 100, 'sm') + '</div>';
        }).join('') + '</div></div></div>' +
      '<div class="card"><div class="card-h"><h2>Alur kas · ' + esc(perLabel(S.y, S.m)) + '</h2></div><div class="card-b">' + diagram(list) + '</div></div>' +
      '<div class="card"><div class="card-h"><h2>Pemasukan dari AUM · ' + esc(perLabel(S.y, S.m)) + '</h2><span class="hl"><span><i style="background:var(--c1)"></i>Infak AUM</span><span><i style="background:var(--c3)"></i>SWO AUM</span></span></div>' +
        (names.length ? names.map(function (n) {
            var a = aum[n], tt = a.infak + a.swo;
            return '<div class="task top-al aum"><div class="tx"><b>' + esc(n) + '</b><small>Infak ' + rp(a.infak) + ' · SWO ' + rp(a.swo) + '</small>' +
              '<div style="margin-top:6px">' + hb([{ n: 'Infak AUM', v: a.infak, c: 'var(--c1)' }, { n: 'SWO AUM', v: a.swo, c: 'var(--c3)' }], Math.max(3, Math.round(tt / maks * 100))) + '</div></div>' +
              '<span class="mono"><b>' + rp(tt) + '</b></span></div>';
          }).join('') + '<div class="task top-al aum"><div class="tx"><b>Total dari AUM</b></div><span class="mono"><b>' + rp(totAum) + '</b></span></div>'
          : '<div class="empty">Belum ada setoran AUM di periode ini.</div>') +
        (belum.length && names.length ? '<div class="card-b"><p class="hint" style="margin:0"><b>AUM yang belum menyetor di periode ini (' + belum.length + '):</b> ' + esc(belum.join(', ')) + '.</p></div>' : '') +
      '</div>' +
      '<div class="card"><div class="card-h"><h2>Cara bayar · ' + esc(perLabel(S.y, S.m)) + '</h2><span class="hint">Tunai atau transfer (bank dan e-wallet)</span></div><div class="card-b">' +
        '<div class="keu-rek bd">' + rekCara('Pemasukan', cara(list, 'masuk')) + rekCara('Pengeluaran', cara(list, 'keluar')) + '</div></div></div>';
    ukurUlang(list, awal);
    pasangBar();
    document.getElementById('bdCocok').addEventListener('click', formCocok);
    [].forEach.call(host.querySelectorAll('[data-ke-tab]'), function (a) { a.addEventListener('click', function () { S.tab = a.getAttribute('data-ke-tab'); }); });
  }

  /* ---------- pemasukan dan pengeluaran ---------- */
  function lolos(r) {
    if (S.metode !== 'semua' && r.metode !== S.metode) return false;
    if (S.metode === 'transfer') {
      if (S.via !== 'semua' && (r.via === 'E-Wallet' ? 'E-Wallet' : 'Bank') !== S.via) return false;
      if (S.kanal !== 'semua' && r.kanal !== S.kanal) return false;
    }
    return true;
  }
  function notaItems(r) {
    return (Array.isArray(r.nota) ? r.nota : []).filter(function (n) { return typeof n === 'string' && n.indexOf('sb:') === 0; }).map(function (n) {
      var p = n.slice(3); return { path: p, nama: 'Nota', tipe: /\.pdf$/i.test(p) ? 'application/pdf' : 'image/jpeg' };
    });
  }
  function caraTxt(r) {
    var esc = ctx.esc;
    if (r.metode === 'tunai') return 'Tunai';
    if (r.metode === 'transfer') return 'Transfer · ' + esc(r.via === 'E-Wallet' ? 'E-Wallet' : 'Bank') + (r.kanal ? ' ' + esc(r.kanal) : '');
    return '<span class="hint">–</span>';
  }

  function vKas(j) {
    var esc = ctx.esc, ic = ctx.ic, masuk = j === 'masuk', judul = masuk ? 'Pemasukan' : 'Pengeluaran';
    var per = periode().filter(function (r) { return r.jenis === j; });
    var semua = kas().filter(function (r) { return r.jenis === j; });
    var list = per.filter(lolos);
    var aktif = list.filter(ok), tot = aktif.reduce(function (a, r) { return a + nom(r); }, 0);
    var kats = masuk ? KAT_MASUK : KAT_KELUAR;
    var lain = jumlah(periode(), masuk ? 'keluar' : 'masuk'), totPer = jumlah(per, j), sel = masuk ? totPer - lain : lain - totPer;
    var kanalList = [];
    if (S.metode === 'transfer') {
      per.forEach(function (r) { if (r.metode === 'transfer' && (S.via === 'semua' || (r.via === 'E-Wallet' ? 'E-Wallet' : 'Bank') === S.via) && r.kanal && kanalList.indexOf(r.kanal) < 0) kanalList.push(r.kanal); });
      kanalList.sort();
    }
    function chip(g, v, l) { return '<button class="chip ' + (S[g] === v ? 'on' : '') + '" type="button" data-g="' + g + '" data-v="' + esc(v) + '" aria-pressed="' + (S[g] === v) + '">' + esc(l) + '</button>'; }

    host.innerHTML =
      '<div class="card">' + judulBar(judul, '<button class="btn lime sm" type="button" id="bdTambah">' + ic('plus', 'i-s') + 'Catat ' + judul.toLowerCase() + '</button>') +
        '<div class="card-b stack">' + spandukKunci() +
          '<div class="keu-kpi n4">' +
            '<div class="' + (masuk ? 'km' : 'kk') + '"><span>' + judul + ' (sesuai saringan)</span><b>' + rp(tot) + '</b></div>' +
            '<div><span>Jumlah transaksi</span><b>' + aktif.length + '</b></div>' +
            '<div><span>' + (masuk ? 'Pengeluaran' : 'Pemasukan') + ' periode ini</span><b>' + rp(lain) + '</b></div>' +
            '<div class="' + (sel >= 0 ? 'km' : 'kk') + '"><span>Selisih periode</span><b>' + (sel >= 0 ? '+' : '−') + rp(Math.abs(sel)) + '</b></div>' +
          '</div>' +
          '<div class="stack" style="gap:8px"><div class="chips" role="group" aria-label="Cara bayar">' + chip('metode', 'semua', 'Semua cara bayar') + chip('metode', 'tunai', 'Tunai (cash)') + chip('metode', 'transfer', 'Transfer') + '</div>' +
            (S.metode === 'transfer' ? '<div class="chips" role="group" aria-label="Bank atau e-wallet">' + chip('via', 'semua', 'Bank dan e-wallet') + chip('via', 'Bank', 'Bank') + chip('via', 'E-Wallet', 'E-Wallet') + '</div>' +
              (kanalList.length ? '<div class="chips scroller" role="group" aria-label="Nama bank atau e-wallet">' + chip('kanal', 'semua', 'Semua nama') + kanalList.map(function (k) { return chip('kanal', k, k); }).join('') + '</div>' : '') : '') +
          '</div>' +
          '<div class="keu-rek bd">' +
            rekKategori('Per kategori', kats, list, j, tot) +
            rekCara('Per cara bayar (periode ini)', cara(per, j)) +
          '</div>' +
        '</div></div>' + (masuk ? '' : PCM.bend.htmlAnggaran(api())) +
      '<div class="card"><div class="card-h"><h2>Daftar ' + judul.toLowerCase() + '</h2>' +
        '<input class="in" id="bdCari" type="search" maxlength="60" autocomplete="off" value="' + esc(S.cari) + '" placeholder="Cari uraian, nama, atau nominal" aria-label="Cari ' + esc(judul.toLowerCase()) + ' di semua periode" style="max-width:280px">' +
        '<span class="hint" id="bdJml"></span></div><div id="bdIsi"></div>' +
      '</div>';
    function daftar() {
      var q = S.cari.trim(), ds = q ? semua.filter(lolos).filter(function (r) { return cocok(r, q); }) : list;
      document.getElementById('bdJml').textContent = q ? ds.length + ' hasil di semua periode' : ds.length + ' transaksi';
      document.getElementById('bdIsi').innerHTML = ds.length ? '<div class="tbl-wrap"><table class="tbl lst bd-lst"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Uraian</th><th>Cara bayar</th><th class="num">Nominal</th><th>Nota</th><th></th></tr></thead><tbody>' +
        ds.slice().sort(function (a, b) { return Number(b.t) - Number(a.t); }).map(function (r) {
          var n = notaItems(r);
          return '<tr class="' + (r.batal ? 'batal' : '') + '"><td class="tg">' + esc(K().tgl(Number(r.t))) + '</td><td class="kt">' + esc(r.kat || '-') + (r.sub ? '<div class="hint">' + esc(r.sub) + '</div>' : '') + '</td>' +
            '<td class="ur">' + esc(r.uraian || '') + jejak(r) + (r.batal ? '<div class="hint">' + batalTxt(r) + '</div>' : '') + '</td><td class="cb">' + caraTxt(r) + '</td>' +
            '<td class="num">' + rp(nom(r)) + '</td><td class="nt">' + (n.length ? '<button class="btn xs" type="button" data-nota="' + esc(r.id) + '">' + ic('doc', 'i-s') + n.length + '</button>' : '<span class="hint">–</span>') + '</td>' +
            '<td class="ac">' + aksiBaris(r) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="empty">' + (q ? 'Tidak ada ' + esc(judul.toLowerCase()) + ' yang cocok dengan “' + esc(q) + '” di semua periode.' : 'Tidak ada ' + esc(judul.toLowerCase()) + ' yang cocok di periode ini.') + '</div>';
      wireRow(document.getElementById('bdIsi'));
    }
    pasangBar();
    daftar();
    if (!masuk) PCM.bend.pasangAnggaran(api(), host);
    document.getElementById('bdCari').addEventListener('input', function (e) { S.cari = e.target.value; daftar(); });
    document.getElementById('bdTambah').addEventListener('click', function () { formKas(j); });
    [].forEach.call(host.querySelectorAll('[data-g]'), function (b) {
      b.addEventListener('click', function () {
        var g = b.getAttribute('data-g'), v = b.getAttribute('data-v');
        S[g] = v;
        if (g === 'metode' && v !== 'transfer') { S.via = 'semua'; S.kanal = 'semua'; }
        if (g === 'via') S.kanal = 'semua';
        render(cur);
      });
    });
  }

  /* tombol di kolom terakhir: kwitansi (pemasukan), koreksi uraian, batalkan; periode terkunci hanya menampilkan gembok */
  function aksiBaris(r, awalan) {
    var ic = ctx.ic, esc = ctx.esc, h = awalan || '';
    function kw() { return r.jenis === 'masuk' ? '<button class="btn xs ghost ico" type="button" data-kw="' + esc(r.id) + '" title="Kwitansi PDF" aria-label="Kwitansi PDF">' + ic('receipt', 'i-s') + '</button>' : ''; }
    if (r.batal) return h ? '<div class="ac-w">' + h + '</div>' : '';
    if (kunci(r)) return '<div class="ac-w">' + h + '<span class="kunci-i" title="Periode ini dikunci. Buka kunci di menu Riwayat untuk membatalkan atau mengoreksi.">' + ic('lock', 'i-s') + '<span class="sr">Periode terkunci</span></span>' + kw() + '</div>';
    return '<div class="ac-w">' + h + kw() +
      '<button class="btn xs ghost ico" type="button" data-ko="' + esc(r.id) + '" title="Koreksi uraian" aria-label="Koreksi uraian">' + ic('pen', 'i-s') + '</button>' +
      '<button class="btn xs ghost" type="button" data-batal="' + esc(r.id) + '">Batalkan</button></div>';
  }
  function wireRow(root) {
    root = root || host;
    [].forEach.call(root.querySelectorAll('[data-kw]'), function (b) {
      b.addEventListener('click', function () {
        var r = cari(b.getAttribute('data-kw')); if (!r || b.disabled) return;
        b.disabled = true;
        PCM.bend.kwitansi(api(), r).then(function () { setTimeout(function () { b.disabled = false; }, 800); });
      });
    });
    [].forEach.call(root.querySelectorAll('[data-ko]'), function (b) {
      b.addEventListener('click', function () { var r = cari(b.getAttribute('data-ko')); if (r) PCM.bend.formKoreksi(api(), r); });
    });
    [].forEach.call(root.querySelectorAll('[data-nota]'), function (b) {
      b.addEventListener('click', function () {
        var r = S.rows.filter(function (x) { return x.id === b.getAttribute('data-nota'); })[0];
        if (r) K().galeri('Nota · ' + (r.uraian || ''), notaItems(r), 'scan');
      });
    });
    [].forEach.call(root.querySelectorAll('[data-batal]'), function (b) {
      b.addEventListener('click', function () {
        var r = S.rows.filter(function (x) { return x.id === b.getAttribute('data-batal'); })[0];
        if (r) formBatal(r);
      });
    });
  }

  function spandukKunci() {
    var e = PCM.bend.kunciPeriode(S);
    return e ? '<p class="hint kunci-b" id="bdKunciInfo">' + ctx.ic('lock', 'i-s') + '<span><b>' + ctx.esc(perLabel(S.y, S.m)) + ' dikunci.</b> Transaksi bulan ini tidak bisa dicatat, dibatalkan, atau dikoreksi. Kunci dibuka di menu Riwayat.</span></p>' : '';
  }

  /* ---------- form catat transaksi ---------- */
  /* pre (opsional): pencairan permohonan dana, { ref: id dana, kat, uraian, nominal }; dicatat lewat dana_cair supaya dana ikut berstatus dicairkan */
  function kirimKas(pre, p) {
    return pre ? PCM.data.rpc('dana_cair', { p_dana: pre.ref, p: p }, hdr()) : PCM.data.rpc('catat_kas', { p: p }, hdr());
  }
  function formKas(j, pre, ut) {
    var k = K(), F = k.F, M = PCM.master, esc = ctx.esc, masuk = j === 'masuk';
    var kats = Object.keys(M.KEU[j]);
    var kat = ut ? (ut.jenis === 'hutang' ? 'Hutang' : 'Piutang') : pre && pre.kat ? pre.kat : kats[0], metode = 'tunai', via = 'Bank';
    var lbSimpan = pre ? 'Cairkan' : ut ? (ut.jenis === 'hutang' ? 'Bayar' : 'Terima') : 'Catat';
    var id = 'u' + k.hex16(), tglSetuju = '';
    var m = k.form(pre ? 'Cairkan permohonan dana' : ut ? (ut.jenis === 'hutang' ? 'Bayar hutang' : 'Terima piutang') : 'Catat ' + (masuk ? 'pemasukan' : 'pengeluaran'),
      '<div class="fgrid">' +
        F('Tanggal transaksi', k.inp('kuTgl', k.iso(), 'type="date"'), { f: 'kuTgl', req: true }) +
        F('Kategori', k.sel('kuKat', kats, kat), { f: 'kuKat', req: true }) +
        '<div class="field full" id="kuSubBox"></div>' +
        F('Nominal (Rp)', k.inp('kuNom', ut ? Number(ut.sisa).toLocaleString('id-ID') : pre && pre.nominal ? Number(pre.nominal).toLocaleString('id-ID') : '', 'inputmode="numeric" autocomplete="off" placeholder="0"'), { f: 'kuNom', req: true }) +
        F('Uraian', k.inp('kuUr', ut ? (ut.jenis === 'hutang' ? 'Pembayaran hutang ke ' : 'Penerimaan piutang dari ') + ut.pihak : pre ? pre.uraian : '', 'maxlength="500" placeholder="' + (masuk ? 'mis. Infak bulan Desember' : 'mis. Listrik kantor') + '"'), { f: 'kuUr', req: true }) +
        '<div class="field full"><label>Cara bayar <em>*</em></label><div class="chips" id="kuMet" role="group" aria-label="Cara bayar">' +
          '<button class="chip on" type="button" data-m="tunai" aria-pressed="true">' + ctx.ic('cash', 'i-s') + 'Tunai (cash)</button>' +
          '<button class="chip" type="button" data-m="transfer" aria-pressed="false">' + ctx.ic('bank', 'i-s') + 'Transfer</button></div></div>' +
        '<div class="field full" id="kuTfBox" hidden><label>Transfer lewat <em>*</em></label><div class="chips" id="kuVia" role="group" aria-label="Bank atau e-wallet">' +
          '<button class="chip on" type="button" data-v="Bank" aria-pressed="true">' + ctx.ic('bank', 'i-s') + 'Bank</button>' +
          '<button class="chip" type="button" data-v="E-Wallet" aria-pressed="false">' + ctx.ic('phone', 'i-s') + 'E-Wallet</button></div>' +
          '<input class="in" id="kuKanal" maxlength="60" list="kuKanalList" autocomplete="off" placeholder="Nama bank, mis. BSI" style="margin-top:8px"><datalist id="kuKanalList"></datalist></div>' +
        F('Foto nota (opsional, maks 8)', '<input class="in" id="kuNota" type="file" accept="image/*" capture="environment" multiple>', { f: 'kuNota', full: true, hint: 'Foto dikecilkan otomatis. Transaksi yang sudah tercatat tidak bisa diubah, hanya dibatalkan.' }) +
      '</div>', lbSimpan,
      function (mm) {
        var tgl = k.v(mm.root, 'kuTgl'), nomi = k.n(mm.root, 'kuNom'), ur = k.v(mm.root, 'kuUr'), kn = k.v(mm.root, 'kuKanal');
        var sub = mm.$('#kuSub') ? mm.$('#kuSub').value.trim() : '';
        if (!tgl) throw new Error('Isi tanggal transaksi.');
        if (!nomi) throw new Error('Isi nominal.');
        if (ut && nomi > ut.sisa) throw new Error('Nominal melebihi sisa ' + rp(ut.sisa) + '. Isi paling banyak sebesar sisa.');
        if (!ur) throw new Error('Isi uraian transaksi.');
        if (metode === 'transfer' && !kn) throw new Error('Isi nama ' + (via === 'Bank' ? 'bank' : 'e-wallet') + '.');
        var t = k.fromIso(tgl), files = mm.$('#kuNota').files;
        if (PCM.bend.terkunci(S, t)) throw new Error('Periode ' + k.tglPanjang(t).replace(/^\d+ /, '') + ' sudah dikunci. Pilih tanggal di periode yang belum dikunci, atau buka kuncinya di menu Riwayat.');
        /* tanggal yang tidak biasa: ditolak bila di luar batas database, selain itu diminta konfirmasi dengan menekan tombol sekali lagi */
        var hr = k.hari(t);
        if (hr >= 2) throw new Error('Tanggal ' + k.tglPanjang(t) + ' terlalu jauh ke depan. Pilih hari ini atau sebelumnya.');
        if (hr <= -1830) throw new Error('Tanggal ' + k.tglPanjang(t) + ' lebih dari 5 tahun yang lalu dan ditolak sistem.');
        var aneh = hr > 0 ? 'Tanggal ' + k.tglPanjang(t) + ' belum tiba.' : hr < -365 ? 'Tanggal ' + k.tglPanjang(t) + ' lebih dari satu tahun yang lalu.' : '';
        if (aneh && tglSetuju !== tgl) {
          tglSetuju = tgl;
          throw new Error(aneh + ' Periksa bulan dan tahunnya. Bila sudah benar, tekan ' + lbSimpan + ' sekali lagi.');
        }
        return Promise.resolve().then(function () {
          if (!files.length) return [];
          if (files.length > 8) throw new Error('Nota maksimal 8 berkas.');
          var out = [];
          return [].slice.call(files).reduce(function (p, f) {
            return p.then(function () {
              return k.kecil(f, 1600, 0.85).then(function (b) {
                var path = id + '/' + k.uid(16) + '.' + k.ext(b);
                return PCM.data.upload('scan', path, b, hdr()).then(function () { out.push('sb:' + path); });
              });
            });
          }, Promise.resolve()).then(function () { return out; }, function (e) {
            if (out.length) PCM.data.removeFile('scan', out.map(function (x) { return x.slice(3); }));
            throw e;
          });
        }).then(function (nota) {
          return kirimKas(pre, { id: id, jenis: j, kat: mm.$('#kuKat').value, sub: sub, uraian: ur, nominal: nomi, t: t,
            metode: metode, via: metode === 'transfer' ? via : '', kanal: metode === 'transfer' ? kn : '', nota: nota }).then(function () {
            /* transaksi sudah tercatat; bila gagal dihubungkan ke catatan piutang atau hutang, nota tidak boleh dihapus */
            return ut ? PCM.data.rpc('utang_bayar', { p_id: ut.id, p_kas: id }, hdr()).then(null, function (e) {
              return muat().then(function () { render(cur); throw new Error('Transaksi kas sudah tercatat, tetapi belum terhubung ke catatan ' + (ut.jenis === 'hutang' ? 'hutang' : 'piutang') + ': ' + ((e && e.message) || 'gagal') + '. Batalkan transaksi itu bila perlu.'); });
            }) : null;
          }, function (e) {
            if (nota.length) PCM.data.removeFile('scan', nota.map(function (x) { return x.slice(3); }));
            throw e;
          }).then(function () { return muat(); });
        }).then(function () {
          var d = new Date(t); S.pilih = true; S.y = d.getFullYear(); if (S.m !== 'all') S.m = d.getMonth();
          k.toast(pre ? 'Dana ' + rp(nomi) + ' dicairkan dan tercatat sebagai pengeluaran.' : ut ? (ut.jenis === 'hutang' ? 'Pembayaran hutang ' : 'Penerimaan piutang ') + rp(nomi) + ' tercatat.' : (masuk ? 'Pemasukan ' : 'Pengeluaran ') + rp(nomi) + ' tercatat.');
          render(cur);
        });
      });

    function subBox() {
      var kt = m.$('#kuKat').value, l = M.KEU[j][kt] || [];
      var lbl = kt === 'Infak AUM' || kt === 'SWO AUM' ? 'Nama AUM' : kt === 'Majelis' ? 'Nama Majelis' : kt === 'Infak Umum' ? 'Jenis infak' : 'Keterangan kategori (opsional)';
      m.$('#kuSubBox').innerHTML = '<label for="kuSub">' + esc(lbl) + '</label>' +
        (l.length ? '<select class="in" id="kuSub">' + k.opt(l, l[0]) + '</select>' : '<input class="in" id="kuSub" maxlength="200">');
    }
    m.$('#kuKat').addEventListener('change', subBox); subBox();
    if (ut) { m.$('#kuKat').disabled = true; m.$('#kuSubBox').hidden = true; }
    var nomEl = m.$('#kuNom');
    nomEl.addEventListener('input', function () { var d = nomEl.value.replace(/\D/g, '').slice(0, 13); nomEl.value = d ? Number(d).toLocaleString('id-ID') : ''; });
    function kanalList() { m.$('#kuKanalList').innerHTML = (via === 'Bank' ? M.BANK : M.EWALLET).map(function (x) { return '<option value="' + esc(x) + '">'; }).join(''); m.$('#kuKanal').placeholder = via === 'Bank' ? 'Nama bank, mis. BSI' : 'Nama e-wallet, mis. DANA'; }
    kanalList();
    m.$('#kuMet').addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      metode = b.getAttribute('data-m');
      [].forEach.call(m.$('#kuMet').children, function (c) { var on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
      m.$('#kuTfBox').hidden = metode !== 'transfer';
    });
    m.$('#kuVia').addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]'); if (!b) return;
      via = b.getAttribute('data-v');
      [].forEach.call(m.$('#kuVia').children, function (c) { var on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
      kanalList();
    });
  }

  function formBatal(r) {
    var k = K(), F = k.F, esc = ctx.esc;
    k.form('Batalkan transaksi',
      '<div class="stack"><p class="hint" style="margin:0">Transaksi tidak dihapus, hanya ditandai batal dan tidak dihitung di saldo. Untuk membetulkan, batalkan lalu catat ulang dengan angka yang benar.</p>' +
      '<div><b>' + esc(r.uraian || '') + '</b><div class="hint">' + esc(k.tgl(Number(r.t))) + ' · ' + esc(r.kat || '') + ' · ' + rp(nom(r)) + '</div></div>' +
      F('Alasan', k.inp('kbAl', '', 'maxlength="300" placeholder="mis. Salah ketik nominal"'), { f: 'kbAl', req: true }) + '</div>', 'Batalkan transaksi',
      function (mm) {
        var al = k.v(mm.root, 'kbAl');
        if (!al) throw new Error('Isi alasan pembatalan.');
        return PCM.data.rpc('batalkan_kas', { p_id: r.id, p_alasan: al }, hdr()).then(muat).then(function () { k.toast('Transaksi dibatalkan.'); render(cur); });
      });
  }

  /* ---------- riwayat: buku kas, setoran AUM, nota, piutang dan hutang, pencocokan ---------- */
  function vRiwayat() {
    var esc = ctx.esc, list = periode(), awal = awalPeriode(), all = kas();
    var nNota = list.filter(function (r) { return notaItems(r).length; }).length;
    var nRk = (S.eks || []).filter(function (e) { return e.tipe === 'rekon'; }).length, nUt = (S.eks || []).filter(function (e) { return e.tipe === 'utang' && !(e.batal && typeof e.batal === 'object'); }).length;
    /* Kas bon dan permohonan dana tidak lagi di sini: keputusan, pencairan, dan penyelesaiannya hanya lewat menu Kas Bon, supaya tombol aksinya tidak ada di dua tempat */
    var tabs = [['kas', 'Buku kas'], ['setor', 'Setoran AUM'], ['nota', 'Nota' + (nNota ? ' (' + nNota + ')' : '')],
      ['utang', 'Piutang dan hutang' + (nUt ? ' (' + nUt + ')' : '')], ['cocok', 'Pencocokan' + (nRk ? ' (' + nRk + ')' : '')]];
    if (!tabs.some(function (t) { return t[0] === S.tab; })) S.tab = 'kas';
    var kp = PCM.bend.kunciPeriode(S);
    var body = S.tab === 'utang' ? PCM.bend.htmlUtang(api()) : S.tab === 'cocok' ? PCM.bend.htmlRekon(api()) : S.tab === 'setor' ? tabSetor(all) : S.tab === 'nota' ? '<div class="card-b" id="bdNotaBox"></div>' : tabKas(list, awal);
    host.innerHTML =
      '<div class="card">' + judulBar('Riwayat', '<button class="btn sm" type="button" id="bdKunci"' + (S.m === 'all' ? ' disabled title="Pilih satu bulan dulu. Kunci berlaku per bulan."' : ' title="' + (kp ? 'Buka kunci periode ini' : 'Kunci periode ini supaya transaksinya tidak bisa diubah lagi') + '"') + '>' + ctx.ic(kp ? 'key' : 'lock', 'i-s') + (kp ? 'Terkunci · Buka' : 'Kunci periode') + '</button>' +
        '<button class="btn sm" type="button" id="bdXls" title="Unduh laporan keuangan periode ini sebagai Excel">' + ctx.ic('grid', 'i-s') + 'Excel</button>' +
        '<button class="btn sm" type="button" id="bdBk" title="Unduh Buku Kas periode ini sebagai PDF siap tanda tangan">' + ctx.ic('doc', 'i-s') + 'PDF Buku Kas</button>' +
        '<button class="btn sm" type="button" id="bdPdf" title="Gabungkan foto nota periode ini menjadi satu PDF">' + ctx.ic('doc', 'i-s') + 'PDF nota</button>') +
        (S.eksGagal ? '<div class="card-b"><p class="hint" style="margin:0" id="bdEksGagal">Data kunci periode, piutang dan hutang, serta riwayat pencocokan belum bisa dimuat. Pencatatan tetap bisa, dan database tetap menjaga periode terkunci. <button class="btn xs" type="button" id="bdEksUlang">Muat ulang</button></p></div>' : '') + '</div>' +
      '<div class="card"><div class="card-h"><div class="keu-tabs" role="group" aria-label="Bagian Riwayat">' +
        tabs.map(function (t) { return '<button class="chip ' + (S.tab === t[0] ? 'on' : '') + '" type="button" data-t="' + t[0] + '" aria-pressed="' + (S.tab === t[0]) + '">' + esc(t[1]) + '</button>'; }).join('') +
      '</div><a class="hint bd-ke-kb" id="bdKeKb" href="#kasbon">Kas bon dan permohonan dana ada di menu Kas Bon</a></div>' + body + '</div>';
    pasangBar();
    pasangLaporan();
    [].forEach.call(host.querySelectorAll('.keu-tabs [data-t]'), function (b) { b.addEventListener('click', function () { S.tab = b.getAttribute('data-t'); render(cur); }); });
    [].forEach.call(host.querySelectorAll('[data-sj]'), function (b) { b.addEventListener('click', function () { S.setor = b.getAttribute('data-sj'); render(cur); }); });
    var tOn = host.querySelector('.keu-tabs .chip.on'); if (tOn && tOn.scrollIntoView) { try { tOn.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {} }
    var bk = document.getElementById('bdKunci'); if (bk) bk.addEventListener('click', function () { PCM.bend.formKunci(api()); });
    var bu = document.getElementById('bdEksUlang'); if (bu) bu.addEventListener('click', function () { muat().then(function () { render(cur); }); });
    if (S.tab === 'utang') PCM.bend.pasangUtang(api(), host);
    if (S.tab === 'cocok') { var cb = document.getElementById('bdCocokBaru'); if (cb) cb.addEventListener('click', formCocok); }
    if (S.tab === 'nota') gridNota(list);
    if (S.tab === 'kas') pasangCariKas(list, awal);
    wireRow();
    wireKb();
  }

  /* setoran AUM: siapa sudah dan belum setor di bulan terpilih, dan tabel tiap AUM per bulan selama setahun (Infak AUM dan SWO AUM) */
  function tabSetor(all) {
    var esc = ctx.esc, BL = K().BULAN, BLN = K().BLN, AUM = PCM.master.MASTER.AUM;
    var kat = S.setor, y = S.y, mm = S.m === 'all' ? new Date().getMonth() : S.m;
    var sw = all.filter(function (r) { return ok(r) && r.jenis === 'masuk' && katAum(r) === kat && new Date(Number(r.t)).getFullYear() === y; });
    function bulan(r) { return new Date(Number(r.t)).getMonth(); }
    var sudah = {};
    sw.filter(function (r) { return bulan(r) === mm; }).forEach(function (r) { sudah[r.sub] = 1; });
    var nSudah = AUM.filter(function (a) { return sudah[a]; }).length;
    var belum = AUM.filter(function (a) { return !sudah[a]; });
    function cell(a, mo) { return sw.filter(function (r) { return r.sub === a && (mo < 0 || bulan(r) === mo); }).reduce(function (t, r) { return t + nom(r); }, 0); }
    function tot(mo) { return sw.filter(function (r) { return mo < 0 || bulan(r) === mo; }).reduce(function (t, r) { return t + nom(r); }, 0); }
    function short(n) { return n ? (n / 1000).toLocaleString('id-ID') + ' rb' : '<span class="hint">–</span>'; }
    var pct = Math.round(nSudah / AUM.length * 100);
    return '<div class="card-b stack" style="padding-bottom:0"><div class="chips">' +
        ['Infak AUM', 'SWO AUM'].map(function (k) { return '<button class="chip ' + (kat === k ? 'on' : '') + '" type="button" data-sj="' + k + '">' + k + '</button>'; }).join('') + '</div>' +
      '<div class="setor"><div class="row2"><div class="lbl"><b>' + esc(BL[mm] + ' ' + y) + '</b><span>' + nSudah + ' dari ' + AUM.length + ' AUM sudah setor</span></div>' +
        '<div class="kb-bar"><i style="width:' + pct + '%"></i></div>' +
        (belum.length ? '<details open><summary>Belum setor (' + belum.length + ')</summary>' + belum.map(esc).join(' · ') + '</details>' : '<span class="hint">Semua AUM sudah setor.</span>') + '</div></div>' +
      '<p class="hint" style="margin:0">Tabel ' + esc(kat) + ' tiap AUM selama ' + y + ' (dalam ribu rupiah). Tanda – berarti belum setor bulan itu.</p></div>' +
      '<div class="tbl-wrap"><table class="tbl swo"><colgroup><col style="width:230px">' + BLN.map(function () { return '<col style="width:62px">'; }).join('') + '<col style="width:120px"></colgroup>' +
      '<thead><tr><th>AUM</th>' + BLN.map(function (b) { return '<th class="num">' + b + '</th>'; }).join('') + '<th class="num">Total</th></tr></thead><tbody>' +
      AUM.map(function (a) { return '<tr><td>' + esc(a) + '</td>' + BLN.map(function (_, i) { return '<td class="num">' + short(cell(a, i)) + '</td>'; }).join('') + '<td class="num"><b>' + rp(cell(a, -1)) + '</b></td></tr>'; }).join('') +
      '<tr><td><b>Total</b></td>' + BLN.map(function (_, i) { return '<td class="num"><b>' + short(tot(i)) + '</b></td>'; }).join('') + '<td class="num"><b>' + rp(tot(-1)) + '</b></td></tr></tbody></table></div>';
  }

  function gridNota(list) {
    var esc = ctx.esc, box = document.getElementById('bdNotaBox');
    var xs = list.filter(function (r) { return notaItems(r).length; }).sort(function (a, b) { return Number(b.t) - Number(a.t); });
    if (!xs.length) { box.innerHTML = '<p class="hint" style="margin:0">Belum ada nota di periode ini. Lampirkan foto nota saat mencatat transaksi.</p>'; return; }
    var paths = []; xs.forEach(function (r) { notaItems(r).slice(0, 4).forEach(function (n) { paths.push(n.path); }); });
    box.innerHTML = '<div class="empty">Memuat nota…</div>';
    PCM.data.signed('scan', paths.slice(0, 120), hdr()).then(function (u) {
      if (!box.isConnected) return;
      box.innerHTML = '<div class="nota-grid">' + xs.map(function (r) {
        return notaItems(r).slice(0, 4).map(function (n) {
          var url = u[n.path];
          var media = !url ? '<div class="empty" style="padding:50px 8px">Tidak bisa dibuka</div>'
            : n.tipe === 'application/pdf' ? '<a class="btn" style="margin:12px" target="_blank" rel="noopener" href="' + esc(url) + '">Buka PDF</a>'
            : '<a href="' + esc(url) + '" target="_blank" rel="noopener"><img src="' + esc(url) + '" alt="Nota ' + esc(r.uraian || '') + '" loading="lazy"></a>';
          return '<figure>' + media + '<figcaption><b>' + rp(nom(r)) + '</b><span>' + esc(r.uraian || '') + '</span><span class="hint">' + esc(K().tgl(Number(r.t))) + (r.batal ? ' · dibatalkan' : '') + '</span></figcaption></figure>';
        }).join('');
      }).join('') + '</div>';
    });
  }

  /* baris Buku Kas; saldo berjalan dihitung dari semua baris periode, pencarian hanya menyembunyikan baris */
  function barisKas(list, awal, q) {
    var esc = ctx.esc, ic = ctx.ic, sal = awal, n = 0;
    var trs = list.map(function (x) {
      if (ok(x)) sal += x.jenis === 'masuk' ? nom(x) : -nom(x);
      if (q && !cocok(x, q)) return '';
      n++;
      var nt = notaItems(x);
      return '<tr class="' + (x.batal ? 'batal' : '') + '"><td class="tg">' + esc(K().tgl(Number(x.t))) + '</td>' +
        '<td class="kt">' + esc(x.kat || '-') + (x.sub ? '<div class="hint">' + esc(x.sub) + '</div>' : '') + '</td>' +
        '<td class="ur">' + esc(x.uraian || '') + jejak(x) + (x.metode ? '<div class="hint">' + caraTxt(x) + '</div>' : '') + (x.batal ? '<div class="hint">' + batalTxt(x) + '</div>' : '') + '</td>' +
        '<td class="num mk">' + (x.jenis === 'masuk' ? rp(nom(x)) : '') + '</td>' +
        '<td class="num kl">' + (x.jenis === 'keluar' ? rp(nom(x)) : '') + '</td>' +
        '<td class="num sl">' + (x.batal ? '' : rpS(sal)) + '</td>' +
        '<td class="ac">' + aksiBaris(x, nt.length ? '<button class="btn xs" type="button" data-nota="' + esc(x.id) + '">' + ic('doc', 'i-s') + nt.length + '</button>' : '') + '</td></tr>';
    }).join('');
    return { n: n, html: trs || '<tr><td colspan="7" class="empty">' + (q ? 'Tidak ada transaksi yang cocok dengan “' + esc(q) + '” di periode ini.' : 'Belum ada transaksi di periode ini.') + '</td></tr>' };
  }
  function tabKas(list, awal) {
    var esc = ctx.esc, b = barisKas(list, awal, S.cari.trim());
    return '<div class="card-b"><input class="in" id="bdCariKas" type="search" maxlength="60" autocomplete="off" value="' + esc(S.cari) + '" placeholder="Cari uraian, nama, atau nominal di periode ini" aria-label="Cari di Buku kas periode ini" style="max-width:340px"></div>' +
      '<div class="tbl-wrap"><table class="tbl lst bd-lst"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Uraian</th><th class="num">Masuk</th><th class="num">Keluar</th><th class="num">Saldo</th><th></th></tr></thead>' +
      '<tbody><tr class="awal"><td></td><td></td><td class="ur"><b>Saldo awal</b></td><td></td><td></td><td class="num sl"><b>' + rpS(awal) + '</b></td><td></td></tr></tbody>' +
      '<tbody id="bdKasIsi">' + b.html + '</tbody></table></div>';
  }
  function pasangCariKas(list, awal) {
    var el = document.getElementById('bdCariKas');
    if (!el) return;
    el.addEventListener('input', function () {
      S.cari = el.value;
      var isi = document.getElementById('bdKasIsi');
      isi.innerHTML = barisKas(list, awal, S.cari.trim()).html;
      wireRow(isi);
    });
  }

  function tabKasbon(kasbon, pakai) {
    var esc = ctx.esc, ic = ctx.ic;
    var atas = '<div class="card-b stack"><div class="toolbar"><button class="btn sm lime" type="button" id="kbBaru">' + ic('plus', 'i-s') + 'Catat kas bon</button>' +
      '<span class="hint">Catat kas bon setelah uangnya diserahkan langsung. Pengajuan dari Majelis, PRM, ORTOM, AUM, dan Sekretaris muncul di sini untuk disetujui. Nota yang difoto peminjam memotong sisa kas bon.</span></div></div>';
    if (!kasbon.length) return atas + '<div class="empty">Belum ada kas bon.</div>';
    return atas + '<div class="tbl-wrap"><table class="tbl lst"><thead><tr><th>Peminjam</th><th>Keperluan</th><th>Tanggal</th><th class="num">Nominal</th><th class="num">Terpakai</th><th class="num">Sisa</th><th>Status</th><th></th></tr></thead><tbody>' +
      kasbon.map(function (k) {
        var t = pakai(k.id), sisa = Math.max(0, nom(k) - t), aktif = k.status === 'berjalan';
        var aksi = k.status === 'diajukan'
          ? '<button class="btn xs pri" type="button" data-kb="setuju" data-id="' + esc(k.id) + '">Setujui</button> <button class="btn xs ghost" type="button" data-kb="tolak" data-id="' + esc(k.id) + '">Tolak</button>'
          : aktif ? '<button class="btn xs" type="button" data-kb="tutup" data-id="' + esc(k.id) + '">Selesaikan</button>' : '';
        var umur = umurKb(k), tua = aktif && umur > HARI_KB && sisa > 0;
        return '<tr><td>' + esc(k.penerima || '-') + '</td><td>' + esc(k.keperluan || '-') + '</td><td>' + esc(K().tgl(Number(k.t))) +
          (aktif ? (tua ? '<div><span class="pill p-late">' + umur + ' hari</span></div>' : '<div class="hint">' + umur + ' hari</div>') : '') + '</td>' +
          '<td class="num">' + rp(nom(k)) + '</td><td class="num">' + (aktif || k.status === 'selesai' ? rp(t) : '') + '</td><td class="num">' + (aktif ? '<b>' + rp(sisa) + '</b>' : '') + '</td>' +
          '<td><span class="pill ' + (KB_PILL[k.status] || 'p-wait') + '">' + esc(KB_ST[k.status] || k.status || '-') + '</span>' + (k.alasan ? '<div class="hint">Alasan: ' + esc(k.alasan) + '</div>' : '') + '</td><td>' + aksi + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function tabDana(dana) {
    var esc = ctx.esc;
    if (!dana.length) return '<div class="empty">Belum ada permohonan dana. Sekretaris meneruskannya dari menu Surat Masuk.</div>';
    return dana.map(function (r) {
      return '<div class="task"><span class="tg"><span class="pill ' + (DANA_PILL[r.status] || 'p-wait') + '">' + esc(DANA_ST[r.status] || r.status || '-') + '</span></span>' +
        '<div class="tx"><b>' + esc(r.perihal || '(tanpa perihal)') + '</b><small>' + esc(r.dari || '-') + ' · ' + esc(K().tgl(Number(r.t))) + (r.no ? ' · ' + esc(r.no) : '') + '</small>' +
          (r.catatan ? '<small>Catatan: ' + esc(r.catatan) + '</small>' : '') + (r.alasan ? '<small>Alasan ditolak: ' + esc(r.alasan) + '</small>' : '') + '</div>' +
        '<span class="mono"><b>' + (nom(r) ? rp(nom(r)) : '<span class="hint">nominal tidak disebut</span>') + '</b></span>' +
        (r.status === 'menunggu' ? '<div class="toolbar"><button class="btn xs pri" type="button" data-dn="cair" data-id="' + esc(r.id) + '">Cairkan</button> <button class="btn xs ghost" type="button" data-dn="tolak" data-id="' + esc(r.id) + '">Tolak</button></div>' : '') +
        '</div>';
    }).join('');
  }

  /* ---------- kas bon dan permohonan dana: tindakan Bendahara ---------- */
  function cari(id) { return S.rows.filter(function (x) { return x.id === id; })[0]; }
  function jalankan(janji, pesan) {
    return janji.then(muat).then(function () { K().toast(pesan); render(cur); }, function (e) {
      var msg = (e && e.message) || 'Gagal. Coba lagi.';
      /* data di layar bisa sudah lama (mis. kas bon sudah diputuskan pihak lain): muat ulang supaya baris dan tombolnya sesuai keadaan sebenarnya */
      return muat().then(function () { render(cur); }, function () {}).then(function () { K().toast(msg); });
    });
  }
  function formAlasan(judul, ringkas, label, contoh, fn) {
    var k = K(), F = k.F;
    k.form(judul, '<div class="stack"><div>' + ringkas + '</div>' + F(label, k.inp('alKet', '', 'maxlength="300" placeholder="' + contoh + '"'), { f: 'alKet', req: true }) + '</div>', judul,
      function (mm) {
        var al = k.v(mm.root, 'alKet');
        if (!al) throw new Error('Isi alasan.');
        return fn(al);
      });
  }
  function formKbBaru() {
    var k = K(), F = k.F;
    var m = k.form('Catat kas bon',
      '<div class="fgrid">' +
        F('Nama penerima', k.inp('kbPen', '', 'maxlength="120" placeholder="mis. Ahmad (Majelis Tabligh)"'), { f: 'kbPen', req: true }) +
        F('Uang yang diserahkan (Rp)', k.inp('kbNom', '', 'inputmode="numeric" autocomplete="off" placeholder="1.000.000"'), { f: 'kbNom', req: true }) +
        F('Keperluan', k.inp('kbKep', '', 'maxlength="300" placeholder="mis. Transport rapat koordinasi PWM di Semarang"'), { f: 'kbKep', req: true, full: true }) +
      '</div><p class="hint" style="margin:0">Kas bon yang Anda catat langsung berjalan. Setelah itu peminjam memfoto nota dari halaman Kas Bon di panelnya.</p>', 'Catat',
      function (mm) {
        var pen = k.v(mm.root, 'kbPen'), kep = k.v(mm.root, 'kbKep'), n = k.n(mm.root, 'kbNom');
        if (!pen) throw new Error('Isi nama penerima.');
        if (!n) throw new Error('Isi jumlah uang.');
        if (!kep) throw new Error('Isi keperluan.');
        return PCM.data.rpc('kasbon_ajukan_role', { p_penerima: pen, p_keperluan: kep, p_nominal: n }, hdr()).then(muat).then(function () {
          S.kbTab = 'kasbon'; k.toast('Kas bon dicatat.'); render(cur);
        });
      });
    k.angka(m.$('#kbNom'));
  }
  function kbSetuju(kb) {
    K().konfirmasi('Setujui kas bon', 'Setujui kas bon ' + rp(nom(kb)) + ' untuk ' + (kb.penerima || '-') + ' (' + (kb.keperluan || '-') + ')? Serahkan uangnya ke peminjam. Setelah itu peminjam bisa memfoto nota.', 'Setujui').then(function (ya) {
      if (ya) jalankan(PCM.data.rpc('kasbon_putuskan', { p_id: kb.id, p_setuju: true, p_alasan: null }, hdr()), 'Kas bon disetujui.');
    });
  }
  function kbTolak(kb) {
    var esc = ctx.esc;
    formAlasan('Tolak kas bon', '<b>' + esc(kb.keperluan || '-') + '</b><div class="hint">' + esc(kb.penerima || '-') + ' · ' + rp(nom(kb)) + '</div>', 'Alasan', 'mis. Anggaran bulan ini sudah habis', function (al) {
      return PCM.data.rpc('kasbon_putuskan', { p_id: kb.id, p_setuju: false, p_alasan: al }, hdr()).then(muat).then(function () { K().toast('Kas bon ditolak.'); render(cur); });
    });
  }
  function kbTutup(kb) {
    var pk = kas().filter(function (r) { return ok(r) && r.kasbon === kb.id; }).reduce(function (a, r) { return a + nom(r); }, 0), sisa = nom(kb) - pk;
    var teks = 'Uang muka ' + rp(nom(kb)) + ', terpakai ' + rp(pk) + '. ' + (sisa > 0 ? 'Pastikan sisa ' + rp(sisa) + ' sudah dikembalikan peminjam.' : sisa < 0 ? 'Kekurangan ' + rp(-sisa) + ' dibayar dari kas ke peminjam (sudah tercatat lewat nota).' : 'Uang muka habis terpakai pas.') + ' Setelah ditutup, nota tidak bisa ditambah lagi.';
    K().konfirmasi('Selesaikan kas bon ' + (kb.penerima || ''), teks, 'Tutup kas bon').then(function (ya) {
      if (ya) jalankan(PCM.data.rpc('kasbon_tutup', { p_id: kb.id }, hdr()), 'Kas bon ditutup.');
    });
  }
  function danaTolak(d) {
    var esc = ctx.esc;
    formAlasan('Tolak permohonan dana', '<b>' + esc(d.perihal || '-') + '</b><div class="hint">' + esc(d.dari || '-') + '</div>', 'Alasan', 'mis. Anggaran bulan ini sudah habis', function (al) {
      return PCM.data.rpc('dana_tolak', { p_id: d.id, p_alasan: al }, hdr()).then(muat).then(function () { K().toast('Permohonan dana ditolak.'); render(cur); });
    });
  }
  function wireKb() {
    var baru = document.getElementById('kbBaru');
    if (baru) baru.addEventListener('click', formKbBaru);
    [].forEach.call(host.querySelectorAll('[data-kb]'), function (b) {
      b.addEventListener('click', function () {
        var kb = cari(b.getAttribute('data-id')), a = b.getAttribute('data-kb');
        if (!kb) return;
        if (a === 'setuju') kbSetuju(kb); else if (a === 'tolak') kbTolak(kb); else if (a === 'tutup') kbTutup(kb);
      });
    });
    [].forEach.call(host.querySelectorAll('[data-dn]'), function (b) {
      b.addEventListener('click', function () {
        var d = cari(b.getAttribute('data-id'));
        if (!d) return;
        if (b.getAttribute('data-dn') === 'cair') formKas('keluar', { ref: d.id, kat: 'Lain-lain', uraian: 'Pencairan dana: ' + (d.perihal || '') + (d.dari ? ' (' + d.dari + ')' : ''), nominal: nom(d) });
        else danaTolak(d);
      });
    });
  }

  /* ---------- laporan cetak: Excel keuangan dan PDF nota ---------- */
  /* pustaka Excel dan PDF dimuat dari cdnjs hanya saat tombolnya ditekan */
  var PUSTAKA = {};
  function muatSkrip(kunci, global, src, pesan) {
    if (window[global]) return Promise.resolve(window[global]);
    if (!PUSTAKA[kunci]) PUSTAKA[kunci] = new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = src;
      sc.onload = function () { res(window[global]); };
      sc.onerror = function () { PUSTAKA[kunci] = null; rej(new Error(pesan)); };
      document.head.appendChild(sc);
    });
    return PUSTAKA[kunci];
  }
  function terpakaiKb(id) { return kas().filter(function (r) { return ok(r) && r.kasbon === id; }).reduce(function (a, r) { return a + nom(r); }, 0); }
  function namaBerkas(awalan, ext) { return awalan + '-PCM-Gombong-' + (S.m === 'all' ? S.y : S.y + '-' + String(S.m + 1).padStart(2, '0')) + '.' + ext; }

  function unduhExcel() {
    var k = K();
    return muatSkrip('xlsx', 'XLSX', 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'Modul Excel gagal dimuat. Periksa internet.').then(function (X) {
      var U = X.utils, NUM = '#,##0', y = S.y, m = S.m, KEU = PCM.master.KEU, AUM = PCM.master.MASTER.AUM, BLN = k.BLN;
      var list = periode().filter(ok), awal = awalPeriode(), label = perLabel(y, m);
      var kasbon = S.rows.filter(function (r) { return r.tipe === 'kasbon'; });
      function A(c, r) { return U.encode_cell({ c: c, r: r }); }
      function put(ws, c, r, v, f) {
        var cell = ws[A(c, r)] = typeof v === 'number' ? { t: 'n', v: v, z: NUM } : { t: 's', v: String(v == null ? '' : v) };
        if (f) cell.f = f;
        return cell;
      }
      function tanggal(ws, c, r, t) { var d = new Date(Number(t)); ws[A(c, r)] = { t: 'd', v: new Date(d.getFullYear(), d.getMonth(), d.getDate()), z: 'dd/mm/yyyy' }; }
      function fin(ws, c, r, cols) { ws['!ref'] = U.encode_range({ s: { c: 0, r: 0 }, e: { c: c, r: r } }); ws['!cols'] = cols.map(function (w) { return { wch: w }; }); return ws; }
      function q(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }
      function kbNama(id) { var b = kasbon.filter(function (x) { return x.id === id; })[0]; return b ? (b.penerima || '') + ' – ' + (b.keperluan || '') : ''; }
      function jml(rs) { return rs.reduce(function (a, r) { return a + nom(r); }, 0); }

      /* lembar Pemasukan dan Pengeluaran: satu baris per transaksi, total memakai rumus */
      function detail(j) {
        var rs = list.filter(function (r) { return r.jenis === j; }), ws = {};
        ['No', 'Tanggal', 'Kategori', 'Rincian', 'Uraian', 'Nominal (Rp)', 'Nota', 'Bulan', 'Kas bon'].forEach(function (h, c) { put(ws, c, 0, h); });
        rs.forEach(function (x, i) {
          var r = i + 1, n = notaItems(x).length;
          put(ws, 0, r, i + 1).z = '0'; tanggal(ws, 1, r, x.t); put(ws, 2, r, katAum(x)); put(ws, 3, r, x.sub || ''); put(ws, 4, r, x.uraian || '');
          put(ws, 5, r, nom(x)); put(ws, 6, r, n ? 'Ada (' + n + ')' : '-'); put(ws, 7, r, new Date(Number(x.t)).getMonth() + 1).z = '0'; put(ws, 8, r, x.kasbon ? kbNama(x.kasbon) : '');
        });
        var tr = rs.length + 1;
        put(ws, 4, tr, 'TOTAL'); put(ws, 5, tr, jml(rs), rs.length ? 'SUM(F2:F' + tr + ')' : null);
        return fin(ws, 8, tr, [5, 12, 16, 30, 46, 16, 10, 7, 34]);
      }
      var wsM = detail('masuk'), wsK = detail('keluar');

      /* lembar Ringkasan: saldo awal, per kategori, saldo akhir */
      var R = {}, r = 0;
      put(R, 0, r++, 'LAPORAN KEUANGAN PIMPINAN CABANG MUHAMMADIYAH GOMBONG');
      put(R, 0, r, 'Periode'); put(R, 1, r++, label);
      put(R, 0, r, 'Diunduh'); put(R, 1, r++, k.tgl(Date.now())); r++;
      put(R, 0, r, 'Saldo awal'); put(R, 1, r, awal); var rA = r; r += 2;
      function blok(j, sh) {
        put(R, 0, r++, j === 'masuk' ? 'PEMASUKAN' : 'PENGELUARAN');
        var r0 = r;
        Object.keys(KEU[j]).forEach(function (kat) {
          put(R, 0, r, '   ' + kat); put(R, 1, r, jumlah(list, j, kat), 'SUMIF(' + sh + '!C:C,' + q(kat) + ',' + sh + '!F:F)'); r++;
        });
        put(R, 0, r, 'Total ' + (j === 'masuk' ? 'pemasukan' : 'pengeluaran')); put(R, 1, r, jumlah(list, j), 'SUM(B' + (r0 + 1) + ':B' + r + ')');
        var t = r; r += 2; return t;
      }
      var rM = blok('masuk', 'Pemasukan'), rK = blok('keluar', 'Pengeluaran');
      var akhir = awal + jumlah(list, 'masuk') - jumlah(list, 'keluar');
      put(R, 0, r, 'SALDO AKHIR'); put(R, 1, r, akhir, 'B' + (rA + 1) + '+B' + (rM + 1) + '-B' + (rK + 1)); var rS = r;
      var masihDiPeminjam = kasbon.filter(function (b) { return b.status === 'berjalan'; }).reduce(function (a, b) { return a + Math.max(0, nom(b) - terpakaiKb(b.id)); }, 0);
      if (masihDiPeminjam) {
        r++; put(R, 0, r, 'Sisa kas bon masih di peminjam'); put(R, 1, r, masihDiPeminjam);
        r++; put(R, 0, r, 'Uang di tangan Bendahara'); put(R, 1, r, akhir - masihDiPeminjam, 'B' + (rS + 1) + '-B' + r);
      }
      fin(R, 1, r, [40, 20]);

      /* lembar Buku Kas: urut tanggal dengan saldo berjalan */
      var B = {};
      ['Tanggal', 'Jenis', 'Kategori', 'Rincian', 'Uraian', 'Masuk', 'Keluar', 'Saldo'].forEach(function (h, c) { put(B, c, 0, h); });
      put(B, 4, 1, 'Saldo awal'); put(B, 7, 1, awal);
      var sal = awal;
      list.forEach(function (x, i) {
        var rr = i + 2; sal += x.jenis === 'masuk' ? nom(x) : -nom(x);
        tanggal(B, 0, rr, x.t); put(B, 1, rr, x.jenis === 'masuk' ? 'Masuk' : 'Keluar'); put(B, 2, rr, katAum(x)); put(B, 3, rr, x.sub || (x.kasbon ? 'Kas bon' : '')); put(B, 4, rr, x.uraian || '');
        put(B, 5, rr, x.jenis === 'masuk' ? nom(x) : 0); put(B, 6, rr, x.jenis === 'keluar' ? nom(x) : 0);
        put(B, 7, rr, sal, 'H' + rr + '+F' + (rr + 1) + '-G' + (rr + 1));
      });
      fin(B, 7, list.length + 1, [12, 8, 16, 28, 46, 15, 15, 16]);

      var wb = U.book_new();
      U.book_append_sheet(wb, R, 'Ringkasan');
      if (m === 'all') {
        var P = {};
        ['Bulan', 'Pemasukan', 'Pengeluaran', 'Selisih', 'Saldo akhir'].forEach(function (h, c) { put(P, c, 0, h); });
        var s2 = awal;
        k.BULAN.forEach(function (b, i) {
          var rr = i + 1, ls = list.filter(function (x) { return new Date(Number(x.t)).getMonth() === i; }), mi = jumlah(ls, 'masuk'), ko = jumlah(ls, 'keluar');
          s2 += mi - ko;
          put(P, 0, rr, b);
          put(P, 1, rr, mi, 'SUMIF(Pemasukan!H:H,' + (i + 1) + ',Pemasukan!F:F)');
          put(P, 2, rr, ko, 'SUMIF(Pengeluaran!H:H,' + (i + 1) + ',Pengeluaran!F:F)');
          put(P, 3, rr, mi - ko, 'B' + (rr + 1) + '-C' + (rr + 1));
          put(P, 4, rr, s2, (i === 0 ? 'Ringkasan!B' + (rA + 1) : 'E' + rr) + '+D' + (rr + 1));
        });
        put(P, 0, 13, 'TOTAL'); put(P, 1, 13, jumlah(list, 'masuk'), 'SUM(B2:B13)'); put(P, 2, 13, jumlah(list, 'keluar'), 'SUM(C2:C13)'); put(P, 3, 13, jumlah(list, 'masuk') - jumlah(list, 'keluar'), 'SUM(D2:D13)');
        U.book_append_sheet(wb, fin(P, 4, 13, [14, 18, 18, 18, 18]), 'Per Bulan');
        ['Infak AUM', 'SWO AUM'].forEach(function (kat) {
          var W = {}, sw = list.filter(function (x) { return x.jenis === 'masuk' && katAum(x) === kat; });
          put(W, 0, 0, 'AUM'); BLN.forEach(function (b, i) { put(W, i + 1, 0, b); }); put(W, 13, 0, 'Total');
          AUM.forEach(function (a, n) {
            var rr = n + 1;
            put(W, 0, rr, a);
            BLN.forEach(function (_, i) {
              put(W, i + 1, rr, jml(sw.filter(function (x) { return x.sub === a && new Date(Number(x.t)).getMonth() === i; })),
                'SUMIFS(Pemasukan!F:F,Pemasukan!C:C,' + q(kat) + ',Pemasukan!D:D,' + q(a) + ',Pemasukan!H:H,' + (i + 1) + ')');
            });
            put(W, 13, rr, jml(sw.filter(function (x) { return x.sub === a; })), 'SUM(B' + (rr + 1) + ':M' + (rr + 1) + ')');
          });
          var tr = AUM.length + 1;
          put(W, 0, tr, 'TOTAL');
          for (var c = 1; c <= 13; c++) {
            var col = U.encode_col(c);
            put(W, c, tr, c < 13 ? jml(sw.filter(function (x) { return new Date(Number(x.t)).getMonth() === c - 1; })) : jml(sw), 'SUM(' + col + '2:' + col + tr + ')');
          }
          U.book_append_sheet(wb, fin(W, 13, tr, [34].concat(BLN.map(function () { return 11; }), [16])), kat);
        });
      }
      var ks = kasbon.filter(function (b) { return b.status !== 'ditolak' && b.status !== 'diajukan' && (inPer(b.t, y, m) || b.status === 'berjalan'); });
      if (ks.length) {
        var KB = {};
        ['Tanggal', 'Penerima', 'Keperluan', 'Uang muka', 'Terpakai (nota)', 'Sisa / (kurang)', 'Status'].forEach(function (h, c) { put(KB, c, 0, h); });
        ks.forEach(function (b, i) {
          var rr = i + 1, pk = terpakaiKb(b.id);
          tanggal(KB, 0, rr, b.t); put(KB, 1, rr, b.penerima || ''); put(KB, 2, rr, b.keperluan || ''); put(KB, 3, rr, nom(b)); put(KB, 4, rr, pk);
          put(KB, 5, rr, nom(b) - pk, 'D' + (rr + 1) + '-E' + (rr + 1)); put(KB, 6, rr, KB_ST[b.status] || b.status || '');
        });
        U.book_append_sheet(wb, fin(KB, 6, ks.length, [12, 26, 40, 16, 16, 16, 14]), 'Kas Bon');
      }
      U.book_append_sheet(wb, B, 'Buku Kas'); U.book_append_sheet(wb, wsM, 'Pemasukan'); U.book_append_sheet(wb, wsK, 'Pengeluaran');
      X.writeFile(wb, namaBerkas('Keuangan', 'xlsx'));
      k.toast('Excel ' + label + ' diunduh.');
    }).catch(function (e) { k.toast('Gagal membuat Excel: ' + ((e && e.message) || e)); });
  }


  /* PDF Buku Kas: kop, saldo awal, mutasi berurutan dengan saldo berjalan, saldo akhir, dan kolom tanda tangan Bendahara dan Ketua.
     Font bawaan PDF hanya memuat huruf Latin, jadi tanda minus dan simbol lain diganti yang setara. */
  function pdfTeks(v) { return String(v == null ? '' : v).replace(/−/g, '-').replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, ''); }
  function unduhBukuKas() {
    var k = K();
    return muatSkrip('pdf', 'jspdf', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'Pembuat PDF gagal dimuat. Periksa internet.').then(function (lib) {
      var list = periode().filter(ok), awal = awalPeriode(), label = perLabel(S.y, S.m);
      var doc = new lib.jsPDF({ unit: 'mm', format: 'a4' }), y = 0, BAWAH = 278, sal = awal, tm = 0, tk = 0;
      function angka(n) { return pdfTeks(Math.round(n) < 0 ? '-' + k.num(-n) : k.num(n)); }
      function kepala() {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9);
        doc.text('Tanggal', 15, y); doc.text('Uraian', 37, y);
        doc.text('Masuk (Rp)', 141, y, { align: 'right' }); doc.text('Keluar (Rp)', 167, y, { align: 'right' }); doc.text('Saldo (Rp)', 195, y, { align: 'right' });
        doc.setLineWidth(0.3); doc.line(15, y + 2, 195, y + 2);
        doc.setFont('helvetica', 'normal'); y += 7;
      }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
      doc.text('PIMPINAN CABANG MUHAMMADIYAH GOMBONG', 105, 16, { align: 'center' });
      doc.setFontSize(11); doc.text('BUKU KAS', 105, 23, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text('Periode ' + pdfTeks(label), 105, 29, { align: 'center' });
      doc.setLineWidth(0.6); doc.line(15, 33, 195, 33);
      y = 41; kepala();
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold'); doc.text('Saldo awal', 37, y); doc.text(angka(awal), 195, y, { align: 'right' }); doc.setFont('helvetica', 'normal'); y += 6;
      list.forEach(function (x) {
        var m = x.jenis === 'masuk', v = nom(x);
        sal += m ? v : -v; if (m) tm += v; else tk += v;
        var baris = doc.splitTextToSize(pdfTeks((x.kat || '') + (x.sub ? ' - ' + x.sub : '') + (x.uraian ? ': ' + x.uraian : '')), 76), h = baris.length * 4 + 2;
        if (y + h > BAWAH) { doc.addPage(); y = 20; kepala(); doc.setFontSize(9); }
        doc.text(pdfTeks(k.tgl(Number(x.t))), 15, y); doc.text(baris, 37, y);
        if (m) doc.text(angka(v), 141, y, { align: 'right' }); else doc.text(angka(v), 167, y, { align: 'right' });
        doc.text(angka(sal), 195, y, { align: 'right' });
        y += h;
      });
      if (!list.length) { doc.text('Tidak ada transaksi di periode ini.', 37, y); y += 6; }
      if (y + 56 > BAWAH) { doc.addPage(); y = 20; }
      doc.setLineWidth(0.3); doc.line(15, y, 195, y); y += 5;
      doc.setFont('helvetica', 'bold');
      doc.text('Jumlah', 37, y); doc.text(angka(tm), 141, y, { align: 'right' }); doc.text(angka(tk), 167, y, { align: 'right' }); y += 5;
      doc.text('Saldo akhir', 37, y); doc.text(angka(awal + tm - tk), 195, y, { align: 'right' }); y += 5;
      doc.setFont('helvetica', 'normal');
      var kb = S.rows.filter(function (r) { return r.tipe === 'kasbon' && r.status === 'berjalan'; }).reduce(function (a, b) { return a + Math.max(0, nom(b) - terpakaiKb(b.id)); }, 0);
      if (kb) { doc.text('Sisa kas bon yang masih dipegang peminjam: Rp ' + k.num(kb), 37, y); y += 5; }
      doc.setFontSize(8); doc.text('Transaksi yang dibatalkan tidak dimuat dan tidak dihitung.', 37, y); doc.setFontSize(10); y += 10;
      doc.text('Gombong, ' + pdfTeks(k.tglPanjang(Date.now())), 195, y, { align: 'right' }); y += 6;
      doc.text('Bendahara', 50, y, { align: 'center' }); doc.text('Ketua', 160, y, { align: 'center' }); y += 24;
      doc.text('(................................)', 50, y, { align: 'center' }); doc.text('(................................)', 160, y, { align: 'center' });
      var hal = doc.getNumberOfPages();
      for (var i = 1; i <= hal; i++) {
        doc.setPage(i); doc.setFontSize(8);
        doc.text('Buku Kas PCM Gombong - ' + pdfTeks(label), 15, 290); doc.text('Halaman ' + i + ' dari ' + hal, 195, 290, { align: 'right' });
      }
      doc.save(namaBerkas('Buku-Kas', 'pdf'));
      k.toast('PDF Buku Kas ' + label + ' diunduh.');
    }).catch(function (e) { k.toast('Gagal membuat PDF: ' + ((e && e.message) || e)); });
  }

  /* alamat sementara nota diminta per 100 berkas */
  function urlNota(paths) {
    var out = {}, bagian = [];
    for (var i = 0; i < paths.length; i += 100) bagian.push(paths.slice(i, i + 100));
    return bagian.reduce(function (p, b) {
      return p.then(function () { return PCM.data.signed('scan', b, hdr()).then(function (u) { Object.keys(u).forEach(function (x) { out[x] = u[x]; }); }); });
    }, Promise.resolve()).then(function () { return out; });
  }
  function dataUrl(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('kode ' + r.status);
      return r.blob();
    }).then(function (b) {
      return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(b); });
    });
  }
  function ukuran(u) { return new Promise(function (res, rej) { var g = new Image(); g.onload = function () { res(g); }; g.onerror = rej; g.src = u; }); }

  function unduhNota() {
    var k = K(), xs = periode().filter(function (r) { return ok(r) && notaItems(r).some(function (n) { return n.tipe !== 'application/pdf'; }); });
    if (!xs.length) { k.toast('Tidak ada foto nota di periode ini.'); return Promise.resolve(); }
    k.toast('Menyiapkan PDF nota…');
    var paths = [];
    xs.forEach(function (r) { notaItems(r).forEach(function (n) { if (n.tipe !== 'application/pdf') paths.push(n.path); }); });
    return Promise.all([
      muatSkrip('pdf', 'jspdf', 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'Pembuat PDF gagal dimuat. Periksa internet.'),
      urlNota(paths)
    ]).then(function (a) {
      var doc = new a[0].jsPDF({ unit: 'mm', format: 'a4' }), urls = a[1], first = true, n = 0;
      var rantai = Promise.resolve();
      xs.forEach(function (r) {
        var fotos = notaItems(r).filter(function (x) { return x.tipe !== 'application/pdf'; });
        fotos.forEach(function (nt, i) {
          rantai = rantai.then(function () {
            if (!urls[nt.path]) return null;
            return dataUrl(urls[nt.path]).then(function (u) {
              if (!/^data:image/.test(u || '')) return null;
              return ukuran(u).then(function (im) {
                if (!first) doc.addPage();
                first = false; n++;
                doc.setFontSize(11);
                doc.text(k.tgl(Number(r.t)) + '  ·  ' + (r.jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran') + '  ·  ' + (r.kat || '') + (r.sub ? ' – ' + r.sub : '') + (r.kasbon ? '  ·  kas bon' : ''), 10, 12);
                var ur = r.uraian || '';
                doc.text((ur.length > 80 ? ur.slice(0, 80) + '…' : ur) + '  ·  ' + rp(nom(r)) + (fotos.length > 1 ? '  (hal. ' + (i + 1) + ')' : ''), 10, 18);
                var skala = Math.min(190 / im.width, 262 / im.height);
                doc.addImage(u, /^data:image\/png/.test(u) ? 'PNG' : 'JPEG', 10 + (190 - im.width * skala) / 2, 24, im.width * skala, im.height * skala);
              });
            }, function () { return null; });
          });
        });
      });
      return rantai.then(function () {
        if (!n) throw new Error('Tidak ada foto nota yang bisa digabung.');
        doc.save(namaBerkas('Nota', 'pdf'));
        k.toast('PDF nota ' + perLabel(S.y, S.m) + ' diunduh (' + n + ' foto).');
      });
    }).catch(function (e) { k.toast('Gagal membuat PDF: ' + ((e && e.message) || e)); });
  }
  /* tombol laporan: dimatikan selama proses supaya tidak terkirim dua kali */
  function pasangLaporan() {
    [['bdXls', unduhExcel], ['bdBk', unduhBukuKas], ['bdPdf', unduhNota]].forEach(function (p) {
      var b = document.getElementById(p[0]);
      if (!b) return;
      b.addEventListener('click', function () {
        if (b.disabled) return;
        b.disabled = true;
        /* tombol dilepas sedikit setelah selesai: unduhan yang selesai seketika tidak boleh terulang oleh klik kedua pada klik ganda */
        function lepas() { setTimeout(function () { b.disabled = false; }, 800); }
        p[1]().then(lepas, lepas);
      });
    });
  }

  /* ---------- menu Kas Bon: kas bon dan permohonan dana dalam satu halaman ---------- */
  function vKasbon() {
    var esc = ctx.esc, all = kas();
    function pakai(id) { return all.filter(function (r) { return ok(r) && r.kasbon === id; }).reduce(function (a, r) { return a + nom(r); }, 0); }
    var kasbon = S.rows.filter(function (r) { return r.tipe === 'kasbon'; }).sort(function (a, b) { return Number(b.t) - Number(a.t); });
    var dana = S.rows.filter(function (r) { return r.tipe === 'dana'; }).sort(function (a, b) { return Number(b.t) - Number(a.t); });
    var nKb = kasbon.filter(function (x) { return x.status === 'diajukan'; }).length, nDana = dana.filter(function (x) { return x.status === 'menunggu'; }).length;
    var tab = S.kbTab === 'dana' ? 'dana' : 'kasbon';
    var tabs = [['kasbon', 'Kas bon' + (nKb ? ' (' + nKb + ')' : '')], ['dana', 'Permohonan dana' + (nDana ? ' (' + nDana + ')' : '')]];
    host.innerHTML =
      '<div class="card"><div class="card-h"><div class="keu-tabs" role="group" aria-label="Bagian Kas Bon">' +
        tabs.map(function (t) { return '<button class="chip ' + (tab === t[0] ? 'on' : '') + '" type="button" data-kt="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + esc(t[1]) + '</button>'; }).join('') +
      '</div></div>' + (tab === 'dana' ? tabDana(dana) : tabKasbon(kasbon, pakai)) + '</div>';
    [].forEach.call(host.querySelectorAll('.keu-tabs [data-kt]'), function (b) { b.addEventListener('click', function () { S.kbTab = b.getAttribute('data-kt'); render(cur); }); });
    wireKb();
  }

  /* ---------- arah tampilan ---------- */
  function render(id) {
    cur = id;
    /* Surat dan Aset digambar modul lain: render tertunda (muat ulang data, pantauan) tidak boleh menimpanya dengan dashboard */
    if (id === 'surat' || id === 'aset') return;
    if (!S.rows) return;
    perAwal();
    if (id === 'masuk') vKas('masuk');
    else if (id === 'keluar') vKas('keluar');
    else if (id === 'riwayat') vRiwayat();
    else if (id === 'kasbon') vKasbon();
    else vDashboard();
  }

  PCM.panels.bendahara = {
    /* menu bawah HP memuat 5 ikon; Aset dan Kas Bon hanya di menu garis tiga */
    nav: [
      { id: 'dashboard', t: 'Dashboard', s: 'Beranda', i: 'home', bar: true },
      { id: 'masuk', t: 'Pemasukan', s: 'Masuk', i: 'masuk', bar: true },
      { id: 'keluar', t: 'Pengeluaran', s: 'Keluar', i: 'keluar', bar: true },
      { id: 'riwayat', t: 'Nota dan Riwayat', s: 'Riwayat', i: 'receipt', bar: true },
      { id: 'aset', t: 'Aset', s: 'Aset', i: 'box' },
      { id: 'kasbon', t: 'Kas Bon', s: 'Kas bon', i: 'cash' },
      { id: 'surat', t: 'Buat Surat', s: 'Surat', i: 'doc', bar: true }
    ],
    keluar: function () { if (PANTAU.timer) clearInterval(PANTAU.timer); PANTAU.timer = null; PANTAU.pasang = false; },
    view: function (id, el, c) {
      host = el; ctx = c; cur = id;
      mulaiPantau();
      tandai();
      /* saringan cara bayar berlaku per halaman: pindah menu mengembalikannya ke "semua" */
      if (S.lastId !== id) { S.metode = 'semua'; S.via = 'semua'; S.kanal = 'semua'; S.cari = ''; S.lastId = id; }
      var mine = ++R;
      if (id === 'surat') { PCM.surat.view(el, c, { asal: 'Bendahara PCM' }); return; }
      /* Aset: hanya lihat dan unduh Excel. Datanya dikelola Sekretaris; database hanya mengizinkan Bendahara membaca (SELECT) */
      if (id === 'aset') {
        if (PCM.sek && PCM.sek.aset) PCM.sek.aset(el, c, { lihat: true });
        else el.innerHTML = '<div class="card restricted" role="alert"><h2>Menu Aset belum bisa dimuat</h2><p class="hint">Muat ulang halaman ini. Bila tetap gagal, hubungi Superadmin.</p></div>';
        return;
      }
      if (S.rows) { render(id); return; }
      el.innerHTML = '<div class="card"><div class="empty">Memuat data keuangan…</div></div>';
      muat().then(function () { if (mine === R) render(id); }, function (ex) {
        if (mine !== R) return;
        el.innerHTML = '<div class="card"><div class="empty">' + c.esc(ex.message || 'Data keuangan belum bisa dimuat.') + '<div style="margin-top:12px"><button class="btn" type="button" id="bdUlang">Coba lagi</button></div></div></div>';
        document.getElementById('bdUlang').addEventListener('click', function () { PCM.panels.bendahara.view(id, el, c); });
      });
    }
  };
})();
