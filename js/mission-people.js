import * as THREE from 'three/webgpu';
import { Fn, float, int, vec2, vec3, vec4, attribute, cross, abs, clamp, dot, instanceIndex, max, mix, normalize, normalLocal, smoothstep, step, texture, uniform, uv, varying } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PERSON_BONES as B, PersonRig, buildPersonGeometry, poseBuffer } from './pedestrians.js';
import { loadPersonModel } from './person-models.js';
import { loadPersonClips } from './person-clips.js';
import { painted } from './missions-props.js';
import { FISTS } from './character/hands.js';
import { dressCast, newFigures, people, peopleReady, handsOf } from './character/in-game.js';
import { STANDS, softBinding } from './character/footwear.js';
import { bodies, crowdBody, crowdMaterial, frozenBody, packedWay, whenPeople } from './character/baked.js';
import { life, moodOf, speakerOf } from './character/life.js';
import { Life } from './character/moves.js';
import { Supple } from './character/supple.js';
import { QUALITY } from './quality.js';

// js/mission-people.js
// The people of the rescue missions (js/missions-ambulance.js, js/missions-sos.js) and on the pistes: the game's converted figures
// (js/person-models.js), posed by its PersonRig, put into working clothes and given poses the rig has no gait for.
//   Cast     the people of one run. Each is a mesh of its own (one draw): they all wear something else. All read their
//            bones from one buffer, so all their materials are one shader. Until a figure's model is there (and if it
//            never comes) the lofted body of js/pedestrians.js wears the same clothes.
//   OUTFITS  what they wear. The cloth is dyed in the material, over the folds of the figure's own texture: the jacket
//            down to its hem, the trousers, gloves, shoes, reflective bands, a print on the back and the chest; the
//            jacket is padded out along the normals. What stands off the body (collar, helmet, beanie, goggles, ski
//            boots, skis, poles, rucksack) is geometry merged into the figure's, tied to its bones.
//   POSES    kneeling, sitting, lying, bending, skiing: the pelvis, the trunk, hands and feet as targets in the
//            figure's own frame; Figure.strike() solves the limbs, over the walking pose by a weight.
//   DressedCrowd, bakeFigure  many in one outfit, everyone in their own colours; a figure frozen in a pose: the skiers and
//            snowboarders on the pistes (js/winter-sports.js).
//   bedding  the blanket with its straps over someone lying (the stretcher's, the rescue sledge's).
// No new download: the models, the clips and their textures are the player's figures.

const STRIDE = 31; // vec4s a person in the pose buffer (js/pedestrians.js: 15 bones of two, the build)
const CROWD_STRIDE = STRIDE + 1; // ... of a DressedCrowd: the build's place and one more hold the colours
const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 8, 9, 0, 11, 12, 13];
const ARM_BIND = 0.14; // (the bind pose's arms hang this far out, js/pedestrians.js ARM_BIND_ABDUCTION)
const SIDES = [1, -1];
const ARM = [[B.UPPER_ARM_L, B.FOREARM_L], [B.UPPER_ARM_R, B.FOREARM_R]];
const LEG = [[B.THIGH_L, B.SHIN_L, B.FOOT_L, B.TOE_L], [B.THIGH_R, B.SHIN_R, B.FOOT_R, B.TOE_R]];
const PALM = 0.07; // m from the wrist to the palm
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
export const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
export const ramp = (t, a, b) => clamp01((t - a) / (b - a));

