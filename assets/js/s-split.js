/* ==========================================================================
   Mid-year sale split engine (chapter 6.1, IRC § 1377). No dependencies, no
   build. Works in the browser (window.SSplit) and in Node (module.exports),
   so the harness in tests/verify-s-election-eligibility-termination.mjs runs
   this exact file.

     SSplit.split(input)    one shareholder sells all or part of their stock
                            to one buyer on one day of the tax year

   The rule, in this order:
     1. The tax year. A calendar year: 365 days, or 366 in a leap year. The
        harness may pass `start` for a short first year (Reg. § 1.1377-1(c)
        Examples 1 and 2 begin on January 6); the page always uses January 1.
     2. The day count. The seller is treated as the shareholder for the day of
        the sale (Reg. § 1.1377-1(a)(2)(ii)), so the seller's days run from
        the first day of the year through the sale date, and the buyer's days
        are the rest of the year.
     3. Per-day default (§ 1377(a)(1); Reg. § 1.1377-1(a)(1)). Each item for
        the whole year is spread equally over every day, then divided pro
        rata among the shares outstanding that day. When the items were
        earned does not matter:
          seller = item × (owned% × seller days + kept% × buyer days) ÷ days
          buyer  = item × sold% × buyer days ÷ days
     4. Closing-of-the-books election (§ 1377(a)(2); Reg. § 1.1377-1(b)).
        Available only when the seller's entire interest ends (sold% equals
        owned%), and made only if the corporation and every affected
        shareholder consent: the seller and everyone the seller transferred
        shares to that year (Reg. § 1.1377-1(b)(1), (b)(2)). The year is then
        treated as two years, the first ending at the close of the sale date:
          seller = owned% × items through the sale date
          buyer  = sold% × items after the sale date
        A partial sale cannot use it; the engine reports it as not available.
     5. Shareholders who are not affected (the other owners, who keep their
        shares all year) stay on the per-day rule; their share is
        (100% − owned%) × the year's item under both methods. This is
        derived: Reg. § 1.1377-1(b)(3)(i) and (c) Example 2 say only that
        the split does not apply to a shareholder who is not affected, so
        the per-day rule of § 1377(a)(1) governs that shareholder's share.
     6. Rounding. Shares are rounded to whole dollars. The other shareholders'
        share is item − round(owned% × item); the seller's share is rounded
        and the buyer's share takes the rest, so the three add to the item.
        The regulations do not state a rounding rule; their Example 3 (a QSST
        to ESBT conversion, same per-day arithmetic) rounds to the dollar in
        the same way.

   Items: ordinary business income (loss), interest income, net capital gain
   (loss), and charitable contributions (a deduction, entered as a positive
   amount). Each is split by the same fraction; character passes through
   unchanged (§ 1366(b)).

   Not modelled: the Reg. § 1.1368-1(g)(2) qualifying-disposition election;
   fiscal years; a buyer who already owns shares; more than one sale in the
   year; a redemption (shares going back to the corporation, where every
   shareholder of the year must consent); a sale that ends the S election;
   basis, at-risk and passive limits on the shares allocated.
   Bad input throws a RangeError whose `problems` array holds plain-language
   messages.
   ========================================================================== */
