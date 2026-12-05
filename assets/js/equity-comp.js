/* ==========================================================================
   Equity compensation engine (chapter 3.1). No dependencies, no build. Works
   in the browser (window.EquityComp) and in Node (module.exports), so the
   harness in tests/verify-equity-compensation-timing.mjs runs this exact file.

     EquityComp.restrictedStock(input)   restricted stock, with and without a
                                         § 83(b) election, side by side
     EquityComp.electionDeadline(date)   the last day to file the election
     EquityComp.dcHoliday(date)          the District of Columbia legal holiday
                                         on a date, or null (for § 7503)

   Restricted stock model. Both paths are always worked so they can be
   compared; the result says which one applies.

     1. Without the election (§ 83(a)). Nothing is taxed at transfer. At
        vesting, ordinary income = shares × (value at vesting − amount paid),
        never below zero. Basis = amount paid + income included (Reg.
        § 1.83-4(b)(1)). The holding period begins just after vesting
        (§ 83(f); Reg. § 1.83-4(a)).
     2. With the election (§ 83(b)(1)). Ordinary income at transfer = shares ×
        (value at transfer − amount paid), never below zero, figured without
        the restrictions that will lapse. Vesting adds no income. Basis =
        amount paid + income included; the holding period begins just after
        the transfer (Reg. § 1.83-4(a)).
     3. Sale. Gain or loss = proceeds − basis, capital (the shares are taken
        to be a capital asset, § 1221). Long-term if held more than one year
        (§ 1222(3)): the sale date is after the first anniversary of the day
        the holding period starts. A start on the last day of a month has its
        anniversary on the last day of that month a year later (Rev. Rul.
        66-7), so a 2023-02-28 start is long-term from 2024-03-01.
     4. Forfeiture before vesting.
        - With the election: the income taxed at transfer is not deductible
          (§ 83(b)(1), last sentence). The forfeiture is a sale or exchange
          with a loss equal to the amount paid over the amount received back
          (Reg. § 1.83-2(a)), capital, long-term if the forfeiture comes more
          than one year after the transfer.
        - Without the election: no income was ever taxed. The difference
          between the amount paid and the amount received back is an
          ordinary gain or loss (Reg. § 1.83-1(b)(2)). It is not a sale or
          exchange; for an employee the loss is likely a miscellaneous
          itemized deduction, which § 67(g) disallows (made permanent by
          P.L. 119-21), so it is reported but saves no tax.
     5. Election deadline (§ 83(b)(2); Reg. § 1.83-2(b)): not later than 30
        days after the transfer. It may be filed before the transfer. If day
        30 is a Saturday, Sunday or legal holiday, the next day that is none
        of these is timely (§ 7503). Legal holidays are the District of
        Columbia holidays (Reg. § 301.7503-1(b); D.C. Code § 28-2701), with a
        Saturday holiday observed on the Friday before and a Sunday holiday
        on the Monday after (inauguration day is not moved back). A mailed
        election counts as filed on the postmark date (§ 7502). A late
        election is void, so the no-election path applies.
     6. Tax at stipulated rates (no bracket table, nothing that changes by
        year): ordinary income and short-term gain at the ordinary rate,
        long-term gain at the long-term rate. A capital loss depends on the
        input otherGains:
        - 'none' (default): no other capital gains or losses this year, so
          up to $3,000 of the net capital loss offsets ordinary income and
          saves tax at the ordinary rate (§ 1211(b)(1); statutory, not
          indexed; $1,500 married filing separately is not modelled). The
          rest carries forward (§ 1212(b)) and is not valued here.
        - 'enough': other gains of the same kind absorb the loss, so it
          saves tax at the rate of its kind.
        Payroll taxes, NIIT and the time value of paying tax earlier are
        ignored.
     7. Break-even vest value (sale outcome): the value per share at vesting
        at which both paths cost the same total tax, assuming any capital
        loss offsets gains of the same kind (the 'enough' valuation, whatever
        the input says, so the answer is one number). When both sales are
        long-term this is the transfer value (or the amount paid, if higher).
        There is none when the rates are equal or when the no-election sale
        is short-term, because the vest value then does not change the
        no-election total.

   Not modelled: options, RSUs and ESPP shares (the flowchart covers them);
   § 83(i); vesting in tranches; dividends on unvested shares; a sale before
   vesting or to a related party; amounts received back above the amount
   paid; presidentially declared holidays and statewide holidays under
   § 7503; payroll taxes, NIIT, AMT and state taxes.

   Bad input throws a RangeError whose `problems` array holds plain-language
   messages.
   ========================================================================== */
