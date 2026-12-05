import { createRequire } from 'module';
import path from 'path';

/* Section 351 exchange engine: loads the shipped assets/js/section-351.js (the
   same file the page loads) and checks it against cases worked by hand from
   the chapter 5.1 text, the chapter's H5P checks (Alex; the four founders), the
   Harbor Tools worked example on the flowchart tab, and IRC §§ 351, 357, 358,
   362 and 368(c) with Reg. § 1.351-1(a)(1).

       node tests/verify-section-351-exchange.mjs     (run from the repo root)
*/
const require = createRequire(import.meta.url);
const S = require(path.resolve('assets/js/section-351.js'));

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b) => Math.abs(a - b) < 1e-6;
const run = (people) => S.exchange({ people });
const solo = (p) => run([p]).people[0];
/* Every qualifying person: § 358 Method 1 (before any § 362(e)(2)(C) cut) equals Method 2. */
const methodsAgree = (r) => r.people.every(x => !x.qualifies || near(x.basisPropertyStock + (x.election ? x.stepDown : 0), x.method2));

console.log('chapter 5.1 examples:');
let x = solo({ propBasis: 50, propFMV: 100, stockVoting: 90, bootCash: 10 });
check('§ 3.2.1: basis 50, value 100, stock 90 + cash 10: realized 50, recognized 10, deferred 40',
  near(x.realized, 50) && near(x.recognized, 10) && near(x.deferredGain, 40));
check('§ 3.2.1 (roadmap): stock basis 50 + 10 − 10 = 50; corporation 50 + 10 = 60',
  near(x.stockBasis, 50) && near(x.corpBasisProperty, 60) && near(x.method2, 50));
x = solo({ propBasis: 100, propFMV: 100, stockVoting: 70, liabilities: 30 });
check('§ 3.3: basis 100, liability 30, no gain: stock basis 70 by both methods',
  near(x.recognized, 0) && near(x.stockBasis, 70) && near(x.method2, 70));
x = solo({ propBasis: 100, propFMV: 150, stockVoting: 140, bootCash: 10 });
check('§ 4.1: basis 100, value 150, boot 10: recognized 10; corporation 110', near(x.recognized, 10) && near(x.corpBasisProperty, 110));
x = solo({ propBasis: 120, propFMV: 100, stockVoting: 100 });
check('§ 4.1 § 362(e)(2): basis 120, value 100: corporation 100, stock 120, no loss recognized',
  near(x.corpBasisProperty, 100) && near(x.stockBasis, 120) && near(x.lossRecognized, 0) && near(x.deferredLoss, 20) && near(x.stepDown, 20));
x = solo({ propBasis: 120, propFMV: 100, stockVoting: 100, elect362: true });
check('§ 4.1 with the § 362(e)(2)(C) election: corporation keeps 120, stock 100',
  near(x.corpBasisProperty, 120) && near(x.stockBasis, 100) && x.election);

console.log('\nAlex (M5-C1-02-FB): basis 30,000, value 80,000, stock 75,000, cash 5,000:');
x = solo({ propBasis: 30000, propFMV: 80000, stockVoting: 75000, bootCash: 5000 });
check('realized 50,000, recognized 5,000, unrecognized 45,000', near(x.realized, 50000) && near(x.recognized, 5000) && near(x.deferredGain, 45000));
check('stock basis 30,000; corporation 35,000', near(x.stockBasis, 30000) && near(x.corpBasisProperty, 35000));

console.log('\nHarbor Tools worked example (Ana, Ben, Carla; one voting class):');
const ana = { name: 'Ana', propBasis: 50000, propFMV: 100000, stockVoting: 90000, bootCash: 10000 };
const ben = { name: 'Ben', propBasis: 20000, propFMV: 80000, stockVoting: 30000, liabilities: 50000 };
let r = run([ana, ben, { name: 'Carla', stockVoting: 20000, services: 20000 }]);
check('control: 120,000 of 140,000 = 85.7% passes', r.control.passes && near(r.control.pctVoting, 120 / 140));
let [a, b, c] = r.people;
check('Ana: recognizes 10,000, defers 40,000, stock basis 50,000, corporation 60,000',
  near(a.recognized, 10000) && near(a.deferredGain, 40000) && near(a.stockBasis, 50000) && near(a.corpBasisProperty, 60000));
