/* The app: routes, lessons, questions, review schedule, drills, look-up, capstone and saving. */
{
const $id = i => document.getElementById(i), app = $id('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LES = UNITS.flatMap((u, ui) => u.L.map((l, li) => ({ ...l, u, ui, li }))), BY = Object.fromEntries(LES.map((l, i) => [l.id, { ...l, i }]));
const QS = {}; LES.forEach(l => l.q.forEach((q, i) => { QS[l.id + 'q' + i] = { ...q, id: l.id + 'q' + i, les: l.id }; }));
const DAY = 864e5, GAPS = [1, 2, 5, 12, 30, 75], now = () => Date.now();
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d; };

/* ---- progress: kept on this device and in the owner's own private store ---- */
const KEY = 'epc1', blank = () => ({ v: 1, reset: 0, done: {}, q: {}, dr: {}, cap: null, last: '', lastT: 0 });
let st = blank(), remote = null, ready = false, saving = false, dirty = false, timer = 0;
function clean(x) { const b = blank(); if (!x || typeof x !== 'object') return b; for (const k of ['done', 'q', 'dr']) if (x[k] && typeof x[k] === 'object') b[k] = { ...x[k] }; b.reset = +x.reset || 0; b.last = typeof x.last === 'string' ? x.last : ''; b.lastT = +x.lastT || 0; b.cap = x.cap && typeof x.cap === 'object' ? x.cap : null; return b; }
function merge(a, b) {
  a = clean(a); b = clean(b); const r = blank(); r.reset = Math.max(a.reset, b.reset);
  for (const s of [a, b]) {
    for (const k in s.done) if (s.done[k] > r.reset) r.done[k] = r.done[k] ? Math.min(r.done[k], s.done[k]) : s.done[k];
    for (const m of ['q', 'dr']) for (const k in s[m]) { const v = s[m][k]; if (v && v.t > r.reset && (!r[m][k] || v.t > r[m][k].t)) r[m][k] = v; }
    if (s.cap && s.cap.t > r.reset && (!r.cap || s.cap.t > r.cap.t)) r.cap = s.cap;
    if (s.lastT > r.reset && s.lastT > r.lastT) { r.last = s.last; r.lastT = s.lastT; }
  }
  return r;
}
const local = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }, set() { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } } };
const say = t => { $id('save').textContent = t; };
// can this browser keep anything? Private windows and strict settings may refuse.
const canKeep = () => { try { localStorage.setItem(KEY + 't', '1'); localStorage.removeItem(KEY + 't'); return true; } catch (e) { return false; } };
const here = () => say(canKeep() ? 'Saved on this device' : 'Not saving: storage is blocked');
// another tab of the same browser may have saved since; take its progress in before writing
function save() { st = merge(st, local.get()); const ok = local.set(); dirty = true; if (remote) { say('Saving'); clearTimeout(timer); timer = setTimeout(push, 500); } else say(ready ? (ok ? 'Saved on this device' : 'Not saving: storage is blocked') : 'Saving'); badge(); }
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { st = merge(st, local.get()); badge(); if (/^(learn|unit-\d+|practice)$/.test(route())) render(); } });
async function push() {
  if (!remote || !ready || saving || !dirty) return; saving = true; dirty = false;
  try { await remote.set(JSON.parse(JSON.stringify(st))); if (!dirty) say('Saved'); }
  catch (e) { dirty = true; if (e && e.code === 'unavailable') { setTimeout(push, 4000 + Math.random() * 2000); say(canKeep() ? 'Saved on this device, retrying' : 'Not saved yet, retrying'); } else { remote = null; here(); } }
  saving = false; if (dirty && remote) { clearTimeout(timer); timer = setTimeout(push, 700); }
}
async function connect() {
  const slow = setTimeout(() => { if (!ready) here(); }, 10000);
  const off = () => { clearTimeout(slow); ready = true; remote = null; here(); };
  try {
    if (!self.claude || !claude.use) return off();
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const uid = db && user ? await user.id() : null; if (!uid) return off();
    const ref = db.doc('data/users/' + uid + '/progress');
    ref.onSnapshot(snap => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      clearTimeout(slow); const theirs = snap.exists ? clean(JSON.parse(JSON.stringify(snap.data()))) : blank(), before = JSON.stringify(st), m = merge(st, theirs), first = !ready;
      st = m; local.set(); ready = true; remote = ref;
      if (JSON.stringify(canon(m)) !== JSON.stringify(canon(theirs))) { dirty = true; push(); } else say('Saved');
      if (first && route() === 'progress') render(); else if (JSON.stringify(st) !== before && (first || !/^u\d|^capstone|^practice-/.test(route()))) { if (!/^u\d/.test(route())) render(); } badge();
    }, off);
  } catch (e) { off(); }
}
const canon = o => Array.isArray(o) ? o.map(canon) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, canon(o[k])])) : o;

