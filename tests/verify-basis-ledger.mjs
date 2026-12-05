import { createRequire } from 'module';
import path from 'path';

/* Basis ledger engine: loads the shipped assets/js/basis-ledger.js (the same
   file the pages load) and checks the S corporation profile against cases
   worked by hand from the chapter 6.2 text, the Tomas worked example on the
   S Corporation Basis and Distributions tool, and the rules in IRC §§ 1366–1368
   and Reg. §§ 1.1367-1, 1.1367-2, 1.1368-2.

       node tests/verify-basis-ledger.mjs            (run from the repo root)
*/
const require = createRequire(import.meta.url);
const BL = require(path.resolve('assets/js/basis-ledger.js'));

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b) => Math.abs(a - b) < 1e-6;
const one = (open, year, opts = {}) => BL.sCorp({ open, years: [year], ...opts }).years[0];

/* Every year must reconcile: what went into each layer equals what came out. */
function reconciles(res){
  return res.years.every(r => {
    const y = r.input;
    const stock = r.open.stock + y.income + y.taxExempt + y.contributions - r.restore
      - r.dist.taxFree - r.nd.fromStock - r.loss.fromStock;
    const debt = r.open.debt + r.loan.advance + r.restore - r.nd.fromDebt - r.loss.fromDebt - r.repay.basisBack;
    const dist = r.dist.fromAAA + r.dist.dividend + r.dist.beyond;
    const distTax = r.dist.taxFree + r.dist.gain;
    return near(stock, r.close.stock) && near(debt, r.close.debt) && near(dist, y.distributions)
      && near(distTax, r.dist.fromAAA + r.dist.beyond) && r.close.stock >= 0 && r.close.debt >= 0
      && r.close.debt <= r.close.face + 1e-6
      && near(r.loss.total, r.loss.allowed + r.loss.suspended);
  });
}

console.log('chapter 6.2, Shareholder X (stock 30,000; AAA 25,000; E&P 20,000):');
const X = { stock: 30000, aaa: 25000, ep: 20000 };
let r = one(X, { distributions: 40000 });
check('40,000: 25,000 tax-free from AAA, 15,000 dividend, stock 5,000',
  near(r.dist.aaaFree, 25000) && near(r.dist.dividend, 15000) && near(r.dist.gain, 0) && near(r.close.stock, 5000));
check('40,000: AAA 0, E&P 5,000 left', near(r.close.aaa, 0) && near(r.close.ep, 5000));
r = one(X, { distributions: 50000 });
check('50,000: 25,000 AAA + 20,000 dividend + 5,000 return of capital, no gain, stock 0',
  near(r.dist.aaaFree, 25000) && near(r.dist.dividend, 20000) && near(r.dist.roc, 5000) && near(r.dist.gain, 0) && near(r.close.stock, 0));
r = one(X, { distributions: 55000 });
check('55,000: the extra 5,000 is capital gain', near(r.dist.roc, 5000) && near(r.dist.gain, 5000) && near(r.close.stock, 0));
r = one(X, { distributions: 40000 }, { electEPFirst: true });
check('§ 1368(e)(3) election, 40,000: 20,000 dividend first, then 20,000 from AAA',
  near(r.dist.dividend, 20000) && near(r.dist.fromAAA, 20000) && near(r.close.stock, 10000) && near(r.close.aaa, 5000));

console.log('\nAAA tier over stock basis:');
r = one({ stock: 4000, aaa: 10000 }, { distributions: 6000 });
check('6,000 from AAA on stock 4,000: 4,000 tax-free, 2,000 gain (§ 1368(b)(2))',
  near(r.dist.fromAAA, 6000) && near(r.dist.aaaFree, 4000) && near(r.dist.gain, 2000) && near(r.close.aaa, 4000));

console.log('\nTomas (stock 10,000; note 3,000; AAA 20,000; 8,000 distribution; 8,000 loss):');
const tomas = BL.sCorp({ open: { stock: 10000, loanFace: 3000, loanBasis: 3000, aaa: 20000 },
  years: [{ distributions: 8000, losses: 8000 }, { income: 6000 }] });
r = tomas.years[0];
check('distribution first: 8,000 tax-free, stock 2,000 left for the loss', near(r.dist.taxFree, 8000) && near(r.stockBeforeDist, 10000));
check('loss: 2,000 from stock, 3,000 from debt, 5,000 allowed, 3,000 suspended',
  near(r.loss.fromStock, 2000) && near(r.loss.fromDebt, 3000) && near(r.loss.allowed, 5000) && near(r.loss.suspended, 3000));
check('net negative year: distribution tested against opening AAA; AAA 20,000 − 8,000 − 8,000 = 4,000',
  near(r.dist.aaaForDist, 20000) && near(r.close.aaa, 4000));
r = tomas.years[1];
check('year 2, 6,000 income: net increase 6,000 − 3,000 suspended = 3,000 restores debt basis to 3,000',
  near(r.netIncrease, 3000) && near(r.restore, 3000) && near(r.close.debt, 3000));
