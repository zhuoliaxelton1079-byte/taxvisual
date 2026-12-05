/* ==========================================================================
   Section 351 exchange engine (chapter 5.1). No dependencies, no build.
   Works in the browser (window.Section351) and in Node (module.exports), so
   the harness in tests/verify-section-351-exchange.mjs runs this exact file.

     Section351.exchange(input)   one formation, up to four people

   Input: { people: [ { name?, cash, propBasis, propFMV, services,
                        stockVoting, stockNonvoting, bootCash, bootOther,
                        liabilities, taxAvoidance, smallValue, elect362 } ] }
     cash            money the person puts in (property, basis = face)
     propBasis/FMV   the other property put in, taken as one item
     services        value of the stock received for services (part of the
                     stock received, not in addition to it)
     stockVoting     value of voting stock received (one voting class)
     stockNonvoting  value of nonvoting stock received (one other class)
     bootCash        money received from the corporation
     bootOther       fair market value of other property received
     liabilities     the person's liabilities the corporation assumes
     taxAvoidance    § 357(b): the assumption had a tax-avoidance purpose
                     or no bona fide business purpose
     smallValue      Reg. § 1.351-1(a)(1)(ii): the property is of relatively
                     small value next to the stock received for services and
                     was put in mainly to qualify the others
     elect362        the § 362(e)(2)(C) election for built-in loss property

   The rule, in this order:
     1. Who is in the control group. A person who transfers property (cash
        or other property) is a transferor, and all of that person's stock
        counts, including stock received for services. A person who gives
        only services is not (§ 351(d)(1)); neither is a person whose property
        is of relatively small value and was given mainly to qualify the
        others (Reg. § 1.351-1(a)(1)(ii)). Their stock is still outstanding.
     2. Control immediately after (§ 368(c)): the group must hold at least
        80% of the voting stock and at least 80% of the nonvoting class.
        Every share is taken to be issued in this exchange, and each class
        has one value per share, so value stands for shares and votes.
     3. If control fails, or for a person outside the group, the property
        exchange is taxable (§ 1001): realized gain or loss is recognized in
        full, the stock and any boot property take their value as basis
        (§ 1012), and the corporation takes the property at its value. A
        loss is disallowed, not recognized, when the person owns more than
        50% of the stock by value (§ 267(a)(1), (b)(2); direct ownership
        only, no attribution, and the § 267(d) relief on a later sale is not
        modelled). A token transferor left out of the group (step 1) is
        treated this way even when control passes.
     4. Otherwise, for each transferor:
        a. Amount realized = stock received for property + money + value of
           other boot property + liabilities assumed (§ 1001(b)). Realized
           gain or loss = amount realized − basis of everything transferred,
           cash included.
        b. Boot = money + other property. Liabilities assumed are not boot
           (§ 357(a)) unless § 357(b) applies, in which case all of that
           person's assumed liabilities are treated as money received.
        c. § 357(c): liabilities over the total basis of the property
           transferred (cash included) are gain. It does not apply where
           § 357(b) does (§ 357(c)(2)(A)).
        d. § 351(b): gain recognized = the lesser of the realized gain still
           left after step c and the boot. No loss is recognized (§ 351(b)(2)).
        e. Deferred gain or loss = what was realized but not recognized.
        f. Stock basis (§ 358(a)(1), (d)(1)): basis of property transferred
           + gain recognized − money and value of other boot − liabilities
           assumed. Check (the chapter's Method 2): value of stock received
           for property − deferred gain + deferred loss gives the same figure.
           Boot property takes its value as basis (§ 358(a)(2)).
        g. The corporation's basis in the non-cash property (§ 362(a)): the
           transferor's basis + gain recognized, but gain from the assumption
           of a liability (§ 357(b) or (c)) does not lift the basis above the
           property's value (§ 362(d)(1)). Under § 357(b) the part of the
           § 351(b) gain beyond the money and other boot is the liability part.
        h. § 362(e)(2): if the corporation's basis in everything the person
           transferred would exceed its total value, the corporation's basis
           is cut to value. With the § 362(e)(2)(C) election the corporation
           keeps its basis and the person's stock basis is cut by the same
           amount instead. One property per person, so no allocation.
     5. Services (any person): the value of stock received for services is
        ordinary income (§ 83(a); § 351(d)(1)) and is that stock's basis.

   Not modelled: character of the gain (capital, § 1231, § 1245 recapture,
   § 1239), allocating boot among several assets, investment companies
   (§ 351(e)), nonqualified preferred stock (§ 351(g)), securities, stock
   already outstanding, liabilities excluded by § 357(c)(3), § 267 attribution and
   § 267(d), § 362(e)(1) imported losses, the
   corporation's deduction for stock issued for services, and holding periods.
   No dollar figure here changes by year.
   ========================================================================== */
