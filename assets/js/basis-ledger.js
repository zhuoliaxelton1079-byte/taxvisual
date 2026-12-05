/* ==========================================================================
   Basis ledger engine. Shared by the basis calculators (chapters 6.2–6.4);
   see docs/basis-ledger.md. No dependencies, no build. Works in the browser
   (window.BasisLedger) and in Node (module.exports), so the harness in
   tests/verify-basis-ledger.mjs runs this exact file.

     BasisLedger.sCorp(input)   one S shareholder, year by year

   Profiles so far: S corporation. The partnership profile (§ 752 liabilities,
   §§ 731–733) will sit beside it and reuse the helpers below.

   S corporation model (v1), per year, in this order:
     1. Loan advances. One loan only. A written note is advanced once: a new
        note is accepted only when no note is outstanding. Open-account
        advances and repayments in the same year are netted (Reg.
        § 1.1367-2(a)(2)(ii)); a net advance is added here at full basis.
     2. Net increase and restoration. Net increase = income items and
        tax-exempt income (§ 1367(a)(1)) − (non-dividend distributions +
        nondeductible expenses + losses, including suspended losses carried
        in). Contributions are not § 1367(a)(1) items and are left out. A net
        increase first restores debt basis reduced in earlier years
        (§ 1367(b)(2)(B); Reg. § 1.1367-2(c)(1)), capped at loan balance less
        loan basis, which assumes that gap came only from earlier § 1367
        reductions.
     3. Repayments (a net repayment on open account), after restoration and
        before the year's reductions, which take effect at year end (Reg.
        § 1.1367-2(d)(1)). Each repayment returns basis in proportion to
        basis ÷ balance; the rest is gain: capital on a note held as a capital
        asset (Rev. Rul. 64-162; § 1271(a)(1)), ordinary on open-account debt
        (Rev. Rul. 68-537). Losses are then limited to the basis of the debt
        still outstanding at year end (§ 1366(d)(1)(B)).
     4. Stock basis rises by the increases and contributions (§§ 358, 1012),
        less the part of the net increase used to restore debt basis.
     5. Distributions (§ 1368(c)): AAA, then E&P (a dividend, no basis change),
        then the rest. The AAA part and the rest reduce stock basis; any excess
        over stock basis is gain from the sale of the stock (§ 1368(b)).
        Optional § 1368(e)(3) election: E&P first. Distributions never reduce
        debt basis.
     6. Nondeductible expenses, then losses and deductions (Reg. § 1.1367-1(f)),
        or losses first under the Reg. § 1.1367-1(g) election. Each comes out of
        stock basis, then debt basis (§ 1367(b)(2)(A)). Losses over both are
        suspended and carried to the next year (§ 1366(d)(2)). Nondeductible
        expenses over both are dropped, or carried to the next year under the
        (g) election.
   An open account whose year-end balance is over $25,000 is treated as a
   written note from then on (Reg. § 1.1367-2(a)(2)(iii)); the result flags
   it, later advances are rejected, and the character of later repayment gain
   is reported as unsettled.
   AAA (§ 1368(e)(1); Reg. § 1.1368-2(a)) moves with income less losses and
   nondeductible expenses, never with tax-exempt income or contributions. All
   nondeductible expenses come off AAA, which assumes none relates to
   tax-exempt income. In a year with a net negative adjustment, distributions
   are tested against the opening AAA and the net negative adjustment comes
   off afterwards. AAA can go negative from losses and nondeductible expenses
   but never from distributions.

   Not modelled: more than one shareholder, more than one loan, property
   distributions, the other adjustments account, post-termination and
   liquidating distributions, character of losses, at-risk, passive and
   § 461(l) limits.
   ========================================================================== */
