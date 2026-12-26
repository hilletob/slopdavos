import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { Cast, Poser, fewer, waveElbow, waveTarget } from './mission-people.js';
import { VENUES } from './missions-fun.js';
import { live, num, rescueHud, styleOnce } from './missions-blaulicht.js';
import { chime, tone } from './police-kit.js';
import { rinkSound } from './missions-ice.js';
import { msg } from './messages.js';
import { t as tr } from './i18n.js';
import { el } from './dom.js';
import { place, setText } from './hud-kit.js';
import { DroneSky, SKY, sky } from './drone-show.js';
import { DESK } from './drone-show-data.js';
import { pond } from './event-august.js';
import { FINALE, PLACE, RHYTHM, SHOW, bend, calls, exchange, flies, nextGust, sharpness, standing, stepShow } from './missions-data-drones.js';

// js/missions-drones.js
// The runtime of the drone show's desk (js/missions-data-drones.js has the rules, js/drone-show.js the drones, js/event-august.js
// the place): one feature, `drohnenshow`. The player stands behind the desk by the Seehofseeli, the hands on it; the camera
// looks over his shoulder at the sky above the pond and leans a little after the figures. The music is the Bolgenschanze's DJ
// (js/missions-fun.js), the clock is the music's, and the figures come with it by themselves. On the screen: the wind with its
// ring on the left (a stick for the thumb, too), the six groups' batteries on the right, each a button.
// (hud-kit)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _to = new THREE.Vector3();
const KEYS = { Digit1: 0, Numpad1: 0, Digit2: 1, Numpad2: 1, Digit3: 2, Numpad3: 2, Digit4: 3, Numpad4: 3, Digit5: 4, Numpad5: 4, Digit6: 5, Numpad6: 5 };

// (the desk lies in the dock: the wind under the left thumb, the batteries under the right one)
const CSS = `
.drs { display: flex; align-items: end; justify-content: center; gap: 120px; font-size: var(--t-2); font-weight: 600; line-height: 1.2; user-select: none; -webkit-user-select: none; }
.drs-wind { flex: none; position: relative; width: 168px; height: 168px; border-radius: 50%; background: var(--glass-strong); box-shadow: inset 0 0 0 1px var(--glass-border); pointer-events: auto; touch-action: none; } .drs-wind::before { content: ''; position: absolute; inset: 38%; border-radius: 50%; background: color-mix(in srgb, var(--ok) 34%, transparent); }
.drs-wind u { position: absolute; left: 50%; top: 50%; width: 20px; height: 20px; margin: -10px; border-radius: 50%; background: var(--ok); } .drs-wind s { position: absolute; left: 50%; top: 50%; width: 46%; height: 4px; margin-top: -2px; border-radius: 3px; color: var(--info); background: currentColor; transform-origin: left; } .drs-wind s::after { content: ''; position: absolute; right: -5px; top: -4.5px; border-left: 10px solid currentColor; border-top: 6.5px solid transparent; border-bottom: 6.5px solid transparent; } .drs-wind s.is-next { color: var(--warn); opacity: 0.75; } .drs-wind [hidden] { display: none; }
.drs-wind small { position: absolute; left: 0; right: 0; top: 13%; text-align: center; white-space: nowrap; font-size: var(--t-1); color: var(--text-2); } .drs-wind small.is-gust { color: var(--warn); font-weight: 700; }
.drs-pack { display: grid; grid-template-columns: repeat(3, 68px); gap: 8px; }
.drs-cell { position: relative; height: 66px; padding: 0; border-radius: var(--r-ctl); overflow: hidden; background: var(--glass-strong); box-shadow: inset 0 0 0 1px var(--glass-border); pointer-events: auto; touch-action: none; }
.drs-cell > i { position: absolute; inset: 0; transform-origin: bottom; background: color-mix(in srgb, var(--ok) 62%, transparent); } .drs-cell kbd { position: absolute; left: 5px; top: 5px; } .drs-cell > span { position: relative; font-size: var(--t-3); font-weight: 700; }
.drs-cell.is-mid > i { background: color-mix(in srgb, var(--taxi) 62%, transparent); } .drs-cell.is-low { box-shadow: inset 0 0 0 3px var(--bad); animation: hud-low 0.4s infinite alternate; } .drs-cell.is-low > i { background: var(--bad); }
.drs-cell.is-out { box-shadow: inset 0 0 0 3px var(--bad); background: color-mix(in srgb, var(--bad) 55%, var(--glass-strong)); animation: hud-low 0.4s infinite alternate; } .drs-cell.is-away { opacity: 0.4; }
.is-compact .drs { width: 100%; justify-content: space-between; gap: 10px; } .is-compact .drs-wind { width: 136px; height: 136px; } .is-compact .drs-pack { grid-template-columns: repeat(3, minmax(50px, 64px)); } .is-compact .drs-cell { height: 62px; } .is-compact .drs-cell kbd { display: none; }
.is-compact.is-short .drs { width: calc(100vw - 110px); }
`;

