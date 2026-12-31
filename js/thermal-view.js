// js/thermal-view.js — the thermals made visible under the paraglider (js/missions-paraglide.js; the licence flight and the free
// flight, js/paraglide-free.js): a soft column of rising air from the ground to the cloud over every thermal that works, exactly as
// wide as the wing climbs in it, orange where it is weak, red where it is strong; streaks drifting up in it about the pilot. A mode of
// its own: T, or the button on a touch screen, kept on the device (KEYS.thermalView). Without it: the clouds, the choughs, the vario.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, fract, mix, positionWorld, sin, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { PG, climbRadius, thermalAxis, thermalStrength } from './missions-data-paraglide.js';
import { KEYS } from './storage-keys.js';

/** The mode as the player left it: on, until switched off */
export function thermalViewOn(storage = globalThis.localStorage) { try { return storage?.getItem(KEYS.thermalView) !== 'off'; } catch { return true; } }
export function setThermalView(on, storage = globalThis.localStorage) { try { storage?.setItem(KEYS.thermalView, on ? 'on' : 'off'); } catch { /* (storage off) */ } }

export const RINGS = 10, AROUND = 24, STREAKS = 150, SPAN = 220; // (the streaks: within SPAN m of height about the pilot)
const VERTS = RINGS * (AROUND + 1);
const WARM = vec3(1.0, 0.42, 0.01), HOT = vec3(0.95, 0.05, 0.01);

/** The thermal most worth flying to: the nearest whose top is still over the pilot. { d (m to its middle), bearing, th } or null */
export function nearestThermal(thermals, f, groundAt, out = { x: 0, z: 0 }) {
  let best = null;
  if (f.y < PG.cloudBase - 120) {
    for (const th of thermals) {
      if (!climbRadius(th, f.t)) continue;
      thermalAxis(th, f.t, f.y, groundAt, out);
      const dx = out.x - f.x, dz = out.z - f.z, d = Math.hypot(dx, dz);
      if (!best || d < best.d) best = { d, bearing: Math.atan2(dx, dz), th };
    }
  }
  return best;
}