(function(root){
  'use strict';

  var FIELDS = ['cash', 'propBasis', 'propFMV', 'services', 'stockVoting', 'stockNonvoting',
                'bootCash', 'bootOther', 'liabilities'];
  var LABELS = {
    cash: 'cash put in', propBasis: 'basis of property put in', propFMV: 'value of property put in',
    services: 'stock received for services', stockVoting: 'voting stock received',
    stockNonvoting: 'nonvoting stock received', bootCash: 'cash received',
    bootOther: 'other property received', liabilities: 'liabilities assumed'
  };
  var CONTROL = 0.8;            // § 368(c), statutory
  var MAX_PEOPLE = 4;

  function num(v){ return v === '' || v == null ? 0 : +v; }
  function pos(v){ return v > 0 ? v : 0; }
  function nameOf(p, i){ return p && p.name ? String(p.name) : 'Person ' + String.fromCharCode(65 + i); }

  function validate(input){
    var errs = [];
    var ps = input && input.people;
    if (!Array.isArray(ps) || ps.length < 1) return ['Enter at least one person.'];
    if (ps.length > MAX_PEOPLE) return ['Enter at most ' + MAX_PEOPLE + ' people.'];
    var anyProperty = false, totalStock = 0;
    ps.forEach(function(p, i){
      var who = nameOf(p, i), bad = false;
      FIELDS.forEach(function(k){
        var v = num(p[k]);
        if (!isFinite(v) || v < 0) { bad = true; errs.push(who + ': ' + LABELS[k] + ' must be zero or more.'); }
      });
      if (bad) return;
      var stock = num(p.stockVoting) + num(p.stockNonvoting);
      var property = num(p.cash) + num(p.propFMV) > 0 || num(p.propBasis) > 0;
      totalStock += stock;
      if (property) anyProperty = true;
      if (num(p.propBasis) > 0 && !(num(p.propFMV) > 0))
        errs.push(who + ': enter the value of the property as well as its basis.');
      if (num(p.services) > stock)
        errs.push(who + ': stock received for services cannot be more than the stock received.');
      if (property && !(stock - num(p.services) > 0))
        errs.push(who + ': a person who puts in property must receive some stock for it.');
      if (!property && num(p.bootCash) + num(p.bootOther) > 0)
        errs.push(who + ': cash or property paid for services alone is pay, not boot; it is not modelled.');
      if (num(p.liabilities) > 0 && !(num(p.propFMV) > 0))
        errs.push(who + ': liabilities can be assumed only with property other than cash.');
      if (p.smallValue && !(num(p.services) > 0))
        errs.push(who + ': the token-property rule compares the property with stock received for services; enter that stock or untick the box.');
      if (!property && !(stock > 0))
        errs.push(who + ': enter what this person puts in and receives.');
    });
    if (!errs.length && !anyProperty) errs.push('At least one person must put in property; § 351 covers transfers of property.');
    if (!errs.length && !(totalStock > 0)) errs.push('The corporation must issue stock.');
    return errs;
  }

  function exchange(input){
    var errs = validate(input);
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }
    var ps = input.people;

    // Steps 1–2: the control group and the § 368(c) test.
    var people = ps.map(function(p, i){
      var cash = num(p.cash), pb = num(p.propBasis), fmv = num(p.propFMV);
      var property = cash + fmv > 0 || pb > 0;
      var small = property && !!p.smallValue;
      return { name: nameOf(p, i), input: p, transfersProperty: property, smallValue: small,
               counted: property && !small };
    });
    var tv = 0, tn = 0, gv = 0, gn = 0, totalStockAll;
    people.forEach(function(r){
      var v = num(r.input.stockVoting), n = num(r.input.stockNonvoting);
      tv += v; tn += n;
      if (r.counted) { gv += v; gn += n; }
    });
    totalStockAll = tv + tn;
    var votingOK = tv > 0 ? gv >= CONTROL * tv - 1e-9 : true;
    var nonvotingOK = tn > 0 ? gn >= CONTROL * tn - 1e-9 : true;
    var control = {
      groupVoting: gv, totalVoting: tv, pctVoting: tv > 0 ? gv / tv : 0, votingOK: votingOK,
      groupNonvoting: gn, totalNonvoting: tn, pctNonvoting: tn > 0 ? gn / tn : 0, nonvotingOK: nonvotingOK,
      hasNonvoting: tn > 0, passes: votingOK && nonvotingOK && tv > 0, threshold: CONTROL
    };
    if (!(tv > 0)) control.passes = false;

    // Steps 3–5, person by person.
    people = people.map(function(r){
      var p = r.input;
      var cash = num(p.cash), pb = num(p.propBasis), fmv = num(p.propFMV);
      var services = num(p.services);
      var stock = num(p.stockVoting) + num(p.stockNonvoting);
      var stockProp = stock - services;
      var bootCash = num(p.bootCash), bootOther = num(p.bootOther), L = num(p.liabilities);
      var basisGiven = cash + pb, valueGiven = cash + fmv;
      var out = {
        name: r.name, transfersProperty: r.transfersProperty, smallValue: r.smallValue, counted: r.counted,
        stock: { voting: num(p.stockVoting), nonvoting: num(p.stockNonvoting), total: stock,
                 forServices: services, forProperty: r.transfersProperty ? stockProp : 0 },
        basisGiven: basisGiven, valueGiven: valueGiven, cash: cash, propBasis: pb, propFMV: fmv,
        boot: { cash: bootCash, other: bootOther, liabilities: 0, total: 0 },
        bootReceived: bootCash + bootOther,
        liabilities: L, taxAvoidance: false,
        amountRealized: 0, realized: 0, gainRealized: 0, lossRealized: 0,
        gain357c: 0, gain351b: 0, recognized: 0, lossRecognized: 0, lossDisallowed: 0, ownership: 0, liabilityGain: 0,
        deferredGain: 0, deferredLoss: 0,
        serviceIncome: services, basisServicesStock: services,
        basisPropertyStock: 0, method2: null, builtInLoss: 0, stepDown: 0, election: false,
        stockBasis: services, bootPropertyBasis: bootOther,
        corpBasisCash: 0, corpBasisProperty: 0, corpBasisTotal: 0,
        qualifies: false, notes: []
      };
      if (!r.transfersProperty) return out;

      var realizedAmt = stockProp + bootCash + bootOther + L;
      var realized = realizedAmt - basisGiven;
      out.amountRealized = realizedAmt;
      out.realized = realized;
      out.gainRealized = pos(realized);
      out.lossRealized = pos(-realized);
      out.corpBasisCash = cash;
      if (Math.abs(realizedAmt - valueGiven) >= 1)
        out.notes.push('What ' + r.name + ' receives is worth a different amount from what ' + r.name +
          ' puts in. The calculator measures gain by what is received (§ 1001(b)). The difference may be a gift or pay (Reg. § 1.351-1(b)(1)); that is not modelled.');

      if (!control.passes || !r.counted) {
        // Taxable exchange (§ 1001); value basis (§ 1012).
        out.boot.total = bootCash + bootOther;
        out.recognized = out.gainRealized;
        out.ownership = totalStockAll > 0 ? stock / totalStockAll : 0;
        if (out.ownership > 0.5 + 1e-12) out.lossDisallowed = out.lossRealized;
        else out.lossRecognized = out.lossRealized;
        out.basisPropertyStock = stockProp;
        out.stockBasis = stockProp + services;
        out.corpBasisProperty = fmv;
        out.corpBasisTotal = cash + fmv;
        return out;
      }

      out.qualifies = true;
      out.taxAvoidance = !!p.taxAvoidance && L > 0;
      var liabBoot = out.taxAvoidance ? L : 0;
      var boot = bootCash + bootOther + liabBoot;
      out.boot.liabilities = liabBoot;
      out.boot.total = boot;
      var g357c = out.taxAvoidance ? 0 : pos(L - basisGiven);
      var g351b = Math.min(pos(out.gainRealized - g357c), boot);
      out.gain357c = g357c;
      out.gain351b = g351b;
      out.recognized = g357c + g351b;
      out.deferredGain = out.gainRealized - out.recognized;
      out.deferredLoss = out.lossRealized;

      var m1 = basisGiven + out.recognized - bootCash - bootOther - L;
      out.basisPropertyStock = m1;
      out.method2 = stockProp - out.deferredGain + out.deferredLoss;

      // § 362(a), with the § 362(d)(1) ceiling on gain from liabilities.
      var liabGain = g357c + (out.taxAvoidance ? g351b - Math.min(out.gainRealized, bootCash + bootOther) : 0);
      var otherGain = out.recognized - liabGain;
      out.liabilityGain = liabGain;
      var corp = pb + otherGain + Math.min(liabGain, pos(fmv - pb - otherGain));
      // § 362(e)(2), one property: compare total basis with total value.
      var excess = pos(cash + corp - valueGiven);
      out.builtInLoss = excess;
      if (excess > 0) {
        if (p.elect362) {
          out.election = true;
          out.stepDown = Math.min(excess, out.basisPropertyStock);
          out.basisPropertyStock -= out.stepDown;
        } else {
          out.stepDown = excess;
          corp -= excess;
        }
      }
      out.corpBasisProperty = corp;
      out.corpBasisTotal = cash + corp;
      out.stockBasis = out.basisPropertyStock + services;
      return out;
    });

    var sum = function(f){ return people.reduce(function(a, r){ return a + f(r); }, 0); };
    return {
      control: control,
      people: people,
      totals: {
        recognized: sum(function(r){ return r.recognized; }),
        lossRecognized: sum(function(r){ return r.lossRecognized; }),
        lossDisallowed: sum(function(r){ return r.lossDisallowed; }),
        deferredGain: sum(function(r){ return r.deferredGain; }),
        deferredLoss: sum(function(r){ return r.deferredLoss; }),
        serviceIncome: sum(function(r){ return r.serviceIncome; }),
        stockBasis: sum(function(r){ return r.stockBasis; }),
        corpBasis: sum(function(r){ return r.corpBasisTotal; })
      }
    };
  }

  var api = { exchange: exchange, validate: validate, FIELDS: FIELDS, LABELS: LABELS,
              CONTROL: CONTROL, MAX_PEOPLE: MAX_PEOPLE };
  root.Section351 = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
