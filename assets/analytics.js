/* dhruvrathee.com — Firebase Analytics (Google Analytics 4)
   Loaded on every page as:  <script type="module" src="/assets/analytics.js"></script>

   What it records:
     - page_view / sessions / traffic sources ... (automatic GA4 collection)
     - pdf_download   : any click on a sources PDF (label = file name)
     - watch_video    : outbound clicks to YouTube (label = video id)
     - outbound_click : any other external link
   Fails silently (e.g. ad blockers, file:// preview), never breaks the page. */

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js";
import { getAnalytics, logEvent, isSupported } from "https://www.gstatic.com/firebasejs/12.18.0/firebase-analytics.js";

const firebaseConfig = {
  apiKey: "AIzaSyBEOYopb_pqlKem6bvqpzuX0Ly7iq1EUBo",
  authDomain: "dhruv-rathee-website.firebaseapp.com",
  projectId: "dhruv-rathee-website",
  storageBucket: "dhruv-rathee-website.firebasestorage.app",
  messagingSenderId: "925518306583",
  appId: "1:925518306583:web:7b6e82b1ef9270c481eb52",
  measurementId: "G-M0BMGDK8SH"
};

let analytics = null;

try {
  if (await isSupported()) {
    const app = initializeApp(firebaseConfig);
    analytics = getAnalytics(app);
  }
} catch (e) {
  /* blocked or unsupported environment — carry on without analytics */
}

/** Safe wrapper other scripts may call: window.DRlog('event_name', {params}) */
function track(name, params) {
  if (!analytics) return;
  try { logEvent(analytics, name, params || {}); } catch (e) { /* ignore */ }
}
window.DRlog = track;

/* ---------- automatic click tracking (event delegation) ---------- */

function youtubeId(url) {
  const m = url.match(/(?:youtu\.be\/|[?&]v=)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

document.addEventListener('click', function (ev) {
  const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
  if (!a) return;
  const href = a.getAttribute('href') || '';
  const abs = a.href || '';

  // Sources PDF downloads (resources/789.pdf etc.)
  const pdf = href.match(/(?:^|\/)resources\/([^\/?#]+\.pdf)$/i);
  if (pdf) {
    track('pdf_download', {
      file_name: decodeURIComponent(pdf[1]),
      page_path: location.pathname
    });
    return;
  }

  // Outbound YouTube clicks (watch buttons, thumbnails)
  if (/(youtube\.com|youtu\.be)/i.test(abs)) {
    track('watch_video', {
      video_id: youtubeId(abs) || '',
      link_url: abs,
      page_path: location.pathname
    });
    return;
  }

  // Any other external link
  try {
    const u = new URL(abs);
    if (/^https?:$/.test(u.protocol) && u.hostname !== location.hostname) {
      track('outbound_click', {
        link_domain: u.hostname,
        link_url: abs,
        page_path: location.pathname
      });
    }
  } catch (e) { /* relative/invalid URL — internal navigation, ignore */ }
}, true);
