// node tests/verify-deferral-crossover.mjs tools/deferral-crossover/index.html
//
// Extracts the model from the SHIPPED page (not a copy) and checks it against
// IRC § 1(j) and the 2025 single brackets in Rev. Proc. 2024-40 § 2.01 (Table 3):
//   1. the roadmap's cases (2_Design/taxvisual/Tool_Roadmap.md, 1.4, recomputed
//      by its reviewer), plus the tax on round incomes;
//   2. the tax against an independent statement of the brackets, written as
//      the Rev. Proc.'s "$X plus Y% of the excess over $Z" rows;
//   3. a sweep: the saving equals the two-year tax difference, never favours
//      deferring into a higher bracket, and is zero inside one bracket;
//   4. the crossover: the worked example stops paying at $100,000, and
//      crossover() is the first income where the saving is not positive.
import fs from 'fs';

const src = fs.readFileSync(process.argv[2] || 'tools/deferral-crossover/index.html', 'utf8');
function extract(name) {
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('not found: ' + name);
  let i = src.indexOf('{', start), depth = 0, j = i;
  for (; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}' && --depth === 0) { j++; break; }
  }
  return src.slice(start, j);
}
const code = ['brackets2025Single', 'taxOn', 'marginalRate', 'deferralResult', 'crossover'].map(extract).join('\n');
const { taxOn, marginalRate, deferralResult, crossover } =
  new Function(code + '; return {taxOn, marginalRate, deferralResult, crossover};')();

let fail = 0;
const ok = (cond, label) => { if (!cond) fail++; console.log(`  ${cond ? 'PASS' : '**FAIL**'}  ${label}`); };
const near = (a, b) => Math.abs(a - b) < 0.005;

// Rev. Proc. 2024-40 Table 3, as published: [over, base tax, rate].
const TABLE3 = [
  [0, 0, 0.10], [11925, 1192.50, 0.12], [48475, 5578.50, 0.22], [103350, 17651.00, 0.24],
  [197300, 40199.00, 0.32], [250525, 57231.00, 0.35], [626350, 188769.75, 0.37],
];
const rate3 = (x) => { let r = TABLE3[0][2]; for (const row of TABLE3) if (x >= row[0]) r = row[2]; return r; };
const table3 = (x) => { let r = TABLE3[0]; for (const row of TABLE3) if (x > row[0]) r = row; return x <= 0 ? 0 : r[1] + r[2] * (x - r[0]); };

console.log('1. roadmap cases (single, 2025)');
const cases = [
  ['120k / 60k, defer 20k: saves 333', 120000, 60000, 20000, 333],
  ['60k / 120k, defer 20k: costs 1,247.50', 60000, 120000, 20000, -1247.5],
  ['100k both years, defer 10k: costs 133', 100000, 100000, 10000, -133],
  ['40k both years, defer 5k: no change', 40000, 40000, 5000, 0],
  ['defer 0: no change', 120000, 60000, 0, 0],
];
for (const [label, y1, y2, d, want] of cases) {
  const r = deferralResult(y1, y2, d);
  ok(!r.rejected && near(r.saving, want), `${label} (got ${r.saving})`);
}
ok(deferralResult(10000, 0, 20000).rejected === true, 'deferral larger than this year\'s income: rejected');
ok(deferralResult(10000, 0, -1).rejected === true, 'negative deferral: rejected');
ok(near(taxOn(120000), 21647) && near(taxOn(60000), 8114) && near(taxOn(100000), 16914), 'tax on 120k / 60k / 100k: 21,647 / 8,114 / 16,914');

console.log('\n2. tax against Rev. Proc. 2024-40 Table 3 ($0-$800,000, $250 grid and every bracket edge)');
let bad = 0, n = 0;
const points = [];
for (let x = 0; x <= 800000; x += 250) points.push(x);
for (const [over] of TABLE3) points.push(over - 1, over, over + 1);
for (const x of points) { n++; if (!near(taxOn(x), Math.round(table3(x) * 100) / 100)) bad++; }
ok(bad === 0, `${n.toLocaleString()} incomes, ${bad} mismatches`);
// The published base amounts are themselves consistent with the rates.
let chain = 0;
for (let i = 1; i < TABLE3.length; i++) {
  const [over, base] = TABLE3[i], [pOver, pBase, pRate] = TABLE3[i - 1];
  if (!near(base, pBase + pRate * (over - pOver))) chain++;
}
ok(chain === 0, 'Table 3 base amounts chain from the rates');
ok(marginalRate(103349) === 0.22 && marginalRate(103350) === 0.24 && marginalRate(0) === 0.10, 'marginal rate switches at the bracket limit');

console.log('\n3. sweep ($5,000 grid; this year and next $0-$200,000; deferral $0-$60,000)');
let sweepBad = 0, swept = 0;
for (let y1 = 0; y1 <= 200000; y1 += 5000)
  for (let y2 = 0; y2 <= 200000; y2 += 5000)
    for (let d = 0; d <= Math.min(60000, y1); d += 5000) {
      swept++;
      const r = deferralResult(y1, y2, d);
      const want = (table3(y1) + table3(y2)) - (table3(y1 - d) + table3(y2 + d));
      if (!near(r.saving, Math.round(want * 100) / 100) && Math.abs(r.saving - want) > 0.011) sweepBad++;
      // Same marginal rate across both slices: nothing changes. Rates come from
      // the test's own Table 3, not the page's marginalRate.
      if (d > 0 && rate3(y1 - d) === rate3(y1 - 1) && rate3(y2) === rate3(y2 + d - 1)
          && rate3(y1 - d) === rate3(y2) && !near(r.saving, 0)) sweepBad++;
      // Landing next year at or above where it leaves this year never saves.
      if (y2 >= y1 - d && r.saving > 0.005) sweepBad++;
    }
ok(sweepBad === 0, `${swept.toLocaleString()} combinations, ${sweepBad} mismatches`);

console.log('\n4. the crossover');
ok(crossover(120000, 20000) === 100000, 'worked example: deferral stops saving at next-year income $100,000 (the prediction)');
ok(deferralResult(120000, 99000, 20000).saving > 0 && deferralResult(120000, 100000, 20000).saving === 0, 'saves at $99,000, nothing at $100,000');
ok(crossover(100000, 20000) === 48475, 'leaving 22% only: stops at $48,475, the start of the 22% bracket, well before $80,000');
let xBad = 0;
for (let y1 = 10000; y1 <= 200000; y1 += 10000)
  for (let d = 5000; d <= Math.min(60000, y1); d += 5000) {
    const c = crossover(y1, d);
    if (c > y1 - d) xBad++;
    if (deferralResult(y1, c, d).saving > 0) xBad++;
    if (c > 0 && deferralResult(y1, c - 1, d).saving <= 0) xBad++;
  }
ok(xBad === 0, 'crossover is the first income where the saving stops, never above this year\'s income less the deferral');
ok(crossover(120000, 0) === null && crossover(10000, 20000) === null, 'no crossover without a valid deferral');

console.log(fail ? `\n${fail} check(s) FAILED` : '\nall checks passed');
process.exit(fail ? 1 : 0);