(function(root){
  'use strict';

  var YEAR_FIELDS = ['income', 'taxExempt', 'contributions', 'distributions',
                     'nondeductible', 'losses', 'newLoans', 'repayments'];
  var OPEN_FIELDS = ['stock', 'loanFace', 'loanBasis', 'aaa', 'ep', 'suspended', 'ndCarry'];
  var LABELS = {
    income: 'income items', taxExempt: 'tax-exempt income', contributions: 'contributions',
    distributions: 'distributions', nondeductible: 'nondeductible expenses', losses: 'losses and deductions',
    newLoans: 'new loans', repayments: 'loan repayments', stock: 'stock basis', loanFace: 'loan balance',
    loanBasis: 'loan basis', aaa: 'AAA', ep: 'E&P', suspended: 'suspended loss', ndCarry: 'nondeductible carryover'
  };

  function num(v){ return v == null || v === '' ? 0 : +v; }
  function min(a, b){ return a < b ? a : b; }
  function pos(v){ return v > 0 ? v : 0; }

  var OPEN_ACCOUNT_LIMIT = 25000;   // Reg. § 1.1367-2(a)(2)(iii); a regulation figure, not indexed

  /* How the year's loan amounts apply. On open account (until it becomes a
     note) advances and repayments net (Reg. § 1.1367-2(a)(2)(ii)). Returns
     the advance and repayment to apply, or a problem message. */
  function loanMoves(y, loan){
    var adv = num(y.newLoans), rep = num(y.repayments);
    if (loan.open && !loan.converted) {
      var net = adv - rep;
      return { advance: pos(net), repaid: pos(-net) };
    }
    if (adv > 0 && loan.face > 0) return { problem: loan.converted
      ? 'the open account became a written note when its balance passed $25,000, and this calculator follows only one loan, so it cannot take a new advance.'
      : 'this calculator follows one written note, advanced once; a new note while one is outstanding is not modelled.' };
    return { advance: adv, repaid: rep };
  }

  /* Every input must be a finite, non-negative amount, except opening AAA,
     which can be negative after loss years. Returns a list of problems. */
  function validate(input){
    var errs = [];
    var o = input.open || {};
    OPEN_FIELDS.forEach(function(k){
      var v = num(o[k]);
      if (!isFinite(v)) errs.push('Opening ' + LABELS[k] + ' is not a number.');
      else if (v < 0 && k !== 'aaa') errs.push('Opening ' + LABELS[k] + ' cannot be negative.');
    });
    if (num(o.loanBasis) > num(o.loanFace)) errs.push('Loan basis cannot be more than the loan balance.');
    if (num(o.ndCarry) > 0 && !input.electLossesFirst)
      errs.push('A nondeductible-expense carryover exists only under the losses-first election.');
    if (!Array.isArray(input.years) || !input.years.length) errs.push('Enter at least one year.');
    var loan = { face: num(o.loanFace), open: input.loanType === 'open', converted: false };
    (input.years || []).forEach(function(y, i){
      var bad = false;
      YEAR_FIELDS.forEach(function(k){
        var v = num(y[k]);
        if (!isFinite(v) || v < 0) { bad = true; errs.push('Year ' + (i + 1) + ': ' + LABELS[k] + ' must be zero or more.'); }
      });
      if (bad) return;
      var m = loanMoves(y, loan);
      if (m.problem) { errs.push('Year ' + (i + 1) + ': ' + m.problem); return; }
      loan.face += m.advance;
      if (m.repaid > loan.face + 1e-9) errs.push('Year ' + (i + 1) + ': repayment is more than the loan balance.');
      loan.face -= min(m.repaid, loan.face);
      if (loan.open && loan.face > OPEN_ACCOUNT_LIMIT) loan.converted = true;
    });
    return errs;
  }

  /* Take amount out of the stock layer, then the debt layer. */
  function draw(amount, st){
    var fromStock = min(amount, st.stock); st.stock -= fromStock;
    var fromDebt = min(amount - fromStock, st.debt); st.debt -= fromDebt;
    return { fromStock: fromStock, fromDebt: fromDebt, excess: amount - fromStock - fromDebt };
  }

  function sCorp(input){
    var errs = validate(input);
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }
    var o = input.open || {};
    var lossesFirst = !!input.electLossesFirst, epFirst = !!input.electEPFirst;
    var loan = { open: input.loanType === 'open', converted: false, face: 0 };
    var st = {
      stock: num(o.stock), face: num(o.loanFace), debt: num(o.loanBasis),
      aaa: num(o.aaa), ep: num(o.ep), suspended: num(o.suspended), ndCarry: num(o.ndCarry)
    };
    var years = input.years.map(function(raw, i){
      var y = {}; YEAR_FIELDS.forEach(function(k){ y[k] = num(raw[k]); });
      var r = { label: raw.label || ('Year ' + (i + 1)), input: y,
                open: { stock: st.stock, debt: st.debt, face: st.face, aaa: st.aaa, ep: st.ep,
                        suspended: st.suspended, ndCarry: st.ndCarry } };

      // 1. Loan advances (netted with repayments on open account).
      loan.face = st.face;
      var moves = loanMoves(y, loan);
      var wasConverted = loan.converted;
      st.face += moves.advance; st.debt += moves.advance;

      // 5 (sourcing first: it does not depend on basis). AAA available.
      var aaaAdj = y.income - y.losses - y.nondeductible;
      var aaaForDist = pos(aaaAdj >= 0 ? st.aaa + aaaAdj : st.aaa);
      var left = y.distributions, fromAAA, dividend;
      if (epFirst) {
        dividend = min(left, st.ep); left -= dividend;
        fromAAA = min(left, aaaForDist); left -= fromAAA;
      } else {
        fromAAA = min(left, aaaForDist); left -= fromAAA;
        dividend = min(left, st.ep); left -= dividend;
      }
      var beyond = left;                       // over AAA and E&P
      var nonDividend = fromAAA + beyond;

      // 2. Net increase, and restoration of debt basis from it.
      var lossTotal = y.losses + st.suspended;
      var ndTotal = y.nondeductible + st.ndCarry;
      var incomeItems = y.income + y.taxExempt;
      var netIncrease = incomeItems - (nonDividend + ndTotal + lossTotal);
      var restore = netIncrease > 0 ? min(netIncrease, st.face - st.debt) : 0;
      st.debt += restore;

      // 3. Repayment, after restoration and before the year's reductions.
      var repaid = moves.repaid, basisBack = 0, repayGain = 0;
      if (repaid > 0) {
        basisBack = st.face > 0 ? repaid * st.debt / st.face : 0;
        repayGain = repaid - basisBack;
        st.debt -= basisBack; st.face -= repaid;
      }

      // 4. Stock basis increases.
      st.stock += incomeItems + y.contributions - restore;
      var stockBeforeDist = st.stock;

      // 5. Distributions against stock basis.
      var aaaFree = min(fromAAA, st.stock); st.stock -= aaaFree;
      var roc = min(beyond, st.stock); st.stock -= roc;
      var gain = (fromAAA - aaaFree) + (beyond - roc);

      // 6. Nondeductible expenses and losses, in the elected order.
      var nd, loss;
      if (lossesFirst) { loss = draw(lossTotal, st); nd = draw(ndTotal, st); }
      else { nd = draw(ndTotal, st); loss = draw(lossTotal, st); }
      st.suspended = loss.excess;
      st.ndCarry = lossesFirst ? nd.excess : 0;

      // AAA and E&P after the year.
      st.aaa = aaaAdj >= 0 ? st.aaa + aaaAdj - fromAAA : st.aaa - fromAAA + aaaAdj;
      st.ep -= dividend;

      // An open account over $25,000 at year end is a note from then on.
      var convertsNow = loan.open && !loan.converted && st.face > OPEN_ACCOUNT_LIMIT;
      if (convertsNow) loan.converted = true;

      r.netIncrease = netIncrease;
      r.restore = restore;
      r.stockBeforeDist = stockBeforeDist;
      r.dist = { aaaForDist: aaaForDist, fromAAA: fromAAA, dividend: dividend, beyond: beyond,
                 taxFree: aaaFree + roc, aaaFree: aaaFree, roc: roc, gain: gain };
      r.nd = { total: ndTotal, fromStock: nd.fromStock, fromDebt: nd.fromDebt,
               dropped: lossesFirst ? 0 : nd.excess, carried: st.ndCarry };
      r.loss = { total: lossTotal, current: y.losses, carriedIn: r.open.suspended,
                 fromStock: loss.fromStock, fromDebt: loss.fromDebt,
                 allowed: loss.fromStock + loss.fromDebt, suspended: loss.excess };
      r.loan = { advance: moves.advance, repaid: repaid, convertedToNote: convertsNow };
      r.repay = { amount: repaid, basisBack: basisBack, gain: repayGain,
                  character: repayGain > 0.005
                    ? (!loan.open ? 'capital' : wasConverted ? 'unsettled' : 'ordinary') : '' };
      r.close = { stock: st.stock, debt: st.debt, face: st.face, aaa: st.aaa, ep: st.ep,
                  suspended: st.suspended, ndCarry: st.ndCarry };
      return r;
    });

    var sum = function(f){ return years.reduce(function(a, r){ return a + f(r); }, 0); };
    return {
      years: years,
      totals: {
        taxFree: sum(function(r){ return r.dist.taxFree; }),
        dividend: sum(function(r){ return r.dist.dividend; }),
        distGain: sum(function(r){ return r.dist.gain; }),
        lossAllowed: sum(function(r){ return r.loss.allowed; }),
        repayGain: sum(function(r){ return r.repay.gain; }),
        suspendedEnd: st.suspended
      }
    };
  }

  var api = { sCorp: sCorp, validate: validate, YEAR_FIELDS: YEAR_FIELDS, OPEN_FIELDS: OPEN_FIELDS, LABELS: LABELS };
  root.BasisLedger = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
