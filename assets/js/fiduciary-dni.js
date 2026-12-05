/* ==========================================================================
   Fiduciary income and DNI engine (chapter 7.2). No dependencies, no build.
   Works in the browser (window.FiduciaryDNI) and in Node (module.exports),
   so tests/verify-fiduciary-income-dni.mjs runs this exact file.

     FiduciaryDNI.compute(input)   one year of a non-grantor trust or estate
                                   with one beneficiary (or all beneficiaries
                                   taken together)
     FiduciaryDNI.compare(input)   the same facts with nothing distributed and
                                   with all of DNI distributed
     FiduciaryDNI.RATES            the year-dependent figures, by tax year

   Input: { year: 2025|2026, entity: 'simple'|'complex'|'estate',
            interest, dividends (qualified), taxExempt, capGain,
            gainToCorpus (true: the gain is allocated to corpus and not
            distributed; false: allocated to income and distributable),
            fees (fiduciary fees), otherDeductions, distributions,
            beneOrdinaryRate, benePrefRate }   amounts in dollars, >= 0.

   The rule, in this order:
     1. Accounting income (FAI) = interest + qualified dividends + tax-exempt
        interest + the gain if it is allocated to income, less the fees and
        other deductions. Every deduction is taken to be charged to income.
        A gain allocated to corpus stays out of FAI.
     2. § 265(a)(1); Reg. § 1.652(b)-3(b): the part of the deductions
        allocable to tax-exempt interest is disallowed. The deductions here
        are indirect, and the calculator allocates them pro rata: deductions
        × tax-exempt interest ÷ (interest + dividends + tax-exempt interest +
        gain allocated to income). The regulations require only a reasonable
        proportion; this is one acceptable method. The rest of the deductions
        is spread over the taxable classes in the same proportion (the
        regulations would let the fiduciary choose the class).
     3. DNI (§ 643(a)) = taxable income before the distribution deduction
        (§ 643(a)(1)) and the exemption (§ 643(a)(2)), plus tax-exempt
        interest net of its disallowed deductions (§ 643(a)(5)), less a gain
        allocated to corpus and not distributed (§ 643(a)(3)). Each class of
        DNI is that class less its share of the deductions.
     4. Distributions. A simple trust is deemed to distribute all of its FAI,
        whether paid or not (§§ 651(a), 652(a)); the distributions input is
        ignored. A complex trust or an estate deducts what it pays or credits
        (§ 661(a)). Here FAI always equals DNI, because every deduction is
        charged to income.
     5. The beneficiary includes the lesser of the distribution or DNI
        (§§ 652(a), 662(a)), with the same character as DNI: each class in
        proportion to its share of DNI (§§ 652(b), 662(b)). Anything paid
        over DNI is corpus and is not taxed to the beneficiary.
     6. Distribution deduction = the lesser of the distribution or DNI, less
        the tax-exempt part of it (§§ 651(b), 661(c)).
     7. Exemption (§ 642(b)): $600 for an estate, $300 for a trust required
        to distribute all income currently (the simple trust), $100 for any
        other trust. Taxable income = gross income − allowed deductions −
        distribution deduction − exemption, never below zero.
     8. Tax on the trust: the § 1(e) schedule as indexed (§ 1(j)(2)(E) table),
        with the § 1(h) rates on the trust's own qualified dividends and net
        capital gain, capped at taxable income, taxed at 0%, 15% or 20% using
        the estates-and-trusts breakpoints; the rest at the schedule. The tax
        is the smaller of that and the schedule on all of taxable income (the
        Form 1041 worksheet). The trust's qualified dividends are its Form 1041
        line 2b(2) share: gross qualified dividends × (1 − the share of DNI
        distributed), not reduced for expenses. The beneficiary's K-1 box 2b
        figure is net of the expenses allocated to dividends, so it can differ
        from line 2b(1). The trust's gain is the gain kept in corpus plus its
        share of any gain allocated to income, split the same way.
        The result flags, without computing, when the 3.8% net investment
        income tax would apply: AGI (§ 67(e): administration costs, the
        distribution deduction and the exemption all come off) over the start
        of the top bracket (§ 1411(a)(2)).
     9. The beneficiary's tax is an estimate only: the K-1 interest at the
        beneficiary's ordinary rate and the K-1 dividends and gain at the
        beneficiary's preferential rate, both entered as flat rates.

   Not modelled: grantor trusts, the qualified disability trust exemption
   (§ 642(b)(2)(C)), the net investment income tax (§ 1411; flagged only), AMT, the
   charitable deduction (§ 642(c)), the tier system and the separate share
   rule for more than one beneficiary (§ 662(a)), the 65-day election
   (§ 663(b)), capital gains distributed or set aside under Reg. § 1.643(a)-3(b),
   capital losses, directly allocable expenses, deductions charged to corpus,
   deductions larger than accounting income, depreciation, § 199A,
   the throwback rules, and the final-year excess deduction (§ 642(h)).
   ========================================================================== */
