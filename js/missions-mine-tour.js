import * as THREE from 'three/webgpu';
import { BRIDGE, ESCAPE, GATE_S, NODES, PILE, PLACES, QUIZ, TOUR, UP_WAY, answerTour, createTour, depthAt, lowCave, stepTour, tourGoal, tourPoints, upCave } from './missions-data-mine-tour.js';
import { mineSeedOfDay } from './missions-data-mine.js';
import { clamp, lerp, noise3, wayAt, wayOn, wrapPi } from './mine-cave.js';
import { Builder, MineWorld, PHONE, Things, WOOD, lantern, rails, rockColour, stoneGeometry, thingGeometry, timbers, walkWish, waterMesh, dayMesh } from './mine-world.js';
import { CUE_CSS } from './missions-mine-ride.js';
import { POSES } from './mission-people.js';
import { chosenFigure } from './player-figure.js';
import { rescueHud, styleOnce } from './missions-blaulicht.js';
import { live } from './police-kit.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-mine-tour.js
// The tour with Jöri, drawn and played (js/missions-data-mine-tour.js has the rules, js/mine-world.js the means). Upstairs the
// show mine: St Barbara among her candles, the water wheel, the vein, the footbridge that goes plank by plank. Downstairs
// the old workings in the dark: the glimmer of a knock running through the rock, the arrow of the answer, the water, the
// rocks over Jöri, the flood behind the two of them on the way up to the day.

const CSS = `
.mi-ping { position: fixed; left: 50%; top: 50%; width: min(56vh, 420px); height: min(56vh, 420px); margin: calc(min(56vh, 420px) / -2) 0 0 calc(min(56vh, 420px) / -2); z-index: 12; pointer-events: none; opacity: 0; transition: opacity 0.35s; } .mi-ping.is-on { opacity: 1; transition: opacity 0.05s; }
.mi-ping > i { position: absolute; left: 50%; top: -14px; width: 0; height: 0; margin-left: -22px; border: 22px solid transparent; border-top: 0; border-bottom: 34px solid #ffd45e; filter: drop-shadow(0 0 9px rgba(255, 190, 70, 0.9)); }
.mi-near { position: fixed; left: 50%; top: 62%; transform: translateX(-50%); z-index: 12; pointer-events: none; font: 800 19px/1.2 system-ui, sans-serif; color: #ffe2a0; text-shadow: 0 2px 8px #000; opacity: 0; transition: opacity 0.4s; } .mi-near.is-on { opacity: 1; }
.mi-pull { position: fixed; left: 50%; bottom: 25%; transform: translateX(-50%); z-index: 12; width: 280px; height: 24px; border-radius: 12px; overflow: hidden; background: rgba(12, 10, 8, 0.82); box-shadow: 0 0 0 2px var(--c, #8df0b4); pointer-events: none; } .mi-pull[hidden] { display: none; } .mi-pull > b { position: absolute; left: 0; top: 0; bottom: 0; background: var(--c, #8df0b4); }
@media (max-height: 520px) { .mi-near { font-size: 15px; top: 66%; } .mi-pull { width: 210px; height: 18px; bottom: 32%; } }
@media (max-width: 560px) and (min-height: 521px) { .mi-pull { bottom: 37%; } }
`;
const LAMP = [1, 0.64, 0.32], BLUE = [0.3, 0.62, 1], V = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const LYING = { ...POSES.sit, hipR: [-0.55, 0, 0], spine: [0.3, 0, 0], hands: [[0.42, 0.1, -0.2], [-0.2, 0.36, 0.34]], elbows: [[0.4, 0.4, -1], [-1, -0.2, -0.3]] };

function upLamps(cave) {
  const L = [], at = (x, z, h, o = {}) => L.push({ x, y: cave.floor(x, z) + h, z, c: LAMP, s: 2.6, r: 13, ...o });
  L.push({ x: 0, y: 2.6, z: -1.5, c: [0.75, 0.88, 1.05], s: 6, r: 15, flame: false });
  at(1.6, 6, 2.35); at(-1.6, 14, 2.35); at(5.2, 24, 3.4, { s: 3 });
  for (const [x, z, h] of [[-5.3, 28.1, 1.0], [-5.3, 31, 1.0], [-4.7, 28.6, 0.75], [-4.7, 30.6, 0.75]]) at(x, z, h, { s: 1.7, r: 9, size: 0.55 });
  at(4.2, 34.4, 2.5); at(6.4, 42.6, 2.5); at(10.2, 50, 3, { s: 3.4 }); at(11.4, 64, 3, { s: 3.6, r: 16 }); at(23.6, 66, 3.2, { s: 4, r: 17, size: 1.3 }); at(22.8, 50.4, 3.2, { s: 4, r: 17, size: 1.3 }); at(26.6, 58.5, 9.3, { c: BLUE, s: 5, r: 17, flame: false });
  at(10, 71.4, 2.7, { s: 3, r: 10 }); at(15, 76, 2.7, { s: 3, r: 10 }); at(8.6, 81, 2.5); at(4.4, 89, 3, { s: 3.4, r: 14 }); at(11.4, 92.6, 3, { s: 3.4, r: 14 }); at(4.6, 117, 3, { s: 3.4, r: 15 }); at(12.6, 114.6, 3, { s: 3, r: 14 });
  for (const [x, y, z] of [[5, -9, 101], [11, -13, 106], [8, -17, 103.5]]) L.push({ x, y, z, c: BLUE, s: 7, r: 18, flame: false });
  return L;
}
function lowLamps(cave) {
  const L = [], node = (id, h, o) => { const [x, z] = NODES[id]; L.push({ x, y: cave.floor(x, z) + h, z, c: BLUE, s: 1.3, r: 10, flame: false, ...o }); };
  L.push({ x: 0, y: 8, z: 0, c: BLUE, s: 5, r: 13, flame: false }); // (what falls down the shaft)
  for (const id of ['L', 'D', 'E', 'M']) node(id, 1.6, { c: [0.3, 1, 0.75], s: 1.3, r: 8 });
  for (const id of ['A', 'B', 'C', 'F', 'K']) node(id, 2.6, { s: 0.9 });
  for (let s = 16; s < ESCAPE.length - 6; s += PHONE ? 13 : 10) { const p = wayAt(ESCAPE, s), k = Math.round(s / 10) % 2 ? 1.75 : -1.75, x = p.x - p.tz * k, z = p.z + p.tx * k; L.push({ x, y: cave.floor(p.x, p.z) + 2.4, z, c: s < GATE_S + 4 ? [1, 0.4, 0.2] : LAMP, s: 2.5, r: 13 }); }
  const e = wayAt(ESCAPE, ESCAPE.length); L.push({ x: e.x + e.tx, y: cave.floor(e.x, e.z) + 2.6, z: e.z + e.tz, c: [0.95, 1.05, 1.15], s: 15, r: 30, flame: false });
  return L;
}

