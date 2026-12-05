import { createRequire } from 'module';
import path from 'path';

/* Two states engine: loads the shipped assets/js/two-states.js (the same file
   the page loads) and checks it against cases worked by hand from UDITPA
   §§ 3, 9, 10-17 (Multistate Tax Compact art. IV), 15 U.S.C. § 381
   (P.L. 86-272), the roadmap tests for chapter 7.5 and the Pinecrest worked
   example on the flowchart tab. Every expected figure below is worked in the
   comment beside it, not taken from the engine.

       node tests/verify-state-nexus-apportionment.mjs   (run from the repo root)
*/
const require = createRequire(import.meta.url);
const TS = require(path.resolve('assets/js/two-states.js'));

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b) => Math.abs(a - b) < 1e-9;
const st = (o = {}) => ({ formula: 'single', services: 'market', throwback: false, economicNexus: false, employeesOnlySolicit: false, ...o });
const run = (o) => TS.apportion({ income: 1000000, property: {}, payroll: {}, elsewhereTaxable: false, ...o,
  states: { A: st(o.A), B: st(o.B) } });

/* Factors in State A: property 500,000 of 1,000,000 = 50%; payroll 400,000 of
   1,000,000 = 40%; sales 300,000 of 1,000,000 = 30%. The rest is elsewhere,
   where the business is taxable. */
console.log('roadmap formula tests (A: property 50%, payroll 40%, sales 30%):');
const factors = (formula) => run({
  property: { A: 500000, other: 500000 }, payroll: { A: 400000, other: 600000 }, elsewhereTaxable: true,
  sales: [{ type: 'goods', amount: 300000, from: 'A', to: 'A' }, { type: 'goods', amount: 700000, from: 'other', to: 'other' }],
  A: { formula } });
let r = factors('single');
check('single sales factor: 300,000 / 1,000,000 = 30%', near(r.states.A.pct, 0.30));
check('single: elsewhere 70% (single sales, delivery) + A 30% = 100%, no flag', near(r.elsewhere.share, 0.70) && r.totals.flag === 'even');
r = factors('three');
check('three-factor: (50 + 40 + 30) / 3 = 40%', near(r.states.A.pct, 0.40));
check('three-factor A 40% + elsewhere 70% = 110%: over 100%', near(r.totals.share, 1.10) && r.totals.flag === 'over');
r = factors('double');
check('double-weighted sales: (50 + 40 + 2 x 30) / 4 = 37.5%', near(r.states.A.pct, 0.375) && r.states.A.weightTotal === 4);
check('double-weighted: A taxes 37.5% of 1,000,000 = 375,000', near(r.states.A.incomeTaxed, 375000));

/* Pinecrest (flowchart worked example): one 1,000,000 service performed in A
   for a customer in B; income 400,000; A cost of performance, B market; B
   has economic nexus. A counts the sale (work done in A), B counts it
   (customer in B): 100% + 100% = 200%. */
console.log('\nservices sourced both ways (Pinecrest):');
const pine = (Asrc, Bsrc) => run({ income: 400000, property: { A: 200000 }, payroll: { A: 300000 },
  sales: [{ type: 'services', amount: 1000000, from: 'A', to: 'B' }],
  A: { services: Asrc }, B: { services: Bsrc, economicNexus: true } });
r = pine('cost', 'market');
check('A cost of performance: work in A, A = 100%', near(r.states.A.pct, 1) && r.lines[0].countedBy.A === 'cost');
check('B market: customer in B, B = 100% (economic nexus)', near(r.states.B.pct, 1) && r.states.B.nexusReason === 'economic');
check('the prediction: 100% + 100% = 200%, over 100%', near(r.totals.share, 2) && r.totals.flag === 'over');
check('each state taxes 400,000, 800,000 in all; 1,000,000 of sales counted twice',
  near(r.states.A.incomeTaxed, 400000) && near(r.states.B.incomeTaxed, 400000) && near(r.totals.incomeTaxed, 800000) && near(r.totals.salesCountedTwice, 1000000));