// --- What stands off the body: painted parts in the bind pose, tied to a bone ----------------------------------------
// (the bind pose: standing at the origin facing +z, the left at +x; `kind`: 1 always there, 2 the skis, 3 the poles,
// 4 the splint, 5 the rucksack: Figure.wear() shows and hides those; 6 a snowboarder's boots and board)
const ALWAYS = 1, SKIS = 2, POLES = 3, SPLINT = 4, PACK = 5, BOARD = 6, KINDS = 6;
const EXTRAS = { skis: 'x', poles: 'y', splint: 'z', pack: 'w' };
// (a crowd's gear in the colours of whoever wears it instead of its own: their jacket's, their helmet's and skis')
const JACKET = -1, ACCENT = -2;
const part = (geometry, hex, bone, kind = ALWAYS) => ({ geometry: painted(geometry, hex < 0 ? 0xffffff : hex), hex, bone, kind });
const STRAP = 0x1b1d22;
const boxOf = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const UP = new THREE.Vector3(0, 1, 0);
function rod(a, b, r, seg = 6, r2 = r) {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), L = D.length();
  return new THREE.CylinderGeometry(r2, r, L, seg).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, D.divideScalar(L))).translate(A.x, A.y, A.z);
}
/** Parts that are clothes: `what` they are, for the bodies that have a wardrobe of their own (js/character/in-game.js) */
const tagged = (what, parts, more) => { for (const p of parts) Object.assign(p, { what }, more); return parts; };
/** A closed surface through rings of points (each a function of the angle, 0 at the left, a quarter turn to the front) */
function rings(rows, seg, capEnd = false) {
  const pos = [], idx = [];
  rows.forEach((row, i) => {
    for (let k = 0; k <= seg; k++) pos.push(...row((k / seg) * Math.PI * 2));
    if (i) for (let k = 0; k < seg; k++) { const a = (i - 1) * (seg + 1) + k, b = i * (seg + 1) + k; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  if (capEnd) { const o = (rows.length - 1) * (seg + 1); for (let k = 1; k < seg - 1; k++) idx.push(o, o + k + 1, o + k); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Point `i` of a head's hair pressed into the shell of a cap, less and less towards its rim */
function pressed(pos, i, head, most) {
  const y = pos[i * 3 + 1], ex = (pos[i * 3] - head.x) / head.rx, ey = (y - head.y) / head.ry, ez = (pos[i * 3 + 2] - head.z) / head.rz, r = Math.hypot(ex, ey, ez);
  const k = (most + 0.6 * (1 - ramp(y, head.y - 0.03, head.y + 0.03))) / r;
  if (k < 1) { pos[i * 3] = head.x + ex * k * head.rx; pos[i * 3 + 1] = head.y + ey * k * head.ry; pos[i * 3 + 2] = head.z + ez * k * head.rz; }
}
/** The head of a figure's geometry: the crown's height, the forehead's z, half its width (as js/player-figure.js helmetFit) */
function headOf(geometry, lofted) {
  const p = geometry.attributes.position, k = geometry.attributes.skin;
  let front = -Infinity, top = -Infinity, half = 0;
  const each = (f) => { for (let i = 0; i < p.count; i++) if (k.getX(i) === B.HEAD && k.getZ(i) <= 0.5 && p.getY(i) >= 1.56) f(p.getX(i), p.getY(i), p.getZ(i)); };
  each((x, y, z) => { if (y > 1.66 && y < 1.74 && Math.abs(x) < 0.04) front = Math.max(front, z); });
  if (!Number.isFinite(front)) front = 0.08;
  each((x, y, z) => { if (Math.abs(x) < 0.06 && z < front - 0.03 && z > front - 0.13) top = Math.max(top, y); });
  if (!Number.isFinite(top)) top = 1.78;
  top = Math.min(top, 1.815); // (a mop of curls is pressed down under a cap)
  each((x, y, z) => { if (y > top - 0.13 && y < top - 0.08 && z > front - 0.16) half = Math.max(half, Math.abs(x)); });
  half = Math.min(0.092, Math.max(0.074, half));
  // (eyes: how far down from the crown they lie, rad; 1.685 m up in the converted figures, 1.627 in the lofted one)
  const y = top - 0.1, eyes = Math.acos(Math.max(-0.6, Math.min(0.6, ((lofted ? 1.627 : 1.685) - y) / 0.13)));
  return { x: 0, y, z: front - 0.093, rx: half, ry: 0.1, rz: 0.098, eyes };
}
/** A shell over the head: from the crown down to `rim(a)` (rad from the crown; a: 0 the left ear, a quarter turn the
 *  brow), `off` m off the head, its lower edge turned in */
function shell(h, off, rim, seg = h.low ? 10 : 22, rows = h.low ? 4 : 9) {
  const at = (t, o, dy = 0) => (a) => {
    const phi = rim(a) * t, s = Math.sin(phi);
    return [h.x + Math.cos(a) * s * (h.rx + o), h.y + dy + Math.cos(phi) * (h.ry + o), h.z + Math.sin(a) * s * (h.rz + o)];
  };
  const list = [];
  for (let i = 0; i <= rows; i++) list.push(at(i === 0 ? 0.001 : i / rows, off));
  list.push(at(1.01, off * 0.3), at(0.9, off * 0.2));
  return rings(list, seg);
}
/** A band round the head between two heights (rad from the crown) over the angles `from` … `to` */
function headBand(h, off, phi0, phi1, from, to, seg) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = from + ((to - from) * i) / seg;
    for (const [phi, o] of [[phi0, off * 0.6], [phi0, off], [phi1, off], [phi1, off * 0.6]]) {
      const s = Math.sin(phi);
      pos.push(h.x + Math.cos(a) * s * (h.rx + o), h.y + Math.cos(phi) * (h.ry + o), h.z + Math.sin(a) * s * (h.rz + o));
    }
    if (i) for (let k = 0; k < 3; k++) { const p = (i - 1) * 4 + k, q = i * 4 + k; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A curved pane before the face: `u` -1 … 1 across (over ± `half` rad), `v` 0 at its top … 1 at its foot; `edge(u)`: [top, foot]
 *  (rad from the crown), `off(u, v)` m off the head. Its uv are (u, v), the first from 0 to 1 */
export function facePane(h, half, edge, off, nu, nv) {
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = (i / nu) * 2 - 1, v = j / nv, [top, foot] = edge(u), phi = top + (foot - top) * v, a = Math.PI / 2 + half * u, s = Math.sin(phi), o = off(u, v);
    pos.push(h.x + Math.cos(a) * s * (h.rx + o), h.y + Math.cos(phi) * (h.ry + o), h.z + Math.sin(a) * s * (h.rz + o));
    uvs.push((u + 1) / 2, v);
    if (i && j) { const p = (i - 1) * (nv + 1) + j - 1, q = p + nv + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Ski goggles on the eyes: one bulging pane, rounded at its ends and cut out over the nose, in a padded frame; the pane
 *  mirrors the sky along its top and the snow at its foot, a streak of light across it */
function goggleParts(h, frame, lens) {
  const mid = h.eyes - 0.01, tall = 0.29, half = 0.98, nu = h.low ? 6 : 20, nv = h.low ? 1 : 5;
  const edge = (k) => (u) => { const r = tall * Math.max(0.42, (1 - Math.abs(u) ** 5) ** 0.45) * k, nose = 0.15 * Math.exp(-((u / 0.17) ** 2)); return [mid - r, mid + r - nose * k]; };
  const pane = part(facePane(h, half, edge(1), (u, v) => 0.04 + 0.013 * (1 - u * u) * (0.35 + 2.6 * v * (1 - v)), nu, nv), lens, B.HEAD);
  const c = pane.geometry.attributes.color, t = c.array, sky = [0.5, 0.72, 1];
  if (!h.low) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const o = (i * (nv + 1) + j) * 3, u = (i / nu) * 2 - 1, v = j / nv, up = 0.5 * Math.exp(-((v / 0.3) ** 2)), streak = 0.6 * Math.exp(-(((u + 0.42 - 0.35 * (v - 0.5)) / 0.1) ** 2));
    for (let k = 0; k < 3; k++) { const x = t[o + k] * (0.5 + 0.7 * v); t[o + k] = Math.min(1, x + (sky[k] - x) * up + (1 - x) * streak); }
  }
  // the frame: round the pane's edge, from the face out over it
  const ring = [], pos = [], idx = [], rows = [[1.17, 0.016], [1.15, 0.046], [0.97, 0.047]], n = h.low ? 6 : 20;
  for (let i = 0; i <= n; i++) ring.push([(i / n) * 2 - 1, 0]);
  for (let i = n; i >= 0; i--) ring.push([(i / n) * 2 - 1, 1]);
  ring.push(ring[0]);
  ring.forEach(([u, low], i) => {
    rows.forEach(([k, o]) => {
      const phi = edge(k)(u)[low], a = Math.PI / 2 + half * u * (1 + (k - 1) * 0.5), s = Math.sin(phi), out = o + (o > 0.03 ? 0.004 * (1 - u * u) : 0);
      pos.push(h.x + Math.cos(a) * s * (h.rx + out), h.y + Math.cos(phi) * (h.ry + out), h.z + Math.sin(a) * s * (h.rz + out));
    });
    if (i) for (let k = 0; k < 2; k++) { const p = (i - 1) * 3 + k, q = p + 3; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return [part(g, frame, B.HEAD), pane];
}
const helmetRim = (a) => 1.62 - 0.32 * Math.max(0, Math.sin(a)) ** 1.5 + 0.5 * Math.max(0, -Math.sin(a) + 0.35) ** 0.8;
const beanieRim = (a) => 1.55 - 0.2 * Math.max(0, Math.sin(a)) + 0.18 * Math.max(0, -Math.sin(a));
const helmet = (h, hex, { goggles = null, lens = 0xd8742a, stripe = null, worn = false } = {}) => {
  const p = [part(shell(h, 0.026, helmetRim), hex, B.HEAD)];
  if (stripe !== null) p.push(part(headBand({ ...h, x: 0 }, 0.0285, 0.05, 1.2, Math.PI / 2 - 0.16, Math.PI / 2 + 0.16, 2), stripe, B.HEAD), part(headBand(h, 0.0285, 0.05, 1.55, -Math.PI / 2 - 0.16, -Math.PI / 2 + 0.16, 2), stripe, B.HEAD));
  // (the goggles pushed up on the shell, their strap round it; or worn, over the eyes)
  if (goggles !== null && worn) {
    p.push(part(headBand(h, 0.031, 1.2, 1.38, Math.PI * 0.86, Math.PI * 2.14, h.low ? 8 : 20), goggles, B.HEAD));
    p.push(...goggleParts(h, goggles, lens));
  } else if (goggles !== null) {
    p.push(part(headBand(h, 0.031, 0.95, 1.1, 0, Math.PI * 2, 26), goggles, B.HEAD));
    p.push(part(headBand(h, 0.05, 0.78, 1.24, Math.PI / 2 - 0.95, Math.PI / 2 + 0.95, 12), goggles, B.HEAD), part(headBand(h, 0.055, 0.84, 1.18, Math.PI / 2 - 0.85, Math.PI / 2 + 0.85, 12), lens, B.HEAD));
  }
  return tagged('helmet', p, { goggles: goggles === null ? undefined : lens, worn });
};
const beanie = (h, hex, cuff = hex, pompom = null) => {
  const p = [part(shell({ ...h, ry: h.ry + 0.012 }, 0.014, beanieRim), hex, B.HEAD)];
  const seg = 24, at = (dphi, o) => (a) => { const phi = beanieRim(a) + dphi, s = Math.sin(phi); return [Math.cos(a) * s * (h.rx + o), h.y + Math.cos(phi) * (h.ry + 0.012 + o), h.z + Math.sin(a) * s * (h.rz + o)]; };
  p.push(part(rings([at(-0.42, 0.013), at(-0.38, 0.022), at(-0.02, 0.023), at(0.03, 0.01)], seg), cuff, B.HEAD));
  if (pompom !== null) p.push(part(new THREE.IcosahedronGeometry(0.035, 1).translate(0, h.y + h.ry + 0.05, h.z - 0.01), pompom, B.HEAD));
  return tagged('beanie', p);
};
/** A jacket's standing collar, a scarf: a ring round the neck (the women of js/person-models.js hold theirs further back
 *  and it is thinner). `wide`: how far it stands off */
const neckRing = (h, hex, { y0 = 1.445, y1 = 1.545, wide = 0, bone = B.CHEST, drop = 0.035 } = {}) => {
  const z = h.female ? -0.058 : -0.014, r1 = (h.female ? 0.074 : 0.086) + wide, r0 = r1 + 0.026;
  const at = (y, r, d = drop) => (a) => [Math.cos(a) * r, y - d * Math.max(0, Math.sin(a)) + 0.012 * Math.max(0, -Math.sin(a)), z + Math.sin(a) * r * 1.02];
  return tagged(wide > 0 ? 'scarf' : 'collar', [part(rings([at(y0, r0 + 0.02), at((y0 + y1) / 2, (r0 + r1) / 2 + 0.012), at(y1, r1 + 0.006), at(y1 + 0.004, r1 - 0.004), at(y1 - 0.03, r1 - 0.01)], h.low ? 9 : 20), hex, bone)])[0];
};
/** A hood thrown back: its bag behind the neck, the lining turned out over the shoulders to the front */
const hoodDown = (hex, lining, low = false) => {
  const seg = low ? 12 : 26, ring = (r, y, drop, back) => (a) => { const n = Math.sin(a), b = Math.max(0, -n), f = Math.max(0, n); return [Math.cos(a) * r * (1 - 0.2 * f), y - drop * 0.3 * f + 0.012 * b, -0.02 + n * r * (n > 0 ? 0.5 : 0.92) - back * b]; }; // (in front it is under the jacket's own collar)
  return [part(rings([ring(0.106, 1.442, 0.05, 0.03), ring(0.138, 1.462, 0.055, 0.05), ring(0.134, 1.496, 0.05, 0.055)], seg), hex, B.CHEST), part(rings([ring(0.134, 1.496, 0.05, 0.055), ring(0.122, 1.522, 0.046, 0.042), ring(0.096, 1.52, 0.045, 0.02), ring(0.09, 1.47, 0.05, 0.01)], seg), lining, B.CHEST)];
};
/** Sunglasses pushed up on a cap: the frame, two mirrored lenses */
const shadesUp = (h) => {
  const H = { ...h, ry: h.ry + 0.012 }, m = Math.PI / 2;
  return [part(headBand(H, 0.03, 0.76, 0.98, m - 0.78, m + 0.78, 10), 0x131418, B.HEAD), ...SIDES.map((s) => part(headBand(H, 0.036, 0.79, 0.95, m - s * 0.4 - 0.29, m - s * 0.4 + 0.29, 6), 0xe2351c, B.HEAD)),
    ...SIDES.map((s) => part(headBand(H, 0.027, 0.84, 0.89, m - s * 1.25 - 0.5, m - s * 1.25 + 0.5, 6), 0x131418, B.HEAD))];
};
/** The radio's hand microphone clipped to the left of the chest, its coiled cord down to the pocket and up again */
const handMic = (low = false) => {
  const pts = [], n = low ? 14 : 112, way = (t) => [0.07 - 0.045 * Math.sin(t * Math.PI) + 0.012 * t, 1.325 - 0.13 * Math.sin(t * Math.PI * 0.86), 0.142 + 0.008 * Math.sin(t * Math.PI)];
  for (let i = 0; i <= n; i++) { const t = i / n, p = way(t), a = t * Math.PI * 2 * 14, r = low ? 0 : 0.0055; pts.push(new THREE.Vector3(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r * 0.5, p[2] + Math.sin(a) * r)); }
  return [part(boxOf(0.044, 0.06, 0.026, 0.07, 1.355, 0.128, -0.16), 0x17181b, B.CHEST), part(boxOf(0.03, 0.026, 0.004, 0.07, 1.348, 0.142, -0.16), 0x33363c, B.CHEST), part(boxOf(0.014, 0.024, 0.012, 0.07, 1.395, 0.118, -0.16), 0x17181b, B.CHEST),
    part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), low ? 14 : 200, 0.0027, low ? 3 : 5), 0x131418, B.CHEST)];
};
/** Ski boots over the shoes: the shell on the foot, the cuff on the shin, two buckles */
const skiBoots = (hex, buckle = 0xb8bec4, kind = ALWAYS, seg = 14) => tagged('skiBoots', SIDES.flatMap((s, i) => {
  const [, shin, foot] = LEG[i], x = 0.09 * s;
  const sole = (y, w, zb, zf) => (a) => { const c = Math.cos(a), n = Math.sin(a), e = (v) => Math.sign(v) * Math.abs(v) ** 0.6; return [x + 0.012 * s + e(c) * w, y, n >= 0 ? e(n) * zf + 0.03 : e(n) * zb + 0.03]; };
  return [
    part(rings([sole(-0.012, 0.058, 0.13, 0.17), sole(0.05, 0.062, 0.135, 0.175), sole(0.1, 0.06, 0.13, 0.14), sole(0.15, 0.056, 0.115, 0.06), sole(0.17, 0.05, 0.1, 0.045)], seg), hex, foot, kind),
    part(rings([sole(0.12, 0.062, 0.12, 0.055), sole(0.22, 0.066, 0.12, 0.05), sole(0.33, 0.074, 0.125, 0.056), sole(0.335, 0.06, 0.11, 0.045)], seg), hex, shin, kind),
    part(boxOf(0.1, 0.016, 0.012, x + 0.01 * s, 0.16, 0.094), buckle, foot, kind), part(boxOf(0.1, 0.016, 0.012, x + 0.01 * s, 0.27, 0.092), buckle, shin, kind)
  ];
}));
/** A surface along z through a row of points at each of the stations `from` … `to` of `at(i)` */
function along(at, from, to, row) {
  const pos = [], idx = [], m = row(at(from)).length;
  for (let i = from; i <= to; i++) { for (const p of row(at(i))) pos.push(...p); if (i > from) for (let k = 0; k < m - 1; k++) { const a = (i - from - 1) * m + k; idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals();
  return flat;
}
const plainOf = (g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); if (f !== g) g.dispose(); return f; };
// (their top with its bevel; the walls and the base)
const sheetRow = ({ z, half, up, thick }) => [[half * 0.98, up + thick * 0.6, z], [half * 0.8, up + thick, z], [-half * 0.8, up + thick, z], [-half * 0.98, up + thick * 0.6, z]];
const wallRow = ({ z, half, up, thick }) => [[half * 0.98, up + thick * 0.6, z], [half, up, z], [-half, up, z], [-half * 0.98, up + thick * 0.6, z]].reverse();
/**
 * A carving ski along z, its base at y = 0, the boot's middle at z = 0: a wide shovel turned up, a slim waist, thickest under
 * the boot, its top bevelled. { top: the sheet up to the shovel, shovel, side: walls and base, stripe: a line on the top, binding }
 */
export function carvingSki({ low = false, fine = false } = {}) {
  const Z0 = -0.76, Z1 = 0.92, N = low ? 9 : 26, near = (z, a, b) => clamp01((z - a) / (b - a));
  const at = (i) => {
    const u = i / N, z = Z0 + (Z1 - Z0) * u, front = near(z, 0, 0.72), back = near(-z, 0, 0.7);
    const round = Math.sqrt(Math.max(0, 1 - near(z, 0.79, Z1) ** 2.4)) * Math.sqrt(1 - 0.45 * near(-z, 0.73, 0.76) ** 2);
    const half = (0.035 + 0.027 * front ** 1.7 + 0.018 * back ** 1.7) * round, up = 0.1 * near(z, 0.62, Z1) ** 2 + 0.014 * near(-z, 0.66, 0.76) ** 2;
    return { z, half: Math.max(0.003, half), up, thick: 0.009 + 0.012 * (1 - near(Math.abs(z), 0.12, 0.72)) };
  };
  const cut = Math.round(N * 0.74);
  // (round the boot of js/character/footwear.js: its sole STANDS.ski - 0.076 m over the base, the blocks for the binding at 0.148 … 0.213 ahead of the ankle and 0.095 behind it)
  const boxes = low ? [boxOf(0.06, 0.036, 0.36, 0, 0.035, 0.05), boxOf(0.056, 0.05, 0.05, 0, 0.06, 0.243), boxOf(0.056, 0.055, 0.06, 0, 0.064, -0.13)] : !fine ? [
    boxOf(0.064, 0.036, 0.15, 0, 0.034, 0.21), boxOf(0.054, 0.05, 0.06, 0, 0.06, 0.25), boxOf(0.064, 0.036, 0.19, 0, 0.034, -0.115), boxOf(0.054, 0.056, 0.072, 0, 0.066, -0.13), boxOf(0.034, 0.011, 0.09, 0, 0.102, -0.165, 0.42)
  ] : [
    boxOf(0.064, 0.03, 0.15, 0, 0.03, 0.21), boxOf(0.052, 0.009, 0.05, 0, 0.0492, 0.18), // the toe's plate and the pad on it
    boxOf(0.054, 0.042, 0.056, 0, 0.064, 0.249), boxOf(0.042, 0.026, 0.03, 0, 0.056, 0.287, 0.25), boxOf(0.05, 0.007, 0.022, 0, 0.0825, 0.215), // the toe piece, its nose and its lip over the boot's edge
    ...SIDES.map((x) => boxOf(0.013, 0.026, 0.05, x * 0.0445, 0.068, 0.203, 0, x * 0.22)), // its jaws
    boxOf(0.064, 0.028, 0.19, 0, 0.029, -0.115), boxOf(0.05, 0.0105, 0.05, 0, 0.0485, -0.058), // the heel's track and its pad
    boxOf(0.054, 0.052, 0.062, 0, 0.068, -0.132), boxOf(0.046, 0.013, 0.03, 0, 0.0845, -0.1), boxOf(0.034, 0.011, 0.09, 0, 0.102, -0.165, 0.42) // the heel piece, its jaw and its lever
  ];
  return { top: along(at, 0, cut, sheetRow), shovel: along(at, cut, N, sheetRow), side: along(at, 0, N, wallRow), binding: mergeGeometries(boxes.map(plainOf)), stripe: low ? null : plainOf(boxOf(0.018, 0.002, 0.3, 0, 0.0185, 0.45, 0.012)) };
}
const skis = (hex, tip = hex, low = false) => SIDES.flatMap((s, i) => {
  const foot = LEG[i][2], g = carvingSki({ low }), to = (geometry, colour) => part(geometry.translate(0.09 * s, 0.08 - STANDS.ski, 0), colour, foot, SKIS); // (under the ankle)
  return [to(g.top, hex), to(g.shovel, tip), to(g.side, STRAP), to(g.binding, METAL), ...(g.stripe ? [to(g.stripe, METAL)] : [])];
});
/** Poles in the hands: with the forearms held forward they point down and back */
const poles = (hex) => SIDES.flatMap((s, i) => {
  const arm = ARM[i][1], x = 0.265 * s, y = 0.81;
  return [part(rod([x, y, 0.09], [x + 0.03 * s, y + 0.34, -1.02], 0.0085, 5), hex, arm, POLES), part(rod([x, y, 0.1], [x, y + 0.03, -0.02], 0.016, 6), 0x16181c, arm, POLES), part(new THREE.CylinderGeometry(0.045, 0.03, 0.012, 8).rotateX(-1.25).translate(x + 0.028 * s, y + 0.32, -0.95), 0x16181c, arm, POLES)];
});
/**
 * A snowboard along z, its base at y = 0, its middle at z = 0: waisted, round at both ends and turned up there. { top, side: walls
 * and base, graphic: the drawing on its top, binding: the base plates under the feet (STANCE either side),
 * straps: their highbacks and straps, round the boots; fine: seen from close by }
 */
export function carvingBoard({ low = false, fine = false } = {}) {
  const N = low ? 10 : 32, E = 0.78, near = (z, a, b) => clamp01((z - a) / (b - a));
  const at = (i, wide = 1, over = 0) => {
    const z = -E + (2 * E * i) / N, d = Math.abs(z), round = Math.sqrt(Math.max(0, 1 - near(d, 0.6, E) ** 2.3));
    return { z, half: Math.max(0.004, (0.124 + 0.024 * near(d, 0, 0.58) ** 2) * round * wide), up: 0.085 * near(d, 0.55, E) ** 1.9 + over, thick: 0.012 };
  };
  const flat = ({ z, half, up, thick }) => [[half, up + thick, z], [-half, up + thick, z]], g = [], n = (k) => Math.round(N * k);
  // (two bars across each end, a line from foot to foot)
  if (!low) for (const [a, b, w] of [[0.05, 0.1, 0.72], [0.13, 0.16, 0.72], [0.84, 0.87, 0.72], [0.9, 0.95, 0.72], [0.41, 0.59, 0.22]]) g.push(along((i) => at(i, w, 0.0012), n(a), Math.max(n(a) + 1, n(b)), flat));
  // (each foot's binding stands as js/winter-sports.js boarderPose() has the feet: the toes towards -x, the rear one turned a little)
  const under = (g, z) => plainOf(g.rotateY(z > 0 ? 0 : -0.1).translate(0, 0, BOARD_TOES).rotateY(-Math.PI / 2).translate(0, 0, z)), feet = [STANCE, -STANCE];
  const plates = feet.map((z) => under(mergeGeometries(fine ? [boxOf(0.108, 0.018, 0.235, 0, 0.021, 0.06), boxOf(0.098, 0.006, 0.225, 0, 0.0325, 0.06)] : [boxOf(0.104, 0.024, 0.235, 0, 0.024, 0.06)]), z));
  const straps = feet.flatMap((z) => softBinding(z > 0 ? 1 : -1, low ? 0 : fine ? 2 : 1).map(({ pos, idx }) => { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals(); return under(h.translate(0, STANDS.board, 0), z); }));
  return { top: along(at, 0, N, sheetRow), side: along(at, 0, N, wallRow), graphic: g.length ? mergeGeometries(g) : null, binding: mergeGeometries(plates), straps: mergeGeometries(straps) };
}
/** A snowboard under both feet, tied to the left one (their pose: STANCE m either side of its middle, square to it), the
 *  soft boots on it */
export const STANCE = 0.26;
export const BOARD_TOES = -0.055; // m: the ankles behind the board's middle line, so that the toes and the heels reach as far over its edges
const snowboard = (hex, boots, seg) => {
  const x0 = 0.09 - STANCE, foot = B.FOOT_L, g = carvingBoard({ low: seg < 8 }), to = (geometry, colour) => part(geometry.rotateY(Math.PI / 2).translate(x0, 0.08 - STANDS.board, -BOARD_TOES), colour, foot, BOARD);
  const p = [to(g.top, hex), to(g.side, 0x202328), to(g.binding, METAL), to(g.straps, 0x23262c), ...(g.graphic ? [to(g.graphic, METAL)] : [])];
  SIDES.forEach((s, i) => {
    const [, shin, own] = LEG[i], x = 0.09 * s;
    const sole = (y, w, zb, zf) => (a) => { const c = Math.cos(a), n = Math.sin(a), e = (v) => Math.sign(v) * Math.abs(v) ** 0.6; return [x + 0.01 * s + e(c) * w, y, (n >= 0 ? e(n) * zf : e(n) * zb) + 0.03]; };
    p.push(part(rings([sole(-0.026, 0.066, 0.12, 0.16), sole(0.05, 0.066, 0.12, 0.16), sole(0.1, 0.06, 0.115, 0.11), sole(0.16, 0.055, 0.105, 0.05)], seg), boots, own, BOARD));
    p.push(part(rings([sole(0.12, 0.06, 0.11, 0.055), sole(0.3, 0.068, 0.11, 0.055), sole(0.305, 0.055, 0.1, 0.045)], seg), boots, shin, BOARD));
  });
  return p;
};
/** A belt round the hips at height y with its buckle; js/character/in-game.js lays it round the body that wears it (`angles`: each vertex's way round, `off`: m over the cloth) */
const belt = (hex, { y = 0.99, tall = 0.045, buckle = METAL } = {}) => {
  const seg = 32, rows = [[-0.5, 0], [-0.5, 0.006], [0.5, 0.006], [0.5, 0]], at = ([k, off]) => (t) => { const c = Math.cos(t), n = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** 0.8 * (0.17 + off), y + k * tall, Math.sign(n) * Math.abs(n) ** 0.8 * (0.13 + off)]; };
  const out = [part(rings(rows.map(at), seg), hex, B.PELVIS)];
  if (buckle !== null) out.push(part(boxOf(tall * 1.15, tall * 1.1, 0.006, 0, y, 0.139), buckle, B.PELVIS));
  return tagged('belt', out);
};
/** A rucksack on the back with its straps */
const pack = (hex, cross = null) => {
  const p = [part(new THREE.CapsuleGeometry(0.15, 0.2, 4, 10).scale(0.95, 1, 0.55).translate(0, 1.23, -0.215), hex, B.CHEST, PACK), part(boxOf(0.2, 0.13, 0.05, 0, 1.13, -0.3), hex, B.CHEST, PACK)];
  if (cross !== null) p.push(part(boxOf(0.12, 0.036, 0.012, 0, 1.28, -0.297), cross, B.CHEST, PACK), part(boxOf(0.036, 0.12, 0.012, 0, 1.28, -0.297), cross, B.CHEST, PACK));
  return p;
};

// --- The tours on foot (js/missions-tour.js) -----------------------------------------------------------------------------
/** A touring rucksack: the bag with its lid, a pocket, the side straps, the shoulder straps over the chest and the hip
 *  belt; `reflect`: a strip that shows in a lamp's light, `poles`: two folded poles on its side (kind 3: put away there) */
const tourPack = (hex, trim, { reflect = 0xdfe5ea, tall = 1 } = {}) => {
  const p = [
    part(new THREE.CapsuleGeometry(0.135, 0.22 * tall, 5, 12).scale(1, 1, 0.62).translate(0, 1.24, -0.215), hex, B.CHEST, PACK),
    part(new THREE.CapsuleGeometry(0.075, 0.13, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.62, 1).translate(0, 1.44 + 0.03 * tall, -0.2), trim, B.CHEST, PACK), // the lid
    part(new THREE.CapsuleGeometry(0.085, 0.09, 4, 10).scale(1, 1, 0.5).translate(0, 1.18, -0.3), trim, B.CHEST, PACK), // the pocket
    part(boxOf(0.13, 0.018, 0.006, 0, 1.255, -0.334), reflect, B.CHEST, PACK), part(boxOf(0.02, 0.05, 0.008, 0, 1.36, -0.298), reflect, B.CHEST, PACK),
    part(boxOf(0.27, 0.05, 0.02, 0, 1.04, 0.135), STRAP, B.PELVIS, PACK), part(boxOf(0.05, 0.036, 0.012, 0, 1.04, 0.15), METAL, B.PELVIS, PACK)
  ];
  for (const s of SIDES) {
    p.push(part(rod([0.09 * s, 1.45, -0.14], [0.105 * s, 1.535, -0.035], 0.02, 6), STRAP, B.CHEST, PACK), part(rod([0.105 * s, 1.535, -0.035], [0.107 * s, 1.515, 0.04], 0.02, 6), STRAP, B.CHEST, PACK), part(rod([0.107 * s, 1.515, 0.04], [0.11 * s, 1.4, 0.105], 0.02, 6), STRAP, B.CHEST, PACK));
    p.push(part(rod([0.11 * s, 1.4, 0.105], [0.125 * s, 1.2, 0.135], 0.018, 6), STRAP, B.CHEST, PACK), part(rod([0.125 * s, 1.2, 0.135], [0.165 * s, 1.1, -0.06], 0.013, 5), STRAP, B.CHEST, PACK));
    p.push(part(rod([0.13 * s, 1.06, -0.2], [0.13 * s, 1.4, -0.2], 0.012, 5), trim, B.CHEST, PACK), part(rod([0.15 * s, 1.04, 0.1], [0.16 * s, 1.04, -0.1], 0.02, 5), STRAP, B.PELVIS, PACK));
  }
  return p;
};
/** A headlamp over a cap: the strap round the head, the lamp on the brow (its light: js/missions-hike.js) */
const headlampOn = (h, hex = 0x2a3036) => {
  const phi = h.eyes - 0.5, out = 0.03, s = Math.sin(phi), y = h.y + Math.cos(phi) * (h.ry + out), z = h.z + s * (h.rz + out);
  return [part(headBand(h, out, phi - 0.09, phi + 0.09, 0, Math.PI * 2, 22), 0xe2582a, B.HEAD), part(boxOf(0.06, 0.042, 0.03, 0, y, z + 0.008, -0.12), hex, B.HEAD), part(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 10).rotateX(Math.PI / 2 - 0.12).translate(0, y, z + 0.026), 0xfffbea, B.HEAD)];
};
/** A touring helmet, its goggles pushed up on the way up (kind 2) and on the eyes on the way down (kind 4) */
const tourHelmet = (h, hex, lens) => [
  ...helmet(h, hex), ...helmet(h, hex, { goggles: 0x1b1d22, lens }).slice(1).map((p) => ({ ...p, kind: SKIS })), ...helmet(h, hex, { goggles: 0x15171b, lens, worn: true }).slice(1).map((p) => ({ ...p, kind: SPLINT }))
];
/** A touring helmet with the goggles on the eyes for the way down (kind 3) */
const tourGoggles = (h, hex, lens) => [...helmet(h, hex), ...helmet(h, hex, { goggles: 0x15171b, lens, worn: true }).slice(1).map((p) => ({ ...p, kind: POLES }))];
/**
 * A ski helmet with its goggles on the eyes for a figure that wears clothes of its own (the player's, js/ski-theft.js): one
 * geometry in the bind pose of `source`, coloured by its vertices, which follows the head's bone (BONES.HEAD of the rig's pose);
 * and `body`, the figure with its hair pressed under it (its other attributes are the source's own)
 */
export function skiHelmetGeometry(source, lofted, hex = 0xf2f3f1, lens = 0xf07a1a) {
  const head = headOf(source, lofted), at = source.attributes.position.clone(), k = source.attributes.skin;
  for (let i = 0; i < at.count; i++) if ((k.getZ(i) > 0.5 ? k.getY(i) : k.getX(i)) === B.HEAD && at.getY(i) > head.y - 0.03) pressed(at.array, i, head, 0.99);
  const body = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(source.attributes)) body.setAttribute(name, name === 'position' ? at : a);
  body.setIndex(source.index); body.boundingSphere = source.boundingSphere; body.userData = { ...source.userData };
  const parts = helmet(head, hex, { goggles: 0x15171b, lens, worn: true }).map((p) => p.geometry.index ? p.geometry.toNonIndexed() : p.geometry), g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return { helmet: g, body };
}
/** The poles pushed together and strapped to the rucksack's side (kind 3) */
const foldedPoles = () => [0, 1].flatMap((i) => [part(rod([0.165 + 0.02 * i, 0.98, -0.2 - 0.03 * i], [0.15 + 0.02 * i, 1.62, -0.21 - 0.03 * i], 0.009, 5), METAL, B.CHEST, POLES), part(rod([0.15 + 0.02 * i, 1.6, -0.21 - 0.03 * i], [0.147 + 0.02 * i, 1.72, -0.21 - 0.03 * i], 0.016, 6), 0x17181b, B.CHEST, POLES)]);
/** Soft snowboard boots over the shoes */
const softBoots = (hex, seg = 12) => tagged('softBoots', SIDES.flatMap((s, i) => {
  const [, shin, own] = LEG[i], x = 0.09 * s;
  const sole = (y, w, zb, zf) => (a) => { const c = Math.cos(a), n = Math.sin(a), e = (v) => Math.sign(v) * Math.abs(v) ** 0.6; return [x + 0.01 * s + e(c) * w, y, (n >= 0 ? e(n) * zf : e(n) * zb) + 0.03]; };
  return [
    part(rings([sole(-0.012, 0.06, 0.12, 0.16), sole(0.05, 0.062, 0.12, 0.16), sole(0.1, 0.058, 0.115, 0.11), sole(0.16, 0.055, 0.105, 0.05)], seg), hex, own),
    part(rings([sole(0.12, 0.06, 0.11, 0.055), sole(0.3, 0.068, 0.11, 0.055), sole(0.305, 0.055, 0.1, 0.045)], seg), hex, shin), part(boxOf(0.03, 0.12, 0.012, x + 0.01 * s, 0.2, 0.09, -0.1), STRAP, shin)
  ];
}));
/** The two halves of a splitboard as skis (kind 2), tied to the toes: the heel comes up off them (js/missions-tour.js) */
const splitSkis = (hex, tip) => SIDES.flatMap((s, i) => {
  const toe = LEG[i][3], x = 0.1 * s, y = -0.034;
  return [
    part(boxOf(0.125, 0.014, 1.26, x, y, 0.09), hex, toe, SKIS), part(boxOf(0.123, 0.014, 0.17, x, y + 0.016, 0.795, -0.2), tip, toe, SKIS), part(boxOf(0.1, 0.014, 0.1, x, y + 0.052, 0.92, -0.36), tip, toe, SKIS), part(boxOf(0.115, 0.014, 0.14, x, y + 0.012, -0.6, 0.18), tip, toe, SKIS),
    part(boxOf(0.1, 0.004, 1.4, x, y - 0.009, 0.1), 0x7a2fb5, toe, SKIS), // the skin under it
    part(boxOf(0.09, 0.02, 0.05, x, y + 0.016, 0.15), METAL, toe, SKIS)
  ].concat([part(boxOf(0.1, 0.02, 0.27, x, -0.02, 0.02), STRAP, LEG[i][2], SKIS), part(boxOf(0.1, 0.17, 0.022, x, 0.07, -0.115, -0.15), STRAP, LEG[i][2], SKIS), part(boxOf(0.13, 0.03, 0.045, x, 0.075, 0.1, 0.5), STRAP, LEG[i][2], SKIS)]); // the binding: with the foot
});

// --- What is printed on a jacket: one small canvas, its left half the back (0.3 m square), its right half the chest ----
const canvas2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/** Where a print's right half goes on the chest: its middle and foot, how wide and high (m); an outfit's `chest` */
const CHEST_WIDE = [0, 0.94, 0.32, 0.5];
/** The piste rescue's clothes: the red jacket with SOS on its back and a white cross on either arm, black trousers; its gear: the hood's
 *  black lining at the neck, the radio's microphone on its coiled cord, white touring boots buckled in orange */
const PATROL = { top: 0xd22c14, top2: 0xc42811, hem: 0.88, puff: 0.018, legs: 0x17191d, hands: 0x17181b, shoes: 0xeeeeea, print: 'patrol', chest: CHEST_WIDE, crosses: true, glow: 0.05 };
const patrolGear = (h) => [...hoodDown(0xd22c14, 0x1b1d21, h.low), ...handMic(h.low), ...skiBoots(0xeeeeea, 0xe0641c), ...skis(0xd21f1b, 0xf2f3f1), ...poles(0xb9c0c8)];
const PRINTS = {
  medic(x) {
    x.fillStyle = '#1b3f9c'; x.beginPath(); x.roundRect(4, 78, 120, 34, 4); x.fill();
    x.fillStyle = '#ffffff'; x.font = '800 23px system-ui, "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('RETTUNG', 64, 96, 112);
    const star = (cx, cy, r) => { for (const [w, col] of [[0.44, '#ffffff'], [0.33, '#1b3f9c']]) { x.fillStyle = col; for (let i = 0; i < 3; i++) { x.save(); x.translate(cx, cy); x.rotate((i * Math.PI) / 3); x.fillRect(-r * w, -r, 2 * r * w, 2 * r); x.restore(); } } x.fillStyle = '#ffffff'; x.fillRect(cx - r * 0.07, cy - r * 0.7, r * 0.14, r * 1.4); };
    star(64, 42, 30); star(192, 64, 52);
  },
  // the piste rescue of Davos Klosters Mountains, after photographs: SOS on the back; in front (CHEST_WIDE) the zips, the
  // rescue service's shield on the right, the mountain railways' star on the left
  patrol(x) {
    const sans = 'system-ui, "Helvetica Neue", Arial, sans-serif', to = (m, y) => [128 + (0.5 + m / CHEST_WIDE[2]) * 128, (1 - (y - CHEST_WIDE[1]) / CHEST_WIDE[3]) * 128]; // (metres on the chest, + to the left, height)
    const kx = 128 / CHEST_WIDE[2], ky = 128 / CHEST_WIDE[3];
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#f7f8f8'; x.font = `800 37px ${sans}`; x.fillText('SOS', 64, 42, 92);
    const zip = (m, y0, y1, w) => { const [X, Y] = to(m, y1); x.fillStyle = '#131418'; x.fillRect(X - (w * kx) / 2, Y, w * kx, (y1 - y0) * ky); };
    zip(0, 0.88, 1.44, 0.007); zip(-0.036, 1.1, 1.34, 0.005); zip(0.036, 1.14, 1.3, 0.005);
    const at = (m, y, draw) => { x.save(); x.translate(...to(m, y)); x.scale(kx / 1000, ky / 1000); draw(); x.restore(); }; // (in millimetres)
    at(-0.082, 1.265, () => {
      const shield = (k) => { x.beginPath(); x.moveTo(-31 * k, -34 * k); x.quadraticCurveTo(0, -42 * k, 31 * k, -34 * k); x.lineTo(30 * k, 8 * k); x.quadraticCurveTo(24 * k, 28 * k, 0, 40 * k); x.quadraticCurveTo(-24 * k, 28 * k, -30 * k, 8 * k); x.closePath(); };
      x.fillStyle = '#f2f5f7'; shield(1.08); x.fill(); x.fillStyle = '#2b8fcb'; shield(1); x.fill(); x.save(); shield(1); x.clip();
      x.fillStyle = '#16324f'; x.beginPath(); x.moveTo(-34, 22); x.lineTo(-14, -8); x.lineTo(-3, 6); x.lineTo(11, -13); x.lineTo(34, 20); x.lineTo(34, 44); x.lineTo(-34, 44); x.fill();
      x.fillStyle = '#f2f5f7'; for (const [a, b] of [[-14, -8], [11, -13]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(a - 9, b + 14); x.lineTo(a, b + 9); x.lineTo(a + 9, b + 13); x.fill(); } x.beginPath(); x.moveTo(-4, 42); x.lineTo(1, 14); x.lineTo(9, 42); x.fill(); x.restore();
      x.font = `800 10px ${sans}`; x.fillText('RETTUNGSDIENST', 0, -23, 54);
    });
    at(0.087, 1.22, () => {
      x.fillStyle = '#f7f8f8'; for (let i = 0; i < 5; i++) { x.save(); x.rotate((i * Math.PI * 2) / 5); x.beginPath(); x.moveTo(0, -3); x.lineTo(-4.5, -9); x.lineTo(0, -19); x.lineTo(4.5, -9); x.fill(); x.restore(); }
      x.font = `800 11px ${sans}`; ['DAVOS', 'KLOSTERS', 'MOUNTAINS'].forEach((l, i) => x.fillText(l, 0, 25 + i * 11, 48));
    });
  },
  // the Davoser Craft Beer's shirt: the lettering on the back, small on the chest (js/missions-local.js)
  craft(x) {
    x.fillStyle = '#f2cf2b'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const [cx, cy, k] of [[64, 52, 1], [212, 40, 0.42]]) {
      x.font = `800 ${30 * k}px system-ui, "Helvetica Neue", Arial, sans-serif`; x.fillText('DAVOSER', cx, cy, 118 * k);
      x.font = `700 ${17 * k}px system-ui, "Helvetica Neue", Arial, sans-serif`; x.fillText('CRAFT BEER', cx, cy + 25 * k, 104 * k);
    }
  },
  // (the Kantonspolizei, js/police-kit.js: white on the blue, dark on the high-visibility jacket)
  polizei(x) { PRINTS.police(x, '#f2f4f6'); }, polizeiVis(x) { PRINTS.police(x, '#141a2a'); },
  police(x, ink) {
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '800 31px system-ui, "Helvetica Neue", Arial, sans-serif'; x.fillText('POLIZEI', 64, 50, 120);
    x.font = '700 24px system-ui, "Helvetica Neue", Arial, sans-serif'; x.fillText('POLIZEI', 192, 60, 104);
  },
  badge(x) { x.fillStyle = '#f4f6f7'; x.beginPath(); x.roundRect(146, 34, 92, 60, 6); x.fill(); x.fillStyle = '#c8102e'; x.fillRect(156, 44, 20, 20); x.fillStyle = '#5a636b'; x.fillRect(184, 48, 44, 7); x.fillRect(156, 74, 72, 7); }
};
const FINE = { patrol: 4 }; // (with small writing on it: so much larger)
function printTexture(name) {
  const k = FINE[name] || 1, c = canvas2d(256 * k, 128 * k), x = c.getContext('2d');
  x.scale(k, k); PRINTS[name](x);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// --- The clothes ---------------------------------------------------------------------------------------------------------
// top: the jacket's colour (top2: below `split`, sleeves and all; both null: the figure's own clothes), hem: how far down
// it reaches, neck: where it ends at the neck, puff: how far it stands off the body, sleeves: false for bare forearms (bare: their colour, for a figure in long sleeves or tattoos),
// (puff2: below `split`), legs, hands (gloves), shoes, band: the reflective stripes' colour (bands: their heights on the jacket, braces: over the
// shoulders, legBands), print, glow: how much of the cloth's colour shines by itself (the fluorescent ones), gear(head)
const NO_BANDS = [9, 9, 9, 9], METAL = 0xa9b0b8, LENS = 0xf08a2e;
export const OUTFITS = {
  own: {},
  // the beer round (js/missions-local.js): the brewer in the brewery's shirt, the landlords in black behind an apron
  brewer: { top: 0x17264f, hem: 0.86, puff: 0.01, sleeves: false, legs: 0x2b3038, shoes: 0x1a1c1f, print: 'craft' },
  landlord: { top: 0x1c1d20, hem: 0.88, puff: 0.01, sleeves: false, legs: 0x23262c, shoes: 0x17181b, gear: () => [
    part(boxOf(0.33, 0.44, 0.012, 0, 0.8, 0.15, -0.03), 0x6e2a22, B.PELVIS), part(boxOf(0.35, 0.04, 0.02, 0, 1.03, 0.135), STRAP, B.PELVIS)] },
  medic: {
    top: 0xeef01a, top2: 0xf2591a, split: 1.17, hem: 0.9, puff: 0.012, legs: 0xe8501a, hands: 0x2e6fd6, shoes: 0x17181b, print: 'medic', glow: 0.1,
    band: 0xe3e8ec, bands: [1.145, 1.195, 0.985, 1.03], braces: true, legBands: true,
    gear: (h) => [
      neckRing(h, 0xf2591a),
      part(boxOf(0.055, 0.1, 0.03, -0.1, 1.31, 0.15, -0.12), 0x17181b, B.CHEST), part(rod([-0.118, 1.36, 0.147], [-0.118, 1.45, 0.137], 0.006, 5), 0x17181b, B.CHEST), // the radio
      part(boxOf(0.09, 0.15, 0.05, -0.2, 0.86, 0.01), 0xc4161c, B.PELVIS) // the pouch at the hip
    ].concat(pack(0xc4161c, 0xffffff))
  },
  // the lifeguard at the eau-là-là's pool (js/missions-slide.js)
  poolGuard: { top: 0xd21f1b, hem: 0.88, puff: 0.01, sleeves: false, legs: 0xf1f1ec, shoes: 0xf1f1ec },
  nurse: {
    top: 0x6b9c9e, hem: 0.86, puff: 0.01, sleeves: false, legs: 0x6b9c9e, shoes: 0xe9ecee, print: 'badge',
    gear: () => [ // (the stethoscope round the neck)
      part(rings([(a) => [Math.cos(a) * 0.1, 1.49 - 0.05 * Math.sin(a), -0.045 + Math.sin(a) * 0.1], (a) => [Math.cos(a) * 0.112, 1.482 - 0.05 * Math.sin(a), -0.045 + Math.sin(a) * 0.112], (a) => [Math.cos(a) * 0.105, 1.47 - 0.05 * Math.sin(a), -0.045 + Math.sin(a) * 0.105]], 18), 0x22262b, B.CHEST),
      part(rod([0.055, 1.44, 0.075], [0.05, 1.27, 0.135], 0.0065, 5), 0x22262b, B.CHEST), part(rod([-0.055, 1.44, 0.075], [-0.05, 1.31, 0.13], 0.0065, 5), 0x22262b, B.CHEST),
      part(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 10).rotateX(Math.PI / 2).translate(0.05, 1.26, 0.137), 0xc9ced3, B.CHEST)
    ]
  },
  // the HC Davos' supporter: the blue jersey with its yellow stripes, the yellow scarf, the club's beanie
  fan: { top: 0x1b3b80, hem: 0.88, puff: 0.012, band: 0xf2c200, bands: [1.06, 1.1, 0.95, 0.99], gear: (h) => beanie(h, 0x173f94, 0xf2c200).concat(neckRing(h, 0xf2c200, { y0: 1.44, y1: 1.54, wide: 0.014, drop: 0.03 })) },
  fanScarf: { top: 0x7c2b33, hem: 0.9, puff: 0.014, gear: (h) => [neckRing(h, 0xf2c200, { y0: 1.44, y1: 1.54, wide: 0.014, drop: 0.03 }), part(boxOf(0.085, 0.3, 0.02, 0.07, 1.31, 0.15, -0.05), 0xf2c200, B.CHEST), part(boxOf(0.087, 0.05, 0.021, 0.07, 1.22, 0.154, -0.05), 0x173f94, B.CHEST),
    part(boxOf(0.012, 0.15, 0.075, -0.25, 0.79, 0.02), 0x14161a, B.FOREARM_R, POLES)] }, // (the phone in her hand: wear({ poles }))
  greenJacket: { top: 0x3b6b45, hem: 0.88, puff: 0.014, gear: (h) => beanie(h, 0x2a2f36, 0x3a4048).concat(neckRing(h, 0x335d3c)) },
  // the piste rescue (js/missions-sos.js) after photographs of Davos Klosters Mountains' own: PATROL with the ski helmet, as on every
  // rescue; off the slope (js/missions-apres.js) with a black cap, the sunglasses pushed up on it
  patrol: { ...PATROL, gear: (h) => [...helmet(h, 0xf2f3f1, { goggles: 0x1b1d22, lens: 0xc2391f, stripe: 0xd22c14 }), ...patrolGear(h)] },
  patrolCap: { ...PATROL, gear: (h) => [...beanie(h, 0x15161a), ...shadesUp(h), ...patrolGear(h)] },
  // the waterslide contest's riders (js/missions-waterslide.js): the numbered bib over swimming shorts and bare legs, the banana, the marmot
  slideTrunks: { top: 0xf4f4f0, hem: 0.9, puff: 0.012, sleeves: false, legs: 0xd7a27d, shoes: 0x24272d, gear: (h) => [...SIDES.map((s, i) => part(rod([0.1 * s, 0.96, 0], [0.105 * s, 0.6, 0.005], 0.098, 12, 0.112), 0xe8452f, LEG[i][0])),
    part(boxOf(0.2, 0.17, 0.012, 0, 1.25, 0.142, -0.06), 0x16357f, B.CHEST), ...helmet(h, 0x18a2a6, { goggles: 0x1b1d22, stripe: 0xffffff })] },
  slideBanana: { top: 0xf6d21c, hem: 0.82, puff: 0.03, legs: 0xf6d21c, hands: 0xf6d21c, shoes: 0x24272d, glow: 0.05, gear: (h) => {
    // (a peel round trunk and head, five-sided like the real one, bent forward at the top, the stalk brown)
    const five = (y, r, z, dz = 1) => (a) => { const k = 1 + 0.07 * Math.cos(a * 5); return [Math.cos(a) * r * k, y, z + Math.sin(a) * r * 0.92 * k * dz]; }, top = h.y + h.ry;
    const seg = h.low ? 10 : 30, hood = [[-0.02, 0.112, -0.052], [0.06, 0.075, -0.02], [0.13, 0.042, 0.03], [0.17, 0.028, 0.06]].map(([y, r, z]) => five(top + y, r, h.z + z));
    const back = (a) => { const s = Math.sin(a); return [h.x + Math.cos(a) * (h.rx + 0.045), h.y - 0.09 - 0.02 * s, h.z - 0.02 + s * (h.rz + (s > 0 ? 0.012 : 0.05))]; }, brow = (a) => { const s = Math.sin(a); return [h.x + Math.cos(a) * (h.rx + 0.04), h.y + (s > 0.1 ? 0.075 : -0.02), h.z - 0.02 + s * (h.rz + 0.035)]; };
    return [part(rings([five(0.74, 0.165, 0), five(0.86, 0.215, 0), five(1.05, 0.225, 0.005), five(1.26, 0.222, 0), five(1.42, 0.17, -0.02)], seg), 0xf6d21c, B.CHEST), part(rings([(a) => { const p = back(a); return Math.sin(a) > 0.35 ? brow(a) : p; }, brow, ...hood], seg, true), 0xf6d21c, B.HEAD),
      part(rod([0, top + 0.165, h.z + 0.06], [0, top + 0.27, h.z + 0.11], 0.024, 7, 0.018), 0x5a3d1c, B.HEAD)];
  } },
  slideMarmot: { top: 0x8a6238, hem: 0.84, puff: 0.045, legs: 0x7a5530, hands: 0x4a3420, shoes: 0x3a2a1a, gear: (h) => [
    part(shell({ ...h, rx: h.rx + 0.02, ry: h.ry + 0.02, rz: h.rz + 0.015 }, 0.03, helmetRim), 0x8a6238, B.HEAD), ...SIDES.map((s) => part(new THREE.SphereGeometry(0.042, 10, 8).scale(1, 1, 0.5).translate(h.x + s * (h.rx + 0.012), h.y + h.ry * 0.86, h.z - 0.02), 0x5f4326, B.HEAD)),
    part(new THREE.SphereGeometry(0.05, 10, 8).scale(1, 0.7, 1).translate(h.x, h.y + h.ry * 0.62, h.z + h.rz + 0.04), 0xb08a58, B.HEAD), part(new THREE.SphereGeometry(0.018, 8, 6).translate(h.x, h.y + h.ry * 0.7, h.z + h.rz + 0.085), 0x15100c, B.HEAD),
    part(new THREE.SphereGeometry(0.17, 14, 10).scale(0.95, 1.35, 0.42).translate(0, 1.1, 0.12), 0xd2ad78, B.CHEST), part(new THREE.CapsuleGeometry(0.065, 0.3, 4, 10).rotateX(-0.9).translate(0, 0.86, -0.3), 0x5f4326, B.PELVIS)] },
  // the car park's marshal: the high-vis jacket with its bands (js/missions-resort.js)
  marshal: { top: 0xf0e41c, hem: 0.86, puff: 0.018, legs: 0x23304a, hands: 0x2a2d33, shoes: 0x17181b, glow: 0.08, band: 0xe3e8ec, bands: [1.16, 1.21, 0.98, 1.03], gear: (h) => [neckRing(h, 0x23304a), ...beanie(h, 0x23304a, 0x1a2438)] },
  // the Eisstadion's ice master at the wheel of the resurfacer: the club's blue and yellow (js/missions-zamboni.js)
  icemaster: { top: 0xf2c200, top2: 0x1b3b80, split: 1.27, hem: 0.88, puff: 0.018, legs: 0x23262c, hands: 0x1b1d22, shoes: 0x17181b, band: 0xe3e8ec, bands: [1.255, 1.285, 9, 9], gear: (h) => [neckRing(h, 0x1b3b80), ...beanie(h, 0x173f94, 0xf2c200)] },
  liftman: { top: 0x1d4f86, top2: 0x16355c, split: 1.2, hem: 0.88, puff: 0.018, legs: 0x20242b, hands: 0x2a2d33, shoes: 0x202329, band: 0xe3e8ec, bands: [1.18, 1.215, 9, 9], gear: (h) => [neckRing(h, 0x16355c), ...beanie(h, 0xd21f1b, 0xb01a17)] },
  skier: {
    top: 0x18a2a6, top2: 0x14787f, split: 1.24, hem: 0.88, puff: 0.018, legs: 0x3a2f5c, hands: 0x1b1d22, shoes: 0x202329,
    gear: (h) => [neckRing(h, 0x14787f), ...helmet(h, 0x5b3f9c, { goggles: 0x1b1d22, lens: 0x37b6c9 }), ...skiBoots(0xe6e8ea, 0x5b3f9c),
      // the splint on the right shin: the red vacuum splint with its straps
      part(rod([-0.1, 0.13, -0.012], [-0.095, 0.62, -0.012], 0.094, 12, 0.104), 0xd8421a, B.SHIN_R, SPLINT), ...[0.18, 0.34, 0.52].map((y) => part(rod([-0.099, y, -0.012], [-0.098, y + 0.03, -0.012], 0.099 + y * 0.012, 12), 0x17181b, B.SHIN_R, SPLINT))]
  },
  // the skiers and snowboarders on the pistes (js/winter-sports.js), each in colours of their own (DressedCrowd.add);
  // `low`: fewer corners (bakeFigure for the small screen)
  rider: {
    top: 0xffffff, hem: 0.885, puff: 0.02, legs: 0xffffff, hands: 0x1b1d22, shoes: 0x202329,
    gear: (h) => [neckRing(h, JACKET), ...helmet(h, ACCENT, { goggles: 0x15171b, lens: LENS, worn: true }), ...skiBoots(0x2a2d33, METAL, SKIS, h.low ? 6 : 12), ...skis(ACCENT, JACKET, h.low), ...poles(METAL), ...snowboard(ACCENT, 0x3a332c, h.low ? 6 : 12)]
  },
  skier2: { top: 0xe8862a, top2: 0x2b2f38, split: 1.12, hem: 0.88, puff: 0.018, legs: 0x23303f, hands: 0x23262c, shoes: 0x202329, gear: (h) => [neckRing(h, 0xe8862a), ...beanie(h, 0xe9e4d6, 0xe8862a, 0xe9e4d6), ...skiBoots(0x24272d)] },
  // the tours on foot (js/missions-tour.js): the hiker before dawn with her headlamp, by day without a cap; the
  // two on the splitboard tour: `skis` on skins (the goggles pushed up, Reto's halves), `splint` riding (the goggles on,
  // Reto's board), `poles` folded on the rucksack
  hikerNight: {
    top: 0x2f7f86, top2: 0x23303a, split: 1.2, hem: 0.87, puff: 0.014, legs: 0x33363c, hands: 0x1b1d22, shoes: 0x5a4330, band: 0xdfe5ea, bands: [1.19, 1.205, 9, 9],
    gear: (h) => [neckRing(h, 0x2f7f86), ...beanie(h, 0xb8472f, 0x8e3422), ...headlampOn(h), ...tourPack(0xc9562b, 0x2b3036)]
  },
  hikerDay: {
    top: 0xd9772e, top2: 0xb75d1f, split: 1.24, hem: 0.87, puff: 0.01, legs: 0x4a4a42, shoes: 0x5a4330,
    gear: (h) => [neckRing(h, 0xb75d1f, { y1: 1.52 }), ...tourPack(0x2f6f8f, 0x23303a)]
  },
  tourer: {
    top: 0x1f8f8a, top2: 0x176a67, split: 1.22, hem: 0.87, puff: 0.018, legs: 0x23262b, hands: 0x1b1d22, shoes: 0x2a2d33,
    gear: (h) => [neckRing(h, 0x176a67), ...tourHelmet(h, 0xe2553a, 0xf07a1a), ...softBoots(0x3a3f46), ...tourPack(0x2c3540, 0xe2553a, { tall: 1.15 }), ...foldedPoles()]
  },
  tourerReto: {
    top: 0xf2c014, top2: 0x2b3a5c, split: 1.3, hem: 0.87, puff: 0.018, legs: 0x1c2a4a, hands: 0x17181b, shoes: 0x2a2d33,
    gear: (h) => [neckRing(h, 0x2b3a5c), ...tourHelmet(h, 0x1f5fd1, 0x37b6c9), ...softBoots(0x3a332c), ...tourPack(0x7c2b33, 0x23262b, { tall: 1.15 }), ...foldedPoles(),
      ...splitSkis(0x1f5fd1, 0xf2c014), ...snowboard(0x1f5fd1, 0x3a332c, 12).map((p) => ({ ...p, kind: SPLINT }))]
  },
  // the two on the Pischahorn (js/missions-pischahorn.js): touring boots, the airbag rucksack, the goggles worn on the way
  // down (kind 3); their skis and poles are the mission's own
  skitourer: {
    top: 0xd9382b, top2: 0x23262d, split: 1.12, hem: 0.87, puff: 0.018, legs: 0x2a2f3a, hands: 0x1b1d22, shoes: 0x2a2d33,
    gear: (h) => [neckRing(h, 0x23262d), ...tourGoggles(h, 0xf4f5f3, 0xf07a1a), ...skiBoots(0xe6e9ec, 0xd9382b), ...tourPack(0x2c3540, 0xf2a21a, { tall: 1.15 })]
  },
  // out late on the cross-country trail (js/missions-loipe.js)
  nightSkier: { top: 0xe2571f, top2: 0x23262d, split: 1.14, hem: 0.87, puff: 0.012, legs: 0x1c2230, hands: 0x1b1d22, shoes: 0x23262d, band: 0xe3e8ec, bands: [1.2, 1.235, 9, 9], gear: (h) => [neckRing(h, 0x23262d), ...beanie(h, 0x23262d, 0xe2571f), ...skis(0xf2c230), ...poles(METAL)] },
  nightSkierF: { top: 0x2a8fd8, top2: 0xf4f5f3, split: 1.2, hem: 0.87, puff: 0.012, legs: 0x20242c, hands: 0x1b1d22, shoes: 0x23262d, band: 0xe3e8ec, bands: [1.13, 1.165, 9, 9], gear: (h) => [neckRing(h, 0xf4f5f3), ...beanie(h, 0xf4f5f3, 0x2a8fd8), ...skis(0xd6322a), ...poles(METAL)] },
  skitourerF: {
    top: 0x18a2a6, top2: 0xf2c14e, split: 1.33, hem: 0.87, puff: 0.018, legs: 0x3a2f4c, hands: 0x23262c, shoes: 0x2a2d33,
    gear: (h) => [neckRing(h, 0xf2c14e), ...tourGoggles(h, 0xf2c14e, 0x37b6c9), ...skiBoots(0xf2c14e, 0x18a2a6), ...tourPack(0x7c2b33, 0x23262b, { tall: 1.1 })]
  }
};

/**
 * A figure's geometry in an outfit: its own vertices (the jacket padded out, the hair pressed under a cap) and the
 * gear's. Attributes: position, normal, uv, skin; zone (cloth, hand, shoe, the gear's kind or 0),
 * gear (its colour, w: a sleeve; of a crowd's gear 0.3 the jacket's colour, 0.6 the accent); all but the first and the uv in bytes
 */
function dressArrays(source, outfit, lofted, female, low = false, given = null) { // (given: { head, gear }, the gear alone)
  const src = source.attributes, n = src.position.count;
  const head = given?.head || { ...headOf(source, lofted), female, low }, gear = given?.gear || (outfit.gear ? outfit.gear(head) : []);
  const capped = gear.some((g) => g.bone === B.HEAD);
  let total = n, corners = source.index ? source.index.count : n;
  for (const g of gear) { total += g.geometry.attributes.position.count; corners += g.geometry.attributes.position.count; }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uvs = new Float32Array(total * 2), skin = new Float32Array(total * 4);
  const zone = new Float32Array(total * 4), tint = new Float32Array(total * 4), index = new (total > 65535 ? Uint32Array : Uint16Array)(corners);
  pos.set(src.position.array.subarray(0, n * 3)); nor.set(src.normal.array.subarray(0, n * 3));
  if (src.uv) uvs.set(src.uv.array.subarray(0, n * 2));
  skin.set(src.skin.array.subarray(0, n * 4));
  // (corners doubled along the texture's seams are moved along one normal, or the padding would open them)
  const shared = new Map(), first = new Uint32Array(n), sums = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const key = Math.round(pos[i * 3] * 5e3) + 8192 + Math.round(pos[i * 3 + 1] * 5e3 + 8192) * 32768 + Math.round(pos[i * 3 + 2] * 5e3 + 8192) * 1073741824;
    let f = shared.get(key);
    if (f === undefined) shared.set(key, f = i);
    first[i] = f;
    for (let c = 0; c < 3; c++) sums[f * 3 + c] += nor[i * 3 + c];
  }
  const hem = outfit.hem ?? 0.9, dyed = outfit.top !== undefined;
  // (`belly`: a stouter body, so many m more in front at the waist, half of it round the sides and none at the shoulders)
  if (outfit.belly) for (let i = 0; i < n; i++) {
    const bone = skin[i * 4], y = pos[i * 3 + 1];
    if ((bone !== B.PELVIS && bone !== B.CHEST) || y < 0.86 || y > 1.4) continue;
    const k = Math.sin(((y - 0.86) / 0.54) * Math.PI) * outfit.belly, z = pos[i * 3 + 2];
    pos[i * 3] *= 1 + 2.4 * k; pos[i * 3 + 2] += z > 0 ? k * Math.min(1, z / 0.05) : -k * 0.25;
  }
  const SKIN = [0.62, 0.36, 0.24], HAIR = [0.05, 0.035, 0.025];
  for (let i = 0; i < n; i++) {
    const bone = skin[i * 4 + 2] > 0.5 ? skin[i * 4 + 1] : skin[i * 4], y = pos[i * 3 + 1], x = Math.abs(pos[i * 3]);
    const arm = bone >= B.UPPER_ARM_L && bone <= B.FOREARM_R, fore = bone === B.FOREARM_L || bone === B.FOREARM_R;
    const wrist = fore && y < 0.885, shoe = bone === B.FOOT_L || bone === B.FOOT_R || bone === B.TOE_L || bone === B.TOE_R || ((bone === B.SHIN_L || bone === B.SHIN_R) && y < 0.1);
    const cloth = !wrist && !shoe && bone !== B.HEAD && !(fore && outfit.sleeves === false);
    zone[i * 4] = cloth ? 1 : 0; zone[i * 4 + 1] = wrist ? 1 : 0; zone[i * 4 + 2] = shoe ? 1 : 0;
    tint[i * 4 + 3] = arm ? 1 : 0;
    if (outfit.bare !== undefined && fore && !wrist && !cloth) { const c = new THREE.Color(outfit.bare); tint[i * 4] = c.r; tint[i * 4 + 1] = c.g; tint[i * 4 + 2] = c.b; zone[i * 4 + 3] = ALWAYS; }
    if (lofted) { // (the stand-in has no texture: its skin and hair are painted)
      const id = skin[i * 4 + 3], hair = id >= 6, bare = id === 4 || id === 5;
      if (hair || bare) { zone[i * 4] = 0; tint.set(hair || y > 1.7 ? HAIR : SKIN, i * 4); zone[i * 4 + 3] = zone[i * 4 + 1] && outfit.hands !== undefined ? 0 : ALWAYS; }
    }
    if (dyed && cloth && (arm || y > hem - 0.03)) {
      const d = (outfit.puff2 !== undefined && !arm && y < outfit.split ? outfit.puff2 : outfit.puff ?? 0.012) * (arm ? 1 : ramp(y, hem - 0.03, hem)) * (1 - ramp(y, 1.43, 1.49) * (x < 0.12 ? 1 : 0.4)), f = first[i] * 3, l = Math.hypot(sums[f], sums[f + 1], sums[f + 2]) || 1;
      for (let c = 0; c < 3; c++) pos[i * 3 + c] += (sums[f + c] / l) * d;
    }
    if (capped && (bone === B.HEAD) && y > head.y - 0.03) {
      // the hair pressed under the cap: into the shell, less and less towards its rim
      pressed(pos, i, head, low ? 0.86 : 0.99);
    }
  }
  let v = n, q = 0;
  if (source.index) { index.set(source.index.array); q = source.index.count; } else for (; q < n; q++) index[q] = q;
  for (const g of gear) {
    const a = g.geometry.attributes, m = a.position.count;
    pos.set(a.position.array, v * 3); nor.set(a.normal.array, v * 3);
    for (let i = 0; i < m; i++) {
      skin.set([g.bone, g.bone, 0, 0], (v + i) * 4);
      tint.set([a.color.array[i * 3], a.color.array[i * 3 + 1], a.color.array[i * 3 + 2], g.hex === JACKET ? 0.3 : g.hex === ACCENT ? 0.6 : 0], (v + i) * 4);
      zone[(v + i) * 4 + 3] = g.kind;
      index[q++] = v + i;
    }
    g.count = m;
    v += m;
    g.geometry.dispose();
  }
  return { total, corners, pos, nor, uvs, skin, zone, tint, index, gear, own: n, head };
}
function dressGeometry(source, outfit, lofted, female, low, given) {
  const { total, pos, nor, uvs, skin, zone, tint, index, head } = dressArrays(source, outfit, lofted, female, low, given);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // (a byte a number where that is enough: a phone draws without an index, js/gpu-memory.js, 26 000 corners a figure)
  const bytes = (list, top) => new THREE.BufferAttribute(Uint8Array.from(list, (x) => Math.round(clamp01(x / top) * 255)), 4, true);
  for (let i = 0; i < total; i++) skin[i * 4 + 2] *= 255;
  out.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nor, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 127)), 3, true));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('skin', bytes(skin, 255));
  out.setAttribute('zone', bytes(zone, KINDS));
  out.setAttribute('gear', bytes(tint, 1));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2);
  out.userData.head = head; // (for what goes with the head as a mesh of its own: the visors of js/missions-hockey.js)
  return out;
}

