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

/* ==========================================================================
   Partnership profile. Cases worked by hand from the chapter 6.3 text, the
   Maria worked example on the What Happens When Something Goes Into a
   Partnership? tool, the SI-M6-02 example, and IRC §§ 704(d), 705, 709, 722,
   723, 731, 752 with Reg. §§ 1.752-1, 1.752-3.
   ========================================================================== */
const P = (partners, extra = {}) => BL.partnership({ partners, years: [], ...extra });
const pReconciles = (res) => res.years.every(r => {
  const y = r.input;
  const basis = r.open.basis + y.income + y.taxExempt + y.contributions + y.liabUp
    - r.dist.taxFree - r.nd.applied - r.loss.allowed;
  return near(basis, r.close.basis) && r.close.basis >= 0
    && near(r.dist.taxFree + r.dist.gain, y.distributions + y.liabDown)
    && near(r.loss.total, r.loss.allowed + r.loss.suspended);
});
/* At formation the outside bases add to the inside basis plus any § 731 gain
   and any service income (neither is in inside basis here). */
const pBalances = (f) => near(f.totals.outside, f.totals.inside + f.totals.gain + f.totals.serviceIncome);

console.log('\npartnership formation:');
let f = P([{ cash: 100000, profit: 50, loss: 50 }, { cash: 100000, profit: 50, loss: 50 }]).formation;
check('100,000 cash each: outside basis 100,000 each', near(f.partners[0].outside, 100000) && near(f.partners[1].outside, 100000) && pBalances(f));

f = P([{ propBasis: 60000, propFMV: 100000, profit: 50, loss: 50 }, { cash: 100000, profit: 50, loss: 50 }]).formation;
check('chapter 6.3, A land 60,000 / B cash 100,000: outside 60,000 and 100,000; inside 160,000',
  near(f.partners[0].outside, 60000) && near(f.partners[1].outside, 100000) && near(f.totals.inside, 160000) && near(f.totals.outside, 160000));
check('A: land keeps a 60,000 basis inside (§ 723) and 40,000 of built-in gain', near(f.partners[0].insideProp, 60000) && near(f.partners[0].builtInGain, 40000) && near(f.partners[0].gain, 0));

const maria = [{ name: 'Maria', propBasis: 60000, propFMV: 150000, liability: 40000, liabilityType: 'nonrecourse', profit: 50, loss: 50 },
               { name: 'Ben', cash: 110000, profit: 50, loss: 50 }];
f = P(maria).formation;
check('Maria: relieved of 40,000, takes back 20,000, net decrease 20,000, no gain, outside 40,000',
  near(f.partners[0].relief, 40000) && near(f.partners[0].share.total, 20000) && near(f.partners[0].deemedDist, 20000)
  && near(f.partners[0].gain, 0) && near(f.partners[0].outside, 40000));
check('Maria: debt is under the land\'s basis, so no § 704(c) tier', near(f.partners[0].share.tier2, 0));
check('Ben: 110,000 cash + 20,000 share of the mortgage = 130,000; inside 170,000 = outside 170,000',
  near(f.partners[1].outside, 130000) && near(f.partners[1].deemedContr, 20000) && near(f.totals.inside, 170000) && pBalances(f));

f = P([{ propBasis: 40, propFMV: 100, liability: 60, liabilityType: 'nonrecourse', profit: 50, loss: 50 },
       { cash: 40, profit: 50, loss: 50 }]).formation;
check('SI-M6-02 example, basis 40 / nonrecourse debt 60: § 704(c) tier 20 + residual 20 = 40, net relief 20, outside 20, no gain',
  near(f.partners[0].share.tier2, 20) && near(f.partners[0].share.tier3, 20) && near(f.partners[0].deemedDist, 20)
  && near(f.partners[0].outside, 20) && near(f.partners[0].gain, 0) && pBalances(f));

f = P([{ propBasis: 10000, propFMV: 50000, liability: 30000, liabilityType: 'nonrecourse', profit: 50, loss: 50 },
       { cash: 20000, profit: 50, loss: 50 }]).formation;
