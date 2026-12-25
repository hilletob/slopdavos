// tools/dev-hot.mjs
// Edited missions and events in the running game, without loading the town again. tools/serve.py puts this script into
// play.html; the live game does not have it. It asks the server every second what was edited, loads those modules again
// (tools/hot.py says which) and hangs the new parts where the old ones hung: the missions' definitions and features, the
// events' sets, the German texts, the style sheets. Nothing changes under the player's hands: a mission or an event that
// is on goes on as it is until Shift+R (or the note's button) starts it again. ?hot=auto does that by itself.
//
// For scripts: `await __slopdavosHot.take()` fetches what was edited, applies it, starts the mission or event again and
// answers { again, old, reload, error }. `reload` names the edits that need the page loaded again.
const AUTO = new URLSearchParams(location.search).get('hot') === 'auto';
const PAGE = crypto.randomUUID(), POLL = 1000, QUIET = 600; // ms (QUIET: an agent writes several files in a row)
const js = (name, version = null) => new URL(`../js/${name}${version ? `?hot=${version}` : ''}`, import.meta.url).href;
const ask = async (what) => { const r = await fetch(`/__hot/${what}`); if (!r.ok) throw new Error(`the server says ${r.status}`); return r.json(); };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let since = performance.timeOrigin; // (edits from the page's start on: some of them may be in already)
const waiting = new Set(); // edited, not in the game yet (one that failed to load stays, and comes with the next edit)
const needReload = new Set();
let missionIsOld = false, eventIsOld = false, chain = Promise.resolve();

// --- The note at the bottom right -------------------------------------------------------------------------------------
const note = document.createElement('div');
note.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9999;max-width:340px;padding:9px 12px;border-radius:9px;background:rgba(12,17,26,.9);color:#fff;font:13px/1.4 system-ui;white-space:pre-line;display:none';
note.className = 'ai-text'; // (js/i18n.js leaves it alone)
let hideIn = 0;
function say(text, { button = null, run = null, stay = false, bad = false } = {}) {
  note.textContent = text;
  note.style.borderLeft = `4px solid ${bad ? '#ff6b5e' : needReload.size ? '#ffc24b' : '#4fd68a'}`;
  if (button) {
    const b = document.createElement('button');
    b.textContent = button;
    b.style.cssText = 'display:block;margin-top:7px;padding:5px 10px;border:0;border-radius:6px;background:#3f7cff;color:#fff;font:inherit;cursor:pointer';
    b.addEventListener('click', () => { b.blur(); run(); });
    note.append(b);
  }
  note.style.display = '';
  if (!note.isConnected) document.body.append(note);
  clearTimeout(hideIn);
  if (!stay) hideIn = setTimeout(() => { note.style.display = 'none'; }, 5000);
}

// --- The exchange -----------------------------------------------------------------------------------------------------
async function takeTexts() {
  const [{ phrases }, source] = await Promise.all([import(js('i18n.js')), fetch(js('i18n.js')).then((r) => r.text())]);
  // (the two tables read out of the file: loaded a second time it would translate the page twice)
  const table = (name) => new Function(`return ${source.match(new RegExp(`^const ${name} = (\\[[^]*?^\\]);`, 'm'))[1]}`)();
  for (const [en, de] of table('pairs')) phrases.enToDe.set(en, de);
  phrases.missionIntros.splice(0, Infinity, ...table('missionIntros'));
}

function takeStyles(files) {
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
    const url = new URL(link.href);
    if (!files.includes(url.pathname.split('/').pop())) continue;
    url.searchParams.set('hot', Date.now());
    link.href = url.href;
  }
}

async function exchange(plan) {
  const fresh = {};
  // (all of them loaded before the first is hung in: one with a mistake in it changes nothing)
  for (const root of plan.roots) fresh[root] = [await import(js(root)), await import(js(root, plan.version))];
  const run = globalThis.__slopdavosMissions?.run, changed = [];

  if (fresh['missions-data.js']) {
    const [was, now] = fresh['missions-data.js'], world = globalThis.__slopdavosMissionWorld;
    for (const def of now.MISSIONS) {
      if (was.MISSIONS.includes(def)) continue;
      changed.push(def.id);
      const pin = world?.pins.find((p) => p.def.id === def.id);
      if (pin) pin.def = def; // (where it stands and a new mission's pin: with the next reload)
      if (run?.def.id === def.id) missionIsOld = true;
    }
    was.MISSIONS.splice(0, Infinity, ...now.MISSIONS);
  }
  if (fresh['missions.js']) {
    const [was, now] = fresh['missions.js'];
    for (const f of run?.def.features || []) if (run.features[f] !== now.missionParts.FEATURES[f]) missionIsOld = true;
    if (run && plan.files.includes('missions.js')) missionIsOld = true;
    Object.assign(was.missionParts, now.missionParts);
  }
  if (fresh['event-sets.js']) {
    const [was, now] = fresh['event-sets.js'], on = globalThis.__slopdavos.eventWorld.standing;
    if (on && was.EVENT_SETS[on] !== now.EVENT_SETS[on]) eventIsOld = true;
    for (const id of Object.keys(was.EVENT_SETS)) if (!now.EVENT_SETS[id]) delete was.EVENT_SETS[id];
    Object.assign(was.EVENT_SETS, now.EVENT_SETS);
  }
  return changed;
}

