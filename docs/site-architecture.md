# Site architecture

TaxVisual is a hand-authored static site: no build step, no framework, no npm. Every page is a plain HTML file with `<link>`/`<script src>` references to shared assets. This document is the reference for the folder layout and the tool registry; see the root `README.md` for the day-to-day "add a tool" recipe.

## Folder layout

**Every committed file is a public URL.** GitHub Pages serves the whole branch,
and `.nojekyll` switches off the filtering that would otherwise skip
underscore-prefixed paths. So `docs/`, `tests/`, `CONTRIBUTING.md` and
`assets/partials/` are all live and fetchable today — that is accepted, they are
plain text about an open-access project. What must *not* be committed is source
material: see `_source/` below.

```
/
  index.html              homepage — hero, featured tool, explore, offerings
  CNAME                   custom domain for GitHub Pages ("taxvisual.com")
  .nojekyll                disables GitHub Pages' default Jekyll processing
  robots.txt
  sitemap.xml
  README.md

  /_source                NOT COMMITTED — gitignored, never published.
                          Source material the site is built from but never
                          serves: design-tool exports, reference PDFs, scans.
                          The gitignore is the only thing keeping it off the
                          live site; `.nojekyll` means the underscore does not
                          protect it, so never `git add -f` this folder.

  /data analytics           NOT COMMITTED — gitignored, never published. A
  /sample tax return …/     Python teaching workspace and a practice-return
                            PDF that happen to live beside the site. Same
                            reasoning as /_source: every committed file is a
                            public URL. The one file the site needs out of
                            them is the built dashboard, copied to
                            /dashboard/irs-soi/ and committed from there.

  /assets
    /css                  tokens.css    design tokens (color, type, space)
                           base.css      reset, elements, container, print
                           components.css  topbar, footer, buttons, cards
                           home.css      homepage composition only
    /js                    tools-data.js (the registry), render.js, reveal.js,
                           nav-data.js + book-nav.js (the left table of
                           contents — see "The left table of contents")
    /img                   logo.svg       the lockup: mark + wordmark
                           logo-mark.svg  the symbol on its own
                           favicon.svg    the symbol on a filled tile
    /partials              reference copies of the topbar (+ book-nav
                           mount) and footer markup — not fetched at runtime,
                           just a copy/paste source of truth for the chrome

  /tools
    index.html              two tabs: "All tools" (the catalog, rendered from
                            the registry) and "1040 preview" (/review/1040/
                            embedded via ?embed=1, lazily mounted on first
                            open). The preview is deliberately NOT in
                            tools-data.js — it is a tab, not a catalog card.
    /_starter               copy this folder to start a new tool
    /<tool-slug>            one folder per live/in-progress tool

  /dashboard                the IRS data report, linked from /resources/
    index.html              one page: the IRS SOI explorer, hosted in a
                            same-origin iframe, sized to its content by script
                            and falling back to a CSS height under file://,
                            where the measurement is blocked.
    /irs-soi
      index.html            GENERATED — do not hand-edit. The IRS Statistics
                            of Income explorer for TY2023: one self-contained
                            243 KB file with its CSS, JS and data inlined, no
                            external requests. Built by build_dashboard.py in
                            the gitignored "data analytics/" working folder,
                            from 15 IRS workbooks, then copied here:

                              py "data analytics/sessions/irs-2023-dashboard/build_dashboard.py"
                              cp "data analytics/sessions/irs-2023-dashboard/index.html" \
                                 dashboard/irs-soi/index.html

                            So the artifact is committed but its generator is
                            not — the generator is teaching material that must
                            stay off the live site. It carries no site chrome
                            by design, which is why verify-links.mjs exempts it
                            via EMBEDS, and robots.txt disallows it so it is
                            not indexed as an orphan beside /dashboard/.

  /services                 HIDDEN since December 2026 (see "Hidden pages")
    index.html              the three offers, who we work with, how an
                            engagement works, engagement terms
    /overview               the October 2026 homepage, moved here verbatim
    /walkthrough            return walkthroughs (recorded, white-labelled)
    /planning               planning packages built from explorable memos
    /training               firm training and custom tools

  /samples                  HIDDEN: the portfolio hub and its sample memo

  /review                   the sample return walkthrough — one link,
                            "Whole-return practice", under Additional Resources in the
                            left table of contents
    index.html              overview of the sample and the pages below
    /1040                   the walkthrough itself. Also embedded as the "1040
                            preview" tab on /tools/, via ?embed=1, which hides
                            its topbar and footer so the host page's chrome is
                            not drawn twice. Visited directly it is unchanged.
    /flow-map               the same sample return, as a flow map
    /how-it-works           what it reads and what it cannot
    /privacy                data handling for the public sample

  /resources                "Additional Resources": dashboard, methodology,
                            and links out for tax policy
  /learn                    linked from /resources/ pages
    /guides                 concept guides — to be built
    /glossary               to be built

  /about                    HIDDEN
    /team                   HIDDEN
  /methodology              sourcing/assumptions/update-cadence policy
  /contact                  HIDDEN — "Start an enquiry"
  /updates                  changelog — to be built

  Redirect stubs (retired URLs, kept so old links land; no chrome, noindex):
  /consulting/              → /services/
  /consulting/planning/     → /services/planning/
  /training/ and /training/{team,workshops,on-demand}/  → /services/training/
  /learn/                  → /resources/
  /learn/textbook/          → the Pressbooks book (off-site)
  /community/               → /contact/
  /sitemap                  human-readable index of every page

  /docs
    site-architecture.md         this file
    project-status.md            where the project stands; read this first
    interactive-tool-pattern.md  the recipe for building another tool
    review-service.md            the Return Review section, in full
    /tools
      <tool-slug>.md             tool-specific docs (data, design notes, history)
      extract-statute.py         pulls verbatim statute text for source panels

  /tests                  one harness per tool, plus one for the whole site
    README.md             what each asserts, and how to add one
    verify-<tool>.mjs     runs the shipped page against its workbook tab
    verify-links.mjs      site-wide: links, nav, markers, sitemap, backlog

  /.github                issue templates and the pull request template
```

