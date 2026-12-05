import { createRequire } from 'module';
import path from 'path';

/* Mid-year sale split engine: loads the shipped assets/js/s-split.js (the
   same file the page loads) and checks it against cases worked by hand from
   IRC § 1377, Reg. § 1.1377-1 (including its Examples 1 to 3 in paragraph
   (c)), the chapter 6.1 text and the Tool_Roadmap brief for chapter 6.1.

       node tests/verify-s-election-eligibility-termination.mjs   (run from the repo root)
*/
const require = createRequire(import.meta.url);
const S = require(path.resolve('assets/js/s-split.js'));

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const item = (res, key = 'ordinary') => res.items.find(i => i.key === key);
const ord = (before, after) => ({ ordinary: { before, after } });
const adds = res => res.items.every(i =>
  i.perDay.seller + i.perDay.buyer + i.perDay.others === i.total &&
  (!i.closing || i.closing.seller + i.closing.buyer + i.closing.others === i.total));

console.log('roadmap example: 100% shareholder sells everything June 30, 2025; 120,000 earned Jan-Jun:');
let r = S.split({ saleDate: '2025-06-30', ownedPct: 100, soldPct: 100, consent: true, items: ord(120000, 0) });
/* Jan 31 + Feb 28 + Mar 31 + Apr 30 + May 31 + Jun 30 = 181 days, sale day included. */
check('365-day year: seller 181 days, buyer 184 days', r.daysInYear === 365 && r.sellerDays === 181 && r.buyerDays === 184);
check('per day: seller 59,507 (120,000 × 181/365 = 59,506.85), buyer 60,493',
  item(r).perDay.seller === 59507 && item(r).perDay.buyer === 60493);
check('closing the books: seller 120,000, buyer 0', item(r).closing.seller === 120000 && item(r).closing.buyer === 0);
check('with consent, closing the books applies', r.closing.elected && r.applies === 'closing');
r = S.split({ saleDate: '2025-06-30', ownedPct: 100, soldPct: 100, consent: false, items: ord(120000, 0) });
check('without consent: available but not elected, per day applies', r.closing.available && !r.closing.elected && r.applies === 'perDay');
r = S.split({ saleDate: '2025-06-30', ownedPct: 100, soldPct: 100, items: ord(0, 120000) });
check('chapter 6.1 §3: per day ignores when it was earned (all earned Jul-Dec: still 59,507 / 60,493)',
  item(r).perDay.seller === 59507 && item(r).perDay.buyer === 60493 && item(r).closing.seller === 0 && item(r).closing.buyer === 120000);

console.log('\nReg. § 1.1377-1(c) Example 3 (QSST to ESBT conversion, same per-day arithmetic): leap year 2004, 100,000, split after June 30:');
r = S.split({ saleDate: '2004-06-30', ownedPct: 100, soldPct: 100, items: ord(50000, 50000) });
check('366 days; 182 / 184', r.leap && r.daysInYear === 366 && r.sellerDays === 182 && r.buyerDays === 184);
check('49,727 (100,000 × 182/366) and 50,273', item(r).perDay.seller === 49727 && item(r).perDay.buyer === 50273);

console.log('\nReg. § 1.1377-1(c) Examples 1 and 2: year begins Jan 6, 1997 (360 days); A and B 50% each; 720,000:');
r = S.split({ start: '1997-01-06', saleDate: '1997-07-24', ownedPct: 50, soldPct: 25, consent: true, items: ord(200000, 520000) });
check('Example 1 day count: 360 days, B holds 200 days (Jan 6 to Jul 24)', r.daysInYear === 360 && r.sellerDays === 200);
check('Example 1 (B sells half to C): A 360,000, B 280,000, C 80,000',
  item(r).perDay.others === 360000 && item(r).perDay.seller === 280000 && item(r).perDay.buyer === 80000);
check('Example 1: partial sale, no terminating election even with consent',
  !r.closing.available && !r.closing.elected && r.applies === 'perDay' && item(r).closing === null);
r = S.split({ start: '1997-01-06', saleDate: '1997-07-24', ownedPct: 50, soldPct: 50, consent: true, items: ord(200000, 520000) });
check('Example 2 (B sells all, election): B 100,000, C 260,000; A 360,000 is derived (the regulation says only that A is not affected, so A stays per day)',
  item(r).closing.seller === 100000 && item(r).closing.buyer === 260000 && item(r).closing.others === 360000);
check('Example 2 per day for comparison: B 200,000 (360,000 × 200/360), C 160,000',
  item(r).perDay.seller === 200000 && item(r).perDay.buyer === 160000);

console.log('\nloss year: 100% sold March 31, 2025 (day 90); loss 30,000 Jan-Mar, 60,000 after:');
r = S.split({ saleDate: '2025-03-31', ownedPct: 100, soldPct: 100, consent: true, items: ord(-30000, -60000) });
check('per day: seller −22,192 (90,000 × 90/365 = 22,191.78), buyer −67,808',
  r.sellerDays === 90 && item(r).perDay.seller === -22192 && item(r).perDay.buyer === -67808);
