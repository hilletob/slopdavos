import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, exp, float, length, max, mix, positionGeometry, sin, smoothstep, time, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { QUALITY } from './quality.js';
import { trodHeight } from './terrain.js';
import { Fleet, PROGRAMME, fieldPlaces, onProgramme } from './drone-show-data.js';

// js/drone-show.js
// The drones over the Seehofseeli as one draws them (js/drone-show-data.js has the figures and flies them): one instanced
// quad a drone, turned to the camera in the vertex shader, a bright core with a small halo, added to the night; never smaller
// than a few pixels, so that a figure can be read from the Promenade as from Platz. A second draw lays their light on the
// pond: a streak a drone, where a ray from the eye would meet the ruffled water.
// Also what else is only light: the jets of the water show and the bonfires (lights()), of the same quads.

/** Whose the sky is just now: null, the evening's own programme; or the mission (js/missions-drones.js) */
export const sky = { taken: null };
/** The show: where its figures' middle hangs, whom it looks at. The launch field, a meadow beyond the railway, lies right under it */
export const SKY = { x: 812, z: -1386, y: 69, eye: { x: 722, z: -1440 } };
const _d = Math.hypot(SKY.x - SKY.eye.x, SKY.z - SKY.eye.z), FX = (SKY.x - SKY.eye.x) / _d, FZ = (SKY.z - SKY.eye.z) / _d;
/** From the show's space (x to the audience's right, y up, z towards it) into the world */
export const skyPoint = (x, y, z) => [SKY.x - FZ * x - FX * z, SKY.y + y, SKY.z + FX * x - FZ * z];
export const DRONES = QUALITY.mobile ? 150 : 300;
/** The places of the drones on the meadow, in the show's space, each on the ground */
export function launchField(n = DRONES) {
  const p = fieldPlaces(n, { across: n > 200 ? 25 : 18, step: n > 200 ? 1.9 : 2.3, dy: 0 });
  for (let i = 0; i < n; i++) { const [x, , z] = skyPoint(p[i * 3], 0, p[i * 3 + 2]); p[i * 3 + 1] = trodHeight(x, z) + 0.28 - SKY.y; }
  return p;
}

const CORNERS = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0];
/** A draw of `n` quads with the attributes `sizes` { name: numbers an instance } */
export function quads(n, sizes, material, name) {
  const g = new THREE.InstancedBufferGeometry(), a = {};
  g.setAttribute('position', new THREE.Float32BufferAttribute(CORNERS, 3));
  for (const [k, size] of Object.entries(sizes)) g.setAttribute(k, a[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = n;
  const mesh = new THREE.Mesh(g, material);
  mesh.name = name; mesh.frustumCulled = false; mesh.userData.keepCpu = true; mesh.userData.terrain = 'absolute';
  mesh.a = a;
  return mesh;
}
const glowing = () => new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });

function droneMaterial() {
  const m = glowing(), at = attribute('aAt', 'vec3'), lit = attribute('aLit', 'vec4');
  const far = varying(float(0), 'vDroneFar');
  m.vertexNode = Fn(() => {
    const p = cameraViewMatrix.mul(vec4(at, 1)).toVar(), d = p.z.negate();
    far.assign(smoothstep(160, 900, d));
    const size = max(float(1.05), d.mul(0.0078)).mul(mix(float(0.3), float(1), smoothstep(0.3, 0.7, lit.w))); // (those waiting on the field: a small lamp each)
    p.xy.addAssign(positionGeometry.xy.mul(size));
    return cameraProjectionMatrix.mul(p);
  })();
  const q = varying(positionGeometry.xy, 'vDroneQ'), r = length(q), core = smoothstep(0.36, 0.16, r), halo = float(1).sub(r).clamp(0, 1).pow(2.4);
  // (the core all but white in the middle, in its colour round it; far away the halo goes: the figures stay sharp)
  const c = lit.xyz.mul(core.mul(2.6).add(halo.mul(float(0.5).sub(far.mul(0.25))))).add(vec3(1).mul(smoothstep(0.2, 0.0, r).mul(0.55)));
  m.colorNode = vec4(c.mul(lit.w), 1);
  return m;
}
// On the water: long towards the eye, broken by the ripples
function mirrorMaterial() {
  const m = glowing(), at = attribute('aAt', 'vec4'), lit = attribute('aLit', 'vec4'); // (at: x, y, z, how far the eye is)
  m.vertexNode = Fn(() => {
    const to = vec2(at.x.sub(cameraPosition.x), at.z.sub(cameraPosition.z)).normalize();
    const w = max(float(0.07), at.w.mul(0.0065)), l = at.w.mul(0.085).add(0.3), k = positionGeometry.xy;
    const wob = sin(k.y.mul(5).add(time.mul(3.1)).add(at.x.mul(3))).mul(w).mul(0.7);
    const x = at.x.add(to.x.mul(k.y).mul(l)).sub(to.y.mul(k.x.mul(w).add(wob))), z = at.z.add(to.y.mul(k.y).mul(l)).add(to.x.mul(k.x.mul(w).add(wob)));
    return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(x, at.y, z, 1)));
  })();
  const q = varying(positionGeometry.xy, 'vMirrorQ'), body = exp(q.x.mul(q.x).mul(-4)).mul(float(1).sub(q.y.abs()).clamp(0, 1).pow(1.3));
  const broken = sin(q.y.mul(16).add(time.mul(5))).mul(0.35).add(0.65);
  m.colorNode = vec4(lit.xyz.mul(lit.w).mul(body).mul(broken).mul(0.55), 1);
  return m;
}