check('roadmap case, basis 10,000 / nonrecourse 30,000: share 20,000 + 5,000 = 25,000, outside 5,000, no gain',
  near(f.partners[0].share.total, 25000) && near(f.partners[0].outside, 5000) && near(f.partners[0].gain, 0));
check('the other partner takes only the residual: 20,000 + 5,000 = 25,000', near(f.partners[1].outside, 25000) && pBalances(f));

const recourse = [{ propBasis: 10000, propFMV: 100000, liability: 60000, liabilityType: 'recourse', profit: 50, loss: 50 },
                  { cash: 40000, profit: 50, loss: 50 }];
f = P(recourse).formation;
check('recourse 60,000 on basis 10,000: share 30,000, net decrease 30,000, gain 20,000 (§ 731(a)(1)), outside 0',
  near(f.partners[0].share.recourse, 30000) && near(f.partners[0].deemedDist, 30000) && near(f.partners[0].gain, 20000) && near(f.partners[0].outside, 0));
check('recourse case: the other partner 70,000; outside bases exceed inside by the 20,000 gain',
  near(f.partners[1].outside, 70000) && near(f.totals.inside, 50000) && pBalances(f));
recourse[0].liabilityType = 'nonrecourse';
f = P(recourse).formation;
check('same debt, nonrecourse: § 704(c) tier 50,000 + 5,000, net decrease 5,000, outside 5,000, no gain',
  near(f.partners[0].share.tier2, 50000) && near(f.partners[0].share.tier3, 5000) && near(f.partners[0].outside, 5000) && near(f.partners[0].gain, 0) && pBalances(f));

f = P([{ cash: 50000, profit: 40, loss: 40 }, { cash: 30000, profit: 40, loss: 40 }, { services: 20000, profit: 20, loss: 20 }]).formation;
check('capital interest worth 20,000 for services: 20,000 ordinary income, outside 20,000',
  near(f.partners[2].serviceIncome, 20000) && near(f.partners[2].outside, 20000) && pBalances(f));
f = P([{ cash: 50000, profit: 80, loss: 100 }, { profit: 20, loss: 0 }]).formation;
check('profits interest (no contribution): no income, outside 0', near(f.partners[1].outside, 0) && near(f.partners[1].serviceIncome, 0));

f = P([{ cash: 10000, profit: 50, loss: 50 }, { cash: 10000, profit: 50, loss: 50 }], { otherDebt: { recourse: 30000 } }).formation;
check('partnership borrows 30,000 recourse at formation: 10,000 + 15,000 = 25,000 each; inside 50,000',
  near(f.partners[0].outside, 25000) && near(f.totals.inside, 50000) && pBalances(f));
f = P([{ cash: 5000, profit: 75, loss: 25 }, { cash: 15000, profit: 25, loss: 75 }], { otherDebt: { recourse: 8000, nonrecourse: 4000 } }).formation;
check('capital in proportion to loss shares: recourse by loss share (2,000 / 6,000), nonrecourse by profit share: A 5,000 + 2,000 + 3,000 = 10,000',
  near(f.partners[0].share.recourse, 2000) && near(f.partners[1].share.recourse, 6000) && near(f.partners[0].share.tier3, 3000) && near(f.partners[0].outside, 10000) && pBalances(f));
f = P([{ cash: 10000, profit: 75, loss: 25 }, { cash: 10000, profit: 25, loss: 75 }], { otherDebt: { recourse: 8000, nonrecourse: 4000 } }).formation;
check('equal capital, 25/75 loss shares: liquidation loss 28,000 leaves A +3,000 and B −11,000, so B bears all 8,000 of recourse debt; A 10,000 + 3,000 = 13,000',
  near(f.debt.liquidationLoss, 28000) && near(f.partners[0].share.recourse, 0) && near(f.partners[1].share.recourse, 8000) && near(f.partners[0].outside, 13000) && pBalances(f));