check('closing the books: seller −30,000, buyer −60,000', item(r).closing.seller === -30000 && item(r).closing.buyer === -60000);

console.log('\nseller owns 40% and sells all of it Sept 30, 2025 (day 273); other owners hold 60%:');
r = S.split({ saleDate: '2025-09-30', ownedPct: 40, soldPct: 40, consent: true, items: {
  ordinary: { before: 150000, after: 50000 }, interest: { before: 6000, after: 4000 },
  capGain: { before: 20000, after: 0 }, charity: { before: 1000, after: 4000 } } });
check('273 / 92 days', r.sellerDays === 273 && r.buyerDays === 92);
check('ordinary per day: 80,000 × 273/365 = 59,835.62 → seller 59,836, buyer 20,164, others 120,000',
  item(r).perDay.seller === 59836 && item(r).perDay.buyer === 20164 && item(r).perDay.others === 120000);
check('ordinary closing: seller 40% × 150,000 = 60,000, buyer 40% × 50,000 = 20,000, others still 120,000',
  item(r).closing.seller === 60000 && item(r).closing.buyer === 20000 && item(r).closing.others === 120000);
check('interest per day 2,992 / 1,008 (4,000 × 273/365 = 2,991.78); closing 2,400 / 1,600',
  item(r, 'interest').perDay.seller === 2992 && item(r, 'interest').perDay.buyer === 1008 &&
  item(r, 'interest').closing.seller === 2400 && item(r, 'interest').closing.buyer === 1600);
check('capital gain per day 5,984 / 2,016 (8,000 × 273/365 = 5,983.56); closing 8,000 / 0',
  item(r, 'capGain').perDay.seller === 5984 && item(r, 'capGain').perDay.buyer === 2016 &&
  item(r, 'capGain').closing.seller === 8000 && item(r, 'capGain').closing.buyer === 0);
check('charitable per day 1,496 / 504 (2,000 × 273/365 = 1,495.89); closing 400 / 1,600',
  item(r, 'charity').perDay.seller === 1496 && item(r, 'charity').perDay.buyer === 504 &&
  item(r, 'charity').closing.seller === 400 && item(r, 'charity').closing.buyer === 1600);
check('every split adds back to the item', adds(r));

console.log('\npartial sale: 100% owner sells 30% June 30, 2025; 120,000 earned Jan-Jun:');
r = S.split({ saleDate: '2025-06-30', ownedPct: 100, soldPct: 30, consent: true, items: ord(120000, 0) });
/* seller: 120,000 × (100% × 181 + 70% × 184)/365 = 120,000 × 309.8/365 = 101,852.05 */
check('per day: seller 101,852, buyer 18,148 (120,000 × 30% × 184/365 = 18,147.95)',
  item(r).perDay.seller === 101852 && item(r).perDay.buyer === 18148 && r.keptPct === 70);
check('closing the books is refused for a partial sale', !r.closing.available && r.applies === 'perDay' && /entire interest/.test(r.closing.reason));

console.log('\nboundaries of the day count:');
r = S.split({ saleDate: '2025-01-01', ownedPct: 100, soldPct: 100, items: ord(36500, 0) });
check('sale on January 1: seller holds 1 day (36,500 × 1/365 = 100), buyer 36,400', r.sellerDays === 1 && item(r).perDay.seller === 100 && item(r).perDay.buyer === 36400);
r = S.split({ saleDate: '2024-12-31', ownedPct: 100, soldPct: 100, items: ord(0, 0) });
check('sale on December 31, 2024: 366 of 366 days, buyer 0', r.sellerDays === 366 && r.buyerDays === 0);
r = S.split({ saleDate: '2100-12-31', ownedPct: 100, soldPct: 100, items: ord(0, 0) });
check('2100 is not a leap year (century rule): 365 days', !r.leap && r.daysInYear === 365);

console.log('\ninput checks:');
const throws = inp => { try { S.split(inp); return false; } catch (e) { return e instanceof RangeError && e.problems.length > 0; } };
const base = { saleDate: '2025-06-30', ownedPct: 100, soldPct: 100, items: ord(1, 1) };
check('a date that does not exist (Feb 30) is rejected', throws({ ...base, saleDate: '2025-02-30' }));
check('selling more than the seller owns is rejected', throws({ ...base, ownedPct: 40, soldPct: 50 }));
check('ownership of 0% or over 100% is rejected', throws({ ...base, ownedPct: 0 }) && throws({ ...base, ownedPct: 101, soldPct: 50 }));
check('negative interest or charitable contributions are rejected',
  throws({ ...base, items: { interest: { before: -1 } } }) && throws({ ...base, items: { charity: { after: -1 } } }));
check('a December 31 sale with an after-sale amount is rejected (the buyer has 0 days)',
  throws({ ...base, saleDate: '2025-12-31', items: ord(1000, 500) }) && !throws({ ...base, saleDate: '2025-12-31', items: ord(1000, 0) }));
check('a non-number amount is rejected', throws({ ...base, items: { ordinary: { before: 'abc' } } }));

console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