const inside = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
/** A grid of 0.5 m of where the water is open: inside `pond`, outside the `decks` */
function openWater(pond, decks) {
  const xs = pond.map((p) => p[0]), zs = pond.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.ceil((Math.max(...xs) - x0) * 2), h = Math.ceil((Math.max(...zs) - z0) * 2), a = new Uint8Array(w * h);
  for (let i = 0; i < w; i++) for (let k = 0; k < h; k++) { const x = x0 + (i + 0.5) / 2, z = z0 + (k + 0.5) / 2; a[k * w + i] = inside(pond, x, z) && !decks.some((d) => inside(d, x, z)) ? 1 : 0; }
  return (x, z) => { const i = Math.floor((x - x0) * 2), k = Math.floor((z - z0) * 2); return i >= 0 && k >= 0 && i < w && k < h && a[k * w + i] === 1; };
}

/** The drones in the sky. `pond`: { ring, decks, y } for their light on the water */
export class DroneSky {
  constructor({ n = DRONES, pond = null } = {}) {
    this.n = n; this.size = 1; /* of the figures: smaller where the picture is narrow (js/missions-drones.js) */ this.fleet = new Fleet(n, launchField(n));
    this.group = new THREE.Group(); this.group.name = 'Drone show';
    this.sky = quads(n, { aAt: 3, aLit: 4 }, droneMaterial(), 'Drones'); this.sky.renderOrder = 996;
    this.group.add(this.sky);
    if (pond) { this.water = openWater(pond.ring, pond.decks); this.level = pond.y; this.centre = pond.ring.reduce((s, p) => [s[0] + p[0] / pond.ring.length, s[1] + p[1] / pond.ring.length], [0, 0]); this.mirror = quads(n, { aAt: 4, aLit: 4 }, mirrorMaterial(), 'Drones on the water'); this.mirror.renderOrder = 995; this.group.add(this.mirror); }
  }
  /** The fleet's places and lights into the draws. `ready`: how bright the lamps of those waiting on the field shine */
  draw(camera, ready = 0) {
    const { fleet, n } = this, at = this.sky.a.aAt.array, lit = this.sky.a.aLit.array, P = fleet.pos, L = fleet.lit;
    let any = 0;
    const waits = !fleet.id && fleet.standing;
    for (let i = 0; i < n; i++) {
      const a = i * 3, q = i * 4, f = this.size + (1 - this.size) * Math.max(0, Math.min(1, (-30 - P[a + 1]) / 40)), x = P[a] * f, y = P[a + 1] * f, z = P[a + 2] * f; // (the field keeps its size)
      at[a] = SKY.x - FZ * x - FX * z; at[a + 1] = SKY.y + y; at[a + 2] = SKY.z + FX * x - FZ * z;
      if (waits) { const b = ready * (0.5 + 0.5 * Math.sin(fleet.t * 2 + (i % 25) * 0.35)); lit[q] = 0.05; lit[q + 1] = 0.8; lit[q + 2] = 0.25; lit[q + 3] = b * 0.5; } else { lit[q] = L[q]; lit[q + 1] = L[q + 1]; lit[q + 2] = L[q + 2]; lit[q + 3] = L[q + 3]; }
      if (lit[q + 3] > 0.01) any++;
    }
    this.sky.visible = any > 0;
    this.sky.a.aAt.needsUpdate = this.sky.a.aLit.needsUpdate = any > 0;
    if (!this.mirror) return;
    const e = camera?.position, near = any && !waits && e && Math.hypot(e.x - this.centre[0], e.z - this.centre[1]) < 130 && e.y > this.level + 0.4 && e.y < this.level + 45;
    this.mirror.visible = !!near;
    if (!near) return;
    const w = this.mirror.a.aAt.array, l = this.mirror.a.aLit.array, up = e.y - this.level;
    let k = 0;
    for (let i = 0; i < n; i++) {
      // (ripples draw the light out towards the far shore: as if the drones stood much lower than they do; a true mirror would show them on the near lawn)
      const h = (at[i * 3 + 1] - this.level) * 0.2, t = up / (up + h), x = e.x + (at[i * 3] - e.x) * t, z = e.z + (at[i * 3 + 2] - e.z) * t;
      if (lit[i * 4 + 3] < 0.02 || !this.water(x, z)) continue;
      w[k * 4] = x; w[k * 4 + 1] = this.level + 0.05; w[k * 4 + 2] = z; w[k * 4 + 3] = Math.hypot(x - e.x, z - e.z, up);
      l[k * 4] = lit[i * 4]; l[k * 4 + 1] = lit[i * 4 + 1]; l[k * 4 + 2] = lit[i * 4 + 2]; l[k * 4 + 3] = Math.min(1.2, lit[i * 4 + 3]); k++;
    }
    this.mirror.geometry.instanceCount = k; this.mirror.visible = k > 0;
    this.mirror.a.aAt.needsUpdate = this.mirror.a.aLit.needsUpdate = k > 0;
  }
  /** The evening's own programme at the minute `minute` (js/drone-show-data.js) */
  programme(dt, minute, camera) {
    const f = this.fleet, P = PROGRAMME, on = onProgramme(minute);
    if (!on) { if (f.id || !f.standing) f.land(true); }
    else if (on.landing) { if (f.id) { if (on.since > 2) f.land(true); else f.land(false, P.landing - 0.6); } }
    else if (f.id !== on.id) { const took = on.i ? P.flight : P.start - 1; if (on.since > took + 0.5) { f.place(on.id); f.flight = on.since; f.took = took; } else f.go(on.id, took); }
    if (on || !f.standing) f.step(Math.min(dt, 0.1), { wind: [0.03 * Math.sin(f.t * 0.4), 0], tremble: 1 }); else f.t += dt;
    this.draw(camera, minute >= 21 * 60 + 20 && minute < 24 * 60 ? 0.6 : 0);
  }
  dispose() { for (const m of [this.sky, this.mirror]) if (m) { m.geometry.dispose(); m.material.dispose(); } }
}