f = P([{ cash: 50000, profit: 80, loss: 80 }, { profit: 20, loss: 20 }], { otherDebt: { recourse: 30000 } }).formation;
check('profits-interest partner and 30,000 recourse borrowing: deficits 14,000 and 16,000, so the profits partner bears 16,000 (not 20% of the debt)',
  near(f.partners[0].share.recourse, 14000) && near(f.partners[1].share.recourse, 16000) && near(f.partners[1].outside, 16000) && pBalances(f));

console.log('\npartnership, year by year (§§ 704(d), 705, 731, 752):');
const two10 = [{ cash: 10000, profit: 50, loss: 50 }, { cash: 10000, profit: 50, loss: 50 }];
res = BL.partnership({ partners: two10, years: [{ income: 5000, distributions: 12000, losses: 6000 }, { income: 8000 }] });
r = res.years[0];
check('order: 10,000 + 5,000 income − 12,000 distribution leaves 3,000; 3,000 of the 6,000 loss allowed',
  near(r.beforeDist, 15000) && near(r.dist.taxFree, 12000) && near(r.loss.allowed, 3000) && near(r.loss.suspended, 3000) && near(r.close.basis, 0));
r = res.years[1];
check('next year, 8,000 income: the suspended 3,000 is allowed, basis 5,000', near(r.loss.allowed, 3000) && near(r.close.basis, 5000) && near(r.close.suspended, 0));
check('ledger reconciles', pReconciles(res));
r = BL.partnership({ partners: two10, years: [{ distributions: 15000 }] }).years[0];
check('15,000 cash on basis 10,000: 5,000 gain, basis 0', near(r.dist.gain, 5000) && near(r.close.basis, 0));
r = BL.partnership({ partners: two10, years: [{ liabDown: 13000 }] }).years[0];
check('a 13,000 drop in share of liabilities is money: 3,000 gain', near(r.dist.gain, 3000) && near(r.close.basis, 0));
r = BL.partnership({ partners: two10, years: [{ liabUp: 6000, losses: 15000 }] }).years[0];
check('an increase in share of liabilities raises basis first: 16,000 basis, 15,000 loss allowed', near(r.loss.allowed, 15000) && near(r.close.basis, 1000));
r = BL.partnership({ partners: two10, years: [{ losses: 15000 }] }).years[0];
check('loss over basis: 10,000 allowed, 5,000 suspended (§ 704(d))', near(r.loss.allowed, 10000) && near(r.loss.suspended, 5000));
r = BL.partnership({ partners: two10, years: [{ nondeductible: 4000, losses: 8000 }] }).years[0];
check('nondeductible 4,000 before losses: 6,000 of the 8,000 loss allowed', near(r.nd.applied, 4000) && near(r.loss.allowed, 6000) && near(r.loss.suspended, 2000));
res = BL.partnership({ partners: maria, follow: 1, years: [{ income: 10000, distributions: 5000 }] });
check('follow Ben: opens at 130,000; 130,000 + 10,000 − 5,000 = 135,000', near(res.years[0].open.basis, 130000) && near(res.years[0].close.basis, 135000));

console.log('\norganizational and start-up costs (§§ 709, 195):');
let c = BL.startupCosts(8000);
check('chapter: 8,000 organizational → 5,000 now, 3,000 over 180 months = 200 a year',
  near(c.deductNow, 5000) && near(c.amortizable, 3000) && near(c.perYear, 200));
c = BL.startupCosts(6000);
check('chapter: 6,000 start-up → 5,000 now, 1,000 over 180 months ≈ 67 a year', near(c.deductNow, 5000) && Math.round(c.perYear) === 67);
c = BL.startupCosts(53000);
check('53,000 → 2,000 now, 51,000 amortized', near(c.deductNow, 2000) && near(c.amortizable, 51000));
c = BL.startupCosts(55000);
check('55,000 → nothing now, all 55,000 amortized', near(c.deductNow, 0) && near(c.amortizable, 55000));
c = BL.startupCosts(3000);
check('3,000 → all deducted now', near(c.deductNow, 3000) && near(c.amortizable, 0));
c = BL.startupCosts(8000, 6);
check('business begins in month 7: 6 months of amortization, 5,000 + 100 = 5,100 the first year', near(c.firstYearAmort, 100) && near(c.firstYearTotal, 5100));

