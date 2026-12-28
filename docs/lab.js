/* Runnable SQL. LAB[lesson id] holds the made-up rows its query reads, the values for its :parameters, and things to try.
   Column types: T text or date, I whole number, R amount, B yes or no (1 or 0).
   The example outputs in lab-out.js are written by tests/lab.js from real runs. After any change here or to a query, run it again.
   The engine is SQLite (sqljs-1.17.0.js, one file), loaded the first time someone presses Run. Nothing leaves the browser. */
const LAB = (() => {
  const swap = (a, b) => q => { if (!q.includes(a)) throw new Error('not in query: ' + a); return q.replace(a, b); };
  const each = (ids, months, f) => ids.flatMap((g, i) => months.map((m, j) => [g, m, f(i, j)]));
  const M4 = ['2026-05-01', '2026-06-01', '2026-07-01', '2026-08-01'], G = ['101', '102', '103'];
  const paid = [[88000, 91000, 84000, 90000], [60000, 71000, 66000, 69000], [41000, 38000, 45000, 40000]], prem = [[104000, 104000, 104000, 104000], [75000, 75000, 9000, 9000], [8000, 8000, 8000, 8000]];
  const M6 = ['07', '08', '09', '10', '11', '12'].map(m => `2026-${m}-01`), mm = [1000, 1000, 1000, 1000, 1000, 1000, 1500, 1500, 1500, 1500, 1500, 1500, 1500, 1500], al = [488, 492, 505, 498, 510, 507, 452, 449, 460, 463, 458, 471, 466, 470];
  return {
    'u1-6': {
      about: 'Group 101 is insured. Group 102 became self-funded in July, and after that its premium rows are stop loss premium only. Group 103 is self-funded.',
      t: {
        group_month: ['group_id T, month T', each(G, M4, () => 0).map(r => r.slice(0, 2))],
        funding_history: ['group_id T, funding_type T, eff_month T, end_month T', [['101', 'INSURED', '2025-01-01', null], ['102', 'INSURED', '2025-01-01', '2026-06-01'], ['102', 'SELF-FUNDED', '2026-07-01', null], ['103', 'SELF-FUNDED', '2024-01-01', null]]],
        claims_month: ['group_id T, month T, paid_amt R', each(G, M4, (i, j) => paid[i][j])],
        premium_month: ['group_id T, month T, premium_amt R', each(G, M4, (i, j) => prem[i][j])],
        claims_month_by_type: ['group_id T, month T, claim_type T, paid_amt R', each(G, M4, (i, j) => paid[i][j]).flatMap(([g, m, p]) => [[g, m, 'MEDICAL', p * .75], [g, m, 'PHARMACY', p * .25]])]
      },
      alt: [
        { l: 'Forget the funding dates', q: swap(`
 AND   g.month BETWEEN f.eff_month
                   AND COALESCE(f.end_month, DATE '9999-12-01')  -- blank = still open`, ''), say: 'Group 102 jumps to 1.5833. Its July and August claims are counted, but its premium for those months is only the stop loss premium.' },
        { l: 'Use claims split by type', q: swap('claims_month  c', 'claims_month_by_type c'), say: 'Both ratios are cut in half. Each premium row now matches two claim rows, so premium is counted twice.' }]
    },
    'u2-6': {
      about: 'Ana has two spans that overlap in March. Cam left on February 10. Dee joined on March 20.',
      t: {
        calendar: ['month T, day_15 T', ['01', '02', '03', '04'].map(m => [`2026-${m}-01`, `2026-${m}-15`])],
        eligibility: ['group_id T, member_id T, eff_date T, term_date T', [['101', 'ANA', '2026-01-01', '2026-03-31'], ['101', 'ANA', '2026-03-01', null], ['101', 'BEN', '2025-06-01', null], ['101', 'CAM', '2026-01-01', '2026-02-10'], ['101', 'DEE', '2026-03-20', null], ['102', 'ELI', '2025-01-01', null], ['102', 'FAY', '2026-02-15', '2026-04-14']]]
      },
      alt: [
        { l: 'Count rows, not people', q: swap('COUNT(DISTINCT e.member_id)', 'COUNT(*)'), say: 'Group 101 shows 3 in March instead of 2. Both of Ana’s spans cover March 15, so she is counted twice.' },
        { l: 'Leave out the COALESCE', q: swap(`COALESCE(e.term_date, DATE '9999-12-31') >= cal.day_15  -- blank = still covered`, 'e.term_date >= cal.day_15'), say: 'Everyone with a blank end date is gone. Ben and Eli never appear, and April is empty.' }]
    },
    'u3-6': {
      about: 'Claim A2 was paid in February, reversed on April 10 and paid again the same day for less. Claim B3 was paid on May 6.',
      p: { valuation_date: '2026-04-30' },
      t: {
        claim_line: ['claim_id T, service_date T, paid_date T, claim_type T, paid_amt R', [
          ['A1', '2026-01-08', '2026-01-29', 'MEDICAL', 400], ['A2', '2026-01-20', '2026-02-14', 'MEDICAL', 900], ['A2', '2026-01-20', '2026-04-10', 'MEDICAL', -900], ['A2', '2026-01-20', '2026-04-10', 'MEDICAL', 850], ['A3', '2026-01-12', '2026-01-12', 'PHARMACY', 120],
          ['B1', '2026-02-10', '2026-02-25', 'MEDICAL', 600], ['B2', '2026-02-18', '2026-03-20', 'MEDICAL', 700], ['B3', '2026-02-05', '2026-05-06', 'MEDICAL', 1500],
          ['C1', '2026-03-09', '2026-04-12', 'MEDICAL', 800], ['C2', '2026-03-15', '2026-03-15', 'PHARMACY', 90], ['D1', '2026-04-02', '2026-04-20', 'MEDICAL', 300]]]
      },
      alt: [
        { l: 'Move the valuation date to May 31', p: { valuation_date: '2026-05-31' }, say: 'One row is new: February, lag 3, $1,500. Claim B3 was unpaid on April 30, so it was part of IBNR on that date.' },
        { l: 'Keep only the latest version of each claim', q: swap('FROM   claim_line\nWHERE  paid_date <= :valuation_date\n', `FROM  (SELECT claim_id, service_date, claim_type,
              MAX(paid_date) AS paid_date,
              SUM(paid_amt)  AS paid_amt
       FROM   claim_line
       WHERE  paid_date <= :valuation_date
       GROUP BY claim_id, service_date, claim_type) latest
`), say: 'January’s $900 at lag 1 has vanished, and all $850 sits at lag 3. Claims now look slower than they were.' }]
    },
    'u4-5': {
      about: 'Person P1 got a new member ID in the middle of the year. Person P5 also has a claim after the period ends.',
      p: { exp_start: '2025-01-01', exp_end: '2025-12-31', pooling_point: '250000' },
      t: {
        claim_line: ['group_id T, person_key T, member_id T, service_date T, paid_amt R', [['101', 'P1', 'M11', '2025-02-10', 160000], ['101', 'P1', 'M27', '2025-08-03', 180000], ['101', 'P2', 'M12', '2025-05-20', 30000], ['101', 'P3', 'M13', '2025-09-09', 12000], ['102', 'P4', 'M31', '2025-03-01', 95000], ['102', 'P5', 'M32', '2025-06-11', 310000], ['102', 'P5', 'M32', '2026-01-15', 40000], ['102', 'P6', 'M33', '2025-10-02', 8000]]]
      },
      alt: [
        { l: 'Group by member ID instead', q: q => q.replaceAll('person_key', 'member_id'), say: 'Group 101 now has nothing pooled. P1’s $340,000 is split into $160,000 and $180,000, and neither passes the point.' },
        { l: 'Lower the pooling point to $100,000', p: { pooling_point: '100000' }, say: 'More is pooled out of both groups: $240,000 and $210,000. The pooling charge has to rise to match.' }]
    },
    'u5-6': {
      about: 'The block grows from 1,000 to 1,500 members in July 2025, and the new members cost less.',
      t: { monthly: ['month T, allowed_completed R, member_months I', mm.map((n, i) => [`${2025 + (i > 11)}-${String(i % 12 + 1).padStart(2, '0')}-01`, n * al[i], n])] },
      alt: [
        { l: 'Average the monthly PMPMs', q: swap('SUM(allowed_completed) OVER w / SUM(member_months) OVER w AS r12_pmpm', 'AVG(allowed_completed / member_months) OVER w AS r12_pmpm'), say: 'December 2025 reads 479.4167 instead of 475.3. A plain average gives the smaller early months as much weight as the larger later ones.' },
        { l: 'Hide the first 11 points', q: q => `SELECT month, r12_pmpm\nFROM  (${q.replace(/;\s*$/, '').replace('AS r12_pmpm', 'AS r12_pmpm,\n       COUNT(*) OVER w AS months_in_window').replace(/\n/g, '\n       ')}) t\nWHERE  months_in_window = 12\nORDER BY month;`, say: 'Only the points that cover a full 12 months are left.' }]
    },
    'u6-7': {
      about: 'Row 2’s ZIP code has lost its leading zero. Row 3 is 67. Row 5 lives where no area factor was loaded.',
      p: { eff_date: '2026-07-01' },
      t: {
        census: ['row_no I, age I, sex T, zip T', [[1, 34, 'F', '02109'], [2, 41, 'M', '2109'], [3, 67, 'F', '60614'], [4, 8, 'M', '21012'], [5, 52, 'M', '99501'], [6, 29, 'F', '60614'], [7, 45, 'F', '21044'], [8, 61, 'M', '02116']]],
        age_factor: ['age_lo I, age_hi I, sex T, factor R, eff T, term T', [[0, 18, 'F', .55], [0, 18, 'M', .58], [19, 34, 'F', .95], [19, 34, 'M', .6], [35, 49, 'F', 1.12], [35, 49, 'M', .88], [50, 64, 'F', 1.55], [50, 64, 'M', 1.6]].map(r => [...r, '2026-01-01', '2026-12-31'])],
        area_factor: ['zip3 T, factor R, eff T, term T', [['021', 1.09, 1.12], ['210', .97, .98], ['606', 1.04, 1.05]].flatMap(([z, a, b]) => [[z, a, '2025-01-01', '2025-12-31'], [z, b, '2026-01-01', '2026-12-31']])]
      },
      alt: [
        { l: 'Leave sex out of the join', q: swap('\n                       AND a.sex = c.sex', ''), say: 'Eight people become 15. Everyone with an age band matches both the F row and the M row. Row 5 is one of them, so the missing area count doubles too.' },
        { l: 'Look for short ZIP codes', q: () => `SELECT row_no,
       zip,
       LEFT(zip, 3) AS zip3
FROM   census
WHERE  LENGTH(zip) <> 5;`, say: 'Row 2 should be 02109, in Boston. It matched 210, in Maryland, so the first query did not count it as missing.' }]
    },
    'u9-8': {
      about: 'Seven employers. Opportunity 3 was lost with no version marked final, and opportunity 4 is still open.',
      t: {
        opportunity: ['opp_id I, size_band T, status T, sold B', [[1, 'Under 250', 'SOLD', 1], [2, 'Under 250', 'LOST', 0], [3, 'Under 250', 'LOST', 0], [4, 'Under 250', 'OPEN', 0], [5, '250 or more', 'SOLD', 1], [6, '250 or more', 'LOST', 0], [7, '250 or more', 'LOST', 0]]],
        quote_version: ['opp_id I, version_no I, is_final B, formula_prem R, quoted_prem R', [[1, 1, 1, 800000, 776000], [2, 1, 0, 1200000, 1200000], [2, 2, 1, 1200000, 1176000], [3, 1, 0, 900000, 900000], [4, 1, 1, 700000, 700000], [5, 1, 0, 6000000, 6000000], [5, 2, 0, 6000000, 5820000], [5, 3, 1, 6000000, 5640000], [6, 1, 0, 4500000, 4500000], [6, 2, 1, 4500000, 4410000], [7, 1, 1, 9000000, 8910000]]]
      },
      alt: [
        { l: 'Count every version', q: swap(' AND q.is_final', ''), say: 'In the larger band, 3 opportunities become 6 and the win rate goes from 33% to 50%. Sold is stored on the opportunity here, so all three versions of the sold case count as wins. Stored on the final version only, the rate would have come out too low instead.' },
        { l: 'Find lost cases with no final version', q: () => `SELECT o.opp_id, o.size_band, o.status
FROM   opportunity o
LEFT JOIN quote_version q
  ON   q.opp_id = o.opp_id AND q.is_final
WHERE  o.status = 'LOST'
  AND  q.opp_id IS NULL;`, say: 'Opportunity 3 is missing from the first query. With it, the smaller band’s win rate would be 1 in 3, not 1 in 2.' }]
    },
    'u7-6': {
      about: 'Group 201’s Z was raised by hand. Group 203 joined in July, so it has six months of data. Group 205’s Z was worked out from its 480 employees, not its members.',
      p: { full_standard: '24000' },
      t: {
        rating_history: ['group_id T, employees I, members I, member_months I, z_used R', [['201', 27, 60, 720, .85], ['202', 230, 500, 6000, .5], ['203', 455, 1000, 6000, .71], ['204', 900, 2000, 24000, 1], ['205', 480, 1050, 12600, .49], ['206', 1400, 3000, 36000, 1], ['207', 115, 250, 3000, .35]]],
        group_result: ['group_id T, member_months I, predicted_pmpm R, actual_pmpm R', [[390, 405], [400, 438], [410, 429], [470, 455], [480, 498], [490, 487], [580, 566], [600, 535], [620, 591]].map(([p, a], i) => [String(301 + i), 6000, p, a])]
      },
      alt: [
        { l: 'Use members times 12', q: swap('1.0 * member_months /', '12.0 * members /'), say: 'Group 203 drops off the list. Its 0.71 was worked out with this same mistake, twelve months for a group that had six, so nothing looks wrong.' },
        { l: 'Compare predicted with actual', q: () => `SELECT third,
       COUNT(*) AS n,
       SUM(actual_pmpm * member_months)
       / SUM(predicted_pmpm * member_months) AS actual_to_predicted
FROM  (SELECT r.*,
              NTILE(3) OVER (ORDER BY predicted_pmpm) AS third
       FROM   group_result r) t
GROUP BY third
ORDER BY third;`, say: 'The cheapest third came in 6% over its prediction and the dearest third 6% under. That is the pattern of too much credibility.' }]
    },
    'u8-6': {
      about: 'Group 101 was covered from July. Group 102 joined in October. Claims are what had been paid by December 31.',
      t: {
        premium_month: ['group_id T, month T, earned_prem R', M6.flatMap((m, i) => [['101', m, 100000], ...(i > 2 ? [['102', m, 150000]] : [])]).sort((a, b) => a[0] - b[0])],
        claims_month: ['group_id T, month T, paid_amt R, rebate_amt R', [[87120, 88200, 83420, 83660, 77350, 43500].map((v, i) => ['101', M6[i], v, 3000]), [124080, 114750, 64500].map((v, i) => ['102', M6[i + 3], v, 4500])].flat()],
        completion: ['month T, factor R', [.99, .98, .97, .94, .85, .5].map((v, i) => [M6[i], v])]
      },
      alt: [
        { l: 'Forget to complete the claims', q: swap('c.paid_amt / f.factor   -- complete each month', 'c.paid_amt'), say: 'Group 101 falls from 0.855 to 0.7421 and group 102 from 0.85 to 0.6441. The newer group falls further, because all its months are recent. It is not healthier; its bills are still on the way.' },
        { l: 'Leave the rebates in', q: swap('   -- complete each month\n           - c.rebate_amt)         -- then take rebates off', ')'), say: 'Both ratios rise by 3 points. Two reports can differ this much on the same data, only because one takes rebates off.' }]
    },
    'u13-9': {
      about: 'Eight opportunities, seven of them sold. Fernhill Academy’s group number was never copied back to its sales record. Two versions were saved for Mapleton Print and neither was marked final. Saltbox Theatres has an account with no rate yet.',
      t: {
        sales_record: ['opp_id I, employer T, stage T, start_date T, group_no T', [[1, 'Larkspur Tile Works', 'SOLD', '2027-01-01', '70418'], [2, 'Brightwater Dental Labs', 'SOLD', '2027-01-01', '70421'], [3, 'Copperline Freight', 'SOLD', '2027-02-01', '70425'], [4, 'Fernhill Academy', 'SOLD', '2027-01-01', null], [5, 'Quarry Lane Foods', 'SOLD', '2027-01-01', '70433'], [6, 'Tidewater Marine', 'LOST', '2027-01-01', null], [7, 'Mapleton Print', 'SOLD', '2027-02-01', '70440'], [8, 'Saltbox Theatres', 'SOLD', '2027-01-01', '70444']]],
        quote_version: ['opp_id I, version_no I, is_final B, start_date T, ee_rate R, employees I', [[1, 1, 0, '2027-01-01', 655, 205], [1, 2, 0, '2027-01-01', 648, 205], [1, 3, 1, '2027-01-01', 640, 205], [2, 1, 1, '2027-01-01', 612.5, 88], [3, 1, 1, '2027-01-01', 598, 143], [4, 1, 1, '2027-01-01', 671.2, 64], [5, 1, 0, '2027-01-01', 630, 312], [5, 2, 1, '2027-01-01', 618, 312], [6, 1, 1, '2027-01-01', 645, 97], [7, 1, 0, '2027-02-01', 588, 76], [7, 2, 0, '2027-02-01', 579, 76], [8, 1, 1, '2027-01-01', 634, 58]]],
        account_setup: ['group_no T, legal_name T, start_date T, ee_rate R, employees I', [['70418', 'Larkspur Tile Works, Inc.', '2027-01-01', 640, 198], ['70421', 'Brightwater Dental Labs LLC', '2027-01-01', 621.5, 86], ['70425', 'Copperline Freight Co.', '2027-02-01', 598, 139], ['70429', 'FHA Schools Inc.', '2027-01-01', 671.2, 61], ['70433', 'Quarry Lane Foods, Inc.', '2027-01-01', 618, 268], ['70440', 'Mapleton Print Ltd.', '2027-02-01', 579, 74], ['70444', 'Saltbox Theatres LLC', '2027-01-01', null, 57]]]
      },
      alt: [
        { l: 'Use inner joins', q: q => { if (!q.includes('LEFT JOIN')) throw new Error('join'); return q.replace(/LEFT JOIN/g, 'JOIN'); }, say: 'Seven cases become five. Fernhill and Mapleton are gone, and nothing says so. They are the two with a missing link, so the check now hides the cases that need it most.' },
        { l: 'Find accounts no sale points to', q: () => `SELECT a.group_no, a.legal_name, a.start_date, a.employees
FROM   account_setup a
LEFT JOIN sales_record s
  ON   s.group_no = a.group_no
WHERE  s.opp_id IS NULL;`, say: 'Group 70429 has no sales record. It is Fernhill Academy under its legal name, FHA Schools. The names do not match, but the start date and the rate, $671.20, match Fernhill’s final quote. That is a strong hint, not proof, so ask the setup team before you link them.' }]
    },
    'u10-6': {
      about: 'Member M1 had $600,000 of claims, and the stop loss carrier paid back the part over $200,000. M4’s care was in December, before the contract began.',
      p: { deductible: '200000', contract_start: '2026-01-01', contract_end: '2026-12-31' },
      t: {
        claim_line: ['member_key T, line_type T, claim_type T, service_date T, paid_date T, paid_amt R', [['M1', 'CLAIM', 'MEDICAL', '2026-02-11', '2026-03-05', 400000], ['M1', 'CLAIM', 'MEDICAL', '2026-04-02', '2026-04-28', 200000], ['M1', 'REIMBURSEMENT', 'MEDICAL', '2026-04-02', '2026-06-10', -400000], ['M2', 'CLAIM', 'MEDICAL', '2026-05-06', '2026-06-01', 70000], ['M2', 'CLAIM', 'PHARMACY', '2026-07-09', '2026-07-09', 50000], ['M3', 'CLAIM', 'MEDICAL', '2026-08-14', '2026-09-15', 95000], ['M4', 'CLAIM', 'MEDICAL', '2025-12-20', '2026-01-15', 150000], ['M5', 'CLAIM', 'PHARMACY', '2026-03-03', '2026-03-03', 8000]]],
        rx_fill: ['fill_year I, member_key T, days_supply I', [...[30, 30, 30, 30, 30].map((d, i) => [2025, i < 3 ? 'M5' : 'M6', d]), [2026, 'M5', 90], [2026, 'M6', 30], [2026, 'M6', 30], [2026, 'M6', 30]]]
      },
      alt: [
        { l: 'Let the reimbursement in as a claim', q: swap("line_type = 'CLAIM'               -- reimbursements stay out\n  AND  service_date", 'service_date'), say: 'M1 shows $200,000 instead of $600,000, because the negative $400,000 line was added in. That is the net cost to the employer, not the size of the claim.' },
        { l: 'Count fills, then 30-day scripts', q: () => `SELECT fill_year,
       COUNT(*)                AS fills,
       SUM(days_supply) / 30.0 AS scripts_30_day
FROM   rx_fill
GROUP BY fill_year
ORDER BY fill_year;`, say: 'Fills fell 20%, from 5 to 4. In 30-day scripts, use rose from 5 to 6, because one of the four fills covers 90 days.' }]
    },
    'u11-5': {
      lead: 'The groups are made up. The limits and fees are the real ones.', about: 'No fee is listed for plan years ending after September 2027, so group D has none yet.',
      t: {
        plan_year: ['group_id T, begins T, ends T', [['A', '2025-10-01', '2026-09-30'], ['B', '2026-01-01', '2026-12-31'], ['C', '2026-07-01', '2027-06-30'], ['D', '2027-01-01', '2027-12-31']]],
        reference_value: ['item T, value R, from_date T, to_date T', [['OOP_LIMIT_SELF_ONLY', 9200, '2025-01-01', '2025-12-31'], ['OOP_LIMIT_SELF_ONLY', 10600, '2026-01-01', '2026-12-31'], ['OOP_LIMIT_SELF_ONLY', 12000, '2027-01-01', '2027-12-31'], ['PCORI_FEE', 3.47, '2024-10-01', '2025-09-30'], ['PCORI_FEE', 3.84, '2025-10-01', '2026-09-30'], ['PCORI_FEE', 4.05, '2026-10-01', '2027-09-30']]]
      },
      alt: [
        { l: 'Use the start date for both', q: swap('g.ends BETWEEN f.from_date AND f.to_date     -- goes by the end', 'g.begins BETWEEN f.from_date AND f.to_date'), say: 'Groups B and C now show $3.84 instead of $4.05. Group D shows $4.05, a fee that is not set for its year. No error, just wrong numbers.' },
        { l: 'Swap LEFT JOIN for JOIN', q: q => q.replaceAll('LEFT JOIN', 'JOIN'), say: 'Group D disappears, because one of its values is missing. With LEFT JOIN it stays, and the NULL tells you what to look up.' }]
    }
  };
})();

