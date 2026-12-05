/* ==========================================================================
   Two states engine (chapter 7.5, "Two States, One Sale"). No dependencies,
   no build. Works in the browser (window.TwoStates) and in Node
   (module.exports), so tests/verify-state-nexus-apportionment.mjs runs this
   exact file.

     TwoStates.apportion(input)   each state's apportionment percentage, the
                                  share of income it taxes, and whether the
                                  shares add to more or less than 100 percent

   The states are made up (State A and State B). There is no annual figure:
   no rate, no nexus threshold. The rules are the model rules most states
   start from: UDITPA (the Uniform Division of Income for Tax Purposes Act,
   also Article IV of the Multistate Tax Compact) and P.L. 86-272.

   The business. Its property and payroll sit in State A, State B or
   "everywhere else", and each sale is one line: goods (shipped from one
   place and delivered to another) or services (performed in one place for
   a customer who gets the benefit in another). The denominators are the
   totals everywhere.

   Order of steps, for each of State A and State B:
     1. Nexus. Physical presence if the business has property or payroll in
        the state, performs services there, or ships goods from there.
        Otherwise the user says whether the business meets the state's
        economic nexus test (the book's example threshold is $500,000 of
        sales; every state sets its own).
     2. P.L. 86-272 (15 U.S.C. § 381(a)). A state may not impose a net income
        tax when the business's only activity in the state is soliciting
        orders for tangible personal property, approved outside the state and
        filled by shipment from outside it. It applies on its own, whatever
        the source of nexus: economic nexus does not override it. Here it
        protects whenever every contact with the state is a sale of goods
        shipped in from outside, so it is lost if the business
          - has property in the state. The law allows property used only to
            solicit; the model treats any property as ending protection;
          - ships goods from the state;
          - performs services in the state, or sells services to customers
            there. The law protects only sales of tangible goods, not
            services or intangibles, and only against net income taxes;
          - has payroll in the state and the user does not confirm that those
            employees only solicit. Employees who do more (collect, repair,
            approve orders) end the protection (Wisconsin Department of
            Revenue v. William Wrigley, Jr., Co., 505 U.S. 214 (1992)).
     3. Taxable = nexus and not protected. "Taxable in another state" for
        throwback has the same test (UDITPA § 3: the state has jurisdiction to
        impose a net income tax, whether or not it does).
     4. Source each sale into the state's sales factor numerator:
          goods     the delivery state (UDITPA § 16(a)). Throwback (§ 16(b)):
                    goods shipped from this state are thrown back into this
                    state's numerator when the business is not taxable in the
                    delivery state, if this state has the rule.
          services  cost of performance (UDITPA § 17, as first written): the
                    state where the work is done; or market-based (MTC model
                    § 17 as amended in 2014): the state where the customer
                    gets the benefit. Each line has one place of performance,
                    so the all-or-nothing cost of performance test assigns the
                    whole line there.
     5. Factors (UDITPA §§ 10, 13, 15): property, payroll and sales in the
        state ÷ everywhere. Formula:
          single  sales only
          three   (property + payroll + sales) ÷ 3 (original UDITPA § 9)
          double  (property + payroll + 2 × sales) ÷ 4 (Multistate Tax
                  Compact art. IV § 9 as amended by the MTC in 2014)
        Property is valued at original cost, rented property at 8 × annual
        rent (UDITPA §§ 11-12); the user enters that value. A property or
        payroll factor with nothing everywhere is dropped and the remaining
        weights are used, as most states do.
        Throwback is a state choice; many states have none.
     6. Share taxed = the percentage if the business is taxable in the state,
        otherwise 0. Income taxed = share × apportionable income.

   Everywhere else. One stand-in for all other states, with one setting for
   all of them: the user says whether the business is taxable there. If it
   is, everywhere else is assumed to use a single sales factor (property and
   payroll ignored) with delivery sourcing for goods, market sourcing for
   services and no throwback. If it is not, it taxes nothing.

   The check. The taxed shares of A, B and everywhere else are added. Over
   100 percent means some income is taxed twice (overShare, incomeOver: how
   much more than the whole income is taxed); under 100 percent means some is
   taxed nowhere (underShare, incomeUnder). Each sale line also reports which taxing states count it.

   Not modelled: throwout, a state with no income tax, business versus
   nonbusiness income, combined reporting, special industry formulas, hybrid
   or cascading sourcing rules, partial cost of performance, intangibles,
   gross receipts and franchise taxes, credits for tax paid to another state,
   rates, pass-through entity taxes (the PTE lab is deferred, SI-M7-06), and
   the finer limits of "solicitation" (Wrigley's de minimis rule, MTC
   internet guidance), and § 381(b), under which a corporation incorporated
   in the taxing state or a resident individual has no protection.
   ========================================================================== */
