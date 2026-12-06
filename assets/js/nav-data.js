// The left-hand table of contents, rendered on every page by
// assets/js/book-nav.js. It mirrors the companion textbook,
// Fundamentals of Federal Taxation (wisconsin.pressbooks.pub/taxation):
// the same modules, the same chapter numbers, the same chapter titles.
//
// Loaded with <script src>, not fetch(), so pages still work under file://.
//
// Shape:
//   window.BOOK = { title, url }                the textbook itself
//   window.BOOK_NAV = [ section, ... ]          top-level groups, in order
//     section: { label, links?, modules? }
//       links:   [ link, ... ]                  plain pages
//       modules: [ { label, chapters: [ chapter, ... ] } ]
//         chapter: { num, title, book, links }  book = textbook chapter URL
//                                               links = [] means "Coming"
//     link: { title, url }                      url is site-root-relative
//                                               (e.g. 'tools/qbi-deduction/index.html')
//
// Adding a tool: one link under the chapter that teaches it. A tool that
// two chapters teach is listed in both. tests/verify-links.mjs fails if a
// live tool in tools-data.js is missing from here, or a url does not exist.
window.BOOK = {
  title: 'Fundamentals of Federal Taxation',
  url: 'https://wisconsin.pressbooks.pub/taxation/'
};

