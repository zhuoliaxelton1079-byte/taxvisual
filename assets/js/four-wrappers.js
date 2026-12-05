/* ==========================================================================
   Four wrappers engine (chapter 7.1, "Same profit, four wrappers"). No
   dependencies, no build. Works in the browser (window.FourWrappers) and in
   Node (module.exports), so tests/verify-which-tax-entity.mjs runs this
   exact file.

     FourWrappers.compare(input)   one year's federal tax on the same business
                                   profit under four entity types
     FourWrappers.DATA             the year-dependent figures, by tax year

   Input: { year, profit, ordinaryRate, qdRate, niit, distributedPct, salary,
            qbiFull, payroll, filingStatus }. Rates and percentages are whole
   percents (37 means 37%). profit is the business's profit for the year
   before any pay to the owner and before the employer's payroll tax.

   The owner's rates are entered by the user and applied flat: ordinaryRate
   to every dollar of business income or wages that reaches the owner's
   return, qdRate (plus 3.8% if niit is true) to every dollar of dividends.
   This is a marginal-rate comparison, not a full return.

   C corporation, in this order:
     1. Entity tax = 21% of profit (§ 11(b)). The owner draws no salary.
     2. After-tax profit = profit − entity tax. distributedPct of it is paid
        out as a qualified dividend (§ 1(h)(11)); the rest is retained.
     3. Owner tax = dividend × qdRate, plus dividend × 3.8% when niit is true
        (§ 1411(a)(1), (c)(1)(A)(i)). The retained part bears no owner tax
        this year.
     No payroll or SE tax: dividends are not wages (§ 3121(a)) or
     self-employment income (§ 1402(a)(2)).

   S corporation (one shareholder-employee), in this order:
     1. Salary is wages (§ 3121(a)). With payroll on: employer Social
        Security 6.2% of wages up to the wage base (§§ 3111(a), 3121(a)(1)),
        employer Medicare 1.45% of all wages (§ 3111(b)), and the same again
        withheld from the employee (§ 3101(a), (b)(1)). The employer half is
        deductible by the corporation (§ 162(a)); the employee half is not
        deductible by the owner.
     2. Pass-through income = profit − salary − employer payroll tax
        (§§ 1363(b), 1366(a)). No entity-level income tax (§ 1363(a)).
     3. § 199A deduction, when qbiFull is true: 20% of the pass-through
        income. Wages paid to the owner are not qualified business income
        (§ 199A(c)(4)(A)). The W-2 wage and SSTB limits (§ 199A(b)(2),
        (d)) and the taxable-income cap (§ 199A(a)) are not computed: the
        checkbox stipulates the full deduction.
     4. Owner tax = (salary + pass-through income − § 199A deduction) ×
        ordinaryRate. Business income of an owner who materially
        participates is not net investment income (§ 1411(c)(1)(A)(ii),
        (c)(2)), so NIIT does not apply.
     5. Additional Medicare Tax, with payroll on: 0.9% of wages over the
        filing-status threshold (§ 3101(b)(2)), employee only, not
        deductible. The owner is taken to have no other wages.

   Partnership or multi-member LLC (one active general partner's or managing
   member's share) and sole proprietorship (a single-member LLC is taxed the
   same way unless it elects corporate treatment)
   are figured the same way, in this order:
     1. With payroll on: net earnings from self-employment (NESE) = 92.35%
        of profit (§ 1402(a)(12)). If NESE is under $400 there is no SE tax
        (§ 1402(b)(2)).
     2. SE tax = 12.4% of NESE up to the wage base (§§ 1401(a),
        1402(b)(1)) + 2.9% of all NESE (§ 1401(b)(1)), plus 0.9% of NESE over
        the filing-status threshold (§ 1401(b)(2)). The owner is taken to
        have no wages, so the whole base is available.
     3. Deduction for half of SE tax = half of the 12.4% and 2.9% parts, not
        the 0.9% part (§ 164(f)(1)), taken above the line (§ 62(a)(1)).
     4. Qualified business income = profit − the half-SE deduction (Reg.
        § 1.199A-3(b)(1)(vi)). § 199A deduction = 20% of it when qbiFull
        is true, with the same stipulation as the S corporation.
     5. Owner tax = (profit − half-SE deduction − § 199A deduction) ×
        ordinaryRate. NIIT does not apply, as for the S corporation.

   Every column: total = entity tax + owner tax + payroll or SE tax;
   effective combined rate = total ÷ profit (null when profit is 0).

   Not modelled: state tax; brackets (the user's flat rates stand in); the
   § 199A limits; the owner's other income, wages or spouse's earnings;
   NIIT thresholds (the checkbox stipulates the owner is over them); the
   later tax on retained C-corporation earnings (a later dividend, a sale
   or § 531/§ 541 penalty taxes); a C-corporation salary; guaranteed
   payments; fringe benefits; federal and state unemployment tax on the
   salary; losses; and the § 3121(a)(1)/§ 1402(b)
   coordination when the owner has wages elsewhere.
   ========================================================================== */
