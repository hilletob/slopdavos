import * as THREE from 'three/webgpu';
import { float, vec2, vec3, color, attribute, abs, atan, cos, sin, sign, floor, fract, min, max, clamp, mix, step, smoothstep, length, fwidth, texture } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cityUniforms } from './tsl-materials.js';
import { plateAtlasTexture, PLATE_ATLAS, PLATE_COUNT, POLICE_PLATE } from './plates.js';
import { buildSteerableWheelGeo, taxiLettering } from './actor-models.js';
import { buildDoorMirrors, lampCode as lamps } from './vw-t3.js';
import { PV5, PV5_KINDS, PV5_MIRROR, CAB_SHIFT, FLARES, FLARE_POWER } from './kia-pv5-shape.js';
import { behindGlass, byPaint, driverSeen } from './driver-glass.js';
import { mirrorsSurround, vehicleMaterial } from './surround-reflections.js';

// js/kia-pv5.js
// The Kia PV5, the electric van of the street traffic (js/traffic.js), the car parks (js/parking.js) and the Post
// (js/missions-post.js), in its chassis variants (js/kia-pv5-shape.js PV5_KINDS): passenger van, cargo van, high roof, box
// body, pickup, light camper, all from one front end.
// The bodies are sampled by tools/build-kia-pv5.mjs (assets/models/kia-pv5.glb) from
//   "Kia Pv5" by teenlin3 (https://sketchfab.com/teenlin3),
//   https://sketchfab.com/3d-models/kia-pv5-25dc3716894c4c5ba7b2789b7bdcd1de,
//   licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/).
// Boxes, bed, pop-up roof, mirrors are added here. As with the VW T3 (js/vw-t3.js) one TSL material paints everything from
// the position (glass, cladding, lamps, seams, Swiss plates), and every draw is instanced: colour and lamps come with the
// instance (`paintColor`; `carState`: brake, left, right, lampCode()). So all variants share one shader; the passenger and
// the cargo van also share their vertices, only the `partId` beside them says which has windows.
// Until the GLB is there (or if it fails) a plain prism stands in; the meshes made so far get their bodies when it
// arrives (`waiting`).

// (BODY: with windows all round, CARGO: closed behind the front doors, CAB: as CARGO, but standing CAB_SHIFT farther ahead)
const PART = { BODY: 0, CARGO: 1, CAB: 2, TYRE: 3, RIM: 4, TRIM: 5, WHITE: 6, LINER: 7, MIRROR: 8, TAIL: 9, METAL: 10, GLASS: 11, SIGN: 12, PAINT: 13, PLATE: 14 };
const PARTS_WHEEL = { 2: PART.TYRE, 3: PART.RIM }; // (js/actor-models.js buildSteerableWheelGeo's parts)

// ---- The bodies (assets/models/kia-pv5.glb) -----------------------------------------------------------------------------
const MODEL_URL = new URL('../assets/models/kia-pv5.glb', import.meta.url);
let bodies = null; // name -> { position, normal, partId, index }, once loaded

