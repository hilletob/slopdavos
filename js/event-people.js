import * as THREE from 'three/webgpu';
import { DressedCrowd, Figure, OUTFITS, Poser, firstSteps, waveElbow } from './mission-people.js';
import { loadPersonModel } from './person-models.js';
import { loadPersonClips } from './person-clips.js';
import { CROWD_POSES, inMatrix } from './event-crowd.js';
import { aside, gone } from './step-aside.js';
import { QUALITY } from './quality.js';
import { cityUniforms } from './tsl-materials.js';

// js/event-people.js
// The people of the events' sets close by: of the few hundred frozen ones (js/event-crowd.js) those round the player come
// to life. Their frozen figure goes out of its instanced draw and a real one takes its place (js/mission-people.js
// DressedCrowd: the converted people with faces, one draw for each kind of clothing and sex), in the same clothes: they
// breathe, talk in twos, drink, clap, look round to whoever comes near, step aside for somebody on foot and leap out of
// a car's way (js/step-aside.js), get up and walk back to their place. Whoever stands in the way of a car comes first,
// so that a handful on a phone is enough. Those out of reach freeze again where they were.

const MOST = QUALITY.mobile ? 7 : 26, REACH = QUALITY.mobile ? 15 : 27, KEEP = 5; // people; m from the player; m more until they freeze
const DIVE = 2.5, FLY = 0.5; // s: a leap with getting up again (js/pedestrians.js PEDESTRIAN_DIVE_DURATION), of it in the air
const MODELS = [['m02', 'm04'], ['f01', 'f02', 'f04']]; // men, women
const MEN = new Set(['kapo', 'kapoVis', 'kapoWinter', 'regaCrew']);
const FREE = new Set(['stand', 'drink', 'phone', 'clap', 'wave', 'cheer']); // the poses of somebody on their feet; the others stay struck
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

// The figures' draws, kept for the whole game: the next event's people wear many of the same clothes. Each belongs to one set at a
// time: an event of several sets (1 August: the place, the day, the evening) would take them out of each other's groups, and
// whoever came to life there would not be seen.
const pool = new Map(), models = new Map();
let clips = null, asked = false;
function ask() {
  if (asked) return;
  asked = true;
  loadPersonClips().then((c) => { clips = c; }, () => {});
  for (const id of MODELS.flat()) loadPersonModel(id).then((m) => models.set(id, m), () => {});
}

/** One of them: a rig that walks, looks and leaps */
export class Actor extends Poser {
  constructor(i) { super({ seed: 0.17 + i * 0.137 }); this.lookYaw = this.lookPitch = this.lookW = 0; this.p = null; }
  look(dt, target, w = 1) { Figure.prototype.look.call(this, dt, target, w); }
  /** Where a palm is (world): js/paper-flags.js */
  palm(i, out) { return Figure.prototype.palm.call(this, i, out); }

  take(p, model, ground) {
    this.p = p; this.model = model; p.actor = this;
    this.x = p.x; this.z = p.z; this.yaw = p.yaw; this.speed = 0; this.dive = -1; this.way = null; this.back = 0; this.mood = null; this.t = p.phase * 3;
    this.lookYaw = this.lookPitch = this.lookW = 0;
    this.ground = p.fixed ? () => p.y : ground;
    this.rig.setBuild({ scale: model.scale * p.scale, female: model.female });
    this.rig.reset(p.x, p.z, p.yaw, this.ground);
    p.mesh.setMatrixAt(p.slot, NOTHING); p.mesh.instanceMatrix.needsUpdate = true;
  }
  drop() {
    const p = this.p;
    inMatrix(p, p.mesh); p.mesh.instanceMatrix.needsUpdate = true;
    p.actor = this.p = null;
  }
  get home() { return Math.hypot(this.x - this.p.x, this.z - this.p.z) < 0.12; }
  get busy() { return this.dive >= 0 || !!this.way || !this.home; }

