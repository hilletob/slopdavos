// js/start.js
// The page's entry. A signed-in player's save comes from the cloud first, because the game reads its state from localStorage
// while its modules load. A guest goes straight on (nothing else is loaded for one), and a slow or missing network costs at
// most PULL_LIMIT: the game then starts from this device's save. A first visit is asked how to play (js/start-choice.js):
// signed in from here, the city is built only once. A link with switches (?mission=...) goes straight to what it points at.
const SESSION_KEY = 'slopdavos-session'; // (js/account.js; a static import here would load it for every guest)
const PULL_LIMIT = 1500; // ms

// The loading screen's picture (css/style.css loader-scene): the valley in the season the game opens in, winter with
// ?winter or by the saved clock (js/game-clock.js: a 16-day year whose days 8-15 are winter; version 1 had 8 days, 4-7 winter)
{
  let winter = false;
  try {
    const q = new URLSearchParams(location.search);
    const saved = JSON.parse(localStorage.getItem('slopdavos-clock') || 'null');
    winter = q.has('winter') || (!q.has('summer') && Number.isFinite(saved?.total) && (saved.v === 1 ? Math.floor(saved.total / 1440) % 8 >= 4 : Math.floor(saved.total / 1440) % 16 >= 8));
  } catch { /* (storage off: the summer picture) */ }
  document.getElementById('loading-overlay')?.classList.add(winter ? 'is-winter' : 'is-summer');
}

// The map's big tables as JSON, their text for the modules that hold them (filled in when the site is published,
// tools/data-json.mjs; here in development they are modules like any other). One that fails is read by its module.
const DATA_FILES = [];
const tables = Promise.all(DATA_FILES.map(async (file) => {
  try {
    const r = await fetch(new URL(file, import.meta.url));
    if (r.ok) (globalThis.slopdavosData ??= {})[file] = await r.text();
  } catch { /* (the module tries again) */ }
}));

let signedIn = false, firstVisit = false;
try {
  signedIn = !!localStorage.getItem(SESSION_KEY);
  // (the keys of js/start-choice.js and js/account-merge.js: someone with a save has been here before)
  firstVisit = !signedIn && !location.search && !['slopdavos-start-choice', 'slopdavos-progress', 'slopdavos-player-state'].some((key) => localStorage.getItem(key));
} catch { /* storage may be off */ }

if (firstVisit) {
  try {
    const { askHowToPlay } = await import('./start-choice.js');
    await askHowToPlay();
    signedIn = !!localStorage.getItem(SESSION_KEY); // (signed in there with an email code: the cloud save comes first too)
  } catch (error) {
    console.warn('[account] the start choice could not be shown', error);
  }
}

if (signedIn) {
  const late = new AbortController();
  try {
    await Promise.race([
      import('./account-sync.js').then(({ pullBeforeStart }) => pullBeforeStart(late.signal)),
      new Promise((resolve) => setTimeout(resolve, PULL_LIMIT))
    ]);
  } catch (error) {
    console.warn('[account] the cloud save could not be loaded', error);
  }
  late.abort();
}

// This import also waits for the terrain and the whole module graph. The
// renderer's own error handler is not installed if even one import fails.
const retry = document.getElementById('loading-retry');
const status = document.getElementById('loading-status');
let german = /^de(?:-|$)/i.test(navigator.language);
try {
  const saved = localStorage.getItem('slopdavos-language');
  if (saved) german = saved === 'de';
} catch { /* storage off */ }
if (retry) {
  retry.textContent = german ? 'Neu laden' : 'Reload';
  retry.onclick = async () => {
    retry.disabled = true;
    await refetchGameFiles(); // (past the cache, as a hard reload would: below)
    location.reload();
  };
}
const slow = setTimeout(() => {
  if (retry) retry.hidden = false;
  if (status) status.textContent = german ? 'Die Spieldaten werden noch geladen …' : 'Still loading the game data…';
}, 45000);
// A failed import is tried once more by itself. Two causes: a file of the ~700 did not come (a phone's patchy
// connection), or the browser's cache mixed two versions of the game after a deploy (a new module asking an old one
// for what it does not have yet; a plain reload took the same cached files again, a hard reload helped, 2026-12-20).
// So the game's files are first fetched anew past the cache (play.html's modulepreload links name them all, the
// fresh copies replace the cached ones), then the page reloads; not again within a minute (no loop). What failed is
// shown small under the message, so that a screenshot of it says why.
const RETRIED = 'slopdavos-import-retry';
async function refetchGameFiles(limit = 20000) {
  const urls = [...new Set([...document.querySelectorAll('link[rel="modulepreload"]')].map((l) => l.href).concat(new URL('./main.js', import.meta.url).href))];
  const end = Date.now() + limit;
  let next = 0;
  const worker = async () => {
    while (next < urls.length && Date.now() < end) {
      const url = urls[next++];
      try { await fetch(url, { cache: 'reload' }); } catch { /* (the reload tries it again) */ }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
}
try {
  await tables;
  await import('./main.js');
} catch (error) {
  console.error('[start]', error);
  let again = false;
  try {
    again = Date.now() - Number(sessionStorage.getItem(RETRIED) || 0) > 60000;
    if (again) sessionStorage.setItem(RETRIED, String(Date.now()));
  } catch { /* storage off: no retry */ }
  document.getElementById('loading-overlay')?.classList.add('has-error');
  if (status) {
    status.textContent = again ? (german ? 'Ein Teil fehlt, die Spieldaten werden frisch geholt …' : 'A part is missing, fetching the game data anew…')
      : german ? 'Die Spieldaten konnten nicht geladen werden.' : 'Game data could not be loaded.';
    const why = document.createElement('div');
    why.className = 'loader-crash-note';
    why.style.cssText = 'margin-top:8px;font-size:11px;opacity:.6;max-width:90vw;word-break:break-word';
    why.textContent = String(error?.message || error).slice(0, 300);
    status.after(why);
  }
  if (again) { await refetchGameFiles(); location.reload(); }
  else if (retry) retry.hidden = false;
} finally {
  clearTimeout(slow);
}