function parse(buffer) {
  const dv = new DataView(buffer);
  if (buffer.byteLength < 28 || dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB');
  const jsonLength = dv.getUint32(12, true), start = 28 + jsonLength;
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
  const read = (i, Type, size) => {
    const a = json.accessors[i], offset = start + json.bufferViews[a.bufferView].byteOffset;
    if (!a.count || offset + a.count * size * Type.BYTES_PER_ELEMENT > buffer.byteLength) throw new Error('bad accessor');
    return new Type(buffer, offset, a.count * size);
  };
  const out = {};
  for (const { name, primitives: [{ attributes: at, indices }] } of json.meshes) {
    const n4 = read(at.NORMAL, Int8Array, 4), normal = new Float32Array(n4.length / 4 * 3);
    for (let i = 0; i < n4.length / 4; i++) for (let k = 0; k < 3; k++) normal[i * 3 + k] = n4[i * 4 + k] / 127;
    out[name] = {
      position: new THREE.BufferAttribute(read(at.POSITION, Float32Array, 3).slice(), 3), normal: new THREE.BufferAttribute(normal, 3),
      parts: read(at._PART, Uint8Array, 1).slice(), index: new THREE.BufferAttribute(read(indices, Uint16Array, 1).slice(), 1)
    };
  }
  if (!['body', 'high', 'cab', 'bodyFar', 'highFar', 'cabFar'].every((k) => out[k])) throw new Error('bodies missing');
  // (the door mirrors on, in the same buffers)
  for (const name of ['body', 'high', 'cab']) {
    const b = out[name], g = new THREE.BufferGeometry();
    g.setAttribute('position', b.position);
    g.setAttribute('normal', b.normal);
    g.setAttribute('partId', new THREE.BufferAttribute(Float32Array.from(b.parts), 1));
    g.setIndex(b.index);
    const all = mergeGeometries([g, ...mirrors()]);
    Object.assign(b, { position: all.attributes.position, normal: all.attributes.normal, parts: all.attributes.partId.array, index: all.index });
  }
  return out;
}
/** Resolves once the bodies are in use (true) or have failed (false: the prisms stay) */
export const pv5Ready = (typeof fetch === 'function'
  ? fetch(MODEL_URL).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
  : Promise.reject(new Error('no fetch')))
  .then((buffer) => {
    bodies = parse(buffer);
    geometries.clear();
    for (const [mesh, kind, lod, wheels, paint, state] of waiting) { mesh.geometry = withInstances(pv5Geometry(kind, lod, wheels), paint, state); mesh.boundingSphere = null; }
    waiting = null;
    return true;
  })
  .catch((err) => {
    console.warn('kia-pv5: bodies not loaded, keeping the prisms', err);
    waiting = null;
    return false;
  });

/** Body `name` as a geometry, its own skin marked `part` (its vertices shared by all who ask) */
function skin(name, part) {
  const b = bodies[name], g = new THREE.BufferGeometry();
  g.setAttribute('position', b.position);
  g.setAttribute('normal', b.normal);
  b.partIds ||= {};
  g.setAttribute('partId', b.partIds[part] ||= new THREE.BufferAttribute(Float32Array.from(b.parts, (p) => (p === 0 ? part : p)), 1));
  g.setIndex(b.index);
  return g;
}
// The stand-in until then: the outline as a prism
function prism(part, zRear) {
  const F = PV5.zFront - 0.1, shape = new THREE.Shape([[zRear, 0.27], [F, 0.27], [F, 1.1], [2.05, 1.28], [1.78, 1.36], [1.28, 1.8], [1.0, 1.88], [zRear + 0.2, 1.88], [zRear + 0.03, 1.7]].map(([z, y]) => new THREE.Vector2(z, y)));
  return marked(new THREE.ExtrudeGeometry(shape, { depth: 1.74, bevelEnabled: false }).translate(0, 0, -0.87).rotateY(-Math.PI / 2), part);
}

// ---- What is built on ------------------------------------------------------------------------------------------------------
function marked(g, part) {
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  const n = g.attributes.position.count;
  g.setAttribute('partId', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
  if (!g.index) g.setIndex([...Array(n).keys()]);
  g.clearGroups();
  return g;
}
const box = (part, w, h, l, x, y, z) => marked(new THREE.BoxGeometry(w, h, l).translate(x, y, z), part);
// A box with its edges rounded off a little, l long (the loads' boxes): the cross-section extruded
function crate(part, w, h, l, x, y, z, r = 0.05) {
  const a = w / 2 - r, b = h / 2 - r, s = new THREE.Shape();
  s.absarc(a, b, r, 0, Math.PI / 2).absarc(-a, b, r, Math.PI / 2, Math.PI).absarc(-a, -b, r, Math.PI, 1.5 * Math.PI).absarc(a, -b, r, 1.5 * Math.PI, 2 * Math.PI);
  return marked(new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false, curveSegments: 2 }).translate(x, y, z - l / 2), part);
}
const R = PV5.wheelRadius;
// What the boxes stand on behind the cab: the frame's beams, the mudguards, the rear beam with the lamps and the plate
// (`far`: of everything here only what is seen from far away)
const tail = PV5_KINDS.pv5box.zRear, bedFront = PV5.cabRear + CAB_SHIFT - 0.05, bedLength = bedFront - tail, bedMiddle = (bedFront + tail) / 2;
const chassis = (far) => {
  if (far) return [box(PART.LINER, 0.96, 0.18, bedLength, 0, 0.5, bedMiddle), ...[-1, 1].map((s) => box(PART.TAIL, 0.3, 0.1, 0.05, s * 0.72, 0.6, tail + 0.03))];
  const list = [], rear = PV5.axles[1] + CAB_SHIFT;
  for (const s of [-1, 1]) {
    list.push(box(PART.LINER, 0.12, 0.18, bedLength - 0.1, s * 0.42, 0.5, bedMiddle), box(PART.TAIL, 0.3, 0.1, 0.05, s * 0.72, 0.6, tail + 0.03));
    list.push(box(PART.TRIM, 0.26, 0.03, 0.8, s * 0.82, R * 2 + 0.06, rear), box(PART.TRIM, 0.26, 0.24, 0.03, s * 0.82, 0.5, rear - 0.44));
  }
  list.push(box(PART.TRIM, 1.75, 0.12, 0.06, 0, 0.6, tail + 0.06), box(PART.LINER, 1.3, 0.1, 0.7, 0, 0.42, 0.0 + rear + 0.9),
    marked(new THREE.PlaneGeometry(0.52, 0.12).rotateY(Math.PI).translate(0, 0.62, tail + 0.027), PART.PLATE));
  return list;
};
const FITTINGS = {
  pv5box: (far) => (far ? [...chassis(far), box(PART.WHITE, 2.0, 1.92, bedLength - 0.02, 0, 1.66, bedMiddle), box(PART.WHITE, 1.0, 0.36, 0.3, 0, 2.3, bedFront + 0.15)] : [...chassis(), crate(PART.WHITE, 2.0, 1.86, bedLength - 0.02, 0, 1.69, bedMiddle), box(PART.TRIM, 1.96, 0.07, bedLength - 0.06, 0, 0.74, bedMiddle),
    crate(PART.WHITE, 1.0, 0.36, 0.3, 0, 2.3, bedFront + 0.15, 0.06), box(PART.TRIM, 0.8, 0.2, 0.02, 0, 2.3, bedFront + 0.31)]),
  pv5pickup: (far) => {
    const y = 0.8, h = 0.36, list = [...chassis(far), box(PART.METAL, 1.94, 0.06, bedLength, 0, y - 0.03, bedMiddle)];
    for (const s of [-1, 1]) list.push(box(PART.METAL, 0.035, h, bedLength, s * 0.95, y + h / 2, bedMiddle));
    if (far) return [...list, box(PART.METAL, 1.9, h, 0.035, 0, y + h / 2, tail + 0.02), box(PART.TRIM, 1.7, 0.95, 0.03, 0, y + 0.5, bedFront - 0.02)];
    // (the tailboard, the headboard with its bars against the cab, a crate and planks aboard)
    list.push(box(PART.METAL, 1.9, h, 0.035, 0, y + h / 2, tail + 0.02), box(PART.METAL, 1.9, h, 0.035, 0, y + h / 2, bedFront - 0.02));
    for (const s of [-0.8, -0.4, 0, 0.4, 0.8]) list.push(box(PART.TRIM, 0.04, 0.95, 0.04, s, y + 0.5, bedFront - 0.02));
    list.push(box(PART.TRIM, 1.7, 0.05, 0.05, 0, y + 0.97, bedFront - 0.02), box(PART.TRIM, 0.62, 0.34, 0.46, -0.48, y + 0.17, bedFront - 0.4), box(PART.WHITE, 0.5, 0.26, 0.4, 0.42, y + 0.13, bedFront - 0.42));
    return list;
  },
  pv5camper: (far) => {
    if (far) return [box(PART.WHITE, 1.44, 0.16, 2.3, 0, 1.97, -0.85), box(PART.TRIM, 0.11, 0.11, 2.3, -0.82, 1.92, -0.6)];
    // (the pop-up roof closed: a flat shell, wedge-shaped ahead; the awning's case along the right; a solar panel)
    const shell = crate(PART.WHITE, 1.44, 0.17, 2.5, 0, 1.97, -0.75, 0.06), p = shell.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.4 && p.getY(i) > 1.97) { p.setY(i, p.getY(i) - 0.07); p.setZ(i, p.getZ(i) - 0.16); }
    shell.computeVertexNormals();
    return [shell, box(PART.GLASS, 0.9, 0.02, 1.15, 0, 2.06, -1.1), crate(PART.TRIM, 0.11, 0.11, 2.3, -0.82, 1.92, -0.6, 0.04)];
  }
};
const KIND_BODY = { pv5: ['body', PART.BODY], pv5cargo: ['body', PART.CARGO], pv5high: ['high', PART.CARGO], pv5box: ['cab', PART.CAB], pv5pickup: ['cab', PART.CAB], pv5camper: ['body', PART.BODY] };
const mirrors = () => buildDoorMirrors(PV5_MIRROR, { housing: PART.TRIM, glass: PART.MIRROR }).map((g) => marked(g, g.attributes.partId.getX(0)));
const wheelGeometry = (side) => { // (js/actor-models.js' wheel in this material's parts)
  const g = buildSteerableWheelGeo({ wheelRadius: R }, side), id = g.attributes.partId;
  g.deleteAttribute('uv');
  for (let i = 0; i < id.count; i++) id.setX(i, PARTS_WHEEL[id.getX(i)]);
  if (!g.index) g.setIndex([...Array(id.count).keys()]);
  return g;
};

