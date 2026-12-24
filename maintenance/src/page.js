/* ===== Maintenance portal ===== */
var S = { d: null, view: '', year: 0 };
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function today() { return new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10); }      // Malaysia time
function fd(d) { var p = String(d).split('-'); return p.length === 3 ? +p[2] + ' ' + MON[p[1] - 1] + ' ' + p[0] : ''; }
function days(d) { return Math.round((Date.parse(d) - Date.parse(today())) / 864e5); }
function addMonths(d, n) {                                   // 31 Aug + 6 months = 28 or 29 Feb
  var p = d.split('-').map(Number), m = p[1] - 1 + n, y = p[0] + Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(Math.min(p[2], last)).padStart(2, '0');
}
function machine(id) { return S.d.machines.filter(function (m) { return m.id === id; })[0]; }
function visitsOf(id) { return S.d.visits.filter(function (v) { return v.machineId === id; }); }
function openVisits(id) { return visitsOf(id).filter(function (v) { return v.status !== 'done'; }).sort(function (a, b) { return a.due < b.due ? -1 : 1; }); }
function kind(v) { return v.status === 'done' ? 'done' : v.status === 'confirm' ? 'confirm' : days(v.due) < 0 ? 'late' : 'plan'; }
function when(v) {
  var k = kind(v), n = days(v.due);
  if (k === 'done') return ['ok', 'Done']; if (k === 'confirm') return ['warn', 'Date to confirm'];
  if (k === 'late') return ['bad', -n + (n === -1 ? ' day overdue' : ' days overdue')];
  return [n <= 30 ? 'warn' : 'brand', n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days'];
}
function whenChip(v) { var w = when(v); return '<span class="chip ' + w[0] + '">' + w[1] + '</span>'; }
function active() { return S.d.machines.filter(function (m) { return m.active !== 'no'; }); }

/* ---------- header ---------- */
function setTitle(t, back) {
  $('#htitle').innerHTML = (back ? '<a class="back" id="backbtn" href="./">← All machines</a>' : '<a class="flhub" href="https://forwardlogautomation.github.io/" title="All Forwardlog portals">&#8962; All portals</a>') +
    '<span class="app">' + APP_TITLE + '</span><h1>' + esc(t) + '</h1>';
  if (back) $('#backbtn').onclick = function (e) { e.preventDefault(); goHome(); };
  document.title = t + ' · ' + APP_TITLE + ' · Forwardlog';
}

/* ---------- list and year plan ---------- */
function top_() {
  var on = {}; active().forEach(function (m) { on[m.id] = 1; });
  var vs = S.d.visits.filter(function (v) { return on[v.machineId]; }), n = function (f) { return vs.filter(f).length; };
  var none = active().filter(function (m) { var o = openVisits(m.id); return !o.length || o[0].status === 'confirm'; }).length;
  var late = n(function (v) { return kind(v) === 'late'; }), soon = n(function (v) { return kind(v) === 'plan' && days(v.due) <= 30; });
  return '<div class="kp"><div class="' + (late ? 'bad' : '') + '"><b>' + late + '</b><span>Overdue</span></div><div class="' + (soon ? 'warn' : '') + '"><b>' + soon + '</b><span>Next 30 days</span></div>' +
    '<div><b>' + none + '</b><span>Machines need a date</span></div><div><b>' + n(function (v) { return v.status === 'done' && v.doneDate.slice(0, 4) === today().slice(0, 4); }) + '</b><span>Done in ' + today().slice(0, 4) + '</span></div></div>' +
    '<div class="tools"><nav class="vsw" aria-label="View"><a href="#"' + (S.view === 'list' ? ' class="on" aria-current="page"' : '') + '>List</a><a href="#plan"' + (S.view === 'plan' ? ' class="on" aria-current="page"' : '') + '>Year plan</a></nav><span class="sp"></span>' +
    (S.d.me.admin ? '<button class="btn sec" id="rem" type="button">Reminder emails</button>' : '') + '<button class="btn" id="addm" type="button">+ Add machine</button></div>';
}
function bindTop() { if ($('#rem')) $('#rem').onclick = remindersForm; $('#addm').onclick = function () { machineForm(); }; }
function drawList() {
  setTitle('All machines');
  var rank = function (m) { var o = openVisits(m.id)[0]; return !o ? 9e6 : o.status === 'confirm' ? 8e5 : days(o.due); };
  $('#main').innerHTML = top_() + (active().sort(function (a, b) { return rank(a) - rank(b) || (a.client < b.client ? -1 : 1); }).map(function (m) {
    var o = openVisits(m.id).sort(function (a, b) { return (a.status === 'confirm') - (b.status === 'confirm'); })[0];
    return '<a class="mrow' + (o && kind(o) === 'late' ? ' late' : '') + '" href="#m=' + esc(m.id) + '">' + badge(m.client) + '<div><b>' + esc(m.client) + '</b><small>' + esc(m.system) + '</small></div>' +
      '<div class="dt">' + (o && o.status !== 'confirm' ? '<b>' + fd(o.due) + '</b><small>' + esc(o.type) + (o.engineer ? ' · ' + esc(o.engineer) : ' · no engineer yet') + '</small>' : '<small>No date set</small>') + '</div>' +
      '<div class="stt">' + (o ? whenChip(o) : '<span class="chip">Not scheduled</span>') + '</div></a>';
  }).join('') || '<div class="empty">No machines yet. Add the first one.</div>');
  bindTop();
}
function drawPlan() {
  setTitle('Year plan'); if (!S.year) S.year = +today().slice(0, 4);
  var y = S.year, nowM = +today().slice(0, 4) === y ? +today().slice(5, 7) - 1 : -1;
  var on = function (v) { return v.status === 'done' ? v.doneDate : v.due; };
  var h = top_() + '<div class="yr"><button type="button" id="py" aria-label="Previous year">←</button><span>' + y + '</span><button type="button" id="ny" aria-label="Next year">→</button></div><div class="plan"><table><thead><tr><th>Machine</th>' +
    MON.map(function (m, i) { return '<th' + (i === nowM ? ' class="now"' : '') + '>' + m + '</th>'; }).join('') + '</tr></thead><tbody>';
  h += active().sort(function (a, b) { return a.client < b.client ? -1 : a.client > b.client ? 1 : 0; }).map(function (m) {
    return '<tr><td><a href="#m=' + esc(m.id) + '">' + esc(m.client) + '<small>' + esc(m.system) + '</small></a></td>' + MON.map(function (_, i) {
      var k = y + '-' + String(i + 1).padStart(2, '0');
      return '<td' + (i === nowM ? ' class="now"' : '') + '>' + visitsOf(m.id).filter(function (v) { return on(v).slice(0, 7) === k; }).map(function (v) {
        return '<a class="v ' + kind(v) + '" href="#m=' + esc(m.id) + '" title="' + esc(m.client + ' ' + m.system + ', ' + v.type + ', ' + when(v)[1]) + '">' + +on(v).slice(8) + '<br>' + esc(v.type) + '</a>';
      }).join('') + '</td>';
    }).join('') + '</tr>';
  }).join('') + '</tbody></table></div><div class="key"><span class="v">Planned</span><span class="v late">Overdue</span><span class="v confirm">Date to confirm</span><span class="v done">Done</span></div>';
  $('#main').innerHTML = h; bindTop();
  $('#py').onclick = function () { S.year--; drawPlan(); }; $('#ny').onclick = function () { S.year++; drawPlan(); };
  var pl = $('.plan'); if (nowM > 3) pl.scrollLeft = nowM * 65 - 100;
}

/* ---------- one machine ---------- */
function gcal(m, v) {
  var d = v.due.replace(/-/g, ''), e = new Date(Date.parse(v.due) + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(m.client + ' ' + m.system + ': ' + v.type + ' maintenance') + '&dates=' + d + '/' + e + '&location=' + encodeURIComponent(m.site || '') + '&details=' + encodeURIComponent(location.origin + '/maintenance/#m=' + m.id);
}
function drawMachine(id) {
  var m = machine(id); if (!m) { setTitle('Not found', true); $('#main').innerHTML = '<div class="empty">This machine is not on the list any more.</div>'; return; }
  setTitle(m.client + ' · ' + m.system, true);
  var up = openVisits(id), done = visitsOf(id).filter(function (v) { return v.status === 'done'; }).sort(function (a, b) { return a.doneDate < b.doneDate ? 1 : -1; });
  var del = function (v) { return S.d.me.admin ? '<button class="btn sec" type="button" data-x="' + esc(v.id) + '">Delete</button>' : ''; };
  $('#main').innerHTML = '<div class="two"><div><section class="card"><h2>Coming up</h2>' + (up.map(function (v) {
    var c = v.status === 'confirm';
    return '<div class="vis"><h3>' + esc(v.type) + (c ? '' : ' · ' + fd(v.due)) + ' ' + whenChip(v) + '</h3><p>' + (v.engineer ? 'Engineer: ' + esc(v.engineer) : 'No engineer yet') + '</p>' + (v.remark ? '<p>' + esc(v.remark) + '</p>' : '') +
      '<div class="btns">' + (c ? '<button class="btn" type="button" data-e="' + esc(v.id) + '">Set the date</button>' : '<button class="btn" type="button" data-d="' + esc(v.id) + '">Mark done</button><button class="btn sec" type="button" data-e="' + esc(v.id) + '">Change</button><a class="btn sec" target="_blank" rel="noopener" href="' + esc(gcal(m, v)) + '">Add to Google Calendar</a>') + del(v) + '</div></div>';
  }).join('') || '<p class="muted">No visit planned.</p>') + '</section><button class="btn sec" id="addv" type="button" style="margin-bottom:14px;min-height:44px">+ Plan a visit</button>' +
    '<section class="card"><h2>History</h2>' + (done.map(function (v) {
      return '<div class="vis"><h3>' + esc(v.type) + ' · ' + fd(v.doneDate) + ' <span class="chip ok">Done</span></h3><p>' + esc(v.engineer) + (v.hours ? ' · ' + esc(v.hours) + ' running hours' : '') + ' · planned for ' + fd(v.due) + '</p>' + (v.remark ? '<p>' + esc(v.remark) + '</p>' : '') + (S.d.me.admin ? '<div class="btns">' + del(v) + '</div>' : '') + '</div>';
    }).join('') || '<p class="muted">No finished visit recorded yet.</p>') + '</section></div>' +
    '<section class="card"><h2>Machine</h2><dl class="dl"><dt>Site</dt><dd>' + esc(m.site || 'Not set') + '</dd><dt>Installed</dt><dd>' + esc(m.installed || 'Not set') + '</dd><dt>Service</dt><dd>Every ' + esc(m.everyMonths) + (m.everyMonths === '1' ? ' month' : ' months') + '</dd>' +
    '<dt>Checklist</dt><dd>' + (/^https:\/\//.test(m.checklist) ? '<a target="_blank" rel="noopener" href="' + esc(m.checklist) + '">Open checklist</a>' : 'Not set') + '</dd>' + (m.note ? '<dt>Note</dt><dd>' + esc(m.note) + '</dd>' : '') + '</dl><button class="btn sec" id="edm" type="button" style="margin-top:14px">Edit machine</button></section></div>';
  var vis = function (i) { return S.d.visits.filter(function (v) { return v.id === i; })[0]; };
  $('#addv').onclick = function () { visitForm(m); }; $('#edm').onclick = function () { machineForm(m); };
  $$('[data-e]').forEach(function (b) { b.onclick = function () { visitForm(m, vis(b.dataset.e)); }; });
  $$('[data-d]').forEach(function (b) { b.onclick = function () { doneForm(m, vis(b.dataset.d)); }; });
  $$('[data-x]').forEach(function (b) { b.onclick = function () { if (confirm('Delete this visit from the schedule?')) save(b, 'deleteVisit', [b.dataset.x], 'Deleted').catch(fail); }; });
}

/* ---------- forms ---------- */
function openSheet(html) {
  var o = document.createElement('div'), from = document.activeElement; o.className = 'overlay';
  o.innerHTML = '<form class="sheet" role="dialog" aria-modal="true" novalidate>' + html + '<p class="err" role="alert"></p><div class="btns"><button type="button" class="btn sec" data-cx>Cancel</button><button class="btn" type="submit">Save</button></div></form>';
  // The form is a history step, so Back closes it
  history.pushState({ sheet: 1 }, '', location.href);
  function off() { o.remove(); document.removeEventListener('keydown', key); window.removeEventListener('popstate', pop); if (from && from.isConnected) from.focus(); }
  function pop() { off(); }
  function key(e) { if (e.key === 'Escape') o.close(); }
  o.close = function () { if (!o.isConnected) return; off(); S.skip = true; history.back(); };
  document.addEventListener('keydown', key); window.addEventListener('popstate', pop);
  document.body.appendChild(o); $('[data-cx]', o).onclick = o.close;
  if (matchMedia('(min-width:761px)').matches) { var f = $('input,select', o); if (f) f.focus(); }
  return o;
}
function save(btn, fn, args, msg) {
  if (btn) btn.disabled = true;
  return api(fn, args).then(function (d) { if (btn) btn.disabled = false; got(d); toast(msg); }, function (e) { if (btn) btn.disabled = false; throw e; });
}
function onSave(o, build) {
  $('form', o).onsubmit = function (e) {
    e.preventDefault(); var er = $('.err', o); er.textContent = ''; var a;
    try { a = build(); } catch (x) { er.textContent = x.message; return; }
    var b = $('[type=submit]', o); b.disabled = true;
    api(a[0], a[1]).then(function (d) { S.d = d; cacheSet('data', d); o.close(); draw(); toast(a[2]); }, function (x) { b.disabled = false; er.textContent = x.message || 'Could not save. Try again.'; });
  };
}
function need(v, msg) { if (!v) throw new Error(msg); return v; }
function val(o, id) { return $('#' + id, o).value.trim(); }
function typeSel(id, cur) { return '<select id="' + id + '">' + ['Minor', 'Major', 'Repair'].map(function (t) { return '<option' + (t === cur ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>'; }
function visitForm(m, v) {
  var id = v ? v.id : 'v-' + uid(); v = v || { type: 'Minor', due: '', engineer: '', remark: '' };
  var o = openSheet('<h3>' + (v.id ? 'Change visit' : 'Plan a visit') + '</h3><p class="muted">' + esc(m.client + ' · ' + m.system) + '</p><div class="frow"><div><label for="f_due">Date</label><input id="f_due" type="date" value="' + esc(v.status === 'confirm' ? '' : v.due) + '"></div><div><label for="f_type">Type</label>' + typeSel('f_type', v.type) + '</div></div>' +
    '<label for="f_eng">Engineer</label><input id="f_eng" maxlength="80" value="' + esc(v.engineer) + '"><label for="f_rem">Remark</label><textarea id="f_rem" rows="3" maxlength="1000">' + esc(v.status === 'confirm' ? '' : v.remark) + '</textarea>');
  onSave(o, function () { return ['saveVisit', [{ id: id, machineId: m.id, due: need(val(o, 'f_due'), 'Choose a date.'), type: val(o, 'f_type'), engineer: val(o, 'f_eng'), remark: val(o, 'f_rem') }], 'Visit saved']; });
}
function doneForm(m, v) {
  var nid = 'v-' + uid(), n = +m.everyMonths || 6, more = openVisits(m.id).some(function (x) { return x.id !== v.id && x.status === 'planned'; });
  var o = openSheet('<h3>Mark done</h3><p class="muted">' + esc(m.client + ' · ' + m.system + ' · ' + v.type) + ', planned for ' + fd(v.due) + '</p><div class="frow"><div><label for="f_done">Date done</label><input id="f_done" type="date" max="' + today() + '" value="' + today() + '"></div><div><label for="f_hrs">Running hours</label><input id="f_hrs" inputmode="decimal" maxlength="20"></div></div>' +
    '<label for="f_eng">Engineer</label><input id="f_eng" maxlength="80" value="' + esc(v.engineer || (_auth && _auth.name) || '') + '"><label for="f_rem">What was found or replaced</label><textarea id="f_rem" rows="3" maxlength="1000"></textarea>' +
    '<div class="hr"></div><div class="frow"><div><label for="f_next">Next visit</label><input id="f_next" type="date" value="' + (more || v.type === 'Repair' ? '' : addMonths(today(), n)) + '"></div><div><label for="f_ntype">Type</label>' + typeSel('f_ntype', 'Minor') + '</div></div><p class="muted">' + (more ? 'Another visit is already planned, so you can leave this empty.' : v.type === 'Repair' ? 'Leave empty if no follow-up is needed.' : n + (n === 1 ? ' month' : ' months') + ' after the date done. You can change it.') + '</p>');
  var touched = more || v.type === 'Repair'; $('#f_next', o).oninput = function () { touched = true; };
  $('#f_done', o).onchange = function () { if (!touched && this.value) $('#f_next', o).value = addMonths(this.value, n); };
  onSave(o, function () {
    var dn = need(val(o, 'f_done'), 'Choose the date done.'), nx = val(o, 'f_next');
    return ['completeVisit', [{ id: v.id, doneDate: dn, engineer: need(val(o, 'f_eng'), 'Write who did the visit.'), hours: val(o, 'f_hrs'), remark: val(o, 'f_rem') }, nx ? { id: nid, due: nx, type: val(o, 'f_ntype') } : null], nx ? 'Done. Next visit ' + fd(nx) : 'Marked done'];
  });
}
function machineForm(m) {
  var id = m ? m.id : 'm-' + uid(), isNew = !m; m = m || { everyMonths: '6' };
  var f = function (k, l, x) { return '<label for="g_' + k + '">' + l + '</label><input id="g_' + k + '" value="' + esc(m[k]) + '" ' + (x || 'maxlength="80"') + '>'; };
  var o = openSheet('<h3>' + (isNew ? 'Add machine' : 'Edit machine') + '</h3><div class="frow"><div>' + f('client', 'Client') + '</div><div>' + f('system', 'Machine') + '</div></div>' + f('site', 'Site', 'maxlength="160"') + '<div class="frow"><div>' + f('installed', 'Installed', 'maxlength="40" placeholder="e.g. February 2026"') + '</div><div>' + f('everyMonths', 'Service every (months)', 'type="number" min="1" max="60"') + '</div></div>' +
    f('checklist', 'Checklist link', 'type="url" maxlength="500" placeholder="https://"') + '<label for="g_note">Note</label><textarea id="g_note" rows="2" maxlength="600">' + esc(m.note) + '</textarea>' + (isNew ? '' : '<label for="g_active">On the maintenance list</label><select id="g_active"><option value="yes">Yes</option><option value="no"' + (m.active === 'no' ? ' selected' : '') + '>No, hide it</option></select>'));
  onSave(o, function () {
    var r = { id: id, active: isNew ? 'yes' : val(o, 'g_active') }; ['client', 'system', 'site', 'installed', 'everyMonths', 'checklist', 'note'].forEach(function (k) { r[k] = val(o, 'g_' + k); });
    need(r.client, 'Write the client.'); need(r.system, 'Write the machine.'); return ['saveMachine', [r], 'Machine saved'];
  });
}
function remindersForm() {
  var o = openSheet('<h3>Reminder emails</h3><p class="muted">Sent at about 8 am: 14 days, 7 days and 1 day before a visit, and on the day. Overdue visits are sent every Monday.</p><label for="f_to">Send to (@' + HD + ' only, one per line)</label><textarea id="f_to" rows="4">' + esc((S.d.reminders || '').split(/,\s*/).join('\n')) + '</textarea><p class="muted">Leave empty to stop the emails.</p>');
  onSave(o, function () { return ['saveReminders', [val(o, 'f_to')], 'Reminders saved']; });
}

/* ---------- start and screens ---------- */
function goHome() { if (S.fromHome) history.back(); else location.hash = ''; }
function draw() {
  if (!S.d) return; var q = /^#m=(.+)$/.exec(location.hash);
  if (q) { S.view = 'machine'; drawMachine(decodeURIComponent(q[1])); } else { S.view = location.hash === '#plan' ? 'plan' : 'list'; S.view === 'plan' ? drawPlan() : drawList(); }
}
function got(d) { S.d = d; cacheSet('data', d); if (!$('.overlay')) draw(); }
window.addEventListener('hashchange', function () { S.fromHome = S.view === 'list' || S.view === 'plan'; draw(); scrollTo(0, 0); });
$('#logoHome').onclick = function (e) { e.preventDefault(); if (location.hash) location.hash = ''; scrollTo(0, 0); };
(function () {
  if (!API_URL) { $('#main').innerHTML = '<div class="empty">Maintenance is being set up.</div>'; if (window.FL_LOADER_API) FL_LOADER_API.hideSplash(); return; }
  var had = !!lastEmail(), c = cacheGet('data'); if (c) { S.d = c; draw(); setTimeout(function () { FL_LOADER_API.hideSplash(); }, 0); }
  requireLogin(had).then(function () { return api('list', []); }).then(got).catch(function (e) { if (!S.d || e.server) $('#main').innerHTML = '<div class="empty">' + esc(e.server ? e.message : 'Could not load. Check your connection and reload.') + '</div>'; else fail(e); });
})();
