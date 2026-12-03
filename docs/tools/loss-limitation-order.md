# Loss Limitation Order (four hurdles, five years)

`tools/loss-limitation-order/index.html` · harness `tests/verify-loss-limitation-order.mjs`

> A partnership loss must clear four hurdles in order: **basis** (§704(d)),
> **at-risk** (§465), **passive activity** (§469), then **excess business
> loss** (§461(l)). Each hurdle keeps its own carryforward, and each waits for
> something different. Basis waits for basis. At-risk waits for money at risk.
> Passive waits for passive income or a sale. §461(l) turns its excess into an
> NOL.

Hurdles 1–3 and the sale are ported from the **"Loss Limitation Order"** tab of
the ACCTG 410 workbook. The tab's five-year example is the default scenario,
and every row from 19 to 87 is a harness check figure. That example
reproduces exactly under either year's figures. The tab leaves out §461(l),
debt and material participation (A95). Those are additions, checked by hand.

## Layout

- **Facts row** (blue): filing status, the §461(l)/NOL figures year, ownership
  share, cash basis at the start of year 1, share of nonrecourse debt,
  participation, the sale year, and the cash received on the sale. Two
  scenario links: the workbook's passive limited partner, and an active owner
  whose debt-financed loss trips basis, at-risk and §461(l) in year 1.
- **Answer band** (purple): the loss deducted in the selected year, plus one
  sentence naming each hurdle that held something back.
- **The ledger**: one column per year. Per-year facts sit at the top of each
  column: the partnership result, contributions, other passive income, and
  AGI before the partnership. Below them are the computed share, then one row
  per hurdle and the NOL row, then *Loss deducted* and *AGI*.
  - Each hurdle cell draws the loss tested on one scale shared by the whole
    grid. The part that passes is slate, the part held is amber and hatched,
    a loss that dies on the sale is red and cross-hatched, and a black tick
    marks the limit.
  - Clicking a cell selects that year and opens a pop-up with the cell's
    calculation. The `binds` marker is on the limit row.
  - Columns after the sale grey out. The NOL row keeps running.
  - On a narrow screen the grid scrolls sideways in a labelled region, with
    a sticky label column.
- **Where the loss went**: a part-to-whole bar of the total loss over five
  years: deducted, still carried (by hurdle), and lost on the sale. This is the
  workbook's Step 8.
- **Disclosures**: a year-by-year calculation table and scope/sources.

## Model

`lossOrder(facts)` returns per-year objects `b`, `a`, `p`, `e`, `o` (basis,
at-risk, passive, §461(l), NOL). Each has `test`, `limit`, `pass` and `hold`.

| Step | Rule | Workbook |
|---|---|---|
| Basis | `limit = begin + contributions + income`; tested = loss + held; ending basis = limit − pass | rows 27–34 |
| Sale | amount realized = cash + debt share (§752(d)); gain = realized − ending basis | rows 69–71 |
| At-risk | `limit = begin + contributions + income (+ gain in the sale year)`; tested = basis pass + held | rows 40–46 |
| Passive | limit = passive income (share income + other passive + gain); no limit in the sale year or under material participation | rows 53–63 |
| §461(l) | limit = business income (same three items) + threshold; excess → NOL | — |
| NOL | carried in × min(1, 80% × (AGI before NOL − standard deduction)); used only in later years | — |
| AGI | AGI before + share income + gain (a loss capped at −3,000) − §461(l) pass − NOL used | rows 75–79 |

**Deliberate choices beyond the tab:**

- **Debt share.** It is in basis from year 1 but never at risk, and held
  constant. This is the only way to make hurdle 2 differ from hurdle 1, which
  is why the tab says its at-risk amount "equals basis here".
- **Gain adds to the amount at risk** in the sale year (income from the
  activity). With no debt this changes nothing, because nothing is held at
  risk.
- **On the sale**, losses held by basis or at-risk are counted as *lost*. Held
  passive losses are freed. Basis is reduced by the loss allowed under
  §704(d) even when §465 holds it, and the amount at risk is reduced by the
  loss allowed under §465.
- **Negative AGI** makes the part of the §461(l)-allowed loss beyond all income
  an NOL as well, without the §172(d) modifications. Without this, five-year
  reconciliation would fail.

**Figures:** §461(l) $313,000 / $626,000 (2025, Rev. Proc. 2024-40 §2.32, via
the Form 461 instructions) and $256,000 / $512,000 (2026, Rev. Proc. 2025-32
§4.31). The 2026 figure was confirmed only from secondary reproductions of the
revenue procedure, so re-check it against the IRS PDF. Standard deduction
$15,750 / $31,500 (2025) and $16,100 / $32,200 (2026), used only for the NOL's
80% limit. The selected year's figures apply to all five years.

## Harness

`node tests/verify-loss-limitation-order.mjs tools/loss-limitation-order/index.html`
(the path argument is required). The harness checks:

- every workbook row under both years' figures;
- the no-sale, early-sale, debt, debt-and-sale and material-participation
  cases;
- the active-owner scenario's §461(l) and NOL figures by hand;
- the joint threshold, a negative-AGI NOL, the 80% limit, and a passive
  owner whose §461(l) bites only in the sale year;
- a loss on the sale;
- 4,000 random scenarios. Each must reconcile (loss = deducted + carried +
  lost), keep every hurdle non-negative, and respect the order.

## Known limitations

- The selected year's threshold and standard deduction are used for all five
  years. Later years are indexed and not reviewed.
- Taxable income for the NOL limit is approximated as AGI less the standard
  deduction.
- Other passive income and the sale gain are treated as business income for
  §461(l).
- Not modelled: distributions, recourse and qualified nonrecourse debt,
  changing debt shares, §751, the $25,000 rental allowance and real estate
  professionals, losses from other passive activities, at-risk recapture,
  related-party or installment sales, partial dispositions, changes in
  participation between years, and married filing separately.
- The capital loss carryover from a loss on the sale is not followed.
