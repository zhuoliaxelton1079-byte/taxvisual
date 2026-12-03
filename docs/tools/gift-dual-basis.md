# When a Gift Has Lost Value (IRC §1015(a))

`tools/gift-dual-basis/index.html` · harness `tests/verify-gift-dual-basis.mjs`

> When property is worth less than the donor's basis on the day it is given, the
> donee has two bases: the donor's basis for measuring a gain, and the value on
> the gift date for measuring a loss. A sale between them gives neither. The
> decline while the donor held the property is deducted by no one, unless the
> donor sells first.

The first tool on the site built with a **drag library** rather than hand-written
SVG, and the first that is also embedded in a course reading.

## How it is built

| Part | Where | Notes |
|---|---|---|
| Model | inline `<script>` in `index.html` | four pure functions: `giftBasis`, `saleResult`, `lostLoss`, `donorSellsFirst`. Every number, zone and sentence on the page comes from them, and the harness extracts them from the shipped file. |
| Page controller | same `<script>` | state, the predict step, the native controls, the readout and the "Try this" tracking. Exposes `window.GiftModel` to the chart. |
| Chart | `gift-dual-basis.js` | **prebuilt** from [Dragology](https://github.com/declarative-dragging/dragology) 0.2.0 + React 19, pinned. The site still has no build step: the bundle is committed like an image. **Do not edit it by hand.** Its source and build live outside this repo, with the course materials that commissioned it (`3_Develop/1_Foundation/concept_models/gift-dual-basis/` in the Pressbook workspace); rebuild there and commit the output here. |

The chart only draws a state and turns drags into new states. If it fails to load,
the native controls, the answer and the readout still work.

## Two voices

`?embed=1` hides the site chrome (the `review/1040` pattern), shows an "Open full
screen" link, and switches the example to a personal one ("your aunt", "you") for
the course reading it is embedded in. Without it the page speaks of the donor and
the donee. The model and numbers are the same in both.

## The experience

- **Predict first.** The model stays closed until the reader answers "If the donee
  sells for $40,000, what does the donee report?" (Skippable on the public page, not
  in the course.) Showing the chart first would give the answer away.
- **Three facts**, each a slider with an exact-amount box and a draggable handle on
  the line: donor's basis, value on the gift date, sale price. All snap to $1,000.
- **The visual**: loss zone, gain zone and a hatched middle band on one value line;
  the purple sale line is the current answer; a bracket marks the drop while the
  donor held the property.
- **Answer** panel: the result, one sentence naming the basis that applies, the
  holding period, and the drop nobody can deduct.
- **Donor sells first** view: the donor's loss (or gain) on a sale at the gift-date
  value, and the cash the donee receives.
- **Try this**: three prompts; when all three are done, the one-sentence insight appears.

## Check figures (all in the harness)

| Facts (basis / gift-date value / sale) | Result | Source |
|---|---|---|
| $100,000 / $90,000 / $95,000 | neither | Treas. Reg. §1.1015-1(a)(2) example |
| $50,000 / $30,000 / $40,000 | neither | tool default |
| $50,000 / $30,000 / $56,000 | $6,000 gain, holding period tacks | |
| $50,000 / $30,000 / $24,000 | $6,000 loss, holding period from the gift | |
| $90,000 / $60,000 / $75,000 | neither | course check question |
| $50,000 / $70,000 / $45,000 | $5,000 loss on the donor's basis, holding period tacks | |

Plus an exhaustive sweep (134,400 combinations) against the independent statement
`gain = max(0, S − D)`, `loss = max(0, min(D, F) − S)`, never both.

## Implementation notes (Dragology)

- Every element that can appear or disappear sits in a `<g id>`. Dragology matches
  elements across states by id and otherwise by position; a missing middle band
  shifted the position of the axis and the library tried to blend a line into a
  guide.
- No attribute may change between non-numeric values on an element that persists
  (`textAnchor` "start" → "end" throws). Handle labels keep `textAnchor="middle"`
  and flip sides by moving their centre.
- Labels draw above the lines (`dragologyZIndex={1}`) with a surface-coloured halo,
  and have `pointer-events: none` so they never take a drag from a handle.

## Known limitations

- The §1015(d) increase for gift tax paid is not modelled. It applies only to
  appreciated property, so it never changes the middle band, but it does change
  the gain basis when the donor paid gift tax.
- Basis adjustments after the gift (depreciation, improvements) are not modelled.
- "Donor sells first" ignores the donor's capital-loss limits and assumes a sale to
  an unrelated buyer (§267 would disallow a loss on a sale to a related party).
- The Cornell LII links were retrieved in December 2026; check the current text.

## Update log

- **2026-12-02:** First version.
