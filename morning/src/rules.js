/* ---------- the rules (no page code here, so they can be tested on their own) ----------
   One line per sorter for one day. "Normal" is a middle value. Quantity: the last 10 working
   days of the same kind (weekdays with weekdays, Saturdays with Saturdays, Sundays with Sundays). Rejects and speed: the last 15 working days. */
var RULE = { qty: 0.5, speed: 0.7, rejTimes: 1.5, rejPoints: 1.5, minPcs: 100, minDays: 4, minWeekend: 2, waitUntil: 10 };
function plusDays(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
function wday(d) { return new Date(d + 'T00:00:00Z').getUTCDay(); }
function kindOf(d) { var w = wday(d); return w === 0 || w === 6 ? w : 1; }          // 0 Sunday, 6 Saturday, 1 weekday
function median(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
/* reports of one sorter -> { 'YYYY-MM-DD': {sorted, rejects, rate, flags} }. Only whole days count: a report asked for
   during the day, or for one wave or order, is left out. Daily reports win over the weekly totals. */
function dayTable(reps) {
  var out = {}, rank = {};
  var put = function (day, x, r) { if (!day || (rank[day] || 0) > r) return; rank[day] = r; out[day] = x; };
  reps.forEach(function (r) {
    if (r.wave || r.order || !r.from) return;
    var made = my(r.made).day, one = !r.to || r.to === r.from;
    if (one && r.from < made) put(r.from, { sorted: +r.sorted || 0, rejects: +r.rejects || 0, rate: +r.rate || null, flags: r.flags || [] }, r.kind === 'daily' ? 3 : 2);
    else (r.days || []).forEach(function (d) { if (d.day < made) put(d.day, { sorted: +d.sorted || 0, rejects: +d.rejects || 0, rate: null, flags: [] }, 1); });
  });
  return out;
}
function my(iso) { var t = new Date(new Date(iso).getTime() + 8 * 36e5); return isNaN(t) ? { day: '', hour: 0, text: '' }
  : { day: t.toISOString().slice(0, 10), hour: t.getUTCHours(), text: t.getUTCDate() + ' ' + MON[t.getUTCMonth()] + ', ' + t.toISOString().slice(11, 16) }; }  // Malaysia time
function rejPct(x) { return x && x.sorted ? x.rejects / x.sorted * 100 : null; }
/* t = day table, day = the day to check, now = {day, hour}, pc = {up, at} of the site PC (null if unknown) */
function check(t, day, now, pc) {
  var k = kindOf(day), past = [], any = [], seen = 0, ran = 0, first = Object.keys(t).sort()[0];
  for (var i = 1; i <= 60 && first; i++) {
    var d = plusDays(day, -i); if (d < first) break;
    var ok = t[d] && t[d].sorted > 0;
    if (ok && any.length < 15) any.push(t[d]);
    if (kindOf(d) !== k) continue;
    if (i <= 35) { seen++; if (ok) ran++; }
    if (ok && past.length < 10) past.push(t[d]);
  }
  var x = t[day] || null, why = [], notes = [], few = k === 1 ? RULE.minDays : RULE.minWeekend;
  var rates = any.filter(function (p) { return p.rate; }).map(function (p) { return p.rate; });
  var n = { sorted: past.length >= few ? median(past.map(function (p) { return p.sorted; })) : null, rej: any.length >= RULE.minDays ? median(any.map(rejPct)) : null, rate: rates.length >= RULE.minDays ? median(rates) : null };
  var res = { x: x, normal: n, days: past.length, why: why, notes: notes, rej: rejPct(x), state: 'ok' };
  if (!x || !x.sorted) {
    var latest = day === plusDays(now.day, -1), sent = !pc || my(pc.at).day > day;       // has the site PC been on since that day ended?
    if (latest && !sent) {
      if (now.hour < RULE.waitUntil) { res.state = 'wait'; why.push('Waiting for the site PC to start and send the report.'); }
      else { res.state = 'check'; why.push('No report yet. The site PC was last online ' + my(pc.at).text + '.'); }
    } else if (seen >= 2 && ran * 2 <= seen) { res.state = 'idle'; why.push('Not running. That is usual for ' + (k === 0 ? 'a Sunday' : k === 6 ? 'a Saturday' : 'this sorter') + '.'); }
    else if (seen < 2) { res.state = 'idle'; why.push('No sorting recorded.'); }
    else { res.state = 'check'; why.push('No sorting recorded. It normally runs on ' + (k === 0 ? 'Sundays' : k === 6 ? 'Saturdays' : 'weekdays') + '.'); }
    return res;
  }
  var q = n.sorted ? x.sorted / n.sorted : null;
  if (q !== null && q < RULE.qty) why.push('Quantity is ' + Math.round((1 - q) * 100) + '% below normal.');
  if (n.rej !== null && x.sorted >= RULE.minPcs && res.rej >= n.rej * RULE.rejTimes && res.rej - n.rej >= RULE.rejPoints) why.push('Rejects are ' + res.rej.toFixed(1) + '%, normally ' + n.rej.toFixed(1) + '%.');
  if (n.rate && x.rate && x.sorted >= RULE.minPcs && x.rate < n.rate * RULE.speed) why.push('Speed is ' + Math.round((1 - x.rate / n.rate) * 100) + '% below normal.');
  if (q === null) notes.push(k === 1 ? 'Not enough history yet to compare the quantity.' : 'Not enough ' + (k ? 'Saturdays' : 'Sundays') + ' yet to compare the quantity.');
  var none = (x.flags || []).filter(function (f) { return /nothing sorted/i.test(f); }).length;
  if (none) notes.push(none + (none === 1 ? ' wave was' : ' waves were') + ' planned but not sorted.');
  if (why.length) res.state = 'check';
  return res;
}
/* When at least half of the sorters did not run on a weekday it was most likely a holiday: no warning for each of them. */
function settle(rows, day) {
  var off = rows.filter(function (r) { return !r.res.x || !r.res.x.sorted; });
  if (kindOf(day) !== 1 || rows.length < 3 || off.length * 2 < rows.length || off.some(function (r) { return r.res.state === 'wait'; })) return rows;
  off.forEach(function (r) { if (/^No sorting/.test(r.res.why[0])) { r.res.state = 'idle'; r.res.why = ['Not running. Most sites were off, so it may be a holiday.']; } });
  return rows;
}