check('Ben: realized 60,000; § 357(c) gain 50,000 − 20,000 = 30,000; stock basis 0; corporation 50,000',
  near(b.realized, 60000) && near(b.gain357c, 30000) && near(b.recognized, 30000) && near(b.stockBasis, 0) && near(b.corpBasisProperty, 50000));
check('Carla: 20,000 ordinary income, stock basis 20,000, not in the group', near(c.serviceIncome, 20000) && near(c.stockBasis, 20000) && !c.counted);
check('§ 358 Method 1 = Method 2 for Ana and Ben', methodsAgree(r));
r = run([ana, ben, { name: 'Carla', stockVoting: 40000, services: 40000 }]);
[a, b] = r.people;
check('Carla gets 40,000: 120,000 of 160,000 = 75%, control fails', !r.control.passes && near(r.control.pctVoting, 0.75));
check('failed: Ana recognizes all 50,000, Ben all 60,000 (§ 1001)', near(a.recognized, 50000) && near(b.recognized, 60000) && near(a.deferredGain, 0));
check('failed: stock basis = value (Ana 90,000, Ben 30,000); corporation takes value (100,000, 80,000)',
  near(a.stockBasis, 90000) && near(b.stockBasis, 30000) && near(a.corpBasisProperty, 100000) && near(b.corpBasisProperty, 80000));

console.log('\ncontrol test (§ 368(c); Reg. § 1.351-1(a)(1)):');
const prop = (v) => ({ propBasis: v / 2, propFMV: v, stockVoting: v });
r = run([prop(25), prop(25), prop(25), { stockVoting: 25, services: 25 }]);
check('M5-C1-03-MC: A, B, C 75%, D 25% for services: fails', !r.control.passes);
r = run([prop(25), prop(25), prop(25), { cash: 5, stockVoting: 25, services: 20 }]);
check('D also puts in 5 of cash: D joins the group, 100%, all of D\'s stock counts', r.control.passes && near(r.control.pctVoting, 1) && r.people[3].counted);
r = run([prop(25), prop(25), prop(25), { cash: 1, stockVoting: 25, services: 24, smallValue: true }]);
check('D\'s property is of relatively small value, given to qualify the others: not counted, fails', !r.control.passes && !r.people[3].counted);
r = run([prop(80), { stockVoting: 20, services: 20 }]);
check('exactly 80% passes ("at least 80 percent")', r.control.passes);
r = run([prop(79.99), { stockVoting: 20.01, services: 20.01 }]);
check('79.99% fails', !r.control.passes);
r = run([{ propBasis: 50, propFMV: 100, stockVoting: 100 }, { stockNonvoting: 50, services: 50 }]);
check('group has all the voting stock but 0% of the nonvoting class: fails', !r.control.passes && r.control.votingOK && !r.control.nonvotingOK);
r = run([{ propBasis: 50, propFMV: 100, stockVoting: 90, stockNonvoting: 10 }, { stockVoting: 10, services: 10 }]);
check('90% of voting and 100% of nonvoting: passes', r.control.passes);

console.log('\nliabilities, boot and losses:');
x = solo({ propBasis: 50, propFMV: 100, stockVoting: 70, liabilities: 30 });
check('§ 357(a): liability 30 under basis 50 is not boot: no gain; stock basis 20; corporation 50',
  near(x.recognized, 0) && near(x.stockBasis, 20) && near(x.corpBasisProperty, 50));
x = solo({ propBasis: 50, propFMV: 100, stockVoting: 70, liabilities: 30, taxAvoidance: true });
check('§ 357(b): the same 30 is boot: recognized 30; stock basis 50 + 30 − 30 = 50; corporation 80',
  near(x.boot.total, 30) && near(x.recognized, 30) && near(x.stockBasis, 50) && near(x.corpBasisProperty, 80));
