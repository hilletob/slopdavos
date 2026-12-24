import * as THREE from 'three/webgpu';
import { Room } from './missions-gastro.js';
import { BONES, Cast, OUTFITS, POSES, fewer, waveElbow, waveTarget } from './mission-people.js';
import { onScreen, styleOnce } from './missions-blaulicht.js';
import { chosenFigure } from './player-figure.js';
import { gameClock } from './game-clock.js';
import { el } from './dom.js';
import { t } from './i18n.js';

// js/mission-counter.js
// Behind a counter: what the raclette (js/missions-raclette.js) and the Ex Bar (js/missions-exbar.js) share. A room high over
// its door (js/missions-gastro.js Room), the player's own body seen through its eyes (its arms do the work, IK), and the guests:
// real figures (js/mission-people.js) who come in, wait with their order over the head and a ring for their patience, wave when
// it takes long, take what they are given and go. Goes with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _v = new THREE.Vector3();
const setText = (n, v) => { if (n.textContent !== v) n.textContent = v; };

OUTFITS.cheesemonger ||= { ...OUTFITS.landlord, top: 0xf1ede4, legs: 0x23262c };
OUTFITS.townBlue ||= { top: 0x2c4a6e, hem: 0.88, puff: 0.012, legs: 0x2b2e35, shoes: 0x3a2c22 };
OUTFITS.townSand ||= { top: 0xb0895a, hem: 0.88, puff: 0.012, legs: 0x3a3f48, shoes: 0x2c2622 };
// (who comes in: the figure, what they wear)
const FOLK = [
  { model: 'f01', outfit: 'own', female: true, seed: 0.21 }, { model: 'm04', outfit: 'greenJacket', seed: 0.62 }, { model: 'f04', outfit: 'townBlue', female: true, seed: 0.44 },
  { model: 'm02', outfit: 'townSand', seed: 0.81 }, { model: 'f02', outfit: 'fan', female: true, seed: 0.33 }, { model: 'm04', outfit: 'own', seed: 0.12 },
  { model: 'f01', outfit: 'townSand', female: true, seed: 0.71 }, { model: 'm02', outfit: 'fan', seed: 0.55 }
];

const CSS = `
.cnt-layer { position: fixed; inset: 0; z-index: 12; pointer-events: none; overflow: hidden; } .cnt-layer[hidden] { display: none; }
.cnt-bub { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 7px; padding: 6px 11px 6px 6px; border-radius: 22px; background: rgba(250, 247, 240, 0.96); color: #221a12; font: 800 15px/1.05 system-ui, sans-serif; white-space: nowrap; box-shadow: 0 3px 12px rgba(0, 0, 0, 0.45); will-change: transform; border: 3px solid transparent; }
.cnt-bub[hidden] { display: none; }
.cnt-bub > i { flex: none; width: 32px; height: 32px; border-radius: 50%; background: conic-gradient(var(--r, #35b46a) calc(var(--k, 1) * 360deg), rgba(0, 0, 0, 0.13) 0); display: grid; place-items: center; }
.cnt-bub > i > em { width: 23px; height: 23px; border-radius: 50%; background: var(--c, #ccc); font: 800 12px/23px system-ui, sans-serif; font-style: normal; text-align: center; color: #fff; box-shadow: inset 0 0 0 2px #fff; }
.cnt-bub small { display: block; margin-top: 2px; font-size: 11.5px; font-weight: 700; opacity: 0.72; }
.cnt-bub.is-party { border-color: var(--p); } .cnt-bub.is-late { animation: cnt-late 0.5s infinite alternate; } .cnt-bub.is-said { background: rgba(22, 24, 30, 0.86); color: #fff; padding: 7px 12px; } .cnt-bub.is-said > i { display: none; } .cnt-bub.is-said.is-good { background: #1f8a55; } .cnt-bub.is-said.is-bad { background: #a33a30; }
@keyframes cnt-late { to { background: #ffd2c9; } }
@media (max-width: 900px), (max-height: 520px) { .cnt-bub { font-size: 12px; gap: 5px; padding: 3px 8px 3px 3px; border-width: 2px; } .cnt-bub > i { width: 26px; height: 26px; } .cnt-bub > i > em { width: 18px; height: 18px; line-height: 18px; font-size: 10px; } .cnt-bub small { font-size: 10px; margin-top: 0; } }
`;
const PARTY = ['#3f8cff', '#e0567f', '#f0a020', '#8a5fd6', '#1f9d6b'];