(function(root){
  'use strict';

  var PLACES = ['A', 'B', 'other'];
  var STATES = ['A', 'B'];
  var FORMULAS = {
    single: { property: 0, payroll: 0, sales: 1 },
    three:  { property: 1, payroll: 1, sales: 1 },
    double: { property: 1, payroll: 1, sales: 2 }
  };
  var PLACE_NAME = { A: 'State A', B: 'State B', other: 'everywhere else' };

  function num(v){ return v == null || v === '' ? 0 : +v; }

  function validate(input){
    var errs = [];
    function amount(v, label){
      var n = num(v);
      if (!isFinite(n)) errs.push(label + ' is not a number.');
      else if (n < 0) errs.push(label + ' cannot be negative.');
      return n;
    }
    amount(input.income, 'Apportionable income');
    ['property', 'payroll'].forEach(function(k){
      var o = input[k] || {};
      PLACES.forEach(function(p){ amount(o[p], (k === 'property' ? 'Property' : 'Payroll') + ' in ' + PLACE_NAME[p]); });
    });
    var sales = input.sales;
    if (!Array.isArray(sales) || !sales.length) errs.push('Enter at least one sale.');
    var total = 0;
    (sales || []).forEach(function(s, i){
      var n = 'Sale ' + (i + 1);
      if (s.type !== 'goods' && s.type !== 'services') errs.push(n + ': choose goods or services.');
      total += amount(s.amount, n + ': the amount') || 0;
      if (PLACES.indexOf(s.from) < 0) errs.push(n + ': choose where it ' + (s.type === 'services' ? 'is performed.' : 'ships from.'));
      if (PLACES.indexOf(s.to) < 0) errs.push(n + ': choose where the ' + (s.type === 'services' ? 'customer gets the benefit.' : 'goods are delivered.'));
    });
    if (Array.isArray(sales) && sales.length && !(total > 0)) errs.push('Total sales must be more than zero: the sales factor divides by them.');
    STATES.forEach(function(k){
      var st = (input.states || {})[k] || {};
      if (!FORMULAS[st.formula]) errs.push(PLACE_NAME[k] + ': choose an apportionment formula.');
      if (st.services !== 'market' && st.services !== 'cost') errs.push(PLACE_NAME[k] + ': choose a sourcing rule for services.');
    });
    return errs;
  }

  /* Steps 1-3 for one state. */
  function nexusFor(k, input){
    var st = input.states[k];
    var lines = input.sales;
    var hasProp = num(input.property[k]) > 0, hasPay = num(input.payroll[k]) > 0;
    var shipsFrom = lines.some(function(s){ return s.type === 'goods' && s.from === k && num(s.amount) > 0; });
    var performs = lines.some(function(s){ return s.type === 'services' && s.from === k && num(s.amount) > 0; });
    var servesHere = lines.some(function(s){ return s.type === 'services' && s.to === k && num(s.amount) > 0; });
    var physical = hasProp || hasPay || shipsFrom || performs;
    var nexus = physical || !!st.economicNexus;
    var lost = [];
    if (nexus) {
      if (hasProp) lost.push('it has property in the state');
      if (shipsFrom) lost.push('it ships goods from the state');
      if (performs) lost.push('it performs services in the state');
      if (servesHere) lost.push('it sells services to customers in the state');
      /* Listed only when it is the deciding reason, so the home state's
         line is not padded with it. */
      if (hasPay && !st.employeesOnlySolicit && !lost.length) lost.push('its employees in the state do more than solicit orders');
    }
    var prot = nexus && !lost.length;
    return {
      nexus: nexus,
      nexusReason: physical ? 'physical' : (st.economicNexus ? 'economic' : null),
      employeesOnlySolicit: !!st.employeesOnlySolicit,
      protectionLost: lost,
      protected: prot,
      taxable: nexus && !prot
    };
  }

  function apportion(input){
    input = input || {};
    var errs = validate(input);
    if (errs.length) { var e = new RangeError(errs.join(' ')); e.problems = errs; throw e; }

    var prop = input.property || {}, pay = input.payroll || {};
    var lines = input.sales.map(function(s){
      return { type: s.type, amount: num(s.amount), from: s.from, to: s.to };
    });
    var norm = { states: input.states, property: prop, payroll: pay, sales: lines };
    var income = num(input.income);

    var taxable = {}, nx = {};
    STATES.forEach(function(k){ nx[k] = nexusFor(k, norm); taxable[k] = nx[k].taxable; });
    taxable.other = !!input.elsewhereTaxable;

    function sumOf(o){ return PLACES.reduce(function(t, p){ return t + num(o[p]); }, 0); }
    var den = { property: sumOf(prop), payroll: sumOf(pay),
                sales: lines.reduce(function(t, s){ return t + s.amount; }, 0) };

    /* Step 4: where does each sale land, for each place? */
    function rule(k, s){
      if (k === 'other') {
        if (s.to === 'other') return s.type === 'goods' ? 'destination' : 'market';
        return null;
      }
      var st = input.states[k];
      if (s.type === 'goods') {
        if (s.to === k) return 'destination';
        if (st.throwback && s.from === k && !taxable[s.to]) return 'throwback';
        return null;
      }
      if (st.services === 'cost') return s.from === k ? 'cost' : null;
      return s.to === k ? 'market' : null;
    }
    lines.forEach(function(s){
      s.countedBy = {}; s.taxedBy = [];
      PLACES.forEach(function(k){
        var r = rule(k, s);
        s.countedBy[k] = r;
        if (r && taxable[k]) s.taxedBy.push(k);
      });
      s.timesTaxed = s.taxedBy.length;
    });

    function ratio(n, d){ return d > 0 ? n / d : 0; }
    var states = {};
    STATES.forEach(function(k){
      var st = input.states[k];
      var w = FORMULAS[st.formula];
      var salesNum = 0, thrown = 0;
      lines.forEach(function(s){
        if (s.countedBy[k]) salesNum += s.amount;
        if (s.countedBy[k] === 'throwback') thrown += s.amount;
      });
      var f = {
        property: { num: num(prop[k]), den: den.property, ratio: ratio(num(prop[k]), den.property) },
        payroll:  { num: num(pay[k]),  den: den.payroll,  ratio: ratio(num(pay[k]), den.payroll) },
        sales:    { num: salesNum,     den: den.sales,    ratio: ratio(salesNum, den.sales) }
      };
      var weights = {}, dropped = [], wsum = 0, pct = 0;
      ['property', 'payroll', 'sales'].forEach(function(fk){
        var wt = w[fk];
        if (wt && !(f[fk].den > 0)) { dropped.push(fk); wt = 0; }
        weights[fk] = wt; wsum += wt; pct += wt * f[fk].ratio;
      });
      pct = wsum > 0 ? pct / wsum : 0;
      var share = nx[k].taxable ? pct : 0;
      states[k] = {
        formula: st.formula, services: st.services, throwback: !!st.throwback,
        nexus: nx[k].nexus, nexusReason: nx[k].nexusReason,
        employeesOnlySolicit: nx[k].employeesOnlySolicit, protected: nx[k].protected,
        protectionLost: nx[k].protectionLost, taxable: nx[k].taxable,
        factors: f, weights: weights, weightTotal: wsum, dropped: dropped,
        salesThrownBack: thrown,
        pct: pct, share: share, incomeTaxed: share * income
      };
    });

    var otherNum = 0;
    lines.forEach(function(s){ if (s.countedBy.other) otherNum += s.amount; });
    var otherPct = ratio(otherNum, den.sales);
    var elsewhere = {
      taxable: taxable.other, salesNum: otherNum, pct: otherPct,
      share: taxable.other ? otherPct : 0,
      incomeTaxed: (taxable.other ? otherPct : 0) * income
    };

    var share = states.A.share + states.B.share + elsewhere.share;
    var EPS = 1e-9;
    var flag = share > 1 + EPS ? 'over' : share < 1 - EPS ? 'under' : 'even';
    var twice = 0, nowhere = 0;
    lines.forEach(function(s){
      if (s.timesTaxed === 0) nowhere += s.amount;
      if (s.timesTaxed > 1) twice += s.amount * (s.timesTaxed - 1);
    });

    return {
      income: income,
      states: states,
      elsewhere: elsewhere,
      lines: lines,
      totals: {
        property: den.property, payroll: den.payroll, sales: den.sales,
        share: share, incomeTaxed: share * income,
        flag: flag, gap: share - 1,
        overShare: flag === 'over' ? share - 1 : 0,
        underShare: flag === 'under' ? 1 - share : 0,
        incomeOver: flag === 'over' ? (share - 1) * income : 0,
        incomeUnder: flag === 'under' ? (1 - share) * income : 0,
        salesInNoState: nowhere, salesCountedTwice: twice
      }
    };
  }

  var api = { apportion: apportion, validate: validate, FORMULAS: FORMULAS };
  root.TwoStates = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