x = solo({ propBasis: 20, propFMV: 80, stockVoting: 30, liabilities: 50, taxAvoidance: true });
check('§ 357(b) displaces (c) (§ 357(c)(2)(A)): all 50 is boot, recognized 50, no § 357(c) gain; stock basis 20',
  near(x.gain357c, 0) && near(x.recognized, 50) && near(x.stockBasis, 20) && near(x.method2, 20));
x = solo({ cash: 10, propBasis: 20, propFMV: 80, stockVoting: 40, liabilities: 50 });
check('§ 357(c) counts cash in basis: liabilities 50 − (10 + 20) = 20 gain', near(x.gain357c, 20) && near(x.stockBasis, 0));
x = solo({ propBasis: 120, propFMV: 100, stockVoting: 90, bootCash: 10 });
check('loss with boot: realized −20, nothing recognized (§ 351(b)(2)); stock basis 110; corporation steps down to 100',
  near(x.recognized, 0) && near(x.deferredLoss, 20) && near(x.stockBasis, 110) && near(x.method2, 110) && near(x.corpBasisProperty, 100));
x = solo({ propBasis: 40, propFMV: 100, stockVoting: 80, bootOther: 20 });
check('boot property worth 20: recognized 20, boot property basis 20 (§ 358(a)(2)), stock basis 40', near(x.recognized, 20) && near(x.bootPropertyBasis, 20) && near(x.stockBasis, 40));
x = solo({ propBasis: 90, propFMV: 100, stockVoting: 70, bootCash: 30 });
check('boot 30 over realized gain 10: recognized only 10', near(x.recognized, 10) && near(x.stockBasis, 70));
r = run([{ propBasis: 120, propFMV: 100, stockVoting: 100 }, { stockVoting: 100, services: 100 }]);
check('failed exchange: the 20 loss is recognized; stock basis 100', near(r.people[0].lossRecognized, 20) && near(r.people[0].stockBasis, 100));

x = solo({ propBasis: 20, propFMV: 40, stockVoting: 10, liabilities: 60 });
check('§ 362(d)(1), § 357(c): basis 20, value 40, liability 60: gain 40, but corporation capped at value 40; stock basis 0',
  near(x.gain357c, 40) && near(x.corpBasisProperty, 40) && near(x.stockBasis, 0) && x.notes.length === 1);
x = solo({ propBasis: 20, propFMV: 40, stockVoting: 10, liabilities: 60, taxAvoidance: true });
check('§ 362(d)(1), § 357(b): realized 50 all from liabilities; corporation 20 + 50 capped at 40; stock basis 20 + 50 − 60 = 10',
  near(x.recognized, 50) && near(x.corpBasisProperty, 40) && near(x.stockBasis, 10) && near(x.method2, 10));
r = run([{ propBasis: 120, propFMV: 100, stockVoting: 100 }, { stockVoting: 30, services: 30 }]);
check('§ 267(a)(1), (b)(2): failed exchange, owner of 100/130 = 76.9% by value: 20 loss disallowed, not recognized; stock basis 100',
  !r.control.passes && near(r.people[0].lossDisallowed, 20) && near(r.people[0].lossRecognized, 0) && near(r.people[0].stockBasis, 100));

console.log('\ninput checks:');
const throws = (people) => { try { run(people); return false; } catch (e) { return e instanceof RangeError && e.problems.length > 0; } };
check('no people is rejected', throws([]));
check('a negative amount is rejected', throws([{ propBasis: -1, propFMV: 10, stockVoting: 10 }]));
check('stock for services above the stock received is rejected', throws([{ cash: 10, stockVoting: 10, services: 20 }]));
check('nobody putting in property is rejected', throws([{ stockVoting: 10, services: 10 }]));
check('property put in for no stock is rejected', throws([{ propBasis: 5, propFMV: 10, bootCash: 10 }]));
check('token-property box with no stock for services is rejected', throws([prop(10), { cash: 1, stockVoting: 1, smallValue: true }]));
check('five people are rejected', throws([1, 2, 3, 4, 5].map(() => prop(10))));

console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
