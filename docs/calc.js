/* Every number the app shows as an example or an answer is computed here or from here. */
const C = (() => {
  const N = (v, d = 0) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const $ = (v, d = 0) => (v < 0 ? '−$' : '$') + N(Math.abs(v), d);
  const $m = (v, d = 2) => '$' + N(v / 1e6, d) + 'M';
  const $k = v => (v < 0 ? '−$' : '$') + N(Math.abs(v) / 1e3) + 'K';
  const P = (v, d = 1) => (v < 0 ? '−' : '') + N(Math.abs(v) * 100 + 1e-9, d) + '%';
  const S = (v, f) => (v >= 0 ? '+' : '−') + f(Math.abs(v));
  const sum = a => a.reduce((x, y) => x + y, 0);
  // small seeded generator, so simulations and drills can be repeated and tested
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const gauss = r => { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };

  const trendF = (t, m) => Math.pow(1 + t, m / 12);
  const zSqrt = (n, full) => Math.min(1, Math.sqrt(n / full));
  const zBuhl = (n, k) => n / (n + k);
  // the rate build used by the renewal and presale examples 
  function build(v) {
    const mm = v.mem * 12, paid = v.paid / mm, inc = paid / v.cf;
    const out = Math.min(Math.max(0, v.lc - v.pp) / mm, inc);
    const cap = inc - out, pooled = cap + v.pc, tf = trendF(v.tr, v.tm);
    const tre = pooled * tf, proj = tre * (v.plan ?? 1) * (v.demo ?? 1);
    const zr = zSqrt(mm, v.full), z = Math.min(zr, v.cap ?? 1);
    const bl = z * proj + (1 - z) * v.man, prem = bl / (1 - v.ret);
    return { mm, paid, inc, out, cap, pooled, tf, tre, proj, zr, z, bl, prem, chg: prem / v.cur - 1, ibnr: v.paid / v.cf - v.paid };
  }
  // illustrative pooling charge by pooling point, anchored at $30 for $250K
  const poolCharge = pt => 30 * Math.pow(250000 / pt, .82);
  const REN = { mem: 1000, paid: 5130000, cf: .95, lc: 850000, pp: 250000, pc: 30, tr: .08, tm: 15, man: 500, full: 24000, ret: .15, cur: 520 };
  const PRE = { mem: 1300, paid: 6900000, cf: .93, lc: 600000, pp: 250000, pc: 30, tr: .08, tm: 18, man: 510, full: 24000, cap: .5, ret: .15, cur: 575 };
  const ren = build(REN), pre = build(PRE);

  // payment pattern: share of a month's claims paid by the end of each lag month (illustrative)
  const LAG = [.40, .72, .86, .92, .95, .97, .98, .985, .99, .995, .998, 1];
  const cfAt = l => l < 0 ? 0 : LAG[Math.min(l, 11)];
  // overall completion factor for 12 equal incurred months with r months of runout
  const cfYear = r => sum(Array.from({ length: 12 }, (_, i) => cfAt(11 - i + r))) / 12;

  // one member's year under a plan: deductible, then coinsurance (member share), then out-of-pocket maximum
  function adjudicate(allowed, p) {
    const d = Math.min(allowed, p.ded), c = (allowed - d) * p.coins;
    const mem = Math.min(d + c, p.oop, allowed);
    return { mem, plan: allowed - mem };
  }
  // ten people who together stand in for a population (illustrative)
  const POP = [0, 150, 400, 900, 1500, 2600, 4200, 7500, 14000, 38750];
  function av(p) { const a = sum(POP), pl = sum(POP.map(x => adjudicate(x, p).plan)); return { allowed: a, plan: pl, av: pl / a }; }

  const excess = (claims, pt) => sum(claims.map(c => Math.max(0, c - pt)));
  const months = (a, b) => (b.y - a.y) * 12 + (b.m - a.m);
  function weekdays(y, m) { let n = 0; const d = new Date(Date.UTC(y, m - 1, 1)); while (d.getUTCMonth() === m - 1) { const w = d.getUTCDay(); if (w && w < 6) n++; d.setUTCDate(d.getUTCDate() + 1); } return n; }

  // composite rate -> tier rates: solve the employee-only rate so total premium is unchanged
  function tiers(pepm, counts, ratios) { const n = sum(counts), w = sum(counts.map((c, i) => c * ratios[i])); const base = pepm * n / w; return { base, rates: ratios.map(r => r * base), avg: w / n }; }

  // simulated yearly claims for a group: many small claims plus rare large ones (illustrative)
  function simYear(r, members, mean = 5400) {
    let t = 0;
    const small = mean * .72, sd = small * 1.6;
    t += members * small + Math.sqrt(members) * sd * gauss(r);
    let lam = members * .008, L = Math.exp(-Math.min(lam, 500)), k = 0, p = 1;
    if (lam < 40) { do { k++; p *= r(); } while (p > L); k--; } else k = Math.max(0, Math.round(lam + Math.sqrt(lam) * gauss(r)));
    for (let i = 0; i < k; i++) t += Math.min(2.5e6, 75000 * Math.pow(1 - r(), -1 / 1.65)); // Pareto, mean near 189K
    return Math.max(0, t) / members / 12;
  }
  // winner's curse: every carrier estimates the same true cost with error; the lowest quote wins
  function curse(nCar, err, seed = 7, trials = 4000) { const r = rng(seed); let s = 0; for (let i = 0; i < trials; i++) { let lo = 9; for (let j = 0; j < nCar; j++) lo = Math.min(lo, 1 + err * gauss(r)); s += lo; } return s / trials - 1; }

  return { N, $, $m, $k, P, S, sum, rng, gauss, trendF, zSqrt, zBuhl, build, REN, PRE, ren, pre, LAG, cfAt, cfYear, adjudicate, POP, av, excess, poolCharge, months, weekdays, tiers, simYear, curse };
})();

