/* Konfigurasi Supabase untuk semua halaman. Satu proyek untuk seluruh sistem: sekretariat-pcm-gombong.
   Kunci publishable memang publik: keamanan data dijaga oleh aturan RLS di database, bukan oleh kunci ini.
   JANGAN pernah menaruh kunci "service_role" di repo atau halaman web. */
window.PCM = window.PCM || {};
window.PCM.config = {
  url: 'https://omxtiryjertxhigvmqvx.supabase.co',
  key: 'sb_publishable_vm_zooUWDiLSrEw21x9mMg_KU4Q9ePQ',
  // Login dengan username (tanpa @) dipetakan ke email username@domain ini.
  domain: 'pcmgombong.or.id'
};
