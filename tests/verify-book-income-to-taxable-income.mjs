import { createRequire } from 'module';
import path from 'path';

/* Corporate taxable-income ladder: loads the shipped assets/js/corp-ladder.js
   (the same file tools/book-income-to-taxable-income/index.html loads) and
   checks it against cases worked by hand from the Code: §§ 11(b), 170(b)(2)
   and (d)(2) (as amended by P.L. 119-21 § 70426 for tax years beginning after
   2025), 243, 246(b), 172(a)(2), 1212(a)(1). The Maple Ridge case is the
   tool's worked example (flowcharts/M5-C2-03-PF, tax-reviewed 2026-12-04).
   Every expected figure below was worked out by hand, not read off the
   engine.

       node tests/verify-book-income-to-taxable-income.mjs   (run from the repo root)
*/
const require = createRequire(import.meta.url);
const CL = require(path.resolve('assets/js/corp-ladder.js'));

let fail = 0, count = 0;
function check(name, ok){ count++; if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b, tol = 0.011) => Math.abs(a - b) < tol;
const run = (o) => CL.ladder({ taxYear: 2025, ...o });
const problems = (o) => { try { CL.ladder(o); return []; } catch (e) { return e instanceof RangeError ? (e.problems || []) : ['not a RangeError']; } };

/* Maple Ridge: book 640,000 after 140,000 federal tax and 10,000 of gifts;
   fines 10,000 and warranty accrual 30,000 added; tax-exempt interest 20,000
   and extra tax depreciation 90,000 subtracted. */
const maple = { bookIncome: 640000, fedTax: 140000, addPerm: 10000, addTemp: 30000,
                subPerm: 20000, subTemp: 90000, contributions: 10000 };

console.log('Schedule M-1 bridge (roadmap test 1):');
let r = run(maple);
check('640,000 + 180,000 − 110,000 = line 28 of 710,000', near(r.m1.totalAdd, 180000) && near(r.m1.totalSub, 110000) && near(r.line28, 710000));
check('no DRD or NOL: taxable income 710,000, tax 21% = 149,100 (§ 11(b))', near(r.taxableIncome, 710000) && near(r.tax, 149100));
check('gifts 10,000 under 10% of 720,000: fully deducted, no M-1 adjustment', near(r.charity.allowed, 10000) && near(r.charity.ceiling, 72000) && near(r.m1.charityAddBack, 0));

console.log('\nMaple Ridge worked example, 2025 (65% DRD on 100,000; 700,000 NOL from 2022):');
r = run({ ...maple, div65: 100000, nolPost2017: 700000 });
check('DRD 65,000; cap 65% × 710,000 = 461,500 does not bind', near(r.drd.allowed, 65000) && near(r.drd.limit65, 461500) && !r.drd.limited);
check('NOL limited to 80% × 645,000 = 516,000 (§ 172(a)(2)(B)(ii)); 184,000 carried forward', near(r.nol.deduction, 516000) && near(r.nol.postOut, 184000));
check('taxable income 129,000, tax 27,090', near(r.taxableIncome, 129000) && near(r.tax, 27090));
check('charitable base after the NOL: 720,000 − 516,000 = 204,000; limit 20,400', near(r.charity.base, 204000) && near(r.charity.ceiling, 20400));

console.log('\nThe same facts in 2026 (1% floor, § 170(b)(2)(A)(i)):');
/* C = 10,000 − 1% × (720,000 − N); N = 80% × (720,000 − C − 65,000).
   1.008 C = 8,040 → C = 7,976.19; N = 517,619.05; TI = 129,404.76; tax 27,175.00. */
r = CL.ladder({ taxYear: 2026, ...maple, div65: 100000, nolPost2017: 700000 });
check('deduction 7,976.19; 2,023.81 lost to the floor (10% not exceeded, so no carryover, § 170(d)(2)(C))',
  near(r.charity.allowed, 7976.19) && near(r.charity.lost, 2023.81) && near(r.charity.carryOut, 0));
check('NOL 517,619.05; taxable income 129,404.76; tax 27,175.00', near(r.nol.deduction, 517619.05) && near(r.taxableIncome, 129404.76) && near(r.tax, 27175));

