import * as THREE from 'three/webgpu';
import { BEAMS, CHAMBERS, FLEE_WAY, HALL, ORE, RIDE_CART, SHUT, chamberOf, createOre, inCover, oreCave, oreGoal, oreMult, orePoints, oreWish, stepOre } from './missions-data-mine-ore.js';
import { mineSeedOfDay } from './missions-data-mine.js';
import { clamp, lerp, mineRandom, noise3, wayAt } from './mine-cave.js';
import { Builder, MineWorld, PHONE, Things, WOOD, cartGeometry, lantern, rails, rockColour, signMesh, stoneGeometry, thingGeometry, timbers, walkWish } from './mine-world.js';
import { RideView } from './missions-mine-ride.js';
import { POSES } from './mission-people.js';
import { chosenFigure } from './player-figure.js';
import { rescueHud, styleOnce } from './missions-blaulicht.js';
import { live } from './police-kit.js';
import { msg } from './messages.js';
import { el } from './dom.js';

// js/missions-mine-ore.js
// Ore in the Silberberg, drawn and played (js/missions-data-mine-ore.js has the rules, js/mine-world.js the means): the main
// gallery with its three chambers, the powder's gauge, the burning fuse, the ore that flies out of the wall, the stones,
// the collapse behind the player; then the cart (js/missions-mine-ride.js).

const LAMP = [1, 0.62, 0.3], V = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const CSS = `
.mi-fill { position: fixed; left: 50%; bottom: 24%; transform: translateX(-50%); z-index: 12; width: 300px; height: 26px; border-radius: 13px; background: rgba(12, 10, 8, 0.82); box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.4); overflow: hidden; pointer-events: none; } .mi-fill[hidden] { display: none; }
.mi-fill > i { position: absolute; top: 0; bottom: 0; background: rgba(66, 190, 110, 0.55); } .mi-fill > u { position: absolute; top: 0; bottom: 0; background: rgba(255, 212, 94, 0.85); } .mi-fill > b { position: absolute; left: 0; top: 5px; bottom: 5px; border-radius: 8px; background: #f3eee2; }
@media (max-height: 520px) { .mi-fill { width: 230px; height: 20px; bottom: 30%; } }
`;

/** The lanterns of the ore level */
function oreLamps(cave) {
  const L = [], at = (x, z, h, o = {}) => L.push({ x, y: cave.floor(x, z) + h, z, c: LAMP, s: 2.5, r: 13, ...o });
  for (const [x, z] of [[1.5, 4], [-1.6, 11]]) at(x, z, 2.3, { s: 1.9, r: 9 });
  L.push({ x: 0, y: 2.6, z: -1.5, c: [0.75, 0.88, 1.05], s: 6, r: 15, flame: false }); // (the daylight at the portal)
  at(HALL[0], HALL[1], 4.4, { s: 4.4, r: 15, size: 1.5 }); at(5.4, 26.4, 2.4, { s: 1.6, r: 8 });
  for (let s = 8; s < 72; s += PHONE ? 11 : 8.5) { const m = s + 23, k = m < 44 ? [2, 0, 23, 44] : m < 70 ? [-5, 2, 44, 70] : [6, -3, 70, 96], x = k[1] + (k[0] * (m - k[2])) / (k[3] - k[2]); at(x + (Math.round(s) % 2 ? 1.75 : 1.8), m, 2.45, { s: 2.1, r: 11 }); }
  for (const c of CHAMBERS) {
    const fx = Math.sin(c.face), fz = Math.cos(c.face);
    for (const a of [-1.05, 1.05]) at(c.c[0] + Math.sin(c.face + a) * (c.r - 0.9), c.c[1] + Math.cos(c.face + a) * (c.r - 0.9), 2.7, { s: 4.2, r: 17, size: 1.3 });
    at(c.c[0] - fx * (c.r - 1.6) - fz * 3.4, c.c[1] - fz * (c.r - 1.6) + 3.4 * Math.sign(fx), 2.6, { s: 2.6, r: 14 });
    at(c.cover[0] - 1.75, c.cover[1], 2.3, { c: [0.42, 1, 0.55], s: 1.9, r: 7 }); // (green: into cover)
  }
  return L;
}

