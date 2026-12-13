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
    'kasbon:data->>kasbon,perihal:data->>perihal,dari:data->>dari,no:data->>no,nota:data->nota,metode:data->>metode,via:data->>via,kanal:data->>kanal,alasan:data->>alasan,catatan:data->>catatan,selesai:data->selesai';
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

  var S = { rows: null, tab: 'kas', setor: 'Infak AUM', y: new Date().getFullYear(), m: new Date().getMonth(), metode: 'semua', via: 'semua', kanal: 'semua' };
  var host = null, ctx = null, cur = 'dashboard', R = 0;

  function muat() {
    return PCM.data.list('keuangan', COLS, 3000, hdr()).then(function (rows) { S.rows = rows; }, function (e) {
      throw new Error('Data keuangan belum bisa dimuat: ' + (e.message || 'periksa koneksi internet.'));
    });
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
  function judulBar(judul, extra) {
    var ic = ctx.ic, esc = ctx.esc, y = S.y, m = S.m, BL = K().BULAN;
    var tahun = [y - 2, y - 1, y, y + 1];
    return '<div class="card-h lap-h"><h2>' + esc(judul) + ' · ' + esc(perLabel(y, m)) + '</h2>' +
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
  function rekCara(judul, o) {
    var esc = ctx.esc, ttl = o.tunai + o.transfer + o.lain, h = '<div><h3>' + esc(judul) + '</h3>' +
      (ttl ? '<div class="cb-vis">' + hb(segCara(o)) + legendaHb(segCara(o), ttl) + '</div>' : '') + '<dl>' +
      '<dt>Tunai (cash)</dt><dd>' + rp(o.tunai) + '</dd><dt>Transfer</dt><dd>' + rp(o.transfer) + '</dd>';
    ['Bank', 'E-Wallet'].forEach(function (g) {
      var G = o.via[g];
      if (!G.total) return;
      h += '<dt class="sub">' + g + '</dt><dd class="sub">' + rp(G.total) + '</dd>';
      Object.keys(G.k).sort(function (a, b) { return G.k[b] - G.k[a]; }).forEach(function (nm) {
        h += '<dt class="sub2">' + esc(nm) + '</dt><dd class="sub2">' + rp(G.k[nm]) + '</dd>';
      });
    });
    if (o.lain) h += '<dt>Cara bayar belum dicatat</dt><dd>' + rp(o.lain) + '</dd>';
    return h + '<dt class="tot">Total</dt><dd class="tot">' + rp(o.tunai + o.transfer + o.lain) + '</dd></dl></div>';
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

  /* ---------- diagram alur: pemasukan mengalir ke kas, lalu keluar sebagai pengeluaran ----------
     Lebar gambar mengikuti lebar kartu (satu satuan gambar = satu piksel layar), jadi huruf tetap 12 px di semua layar.
     Pita memakai gradasi warna tema; sorot satu pita dengan kursor atau fokus, keterangan lengkap di title tiap pita. */
  function diagram(list, wPaksa) {
    var esc = ctx.esc;
    var kiri = KAT_MASUK.map(function (k) { return { n: k, v: jumlah(list, 'masuk', k), c: 'g' }; }).filter(function (x) { return x.v > 0; });
    var kanan = KAT_KELUAR.map(function (k) { return { n: k, v: jumlah(list, 'keluar', k), c: 'r' }; }).filter(function (x) { return x.v > 0; });
    var tm = kiri.reduce(function (a, x) { return a + x.v; }, 0), tk = kanan.reduce(function (a, x) { return a + x.v; }, 0), sel = tm - tk;
    if (!tm && !tk) return '<div class="empty">Belum ada transaksi di periode ini.</div>';
    if (sel < 0) kiri.push({ n: 'Dari saldo lalu', v: -sel, c: 'n' });
    if (sel > 0) kanan.push({ n: 'Sisa kas', v: sel, c: 'n' });
    var W = wPaksa || Math.min(Math.max(300, (host && host.clientWidth ? host.clientWidth : 900) - 86), 860);
    var LW = W >= 700 ? 178 : W >= 520 ? 140 : 100, pers = LW >= 170, NW = 8, KW = 12;
    var xl = LW, xr = W - LW - NW, xc1 = (xl + NW + xr) / 2 - KW / 2, xc2 = xc1 + KW;
    var total = Math.max(tm, tk), Hc = W >= 520 ? 170 : 150, s = Hc / total, gap = 10, minH = 34, top = 58;
    function tata(items) {
      items.forEach(function (x) { x.t = Math.max(x.v * s, 3); x.slot = Math.max(x.t, minH); });
      return items.reduce(function (a, x) { return a + x.slot; }, 0) + gap * Math.max(0, items.length - 1);
    }
    var hl = tata(kiri), hr = tata(kanan), area = Math.max(hl, hr, Hc), H = top + area + 14;
    var cy0 = top + (area - Hc) / 2;
    function tempat(items, tot, cen) {
      var y = top + (area - tot) / 2, c = cen;
      items.forEach(function (x) { x.y = y + (x.slot - x.t) / 2; x.cy = y + x.slot / 2; x.ca = c; c += x.v * s; y += x.slot + gap; });
    }
    tempat(kiri, hl, cy0); tempat(kanan, hr, cy0);
    function f1(n) { return Math.round(n * 10) / 10; }
    function pita(x, kiriSisi) {
      var x1 = kiriSisi ? xl + NW : xc2, x2 = kiriSisi ? xc1 : xr, xm = (x1 + x2) / 2;
      var a1 = f1(x.y), a2 = f1(x.y + x.t), b1 = f1(x.ca), b2 = f1(x.ca + Math.max(x.v * s, 3));
      var cls = x.c === 'g' ? 'fg' : x.c === 'r' ? 'fr' : 'fn', tot = kiriSisi ? tm : tk;
      var d = kiriSisi
        ? 'M' + x1 + ',' + a1 + ' C' + xm + ',' + a1 + ' ' + xm + ',' + b1 + ' ' + x2 + ',' + b1 + ' L' + x2 + ',' + b2 + ' C' + xm + ',' + b2 + ' ' + xm + ',' + a2 + ' ' + x1 + ',' + a2 + ' Z'
        : 'M' + x1 + ',' + b1 + ' C' + xm + ',' + b1 + ' ' + xm + ',' + a1 + ' ' + x2 + ',' + a1 + ' L' + x2 + ',' + a2 + ' C' + xm + ',' + a2 + ' ' + xm + ',' + b2 + ' ' + x1 + ',' + b2 + ' Z';
      var ket = x.n + ': ' + rp(x.v) + (x.c === 'n' ? '' : ' (' + persenTxt(x.v, tot) + ' dari total ' + (kiriSisi ? 'pemasukan' : 'pengeluaran') + ')');
      return '<path class="rb ' + cls + '" d="' + d + '"><title>' + esc(ket) + '</title></path>';
    }
    function sub(x, tot) { return esc(rp(x.v)) + (pers && x.c !== 'n' ? ' · ' + esc(persenTxt(x.v, tot)) : ''); }
    var g = '';
    kiri.forEach(function (x) {
      g += pita(x, true) + '<rect class="nd ' + (x.c === 'g' ? 'fg' : 'fn') + '" x="' + xl + '" y="' + f1(x.y) + '" width="' + NW + '" height="' + f1(x.t) + '" rx="3"/>' +
        '<text class="tn" x="' + (xl - 10) + '" y="' + f1(x.cy - 3) + '" text-anchor="end">' + esc(x.n) + '</text>' +
        '<text class="tv ' + (x.c === 'g' ? 'tg' : '') + '" x="' + (xl - 10) + '" y="' + f1(x.cy + 12) + '" text-anchor="end">' + sub(x, tm) + '</text>';
    });
    kanan.forEach(function (x) {
      g += pita(x, false) + '<rect class="nd ' + (x.c === 'r' ? 'fr' : 'fn') + '" x="' + xr + '" y="' + f1(x.y) + '" width="' + NW + '" height="' + f1(x.t) + '" rx="3"/>' +
        '<text class="tn" x="' + (xr + NW + 10) + '" y="' + f1(x.cy - 3) + '">' + esc(x.n) + '</text>' +
        '<text class="tv ' + (x.c === 'r' ? 'tr' : '') + '" x="' + (xr + NW + 10) + '" y="' + f1(x.cy + 12) + '">' + sub(x, tk) + '</text>';
    });
    var cx = (xc1 + xc2) / 2;
    g += '<rect class="kas" x="' + f1(xc1) + '" y="' + f1(cy0) + '" width="' + KW + '" height="' + Hc + '" rx="6"/>' +
      '<text class="th" x="' + (xl - 10) + '" y="14" text-anchor="end">PEMASUKAN</text><text class="tv tg" x="' + (xl - 10) + '" y="32" text-anchor="end">' + esc(rp(tm)) + '</text>' +
      '<text class="th" x="' + f1(cx) + '" y="14" text-anchor="middle">KAS PCM</text><text class="tv ' + (sel >= 0 ? 'tg' : 'tr') + '" x="' + f1(cx) + '" y="32" text-anchor="middle">' + esc((sel >= 0 ? '+' : '−') + rp(Math.abs(sel))) + '</text>' +
      '<text class="th" x="' + (xr + NW + 10) + '" y="14">PENGELUARAN</text><text class="tv tr" x="' + (xr + NW + 10) + '" y="32">' + esc(rp(tk)) + '</text>';
    var defs = '<defs>' +
      '<linearGradient id="alIn" x1="0" x2="1" y1="0" y2="0"><stop offset="0" style="stop-color:var(--c1)"/><stop offset="1" style="stop-color:var(--c3)"/></linearGradient>' +
      '<linearGradient id="alOut" x1="0" x2="1" y1="0" y2="0"><stop offset="0" style="stop-color:var(--c2)"/><stop offset="1" style="stop-color:var(--c5)"/></linearGradient>' +
      '<linearGradient id="alKas" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--bar-a)"/><stop offset="1" style="stop-color:var(--bar-b)"/></linearGradient></defs>';
    return '<div class="alur-wrap"><svg class="alur" viewBox="0 0 ' + f1(W) + ' ' + Math.ceil(H) + '" style="max-width:' + f1(W) + 'px" role="img" aria-label="Diagram alur kas: pemasukan ' + esc(rp(tm)) + ', pengeluaran ' + esc(rp(tk)) + ', selisih ' + esc(rp(sel)) + '">' + defs + g + '</svg></div>' +
      '<div class="alur-key"><span><i class="fg"></i>Pemasukan</span><span><i class="fr"></i>Pengeluaran</span><span><i class="fn"></i>Selisih atau saldo</span></div>';
  }

  /* ---------- jembatan saldo: saldo awal, ditambah pemasukan, dikurangi pengeluaran, menjadi saldo akhir ---------- */
  function jembatan(awal, tm, tk, wPaksa) {
    var esc = ctx.esc, ks = K();
    if (!tm && !tk) return '';
    var akhir = awal + tm - tk, W = wPaksa || Math.min(Math.max(300, (host && host.clientWidth ? host.clientWidth : 900) - 86), 860), H = 176, L = 6, Rt = 6, T = 26, B = 26, n = 4;
    var nilai = [awal, awal + tm, akhir, 0], mx = Math.max.apply(null, nilai.concat([1])), mn = Math.min.apply(null, nilai.concat([0]));
    var top = mx, bot = mn;
    var Y = function (v) { return T + (H - T - B) * (1 - (v - bot) / (top - bot || 1)); };
    var bw = (W - L - Rt) / n, kw = Math.min(64, bw * 0.5), base = Y(0);
    function f1(x) { return Math.round(x * 10) / 10; }
    function kol(i, v0, v1, cls, nama, tampil, naik) {
      var y0 = Y(v0), y1 = Y(v1), yt = Math.min(y0, y1), h = Math.max(Math.abs(y1 - y0), v0 === v1 ? 0 : 2), x = L + i * bw + (bw - kw) / 2;
      var r = Math.min(5, kw / 2, h / 2);
      var ket = nama + ': ' + (naik === 0 ? '' : naik > 0 ? '+' : '−') + rp(Math.abs(tampil));
      var ly = naik < 0 ? yt + h + 14 : yt - 6;
      return '<rect class="jb ' + cls + '" x="' + f1(x) + '" y="' + f1(yt) + '" width="' + f1(kw) + '" height="' + f1(h) + '" rx="' + f1(r) + '"><title>' + esc(ket) + '</title></rect>' +
        '<text class="jv" x="' + f1(x + kw / 2) + '" y="' + f1(ly) + '" text-anchor="middle">' + esc((naik === 0 ? '' : naik > 0 ? '+' : '−') + 'Rp ' + ks.singkat(Math.abs(tampil))) + '</text>' +
        '<text class="jl" x="' + f1(x + kw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(nama) + '</text>';
    }
    var g = '<line class="jz" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + f1(base) + '" y2="' + f1(base) + '"/>';
    function hub(i, v) { var x1 = L + i * bw + (bw + kw) / 2, x2 = L + (i + 1) * bw + (bw - kw) / 2; return '<line class="jc" x1="' + f1(x1) + '" x2="' + f1(x2) + '" y1="' + f1(Y(v)) + '" y2="' + f1(Y(v)) + '"/>'; }
    g += hub(0, awal) + hub(1, awal + tm) + hub(2, akhir);
    g += kol(0, 0, awal, 'ja', 'Saldo awal', awal, 0) + kol(1, awal, awal + tm, 'jm', 'Pemasukan', tm, 1) + kol(2, awal + tm, akhir, 'jk', 'Pengeluaran', tk, -1) + kol(3, 0, akhir, 'ja', 'Saldo akhir', akhir, 0);
    return '<svg class="jemb" viewBox="0 0 ' + f1(W) + ' ' + H + '" style="max-width:' + f1(W) + 'px" role="img" aria-label="Perjalanan saldo: saldo awal ' + esc(rp(awal)) + ', pemasukan ' + esc(rp(tm)) + ', pengeluaran ' + esc(rp(tk)) + ', saldo akhir ' + esc(rp(akhir)) + '"><defs><linearGradient id="jbA" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--bar-a)"/><stop offset="1" style="stop-color:var(--bar-b)"/></linearGradient></defs>' + g + '</svg>';
  }

  /* lebar gambar diukur dari kartu yang sudah tampil; bila beda dari perkiraan awal, gambar dibuat ulang supaya satu satuan gambar tepat satu piksel */
  function ukurUlang(list, awal, tm, tk) {
    var a = host.querySelector('.alur-wrap'), j = host.querySelector('.jb-box');
    function lebar(el) { var cs = getComputedStyle(el), isi = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0); return Math.min(860, Math.max(300, Math.floor(isi))); }
    if (a) { var sa = a.querySelector('svg'), wa = lebar(a); if (sa && Math.abs(sa.viewBox.baseVal.width - wa) > 2) a.parentNode.innerHTML = diagram(list, wa); }
    if (j) { var sj = j.querySelector('svg'), wj = lebar(j); if (sj && Math.abs(sj.viewBox.baseVal.width - wj) > 2) sj.outerHTML = jembatan(awal, tm, tk, wj); }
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
      tag: 'Bendahara', eyebrow: 'Saldo kas PCM', big: rp(jumlah(all, 'masuk') - jumlah(all, 'keluar')), kecil: true,
      sub: [['var(--lime)', 'Masuk ' + rp(jumlah(bulanIni, 'masuk')) + ' bulan ini'], ['rgba(232,245,238,.6)', 'Keluar ' + rp(jumlah(bulanIni, 'keluar')) + ' bulan ini']],
      aksi: '<a class="btn lime" href="#masuk">' + ctx.ic('plus') + 'Catat Pemasukan</a><a class="btn glass" href="#keluar">' + ctx.ic('plus') + 'Catat Pengeluaran</a>',
      grafik: { judul: 'Arus kas', sub: 'per bulan', legend: [['var(--lime)', 'Pemasukan'], ['rgba(232,245,238,.6)', 'Pengeluaran']], labels: gm.labels, a: gm.v, b: gk.v, min: 100000, fmt: hk.singkat, full: rp, kiri: 46 },
      stat: [
        [rp(kbOut), 'Kas bon belum kembali', '#riwayat', kbOut > 0, 'wallet'],
        [danaTunggu, 'Permohonan dana menunggu', '#riwayat', danaTunggu > 0, 'doc'],
        [rp(jumlah(bulanIni, 'masuk', 'Infak AUM') + jumlah(bulanIni, 'masuk', 'SWO AUM')), 'Setoran AUM bulan ini', '#masuk', false, 'down']
      ]
    });

    host.innerHTML = heroHtml +
      '<div class="card">' + judulBar('Ringkasan keuangan') + '<div class="card-b stack">' +
        '<div class="keu-kpi">' +
          '<div><span>Saldo awal</span><b>' + rp(awal) + '</b></div>' +
          '<div class="km"><span>Pemasukan</span><b>' + rp(tm) + '</b></div>' +
          '<div class="kk"><span>Pengeluaran</span><b>' + rp(tk) + '</b></div>' +
          '<div class="' + (sel >= 0 ? 'km' : 'kk') + '"><span>Selisih</span><b>' + (sel >= 0 ? '+' : '−') + rp(Math.abs(sel)) + '</b></div>' +
          '<div><span>Saldo akhir</span><b>' + rp(awal + sel) + '</b></div>' +
        '</div>' +
          (tm || tk ? '<div class="jb-box"><div class="jb-h"><b>Perjalanan saldo</b><span class="hint">Saldo awal ditambah pemasukan, dikurangi pengeluaran</span></div>' + jembatan(awal, tm, tk) + '</div>' : '') +
        (kbOut ? '<p class="hint" style="margin:0">Kas bon yang masih dipegang peminjam: <b>' + rp(kbOut) + '</b>. Uang di tangan Bendahara = saldo akhir − kas bon = <b>' + rp(awal + sel - kbOut) + '</b>.</p>' : '') +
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
            return '<div class="task"><div class="tx"><b>' + esc(n) + '</b><small>Infak ' + rp(a.infak) + ' · SWO ' + rp(a.swo) + '</small>' +
              '<div style="margin-top:6px">' + hb([{ n: 'Infak AUM', v: a.infak, c: 'var(--c1)' }, { n: 'SWO AUM', v: a.swo, c: 'var(--c3)' }], Math.max(3, Math.round(tt / maks * 100))) + '</div></div>' +
              '<span class="mono"><b>' + rp(tt) + '</b></span></div>';
          }).join('') + '<div class="task"><div class="tx"><b>Total dari AUM</b></div><span class="mono"><b>' + rp(totAum) + '</b></span></div>'
          : '<div class="empty">Belum ada setoran AUM di periode ini.</div>') +
        (belum.length && names.length ? '<div class="card-b"><p class="hint" style="margin:0"><b>AUM yang belum menyetor di periode ini (' + belum.length + '):</b> ' + esc(belum.join(', ')) + '.</p></div>' : '') +
      '</div>' +
      '<div class="card"><div class="card-h"><h2>Cara bayar · ' + esc(perLabel(S.y, S.m)) + '</h2><span class="hint">Tunai atau transfer (bank dan e-wallet)</span></div><div class="card-b">' +
        '<div class="keu-rek">' + rekCara('Pemasukan', cara(list, 'masuk')) + rekCara('Pengeluaran', cara(list, 'keluar')) + '</div></div></div>';
    ukurUlang(list, awal, tm, tk);
    pasangBar();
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
        '<div class="card-b stack">' +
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
          '<div class="keu-rek">' +
            '<div><h3>Per kategori</h3><dl>' + kats.map(function (k) { return '<dt>' + esc(k) + '</dt><dd>' + rp(jumlah(list, j, k)) + '</dd>'; }).join('') + '<dt class="tot">Total</dt><dd class="tot">' + rp(tot) + '</dd></dl></div>' +
            rekCara('Per cara bayar (periode ini)', cara(per, j)) +
          '</div>' +
        '</div></div>' +
      '<div class="card"><div class="card-h"><h2>Daftar ' + judul.toLowerCase() + '</h2><span class="hint">' + list.length + ' transaksi</span></div>' +
        (list.length ? '<div class="tbl-wrap"><table class="tbl lst"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Uraian</th><th>Cara bayar</th><th class="num">Nominal</th><th>Nota</th><th></th></tr></thead><tbody>' +
          list.slice().sort(function (a, b) { return Number(b.t) - Number(a.t); }).map(function (r) {
            var n = notaItems(r), al = r.batal && r.batal.alasan ? r.batal.alasan : '';
            return '<tr class="' + (r.batal ? 'batal' : '') + '"><td>' + esc(K().tgl(Number(r.t))) + '</td><td>' + esc(r.kat || '-') + (r.sub ? '<div class="hint">' + esc(r.sub) + '</div>' : '') + '</td>' +
              '<td>' + esc(r.uraian || '') + (r.batal ? '<div class="hint">Dibatalkan' + (al ? ': ' + esc(al) : '') + '</div>' : '') + '</td><td>' + caraTxt(r) + '</td>' +
              '<td class="num">' + rp(nom(r)) + '</td><td>' + (n.length ? '<button class="btn xs" type="button" data-nota="' + esc(r.id) + '">' + ic('doc', 'i-s') + n.length + '</button>' : '<span class="hint">–</span>') + '</td>' +
              '<td>' + (r.batal ? '' : '<button class="btn xs ghost" type="button" data-batal="' + esc(r.id) + '">Batalkan</button>') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<div class="empty">Tidak ada ' + judul.toLowerCase() + ' yang cocok di periode ini.</div>') +
      '</div>';
    pasangBar();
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
    wireRow();
  }

  function wireRow() {
    [].forEach.call(host.querySelectorAll('[data-nota]'), function (b) {
      b.addEventListener('click', function () {
        var r = S.rows.filter(function (x) { return x.id === b.getAttribute('data-nota'); })[0];
        if (r) K().galeri('Nota · ' + (r.uraian || ''), notaItems(r), 'scan');
      });
    });
    [].forEach.call(host.querySelectorAll('[data-batal]'), function (b) {
      b.addEventListener('click', function () {
        var r = S.rows.filter(function (x) { return x.id === b.getAttribute('data-batal'); })[0];
        if (r) formBatal(r);
      });
    });
  }

  /* ---------- form catat transaksi ---------- */
  /* pre (opsional): pencairan permohonan dana, { ref: id dana, kat, uraian, nominal }; dicatat lewat dana_cair supaya dana ikut berstatus dicairkan */
  function kirimKas(pre, p) {
    return pre ? PCM.data.rpc('dana_cair', { p_dana: pre.ref, p: p }, hdr()) : PCM.data.rpc('catat_kas', { p: p }, hdr());
  }
  function formKas(j, pre) {
    var k = K(), F = k.F, M = PCM.master, esc = ctx.esc, masuk = j === 'masuk';
    var kats = Object.keys(M.KEU[j]);
    var kat = pre && pre.kat ? pre.kat : kats[0], metode = 'tunai', via = 'Bank';
    var id = 'u' + k.hex16();
    var m = k.form(pre ? 'Cairkan permohonan dana' : 'Catat ' + (masuk ? 'pemasukan' : 'pengeluaran'),
      '<div class="fgrid">' +
        F('Tanggal transaksi', k.inp('kuTgl', k.iso(), 'type="date"'), { f: 'kuTgl', req: true }) +
        F('Kategori', k.sel('kuKat', kats, kat), { f: 'kuKat', req: true }) +
        '<div class="field full" id="kuSubBox"></div>' +
        F('Nominal (Rp)', k.inp('kuNom', pre && pre.nominal ? Number(pre.nominal).toLocaleString('id-ID') : '', 'inputmode="numeric" autocomplete="off" placeholder="0"'), { f: 'kuNom', req: true }) +
        F('Uraian', k.inp('kuUr', pre ? pre.uraian : '', 'maxlength="500" placeholder="' + (masuk ? 'mis. Infak bulan Desember' : 'mis. Listrik kantor') + '"'), { f: 'kuUr', req: true }) +
        '<div class="field full"><label>Cara bayar <em>*</em></label><div class="chips" id="kuMet" role="group" aria-label="Cara bayar">' +
          '<button class="chip on" type="button" data-m="tunai" aria-pressed="true">' + ctx.ic('cash', 'i-s') + 'Tunai (cash)</button>' +
          '<button class="chip" type="button" data-m="transfer" aria-pressed="false">' + ctx.ic('bank', 'i-s') + 'Transfer</button></div></div>' +
        '<div class="field full" id="kuTfBox" hidden><label>Transfer lewat <em>*</em></label><div class="chips" id="kuVia" role="group" aria-label="Bank atau e-wallet">' +
          '<button class="chip on" type="button" data-v="Bank" aria-pressed="true">' + ctx.ic('bank', 'i-s') + 'Bank</button>' +
          '<button class="chip" type="button" data-v="E-Wallet" aria-pressed="false">' + ctx.ic('phone', 'i-s') + 'E-Wallet</button></div>' +
          '<input class="in" id="kuKanal" maxlength="60" list="kuKanalList" autocomplete="off" placeholder="Nama bank, mis. BSI" style="margin-top:8px"><datalist id="kuKanalList"></datalist></div>' +
        F('Foto nota (opsional, maks 8)', '<input class="in" id="kuNota" type="file" accept="image/*" capture="environment" multiple>', { f: 'kuNota', full: true, hint: 'Foto dikecilkan otomatis. Transaksi yang sudah tercatat tidak bisa diubah, hanya dibatalkan.' }) +
      '</div>', pre ? 'Cairkan' : 'Catat',
      function (mm) {
        var tgl = k.v(mm.root, 'kuTgl'), nomi = k.n(mm.root, 'kuNom'), ur = k.v(mm.root, 'kuUr'), kn = k.v(mm.root, 'kuKanal');
        var sub = mm.$('#kuSub') ? mm.$('#kuSub').value.trim() : '';
        if (!tgl) throw new Error('Isi tanggal transaksi.');
        if (!nomi) throw new Error('Isi nominal.');
        if (!ur) throw new Error('Isi uraian transaksi.');
        if (metode === 'transfer' && !kn) throw new Error('Isi nama ' + (via === 'Bank' ? 'bank' : 'e-wallet') + '.');
        var t = k.fromIso(tgl), files = mm.$('#kuNota').files;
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
            return muat();
          }, function (e) {
            if (nota.length) PCM.data.removeFile('scan', nota.map(function (x) { return x.slice(3); }));
            throw e;
          });
        }).then(function () {
          var d = new Date(t); S.y = d.getFullYear(); if (S.m !== 'all') S.m = d.getMonth();
          k.toast(pre ? 'Dana ' + rp(nomi) + ' dicairkan dan tercatat sebagai pengeluaran.' : (masuk ? 'Pemasukan ' : 'Pengeluaran ') + rp(nomi) + ' tercatat.');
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

  /* ---------- riwayat: buku kas, nota, kas bon, permohonan dana ---------- */
  function vRiwayat() {
    var esc = ctx.esc, list = periode(), awal = awalPeriode(), all = kas();
    function pakai(id) { return all.filter(function (r) { return ok(r) && r.kasbon === id; }).reduce(function (a, r) { return a + nom(r); }, 0); }
    var kasbon = S.rows.filter(function (r) { return r.tipe === 'kasbon'; }).sort(function (a, b) { return Number(b.t) - Number(a.t); });
    var dana = S.rows.filter(function (r) { return r.tipe === 'dana'; }).sort(function (a, b) { return Number(b.t) - Number(a.t); });
    var nKb = kasbon.filter(function (x) { return x.status === 'diajukan'; }).length, nDana = dana.filter(function (x) { return x.status === 'menunggu'; }).length;
    var nNota = list.filter(function (r) { return notaItems(r).length; }).length;
    var tabs = [['kas', 'Buku kas'], ['setor', 'Setoran AUM'], ['nota', 'Nota' + (nNota ? ' (' + nNota + ')' : '')], ['kasbon', 'Kas bon' + (nKb ? ' (' + nKb + ')' : '')], ['dana', 'Permohonan dana' + (nDana ? ' (' + nDana + ')' : '')]];
    var body = S.tab === 'setor' ? tabSetor(all) : S.tab === 'kasbon' ? tabKasbon(kasbon, pakai) : S.tab === 'dana' ? tabDana(dana) : S.tab === 'nota' ? '<div class="card-b" id="bdNotaBox"></div>' : tabKas(list, awal);
    host.innerHTML =
      '<div class="card">' + judulBar('Riwayat', '<button class="btn sm" type="button" id="bdXls" title="Unduh laporan keuangan periode ini sebagai Excel">' + ctx.ic('grid', 'i-s') + 'Excel</button>' +
        '<button class="btn sm" type="button" id="bdPdf" title="Gabungkan foto nota periode ini menjadi satu PDF">' + ctx.ic('doc', 'i-s') + 'PDF nota</button>') + '</div>' +
      '<div class="card"><div class="card-h"><div class="keu-tabs">' +
        tabs.map(function (t) { return '<button class="chip ' + (S.tab === t[0] ? 'on' : '') + '" type="button" data-t="' + t[0] + '">' + esc(t[1]) + '</button>'; }).join('') +
      '</div></div>' + body + '</div>';
    pasangBar();
    pasangLaporan();
    [].forEach.call(host.querySelectorAll('.keu-tabs [data-t]'), function (b) { b.addEventListener('click', function () { S.tab = b.getAttribute('data-t'); render(cur); }); });
    [].forEach.call(host.querySelectorAll('[data-sj]'), function (b) { b.addEventListener('click', function () { S.setor = b.getAttribute('data-sj'); render(cur); }); });
    if (S.tab === 'nota') gridNota(list);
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

  function tabKas(list, awal) {
    var esc = ctx.esc, ic = ctx.ic, sal = awal;
    var trs = list.map(function (x) {
      if (ok(x)) sal += x.jenis === 'masuk' ? nom(x) : -nom(x);
      var alasan = x.batal && x.batal.alasan ? x.batal.alasan : '', n = notaItems(x);
      return '<tr class="' + (x.batal ? 'batal' : '') + '"><td>' + esc(K().tgl(Number(x.t))) + '</td>' +
        '<td>' + esc(x.kat || '-') + (x.sub ? '<div class="hint">' + esc(x.sub) + '</div>' : '') + '</td>' +
        '<td>' + esc(x.uraian || '') + (x.metode ? '<div class="hint">' + caraTxt(x) + '</div>' : '') + (x.batal ? '<div class="hint">Dibatalkan' + (alasan ? ': ' + esc(alasan) : '') + '</div>' : '') + '</td>' +
        '<td class="num">' + (x.jenis === 'masuk' ? rp(nom(x)) : '') + '</td>' +
        '<td class="num">' + (x.jenis === 'keluar' ? rp(nom(x)) : '') + '</td>' +
        '<td class="num">' + (x.batal ? '' : rp(sal)) + '</td>' +
        '<td>' + (n.length ? '<button class="btn xs" type="button" data-nota="' + esc(x.id) + '">' + ic('doc', 'i-s') + n.length + '</button>' : '') + (x.batal ? '' : ' <button class="btn xs ghost" type="button" data-batal="' + esc(x.id) + '">Batalkan</button>') + '</td></tr>';
    }).join('');
    return '<div class="tbl-wrap"><table class="tbl lst"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Uraian</th><th class="num">Masuk</th><th class="num">Keluar</th><th class="num">Saldo</th><th></th></tr></thead><tbody>' +
      '<tr><td></td><td></td><td><b>Saldo awal</b></td><td></td><td></td><td class="num"><b>' + rp(awal) + '</b></td><td></td></tr>' +
      (trs || '<tr><td colspan="7" class="empty">Belum ada transaksi di periode ini.</td></tr>') + '</tbody></table></div>';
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
        return '<tr><td>' + esc(k.penerima || '-') + '</td><td>' + esc(k.keperluan || '-') + '</td><td>' + esc(K().tgl(Number(k.t))) + '</td>' +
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
    return janji.then(muat).then(function () { K().toast(pesan); render(cur); }, function (e) { K().toast((e && e.message) || 'Gagal. Coba lagi.'); });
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
          S.tab = 'kasbon'; k.toast('Kas bon dicatat.'); render(cur);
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
    [['bdXls', unduhExcel], ['bdPdf', unduhNota]].forEach(function (p) {
      var b = document.getElementById(p[0]);
      if (!b) return;
      b.addEventListener('click', function () {
        if (b.disabled) return;
        b.disabled = true;
        p[1]().then(function () { b.disabled = false; }, function () { b.disabled = false; });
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
      '<div class="card"><div class="card-h"><div class="keu-tabs">' +
        tabs.map(function (t) { return '<button class="chip ' + (tab === t[0] ? 'on' : '') + '" type="button" data-kt="' + t[0] + '">' + esc(t[1]) + '</button>'; }).join('') +
      '</div></div>' + (tab === 'dana' ? tabDana(dana) : tabKasbon(kasbon, pakai)) + '</div>';
    [].forEach.call(host.querySelectorAll('.keu-tabs [data-kt]'), function (b) { b.addEventListener('click', function () { S.kbTab = b.getAttribute('data-kt'); render(cur); }); });
    wireKb();
  }

  /* ---------- arah tampilan ---------- */
  function render(id) {
    cur = id;
    if (!S.rows) return;
    perAwal();
    if (id === 'masuk') vKas('masuk');
    else if (id === 'keluar') vKas('keluar');
    else if (id === 'riwayat') vRiwayat();
    else if (id === 'kasbon') vKasbon();
    else vDashboard();
  }

  PCM.panels.bendahara = {
    /* menu bawah HP memuat 5 ikon; Kas Bon hanya di menu garis tiga */
    nav: [
      { id: 'dashboard', t: 'Dashboard', s: 'Beranda', i: 'home', bar: true },
      { id: 'masuk', t: 'Pemasukan', s: 'Masuk', i: 'down', bar: true },
      { id: 'keluar', t: 'Pengeluaran', s: 'Keluar', i: 'up', bar: true },
      { id: 'riwayat', t: 'Nota dan Riwayat', s: 'Riwayat', i: 'receipt', bar: true },
      { id: 'kasbon', t: 'Kas Bon', s: 'Kas bon', i: 'cash' },
      { id: 'surat', t: 'Buat Surat', s: 'Surat', i: 'doc', bar: true }
    ],
    view: function (id, el, c) {
      host = el; ctx = c; cur = id;
      /* saringan cara bayar berlaku per halaman: pindah menu mengembalikannya ke "semua" */
      if (S.lastId !== id) { S.metode = 'semua'; S.via = 'semua'; S.kanal = 'semua'; S.lastId = id; }
      var mine = ++R;
      if (id === 'surat') { PCM.surat.view(el, c, { asal: 'Bendahara PCM' }); return; }
      if (S.rows) { render(id); return; }
      el.innerHTML = '<div class="card"><div class="empty">Memuat data keuangan…</div></div>';
      muat().then(function () { if (mine === R) render(id); }, function (ex) {
        if (mine === R) el.innerHTML = '<div class="card"><div class="empty">' + c.esc(ex.message || 'Data keuangan belum bisa dimuat.') + '</div></div>';
      });
    }
  };
})();