export class Counter {
  /**
   * build(group): the room (its own frame: the player at `me` { x, z } looks to -z). `pool`: how many guests there can be
   * at once; `spot(place)` → { x, z, yaw } where a guest stands, `ways`: { in, out } points they come from and go to
   */
  constructor(run, { door, build, me, pool, spot, ways, outfit = 'landlord' }) {
    Object.assign(this, { run, spot, ways, high: 1.3 }); // (`high`: m, where a guest's order hangs: before the chest, the face stays free)
    styleOnce('counter-css', CSS);
    this.room = new Room(run, door, build);
    this.o = this.room.origin;
    this.group = this.room.group;
    this.me = { x: me.x, z: me.z, lean: 0, h1: new THREE.Vector3(), h2: new THREE.Vector3(), set: false };
    const n = this.n = fewer() ? Math.min(6, pool) : pool;
    this.cast = new Cast(run, n + 1);
    this.ground = () => this.o.y;
    const few = fewer(), light = gameClock.season === 'summer' ? { fan: 'townBlue', greenJacket: 'townSand' } : {}; // (no scarves and caps in summer)
    const thin = (o) => ({ ...o, outfit: light[o.outfit] || o.outfit, model: few ? (o.female ? 'f04' : 'm02') : o.model });
    this.body = this.cast.add({ model: chosenFigure(), outfit, seed: 0.3 });
    this.body.place(this.o.x + me.x, this.o.z + me.z, Math.PI, this.ground);
    this.pool = Array.from({ length: n }, (_, i) => ({ i, f: this.cast.add(thin(FOLK[i % FOLK.length])), q: null, off: 0 }));
    for (const f of this.cast.people) f.mesh.castShadow = false;
    this.layer = el('div', 'cnt-layer');
    for (const p of this.pool) {
      const b = p.b = el('div', 'cnt-bub'), ring = el('i'), sign = el('em'), words = el('span'), a = el('span'), small = el('small');
      ring.append(sign); words.append(a, small); b.append(ring, words); b.hidden = true; this.layer.append(b);
      Object.assign(p, { ring, sign, a, small, key: '', place: '', k: -1 });
    }
    document.body.append(this.layer);
    this.t = 0;
  }
  /** The camera at a point of the room, its own field of view while one is in here */
  camera(cam, pos, look, fov = 60, roll = 0) {
    this.fov ??= cam.fov;
    this.cam = cam;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.room.camera(cam, pos, look, roll);
  }
  dispose() {
    if (this.cam) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    this.layer.remove(); this.room.dispose();
    // (a restart builds new ones: these go now, not with the run)
    this.cast.gone = true;
    for (const f of this.cast.people) { f.shown = false; f.warm = 0; f.mesh.removeFromParent(); f.mesh.geometry.dispose(); f.mesh.material.dispose(); }
  }
  /** A point of the room in the world */
  at(x, y, z, out = new THREE.Vector3()) { return out.set(this.o.x + x, this.o.y + y, this.o.z + z); }
  of(q) { return this.pool.find((p) => p.q === q) || null; }

  /** The player's body with its hands at h1 (left), h2 (right), points of the room; the camera sits just before its eyes */
  body1(dt, h1, h2, { x = this.me.x, z = this.me.z, bend = 0.12 } = {}) {
    const m = this.me, k = m.set ? 1 - Math.exp(-dt * 16) : 1;
    m.set = true;
    m.x += (x - m.x) * (1 - Math.exp(-dt * 7)); m.z = z;
    m.h1.lerp(_v.set(...h1), k); m.h2.lerp(_v.set(...h2), k);
    const f = this.body;
    f.shown = true;
    _q.setFromAxisAngle(UP, Math.PI);
    f.strike({ ...POSES.stand, spine: [bend, 0, 0], elbows: [[0.8, -0.8, -0.3], [-0.8, -0.8, -0.3]] }, this.o.x + m.x, this.o.y, this.o.z + m.z, _q, { hold: [this.at(m.h1.x, m.h1.y, m.h1.z, _a), this.at(m.h2.x, m.h2.y, m.h2.z, _b)] });
    f.rig.pose[BONES.HEAD * 8 + 7] = 0; // (one does not see one's own head: its bone's scale)
  }