check('over by 100%: 400,000 more than the whole income is taxed', near(r.totals.overShare, 1) && near(r.totals.incomeOver, 400000) && near(r.totals.incomeUnder, 0));
r = pine('market', 'cost');
check('swapped: A market (customer not in A) 0%, B cost (work not in B) 0%: total 0%, nowhere income',
  near(r.states.A.pct, 0) && near(r.states.B.pct, 0) && r.totals.flag === 'under' && near(r.totals.salesInNoState, 1000000));

/* Throwback (UDITPA § 16(b)): goods 400,000 delivered in A and 600,000
   shipped from A to B. No nexus in B, so B cannot tax the business. */
console.log('\nthrowback:');
const tb = (Aon, B = {}) => run({ property: { A: 100000, ...(B.propB ? { B: B.propB } : {}) }, payroll: { A: 100000, ...(B.payrollB ? { B: B.payrollB } : {}) },
  sales: [{ type: 'goods', amount: 400000, from: 'A', to: 'A' }, { type: 'goods', amount: 600000, from: 'A', to: 'B' }],
  A: { throwback: Aon }, B: B.st || {} });
r = tb(false);
check('throwback off: A 400,000 / 1,000,000 = 40%; B cannot tax: total 40%, 600,000 taxed nowhere',
  near(r.states.A.pct, 0.4) && !r.states.B.taxable && near(r.totals.share, 0.4) && r.totals.flag === 'under' && near(r.totals.salesInNoState, 600000));
check('throwback off: 60% of 1,000,000 = 600,000 of income taxed nowhere', near(r.totals.underShare, 0.6) && near(r.totals.incomeUnder, 600000) && near(r.totals.incomeOver, 0));
r = tb(true);
check('throwback on: 600,000 thrown back, A 1,000,000 / 1,000,000 = 100%, total 100%',
  near(r.states.A.pct, 1) && near(r.states.A.salesThrownBack, 600000) && r.lines[1].countedBy.A === 'throwback' && r.totals.flag === 'even');
r = tb(true, { propB: 50000 });
check('throwback on but taxable in B (an office in B: physical nexus, no § 381 protection): no throwback; A 40%, B 60%, total 100%',
  r.states.B.taxable && near(r.states.A.pct, 0.4) && near(r.states.B.pct, 0.6) && near(r.states.A.salesThrownBack, 0) && r.totals.flag === 'even');
r = tb(true, { st: { economicNexus: true } });
check('remote goods seller: economic nexus in B, but every contact is goods shipped in, so § 381(a) protects; A throws back 600,000, A = 100%',
  r.states.B.nexus && r.states.B.nexusReason === 'economic' && r.states.B.protected && !r.states.B.taxable
  && near(r.states.A.salesThrownBack, 600000) && near(r.states.A.pct, 1));
r = tb(true, { payrollB: 50000, st: { employeesOnlySolicit: true } });
check('B has a salesperson who only solicits: nexus, protected (§ 381), not taxable, so the sale is still thrown back',
  r.states.B.nexus && r.states.B.protected && !r.states.B.taxable && near(r.states.A.salesThrownBack, 600000));
r = tb(true, { payrollB: 50000 });
check('the salesperson does more than solicit (Wrigley): protection lost, B taxable, no throwback; A 40%, B 60%',
  !r.states.B.protected && r.states.B.taxable && near(r.states.A.pct, 0.4) && near(r.states.B.share, 0.6)
  && r.states.B.protectionLost.join() === 'its employees in the state do more than solicit orders');
r = run({ property: { A: 1 }, sales: [{ type: 'goods', amount: 500000, from: 'A', to: 'other' }, { type: 'goods', amount: 500000, from: 'A', to: 'A' }],
  A: { throwback: true } });
check('goods to everywhere else, not taxable there: thrown back to A, A = 100%', near(r.states.A.pct, 1));
r = run({ property: { A: 1 }, elsewhereTaxable: true, sales: [{ type: 'goods', amount: 500000, from: 'A', to: 'other' }, { type: 'goods', amount: 500000, from: 'A', to: 'A' }],
  A: { throwback: true } });
check('taxable everywhere else: no throwback, A 50% + elsewhere 50% = 100%', near(r.states.A.pct, 0.5) && near(r.elsewhere.share, 0.5) && r.totals.flag === 'even');

