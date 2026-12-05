import { createRequire } from 'module';
import path from 'path';

/* Equity compensation engine: loads the shipped assets/js/equity-comp.js (the
   same file the page loads) and checks the restricted stock profile against
   cases worked by hand from the chapter 3.1 text (1.1.1), the Jordan worked
   example on the When Is Equity Compensation Taxed? page (flowcharts/
   M3-C1-04-PF/README.md, "Worked example check"), IRC §§ 83(a), (b), (f),
   1222(3), 7503, and Reg. §§ 1.83-1(b)(2), 1.83-2(a), (b), 1.83-4(a), (b),
   301.7503-1(b) with D.C. Code § 28-2701, §§ 67(g) and 1211(b)(1), and Rev. Rul. 66-7.

       node tests/verify-equity-compensation-timing.mjs   (run from the repo root)
*/
const require = createRequire(import.meta.url);
const EC = require(path.resolve('assets/js/equity-comp.js'));

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b) => Math.abs(a - b) < 1e-6;

/* Jordan: 1,000 shares, paid nothing, $3 at grant, $21 at vesting two years
   later, sold 18 months after vesting at $52; 35% ordinary, 15% long-term. */
const jordan = { shares: 1000, paidPerShare: 0, grantValue: 3, vestValue: 21, salePrice: 52,
  grantDate: '2023-03-01', vestDate: '2025-03-03', saleDate: '2026-09-03',
  ordinaryRate: 35, longTermRate: 15 };
const run = (over) => EC.restrictedStock({ ...jordan, ...over });

console.log('Jordan, the worked example:');
let r = run({});
let A = r.paths.none, B = r.paths.elect;
check('no election: 21,000 ordinary at vesting, basis 21,000, clock from vesting',
  near(A.atGrant, 0) && near(A.atVest, 21000) && near(A.basis, 21000) && A.holdingStart === '2025-03-03');
check('no election: 52,000 − 21,000 = 31,000 long-term gain; 7,350 + 4,650 = 12,000 tax',
  near(A.sale.gain, 31000) && A.sale.longTerm && near(A.totals.tax.total, 12000));
check('election: 3,000 ordinary at grant, nothing at vesting, basis 3,000, clock from grant',
  near(B.atGrant, 3000) && near(B.atVest, 0) && near(B.basis, 3000) && B.holdingStart === '2023-03-01');
check('election: 49,000 long-term gain; 1,050 + 7,350 = 8,400 tax',
  near(B.sale.gain, 49000) && B.sale.longTerm && near(B.totals.tax.total, 8400));
check('the election saves 3,600 = 20% × 18,000 and moves 18,000 from ordinary to capital',
  near(r.difference.tax, 3600) && near(r.difference.ordinary, 18000) && near(r.difference.capital, -18000));
check('total income is the same 52,000 on both paths',
  near(A.totals.ordinary + A.totals.capital, 52000) && near(B.totals.ordinary + B.totals.capital, 52000));
check('break-even vest value is the $3 grant value when both sales are long-term', near(r.breakEven.vestValue, 3));
check('no filing date given: the result does not say which path applies', r.applies === null && r.election.timely === null);

console.log('\nprice paths:');
r = run({ grantValue: 10, vestValue: 10, salePrice: 10 });
check('flat price: 10,000 ordinary either way, no gain, the election makes no difference',
  near(r.paths.none.totals.ordinary, 10000) && near(r.paths.elect.totals.ordinary, 10000) && near(r.difference.tax, 0));
r = run({ vestValue: 2, salePrice: 2 });
check('price falls: the drop below grant value is a long-term capital loss, not ordinary',
  near(r.paths.elect.totals.longTerm, -1000) && near(r.paths.elect.totals.ordinary, 3000));
check('price falls, no other gains: 1,050 − 35% × 1,000 loss against ordinary income (§ 1211(b)(1)) = 700, same as 700 without',
  near(r.paths.none.totals.tax.total, 700) && near(r.paths.elect.totals.tax.total, 700) && near(r.difference.tax, 0)
  && near(r.paths.elect.totals.tax.lossAllowed, 1000) && near(r.paths.elect.totals.tax.lossCarried, 0));
