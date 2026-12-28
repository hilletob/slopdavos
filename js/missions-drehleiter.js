import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { VEHICLES } from './missions-kit.js';
import { EffectLoop } from './audio-effects.js';
import { CameraShake, FX_SHARE, ParticleBatch, SlideSound } from './missions-fx.js';
import { Cast, OUTFITS, POSES, between, ease, fewer, neckRing, waveElbow, waveTarget } from './mission-people.js';
import { BlueDrive, closeRoad, coneRows, getOut, live, num, onScreen, rescueHud, styleOnce, walkerBack } from './missions-blaulicht.js';
import { hudTag, setText } from './hud-kit.js';
import { FRAMES, Flames, spots } from './flames.js';
import { BASKET, buildLadderEngine } from './ladder-engine.js';
import { chosenFigure } from './player-figure.js';
import { CLOSED, FIRES, FLOORS, GROUND, LADDER, PEOPLE, POINTS, RAIL, SAFE, STACKS, balcony, calm, fireAt, leversFor, liftPoints, park, stepLadder } from './missions-data-drehleiter.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-drehleiter.js
// (hud-kit)
// The runtime of the turntable ladder (js/missions-data-drehleiter.js has the rules; js/ladder-engine.js the vehicle): the
// drive with blue light, then the player in the basket at the levers (A D W S, Space and Shift or the two buttons), the
// people on their balconies with their air over them, over the railing into the basket and down onto the lawn, the smoke
// out of the stairwell. Everything is built for the run and goes with it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = new THREE.Vector3(0, 1, 0), TONGUES = QUALITY.mobile ? 5 : 9; // (flames in one place)
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const BLAZE = { x: 419, y: GROUND + 5, z: -298 }; // (where it crackles: the middle of the front)
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

VEHICLES.ladderEngine = buildLadderEngine;
OUTFITS.elder = { top: 0x5b4a3c, hem: 0.88, puff: 0.012, legs: 0x3b3f47, shoes: 0x2a2622, hair: 0xb9bcc0, gear: (h) => [neckRing(h, 0x4a3b2f, { y0: 1.44, y1: 1.5, wide: 0.004 })] };
OUTFITS.child = { top: 0xd23b52, hem: 0.88, puff: 0.012, legs: 0x3a5fa8, shoes: 0xf0f0ee };
OUTFITS.greenPullover = { top: 0x2f7a54, hem: 0.88, puff: 0.012, legs: 0x31353d, shoes: 0x1d1f23 };

// (who stands where: figure, clothes, size; one entry a head in the order of js/missions-data-drehleiter.js GROUPS)
const WHO = {
  couple: [{ model: 'm04', outfit: 'own', seed: 0.31 }, { model: 'f01', outfit: 'own', seed: 0.72, female: true }],
  family: [{ model: 'f02', outfit: 'child', seed: 0.44, tall: 0.68, female: true }, { model: 'f04', outfit: 'own', seed: 0.12, female: true }],
  elder: [{ model: 'm02', outfit: 'elder', seed: 0.93, tall: 0.96 }],
  cat: [{ model: 'f02', outfit: 'own', seed: 0.58, female: true }],
  late: [{ model: 'm04', outfit: 'greenPullover', seed: 0.27, tall: 0.95 }]
};
// (over the railing: a knee up, both hands on it)
const CLIMB = { ...POSES.stand, hip: [0, 0.98, 0.02], hipR: [0.42, 0, 0], spine: [0.3, 0, 0], head: [-0.2, 0, 0], hands: [[0.26, 1.02, 0.42], [-0.26, 1.02, 0.42]], elbows: [[0.7, -0.5, -0.5], [-0.7, -0.5, -0.5]], feet: [[0.12, 0.62, 0.28], [-0.1, 0.1, -0.12]], feetR: [[0.25, 0.1, 0], [0.6, 0, 0]], knees: [[0.35, 0.5, 1], [-0.1, 0, 1]] };
const SLOTS = [[0.52, 0.12], [0.02, -0.3], [0.7, -0.38]]; // (in the basket's frame)

// (the frame round the place before a balcony: how the basket stands to it)
const CSS = `
.lad-dock { position: fixed; left: 0; top: 0; z-index: 9; width: 132px; height: 92px; margin: -46px 0 0 -66px; pointer-events: none; border: 2.5px solid rgba(255, 255, 255, 0.85); border-radius: var(--r-ctl); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.4), inset 0 0 0 1px rgba(0, 0, 0, 0.35); transition: border-color 0.15s; }
.lad-dock[hidden] { display: none; } .lad-dock.is-ok { border-color: var(--taxi); } .lad-dock.is-still { border-color: var(--ok); }
.lad-dock > span { position: absolute; left: 50%; top: calc(100% + 6px); transform: translateX(-50%); padding: 3px 8px; border-radius: 8px; background: var(--glass-strong); color: #fff; font-size: var(--t-2); font-weight: 650; white-space: nowrap; }
.lad-dock > i { position: absolute; left: 0; bottom: 0; height: 6px; width: 100%; transform-origin: left; background: var(--ok); }
.is-compact .lad-dock { width: 92px; height: 66px; margin: -33px 0 0 -46px; } .is-compact .lad-dock > span { font-size: var(--t-1); }
`;

