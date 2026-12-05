import { createRequire } from 'module';
import path from 'path';

/* Fiduciary income and DNI engine: loads the shipped assets/js/fiduciary-dni.js
   (the same file the page loads) and checks it against cases worked by hand
   from IRC §§ 1(e), 1(h), 265, 642(b), 643(a), 651, 652, 661, 662, Reg.
   § 1.652(b)-3, the 2025 figures in Rev. Proc. 2024-40 § 2.01 Table 5 and
   § 2.03 (trust brackets 3,150 / 11,450 / 15,650; 0% to 3,250, 15% to 15,900)
   and the 2026 figures in Rev. Proc. 2025-32 § 4.01 Table 5 and § 4.03
   (3,300 / 11,700 / 16,000; 0% to 3,300, 15% to 16,250). Chapter 7.2 has no
   numeric worked example; its exemption amounts ($600 / $300 / $100) are used.

       node tests/verify-fiduciary-income-dni.mjs      (run from the repo root)
*/
const require = createRequire(import.meta.url);
const F = require(path.resolve('assets/js/fiduciary-dni.js'));

let fail = 0;
function check(name, ok){ if (!ok) fail++; console.log('  ' + name + '  ' + (ok ? 'PASS' : '**FAIL**')); }
const near = (a, b) => Math.abs(a - b) < 0.005;
const run = (inp) => F.compute({ year: 2025, ...inp });

/* Every result must balance: DNI = K-1 total + DNI kept; deduction + K-1
   tax-exempt = K-1 total; the deduction never exceeds taxable DNI. */
function balances(r){
  return near(r.dni.total, r.k1.total + r.kept.dni) && near(r.distDeduction + r.k1.taxExempt, r.k1.total)
    && r.distDeduction <= r.dni.taxable + 0.005 && r.taxableIncome >= 0;
}
const all = [];
const keep = (r) => { all.push(r); return r; };

console.log('roadmap cases:');
let r = keep(run({ entity: 'simple', interest: 20000, fees: 2000 }));
check('simple trust, interest 20,000 − fees 2,000: FAI and DNI 18,000, deemed distributed (§ 651)',
  near(r.fai, 18000) && near(r.dni.total, 18000) && near(r.distribution.paid, 18000) && r.distribution.deemed);
check('simple trust: deduction 18,000; 0 − 300 exemption floors taxable income at 0, tax 0',
  near(r.distDeduction, 18000) && near(r.beforeExemption, 0) && near(r.taxableIncome, 0) && near(r.trustTax, 0) && near(r.exemptionUsed, 0));
check('simple trust: the distributions input is ignored',
  near(run({ entity: 'simple', interest: 20000, fees: 2000, distributions: 5000 }).distDeduction, 18000));

r = keep(run({ entity: 'complex', interest: 15000 }));
check('complex trust accumulates 15,000: taxable income 15,000 − 100 = 14,900', near(r.taxableIncome, 14900));
check('2025 tax: 2,307 + 35% × (14,900 − 11,450) = 3,514.50', near(r.trustTax, 3514.50));
r = keep(F.compute({ year: 2026, entity: 'complex', interest: 15000 }));
check('2026 tax on 14,900: 2,346 + 35% × 3,200 = 3,466.00', near(r.trustTax, 3466));

console.log('\nthe prediction: keep 15,000 or pay it to a 12% beneficiary:');
let c = F.compare({ year: 2025, entity: 'complex', interest: 15000, beneOrdinaryRate: 0.12, benePrefRate: 0.15 });
check('accumulate: trust tax 3,514.50, beneficiary 0', near(c.accumulate.trustTax, 3514.50) && near(c.accumulate.beneTax, 0));
check('distribute: trust taxable income 0, beneficiary 12% × 15,000 = 1,800, total 1,800',
  near(c.distribute.taxableIncome, 0) && near(c.distribute.beneTax, 1800) && near(c.distribute.totalTax, 1800));
keep(c.accumulate); keep(c.distribute);

console.log('\ntax-exempt interest (§§ 265, 643(a)(5), 661(c)):');
r = keep(run({ entity: 'complex', interest: 30000, taxExempt: 10000, fees: 4000, distributions: 36000 }));
check('fees 4,000 × 10,000 / 40,000 = 1,000 disallowed (§ 265), 3,000 allowed',
  near(r.deductions.disallowed, 1000) && near(r.deductions.allowed, 3000));