## Site map

Every page is a `<dir>/index.html`. That gives clean public URLs (`taxvisual.com/tools/`) with no server configuration, while links stay written as `tools/index.html` so double-click `file://` preview keeps working.

Since December 2026 the site is a supplemental learning site: an interactive companion to the open textbook *Fundamentals of Federal Taxation* (<https://wisconsin.pressbooks.pub/taxation/>, 7 modules, 30 chapters), used alongside it to teach individual and business taxation. Navigation follows the book. The professional-services pages from the October 2026 reorganisation are still served at their URLs but are hidden: see "Hidden pages" below.

```
TOPBAR:  [Contents]  TaxVisual  Interactive companion to Fundamentals of Federal Taxation   Read the textbook ↗
LEFT:    the book's table of contents (assets/js/nav-data.js), a drawer
         opened by the Contents button

  Start here            Home
  Individual Taxation   Module 1–4 → chapters 1.1–4.4 → the tools for each chapter
  Business Taxation     Module 5–7 → chapters 5.1–7.5 → the tools for each chapter
  Additional Resources  one collapsible row, like a module (collapse: true in
                        nav-data.js): Whole-return practice (/review/), then outside sites
                        in a new tab: IRS Statistics of Income, CBO, Tax Policy
                        Center, Tax Foundation, Penn Wharton Budget Model,
                        PolicyEngine

FOOTER:  one note, no links. The sidebar is the only navigation.

/                          Home: what the site is, how to use it with the book
/tools/                    Catalog + the "1040 preview" tab
/tools/<slug>/             One folder per tool, listed under its chapter(s)
/review/                   Sample return overview — "Whole-return practice" in
                           Additional Resources; links on to the four pages below
/review/1040/              The sample walkthrough — also a Tools tab
/review/flow-map/          The sample return as a flow map
/review/how-it-works/      What it reads, what it cannot
/review/privacy/           Data handling for the public sample
/resources/                Additional Resources (reference hub)
/dashboard/                The IRS SOI data report
/learn/guides/             Concept guides            — to be built
/learn/glossary/           Glossary                  — to be built
/methodology/              Sourcing and update policy
/updates/                  Changelog                 — to be built
/sitemap/                  Human-readable page index

Hidden (served, noindex, linked from no visible page)
/services/ and /services/{overview,walkthrough,planning,training}/
/samples/ and /samples/real-marginal-rate/
/about/, /about/team/, /contact/

Not indexed
/tools/_starter/           Template. Disallow-ed in robots.txt and noindex.
/dashboard/irs-soi/        Generated embed. Disallow-ed in robots.txt, in
                           neither sitemap, and exempt from verify-links.mjs
                           via EMBEDS — see "Embedded artifacts" below.
Redirect stubs             see the folder layout above. verify-links.mjs
                           checks each lands on a real page (section 7);
                           /learn/textbook/ is the one that leaves the site,
                           for the Pressbooks book (EXTERNAL_REDIRECTS).
```

### The left table of contents

The sidebar is the site's navigation. It is **data, not markup**:

- `assets/js/nav-data.js` holds `window.BOOK` (the textbook's title and URL) and `window.BOOK_NAV`: top-level groups → modules → chapters → links. Chapter numbers and titles are the textbook's, and each chapter carries its Pressbooks URL (`/taxation/chapter/<n-n>/`). A chapter with no links is greyed (and read out as "no tools yet"); each chapter has a book-icon link to its Pressbooks page, and each module summary shows how many tools it has. A tool two chapters teach is listed under both (Loss Limitation Order: 3.3 and 6.2).
- `assets/js/book-nav.js` renders it into the mount every page carries straight after its topbar:

  ```html
  <nav id="book-nav" class="book-nav" aria-label="Book contents" data-root="{{ROOT}}" hidden></nav>
  <script src="{{ROOT}}assets/js/nav-data.js"></script>
  <script src="{{ROOT}}assets/js/book-nav.js"></script>
  ```

  The scripts run synchronously in place, so the sidebar exists before the page paints. They mark the current page `aria-current="page"`, open the module(s) that hold it, and remember which modules a visitor opened (sessionStorage).
- Layout is in `components.css`. The sidebar is **hidden until asked for, at every width**: the topbar's **Contents** button opens it as a drawer (`position: fixed`, `--book-nav-width` wide, below the sticky topbar) over the page, with a backdrop. The button again, Esc, the backdrop, or following a link closes it, and Esc returns focus to the button. Pages keep their full width, so no page's own markup had to change, including the tool pages that have no `<main>` wrapper. Below 600px the topbar's textbook link gives way to the wordmark; the drawer starts with the same link.
- **Embedded (`?embed=1`) renders nothing.** The textbook's H5P activities frame tool pages this way (`tools/gift-dual-basis/?embed=1` today), and so does the 1040 tab on `/tools/`. CSS also hides the sidebar under `body.embed`.

- **Chapter breadcrumb.** On a page that a chapter lists, `book-nav.js` also inserts `nav.chapter-bar` straight after the mount: module, chapter number and title, "Also in chapter n.n" when two chapters list the page, and a "Read chapter n.n" link to the textbook. Pages no chapter lists get none.
- **`/tools/`** uses the same data: `TaxVisual.renderToolGrid(mount, { groupByBook: true })` (in `render.js`) groups the cards by module and chapter; tools no chapter lists close the page under "In development".

There is no longer a per-section `aria-current` on the topbar, and no `SECTION_OF` map.

### Hidden pages

`HIDDEN` in `tests/verify-links.mjs` lists them. A hidden page keeps its URL and the shared chrome, carries `noindex`, is absent from `sitemap.xml` and `/sitemap/`, and no visible page links to it (the harness checks all four). Hidden pages may link to each other. `services/overview/` holds the October homepage verbatim, moved when the homepage became the course landing page. To bring a page back, take it out of `HIDDEN`, remove its `noindex`, list it in both sitemaps and add it to `nav-data.js`, in one commit.

### The "to be built" convention

Three pages are scaffolding (glossary, guides, updates). Three rules keep a scaffolded page from quietly becoming a half-real one:

1. It carries `<meta name="robots" content="noindex">`
2. It is **absent** from `sitemap.xml`
3. It is listed on `/sitemap/` annotated `to be built`

When a page gets real content, reverse all three in the same commit. Each stub uses the `.placeholder` component, which states what will go there and offers a live next step — an unfinished page should still be useful. Grep for `placeholder` to see the whole backlog.

### What a new page has to touch

| Adding… | Files to edit |
|---|---|
| Any real page | its own `index.html` (topbar + mount + footer copied from the partials at its depth), plus one `<url>` in `sitemap.xml`, one line on `/sitemap/`, and one link in `assets/js/nav-data.js` |
| A stub | its own `index.html` (with `noindex`) and one annotated line on `/sitemap/` — **not** `sitemap.xml` |
| A tool | the above, plus one entry in `assets/js/tools-data.js`; its `nav-data.js` link goes under the chapter(s) that teach it |
| A chrome change | `assets/partials/topbar.html` or `footer.html` first, then the same block in **every** page |
| An embedded artifact | its own file, plus its path in `EMBEDS` in `tests/verify-links.mjs` and a `Disallow` in `robots.txt` — and **nothing** in either sitemap |

`/tools/` needs no edit when a tool is added — it renders from the registry.

Then run `node tests/verify-links.mjs`. It checks every row of that table mechanically: the links resolve, every page carries the partial's topbar and mount at its depth, every `nav-data.js` link is a page and every live tool is in it, no visible page links to a hidden one, a real page is in `sitemap.xml`, and a stub is out of it but annotated on `/sitemap/`.

### Embedded artifacts

An *embedded artifact* is a generated, self-contained page that the site serves
only inside an iframe — today that is just `/dashboard/irs-soi/`. It is not a
page in the site's sense: it carries no topbar, no footer and none of the three
shared stylesheets, because the page hosting it already supplies all of that.

Three consequences, all of them deliberate:

- `verify-links.mjs` would otherwise fail it on the nav and stylesheet checks,
  so its path is listed in `EMBEDS` and filtered out of `pages`.
- It is absent from `sitemap.xml` **and** from `/sitemap/`. It is not a stub,
  so it takes no "to be built" annotation; it is simply not a destination.
- `robots.txt` disallows it, so it is not indexed as an orphan competing with
  the page that embeds it.

The host page owns the framing: a visible "Open full screen" link (the escape
hatch out of a nested scroll region), a same-origin script that measures the
frame and grows it to its content, and a CSS fallback height for `file://`,
where that measurement is blocked. Embedded pages that declare
`color-scheme: light` stay light inside a dark-themed host — an iframe cannot
inherit the theme, and that is accepted rather than worked around.

### Embedding a real page is a different thing

`/tools/` embeds `/review/1040/` the same way, but that page **is** a site page:
it keeps its URL, its chrome, its sitemap entry and its nav marker. It is not in
`EMBEDS`, it is not robots-disallowed, and it is verified like any other page.
Only the framing is shared. The switch is a `?embed=1` query the page reads for
itself:

```js
if (new URLSearchParams(location.search).get('embed') === '1') {
  document.body.classList.add('embed');
}
```

`body.embed` then hides `.topbar`, `.site-footer` and `.skip-link` in that page's
own stylesheet. The left table of contents needs no such rule: `book-nav.js`
reads the same query and renders nothing. The markup stays in the DOM on
purpose: `verify-links.mjs` asserts every page carries the partial's topbar,
and hiding is not removing.

Two framing details differ by host, and both are load-order bugs waiting to
happen:

- A frame behind a **tab** carries its address in `data-src` and is mounted on
  first open, so a second page is not downloaded before anyone asks for it. An
  iframe inside a `hidden` panel still loads if `src` is set up front.
- A frame whose `src` is **in the markup** can finish loading before the page
  script runs, in which case its `load` event has already fired and the
  measurement never happens. `/dashboard/` checks `readyState === "complete"`
  after attaching the listener for exactly this reason.

## The design system

Every page loads the same three stylesheets in this order, then optionally its own, then the UI layer:

```html
<link rel="stylesheet" href="{{ROOT}}assets/css/tokens.css">
<link rel="stylesheet" href="{{ROOT}}assets/css/base.css">
<link rel="stylesheet" href="{{ROOT}}assets/css/components.css">
```

Then, **last in every `<head>`**, the UI layer:

```html
<link rel="stylesheet" href="{{ROOT}}assets/css/ui.css">
<script defer src="{{ROOT}}assets/js/ui.js"></script>
```

`ui.css` comes after a page's own `<style>` and after `tool-scope.css`, so one file holds the rules every page and every tool must share without editing each tool:

- **Accessibility floor**: form controls in the site's fonts, a visible focus ring on date fields, 24px minimum hit areas (sliders, checkboxes, summaries, standalone link buttons, chart hot-spots), `<code>` in Plex Mono. Inline text buttons inside a sentence are exempt, as WCAG 2.5.8 allows.
- **One control shape**: every boxed button, select and input uses `--radius-control` (6px); buttons settle 1px when pressed.
- **Microinteractions**: `<details>` open and close with a short height transition where the browser can animate to `auto`; `ui.js` tints a result figure (a number at 20px or larger) for about a second when it changes after the reader's own edit (`.is-updated`). No motion under `prefers-reduced-motion`.

Its selectors are element-only or single-class on purpose, so a tool that styles a control deliberately keeps its own look. `verify-links.mjs` fails if any page lacks `ui.css` or `ui.js`, or loads a stylesheet after `ui.css`.

**Two rules keep this coherent:**

1. **Never write a raw color, font-size, or spacing value at the use site.** If the value you need isn't in `tokens.css`, add it there first. The one sanctioned exception is the `@media print` block in `base.css`, which is deliberately black-on-white because paper is not a theme.
2. **Reference colors only through the semantic tokens** — `--paper`, `--surface`, `--ink`, `--muted`, `--rule`, `--accent`, `--on-accent`. Those names are redefined per theme, so dark mode costs nothing at the use site. Hard-coding a hex is what previously left the topbar stuck white on a black page.

`--on-accent` exists because the correct text color on an accent fill flips between themes: white on the dark-green light accent (7.7:1), near-black on the light-teal dark accent (7.3:1). White in both would fail at 2.5:1 in dark mode.

Typography is the IBM Plex superfamily: **Serif** for headings and prose, **Sans** for UI chrome, **Mono** for figures and tabular data.

Breakpoints are **900px** (multi-column layouts collapse) and **600px** (chrome stacks). Keep new media queries on these two values rather than inventing more.

### Themes

Dark mode follows the OS by default. A page can pin itself with `data-theme="light"` or `data-theme="dark"` on `<html>`, which is also the easiest way to eyeball both themes while developing.

## Path scheme

All asset and nav links are **relative**, not root-relative (`../assets/...`, not `/assets/...`), so any page can still be opened directly in a browser (double-click, no server) before it's deployed. Depth-by-depth:

- Root pages (`index.html`): `assets/...`
- One level deep (`services/`, `samples/`, `tools/`, `resources/`, `dashboard/`, `review/`, `about/`, …): `../assets/...`
- Two levels deep (`tools/<slug>/`, `services/planning/`, `review/1040/`, `learn/guides/`, …): `../../assets/...`

`tools/_starter/index.html` already has the correct `../../` depth filled in — copy it rather than recomputing paths by hand.

## The tool registry (`assets/js/tools-data.js`)

Two plain JS globals, loaded via `<script src>` (not JSON/`fetch()`, so pages still work under `file://`):

- **`window.CATEGORIES`** — `{ key, label }` topic tags. Edit this list anytime a tool doesn't fit an existing category.
- **`window.TOOLS`** — one entry per tool:

  | Field | Meaning |
  |---|---|
  | `slug` | folder name under `/tools/` |
  | `title`, `description` | shown on the card |
  | `category` | a `CATEGORIES` key |
  | `status` | `live`, `in-progress`, or `planned` |
  | `url` | site-root-relative path (e.g. `tools/my-tool/index.html`), or `null` if not live |
  | `order` | sort weight, lower first |
  | `featured` | `true` to show on the homepage |
  | `facts` | optional `[{ label, value }]`, shown as the key-facts table in the homepage spotlight (e.g. tax year, jurisdiction, filing status) |

`assets/js/render.js` exposes two renderers over that registry. Every consuming page passes its own `basePath` (`''` at root, `'../'` one level deep, `'../../'` two levels deep) so the same registry entries resolve correctly regardless of which page is rendering them.

- **`TaxVisual.renderToolGrid(mountEl, options)`** — builds the `.tool-card` grid. `options.onlyFeatured` filters to homepage cards; `options.groupByCategory` renders the full grouped catalog used by `/tools/`.
- **`TaxVisual.renderToolLinks(mountEl, { basePath })`** — renders the same registry as a plain link list grouped by category, used by `/sitemap/`. Live tools become links; anything else is plain text annotated with its status.
- **`TaxVisual.renderSpotlight(mountEl, { basePath })`** — used by the homepage. Renders the highest-priority live tool as a full feature block (with its `facts` table, if it has one), followed by a one-line note naming everything still in development. A new tool promotes itself onto the homepage the moment its `status` becomes `live`.

## GitHub Pages + custom domain

1. Repo Settings → **Pages** → **Deploy from a branch** → `main` → `/ (root)`.
2. `.nojekyll` (already at repo root, empty file) — without it, GitHub Pages' default Jekyll build can treat underscore-prefixed paths (like `/tools/_starter/`) specially and may reprocess other files unexpectedly.
3. `CNAME` (already at repo root) contains exactly `taxvisual.com`.
4. In GoDaddy DNS for `taxvisual.com`:
   - Four apex `A` records → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`.
   - A `www` `CNAME` record → `<github-username>.github.io`.
5. In the repo's Pages settings, add the custom domain, wait for DNS to verify, then enable **Enforce HTTPS**.

## Note on this OneDrive-synced folder

The working copy lives under a syncing `OneDrive - UWGB` path. Git occasionally hits a transient `.git` lock error under active OneDrive sync — usually resolved by simply retrying the command. If it becomes a recurring problem, move the working copy outside the OneDrive tree and rely on GitHub itself as the backup/remote.

## The brand mark

Three files, one idea:

| File | What it is | Use it for |
|---|---|---|
| `logo.svg` | the lockup — symbol, wordmark and one shared ledger rule | anywhere the logo travels as a single asset: decks, docs, social, a partner's page |
| `logo-mark.svg` | the symbol alone | tight square spaces, and the copy inlined into the topbar |
| `favicon.svg` | the symbol on a filled tile | the browser tab; it carries its own colors |

The symbol is the site's own picture reduced until it survives 16px: three
ascending columns standing on a ledger rule — the progressive bracket staircase
every tool here ends up drawing — with the tallest column split by a small gap
and a lighter tip, which is the part-to-whole bar the tools draw second. It
claims nothing the site does not actually do.

The lockup adds the name, and sets it **on the same rule the columns stand on**.
That shared baseline is the point: it is what keeps the pairing from reading as
a stock bar-chart icon with a company name beside it, and it echoes the ruled
page the whole site is set on. The wordmark is pinned to its measured width with
`textLength`, so a machine without IBM Plex Serif condenses the fallback to fit
rather than running the word past the end of the rule.

The topbar on every page now uses the deep-teal wordmark artwork instead,
as an `<img class="brand-logo">` inside `.brand--wordmark` (styled in
`components.css`). Pages load the 648px copies,
`assets/img/taxvisual-logo-deep-teal-648.png` and `taxvisual-logo-dark-648.png`
(3x the width they are drawn at); the 2172px masters stay beside them as the
source. The artwork has fixed
teal and charcoal colors, so in dark mode it sits on a light paper tile rather
than following the theme. The SVG symbol and lockup above remain for the
favicon and anywhere else that needs vector art.

Three things to know before changing it:

1. **The topbar markup is hand-duplicated into every page**, like the rest of
   the chrome — `assets/partials/topbar.html` is the source of truth.
2. **`favicon.svg` carries its own colors**, because a favicon cannot inherit
   the page's. Both theme pairs are literal hex lifted from `tokens.css`, and
   both are already contrast-verified there. It switches on
   `prefers-color-scheme` inside the file; browsers that ignore that get the
   light pair.
3. **An XML comment may not contain a doubled hyphen.** Writing the custom
   property names out in full (`--accent`) inside a comment makes the SVG
   invalid and the icon disappears with no error anywhere. This bit once.
