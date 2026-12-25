// tools/hud-lab/stage.mjs
// The game without its picture: play.html's own page, the real controllers, cameras, missions, actions, touch buttons and
// texts over a still photo, no renderer and no town. It opens in a second or two, so that every display can be looked at
// (tools/hud-lab/index.html) and measured (tools/hud-lab/check.mjs) without loading Davos.
// tools/serve.py answers play.html?hudlab with this script in place of js/start.js.
//
//   play.html?hudlab                       the free game, on foot
//   &mode=car|snowcat|helicopter|rhb|cyclist|cargobike   in a vehicle
//   &mission=<id>[&night=1]                a mission, started; &at=intro stops at its briefing
//   &play=<s>                              played by a simple autopilot for so long before the first look (no waiting: 60 s take about one)
//   &step=<n>                              at the mission's n-th step (0 the first): the ones before are jumped
//   &lang=de|en  &touch=1|0  &bg=winter|summer|street|piste|night|snow  &notch=1 (a phone's safe area in a frame)  &zones=1 (the thumbs' zones drawn)
//
// __hudLab: { ready, play(seconds), step(n), begin(), mode(m), report(), run, cm, actions, errors }
const Q = new URLSearchParams(location.search);
const flag = (name, otherwise = false) => (Q.has(name) ? Q.get(name) !== '0' : otherwise);
const errors = [];
addEventListener('error', (e) => errors.push(String(e.error?.stack || e.message)));
addEventListener('unhandledrejection', (e) => errors.push(String(e.reason?.stack || e.reason)));