// --- Jets of water -------------------------------------------------------------------------------------------------------------------
/**
 * Fountains: `jets` [{ x, y, z, h (m), dx, dz (how far it leans out on the way), hue 0–1, drops, w }], each a stream of blots running
 * up and falling back, all in the shader. Returns { mesh, power, colour (0: white water, 1: in its lamps' colours), night }.
 */
export function fountains(jets, name = 'Fountains') {
  const n = jets.reduce((s, j) => s + (j.drops || 16), 0), power = uniform(1), colour = uniform(0), night = uniform(0), turn = uniform(0);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const at = attribute('aAt', 'vec4'), way = attribute('aWay', 'vec4'); // (foot, height; out x, z, phase, hue)
  const T = at.w.mul(power).max(float(0.3)).mul(0.816).sqrt(), u = varying(time.div(T).add(way.z).fract(), 'vJetU'), jitter = sin(way.z.mul(91.7));
  m.vertexNode = Fn(() => {
    const h = at.w.mul(power), y = u.mul(float(1).sub(u)).mul(4).mul(h).mul(float(0.94).add(jitter.mul(0.06)));
    const spread = u.mul(u).mul(h).mul(0.09), p = vec3(at.x.add(way.x.mul(u)).add(jitter.mul(spread)), at.y.add(y), at.z.add(way.y.mul(u)).add(sin(way.z.mul(57.1)).mul(spread)));
    const v = cameraViewMatrix.mul(vec4(p, 1)).toVar(), size = h.mul(0.011).add(0.05).add(u.mul(h).mul(0.03)).mul(float(1).add(jitter.mul(0.4))), long = float(1.2).add(float(1).sub(u.mul(2)).abs().mul(5));
    v.xy.addAssign(positionGeometry.xy.mul(vec2(size, size.mul(long))));
    return cameraProjectionMatrix.mul(v);
  })();
  const q = varying(positionGeometry.xy, 'vJetQ'), a = float(1).sub(length(q)).clamp(0, 1).pow(1.2).mul(float(1).sub(u.mul(0.55)));
  const hue = varying(way.w, 'vJetHue').add(turn).mul(6.2832), lamp = vec3(sin(hue).mul(0.5).add(0.5), sin(hue.add(2.09)).mul(0.5).add(0.5), sin(hue.add(4.19)).mul(0.5).add(0.5)).pow(1.6);
  const plain = vec3(0.82, 0.88, 0.92).mul(float(1).sub(night.mul(0.88)));
  m.colorNode = vec4(plain.mul(float(1).sub(colour)).add(lamp.mul(1.35).add(0.2).mul(float(1.25).sub(u.mul(0.6))).mul(colour)), a.mul(0.5));
  const mesh = quads(n, { aAt: 4, aWay: 4 }, m, name);
  let k = 0;
  for (const j of jets) for (let i = 0, d = j.drops || 16; i < d; i++, k++) { mesh.a.aAt.array.set([j.x, j.y, j.z, j.h], k * 4); mesh.a.aWay.array.set([j.dx || 0, j.dz || 0, (k * 0.6180339 + i / d) % 1, j.hue || 0], k * 4); }
  mesh.renderOrder = 985;
  return { mesh, power, colour, night, turn };
}