(function(root){
  'use strict';

  var DAY = 86400000;

  /* Fixed amounts the model uses. Statutory, not indexed for inflation, so
     the same for 2025 and 2026. */
  var LAW = {
    capitalLossLimit: 3000          /* IRC § 1211(b)(1); $1,500 if married filing separately (not modelled) */
  };

  function num(v){ return v == null || v === '' ? 0 : +v; }
  function pos(v){ return v > 0 ? v : 0; }

  /* --- dates (all UTC, "YYYY-MM-DD") ------------------------------------ */
  function parseDate(s){
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    var t = Date.UTC(y, m - 1, d), dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return t;
  }
  function fmt(t){ return new Date(t).toISOString().slice(0, 10); }
  function ymd(y, m, d){ return Date.UTC(y, m - 1, d); }
  function dow(t){ return new Date(t).getUTCDay(); }           /* 0 Sunday … 6 Saturday */
  function nthWeekday(y, m, wd, n){                             /* n = -1 for the last */
    if (n > 0) {
      var first = ymd(y, m, 1);
      return first + (((wd - dow(first)) + 7) % 7 + (n - 1) * 7) * DAY;
    }
    var last = ymd(y, m + 1, 1) - DAY;
    return last - (((dow(last) - wd) + 7) % 7) * DAY;
  }
  /* The day the holding period has to pass: the first anniversary of the start. */
  function anniversary(t){
    var d = new Date(t), y = d.getUTCFullYear() + 1, m = d.getUTCMonth(), day = d.getUTCDate();
    var lastOfMonth = new Date(t + DAY).getUTCMonth() !== m;
    /* Rev. Rul. 66-7: a month-end start ends on the month-end a year later. */
    if (lastOfMonth) return Date.UTC(y, m + 1, 0);
    return Date.UTC(y, m, day);
  }

  /* D.C. Code § 28-2701 holidays for one year, as {time: name}. */
  function holidaysOf(y){
    var out = {};
    function fixed(m, d, name, from){
      if (from && y < from) return;
      var t = ymd(y, m, d), w = dow(t);
      if (w === 6) t -= DAY; else if (w === 0) t += DAY;
      out[t] = name;
    }
    fixed(1, 1, "New Year's Day");
    fixed(4, 16, 'District of Columbia Emancipation Day', 2005);
    fixed(6, 19, 'Juneteenth', 2021);
    fixed(7, 4, 'Independence Day');
    fixed(11, 11, 'Veterans Day');
    fixed(12, 25, 'Christmas Day');
    out[nthWeekday(y, 1, 1, 3)] = 'Martin Luther King, Jr. Day';
    out[nthWeekday(y, 2, 1, 3)] = "Washington's Birthday";
    out[nthWeekday(y, 5, 1, -1)] = 'Memorial Day';
    out[nthWeekday(y, 9, 1, 1)] = 'Labor Day';
    out[nthWeekday(y, 10, 1, 2)] = "Indigenous Peoples' Day";
    out[nthWeekday(y, 11, 4, 4)] = 'Thanksgiving Day';
    if (y % 4 === 1) {
      var inaug = ymd(y, 1, 20);
      if (dow(inaug) === 0) inaug += DAY;
      out[inaug] = out[inaug] || 'Inauguration Day';
    }
    /* New Year's Day on a Saturday is observed on December 31 of this year. */
    if (dow(ymd(y + 1, 1, 1)) === 6) out[ymd(y, 12, 31)] = "New Year's Day (observed)";
    return out;
  }

  function dcHoliday(s){
    var t = typeof s === 'number' ? s : parseDate(s);
    if (t == null) return null;
    return holidaysOf(new Date(t).getUTCFullYear())[t] || null;
  }

  function electionDeadline(s){
    var t = typeof s === 'number' ? s : parseDate(s);
    if (t == null) throw problem(['Enter the transfer (grant) date as a valid date.']);
    var day30 = t + 30 * DAY, d = day30, moved = [];
    for (;;) {
      var w = dow(d), h = dcHoliday(d);
      if (w === 6) moved.push(fmt(d) + ' is a Saturday');
      else if (w === 0) moved.push(fmt(d) + ' is a Sunday');
      else if (h) moved.push(fmt(d) + ' is ' + h);
      else break;
      d += DAY;
    }
    return { day30: fmt(day30), deadline: fmt(d), extended: d !== day30, reasons: moved };
  }

  function problem(list){ var e = new RangeError(list.join(' ')); e.problems = list; return e; }

  /* --- restricted stock -------------------------------------------------- */
  function restrictedStock(input){
    var x = input || {}, errs = [];
    var outcome = x.outcome === 'forfeit' ? 'forfeit' : 'sale';
    var n = num(x.shares), paid = num(x.paidPerShare), g = num(x.grantValue),
        v = num(x.vestValue), s = num(x.salePrice), refund = num(x.refund);
    var rO = num(x.ordinaryRate), rL = num(x.longTermRate);
    var otherGains = x.otherGains === 'enough' ? 'enough' : 'none';

    function amount(val, label){
      if (!isFinite(val) || val < 0) errs.push(label + ' must be zero or more.');
    }
    if (!isFinite(n) || n <= 0) errs.push('Enter the number of shares (more than zero).');
    amount(paid, 'The amount paid per share');
    amount(g, 'The value per share at grant');
    if (outcome === 'sale') { amount(v, 'The value per share at vesting'); amount(s, 'The sale price per share'); }
    else {
      amount(refund, 'The amount received back at forfeiture');
      if (isFinite(refund) && isFinite(n) && isFinite(paid) && refund > n * paid + 1e-9)
        errs.push('The amount received back at forfeiture cannot be more than the amount paid for the shares; this tool does not model a gain on forfeiture.');
    }
    [[rO, 'The ordinary rate'], [rL, 'The long-term capital gain rate']].forEach(function(p){
      if (!isFinite(p[0]) || p[0] < 0 || p[0] > 100) errs.push(p[1] + ' must be between 0% and 100%.');
    });
    if (isFinite(rO) && isFinite(rL) && rL > rO) errs.push('The long-term rate cannot be higher than the ordinary rate.');

    var tg = parseDate(x.grantDate), tv = null, ts = null, tf = null, te = null;
    if (tg == null) errs.push('Enter the grant (transfer) date as a valid date.');
    if (outcome === 'sale') {
      tv = parseDate(x.vestDate); ts = parseDate(x.saleDate);
      if (tv == null) errs.push('Enter the vesting date as a valid date.');
      if (ts == null) errs.push('Enter the sale date as a valid date.');
      if (tg != null && tv != null && tv <= tg) errs.push('The vesting date must be after the grant date.');
      if (tv != null && ts != null && ts < tv) errs.push('The sale date cannot be before the vesting date; a sale of unvested shares is not modelled.');
    } else {
      tf = parseDate(x.forfeitDate);
      if (tf == null) errs.push('Enter the forfeiture date as a valid date.');
      if (tg != null && tf != null && tf <= tg) errs.push('The forfeiture date must be after the grant date.');
    }
    if (x.electionDate) {
      te = parseDate(x.electionDate);
      if (te == null) errs.push('Enter the election filing date as a valid date, or leave it blank.');
    }
    [tg, tv, ts, tf, te].forEach(function(t){
      if (t != null) { var y = new Date(t).getUTCFullYear(); if (y < 1990 || y > 2100) errs.push('Use dates between 1990 and 2100.'); }
    });
    if (errs.length) throw problem(errs.filter(function(m, i){ return errs.indexOf(m) === i; }));

    rO /= 100; rL /= 100;
    var dl = electionDeadline(tg);
    var election = { day30: dl.day30, deadline: dl.deadline, extended: dl.extended, reasons: dl.reasons,
                     filed: te == null ? null : fmt(te), daysAfter: te == null ? null : Math.round((te - tg) / DAY),
                     timely: te == null ? null : te <= parseDate(dl.deadline) };

    function longAfter(start, end){ return end > anniversary(start); }

    function path(elected){
      var incomeGrant = elected ? n * pos(g - paid) : 0;
      var r = { elected: elected, atGrant: incomeGrant, atVest: 0, basis: 0, basisPerShare: 0,
                holdingStart: null, sale: null, forfeit: null };
      var ordinary = incomeGrant, st = 0, lt = 0;
      if (outcome === 'sale') {
        r.atVest = elected ? 0 : n * pos(v - paid);
        ordinary += r.atVest;
        r.basis = n * paid + incomeGrant + r.atVest;
        r.basisPerShare = r.basis / n;
        var start = elected ? tg : tv;
        r.holdingStart = fmt(start);
        var proceeds = n * s, gain = proceeds - r.basis, isLong = longAfter(start, ts);
        r.sale = { proceeds: proceeds, gain: gain, longTerm: isLong, longTermAfter: fmt(anniversary(start)) };
        if (isLong) lt = gain; else st = gain;
      } else {
        var back = n * paid - refund;   /* the excess of amount paid over amount received */
        r.basis = n * paid + incomeGrant;
        r.basisPerShare = r.basis / n;
        if (elected) {
          r.holdingStart = fmt(tg);
          var lng = longAfter(tg, tf);
          r.forfeit = { received: refund, loss: back, character: 'capital', longTerm: lng,
                        incomeNotDeductible: incomeGrant };
          if (lng) lt = -back; else st = -back;
        } else {
          /* Ordinary under Reg. § 1.83-1(b)(2), but likely a miscellaneous
             itemized deduction disallowed by § 67(g): reported, valued at 0. */
          r.forfeit = { received: refund, loss: back, character: 'ordinary', longTerm: null, incomeNotDeductible: 0,
                        disallowed: back };
        }
      }
      r.totals = { ordinary: ordinary, shortTerm: st, longTerm: lt, capital: st + lt };
      r.totals.tax = taxOf(r.totals, otherGains);
      return r;
    }

    /* Tax at the stipulated rates. A path has one capital item, so st and lt
       never carry opposite signs. */
    function taxOf(t, mode){
      var tax = { ordinary: rO * t.ordinary, shortTerm: rO * pos(t.shortTerm), longTerm: rL * pos(t.longTerm),
                  lossAllowed: 0, lossCarried: 0 };
      var loss = pos(-t.shortTerm) + pos(-t.longTerm);
      if (loss > 0) {
        var saved;
        if (mode === 'enough') {
          saved = rO * pos(-t.shortTerm) + rL * pos(-t.longTerm);
          tax.lossAllowed = loss;
        } else {
          tax.lossAllowed = Math.min(loss, LAW.capitalLossLimit);
          tax.lossCarried = loss - tax.lossAllowed;
          saved = rO * tax.lossAllowed;
        }
        if (t.shortTerm < 0) tax.shortTerm = -saved; else tax.longTerm = -saved;
      }
      tax.total = tax.ordinary + tax.shortTerm + tax.longTerm;
      return tax;
    }

    var none = path(false), elect = path(true);
    var res = {
      outcome: outcome,
      rates: { ordinary: rO, longTerm: rL },
      otherGains: otherGains,
      election: election,
      applies: election.timely === null ? null : (election.timely ? 'elect' : 'none'),
      paths: { none: none, elect: elect },
      difference: {
        tax: none.totals.tax.total - elect.totals.tax.total,
        ordinary: none.totals.ordinary - elect.totals.ordinary,
        capital: none.totals.capital - elect.totals.capital
      },
      breakEven: null
    };

    if (outcome === 'sale') {
      var rA = none.sale.longTerm ? rL : rO;
      if (Math.abs(rO - rA) < 1e-12) {
        res.breakEven = { vestValue: null, reason: rO === rL
          ? 'The two rates are equal, so the election changes only when the tax is paid, not how much.'
          : 'Without the election the sale is short-term, so all growth is taxed at the ordinary rate and the vest value does not change the total.' };
      } else {
        /* none total = n[rO(V − paid) + rA(S − V)] for V ≥ paid; set equal to the election total. */
        var electSame = taxOf(elect.totals, 'enough').total;
        var vStar = (electSame / n + rO * paid - rA * s) / (rO - rA);
        res.breakEven = { vestValue: vStar, reason: 'Assuming any capital loss offsets gains of the same kind, the election saves tax when the value at vesting is above this amount and costs tax when it is below.' };
      }
    }
    return res;
  }

  var api = { restrictedStock: restrictedStock, electionDeadline: electionDeadline, dcHoliday: dcHoliday, LAW: LAW };
  root.EquityComp = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