// --- The page before the game's modules load ---------------------------------------------------------------------------
// (nothing the lab does stays in the browser: the save of a game played on the same server is not touched)
{
  const kept = new Map([['slopdavos-language', Q.get('lang') === 'en' ? 'en' : 'de'], ['nyc-sound', 'off'], ['slopdavos-start-choice', 'guest']]);
  const store = { getItem: (k) => kept.get(String(k)) ?? null, setItem: (k, v) => { kept.set(String(k), String(v)); }, removeItem: (k) => { kept.delete(String(k)); }, clear: () => kept.clear(), key: (i) => [...kept.keys()][i] ?? null, get length() { return kept.size; } };
  for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, name, { value: store, configurable: true });
}
const touch = flag('touch', matchMedia('(any-pointer: coarse)').matches);
const notch = flag('notch');
// A phone in a frame of the overview: the frame has the computer's mouse and no safe area, so the media queries and env()
// are answered here, in the style sheets and in matchMedia alike
const upright = () => innerHeight > innerWidth;
const safe = () => (!notch ? [0, 0, 0, 0] : upright() ? [47, 0, 34, 0] : [0, 47, 21, 47]); // (iPhone 13: top, right, bottom, left)
const simulated = notch || (touch && !matchMedia('(pointer: coarse)').matches);
function dressed(css) {
  const [top, right, bottom, left] = safe(), px = { top, right, bottom, left };
  let out = css.replace(/env\(\s*safe-area-inset-(top|right|bottom|left)\s*(?:,[^)]*)?\)/g, (_, side) => `${px[side]}px`);
  if (touch) out = out.replace(/\((any-)?pointer:\s*coarse\)/g, '(min-width: 1px)').replace(/\((any-)?pointer:\s*fine\)/g, '(max-width: 1px)').replace(/\((any-)?hover:\s*none\)/g, '(min-width: 1px)').replace(/\((any-)?hover:\s*hover\)/g, '(max-width: 1px)');
  return out;
}
if (simulated) {
  const real = globalThis.matchMedia.bind(globalThis);
  globalThis.matchMedia = (query) => real(dressed(query));
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
    if (new URL(link.href).origin !== location.origin) continue;
    const css = await (await fetch(link.href)).text(), style = document.createElement('style');
    style.textContent = dressed(css.replace(/url\((['"]?)(?!data:|https?:|\/|['"])/g, `url($1${new URL('.', link.href).href}`));
    link.replaceWith(style);
    style.dataset.dressed = '1';
  }
  new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.nodeName === 'STYLE' && !n.dataset.dressed) { n.dataset.dressed = '1'; n.textContent = dressed(n.textContent); } }).observe(document.documentElement, { childList: true, subtree: true });
}
document.getElementById('loading-overlay')?.remove();
{
  // (what stands behind the displays: the game's own pictures; snow: the hardest ground to read on)
  const pictures = { winter: 'w-1-ankunft', summer: 's-c-tal', street: 's-3-bus', piste: 'w-7-piste', night: 'w-g-nacht-1' };
  const bg = Q.get('bg') || 'winter';
  document.getElementById('canvas-container').style.background = bg === 'snow' ? '#eef3f8' : `#8fa3b5 url(./assets/welcome/story-${pictures[bg] || pictures.winter}-1600.webp) center / cover`;
}

// --- The game's modules ------------------------------------------------------------------------------------------------
const THREE = await import('three/webgpu');
const [{ setLocalizedText, setTextDress, getLanguage, t }, { actions, bindKeyboard }, { dressTexts, movementActions, vehicleActions }, { bindKeyBar }, { TouchControls }, { ThirdPersonControllerManager }, { CameraSystem }, { MapSystem }, { buildMissions }, { gameClock }, { setupPopovers, setupCompactMenu }, { bindRadioBadge }, { CarRadio }, { missionClockTime }, { bindHudSize }] = await Promise.all([
  import('../../js/i18n.js'), import('../../js/actions.js'), import('../../js/game-actions.js'), import('../../js/hud-keybar.js'), import('../../js/touch-controls.js'), import('../../js/controllers.js'), import('../../js/cameras.js'),
  import('../../js/town-map.js'), import('../../js/missions.js'), import('../../js/game-clock.js'), import('../../js/hud-dialogs.js'), import('../../js/hud-radio.js'), import('../../js/car-radio.js'), import('../../js/mission-windows.js'), import('../../js/hud-size.js')
]);

await import('../../js/event-sets.js').catch((e) => errors.push(String(e.stack || e))); // (the WEF's people wear what the events' modules bring)

const NOTHING = () => undefined;
/** Something the missions talk to that is not there: what `own` has, else a function that does nothing */
const deaf = (own = {}) => new Proxy(own, { get: (o, k) => (k in o ? o[k] : typeof k === 'symbol' || k === 'then' ? undefined : NOTHING), has: () => true });

let missions = null; // (the manager, built below)
const scene = new THREE.Scene();
const cm = new ThirdPersonControllerManager(scene, []);
cm.freePhysics = () => cm.activeMode === 'car'; // (js/gta.js: the handbrake is there)
const surface = document.getElementById('canvas-container');
const cameraSystem = new CameraSystem(surface, cm);
bindHudSize();
const touchControls = new TouchControls(cm, { actions });
if (touch) { touchControls.touchSeen = true; touchControls.updateAvailability(); }
dressTexts({ actions, controllerManager: cm, setTextDress, getLanguage, translate: t });
const audio = deaf({ context: null, enabled: false, sources: deaf() });
const traffic = deaf({ cars: [], buses: [], bikes: [], quads: [], guests: [], bodies: [] });
const vbd = deaf({ bodies: [], buses: [] });
const radio = new CarRadio({ audio, mode: () => cm.activeMode, onChange: () => actions.notify() });
radio.start = NOTHING; // (no station is tuned in: its name and logo only)
actions.layer('movement', movementActions(cm));
actions.layer('vehicle', vehicleActions({ controllerManager: cm, actions, radio, honk: NOTHING }));
// (the way out and in, as js/gta.js offers it)
const useButton = touchControls.addTapButton({ className: 'touch-use', label: 'Get in', icon: '↗' });
actions.layer('gta', [{ id: 'use', keys: ['KeyF', 'KeyG'], pad: 'x', touch: false, when: () => !missions?.run && cm.activeMode !== 'person', kbd: () => (cm.activeMode === 'snowcat' ? ['G'] : ['F']), label: 'Get out', run: NOTHING }]);
actions.layer('look', [{ kind: 'hint', kbd: ['Drag'], label: 'Orbit', when: () => cm.activeMode !== 'helicopter' }]);
actions.subscribe(bindRadioBadge(document.getElementById('hud-radio'), radio));
setupCompactMenu({ closePopovers: setupPopovers() });
const mapSystem = new MapSystem({ controllerManager: cm, cameraSystem, trafficSystem: traffic, allBlocks: [], onTeleport: NOTHING, onToggle: NOTHING });
bindKeyBar(document.getElementById('hud-controls-hint'), actions)();

const NAMES = { person: 'On Foot', car: 'VW T3', snowcat: 'Snow groomer', helicopter: 'Rega H145', rhb: 'RhB', cyclist: 'Bike', cargobike: 'Cargo bike' };
let panel = null;
const set = (id, text) => { const e = document.getElementById(id); if (e && e.textContent !== text) setLocalizedText(e, text); };
function renderCluster() {
  const v = panel && (!panel.mode || panel.mode === cm.activeMode) ? panel : null, e = cm.getActiveEntity();
  set('hud-active-mode', v?.label || e.label || NAMES[cm.activeMode] || '');
  const speed = v?.speed === false ? null : typeof v?.speed === 'function' ? v.speed() : Math.abs(e.speed || 0);
  for (const n of document.querySelectorAll('#hud-cluster .gauge-speed, #hud-cluster .gauge-meter')) n.style.display = speed === null ? 'none' : '';
  if (speed !== null) set('hud-speed', String(Math.round((speed || 0) * 3.6)));
  set('hud-altitude', String(Math.round((e.position.y || 0) + 1558)));
  set('hud-clock-time', gameClock.text);
  document.getElementById('camera-switch').style.display = v?.camera === false ? 'none' : '';
}
function selectMode(mode) {
  cm.setMode(mode);
  touchControls.setMode(cm.activeMode);
  document.body.dataset.mode = cm.activeMode;
  touchControls.setTapButton(useButton, cm.activeMode === 'person' ? null : 'Get out', '↙');
  actions.notify();
}
const errorsSeen = new Set();
const once = (error) => { const text = String(error?.stack || error); if (!errorsSeen.has(text.slice(0, 200))) { errorsSeen.add(text.slice(0, 200)); errors.push(text); } };
const warn = console.warn;
console.warn = (...list) => { const e = list.find((x) => x instanceof Error); if (e) once(e); warn(...list); };

const search = new URLSearchParams(location.search);
history.replaceState(null, '', `${location.pathname}?hudlab`); // (js/missions.js would start the mission by itself)
missions = buildMissions(scene, {
  controllerManager: cm, cameraSystem, selectMode, setVehiclePanel: (spec) => { panel = spec; renderCluster(); },
  holdClock: (def, night) => { gameClock.hold(missionClockTime(def, night, gameClock.total), def.season || null); gameClock.takeJump(); },
  releaseClock: NOTHING, mixWeather: NOTHING, strike: NOTHING,
  fastForward: deaf({ behindVeil: (fn) => { fn(); } }),
  teleportXZ: (x, z, heading = Math.PI) => { const at = cm.teleportActiveTo(x, z, heading); cameraSystem.resetForTeleport(); return at; },
  savePlayerState: NOTHING, audio, trafficBodies: [], traffic, vbd, world: null, mapSystem, actions,
  rhb: deaf({ trains: [], bodies: [] }), eventWorld: deaf({ due: () => false, sets: new Map() })
});
bindKeyboard(actions, { blocked: () => !!missions.listOpen || missions.run?.phase === 'intro' });
history.replaceState(null, '', `${location.pathname}?${search}`);

// --- Time ----------------------------------------------------------------------------------------------------------------
let elapsed = 0, stopped = false;
function frame(dt) {
  elapsed += dt;
  try { cm.update(dt, elapsed); } catch (e) { once(e); }
  try { cameraSystem.update(dt, elapsed); cameraSystem.camera.updateMatrixWorld(); } catch (e) { once(e); }
  try { missions.update(dt, cm, cameraSystem); } catch (e) { once(e); }
}
let last = performance.now();
function tick(now) {
  if (!stopped) frame(Math.min(0.05, Math.max(0.001, (now - last) / 1000)));
  last = now;
  try { mapSystem.update(); } catch (e) { once(e); }
  renderCluster();
  requestAnimationFrame(tick);
}

// The autopilot: towards the step's target with the game's own keys, the action key now and then
const held = new Set();
const key = (code, down) => {
  if (down === held.has(code)) return;
  if (down) held.add(code); else held.delete(code);
  window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Space' ? ' ' : code.replace(/^Key/, '').toLowerCase(), bubbles: true, cancelable: true }));
};
const release = () => { for (const code of [...held]) key(code, false); };
const tap = (code) => { key(code, true); key(code, false); };
const NEEDS = 1 / 30;
function fly(n) {
  const run = missions.run, target = run?.group && run.marker?.visible ? run.marker.position : null, e = cm.getActiveEntity();
  if (target) {
    let rel = Math.atan2(target.x - e.position.x, target.z - e.position.z) - (e.heading || 0);
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const near = Math.hypot(target.x - e.position.x, target.z - e.position.z) < 2;
    key('KeyA', rel > 0.08); key('KeyD', rel < -0.08); key('KeyW', !near && Math.abs(rel) < 1.4);
  } else { key('KeyA', false); key('KeyD', false); key('KeyW', n % 90 < 60); }
  if (n % 45 === 20) key('Space', true);
  if (n % 45 === 40) key('Space', false);
}
/** So many seconds of the game at once; `pilot`: the autopilot drives */
function play(seconds, pilot = true) {
  const n = Math.round(seconds / NEEDS);
  for (let i = 0; i < n && missions.run?.phase !== 'done'; i++) { if (pilot) fly(i); frame(NEEDS); }
  release();
  renderCluster();
}
/** The briefing's Start */
function begin() {
  if (missions.run?.phase !== 'intro') return;
  tap('Enter');
  if (missions.run?.phase === 'intro') missions.run.start?.();
  for (let i = 0; i < 40 && ['intro', 'loading'].includes(missions.run?.phase); i++) frame(NEEDS);
}
/** At the n-th step: the ones before it answer "done" */
function step(n) {
  const run = missions.run;
  if (!run) return;
  for (let guard = 0; run.index < n && guard < 400; guard++) {
    const o = run.def.objectives[run.index], check = o.check;
    o.check = (ctx, state) => ({ ...(check(ctx, state) || {}), done: true });
    if (run.phase === 'ready') { key('KeyW', true); frame(NEEDS); key('KeyW', false); }
    try { frame(NEEDS); } finally { o.check = check; }
  }
}

if (Q.get('mode')) selectMode(Q.get('mode')); else selectMode('person');
if (Q.get('mission')) {
  missions.start(Q.get('mission'), { night: flag('night') });
  history.replaceState(null, '', `${location.pathname}?${search}`);
  if (Q.get('at') !== 'intro') {
    begin();
    if (Q.get('step')) step(+Q.get('step'));
    play(+(Q.get('play') ?? 4));
  }
}
if (flag('zones')) document.body.classList.add('lab-zones');
const { report } = await import('./check.mjs');
globalThis.__hudLab = { play, step, begin, mode: selectMode, stop: (on = true) => { stopped = on; }, get run() { return missions.run; }, missions, cm, actions, touchControls, mapSystem, cameraSystem, gameClock, errors, touch, safe, report: (area = safe()) => report({ touch, safe: area, errors, run: missions.run }), ready: false };
requestAnimationFrame(tick);
await document.fonts.ready;
await new Promise((r) => setTimeout(r, 350)); // (the panels have risen in)
globalThis.__hudLab.ready = true;
parent?.postMessage?.({ hudlab: location.search, errors: errors.length }, '*');