/* ---------- Capstone: a made-up presale prospect. seed 0 is the standard case; other seeds change the numbers. ---------- */
const CAP = (() => {
  const { sum, rng, build, trendF, zSqrt } = C;
  const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function make(seed = 0) {
    const r = rng(seed * 7919 + 11), pick = a => a[Math.floor(r() * a.length)], z = seed === 0;
    const g = {
      seed, ee: z ? 840 : 10 * Math.round(50 + r() * 80), ratio: z ? 2.25 : pick([2.0, 2.1, 2.25, 2.3]),
      cf: z ? .95 : pick([.94, .95, .96]), pp: z ? 200000 : pick([150000, 200000, 250000]), pc: z ? 36 : pick([32, 36, 40]),
      reb: z ? 24 : pick([18, 22, 24, 28]), tr: z ? .085 : pick([.07, .075, .08, .085, .09]), lead: z ? 5 : pick([4, 5, 6]),
      planOld: z ? .85 : pick([.84, .85, .86]), planNew: z ? .81 : pick([.80, .81, .82]),
      base: z ? 548 : 5 * Math.round(104 + r() * 10), fAge: z ? 1.04 : pick([.97, 1.02, 1.04, 1.07]), fArea: z ? 1.05 : pick([.95, 1.02, 1.05, 1.08]), fInd: z ? .98 : pick([.98, 1, 1.03]),
      full: 24000, cap: z ? .6 : pick([.5, .6, .7]), ret: z ? .14 : pick([.125, .13, .14, .15]), incUp: z ? .11 : pick([.06, .08, .11, .13]), off: z ? 0 : pick([-.06, -.03, .02, .05, .08])
    };
    const lvl = z ? 395 : 360 + r() * 70; // medical paid PMPM level
    const season = [.93, .95, .84, .88, 1.0, .97, 1.0, 1.02, .98, 1.05, 1.0, 1.04];
    // experience: Nov 2025 to Oct 2026, claims incurred in the period and paid through Nov 30, 2026
    g.rows = season.map((s, i) => {
      const m = (10 + i) % 12, y = 2025 + (10 + i >= 12 ? 1 : 0), subs = Math.round(g.ee * (.972 + i * .0028));
      const late = i === 11 ? .66 : i === 10 ? .82 : i === 9 ? .9 : i === 8 ? .95 : 1;
      return { label: MN[m] + ' ' + String(y).slice(2), subs, med: 1000 * Math.round(subs * g.ratio * lvl * s * late * (1 + .03 * (r() - .5)) / 1000), rx: 1000 * Math.round(subs * g.ratio * 118 * (.97 + .005 * i) / 1000) };
    });
    // a lower pooling point always comes with a higher charge
    if (!z) g.pc = { 150000: 46, 200000: 36, 250000: 30 }[g.pp] + (g.pc - 36) / 2;
    g.lcc = z ? [612000, 341000, 128000] : [1000 * Math.round(450 + r() * 350), 1000 * Math.round(265 + r() * 120), 1000 * Math.round(90 + r() * 50)];
    g.lnote = ['Cancer treatment, ongoing', 'Premature birth, discharged', 'Joint replacement, resolved'];
    return g;
  }
  function solve(g) {
    const a = {};
    a.submonths = sum(g.rows.map(x => x.subs)); a.mm = Math.round(a.submonths * g.ratio);
    a.paid = sum(g.rows.map(x => x.med + x.rx)); a.paidPm = a.paid / a.mm;
    a.inc = a.paidPm / g.cf;
    a.exc = sum(g.lcc.map(c => Math.max(0, c - g.pp))); a.excPm = a.exc / a.mm; a.pooled = a.inc - a.excPm + g.pc;
    // experience midpoint May 1, 2026; effective month = Nov 2026 + lead; rating midpoint is 6 months later
    a.effM = 11 + g.lead; a.effY = 2026 + (a.effM > 12 ? 1 : 0); if (a.effM > 12) a.effM -= 12;
    a.tm = (a.effY - 2026) * 12 + a.effM + 6 - 5; a.tf = trendF(g.tr, a.tm);
    a.ben = g.planNew / g.planOld; a.proj = a.pooled * a.tf * a.ben;
    a.man = g.base * g.fAge * g.fArea * g.fInd * (g.planNew / .82);
    a.zr = zSqrt(a.mm, g.full); a.z = Math.min(a.zr, g.cap);
    a.bl = a.z * a.proj + (1 - a.z) * a.man; a.net = a.bl - g.reb; a.prem = a.net / (1 - g.ret);
    // the incumbent's current rate is set from the prospect's own level, so every version is a believable market
    a.cur = g.seed === 0 ? 595 : 5 * Math.round(a.prem / (1 + g.incUp + g.off) / 5); a.incNew = a.cur * (1 + g.incUp);
    a.gap = a.prem / a.incNew - 1;
    const alt = cf => { const p = (a.paidPm / cf - a.excPm + g.pc) * a.tf * a.ben; return (a.z * p + (1 - a.z) * a.man - g.reb) / (1 - g.ret); };
    a.hi = alt(g.cf - .04); a.lo = alt(g.cf + .02); a.pepm = a.prem * g.ratio;
    return a;
  }
  return { make, solve, MN };
})();

