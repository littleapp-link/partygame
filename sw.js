/* Party Games service worker (PG-15). Offline app shell + every game module, stylesheet and icon after the first visit.
   tools/build.mjs replaces the two placeholders: the build hash (cache name) and the list of files to precache.
   - index.html / navigations: network first (fresh deploys win), cached copy when offline.
   - other same-origin GETs: cache first (the cache is versioned per build, so files never mix across builds).
   - never touched: non-GET requests (backend POSTs), cross-origin requests (script.google.com, Google ads).
   A new build waits until the page posts {type: 'skip'} (the "Update available" toast, only on home/setup). */
const BUILD = '818b00d6c3';
const ASSETS = ["./","about.html","app-icon-maskable.svg","app-icon.svg","css/canvas.css","css/cb.css","css/charades.css","css/dice.css","css/draw-guess.css","css/extras.css","css/fake-artist.css","css/liars.css","css/online.css","css/spy.css","icons.svg","index.html","js/engine/local.js","js/engine/session.js","js/engine/types.js","js/games/charades/content/prompts.js","js/games/charades/rules.js","js/games/code-breaker/rules.js","js/games/dice/rules.js","js/games/draw-guess/content/words.js","js/games/draw-guess/rules.js","js/games/fake-artist/content/words.js","js/games/fake-artist/rules.js","js/games/liars-dice/rules.js","js/games/shared/awards.js","js/games/shared/strokes.js","js/games/shared/text.js","js/games/whos-the-spy/content/pairs.js","js/games/whos-the-spy/rules.js","js/i18n/en.js","js/i18n/index.js","js/i18n/parts/about.en.js","js/i18n/parts/about.zh.js","js/i18n/parts/awards.en.js","js/i18n/parts/awards.zh.js","js/i18n/parts/cb.en.js","js/i18n/parts/cb.zh.js","js/i18n/parts/charades.en.js","js/i18n/parts/charades.zh.js","js/i18n/parts/dice.en.js","js/i18n/parts/dice.zh.js","js/i18n/parts/draw-guess.en.js","js/i18n/parts/draw-guess.zh.js","js/i18n/parts/fake-artist.en.js","js/i18n/parts/fake-artist.zh.js","js/i18n/parts/help.en.js","js/i18n/parts/help.zh.js","js/i18n/parts/liars.en.js","js/i18n/parts/liars.zh.js","js/i18n/parts/online.en.js","js/i18n/parts/online.zh.js","js/i18n/parts/shell.en.js","js/i18n/parts/shell.zh.js","js/i18n/parts/spy.en.js","js/i18n/parts/spy.zh.js","js/i18n/parts/ui.en.js","js/i18n/parts/ui.zh.js","js/i18n/zh-Hant.js","js/net/api.js","js/net/host-runner.js","js/net/poll.js","js/net/queue.js","js/net/room-link.js","js/ui/ad-host.js","js/ui/ads.js","js/ui/cp-route.js","js/ui/dom.js","js/ui/games/charades.js","js/ui/games/charades/online.js","js/ui/games/charades/settings.js","js/ui/games/charades/tilt.js","js/ui/games/code-breaker.js","js/ui/games/code-breaker/logic.js","js/ui/games/code-breaker/online.js","js/ui/games/code-breaker/parts.js","js/ui/games/code-breaker/settings.js","js/ui/games/dice.js","js/ui/games/dice/online.js","js/ui/games/dice/shake.js","js/ui/games/doodle-chain.js","js/ui/games/draw-guess.js","js/ui/games/draw-guess/board.js","js/ui/games/draw-guess/online-chain.js","js/ui/games/draw-guess/online.js","js/ui/games/fake-artist.js","js/ui/games/fake-artist/online.js","js/ui/games/liars-dice.js","js/ui/games/liars-dice/logic.js","js/ui/games/liars-dice/online.js","js/ui/games/registry.js","js/ui/games/spy.js","js/ui/games/spy/online.js","js/ui/games/types.js","js/ui/kit.js","js/ui/kit/buildup.js","js/ui/kit/canvas.js","js/ui/kit/coach.js","js/ui/kit/confetti.js","js/ui/kit/controls.js","js/ui/kit/die.js","js/ui/kit/help.js","js/ui/kit/icon.js","js/ui/kit/live.js","js/ui/kit/peek.js","js/ui/kit/secret.js","js/ui/kit/shapes.js","js/ui/kit/sheet.js","js/ui/kit/style.js","js/ui/kit/timer.js","js/ui/kit/toast.js","js/ui/main.js","js/ui/names.js","js/ui/online/back-guard.js","js/ui/online/clip.js","js/ui/online/create.js","js/ui/online/entry.js","js/ui/online/flags.js","js/ui/online/games.js","js/ui/online/help.js","js/ui/online/join-sheet.js","js/ui/online/link-backend.js","js/ui/online/proof-dice.js","js/ui/online/room.js","js/ui/online/session.js","js/ui/online/store.js","js/ui/online/types.js","js/ui/online/wizard.js","js/ui/prefs.js","js/ui/pwa.js","js/ui/shell/about.js","js/ui/shell/game.js","js/ui/shell/home.js","js/ui/shell/keys.js","js/ui/shell/layout.js","js/ui/shell/leave.js","js/ui/shell/mascot.js","js/ui/shell/results.js","js/ui/shell/resume.js","js/ui/shell/settings.js","js/ui/shell/setup.js","js/ui/sound.js","manifest.webmanifest","motion.css","privacy.html","rules.html","rules/charades.html","rules/code-breaker.html","rules/dice.html","rules/doodle-chain.html","rules/draw-guess.html","rules/fake-artist.html","rules/liars-dice.html","rules/whos-the-spy.html","styles.css","tokens.css","js/ui/build-info.js"];
const CACHE = `pg-${BUILD}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('pg-') && k !== CACHE).map((k) => caches.delete(k)))));
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'skip') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Couples mode is loaded from the network only, never stored on the device.
  if (/\/couples\//.test(url.pathname)) return;
  // The backend script is never cached: hosts must always copy the current one.
  if (url.pathname.endsWith('/Code.gs')) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    e.respondWith(fetch(req).then((res) => {
      // Only the app page itself may replace the cached shell (never an icon, manifest or redirect opened in a tab).
      const root = new URL('./', self.location.href).pathname;
      const shell = url.pathname === root || url.pathname === `${root}index.html`;
      if (shell && res.ok && !res.redirected && (res.headers.get('content-type') || '').startsWith('text/html')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./', copy)); }
      return res;
    }).catch(() => caches.open(CACHE).then((c) => c.match('./').then((hit) => hit || c.match('index.html'))).then((hit) => hit || Response.error())));
    return;
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok && res.type === 'basic') c.put(req, res.clone());
    return res;
  }))));
});