(function(root){
  'use strict';

  var ITEMS = [
    { key: 'ordinary', label: 'Ordinary business income (loss)', signed: true },
    { key: 'interest', label: 'Interest income', signed: false },
    { key: 'capGain', label: 'Capital gain (loss)', signed: true },
    { key: 'charity', label: 'Charitable contributions', signed: false }
  ];
  var DAY = 86400000;

  function num(v){ return v == null || v === '' ? 0 : +v; }
  function round(v){
    var r = (v < 0 ? -1 : 1) * Math.round(Math.abs(v));
    return r === 0 ? 0 : r;
  }
  /* 'YYYY-MM-DD' → UTC milliseconds, or NaN if it is not a real date. */
  function utc(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s == null ? '' : s).trim());
    if (!m) return NaN;
    var y = +m[1], mo = +m[2], d = +m[3], t = Date.UTC(y, mo - 1, d);
    var back = new Date(t);
    return back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d ? t : NaN;
  }
  function isLeap(y){ return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

  function validate(input){
    var errs = [];
    input = input || {};
    var sale = utc(input.saleDate);
    if (isNaN(sale)) errs.push('Enter the sale date as a real date.');
    var year = isNaN(sale) ? NaN : new Date(sale).getUTCFullYear();
    if (input.start != null && input.start !== '') {
      var st = utc(input.start);
      if (isNaN(st)) errs.push('The first day of the tax year is not a real date.');
      else if (!isNaN(sale) && (new Date(st).getUTCFullYear() !== year || st > sale))
        errs.push('The tax year must begin on or before the sale date, in the same calendar year.');
    }
    var owned = num(input.ownedPct), sold = num(input.soldPct);
    if (!isFinite(owned) || owned <= 0 || owned > 100) errs.push('The seller\'s ownership must be more than 0% and no more than 100%.');
    if (!isFinite(sold) || sold <= 0) errs.push('The stock sold must be more than 0%.');
    else if (isFinite(owned) && sold > owned + 1e-9) errs.push('The seller cannot sell more stock than they own.');
    var items = input.items || {};
    ITEMS.forEach(function(it){
      var v = items[it.key] || {};
      ['before', 'after'].forEach(function(part){
        var a = num(v[part]);
        if (!isFinite(a)) errs.push(it.label + ': enter a number.');
        else if (!it.signed && a < 0) errs.push(it.label + ' cannot be negative.');
      });
    });
    /* The year always ends December 31, so a sale that day leaves the buyer
       no days and nothing can fall after the sale. */
    if (!isNaN(sale) && sale === Date.UTC(year, 11, 31) &&
        ITEMS.some(function(it){ var a = num((items[it.key] || {}).after); return isFinite(a) && a !== 0; }))
      errs.push('A December 31 sale leaves no days after the sale; enter all amounts in the first column.');
    return errs;
  }

  function split(input){
    var errs = validate(input);
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }

    var sale = utc(input.saleDate);
    var year = new Date(sale).getUTCFullYear();
    var start = input.start ? utc(input.start) : Date.UTC(year, 0, 1);
    var end = Date.UTC(year, 11, 31);
    var days = Math.round((end - start) / DAY) + 1;
    var sellerDays = Math.round((sale - start) / DAY) + 1;   // includes the day of sale
    var buyerDays = days - sellerDays;

    var owned = num(input.ownedPct) / 100, sold = num(input.soldPct) / 100;
    var kept = Math.abs(owned - sold) < 1e-9 ? 0 : owned - sold;
    var complete = kept === 0;
    var consent = !!input.consent;
    var reason = complete
      ? (consent ? '' : 'Closing the books needs the consent of the corporation, the seller and the buyer.')
      : 'Closing the books under § 1377(a)(2) needs the seller\'s entire interest to end. A sale of 20% or more may qualify for a separate election (Reg. § 1.1368-1(g)(2)) that this calculator does not model.';

    var items = ITEMS.map(function(it){
      var v = (input.items || {})[it.key] || {};
      var before = num(v.before), after = num(v.after), total = before + after;
      var block = round(owned * total);           // seller and buyer together
      var others = total - block;
      var pdSeller = round(total * (owned * sellerDays + kept * buyerDays) / days);
      var perDay = { seller: pdSeller, buyer: block - pdSeller, others: others };
      var closing = null;
      if (complete) {
        var cSeller = round(owned * before);
        closing = { seller: cSeller, buyer: block - cSeller, others: others };
      }
      return { key: it.key, label: it.label, before: before, after: after, total: total,
               perDay: perDay, closing: closing };
    });

    return {
      year: year, leap: isLeap(year), daysInYear: days,
      sellerDays: sellerDays, buyerDays: buyerDays,
      ownedPct: owned * 100, soldPct: sold * 100, keptPct: kept * 100, othersPct: 100 - owned * 100,
      complete: complete,
      closing: { available: complete, elected: complete && consent, reason: reason },
      applies: complete && consent ? 'closing' : 'perDay',
      items: items
    };
  }

  var api = { split: split, validate: validate, ITEMS: ITEMS };
  root.SSplit = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
