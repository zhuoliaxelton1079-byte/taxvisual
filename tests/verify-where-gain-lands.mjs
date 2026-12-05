// node tests/verify-where-gain-lands.mjs tools/where-gain-lands/index.html
//
// Extracts the model from the SHIPPED page (not a copy) and checks it against
// IRC §§ 1001, 1231, 1245, 1250 and 1(h)(6):
//   1. the roadmap's worked cases (2_Design/taxvisual/Tool_Roadmap.md, 4.2);
//   2. an exhaustive sweep against an independent statement of the rule:
//        middle layer = max(0, min(R, C) - (C - Dep))   (adjusted basis up to cost)
//        top layer    = max(0, R - C)                   (above cost)
//        loss         = max(0, (C - Dep) - R)
//      with the layers disjoint and adding up to the realized gain;
//   3. the cap: recapture never exceeds the depreciation taken;
//   4. the boundaries: the first dollar of § 1231 gain is at cost, not at
//      adjusted basis; a sale at adjusted basis gives nothing;
//   5. holding period: one year or less makes everything ordinary.
import fs from 'fs';

const src = fs.readFileSync(process.argv[2] || 'tools/where-gain-lands/index.html', 'utf8');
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
const code = ['adjustedBasis', 'gainLayers'].map(extract).join('\n');
const { adjustedBasis, gainLayers } = new Function(code + '; return {adjustedBasis, gainLayers};')();

let fail = 0;
const ok = (cond, label) => { if (!cond) fail++; console.log(`  ${cond ? 'PASS' : '**FAIL**'}  ${label}`); };
const show = (L) => JSON.stringify({ loss: L.loss, lc: L.lossCharacter, ord: L.ordinary, u1250: L.unrecaptured1250, s1231: L.section1231 });

console.log('1. worked cases (roadmap 4.2; machine cost 100,000, depreciation 60,000)');
const cases = [
  // [label, C, Dep, R, kind, longTerm, expected]
  ['realized 30,000', 100000, 60000, 30000, '1245', true, { loss: 10000, lossCharacter: 'section1231' }],
  ['realized 70,000', 100000, 60000, 70000, '1245', true, { ordinary: 30000 }],
  ['realized 100,000', 100000, 60000, 100000, '1245', true, { ordinary: 60000 }],
  ['realized 120,000', 100000, 60000, 120000, '1245', true, { ordinary: 60000, section1231: 20000 }],
  ['building 400,000 / 100,000, realized 340,000', 400000, 100000, 340000, '1250', true, { unrecaptured1250: 40000 }],
  ['same building, realized 450,000', 400000, 100000, 450000, '1250', true, { unrecaptured1250: 100000, section1231: 50000 }],
  ['tool default: machine, sale 70,000', 100000, 60000, 70000, '1245', true, { ordinary: 30000 }],
  ['held a year or less, realized 120,000', 100000, 60000, 120000, '1245', false, { ordinary: 80000 }],
  ['held a year or less, realized 30,000', 100000, 60000, 30000, '1245', false, { loss: 10000, lossCharacter: 'ordinary' }],
  ['building held a year or less, 450,000', 400000, 100000, 450000, '1250', false, { ordinary: 150000 }],
  ['no depreciation, sale above cost', 100000, 0, 130000, '1245', true, { section1231: 30000 }],
  ['fully depreciated, sold for 0', 100000, 100000, 0, '1245', true, {}],
  ['building, no depreciation, sale above cost', 400000, 0, 450000, '1250', true, { section1231: 50000 }],
  ['building sold below adjusted basis', 400000, 100000, 250000, '1250', true, { loss: 50000, lossCharacter: 'section1231' }],
];
for (const [label, C, Dep, R, kind, lt, exp] of cases) {
  const L = gainLayers(C, Dep, R, kind, lt);
  const want = Object.assign({ loss: 0, lossCharacter: null, ordinary: 0, unrecaptured1250: 0, section1231: 0 }, exp);
  const good = ['loss', 'lossCharacter', 'ordinary', 'unrecaptured1250', 'section1231'].every(k => L[k] === want[k]);
  ok(good, `${label}: ${show(L)}`);
}