check('DNI 36,000, of which 9,000 tax-exempt and 27,000 taxable', near(r.dni.total, 36000) && near(r.dni.byClass.taxExempt, 9000) && near(r.dni.taxable, 27000));
check('all paid: deduction 27,000, not 36,000; K-1 interest 27,000 and tax-exempt 9,000; TI 0',
  near(r.distDeduction, 27000) && near(r.k1.interest, 27000) && near(r.k1.taxExempt, 9000) && near(r.taxableIncome, 0));
r = keep(run({ entity: 'complex', interest: 30000, taxExempt: 10000, fees: 4000, distributions: 18000 }));
check('half paid: K-1 13,500 interest + 4,500 tax-exempt; deduction 13,500',
  near(r.k1.interest, 13500) && near(r.k1.taxExempt, 4500) && near(r.distDeduction, 13500));
check('half paid: TI 30,000 − 3,000 − 13,500 − 100 = 13,400; tax 2,307 + 35% × 1,950 = 2,989.50',
  near(r.taxableIncome, 13400) && near(r.trustTax, 2989.50));

console.log('\ncapital gain kept in corpus (§ 643(a)(3)) or allocated to income:');
r = keep(run({ entity: 'complex', interest: 10000, capGain: 20000, gainToCorpus: true, distributions: 10000 }));
check('gain to corpus: DNI 10,000, deduction 10,000, K-1 has no gain',
  near(r.dni.total, 10000) && near(r.distDeduction, 10000) && near(r.k1.capGain, 0));
check('gain to corpus: TI 30,000 − 10,000 − 100 = 19,900, all of it net capital gain', near(r.taxableIncome, 19900) && near(r.tax.pref, 19900));
check('2025 § 1(h): 3,250 at 0%, 12,650 at 15%, 4,000 at 20% = 2,697.50',
  near(r.tax.atZero, 3250) && near(r.tax.atFifteen, 12650) && near(r.tax.atTwenty, 4000) && near(r.trustTax, 2697.50));
check('…which beats the schedule on 19,900 (3,777 + 37% × 4,250 = 5,349.50)', near(r.tax.regular, 5349.50));
r = keep(run({ entity: 'simple', interest: 10000, capGain: 20000, gainToCorpus: true }));
check('simple trust, same facts: 300 exemption, TI 19,700; 0% 3,250, 15% 12,650, 20% 3,800 = 2,657.50',
  near(r.taxableIncome, 19700) && near(r.trustTax, 2657.50));
r = keep(run({ entity: 'complex', interest: 10000, capGain: 20000, gainToCorpus: false, distributions: 30000 }));
check('gain allocated to income and paid: DNI 30,000; K-1 interest 10,000 and gain 20,000; TI 0',
  near(r.dni.total, 30000) && near(r.k1.interest, 10000) && near(r.k1.capGain, 20000) && near(r.taxableIncome, 0));
r = keep(F.compute({ year: 2026, entity: 'complex', capGain: 20000, gainToCorpus: true }));
check('2026 breakpoints, gain 20,000 kept: TI 19,900; 3,300 at 0%, 12,950 at 15%, 3,650 at 20% = 2,672.50',
  near(r.tax.atZero, 3300) && near(r.tax.atFifteen, 12950) && near(r.trustTax, 2672.50));

console.log('\ncharacter on the K-1 (§§ 652(b), 662(b)) and the trust\'s own dividends:');
r = keep(run({ entity: 'complex', interest: 12000, dividends: 8000, fees: 2000, distributions: 9000 }));
check('fees spread pro rata: DNI interest 10,800, dividends 7,200', near(r.dni.byClass.interest, 10800) && near(r.dni.byClass.dividends, 7200));
check('9,000 of 18,000 paid: K-1 interest 5,400 and dividends 3,600', near(r.k1.interest, 5400) && near(r.k1.dividends, 3600));
/* Form 1041 line 2b: gross qualified dividends split 2b(1) beneficiaries /
   2b(2) trust by the share of DNI distributed (9,000 / 18,000), not net of fees. */