const geometries = new Map();
/** Variant `kind`'s vertices: `lod` 'near' or 'far' (far away, with blocks for wheels); `wheels`: with the wheels on it (a
 *  parked one). Built once each. */
function pv5Geometry(kind, lod, wheels = false) {
  const key = `${kind}|${lod}|${wheels ? 1 : 0}`;
  if (geometries.has(key)) return geometries.get(key);
  const far = lod === 'far', [name, part] = KIND_BODY[kind], dz = part === PART.CAB ? CAB_SHIFT : 0, spec = PV5_KINDS[kind];
  const list = [], fittings = FITTINGS[kind]?.(far) || [];
  let g = bodies ? skin(far ? `${name}Far` : name, part) : prism(part, name === 'cab' ? PV5.cabRear : PV5.zRear + 0.05);
  if (dz) g = g.clone().translate(0, 0, dz);
  list.push(g, ...fittings);
  if (far || !bodies) for (const s of [-1, 1]) for (const z of spec.axles) list.push(box(PART.LINER, 0.2, R * 1.7, R * 1.7, s * (PV5.wheelX + 0.05), R * 0.9, z), box(PART.WHITE, 0.02, R * 0.7, R * 0.7, s * (PV5.wheelX + 0.155), R, z));
  else if (wheels) for (const s of [-1, 1]) for (const z of spec.axles) list.push(wheelGeometry(s).translate(s * PV5.wheelX, R, z));
  const out = list.length > 1 ? mergeGeometries(list) : g;
  out.computeBoundingBox();
  out.computeBoundingSphere();
  geometries.set(key, out);
  return out;
}