const drohnenshow = {
  setup(run) {
    styleOnce('drones-css', CSS);
    const cm = run.hooks.controllerManager, w = run.drs = { t: 0, t0: null, band: null, hand: 0, joy: 0, stick: { x: 0, y: 0 }, thumb: null, lean: new THREE.Vector3(), last: 0 };
    sky.taken = run;
    w.air = new DroneSky({ pond: pond() });
    run.group.add(w.air.group);
    run.cleanups.push(() => { if (sky.taken === run) sky.taken = null; w.air.dispose(); w.band?.dispose(); w.band = null; });
    // the player's hands on the desk
    const rig = cm.entities.person.rig;
    w.arms = Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) });
    w.pose = (dt, p) => drohnenshow.pose(run, dt, p, cm);
    cm.personPoser = w.pose;
    run.cleanups.push(() => { if (cm.personPoser === w.pose) cm.personPoser = null; });
    // who is with him: the one who had the raclette, and three who cannot wait
    const cast = w.cast = new Cast(run, 4), few = fewer(), sn = Math.sin(DESK.yaw), cs = Math.cos(DESK.yaw);
    w.people = [['m04', 'greenJacket', 2.1, -0.9, 0.3, 1], ['f01', 'own', -4.3, -0.5, 0.2, 0.97], ['f02', 'own', 3, -0.2, -0.2, 0.7], ['m02', 'own', -5, 0.3, 0.2, 0.74]].map(([model, outfit, x, z, yaw, tall], i) => {
      const f = cast.add({ model: few && model[0] === 'f' ? 'f04' : model, outfit, seed: 0.2 + i * 0.21, female: model[0] === 'f', tall });
      return { f, x: DESK.x + x * cs + z * sn, z: DESK.z - x * sn + z * cs, yaw: DESK.yaw + yaw, i };
    });
    // the display
    w.hud = rescueHud(run, [{ id: 'sharp', label: 'The figure', tone: 'ok' }], { mult: false });
    const H = w.H = { root: place('dock', el('div', 'drs'), 'choice'), wind: el('div', 'drs-wind'), dot: el('u'), arrow: el('s'), next: el('s', 'is-next'), gust: el('small'), pack: el('div', 'drs-pack'), cells: [] };
    H.wind.append(H.arrow, H.next, H.dot, H.gust);
    for (let i = 0; i < 6; i++) {
      const c = el('button', 'drs-cell'), f = el('i'), n = el('span'); c.type = 'button';
      c.append(f, el('kbd', null, String(i + 1)), n); H.pack.append(c); H.cells.push({ c, f, n, key: '' });
      c.addEventListener('pointerdown', (e) => { e.preventDefault(); drohnenshow.swap(run, i); });
    }
    H.root.append(H.wind, H.pack); H.root.hidden = true;
    run.cleanups.push(() => H.root.remove());
    // the thumb on the wind
    const move = (e) => { const r = H.wind.getBoundingClientRect(), k = r.width * 0.36, x = (e.clientX - r.left - r.width / 2) / k, y = -(e.clientY - r.top - r.height / 2) / k, d = Math.max(1, Math.hypot(x, y)); w.thumb.x = x / d; w.thumb.y = y / d; };
    H.wind.addEventListener('pointerdown', (e) => { e.preventDefault(); H.wind.setPointerCapture?.(e.pointerId); w.thumb = { id: e.pointerId, x: 0, y: 0 }; move(e); });
    H.wind.addEventListener('pointermove', (e) => { if (w.thumb?.id === e.pointerId) move(e); });
    for (const k of ['pointerup', 'pointercancel']) H.wind.addEventListener(k, (e) => { if (w.thumb?.id === e.pointerId) w.thumb = null; });
    run.button('up', null); run.button('use', null);
    run.actions([{ id: 'drs-swap', role: 'act', label: 'Fresh battery for the weakest group', keys: ['KeyE'], kbd: ['E'], pad: 'a', keyboard: false, touch: false, run: () => drohnenshow.swap(run) }], { replace: true });
    run.vehiclePanel({ mode: 'person', label: 'At the desk', speed: false, camera: false });
    run.hints([[['W', 'A', 'S', 'D'], 'hold against the wind']]);
  },
  reset(run) {
    const w = run.drs;
    w.t0 = null; w.band?.dispose(); w.band = null; w.thumb = null; w.joy = 0; w.hand = 0; w.last = 0;
    w.air.fleet.land(true); w.hud.clear(); w.hud.root.hidden = true; w.H.root.hidden = true;
    for (const c of w.H.cells) c.key = '';
    for (const q of w.people) { q.f.place(q.x, q.z, q.yaw, (x, z) => groundHeight(x, z)); q.f.shown = true; }
    run.hooks.actions?.notify();
  },
  teardown(run) { if (sky.taken === run) sky.taken = null; },
  ownControls: (run) => run.phase !== 'intro' && !!run.state?.game && !run.state.game.done,
  /** The song's time as one hears it, at `stamp` (an event's) */
  time(run, stamp = performance.now()) { const w = run.drs; return w.t0 === null ? -9 : (stamp - w.t0) / 1000 - (w.band?.latency || 0) - (w.band?.live ? 0.05 : 0); },
  key(run, e) {
    const g = run.state?.game;
    if (run.phase === 'intro' || !g || g.done) return;
    const i = KEYS[e.code];
    if (i === undefined && e.code !== 'KeyE' && e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) drohnenshow.swap(run, i ?? null);
  },
  /** A fresh battery for group `k` (null: the weakest) */
  swap(run, k = null) { const g = run.state?.game; if (g && live(run) && exchange(g, k)) run.drs.hand = 1; },
  update(run, _ctx, dt, cm) {
    // the player stands at the desk: what would move him, holds against the wind instead
    const w = run.drs, g = run.state?.game, p = cm.entities.person, k = cm.keys;
    if (!g || cm.activeMode !== 'person') return;
    const x = w.thumb ? w.thumb.x : num(k.right) - num(k.left), y = w.thumb ? w.thumb.y : num(k.forward) - num(k.backward), e = Math.min(1, dt * 14);
    w.stick.x += (clamp(x, -1, 1) - w.stick.x) * e; w.stick.y += (clamp(y, -1, 1) - w.stick.y) * e;
    drohnenshow.pin(p);
    if (!live(run) || g.done) return;
    // the song: it starts with the first frame; a pause (another tab) does not run on
    const now = performance.now();
    w.band ??= VENUES.bolgen.band(run.hooks.audio, RHYTHM);
    if (w.t0 === null) { w.t0 = now + 900; if (run.phase === 'ready') { run.phase = 'running'; run.startedAt = run.gameClock; run.ui.panel.dataset.phase = 'running'; } } // (the stopwatch is the song's)
    else if (now - w.last > 400) { w.t0 += now - w.last; w.band.ctxStart = null; }
    w.last = now;
    if (now > w.t0 - 200) w.band.pump((now - w.t0) / 1000);
    stepShow(g, drohnenshow.time(run), w.stick);
    for (const q of g.events.splice(0)) drohnenshow.event(run, g, q);
  },
  pin(p) { p.position.x = PLACE.x; p.position.z = PLACE.z; p.position.y = Math.min(p.position.y, groundHeight(PLACE.x, PLACE.z) + 0.1); p.heading = PLACE.heading; p.speed = 0; if ('vy' in p) p.vy = 0; },
  /** The controllers' personPoser: standing, the left hand on the wind's stick, the right one on the keys */
  pose(run, dt, p, cm) {
    const w = run.drs, sn = Math.sin(DESK.yaw), cs = Math.cos(DESK.yaw), y = groundHeight(DESK.x, DESK.z) + 1.03;
    p.rig.update(dt, p.position.x, p.position.z, p.heading, (c, x, z, near) => c.getGroundHeight(x, z, 'person', near), cm, 0);
    if (!run.state?.game || Math.hypot(p.position.x - PLACE.x, p.position.z - PLACE.z) > 0.6) return;
    const at = (v, x, h, z) => v.set(DESK.x + x * cs + z * sn, h, DESK.z - x * sn + z * cs), s = w.stick;
    w.arms.reach(0, at(_a, 0.3 - s.x * 0.07, y + 0.05, -0.27 + s.y * 0.07), _b.set(cs * 0.8, -1, -sn * 0.8), 1);
    w.arms.reach(1, at(_a, -0.28, y + 0.14 * Math.sin(Math.min(1, w.hand) * Math.PI), -0.27), _b.set(-cs * 0.8, -1, sn * 0.8), 1);
  },
  after(run, ctx, dt, cm) {
    const w = run.drs, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt; w.hand = Math.max(0, w.hand - dt * 5); w.joy = Math.max(g.joy, w.joy - dt * 0.5);
    if (cm.activeMode === 'person' && !g.done) drohnenshow.pin(cm.entities.person);
    // the drones, bent as far as the wind has its way
    const f = w.air.fleet, b = bend(g), d = Math.hypot(g.off.x, g.off.y) || 1;
    g.packs.forEach((c, k) => { f.packs[k] = flies(g, k) ? c : 0; });
    if (g.done && f.id && standing(g)) f.land(false, 7);
    f.step(dt, { wind: [g.off.x / d * b, g.off.y / d * b], tremble: 1, flash: g.flash });
    w.air.draw(ctx.camera, 0.8);
    // those at the desk: they look up, throw up their arms when something succeeds
    for (const q of w.people) {
      const y = groundHeight(q.x, q.z);
      q.f.step(dt, q.x, q.z, q.yaw, (x, z) => groundHeight(x, z)); q.f.look(dt, _to.set(SKY.x, SKY.y, SKY.z));
      const k = clamp(w.joy * 1.6 - q.i * 0.12, 0, 1);
      if (k > 0.05) for (const s of q.i % 2 ? [0, 1] : [1]) q.f.reach(s, waveTarget(_a, q.f, y, w.t * 1.4 + q.i), waveElbow(_b, q.f, s), k);
      const u = q.f.mesh.material.userData.lit; if (u) u.value = 0.25;
    }
    w.cast.flush();
    if (run.phase === 'intro') return;
    drohnenshow.look(run, g, ctx.camera, dt);
    const on = !g.done;
    if (w.H.root.hidden === on) { w.H.root.hidden = !on; w.hud.root.hidden = !on; }
    if (on) drohnenshow.draw(run, g, dt);
  },
  /** Behind the player, up at the sky over the pond; it leans after the wind and the figure's flight */
  look(run, g, camera, dt) {
    const w = run.drs, sn = Math.sin(DESK.yaw), cs = Math.cos(DESK.yaw), tall = camera.aspect < 0.8, back = tall ? 6.2 : 3.5, side = tall ? 0.7 : 1.5, y = groundHeight(PLACE.x, PLACE.z), e = Math.min(1, dt * 2.2);
    w.lean.x += (g.off.x * 7 - w.lean.x) * e; w.lean.y += (g.off.y * 4 + g.flash * 1.5 - w.lean.y) * e;
    camera.position.set(PLACE.x - sn * back - cs * side, y + 1.55, PLACE.z - cs * back + sn * side);
    // (the player to the left between the wind and the cards, the figures above the middle, under the points)
    w.air.size = tall ? 0.68 : 1; // (a phone held upright: the widest figures still fit)
    const low = tall ? 14 : innerHeight < 520 ? 3 : 17; // (a phone on its side: the points and the clock take the top)
    camera.lookAt(SKY.x - cs * w.lean.x, SKY.y - low + w.lean.y, SKY.z + sn * w.lean.x);
    camera.updateMatrixWorld();
  },
  event(run, g, e) {
    const w = run.drs, S = (x, c = '', s = 1.4) => w.hud.flash(x, c, s);
    if (e.kind === 'figure') { w.air.fleet.go(e.id, g.took, 1); if (sharpness(g) > 0.8) w.band?.cheer(0.5); }
    else if (e.kind === 'saved') { S(`+${e.points}`, 'is-good', 0.8); tone(run, [[620, 0, 0.07], [930, 0.07, 0.1]], { type: 'sine', level: 0.05 }); }
    else if (e.kind === 'back') { S('Up again with a fresh battery', '', 1.2); tone(run, [[520, 0, 0.1]], { type: 'sine', level: 0.05 }); }
    else if (e.kind === 'early') { S('Too early: the group lands for nothing', 'is-bad', 1.4); chime(run, false); }
    else if (e.kind === 'low') tone(run, [[880, 0, 0.07], [880, 0.12, 0.07]], { type: 'square', level: 0.03 });
    else if (e.kind === 'empty') { S('Empty: a gap in the figure', 'is-bad', 1.6); chime(run, false); }
    else if (e.kind === 'blown') S('The wind has torn it apart', 'is-bad', 1.4);
    else if (e.kind === 'finale') { w.air.fleet.go('finale', g.took, 1); S('The finale', 'is-gold', 2.4); w.band?.cheer(1); rinkSound(run, 'cheer', 0.3); }
    else if (e.kind === 'done') w.band?.cheer(1.5);
  },
  draw(run, g, dt) {
    const w = run.drs, H = w.H, q = sharpness(g);
    w.hud.update(dt, { points: g.points, rows: { sharp: { f: g.fig ? q * (standing(g) ? 1 : 0.4) : 0, tone: q > 0.75 ? 'ok' : q > 0.45 ? 'gold' : 'bad', low: standing(g) && q < 0.45, text: `${Math.round(q * 100)} %` } } });
    // the wind: what blows, what is coming, the dot
    const R = H.wind.clientWidth * 0.43 || 60, blow = Math.hypot(g.wind.x, g.wind.y), next = nextGust(g), d = Math.hypot(g.off.x, g.off.y), turn = (x, y) => `rotate(${Math.atan2(-y, x).toFixed(3)}rad)`;
    H.dot.style.transform = `translate(${(g.off.x * R).toFixed(1)}px, ${(-g.off.y * R).toFixed(1)}px)`; const c = `var(--${d < SHOW.ring ? 'ok' : d < 0.6 ? 'taxi' : 'bad'})`; if (H.colour !== c) { H.colour = c; H.dot.style.background = c; }
    H.arrow.style.transform = `${turn(g.wind.x, g.wind.y)} scaleX(${clamp(blow, 0.12, 1).toFixed(2)})`; H.arrow.style.opacity = clamp(blow * 1.6, 0.2, 1).toFixed(2);
    const soon = !!next && next.in > 0; H.next.hidden = !soon; if (soon) H.next.style.transform = `${turn(next.x, next.y)} scaleX(0.95)`;
    const say = soon ? 'A gust is coming' : blow > 0.4 ? 'A gust!' : 'Wind'; if (H.say !== say) { H.say = say; H.gust.textContent = tr(say); H.gust.classList.toggle('is-gust', say !== 'Wind'); }
    // the batteries: what blinks, wants a tap
    H.cells.forEach((q2, i) => {
      const v = g.packs[i], call = calls(g, i), key = g.away[i] > 0 ? 'is-away' : v <= 0 ? 'is-out' : call ? 'is-low' : v < 0.5 ? 'is-mid' : '';
      if (q2.key !== key) { q2.key = key; q2.c.className = `drs-cell ${key}`; }
      q2.f.style.transform = `scaleY(${v.toFixed(2)})`; setText(q2.n, call ? tr(msg('Swap', 'Akku')) : `${Math.round(v * 100)} %`);
    });
  }
};

export const DRONES_FEATURES = { drohnenshow };
export { FINALE };