console.log('\nDividends-received deduction (§§ 243, 246(b)):');
r = run({ bookIncome: 400000, div50: 100000 });
check('50% of 100,000 = 50,000 (roadmap test 2); taxable income 350,000', near(r.drd.allowed, 50000) && near(r.taxableIncome, 350000));
r = run({ bookIncome: 200000, div50: 300000 });
check('full 150,000 limited to 50% × 200,000 = 100,000 (roadmap test 3)', near(r.drd.allowed, 100000) && r.drd.limited && near(r.taxableIncome, 100000));
r = run({ bookIncome: 140000, div50: 300000 });
check('§ 246(b)(2): full 150,000 creates a 10,000 NOL, so no limit (roadmap test 4)',
  near(r.drd.allowed, 150000) && r.drd.nolException && near(r.taxableIncome, 0) && near(r.nol.newNOL, 10000) && near(r.nol.postOut, 10000));
r = run({ bookIncome: 160000, div50: 300000 });
check('20,000 more income, limit applies: DRD 80,000, taxable income 80,000', near(r.drd.allowed, 80000) && near(r.taxableIncome, 80000));
r = run({ bookIncome: 150000, div50: 300000 });
check('boundary: full DRD brings income to exactly 0, no NOL, so the limit applies: 75,000', near(r.drd.allowed, 75000) && !r.drd.nolException && near(r.taxableIncome, 75000));
r = run({ bookIncome: 300000, div65: 200000, div50: 200000 });
check('§ 246(b)(3): 65% tier 130,000 within 195,000; 50% tier limited to 50% × (300,000 − 200,000) = 50,000',
  near(r.drd.allowed65, 130000) && near(r.drd.allowed50, 50000) && near(r.taxableIncome, 120000));
r = run({ bookIncome: 500000, div100: 200000, div50: 400000 });
check('100% DRD is not excluded from the base: 50% × (500,000 − 200,000) = 150,000; total 350,000',
  near(r.drd.allowed100, 200000) && near(r.drd.allowed50, 150000) && near(r.taxableIncome, 150000));

console.log('\nNOL deduction (§ 172(a)(2)):');
r = run({ bookIncome: 500000, nolPost2017: 600000 });
check('80% × 500,000 = 400,000 (roadmap test 5); 200,000 carried forward', near(r.nol.deduction, 400000) && near(r.nol.postOut, 200000) && near(r.taxableIncome, 100000));
r = run({ bookIncome: 500000, nolPost2017: 300000 });
check('NOL under the limit: all 300,000 used', near(r.nol.deduction, 300000) && near(r.taxableIncome, 200000));
r = run({ bookIncome: 500000, nolPre2018: 100000, nolPost2017: 600000 });
check('pre-2018 100,000 in full, then 80% × 400,000 = 320,000; taxable income 80,000',
  near(r.nol.preUsed, 100000) && near(r.nol.postUsed, 320000) && near(r.taxableIncome, 80000) && near(r.nol.postOut, 280000));

console.log('\nCapital loss carryback (§ 1212(a)(1); roadmap test 6):');
r = run({ bookIncome: 260000, contributions: 40000, capGainNet: 50000, capLossCarryback: 80000 });
check('carryback limited to the 50,000 of capital gain; 30,000 not absorbed', near(r.capLoss.applied, 50000) && near(r.capLoss.unused, 30000));
check('charitable limit still 10% × 300,000 = 30,000 (§ 170(b)(2)(D)(iv)); 10,000 carried forward',
  near(r.charity.allowed, 30000) && near(r.charity.carryOut, 10000));
check('taxable income 300,000 − 30,000 − 50,000 = 220,000; tax 46,200', near(r.taxableIncome, 220000) && near(r.tax, 46200));
r = run({ bookIncome: 200000, div50: 300000, capGainNet: 50000, capLossCarryback: 50000 });
check('DRD limit ignores the carryback (§ 246(b)(1)): 50% × 200,000 = 100,000; taxable income 50,000',
  near(r.drd.allowed, 100000) && near(r.capLoss.applied, 50000) && near(r.taxableIncome, 50000));
r = run({ bookIncome: 160000, div50: 300000, capGainNet: 50000, capLossCarryback: 50000 });
check('carryback may not create an NOL (§ 1212(a)(1)(A)(ii)): 160,000 − full DRD 150,000 leaves room for 10,000',
  near(r.capLoss.applied, 10000) && near(r.taxableIncome, 70000));

