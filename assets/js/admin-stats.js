/* لوحة زيارات الموقع: الزوار والمشاهدات والدول والصفحات والمصادر والأجهزة */
(function () {
  'use strict';
  var API = ((window.AZ_CONFIG && AZ_CONFIG.API_BASE) || '').replace(/\/$/, ''), PW = '', DAYS = 7;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var RN = null; try { RN = new Intl.DisplayNames(['ar'], { type: 'region' }); } catch (e) {}
  function cname(c) { if (!c || c === 'XX' || c === 'T1') return 'غير معروف'; if (c === 'IL') return 'الكيان الإسرائيلي المحتل'; try { return RN ? RN.of(c) : c; } catch (e) { return c; } }
  function flag(c) { return /^[A-Z]{2}$/.test(c || '') && c !== 'XX' && c !== 'T1' ? String.fromCodePoint.apply(null, c.split('').map(function (x) { return 127397 + x.charCodeAt(0); })) : '🌐'; }
  function n(x) { return Number(x || 0).toLocaleString('ar-EG'); }
  function pct(a, b) { if (!b) return a ? '<b style="color:var(--ok)">جديد</b>' : '—'; var d = Math.round((a - b) / b * 100); return '<b style="color:' + (d >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d) + '%</b>'; }
  var DEV = { mobile: 'جوال', desktop: 'حاسوب', tablet: 'تابلت' };
  function bars(rows, key, label) {
    var max = Math.max.apply(null, rows.map(function (r) { return r[key]; }).concat([1]));
    return rows.map(function (r) { return '<div class="st-row"><span class="st-l">' + label(r) + '</span><span class="st-bar"><i style="width:' + Math.max(2, r[key] / max * 100) + '%"></i></span><b class="st-v">' + n(r[key]) + '</b></div>'; }).join('') || '<p class="muted">لا بيانات بعد</p>';
  }
  function draw(d) {
    var t = d.total || {}, p = d.prev || {};
    var maxV = Math.max.apply(null, d.daily.map(function (x) { return x.visitors; }).concat([1]));
    $('stBody').innerHTML =
      '<div class="st-kpis"><div><small>الزوار</small><b>' + n(t.visitors) + '</b>' + pct(t.visitors, p.visitors) + '</div><div><small>مشاهدات الصفحات</small><b>' + n(t.views) + '</b>' + pct(t.views, p.views) + '</div>' +
      '<div><small>زوار جدد</small><b>' + n(t.newv) + '</b><span class="muted">أول زيارة</span></div><div><small>على الموقع الآن</small><b>' + n(d.live) + '</b><span class="muted">آخر 5 دقائق</span></div></div>' +
      '<p class="muted" style="margin:0">المقارنة مع ' + DAYS + ' يوماً التي قبلها.</p>' +
      '<h3>الزوار يومياً</h3><div class="st-days">' + d.daily.map(function (x) { return '<div title="' + esc(x.day) + ': ' + x.visitors + ' زائر، ' + x.views + ' مشاهدة"><i style="height:' + Math.max(3, x.visitors / maxV * 100) + '%"></i><small>' + n(x.visitors) + '</small><span>' + x.day.slice(5).replace('-', '/') + '</span></div>'; }).join('') + '</div>' +
      '<div class="st-grid"><section><h3>الدول</h3>' + bars(d.countries, 'visitors', function (r) { return flag(r.country) + ' ' + esc(cname(r.country)); }) + '</section>' +
      '<section><h3>أكثر الصفحات زيارة</h3>' + bars(d.pages, 'views', function (r) { return '<span class="ltr">' + esc(r.path) + '</span>'; }) + '</section>' +
      '<section><h3>من أين جاؤوا</h3>' + bars(d.refs, 'views', function (r) { return esc(r.ref); }) + '</section>' +
      '<section><h3>الأجهزة</h3>' + bars(d.devices, 'visitors', function (r) { return esc(DEV[r.device] || r.device); }) + '</section></div>';
  }
  function load() {
    $('stBody').innerHTML = '<p class="muted">جارٍ التحميل…</p>';
    fetch(API + '/admin/stats', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin': PW }, body: JSON.stringify({ days: DAYS }) })
      .then(function (r) { return r.json(); }).then(function (d) { if (d.error) throw new Error(d.error); draw(d); })
      .catch(function (e) { $('stBody').innerHTML = '<p style="color:var(--bad)">' + esc(e.message) + '</p>'; });
  }
  function init(pw) {
    PW = pw; if (!$('statsAdmin')) return;
    $('stRange').onclick = function (e) { var b = e.target.closest('[data-d]'); if (!b) return; DAYS = +b.dataset.d; $('stRange').querySelectorAll('.pill').forEach(function (x) { x.classList.toggle('on', x === b); }); load(); };
    load();
  }
  window.AZStatsAdmin = { init: init };
})();
