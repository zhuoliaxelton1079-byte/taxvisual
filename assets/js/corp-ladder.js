/* ==========================================================================
   Corporate taxable-income ladder. The engine behind the Calculator tab of
   tools/book-income-to-taxable-income (chapter 5.2). No dependencies, no
   build. Works in the browser (window.CorpLadder) and in Node
   (module.exports), so tests/verify-book-income-to-taxable-income.mjs runs
   this exact file.

     CorpLadder.ladder(input)     one C corporation, one tax year
     CorpLadder.validate(input)   the list of input problems (empty if none)
     CorpLadder.RULES             the figures by tax year, with cites

   The steps, in the order the law applies them:
     1. Schedule M-1 bridge (Form 1120, Schedule M-1; Instructions for Form
        1120 (2025)). Book net income + federal income tax expense (never
        deductible) + other expenses on the books that are not deducted this
        year (temporary or permanent) − income on the books that is not taxed
        (temporary or permanent). Book income is taken to be after the year's
        charitable contributions, so they are added back here in full and the
        allowed deduction is taken in step 2. The result before the charitable
        deduction is called "income before the charitable deduction".
     2. Charitable deduction (§ 170(b)(2)(A)). The base is taxable income
        figured without the charitable deduction, without the dividends-
        received deduction (part VIII except § 248), without NOL and capital
        loss carrybacks, but after NOL carryforwards (§ 170(b)(2)(D)).
        Contributions this year are applied before carryovers (§ 170(d)(2)(A)).
          • Tax years beginning in 2025: the deduction is capped at 10% of the
            base. The excess carries forward 5 years, first in, first out
            (§ 170(d)(2)(A), (B)): a temporary difference.
          • Tax years beginning after 2025 (P.L. 119-21, § 70426(a), (d)): only
            the part of the contributions above 1% and up to 10% of the base
            is deducted. The part over 10% carries forward 5 years. The part
            under the 1% floor carries forward only from a year in which the
            10% limit is also exceeded (§ 170(d)(2)(C)); otherwise it is lost,
            a permanent difference.
        Line 28 (Form 1120, 2025 edition) = income before the charitable
        deduction − the charitable deduction: taxable income before the NOL
        deduction and the special deductions. Schedule M-1 ends here; the NOL
        (line 29a) and the DRD (line 29b) are taken below it.
     3. Dividends-received deduction (§ 243(a), (c)): 50% of dividends from a
        domestic corporation owned under 20%, 65% from one owned 20% or more
        (§ 243(c)), 100% of qualifying dividends from a member of the same
        affiliated group (§ 243(a)(3), (b)). The 50% and 65% deductions are
        limited (§ 246(b)(1), (3)): the 65% deduction to 65% of taxable income
        figured without the NOL deduction, the § 243(a)(1) deductions and any
        capital loss carryback (the 100% deduction is not excluded, so it
        reduces the base); then the 50% deduction to 50% of that base reduced
        by the dividends from 20%-owned corporations. The limit does not apply
        if the full DRD creates or increases a net operating loss for the year
        (§ 246(b)(2); the NOL is figured without NOL carryovers and with the
        DRD unlimited, § 172(d)(1), (5)).
     4. Capital loss carried back to this year from a later year (§ 1212(a)(1)):
        applied only against this year's capital gain net income and only so
        far as it does not create or increase an NOL (§ 1212(a)(1)(A)(ii)).
        It does not change the charitable or DRD limits (§§ 170(b)(2)(D)(iv),
        246(b)(1)).
     5. NOL deduction (§ 172(a)(2), tax years beginning after 2020): pre-2018
        losses in full, then post-2017 losses up to 80% of taxable income
        figured without the NOL deduction (and §§ 199A, 250), less the pre-2018
        losses used. The base is after the DRD and the charitable deduction.
        Losses arising after 2020 have no carryback (§ 172(b)(1)(A)); a loss
        from 2018 to 2020 carried into a year beginning after 2020 is subject
        to the 80% limit like any other post-2017 loss (SI-M5-03).
     6. Taxable income × 21% (§ 11(b)).
   Steps 2 and 5 depend on each other: the charitable base is after the NOL
   deduction, and the NOL base is after the charitable deduction. No statute
   or ruling sets an order, so when both limits bind the engine solves them
   together (each pass changes the result by at most a few percent of the
   last change, so it settles quickly). When either limit does not bind, the
   answer is the same as figuring them in any order.
     7. Carryovers out. The NOL used up is measured under § 172(b)(2), not by
        the deduction taken: taxable income figured with the NOL deduction for
        earlier losses only (the charitable limit refigured on that larger
        base), not below zero, and for post-2017 losses less 20% of the
        § 172(a)(2)(B)(ii) excess. When that leaves a larger NOL carryover,
        the charitable carryover is cut by the same amount (§ 170(d)(2)(B);
        Reg. § 1.170A-11(c)(2)). Pre-2018 and post-2017 losses are each
        treated as one loss year, oldest first.
   The § 246(b)(2) and § 1212(a)(1)(A)(ii) loss tests use line 28 as solved
   with the NOL carryforward in the charitable base. § 172(d)(1) would refigure
   the gift limit without it; this changes no realistic result, because a loss
   year has no NOL deduction to begin with.

   Not modelled: § 163(j) business interest, § 382, consolidated returns,
   NOL carrybacks (farming and insurance losses), the 5-year expiry of each
   charitable carryover (the carryover in is taken as unexpired and from
   years in which the 10% limit was exceeded), the § 170(d)(2)(B) reduction
   in a year that itself has a net operating loss, the separate absorption of
   each loss year, § 199A(g), § 250, § 245 and § 245A
   dividends, the § 246(c) holding period, § 1059, credits, CAMT, the
   accumulated earnings and personal holding company taxes, estimated tax.

   Bad input throws a RangeError whose `problems` array holds plain-language
   messages.
   ========================================================================== */