  /** A frame: `cars` what drives about, `me` the player on foot (or null), `solid(x, z, y)` */
  step(dt, cars, me, solid, partner, onLeap) {
    const p = this.p; this.t += dt;
    const blocked = (x, z) => solid(x, z, p.y);
    if (this.dive >= 0) { // in the air, on the ground, up again
      this.dive += dt;
      const k = Math.min(1, this.dive / FLY), e = 1 - (1 - k) * (1 - k), w = this.way;
      this.x = w.x0 + (w.x - w.x0) * e; this.z = w.z0 + (w.z - w.z0) * e;
      if (this.dive < DIVE) { this.rig.update(dt, this.x, this.z, w.heading, this.ground, null, 0, true, this.dive); this.yaw = w.heading; return; }
      this.dive = -1; this.way = null; this.back = 1.2;
      this.rig.reset(this.x, this.z, this.yaw, this.ground);
    }
    if (!p.fixed) for (const c of cars) {
      const a = aside(c, this.x, this.z, blocked);
      if (!a) continue;
      if (a.leap) { this.way = { ...a, x0: this.x, z0: this.z }; this.dive = 0; onLeap?.(c, this.x, this.z); return; }
      this.way = { ...a, v: 2.6 }; this.back = 1.5;
      break;
    }
    // somebody on foot walks into them: half a step aside
    if (me && !p.fixed && !this.way) {
      const dx = this.x - me.x, dz = this.z - me.z, d = Math.hypot(dx, dz);
      if (d < 0.72 && me.speed > 0.4) { const x = this.x + (d > 0.05 ? dx / d : 1) * 0.6, z = this.z + (d > 0.05 ? dz / d : 0) * 0.6; if (!blocked(x, z)) { this.way = { x, z, v: 1.6 }; this.back = 1.2; } }
    }
    this.back = Math.max(0, this.back - dt);
    let to = this.way, yaw = p.yaw;
    if (to && Math.hypot(to.x - this.x, to.z - this.z) < 0.1) to = this.way = null;
    if (!to && !this.home) {
      if (this.back > 0 || cars.some((c) => !gone(c, p.x, p.z)) || (me && Math.hypot(me.x - p.x, me.z - p.z) < 0.9)) { to = { x: this.x, z: this.z, v: 0 }; yaw = this.yaw; } else to = { x: p.x, z: p.z, v: 1.25 };
    }
    // to there (slowing down to stop), turning on the spot otherwise
    if (to) {
      const dx = to.x - this.x, dz = to.z - this.z, d = Math.hypot(dx, dz), want = Math.min(to.v, d * 3.2 + (d > 0.02 ? 0.15 : 0));
      this.speed += Math.max(-8 * dt, Math.min(8 * dt, want - this.speed));
      const go = Math.min(d, this.speed * dt);
      if (d > 1e-4) { this.x += dx / d * go; this.z += dz / d * go; }
      if (d > 0.3) yaw = Math.atan2(dx, dz);
    } else this.speed = 0;
    this.yaw += wrap(yaw - this.yaw) * (1 - Math.exp(-dt * 7));
    if (!FREE.has(p.pose) && !to) { this.strike(CROWD_POSES[p.pose], this.x, p.y, this.z, _q.setFromAxisAngle(UP, this.yaw)); this.see(dt, cars, me); return; }
    if (clips) { const f = !!this.rig.female, mood = partner ? (Math.floor(this.t / 6 + partner.turn) % 2 ? 'talk' : 'listen') : 'idle'; if (mood !== this.mood) { this.mood = mood; this.rig.setClips(clips[mood](f)); } }
    firstSteps(this.rig, this.speed, dt);
    this.rig.update(dt, this.x, this.z, this.yaw, this.ground);
    if (!to) this.gesture(p);
    this.see(dt, cars, me, partner);
  }

