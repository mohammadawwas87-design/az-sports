/* رابط الخزنة (البيانات). على azsport.net تمر البيانات عبر /api من نفس الموقع.
   هذا الرابط ليس سرياً، والمفاتيح الحقيقية محفوظة داخل Cloudflare فقط. */
window.AZ_CONFIG = {
  API_BASE: /(^|\.)azsport\.net$/.test(location.hostname)
    ? location.origin + '/api'
    : 'https://az-sports-api.mohammadawwas87.workers.dev'
};

// الرابط القديم على GitHub ينقل الزائر تلقائياً إلى الدومين الرسمي
if (/github\.io$/.test(location.hostname)) {
  location.replace('https://azsport.net' + location.pathname.replace(/^\/az-sports/, '') + location.search + location.hash);
}
