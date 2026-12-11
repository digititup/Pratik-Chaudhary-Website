/* ============================================================================
   digititup.com — video engine
   ----------------------------------------------------------------------------
   THE VIDEO LIST — where it comes from:
   update-videos.command (run before every deploy) fetches the YouTube feed on
   the admin's machine and ships it as data/feed.json. Visitors read that
   same-origin snapshot and paint instantly — they never call YouTube or any
   proxy service. The in-browser feed fetcher further down survives only as a
   fallback (snapshot missing) or an opt-in background top-up
   (config.liveFeed: true in videos.json).

   Every main-channel long video has a number (#789 is the newest). Numbers are
   worked out by counting backwards from `config.latestNumber`, skipping any id
   listed in `shorts` — so vertical Shorts never take a number and never appear.

   SOURCES PDFs — the simple rule:
   A file called resources/717.pdf is automatically the sources document for
   video #717. Nothing needs to be registered anywhere. Extra documents for the
   same video get the number plus a word, e.g. resources/687List.pdf.

   data/pdfs.json lists the files currently in resources/ (regenerate it with
   update-pdf-list.command after adding PDFs). As a safety net, the page also
   checks resources/<number>.pdf directly for the videos it shows, so a freshly
   added PDF appears even before the list is regenerated.

   data/videos.json shape:
   {
     "config":  { "latestNumber": 789, "latestVideoId": "abc…" },
     "videos":  [ { "number": 789, "videoId": "abc…", "title": "…",
                    "pdf": "789-topic-sources.pdf", "date": "2026-08-07" } ],
     "shorts":  [ "id1", "id2" ],
     "corrections": [ { "number": 717, "title": "…", "timestamp": "6:51",
                        "description": "…", "type": "Editing",
                        "videoId": "…"  <- optional } ]
   }
   `videos` entries are optional overrides: use one to give a video a custom
   PDF filename, or to give an old video a title so it gets a full card.
   ========================================================================== */
