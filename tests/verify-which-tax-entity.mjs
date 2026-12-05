import { createRequire } from 'module';
import path from 'path';

/* Four wrappers engine: loads the shipped assets/js/four-wrappers.js (the
   same file the Which Tax Entity page loads) and checks it against cases
   worked by hand from the chapter 7.1 roadmap brief ("Same profit, four
   wrappers"), IRC §§ 11(b), 199A, 1401, 1402, 164(f), 1411, 3101, 3111, and
   the wage bases in IRS Publication 15 (2025) and IRS Topic No. 751 (2026).
   Expected figures were worked on paper, not copied from the engine.

       node tests/verify-which-tax-entity.mjs        (run from the repo root)
*/
const require = createRequire(import.meta.url);
const FW = require(path.resolve('assets/js/four-wrappers.js'));

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b, tol = 0.011) => Math.abs(a - b) < tol;

/* The base case: 100,000 of profit, a 37% owner, 20% + 3.8% on dividends,
   60,000 S salary, full § 199A, single, 2025. */
const BASE = { year: 2025, profit: 100000, ordinaryRate: 37, qdRate: 20, niit: true, distributedPct: 100,
               salary: 60000, qbiFull: true, payroll: true, filingStatus: 'single' };
const run = (over = {}) => FW.compare({ ...BASE, ...over });

console.log('year-dependent figures:');
check('2025 wage base 176,100 (IRS Pub. 15 (2025))', FW.DATA[2025].wageBase === 176100);
check('2026 wage base 184,500 (IRS Topic 751)', FW.DATA[2026].wageBase === 184500);

console.log('\nC corporation (§ 11(b) 21%; § 1(h)(11); § 1411):');
let r = run({ distributedPct: 0 });
check('retains everything: 100,000 × 21% = 21,000, no owner tax, 21%',
  near(r.byKey.c.entityTax, 21000) && near(r.byKey.c.ownerTax, 0) && near(r.byKey.c.total, 21000) && near(r.byKey.c.rate, 0.21, 1e-9));
r = run();
check('fully distributed at 23.8%: 21,000 + 79,000 × 23.8% = 39,802 (roadmap)',
  near(r.byKey.c.ownerTax, 18802) && near(r.byKey.c.total, 39802) && near(r.byKey.c.rate, 0.39802, 1e-9));
check('the 3.8% NIIT part is 79,000 × 3.8% = 3,002', near(r.byKey.c.niitTax, 3002));
r = run({ qdRate: 15, niit: false });
check('fully distributed at 15%, no NIIT: 21,000 + 11,850 = 32,850 (roadmap)', near(r.byKey.c.total, 32850));
r = run({ distributedPct: 50 });
check('half distributed: dividend 39,500, retained 39,500, owner tax 9,401, total 30,401',
  near(r.byKey.c.dividend, 39500) && near(r.byKey.c.retained, 39500) && near(r.byKey.c.ownerTax, 9401) && near(r.byKey.c.total, 30401));
check('no payroll or SE tax on dividends (§§ 3121(a), 1402(a)(2))', near(r.byKey.c.payrollTax, 0));

console.log('\nPartnership and sole proprietorship (§§ 199A, 1401, 1402, 164(f)):');
r = run({ payroll: false });
check('full 20% QBI, SE ignored: 80,000 × 37% = 29,600 (roadmap)',
  near(r.byKey.p.qbiDeduction, 20000) && near(r.byKey.p.ownerTax, 29600) && near(r.byKey.p.total, 29600));
check('sole proprietorship taxed the same as the partnership', near(r.byKey.sp.total, r.byKey.p.total));
r = run();
check('SE tax: 92.35% × 100,000 = 92,350 × 15.3% = 14,129.55 (roadmap)',
  near(r.byKey.p.nese, 92350) && near(r.byKey.p.payrollTax, 14129.55));
check('half-SE deduction 7,064.78; QBI 92,935.23; § 199A 18,587.05 (Reg. § 1.199A-3(b)(1)(vi))',
  near(r.byKey.p.halfSE, 7064.78) && near(r.byKey.p.qbi, 92935.23) && near(r.byKey.p.qbiDeduction, 18587.05));
check('owner tax 74,348.18 × 37% = 27,508.83; total 41,638.38',
  near(r.byKey.p.ownerTax, 27508.83) && near(r.byKey.p.total, 41638.38));
r = run({ profit: 400, salary: 0 });
check('NESE 369.40 is under $400: no SE tax (§ 1402(b)(2))', near(r.byKey.p.payrollTax, 0));
r = run({ profit: 434, salary: 0 });
check('NESE 400.80 reaches $400: SE tax 400.80 × 15.3% = 61.32', near(r.byKey.p.payrollTax, 61.32));

console.log('\nS corporation (§§ 3101, 3111, 199A(c)(4)(A)):');
r = run();
check('payroll on 60,000 salary: 60,000 × 15.3% = 9,180 (roadmap)', near(r.byKey.s.payrollTax, 9180));
check('payroll-type saving vs partnership: 14,129.55 − 9,180 = 4,949.55 (roadmap)',
  near(r.byKey.p.payrollTax - r.byKey.s.payrollTax, 4949.55));