export class TourView {
  constructor(run, door, audio, talk) {
    styleOnce('mine-cue-css', CUE_CSS); styleOnce('mine-tour-css', CSS);
    this.run = run; this.audio = audio; this.talk = talk;
    const W = this.world = new MineWorld(run, door, { people: 2, glows: 200 }), voxel = PHONE ? 0.65 : 0.5, up = upCave({ voxel }), low = lowCave({ voxel: PHONE ? 0.7 : 0.55 });
    up.build(); low.build();
    const seed = run.state.seed ??= Number(new URLSearchParams(location.search).get('seed')) || mineSeedOfDay();
    this.game = run.state.game = createTour(seed, { up, low });
    const lu = upLamps(up), bu = new Builder(6), ll = lowLamps(low), bl = new Builder(7);
    this.buildUp(bu, up, lu); this.buildLow(bl, low, ll);
    this.up = W.addLevel(up, lu, bu, (x, y, z, nx, ny) => { const c = rockColour(x, y, z, ny, { cool: y < -1 ? 0.9 : 0.1 }); if (y > 0.3) { const d = Math.hypot(x - 16.8, z - 73); c[3] = d < 5 ? clamp(1.05 - Math.abs(y - 1.6 - (z - 73) * 0.32) * 0.6 - d * 0.08, 0, 1) : clamp(noise3(x * 0.13, 5, z * 0.13) * 2.4 - 1.3, 0, 0.8) * clamp(1 - Math.abs(y - 1.7) * 0.7, 0, 1); } return c; });
    this.low = W.addLevel(low, ll, bl, (x, y, z, nx, ny) => { const c = rockColour(x, y, z, ny, { cool: y > 7 ? 0 : 0.7 }); return c; });
    // the wheel, its pond and the water that drives it; the water downstairs, the flood's tongue
    this.wheel = new Things(W, wheelGeometry(), 1); this.wheelA = 0; this.wheelV = 0.75;
    this.pond = waterMesh(W, 6.4, 12.4, { colour: 0x1f5b66 }); this.pond.position.set(24.4, 0.26, 58.5);
    this.shaftWater = waterMesh(W, 34, 24, { colour: 0x17465a }); this.shaftWater.position.set(8, -18.6, 103.5);
    this.sea = waterMesh(W, 130, 150, { colour: 0x1d5566, alpha: 0.78 }); this.sea.position.set(12, 0, 50);
    this.tongue = waterMesh(W, 1, 1, { colour: 0x2d7a8c, alpha: 0.9, flow: 0.5 }); this.tongue.geometry.dispose(); this.tongue.geometry = tongueGeometry(low);
    { const e = wayAt(ESCAPE, ESCAPE.length), day = dayMesh(9, 7); day.position.set(e.x + e.tx * 0.6, low.floor(e.x, e.z) + 2, e.z + e.tz * 0.6); day.rotation.y = Math.atan2(e.tx, e.tz); this.low.group.add(day); }
    this.stones = new Things(W, stoneGeometry(3, 1), 120); this.planks = new Things(W, thingGeometry((b) => { b.box(1.75, 0.08, 1.02, 0, 0, 0, 0xffffff); }), 40); this.rope = new Things(W, thingGeometry((b) => { b.beam([0, 0, 0], [0, 1, 0], 0.05, 0.05, 0xffffff, { round: true }); }), 44);
    this.lamps = new Things(W, thingGeometry((b) => lantern(b, 0, 0, 0)), 1); this.gem = new Things(W, stoneGeometry(9, 0, 0.45), 10, { sparkle: 1 }); this.arrow = new Things(W, thingGeometry((q) => { q.cyl(0.34, 0, 0.6, 0, 0.3, 0, 0xffffff, 4); }), 1);
    this.me = W.person({ model: chosenFigure(), outfit: 'mineVisitor', seed: 0.3 }); this.jo = W.person({ model: 'm02', outfit: 'mineGuide', seed: 0.7, tall: 1.02 });
    for (const f of [this.me, this.jo]) f.wear({ skis: false, poles: false, pack: false });
    W.show(this.up); const g = this.game, o = W.origin; this.me.place(o.x + g.w.x, o.z + g.w.z, 0, W.ground); this.jo.place(o.x, o.z + 6, Math.PI, W.ground);
    this.hud = rescueHud(run, [{ id: 'water', label: 'Water', colour: '#4fb4e8' }, { id: 'near', label: 'Knocking', colour: '#ffd45e' }], { mult: false }); this.hud.root.hidden = false;
    this.ping = el('div', 'mi-ping'); this.ping.append(el('i')); this.near = el('div', 'mi-near'); this.cue = el('div', 'mi-cue'); this.sign = el('i'); this.word = el('span'); this.cue.append(this.sign, this.word); this.pull = el('div', 'mi-pull'); this.pullB = el('b'); this.pull.append(this.pullB); this.pull.hidden = true;
    document.body.append(this.ping, this.near, this.cue, this.pull);
    this.hold = { act: false }; this.offT = []; this.pingT = 0; this.stepT = 0; this.nearT = 0;
  }
  buildUp(b, cave, lamps) {
    for (const l of lamps) if (l.flame !== false && l.size !== 0.55) lantern(b, l.x, l.y, l.z);
    for (const z of [1.2, 5.6, 10, 14.4, 18.6]) timbers(b, 0, 0, z, 0, 2.05, 3.1);
    for (const s of [36, 41, 72, 80, 85]) { const p = wayAt(UP_WAY, s); timbers(b, p.x, 0, p.z, Math.atan2(p.tx, p.tz), 2.4, 3.3); }
    rails(b, Array.from({ length: 58 }, (_, i) => { const p = soft(UP_WAY, i + 0.5); return { x: p.x - p.tz * -1.15, y: 0, z: p.z + p.tx * -1.15 }; }));
    // St Barbara: her niche, the figure with the tower, the candles, flowers
    const [sx, sz] = PLACES.shrine; b.group(sx - 1.1, 0, sz, Math.PI / 2, () => {
      b.box(2.3, 0.75, 1.0, 0, 0.37, 0, 0x8d8375, { grain: 0.9 }).box(2.5, 0.12, 1.15, 0, 0.8, 0, 0xa89c8a, { grain: 0.7 });
      for (const e of [-1, 1]) b.cyl(0.13, 0.16, 2.3, e * 1.05, 2.0, -0.1, 0xa89c8a, 9, { grain: 0.6 });
      b.put(new THREE.TorusGeometry(1.05, 0.15, 7, 18, Math.PI), 0xa89c8a, { m: new THREE.Matrix4().makeTranslation(0, 3.12, -0.1), grain: 0.6 });
      b.cyl(0.2, 0.4, 1.2, 0, 1.45, 0, 0xb02f35, 14, { grain: 0 }).cyl(0.23, 0.44, 1.05, 0, 1.4, -0.06, 0x24508c, 12, { grain: 0 }).cyl(0.17, 0.22, 0.34, 0, 2.15, 0, 0xb02f35, 12, { grain: 0 });
      b.put(new THREE.SphereGeometry(0.15, 14, 10), 0xf0c8a2, { m: new THREE.Matrix4().makeTranslation(0, 2.5, 0.02), grain: 0, vary: 0 }).put(new THREE.SphereGeometry(0.17, 12, 8, 0, 6.3, 0, 1.7), 0x6d4524, { m: new THREE.Matrix4().makeTranslation(0, 2.53, -0.03), grain: 0, vary: 0 }).cyl(0.17, 0.15, 0.09, 0, 2.68, 0, 0xf0c040, 8, { grain: 0 });
      b.put(new THREE.TorusGeometry(0.27, 0.018, 6, 24), 0xffd45e, { m: new THREE.Matrix4().makeTranslation(0, 2.56, -0.12), grain: 0 });
      b.cyl(0.1, 0.12, 0.5, 0.34, 1.98, 0.2, 0xd8cdb8, 8, { grain: 0 }).cyl(0.13, 0.1, 0.07, 0.34, 2.26, 0.2, 0xd8cdb8, 8, { grain: 0 }).beam([0.15, 2.1, 0.05], [0.33, 1.95, 0.2], 0.09, 0.09, 0xb02f35).beam([-0.16, 2.1, 0.05], [-0.26, 1.85, 0.24], 0.09, 0.09, 0xb02f35);
      for (let i = 0; i < 9; i++) b.cyl(0.09, 0.03, 0.12, -0.9 + i * 0.22, 0.92, 0.42, [0xe8485a, 0xf2c23c, 0xf4efe2][i % 3], 6, { grain: 0 });
    });
    for (const l of lamps) if (l.size === 0.55) b.cyl(0.045, 0.05, 0.26, l.x, l.y - 0.18, l.z, 0xf4ead0, 8, { grain: 0 });
    // the wheel's bearings, the pond's rim, the flume above it with its water
    b.box(0.5, 0.5, 13, 21.0, 0.25, 58.5, 0x8d8375, { grain: 1 }).box(7, 0.5, 0.5, 24.4, 0.25, 52.1, 0x8d8375, { grain: 1 }).box(7, 0.5, 0.5, 24.4, 0.25, 64.9, 0x8d8375, { grain: 1 });
    for (const x of [22.7, 25.9]) { for (const e of [-1, 1]) b.beam([x, 0, 58.5 + e * 1.7], [x, 4.4, 58.5 + e * 0.25], 0.32, 0.32, WOOD); b.box(0.4, 0.4, 1, x, 4.4, 58.5, 0x6d4a28); }
    b.box(0.95, 0.07, 9, 24.3, 9.0, 63.2, 0x8a5c33).box(0.07, 0.42, 9, 23.85, 9.2, 63.2, 0x9a6a3c).box(0.07, 0.42, 9, 24.75, 9.2, 63.2, 0x9a6a3c); for (const z of [60.6, 66]) for (const x of [23.7, 24.9]) b.beam([x, 0, z], [x, 9, z], 0.2, 0.2, WOOD, { round: true });
    b.box(1.6, 0.07, 0.4, 14.2, 0.95, 48.2, 0x9a6a3c).box(1.2, 0.8, 0.5, 6.4, 0.4, 83.6, 0x9a6a3c, { ry: 0.3 });
    // the posts of the footbridge, a board of warning
    for (const z of [BRIDGE.from - 0.9, BRIDGE.to + 0.9]) for (const x of [-1, 1]) b.beam([BRIDGE.x + x, -0.3, z], [BRIDGE.x + x, 1.45, z], 0.24, 0.24, WOOD, { round: true });
    void cave;
  }
  buildLow(b, cave, lamps) {
    for (const l of lamps) if (l.flame !== false) lantern(b, l.x, l.y, l.z);
    const seen = [['S', 'A'], ['A', 'L'], ['A', 'B'], ['B', 'D'], ['B', 'C'], ['C', 'E'], ['C', 'F'], ['F', 'K'], ['K', 'M'], ['K', 'J']];
    for (const [p, q] of seen) { const [ax, az] = NODES[p], [bx, bz] = NODES[q], l = Math.hypot(bx - ax, bz - az); for (const d of [0.42, 0.68]) if (d * l > 5) { const x = lerp(ax, bx, d), z = lerp(az, bz, d); timbers(b, x, cave.floor(x, z), z, Math.atan2(bx - ax, bz - az) + (d > 0.5 ? 0.08 : -0.05), 2.35, 3.1, 0x7d5c3c); } }
    for (let s = 9; s < ESCAPE.length - 3; s += 7) { if (Math.abs(s - GATE_S) < 3) continue; const p = wayAt(ESCAPE, s); timbers(b, p.x, cave.floor(p.x, p.z), p.z, Math.atan2(p.tx, p.tz), 2.3, 3.2); }
    // what fell with the bridge, the gate's frame and its winch
    for (let i = 0; i < 9; i++) b.box(1.7, 0.08, 0.26, Math.cos(i * 2.3) * 2.6, cave.floor(0, 0) + 0.12 + (i % 3) * 0.1, Math.sin(i * 2.3) * 2.4, 0xa8713c, { ry: i * 1.3, rz: (i % 3 - 1) * 0.16 });
    const p = wayAt(ESCAPE, GATE_S), y = cave.floor(p.x, p.z), a = Math.atan2(p.tx, p.tz); b.group(p.x, y, p.z, a, () => { for (const x of [-2.1, 2.1]) b.beam([x, 0, 0], [x, 4.0, 0], 0.4, 0.4, WOOD); b.beam([-2.4, 3.7, 0], [2.4, 3.7, 0], 0.4, 0.4, WOOD); b.cyl(0.42, 0.42, 0.12, -1.55, 1.2, -0.75, 0x9a9ca3, 14, { rz: Math.PI / 2 }).cyl(0.09, 0.09, 0.7, -1.7, 1.2, -0.75, 0x5d5f66, 8, { rz: Math.PI / 2 }).box(0.3, 1.2, 0.3, -1.8, 0.6, -0.75, 0x7a5230); });
  }
  actions() {
    const g = () => this.game, asks = () => !!g().quiz;
    const label = () => { const q = g(); return q.phase === 'walk' ? (q.striking ? 'Strike' : 'Go on') : q.phase === 'bridge' ? 'Hold on!' : q.phase === 'search' ? 'Knock' : q.phase === 'free' ? 'Hold: pull' : q.at === 'gate' ? 'Hold: crank' : 'Act'; };
    return [
      { id: 'mt-act', kind: 'hold', primary: true, when: () => !asks(), label, touchLabel: () => ({ free: msg('Pull', 'Ziehen'), escape: g().at === 'gate' ? msg('Crank', 'Kurbeln') : null })[g().phase] || label(), icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: (on) => { this.hold.act = on; } },
      ...[0, 1, 2].map((i) => ({ id: `mt-q${i}`, kind: 'tap', label: 'answer Jöri', keys: [`Digit${i + 1}`], kbd: [String(i + 1)], keyboard: false, pad: ['x', 'y', 'b'][i], when: asks, run: () => this.answer(i) })),
      { kind: 'hint', kbd: ['W', 'A', 'S', 'D'], label: 'walk' }
    ];
  }
  answer(i) { if (!this.game.quiz) return; answerTour(this.game, i); this.talk.ask(null); this.run.hooks.actions?.notify(); }
  update(run, dt, cm, act) {
    const g = this.game, on = act || this.hold.act, input = { ...walkWish(cm, this.world.cam.yaw), act: on };
    const was = `${g.phase}${g.at}${g.quiz}${g.striking}`;
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 60) stepTour(g, this.bot?.(g, 1 / 60) || input, Math.min(left, 1 / 60)); // (bot: a test plays it, js/missions-data-mine-tour.js tourBot)
    for (const e of g.events) this.event(e);
    g.events.length = 0;
    if (was !== `${g.phase}${g.at}${g.quiz}${g.striking}`) run.hooks.actions?.notify();
    if (!g.quiz && !this.talk.quiz.hidden) this.talk.ask(null);
    this.talk.show(g.line);
  }
  event(e) {
    const { audio: A, world: W, hud: H, game: g } = this, cave = g.cave;
    if (e.kind === 'quiz') this.talk.ask(QUIZ[g.quiz], (i) => this.answer(i));
    else if (e.kind === 'answer') { this.talk.ask(null); H.flash(e.right ? msg('Right! +{n}', 'Richtig! +{n}', { n: e.n }) : 'Not quite', e.right ? 'is-good' : 'is-bad', 1.6); if (e.right) A.good(); else A.bad(); } else if (e.kind === 'blow') { A.strike(); W.shake = Math.max(W.shake, 0.5); this.blow = 1; W.puff(PLACES.vein[0] + 2.6, 1.4, PLACES.vein[1], { n: 5, size: 0.4 }); } else if (e.kind === 'nugget') { A.silver(); H.flash(msg('A piece of silver ore! +{n}', 'Ein Stück Silbererz! +{n}', { n: e.n }), 'is-gold', 2); } else if (e.kind === 'crack') { A.creak(0.2); A.crack(); A.quake(3); W.shake = 0.9; this.talk.ask(null); H.flash('The bridge is breaking! Run!', 'is-bad', 2); } else if (e.kind === 'plank') { A.crack(); W.shake = Math.max(W.shake, 0.45); this.gone ??= []; this.gone[e.i] = 0; W.puff(BRIDGE.x, 0, BRIDGE.from + ((e.i + 0.5) / TOUR.planks) * (BRIDGE.to - BRIDGE.from), { n: 3, size: 0.4 }); } else if (e.kind === 'last') { A.crack(); A.crack(); W.shake = 1; } else if (e.kind === 'held') { H.flash(msg('Held on! +{n}', 'Festgehalten! +{n}', { n: e.n }), 'is-gold', 1.8); A.thud(); } else if (e.kind === 'fell') { H.flash('You fall …', 'is-bad', 1.8); A.whoosh(0.8); } else if (e.kind === 'phase') {
      if (e.phase === 'fall') { this.fx = g.w.x; this.fz = g.w.z; } else if (e.phase === 'search') { W.show(this.low); W.dark(false, 1.1); W.cam.yaw = 0.05; A.splash(0.5); A.thud(); W.shake = 0.8; H.flash('Your lamp is out. Knock, and listen!', 'is-gold', 4); } else if (e.phase === 'free') H.flash('Pull! Let go when it creaks', 'is-gold', 3.4); else if (e.phase === 'escape') { A.quake(4); W.shake = 1; }
    } else if (e.kind === 'knock') { A.knock(1, 0, 2); W.glimmerAt(e.x, cave.floor(e.x, e.z) + 1.2, e.z, 1); } else if (e.kind === 'reply') { this.pingT = e.own ? 1.1 : 2.3; this.pingK = e.own ? 0.45 : 1; const a = this.side(); A.knock(clamp(0.16 + e.loud * 0.85, 0.12, 1) * (e.own ? 0.7 : 1), Math.sin(a) * 0.85, 3, e.loud < 0.6); if (!e.own) { this.near.textContent = t(e.nearer > 0 ? 'Nearer' : e.nearer < 0 ? 'Farther away' : g.loud > 0.75 ? 'Quite near' : 'Knock, knock …'); this.near.style.color = e.nearer > 0 ? '#8df0b4' : e.nearer < 0 ? '#ff9484' : '#ffe2a0'; this.nearT = 2.2; } } else if (e.kind === 'find') { A.silver(); H.flash(msg('Silver, forgotten here! +{n}', 'Silber, hier vergessen! +{n}', { n: e.n }), 'is-gold', 2); } else if (e.kind === 'found') { A.good(); H.flash(msg('Jöri! Found +{n}', 'Jöri! Gefunden +{n}', { n: e.n }), 'is-gold', 2.4); } else if (e.kind === 'creak') { A.creak(0.2); W.shake = Math.max(W.shake, 0.35); } else if (e.kind === 'slip') { A.slab(); W.shake = 0.9; H.flash(msg('It slips back! {n}', 'Er rutscht zurück! {n}', { n: e.n }), 'is-bad', 1.5); W.puff(PILE.x, 0.8, PILE.z, { n: 8 }); } else if (e.kind === 'off') { A.stone(0, 0.6); A.good(); H.flash('That one is off!', 'is-good', 1.1); W.puff(PILE.x, 0.6, PILE.z, { n: 5 }); this.offT[e.i] = 0; } else if (e.kind === 'freed') { A.good(); H.flash(msg('He is free! +{n}. Now run!', 'Er ist frei! +{n}. Jetzt raus!', { n: e.n }), 'is-gold', 2.6); } else if (e.kind === 'swept') { A.splash(0.8); W.shake = 0.8; H.flash(msg('The water has you {n}', 'Das Wasser hat dich {n}', { n: e.n }), 'is-bad', 1.5); } else if (e.kind === 'stone') { const d = Math.hypot(e.x - g.w.x, e.z - g.w.z); A.stone(0, clamp(0.5 - d * 0.03, 0.08, 0.5)); W.shake = Math.max(W.shake, 0.4 - d * 0.05); W.puff(e.x, cave.floor(e.x, e.z) + 0.15, e.z, { n: 5, size: 0.7, spread: 0.6 }); } else if (e.kind === 'hit') { A.thud(); W.shake = 0.9; H.flash(msg('Ouch! {n}', 'Autsch! {n}', { n: e.n }), 'is-bad', 1.1); } else if (e.kind === 'gate') { A.slab(); H.flash('The gate is up! On!', 'is-good', 1.6); } else if (e.kind === 'out') { H.flash(msg('Out! +{n}', 'Draussen! +{n}', { n: e.n }), 'is-gold', 2.6); A.good(); }
  }
  /** Where Jöri knocks from, against where the camera looks (+ to the right) */
  side() { const g = this.game, w = g.w, n = NODES[g.way?.to || 'A'], x = g.way?.to === 'J' ? PILE.x : n[0], z = g.way?.to === 'J' ? PILE.z : n[1]; return wrapPi(this.world.cam.yaw - Math.atan2(x - w.x, z - w.z)); }

  after(cam, dt) {
    const g = this.game, W = this.world, w = g.w, G = W.glows, T = W.t, o = W.origin, A = this.audio, up = g.cave === g.up, cave = g.cave;
    dt = Math.min(dt, 0.05);
    this.hud.root.hidden = !live(this.run) || g.phase === 'done';
    if (W.level !== (up ? this.up : this.low)) W.show(up ? this.up : this.low);
    const all = [this.wheel, this.stones, this.planks, this.rope, this.lamps, this.gem, this.arrow, W.marks]; for (const q of all) q.begin();
    G.begin(cam.quaternion);
    this.pond.visible = this.shaftWater.visible = up; this.sea.visible = !up; this.tongue.visible = g.phase === 'escape';
    const moving = Math.hypot(w.vx, w.vz), dark = g.phase === 'search' ? 1 : g.phase === 'free' ? 0.55 : 0;
    this.gloom = lerp(this.gloom ?? 0, up ? 0 : dark, 1 - Math.exp(-dt * 2)); W.L.ambient.value.set(lerp(0.115, 0.085, this.gloom), lerp(0.14, 0.145, this.gloom), lerp(0.19, 0.25, this.gloom));
    // --- the camera
    let follow = w.heading, rate = moving > 0.5 ? 1.15 : 0, dist = 4.6, pitch = 0.24;
    const big = up && (Math.hypot(w.x - 17, w.z - 58) < 11 || (Math.hypot(w.x, w.z - 27) < 6.5) || w.z > 87);
    if (big) { dist = 6.4; pitch = 0.4; }
    if (g.phase === 'bridge') { follow = 0; rate = 4; dist = 5; pitch = 0.42; }
    if (g.phase === 'escape') { const p = wayAt(ESCAPE, g.escS + 3); follow = Math.atan2(p.tx, p.tz); rate = 4; dist = 4.8; pitch = 0.2; }
    if (g.phase === 'free') { follow = Math.atan2(PILE.x - w.x, PILE.z - w.z); rate = 1.5; dist = 4.2; pitch = 0.5; }
    let y = w.y, x = w.x, z = w.z;
    // (Jöri stands and shows something: the camera turns to it as well)
    const shown = g.phase === 'walk' && g.guide.speed < 0.6 && moving < 0.6 && { 1: PLACES.shrine, 3: PLACES.axle, 4: PLACES.vein }[g.stage];
    if (shown && Math.hypot(shown[0] - w.x, shown[1] - w.z) < 16) { follow = Math.atan2(shown[0] - w.x, shown[1] - w.z); rate = 1.6; dist = 5.2; pitch = g.stage === 3 ? 0.06 : 0.22; }
    if (g.phase === 'fall') {
      const k = Math.max(0, g.fallT - (g.saved ? 1.1 : 0.1)); y = -0.4 - k * k * 6; x = this.fx; z = this.fz;
      W.place(cam, dt, x - 2.6, Math.max(y + 3.4, -3), z - 5.4, x, y + 0.6, z); W.cam.set = false;
      if (g.fallT > TOUR.fall - 0.75) W.dark(true, 0.4);
    } else W.chase(cam, dt, { x, y, z, follow, rate, dist, pitch, high: 1.45 });
    // --- the player
    const f = this.me; f.shown = W.cam.dist > 0.9 || g.phase === 'fall'; Q.setFromAxisAngle(UP, w.heading);
    this.move(f, dt, x, z, w.heading, g.phase === 'fall' ? () => o.y + y : W.ground);
    this.down = clamp((this.down || 0) + (w.down > 0.05 ? 7 : -3.5) * dt, 0, 1);
    if (g.phase === 'fall') { f.strike(POSES.stand, o.x + x, o.y + y - 0.9, o.z + z, Q, { hold: [V.set(o.x + x - 0.3, o.y + y + 1.25, o.z + z + 0.4).clone(), V.set(o.x + x + 0.3, o.y + y + 1.25, o.z + z + 0.4).clone()] }); } else if (this.down > 0) f.strike(POSES.kneel, o.x + x, o.y + y, o.z + z, Q, { k: this.down });
    else if (g.pulling) f.strike(POSES.stoop, o.x + x, o.y + y, o.z + z, Q, { k: 1 });
    else if (g.cranking) { const a = T * 6; V.set(o.x + x + Math.sin(w.heading) * 0.5, o.y + y + 1.15 + Math.sin(a) * 0.25, o.z + z + Math.cos(w.heading) * 0.5); f.reach(1, V, V.clone().setY(o.y), 1); f.reach(0, V, V.clone().setY(o.y), 1); } else if (g.striking || this.blow > 0) { this.blow = Math.max(0, (this.blow || 0) - dt * 2.6); V.set(o.x + x + Math.sin(w.heading) * (0.35 + this.blow * 0.3), o.y + y + 1.9 - this.blow * 0.7, o.z + z + Math.cos(w.heading) * (0.35 + this.blow * 0.3)); f.reach(1, V, V.clone().setY(o.y), 0.95); }
    W.lightPerson(f, x, y, z);
    // --- Jöri and his lantern
    const J = g.guide, j = this.jo, jy = up ? J.y : J.y; j.shown = Math.hypot(J.x - x, J.z - z) < 45;
    this.move(j, dt, J.x, J.z, J.heading, W.ground); W.lightPerson(j, J.x, jy, J.z);
    let lx = J.x + Math.sin(J.heading) * 0.35 - Math.cos(J.heading) * 0.38, lz = J.z + Math.cos(J.heading) * 0.35 + Math.sin(J.heading) * 0.38, ly = jy + 1.05;
    const buried = !up && (g.phase === 'search' || g.phase === 'free');
    if (buried) { Q.setFromAxisAngle(UP, Math.PI); j.strike(LYING, o.x + J.x, o.y + jy, o.z + J.z, Q); j.look(dt, V.set(o.x + x, o.y + y + 1.6, o.z + z)); lx = J.x + 1.5; lz = J.z - 1.1; ly = jy + 0.3; } else { j.reach(1, V.set(o.x + lx, o.y + ly + 0.36, o.z + lz), V.clone().setY(o.y), 1); if (up && J.speed < 0.5) { j.mood(g.line ? 'talk' : 'idle'); j.look(dt, V.set(o.x + x, o.y + y + 1.6, o.z + z)); } }
    if (j.shown) { this.lamps.add(lx, ly, lz, { glow: 0.5 }); G.add(lx, ly, lz, 1.5, 0.75, 0.46, 0.18); G.add(lx, ly, lz, 0.3, 2.4, 1.7, 0.8); }
    const fl = 0.92 + 0.08 * Math.sin(T * 9); W.lamp(2, lx, ly + 0.2, lz, 2.6 * fl, 1.65 * fl, 0.8 * fl);
    // the helmet's lamp: a bright cone upstairs, out below, a flicker of it again on the way out
    const hx = Math.sin(w.heading), hz = Math.cos(w.heading), on = up ? 1.35 : g.phase === 'escape' ? 1 : 0; W.lamp(0, x + hx * 0.3, y + 1.85, z + hz * 0.3, 1.5 * on + 0.16 * (1 - Math.min(1, on)), 1.32 * on + 0.24 * (1 - Math.min(1, on)), 1.02 * on + 0.4 * (1 - Math.min(1, on))); W.L.dir.value.set(hx * 0.95, -0.28, hz * 0.95).normalize(); W.L.cone.value = on ? 0.7 : 0; W.lamp(1, 0, -99, 0, 0, 0, 0);
    if (up) this.upstairs(g, dt, G, cave); else this.downstairs(g, dt, G, cave);
    // --- where to
    const goal = tourGoal(g);
    if (goal && goal.kind !== 'guide' && !(goal.kind === 'pile' && Math.hypot(goal.x - x, goal.z - z) < 7) && g.phase !== 'fall' && !g.pulling && !g.cranking) this.arrow.add(goal.x, cave.floor(goal.x, goal.z) + (goal.kind === 'pile' ? 2.7 : 2.4) + Math.sin(T * 3.4) * 0.12, goal.z, { ry: T * 1.6, tint: goal.kind === 'out' ? 0x8df0b4 : 0xffd45e, glow: 0.9 });
    if (goal?.kind === 'guide' && Math.hypot(J.x - x, J.z - z) > 5) for (let i = 0; i < 3; i++) { const s = wayOn(UP_WAY, x, z).s + 2 + i * 1.6 + ((T * 1.4) % 1.6), p = wayAt(UP_WAY, s); if (s < g.guide.s) W.marks.add(2, p.x, 0.08, p.z, 0.42, 0xffd45e, { yaw: Math.atan2(p.tx, p.tz), alpha: 0.85 }); }
    for (const q of all) if (q !== W.marks) q.end();
    W.frame(cam, dt); W.marks.end(); G.end();
    // --- sound and display
    A.drip(dt); A.loop('hum', 0.05);
    if (!up && moving > 0.8 && depthAt(g) > 0.08 && (this.stepT -= dt * moving) < 0) { this.stepT = 1.7; A.splash(0.12 + 0.12 * depthAt(g)); }
    this.pingT = Math.max(0, this.pingT - dt); this.ping.classList.toggle('is-on', this.pingT > 0 && g.phase === 'search'); this.ping.style.opacity = this.pingT > 0 && g.phase === 'search' ? this.pingK : ''; if (this.pingT > 0) this.ping.style.transform = `rotate(${this.side()}rad)`;
    this.nearT = Math.max(0, this.nearT - dt); this.near.classList.toggle('is-on', this.nearT > 0 && g.phase === 'search');
    this.prompt(g);
    this.hud.update(dt, { points: tourPoints(g), rows: { water: { f: clamp((g.water + 0.5) / 1.6, 0, 1), text: `${Math.round(Math.max(0, g.water + 0.5) * 100)} cm`, hidden: up || g.phase === 'escape' }, near: g.phase === 'escape' ? { f: clamp((g.escS - g.flood) / 16, 0, 1), text: `${Math.max(0, Math.round(g.escS - g.flood))} m`, label: 'Water behind', low: g.escS - g.flood < 5 } : { f: g.loud, text: '', label: 'Knocking', hidden: g.phase !== 'search' } } });
  }
  /** A figure's step; from one level to the other at once */
  move(f, dt, x, z, yaw, ground) { const o = this.world.origin; if (f.level !== this.world.level || Math.hypot(o.x + x - f.x, o.z + z - f.z) > 3) { f.level = this.world.level; f.place(o.x + x, o.z + z, yaw, ground); } f.step(dt, o.x + x, o.z + z, yaw, ground); }
  upstairs(g, dt, G, cave) {
    const W = this.world, T = W.t, A = this.audio, w = g.w, stop = g.stage >= 5 || g.phase !== 'walk';
    // the wheel, its water; it runs down when the way goes to the bridge
    this.wheelV = lerp(this.wheelV, stop ? 0 : 0.75, 1 - Math.exp(-dt * 0.5)); this.wheelA += this.wheelV * dt;
    this.wheel.add(24.3, 4.4, 58.5, { rx: this.wheelA, probe: W.probe(22, 4.4, 58.5).map((v) => v * 1.1) });
    const run = this.wheelV / 0.75, d = Math.hypot(w.x - 24, w.z - 58.5); A.loop('wheel', clamp(0.34 - d * 0.009, 0, 0.3) * run); if (run > 0.25 && Math.sin(this.wheelA * 9) > 0.995 && d < 22) A.creak(0.03);
    if (run > 0.15 && Math.random() < dt * (PHONE ? 16 : 34)) W.dust.spawn({ x: 24.3 + (Math.random() - 0.5) * 0.7, y: 8.9, z: 59 + Math.random() * 0.4, vz: 0.5, vy: -1, gravity: 7, life: 1.25, size0: 0.35, size1: 0.8, r: 0.6, g: 0.78, b: 0.88, alpha: 0.7 });
    if (run > 0.15 && Math.random() < dt * 9) W.puff(24.3, 0.5, 60.4, { n: 1, size: 0.8, grow: 2.4, tone: [0.55, 0.7, 0.78], alpha: 0.35 });
    // the bridge: the planks still there, the ones on their way down, the ropes
    const n = TOUR.planks, L = BRIDGE.to - BRIDGE.from, sag = (k) => -0.02 - 0.0 * k, all = g.phase === 'fall';
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, z = BRIDGE.from + k * L, gone = this.gone?.[i];
      const age = gone === undefined ? (all && g.fallT > 0.2 ? (this.allT = g.fallT - 0.2) : 0) : (this.gone[i] += dt), drop = age ? age * age * 6 : 0;
      if (drop < 22) this.planks.add(BRIDGE.x, sag(k) - 0.05 - drop, z, { rx: age * (1.6 + (i % 3)), rz: age * ((i % 2) * 2 - 1) * 1.4 + (g.phase === 'bridge' ? Math.sin(T * 22 + i) * 0.03 : 0), tint: 0xb07a45, probe: W.probe(BRIDGE.x, 1, z) });
    }
    const cut = g.phase === 'fall' ? 99 : (this.gone || []).filter((v) => v !== undefined).length;
    for (const e of [-1, 1]) for (let i = 0; i < n; i++) {
      if (i < cut) continue;
      const at = (k) => [BRIDGE.x + e, 1.3 - 0.5 * Math.sin(Math.PI * k), BRIDGE.from - 0.9 + k * (L + 1.8)], a = at(i / n), b = at((i + 1) / n), q = Q.setFromUnitVectors(UP, V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()).clone();
      this.rope.add(...a, { q, s: [1, Math.hypot(b[1] - a[1], b[2] - a[2]), 1], tint: 0xcbb078, probe: W.probe(BRIDGE.x, 1, a[2]) });
    }
    // the nugget from the vein, in the hand
    if (g.blows >= TOUR.blows && g.phase === 'walk' && g.stage < 5) { const p = { x: w.x + Math.sin(w.heading) * 0.45, z: w.z + Math.cos(w.heading) * 0.45 }; this.gem.add(p.x, w.y + 1.25, p.z, { ry: T * 2, s: 0.13, tint: 0xffffff, glow: 0.6 }); G.add(p.x, w.y + 1.25, p.z, 0.6, 0.4, 0.45, 0.6); }
    A.loop('water', 0); A.loop('rumble', g.phase === 'bridge' ? 0.5 : 0); void cave;
  }
  downstairs(g, dt, G, cave) {
    const W = this.world, T = W.t, A = this.audio, w = g.w;
    this.sea.position.y = g.water + Math.sin(T * 0.9) * 0.015;
    if (depthAt(g) > 0.05 && Math.hypot(w.vx, w.vz) > 0.5) { const k = (T * 1.6) % 1; W.marks.add(1, w.x, g.water + 0.02, w.z, 0.4 + k * 1.1, 0xa8d8e8, { alpha: (1 - k) * 0.5 }); }
    for (const f of g.finds) if (!f.got) { const y = cave.floor(f.x, f.z) + 0.95 + Math.sin(T * 2 + f.x) * 0.06; this.gem.add(f.x, y, f.z, { ry: T, s: 0.26, tint: 0xffffff, glow: 0.5 }); G.add(f.x, y, f.z, 1.7, 0.2, 0.5, 0.42); G.add(f.x, y + 0.1, f.z, 0.3 + 0.2 * Math.sin(T * 3), 0.9, 1.2, 1.2); }
    // the rocks over Jöri: rolled aside one by one, trembling while one pulls
    const spots = [[0.35, 0.55, 0.62, 0.62], [-0.45, 0.5, 0.35, 0.58], [0.0, 1.05, 0.55, 0.52], [0.12, 0.5, -0.12, 0.5]], order = [2, 0, 1, 3];
    if (g.phase !== 'escape' || g.escS < 30) order.forEach((si, i) => { const [sx, sy, sz, s] = spots[si], k = g.rocks[i], off = g.rock > i ? Math.min(1, (this.offT[i] = (this.offT[i] || 0) + dt * 1.9)) : 0, tr = g.pulling && g.rock === i ? Math.sin(T * 34) * 0.02 : 0, e = i % 2 ? 1 : -1; this.stones.add(J0.x + sx + tr + e * off * 1.9 + e * k * 0.25, J0.y + sy * (1 - off * 0.5) + k * 0.22 * (1 - off), J0.z - 0.55 + sz - off * 0.3, { rx: i + off * 4 * e, ry: i * 2, s: s * 1.05, tint: g.phase === 'free' && g.rock === i ? 0xd8c3a4 : 0x9a8b7a, glow: g.phase === 'free' && g.rock === i ? 0.12 : 0 }); });
    if (g.phase === 'free' && g.creak.mode !== 'calm' && Math.random() < dt * 16) W.trickle(PILE.x + (Math.random() - 0.5) * 3, PILE.z + (Math.random() - 0.5) * 3, cave.floor(PILE.x, PILE.z), 5);
    if (g.phase === 'free') W.marks.add(1, PILE.x, cave.floor(PILE.x, PILE.z) + 0.5, PILE.z, 2.3, g.creak.mode === 'calm' ? 0x8df0b4 : 0xff5a34, { alpha: 0.8 });
    W.fallingStones(g.fall, this.stones, dt);
    A.loop('water', g.phase === 'escape' ? clamp(0.55 - (g.escS - g.flood) * 0.025, 0.1, 0.5) : 0.05 + clamp(g.water, 0, 1) * 0.08, 520); A.loop('wheel', 0); A.loop('rumble', g.phase === 'escape' ? 0.3 : g.phase === 'free' && g.creak.mode !== 'calm' ? 0.45 : 0);
    // the gate, wound up; the flood
    const p = wayAt(ESCAPE, GATE_S), y = cave.floor(p.x, p.z), a = Math.atan2(p.tx, p.tz);
    const X = wayAt(ESCAPE, ESCAPE.length), xy = cave.floor(X.x, X.z) + 1.8; if (g.phase === 'escape') { G.add(X.x + X.tx * 1.5, xy, X.z + X.tz * 1.5, 5.5, 1.5, 1.65, 1.8); G.add(X.x + X.tx * 2, xy, X.z + X.tz * 2, 2.6, 3, 3, 3); } // (the day)
    if (g.phase === 'escape') {
      for (let i = 0; i < 7; i++) { const k = -1.62 + i * 0.54; this.rope.add(p.x - p.tz * k, y + g.gate * 2.7, p.z + p.tx * k, { ry: a, s: [9, 3.3, 3], tint: 0xa8713c }); }
      const F = g.flood, geo = this.tongue.geometry; geo.setDrawRange(0, Math.max(0, Math.floor(F / 0.5)) * geo.userData.per); this.tongue.position.y = Math.sin(T * 3) * 0.04;
      this.foam = (this.foam || 0) + dt * (PHONE ? 22 : 48); while (this.foam > 1) { this.foam--; const s = F - Math.random() * 1.6, q = wayAt(ESCAPE, Math.max(0, s)), k = (Math.random() - 0.5) * 4, fy = cave.floor(q.x, q.z); W.dust.spawn({ x: q.x - q.tz * k, y: fy + 0.5 + Math.random() * 0.9, z: q.z + q.tx * k, vx: q.tx * 4.2, vz: q.tz * 4.2, vy: 1.2, gravity: 4, life: 0.75, size0: 0.5, size1: 1.5, r: 0.62, g: 0.78, b: 0.86, alpha: 0.75 }); }
      W.shake = Math.max(W.shake, clamp(0.55 - (g.escS - F) * 0.03, 0.12, 0.5));
    } else for (let i = 0; i < 7; i++) { const k = -1.62 + i * 0.54; this.rope.add(p.x - p.tz * k, y, p.z + p.tx * k, { ry: a, s: [9, 3.3, 3], tint: 0xa8713c }); }
  }
  /** The big word in the middle, the bar of what is being pulled or cranked */
  prompt(g) {
    let c = null, bar = -1;
    if (g.phase === 'bridge') c = g.grab !== null ? ['✊', 'Hold on!', '#ffd45e', true] : ['▲', 'Run!', '#ff8f6a', true];
    else if (g.phase === 'free' && g.at) { const calm = g.creak.mode === 'calm'; c = calm ? ['✊', 'Hold: pull', '#8df0b4', false] : ['✋', 'Let go!', '#ff5a4a', true]; bar = g.rocks[g.rock] ?? -1; } else if (g.at === 'gate') { c = ['↻', 'Hold: crank', '#ffd45e', true]; bar = g.gate; } else if (g.striking) c = ['⚒', 'Strike!', '#ffd45e', true];
    const on = !!c && live(this.run); this.cue.classList.toggle('is-on', on); this.pull.hidden = !on || bar < 0;
    if (!on) return;
    if (this.sign.textContent !== c[0]) this.sign.textContent = c[0];
    const w = t(c[1]); if (this.word.textContent !== w) this.word.textContent = w;
    this.cue.style.setProperty('--c', c[2]); this.pull.style.setProperty('--c', c[2]); this.cue.classList.toggle('is-now', c[3]); if (bar >= 0) this.pullB.style.width = `${bar * 100}%`;
  }
  leave() { this.hud.root.remove(); for (const n of [this.ping, this.near, this.cue, this.pull]) n.remove(); this.talk.show(null); this.talk.ask(null); this.world.leave(); this.audio.quiet(); }
}
const J0 = { x: PILE.x, y: 0.35, z: PILE.z + 0.4 };

