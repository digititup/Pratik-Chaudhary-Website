/* ============================================================================
   dhruvrathee.com — quiz share card
   ----------------------------------------------------------------------------
   DRQSHARE.open({score,total,catName,catEmoji,streak,verdict,daily,grid,
   dailyDate}) draws a 1080x1350 (4:5) share card on a canvas, shows it in a
   modal, and offers WhatsApp share (Web Share API with the image file where
   supported, wa.me text link as fallback) plus a download button.
   Layout uses a running y-cursor so blocks can never overlap.
   ========================================================================== */
var DRQSHARE = (function () {
  'use strict';

  var W = 1080, H = 1350;
  var SITE = 'dhruvrathee.com/quiz';
  var lastBlob = null, lastData = null;

  function $(s, r) { return (r || document).querySelector(s); }

  /* ---------- canvas helpers ---------- */
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function fitText(ctx, text, maxW, px, family, weight, style) {
    do {
      ctx.font = (style || '') + ' ' + (weight || 400) + ' ' + px + 'px ' + family;
      if (ctx.measureText(text).width <= maxW) break;
      px -= 2;
    } while (px > 20);
    return px;
  }

  /* ---------- the card ----------
     Fixed vertical plan (everything center-aligned, no overlaps):
       120  wordmark
       178  small label (THE DAILY QUIZ / THE QUIZ)
       236  date/topic chip
       ring center 560, radius 190
       820  "CORRECT" caption is inside the ring block
       870  verdict (fitted to one line)
       940  marks row (daily) OR streak chip
       ...  streak chip after marks when both exist
       1180 challenge line
       1236 site url                                                     */
  function draw(canvas, d) {
    var ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;

    var SANS = '"Plus Jakarta Sans", system-ui, sans-serif';
    var SERIF = '"Instrument Serif", Georgia, serif';
    var cx = W / 2;

    /* background */
    ctx.fillStyle = '#080d0a';
    ctx.fillRect(0, 0, W, H);
    var g1 = ctx.createRadialGradient(cx, 520, 60, cx, 520, 780);
    g1.addColorStop(0, 'rgba(1,141,46,.32)');
    g1.addColorStop(0.55, 'rgba(1,141,46,.10)');
    g1.addColorStop(1, 'rgba(1,141,46,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);
    var g2 = ctx.createRadialGradient(W * 0.12, H * 0.95, 40, W * 0.12, H * 0.95, 620);
    g2.addColorStop(0, 'rgba(16,185,129,.12)');
    g2.addColorStop(1, 'rgba(16,185,129,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    /* frame */
    ctx.strokeStyle = 'rgba(255,240,238,.16)';
    ctx.lineWidth = 2;
    rr(ctx, 44, 44, W - 88, H - 88, 40);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    /* 1. wordmark: "Pratik Chaudhary" centred as one unit */
    ctx.font = '800 46px ' + SANS;
    var nmW = ctx.measureText('Pratik ').width;
    ctx.font = 'italic 400 48px ' + SERIF;
    var itW = ctx.measureText('Chaudhary').width;
    var sx = cx - (nmW + itW) / 2;
    ctx.textAlign = 'left';
    ctx.font = '800 46px ' + SANS;
    ctx.fillStyle = 'rgba(246,243,242,.92)';
    ctx.fillText('Pratik ', sx, 136);
    ctx.font = 'italic 400 48px ' + SERIF;
    ctx.fillStyle = '#34d399';
    ctx.fillText('Chaudhary', sx + nmW, 136);
    ctx.textAlign = 'center';

    /* 2. small label */
    ctx.fillStyle = 'rgba(246,243,242,.45)';
    ctx.font = '700 25px ' + SANS;
    ctx.fillText(d.daily ? 'T H E   D A I L Y   Q U I Z' : 'T H E   Q U I Z', cx, 192);

    /* 3. chip: date for the daily, topic otherwise */
    var chip = d.daily ? (d.dailyDate || d.catName) : (d.catEmoji + '  ' + d.catName);
    ctx.font = '700 32px ' + SANS;
    var chipW = Math.min(ctx.measureText(chip).width + 72, W - 200);
    rr(ctx, cx - chipW / 2, 232, chipW, 68, 34);
    ctx.fillStyle = 'rgba(255,240,238,.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,238,.2)';
    ctx.lineWidth = 2;
    rr(ctx, cx - chipW / 2, 232, chipW, 68, 34);
    ctx.stroke();
    ctx.fillStyle = 'rgba(246,243,242,.9)';
    ctx.fillText(chip, cx, 278);

    /* 4. score ring (centre 560, radius 190) */
    var cy = 560, R = 190;
    var pct = d.total ? d.score / d.total : 0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,240,238,.12)';
    ctx.lineWidth = 24;
    ctx.stroke();
    if (pct > 0) {
      var a0 = -Math.PI / 2;
      var rg = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      rg.addColorStop(0, '#018d2e');
      rg.addColorStop(1, '#10b981');
      ctx.beginPath();
      ctx.arc(cx, cy, R, a0, a0 + Math.PI * 2 * pct);
      ctx.strokeStyle = rg;
      ctx.lineWidth = 24;
      ctx.shadowColor = 'rgba(1,141,46,.55)';
      ctx.shadowBlur = 40;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    /* 5. score text "3/5" measured as one unit, centred in the ring */
    var numFont = '800 150px ' + SANS;
    var denFont = '700 60px ' + SANS;
    ctx.font = numFont;
    var wNum = ctx.measureText(String(d.score)).width;
    ctx.font = denFont;
    var wDen = ctx.measureText('/' + d.total).width;
    var totalW = wNum + 10 + wDen;
    var baseY = cy + 46;
    ctx.textAlign = 'left';
    ctx.font = numFont;
    ctx.fillStyle = '#f6f3f2';
    ctx.fillText(String(d.score), cx - totalW / 2, baseY);
    ctx.font = denFont;
    ctx.fillStyle = 'rgba(246,243,242,.5)';
    ctx.fillText('/' + d.total, cx - totalW / 2 + wNum + 10, baseY);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(246,243,242,.55)';
    ctx.font = '700 26px ' + SANS;
    ctx.fillText('C O R R E C T', cx, cy + 108);

    /* 6. verdict — one line, auto-shrunk to fit inside the frame */
    ctx.fillStyle = '#f6f3f2';
    var vtxt = String(d.verdict || '');
    var vpx = fitText(ctx, vtxt, W - 240, 62, SERIF, 400, 'italic');
    ctx.font = 'italic 400 ' + vpx + 'px ' + SERIF;
    ctx.fillText(vtxt, cx, 862);

    /* 7. flexible middle band (y from 910), marks then streak */
    var y = 910;
    if (d.daily && d.grid) {
      var chars = Array.from(d.grid);
      var box = 72, gap = 16;
      var rowW = chars.length * box + (chars.length - 1) * gap;
      var mx = cx - rowW / 2;
      chars.forEach(function (ch, i) {
        var x = mx + i * (box + gap);
        var good = ch === '\uD83D\uDFE9';
        var mg = ctx.createLinearGradient(x, y, x + box, y + box);
        if (good) { mg.addColorStop(0, '#2fbf71'); mg.addColorStop(1, '#40c781'); }
        else { mg.addColorStop(0, '#018d2e'); mg.addColorStop(1, '#10b981'); }
        ctx.fillStyle = mg;
        ctx.shadowColor = good ? 'rgba(64,199,129,.4)' : 'rgba(1,141,46,.4)';
        ctx.shadowBlur = 22;
        rr(ctx, x, y, box, box, 16);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,.95)';
        ctx.font = '800 36px ' + SANS;
        ctx.fillText(good ? '\u2713' : '\u2715', x + box / 2, y + box / 2 + 13);
      });
      y += box + 34;
    }
    if (d.streak > 0) {
      var st = '\uD83D\uDD25 ' + d.streak + '-day streak';
      ctx.font = '800 34px ' + SANS;
      var stW = ctx.measureText(st).width + 80;
      var stH = 78;
      rr(ctx, cx - stW / 2, y, stW, stH, 22);
      var sg = ctx.createLinearGradient(cx - stW / 2, y, cx + stW / 2, y + stH);
      sg.addColorStop(0, 'rgba(1,141,46,.28)');
      sg.addColorStop(1, 'rgba(16,185,129,.18)');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(52,211,153,.55)';
      ctx.lineWidth = 2;
      rr(ctx, cx - stW / 2, y, stW, stH, 22);
      ctx.stroke();
      ctx.fillStyle = '#ffe9e6';
      ctx.fillText(st, cx, y + 52);
    }

    /* 8. fixed footer: rule, challenge line, site url */
    ctx.strokeStyle = 'rgba(255,240,238,.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(140, 1128);
    ctx.lineTo(W - 140, 1128);
    ctx.stroke();
    ctx.fillStyle = 'rgba(246,243,242,.78)';
    ctx.font = '600 33px ' + SANS;
    ctx.fillText(d.daily ? 'One attempt a day. Did you get today\u2019s?' : 'Think you can beat me?', cx, 1192);
    ctx.font = '800 40px ' + SANS;
    ctx.fillStyle = '#34d399';
    ctx.fillText(SITE, cx, 1250);
  }

  /* ---------- share text: full sentences with desi flavour ----------
     One is picked at random each time, so repeat sharers do not sound
     like a broken record in the family group. */
  var DAILY_LINES = [
    function (d) {
      return 'Aaj ka Pratik Chaudhary Daily Quiz (' + d.dailyDate + ') ho gaya \u2014 mera score: ' + d.score + '/' + d.total + '!\n' +
        (d.grid ? d.grid + '\n' : '') +
        'Sabko ek hi 5 sawaal milte hain aur sirf ek attempt. Tum bhi khel ke dikhao: https://dhruvrathee.com/quiz.html#daily';
    },
    function (d) {
      return 'Just finished today\u2019s Pratik Chaudhary Daily Quiz (' + d.dailyDate + ') and scored ' + d.score + '/' + d.total + '.\n' +
        (d.grid ? d.grid + '\n' : '') +
        'Same 5 questions for everyone, one attempt only \u2014 no cheating possible! Try it before midnight: https://dhruvrathee.com/quiz.html#daily';
    },
    function (d) {
      return d.score + '/' + d.total + ' in today\u2019s Pratik Chaudhary Daily Quiz (' + d.dailyDate + ')!\n' +
        (d.grid ? d.grid + '\n' : '') +
        'Ghar mein sab try kar rahe hain \u2014 ab tumhari baari. Ek din, ek attempt: https://dhruvrathee.com/quiz.html#daily';
    },
    function (d) {
      return 'Challenge for you: I got ' + d.score + '/' + d.total + ' in the Pratik Chaudhary Daily Quiz (' + d.dailyDate + ').\n' +
        (d.grid ? d.grid + '\n' : '') +
        'Everyone in the world gets the same questions today. Beat my score if you can: https://dhruvrathee.com/quiz.html#daily';
    }
  ];
  var TOPIC_LINES = [
    function (d) {
      return 'I scored ' + d.score + '/' + d.total + ' on ' + d.catName + ' in the Pratik Chaudhary quiz! ' +
        'Every question is from his videos \u2014 dekhne se hi aata hai. Can you beat me? https://dhruvrathee.com/quiz.html';
    },
    function (d) {
      return d.score + '/' + d.total + ' on ' + d.catName + ' in the Pratik Chaudhary quiz \u2014 not bad, haan?\n' +
        'Ten questions, four options, zero googling. Show me what you\u2019ve got: https://dhruvrathee.com/quiz.html';
    },
    function (d) {
      return 'Tested myself on ' + d.catName + ' in the Pratik Chaudhary quiz and got ' + d.score + '/' + d.total + '.\n' +
        'Ab pata chalega videos kaun dhyaan se dekhta hai. Your turn: https://dhruvrathee.com/quiz.html';
    }
  ];

  // Compose a fresh share text (random phrasing). Called ONCE per round —
  // the result is frozen onto the round data so the phrase never changes
  // between the result screen, the modal and the actual share.
  function makeText(d) {
    var pool = d.daily ? DAILY_LINES : TOPIC_LINES;
    var t = pool[Math.floor(Math.random() * pool.length)](d);
    if (d.streak > 1) t = t.replace('https://', '\uD83D\uDD25 ' + d.streak + '-day streak chal rahi hai meri!\nhttps://');
    return t;
  }

  function shareText(d) {
    if (!d.text) d.text = makeText(d);
    return d.text;
  }

  /* ---------- modal ---------- */
  function ensureModal() {
    var m = $('#qzsh-modal');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'qzsh-modal';
    m.className = 'qzsh-modal';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', 'Share your score');
    m.innerHTML =
      '<div class="qzsh-back"></div>' +
      '<div class="qzsh-box">' +
        '<button class="qzsh-x" type="button" aria-label="Close">\u2715</button>' +
        '<h3>Share your score</h3>' +
        '<p class="qzsh-sub" id="qzsh-sub"></p>' +
        '<div class="qzsh-card"><canvas id="qzsh-canvas" width="1080" height="1350" aria-label="Score share card"></canvas></div>' +
        '<div class="qzsh-acts">' +
          '<button class="btn btn-primary qzsh-wa" type="button" id="qzsh-wa"><span>' + waIcon() + ' Share on WhatsApp</span></button>' +
          '<button class="btn btn-ghost" type="button" id="qzsh-dl"><span>\u2b07\ufe0e Save image</span></button>' +
          '<button class="btn btn-ghost" type="button" id="qzsh-copy"><span>Copy text</span></button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);
    m.querySelector('.qzsh-back').addEventListener('click', close);
    m.querySelector('.qzsh-x').addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && m.classList.contains('on')) close();
    });
    $('#qzsh-wa').addEventListener('click', shareWA);
    $('#qzsh-dl').addEventListener('click', download);
    $('#qzsh-copy').addEventListener('click', copyText);
    return m;
  }

  function waIcon() {
    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.5 0 1.47 1.07 2.9 1.22 3.1.15.2 2.1 3.2 5.1 4.49.71.3 1.27.49 1.7.63.72.23 1.37.2 1.88.12.58-.09 1.76-.72 2-1.42.25-.7.25-1.3.18-1.42-.08-.13-.28-.2-.58-.35zM12.04 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.56.93.95-3.47-.22-.36a9.42 9.42 0 0 1-1.44-5.03c0-5.21 4.24-9.45 9.46-9.45a9.4 9.4 0 0 1 6.68 2.77 9.4 9.4 0 0 1 2.77 6.7c0 5.2-4.24 9.44-9.45 9.44zm8.04-17.5A11.32 11.32 0 0 0 12.04.6C5.76.6.65 5.7.65 11.98c0 2 .52 3.96 1.52 5.69L.55 23.6l6.07-1.6a11.37 11.37 0 0 0 5.42 1.38h.01c6.27 0 11.38-5.1 11.38-11.4 0-3.04-1.18-5.9-3.34-8.05z"/></svg>';
  }

  function close() {
    var m = $('#qzsh-modal');
    if (m) m.classList.remove('on');
    document.documentElement.style.overflow = '';
  }

  /* ---------- actions ---------- */
  function shareWA() {
    var text = shareText(lastData);
    if (window.DRlog) window.DRlog('quiz_share', { method: 'whatsapp', score: lastData.score });
    if (lastBlob && navigator.canShare) {
      var file = new File([lastBlob], 'pratik-chaudhary-quiz.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], text: text }).catch(function () {});
        return;
      }
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  function download() {
    if (!lastBlob) return;
    if (window.DRlog) window.DRlog('quiz_share', { method: 'download', score: lastData.score });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(lastBlob);
    a.download = 'pratik-chaudhary-quiz-' + lastData.score + '-of-' + lastData.total + '.png';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  function copyText() {
    var text = shareText(lastData);
    var done = function () {
      var b = $('#qzsh-copy span');
      if (b) { b.textContent = 'Copied!'; setTimeout(function () { b.textContent = 'Copy text'; }, 1800); }
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done).catch(function () {});
  }

  /* ---------- entry point ---------- */
  function open(d) {
    lastData = d;
    var m = ensureModal();
    var sub = $('#qzsh-sub');
    if (sub) sub.textContent = d.daily
      ? 'Everyone gets only one attempt at the Daily Quiz. Share your score with your friends and family and see who did better!'
      : 'Share your score with your friends and family and see who did better!';
    var canvas = $('#qzsh-canvas');
    var go = function () {
      draw(canvas, d);
      lastBlob = null;
      if (canvas.toBlob) canvas.toBlob(function (b) { lastBlob = b; }, 'image/png');
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go).catch(go);
    else go();
    m.classList.add('on');
    document.documentElement.style.overflow = 'hidden';
    var x = m.querySelector('.qzsh-x');
    if (x) x.focus({ preventScroll: true });
  }

  // One-click share straight from the result screen: render the card
  // off-screen for the image blob, then fire the same WhatsApp flow.
  function direct(d) {
    lastData = d;
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var go = function () {
      draw(canvas, d);
      if (canvas.toBlob) {
        canvas.toBlob(function (b) { lastBlob = b; shareWA(); }, 'image/png');
      } else {
        lastBlob = null; shareWA();
      }
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go).catch(go);
    else go();
  }

  return { open: open, close: close, direct: direct, makeText: makeText };
})();
