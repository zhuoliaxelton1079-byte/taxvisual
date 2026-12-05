// node tests/verify-distribution-waterfall.mjs tools/distribution-waterfall/index.html
//
// Extracts the model from the SHIPPED page (not a copy) and checks it against
// IRC §§ 301, 311, 316 and Treas. Reg. § 1.316-2:
//   1. the roadmap cases (2_Design/taxvisual/Tool_Roadmap.md, 5.3 Tool A),
//      including the chapter's land-and-mortgage example;
//   2. the four E&P cases, with a current deficit prorated to the date;
//   3. the corporation: § 311(b) gain, § 311(b)(2) liability floor, no loss;
//   4. a sweep against an independent statement of the waterfall.
// Not modelled (stated on the page): two distributions in one year.
import fs from 'fs';

const src = fs.readFileSync(process.argv[2] || 'tools/distribution-waterfall/index.html', 'utf8');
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
const code = ['amountDistributed', 'dividendCeiling', 'distributionLayers', 'corporateGain'].map(extract).join('\n');
const { amountDistributed, dividendCeiling, distributionLayers, corporateGain } =
  new Function(code + '; return {amountDistributed, dividendCeiling, distributionLayers, corporateGain};')();

let fail = 0;
const ok = (cond, label) => { if (!cond) fail++; console.log(`  ${cond ? 'PASS' : '**FAIL**'}  ${label}`); };
const split = (amount, cep, aep, day, basis) => distributionLayers(amount, dividendCeiling(cep, aep, day, 365).ceiling, basis);
const eq = (L, d, r, g) => L.dividend === d && L.returnOfCapital === r && L.gain === g;

console.log('1. roadmap cases');
const amt = amountDistributed(100, 50000, 30000);
ok(amt === 20100, 'chapter: $100 cash + $50,000 land - $30,000 mortgage = $20,100 (§ 301(b)(2))');
const ch = split(amt, 10000, 5000, 182, 3000);
ok(eq(ch, 15000, 3000, 2100) && ch.basisAfter === 0, 'chapter: 15,000 dividend + 3,000 return of capital + 2,100 gain; basis to 0');
const a = split(50000, 40000, 0, 182, 15000);
ok(eq(a, 40000, 10000, 0) && a.basisAfter === 5000, '50,000 vs E&P 40,000, basis 15,000: 40,000 dividend + 10,000 return of capital; basis 5,000');
ok(eq(split(70000, 40000, 0, 182, 15000), 40000, 15000, 15000), '70,000, same: 40,000 + 15,000 + 15,000 gain');

console.log('\n2. the four E&P cases');
ok(dividendCeiling(30000, -50000, 100, 365).ceiling === 30000, 'current +30,000 / accumulated -50,000: dividend up to 30,000 (§ 316(a)(2))');
ok(dividendCeiling(10000, 5000, 1, 365).ceiling === 15000, 'both positive: current plus accumulated');
ok(dividendCeiling(-20000, 100000, 365, 365).ceiling === Math.round(100000 - 20000 * 364 / 365), 'accumulated 100,000, current -20,000, December 31: deficit through December 30, 80,055 (Reg. § 1.316-2(b); Rev. Rul. 74-164)');
ok(dividendCeiling(-20000, 100000, 182, 365).ceiling === Math.round(100000 - 20000 * 181 / 365), 'same, July 1 (day 182): deficit prorated to the day before, 90,082');
ok(dividendCeiling(-200000, 100000, 365, 365).ceiling === 0, 'deficit to date larger than accumulated: nothing');
ok(dividendCeiling(0, 50000, 200, 365).ceiling === 50000, 'current zero, accumulated 50,000: 50,000');
ok(dividendCeiling(-10000, -5000, 200, 365).ceiling === 0 && dividendCeiling(0, 0, 1, 365).ceiling === 0, 'both zero or negative: nothing');
ok(dividendCeiling(30000, 20000, 1, 365).ceiling === dividendCeiling(30000, 20000, 365, 365).ceiling, 'positive current E&P: the date does not matter');

console.log('\n3. the corporation (§ 311)');
const up = corporateGain(50000, 35000, 0);
ok(up.gain === 15000 && up.disallowedLoss === 0, 'appreciated land, value 50,000, basis 35,000: § 311(b) gain 15,000');
const down = corporateGain(30000, 50000, 0);
ok(down.gain === 0 && down.disallowedLoss === 20000, 'loss property: no loss recognized (§ 311(a))');
const debt = corporateGain(40000, 30000, 60000);
ok(debt.gain === 30000, 'liability 60,000 over value 40,000: value treated as 60,000, gain 30,000 (§ 311(b)(2), § 336(b))');
ok(amountDistributed(0, 40000, 60000) === 0, 'same: the shareholder\'s amount is not below zero');
ok(corporateGain(0, 0, 0).gain === 0, 'cash only: no corporate gain');
const cashDebt = corporateGain(0, 0, 30000);
ok(cashDebt.gain === 0 && cashDebt.disallowedLoss === 0, 'cash only with a liability: no property, so no § 311(b) gain');

console.log('\n4. sweep against the independent waterfall ($2,500 grid)');
let bad = 0, n = 0;
for (let amount = 0; amount <= 60000; amount += 2500)
  for (let cep = -40000; cep <= 40000; cep += 10000)
    for (let aep = -40000; aep <= 40000; aep += 10000)
      for (const day of [1, 182, 365])
        for (let basis = 0; basis <= 30000; basis += 7500) {
          n++;
          let ceil;
          if (cep > 0) ceil = cep + Math.max(0, aep);
          else ceil = aep > 0 ? Math.max(0, Math.round(aep + cep * (day - 1) / 365)) : 0;
          const d = Math.min(amount, ceil), r = Math.min(amount - d, basis), g = amount - d - r;
          const L = split(amount, cep, aep, day, basis);
          if (!eq(L, d, r, g) || L.basisAfter !== basis - r) bad++;
          if (L.dividend + L.returnOfCapital + L.gain !== amount) bad++;
          if (L.gain > 0 && L.basisAfter !== 0) bad++;           // gain only after basis is used up
          if (L.returnOfCapital > 0 && L.dividend !== Math.min(amount, ceil)) bad++;
        }
ok(bad === 0, `${n.toLocaleString()} combinations, ${bad} mismatches`);

console.log(fail ? `\n${fail} check(s) FAILED` : '\nall checks passed');
process.exit(fail ? 1 : 0);