/* ==========================================================================
   Partner exit profile (chapter 6.4). Cases from the chapter 6.4 text (D, B,
   C, the sale and the § 743(b) figures), the Carlos worked example, the
   SI-M6-07 example, and IRC §§ 731, 732, 733, 741, 743, 751(a), 752.
   ========================================================================== */
const X_ = (inp) => BL.partnerExit(inp);
const land = (b, v) => ({ kind: 'other', insideBasis: b, fmv: v });
console.log('\npartner exit, current distributions:');
let x = X_({ mode: 'current', basis: 10000, cash: 15000 });
check('chapter, D: 15,000 cash on basis 10,000 → 5,000 gain, basis 0', near(x.gain, 5000) && near(x.remaining, 0));
x = X_({ mode: 'current', basis: 10000, cash: 8000, properties: [land(5000, 7000)] });
check('chapter, B: basis 10,000, cash 8,000, land (5,000) → land 2,000, interest 0, no gain',
  near(x.properties[0].basis, 2000) && near(x.remaining, 0) && near(x.gain, 0));
x = X_({ mode: 'current', basis: 50000, properties: [land(20000, 25000)] });
check('land only: land keeps 20,000 and 30,000 stays in the interest (§ 733)', near(x.properties[0].basis, 20000) && near(x.remaining, 30000));
x = X_({ mode: 'current', basis: 100, cash: 20, properties: [land(30, 40)] });
check('SI-M6-07: basis 100, cash 20, property (30) → property 30, interest 50', near(x.properties[0].basis, 30) && near(x.remaining, 50));
const sec = (b, v) => ({ kind: 'securities', insideBasis: b, fmv: v });
x = X_({ mode: 'current', basis: 10000, liabRelief: 4000, properties: [sec(3000, 7000)] });
check('securities count at value for the gain test: 4,000 + 7,000 on 10,000 → 1,000 gain', near(x.gain, 1000));
check('then they are property: § 732 basis 3,000 + the 1,000 gain = 4,000; interest 3,000 (Reg. § 1.731-2(f)(1))',
  near(x.properties[0].basis, 4000) && near(x.remaining, 3000));
x = X_({ mode: 'liquidating', basis: 30000, cash: 12000, properties: [sec(4000, 5000)] });
check('liquidation, cash 12,000 + securities: no loss, securities take 18,000 (§ 732(b))',
  near(x.loss, 0) && near(x.gain, 0) && near(x.properties[0].basis, 18000));
x = X_({ mode: 'liquidating', basis: 10000, cash: 2000, properties: [land(0, 0)] });
check('liquidation, other property with no basis or value: the 8,000 is not lost', near(x.properties[0].basis, 8000));
x = X_({ mode: 'current', basis: 12000, properties: [{ kind: 'inventory', insideBasis: 8000, fmv: 9000 }, land(10000, 15000)] });
check('current, 12,000 for inventory (8,000) and land (10,000): inventory first at 8,000, land 4,000, interest 0',
  near(x.properties[0].basis, 8000) && near(x.properties[1].basis, 4000) && near(x.remaining, 0));
x = X_({ mode: 'current', basis: 6000, properties: [{ kind: 'inventory', insideBasis: 8000, fmv: 9000 }, { kind: 'receivable', insideBasis: 0, fmv: 3000 }] });
check('basis under the hot assets\' basis: decrease by adjusted basis, inventory 6,000, receivables 0', near(x.properties[0].basis, 6000) && near(x.properties[1].basis, 0));
x = X_({ mode: 'current', basis: 10000, properties: [land(8000, 5000), land(8000, 12000)] });
check('decrease to depreciated property first (§ 732(c)(3)): 6,000 decrease → 3,000 of depreciation, then 3,000 by the adjusted bases 5,000 : 8,000: 3,846 and 6,154',
  Math.round(x.properties[0].basis) === 3846 && Math.round(x.properties[1].basis) === 6154);