// ---- The instanced draws ----------------------------------------------------------------------------------------------------
function withInstances(shared, paint, state) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(shared.attributes)) g.setAttribute(name, a);
  g.setIndex(shared.index);
  g.setAttribute('paintColor', paint);
  g.setAttribute('carState', state);
  if (!shared.boundingSphere) shared.computeBoundingSphere();
  g.boundingSphere = shared.boundingSphere.clone();
  g.dispose = () => {}; // (a mission or a cell of the town that goes must not take the vertices the others draw)
  return g;
}
const instanced = (n, size) => new THREE.InstancedBufferAttribute(new Float32Array(n * size), size);
let waiting = new Set();

/**
 * `count` vans of variant `kind` in one instanced draw: { mesh.geometry.attributes.paintColor, .carState } hold each one's
 * colour (linear rgb) and lamps ([brake, left, right, lampCode()]). lod: 'near' | 'far'; wheels: on it (parked ones), else
 * they are drawn apart (createPv5Wheels).
 */
export function createPv5Mesh(kind, lod, count, { wheels = false } = {}) {
  const n = Math.max(1, count), paint = instanced(n, 3), state = instanced(n, 4);
  const mesh = new THREE.InstancedMesh(withInstances(pv5Geometry(kind, lod, wheels), paint, state), createPv5Material(), n);
  mesh.name = `PV5 ${kind} ${lod}`;
  mesh.userData.keepCpu = true; // (js/gpu-memory.js: the vertices are shared, and merged from again)
  waiting?.add([mesh, kind, lod, wheels, paint, state]);
  return mesh;
}
const wheelGeometries = {};
/** `count` wheels of one side (-1 right, 1 left), about their own axles */
export function createPv5Wheels(side, count) {
  const n = Math.max(1, count);
  return new THREE.InstancedMesh(withInstances(wheelGeometries[side] ||= wheelGeometry(side), instanced(n, 3), instanced(n, 4)), createPv5Material(), n);
}
/** The taxi's lit roof sign, over the passenger van's windscreen */
export function createPv5Sign(count) {
  const n = Math.max(1, count);
  return new THREE.InstancedMesh(withInstances(crate(PART.SIGN, 0.62, 0.15, 0.16, 0, 1.97, 0.55, 0.04), instanced(n, 3), instanced(n, 4)), createPv5Material(), n);
}
/** carState.w of a PV5: its lamps (js/vw-t3.js lampCode) and, for one with a plate of its own (a taxi, js/plates.js
 *  taxiPlate), that plate's index */
export const lampCode = (on, high = false, reverse = false, plate = null) => lamps(on, high, reverse) + (plate === null || plate === undefined ? 0 : 8 * (plate + 1));

