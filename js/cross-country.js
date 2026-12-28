import * as THREE from 'three/webgpu';
import { Fn, float, int, vec2, vec3, color, attribute, instanceIndex, varying, sin, abs, fract, mix, clamp, step, smoothstep, max, normalize } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PERSON_BONES as BONE, buildPersonGeometry, createPersonMaterial, PersonRig, poseBuffer } from './pedestrians.js';
import { ownCrowd, peopleCrowd } from './character/street.js';
import { NordicBody, nordicBinding } from './character/nordic.js';
import { LOIPEN } from './loipe-paths.js';
import { LAYOUT } from './loipen.js';
import { trailHeight } from './drawn-ground.js';
import { winter } from './season.js';
import { QUALITY, LIVE } from './quality.js';
import {
  CLASSIC, TECH, createSkiNetwork, createSkier, skierPosition, advanceSkier, giveWay, keepApart, nearbyStretches, spawnSkier,
  chooseTechnique, paceOnGrade
} from './cross-country-routes.js';
import { worldReady } from './world-ready.js';
import { HALT_FOR, pathFrame, speedToStop } from './ski-avoid.js';
import { Victim } from './ski-victim.js';
import { clockJumped } from './winter-sports.js';

// Cross-country skiers on the Loipen in winter (js/loipen.js draws the trails; js/cross-country-routes.js runs the
// traffic): classic skiers in the tracks (diagonal stride, double poling on the flat, a tuck downhill) and skaters on the
// skating lane (V2 1:1 and 2:1 with the skis in a V, pushing off sideways on the inner edge). The pedestrians' skinned
// body (js/pedestrians.js) in tight, bright race suits with a beanie or headband, on narrow skis with long poles: one
// instanced draw per body level of detail, one for all skis, one for all poles. Only around the camera (~450 m) and only
// in winter; the poses are worked out for the skiers in view.

const MAX = QUALITY.crossCountrySkiers; // skiers at most (48; 16 on the mobile profile, js/quality.js)
const RADIUS = 450; // m around the camera
const PER_METRE = 1 / 70; // skiers per metre of trail nearby (fewer where there is little trail)
const NEAR_LOD = 32; // m: the detailed body inside
const POLE_DRAW = 110; // m: poles (and skis, a little farther) drawn inside
const SKI_DRAW = 180;
const LIFT = 0.15; // the groomed trail lies 0.16 m above the terrain (loipen.js): the skis sit just in it
const SKI_THICK = 0.025;

// ---------------------------------------------------------------------------------------------------------------------
// Look: bright race suits and tights, gloves, boots, a beanie or a headband (with a ponytail), sunglasses on some
// ---------------------------------------------------------------------------------------------------------------------
const SUIT = [0xd3202a, 0x1d5bc4, 0xf2c014, 0x13a07a, 0xea5b0c, 0x7a2fc0, 0x15171c, 0xe2407a, 0x0aa0cc, 0xf1f1ea, 0x9bd21f];
const ACCENT = [0x15171c, 0xf3f3ee, 0xf2c014, 0xd3202a, 0x1d5bc4, 0x9bd21f, 0xff7a1a];
const TIGHTS = [0x121318, 0x1b2232, 0x26262b, 0x2b1f3a];
const HAT = [0xd3202a, 0x15171c, 0xf3f3ee, 0x1d5bc4, 0xf2c014, 0xe2407a, 0x13a07a, 0x7d8a99];
const SKIN = [0xe0ab88, 0xc68863, 0xd9a077, 0xa96f4c, 0xeab995];
const HAIR = [0x1a1512, 0x3a2a1a, 0x6b4a2a, 0x8f6d43, 0xb48c58, 0x2a2624];
const SKI_COLORS = [0xf2f2ee, 0xd3202a, 0x15171c, 0x1d5bc4, 0xf2c014, 0x13a07a, 0xea5b0c];
const POLE_COLORS = [0x15171c, 0x2b2d33, 0xd3202a, 0xf2f2ee, 0x1d5bc4];

function palette(hex, t) {
  let acc = color(hex[0]);
  for (let i = 1; i < hex.length; i++) acc = mix(acc, color(hex[i]), step(float(i), t.mul(hex.length)));
  return acc;
}

