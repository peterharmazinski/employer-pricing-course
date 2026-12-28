// runs every query in the course, and every "thing to try", with the real engine. "node tests/lab.js write" stores the example outputs; plain "node tests/lab.js" checks them.
const run = require('./run'), fs = require('fs'), vm = require('vm'), path = require('path'), D = run.D;
const { LAB, SQLRUN } = require(D + 'lab.js'), ctx = { UNITS: [] }; vm.createContext(ctx);
vm.runInContext(['calc.js', 'widgets.js', 'units-1.js', 'units-2.js', 'units-3.js', 'units-4.js', 'units-5.js'].map(f => fs.readFileSync(D + f, 'utf8')).join('\n').replace(/^const UNITS/m, 'var UNITS') + ';globalThis.UU=UNITS', ctx);
const Q = {}; ctx.UU.forEach(u => u.L.forEach(l => l.b.forEach(b => { if (b.lab) Q[b.lab] = b.sql; if (b.sql && !b.lab) throw new Error('query without rows ' + l.id); if (b.lab && b.lab !== l.id) throw new Error('lab id ' + l.id); })));
module.exports = { LAB, Q, SQLRUN };
if (require.main === module) require(D + 'sqljs-1.17.0.js')({ useOldExtensionFunctions: false }).then(SQL => {
  const out = {}; for (const id in LAB) { const L = LAB[id]; out[id] = [{}, ...L.alt].map(a => { const { c, r } = SQLRUN.run(SQL, L, a.q ? a.q(Q[id]) : Q[id], { ...L.p, ...a.p }); return { c, r }; }); }
  if (Object.keys(Q).sort().join() !== Object.keys(LAB).sort().join()) throw new Error('lessons and rows differ');
  const f = D + 'lab-out.js', txt = '/* Written by tests/lab.js from real runs. Do not edit by hand. */\nconst LAB_OUT = {\n' + Object.entries(out).map(([k, v]) => `  '${k}': ${JSON.stringify(v)}`).join(',\n') + '\n};\n';
  if (process.argv[2] === 'write') { fs.writeFileSync(f, txt); console.log('written'); } else { const ok = fs.readFileSync(f, 'utf8') === txt; console.log(ok ? 'outputs match' : 'FAIL outputs differ'); if (!ok) process.exitCode = 1; }
  if (process.argv[2]) for (const id in out) out[id].forEach((o, i) => { console.log('\n' + id, i ? LAB[id].alt[i - 1].l + ' :: ' + LAB[id].alt[i - 1].say : 'lesson query'); console.log(o.c.join(' | ')); o.r.forEach(r => console.log(r.join(' | '))); });
});