// --- The material: the crowds' two-bone skinning, the dyed cloth over the figure's own texture ----------------------------
const qrot = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2.0));
const within = (v, a, b) => smoothstep(a.sub(0.002), a.add(0.002), v).mul(smoothstep(b.add(0.002), b.sub(0.002), v));

const unpacked = (c) => vec3(c.div(65536).floor(), c.div(256).floor().mod(256), c.mod(256)).div(255).pow(vec3(2.2));

/** `crowd`: an instanced one, everyone's colours and gear from two more vec4s of their pose (DressedCrowd.add) */
function outfitMaterial(pose, slot, map, print, o, crowd = false) {
  const mat = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5 });
  const col = (hex) => uniform(new THREE.Color(hex ?? 0xffffff));
  const has = (v) => (v !== undefined && v !== null ? 1 : 0);
  const first = uniform(slot * STRIDE, 'int');
  const show = uniform(new THREE.Vector4(0, 0, 0, 0)); // (the extras: skis, poles, splint, rucksack)
  const stride = crowd ? CROWD_STRIDE : STRIDE, own = (k) => pose.element(int(instanceIndex).mul(stride).add(STRIDE - 1 + k));
  const dye = (c) => varying(unpacked(c));
  const top = crowd ? dye(own(0).x) : col(o.top), top2 = crowd ? dye(own(1).x) : col(o.top2 ?? o.top), legs = crowd ? dye(own(0).y) : col(o.legs), accent = crowd ? dye(own(0).z) : top;
  const split = crowd ? varying(own(1).y) : null;
  const hands = col(o.hands), shoes = col(o.shoes), band = col(o.band);
  const use = uniform(new THREE.Vector4(has(o.top), has(o.legs), has(o.hands), has(o.shoes)));
  const cut = uniform(new THREE.Vector4(o.hem ?? 0.9, o.neck ?? 1.5, o.split ?? 0, o.glow ?? 0));
  const bands = uniform(new THREE.Vector4(...(o.bands || NO_BANDS)));
  const more = uniform(new THREE.Vector4(o.braces ? 1 : 0, o.legBands ? 1 : 0, Math.max(0, Math.log2((map.image?.width || 1) / 128)), has(o.print))), badge = uniform(new THREE.Vector4(...(o.chest || [0.095, 1.29, 0.085, 0.085])));
  mat.positionNode = Fn(() => {
    const skin = attribute('skin', 'vec4'), kind = attribute('zone', 'vec4').w.mul(KINDS), bone = (v) => int(v.mul(255).add(0.5)).mul(2);
    const is = (k) => step(abs(kind.sub(k)), 0.25);
    const boards = crowd ? step(0.5, own(0).w).mul(step(own(0).w, 2.5)) : float(0), geared = crowd ? step(own(0).w, 1.5) : float(1);
    // (both poles in one hand, 3 the left, 4 the right: the other's are hidden)
    const one = crowd ? float(1).sub(step(2.5, own(0).w).mul(step(0.5, abs(skin.x.mul(255).sub(mix(float(B.FOREARM_L), float(B.FOREARM_R), step(3.5, own(0).w))))))) : null;
    const on = crowd ? step(kind, 1.5).add(is(SKIS).add(is(POLES).mul(one)).mul(float(1).sub(boards))).add(is(BOARD).mul(boards).mul(geared))
      : step(kind, 1.5).add(is(SKIS).mul(show.x)).add(is(POLES).mul(show.y)).add(is(SPLINT).mul(show.z)).add(is(PACK).mul(show.w));
    const p = attribute('position', 'vec3').mul(on), n = attribute('normal', 'vec3');
    const base = first.add(int(instanceIndex).mul(stride)), ia = base.add(bone(skin.x)), ib = base.add(bone(skin.y));
    const qa = pose.element(ia), ta = pose.element(ia.add(1)), qb = pose.element(ib), tb = pose.element(ib.add(1));
    normalLocal.assign(normalize(mix(qrot(qa, n), qrot(qb, n), skin.z)));
    return mix(qrot(qa, p).mul(ta.w).add(ta.xyz), qrot(qb, p).mul(tb.w).add(tb.xyz), skin.z);
  })();
  const tex = texture(map, uv()), z = attribute('zone', 'vec4').mul(vec4(KINDS, KINDS, KINDS, KINDS)), g = attribute('gear', 'vec4');
  const isGear = step(0.5, z.w);
  // (o.hair: gone grey, js/stop-people.js: the dark of the figure's texture on the head, but not in the face; a shader of its own)
  const aged = o.hair === undefined ? tex.rgb : Fn(() => {
    const at = attribute('position', 'vec3'), lum = dot(tex.rgb, vec3(0.3, 0.59, 0.11)), head = step(abs(attribute('skin', 'vec4').x.mul(255).sub(B.HEAD)), 0.5);
    const off = max(step(at.z, 0.045), smoothstep(1.735, 1.75, at.y)), dark = smoothstep(0.2, 0.1, lum).mul(head).mul(off).mul(isGear.oneMinus());
    return mix(tex.rgb, col(o.hair).mul(lum.mul(5).add(0.45)), dark);
  })();
  const dressed = Fn(() => {
    const p = attribute('position', 'vec3').toVar(), x = abs(p.x), arm = step(0.5, g.w);
    // the folds: the texture against its own blur, whatever colour the cloth had
    const grey = vec3(0.3, 0.59, 0.11), blur = dot(texture(map, uv()).level(more.z).rgb, grey);
    const folds = clamp(dot(tex.rgb, grey).add(0.02).div(max(blur, 0.004).add(0.02)), 0.5, 1.12).toVar();
    const jacket = max(arm, smoothstep(cut.x.sub(0.003), cut.x.add(0.003), p.y));
    const front = step(0.0, p.z), body = float(1).sub(arm);
    const zip = smoothstep(0.007, 0.003, x).mul(front).mul(body).mul(0.5).add(smoothstep(cut.x.add(0.03), cut.x, p.y).mul(0.12));
    const stripes = max(max(within(p.y, bands.x, bands.y), within(p.y, bands.z, bands.w)), within(x, float(0.075), float(0.115)).mul(step(bands.y, p.y)).mul(body).mul(more.x));
    const coat = mix(mix(top2, top, step(split || cut.z, p.y)).mul(float(1).sub(zip)), band, stripes);
    const shin = max(within(p.y, float(0.29), float(0.335)), within(p.y, float(0.4), float(0.445))).mul(more.y);
    const cloth = mix(mix(tex.rgb, mix(legs, band, shin).mul(folds), use.y), mix(tex.rgb, coat.mul(folds), use.x), jacket);
    // the print: the back's 0.3 m square, the badge on the left breast
    const onBack = step(p.z, -0.03).mul(body);
    const back = vec2(float(0.5).sub(p.x.div(0.27)), p.y.sub(1.06).div(0.27)), chest = vec2(p.x.sub(badge.x).div(badge.z).add(0.5), p.y.sub(badge.y).div(badge.w));
    const at = mix(chest, back, onBack), inside = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1)).mul(body).mul(more.w);
    const mark = texture(print, vec2(clamp(at.x, 0.01, 0.99).mul(0.5).add(mix(float(0.5), float(0), onBack)), at.y)).toVar();
    const printed = mix(cloth, mark.rgb.mul(folds), mark.a.mul(inside));
    const neck = cut.y.add(max(0, x.sub(0.065)).mul(2.6)).add(step(p.z, -0.04).mul(0.02)).add(arm); // (over the shoulders it goes on up)
    const covered = z.x.mul(smoothstep(neck.add(0.004), neck.sub(0.004), p.y));
    const gear = crowd ? mix(mix(g.rgb, top, step(0.15, g.w)), accent, step(0.45, g.w)) : g.rgb;
    return mix(mix(mix(mix(aged, printed, covered), hands.mul(folds), z.y.mul(use.z)), shoes.mul(folds), z.z.mul(use.w)), gear, isGear);
  })();
  mat.colorNode = dressed;
  const lit = uniform(0); // (a lamp's light on all of them: js/missions-ambulance.js, in the box)
  mat.emissiveNode = dressed.mul(cut.w.mul(z.x).add(lit));
  mat.opacityNode = mix(tex.a, float(1), isGear);
  mat.roughnessNode = mix(float(0.82), float(0.5), isGear);
  mat.userData.show = show;
  mat.userData.dye = { top, top2, legs, use }; // (other colours for the same clothes: js/stop-people.js)
  mat.userData.lit = lit;
  return mat;
}