// The body's skinning (createPersonMaterial's vertex stage) with the skier's clothes instead of the city clothes.
// info: (seed, female, girth, hair): hair < 0.4 wears a beanie (over the hair shell), else a headband
function createSkierMaterial(pose, stride) {
  const mat = createPersonMaterial(pose);
  const info = varying(pose.element(int(instanceIndex).mul(stride).add(stride - 1)), 'vSkierInfo');
  const lane = (salt) => fract(sin(info.x.add(salt).mul(12.9898)).mul(43758.5453));
  const isPart = (p, id) => step(abs(p.sub(id)), 0.25);
  // the kit's own geometry (withKit), each piece only on those who have it: folded into a point on the others
  const raw = pose.element(int(instanceIndex).mul(stride).add(stride - 1)), body = mat.positionNode;
  const has = (salt) => fract(sin(raw.x.add(salt).mul(12.9898)).mul(43758.5453));
  mat.positionNode = Fn(() => {
    const part = attribute('skin', 'vec4').w;
    const missing = isPart(part, KIT.GLASSES).mul(step(has(37), 0.5)).add(isPart(part, KIT.POMPOM).mul(max(step(0.4, raw.w), step(has(47), 0.45))))
      .add(step(KIT.BELT - 0.25, part).mul(step(has(43), 0.62)));
    return mix(body, vec3(0, -1000, 0), clamp(missing, 0, 1));
  })();
  mat.colorNode = Fn(() => {
    const part = attribute('skin', 'vec4').w;
    const q = attribute('position', 'vec3');
    const along = attribute('extra', 'vec3').z;
    const suit = palette(SUIT, lane(3)).toVar();
    const accent = palette(ACCENT, lane(7)).toVar();
    const onePiece = step(lane(11), 0.35); // race suit: the legs in the suit's colours too
    const tights = mix(palette(TIGHTS, lane(13)), suit, onePiece);
    const skin = palette(SKIN, lane(17));
    const hair = palette(HAIR, lane(19));
    const hat = palette(HAT, lane(23));
    const gloves = mix(color(0x111216), accent, step(0.6, lane(29)));
    const beanie = step(info.w, 0.4);

    // Torso: suit with accent side panels and a chest band, a zip, tights below the waist, the neck bare
    const side = smoothstep(0.115, 0.125, abs(q.x));
    const band = smoothstep(0.006, 0.0, abs(q.y.sub(1.27)).sub(0.018)).mul(step(0.5, lane(31)));
    const zip = smoothstep(0.005, 0.002, abs(q.x)).mul(step(0.03, q.z)).mul(step(1.3, q.y));
    // creases where the cloth bends, seams round the shoulders and down the sides
    const crease = (at, width, turn) => sin(at.mul(170).add(turn.mul(60)).add(sin(turn.mul(45)).mul(1.6))).mul(0.5).add(0.5).mul(smoothstep(width, 0, abs(at))).mul(0.13);
    const patch = smoothstep(0.022, 0.02, abs(q.x.sub(0.066))).mul(smoothstep(0.0085, 0.007, abs(q.y.sub(1.298)))).mul(step(0.03, q.z)).mul(step(0.4, lane(53)));
    const seam = max(smoothstep(0.0035, 0.0015, abs(abs(q.x).sub(0.121))), smoothstep(0.004, 0.002, abs(q.y.add(abs(q.x).mul(0.35)).sub(1.356))).mul(step(0.55, lane(41))));
    const top = mix(mix(suit, accent, max(side.mul(0.85), band)), color(0x202226), zip.mul(0.8));
    // (the shoulders in the second colour on some, a drinks belt round the waist on some)
    const yoke = smoothstep(1.352, 1.36, q.y.add(abs(q.x).mul(0.35))).mul(step(0.55, lane(41)));
    const belt = smoothstep(0.03, 0.026, abs(q.y.sub(1.03))).mul(step(0.62, lane(43)));
    const waist = smoothstep(0.985, 0.995, q.y);
    const neck = smoothstep(1.495, 1.505, q.y);
    const worn = mix(mix(mix(top, accent, yoke), color(0x202226), zip.mul(yoke).mul(0.8)), color(0xf4f4f0), patch).mul(float(1).sub(seam.mul(0.4)).sub(crease(q.y.sub(1.09), 0.09, q.x)));
    const torso = mix(mix(mix(tights, worn, waist), color(0x17181c), belt), skin, neck);
    // Sleeves: accent cuffs; legs: an accent stripe down the outside on the race suits
    const rings = step(0.45, lane(59)).mul(max(smoothstep(0.012, 0.009, abs(along.sub(0.2))), smoothstep(0.012, 0.009, abs(along.sub(0.25)))));
    const sleeve = mix(suit, accent, max(smoothstep(0.88, 0.9, along), rings)).mul(float(1).sub(crease(along.sub(0.5), 0.13, q.z)).sub(smoothstep(0.008, 0.003, abs(along.sub(0.885))).mul(0.35)));
    const outer = smoothstep(0.035, 0.045, abs(q.x).sub(0.09)).mul(onePiece);
    const shin = smoothstep(0.0035, 0.002, abs(abs(q.x).sub(0.128))).mul(step(q.y, 0.42)); // (a reflecting line down the calves)
    const legs = mix(mix(tights, accent, outer), color(0xb9bec4), shin).mul(float(1).sub(crease(q.y.sub(0.49), 0.08, q.x)).sub(crease(q.y.sub(0.15), 0.05, q.z)));
    // Boots: dark or white, an accent cuff with its strap, the lace cover's zip, grey soles
    const upper = mix(color(0x16171b), color(0xdcdcd6), step(0.68, lane(61)));
    const strap = smoothstep(0.009, 0.007, abs(q.y.sub(0.098))), cover = smoothstep(0.004, 0.002, abs(abs(q.x).sub(0.095))).mul(step(0.03, q.z)).mul(step(0.03, q.y));
    const boots = mix(mix(mix(upper, accent, smoothstep(0.11, 0.12, q.y)), color(0x2a2c31), max(strap, cover.mul(0.8))), color(0x55575c), smoothstep(0.022, 0.015, q.y));
    // Head: face, sunglasses on some, beanie below the hairline or a headband round the forehead
    const hd = normalize(vec2(q.x, q.z.add(0.01)));
    const front = smoothstep(0.05, 0.075, q.z);
    const glasses = smoothstep(0.012, 0.008, abs(q.y.sub(1.628))).mul(smoothstep(0.075, 0.06, abs(q.x))).mul(front).mul(step(0.5, lane(37)));
    const hairline = hd.y.mul(0.055).add(1.62);
    const capLine = hairline.sub(0.018);
    const headband = smoothstep(0.022, 0.016, abs(q.y.sub(hd.y.mul(0.045).add(1.618)))).mul(float(1).sub(beanie));
    // Face: eyes with their whites, brows, nostrils, lips, cheeks red from the cold, stubble on some men
    const ex = abs(abs(q.x).sub(0.031)), ey = q.y.sub(1.627);
    const white = smoothstep(1, 0.75, ex.div(0.0125).pow(2).add(ey.div(0.0052).pow(2))).mul(front);
    const iris = smoothstep(0.0052, 0.004, vec2(ex, ey).length()).mul(front);
    const lid = smoothstep(0.0145, 0.011, ex).mul(smoothstep(0.002, 0.0008, abs(ey.sub(0.0052).add(ex.mul(ex).mul(22))))).mul(front);
    const brow = smoothstep(0.017, 0.011, ex).mul(smoothstep(0.0038, 0.0018, abs(ey.sub(0.0185).add(ex.mul(ex).mul(18))))).mul(front);
    const lips = smoothstep(0.023, 0.015, abs(q.x)).mul(smoothstep(0.0062, 0.0035, abs(q.y.sub(1.5495)))).mul(front);
    const lipLine = smoothstep(0.022, 0.017, abs(q.x)).mul(smoothstep(0.0014, 0.0006, abs(q.y.sub(1.5495)))).mul(front);
    const nostril = smoothstep(0.0035, 0.002, vec2(abs(q.x).sub(0.0075), q.y.sub(1.5795)).length()).mul(front);
    const cheek = smoothstep(0.026, 0.006, vec2(abs(q.x).sub(0.045), q.y.sub(1.59)).length()).mul(smoothstep(0.03, 0.06, q.z)).add(smoothstep(0.018, 0.005, vec2(q.x, q.y.sub(1.588)).length()).mul(front).mul(0.8));
    const stubble = float(1).sub(info.y).mul(step(0.6, lane(67))).mul(smoothstep(1.572, 1.55, q.y)).mul(smoothstep(0, 0.04, q.z)).mul(smoothstep(1.49, 1.515, q.y));
    const eyeColour = palette([0x3a2415, 0x2c4a66, 0x4a5a34, 0x20160f], lane(71));
    const flesh = mix(mix(skin, skin.mul(vec3(1.12, 0.62, 0.58)), clamp(cheek, 0, 1).mul(0.5)), hair, stubble.mul(0.2)).toVar();
    flesh.assign(mix(flesh, skin.mul(vec3(1.0, 0.5, 0.47)), lips.mul(0.75)));
    flesh.assign(mix(flesh, color(0xd9d6cf), white));
    flesh.assign(mix(flesh, eyeColour.mul(0.5), iris));
    flesh.assign(mix(flesh, hair.mul(0.5), max(max(lid.mul(0.85), brow.mul(0.8)), nostril.mul(0.5))));
    flesh.assign(flesh.mul(float(1).sub(lipLine.mul(0.5))));
    const face = mix(flesh, color(0x0c0d10), glasses);
    const hairOrHat = mix(hair, hat, beanie);
    const head = mix(mix(face, hairOrHat, smoothstep(capLine.sub(0.004), capLine.add(0.004), q.y).mul(beanie).add(
      smoothstep(hairline.sub(0.004), hairline.add(0.004), q.y).mul(float(1).sub(beanie)))), accent, headband);
    // The beanie's turned-up rim and ribs; the headband over the hair
    const rib = smoothstep(0.3, 0.5, abs(fract(hd.x.mul(18)).sub(0.5))).mul(0.12).add(smoothstep(0.3, 0.5, abs(fract(q.y.mul(130)).sub(0.5))).mul(0.06));
    const jacquard = step(0.4, lane(73)).mul(smoothstep(0.0085, 0.007, abs(q.y.sub(capLine).sub(0.058).add(abs(fract(hd.x.mul(5)).sub(0.5)).sub(0.25).mul(0.022))))); // (a zigzag round the cap)
    const rim = smoothstep(capLine.add(0.035), capLine.add(0.03), q.y);
    const shell = mix(mix(hair, accent, headband), mix(hat, accent, jacquard).mul(float(1).sub(rib).sub(rim.mul(0.15))), beanie);
    const longHair = hair;
    // The kit: mirrored glasses in a frame, the pompom, the suit's collar, the belt with its bottle
    const frame = max(step(1.6505, q.y), step(0.079, abs(q.x)));
    const lens = mix(mix(palette([0x1b1d24, 0x7a2a12, 0x123f66, 0x5a4a10], lane(79)), color(0x9fb6c8), smoothstep(1.61, 1.66, q.y).mul(0.45)), mix(color(0x111216), accent, step(0.5, lane(83))), frame);
    const wool = mix(hat, accent, step(0.5, lane(89))).mul(sin(q.x.mul(420)).mul(sin(q.y.mul(390))).mul(0.16).add(0.92));
    const collar = mix(accent, suit, step(0.5, lane(97))).mul(float(1).sub(smoothstep(0.005, 0.002, abs(q.x)).mul(step(0, q.z)).mul(0.7)));
    const bottle = mix(mix(accent, color(0xe9e9e4), step(q.y, 1.075)), color(0x17181c), smoothstep(-0.128, -0.122, q.z));
    const dressed = mix(mix(mix(mix(mix(mix(mix(torso, legs, isPart(part, 1)), boots, isPart(part, 2)), sleeve, isPart(part, 3)),
      gloves, isPart(part, 4)), head, isPart(part, 5)), shell, isPart(part, 6)), longHair, isPart(part, 7));
    return mix(mix(mix(mix(dressed, lens, isPart(part, KIT.GLASSES)), wool, isPart(part, KIT.POMPOM)), collar, isPart(part, KIT.COLLAR)), bottle, isPart(part, KIT.BELT));
  })();
  mat.roughnessNode = Fn(() => {
    const part = attribute('skin', 'vec4').w;
    // lycra has a sheen; skin, hair and knitwear are matt
    return mix(mix(float(0.42), float(0.75), max(isPart(part, 5), step(5.5, part))), float(0.12), isPart(part, KIT.GLASSES));
  })();
  return mat;
}