check('employer half 4,590 deducted: pass-through 35,410, § 199A 7,082',
  near(r.byKey.s.employerPayroll, 4590) && near(r.byKey.s.passThrough, 35410) && near(r.byKey.s.qbiDeduction, 7082));
check('owner tax (60,000 + 35,410 − 7,082) × 37% = 32,681.36; total 41,861.36; no entity tax',
  near(r.byKey.s.ownerTax, 32681.36) && near(r.byKey.s.total, 41861.36) && near(r.byKey.s.entityTax, 0));
r = run({ payroll: false });
check('payroll ignored: pass-through 40,000, § 199A 8,000, (100,000 − 8,000) × 37% = 34,040',
  near(r.byKey.s.passThrough, 40000) && near(r.byKey.s.qbiDeduction, 8000) && near(r.byKey.s.total, 34040));
r = run({ payroll: false, qbiFull: false });
check('no § 199A, no payroll: S and partnership both 100,000 × 37% = 37,000',
  near(r.byKey.s.total, 37000) && near(r.byKey.p.total, 37000));
check('...and all three pass-throughs tie for the lowest total, under the C corporation\'s 39,802',
  r.lowest.join() === 's,p,sp');

console.log('\nwage base and the 0.9% Additional Medicare Tax:');
const hi = { profit: 300000, salary: 200000 };
r = run(hi);
check('2025 partnership on 300,000: NESE 277,050; 12.4% of 176,100 = 21,836.40; 2.9% = 8,034.45',
  near(r.byKey.p.nese, 277050) && near(r.byKey.p.seSS, 21836.40) && near(r.byKey.p.seMedicare, 8034.45));
check('single: 0.9% × (277,050 − 200,000) = 693.45; SE total 30,564.30; half-SE excludes the 0.9% (§ 164(f)(1)): 14,935.43',
  near(r.byKey.p.addlMedicare, 693.45) && near(r.byKey.p.payrollTax, 30564.30) && near(r.byKey.p.halfSE, 14935.43));
r = run({ ...hi, year: 2026 });
check('2026: 12.4% × 184,500 = 22,878; SE total 31,605.90', near(r.byKey.p.seSS, 22878) && near(r.byKey.p.payrollTax, 31605.90));
r = run({ ...hi, filingStatus: 'mfj' });
check('married filing jointly: 0.9% × (277,050 − 250,000) = 243.45', near(r.byKey.p.addlMedicare, 243.45));
r = run({ ...hi, filingStatus: 'mfs' });
check('married filing separately: 0.9% × (277,050 − 125,000) = 1,368.45', near(r.byKey.p.addlMedicare, 1368.45));
r = run(hi);
check('S salary 200,000 (2025): each half 10,918.20 + 2,900; payroll 27,636.40; no 0.9% at the 200,000 threshold',
  near(r.byKey.s.employerPayroll, 13818.20) && near(r.byKey.s.addlMedicare, 0) && near(r.byKey.s.payrollTax, 27636.40));
r = run({ profit: 300000, salary: 250000 });
check('S salary 250,000: halves 10,918.20 + 3,625; 0.9% × 50,000 = 450; payroll 29,536.40',
  near(r.byKey.s.addlMedicare, 450) && near(r.byKey.s.payrollTax, 29536.40));

console.log('\nwarnings and edges:');
check('salary 0 with profit: reasonable-compensation warning', run({ salary: 0 }).warnings.length === 1);
check('salary 60,000: no warning', run().warnings.length === 0);
check('0% dividend rate with NIIT ticked: a warning, not an error (§ 1(h)(1)(B) vs § 1411(b) thresholds)',
  (() => { const x = run({ qdRate: 0 }); return x.warnings.length === 1 && /0% rate/.test(x.warnings[0]); })());
check('0% dividend rate without NIIT: no warning', run({ qdRate: 0, niit: false }).warnings.length === 0);
check('profit 0: rate is null, no warning', (() => { const x = run({ profit: 0, salary: 0 }); return x.byKey.c.rate === null && x.warnings.length === 0; })());
check('salary that uses the whole profit with its employer tax (100,000 × 1.0765 = 107,650) is accepted',
  near(run({ profit: 107650, salary: 100000 }).byKey.s.passThrough, 0));

console.log('\ninput checks:');
const throws = (over) => { try { run(over); return false; } catch (e) { return e instanceof RangeError && e.problems.length > 0; } };
check('negative profit is rejected', throws({ profit: -1 }));
check('a rate over 100% is rejected', throws({ ordinaryRate: 101 }));
check('a distributed share over 100% is rejected', throws({ distributedPct: 120 }));
check('salary plus employer tax over profit is rejected (95,000 × 1.0765 > 100,000)', throws({ salary: 95000 }));
check('salary over profit is rejected with payroll off', throws({ salary: 100001, payroll: false }));
check('a year with no data (2024) is rejected', throws({ year: 2024 }));
check('an unknown filing status is rejected', throws({ filingStatus: 'x' }));

console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
