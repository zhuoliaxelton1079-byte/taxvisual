// Renders the left-hand table of contents from window.BOOK_NAV
// (assets/js/nav-data.js) into the page's mount:
//
//   <nav id="book-nav" class="book-nav" aria-label="Book contents"
//        data-root="../" hidden></nav>
//   <script src="../assets/js/nav-data.js"></script>
//   <script src="../assets/js/book-nav.js"></script>
//
// The two scripts sit directly after the mount and run synchronously, so the
// drawer is built before the rest of the page paints.
// data-root is the page's relative prefix: '' at the root, '../' one level
// deep, '../../' two levels deep — the same convention as {{ROOT}}.
//
// The sidebar stays hidden until the topbar's .book-nav-toggle (Contents)
// button opens it as a drawer over the page, at every screen width. With
// ?embed=1 nothing renders: the page is inside someone else's frame (an H5P
// activity in the textbook, or the /tools/ preview tab).
(function () {
  var nav = document.getElementById('book-nav');
  if (!nav || !window.BOOK_NAV) return;
  if (new URLSearchParams(location.search).get('embed') === '1') return;

  var root = nav.getAttribute('data-root') || '';
  var docEl = document.documentElement;
  var toggle = document.querySelector('.book-nav-toggle');
  var STORE_OPEN = 'tv-book-nav-open-modules';

  /* ---- Helpers --------------------------------------------------------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  // Compare pages by path only, with "index.html" and any query/hash dropped,
  // so /tools/qbi-deduction/, ./index.html and ?tab=x all match the same link.
  function pageKey(href) {
    var a = document.createElement('a');
    a.href = href;
    return (a.protocol + '//' + a.host + a.pathname).replace(/index\.html$/, '');
  }
  var here = pageKey(location.href);

  function store(kind, key, value) {
    try {
      if (value === undefined) return window[kind].getItem(key);
      window[kind].setItem(key, value);
    } catch (e) { /* storage blocked (private mode, file:// in some browsers) */ }
    return null;
  }

  var openModules = {};
  try { openModules = JSON.parse(store('sessionStorage', STORE_OPEN) || '{}') || {}; } catch (e) { openModules = {}; }

  var current = [];

  function linkItem(link) {
    var li = el('li');
    var a = el('a', null, link.title);
    if (/^https?:\/\//.test(link.url)) {
      // An outside site: no root prefix, its own tab, and said so.
      a.href = link.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.className = 'book-nav-ext';
      a.appendChild(el('span', 'visually-hidden', ' (opens in a new tab)'));
      li.appendChild(a);
      return li;
    }
    a.href = root + link.url;
    if (pageKey(a.href) === here) {
      a.setAttribute('aria-current', 'page');
      current.push(a);
    }
    li.appendChild(a);
    return li;
  }

  function linkList(links) {
    var ul = el('ul', 'book-nav-links');
    for (var i = 0; i < links.length; i++) ul.appendChild(linkItem(links[i]));
    return ul;
  }

  // An open-book icon: the link back to the chapter in the textbook.
  var BOOK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 6.5C10.3 5.2 7.8 4.6 4 4.6v13c3.8 0 6.3.6 8 1.9 1.7-1.3 4.2-1.9 8-1.9v-13c-3.8 0-6.3.6-8 1.9Zm0 0v13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  function readLink(chapter, className, text) {
    var a = el('a', className, text);
    a.href = chapter.book;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }

  function chapterItem(chapter, owner) {
    var coming = !chapter.links.length;
    var li = el('li', 'book-nav-chapter' + (coming ? ' is-coming' : ''));

    var head = el('div', 'book-nav-chapter-head');
    head.appendChild(el('span', 'book-nav-num', chapter.num));
    var title = el('span', 'book-nav-title', chapter.title);
    // Grey is not the only cue: screen readers hear it, and the chapter has
    // no tool links under it.
    if (coming) title.appendChild(el('span', 'visually-hidden', ' (no tools yet)'));
    head.appendChild(title);

    var read = readLink(chapter, 'book-nav-read');
    read.innerHTML = BOOK_ICON;
    read.title = 'Read chapter ' + chapter.num + ' in the textbook';
    read.setAttribute('aria-label', 'Read chapter ' + chapter.num + ' in the textbook (opens in a new tab)');
    head.appendChild(read);
    li.appendChild(head);

    if (!coming) {
      var before = current.length;
      li.appendChild(linkList(chapter.links));
      if (current.length > before) hereChapters.push({ chapter: chapter, module: owner });
    }
    return li;
  }

  // Chapters whose tool list holds the current page (a tool two chapters
  // teach is in both), for the breadcrumb under the topbar.
  var hereChapters = [];

  function toolCount(mod) {
    var seen = {};
    var n = 0;
    for (var c = 0; c < mod.chapters.length; c++) {
      for (var l = 0; l < mod.chapters[c].links.length; l++) {
        var url = mod.chapters[c].links[l].url;
        if (!seen[url]) { seen[url] = 1; n++; }
      }
    }
    return n;
  }

  // "Module 2: Overview of Individual Taxation" → ["Module 2", "Overview…"]
  function splitModule(label) {
    var m = /^(Module \d+):\s*(.*)$/.exec(label);
    return m ? [m[1], m[2]] : [null, label];
  }

  /* ---- Build ----------------------------------------------------------- */

  var frag = document.createDocumentFragment();

  if (window.BOOK) {
    var book = el('p', 'book-nav-book');
    book.appendChild(el('span', 'book-nav-book-label', 'Companion to'));
    var bookLink = el('a', null, window.BOOK.title);
    bookLink.href = window.BOOK.url;
    bookLink.target = '_blank';
    bookLink.rel = 'noopener';
    bookLink.setAttribute('aria-label', window.BOOK.title + ' (opens in a new tab)');
    book.appendChild(bookLink);
    frag.appendChild(book);
  }

  var moduleDetails = [];

  for (var s = 0; s < window.BOOK_NAV.length; s++) {
    var section = window.BOOK_NAV[s];
    var group = el('div', 'book-nav-part');
    // A links-only section marked collapse: true is one collapsible row,
    // like a module, whose summary stands in for the section heading.
    var collapse = section.collapse && section.links && section.links.length;
    if (!collapse) group.appendChild(el('h2', 'book-nav-part-label', section.label));

    var modules = section.modules || [];
    for (var m = 0; m < modules.length; m++) {
      var mod = modules[m];
      var details = el('details', 'book-nav-module');
      var key = section.label + '/' + mod.label;
      details.setAttribute('data-key', key);
      var parts = splitModule(mod.label);
      var summary = el('summary');
      var label = el('span', 'book-nav-module-label');
      if (parts[0]) label.appendChild(el('span', 'book-nav-module-num', parts[0]));
      label.appendChild(el('span', 'book-nav-module-title', parts[1]));
      summary.appendChild(label);
      var count = toolCount(mod);
      if (count) {
        var badge = el('span', 'book-nav-count', String(count));
        badge.setAttribute('aria-label', count + (count === 1 ? ' tool' : ' tools'));
        badge.title = count + (count === 1 ? ' tool' : ' tools');
        summary.appendChild(badge);
      }
      details.appendChild(summary);
      var list = el('ol', 'book-nav-chapters');
      var before = current.length;
      for (var c = 0; c < mod.chapters.length; c++) list.appendChild(chapterItem(mod.chapters[c], mod));
      details.appendChild(list);
      if (current.length > before || openModules[key]) details.open = true;
      moduleDetails.push(details);
      group.appendChild(details);
    }

    if (collapse) {
      var box = el('details', 'book-nav-module');
      box.setAttribute('data-key', section.label);
      var head = el('summary');
      var headLabel = el('span', 'book-nav-module-label');
      headLabel.appendChild(el('span', 'book-nav-module-title', section.label));
      head.appendChild(headLabel);
      box.appendChild(head);
      var mark = current.length;
      box.appendChild(linkList(section.links));
      if (current.length > mark || openModules[section.label]) box.open = true;
      moduleDetails.push(box);
      group.appendChild(box);
    } else if (section.links && section.links.length) {
      group.appendChild(linkList(section.links));
    }
    frag.appendChild(group);
  }

  nav.appendChild(frag);
  nav.hidden = false;
  docEl.classList.add('has-book-nav');

  /* ---- Breadcrumb: which textbook chapter this tool belongs to ---------- */

  // A tool page gets a slim bar under the topbar naming its module and
  // chapter, with the way back to the chapter in the textbook. Pages that
  // belong to no chapter (home, resources) get none.
  if (hereChapters.length) {
    var primary = hereChapters[0];
    var crumb = el('nav', 'chapter-bar');
    crumb.setAttribute('aria-label', 'Textbook chapter');
    var inner = el('div', 'chapter-bar-inner');

    var trail = el('ol', 'chapter-bar-trail');
    var modParts = splitModule(primary.module.label);
    trail.appendChild(el('li', 'chapter-bar-module', modParts[0] || modParts[1]));
    var chLi = el('li', 'chapter-bar-chapter');
    chLi.appendChild(el('span', 'chapter-bar-num', primary.chapter.num));
    chLi.appendChild(document.createTextNode(' ' + primary.chapter.title));
    trail.appendChild(chLi);
    inner.appendChild(trail);

    var actions = el('div', 'chapter-bar-actions');
    for (var h = 1; h < hereChapters.length; h++) {
      var also = el('span', 'chapter-bar-also', 'Also in ');
      var alsoLink = readLink(hereChapters[h].chapter, null, 'chapter ' + hereChapters[h].chapter.num);
      alsoLink.setAttribute('aria-label', 'Also in chapter ' + hereChapters[h].chapter.num + ', ' + hereChapters[h].chapter.title + ' (opens the textbook in a new tab)');
      also.appendChild(alsoLink);
      actions.appendChild(also);
    }
    var readCh = readLink(primary.chapter, 'chapter-bar-read');
    readCh.innerHTML = BOOK_ICON;
    readCh.appendChild(document.createTextNode('Read chapter ' + primary.chapter.num));
    readCh.setAttribute('aria-label', 'Read chapter ' + primary.chapter.num + ' in the textbook (opens in a new tab)');
    actions.appendChild(readCh);
    inner.appendChild(actions);

    crumb.appendChild(inner);
    nav.parentNode.insertBefore(crumb, nav.nextSibling);
  }

  for (var d = 0; d < moduleDetails.length; d++) {
    moduleDetails[d].addEventListener('toggle', function (event) {
      var k = event.currentTarget.getAttribute('data-key');
      if (event.currentTarget.open) openModules[k] = 1; else delete openModules[k];
      store('sessionStorage', STORE_OPEN, JSON.stringify(openModules));
    });
  }

  /* ---- Layout: the sidebar starts below the sticky topbar --------------- */

  var topbar = document.querySelector('.topbar');
  function measureTopbar() {
    if (topbar) docEl.style.setProperty('--topbar-height', topbar.offsetHeight + 'px');
  }
  measureTopbar();
  if (topbar && window.ResizeObserver) new ResizeObserver(measureTopbar).observe(topbar);
  else window.addEventListener('resize', measureTopbar);

  // Bring the current page's link into view inside the sidebar only — not
  // scrollIntoView, which would also scroll the page.
  if (current.length) {
    var target = current[0];
    var offset = 0;
    for (var n = target; n && n !== nav; n = n.offsetParent) offset += n.offsetTop;
    nav.scrollTop = Math.max(0, offset - nav.clientHeight / 3);
  }

  /* ---- The Contents button ------------------------------------------- */

  // Hidden until asked for, at every width: the button opens a drawer over
  // the page; the button again, Esc, the backdrop or a link closes it.
  function sync() {
    if (toggle) toggle.setAttribute('aria-expanded', docEl.classList.contains('book-nav-open') ? 'true' : 'false');
  }

  function closeDrawer(returnFocus) {
    if (!docEl.classList.contains('book-nav-open')) return;
    docEl.classList.remove('book-nav-open');
    sync();
    if (returnFocus && toggle) toggle.focus();
  }

  var backdrop = el('div', 'book-nav-backdrop');
  backdrop.addEventListener('click', function () { closeDrawer(true); });
  nav.parentNode.insertBefore(backdrop, nav.nextSibling);

  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', function () {
      if (docEl.classList.contains('book-nav-open')) {
        closeDrawer(false);
      } else {
        docEl.classList.add('book-nav-open');
        sync();
        var first = current[0] || nav.querySelector('a, summary');
        if (first) first.focus({ preventScroll: true });
      }
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeDrawer(true);
  });

  // Following a link inside the drawer closes it (an in-page #hash would
  // otherwise leave it covering the content).
  nav.addEventListener('click', function (event) {
    if (event.target.closest && event.target.closest('a')) closeDrawer(false);
  });

  sync();
})();