/** Bonfires: `fires` [{ x, y, z, h }], tongues of flame and sparks, seen for miles. Returns { mesh, power } */
export function bonfires(fires, name = 'Bonfires') {
  const EACH = 34, power = uniform(0), m = glowing(), at = attribute('aAt', 'vec4'), way = attribute('aWay', 'vec4');
  const u = varying(time.mul(way.y).add(way.z).fract(), 'vFireU');
  m.vertexNode = Fn(() => {
    const h = at.w, spark = way.w, y = u.mul(h).mul(float(0.7).add(spark.mul(1.7))), sway = sin(time.mul(2.3).add(way.z.mul(40))).mul(u).mul(h).mul(0.09);
    const a = way.x, r = float(1).sub(u).mul(h).mul(0.2).add(spark.mul(u).mul(h).mul(0.12)), p = vec3(at.x.add(sin(a).mul(r)).add(sway), at.y.add(y), at.z.add(sin(a.add(1.57)).mul(r)));
    const v = cameraViewMatrix.mul(vec4(p, 1)).toVar(), d = v.z.negate(), own = h.mul(0.34).mul(float(1).sub(u.mul(0.75))).mul(float(1).sub(spark)).add(spark.mul(0.05));
    v.xy.addAssign(positionGeometry.xy.mul(max(own, d.mul(float(0.0042).mul(float(1).sub(spark.mul(0.9)))))).mul(vec2(0.8, 1.25)));
    return cameraProjectionMatrix.mul(v);
  })();
  const q = varying(positionGeometry.xy, 'vFireQ'), a = float(1).sub(length(q)).clamp(0, 1).pow(1.5), heat = float(1).sub(u);
  m.colorNode = vec4(vec3(1, heat.mul(0.55).add(0.12), heat.mul(heat).mul(0.28)).mul(a).mul(heat.mul(0.75).add(0.2)).mul(power), 1);
  const mesh = quads(fires.length * EACH, { aAt: 4, aWay: 4 }, m, name);
  fires.forEach((f, i) => { for (let k = 0; k < EACH; k++) { const q = (i * EACH + k) * 4, s = (k * 0.618) % 1; mesh.a.aAt.array.set([f.x, f.y, f.z, f.h], q); mesh.a.aWay.array.set([k * 2.4, 0.55 + 0.5 * s, s, k % 5 === 4 ? 1 : 0], q); } });
  mesh.renderOrder = 984;
  return { mesh, power };
}
