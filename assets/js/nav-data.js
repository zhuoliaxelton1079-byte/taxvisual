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
            ch('1.1', 'Foundations of Federal Taxation and Tax Research'),
            ch('1.2', 'Tax Administration, Ethics, and Legal Duties in Tax Practice'),
            ch('1.3', 'Audit Process and Taxpayer Penalties'),
            ch('1.4', 'Tax Planning Framework')
          ]
        },
        {
          label: 'Module 2: Overview of Individual Taxation',
          chapters: [
            ch('2.1', 'Overview of Individual Tax Formula'),
            ch('2.2', 'Filing Requirements, Filing Status and Dependents', [
              tool('Dependents and Filing Status', 'dependents-filing-status')
            ]),
            ch('2.3', 'Gross Income', [
              tool('Social Security Benefit Inclusion', 'social-security-inclusion'),
              tool('The Tax Benefit Rule', 'tax-benefit-rule'),
              tool('Annuity Payments and the Exclusion Ratio', 'annuity-exclusion-ratio')
            ]),
            ch('2.4', 'Adjustments and Deductions', [
              tool('Charitable Deduction Limits', 'charitable-deduction-limits'),
              tool('The QBI Deduction', 'qbi-deduction')
            ]),
            ch('2.5', 'Tax Computation and Credits', [
              tool('Income Tax Ledger', 'tax-bracket-ledger'),
              tool('Comprehensive Tax Calculation', 'comprehensive-tax-calculation')
            ])
          ]
        },
        {
          label: 'Module 3: Advanced Individual Tax Topics',
          chapters: [
            ch('3.1', 'Stock-Based Compensation and Fringe Benefits'),
            ch('3.2', 'Tax-advantaged Saving Accounts', [
              tool('Retirement Contribution Limits', 'retirement-contribution-limits')
            ]),
            ch('3.3', 'Income (loss) from Business Activities and Loss Limitations', [
              tool('Loss Limitation Order', 'loss-limitation-order')
            ]),
            ch('3.4', 'Gift and Estate Taxes', [
              tool('Unified Transfer Tax', 'unified-transfer-tax')
            ])
          ]
        },
        {
          label: 'Module 4: Taxation of Property Transactions',
          chapters: [
            ch('4.1', 'Property Acquisition and Cost Recovery', [
              tool('Depreciating an Asset: Section 179, Bonus and MACRS', 'depreciation-flowchart'),
              tool('When a Gift Has Lost Value', 'gift-dual-basis')
            ]),
            ch('4.2', 'Property Disposition Overview'),
            ch('4.3', 'Nontaxable Disposition and Related Party Transactions', [
              tool('Home-Sale Exclusion', 'section-121-exclusion')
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
            ch('5.1', 'C-Corp Formation and Overview'),
            ch('5.2', 'Corporate Tax Reporting'),
            ch('5.3', 'Corporate Distribution to Shareholders'),
            ch('5.4', 'Corporation Liquidation and Reorganization')
          ]
        },
        {
          label: 'Module 6: Taxation of flow-through entities',
          chapters: [
            ch('6.1', 'S-Corp Election and Tax Reporting'),
            ch('6.2', 'Shareholder’s Basis, Loss Limitations and S-corp Distributions', [
              tool('Loss Limitation Order', 'loss-limitation-order')
            ]),
            ch('6.3', 'Partnership - Formation and Tax Reporting'),
            ch('6.4', 'Partnership - Distribution and Termination of Partnership Interest')
          ]
        },
        {
          label: 'Module 7: Special Entity Taxation Topics',
          chapters: [
            ch('7.1', 'Entity Selection and Tax Planning'),
            ch('7.2', 'Income Taxation of Trusts and Estates'),
            ch('7.3', 'Tax-exempt Organizations'),
            ch('7.4', 'International Tax Issues for Business Entities'),
            ch('7.5', 'State and Local Tax Issues for Business Entities')
          ]
        }
      ]
    },
    {
      label: 'Resources',
      links: [
        { title: 'All tools', url: 'tools/index.html' },
        { title: 'Whole-return practice', url: 'review/index.html' },
        { title: 'Resources', url: 'resources/index.html' },
        { title: 'IRS data dashboard', url: 'dashboard/index.html' },
        { title: 'Concept guides', url: 'learn/guides/index.html' },
        { title: 'Glossary', url: 'learn/glossary/index.html' },
        { title: 'Methodology', url: 'methodology/index.html' },
        { title: 'Updates', url: 'updates/index.html' },
        { title: 'Site map', url: 'sitemap/index.html' }
      ]
    }
  ];
})();
