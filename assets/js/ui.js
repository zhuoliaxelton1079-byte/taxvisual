// "This just recalculated" feedback, shared by every page (styles in
// assets/css/ui.css, .is-updated).
//
// After the reader edits an input, any visible result figure whose value
// then changes gets a brief tint, so the eye lands on what moved. A result
// figure is recognised by how the tools already set their answers: a number
// (dollars, a rate, cents) set at 20px or larger, with no child elements of
// its own. A figure that only echoes the value being typed is skipped: it
// is not news.
//
// Figures are compared by their position in the page, not by node, because
// several tools rebuild a whole result panel on every change. Nothing is
// marked on first render, only within a moment of the reader's own input.
//
// Loaded with defer from every page's <head>; no tool needs to know about it.
(function () {
  if (!window.MutationObserver || !window.Map) return;

  var QUIET_MS = 900;    // the tint lasts this long after the last change
  var ARMED_MS = 1500;   // changes count this long after an input event
  var SCAN_MS = 120;     // at most one scan per this interval while dragging
  var armedUntil = 0;
  var editing = null;    // the control the reader last touched
  var last = new Map();  // figure key -> text, from the previous scan
  var timers = new Map();
  var pending = false;

  function arm(event) {
    armedUntil = Date.now() + ARMED_MS;
    editing = event.target;
  }
  document.addEventListener('input', arm, true);
  document.addEventListener('change', arm, true);
  document.addEventListener('click', function (event) {
    if (event.target.closest && event.target.closest('button, [role="tab"], [role="radio"], label')) arm(event);
  }, true);

  function keyOf(el) {
    var parts = [];
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      var i = 0;
      for (var s = n; (s = s.previousElementSibling);) i++;
      parts.push(n.tagName + i);
    }
    return parts.join('<');
  }

  var digits = function (text) { return String(text).replace(/[^0-9]/g, ''); };

  // A figure showing the same digits as the control being edited is its echo.
  function echoesEditing(text) {
    return !!(editing && 'value' in editing && editing.value !== '' && digits(editing.value) === digits(text));
  }

  // Dollars, rates and cents: digits with currency, separators and signs.
  var NUMBER = /^[\s$−+\-–(]*\d[\d,.\s]*(%|¢|[kKmM])?[)\s]*$/;

  function figures() {
    var found = [];
    var all = document.body.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.children.length || !NUMBER.test(el.textContent)) continue;
      if (parseFloat(getComputedStyle(el).fontSize) < 20) continue;
      if (el.closest('#book-nav, .topbar, .site-footer, [aria-hidden="true"], svg')) continue;
      if (!el.getClientRects().length) continue;
      found.push(el);
    }
    return found;
  }

  function mark(el) {
    document.documentElement.classList.add('has-updates');
    el.classList.remove('was-updated');
    el.classList.add('is-updated');
    clearTimeout(timers.get(el));
    timers.set(el, setTimeout(function () {
      el.classList.remove('is-updated');
      el.classList.add('was-updated');   // keeps the fade-out transition
      timers.delete(el);
    }, QUIET_MS));
  }

  function scan(markChanges) {
    pending = false;
    var now = new Map();
    var list = figures();
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var key = keyOf(el);
      var text = el.textContent.trim();
      now.set(key, text);
      if (markChanges && last.has(key) && last.get(key) !== text && !echoesEditing(text)) mark(el);
    }
    last = now;
  }

  var observer = new MutationObserver(function () {
    if (pending) return;
    pending = true;
    setTimeout(function () { scan(Date.now() <= armedUntil); }, SCAN_MS);
  });

  function start() {
    scan(false);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start);
})();

// An embedded flowchart shows when focus is inside it. Once focus moves into
// a frame's own document, no CSS selector on the parent page matches the
// frame, so this marks it with .has-focus (styled in ui.css) while it holds
// focus and clears the mark when focus comes back to the page.
(function () {
  window.addEventListener('blur', function () {
    setTimeout(function () {
      var el = document.activeElement;
      if (el && el.tagName === 'IFRAME') el.classList.add('has-focus');
    }, 0);
  });
  window.addEventListener('focus', function () {
    var marked = document.querySelectorAll('iframe.has-focus');
    for (var i = 0; i < marked.length; i++) marked[i].classList.remove('has-focus');
  });
})();