// --- The poses -------------------------------------------------------------------------------------------------------------
// In the figure's own frame at the bind pose's size (1.75 m): +z ahead, +x its left, the ground at y = 0. hip: the
// pelvis joint; hipR, spine, head: turns (rad, about x: forward; y: to the left; z: to the right side up), each on the
// one below; hands: the palms [left, right] with the elbows' directions; feet: the ankles (0.08 m over the sole) with
// their turns and the knees' directions. Someone lying looks up with the feet at +z and the pelvis at the origin.
const DOWN_OUT = [[0.5, -0.6, -0.6], [-0.5, -0.6, -0.6]];
export const POSES = {
  stand: { hip: [0, 0.95, 0], hipR: [0.03, 0, 0], spine: [0.02, 0, 0], head: [0, 0, 0], hands: [[0.27, 0.86, 0.06], [-0.27, 0.86, 0.06]], elbows: [[0.3, 0, -1], [-0.3, 0, -1]], feet: [[0.1, 0.08, 0], [-0.1, 0.08, 0]], feetR: [[0, 0.12, 0], [0, -0.12, 0]], knees: [[0.1, 0, 1], [-0.1, 0, 1]] },
  // on one knee (the right), working with both hands on something low before them
  kneel: { hip: [0, 0.47, -0.08], hipR: [0.3, 0, 0], spine: [0.42, 0, 0], head: [0.1, 0, 0], hands: [[0.14, 0.3, 0.5], [-0.12, 0.27, 0.52]], elbows: DOWN_OUT, feet: [[0.15, 0.08, 0.26], [-0.1, 0.1, -0.42]], feetR: [[0, 0.15, 0], [1.15, 0, 0]], knees: [[0.25, 0.3, 1], [-0.1, -0.4, 1]] },
  // on both knees, sat back on the heels
  heels: { hip: [0, 0.35, -0.2], hipR: [0.12, 0, 0], spine: [0.3, 0, 0], head: [0.12, 0, 0], hands: [[0.13, 0.3, 0.42], [-0.13, 0.28, 0.42]], elbows: DOWN_OUT, feet: [[0.1, 0.1, -0.36], [-0.1, 0.1, -0.36]], feetR: [[1.35, 0.1, 0], [1.35, -0.1, 0]], knees: [[0.3, 0, 1], [-0.3, 0, 1]] },
  // ... bent over someone on the ground before them
  tend: { hip: [0, 0.38, -0.2], hipR: [0.35, 0, 0], spine: [0.5, 0, 0], head: [0.05, 0, 0], hands: [[0.13, 0.28, 0.46], [-0.13, 0.28, 0.46]], elbows: DOWN_OUT, feet: [[0.1, 0.1, -0.36], [-0.1, 0.1, -0.36]], feetR: [[1.35, 0.1, 0], [1.35, -0.1, 0]], knees: [[0.3, 0, 1], [-0.3, 0, 1]] },
  // bent over with bent knees, the hands low: taking hold to lift
  stoop: { grips: [1], hip: [0, 0.62, -0.24], hipR: [0.75, 0, 0], spine: [0.35, 0, 0], head: [-0.45, 0, 0], hands: [[0.2, 0.3, 0.42], [-0.2, 0.3, 0.42]], elbows: DOWN_OUT, feet: [[0.17, 0.08, 0.05], [-0.17, 0.08, -0.12]], feetR: [[0, 0.2, 0], [0.25, -0.2, 0]], knees: [[0.3, 0, 1], [-0.3, 0, 1]] },
  // upright, the load at the hips
  carry: { grips: [1], hip: [0, 0.92, -0.06], hipR: [0.12, 0, 0], spine: [0.1, 0, 0], head: [0.15, 0, 0], hands: [[0.2, 0.92, 0.36], [-0.2, 0.92, 0.36]], elbows: DOWN_OUT, feet: [[0.14, 0.08, 0.06], [-0.14, 0.08, -0.1]], feetR: [[0, 0.15, 0], [0, -0.15, 0]], knees: [[0.1, 0, 1], [-0.1, 0, 1]] },
  // on the back on the ground, one knee drawn up, a hand on the chest
  lie: { hip: [0, 0.125, 0], hipR: [-Math.PI / 2, 0, 0], spine: [0.04, 0, 0], head: [0.16, 0, 0], hands: [[0.09, 0.27, -0.33], [-0.4, 0.06, -0.06]], elbows: [[1, -0.3, 0], [-1, 0, -0.4]], feet: [[0.14, 0.08, 0.5], [-0.15, 0.085, 0.86]], feetR: [[-0.1, 0.1, 0], [-1.2, 0, 0.45]], knees: [[0.15, 1, 0.2], [-0.3, 1, 0]] },
  // on the back in bed: legs straight, the arms along the sides; the same with the head end raised
  bed: { hip: [0, 0.12, 0], hipR: [-Math.PI / 2, 0, 0], spine: [0.06, 0, 0], head: [0.2, 0, 0], hands: [[0.24, 0.1, 0.02], [-0.24, 0.1, 0.02]], elbows: [[1, 0.2, 0], [-1, 0.2, 0]], feet: [[0.09, 0.09, 0.87], [-0.09, 0.09, 0.87]], feetR: [[-1.25, 0, -0.25], [-1.25, 0, 0.25]], knees: [[0, 1, 0], [0, 1, 0]] },
  bedRaised: { hip: [0, 0.12, 0], hipR: [-Math.PI / 2, 0, 0], spine: [0.4, 0, 0], head: [0.12, 0, 0], hands: [[0.24, 0.11, 0.1], [-0.24, 0.11, 0.1]], elbows: [[0.4, 1, 0], [-0.4, 1, 0]], feet: [[0.09, 0.09, 0.87], [-0.09, 0.09, 0.87]], feetR: [[-1.25, 0, -0.25], [-1.25, 0, 0.25]], knees: [[0, 1, 0], [0, 1, 0]] },
  // sitting on the ground, the right leg stretched out, both hands at its knee
  sit: { hip: [0, 0.12, 0], hipR: [-0.12, 0, 0], spine: [0.42, 0, 0], head: [0.1, 0, 0], hands: [[0.03, 0.24, 0.44], [-0.17, 0.24, 0.4]], elbows: [[1, -0.2, -0.3], [-1, -0.2, -0.3]], feet: [[0.17, 0.08, 0.5], [-0.12, 0.125, 0.84]], feetR: [[-0.1, 0.2, 0], [-1.15, 0, 0.2]], knees: [[0.35, 1, 0.2], [-0.1, 1, 0]] },
  // in the rescue sledge: on the back, the arms close, the feet up the rising bow
  sledge: { hip: [0, 0.125, 0], hipR: [-Math.PI / 2, 0, 0], spine: [0.1, 0, 0], head: [0.24, 0, 0], hands: [[0.12, 0.25, 0.02], [-0.12, 0.25, 0.02]], elbows: [[0.05, -1, 0], [-0.05, -1, 0]], feet: [[0.075, 0.19, 0.85], [-0.075, 0.19, 0.85]], feetR: [[-1.3, 0, 0], [-1.3, 0, 0]], knees: [[0, 1, 0], [0, 1, 0]] },
  // on skis: standing, tucked low, the plough between the shafts of a sledge
  // (across a snowboard, the left shoulder ahead, looking along it; seen as the rider stands: +x the way they go)
  board: { hip: [0, 0.76, -0.05], hipR: [0.2, 0.3, 0], spine: [0.22, 0.25, 0], head: [-0.15, 0.7, 0], hands: [[0.52, 1.02, 0.12], [-0.42, 0.98, 0.3]], elbows: [[0.2, -0.8, -0.5], [-0.3, -0.8, -0.4]], feet: [[STANCE, STANDS.board, BOARD_TOES], [-STANCE, STANDS.board, BOARD_TOES]], feetR: [[0, 0, 0], [0, -0.1, 0]], knees: [[0.25, 0, 1], [-0.25, 0, 1]] },
  ski: { hip: [0, 0.84, -0.1], hipR: [0.36, 0, 0], spine: [0.22, 0, 0], head: [-0.32, 0, 0], hands: [[0.33, 0.92, 0.33], [-0.33, 0.92, 0.33]], elbows: [[0.7, -0.6, -0.4], [-0.7, -0.6, -0.4]], feet: [[0.13, 0.13, 0], [-0.13, 0.13, 0]], feetR: [[0, 0, 0], [0, 0, 0]], knees: [[0.05, 0, 1], [-0.05, 0, 1]] },
  tuck: { poles: [[0.1, -0.3, -0.95], [-0.1, -0.3, -0.95]], hip: [0, 0.62, -0.24], hipR: [0.85, 0, 0], spine: [0.45, 0, 0], head: [-1.0, 0, 0], hands: [[0.13, 0.72, 0.42], [-0.13, 0.72, 0.42]], elbows: [[0.4, -1, 0], [-0.4, -1, 0]], feet: [[0.13, 0.13, 0], [-0.13, 0.13, 0]], feetR: [[0, 0, 0], [0, 0, 0]], knees: [[0.05, 0, 1], [-0.05, 0, 1]] },
  plough: { hip: [0, 0.84, -0.12], hipR: [0.22, 0, 0], spine: [0.16, 0, 0], head: [-0.15, 0, 0], hands: [[0.27, 0.86, -0.04], [-0.27, 0.86, -0.04]], elbows: [[0.6, 0, -1], [-0.6, 0, -1]], feet: [[0.27, 0.13, 0.02], [-0.27, 0.13, 0.02]], feetR: [[0, -0.24, -0.14], [0, 0.24, 0.14]], knees: [[-0.12, 0, 1], [0.12, 0, 1]] }
};
const lerpList = (a, b, k) => a.map((v, i) => (Array.isArray(v) ? lerpList(v, b[i], k) : v + (b[i] - v) * k));
/** The pose `k` of the way from a to b (the same parts in each) */
export function between(a, b, k) {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const out = {};
  for (const key of Object.keys(a)) out[key] = b[key] ? lerpList(a[key], b[key], k) : a[key]; // (what only one of them says stays)
  return out;
}

