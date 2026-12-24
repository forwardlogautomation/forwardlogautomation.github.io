/* ===== Projects: the project view of the Forwardlog site (version 2 of the main page) =====
   One tile per client. A project holds its Overview, its 3D simulation and its sorting report.
   Sign-in, the site list, pictograms and report helpers above this line come from the 3D Simulation and
   Sorting Report sources at build time: change them there, not here. */
var M3D = '/3d-simulation/', REPORT = '/sorting-report/?embed=1#p=', HUB = 'https://forwardlogautomation.github.io/';
var TABS = [['', 'Overview'], ['3d', '3D simulation'], ['report', 'Sorting report']];
/* our own showroom is a 3D Simulation model, not a project */
SITES = SITES.filter(function (s) { return s.stage !== 'showroom'; }); STAGES = STAGES.filter(function (g) { return g.key !== 'showroom'; });
var TOOLS = { presales: 'Presales Pipeline', progress: 'Progress Reports', 'solution-calc': 'Solution Calc', sortcheck: 'SortCheck' };
var S = { acc: null, rep: null, repErr: '', view: '', id: '', tab: '', fromHome: false, filter: ls(K + 'stage') || 'all', q: '' };
if (!/^(all|project|presales)$/.test(S.filter)) S.filter = 'all';

/* ---------- access: the same two portal keys as version 1, set in Settings → Access ---------- */
function can(key) { return !!S.acc && (S.acc.admin || S.acc.portals.some(function (p) { return p.key === key; })); }
function can3d() { return can('3d-simulation'); }
function canRep() { return can('sorting-report'); }

/* ---------- projects = 3D sites + report projects, matched by client ---------- */
function projects() {
  var out = SITES.map(function (s) { return { id: s.id, client: s.client, system: s.system, stage: s.stage, type: s.type, facts: s.facts, site: s, reps: [] }; });
  ((canRep() && S.rep && S.rep.projects) || []).forEach(function (r) {
    var logo = logoFor(r.name), hit = logo && out.filter(function (p) { return logoFor(p.client) === logo; })[0];
    if (hit) hit.reps.push(r);
    else out.push({ id: r.key, client: r.name, system: solution(r.sub, r.name), stage: 'project', type: 'sorter', facts: null, site: null, reps: [r] });
  });
  return can3d() ? out : out.filter(function (p) { return p.reps.length; });
}
function byId(id) { return projects().filter(function (p) { return p.id === id; })[0] || null; }
function has3d(p) { return can3d() && !!p.site && p.site.status === 'ready'; }
function live(p) { return p.reps.filter(function (r) { return r.setUp; }); }
function picHtml(p) { return p.site && p.site.img && can3d() ? '<img src="' + M3D + p.site.img + '" alt="3D model of the ' + esc(p.client) + ' site" loading="lazy">' : pict(p.type); }

/* ---------- header ---------- */
function setHead(p) {
  $('#htitle').innerHTML = p
    ? '<a class="back" href="./" id="backbtn">← All projects</a>' + badge(p.client) + '<h1>' + esc(p.client) + '<small>' + esc(p.system) + '</small></h1>' +
      '<nav class="ptabs" aria-label="' + esc(p.client) + '">' + TABS.filter(function (t) { return t[0] === '3d' ? can3d() : t[0] === 'report' ? canRep() : true; }).map(function (t) {
        return '<a href="#' + p.id + (t[0] ? '/' + t[0] : '') + '"' + (t[0] === S.tab ? ' class="on" aria-current="page"' : '') + '>' + t[1] + '</a>';
      }).join('') + '</nav>'
    : '<a class="flhub" href="' + HUB + '" title="All Forwardlog portals">&#8962; All portals</a><span class="app">' + APP_TITLE + '</span><h1>All projects</h1>';
  if (p) $('#backbtn').onclick = function (e) { e.preventDefault(); goHome(); };
  var tab = p && S.tab ? TABS.filter(function (t) { return t[0] === S.tab; })[0][1] + ' · ' : '';
  document.title = (p ? tab + p.client : 'All projects') + ' · ' + APP_TITLE + ' · Forwardlog';
}

