/* Konfigurasi Supabase untuk semua halaman.
   Kunci "anon" memang publik: keamanan data dijaga oleh aturan RLS di database, bukan oleh kunci ini.
   JANGAN pernah menaruh kunci "service_role" di repo atau halaman web. */
window.PCM = window.PCM || {};
window.PCM.config = {
  url: 'https://pabuyxjeyyudmwokzxai.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhYnV5eGpleXl1ZG13b2t6eGFpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNTA0ODAsImV4cCI6MjExMTYyNjQ4MH0.DnDhPJ7Pv8i5pME74ARmEkqTWcPRRZROM0F0mgp4Hok',
  // Login dengan username (tanpa @) dipetakan ke email username@domain ini.
  domain: 'pcmgombong.or.id'
};