const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
const _P = new THREE.Vector3(), _pel = new THREE.Vector3(), _che = new THREE.Vector3(), _root = new THREE.Vector3(), _tgt = new THREE.Vector3(), _pole = new THREE.Vector3(), _mid = new THREE.Vector3(), _end = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
const turn = (out, r) => out.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ'));
const joints = Array.from({ length: 15 }, () => new THREE.Vector3()), quats = Array.from({ length: 15 }, () => new THREE.Quaternion());

/** Two bones from `_root` to `_tgt` (lengths l1, l2), bent towards `_pole`: `_mid` and `_end`; `_pole` made square to the way */
function solve(l1, l2) {
  _d.subVectors(_tgt, _root);
  let dist = _d.length();
  _d.divideScalar(dist || 1);
  dist = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min((l1 + l2) * 0.9995, dist));
  _pole.addScaledVector(_d, -_pole.dot(_d));
  if (_pole.lengthSq() < 1e-8) _pole.set(0, 0, 1).addScaledVector(_d, -_d.z);
  _pole.normalize();
  const c = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), s = Math.sqrt(Math.max(0, 1 - c * c));
  _mid.copy(_root).addScaledVector(_d, l1 * c).addScaledVector(_pole, l1 * s);
  _end.copy(_root).addScaledVector(_d, dist);
}

