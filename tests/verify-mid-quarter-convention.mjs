// node tests/verify-mid-quarter-convention.mjs tools/mid-quarter-convention/index.html
//
// Extracts the model from the SHIPPED page (not a copy) and checks it against
// IRC § 168(d)(3) and IRS Publication 946, Tables A-1 to A-5:
//   1. worked cases, including the chapter's (4.1 quiz Q2: $200,000 with
//      $120,000 in November is 60%, so mid-quarter);
//   2. the threshold: more than 40%, so exactly 40% stays half-year, and the
//      prediction's answer ($200,000 in March: Q4 up to $133,333);
//   3. every table rate rebuilt from 200% declining balance and the convention's
//      fraction of the first year (independent of the page's table);
//   4. a sweep against an independent statement of the test;
//   5. first-year depreciation amounts.
import fs from 'fs';

const src = fs.readFileSync(process.argv[2] || 'tools/mid-quarter-convention/index.html', 'utf8');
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
const code = ['q4Share', 'isMidQuarter', 'firstYearRates', 'firstYearDepreciation'].map(extract).join('\n');
const { q4Share, isMidQuarter, firstYearRates, firstYearDepreciation } =
  new Function(code + '; return {q4Share, isMidQuarter, firstYearRates, firstYearDepreciation};')();

let fail = 0;
const ok = (cond, label) => { if (!cond) fail++; console.log(`  ${cond ? 'PASS' : '**FAIL**'}  ${label}`); };

console.log('1. worked cases');
ok(isMidQuarter([80000, 0, 0, 120000]), 'chapter Q2: $120,000 of $200,000 in Q4 (60%) is mid-quarter');
ok(!isMidQuarter([200000, 0, 0, 100000]), 'tool default: $100,000 of $300,000 (33.3%) is half-year');
ok(isMidQuarter([40000, 20000, 20000, 120000]), 'design g3 shape: 60% in Q4 is mid-quarter');
ok(!isMidQuarter([0, 0, 0, 0]) && q4Share([0, 0, 0, 0]) === 0, 'nothing placed in service: no test, share 0');
ok(isMidQuarter([0, 0, 0, 50000]), 'everything in Q4 (100%) is mid-quarter');
ok(!isMidQuarter([50000, 50000, 50000, 0]), 'nothing in Q4 is half-year');

console.log('\n2. the threshold is MORE than 40%');
ok(!isMidQuarter([60000, 0, 0, 40000]), 'exactly 40% stays half-year');
ok(isMidQuarter([60000, 0, 0, 40001]), 'one dollar over 40% is mid-quarter');
ok(!isMidQuarter([200000, 0, 0, 133333]), 'prediction: $200,000 in March, $133,333 in Q4 is half-year (39.99999%)');
ok(isMidQuarter([200000, 0, 0, 133334]), 'prediction: $133,334 in Q4 is mid-quarter');
ok(!isMidQuarter([200000, 0, 0, 80000]), 'prediction distractor: $80,000 in Q4 is only 28.6%');

console.log('\n3. table rates rebuilt from 200% declining balance (Pub. 946 A-1 to A-5)');
// First-year rate = (2 / life) x fraction of the year: half-year 6/12; mid-quarter
// placed mid-Q1 10.5/12, mid-Q2 7.5/12, mid-Q3 4.5/12, mid-Q4 1.5/12.
for (const life of [5, 7]) {
  const db = 2 / life;
  const hy = firstYearRates(life, false), mq = firstYearRates(life, true);
  // Pub. 946 prints two-decimal rates (17.857 -> 17.85, 14.2857 -> 14.29): within 0.01 of the derived rate.
  ok(hy.every(r => Math.abs(r - db * 0.5 * 100) < 0.01), `${life}-year half-year: ${hy[0]}%`);
  const fr = [10.5, 7.5, 4.5, 1.5].map(m => db * m / 12 * 100);
  ok(mq.every((r, i) => Math.abs(r - fr[i]) < 0.01),
    `${life}-year mid-quarter: ${mq.join(', ')} (derived ${fr.map(x => x.toFixed(3)).join(', ')})`);
}
// The published two-decimal figures themselves.
ok(JSON.stringify(firstYearRates(7, false)) === JSON.stringify([14.29, 14.29, 14.29, 14.29]), '7-year half-year is 14.29% (Table A-1)');
ok(JSON.stringify(firstYearRates(7, true)) === JSON.stringify([25, 17.85, 10.71, 3.57]), '7-year mid-quarter 25.00 / 17.85 / 10.71 / 3.57 (Tables A-2 to A-5)');
ok(JSON.stringify(firstYearRates(5, true)) === JSON.stringify([35, 25, 15, 5]), '5-year mid-quarter 35 / 25 / 15 / 5');

console.log('\n4. sweep against the independent test ($5,000 grid, Q1-Q4 $0-$150,000)');
let swept = 0, bad = 0;
for (let a = 0; a <= 150000; a += 5000)
  for (let b = 0; b <= 150000; b += 25000)
    for (let c = 0; c <= 150000; c += 25000)
      for (let d = 0; d <= 150000; d += 5000) {
        swept++;
        const q = [a, b, c, d], total = a + b + c + d;
        const want = total > 0 && d / total > 0.4 && Math.abs(d / total - 0.4) > 1e-12;
        if (isMidQuarter(q) !== want) bad++;
        if (total > 0 && Math.abs(q4Share(q) - d / total) > 1e-12) bad++;
      }
ok(bad === 0, `${swept.toLocaleString()} combinations, ${bad} mismatches`);

console.log('\n5. first-year depreciation');
const hy = firstYearDepreciation([200000, 0, 0, 100000], 7, false);
ok(hy.total === 42870 && hy.byQuarter[0] === 28580, 'default, half-year: $28,580 + $14,290 = $42,870');
const mq = firstYearDepreciation([200000, 0, 0, 150000], 7, true);
ok(mq.byQuarter[0] === 50000 && mq.byQuarter[3] === 5355 && mq.total === 55355, '$200,000 Q1 + $150,000 Q4, mid-quarter: $50,000 + $5,355');
const hy2 = firstYearDepreciation([200000, 0, 0, 150000], 7, false);
ok(hy2.total === 50015 && mq.total > hy2.total, 'same mix, half-year would be $50,015: mid-quarter gives more here');
const late = firstYearDepreciation([20000, 0, 0, 180000], 7, true);
const lateHy = firstYearDepreciation([20000, 0, 0, 180000], 7, false);
ok(late.total === 11426 && lateHy.total === 28580 && late.total < lateHy.total, 'mostly-December mix: mid-quarter $11,426 against half-year $28,580');
const five = firstYearDepreciation([100000, 0, 0, 0], 5, true);
ok(five.total === 35000, '5-year, $100,000 in Q1 under mid-quarter: $35,000');

console.log('\n6. page text (independent review, December 2026)');
ok(!/buildings always use/i.test(src), 'no claim that every building uses mid-month (farm buildings, QIP and land improvements do not)');
ok(!/earlier quarters get more/i.test(src), 'no claim that every earlier quarter beats half-year (Q3 does not)');
ok(/disposed of in the same year/.test(src), 'the same-year disposition exclusion is stated');

console.log(fail ? `\n${fail} check(s) FAILED` : '\nall checks passed');
process.exit(fail ? 1 : 0);
