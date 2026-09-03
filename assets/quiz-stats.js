/* ============================================================================
   dhruvrathee.com — quiz analytics (global scoreboard)
   ----------------------------------------------------------------------------
   Counts every completed round in Firebase Realtime Database and feeds the
   scoreboard on the quiz page: rounds played, score distribution, averages,
   percentiles, toughest topic. Anonymous and aggregate only: nothing personal
   is stored, just counters going up.

   SETUP (one time): create a Realtime Database in the Firebase console for
   this site's project, deploy database.rules.json, and paste the web app
   config into window.DR_FIREBASE_CONFIG in quiz.html. Until then the quiz
   works exactly as before, it just keeps the scoreboard hidden.

   PREVIEW: open quiz.html?demo=1 to see the scoreboard rendered with clearly
   labelled sample numbers, no Firebase needed.

   Data shape at /quizStats:
     rounds, questions, correct, perfect          plain counters
     scores/s0 … s10                              rounds finishing on each score
     cats/<category>/rounds, cats/<category>/correct
   ========================================================================== */
var DRQS = (function () {
  'use strict';

  var CATS = ['science', 'history', 'world', 'environment', 'mysteries', 'stories', 'tech', 'mix'];
  var SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';

  var stats = null;        // latest snapshot, normalised
  var demo = false;
  var ready = false;       // firebase connected
  var listeners = [];

  function notify() { listeners.forEach(function (cb) { try { cb(stats, demo); } catch (e) {} }); }

  function normalise(raw) {
    raw = raw || {};
    var scores = [];
    for (var i = 0; i <= 10; i++) scores.push((raw.scores && raw.scores['s' + i]) || 0);
    return {
      rounds: raw.rounds || 0,
      questions: raw.questions || 0,
      correct: raw.correct || 0,
      perfect: raw.perfect || 0,
      scores: scores,
      cats: raw.cats || {}
    };
  }

  /* ---------- demo data (clearly labelled in the UI) ---------- */
  function demoStats() {
    return normalise({
      rounds: 12847, questions: 128470, correct: 79651, perfect: 402,
      scores: { s0: 96, s1: 264, s2: 587, s3: 1071, s4: 1642, s5: 2109, s6: 2352, s7: 2131, s8: 1566, s9: 827, s10: 402 },
      cats: {
        science: { rounds: 2100, correct: 13850 }, history: { rounds: 1730, correct: 10930 },
        world: { rounds: 1480, correct: 8480 }, environment: { rounds: 1350, correct: 8740 },
        mysteries: { rounds: 2480, correct: 16620 }, stories: { rounds: 1090, correct: 7410 },
        tech: { rounds: 980, correct: 6440 }, mix: { rounds: 1637, correct: 10190 }
      }
    });
  }

  /* ---------- firebase (lazy, only when configured) ---------- */
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = true; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  function init() {
    if (/[?&]demo=1/.test(location.search)) {
      demo = true;
      stats = demoStats();
      notify();
      return;
    }
    var cfg = window.DR_FIREBASE_CONFIG;
    if (!cfg || !cfg.databaseURL) return;   // scoreboard stays off until configured
    loadScript(SDK + 'firebase-app-compat.js')
      .then(function () { return loadScript(SDK + 'firebase-database-compat.js'); })
      .then(function () {
        firebase.initializeApp(cfg);
        firebase.database().ref('quizStats').on('value', function (snap) {
          stats = normalise(snap.val());
          ready = true;
          notify();
        });
      })
      .catch(function () { /* offline or blocked: quiz works without the board */ });
  }

  /* ---------- recording a finished round ---------- */
  function submitRound(cat, score, total) {
    if (demo) {  // keep the demo lively locally, nothing is sent
      if (stats) { stats.rounds++; stats.scores[score]++; stats.questions += total; stats.correct += score; if (score === total) stats.perfect++; notify(); }
      return;
    }
    if (!ready || typeof firebase === 'undefined') return;
    if (CATS.indexOf(cat) === -1) cat = 'mix';
    score = Math.max(0, Math.min(10, Math.round(score)));
    var inc = firebase.database.ServerValue.increment;
    var u = {};
    u['rounds'] = inc(1);
    u['questions'] = inc(total);
    u['correct'] = inc(score);
    u['scores/s' + score] = inc(1);
    u['cats/' + cat + '/rounds'] = inc(1);
    u['cats/' + cat + '/correct'] = inc(score);
    if (score === total) u['perfect'] = inc(1);
    firebase.database().ref('quizStats').update(u).catch(function () {});
  }

  /* ---------- derived numbers ---------- */
  // Percentile: share of all recorded rounds scoring below yours, counting
  // half of the ties, the standard midrank definition.
  function percentile(score) {
    if (!stats || stats.rounds < 30) return null;   // too few rounds to be meaningful
    var below = 0, same = 0, total = 0;
    stats.scores.forEach(function (n, s) {
      total += n;
      if (s < score) below += n;
      else if (s === score) same += n;
    });
    if (!total) return null;
    return Math.round((below + same / 2) / total * 100);
  }

  function average() {
    if (!stats || !stats.rounds) return null;
    return stats.correct / stats.rounds;
  }

  function catTable(catMeta) {
    if (!stats) return [];
    var rows = [];
    Object.keys(stats.cats).forEach(function (id) {
      if (id === 'mix') return;
      var c = stats.cats[id];
      if (!c || !c.rounds || c.rounds < 5) return;
      rows.push({ id: id, name: (catMeta[id] || {}).name || id, rounds: c.rounds, avg: c.correct / c.rounds });
    });
    return rows;
  }

  return {
    init: init,
    submitRound: submitRound,
    percentile: percentile,
    average: average,
    catTable: catTable,
    isDemo: function () { return demo; },
    hasStats: function () { return !!stats && (stats.rounds > 0); },
    getStats: function () { return stats; },
    onChange: function (cb) { listeners.push(cb); if (stats) cb(stats, demo); }
  };
})();
