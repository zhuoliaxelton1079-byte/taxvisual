# Unified Transfer Tax (two gift years and death, one schedule, one credit)

`tools/unified-transfer-tax/index.html` · harness `tests/verify-unified-transfer-tax.mjs`

> Gifts during life and the estate at death climb one rate schedule on a
> cumulative total, against one lifetime credit. Each transfer pays only the
> tax its own slice adds above the credit line. So the gift taxes and the
> estate tax add up to one tax on everything given away.

The tool ports the **"Gift Tax"** and **"Estate Tax"** tabs of the ACCTG 410
workbook, chained the way the workbook chains them: Gift Tax B74:C74 feed
Estate Tax B50 and B53. The tabs' example (gifts in 2006 and 2016, death in
2026) is the default. Every figure in Gift Tax rows 10–74, the rate schedule
C86:C97 and Estate Tax rows 29–66 is a harness check figure.

This tool replaced the separate Gift Tax and Estate Tax tools built earlier
the same day, which were never committed. The user asked for one tool that
shows the unified concept.

## Layout

- **Three transfer buttons**: 1 · gifts, 2 · gifts, 3 · death. Each shows its
  taxable slice and its tax, and selecting one shows its facts. Colors run
  slate → teal → rose, an ordered sequence.
  - **Gift facts**: the year, plus four donees with a fair-market-value input,
    a donee type (individual, U.S.-citizen spouse, charity) and a thin bar
    splitting the gift into excluded, deducted and taxable.
  - **Death facts**: the year and marital status; the property (giving the
    gross estate); the debts and bequests (giving the taxable estate); and
    read-only rows carried from the gift years: adjusted taxable gifts, the
    gift tax payable on them, and the cumulative base.
  - **Year order is enforced**: the first gift year is earlier than the
    second, and death is no earlier than the second gift year.
- **Answer band** (purple): the selected transfer's tax and one sentence on
  why. The Form 709 or Form 706 lines open in a pop-up.
- **The staircase**:
  - The x-axis is cumulative taxable transfers and the y-axis is the tax on
    them. The schedule is drawn exactly through its bracket knots.
  - The three slices join end to end on the curve.
  - Each slice ends in a column: tax paid earlier (hatched), credit used
    (grey), tax due now (purple) and credit left (dashed).
  - The dashed credit line for the selected transfer meets the curve at a
    hollow dot.
- **"One tax on $X of transfers"**: a part-to-whole bar of the tax on all
  transfers, split into credit used, gift tax for each year, estate tax, and
  any unused credit. It also gives the transfer tax paid and the average rate
  (Estate Tax B64, B66).
- **Disclosures**: both forms' lines, the exclusion table, and scope and
  sources.

## Model

- `giftYear` and `giftTax` compute Form 709 lines a–o.
- `estateTax` follows Estate Tax B36–B57.
- `unifiedTransfer(state)` chains them. It returns `events` (one per
  transfer, in the same shape: `x0, x1, t0, t1, paidBefore, due, left, room,
  reach`) and `lifetime`.

**The credit line** for each transfer:

- **Gift year:** `room = tax(earlier) + credit available`. The harness proves
  this equals `max(tax(earlier), j + gift tax paid earlier)`.
- **Death:** `room = tax(basic exclusion) + gift tax paid`.

Tax due is the part of the column above the line. Because tax paid uses no
credit, the 2016 line sits at $7,926,000 of transfers, not at the $5,450,000
exclusion. At death the line sits at $17,476,000, so only the last $959,080
is taxed, at 40%: $383,632.

**The unified identity**, which is the point of the tool:

`tax(all transfers) = credit used + Σ gift tax + estate tax`

For the default this is 7,319,832 = 5,945,800 + 990,400 + 0 + 383,632. The
credit used never exceeds one credit, the death-year credit. Over 6,000
generated lifetimes, the harness checks this identity. It also checks the
column-above-the-line rule for every transfer, the credit line meeting the
curve where it is drawn, and the drawn polyline.

**Additions beyond the tabs:**

- a "Spouse" donee type; the workbook deducts any non-individual donee, so
  this follows the same rule;
- a scenario link: the same gifts in 2018 and 2026, where no gift tax is
  paid and all the transfer tax falls at death.

## Known limitations

- **Rate schedule:** the current schedule is applied to every year (the
  workbook's simplification), and a warning shows when that matters. Gift tax
  payable is subtracted at death as paid, not recomputed with Worksheet TG.
- **Earlier gifts:** the model covers two gift years only, with no taxable
  gifts before the first.
- **Not modelled:**
  - gift splitting;
  - future interests;
  - a non-citizen spouse;
  - GST tax;
  - §2503(e) payments;
  - portability (DSUE);
  - state taxes;
  - anti-clawback;
  - the 2010 election (flagged with a note);
  - alternate or special-use valuation;
  - §2035(b);
  - basis (§§1014, 1015).
- **Exclusion table:** the table is the workbook's. It was compared with the
  published amounts from memory on 2026-10-31, not re-fetched from the IRS.
