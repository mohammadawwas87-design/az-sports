/* مشغّل يوتيوب خفيف للطويلات (قرار اجتماع 14 ديسمبر 21:40):
   صورة مصغرة + زر تشغيل، ولا يُحمَّل iframe ولا أي اتصال بيوتيوب إلا بنقرة الزائر.
   الاستخدام: <div class="yt-embed" data-yt="VIDEO_ID" data-title="..."></div>
   كل نقرة تشغيل تُسجَّل كمسار /embed-play في إحصاءات الموقع. */
(function () {
  var css = '.yt-embed{position:relative;aspect-ratio:16/9;background:#000;border-radius:16px;overflow:hidden;cursor:pointer;border:1px solid var(--line,#222a35)}' +
    '.yt-embed img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.yt-embed button{position:absolute;inset:0;margin:auto;width:76px;height:54px;border:0;border-radius:14px;background:#e62117;color:#fff;font-size:26px;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.45)}' +
    '.yt-embed:hover button{transform:scale(1.06)}' +
    '.yt-embed iframe{position:absolute;inset:0;width:100%;height:100%;border:0}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function beacon(id) {
    try {
      var API = window.AZ_CONFIG && AZ_CONFIG.API_BASE; if (!API) return;
      var src = new URLSearchParams(location.search).get('src') || 'direct';
      var b = JSON.stringify({ p: '/embed-play?v=' + id + '&page=' + location.pathname + '&src=' + src, r: document.referrer || '', n: 0 });
      if (navigator.sendBeacon) navigator.sendBeacon(API + '/hit', new Blob([b], { type: 'text/plain' }));
    } catch (e) {}
  }

  function play(el, t) {
    var id = el.getAttribute('data-yt'); if (!id) return;
    var start = Math.max(0, parseInt(t || 0, 10) || 0);
    var f = el.querySelector('iframe');
    if (!f) beacon(id);
    var list = el.getAttribute('data-list'); /* قرار 15 ديسمبر 03:40: تكمل الحلقة التالية في قائمة «ذاكرة الكرة» */
    var url = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1' + (start ? '&start=' + start : '') + (list ? '&list=' + encodeURIComponent(list) : '');
    if (f) { f.src = url; return; }
    el.innerHTML = '';
    f = document.createElement('iframe');
    f.src = url; f.title = el.getAttribute('data-title') || 'AZ SPORT';
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.referrerPolicy = 'strict-origin-when-cross-origin'; f.allowFullscreen = true;
    el.appendChild(f);
  }

  document.querySelectorAll('.yt-embed[data-yt]').forEach(function (el) {
    var id = el.getAttribute('data-yt'), title = el.getAttribute('data-title') || '';
    el.innerHTML = '<img src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="" loading="lazy">' +
      '<button type="button" aria-label="تشغيل: ' + title.replace(/"/g, '') + '">▶</button>';
    el.addEventListener('click', function () { if (!el.querySelector('iframe')) play(el, 0); });
  });

  window.AZYT = { play: play };
})();
