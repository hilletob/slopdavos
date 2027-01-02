// js/start.js
// The page's entry. A signed-in player's save comes from the cloud first, because the game reads its state from localStorage
// while its modules load. A guest goes straight on (nothing else is loaded for one), and a slow or missing network costs at
// most PULL_LIMIT: the game then starts from this device's save. A first visit is asked how to play (js/start-choice.js):
// signed in from here, the city is built only once. A link with switches (?mission=...) goes straight to what it points at.

const SESSION_KEY = 'slopdavos-session'; // (js/account.js; a static import here would load it for every guest)
const PULL_LIMIT = 1500; // ms

const isGerman = () => {
  try {
    const saved = localStorage.getItem('slopdavos-language');
    if (saved) return saved === 'de';
  } catch { /* storage off */ }
  return /^de(?:-|$)/i.test(navigator.language);
};

// The loading screen's pictures (js/loading-scene.js): by the season and the hour the game opens in, winter with ?winter
// or by the saved clock (js/game-clock.js: a 16-day year whose days 8-15 are winter; version 1 had 8 days, 4-7 winter)
let tellTips = () => {};
{
  let winter = false, night = false, first = true, player = { x: -661, z: 442 }; // (js/vehicle-depots.js GTA_START)
  try {
    const q = new URLSearchParams(location.search), read = (key) => JSON.parse(localStorage.getItem(key) || 'null');
    const clock = read('slopdavos-clock'), known = Number.isFinite(clock?.total), day = known ? Math.floor(clock.total / 1440) : 0, hour = known ? (clock.total % 1440) / 60 : 12;
    winter = q.has('winter') || (!q.has('summer') && known && (clock.v === 1 ? day % 8 >= 4 : day % 16 >= 8));
    night = hour < 6 || hour >= 19;
    first = !known;
    const saved = read('slopdavos-player-state'), at = saved?.entities?.[saved.activeMode];
    if (Number.isFinite(at?.x) && Number.isFinite(at?.z)) player = at;
  } catch { /* (storage off: a first visit's) */ }
  // (not waited for, and the game starts without them if the file does not come)
  import('./loading-scene.js').then(({ dressLoadingScreen }) => {
    tellTips = dressLoadingScreen({ winter, night, first, player });
    tellTips(isGerman());
  }).catch((error) => console.warn('[loading screen]', error));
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

const GUEST_LIMIT = 300000; // ms (js/guest-gate.js GUEST_LIMIT_MS)
let signedIn = false, firstVisit = false, guestOver = false, codeSent = false;
try {
  signedIn = !!localStorage.getItem(SESSION_KEY);
  // (the keys of js/start-choice.js and js/account-merge.js: someone with a save has been here before)
  firstVisit = !signedIn && !location.search && !['slopdavos-start-choice', 'slopdavos-progress', 'slopdavos-player-state'].some((key) => localStorage.getItem(key));
  // (a guest whose minutes are over would only be stopped once the whole city stands)
  guestOver = !signedIn && !location.search && Number(localStorage.getItem('slopdavos-guest-ms')) >= GUEST_LIMIT;
  // (a code was asked for and fetched in another app, and the phone had let the page go meanwhile: js/account-email.js PENDING_FOR)
  const age = Date.now() - JSON.parse(localStorage.getItem('slopdavos-login-pending') || 'null')?.at;
  codeSent = !signedIn && !location.search && age >= 0 && age < 1800000;
} catch { /* storage may be off */ }
// (before js/i18n.js is there, and only now: the question's module brings it along)
const say = (en, de) => { const line = document.getElementById('loading-status'); if (line) line.textContent = isGerman() ? de : en; };
say('Loading the game…', 'Das Spiel wird geladen …');

if (firstVisit || guestOver || codeSent) {
  try {
    const { askHowToPlay } = await import('./start-choice.js');
    await askHowToPlay({ guestOver, guestBefore: !firstVisit });
    tellTips(isGerman()); // (the language may have been changed there)
    signedIn = !!localStorage.getItem(SESSION_KEY); // (signed in there with an email code: the cloud save comes first too)
  } catch (error) {
    console.warn('[account] the start choice could not be shown', error);
  }
}

if (signedIn) {
  say('Fetching your game…', 'Dein Spielstand wird geholt …');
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
  say('Loading the game…', 'Das Spiel wird geladen …');
}

// This import also waits for the terrain and the whole module graph. The
// renderer's own error handler is not installed if even one import fails.
const retry = document.getElementById('loading-retry');
const status = document.getElementById('loading-status');
const german = isGerman();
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
