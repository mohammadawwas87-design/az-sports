/* إدارة الأقسام التحريرية وتغيير القسم المسؤول عن أي مادة */
(function () {
  'use strict';
  var API = ((window.AZ_CONFIG && AZ_CONFIG.API_BASE) || '').replace(/\/$/, ''), PW = '', DESKS = [];
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(p, b) { return fetch(API + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin': PW }, body: JSON.stringify(b || {}) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); }); }
  function select(type, id, cur) {
    if (!DESKS.length) return '';
    return '<select class="inp desk-sel" style="width:auto;height:34px;font-size:13px" data-type="' + type + '" data-id="' + esc(id) + '" title="القسم المسؤول">' + (cur ? '' : '<option value="">— بلا قسم (قديم) —</option>') +
      DESKS.map(function (d) { return '<option value="' + d.id + '"' + (d.id === cur ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select>';
  }
  function draw() {
    $('deskEdit').innerHTML = DESKS.map(function (d) {
      return '<div class="rpa-row" data-d="' + d.id + '" style="align-items:flex-end"><label style="flex:1;min-width:150px">الاسم<input class="inp" data-f="name" value="' + esc(d.name) + '"></label><label style="flex:1;min-width:150px">المسمى<input class="inp" data-f="title" value="' + esc(d.title) + '"></label>' +
        '<label style="flex:2;min-width:200px">التخصص<input class="inp" data-f="scope" value="' + esc(d.scope) + '"></label><label class="rpa-ck"><input type="checkbox" data-f="active"' + (d.active ? ' checked' : '') + '> مفعّل</label></div>';
    }).join('');
  }
  function init(pw) {
    PW = pw; if (!$('deskAdmin')) return;
    call('/admin/desks').then(function (r) { DESKS = r.desks || []; draw(); document.dispatchEvent(new Event('az-desks')); }).catch(function (e) { $('deskEdit').innerHTML = '<p style="color:var(--bad)">' + esc(e.message) + '</p>'; });
    $('deskSave').onclick = function () {
      var save = {}; Array.prototype.forEach.call(document.querySelectorAll('#deskEdit [data-d]'), function (row) { var o = {}; row.querySelectorAll('[data-f]').forEach(function (i) { o[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value; }); save[row.dataset.d] = o; });
      call('/admin/desks', { save: save }).then(function (r) { DESKS = r.desks; draw(); $('deskMsg').textContent = 'حُفظت الأقسام ✓'; $('deskMsg').style.color = 'var(--ok)'; }).catch(function (e) { $('deskMsg').textContent = e.message; $('deskMsg').style.color = 'var(--bad)'; });
    };
    document.addEventListener('change', function (e) {
      var s = e.target.closest('.desk-sel'); if (!s || !s.value) return;
      s.disabled = true; call('/admin/desk-set', { type: s.dataset.type, id: s.dataset.id, desk: s.value }).then(function () { s.disabled = false; s.style.borderColor = 'var(--ok)'; }).catch(function (x) { s.disabled = false; s.style.borderColor = 'var(--bad)'; alert(x.message); });
    });
  }
  window.AZDeskAdmin = { init: init, select: select };
})();
