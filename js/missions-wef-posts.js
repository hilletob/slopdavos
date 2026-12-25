import * as THREE from 'three/webgpu';
import { looseMovers } from './event-loose-props.js';
import { Cast, fewer, waveElbow, waveTarget } from './mission-people.js';
import { aside, gone } from './step-aside.js';
import { DROPOFF, ESCORT_ROUTE, WEF_GATES, projectRoute, trailAt } from './missions-data-wef.js';

// js/missions-wef-posts.js
// The people who receive the escort (js/missions-wef.js): at its two controls and at the door of the Kongresszentrum.
// The controls themselves, fences, barriers, cabins, patrol cars and their crews, are the town's own in the week of the
// WEF (js/event-wef-gates.js), nothing is built here a second time.
//
// A handful of real figures (js/mission-people.js Cast), always at the post ahead: an officer waves the motorcade on,
// soldiers salute, all of them step back from a car that comes too near.
//
// In a post's frame +z is the way the motorcade drives, +x its left hand.

/** Where a gate stands and which way the motorcade goes through it */
export function gateFrame(gate) {
  const p = projectRoute(ESCORT_ROUTE, gate.x, gate.z, 0, 0, 1e9), at = trailAt(ESCORT_ROUTE, p.s);
  return { x: gate.x, z: gate.z, yaw: Math.atan2(at.dx, at.dz) };
}
// Who stands where: [x, z, what they do]; the entrance of the Kongresszentrum is on the left
const GUARDS = [[-3.8, -5.4, 'wave'], [3.75, 4.6, 'salute'], [-3.8, 5.8, 'salute']];
const DOOR = [[3.3, -14.4, 'salute'], [3.3, -8.4, 'salute'], [3.3, -17.6, 'watch'], [3.3, 9.2, 'watch']]; // (the entrance, and the first limousine, 11 m behind the patrol car; outside the ring one stops in)
export function escortPosts() {
  const post = (id, q, spots) => {
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw);
    return { id, ...q, spots: spots.map(([x, z, does]) => ({ x: q.x + x * c + z * s, z: q.z - x * s + z * c, yaw: q.yaw + (x > 0 ? -1 : 1) * (Math.PI / 2 + 0.5), does })) };
  };
  return [...WEF_GATES.map((g) => post(g.id, gateFrame(g), GUARDS)), post('door', gateFrame(DROPOFF), DOOR)];
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3();
const ROLES = [['kapoWinter', 'm02'], ['wefSoldier', 'm04'], ['wefSoldier', 'm02'], ['kapoWinter', 'f04']];

export class EscortPosts {
  constructor(run) {
    this.run = run;
    const cm = run.hooks.controllerManager;
    Object.assign(this, { posts: escortPosts(), cm });
    this.cast = new Cast(run, ROLES.length);
    this.people = ROLES.slice(0, fewer() ? 3 : ROLES.length).map(([outfit, model], i) => this.cast.add({ outfit, model: fewer() ? 'm02' : model, female: !fewer() && model[0] === 'f', seed: 0.21 + i * 0.17, tall: 0.98 + (i % 3) * 0.02 }));
    this.ground = (_o, x, z) => cm.getGroundHeight(x, z, 'person');
    this.t = 0; this.post = null;
    // the town's loose things hear of the motorcade, its barriers go up for it: the player's patrol car and the four behind
    // (a mass of its own: whom the barrier lets in, js/event-loose-physics.js stepBoom)
    this.convoy = () => (run.phase === 'intro' ? [] : run.state.escort.convoy.map((f) => ({ x: f.x, z: f.z, sin: f.dx, cos: f.dz, v: f.v, vx: f.dx * f.v, vz: f.dz * f.v, halfW: 0.95, halfL: 2.5, mass: 1900 })));
    this.lead = () => { const e = cm.getActiveEntity(); return cm.activeMode === 'car' ? { x: e.position.x, z: e.position.z, sin: Math.sin(e.heading), cos: Math.cos(e.heading), v: e.speed || 0, halfW: 0.95, halfL: 2.4, mass: 1900 } : []; };
    looseMovers.add(this.convoy); looseMovers.add(this.lead);
    run.cleanups.push(() => { looseMovers.delete(this.convoy); looseMovers.delete(this.lead); });
  }

  update(dt, ctx) {
    this.t += dt;
    const { cm } = this, e = cm.getActiveEntity(), sin = Math.sin(e.heading), cos = Math.cos(e.heading);
    const me = { x: e.position.x, z: e.position.z, sin, cos, vx: sin * (e.speed || 0) + (e.vx || 0), vz: cos * (e.speed || 0) + (e.vz || 0), halfW: 0.95, halfL: 2.4 };
    // the people go where the motorcade gets to next
    let post = null, best = Infinity;
    for (const p of this.posts) { const d = Math.hypot(p.x - me.x, p.z - me.z) - ((p.x - me.x) * sin + (p.z - me.z) * cos > 0 ? 40 : 0); if (d < best) { best = d; post = p; } }
    if (post !== this.post && !(this.post && Math.hypot(this.post.x - me.x, this.post.z - me.z) < 60)) {
      this.post = post;
      this.people.forEach((f, i) => { const s = post.spots[i]; f.shown = !!s; f.spot = s; f.way = null; if (s) f.place(s.x, s.z, s.yaw, this.ground); });
    }
    const cars = [me, ...this.convoy()], near = Math.hypot(this.post.x - me.x, this.post.z - me.z);
    for (const f of this.people) if (f.shown) this.guard(f, dt, cars, me, near);
    this.cast.flush();
  }

  guard(f, dt, cars, me, near) {
    const s = f.spot;
    for (const c of cars) { const a = aside(c, f.x, f.z); if (a) { f.way = { x: a.x, z: a.z, v: a.leap ? 5.5 : 2.6 }; break; } }
    if (f.way && cars.every((c) => gone(c, s.x, s.z))) f.way = null;
    const to = f.way || s, left = f.walk(dt, to.x, to.z, f.way ? f.way.v : 1.4, s.yaw, this.ground), y = this.ground(null, f.x, f.z), d = Math.hypot(me.x - f.x, me.z - f.z);
    if (left < 0.15) {
      if (s.does === 'wave' && d < 60) this.arm(f, waveTarget(_a, f, y, this.t), waveElbow(_b, f));
      if (s.does === 'salute' && d < 26) { // the hand at the temple
        const k = f.rig.s, cs = Math.cos(f.rig.yaw), sn = Math.sin(f.rig.yaw), x = -0.13 * k, z = 0.13 * k;
        this.arm(f, _a.set(f.x + x * cs + z * sn, y + 1.63 * k, f.z - x * sn + z * cs), waveElbow(_b, f));
      } else f.up = s.does === 'salute' ? Math.max(0, (f.up || 0) - dt * 3) : f.up;
    }
    f.look(dt, near < 80 ? _v.set(me.x, y + 1.2, me.z) : null, 0.85);
  }
  arm(f, target, elbow) { f.up = Math.min(1, (f.up || 0) + 0.06); f.reach(1, target, elbow, f.up); }
}