// ---- Material -----------------------------------------------------------------------------------------------------------------
const cov = (d) => { const w = max(fwidth(d), 0.0008); return smoothstep(w, w.negate(), d); };
const line = (d, half) => cov(abs(d).sub(half));
const rect = (u, v, hw, hh, r = 0.01) => {
  const qx = abs(u).sub(hw - r), qy = abs(v).sub(hh - r);
  return length(max(vec2(qx, qy), 0.0)).add(min(max(qx, qy), 0.0)).sub(r);
};
const segment = (u, v, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, pu = u.sub(ax), pv = v.sub(ay), h = clamp(pu.mul(dx).add(pv.mul(dy)).div(dx * dx + dy * dy), 0.0, 1.0);
  return length(vec2(pu.sub(h.mul(dx)), pv.sub(h.mul(dy))));
};
const path = (u, v, pts) => pts.slice(1).reduce((d, p, i) => { const s = segment(u, v, pts[i], p); return d ? min(d, s) : s; }, null);

let material = null;
/** The one material of all PV5s (see above); the numbers are read off the model's front, side and rear views */
export function createPv5Material() {
  if (material) return material;
  const one = float(1);
  const p = attribute('position', 'vec3'), n = attribute('normal', 'vec3'), partId = attribute('partId', 'float');
  const state = attribute('carState', 'vec4'), paint = attribute('paintColor', 'vec3');
  const isPart = (id) => step(abs(partId.sub(id)), 0.25);
  const isCab = isPart(PART.CAB), closed = isPart(PART.CARGO).add(isCab), isBody = isPart(PART.BODY).add(closed), open = isPart(PART.BODY);
  const isTyre = isPart(PART.TYRE), isRim = isPart(PART.RIM), isTrim = isPart(PART.TRIM), isWhite = isPart(PART.WHITE), isLiner = isPart(PART.LINER);
  const isMirror = isPart(PART.MIRROR), isTail = isPart(PART.TAIL), isMetal = isPart(PART.METAL), isGlass = isPart(PART.GLASS), isSign = isPart(PART.SIGN), isPlate = isPart(PART.PLATE);
  const y = p.y, ax = abs(p.x), z = p.z.sub(isCab.mul(CAB_SHIFT));
  const under = (edge) => cov(y.sub(edge)), over = (edge) => cov(float(edge).sub(y)), ahead = (at) => cov(float(at).sub(z)), behind = (at) => cov(z.sub(at));
  const nose = step(1.62, z).mul(isBody), tailEnd = step(z, -2.0).mul(isBody);

  // The dark cladding: sill band, flares, the bumpers' lower halves and corners (js/kia-pv5-shape.js claddingLine)
  let flares = float(0);
  for (const [zc, half, foot, rise] of FLARES) {
    const u = clamp(abs(z.sub(zc)).div(half), 0, 1);
    flares = max(flares, under(one.sub(u.pow(FLARE_POWER)).max(0.0001).pow(1 / FLARE_POWER).mul(rise).add(foot)).mul(step(abs(z.sub(zc)), half)));
  }
  // (the bumper's middle: a black panel behind the number plate, a silver lip over it, a silver skid plate at the foot)
  const middle = cov(ax.sub(0.585)).mul(step(2.0, z)), lip = middle.mul(over(0.668)).mul(under(0.7)), skid = cov(rect(p.x, y.sub(0.352), 0.6, 0.04, 0.02)).mul(step(2.0, z));
  const plateField = middle.mul(over(0.545)).mul(under(0.668));
  const cladding = max(max(flares, under(0.515).mul(step(z, 2.02))), max(under(0.63).mul(step(2.0, z)),
    cov(rect(p.x, y.sub(0.757), 0.53, 0.062, 0.05)).mul(step(2.05, z))));
  const grille = cov(rect(p.x, y.sub(0.475), 0.44, 0.06, 0.01)).mul(step(2.05, z));
  const slats = smoothstep(0.25, 0.75, abs(fract(y.div(0.03)).sub(0.5)).mul(2));
  const stepPad = cov(rect(p.x, y.sub(0.45), 0.74, 0.045, 0.01)).mul(step(z, -2.2));

  // The dark glasshouse over the belt, one with the bonnet: from the slot across the nose up into the windscreen and back
  // over the pillars to the front doors, its lower edge rising a little towards them; behind the doors only where there
  // are windows. The bonnet ends in a shut line at the windscreen's foot.
  const belt = mix(mix(float(1.232), float(1.112), smoothstep(0.17, 0.42, z)), float(1.05), smoothstep(1.0, 2.0, z));
  const dark = cov(belt.sub(y)).mul(max(ahead(-0.02), open)).mul(under(1.8)).mul(isBody);
  const cowl = line(y.sub(1.362), 0.008).mul(cov(ax.sub(0.76))).mul(nose);
  // its panes
  const screen = cov(rect(p.x.mul(y.sub(1.36).mul(0.1).add(1)), y.sub(1.578), 0.69, 0.205, 0.05)).mul(smoothstep(0.2, 0.35, n.z)).mul(step(1.0, z));
  const slope = z.sub(1.0).add(y.sub(1.2).mul(0.24)); // (the front door's window leans with the windscreen)
  const doorPane = max(rect(z.sub(0.58), y.sub(1.47), 0.42, 0.285, 0.03), slope);
  const quarter = max(max(slope.negate().add(0.055), z.sub(1.62).add(y.sub(1.36).mul(1.15))), abs(y.sub(1.53)).sub(0.19));
  const midPane = rect(z.add(0.64), y.sub(1.51), 0.485, 0.235, 0.04), rearPane = rect(z.add(1.66), y.sub(1.51), 0.42, 0.235, 0.05);
  const sidePanes = max(max(cov(doorPane), cov(quarter)), max(cov(midPane), cov(rearPane)).mul(open)).mul(step(0.7, ax));
  const backPane = cov(rect(p.x, y.sub(1.5), 0.64, 0.225, 0.05)).mul(tailEnd).mul(open).mul(step(z, -2.12));
  const glass = max(max(screen, sidePanes), backPane).mul(dark);
  const wipers = line(min(segment(p.x, y, [-0.62, 1.385], [-0.06, 1.41]), segment(p.x, y, [0.06, 1.385], [0.62, 1.41])), 0.007).mul(screen);

  // Seams, handles, the roof's ribs
  const vertical = (at, y0, y1) => line(z.sub(at), 0.0045).mul(step(y0, y)).mul(step(y, y1));
  const flapSeam = line(rect(p.x, y.sub(0.86), 0.1, 0.055, 0.04), 0.003).mul(step(2.0, z));
  const seams = max(max(vertical(-0.02, 0.5, 1.79), vertical(1.04, 0.93, 1.11)), max(max(vertical(-1.16, 0.86, 1.79), line(y.sub(1.09), 0.005).mul(step(z, -1.16)).mul(step(-2.05, z))).mul(step(p.x, 0)).mul(one.sub(isCab)),
    max(flapSeam, max(line(ax, 0.004).mul(closed), line(rect(p.x, y.sub(1.165), 0.7, 0.64, 0.04), 0.004)).mul(step(z, -2.12)).mul(step(0.52, y)).mul(step(y, 1.79)).mul(one.sub(isCab))))).mul(isBody);
  const handle = cov(rect(abs(z.add(0.01)).sub(0.19), y.sub(0.965), 0.085, 0.022, 0.02)).mul(step(0.7, ax)).mul(isBody);
  const ribs = line(min(min(ax, abs(ax.sub(0.33))), abs(ax.sub(0.6))), 0.02).mul(smoothstep(0.8, 0.95, n.y)).mul(step(z, 0.8)).mul(step(-1.95, z)).mul(isBody).mul(one.sub(isCab));

  // Lamps ahead: the dark slot across the nose, the light's broad line from its ends up through the black (day and night), the
  // headlamps in the bumper's upper edge, the indicators in the line's upper part
  const slot = max(cov(rect(ax.sub(0.41), y.sub(1.062), 0.21, 0.016, 0.01)), cov(rect(p.x, y.sub(1.062), 0.21, 0.014, 0.01)).mul(0.5)).mul(step(1.95, z));
  const wing = path(ax, y, [[0.615, 1.045], [0.665, 1.09], [0.755, 1.19], [0.785, 1.34]]);
  const wingEdge = cov(wing.sub(0.03)).mul(nose), wingLine = cov(wing.sub(0.018)).mul(nose);
  const lens = max(cov(rect(ax.sub(0.4), y.sub(0.775), 0.075, 0.021, 0.01)), cov(rect(ax.sub(0.245), y.sub(0.775), 0.045, 0.012, 0.008)).mul(0.35)).mul(step(2.05, z));
  // Lamps behind: the tall strips in their dark housings at the corners, hooked inwards at the top; reverse lamps low
  const strip = path(ax, y, [[0.79, 0.93], [0.775, 1.5], [0.755, 1.535], [0.72, 1.545]]);
  const tailHousing = cov(rect(ax.sub(0.785), y.sub(1.21), 0.062, 0.345, 0.02)).mul(behind(-2.12)).mul(isBody).mul(one.sub(isCab));
  const tailStrip = cov(strip.sub(0.019)).mul(tailEnd).mul(one.sub(isCab));
  const turnStrip = tailStrip.mul(step(1.3, y)), redStrip = tailStrip.mul(step(y, 1.3));
  const highBrake = cov(rect(p.x, y.sub(1.785), 0.17, 0.009, 0.006)).mul(tailEnd).mul(one.sub(isCab)).mul(step(z, -2.1));
  const reverseBody = cov(rect(ax.sub(0.8), y.sub(0.72), 0.034, 0.026, 0.008)).mul(tailEnd).mul(one.sub(isCab));
  // (the box's and the pickup's: a block a side, amber outside, white inside)
  const blockTurn = isTail.mul(step(0.8, ax)), blockReverse = isTail.mul(step(ax, 0.62)), blockRed = isTail.mul(one.sub(blockTurn)).mul(one.sub(blockReverse));
  const red = max(redStrip, blockRed), amberRear = max(turnStrip, blockTurn), white = max(reverseBody, blockReverse);

  // Swiss plates (js/plates.js), by the colour as the traffic cars' are
  const plateF = cov(rect(p.x, y.sub(0.622), 0.15, 0.04, 0.006)).mul(step(2.05, z)).mul(isBody);
  const plateR = cov(rect(p.x, y.sub(0.62), 0.25, 0.055, 0.006)).mul(max(step(z, -2.1).mul(isBody).mul(one.sub(isCab)), isPlate));
  const hashed = floor(fract(paint.r.mul(7).add(paint.g.mul(13)).add(paint.b.mul(17)).add(0.37)).mul(PLATE_COUNT));
  const own = floor(state.w.div(8).add(0.01)); // (lampCode: 1 + the plate's index, 0 for one by the colour)
  const plate = mix(hashed.add(step(abs(hashed.sub(POLICE_PLATE)), 0.5)), own.sub(1), step(0.5, own)).toVar();
  const plateRow = floor(plate.div(PLATE_ATLAS.cols)), plateCol = plate.sub(plateRow.mul(PLATE_ATLAS.cols));
  const cell = (u, v, top, h) => vec2(plateCol.add(clamp(u, 0.004, 0.996)).div(PLATE_ATLAS.cols), one.sub(plateRow.add(one.sub(clamp(v, 0.01, 0.99))).mul(h).add(top).div(PLATE_ATLAS.size)));
  const atlas = plateAtlasTexture();
  const plateRearColour = texture(atlas, cell(p.x.div(-0.5).add(0.5), y.sub(0.62).div(0.11).add(0.5), 0, PLATE_ATLAS.rearH)).rgb;
  const plateFrontColour = texture(atlas, cell(p.x.div(0.3).add(0.5), y.sub(0.622).div(0.08).add(0.5), PLATE_ATLAS.frontY, PLATE_ATLAS.frontH)).rgb;

  // The taxi's roof sign, read from ahead and from behind
  const signText = taxiLettering(p.x.mul(sign(n.z)), y.sub(1.972), 0.088).mul(step(0.5, abs(n.z))).mul(isSign);

  // ---- Colour ---------------------------------------------------------------------------------------------------------------
  const cladCol = color(0x2b2c2e), lensCol = color(0xcdd5da);
  let col = paint.mul(smoothstep(0.3, 0.9, y).mul(0.14).add(0.86)).mul(one.sub(ribs.mul(0.14)));
  col = mix(col, color(0x101215), seams.mul(0.85));
  col = mix(col, color(0x1b1d20), handle);
  col = mix(col, cladCol, cladding);
  col = mix(col, color(0x0e0f11).mul(slats.mul(0.9).add(0.5)), grille);
  col = mix(col, color(0x3a3c3f), stepPad);
  col = mix(col, color(0x0d0f12), plateField);
  col = mix(col, color(0x9a9ea2), max(lip, skid));
  col = mix(col, color(0x0d0f12), max(dark, tailHousing));
  const driver = driverSeen({ at: vec3(p.x, y, z), eye: [0.41, 1.5, 0.62], row: byPaint(paint) }); // (js/cockpit-specs.js pv5Cockpit)
  const driven = step(0.5, fract(state.w.add(0.01).div(8)).mul(8)); // (its lamps are on)
  col = mix(col, behindGlass(mix(color(0x0c1219), color(0x2a3a4d), smoothstep(1.2, 1.85, y)), driver, driven), glass);
  col = mix(col, color(0x050607), max(wipers, cowl));
  col = mix(col, color(0x15171a), max(slot, wingEdge));
  col = mix(col, lensCol, max(wingLine, lens));
  col = mix(col, color(0x8c1016), max(red, highBrake));
  col = mix(col, color(0x9c4a14), amberRear);
  col = mix(col, lensCol, white);
  // (the wheels: a black disc with four silver blades and a bright rim; those of a parked van stand at their axles)
  const onAxle = step(abs(p.z), R + 0.03), atAxle = p.z.sub(mix(float(PV5.axles[1]), float(PV5.axles[0]), step(0, p.z)));
  const wz = mix(atAxle, p.z, onAxle), wy = mix(y.sub(R), y, onAxle);
  const wr = length(vec2(wz, wy)), turn = atan(wy, wz).div(Math.PI / 2), quarterTurn = fract(turn).sub(0.5).mul(Math.PI / 2);
  const blade = cov(rect(wr.mul(cos(quarterTurn)).sub(0.148), wr.mul(sin(quarterTurn)), 0.034, 0.062, 0.012));
  const rimCol = mix(mix(color(0x141518), color(0xb9bdc0), blade), color(0x8d9093), cov(abs(wr.sub(0.207)).sub(0.007)));
  col = mix(col, rimCol, isRim);
  col = mix(col, color(0x17181b).mul(smoothstep(0.28, 0.32, wr).mul(0.25).add(0.75)), isTyre);
  col = mix(col, color(0x1c1e21), isTrim);
  col = mix(col, color(0xe9ebe8).mul(one.sub(line(fract(p.z.div(0.62).add(0.27)).sub(0.5).mul(0.62), 0.004).mul(step(0.95, ax)).mul(0.25))), isWhite);
  col = mix(col, color(0x0b0c0e), isLiner);
  col = mix(col, color(0x9a9ea1).mul(one.sub(line(fract(y.div(0.12)).sub(0.5).mul(0.12), 0.006).mul(0.25))), isMetal);
  col = mix(col, color(0x0d1524), isGlass);
  col = mix(col, color(0x7c8a94), isMirror);
  col = mix(col, mix(color(0xffe9a0), color(0x0c0d0f), signText), isSign);
  col = mix(col, color(0x16181b), isPlate);
  col = mix(col, plateFrontColour, plateF);
  col = mix(col, plateRearColour, plateR);

  // ---- Roughness & metalness --------------------------------------------------------------------------------------------------
  const plates = max(plateF, plateR), lampFaces = max(max(max(wingLine, lens), max(red, amberRear)), white);
  const matte = max(max(max(cladding.mul(isBody).mul(one.sub(lens)).mul(one.sub(max(plateField, max(lip, skid)))), isTrim), max(isLiner, isTyre)), max(grille, stepPad)).mul(one.sub(plates));
  const glossy = max(max(max(dark, plateField), lampFaces), max(isGlass, isMirror));
  let rough = mix(mix(float(0.3), float(0.1), glossy), float(0.45), max(max(plates, isRim), max(isMetal, isWhite)));
  rough = mix(rough, float(0.72), matte.mul(one.sub(lampFaces)));
  rough = mix(rough, float(0.65), isSign);
  let metal = mix(float(0.2), float(0.12), glossy);
  metal = mix(mix(metal, float(0.5), max(isMetal, isMirror)), float(0.02), max(max(matte, plates), max(isWhite, isSign)));

  // ---- Lamps lit ----------------------------------------------------------------------------------------------------------------
  const night = smoothstep(0.6, 1.15, cityUniforms.uInteriorGlow);
  const code = state.w.sub(own.mul(8)), reversing = step(3.5, code), lit = code.sub(reversing.mul(4)), on = step(0.5, lit), high = step(1.5, lit);
  const blink = max(state.y.mul(step(0.0, p.x)), state.z.mul(step(p.x, 0.0)));
  const day = color(0xf2f6ff).mul(wingLine.mul(on).mul(night.mul(1.3).add(0.9)).mul(one.sub(blink.mul(step(1.1, y)))));
  const head = color(0xf6f8ff).mul(lens.mul(on).mul(night).mul(high.mul(3).add(2.6)));
  const redLit = color(0xff0a12).mul(max(red, highBrake.mul(state.x)).mul(state.x.mul(2.1).add(night.mul(on).mul(0.6))));
  const amber = color(0xff9a14).mul(max(amberRear, wingLine.mul(step(1.1, y))).mul(blink).mul(2.4));
  const back = color(0xf0f6ff).mul(white.mul(reversing).mul(1.8));
  const small = plateRearColour.mul(plateR.mul(night).mul(on).mul(0.3)).add(color(0xffe28a).mul(isSign.mul(on).mul(one.sub(signText)).mul(night.mul(0.75).add(0.2))));

  const mat = vehicleMaterial();
  mat.colorNode = col;
  mat.roughnessNode = rough;
  mat.metalnessNode = metal;
  mirrorsSurround(mat);
  mat.emissiveNode = day.add(head).add(redLit).add(amber).add(back).add(small);
  mat.userData.shared = true; // (the traffic's, the car parks' and the missions': nobody's to dispose)
  material = mat;
  return mat;
}