console.log('\npartner exit, liquidating distributions:');
x = X_({ mode: 'liquidating', basis: 50000, properties: [{ kind: 'inventory', insideBasis: 30000, fmv: 40000 }, land(30000, 60000)] });
check('chapter, C / Carlos: inventory 30,000, land 20,000, no gain or loss',
  near(x.properties[0].basis, 30000) && near(x.properties[1].basis, 20000) && near(x.gain, 0) && near(x.loss, 0));
check('land carries 40,000 of built-in gain; inventory reported as ordinary if sold within five years',
  near(x.properties[1].builtInGain, 40000) && /five years/.test(x.properties[0].character));
x = X_({ mode: 'liquidating', basis: 30000, cash: 12000 });
check('cash only, 12,000 on basis 30,000 → 18,000 capital loss (§ 731(a)(2))', near(x.loss, 18000) && near(x.gain, 0));
x = X_({ mode: 'liquidating', basis: 30000, cash: 12000, properties: [{ kind: 'inventory', insideBasis: 10000, fmv: 11000 }] });
check('cash and inventory only: inventory 10,000, loss 8,000', near(x.properties[0].basis, 10000) && near(x.loss, 8000));
x = X_({ mode: 'liquidating', basis: 30000, cash: 12000, properties: [land(5000, 9000), land(5000, 5000)] });
check('liquidation with other property: no loss; 8,000 increase → 4,000 of appreciation, then 4,000 by value (9:5): 11,571 and 6,429',
  near(x.loss, 0) && Math.round(x.properties[0].basis) === 11571 && Math.round(x.properties[1].basis) === 6429);
x = X_({ mode: 'liquidating', basis: 10000, cash: 15000, properties: [land(4000, 6000)] });
check('liquidation, cash over basis: 5,000 gain and the land takes 0', near(x.gain, 5000) && near(x.properties[0].basis, 0));

console.log('\npartner exit, sale of an interest:');
x = X_({ mode: 'sale', basis: 90000, price: 100000, liabShare: 20000 });
check('chapter, A: 100,000 cash + 20,000 debt relief = 120,000 realized; basis 90,000 → 30,000 gain', near(x.realized, 120000) && near(x.gain, 30000));
x = X_({ mode: 'sale', basis: 90000, price: 100000, liabShare: 20000, hotFMV: 25000, hotBasis: 13000, shareInside: 90000 });
check('§ 751(a): 12,000 of the gain is ordinary, 18,000 capital', near(x.ordinary, 12000) && near(x.capital, 18000));
check('§ 743(b): buyer\'s basis 120,000 − share of inside basis 90,000 = 30,000 step-up', near(x.buyerBasis, 120000) && near(x.step743, 30000));
x = X_({ mode: 'sale', basis: 200000, price: 200000, shareInside: 80000 });
check('chapter: buyer\'s basis 200,000, share of inside basis 80,000 → 120,000 step-up', near(x.step743, 120000));
x = X_({ mode: 'sale', basis: 50000, price: 45000, hotFMV: 10000, hotBasis: 4000 });
check('a capital loss with ordinary income: 5,000 loss overall = 6,000 ordinary − 11,000 capital', near(x.gain, -5000) && near(x.ordinary, 6000) && near(x.capital, -11000));

console.log('\npartnership input checks:');
const pThrows = (inp) => { try { BL.partnership({ years: [], ...inp }); return false; } catch (e) { return e instanceof RangeError; } };
check('one partner is rejected', pThrows({ partners: [{ cash: 1, profit: 100, loss: 100 }] }));
check('shares that do not add to 100% are rejected', pThrows({ partners: [{ profit: 50, loss: 50 }, { profit: 40, loss: 50 }] }));
check('a liability over the property\'s value is rejected', pThrows({ partners: [{ propBasis: 1, propFMV: 10, liability: 20, liabilityType: 'nonrecourse', profit: 50, loss: 50 }, { profit: 50, loss: 50 }] }));
check('negative amounts are rejected', pThrows({ partners: [{ cash: -1, profit: 50, loss: 50 }, { profit: 50, loss: 50 }] }));
check('months outside 1–12 are rejected', (() => { try { BL.startupCosts(1000, 13); return false; } catch (e) { return true; } })());

console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