const rampTo = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A body to be posed: a rig, POSES struck with it, its arms */
export class Poser {
  constructor({ seed = 0.3, scale = 1, female = false } = {}) {
    this.rig = new PersonRig({ seed, scale, female });
    this.saved = new Float32Array(STRIDE * 4);
    this.grips = false; // (the hands closed round what they hold, until the next step)
  }

  /**
   * A pose (POSES) with the figure's frame at (x, y, z), turned by the quaternion `q` (lying with a slope, say), the
   * trunk and the arms by `lean` instead if given (a skier stands upright on skis along the slope). `k`: how much of it
   * shows over what the rig stands in now. `hold`: [left, right] world points for the hands instead of the pose's own.
   */
  strike(pose, x, y, z, q, { k = 1, lean = q, hold = null } = {}) {
    if (k <= 0.001) return;
    const { rig } = this, s = rig.s, j = rig.bind, a = rig.pose;
    this.grips = !!(hold && pose.grips); // (something to lift: the fingers close round it)
    const blend = k < 0.999 && rig.placed;
    if (blend) this.saved.set(a);
    _P.set(x, y, z);
    const at = (out, v, turnBy) => out.set(v[0] * s, v[1] * s, v[2] * s).applyQuaternion(turnBy).add(_P);
    _qp.copy(lean).multiply(turn(_q, pose.hipR));
    at(_pel, pose.hip, lean);
    rig.writeBone(B.PELVIS, _qp, _pel);
    _qc.copy(_qp).multiply(turn(_q, pose.spine));
    _che.copy(j[B.CHEST]).sub(j[B.PELVIS]).multiplyScalar(s).applyQuaternion(_qp).add(_pel);
    rig.writeBone(B.CHEST, _qc, _che);
    _qh.copy(_qc).multiply(turn(_q, pose.head));
    rig.writeBone(B.HEAD, _qh, _v.copy(j[B.HEAD]).sub(j[B.CHEST]).multiplyScalar(s).applyQuaternion(_qc).add(_che));
    for (let i = 0; i < 2; i++) {
      this.arm(i, hold?.[i] || at(_w, pose.hands[i], lean), _pole.set(...pose.elbows[i]).applyQuaternion(lean));
      const [thigh, shin, foot, toe] = LEG[i];
      _root.copy(j[thigh]).sub(j[B.PELVIS]).multiplyScalar(s).applyQuaternion(_qp).add(_pel);
      at(_tgt, pose.feet[i], q);
      _pole.set(...pose.knees[i]).applyQuaternion(q);
      solve(j[thigh].distanceTo(j[shin]) * s, j[shin].distanceTo(j[foot]) * s);
      rig.writeBone(thigh, rig.basis(_v.subVectors(_root, _mid), _pole, _qa), _root);
      rig.writeBone(shin, rig.basis(_v.subVectors(_mid, _end), _pole, _qa), _mid);
      _qa.copy(q).multiply(turn(_q, pose.feetR[i]));
      rig.writeBone(foot, _qa, _end);
      _v.copy(j[toe]).sub(j[foot]).multiplyScalar(s).applyQuaternion(_qa).add(_end);
      // (up on the toes of a knee on the ground, they lie flat)
      const tip = pose.feetR[i][0], bend = -Math.min(tip, 0.9) * rampTo(0.25, 0.8, tip) * (1 - rampTo(1.05, 1.55, tip));
      rig.writeBone(toe, bend ? _qa.multiply(turn(_q, [bend, 0, 0])) : _qa, _v);
    }
    if (blend) this.blend(k);
  }