/** The way at s with its corners rounded */
function soft(way, s) { const p = { x: 0, z: 0, tx: 0, tz: 0 }; for (let k = -3; k <= 3; k++) { const q = wayAt(way, clamp(s + k * 1.1, 0, way.length)); for (const c of ['x', 'z', 'tx', 'tz']) p[c] += q[c] / 7; } const l = Math.hypot(p.tx, p.tz); p.tx /= l; p.tz /= l; return p; }
/** The wheel, its axle along x: two rims, the spokes, the buckets */
function wheelGeometry() {
  return thingGeometry((b) => {
    const R = 4;
    for (const x of [-0.55, 0.55]) { for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, c = ((i + 1) / 20) * Math.PI * 2; b.beam([x, Math.cos(a) * R, Math.sin(a) * R], [x, Math.cos(c) * R, Math.sin(c) * R], 0.12, 0.42, 0x8a5c33); } for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.beam([x, 0, 0], [x, Math.cos(a) * R, Math.sin(a) * R], 0.12, 0.2, 0xa06b3a); } }
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; b.box(1.1, 0.07, 0.62, 0, Math.cos(a) * (R + 0.02), Math.sin(a) * (R + 0.02), 0xb07c49, { rx: a + 0.6 }); }
    b.cyl(0.26, 0.26, 3.6, 0, 0, 0, 0x6d4a28, 10, { rz: Math.PI / 2 });
  });
}
/** The flood's surface along the way out: a strip every half metre, drawn as far as the water has come */
function tongueGeometry(cave) {
  const pos = [], idx = [], N = 5, step = 0.5, n = Math.ceil(ESCAPE.length / step);
  for (let i = 0; i <= n; i++) { const p = wayAt(ESCAPE, i * step), y = cave.floor(p.x, p.z) + 0.95; for (let j = 0; j <= N; j++) { const k = (j / N - 0.5) * 5.4; pos.push(p.x - p.tz * k, y + 0.12 * Math.sin(i * 1.3 + j * 2), p.z + p.tx * k); } if (i) for (let j = 0; j < N; j++) { const a = (i - 1) * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, b, c, b, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.per = N * 6;
  return g;
}
