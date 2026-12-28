import * as THREE from 'three/webgpu';
import { Fn, float, mix, smoothstep, texture, time, uv, vec2, vec3 } from 'three/tsl';
import { RIDE, laneShift, rideNext, rideSide, rideTrack, trackAt } from './missions-data-mine-ride.js';
import { bakeLight, clamp, lerp, noise3 } from './mine-cave.js';
import { Builder, PHONE, WOOD, dayMesh, lantern, rails, rockColour, timbers, waterMesh } from './mine-world.js';
import { between } from './mission-people.js';
import { styleOnce } from './missions-blaulicht.js';
import { orePoints } from './missions-data-mine-ore.js';
import { live } from './police-kit.js';
import { msg } from './messages.js';
import { el } from './dom.js';
import { hudPanel, meter, setText } from './hud-kit.js';
import { t } from './i18n.js';

// js/missions-mine-ride.js
// The ride on the ore cart, drawn (js/missions-data-mine-ride.js has the track and the rules): the old haulage gallery swept
// along the track, the lake hall and the hall of the waterfall on their trestles, the beams, the forks, the ore on the
// walls, the cart with the player in it; what comes next stands big over the hands (Cue, the tour's too).
// (hud-kit)

const CUE_CSS = `
.mi-cue { display: grid; grid-template-columns: auto auto; align-items: center; gap: 4px 12px; font-size: var(--t-4); font-weight: 750; } .mi-cue > i { font-size: 38px; font-style: normal; line-height: 1; color: var(--tone); } .mi-cue > .hud-row { grid-column: 1 / 3; display: block; min-width: 200px; } .mi-cue .hud-row > b, .mi-cue .hud-row > small { display: none; }
.mi-cue.is-now > i { animation: mi-cue 0.28s infinite alternate; } @keyframes mi-cue { to { transform: scale(1.15); } } .mi-cue.is-ok { opacity: 0.55; } .is-short .mi-cue > i { font-size: 28px; }
`;
/** The one thing to do now: a sign and a word over the hands, a bar under them when it takes a while */
export class Cue {
  constructor(run) {
    styleOnce('mine-cue-css', CUE_CSS);
    this.root = hudPanel(run, 'dock', 'act', 'mi-cue'); this.sign = el('i'); this.word = el('span'); this.bar = meter();
    this.root.append(this.sign, this.word, this.bar.root); this.root.hidden = true;
  }
  show(sign, word, tone, { now = false, ok = false, bar = null } = {}) {
    this.root.hidden = false; this.root.dataset.tone = tone; setText(this.sign, sign); setText(this.word, t(word));
    this.root.classList.toggle('is-now', now); this.root.classList.toggle('is-ok', ok);
    this.bar.set({ hidden: bar === null, f: bar ?? 0, tone });
  }
  hide() { this.root.hidden = true; }
  remove() { this.root.remove(); }
}
const CUE = { duck: ['▼', 'Duck!', 'warn'], brake: ['■', 'Brake!', 'bad'], fast: ['▲', 'Keep going, no brakes!', 'ok'] };
const LEAN = { '-1': ['◀', 'Lean left', 'gold'], 1: ['▶', 'Lean right', 'gold'] }, FORK = { '-1': ['↖', 'Points: left!', 'info'], 1: ['↗', 'Points: right!', 'info'] };
const IN = { hip: [0, 0.8, -0.14], hipR: [0.32, 0, 0], spine: [0.2, 0, 0], head: [-0.25, 0, 0], hands: [[0.4, 0.68, 0.62], [-0.4, 0.68, 0.62]], elbows: [[0.7, -0.5, -0.4], [-0.7, -0.5, -0.4]], feet: [[0.17, 0.08, 0.12], [-0.17, 0.08, -0.16]], feetR: [[0, 0.1, 0], [0, -0.1, 0]], knees: [[0.15, 0, 1], [-0.15, 0, 1]] };
const LOW = { ...IN, hip: [0, 0.36, -0.22], hipR: [0.6, 0, 0], spine: [0.55, 0, 0], head: [-0.5, 0, 0], hands: [[0.38, 0.6, 0.6], [-0.38, 0.6, 0.6]], feet: [[0.18, 0.08, 0.06], [-0.18, 0.08, -0.14]], knees: [[0.35, 0.2, 1], [-0.35, 0.2, 1]] };
const _r = {}, _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const RED = [1, 0.22, 0.12], GREEN = [0.35, 1, 0.5], WARM = [1, 0.62, 0.3], ICE = [0.35, 0.78, 1];