(function(root){
  'use strict';

  /* Figures by tax year (the year the corporation's tax year begins). All
     are statutory; none is inflation-adjusted. */
  var RULES = {
    2025: { rate: 0.21,          // § 11(b)
            charityCeiling: 0.10, // § 170(b)(2) before P.L. 119-21
            charityFloor: 0,      // no floor for tax years beginning before 2026
            drd: { small: 0.50, twenty: 0.65, affiliated: 1.00 },   // § 243(a)(1), (c), (a)(3)
            nolLimit: 0.80,       // § 172(a)(2)(B)(ii)
            cite: 'IRC §§ 11(b), 170(b)(2), 243, 246(b), 172(a)(2), as in effect for tax years beginning in 2025' },
    2026: { rate: 0.21,
            charityCeiling: 0.10, // § 170(b)(2)(A)(ii), as amended by P.L. 119-21, § 70426(a)
            charityFloor: 0.01,   // § 170(b)(2)(A)(i); tax years beginning after 12/31/2025, § 70426(d)
            drd: { small: 0.50, twenty: 0.65, affiliated: 1.00 },
            nolLimit: 0.80,
            cite: 'IRC §§ 11(b), 170(b)(2) and (d)(2) as amended by P.L. 119-21 § 70426, 243, 246(b), 172(a)(2)' }
  };

  var FIELDS = ['bookIncome', 'fedTax', 'addTemp', 'addPerm', 'subTemp', 'subPerm',
                'contributions', 'charityCarryIn', 'div50', 'div65', 'div100',
                'nolPre2018', 'nolPost2017', 'capLossCarryback', 'capGainNet'];
  var LABELS = {
    bookIncome: 'Net income per books', fedTax: 'Federal income tax expense',
    addTemp: 'Other add-backs that reverse later', addPerm: 'Other add-backs that never reverse',
    subTemp: 'Subtractions that reverse later', subPerm: 'Subtractions that never reverse',
    contributions: 'Charitable contributions this year', charityCarryIn: 'Charitable carryover from earlier years',
    div50: 'Dividends, under 20% owned', div65: 'Dividends, 20% to under 80% owned',
    div100: 'Dividends from an affiliated group member', nolPre2018: 'NOL carryover from before 2018',
    nolPost2017: 'NOL carryover from 2018 or later', capLossCarryback: 'Capital loss carried back to this year',
    capGainNet: 'Capital gain net income this year'
  };

  function num(v){ return v == null || v === '' ? 0 : +v; }
  function pos(v){ return v > 0 ? v : 0; }
  function min(a, b){ return a < b ? a : b; }
  function cents(v){ var r = Math.round(v * 100) / 100; return r === 0 ? 0 : r; }

  function validate(input){
    var errs = [];
    input = input || {};
    if (!RULES[input.taxYear]) errs.push('Choose a tax year: 2025 or 2026.');
    FIELDS.forEach(function(k){
      var v = num(input[k]);
      if (!isFinite(v)) errs.push(LABELS[k] + ' is not a number.');
      else if (v < 0 && k !== 'bookIncome') errs.push(LABELS[k] + ' cannot be negative.');
    });
    if (num(input.capLossCarryback) > 0 && num(input.capGainNet) <= 0)
      errs.push('A capital loss can be carried back only against capital gain net income. Enter this year\'s capital gain net income, or remove the carryback.');
    return errs;
  }

  /* One pass of steps 2 to 5 for a given NOL deduction guess. */
  function pass(p, R, nolGuess){
    /* Step 2: charitable deduction. */
    var base = p.G - nolGuess;
    var b = pos(base);
    var ceiling = R.charityCeiling * b, floor = R.charityFloor * b;
    var available = p.contributions + p.carryIn;
    var allowed = pos(min(available, ceiling) - floor);
    var exceeded = available > ceiling + 1e-9;
    var overCeiling = pos(available - ceiling);
    var underFloor = min(available, floor);
    var carryOut = exceeded ? overCeiling + underFloor : 0;
    var lost = exceeded ? 0 : underFloor;
    var line28 = p.G - allowed;

    /* Step 3: DRD. */
    var full = R.drd.small * p.div50 + R.drd.twenty * p.div65 + R.drd.affiliated * p.div100;
    var nolYear = line28 - full < 0;     // § 246(b)(2), with § 172(d)(1), (5)
    var drdBase = line28 - p.div100;     // § 246(b)(1): the 100% deduction is not excluded
    var lim65 = R.drd.twenty * pos(drdBase);
    var lim50 = R.drd.small * pos(drdBase - p.div65);
    var d65 = R.drd.twenty * p.div65, d50 = R.drd.small * p.div50;
    var a65 = nolYear ? d65 : min(d65, lim65);
    var a50 = nolYear ? d50 : min(d50, lim50);
    var a100 = R.drd.affiliated * p.div100;
    var drd = a65 + a50 + a100;

    /* Step 4: capital loss carryback. */
    var headroom = pos(line28 - full);
    var clApplied = min(p.capLossCarryback, min(p.capGainNet, headroom));

    /* Step 5: NOL deduction. */
    var tiBefore = line28 - drd - clApplied;
    var nolBase = pos(tiBefore);
    var preUsed = min(p.nolPre, nolBase);
    var lim80 = R.nolLimit * pos(nolBase - preUsed);
    var postUsed = min(p.nolPost, lim80);
    var nol = preUsed + postUsed;

    return {
      nol: nol,
      charity: { base: base, ceiling: ceiling, floor: floor, available: available, allowed: allowed,
                 exceeded: exceeded, overCeiling: overCeiling, underFloor: underFloor,
                 carryOut: carryOut, lost: lost },
      line28: line28,
      drd: { full: full, base: drdBase, nolException: nolYear, lim65: lim65, lim50: lim50,
             d65: d65, d50: d50, d100: a100, a65: a65, a50: a50, allowed: drd,
             limited: !nolYear && (a65 < d65 - 1e-9 || a50 < d50 - 1e-9) },
      capLoss: { carriedBack: p.capLossCarryback, applied: clApplied, unused: p.capLossCarryback - clApplied },
      tiBefore: tiBefore,
      nolDetail: { base: nolBase, preIn: p.nolPre, preUsed: preUsed, postIn: p.nolPost, lim80: lim80, postUsed: postUsed }
    };
  }

  function ladder(input){
    var errs = validate(input);
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }
    var R = RULES[input.taxYear];
    var v = {};
    FIELDS.forEach(function(k){ v[k] = num(input[k]); });

    var addBefore = v.fedTax + v.addTemp + v.addPerm + v.contributions;
    var subTotal = v.subTemp + v.subPerm;
    var p = { G: v.bookIncome + addBefore - subTotal,
              contributions: v.contributions, carryIn: v.charityCarryIn,
              div50: v.div50, div65: v.div65, div100: v.div100,
              nolPre: v.nolPre2018, nolPost: v.nolPost2017,
              capLossCarryback: v.capLossCarryback, capGainNet: v.capGainNet };

    /* Solve steps 2 and 5 together (see the header). */
    var nol = 0, r, i, passes = 0;
    for (i = 0; i < 200; i++) {
      r = pass(p, R, nol); passes++;
      if (Math.abs(r.nol - nol) < 1e-7) break;
      nol = r.nol;
    }
    r = pass(p, R, r.nol);

    /* Carryovers out (§ 172(b)(2)). The NOL used up is not the deduction
       taken: it is this year's taxable income figured with the NOL deduction
       for earlier losses only (so the charitable limit is refigured on a
       larger base), never below zero, and for post-2017 losses reduced by 20%
       of the § 172(a)(2)(B)(ii) excess. Pre-2018 losses are the oldest, so
       they are measured against income with no NOL deduction at all. Where
       that leaves more NOL than deduction-taken would, the charitable
       carryover is cut by the same amount (§ 170(d)(2)(B); Reg.
       § 1.170A-11(c)(2)). */
    var absorbedPre = min(p.nolPre, pos(pass(p, R, 0).tiBefore));
    var g = 0, m, j;
    for (j = 0; j < 200; j++) {             // pre-2018 deduction in the modified computation
      m = pass(p, R, g);
      if (Math.abs(m.nolDetail.preUsed - g) < 1e-7) break;
      g = m.nolDetail.preUsed;
    }
    m = pass(p, R, g);
    var excess = pos(r.nolDetail.base - r.nolDetail.preUsed);      // § 172(a)(2)(B)(ii)
    var absorbedPost = min(p.nolPost, pos(pos(m.tiBefore - m.nolDetail.preUsed) - (1 - R.nolLimit) * excess));
    var nolShift = pos(r.nolDetail.preUsed - absorbedPre) + pos(r.nolDetail.postUsed - absorbedPost);
    var charityCut = min(r.charity.carryOut, nolShift);

    var c = r.charity;
    var charityNet = v.contributions - c.allowed;   // + add back, − subtract (carryover used)
    var ti = pos(r.tiBefore - r.nol);
    var newNOL = pos(-r.tiBefore);
    var tax = R.rate * ti;
    var both = c.allowed < c.available - 1e-9 && r.nolDetail.postUsed > 0 && r.nolDetail.postUsed < r.nolDetail.postIn - 1e-9;

    return {
      taxYear: +input.taxYear,
      rules: R,
      m1: {
        bookIncome: cents(v.bookIncome),
        fedTax: cents(v.fedTax),
        addTemp: cents(v.addTemp),
        addPerm: cents(v.addPerm),
        charityAddBack: cents(pos(charityNet)),
        subTemp: cents(v.subTemp),
        subPerm: cents(v.subPerm),
        charitySubtract: cents(pos(-charityNet)),
        totalAdd: cents(v.fedTax + v.addTemp + v.addPerm + pos(charityNet)),
        totalSub: cents(subTotal + pos(-charityNet)),
        line28: cents(r.line28)
      },
      beforeCharity: cents(p.G),
      charity: {
        nolInBase: cents(p.G - c.base),
        base: cents(c.base), ceiling: cents(c.ceiling), floor: cents(c.floor),
        current: cents(v.contributions), carryIn: cents(v.charityCarryIn), available: cents(c.available),
        allowed: cents(c.allowed), exceeded: c.exceeded,
        overCeiling: cents(c.overCeiling), underFloor: cents(c.underFloor),
        carryOutBeforeCut: cents(c.carryOut), nolCut: cents(charityCut),
        carryOut: cents(c.carryOut - charityCut), lost: cents(c.lost)
      },
      line28: cents(r.line28),
      drd: {
        full: cents(r.drd.full), base: cents(r.drd.base), nolException: r.drd.nolException,
        limited: r.drd.limited,
        full50: cents(r.drd.d50), full65: cents(r.drd.d65),
        limit65: cents(r.drd.lim65), limit50: cents(r.drd.lim50),
        allowed50: cents(r.drd.a50), allowed65: cents(r.drd.a65), allowed100: cents(r.drd.d100),
        allowed: cents(r.drd.allowed)
      },
      capLoss: { carriedBack: cents(r.capLoss.carriedBack), applied: cents(r.capLoss.applied), unused: cents(r.capLoss.unused) },
      tiBeforeNOL: cents(r.tiBefore),
      nol: {
        base: cents(r.nolDetail.base),
        preIn: cents(r.nolDetail.preIn), preUsed: cents(r.nolDetail.preUsed),
        preAbsorbed: cents(absorbedPre), preOut: cents(r.nolDetail.preIn - absorbedPre),
        postIn: cents(r.nolDetail.postIn), limit80: cents(r.nolDetail.lim80), postUsed: cents(r.nolDetail.postUsed),
        postAbsorbed: cents(absorbedPost),
        postOut: cents(r.nolDetail.postIn - absorbedPost + newNOL),
        deduction: cents(r.nol),
        newNOL: cents(newNOL)
      },
      taxableIncome: cents(ti),
      tax: cents(tax),
      solvedTogether: both,
      passes: passes
    };
  }

  var api = { ladder: ladder, validate: validate, RULES: RULES, FIELDS: FIELDS, LABELS: LABELS };
  root.CorpLadder = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
