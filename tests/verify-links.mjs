import fs from 'fs';
import path from 'path';

/* ===========================================================================
   The whole site, not one page.

   The other five harnesses each prove one tool still computes what its
   workbook tab says. This one proves the things that hold *between* pages —
   the ones no single page can check about itself, and that a screenshot of
   any one page will never show you.

   It exists because of the failure CONTRIBUTING names as the most likely
   source of silent breakage: the topbar and footer are hand-duplicated into
   every page, so a chrome change applied to 37 of 39 pages leaves two pages
   behind, and nothing complains. The same goes for the "to be built"
   convention, whose three rules live in three different files and drift
   apart quietly, and for the left table of contents, whose data file names
   pages by path.

   Seven classes of invariant:

     1. links      — every internal href/src resolves to a file on disk
     2. topbar     — every page carries the partial's topbar, and the
                     book-nav mount with the right data-root for its depth
     3. book nav   — every url in assets/js/nav-data.js exists, every live
                     tool in tools-data.js is listed there, and no page in
                     HIDDEN is linked from it or from any visible page
     4. chrome     — every page loads the three shared stylesheets
     5. sitemap    — every URL in sitemap.xml exists, and no noindex page
                     is listed there (rule 2 of the convention)
     6. backlog    — every noindex stub is listed on /sitemap/ (rule 3);
                     HIDDEN pages are noindex but are not stubs
     7. redirects  — every retired URL's stub lands on a real page

   Run from the repo root, no argument:

       node tests/verify-links.mjs
   =========================================================================== */

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();

/* Pages kept at their URLs but taken out of navigation when the site became
   a textbook companion: the professional-services pages. They are noindex,
   absent from both sitemaps, and no visible page links to them; they may
   link to each other. See docs/site-architecture.md, "Hidden pages". */
const HIDDEN = new Set([
  'services/index.html', 'services/overview/index.html',
  'services/walkthrough/index.html', 'services/planning/index.html',
  'services/training/index.html',
  'samples/index.html', 'samples/real-marginal-rate/index.html',
  'about/index.html', 'about/team/index.html', 'contact/index.html',
]);

/* Redirect stubs may point off-site only here. */
const EXTERNAL_REDIRECTS = new Set(['https://wisconsin.pressbooks.pub/taxation/']);

/* The template is deliberately outside the convention: noindex and
   robots-disallowed, but not part of the backlog on /sitemap/. */
const NOT_BACKLOG = new Set(['tools/_starter/index.html']);

/* On disk but not the website: git internals, dependencies, the design-source
   material, the rule flowchart sources and their build scratch (flowcharts/),
   and the two working folders (also gitignored) that hold teaching material and
   sample returns. The gitignore alone is not enough — this walker reads the
   filesystem, not the index. */
const SKIP_DIRS = new Set([
  '.git', '.claude', 'node_modules', '_source', 'flowcharts',
  'data analytics', 'sample tax return for testing',
]);

/* Generated, self-contained, and served only inside an iframe: it carries no
   site chrome by design, and its own build script validates it. */