// What the near body wears on top (part ids of its own, coloured and shown or not by createSkierMaterial): sports glasses round
// the face, a pompom on the beanie, the suit's collar, a belt with a drinking bottle. Every point moves with the body's own next to it
const KIT = { GLASSES: 10, POMPOM: 11, COLLAR: 12, BELT: 13 };
function withKit(geometry) {
  const A = geometry.attributes, P = A.position, W = A.skin, pos = [], nor = [], part = [], index = [];
  const add = (x, y, z, nx, ny, nz, id) => { const l = Math.hypot(nx, ny, nz) || 1; pos.push(x, y, z); nor.push(nx / l, ny / l, nz / l); part.push(id); return part.length - 1; };
  // rows of points joined to a sheet (facing outwards when a row runs from the left over the front to the right, and the rows downwards)
  const sheet = (rows, closed) => { for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k < rows[r].length - (closed ? 0 : 1); k++) { const j = (k + 1) % rows[r].length, a = rows[r][k], b = rows[r][j], c = rows[r + 1][j], d = rows[r + 1][k]; index.push(a, b, c, a, c, d); } };
  // how far out the torso reaches at height y in the direction a (0 the left, a quarter ahead)
  const reach = (a, y) => {
    let best = 0, sum = 0;
    for (let i = 0; i < P.count; i++) {
      if (Math.round(W.getW(i)) !== 0) continue;
      const dy = Math.abs(P.getY(i) - y), x = P.getX(i), z = P.getZ(i), q = Math.hypot(x, z);
      if (dy > 0.05 || q < 0.02) continue;
      const turn = Math.acos(Math.max(-1, Math.min(1, (x * Math.cos(a) + z * Math.sin(a)) / q))), w = Math.exp(-((dy / 0.012) ** 2) - (turn / 0.16) ** 2);
      best += w * q; sum += w;
    }
    return sum > 1e-9 ? best / sum : 0.1;
  };
  // Glasses: one curved lens, cut out over the nose, its temples back to the ears
  const arc = Array.from({ length: 25 }, (_, k) => -1.75 + (k / 24) * 3.5);
  sheet([1, 0.5, 0].map((v) => arc.map((a) => {
    const back = Math.max(0, Math.abs(a) - 1.05) / 0.7, nose = Math.exp(-((Math.sin(a) * 0.092 / 0.013) ** 2));
    const lo = 1.604 + 0.018 * nose + 0.03 * Math.min(1, back * 2.2), hi = 1.6555 - 0.011 * Math.min(1, back * 2.2), bulge = 0.004 * Math.sin(Math.PI * v);
    return add(-Math.sin(a) * (0.0915 + bulge), lerp(lo, hi, v), -0.008 + Math.cos(a) * (0.108 + bulge), -Math.sin(a), 0.15 * (v - 0.5), Math.cos(a), KIT.GLASSES);
  })), false);
  // Pompom
  const ball = Array.from({ length: 7 }, (_, r) => Array.from({ length: 12 }, (_, k) => {
    const t = (r / 6) * Math.PI, a = (k / 12) * TAU, lump = 0.031 * (1 + 0.09 * Math.sin(k * 2.6 + r * 1.9)), x = Math.sin(t) * Math.cos(a), z = Math.sin(t) * Math.sin(a), y = Math.cos(t);
    return add(x * lump, 1.797 + y * lump, -0.018 + z * lump, x, y, z, KIT.POMPOM);
  }));
  sheet(ball, true);
  // Collar and belt
  const band = (id, rows) => sheet(rows.map(([y, out, ny]) => Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * TAU, d = reach(a, y) + out; return add(Math.cos(a) * d, y, Math.sin(a) * d, Math.cos(a), ny, Math.sin(a), id); })), true);
  // (the collar: height, half width, how far back and ahead; stands off the neck, wide where it meets the shoulders)
  sheet([[1.54, 0.058, 0.07, 0.042, 1], [1.543, 0.069, 0.083, 0.054, 0.5], [1.52, 0.079, 0.088, 0.058, 0.2], [1.5, 0.107, 0.095, 0.058, 0.6], [1.486, 0.136, 0.101, 0.061, 0.8]].map(([y, w, back, ahead, ny]) => Array.from({ length: 24 }, (_, k) => {
    const a = (k / 24) * TAU, c = Math.cos(a), t = Math.sin(a);
    return add(c * w, y - 0.012 * Math.max(0, t), t * (t > 0 ? ahead : back), c, ny, t, KIT.COLLAR);
  })), true);
  band(KIT.BELT, [[1.052, 0.001, 1], [1.05, 0.007, 0.3], [1.012, 0.007, -0.3], [1.01, 0.001, -1]]);
  // the bottle upright in its holder at the back
  const zb = -reach(-Math.PI / 2, 1.03) - 0.036;
  sheet([[1.128, 0], [1.128, 0.013], [1.108, 0.015], [1.1, 0.032], [0.975, 0.032], [0.97, 0]].map(([y, q], r) => Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * TAU; return add(Math.cos(a) * q, y, zb + Math.sin(a) * q, Math.cos(a), r < 2 ? 1 : r > 4 ? -1 : 0.1, Math.sin(a), KIT.BELT); })), true);

  const n = P.count, m = part.length, g = new THREE.BufferGeometry(), next = part.map((id, i) => {
    const want = id === KIT.GLASSES ? 5 : id === KIT.POMPOM ? 6 : 0;
    let best = 0, near = Infinity;
    for (let k = 0; k < n; k++) { if (Math.round(W.getW(k)) !== want) continue; const d = (P.getX(k) - pos[i * 3]) ** 2 + (P.getY(k) - pos[i * 3 + 1]) ** 2 + (P.getZ(k) - pos[i * 3 + 2]) ** 2; if (d < near) { near = d; best = k; } }
    return best;
  });
  for (const [name, a] of Object.entries(A)) {
    const size = a.itemSize, array = new a.array.constructor((n + m) * size), b = new THREE.BufferAttribute(array, size, a.normalized);
    array.set(a.array);
    for (let i = 0; i < m; i++) for (let c = 0; c < size; c++) b.setComponent(n + i, c, name === 'position' ? pos[i * 3 + c] : name === 'normal' ? nor[i * 3 + c] : a.getComponent(next[i], c));
    if (name === 'skin') for (let i = 0; i < m; i++) { b.setW(n + i, part[i]); if (part[i] === KIT.COLLAR) { b.setX(n + i, BONE.CHEST); b.setY(n + i, BONE.CHEST); b.setZ(n + i, 0); } }
    g.setAttribute(name, b);
  }
  g.setIndex([...geometry.index.array, ...index.map((i) => i + n)]);
  g.boundingSphere = geometry.boundingSphere;
  return g;
}