/* ---- backup: progress as one line of text that can be carried to another device or copy of the course ---- */
const sumOf = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h.toString(36); };
function pack() { const p = { q: {}, d: st.done, r: {}, c: st.cap, l: st.last, lt: st.lastT }; for (const k in st.q) { const v = st.q[k]; p.q[k] = [v.b, v.n, v.r, v.t, v.due]; } for (const k in st.dr) { const v = st.dr[k]; p.r[k] = [v.n, v.r, v.t]; } const b = btoa(unescape(encodeURIComponent(JSON.stringify(p)))); return `EPC1.${b.length}.${sumOf(b)}.${b}`; }
// returns a progress object with only known lessons, questions and plain numbers, or null
function unpack(text) {
  // spaces and line breaks may have crept in, and other words may stand around it, so go by the stated length
  const m = /EPC1\.(\d+)\.([a-z0-9]+)\.([A-Za-z0-9+/=]+)/.exec(String(text).replace(/\s+/g, '')); if (!m) return null; const body = m[3].slice(0, +m[1]); if (sumOf(body) !== m[2]) return null;
  try {
    const p = JSON.parse(decodeURIComponent(escape(atob(body)))), r = blank(), T = now(), n = v => Number.isFinite(v) && v >= 0, when = t => Math.min(T, Math.max(t, st.reset + 1));
    for (const k in p.d || {}) if (BY[k] && n(p.d[k])) r.done[k] = when(p.d[k]);
    for (const k in p.q || {}) { const v = p.q[k]; if (QS[k] && Array.isArray(v) && v.length === 5 && v.every(n)) r.q[k] = { b: Math.min(GAPS.length - 1, Math.floor(v[0])), n: v[1], r: Math.min(v[1], v[2]), t: when(v[3]), due: Math.min(v[4], T + 90 * DAY) }; }
    for (const k in p.r || {}) { const v = p.r[k]; if (DRILLS.some(d => d.id === k) && Array.isArray(v) && v.length === 3 && v.every(n)) r.dr[k] = { n: v[0], r: Math.min(v[0], v[1]), t: when(v[2]) }; }
    const c = p.c; if (c && typeof c === 'object' && n(c.seed) && n(c.step) && c.step <= 12 && n(c.t)) { r.cap = { seed: Math.floor(c.seed), step: Math.floor(c.step), first: Object.fromEntries(Object.entries(c.first || {}).filter(([k]) => /^\d+$/.test(k)).map(([k, v]) => [k, !!v])), t: when(c.t) }; if ('end' in c) r.cap.end = !!c.end; if (/^(formula|reason|deep|near)$/.test(c.choice)) r.cap.choice = c.choice; }
    if (BY[p.l] && n(p.lt)) { r.last = p.l; r.lastT = when(p.lt); } return r;
  } catch (e) { return null; }
}
const tally = s => [Object.keys(s.done).filter(k => BY[k]).length, Object.keys(s.q).filter(k => QS[k] && s.q[k].n).length], many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function pProgress() {
  const [l, q] = tally(st), cloud = !!remote, ok = canKeep();
  app.innerHTML = `<div class="crumb"><a href="#learn">All units</a><span>Your progress</span></div><h1 tabindex="-1">Your progress</h1><p style="margin-top:12px">${many(l, 'lesson')} finished, ${many(q, 'question')} answered.</p>
  <h2>Where it is kept</h2><p>${cloud ? 'It is saved privately with your Claude account, so it follows you to any device where you open this copy of the course.' : ok ? 'It is saved in this browser, on this device only. Another device, another browser or another copy of the course starts empty. Clearing this site’s data erases it, so keep a backup now and then.' : 'This browser is blocking storage for this site, so your progress is lost when you close the page. Allow site data or leave private browsing, or copy a backup before you go.'}</p>
  <h2>Copy a backup</h2><p>Your lessons, review history, drills and capstone as one line of text. Paste it into a note, or straight into another copy of the course.</p><div class="row"><button type="button" class="btn go" id="bk">Copy backup</button></div><p class="small" id="bks" role="status"></p><textarea class="code" id="bkt" readonly rows="3" aria-label="Your backup" hidden></textarea>
  <h2>Bring in a backup</h2><p>It is added to what is here. Nothing you have done on this device is lost.</p><textarea class="code" id="in" rows="3" aria-label="Paste a backup" placeholder="Paste a backup here" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><div class="row"><button type="button" class="btn go" id="ing">Bring it in</button></div><p id="ins" role="status"></p>
  <h2>Erase</h2><div class="row"><button type="button" class="btn" id="wipe">Erase my progress</button></div><div id="wipe2"></div>`;
  $id('bk').addEventListener('click', async () => { const t = $id('bkt'); t.hidden = false; t.value = pack(); let done = false; try { await navigator.clipboard.writeText(t.value); done = true; } catch (e) { t.focus(); t.select(); try { done = document.execCommand('copy'); } catch (e2) {} } $id('bks').textContent = done ? 'Copied. Paste it somewhere safe.' : 'Could not copy for you. Select the text below and copy it.'; });
  $id('ing').addEventListener('click', () => { const v = $id('in').value; if (!v.trim()) { $id('ins').textContent = 'Paste a backup first.'; return; } const p = unpack(v); if (!p) { $id('ins').textContent = 'That is not a complete backup. Copy the whole line, from EPC1 to the end, and try again. Nothing was changed.'; return; } st = merge(st, p); save(); const [a, b] = tally(st); render(); $id('ins').textContent = `Done. You now have ${many(a, 'lesson')} finished and ${many(b, 'question')} answered here.`; $id('ins').scrollIntoView({ block: 'center' }); });
  $id('wipe').addEventListener('click', () => { $id('wipe2').innerHTML = '<p>This erases finished lessons, review history and the capstone here. Only a backup can bring them back.</p><div class="row"><button type="button" class="btn sm" id="wy">Erase it all</button><button type="button" class="btn sm" id="wn">Keep it</button></div>'; $id('wn').onclick = () => { $id('wipe2').innerHTML = ''; }; $id('wy').onclick = () => { st = blank(); st.reset = now(); save(); render(); }; $id('wn').focus(); });
}