const turntableLadder = {
  setup(run) {
    const w = run.dl = { on: false, t: 0, btn: { up: false, down: false }, key: {}, cam: null, shake: new CameraShake(), smokeT: 0, jack: 0, walkers: [], hum: new SlideSound(run.audio?.audio, 'auger') };
    w.blue = new BlueDrive(run, { siren: 'fire', crash: POINTS.crash, driving: () => !w.on && run.index === 0 });
    w.cones = coneRows(run, CLOSED.cones);
    w.smoke = new ParticleBatch(run.scene, { max: QUALITY.mobile ? 90 : 220 });
    run.cleanups.push(() => w.smoke.dispose());
    w.flames = new Flames(run, FIRES.length * TONGUES);
    w.scorch = spots(run, 0x050404, false, FIRES.length); w.glow = spots(run, 0xff6a1c, true, FIRES.length * 2);
    w.roar = new SlideSound(run.audio?.audio, 'auger');
    w.crackle = new EffectLoop(run.audio?.audio, 'fire-crackle', { ref: 12, range: 200 });
    const cast = w.cast = new Cast(run, PEOPLE + 2), few = fewer();
    const model = (o) => ({ ...o, model: few && o.model === 'f02' ? 'f04' : few && o.model === 'm04' ? 'm02' : o.model });
    w.me = cast.add({ model: chosenFigure(), me: true, outfit: 'firefighter', seed: 0.3 });
    w.mate = cast.add({ model: 'm02', outfit: 'fireOfficer', seed: 0.7, tall: 1.02 });
    w.folk = Object.entries(WHO).map(([id, list]) => list.map((o) => ({ f: cast.add(model(o)), id, where: 'up' })));
    w.crate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.44), new THREE.MeshStandardMaterial({ color: 0x3f7fb5, roughness: 0.7 }));
    w.crate.castShadow = true;
    run.group.add(w.crate);
    // the ring on the lawn, where they may step out
    w.ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.75, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    w.ring.renderOrder = 3; w.ring.visible = false;
    run.group.add(w.ring);
    // the shadow under the basket: how high it hangs, and over what
    w.spot = new THREE.Mesh(new THREE.CircleGeometry(0.95, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }));
    w.spot.renderOrder = 3; w.spot.visible = false;
    run.group.add(w.spot);
    // the basket's two lamps on the house: a pool of light on the wall behind the people, no lamp of its own (the people in it are lit by how near it is)
    const pool = document.createElement('canvas'); pool.width = pool.height = 64;
    { const x = pool.getContext('2d'), q = x.createRadialGradient(32, 32, 2, 32, 32, 32); for (const [k, a] of [[0, 0.9], [0.35, 0.6], [0.7, 0.18], [1, 0]]) q.addColorStop(k, `rgba(255,240,210,${a})`); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }
    const map = new THREE.CanvasTexture(pool);
    w.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3, polygonOffset: true, polygonOffsetFactor: -4 }));
    w.beam.renderOrder = 5; w.beam.visible = false; run.group.add(w.beam);
    run.cleanups.push(() => map.dispose());
    w.hud = rescueHud(run, [
      { id: 'reach', label: 'Reach', colour: '#5fb4ff' },
      { id: 'load', label: 'Basket', colour: '#ffd45e' },
      { id: 'sway', label: 'Sway', colour: '#8df0b4' }
    ]);
    styleOnce('ladder-css', CSS);
    w.chips = w.folk.map(() => hudTag(run));
    w.dock = el('div', 'lad-dock'); w.dockText = el('span'); w.dockBar = el('i'); w.dock.append(w.dockText, w.dockBar); w.dock.hidden = true; document.body.append(w.dock);
    run.cleanups.push(() => w.dock.remove());
    run.listen(window, 'keyup', (e) => { w.key[e.code] = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key = {}; w.btn.up = w.btn.down = false; });
    run.cleanups.push(() => walkerBack(run));
  },
  reset(run) {
    const w = run.dl, cm = run.hooks.controllerManager;
    closeRoad(run, CLOSED, false);
    Object.assign(w, { on: false, swapped: false, cam: null, jack: 0, walkers: [], key: {}, party: false }); w.btn.up = w.btn.down = false;
    w.cones.visible = false; w.ring.visible = w.spot.visible = w.crate.visible = w.beam.visible = false;
    for (const c of w.chips) c.hide();
    w.dock.hidden = true; w.hud.root.hidden = true; w.hud.clear();
    for (const off of w.offs || []) off?.();
    w.offs = null;
    cm.personDriver = null; cm.personPoser = null;
    w.smoke.clear(); w.blue.reset();
    const v = run.vehicle;
    v.aim(0, LADDER.rest, LADDER.min); v.jacks(0);
    // everyone on their balcony, looking out over the railing
    run.state.game.groups.forEach((q, i) => w.folk[i].forEach((o, k) => {
      const F = STACKS[q.stack], at = balcony(q.stack, q.floor, q.s + (k - (q.n - 1) / 2) * 0.75, 0.95);
      o.where = 'up'; o.home = at; o.k = k; o.f.place(at.x, at.z, Math.atan2(F.n.x, F.n.z), () => at.y); o.f.shown = false;
    }));
    run.hooks.actions?.notify();
  },
  teardown(run) { closeRoad(run, CLOSED, false); run.dl.blue.teardown(); run.hooks.cameraSystem.orbitYawOffset = 0; },
  key(run, e) {
    const w = run.dl;
    if (run.phase === 'intro' || w.blue.key(e) || !w.on) return;
    if (!['Space', 'KeyE', 'KeyQ', 'ShiftLeft', 'ShiftRight', 'KeyF'].includes(e.code)) return;
    w.key[e.code] = true;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
  },
  update(run, ctx, dt, cm) {
    const w = run.dl, g = run.state.game;
    w.blue.update(ctx, dt, cm);
    if (run.index > 0 && !w.on && live(run) && getOut(run, w)) turntableLadder.mount(run, cm);
    if (!w.on) return;
    closeRoad(run, CLOSED, live(run) || run.phase === 'done');
    if (run.phase !== 'running' || cm.activeMode !== 'person') return;
    // (first the outriggers)
    if (!g.started) {
      w.jack = Math.min(1, w.jack + dt / 1.7);
      if (w.jack >= 1) { park(g, w.truck); g.floor = groundHeight; w.hud.flash('Outriggers down: up you go!', 'is-good', 1.8); run.audio?.thump?.(0.35); }
    }
    const k = cm.keys, y = w.key, up = y.Space || y.KeyE || w.btn.up, down = y.ShiftLeft || y.ShiftRight || y.KeyQ || w.btn.down;
    const inp = { turn: num(k.left) - num(k.right), run: num(k.forward) - num(k.backward), lift: (up ? 1 : 0) - (down ? 1 : 0) };
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepLadder(g, Math.min(left, 1 / 60), inp);
    for (const e of g.events) turntableLadder.event(run, e);
    g.events.length = 0;
    turntableLadder.hold(run);
    run.lastPos.copy(cm.entities.person.position);
  },
  /** Out of the cab and into the basket */
  mount(run, cm) {
    const w = run.dl, car = cm.entities.car;
    w.on = true; w.cones.visible = true;
    w.truck = { x: car.position.x, y: car.position.y, z: car.position.z, heading: car.heading };
    run.button('use', null); run.button('up', null);
    w.offs = [run.hints([[['A', 'D'], 'turn'], [['W', 'S'], 'run out and in']]), run.actions([
      { id: 'dl-up', role: 'act', kind: 'hold', label: 'Raise', glyph: '▲', keyboard: false, run: (on) => { w.btn.up = on; } },
      { id: 'dl-down', kind: 'hold', primary: true, label: 'Lower', glyph: '▼', keys: ['ShiftLeft'], kbd: ['Shift'], keyboard: false, pad: 'b', run: (on) => { w.btn.down = on; } }
    ], { replace: false })];
    run.vehiclePanel({ mode: 'person', label: 'In the basket', speed: false, camera: false });
    cm.setEntityHidden?.('person', true);
    cm.personDriver = () => turntableLadder.hold(run);
    cm.personPoser = (_dt, p) => { p.rig.placed = true; p.rig.x = p.position.x; p.rig.z = p.position.z; p.rig.yaw = p.heading; };
    const s = Math.sin(w.truck.heading), c = Math.cos(w.truck.heading), at = (x, z) => ({ x: w.truck.x + c * x + s * z, z: w.truck.z - s * x + c * z });
    w.mateHome = at(1.9, 3.4);
    w.mate.place(w.mateHome.x, w.mateHome.z, Math.atan2(420 - w.mateHome.x, -300 - w.mateHome.z), w.ground = (_o, x, z) => groundHeight(x, z) + 0.05);
    const P = at(0, LADDER.pivot.z), F = STACKS.B;
    const l = { x: P.x - F.n.x * 10.2, z: P.z - F.n.z * 10.2 };
    w.ring.position.set(l.x, groundHeight(l.x, l.z) + 0.12, l.z);
    w.hud.root.hidden = false;
    const cs = run.hooks.cameraSystem;
    cs.orbitYawOffset = 0; cs.orbitPitchOffset = 0;
    turntableLadder.hold(run);
    run.lastPos.copy(cm.entities.person.position);
    run.hooks.actions?.notify();
  },
  /** The game's walker goes along unseen in the basket (the map, the streamed town, the sound follow it) */
  hold(run) {
    const w = run.dl, g = run.state?.game, p = run.hooks.controllerManager.entities.person;
    if (!w.on || !g) return;
    const b = g.started ? g.tip : w.truck;
    p.position.set(b.x, b.y, b.z); p.heading = w.truck.heading + g.yaw; p.speed = 0; p.verticalVel = 0;
  },
  event(run, e) {
    const w = run.dl, H = w.hud, g = run.state.game;
    if (e.kind === 'aboard') { const o = w.folk[g.load[g.load.length - 1].i][g.load[g.load.length - 1].k]; o.where = 'in'; H.flash(e.left ? 'One is in, hold it still' : e.load === LADDER.seats ? 'All in, the basket is full: down!' : 'In the basket!', 'is-good', 1.4); run.audio?.thump?.(0.12); }
    else if (e.kind === 'steady') H.flash(msg('Steady hand +{n}', 'Ruhige Hand +{n}', { n: e.n }), 'is-gold', 1.5);
    else if (e.kind === 'landed') { const o = w.folk[e.i][e.k]; o.where = 'down'; o.slot = w.walkers.length; w.walkers.push(o); H.flash(msg('Safe on the ground +{n}', 'Sicher am Boden +{n}', { n: Math.round(POINTS.person + e.air * POINTS.air) }), 'is-gold', 1.3); }
    else if (e.kind === 'knock') { H.flash(msg('Against the railing! −{n}', 'Am Geländer angestossen! −{n}', { n: POINTS.knock }), 'is-bad', 1.4); run.audio?.thump?.(0.8); w.shake.kick(0.02, { seconds: 0.5 }); }
    else if (e.kind === 'cut') H.flash('Too far out for this load', 'is-bad', 1.4);
    else if (e.kind === 'gust') { H.flash('A gust!', '', 1.1); run.audio?.rumble?.(120, { seconds: 2.2, severity: 0.2 }); }
    else if (e.kind === 'late') H.flash('There is one more: fifth floor, on the left!', 'is-bad', 2.8);
    else if (e.kind === 'surge') H.flash('The smoke comes through the doors on the upper floors!', 'is-bad', 2.6);
    else if (e.kind === 'full') H.flash('Three is the most: set them down first', 'is-bad', 1.6);
    else if (e.kind === 'crew') { for (const o of w.folk[g.groups.findIndex((q) => q.id === e.id)]) if (o.where === 'up') o.where = 'crew'; H.flash('The crew with breathing apparatus fetches them through the stairwell', 'is-bad', 2.8); }
    else if (e.kind === 'done') { w.party = true; H.flash('Everyone is down!', 'is-gold', 3); }
  },

  after(run, ctx, dt) {
    const w = run.dl, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    const cam = ctx.camera;
    turntableLadder.ladder(run, dt);
    turntableLadder.people(run, dt, cam);
    if (w.on) { turntableLadder.camera(run, cam, dt); turntableLadder.signs(run, cam, dt); }
    turntableLadder.fires(run, cam, dt);
    turntableLadder.haze(run, cam, dt);
    w.shake.apply(cam, dt);
    w.smoke.update(dt, cam);
  },
  /** The vehicle's ladder as the levers and the sway have it */
  ladder(run, dt) {
    const w = run.dl, g = run.state.game, v = run.vehicle;
    v.jacks(w.on ? w.jack : 0);
    // (on its outriggers it stands level, whatever the road does)
    if (w.on) { const G = v.group, k = 1 - ease(w.jack); G.rotation.set(G.rotation.x * k, w.truck.heading, G.rotation.z * k, 'YXZ'); G.position.set(w.truck.x, w.truck.y + (G.position.y - w.truck.y) * k, w.truck.z); G.updateMatrixWorld(true); }
    if (!g.started) return;
    const l = leversFor(g, g.tip);
    v.aim(l.yaw, l.up, l.len);
    v.group.updateMatrixWorld(true);
    w.hum.set(run.phase === 'running' ? clamp((Math.abs(g.vYaw) * 3 + Math.abs(g.vUp) * 6 + Math.abs(g.vLen) * 0.5) * 0.5, 0, 0.35) : 0, 0.75 + Math.abs(g.vLen) * 0.12);
  },
  people(run, dt, cam) {
    const w = run.dl, g = run.state.game, on = w.on, seen = on || cam.position.distanceTo(_a.set(418, 0, -300)) < 260, yaw = on ? w.truck.heading + g.yaw : 0;
    const base = g.started ? g.tip : null, s = Math.sin(yaw), c = Math.cos(yaw);
    const inBasket = (x, z, out) => out.set(base.x + c * x + s * z, base.y, base.z - s * x + c * z);
    w.me.shown = on && !!base; w.mate.shown = on;
    if (w.me.shown) {
      inBasket(-0.66, 0.08, _a);
      _q.setFromAxisAngle(UP, yaw);
      const lean = clamp(g.vLen * 0.03, -0.06, 0.06), h = w.me.rig.s;
      w.me.strike({ ...POSES.stand, hipR: [0.05 + lean, 0, g.sway.s * 0.06], spine: [0.08, 0, 0] }, _a.x, _a.y, _a.z, _q, { hold: [inBasket(-0.6 + g.vYaw * 0.12, BASKET.deep - 0.1, _b).setY(base.y + 1.19 * h), inBasket(-0.76, BASKET.deep - 0.1 + g.vLen * 0.03, _c).setY(base.y + 1.19 * h)] });
      const q = g.near && g.groups[g.near.i];
      w.me.look(dt, q ? _d.copy(balcony(q.stack, q.floor, q.s)).setY(FLOORS[q.floor] + 1.3) : g.load.length ? _d.copy(w.ring.position) : null, 0.7);
    }
    if (on) {
      // the man below: he waves the basket in once it comes down
      w.mate.step(dt, w.mateHome.x, w.mateHome.z, Math.atan2((base || w.truck).x - w.mateHome.x, (base || w.truck).z - w.mateHome.z) || 0, w.ground);
      const y = groundHeight(w.mateHome.x, w.mateHome.z);
      if (base) { w.mate.look(dt, base, 0.9); if (g.load.length && base.y - y < 7) w.mate.reach(1, waveTarget(_a, w.mate, y, w.t), waveElbow(_b, w.mate), 1); }
    }
    g.groups.forEach((q, i) => {
      const F = STACKS[q.stack], face = Math.atan2(F.n.x, F.n.z), y = FLOORS[q.floor], next = g.at === i ? q.out : -1;
      w.folk[i].forEach((o, k) => {
        const f = o.f, floor = () => y;
        if (o.where === 'crew') { f.shown = false; return; }
        if (o.where === 'up') {
          f.shown = seen && q.here;
          if (!f.shown) return;
          f.step(dt, o.home.x, o.home.z, face, floor);
          const climb = next === k ? ease(g.board) : 0;
          if (climb > 0.02) { // over the railing into the basket
            const slot = SLOTS[Math.min(2, g.load.length)], to = inBasket(slot[0], slot[1], _c), m = clamp((climb - 0.12) / 0.88, 0, 1);
            _a.set(o.home.x, y, o.home.z).lerp(_b.set(to.x, to.y, to.z), m); _a.y += Math.sin(m * Math.PI) * (RAIL * f.rig.s + 0.08);
            _q.setFromAxisAngle(UP, face);
            f.strike(between(CLIMB, POSES.stand, clamp(m * 1.6 - 0.75, 0, 1)), _a.x, _a.y, _a.z, _q, { k: Math.min(1, climb * 5) });
            f.look(dt, to, 0.6);
          } else {
            // waving, the more the less air is left; a hand before the mouth in the smoke
            const bad = q.air < 45, wave = waveTarget(_a, f, y, w.t * (bad ? 1.35 : 0.9) + hash(i * 7 + k) * 9), near = g.near?.i === i && g.near.gap < 4;
            if (!near) f.reach(1, wave, waveElbow(_b, f), 1);
            else f.reach(1, _a.set(o.home.x + F.n.x * 0.42 + F.u.x * 0.2, y + RAIL, o.home.z + F.n.z * 0.42 + F.u.z * 0.2), _b.set(0, -1, 0), 1);
            if (bad || (g.surge && q.floor >= 2)) f.reach(0, _a.set(f.x + F.n.x * 0.16, y + 1.52 * f.rig.s, f.z + F.n.z * 0.16), _b.set(F.u.x, -0.5, F.u.z), 1);
            else f.reach(0, _a.set(o.home.x + F.n.x * 0.42 - F.u.x * 0.2, y + Math.min(RAIL, 1.25 * f.rig.s), o.home.z + F.n.z * 0.42 - F.u.z * 0.2), _b.set(0, -1, 0), 0.9);
            f.look(dt, base ? _d.set(base.x, base.y + 1.4, base.z) : _d.set(cam.position.x, cam.position.y, cam.position.z), 0.85);
          }
        } else if (o.where === 'in') {
          const n = g.load.findIndex((p) => p.i === i && p.k === k), slot = SLOTS[Math.max(0, n)];
          inBasket(slot[0], slot[1], _a);
          _q.setFromAxisAngle(UP, yaw + (n === 1 ? 0.3 : -0.4));
          f.shown = true;
          const r = Math.min(RAIL + 0.08, 1.2 * f.rig.s);
          f.strike(POSES.stand, _a.x, _a.y, _a.z, _q, { hold: [inBasket(Math.min(0.96, slot[0] + 0.34), slot[1] + 0.26, _b).setY(base.y + r), inBasket(slot[0] - 0.12, slot[1] + 0.34, _c).setY(base.y + r)] });
          f.look(dt, w.ring.position, 0.5);
          o.from = null;
        } else {
          // out over the basket's side and over to the others
          if (!o.from) { o.from = { x: base.x + c * 1.5, z: base.z - s * 1.5 }; f.place(o.from.x, o.from.z, yaw + Math.PI / 2, w.ground); o.goal = { x: SAFE.x + (o.slot % 4) * 1.05 - 1.6, z: SAFE.z + Math.floor(o.slot / 4) * 1.2 + (o.slot % 2) * 0.35 }; }
          f.shown = true;
          const d = f.walk(dt, o.goal.x, o.goal.z, 1.7 * f.rig.s, Math.atan2(418 - o.goal.x, -299 - o.goal.z), w.ground);
          if (d < 0.1 && w.party) f.reach(1, waveTarget(_a, f, groundHeight(f.x, f.z), w.t + o.slot), waveElbow(_b, f), 1);
          f.look(dt, d < 0.4 && base ? _d.set(base.x, base.y + 1.2, base.z) : null, 0.7);
        }
        // the cat travels in its box
        if (q.cat && k === 0) {
          w.crate.visible = f.shown;
          const h = o.where === 'up' ? _a.set(o.home.x - F.u.x * 0.62, y + 0.15, o.home.z - F.u.z * 0.62) : o.where === 'in' ? inBasket(0.28, -0.42, _a).setY(base.y + 0.15) : f.palm(0, _a).add(_b.set(0, -0.2, 0));
          w.crate.position.copy(h); w.crate.rotation.y = o.where === 'down' ? f.yaw : yaw;
          if (o.where === 'down') f.reach(0, _b.set(f.x + Math.cos(f.yaw) * 0.28, groundHeight(f.x, f.z) + 0.72, f.z - Math.sin(f.yaw) * 0.28), _c.set(0, -1, -1), 1);
        }
      });
    });
    const down = on && live(run) && g.load.length > 0;
    w.ring.visible = down;
    if (down) { w.ring.scale.setScalar(1 + 0.07 * Math.sin(w.t * 4)); w.ring.material.opacity = 0.55 + 0.25 * Math.sin(w.t * 4); }
    w.spot.visible = !!base && live(run);
    if (base) w.spot.position.set(base.x, groundHeight(base.x, base.z) + 0.1, base.z);
    // the lamps' light: on the wall before the basket, on whoever is near them
    const D = base && live(run) ? Math.max(0, ...Object.values(STACKS).map((F) => { const dx = base.x - F.o.x, dz = base.z - F.o.z, along = dx * F.u.x + dz * F.u.z, off = dx * F.n.x + dz * F.n.z; if (along < -1.5 || along > F.L + 1.5 || off < 0 || off > 15) return 0; const k = 1 - off / 15; if (k > (w.lampK || 0)) { w.lampK = k; w.beam.position.set(F.o.x + F.u.x * along + F.n.x * 0.09, base.y + 0.9, F.o.z + F.u.z * along + F.n.z * 0.09); w.beam.rotation.y = Math.atan2(F.n.x, F.n.z); w.beam.scale.set(5 + off * 0.7, 4.4 + off * 0.6, 1); } return k; })) : 0;
    w.lampK = 0; w.beam.visible = D > 0.02; w.beam.material.opacity = 0.34 * D;
    for (const f of w.cast.people) { const u = f.mesh.material.userData.lit; if (!u) continue; const o = w.folk.flat().find((q) => q.f === f), at = o?.where === 'up' ? o.home : f === w.me || o?.where === 'in' ? base : null; u.value = at && base ? 0.05 + 0.2 / (1 + (Math.hypot(at.x - base.x, (at.y ?? base.y) - base.y, at.z - base.z) / 4) ** 2) : 0.03; }
    w.cast.flush();
  },
  /** Behind the basket along the ladder, over the rescuer's shoulder, turning with it */
  camera(run, cam, dt) {
    const w = run.dl, g = run.state.game, cs = run.hooks.cameraSystem, B = g.started ? g.tip : { x: w.truck.x + Math.sin(w.truck.heading) * 5, y: w.truck.y + 3, z: w.truck.z + Math.cos(w.truck.heading) * 5 };
    const first = !w.cam, C = w.cam || (w.cam = { a: w.truck.heading + g.yaw, x: B.x, y: B.y, z: B.z, near: 0 });
    const k = (r) => (first ? 1 : 1 - Math.exp(-r * dt));
    let da = w.truck.heading + g.yaw - C.a; da -= Math.round(da / (Math.PI * 2)) * Math.PI * 2;
    C.a += da * k(3); C.x += (B.x - C.x) * k(9); C.y += (B.y - C.y) * k(6); C.z += (B.z - C.z) * k(9);
    C.near += ((g.near && g.near.gap < 5 ? 1 : 0) - C.near) * k(1.6);
    // (a drag or the right stick looks round and springs back)
    const a = C.a + (cs.orbitYawOffset || 0), s = Math.sin(a), c = Math.cos(a), back = 8.6 - 2.4 * C.near, side = -2.1 - 0.5 * C.near, high = 3.1 - 0.5 * C.near;
    cs.orbitYawOffset *= Math.exp(-dt * 1.2); cs.orbitPitchOffset *= Math.exp(-dt * 1.2);
    cam.position.set(C.x - s * back - c * side, C.y + high, C.z - c * back + s * side);
    cam.position.y = Math.max(cam.position.y, groundHeight(cam.position.x, cam.position.z) + 1.6);
    const low = clamp((C.y - GROUND) / 6, 0, 1);
    cam.lookAt(C.x + s * 4 - c * side * 0.25, C.y + 1.0 - (1 - low) * 0.6, C.z + c * 4 + s * side * 0.25);
    cam.updateMatrixWorld();
  },
  /** The air over each balcony, the frame that says how the basket stands to the one before it, the panel */
  signs(run, cam, dt) {
    const w = run.dl, g = run.state.game, on = live(run) && g.started;
    const at2 = (x, y, z) => (on && onScreen(_a.set(x, y, z), cam, 1.05) ? [((_a.x + 1) / 2) * innerWidth, ((1 - _a.y) / 2) * innerHeight] : null);
    g.groups.forEach((q, i) => {
      const C = w.chips[i], at = balcony(q.stack, q.floor, q.s, 1.4), xy = q.here && q.left && !(g.near?.i === i && g.near.gap < 3.5) ? at2(at.x, at.y + 2.55, at.z) : null;
      if (!xy) { C.hide(); return; }
      C.at(...xy);
      C.set({ big: String(q.left), text: `${Math.ceil(q.air)} %`, share: q.air / 100, tone: q.air < 32 ? 'bad' : q.air < 60 ? 'gold' : '', pulse: q.air < 32 });
    });
    const d = g.near && g.load.length < LADDER.seats ? g.near : null;
    if (d && d.gap < 6 && d.gap > -2) {
      const q = g.groups[d.i], at = balcony(q.stack, q.floor, q.s, 1.45), xy = at2(at.x, at.y + 0.75, at.z);
      if (w.dock.hidden === !!xy) w.dock.hidden = !xy;
      if (xy) {
        w.dock.style.transform = `translate(${xy[0].toFixed(1)}px, ${xy[1].toFixed(1)}px)`;
        const arrows = `${d.high < LADDER.under ? '▲' : d.high > LADDER.over ? '▼' : ''}${Math.abs(d.side) > LADDER.side ? '◀▶' : ''}`;
        const text = d.ok ? t(d.still ? 'They climb in …' : 'Hold it still') : `${arrows ? `${arrows} ` : ''}${Math.max(0, d.gap).toFixed(1)} m`;
        setText(w.dockText, text);
        w.dock.classList.toggle('is-ok', d.ok && !d.still); w.dock.classList.toggle('is-still', d.ok && d.still);
        w.dockBar.style.transform = `scaleX(${clamp(g.board, 0, 1).toFixed(3)})`;
      }
    } else w.dock.hidden = true;
    const far = g.base ? g.base.out : 0, sway = Math.hypot(g.sway.s, g.sway.u) + Math.max(0, g.v - LADDER.still) * 0.12;
    w.hud.update(dt, {
      points: g.started ? Math.max(0, liftPoints(g)) : 0, mult: Math.max(1, g.streak),
      rows: {
        reach: { f: g.limit, text: `${far.toFixed(0)} m`, low: g.limit > 0.95, tone: g.limit > 0.95 ? 'bad' : g.limit > 0.85 ? 'gold' : 'info' },
        load: { f: g.load.length / LADDER.seats, text: `${g.load.length}/${LADDER.seats}` },
        sway: { f: clamp(sway / (LADDER.calm * 2.2), 0, 1), text: calm(g) ? t('still') : '', tone: calm(g) ? 'ok' : 'gold' }
      }
    });
  },
  /** The flames out of the entrance, the cellar's windows and the lower flats, their glow and the soot on the wall */
  fires(run, cam, dt) {
    const w = run.dl, g = run.state.game, near = cam.position.distanceTo(_a.set(418, 0, -300)) < 420;
    w.over = run.phase === 'done' || g.done ? (w.over || 0) + dt : 0;
    let all = 0;
    w.flames.begin(cam);
    FIRES.forEach((f, n) => {
      const F = STACKS[f.stack], k = near ? fireAt(f, g, w.over) : 0, H = f.h * k, N = F.n, soot = near ? fireAt(f, g) : 0, x = F.o.x + F.u.x * f.s, z = F.o.z + F.u.z * f.s, flick = 0.8 + 0.2 * Math.sin(w.t * 11 + n * 2.1) * Math.sin(w.t * 7.3 + n);
      _q.setFromAxisAngle(UP, Math.atan2(N.x, N.z));
      w.scorch.set(n, x + N.x * 0.03, f.y + 1.7 * f.h + 0.5, z + N.z * 0.03, _q, f.wide * 1.9, 4.2 * f.h, 0.75 * soot);
      w.glow.set(n * 2, x + N.x * 0.05, f.y + 1.1 * f.h, z + N.z * 0.05, _q, f.wide * 3.4, 6 * f.h, clamp(0.5 * k * flick, 0, 0.8));
      const low = f.y < GROUND + 1; // (its light on the lawn before the wall)
      w.glow.set(n * 2 + 1, x + N.x * 1.6, low ? groundHeight(x + N.x * 1.6, z + N.z * 1.6) + 0.12 : -500, z + N.z * 1.6, FLAT, f.wide * 4, f.wide * 4, low ? 0.3 * k * flick : 0);
      all += H;
      if (H < 0.03) return;
      for (let i = 0; i < TONGUES; i++) {
        const id = n * 17 + i, sp = 0.5 + 0.5 * hash(id), ph = (w.t * (0.75 + 0.5 * hash(id + 50)) + hash(id + 9)) % 1, u = (hash(id + 20) - 0.5) * f.wide, out = f.out + 0.5 * hash(id + 4) * f.h, big = 0.35 + 0.75 * H;
        w.flames.add(x + F.u.x * u + N.x * out, f.y + ph * 0.45 * big, z + F.u.z * u + N.z * out, (1.0 + 0.9 * sp) * big * (hash(id + 71 + Math.floor(w.t * 3 + id)) > 0.5 ? 1 : -1), (1.9 + 1.9 * sp) * big * flick,
          Math.floor(hash(id + Math.floor(w.t * (5 + 3 * sp) + id * 0.37)) * FRAMES), 0.95, clamp(Math.sin(ph * Math.PI) * 1.4, 0, 1) * (0.35 + 0.45 * k), Math.sin(w.t * 3.1 + id) * 0.12);
      }
      // sparks, now and then
      if (Math.random() < dt * 2.2 * H * FX_SHARE) w.smoke.spawn({ x: x + N.x * 0.6, y: f.y + 1, z: z + N.z * 0.6, vx: N.x * 0.5 + (Math.random() - 0.5), vy: 2.4 + Math.random() * 2.4, vz: N.z * 0.5 + (Math.random() - 0.5), gravity: 0.4, drag: 0.3, life: 1.2 + Math.random() * 1.3, size0: 0.07, size1: 0.03, alpha: 1, r: 2.8, g: 1.3, b: 0.4, kind: 'flash' });
    });
    w.flames.end(); w.scorch.done(); w.glow.done();
    const burns = g.started && !run.disposed, crackles = w.crackle.set(burns ? 0.65 * Math.sqrt(clamp(all / 8, 0, 1)) : 0, 1, BLAZE);
    w.roar.set(burns ? clamp(all / 11, 0, 0.4) * (crackles ? 0.6 : 1) : 0, 0.75 + 0.1 * Math.sin(w.t * 3));
  },
  /** The smoke: out of the front door, up the house, out of the doors of the upper floors */
  haze(run, cam, dt) {
    const w = run.dl, g = run.state.game;
    if (cam.position.distanceTo(_a.set(418, 0, -300)) > 420) return;
    w.smokeT += (run.phase === 'done' ? 1.4 : 8.5) * FX_SHARE * dt;
    while (w.smokeT >= 1) {
      w.smokeT--;
      const door = Math.random() < 0.55, B = STACKS.B, r = Math.random();
      let x, y, z;
      if (door) { x = B.o.x + B.u.x * 3.06 + B.n.x * (0.4 + r); z = B.o.z + B.u.z * 3.06 + B.n.z * (0.4 + r); y = GROUND + 2.2; } else {
        const list = g.groups.filter((q) => q.here && q.left && q.air < 85), q = list[Math.floor(Math.random() * list.length)];
        if (!q) continue;
        const at = balcony(q.stack, q.floor, q.s + (Math.random() - 0.5) * 3.4, 0.25);
        x = at.x; y = at.y + 1.6 + Math.random() * 0.6; z = at.z;
      }
      const k = 0.16 + 0.1 * Math.random(), n = B.n;
      w.smoke.spawn({ x, y, z, vx: n.x * 0.35 + 0.25, vy: 0.9 + Math.random() * 0.7, vz: n.z * 0.35 - 0.35, drag: 0.1, life: door ? 7 : 3.6, size0: door ? 1.0 : 0.6, size1: door ? 6 : 3, alpha: door ? 0.4 : 0.26, r: k * 1.05, g: k, b: k, kind: 'smoke' });
    }
  }
};

export const DREHLEITER_FEATURES = { turntableLadder };