check('year 2: suspended 3,000 now allowed from stock; stock ends at 0', near(r.loss.allowed, 3000) && near(r.loss.fromStock, 3000) && near(r.close.stock, 0) && near(r.close.suspended, 0));
check('Tomas ledger reconciles', reconciles(tomas));

console.log('\nprediction case (stock 10,000, no loan): 8,000 distribution and 8,000 loss:');
r = one({ stock: 10000, aaa: 20000 }, { distributions: 8000, losses: 8000 });
check('2,000 deductible, 6,000 suspended (distributions before losses)', near(r.loss.allowed, 2000) && near(r.loss.suspended, 6000));

console.log('\ndebt basis absorption and partial restoration:');
let res = BL.sCorp({ open: { stock: 5000, loanFace: 20000, loanBasis: 20000 },
  years: [{ losses: 15000 }, { income: 4000, distributions: 1000 }] });
check('year 1: 5,000 from stock, 10,000 from debt; debt basis 10,000',
  near(res.years[0].loss.fromStock, 5000) && near(res.years[0].loss.fromDebt, 10000) && near(res.years[0].close.debt, 10000));
r = res.years[1];
check('year 2: net increase 4,000 − 1,000 = 3,000 goes to debt first (Reg. § 1.1367-2(c)(1))',
  near(r.netIncrease, 3000) && near(r.restore, 3000) && near(r.close.debt, 13000));
check('year 2: stock 0 + 4,000 − 3,000 = 1,000 covers the 1,000 distribution; stock 0', near(r.stockBeforeDist, 1000) && near(r.dist.gain, 0) && near(r.close.stock, 0));
check('ledger reconciles', reconciles(res));

console.log('\nloan repayment gain (face 10,000, basis 4,000, 5,000 repaid at year end):');
r = one({ loanFace: 10000, loanBasis: 4000 }, { repayments: 5000 });
check('basis returned 2,000, gain 3,000, debt 2,000 on face 5,000',
  near(r.repay.basisBack, 2000) && near(r.repay.gain, 3000) && near(r.close.debt, 2000) && near(r.close.face, 5000));
check('formal note: capital (Rev. Rul. 64-162)', r.repay.character === 'capital');
r = one({ loanFace: 10000, loanBasis: 4000 }, { repayments: 5000 }, { loanType: 'open' });
check('open account: ordinary (Rev. Rul. 68-537)', r.repay.character === 'ordinary');
r = one({ loanFace: 10000, loanBasis: 4000 }, { income: 6000, repayments: 10000 });
check('income in the repayment year restores basis first: 6,000 restores to 10,000, no gain',
  near(r.restore, 6000) && near(r.repay.gain, 0) && near(r.close.face, 0) && near(r.close.debt, 0));

console.log('\nrepayment timing, Reg. § 1.1367-2(d)(1) (repay after restoration, before the year\'s reductions):');
r = one({ loanFace: 10000, loanBasis: 10000 }, { losses: 6000, repayments: 5000 });
check('loss year: 5,000 repaid at full basis, no gain; the 5,000 note left absorbs 5,000 of the 6,000 loss; 1,000 suspended',
  near(r.repay.basisBack, 5000) && near(r.repay.gain, 0) && near(r.loss.fromDebt, 5000) && near(r.loss.suspended, 1000)
  && near(r.close.debt, 0) && near(r.close.face, 5000));
r = one({ loanFace: 10000, loanBasis: 4000 }, { income: 3000, repayments: 5000 });
check('net increase year: 3,000 restores first (basis 7,000), then 5,000 repaid: basis back 3,500, gain 1,500 capital',
  near(r.restore, 3000) && near(r.repay.basisBack, 3500) && near(r.repay.gain, 1500) && r.repay.character === 'capital'
  && near(r.close.debt, 3500) && near(r.close.face, 5000));

console.log('\nopen account, Reg. § 1.1367-2(a)(2) and (e) Examples 7 and 8:');
r = one({ loanFace: 16000, loanBasis: 8000 }, { newLoans: 1000, repayments: 4000 }, { loanType: 'open' });
check('Example 7: 4,000 repaid and 1,000 advanced net to a 3,000 repayment; gain 3,000 × 8/16 = 1,500 ordinary',
  near(r.loan.repaid, 3000) && near(r.repay.gain, 1500) && r.repay.character === 'ordinary' && near(r.close.face, 13000) && near(r.close.debt, 6500));
res = BL.sCorp({ open: { loanFace: 13000, loanBasis: 6500 }, loanType: 'open',
  years: [{ newLoans: 20000, repayments: 5000 }, { repayments: 4000 }] });
r = res.years[0];
check('Example 8: a net advance of 15,000, no income; balance 28,000, basis 21,500',
  near(r.loan.advance, 15000) && near(r.repay.gain, 0) && near(r.close.face, 28000) && near(r.close.debt, 21500));
check('Example 8: balance over $25,000 at year end, so the account is a note from then on', r.loan.convertedToNote);
check('after conversion, repayment gain is figured on the note and its character is reported as unsettled',
  near(res.years[1].repay.gain, 4000 * (1 - 21500 / 28000)) && res.years[1].repay.character === 'unsettled');