/* ---- review schedule ---- */
// A shown answer counts as a miss, except on a question already answered before and not due yet: looking something up should not undo its schedule.
function grade(id, ok, shown) { const p = st.q[id] || { b: 0, n: 0, r: 0 }; if (shown && p.n && p.due > now()) return 'This does not change when the question comes back.'; const b = ok ? Math.min(GAPS.length - 1, p.n ? p.b + 1 : 1) : 0; st.q[id] = { b, n: p.n + 1, r: p.r + (ok ? 1 : 0), t: now(), due: today0() + GAPS[b] * DAY }; save(); return 'A shown answer counts as a miss, so this one comes back tomorrow.'; }
const dueList = () => Object.keys(st.q).filter(k => QS[k] && st.q[k].due <= now()).sort((a, b) => st.q[a].due - st.q[b].due);
function badge() { const n = dueList().length, b = $id('due'); b.hidden = !n; b.textContent = n; b.setAttribute('aria-label', n + (n === 1 ? ' question due' : ' questions due')); }

/* ---- text and blocks ---- */
const rich = s => String(s).replace(/\[\[([a-z0-9]+)\|([^\]]+)\]\]/g, (_, k, t) => { if (!GL[k]) throw new Error('term ' + k); return `<button type="button" class="term" data-term="${k}">${t}</button>`; });
const isNum = c => /^[−+$]?[\d$][\d,.%$KM]*$/.test(String(c));
const table = (r, cls = '') => `<div class="scroll"><table class="${cls}"><thead><tr>${r[0].map((c, i) => `<th${i && r.slice(1).every(x => isNum(x[i])) ? ' class="n"' : ''}>${c}</th>`).join('')}</tr></thead><tbody>${r.slice(1).map(x => `<tr>${x.map((c, i) => `<td${i && isNum(c) ? ' class="n"' : ''}>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const calc = rows => `<div class="calc">${rows.map(r => `<div${r[3] ? ' class="k"' : ''}>${rich(r[0])}<b>${r[1]}</b>${r[2] ? `<span>${rich(r[2])}</span>` : ''}</div>`).join('')}</div>`;
function block(b) {
  if (typeof b === 'string') return /^<(ul|ol|p|div|h3)/.test(b) ? rich(b) : `<p>${rich(b)}</p>`;
  if (b.h) return `<h2>${b.h}</h2>`; if (b.calc) return calc(b.calc); if (b.w) return `<section class="wg" data-w="${b.w}"></section>`;
  if (b.note) return `<div class="note"><b>${b.note}</b><p>${rich(b.x)}</p></div>`; if (b.vary) return `<div class="note"><b>Varies by carrier</b><p>${rich(b.vary)}</p></div>`;
  if (b.lab) return `<section class="sqlab" data-lab="${b.lab}"></section>`; if (b.sql) return `<pre tabindex="0" aria-label="Example query"><code>${esc(b.sql)}</code></pre>`; if (b.tbl) return table(b.tbl); if (b.html) return b.html; throw new Error('block');
}
const srcs = a => a && a.length ? `<div class="srcs"><b>Sources</b><ul>${a.map(k => { if (!SRC[k]) throw new Error('src ' + k); return `<li><a href="${SRC[k][1]}" target="_blank" rel="noopener">${SRC[k][0]}</a></li>`; }).join('')}</ul></div>` : '';

/* ---- interactives ---- */
const wstate = {};
function mount(el) {
  const k = el.dataset.w, w = W[k]; if (!w) throw new Error('widget ' + k); const s = wstate[k] ||= Object.fromEntries(w.c.map(c => [c.id, c.v]));
  el.innerHTML = `<h3>${w.t}</h3><p>${w.d}</p><div class="wv"></div>${w.c.map(c => c.opts ? `<div class="ctl"><label id="l-${k}-${c.id}">${c.l}</label><div class="seg" role="group" aria-labelledby="l-${k}-${c.id}">${c.opts.map(o => `<button type="button" data-c="${c.id}" data-v="${o[0]}" aria-pressed="${s[c.id] === o[0]}">${o[1]}</button>`).join('')}</div></div>`
    : `<div class="ctl"><label for="w-${k}-${c.id}"><span>${c.l}</span><output id="o-${k}-${c.id}">${c.f(s[c.id])}</output></label><input type="range" id="w-${k}-${c.id}" min="${c.min}" max="${c.max}" step="${c.s}" value="${s[c.id]}"></div>`).join('')}`;
  const view = el.querySelector('.wv'), draw = () => { view.innerHTML = w.v(s, Math.max(240, Math.floor(view.clientWidth || 320))); };
  w.c.forEach(c => { if (c.opts) el.querySelectorAll(`[data-c="${c.id}"]`).forEach((b, i) => b.addEventListener('click', () => { s[c.id] = c.opts[i][0]; el.querySelectorAll(`[data-c="${c.id}"]`).forEach((x, j) => x.setAttribute('aria-pressed', j === i)); draw(); }));
    else $id(`w-${k}-${c.id}`).addEventListener('input', e => { s[c.id] = +e.target.value; $id(`o-${k}-${c.id}`).textContent = c.f(s[c.id]); draw(); }); });
  draw(); if (self.ResizeObserver) { let last = view.clientWidth; const ro = new ResizeObserver(() => { if (Math.abs(view.clientWidth - last) > 4) { last = view.clientWidth; draw(); } }); ro.observe(view); }
}

const labs = l => app.querySelectorAll('[data-lab]').forEach(el => mountLab(el, esc, l.b.find(b => b.lab === el.dataset.lab).sql));

/* ---- questions ---- */
function parse(t) { t = String(t).trim().replace(/[$,%\s]/g, '').replace(/−/g, '-'); const m = /^(-?\d*\.?\d+)([kmKM]?)$/.exec(t); return m ? +m[1] * ({ k: 1e3, m: 1e6 }[m[2].toLowerCase()] || 1) : NaN; }
const near = (v, a, tol) => Math.abs(v - a) <= Math.max(Math.abs(a) * tol, 1e-9) + (Math.abs(a) >= 20 ? .5 : tol < .003 ? .0006 : .005);
const show = (a, u) => u === '$' ? C.$(a, Math.abs(a) < 2000 && Math.abs(a - Math.round(a)) > .004 ? 2 : 0) : u === '%' ? C.N(a, 1) + '%' : C.N(a, Math.abs(a - Math.round(a)) > .0005 ? (Math.abs(a) < 10 ? 3 : 1) : 0);
let qn = 0;
// q: question. cb(ok, shown) is called once, with whether the first try was right and whether the answer was shown instead of tried; it may return a line to add.
function ask(host, q, o = {}) {
  const el = document.createElement('section'); el.className = 'q' + (o.try ? ' try' : ''); host.append(el); const id = 'n' + (++qn), num = q.num != null; let first = true;
  const lab = o.lab ? `<p class="lab">${o.lab}</p>` : '', foot = '<div class="why" role="status" tabindex="-1" hidden></div><div class="row rv"><button type="button" class="btn sm rev">Show the answer</button></div>';
  const say1 = (w, h) => { w.hidden = false; w.innerHTML = h; }, count = (ok, shown) => { if (!first) return ''; first = false; const t = o.cb && o.cb(ok, shown); return shown && t ? `<p class="small">${t}</p>` : ''; };
  const close = shown => { el.querySelector('.rv').remove(); if (shown) el.querySelector('.why').focus({ preventScroll: true }); o.fin && o.fin(shown); };
  if (!num) {
    const r = C.rng([...q.q].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) + (o.salt || 0)), opts = q.o.map(x => [r(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), right = opts.find(y => y[2]);
    el.innerHTML = `${lab}<p class="ask" id="${id}">${rich(q.q)}</p><div role="group" aria-labelledby="${id}">${opts.map((x, i) => `<button type="button" class="opt" data-i="${i}">${x[0]}</button>`).join('')}</div>${foot}`;
    const w = el.querySelector('.why'), all = el.querySelectorAll('.opt');
    const lock = () => all.forEach((y, j) => { y.disabled = true; if (opts[j][2]) y.classList.add('ok'); });
    const others = (open, skip) => { const a = opts.filter(x => !x[2] && x !== skip); return a.length ? `<details class="oth"${open ? ' open' : ''}><summary>Why not the others</summary><ul>${a.map(x => `<li><b>${x[0]}</b><span>${rich(x[1])}</span></li>`).join('')}</ul></details>` : ''; };
    const answer = `<p><b>Answer:</b> ${right[0]}</p><p>${rich(right[1])}</p>`;
    all.forEach(b => b.addEventListener('click', () => {
      const x = opts[+b.dataset.i], ok = !!x[2]; b.classList.add(ok ? 'ok' : 'no'); count(ok);
      if (ok) { lock(); say1(w, `<p><b class="g">✓ Right.</b> ${rich(x[1])}</p>${others(false)}`); return close(); }
      const no = `<p><b class="x">✗ Not quite.</b> ${rich(x[1])}</p>`;
      if (o.try) { lock(); say1(w, no + answer + others(false, x)); return close(); }
      b.disabled = true; say1(w, no + '<p>Try another answer, or show it.</p>');
    }));
    el.querySelector('.rev').addEventListener('click', () => { const t = count(false, true); lock(); say1(w, answer + others(true) + t); close(true); });
  } else {
    const tol = q.tol ?? .004;
    el.innerHTML = `${lab}<p class="ask" id="${id}">${rich(q.q)}</p><form class="num"><label>${q.u === '$' ? '<span aria-hidden="true">$</span>' : ''}<input id="${id}i" type="text" inputmode="decimal" autocomplete="off" aria-labelledby="${id}" value="${esc(o.val || '')}">${q.u === '%' ? '<span aria-hidden="true">%</span>' : ''}</label><button class="btn go">Check</button></form>${foot}`;
    const inp = el.querySelector('input'), w = el.querySelector('.why');
    const reveal = (lead, shown, t = '') => { inp.readOnly = true; el.querySelector('form button').hidden = true; say1(w, `<p>${lead} <b>${show(q.num, q.u)}</b></p><p>${rich(q.how)}</p><p>${rich(q.why)}</p>${t}`); close(shown); };
    el.querySelector('form').addEventListener('submit', e => {
      e.preventDefault(); if (inp.readOnly) return; const v = parse(inp.value); if (isNaN(v)) return say1(w, '<p>Enter a number, such as 450 or 5.4M.</p>');
      const ok = near(v, q.num, tol) || v === parse(show(q.num, q.u)); // the answer as the page itself writes it is right too
      count(ok); if (ok) return reveal('<b class="g">✓ Right.</b> The answer is');
      const t = (q.traps || []).find(x => near(v, x[0], Math.max(tol, .004)));
      say1(w, `<p><b class="x">✗ Not quite.</b> ${t ? rich(t[1]) : v > q.num ? 'Your number is too high.' : 'Your number is too low.'}</p><p>Try again, or show the answer.</p>`);
    });
    el.querySelector('.rev').addEventListener('click', () => reveal('<b>Answer:</b>', true, count(false, true)));
  }
  return el;
}

/* ---- pages ---- */
const route = () => decodeURIComponent(location.hash.slice(1)) || 'learn';
const uDone = u => u.L.filter(l => st.done[l.id]).length;
const nextUp = () => { const l = BY[st.last]; if (l && !st.done[l.id]) return l; const from = l ? l.i : -1; return LES.slice(from + 1).find(x => !st.done[x.id]) || LES.find(x => !st.done[x.id]); };
function map() { // the example group's rate, each step linked to its unit
  const r = C.ren, u = n => UNITS[n - 1], row = (l, n, v) => ({ l, ...v, href: '#unit-' + n, todo: !u(n) || uDone(u(n)) < u(n).L.length });
  return VIZ.wf([row('Paid claims', 2, { t: r.paid }), row('Not yet paid', 3, { d: r.inc - r.paid }), row('Large claims out', 4, { d: -r.out }), row('Pooling charge', 4, { d: 30 }), row('Trend', 5, { d: r.tre - r.pooled }), row('Blend with manual', 7, { d: r.bl - r.proj }), row('Retention', 8, { d: r.prem - r.bl }), row('Premium', 8, { t: r.prem })]);
}
function pLearn(open) {
  const n = Object.keys(st.done).filter(k => BY[k]).length, nx = nextUp(), cur = open || (nx ? nx.ui + 1 : 0);
  app.innerHTML = `<div class="hero"><h1>From claims to a quote</h1><p>${n ? `You have finished ${n} of ${LES.length} lessons.` : `${LES.length} short lessons, then you price a prospect yourself.`}</p><div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${LES.length}" aria-valuenow="${n}" aria-label="Lessons finished"><i style="width:${(n / LES.length * 100).toFixed(1)}%"></i></div>
  <div class="row">${nx ? `<a class="btn" href="#${nx.id}">${n || st.last ? 'Continue' : 'Start'}: ${nx.t}</a>` : `<a class="btn" href="#capstone">Go to the capstone</a>`}</div></div>
  <h2>The rate you will learn to build</h2><p class="small">A made-up group of 1,000 members, in dollars per member per month. Each step is taught in its own unit, and turns solid when you finish it.</p>${map()}
  <h2>Units</h2>${UNITS.map((u, i) => { const d = uDone(u), all = d === u.L.length; return `<details class="unit${all ? ' done' : ''}" id="unit-${i + 1}"${cur === i + 1 ? ' open' : ''}><summary><span class="n" aria-hidden="true">${i + 1}</span><span><strong>${u.t}</strong><span>${u.d}</span></span><span class="c">${all ? '✓ ' : ''}${d}/${u.L.length}</span></summary><ul class="les">${u.L.map(l => `<li><a href="#${l.id}"><span class="tick${st.done[l.id] ? ' done' : ''}">${st.done[l.id] ? '✓' : ''}</span><span>${l.t}${st.done[l.id] ? '<span hidden> (finished)</span>' : ''}</span></a></li>`).join('')}</ul></details>`; }).join('')}
  <h2>Capstone</h2><p>Price Juniper Ridge Foods, a made-up prospect, from the broker’s packet to a quote. Best after unit 9, open any time.</p><div class="row"><a class="btn go" href="#capstone">${st.cap && !st.cap.end ? 'Continue the capstone' : st.cap ? 'Open the capstone' : 'Start the capstone'}</a></div>
  <div class="end small"><p>Every group and number in the examples is invented. Methods are common industry practice, not any one carrier’s. Rules and market figures were checked in December 2026.</p><p><a href="#progress">Back up, move or erase your progress</a></p></div>`;
}
function pLesson(l) {
  st.last = l.id; st.lastT = now(); save(); const nx = LES[l.i + 1], pv = LES[l.i - 1];
  app.innerHTML = `<div class="crumb"><a href="#unit-${l.ui + 1}">Unit ${l.ui + 1}: ${l.u.t}</a><span>${l.li + 1} of ${l.u.L.length}</span></div><h1 tabindex="-1">${l.t}</h1><div id="try"></div><div id="body">${l.b.map(block).join('')}</div><h2>Check yourself</h2><div id="chk"></div>${srcs(l.s)}
  <div class="end"><p class="small" id="left" role="status"></p><div class="row"><button type="button" class="btn go" id="fin">${nx ? 'Finish and go on' : 'Finish the last lesson'}</button>${pv ? `<a class="btn" href="#${pv.id}">Previous</a>` : ''}</div>${nx ? `<p class="small">Next: ${nx.t}</p>` : ''}</div>`;
  ask($id('try'), l.try, { try: 1, lab: 'Try this first' });
  app.querySelectorAll('[data-w]').forEach(mount); labs(l); let left = l.q.length;
  const tell = () => { $id('left').textContent = left ? `${left} question${left > 1 ? 's' : ''} still open. You can finish anyway and meet ${left > 1 ? 'them' : 'it'} in Practice.` : 'All questions done. They come back in Practice when you are due to see them.'; }; tell();
  const seen = new Set(); l.q.forEach((q, i) => { const id = l.id + 'q' + i; ask($id('chk'), q, { lab: `Question ${i + 1} of ${l.q.length}`, cb: (ok, shown) => { seen.add(id); return grade(id, ok, shown); }, fin: () => { left--; tell(); } }); });
  $id('fin').addEventListener('click', () => { l.q.forEach((q, i) => { const id = l.id + 'q' + i; if (!seen.has(id) && !st.q[id]) st.q[id] = { b: 0, n: 0, r: 0, t: now(), due: today0() }; }); st.done[l.id] ||= now(); if (nx) { st.last = nx.id; st.lastT = now(); } save(); go(nx && nx.ui === l.ui ? nx.id : 'unit-' + (nx ? nx.ui + 1 : l.ui + 1)); });
}
function pPractice() {
  const due = dueList().length, seen = Object.keys(st.q).filter(k => QS[k] && st.q[k].n), soon = Object.keys(st.q).filter(k => QS[k]).map(k => st.q[k].due).filter(d => d > now()).sort()[0];
  const weak = UNITS.map((u, i) => { const ks = seen.filter(k => BY[QS[k].les].ui === i), n = C.sum(ks.map(k => st.q[k].n)), r = C.sum(ks.map(k => st.q[k].r)); return { i, u, n, p: n ? r / n : null }; }).filter(x => x.n);
  app.innerHTML = `<h1 tabindex="-1">Practice</h1><p style="margin-top:12px">Questions from finished lessons come back after 1, 2, 5, 12, 30 and 75 days. A miss, or an answer you had to show, brings one back the next day.</p>
  <h2>Review</h2>${due ? `<p>${due} question${due > 1 ? 's are' : ' is'} due.</p><div class="row"><a class="btn go" href="#practice-review">Review ${Math.min(due, 10)} now</a></div>` : `<p>${seen.length ? `Nothing is due.${soon ? ` The next one comes back ${new Date(soon).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}.` : ''}` : 'Finish a lesson and its questions will come back here.'}</p>${seen.length ? '<div class="row"><a class="btn" href="#practice-extra">Practice 10 anyway</a></div>' : ''}`}
  <h2>Drills with fresh numbers</h2><p>The calculations you will meet most, with new numbers every time.</p><div class="row"><a class="btn go" href="#practice-mixed">Mixed set of 8</a></div>
  <ul class="les" style="padding-left:0">${DRILLS.map(d => { const s = st.dr[d.id]; return `<li><a href="#practice-${d.id}"><span style="flex:1">${d.t}</span><span class="small">${s ? `${s.r} of ${s.n} right` : 'Not tried'}</span></a></li>`; }).join('')}</ul>
  ${weak.length ? `<h2>How each unit is going</h2>${VIZ.hb(weak.map(x => ({ l: x.u.t, v: x.p, t: C.P(x.p, 0) })), { max: 1 })}<p class="small">Share of first tries that were right, lessons and review together.</p>` : ''}`;
}
function session(title, items, again) { // items: {q, les, done(ok, shown)}; again: what happens to misses
  let i = 0, right = 0, seen = 0;
  const step = () => {
    if (i >= items.length) { app.innerHTML = `<h1 tabindex="-1">${right} of ${items.length} right</h1><p style="margin-top:12px">${right === items.length ? 'A clean set.' : `${seen ? `You had ${many(seen, 'answer')} shown. ` : ''}${again || 'Go again for new numbers.'}`}</p><div class="row"><a class="btn go" href="#practice">Back to Practice</a><button type="button" class="btn" id="again">Go again</button></div>`; $id('again').onclick = render; top0(); return; }
    const it = items[i]; app.innerHTML = `<div class="crumb"><a href="#practice">Practice</a><span>${i + 1} of ${items.length}</span></div><h1 tabindex="-1">${title}</h1><div id="one"></div><div class="row"><button type="button" class="btn go" id="nx" hidden>${i + 1 < items.length ? 'Next' : 'See the result'}</button><a class="btn" href="#${it.les}">Open the lesson</a></div>`;
    ask($id('one'), it.q, { salt: i + 1 + new Date().getDate(), cb: (ok, shown) => { if (ok) right++; if (shown) seen++; return it.done(ok, shown); }, fin: shown => { $id('nx').hidden = false; if (!shown) $id('nx').focus({ preventScroll: true }); } }); $id('nx').onclick = () => { i++; step(); }; top0();
  }; step();
}
const drillQ = (d, seed) => { const g = d.gen(C.rng(seed)); return { q: g.q, num: g.a, u: g.u, tol: g.tol, how: g.how, why: d.why, traps: g.traps }; };
function pSession(kind) {
  const seed = now() % 1e9, r = C.rng(seed), shuf = a => a.map(x => [r(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const qi = ks => ks.map(k => ({ q: QS[k], les: QS[k].les, done: (ok, shown) => grade(k, ok, shown) })), di = (d, i) => ({ q: drillQ(d, seed + i * 977), les: d.les, done: ok => { const p = st.dr[d.id] || { n: 0, r: 0 }; st.dr[d.id] = { n: p.n + 1, r: p.r + (ok ? 1 : 0), t: now() }; save(); return 'A shown answer does not count as right.'; } });
  if (kind === 'review') { const a = dueList().slice(0, 10); return a.length ? session('Review', qi(shuf(a)), 'The ones you missed come back tomorrow.') : go('practice'); }
  if (kind === 'extra') { const a = shuf(Object.keys(st.q).filter(k => QS[k])).slice(0, 10); return a.length ? session('Extra practice', qi(a), 'The ones you missed come back tomorrow.') : go('practice'); }
  if (kind === 'mixed') return session('Mixed drills', shuf(DRILLS).slice(0, 8).map(di));
  const d = DRILLS.find(x => x.id === kind); return d ? session(d.t, [0, 1, 2, 3, 4].map(i => di(d, i))) : go('practice');
}
function pLookup() {
  const T = Object.entries(GL).sort((a, b) => a[1][0].localeCompare(b[1][0]));
  app.innerHTML = `<h1 tabindex="-1">Look up</h1><input class="find" id="find" type="search" placeholder="Search terms, formulas, figures" aria-label="Search terms, formulas and figures" autocomplete="off"><p class="small" id="cnt" role="status"></p>
  <div data-g><h2>Terms</h2>${T.map(([k, g]) => `<details class="gl" data-s="${esc((g[0] + ' ' + (g[3] || '') + ' ' + g[1]).toLowerCase())}" data-n="${esc((g[0] + ' ' + (g[3] || '')).toLowerCase())}"><summary>${g[0]}</summary><p>${g[1]}</p><p><a href="#${g[2]}">Lesson: ${BY[g[2]] ? BY[g[2]].t : ''}</a></p></details>`).join('')}</div>
  <div data-g><h2>Formulas</h2>${FML.map(f => `<div class="gl" data-s="${esc((f[0] + ' ' + f[1] + ' formula').toLowerCase())}"><h3>${f[0]}</h3><p class="fml">${f[1]}</p><p class="small"><a href="#${f[2]}">Lesson: ${BY[f[2]] ? BY[f[2]].t : ''}</a></p></div>`).join('')}</div>
  <div data-g><h2>Rules and market figures</h2><p class="small">These change. Check the source before you rely on one.</p>${FIG.map(f => `<div class="gl" data-s="${esc((f[0] + ' ' + f[1]).toLowerCase())}"><h3>${f[0]}</h3><p>${f[1]}</p><p class="small">${f[2]}. ${f[3].map(s => `<a href="${SRC[s][1]}" target="_blank" rel="noopener">${SRC[s][0]}</a>`).join('; ')}</p></div>`).join('')}</div>
  <div data-g><h2>All sources</h2><ul class="srcs">${Object.values(SRC).map(s => `<li data-s="${esc(s[0].toLowerCase())}"><a href="${s[1]}" target="_blank" rel="noopener">${s[0]}</a></li>`).join('')}</ul></div>`;
  $id('find').addEventListener('input', e => { const ws = e.target.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0; app.querySelectorAll('[data-s]').forEach(x => { const ok = ws.every(w => x.dataset.s.includes(w)); x.hidden = !ok; if (ok) n++; if (x.tagName === 'DETAILS') x.open = ok && ws.length > 0 && ws.every(w => x.dataset.n.includes(w)); }); app.querySelectorAll('[data-g]').forEach(g => { g.hidden = ![...g.querySelectorAll('[data-s]')].some(x => !x.hidden); }); $id('cnt').textContent = ws.length ? (n ? `${n} match${n > 1 ? 'es' : ''}` : 'Nothing matches. Try a shorter word.') : ''; });
}

/* ---- term sheet ---- */
let back = null;
function sheet(k, from) { const g = GL[k]; back = from; $id('sheet').innerHTML = `<h2 id="sheet-t">${g[0]}</h2><p>${g[1]}</p><div class="row"><button type="button" class="btn go sm" id="cl">Close</button>${route() !== g[2] ? `<a class="btn sm" href="#${g[2]}">Go to its lesson</a>` : ''}</div>`; $id('shade').hidden = false; $id('cl').onclick = shut; $id('cl').focus(); }
function shut() { if ($id('shade').hidden) return; $id('shade').hidden = true; if (back && back.isConnected) back.focus(); back = null; }
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-term]'); if (t) sheet(t.dataset.term, t); else if (e.target === $id('shade')) shut(); });
document.addEventListener('keydown', e => { if ($id('shade').hidden) return; if (e.key === 'Escape') shut(); if (e.key === 'Tab') { const f = [...$id('sheet').querySelectorAll('button,a')], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); } });

/* ---- routing ---- */
const go = h => { if (route() === h) render(); else location.hash = h; };
const top0 = () => { try { scrollTo(0, 0); } catch (e) {} const h = app.querySelector('h1[tabindex]'); if (h) h.focus({ preventScroll: true }); };
function render() {
  shut(); const r = route(), l = BY[r], um = /^unit-(\d+)$/.exec(r), tab = r.startsWith('practice') ? 'practice' : r === 'lookup' ? 'lookup' : 'learn';
  for (const t of ['learn', 'practice', 'lookup']) { const a = $id('tab-' + t); if (t === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  if (l) pLesson(l); else if (r === 'practice') pPractice(); else if (r.startsWith('practice-')) return pSession(r.slice(9)); else if (r === 'lookup') pLookup(); else if (r === 'progress') pProgress(); else if (r === 'capstone' && self.pCapstone) pCapstone({ app, $id, st: () => st, save, ask, block, calc, table, now, rich, top0, render }); else pLearn(um ? +um[1] : 0);
  top0(); if (um && $id(r)) $id(r).scrollIntoView();
}
addEventListener('hashchange', render);
// when a new version replaces the page, keep numbers that were typed but not yet checked
const boxes = () => [...app.querySelectorAll('.num input')];
document.addEventListener('input', () => { try { self.claude?.hot?.snapshot(() => ({ r: route(), v: boxes().map(b => b.value), s: labState[route()] })); } catch (e) {} });
const restore = d => { if (d && d.r === route() && Array.isArray(d.v)) boxes().forEach((b, i) => { if (!b.value && typeof d.v[i] === 'string') b.value = d.v[i]; }); if (d && d.s && d.r === route() && LAB[d.r] && typeof d.s.sql === 'string') { labState[d.r] = d.s; const h = app.querySelector('[data-lab]'), c = h.cloneNode(false); h.replaceWith(c); labs(BY[d.r]); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) push(); });
st = merge(local.get(), null); render(); badge(); connect();
try { self.claude?.hot?.ready?.(restore); } catch (e) {}
}