  /** One arm from the shoulder of the pose's chest to `target` (world), the elbow towards `pole` (world) */
  arm(i, target, pole) {
    const { rig } = this, s = rig.s, j = rig.bind, [upper, fore] = ARM[i], a = rig.pose, o = B.CHEST * 8, side = SIDES[i];
    _qb.set(a[o], a[o + 1], a[o + 2], a[o + 3]);
    _root.copy(j[upper]).applyQuaternion(_qb).multiplyScalar(s).add(_v.set(a[o + 4], a[o + 5], a[o + 6]));
    _tgt.copy(target);
    if (pole !== _pole) _pole.copy(pole);
    solve(j[upper].distanceTo(j[fore]) * s, (0.255 + PALM) * s);
    _pole.negate(); // (an elbow bends the forearm away from where it points: the arm's front)
    turn(_q2, [0, 0, -side * ARM_BIND]);
    rig.writeBone(upper, rig.basis(_v.subVectors(_root, _mid), _pole, _qa).multiply(_q2), _root);
    rig.writeBone(fore, rig.basis(_v.subVectors(_mid, _end), _pole, _qa).multiply(_q2), _mid);
  }

  /** After step() or strike(): a hand (0 left, 1 right) to `target` (world), `k` of the way from where it is */
  reach(i, target, pole, k = 1) {
    if (k <= 0.001) return;
    if (k < 0.999) this.saved.set(this.rig.pose);
    this.arm(i, target, pole);
    if (k < 0.999) this.blend(k);
  }

  /** Bones between the saved pose and the present one, the joints chained from the pelvis */
  blend(k) {
    const { rig, saved } = this, a = rig.pose, s = rig.s, j = rig.bind;
    for (let b = 0; b < 15; b++) {
      const o = b * 8;
      quats[b].set(saved[o], saved[o + 1], saved[o + 2], saved[o + 3]).slerp(_q.set(a[o], a[o + 1], a[o + 2], a[o + 3]), k);
    }
    const pelvis = (arr, out) => out.copy(j[0]).applyQuaternion(_q.set(arr[0], arr[1], arr[2], arr[3])).multiplyScalar(s).add(_v.set(arr[4], arr[5], arr[6]));
    pelvis(saved, joints[0]).lerp(pelvis(a, _w), k);
    rig.writeBone(0, quats[0], joints[0]);
    for (let b = 1; b < 15; b++) {
      const p = PARENT[b];
      joints[b].copy(j[b]).sub(j[p]).multiplyScalar(s).applyQuaternion(quats[p]).add(joints[p]);
      rig.writeBone(b, quats[b], joints[b]);
    }
  }
}

/** Before a rig's update() at `v` m/s: setting off, quick short steps until its gait is up to the speed; the foot left
 *  standing would else be behind the body further than a leg reaches */
export function firstSteps(rig, v, dt) {
  const off = v < 7 && v > 0.3 && (v - rig.speed > 0.25 || rig.gait < 0.85);
  rig.stride += ((off ? 0.6 : 1) - rig.stride) * (1 - Math.exp(-dt / 0.12));
}

const NOTHING = { attributes: Object.fromEntries([['position', 3], ['normal', 3], ['uv', 2], ['skin', 4]].map(([k, n]) => [k, new THREE.BufferAttribute(new Float32Array(0), n)])), index: null };

// (m from the camera to where a face lives; what goes on in the mouth of somebody who is just talking)
const FACE_FAR = 16, STILL = [{}, {}];
const SMALL_TALK = ['Heute ist es wieder schön oben.', 'Ja, und morgen soll es schneien.', 'Hast du das gesehen?', 'Also ich nehme noch einen Kaffee.', 'Wir müssen dann langsam los.'];

/** One of the cast. With the people of js/character/ (js/character/in-game.js) `body` is their figure and `gear` what they carry */
class Figure extends Poser {
  constructor(cast, slot, { model, outfit = 'own', seed = 0.3, tall = 1, female = false, me = false, spec = null }) {
    super({ seed, scale: tall * (female ? 0.975 : 1), female });
    this.cast = cast; this.slot = slot; this.id = model; this.outfit = OUTFITS[outfit]; this.tall = tall;
    this.wears = outfit; this.seed = seed; this.me = me; this.of = female; // (me: the player)
    this.spec = spec; // (js/character/spec.js person(): somebody in particular, in their own clothes)
    this.feeling = null; // (a mood of js/character/face.js by the mission, over what js/character/life.js makes of the pose)
    this.body = this.gear = null; this.hands = null; // (hands: FullPose.expand()'s extra, js/character/skeleton.js)
    this.x = this.z = this.yaw = 0; this.speed = 0;
    this.shown = false;
    this.lookYaw = this.lookPitch = this.lookW = 0;
    this.warm = 3; // (drawn as a point for the first frames, so that its pipeline is made before it is seen)
    this.show = new THREE.Vector4(0, 0, 0, 0);
    if (newFigures() && cast.group) {
      this.waiting = true; // (for the library: js/stop-people.js)
      if (people()) this.clothe(); else this.dress(buildPersonGeometry(1), cast.blank, true);
      Promise.all([peopleReady(), loadPersonClips().catch(() => null)]).then(([, clips]) => {
        this.waiting = false;
        if (cast.gone) return;
        if (!this.body) this.clothe();
        this.clips = clips;
        if (clips) this.rig.setClips(clips.idle(!!this.rig.female));
      }).catch((e) => { console.warn('[mission-people] the figure before instead:', e); this.waiting = false; if (!cast.gone) this.before(model); });
      return;
    }
    this.dress(buildPersonGeometry(1), cast.blank, true);
    this.before(model);
  }

  /** The figures before js/character/: `model` once it is there */
  before(model) {
    const { cast, tall } = this;
    if (model) {
      Promise.all([loadPersonModel(model), loadPersonClips().catch(() => null)]).then(([m, clips]) => {
        if (cast.gone) return;
        this.dress(m.geometry, m.map, false, m.female);
        this.rig.setBuild({ scale: m.scale * tall, female: m.female });
        this.clips = clips;
        if (clips) this.rig.setClips(clips.idle(m.female));
        this.warm = Math.max(this.warm, 3);
      }).catch((e) => console.warn('[mission-people] figure', model, e));
    }
  }

  /** On a body of js/character/, in this.outfit (named this.wears) */
  clothe() {
    const { cast, outfit: o } = this;
    if (!this.mesh) this.hang(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()));
    if (this.gear) { this.gear.removeFromParent(); this.gear.geometry.dispose(); this.gear.material.dispose(); this.gear = null; }
    const { figure, rest, head } = dressCast({ model: this.id, name: this.wears, outfit: o, seed: this.seed, tall: this.tall, female: this.of, me: this.me, spec: this.spec, print: cast.print(o.print), mesh: this.mesh, was: this.body });
    this.body = figure; this.mesh.userData.who = this; // (for the tests)
    this.rig.setBuild({ scale: figure.scale, female: figure.female });
    if (rest.length) {
      const gear = this.gear = new THREE.Mesh(dressGeometry(NOTHING, {}, false, figure.female, false, { head, gear: rest }), outfitMaterial(cast.pose, this.slot, cast.blank, cast.blank, {}));
      gear.name = 'MissionGear'; gear.frustumCulled = false; gear.material.userData.show.value = this.show;
      this.mesh.add(gear);
      const { geometry, material } = gear;
      this.mesh.geometry.addEventListener('dispose', () => { geometry.dispose(); material.dispose(); }); // (whoever puts the figure away)
    }
    this.warm = Math.max(this.warm, 3);
  }

  /** Somebody else, in their own clothes: the mesh and its material stay */
  become(spec) {
    this.spec = spec;
    if (!this.body) return;
    this.body.dress(spec);
    this.rig.setBuild({ scale: this.body.scale, female: this.body.female });
    if (this.clips) this.rig.setClips(this.clips.idle(!!this.rig.female));
  }

  hang(mesh) {
    this.mesh = mesh;
    mesh.name = 'MissionPerson';
    mesh.frustumCulled = false; // (its bones are in the world: the mesh stands at the origin)
    mesh.castShadow = mesh.receiveShadow = true;
    this.cast.group.add(mesh);
  }

  /** For Cast.flush(): the body posed as the rig is */
  flesh(dt) {
    const { mesh, gear, body } = this;
    if (gear) { gear.castShadow = mesh.castShadow; gear.receiveShadow = mesh.receiveShadow; const lit = gear.material.userData.lit, to = mesh.material.userData.lit; if (lit && to) lit.value = to.value; }
    if (this.shown) {
      const a = this.rig.pose, off = Math.hypot(a[4] - life.eye[0], a[6] - life.eye[2]), face = body.face;
      if (face && off < FACE_FAR) {
        const [mood, k] = moodOf(this.rig, { me: this.me, feeling: this.feeling, seed: this.seed }); face.feel(mood, k);
        // (whoever says the line on the screen; those who talk among themselves: some words)
        const line = life.line, mine = line && line.speaker === this;
        if (mine) { if (this.said !== line.n) { this.said = line.n; face.say(line.text); } } else if (this.said) { this.said = 0; face.say(null); } else if (this.moodNow === 'talk' && !face.speaking) face.say(SMALL_TALK[Math.floor(Math.random() * SMALL_TALK.length)]);
        const to = this.me ? line?.speaker?.body?.eyes() : life.me;
        body.watch(to && Math.hypot(to[0] - a[4], to[2] - a[6]) < 7 ? to : null);
      }
      (this.supple ??= new Supple(this.seed)).step(this.rig, dt);
      const holds = this.poled || this.hands || ((this.rig.extra || this.rig.held) && handsOf(this.rig)) || (this.show.y || this.grips ? FISTS : null);
      this.poled = null;
      // (what they hold is tied to the forearm: only empty hands swing loose)
      body.pose(this.rig, off < FACE_FAR ? (this.alive ??= new Life(this.seed)).step(body.full, this.rig, dt, holds && { hand: STILL, ...holds }) : holds, off < FACE_FAR ? dt : -1);
      if (this.me) life.me = body.eyes();
    } else { body.bones.value.array.fill(0); body.bones.value.needsUpdate = true; }
  }

  dress(geometry, map, lofted, female = false) {
    if (this.body) { this.clothe(); return; }
    const { cast } = this, o = this.outfit;
    const geo = dressGeometry(geometry, o, lofted, female), mat = outfitMaterial(cast.pose, this.slot, map, cast.print(o.print), o);
    mat.userData.show.value = this.show;
    if (!this.mesh) { this.hang(new THREE.Mesh(geo, mat)); return; }
    this.mesh.geometry.dispose(); this.mesh.material.dispose();
    this.mesh.geometry = geo; this.mesh.material = mat;
  }

  /** Put the extras on or take them off: { skis, poles, splint, pack } */
  wear(extras) { for (const k in extras) this.show[EXTRAS[k]] = extras[k] ? 1 : 0; return this; }

  /** Talking, listening or idling while standing (js/person-clips.js) */
  mood(name) { if (this.clips && this.moodNow !== name) { this.moodNow = name; this.rig.setClips(this.clips[name](!!this.rig.female)); } }

  /** Stand at (x, z), facing yaw, at once */
  place(x, z, yaw, ground) {
    this.x = x; this.z = z; this.yaw = yaw; this.speed = 0;
    this.rig.reset(x, z, yaw, ground);
    return this;
  }

  /** A frame of standing or being moved to (x, z): the gait follows by itself */
  step(dt, x, z, yaw, ground) {
    firstSteps(this.rig, Math.hypot(x - this.x, z - this.z) / Math.max(dt, 1e-3), dt);
    this.x = x; this.z = z; this.yaw = yaw;
    this.rig.update(dt, x, z, yaw, ground); this.grips = false;
    // (swung round with the end of a stretcher faster than the steps follow: the foot behind is dragged along on its toes
    // rather than the leg stretched)
    const { rig } = this, most = 0.76 * rig.s;
    for (const f of rig.feet) {
      const dx = f.ax - x, dz = f.az - z, d = Math.hypot(dx, dz);
      if (f.swing || d <= most) continue;
      const k = most / d - 1;
      f.px += dx * k; f.pz += dz * k; f.ax += dx * k; f.az += dz * k;
    }
  }

  /** A frame of walking to (x, z), `most` m/s at most, slowing down to stop there and turn to `yaw`; what is left of the way (m) */
  walk(dt, x, z, most, yaw, ground) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz);
    const want = Math.min(most, d * 3.2 + (d > 0.02 ? 0.15 : 0));
    this.speed += Math.max(-8 * dt, Math.min(7 * dt, want - this.speed));
    const go = Math.min(d, this.speed * dt);
    const nx = d > 1e-4 ? this.x + (dx / d) * go : x, nz = d > 1e-4 ? this.z + (dz / d) * go : z;
    this.step(dt, nx, nz, d > 0.35 ? Math.atan2(dx, dz) : yaw, ground);
    return d - go;
  }

  /** After the pose: the head turned to `target` (world; null: back to the pose), as far as a neck goes */
  look(dt, target, w = 1) {
    const { rig } = this, a = rig.pose, s = rig.s, j = rig.bind, c = B.CHEST * 8, h = B.HEAD * 8;
    _qc.set(a[c], a[c + 1], a[c + 2], a[c + 3]);
    _v.copy(j[B.HEAD]).applyQuaternion(_qh.set(a[h], a[h + 1], a[h + 2], a[h + 3])).multiplyScalar(s).add(_w.set(a[h + 4], a[h + 5], a[h + 6]));
    let yaw = 0, pitch = 0, want = 0;
    if (target) {
      _d.set(target.x - _v.x, target.y - _v.y - 0.15 * s, target.z - _v.z).applyQuaternion(_q.copy(_qc).invert());
      yaw = Math.atan2(_d.x, _d.z); pitch = -Math.atan2(_d.y, Math.hypot(_d.x, _d.z));
      want = Math.abs(yaw) < 2.4 ? w : 0;
    }
    const e = 1 - Math.exp(-dt * 5);
    this.lookW += (want - this.lookW) * e;
    this.lookYaw += (Math.max(-1.15, Math.min(1.15, yaw)) - this.lookYaw) * e;
    this.lookPitch += (Math.max(-0.7, Math.min(0.6, pitch)) - this.lookPitch) * e;
    rig.look = this.lookW; // (js/character/supple.js: not on the way then)
    if (this.lookW < 0.01) return;
    rig.writeBone(B.HEAD, _qh.slerp(_qa.copy(_qc).multiply(turn(_q, [this.lookPitch, this.lookYaw, 0])), this.lookW), _v);
  }

  /** Where a palm is (world) */
  palm(i, out = new THREE.Vector3()) {
    const a = this.rig.pose, o = ARM[i][1] * 8, s = this.rig.s, f = this.rig.bind[ARM[i][1]], side = SIDES[i];
    const L = 0.255 + PALM;
    return out.set(f.x + side * Math.sin(ARM_BIND) * L, f.y - Math.cos(ARM_BIND) * L, f.z).applyQuaternion(_q.set(a[o], a[o + 1], a[o + 2], a[o + 3])).multiplyScalar(s).add(_v.set(a[o + 4], a[o + 5], a[o + 6]));
  }
}