check('price falls: break-even still $3, figured as if the loss offsets long-term gains', near(r.breakEven.vestValue, 3));
r = run({ vestValue: 2, salePrice: 2, otherGains: 'enough' });
check('price falls, other long-term gains absorb the loss: 1,050 − 15% × 1,000 = 900, the election costs 200 more',
  near(r.paths.elect.totals.tax.total, 900) && near(r.difference.tax, -200));
r = run({ grantValue: 10, vestValue: 2, salePrice: 2 });
check('8,000 capital loss, no other gains: 3,000 allowed at 35% (1,050), 5,000 carried forward; 3,500 − 1,050 = 2,450',
  near(r.paths.elect.totals.tax.lossAllowed, 3000) && near(r.paths.elect.totals.tax.lossCarried, 5000)
  && near(r.paths.elect.totals.tax.total, 2450));
r = run({ grantValue: 10, vestValue: 2, salePrice: 2, otherGains: 'enough' });
check('the same loss against other long-term gains: 3,500 − 15% × 8,000 = 2,300', near(r.paths.elect.totals.tax.total, 2300));
r = run({ paidPerShare: 3 });
check('paid the full grant value: the election includes nothing; without it, 18,000 at vesting',
  near(r.paths.elect.atGrant, 0) && near(r.paths.none.atVest, 18000) && near(r.paths.elect.basis, 3000));
r = run({ paidPerShare: 5 });
check('paid $5 > $3 grant value: no election income; break-even at the $5 paid',
  near(r.paths.elect.atGrant, 0) && near(r.breakEven.vestValue, 5));
r = run({ vestValue: 1, salePrice: 4, paidPerShare: 2 });
check('vest value below the amount paid: no income at vesting (never negative), basis = 2,000 paid',
  near(r.paths.none.atVest, 0) && near(r.paths.none.basis, 2000) && near(r.paths.none.sale.gain, 2000));

console.log('\nholding period (§ 1222(3), more than one year; Reg. § 1.83-4(a)):');
r = run({ saleDate: '2026-03-03' });
check('sold on the first anniversary of vesting: short-term without the election',
  !r.paths.none.sale.longTerm && near(r.paths.none.totals.shortTerm, 31000) && r.paths.elect.sale.longTerm);
check('short-term no-election sale: tax 35% × 52,000 = 18,200; no break-even vest value',
  near(r.paths.none.totals.tax.total, 18200) && r.breakEven.vestValue === null);
r = run({ saleDate: '2026-03-04' });
check('sold the day after the anniversary: long-term', r.paths.none.sale.longTerm);
const feb = (vestDate, saleDate) => run({ grantDate: '2021-01-04', vestDate, saleDate }).paths.none.sale.longTerm;
check('Rev. Rul. 66-7: vesting 2023-02-28 (month end), sold 2024-02-29 short-term, 2024-03-01 long-term',
  !feb('2023-02-28', '2024-02-29') && feb('2023-02-28', '2024-03-01'));
check('Rev. Rul. 66-7: vesting 2024-02-29, sold 2025-02-28 short-term, 2025-03-01 long-term',
  !feb('2024-02-29', '2025-02-28') && feb('2024-02-29', '2025-03-01'));
r = run({ grantDate: '2025-01-02', vestDate: '2025-06-02', saleDate: '2025-12-01' });
check('both sales within a year of grant: both short-term, same 18,200 total either way',
  !r.paths.elect.sale.longTerm && near(r.paths.elect.totals.tax.total, 18200) && near(r.difference.tax, 0));

console.log('\nforfeiture before vesting:');
r = run({ outcome: 'forfeit', forfeitDate: '2024-06-01' });
check('paid nothing, elected: 3,000 stays taxed (1,050), no loss (§ 83(b)(1); Reg. § 1.83-2(a))',
  near(r.paths.elect.totals.ordinary, 3000) && near(r.paths.elect.forfeit.loss, 0) && near(r.paths.elect.totals.tax.total, 1050));
check('paid nothing, no election: nothing taxed, nothing lost',
  near(r.paths.none.totals.ordinary, 0) && near(r.paths.none.totals.tax.total, 0) && near(r.difference.tax, -1050));