const EMBEDS = new Set([
  'dashboard/irs-soi/index.html',
  'tools/netting-gains-losses/flowchart/rule.html',     // Archify flowchart, generated in Pressbook
  'tools/netting-gains-losses/flowchart/example.html',
  'tools/netting-gains-losses/flowchart/forms.html',
  'tools/depreciation-flowchart/flowchart/rule.html',
  'tools/depreciation-flowchart/flowchart/example.html',
  'tools/depreciation-flowchart/flowchart/forms.html',
  'tools/dependents-filing-status/flowchart/rule.html',
  'tools/dependents-filing-status/flowchart/example.html',
  'tools/which-authority-controls/flowchart/rule.html',
  'tools/which-authority-controls/flowchart/example.html',
  'tools/practitioner-privilege/flowchart/rule.html',
  'tools/practitioner-privilege/flowchart/example.html',
  'tools/audit-path/flowchart/rule.html',
  'tools/audit-path/flowchart/example.html',
  'tools/tax-planning-levers/flowchart/rule.html',
  'tools/tax-planning-levers/flowchart/example.html',
  'tools/tax-formula/flowchart/rule.html',
  'tools/tax-formula/flowchart/example.html',
  'tools/tax-formula/flowchart/forms.html',
  'tools/must-you-file/flowchart/rule.html',
  'tools/must-you-file/flowchart/example.html',
  'tools/income-inclusion-timing/flowchart/rule.html',
  'tools/income-inclusion-timing/flowchart/example.html',
  'tools/where-deduction-goes/flowchart/rule.html',
  'tools/where-deduction-goes/flowchart/example.html',
  'tools/line-16-to-refund/flowchart/rule.html',
  'tools/line-16-to-refund/flowchart/example.html',
  'tools/equity-compensation-timing/flowchart/rule.html',
  'tools/equity-compensation-timing/flowchart/example.html',
  'tools/equity-compensation-timing/flowchart/forms.html',
  'tools/retirement-distribution-tax-penalty/flowchart/rule.html',
  'tools/retirement-distribution-tax-penalty/flowchart/example.html',
  'tools/gross-estate-inclusion/flowchart/rule.html',
  'tools/gross-estate-inclusion/flowchart/example.html',
  'tools/where-gain-lands/flowchart/rule.html',
  'tools/where-gain-lands/flowchart/example.html',
  'tools/imputed-interest/flowchart/rule.html',
  'tools/imputed-interest/flowchart/example.html',
  'tools/section-351-exchange/flowchart/rule.html',
  'tools/section-351-exchange/flowchart/example.html',
  'tools/book-income-to-taxable-income/flowchart/rule.html',
  'tools/book-income-to-taxable-income/flowchart/example.html',
  'tools/corporate-distributions-router/flowchart/rule.html',
  'tools/corporate-distributions-router/flowchart/example.html',
  'tools/liquidation-331-332-336/flowchart/rule.html',
  'tools/liquidation-331-332-336/flowchart/example.html',
  'tools/s-election-eligibility-termination/flowchart/rule.html',
  'tools/s-election-eligibility-termination/flowchart/example.html',
  'tools/s-corp-basis-distributions/flowchart/rule.html',
  'tools/s-corp-basis-distributions/flowchart/example.html',
  'tools/partnership-formation-basis/flowchart/rule.html',
  'tools/partnership-formation-basis/flowchart/example.html',
  'tools/partner-exit-distribution/flowchart/rule.html',
  'tools/partner-exit-distribution/flowchart/example.html',
  'tools/which-tax-entity/flowchart/rule.html',
  'tools/which-tax-entity/flowchart/example.html',
  'tools/fiduciary-income-dni/flowchart/rule.html',
  'tools/fiduciary-income-dni/flowchart/example.html',
  'tools/ubit-test/flowchart/rule.html',
  'tools/ubit-test/flowchart/example.html',
  'tools/exempt-return-chooser/flowchart/rule.html',
  'tools/exempt-return-chooser/flowchart/example.html',
  'tools/who-taxes-this-payment/flowchart/rule.html',
  'tools/who-taxes-this-payment/flowchart/example.html',
  'tools/state-nexus-apportionment/flowchart/rule.html',
  'tools/state-nexus-apportionment/flowchart/example.html'
]);

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.html')) out.push(p);
  }
  return out;
}

const all = walk(ROOT)
  .map(p => path.relative(ROOT, p).split(path.sep).join('/'))
  .filter(p => !p.startsWith('assets/partials/'))   // reference copies, not pages
  .filter(p => !EMBEDS.has(p))                      // iframed artifacts, not pages
  .sort();

/* Retired URLs kept as meta-refresh stubs so old links still land. They carry
   no chrome by design, so they are checked separately (section 7) rather
   than as pages. */
