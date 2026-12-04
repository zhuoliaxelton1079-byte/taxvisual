import fs from 'fs';

/* Unified transfer tax: extracts the model from the shipped page and checks
   it against the workbook tabs "Gift Tax" (rows 10–74, rate schedule
   C86:C97) and "Estate Tax" (rows 29–66), chained as the workbook chains
   them. Then checks by exhaustion that the gift taxes, the credit and the
   estate tax add up to one tax on all transfers, and that the credit-line
   geometry the chart draws matches the model.

       node tests/verify-unified-transfer-tax.mjs tools/unified-transfer-tax/index.html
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
const constNames = ['RATE_SCHEDULE', 'AMOUNTS', 'ASSETS', 'DEDUCTIONS', 'WORKBOOK'];
const consts = constNames.map(n => src.match(new RegExp('const ' + n + ' = [\\s\\S]*?;\\n'))[0]).join('\n');
const names = ['unifiedTax', 'taxInverse', 'marginalRate', 'curvePoints', 'giftYear', 'giftTax', 'estateTax', 'unifiedTransfer'];
const M = new Function(consts + names.map(extract).join('\n') + '; return {' + names.concat(constNames).join(',') + '};')();
const { unifiedTax, taxInverse, marginalRate, curvePoints, giftTax, estateTax, unifiedTransfer, WORKBOOK, AMOUNTS } = M;

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b) => Math.abs(a - b) < 1e-6;
const clone = o => JSON.parse(JSON.stringify(o));

console.log('rate schedule and exclusion table (Gift Tax C86:C97, A101:D121):');
const C = [0, 1800, 3800, 8200, 13000, 18200, 23800, 38800, 70800, 155800, 248300, 345800];
check('tax at each bracket floor', M.RATE_SCHEDULE.every((b, k) => near(unifiedTax(b[0]), C[k])));
check('tax on 1,000,000 = 345,800; 5,450,000 = 2,125,800; 15,000,000 = 5,945,800', near(unifiedTax(1e6), 345800) && near(unifiedTax(5450000), 2125800) && near(unifiedTax(15e6), 5945800));
check('21 years, 2006–2026; 2026 = 15,000,000 / 19,000', Object.keys(AMOUNTS).length === 21 && AMOUNTS[2026][1] === 15e6 && AMOUNTS[2026][2] === 19000 && AMOUNTS[2006][2] === 12000);

const R = unifiedTransfer(WORKBOOK), [a, b] = R.gifts.years, e = R.estate, L = R.lifetime;
console.log('\nGift Tax tab, 2006 (rows 10–36):');
check('B10 12,000; B11 1,000,000; F13:F16 1,988,000 / 1,488,000 / 0 / 0', a.annual === 12000 && a.exclusion === 1e6 && a.donees.map(d => d.taxable).join() === '1988000,1488000,0,0');
check('B22–B25: 3,612,000 − 48,000 − 88,000 = 3,476,000', near(a.a, 3612000) && near(a.b, 48000) && near(a.c, 88000) && near(a.d, 3476000));
check('B28–B30: 1,336,200 − 0 = 1,336,200', near(a.g, 1336200) && near(a.h, 0) && near(a.i, 1336200));
check('B31–B36: credit 345,800, payable 990,400, used 345,800, left 0', near(a.j, 345800) && near(a.l, 345800) && near(a.m, 990400) && near(a.n, 345800) && near(a.o, 0));
console.log('\nGift Tax tab, 2016 (rows 40–66):');
check('B40 14,000; B41 5,450,000; B55 taxable 1,972,000', b.annual === 14000 && b.exclusion === 5450000 && near(b.d, 1972000));
check('B56–B60: 3,476,000 prior, 5,448,000 total, 2,125,000 − 1,336,200 = 788,800', near(b.e, 3476000) && near(b.f, 5448000) && near(b.g, 2125000) && near(b.h, 1336200) && near(b.i, 788800));
check('B61–B66: 2,125,800 − 345,800 = 1,780,000; payable 0; used 1,134,600; left 991,200', near(b.j, 2125800) && near(b.k, 345800) && near(b.l, 1780000) && near(b.m, 0) && near(b.n, 1134600) && near(b.o, 991200));
check('B74:C74 carried to the estate: 5,448,000 and 990,400', near(R.gifts.adjustedTaxableGifts, 5448000) && near(R.gifts.giftTaxPayable, 990400));

console.log('\nEstate Tax tab (rows 29–66), with the gifts carried in:');
check('B36 trust 117,080; B37 gross estate 15,487,080', near(e.trustInterest, 117080) && near(e.gross, 15487080));
check('B38–B42: debts 0, marital 0, charitable 2,500,000, taxable estate 12,987,080', near(e.debts, 0) && near(e.marital, 0) && near(e.charitable, 2500000) && near(e.taxableEstate, 12987080));
check('B50 5,448,000; B51 18,435,080; B52 7,319,832', near(e.gifts, 5448000) && near(e.base, 18435080) && near(e.tentative, 7319832));
check('B53 −990,400; B54 6,329,432; B55 15,000,000; B56 5,945,800', near(e.giftTax, 990400) && near(e.beforeCredit, 6329432) && near(e.exclusion, 15e6) && near(e.credit, 5945800));
check('B57 net estate tax 383,632', near(e.net, 383632));
check('B61–B64 lifetime transfer tax 990,400 + 0 + 383,632 = 1,374,032', near(L.giftTaxes[0], 990400) && near(L.giftTaxes[1], 0) && near(L.estateTax, 383632) && near(L.total, 1374032));
check('B66 average rate 0.0745335523…', Math.abs(L.avgRate - 0.07453355233608967) < 1e-12);

console.log('\none tax on everything:');
check('tax on all 18,435,080 = 7,319,832 = credit 5,945,800 + gift tax 990,400 + estate tax 383,632', near(L.taxOnAll, 7319832) && near(L.creditUsed, 5945800) && near(L.creditUsed + L.giftTaxes[0] + L.giftTaxes[1] + L.estateTax, L.taxOnAll));
check('the credit used is the whole credit at death, no more', near(L.creditUsed, e.credit) && L.creditUnused === 0);

console.log('\nthe three slices and credit lines the chart draws:');
const ev = R.events;
check('slices join end to end: 0 → 3,476,000 → 5,448,000 → 18,435,080', ev[0].x0 === 0 && near(ev[0].x1, ev[1].x0) && near(ev[1].x1, ev[2].x0) && near(ev[2].x1, 18435080));
check('2006 line at 345,800 reached at 1,000,000; 2016 at 3,116,200 reached at 7,926,000', near(ev[0].room, 345800) && near(ev[0].reach, 1e6) && near(ev[1].room, 3116200) && near(ev[1].reach, 7926000));
check('death: line at 6,936,200 reached at 17,476,000; last 959,080 at 40% = 383,632', near(ev[2].room, 6936200) && near(ev[2].reach, 17476000) && near((ev[2].x1 - ev[2].reach) * 0.4, ev[2].due) && marginalRate(ev[2].x1) === 0.4);

console.log('\nother facts:');
const recent = clone(WORKBOOK); recent.gifts.years[0].year = 2018; recent.gifts.years[1].year = 2026;
const rr = unifiedTransfer(recent);
check('gifts in 2018 and 2026: no gift tax; all transfer tax falls at death', rr.lifetime.giftTaxes.every(t => t === 0) && near(rr.lifetime.total, rr.estate.net) && near(rr.estate.net, unifiedTax(rr.estate.base) - unifiedTax(15e6)));
const married = clone(WORKBOOK); married.estate.married = true; married.estate.toSpouse = 8e6;
const mr = unifiedTransfer(married);
check('married, 8,000,000 to the spouse: no estate tax, credit left unused', mr.estate.net === 0 && near(mr.lifetime.creditUnused, mr.estate.room - mr.estate.tentative));
const unm = clone(WORKBOOK); unm.estate.toSpouse = 8e6;
check('unmarried: a bequest to a spouse is not deducted (B40)', near(unifiedTransfer(unm).estate.taxableEstate, 12987080));
const sp = clone(WORKBOOK); sp.gifts.years[0].donees[1].type = 'spouse';
check('2006 stock to a spouse: 1,488,000 marital deduction, 2006 tax 297,600', near(unifiedTransfer(sp).gifts.years[0].m, unifiedTax(1988000) - 345800));
check('death before the last gift year is rejected', (() => { const x = clone(WORKBOOK); x.estate.year = 2010; try { unifiedTransfer(x); return false; } catch (err) { return err instanceof RangeError; } })());
check('a year with no table entry is rejected', (() => { const x = clone(WORKBOOK); x.estate.year = 2027; try { unifiedTransfer(x); return false; } catch (err) { return err instanceof RangeError; } })());

console.log('\nby exhaustion:');
const years = Object.keys(AMOUNTS).map(Number);
const fmvs = [0, 5000, 14000, 19000, 250000, 1e6, 4e6, 12e6];
const types = ['individual', 'spouse', 'charity'];
const estates = [0, 1e6, 6e6, 12987080, 4e7];
let n = 0, bad = null;
for (let k = 0; k < 6000; k++){
  const y1 = years[k % (years.length - 1)];
  const later = years.filter(y => y > y1), y2 = later[(k >> 2) % later.length];
  const deaths = years.filter(y => y >= y2), yd = deaths[(k >> 3) % deaths.length];
  const mk = s => [0, 1, 2, 3].map(j => ({ label:'d' + j, fmv:fmvs[(k * (j + 3) + s * 5 + j) % fmvs.length], type:types[(k + j * s) % 3] }));
  const f = clone(WORKBOOK);
  f.gifts.years = [{ year:y1, donees:mk(1) }, { year:y2, donees:mk(2) }];
  Object.assign(f.estate, { year:yd, auto:0, effects:0, investments:0, residence:0, insurance:0, realEstate:0, trust:0, toCharity:0, cash:estates[k % estates.length] });
  const r = unifiedTransfer(f); n++;
  const Lr = r.lifetime;
  let ok = near(Lr.creditUsed + Lr.giftTaxes[0] + Lr.giftTaxes[1] + Lr.estateTax, Lr.taxOnAll)      /* one tax on everything */
    && Lr.creditUsed >= -1e-6 && Lr.creditUsed <= r.estate.credit + 1e-6                            /* never more than one credit */
    && near(Lr.creditUnused, Math.max(0, r.estate.credit - Lr.creditUsed));
  let paid = 0;
  r.events.forEach(z => {
    ok = ok && near(z.due, Math.max(0, z.t1 - Math.max(z.t0, z.room)))                              /* tax due = the column above the line */
      && near(unifiedTax(z.reach), z.room) && near(z.paidBefore, paid) && near(unifiedTax(z.x1), z.t1) && z.due >= 0;
    paid += z.due;
  });
  r.gifts.years.forEach(y => { ok = ok && near(y.room, Math.max(y.h, y.j + y.paidBefore)) && near(y.n + y.paidBefore + y.m, y.g); });
  if (!ok && !bad) bad = f;
}
check(n + ' random lifetimes: gift taxes + credit + estate tax = tax on all transfers; one credit; tax = column above the line', !bad);
if (bad) console.log(JSON.stringify(bad));

const pts = curvePoints(20e6);
let onCurve = true;
for (let x = 0; x <= 20e6; x += 12345.6){
  const k = pts.findIndex((p, i) => i + 1 < pts.length && x >= p[0] && x <= pts[i + 1][0]);
  const [p, q] = [pts[k], pts[k + 1]];
  onCurve = onCurve && near(p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]), unifiedTax(x));
}
check('the drawn polyline (bracket knots) equals the schedule at every point', onCurve);
check('taxInverse inverts the schedule in every bracket', M.RATE_SCHEDULE.every(bk => near(taxInverse(unifiedTax(bk[0] + 777)), bk[0] + 777)));

console.log(fail ? '\n' + fail + ' FAILED' : '\nall passed');
process.exit(fail ? 1 : 0);
