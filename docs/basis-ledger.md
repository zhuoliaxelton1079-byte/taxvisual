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
| Partnership, formation and outside basis | `BasisLedger.partnership(input)` | `tools/partnership-formation-basis/` (Calculator tab) | live |
| Organizational and start-up costs | `BasisLedger.startupCosts(cost, months)` | the same tab | live |
| Partner exit: distributions and sale | `BasisLedger.partnerExit(input)` | `tools/partner-exit-distribution/` (Calculator tab) | live |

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

### `partnership(input)`

Input:

```js
{
  partners: [ { cash, propBasis, propFMV, liability,              // two or more partners at formation
                liabilityType: 'recourse' | 'nonrecourse',
                services,                                       // value of a capital interest for services
                profit, loss } ],                               // percentages; each set adds to 100
  otherDebt: { recourse, nonrecourse },                         // debt the partnership itself takes on at formation
  follow: 0,                                                    // index of the partner the yearly ledger follows
  years: [ { income, taxExempt, contributions, liabUp,
             distributions, liabDown, nondeductible, losses } ] // the followed partner's share
}
```

The result has `formation` (each partner's relief, debt shares by tier, net § 752 change,
§ 731 gain and outside basis, plus inside and outside totals), `years` and `totals`. The
debt-sharing rules, the yearly order and what is not modelled are in the comment above
`partnership()` in `basis-ledger.js`. The tool follows the law where chapter 6.3 states
it wrongly (SI-M6-01, SI-M6-02 in the Pressbook source-issue register).

Recourse debt follows the constructive liquidation (Reg. § 1.752-2(b)) for a general
partnership in which every partner must restore a deficit, with pro rata cut-back under
§ 1.752-2(a)(2). The harness covers the chapter's A and B land case, the Maria worked example from both
partners' sides, the SI-M6-02 example, nonrecourse debt over basis, the same debt as
recourse (gain), capital and profits interests for services, partnership borrowing at
formation, recourse debt when capital is and is not in proportion to loss shares,
a profits-interest partner with recourse debt, distributions before losses, gain from cash and from a drop in debt share,
§ 704(d) suspension and later release, and the chapter's §§ 709 and 195 example
($200 and $67 a year). Every case must reconcile, and at formation the outside bases
must equal inside basis plus any gain and service income.

### `partnerExit(input)`

Input:

```js
{
  mode: 'current' | 'liquidating' | 'sale',
  basis,                                            // outside basis just before
  cash, liabRelief,                                 // distributions
  properties: [ { label, kind: 'receivable' | 'inventory' | 'securities' | 'other', insideBasis, fmv } ],
  price, liabShare, hotFMV, hotBasis, shareInside   // sale
}
```

The money test, the § 732(c) allocation, marketable securities (money for the gain test
only, then property with the § 731(c)(4) increase), the sale split and the § 743(b)
figure are described above `partnerExit()` in `basis-ledger.js`. The tool follows the law
where chapter 6.4 states it wrongly (SI-M6-07, SI-M6-08; waived 2026-12-05 for the tools).
The harness covers the chapter's D, B and C cases, the Carlos example, the SI-M6-07
example, securities in a current and a liquidating distribution, both halves of the
§ 732(c)(3) decrease and the § 732(c)(2) increase, losses in a cash-only and a
cash-and-inventory liquidation, cash over basis in a liquidation, and the chapter's sale
and § 743(b) figures.