/** The people of one run: add() each, pose the ones about, then flush() once a frame. Goes with the run's group. */
export class Cast {
  constructor(run, max) {
    this.group = run.group;
    this.passersBy = false; // (true: they are about anyway, a mission's lines are not theirs)
    this.pose = poseBuffer(max * STRIDE);
    this.people = [];
    this.prints = new Map();
    this.blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    this.blank.needsUpdate = true;
    this.gone = false;
    run.cleanups.push(() => { this.gone = true; this.blank.dispose(); for (const t of this.prints.values()) t.dispose(); this.pose.value.dispose(); for (const f of this.people) f.body?.release(); });
  }

  print(name) {
    if (!name) return this.blank;
    if (!this.prints.has(name)) this.prints.set(name, printTexture(name));
    return this.prints.get(name);
  }

  add(o) { const f = new Figure(this, this.people.length, o); this.people.push(f); return f; }

  flush() {
    speakerOf(this.people, { named: this.passersBy });
    const array = this.pose.value.array, now = performance.now(), dt = Math.min(0.1, (now - (this.last ?? now)) / 1000);
    this.last = now;
    let any = false;
    for (const f of this.people) {
      f.mesh.visible = f.shown || f.warm > 0;
      if (f.body && f.mesh.visible) f.flesh(dt);
      if (f.warm > 0) f.warm--;
      if (!f.shown) { if (f.warm > 0) array.fill(0, f.slot * STRIDE * 4, (f.slot + 1) * STRIDE * 4); continue; }
      array.set(f.rig.pose, f.slot * STRIDE * 4);
      any = true;
    }
    if (!any) return;
    this.pose.value.clearUpdateRanges();
    this.pose.value.addUpdateRange(0, this.people.length * STRIDE * 4);
    this.pose.value.needsUpdate = true;
  }
}

/**
 * Many in one outfit, each in their own colours: one instanced draw. `model`: a converted figure (js/person-models.js),
 * null the lofted body; with the new people (js/character/baked.js) one of theirs of the same sex and size, in the wardrobe's
 * clothes. begin(), add() each, end() once a frame. The caller disposes nothing: it lives as long as the game.
 */
export class DressedCrowd {
  constructor(group, max, { model = null, outfit, print = false }) {
    const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), o = OUTFITS[outfit];
    blank.needsUpdate = true;
    this.max = max; this.count = 0;
    this.pose = poseBuffer(max * CROWD_STRIDE);
    this.scale = model?.scale || 1; this.female = !!model?.female;
    const picture = print && o.print ? printTexture(o.print) : null, lib = bodies();
    const anew = (l) => { const body = crowdBody(l, outfit, o, { female: this.female }); return [body.geometry, crowdMaterial(l, body, o, this.pose, CROWD_STRIDE, picture)]; };
    this.mesh = new THREE.Mesh(...(lib ? anew(lib) : [dressGeometry(model ? model.geometry : buildPersonGeometry(1), o, !model, this.female), outfitMaterial(this.pose, 0, model ? model.map : blank, picture || blank, o, true)]));
    if (!lib) whenPeople(() => {
      const was = this.mesh, [geometry, material] = anew(bodies());
      material.userData.lit.value = was.material.userData.lit.value;
      was.geometry.dispose(); was.material.dispose(); was.geometry = geometry; was.material = material;
    });
    this.mesh.name = `Dressed ${outfit}s`;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.count = 1; // (one, degenerate, so that the pipelines are made before anyone is seen)
    this.warm = 3;
    group.add(this.mesh);
  }

  begin() { this.count = 0; }

  /** `rig` as it stands; colours as 0xRRGGBB: { jacket, second (the jacket below `split` m), split, pants, accent }, board: on a snowboard, bare: on foot, neither; poles: 0 both of them in the left hand, 1 in the right;
   *  `way`: where the poles go from the hands (two unit vectors, the world's), without it along the forearms */
  add(rig, { jacket, second = jacket, split = 0, pants, accent, board = false, bare = false, poles = -1 }, way = null) {
    if (this.count >= this.max) return false;
    const a = this.pose.value.array, o = this.count++ * CROWD_STRIDE * 4, k = o + (STRIDE - 1) * 4;
    a.set(rig.pose, o);
    a[k] = jacket; a[k + 1] = pants; a[k + 2] = accent; a[k + 3] = bare ? 2 : board ? 1 : poles >= 0 ? 3 + poles : 0;
    a[k + 4] = second; a[k + 5] = split; a[k + 6] = way ? packedWay(way[0]) : 0; a[k + 7] = way ? packedWay(way[1]) : 0;
    return true;
  }

  end() {
    if (this.warm > 0) this.warm--;
    this.mesh.count = Math.max(1, this.count);
    this.mesh.visible = this.count > 0 || this.warm > 0;
    if (!this.count) return;
    this.pose.value.clearUpdateRanges();
    this.pose.value.addUpdateRange(0, this.count * CROWD_STRIDE * 4);
    this.pose.value.needsUpdate = true;
  }
}

/**
 * The lofted body in an outfit, frozen in a pose at the origin facing `yaw`: a plain geometry for an instanced crowd
 * whose figures do not move by themselves (js/winter-sports.js). `kinds`: which of the gear that comes and goes is on:
 * 'skis', 'poles', 'board'. Returns the corners (no index) { count, position, normal, role: one a corner, side: of a
 * pole +1 left, -1 right, along: 0 at the hand, 1 at its tip }; the roles: 0 the jacket, 1 the trousers, 2 the accent,
 * 3 skin, 4 dark, 5 metal, 6 the goggles' lens. With the new people (js/character/baked.js) the body is one of theirs, a
 * `woman`'s or a man's, `far`: the coarsest of them; whoever builds before they are there asks whenPeople() to build again
 */
export function bakeFigure(outfit, pose, { yaw = 0, kinds = [], detail = 1, low = false, woman = false, far = false, lib = bodies() } = {}) {
  const o = OUTFITS[outfit], poser = new Poser({ female: !!lib && woman }), rig = poser.rig;
  poser.strike(pose, 0, 0, 0, new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  const body = lib ? frozenBody(lib, outfit, o, rig.pose, { female: woman, low, level: far ? 3 : 2, board: kinds.includes('board') }) : null;
  const d = body ? dressArrays(NOTHING, {}, false, woman, low, { head: body.head, gear: body.rest }) : dressArrays(buildPersonGeometry(detail), o, true, false, low);
  const on = new Set([0, ALWAYS]);
  if (kinds.includes('skis')) on.add(SKIS);
  if (kinds.includes('poles')) on.add(POLES);
  if (kinds.includes('board')) on.add(BOARD);
  // the role of every vertex
  const role = new Uint8Array(d.total), side = new Int8Array(d.total), along = new Float32Array(d.total);
  for (let i = 0; i < d.own; i++) {
    const y = d.pos[i * 3 + 1], id = d.skin[i * 4 + 3];
    role[i] = d.zone[i * 4] ? (d.tint[i * 4 + 3] || y > (o.hem ?? 0.9) ? 0 : 1) : d.zone[i * 4 + 1] || d.zone[i * 4 + 2] || id >= 6 ? 4 : 3;
  }
  let v = d.own;
  for (const g of d.gear) {
    const m = g.count, r = g.hex === JACKET ? 0 : g.hex === ACCENT ? 2 : g.hex === METAL ? 5 : g.hex === LENS ? 6 : g.kind !== ALWAYS && g.hex === STRAP ? 2 : 4; // (a binding goes with its ski or board)
    for (let i = v; i < v + m; i++) {
      role[i] = r;
      if (g.kind === POLES) { side[i] = g.bone === B.FOREARM_L ? 1 : -1; along[i] = Math.max(0.002, clamp01((0.09 - d.pos[i * 3 + 2]) / 1.11)); }
    }
    v += m;
  }
  const out = { position: [], normal: [], role: [], side: [], along: [], count: 0 }, a = rig.pose;
  if (body) Object.assign(out, { position: body.position, normal: body.normal, role: body.role, side: body.role.map(() => 0), along: body.role.map(() => 0), count: body.count });
  const at = (q, b) => q.set(a[b * 8], a[b * 8 + 1], a[b * 8 + 2], a[b * 8 + 3]), off = (t, b) => t.set(a[b * 8 + 4], a[b * 8 + 5], a[b * 8 + 6]);
  for (let c = 0; c < d.corners; c += 3) {
    const tri = [d.index[c], d.index[c + 1], d.index[c + 2]];
    if (!on.has(d.zone[tri[0] * 4 + 3])) continue;
    // (one role a triangle, so that no colour bleeds into the next: what two of its corners say, else the first; the
    // jacket's hem along a ring of the body)
    const rr = tri.map((i) => role[i]), body = tri.every((i) => d.zone[i * 4] && !d.tint[i * 4 + 3]);
    const one = body ? (Math.min(...tri.map((i) => d.pos[i * 3 + 1])) > (o.hem ?? 0.9) - 0.012 ? 0 : 1) : rr[1] === rr[2] ? rr[1] : rr[0];
    for (const i of tri) {
      const [ba, bb, w] = [d.skin[i * 4], d.skin[i * 4 + 1], d.skin[i * 4 + 2]];
      _a1.set(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2]); _b1.copy(_a1);
      _a1.applyQuaternion(at(_qa, ba)).add(off(_v, ba)); _b1.applyQuaternion(at(_qb, bb)).add(off(_v, bb));
      _a1.lerp(_b1, w);
      out.position.push(_a1.x, _a1.y, _a1.z);
      _a1.set(d.nor[i * 3], d.nor[i * 3 + 1], d.nor[i * 3 + 2]); _b1.copy(_a1);
      _a1.applyQuaternion(_qa).lerp(_b1.applyQuaternion(_qb), w).normalize();
      out.normal.push(_a1.x, _a1.y, _a1.z);
      out.role.push(one); out.side.push(side[i]); out.along.push(along[i]); out.count++;
    }
  }
  return out;
}
const _a1 = new THREE.Vector3(), _b1 = new THREE.Vector3();

/** The quaternion of someone facing `yaw` on the ground at (x, z): upright (tilt 0) or lying with the slope (tilt 1); `ground(owner, x, z)` as the rig takes it */
export function groundFrame(x, z, yaw, ground, tilt = 0, out = new THREE.Quaternion()) {
  out.setFromAxisAngle(UP, yaw);
  if (!tilt) return out;
  const d = 0.5;
  _v.set(ground(null, x - d, z) - ground(null, x + d, z), 2 * d, ground(null, x, z - d) - ground(null, x, z + d)).normalize();
  return out.premultiply(_q.setFromUnitVectors(UP, _v.lerp(UP, 1 - tilt).normalize()));
}

/** Waving with a raised arm: where the hand is (world), for Figure.reach; `t` s, facing yaw at (x, y, z) */
export function waveTarget(out, f, y, t, i = 1) {
  const side = SIDES[i], s = f.rig.s, a = Math.sin(t * 6.2), rx = Math.cos(f.rig.yaw), rz = -Math.sin(f.rig.yaw), fx = Math.sin(f.rig.yaw), fz = Math.cos(f.rig.yaw);
  const l = side * (0.3 + 0.2 * a) * s, h = (1.93 - 0.05 * Math.abs(a)) * s, d = 0.12 * s;
  return out.set(f.x + rx * l + fx * d, y + h, f.z + rz * l + fz * d);
}
/** ... and its elbow's direction */
export const waveElbow = (out, f, i = 1) => out.set(Math.cos(f.rig.yaw) * SIDES[i], -0.1, -Math.sin(f.rig.yaw) * SIDES[i]);

// --- The bedding -------------------------------------------------------------------------------------------------------------
// Along the figure's lying frame (the feet at +z, the pelvis over the origin): how high a body lies over its bed and how
// wide it is, the arms along the sides (POSES.bed)
const BODY = [[-0.36, 0.315, 0.275], [-0.2, 0.315, 0.29], [0, 0.33, 0.295], [0.12, 0.315, 0.28], [0.3, 0.3, 0.215], [0.5, 0.25, 0.19], [0.7, 0.21, 0.175], [0.8, 0.25, 0.17], [0.86, 0.33, 0.165], [0.94, 0.345, 0.16], [1.01, 0.23, 0.15], [1.05, 0.012, 0.14]];
const bodyAt = (z) => {
  let i = 1;
  while (i < BODY.length - 1 && BODY[i][0] < z) i++;
  const [z0, h0, w0] = BODY[i - 1], [z1, h1, w1] = BODY[i], k = clamp01((z - z0) / (z1 - z0));
  return [h0 + (h1 - h0) * k, w0 + (w1 - w0) * k];
};
/**
 * The blanket over someone lying as POSES.bed lies, with its straps: { blanket, straps } geometries. `half`: half the
 * bed's width (m, or a function of z), `bed(z)`: its height there, `hang`: how far the blanket falls over the edge (0: tucked in; m, or a function of z), `straps`: where they cross
 */
export function bedding({ half = 0.29, bed = () => 0, hang = 0.1, colour = 0xf2c400, turned = 0xf3f1ea, strap = 0x1b1d22, straps = [-0.12, 0.3, 0.72], size = 1 } = {}) {
  const NU = 22, NZ = 34, z0 = BODY[0][0], z1 = BODY[BODY.length - 1][0];
  const wide = typeof half === 'function' ? half : () => half, fall = typeof hang === 'function' ? hang : () => hang;
  const surface = (u, z, off) => {
    const [h, w] = bodyAt(z), over = Math.max(0, Math.abs(u) - 0.8) / 0.2, x = Math.sign(u) * Math.min(1, Math.abs(u) / 0.8) * wide(z * size) / size * 0.995;
    const t = Math.min(1, Math.abs(x) / (w + 0.012)), folds = 0.004 * Math.sin(z * 31 + x * 17) + 0.003 * Math.sin(z * 13 - x * 41);
    const y = (h + 0.012) * Math.max(0, 1 - t ** 2.7) ** 0.5 + 0.01 + folds * (t < 1 ? 1 : 0.3);
    return [x + Math.sign(u) * Math.sin(over * 1.4) * 0.02 * (hang && typeof hang !== 'function' ? 1 : 0) + Math.sign(u) * off * (over > 0 ? 1 : 0), bed(z * size) / size + y - over * fall(z * size) + off, z];
  };
  const sheet = (zs, off, nu) => {
    const pos = [], idx = [];
    zs.forEach((z, i) => {
      for (let k = 0; k <= nu; k++) pos.push(...surface((k / nu) * 2 - 1, z, off));
      if (i) for (let k = 0; k < nu; k++) { const a = (i - 1) * (nu + 1) + k, b = i * (nu + 1) + k; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g.scale(size, size, size);
  };
  const row = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  const parts = [painted(sheet(row(z0, z1, NZ), 0, NU), colour), painted(sheet(row(z0 - 0.012, z0 + 0.085, 3), 0.006, NU), turned)];
  const bands = straps.map((z) => painted(sheet(row(z - 0.026, z + 0.026, 1), 0.01, NU), strap)).concat(straps.map((z) => { const [x, y] = surface(0.12, z, 0.02); return painted(new THREE.BoxGeometry(0.06, 0.016, 0.062).translate(x * size, y * size, z * size), 0xc9ced3); }));
  const out = { blanket: mergeGeometries(parts), straps: mergeGeometries(bands), foot: z1 * size };
  for (const g of parts.concat(bands)) g.dispose();
  return out;
}

export const headingTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const turnTowards = (a, b, most) => wrap(a + Math.max(-most, Math.min(most, wrap(b - a))));
/** Fewer different figures on a phone: each is a texture of its own */
export const fewer = () => !!QUALITY.mobile;
// (what js/stop-people.js makes its travellers' clothes and its people of)
export { ACCENT, Figure, JACKET, B as BONES, part, boxOf, rod, rings, shell, belt, headBand, tourPack, neckRing, beanie, skiBoots, pack, tagged };
