/* ============================================================================
   Pratik Chaudhary — top videos
   Reads data/videos.json and ranks videos by combined views:
     views (YouTube long-form) + fbViews (Facebook reel) + shortViews (YT Short)
   Ranks by Facebook views, shows combined views.
   Paints whichever of these blocks exist on the page:
     #hits-grid    — #1 feature + #2–6 list (home)
     #more-grid    — #7–12 cards (home)
     #topics-grid  — topic tiles (home)
     #top-grid     — every top video with search + topic chips (Videos page)
   To refresh numbers, update the view fields in data/videos.json.
   ========================================================================== */
(function () {
  'use strict';

  var MIN_TOP = 1000; // a video needs this many combined views to count as "top"

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function k(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }
  function total(v) { return (v.views || 0) + (v.fbViews || 0) + (v.shortViews || 0); }
  function watch(v) { return v.short ? 'https://www.youtube.com/shorts/' + v.videoId : 'https://www.youtube.com/watch?v=' + v.videoId; }
  function thumb(v, q) { return 'https://i.ytimg.com/vi/' + v.videoId + '/' + (v.short ? 'oar2' : (q || 'hqdefault')) + '.jpg'; }
  function lenTag(v) { return v.short ? 'Short' : (v.length || ''); }
  function fmt(d) {
    try { return new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
    catch (e) { return d; }
  }
  function clean(t) { return String(t || '').replace(/\s*#\S+/g, '').replace(/\s{2,}/g, ' ').trim(); }
  function plats(v) {
    return '<span class="t-plats">' +
      (v.views || v.shortViews ? '<span class="y">YT ' + k((v.views || 0) + (v.shortViews || 0)) + '</span>' : '') +
      (v.fbViews ? '<span class="f">FB ' + k(v.fbViews) + '</span>' : '') + '</span>';
  }
  function np(el) { if (el && window.NP) window.NP.wrap(el); }
  function reveal(el) { if (el && window.DRwatch) window.DRwatch(el); }

  var TOPIC = {
    tech:        { em: '🤖', name: 'AI & Tech',          c: '57 226 125' },
    world:       { em: '💸', name: 'Money & Economy',    c: '255 181 71' },
    society:     { em: '🏘️', name: 'Society & Life',     c: '255 122 168' },
    politics:    { em: '🏛️', name: 'Policy & Nepal',     c: '120 170 255' },
    science:     { em: '🔬', name: 'Science Explained',  c: '110 225 230' },
    environment: { em: '🏔️', name: 'Himalaya & Climate', c: '150 230 120' },
    stories:     { em: '🎒', name: 'Travel & Stories',   c: '255 150 90' }
  };

  function card(v, rank, i) {
    return '<a class="t-card rv" style="--d:' + (0.05 * (i % 3)).toFixed(2) + 's" href="' + watch(v) + '" target="_blank" rel="noopener" data-cat="' + esc(v.category) + '" data-title="' + esc(clean(v.title).toLowerCase()) + '">' +
      '<span class="th"><img src="' + thumb(v, 'mqdefault') + '" alt="" loading="lazy" decoding="async" width="320" height="180">' +
        '<span class="rk">' + rank + '</span>' + (lenTag(v) ? '<span class="len' + (v.short ? ' sh' : '') + '">' + esc(lenTag(v)) + '</span>' : '') + '</span>' +
      '<span class="bd"><h3 data-np>' + esc(clean(v.title)) + '</h3>' +
        '<span class="views"><b>' + esc(k(total(v))) + '<small>views</small></b>' + plats(v) + '</span></span>' +
    '</a>';
  }

  fetch('data/videos.json', { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(paint)
    .catch(function () {
      ['hits-grid', 'top-grid'].forEach(function (id) {
        var g = document.getElementById(id);
        if (g) g.innerHTML = '<div class="note" style="grid-column:1/-1"><em>!</em><span>Couldn\'t load the video list. <a href="https://www.youtube.com/@PratikkChaudhary" target="_blank" rel="noopener">Open the YouTube channel</a> instead.</span></div>';
      });
    });

  function paint(d) {
    // Ranking: Facebook views decide the order (that's where the stories travel);
    // the number shown on every card is still the combined YouTube + Facebook count.
    // Videos with no Facebook reel follow after, ordered by combined views.
    var ranked = (d.videos || []).filter(function (v) { return total(v) >= MIN_TOP; })
      .sort(function (a, b) { return ((b.fbViews || 0) - (a.fbViews || 0)) || (total(b) - total(a)); });
    var fbCount = ranked.filter(function (v) { return v.fbViews; }).length;
    if (!ranked.length) return;
    var top = ranked[0], st = (d.config && d.config.channelStats) || {};

    /* ---- hero ---- */
    var drop = document.getElementById('top-drop');
    if (drop) {
      drop.href = watch(top);
      drop.querySelector('img').src = thumb(top, 'mqdefault');
      var p = drop.querySelector('p'); p.textContent = clean(top.title); np(p);
    }
    var cta = document.getElementById('cta-top');
    if (cta) cta.href = watch(top);
    var hv = document.getElementById('hit-views');
    if (hv) hv.textContent = k(total(top));
    if (st.combinedViews && st.youtube && st.facebook) {
      var y = st.youtube.lifetimeViews, f = st.facebook.reelViews, all = y + f;
      var set = function (id, t) { var e = document.getElementById(id); if (e) t(e); };
      set('mega-num', function (e) { e.textContent = all >= 1e6 ? (Math.floor(all / 1e5) / 10) + 'M+' : Math.floor(all / 1000) + 'K+'; });
      set('mega-y', function (e) { e.style.setProperty('--w', (y / all * 100).toFixed(1) + '%'); });
      set('mega-f', function (e) { e.style.setProperty('--w', (f / all * 100).toFixed(1) + '%'); });
      set('mega-yl', function (e) { e.textContent = 'YouTube ' + k(y); });
      set('mega-fl', function (e) { e.textContent = 'Facebook ' + k(f); });
    }

    /* ---- #1 + #2–6 ---- */
    var grid = document.getElementById('hits-grid');
    if (grid) {
      var rest = ranked.slice(1, 6), max = total(top);
      grid.innerHTML =
        '<a class="h-top rv-s" href="' + watch(top) + '" target="_blank" rel="noopener">' +
          '<img src="' + thumb(top, 'maxresdefault') + '" alt="" loading="lazy" decoding="async" ' +
            'onerror="this.onerror=null;this.src=\'' + thumb(top) + '\'">' +
          '<span class="h-rank">1</span>' +
          '<div class="body">' +
            '<span class="h-badge">🔥 ' + esc(k(total(top))) + ' views</span> ' + plats(top) +
            '<h3 data-np>' + esc(clean(top.title)) + '</h3>' +
            '<div class="h-meta">' +
              (top.length ? '<span>⏱ ' + esc(top.length) + '</span>' : '') +
              '<span>📅 ' + esc(fmt(top.date)) + '</span>' +
              '<span>▶ Watch on YouTube</span>' +
            '</div>' +
          '</div>' +
        '</a>' +
        '<div class="h-list">' +
        rest.map(function (v, i) {
          var w = Math.max(6, Math.round(total(v) / max * 100));
          return '<a class="h-row rv" style="--d:' + (0.06 * i).toFixed(2) + 's" href="' + watch(v) + '" target="_blank" rel="noopener">' +
            '<span class="n">' + (i + 2) + '</span>' +
            '<span class="th"><img src="' + thumb(v, 'mqdefault') + '" alt="" loading="lazy" decoding="async" width="320" height="180">' +
              (lenTag(v) ? '<em' + (v.short ? ' class="sh"' : '') + '>' + esc(lenTag(v)) + '</em>' : '') + '</span>' +
            '<span><h4 data-np>' + esc(clean(v.title)) + '</h4>' +
              '<div class="h-bar"><i style="--w:' + w + '%"></i></div>' +
              '<div class="v">' + esc(k(total(v))) + ' views · YouTube + Facebook</div></span>' +
          '</a>';
        }).join('') +
        '</div>';
      var asof = document.getElementById('hits-asof');
      if (asof && st.asOf) asof.textContent = 'Combined views from YouTube and Facebook as of ' + fmt(st.asOf) + '.';
      np(grid); reveal(grid);
    }

    /* ---- #7–12 ---- */
    var more = document.getElementById('more-grid');
    if (more) {
      more.innerHTML = ranked.slice(6, 12).map(function (v, i) { return card(v, i + 7, i); }).join('');
      np(more); reveal(more);
    }

    /* ---- topics ---- */
    var tg = document.getElementById('topics-grid');
    if (tg) {
      var by = {};
      (d.videos || []).forEach(function (v) {
        if (!TOPIC[v.category]) return;
        var b = by[v.category] || (by[v.category] = { n: 0, best: null });
        b.n++;
        if (!b.best || total(v) > total(b.best)) b.best = v;
      });
      var keys = Object.keys(by).sort(function (a, b) { return by[b].n - by[a].n; }).slice(0, 6);
      tg.innerHTML = keys.map(function (key, i) {
        var t = TOPIC[key], b = by[key];
        return '<a class="h-topic rv" style="--c:' + t.c + ';--d:' + (0.05 * (i % 3)).toFixed(2) + 's" href="' + watch(b.best) + '" target="_blank" rel="noopener">' +
          '<span class="em">' + t.em + '</span>' +
          '<span class="cnt">' + b.n + ' videos</span>' +
          '<h4>' + esc(t.name) + '</h4>' +
          '<p data-np>' + esc(clean(b.best.title)) + '</p>' +
        '</a>';
      }).join('');
      np(tg); reveal(tg);
    }

    /* ---- Videos page: every top video, searchable ---- */
    var all = document.getElementById('top-grid');
    if (all) {
      all.innerHTML = ranked.map(function (v, i) {
          return (i === fbCount && i > 0 ? '<div class="t-split"><span>Also big on YouTube</span><small>No Facebook reel yet · ranked by YouTube views</small></div>' : '') + card(v, i + 1, i);
        }).join('') +
        '<p class="t-empty" id="t-empty" style="display:none">Nothing matches that. Try a shorter search.</p>';
      np(all); reveal(all);
      var cnt = document.getElementById('st-top'); if (cnt) cnt.textContent = ranked.length;
      var sum = document.getElementById('st-sum'); if (sum) sum.textContent = k(ranked.reduce(function (s, v) { return s + total(v); }, 0));

      var chips = document.getElementById('t-chips'), q = document.getElementById('t-search'), cur = 'all';
      var present = {};
      ranked.forEach(function (v) { if (TOPIC[v.category]) present[v.category] = 1; });
      if (chips) {
        chips.innerHTML = '<button class="on" data-c="all">All</button>' + Object.keys(TOPIC).filter(function (c) { return present[c]; })
          .map(function (c) { return '<button data-c="' + c + '">' + TOPIC[c].em + ' ' + esc(TOPIC[c].name) + '</button>'; }).join('');
        chips.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          cur = b.getAttribute('data-c');
          chips.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
          filter();
        });
      }
      if (q) q.addEventListener('input', filter);
      function filter() {
        var term = (q && q.value || '').trim().toLowerCase(), shown = 0;
        all.querySelectorAll('.t-card').forEach(function (c) {
          var ok = (cur === 'all' || c.getAttribute('data-cat') === cur) && (!term || c.getAttribute('data-title').indexOf(term) >= 0);
          c.style.display = ok ? '' : 'none';
          var sp = all.querySelector('.t-split'); if (sp) sp.style.display = (cur === 'all' && !term) ? '' : 'none';
          if (ok) { shown++; c.classList.add('in'); }
        });
        var em = document.getElementById('t-empty'); if (em) em.style.display = shown ? 'none' : '';
      }
    }
  }
})();
