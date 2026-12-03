// node tests/verify-gift-dual-basis.mjs tools/gift-dual-basis/index.html
//
// Extracts the model from the SHIPPED page (not a copy) and checks it against
// IRC § 1015(a) and Treas. Reg. § 1.1015-1(a)(2):
//   1. worked examples, including the regulation's own (basis $100,000, value
//      $90,000, sale $95,000: neither gain nor loss);
//   2. an exhaustive sweep against an independent statement of the rule:
//        gain = max(0, S - D)
//        loss = max(0, min(D, F) - S)
//      and never both;
//   3. the boundaries: a sale exactly at either basis gives neither;
//   4. holding period follows the basis used (§ 1223(2));
//   5. the "donor sells first" alternative and the lost loss.
import fs from 'fs';

const src = fs.readFileSync(process.argv[2] || 'tools/gift-dual-basis/index.html', 'utf8');
function extract(name) {
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('not found: ' + name);
  let i = src.indexOf('{', start), depth = 0, j = i;
  for (; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}' && --depth === 0) { j++; break; }
  }
  return src.slice(start, j);
}
const code = ['giftBasis', 'saleResult', 'lostLoss', 'donorSellsFirst'].map(extract).join('\n');
const { giftBasis, saleResult, lostLoss, donorSellsFirst } =
  new Function(code + '; return {giftBasis, saleResult, lostLoss, donorSellsFirst};')();

let fail = 0;
const ok = (cond, label) => { if (!cond) fail++; console.log(`  ${cond ? 'PASS' : '**FAIL**'}  ${label}`); };

console.log('1. worked examples');
const cases = [
  // [label, D, F, S, kind, amount]
  ['Treas. Reg. 1.1015-1(a)(2) example', 100000, 90000, 95000, 'none', 0],
  ['tool default: aunt 50k / 30k, sale 40k', 50000, 30000, 40000, 'none', 0],
  ['tool readout: sale 56k', 50000, 30000, 56000, 'gain', 6000],
  ['tool readout: sale 24k', 50000, 30000, 24000, 'loss', 6000],
  ['check Q1: Omar 90k / 60k, sale 75k', 90000, 60000, 75000, 'none', 0],
  ['no decline: 50k / 70k, sale 65k', 50000, 70000, 65000, 'gain', 15000],
  ['no decline: 50k / 70k, sale 45k', 50000, 70000, 45000, 'loss', 5000],
  ['sale at zero', 50000, 30000, 0, 'loss', 30000],
];
for (const [label, D, F, S, kind, amount] of cases) {
  const r = saleResult(D, F, S);
  ok(r.kind === kind && r.amount === amount, `${label}: ${r.kind} ${r.amount} (expected ${kind} ${amount})`);
}
const q2 = donorSellsFirst(80000, 50000);
ok(q2.donorKind === 'loss' && q2.donorAmount === 30000 && q2.cashBasis === 50000,
  'check Q2: Rosa sells first, reports a $30,000 loss; nephew gets cash with $50,000 basis');

console.log('\n2. exhaustive sweep against the independent rule ($1,000 grid, $0-$80,000)');
let swept = 0, bad = 0;
for (let D = 1000; D <= 80000; D += 1000)
  for (let F = 1000; F <= 80000; F += 1000)
    for (let S = 0; S <= 80000; S += 4000) {
      swept++;
      const r = saleResult(D, F, S);
      const gain = Math.max(0, S - D), loss = Math.max(0, Math.min(D, F) - S);
      const want = gain > 0 ? ['gain', gain] : loss > 0 ? ['loss', loss] : ['none', 0];
      if (gain > 0 && loss > 0) bad++;                      // the rule can never give both
      if (r.kind !== want[0] || r.amount !== want[1]) bad++;
      const b = giftBasis(D, F);
      if (b.dual !== (F < D) || b.gainBasis !== D || b.lossBasis !== Math.min(D, F)) bad++;
      if (lostLoss(D, F) !== Math.max(0, D - F)) bad++;
    }
ok(bad === 0, `${swept.toLocaleString()} combinations, ${bad} mismatches`);

console.log('\n3. boundaries');
ok(saleResult(50000, 30000, 50000).kind === 'none', 'sale exactly at the gain basis gives neither');
ok(saleResult(50000, 30000, 30000).kind === 'none', 'sale exactly at the loss basis gives neither');
ok(saleResult(50000, 30000, 50001).kind === 'gain', 'one dollar above the gain basis is a gain');
ok(saleResult(50000, 30000, 29999).kind === 'loss', 'one dollar below the loss basis is a loss');
ok(!giftBasis(50000, 50000).dual, 'value equal to the donor\'s basis: one basis, no middle band');

console.log('\n4. holding period follows the basis used');
ok(saleResult(50000, 30000, 56000).holding === 'tacked', 'gain (donor\'s basis): donor\'s period tacks');
ok(saleResult(50000, 30000, 24000).holding === 'from-gift', 'loss on the gift-date value: starts at the gift');
ok(saleResult(50000, 70000, 45000).holding === 'tacked', 'loss with no decline (donor\'s basis): tacks');
ok(saleResult(50000, 30000, 40000).holding === null, 'middle band: nothing to classify');

console.log('\n5. donor sells first');
const a = donorSellsFirst(50000, 30000);
ok(a.donorKind === 'loss' && a.donorAmount === 20000 && a.cash === 30000, 'aunt: $20,000 loss, gives $30,000 cash');
ok(a.donorAmount === lostLoss(50000, 30000), 'the donor\'s loss equals the drop the donee could not use');
const g = donorSellsFirst(50000, 70000);
ok(g.donorKind === 'gain' && g.donorAmount === 20000, 'appreciated property: selling first makes the donor report the gain');

console.log(fail ? `\n${fail} check(s) FAILED` : '\nall checks passed');
process.exit(fail ? 1 : 0);