// The body with its hands closed round the poles' grips: the fingers folded back into the palm (js/pedestrians.js has them hanging)
const FIST = 0.655, PALM = 0.6; // (m from the shoulder: the fist's end, where the fingers begin)
function withFists(geometry, bind) {
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
  g.setIndex(geometry.index);
  g.boundingSphere = geometry.boundingSphere;
  const pos = geometry.attributes.position.clone(), skin = geometry.attributes.skin, S = new THREE.Vector3(), dir = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if (Math.round(skin.getW(i)) !== 4) continue;
    v.fromBufferAttribute(pos, i);
    const left = v.x > 0;
    S.copy(bind[left ? BONE.UPPER_ARM_L : BONE.UPPER_ARM_R]);
    dir.copy(bind[left ? BONE.FOREARM_L : BONE.FOREARM_R]).sub(S).normalize();
    const d = v.clone().sub(S).dot(dir);
    if (d < PALM - 0.03) continue;
    c.copy(S).addScaledVector(dir, d);
    const t = Math.min(1, (d - PALM + 0.03) / 0.03), end = Math.max(0, d - PALM) / 0.128, to = d < PALM ? d : PALM + (FIST - PALM) * end;
    v.sub(c);
    v.x *= 1 + 0.75 * t; v.z *= 1 + 0.12 * t; // (as thick as the folded fingers)
    pos.setXYZ(i, ...c.copy(S).addScaledVector(dir, to).add(v));
  }
  g.setAttribute('position', pos);
  return g;
}