  /** What the hands do in a pose, over the standing body */
  gesture(p) {
    if (p.pose === 'stand') return;
    const c = CROWD_POSES[p.pose], s = this.rig.s, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), y = this.ground(null, this.x, this.z), beat = Math.sin(this.t * p.beat);
    for (const i of p.pose === 'clap' || p.pose === 'cheer' ? [0, 1] : [1]) {
      let [x, h, z] = c.hands[i];
      if (p.pose === 'clap') x += (i ? -1 : 1) * 0.07 * Math.max(0, Math.sin(this.t * Math.max(6, p.beat * 2)));
      else if (p.pose === 'cheer') { h += 0.09 * beat; z += 0.05 * Math.sin(this.t * p.beat + i); }
      else if (p.pose === 'wave') x += 0.12 * Math.sin(this.t * 5);
      else if (p.pose === 'drink') { const sip = Math.max(0, Math.sin(this.t * 0.45) - 0.86) * 7; h += 0.33 * sip; z -= 0.1 * sip; x += 0.09 * sip; }
      _a.set(this.x + (x * cs + z * sn) * s, y + h * s, this.z + (-x * sn + z * cs) * s);
      const e = c.elbows[i];
      this.reach(i, _a, p.pose === 'cheer' ? waveElbow(_b, { rig: this.rig }, i) : _b.set(e[0] * cs + e[2] * sn, e[1], -e[0] * sn + e[2] * cs), 1);
    }
  }
  /** Where they look: a car that comes, whoever stands before them, the one they talk to */
  see(dt, cars, me, partner) {
    let at = null, w = 0.9;
    for (const c of cars) if (Math.hypot(c.x - this.x, c.z - this.z) < 24 && Math.hypot(c.vx, c.vz) > 2) at = { x: c.x, y: this.p.y + 1, z: c.z };
    if (!at && me && Math.hypot(me.x - this.x, me.z - this.z) < 4.5 && Math.sin(this.t * 0.4) > -0.55) at = { x: me.x, y: me.y + 1.6, z: me.z };
    if (!at && partner?.p) { at = { x: partner.x, y: this.p.y + 1.6, z: partner.z }; w = 0.7; }
    this.look(dt, at, w);
  }
}

/** The living ones of a set (js/event-kit.js EventSet): update() every frame, dispose() with it */
export class LivePeople {
  constructor(set) {
    this.set = set; this.group = new THREE.Group(); this.group.name = `${set.name} live people`;
    this.actors = Array.from({ length: MOST }, (_, i) => new Actor(i)); this.pickIn = 0; this.gone = false;
    this.grid = new Map(); this.draws = new Map(); // (clothes|women: { model, crowd, set })
    for (const p of set.crowd) if (p.mesh) { const k = `${Math.floor(p.x / 16)}|${Math.floor(p.z / 16)}`; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(p); }
    this.outfits = [...new Set(set.crowd.filter((p) => p.mesh).map((p) => p.outfit))];
    ask();
  }

  // (one after the other, a moment apart: dressing a figure is a few milliseconds' work, its first draw a pipeline's)
  async dress() {
    for (const outfit of this.outfits) for (const women of MEN.has(outfit) ? [0] : [0, 1]) {
      const id = MODELS[women][(outfit.length + women) % MODELS[women].length], key = `${outfit}|${women}`;
      const model = await loadPersonModel(id).catch(() => null);
      if (this.gone) return;
      if (!model) continue;
      if (!pool.has(key)) pool.set(key, []);
      let d = pool.get(key).find((q) => !q.set);
      if (d) this.group.add(d.crowd.mesh); else pool.get(key).push(d = { model, crowd: new DressedCrowd(this.group, MOST, { model, outfit, print: true }) });
      d.set = this; this.draws.set(key, d);
      await new Promise((r) => { setTimeout(r, 120); });
      if (this.gone) return;
    }
  }
  drawOf(p) { return this.draws.get(`${p.outfit}|${MEN.has(p.outfit) || p.phase % 1 < 0.55 ? 0 : 1}`); }

