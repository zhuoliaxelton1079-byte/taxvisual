import fs from 'fs';

/* Loss limitation order: extracts the model from the shipped page and checks
   it against the workbook tab "Loss Limitation Order" (rows 19–87) and
   hand-computed cases for the parts the tab leaves out (debt, material
   participation, §461(l), the NOL).

       node tests/verify-loss-limitation-order.mjs tools/loss-limitation-order/index.html
*/
const src = fs.readFileSync(process.argv[2], 'utf8');
function extract(name){
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('not found: ' + name);
  let i = src.indexOf('{', start), depth = 0, j = i;
  for (; j < src.length; j++){
    if (src[j] === '{') depth++;
    else if (src[j] === '}' && --depth === 0) { j++; break; }
  }
  return src.slice(start, j);
}
const consts = ['YEAR_RULES', 'NOL_LIMIT', 'CAP_LOSS_LIMIT', 'YEARS', 'WORKBOOK', 'ACTIVE']
  .map(n => src.match(new RegExp('const ' + n + ' = [\\s\\S]*?;\\n'))[0]).join('\n');
const names = ['lossOrder', 'taxYearChoices'];
const M = new Function(consts + names.map(extract).join('\n') + '; return {' + names.join(',') + ', WORKBOOK, ACTIVE, YEAR_RULES};')();
const { lossOrder, taxYearChoices, WORKBOOK, ACTIVE, YEAR_RULES } = M;

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b) => Math.abs(a - b) < 1e-6;
const row = (r, fn) => r.years.map(fn);
const eq = (a, b) => a.length === b.length && a.every((v, k) => near(v, b[k]));
const reconciles = r => near(r.totals.loss, r.totals.deducted + r.totals.carriedTotal + r.totals.expired);

console.log('published figures:');
check('2025 §461(l) 313,000 / 626,000 (Rev. Proc. 2024-40 §2.32)', YEAR_RULES[2025].ebl.single === 313000 && YEAR_RULES[2025].ebl.joint === 626000);
check('2026 §461(l) 256,000 / 512,000 (Rev. Proc. 2025-32 §4.31)', YEAR_RULES[2026].ebl.single === 256000 && YEAR_RULES[2026].ebl.joint === 512000);
check('standard deductions 15,750 / 31,500 (2025), 16,100 / 32,200 (2026)',
  YEAR_RULES[2025].std.single === 15750 && YEAR_RULES[2025].std.joint === 31500 && YEAR_RULES[2026].std.single === 16100 && YEAR_RULES[2026].std.joint === 32200);
check('2027 is review pending and rejected', !taxYearChoices(2027)[1].reviewed && (() => { try { lossOrder({ ...WORKBOOK, ruleYear:2027 }); return false; } catch (e) { return e instanceof RangeError; } })());