console.log('\nCharitable floor and ceiling (§ 170(b)(2), (d)(2)):');
r = run({ bookIncome: 430000, contributions: 70000 });
check('2025: 10% × 500,000 = 50,000 allowed; 20,000 added back and carried forward',
  near(r.charity.allowed, 50000) && near(r.m1.charityAddBack, 20000) && near(r.charity.carryOut, 20000) && near(r.line28, 450000));
r = CL.ladder({ taxYear: 2026, bookIncome: 430000, contributions: 70000 });
check('2026: 50,000 − 5,000 = 45,000 allowed; 10% exceeded, so 20,000 + 5,000 = 25,000 carried',
  near(r.charity.allowed, 45000) && near(r.charity.carryOut, 25000) && near(r.charity.lost, 0));
r = CL.ladder({ taxYear: 2026, bookIncome: 470000, contributions: 30000 });
check('2026, under 10%: 25,000 allowed; 5,000 lost for good', near(r.charity.allowed, 25000) && near(r.charity.lost, 5000) && near(r.charity.carryOut, 0));
r = CL.ladder({ taxYear: 2026, bookIncome: 496000, contributions: 4000 });
check('2026, under the 1% floor of 5,000: nothing deducted, 4,000 lost', near(r.charity.allowed, 0) && near(r.charity.lost, 4000));
r = run({ bookIncome: 470000, contributions: 30000, charityCarryIn: 30000 });
check('carryover in: 60,000 available, 50,000 allowed, 20,000 subtracted on M-1, 10,000 carried',
  near(r.charity.allowed, 50000) && near(r.m1.charitySubtract, 20000) && near(r.charity.carryOut, 10000) && near(r.line28, 450000));
/* C = 10% × (1,000,000 − N); N = 80% × (1,000,000 − C) → 0.92 C = 20,000. */
r = run({ bookIncome: 900000, contributions: 100000, nolPost2017: 2000000 });
check('both limits bind: C = 21,739.13, N = 782,608.70, taxable income 195,652.17',
  near(r.charity.allowed, 21739.13) && near(r.nol.deduction, 782608.70) && near(r.taxableIncome, 195652.17) && r.solvedTogether);
/* § 172(b)(2): NOL used up = TI with the gift limit refigured without this NOL (900,000)
   less 20% of the (a)(2)(B)(ii) excess (978,260.87) = 704,347.83. § 170(d)(2)(B) cuts the
   78,260.87 charitable carryover by the 78,260.87 the NOL carryover grows: nothing left. */
check('both, 2025: NOL used up 704,347.83, carried 1,295,652.17; charitable carryover 0 (§§ 172(b)(2), 170(d)(2)(B))',
  near(r.nol.postAbsorbed, 704347.83) && near(r.nol.postOut, 1295652.17) && near(r.charity.nolCut, 78260.87) && near(r.charity.carryOut, 0));
/* 2026: 0.928 C = 18,000 → C = 19,396.55, N = 784,482.76. Refigured without the NOL the gift
   limit allows 90,000, TI 910,000; used up 910,000 − 20% × 980,603.45 = 713,879.31.
   Charitable carryover 80,603.45 less the 70,603.45 shift = 10,000. */
r = run({ taxYear: 2026, bookIncome: 900000, contributions: 100000, nolPost2017: 2000000 });
check('both, 2026: NOL carried 1,286,120.69; charitable carryover 10,000',
  near(r.charity.allowed, 19396.55) && near(r.nol.deduction, 784482.76) && near(r.nol.postOut, 1286120.69) && near(r.charity.carryOut, 10000));

console.log('\nInput checks:');
check('negative contributions rejected', problems({ taxYear: 2025, contributions: -5 }).some(m => /cannot be negative/.test(m)));
check('tax year 2024 rejected', problems({ taxYear: 2024 }).some(m => /tax year/.test(m)));
check('text in an amount rejected', problems({ taxYear: 2025, div50: 'abc' }).some(m => /not a number/.test(m)));
check('carryback with no capital gain rejected', problems({ taxYear: 2025, capLossCarryback: 1000 }).length === 1);
r = run({ bookIncome: -50000 });
check('a book loss is allowed: taxable income 0, new NOL 50,000', near(r.taxableIncome, 0) && near(r.nol.newNOL, 50000));

console.log('\n' + count + ' checks, ' + (fail ? fail + ' failed' : 'all passed'));
process.exit(fail ? 1 : 0);
