/* ============================================================================
   dhruvrathee.com — inline text editing
   ----------------------------------------------------------------------------
   Click "Edit text", change anything on the page, then "Save + download" to get
   a copy of this page's HTML with your edits baked in. Replace the file in the
   site folder (or send it on for publishing) and it is live.

   Nothing is stored anywhere and nothing is uploaded; the whole thing runs in
   the browser. The bar hides itself on a real production host unless you add
   ?edit=1 to the URL.
   ========================================================================== */
(function () {
  'use strict';

  var SELECTOR = [
    'h1','h2','h3','h4','h5','p','li','blockquote',
    '.eyebrow','.btn span','.wgo','.vnote','.strip-label','.dr-label',
    '.fcol a','.pill','.feat-when b','.stat-num','.stat-label','.award-year',
    'td','th','figcaption','.topics span','.p-chip b','.p-chip .pc-l'
  ].join(',');

  // never make these editable — they are rendered from data or are structural
  var SKIP = '#editbar,#edit-toast,#curtain,.pv-bar,.pv-tag,#drawer .dr-links a,script,style,[data-noedit],[data-noedit] *';

  var bar, toast, editing = false, snapshot = null;

  function build() {
    bar = document.createElement('div');
    bar.id = 'editbar';
    bar.setAttribute('data-noedit', '');
    bar.innerHTML =
      '<span class="eb-label">Page editor</span>' +
      '<button class="hide-off" id="ed-on">✎ Edit text</button>' +
      '<button class="pri hide-on" id="ed-save">↓ Save + download</button>' +
      '<button class="hide-on" id="ed-cancel">Cancel</button>';
    document.body.appendChild(bar);

    toast = document.createElement('div');
    toast.id = 'edit-toast';
    toast.setAttribute('data-noedit', '');
    document.body.appendChild(toast);

    document.getElementById('ed-on').addEventListener('click', start);
    document.getElementById('ed-save').addEventListener('click', save);
    document.getElementById('ed-cancel').addEventListener('click', cancel);
  }

  function say(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(function () { toast.classList.remove('show'); }, 2600);
  }

  function targets() {
    var out = [];
    document.querySelectorAll(SELECTOR).forEach(function (el) {
      if (el.closest(SKIP)) return;
      if (!el.textContent.trim()) return;
      // only leaf-ish nodes, so we never nest editables
      if (el.querySelector(SELECTOR)) return;
      out.push(el);
    });
    return out;
  }

  function start() {
    snapshot = document.documentElement.outerHTML;
    editing = true;
    document.body.classList.add('editing');
    targets().forEach(function (el) {
      el.setAttribute('data-edit', '');
      el.setAttribute('contenteditable', 'true');
      el.setAttribute('spellcheck', 'true');
    });
    // stop links navigating while editing
    document.addEventListener('click', blockLinks, true);
    say('Click any text to change it. Press Save when you are done.');
  }

  function blockLinks(e) {
    if (!editing) return;
    var a = e.target.closest('a');
    if (a && a.hasAttribute('data-edit')) { e.preventDefault(); }
  }

  function stop() {
    editing = false;
    document.body.classList.remove('editing');
    document.querySelectorAll('[data-edit]').forEach(function (el) {
      el.removeAttribute('contenteditable');
      el.removeAttribute('data-edit');
      el.removeAttribute('spellcheck');
    });
    document.removeEventListener('click', blockLinks, true);
  }

  function cancel() {
    stop();
    if (snapshot) location.reload();
  }

  function save() {
    // clean clone: strip editing attributes and the editor itself
    var clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll('[contenteditable]').forEach(function (el) {
      el.removeAttribute('contenteditable');
      el.removeAttribute('data-edit');
      el.removeAttribute('spellcheck');
    });
    ['#editbar', '#edit-toast'].forEach(function (sel) {
      var n = clone.querySelector(sel);
      if (n) n.parentNode.removeChild(n);
    });
    var b = clone.querySelector('body');
    if (b) b.className = b.className.replace(/\b(editing|ready|entering)\b/g, '').trim();
    // reset any state classes the animation engine added, so the file loads fresh
    clone.querySelectorAll('.in').forEach(function (el) { el.classList.remove('in'); });
    clone.querySelectorAll('.shown').forEach(function (el) { el.classList.remove('shown'); });
    clone.querySelectorAll('.gone').forEach(function (el) { el.classList.remove('gone'); });
    var cur = clone.querySelector('#cursor');
    if (cur) cur.removeAttribute('style');
    clone.querySelectorAll('[style*="--drift"],[style*="transform"]').forEach(function (el) {
      if (el.classList.contains('pf') || el.classList.contains('portrait')) el.removeAttribute('style');
    });

    var html = '<!DOCTYPE html>\n' + clone.outerHTML;
    var name = decodeURIComponent(location.pathname.split('/').pop() || 'index.html').replace(/[?#].*$/, '');
    if (!/\.html?$/.test(name)) name = 'index.html';

    var blob = new Blob([html], { type: 'text/html' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);

    stop();
    say('Downloaded ' + name + '. Replace the old file with it.');
  }

  // Show the editor on local/dev, or anywhere with ?edit=1
  var host = location.hostname;
  var local = !host || host === 'localhost' || host === '127.0.0.1' ||
              location.protocol === 'file:' || /^192\.168\./.test(host);
  var asked = /(^|[?&])edit=1(&|$)/.test(location.search);
  if (local || asked) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
    else build();
  }
})();