// A ski: 4.5 cm wide, thick under the boot and thin at its ends, a black sole and a dark pattern on its top, its tip turned up, the binding (dark) at the origin (the boot's toe), length 1 (scaled per ski)
function skiGeometry() {
  const g = new THREE.BoxGeometry(0.045, SKI_THICK, 1, 1, 1, 24);
  g.translate(0, SKI_THICK / 2, -0.04);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), thin = 1 - 0.6 * Math.min(1, Math.abs(z + 0.04) / 0.5) ** 1.5;
    p.setY(i, SKI_THICK - (SKI_THICK - p.getY(i)) * thin); // (from below: the top stays out of the snow)
    if (z > 0.36) p.setY(i, p.getY(i) + ((z - 0.36) / 0.1) ** 2 * 0.035); // tip
    if (z > 0.44) p.setX(i, p.getX(i) * (1 - (z - 0.44) * 5)); // rounded
  }
  const binding = nordicBinding();
  const dark = (geo, v) => geo.setAttribute('dark', new THREE.Float32BufferAttribute(new Array(geo.attributes.position.count).fill(v), 1));
  dark(g, 0);
  const shade = g.attributes.dark;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), top = g.attributes.normal.getY(i) > 0.5;
    if (g.attributes.normal.getY(i) < -0.5 || (top && ((z > 0.2 && z < 0.29) || z < -0.4))) shade.setX(i, 1);
  }
  dark(binding, 1);
  const merged = mergeGeometries([g.index ? g.toNonIndexed() : g, binding], false);
  merged.computeVertexNormals();
  return merged;
}

// A pole from the grip (origin) down to the tip at y = -1 (scaled per pole): shaft, dark grip and strap, basket
function poleGeometry() {
  const parts = [];
  const add = (geo, dark) => {
    geo.setAttribute('dark', new THREE.Float32BufferAttribute(new Array(geo.attributes.position.count).fill(dark), 1));
    parts.push(geo.index ? geo.toNonIndexed() : geo);
  };
  const shaft = new THREE.CylinderGeometry(0.0085, 0.006, 0.96, 6, 1, true);
  shaft.translate(0, -0.52, 0);
  add(shaft, 0);
  const grip = new THREE.CylinderGeometry(0.016, 0.013, 0.13, 8);
  grip.translate(0, -0.055, 0);
  add(grip, 1);
  const basket = new THREE.CylinderGeometry(0.032, 0.02, 0.012, 8);
  basket.translate(0, -0.94, 0);
  add(basket, 1);
  const tip = new THREE.ConeGeometry(0.006, 0.04, 5);
  tip.rotateX(Math.PI);
  tip.translate(0, -0.98, 0);
  add(tip, 1);
  return mergeGeometries(parts, false);
}

function createGearMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0.05 });
  // (multiplied by the instance colour)
  m.colorNode = mix(vec3(1), vec3(0.08), attribute('dark', 'float'));
  return m;
}

