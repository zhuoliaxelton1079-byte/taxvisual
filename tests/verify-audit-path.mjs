import { createRequire } from 'module';
import path from 'path';

/* Penalty calculator engine: loads the shipped assets/js/penalty-calc.js (the
   same file tools/audit-path/index.html loads) and checks it against cases
   worked by hand from IRC §§ 6651, 6662, 6663 and 6664, Reg. §§ 1.6662-2,
   1.6662-3 and 1.6662-4, the chapter 1.3 roadmap test table, and the
   failure-to-file minimum in Rev. Proc. 2024-40 § 3.53 and Rev. Proc. 2025-32
   § 4.52 (SI-M1-08). Every expected figure below is worked in the comment or
   the check name, never copied from the engine.

       node tests/verify-audit-path.mjs            (run from the repo root)
*/
const require = createRequire(import.meta.url);
const PC = require(path.resolve('assets/js/penalty-calc.js'));

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b) => Math.abs(a - b) < 0.005;
const run = (inp) => PC.compute(inp);
const throws = (inp) => { try { PC.compute(inp); return false; } catch (e) { return e instanceof RangeError && Array.isArray(e.problems) && e.problems.length > 0; } };

console.log('year-dependent figures (primary sources):');
check('minimum for returns due in 2026 is $525 (Rev. Proc. 2024-40 § 3.53)', PC.DATA.ftfMinimum[2026].amount === 525);
check('minimum for returns due in 2027 is $535 (Rev. Proc. 2025-32 § 4.52)', PC.DATA.ftfMinimum[2027].amount === 535);

console.log('\nsubstantial understatement, § 6662(d)(1)(A):');
let r = run({ correctTax: 40000, taxShown: 33000 });
// 10% × 40,000 = 4,000 < 5,000, so the threshold is 5,000; 7,000 > 5,000; 20% × 7,000 = 1,400
check('40,000 / 33,000: threshold 5,000 (floor governs), substantial, penalty 1,400',
  near(r.su.threshold, 5000) && r.su.floorGoverns && r.su.substantial && near(r.accuracy.penalty, 1400));
r = run({ correctTax: 100000, taxShown: 92000 });
// 10% × 100,000 = 10,000 > 5,000; 8,000 does not exceed 10,000
check('100,000 / 92,000: 8,000 is over $5,000 but under 10,000, so 0', near(r.su.threshold, 10000) && !r.su.substantial && near(r.accuracy.penalty, 0));
r = run({ correctTax: 30000, taxShown: 25000 });
check('exactly 5,000 on 30,000 does not "exceed" 5,000, so 0', !r.su.substantial && near(r.accuracy.penalty, 0));
r = run({ correctTax: 30000, taxShown: 24999 });
check('5,001 on 30,000 exceeds 5,000: 20% × 5,001 = 1,000.20', r.su.substantial && near(r.accuracy.penalty, 1000.20));
r = run({ correctTax: 60000, taxShown: 54000 });
check('6,000 on 60,000 equals 10% (6,000), does not exceed, so 0', near(r.su.threshold, 6000) && !r.su.substantial);
r = run({ correctTax: 60000, taxShown: 53999 });
check('6,001 on 60,000 exceeds 10%: 20% × 6,001 = 1,200.20', r.su.substantial && near(r.accuracy.penalty, 1200.20));
r = run({ correctTax: 100000, taxShown: 92000, claimed199A: true });
// § 6662(d)(1)(C): 5% × 100,000 = 5,000; greater of 5,000 or 5,000 = 5,000; 8,000 exceeds; 20% × 8,000 = 1,600
check('100,000 / 92,000 with the § 199A deduction: 5% test, threshold 5,000, substantial, 1,600 (§ 6662(d)(1)(C))',
  near(r.su.threshold, 5000) && r.su.substantial && near(r.accuracy.penalty, 1600));
r = run({ correctTax: 100000, taxShown: 92000, claimed199A: false });
check('same without § 199A: threshold 10,000, not substantial, 0', near(r.su.threshold, 10000) && !r.su.substantial && near(r.accuracy.penalty, 0));

console.log('\nnegligence and the § 6662(d)(2)(B) reductions:');
r = run({ correctTax: 100000, taxShown: 92000, negligent: true });
check('100,000 / 92,000 negligent: 20% × 8,000 = 1,600 on negligence alone', near(r.accuracy.penalty, 1600) && r.accuracy.grounds.join() === 'negligence');
r = run({ correctTax: 40000, taxShown: 33000, negligent: true });
check('negligence and substantial understatement together: one 20% = 1,400 (Reg. § 1.6662-2(c))', near(r.accuracy.penalty, 1400) && r.accuracy.grounds.length === 2);
r = run({ correctTax: 40000, taxShown: 33000, support: 'disclosed' });
check('40,000 / 33,000 disclosed with reasonable basis: understatement reduced to 0, penalty 0 (§ 6662(d)(2)(B)(ii))',
  near(r.su.reducedUnderstatement, 0) && !r.su.substantial && near(r.accuracy.penalty, 0));