/* ---------- all projects ---------- */
function drawHome() {
  var first = ((_auth && _auth.name) || '').split(' ')[0];
  $('#main').innerHTML =
    '<div class="tb"><span class="bar"></span><div class="tt"><div class="eb">Forwardlog Automation</div><h1>Projects</h1><p>' + (first ? 'Hi ' + esc(first) + ', pick a project.' : 'Pick a project.') + ' Its 3D simulation and sorting report are inside.</p></div>' +
    '<nav class="vsw" aria-label="Layout"><a href="' + HUB + '">By portal</a><a class="on" aria-current="page" href="./">By project</a></nav></div>' +
    '<div id="sum"></div>' +
    '<div class="tools"><input id="q" type="search" placeholder="Search client or system" aria-label="Search projects" autocomplete="off" value="' + esc(S.q) + '">' +
    '<div class="ftabs" id="ftabs" role="group" aria-label="Show"><button type="button" data-f="all">All</button>' +
    STAGES.map(function (g) { return '<button type="button" data-f="' + g.key + '">' + g.name + '</button>'; }).join('') + '</div></div>' +
    '<div id="grid"></div>' + toolsHtml();
  $('#q').addEventListener('input', function () { S.q = this.value; drawGrid(); });
  $('#ftabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; S.filter = b.dataset.f; ls(K + 'stage', S.filter); drawGrid(); });
  drawSum(); drawGrid();
}
function toolsHtml() {
  var t = S.acc.portals.filter(function (p) { return TOOLS[p.key]; });
  return t.length ? '<section class="other"><h2 class="gh">Other portals<span>Not tied to one project</span></h2><div class="olist">' + t.map(function (p) {
    return '<a href="' + esc(p.url || '/' + p.key + '/') + '"><img alt="" src="/' + esc(p.key) + '/icon-64.png" onerror="this.remove()">' + esc(TOOLS[p.key]) + '</a>';
  }).join('') + '</div></section>' : '';
}
function drawSum() {
  var el = $('#sum'); if (!el) return;
  if (!canRep() || !S.rep) { el.innerHTML = ''; return; }
  var P = S.rep.projects, on = P.filter(function (p) { return p.setUp; }), up = on.filter(function (p) { return p.online && p.online.up; }).length;
  el.innerHTML = '<div class="card hero"><div class="kp"><div><span>Sorted today so far</span><b>' + n0(sum(P, 'today')) + '</b></div><div><span>Yesterday</span><b>' + n0(sum(P, 'yesterday')) + '</b></div>' +
    '<div><span>Last week</span><b>' + n0(sum(P, 'lastWeek')) + '</b></div><div><span>Site PCs online</span><b>' + up + ' of ' + on.length + '</b></div></div></div>';
}
function drawGrid() {
  var g0 = $('#grid'); if (!g0) return;
  var q = S.q.trim().toLowerCase(), n = 0, all = projects(), total = 0;
  g0.innerHTML = STAGES.map(function (g) {
    if (S.filter !== 'all' && S.filter !== g.key) return '';
    var list = all.filter(function (p) { return p.stage === g.key && (!q || (p.client + ' ' + p.system).toLowerCase().indexOf(q) >= 0); });
    total += list.length;
    return list.length ? '<section class="stage" aria-label="' + g.name + '"><h2 class="gh">' + g.name + '<span>' + g.sub + ' · ' + list.length + '</span></h2><div class="grid">' + list.map(card).join('') + '</div></section>' : '';
  }).join('') || '<p class="empty">' + (canRep() && !S.rep && !S.repErr ? 'Loading…' : 'No project matches that search.') + '</p>';
  if (!g0.dataset.in) setTimeout(function () { g0.dataset.in = '1'; }, 900);      // the entrance plays once, not on every refresh
  $$('#ftabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.f === S.filter); });
  function card(p) {
    return '<article class="site" style="--n:' + (n++) + '"><div class="pic">' + picHtml(p) + '</div><div class="sbody"><div class="nm">' + badge(p.client) +
      '<div><h3><a class="full" href="#' + p.id + '">' + esc(p.client) + '</a></h3><p class="sys">' + esc(p.system) + '</p></div></div>' + cardNums(p) +
      '<div class="go2">' + (has3d(p) ? '<a href="#' + p.id + '/3d">3D simulation</a>' : '') + (live(p).length ? '<a href="#' + p.id + '/report">Sorting report</a>' : '') + '</div></div></article>';
  }
}
function cardNums(p) {
  if (!canRep()) return '';
  if (!S.rep) return '<p class="st">' + (S.repErr ? 'Sorting figures not available' : 'Loading sorting figures…') + '</p>';
  var l = live(p);
  if (!l.length) return '<p class="st"><span class="dot off"></span>No sorting reports yet</p>';
  return '<p class="st">' + onlineTxt(l[0]) + '</p><div class="num"><div><span>Today so far</span><b class="g">' + n0(sum(l, 'today')) + '</b></div><div><span>Yesterday</span><b>' + n0(sum(l, 'yesterday')) + '</b></div></div>';
}

/* ---------- one project: overview ---------- */
function drawOverview(p) {
  var h = '<div class="ov2">';
  if (can3d()) h += has3d(p)
    ? '<a class="card pane" href="#' + p.id + '/3d"><div class="pic">' + picHtml(p) + '</div><div class="pb"><div><h2>3D simulation</h2><p>Walk around the site, watch it run and check the layout dimensions.</p></div><span class="btn">Open 3D →</span></div></a>'
    : '<div class="card pane"><div class="pic">' + pict(p.type) + '</div><div class="pb"><div><h2>3D simulation</h2><p>No 3D model of this project yet.</p></div></div></div>';
  if (canRep()) h += '<div class="card rep"><h2>Sorting report</h2>' + repHtml(p) + '</div>';
  h += '</div>';
  if (p.facts && can3d()) h += '<div class="card"><h2>Project details</h2><dl class="pfacts"><div><dt>Status</dt><dd>' + (p.stage === 'presales' ? 'Presales, still at tender' : 'Completed project') + '</dd></div><div><dt>System</dt><dd>' + esc(p.system) + '</dd></div>' +
    p.facts.filter(function (f) { return f[0] !== 'Stage'; }).map(function (f) { return '<div><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join('') + '</dl></div>';
  $('#main').innerHTML = h;
}
function repHtml(p) {
  if (!S.rep) return '<p class="muted">' + (S.repErr ? 'Could not load the sorting figures: ' + esc(S.repErr) : 'Loading sorting figures…') + '</p>';
  if (!p.reps.length) return '<p class="muted">' + (p.stage === 'presales' ? 'This project is still at tender. Its sorting reports appear here once the site is running.' : 'This project is not in the Sorting Report portal yet.') + '</p>';
  return p.reps.map(function (r) {
    if (!r.setUp) return '<p class="muted">The site PC does not send reports yet. Once it is set up, daily reports appear here.</p>';
    return (p.reps.length > 1 ? '<h3 class="rn">' + esc(r.name) + '</h3>' : '') + '<p class="st">' + onlineTxt(r) + '</p><div class="num big3"><div><span>Today so far</span><b class="g">' + n0(r.today) + '</b></div><div><span>Yesterday</span><b>' + n0(r.yesterday) + '</b></div><div><span>Last week</span><b>' + n0(r.lastWeek) + '</b></div></div>' +
      (r.spark && r.spark.length ? sparkHtml(r.spark) + '<p class="muted cap">Sorted pcs, last 7 days</p>' : '') +
      '<p class="muted">' + (r.latest ? 'Last report ' + esc(madeTxt(r.latest.made)) + ' · ' + kindTxt(r.latest.kind) : 'No reports yet') + '</p>';
  }).join('') + '<a class="btn" href="#' + p.id + '/report">Open sorting report →</a>';
}

/* ---------- one project: 3D and report panes. Each stays loaded while you switch tabs in the same project. ---------- */
function pane(kind, id, src, title) {
  var w = $('#panes'), f = w.querySelector('iframe[data-k="' + kind + '"]');
  if (f && f.dataset.id !== id) { f.remove(); f = null; }
  if (!f) {
    f = document.createElement('iframe'); f.dataset.k = kind; f.dataset.id = id; f.src = src; f.title = title;
    f.setAttribute('allow', 'fullscreen; identity-credentials-get'); f.setAttribute('allowfullscreen', '');
    w.appendChild(f);
  }
  showPanes(f);
}
function showPanes(f) {
  $$('#panes iframe').forEach(function (x) { x.classList.toggle('hidden', x !== f); });
  $('#panes').classList.toggle('hidden', !f); $('#main').classList.toggle('hidden', !!f); $('#foot').classList.toggle('hidden', !!f);
  document.body.classList.toggle('inpane', !!f);
}
function repKey(p) { var r = live(p)[0] || p.reps[0]; return r ? r.key : ''; }

/* ---------- routes: #  (all)   #<id>  (overview)   #<id>/3d   #<id>/report. Each is a history step. ---------- */
function route() {
  if (!S.acc) return;
  var m = location.hash.slice(1).split('/'), id = ALIAS[m[0]] || m[0], tab = m[1] || '', p = id ? byId(id) : null;
  if (id && !p && canRep() && !S.rep && !S.repErr) { $('#main').innerHTML = '<div class="empty">Loading…</div>'; return; }   // may be a report-only project: wait for the list
  if ((tab === '3d' && !can3d()) || (tab === 'report' && !canRep()) || !/^(3d|report)?$/.test(tab)) tab = '';
  var moved = S.view !== (p ? 'project' : 'home') || S.id !== (p ? p.id : '') || S.tab !== tab;
  if (moved) S.fromHome = !!p && S.view === 'home';
  if (S.id !== (p ? p.id : '')) $('#panes').innerHTML = '';
  S.view = p ? 'project' : 'home'; S.id = p ? p.id : ''; S.tab = p ? tab : '';
  document.body.classList.toggle('inproj', !!p);
  setHead(p);
  if (!p) { showPanes(null); drawHome(); }
  else if (tab === '3d' && has3d(p)) pane('3d', p.id, M3D + p.site.model, '3D model of the ' + p.client + ' site');
  else if (tab === 'report' && repKey(p)) pane('report', repKey(p), REPORT + encodeURIComponent(repKey(p)), 'Sorting report for ' + p.client);
  else { showPanes(null); drawOverview(p); }
  if (moved) window.scrollTo(0, 0);
}
function goHome() { if (S.view === 'project' && S.fromHome) history.back(); else location.hash = ''; }
window.addEventListener('hashchange', route);
/* the panes sit under the header: keep their top edge on the header's bottom edge */
(function () { var top = $('header.top'); if (window.ResizeObserver) new ResizeObserver(function () { document.documentElement.style.setProperty('--hh', top.offsetHeight + 'px'); }).observe(top); })();
/* a sign-in made inside the report pane or in another tab counts here too */
window.addEventListener('storage', function (e) { if (e.key === AUTH_KEY && readAuth()) { _auth = readAuth(); scheduleRenew(); renderChip(); } });

/* ---------- data ---------- */
function loadReports() {
  if (!canRep()) return Promise.resolve();
  return api('home', [], REPORT_API).then(function (d) { S.rep = d; S.repErr = ''; cacheSet('home', d); }, function (e) { S.repErr = e.message; })
    .then(refreshView);
}
function refreshView() {
  if (S.view === 'home' && !location.hash.slice(1)) { drawSum(); drawGrid(); }     // keeps the search box as it is
  else if (S.view !== 'project' || !document.body.classList.contains('inpane')) route();
}
document.addEventListener('visibilitychange', function () { if (!document.hidden && _auth && S.acc) loadReports(); });

function showNoAccess() {
  S.acc = null; S.view = ''; $('#panes').innerHTML = ''; showPanes(null);
  document.body.classList.remove('inproj'); setHead(null);
  $('#main').innerHTML = '<section class="card noacc"><img alt="" src="icon-180.png"><h2>No access yet</h2><p>This page needs access to 3D Simulation or Sorting Report. Ask an admin to add you in Settings → Access.</p><a class="btn" href="' + HUB + '">All portals</a></section>';
}

/* ---------- start ---------- */
(function start() {
  $('#logoHome').addEventListener('click', function (e) { e.preventDefault(); if (S.view === 'project') goHome(); window.scrollTo(0, 0); });
  var had = !!lastEmail(), c = had && cacheGet('access');
  function reveal() { if (window.FL_LOADER_API && $('#main').textContent.trim() !== 'Loading…') FL_LOADER_API.hideSplash(); }
  function ok() { return can3d() || canRep(); }
  if (c) { S.acc = c; S.rep = cacheGet('home'); if (ok()) { route(); reveal(); } else S.acc = null; }      // saved data on screen while fresh data loads
  requireLogin(had).then(function () {
    var known = S.acc && canRep();
    if (known) loadReports().then(reveal);                                    // access known from last time: ask both at once
    return api('myPortals', []).then(function (d) {
      var before = JSON.stringify(S.acc);
      S.acc = { admin: !!d.admin, portals: (d.portals || []).map(function (p) { return { key: p.key, url: p.url || '' }; }) };
      cacheSet('access', S.acc);
      if (!ok()) { clearCaches(); showNoAccess(); }
      else { if (before !== JSON.stringify(S.acc) && !document.body.classList.contains('inpane')) route(); if (!known) loadReports().then(reveal); }
      reveal();
    });
  }).catch(function (e) {
    if (S.acc) toast('Could not check your access: ' + e.message, true);
    else { $('#main').innerHTML = '<div class="empty">Could not check your access: ' + esc(e.message) + '<br><br><button class="btn sm" type="button" id="retry">Try again</button></div>'; $('#retry').onclick = function () { location.reload(); }; }
    reveal();
  });
})();