/* ---- engine ---- */
const SQLRUN = (() => {
  const NAMES = { T: 'TEXT', I: 'INTEGER', R: 'REAL', B: 'INTEGER' };
  const cols = s => s.split(', ').map(c => c.split(' '));
  const ym = d => { const m = /^(\d{4})-(\d\d)/.exec(String(d)); if (!m) throw new Error('not a date: ' + d); return [+m[1], +m[2]]; };
  const trunc = (u, d) => { if (d == null) return null; const [y, m] = ym(d), p = n => String(n).padStart(2, '0'); u = String(u).toLowerCase(); if (u === 'month') return `${y}-${p(m)}-01`; if (u === 'quarter') return `${y}-${p(m - (m - 1) % 3)}-01`; if (u === 'year') return `${y}-01-01`; throw new Error('DATE_TRUNC here takes month, quarter or year'); };
  const diff = (u, a, b) => { if (a == null || b == null) return null; const [y1, m1] = ym(a), [y2, m2] = ym(b); u = String(u).toLowerCase(); if (u === 'month') return (y2 - y1) * 12 + m2 - m1; if (u === 'year') return y2 - y1; if (u === 'day') return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); throw new Error('DATEDIFF here takes day, month or year'); };
  const pick = f => a => { const v = a.filter(x => x != null); return v.length ? v.reduce((x, y) => f(x, y) ? x : y) : null; }, least = pick((x, y) => x <= y), most = pick((x, y) => x >= y);
  // SQLite has no DATE '2026-01-01' form: drop the word DATE, but not inside text or comments
  const plain = q => q.replace(/[‘’]/g, "'").replace(/('(?:[^']|'')*')|(--[^\n]*)|\bDATE\s+(?=')/gi, (m, s, c) => s || c || '');
  function run(SQL, lab, sql, params) {
    const db = new SQL.Database();
    try {
      db.create_function('LEFT', (s, n) => s == null ? null : String(s).slice(0, n)); db.create_function('DATE_TRUNC', (u, d) => trunc(u, d)); db.create_function('DATEDIFF', (u, a, b) => diff(u, a, b));
      db.create_function('LEAST', (a, b) => least([a, b])); db.create_function('LEAST', (a, b, c) => least([a, b, c])); db.create_function('GREATEST', (a, b) => most([a, b])); db.create_function('GREATEST', (a, b, c) => most([a, b, c]));
      for (const [n, [c, rows]] of Object.entries(lab.t)) { const k = cols(c); db.run(`CREATE TABLE ${n} (${k.map(x => `${x[0]} ${NAMES[x[1]]}`).join(', ')})`); const st = db.prepare(`INSERT INTO ${n} VALUES (${k.map(() => '?').join(',')})`); rows.forEach(r => st.run(r)); st.free(); }
      const bind = {}; for (const k in params || {}) { const v = String(params[k]).trim(); bind[':' + k] = /^-?[\d,]*\.?\d+$/.test(v) ? +v.replace(/,/g, '') : v; }
      let out = null;
      for (const st of db.iterateStatements(plain(sql))) { st.bind(bind); const c = st.getColumnNames(), r = []; let more = false; while (st.step()) { if (r.length === 200) { more = true; break; } r.push(st.get()); } if (c.length) out = { c, r, more }; }
      if (!out) throw new Error('that ran, but it returned no table'); return out;
    } finally { db.close(); }
  }
  let ready = null;
  const load = () => ready ||= new Promise((ok, no) => {
    if (self.initSqlJs) return ok(); const s = document.createElement('script'); s.src = 'sqljs-1.17.0.js'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('load')); }; document.head.append(s);
  }).then(() => self.initSqlJs({ useOldExtensionFunctions: false })).catch(e => { ready = null; throw e; });
  return { run, load, cols, plain };
})();