// ---------------------------------------------------------------------------------------------------------------------
// The movements: js/character/nordic.js
// ---------------------------------------------------------------------------------------------------------------------
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/** Gait cycles per second for a technique at speed v */
export function cadence(tech, v, grade) {
  switch (tech) {
    case TECH.DIAGONAL: return 0.55 + 0.1 * v + Math.max(0, grade) * 1.5;
    case TECH.DOUBLE_POLE: return 0.72 + 0.05 * v;
    case TECH.V2: return 0.42 + 0.035 * v;
    case TECH.HERRINGBONE: return 0.35 + 0.35 * v;
    case TECH.V2_ALT: return 0.46 + 0.03 * v + Math.max(0, grade) * 1.2;
    default: return 0.25;
  }
}

/**
 * Poses any PersonRig (the player's pedestrian, js/ski-theft.js) as a cross-country skier: `tech` (TECH), `phase` (0-1 of
 * the gait cycle), speed v, grade, `style` (CLASSIC / SKATE) at (x, z) facing rig.yaw, `ground(x, z)` the trail's surface,
 * `dt` since the last time. Fills rig.skis (two matrices), rig.hands (the grips) and rig.extra (the fingers), as the skiers
 * on the trails; returns its js/character/nordic.js NordicBody, whose `poles` [{ dir, length }] go from the hands
 */
export function poseSkierRig(rig, tech, phase, v, grade, style, x, z, ground, dt = 1 / 60) {
  const body = rig.nordic ??= new NordicBody(rig), now = performance.now();
  if (now - (body.last ?? 0) > 500) body.anew(); // (on them afresh)
  body.last = now;
  body.pose({ tech, u: phase, v, grade, style, x, z, ground, dt });
  rig.extra = body.extra;
  return body;
}
export { cadence as skierCadence, TECH as SKIER_TECH };