for (const ry of [2025, 2026]) {
  const r = lossOrder({ ...WORKBOOK, ruleYear:ry });
  console.log('\nworkbook example, ' + ry + ' figures:');
  check('row 19 share: −54,000, 9,000, 3,000, 3,000, 0', eq(row(r, y => y.share), [-54000, 9000, 3000, 3000, 0]));
  check('row 30 basis available: 20,000, 39,000, 8,000, 11,000, 11,000', eq(row(r, y => y.b.limit), [20000, 39000, 8000, 11000, 11000]));
  check('row 32 allowed by basis: 20,000, 34,000, 0, 0, 0', eq(row(r, y => y.b.pass), [20000, 34000, 0, 0, 0]));
  check('row 33 basis-suspended: 34,000, 0, 0, 0, 0', eq(row(r, y => y.b.hold), [34000, 0, 0, 0, 0]));
  check('row 34 ending basis: 0, 5,000, 8,000, 11,000, 11,000', eq(row(r, y => y.b.end), [0, 5000, 8000, 11000, 11000]));
  check('rows 42 (before sale) at-risk available: 20,000, 39,000, 8,000, 11,000', eq(row(r, y => y.a.limit).slice(0, 4), [20000, 39000, 8000, 11000]));
  check('row 44 allowed by at-risk: 20,000, 34,000, 0, 0, 0; row 45 nothing held', eq(row(r, y => y.a.pass), [20000, 34000, 0, 0, 0]) && eq(row(r, y => y.a.hold), [0, 0, 0, 0, 0]));
  check('row 55 passive available: 20,000, 44,000, 27,000, 22,000, 17,000', eq(row(r, y => y.p.test), [20000, 44000, 27000, 22000, 17000]));
  check('row 59 passive income: 10,000, 17,000, 5,000, 5,000, 9,000', eq(row(r, y => y.p.income), [10000, 17000, 5000, 5000, 9000]));
  check('row 60 passive allowed: 10,000, 17,000, 5,000, 5,000, 17,000', eq(row(r, y => y.p.pass), [10000, 17000, 5000, 5000, 17000]));
  check('rows 61–62 year 5: 9,000 against passive income, 8,000 freed', near(r.years[4].p.vsIncome, 9000) && near(r.years[4].p.freed, 8000));
  check('row 63 passive suspended: 10,000, 27,000, 22,000, 17,000, 0', eq(row(r, y => y.p.hold), [10000, 27000, 22000, 17000, 0]));
  check('row 71 gain on sale: 0, 0, 0, 0, 9,000', eq(row(r, y => y.gain), [0, 0, 0, 0, 9000]));
  check('row 79 AGI: 50,000, 55,000, 63,000, 65,000, 62,000', eq(row(r, y => y.agi), [50000, 55000, 63000, 65000, 62000]));
  check('§461(l) and NOL never bind', r.years.every(y => y.e.hold === 0 && y.o.out === 0));
  check('rows 83–87: 54,000 = 46,000 + 8,000 + 0, reconciles', near(r.totals.loss, 54000) && near(r.totals.vsPassive, 46000) && near(r.totals.freed, 8000) && near(r.totals.carriedTotal, 0) && reconciles(r));
}

console.log('\nfacts that change the order:');
const noSale = lossOrder({ ...WORKBOOK, soldIn:0 });
check('no sale: 17,000 still held as passive loss after year 5', near(noSale.totals.carried.passive, 17000) && noSale.years[4].p.freed === 0 && reconciles(noSale));
const early = lossOrder({ ...WORKBOOK, soldIn:1, realized:0 });
check('sold at end of year 1 for $0: 34,000 basis-held loss is lost', near(early.years[0].expired, 34000) && near(early.totals.expired, 34000) && reconciles(early));
check('…all 20,000 passing basis is freed in year 1; later years ignore the partnership', near(early.years[0].p.pass, 20000) && early.years.slice(1).every(y => y.share === 0 && y.deducted === 0));
const debt = lossOrder({ ...WORKBOOK, debt:30000, soldIn:0 });
check('nonrecourse debt 30,000: basis lets 50,000 through, at-risk holds 30,000', near(debt.years[0].b.pass, 50000) && near(debt.years[0].b.hold, 4000) && near(debt.years[0].a.pass, 20000) && near(debt.years[0].a.hold, 30000));
check('…basis is reduced by the loss allowed under §704(d), not §465', near(debt.years[0].b.end, 0) && near(debt.years[0].a.end, 0) && reconciles(debt));
const debtSale = lossOrder({ ...WORKBOOK, debt:30000, soldIn:5, realized:20000 });
check('…sold: debt relief is realized, gain lets at-risk-held loss through', debtSale.years[4].realized === 50000 && debtSale.years[4].a.gainAdd > 0 && reconciles(debtSale));
const mat = lossOrder({ ...WORKBOOK, material:true, soldIn:0 });
check('material participation: passive hurdle open, 20,000 deducted in year 1', mat.years.every(y => y.p.hold === 0) && near(mat.years[0].deducted, 20000) && near(mat.years[0].agi, 40000));

