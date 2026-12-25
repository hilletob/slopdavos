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
import { DESK, FIGURES, figurePoints } from './drone-show-data.js';
import { pond } from './event-august.js';
import { ACCENTS, FINALE, PLACE, RHYTHM, SHOW, barTime, bend, flash, freshness, launch, mark, nextGust, sharpness, standing, stepShow } from './missions-data-drones.js';

// js/missions-drones.js
// The runtime of the drone show's desk (js/missions-data-drones.js has the rules, js/drone-show.js the drones, js/event-august.js
// the place): one feature, `drohnenshow`. The player stands behind the desk by the Seehofseeli, the hands on it; the camera
// looks over his shoulder at the sky above the pond and leans a little after the figures. The music is the Bolgenschanze's DJ
// (js/missions-fun.js), the clock is the music's. On the screen: the bar with its four beats, the three figures that lie
// ready, the wind with its ring (a stick for the thumb, too) and the batteries.
// (hud-kit)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _to = new THREE.Vector3();
const KEYS = { Digit1: 0, Numpad1: 0, Digit2: 1, Numpad2: 1, Digit3: 2, Numpad3: 2 };

// (the desk lies in the dock: the wind at the left thumb, the beat over the cards at the right one, the batteries between)
const CSS = `
.drs { display: grid; grid-template: 'wind mid pack' auto / 150px 460px 160px; align-items: end; gap: 16px; font-size: var(--t-2); font-weight: 600; line-height: 1.2; user-select: none; -webkit-user-select: none; }
.drs-mid { grid-area: mid; } .drs-mid > [hidden] { display: none !important; } .drs-bar, .drs-card, .drs-pack { background: var(--glass-strong); box-shadow: inset 0 0 0 1px var(--glass-border); }
.drs-bar { position: relative; height: 24px; margin-bottom: 8px; border-radius: 8px; overflow: hidden; } .drs-one { position: absolute; top: 0; bottom: 0; left: 50%; width: 16.6%; margin-left: -8.3%; background: color-mix(in srgb, var(--ok) 40%, transparent); }
.drs-n { position: absolute; top: 4px; bottom: 4px; left: 0; width: 7px; margin-left: -3.5px; border-radius: 4px; background: var(--text-2); will-change: transform; } .drs-n.is-one { background: #fff; } .drs-n.is-phrase { background: var(--taxi); } .drs-n.is-flash { background: var(--bad); width: 12px; margin-left: -6px; }
.drs-bar.is-hit { box-shadow: inset 0 0 0 2px var(--taxi); } .drs-bar.is-off { box-shadow: inset 0 0 0 2px var(--bad); }
.drs-cards { display: flex; gap: 8px; } .drs-card { position: relative; flex: 1; min-width: 0; height: 92px; padding: 0; border-radius: var(--r-ctl); pointer-events: auto; touch-action: none; transition: transform 0.08s; } .drs-card:active { transform: scale(0.95); } .drs-card.is-wait { opacity: 0.45; } .drs-card.is-wish { box-shadow: inset 0 0 0 2px var(--taxi); }
.drs-card canvas { position: absolute; left: 50%; top: 5px; width: 85px; height: 60px; margin-left: -42px; } .drs-card span { position: absolute; left: 4px; right: 4px; bottom: 7px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.drs-card kbd { position: absolute; left: 6px; top: 6px; } .drs-card em { position: absolute; right: 7px; top: 6px; font-size: var(--t-1); font-style: normal; color: var(--taxi); } .drs-card i { position: absolute; right: 7px; top: 20px; font-size: var(--t-1); font-weight: 700; font-style: normal; color: var(--text-2); }
.drs-flash { width: 100%; height: 92px; border-radius: var(--r-ctl); background: var(--taxi); color: var(--taxi-ink); font-size: var(--t-5); font-weight: 750; pointer-events: auto; touch-action: none; } .drs-flash:active { background: #fff; }
.drs-wind { grid-area: wind; position: relative; width: 150px; height: 150px; border-radius: 50%; background: var(--glass-strong); box-shadow: inset 0 0 0 1px var(--glass-border); pointer-events: auto; touch-action: none; } .drs-wind::before { content: ''; position: absolute; inset: 38%; border-radius: 50%; background: color-mix(in srgb, var(--ok) 34%, transparent); }
.drs-wind u { position: absolute; left: 50%; top: 50%; width: 20px; height: 20px; margin: -10px; border-radius: 50%; background: var(--ok); } .drs-wind s { position: absolute; left: 50%; top: 50%; width: 46%; height: 4px; margin-top: -2px; border-radius: 3px; color: var(--info); background: currentColor; transform-origin: left; } .drs-wind s::after { content: ''; position: absolute; right: -5px; top: -4.5px; border-left: 10px solid currentColor; border-top: 6.5px solid transparent; border-bottom: 6.5px solid transparent; } .drs-wind s.is-next { color: var(--warn); opacity: 0.75; } .drs-wind [hidden] { display: none; }
.drs-wind small { position: absolute; left: 0; right: 0; top: 13%; text-align: center; white-space: nowrap; font-size: var(--t-1); color: var(--text-2); } .drs-wind small.is-gust { color: var(--warn); font-weight: 700; }
.drs-pack { grid-area: pack; padding: 8px 10px; border-radius: var(--r-ctl); font-size: var(--t-1); text-align: left; pointer-events: auto; touch-action: none; } .drs-pack p { margin: 0; display: flex; justify-content: space-between; } .drs-pack p b { font-weight: 700; } .drs-pack.is-call { box-shadow: inset 0 0 0 2px var(--bad); }
.drs-cells { display: flex; gap: 5px; height: 42px; margin: 7px 0; } .drs-cells div { flex: 1; position: relative; border-radius: 4px; background: var(--well); overflow: hidden; } .drs-cells div > i { position: absolute; inset: 0; transform-origin: bottom; background: var(--ok); } .drs-cells .is-mid > i { background: var(--taxi); } .drs-cells .is-low { animation: hud-low 0.5s infinite alternate; } .drs-cells .is-low > i { background: var(--bad); } .drs-cells .is-out { background: color-mix(in srgb, var(--bad) 40%, transparent); } .drs-cells .is-mark { box-shadow: 0 0 0 2px var(--info); }
.is-compact .drs { width: 100%; grid-template: 'wind pack' auto 'mid mid' auto / 1fr 132px; gap: 8px; } .is-compact .drs-wind { width: 116px; height: 116px; } .is-compact .drs-card, .is-compact .drs-flash { height: 78px; } .is-compact .drs-card canvas { width: 68px; height: 48px; margin-left: -34px; } .is-compact .drs-card span { font-size: var(--t-1); } .is-compact .drs-card kbd { display: none; } .is-compact .drs-cells { height: 30px; margin: 5px 0; }
.is-compact.is-short .drs { width: calc(100vw - 120px); grid-template: 'wind pack mid' auto / 116px 116px 300px; justify-content: space-between; }
`;