r = run({ correctTax: 40000, taxShown: 33000, support: 'authority' });
check('same with substantial authority: penalty 0 (§ 6662(d)(2)(B)(i))', near(r.accuracy.penalty, 0));
r = run({ correctTax: 40000, taxShown: 33000, support: 'disclosed', negligent: true });
check('disclosed, but no records kept: disclosure does not protect it, 1,400 (Reg. § 1.6662-3(c)(1))', near(r.accuracy.penalty, 1400));

console.log('\nfraud, § 6663 and § 6662(b):');
r = run({ correctTax: 50000, taxShown: 30000, fraudPortion: 20000 });
// 75% × 20,000 = 15,000; no § 6662 on the fraud portion though 20,000 > 5,000
check('20,000 all fraud: 15,000 fraud penalty, 0 accuracy penalty', near(r.fraud.penalty, 15000) && near(r.accuracy.penalty, 0) && r.su.substantial);
r = run({ correctTax: 50000, taxShown: 30000, fraudPortion: 12000, negligent: true });
// 75% × 12,000 = 9,000; 20% × (20,000 − 12,000) = 1,600
check('12,000 of 20,000 fraud, rest negligent: 9,000 fraud + 1,600 accuracy', near(r.fraud.penalty, 9000) && near(r.accuracy.penalty, 1600) && near(r.total, 10600));

console.log('\nfailure to file and failure to pay, § 6651:');
r = run({ correctTax: 10000, taxShown: 10000, monthsLateFiling: 3, monthsLatePaying: 3 });
// FTF 5% × 3 × 10,000 = 1,500 less FTP 0.5% × 3 × 10,000 = 150 → 1,350; FTP 150; total 1,500 = 15%
check('10,000 balance, 3 months late, paid at filing: 1,350 + 150 = 1,500 (§ 6651(c)(1))',
  near(r.ftf.penalty, 1350) && near(r.ftp.penalty, 150) && near(r.combinedDelinquency, 1500) && !r.ftf.minimumRaised);
r = run({ correctTax: 10000, taxShown: 10000, monthsLateFiling: 8, monthsLatePaying: 8 });
// FTF 25% = 2,500 less 5 overlapping months × 50 = 250 → 2,250; FTP 8 × 50 = 400; total 2,650 = 26.5%
check('same, 8 months late: 22.5% + 4% = 26.5% = 2,650', near(r.ftf.penalty, 2250) && near(r.ftp.penalty, 400) && near(r.combinedDelinquency, 2650));
r = run({ correctTax: 10000, taxShown: 10000, monthsLateFiling: 6, monthsLatePaying: 6 });
// offset only for the 5 months failure to file accrues: 2,500 − 250 = 2,250; FTP 300
check('6 months: offset stops at 5 months, failure to pay keeps running: 2,250 + 300', near(r.ftf.penalty, 2250) && near(r.ftp.penalty, 300) && r.ftf.overlapMonths === 5);
r = run({ correctTax: 10000, taxShown: 10000, monthsLatePaying: 4 });
check('filed on time, paid 4 months late: 0.5% × 4 × 10,000 = 200, no failure-to-file penalty', near(r.ftp.penalty, 200) && near(r.ftf.penalty, 0));
r = run({ correctTax: 10000, taxShown: 10000, monthsLatePaying: 60 });
check('failure to pay caps at 25%: 60 months → 2,500', near(r.ftp.penalty, 2500));
r = run({ correctTax: 10000, taxShown: 10000, paidByDueDate: 10000, monthsLateFiling: 4 });
check('fully paid by the due date, filed 4 months late: no net tax due, no penalty and no minimum (§ 6651(b)(1); SI-M1-08)',
  near(r.ftf.penalty, 0) && near(r.ftf.minimum, 0));
r = run({ correctTax: 40000, taxShown: 33000, paidByDueDate: 30000, monthsLateFiling: 3, monthsLatePaying: 3, negligent: true });
// FTF base 10,000: 1,500; FTP base 3,000: 45; offset 45 → FTF 1,455; accuracy 1,400; total 2,900
check('deficiency case: FTF on 10,000 net due (1,455 after a 45 offset), FTP on 3,000 shown (45), accuracy 1,400 = 2,900',
  near(r.ftf.base, 10000) && near(r.ftp.base, 3000) && near(r.ftf.penalty, 1455) && near(r.ftp.penalty, 45) && near(r.total, 2900));