const isRedirect = p => /http-equiv="refresh"/.test(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const redirects = all.filter(isRedirect);
const pages = all.filter(p => !redirects.includes(p));

let fail = 0;
const ok = (cond, label, got, want) => {
  if (!cond) fail++;
  console.log('  ' + (cond ? 'PASS' : '**FAIL**').padEnd(10) + label.padEnd(56) +
    (want === undefined ? '' : String(got) + '  expected ' + String(want)));
};
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const depthPrefix = p => '../'.repeat(p.split('/').length - 1);

/* The partial's topbar + mount, from the opening tag (after its comment). */
const partial = read('assets/partials/topbar.html');
const TOPBAR = partial.slice(partial.indexOf('<header class="topbar">', partial.indexOf('-->'))).trimEnd();
const topbarOf = html => {
  const m = html.match(/<header class="topbar">[\s\S]*?book-nav\.js"><\/script>/);
  return m ? m[0] : null;
};

console.log('Pages found: ' + pages.length + '\n');

/* ---- 1. every internal link resolves ----------------------------------- */
console.log('Internal links:');
let checked = 0;
const broken = [];
for (const page of pages) {
  const html = read(page);
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const raw = m[1];
    if (/^(https?:|mailto:|data:|#|\/\/)/.test(raw)) continue;
    checked++;
    const target = path.resolve(path.dirname(path.join(ROOT, page)), raw.split(/[?#]/)[0]);
    if (!fs.existsSync(target)) broken.push(page + '  ->  ' + raw);
  }
}
for (const b of broken) console.log('             ' + b);
ok(broken.length === 0, checked + ' internal links resolve', broken.length + ' broken', 0);

/* ---- 2. every page carries the partial's topbar and book-nav mount ---- */
console.log('\nTopbar and book-nav mount:');
const noTopbar = [], driftTopbar = [];
for (const page of pages) {
  const got = topbarOf(read(page));
  if (got === null) { noTopbar.push(page); continue; }
  if (got !== TOPBAR.split('{{ROOT}}').join(depthPrefix(page))) driftTopbar.push(page);
}
for (const p of noTopbar) console.log('             no topbar + mount: ' + p);
for (const p of driftTopbar) console.log('             differs from assets/partials/topbar.html: ' + p);
ok(noTopbar.length === 0, 'every page has the topbar and mount', noTopbar.length, 0);
ok(driftTopbar.length === 0, 'all match the partial at their depth', driftTopbar.length + ' differ', 0);

/* ---- 3. the table of contents agrees with the disk and the registry ---- */
console.log('\nBook navigation (assets/js/nav-data.js):');
const win = {};
new Function('window', read('assets/js/nav-data.js') + '\n' + read('assets/js/tools-data.js'))(win);
const navUrls = [];
for (const section of win.BOOK_NAV) {
  for (const l of section.links || []) navUrls.push(l.url);
  for (const mod of section.modules || [])
    for (const ch of mod.chapters) for (const l of ch.links) navUrls.push(l.url);
}
// Outside sites (Additional Resources) are not pages here; they must be https.
const navExternal = navUrls.filter(u => /^[a-z]+:/.test(u));
const navInsecure = navExternal.filter(u => !u.startsWith('https://'));
const navMissing = navUrls.filter(u => !navExternal.includes(u) && !pages.includes(u));
for (const u of navInsecure) console.log('             not https: ' + u);
ok(navInsecure.length === 0, navExternal.length + ' outside links in the contents are https', navInsecure.length + ' not https', 0);
const liveTools = win.TOOLS.filter(t => t.status === 'live' && t.url).map(t => t.url);
const toolUnlisted = liveTools.filter(u => !navUrls.includes(u));
const navHidden = navUrls.filter(u => HIDDEN.has(u));
for (const u of navMissing) console.log('             not a page: ' + u);
for (const u of toolUnlisted) console.log('             live tool missing from the contents: ' + u);
for (const u of navHidden) console.log('             hidden page in the contents: ' + u);
ok(navMissing.length === 0, navUrls.length + ' contents links are pages', navMissing.length + ' missing', 0);
ok(toolUnlisted.length === 0, liveTools.length + ' live tools are in the contents', toolUnlisted.length + ' missing', 0);
ok(navHidden.length === 0, 'no hidden page is in the contents', navHidden.length, 0);

const leaks = [];
for (const page of pages) {
  if (HIDDEN.has(page)) continue;
  for (const m of read(page).matchAll(/href="([^"#?]+)/g)) {
    if (/^(https?:|mailto:|data:|\/\/)/.test(m[1])) continue;
    const target = path.relative(ROOT, path.resolve(path.dirname(path.join(ROOT, page)), m[1])).split(path.sep).join('/');
    if (HIDDEN.has(target)) leaks.push(page + '  ->  ' + m[1]);
  }
}
for (const l of leaks) console.log('             ' + l);
ok(leaks.length === 0, 'no visible page links to a hidden page', leaks.length, 0);
const notNoindex = [...HIDDEN].filter(p => !/name="robots" content="noindex"/.test(read(p)));
for (const p of notNoindex) console.log('             hidden but indexable: ' + p);
ok(notNoindex.length === 0, HIDDEN.size + ' hidden pages carry noindex', notNoindex.length, 0);

/* ---- 4. the three shared stylesheets ----------------------------------- */
console.log('\nShared chrome:');
for (const sheet of ['tokens', 'base', 'components', 'ui']) {
  const missing = pages.filter(p => !read(p).includes('css/' + sheet + '.css'));
  for (const p of missing) console.log('             ' + sheet + '.css missing: ' + p);
  ok(missing.length === 0, 'every page loads ' + sheet + '.css', pages.length - missing.length, pages.length);
}
/* ui.css overrides the tools' own styles by coming last, so it must stay last:
   nothing styling the page may follow it. */
const notLast = pages.filter(p => {
  const html = read(p);
  const i = html.indexOf('css/ui.css');
  return i >= 0 && /<link[^>]+stylesheet|<style/.test(html.slice(i));
});
for (const p of notLast) console.log('             a stylesheet loads after ui.css: ' + p);
ok(notLast.length === 0, 'ui.css is the last stylesheet on every page', notLast.length, 0);
const noUiJs = pages.filter(p => !read(p).includes('js/ui.js'));
for (const p of noUiJs) console.log('             ui.js missing: ' + p);
ok(noUiJs.length === 0, 'every page loads ui.js', pages.length - noUiJs.length, pages.length);

/* ---- 5. sitemap.xml agrees with what is on disk and what is noindex ---- */
console.log('\nsitemap.xml:');
const xml = read('sitemap.xml');
const locs = [...xml.matchAll(/<loc>https:\/\/taxvisual\.com\/([^<]*)<\/loc>/g)].map(m => m[1]);
const pageFor = loc => (loc === '' ? 'index.html' : loc.replace(/\/$/, '') + '/index.html');
const noindex = new Set(pages.filter(p => /name="robots" content="noindex"/.test(read(p))));

const ghost = locs.map(pageFor).filter(p => !pages.includes(p));
const listedStub = locs.map(pageFor).filter(p => noindex.has(p));
for (const p of ghost) console.log('             listed but not on disk: ' + p);
for (const p of listedStub) console.log('             noindex but listed: ' + p);
ok(ghost.length === 0, locs.length + ' listed URLs exist on disk', ghost.length + ' missing', 0);
ok(listedStub.length === 0, 'no noindex page is listed', listedStub.length, 0);

/* ---- 6. every stub is on the human site map, annotated ----------------- */
/* Only the listing inside <main> counts. The footer on that same page links
   to most of these stubs too, so searching the whole file would make this
   check pass no matter what — which is exactly what it did until a mutation
   test caught it. */
console.log('\nThe "to be built" backlog:');
const humanMain = (read('sitemap/index.html').match(/<main id="main">([\s\S]*?)<\/main>/) || [, ''])[1];
const listed = new Map();
for (const li of humanMain.matchAll(/<li>([\s\S]*?)<\/li>/g)) {
  const href = (li[1].match(/href="([^"#]+)"/) || [])[1];
  if (href) listed.set(href.replace(/^(\.\.\/)+/, ''), /to be built/.test(li[1]));
}
const backlog = [...noindex].filter(p => !NOT_BACKLOG.has(p) && !HIDDEN.has(p));
const unlisted = backlog.filter(p => !listed.has(p));
const unannotated = backlog.filter(p => listed.get(p) === false);
for (const p of unlisted) console.log('             not listed on /sitemap/: ' + p);
for (const p of unannotated) console.log('             listed but not marked "to be built": ' + p);
ok(unlisted.length === 0, backlog.length + ' stubs are listed on /sitemap/', unlisted.length + ' missing', 0);
ok(unannotated.length === 0, 'each is annotated "to be built"', unannotated.length + ' unmarked', 0);

/* ---- 7. every redirect stub lands on a real page, and is not listed ---- */
console.log('\nRedirect stubs:');
const badTarget = [], listedRedirect = [];
for (const r of redirects) {
  const m = read(r).match(/http-equiv="refresh" content="0; url=([^"]+)"/);
  if (m && EXTERNAL_REDIRECTS.has(m[1])) continue;
  const target = m && path.relative(ROOT, path.resolve(path.dirname(path.join(ROOT, r)), m[1])).split(path.sep).join('/');
  if (!target || !pages.includes(target)) badTarget.push(r + '  ->  ' + (m ? m[1] : '(no url)'));
  if (locs.map(pageFor).includes(r)) listedRedirect.push(r);
}
for (const b of badTarget) console.log('             ' + b);
for (const r of listedRedirect) console.log('             redirect listed in sitemap.xml: ' + r);
ok(badTarget.length === 0, redirects.length + ' redirects land on a page', badTarget.length + ' bad', 0);
ok(listedRedirect.length === 0, 'no redirect is listed in sitemap.xml', listedRedirect.length, 0);

console.log('\n' + (fail === 0
  ? 'All checks passed.'
  : fail + ' check(s) failed.'));
process.exit(fail === 0 ? 0 : 1);