r = run({ outcome: 'forfeit', forfeitDate: '2024-06-01', paidPerShare: 1 });
check('paid $1, elected: 2,000 income taxed; capital loss is only the 1,000 paid, long-term (> 1 year)',
  near(r.paths.elect.atGrant, 2000) && near(r.paths.elect.forfeit.loss, 1000) && r.paths.elect.forfeit.longTerm
  && near(r.paths.elect.totals.longTerm, -1000) && near(r.paths.elect.forfeit.incomeNotDeductible, 2000));
check('paid $1, elected, no other gains: 700 on the income − 35% × 1,000 loss = 350',
  near(r.paths.elect.totals.tax.total, 350));
check('paid $1, no election: 1,000 ordinary loss (Reg. § 1.83-1(b)(2)) disallowed by § 67(g), saves 0',
  r.paths.none.forfeit.character === 'ordinary' && near(r.paths.none.forfeit.disallowed, 1000)
  && near(r.paths.none.totals.ordinary, 0) && near(r.paths.none.totals.tax.total, 0) && near(r.difference.tax, -350));
r = run({ outcome: 'forfeit', forfeitDate: '2023-12-01', paidPerShare: 1, refund: 1000 });
check('employer pays back the 1,000: no loss on either path', near(r.paths.elect.forfeit.loss, 0) && near(r.paths.none.totals.ordinary, 0));

console.log('\nelection deadline (§ 83(b)(2); § 7503; D.C. Code § 28-2701):');
let d = EC.electionDeadline('2025-03-03');
check('grant Mon 2025-03-03: day 30 is Wed 2025-04-02, the deadline', d.day30 === '2025-04-02' && d.deadline === '2025-04-02' && !d.extended);
r = run({ grantDate: '2025-03-03', vestDate: '2027-03-03', saleDate: '2028-09-05', electionDate: '2025-04-02' });
check('filed on day 30: timely, the election path applies', r.election.timely === true && r.applies === 'elect' && r.election.daysAfter === 30);
r = run({ grantDate: '2025-03-03', vestDate: '2027-03-03', saleDate: '2028-09-05', electionDate: '2025-04-03' });
check('filed on day 31: void, the no-election path applies', r.election.timely === false && r.applies === 'none');
r = run({ electionDate: '2023-02-20' });
check('filed before the transfer: timely (Reg. § 1.83-2(b))', r.election.timely === true);
d = EC.electionDeadline('2025-05-01');
check('day 30 is Sat 2025-05-31: deadline moves to Mon 2025-06-02', d.deadline === '2025-06-02' && d.extended);
d = EC.electionDeadline('2025-04-26');
check('day 30 is Memorial Day, Mon 2025-05-26: deadline Tue 2025-05-27', d.deadline === '2025-05-27');
d = EC.electionDeadline('2026-06-03');
check('day 30 is Fri 2026-07-03, July 4 observed: deadline Mon 2026-07-06', d.deadline === '2026-07-06');
d = EC.electionDeadline('2025-03-17');
check('day 30 is Wed 2025-04-16, D.C. Emancipation Day: deadline 2025-04-17', d.deadline === '2025-04-17');
check('holiday table: MLK Day 2026-01-19, Thanksgiving 2025-11-27, a plain Tuesday is none',
  /King/.test(EC.dcHoliday('2026-01-19')) && /Thanksgiving/.test(EC.dcHoliday('2025-11-27')) && EC.dcHoliday('2025-11-25') === null);

console.log('\ninput checks:');
const throws = (over) => { try { run(over); return false; } catch (e) { return e instanceof RangeError && e.problems.length > 0; } };
check('zero shares and a negative amount paid are rejected', throws({ shares: 0 }) && throws({ paidPerShare: -1 }));
check('a vesting date before the grant is rejected', throws({ vestDate: '2023-01-01' }));
check('a long-term rate above the ordinary rate is rejected', throws({ longTermRate: 40 }));
check('getting back more than was paid is rejected', throws({ outcome: 'forfeit', forfeitDate: '2024-01-01', paidPerShare: 1, refund: 2000 }));
check('an impossible date is rejected', throws({ saleDate: '2026-02-30' }));

console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