console.log('\nthe 60-day minimum, § 6651(a) flush language and (c)(1):');
r = run({ correctTax: 1000, taxShown: 1000, monthsLateFiling: 3, monthsLatePaying: 3 });
// 150 − 15 = 135 < lesser of 525 or 1,000 = 525; FTP 15; total 540
check('1,000 due, 3 months late, due 2026: 135 raised to 525, plus 15 = 540', r.ftf.minimumRaised && near(r.ftf.penalty, 525) && near(r.total, 540));
r = run({ correctTax: 1000, taxShown: 1000, monthsLateFiling: 3, monthsLatePaying: 3, filingYear: 2027 });
check('same, return due in 2027: minimum 535, total 550', near(r.ftf.penalty, 535) && near(r.total, 550));
r = run({ correctTax: 300, taxShown: 300, monthsLateFiling: 3, monthsLatePaying: 3 });
// 45 − 4.5 = 40.5 < lesser of 525 or 300 = 300; FTP 4.5
check('300 due, 3 months late: minimum is 100% of the tax, 300; plus 4.50', near(r.ftf.penalty, 300) && near(r.ftp.penalty, 4.5));
r = run({ correctTax: 1000, taxShown: 1000, monthsLateFiling: 2, monthsLatePaying: 2, over60Days: true });
check('2 months but 61 days late: 100 − 10 = 90 raised to 525', near(r.ftf.penalty, 525));
r = run({ correctTax: 1000, taxShown: 1000, monthsLateFiling: 2, monthsLatePaying: 2, over60Days: false });
check('2 months, 60 days or less: no minimum, 90', near(r.ftf.penalty, 90));

console.log('\nreasonable cause, decided separately: § 6664(c)(1) and § 6651(a):');
const mixed = { correctTax: 40000, taxShown: 33000, paidByDueDate: 30000, monthsLateFiling: 3, monthsLatePaying: 3, negligent: true };
r = run({ ...mixed, reasonableCause: true, reasonableCauseLate: true });
check('both boxes: every § 6662 and § 6651 line is 0, and 2,900 is saved', near(r.total, 0) && near(r.accuracy.penalty, 0) && near(r.ftf.penalty, 0) && near(r.ftp.penalty, 0) && near(r.saved, 2900));
r = run({ ...mixed, reasonableCause: true });
// the § 6662 line goes; 1,455 + 45 for lateness remain
check('understatement box only: accuracy 0, lateness stays 1,455 + 45 = 1,500', near(r.accuracy.penalty, 0) && near(r.combinedDelinquency, 1500) && near(r.total, 1500));
r = run({ ...mixed, reasonableCauseLate: true });
check('lateness box only: § 6651 lines 0, accuracy stays 1,400', near(r.combinedDelinquency, 0) && near(r.accuracy.penalty, 1400) && near(r.total, 1400));
r = run({ correctTax: 1000, taxShown: 1000, monthsLateFiling: 4, monthsLatePaying: 4, reasonableCauseLate: true });
check('reasonable cause for lateness also removes the 60-day minimum', near(r.ftf.penalty, 0) && near(r.total, 0));
r = run({ correctTax: 50000, taxShown: 30000, fraudPortion: 20000, monthsLateFiling: 1, monthsLatePaying: 1, reasonableCauseLate: true });
check('fraud with reasonable cause for lateness is allowed: 15,000 fraud penalty only', near(r.total, 15000));

console.log('\ninput checks:');
check('negative amounts are rejected', throws({ correctTax: -1 }));
check('tax shown above the correct tax is rejected', throws({ correctTax: 100, taxShown: 200 }));
check('a fraud portion above the underpayment is rejected', throws({ correctTax: 100, taxShown: 50, fraudPortion: 60 }));
check('reasonable cause for the understatement with fraud is rejected', throws({ correctTax: 100, taxShown: 50, fraudPortion: 10, reasonableCause: true }));
check('no records kept with substantial authority is rejected (Reg. § 1.6662-3(b)(1))', throws({ correctTax: 100, taxShown: 50, negligent: true, support: 'authority' }));
check('part months must be entered as whole months', throws({ correctTax: 100, monthsLateFiling: 2.5 }));
check('1 month late cannot be over 60 days', throws({ correctTax: 100, monthsLateFiling: 1, over60Days: true }));
check('3 months late cannot be 60 days or less', throws({ correctTax: 100, monthsLateFiling: 3, over60Days: false }));
check('a year with no confirmed minimum is rejected', throws({ correctTax: 100, filingYear: 2025 }));

console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