check('after conversion, a new advance is rejected', (() => { try {
  BL.sCorp({ open: { loanFace: 13000, loanBasis: 6500 }, loanType: 'open', years: [{ newLoans: 20000 }, { newLoans: 1000 }] }); return false;
} catch (e) { return e instanceof RangeError; } })());

console.log('\none written note at a time:');
check('a second note while one is outstanding is rejected (each note keeps its own basis, Rev. Rul. 64-162)', (() => { try {
  BL.sCorp({ open: { loanFace: 10000, loanBasis: 4000 }, years: [{ newLoans: 10000 }] }); return false;
} catch (e) { return e instanceof RangeError; } })());
res = BL.sCorp({ open: { loanFace: 10000, loanBasis: 4000 }, years: [{ repayments: 10000 }, { newLoans: 8000, losses: 3000 }] });
check('a new note after the first is fully repaid is accepted: gain 6,000, then 3,000 of loss against the new note',
  near(res.years[0].repay.gain, 6000) && near(res.years[1].loss.fromDebt, 3000) && near(res.years[1].close.debt, 5000) && reconciles(res));

console.log('\nrestoration never makes a distribution taxable, Reg. § 1.1367-2(e) Examples 4 and 5 (note 10,000, basis 8,000; income 10,000):');
r = one({ loanFace: 10000, loanBasis: 8000 }, { income: 10000, distributions: 11000 });
check('11,000 distributed: no net increase, no restoration; 10,000 tax-free, 1,000 gain, debt stays 8,000',
  near(r.restore, 0) && near(r.dist.taxFree, 10000) && near(r.dist.gain, 1000) && near(r.close.debt, 8000));
r = one({ loanFace: 10000, loanBasis: 8000 }, { income: 10000, distributions: 8000 });
check('8,000 distributed: net increase 2,000 restores debt to 10,000; stock ends at 0, no gain',
  near(r.restore, 2000) && near(r.close.debt, 10000) && near(r.close.stock, 0) && near(r.dist.gain, 0));

console.log('\nnondeductible expenses and the Reg. § 1.1367-1(g) election (stock 5,000; 3,000 nondeductible; 4,000 loss):');
r = one({ stock: 5000 }, { nondeductible: 3000, losses: 4000 });
check('default order: nondeductible first, 2,000 loss allowed, 2,000 suspended',
  near(r.nd.fromStock, 3000) && near(r.loss.allowed, 2000) && near(r.loss.suspended, 2000));
res = BL.sCorp({ open: { stock: 5000 }, years: [{ nondeductible: 3000, losses: 4000 }, { income: 5000 }], electLossesFirst: true });
r = res.years[0];
check('election: all 4,000 allowed, 1,000 of nondeductible used, 2,000 carried', near(r.loss.allowed, 4000) && near(r.nd.fromStock, 1000) && near(r.nd.carried, 2000));
check('election: the carried 2,000 reduces next year\'s basis (5,000 → 3,000)', near(res.years[1].nd.fromStock, 2000) && near(res.years[1].close.stock, 3000));
check('election ledger reconciles', reconciles(res));
r = one({ stock: 1000 }, { nondeductible: 3000 });
check('without the election, nondeductible over basis is dropped, not carried', near(r.nd.dropped, 2000) && near(r.close.ndCarry, 0));

console.log('\nAAA rules:');
r = one({ stock: 20000, aaa: 10000 }, { losses: 15000, distributions: 8000 });
check('net negative adjustment: 8,000 out of opening AAA 10,000, then AAA 10,000 − 8,000 − 15,000 = −13,000',
  near(r.dist.fromAAA, 8000) && near(r.close.aaa, -13000));
r = one({ stock: 20000, aaa: 0 }, { income: 6000, taxExempt: 4000, contributions: 5000, distributions: 9000 });
check('tax-exempt income and contributions raise stock basis, not AAA: AAA 6,000; 3,000 beyond AAA is return of capital',
  near(r.dist.fromAAA, 6000) && near(r.dist.roc, 3000) && near(r.close.aaa, 0) && near(r.close.stock, 26000));
r = one({ stock: 5000, aaa: -2000 }, { distributions: 3000 });
check('negative AAA supports no AAA distribution', near(r.dist.fromAAA, 0) && near(r.dist.roc, 3000) && near(r.close.aaa, -2000));

console.log('\ninput checks:');
const throws = (inp) => { try { BL.sCorp(inp); return false; } catch (e) { return e instanceof RangeError; } };
check('negative amounts are rejected', throws({ open: {}, years: [{ losses: -1 }] }));
check('loan basis over balance is rejected', throws({ open: { loanFace: 1000, loanBasis: 2000 }, years: [{}] }));
check('repayment over balance is rejected', throws({ open: { loanFace: 1000, loanBasis: 1000 }, years: [{ repayments: 1500 }] }));
check('no years is rejected', throws({ open: {}, years: [] }));

console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
