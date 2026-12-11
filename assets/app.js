/* ============================================================================
   digititup.com — shared behaviour
   Mirrors the Pratik Chaudhary Academy site: curtain, cursor, progress bar,
   sticky header, reveal-on-scroll, masked line reveals, card light-follow,
   count-ups, drawer menu, forms.
   ========================================================================== */
(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer: fine)').matches && window.innerWidth > 1024;

  /* ---------- curtain ---------- */
  function dropCurtain() {
    var c = document.getElementById('curtain');
    if (!c) return;
    setTimeout(function () {
      c.classList.add('gone');
      document.body.classList.add('ready');
      kickHero();
    }, reduced ? 0 : 900);
  }
  window.addEventListener('load', dropCurtain);
  setTimeout(dropCurtain, 2600); // safety net if an asset stalls

  /* ---------- hero entrance ---------- */
  function kickHero() {
    document.querySelectorAll('[data-hero]').forEach(function (el, i) {
      setTimeout(function () { el.classList.add('in'); }, reduced ? 0 : 90 * i);
    });
    // portrait: clip-path wipe + light sweep + brackets
    var pf = document.querySelector('.pf');
    if (pf) setTimeout(function () { pf.classList.add('shown'); }, reduced ? 0 : 260);
  }

  /* ---------- portrait: tilt + counter-parallax on the image ---------- */
  (function () {
    var box = document.querySelector('.portrait');
    if (!box || reduced || !fine) return;
    var pf = box.querySelector('.pf');
    var img = box.querySelector('.pf img');
    if (!pf) return;
    box.addEventListener('mousemove', function (e) {
      var r = box.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      pf.style.transform = 'rotateY(' + (x * 9).toFixed(2) + 'deg) rotateX(' + (-y * 9).toFixed(2) + 'deg)';
      if (img) img.style.transform = 'scale(1.07) translate(' + (-x * 14).toFixed(1) + 'px,' + (-y * 14).toFixed(1) + 'px)';
    });
    box.addEventListener('mouseleave', function () {
      pf.style.transform = '';
      if (img) img.style.transform = '';
    });
  })();

  /* ---------- portrait: slow drift as the page scrolls ---------- */
  (function () {
    var els = Array.prototype.slice.call(document.querySelectorAll('[data-drift]'));
    if (!els.length || reduced) return;
    var tick = false;
    function run() {
      if (tick) return;
      tick = true;
      requestAnimationFrame(function () {
        var vh = window.innerHeight;
        els.forEach(function (el) {
          var s = parseFloat(el.getAttribute('data-drift')) || 0.06;
          var r = el.getBoundingClientRect();
          var mid = r.top + r.height / 2 - vh / 2;
          el.style.setProperty('--drift', (-mid * s).toFixed(1) + 'px');
        });
        tick = false;
      });
    }
    window.addEventListener('scroll', run, { passive: true });
    run();
  })();

  /* ---------- topic ticker in the hero ---------- */
  (function () {
    var box = document.querySelector('.topics b');
    if (!box) return;
    var words = box.querySelectorAll('span');
    if (words.length < 2) return;
    if (reduced) { words[0].classList.add('on'); return; }
    var i = 0;
    words[0].classList.add('on');
    setInterval(function () {
      words[i].classList.remove('on');
      i = (i + 1) % words.length;
      words[i].classList.add('on');
    }, 2200);
  })();

  /* ---------- progress bar ---------- */
  var bar = document.getElementById('progress');
  if (bar) {
    window.addEventListener('scroll', function () {
      var d = document.documentElement;
      var max = d.scrollHeight - d.clientHeight;
      bar.style.width = (max > 0 ? (d.scrollTop / max) * 100 : 0) + '%';
    }, { passive: true });
  }

  /* ---------- sticky header ---------- */
  var head = document.querySelector('header');
  if (head) {
    var onScroll = function () { head.classList.toggle('stuck', window.scrollY > 24); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- custom cursor ---------- */
  var cur = document.getElementById('cursor');
  if (cur && fine && !reduced) {
    var cx = 0, cy = 0, tx = 0, ty = 0;
    document.addEventListener('mousemove', function (e) { tx = e.clientX; ty = e.clientY; });
    (function loop() {
      cx += (tx - cx) * 0.22;
      cy += (ty - cy) * 0.22;
      cur.style.transform = 'translate(' + cx + 'px,' + cy + 'px) translate(-50%,-50%)';
      requestAnimationFrame(loop);
    })();
    document.addEventListener('mouseover', function (e) {
      if (!e.target || typeof e.target.closest !== 'function') return;
      var hit = e.target.closest('a,button,.ccard,.corr,input,textarea,select');
      cur.classList.toggle('big', !!hit);
    });
  } else if (cur) {
    cur.style.display = 'none';
  }

  /* ---------- reveal on scroll ---------- */
  var revealSel = '.rv,.rv-l,.rv-r,.rv-s,.mask-line,[data-reveal]';
  function watch(root) {
    var els = (root || document).querySelectorAll(revealSel);
    if (!('IntersectionObserver' in window) || reduced) {
      els.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    els.forEach(function (el) {
      if (el.__rv) return;
      el.__rv = true;
      revealIO.observe(el);
    });
  }
  var revealIO = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add('in');
        revealIO.unobserve(en.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }) : null;
  watch(document);
  window.DRwatch = watch;

  /* ---------- card light-follow (--mx/--my) ---------- */
  if (fine && !reduced) {
    document.addEventListener('mousemove', function (e) {
      if (!e.target || typeof e.target.closest !== 'function') return;
      var card = e.target.closest('.card,.ccard,.fcard,.corr');
      if (!card) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
    }, { passive: true });
  }

  /* ---------- count-ups ---------- */
  function countUp(el) {
    var raw = el.getAttribute('data-count');
    var target = parseFloat(raw);
    var dec = (raw.split('.')[1] || '').length;
    var pre = el.getAttribute('data-pre') || '';
    var suf = el.getAttribute('data-suf') || '';
    var dur = 1500, t0 = null;
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var v = target * (1 - Math.pow(1 - p, 3));
      el.textContent = pre + (dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-IN')) + suf;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var counters = document.querySelectorAll('[data-count]');
  if (counters.length) {
    if (reduced || !('IntersectionObserver' in window)) {
      counters.forEach(function (el) {
        el.textContent = (el.getAttribute('data-pre') || '') + el.getAttribute('data-count') + (el.getAttribute('data-suf') || '');
      });
    } else {
      var cio = new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (en.isIntersecting) { countUp(en.target); cio.unobserve(en.target); }
        });
      }, { threshold: 0.6 });
      counters.forEach(function (el) { cio.observe(el); });
    }
  }

  /* ---------- drawer menu ---------- */
  var burger = document.querySelector('.burger');
  var scrim = document.getElementById('scrim');
  var drawer = document.getElementById('drawer');
  var closeBtn = document.querySelector('.dr-close');

  function setMenu(on) {
    var was = document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', on);
    if (burger) burger.setAttribute('aria-expanded', on ? 'true' : 'false');
    // stop the page scrolling behind the drawer, without the layout jumping
    // when the scrollbar disappears on desktop
    if (on) {
      var gap = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = 'hidden';
      if (gap > 0) document.body.style.paddingRight = gap + 'px';
    } else {
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
    }
    if (on && drawer) {
      // the drawer is visibility:hidden when closed, so focus can only move
      // into it once the new style has actually been applied
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          var first = drawer.querySelector('a,button');
          if (first) first.focus();
        });
      });
    } else if (was && !on && burger) {
      burger.focus();
    }
  }

  if (burger) burger.addEventListener('click', function () { setMenu(!document.body.classList.contains('menu-open')); });
  if (scrim) scrim.addEventListener('click', function () { setMenu(false); });
  if (closeBtn) closeBtn.addEventListener('click', function () { setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (document.body.classList.contains('menu-open')) setMenu(false);
  });
  // highlight the page you're on in the sidebar
  (function () {
    var page = (location.pathname.split('/').pop() || 'index.html');
    document.querySelectorAll('#drawer .dr-nav a').forEach(function (a) {
      if (a.getAttribute('href') === page) a.classList.add('here');
    });
  })();
  document.querySelectorAll('#drawer a').forEach(function (a) {
    a.addEventListener('click', function () { setMenu(false); });
  });

  // keep Tab inside the drawer while it is open
  if (drawer) {
    drawer.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || !document.body.classList.contains('menu-open')) return;
      var f = drawer.querySelectorAll('a[href],button:not([disabled])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* ---------- footer year ---------- */
  document.querySelectorAll('.yr').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- WhatsApp & Contact forms ---------- */
  document.querySelectorAll('form.fs-form').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = form.querySelector('.fmsg');
      var btn = form.querySelector('button[type="submit"]');
      var label = btn ? (btn.querySelector('span') || btn) : null;
      var original = label ? label.innerHTML : '';

      var data = new FormData(form);
      var kind = (form.getAttribute('data-kind') || 'ENQUIRY').toUpperCase();

      if (kind === 'SPONSOR') {
        var company = (data.get('company') || '').toString().trim();
        var name = (data.get('name') || '').toString().trim();
        var email = (data.get('email') || '').toString().trim();
        var product = (data.get('product') || '').toString().trim();
        var budget = (data.get('budget') || '').toString().trim();
        var message = (data.get('message') || '').toString().trim();

        var waText = '*Brand Sponsorship Pitch — Pratik Chaudhary*\n\n' +
          '🏢 *Company/Brand:* ' + company + '\n' +
          '👤 *Contact Person:* ' + name + '\n' +
          '✉️ *Work Email:* ' + email + '\n' +
          '📦 *Product/Service:* ' + product + '\n' +
          '💰 *Budget Range:* ' + budget + '\n\n' +
          '📝 *Campaign Details:*\n' + message;

        var waUrl = 'https://wa.me/9779812414094?text=' + encodeURIComponent(waText);
        window.open(waUrl, '_blank');

        if (msg) {
          msg.className = 'fmsg ok';
          msg.innerHTML = 'Opening WhatsApp to send your sponsorship details to <b>+977 9812414094</b>... ' +
            '<br><a href="' + waUrl + '" target="_blank" style="color:var(--tq-2);text-decoration:underline;display:inline-block;margin-top:6px">Click here if WhatsApp didn\'t open automatically ↗</a>';
        }
        return;
      }

      if (kind === 'CAREERS') {
        var cName = (data.get('name') || '').toString().trim();
        var cEmail = (data.get('email') || '').toString().trim();
        var cRole = (data.get('role') || '').toString().trim();
        var cPortfolio = (data.get('portfolio') || '').toString().trim();
        var cMessage = (data.get('message') || '').toString().trim();

        var waCareerText = '*Career Application — Pratik Chaudhary / DigitItUp*\n\n' +
          '👤 *Full Name:* ' + cName + '\n' +
          '✉️ *Email:* ' + cEmail + '\n' +
          '🎯 *Role:* ' + cRole + '\n' +
          '🔗 *Portfolio / Work:* ' + cPortfolio + '\n\n' +
          '📝 *Why Me:*\n' + cMessage;

        var waCareerUrl = 'https://wa.me/9779812414094?text=' + encodeURIComponent(waCareerText);
        window.open(waCareerUrl, '_blank');

        if (msg) {
          msg.className = 'fmsg ok';
          msg.innerHTML = 'Opening WhatsApp to send your application to <b>+977 9812414094</b>... ' +
            '<br><a href="' + waCareerUrl + '" target="_blank" style="color:var(--tq-2);text-decoration:underline;display:inline-block;margin-top:6px">Click here if WhatsApp didn\'t open automatically ↗</a>';
        }
        return;
      }
    });
  });
})();