export class ThermalView {
  constructor(count) {
    this.count = count; this.next = 0; this.group = new THREE.Group(); this.group.name = 'Thermals'; this.group.visible = false;
    this.time = uniform(0);
    // --- the columns: one draw, every thermal a tube of RINGS rings, one of them laid anew a frame (they wander slowly)
    const geo = new THREE.BufferGeometry(), n = count * VERTS, side = new Float32Array(n * 4), index = [];
    for (let c = 0, i = 0; c < count; c++) for (let r = 0; r < RINGS; r++) for (let k = 0; k <= AROUND; k++, i++) {
      const a = (k / AROUND) * Math.PI * 2;
      side.set([Math.cos(a), Math.sin(a), k / AROUND, c * 0.37], i * 4);
      if (r < RINGS - 1 && k < AROUND) index.push(i, i + 1, i + AROUND + 1, i + 1, i + AROUND + 2, i + AROUND + 1);
    }
    geo.setIndex(index);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSide', new THREE.BufferAttribute(side, 4));
    geo.setAttribute('aAir', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); // (m over the foot, how strong 0-1, how far up 0-1)
    const s = attribute('aSide', 'vec4'), air = attribute('aAir', 'vec3'), away = positionWorld.sub(cameraPosition), far = away.length();
    // (soft at its outline: a column of air, no pipe)
    const facing = vec2(away.x, away.z).normalize().dot(vec2(s.x, s.y)).abs(), body = facing.mul(facing);
    // (dashes going up it, each lane at its own pace, winding a little round)
    const lanes = s.z.mul(12).add(air.x.div(260)), lane = lanes.floor().mod(12), chance = fract(sin(lane.mul(12.99).add(s.w.mul(78.2))).mul(43758.5));
    const run = fract(air.x.div(170).sub(this.time.mul(chance.mul(0.05).add(0.09))).add(chance.mul(7))), across = fract(lanes).sub(0.5).abs();
    const dash = smoothstep(0, 0.45, run).mul(smoothstep(0.62, 0.5, run)).mul(smoothstep(0.34, 0.08, across));
    const ends = smoothstep(0, 0.05, air.z).mul(smoothstep(1, 0.86, air.z)), near = smoothstep(25, 260, far).mul(0.85).add(0.15), haze = smoothstep(9000, 3500, far);
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    mat.colorNode = vec4(mix(WARM, HOT, air.y).add(dash.mul(vec3(0.3, 0.22, 0.04))), body.mul(dash.mul(0.42).add(0.36)).mul(ends).mul(near).mul(haze).mul(smoothstep(0, 0.12, air.y)));
    this.columns = new THREE.Mesh(geo, mat);
    // --- the streaks in the column the pilot is in or next to
    this.core = { foot: uniform(new THREE.Vector4()), eye: uniform(0), strong: uniform(0), show: uniform(0) };
    const plane = new THREE.PlaneGeometry(1, 1), streaks = new THREE.InstancedBufferGeometry(), seeds = new Float32Array(STREAKS * 3);
    streaks.index = plane.index; streaks.attributes.position = plane.attributes.position; streaks.attributes.uv = plane.attributes.uv; streaks.instanceCount = STREAKS;
    for (let i = 0; i < seeds.length; i++) seeds[i] = (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 * 0.5 + 0.5;
    streaks.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 3));
    const q = attribute('aSeed', 'vec3'), p = attribute('position', 'vec3'), { foot, eye } = this.core;
    const rise = fract(q.x.add(this.time.mul(q.y.mul(0.03).add(0.05))).sub(eye.div(SPAN))), y = eye.add(rise.sub(0.5).mul(SPAN)), turn = q.y.mul(6.283).add(this.time.mul(0.12)), out = q.z.sqrt().mul(foot.w);
    const at = vec3(foot.x.add(turn.cos().mul(out)), y, foot.z.add(turn.sin().mul(out))), look = at.sub(cameraPosition), right = vec3(look.z.negate(), 0, look.x).normalize();
    const m2 = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    m2.positionNode = at.add(right.mul(p.x.mul(0.7))).add(vec3(0, p.y.mul(9), 0));
    const soft = uv().x.sub(0.5).abs().mul(2).oneMinus().mul(uv().y).mul(smoothstep(1, 0.8, uv().y)), edge = smoothstep(0, 0.15, rise).mul(smoothstep(1, 0.85, rise));
    m2.colorNode = vec4(mix(WARM, HOT, this.core.strong).add(vec3(0.3, 0.2, 0.03)), soft.mul(edge).mul(this.core.show).mul(smoothstep(4, 14, look.length())).mul(float(1.6)).min(0.9));
    this.streaks = new THREE.Mesh(streaks, m2);
    for (const [m, o] of [[this.columns, 940], [this.streaks, 941]]) { m.frustumCulled = false; m.renderOrder = o; this.group.add(m); }
    this.at = { x: 0, z: 0 };
  }
  /** One thermal's column as it stands at the flight's time `t`; `th` null: none */
  lay(c, th, t, groundAt) {
    const { position, aAir } = this.columns.geometry.attributes, at = this.at, r = th ? climbRadius(th, t) : 0;
    const foot = r ? groundAt(thermalAxis(th, t, -Infinity, groundAt, at).x, at.z) : 0, top = PG.cloudBase - 30, strong = r ? Math.min(1, Math.max(0.13, (th.w * thermalStrength(t) - 1.2) / 3.8)) : 0;
    for (let k = 0, i = c * VERTS; k < RINGS; k++) {
      const up = k / (RINGS - 1), y = foot + (top - foot) * up;
      if (r) thermalAxis(th, t, y, groundAt, at);
      for (let a = 0; a <= AROUND; a++, i++) {
        const cos = this.columns.geometry.attributes.aSide.getX(i), sin = this.columns.geometry.attributes.aSide.getY(i);
        position.setXYZ(i, at.x + cos * r, r ? y : 0, at.z + sin * r);
        aAir.setXYZ(i, y - foot, strong, up);
      }
    }
    for (const b of [position, aAir]) { b.addUpdateRange(c * VERTS * 3, VERTS * 3); b.needsUpdate = true; }
  }
  /** Every frame: `thermals` that work now, the flight `f`, the nearest of them (nearestThermal), whether the mode is on */
  update(dt, { on, thermals, f, near, groundAt }) {
    const show = on && thermals.length > 0;
    if (show) {
      this.time.value += dt;
      for (const b of ['position', 'aAir']) this.columns.geometry.attributes[b].clearUpdateRanges();
      if (!this.group.visible) for (let c = 0; c < this.count; c++) this.lay(c, thermals[c], f.t, groundAt);
      else this.lay(this.next = (this.next + 1) % this.count, thermals[this.next], f.t, groundAt);
      const { foot, eye, strong, show: k } = this.core, r = near ? climbRadius(near.th, f.t) : 0, want = r && near.d < r + 120 && f.phase === 'air' ? 1 : 0;
      k.value += (want - k.value) * Math.min(1, dt * 2);
      if (want) { thermalAxis(near.th, f.t, f.y, groundAt, this.at); foot.value.set(this.at.x, 0, this.at.z, r); strong.value = Math.min(1, Math.max(0, (near.th.w - 1.2) / 3.8)); }
      eye.value = f.y;
      this.streaks.visible = k.value > 0.01;
    }
    this.group.visible = show;
  }
}
