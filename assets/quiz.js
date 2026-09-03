/* ============================================================================
   dhruvrathee.com — quiz engine
   ----------------------------------------------------------------------------
   Reads data/quiz.json:
     { config:{perRound}, categories:[{id,name,emoji,tag}],
       videos:{ "683":{title,videoId} },
       questions:[{id,video,category,difficulty,q,options[4],answer,explain}] }

   Rounds are built client side: filter by category (or all), prefer questions
   the visitor has not seen recently, spread the round across as many
   different videos as possible, ask perRound of them.
   Personal bests live in localStorage only — nothing is sent anywhere.
   ========================================================================== */
var DRQ = (function () {
  'use strict';

  var DATA = null;
  var state = null;          // { cat, qs, idx, score, answered }
  var els = {};
  var LS = 'drquiz.';

  /* ---------- tiny helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function store(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) {} }
  function load(k, fb) { try { var v = localStorage.getItem(LS + k); return v == null ? fb : JSON.parse(v); } catch (e) { return fb; } }
  function watchUrl(id) { return 'https://www.youtube.com/watch?v=' + id; }

  /* ---------- daily streak ----------
     A day counts once you FINISH any round. Stored locally as
     { count, best, last } where last is a local-time YYYY-MM-DD string. */
  function dayKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function yesterdayKey() {
    var d = new Date(); d.setDate(d.getDate() - 1);
    return dayKey(d);
  }
  function getStreak() {
    var s = load('streak', null);
    if (!s || typeof s.count !== 'number') s = { count: 0, best: 0, last: null };
    return s;
  }
  // the streak as it should be DISPLAYED right now: if the visitor neither
  // played today nor yesterday, the chain is broken and shows as 0
  function liveStreak() {
    var s = getStreak();
    if (s.last === dayKey() || s.last === yesterdayKey()) return s;
    return { count: 0, best: s.best, last: s.last };
  }
  function playedToday() { return getStreak().last === dayKey(); }
  // called when a round finishes; returns {count, best, extended}
  function bumpStreak() {
    var s = getStreak();
    var today = dayKey();
    if (s.last === today) return { count: s.count, best: s.best, extended: false };
    s.count = (s.last === yesterdayKey()) ? s.count + 1 : 1;
    s.last = today;
    if (s.count > s.best) s.best = s.count;
    store('streak', s);
    if (window.DRlog) window.DRlog('quiz_streak', { streak_days: s.count });
    return { count: s.count, best: s.best, extended: true };
  }

  /* ---------- daily quiz (Wordle style) ----------
     One fixed set of DAILY_PER questions per UTC day, the same for everyone
     worldwide: a deterministic PRNG is seeded from the UTC date and used both
     to pick the questions and to order the answer options. Playable once per
     day per device; the result (score + per-question marks) is kept so the
     result screen can be revisited until midnight UTC. */
  var DAILY_PER = 5;
  var DAILY_EPOCH = Date.UTC(2026, 0, 1); // daily #1 = 1 Jan 2026 UTC

  function utcDayKey(d) {
    d = d || new Date();
    var m = d.getUTCMonth() + 1, day = d.getUTCDate();
    return d.getUTCFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function dailyDateLabel() {
    var d = new Date();
    return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
  }
  function dailyNumber() {
    var now = new Date();
    var today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return Math.floor((today - DAILY_EPOCH) / 86400000) + 1;
  }
  // xmur3 string hash -> mulberry32 PRNG; tiny, fast, deterministic everywhere
  function seedFrom(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seededShuffle(arr, rnd) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  // The same five questions for every visitor on a given UTC day. Questions
  // are sorted by id first so the pick is independent of quiz.json ordering,
  // and at most one question per source video keeps the set varied.
  function buildDaily() {
    var rnd = mulberry32(seedFrom('drq-daily-' + utcDayKey()));
    var pool = quizPool().slice().sort(function (a, b) {
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    var order = seededShuffle(pool, rnd);
    var pick = [], usedVid = {};
    for (var i = 0; i < order.length && pick.length < DAILY_PER; i++) {
      var k = String(order[i].video);
      if (usedVid[k]) continue;
      usedVid[k] = true;
      pick.push(order[i]);
    }
    // tiny pools: fill up ignoring the one-per-video rule
    for (var j = 0; j < order.length && pick.length < DAILY_PER; j++) {
      if (pick.indexOf(order[j]) === -1) pick.push(order[j]);
    }
    return pick;
  }
  // deterministic option order per question per day (same on every device)
  function dailyOptionOrder(qid) {
    var rnd = mulberry32(seedFrom('drq-daily-opt-' + utcDayKey() + '-' + qid));
    return seededShuffle([0, 1, 2, 3], rnd);
  }
  function dailyResult() {
    var r = load('daily', null);
    return (r && r.day === utcDayKey()) ? r : null;
  }
  function msToNextUtcMidnight() {
    var now = new Date();
    var next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    return next - now.getTime();
  }
  function fmtCountdown(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return p(h) + ':' + p(m) + ':' + p(sec);
  }

  function catById(id) {
    for (var i = 0; i < DATA.categories.length; i++) if (DATA.categories[i].id === id) return DATA.categories[i];
    return { id: id, name: 'Mix of everything', emoji: '🎲', tag: '' };
  }

  /* ---------- views ---------- */
  function show(view) {
    ['home', 'round', 'result'].forEach(function (v) {
      var el = $('#qz-' + v);
      if (el) el.classList.toggle('on', v === view);
    });
    // during a round the question deserves the whole screen; keep clear of
    // the fixed header by compensating the section's top padding
    var hero = $('.phero');
    if (hero) hero.style.display = view === 'home' ? '' : 'none';
    var sec = $('#quiz-sec');
    if (sec) sec.style.paddingTop = view === 'home' ? '10px' : '140px';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- home ---------- */
  function renderHome() {
    var grid = $('#qz-cats');
    if (!grid) return;
    var counts = {};
    DATA.questions.forEach(function (q) { counts[q.category] = (counts[q.category] || 0) + 1; });

    var html = DATA.categories.map(function (c) {
      var best = load('best.' + c.id, null);
      return '<button class="qz-tile rv" type="button" data-cat="' + esc(c.id) + '"' +
        (c.color ? ' style="--cc:' + esc(c.color) + '"' : '') + '>' +
        '<span class="qe">' + esc(c.emoji || '🎯') + '</span>' +
        '<h3>' + esc(c.name) + '</h3>' +
        '<p>' + esc(c.tag || '') + '</p>' +
        '<span class="qmeta"><span>' + (counts[c.id] || 0) + ' questions</span>' +
        (best != null ? '<span class="qbest">Best ' + best + '/' + DATA.config.perRound + '</span>' : '') +
        '</span></button>';
    }).join('');

    var bestMix = load('best.mix', null);
    html += '<button class="qz-tile qz-mix rv" type="button" data-cat="mix">' +
      '<span class="qe">🎲</span><h3>Mix of everything</h3>' +
      '<p>Ten random questions from every topic. The full test.</p>' +
      '<span class="qmeta"><span>' + quizPool().length + ' questions</span>' +
      (bestMix != null ? '<span class="qbest">Best ' + bestMix + '/' + DATA.config.perRound + '</span>' : '') +
      '</span></button>';

    grid.innerHTML = html;
    grid.querySelectorAll('.qz-tile').forEach(function (t) {
      t.addEventListener('click', function () { start(t.getAttribute('data-cat')); });
    });
    if (window.DRwatch) window.DRwatch(grid);
    else grid.querySelectorAll('.rv').forEach(function (x) { x.classList.add('in'); });

    renderNote();
    renderQuick();
    renderDaily();
    renderAnalytics();
  }

  /* ---------- hero button: today's quiz, or the mix once it's done ---------- */
  function renderQuick() {
    var qs = $('#qz-quickstart');
    if (!qs) return;
    var done = !!dailyResult();
    qs.innerHTML = '<span>' + (done ? '\ud83c\udfb2 Play more' : '\u26a1 Play today\u2019s quiz') + '</span>';
    qs.onclick = function () { if (dailyResult()) start('mix'); else startDaily(); };
    var cap = $('#qz-quick-cap');
    if (cap) {
      if (done) { cap.style.display = 'none'; }
      else {
        cap.innerHTML = '(' + dailyDateLabel() + ' \u00b7 ends in <b id="qz-cap-count">' + fmtCountdown(msToNextUtcMidnight()) + '</b>)';
        cap.style.display = '';
      }
    }
  }

  /* ---------- daily bar on the home view (streak folded in) ---------- */
  var dailyTimer = null;
  function renderDaily() {
    var box = $('#qz-daily');
    if (!box) return;
    if (dailyTimer) { clearInterval(dailyTimer); dailyTimer = null; }
    var n = dailyNumber();
    var dt = dailyDateLabel();
    var r = dailyResult();
    var s = liveStreak();
    var flame = s.count > 0 ? '<span class="qd-flame" title="Daily streak">\ud83d\udd25 ' + s.count + '</span>' : '';
    if (r) {
      var marks = (r.marks || []).map(function (ok) {
        return '<i class="' + (ok ? 'ok' : 'no') + '"></i>';
      }).join('');
      box.innerHTML =
        '<span class="qd-tag">Daily Quiz \u00b7 ' + dt + '</span>' +
        '<span class="qd-marks" aria-label="Your answers today">' + marks + '</span>' +
        '<b class="qd-score">' + r.score + '/' + r.total + '</b>' +
        flame +
        '<span class="qd-right"><span class="qd-next">next in <b class="qd-count" id="qd-count">' + fmtCountdown(msToNextUtcMidnight()) + '</b></span>' +
        '<button class="qd-link" type="button" id="qd-share">Share</button></span>';
      box.className = 'qz-daily played';
      box.style.cursor = '';
      box.onclick = null;
      $('#qd-share').addEventListener('click', function () { shareDaily(r); });
      box.querySelector('.qd-marks').style.cursor = 'pointer';
      box.querySelector('.qd-marks').addEventListener('click', function () { showDailyResult(r); });
      box.style.display = '';
    } else {
      // not played yet: no bar at all — the hero button + caption carry it
      box.style.display = 'none';
      box.onclick = null;
    }
    dailyTimer = setInterval(function () {
      var ms = msToNextUtcMidnight();
      var el = $('#qd-count');
      if (el) el.textContent = fmtCountdown(ms);
      var cap = $('#qz-cap-count');
      if (cap) cap.textContent = fmtCountdown(ms);
      if (!el && !cap) { clearInterval(dailyTimer); dailyTimer = null; return; }
      if (ms < 1000) { renderQuick(); renderDaily(); }
    }, 1000);
  }

  /* ---------- floating welcome-back note ---------- */
  function bestAnywhere() {
    var best = null;
    DATA.categories.concat([{ id: 'mix', name: 'the full mix' }]).forEach(function (c) {
      var b = load('best.' + c.id, null);
      if (b != null && (!best || b > best.score)) best = { score: b, name: c.name };
    });
    return best;
  }

  function renderNote() {
    var note = $('#qz-note');
    if (!note) return;
    var played = load('rounds', 0);
    var hidden = false;
    try { hidden = sessionStorage.getItem('drquiz.noteHidden') === '1'; } catch (e) {}
    if (!played || hidden) { note.style.display = 'none'; return; }
    var best = bestAnywhere();
    var txt = 'Round ' + (played + 1) + ' awaits.';
    if (best) {
      txt = played + (played === 1 ? ' round' : ' rounds') + ' played. Best: <span>' + best.score + '/' + DATA.config.perRound + '</span> in ' + esc(best.name) + '. Beat it today?';
    }
    $('#qz-note-text').innerHTML = txt;
    note.style.display = '';
    var x = note.querySelector('.qz-note-x');
    x.onclick = function () {
      note.style.display = 'none';
      try { sessionStorage.setItem('drquiz.noteHidden', '1'); } catch (e) {}
    };
  }

  /* ---------- the scoreboard (global analytics) ---------- */
  function fmtN(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 10000) return Math.round(n / 1000) + 'k';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  }

  function renderAnalytics() {
    var box = $('#qz-analytics');
    if (!box || typeof DRQS === 'undefined' || !DRQS.hasStats()) return;
    var s = DRQS.getStats();
    var avg = DRQS.average();
    box.style.display = '';
    $('#qz-ana-badge').style.display = DRQS.isDemo() ? '' : 'none';
    if (DRQS.isDemo()) $('#qz-ana-sub').textContent = 'A preview with sample numbers. Once the scoreboard goes live, real totals from every player appear here.';

    var beat7 = 0;
    s.scores.forEach(function (n, i) { if (i >= 8) beat7 += n; });
    var pct8 = s.rounds ? Math.round(beat7 / s.rounds * 100) : 0;

    $('#qz-ana-tiles').innerHTML =
      '<div class="qz-stat"><b>' + fmtN(s.rounds) + '</b><span>quizzes taken</span></div>' +
      '<div class="qz-stat"><b>' + fmtN(s.questions) + '</b><span>questions answered</span></div>' +
      '<div class="qz-stat"><b>' + (avg != null ? avg.toFixed(1) : '–') + '/10</b><span>average score</span></div>' +
      '<div class="qz-stat"><b>' + fmtN(s.perfect) + '</b><span>perfect 10s</span></div>';

    renderChart(s, avg);

    var catMeta = {};
    DATA.categories.forEach(function (c) { catMeta[c.id] = c; });
    var rows = DRQS.catTable(catMeta);
    var fun = '';
    if (rows.length >= 2) {
      rows.sort(function (a, b) { return a.avg - b.avg; });
      var hard = rows[0], easy = rows[rows.length - 1];
      rows.sort(function (a, b) { return b.rounds - a.rounds; });
      var popular = rows[0];
      fun +=
        '<div class="qz-stat"><b><span class="fem">🔥</span>Toughest topic: ' + esc(hard.name) + '</b><span>average ' + hard.avg.toFixed(1) + '/10 — dare you?</span></div>' +
        '<div class="qz-stat"><b><span class="fem">🌤️</span>Friendliest topic: ' + esc(easy.name) + '</b><span>average ' + easy.avg.toFixed(1) + '/10</span></div>' +
        '<div class="qz-stat"><b><span class="fem">🎯</span>Most played: ' + esc(popular.name) + '</b><span>' + fmtN(popular.rounds) + ' rounds and counting</span></div>';
    }
    fun += '<div class="qz-stat"><b><span class="fem">🏔️</span>Only ' + pct8 + '% score 8 or more</b><span>the summit is lonely up there</span></div>';
    $('#qz-fun').innerHTML = fun;
  }

  function renderChart(s, avg) {
    var chart = $('#qz-chart'), axis = $('#qz-xaxis'), tip = $('#qz-tip'), table = $('#qz-chart-table');
    var max = Math.max.apply(null, s.scores.concat([1]));
    var last = load('lastScore', null);
    var total = s.scores.reduce(function (a, b) { return a + b; }, 0);

    var h = '<div class="grid" style="top:25%"></div><div class="grid" style="top:50%"></div><div class="grid" style="top:75%"></div><div class="grid" style="bottom:0"></div>';
    s.scores.forEach(function (n, i) {
      var pct = Math.max(n / max * 100, 1.5);
      h += '<div class="qz-bar-col' + (last === i ? ' you' : '') + '" data-s="' + i + '" data-n="' + n + '">' +
        '<i style="height:' + pct.toFixed(1) + '%"></i>' +
        (last === i ? '<span class="you-tag">YOU</span>' : '') +
        '</div>';
    });
    if (avg != null) {
      var left = ((avg + 0.5) / 11 * 100).toFixed(2);
      h += '<div class="qz-avg-line" style="left:' + left + '%"><em>avg ' + avg.toFixed(1) + '</em></div>';
    }
    chart.innerHTML = h;
    axis.innerHTML = s.scores.map(function (_, i) { return '<span>' + i + '</span>'; }).join('');
    table.innerHTML = '<caption>Score distribution</caption><tr><th>Score</th><th>Rounds</th></tr>' +
      s.scores.map(function (n, i) { return '<tr><td>' + i + '/10</td><td>' + n + '</td></tr>'; }).join('');

    chart.querySelectorAll('.qz-bar-col').forEach(function (col) {
      col.addEventListener('mouseenter', function () {
        var n = parseInt(col.getAttribute('data-n'), 10);
        var sc = col.getAttribute('data-s');
        var share = total ? Math.round(n / total * 100) : 0;
        tip.innerHTML = '<b>' + sc + '/10</b> · ' + fmtN(n) + ' rounds · ' + share + '%';
        var card = chart.closest('.qz-chart-card').getBoundingClientRect();
        var r = col.getBoundingClientRect();
        tip.style.display = 'block';
        tip.style.left = Math.max(6, r.left - card.left + r.width / 2 - tip.offsetWidth / 2) + 'px';
        tip.style.top = (r.top - card.top - tip.offsetHeight - 8) + 'px';
      });
      col.addEventListener('mouseleave', function () { tip.style.display = 'none'; });
    });
  }

  /* ---------- round building ---------- */
  // Only questions belonging to a listed quiz category are ever served;
  // anything tagged outside those (e.g. current affairs) stays dormant.
  function quizPool() {
    var ids = {};
    DATA.categories.forEach(function (c) { ids[c.id] = true; });
    return DATA.questions.filter(function (q) { return ids[q.category]; });
  }

  function buildRound(cat) {
    var pool = quizPool().filter(function (q) { return cat === 'mix' || q.category === cat; });
    var seen = load('seen.' + cat, []);
    var per = DATA.config.perRound || 10;

    // Group the pool by source video, unseen questions first inside each
    // group, then deal one question per video in rotation. A round therefore
    // spreads over as many different videos as possible: 10 different videos
    // when the topic has 10 or more, and an even split when it has fewer.
    var buckets = {}, vids = [];
    pool.forEach(function (q) {
      var k = String(q.video);
      if (!buckets[k]) { buckets[k] = []; vids.push(k); }
      buckets[k].push(q);
    });
    vids = shuffle(vids);
    vids.forEach(function (k) {
      var fresh = shuffle(buckets[k].filter(function (q) { return seen.indexOf(q.id) === -1; }));
      var old = shuffle(buckets[k].filter(function (q) { return seen.indexOf(q.id) !== -1; }));
      buckets[k] = fresh.concat(old);
    });
    // videos that still hold unseen questions go first in the rotation
    vids.sort(function (a, b) {
      var fa = seen.indexOf(buckets[a][0].id) === -1 ? 0 : 1;
      var fb = seen.indexOf(buckets[b][0].id) === -1 ? 0 : 1;
      return fa - fb;
    });

    var pick = [], took = true;
    while (pick.length < per && took) {
      took = false;
      for (var i = 0; i < vids.length && pick.length < per; i++) {
        var b = buckets[vids[i]];
        if (b.length) { pick.push(b.shift()); took = true; }
      }
    }

    // remember what was asked so the next round feels new
    var ids = pick.map(function (q) { return q.id; });
    store('seen.' + cat, ids.concat(seen).slice(0, Math.max(pool.length - 10, 10)));
    return shuffle(pick);
  }

  function start(cat) {
    state = { cat: cat, qs: buildRound(cat), idx: 0, score: 0, missed: [] };
    if (window.DRlog) window.DRlog('quiz_start', { quiz_category: cat });
    var c = catById(cat);
    $('#qz-cat-chip').innerHTML = esc(c.emoji || '🎲') + ' ' + esc(cat === 'mix' ? 'Mix of everything' : c.name);
    show('round');
    renderQuestion();
  }

  function startDaily() {
    if (dailyResult()) { renderDaily(); return; } // already played today
    state = { cat: 'daily', daily: true, qs: buildDaily(), idx: 0, score: 0, missed: [], marks: [] };
    if (window.DRlog) window.DRlog('quiz_start', { quiz_category: 'daily', daily_number: dailyNumber() });
    $('#qz-cat-chip').innerHTML = '\u2600\ufe0e Daily Quiz \u00b7 ' + dailyDateLabel();
    show('round');
    renderQuestion();
  }

  function diffDots(d) {
    var h = '<span class="qz-diff" aria-label="difficulty ' + d + ' of 3">';
    for (var i = 1; i <= 3; i++) h += '<i class="' + (i <= d ? 'on' : '') + '"></i>';
    return h + '</span>';
  }

  function renderQuestion() {
    var q = state.qs[state.idx];
    var total = state.qs.length;
    $('#qz-count').textContent = 'Question ' + (state.idx + 1) + ' of ' + total;
    $('#qz-bar i').style.width = ((state.idx) / total * 100) + '%';

    var v = DATA.videos[String(q.video)] || {};
    var order = state.daily ? dailyOptionOrder(q.id) : shuffle([0, 1, 2, 3]);
    var letters = ['A', 'B', 'C', 'D'];

    $('#qz-q').innerHTML = esc(q.q) + diffDots(q.difficulty || 2);
    $('#qz-opts').innerHTML = order.map(function (orig, i) {
      return '<button class="qz-opt" type="button" data-orig="' + orig + '">' +
        '<span class="ql">' + letters[i] + '</span><span>' + esc(q.options[orig]) + '</span></button>';
    }).join('');

    var ex = $('#qz-explain');
    ex.className = 'qz-explain';
    ex.innerHTML = '';
    $('#qz-next').style.display = 'none';

    $('#qz-opts').querySelectorAll('.qz-opt').forEach(function (btn) {
      btn.addEventListener('click', function () { answer(btn, q, v); });
    });
  }

  function answer(btn, q, v) {
    var opts = $('#qz-opts').querySelectorAll('.qz-opt');
    var pickedOrig = parseInt(btn.getAttribute('data-orig'), 10);
    var right = pickedOrig === q.answer;
    if (right) state.score++;
    else state.missed.push(q);
    if (state.daily) state.marks.push(right);

    opts.forEach(function (o) {
      o.disabled = true;
      var orig = parseInt(o.getAttribute('data-orig'), 10);
      if (orig === q.answer) o.classList.add('is-correct');
      else if (o === btn) o.classList.add('is-wrong');
    });

    var ex = $('#qz-explain');
    ex.innerHTML =
      '<p class="qz-verdict ' + (right ? 'ok' : 'no') + '">' +
        (right ? pickCheer() : 'Not quite.') + '</p>' +
      '<p>' + esc(q.explain) + '</p>' +
      '<div class="qz-src"><span>From video' + (q.video ? ' #' + esc(q.video) : '') + (v.title ? ': ' + esc(v.title) : '') + '</span>' +
      (v.videoId ? '<a class="pill" href="' + watchUrl(v.videoId) + '" target="_blank" rel="noopener">Watch</a>' : '') +
      '</div>';
    ex.classList.add('show');

    var last = state.idx + 1 >= state.qs.length;
    var next = $('#qz-next');
    next.style.display = 'flex';
    next.innerHTML = '<button class="btn btn-primary" type="button"><span>' + (last ? 'See my score →' : 'Next question →') + '</span></button>';
    var nb = next.querySelector('button');
    nb.addEventListener('click', function () {
      if (last) finish();
      else { state.idx++; renderQuestion(); }
    });
    nb.focus({ preventScroll: true });
    $('#qz-bar i').style.width = ((state.idx + 1) / state.qs.length * 100) + '%';
  }

  var CHEERS = ['Correct!', 'Nailed it!', 'Exactly right!', 'Sharp memory!', 'You know your stuff!'];
  function pickCheer() { return CHEERS[Math.floor(Math.random() * CHEERS.length)]; }

  /* ---------- result ---------- */
  /* Five different [title, subtitle] verdicts for every score 0-10; one is
     picked at random each round so results stay fresh. Scores from rounds
     that are not out of 10 are scaled to the nearest 0-10 bucket. */
  var VERDICTS = {
    0: [
      ['Duck out for a golden duck', 'Out for zero — but even Sachin got ducks. The videos below are your net practice.'],
      ['Rasode mein kaun tha? Not you', 'Zero right — you clearly were not paying attention. Binge the videos and return as the detective.'],
      ['Syllabus se bahar?', 'Nothing was out of syllabus — it is all in the videos below. Padhai (dekhai) shuru karo!'],
      ['Kabhi Khushi Kabhie Zero', 'Not one correct — but every video below will now feel brand-new and spoiler-free. Silver lining!'],
      ['Abhi picture baaki hai', 'Zero out of ten, mere dost, but the picture is far from over. Watch, learn, come back for the sequel.']
    ],
    1: [
      ['Ek right answer, sau umeedein', 'One correct is your foundation stone. The other nine videos are waiting for the grand construction.'],
      ['Single digit, single hope', 'You opened your account! Even the best innings start with one run. Keep batting — links below.'],
      ['Ek chutki correct answer ki keemat', 'Tum kya jaano? You do know — exactly one thing. The playlist below has the other nine.'],
      ['Trailer dekha, film nahi', 'One right means you caught the trailer. Full movie is in the watch links below.'],
      ['Haar ke jeetne wale ko...', '...baazigar kehte hain. One today, ten after a binge. The comeback starts now.']
    ],
    2: [
      ['Do right answers, do rewatches?', 'Two landed! More like twenty rewatches, but who is counting. The links below are your shortcut.'],
      ['Thoda hai, thode ki zaroorat hai', 'Two correct — a start with charm. The remaining eight facts are one binge away.'],
      ['Two states: right and wrong', 'Mostly the second state. But the videos below will migrate you to the first one.'],
      ['Der aaye, kuch toh laaye', 'Two right answers in the bag. Better late than never — the rest are hiding in the videos.'],
      ['Picture abhi shuru hui hai', 'Two out of ten is just the opening scene. The interval twist? Your score after a rewatch.']
    ],
    3: [
      ['Teen correct, kahaani mein twist', 'You caught 30% of the plot. The remaining twists are honestly the best part — rewatch time.'],
      ['Trikon ka teesra kona', 'Three right! A stable triangle needs all corners though. The watch links complete the shape.'],
      ['Chalta hai... par udna hai', 'Three correct is chalta-hai level. You are meant to fly — the videos below are the runway.'],
      ['Not out at three', 'Three runs on the board and still batting. Take a fresh guard, rewatch, and go for the century.'],
      ['Kuch kuch aata hai', 'Some things you know, Rahul. The rest? Every missed question links to its video below.']
    ],
    4: [
      ['Chaar right, chaand baaki', 'Four correct — decent shuruaat! The moon shot needs a rewatch or two. Links below.'],
      ['Almost pass, thoda aur class', 'Four out of ten — just below passing marks. One evening of “self study” (binge) fixes it.'],
      ['Chaar kadam, aage aur bhi hain', 'Four steps walked with confidence. The next six are waiting in the videos below.'],
      ['Solid supporting role', 'Four right! Great character actor energy. Lead role material is one binge away.'],
      ['Yeh chaar to theek the', 'Four answers landed safely. The other six took an auto somewhere else — go find them below.']
    ],
    5: [
      ['Aadha idhar, aadha udhar', 'Perfectly split — five right, five rewatch. The watch links below will tip the scales.'],
      ['Fifty-fifty, bilkul Bunty', 'A true 50/50 score. But your brain is no coin — rewatch and stack the odds.'],
      ['Half century!', 'Fifty up! Raise the bat. Now convert it into a century — the bowling (questions) does not get easier.'],
      ['Aadha researcher ban gaye', 'You know half the story — and the second half has the best plot twists. Interval khatam, watch on.'],
      ['Pass ho gaye, distinction baaki', 'Five out of ten is passing marks. But tum toh topper material ho — links below.']
    ],
    6: [
      ['First division aa gayi', 'Six right — above 60%, first division! Merit list (9+) is a couple of rewatches away.'],
      ['Nazar acchi hai boss', 'Six hits — you clearly watch properly. The last four answers are hiding in the videos below.'],
      ['Chhakka maar diya', 'Six out of ten — a solid sixer! Now settle in for the big innings.'],
      ['Regular viewer, certified', 'Six correct says you never miss an upload. Now go for the researcher badge.'],
      ['Good — khatarnaak-ly close to great', 'Six right answers. The gap to nine is chhota sa — smaller than you think.']
    ],
    7: [
      ['Impressively researched', 'Seven out of ten — you watched closely. A rewatch of one or two videos and you hit perfect.'],
      ['Saat right, kamaal ki baat', 'Seven correct! You clearly know your Pratik Chaudhary videos. The last few facts are one click away.'],
      ['Research team ka waiting list', 'Seven right answers. The interview call comes at nine — prepare with the links below.'],
      ['Nazar bhi teekhi, yaaddasht bhi', 'Seven hits — the details stuck. Only the trickiest ones got away.'],
      ['Podium finish', 'Seven out of ten is genuinely good. Gold medal is two answers away.']
    ],
    8: [
      ['Aath right, expert territory', 'Eight correct! You catch details most viewers miss. Two more and it is perfection.'],
      ['Sharma ji ka beta/beti', 'Eight out of ten — the neighbours will hear about this score. Two facts short of legendary.'],
      ['So close to flawless', 'Eight correct. You can almost hear the perfect score calling your name.'],
      ['Research assistant level', 'Eight right answers — you could draft the sources PDF yourself at this point.'],
      ['Fact-checker wali feeling', 'Eight hits! Only the sneakiest googlies slipped past you.']
    ],
    9: [
      ['Fact-check level: Pratik', 'Nine out of ten — you could sit in the research team. One tiny detail got away.'],
      ['Nau nahi, das chahiye tha na?', 'Nine right! That single miss will sting just enough to make you press play again.'],
      ['99 wali bechaini', 'Nine out of ten — the classic “ek number se rah gaya” feeling. The perfect run is next.'],
      ['Topper energy', 'Nine correct answers. At this point the quiz is checking its own facts against you.'],
      ['Too Good!', 'Maybe you should consider <a href="work-with-me.html">applying for a job</a> with Pratik Chaudhary ;)']
    ],
    10: [
      ['Dus ka dum!', 'Ten out of ten — flawless. The research team should be worried about their jobs.'],
      ['Top Rank 1', 'A perfect score! Frame it, WhatsApp it to the family group, then try another topic.'],
      ['Howzat! Perfect ten', 'The quiz has been clean bowled. Nothing left to teach you — pick a new topic and prove it again.'],
      ['Chandrayaan level precision', 'Every single answer right, soft landing on all ten. Are you sure YOU did not write these videos?'],
      ['Too Good!', 'Maybe you should consider <a href="work-with-me.html">applying for a job</a> with Pratik Chaudhary ;)']
    ]
  };

  /* verdicts written for the 5-question daily, so 3/5 never reads "six out of ten" */
  var VERDICTS5 = {
    0: [
      ['Duck out for a golden duck', 'Zero out of five — even Sachin got ducks. Tomorrow is a fresh innings.'],
      ['Rasode mein kaun tha? Not you', 'None right today — clearly someone was not paying attention. Same time tomorrow?'],
      ['Abhi picture baaki hai', 'Zero today, mere dost. The next daily drops at midnight — the comeback starts there.']
    ],
    1: [
      ['Ek right answer, sau umeedein', 'One out of five is your foundation stone. Tomorrow, build on it.'],
      ['Single digit, single hope', 'You opened your account! Every big innings starts with one run.'],
      ['Trailer dekha, film nahi', 'One right means you caught the trailer. Catch the full movie before tomorrow\u2019s daily.']
    ],
    2: [
      ['Do right, thoda aur baaki', 'Two out of five — a start with charm. The rewatch links below will fix the rest.'],
      ['Der aaye, kuch toh laaye', 'Two in the bag. Better late than never — come back sharper tomorrow.'],
      ['Picture abhi shuru hui hai', 'Two of five is the opening scene. Tomorrow\u2019s daily is the interval twist.']
    ],
    3: [
      ['Teen correct, not out', 'Three out of five — past the halfway mark and still batting. Solid.'],
      ['Chalta hai... par udna hai', 'Three of five is respectable. You are meant to fly though — see you tomorrow.'],
      ['Kuch kuch aata hai', 'Three right, Rahul. The two that got away are hiding in the videos below.']
    ],
    4: [
      ['Chaar right, ek ka dard', 'Four out of five — that single miss will sting just enough to bring you back tomorrow.'],
      ['99 wali bechaini', 'So close to a perfect daily. The classic \u201cek number se rah gaya\u201d feeling.'],
      ['Almost flawless', 'Four of five! You can almost hear the perfect score calling your name.']
    ],
    5: [
      ['Paanch ka punch!', 'A perfect daily — five out of five. The research team should be worried.'],
      ['Top Rank 1', 'Perfect score! WhatsApp it to the family group, then defend the title tomorrow.'],
      ['Chandrayaan level precision', 'All five, soft landing. Are you sure YOU did not write these videos?']
    ]
  };

  function verdict(score, total) {
    if (total === 5) {
      var o5 = VERDICTS5[Math.max(0, Math.min(5, score))];
      return o5[Math.floor(Math.random() * o5.length)];
    }
    var bucket = Math.max(0, Math.min(10, Math.round((score / total) * 10)));
    var opts = VERDICTS[bucket];
    return opts[Math.floor(Math.random() * opts.length)];
  }

  function finish() {
    if (state.daily) { finishDaily(); return; }
    var total = state.qs.length;
    if (window.DRlog) window.DRlog('quiz_complete', {
      quiz_category: state.cat,
      score: state.score,
      total: total
    });
    var best = load('best.' + state.cat, 0);
    if (state.score > best) store('best.' + state.cat, state.score);
    store('rounds', load('rounds', 0) + 1);
    store('lastScore', state.score);
    var streak = bumpStreak();

    // percentile against everyone who played before this round, then record it
    var pct = null;
    if (typeof DRQS !== 'undefined') {
      pct = DRQS.percentile(state.score);
      DRQS.submitRound(state.cat, state.score, total);
    }
    var worldAvg = (typeof DRQS !== 'undefined') ? DRQS.average() : null;

    var vd = verdict(state.score, total);
    // frozen share payload: same verdict as on screen, phrase composed once
    var shareData = {
      score: state.score,
      total: total,
      catName: state.cat === 'mix' ? 'Mix of everything' : catById(state.cat).name,
      catEmoji: state.cat === 'mix' ? '\ud83c\udfb2' : (catById(state.cat).emoji || '\ud83c\udfaf'),
      streak: streak.count,
      verdict: vd[0]
    };
    if (typeof DRQSHARE !== 'undefined') shareData.text = DRQSHARE.makeText(shareData);
    $('#qz-result-inner').innerHTML =
      '<div class="qz-score" style="--p:0"><div><b>' + state.score + '</b><span>/' + total + '</span></div></div>' +
      '<h2 class="qz-title">' + esc(vd[0]) + '</h2>' +
      '<p class="qz-sub">' + vd[1] + '</p>' +  // verdict subtitles are trusted static strings (may contain links)
      (pct != null ? '<div class="qz-pct">🏅 You scored higher than <b>' + pct + '%</b> of all rounds played' + (DRQS.isDemo() ? ' <span style="opacity:.55">(sample data)</span>' : '') + '</div>' : '') +
      '<div class="cstats qz-stats" data-noedit>' +
        '<div class="cstat"><b>' + state.score + '/' + total + '</b>this round</div>' +
        '<div class="cstat"><b>' + Math.max(best, state.score) + '/' + total + '</b>your best here</div>' +
        '<div class="cstat"><b>\ud83d\udd25 ' + streak.count + '</b>day streak</div>' +
        (worldAvg != null ? '<div class="cstat"><b>' + worldAvg.toFixed(1) + '/' + total + '</b>world average</div>' : '<div class="cstat"><b>' + load('rounds', 0) + '</b>rounds played</div>') +
      '</div>' +
      '<div class="qz-acts">' +
        '<button class="btn btn-primary" type="button" id="qz-again"><span>Play again</span></button>' +
        '<button class="btn btn-ghost" type="button" id="qz-topics"><span>Choose a topic</span></button>' +
        '<button class="btn btn-primary btn-wa" type="button" id="qz-share"><span>' + '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.5 0 1.47 1.07 2.9 1.22 3.1.15.2 2.1 3.2 5.1 4.49.71.3 1.27.49 1.7.63.72.23 1.37.2 1.88.12.58-.09 1.76-.72 2-1.42.25-.7.25-1.3.18-1.42-.08-.13-.28-.2-.58-.35zM12.04 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.56.93.95-3.47-.22-.36a9.42 9.42 0 0 1-1.44-5.03c0-5.21 4.24-9.45 9.46-9.45a9.4 9.4 0 0 1 6.68 2.77 9.4 9.4 0 0 1 2.77 6.7c0 5.2-4.24 9.44-9.45 9.44zm8.04-17.5A11.32 11.32 0 0 0 12.04.6C5.76.6.65 5.7.65 11.98c0 2 .52 3.96 1.52 5.69L.55 23.6l6.07-1.6a11.37 11.37 0 0 0 5.42 1.38h.01c6.27 0 11.38-5.1 11.38-11.4 0-3.04-1.18-5.9-3.34-8.05z"/></svg>' + ' Share on WhatsApp</span></button>' +
      '</div>' +
      missedHtml();

    show('result');
    var ring = $('.qz-score');
    requestAnimationFrame(function () {
      ring.style.transition = '--p 1s';
      animateRing(ring, state.score / total * 100);
    });
    $('#qz-again').addEventListener('click', function () { start(state.cat); });
    $('#qz-topics').addEventListener('click', function () { renderHome(); show('home'); });
    $('#qz-share').addEventListener('click', function () {
      if (typeof DRQSHARE !== 'undefined') DRQSHARE.direct(shareData);
      else shareScore();
    });
  }

  /* ---------- daily: finish, locked result screen, share ---------- */
  function finishDaily() {
    var total = state.qs.length;
    if (window.DRlog) window.DRlog('quiz_complete', {
      quiz_category: 'daily', score: state.score, total: total, daily_number: dailyNumber()
    });
    var streak = bumpStreak();
    var vd = verdict(state.score, total);
    var r = {
      day: utcDayKey(),
      n: dailyNumber(),
      score: state.score,
      total: total,
      marks: state.marks.slice(),
      streak: streak.count,
      verdict: vd,
      missed: state.missed.map(function (q) { return q.id; })
    };
    if (typeof DRQSHARE !== 'undefined') r.shareText = DRQSHARE.makeText(dailyShareData(r));
    store('daily', r);
    showDailyResult(r, streak);
  }

  function dailyEmojiGrid(marks) {
    return marks.map(function (ok) { return ok ? '\ud83d\udfe9' : '\ud83d\udfe5'; }).join('');
  }

  function dailyMissedHtml(r) {
    if (!r.missed || !r.missed.length) return '';
    var byId = {};
    DATA.questions.forEach(function (q) { byId[q.id] = q; });
    state = state || {};
    var missedQs = r.missed.map(function (id) { return byId[id]; }).filter(Boolean);
    if (!missedQs.length) return '';
    var save = state.missed;
    state.missed = missedQs;
    var html = missedHtml();
    state.missed = save;
    return html;
  }

  function dailyShareData(r) {
    return {
      daily: true,
      dailyNumber: r.n,
      dailyDate: dailyDateLabel(),
      grid: dailyEmojiGrid(r.marks || []),
      score: r.score,
      total: r.total,
      catName: 'Daily Quiz \u00b7 ' + dailyDateLabel(),
      catEmoji: '\u2600\ufe0e',
      streak: r.streak || liveStreak().count,
      verdict: (r.verdict && r.verdict[0]) || verdict(r.score, r.total)[0],
      text: r.shareText || null
    };
  }

  function showDailyResult(r, streak) {
    var s = streak || liveStreak();
    var vd = r.verdict || verdict(r.score, r.total);
    var marks = (r.marks || []).map(function (ok) {
      return '<i class="' + (ok ? 'ok' : 'no') + '"></i>';
    }).join('');
    $('#qz-result-inner').innerHTML =
      '<div class="qd-result-tag">Daily Quiz \u00b7 ' + esc(dailyDateLabel()) + '</div>' +
      '<div class="qz-score" style="--p:0"><div><b>' + r.score + '</b><span>/' + r.total + '</span></div></div>' +
      '<div class="qd-marks big" aria-label="Your answers">' + marks + '</div>' +
      '<h2 class="qz-title">' + esc(vd[0]) + '</h2>' +
      '<p class="qz-sub qd-sub">' + (s.count > 0 ? '\ud83d\udd25 ' + s.count + '-day streak \u00b7 ' : '') + 'next daily in <b class="qd-count" id="qd-count-res">' + fmtCountdown(msToNextUtcMidnight()) + '</b></p>' +
      '<div class="qz-acts">' +
        '<button class="btn btn-primary btn-wa" type="button" id="qz-share-daily"><span>' + '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.5 0 1.47 1.07 2.9 1.22 3.1.15.2 2.1 3.2 5.1 4.49.71.3 1.27.49 1.7.63.72.23 1.37.2 1.88.12.58-.09 1.76-.72 2-1.42.25-.7.25-1.3.18-1.42-.08-.13-.28-.2-.58-.35zM12.04 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.56.93.95-3.47-.22-.36a9.42 9.42 0 0 1-1.44-5.03c0-5.21 4.24-9.45 9.46-9.45a9.4 9.4 0 0 1 6.68 2.77 9.4 9.4 0 0 1 2.77 6.7c0 5.2-4.24 9.44-9.45 9.44zm8.04-17.5A11.32 11.32 0 0 0 12.04.6C5.76.6.65 5.7.65 11.98c0 2 .52 3.96 1.52 5.69L.55 23.6l6.07-1.6a11.37 11.37 0 0 0 5.42 1.38h.01c6.27 0 11.38-5.1 11.38-11.4 0-3.04-1.18-5.9-3.34-8.05z"/></svg>' + ' Share on WhatsApp</span></button>' +
        '<button class="btn btn-ghost" type="button" id="qz-topics"><span>Play more topics</span></button>' +
      '</div>' +
      dailyMissedHtml(r);

    show('result');
    var ring = $('.qz-score');
    requestAnimationFrame(function () {
      ring.style.transition = '--p 1s';
      animateRing(ring, r.score / r.total * 100);
    });
    $('#qz-topics').addEventListener('click', function () { renderHome(); show('home'); });
    $('#qz-share-daily').addEventListener('click', function () { shareDaily(r); });
    var tick = setInterval(function () {
      var el = $('#qd-count-res');
      if (!el) { clearInterval(tick); return; }
      el.textContent = fmtCountdown(msToNextUtcMidnight());
    }, 1000);
  }

  function shareDaily(r) {
    if (typeof DRQSHARE !== 'undefined') { DRQSHARE.direct(dailyShareData(r)); return; }
    var text = r.shareText || ('Pratik Chaudhary Daily Quiz (' + dailyDateLabel() + ') \u2014 ' + r.score + '/' + r.total + '\n' +
      dailyEmojiGrid(r.marks || []) + '\nCan you beat me? https://dhruvrathee.com/quiz.html#daily');
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});
  }

  function animateRing(el, target) {
    var t0 = null;
    function step(ts) {
      if (!t0) t0 = ts;
      var k = Math.min((ts - t0) / 900, 1);
      el.style.setProperty('--p', (target * (0.5 - Math.cos(Math.PI * k) / 2)).toFixed(1));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function thumbUrl(id) { return 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; }

  // Up to three videos to rewatch, ranked by how many questions were missed
  // from each, shown as thumbnail cards. People click pictures.
  function missedHtml() {
    if (!state.missed.length) return '';
    var byVideo = {}, order = [];
    state.missed.forEach(function (q) {
      var k = String(q.video);
      if (!byVideo[k]) { byVideo[k] = 0; order.push(k); }
      byVideo[k]++;
    });
    order.sort(function (a, b) { return byVideo[b] - byVideo[a]; });
    var cards = order.slice(0, 3).map(function (k) {
      var v = DATA.videos[k] || {};
      if (!v.videoId) return '';
      var n = byVideo[k];
      return '<a class="qz-rw" href="' + watchUrl(v.videoId) + '" target="_blank" rel="noopener">' +
        '<span class="rthumb"><img loading="lazy" decoding="async" alt="" src="' + thumbUrl(v.videoId) + '" onerror="this.style.opacity=0">' +
        '<span class="rnum">#' + esc(k) + '</span><span class="rplay"></span></span>' +
        '<span class="rbody"><b>' + esc(v.title || 'Watch the video') + '</b>' +
        '<p>' + (n > 1 ? n + ' answers' : 'One answer') + ' hiding in this one. Watch it and come back.</p>' +
        '</span></a>';
    }).join('');
    if (!cards) return '';
    return '<div class="qz-review"><h4>Worth a rewatch</h4><div class="qz-rwgrid">' + cards + '</div></div>';
  }

  function shareScore() {
    var c = catById(state.cat);
    var name = state.cat === 'mix' ? 'the full mix' : c.name;
    var text = 'I scored ' + state.score + '/' + state.qs.length + ' on ' + name +
      ' in the Pratik Chaudhary quiz. Can you beat me? https://dhruvrathee.com/quiz.html';
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () {
        var b = $('#qz-share span'); if (b) { b.textContent = 'Copied!'; setTimeout(function () { b.textContent = 'Share score'; }, 1800); }
      }).catch(function () {});
    }
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (!state) return;
    var round = $('#qz-round');
    if (!round || !round.classList.contains('on')) return;
    var k = e.key;
    var idx = ['1', '2', '3', '4'].indexOf(k);
    if (idx === -1) idx = ['a', 'b', 'c', 'd'].indexOf(k.toLowerCase());
    if (idx !== -1) {
      var btns = $('#qz-opts').querySelectorAll('.qz-opt');
      if (btns[idx] && !btns[idx].disabled) btns[idx].click();
    }
  });

  /* ---------- boot ---------- */
  function init(sel) {
    var mount = $(sel);
    if (!mount) return;
    fetch('data/quiz.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        DATA = j;
        renderHome();
        show('home');
        renderQuick();
        // the scoreboard refreshes live as global numbers change
        if (typeof DRQS !== 'undefined') DRQS.onChange(function () { renderAnalytics(); });
        // deep link: quiz.html#science starts that category
        var h = (location.hash || '').replace('#', '');
        if (h === 'daily') { var dr = dailyResult(); if (dr) showDailyResult(dr); else startDaily(); }
        else if (h && (h === 'mix' || j.categories.some(function (c) { return c.id === h; }))) start(h);
      })
      .catch(function () {
        mount.innerHTML = '<div class="empty" style="margin-top:0"><div class="eg">' +
          '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 8v5m0 3h.01"/></svg></div>' +
          '<b>The quiz could not load</b><p>Please refresh the page, or check back in a little while.</p></div>';
      });
  }

  return { init: init };
})();