(function () {
  var CH = 'https://wisconsin.pressbooks.pub/taxation/chapter/';
  function ch(num, title, links) {
    return { num: num, title: title, book: CH + num.replace('.', '-') + '/', links: links || [] };
  }
  function tool(title, slug) {
    return { title: title, url: 'tools/' + slug + '/index.html' };
  }

  window.BOOK_NAV = [
    {
      label: 'Start here',
      links: [
        { title: 'Home', url: 'index.html' }
      ]
    },
    {
      label: 'Individual Taxation',
      modules: [
        {
          label: 'Module 1: Introduction to Taxation',
          chapters: [
            ch('1.1', 'Foundations of Federal Taxation and Tax Research', [
              tool('Which Authority Controls?', 'which-authority-controls')
            ]),
            ch('1.2', 'Tax Administration, Ethics, and Legal Duties in Tax Practice', [
              tool('Is This Communication Privileged?', 'practitioner-privilege')
            ]),
            ch('1.3', 'Audit Process and Taxpayer Penalties', [
              tool('The Audit Path: Where Can You Dispute the Tax?', 'audit-path')
            ]),
            ch('1.4', 'Tax Planning Framework', [
              tool('Will This Tax Strategy Survive?', 'tax-planning-levers'),
              tool('Defer or Not? Two-Year Crossover', 'deferral-crossover')
            ])
          ]
        },
        {
          label: 'Module 2: Overview of Individual Taxation',
          chapters: [
            ch('2.1', 'Overview of Individual Tax Formula', [
              tool('The Tax Formula', 'tax-formula')
            ]),
            ch('2.2', 'Filing Requirements, Filing Status and Dependents', [
              tool('Dependents and Filing Status', 'dependents-filing-status'),
              tool('Must You File a Return?', 'must-you-file')
            ]),
            ch('2.3', 'Gross Income', [
              tool('Social Security Benefit Inclusion', 'social-security-inclusion'),
              tool('The Tax Benefit Rule', 'tax-benefit-rule'),
              tool('Annuity Payments and the Exclusion Ratio', 'annuity-exclusion-ratio'),
              tool('Is It Taxed, and In Which Year?', 'income-inclusion-timing')
            ]),
            ch('2.4', 'Adjustments and Deductions', [
              tool('Charitable Deduction Limits', 'charitable-deduction-limits'),
              tool('The QBI Deduction', 'qbi-deduction'),
              tool('Where Does This Deduction Go?', 'where-deduction-goes')
            ]),
            ch('2.5', 'Tax Computation and Credits', [
              tool('Income Tax Ledger', 'tax-bracket-ledger'),
              tool('Comprehensive Tax Calculation', 'comprehensive-tax-calculation'),
              tool('From Line 16 to Refund', 'line-16-to-refund')
            ])
          ]
        },
        {
          label: 'Module 3: Advanced Individual Tax Topics',
          chapters: [
            ch('3.1', 'Stock-Based Compensation and Fringe Benefits', [
              tool('When Is Equity Compensation Taxed?', 'equity-compensation-timing')
            ]),
            ch('3.2', 'Tax-advantaged Saving Accounts', [
              tool('Retirement Contribution Limits', 'retirement-contribution-limits'),
              tool('Is This Distribution Taxable? Penalized?', 'retirement-distribution-tax-penalty')
            ]),
            ch('3.3', 'Income (loss) from Business Activities and Loss Limitations', [
              tool('Loss Limitation Order', 'loss-limitation-order')
            ]),
            ch('3.4', 'Gift and Estate Taxes', [
              tool('Unified Transfer Tax', 'unified-transfer-tax'),
              tool('What Is in the Gross Estate?', 'gross-estate-inclusion')
            ])
          ]
        },
        {
          label: 'Module 4: Taxation of Property Transactions',
          chapters: [
            ch('4.1', 'Property Acquisition and Cost Recovery', [
              tool('Depreciating an Asset: Section 179, Bonus and MACRS', 'depreciation-flowchart'),
              tool('When a Gift Has Lost Value', 'gift-dual-basis'),
              tool('The Mid-Quarter Test', 'mid-quarter-convention')
            ]),
            ch('4.2', 'Property Disposition Overview', [
              tool('Where Does the Gain Land?', 'where-gain-lands')
            ]),
            ch('4.3', 'Nontaxable Disposition and Related Party Transactions', [
              tool('Home-Sale Exclusion', 'section-121-exclusion'),
              tool('Imputed Interest: Loan or Sale?', 'imputed-interest')
            ]),
            ch('4.4', 'Overall Netting of Capital Gain (Loss)', [
              tool('Netting Gains and Losses: Section 1231 and Capital', 'netting-gains-losses')
            ])
          ]
        }
      ]
    },
    {
      label: 'Business Taxation',
      modules: [
        {
          label: 'Module 5: Taxation of Corporation',
          chapters: [
            ch('5.1', 'C-Corp Formation and Overview', [
              tool('Section 351: Does It Qualify?', 'section-351-exchange')
            ]),
            ch('5.2', 'Corporate Tax Reporting', [
              tool('Book Income to Taxable Income', 'book-income-to-taxable-income')
            ]),
            ch('5.3', 'Corporate Distribution to Shareholders', [
              tool('Corporate Distributions: What Is Recognized?', 'corporate-distributions-router'),
              tool('Dividend, Return of Capital, or Gain?', 'distribution-waterfall')
            ]),
            ch('5.4', 'Corporation Liquidation and Reorganization', [
              tool('Liquidation: Section 331, 332 or 336?', 'liquidation-331-332-336')
            ])
          ]
        },
        {
          label: 'Module 6: Taxation of flow-through entities',
          chapters: [
            ch('6.1', 'S-Corp Election and Tax Reporting', [
              tool('The S Election: Eligibility, Start and End', 's-election-eligibility-termination')
            ]),
            ch('6.2', 'Shareholder’s Basis, Loss Limitations and S-corp Distributions', [
              tool('Loss Limitation Order', 'loss-limitation-order'),
              tool('S Corporation Basis and Distributions', 's-corp-basis-distributions')
            ]),
            ch('6.3', 'Partnership - Formation and Tax Reporting', [
              tool('What Happens When Something Goes Into a Partnership?', 'partnership-formation-basis')
            ]),
            ch('6.4', 'Partnership - Distribution and Termination of Partnership Interest', [
              tool('Distribution or Exit', 'partner-exit-distribution')
            ])
          ]
        },
        {
          label: 'Module 7: Special Entity Taxation Topics',
          chapters: [
            ch('7.1', 'Entity Selection and Tax Planning', [
              tool('Which Tax Entity Do We Get?', 'which-tax-entity')
            ]),
            ch('7.2', 'Income Taxation of Trusts and Estates', [
              tool('Fiduciary Income and DNI', 'fiduciary-income-dni')
            ]),
            ch('7.3', 'Tax-exempt Organizations', [
              tool('Is This Income Taxed? The UBIT Test', 'ubit-test'),
              tool('Which Return Do We File?', 'exempt-return-chooser')
            ]),
            ch('7.4', 'International Tax Issues for Business Entities', [
              tool('Who Taxes This Payment?', 'who-taxes-this-payment')
            ]),
            ch('7.5', 'State and Local Tax Issues for Business Entities', [
              tool('A Business and a State Income Tax', 'state-nexus-apportionment')
            ])
          ]
        }
      ]
    },
    {
      // The site's own practice page, then outside sources in the order a
      // student of the textbook is most likely to need them. An https url
      // opens in a new tab (book-nav.js). collapse: one collapsible row,
      // closed by default, like a module.
      label: 'Additional Resources',
      collapse: true,
      links: [
        { title: 'Whole-return practice', url: 'review/index.html' },
        { title: 'IRS Statistics of Income', url: 'https://www.irs.gov/statistics' },
        { title: 'Congressional Budget Office', url: 'https://www.cbo.gov/' },
        { title: 'Tax Policy Center', url: 'https://www.taxpolicycenter.org/' },
        { title: 'Tax Foundation', url: 'https://taxfoundation.org/' },
        { title: 'Penn Wharton Budget Model', url: 'https://budgetmodel.wharton.upenn.edu/' },
        { title: 'PolicyEngine', url: 'https://policyengine.org/' }
      ]
    }
  ];
})();
