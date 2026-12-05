/* ==========================================================================
   Penalty calculator engine (chapter 1.3, "From Notice to Court: The Audit
   Path"). No dependencies, no build. Works in the browser (window.PenaltyCalc)
   and in Node (module.exports), so tests/verify-audit-path.mjs runs this
   exact file.

     PenaltyCalc.compute(input)   one individual income tax return

   Input (all amounts in dollars, never negative):
     correctTax        tax required to be shown on the return
     taxShown          tax the taxpayer showed on the return (<= correctTax)
     paidByDueDate     withholding, estimates and other payments and credits
                       in by the original due date
     monthsLateFiling  months, or parts of a month, the return was late
     over60Days        optional: was the return filed more than 60 days late?
                       Defaults to monthsLateFiling >= 3. Only a 2-month delay
                       can go either way: month 2 runs from about day 31
                       to day 61.
     monthsLatePaying  months, or parts of a month, the balance shown stayed
                       unpaid after the due date (paid in full after that)
     negligent         true if the taxpayer kept no adequate records or did
                       not substantiate items: negligence that disclosure
                       does not cure (Reg. § 1.6662-3(b)(1), (c)(1))
     claimed199A       true if the taxpayer claimed the § 199A deduction
     fraudPortion      part of the underpayment due to fraud
     support           'none' | 'disclosed' | 'authority': how the non-fraud
                       position is supported
     reasonableCause   reasonable cause and good faith for the understatement
                       (§ 6664(c)(1))
     reasonableCauseLate  reasonable cause, not willful neglect, for filing or
                       paying late (§ 6651(a)); decided separately
     filingYear        calendar year the return was required to be filed

   The rules, in the order they are applied:
     1. Underpayment = correct tax − tax shown (§ 6664(a), assuming no earlier
        assessments or rebates). Understatement is the same figure
        (§ 6662(d)(2)(A)). Fraud portion comes off first: the non-fraud
        portion is the rest.
     2. Substantial-understatement test, individuals (§ 6662(d)(1)(A)): the
        understatement must EXCEED the greater of 10% of the correct tax or
        $5,000. The understatement is first reduced by the part attributable
        to a position with substantial authority (§ 6662(d)(2)(B)(i)) or one
        adequately disclosed with a reasonable basis (§ 6662(d)(2)(B)(ii);
        Reg. § 1.6662-4(e), (f)). The calculator treats the whole non-fraud
        portion as coming from one position.
     3. Accuracy-related penalty (§ 6662(a), (b)(1)–(2)): 20% of the non-fraud
        portion if it is due to negligence or to a substantial
        understatement. The 10% becomes 5% for a taxpayer who claims the
        § 199A deduction (§ 6662(d)(1)(C)). Both grounds still mean one 20% (Reg. § 1.6662-2(c)).
        A position with a reasonable basis is not negligent (Reg.
        § 1.6662-3(b)(1)), so the only negligence modelled is a failure to keep
        records or substantiate items. Disclosure does not protect that (Reg.
        § 1.6662-3(c)(1)); a position with substantial authority cannot rest
        on it, so that pairing is rejected. No § 6662 penalty on the fraud portion
        (§ 6662(b), flush language).
     4. Civil fraud penalty (§ 6663(a)): 75% of the fraud portion.
     5. Failure to file (§ 6651(a)(1)): 5% of the net amount due for each month
        or part, to 25%. Net amount = correct tax − payments and credits by the
        due date (§ 6651(b)(1)).
     6. Failure to pay (§ 6651(a)(2)): 0.5% of the net amount shown for each
        month or part, to 25%. Net amount shown = tax shown − payments and
        credits by the due date (§ 6651(b)(2)).
     7. Offset (§ 6651(c)(1)): for each month both apply, the failure-to-file
        penalty is reduced by that month's failure-to-pay penalty. The
        failure-to-file penalty accrues only in its first five months (5 × 5%
        = 25%), so at most five months overlap; failure to pay keeps running.
     8. Minimum (§ 6651(a) flush language; (c)(1), second clause; (j)): if the
        return is filed more than 60 days late, the failure-to-file penalty
        after the offset is at least the lesser of the year's dollar minimum or
        100% of the net amount due. No unpaid tax, no minimum (SI-M1-08).
     9. Reasonable cause is decided separately for each penalty. For the
        understatement, § 6664(c)(1) removes the § 6662 penalty; fraud and
        good faith cannot both be true, so that pairing is rejected. For
        lateness, § 6651(a) removes both delinquency penalties and the
        minimum.

   Not modelled: interest; the § 6651(a)(3) penalty on a later deficiency;
   the 0.25% installment-agreement rate (§ 6651(h)) and the 1% rate after a
   levy notice (§ 6651(d)); fraudulent failure to file (§ 6651(f)); the 40%
   gross valuation misstatement and other § 6662(b) grounds; tax shelters
   and reportable transactions; corporations (§ 6662(d)(1)(B)); extensions of
   time to file; partial payments after the due date.
   ========================================================================== */
