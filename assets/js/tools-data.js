// Site-root-relative paths (no leading slash). render.js prepends each
// consuming page's own basePath, so these work from any page depth.
window.CATEGORIES = [
  { key: 'individual-income-tax', label: 'Individual Income Tax' },
  { key: 'property-transactions', label: 'Property Transactions' },
  { key: 'corporate-tax', label: 'Corporate Tax' },
  { key: 'pass-through-entities', label: 'Pass-Through Entities' },
  { key: 'trusts-estates', label: 'Trusts & Estates' },
  { key: 'payroll-state-local', label: 'Payroll & State/Local' },
  { key: 'rule-flowcharts', label: 'Rule Flowcharts' },
  { key: 'general', label: 'General' }
];

window.TOOLS = [
  {
    slug: 'tax-bracket-ledger',
    taxYear: '2025',
    title: 'Income Tax Ledger',
    description: 'Explore progressive bracket mechanics for 2025 single filers with a per-bracket tax breakdown, effective rate, and curve tracing.',
    category: 'individual-income-tax',
    status: 'live',
    url: 'tools/tax-bracket-ledger/index.html',
    order: 1,
    featured: true,
    // Optional. Shown as the key-facts table in the homepage spotlight.
    facts: [
      { label: 'Tax year', value: '2025' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Filing status', value: 'Single' },
      { label: 'Brackets', value: '7' }
    ]
  },
  {
    slug: 'payroll-tax-split-viewer',
    title: 'Payroll Tax Split Viewer',
    description: 'Planned simulator for employee and employer payroll contributions across wage levels.',
    category: 'payroll-state-local',
    status: 'planned',
    url: null,
    order: 2,
    featured: true
  },
  {
    slug: 'state-comparison-atlas',
    title: 'State Comparison Atlas',
    description: 'Planned side-by-side analysis of state-level income tax systems and rate structures.',
    category: 'payroll-state-local',
    status: 'planned',
    url: null,
    order: 3,
    featured: true
  },
  {
    slug: 'social-security-inclusion',
    taxYear: '2025 / 2026 (reviewed)',
    title: 'Social Security Benefit Inclusion',
    description: 'See how much of a Social Security benefit becomes taxable as other income rises: the two thresholds, the 50% and 85% zones, and the ceiling that caps it.',
    category: 'individual-income-tax',
    status: 'live',
    url: 'tools/social-security-inclusion/index.html',
    order: 4,
    featured: true,
    facts: [
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Filing status', value: 'Joint / Single' },
      { label: 'Inclusion zones', value: '3' },
      { label: 'Ceiling', value: '85% of benefit' }
    ]
  },
  {
    slug: 'tax-benefit-rule',
    taxYear: 'No year selected - user-supplied amounts',
    title: 'The Tax Benefit Rule',
    description: 'See when a state tax refund is taxable, and how three limits applied in sequence decide how much of it you include in income.',
    category: 'individual-income-tax',
    status: 'live',
    url: 'tools/tax-benefit-rule/index.html',
    order: 5,
    featured: true,
    facts: [
      { label: 'Authority', value: 'IRC §111' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Limits', value: '3, in sequence' },
      { label: 'Model', value: 'User-supplied amounts; no year selected' }
    ]
  },
  {
    slug: 'annuity-exclusion-ratio',
    taxYear: 'No year selected - user-supplied life expectancy',
    title: 'Annuity Payments and the Exclusion Ratio',
    description: 'See how each annuity payment splits into a tax-free return of your own investment and taxable income, and why the payments become fully taxable partway through.',
    category: 'individual-income-tax',
    status: 'live',
    url: 'tools/annuity-exclusion-ratio/index.html',
    order: 6,
    featured: true,
    facts: [
      { label: 'Authority', value: 'IRC §72(b)' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Splits', value: 'Fixed exclusion ratio' },
      { label: 'Model', value: 'User-supplied amounts; no year selected' }
    ]
  },
  {
    slug: 'charitable-deduction-limits',
    taxYear: '2025 mechanics - not a complete 2026 calculation',
    title: 'Charitable Deduction Limits',
    description: 'See why no single percentage caps a charitable deduction: five classes of gift each have their own ceiling and draw on one 50%-of-AGI pool in a fixed order, with any excess carried forward.',
    category: 'individual-income-tax',
    status: 'live',
    url: 'tools/charitable-deduction-limits/index.html',
    order: 7,
    featured: true,
    facts: [
      { label: 'Authority', value: 'IRC §170(b)' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Ceilings', value: '60/50/30/20% of AGI' },
      { label: 'Carryover', value: '5 years' }
    ]
  },
  {
    slug: 'qbi-deduction',
    taxYear: 'No year selected - opens on 2024 worksheet defaults',
    title: 'The QBI Deduction',
    description: 'See what happens to the 20% qualified business income deduction at the taxable-income threshold: a wage-and-property ceiling phases in for an ordinary business, and the income itself phases out for a service business.',
    category: 'individual-income-tax',
    status: 'live',
    url: 'tools/qbi-deduction/index.html',
    order: 8,
    featured: true,
    facts: [
      { label: 'Authority', value: 'IRC §199A' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Limits', value: 'Wage/property, SSTB, 20% of TI' },
      { label: 'Model', value: 'User-supplied amounts; no year selected' }
    ]
  },
  {
    slug: 'comprehensive-tax-calculation',
    taxYear: '2025',
    title: 'Comprehensive Tax Calculation',
    description: 'See why taxable income is stacked rather than pooled. Ordinary income fills the brackets from the bottom, each class of capital gain sits on top of it, and every slice pays the lower of its ordinary rate and its own preferential ceiling.',
    category: 'individual-income-tax',
    status: 'live',
    url: 'tools/comprehensive-tax-calculation/index.html',
    order: 9,
    featured: true,
    facts: [
      { label: 'Authority', value: 'IRC §1(h), §1(j)' },
      { label: 'Tax year', value: '2025' },
      { label: 'Filing status', value: 'All four' },
      { label: 'Gain classes', value: '25 / 28 / 0-15-20%' }
    ]
  },
  {
    slug: 'section-121-exclusion',
    taxYear: 'Date-based model - no annual tax table',
    title: 'Home-Sale Exclusion',
    description: 'Walk a home sale through the ownership, use and two-year look-back tests for excluding up to $250,000 ($500,000 joint) of gain, and see a reduced exclusion shrink in proportion to the shortest period out of 24 months, with the tree and the chart moving together.',
    category: 'property-transactions',
    status: 'live',
    url: 'tools/section-121-exclusion/index.html',
    order: 10,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §121; Treas. Reg. §1.121-1, -3' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Limits', value: '$250,000 / $500,000' },
      { label: 'Model', value: 'Date-based; no annual tax table' }
    ]
  },
  {
    slug: 'retirement-contribution-limits',
    taxYear: '2025 / 2026 (reviewed)',
    title: 'Retirement Contribution Limits',
    description: 'Find the most one taxpayer can put into every plan at once: a 401(k) or 403(b) with a match, a SEP or solo 401(k) for a side business, a governmental 457(b), IRAs and a spousal IRA. Set a target to see the best order to fill them, which cross-plan limit binds and how the plan contributions lower MAGI for the Roth and the IRA deduction.',
    category: 'individual-income-tax',
    status: 'live',
    url: 'tools/retirement-contribution-limits/index.html',
    order: 11,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §§402(g), 404(a)(3), 415(c), 457(e)(15), 219, 408A' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Accounts', value: '401(k)/403(b), SEP, solo 401(k), 457(b), IRA, Roth IRA, spousal IRA' },
      { label: 'Tax year', value: '2025 / 2026' }
    ]
  },
  {
    slug: 'loss-limitation-order',
    taxYear: '2025 / 2026 (reviewed)',
    title: 'Loss Limitation Order',
    description: 'Follow one partnership loss for five years through the four limits in the order the law applies them (tax basis, at-risk, passive activity and excess business loss), and see which hurdle holds each dollar back, what releases it, and what a sale of the interest frees or kills.',
    category: 'pass-through-entities',
    status: 'live',
    url: 'tools/loss-limitation-order/index.html',
    order: 12,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §§704(d), 465, 469, 461(l), 172' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Limits', value: 'Basis, at-risk, passive, excess business loss' },
      { label: 'Tax year', value: '2025 / 2026 §461(l) thresholds' }
    ]
  },
  {
    slug: 'unified-transfer-tax',
    taxYear: 'Historical table, 2006–2026',
    title: 'Unified Transfer Tax',
    description: 'Follow one taxpayer through gifts in two years and the estate at death on a single rate schedule with a single lifetime credit: annual exclusions and deductions first, each transfer stacked on the last, gift tax paid along the way subtracted at death, and the gift taxes and estate tax adding up to one tax on everything given away.',
    category: 'trusts-estates',
    status: 'live',
    url: 'tools/unified-transfer-tax/index.html',
    order: 13,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §§2001, 2010, 2502, 2503(b), 2505, 2522, 2523, 2031–2056' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Forms', value: '709 and 706' },
      { label: 'Years', value: '2006–2026 exclusion amounts' }
    ]
  },
  {
    slug: 'gift-dual-basis',
    taxYear: 'Structural rule - no annual figures',
    title: 'When a Gift Has Lost Value',
    description: 'Drag the donor\'s basis, the value on the gift date and the sale price to see the dual-basis rule for gifted property: a gain zone, a loss zone and a middle band where the donee reports neither. Compare giving the property with the donor selling first.',
    category: 'property-transactions',
    status: 'live',
    url: 'tools/gift-dual-basis/index.html',
    order: 14,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §1015(a); Treas. Reg. §1.1015-1; IRC §1223(2)' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Model', value: 'Structural; no annual figures' },
      { label: 'Not modelled', value: '§1015(d) gift-tax increase' }
    ]
  },
  {
    slug: 'distribution-waterfall',
    taxYear: 'Structural rule - no annual figures',
    title: 'Dividend, Return of Capital, or Gain?',
    description: 'Drag the distribution, the corporation\'s E&P and the shareholder\'s stock basis to see a corporate distribution fill three layers in order: dividend up to E&P, return of capital up to basis, then capital gain. Covers the four current and accumulated E&P cases and the corporation\'s gain on distributed property.',
    category: 'corporate-tax',
    status: 'live',
    url: 'tools/distribution-waterfall/index.html',
    order: 48,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §§301, 311, 316; Treas. Reg. §1.316-2' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Model', value: 'Structural; no annual figures' },
      { label: 'Not modelled', value: 'Several distributions in a year, redemptions, stock distributions' }
    ]
  },
  {
    slug: 'deferral-crossover',
    taxYear: '2025 single brackets (Rev. Proc. 2024-40)',
    title: 'Defer or Not? Two-Year Crossover',
    description: 'Drag this year\'s income, next year\'s income and the amount deferred, and watch the deferred dollars leave the top of one year\'s brackets and land on top of the other\'s. Deferral saves tax only while next year\'s bracket is lower.',
    category: 'individual-income-tax',
    status: 'live',
    url: 'tools/deferral-crossover/index.html',
    order: 47,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §1(j); Rev. Proc. 2024-40 §3.01' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Years', value: '2025 single brackets, both years' },
      { label: 'Not modelled', value: 'Time value of money, inflation indexing, other filing statuses' }
    ]
  },
  {
    slug: 'mid-quarter-convention',
    taxYear: 'Structural rule - fixed MACRS table rates only',
    title: 'The Mid-Quarter Test',
    description: 'Drag the equipment a business places in service each quarter and watch the 40% line on the fourth quarter. Once the fourth quarter passes 40% of the year, every asset switches from the half-year to the mid-quarter convention, which can lower or raise first-year depreciation.',
    category: 'property-transactions',
    status: 'live',
    url: 'tools/mid-quarter-convention/index.html',
    order: 46,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §168(d)(3); Treas. Reg. §1.168(d)-1; Pub. 946 Tables A-1 to A-5' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Model', value: '5- and 7-year property, 200% declining balance' },
      { label: 'Not modelled', value: '§179, bonus depreciation, short tax years' }
    ]
  },
  {
    slug: 'where-gain-lands',
    taxYear: 'Structural rule - only statutory figures (§ 121 limits, 25% cap)',
    title: 'Where Does the Gain Land? How Much Is Taxed Now, and as What?',
    description: 'Follow one sale from amount realized to character: realized gain, nonrecognition, the installment method, ordinary or capital assets, and how § 1245 recapture, unrecaptured § 1250 gain and § 1231 gain split the gain on business property. Includes a worked example with an installment sale.',
    category: 'rule-flowcharts',
    status: 'live',
    url: 'tools/where-gain-lands/index.html',
    order: 29.5,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §§ 1001, 453, 1221, 1231, 1245, 1250, 1(h)(6)' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Format', value: 'Animated flowchart + worked example' },
      { label: 'Not modelled', value: '§ 1231 and capital netting (see Netting Gains and Losses), § 1239, § 291, pre-1987 accelerated depreciation, casualty and theft, § 453A' }
    ]
  },
  {
    slug: 'netting-gains-losses',
    taxYear: 'Structural rule - only the statutory $3,000 loss limit',
    title: 'Netting Gains and Losses: Ordinary or Capital, and at What Rate?',
    description: 'Follow each property sale through yes/no decisions, from recapture and Section 1231 netting to the 28%, 25% and 0/15/20% rate groups, the loss limit and the carryforward loop. Includes a three-year worked example and a map of where each number lands on the 2025 forms.',
    category: 'rule-flowcharts',
    status: 'live',
    url: 'tools/netting-gains-losses/index.html',
    order: 15,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §§1(h), 1211(b), 1212(b), 1231, 1245, 1250; Notice 97-59' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Format', value: 'Animated flowchart + worked example + forms map' },
      { label: 'Not modelled', value: '§291, §1239, §453(i), §1411' }
    ]
  },
  {
    slug: 'depreciation-flowchart',
    taxYear: '2025 - section 179 limits, bonus rates, auto caps',
    title: 'Depreciating an Asset: How Much Can Be Deducted This Year?',
    description: 'Follow one asset through yes/no decisions: basis, listed property and the 50% test, the section 179 election, the special depreciation allowance, GDS or ADS, and the mid-month, half-year or mid-quarter convention. Includes a worked example and a map of the 2025 Form 4562.',
    category: 'rule-flowcharts',
    status: 'live',
    url: 'tools/depreciation-flowchart/index.html',
    order: 16,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §§167, 168, 179, 280F; P.L. 119-21' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Format', value: 'Animated flowchart + worked example + forms map' },
      { label: 'Not modelled', value: 'Later years, recapture, §168(n), §174A' }
    ]
  },
  {
    slug: 'dependents-filing-status',
    taxYear: '2025 - qualifying-relative income limit',
    title: 'Whom Can You Claim, and Which Filing Status Applies?',
    description: 'Run one person through the dependency tests in the order the law applies them: the general tests, qualifying child and the tie-breakers, then qualifying relative. Then see which filing status your answers unlock. Includes a worked example of a student claimed by a parent or a grandparent.',
    category: 'rule-flowcharts',
    status: 'live',
    url: 'tools/dependents-filing-status/index.html',
    order: 17,
    featured: false,
    facts: [
      { label: 'Authority', value: 'IRC §§2, 152, 7703' },
      { label: 'Jurisdiction', value: 'US federal' },
      { label: 'Format', value: 'Animated flowchart + worked example' },
      { label: 'Not modelled', value: '§152(e) release, credit-specific rules' }
    ]
  },
  {
    slug: "which-authority-controls",
    taxYear: "Current law (no annual figures)",
    title: "Which Authority Controls?",
    description: "When two tax sources disagree, which one wins? This flowchart sorts them by kind (primary or secondary, then Code, regulation, ruling) and, for court decisions, by which court binds the taxpayer's case, including the Golsen rule that has the Tax Court follow the taxpayer's own circuit.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/which-authority-controls/index.html",
    order: 18,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 6110(k)(3), 7482(b), 7805, 7852(d); Golsen v. Commissioner, 54 T.C. 742 (1970); Loper Bright v. Raimondo, 603 U.S. 369 (2024)" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Citation formats, actions on decisions, retroactivity, treaty conflicts beyond later-in-time" }
    ]
  },
  {
    slug: "practitioner-privilege",
    taxYear: "Current law (no annual figures)",
    title: "Is This Communication Privileged?",
    description: "A yes/no flowchart of the IRC § 7525 federally authorized tax practitioner privilege. It covers who qualifies, tax advice versus return preparation, confidentiality, the noncriminal federal-forum limit and the written tax-shelter exclusion. The worked example flips one fact at a time to show what removes the protection.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/practitioner-privilege/index.html",
    order: 19,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC § 7525(a)-(b); § 7216; United States v. Frederick, 182 F.3d 496 (7th Cir. 1999); Valero Energy v. United States, 569 F.3d 626 (7th Cir. 2009)" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Work product, Kovel arrangements, crime-fraud exception, state accountant privileges" }
    ]
  },
  {
    slug: "audit-path",
    taxYear: "2025-2026 - failure-to-file minimum",
    title: "The Audit Path: Where Can You Dispute the Tax, and Must You Pay First?",
    description: "Follows an IRS examination from selection, through a no-change letter or the 30-day letter, Appeals, the 90-day notice of deficiency and the Tax Court, plus the pay-first refund route when a deadline is missed. Click-open text covers the accuracy-related, fraud and delinquency penalties and the reasonable-cause and disclosure defenses. The calculator works out the delinquency, accuracy-related and fraud penalties, with the defenses.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/audit-path/index.html",
    order: 20,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 6212, 6213, 6501, 6511, 6651, 6662, 6663, 6664(c), 7422, 7442, 7463, 7482, 7521, 7602, 7803; Flora v. United States, 362 U.S. 145 (1960)" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + penalty calculator" },
      { label: "Not modelled", value: "Criminal cases, collection due process, offers in compromise, partnership audits, penalty arithmetic" }
    ]
  },
  {
    slug: "tax-planning-levers",
    taxYear: "2025 - Kiddie Tax threshold",
    title: "Will This Tax Strategy Survive?",
    description: "Names a planning idea's lever (timing, shifting or conversion), tests it against that lever's limiting rule (constructive receipt, assignment of income and the Kiddie Tax, or the holding period), then against economic substance and the line between avoidance and evasion.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/tax-planning-levers/index.html",
    order: 21,
    featured: false,
    facts: [
      { label: "Authority", value: "Reg. § 1.451-2(a); Lucas v. Earl; Helvering v. Horst; IRC §§ 1(g), 1222, 1(h), 7701(o), 7201, 6662, 6663" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Grantor trusts, § 267, installment sales, state residency and international rules, the dollar amount a strategy saves" }
    ]
  },
  {
    slug: "tax-formula",
    taxYear: "2025 - standard deduction",
    title: "The Tax Formula: How Does Income Become a Refund or Balance Due?",
    description: "The individual income tax formula drawn as a program: gross income, adjustments, AGI, the standard or itemized deduction, the QBI and new Schedule 1-A deductions, taxable income, tax, credits and payments, ending in a refund or balance due. A forms tab places each step on the 2025 Form 1040.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/tax-formula/index.html",
    order: 22,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 61, 62, 63, 1, 26, 199A, 224, 225, 151(d)(5)(C), 163(h)(4); P.L. 119-21" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + forms flow" },
      { label: "Not modelled", value: "AMT, capital gain worksheets, dependency and filing-status tests, Kiddie Tax, each credit's eligibility rules" }
    ]
  },
  {
    slug: "must-you-file",
    taxYear: "2025 - filing thresholds",
    title: "Must You File a Return?",
    description: "An animated flowchart of the federal filing requirement: whether someone can claim you as a dependent, the gross income threshold for your filing status and age, the three dependent limits, the other triggers such as self-employment earnings, and when to file anyway to get a refund.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/must-you-file/index.html",
    order: 23,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 6012, 6017, 63(c)(5), 6511; Pub. 501 Tables 1-3" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Nonresident and dual-status aliens, citizens abroad, state returns, decedents, Form 8814 election, the dependency tests" }
    ]
  },
  {
    slug: "income-inclusion-timing",
    taxYear: "Current law (no annual figures)",
    title: "Is It Taxed, and In Which Year?",
    description: "An animated flowchart that runs a receipt through the gross income questions: realized, excluded by statute, a recovery under the tax-benefit rule, deferred by a nonrecognition rule, and then which year under constructive receipt and the claim of right doctrine.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/income-inclusion-timing/index.html",
    order: 24,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 61, 101-139, 111, 451, 1001, 1031, 1341; Reg. § 1.451-2; North American Oil (1932); Lucas v. Earl" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "§ 7872 imputed interest, installment sales, accrual advance payments, § 108, limits inside each exclusion, the § 1341 computation" }
    ]
  },
  {
    slug: "where-deduction-goes",
    taxYear: "2025 - P.L. 119-21",
    title: "Where Does This Deduction Go?",
    description: "An animated flowchart that sorts each deduction to its place on the 2025 Form 1040: a § 62 adjustment above the line, a Schedule 1-A deduction with its MAGI phase-out, the QBI deduction, Schedule A or the standard deduction, or not deductible. Every route ends at taxable income.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/where-deduction-goes/index.html",
    order: 25,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 62, 63, 151(d)(5), 163(h)(4), 164(b), 199A, 224, 225, 262; P.L. 119-21; Rev. Proc. 2024-40" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Limits inside each adjustment, charitable percentage limits, full QBI computation, rules that start in 2026, dependents' standard deduction" }
    ]
  },
  {
    slug: "line-16-to-refund",
    taxYear: "2025 - Form 1040 page 2",
    title: "From Line 16 to Refund: Do You Get Money Back or Owe?",
    description: "Follow page 2 of Form 1040 in order: the tax on taxable income (ordinary and preferential rates, the kiddie tax), the alternative minimum tax, nonrefundable credits that stop at zero, self-employment and other Schedule 2 taxes, then payments and refundable credits, ending in a refund or a balance due.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/line-16-to-refund/index.html",
    order: 26,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 1(g), 1(h), 1(j), 21–25A, 26, 31, 32, 55, 1401, 1411, 6654; P.L. 119-21" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "How taxable income is figured; each credit's eligibility and phase-outs; Schedule D Tax Worksheet layers; AMT capital gain computation; Form 2210" }
    ]
  },
  {
    slug: "equity-compensation-timing",
    taxYear: "2025 - statutory rules; 2025 forms",
    title: "When Is Equity Compensation Taxed?",
    description: "Trace restricted stock (with or without a § 83(b) election), restricted stock units, nonqualified options and SARs, incentive stock options and § 423 purchase plans from grant to sale: when ordinary income arises, when the AMT applies, and what basis and holding period the shares carry. A forms tab follows the numbers onto the 2025 forms. The calculator compares restricted stock with and without a § 83(b) election, side by side.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/equity-compensation-timing/index.html",
    order: 27,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 56(b)(3), 83, 421–424, 3121(a)(22), (v)(2); Reg. §§ 1.83-2, 1.83-7, 1.421-2, 1.423-2" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + forms flow + § 83(b) calculator" },
      { label: "Not modelled", value: "§ 83(i), § 409A, ISO $100,000 limit and three-month rule, employer deduction, fringe benefits, state taxes and NIIT" }
    ]
  },
  {
    slug: "retirement-distribution-tax-penalty",
    taxYear: "2025 - domestic abuse distribution limit",
    title: "Retirement Distributions: Is It Taxable, and Is It Penalized?",
    description: "Follow a withdrawal from an IRA, 401(k) or Roth account through two separate questions: is it taxable, and does the 10% early-distribution tax apply? Covers rollovers, qualified Roth distributions, the Roth ordering rule, the § 72(t) exceptions by account type, and required minimum distributions with the excise tax.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/retirement-distribution-tax-penalty/index.html",
    order: 28,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 72, 72(t), 402(c), 402A, 408(d), 408A, 401(a)(9), 4974" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Inherited accounts, plan loans, NUA, withholding elections, repayments, HSA/529/Coverdell" }
    ]
  },
  {
    slug: "gross-estate-inclusion",
    taxYear: "2025 - basic exclusion amount",
    title: "Estate Tax: What Is in the Gross Estate, and Is Any Tax Due?",
    description: "Run each asset through five inclusion questions: owned at death, joint or annuity or QTIP, kept control, life insurance with any incident of ownership, and the three-year rule. Then follow the gross estate through deductions, adjusted taxable gifts, the unified credit and portability for a surviving spouse.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/gross-estate-inclusion/index.html",
    order: 29,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 2001, 2010, 2031–2044, 2051–2058" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Valuation discounts, § 2032A, § 6166, GST tax, QDOT, prior-transfer credits, § 1014 basis" }
    ]
  },
  {
    slug: "imputed-interest",
    taxYear: "2025 - AFR (stipulated in example)",
    title: "Imputed Interest: Is Interest Imputed, and Who Reports What?",
    description: "See when the tax law supplies missing interest. A below-market loan runs through § 7872 (gift, compensation or shareholder loan, de minimis rules, forgone interest and each side's treatment), and a seller-financed sale runs through the AFR test and § 1274 or § 483.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/imputed-interest/index.html",
    order: 30,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 7872, 1274, 1274A, 483, 267(a)(2)" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "CCRC loans, sale-leasebacks, contingent payments, OID schedules, shareholder-to-corporation loans" }
    ]
  },
  {
    slug: "section-351-exchange",
    taxYear: "Current law (no annual figures)",
    title: "Section 351: Does It Qualify?",
    description: "A flowchart that runs a transfer of property to a new corporation through the § 351 tests in order: property for stock, 80% control, liabilities under § 357, boot, then the transferor's stock basis and the corporation's carryover basis. A worked example with three founders shows recognized and deferred gain. The calculator works out control, each transferor's recognized gain and stock basis, and the corporation's basis.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/section-351-exchange/index.html",
    order: 31,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 351, 357, 358, 362, 368(c), 1032, 1223" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + § 351 calculator" },
      { label: "Not modelled", value: "Investment-company transfers, nonqualified preferred stock detail, shareholder loans, the calculator" }
    ]
  },
  {
    slug: "book-income-to-taxable-income",
    taxYear: "2025-2026 - corporate rate and special-deduction limits",
    title: "Book Income to Tax: What Is the Corporation's Taxable Income and Tax?",
    description: "A flowchart that sorts each book-tax difference (temporary or permanent, favorable or unfavorable), reconciles book income to Form 1120 line 28 on Schedule M-1 or M-3, then applies the dividends-received deduction, the NOL deduction and the flat 21% rate in the order the law requires. The calculator runs the M-1 bridge and the charitable, DRD and NOL limits for 2025 or 2026.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/book-income-to-taxable-income/index.html",
    order: 32,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 11(b), 170(b)(2), 172, 243, 246(b); Form 1120 Schedules C, J, M-1, M-3" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + taxable-income calculator" },
      { label: "Not modelled", value: "§ 163(j), § 382, consolidated returns, credits, estimated tax penalties, CAMT, ASC 740 detail, the calculator" }
    ]
  },
  {
    slug: "corporate-distributions-router",
    taxYear: "Current law (no annual figures)",
    title: "Corporate Distributions: What Is Recognized, and What Basis Results?",
    description: "One start box, two routes. Shareholder: cash or property with no shares given up goes to § 301 (dividend up to E&P, then return of capital, then gain), the corporation's own stock goes to § 305, and a buyback goes through § 318 attribution, the § 302(b) tests and § 303. Corporation: gain but never a loss under § 311, then the change in E&P under § 312.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/corporate-distributions-router/index.html",
    order: 33,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 162(k), 267, 301, 302, 303, 305, 307, 311, 312, 316, 317, 318" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Liquidations, § 304, § 306 stock, § 355, recapitalizations, the E&P computation, the § 302(b)(2) arithmetic, the calculator" }
    ]
  },
  {
    slug: "liquidation-331-332-336",
    taxYear: "Structural rule - no annual figures",
    title: "Corporate Liquidations: What Is Recognized, and What Basis Results?",
    description: "Follows a complete corporate liquidation from the owner question to the result. An 80% corporate parent gets no gain or loss and carries over basis. Every other shareholder is taxed on the stock under section 331, while the corporation is taxed as if it sold its assets under section 336. Three loss bars are drawn in order: section 332, related persons, and loss stuffing.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/liquidation-331-332-336/index.html",
    order: 34,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 331, 332, 334, 336, 337, 381" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Reorganizations (§ 368), § 337(b)(2) exempt and foreign distributees, § 1248, liabilities, installment treatment, partial and S corporation liquidations" }
    ]
  },
  {
    slug: "s-election-eligibility-termination",
    taxYear: "Structural rule - no annual figures",
    title: "The S Election: Is It Valid, When Does It Start, and What Ends It?",
    description: "Runs a corporation through the four S eligibility tests, the Form 2553 timing rule, the three events that end the election, and the section 1377 choice between per-day allocation and closing the books after a mid-year sale. It shows that eligibility on every earlier day of the year, not the filing date, sets the first S year. The calculator splits a year's items between a seller and a buyer both ways.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/s-election-eligibility-termination/index.html",
    order: 35,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 1361, 1362, 1377; Reg. § 1.1377-1" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + § 1377 calculator" },
      { label: "Not modelled", value: "§ 1374, § 1375 and LIFO recapture taxes, relief procedures, the 20% qualifying-disposition election, QSub and trust details" }
    ]
  },
  {
    slug: "s-corp-basis-distributions",
    taxYear: "Structural rule - no annual figures",
    title: "S Corporation Basis: How Are Distributions and Losses Treated?",
    description: "Shows the yearly order of S shareholder basis adjustments (increases, distributions, nondeductible expenses, then losses), the stock-then-debt loss limit with suspension, and the AAA, E&P, basis and gain tiers for distributions. The worked example shows how the order decides the deduction, and the calculator carries one shareholder's basis through up to five years.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/s-corp-basis-distributions/index.html",
    order: 36,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 1366(d), 1367, 1368; Reg. §§ 1.1367-1, 1.1367-2, 1.1368-2; Rev. Ruls. 64-162, 68-537" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + multi-year basis calculator" },
      { label: "Not modelled", value: "Several shareholders or loans, at-risk and passive limits, property distributions, liquidating distributions" }
    ]
  },
  {
    slug: "partnership-formation-basis",
    taxYear: "Structural rule - no annual figures",
    title: "What Happens When Something Goes Into a Partnership?",
    description: "A flowchart for what happens when cash, property or services go into a new partnership. It tests the § 721 exception and the disguised-sale rule, nets the § 752 liabilities and sets outside and inside basis. A separate path covers capital and profits interests received for services. The calculator sets each partner's outside basis at formation and carries one partner's basis through up to five years.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/partnership-formation-basis/index.html",
    order: 37,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 195, 704(d), 705, 707(a)(2)(B), 709, 721, 722, 723, 731(a)(1), 733, 752; Reg. §§ 1.707-3, 1.752-1(f), 1.752-2, 1.752-3(a); Rev. Procs. 93-27, 2001-43" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + formation and multi-year basis calculator" },
      { label: "Not modelled", value: "Guarantees and special debt allocations, property distributions, formation elections other than §§ 709 and 195, § 704(c) methods, foreign partners, § 1061" }
    ]
  },
  {
    slug: "partner-exit-distribution",
    taxYear: "Structural rule - no annual figures",
    title: "Leaving a Partnership: What Is Recognized, and What Basis Results?",
    description: "A flowchart that follows a partner out of a partnership by sale or by distribution. A sale covers total gain, the § 751(a) hot-asset split and the buyer's § 754 adjustment. A distribution covers the money test, current versus liquidating basis rules, the § 733 leftover and § 735 character. The calculator works out the gain or loss, each property's basis and the buyer's adjustment.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/partner-exit-distribution/index.html",
    order: 38,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 731-733, 735, 741, 743, 751(a), 752, 754; Reg. §§ 1.731-2, 1.743-1, 1.751-1" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + exit calculator" },
      { label: "Not modelled", value: "§ 751(b), § 734(b), § 736, substantial built-in loss, §§ 737 and 704(c)(1)(B)" }
    ]
  },
  {
    slug: "which-tax-entity",
    taxYear: "2025-2026 - Social Security wage base",
    title: "Which Tax Entity Do We Get?",
    description: "A flowchart that classifies a business entity for federal tax purposes: the per se corporation test, the check-the-box election on Form 8832, the default by number of owners and the S election on Form 2553. It shows the deemed transaction an election causes. The calculator compares the tax on the same profit as a C corporation, S corporation, partnership and sole proprietorship.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/which-tax-entity/index.html",
    order: 39,
    featured: false,
    facts: [
      { label: "Authority", value: "Reg. §§ 301.7701-2, -3; IRC §§ 1361, 1362, 11(b)" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + entity comparison calculator" },
      { label: "Not modelled", value: "Trusts, foreign entities, late-election relief, QSubs, the tax cost of each classification" }
    ]
  },
  {
    slug: "fiduciary-income-dni",
    taxYear: "2025 and 2026 - trust brackets and exemptions",
    title: "Fiduciary Income and DNI: Who Is Taxed on a Trust's Income?",
    description: "A flowchart of how a trust or estate shifts income to its beneficiaries. It follows grantor-trust screening, distributable net income, the simple or complex deduction, the tiers, and what the trust is taxed on. A worked example compares keeping income with paying it out. The calculator works out accounting income, DNI, the distribution deduction, the beneficiary's K-1 by character and the trust's tax for 2025 or 2026.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/fiduciary-income-dni/index.html",
    order: 40,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 641-643, 651-652, 661-663, 1(e)" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example + DNI calculator" },
      { label: "Not modelled", value: "Grantor trust detail, § 645, separate shares, charitable deduction, NIIT, § 199A, AMT, income-versus-corpus allocation, the calculator" }
    ]
  },
  {
    slug: "ubit-test",
    taxYear: "2025 - Form 990-T limit",
    title: "Unrelated Business Income: Is It Taxed, and Is Form 990-T Due?",
    description: "A flowchart of the unrelated business income test. It asks whether the activity is a trade or business, regularly carried on and not substantially related, then applies the statutory exclusions and the passive-income modifications, and ends at the Form 990-T filing test.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/ubit-test/index.html",
    order: 41,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 511-514, 6012(a)(2)" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Controlled organizations, partnership interests, expense allocation, social clubs, tax rates, § 4968, private-foundation excise taxes" }
    ]
  },
  {
    slug: "exempt-return-chooser",
    taxYear: "2025 - Form 990 series thresholds",
    title: "Exempt Organizations: Which Returns Are Due, and What If Filing Stops?",
    description: "A flowchart that picks the annual return for an exempt organization: excused groups, private foundations (990-PF), then size (990, 990-EZ or 990-N). Separate paths show when Form 990-T is also required and when three missed years revoke exempt status.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/exempt-return-chooser/index.html",
    order: 42,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 6033(a), (i), (j), 6012(a)(2); IRS Form 990 series" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Supporting organizations, donor-advised fund sponsors, group returns, penalties, disclosure, Form 1023, reinstatement, state filings" }
    ]
  },
  {
    slug: "who-taxes-this-payment",
    taxYear: "2025 - withholding on payments to foreign persons; CFC rules change after 2025",
    title: "Who Taxes This Payment?",
    description: "Follow a payment to a foreign person through the U.S. source rules, special withholding regimes, effectively connected income, statutory exemptions and treaty claims to the withholding result and Forms 1042 and 1042-S. A second lane follows the U.S. owner of a foreign corporation through CFC, Subpart F and tested income (GILTI).",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/who-taxes-this-payment/index.html",
    order: 43,
    featured: false,
    facts: [
      { label: "Authority", value: "IRC §§ 861-865, 871, 881, 1441-1446, 1471, 951-957, 951A" },
      { label: "Jurisdiction", value: "US federal" },
      { label: "Format", value: "Animated flowchart + worked example" },
      { label: "Not modelled", value: "Wage withholding, permanent establishment, branch vs. subsidiary, FTC baskets and the foreign tax credit calculation, FATCA gross proceeds, PFIC, transfer pricing, Form 5472" }
    ]
  },
  {
    slug: "state-nexus-apportionment",
    taxYear: "Generic state rules; no annual figures",
    title: "Multistate Business: Can This State Tax It, and How Much?",
    description: "Run a business through one state's rules in order: nexus (physical presence, then economic nexus), P.L. 86-272, sourcing each sale (goods, throwback, services by market or cost of performance), the apportionment formula, the tax and any credit for another state's tax. The worked example shows one sale that two states each count in full. The calculator applies each state's nexus, sourcing and formula rules to the same sales and shows whether the two shares add to more or less than 100%.",
    category: 'rule-flowcharts',
    status: 'live',
    url: "tools/state-nexus-apportionment/index.html",
    order: 44,
    featured: false,
    facts: [
      { label: "Authority", value: "15 U.S.C. § 381 (P.L. 86-272); state nexus, sourcing and apportionment statutes" },
      { label: "Jurisdiction", value: "U.S. states (generic, fictional states in the example)" },
      { label: "Format", value: "Animated flowchart + worked example + two-state apportionment calculator" },
      { label: "Not modelled", value: "PTE elections and the SALT cap, nonresident withholding and composite returns, combined reporting, nonbusiness income, local and gross receipts taxes, the LO 1 entity comparison" }
    ]
  }
];