export class OreView {
  constructor(run, door, audio) {
    styleOnce('mine-ore-css', CSS);
    this.run = run; this.audio = audio;
    const W = this.world = new MineWorld(run, door, { people: 1, glows: 230 }), cave = oreCave({ voxel: PHONE ? 0.62 : 0.5 });
    cave.build();
    const seed = run.state.seed ??= Number(new URLSearchParams(location.search).get('seed')) || mineSeedOfDay(), lamps = oreLamps(cave), b = new Builder(5);
    this.build(b, cave, lamps);
    this.level = W.addLevel(cave, lamps, b, (x, y, z, nx, ny) => {
      const c = rockColour(x, y, z, ny);
      if (y < 0.25) return c;
      // (the veins: on the chambers' faces, a thin one along the gallery that leads to them)
      for (const q of CHAMBERS) {
        const dx = x - q.c[0], dz = z - q.c[1], d = Math.hypot(dx, dz);
        if (d > q.r + 2) continue;
        const a = Math.atan2(dx, dz) - q.face, w = Math.abs(a - Math.round(a / 6.2832) * 6.2832), band = Math.abs(y - (1.75 + 0.9 * Math.sin(w * 2.6 + q.id * 2) + (w * d) * 0.16));
        c[3] = d > q.r * 0.55 ? clamp(1.05 - band * 0.62 - Math.max(0, w - 0.75) * 0.75, 0, 1) : 0;
      }
      if (!c[3]) c[3] = clamp(0.75 - Math.abs(y - 1.5 - Math.sin(z * 0.21) * 0.8) * 0.75, 0, 1) * clamp(noise3(x * 0.12, 3, z * 0.12) * 2.4 - 1.15, 0, 1);
      return c;
    });
    this.game = run.state.game = createOre(seed, cave);
    this.stones = new Things(W, stoneGeometry(3, 1), 170); this.oreThings = new Things(W, stoneGeometry(9, 0, 0.45), 46, { sparkle: 0.9 }); this.carts = new Things(W, cartGeometry(), 1);
    this.props = new Things(W, thingGeometry((q) => { q.cyl(0.14, 0.14, 0.42, 0, 0, 0, 0xffffff, 10); q.cyl(0.15, 0.15, 0.03, 0, 0.12, 0, 0x7a6a5a, 10).cyl(0.15, 0.15, 0.03, 0, -0.12, 0, 0x7a6a5a, 10); }), 10); // (sticks of powder, the tamping)
    this.beams = new Things(W, thingGeometry((q) => { q.beam([0, 0, 0], [0, 4.3, 0], 0.32, 0.32, 0xffffff, { round: true }); }), 12);
    this.arrow = new Things(W, thingGeometry((q) => { q.cyl(0.34, 0, 0.6, 0, 0.3, 0, 0xffffff, 4); }), 2);
    // (the rock that shuts a chamber or the gallery: its lumps, once)
    const rnd = mineRandom(4), heap = (x, z, r, n, h) => Array.from({ length: n }, () => { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * r; return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: rnd() * h * (1 - (d / r) * 0.55), s: 0.45 + rnd() * 0.75, a: rnd() * 6 }; });
    this.shut = SHUT.map((q) => heap(q.x, q.z, q.r + 0.4, PHONE ? 26 : 40, 4));
    this.rubble = CHAMBERS.map((c) => heap(c.c[0] + Math.sin(c.face) * (c.r - 1.2), c.c[1] + Math.cos(c.face) * (c.r - 1.2), 2.3, 14, 0.9));
    this.cartAt = [...CHAMBERS[0].cart]; this.cartYaw = 0; this.load = 0; this.flown = new Map();
    this.me = W.person({ model: chosenFigure(), outfit: 'mineVisitor', seed: 0.3 }); this.me.wear({ skis: false, poles: false, pack: true });
    W.show(this.level);
    this.me.place(W.origin.x + this.game.w.x, W.origin.z + this.game.w.z, 0, W.ground);
    for (const c of CHAMBERS) { const s = signMesh(W, 'Cover', 1.5, 0.46, { bg: '#1c6b3a', fg: '#ffffff' }); s.position.set(c.cover[0] - 0.1, cave.floor(...c.cover) + 2.05, c.cover[1] + 1.78); s.rotation.y = Math.PI; s.material.color.set(0xffffff); this.level.group.add(s); }
    this.hud = rescueHud(run, [{ id: 'time', label: 'Time', colour: '#ffb545' }, { id: 'load', label: 'Basket', colour: '#6fb8ff' }]);
    this.fill = el('div', 'mi-fill'); const green = el('i'), gold = el('u'); this.bar = el('b');
    green.style.left = `${ORE.green[0] * 100}%`; green.style.width = `${(ORE.green[1] - ORE.green[0]) * 100}%`; gold.style.left = `${ORE.mark[0] * 100}%`; gold.style.width = `${(ORE.mark[1] - ORE.mark[0]) * 100}%`;
    this.fill.append(green, gold, this.bar); this.fill.hidden = true; document.body.append(this.fill);
    this.hold = { act: false, brake: false };
    this.hud.root.hidden = false;
  }
  /** What stands in the mine: timber, rails, the shelters, the barrels */
  build(b, cave, lamps) {
    const line = (z) => (z < 44 ? ((z - 23) / 21) * 2 : z < 70 ? 2 - ((z - 44) / 26) * 5 : -3 + ((z - 70) / 26) * 6), yawAt = (z) => Math.atan2(line(z + 0.5) - line(z - 0.5), 1);
    for (const z of [1.2, 5.6, 10, 14.4]) timbers(b, 0, 0, z, 0, 2.05, 3.1);
    for (const z of [32.5, 38.5, 50.5, 56, 62.5, 77, 83, 89.5]) timbers(b, line(z), 0, z, yawAt(z), 2.45, 3.3);
    for (const c of CHAMBERS) { const dx = c.c[0] - c.mouth[0], dz = c.c[1] - c.mouth[1], l = Math.hypot(dx, dz); for (const d of [3.4, 6.4]) timbers(b, c.mouth[0] + (dx / l) * d, 0, c.mouth[1] + (dz / l) * d, Math.atan2(dx, dz), 2.5, 3.5); }
    rails(b, Array.from({ length: 74 }, (_, i) => { const z = 22 + i; return { x: line(Math.max(23, z)) - 1.2, y: 0, z }; }));
    rails(b, Array.from({ length: 11 }, (_, i) => ({ x: 4 + i, y: 0, z: 23.5 })));
    for (const l of lamps) if (l.flame !== false) lantern(b, l.x, l.y, l.z);
    // the shelters: a wall of stout planks across half the gallery, sandbags before it
    for (const c of CHAMBERS) {
      const [x, z] = c.cover, y = 0;
      for (let k = 0; k < 6; k++) b.box(0.42, 1.75 + (k % 2) * 0.08, 0.14, x - 1.02 + k * 0.4 - 0.05, y + 0.88, z + 1.9, 0xa8713c, { rz: (k % 3 - 1) * 0.02 });
      b.beam([x - 1.3, 0.5, z + 1.8], [x + 1.2, 0.5, z + 1.8], 0.14, 0.12, 0x7a5230).beam([x - 1.3, 1.4, z + 1.8], [x + 1.2, 1.4, z + 1.8], 0.14, 0.12, 0x7a5230).beam([x - 1.0, 1.5, z + 1.75], [x - 0.9, 0, z + 0.7], 0.14, 0.14, 0x7a5230).beam([x + 0.8, 1.5, z + 1.75], [x + 0.7, 0, z + 0.7], 0.14, 0.14, 0x7a5230);
      for (let k = 0; k < 7; k++) b.box(0.56, 0.24, 0.36, x - 1 + (k % 4) * 0.6 + (k > 3 ? 0.3 : 0), y + 0.13 + (k > 3 ? 0.23 : 0), z + 2.3, 0xb9a67c, { ry: ((k * 7) % 5 - 2) * 0.06, grain: 0.7 });
      // in the chamber: the drilled holes with a chalk ring, a barrel of powder, crates, tools
      for (const h of c.holes) {
        const p = cave.hit(h.x, 1.35, h.z, Math.sin(h.a), 0, Math.cos(h.a), 5) || h;
        h.wall = { x: p.x - Math.sin(h.a) * 0.12, y: 1.35, z: p.z - Math.cos(h.a) * 0.12 };
        b.put(new THREE.TorusGeometry(0.27, 0.035, 6, 22), 0xf4efe2, { m: new THREE.Matrix4().makeRotationY(h.a).setPosition(h.wall.x, 1.35, h.wall.z), grain: 0 }).cyl(0.17, 0.17, 0.12, h.wall.x, 1.35, h.wall.z, 0x0b0908, 14, { rx: Math.PI / 2, ry: h.a, grain: 0 });
      }
      const s = Math.sin(c.face), k = Math.cos(c.face), bx = c.c[0] - s * 2.6, bz = c.c[1] + 4.6;
      for (const [dx, dz] of [[0, 0], [0.75, 0.2]]) { b.cyl(0.3, 0.3, 0.78, bx + dx, 0.39, bz + dz, 0xa0683a, 12); for (const y of [0.12, 0.66]) b.cyl(0.315, 0.315, 0.05, bx + dx, y, bz + dz, 0x4d5058, 12); }
      b.box(0.8, 0.5, 0.55, bx + k - 0.9, 0.25, bz + 0.3, 0x8a5c33, { ry: 0.4 }).beam([bx - 1.2, 0, bz + 0.9], [bx - 1.35, 1.2, bz + 1.35], 0.05, 0.05, 0xb98a55).box(0.5, 0.07, 0.07, bx - 1.35, 1.2, bz + 1.35, 0x7d8089, { ry: 0.5 });
      // props that hold the roof
      for (const a of [-2.2, 2.2]) b.beam([c.c[0] + Math.sin(c.face + a) * (c.r - 1.4), 0, c.c[1] + Math.cos(c.face + a) * (c.r - 1.4)], [c.c[0] + Math.sin(c.face + a) * (c.r - 1.7), c.h * 0.62, c.c[1] + Math.cos(c.face + a) * (c.r - 1.7)], 0.34, 0.34, WOOD, { round: true });
    }
    // the hall: a bench, crates, the boarded mouth of the old haulage gallery with its warning
    b.box(2.2, 0.09, 0.4, -4.6, 0.5, 26.5, 0xa8713c, { ry: 0.7 }).box(0.09, 0.5, 0.36, -5.3, 0.25, 27.1, 0x7a5230, { ry: 0.7 }).box(0.09, 0.5, 0.36, -3.9, 0.25, 25.9, 0x7a5230, { ry: 0.7 });
    for (const [x, z, s, r] of [[-5.4, 20.4, 0.9, 0.3], [-4.4, 19.6, 0.7, 0.9], [-5.2, 20.3, 0.55, 0.1]]) b.box(s, s * 0.8, s, x, s * 0.4 + (s < 0.6 ? 0.72 : 0), z, 0x9a6a3c, { ry: r });
    for (const s of [-1, 1]) b.beam([7.4, 0, 23.5 + s * 1.9], [7.4, 3.2, 23.5 + s * 1.7], 0.28, 0.28, WOOD, { round: true });
    b.beam([7.4, 3.3, 21.4], [7.4, 3.3, 25.6], 0.32, 0.32, WOOD, { round: true });
  }
  actions() {
    const g = () => this.game, r = () => g().phase === 'ride';
    return [
      { id: 'mi-act', kind: 'hold', primary: true, when: () => !r(), label: () => { const q = g(); return q.phase === 'charge' && q.at !== 'fuse' ? 'Hold: pour the powder' : q.at === 'fuse' ? 'Light the fuse' : q.at === 'on' ? 'On to the next chamber' : 'Act'; }, touchLabel: () => { const q = g(); return q.phase === 'charge' && q.at !== 'fuse' ? msg('Powder', 'Pulver') : q.at === 'fuse' ? msg('Light', 'Anzünden') : q.at === 'on' ? msg('Onward', 'Weiter') : 'Act'; }, icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: (on) => { this.hold.act = on; } },
      { id: 'mi-duck', kind: 'hold', primary: true, when: r, label: 'Get down', icon: 'i-chevron-down', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: (on) => { this.hold.act = on; } },
      { id: 'mi-brake', kind: 'hold', primary: true, when: r, label: 'Brake', icon: 'i-press', keys: ['KeyS'], kbd: ['S'], keyboard: false, pad: 'x', run: (on) => { this.hold.brake = on; } },
      { kind: 'hint', kbd: ['W', 'A', 'S', 'D'], label: 'walk', when: () => !r() }, { kind: 'hint', kbd: ['A', 'D'], label: 'lean', when: r }
    ];
  }
  update(run, dt, cm, act) {
    const g = this.game;
    dt = Math.min(dt, 0.1);
    let input;
    if (g.phase === 'ride') { const k = cm.keys, n = (v) => (v === true ? 1 : +v || 0); input = { left: n(k.left), right: n(k.right), duck: act || this.hold.act, brake: Math.max(n(k.backward), this.hold.brake ? 1 : 0) }; } else input = { ...walkWish(cm, this.world.cam.yaw), act: act || this.hold.act };
    const was = `${g.phase}${g.at}${g.blast}`;
    for (let left = dt; left > 1e-5; left -= 1 / 60) stepOre(g, this.bot?.(g, 1 / 60) || input, Math.min(left, 1 / 60)); // (bot: a test plays it, js/missions-data-mine-ore.js oreBot)
    for (const e of g.events) this.event(e);
    g.events.length = 0;
    if (was !== `${g.phase}${g.at}${g.blast}`) run.hooks.actions?.notify();
  }
  event(e) {
    const { audio: A, world: W, hud: H, game: g } = this, c = chamberOf(g);
    if (this.ride && e.kind !== 'phase') return;
    if (e.kind === 'filled') { if (e.how === 'mark') { H.flash(msg('Just right! +{n}', 'Genau richtig! +{n}', { n: e.n }), 'is-gold', 1.2); A.good(); } else if (e.how === 'good') { H.flash(msg('Good +{n}', 'Gut +{n}', { n: e.n }), 'is-good', 1.1); A.good(); } else { H.flash(e.how === 'over' ? 'Too much powder: the roof will suffer' : 'Not much powder: less ore', 'is-bad', 1.6); A.bad(); } A.loop('water', 0); } else if (e.kind === 'pour') A.loop('water', 0.1, 2600);
    else if (e.kind === 'phase' && e.phase === 'fuse') { H.flash('It burns! Into cover!', 'is-gold', 2); A.burst({ s: 0.4, v: 0.3, type: 'highpass', hz: 3000 }); } else if (e.kind === 'phase' && e.phase === 'charge' && g.blast) H.flash('That one is finished. On to the next chamber', 'is-good', 2.4);
    else if (e.kind === 'phase' && e.phase === 'flee') { H.flash('The mountain is coming down! To the cart!', 'is-bad', 3); A.quake(4); W.shake = 1; } else if (e.kind === 'phase' && e.phase === 'board') { this.boardT = 0; A.thud(); } else if (e.kind === 'phase' && e.phase === 'ride') { this.fill.hidden = true; this.ride = new RideView(this, g.ride); this.run.hooks.actions?.notify(); } else if (e.kind === 'blast') this.blast(c, e.safe);
    else if (e.kind === 'late') { H.flash(msg('In at the last moment! +{n}', 'Im letzten Augenblick! +{n}', { n: e.n }), 'is-gold', 1.8); A.good(); } else if (e.kind === 'cover') H.flash(msg('Safe in cover +{n}', 'Sicher in Deckung +{n}', { n: e.n }), 'is-good', 1.4);
    else if (e.kind === 'open') H.flash(msg('Not in cover! {n}', 'Nicht in Deckung! {n}', { n: e.n }), 'is-bad', 1.8);
    else if (e.kind === 'pick') { if (e.ore === 'silver') { A.silver(); H.flash(msg('Silver! {n}', 'Silber! {n}', { n: e.n }), 'is-gold', 1.2); } else A.pick(g.basket.length); if (e.full) H.flash('The basket is full: to the cart', 'is-gold', 1.6); } else if (e.kind === 'bank') { A.tip(e.k); H.flash(msg('{k} pieces in the cart +{n}', '{k} Stück im Wagen +{n}', { k: e.k, n: e.n }), 'is-good', 1.5); this.load = Math.min(1, this.load + e.k / 40); this.run.hooks.flashPoints?.(e.n); W.puff(this.cartAt[0], 1.2, this.cartAt[1], { n: 4, size: 0.5 }); } else if (e.kind === 'stone') {
      const d = Math.hypot(e.x - g.w.x, e.z - g.w.z), y = W.level.cave.floor(e.x, e.z);
      if (e.r > 2) { A.slab(); W.shake = Math.max(W.shake, 1.2 - d * 0.06); W.puff(e.x, y + 0.2, e.z, { n: 14, size: 1.6, spread: 2.4, up: 1, alpha: 0.6 }); } else { A.stone(0, clamp(0.55 - d * 0.03, 0.08, 0.5)); W.shake = Math.max(W.shake, 0.45 - d * 0.06); W.puff(e.x, y + 0.15, e.z, { n: 5, size: 0.7, spread: 0.6 }); }
    } else if (e.kind === 'knock') { A.thud(); W.shake = Math.max(W.shake, 0.9); if (e.n) H.flash(msg('Ouch! {n} pieces spilt', 'Autsch! {n} Stück verschüttet', { n: e.n }), 'is-bad', 1.4); else if (e.why === 'stone') H.flash('Ouch!', 'is-bad', 1); } else if (e.kind === 'crack') { A.creak(); H.flash('A slab is coming loose!', 'is-bad', 1.5); } else if (e.kind === 'warn') { A.creak(0.16); A.quake(5); H.flash('Out, the chamber is coming down!', 'is-bad', 2.4); } else if (e.kind === 'collapse') {
      A.slab(); A.quake(2.4); W.shake = 1.3;
      const q = SHUT[e.chamber]; this.fell = e.chamber; this.fellT = 0;
      W.puff(q.x, 1, q.z, { n: 26, size: 2, grow: 3.4, spread: 3, up: 0.8, life: 2.6, alpha: 0.7, vx: -Math.sin(CHAMBERS[e.chamber].face) * 3 });
      if (!e.inside) H.flash('The chamber has come down', '', 1.6);
    } else if (e.kind === 'buried') H.flash(e.n ? msg('Too late: the basket is lost ({n})', 'Zu spät: Der Korb ist verloren ({n})', { n: e.n }) : 'Too late: just got out', 'is-bad', 2.2);
    else if (e.kind === 'caught') { H.flash(msg('The dust has caught you {n}', 'Der Staub hat dich erwischt {n}', { n: e.n }), 'is-bad', 1.5); A.whoosh(0.6); } else if (e.kind === 'aboard') { H.flash(e.n ? msg('Into the cart! +{n}', 'In den Wagen! +{n}', { n: e.n }) : 'Into the cart!', 'is-gold', 2); A.good(); }
  }
  blast(c, safe) {
    const { world: W, audio: A } = this;
    A.loop('fuse', 0); A.blast(); W.shake = safe ? 1.15 : 1.6; this.flash = 1; this.flashAt = c;
    const fx = Math.sin(c.face), fz = Math.cos(c.face), x = c.c[0] + fx * (c.r - 1.5), z = c.c[1] + fz * (c.r - 1.5);
    W.puff(x, 1.4, z, { n: 30, size: 2, grow: 3.6, spread: 2.6, up: 1.4, life: 3.4, alpha: 0.75, vx: -fx * 5, vz: -fz * 5 });
    W.puff(c.mouth[0], 1.2, c.mouth[1], { n: 16, size: 1.6, grow: 3, spread: 1.4, up: 0.5, life: 2.6, alpha: 0.5, vz: -2.6 });
  }

  after(cam, dt) {
    const g = this.game, W = this.world, w = g.w;
    dt = Math.min(dt, 0.05);
    this.hud.root.hidden = !live(this.run) || g.phase === 'done';
    if (this.ride) { this.ride.after(cam, dt); return; }
    const T = W.t, cave = this.level.cave, c = chamberOf(g), goal = oreGoal(g), near = (p, d) => Math.hypot(p[0] - w.x, p[1] - w.z) < d;
    for (const q of [this.stones, this.oreThings, this.carts, this.props, this.beams, this.arrow, W.marks]) q.begin();
    // --- the camera: closer in the galleries, higher and farther in the chambers; along the way on the flight
    const inRoom = Math.hypot(w.x - c.c[0], w.z - c.c[1]) < c.r + 1 && g.phase !== 'flee', pouring = !!g.holding, moving = Math.hypot(w.vx, w.vz);
    let follow = w.heading, rate = moving > 0.5 ? 1.15 : 0;
    if (g.phase === 'flee' || g.phase === 'board') { const p = wayAt(FLEE_WAY, g.fleeS + 3); follow = Math.atan2(p.tx, p.tz); rate = 4; } else if (g.phase === 'fuse' && g.pt < 1.2) { const v = oreWish(g, ...c.cover); follow = Math.atan2(v.x, v.z); rate = 3.4; } else if (pouring) rate = 3;
    // (behind the timber: the camera looks back over it to where the blast will come from)
    const hides = (g.phase === 'fuse' || (g.phase === 'gather' && g.pt < 1)) && inCover(g) && moving < 0.8; if (hides) { follow = Math.atan2(c.mouth[0] - c.cover[0], c.mouth[1] - c.cover[1]); rate = 3; }
    W.chase(cam, dt, { x: w.x, y: w.y, z: w.z, follow, rate, dist: pouring ? 3 : inRoom ? 7.2 : 4.6, pitch: pouring ? 0.2 : inRoom ? 0.6 : 0.3, high: 1.45 });
    // --- the player
    const f = this.me, o = W.origin; f.shown = W.cam.dist > 0.9;
    f.step(dt, o.x + w.x, o.z + w.z, w.heading, W.ground); W.lightPerson(f, w.x, w.y, w.z);
    if (w.down > 0.05) { this.fallen = Math.min(1, (this.fallen || 0) + dt * 7); } else this.fallen = Math.max(0, (this.fallen || 0) - dt * 3.5);
    Q.setFromAxisAngle(UP, w.heading);
    this.crouch = clamp((this.crouch || 0) + (hides && (g.phase === 'gather' || g.burn < 3) ? 4 : -4) * dt, 0, 1);
    if (this.crouch > 0 && !(this.fallen > 0)) f.strike(POSES.kneel, o.x + w.x, o.y + w.y, o.z + w.z, Q, { k: this.crouch });
    else if (this.fallen > 0) f.strike(POSES.kneel, o.x + w.x, o.y + w.y, o.z + w.z, Q, { k: Math.min(1, this.fallen) });
    else if (pouring) { const h = c.holes[g.holding - 1].wall; V.set(o.x + h.x - Math.sin(w.heading) * 0.15, o.y + h.y + 0.05, o.z + h.z - Math.cos(w.heading) * 0.15); f.reach(1, V, V.clone().set(-Math.cos(w.heading), -0.4, Math.sin(w.heading)), 1); }
    // (the ore in the basket on the back)
    const back = Math.sin(w.heading) * 0.27, side = Math.cos(w.heading) * 0.27;
    if (f.shown && !this.fallen) g.basket.forEach((q, i) => this.oreThings.add(w.x - back + Math.cos(i * 2.4) * 0.09, w.y + 1.4 + Math.floor(i / 3) * 0.07, w.z - side + Math.sin(i * 2.4) * 0.09, { rx: i, ry: i * 2, s: 0.09, tint: ORE.kinds[q.kind].colour, glow: 0.25 }));
    // --- the lamps: the helmet's, the fuse's or the blast's
    const hx = Math.sin(w.heading), hz = Math.cos(w.heading); W.lamp(0, w.x + hx * 0.3, w.y + 1.85, w.z + hz * 0.3, 1.5, 1.32, 1.02); W.L.dir.value.set(hx * 0.95, -0.28, hz * 0.95).normalize(); W.L.cone.value = 0.75;
    W.lamp(1, 0, -99, 0, 0, 0, 0); W.lamp(2, 0, -99, 0, 0, 0, 0);
    const G = W.glows; G.begin(cam.quaternion);
    this.flash = Math.max(0, (this.flash || 0) - dt * 1.7);
    // --- the holes, the powder in them, the fuse
    if (g.phase === 'charge' || g.phase === 'fuse') {
      const H = g.holes[g.blast];
      c.holes.forEach((h, i) => { const q = H[i], p = h.wall; if (q.done) { this.props.add(p.x - Math.sin(h.a) * 0.06, p.y, p.z - Math.cos(h.a) * 0.06, { rx: Math.PI / 2, ry: h.a, s: [0.9, 0.5, 0.9], tint: 0xd03a2c, glow: 0.3 }); } else { G.add(p.x, p.y, p.z, 1.1 + 0.2 * Math.sin(T * 5), 0.5, 0.36, 0.1); W.marks.add(1, h.x, w.y * 0 + cave.floor(h.x, h.z) + 0.07, h.z, 0.8, 0xffd45e, { alpha: goal?.i === i ? 1 : 0.5 }); } });
      // (the cord on the ground from the vein to its end)
      const all = H.every((q) => q.done);
      if (all) {
        const wall = c.holes[1].wall, burnt = g.phase === 'fuse' ? 1 - g.burn / g.burnOf : 0, N = 26;
        for (let i = Math.floor(burnt * N); i <= N; i++) { const k = i / N, x = lerp(c.fuse.x, wall.x, k) + Math.sin(k * 9) * 0.35 * (1 - k), z = lerp(c.fuse.z, wall.z, k) + Math.cos(k * 7) * 0.3 * (1 - k), y = cave.floor(x, z) + 0.07 + Math.max(0, k - 0.86) * 9; this.stones.add(x, y, z, { s: [0.05, 0.05, 0.05], tint: 0xe8dcc0, glow: 0.35 }); if (i === Math.floor(burnt * N) && g.phase === 'fuse') this.spark = { x, y: y + 0.05, z }; }
      }
      if (g.phase === 'fuse' && this.spark) {
        const p = this.spark, k = 0.8 + 0.4 * Math.random(); W.lamp(1, p.x, p.y + 0.3, p.z, 2.4 * k, 1.4 * k, 0.5 * k); G.add(p.x, p.y, p.z, 1.3 * k, 1.5, 0.8, 0.25);
        for (let i = 0; i < 5; i++) G.add(p.x + (Math.random() - 0.5) * 0.6, p.y + Math.random() * 0.5, p.z + (Math.random() - 0.5) * 0.6, 0.1, 2.4, 1.6, 0.6);
        this.audio.loop('fuse', clamp(0.24 - Math.hypot(p.x - w.x, p.z - w.z) * 0.005, 0.05, 0.24));
      }
    }
    if (this.flash > 0) { const q = this.flashAt, k = this.flash ** 2 * 26, x = q.c[0] + Math.sin(q.face) * (q.r - 3), z = q.c[1] + Math.cos(q.face) * (q.r - 3); W.lamp(1, x, 2.2, z, 2.6 * k, 1.7 * k, 0.8 * k); G.add(x, 2, z, 9 * this.flash, 2.4, 1.3, 0.5); }
    // --- the ore on the ground
    if (g.phase === 'gather') {
      for (const q of g.chunks) {
        const age = g.t - q.born;
        if (q.taken) { const k = (q.goneT = (q.goneT || 0) + dt) / 0.2; if (k < 1) this.oreThings.add(lerp(q.x, w.x, k), lerp(q.y || 0, w.y + 1.3, k), lerp(q.z, w.z, k), { s: 0.24 * (1 - k * 0.5), rx: k * 6, tint: ORE.kinds[q.kind].colour, glow: 0.6 }); continue; }
        const y = cave.floor(q.x, q.z) + 0.2, k = clamp(age / 0.65, 0, 1), s = q.kind === 'silver' ? 0.32 : 0.27; q.y = y;
        const x = lerp(q.fx, q.x, k), z = lerp(q.fz, q.z, k), fly = Math.sin(k * Math.PI) * 1.9;
        this.oreThings.add(x, y + fly + (k < 1 ? (1 - k) * 1 : 0), z, { rx: q.id + (1 - k) * 9, ry: q.id * 2.1 + (q.kind === 'silver' ? T * 1.5 : 0), s, tint: ORE.kinds[q.kind].colour, glow: q.kind === 'silver' ? 0.55 : 0.24 });
        if (k >= 1 && age > 0) { const tw = Math.max(0, Math.sin(T * 2.3 + q.id * 1.9)) ** 6; if (q.kind === 'silver') { G.add(x, y + 0.12, z, 1.5, 0.34, 0.42, 0.6); G.add(x, y + 0.25, z, 0.3 + tw * 0.5, 1.1, 1.2, 1.5); } else if (tw > 0.1) G.add(x + 0.08, y + 0.15, z, 0.45 * tw, 0.9, 0.9, 0.85); }
      }
      for (const r of this.rubble[g.blast]) this.stones.add(r.x, r.y * 0.6 + 0.1, r.z, { rx: r.a, ry: r.a * 2, s: r.s * 0.75, tint: 0x8d8072 });
    }
    // --- the stones that fall, the rock that shuts the chambers
    W.fallingStones(g.rocks, this.stones, dt);
    this.fellT = (this.fellT || 0) + dt;
    this.shut.forEach((heap, i) => { if (i < g.blast + (g.phase === 'flee' || g.phase === 'board' ? 1 : 0) && near([SHUT[i].x, SHUT[i].z], 34)) { const k = i === this.fell ? clamp(this.fellT * 1.6, 0, 1) : 1; for (const r of heap) this.stones.add(r.x, r.y * k + (1 - k) * 4.5, r.z, { rx: r.a, ry: r.a * 2, s: r.s, tint: 0x8d8072 }); } });
    if (g.phase === 'gather' && ORE.gather[g.blast] - g.pt < ORE.warn) { W.shake = Math.max(W.shake, 0.5); if (Math.random() < dt * 14) { const a = Math.random() * 6.28, r = Math.random() * c.r * 0.9; W.trickle(c.c[0] + Math.cos(a) * r, c.c[1] + Math.sin(a) * r, 0, c.h * 0.85); } }
    // --- the cart
    if (g.phase === 'flee' || g.phase === 'board') { this.cartAt = [...RIDE_CART]; this.cartYaw = Math.PI / 2; } else { const to = c.cart, k = 1 - Math.exp(-dt * 0.9); this.cartAt[0] = lerp(this.cartAt[0], to[0], k); this.cartAt[1] = lerp(this.cartAt[1], to[1], k); this.cartYaw = [0.095, -0.19, 0.227][g.blast]; }
    const [cx, cz] = this.cartAt;
    this.carts.add(cx, 0.02, cz, { ry: this.cartYaw });
    for (let i = 0; i < 12 * this.load; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.1; this.oreThings.add(cx + Math.cos(a) * r, 0.72 + 0.3 * this.load + (i % 3) * 0.05, cz + Math.sin(a) * r * 1.5, { rx: i, ry: i, s: 0.19, tint: i % 3 ? 0xb9cbe4 : 0xe79a2c, glow: 0.12 }); }
    // --- the flight: the fallen timbers, the collapse behind
    if (g.phase === 'flee' || g.phase === 'board') {
      for (const q of BEAMS) { const p = wayAt(FLEE_WAY, q.s), k = clamp((g.fleeS + 17 - q.s) / 4, 0, 1), y = cave.floor(q.x, q.z), lean = lerp(0.12, 1.15, k * k); if (g.fleeS < q.s + 12) for (const m of [0, 0.4]) this.beams.add(q.x - p.tz * q.side * (1.0 - m * 0.3) + p.tx * m, y, q.z + p.tx * q.side * (1.0 - m * 0.3) + p.tz * m, { q: Q.setFromAxisAngle(V.set(p.tx * q.side, 0, p.tz * q.side), lean + m * 0.3).clone(), tint: 0xb07c49, probe: W.probe(q.x, y + 1.2, q.z) }); }
      this.front(dt, g.front, FLEE_WAY, g.fleeS);
      this.audio.loop('rumble', clamp(0.95 - (g.fleeS - g.front) * 0.03, 0.25, 0.9)); W.shake = Math.max(W.shake, clamp(0.75 - (g.fleeS - g.front) * 0.035, 0.18, 0.7));
      if (g.phase === 'board') { this.boardT += dt; if (this.boardT > 0.75) W.dark(true, 0.35); }
    } else this.audio.loop('rumble', g.phase === 'gather' ? 0.05 + 0.25 * (g.pt / ORE.gather[g.blast]) ** 3 : 0);
    // --- where to: a ring and an arrow over the goal, arrows on the ground
    this.guide(goal, c);
    for (const q of [this.stones, this.oreThings, this.carts, this.props, this.beams, this.arrow]) q.end();
    W.frame(cam, dt); W.marks.end(); G.end();
    this.audio.drip(dt); this.audio.loop('hum', 0.05);
    // --- the display
    const h = g.holding ? g.holes[g.blast][g.holding - 1] : null; this.fill.hidden = !h; if (h) this.bar.style.width = `${h.fill * 100}%`;
    const left = g.phase === 'gather' ? Math.max(0, ORE.gather[g.blast] - g.pt) : g.phase === 'fuse' ? g.burn : 0, of = g.phase === 'gather' ? ORE.gather[g.blast] : g.burnOf || 1;
    this.hud.update(dt, { points: orePoints(g), mult: g.phase === 'gather' ? oreMult(g) : 1, rows: { time: { f: left / of, text: `${Math.ceil(left)} s`, low: left < 5, hidden: !left }, load: { f: g.basket.length / ORE.basket, text: `${g.basket.length}/${ORE.basket}`, hidden: g.phase !== 'gather' } } });
  }
  /** The wall of dust and stones at `s` of the way */
  front(dt, s, way, me) {
    const W = this.world; this.frontT = (this.frontT || 0) + dt * (PHONE ? 14 : 30);
    const at = Math.max(1, Math.max(s, me - 24));
    while (this.frontT > 1) { this.frontT--; const p = wayAt(way, at - Math.random() * 3), k = (Math.random() - 0.5) * 3.6; W.dust.spawn({ x: p.x - p.tz * k, y: 0.4 + Math.random() * 2.4, z: p.z + p.tx * k, vx: p.tx * 3.4, vz: p.tz * 3.4, vy: 0.3, life: 1.1 + Math.random() * 0.7, size0: 1.5, size1: 3.8, r: 0.44, g: 0.38, b: 0.31, alpha: 0.62, drag: 0.8 }); }
    for (let i = 0; i < 16; i++) { const p = wayAt(way, Math.max(0, at - 1 - (i % 5) * 1.1)), k = ((i * 0.618) % 1 - 0.5) * 4.2, q = (W.t * 2.2 + i * 0.37) % 1; this.stones.add(p.x - p.tz * k, 3.3 - 3 * q * q, p.z + p.tx * k, { rx: W.t * 4 + i, ry: i, s: 0.4 + (i % 4) * 0.16, tint: 0x8d8072 }); }
  }
  guide(goal, c) {
    const W = this.world, g = this.game, w = g.w, cave = this.level.cave;
    if (g.phase === 'gather' && (goal || g.basket.length)) W.marks.add(1, c.cart[0], 0.07, c.cart[1], ORE.bank, 0x6fb8ff, { alpha: goal ? 1 : 0.45 });
    if (g.phase === 'fuse') W.marks.add(1, c.cover[0], 0.07, c.cover[1], 1.9, inCover(g) ? 0x8df0b4 : 0x3fe07a, { alpha: 1 });
    if (!goal) return;
    const y = cave.floor(goal.x, goal.z), d = Math.hypot(goal.x - w.x, goal.z - w.z), col = goal.kind === 'cover' ? 0x3fe07a : goal.kind === 'cart' || goal.kind === 'ride' ? 0x6fb8ff : 0xffd45e;
    if (goal.kind === 'fuse') W.marks.add(1, goal.x, y + 0.07, goal.z, 0.9, col);
    if (d > 1.4) this.arrow.add(goal.x, y + (goal.kind === 'hole' ? 2.1 : 2.3) + Math.sin(W.t * 3.4) * 0.12, goal.z, { ry: W.t * 1.6, tint: col, glow: 0.9 });
    // (the way there, three arrows ahead on the ground)
    if (d < 5) return;
    const p = { x: w.x, z: w.z }, off = (W.t * 1.4) % 1;
    for (let i = 0; i < 22; i++) {
      const v = oreWish({ ...g, w: p }, goal.x, goal.z); p.x += v.x * 0.5; p.z += v.z * 0.5;
      if (i > 3 && (i - 4) % 5 === 0) W.marks.add(2, p.x + v.x * off * 2.5, cave.floor(p.x, p.z) + 0.08, p.z + v.z * off * 2.5, 0.42, col, { yaw: Math.atan2(v.x, v.z), alpha: 0.9 * Math.sin(Math.PI * clamp((i - 4 + off * 5) / 20, 0.05, 0.95)) });
    }
  }
  leave() { this.ride?.leave(); this.ride = null; this.hud.root.remove(); this.fill.remove(); this.world.leave(); this.audio.quiet(); }
}