/** The event's set put up anew, the mission that runs started again */
function again() {
  const { eventWorld, clock } = globalThis.__slopdavos, missions = globalThis.__slopdavosMissions, run = missions.run;
  const id = missionIsOld && run ? run.def.id : null, night = !!run?.night;
  if (eventIsOld) eventWorld.rebuild(clock.total);
  eventIsOld = missionIsOld = false;
  if (id) missions.start(id, { night });
  if (!needReload.size) note.style.display = 'none';
}

async function apply() {
  if (!waiting.size) return { again: [], old: [], reload: [...needReload], error: null };
  const files = [...waiting], t0 = performance.now();
  let plan = null;
  try {
    plan = { ...await ask(`plan?page=${PAGE}&files=${files.join()}`), files };
    if (plan.texts.length) await takeTexts();
    takeStyles(files);
    await exchange(plan);
  } catch (error) {
    // (an edit half done, or a module that asks an old one for something new: the next edit tries again)
    console.warn('[hot]', error);
    say(`Nicht übernommen: ${error.message}\nDas Spiel läuft mit dem alten Stand weiter.`, { bad: true, stay: true });
    return { again: [], old: [], reload: [...needReload], error: String(error.message || error) };
  }
  for (const f of files) waiting.delete(f);
  for (const f of plan.reload) needReload.add(f);
  const taken = files.filter((f) => !plan.reload.includes(f));
  console.info(`[hot] ${taken.join(', ') || '–'} in ${Math.round(performance.now() - t0)} ms (${plan.again.length} modules)`
    + (plan.old.length ? `; still with the old one: ${plan.old.join(', ')}` : '') + (plan.reload.length ? `; needs a reload: ${plan.reload.join(', ')}` : ''));
  const lines = [];
  if (taken.length) lines.push(`Übernommen: ${taken.slice(0, 4).join(', ')}${taken.length > 4 ? ` und ${taken.length - 4} weitere` : ''}`);
  if (plan.old.length) lines.push(`Noch mit dem alten Stand: ${plan.old.slice(0, 3).join(', ')}${plan.old.length > 3 ? ' …' : ''}`);
  if (needReload.size) lines.push(`Erst nach dem Neuladen: ${[...needReload].slice(0, 4).join(', ')}${needReload.size > 4 ? ' …' : ''}`);
  const due = missionIsOld || eventIsOld;
  say(lines.join('\n'), due && !AUTO ? { stay: true, button: `${missionIsOld ? 'Mission neu starten' : 'Anlass neu aufbauen'} (Shift+R)`, run: again } : {});
  if (due && AUTO) again();
  return { again: plan.again, old: plan.old, reload: [...needReload], error: null };
}
const inTurn = (fn) => (chain = chain.then(fn, fn));

async function look() {
  const { now, files } = await ask(`changes?since=${since}`);
  since = now;
  for (const f of files) waiting.add(f);
  return files.length;
}

// (before the game's own R, which starts the old run over)
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyR' || !e.shiftKey || e.metaKey || e.ctrlKey || !(missionIsOld || eventIsOld)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  again();
}, true);

while (!globalThis.__slopdavos?.ready) await wait(300);
globalThis.__slopdavosHot = {
  /** What was edited, now, and the mission or event started again with it */
  take: () => inTurn(async () => { await look(); const result = await apply(); if (missionIsOld || eventIsOld) again(); return result; }),
  get needsReload() { return [...needReload]; }
};
for (;;) {
  await wait(POLL);
  await inTurn(async () => {
    if (!await look().catch(() => 0)) return; // (the server is away: ask again)
    do await wait(QUIET); while (await look().catch(() => 0));
    await apply();
  });
}
