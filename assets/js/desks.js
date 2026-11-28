/* الأقسام التحريرية: غرفة التحرير (أعداد وآخر المواد الفعلية) وأرشيف كل قسم */
(function () {
  'use strict';
  var API = ((window.AZ_CONFIG && AZ_CONFIG.API_BASE) || '').replace(/\/$/, '');
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function when(iso) { return iso ? new Date(iso).toLocaleDateString('ar', { day: 'numeric', month: 'long', timeZone: 'Asia/Dubai' }) : ''; }
  function nItems(n) { return n === 0 ? 'لا مواد بعد' : n === 1 ? 'مادة واحدة' : n === 2 ? 'مادتان' : n <= 10 ? n + ' مواد' : n + ' مادة'; }
  function room() {
    fetch(API + '/desks').then(function (r) { return r.json(); }).then(function (d) {
      (d.desks || []).forEach(function (x) {
        var el = document.querySelector('.desk[data-desk="' + x.id + '"]'); if (!el) return;
        el.insertAdjacentHTML('beforeend', '<div class="desk-live"><a href="desk.html?d=' + esc(x.id) + '"><b>' + nItems(x.count) + '</b> · الأرشيف ‹</a>' +
          (x.latest.length ? '<ul>' + x.latest.map(function (i) { return '<li><a href="' + esc(i.url) + '">' + esc(i.title) + '</a></li>'; }).join('') + '</ul>' : '') + '</div>');
      });
    }).catch(function () {});
  }
  function desk() {
    var id = new URLSearchParams(location.search).get('d') || '', box = $('deskMain');
    fetch(API + '/desk?d=' + encodeURIComponent(id)).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw 0; return j; }); }).then(function (d) {
      var x = d.desk; document.title = (x.person ? x.name + ' — ' + x.title : x.name) + ' — AZ SPORT';
      $('deskCrumb').textContent = x.name;
      var c = document.querySelector('link[rel="canonical"]'); if (c) c.href = 'https://azsport.net/desk.html?d=' + encodeURIComponent(x.id);
      box.innerHTML = '<h1>' + esc(x.name) + '</h1><p class="lede">' + esc(x.title) + (x.person ? ' — ' + esc(x.desk) : '') + '. نطاق التغطية: ' + esc(x.scope) + '.</p>' +
        '<h2>أرشيف القسم <small class="muted" style="font-size:14px">(' + nItems(d.total) + ')</small></h2>' +
        (d.items.length ? '<ul class="desk-arch">' + d.items.map(function (i) { return '<li><a href="' + esc(i.url) + '">' + esc(i.title) + '</a><small class="muted">' + esc(i.category || '') + ' · ' + when(i.at) + '</small></li>'; }).join('') + '</ul>' : '<p class="muted">تُضاف المواد الجديدة إلى هذا الأرشيف تلقائياً بعد نشرها.</p>') +
        '<p class="muted info-upd">للتواصل مع هذا القسم: <a href="mailto:contact@azsport.net">contact@azsport.net</a></p>';
    }).catch(function () { box.innerHTML = '<h1>القسم غير موجود</h1><p><a href="newsroom.html">غرفة التحرير</a></p>'; });
  }
  window.AZDesks = { room: room, desk: desk };
})();