console.log('\n§461(l) and the NOL (2026, single):');
const a = lossOrder(ACTIVE);
const y1 = a.years[0];
check('year 1: basis 700,000 passes, holds 200,000', near(y1.b.pass, 700000) && near(y1.b.hold, 200000));
check('year 1: at-risk 400,000 passes, holds 300,000', near(y1.a.pass, 400000) && near(y1.a.hold, 300000));
check('year 1: §461(l) allows 256,000; 144,000 becomes NOL', near(y1.e.pass, 256000) && near(y1.e.hold, 144000) && near(y1.o.out, 144000));
check('year 1: NOL not used the year it arises; AGI 450,000 − 256,000', y1.o.pass === 0 && near(y1.agi, 194000));
check('year 2: NOL 144,000 used in full (80% × 433,900 = 347,120)', near(a.years[1].o.limit, 347120) && near(a.years[1].o.pass, 144000) && near(a.years[1].agi, 306000));
check('reconciles', reconciles(a));
const joint = lossOrder({ ...ACTIVE, status:'joint' });
check('joint threshold 512,000: §461(l) does not bind on 400,000', joint.years[0].e.hold === 0 && near(joint.years[0].deducted, 400000));
const big = lossOrder({ ...ACTIVE, debt:0, basis0:2000000, agiBefore:[100000, 100000, 100000, 100000, 100000], entity:[-1800000, 0, 0, 0, 0] });
const by = big.years;
check('900,000 loss vs 100,000 income: 256,000 allowed, 644,000 NOL', near(by[0].e.pass, 256000) && near(by[0].e.hold, 644000));
check('…AGI would be −156,000: that part is NOL too, 100,000 deducted', near(by[0].nolNew, 156000) && near(by[0].deducted, 100000) && near(by[0].o.out, 800000));
check('…year 2 NOL limited to 80% × (100,000 − 16,100) = 67,120', near(by[1].o.pass, 67120) && near(by[1].o.out, 800000 - 67120));
check('…reconciles with NOL still carried', near(big.totals.carried.nol, 800000 - 4 * 67120) && reconciles(big));
const pasSale = lossOrder({ ...WORKBOOK, entity:[-3000000, 0, 0, 0, 0], basis0:900000, soldIn:3, realized:0, agiBefore:[100000, 100000, 100000, 100000, 100000] });
check('passive owner: §461(l) bites only in the sale year, when 900,000 is freed', pasSale.years[0].e.hold === 0 && pasSale.years[2].e.hold > 0 && reconciles(pasSale));
const loss = lossOrder({ ...WORKBOOK, soldIn:5, realized:0 });
check('loss on the sale: 11,000, only 3,000 against other income', near(loss.years[4].gain, -11000) && near(loss.years[4].gainInAgi, -3000) && near(loss.years[4].capLossUnused, 8000));

console.log('\nby exhaustion: every dollar reconciles, nothing goes negative');
let n = 0, bad = 0, seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = arr => arr[Math.floor(rnd() * arr.length)];
for (let k = 0; k < 4000; k++){
  const f = { status:pick(['single', 'joint']), ruleYear:pick([2025, 2026]), own:pick([0.1, 0.3, 0.5, 1]), basis0:pick([0, 20000, 150000, 600000]),
    debt:pick([0, 50000, 400000]), material:rnd() < 0.5, soldIn:pick([0, 1, 3, 5]), realized:pick([0, 20000, 500000]),
    entity:[0, 0, 0, 0, 0].map(() => pick([-2000000, -400000, -60000, 0, 30000, 300000])), contrib:[0, 0, 0, 0, 0].map(() => pick([0, 0, 50000])),
    otherPassive:[0, 0, 0, 0, 0].map(() => pick([0, 5000, 80000])), agiBefore:[0, 0, 0, 0, 0].map(() => pick([0, 60000, 450000])) };
  const r = lossOrder(f); n++;
  const neg = r.years.some(y => [y.b.pass, y.b.hold, y.a.pass, y.a.hold, y.p.pass, y.p.hold, y.e.pass, y.e.hold, y.o.pass, y.o.out, y.deducted].some(v => v < -1e-9));
  const order = r.years.every(y => y.a.test <= y.b.pass + y.a.carriedIn + 1e-9 && y.e.test === y.p.pass && y.b.pass <= y.b.limit + 1e-9);
  if (!reconciles(r) || neg || !order) bad++;
}
check(n + ' random scenarios: loss = deducted + carried + lost; no hurdle negative; strict order', bad === 0);

console.log(fail ? '\n' + fail + ' FAILED' : '\nall passed');
process.exit(fail ? 1 : 0);
