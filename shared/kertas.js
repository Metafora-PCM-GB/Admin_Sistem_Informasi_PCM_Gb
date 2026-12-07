/* Kertas surat ber-kop untuk panel Sekretaris: kop, basmalah, isi, TTD, stempel, footer. Fungsi letter() di bawah disalin apa adanya dari
   aplikasi Admin (admin/index.html), hanya nama penerbit Majelis diambil dari isian "penerbit" surat (Admin menghitungnya dari nomor unsur).
   Tes membandingkan hasilnya dengan fungsi Admin supaya keduanya tidak menyimpang. Gambar kop dan TTD dipakai dari folder induk (../kop-*.webp).
   Cetak: salinan kertas yang terbuka ditaruh di #printHost lalu CSS cetak menyembunyikan sisanya (aturan ada di shared/app.css). */
(function () {
  'use strict';
  var PCM = window.PCM;
  const esc = PCM.ui.esc, BULAN = PCM.kit.BULAN, TPL = PCM.master.TPL, hijriStr = PCM.kit.hijri;

const PEJABAT=PCM.master.PEJABAT,TTD=PCM.master.TTD;
const tglM=t=>{const d=new Date(t);return String(d.getDate()).padStart(2,'0')+' '+BULAN[d.getMonth()]+' '+d.getFullYear()+' M';};
/* teks surat: salam dicetak miring seperti surat PCM */
/* baris "label : isi" (Hari, Waktu, Tempat / Nama, NBM, Jabatan) disusun sebagai tabel supaya titik dua sejajar dan isi yang panjang turun rapi; kata-katanya tidak berubah */
const KVL=/^\s*(▪|•|\d+\.)?\s*([^:\n]{1,28}?)\s*:\s+(\S.*)$/;
const isiHtml=t=>{
 const out=[];let rows=[],txt=[];
 const fl=()=>{if(txt.length){out.push(txt.join('\n'));txt=[];}},fr=()=>{if(rows.length){out.push('<table class="kvl">'+rows.join('')+'</table>');rows=[];}};
 esc(t).split('\n').forEach(l=>{
  const m=KVL.exec(l);
  if(m&&m[2].trim().split(/\s+/).length<=4){fl();rows.push('<tr><td class="kp">'+(m[1]||'')+'</td><td class="kk">'+m[2]+'</td><td class="kc">:</td><td class="kv2">'+m[3]+'</td></tr>');}
  else{fr();txt.push(/^\s*(Assalamu|Wassalamu|Billahi|Nasrun|Nashrun)/i.test(l)?'<i>'+l+'</i>':l);}
 });
 fl();fr();return out.join('');
};
function letter(o){
 const tp=TPL[o.tpl]||TPL['Bebas'],judul=tp.judul||'',isi=o.isi||'',majelis=+o.unsur>0;
 const salamTutup='\nBillahi fii sabilillhaq fastabiqul khairat.\nNasrun minallah wa fathun qarieb.\nWassalamu’alaikum Wr. Wb.';
 const pembuka=judul||/assalamu/i.test(isi)?'':'Assalamu’alaikum Wr. Wb.\n\nBa’da salam teriring doa semoga Allah SWT senantiasa memberikan kemudahan bagi kita semua dalam menjalankan aktifitas setiap hari.\n\n';
 const penutup=judul||/wassalamu/i.test(isi)?'':(/demikian/i.test(isi)?salamTutup:'\n\nDemikian hal ini kami sampaikan. Atas perhatian dan kerjasamanya kami haturkan terima kasih.'+salamTutup);
 const hij=o.hijri||hijriStr(o.ts),noTx=o.no?esc(o.no):'<i style="color:#8a8a80">terbit setelah disetujui</i>';
 const kp=String(o.kepada||'').split(/\n+/).map(v=>v.trim()).filter(Boolean);
 const kpd=kp.length>1?'<ol class="kpd">'+kp.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ol>':'<b>'+esc(kp[0]||'…')+'</b><br>';
 /* TTD & stempel dari Surat_kosong.docx: Ketua dan Sekretaris punya gambar TTD. Pejabat lain dan Majelis belum punya gambar, jadi tetap kolom kosong bernama.
    Yang tercetak mengikuti pilihan Ditandatangani (o.ttd): satu atau dua penandatangan; nilai tak dikenal dianggap Ketua & Sekretaris. */
 const tdt=(p,c)=>'<div class="ttd-t'+(c?' '+c:'')+'">'+p[0]+'<div class="sp"></div><b>'+esc(p[1])+'</b>'+(p[2]?'<br>NBM. '+p[2]:'')+'</div>';
 const orang=k=>k==='ketua'||k==='sek'?'<img src="../kop-ttd-'+(k==='ketua'?'ketua':'sekretaris')+'.webp" alt="Tanda tangan '+PEJABAT[k][0]+', '+esc(PEJABAT[k][1])+'">':tdt([PEJABAT[k][0],PEJABAT[k][1]||'(………………………)',PEJABAT[k][1]?PEJABAT[k][2]:''],'wk');
 const pilih=(TTD.find(t=>t[0]===o.ttd)||TTD[0])[2];
 const ttd=majelis?'<div class="ttd">'+tdt(['Ketua','(………………………)',''])+tdt(['Sekretaris','(………………………)',''])+'</div>'
 :'<div class="ttd'+(pilih.length<2?' one':'')+'">'+pilih.map(orang).join('')+'<img class="stp" src="../kop-stempel.webp" alt="Stempel Pimpinan Cabang Muhammadiyah Gombong"></div>';
 const kop='<div class="kop"><img class="kop-logo" src="../kop-logo.webp" alt="Logo Muhammadiyah"><div class="kop-t">'+(majelis?'<div class="kop-mj">'+esc((o.penerbit||'Pimpinan Cabang Muhammadiyah Gombong').toUpperCase())+'</div>':'')+'<div class="kop-1">PIMPINAN CABANG<br>MUHAMMADIYAH<br>GOMBONG</div></div><div class="kop-en"><div class="kop-ar" lang="ar" dir="rtl">الرئاسة الفرعية للجمعية المحمدية</div>THE BRANCH BOARD<br>OF MUHAMMADIYAH GOMBONG</div></div><img class="kop-bsm" src="../kop-basmalah.webp" alt="Bismillahirrahmanirrahim">';
 const foot='<div class="lft"><div class="lfoot"><div><b>Alamat</b>Jl. Mawar No. 04 Dk. Keputihan RT 01 RW 01<br>Gombong, Kebumen, Jawa Tengah, 54411</div><div><b>Call Center</b>0287 4760 413<br>+62 822 4235 2088</div><div><b>Email</b>sekrepcmgb@gmail.com</div></div><div class="lbar"><img src="../kop-footer.webp" alt=""><span>www.pcmgombong.or.id</span></div></div>';
 const head=judul?'<div class="ljudul"><u>'+esc(judul)+'</u><div>'+(o.tpl==='Surat Tugas'?'No. ':'Nomor : ')+noTx+'</div></div>':
  '<div class="lhead"><table class="lmeta"><tr><td>Nomor</td><td>:</td><td>'+noTx+'</td></tr>'+(o.mendesak?'<tr><td>Sifat</td><td>:</td><td><b>Segera</b></td></tr>':'')+'<tr><td>Lamp</td><td>:</td><td>'+(o.lamp?o.lamp+' berkas':'-')+'</td></tr><tr><td>Hal</td><td>:</td><td><b>'+esc(o.perihal)+'</b></td></tr></table>'+
  '<div class="ltgl">Gombong, <u>'+esc(hij)+'</u><br>'+tglM(o.ts)+'</div></div>';
 const body=judul?'<div class="lbody"><div class="lisi">'+isiHtml(isi)+'</div><div class="place">Gombong, '+tglM(o.ts)+' / '+esc(hij)+'</div>'+ttd+'</div>':
  '<div class="lbody"><div class="kpdp">Kepada Yth :'+(kp.length>1?'':'<br>')+kpd+'Di '+esc(o.di||'Tempat')+'</div><div class="lisi">'+isiHtml(pembuka+isi+penutup)+'</div>'+ttd+'</div>';
 return '<div class="kw"><div class="paper">'+kop+'<div class="lpad">'+(o.mendesak?'<div style="text-align:right"><div class="urgstamp">SEGERA</div></div>':'')+head+body+'</div>'+foot+'</div></div>';
}

  /* tampilkan surat dalam jendela dengan tombol cetak; x = baris surat keluar (kolom surat_keluar, nilai teks dari ->>) */
  function dari(x) {
    return { no: x.no, perihal: x.perihal, kepada: x.ent || x.tujuan, isi: x.isi, ts: Number(x.tglSurat) || Number(x.t), hijri: x.hijri,
      mendesak: x.mendesak === 'true' || x.mendesak === true, lamp: Number(x.lamp) || 0, unsur: Number(x.unsur) || 0, penerbit: x.penerbit,
      tpl: x.tpl, ttd: x.ttd, di: x.di };
  }
  function tampil(x) {
    var K = PCM.kit;
    var m = K.modal('Surat ' + (x.no || ''), '<div class="stack">' + letter(dari(x)) + '</div>',
      '<button class="btn" type="button" data-close>Tutup</button><button class="btn lime" type="button" data-cetak>' + PCM.ui.ic('doc', 'i-s') + 'Cetak / Simpan PDF</button>', false);
    m.$('[data-cetak]').addEventListener('click', function () { window.print(); });
    return m;
  }

  /* cetak (tombol Cetak maupun Ctrl+P): salin kertas yang terbuka ke #printHost, CSS cetak menyembunyikan sisanya */
  window.addEventListener('beforeprint', function () {
    var o = document.getElementById('printHost');
    if (o) o.remove();
    var all = document.querySelectorAll('.modal .kw'), kw = all[all.length - 1];
    if (!kw) return;
    var h = document.createElement('div');
    h.id = 'printHost';
    h.appendChild(kw.cloneNode(true));
    document.body.appendChild(h);
    document.body.classList.add('cetak');
  });
  window.addEventListener('afterprint', function () {
    var o = document.getElementById('printHost');
    if (o) o.remove();
    document.body.classList.remove('cetak');
  });

  PCM.kertas = { html: letter, dari: dari, tampil: tampil };
})();
