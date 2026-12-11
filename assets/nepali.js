/* ============================================================================
   Nepali in the Aakriti font
   ----------------------------------------------------------------------------
   Aakriti only has the legacy Preeti keyboard layout, so Unicode Devanagari
   has to be converted to Preeti keystrokes before it can be drawn in it.
   This is a port of the converter used for the reels (preeti.py).

   NP.wrap(root) finds every Devanagari run inside elements marked [data-np]
   (and inside root itself if it carries data-np) and replaces it with:
     <span class="sr-np">unicode</span><span class="ak" aria-hidden="true">preeti</span>
   so screen readers and search still get real Nepali, and the eye gets Aakriti.
   Latin words, numbers and emoji stay in the normal font.
   ========================================================================== */
var NP = (function () {
  'use strict';
  var HALANT = '्', RA = 'र';
  var FULL = { 'क': 's', 'ख': 'v', 'ग': 'u', 'घ': '3', 'ङ': 'ª', 'च': 'r', 'छ': '5', 'ज': 'h', 'झ': 'em', 'ञ': '`', 'ट': '6', 'ठ': '7',
    'ड': '8', 'ढ': '9', 'ण': '0f', 'त': 't', 'थ': 'y', 'द': 'b', 'ध': 'w', 'न': 'g', 'प': 'k', 'फ': 'km', 'ब': 'a', 'भ': 'e',
    'म': 'd', 'य': 'o', 'र': '/', 'ल': 'n', 'व': 'j', 'श': 'z', 'ष': 'if', 'स': ';', 'ह': 'x' };
  var HALF = { 'फ': 'Km', 'क': 'S', 'ख': 'V', 'ग': 'U', 'च': 'R', 'ज': 'H', 'ण': '0', 'त': 'T', 'थ': 'Y', 'ध': 'W', 'न': 'G', 'प': 'K', 'ब': 'A',
    'भ': 'E', 'म': 'D', 'ल': 'N', 'व': 'J', 'श': 'Z', 'ष': 'i', 'स': ':' };
  var CONJ = { 'क्ष': 'If', 'त्र': 'q', 'ज्ञ': '1', 'त्त': 'Q', 'द्ध': '4', 'द्द': '2', 'द्य': 'B', 'क्त': 'Qm', 'श्र': '>' };
  var CONJ_HALF = { 'क्ष': 'I' };
  var VOWEL = { 'अ': 'c', 'आ': 'cf', 'इ': 'O', 'ई': 'O{', 'उ': 'p', 'ऊ': 'pm', 'ऋ': 'C', 'ए': 'P', 'ऐ': 'P]', 'ओ': 'cf]', 'औ': 'cf}' };
  var MATRA = { 'ा': 'f', 'ि': 'l', 'ी': 'L', 'ु': "'", 'ू': '"', 'ृ': '[', 'े': ']', 'ै': '}', 'ो': 'f]', 'ौ': 'f}' };
  var MOD = { 'ं': '+', 'ँ': 'F', 'ः': 'M' };
  var DIG = { '०': ')', '१': '!', '२': '@', '३': '#', '४': '$', '५': '%', '६': '^', '७': '&', '८': '*', '९': '(' };
  var PUNCT = { '।': '.' };

  function isDeva(c) { return c >= 'ऀ' && c <= 'ॿ'; }
  function half(c, final) { return (!final && HALF[c]) ? HALF[c] : FULL[c] + '\\'; }

  function convert(text) {
    var out = [], i = 0, n = text.length;
    while (i < n) {
      var ch = text[i];
      if (FULL[ch]) {
        var cl = [ch], j = i + 1;
        while (j + 1 < n && text[j] === HALANT && FULL[text[j + 1]]) { cl.push(text[j + 1]); j += 2; }
        var trailing = j < n && text[j] === HALANT;
        if (trailing) j++;
        var matras = [], mods = [];
        while (j < n && MATRA[text[j]]) { matras.push(text[j]); j++; }
        while (j < n && MOD[text[j]]) { mods.push(text[j]); j++; }
        var reph = cl.length > 1 && cl[0] === RA;
        if (reph) cl = cl.slice(1);
        var rakar = cl.length > 1 && cl[cl.length - 1] === RA;
        if (rakar) cl = cl.slice(0, -1);
        var wordEnd = j >= n || !isDeva(text[j]);
        var body = [], k = 0;
        while (k < cl.length) {
          var last = k === cl.length - 1;
          var pair = k + 1 < cl.length ? cl[k] + HALANT + cl[k + 1] : null;
          if (pair && CONJ[pair]) {
            var lastPair = k + 1 === cl.length - 1;
            body.push(lastPair && !trailing ? CONJ[pair] : (CONJ_HALF[pair] || CONJ[pair] + '\\'));
            k += 2; continue;
          }
          if ((cl[k] === 'ट' || cl[k] === 'ड') && k + 1 < cl.length && cl[k + 1] === cl[k]) {
            body.push(FULL[cl[k]] + '\\'); k++; continue;
          }
          body.push(last && !trailing ? FULL[cl[k]] : half(cl[k], last && wordEnd));
          k++;
        }
        var s = body.join('');
        if (rakar) s += ('टठडढ'.indexOf(cl[cl.length - 1]) >= 0) ? '«' : '|';
        var pre = matras.indexOf('ि') >= 0 ? 'l' : '';
        var post = matras.filter(function (m) { return m !== 'ि'; }).map(function (m) { return MATRA[m]; }).join('');
        if (reph) {
          if (post[0] === 'f' || post[0] === 'L') post = post[0] + '{' + post.slice(1);
          else post = '{' + post;
        }
        out.push(pre + s + post + mods.map(function (m) { return MOD[m]; }).join(''));
        i = j; continue;
      }
      if (VOWEL[ch]) {
        var v = VOWEL[ch], jj = i + 1;
        while (jj < n && MOD[text[jj]]) { v += MOD[text[jj]]; jj++; }
        out.push(v); i = jj; continue;
      }
      out.push(DIG[ch] || PUNCT[ch] || MATRA[ch] || MOD[ch] || ch);
      i++;
    }
    return out.join('').replace(/\/'/g, '?').replace(/\/"/g, '¿');
  }

  // A run = Devanagari letters with the spaces between them (and the danda).
  var RUN = /[ऀ-ॿ]+(?:\s+[ऀ-ॿ]+)*/g;

  function wrapNode(node) {
    var t = node.nodeValue;
    if (!RUN.test(t)) return;
    RUN.lastIndex = 0;
    var frag = document.createDocumentFragment(), last = 0, m;
    while ((m = RUN.exec(t))) {
      if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
      var sr = document.createElement('span'); sr.className = 'sr-np'; sr.textContent = m[0];
      var ak = document.createElement('span'); ak.className = 'ak'; ak.setAttribute('aria-hidden', 'true'); ak.textContent = convert(m[0]);
      frag.appendChild(sr); frag.appendChild(ak);
      last = m.index + m[0].length;
    }
    if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }

  function wrap(root) {
    root = root || document;
    var hosts = [];
    if (root.nodeType === 1 && root.hasAttribute('data-np')) hosts.push(root);
    Array.prototype.push.apply(hosts, root.querySelectorAll('[data-np]'));
    hosts.forEach(function (h) {
      var w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          var p = n.parentNode;
          if (!p || (p.classList && (p.classList.contains('ak') || p.classList.contains('sr-np')))) return NodeFilter.FILTER_REJECT;
          if (p.closest && p.closest('script,style,input,textarea,option,[data-np-skip]')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      var list = [], n;
      while ((n = w.nextNode())) list.push(n);
      list.forEach(wrapNode);
    });
  }

  if (document.readyState !== 'loading') wrap(document);
  else document.addEventListener('DOMContentLoaded', function () { wrap(document); });

  return { convert: convert, wrap: wrap };
})();
