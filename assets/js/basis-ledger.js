/* ==========================================================================
   Basis ledger engine. Shared by the basis calculators (chapters 6.2–6.4);
   see docs/basis-ledger.md. No dependencies, no build. Works in the browser
   (window.BasisLedger) and in Node (module.exports), so the harness in
   tests/verify-basis-ledger.mjs runs this exact file.

     BasisLedger.sCorp(input)          one S shareholder, year by year
     BasisLedger.partnership(input)    formation (§§ 721–723, 752), then one
                                       partner's outside basis year by year
     BasisLedger.startupCosts(c, m)    §§ 709 and 195 deduction and amortization

   The partnership profile is described above partnership() below.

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

  /* ------------------------------------------------------------------------
     Partnership profile: outside basis at formation, then one partner year
     by year.

     Formation (§§ 721–723, 752), for two or more partners at once, because
     each partner's share of the debt depends on what everyone contributed:
       • Basis before liabilities = cash + adjusted basis of property (§ 722)
         + the value of a capital interest received for services, which is
         ordinary income to that partner (Reg. § 1.721-1(b)(1)). A profits
         interest is a partner with no contribution: no income and zero basis
         before any share of partnership liabilities (Rev. Proc. 93-27).
       • Each partner is relieved of any liability on the property they
         contribute (the partnership assumes it or takes subject to it).
       • Shares of partnership liabilities. Recourse debt follows the
         constructive liquidation in Reg. § 1.752-2(b) for a general
         partnership with no guarantees in which every partner must restore a
         deficit capital account: book capital = cash + value of property −
         its liability + value of a capital interest for services (treated as
         capitalized by the partnership); every asset becomes worthless except
         property securing nonrecourse debt, which goes to the lender for the
         debt; the loss is shared by loss share; each partner's resulting
         deficit is what they would pay. When those payments add to more than
         the recourse debt (a partner with positive capital is paid by the
         others), they are cut back pro rata (Reg. § 1.752-2(a)(2)). When
         capital accounts are in proportion to loss shares this equals sharing
         by loss share. Nonrecourse debt (Reg. § 1.752-3(a)): tier 1,
         partnership minimum gain (debt over book value, Reg. § 1.704-2(d)),
         is zero at formation because book value is the property's value and
         a liability larger than that is rejected; tier 2, the § 704(c) minimum
         gain, goes to the contributor and equals the debt over the
         property's adjusted basis; tier 3, the rest, is shared by profit
         share (one of the methods § 1.752-3(a)(3) allows).
       • The partner's own decrease and increase are netted (Reg.
         § 1.752-1(f)). A net increase is a contribution of money (§ 752(a));
         a net decrease is a distribution of money (§ 752(b)) that reduces
         basis, and only what exceeds basis is gain (§ 731(a)(1)). There is
         no § 357(c)-style rule: debt over a property's basis does not by
         itself create gain.
       • The partnership takes the contributor's basis in property (§ 723).
     Debt the partnership itself takes on at formation (not tied to any
     contribution) is shared the same way and adds to inside basis as cash.

     Each later year, for the followed partner (§ 705(a); Reg. § 1.704-1(d)):
       1. Increases: income items, tax-exempt income, contributions and any
          increase in the partner's share of liabilities (§ 752(a)).
       2. Distributions of money, including any decrease in the share of
          liabilities (§ 752(b)), treated as made at year end (Reg.
          § 1.731-1(a)(1)(ii)). Over basis is gain (§ 731(a)(1)); basis
          stops at zero (§ 733).
       3. Nondeductible, noncapital expenses (§ 705(a)(2)(B)), such as fines
          and the disallowed part of meals, down to zero; any excess is lost,
          not carried forward (there is no partnership counterpart to Reg.
          § 1.1367-1(g)). Charitable contributions and foreign taxes are not
          entered here: § 704(d)(3) treats them as losses.
       4. Losses, plus losses suspended from earlier years, up to the basis
          left (§ 704(d)); the rest is suspended and carried forward.

     Not modelled: disguised sales (§ 707(a)(2)(B)), investment-company
     transfers (§ 721(b)), property distributions (chapter 6.4), guarantees
     and other special recourse allocations, a liability larger than the
     property's value, the partnership's deduction for a service partner's
     interest, built-in loss property (§ 704(c)(1)(C)), and the at-risk,
     passive and § 461(l) limits.
     ------------------------------------------------------------------------ */
  var P_FIELDS = ['cash', 'propBasis', 'propFMV', 'liability', 'services', 'profit', 'loss'];
  var P_YEAR_FIELDS = ['income', 'taxExempt', 'contributions', 'liabUp',
                       'distributions', 'liabDown', 'nondeductible', 'losses'];
  var P_LABELS = {
    cash: 'cash contributed', propBasis: 'adjusted basis of property', propFMV: 'value of property',
    liability: 'liability on the property', services: 'value of a capital interest for services',
    profit: 'profit share', loss: 'loss share',
    income: 'income items', taxExempt: 'tax-exempt income', contributions: 'contributions',
    liabUp: 'increase in share of liabilities', distributions: 'cash distributions',
    liabDown: 'decrease in share of liabilities', nondeductible: 'nondeductible expenses',
    losses: 'losses and deductions'
  };
  var SHARE_TOLERANCE = 0.01;   // percentage points

  function partnerName(p, i){ return p && p.name ? String(p.name) : 'Partner ' + String.fromCharCode(65 + i); }

  function validatePartnership(input){
    var errs = [];
    var ps = input.partners;
    if (!Array.isArray(ps) || ps.length < 2) { errs.push('Enter at least two partners.'); return errs; }
    var sumProfit = 0, sumLoss = 0;
    ps.forEach(function(p, i){
      var who = partnerName(p, i), bad = false;
      P_FIELDS.forEach(function(k){
        var v = num(p[k]);
        if (!isFinite(v) || v < 0) { bad = true; errs.push(who + ': ' + P_LABELS[k] + ' must be zero or more.'); }
      });
      if (bad) return;
      if (num(p.profit) > 100 || num(p.loss) > 100) errs.push(who + ': a share cannot be more than 100%.');
      if (num(p.liability) > num(p.propFMV))
        errs.push(who + ': a liability larger than the property\'s value is not modelled.');
      if (num(p.liability) > 0 && p.liabilityType !== 'recourse' && p.liabilityType !== 'nonrecourse')
        errs.push(who + ': say whether the liability is recourse or nonrecourse.');
      sumProfit += num(p.profit); sumLoss += num(p.loss);
    });
    if (!errs.length) {
      if (Math.abs(sumProfit - 100) > SHARE_TOLERANCE) errs.push('Profit shares add to ' + +sumProfit.toFixed(2) + '%; they must add to 100%.');
      if (Math.abs(sumLoss - 100) > SHARE_TOLERANCE) errs.push('Loss shares add to ' + +sumLoss.toFixed(2) + '%; they must add to 100%.');
    }
    var other = input.otherDebt || {};
    ['recourse', 'nonrecourse'].forEach(function(k){
      var v = num(other[k]);
      if (!isFinite(v) || v < 0) errs.push('Partnership ' + k + ' debt must be zero or more.');
    });
    var f = input.follow == null ? 0 : input.follow;
    if (!(f >= 0 && f < ps.length && f === Math.floor(f))) errs.push('Choose which partner to follow.');
    (input.years || []).forEach(function(y, i){
      P_YEAR_FIELDS.forEach(function(k){
        var v = num(y[k]);
        if (!isFinite(v) || v < 0) errs.push('Year ' + (i + 1) + ': ' + P_LABELS[k] + ' must be zero or more.');
      });
    });
    return errs;
  }

  function formation(input){
    var ps = input.partners, other = input.otherDebt || {};
    var otherR = num(other.recourse), otherNR = num(other.nonrecourse);
    var totalR = otherR, totalNR = otherNR, totalTier2 = 0;
    ps.forEach(function(p){
      var L = num(p.liability);
      if (!L) return;
      if (p.liabilityType === 'recourse') totalR += L;
      else { totalNR += L; totalTier2 += pos(L - num(p.propBasis)); }
    });
    var tier3Pool = totalNR - totalTier2;

    // Constructive liquidation for recourse debt (Reg. § 1.752-2(b)).
    var capital = ps.map(function(p){ return num(p.cash) + num(p.propFMV) - num(p.liability) + num(p.services); });
    var book = capital.reduce(function(a, c){ return a + c; }, 0) + totalR + totalNR;
    var liqLoss = book - totalNR;
    var deficit = ps.map(function(p, i){ return pos(num(p.loss) / 100 * liqLoss - capital[i]); });
    var deficitSum = deficit.reduce(function(a, d){ return a + d; }, 0);
    var scale = deficitSum > totalR ? (deficitSum > 0 ? totalR / deficitSum : 0) : 1;
    var rows = ps.map(function(p, i){
      var cash = num(p.cash), pb = num(p.propBasis), fmv = num(p.propFMV), L = num(p.liability);
      var services = num(p.services);
      var nr = L > 0 && p.liabilityType !== 'recourse';
      var shareR = deficit[i] * scale;
      var tier2 = nr ? pos(L - pb) : 0;
      var tier3 = tier3Pool * num(p.profit) / 100;
      var share = shareR + tier2 + tier3;
      var net = share - L;
      var before = cash + pb + services;
      var deemedDist = pos(-net), deemedContr = pos(net);
      var gain = pos(deemedDist - before);
      return {
        name: partnerName(p, i), capital: capital[i], cash: cash, propBasis: pb, propFMV: fmv, services: services,
        serviceIncome: services, before: before,
        relief: L, liabilityType: L > 0 ? (nr ? 'nonrecourse' : 'recourse') : '',
        share: { recourse: shareR, tier2: tier2, tier3: tier3, total: share },
        net: net, deemedDist: deemedDist, deemedContr: deemedContr, gain: gain,
        outside: pos(before + net),
        builtInGain: fmv - pb, insideProp: pb
      };
    });
    var sum = function(f){ return rows.reduce(function(a, r){ return a + f(r); }, 0); };
    var inside = sum(function(r){ return r.cash + r.propBasis; }) + otherR + otherNR;
    return {
      partners: rows,
      debt: { liquidationLoss: liqLoss, recourse: totalR, nonrecourse: totalNR, tier2: totalTier2, tier3: tier3Pool,
              total: totalR + totalNR, otherRecourse: otherR, otherNonrecourse: otherNR },
      totals: { inside: inside, outside: sum(function(r){ return r.outside; }),
                gain: sum(function(r){ return r.gain; }), serviceIncome: sum(function(r){ return r.serviceIncome; }) }
    };
  }

  function partnership(input){
    var errs = validatePartnership(input);
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }
    var form = formation(input);
    var follow = input.follow == null ? 0 : input.follow;
    var basis = form.partners[follow].outside, suspended = 0;
    var years = (input.years || []).map(function(raw, i){
      var y = {}; P_YEAR_FIELDS.forEach(function(k){ y[k] = num(raw[k]); });
      var r = { label: raw.label || ('Year ' + (i + 1)), input: y,
                open: { basis: basis, suspended: suspended } };
      // 1. Increases.
      var up = y.income + y.taxExempt + y.contributions + y.liabUp;
      basis += up;
      var beforeDist = basis;
      // 2. Money distributions, including a decrease in the share of liabilities.
      var money = y.distributions + y.liabDown;
      var free = min(money, basis); basis -= free;
      var gain = money - free;
      // 3. Nondeductible, noncapital expenses.
      var nd = min(y.nondeductible, basis); basis -= nd;
      // 4. Losses against what is left.
      var lossTotal = y.losses + suspended;
      var allowed = min(lossTotal, basis); basis -= allowed;
      suspended = lossTotal - allowed;

      r.increases = up;
      r.beforeDist = beforeDist;
      r.dist = { money: money, cash: y.distributions, liab: y.liabDown, taxFree: free, gain: gain };
      r.nd = { total: y.nondeductible, applied: nd, over: y.nondeductible - nd };
      r.loss = { total: lossTotal, current: y.losses, carriedIn: r.open.suspended, allowed: allowed, suspended: suspended };
      r.close = { basis: basis, suspended: suspended };
      return r;
    });
    var sum = function(f){ return years.reduce(function(a, r){ return a + f(r); }, 0); };
    return {
      formation: form,
      follow: follow,
      years: years,
      totals: {
        distGain: sum(function(r){ return r.dist.gain; }),
        lossAllowed: sum(function(r){ return r.loss.allowed; }),
        suspendedEnd: suspended,
        basisEnd: basis
      }
    };
  }

  /* Organizational costs (§ 709(b)) and start-up costs (§ 195(b)), each
     category on its own: deduct the lesser of the costs or $5,000, less the
     costs over $50,000; amortize the rest ratably over 180 months from the
     month business begins. These are statutory figures, not indexed. The
     partnership is deemed to elect this (Reg. §§ 1.709-1(b)(2), 1.195-1(b))
     unless it elects to capitalize instead. Syndication costs never qualify
     (§ 709(a)). monthsFirstYear: months of the first tax year from the month
     business begins, 1 to 12. */
  var COST_DEDUCTION = 5000, COST_PHASEOUT = 50000, COST_MONTHS = 180;
  function startupCosts(cost, monthsFirstYear){
    var c = num(cost), m = monthsFirstYear == null || monthsFirstYear === '' ? 12 : +monthsFirstYear;
    var errs = [];
    if (!isFinite(c) || c < 0) errs.push('Costs must be zero or more.');
    if (!(m >= 1 && m <= 12 && m === Math.floor(m))) errs.push('Months in the first year must be a whole number from 1 to 12.');
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }
    var deductNow = min(c, pos(COST_DEDUCTION - pos(c - COST_PHASEOUT)));
    var amortizable = c - deductNow, perMonth = amortizable / COST_MONTHS;
    return { cost: c, deductNow: deductNow, amortizable: amortizable, perMonth: perMonth,
             perYear: perMonth * 12, firstYearAmort: perMonth * m, firstYearTotal: deductNow + perMonth * m };
  }

  /* ------------------------------------------------------------------------
     Partner exit profile (chapter 6.4): one event for one partner.

       mode 'current'      nonliquidating distribution
       mode 'liquidating'  distribution that ends the partner's interest
       mode 'sale'         sale of the whole interest to a buyer

     Distributions (§§ 731–733, 752(b)):
       1. Money = cash + any decrease in the partner's share of liabilities
          (§ 752(b)). For the gain test only, marketable securities count as
          money at their value (§ 731(c)(1); the § 731(c)(3)(B) reduction is
          not modelled). Money over outside basis is gain (§ 731(a)(1)).
          Otherwise securities are property: they take a § 732 basis like
          other property, outside basis goes down as if no gain were
          recognized (Reg. § 1.731-2(f)(1)), and then any gain is added to
          the securities' basis in proportion to their remaining appreciation
          (§ 731(c)(4)). Securities are not money in the loss test.
       2. Property. Current: each property's basis is limited to the basis
          left (§ 732(a)); what is left after that stays with the interest
          (§ 733). Liquidating: the property takes all the basis left
          (§ 732(b)).
       3. Allocation (§ 732(c)): unrealized receivables and inventory first,
          at the partnership's basis, never more; then other property. A
          decrease goes first to properties with unrealized depreciation, in
          proportion to it and only up to it, then in proportion to adjusted
          basis (§ 732(c)(3)). An increase, possible only in a liquidation,
          goes first to properties with unrealized appreciation, in proportion
          to it and only up to it, then in proportion to value (§ 732(c)(2)).
       4. Loss only in a liquidation that distributes nothing but money,
          receivables and inventory: outside basis over the money plus the
          basis of the receivables and inventory (§ 731(a)(2)).
       5. Character afterwards (§ 735): receivables stay ordinary; inventory
          is ordinary if sold within five years. Reported, not computed.
     Sale (§§ 741, 751(a), 743(b)):
       Amount realized = cash + the share of liabilities the seller is
       relieved of (§ 752(d)). Gain = amount realized − outside basis. The
       ordinary part is the seller's share of the gain (or loss) the
       partnership would have on its hot assets if it sold them at value
       (§ 751(a); Reg. § 1.751-1(a)(2)); the rest is capital (§ 741). With a
       § 754 election the buyer's § 743(b) adjustment is the buyer's outside
       basis less the buyer's share of inside basis, which is the buyer's
       previously taxed capital plus the buyer's share of partnership
       liabilities (Reg. § 1.743-1(b), (d)). Hot-asset figures are the
       seller's share of the hot-asset income; § 704(c) and remedial
       allocations to the seller are not modelled. Depreciation recapture
       is an unrealized receivable (§ 751(c)); enter it as a receivable with
       no basis.
     Not modelled: disproportionate distributions (§ 751(b)), § 704(c)(1)(B)
     and § 737, § 732(d), § 734(b), the § 755 allocation of a § 743(b)
     adjustment, the mandatory adjustment for a substantial built-in loss,
     the income allocated to a seller for the part of the year before the
     sale (§ 706(c)(2)) — enter outside basis after it — payments to a
     retiring partner (§ 736), and the § 1(h) look-through for collectibles
     and unrecaptured § 1250 gain in a sale.
     ------------------------------------------------------------------------ */
  var KINDS = ['receivable', 'inventory', 'securities', 'other'];
  function isHot(p){ return p.kind === 'receivable' || p.kind === 'inventory'; }

  /* Spread a decrease or an increase over properties under § 732(c)(2)–(3).
     basis[] starts at the partnership's adjusted basis and is changed in place. */
  function spread(items, basis, amount, increase){
    var first = items.map(function(p, i){ return increase ? pos(p.fmv - basis[i]) : pos(basis[i] - p.fmv); });
    var firstSum = first.reduce(function(a, v){ return a + v; }, 0);
    var step1 = min(amount, firstSum);
    items.forEach(function(_, i){
      var d = firstSum > 0 ? step1 * first[i] / firstSum : 0;
      basis[i] += increase ? d : -d;
    });
    var rest = amount - step1;
    if (rest > 1e-9) {
      var w = items.map(function(p, i){ return increase ? p.fmv : basis[i]; });
      var wSum = w.reduce(function(a, v){ return a + v; }, 0);
      if (!(wSum > 0)) { w = items.map(function(){ return 1; }); wSum = items.length; }   // all weights zero: share equally
      items.forEach(function(_, i){
        var d = wSum > 0 ? rest * w[i] / wSum : 0;
        basis[i] += increase ? d : -d;
      });
    }
  }

  function allocate732(props, amount){
    var out = props.map(function(p){ return p.insideBasis; });
    var hot = [], hotIdx = [], oth = [], othIdx = [];
    props.forEach(function(p, i){ if (isHot(p)) { hot.push(p); hotIdx.push(i); } else { oth.push(p); othIdx.push(i); } });
    var H = hot.reduce(function(a, p){ return a + p.insideBasis; }, 0);
    var O = oth.reduce(function(a, p){ return a + p.insideBasis; }, 0);
    var sub = function(group, idx, amt, inc){
      var b = idx.map(function(i){ return out[i]; });
      spread(group, b, amt, inc);
      idx.forEach(function(i, k){ out[i] = b[k]; });
    };
    var left;
    if (amount < H) {
      sub(hot, hotIdx, H - amount, false);
      othIdx.forEach(function(i){ out[i] = 0; });
      left = 0;
    } else {
      left = amount - H;
      if (oth.length) {
        if (left < O) sub(oth, othIdx, O - left, false);
        else if (left > O) sub(oth, othIdx, left - O, true);
        left = 0;
      }
    }
    return { basis: out, unallocated: left };
  }

  function validateExit(input){
    var errs = [];
    var mode = input.mode;
    if (['current', 'liquidating', 'sale'].indexOf(mode) < 0) errs.push('Choose a current distribution, a liquidating distribution or a sale.');
    var check = function(v, label){ v = num(v); if (!isFinite(v) || v < 0) errs.push(label + ' must be zero or more.'); };
    check(input.basis, 'Outside basis');
    if (mode === 'sale') {
      check(input.price, 'The price'); check(input.liabShare, 'The share of liabilities');
      check(input.shareInside, 'The share of inside basis');
      var hf = num(input.hotFMV), hb = num(input.hotBasis);
      if (!isFinite(hf) || !isFinite(hb) || hf < 0 || hb < 0) errs.push('The share of hot assets must be zero or more.');
    } else {
      check(input.cash, 'Cash'); check(input.liabRelief, 'The decrease in share of liabilities');
      (input.properties || []).forEach(function(p, i){
        var n = 'Property ' + (i + 1);
        if (KINDS.indexOf(p.kind) < 0) errs.push(n + ': choose what kind of property it is.');
        check(p.insideBasis, n + ': partnership basis'); check(p.fmv, n + ': value');
      });
    }
    return errs;
  }

  function partnerExit(input){
    var errs = validateExit(input);
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }
    var basis = num(input.basis);
    if (input.mode === 'sale') {
      var price = num(input.price), liab = num(input.liabShare);
      var realized = price + liab, gain = realized - basis;
      var ordinary = num(input.hotFMV) - num(input.hotBasis);
      var buyerBasis = price + liab;
      return { mode: 'sale', basis: basis, realized: realized, gain: gain,
               ordinary: ordinary, capital: gain - ordinary,
               buyerBasis: buyerBasis, shareInside: num(input.shareInside),
               step743: buyerBasis - num(input.shareInside) };
    }
    var props = (input.properties || []).map(function(p, i){
      return { label: p.label || ('Property ' + (i + 1)), kind: p.kind, insideBasis: num(p.insideBasis), fmv: num(p.fmv) };
    });
    var money = num(input.cash) + num(input.liabRelief);
    var secValue = props.reduce(function(a, p){ return a + (p.kind === 'securities' ? p.fmv : 0); }, 0);
    var gain = pos(money + secValue - basis);            // § 731(a)(1), securities at value
    var moneyFree = min(money, basis);
    var afterMoney = basis - moneyFree;
    var totalInside = props.reduce(function(a, p){ return a + p.insideBasis; }, 0);
    var liquidating = input.mode === 'liquidating';
    var toProps = liquidating ? afterMoney : min(afterMoney, totalInside);
    var alloc = allocate732(props, toProps);
    // § 731(c)(4): gain from securities is added to their basis.
    var secGain = pos(gain - pos(money - basis));
    if (secGain > 0) {
      var app = props.map(function(p, i){ return p.kind === 'securities' ? pos(p.fmv - alloc.basis[i]) : 0; });
      var appSum = app.reduce(function(a, v){ return a + v; }, 0);
      var wts = appSum > 0 ? app : props.map(function(p){ return p.kind === 'securities' ? p.fmv : 0; });
      var wSum = wts.reduce(function(a, v){ return a + v; }, 0);
      props.forEach(function(_, i){ if (wSum > 0) alloc.basis[i] += secGain * wts[i] / wSum; });
    }
    var hasOther = props.some(function(p){ return !isHot(p); });
    var loss = liquidating && !hasOther ? alloc.unallocated : 0;
    var remaining = liquidating ? 0 : afterMoney - toProps;
    return {
      mode: input.mode, basis: basis,
      money: { total: money, cash: num(input.cash), liab: num(input.liabRelief), securities: secValue,
               taxFree: moneyFree, gain: gain, securitiesGain: secGain },
      afterMoney: afterMoney,
      properties: props.map(function(p, i){
        return { label: p.label, kind: p.kind, insideBasis: p.insideBasis, fmv: p.fmv,
                 basis: alloc.basis[i], change: alloc.basis[i] - p.insideBasis,
                 builtInGain: p.fmv - alloc.basis[i],
                 character: p.kind === 'receivable' ? 'ordinary when collected or sold'
                          : p.kind === 'inventory' ? 'ordinary if sold within five years' : '' };
      }),
      toProperty: toProps, loss: loss, remaining: remaining,
      gain: gain
    };
  }

  var api = { sCorp: sCorp, partnerExit: partnerExit, validate: validate, YEAR_FIELDS: YEAR_FIELDS, OPEN_FIELDS: OPEN_FIELDS, LABELS: LABELS,
              partnership: partnership, validatePartnership: validatePartnership, startupCosts: startupCosts,
              P_FIELDS: P_FIELDS, P_YEAR_FIELDS: P_YEAR_FIELDS, P_LABELS: P_LABELS };
  root.BasisLedger = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