/* ---- the panel in a lesson ---- */
const labState = {};
function mountLab(el, esc, sql0) {
  const id = el.dataset.lab, L = LAB[id], names = Object.keys(L.p || {}), s = labState[id] ||= { sql: sql0, p: { ...L.p }, k: 0 };
  const cell = v => v == null ? 'NULL' : typeof v === 'number' && !Number.isInteger(v) ? String(+v.toFixed(4)) : String(v), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const grid = (c, r) => { const num = c.map((_, i) => r.some(x => x[i] != null) && r.every(x => x[i] == null || typeof x[i] === 'number')); return `<div class="scroll" tabindex="0" role="region" aria-label="Table"><table class="sql"><thead><tr>${c.map((x, i) => `<th${num[i] ? ' class="n"' : ''}>${esc(x)}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr>${x.map((v, i) => `<td${num[i] ? ' class="n"' : ''}>${v == null ? '<i>NULL</i>' : esc(cell(v))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; };
  const made = k => k ? L.alt[k - 1].q ? L.alt[k - 1].q(sql0) : sql0 : sql0, vals = k => ({ ...L.p, ...(k ? L.alt[k - 1].p : null) });
  el.innerHTML = `<pre tabindex="0" aria-label="Query"><code></code></pre><textarea class="code" id="q-${id}" aria-label="Edit the query" rows="12" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" hidden></textarea>
  ${names.map(n => `<div class="par"><label for="p-${id}-${n}">:${n}</label><input id="p-${id}-${n}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" data-p="${n}"></div>`).join('')}
  <div class="row"><button type="button" class="btn go" data-a="run">Run</button><button type="button" class="btn" data-a="edit">Edit</button><button type="button" class="btn" data-a="reset" hidden>Reset</button></div>
  <div class="res" role="status"></div>
  <h3>Things to try</h3><div>${L.alt.map((a, i) => `<button type="button" class="opt" data-k="${i + 1}">${a.l}</button>`).join('')}</div>
  <h3>The rows it reads</h3><p class="small">${L.lead || 'Made up.'} ${L.about}</p>${Object.entries(L.t).map(([n, [c, r]]) => `<details class="gl"><summary>${n} (${r.length} rows)</summary>${grid(SQLRUN.cols(c).map(x => x[0]), r)}</details>`).join('')}
  <p class="small">Runs in your browser with SQLite, and nothing is sent anywhere. DATE, DATE_TRUNC, DATEDIFF, LEFT, LEAST and GREATEST were added to it. Your warehouse may spell some of these differently.</p>`;
  const $ = q => el.querySelector(q), pre = $('pre'), ta = $('textarea'), res = $('.res'), base = new Set(sql0.split('\n'));
  const changed = () => s.sql !== sql0 || names.some(n => s.p[n] !== L.p[n]);
  const paint = () => { pre.firstChild.innerHTML = s.sql.split('\n').map(l => base.has(l) || !l.trim() ? esc(l) : `<mark>${esc(l)}</mark>`).join('\n'); if (ta.value !== s.sql) ta.value = s.sql; el.querySelectorAll('[data-p]').forEach(i => { if (i.value !== s.p[i.dataset.p]) i.value = s.p[i.dataset.p]; }); $('[data-a=reset]').hidden = !changed(); };
  const show = (head, o, say) => { res.innerHTML = `<p class="cap"><b>${head}</b> ${many(o.r.length, 'row')}${o.more ? ', and more not shown' : ''}</p>${o.r.length ? grid(o.c, o.r) : '<p>The query ran and matched nothing.</p>'}${say ? `<p>${say}</p>` : ''}`; };
  const example = () => show('Example output:', LAB_OUT[id][0]);
  async function run() {
    const k = s.k, same = k && s.sql === made(k) && names.every(n => s.p[n] === vals(k)[n]), say = same ? L.alt[k - 1].say : '', sql = s.sql, p = { ...s.p }; let SQL;
    res.innerHTML = '<p>Running. The first run loads the SQL engine, about half a megabyte.</p>';
    try { SQL = await SQLRUN.load(); } catch (e) {
      const known = same ? k : !changed() ? 0 : null; if (known != null) { show('Output from an earlier run:', LAB_OUT[id][known], say); }
      else res.innerHTML = ''; res.insertAdjacentHTML('afterbegin', `<p><b class="x">The SQL engine did not load.</b> ${e.message === 'load' ? 'Check your connection and press Run again.' : 'This browser would not start it.'}</p>`); return;
    }
    if (!el.isConnected) return;
    try { show('Result:', SQLRUN.run(SQL, L, sql, p), say); } catch (e) { res.innerHTML = `<p><b class="x">The query did not run.</b> The database says: ${esc(e.message || e)}</p>`; }
    try { res.scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }
  const edit = on => { ta.hidden = !on; pre.hidden = on; $('[data-a=edit]').textContent = on ? 'Done editing' : 'Edit'; if (on) { ta.rows = Math.min(20, s.sql.split('\n').length + 1); ta.focus(); } else paint(); };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
    if (a === 'run') run(); else if (a === 'edit') edit(ta.hidden); else if (a === 'reset') { s.sql = sql0; s.p = { ...L.p }; s.k = 0; edit(false); example(); }
    else if (b.dataset.k) { s.k = +b.dataset.k; s.sql = made(s.k); s.p = vals(s.k); edit(false); run(); }
  });
  el.addEventListener('input', e => { if (e.target === ta) s.sql = ta.value; else if (e.target.dataset.p) s.p[e.target.dataset.p] = e.target.value; $('[data-a=reset]').hidden = !changed(); });
  paint(); if (changed()) run(); else example();
}
if (typeof module !== 'undefined') module.exports = { LAB, SQLRUN };