(function(root){
  'use strict';

  /* Year-dependent figures. The wage base is indexed each year
     (§ 230 of the Social Security Act); the 0.9% thresholds are fixed by
     statute and are not indexed.
       2025 wage base $176,100: IRS Publication 15 (2025), "Social security
         and Medicare tax for 2025".
       2026 wage base $184,500: IRS Topic No. 751, "For earnings in 2026,
         this base limit is $184,500."
       Additional Medicare Tax thresholds: § 1401(b)(2)(A) and § 3101(b)(2):
         $250,000 joint, $125,000 married filing separately, $200,000 other. */
  var DATA = {
    2025: { wageBase: 176100, source: 'IRS Publication 15 (2025)' },
    2026: { wageBase: 184500, source: 'IRS Topic No. 751 (2026)' }
  };
  /* Statutory rates (not indexed). */
  var RATES = {
    corp: 0.21,          // § 11(b)
    niit: 0.038,         // § 1411(a)(1)
    ssHalf: 0.062,       // §§ 3101(a), 3111(a)
    medHalf: 0.0145,     // §§ 3101(b)(1), 3111(b)
    seSS: 0.124,         // § 1401(a)
    seMed: 0.029,        // § 1401(b)(1)
    addlMed: 0.009,      // §§ 1401(b)(2), 3101(b)(2)
    seFactor: 0.9235,    // § 1402(a)(12): 1 − 7.65%
    seFloor: 400,        // § 1402(b)(2)
    qbi: 0.20            // § 199A(b)(2)(A)
  };
  var ADDL_THRESHOLD = { single: 200000, hoh: 200000, mfj: 250000, mfs: 125000 };
  var STATUS_LABEL = { single: 'single', hoh: 'head of household', mfj: 'married filing jointly', mfs: 'married filing separately' };

  function num(v){ return v == null || v === '' ? 0 : +v; }
  function pos(v){ return v > 0 ? v : 0; }
  function min(a, b){ return a < b ? a : b; }
  function r2(v){ return Math.round(v * 100) / 100; }

  function validate(inp){
    var errs = [];
    if (!DATA[inp.year]) errs.push('Choose a tax year: 2025 or 2026.');
    function amount(v, label){
      if (!isFinite(v)) errs.push('Enter ' + label + ' as a number.');
      else if (v < 0) errs.push('Enter ' + label + ' as zero or more. Losses are not modelled.');
      else if (v > 1e9) errs.push('Enter ' + label + ' of $1 billion or less.');
    }
    function pct(v, label){
      if (!isFinite(v) || v < 0 || v > 100) errs.push('Enter ' + label + ' as a percent from 0 to 100.');
    }
    amount(inp.profit, 'the business profit');
    amount(inp.salary, 'the S corporation salary');
    pct(inp.ordinaryRate, "the owner's ordinary rate");
    pct(inp.qdRate, "the owner's qualified-dividend rate");
    pct(inp.distributedPct, 'the share of C corporation profit distributed');
    if (inp.payroll && !ADDL_THRESHOLD[inp.filingStatus]) errs.push('Choose a filing status.');
    if (!errs.length) {
      var cost = inp.salary + (inp.payroll ? employerTax(inp.salary, DATA[inp.year].wageBase) : 0);
      if (cost > inp.profit + 1e-9)
        errs.push(inp.payroll
          ? 'The S corporation salary plus the employer\'s payroll tax on it is more than the profit. Lower the salary. A loss is not modelled.'
          : 'The S corporation salary is more than the profit. Lower the salary. A loss is not modelled.');
    }
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }
  }

  function employerTax(wages, base){
    return RATES.ssHalf * min(wages, base) + RATES.medHalf * wages;
  }

  function finish(o, profit){
    o.total = o.entityTax + o.ownerTax + o.payrollTax;
    o.rate = profit > 0 ? o.total / profit : null;
    ['entityTax', 'ownerTax', 'payrollTax', 'total'].forEach(function(k){ o[k] = r2(o[k]); });
    return o;
  }

  function cCorp(inp){
    var entityTax = RATES.corp * inp.profit;
    var afterTax = inp.profit - entityTax;
    var dividend = afterTax * inp.distributedPct / 100;
    var dividendTax = dividend * inp.qdRate / 100;
    var niitTax = inp.niit ? dividend * RATES.niit : 0;
    return finish({
      key: 'c', label: 'C corporation',
      afterTax: r2(afterTax), dividend: r2(dividend), retained: r2(afterTax - dividend),
      dividendTax: r2(dividendTax), niitTax: r2(niitTax),
      entityTax: entityTax, ownerTax: dividendTax + niitTax, payrollTax: 0
    }, inp.profit);
  }

  function sCorp(inp, d, threshold){
    var w = inp.salary;
    var empSS = 0, empMed = 0, eeSS = 0, eeMed = 0, addl = 0;
    if (inp.payroll) {
      empSS = eeSS = RATES.ssHalf * min(w, d.wageBase);
      empMed = eeMed = RATES.medHalf * w;
      addl = RATES.addlMed * pos(w - threshold);
    }
    var employer = empSS + empMed;
    var passThrough = inp.profit - w - employer;
    var qbiDed = inp.qbiFull ? RATES.qbi * pos(passThrough) : 0;
    var taxable = w + passThrough - qbiDed;
    var ownerTax = taxable * inp.ordinaryRate / 100;
    return finish({
      key: 's', label: 'S corporation',
      salary: w, employerPayroll: r2(employer), employeePayroll: r2(eeSS + eeMed), addlMedicare: r2(addl),
      passThrough: r2(passThrough), qbi: r2(pos(passThrough)), qbiDeduction: r2(qbiDed),
      halfSE: 0, taxable: r2(taxable),
      entityTax: 0, ownerTax: ownerTax, payrollTax: employer + eeSS + eeMed + addl
    }, inp.profit);
  }

  function selfEmployed(inp, d, threshold, key, label){
    var nese = 0, ss = 0, med = 0, addl = 0;
    if (inp.payroll) {
      nese = RATES.seFactor * inp.profit;
      if (nese >= RATES.seFloor) {
        ss = RATES.seSS * min(nese, d.wageBase);
        med = RATES.seMed * nese;
        addl = RATES.addlMed * pos(nese - threshold);
      }
    }
    var halfSE = (ss + med) / 2;
    var qbi = inp.profit - halfSE;
    var qbiDed = inp.qbiFull ? RATES.qbi * pos(qbi) : 0;
    var taxable = inp.profit - halfSE - qbiDed;
    var ownerTax = taxable * inp.ordinaryRate / 100;
    return finish({
      key: key, label: label,
      businessIncome: inp.profit, nese: r2(nese), seSS: r2(ss), seMedicare: r2(med), addlMedicare: r2(addl),
      seTax: r2(ss + med + addl), halfSE: r2(halfSE), qbi: r2(pos(qbi)), qbiDeduction: r2(qbiDed),
      taxable: r2(taxable),
      entityTax: 0, ownerTax: ownerTax, payrollTax: ss + med + addl
    }, inp.profit);
  }

  function compare(input){
    input = input || {};
    var inp = {
      year: +num(input.year || 2026),
      profit: num(input.profit),
      ordinaryRate: num(input.ordinaryRate),
      qdRate: num(input.qdRate),
      niit: !!input.niit,
      distributedPct: input.distributedPct == null || input.distributedPct === '' ? 100 : num(input.distributedPct),
      salary: num(input.salary),
      qbiFull: !!input.qbiFull,
      payroll: !!input.payroll,
      filingStatus: input.filingStatus || 'single'
    };
    validate(inp);
    var d = DATA[inp.year];
    var threshold = ADDL_THRESHOLD[inp.filingStatus] || 200000;
    var entities = [
      cCorp(inp),
      sCorp(inp, d, threshold),
      selfEmployed(inp, d, threshold, 'p', 'Partnership or multi-member LLC'),
      selfEmployed(inp, d, threshold, 'sp', 'Sole proprietorship')
    ];
    var warnings = [];
    if (inp.salary === 0 && inp.profit > 0)
      warnings.push('The S corporation pays its owner no salary. A shareholder who works in the business must be paid reasonable compensation for those services. If not, the IRS can treat distributions as wages and assess payroll tax, penalties and interest.');
    /* A warning, not an error: the 0% qualified-dividend rate (§ 1(h)(1)(B))
       ends at a taxable income far below the § 1411(b) NIIT thresholds. */
    if (inp.qdRate === 0 && inp.niit)
      warnings.push('The 0% rate and the 3.8% net investment income tax do not apply at the same income level; check the rates.');
    var least = Math.min.apply(null, entities.map(function(e){ return e.total; }));
    var lowest = entities.filter(function(e){ return e.total < least + 0.005; })
                         .map(function(e){ return e.key; });
    return {
      input: inp,
      year: inp.year,
      wageBase: d.wageBase,
      wageBaseSource: d.source,
      addlThreshold: threshold,
      filingStatusLabel: STATUS_LABEL[inp.filingStatus],
      combinedDividendRate: inp.qdRate / 100 + (inp.niit ? RATES.niit : 0),
      entities: entities,
      byKey: { c: entities[0], s: entities[1], p: entities[2], sp: entities[3] },
      lowest: lowest,          // keys of every column tied for the lowest total
      warnings: warnings
    };
  }

  var api = { compare: compare, DATA: DATA, RATES: RATES, ADDL_THRESHOLD: ADDL_THRESHOLD };
  root.FourWrappers = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