/** A figure as the dots it is made of, for its card */
function preview(canvas, id) {
  const g = canvas.getContext('2d'), F = figurePoints(id, 130), W = canvas.width, H = canvas.height, k = W / 72;
  g.clearRect(0, 0, W, H);
  for (let i = 0; i < F.n; i++) { if (F.cell && FIGURES[id].lamp(0, F.cell[i], F.n)[0] < 0.5) continue; const c = [0, 1, 2].map((q) => Math.round(255 * F.col[i * 3 + q] ** (1 / 2.2))); g.fillStyle = `rgb(${c})`; g.beginPath(); g.arc(W / 2 + F.pos[i * 3] * k, H / 2 - F.pos[i * 3 + 1] * k, 1.9, 0, 7); g.fill(); }
}
const named = (id) => tr(msg(FIGURES[id].name, FIGURES[id].de));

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
    w.hud = rescueHud(run, [{ id: 'sharp', label: 'The figure', tone: 'ok' }]);
    const H = w.H = { root: place('dock', el('div', 'drs'), 'choice'), mid: el('div', 'drs-mid'), bar: el('div', 'drs-bar'), notes: [], cards: [], row: el('div', 'drs-cards'), flash: el('button', 'drs-flash', tr('FLASH')), wind: el('div', 'drs-wind'), dot: el('u'), arrow: el('s'), next: el('s', 'is-next'), gust: el('small'), pack: el('button', 'drs-pack'), cells: [], spare: el('b'), swap: el('span') };
    H.bar.append(el('div', 'drs-one'));
    for (let i = 0; i < 14; i++) { const n = el('div', 'drs-n'); n.hidden = true; H.bar.append(n); H.notes.push(n); }
    for (let i = 0; i < 3; i++) {
      const c = el('button', 'drs-card'), v = el('canvas'), n = el('span'), worth = el('em'), again = el('i'); v.width = 176; v.height = 124; c.type = 'button';
      c.append(v, el('kbd', null, String(i + 1)), worth, again, n); H.row.append(c); H.cards.push({ c, v, n, worth, again, id: '' });
      c.addEventListener('pointerdown', (e) => { e.preventDefault(); drohnenshow.send(run, i, e.timeStamp); });
    }
    H.flash.type = H.pack.type = 'button'; H.flash.hidden = true;
    H.flash.addEventListener('pointerdown', (e) => { e.preventDefault(); drohnenshow.flash(run, e.timeStamp); });
    H.pack.addEventListener('pointerdown', (e) => { e.preventDefault(); drohnenshow.mark(run); });
    H.mid.append(H.bar, H.row, H.flash);
    H.wind.append(H.arrow, H.next, H.dot, H.gust);
    const cells = el('div', 'drs-cells'); for (let i = 0; i < 6; i++) { const c = el('div'), f = el('i'); c.append(f); cells.append(c); H.cells.push({ c, f }); }
    const head = el('p'), foot = el('p'); head.append(el('span', null, tr('Batteries')), H.spare); foot.append(H.swap); H.pack.append(head, cells, foot);
    H.root.append(H.wind, H.mid, H.pack); H.root.hidden = true;
    run.cleanups.push(() => H.root.remove());
    // the thumb on the wind
    const move = (e) => { const r = H.wind.getBoundingClientRect(), k = r.width * 0.36, x = (e.clientX - r.left - r.width / 2) / k, y = -(e.clientY - r.top - r.height / 2) / k, d = Math.max(1, Math.hypot(x, y)); w.thumb.x = x / d; w.thumb.y = y / d; };
    H.wind.addEventListener('pointerdown', (e) => { e.preventDefault(); H.wind.setPointerCapture?.(e.pointerId); w.thumb = { id: e.pointerId, x: 0, y: 0 }; move(e); });
    H.wind.addEventListener('pointermove', (e) => { if (w.thumb?.id === e.pointerId) move(e); });
    for (const k of ['pointerup', 'pointercancel']) H.wind.addEventListener(k, (e) => { if (w.thumb?.id === e.pointerId) w.thumb = null; });
    run.button('up', null); run.button('use', null);
    const playing = () => !run.state?.game?.finale, no = { keyboard: false, touch: false };
    run.actions([
      { id: 'drs-1', label: 'Send off a figure', keys: ['Digit1'], kbd: ['1', '2', '3'], pad: 'x', ...no, when: playing, run: () => drohnenshow.send(run, 0) }, { id: 'drs-2', label: 'The second figure', keys: ['Digit2'], hint: false, pad: 'a', ...no, when: playing, run: () => drohnenshow.send(run, 1) }, { id: 'drs-3', label: 'The third figure', keys: ['Digit3'], hint: false, pad: 'b', ...no, when: playing, run: () => drohnenshow.send(run, 2) },
      { id: 'drs-swap', label: 'Exchange batteries', keys: ['KeyE'], kbd: ['E'], pad: 'y', ...no, when: playing, run: () => drohnenshow.mark(run) },
      { id: 'drs-flash', role: 'act', label: 'Flash', ...no, when: () => !playing(), run: () => drohnenshow.flash(run) }
    ], { replace: true });
    run.vehiclePanel({ mode: 'person', label: 'At the desk', speed: false, camera: false });
    run.hints([[['W', 'A', 'S', 'D'], 'hold against the wind']]);
  },
  reset(run) {
    const w = run.drs;
    w.t0 = null; w.band?.dispose(); w.band = null; w.thumb = null; w.joy = 0; w.hand = 0; w.last = 0;
    w.air.fleet.land(true); w.hud.clear(); w.hud.root.hidden = true; w.H.root.hidden = true;
    for (const c of w.H.cards) c.id = '';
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
    if (e.repeat) return;
    if (e.code === 'KeyE') drohnenshow.mark(run); else if (g.finale) drohnenshow.flash(run, e.timeStamp); else if (i !== undefined) drohnenshow.send(run, i, e.timeStamp);
  },
  send(run, i, stamp) {
    const g = run.state?.game, w = run.drs;
    if (!g || !live(run)) return;
    if (g.finale) { drohnenshow.flash(run, stamp); return; }
    if (g.fig && g.since < g.took * 0.75) { w.hud.flash('They are still on their way', '', 0.7); return; }
    if (launch(g, i, drohnenshow.time(run, stamp))) w.hand = 1;
  },
  flash(run, stamp) { const g = run.state?.game; if (g?.finale && live(run)) { flash(g, drohnenshow.time(run, stamp)); run.drs.hand = 1; } },
  mark(run) { const g = run.state?.game; if (g && live(run)) { mark(g); run.drs.hand = 1; } },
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
    f.packs.set(g.packs);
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
    const w = run.drs, S = (x, c = '', s = 1.4) => w.hud.flash(x, c, s), pop = (c) => { const B = w.H.bar; B.classList.remove('is-hit', 'is-off'); void B.offsetWidth; B.classList.add(c); clearTimeout(B.off); B.off = setTimeout(() => B.classList.remove(c), 260); };
    if (e.kind === 'launch') {
      w.air.fleet.go(e.id, g.took, g.quality);
      const p = { p: e.points }, late = e.off > 0;
      if (e.grade === 'perfect') S(e.wished ? msg('Just what they wanted! +{p}', 'Genau das wollten sie! +{p}', p) : e.phrase ? msg('On the phrase, on the dot! +{p}', 'Auf die Phrase, auf den Punkt! +{p}', p) : msg('On the dot! +{p}', 'Auf den Punkt! +{p}', p), 'is-gold');
      else if (e.grade === 'good') S(e.wished ? msg('Just what they wanted! +{p}', 'Genau das wollten sie! +{p}', p) : msg('Good! +{p}', 'Gut! +{p}', p), 'is-good');
      else if (e.grade === 'ok') S(late ? 'A little late' : 'A little early', '', 1.1); else S(late ? 'Too late: they come together badly' : 'Too early: they come together badly', 'is-bad');
      pop(e.grade === 'off' ? 'is-off' : 'is-hit');
      if (e.grade === 'perfect' || e.grade === 'good') w.band?.cheer(e.wished ? 1.3 : e.grade === 'perfect' ? 0.9 : 0.45);
      tone(run, [[e.grade === 'off' ? 180 : 520, 0, 0.12, e.grade === 'off' ? 120 : 1040]], { type: 'sine', level: 0.06 });
      if (e.swapped) setTimeout(() => { if (!run.disposed) S(msg('{n} groups with fresh batteries', '{n} Gruppen mit frischen Akkus', { n: e.swapped }), 'is-good'); }, 1300);
    } else if (e.kind === 'mult') chime(run);
    else if (e.kind === 'wish') { S(msg('They call for: {f}!', 'Sie rufen: {f}!', { f: named(e.id) }), 'is-gold', 2.2); rinkSound(run, 'cheer', 0.3); }
    else if (e.kind === 'low') { S('A group is running low', 'is-bad', 1.3); tone(run, [[880, 0, 0.07], [880, 0.12, 0.07]], { type: 'square', level: 0.03 }); }
    else if (e.kind === 'empty') { S('Empty: a gap in the figure', 'is-bad', 1.6); chime(run, false); }
    else if (e.kind === 'blown') S('The wind has torn it apart', 'is-bad', 1.4);
    else if (e.kind === 'mark') { S('Will be exchanged at the next figure', '', 1.2); tone(run, [[700, 0, 0.05]], { level: 0.05 }); }
    else if (e.kind === 'unmark') S('No exchange', '', 0.8);
    else if (e.kind === 'nospare') S('No charged spares left', 'is-bad', 1);
    else if (e.kind === 'finale') { w.air.fleet.go('finale', g.took, 1); S('The finale: flash on the red marks!', 'is-gold', 3); w.band?.cheer(1); run.hooks.actions?.notify(); } else if (e.kind === 'flash') { if (e.points) { S(`+${e.points}`, e.grade === 'perfect' ? 'is-gold' : 'is-good', 0.6); pop('is-hit'); } else { S('Beside the beat', 'is-bad', 0.7); pop('is-off'); } } else if (e.kind === 'done') { w.band?.cheer(1.6); rinkSound(run, 'cheer', 1); }
  },
  draw(run, g, dt) {
    const w = run.drs, H = w.H, t = drohnenshow.time(run), q = sharpness(g) * (standing(g) ? 1 : 0.4), f = standing(g) ? freshness(g) : 1;
    w.hud.update(dt, { points: g.points, mult: g.mult, rows: { sharp: { f: g.fig ? q : 0, tone: q > 0.75 ? 'ok' : q > 0.45 ? 'gold' : 'bad', low: !!g.fig && standing(g) && q < 0.45, text: g.fig && !g.finale && standing(g) && f < 0.75 ? tr('stale') : `${Math.round((g.fig ? q : 0) * 100)}%` } } });
    // the bar: the beats run to the middle from the right, green is where to tap
    const wide = 1.6 * SHOW.bar, x0 = t - wide / 2; let n = 0;
    const note = (at, cls) => { const m = H.notes[n++]; if (!m) return; m.hidden = false; m.className = `drs-n ${cls}`; m.style.left = `${((at - x0) / wide * 100).toFixed(2)}%`; };
    if (g.finale) { for (const [i, a] of ACCENTS.entries()) if (!g.accents[i] && a > x0 && a < x0 + wide) note(a, 'is-flash'); }
    else for (let k = Math.ceil((x0 - SHOW.from) / SHOW.beat); barTime(0) + k * SHOW.beat < x0 + wide; k++) { const one = k % 4 === 0; note(SHOW.from + k * SHOW.beat, one ? (k % 16 === 0 ? 'is-one is-phrase' : 'is-one') : ''); }
    for (; n < H.notes.length; n++) H.notes[n].hidden = true;
    const window = 2 * SHOW.grade.good / wide * 100, one = H.bar.firstChild; if (!H.sized) { H.sized = true; one.style.width = `${window}%`; one.style.marginLeft = `${-window / 2}%`; }
    // the cards
    if (H.row.hidden !== g.finale) { H.row.hidden = g.finale; H.flash.hidden = !g.finale; }
    const wait = t < SHOW.from - SHOW.beat || (g.fig && g.since < g.took * 0.75);
    if (!g.finale) H.cards.forEach((c, i) => {
      const id = g.cards[i], times = g.shown[id] || 0, key = `${id}/${times}`;
      if (c.id !== key) { c.id = key; preview(c.v, id); c.n.textContent = named(id); c.worth.textContent = '★'.repeat(FIGURES[id].value); c.again.textContent = times ? `×${String(SHOW.again[Math.min(times, 3)]).replace(/^0/, '')}` : ''; }
      c.c.classList.toggle('is-wait', wait); c.c.classList.toggle('is-wish', g.wish?.id === id);
    });
    // the wind: what blows, what is coming, the dot
    const R = H.wind.clientWidth * 0.43 || 60, blow = Math.hypot(g.wind.x, g.wind.y), next = nextGust(g), d = Math.hypot(g.off.x, g.off.y), turn = (x, y) => `rotate(${Math.atan2(-y, x).toFixed(3)}rad)`;
    H.dot.style.transform = `translate(${(g.off.x * R).toFixed(1)}px, ${(-g.off.y * R).toFixed(1)}px)`; const c = `var(--${d < SHOW.ring ? 'ok' : d < 0.6 ? 'taxi' : 'bad'})`; if (H.colour !== c) { H.colour = c; H.dot.style.background = c; }
    H.arrow.style.transform = `${turn(g.wind.x, g.wind.y)} scaleX(${clamp(blow, 0.12, 1).toFixed(2)})`; H.arrow.style.opacity = clamp(blow * 1.6, 0.2, 1).toFixed(2);
    const soon = !!next && next.in > 0; H.next.hidden = !soon; if (soon) H.next.style.transform = `${turn(next.x, next.y)} scaleX(0.95)`;
    const say = soon ? 'A gust is coming' : blow > 0.4 ? 'A gust!' : 'Wind'; if (H.say !== say) { H.say = say; H.gust.textContent = tr(say); H.gust.classList.toggle('is-gust', say !== 'Wind'); }
    // the batteries
    let low = false;
    H.cells.forEach((q2, i) => {
      const v = g.packs[i], m = g.marked.includes(i), key = `${v <= 0 ? 'is-out' : v < SHOW.low ? 'is-low' : v < 0.5 ? 'is-mid' : ''}${m ? ' is-mark' : ''}`;
      low ||= v < SHOW.low && !m; if (q2.key !== key) { q2.key = key; q2.c.className = key; } q2.f.style.transform = `scaleY(${v.toFixed(2)})`;
    });
    H.pack.classList.toggle('is-call', low && g.spares > g.marked.length && !g.finale);
    const spare = `${tr('Spares')} ${g.spares}`, swap = g.marked.length ? tr(msg('{n} at the next figure', '{n} bei der nächsten Figur', { n: g.marked.length })) : tr(document.body.classList.contains('touch-enabled') ? 'Exchange' : 'Exchange (E)');
    setText(H.spare, spare); setText(H.swap, swap);
  }
};

export const DRONES_FEATURES = { drohnenshow };
export { FINALE };