(function(root){
  'use strict';

  /* Year-dependent and statutory figures. The failure-to-file minimum is
     indexed by the calendar year the return is REQUIRED TO BE FILED, not the
     tax year (§ 6651(j)). */
  var DATA = {
    ftfMinimum: {
      2026: { amount: 525, cite: 'Rev. Proc. 2024-40 § 3.53' },
      2027: { amount: 535, cite: 'Rev. Proc. 2025-32 § 4.52' }
    },
    suFloorIndividual: 5000,   /* § 6662(d)(1)(A)(ii), not indexed */
    suPct: 0.10,               /* § 6662(d)(1)(A)(i) */
    suPct199A: 0.05,           /* § 6662(d)(1)(C) */
    accuracyRate: 0.20,        /* § 6662(a) */
    fraudRate: 0.75,           /* § 6663(a) */
    ftfMonthly: 0.05,          /* § 6651(a)(1) */
    ftpMonthly: 0.005,         /* § 6651(a)(2) */
    capMonthsFTF: 5,           /* 25% ÷ 5% */
    capMonthsFTP: 50           /* 25% ÷ 0.5% */
  };

  var MONEY = ['correctTax', 'taxShown', 'paidByDueDate', 'fraudPortion'];
  var LABELS = { correctTax: 'Correct tax', taxShown: 'Tax shown on the return',
                 paidByDueDate: 'Paid by the due date', fraudPortion: 'Fraud portion',
                 monthsLateFiling: 'Months late filing', monthsLatePaying: 'Months late paying' };
  var SUPPORT = ['none', 'disclosed', 'authority'];

  function num(v){ return v == null || v === '' ? 0 : +v; }
  function pos(v){ return v > 0 ? v : 0; }
  function min(a, b){ return a < b ? a : b; }
  function r2(v){ return Math.round(v * 100) / 100; }

  function normalize(input){
    var i = input || {};
    var o = {};
    MONEY.forEach(function(k){ o[k] = num(i[k]); });
    o.monthsLateFiling = num(i.monthsLateFiling);
    o.monthsLatePaying = num(i.monthsLatePaying);
    o.over60Days = i.over60Days == null ? o.monthsLateFiling >= 3 : !!i.over60Days;
    o.negligent = !!i.negligent;
    o.claimed199A = !!i.claimed199A;
    o.support = i.support == null || i.support === '' ? 'none' : String(i.support);
    o.reasonableCause = !!i.reasonableCause;
    o.reasonableCauseLate = !!i.reasonableCauseLate;
    o.filingYear = i.filingYear == null || i.filingYear === '' ? 2026 : +i.filingYear;
    return o;
  }

  function validate(o){
    var p = [];
    MONEY.forEach(function(k){
      if (!isFinite(o[k])) p.push(LABELS[k] + ' must be a number.');
      else if (o[k] < 0) p.push(LABELS[k] + ' cannot be negative.');
    });
    ['monthsLateFiling', 'monthsLatePaying'].forEach(function(k){
      var v = o[k];
      if (!isFinite(v) || v < 0 || Math.floor(v) !== v || v > 120)
        p.push(LABELS[k] + ' must be a whole number from 0 to 120. A part of a month counts as a full month.');
    });
    if (o.taxShown > o.correctTax)
      p.push('Tax shown is more than the correct tax. This calculator handles only returns that show too little tax.');
    if (o.fraudPortion > pos(o.correctTax - o.taxShown))
      p.push('The fraud portion cannot be more than the underpayment (correct tax minus tax shown).');
    if (o.reasonableCause && o.fraudPortion > 0)
      p.push('Reasonable cause for the understatement requires good faith, and fraud is the opposite. Clear one of them.');
    if (o.negligent && o.support === 'authority')
      p.push('A position with substantial authority is not negligent, and it cannot rest on records that were not kept. Choose one.');
    if (o.over60Days && o.monthsLateFiling <= 1)
      p.push('A return filed one month or less late cannot be more than 60 days late.');
    if (!o.over60Days && o.monthsLateFiling >= 3)
      p.push('A return three or more months late is more than 60 days late.');
    if (SUPPORT.indexOf(o.support) < 0)
      p.push('Support must be none, disclosed or authority.');
    if (!DATA.ftfMinimum[o.filingYear])
      p.push('The year the return is due must be one of: ' + Object.keys(DATA.ftfMinimum).join(', ') + '.');
    return p;
  }

  function compute(input){
    var o = normalize(input);
    var errs = validate(o);
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }
    var rc = o.reasonableCause, rcLate = o.reasonableCauseLate;

    /* 1. Underpayment and its parts */
    var underpayment = o.correctTax - o.taxShown;
    var nonFraud = underpayment - o.fraudPortion;

    /* 2. Substantial understatement */
    var pct = o.claimed199A ? DATA.suPct199A : DATA.suPct;
    var tenPct = pct * o.correctTax;
    var threshold = Math.max(tenPct, DATA.suFloorIndividual);
    var supportReduction = o.support === 'none' ? 0 : nonFraud;
    var reduced = underpayment - supportReduction;
    var substantial = reduced > threshold;
    var suPortion = substantial && o.support === 'none' ? nonFraud : 0;

    /* 3. Accuracy-related penalty */
    var negPortion = o.negligent ? nonFraud : 0;
    var accBase = Math.max(suPortion, negPortion);
    var grounds = [];
    if (negPortion > 0) grounds.push('negligence');
    if (suPortion > 0) grounds.push('substantial understatement');
    var accBefore = r2(DATA.accuracyRate * accBase);
    var accuracy = {
      base: accBase, grounds: grounds, rate: DATA.accuracyRate,
      beforeDefense: accBefore, shielded: rc && accBefore > 0,
      penalty: rc ? 0 : accBefore
    };

    /* 4. Fraud */
    var fraud = { base: o.fraudPortion, rate: DATA.fraudRate, penalty: r2(DATA.fraudRate * o.fraudPortion) };

    /* 5–6. Delinquency bases and gross amounts */
    var ftfBase = pos(o.correctTax - o.paidByDueDate);
    var ftpBase = pos(o.taxShown - o.paidByDueDate);
    var ftfMonths = min(o.monthsLateFiling, DATA.capMonthsFTF);
    var ftpMonths = min(o.monthsLatePaying, DATA.capMonthsFTP);
    var ftfGross = r2(ftfBase * DATA.ftfMonthly * ftfMonths);
    var ftpGross = r2(ftpBase * DATA.ftpMonthly * ftpMonths);

    /* 7. Offset for months both apply */
    var overlap = ftfBase > 0 ? min(ftfMonths, ftpMonths) : 0;
    var offset = r2(min(ftpBase * DATA.ftpMonthly * overlap, ftfGross));
    var afterOffset = r2(ftfGross - offset);

    /* 8. Minimum for a return more than 60 days late */
    var yr = DATA.ftfMinimum[o.filingYear];
    var minimum = o.over60Days && o.monthsLateFiling > 0 ? min(yr.amount, ftfBase) : 0;
    var minimumRaised = minimum > afterOffset;
    var ftfBefore = minimumRaised ? minimum : afterOffset;

    var ftf = {
      base: ftfBase, months: o.monthsLateFiling, monthsCounted: ftfMonths,
      gross: ftfGross, overlapMonths: overlap, offset: offset, afterOffset: afterOffset,
      over60Days: o.over60Days, minimum: minimum, minimumAmount: yr.amount, minimumCite: yr.cite,
      minimumRaised: minimumRaised, beforeDefense: ftfBefore,
      shielded: rcLate && ftfBefore > 0, penalty: rcLate ? 0 : ftfBefore
    };
    var ftp = {
      base: ftpBase, months: o.monthsLatePaying, monthsCounted: ftpMonths,
      beforeDefense: ftpGross, shielded: rcLate && ftpGross > 0, penalty: rcLate ? 0 : ftpGross
    };

    var total = r2(accuracy.penalty + fraud.penalty + ftf.penalty + ftp.penalty);
    var totalBefore = r2(accuracy.beforeDefense + fraud.penalty + ftf.beforeDefense + ftp.beforeDefense);

    return {
      input: o,
      underpayment: underpayment, fraudPortion: o.fraudPortion, nonFraud: nonFraud,
      su: { pct: pct, tenPct: tenPct, floor: DATA.suFloorIndividual, threshold: threshold,
            floorGoverns: DATA.suFloorIndividual >= tenPct,
            supportReduction: supportReduction, reducedUnderstatement: reduced,
            substantial: substantial, excess: reduced - threshold },
      accuracy: accuracy, fraud: fraud, ftf: ftf, ftp: ftp,
      combinedDelinquency: r2(ftf.penalty + ftp.penalty),
      total: total, totalBeforeDefense: totalBefore, saved: r2(totalBefore - total)
    };
  }

  var api = { compute: compute, validate: function(i){ return validate(normalize(i)); },
              DATA: DATA, LABELS: LABELS };
  root.PenaltyCalc = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
