# The basis ledger engine

*One engine for the basis calculators in chapters 6.2–6.4. It is first used by the
Calculator tab of the S Corporation Basis and Distributions tool.*

Files: `assets/js/basis-ledger.js` (the engine) and `tests/verify-basis-ledger.mjs` (checks).
The engine has no dependencies. It sets `window.BasisLedger` in the browser and
`module.exports` in Node, so the harness runs the same file the page loads.

## Rules

1. **The engine is the only place a basis figure is computed.** A page collects inputs,
   calls the engine and lays out the result. If a figure on screen is not a field of the
   result object, it does not belong on the page.
2. **Every change to the engine runs the harness:** `node tests/verify-basis-ledger.mjs`
   from the repo root. Each case is worked by hand from the chapter text or from the
   Code and regulations, never copied from the engine's own output.
3. **A tax change gets an independent review** before it ships, as every rule chart did.
4. **Limits are stated where the student reads them,** on the page, not only here.

## Profiles

| Profile | Call | Used by | Status |
|---|---|---|---|
| S corporation, one shareholder | `BasisLedger.sCorp(input)` | `tools/s-corp-basis-distributions/` (Calculator tab) | live |
| Partnership, outside basis | to come | chapters 6.3 and 6.4 | not built |

### `sCorp(input)`

Input:

```js
{
  open: { stock, loanFace, loanBasis, aaa, ep, suspended, ndCarry },   // start of year 1; aaa may be negative
  years: [ { income, taxExempt, contributions, distributions,
             nondeductible, losses, newLoans, repayments } ],          // the shareholder's share, one object per year
  loanType: 'note' | 'open',      // character of repayment gain
  electLossesFirst: false,        // Reg. § 1.1367-1(g)
  electEPFirst: false             // § 1368(e)(3)
}
```

Bad input throws a `RangeError` whose `problems` array holds plain-language messages,
ready to show the student.

The order within each year, the AAA rules and what is not modelled are stated in the
header comment of `basis-ledger.js`. The harness covers the chapter's Shareholder X
($40,000, $50,000 and $55,000 distributions), the Tomas worked example and a second
year that restores his debt basis, the prediction case, absorption and restoration of
debt basis, repayment gain on a note and on open account, repayment timing in a loss
year and in a net-increase year (Reg. § 1.1367-2(d)(1)), open-account netting and the
$25,000 conversion (Reg. § 1.1367-2(e) Examples 7 and 8), one note at a time, restoration
never making a distribution taxable (Examples 4 and 5), the nondeductible-expense order
with and without the election, the AAA net negative adjustment, and input checks.
Every multi-year case must also reconcile: what goes into each layer of basis equals
what comes out.