console.log('\n2. exhaustive sweep against the independent rule ($5,000 grid)');
let swept = 0, bad = 0;
for (const kind of ['1245', '1250'])
  for (const lt of [true, false])
    for (let C = 5000; C <= 200000; C += 5000)
      for (let Dep = 0; Dep <= C; Dep += 5000)
        for (let R = 0; R <= 300000; R += 5000) {
          swept++;
          const L = gainLayers(C, Dep, R, kind, lt);
          const AB = C - Dep;
          const middle = Math.max(0, Math.min(R, C) - AB);
          const top = Math.max(0, R - C);
          const loss = Math.max(0, AB - R);
          const gainSum = L.ordinary + L.unrecaptured1250 + L.section1231;
          if (L.adjustedBasis !== AB || adjustedBasis(C, Dep) !== AB) bad++;
          if (L.loss !== loss) bad++;
          if (loss > 0 && gainSum !== 0) bad++;                       // never both
          if (gainSum !== Math.max(0, R - AB)) bad++;                // layers add up
          if (L.gain !== Math.max(0, R - AB)) bad++;
          if (lt) {
            if (L.section1231 !== top) bad++;
            if (kind === '1245' && (L.ordinary !== middle || L.unrecaptured1250 !== 0)) bad++;
            if (kind === '1250' && (L.unrecaptured1250 !== middle || L.ordinary !== 0)) bad++;
            if (loss > 0 && L.lossCharacter !== 'section1231') bad++;
          } else {
            if (L.ordinary !== Math.max(0, R - AB) || L.section1231 || L.unrecaptured1250) bad++;
            if (loss > 0 && L.lossCharacter !== 'ordinary') bad++;
          }
          if (loss === 0 && L.lossCharacter !== null) bad++;
        }
ok(bad === 0, `${swept.toLocaleString()} combinations, ${bad} mismatches`);

console.log('\n3. recapture is capped at the depreciation taken');
let capBad = 0;
for (let R = 0; R <= 1000000; R += 10000) {
  if (gainLayers(100000, 60000, R, '1245', true).ordinary > 60000) capBad++;
  if (gainLayers(400000, 100000, R, '1250', true).unrecaptured1250 > 100000) capBad++;
}
ok(capBad === 0, 'no sale price up to $1,000,000 recaptures more than the depreciation');
ok(gainLayers(100000, 60000, 1000000, '1245', true).ordinary === 60000, 'machine sold for $1,000,000: recapture still $60,000');

console.log('\n4. boundaries');
ok(gainLayers(100000, 60000, 100000, '1245', true).section1231 === 0, 'sale exactly at cost: no § 1231 gain yet');
ok(gainLayers(100000, 60000, 100001, '1245', true).section1231 === 1, 'one dollar above cost: the first dollar of § 1231 gain');
ok(gainLayers(100000, 60000, 40001, '1245', true).section1231 === 0, 'one dollar above adjusted basis: recapture, not § 1231');
const at = gainLayers(100000, 60000, 40000, '1245', true);
ok(at.gain === 0 && at.loss === 0 && at.lossCharacter === null, 'sale exactly at adjusted basis: neither gain nor loss');
ok(gainLayers(100000, 60000, 39999, '1245', true).loss === 1, 'one dollar below adjusted basis: a $1 loss');

console.log('\n5. holding period');
const s = gainLayers(400000, 100000, 450000, '1250', false);
ok(s.ordinary === 150000 && s.unrecaptured1250 === 0 && s.section1231 === 0, 'building held a year or less: all $150,000 ordinary');
const l = gainLayers(400000, 100000, 450000, '1250', true);
ok(l.ordinary === 0, 'building held more than a year: no ordinary recapture (straight-line)');

console.log('\n6. page text (independent review, December 2026)');
// Every sentence saying "only gain above cost is § 1231 gain" must name equipment:
// on a straight-line building the layer below cost is § 1231 gain too.
const unscoped = src.split(/(?<=\.)\s/).filter(t =>
  /only gain above (the original )?cost/i.test(t) && !/equipment|machine|§ 1245 property/i.test(t));
ok(unscoped.length === 0, `no unscoped "only gain above cost is § 1231" sentence (${unscoped.length} found)`);
ok(!/ordinary § 1231 gain/i.test(src), 'no text calls § 1231 gain "ordinary"');
ok(/1231\(c\)/.test(src), 'the five-year lookback, § 1231(c), is mentioned');

console.log(fail ? `\n${fail} check(s) FAILED` : '\nall checks passed');
process.exit(fail ? 1 : 0);