// ---------------------------------------------------------------------------------------------------------------------
// The skiers
// ---------------------------------------------------------------------------------------------------------------------
export function buildCrossCountry(scene) {
  const group = new THREE.Group();
  group.name = 'CrossCountrySkiers';
  group.userData.terrain = 'absolute'; // placed in world heights
  const net = createSkiNetwork(LOIPEN, LAYOUT);
  let seed = 4711;
  const rand = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1) >>> 0) / 4294967296;

  // Bodies: js/character/street.js; before them, one instanced, skinned draw per level of detail (as PersonCrowd)
  const probe = new PersonRig({});
  const people = peopleCrowd(MAX, { role: 'nordic', before: () => ownCrowd(MAX, NEAR_LOD, (detail, stride) => {
    const pose = poseBuffer(MAX * stride); // (js/pedestrians.js: a texture on the WebGL 2 fallback)
    const mesh = new THREE.Mesh(detail ? withKit(withFists(buildPersonGeometry(detail), probe.bind)) : withFists(buildPersonGeometry(detail), probe.bind), createSkierMaterial(pose, stride));
    mesh.name = detail ? 'CrossCountrySkiersNear' : 'CrossCountrySkiersFar';
    mesh.count = 1; // one (degenerate) skier until the first frame, so the pipelines compile up front
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { pose, mesh, count: 0 };
  }) });
  group.add(...people.meshes);
  const gear = (geometry, count, name) => {
    const mesh = new THREE.InstancedMesh(geometry, createGearMaterial(), count);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (let i = 0; i < count; i++) mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    mesh.count = 1;
    mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
    group.add(mesh);
    return mesh;
  };
  const skiMesh = gear(skiGeometry(), MAX * 2, 'CrossCountrySkis');
  const poleMesh = gear(poleGeometry(), MAX * 2, 'CrossCountryPoles');

  // The skiers: traffic records (cross-country-routes.js) with a rig, colours and pole state each
  const skiers = Array.from({ length: MAX }, (_, i) => {
    const sk = createSkier(i, rand);
    const female = rand() < 0.42;
    const headband = rand() < 0.45;
    sk.rig = new PersonRig({
      seed: 100 + i * 37.3 + rand() * 10,
      scale: (female ? 0.94 : 1.0) * (0.96 + rand() * 0.09),
      female,
      girth: 0.88 + rand() * 0.1,
      hair: headband ? (female && rand() < 0.7 ? 0.8 + rand() * 0.2 : 0.45) : 0.15 + rand() * 0.2
    });
    sk.skiColor = new THREE.Color(SKI_COLORS[Math.floor(rand() * SKI_COLORS.length)]);
    sk.poleColor = new THREE.Color(POLE_COLORS[Math.floor(rand() * POLE_COLORS.length)]);
    sk.body = new NordicBody(sk.rig);
    sk.phase = rand();
    return sk;
  });
  const positions = skiers.map(() => ({}));

  let near = { stretches: [], total: 0 }, nearAt = null, refresh = 0, wasActive = false, wasOut = 1;
  const frustum = new THREE.Frustum(), projView = new THREE.Matrix4(), sphere = new THREE.Sphere();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), v3 = new THREE.Vector3(), out = new THREE.Vector3();
  const stats = { active: 0, drawn: 0, near: 0, classic: 0, skate: 0, techniques: {} };
  const api = { group, skiers, stats, net, timeScale: 1, enabled: true };
  let lift = LIFT; // (less beside the trail, where the skier being posed has stepped off it)
  const groundAt = (x, z) => trailHeight(x, z) + lift;
  const liftOf = (sk) => LIFT - 0.11 * smooth((Math.abs(sk.offset + (sk.dodge + sk.aside) * sk.dir) - (sk.trail.half ?? 99)) / 0.5);
  api.position = (sk) => { const p = skierPosition(sk, {}); p.y = groundAt(p.x, p.z); return p; }; // (probes, screenshots)

  function deactivate() {
    for (const sk of skiers) { sk.active = false; sk.victim = null; }
    people.begin(); people.end();
    skiMesh.count = poleMesh.count = 0;
    stats.active = stats.drawn = 0;
  }

  // A race (js/missions-nordic.js, Davos Nordic): api.race = { trail (a createSkiNetwork trail), racers: [{ s, v, style,
  // offset, grade }] } drives the first skiers along the race trail where the mission puts them (their fixed pace is
  // the mission's); the trail traffic is off meanwhile. null: the traffic as ever
  api.race = null;
  let raceWas = false;
  function runRace() {
    const R = api.race;
    skiers.forEach((sk, i) => {
      const r = R.racers[i];
      if (!r) { sk.active = false; return; }
      if (!sk.active || sk.trail !== R.trail) { sk.rig.placed = false; sk.body.anew(); }
      Object.assign(sk, { active: true, trail: R.trail, dir: 1, s: Math.max(0, Math.min(R.trail.length, r.s)), offset: r.offset, laneOffset: r.offset, dodge: 0, aside: 0, asideTo: 0, asideV: 0, pace: 1, style: r.style, v: r.v, target: r.v, grade: r.grade || 0 });
      if (sk.body.fade >= 1) sk.tech = chooseTechnique(sk, sk.grade);
    });
    raceWas = wasActive = true;
  }

  // Robbed of their skis (js/ski-theft.js): on foot beside the trail, in their own clothes; back in service later
  const robbed = [];
  function walkers(dt, cam, bodies) {
    for (let i = robbed.length - 1; i >= 0; i--) {
      const sk = robbed[i], w = sk.victim;
      if (!w) { robbed.splice(i, 1); continue; }
      const f = pathFrame(sk.trail.pts, sk.trail.cum, sk.s, w.x, w.z, 80);
      w.lift = LIFT - 0.11 * smooth(((f ? Math.abs(f.lat) : 99) - (sk.trail.half ?? 99)) / 0.5);
      w.update(dt, bodies[0]);
      sphere.center.set(w.x, w.y + 1, w.z); sphere.radius = 2.5;
      const d = cam.distanceTo(sphere.center), seen = frustum.intersectsSphere(sphere);
      if (d > 300 || (w.gone && (d > 90 || !seen))) { sk.victim = null; robbed.splice(i, 1); continue; }
      if (seen) people.add(sk.rig, d);
    }
  }
  /** Who is within r m of (x, z), for js/ski-theft.js: { kind, x, y, z, hx, hz, v, halted, halt(), rob() } */
  api.victims = (x, z, r) => {
    const out = [];
    if (!wasActive || api.race) return out;
    for (const sk of skiers) {
      const p = positions[sk.id];
      if (!sk.active || p.x === undefined || Math.abs(p.x - x) > r || Math.abs(p.z - z) > r) continue;
      out.push({
        kind: 'xc', x: p.x, y: p.y ?? groundAt(p.x, p.z), z: p.z, hx: p.hx, hz: p.hz, v: sk.v, halted: !!sk.halt,
        halt: () => { sk.halt = { x, z, t: HALT_FOR }; },
        rob(from) {
          if (!sk.active) return null;
          const got = { kind: 'xc', style: sk.style === CLASSIC ? 'classic' : 'skate', colour: sk.skiColor.clone(), x: p.x, z: p.z, heading: sk.rig.yaw };
          sk.active = false; sk.halt = null;
          const w = sk.victim = new Victim(p.x, p.z, from, (gx, gz) => trailHeight(gx, gz) + (sk.victim?.lift ?? LIFT), { rig: sk.rig });
          w.lift = LIFT;
          robbed.push(sk);
          return got;
        }
      });
    }
    return out;
  };

  /** `share`: how many of the day's skiers are out (js/day-cycle.js skiersOut: 0 at night .. 1). Those too many leave where
   *  nobody sees it, all at once when the clock jumps. A race asks no clock */
  api.update = function update(dt, camera, bodies = [], share = 1) {
    if (winter.value < 0.5 || !net.trails.length || !api.enabled) {
      if (wasActive) deactivate();
      wasActive = false;
      return;
    }
    dt *= api.timeScale;
    const cam = camera.position;
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    if (api.race) runRace(dt);
    else {
    if (raceWas) { deactivate(); raceWas = false; nearAt = null; wasActive = false; }
    // The trail near the camera (refreshed every second, or at once after a jump)
    refresh -= dt;
    const moved = nearAt ? Math.hypot(cam.x - nearAt.x, cam.z - nearAt.z) : Infinity, anew = clockJumped(wasOut, share, dt);
    wasOut = share;
    if (refresh <= 0 || moved > 120 || !wasActive || anew) {
      near = nearbyStretches(net, cam.x, cam.z, RADIUS);
      const fill = moved > 400 || !wasActive || anew; // (after a jump the skiers are placed anywhere around)
      nearAt = { x: cam.x, z: cam.z };
      refresh = 1;
      const want = Math.min(MAX, Math.floor(near.total * PER_METRE * share * LIVE.people));
      let count = 0;
      for (const sk of skiers) {
        if (!sk.active) continue;
        const p = skierPosition(sk, positions[sk.id]);
        if (Math.hypot(p.x - cam.x, p.z - cam.z) > RADIUS * 1.15) sk.active = false;
        else count++;
      }
      for (let i = skiers.length - 1; i >= 0 && count > want; i--) {
        const sk = skiers[i];
        if (!sk.active) continue;
        const p = positions[sk.id];
        sphere.center.set(p.x, groundAt(p.x, p.z) + 1, p.z); sphere.radius = 3;
        if (!anew && Math.hypot(p.x - cam.x, p.z - cam.z) < 450 && frustum.intersectsSphere(sphere)) continue;
        sk.active = false; count--;
      }
      for (const sk of skiers) {
        if (count >= want) break;
        if (sk.active || sk.victim) continue;
        // (new skiers turn up out of sight, beyond 220 m, once the camera has settled)
        if (spawnSkier(sk, near, skiers, rand, { cx: cam.x, cz: cam.z, minDistance: fill ? 0 : 220, spacing: 20 })) {
          count++;
          sk.halt = null;
          sk.rig.placed = false;
          sk.body.anew();
        }
      }
      stats.near = Math.round(near.total);
    }
    wasActive = true;

    // Traffic: pace for the slope, technique, keeping apart, then on along the trails
    for (const sk of skiers) {
      if (!sk.active) continue;
      const p = skierPosition(sk, positions[sk.id]);
      const ahead = groundAt(p.x + p.hx * 3, p.z + p.hz * 3), behind = groundAt(p.x - p.hx * 3, p.z - p.hz * 3);
      sk.grade += ((ahead - behind) / 6 - sk.grade) * Math.min(1, dt * 2);
      p.y = groundAt(p.x, p.z);
      sk.target = paceOnGrade(sk.base, sk.grade);
      if (sk.halt && (sk.halt.t -= dt) <= 0) sk.halt = null;
      if (sk.halt) sk.target = Math.min(sk.target, speedToStop(sk.halt, p.x, p.z, p.hx, p.hz)); // (stopped by the player, js/ski-theft.js)
      if (sk.body.fade >= 1) sk.tech = chooseTechnique(sk, sk.grade); // (one change after the other)
    }
    giveWay(skiers, positions, robbed.length ? bodies.concat(robbed.map((sk) => sk.victim.body)) : bodies, dt);
    keepApart(skiers, positions);
    for (const sk of skiers) if (sk.active) advanceSkier(sk, dt, rand);
    }

    // Poses for the skiers in view
    people.begin();
    if (robbed.length) walkers(dt, cam, bodies);
    let skis = 0, poles = 0, active = 0, classic = 0;
    const techniques = {};
    for (const sk of skiers) {
      if (!sk.active) continue;
      active++;
      if (sk.style === CLASSIC) classic++;
      techniques[sk.tech] = (techniques[sk.tech] || 0) + 1;
      const p = skierPosition(sk, positions[sk.id]);
      const rig = sk.rig;
      // heading: turns at most ~2.5 rad/s (round at a dead end)
      // (stepping aside, the skis point the way they go: right of the heading is (-hz, hx))
      const slip = sk.asideV / Math.max(sk.v, 2.2);
      const yaw = Math.atan2(p.hx - p.hz * slip, p.hz + p.hx * slip);
      lift = liftOf(sk);
      if (!rig.placed) { rig.yaw = yaw; rig.placed = true; }
      let dy = yaw - rig.yaw;
      dy -= Math.round(dy / TAU) * TAU;
      const turn = sk.v < 1 ? 1.5 : 2.5;
      rig.yaw += Math.max(-turn * dt, Math.min(turn * dt, dy));
      sk.phase = (sk.phase + cadence(sk.tech, Math.max(sk.v, 0.8), sk.grade) * dt * (sk.tech === TECH.STAND ? 1 : Math.min(1, sk.v / 1.5))) % 1;
      const y = groundAt(p.x, p.z);
      sphere.center.set(p.x, y + 1, p.z);
      sphere.radius = 2.5;
      const distance = cam.distanceTo(sphere.center);
      if (!frustum.intersectsSphere(sphere)) continue;
      // turning round on the spot: small steps, ski after ski
      const turning = sk.v < 1 && Math.abs(dy) > 0.15 ? { u: sk.stepping = ((sk.stepping || 0) + dt * 1.7) % 1, way: Math.sign(dy) } : null;
      // a glance at whoever is close by ahead: the camera's person
      let glance = 0;
      if (distance < 14 && sk.tech !== TECH.TUCK && !api.race) {
        glance = Math.atan2(cam.x - p.x, cam.z - p.z) - rig.yaw;
        glance -= Math.round(glance / TAU) * TAU;
        glance = Math.abs(glance) < 1.7 ? Math.max(-0.95, Math.min(0.95, glance)) * smooth((14 - distance) / 5) : 0;
      }
      rig.look = (rig.look || 0) + (glance - (rig.look || 0)) * Math.min(1, dt * 4);
      sk.body.pose({ tech: sk.tech, u: sk.phase, v: sk.v, grade: sk.grade, style: sk.style, x: p.x, z: p.z, ground: groundAt, dt, look: rig.look, turning, plain: distance > 45 });
      people.add(rig, distance);
      if (distance < SKI_DRAW) {
        for (let i = 0; i < 2; i++) {
          skiMesh.setMatrixAt(skis, rig.skis[i]);
          skiMesh.setColorAt(skis++, sk.skiColor);
        }
      }
      for (let i = 0; i < 2 && distance < POLE_DRAW; i++) {
        const pole = sk.body.poles[i];
        q.setFromUnitVectors(out.set(0, -1, 0), pole.dir);
        // (the grip's top a few centimetres above the fist)
        m4.compose(v3.copy(rig.hands[i]).addScaledVector(pole.dir, -0.05), q, sc.set(1, pole.length + 0.05, 1));
        poleMesh.setMatrixAt(poles, m4);
        poleMesh.setColorAt(poles++, sk.poleColor);
      }
    }
    lift = LIFT;
    people.end();
    skiMesh.count = skis;
    poleMesh.count = poles;
    for (const mesh of [skiMesh, poleMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    stats.active = active;
    stats.drawn = people.drawn;
    stats.classic = classic;
    stats.skate = active - classic;
    stats.techniques = techniques;
  };

  // Not drawn in summer; drawn while the loading screen compiles the shaders (js/world-ready.js)
  Object.defineProperty(group, 'visible', {
    get: () => winter.value > 0.5 || !worldReady(),
    set() {}
  });
  group.userData.crossCountry = api;
  scene.add(group);
  return api;
}