  /** Who is to be alive: the nearest, whoever stands in a car's way first */
  pick(me, cars, shown) {
    const R = REACH + KEEP, at = (x, z) => { for (let i = Math.floor((x - R) / 16); i <= Math.floor((x + R) / 16); i++) for (let j = Math.floor((z - R) / 16); j <= Math.floor((z + R) / 16); j++) for (const p of this.grid.get(`${i}|${j}`) || []) near.add(p); };
    const near = new Set(), list = [];
    at(me.x, me.z);
    for (const c of cars) if (Math.hypot(c.vx, c.vz) > 2) at(c.x + c.vx, c.z + c.vz);
    for (const p of near) {
      if (!shown(p) || !this.drawOf(p)) continue;
      let score = Math.hypot(p.x - me.x, p.z - me.z);
      for (const c of cars) {
        const v = Math.hypot(c.vx, c.vz);
        if (v < 2) continue;
        const dx = p.x - c.x, dz = p.z - c.z, along = (dx * c.vx + dz * c.vz) / v, off = Math.abs(dx * c.vz - dz * c.vx) / v;
        if (along > -2 && along < v * 2.2 + 6 && off < 3.4) score = Math.min(score, along * 0.2 + off - 20);
      }
      if (p.actor) score -= p.actor.busy ? 100 : KEEP;
      if (score < REACH) list.push([score, p]);
    }
    list.sort((a, b) => a[0] - b[0]);
    const want = new Set(list.slice(0, MOST).map((e) => e[1]));
    for (const a of this.actors) if (a.p && !want.has(a.p)) a.drop();
    for (const p of want) {
      if (p.actor) continue;
      const a = this.actors.find((q) => !q.p);
      if (!a) break;
      const d = this.drawOf(p);
      a.take(p, d.model, (_o, x, z) => this.set.ground(x, z)); a.crowd = d.crowd;
    }
    // who talks to whom: two on their feet, near each other, facing
    for (const a of this.actors) a.partner = null;
    for (const a of this.actors) if (a.p && !a.partner && a.p.pose === 'stand') for (const b of this.actors) {
      if (b === a || !b.p || b.partner || b.p.pose !== 'stand') continue;
      const dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, d = Math.hypot(dx, dz);
      if (d > 1.9 || Math.cos(a.p.yaw - Math.atan2(dx, dz)) < 0.2 || Math.cos(b.p.yaw - Math.atan2(-dx, -dz)) < 0.2) continue;
      a.partner = b; b.partner = a; a.turn = 0; b.turn = 1;
      break;
    }
  }

  update(dt, ctx, shown) {
    const e = ctx.player;
    if (!this.dressing) { this.dressing = true; this.dress(); } // (a set that is not shown yet, the evening's by day, takes no draws)
    if (!e || !this.draws.size) return;
    const cars = ctx.cars?.() || [], me = ctx.mode === 'person' ? { x: e.position.x, y: e.position.y, z: e.position.z, speed: Math.abs(e.speed || 0) } : null;
    if ((this.pickIn -= dt) <= 0) { this.pickIn = 0.15; this.pick(e.position, cars, shown); }
    for (const c of this.crowds()) c.begin();
    for (const a of this.actors) {
      if (!a.p) continue;
      a.step(Math.min(dt, 0.05), cars, me, ctx.solid || (() => false), a.partner, ctx.onLeap);
      const p = a.p, o = OUTFITS[p.outfit];
      a.crowd.add(a.rig, { jacket: p.jacket, second: o.top2 ?? p.jacket, split: o.split ?? 0, pants: p.pants, accent: p.accent });
      if (p.lit) a.crowd.mesh.material.userData.lit.value = 0.3 * Math.min(1, Math.max(0, (cityUniforms.uInteriorGlow.value - 0.7) / 0.75));
    }
    for (const c of this.crowds()) c.end();
  }
  crowds() { return [...this.draws.values()].map((d) => d.crowd); }

  /** Before the set is thrown away: the figures' draws out of its group */
  release() {
    this.gone = true;
    for (const a of this.actors) if (a.p) a.drop();
    for (const c of this.crowds()) { c.begin(); c.end(); c.mesh.visible = false; c.mesh.material.userData.lit.value = 0; }
    for (const d of this.draws.values()) d.set = null;
    this.draws.clear(); this.group.clear(); this.group.removeFromParent();
  }
}
