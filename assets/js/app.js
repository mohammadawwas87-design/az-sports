/* AZ SPORTS — الواجهة (بيانات تجريبية للعرض فقط حتى الربط بمزوّد البيانات) */
(function () {
  'use strict';

  // ---------- الوضع الليلي/النهاري ----------
  var root = document.documentElement;
  function getTheme() { try { return localStorage.getItem('az-theme') || 'dark'; } catch (e) { return 'dark'; } }
  function setTheme(t) { root.setAttribute('data-theme', t); try { localStorage.setItem('az-theme', t); } catch (e) {} }
  setTheme(getTheme());

  // ---------- وقت حي (أولوية 8): نسبي حتى 23 ساعة ثم تاريخ وساعة، يتحدث كل دقيقة، والتاريخ الكامل بالمؤشر أو النقر ----------
  (function () {
    var L = 'ar-u-nu-latn';
    function has(k) { try { return typeof Intl !== 'undefined' && !!Intl[k]; } catch (e) { return false; } }
    var rtf = has('RelativeTimeFormat') ? new Intl.RelativeTimeFormat(L, { numeric: 'auto' }) : null;
    function hm(d) { return d.toLocaleTimeString(L, { hour: '2-digit', minute: '2-digit', hour12: false }); }
    function dm(d) { return d.toLocaleDateString(L, { day: 'numeric', month: 'long' }); }
    function full(d) { return d.toLocaleString(L, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }); }
    function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
    function rel(n, u) {
      if (rtf) return rtf.format(-n, u).replace(' واحدة', '');
      return 'قبل ' + n + (u === 'minute' ? ' د' : ' س');
    }
    function lat(s) { return String(s).replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x0660; }).replace(/[\u06F0-\u06F9]/g, function (c) { return c.charCodeAt(0) - 0x06F0; }); }
    function text(iso) { return lat(raw(iso)); }
    function raw(iso) {
      var t = Date.parse(iso); if (!isFinite(t)) return '';
      var d = new Date(t), now = new Date(), m = (now - d) / 60000;
      if (m < 0) { var tm = new Date(now); tm.setDate(tm.getDate() + 1); return (sameDay(d, now) ? 'اليوم' : sameDay(d, tm) ? 'غداً' : dm(d)) + ' · ' + hm(d); } // المستقبلي لا يظهر «الآن» أبداً، و«اليوم/غداً» بمنتصف ليل الزائر
      if (m < 1) return 'الآن';
      if (m < 60) return rel(Math.floor(m), 'minute');
      if (m < 1440) return rel(Math.floor(m / 60), 'hour');
      return dm(d) + ' · ' + hm(d);
    }
    function html(iso, cls) {
      var s = text(iso); if (!s) return '';
      var t = Date.parse(iso), d = new Date(t);
      return '<time class="az-ago' + (cls ? ' ' + cls : '') + '" datetime="' + d.toISOString() + '" title="' + lat(full(d)) + '">' + s + '</time>';
    }
    function refresh() {
      var els = document.querySelectorAll('time.az-ago:not(.az-full)');
      for (var i = 0; i < els.length; i++) { var s = text(els[i].getAttribute('datetime')); if (s && els[i].textContent !== s) els[i].textContent = s; }
    }
    setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
    // النقر على الوقت يعرض التاريخ الكامل (للجوال) دون فتح رابط البطاقة
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest && e.target.closest('time.az-ago'); if (!el) return;
      e.preventDefault(); e.stopPropagation();
      if (el.classList.toggle('az-full')) el.textContent = el.getAttribute('title');
      else el.textContent = text(el.getAttribute('datetime'));
    }, true);
    window.AZTime = { text: text, html: html, refresh: refresh };
  })();

  // ---------- ألوان شارات الفرق (من قاموس الفرق) ----------
  var TEAMS = {
    'ريال مدريد': ['#FFFFFF', '#C7F36B', '#1B2A4A', 'ر'], 'برشلونة': ['#A50044', '#004D98', '#FFFFFF', 'ب'],
    'أتلتيكو مدريد': ['#CB3524', '#272E61', '#FFFFFF', 'أ'], 'إشبيلية': ['#FFFFFF', '#D71920', '#D71920', 'إ'],
    'فالنسيا': ['#FFFFFF', '#F18E00', '#000000', 'ف'], 'أرسنال': ['#EF0107', '#FFFFFF', '#FFFFFF', 'أ'],
    'تشيلسي': ['#034694', '#FFFFFF', '#FFFFFF', 'ت'], 'ليفربول': ['#C8102E', '#F6EB61', '#FFFFFF', 'ل'],
    'مانشستر سيتي': ['#6CABDD', '#FFFFFF', '#1C2C5B', 'م'], 'نيوكاسل يونايتد': ['#241F20', '#FFFFFF', '#FFFFFF', 'ن'],
    'توتنهام هوتسبير': ['#FFFFFF', '#132257', '#132257', 'ت'], 'أستون فيلا': ['#670E36', '#95BFE5', '#FFFFFF', 'أ'],
    'برايتون': ['#0057B8', '#FFFFFF', '#FFFFFF', 'ب'], 'إيفرتون': ['#003399', '#FFFFFF', '#FFFFFF', 'إ'],
    'بايرن ميونخ': ['#DC052D', '#0066B2', '#FFFFFF', 'ب'], 'إنتر ميلان': ['#0068A8', '#000000', '#FFFFFF', 'إ'],
    'باريس سان جيرمان': ['#004170', '#DA291C', '#FFFFFF', 'ب'], 'بوروسيا دورتموند': ['#FDE100', '#000000', '#000000', 'د'],
    'الهلال': ['#1E4FA0', '#FFFFFF', '#FFFFFF', 'هـ'], 'النصر': ['#FFD700', '#1C3F94', '#1C3F94', 'ن'],
    'الأهلي المصري': ['#C8102E', '#FFFFFF', '#FFFFFF', 'أ'], 'الزمالك': ['#FFFFFF', '#D50000', '#D50000', 'ز']
  };
  var uid = 0;
  function badge(name, size) {
    var t = TEAMS[name] || ['#0B0E12', '#C7F36B', '#FFFFFF', (name || '?').replace(/^ال/, '').charAt(0)];
    var id = 'b' + (++uid), s = size || 32, sh = 'M32 3 57 11v19c0 15-11 25-25 31C18 55 7 45 7 30V11z';
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 64 64" role="img" aria-label="شارة ' + name + '" style="flex:none">' +
      '<defs><clipPath id="' + id + '"><path d="' + sh + '"/></clipPath></defs>' +
      '<g clip-path="url(#' + id + ')"><rect width="64" height="64" fill="' + t[0] + '"/><path d="M44 0h20v14L14 64H0V50z" fill="' + t[1] + '"/></g>' +
      '<path d="' + sh + '" fill="none" stroke="' + t[1] + '" stroke-width="3"/>' +
      '<circle cx="32" cy="32" r="14" fill="' + t[0] + '" stroke="' + t[1] + '" stroke-width="2.5"/>' +
      '<text x="32" y="40" text-anchor="middle" font-family="Cairo, sans-serif" font-weight="800" font-size="20" fill="' + t[2] + '">' + t[3] + '</text></svg>';
  }

  var LOGO = '<svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="azg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C7F36B"/><stop offset="1" stop-color="#C9962E"/></linearGradient></defs>' +
    '<path d="M2 18h5M1 24h6M2 30h5" stroke="url(#azg)" stroke-width="2.5" stroke-linecap="round" fill="none"/><circle cx="29" cy="24" r="17" fill="url(#azg)"/>' +
    '<path d="M18 12.5a14 14 0 0 1 11-4.5" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round" fill="none"/>' +
    '<path d="M21 15.5h16L22 32.5h16" stroke="#0B0E12" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

  var ICON = {
    search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    star: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>',
    sun: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
  };

  // ---------- الهيدر والفوتر المشتركان ----------
  function header(active) {
    var links = [['index.html', 'الرئيسية', 'home'], ['index.html#today', 'المباريات', 'matches'], ['live.html', 'مباشر', 'live'], ['competitions.html', 'البطولات', 'comps'], ['nations.html', 'المنتخبات', 'nations'],
      ['team.html', 'الفرق', 'teams'], ['players.html', 'اللاعبون', 'players'], ['arabs.html', 'العرب', 'arabs'], ['transfers.html', 'الانتقالات', 'transfers'], ['videos.html', 'الفيديو', 'videos'], ['news.html', 'الأخبار', 'news'], ['reports', 'التقارير', 'reports'], ['encyclopedia', 'الموسوعة', 'enc']];
    var nav = links.map(function (l) { return '<a href="' + l[0] + '"' + (l[2] === active ? ' class="on" aria-current="page"' : '') + '>' + l[1] + '</a>'; }).join('') +
      '<a href="predictions.html" class="hot' + (active === 'pred' ? ' on' : '') + '">التوقعات</a>' +
      '<a href="fans.html" class="hot' + (active === 'fans' ? ' on' : '') + '">توقعات الجماهير</a>';
    // شريط البطولات السريع (كرة القدم فقط)
    var quick = [['competition?tifo=47', 'الإنجليزي'], ['competition?tifo=87', 'الإسباني'], ['competition?tifo=55', 'الإيطالي'], ['competition?tifo=54', 'الألماني'],
      ['competition?tifo=53', 'الفرنسي'], ['competition?tifo=42', 'أبطال أوروبا'], ['competition?tifo=536', 'دوري روشن'], ['competition?tifo=519', 'المصري'],
      ['competition?tifo=538', 'الإماراتي'], ['competition?tifo=535', 'القطري'], ['competition?tifo=530', 'المغربي'], ['competition?tifo=73', 'الدوري الأوروبي'], ['competitions.html', 'كل البطولات']];
    return '<header class="hdr"><div class="wrap hdr-top">' +
      '<a class="logo" href="index.html" aria-label="AZ SPORT — كرة القدم بكل تفاصيلها، لحظة بلحظة"><img src="assets/img/logo-head.webp?v=20261212" srcset="assets/img/logo-head.webp?v=20261212 1x, assets/img/logo-head@2x.webp?v=20261212 2x" alt="AZ SPORT" width="150" height="48" class="logo-new"><small class="slogan">كرة القدم بكل تفاصيلها، لحظة بلحظة.</small></a>' +
      '<nav class="nav" aria-label="التنقل الرئيسي">' + nav + '</nav>' +
      '<div class="tools"><label class="search">' + ICON.search + '<span class="sr">بحث</span><input type="search" placeholder="ابحث عن فريق، لاعب، بطولة..."></label>' +
      '<button class="ibtn" type="button" id="accBtn" aria-label="حسابي">' + icon('player', 20) + '</button>' +
      '<button class="ibtn" type="button" id="themeBtn" aria-label="تبديل الوضع الليلي والنهاري"></button></div></div>' +
      // شريط الجوال: الوجهات غير الموجودة في الشريط السفلي فقط (أولوية 7)
      '<nav class="mnav" aria-label="وجهات سريعة"><div class="wrap">' + [['live.html', 'مباشر', 'live'], ['predictions.html', 'التوقعات', 'pred'], ['fans.html', 'توقعات الجماهير', 'fans'], ['competitions.html', 'البطولات', 'comps']].map(function (l) { return '<a href="' + l[0] + '"' + (l[2] === active ? ' class="on" aria-current="page"' : '') + '>' + (l[2] === 'live' ? '<i class="mn-dot" aria-hidden="true"></i>' : '') + l[1] + '</a>'; }).join('') +
      '</div></nav></header>' +
      (active === 'home' ? '<nav class="sports" aria-label="بطولات سريعة"><div class="wrap"><a class="pill on" href="index.html#today">كل المباريات</a>' +
        quick.map(function (q) { return '<a class="pill" href="' + q[0] + '">' + q[1] + '</a>'; }).join('') +
        '</div></nav>' : '');
  }
  // (5) أيقونات AZ الخاصة (SVG بخط واحد، تأخذ لون النص)
  var IC = {
    goal: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M21 10l-5 0M3 10h5M7.5 19l2-4.5M16.5 19l-2-4.5"/>',
    assist: '<path d="M4 17c3-1 5-1 8 0s5 1 8 0"/><path d="M6 14l4-8 4 6 3-3"/>',
    card: '<rect x="7" y="3" width="10" height="16" rx="2"/>',
    sub: '<path d="M7 4v14M3 14l4 4 4-4"/><path d="M17 20V6M13 10l4-4 4 4"/>',
    tv: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 21h8M9 2l3 3 3-3"/>',
    player: '<circle cx="12" cy="7" r="4"/><path d="M4 21c1-5 5-7 8-7s7 2 8 7"/>',
    club: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>',
    star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/>',
    cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>',
    news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
  };
  function icon(n, s, fill) { return '<svg class="ic" width="' + (s || 16) + '" height="' + (s || 16) + '" viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>'; }

  // (6) فرقي المفضلة: محفوظة في هذا الجهاز فقط
  // الفريق الذي يشجّعه المستخدم
  var club = {
    get: function () { try { return JSON.parse(localStorage.getItem('az-club') || 'null'); } catch (e) { return null; } },
    set: function (c) { try { if (c) localStorage.setItem('az-club', JSON.stringify(c)); else localStorage.removeItem('az-club'); } catch (e) {} if (window.AZAcc) AZAcc.changed(); if ($('myteams')) renderFavs(); }
  };
  var favs = {
    all: function () { try { return JSON.parse(localStorage.getItem('az-favs') || '[]'); } catch (e) { return []; } },
    save: function (l) { try { localStorage.setItem('az-favs', JSON.stringify(l.slice(0, 20))); } catch (e) {} if (window.AZAcc) AZAcc.changed(); },
    has: function (id) { return favs.all().some(function (t) { return String(t.id) === String(id); }); },
    toggle: function (t) { var l = favs.all(), i = l.findIndex(function (x) { return String(x.id) === String(t.id); }); if (i >= 0) l.splice(i, 1); else l.push(t); favs.save(l); return i < 0; }
  };

  function footer(active) {
    var b = [['index.html', 'الرئيسية', 'home', 'home'], ['index.html#today', 'المباريات', 'matches', 'ball'], ['news.html', 'الأخبار', 'news', 'news'], ['videos.html', 'الفيديو', 'videos', 'tv'], ['#more', 'المزيد', 'more', 'more']];
    return '<footer class="ftr"><div class="wrap">' +
      '<div class="col col-brand"><img src="assets/img/logo-wide.webp?v=20261212" alt="AZ SPORT — كرة القدم بكل تفاصيلها، لحظة بلحظة" width="260" height="100" style="height:auto;max-width:100%"><span style="line-height:1.8">كرة القدم بكل تفاصيلها، لحظة بلحظة. النتائج المباشرة، المباريات، البطولات، الفرق، اللاعبون والأخبار في مكان واحد.</span><div class="soc"><a href="https://www.instagram.com/azsportnet/" target="_blank" rel="noopener me" aria-label="AZ SPORT على إنستغرام"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg><span>إنستغرام</span></a><a href="https://www.facebook.com/profile.php?id=61597099977904" target="_blank" rel="noopener me" aria-label="AZ SPORT على فيسبوك"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8h3V4h-3c-2.8 0-5 2.2-5 5v2H7v4h2v7h4v-7h3l1-4h-4V9c0-.6.4-1 1-1z"/></svg><span>فيسبوك</span></a></div></div>' +
      '<div class="col col-pages"><b>الصفحات</b><div class="pg"><a href="index.html#today">المباريات</a><a href="competition?tifo=47">البطولات</a><a href="players.html">اللاعبون</a><a href="arabs.html">العرب في الملاعب</a><a href="nations.html">المنتخبات</a><a href="compare.html">المقارنة</a><a href="referees.html">الحكام</a><a href="stadiums.html">الملاعب والجماهير</a><a href="history.html">في مثل هذا اليوم</a><a href="guess.html">اعرف اللاعب</a><a href="live.html">المباشر الآن</a><a href="transfers.html">الانتقالات</a><a href="news.html">الأخبار</a><a href="reports">تقارير AZ SPORT</a><a href="encyclopedia">موسوعة AZ SPORT</a><a href="predictions.html">التوقعات</a></div></div>' +
      '<div class="col"><b>البطولات</b><a href="competition?tifo=47">الدوري الإنجليزي</a><a href="competition?tifo=87">الدوري الإسباني</a><a href="competition?tifo=55">الدوري الإيطالي</a><a href="competition?tifo=42">دوري أبطال أوروبا</a><a href="competition?tifo=536">دوري روشن السعودي</a><a href="competitions.html">كل البطولات</a></div>' +
      '<div class="col"><b>عن AZ SPORT</b><a href="about.html">من نحن</a><a href="newsroom.html">غرفة التحرير</a><a href="editorial-policy.html">سياسة النشر والتحرير</a><a href="corrections.html">تصحيح الأخطاء</a><a href="sources.html">مصادر البيانات</a><a href="privacy.html">سياسة الخصوصية</a><a href="terms.html">شروط الاستخدام</a><a href="contact.html">تواصل معنا</a><a href="mailto:contact@azsport.net" class="ltr">contact@azsport.net</a></div></div>' +
      '<div class="copy" style="padding-bottom:0">تواصل معنا عبر واتساب: <a class="ltr" href="https://wa.me/971558650726?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%20AZ%20SPORT" target="_blank" rel="noopener">+971 55 865 0726</a></div>' +
      '<div class="copy">© ' + new Date().getFullYear() + ' AZ SPORT — منصة كرة القدم العربية من AZ Systems · البيانات: API-Football، football-data.org، <a href="https://tifo.elyoxe.com" target="_blank" rel="noopener">تيفو</a></div></footer>' +
      '<a class="wa-fab" href="https://wa.me/971558650726?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%20AZ%20SPORT" target="_blank" rel="noopener" aria-label="تواصل معنا عبر واتساب" title="واتساب AZ SPORT"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path fill="#fff" d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.3c-2.1 0-4.1-.6-5.9-1.7l-.4-.3-3.8 1.2 1.2-3.7-.3-.4a10.4 10.4 0 0 1-1.7-5.6C5.1 9.9 10 5.2 16 5.2s10.9 4.7 10.9 10.6S22 26.3 16 26.3zm6-7.9c-.3-.2-2-1-2.3-1.1-.3-.1-.5-.2-.8.2l-1 1.3c-.2.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.7c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.5c-.3-.6-.5-.5-.8-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.3 1.4 3.5c.2.2 2.4 3.7 5.9 5.1 2.2.9 3 .9 4.1.8.7-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6-.1-.2-.3-.3-.6-.4z"/></svg></a>' +
      '<nav class="bnav" aria-label="التنقل السفلي">' + b.map(function (x) { return '<a href="' + x[0] + '"' + (x[2] === active ? ' class="on"' : '') + (x[2] === 'more' ? ' id="moreBtn"' : '') + '>' + icon(x[3], 22) + '<span>' + x[1] + '</span></a>'; }).join('') + '</nav>' +
      '<div class="sheet" id="moreSheet" hidden><div class="sheet-in">' + // قائمة «المزيد» مصنّفة (جولة 7 ديسمبر 22:35): بلا تكرار لما في الشريطين السفلي والعلوي (الفيديو، المباشر، البطولات، توقعات الجماهير)
        [['من إنتاج AZ SPORT', [['memory.html', 'ذاكرة الكرة', 'star'], ['otd.html', 'حدث في مثل هذا اليوم', 'tv'], ['reports', 'تقارير AZ SPORT', 'news']]],
         ['الأخبار والمتابعة', [['arabs.html', 'العرب في الملاعب', 'star'], ['transfers.html', 'سوق الانتقالات', 'sub']]],
         ['العب وتوقّع', [['predictions.html', 'تحدي التوقعات', 'goal'], ['guess.html', 'اعرف اللاعب', 'goal']]],
         ['المرجع الكروي', [['encyclopedia', 'موسوعة AZ SPORT', 'news'], ['nations.html', 'المنتخبات', 'cup'], ['team.html', 'الأندية', 'club'], ['players.html', 'اللاعبون والهدافون', 'player'], ['referees.html', 'الحكام', 'card'], ['stadiums.html', 'الملاعب والجماهير', 'club'], ['compare.html', 'المقارنة', 'player'], ['history.html', 'مواليد وأحداث اليوم', 'star']]]
        ].map(function (g, gi) { return '<b class="sheet-h' + (gi === 0 ? ' orig' : '') + '">' + g[0] + '</b>' + g[1].map(function (x) {
        return '<a href="' + x[0] + '"' + (gi === 0 ? ' class="orig"' : '') + '>' + icon(x[2], 22) + x[1] + '</a>'; }).join(''); }).join('') +
        '<button type="button" class="install-btn" id="installBtn" hidden>' + icon('star', 22) + 'ثبّت تطبيق AZ SPORT</button>' +
        '<p class="ios-tip" id="iosTip" hidden>لتثبيت التطبيق على آيفون: اضغط زر المشاركة في سفاري ثم «إضافة إلى الشاشة الرئيسية».</p></div></div>';
  }

  function mount(active) {
    document.body.insertAdjacentHTML('afterbegin', header(active));
    document.body.insertAdjacentHTML('beforeend', footer(active));
    var mb = document.getElementById('moreBtn'), sh = document.getElementById('moreSheet');
    document.body.classList.add('pg-' + active);
    if (mb) mb.addEventListener('click', function (e) { e.preventDefault(); sh.hidden = !sh.hidden; });
    if (sh) sh.addEventListener('click', function (e) { if (e.target === sh) sh.hidden = true; });
    pwa(); setTimeout(goalAlerts, 4000); account();
    var tb = document.getElementById('themeBtn');
    function paint() { tb.innerHTML = getTheme() === 'dark' ? ICON.sun : ICON.moon; }
    paint();
    tb.addEventListener('click', function () { setTheme(getTheme() === 'dark' ? 'light' : 'dark'); paint(); });
  }

  // (10) تطبيق قابل للتثبيت
  var deferredPrompt = null;
  function pwa() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
    var btn = document.getElementById('installBtn'), tip = document.getElementById('iosTip');
    var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
    if (standalone) return;
    if (/iphone|ipad|ipod/i.test(navigator.userAgent) && tip) tip.hidden = false;
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; if (btn) btn.hidden = false; });
    if (btn) btn.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.finally(function () { deferredPrompt = null; btn.hidden = true; });
    });
  }

  // (11) مشاركة ذكية: واتساب / إكس / نسخ الرابط / مشاركة الجهاز
  function shareBar(title, url) {
    url = url || location.href; title = title || document.title;
    var t = encodeURIComponent(title + ' — AZ SPORT'), u = encodeURIComponent(url);
    return '<div class="share" role="group" aria-label="مشاركة">' +
      '<span class="muted">شارك:</span>' +
      '<a class="sh wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + t + '%20' + u + '">واتساب</a>' +
      '<a class="sh x" target="_blank" rel="noopener" href="https://x.com/intent/post?text=' + t + '&url=' + u + '">إكس</a>' +
      '<button type="button" class="sh cp" data-url="' + url.replace(/"/g, '&quot;') + '">نسخ الرابط</button>' +
      (navigator.share ? '<button type="button" class="sh nat" data-title="' + title.replace(/"/g, '&quot;') + '" data-url="' + url.replace(/"/g, '&quot;') + '">مشاركة…</button>' : '') +
      '</div>';
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('.sh.cp');
    if (c) { (navigator.clipboard ? navigator.clipboard.writeText(c.dataset.url) : Promise.reject()).then(function () { c.textContent = 'تم النسخ ✓'; }, function () { prompt('انسخ الرابط:', c.dataset.url); }); }
    var n = e.target.closest('.sh.nat');
    if (n) navigator.share({ title: n.dataset.title, url: n.dataset.url }).catch(function () {});
  });

  function $(id) { return document.getElementById(id); }
  function tabs(el, names, onPick) {
    el.innerHTML = names.map(function (n, i) { return '<button class="tab' + (i === 0 ? ' on' : '') + '" role="tab" aria-selected="' + (i === 0) + '" data-i="' + i + '">' + n + '</button>'; }).join('');
    el.addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (!b) return;
      el.querySelectorAll('.tab').forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-selected', 'false'); });
      b.classList.add('on'); b.setAttribute('aria-selected', 'true'); onPick(+b.dataset.i);
    });
  }

  // ---------- بيانات تجريبية ----------
  var LIVE = [
    { c: 'الدوري الإنجليزي', t: "67'", h: 'أرسنال', a: 'تشيلسي', sh: 2, sa: 1, st: 'الشوط الثاني' },
    { c: 'الدوري الإسباني', t: "34'", h: 'ريال مدريد', a: 'إشبيلية', sh: 1, sa: 0, st: 'الشوط الأول' },
    { c: 'الدوري المصري', t: "55'", h: 'الأهلي المصري', a: 'الزمالك', sh: 1, sa: 0, st: 'الشوط الثاني' },
    { c: 'دوري روشن', t: 'استراحة', h: 'الهلال', a: 'النصر', sh: 1, sa: 1, st: 'الاستراحة' }
  ];
  var GROUPS = [
    { n: 'الدوري الإنجليزي', b: 'EPL', ms: [['أرسنال', 'تشيلسي', '2 - 1', "مباشر 67'", 'live'], ['ليفربول', 'توتنهام هوتسبير', '20:00', 'لم تبدأ', 'ns'], ['مانشستر سيتي', 'نيوكاسل يونايتد', '3 - 0', 'انتهت', 'ft']] },
    { n: 'الدوري الإسباني', b: 'LL', ms: [['ريال مدريد', 'إشبيلية', '1 - 0', "مباشر 34'", 'live'], ['برشلونة', 'فالنسيا', '22:00', 'لم تبدأ', 'ns']] },
    { n: 'دوري أبطال أوروبا', b: 'UCL', ms: [['بايرن ميونخ', 'إنتر ميلان', '23:00', 'لم تبدأ', 'ns'], ['باريس سان جيرمان', 'بوروسيا دورتموند', '—', 'مؤجلة', 'ft']] }
  ];

  // ---------- الصفحة الرئيسية ----------
  function home(realData) {
    if (!realData) demoMatches();
    homeRest();
  }
  function demoMatches() {
    $('live').innerHTML = LIVE.map(function (m) {
      return '<a class="lcard" href="match.html"><div class="top"><span>' + m.c + '</span><span style="color:var(--bad);font-weight:700">● ' + m.t + '</span></div>' +
        '<div class="tm"><span>' + badge(m.h, 32) + m.h + '</span><b class="score">' + m.sh + '</b></div>' +
        '<div class="tm"><span>' + badge(m.a, 32) + m.a + '</span><b class="score">' + m.sa + '</b></div>' +
        '<div class="muted" style="font-size:12px">' + m.st + '</div></a>';
    }).join('');

    $('groups').innerHTML = GROUPS.map(function (g) {
      return '<div><div class="comp-h"><span class="tag">' + g.b + '</span>' + g.n + '</div>' + g.ms.map(function (m) {
        return '<a class="mrow" href="match.html"><span class="st-' + m[4] + '">' + m[3] + '</span><span class="h">' + m[0] + '</span><b class="s score">' + m[2] + '</b><span class="a">' + m[1] + '</span><button class="fav" type="button" aria-label="أضف للمفضلة">★</button></a>';
      }).join('') + '</div>';
    }).join('');
    $('groups').addEventListener('click', function (e) { var f = e.target.closest('.fav'); if (f) { e.preventDefault(); f.classList.toggle('on'); } });
  }
  function renderFavs() {
    var el = $('myteams'); if (!el) return;
    var l = favs.all();
    var SUG = [[8633, 'Real Madrid', 'ريال مدريد'], [8634, 'Barcelona', 'برشلونة'], [8650, 'Liverpool', 'ليفربول'], [8456, 'Manchester City', 'مانشستر سيتي'], [9825, 'Arsenal', 'أرسنال'], [9823, 'Bayern München', 'بايرن ميونخ']];
    var logo = function (id) { return 'https://images.fotmob.com/image_resources/logo/teamlogo/' + id + '.png'; };
    var C = club.get();
    var fs = $('favs'); if (fs) fs.classList.toggle('m-empty', !l.length && !C);
    el.innerHTML = (C ? '<div class="club-line">' + '<img src="' + logo(C.id) + '" alt="" width="22" height="22"> ❤ أشجّع <b>' + (C.ar || C.name) + '</b></div>' : '') + (l.length ? l.map(function (t) {
      var isC = C && +C.id === +t.id;
      return '<span class="chip" style="gap:6px"><a href="team?tid=' + t.id + '&name=' + encodeURIComponent(t.name || '') + '" style="display:inline-flex;gap:6px;align-items:center"><img src="' + (t.logo || logo(t.id)) + '" alt="" width="20" height="20">' + (t.ar || t.name) + '</a><button type="button" class="heart' + (isC ? ' on' : '') + '" data-club="' + t.id + '" title="الفريق الذي أشجّعه">' + (isC ? '❤' : '♡') + '</button></span>';
    }).join('') : '<small class="muted" style="width:100%">اختر فرقك لتظهر مبارياتها أولاً:</small>' + SUG.map(function (t) {
      return '<button type="button" class="chip fav-pick" data-id="' + t[0] + '" data-name="' + t[1] + '" data-ar="' + t[2] + '" style="gap:6px"><img src="' + logo(t[0]) + '" alt="" width="20" height="20">' + t[2] + ' +</button>';
    }).join(''));
    el.onclick = function (e) {
      var h = e.target.closest('[data-club]');
      if (h) { var t0 = l.find(function (x) { return String(x.id) === h.dataset.club; }), C0 = club.get(); club.set(C0 && String(C0.id) === h.dataset.club ? null : { id: t0.id, name: t0.name, ar: t0.ar }); return; }
      var b = e.target.closest('.fav-pick'); if (!b) return;
      favs.toggle({ id: +b.dataset.id, name: b.dataset.name, ar: b.dataset.ar, logo: logo(b.dataset.id) }); renderFavs();
      if (window.AZLive && AZLive.refresh) AZLive.refresh();
    };
    // (32) زر تفعيل تنبيهات الأهداف
    if (l.length) {
      var on = alertsOn();
      el.insertAdjacentHTML('beforeend', '<button type="button" class="chip" id="alertBtn" style="gap:6px;border-color:var(--gold)">' + (on ? '🔔 تنبيهات الأهداف مفعّلة' : '🔕 فعّل تنبيهات أهداف فرقي') + '</button>');
      $('alertBtn').onclick = function () {
        if (alertsOn()) { try { localStorage.removeItem('az-alerts'); } catch (e) {} renderFavs(); return; }
        var done = function () { try { localStorage.setItem('az-alerts', '1'); } catch (e) {} renderFavs(); goalAlerts(); pushSync(); };
        if (window.Notification && Notification.permission === 'default') Notification.requestPermission().then(done, done); else done();
      };
    }
  }
  // (ق) إشعارات حقيقية حتى والتطبيق مغلق: اشتراك Web Push مرتبط بفرقي المفضلة
  function pushSync() {
    var API = window.AZ_CONFIG && AZ_CONFIG.API_BASE;
    if (!API || !alertsOn() || !('serviceWorker' in navigator) || !('PushManager' in window) || !window.Notification || Notification.permission !== 'granted') return;
    var F = favs.all();
    navigator.serviceWorker.ready.then(function (reg) {
      caches.open('az-meta').then(function (c) { c.put('/favs', new Response(JSON.stringify(F))); }).catch(function () {});
      return reg.pushManager.getSubscription().then(function (sub) {
        if (sub) return sub;
        return fetch(API + '/push/key').then(function (r) { return r.json(); }).then(function (k) {
          var raw = atob(k.key.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((k.key.length + 3) % 4)), arr = new Uint8Array(raw.length);
          for (var i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: arr });
        });
      });
    }).then(function (sub) {
      return fetch(API + '/push/sub', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: sub.toJSON(), teams: F.map(function (t) { return t.id; }) }) });
    }).catch(function () {});
  }

  // (ق) الحساب: تسجيل/دخول بالبريد وكلمة المرور، ومزامنة المفضلة والتوقعات بين الأجهزة
  function account() {
    var API = window.AZ_CONFIG && AZ_CONFIG.API_BASE, btn = $('accBtn'); if (!API || !btn) return;
    var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
    var tok = function () { return get('az-token'); }, last = null, timer = null;
    function prof() { try { return JSON.parse(get('az-profile') || '{}'); } catch (e) { return {}; } }
    function setProf(o) { var p = prof(); Object.keys(o).forEach(function (k) { p[k] = o[k]; }); set('az-profile', JSON.stringify(p)); }
    function state() { var p = {}; try { p = JSON.parse(get('az-preds') || '{}'); } catch (e) {} var P = prof(); return { favs: favs.all(), preds: p, club: club.get(), leagues: P.leagues || [], name: P.name || get('az-name') || '', photo: P.photo || null, onboarded: !!P.onboarded }; }
    function call(path, data) { return fetch(API + path, { method: data ? 'POST' : 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, tok() ? { Authorization: 'Bearer ' + tok() } : {}), body: data ? JSON.stringify(data) : undefined, keepalive: true }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'خطأ'); return j; }); }); }
    function sync() { if (!tok()) return; var st = JSON.stringify(state()); if (st === last) return; last = st; call('/me/sync', JSON.parse(st)).catch(function () {}); }
    function merge(srv) {
      var F = favs.all(), ids = F.map(function (t) { return String(t.id); });
      (srv.favs || []).forEach(function (t) { if (ids.indexOf(String(t.id)) < 0) F.push(t); });
      try { localStorage.setItem('az-favs', JSON.stringify(F.slice(0, 20))); } catch (e) {}
      var P = state().preds; Object.keys(srv.preds || {}).forEach(function (k) { if (!P[k]) P[k] = srv.preds[k]; }); set('az-preds', JSON.stringify(P));
      if (srv.club && !club.get()) try { localStorage.setItem('az-club', JSON.stringify(srv.club)); } catch (e) {}
      var lp = prof(); setProf({ name: srv.name || lp.name, photo: srv.photo || lp.photo || null, leagues: (lp.leagues && lp.leagues.length ? lp.leagues : srv.leagues) || [], onboarded: lp.onboarded || srv.onboarded });
      sync(); renderFavs(); pushSync();
    }
    window.AZAcc = { changed: function () { clearTimeout(timer); timer = setTimeout(function () { sync(); pushSync(); }, 1500); }, sync: sync };
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') sync(); });
    setInterval(sync, 60000);
    function avatar(sz) { var P = prof(), n = P.name || get('az-name') || '؟'; return P.photo ? '<img class="av" src="' + P.photo + '" alt="" width="' + sz + '" height="' + sz + '">' : '<span class="av" style="width:' + sz + 'px;height:' + sz + 'px;font-size:' + Math.round(sz / 2.4) + 'px">' + esc(n.charAt(0)) + '</span>'; }
    function paint() { btn.classList.toggle('on', !!tok()); btn.title = tok() ? 'حسابي: ' + (get('az-name') || '') : 'تسجيل الدخول'; if (tok() && prof().photo) btn.innerHTML = avatar(26); }
    // (من محمد) صفحة الترحيب: الدوريات والفرق التي تتابعها
    var LG = [[47, 'الإنجليزي'], [87, 'الإسباني'], [55, 'الإيطالي'], [54, 'الألماني'], [53, 'الفرنسي'], [42, 'أبطال أوروبا'], [536, 'روشن السعودي'], [519, 'المصري'], [538, 'الإماراتي'], [535, 'القطري'], [530, 'المغربي'], [544, 'التونسي'], [516, 'الجزائري'], [524, 'العراقي'], [529, 'الكويتي'], [268, 'البرازيلي'], [112, 'الأرجنتيني'], [130, 'الأمريكي'], [526, 'أبطال أفريقيا'], [525, 'أبطال آسيا']];
    var CL = [[8633, 'Real Madrid', 'ريال مدريد'], [8634, 'Barcelona', 'برشلونة'], [2529, 'Al Hilal', 'الهلال'], [101918, 'Al Nassr FC', 'النصر'], [8650, 'Liverpool', 'ليفربول'], [10260, 'Manchester United', 'مانشستر يونايتد'], [8456, 'Manchester City', 'مانشستر سيتي'], [9825, 'Arsenal', 'أرسنال'], [8455, 'Chelsea', 'تشيلسي'],
      [9823, 'Bayern München', 'بايرن ميونخ'], [9847, 'Paris Saint-Germain', 'باريس سان جيرمان'], [9885, 'Juventus', 'يوفنتوس'], [8636, 'Inter', 'إنتر ميلان'], [8564, 'AC Milan', 'ميلان'], [9906, 'Atlético Madrid', 'أتلتيكو مدريد'], [101745, 'Al Ahly SC', 'الأهلي المصري'], [80591, 'Zamalek SC', 'الزمالك'], [8577, 'Al Ittihad', 'الاتحاد'], [101917, 'Al Ahli', 'الأهلي السعودي'], [8586, 'Tottenham', 'توتنهام']];
    function onboard() {
      var S0 = $('accSheet'); if (S0) S0.remove();
      var P = prof(), L = (P.leagues || []).slice(), F = favs.all(), C = club.get(), lg = function (id) { return 'https://images.fotmob.com/image_resources/logo/teamlogo/' + id + '.png'; };
      var html = '<h2 style="font-size:20px">خصّص AZ SPORT ✨</h2><p class="muted" style="margin:0">اختر ما تتابعه لنرتّب لك الأخبار والمباريات حسب اهتمامك. يمكنك التخطي وتعديله لاحقاً.</p>' +
        '<b>الدوريات التي تتابعها</b><div class="ob-grid" id="obL">' + LG.map(function (x) { return '<button type="button" class="pill' + (L.indexOf(x[0]) >= 0 ? ' on' : '') + '" data-l="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<b>الفرق التي تتابعها <small class="muted">(اضغط ♡ على فريقك الذي تشجّعه)</small></b><div class="ob-grid" id="obT">' + CL.map(function (t) { var on = F.some(function (f) { return +f.id === t[0]; }), h = C && +C.id === t[0]; return '<span class="chip ob-t' + (on ? ' on' : '') + '" data-t="' + t[0] + '" data-n="' + t[1] + '" data-a="' + t[2] + '"><img src="' + lg(t[0]) + '" alt="" width="20" height="20">' + t[2] + '<button type="button" class="heart' + (h ? ' on' : '') + '" data-h="' + t[0] + '">' + (h ? '❤' : '♡') + '</button></span>'; }).join('') + '</div>' +
        '<div style="display:flex;gap:8px"><button class="btn" type="button" id="obSave" style="flex:1">حفظ</button><button class="btn ghost" type="button" id="obSkip">تخطٍّ</button></div>';
      document.body.insertAdjacentHTML('beforeend', '<div class="sheet acc" id="accSheet"><div class="sheet-in ob" style="display:flex;flex-direction:column;gap:10px;max-height:88vh;overflow:auto">' + html + '</div></div>');
      var S = $('accSheet');
      $('obL').onclick = function (e) { var b = e.target.closest('[data-l]'); if (!b) return; b.classList.toggle('on'); };
      $('obT').onclick = function (e) {
        var h = e.target.closest('[data-h]');
        if (h) { $('obT').querySelectorAll('.heart').forEach(function (x) { var me = x === h && !x.classList.contains('on'); x.classList.toggle('on', me); x.textContent = me ? '❤' : '♡'; }); if (h.classList.contains('on')) h.closest('.ob-t').classList.add('on'); return; }
        var c = e.target.closest('.ob-t'); if (c) c.classList.toggle('on');
      };
      $('obSkip').onclick = function () { setProf({ onboarded: true }); S.remove(); sync(); };
      $('obSave').onclick = function () {
        setProf({ leagues: [].map.call(S.querySelectorAll('#obL .on'), function (b) { return +b.dataset.l; }), onboarded: true });
        var cur = favs.all(), keep = cur.filter(function (f) { return !CL.some(function (t) { return t[0] === +f.id; }); });
        S.querySelectorAll('.ob-t.on').forEach(function (c) { keep.push({ id: +c.dataset.t, name: c.dataset.n, ar: c.dataset.a, logo: lg(c.dataset.t) }); });
        favs.save(keep);
        var hh = S.querySelector('.heart.on'); if (hh) { var c2 = hh.closest('.ob-t'); club.set({ id: +c2.dataset.t, name: c2.dataset.n, ar: c2.dataset.a }); }
        S.remove(); sync(); if ($('myteams')) renderFavs(); if (window.AZLive && AZLive.refresh) AZLive.refresh();
      };
    }
    // الملف الشخصي: الاسم والصورة والفريق الذي يشجّعه
    function editProfile() {
      var S0 = $('accSheet'); if (S0) S0.remove();
      var P = prof(), F = favs.all(), C = club.get();
      var html = '<h2 style="font-size:20px">ملفي الشخصي</h2><div style="display:flex;align-items:center;gap:12px"><span id="pfAv">' + avatar(64) + '</span><label class="btn ghost" style="cursor:pointer">تغيير الصورة<input type="file" accept="image/*" id="pfPhoto" hidden></label></div>' +
        '<input class="inp" id="pfName" placeholder="اسمك" value="' + esc(P.name || get('az-name') || '') + '">' +
        '<b>الفريق الذي أشجّعه</b><select class="inp" id="pfClub"><option value="">— اختر —</option>' + F.map(function (t) { return '<option value="' + t.id + '"' + (C && +C.id === +t.id ? ' selected' : '') + '>' + esc(t.ar || t.name) + '</option>'; }).join('') + '</select><small class="muted">تظهر هنا فرقك المفضلة؛ أضف أي فريق من صفحته ثم اختره.</small>' +
        '<button class="btn" type="button" id="pfSave">حفظ</button>';
      document.body.insertAdjacentHTML('beforeend', '<div class="sheet acc" id="accSheet"><div class="sheet-in" style="display:flex;flex-direction:column;gap:10px">' + html + '</div></div>');
      var S = $('accSheet'), photo = P.photo || null; S.onclick = function (e) { if (e.target === S) S.remove(); };
      $('pfPhoto').onchange = function () {
        var f = this.files[0]; if (!f) return; var im = new Image(); im.onload = function () {
          var c = document.createElement('canvas'), k = 160; c.width = k; c.height = k; var x = c.getContext('2d'), m = Math.min(im.width, im.height);
          x.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, k, k); photo = c.toDataURL('image/jpeg', .8); $('pfAv').innerHTML = '<img class="av" src="' + photo + '" width="64" height="64" alt="">';
        }; im.src = URL.createObjectURL(f);
      };
      $('pfSave').onclick = function () {
        var nm = $('pfName').value.trim(); setProf({ name: nm, photo: photo }); if (nm) set('az-name', nm);
        var id = $('pfClub').value, t = F.find(function (x) { return String(x.id) === id; }); club.set(t ? { id: t.id, name: t.name, ar: t.ar } : null);
        S.remove(); last = null; sync(); paint();
      };
    }
    paint();
    // العودة من جوجل: نستبدل الرمز المؤقت بجلسة دخول ثم نمسح الرابط
    var gm = /[#&]glogin=([\w-]+)/.exec(location.hash), ge = /[#&]glogin-error=([^&]+)/.exec(location.hash);
    if (gm || ge) history.replaceState(null, '', location.pathname + location.search);
    if (ge) setTimeout(function () { alert(decodeURIComponent(ge[1])); }, 300);
    if (gm) call('/auth/google/claim', { code: gm[1] }).then(function (u) {
      set('az-token', u.token); set('az-name', u.name); merge(u); paint(); if (!u.onboarded && typeof onboard === 'function') setTimeout(onboard, 400);
    }).catch(function (e) { alert(e.message); });
    if (tok()) call('/me').then(function (u) { set('az-name', u.name); merge(u); paint(); }).catch(function (e) { if (/سجّل/.test(e.message)) { set('az-token', null); paint(); } });
    btn.onclick = function () {
      var sh = $('accSheet'); if (sh) { sh.remove(); return; }
      var C = club.get();
      var inner = tok() ? '<div style="display:flex;align-items:center;gap:12px">' + avatar(56) + '<div><h2 style="font-size:20px;margin:0">' + esc(prof().name || get('az-name') || '') + '</h2>' + (C ? '<small class="club-line" style="margin:4px 0 0"><img src="https://images.fotmob.com/image_resources/logo/teamlogo/' + C.id + '.png" width="18" height="18" alt=""> مشجّع لنادي ' + esc(C.ar || C.name) + '</small>' : '<small class="muted">اختر الفريق الذي تشجّعه من ملفك</small>') + '</div></div>' +
        '<p class="muted" style="margin:0">فرقك المفضلة وتوقعاتك ونقاطك محفوظة في حسابك وتظهر على أي جهاز تسجّل منه.</p>' +
        '<button class="btn" type="button" id="accProf">ملفي الشخصي</button><button class="btn ghost" type="button" id="accOb">خصّص متابعتي (الدوريات والفرق)</button><a class="btn ghost" href="index.html#favs">فرقي المفضلة (' + favs.all().length + ')</a><a class="btn ghost" href="predictions.html">توقعاتي ونقاطي</a><button class="btn ghost" type="button" id="accOut">تسجيل الخروج</button>'
        : '<h2 style="font-size:20px" id="accTitle">تسجيل الدخول</h2><p class="muted" style="margin:0">احفظ فرقك وتوقعاتك ونقاطك على كل أجهزتك، وفعّل إشعارات أهداف فرقك.</p>' +
        '<input class="inp" id="accName" placeholder="اسمك" autocomplete="name" hidden><input class="inp" id="accEmail" type="email" placeholder="البريد الإلكتروني" autocomplete="email" dir="ltr"><input class="inp" id="accPw" type="password" placeholder="كلمة المرور (6 أحرف على الأقل)" autocomplete="current-password" dir="ltr">' +
        '<a class="btn gbtn" id="accG" href="/auth/google" hidden><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> الدخول بحساب جوجل</a><a class="btn fbbtn" id="accF" href="/auth/facebook" hidden><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.62 23.1 24 18.1 24 12.07z"/></svg> الدخول بحساب فيسبوك</a><small class="muted or-line" id="accOr" hidden>أو بالبريد الإلكتروني</small>' +
        '<button class="btn" type="button" id="accGo">دخول</button><small class="muted" id="accMsg"></small><button class="link" type="button" id="accSwitch">ليس لديك حساب؟ أنشئ حساباً جديداً</button>';
      document.body.insertAdjacentHTML('beforeend', '<div class="sheet acc" id="accSheet"><div class="sheet-in" style="display:flex;flex-direction:column;gap:10px">' + inner + '</div></div>');
      var S = $('accSheet'); S.onclick = function (e) { if (e.target === S) S.remove(); };
      if (tok()) { $('accProf').onclick = editProfile; $('accOb').onclick = onboard; $('accOut').onclick = function () { call('/auth/logout', {}).catch(function () {}); set('az-token', null); set('az-name', null); S.remove(); paint(); }; return; }
      fetch(API + '/auth/google/status').then(function (r) { return r.json(); }).then(function (j) { if (j.enabled && $('accG')) { $('accG').hidden = false; $('accOr').hidden = false; } if (j.facebook && $('accF')) { $('accF').hidden = false; $('accOr').hidden = false; } }).catch(function () {});
      var reg = false;
      $('accSwitch').onclick = function () { reg = !reg; $('accName').hidden = !reg; $('accTitle').textContent = reg ? 'حساب جديد' : 'تسجيل الدخول'; $('accGo').textContent = reg ? 'إنشاء الحساب' : 'دخول'; this.textContent = reg ? 'لديك حساب؟ سجّل الدخول' : 'ليس لديك حساب؟ أنشئ حساباً جديداً'; };
      $('accGo').onclick = function () {
        var m = $('accMsg'), st = state(); m.textContent = '…';
        call(reg ? '/auth/register' : '/auth/login', { name: $('accName').value, email: $('accEmail').value, password: $('accPw').value, favs: st.favs, preds: st.preds }).then(function (u) {
          set('az-token', u.token); set('az-name', u.name); merge(u); paint(); m.textContent = 'تم ✓'; setTimeout(function () { S.remove(); if (reg || !u.onboarded) onboard(); }, 600);
        }).catch(function (e) { m.textContent = e.message; });
      };
    };
  }

  // (32) تنبيهات الأهداف لفرقي أثناء فتح الموقع: إشعار المتصفح + شريط داخل الصفحة
  function alertsOn() { try { return localStorage.getItem('az-alerts') === '1'; } catch (e) { return false; } }
  var GA = null;
  function toast(msg, href) {
    var t = document.createElement('a'); t.className = 'toast'; t.href = href || '#'; t.innerHTML = icon('goal', 22) + '<span>' + msg + '</span>';
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 9000);
  }
  function goalAlerts() {
    var API = window.AZ_CONFIG && AZ_CONFIG.API_BASE; if (!API || GA || !alertsOn()) return;
    var seen = {}; try { seen = JSON.parse(sessionStorage.getItem('az-goals') || '{}'); } catch (e) {}
    function tick() {
      var F = {}; favs.all().forEach(function (t) { F[t.id] = t; }); if (!Object.keys(F).length || !alertsOn()) return;
      var d = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
      fetch(API + '/matches?date=' + d).then(function (r) { return r.json(); }).then(function (data) {
        (data.matches || []).forEach(function (m) {
          if (!(F[m.home.tid] || F[m.away.tid]) || !m.score || m.score.home == null) return;
          var key = m.id, now = m.score.home + '-' + m.score.away, prev = seen[key];
          seen[key] = now;
          if (prev && prev !== now && (m.status === 'IN_PLAY' || m.status === 'PAUSED')) {
            var hn = m.home.name_ar || m.home.name, an = m.away.name_ar || m.away.name, msg = 'هدف! ' + hn + ' ' + m.score.home + ' - ' + m.score.away + ' ' + an;
            var href = 'match?id=' + m.id;
            toast(msg, href);
            try { if (window.Notification && Notification.permission === 'granted') { var n = new Notification('AZ SPORT', { body: msg, icon: '/assets/img/icon-192.png', tag: 'goal-' + key }); n.onclick = function () { window.focus(); location.href = href; }; } } catch (e) {}
          }
        });
        try { sessionStorage.setItem('az-goals', JSON.stringify(seen)); } catch (e) {}
      }).catch(function () {});
    }
    tick(); GA = setInterval(tick, 60000);
  }
  var POPULAR = null;
  function homeRest() {

    renderFavs();

    // (34) سؤال اليوم من بيانات حقيقية (يتغير يومياً)، والسؤال الثابت احتياط
    var quiz = $('quiz'), msg = $('quizMsg'), QZ = { answer: '11', explain: 'الإجابة الصحيحة: ١١ لاعباً.' };
    var API0 = window.AZ_CONFIG && AZ_CONFIG.API_BASE;
    function answered() { try { return JSON.parse(localStorage.getItem('az-quiz') || 'null'); } catch (e) { return null; } }
    function reveal(v) {
      quiz.querySelectorAll('.opt').forEach(function (x) { x.classList.remove('right', 'wrong'); if (x.dataset.v === QZ.answer) x.classList.add('right'); });
      var b = quiz.querySelector('.opt[data-v="' + v + '"]'); if (b && v !== QZ.answer) b.classList.add('wrong');
      msg.innerHTML = (v === QZ.answer ? 'إجابة صحيحة! ' : 'ليست هذه. ') + QZ.explain + (QZ.link ? ' <a href="' + QZ.link + '">الترتيب ‹</a>' : '') + ' عُد غداً لسؤال جديد.';
    }
    if (API0) fetch(API0 + '/quiz').then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.options || d.answer < 0) return;
      QZ = { answer: String(d.answer), explain: d.explain, link: d.link, day: d.day };
      quiz.previousElementSibling.textContent = d.q;
      quiz.style.flexWrap = 'wrap';
      quiz.innerHTML = d.options.map(function (o, i) { return '<button class="opt" type="button" data-v="' + i + '" style="flex:1 1 40%">' + o + '</button>'; }).join('');
      var a = answered(); if (a && a.day === d.day) reveal(a.v);
    }).catch(function () {});
    quiz.addEventListener('click', function (e) {
      var b = e.target.closest('.opt'); if (!b) return;
      var a = answered(); if (QZ.day && a && a.day === QZ.day) return reveal(a.v);
      try { if (QZ.day) localStorage.setItem('az-quiz', JSON.stringify({ day: QZ.day, v: b.dataset.v })); } catch (er) {}
      reveal(b.dataset.v);
    });

    // أندية حقيقية بشعاراتها الرسمية (أرقامها عند تيفو)
    var POP = [[8633, 'Real Madrid', 'ريال مدريد'], [8634, 'Barcelona', 'برشلونة'], [2529, 'Al Hilal', 'الهلال'], [8650, 'Liverpool', 'ليفربول'], [101918, 'Al Nassr FC', 'النصر'], [9823, 'Bayern München', 'بايرن ميونخ'],
      [101745, 'Al Ahly SC', 'الأهلي المصري'], [8456, 'Manchester City', 'مانشستر سيتي'], [80591, 'Zamalek SC', 'الزمالك'], [8577, 'Al Ittihad', 'الاتحاد'], [9825, 'Arsenal', 'أرسنال'], [9847, 'Paris Saint-Germain', 'باريس سان جيرمان']];
    $('teams').innerHTML = POP.map(function (t) {
      return '<a class="card" href="team?tid=' + t[0] + '&name=' + encodeURIComponent(t[1]) + '" style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center"><img src="https://images.fotmob.com/image_resources/logo/teamlogo/' + t[0] + '.png" alt="" width="52" height="52" loading="lazy" style="object-fit:contain"><span style="font-size:13px;font-weight:600">' + t[2] + '</span></a>';
    }).join('');
  }

  // ---------- تفاصيل المباراة (هيكل فقط؛ البيانات الحقيقية من pages.js) ----------
  function match() {
    var id = new URLSearchParams(location.search).get('id');
    if (!id) { location.replace('index.html#today'); return; }
    $('tabArea').innerHTML = '<div class="box"><div class="skel-box"><i class="skel" style="width:40%"></i><i class="skel"></i><i class="skel" style="width:80%"></i></div></div>';
    var poll = $('poll'), KEY = 'az-vote-' + id, v = null;
    try { v = localStorage.getItem(KEY); v = v == null ? null : +v; } catch (e) {}
    function drawPoll() {
      var names = (poll.dataset.names || 'فوز صاحب الأرض|تعادل|فوز الضيف').split('|');
      poll.innerHTML = names.map(function (n, i) { return '<button type="button" class="poll' + (v === i ? ' on' : '') + '" data-i="' + i + '"><span>' + n + '</span><span>' + (v === i ? '✓' : '') + '</span></button>'; }).join('');
      $('pollMsg').textContent = v == null ? 'اختر توقعك' : 'تم حفظ توقعك';
    }
    poll.addEventListener('click', function (e) { var b = e.target.closest('.poll'); if (!b) return; v = +b.dataset.i; try { localStorage.setItem(KEY, v); } catch (er) {} drawPoll(); });
    window.AZPoll = function (h, a) { poll.dataset.names = 'فوز ' + h + '|تعادل|فوز ' + a; drawPoll(); };
    drawPoll();
  }

  // ---------- ملف الفريق: بدون نادٍ محدد تظهر قائمة الأندية (حقيقية) ----------
  function team() {
    var q = new URLSearchParams(location.search);
    if (q.get('tid') || q.get('name')) return;
    var CL = [['الدوري الإنجليزي', [[9825, 'Arsenal', 'أرسنال'], [8456, 'Manchester City', 'مانشستر سيتي'], [8650, 'Liverpool', 'ليفربول'], [8455, 'Chelsea', 'تشيلسي'], [10260, 'Manchester United', 'مانشستر يونايتد'], [8586, 'Tottenham Hotspur', 'توتنهام']]],
      ['الدوري الإسباني', [[8633, 'Real Madrid', 'ريال مدريد'], [8634, 'Barcelona', 'برشلونة'], [9906, 'Atletico Madrid', 'أتلتيكو مدريد']]],
      ['أوروبا', [[9823, 'Bayern München', 'بايرن ميونخ'], [9847, 'Paris Saint-Germain', 'باريس سان جيرمان'], [9885, 'Juventus', 'يوفنتوس'], [8636, 'Inter', 'إنتر ميلان'], [8564, 'AC Milan', 'ميلان'], [9789, 'Borussia Dortmund', 'بوروسيا دورتموند']]],
      ['الأندية العربية', [[2529, 'Al Hilal', 'الهلال'], [101918, 'Al Nassr FC', 'النصر'], [8577, 'Al Ittihad', 'الاتحاد'], [2530, 'Al Ahli', 'الأهلي السعودي'], [101745, 'Al Ahly SC', 'الأهلي المصري'], [80591, 'Zamalek SC', 'الزمالك'], [101895, 'Al-Sadd', 'السد'], [102117, 'Al-Ain', 'العين']]]];
    document.querySelector('main').innerHTML = '<section class="box" style="padding:24px"><h1 style="font-size:32px">الأندية</h1><p class="muted" style="margin:6px 0 0">ابحث عن أي نادٍ من مربع البحث في الأعلى، أو اختر من الأندية الأكثر متابعة.</p></section>' +
      CL.map(function (g) {
        return '<section class="box"><h2 style="font-size:18px;margin-bottom:12px">' + g[0] + '</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">' + g[1].map(function (t) {
          return '<a class="card" href="team?tid=' + t[0] + '&name=' + encodeURIComponent(t[1]) + '" style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center"><img src="https://images.fotmob.com/image_resources/logo/teamlogo/' + t[0] + '.png" alt="" width="52" height="52" loading="lazy" style="object-fit:contain"><span style="font-size:13px;font-weight:600">' + t[2] + '</span></a>';
        }).join('') + '</div></section>';
      }).join('');
  }

  // ---------- التوقعات ----------
  function predictions() {
    var ms = [['أرسنال', 'تشيلسي', 'الأحد 18:30'], ['ليفربول', 'توتنهام هوتسبير', 'الأحد 20:00'], ['مانشستر سيتي', 'نيوكاسل يونايتد', 'السبت 17:00'], ['أستون فيلا', 'برايتون', 'السبت 15:00'], ['إيفرتون', 'برايتون', 'الإثنين 22:00']];
    var sc = ms.map(function () { return [null, null]; });
    var box = $('preds');
    function draw() {
      box.innerHTML = ms.map(function (m, i) {
        function st(k, lbl) { return '<div class="step"><button type="button" data-i="' + i + '" data-k="' + k + '" data-d="1" aria-label="زيادة أهداف ' + lbl + '">+</button><b>' + (sc[i][k] == null ? '–' : sc[i][k]) + '</b><button type="button" data-i="' + i + '" data-k="' + k + '" data-d="-1" aria-label="إنقاص أهداف ' + lbl + '">−</button></div>'; }
        return '<div class="prow"><div style="display:flex;align-items:center;gap:10px;justify-content:flex-end"><span style="text-align:left"><b>' + m[0] + '</b><br><small class="muted">' + m[2] + '</small></span>' + badge(m[0], 36) + '</div>' +
          '<div style="display:flex;align-items:center;gap:10px;direction:ltr">' + st(0, m[0]) + '<span class="muted" style="font-size:20px">:</span>' + st(1, m[1]) + '</div>' +
          '<div style="display:flex;align-items:center;gap:10px">' + badge(m[1], 36) + '<b>' + m[1] + '</b></div></div>';
      }).join('');
      $('done').textContent = sc.filter(function (s) { return s[0] != null && s[1] != null; }).length + ' من ' + ms.length + ' توقعات';
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]'); if (!b) return;
      var s = sc[+b.dataset.i], k = +b.dataset.k; s[k] = Math.max(0, Math.min(9, (s[k] == null ? 0 : s[k]) + +b.dataset.d));
      $('saveMsg').textContent = 'يمكنك تعديل التوقع حتى صافرة البداية'; draw();
    });
    $('save').addEventListener('click', function () { $('saveMsg').textContent = '✓ تم حفظ توقعاتك'; });
    draw();
    function row(r, n, p, me) { return '<div class="lrow" style="padding:10px;' + (me ? 'background:var(--acc-soft);border-radius:10px' : '') + '"><b style="width:44px" class="muted">' + r + '</b><span style="flex:1;font-weight:600">' + n + '</span><b>' + p + '</b></div>'; }
    var LB = [row(1, '[مستخدم]', 412) + row(2, '[مستخدم]', 398) + row(3, '[مستخدم]', 391) + row('1,204', 'أنت', 148, 1),
      row(1, '[صديق]', 176) + row(2, 'أنت', 148, 1) + row(3, '[صديق]', 139) + row(4, '[صديق]', 120),
      row(1, 'أنت', 148, 1) + row(2, '[فرد من العائلة]', 131) + row(3, '[فرد من العائلة]', 110)];
    $('lb').innerHTML = LB[0];
    tabs($('lbTabs'), ['العام', 'أصدقائي', 'دوري العائلة'], function (i) { $('lb').innerHTML = LB[i]; });
  }

  window.AZ = { club: club, shareBar: shareBar, icon: icon, favs: favs, renderFavs: renderFavs, mount: mount, home: home, match: match, team: team, predictions: predictions, tabs: tabs, badge: badge };

  // عدّاد الزيارات (بلا ملفات تتبع): مشاهدة واحدة لكل صفحة، ويُستثنى وضع الإدارة
  (function () {
    try {
      var API = window.AZ_CONFIG && AZ_CONFIG.API_BASE; if (!API || /admin/.test(location.pathname) || navigator.webdriver) return;
      var seen = localStorage.getItem('az-seen'); if (!seen) localStorage.setItem('az-seen', '1');
      var body = JSON.stringify({ p: location.pathname + location.search, r: document.referrer || '', n: seen ? 0 : 1 });
      if (navigator.sendBeacon) navigator.sendBeacon(API + '/hit', new Blob([body], { type: 'text/plain' }));
      else fetch(API + '/hit', { method: 'POST', body: body, keepalive: true }).catch(function () {});
    } catch (e) {}
  })();
})();
// إخفاء زر واتساب أثناء التمرير حتى لا يغطي الجداول، وإظهاره بعد التوقف
(function () { var tm; window.addEventListener('scroll', function () { var f = document.querySelector('.wa-fab'); if (!f) return; f.classList.add('hide'); clearTimeout(tm); tm = setTimeout(function () { f.classList.remove('hide'); }, 900); }, { passive: true }); })();