/* Solicitation only vs adding services. A has throwback and cost of
   performance; B uses market sourcing. Payroll A 900,000, B 100,000 (a
   salesperson); property all in A. Goods 400,000 to A customers and 400,000
   to B customers, all shipped from A. */
console.log('\nP.L. 86-272: solicitation only vs adding services:');
const goods = [{ type: 'goods', amount: 400000, from: 'A', to: 'A' }, { type: 'goods', amount: 400000, from: 'A', to: 'B' }];
const sol = (extra = [], Bprop = 0) => run({ property: { A: 1000000, ...(Bprop ? { B: Bprop } : {}) }, payroll: { A: 900000, B: 100000 },
  sales: goods.concat(extra), A: { throwback: true, services: 'cost' }, B: { employeesOnlySolicit: true } });
r = sol();
check('solicitation only: B nexus by payroll but protected; B factor 50% yet taxes 0%',
  r.states.B.nexusReason === 'physical' && r.states.B.protected && near(r.states.B.pct, 0.5) && near(r.states.B.share, 0));
check('solicitation only: B goods thrown back, A = 800,000 / 800,000 = 100%, total 100%', near(r.states.A.pct, 1) && r.totals.flag === 'even');
r = sol([{ type: 'services', amount: 200000, from: 'B', to: 'B' }]);
check('add 200,000 of services performed in B: protection lost', !r.states.B.protected && r.states.B.taxable && r.states.B.protectionLost.length === 2);
check('then no throwback: A 400,000 / 1,000,000 = 40%, B 600,000 / 1,000,000 = 60%, total 100%',
  near(r.states.A.pct, 0.4) && near(r.states.B.pct, 0.6) && r.totals.flag === 'even');
r = sol([{ type: 'services', amount: 200000, from: 'A', to: 'B' }]);
check('services done in A for a B customer: still more than soliciting goods, protection lost',
  !r.states.B.protected && r.states.B.protectionLost.join() === 'it sells services to customers in the state');
check('...and A (cost) and B (market) both count that 200,000: A 60%, B 60%, total 120%',
  near(r.states.A.pct, 0.6) && near(r.states.B.pct, 0.6) && near(r.totals.share, 1.2) && near(r.totals.salesCountedTwice, 200000));
r = sol([], 50000);
check('a warehouse or office (property) in B also ends the protection', !r.states.B.protected && r.states.B.taxable);

console.log('\nnexus and empty factors:');
r = run({ property: { A: 1 }, sales: [{ type: 'goods', amount: 100, from: 'A', to: 'B' }] });
check('no presence and no economic nexus in B: no nexus, B taxes 0% though its factor is 100%',
  !r.states.B.nexus && near(r.states.B.pct, 1) && near(r.states.B.share, 0));
r = run({ payroll: { A: 500000, other: 500000 }, sales: [{ type: 'services', amount: 200000, from: 'A', to: 'A' }, { type: 'services', amount: 800000, from: 'A', to: 'other' }],
  A: { formula: 'three' } });
check('three-factor with no property anywhere: property dropped, (50 + 20) / 2 = 35%',
  near(r.states.A.pct, 0.35) && r.states.A.dropped.join() === 'property' && r.states.A.weightTotal === 2);

console.log('\ninput checks:');
const throws = (inp) => { try { TS.apportion(inp); return false; } catch (e) { return e instanceof RangeError && Array.isArray(e.problems) && e.problems.length > 0; } };
const base = { income: 1, property: {}, payroll: {}, states: { A: st(), B: st() }, sales: [{ type: 'goods', amount: 1, from: 'A', to: 'B' }] };
check('negative property is rejected', throws({ ...base, property: { A: -1 } }));
check('no sales lines is rejected', throws({ ...base, sales: [] }));
check('total sales of zero is rejected', throws({ ...base, sales: [{ type: 'goods', amount: 0, from: 'A', to: 'B' }] }));
check('an unknown formula is rejected', throws({ ...base, states: { A: st({ formula: 'quad' }), B: st() } }));
check('an unknown sourcing rule is rejected', throws({ ...base, states: { A: st(), B: st({ services: 'origin' }) } }));
check('an unknown place is rejected', throws({ ...base, sales: [{ type: 'services', amount: 1, from: 'C', to: 'B' }] }));

console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