/** The track at s, before its start and after its end straight on */
function at(T, s, side = 0, out = {}) {
  trackAt(T, s, side, out);
  const over = s < 0 ? s : s > T.length ? s - T.length : 0;
  if (over) { out.x += Math.sin(out.a) * over; out.z += Math.cos(out.a) * over; out.y -= out.down * over; }
  return out;
}

export class RideView {
  constructor(view, ride) {
    this.view = view; this.world = view.world; this.ride = ride; this.audio = view.audio;
    const W = this.world, T = this.T = rideTrack();
    // the ore level is not needed any more: gone before the new one comes
    for (const l of W.levels) { l.group.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== W.solid) { o.material.map?.dispose(); o.material.dispose(); } }); l.group.removeFromParent(); }
    view.level.cave.grid = view.level.cave.mesh = null; W.levels = [];
    this.y = 0;
    const level = this.level = { group: new THREE.Group(), lamps: this.lamps(T), field: null, cave: { floor: () => this.y, reach: () => 9 } };
    level.flames = level.lamps.filter((l) => l.flame !== false);
    W.group.add(level.group); W.levels.push(level);
    this.rock(T, level);
    const b = new Builder(8); this.build(b, T, level); W.addBuilt(level, b, false);
    const lake = T.halls.find((h) => h.kind === 'lake'), fall = T.halls.find((h) => h.kind === 'fall');
    for (const [h, up, c] of [[lake, 1.2, 0x1d6f86], [fall, 1.6, 0x2b7f94]]) { const q = at(T, (h.from + h.to) / 2, 0, {}), m = waterMesh(W, 110, 110, { colour: c, alpha: 0.9, flow: 0.03 }); m.removeFromParent(); level.group.add(m); m.position.set(q.x, q.y - q.pit + up, q.z); m.visible = false; h.water = m; }
    this.falls = this.waterfall(T, fall, level); this.fallHall = fall; this.lakeHall = lake;
    W.show(level); W.dark(false, 0.35); W.shake = 0.6;
    W.hull.scale.setScalar(1.5);
    this.cue = new Cue(view.run);
    this.roll = 0; this.bank = 0; this.dustT = 0; this.side = 0; this.camS = 0;
  }
  lamps(T) {
    const L = [], add = (s, side, h, o = {}) => { const p = at(T, s, side, {}); L.push({ x: p.x, y: p.y + h, z: p.z, s0: s, c: WARM, s: 3.1, r: 14, ...o }); };
    const inHall = (s) => T.halls.some((h) => s > h.from - 2 && s < h.to + 2) || T.forks.some((f) => s > f.from - 3 && s < f.to + 3);
    for (let s = 4, k = 0; s < T.length - 10; s += PHONE ? 13 : 10, k++) if (!inHall(s)) add(s, k % 2 ? 1.9 : -1.9, 2.5);
    for (const b of T.beams) for (const e of [-1, 1]) add(b, e * 1.75, 1.95, { c: RED, s: 1.9, r: 8 });
    for (const f of T.forks) { for (const e of [-1, 1]) { add(f.from + 2, e * 2.3, 3.0, { c: e === f.bad ? RED : GREEN, s: 3.4, r: 11, size: 1.5 }); add(f.from + 17, e * 4.4, 2.6, { c: e === f.bad ? RED : WARM, s: 3, r: 12 }); add(f.to - 6, e * 4, 2.6); } }
    for (const h of T.halls) {
      const n = Math.round((h.to - h.from) / 13);
      for (let i = 0; i <= n; i++) { const s = lerp(h.from + 3, h.to - 3, i / n); add(s, (i % 2 ? 1 : -1) * 1.5, 2.1, { s: 2.6, r: 12 }); add(s, (i % 2 ? -1 : 1) * 9.5, -4 - (i % 3), { c: ICE, s: 9, r: 26, flame: false }); add(s, (i % 2 ? 1 : -1) * 8, 6, { c: ICE, s: 5, r: 20, flame: false }); }
    }
    add(T.length + 7, 0, 2.4, { c: [0.95, 1.05, 1.15], s: 16, r: 34, flame: false });
    return L;
  }
  /** The gallery's rock: a ring of points swept along the track */
  rock(T, level) {
    const M = PHONE ? 14 : 20, S0 = -9, n = T.n + 9 + 1, pos = new Float32Array(n * (M + 1) * 3), col = new Float32Array(n * (M + 1) * 4), ore = new Float32Array(n * (M + 1)), idx = [], q = {};
    const mid = [];
    for (let i = 0; i < n; i++) {
      const s = S0 + i; at(T, s, 0, q); mid.push([q.x, q.y + q.h * 0.4, q.z]);
      for (let j = 0; j <= M; j++) {
        // (0 … 0.24: the floor from right to left; then the wall, the roof and the other wall)
        const f = j / M, F = 0.24; let u, v;
        if (f < F) { u = 1 - (2 * f) / F; v = 0; } else { const a = Math.PI * (1 - (f - F) / (1 - F)), c = Math.cos(a), g = Math.sin(a); u = Math.sign(c) * Math.abs(c) ** 0.72; v = Math.abs(g) ** 0.72; }
        const H = q.h + q.pit, rough = 0.7 * noise3(s * 0.4 + 9, j * 0.9, 3) + 0.4 * noise3(s * 0.9, j * 1.7, 8), out = 1 + ((v > 0.01 ? rough : 0) / Math.max(q.w, 2.5)) * (q.w > 6 ? 2.6 : 1), k = (i * (M + 1) + j) * 3, side = u * q.w * out;
        pos[k] = q.x - Math.cos(q.a) * side; pos[k + 1] = q.y - q.pit + v * H * (v > 0.01 ? 1 + rough * 0.05 : 1); pos[k + 2] = q.z + Math.sin(q.a) * side;
        const c = rockColour(pos[k], pos[k + 1], pos[k + 2], v < 0.01 ? 1 : 0, { cool: q.w > 6 ? 0.8 : 0.1 }), o = (i * (M + 1) + j) * 4;
        col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2]; col[o + 3] = 1;
        ore[i * (M + 1) + j] = v > 0.02 && v < 0.9 ? Math.max(T.grabs.reduce((m, g) => (g.side && Math.sign(u) === g.side ? Math.max(m, 1.05 - Math.abs(g.s - s) * 0.22 - Math.abs(v - 0.4)) : m), 0), clamp(noise3(s * 0.08, 1, 4) * 2.6 - 1.45, 0, 0.8) * (1 - Math.abs(v - 0.5) * 1.6)) : 0;
        if (i && j) { const a = (i - 1) * (M + 1) + j - 1, b = a + 1, d = a + M + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // (the way in is to the inside: turned over if the first ring says otherwise)
    const N = g.attributes.normal, k = 12 * (M + 1) + Math.round(M * 0.6), c = mid[12];
    if (N.getX(k) * (c[0] - pos[k * 3]) + N.getY(k) * (c[1] - pos[k * 3 + 1]) + N.getZ(k) * (c[2] - pos[k * 3 + 2]) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setAttribute('ore', new THREE.BufferAttribute(ore, 1));
    g.setAttribute('lit', new THREE.BufferAttribute(bakeLight(pos, g.attributes.normal.array, level.lamps, null), 4, true));
    const m = new THREE.Mesh(g, this.world.solid); m.frustumCulled = false; level.group.add(m);
  }
  build(b, T, level) {
    const P = (s, side = 0) => at(T, s, side, {}), forkAt = (s) => T.forks.find((f) => s >= f.from && s <= f.to), hallAt = (s) => T.halls.find((h) => s >= h.from && s <= h.to), gone = (s) => T.gap && s > T.gap.from - 0.5 && s < T.gap.to - 0.5;
    const one = [], two = [[], []];
    for (let s = -8; s <= T.length + 8; s++) one.push({ ...P(s), s });
    rails(b, one, { skip: (i) => (forkAt(one[i].s) && laneShift(T, one[i].s) > 0.12) || gone(one[i].s) });
    for (const f of T.forks) for (const [k, e] of [[0, -1], [1, 1]]) { two[k] = []; for (let s = f.from; s <= f.to; s++) two[k].push({ ...P(s, laneShift(T, s) * e), s }); rails(b, two[k], { skip: (i) => laneShift(T, two[k][i].s + 0.5) < 0.1 }); }
    for (const l of level.lamps) if (l.flame !== false) lantern(b, l.x, l.y, l.z);
    for (let s = 3; s < T.length; s += 7) { if (hallAt(s) || forkAt(s) || T.beams.some((q) => Math.abs(q - s) < 2)) continue; const p = P(s); timbers(b, p.x, p.y, p.z, p.a, p.w * 0.96, 3.55); }
    // the low beams: a log across at the height of a head, striped
    for (const s of T.beams) { const p = P(s); b.group(p.x, p.y, p.z, p.a, () => { for (let k = 0; k < 8; k++) b.box(0.58, 0.3, 0.3, -2.03 + k * 0.58, 1.86, 0, k % 2 ? 0xf2ede0 : 0xd8301f, { grain: 0.12, vary: 0 }); for (const e of [-1, 1]) b.beam([e * 2.05, 0, 0], [e * 2.0, 3.6, 0], 0.26, 0.26, WOOD, { round: true }); }); }
    // the bends: arrows on the outer wall
    for (const q of T.bends) for (let k = 0; k < 3; k++) {
      const p = P(q.from + 1 + k * 4.5, -q.side * 1.95), e = -q.side; b.group(p.x, p.y + 1.5, p.z, p.a + e * 0.7, () => { b.box(0.05, 0.72, 1.1, 0, 0, 0, 0x1d1b19, { grain: 0 }); for (const u of [-1, 1]) b.box(0.03, 0.17, 0.56, e * 0.05, u * 0.16, 0.0, q.hairpin ? 0xff5a30 : 0xffc62e, { rx: u * 0.72, grain: 0 }); });
    }
    // the forks: a crossbeam with the two lamps, the blocked lane with its boulders and a board
    for (const f of T.forks) {
      const p = P(f.from + 2); b.group(p.x, p.y, p.z, p.a, () => { b.beam([-4.6, 3.7, 0], [4.6, 3.7, 0], 0.3, 0.3, WOOD, { round: true }); for (const x of [-4.5, 0, 4.5]) b.beam([x, 0, 0], [x, 3.7, 0], 0.28, 0.28, WOOD, { round: true }); });
      for (let s = f.from + 10; s < f.to - 8; s += 4) { const c = P(s); b.beam([c.x, c.y, c.z], [c.x, c.y + c.h * 0.95, c.z], 0.34, 0.34, WOOD, { round: true }); }
      const w = P(f.from + 14.5, f.bad * 2.35); b.group(w.x, w.y, w.z, w.a, () => { for (const u of [-1, 1]) b.box(2.4, 0.2, 0.09, 0, 1.0, -0.2, u > 0 ? 0xf2ede0 : 0xd8301f, { rz: u * 0.42, grain: 0.1 }); for (const x of [-0.95, 0.95]) b.beam([x, 0, 0], [x, 1.7, 0], 0.16, 0.16, 0x9a6a3c); });
      this.heaps = (this.heaps || []).concat(Array.from({ length: 10 }, (_, i) => { const q = P(f.from + 16 + (i % 4) * 0.9, f.bad * 2.35 + ((i * 7) % 5 - 2) * 0.42); return { x: q.x, y: q.y + 0.35 + (i > 5 ? 0.7 : 0), z: q.z, s: 0.62 + (i % 3) * 0.2, a: i * 1.7 }; }));
    }
    // the halls: trestles under the track, broken off at the gap, dripstone from the floor
    for (const h of T.halls) {
      for (let s = h.from; s <= h.to; s += 1) {
        const p = P(s); if (p.pit < 1 || gone(s)) continue;
        b.group(p.x, p.y, p.z, p.a, () => { b.box(1.7, 0.08, 0.42, 0, -0.06, 0.2, 0x8a5c33); if (s % 4 < 1) { for (const e of [-1, 1]) { b.beam([e * 0.72, -0.1, 0], [e * 1.7, -p.pit, 0], 0.24, 0.24, WOOD, { round: true }); b.beam([e * 0.8, -1, 0], [-e * 1.35, -p.pit * 0.62, 0], 0.13, 0.13, 0x7a5230); } b.beam([-1.15, -0.2, 0], [1.15, -0.2, 0], 0.26, 0.26, WOOD); } });
      }
      for (let k = 0; k < (PHONE ? 16 : 30); k++) { const s = h.from + 5 + ((k * 0.618) % 1) * (h.to - h.from - 10), e = k % 2 ? 1 : -1, p = P(s, e * (5 + ((k * 0.37) % 1) * 7)), up = 2.5 + ((k * 0.71) % 1) * 5, c = P(s); b.cyl(0.06, 0.5 + (k % 3) * 0.2, up, p.x, c.y - c.pit + up / 2 + 0.4, p.z, 0x8fa3ad, 7, { grain: 0.9 }); if (k % 2) b.cyl(0.45, 0.04, up * 0.8, p.x + 1.5, c.y + c.h - up * 0.3, p.z + 1, 0x8fa3ad, 7, { grain: 0.9 }); }
    }
    if (T.gap) for (const [s, e] of [[T.gap.from - 1.6, 1], [T.gap.to + 0.2, -1]]) { const p = P(s); b.group(p.x, p.y, p.z, p.a, () => { for (const x of [-0.6, 0, 0.6]) b.box(0.4, 0.07, 1.9, x, -0.05 - (e > 0 ? 0 : 0.03), e * 0.7, 0x8a5c33, { rx: e * (x ? 0.1 : -0.06), rz: x * 0.1 }); }); }
    // the gate: boards across the mouth, the day behind it
    const e = P(T.length + 3); timbers(b, e.x, e.y, e.z, e.a, 2.4, 3.5); const d = P(T.length + 5), day = dayMesh(14, 10); day.position.set(d.x, d.y + 2, d.z); day.rotation.y = d.a; level.group.add(day);
  }
  waterfall(T, h, level) {
    const L = this.world.L, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), s = (h.from + h.to) / 2 + 3, p = at(T, s, -10.4, {}), H = p.h + p.pit;
    const n = Fn(() => { const a = texture(L.grain, vec2(uv().x.mul(0.9), uv().y.mul(0.35).add(time.mul(0.42)))), c = texture(L.grain, vec2(uv().x.mul(2.1).add(0.3), uv().y.mul(0.6).add(time.mul(0.66)))); return a.x.mul(0.6).add(c.y.mul(0.5)); })();
    m.colorNode = mix(vec3(0.18, 0.42, 0.52), vec3(0.85, 1.05, 1.15), smoothstep(0.45, 0.78, n)); m.opacityNode = smoothstep(0.25, 0.6, n).mul(0.75).mul(smoothstep(0, 0.12, uv().x)).mul(smoothstep(float(1), float(0.88), uv().x));
    const f = new THREE.Mesh(new THREE.PlaneGeometry(8, H), m); f.position.set(p.x, p.y - p.pit + H / 2, p.z); f.rotation.y = p.a - Math.PI / 2; level.group.add(f);
    return { x: p.x, y: p.y - p.pit + 1.4, z: p.z, s };
  }
  events() {
    const r = this.ride, A = this.audio, H = this.view.hud, W = this.world;
    for (const e of r.events) {
      if (e.kind === 'duck') { H.flash(msg('Under it! +{n}', 'Drunter durch! +{n}', { n: e.n }), 'is-good', 0.9); A.whoosh(0.35); } else if (e.kind === 'beam') { H.flash(msg('Mind your head! {n}', 'Kopf weg! {n}', { n: e.n }), 'is-bad', 1.3); A.thud(); W.shake = 0.9; } else if (e.kind === 'tip') { H.flash(msg('Nearly over: ore lost {n}', 'Fast gekippt: Erz verloren {n}', { n: e.n }), 'is-bad', 1.4); A.slab(); W.shake = 1; this.spill = 1; } else if (e.kind === 'bend') { H.flash(msg('What a bend! +{n}', 'Stark gelegt! +{n}', { n: e.n }), 'is-good', 0.9); } else if (e.kind === 'grab') { H.flash(e.silver ? msg('Silver! {n}', 'Silber! {n}', { n: `+${e.n}` }) : msg('+{n}', '+{n}', { n: e.n }), 'is-gold', 0.9); if (e.silver) A.silver(); else A.pick(6 + r.count.got); } else if (e.kind === 'points') { A.strike(e.side * 0.6); } else if (e.kind === 'fork') { H.flash(msg('Right way! +{n}', 'Richtig abgebogen! +{n}', { n: e.n }), 'is-good', 1.1); A.good(); } else if (e.kind === 'block') { H.flash(msg('Blocked! {n}', 'Verschüttet! {n}', { n: e.n }), 'is-bad', 1.4); A.slab(); W.shake = 1.2; this.crash = 1; } else if (e.kind === 'jump') { H.flash(msg('Jumped it! +{n}', 'Drüber! +{n}', { n: e.n }), 'is-gold', 1.6); A.whoosh(0.6); this.landed = false; } else if (e.kind === 'gap') { H.flash(msg('Too slow for the gap {n}', 'Zu langsam für die Lücke {n}', { n: e.n }), 'is-bad', 1.6); A.slab(); W.shake = 1.4; } else if (e.kind === 'caught') { H.flash(msg('The dust has caught you {n}', 'Der Staub hat dich erwischt {n}', { n: e.n }), 'is-bad', 1.4); A.whoosh(0.6); } else if (e.kind === 'out') { H.flash(e.n ? msg('Daylight! +{n} for the time', 'Tageslicht! +{n} für die Zeit', { n: e.n }) : 'Daylight!', 'is-gold', 2.4); A.good(); A.crack(); }
    }
    r.events.length = 0;
  }
  after(cam, dt) {
    const r = this.ride, T = this.T, W = this.world, V = this.view, g = V.game, A = this.audio;
    this.events();
    for (const o of [V.stones, V.oreThings, V.carts, V.props, V.beams, V.arrow, W.marks]) o.begin();
    // the cart: on its lane, into the bend, tipping, in the air
    const side = rideSide(r), was = this.side; this.side = side;
    const c = at(T, r.s, side, _r), air = r.air > 0 ? Math.sin(Math.PI * (1 - r.air / r.airOf)) * 1.1 : 0, slip = clamp(((side - was) / Math.max(dt, 1e-3)) / Math.max(4, r.v), -0.5, 0.5), yaw = c.a - Math.atan(slip);
    if (r.air <= 0 && this.landed === false) { this.landed = true; A.thud(); W.shake = 0.9; W.puff(c.x, c.y, c.z, { n: 6 }); }
    this.roll = lerp(this.roll, r.tilt * 0.62 * (r.tiltSide || 1), 1 - Math.exp(-dt * 10)); // (tiltSide: to the outside of the bend, + right)
    const pitch = Math.atan(c.down), rattle = (r.air > 0 ? 0 : 1) * Math.sin(r.s * 6.28) * 0.012 * Math.min(1, r.v / 8), y = c.y + 0.04 + air + rattle + Math.abs(Math.sin(this.roll)) * 0.32;
    this.y = c.y; _q.setFromEuler(_e.set(pitch - (air ? 0.08 : 0), yaw, this.roll)); // (about z: the top to the right)
    const probe = W.probe(c.x, c.y + 1, c.z);
    V.carts.add(c.x, y, c.z, { q: _q, probe });
    const local = (x, yy, z) => _m.compose(_vv.set(c.x, y, c.z), _q, _one) && _w.set(x, yy, z).applyMatrix4(_m);
    const n = Math.round(12 * clamp(V.load - r.lost / 1500, 0.15, 1));
    for (let i = 0; i < n; i++) { const a = i * 2.4, d = 0.08 + (i % 4) * 0.09, p = local(Math.cos(a) * d, 0.66 + (i % 3) * 0.05, -0.42 + Math.sin(a) * d); V.oreThings.add(p.x, p.y, p.z, { rx: i, ry: i, s: 0.17, tint: i % 3 ? 0xb9cbe4 : 0xe79a2c, glow: 0.15, probe }); }
    // the rider
    const f = V.me, o = W.origin, lean = r.lean * 0.72 - this.roll * 0.4, foot = local(r.lean * -0.12, 0.47, -0.05);
    f.shown = true; f.wear({ pack: false }); _q2.copy(_q).multiply(_ql.setFromAxisAngle(_z, lean));
    f.step(dt, o.x + c.x, o.z + c.z, yaw, () => o.y + c.y);
    f.strike(between(IN, LOW, clamp(r.duck, 0, 1)), o.x + foot.x, o.y + foot.y, o.z + foot.z, _q, { lean: _q2 }); f.grips = true; W.lightPerson(f, c.x, c.y, c.z);
    // the lamp at the cart's front, the sparks of brake and rail
    const fx = Math.sin(yaw), fz = Math.cos(yaw), G = W.glows; G.begin(cam.quaternion);
    W.lamp(0, c.x + fx * 1.2, c.y + 1.5 - r.duck * 0.4, c.z + fz * 1.2, 5.5, 4.6, 3.3); W.L.dir.value.set(fx, -0.12, fz).normalize(); W.L.cone.value = 0.85; W.lamp(2, 0, -99, 0, 0, 0, 0);
    const lampAt = local(0, 0.92, 1.0); G.add(lampAt.x, lampAt.y, lampAt.z, 0.9, 1.2, 0.85, 0.4);
    const hot = r.braking || r.tilt > 0.25 || r.shake > 0;
    if (hot) { W.lamp(1, c.x, c.y + 0.4, c.z, 1.7, 0.95, 0.3); for (let i = 0; i < (PHONE ? 7 : 14); i++) { const e = r.tilt > 0.25 ? Math.sign(this.roll) || 1 : i % 2 ? 1 : -1, back = Math.random() * 1.4, p = local(-e * 0.4 + (Math.random() - 0.5) * 0.3, 0.12 + Math.random() * 0.5, -0.4 - back); G.add(p.x, p.y, p.z, 0.05 + Math.random() * 0.09, 2.6, 1.5, 0.5); } } else W.lamp(1, 0, -99, 0, 0, 0, 0);
    if (this.spill > 0) { this.spill -= dt * 0.8; for (let i = 0; i < 8; i++) { const k = 1 - this.spill, p = local(this.spillSide ??= Math.sign(this.roll) || 1, 0.9 - k * k * 2.4, -k * 5); V.oreThings.add(p.x + Math.cos(i * 2.4) * k * 2, Math.max(c.y + 0.1, p.y + 0.4), p.z + Math.sin(i * 2.4) * k * 2, { rx: i + k * 9, s: 0.17, tint: 0xb9cbe4, probe }); } } else this.spillSide = undefined;
    // the ore on the walls
    T.grabs.forEach((k, i) => { if (r.grabs[i] || k.s < r.s - 3 || k.s > r.s + 60) return; const p = at(T, k.s, k.side ? k.side * 1.75 : laneShift(T, k.s) * k.lane, {}), h = k.side ? 1.5 : 1.35, tint = k.silver ? 0xffffff : i % 2 ? 0xb9cbe4 : 0xe79a2c; V.oreThings.add(p.x, p.y + h, p.z, { rx: i, ry: W.t * 1.5, s: k.silver ? 0.4 : 0.34, tint, glow: 0.5 }); G.add(p.x, p.y + h, p.z, 1.9, 0.42, 0.44, k.silver ? 0.62 : 0.3); });
    for (const h of this.heaps || []) if (Math.hypot(h.x - c.x, h.z - c.z) < 70) V.stones.add(h.x, h.y, h.z, { rx: h.a, ry: h.a * 2, s: h.s, tint: 0x9a8b7a });
    // the dust behind, the spray of the fall, stones that come down beside the track
    this.dustT += dt * (PHONE ? 12 : 26);
    while (this.dustT > 1) {
      this.dustT--; const p = at(T, Math.max(r.chase, r.s - 34) - Math.random() * 3, (Math.random() - 0.5) * 3.6, {}); W.dust.spawn({ x: p.x, y: p.y + 0.5 + Math.random() * 2.6, z: p.z, vx: Math.sin(p.a) * 8, vz: Math.cos(p.a) * 8, vy: 0.3, life: 1 + Math.random() * 0.6, size0: 1.6, size1: 4.2, r: 0.42, g: 0.36, b: 0.3, alpha: 0.6, drag: 0.5 });
      if (Math.abs(r.s - this.falls.s) < 45) { const v = this.falls; W.dust.spawn({ x: v.x + (Math.random() - 0.5) * 7, y: v.y, z: v.z + (Math.random() - 0.5) * 7, vy: 1.6, life: 1.7, size0: 1.6, size1: 5, r: 0.5, g: 0.68, b: 0.76, alpha: 0.3, drag: 0.6 }); }
    }
    for (let i = 0; i < 7; i++) { const s = Math.ceil(r.s / 9) * 9 + i * 9, p = at(T, s, (Math.floor(s / 9) % 2 ? 1 : -1) * 2.1, {}); if (p.w > 4 || s > T.length) continue; const k = clamp(1 - (s - r.s - 4) / 16, 0, 1); if (k > 0) V.stones.add(p.x, p.y + 0.2 + 3.4 * (1 - k * k), p.z, { rx: s + k * 5, s: 0.32, tint: 0x9a8b7a }); }
    // the boards across the gate: whole until the cart bursts through
    for (let i = 0; i < 5; i++) { const left = T.gate - r.s, p = at(T, T.gate, 0, {}), k = left < 0.5 ? Math.min(3, (0.5 - left) / 9) : 0; if (left < 70) V.beams.add(p.x + Math.cos(p.a) * 2.15 + Math.sin(p.a) * k * 6, p.y + 0.4 + i * 0.62 + k * (i % 2 ? 1.4 : -0.3) - k * k, p.z - Math.sin(p.a) * 2.15 + Math.cos(p.a) * k * 6, { q: _ql.setFromEuler(_e.set(k * (i - 2) * 2, p.a, Math.PI / 2 + k * (i - 2) * 0.8 + (i % 2 ? 0.05 : -0.05))).clone(), s: [0.8, 1, 0.5], tint: 0xb07c49 }); }
    { const left = T.length + 5 - r.s, p = at(T, T.length + 5, 0, {}); if (left < 150) { G.add(p.x, p.y + 1.7, p.z, 5.2, 1.5, 1.62, 1.75); G.add(p.x, p.y + 1.7, p.z, 2.6, 3, 3, 3); } } // (the day)
    if (r.s < T.gate && r.s + r.v * dt * 1.5 >= T.gate) { A.crack(); W.shake = 1; W.puff(c.x + fx, c.y + 1, c.z + fz, { n: 8 }); }
    this.lakeHall.water.visible = r.s > this.lakeHall.from - 60 && r.s < this.lakeHall.to + 10; this.fallHall.water.visible = r.s > this.fallHall.from - 60 && r.s < this.fallHall.to + 10;
    // --- the camera behind, above the beams, a little into the bend
    const back = lerp(5.0, 5.8, clamp(r.v / 15, 0, 1)), b0 = at(T, r.s - back, rideSide(r) * 0.75, {}), far = at(T, r.s + 6.5, rideSide(r) * 0.8, {}); W.look();
    this.bank = lerp(this.bank, clamp(r.v * r.v * c.bend * 0.012, -0.12, 0.12), 1 - Math.exp(-dt * 4)); this.camY = this.camY === undefined ? b0.y : lerp(this.camY, b0.y, 1 - Math.exp(-dt * 16));
    this.camAir = lerp(this.camAir || 0, air, 1 - Math.exp(-dt * 6));
    W.place(cam, dt, b0.x, this.camY + 2.95 + this.camAir * 0.5, b0.z, far.x, far.y + 0.95 + this.camAir * 0.6, far.z, (innerWidth < innerHeight ? 80 : 64) + clamp((r.v - 9) * 1.3, 0, 9), -this.bank);
    W.shake = Math.max(W.shake, 0.12 + 0.2 * clamp(r.v / 16, 0, 1));
    for (const m of [V.stones, V.oreThings, V.carts, V.props, V.beams, V.arrow]) m.end();
    // (only the lanterns ahead shine)
    const all = this.level.flames; this.level.flames = all.filter((l) => l.s0 > r.s - 8 && l.s0 < r.s + 62); W.frame(cam, dt); this.level.flames = all; W.marks.end(); G.end();
    A.loop('roll', r.air > 0 ? 0.02 : 0.1 + 0.3 * clamp(r.v / 15, 0, 1), 220 + r.v * 32); A.loop('brake', r.braking ? 0.3 : r.tilt > 0.3 ? 0.16 : 0, 2300 + r.v * 60); A.loop('rumble', clamp(0.7 - (r.s - r.chase) * 0.013, 0.12, 0.6)); A.loop('water', clamp(0.36 - Math.abs(r.s - this.falls.s) * 0.007, 0, 0.36), 700);
    this.cues(r);
    V.hud.update(dt, { points: orePoints(g), mult: 1, rows: { time: { f: r.s / T.length, text: `${Math.round(r.v * 3.6)} km/h`, label: msg('Way', 'Weg') }, load: { f: clamp((r.s - r.chase) / 45, 0, 1), text: `${Math.max(0, Math.round(r.s - r.chase))} m`, label: msg('Dust', 'Staub'), low: r.s - r.chase < 14 } } });

  }
  cues(r) {
    const next = rideNext(r).find((c) => c.kind !== 'gate' && c.kind !== 'grab' && !(c.kind === 'fork' && c.set === c.side)), on = !!next && live(this.view.run) && !r.done;
    if (!on) { this.cue.hide(); return; }
    const [sign, word, tone] = next.kind === 'lean' ? LEAN[next.side] : next.kind === 'fork' ? FORK[next.side] : CUE[next.kind], time = next.d / Math.max(4, r.v);
    const ok = next.kind === 'duck' ? r.duck > RIDE.beamAt : next.kind === 'lean' ? r.lean * next.side > 0.6 : false;
    this.cue.show(sign, word, tone, { now: time < 0.55 && !ok, ok });
  }
  leave() { this.cue.remove(); }
}
const _vv = new THREE.Vector3(), _w = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _z = new THREE.Vector3(0, 0, 1), _ql = new THREE.Quaternion();