  /** The guests of the rules: list of { id, place, state: 'come' | 'wait' | 'eat' | 'leave' | 'gone', t, wait, party };
   *  `order(q)` → { sign, colour, text, small }, `hold(q, f)` → a point both hands go to (world) or null */
  guests(dt, cam, list, { patience, order, hold = null, look = null }) {
    this.t += dt;
    for (const p of this.pool) if (p.q && (p.q.state === 'gone' || !list.includes(p.q))) { p.q = null; p.f.shown = false; }
    for (const q of list) {
      if (q.state === 'gone' || this.of(q)) continue;
      const free = this.pool.filter((p) => !p.q);
      const p = free[(q.id * 3) % Math.max(1, free.length)];
      if (!p || (q.state === 'come' && q.t < 0)) continue;
      p.q = q; p.said = null;
      const w = this.ways.in;
      p.f.place(this.o.x + w.x + (q.id % 3) * 0.25, this.o.z + w.z - (q.id % 2) * 0.35, w.yaw ?? 1.57, this.ground);
    }
    for (const p of this.pool) {
      const { q, f } = p;
      f.shown = !!q;
      if (!q) { this.bubble(p, cam, null); continue; }
      const s = this.spot(q.place), away = q.state === 'leave', w = away ? this.ways.out : s;
      f.walk(dt, this.o.x + w.x, this.o.z + w.z, away ? 1.7 : 2.6, w.yaw ?? s.yaw, this.ground);
      const fy = this.o.y, late = q.state === 'wait' && q.wait > patience * 0.68, got = hold?.(q, f);
      if (got) { const c = Math.cos(f.yaw), n = Math.sin(f.yaw); f.reach(0, _a.set(got.x + c * 0.1, got.y, got.z - n * 0.1), _b.set(c, -0.8, -n), 1); f.reach(1, _a.set(got.x - c * 0.1, got.y, got.z + n * 0.1), _b.set(-c, -0.8, n), 1); }
      else if (late && f.speed < 0.4) f.reach(1, waveTarget(_a, f, fy, this.t), waveElbow(_b, f), clamp((q.wait / patience - 0.68) * 8, 0, 1));
      f.look(dt, away ? null : got && q.state === 'eat' && q.t > 0.5 ? got : look ? look(q) : this.at(this.me.x, 1.6, this.me.z, _c), 0.85);
      this.bubble(p, cam, order(q), late, patience);
    }
    // (their faces in the room's own light, whatever the hour outside)
    for (const f of this.cast.people) { f.mesh.castShadow = false; const lit = f.mesh.material.userData.lit; if (lit) lit.value = 0.42; }
    this.cast.flush();
  }
  /** A word instead of the order, for a while */
  say(q, text, kind = '', s = 1.4) { const p = this.of(q); if (p) p.said = { text, kind, s }; }
  bubble(p, cam, o, late = false, patience = 1) {
    const { b, q, f } = p, said = p.said;
    let show = !!q && (said || (o && q.state === 'wait'));
    if (show) { _v.set(f.x + Math.sin(f.yaw) * 0.2, this.o.y + this.high * f.rig.s, f.z + Math.cos(f.yaw) * 0.2); show = onScreen(_v, cam, 1.05); }
    if (b.hidden === !!show) b.hidden = !show;
    if (!show) return;
    const x = clamp((_v.x * 0.5 + 0.5) * innerWidth, 60, innerWidth - 60), y = Math.max(4, (0.5 - _v.y * 0.5) * innerHeight), at = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%)`;
    if (p.place !== at) { p.place = at; b.style.transform = at; }
    const key = said ? `s${said.text}` : `${q.id}${o.text}${o.small}`;
    if (p.key !== key) {
      p.key = key;
      setText(p.a, t(said ? said.text : o.text)); setText(p.small, said ? '' : t(o.small || ''));
      if (!said) { setText(p.sign, o.sign || ''); p.ring.style.setProperty('--c', o.colour); if (q.party) b.style.setProperty('--p', PARTY[q.party.id % PARTY.length]); }
      b.className = `cnt-bub${said ? ` is-said ${said.kind}` : q.party?.size > 1 ? ' is-party' : ''}`;
      p.k = -1;
    }
    if (said) { if ((said.s -= 1 / 60) <= 0) p.said = null; return; }
    b.classList.toggle('is-late', late);
    const k = Math.round(clamp(1 - q.wait / patience, 0, 1) * 40) / 40;
    if (k !== p.k) { p.k = k; p.ring.style.setProperty('--k', k); p.ring.style.setProperty('--r', k > 0.55 ? '#35b46a' : k > 0.3 ? '#f0a020' : '#e0442e'); }
  }
}

/** A gauge at a point of the picture: its bands and a needle (js/missions-raclette.js: a wheel's melt) */
export function placeNode(node, v, cam, memo, { dx = 0, dy = 0 } = {}) {
  const ok = onScreen(v, cam, 1.1);
  if (node.hidden === ok) node.hidden = !ok;
  if (!ok) return;
  const at = `translate(${((v.x * 0.5 + 0.5) * innerWidth + dx).toFixed(0)}px, ${((0.5 - v.y * 0.5) * innerHeight + dy).toFixed(0)}px) translate(-50%, 0)`;
  if (memo.at !== at) { memo.at = at; node.style.transform = at; }
}