(function(root){
  'use strict';

  /* Year-dependent figures. § 1(j)(2)(E) table for estates and trusts and
     the § 1(h) estates-and-trusts breakpoints, as adjusted for inflation:
     2025 from Rev. Proc. 2024-40, §§ 2.01 (Table 5) and 2.03 (not changed
     by section 3 of Rev. Proc. 2025-32);
     2026 from Rev. Proc. 2025-32, §§ 4.01 (Table 5) and 4.03. OBBBA § 70101
     made the four trust rates (10, 24, 35, 37%) permanent.
     brackets: [top of bracket, rate]; the last top is Infinity.          */
  var RATES = {
    2025: { cite: 'Rev. Proc. 2024-40',
            brackets: [[3150, 0.10], [11450, 0.24], [15650, 0.35], [Infinity, 0.37]],
            zeroMax: 3250, fifteenMax: 15900 },
    2026: { cite: 'Rev. Proc. 2025-32',
            brackets: [[3300, 0.10], [11700, 0.24], [16000, 0.35], [Infinity, 0.37]],
            zeroMax: 3300, fifteenMax: 16250 }
  };
  /* § 642(b): fixed in the statute, not indexed. */
  var EXEMPTION = { estate: 600, simple: 300, complex: 100 };
  var ENTITY_NAMES = { simple: 'simple trust', complex: 'complex trust', estate: 'estate' };
  var ORD_RATES = [0, 0.10, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];
  var PREF_RATES = [0, 0.15, 0.20];

  var FIELDS = ['interest', 'dividends', 'taxExempt', 'capGain', 'fees', 'otherDeductions', 'distributions'];
  var LABELS = {
    interest: 'taxable interest', dividends: 'qualified dividends', taxExempt: 'tax-exempt interest',
    capGain: 'capital gain', fees: 'fiduciary fees', otherDeductions: 'other deductions',
    distributions: 'distributions'
  };

  function num(v){ return v == null || v === '' ? 0 : +v; }
  function pos(v){ return v > 0 ? v : 0; }
  function min(a, b){ return a < b ? a : b; }
  function cents(v){ return Math.round(v * 100) / 100; }

  function validate(input){
    var errs = [];
    input = input || {};
    if (!RATES[input.year]) errs.push('Choose a tax year of 2025 or 2026.');
    if (!EXEMPTION.hasOwnProperty(input.entity)) errs.push('Choose a simple trust, a complex trust or an estate.');
    FIELDS.forEach(function(k){
      var v = num(input[k]);
      if (!isFinite(v)) errs.push('Enter ' + LABELS[k] + ' as a number.');
      else if (v < 0) errs.push('Enter ' + LABELS[k] + ' as zero or more. Capital losses are not modelled.');
    });
    if (!errs.length) {
      var gainIn = input.gainToCorpus ? 0 : num(input.capGain);
      var base = num(input.interest) + num(input.dividends) + num(input.taxExempt) + gainIn;
      var ded = num(input.fees) + num(input.otherDeductions);
      if (ded > base) errs.push('The deductions are more than the accounting income. This calculator charges every deduction to income, so keep them at or below interest, dividends, tax-exempt interest and any gain allocated to income.');
    }
    if (input.beneOrdinaryRate != null && ORD_RATES.indexOf(+input.beneOrdinaryRate) < 0)
      errs.push('Choose the beneficiary\'s ordinary rate from the list.');
    if (input.benePrefRate != null && PREF_RATES.indexOf(+input.benePrefRate) < 0)
      errs.push('Choose the beneficiary\'s rate on dividends and gains from the list.');
    return errs;
  }

  /* The § 1(e) schedule as indexed. */
  function scheduleTax(ti, year){
    var tax = 0, bottom = 0;
    RATES[year].brackets.forEach(function(b){
      if (ti > bottom) tax += (min(ti, b[0]) - bottom) * b[1];
      bottom = b[0];
    });
    return tax;
  }

  /* § 1(h) with the estates-and-trusts breakpoints. pref = the trust's own
     qualified dividends and net capital gain. */
  function trustTax(ti, pref, year){
    var R = RATES[year];
    var p = min(pos(pref), ti), ordinary = ti - p;
    var zero = min(p, pos(min(ti, R.zeroMax) - ordinary));
    var fifteen = min(p - zero, pos(min(ti, R.fifteenMax) - ordinary - zero));
    var twenty = p - zero - fifteen;
    var withRates = scheduleTax(ordinary, year) + 0.15 * fifteen + 0.20 * twenty;
    var regular = scheduleTax(ti, year);
    var useRates = withRates < regular;
    return {
      ordinary: ordinary, pref: p, atZero: zero, atFifteen: fifteen, atTwenty: twenty,
      ordinaryTax: scheduleTax(ordinary, year), prefTax: 0.15 * fifteen + 0.20 * twenty,
      regular: cents(regular), tax: cents(useRates ? withRates : regular), usedPrefRates: useRates && p > 0
    };
  }

  function compute(input){
    var errs = validate(input);
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }
    var year = +input.year, entity = input.entity;
    var interest = num(input.interest), dividends = num(input.dividends), te = num(input.taxExempt);
    var gain = num(input.capGain), toCorpus = !!input.gainToCorpus;
    var gainIn = toCorpus ? 0 : gain, gainCorpus = toCorpus ? gain : 0;
    var fees = num(input.fees), other = num(input.otherDeductions), ded = fees + other;

    /* Steps 1-2: accounting income and the § 265 split. */
    var base = interest + dividends + te + gainIn;
    var share = function(x){ return base > 0 ? ded * x / base : 0; };
    var disallowed = share(te), allowed = ded - disallowed;
    var fai = base - ded;
    var gross = interest + dividends + gain;

    /* Step 3: DNI by class. */
    var cls = {
      interest: interest - share(interest),
      dividends: dividends - share(dividends),
      capGain: gainIn - share(gainIn),
      taxExempt: te - disallowed
    };
    var dni = cls.interest + cls.dividends + cls.capGain + cls.taxExempt;
    var taxableDNI = dni - cls.taxExempt;

    /* Steps 4-6: distribution, inclusion, deduction. */
    var simple = entity === 'simple';
    var paid = simple ? fai : num(input.distributions);
    var carried = min(paid, dni);
    var frac = dni > 0 ? carried / dni : 0;
    var k1 = {
      interest: cls.interest * frac, dividends: cls.dividends * frac,
      capGain: cls.capGain * frac, taxExempt: cls.taxExempt * frac
    };
    k1.taxable = k1.interest + k1.dividends + k1.capGain;
    k1.total = k1.taxable + k1.taxExempt;
    var overDNI = pos(paid - dni);
    var distDeduction = k1.taxable;

    /* Step 7: exemption and taxable income. */
    var exemption = EXEMPTION[entity];
    var beforeExemption = gross - allowed - distDeduction;
    var ti = pos(beforeExemption - exemption);
    var exemptionUsed = min(exemption, pos(beforeExemption));

    /* Step 8: tax, with the trust's own preferential income. */
    var keptDividends = dividends * (1 - frac);
    var keptGain = gainCorpus + gainIn * (1 - frac);
    var t = trustTax(ti, keptDividends + keptGain, year);

    /* § 1411(a)(2) flag only: AGI under § 67(e) (administration costs, the
       distribution deduction and the exemption all come off) over the start
       of the top bracket. The tax itself is not computed. */
    var agi = beforeExemption - exemption;
    var niitStart = RATES[year].brackets[RATES[year].brackets.length - 2][0];

    /* Step 9: beneficiary estimate. */
    var oRate = input.beneOrdinaryRate == null ? null : +input.beneOrdinaryRate;
    var pRate = input.benePrefRate == null ? null : +input.benePrefRate;
    var beneTax = oRate == null ? null
      : cents(k1.interest * oRate + (k1.dividends + k1.capGain) * (pRate == null ? 0 : pRate));

    return {
      year: year, entity: entity, entityName: ENTITY_NAMES[entity], cite: RATES[year].cite,
      rates: RATES[year],
      income: { interest: interest, dividends: dividends, taxExempt: te, capGain: gain,
                gainToCorpus: gainCorpus, gainToIncome: gainIn, gross: gross },
      deductions: { fees: fees, other: other, total: ded, disallowed: disallowed, allowed: allowed,
                    teFraction: base > 0 ? te / base : 0 },
      fai: fai,
      dni: { total: dni, taxable: taxableDNI, byClass: cls, grossLessAllowed: gross - allowed },
      distribution: { paid: paid, deemed: simple, carried: carried, overDNI: overDNI },
      k1: k1,
      distDeduction: distDeduction,
      exemption: exemption, exemptionUsed: exemptionUsed,
      beforeExemption: beforeExemption,
      taxableIncome: ti,
      kept: { dni: dni - carried, dividends: keptDividends, capGain: keptGain,
              byClass: { interest: cls.interest - k1.interest, dividends: cls.dividends - k1.dividends,
                         capGain: cls.capGain - k1.capGain, taxExempt: cls.taxExempt - k1.taxExempt } },
      tax: t,
      trustTax: t.tax,
      agi: agi, niitStart: niitStart, niitApplies: agi > niitStart,
      beneTax: beneTax,
      totalTax: beneTax == null ? null : cents(t.tax + beneTax)
    };
  }

  /* The prediction: keep everything, or pay out all of DNI. A simple trust
     cannot keep its income, so both cases are the same for it. */
  function compare(input){
    var keep = {}, pay = {};
    for (var k in input) { keep[k] = input[k]; pay[k] = input[k]; }
    keep.distributions = 0;
    var probe = compute(keep);
    pay.distributions = probe.dni.total;
    return { accumulate: probe, distribute: compute(pay) };
  }

  var api = { compute: compute, compare: compare, validate: validate, scheduleTax: scheduleTax,
              trustTax: trustTax, RATES: RATES, EXEMPTION: EXEMPTION, FIELDS: FIELDS, LABELS: LABELS,
              ORD_RATES: ORD_RATES, PREF_RATES: PREF_RATES };
  root.FiduciaryDNI = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