var DR = (function () {
  'use strict';

  var CHANNELS = {
    main:  'UCGIYcCYLaJklwVXdjf2Qp4A',   // youtube.com/@PratikkChaudhary
    vlogs: 'UCGIYcCYLaJklwVXdjf2Qp4A'    // youtube.com/@PratikkChaudhary
  };

  function feedUrl(id) { return 'https://www.youtube.com/feeds/videos.xml?channel_id=' + id; }
  function thumbUrl(id) { return 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; }
  function watchUrl(id) { return 'https://www.youtube.com/watch?v=' + id; }

  /* ---------- feed (cached; three CORS-friendly routes raced, no API key) ----
     The video list only changes when a new video is published, so the last
     successful feed answer is remembered in localStorage and every page paints
     from that copy instantly, with zero network requests. The live feed is
     checked again in the background at most once every FEED_TTL (immediately
     only when no copy exists yet). When a check runs, all three routes race in
     parallel with a per-request timeout and the first to answer wins; a total
     failure backs off for FEED_RETRY while the remembered copy keeps the page
     complete. When the check finds a genuinely new video, the page quietly
     repaints with it. */

  var FEED_TTL = 6 * 60 * 60 * 1000;      // recheck the live feed every 6 h at most
  var FEED_RETRY = 15 * 60 * 1000;        // after a total failure, wait 15 min
  var FEED_TIMEOUT = 8000;                // per-route timeout

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function feedCache(ch) {
    try {
      var j = JSON.parse(lsGet('dr.feed.' + ch));
      if (j && j.items && j.items.length) return j;
    } catch (e) {}
    return null;
  }

  function viaRss2json(ch, signal) {
    return fetch('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(feedUrl(ch)), { signal: signal })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        if (!j.items || !j.items.length) throw 0;
        return j.items.map(function (it) {
          var id = (it.guid || '').split(':').pop() || (it.link || '').split('v=').pop();
          return { id: id, title: it.title, published: it.pubDate };
        });
      });
  }
  function viaProxy(url, ch, signal) {
    return fetch(url + encodeURIComponent(feedUrl(ch)), { signal: signal })
      .then(function (r) { if (!r.ok) throw 0; return r.text(); })
      .then(parseXml);
  }
  function parseXml(text) {
    var doc = new DOMParser().parseFromString(text, 'text/xml');
    var out = [];
    doc.querySelectorAll('entry').forEach(function (en) {
      var id = en.getElementsByTagName('yt:videoId')[0];
      var t = en.getElementsByTagName('title')[0];
      var p = en.getElementsByTagName('published')[0];
      if (id && t) out.push({ id: id.textContent.trim(), title: t.textContent.trim(), published: p ? p.textContent.trim() : '' });
    });
    if (!out.length) throw 0;
    return out;
  }

  // race the three routes; first success wins, the losers are aborted
  function fetchLatest(ch) {
    var routes = [
      function (s) { return viaRss2json(ch, s); },
      function (s) { return viaProxy('https://api.allorigins.win/raw?url=', ch, s); },
      function (s) { return viaProxy('https://corsproxy.io/?url=', ch, s); }
    ];
    var ctrls = [];
    function stopAll() {
      ctrls.forEach(function (c) { if (c) try { c.abort(); } catch (e) {} });
      ctrls = [];
    }
    return new Promise(function (resolve, reject) {
      var pending = routes.length;
      routes.forEach(function (make) {
        var ctrl = ('AbortController' in window) ? new AbortController() : null;
        ctrls.push(ctrl);
        var timer = setTimeout(function () { if (ctrl) try { ctrl.abort(); } catch (e) {} }, FEED_TIMEOUT);
        make(ctrl ? ctrl.signal : undefined).then(function (items) {
          clearTimeout(timer);
          stopAll();
          resolve(items);
        }, function () {
          clearTimeout(timer);
          if (--pending === 0) reject(0);
        });
      });
    });
  }

  // The one entry point the pages use. Returns
  //   { cached: items|null, fresh: Promise<items|null>|null }
  // cached paints instantly; fresh exists only when a background check runs.
  function getFeed(ch) {
    var c = feedCache(ch);
    var stale = !c || (Date.now() - c.t) > FEED_TTL;
    var cooling = (Date.now() - (+lsGet('dr.feedfail.' + ch) || 0)) < FEED_RETRY;
    var fresh = null;
    if (stale && !(cooling && c)) {
      fresh = fetchLatest(ch).then(function (items) {
        lsSet('dr.feed.' + ch, JSON.stringify({ t: Date.now(), items: items }));
        return items;
      }).catch(function () {
        lsSet('dr.feedfail.' + ch, String(Date.now()));
        // keep the old copy alive rather than hammering a failing network
        if (c) lsSet('dr.feed.' + ch, JSON.stringify({ t: Date.now() - FEED_TTL + FEED_RETRY, items: c.items }));
        return null;
      });
    }
    return { cached: c ? c.items : null, fresh: fresh };
  }

  function feedChanged(oldItems, newItems) {
    if (!oldItems) return true;
    function key(list) {
      return list.map(function (x) { return x.id + '|' + x.title; }).join('\n');
    }
    return key(oldItems) !== key(newItems);
  }

  /* ---------- deploy-time snapshot: the normal source ----------
     update-videos.command fetches the YouTube feed on the admin's machine
     before every deploy and ships it as data/feed.json. Visitors read that
     same-origin file and never call YouTube or any proxy. The browser-side
     feed machinery above only runs as a fallback when the snapshot is missing,
     or as a background top-up when config.liveFeed is set to true. */

  function fetchSnapshot(prefix) {
    return fetch((prefix || '') + 'data/feed.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        if (!j || !j.items || !j.items.length) throw 0;
        return j;
      })
      .catch(function () { return null; });
  }

  // What every page calls. Resolves to
  //   { manifest, items, fresh }  — items paints now, fresh (a promise or
  // null) may deliver a newer list to repaint with.
  function loadVideoData(prefix) {
    return Promise.all([fetchSnapshot(prefix), fetchManifest(prefix)]).then(function (r) {
      var snap = r[0], manifest = r[1];
      var out = { manifest: manifest, items: snap ? snap.items : null, fresh: null };
      var wantLive = !snap || !!(manifest.config && manifest.config.liveFeed === true);
      if (wantLive) {
        var feed = getFeed(CHANNELS.main);
        var mem = feedCache(CHANNELS.main);
        // the browser's own remembered feed wins only if it is newer than the snapshot
        if (feed.cached && (!snap || (mem && mem.t > snap.t))) out.items = feed.cached;
        out.fresh = feed.fresh;
      }
      return out;
    });
  }

  /* ---------- provisional topics for brand-new uploads ----------
     A new video reaches the site before anyone registers it in videos.json.
     Until that happens, a topic is guessed from the title so the video slots
     into the category filters immediately. A registered category always wins
     the moment it is added. */

  var AUTO_CATS = [
    ['mysteries',   /(mystery|mysterious|haunted|haunting|ghost|ufo|alien|curse|cursed|yeti|paranormal|unsolved|afterlife|legend)/],
    ['stories',     /(survival|survivor|survive|shipwreck|hijack|kidnap|crash|stranded|escape|vanished|disappeared|rescue|heist)/],
    ['science',     /(science|scientist|space|nasa|isro|planet|asteroid|virus|vaccine|dna|gene|dinosaur|volcano|earthquake|quantum|evolution|medicine|disease|outbreak)/],
    ['tech',        /(artificial intelligence|\bai\b|chatgpt|deepseek|grok|robot|hacker|hacking|cyber|crypto|bitcoin|deepfake|algorithm|smartphone|\btech\b)/],
    ['environment', /(climate|global warming|pollution|air quality|delhi air|smog|\baqi\b|flood|wildfire|heatwave|glacier|deforestation|environment|wildlife|whale|tiger|elephant|ganga|monsoon)/],
    ['world',       /(iran|israel|gaza|palestine|ukraine|russia|putin|china|taiwan|pakistan|bangladesh|afghanistan|taliban|north korea|america|trump|\busa?\b|nato|\bwar\b|geopolit|foreign policy|diplomac|cartel|dictator)/],
    ['politics',    /(election|\bvote\b|voting|\bevm\b|parliament|lok sabha|supreme court|minister|government|\bscam\b|corruption)/],
    ['society',     /(bollywood|influencer|godman|\bbaba\b|caste|dowry|matrimony|social media)/]
  ];
  function autoCat(title) {
    var t = ' ' + String(title || '').toLowerCase() + ' ';
    for (var i = 0; i < AUTO_CATS.length; i++) {
      if (AUTO_CATS[i][1].test(t)) return AUTO_CATS[i][0];
    }
    return null;
  }

  /* ---------- manifest ---------- */

  function blank() { return { config: {}, videos: [], shorts: [], corrections: [], pdfs: [] }; }

  function normalise(j) {
    return {
      config: j.config || {},
      videos: j.videos || j.resources || [],
      shorts: j.shorts || [],
      corrections: j.corrections || [],
      categories: j.categories || [],
      pdfs: j.pdfs || []
    };
  }

  function fetchPdfList(prefix) {
    // A single-file build can embed the list as window.DR_PDFS.
    if (window.DR_PDFS) return Promise.resolve(window.DR_PDFS);
    return fetch((prefix || '') + 'data/pdfs.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { return Array.isArray(j) ? j : (j.pdfs || []); })
      .catch(function () { return []; });
  }

  function fetchManifest(prefix) {
    // A single-file build embeds the manifest, so it works straight off the disk.
    var manifest = window.DR_DATA
      ? Promise.resolve(normalise(window.DR_DATA))
      : fetch((prefix || '') + 'data/videos.json', { cache: 'no-store' })
          .then(function (r) { if (!r.ok) throw 0; return r.json(); })
          .then(normalise)
          .catch(blank);

    return Promise.all([manifest, fetchPdfList(prefix)]).then(function (r) {
      var m = r[0];
      // merge the folder scan into whatever the manifest already listed
      var seen = {};
      m.pdfs = (m.pdfs || []).concat(r[1]).filter(function (f) {
        f = String(f);
        if (seen[f]) return false;
        seen[f] = true;
        return /\.pdf$/i.test(f);
      });
      return m;
    });
  }

  /* ---------- numbered PDFs ----------
     resources/717.pdf belongs to video #717. resources/687List.pdf is an extra
     document for #687 — the text between the number and ".pdf" becomes its
     label. The bare "<number>.pdf" file is always the main sources document. */

  function pdfIndex(manifest) {
    var idx = {};
    (manifest.pdfs || []).forEach(function (f) {
      f = String(f);
      var m = f.match(/^(\d+)([^.]*)\.pdf$/i);
      if (!m) return;
      var n = parseInt(m[1], 10);
      var entry = idx[n] = idx[n] || { main: null, extras: [] };
      if (m[2] === '') entry.main = f;
      else entry.extras.push({ file: f, label: pdfLabel(m[2]) });
    });
    return idx;
  }
  function pdfLabel(suffix) {
    suffix = suffix.replace(/^[-_ ]+/, '').replace(/[-_]+/g, ' ').trim();
    if (!suffix) return 'Extra PDF';
    if (/^list$/i.test(suffix)) return 'Checklist PDF';
    return suffix.charAt(0).toUpperCase() + suffix.slice(1) + ' PDF';
  }

  // Every file shown for one video: the hand-registered one wins the
  // "Sources PDF" slot, then the numbered file, then any extras.
  function pdfsFor(idx, number, resource) {
    var out = [];
    var explicit = resource && resource.pdf;
    if (explicit) out.push({ file: explicit, label: 'Sources PDF' });
    var e = number != null ? idx[number] : null;
    if (e) {
      if (e.main && e.main !== explicit) {
        out.push({ file: e.main, label: out.length ? 'Sources PDF (2)' : 'Sources PDF' });
      }
      e.extras.forEach(function (x) { if (x.file !== explicit) out.push(x); });
    }
    return out;
  }

  /* ---------- numbering ----------
     Feed entries arrive newest-first. Walk down from the anchor number,
     skipping anything flagged as a Short. If the anchor id appears in the feed
     we start counting there; otherwise the newest non-Short item is the anchor. */

  function numberFeed(feed, manifest) {
    var shorts = {};
    (manifest.shorts || []).forEach(function (id) { shorts[id] = true; });

    var known = {};
    (manifest.videos || []).forEach(function (v) { if (v.videoId) known[v.videoId] = v.number; });

    var anchorNum = parseInt(manifest.config && manifest.config.latestNumber, 10);
    var anchorId = manifest.config && manifest.config.latestVideoId;

    var longs = (feed || []).filter(function (f) { return !shorts[f.id]; });

    var startIdx = 0;
    if (anchorId) {
      for (var k = 0; k < longs.length; k++) {
        if (longs[k].id === anchorId) { startIdx = k; break; }
      }
    }

    // Counted numbers below this are discarded: entries that old have not been
    // verified against their PDFs, and a wrongly counted number would attach
    // the wrong sources document. Registered numbers are never affected.
    var floor = parseInt(manifest.config && manifest.config.autoNumberFloor, 10);

    return longs.map(function (f, idx) {
      var n = null;
      if (known[f.id] !== undefined && known[f.id] !== null) {
        n = known[f.id];                       // an explicit number always wins
      } else if (!isNaN(anchorNum)) {
        n = anchorNum - (idx - startIdx);      // count backwards from the anchor
        if (!isNaN(floor) && n < floor) n = null;
      }
      return { id: f.id, title: f.title, published: f.published, number: n };
    });
  }

  function merge(feed, manifest) {
    var anchorNum = parseInt(manifest.config && manifest.config.latestNumber, 10);
    var numbered = numberFeed(feed, manifest);
    var idx = pdfIndex(manifest);
    var res = {}, resByNum = {}, cor = {};
    (manifest.videos || []).forEach(function (v) {
      if (v.videoId) res[v.videoId] = v;
      if (v.number != null) resByNum[v.number] = v;
    });

    (manifest.corrections || []).forEach(function (c) {
      if (c.videoId) (cor[c.videoId] = cor[c.videoId] || []).push(c);
      if (c.number != null) (cor['#' + c.number] = cor['#' + c.number] || []).push(c);
    });
    function corrFor(id, number) {
      return cor[id] || (number != null ? cor['#' + number] : null) || null;
    }

    var seen = {}, seenNums = {}, list = [];
    numbered.forEach(function (f) {
      seen[f.id] = true;
      var r = res[f.id] || null;
      // a number registered by hand wins over the one counted from the feed,
      // and the correction lookup has to use that same number
      var n = (r && r.number != null) ? r.number : f.number;
      if (!r && n != null && resByNum[n] && !resByNum[n].videoId) r = resByNum[n];
      if (n != null) seenNums[n] = true;
      var catReg = (r && r.category) || null;
      var cat = catReg || autoCat((r && r.title) || f.title);
      list.push({
        id: f.id,
        number: n,
        title: (r && r.title) || f.title,
        published: f.published,
        resource: r,
        category: cat,
        catAuto: !catReg && !!cat,
        pdfs: pdfsFor(idx, n, r),
        corrections: corrFor(f.id, n),
        fromFeed: true
      });
    });

    (manifest.videos || []).forEach(function (v) {
      if (v.videoId && seen[v.videoId]) return;
      if (v.number != null && seenNums[v.number]) return;
      if (v.number != null) seenNums[v.number] = true;
      list.push({
        id: v.videoId || '',
        number: v.number != null ? v.number : null,
        title: v.title || ('Video #' + v.number),
        published: v.date || '',
        resource: v,
        category: v.category || null,
        pdfs: pdfsFor(idx, v.number, v),
        corrections: corrFor(v.videoId, v.number),
        fromFeed: false
      });
    });

    list.sort(function (a, b) {
      if (a.number != null && b.number != null) return b.number - a.number;
      if (a.number != null) return -1;
      if (b.number != null) return 1;
      return new Date(b.published || 0) - new Date(a.published || 0);
    });

    // Numbered PDFs whose video is not on a card end up in the archive.
    // Numbers above the anchor belong to videos that have not been released
    // yet (a sources PDF uploaded in advance), so they stay hidden until
    // config.latestNumber is bumped.
    var archive = [];
    Object.keys(idx).forEach(function (n) {
      n = parseInt(n, 10);
      if (seenNums[n]) return;
      if (!isNaN(anchorNum) && n > anchorNum && !resByNum[n]) return;
      var files = pdfsFor(idx, n, resByNum[n]);
      if (!files.length) return;
      archive.push({ number: n, pdfs: files, corrections: corrFor(null, n) });
    });
    archive.sort(function (a, b) { return b.number - a.number; });

    list.archive = archive;
    return list;
  }

  /* ---------- helpers ---------- */

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }
  function valid(id) { return id && id.length === 11; }

  function pdfPills(pdfs) {
    return (pdfs || []).map(function (p) {
      return '<a class="pill pill-tq" href="resources/' + esc(p.file) + '" target="_blank" rel="noopener">' + esc(p.label) + '</a>';
    }).join('');
  }

  /* ---------- card ---------- */

  function card(v, i, opts) {
    opts = opts || {};
    var ok = valid(v.id);
    var hasPdf = v.pdfs && v.pdfs.length;
    var pills = '';
    if (ok) pills += '<a class="pill" href="' + watchUrl(v.id) + '" target="_blank" rel="noopener">Watch</a>';
    pills += pdfPills(v.pdfs);
    if (v.corrections && v.corrections.length) {
      var chash = v.number != null ? '#v' + esc(v.number) : '';
      pills += '<a class="pill pill-az" data-corrlink href="resources.html?view=corrections' + chash + '">' +
        (v.corrections.length > 1 ? v.corrections.length + ' corrections' : 'Correction') + '</a>';
    }
    if (v.category && opts.catMeta && opts.catMeta[v.category]) {
      var cm = opts.catMeta[v.category];
      pills += '<span class="vcat"' + (cm.color ? ' style="--cc:' + esc(cm.color) + '"' : '') +
        (v.catAuto ? ' title="Topic detected automatically from the title"' : '') +
        '>' + esc(cm.name) + '</span>';
    }
    var note = (!hasPdf && opts.pending && v.number != null) ? '<span class="vnote">Sources document coming soon</span>' : '';

    // the thumbnail is a link with no text of its own, so it needs a spoken label
    var label = 'Watch' + (v.number != null ? ' video #' + v.number : '') +
                (v.title ? ': ' + v.title : '') + ' on YouTube';
    var thumb = ok
      ? '<a class="vthumb" href="' + watchUrl(v.id) + '" target="_blank" rel="noopener" aria-label="' + esc(label) + '">'
      : '<span class="vthumb">';

    return '<article class="vcard rv" style="--d:' + (0.05 * (i % 3)).toFixed(2) + 's"' +
      ' data-title="' + esc((v.title || '').toLowerCase()) + '"' +
      ' data-num="' + (v.number != null ? v.number : '') + '"' +
      ' data-cat="' + esc(v.category || '') + '"' +
      ' data-pdf="' + (hasPdf ? 1 : 0) + '"' +
      ' data-cor="' + (v.corrections && v.corrections.length ? 1 : 0) + '">' +
      thumb +
        (ok ? '<img loading="lazy" decoding="async" width="480" height="360" alt="" src="' + thumbUrl(v.id) + '" onerror="this.style.opacity=0">' : '') +
        (v.number != null ? '<span class="vnum">#' + esc(v.number) + '</span>' : '') +
        (v.published ? '<span class="vdate">' + esc(fmtDate(v.published)) + '</span>' : '') +
        '<span class="vplay"></span>' +
      (ok ? '</a>' : '</span>') +
      '<div class="vbody">' +
        '<h3>' + esc(v.title) + '</h3>' +
        '<div class="vfoot">' + pills + note + '</div>' +
      '</div></article>';
  }

  function skeletons(n) {
    var h = '';
    for (var i = 0; i < n; i++) {
      h += '<article class="vcard skel"><span class="vthumb"></span>' +
        '<div class="vbody"><div class="skel-line"></div><div class="skel-line s"></div></div></article>';
    }
    return h;
  }

  function reveal(el) {
    if (window.DRwatch) window.DRwatch(el);
    else el.querySelectorAll('.rv').forEach(function (x) { x.classList.add('in'); });
  }

  /* ---------- safety net ----------
     For every numbered card that has no PDF yet, quietly check whether
     resources/<number>.pdf exists on the server. If it does, show the button.
     This is what makes a freshly uploaded 789.pdf appear with zero admin work,
     even before data/pdfs.json has been regenerated. */

  function probePdfs(scope) {
    if (!/^https?:$/.test(location.protocol)) return;
    var prefix = scope.getAttribute('data-prefix') || '';
    scope.querySelectorAll('.vcard[data-pdf="0"]').forEach(function (c) {
      var n = c.getAttribute('data-num');
      if (!n) return;
      var file = n + '.pdf';
      fetch(prefix + 'resources/' + file, { method: 'HEAD' })
        .then(function (r) {
          if (!r.ok) return;
          var foot = c.querySelector('.vfoot');
          if (!foot) return;
          var note = foot.querySelector('.vnote');
          if (note) note.remove();
          foot.insertAdjacentHTML('beforeend',
            '<a class="pill pill-tq" href="' + prefix + 'resources/' + file + '" target="_blank" rel="noopener">Sources PDF</a>');
          c.setAttribute('data-pdf', '1');
        })
        .catch(function () {});
    });
  }

  /* ---------- home ---------- */

  function renderHome(sel, n) {
    n = n || 3;
    var el = document.querySelector(sel);
    if (!el) return;
    el.innerHTML = skeletons(n);
    loadVideoData().then(function (d) {
      function paint(items) {
        var list = merge(items || [], d.manifest);
        if (!list.length) {
          el.innerHTML = '<div class="note" style="grid-column:1/-1;margin-top:0"><em>!</em>' +
            '<span>The live feed could not be reached right now. ' +
            '<a href="https://www.youtube.com/@PratikkChaudhary" target="_blank" rel="noopener">Open the YouTube channel</a> instead.</span></div>';
          return;
        }
        el.innerHTML = list.slice(0, n).map(function (v, i) { return card(v, i, {}); }).join('');
        reveal(el);
        probePdfs(el);
      }
      paint(d.items);
      if (d.fresh) {
        d.fresh.then(function (items) {
          if (items && feedChanged(d.items, items)) paint(items);
        });
      }
    });
  }

  /* ---------- resources ---------- */

  function renderResources(sel, noteSel) {
    var el = document.querySelector(sel);
    if (!el) return;
    el.innerHTML = skeletons(6);
    loadVideoData().then(function (d) {
      var note = noteSel && document.querySelector(noteSel);
      var catMeta = {};
      (d.manifest.categories || []).forEach(function (c) { catMeta[c.id] = c; });

      function paint(items) {
        var list = merge(items || [], d.manifest);
        if (!list.length && !list.archive.length) {
          el.innerHTML = empty('No videos yet', 'New long-form videos appear here automatically, each with its number and its sources document.');
          return;
        }
        el.innerHTML = list.map(function (v, i) { return card(v, i, { pending: v.fromFeed, catMeta: catMeta }); }).join('');
        renderArchive(list.archive);
        renderCatChips(d.manifest, list);
        reveal(el);
        probePdfs(el);
        wireFilters(el);
      }

      paint(d.items);
      if (d.fresh) {
        d.fresh.then(function (items) {
          if (items) {
            if (feedChanged(d.items, items)) paint(items);
          } else if (!d.items) {
            // no snapshot, nothing remembered, and the network failed
            if (note) {
              note.style.display = 'flex';
              note.innerHTML = '<em>!</em><span>The live YouTube feed could not be reached from this network, so the newest videos may be missing. Every sources document is still listed below.</span>';
            }
          }
        });
      }
    });
  }

  /* ---------- category chips ---------- */

  function renderCatChips(manifest, list) {
    var box = document.getElementById('cat-chips');
    if (!box || !(manifest.categories || []).length) return;
    var counts = {};
    list.forEach(function (v) { if (v.category) counts[v.category] = (counts[v.category] || 0) + 1; });
    if (filterState.cat && !counts[filterState.cat]) filterState.cat = '';
    var html = '<button class="fbtn' + (filterState.cat ? '' : ' on') + '" data-cat="">All topics</button>';
    manifest.categories.forEach(function (c) {
      if (!counts[c.id]) return;
      html += '<button class="fbtn' + (filterState.cat === c.id ? ' on' : '') + '" data-cat="' + esc(c.id) + '">' +
        (c.color ? '<i class="cdot" style="background:' + esc(c.color) + '"></i>' : '') + esc(c.name) +
        ' <span class="catn">' + counts[c.id] + '</span></button>';
    });
    box.innerHTML = html;
    box.style.display = '';
  }

  function renderArchive(archive) {
    var box = document.getElementById('res-archive');
    var grid = document.getElementById('res-archive-list');
    if (!box || !grid || !archive || !archive.length) return;
    grid.innerHTML = archive.map(function (a, i) {
      var links = pdfPills(a.pdfs);
      if (a.corrections && a.corrections.length) {
        links += '<a class="pill pill-az" href="corrections.html#v' + esc(a.number) + '">' +
          (a.corrections.length > 1 ? a.corrections.length + ' corrections' : 'Correction') + '</a>';
      }
      return '<div class="arow rv" style="--d:' + (0.02 * (i % 8)).toFixed(2) + 's"' +
        ' data-title="" data-num="' + esc(a.number) + '" data-pdf="1"' +
        ' data-cor="' + (a.corrections && a.corrections.length ? 1 : 0) + '">' +
        '<span class="anum">#' + esc(a.number) + '</span>' +
        '<span class="alinks">' + links + '</span>' +
      '</div>';
    }).join('');
    box.style.display = '';
    reveal(box);
  }

  function empty(title, body) {
    return '<div class="empty" style="grid-column:1/-1;margin-top:0">' +
      '<div class="eg"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z"/><path d="m10 9 5 3-5 3z"/></svg></div>' +
      '<b>' + esc(title) + '</b><p>' + esc(body) + '</p></div>';
  }

  // Filter state lives at module level so a background repaint (a new video
  // arriving) keeps whatever search, filter and topic the visitor had chosen.
  var filterState = { mode: 'all', cat: '' };

  function applyFilters(grid) {
    var search = document.getElementById('vsearch');
    var archiveBox = document.getElementById('res-archive');
    var q = ((search && search.value) || '').toLowerCase().trim().replace(/^#/, '');
    function match(c) {
      var okQ = !q ||
        c.getAttribute('data-title').indexOf(q) !== -1 ||
        c.getAttribute('data-num').indexOf(q) === 0;
      var okF = filterState.mode === 'all' ? true
        : filterState.mode === 'pdf' ? c.getAttribute('data-pdf') === '1'
        : filterState.mode === 'correction' ? c.getAttribute('data-cor') === '1' : true;
      var okC = !filterState.cat || (c.getAttribute('data-cat') || '') === filterState.cat;
      return okQ && okF && okC;
    }
    var shown = 0;
    grid.querySelectorAll('.vcard').forEach(function (c) {
      var on = match(c);
      c.style.display = on ? '' : 'none';
      if (on) shown++;
    });
    var archiveShown = 0;
    if (archiveBox) {
      archiveBox.querySelectorAll('.arow').forEach(function (c) {
        var on = match(c);
        c.style.display = on ? '' : 'none';
        if (on) archiveShown++;
      });
      // hide the whole section when nothing in it matches
      // (archive rows carry no category, so hide them whenever a topic is chosen)
      var showArchive = archiveBox.querySelector('.arow') && archiveShown && !filterState.cat;
      archiveBox.style.display = showArchive ? '' : 'none';
    }
    var none = document.getElementById('noresults');
    if (none) none.style.display = (shown + (filterState.cat ? 0 : archiveShown)) ? 'none' : 'block';
  }

  function wireFilters(grid) {
    applyFilters(grid);              // re-apply the current filters to fresh cards
    if (wireFilters.done) return;    // listeners are bound once, by delegation
    wireFilters.done = true;

    var search = document.getElementById('vsearch');
    if (search) search.addEventListener('input', function () { applyFilters(grid); });

    document.querySelectorAll('.fbtn[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.fbtn[data-filter]').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        filterState.mode = b.getAttribute('data-filter');
        applyFilters(grid);
      });
    });

    var chips = document.getElementById('cat-chips');
    if (chips) {
      chips.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('.fbtn');
        if (!b) return;
        chips.querySelectorAll('.fbtn').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        filterState.cat = b.getAttribute('data-cat') || '';
        applyFilters(grid);
      });
    }
  }

  /* ---------- videos + corrections hub ----------
     One page, two views. #view-library holds the grid, #view-corrections the
     corrections list. ?view=corrections or a #v<number> hash opens the
     corrections view directly, so old corrections.html#v717 links keep
     working through the redirect. */

  function initHub() {
    var tabs = document.querySelectorAll('.vtab');
    var views = { library: document.getElementById('view-library'), corrections: document.getElementById('view-corrections') };
    if (!tabs.length || !views.library || !views.corrections) return;

    function activate(which, scrollTarget) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-view') === which;
        t.classList.toggle('on', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      views.library.style.display = which === 'library' ? '' : 'none';
      views.corrections.style.display = which === 'corrections' ? '' : 'none';
      if (scrollTarget) {
        var t = null;
        try { t = document.getElementById(scrollTarget); } catch (e) {}
        if (t) setTimeout(function () { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 350);
      }
    }

    tabs.forEach(function (t) {
      t.addEventListener('click', function () { activate(t.getAttribute('data-view')); });
    });

    // clicking a correction pill anywhere on this page switches the view in place
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[data-corrlink]');
      if (!a) return;
      e.preventDefault();
      var m = (a.getAttribute('href') || '').match(/#(v\d+)/);
      activate('corrections', m ? m[1] : null);
    });

    var params = new URLSearchParams(location.search);
    var hashV = /^#v\d+$/.test(location.hash || '') ? location.hash.slice(1) : null;
    if (params.get('view') === 'corrections' || hashV) activate('corrections', hashV);
    else activate('library');
  }

  /* ---------- corrections ---------- */

  function renderCorrections(sel) {
    var el = document.querySelector(sel);
    if (!el) return;

    fetchManifest().then(function (m) {
      var items = (m.corrections || []).slice();
      if (!items.length) {
        el.innerHTML = '<div class="empty" style="margin-top:0">' +
          '<div class="eg"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></div>' +
          '<b>No corrections listed</b>' +
          '<p>When a factual error is found in a video, the correction is published here openly and permanently.</p></div>';
        return;
      }

      // group by video, so one video with two errors reads as one entry
      var groups = {}, order = [];
      items.forEach(function (c) {
        var key = c.number != null ? String(c.number) : (c.videoId || c.title || '?');
        if (!groups[key]) {
          groups[key] = { number: c.number, title: c.title, videoId: c.videoId, rows: [] };
          order.push(key);
        }
        if (!groups[key].videoId && c.videoId) groups[key].videoId = c.videoId;
        groups[key].rows.push(c);
      });
      order.sort(function (a, b) {
        var na = groups[a].number, nb = groups[b].number;
        if (na != null && nb != null) return nb - na;
        return 0;
      });

      el.innerHTML = order.map(function (key, i) {
        var g = groups[key];
        var ok = valid(g.videoId);
        var rows = g.rows.map(function (c) {
          var t = (c.type || 'Other');
          return '<div class="crow">' +
            '<span class="ctime">' + esc(c.timestamp || '—') + '</span>' +
            '<p>' + esc(c.description) + '</p>' +
            '<span class="ctype t-' + esc(t.toLowerCase()) + '">' + esc(t) + '</span>' +
          '</div>';
        }).join('');

        return '<article class="card corr rv"' +
          (g.number != null ? ' id="v' + esc(g.number) + '"' : '') +
          ' style="--d:' + (0.04 * i).toFixed(2) + 's">' +
          '<div class="corr-head">' +
            (g.number != null ? '<span class="corr-num">#' + esc(g.number) + '</span>' : '') +
            '<h3>' + esc(g.title || 'Video correction') + '</h3>' +
            (ok ? '<a class="pill" href="' + watchUrl(g.videoId) + '" target="_blank" rel="noopener">Watch</a>' : '') +
          '</div>' +
          '<div class="crows">' + rows + '</div>' +
        '</article>';
      }).join('');

      reveal(el);

      var count = document.getElementById('cor-count');
      if (count) count.textContent = items.length;
      var vids = document.getElementById('cor-videos');
      if (vids) vids.textContent = order.length;

      if (location.hash) {
        var t = null;
        try { t = document.getElementById(location.hash.slice(1)); } catch (e) {}
        if (t) setTimeout(function () { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 320);
      }
    });
  }

  return {
    CHANNELS: CHANNELS,
    thumbUrl: thumbUrl,
    watchUrl: watchUrl,
    fetchLatest: fetchLatest,
    getFeed: getFeed,
    fetchManifest: fetchManifest,
    numberFeed: numberFeed,
    renderHome: renderHome,
    renderResources: renderResources,
    renderCorrections: renderCorrections,
    initHub: initHub
  };
})();