/* ---------- Drills: fresh numbers every time ---------- */
const DRILLS = (() => {
  const { $, N, P, trendF, zSqrt } = C;
  const pk = (r, a) => a[Math.floor(r() * a.length)], rd = (r, lo, hi, s) => Math.round((lo + r() * (hi - lo)) / s) * s;
  return [
    { id: 'pmpm', t: 'PMPM', les: 'u2-2', why: 'PMPM spreads the dollars over everyone who was covered and over every month they were covered. That is what makes groups of different sizes comparable.', gen: r => { const m = rd(r, 200, 3000, 50), pm = rd(r, 380, 620, 1), c = Math.round(m * 12 * pm / 1000) * 1000; const a = c / m / 12; return { q: `A group has ${N(m)} members all year and ${$(c)} of claims. What is the PMPM?`, a, u: '$', how: `${$(c)} ÷ (${N(m)} × 12) = ${$(a, 2)}.`, traps: [[c / m, 'That is per member per year. Divide by 12 months as well.']] }; } },
    { id: 'pepm', t: 'PMPM to PEPM', les: 'u2-2', why: 'Each employee brings their dependents’ claims as well as their own. So the cost for each employee is the cost for each member times the members that come with them.', gen: r => { const pm = rd(r, 380, 620, 5), k = pk(r, [1.9, 2.1, 2.2, 2.4]); return { q: `Claims are ${$(pm)} PMPM and the group averages ${k} members per employee. What is that PEPM?`, a: pm * k, u: '$', how: `${$(pm)} × ${k} = ${$(pm * k, 2)}. The same dollars spread over fewer people.`, traps: [[pm / k, 'You divided. There are fewer employees than members, so PEPM has to be the bigger number.']] }; } },
    { id: 'cf', t: 'Completion', les: 'u3-3', why: 'The factor is the share of the final total that has been paid so far. Dividing by that share scales it up to 100%, so the answer is always more than what is paid.', gen: r => { const pd = rd(r, 1, 9, .05) * 1e6, f = pk(r, [.88, .9, .92, .94, .95, .96]); return { q: `${$(pd)} has been paid for the experience period and the completion factor is ${f}. Estimate incurred claims.`, a: pd / f, u: '$', tol: .0008, how: `${$(pd)} ÷ ${f} = ${$(pd / f)}.`, traps: [[pd * f, 'Multiplying makes the estimate smaller than what is already paid. Divide by the factor.'], [pd * (2 - f), 'Close, but adding the missing percentage of paid is not the same as dividing by the factor.']] }; } },
    { id: 'ibnr', t: 'IBNR', les: 'u3-4', why: 'IBNR is the part of the incurred total that has not been paid. Completing gives the total, and taking off what is paid leaves what is still to come.', gen: r => { const pd = rd(r, 1, 9, .05) * 1e6, f = pk(r, [.88, .9, .92, .94, .95, .96]); return { q: `${$(pd)} paid, completion factor ${f}. How much is still unpaid (IBNR)?`, a: pd / f - pd, u: '$', how: `Incurred ${$(pd / f)} minus paid ${$(pd)} = ${$(pd / f - pd)}.`, traps: [[pd * (1 - f), 'You took the missing share of paid. It is a share of incurred, so complete first and then subtract.'], [pd / f, 'That is total incurred. Subtract what is already paid.']] }; } },
    { id: 'pool', t: 'Pooling', les: 'u4-2', why: 'Pooling caps what one person can add. The group keeps the claim up to the pooling point, and the rest is shared by all groups through the pooling charge.', gen: r => { const m = rd(r, 300, 2500, 50), pp = pk(r, [100, 150, 200, 250]) * 1e3, l = pp + rd(r, 80, 700, 10) * 1e3, inc = rd(r, 420, 600, 5); const o = (l - pp) / m / 12; return { q: `A group of ${N(m)} members has incurred claims of ${$(inc)} PMPM, including one member with ${$(l)}. The pooling point is ${$(pp)}. What is the PMPM after removing the pooled part, before any pooling charge?`, a: inc - o, u: '$', how: `${$(l)} − ${$(pp)} = ${$(l - pp)} removed. ÷ ${N(m * 12)} member months = ${$(o, 2)} PMPM. ${$(inc)} − ${$(o, 2)} = ${$(inc - o, 2)}.`, traps: [[inc - l / m / 12, 'You removed the whole claimant. The part up to the pooling point stays in the group’s experience.']] }; } },
    { id: 'tm', t: 'Trend months', les: 'u5-2', why: 'Claims are spread through a period, so its middle stands for the whole. The projection runs from the middle of the experience to the middle of the rating period.', gen: r => { const em = 1 + Math.floor(r() * 12), gap = 13 + Math.floor(r() * 9); const M = CAP.MN, es = { y: 2025, m: em }, ti = 2025 * 12 + em - 1 + gap, rs = { y: Math.floor(ti / 12), m: ti % 12 + 1 }; return { q: `Experience is the 12 months starting ${M[em - 1]} 1, 2025. The 12-month rating period starts ${M[rs.m - 1]} 1, ${rs.y}. How many months of trend?`, a: gap, u: '', tol: .001, how: `Both periods are 12 months long, so midpoint to midpoint equals start to start: ${gap} months.`, traps: [[gap - 12, 'That is the gap from the end of experience to the start of the rating period. Measure midpoint to midpoint.'], [gap - 6, 'You stopped at the start of the rating period. Claims happen, on average, in its middle.']] }; } },
    { id: 'tr', t: 'Applying trend', les: 'u5-2', why: 'Annual trend compounds, like interest. The number of months divided by 12 gives the number of years, and that is the power to raise it to.', gen: r => { const b = rd(r, 380, 560, 5), t = pk(r, [.06, .07, .08, .09]), m = pk(r, [15, 18, 20, 22, 24]); const a = b * trendF(t, m), sim = b * (1 + t * m / 12); return { q: `Project ${$(b)} PMPM forward ${m} months at ${P(t, 0)} annual trend.`, a, u: '$', tol: .001, how: `(1 + ${t})^(${m} ÷ 12) = ${trendF(t, m).toFixed(4)}. ${$(b)} × ${trendF(t, m).toFixed(4)} = ${$(a, 2)}.`, traps: [[b * (1 + t), 'That is 12 months of trend only.'], [sim, 'That is simple growth. Annual trend compounds, so raise it to the power of months ÷ 12.']].filter(z => Math.abs(z[0] - a) > 1.6) }; } },
    { id: 'lev', t: 'Leveraging', les: 'u5-3', why: 'The member’s dollars are fixed, so the plan takes every dollar of growth. Set against the plan’s smaller starting amount, that is a larger percent. This is leveraging.', gen: r => { const d = pk(r, [500, 1000, 1500, 2000]), c = d + pk(r, [1000, 1500, 2000, 3000]), t = pk(r, [.06, .08, .1]); const p0 = c - d, p1 = c * (1 + t) - d; return { q: `A claim of ${$(c)} meets a ${$(d)} deductible and the plan pays the rest. The claim grows ${P(t, 0)} next year and the deductible stays the same. By what percent does the plan’s payment grow?`, a: (p1 / p0 - 1) * 100, u: '%', tol: .01, how: `Plan pays ${$(p0)} now and ${$(p1)} next year: ${P(p1 / p0 - 1)}. The member’s share is fixed, so all the growth lands on the plan.`, traps: [[t * 100, 'That is the growth in the whole claim. The plan’s part grows faster because the deductible is fixed.']] }; } },
    { id: 'z', t: 'Credibility', les: 'u7-3', why: 'Random error shrinks with the square root of exposure, so the trust given to a group’s own data grows with the square root as well. Above full credibility, Z stays at 1.', gen: r => { const m = rd(r, 200, 1800, 50), f = pk(r, [24000, 30000, 36000]); const a = zSqrt(m * 12, f); return { q: `A group has ${N(m)} members for 12 months. Full credibility is ${N(f)} member months. What is Z under the square-root rule? (two decimals)`, a, u: '', tol: .012, how: `√(${N(m * 12)} ÷ ${N(f)}) = ${a.toFixed(3)}, or ${a.toFixed(2)}.`, traps: [[m * 12 / f, 'You left out the square root.'], [Math.sqrt(m / f), 'You used members. The standard is in member months, so multiply by 12.']] }; } },
    { id: 'bl', t: 'Blending', les: 'u7-5', why: 'Z is the weight on the group’s own experience, and the rest goes to the manual rate. The blend always lies between the two, nearer to the one with more weight.', gen: r => { const e = rd(r, 420, 620, 5), mn = e + pk(r, [-60, -45, -30, 30, 45, 60]), z = pk(r, [.3, .4, .6, .7, .8]); const a = z * e + (1 - z) * mn; return { q: `Projected experience is ${$(e)} PMPM, the manual rate is ${$(mn)} and Z is ${z}. What is the blended rate?`, a, u: '$', tol: .002, how: `${z} × ${$(e)} + ${(1 - z).toFixed(1)} × ${$(mn)} = ${$(a, 2)}.`, traps: [[(1 - z) * e + z * mn, 'The weights are swapped. Z goes on the group’s own experience.']] }; } },
    { id: 'gross', t: 'Claims to premium', les: 'u8-1', why: 'Retention is a share of premium, so claims are what is left after taking that share out. Dividing by the remaining share gives a premium large enough to cover both.', gen: r => { const c = rd(r, 420, 620, 5), t = pk(r, [.12, .13, .14, .15, .16, .18]); return { q: `Expected claims are ${$(c)} PMPM and retention is ${P(t, 0)} of premium. What premium is needed?`, a: c / (1 - t), u: '$', tol: .002, how: `${$(c)} ÷ (1 − ${t}) = ${$(c / (1 - t), 2)}.`, traps: [[c * (1 + t), 'Retention is a percent of premium, not of claims. Multiplying leaves you short.']] }; } },
    { id: 'lr', t: 'Loss ratio', les: 'u8-3', why: 'The loss ratio is the share of premium spent on claims. What is left has to cover expenses and margin.', gen: r => { const p = rd(r, 500, 720, 5), c = Math.round(p * (.74 + r() * .22)); return { q: `Premium was ${$(p)} PMPM and incurred claims came in at ${$(c)} PMPM. What is the loss ratio, in percent?`, a: c / p * 100, u: '%', tol: .006, how: `${$(c)} ÷ ${$(p)} = ${P(c / p)}.`, traps: [[p / c * 100, 'That is premium over claims. Claims go on top.']] }; } },
    { id: 'isl', t: 'Specific stop loss', les: 'u10-2', why: 'Specific stop loss looks at each person on their own. Only the part of a person’s claims above the deductible is paid back, and someone below it adds nothing.', gen: r => { const d = pk(r, [100, 125, 150, 200]) * 1e3, a1 = d + rd(r, 50, 500, 10) * 1e3, a2 = d + rd(r, 20, 200, 10) * 1e3, a3 = d - rd(r, 10, 60, 5) * 1e3; const a = a1 + a2 - 2 * d; return { q: `Specific deductible ${$(d)}. Three members had claims of ${$(a1)}, ${$(a2)} and ${$(a3)}. How much does specific stop loss reimburse?`, a, u: '$', how: `${$(a1 - d)} + ${$(a2 - d)} + $0 = ${$(a)}. The deductible applies to each person separately.`, traps: [[a1 + a2 + a3 - d, 'You applied one deductible to the total. Specific stop loss applies it to each person.'], [a1 + a2 + a3 - 3 * d, 'The third member is under the deductible, so they count as zero, not as a negative.']] }; } }
  ];
})();
if (typeof module !== 'undefined') module.exports = { C, CAP, DRILLS };