check('line 2b(2): trust keeps 8,000 × 50% = 4,000 of dividends; TI 20,000 − 2,000 − 9,000 − 100 = 8,900',
  near(r.kept.dividends, 4000) && near(r.taxableIncome, 8900));
check('ordinary 4,900: 315 + 24% × 1,750 = 735; dividends 15% × 4,000 = 600; tax 1,335.00',
  near(r.tax.ordinary, 4900) && near(r.tax.atFifteen, 4000) && near(r.trustTax, 1335));
r = keep(run({ entity: 'complex', interest: 5000, dividends: 10000 }));
check('interest 5,000 + dividends 10,000 kept: ordinary 4,900 taxed 735, dividends 15% = 1,500; 2,235.00',
  near(r.tax.ordinary, 4900) && near(r.tax.atZero, 0) && near(r.trustTax, 2235));

console.log('\ndistribution over DNI, exemption, brackets:');
r = keep(run({ entity: 'complex', interest: 20000, fees: 2000, distributions: 25000 }));
check('25,000 paid, DNI 18,000: deduction and K-1 capped at 18,000; 7,000 is corpus',
  near(r.distDeduction, 18000) && near(r.k1.total, 18000) && near(r.distribution.overDNI, 7000) && near(r.taxableIncome, 0));
r = keep(run({ entity: 'estate', interest: 5000 }));
check('estate keeps 5,000: exemption 600, TI 4,400, tax 315 + 24% × 1,250 = 615.00',
  near(r.exemption, 600) && near(r.taxableIncome, 4400) && near(r.trustTax, 615));
check('§ 642(b) amounts: estate 600, simple 300, complex 100',
  F.EXEMPTION.estate === 600 && F.EXEMPTION.simple === 300 && F.EXEMPTION.complex === 100);
r = keep(run({ entity: 'complex', interest: 50 }));
check('interest 50 kept: exemption floors TI at 0, never negative', near(r.taxableIncome, 0) && near(r.exemptionUsed, 50));
check('bracket edges 2025: 3,150 → 315; 11,450 → 2,307; 15,650 → 3,777',
  near(F.scheduleTax(3150, 2025), 315) && near(F.scheduleTax(11450, 2025), 2307) && near(F.scheduleTax(15650, 2025), 3777));
check('bracket edges 2026: 3,300 → 330; 11,700 → 2,346; 16,000 → 3,851',
  near(F.scheduleTax(3300, 2026), 330) && near(F.scheduleTax(11700, 2026), 2346) && near(F.scheduleTax(16000, 2026), 3851));

console.log('\nNIIT flag only (§ 1411(a)(2); AGI per § 67(e)):');
check('complex trust keeps 15,000: AGI 14,900 is under 15,650, no flag',
  !run({ entity: 'complex', interest: 15000 }).niitApplies);
r = run({ entity: 'complex', interest: 10000, capGain: 20000, gainToCorpus: true });
check('keeps 30,000: AGI 29,900 over 15,650 (2025), flagged', near(r.agi, 29900) && r.niitApplies && r.niitStart === 15650);
check('2026: AGI 15,900 under 16,000, no flag', !F.compute({ year: 2026, entity: 'complex', interest: 16000 }).niitApplies);

check('every case above balances (DNI = K-1 + kept; deduction = K-1 less tax-exempt)', all.every(balances));

console.log('\ninput checks:');
const throws = (inp) => { try { F.compute(inp); return false; } catch (e) { return e instanceof RangeError && e.problems.length > 0; } };
check('a year other than 2025 or 2026 is rejected', throws({ year: 2024, entity: 'complex', interest: 1 }));
check('an unknown entity is rejected', throws({ year: 2025, entity: 'grantor', interest: 1 }));
check('a negative amount is rejected', throws({ year: 2025, entity: 'complex', interest: -1 }));
check('deductions over accounting income are rejected', throws({ year: 2025, entity: 'complex', interest: 1000, capGain: 5000, gainToCorpus: true, fees: 2000 }));
check('a beneficiary rate not on the list is rejected', throws({ year: 2025, entity: 'complex', interest: 1, beneOrdinaryRate: 0.13 }));

console.log(fail ? `\n${fail} check(s) FAILED` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
