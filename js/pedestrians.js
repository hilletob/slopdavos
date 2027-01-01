import * as THREE from 'three/webgpu';
import {
  Fn,
  float,
  int,
  vec2,
  vec3,
  color,
  attribute,
  instanceIndex,
  attributeArray,
  normalLocal,
  varying,
  cross,
  normalize,
  sin,
  abs,
  fract,
  floor,
  max,
  clamp,
  mix,
  step,
  smoothstep,
  textureLoad,
  texture,
  uv,
  ivec2
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUALITY } from './quality.js';
import { HELMET_PART } from './bike-riders.js';
import { flight, inTheAir, landing } from './character/jump.js';
import { gaitCycles } from './person-clips.js';

/**
 * The pose buffer of a crowd: `count` vec4s, read in the vertex stage by pose.element(i), written on the CPU into
 * pose.value.array (then addUpdateRange, needsUpdate). WebGPU: a storage buffer. The WebGL 2 fallback has none: there
 * three.js binds a storage array as a plain per-vertex attribute (count entries, fewer than a person's vertices:
 * "glDrawElements: Vertex buffer is not big enough", and every vertex read its own entry instead of its bones'), so a
 * float texture read texel by texel stands in for it.
 */
export function poseBuffer(count) {
  if (QUALITY.backend === 'WebGPU') return attributeArray(count, 'vec4').toReadOnly();
  const width = Math.min(count, 1024), height = Math.ceil(count / width);
  const data = new Float32Array(width * height * 4);
  const map = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  map.minFilter = map.magFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  const w = int(width);
  return {
    element: (i) => textureLoad(map, ivec2(int(i).mod(w), int(i).div(w))),
    value: {
      array: data,
      clearUpdateRanges() {},
      addUpdateRange() {},
      set needsUpdate(on) { if (on) map.needsUpdate = true; },
      dispose() { map.dispose(); } // (as a buffer attribute has it: whoever is done with the people lets their bones go)
    }
  };
}

// js/pedestrians.js
// Skinned, procedurally animated New Yorkers: the sidewalk crowds (traffic.js), the player's pedestrian and the
// cyclist's rider (controllers.js).
// - One continuous lofted body (torso & neck, trouser legs, sleeves, hands, head, hair, shoes) skinned to a 15-bone
//   skeleton, with bind-pose morphs for build (girth), female proportions and hair volume & length; a near and a far
//   level of detail. Mohawk crest & dreadlocks are part of that one geometry too, folded to a point inside the head for
//   everyone who doesn't wear them (HAIRSTYLE): no extra draw, material or texture per hairstyle.
// - A whole crowd is one instanced draw per level of detail: every person's bone transforms (quaternion, translation &
//   scale) live in a storage buffer the vertex stage skins from, and a per-person seed dresses them (TSL material).
// - PersonRig walks a body along whatever path its owner moves it on: footsteps are planted in the world (heel strike,
//   foot flat, heel-off & toe-off rolling over a toe joint), so feet never slide; two-bone IK bends hips & knees to
//   reach them, the pelvis rides as high as the planted legs allow (the inverted pendulum's bob), and the pelvis
//   rotation & sway, the chest's counter-rotation and the arm swing all follow the feet. It turns on the spot, stops
//   with its feet together, steps up & down curbs, runs, jumps, and rides a bicycle (feet on the pedals).

// ============================================================================
// 1. SKELETON
// ============================================================================
const BONE = {
  PELVIS: 0,
  CHEST: 1,
  HEAD: 2,
  UPPER_ARM_L: 3,
  FOREARM_L: 4,
  UPPER_ARM_R: 5,
  FOREARM_R: 6,
  THIGH_L: 7,
  SHIN_L: 8,
  FOOT_L: 9,
  TOE_L: 10,
  THIGH_R: 11,
  SHIN_R: 12,
  FOOT_R: 13,
  TOE_R: 14
};
const BONE_COUNT = 15;
// vec4s per person in the pose buffer: (quaternion) and (translation, scale) per bone, then (seed, female, girth,
// hair + 2 * hairstyle)
const STRIDE = BONE_COUNT * 2 + 1;

// Bind pose (metres, a 1.75 m person standing at the origin facing +Z, +X on their left): legs straight down, arms
// hanging 8 degrees out from the body
const THIGH = 0.42;
const SHIN = 0.42;
const ANKLE_H = 0.08;
const HIP_X = 0.09;
const UPPER_ARM = 0.3;
const FOREARM = 0.255;
const ARM_BIND_ABDUCTION = 0.14;
const PELVIS_Y = 0.96;
const HIP_Y = ANKLE_H + SHIN + THIGH;
const SIDES = [1, -1]; // left (+X), right (-X)
const LIMB = {
  upperArm: [BONE.UPPER_ARM_L, BONE.UPPER_ARM_R],
  forearm: [BONE.FOREARM_L, BONE.FOREARM_R],
  thigh: [BONE.THIGH_L, BONE.THIGH_R],
  shin: [BONE.SHIN_L, BONE.SHIN_R],
  foot: [BONE.FOOT_L, BONE.FOOT_R],
  toe: [BONE.TOE_L, BONE.TOE_R]
};

function shoulderJoint(female) {
  return female ? [0.165, 1.415, -0.015] : [0.185, 1.43, -0.015];
}

function bindJoints(female) {
  const sh = shoulderJoint(female);
  const ax = Math.sin(ARM_BIND_ABDUCTION) * UPPER_ARM;
  const ay = -Math.cos(ARM_BIND_ABDUCTION) * UPPER_ARM;
  const j = [];
  j[BONE.PELVIS] = new THREE.Vector3(0, PELVIS_Y, 0);
  j[BONE.CHEST] = new THREE.Vector3(0, 1.12, -0.01);
  j[BONE.HEAD] = new THREE.Vector3(0, 1.52, -0.012);
  SIDES.forEach((side, k) => {
    j[LIMB.upperArm[k]] = new THREE.Vector3(side * sh[0], sh[1], sh[2]);
    j[LIMB.forearm[k]] = new THREE.Vector3(side * (sh[0] + ax), sh[1] + ay, sh[2]);
    j[LIMB.thigh[k]] = new THREE.Vector3(side * HIP_X, HIP_Y, 0);
    j[LIMB.shin[k]] = new THREE.Vector3(side * HIP_X, ANKLE_H + SHIN, 0);
    j[LIMB.foot[k]] = new THREE.Vector3(side * HIP_X, ANKLE_H, 0);
    j[LIMB.toe[k]] = new THREE.Vector3(side * HIP_X, 0.02, 0.135);
  });
  return j;
}
const BIND = [bindJoints(false), bindJoints(true)];

// ============================================================================
// 2. SKINNED LOFTED BODY GEOMETRY
// ============================================================================
const PART = { BODY: 0, LEG: 1, SHOE: 2, ARM: 3, HAND: 4, HEAD: 5, HAIR: 6, LONG_HAIR: 7, MOHAWK: 8, DREADS: 9 };

// What sits on the head besides the hair volume & length of `hair` (long hair is simply hair = 1 on PLAIN). The
// materials of the skiers & hikers read hair < 0.4 as "wears a beanie": they don't use these (and if they ever did, the
// encoded value of a mohawk or dreadlocks is 2 or more, so no beanie would clip through them).
const HAIRSTYLE = { PLAIN: 0, MOHAWK: 1, DREADS: 2 };

// Shares among the city's women and men; whoever is left has short hair (men) or a voluminous cut (women)
const HAIRSTYLE_SHARE = {
  female: { mohawk: 0.02, dreads: 0.06, long: 0.62 },
  male: { mohawk: 0.04, dreads: 0.06, long: 0.16 }
};

/**
 * The hair of one person from a hash `roll` in [0, 1): the PersonRig options { hairstyle, hair }. A mohawk's sides are
 * shaved (no volume); dreadlocks lie close on the scalp they grow out of.
 */
function rollHairstyle(roll, female) {
  const share = female ? HAIRSTYLE_SHARE.female : HAIRSTYLE_SHARE.male;
  let edge = share.mohawk;
  if (roll < edge) return { hairstyle: HAIRSTYLE.MOHAWK, hair: 0 };
  edge += share.dreads;
  if (roll < edge) return { hairstyle: HAIRSTYLE.DREADS, hair: 0.2 };
  edge += share.long;
  if (roll < edge) return { hairstyle: HAIRSTYLE.PLAIN, hair: 1 };
  const rest = (roll - edge) / (1 - edge);
  return { hairstyle: HAIRSTYLE.PLAIN, hair: female ? 0.45 + rest * 0.1 : rest * 0.35 };
}

// Superellipse ring around a vertical axis (x across, z to the front `rzF` or back `rzB`); `bump(a)` pushes points out
function ringY(y, rx, rzF, rzB, cz, n, ex = 2, bump = null, cx = 0) {
  const e = 2 / ex;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    let x = Math.sign(c) * Math.abs(c) ** e * rx;
    let z = Math.sign(s) * Math.abs(s) ** e * (s >= 0 ? rzF : rzB);
    const b = bump ? bump(a) : 0;
    if (b) {
      const r = Math.hypot(x, z) || 1;
      x += (x / r) * b;
      z += (z / r) * b;
    }
    out.push(new THREE.Vector3(cx + x, y, cz + z));
  }
  return out;
}

const _down = new THREE.Vector3(0, -1, 0);
const _yAxis = new THREE.Vector3(0, 1, 0);
// Ring around a limb axis `dir` (rows run along it): x stays roughly across the body, z to the front; `twist` turns
// the ring about the axis
function limbRing(center, dir, rx, rz, n, ex = 2, twist = 0) {
  const q = new THREE.Quaternion().setFromUnitVectors(_down, dir);
  return ringY(0, rx, rz, rz, 0, n, ex).map((p) => p.applyAxisAngle(_yAxis, twist).applyQuaternion(q).add(center));
}

// Gaussian bump around angle a0 (wrapping)
function lobe(a, a0, width) {
  let d = a - a0;
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  return Math.exp(-(d * d) / (width * width));
}

// Closed loft through rings of equal size (rows of the surface), with optional flat caps (centroid fans). Returns
// positions, uvs (u along the rows, v around), indices and the row each vertex belongs to; rings with the same layout
// give vertex-for-vertex matching positions, which the morph targets rely on.
function loftRings(sections, capStart, capEnd) {
  const rows = sections.length;
  const columns = sections[0].length;
  const per = columns + 1;
  const positions = [];
  const uvs = [];
  const indices = [];
  const rowOf = [];
  const rowU = [0];
  for (let i = 1; i < rows; i++) {
    let d = 0;
    for (let j = 0; j < columns; j++) d += sections[i][j].distanceTo(sections[i - 1][j]);
    rowU.push(rowU[i - 1] + d / columns);
  }
  const totalU = rowU[rows - 1] || 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < per; j++) {
      const p = sections[i][j % columns];
      positions.push(p.x, p.y, p.z);
      uvs.push(rowU[i] / totalU, j / columns);
      rowOf.push(i);
    }
  }
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < columns; j++) {
      const a = i * per + j;
      const b = a + 1;
      const c = a + per + 1;
      const d = a + per;
      indices.push(a, b, d, b, c, d);
    }
  }
  const cap = (row, flip) => {
    const start = positions.length / 3;
    const centre = new THREE.Vector3();
    for (let j = 0; j < columns; j++) {
      const p = sections[row][j];
      centre.add(p);
      positions.push(p.x, p.y, p.z);
      uvs.push(row === 0 ? 0 : 1, j / columns);
      rowOf.push(row);
    }
    centre.divideScalar(columns);
    positions.push(centre.x, centre.y, centre.z);
    uvs.push(row === 0 ? 0 : 1, 0.5);
    rowOf.push(row);
    const c = start + columns;
    for (let j = 0; j < columns; j++) {
      const a = start + j;
      const b = start + ((j + 1) % columns);
      if (flip) indices.push(c, b, a);
      else indices.push(c, a, b);
    }
  };
  // rings run counter-clockwise looking back along the rows: the first cap faces back, the last one forward
  if (capStart) cap(0, true);
  if (capEnd) cap(rows - 1, false);
  return { positions, uvs, indices, rowOf, rows, per };
}

class BodyBuilder {
  constructor() {
    this.geometries = [];
  }

  // rows: { pts, ptsF (female), ptsH (more hair volume), ptsL (long hair, mohawk, dreadlocks: the shape it unfolds
  // to), skin: [boneA, boneB, weightB], axis }
  // flattenBelow: normals of vertices lower than this face less downwards (the crotch of the trousers reads as cloth,
  // not as a dark gap between the legs)
  loft(rows, part, { capStart = false, capEnd = false, flattenBelow = -1 } = {}) {
    const lo = loftRings(rows.map((r) => r.pts), capStart, capEnd);
    const variant = (key) => (rows.some((r) => r[key]) ? loftRings(rows.map((r) => r[key] || r.pts), capStart, capEnd).positions : null);
    const fem = variant('ptsF');
    const vol = variant('ptsH');
    const long = variant('ptsL');

    const geo = new THREE.BufferGeometry();
    geo.setIndex(lo.indices);
    // normals of the shape as seen: the long hair's hanging down, not its bind pose folded away inside the head
    geo.setAttribute('position', new THREE.Float32BufferAttribute(long || lo.positions, 3));
    geo.computeVertexNormals();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(lo.positions, 3));
    // weld the normals along the seam of every ring
    const normals = geo.attributes.normal;
    for (let i = 0; i < lo.rows; i++) {
      const a = i * lo.per;
      const b = a + lo.per - 1;
      _seam.set(normals.getX(a) + normals.getX(b), normals.getY(a) + normals.getY(b), normals.getZ(a) + normals.getZ(b)).normalize();
      normals.setXYZ(a, _seam.x, _seam.y, _seam.z);
      normals.setXYZ(b, _seam.x, _seam.y, _seam.z);
    }
    for (let v = 0; v < normals.count; v++) {
      if (lo.positions[v * 3 + 1] >= flattenBelow || normals.getY(v) >= 0) continue;
      _seam.set(normals.getX(v), normals.getY(v) * 0.3, normals.getZ(v)).normalize();
      normals.setXYZ(v, _seam.x, _seam.y, _seam.z);
    }

    // Packed (WebGPU allows 8 vertex buffers): skin = (bone A, bone B, weight of B, part), extra = (girth direction
    // x & z, u along the loft), femaleDelta, hairDelta (hair volume on the shell, hair length on the long hair,
    // unfolding on the mohawk & the dreadlocks)
    const pos = lo.positions;
    const count = pos.length / 3;
    const skin = new Float32Array(count * 4);
    const extra = new Float32Array(count * 3);
    const femaleDelta = new Float32Array(count * 3);
    const hairDelta = new Float32Array(count * 3);
    const hair = vol || long;
    for (let v = 0; v < count; v++) {
      const row = rows[lo.rowOf[v]];
      skin[v * 4] = row.skin[0];
      skin[v * 4 + 1] = row.skin[1];
      skin[v * 4 + 2] = row.skin[2];
      skin[v * 4 + 3] = part;
      if (row.axis) {
        extra[v * 3] = pos[v * 3] - row.axis.x;
        extra[v * 3 + 1] = pos[v * 3 + 2] - row.axis.z;
      }
      extra[v * 3 + 2] = lo.uvs[v * 2];
      for (let k = 0; k < 3; k++) {
        if (fem) femaleDelta[v * 3 + k] = fem[v * 3 + k] - pos[v * 3 + k];
        if (hair) hairDelta[v * 3 + k] = hair[v * 3 + k] - pos[v * 3 + k];
      }
    }
    geo.setAttribute('skin', new THREE.BufferAttribute(skin, 4));
    geo.setAttribute('extra', new THREE.BufferAttribute(extra, 3));
    geo.setAttribute('femaleDelta', new THREE.BufferAttribute(femaleDelta, 3));
    geo.setAttribute('hairDelta', new THREE.BufferAttribute(hairDelta, 3));
    this.geometries.push(geo);
  }

  build() {
    const geo = mergeGeometries(this.geometries);
    geo.computeBoundingSphere();
    return geo;
  }
}
const _seam = new THREE.Vector3();

// Profiles: [y, rx, rzFront, rzBack, centreZ, keepInFarLod] for the male base and the female morph target
const TORSO = {
  m: [
    [1.615, 0.046, 0.044, 0.048, -0.004, 1],
    [1.575, 0.051, 0.049, 0.053, -0.008, 0],
    [1.53, 0.058, 0.053, 0.057, -0.013, 1],
    [1.5, 0.1, 0.064, 0.07, -0.018, 0],
    [1.47, 0.163, 0.08, 0.082, -0.02, 1],
    [1.44, 0.188, 0.095, 0.089, -0.018, 1],
    [1.4, 0.186, 0.108, 0.093, -0.014, 0],
    [1.34, 0.177, 0.118, 0.096, -0.01, 1],
    [1.27, 0.167, 0.117, 0.093, -0.006, 0],
    [1.2, 0.157, 0.11, 0.089, -0.002, 1],
    [1.13, 0.15, 0.104, 0.086, 0, 0],
    [1.06, 0.154, 0.101, 0.089, 0, 1],
    [0.99, 0.163, 0.099, 0.099, 0, 0],
    [0.935, 0.166, 0.095, 0.106, 0, 1],
    [0.885, 0.152, 0.078, 0.1, 0, 0],
    [0.845, 0.1, 0.055, 0.075, 0, 1]
  ],
  f: [
    [1.615, 0.042, 0.04, 0.044, -0.004],
    [1.575, 0.045, 0.043, 0.047, -0.008],
    [1.53, 0.051, 0.047, 0.051, -0.012],
    [1.5, 0.086, 0.056, 0.062, -0.016],
    [1.47, 0.142, 0.072, 0.074, -0.018],
    [1.44, 0.164, 0.085, 0.081, -0.016],
    [1.4, 0.163, 0.1, 0.084, -0.012],
    [1.34, 0.157, 0.122, 0.087, -0.006],
    [1.27, 0.148, 0.118, 0.084, -0.002],
    [1.2, 0.136, 0.097, 0.08, 0],
    [1.13, 0.127, 0.09, 0.078, 0],
    [1.06, 0.144, 0.094, 0.086, 0],
    [0.99, 0.165, 0.098, 0.103, 0],
    [0.935, 0.174, 0.096, 0.112, 0],
    [0.885, 0.16, 0.08, 0.106, 0],
    [0.845, 0.104, 0.056, 0.078, 0]
  ]
};

function torsoSkin(y) {
  if (y > 1.6) return [BONE.CHEST, BONE.HEAD, 1];
  if (y > 1.56) return [BONE.CHEST, BONE.HEAD, 0.65];
  if (y > 1.52) return [BONE.CHEST, BONE.HEAD, 0.2];
  if (y > 1.15) return [BONE.CHEST, BONE.CHEST, 0];
  if (y > 1.1) return [BONE.PELVIS, BONE.CHEST, 0.5];
  if (y > 1.03) return [BONE.PELVIS, BONE.CHEST, 0.15];
  return [BONE.PELVIS, BONE.PELVIS, 0];
}

// [y, rx, rzFront, rzBack, centreZ, keepInFarLod] around each leg's axis (x = +-HIP_X)
const LEG = {
  m: [
    [0.975, 0.054, 0.054, 0.054, 0, 1],
    [0.925, 0.062, 0.072, 0.075, 0, 0],
    [0.865, 0.083, 0.088, 0.091, 0.003, 1],
    [0.77, 0.078, 0.083, 0.083, 0.006, 0],
    [0.67, 0.071, 0.075, 0.073, 0.008, 1],
    [0.59, 0.064, 0.067, 0.064, 0.008, 0],
    [0.535, 0.058, 0.062, 0.058, 0.008, 1],
    [0.5, 0.056, 0.061, 0.056, 0.008, 1],
    [0.465, 0.054, 0.058, 0.056, 0.004, 1],
    [0.415, 0.054, 0.056, 0.06, 0, 0],
    [0.335, 0.053, 0.054, 0.061, -0.004, 1],
    [0.245, 0.051, 0.052, 0.054, -0.003, 0],
    [0.17, 0.051, 0.053, 0.053, 0, 1],
    [0.13, 0.052, 0.055, 0.053, 0.004, 0],
    [0.1, 0.044, 0.046, 0.044, 0.004, 1]
  ],
  f: [
    [0.975, 0.056, 0.056, 0.056, 0],
    [0.925, 0.066, 0.074, 0.08, 0],
    [0.865, 0.087, 0.087, 0.094, 0.003],
    [0.77, 0.078, 0.079, 0.08, 0.006],
    [0.67, 0.067, 0.069, 0.067, 0.008],
    [0.59, 0.057, 0.059, 0.057, 0.008],
    [0.535, 0.051, 0.055, 0.051, 0.008],
    [0.5, 0.049, 0.053, 0.049, 0.008],
    [0.465, 0.047, 0.051, 0.049, 0.004],
    [0.415, 0.047, 0.049, 0.054, 0],
    [0.335, 0.046, 0.047, 0.056, -0.004],
    [0.245, 0.04, 0.042, 0.045, -0.003],
    [0.17, 0.035, 0.037, 0.037, 0],
    [0.13, 0.034, 0.036, 0.035, 0.003],
    [0.1, 0.031, 0.033, 0.032, 0.003]
  ]
};

function legSkin(y, k) {
  const thigh = LIMB.thigh[k];
  const shin = LIMB.shin[k];
  const foot = LIMB.foot[k];
  // the hip bends over 0.75-0.95 m, below the jacket's hem, so the thigh tops stay inside the pelvis
  if (y > 0.95) return [BONE.PELVIS, thigh, 0.05];
  if (y > 0.9) return [BONE.PELVIS, thigh, 0.3];
  if (y > 0.84) return [BONE.PELVIS, thigh, 0.72];
  if (y > 0.74) return [BONE.PELVIS, thigh, 0.93];
  if (y > 0.55) return [thigh, thigh, 0];
  if (y > 0.52) return [thigh, shin, 0.12];
  if (y > 0.48) return [thigh, shin, 0.5];
  if (y > 0.44) return [thigh, shin, 0.88];
  if (y > 0.15) return [shin, shin, 0];
  if (y > 0.115) return [shin, foot, 0.25];
  return [shin, foot, 0.5];
}

// [distance along the arm from the shoulder, rx, rz, offset towards the body's side, offset forward, keepInFarLod]
const ARM = [
  [-0.022, 0.026, 0.032, -0.024, 0, 1],
  [-0.008, 0.042, 0.05, -0.014, 0, 0],
  [0.012, 0.052, 0.057, -0.006, 0, 1],
  [0.05, 0.055, 0.057, 0.001, 0, 0],
  [0.1, 0.052, 0.052, 0.003, 0, 1],
  [0.16, 0.048, 0.049, 0.001, 0.003, 0],
  [0.23, 0.044, 0.046, 0, 0, 1],
  [0.272, 0.042, 0.043, 0, -0.003, 0],
  [0.3, 0.041, 0.042, 0, -0.005, 1],
  [0.328, 0.042, 0.043, 0, -0.003, 0],
  [0.39, 0.043, 0.042, 0, 0, 1],
  [0.465, 0.038, 0.035, 0, 0, 0],
  [0.525, 0.034, 0.031, 0, 0, 1],
  [0.542, 0.036, 0.033, 0, 0, 1],
  [0.55, 0.028, 0.026, 0, 0, 1]
];
// [distance along the arm, thickness (across), width (front-back), offset forward, keepInFarLod]
const HAND = [
  [0.525, 0.023, 0.026, 0, 1],
  [0.555, 0.021, 0.03, 0.002, 0],
  [0.595, 0.023, 0.04, 0.004, 1],
  [0.64, 0.021, 0.042, 0.004, 0],
  [0.68, 0.017, 0.037, 0.002, 1],
  [0.712, 0.013, 0.028, 0, 0],
  [0.728, 0.008, 0.015, 0, 1]
];
const HAND_TWIST = 0.45; // relaxed hands: palms turned from facing the thighs towards the back

function armSkin(d, k) {
  const ua = LIMB.upperArm[k];
  const fa = LIMB.forearm[k];
  if (d < -0.03) return [BONE.CHEST, ua, 0.32];
  if (d < 0) return [BONE.CHEST, ua, 0.6];
  if (d < 0.06) return [BONE.CHEST, ua, 0.88];
  if (d < 0.26) return [ua, ua, 0];
  if (d < 0.29) return [ua, fa, 0.15];
  if (d < 0.315) return [ua, fa, 0.5];
  if (d < 0.36) return [ua, fa, 0.85];
  return [fa, fa, 0];
}

// [y, rx, rzFront, rzBack, centreZ, keepInFarLod]
const HEAD = {
  m: [
    [1.752, 0.018, 0.018, 0.02, -0.012, 1],
    [1.738, 0.056, 0.058, 0.064, -0.013, 0],
    [1.712, 0.078, 0.082, 0.092, -0.013, 1],
    [1.682, 0.087, 0.09, 0.102, -0.011, 0],
    [1.652, 0.088, 0.093, 0.103, -0.009, 1],
    [1.622, 0.084, 0.094, 0.098, -0.007, 0],
    [1.592, 0.078, 0.095, 0.09, -0.005, 1],
    [1.562, 0.071, 0.091, 0.078, -0.002, 0],
    [1.537, 0.063, 0.085, 0.066, 0.002, 1],
    [1.514, 0.052, 0.074, 0.054, 0.008, 0],
    [1.497, 0.03, 0.048, 0.032, 0.016, 1]
  ],
  f: [
    [1.748, 0.017, 0.017, 0.019, -0.012],
    [1.734, 0.053, 0.055, 0.061, -0.013],
    [1.709, 0.074, 0.078, 0.088, -0.013],
    [1.68, 0.083, 0.086, 0.097, -0.011],
    [1.651, 0.083, 0.089, 0.098, -0.009],
    [1.622, 0.079, 0.09, 0.093, -0.007],
    [1.594, 0.073, 0.09, 0.085, -0.005],
    [1.566, 0.066, 0.086, 0.073, -0.002],
    [1.543, 0.058, 0.08, 0.061, 0.002],
    [1.522, 0.046, 0.068, 0.049, 0.008],
    [1.507, 0.026, 0.042, 0.028, 0.014]
  ]
};

// Nose, brow, cheekbones, chin & ears pushed out of the head's rings
function headBump(y) {
  const front = Math.PI / 2;
  return (a) => {
    let b = 0;
    if (Math.abs(y - 1.592) < 0.02) b += 0.017 * lobe(a, front, 0.16); // nose tip
    if (Math.abs(y - 1.622) < 0.02) b += 0.007 * lobe(a, front, 0.14); // bridge
    if (Math.abs(y - 1.652) < 0.02) b += 0.004 * lobe(a, front, 0.6); // brow ridge
    if (Math.abs(y - 1.562) < 0.02) b += 0.004 * lobe(a, front, 0.2) + 0.004 * (lobe(a, front - 0.75, 0.3) + lobe(a, front + 0.75, 0.3));
    if (Math.abs(y - 1.514) < 0.012) b += 0.006 * lobe(a, front, 0.35); // chin
    if (y < 1.64 && y > 1.575) b += 0.011 * (lobe(a, -0.12, 0.22) + lobe(a, Math.PI + 0.12, 0.22)); // ears
    return b;
  };
}

// Head profile at any height (for the hair shell)
function headAt(table, y) {
  if (y >= table[0][0]) return table[0];
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i];
    const b = table[i + 1];
    if (y <= a[0] && y >= b[0]) {
      const t = (a[0] - y) / (a[0] - b[0]);
      return a.map((v, k) => v + (b[k] - v) * t);
    }
  }
  return table[table.length - 1];
}

const hairlineY = (a) => 1.62 + 0.055 * Math.sin(a) - 0.005 * Math.cos(2 * a);

// Hair shell over the scalp, from the crown to the hairline, `t` thick (thinning to a soft edge at the hairline)
function hairShellRing(table, f, t, n) {
  const crown = table[0][0];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const y = crown + (hairlineY(a) - crown) * f;
    const [, rx, rzF, rzB, cz] = headAt(table, y);
    const p = new THREE.Vector3(Math.cos(a) * rx, y, cz + Math.sin(a) * (Math.sin(a) >= 0 ? rzF : rzB));
    const k = t * (1 - 0.75 * f * f);
    const c = new THREE.Vector3(0, 1.635, -0.012);
    out.push(p.sub(c).multiplyScalar(1 + k / Math.max(0.05, p.length())).add(c));
  }
  return out;
}

// Long hair falling behind the shoulders: [y, rx, rzFront, rzBack, centreZ]
const LONG_HAIR = [
  [1.635, 0.094, 0.045, 0.108, -0.01],
  [1.59, 0.098, 0.034, 0.107, -0.015],
  [1.55, 0.097, 0.03, 0.101, -0.022],
  [1.5, 0.093, 0.028, 0.09, -0.036],
  [1.45, 0.096, 0.028, 0.08, -0.05],
  [1.4, 0.091, 0.026, 0.07, -0.06],
  [1.36, 0.066, 0.02, 0.052, -0.068]
];

// Where the mohawk & the dreadlocks wait, folded to a single point inside the head (their triangles have no area, so
// the people without them only pay for the vertices, none of it reaches the rasterizer)
const FOLDED_HAIR = new THREE.Vector3(0, 1.64, -0.012);
const foldedRing = (n) => Array.from({ length: n }, () => FOLDED_HAIR.clone());

// The male scalp where a ray from the middle of the head leaves it, in the head's mirror plane (x = 0); theta in the
// plane from the front (0) over the top (pi / 2) to the back (pi). Returns the point's distance from that middle.
const HEAD_MIDDLE = new THREE.Vector3(0, 1.635, -0.012);
function scalpRadius(theta) {
  const inside = (t) => {
    const y = HEAD_MIDDLE.y + Math.sin(theta) * t;
    const z = HEAD_MIDDLE.z + Math.cos(theta) * t;
    if (y >= HEAD.m[0][0]) return false;
    const [, , rzF, rzB, cz] = headAt(HEAD.m, y);
    return z - cz >= 0 ? z - cz < rzF : cz - z < rzB;
  };
  let t = 0.05;
  while (inside(t) && t < 0.2) t += 0.002;
  return t;
}

// Mohawk: one fin of triangular section from the hairline over the crown to the nape, its edge serrated into spikes
// that fan out of the scalp; rows from the front to the back, closed by tapering at both ends. The foot stays 8 mm
// under the male scalp, so it doesn't float over the slightly smaller female head.
const MOHAWK_FRONT = 0.5; // theta of the first row (the hairline over the forehead, rad)
const MOHAWK_BACK = 3.55; // ... and the last (the back of the head)
function mohawkRows(rows, notch) {
  const out = [];
  for (let i = 0; i < rows; i++) {
    const u = i / (rows - 1);
    const theta = MOHAWK_FRONT + (MOHAWK_BACK - MOHAWK_FRONT) * u;
    const dir = new THREE.Vector3(0, Math.sin(theta), Math.cos(theta));
    const foot = HEAD_MIDDLE.clone().addScaledVector(dir, scalpRadius(theta) - 0.008);
    const taper = Math.min(1, Math.min(u, 1 - u) * 6) ** 0.6;
    const spike = i % 2 ? 1 : notch; // the edge alternates between a tip and a notch
    const halfWidth = 0.004 + 0.011 * taper;
    const tip = foot.clone().addScaledVector(dir, 0.014 + 0.085 * taper * spike);
    out.push({
      pts: foldedRing(3),
      ptsL: [foot.clone().setX(-halfWidth), tip, foot.clone().setX(halfWidth)],
      skin: [BONE.HEAD, BONE.HEAD, 0],
      axis: null
    });
  }
  return out;
}

// One dreadlock: a rope of triangular section from the crown along the scalp, then hanging straight down to `tipY`, at
// its full thickness until just above the tip that closes it. `a` is the angle round the head (as in ringY: 0 to the
// left, pi / 2 to the front; the head reaches further to the back). Ropes over the shoulders stop on them, those behind
// the neck hang clear of the torso and follow the chest as the long hair does. `r` is the rope's radius; `hi` adds the
// blunt end (near level of detail; the far head is coarser and narrower, so its ropes hang closer in, not as handles).
function dreadRows(a, tipY, r, hi) {
  const side = Math.cos(a);
  const back = Math.sin(a);
  const at = (y, radius, thick) => {
    const z = -0.014 + back * radius * (back < 0 ? 1.18 : 1);
    return { y, thick, x: side * radius, z };
  };
  const hang = hi ? 0.11 : 0.092;
  const profile = [at(1.73, 0.066, r * 0.75), at(1.66, hi ? 0.104 : 0.086, r), at(hi ? tipY + 0.022 : tipY, hang, hi ? r * 0.85 : r * 0.45)];
  if (hi) profile.push(at(tipY, hang, r * 0.2));
  return profile.map(({ x, y, z, thick }) => ({
    pts: foldedRing(3),
    ptsL: ringY(y, thick, thick, thick, z, 3, 2, null, x),
    skin: y > 1.56 ? [BONE.HEAD, BONE.HEAD, 0] : y > 1.47 ? [BONE.HEAD, BONE.CHEST, 0.4] : [BONE.HEAD, BONE.CHEST, 0.8],
    axis: null
  }));
}

// The dreadlocks round the sides & the back of the head, leaving the face free: fewer & thicker ones far away. Their
// lengths are varied by a fixed pattern, the same on everyone who wears them.
function dreadlockRopes(hi) {
  const count = hi ? 14 : 6;
  const ropes = [];
  for (let i = 0; i < count; i++) {
    const a = 0.56 - ((0.56 * 2 + Math.PI) * i) / (count - 1);
    const behind = -Math.sin(a);
    const t = Math.min(1, Math.max(0, (behind - 0.55) / 0.3));
    const jitter = [0, 0.018, -0.012, 0.009, -0.02][i % 5];
    const tipY = 1.515 + (1.335 - 1.515) * t * t * (3 - 2 * t) + jitter * (0.3 + 0.7 * t);
    ropes.push(dreadRows(a, tipY, hi ? 0.015 : 0.026, hi));
  }
  return ropes;
}

// [z from the ankle, half width, top, sole, keepInFarLod] (relative to the ankle joint)
const SHOE = [
  [-0.088, 0.02, -0.02, -0.066, 1],
  [-0.078, 0.034, 0.016, -0.08, 0],
  [-0.05, 0.042, 0.036, -0.08, 1],
  [-0.01, 0.045, 0.032, -0.08, 0],
  [0.04, 0.048, 0.006, -0.08, 1],
  [0.09, 0.05, -0.022, -0.08, 0],
  [0.13, 0.051, -0.035, -0.08, 1],
  [0.165, 0.048, -0.044, -0.08, 0],
  [0.192, 0.039, -0.05, -0.079, 1],
  [0.208, 0.022, -0.056, -0.075, 1]
];

function shoeRing(cx, z, hw, top, sole, n) {
  const out = [];
  const mid = sole + (top - sole) * 0.38;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const x = Math.sign(c) * Math.abs(c) ** 0.6 * hw;
    const y = s >= 0 ? mid + (top - mid) * s ** 0.85 : mid - (mid - sole) * Math.abs(s) ** 0.35;
    out.push(new THREE.Vector3(cx + x, ANKLE_H + y, z));
  }
  return out;
}

function shoeSkin(z, k) {
  const foot = LIMB.foot[k];
  const toe = LIMB.toe[k];
  if (z < 0.07) return [foot, foot, 0];
  if (z < 0.11) return [foot, toe, 0.12];
  if (z < 0.15) return [foot, toe, 0.55];
  return [toe, toe, 0];
}

const _geometryCache = new Map();

/**
 * The skinned person: detail 1 near (~2000 vertices), 0 far (~600 vertices). Attributes: position & normal (male bind
 * pose), skin (two bones & the weight of the second, part id), extra (girth direction, u along the loft) and the
 * femaleDelta & hairDelta morph targets.
 */
function buildPersonGeometry(detail = 1) {
  if (_geometryCache.has(detail)) return _geometryCache.get(detail);
  const hi = detail > 0;
  const keep = (row, flagIndex) => hi || row[flagIndex] === 1;
  const B = new BodyBuilder();
  const nTorso = hi ? 16 : 8;
  const nLeg = hi ? 12 : 6;
  const nArm = hi ? 10 : 6;
  const nHand = hi ? 8 : 4;
  const nHead = hi ? 20 : 8;
  const nShoe = hi ? 12 : 6;

  // Torso & neck: a soft-cornered chest (superellipse), with a hint of bust on the female target
  const bust = (a) => 0.011 * (lobe(a, Math.PI / 2 - 0.5, 0.38) + lobe(a, Math.PI / 2 + 0.5, 0.38));
  const torsoRows = [];
  TORSO.m.forEach((m, i) => {
    if (!keep(m, 5)) return;
    const f = TORSO.f[i];
    const ex = m[0] > 1.5 ? 2 : m[0] > 1.0 ? 2.35 : 2.15;
    const fBump = m[0] < 1.37 && m[0] > 1.25 ? bust : null;
    torsoRows.push({
      pts: ringY(m[0], m[1], m[2], m[3], m[4], nTorso, ex),
      ptsF: ringY(f[0], f[1], f[2], f[3], f[4], nTorso, ex, fBump),
      skin: torsoSkin(m[0]),
      axis: new THREE.Vector3(0, m[0], m[4])
    });
  });
  B.loft(torsoRows, PART.BODY, { capEnd: true, flattenBelow: 0.95 });

  // Trouser legs
  SIDES.forEach((side, k) => {
    const rows = [];
    LEG.m.forEach((m, i) => {
      if (!keep(m, 5)) return;
      const f = LEG.f[i];
      const cx = side * HIP_X;
      rows.push({
        pts: ringY(m[0], m[1], m[2], m[3], m[4], nLeg, 2, null, cx),
        ptsF: ringY(f[0], f[1], f[2], f[3], f[4], nLeg, 2, null, cx),
        skin: legSkin(m[0], k),
        axis: new THREE.Vector3(cx, m[0], m[4])
      });
    });
    B.loft(rows, PART.LEG, { capStart: true, capEnd: true });
  });

  // Sleeves & hands, along each arm's bind direction (female arms: slimmer & from narrower shoulders)
  SIDES.forEach((side, k) => {
    const dir = new THREE.Vector3(side * Math.sin(ARM_BIND_ABDUCTION), -Math.cos(ARM_BIND_ABDUCTION), 0);
    const shM = new THREE.Vector3(...shoulderJoint(false));
    const shF = new THREE.Vector3(...shoulderJoint(true));
    shM.x *= side;
    shF.x *= side;
    const at = (sh, d, ox, oz) => sh.clone().addScaledVector(dir, d).add(new THREE.Vector3(side * ox, 0, oz));
    const sleeve = [];
    for (const r of ARM) {
      if (!keep(r, 5)) continue;
      const [d, rx, rz, ox, oz] = r;
      const c = at(shM, d, ox, oz);
      sleeve.push({
        pts: limbRing(c, dir, rx, rz, nArm),
        ptsF: limbRing(at(shF, d, ox * 0.9, oz), dir, rx * 0.84, rz * 0.84, nArm),
        skin: armSkin(d, k),
        axis: c
      });
    }
    B.loft(sleeve, PART.ARM, { capStart: true, capEnd: true });

    const hand = [];
    const twist = -side * HAND_TWIST;
    for (const r of HAND) {
      if (!keep(r, 4)) continue;
      const [d, rx, rz, oz] = r;
      hand.push({
        pts: limbRing(at(shM, d, 0, oz), dir, rx, rz, nHand, 2, twist),
        ptsF: limbRing(at(shF, d * 0.985, 0, oz), dir, rx * 0.88, rz * 0.88, nHand, 2, twist),
        skin: [LIMB.forearm[k], LIMB.forearm[k], 0],
        axis: null
      });
    }
    B.loft(hand, PART.HAND, { capStart: true, capEnd: true });

    if (hi) {
      // Thumb, along the front edge of the (turned) palm
      const thumb = [
        [0.565, 0.026, 0.011],
        [0.605, 0.038, 0.0105],
        [0.64, 0.044, 0.008]
      ].map(([d, oz, r]) => {
        const off = new THREE.Vector3(side * -0.006, 0, oz).applyAxisAngle(_yAxis, twist);
        return {
          pts: limbRing(shM.clone().addScaledVector(dir, d).add(off), dir, r, r, 6),
          ptsF: limbRing(shF.clone().addScaledVector(dir, d * 0.985).addScaledVector(off, 0.9), dir, r * 0.88, r * 0.88, 6),
          skin: [LIMB.forearm[k], LIMB.forearm[k], 0],
          axis: null
        };
      });
      B.loft(thumb, PART.HAND, { capStart: true, capEnd: true });
    }
  });

  // Head (nose, brow, cheekbones, chin & ears sculpted into the rings)
  const headRows = [];
  HEAD.m.forEach((m, i) => {
    if (!keep(m, 5)) return;
    const f = HEAD.f[i];
    headRows.push({
      pts: ringY(m[0], m[1], m[2], m[3], m[4], nHead, 2, hi ? headBump(m[0]) : null),
      ptsF: ringY(f[0], f[1], f[2], f[3], f[4], nHead, 2, hi ? headBump(m[0]) : null),
      skin: [BONE.HEAD, BONE.HEAD, 0],
      axis: null
    });
  });
  B.loft(headRows, PART.HEAD, { capStart: true, capEnd: true });

  // Hair shell (volume morph) & long hair (length morph, folded away inside the head when short)
  const shell = (hi ? [0.04, 0.22, 0.45, 0.68, 0.86, 1] : [0.04, 0.45, 1]).map((f) => ({
    pts: hairShellRing(HEAD.m, f, 0.006, nHead),
    ptsF: hairShellRing(HEAD.f, f, 0.006, nHead),
    ptsH: hairShellRing(HEAD.m, f, 0.022, nHead),
    skin: [BONE.HEAD, BONE.HEAD, 0],
    axis: null
  }));
  B.loft(shell, PART.HAIR, { capStart: true });
  const nLong = hi ? 14 : 6;
  const longRows = (hi ? LONG_HAIR : LONG_HAIR.filter((r, i) => i % 2 === 0)).map(([y, rx, rzF, rzB, cz]) => ({
    pts: ringY(1.64, 0.02, 0.02, 0.02, -0.03, nLong),
    ptsL: ringY(y, rx, rzF, rzB, cz, nLong, 2.2),
    skin: y > 1.56 ? [BONE.HEAD, BONE.HEAD, 0] : y > 1.47 ? [BONE.HEAD, BONE.CHEST, 0.4] : [BONE.HEAD, BONE.CHEST, 0.8],
    axis: null
  }));
  B.loft(longRows, PART.LONG_HAIR, { capEnd: true });

  // Mohawk & dreadlocks (unfolding from a point inside the head on those who wear them)
  B.loft(mohawkRows(hi ? 13 : 7, hi ? 0.42 : 0.72), PART.MOHAWK);
  for (const rope of dreadlockRopes(hi)) B.loft(rope, PART.DREADS);

  // Shoes, heel to toe (the toes bend at the ball of the foot)
  SIDES.forEach((side, k) => {
    const rows = SHOE.filter((r) => keep(r, 4)).map(([z, hw, top, sole]) => ({
      pts: shoeRing(side * HIP_X, z, hw, top, sole, nShoe),
      ptsF: shoeRing(side * HIP_X, z * 0.93, hw * 0.88, top * 0.92, sole, nShoe),
      skin: shoeSkin(z, k),
      axis: null
    }));
    B.loft(rows, PART.SHOE, { capStart: true, capEnd: true });
  });

  const geo = B.build();
  _geometryCache.set(detail, geo);
  return geo;
}

// ============================================================================
// 3. TSL MATERIAL: GPU SKINNING + PROCEDURAL CLOTHES
// ============================================================================
const COAT_COLORS = [0x2b3a52, 0x33332f, 0x8a6a44, 0x5a2f2f, 0x4f5238, 0x6a6a66, 0x222024, 0x7d3f22];
const COAT_COLORS_F = [0x7a2630, 0xb89a72, 0x2e3e5c, 0x1f1d22, 0xc9c1b2, 0x5b6b4a, 0x8c5a7a, 0x3c3c40];
const SHIRT_COLORS = [0xe8e6e0, 0xb8c4d8, 0xcfc8b8, 0x9aa7b8];
const LEG_COLORS = [0x22242c, 0x35485b, 0x51473d, 0x7c7160, 0x252526];
const LEG_COLORS_F = [0x1c1c22, 0x2f4a6e, 0x46413b, 0xcfc8bb, 0x5a2a2e];
const SKIN_COLORS = [0xc68863, 0xa96f4c, 0x8a5535, 0x6b3d24, 0xd9a077];
const HAIR_COLORS = [0x1a1512, 0x3a2a1a, 0x584022, 0x6e6862, 0x2a2624, 0x8f6d43, 0x5e3020, 0xb08a52, 0xcdb078];
// Mohawks are worn loud: black, pink, green, electric blue, flame red, bleached
const MOHAWK_COLORS = [0x16120f, 0xd81b72, 0x2aa84a, 0x1f6fd8, 0xd8421a, 0xe4d26a];

// Riders (dress.riders): jerseys and shorts of the trails, jerseys of the road, helmets
const TRAIL_COLORS = [0xb98320, 0x8c2f2a, 0x2f5d6a, 0x3a3d40, 0x5f6f3c, 0x2d4f8f];
const TRAIL_SHORTS = [0x26282a, 0x3b3f36, 0x4a4238, 0x2a3440];
const RACE_COLORS = [0xc4232a, 0x1c57a5, 0xe6e6e1, 0x1a1c1f, 0xd9b41a, 0x2a8f8a];
const HELMET_COLORS = [0xe4e5e4, 0x1b1d20, 0x54646f, 0x9aa3a6, 0x23262b, 0x7d8f86, 0xc9ccc9];
const RACE_HELMETS = [0xeeeeec, 0x17181a, 0xeeeeec, 0xb3202a, 0x2f8f3f];

// Branchless TSL palette selector from an array of hex colors and a [0..1) hash value
function pickColorFromPalette(hexArray, tNode) {
  const n = hexArray.length;
  const scaled = tNode.mul(n);
  let acc = color(hexArray[0]);
  for (let i = 1; i < n; i++) {
    acc = mix(acc, color(hexArray[i]), step(float(i), scaled));
  }
  return acc;
}

// v rotated by unit quaternion q
const qrot = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2.0));

/**
 * Material for one crowd mesh. `pose` is its storage buffer (STRIDE vec4s per instance). The vertex stage morphs the
 * bind pose (girth, female, hair & hairstyle) and skins it with two bones; the fragment stage dresses the person from
 * their seed: skin tone, hair & hairline (shaved sides under a mohawk, the ropes of dreadlocks), eyes, brows & mouth, a tailored jacket (lapels, shirt V) or casual coat (zip, hem,
 * collar), cuffs, trousers, sneakers or leather shoes with soles & laces. `dress` replaces the city's wardrobe for this
 * crowd (js/missions-fun.js: the venues' metalheads and skiers): the palettes coat, coatF, shirt, legs, legsF and hair
 * (hex lists, each optional), casual: true for no tailored jackets. `dress.riders` (js/bike-riders.js riderShape: a crowd
 * on bikes, helmets on): what they wear goes by the rig's kit, 0 the city's clothes, 1 a trail rider's (shorts, knee
 * pads, gloves), 2 a racer's (a tight jersey, black shorts, white socks, dark glasses), 3 and more a racer's in the jersey
 * dress.team[kit - 3] (hex list; js/missions-tourdesuisse.js).
 */
function createPersonMaterial(pose, dress = {}) {
  if (dress.model) return createModelPersonMaterial(pose, dress.model);
  const mat = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const base = int(instanceIndex).mul(STRIDE);
  const info = pose.element(base.add(STRIDE - 1)); // seed, female, girth, hair + 2 * hairstyle
  // w: 0..1 plain hair, 2..3 mohawk, 4..5 dreadlocks (thresholds between those ranges, safe against interpolation)
  const mohawkOf = (w) => step(1.5, w).sub(step(3.5, w));
  const dreadsOf = (w) => step(3.5, w);
  // (the kit goes with the girth: girth + 10 * kit)
  const kitOf = (z) => floor(z.div(10.0).add(0.01));
  const girthOf = dress.riders ? (z) => z.sub(kitOf(z).mul(10.0)) : (z) => z;

  mat.positionNode = Fn(() => {
    const skin = attribute('skin', 'vec4');
    const extra = attribute('extra', 'vec3');
    // hair volume on the shell (part 6), hair length on the long hair (part 7), and the mohawk (8) & the dreadlocks
    // (9) all or nothing
    const mohawk = mohawkOf(info.w);
    const dreads = dreadsOf(info.w);
    const hair = info.w.sub(mohawk.mul(2.0)).sub(dreads.mul(4.0));
    const hairAmount = mix(
      mix(
        mix(clamp(hair.mul(2.0), 0.0, 1.0), clamp(hair.mul(2.0).sub(1.0), 0.0, 1.0), step(PART.LONG_HAIR - 0.5, skin.w)),
        mohawk,
        step(PART.MOHAWK - 0.5, skin.w)
      ),
      dreads,
      step(PART.DREADS - 0.5, skin.w)
    );
    const p = attribute('position', 'vec3')
      .add(vec3(extra.x, 0.0, extra.y).mul(girthOf(info.z).sub(1.0)))
      .add(attribute('femaleDelta', 'vec3').mul(info.y))
      .add(attribute('hairDelta', 'vec3').mul(hairAmount)).toVar();
    // (a racer's helmet has no peak: folded into the shell)
    if (dress.riders) p.assign(mix(p, vec3(0.0, 1.7, 0.09), step(HELMET_PART.PEAK - 0.5, skin.w).mul(step(1.5, kitOf(info.z)))));
    const n = attribute('normal', 'vec3');
    const w = skin.z;
    const ia = base.add(int(skin.x).mul(2));
    const ib = base.add(int(skin.y).mul(2));
    const qa = pose.element(ia);
    const ta = pose.element(ia.add(1));
    const qb = pose.element(ib);
    const tb = pose.element(ib.add(1));
    normalLocal.assign(normalize(mix(qrot(qa, n), qrot(qb, n), w)));
    return mix(qrot(qa, p).mul(ta.w).add(ta.xyz), qrot(qb, p).mul(tb.w).add(tb.xyz), w);
  })();

  const vInfo = varying(info, 'vPersonInfo');
  const isPart = (partId, id) => step(abs(partId.sub(id)), 0.25);
  const lane = (salt) => fract(sin(vInfo.x.add(salt).mul(12.9898)).mul(43758.5453));
  const partOf = () => attribute('skin', 'vec4').w;

  mat.colorNode = Fn(() => {
    const partId = partOf();
    const female = vInfo.y;
    const q = attribute('position', 'vec3').toVar();
    const along = attribute('extra', 'vec3').z;

    const skinCol = pickColorFromPalette(SKIN_COLORS, lane(17.0)).toVar();
    const mohawk = mohawkOf(vInfo.w);
    const hairCol = mix(pickColorFromPalette(dress.hair || HAIR_COLORS, lane(3.0)), pickColorFromPalette(MOHAWK_COLORS, lane(3.0)), mohawk).toVar();
    const trail = dress.riders ? step(0.5, kitOf(vInfo.z)).mul(step(kitOf(vInfo.z), 1.5)) : float(0.0);
    const race = dress.riders ? step(1.5, kitOf(vInfo.z)) : float(0.0);
    const sporty = trail.add(race);
    const teamCol = () => pickColorFromPalette(dress.team, clamp(kitOf(vInfo.z).sub(2.5).div(dress.team.length), 0.0, 0.999)); // (a team's jersey: kit 3 + its number)
    const coatCol = mix(pickColorFromPalette(dress.coat || COAT_COLORS, lane(29.0)), pickColorFromPalette(dress.coatF || COAT_COLORS_F, lane(29.0)), female).toVar();
    if (dress.riders) coatCol.assign(mix(mix(coatCol, pickColorFromPalette(TRAIL_COLORS, lane(29.0)), trail), dress.team ? mix(pickColorFromPalette(RACE_COLORS, lane(29.0)), teamCol(), step(2.5, kitOf(vInfo.z))) : pickColorFromPalette(RACE_COLORS, lane(29.0)), race));
    const shirtCol = pickColorFromPalette(dress.shirt || SHIRT_COLORS, lane(71.0)).toVar();
    const legsCol = mix(pickColorFromPalette(dress.legs || LEG_COLORS, lane(47.0)), pickColorFromPalette(dress.legsF || LEG_COLORS_F, lane(47.0)), female).toVar();
    if (dress.riders) legsCol.assign(mix(mix(legsCol, pickColorFromPalette(TRAIL_SHORTS, lane(47.0)), trail), vec3(0.012, 0.012, 0.014), race));

    // Head: skin, hairline (none for the bald, a few of the short-haired men, or under a mohawk), eyes, brows, lips
    const hd = normalize(vec2(q.x, q.z.add(0.01)));
    const bald = max(step(lane(41.0), 0.08).mul(float(1.0).sub(female)).mul(step(vInfo.w, 0.45)), mohawk);
    const hairline = hd.y.mul(0.055).add(1.62).sub(hd.x.mul(hd.x).sub(hd.y.mul(hd.y)).mul(0.005)).add(bald.mul(0.3));
    const hairMask = smoothstep(hairline.sub(0.004), hairline.add(0.004), q.y);
    const front = smoothstep(0.06, 0.08, q.z);
    const eyeX = abs(abs(q.x).sub(0.031));
    const eyes = smoothstep(0.011, 0.006, eyeX).mul(smoothstep(0.0055, 0.002, abs(q.y.sub(1.627)))).mul(front);
    const brows = smoothstep(0.016, 0.01, eyeX).mul(smoothstep(0.0035, 0.0012, abs(q.y.sub(1.646)))).mul(front);
    const mouth = smoothstep(0.022, 0.014, abs(q.x)).mul(smoothstep(0.0045, 0.0015, abs(q.y.sub(1.549)))).mul(front);
    const faceCol = mix(
      skinCol.mul(float(1.0).sub(eyes.mul(0.7)).sub(brows.mul(0.45))),
      skinCol.mul(color(0xb06a5c)).mul(1.15),
      mouth.mul(0.7)
    );
    const headCol = mix(faceCol, hairCol, hairMask).toVar();
    if (dress.riders) headCol.assign(mix(headCol, vec3(0.012, 0.013, 0.016), smoothstep(0.018, 0.013, abs(q.y.sub(1.63))).mul(smoothstep(0.02, 0.045, q.z)).mul(max(race, trail.mul(step(0.5, lane(7.0))))))); // (glasses)
    const hairStrands = hairCol.mul(sin(q.x.mul(170.0).add(q.z.mul(130.0))).mul(0.06).add(0.97));
    // the bald scalp on the shell (a mohawk's sides are a little darker: shaved, not bald), the ropes of the dreadlocks
    const scalpCol = skinCol.mul(float(1.0).sub(mohawk.mul(0.08)));
    const ropes = sin(along.mul(60.0)).mul(0.13).add(0.9);
    const hairPartCol = mix(
      mix(hairStrands, hairCol.mul(ropes), isPart(partId, PART.DREADS)),
      scalpCol,
      bald.mul(step(q.y, 1.755)).mul(isPart(partId, PART.HAIR))
    );

    // Torso: collar & neck, tailored jacket (lapels, shirt V) or casual coat (zip, collar band), hem, trousers below
    const tailored = dress.casual ? float(0.0) : dress.riders ? step(0.42, lane(89.0)).mul(float(1.0).sub(sporty)) : step(0.42, lane(89.0));
    const hemY = mix(mix(0.955, 1.0, lane(61.0)), mix(0.88, 1.0, lane(61.0)), female);
    const chestFront = smoothstep(0.035, 0.075, q.z);
    const opening = q.y.sub(1.33).mul(0.42);
    const shirtV = smoothstep(1.33, 1.35, q.y).mul(smoothstep(0.004, 0.0, abs(q.x).sub(opening))).mul(chestFront).mul(tailored);
    const lapel = smoothstep(0.024, 0.009, abs(abs(q.x).sub(opening)))
      .mul(smoothstep(1.32, 1.37, q.y))
      .mul(chestFront)
      .mul(tailored)
      .mul(float(1.0).sub(shirtV));
    const zip = smoothstep(0.006, 0.0025, abs(q.x)).mul(chestFront).mul(float(1.0).sub(tailored));
    const collarBand = smoothstep(1.455, 1.48, q.y).mul(float(1.0).sub(tailored));
    const neckLine = mix(1.5, 1.49, tailored);
    const neck = smoothstep(neckLine.sub(0.004), neckLine.add(0.004), q.y);
    const hem = smoothstep(hemY.sub(0.004), hemY.add(0.004), q.y);
    const hemShade = smoothstep(hemY.add(0.035), hemY, q.y).mul(0.12);
    const jacketCol = mix(
      coatCol.mul(float(1.0).sub(lapel.mul(0.25)).sub(zip.mul(0.4)).sub(collarBand.mul(0.15)).sub(hemShade)),
      shirtCol,
      shirtV
    );
    const torsoCol = mix(mix(legsCol, jacketCol, hem), skinCol, neck);

    // Sleeves: cuffs (shirt cuff under a tailored jacket)
    const cuff = smoothstep(0.93, 0.96, along);
    const sleeveCol = mix(coatCol, mix(coatCol.mul(0.72), shirtCol, tailored), cuff).toVar();
    if (dress.riders) sleeveCol.assign(mix(sleeveCol, skinCol, smoothstep(0.0, 0.01, along.sub(mix(2.0, mix(0.6, 0.47, race), sporty))))); // (short sleeves)

    // Trousers: subtle front crease
    const crease = smoothstep(0.004, 0.0, abs(abs(q.x).sub(HIP_X))).mul(step(0.0, q.z)).mul(0.08);
    const trouserCol = legsCol.mul(float(1.0).sub(crease)).toVar();
    if (dress.riders) {
      const shorts = mix(0.5, 0.6, race), sock = mix(0.17, 0.215, race);
      const knee = smoothstep(0.415, 0.42, q.y).mul(trail).mul(step(lane(13.0), 0.7));
      const bare = mix(mix(skinCol, vec3(0.014, 0.014, 0.016), knee), mix(vec3(0.02, 0.02, 0.022), vec3(0.72, 0.72, 0.7), max(race, step(0.5, lane(19.0)))), smoothstep(sock.add(0.002), sock.sub(0.002), q.y));
      trouserCol.assign(mix(trouserCol, bare, smoothstep(shorts.add(0.002), shorts.sub(0.002), q.y).mul(sporty)));
    }

    // Shoes: sneakers or leather, soles, laces over the instep
    const sneaker = step(0.4, lane(5.0));
    const leatherCol = mix(color(0x201e1c), color(0x4a3524), lane(23.0));
    const sneakerCol = mix(color(0x252b32), color(0xc8c3b8), step(0.55, lane(31.0)));
    const upperCol = mix(leatherCol, sneakerCol, sneaker);
    const sole = smoothstep(0.024, 0.016, q.y);
    const soleCol = mix(color(0x191816), color(0xd5d1c8), sneaker);
    const laceCoord = q.z.mul(80.0);
    const laces = smoothstep(0.6, 0.75, fract(laceCoord))
      .mul(step(abs(abs(q.x).sub(HIP_X)), 0.016))
      .mul(step(0.0, q.z))
      .mul(step(q.z, 0.09))
      .mul(step(0.075, q.y))
      .mul(sneaker);
    const shoeCol = mix(mix(upperCol, soleCol, sole), color(0xb8b4aa), laces.mul(0.6));
    const handCol = dress.riders ? mix(skinCol, vec3(0.018, 0.018, 0.02), max(trail, race.mul(step(0.4, lane(53.0))))) : skinCol; // (gloves)

    const dressed = mix(
      mix(
        mix(
          mix(
            mix(mix(torsoCol, trouserCol, isPart(partId, PART.LEG)), shoeCol, isPart(partId, PART.SHOE)),
            sleeveCol,
            isPart(partId, PART.ARM)
          ),
          handCol,
          isPart(partId, PART.HAND)
        ),
        headCol,
        isPart(partId, PART.HEAD)
      ),
      hairPartCol,
      step(PART.HAIR - 0.5, partId)
    );
    if (!dress.riders) return dressed;
    const shellCol = mix(pickColorFromPalette(HELMET_COLORS, lane(37.0)), pickColorFromPalette(RACE_HELMETS, lane(37.0)), race);
    return mix(dressed, mix(vec3(0.012, 0.012, 0.013), shellCol, isPart(partId, HELMET_PART.SHELL)), step(HELMET_PART.SHELL - 0.5, partId));
  })();

  mat.roughnessNode = Fn(() => {
    const partId = partOf();
    const skin = max(isPart(partId, PART.HAND), isPart(partId, PART.HEAD));
    const leather = isPart(partId, PART.SHOE).mul(step(lane(5.0), 0.4));
    const rough = mix(mix(mix(float(0.86), float(0.55), skin), float(0.74), step(PART.HAIR - 0.5, partId)), float(0.38), leather);
    return dress.riders ? mix(rough, float(0.42), step(HELMET_PART.SHELL - 0.5, partId)) : rough;
  })();

  return mat;
}

/**
 * Material for a crowd of a converted model (js/person-models.js: a Rocketbox figure in this skeleton's bind pose, its
 * skin attribute (bone a, bone b, weight of b, part) like the lofted body's): the same two-bone skinning, without the
 * build, female & hair morphs, coloured from the model's atlas instead of the seed's wardrobe.
 */
function createModelPersonMaterial(pose, model) {
  const mat = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.8 });
  const base = int(instanceIndex).mul(STRIDE);
  mat.positionNode = Fn(() => {
    const skin = attribute('skin', 'vec4');
    const p = attribute('position', 'vec3');
    const n = attribute('normal', 'vec3');
    const ia = base.add(int(skin.x).mul(2));
    const ib = base.add(int(skin.y).mul(2));
    const qa = pose.element(ia);
    const ta = pose.element(ia.add(1));
    const qb = pose.element(ib);
    const tb = pose.element(ib.add(1));
    normalLocal.assign(normalize(mix(qrot(qa, n), qrot(qb, n), skin.z)));
    return mix(qrot(qa, p).mul(ta.w).add(ta.xyz), qrot(qb, p).mul(tb.w).add(tb.xyz), skin.z);
  })();
  const tex = texture(model.map, uv());
  mat.colorNode = tex.rgb;
  if (model.alphaTest > 0) { // (hair strands & lashes: cut out, seen from both sides)
    mat.opacityNode = tex.a;
    mat.alphaTest = model.alphaTest;
    mat.side = THREE.DoubleSide;
  }
  return mat;
}

// ============================================================================
// 4. CROWD: ONE INSTANCED, SKINNED DRAW PER LEVEL OF DETAIL
// ============================================================================
class PersonCrowd {
  /**
   * @param {number} maxCount - most people drawn at once
   * @param {{ farDistance?: number, castShadow?: boolean, dress?: object }} options - beyond farDistance (m) people use
   *   the far LOD; dress: this crowd's wardrobe (createPersonMaterial), or { model } (js/person-models.js loadPersonModel):
   *   a converted figure for everyone in it, near & far; shape: another body made of theirs ((geometry, detail) =>
   *   geometry, js/bike-riders.js: hands that hold the bars, a helmet)
   */
  constructor(maxCount, { farDistance = 34, castShadow = true, dress, shape = null } = {}) {
    this.farDistance = farDistance;
    this.lods = [1, 0].map((detail) => {
      const pose = poseBuffer(maxCount * STRIDE);
      // (a converted model, dress.model: the same geometry near & far)
      const body = dress?.model ? dress.model.geometry : buildPersonGeometry(detail);
      const geometry = shape ? shape(body, detail) : body;
      const mesh = new THREE.Mesh(geometry, createPersonMaterial(pose, dress));
      mesh.name = detail ? 'PeopleNear' : 'PeopleFar';
      mesh.count = 1; // one (degenerate) person until the first frame, so the pipelines compile up front
      mesh.frustumCulled = false;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      return { pose, mesh, count: 0, max: maxCount };
    });
    this.meshes = this.lods.map((l) => l.mesh);
  }

  begin() {
    for (const l of this.lods) l.count = 0;
  }

  add(rig, distance = 0) {
    const l = this.lods[distance > this.farDistance ? 1 : 0];
    if (l.count >= l.max) return;
    l.pose.value.array.set(rig.pose, l.count * STRIDE * 4);
    l.count++;
  }

  end() {
    for (const l of this.lods) {
      l.mesh.count = l.count;
      if (l.count === 0) continue;
      const attr = l.pose.value;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, l.count * STRIDE * 4);
      attr.needsUpdate = true;
    }
  }
}

// ============================================================================
// 5. PERSON RIG: PLANTED FOOTSTEPS, TWO-BONE IK & A GAIT THAT FOLLOWS THE FEET
// ============================================================================
const GAIT = {
  dutyWalk: 0.6, // share of the gait cycle each foot spends on the ground (a walk always has a foot down)
  dutyRun: 0.29, // ...and running (both feet off the ground in between)
  minCadence: 0.95, // gait cycles per second stepping on the spot
  startCadence: 0.72,
  turnRate: 3.4, // rad/s
  turnMost: 9, // ...and the most, when the way it goes has already turned (a stick thrown round)
  twist: 0.5, // how far the body turns over a planted foot before that pivots on its ball
  spread: 0.074, // each foot's distance from the line of travel
  toeOut: 0.09,
  flick: 0.3, // m a running foot comes up behind (`footing` of a rig: spread, toeOut and this one's own, stiff: soles that do not bend at the toes, js/snowshoe.js; walk: m a whole cycle is long at most, and only the quickest is a run, js/character/hike.js)
  heelStrike: -0.26, // foot pitch at heel strike (toes up) and toe-off (heel up)
  toeOff: 0.95,
  heelRoll: 0.14, // share of the stance spent rolling onto the sole, and when the heel comes up
  heelOff: 0.45
};
const HEEL = new THREE.Vector3(0, -ANKLE_H, -0.07); // heel contact, from the ankle
const TOE_JOINT = new THREE.Vector3(0, 0.02 - ANKLE_H, 0.135);
// On a slope: the sole lies along the ground up to this pitch (rad, ~26 degrees; steeper, the ankle no longer bends
// that far: uphill the foot is lifted onto the ball, downhill onto the heel), the most a planted foot is lifted to
// keep heel and ball out of the ground, and how far the body's slope is sampled before and behind it (m)
const SLOPE_PITCH_MAX = 0.45, SLOPE_ROLL_MAX = 0.38;
const SLOPE_LIFT_MAX = 0.06;
const SLOPE_SAMPLE = 0.5;

const PEDESTRIAN_DIVE_DURATION = 2.5;
// Time, pelvis height/pitch, chest/head pitch, hand height/forward/spread, left and right ankle height/forward,
// foot pitch. The hands catch the landing; a short prone pause leads into a push-up, one knee under the body,
// and a staggered rise. Positions are metres in the escape direction, before each person's height scaling.
const DIVE_POSES = [
  [0,    0.957, 0.035, 0.05, 0.05, 0.82, 0.03, 0.23, 0.08, 0,     0.08, 0,     0],
  [0.12, 0.79,  0.38,  0.50, 0.10, 0.76, 0.42, 0.27, 0.08, -0.06, 0.08, 0.10,  0.15],
  [0.30, 1.10,  0.88,  1.05, 0.65, 0.92, 0.76, 0.29, 0.61, -0.55, 0.72, -0.52, 0.9],
  [0.55, 0.50,  1.45,  1.46, 1.05, 0.10, 0.72, 0.32, 0.32, -0.70, 0.41, -0.64, 1.35],
  [0.72, 0.135, 1.49,  1.45, 1.10, 0.08, 0.60, 0.32, 0.16, -0.80, 0.19, -0.76, 1.4],
  [1.15, 0.135, 1.49,  1.45, 1.10, 0.08, 0.60, 0.32, 0.16, -0.80, 0.19, -0.76, 1.4],
  [1.55, 0.40,  1.10,  1.00, 0.25, 0.11, 0.57, 0.30, 0.10, -0.44, 0.12, -0.50, 0.9],
  [1.90, 0.65,  0.55,  0.60, 0.10, 0.62, 0.40, 0.27, 0.08, 0.15,  0.12, -0.35, 0.3],
  [2.20, 0.83,  0.20,  0.30, 0.08, 0.80, 0.20, 0.25, 0.08, 0.03,  0.08, -0.03, 0],
  [PEDESTRIAN_DIVE_DURATION, 0.957, 0.035, 0.05, 0.05, 0.82, 0.03, 0.23, 0.08, 0, 0.08, 0, 0]
];

const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
// How much of the heel strike shows on a foot landing on ground pitched gp (uphill, < 0: flatter, onto the whole sole)
const strikeShare = (gp) => clamp01(1 + 2.2 * gp);

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qPelvis = new THREE.Quaternion();
const _qChest = new THREE.Quaternion();
const _qUpper = new THREE.Quaternion();
const _qRoot = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _pelvis = new THREE.Vector3();
const _chest = new THREE.Vector3();
const _shoulder = new THREE.Vector3();
const _hip = new THREE.Vector3();
const _knee = new THREE.Vector3();
const _ankle = new THREE.Vector3();
const _target = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _front = new THREE.Vector3();
const _hinge = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _bx = new THREE.Vector3();
const _by = new THREE.Vector3();
const _bz = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _rootPos = new THREE.Vector3();
const _qYaw = new THREE.Quaternion();
const _qBody = new THREE.Quaternion(), _qBend = new THREE.Quaternion(), _fwdLocal = new THREE.Vector3(0, 0, 1);
const _groundFoot = new THREE.Vector3();
const _gripAlong = new THREE.Vector3();
const _gripBack = new THREE.Vector3();
const _wrist = new THREE.Vector3();

// Motion-captured clips (PersonRig.setClips; js/person-clips.js: { fps, frames, duration, data: per frame 15
// quaternions x 32767, then the hips' centre in mm, int16}): the bones' parents to chain the joints from the pelvis,
// the crossfade from one clip to the next (s)
const CLIP_PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 8, 9, 0, 11, 12, 13];
const CLIP_FADE = 0.9;
const CLIP_STRIDE = BONE_COUNT * 4 + 3;
const _clipQ = Array.from({ length: BONE_COUNT }, () => new THREE.Quaternion());
const _clipQB = Array.from({ length: BONE_COUNT }, () => new THREE.Quaternion());
const _clipJ = Array.from({ length: BONE_COUNT }, () => new THREE.Vector3());
const _clipH = new THREE.Vector3();
const _clipHB = new THREE.Vector3();
const _holdAt = new THREE.Vector3(), _holdPole = new THREE.Vector3();
// Where hands are kept (PersonRig.setHabits): each fist from the middle of the body [outwards, up, ahead] (m, in the bind pose; of the
// hips, or `chest`: of the chest), where the elbow points; wide: further out for a stout body; walks: while walking, too
const HOLDS = {
  pockets: { at: [[0.118, 0.93, 0.062], [0.118, 0.93, 0.062]], elbow: [0.6, -0.1, -0.8], wide: 0.12, walks: true },
  folded: { chest: true, at: [[-0.12, 1.225, 0.185], [-0.1, 1.175, 0.2]], elbow: [0.75, -0.75, 0.1], wide: 0.05 },
  back: { at: [[0.0, 0.99, -0.16], [0.03, 0.955, -0.175]], elbow: [0.9, 0, -0.45], wide: 0.02 },
  front: { at: [[0.0, 0.945, 0.17], [0.015, 0.965, 0.185]], elbow: [0.95, -0.1, -0.3], wide: 0.02 },
  // (something in the right hand, the left one free: an umbrella, js/umbrella.js; a pair of skis over the shoulder, a snowboard under the arm, js/ski-gear.js)
  umbrella: { chest: true, carries: true, at: [null, [0.165, 1.19, 0.215]], elbow: [0.35, -1, -0.25], wide: 0.05 },
  // (the arm over them from outside, the hand on them ahead; the poles in the left one, which swings along: `other`)
  skis: { chest: true, carries: true, other: true, at: [null, [0.165, 1.478, 0.4]], elbow: [0.9, -0.65, 0.2], wide: 0.03 },
  board: { chest: true, carries: true, at: [null, [0.265, 0.84, 0.03]], elbow: [0.7, 0, -0.7], wide: 0.1 }
};
/** What somebody with `seed` does with their hands (setHabits); `cold` 0 … 1: more and more of them in the pockets */
function habitsOf(seed, cold = 0) {
  const r = frac(seed * 5.713), own = ['pockets', 'folded', 'pockets', 'back', 'folded', 'front'][Math.floor(frac(seed * 11.37) * 6)];
  if (r < 0.55 * cold) return ['pockets'];
  return r > 0.8 ? null : own === 'pockets' ? ['pockets'] : [own, 'pockets'];
}
const frac = (v) => v - Math.floor(v);

// A clip's pose at its time: bone rotations in the bind frame (facing +Z), the hips' centre over the ground (m)
function sampleClip({ clip, t }, outQ, outH) {
  const f = Math.min(Math.max(t, 0) * clip.fps, clip.frames - 1.001);
  sampleFrame(clip, f, outQ, outH);
}

// Head and gaze, planted feet and toes stay with the solver.
const STRIDE_BONES = [BONE.PELVIS, BONE.CHEST, ...LIMB.upperArm, ...LIMB.forearm, ...LIMB.thigh, ...LIMB.shin];
// A stride omits the repeated last frame. Interpolate across the loop as well.
function sampleFrame(clip, f, outQ, outH) {
  const i = Math.floor(f), u = f - i;
  const d = clip.data, o0 = i * CLIP_STRIDE, o1 = i + 1 < clip.frames ? o0 + CLIP_STRIDE : 0;
  const count = outH ? BONE_COUNT : STRIDE_BONES.length;
  for (let k = 0; k < count; k++) {
    const b = outH ? k : STRIDE_BONES[k];
    const k0 = o0 + b * 4, k1 = o1 + b * 4;
    outQ[b].set(
      d[k0] + (d[k1] - d[k0]) * u, d[k0 + 1] + (d[k1 + 1] - d[k0 + 1]) * u,
      d[k0 + 2] + (d[k1 + 2] - d[k0 + 2]) * u, d[k0 + 3] + (d[k1 + 3] - d[k0 + 3]) * u
    ).normalize();
  }
  if (!outH) return;
  const h0 = o0 + BONE_COUNT * 4, h1 = o1 + BONE_COUNT * 4;
  outH.set(d[h0] + (d[h1] - d[h0]) * u, d[h0 + 1] + (d[h1 + 1] - d[h0 + 1]) * u, d[h0 + 2] + (d[h1 + 2] - d[h0 + 2]) * u).multiplyScalar(0.001);
}
const _strideAngles = new THREE.Euler(0, 0, 0, 'YXZ');
const _strideRoot = new THREE.Quaternion();
// Crossfade at the same point in both steps even when the source recordings have different lengths.
function sampleStride(rig) {
  const cycles = gaitCycles[rig.female], pace = rig.run * (1 + smooth(3.6, 6.4, rig.speed));
  const i = pace > 1 ? 1 : 0, a = cycles[i], b = cycles[i + 1], blend = pace - i;
  sampleFrame(a, rig.phase * a.frames, _clipQ);
  if (blend > 0.001) {
    sampleFrame(b, rig.phase * b.frames, _clipQB);
    for (const k of STRIDE_BONES) _clipQ[k].slerp(_clipQB[k], blend);
  }
}
const AX = new THREE.Vector3(1, 0, 0);
const AY = new THREE.Vector3(0, 1, 0);
const AZ = new THREE.Vector3(0, 0, 1);
const qX = (out, a) => out.setFromAxisAngle(AX, a);
const qY = (out, a) => out.setFromAxisAngle(AY, a);
const qZ = (out, a) => out.setFromAxisAngle(AZ, a);

function makeFoot(side) {
  return {
    side,
    swing: false,
    // planted: ground point under the ankle (foot flat), heading
    px: 0, py: 0, pz: 0, yaw: 0,
    // the ground's pitch along the planted foot (+ toes down, like pitch; the sole lies on it)
    gp: 0,
    gr: 0, // ...and across it (up on its left > 0); `roll`: as it is now
    roll: 0,
    // current ankle, foot pitch (+ heel up; the ground's included), toe bend (relative), ground contact 0..1
    ax: 0, ay: 0, az: 0, pitch: 0, toe: 0, contact: 1,
    // lift-off state and landing target during a swing
    w: 0, lx: 0, ly: 0, lz: 0, lyaw: 0, lpitch: 0, ltoe: 0, lground: 0,
    tx: 0, ty: 0, tz: 0, tyaw: 0,
    // from one movement into the other (a jump): how far the ankle still is from where the new one has it, dying away
    ox: 0, oy: 0, oz: 0, op: 0, fromJump: false
  };
}

class PersonRig {
  /**
   * @param {object} o - seed (dresses them), scale (height / 1.75 m), female, girth (build, ~0.9-1.15),
   *   hair (0 short .. 0.5 voluminous .. 1 long), hairstyle (HAIRSTYLE; for the city's crowds see rollHairstyle),
   *   armSwing & stride (gait personality, ~1); for a crowd of riders (js/bike-riders.js) grip: where its body's hands
   *   hold a grip, kit: what they wear (createPersonMaterial's dress.riders)
   */
  constructor({ seed = 0, scale = 1, female = false, girth = 1, hair = 0.2, hairstyle = HAIRSTYLE.PLAIN, armSwing = 1, stride = 1, grip = null, kit = 0 } = {}) {
    this.seed = seed;
    this.s = scale;
    this.female = female ? 1 : 0;
    this.girth = girth;
    this.hair = hair;
    this.armSwing = armSwing;
    this.stride = stride;
    this.stand();
    this.bind = BIND[this.female];
    this.grip = grip;
    this.placed = false;
    this.x = 0;
    this.z = 0;
    this.yaw = 0;
    this.vx = 0;
    this.vz = 0;
    this.speed = 0;
    this.gait = 0; // how much of the walking motion shows (0 standing .. 1 walking)
    this.run = 0;
    this.slope = this.tilt = 0; // the ground's rise along the way it faces and across it, to the left (tan; smoothed)
    this.steer = 0; this.headWas = null; // how fast its way bends (rad/s)
    this.lean = 0; // the hips ahead of the body's position, climbing (m)
    this.going = 0;
    this.climbing = 0; // 0 .. 1: how far the body leans into a climb
    this.phase = 0.05;
    this.pelvisY = 0;
    this.sway = 0;
    this.air = 0;
    this.leap = null; // in the air: { u: how far through the jump, run, lead: the foot ahead, high, v } (js/character/jump.js)
    this.down = null; // down again: { t: s ago, hard, run, yaw, tilt }
    this.still = null; // what the jump asks of the trunk and the arms, and `w` how much of it shows
    this.diving = false;
    this.diveGround = 0;
    this.time = seed * 7.3;
    this.feet = [makeFoot(1), makeFoot(-1)];
    this.clips = null; // (setClips)
    this.clipA = this.clipB = null;
    this.clipW = this.cycleW = 0;
    this.clipFade = 1;
    this.habits = null; // (setHabits)
    this.brolly = false; this.handAt = this.handQ = null; // an umbrella up (true), or 'skis', 'board': carried for good, and where the hand is that holds it
    this.hold = null; this.holdW = 0; this.holdT = 2 + 9 * frac(seed * 41.7); // where the hands are kept, how far they are there, how long yet
    this.twist = this.aside = this.nod = this.swing = 0; // the trunk in the gait: the shoulders against the hips, the hips' and the back's sideways bend, forward (rad); the arms' swing
    this.push = this.fwdWas = 0; // how hard it sets off (+) or brakes (-) along its way (m/s², smoothed)
    this.turn = this.bend = this.bank = this.stepping = this.rise = this.ahead = 0; // turning (rad/s; smoothed), the lean into it, stepping on the spot
    this.pose = new Float32Array(STRIDE * 4);
    this.pose.set([seed, this.female, girth + kit * 10, Math.min(1, Math.max(0, hair)) + hairstyle * 2], (STRIDE - 1) * 4);
  }

  /**
   * A new build for the same person (the player's figure, js/player-figure.js): its scale and the female or male bind
   * pose; it stands afresh where it is
   */
  setBuild({ scale = this.s, female = this.female } = {}) {
    this.s = scale;
    this.female = female ? 1 : 0;
    this.bind = BIND[this.female];
    this.pose[(STRIDE - 1) * 4 + 1] = this.female;
    this.placed = false;
  }

  get legLength() {
    return (THIGH + SHIN) * this.s;
  }

  // Standing still at (x, z) facing yaw, feet side by side on the ground
  reset(x, z, yaw, ground, owner = null) {
    const s = this.s;
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.vx = this.vz = this.speed = 0;
    this.gait = this.run = this.sway = this.air = this.lean = this.climbing = this.rise = this.turn = this.bend = this.bank = this.stepping = this.push = this.fwdWas = 0;
    this.twist = this.aside = this.nod = this.swing = 0;
    this.leap = this.down = this.still = null;
    this.airNow = this.into = this.cycleW = 0;
    this.diving = false;
    this.phase = 0.05;
    this.slope = this.groundSlope(x, z, yaw, ground, owner);
    this.tilt = this.groundSlope(x, z, yaw + Math.PI / 2, ground, owner);
    this.steer = 0; this.headWas = null;
    for (const foot of this.feet) {
      this.restPoint(foot, x, z, yaw, _v);
      foot.px = _v.x;
      foot.pz = _v.z;
      foot.py = ground(owner, _v.x, _v.z);
      foot.yaw = yaw + foot.side * this.footing.toeOut;
      foot.swing = false;
      foot.pitch = foot.toe = foot.ox = foot.oy = foot.oz = foot.op = 0;
      foot.contact = foot.bears = 1;
      foot.aimed = foot.fromJump = false;
      this.plantOnSlope(foot, ground, owner);
      this.footAnkle(foot, 0, HEEL);
    }
    this.pelvisY = (this.feet[0].py + this.feet[1].py) * 0.5 + ANKLE_H * s + this.legLength * 0.997 + (PELVIS_Y - HIP_Y) * s;
    this.placed = true;
    this.solve();
  }

  // The ground's rise (tan) along `yaw` through (x, z), SLOPE_SAMPLE before and behind
  groundSlope(x, z, yaw, ground, owner) {
    const d = SLOPE_SAMPLE * this.s;
    const sn = Math.sin(yaw) * d;
    const cs = Math.cos(yaw) * d;
    const rise = (ground(owner, x + sn, z + cs) - ground(owner, x - sn, z - cs)) / (2 * d);
    return Number.isFinite(rise) ? Math.max(-1.5, Math.min(1.5, rise)) : 0;
  }

  /** What is under the feet makes them go apart, straight ahead or stiff (GAIT.flick); none: shoes */
  stand(footing = null) { this.footing = footing || GAIT; }

  restPoint(foot, x, z, yaw, out) {
    const d = foot.side * this.footing.spread * this.s;
    return out.set(x + Math.cos(yaw) * d, 0, z - Math.sin(yaw) * d);
  }

  // Ankle of a foot planted at (px, py, pz) heading foot.yaw, its sole along the ground's pitch foot.gp, pitched by
  // `pitch` more about `pivot` (heel or toe joint)
  footAnkle(foot, pitch, pivot) {
    const s = this.s;
    const sn = Math.sin(foot.yaw);
    const cs = Math.cos(foot.yaw);
    const gp = foot.gp;
    // the pivot on the sole lying along the ground (the point under the ankle stays at (px, py, pz))
    const ry = (pivot.y + ANKLE_H) * s;
    const rz = pivot.z * s;
    const cg = Math.cos(gp);
    const sg = Math.sin(gp);
    const oy = ry * cg - rz * sg;
    const oz = ry * sg + rz * cg;
    // ...and the ankle from it, turned by the whole pitch
    const pyl = pivot.y * s;
    const pzl = pivot.z * s;
    const cp = Math.cos(gp + pitch);
    const sp = Math.sin(gp + pitch);
    const vy = -pyl * cp + pzl * sp;
    const vz = -pyl * sp - pzl * cp;
    foot.ax = foot.px + sn * (oz + vz);
    foot.ay = foot.py + oy + vy;
    foot.az = foot.pz + cs * (oz + vz);
    foot.pitch = gp + pitch;
    foot.roll = foot.gr;
    if (foot.gr) { // (the sole tipped to the slope across it, about the point under the ankle)
      const h = ANKLE_H * s, off = Math.sin(foot.gr) * h;
      foot.ax -= cs * off; foot.az += sn * off; foot.ay -= (1 - Math.cos(foot.gr)) * h;
    }
  }

  // How a sole heading `yaw` lies at (x, z): along the body's slope, but level on a stair's tread
  solePitch(x, z, yaw, ground, owner) {
    const k = this.slope * Math.cos(yaw - this.yaw);
    if (Math.abs(k) > 0.15) {
      const here = ground(owner, x, z), d = 0.07 * this.s, sn = Math.sin(yaw) * d, cs = Math.cos(yaw) * d;
      if (Math.min(Math.abs(ground(owner, x + sn, z + cs) - here), Math.abs(ground(owner, x - sn, z - cs) - here)) < 0.002) return 0;
    }
    return Math.max(-SLOPE_PITCH_MAX, Math.min(SLOPE_PITCH_MAX, -Math.atan(k)));
  }

  // ...and across it: walking along a hillside the sole lies on it with both its edges, as far as an ankle tips
  soleRoll(x, z, yaw, ground, owner) {
    const a = yaw - this.yaw, k = this.tilt * Math.cos(a) - this.slope * Math.sin(a);
    if (Math.abs(k) < 0.03) return 0;
    const d = 0.05 * this.s, sn = Math.sin(yaw) * d, cs = Math.cos(yaw) * d;
    if (Math.abs(ground(owner, x + cs, z - sn) - ground(owner, x - cs, z + sn)) < 0.002) return 0; // (level where it stands: a pavement beside its kerb, a stair)
    return Math.max(-SLOPE_ROLL_MAX, Math.min(SLOPE_ROLL_MAX, Math.atan(k)));
  }

  // The ground's pitch for a foot about to plant at (px, pz) heading foot.yaw (foot.gp): the body's slope along the
  // foot, and (px, py, pz) lifted as far as heel and ball would otherwise reach into the ground
  plantOnSlope(foot, ground, owner) {
    const s = this.s;
    const gp = this.solePitch(foot.px, foot.pz, foot.yaw, ground, owner);
    foot.gp = gp;
    foot.gr = this.soleRoll(foot.px, foot.pz, foot.yaw, ground, owner);
    const sn = Math.sin(foot.yaw);
    const cs = Math.cos(foot.yaw);
    const t = Math.tan(gp);
    let lift = 0;
    for (const d of [HEEL.z * s, TOE_JOINT.z * s]) {
      const h = ground(owner, foot.px + sn * d, foot.pz + cs * d);
      lift = Math.max(lift, h - (foot.py - d * t));
    }
    foot.py += Math.min(lift, SLOPE_LIFT_MAX * s);
  }

  /**
   * Walk the body to ground position (x, z), turning towards `heading`. `ground(owner, x, z)` gives the walking
   * surface's height anywhere around. `air` lifts the body off the ground (jumps). Set `updatePose` false for hidden
   * pedestrians: their gait and planted feet still advance, while bone transforms wait until they are drawn.
   * `diveTime` is elapsed seconds in an evasive dive, or -1 for ordinary locomotion.
   */
  update(dt, x, z, heading, ground, owner = null, air = 0, updatePose = true, diveTime = -1) {
    if (!this.placed || Math.hypot(x - this.x, z - this.z) > 3) {
      this.reset(x, z, heading, ground, owner);
      if (diveTime < 0) return;
    }
    dt = Math.min(Math.max(dt, 1e-4), 0.1);
    const s = this.s;
    this.time += dt;
    this.advanceClips(dt);
    this.advanceHands(dt);

    if (diveTime >= 0) {
      if (!this.diving) this.diveGround = ground(owner, this.x, this.z);
      const groundY = ground(owner, x, z);
      // Crossing a curb in flight changes the landing surface, without stepping the whole airborne body.
      // Travel ends before .55 s; settle exactly onto the surface by the prone pose at .72 s.
      this.diveGround += (groundY - this.diveGround) * (diveTime >= 0.72 ? 1 : 1 - Math.exp(-dt / 0.06));
      this.diving = true;
      this.x = x;
      this.z = z;
      this.yaw = wrap(this.yaw + Math.max(-10 * dt, Math.min(10 * dt, wrap(heading - this.yaw))));
      this.vx = this.vz = this.speed = this.gait = this.run = this.air = 0;
      if (updatePose) this.solveDive(diveTime, this.diveGround);
      return;
    }
    if (this.diving) {
      this.pelvisYaw = this.pelvisRoll = this.spreadF = 0;
      this.pelvisTilt = 0.035;
      this.reset(x, z, this.yaw, ground, owner);
      return;
    }

    // Body velocity (smoothed) and heading
    const kv = 1 - Math.exp(-dt / 0.1);
    const dx = x - this.x, dz = z - this.z;
    // How fast the way itself bends (rad/s): the body goes round with it instead of after it, and the feet are set where it will lead
    // (a heading that jumps is a new way, not a bend)
    const veer = wrap(heading - (this.headWas ?? heading));
    this.headWas = heading;
    this.steer += ((Math.abs(veer) < 0.2 ? Math.max(-GAIT.turnRate, Math.min(GAIT.turnRate, veer / dt)) : 0) - this.steer) * (1 - Math.exp(-dt / 0.05));
    const round = this.steer * dt, vx = this.vx * Math.cos(round) + this.vz * Math.sin(round), vz = this.vz * Math.cos(round) - this.vx * Math.sin(round);
    this.vx = vx + (dx / dt - vx) * kv;
    this.vz = vz + (dz / dt - vz) * kv;
    this.x = x;
    this.z = z;
    const speed = (this.speed = Math.hypot(this.vx, this.vz));
    const yawErr = wrap(heading - this.yaw);
    // (it sets into a turn and out of it softly, the quicker the further it goes past where the body looks)
    const most = lerp(GAIT.turnRate, GAIT.turnMost, smooth(0.35, 1.3, Math.abs(yawErr)));
    const wish = Math.max(-most, Math.min(most, this.steer + yawErr * 11));
    this.turn += (wish - this.turn) * (1 - Math.exp(-dt / 0.045));
    const turned = Math.abs(this.turn * dt) > Math.abs(yawErr) && this.turn * yawErr >= 0 ? yawErr : this.turn * dt;
    this.yaw = wrap(this.yaw + turned);
    this.bend += (this.turn - this.bend) * (1 - Math.exp(-dt / 0.13));
    this.ahead += (Math.max(-0.75, Math.min(0.75, this.turn * 0.24)) - this.ahead) * (1 - Math.exp(-dt / 0.09)); // (the eyes)
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const fwdSpeed = this.vx * sinY + this.vz * cosY;
    // (setting off one leans into it, the hips ahead of the feet; braking they stay behind, the feet go out in front)
    this.push += (Math.max(-9, Math.min(9, (fwdSpeed - this.fwdWas) / dt)) - this.push) * (1 - Math.exp(-dt / 0.09));
    this.fwdWas = fwdSpeed;
    const into = Math.max(-0.24, Math.min(0.26, Math.atan(this.push / 9.81) * 0.5)) * (1 - smooth(1.2, 5, Math.abs(this.turn)));

    this.gait += (Math.min(1, speed / 0.9) - this.gait) * (1 - Math.exp(-dt / 0.22));
    const strides = this.footing.walk || 0;
    this.run += (smooth(strides ? 3.4 : 1.9, strides ? 4.8 : 3.2, speed) - this.run) * (1 - Math.exp(-dt / 0.3));
    const run = this.run;
    const follow = gaitCycles && !this.footing.stiff ? smooth(0.2, 1.15, fwdSpeed) * (1 - smooth(1, 6, Math.abs(this.turn))) : 0;
    this.cycleW += (follow - this.cycleW) * (1 - Math.exp(-dt / 0.12));
    const duty = lerp(GAIT.dutyWalk, GAIT.dutyRun - 0.07 * smooth(4.5, 8, speed), run);
    // the ground's slope along the way the body faces (feet plant along it, the hips and the chest lean into it)
    if (air <= 0.03) {
      this.slope += (this.groundSlope(x, z, this.yaw, ground, owner) - this.slope) * (1 - Math.exp(-dt / 0.15));
      this.tilt += (this.groundSlope(x, z, this.yaw + Math.PI / 2, ground, owner) - this.tilt) * (1 - Math.exp(-dt / 0.15)); // (and across it, up to the left > 0)
    }
    const climb = Math.max(0, this.slope); // uphill
    const descent = smooth(0.04, 0.4, -this.slope); // downhill

    // Airborne (jumping): off the ball of the foot, the knees drawn up or a long step, down onto the balls (js/character/jump.js)
    const airWas = this.airNow || 0;
    this.airNow = air;
    this.air += (air - this.air) * (1 - Math.exp(-dt / 0.04));
    if (air > 0.03) {
      this.bank -= this.bank * (1 - Math.exp(-dt / 0.15)); // (upright again on the way)
      this.fly(dt, dx, dz, air, (air - airWas) / dt, fwdSpeed, ground(owner, x, z), updatePose);
      return;
    }
    if (this.leap) this.touchDown(x, z, fwdSpeed, duty, ground, owner);
    const fell = this.down && landing((this.down.t += dt), this.down.hard, this.down.run);
    if (!fell) this.down = null;
    if (this.still) {
      this.still.w = fell ? fell.arm : this.still.w * Math.exp(-dt / 0.08);
      this.still.chest += ((fell ? fell.chest : 0) - this.still.chest) * (1 - Math.exp(-dt / 0.05));
      if (this.still.w < 0.004 && !fell) this.still = null;
    }

    // Cadence: the walking gait cycle shortens with speed (step length ~0.61 v^0.57 m); running ~1.5 cycles/s jogging,
    // ~2 sprinting
    const moving = speed > 0.08;
    const back = smooth(0.15, 0.7, -fwdSpeed); // (walking backwards: short steps, down on the ball, then the heel)
    let f = 0;
    if (moving) {
      const walkF = Math.max(Math.pow(speed, 0.43) / (1.22 * s * this.stride), strides ? speed / (strides * s) : 0);
      const runF = (1.3 + 0.13 * (speed - 3)) / Math.sqrt(s);
      // up and down, shorter and quicker steps
      f = Math.max(GAIT.startCadence, lerp(walkF, runF, run)) * (1 + (strides ? 0.15 : 0.35) * smooth(0, 0.6, climb) + (strides ? 0.1 : lerp(0.75, 0.4, run)) * descent) * (1 + 0.4 * back);
      if (this.push < -0.4 && speed < 3) f = Math.max(f, 1.55); // (coming to a stand: quick last steps, nobody stays in a lunge)
    } else {
      let unsettled = Math.abs(yawErr) > 0.12, far = false;
      for (const foot of this.feet) {
        this.restPoint(foot, x, z, this.yaw, _v);
        const off = Math.hypot((foot.swing ? foot.ax : foot.px) - _v.x, (foot.swing ? foot.az : foot.pz) - _v.z);
        if (off > 0.07 * s) unsettled = true;
        if (off > 0.16 * s) far = true;
        if (Math.abs(wrap(foot.yaw - this.yaw - foot.side * this.footing.toeOut)) > 0.25) unsettled = true;
        if (foot.swing) unsettled = true;
      }
      if (unsettled) f = this.halting = far ? 1.5 : Math.max(GAIT.minCadence, (this.halting || 0) - 1.5 * dt); else this.halting = 0;
    }
    if (Math.abs(yawErr) > 0.12) f = Math.max(f, GAIT.minCadence);
    // turning, quicker steps: no foot stands while the body turns far over it
    const turning = Math.abs(this.turn);
    if (turning > 0.4) f = Math.max(f, Math.min(1.9, (Math.abs(this.turn - this.steer) * duty) / 0.8), Math.min(1.5, (Math.abs(this.steer) * duty) / 1.02)); // (a bend that is seen coming takes fewer: the feet are set into it)
    this.stepping += ((moving || f === 0 ? 0 : 1) - this.stepping) * (1 - Math.exp(-dt / (f > 0 ? 0.07 : 0.2)));
    const onBall = 0.62 * smooth(0.12, 0.55, climb) * this.gait; // (up a steep slope a foot comes down on its ball)

    // Advance the cycle: feet lift off when their phase passes the duty factor, land when it wraps
    const prev = this.phase;
    this.phase = (this.phase + f * dt) % 1;
    const tSwing = f > 0 ? (1 - duty) / f : 0.4;
    const tStance = f > 0 ? duty / f : 0.6;
    const landFrac = lerp(lerp(0.36, 0.33, run), 0.52, back) * (1 + 0.05 * descent); // feet land a good third of the stance's travel ahead of the hips (downhill further: they are not left up behind)
    const g = this.gait;
    const heelOff = lerp(GAIT.heelOff, 0.24, run); // (running, the heel is up again before the hips are far past it)
    // A longer stride needs an earlier recovery. Fold the leg behind, then drive the knee through
    // before the lower leg unfolds. Keep the shorter swing on steep ground or in snowshoes.
    const drive = this.footing.stiff ? 0 : run * smooth(1.8, 4.5, fwdSpeed) * (1 - smooth(0.08, 0.5, Math.abs(this.slope)));
    const cycle = this.cycleW * (this.down ? smooth(0.04, 0.28, this.down.t) : 1);
    if (cycle > 0.001) sampleStride(this);
    const freeStep = this.footing === GAIT ? cycle * (1 - smooth(0.04, 0.28, Math.abs(this.slope))) * (1 - smooth(0.3, 2.5, turning)) : 0;

    for (let i = 0; i < 2; i++) {
      const foot = this.feet[i];
      const off = i === 0 ? 0 : 0.5;
      const lp0 = (prev + off) % 1;
      const lp = (this.phase + off) % 1;
      if (f > 0 && foot.swing && lp < lp0) {
        // touch down on the target
        foot.swing = false;
        foot.fromJump = false;
        foot.px = foot.tx;
        foot.py = foot.ty;
        foot.pz = foot.tz;
        foot.yaw = foot.swingYaw ?? foot.tyaw;
        foot.raise = onBall;
        this.plantOnSlope(foot, ground, owner);
      } else if (f > 0 && !foot.swing && lp >= duty && lp >= lp0) {
        // lift off
        foot.swing = true;
        foot.aimed = false;
        foot.swingYaw = foot.yaw;
        foot.lx = foot.ax;
        foot.ly = foot.ay;
        foot.lz = foot.az;
        foot.lyaw = foot.yaw;
        foot.lpitch = foot.pitch;
        foot.lroll = foot.roll;
        foot.ltoe = foot.toe;
        foot.lground = foot.py;
      }

      if (foot.swing) {
        // After a jump the free leg starts halfway through the cycle, already moving with the body.
        const w = (foot.w = foot.fromJump ? clamp01(2 * lp - 1) : clamp01((lp - duty) / (1 - duty)));
        // Where to land: under the hips' future position, ahead by the share of the next stance's travel
        const tRem = (1 - w) * (foot.fromJump ? 0.5 / f : tSwing);
        const ahead = most * (tRem + 0.25 * tStance);
        const yawPred = this.yaw + Math.max(-ahead, Math.min(ahead, wrap(heading - this.yaw))) + this.steer * tRem;
        // (in a bend: from here along its arc, and set down turned as far as the body will be over it half-way)
        const half = this.steer * tRem * 0.5, wx = this.vx * Math.cos(half) + this.vz * Math.sin(half), wz = this.vz * Math.cos(half) - this.vx * Math.sin(half);
        const lx = x + wx * tRem, lz = z + wz * tRem, onto = Math.max(-0.42, Math.min(0.42, this.steer * tStance * 0.5));
        const sn = Math.sin(yawPred);
        const cs = Math.cos(yawPred);
        const lead = fwdSpeed * tStance * landFrac - Math.min(0, into) * 0.55 * s * Math.min(1, speed);
        const lat = foot.side * this.footing.spread * s;
        // (a way that changes under a foot in the air: it goes over to the new place, it is not there at once)
        let tx = lx + sn * lead + cs * lat, tz = lz + cs * lead - sn * lat;
        const tyaw = yawPred + onto + foot.side * this.footing.toeOut;
        // (in a bend the outer foot, once behind, comes to lie inside of the way: it lands that much further out, and never across the other)
        const wide = Math.max(0, Math.min(0.11 * s, -foot.side * this.turn * fwdSpeed * tStance * tStance * 0.21));
        const apart = wide + this.across(foot, tx + cs * foot.side * wide - lx, tz - sn * foot.side * wide - lz, sn, cs);
        tx += cs * foot.side * apart;
        tz -= sn * foot.side * apart;
        const over = foot.aimed ? 1 - Math.exp(-dt / 0.045) : 1;
        foot.aimed = true;
        foot.tx = lerp(foot.tx, tx, over);
        foot.tz = lerp(foot.tz, tz, over);
        foot.tyaw = over === 1 ? tyaw : wrap(foot.tyaw + wrap(tyaw - foot.tyaw) * over);
        foot.ty = ground(owner, foot.tx, foot.tz);
        // the ground's pitch where it lands, from the body's slope (planted, it is lifted clear: plantOnSlope)
        const tgp = this.solePitch(foot.tx, foot.tz, foot.tyaw, ground, owner);

        // Landing pose (heel strike; uphill flatter, onto the whole sole), then the swing from the lift-off pose to it
        const sx = foot.px, sy = foot.py, sz = foot.pz, syaw = foot.yaw, sgp = foot.gp, sgr = foot.gr;
        foot.px = foot.tx;
        foot.py = foot.ty;
        foot.pz = foot.tz;
        foot.yaw = foot.tyaw;
        foot.gp = tgp;
        foot.gr = this.soleRoll(foot.tx, foot.tz, foot.tyaw, ground, owner);
        foot.dl = Math.abs(lead) + 0.015 * s * g; // (how far from under the hip it lands)
        const strike = GAIT.heelStrike * g * (1 - run * 0.5) * strikeShare(tgp) * (1 - 2 * back) * (1 - smooth(0, 0.3, onBall)) + onBall;
        this.footAnkle(foot, strike, strike > 0 ? TOE_JOINT : HEEL);
        const ex = foot.ax, ey = foot.ay, ez = foot.az, tgr = foot.gr;
        foot.px = sx;
        foot.py = sy;
        foot.pz = sz;
        foot.yaw = syaw;
        foot.gp = sgp;
        foot.gr = sgr;
        foot.roll = lerp(foot.lroll || 0, tgr, smooth(0.1, 0.9, w));

        const roll = w * w * (3 - 2 * w);
        // A shorter backswing at speed. After a leap start with forward velocity and ease to rest.
        const e = foot.fromJump ? w + w * w * (1 - w)
          : lerp(roll, smooth(0.12, 1, w), run - drive) + drive * 0.4 * (w - roll);
        const stepLen = Math.hypot(ex - foot.lx, ez - foot.lz);
        // foot clearance; running, the heel flicks up behind early in the swing; stepping up a kerb or a stair, as
        // much again as the step rises over the slope the body walks on
        const rise = foot.ty - foot.lground - this.slope * ((foot.tx - foot.px) * sinY + (foot.tz - foot.pz) * cosY);
        const clearance =
          (0.03 + 0.055 * (1 - 0.6 * descent) * Math.min(1, stepLen / (0.9 * s))) * s * (1 - run) + run * this.footing.flick * (1 - 0.65 * descent) * s * (1 - smooth(0.2, 0.42, (foot.ly - foot.lground) / s)) + Math.max(0, rise) * 1.15; // (one that is up already, down from a leap, comes up no further)
        const arc = Math.sin(Math.PI * w);
        const bump = lerp(arc * (1.12 - 0.3 * w), Math.pow(Math.sin(Math.PI * Math.pow(w, 0.68)), 1.35), run);
        const fold = drive * (0.18 + 0.3 * smooth(3.5, 7, speed)) * arc * arc;
        foot.ax = lerp(foot.lx, ex, e);
        foot.ay = lerp(foot.ly, ey, e) + clearance * (bump + fold);
        foot.az = lerp(foot.lz, ez, e);
        if (freeStep > 0.001 && !foot.fromJump) {
          // The ankle traces a loop around the planted leg. Fade back to the terrain target
          // at both ends, and leave a foot stepping onto a kerb to the clearance solver.
          const weight = freeStep * arc * arc * (1 - smooth(0.025, 0.1, Math.abs(rise)));
          _v.set(0, -THIGH, 0).applyQuaternion(_clipQ[LIMB.thigh[i]])
            .add(_v2.set(0, -SHIN, 0).applyQuaternion(_clipQ[LIMB.shin[i]]));
          const side = (foot.side * HIP_X + _v.x) * s;
          const along = _v.z * s;
          const reach = weight * (0.6 - 0.32 * run);
          foot.ax = lerp(foot.ax, x + cosY * side + sinY * along, reach);
          foot.az = lerp(foot.az, z - sinY * side + cosY * along, reach);
          foot.ay = lerp(foot.ay, this.pelvisY + (_v.y + HIP_Y - PELVIS_Y) * s, weight * (0.54 - 0.34 * run));
        }
        // (the body turns on meanwhile: the leg comes round with it, not across behind the other)
        const round = this.across(foot, foot.ax - x, foot.az - z, sinY, cosY) * smooth(0, lerp(0.3, 0.14, run), w);
        foot.ax += cosY * foot.side * round;
        foot.az -= sinY * foot.side * round;
        foot.pitch = foot.lpitch * (1 - smooth(0, 0.5, w)) + (tgp + strike) * smooth(0.35, 1, w) - 0.12 * g * arc * (1 - run);
        foot.toe = foot.ltoe * (1 - smooth(0, 0.3, w));
        // (never the long way round, and no further from where the body looks than a hip turns)
        const aim = this.yaw + Math.max(-0.75, Math.min(0.75, wrap(foot.lyaw + wrap(foot.tyaw - foot.lyaw) * e - this.yaw)));
        foot.swingYaw = wrap(foot.swingYaw + Math.max(-14 * dt, Math.min(14 * dt, wrap(aim - foot.swingYaw))));
        foot.contact = Math.max(0.25 * (1 - smooth(0, 0.2, w)), smooth(0.82, 1, w));
      } else {
        // Stance: roll onto the sole, then up onto the toes (handing the body's weight over to the other foot)
        const u = clamp01(lp / duty);
        // the body turned far over it: the foot turns after it, on its ball
        const over = wrap(foot.yaw - this.yaw - foot.side * this.footing.toeOut);
        if (Math.abs(over) > GAIT.twist) {
          const by = (Math.abs(over) - GAIT.twist) * -Math.sign(over) * (1 - Math.exp(-dt / 0.07));
          const ball = TOE_JOINT.z * s;
          foot.px += Math.sin(foot.yaw) * ball;
          foot.pz += Math.cos(foot.yaw) * ball;
          foot.yaw = wrap(foot.yaw + by);
          foot.px -= Math.sin(foot.yaw) * ball;
          foot.pz -= Math.cos(foot.yaw) * ball;
        }
        // (nor does a foot that pushes off stay across behind the other: its ball gives way, little by little)
        if (u > 0.4 && turning > 0.4) {
          const out = this.across(foot, foot.px - x, foot.pz - z, sinY, cosY) * smooth(0.4, 0.8, u) * (1 - Math.exp(-dt / 0.035)) * foot.side;
          foot.px += cosY * out;
          foot.pz -= sinY * out;
        }
        let pitch = 0;
        let pivot = HEEL;
        if (u < GAIT.heelRoll) {
          const t = 1 - u / GAIT.heelRoll;
          pitch = GAIT.heelStrike * g * (1 - run * 0.5) * strikeShare(foot.gp) * t * t * (1 - 2 * back);
          if (pitch > 0) pivot = TOE_JOINT;
        } else if (u > heelOff) {
          const t = (u - heelOff) / (1 - heelOff);
          pitch = GAIT.toeOff * g * Math.pow(t, lerp(1.6, 1.45, run)) * (1 - 0.8 * back);
          pivot = TOE_JOINT;
        }
        pitch *= pitch > 0 ? 1 - 0.55 * descent : 1;
        // (up a steep slope the ankle is soon bent as far as it goes: the heel comes up, one climbs on the ball)
        foot.raise = climb < 0.12 ? 0 : Math.max(0, Math.min(0.8, (foot.raise || 0) + ((foot.bent || 0) - 0.5) * smooth(0.12, 0.3, climb) * (1 - Math.exp(-dt / 0.05))));
        if (foot.raise > 0 && foot.raise > pitch) { pitch = foot.raise; pivot = TOE_JOINT; }
        this.footAnkle(foot, pitch, pivot);
        foot.toe = pitch > 0 && !this.footing.stiff ? -pitch : 0;
        foot.swingYaw = foot.yaw;
        // running, a foot carries the body only until mid-stance; behind the hips the leg just pushes off
        foot.contact = 1 - 0.75 * smooth(lerp(GAIT.heelOff, 0.3, run), lerp(1, 0.62, run), u) * Math.max(g, run);
        foot.stance = Math.sin(Math.PI * u);
      }
      if (foot.swing) foot.stance = 0;
      foot.bears = lerp(foot.bears ?? foot.contact, foot.contact, 1 - Math.exp(-dt / (foot.contact > (foot.bears ?? 0) ? 0.018 - 0.006 * descent : 0.05))); // (a knee takes the weight, and lets go of it, in a moment)
      this.settle(foot, dt);
    }

    // Pelvis: as high as the planted legs reach, never above a slightly bent standing height; sways over the foot
    // carrying the weight
    const left = this.feet[0];
    const right = this.feet[1];
    const zl = (left.ax - x) * sinY + (left.az - z) * cosY;
    const zr = (right.ax - x) * sinY + (right.az - z) * cosY;
    const spreadF = (zl - zr) / s; // > 0 with the left foot ahead
    const latL = (left.ax - x) * cosY - (left.az - z) * sinY;
    const latR = (right.ax - x) * cosY - (right.az - z) * sinY;
    const cSum = left.contact + right.contact;
    const swayTarget = cSum > 0.01 ? ((left.contact * latL + right.contact * latR) / cSum) * 0.42 * g * (1 - run * 0.6) : 0;
    this.sway += (swayTarget - this.sway) * (1 - Math.exp(-dt / 0.12));

    this.pelvisYaw = Math.max(-0.13, Math.min(0.13, -0.13 * spreadF * g));
    // into a bend the whole body leans over its feet, as far as the pace asks (at most ~16 degrees)
    const bankMost = lerp(0.1, 0.28, smooth(1.5, 5, speed));
    const bankTo = Math.max(-bankMost, Math.min(bankMost, Math.atan((fwdSpeed * this.bend) / 9.81) * 0.55));
    this.bank += (bankTo - this.bank) * (1 - Math.exp(-dt / 0.1));
    // uphill, the hips forward over the leading foot, tipped into the climb
    const climbing = smooth(0, 0.6, climb) * Math.max(g, run);
    const descending = smooth(0, 0.6, -this.slope) * Math.max(g, run);
    this.lean = 0.09 * s * climbing + 0.32 * s * into * Math.min(1, speed) - 0.05 * s * descending * run - (fell ? fell.back * s : 0);
    this.climbing = climbing;
    this.going = smooth(0.04, 0.4, -this.slope); // (downhill: nobody runs leaning into the valley)
    this.pelvisTilt = 0.035 + 0.035 * g + 0.12 * run + 0.12 * climbing - 0.05 * descending - 0.06 * run * this.going + 0.55 * into + (fell ? fell.tilt : 0);
    if (this.down && this.down.t < 0.09) {
      const recover = smooth(0, 0.09, this.down.t);
      this.pelvisYaw = lerp(this.down.yaw, this.pelvisYaw, recover);
      this.pelvisTilt = lerp(this.down.tilt, this.pelvisTilt, recover);
    }
    this.into = into;
    this.spreadF = spreadF;
    // The trunk goes through every step: the shoulders against the hips, a little after them, the back bending over the leg that
    // carries, a nod as a foot comes down; how much of it is everybody's own
    const loose = (0.85 + 0.35 * frac(this.seed * 5.31)) * g, after = 1 - Math.exp(-dt / 0.065), soft = 1 - Math.exp(-dt / 0.05), stride = Math.max(-1, Math.min(1, spreadF / 0.95)) * 0.95;
    this.twist += (stride * (0.32 - 0.05 * run) * loose - this.twist) * after;
    this.aside += ((left.contact - right.contact) * 0.075 * loose * (1 - run * 0.45) - this.aside) * after;
    this.nod += ((stride * stride * 0.17 - 0.03) * loose * (1 - run * 0.5) - this.nod) * soft;
    // At speed the opposite arm comes forward as the knee drives up, before the foot reaches out.
    const pump = drive > 0 ? (0.82 + 0.28 * smooth(3, 7, speed)) * Math.cos(2 * Math.PI * (this.phase + 0.22)) : 0;
    this.swing += (lerp(spreadF, pump, drive * 0.8) - this.swing) * soft;
    this.pelvisRoll = this.aside;
    if (cycle > 0.001) {
      // Use the rotation and drop of the supporting hip before checking leg reach. Keep the
      // forward lean, height and foot contacts under the control of the terrain solver.
      const hips = _strideAngles.setFromQuaternion(_clipQ[BONE.PELVIS]);
      this.pelvisYaw = lerp(this.pelvisYaw, hips.y, cycle * 0.52);
      this.pelvisRoll = lerp(this.pelvisRoll, hips.z, cycle * 0.65);
    }
    this.setPelvisRotation();

    // (a foot coming down weighs in where it lands; on a slope, each as high as the slope there is under the body)
    const lY = this.footGround(left, x, z, sinY, cosY);
    const rY = this.footGround(right, x, z, sinY, cosY);
    const groundAvg = cSum > 0.01 ? (left.contact * lY + right.contact * rY) / cSum : (lY + rY) * 0.5;
    // knees all but straight standing, ~15 degrees at mid-stance; on a slope both knees bend more
    const bend = lerp(lerp(0.997, 0.989, g), 0.965, run) - 0.015 * climbing - 0.025 * descending + 0.07 * Math.min(0, into) * Math.min(1, speed);
    // running: the legs give under the landing (lowest at mid-stance), the body floats between steps
    const compress = run * s * (0.125 * Math.max(left.stance || 0, right.stance || 0) - 0.03) + (fell ? fell.dip * s : 0);
    let target = groundAvg + ANKLE_H * s + this.legLength * bend + (PELVIS_Y - HIP_Y) * s - compress;
    // (on a slope no leg gets to its full length: there a knee locks, and snaps as the leg takes the weight or lets go of it)
    const sideways = smooth(0.05, 0.4, Math.abs(this.tilt)) * Math.max(g, run), slant = Math.max(Math.min(1, 1.4 * climbing) * 0.03, Math.min(1, 1.4 * descending) * 0.016, sideways * 0.016);
    const reach = this.legLength * (0.997 - slant), onto = this.legLength * (0.997 - slant * 1.9);
    const hard = [Infinity, Infinity];
    const ideal = target;
    for (let i = 0; i < 2; i++) {
      const foot = this.feet[i];
      this.hipOffset(i, _v);
      const across = this.sway + this.bankShift();
      const hx = x + cosY * across + sinY * this.lean + _v.x;
      const hz = z - sinY * across + cosY * this.lean + _v.z;
      const d = Math.hypot(foot.ax - hx, foot.az - hz);
      const top = foot.ay + Math.sqrt(Math.max(0, reach * reach - d * d)) - _v.y;
      if (foot.contact > 0.97) hard[i] = top;
      if (foot.swing && foot.w > 0.3) {
        // about to land: down to where that leg will reach, by the time it does
        const land = foot.ty + ANKLE_H * s + Math.sqrt(Math.max(0, onto * onto - foot.dl * foot.dl)) - _v.y;
        target = Math.min(target, lerp(ideal, Math.min(ideal, land), smooth(lerp(0.3, 0.1, descending), lerp(0.92, 0.72, descending), foot.w)));
      }
      // (a foot rolling off may come up off the ground, on a slope much less)
      target = Math.min(target, top + (1 - foot.contact) * lerp(0.35, 1.5, run) * (1 - 0.75 * Math.max(climbing, descending)));
    }
    // a foot rolling off far behind (a long stride, a slope) lowers the hips at most a hand's width: beyond, its toes
    // leave the ground (the planted feet's hard limit still holds)
    target = Math.max(target, ideal - (0.1 + 0.07 * descending) * s);
    // (after it like on a spring, no jolt as a foot comes down; a planted leg's reach is the end of it)
    const from = this.pelvisY;
    const w0 = 34;
    const n = Math.max(1, Math.ceil(dt / 0.009));
    for (let k = 0, h = dt / n; k < n; k++) {
      this.rise += ((target - this.pelvisY) * w0 * w0 - 2 * w0 * this.rise) * h;
      this.pelvisY += this.rise * h;
    }
    const cap = Math.min(hard[0], hard[1]);
    if (this.pelvisY > cap) {
      this.pelvisY = cap;
      this.rise = Math.max(-1.5, Math.min(this.rise, (cap - from) / dt));
    }
    if (updatePose) this.solve(cycle);
  }

  // What is left of the way from the movement before into this one
  settle(foot, dt) {
    if (!foot.ox && !foot.oy && !foot.oz && !foot.op) return;
    const k = Math.exp(-dt / 0.055);
    foot.ox *= k; foot.oy *= k; foot.oz *= k; foot.op *= k;
    if (Math.abs(foot.ox) + Math.abs(foot.oy) + Math.abs(foot.oz) + Math.abs(foot.op) < 0.002) foot.ox = foot.oy = foot.oz = foot.op = 0;
    foot.ax += foot.ox; foot.ay += foot.oy; foot.az += foot.oz; foot.pitch += foot.op;
  }

  /** In the air, `air` m over the ground at `floor`, going up at `v` m/s */
  fly(dt, dx, dz, air, v, fwdSpeed, floor, updatePose) {
    const { x, z } = this, s = this.s, base = floor + air, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), first = !this.leap;
    if (first) {
      const ahead = (f) => (f.ax - x) * sn + (f.az - z) * cs, [l, r] = this.feet;
      // Push off the planted foot. Between strides both are up: keep the leading leg in front.
      const lead = l.swing !== r.swing ? (l.swing ? 0 : 1) : ahead(l) > ahead(r) ? 0 : 1;
      this.leap = { u: 0, run: smooth(1.3, 3.4, fwdSpeed), lead, high: 0, v: 0 };
      this.still = { arms: null, chest: 0, head: 0, w: this.still ? this.still.w : 0 };
      this.down = null;
      // Carry the last stride relative to the previous root, including the first frame's travel.
      for (const f of this.feet) {
        f.wx = f.ax - x + dx; f.wy = f.ay - floor; f.wz = f.az - z + dz; f.wp = f.pitch;
        f.wyaw = f.swing ? f.swingYaw : f.yaw; f.wtoe = f.toe;
        f.ox = f.oy = f.oz = f.op = 0;
      }
      this.hipsWere = this.pelvisY - floor;
    }
    const L = this.leap;
    L.v = first ? Math.max(-1, v) : lerp(L.v, v, 1 - Math.exp(-dt / 0.025));
    L.high = Math.max(L.high, smooth(0.06, 0.55, air + (L.v > 0 ? L.v * L.v / 29 : 0)));
    L.u = flight(L.u, L.v, air);
    L.t = (L.t || 0) + dt;
    const lift = smooth(0, 0.19, L.t);
    const P = inTheAir(L.u, L.run, L.lead, L.high);
    this.gait += ((L.run > 0.5 ? 1 : 0) - this.gait) * (1 - Math.exp(-dt / 0.2));
    for (let i = 0; i < 2; i++) {
      const foot = this.feet[i], [ahead, up, pitch] = P.feet[i];
      this.restPoint(foot, x, z, this.yaw, _v);
      foot.swing = foot.fromJump = false;
      foot.px = _v.x + sn * ahead * s;
      foot.pz = _v.z + cs * ahead * s;
      foot.py = base + up * s;
      foot.yaw = wrap(foot.wyaw + wrap(this.yaw + foot.side * this.footing.toeOut - foot.wyaw) * lift);
      foot.contact = foot.gp = foot.gr = foot.stance = 0;
      this.footAnkle(foot, pitch, pitch > 0 ? TOE_JOINT : HEEL);
      foot.toe = lerp(foot.wtoe, pitch > 0.5 ? -0.35 * (pitch - 0.5) : 0, lift);
      foot.ax = lerp(x + foot.wx, foot.ax, lift);
      foot.ay = lerp(base + foot.wy, foot.ay, lift);
      foot.az = lerp(z + foot.wz, foot.az, lift);
      foot.pitch = lerp(foot.wp, foot.pitch, lift);
      foot.bears *= Math.exp(-dt / 0.05);
    }
    const [up, tilt, chest, head] = P.body, S = this.still, soft = 1 - Math.exp(-dt / 0.06);
    S.w += (1 - S.w) * (1 - Math.exp((-dt / 0.065) * smooth(-0.02, 0.1, L.t))); // (the arms and the head set off, they are not there at once)
    S.chest += (chest - S.chest) * soft; S.head = head; S.arms = P.arms;
    this.spreadF *= Math.exp(-dt / 0.1); this.pelvisYaw = lerp(this.pelvisYaw || 0, (L.lead ? 0.16 : -0.16) * L.run, soft); this.pelvisRoll = this.aside *= 1 - soft; this.nod *= 1 - soft; this.swing *= 1 - soft; this.twist = lerp(this.twist, -1.75 * this.pelvisYaw, soft);
    this.pelvisTilt = lerp(this.pelvisTilt ?? 0.035, tilt, soft);
    this.lean *= 1 - soft; this.sway *= 1 - soft; this.climbing *= 1 - soft; this.rise = 0;
    const to = ANKLE_H * s + this.legLength * 0.985 + (PELVIS_Y - HIP_Y) * s + up * s;
    this.hipsWere = lerp(this.hipsWere, to, soft * lift);
    this.pelvisY = base + this.hipsWere;
    if (updatePose) {
      const weight = this.cycleW * (1 - S.w);
      if (weight > 0.001) sampleStride(this);
      this.solve(weight);
    }
  }

  /** The ground again: out of a run onto the foot ahead, the other already on its way; else on both */
  touchDown(x, z, fwdSpeed, duty, ground, owner) {
    const L = this.leap, s = this.s, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), on = L.run > 0.5 && fwdSpeed > 1.2;
    this.leap = null;
    this.down = { t: 0, hard: Math.min(1.35, Math.max(0.15, -L.v / 5.2)) * Math.max(0.3, L.high), run: on ? 1 : 0, yaw: this.pelvisYaw, tilt: this.pelvisTilt };
    this.rise = Math.max(-2, L.v * 0.4);
    if (on) this.phase = L.lead === 0 ? 0.001 : 0.501;
    for (let i = 0; i < 2; i++) {
      const foot = this.feet[i], ax = foot.ax, ay = foot.ay, az = foot.az, pitch = foot.pitch;
      if (on && i !== L.lead) { // (in the middle of its swing)
        // Its old target is a jump's length behind it.
        foot.aimed = false; foot.swingYaw = foot.yaw;
        foot.swing = true; foot.lx = ax; foot.ly = ay; foot.lz = az; foot.lyaw = foot.yaw; foot.lpitch = pitch; foot.ltoe = foot.toe; foot.lground = ground(owner, x, z);
        foot.fromJump = true;
        continue;
      }
      this.restPoint(foot, x, z, this.yaw, _v);
      const ahead = Math.max(-0.06, Math.min(0.5, ((ax - _v.x) * sn + (az - _v.z) * cs) / s)) * (on ? 1 : 0.5) * s;
      foot.swing = false; foot.px = _v.x + sn * ahead; foot.pz = _v.z + cs * ahead; foot.py = ground(owner, foot.px, foot.pz);
      foot.contact = 1;
      this.plantOnSlope(foot, ground, owner);
      this.footAnkle(foot, 0, HEEL);
      foot.ox = ax - foot.ax; foot.oy = Math.max(0, ay - foot.ay); foot.oz = az - foot.az; foot.op = pitch - foot.pitch;
    }
  }

  /** How far (m) a foot at (dx, dz) from the body has to go outwards to stay on its own side */
  across(foot, dx, dz, sinY, cosY) {
    return Math.max(0, this.footing.spread * 0.75 * this.s - foot.side * (dx * cosY - dz * sinY));
  }

  // How far the hips are towards the inside of the bend (the feet stay outside)
  bankShift() {
    return Math.sin(this.bank) * this.legLength * 0.45;
  }

  // The ground a foot stands on (or, swinging, lands on), carried along the body's slope to under the body
  footGround(foot, x, z, sinY, cosY) {
    const fx = foot.swing ? foot.tx : foot.px;
    const fz = foot.swing ? foot.tz : foot.pz;
    return (foot.swing ? foot.ty : foot.py) - this.slope * ((fx - x) * sinY + (fz - z) * cosY) - this.tilt * ((fx - x) * cosY - (fz - z) * sinY);
  }

  setPelvisRotation() {
    qY(_qPelvis, this.yaw + this.pelvisYaw);
    _qPelvis.multiply(qZ(_q, this.pelvisRoll - this.bank * 0.6)).multiply(qX(_q, this.pelvisTilt));
  }

  // Hip joint relative to the pelvis joint (out.y < 0: the hips are below it)
  hipOffset(i, out) {
    const j = this.bind;
    return out.copy(j[LIMB.thigh[i]]).sub(j[BONE.PELVIS]).multiplyScalar(this.s).applyQuaternion(_qPelvis);
  }

  writeBone(b, q, p) {
    const s = this.s;
    _v2.copy(this.bind[b]).applyQuaternion(q).multiplyScalar(s);
    const o = b * 8;
    const a = this.pose;
    a[o] = q.x;
    a[o + 1] = q.y;
    a[o + 2] = q.z;
    a[o + 3] = q.w;
    a[o + 4] = p.x - _v2.x;
    a[o + 5] = p.y - _v2.y;
    a[o + 6] = p.z - _v2.z;
    a[o + 7] = s;
  }

  // Bone rotation whose +Y points `up` (from the child joint to this one) and +Z towards `front`
  basis(up, front, out) {
    _by.copy(up).normalize();
    _bz.copy(front).addScaledVector(_by, -front.dot(_by));
    if (_bz.lengthSq() < 1e-8) _bz.set(0, 0, 1).addScaledVector(_by, -_by.z);
    _bz.normalize();
    _bx.crossVectors(_by, _bz);
    _m.makeBasis(_bx, _by, _bz);
    return out.setFromRotationMatrix(_m);
  }

  // Two-bone leg IK from the hip to the ankle target, knee towards the foot's heading
  solveLeg(i, hip, ankleTarget, footYaw) {
    const s = this.s;
    const l1 = THIGH * s;
    const l2 = SHIN * s;
    _v.subVectors(ankleTarget, hip);
    let dist = _v.length();
    const dn = _v.divideScalar(dist || 1), dist0 = dist;
    dist = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min((l1 + l2) * 0.9999, dist));
    _pole.set(Math.sin(footYaw) + Math.sin(this.yaw), 0, Math.cos(footYaw) + Math.cos(this.yaw));
    _pole.addScaledVector(dn, -_pole.dot(dn));
    if (_pole.lengthSq() < 1e-8) _pole.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    _pole.normalize();
    // (a leg that carries nothing is never quite straight: at its full length a knee is stiff, and snaps as it comes off it)
    const loose = 1 - smooth(0.5, 0.97, this.feet[i].bears ?? this.feet[i].contact), most = (l1 + l2) * (1 - 0.025 * loose), near = (l1 + l2) * (1 - 0.1 * loose);
    if (loose > 0.001 && dist0 > near) dist = Math.min(dist, most - (most - near) * Math.exp((near - dist0) / (most - near)));
    const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    _knee.copy(hip).addScaledVector(dn, l1 * cosA).addScaledVector(_pole, l1 * sinA);
    _ankle.copy(hip).addScaledVector(dn, dist);
    this.reachError = Math.max(this.reachError || 0, _ankle.distanceTo(ankleTarget));
    if (this.feet[i].contact > 0.97) this.stanceReachError = Math.max(this.stanceReachError || 0, _ankle.distanceTo(ankleTarget));
    // (both bones turn about the knee's hinge: a front of their own holds however far the leg is folded up behind)
    _hinge.crossVectors(dn, _pole).normalize();
    _v2.subVectors(hip, _knee);
    this.writeBone(LIMB.thigh[i], this.basis(_v2, _front.crossVectors(_v2, _hinge), _q), hip);
    _v2.subVectors(_knee, _ankle);
    this.writeBone(LIMB.shin[i], this.basis(_v2, _front.crossVectors(_v2, _hinge), _q), _knee);
    return _ankle;
  }

  // A foot in the air hangs from its shin (after solveLeg(): _knee): it comes up towards it no further than an ankle bends
  hang(foot, ankle, footYaw) {
    const free = 1 - smooth(0.15, 0.55, foot.bears ?? foot.contact);
    const shin = Math.atan2((_knee.x - ankle.x) * Math.sin(footYaw) + (_knee.z - ankle.z) * Math.cos(footYaw), _knee.y - ankle.y), up = shin - foot.pitch;
    foot.bent = up;
    if (free <= 0) return foot.pitch;
    return up > 0.1 ? foot.pitch + (up - 0.1 - 0.25 * (1 - Math.exp((0.1 - up) / 0.25))) * free : foot.pitch;
  }

  // Grounded escape animation, independent of the walking gait and evaluated only for visible people.
  solveDive(time, groundY) {
    const s = this.s;
    const j = this.bind;
    let frame = 0;
    while (frame < DIVE_POSES.length - 2 && time > DIVE_POSES[frame + 1][0]) frame++;
    const a = DIVE_POSES[frame];
    const b = DIVE_POSES[frame + 1];
    const t = smooth(a[0], b[0], time);
    const pitch = lerp(a[2], b[2], t);
    const footPitch = lerp(a[12], b[12], t);
    const footClearance = ANKLE_H * Math.cos(footPitch) + 0.208 * Math.sin(footPitch);
    qY(_qRoot, this.yaw);
    _qPelvis.copy(_qRoot).multiply(qX(_q, pitch));
    _pelvis.set(this.x, groundY + lerp(a[1], b[1], t) * s, this.z);
    this.pelvisY = _pelvis.y;
    this.writeBone(BONE.PELVIS, _qPelvis, _pelvis);
    _qChest.copy(_qRoot).multiply(qX(_q, lerp(a[3], b[3], t)));
    _chest.copy(j[BONE.CHEST]).sub(j[BONE.PELVIS]).multiplyScalar(s).applyQuaternion(_qPelvis).add(_pelvis);
    this.writeBone(BONE.CHEST, _qChest, _chest);
    _qa.copy(_qRoot).multiply(qX(_q, lerp(a[4], b[4], t)));
    _v.copy(j[BONE.HEAD]).sub(j[BONE.CHEST]).multiplyScalar(s).applyQuaternion(_qChest).add(_chest);
    this.writeBone(BONE.HEAD, _qa, _v);

    for (let i = 0; i < 2; i++) {
      const side = SIDES[i];
      _shoulder.copy(j[LIMB.upperArm[i]]).sub(j[BONE.CHEST]).multiplyScalar(s).applyQuaternion(_qChest).add(_chest);
      _target.set(side * lerp(a[7], b[7], t), lerp(a[5], b[5], t), lerp(a[6], b[6], t))
        .multiplyScalar(s).applyQuaternion(_qRoot);
      _target.x += this.x;
      _target.y += groundY;
      _target.z += this.z;
      _pole.set(side * 0.9, 0.25, -0.5).applyQuaternion(_qRoot);
      this.solveDiveLimb(LIMB.upperArm[i], LIMB.forearm[i], _shoulder, _target,
        UPPER_ARM * s, (FOREARM + 0.07) * s, side * ARM_BIND_ABDUCTION);

      _hip.copy(j[LIMB.thigh[i]]).sub(j[BONE.PELVIS]).multiplyScalar(s).applyQuaternion(_qPelvis).add(_pelvis);
      const ankleIndex = 8 + i * 2;
      _target.set(side * GAIT.spread, Math.max(footClearance, lerp(a[ankleIndex], b[ankleIndex], t)), lerp(a[ankleIndex + 1], b[ankleIndex + 1], t))
        .multiplyScalar(s).applyQuaternion(_qRoot);
      _target.x += this.x;
      _target.y += groundY;
      _target.z += this.z;
      // Knees fold towards the chest, then tuck beneath the hips for the rise. A little outward bend keeps
      // the knees clear of the pavement when the body is lying flat.
      _pole.set(side * 0.45 * Math.sin(pitch), -0.2 * Math.sin(pitch), Math.cos(pitch)).applyQuaternion(_qRoot);
      this.solveDiveLimb(LIMB.thigh[i], LIMB.shin[i], _hip, _target, THIGH * s, SHIN * s);
      _qa.copy(_qRoot).multiply(qX(_q, footPitch));
      this.writeBone(LIMB.foot[i], _qa, _ankle);
      _v.copy(j[LIMB.toe[i]]).sub(j[LIMB.foot[i]]).multiplyScalar(s).applyQuaternion(_qa).add(_ankle);
      this.writeBone(LIMB.toe[i], _qa, _v);
    }
  }

  // Two-bone reach with an explicit bend direction for the bracing arms and folded legs of the dive.
  solveDiveLimb(upper, lower, root, target, l1, l2, bindTilt = 0) {
    _v.subVectors(target, root);
    const length = _v.length();
    _v.divideScalar(length || 1);
    const dist = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min((l1 + l2) * 0.999, length));
    _pole.addScaledVector(_v, -_pole.dot(_v)).normalize();
    const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
    _knee.copy(root).addScaledVector(_v, l1 * cosA).addScaledVector(_pole, l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
    _ankle.copy(root).addScaledVector(_v, dist);
    _front.set(0, 0, 1).applyQuaternion(_qChest);
    this.basis(_v2.subVectors(root, _knee), _front, _qUpper).multiply(qZ(_q, -bindTilt));
    this.writeBone(upper, _qUpper, root);
    this.basis(_v2.subVectors(_knee, _ankle), _front, _q2).multiply(qZ(_q, -bindTilt));
    this.writeBone(lower, _q2, _knee);
  }

  // Bones of the whole body from the feet, pelvis and gait state (world space)
  solve(cycle = 0) {
    const s = this.s;
    const j = this.bind;
    const g = this.gait;
    const run = this.run;
    const yaw = this.yaw;
    if (this.pelvisYaw === undefined) {
      this.pelvisYaw = this.pelvisRoll = 0;
      this.pelvisTilt = 0.035;
      this.spreadF = 0;
    }
    this.setPelvisRotation();
    const lean = this.lean || 0;
    const across = this.sway + this.bankShift();
    _pelvis.set(this.x + Math.cos(yaw) * across + Math.sin(yaw) * lean, this.pelvisY, this.z - Math.sin(yaw) * across + Math.cos(yaw) * lean);
    this.writeBone(BONE.PELVIS, _qPelvis, _pelvis);

    // Chest counter-rotates against the pelvis, leans into the walk; the head stays level, looking ahead
    const still = this.still; // (a jump's own)
    const idle = 1 - g;
    // the eyes go into a turn first, the shoulders after them, the hips last
    const lead = this.ahead;
    const breathe = Math.sin(this.time * 1.7) * 0.008 * idle;
    _qChest.copy(_qPelvis)
      .multiply(qY(_q, this.twist + lead * 0.5))
      .multiply(qX(_q, lerp(0.03 + 0.03 * g + 0.14 * run + 0.16 * this.climbing - 0.2 * run * this.going + 0.3 * (this.into || 0) + this.nod + breathe, 0, still ? still.w : 0) + (still ? still.chest : 0)))
      .multiply(qZ(_q, -1.6 * this.aside - this.bank * 0.45 + lead * 0.12));
    if (cycle > 0.001) {
      // Carry the recording into the bend and the climb. The head still looks independently.
      _strideRoot.copy(qY(_q, yaw + lead * 0.5))
        .multiply(qZ(_q, -this.bank + lead * 0.12))
        .multiply(qX(_q, 0.85 * this.into + 0.28 * this.climbing));
      _qChest.slerp(_qa.multiplyQuaternions(_strideRoot, _clipQ[BONE.CHEST]), 0.72 * cycle);
      // Take both arms relative to the resulting chest, keeping the figure's own limb lengths.
      _strideRoot.copy(_qChest).multiply(_qa.copy(_clipQ[BONE.CHEST]).invert());
    }
    _chest.copy(j[BONE.CHEST]).sub(j[BONE.PELVIS]).multiplyScalar(s).applyQuaternion(_qPelvis).add(_pelvis);
    this.writeBone(BONE.CHEST, _qChest, _chest);

    const look = Math.sin(this.time * 0.37 + this.seed) * 0.25 * idle * idle + 0.15 * g * (1 - run) * Math.tanh(2.6 * (0.6 * Math.sin(this.time * 0.53 + this.seed * 9) + 0.5 * Math.sin(this.time * 0.91 + this.seed * 23))); // (who walks looks about too)
    qY(_qa, yaw + look + lead + 0.2 * (this.twist + this.pelvisYaw)).multiply(qZ(_q, -this.bank * 0.35 - 0.25 * this.aside)).multiply(qX(_q, 0.05 - 0.1 * run + 0.35 * this.nod + (still ? still.head * still.w : 0)));
    _v.copy(j[BONE.HEAD]).sub(j[BONE.CHEST]).multiplyScalar(s).applyQuaternion(_qChest).add(_chest);
    this.writeBone(BONE.HEAD, _qa, _v);
    if (this.trackHead) { // (a mission's headlamp, js/missions-hike.js)
      this.headPosition = (this.headPosition || new THREE.Vector3()).copy(_v);
      this.headQuaternion = (this.headQuaternion || new THREE.Quaternion()).copy(_qa);
    }

    // Arms swing against the legs (elbows bend more on the forward swing, ~90 degrees running)
    const swingAmp = 0.42 * this.armSwing * g * (1 + run * 0.6);
    for (let i = 0; i < 2; i++) {
      const side = SIDES[i];
      let flex = 0.06 + 0.16 * run - side * this.swing * swingAmp + idle * 0.02;
      let abduction = 0.1 + (this.girth - 1) * 0.35 + run * 0.08;
      let elbow = 0.2 + 0.55 * Math.max(0, flex) + 0.1 * g + run * 1.05;
      if (still?.arms) { const [up, out, bend] = still.arms[i]; flex = lerp(flex, up, still.w); abduction = lerp(abduction, out, still.w); elbow = lerp(elbow, bend, still.w); }
      _shoulder.copy(j[LIMB.upperArm[i]]).sub(j[BONE.CHEST]).multiplyScalar(s).applyQuaternion(_qChest).add(_chest);
      _qUpper.copy(_qChest).multiply(qZ(_q, side * (abduction - ARM_BIND_ABDUCTION))).multiply(qX(_q, -flex));
      _q2.copy(_qUpper).multiply(qX(_q, -elbow));
      if (cycle > 0.001) {
        const weight = cycle * (0.78 - 0.14 * run);
        _qUpper.slerp(_qa.multiplyQuaternions(_strideRoot, _clipQ[LIMB.upperArm[i]]), weight);
        _q2.slerp(_qa.multiplyQuaternions(_strideRoot, _clipQ[LIMB.forearm[i]]), weight);
        // The shoulder glides with the arm. Leave room for the hand to pass the hip.
        const forward = -side * this.swing;
        _shoulder.add(_v.set(0, 0.012 * forward, 0.025 * forward).multiplyScalar(s * cycle).applyQuaternion(_qChest));
        const open = (0.035 + 0.055 * this.female + 0.2 * (this.girth - 1)) * cycle;
        _qa.setFromAxisAngle(_v.set(Math.sin(yaw), 0, Math.cos(yaw)), side * open);
        _qUpper.premultiply(_qa);
        _q2.premultiply(_qa);
      }
      this.writeBone(LIMB.upperArm[i], _qUpper, _shoulder);
      _v.copy(j[LIMB.forearm[i]]).sub(j[LIMB.upperArm[i]]).multiplyScalar(s).applyQuaternion(_qUpper).add(_shoulder);
      this.writeBone(LIMB.forearm[i], _q2, _v);
    }

    // Legs: IK to the ankles, then the feet & toes
    for (let i = 0; i < 2; i++) {
      const foot = this.feet[i];
      const footYaw = foot.swing ? foot.swingYaw : foot.yaw;
      _hip.copy(j[LIMB.thigh[i]]).sub(j[BONE.PELVIS]).multiplyScalar(s).applyQuaternion(_qPelvis).add(_pelvis);
      _target.set(foot.ax, foot.ay, foot.az);
      const ankle = this.solveLeg(i, _hip, _target, footYaw), pitch = this.hang(foot, ankle, footYaw);
      qY(_qa, footYaw); if (foot.roll) _qa.multiply(qZ(_q, foot.roll)); _qa.multiply(qX(_q, pitch));
      this.writeBone(LIMB.foot[i], _qa, ankle);
      _v.copy(j[LIMB.toe[i]]).sub(j[LIMB.foot[i]]).multiplyScalar(s).applyQuaternion(_qa).add(ankle);
      qY(_q2, footYaw); if (foot.roll) _q2.multiply(qZ(_q, foot.roll)); _q2.multiply(qX(_q, pitch + foot.toe));
      this.writeBone(LIMB.toe[i], _q2, _v);
    }
    if (this.clipW > 0.001 && this.clipA) this.applyClip();
    if (this.holdW > 0.002) this.keepHands();
  }

  /**
   * Motion-captured clips (js/person-clips.js) this person shows while standing: one after another (a random one next,
   * crossfaded), blended in as the walk stops and out as it starts again. null: none (the procedural stance).
   */
  setClips(clips) {
    this.clips = clips && clips.length ? clips : null;
  }

  /**
   * Where this person keeps their hands while they stand about (HOLDS; one after another, with nothing in between), and in
   * the pockets while they walk too. Only for whoever carries nothing. null: they hang
   */
  setHabits(habits) { this.habits = habits && habits.length ? habits : null; }

  advanceHands(dt) {
    if (!this.habits && !this.holdW && !this.brolly) return;
    if (typeof this.brolly === 'string') { this.hold = this.held = this.brolly; this.holdW = 1; this.holdT = 2; return; }
    if (HOLDS[this.hold]?.carries && this.hold !== 'umbrella') { this.hold = null; this.holdW = 0; }
    if (this.brolly || this.hold === 'umbrella') { // (up for as long as it rains, walking or standing)
      const up = this.brolly && !this.diving && !this.leap && !this.down;
      if (up && this.held !== 'umbrella' && this.holdW > 0.01) { this.holdW = Math.max(0, this.holdW - dt / 0.4); return; } // (first out of the pockets)
      if (up) { this.hold = this.held = 'umbrella'; this.holdT = 2; } else this.hold = null;
      this.holdW += Math.max(-dt / 0.4, Math.min(dt / 0.8, (up ? 1 : 0) - this.holdW));
      if (up || this.brolly) return;
    }
    const free = !this.habits || this.diving || this.leap || this.down || this.run > 0.15 || (this.hold && !HOLDS[this.hold].walks && this.gait > 0.12);
    if ((this.holdT -= dt) < 0 || (free && this.hold && this.holdT > 1.2)) {
      const r = frac(Math.sin(this.time * 7.31 + this.seed * 51.7) * 9173.13);
      if (this.hold || free) { this.hold = null; this.holdT = 1.2 + 5 * r * r; } else {
        const goes = this.gait > 0.12, list = goes ? this.habits.filter((h) => HOLDS[h].walks && frac(r * 31.7) < 0.35) : this.habits; // (on the way most let their arms swing)
        this.hold = list.length ? (this.held = list[Math.floor(r * list.length)]) : null;
        this.holdT = list.length ? 9 + 22 * frac(r * 7.7) : 6 + 10 * r;
      }
    }
    this.holdW += Math.max(-dt / 0.55, Math.min(dt / 0.8, (this.hold ? 1 : 0) - this.holdW));
  }

  /** After solve(): the hands where HOLDS has them, over what the arms do */
  keepHands() {
    const h = HOLDS[this.held], a = this.pose, s = this.s, w = this.holdW * this.holdW * (3 - 2 * this.holdW), j = this.bind, o = (h.chest ? BONE.CHEST : BONE.PELVIS) * 8;
    for (let i = 0; i < 2; i++) {
      if (!h.at[i]) continue;
      const side = SIDES[i], [x, y, z] = h.at[i], [ex, ey, ez] = h.elbow, u = LIMB.upperArm[i], f = LIMB.forearm[i];
      _clipQ[u].fromArray(a, u * 8); _clipQ[f].fromArray(a, f * 8);
      _qRoot.fromArray(a, o);
      _holdAt.set(side * (x + (this.girth - 1) * h.wide), y, z).multiplyScalar(s).applyQuaternion(_qRoot); _holdAt.x += a[o + 4]; _holdAt.y += a[o + 5]; _holdAt.z += a[o + 6];
      if (h.carries) { (this.handAt ??= new THREE.Vector3()).copy(_holdAt); (this.handQ ??= new THREE.Quaternion()).copy(_qRoot); }
      this.reachArm(i, _holdAt, _holdPole.set(side * ex, ey, ez).applyQuaternion(_qRoot));
      if (h.other) { // (where the free hand is)
        const k = LIMB.forearm[1 - i], free = SIDES[1 - i], l = FOREARM + 0.07;
        (this.otherAt ??= new THREE.Vector3()).copy(j[k]); this.otherAt.x += free * Math.sin(ARM_BIND_ABDUCTION) * l; this.otherAt.y -= Math.cos(ARM_BIND_ABDUCTION) * l;
        this.otherAt.multiplyScalar(s).applyQuaternion(_q2.fromArray(a, k * 8)); this.otherAt.x += a[k * 8 + 4]; this.otherAt.y += a[k * 8 + 5]; this.otherAt.z += a[k * 8 + 6];
      }
      if (w > 0.999) continue;
      const S = _clipJ[u].copy(_shoulder);
      _qUpper.copy(_clipQ[u]).slerp(_q2.fromArray(a, u * 8), w); _clipQ[f].slerp(_q2.fromArray(a, f * 8), w);
      this.writeBone(u, _qUpper, S);
      _clipJ[f].copy(j[f]).sub(j[u]).multiplyScalar(s).applyQuaternion(_qUpper).add(S);
      this.writeBone(f, _clipQ[f], _clipJ[f]);
    }
  }

  // The clips' time & weights, every update: the weight follows standing (no gait, not in the air or a dive)
  advanceClips(dt) {
    const target = this.clips && !this.diving && !this.leap && !this.down && this.air <= 0.001 ? Math.max(0, 1 - this.gait * 4) * (1 - this.stepping) : 0;
    this.clipW += (target - this.clipW) * (1 - Math.exp(-dt / (this.leap ? 0.06 / smooth(-0.02, 0.1, this.leap.t || 0) : this.airNow > 0.03 ? 0.075 : lerp(0.22, 0.09, this.stepping))));
    if (target === 0 && this.clipW < 0.001) {
      this.clipA = this.clipB = null; // (a fresh clip the next time it stands)
      return;
    }
    if (!this.clips) return;
    // (everybody stands in a few ways of their own, mostly quietly, and hardly twice the same one after the other)
    const pick = () => {
      const r = frac(Math.sin(this.time * 12.9898 + this.seed * 78.233) * 43758.5453), n = this.clips.length, own = Math.floor(frac(this.seed * 17.31) * n);
      const k = r < 0.34 ? 0 : (own + [0, 1, 3][Math.floor((r - 0.34) / 0.2201)]) % n;
      return this.clips[n > 1 && this.clips[k] === this.clipA?.clip ? (k + 1) % n : k];
    };
    if (!this.clipA || !this.clips.includes(this.clipA.clip)) {
      const clip = pick();
      // (a random moment of a clip that starts while it stands already, its start when it comes to a stop)
      const t = this.clipW > 0.5 ? 0 : frac(this.seed * 3.17 + this.time * 0.11) * clip.duration * 0.7;
      this.clipB = this.clipA && this.clipW > 0.001 ? this.clipA : null;
      this.clipA = { clip, t };
      this.clipFade = this.clipB ? 0 : 1;
    }
    const a = this.clipA;
    a.t += dt;
    if (this.clipB) this.clipB.t = Math.min(this.clipB.t + dt, this.clipB.clip.duration);
    this.clipFade = Math.min(1, this.clipFade + dt / CLIP_FADE);
    if (a.t > a.clip.duration - CLIP_FADE) {
      this.clipB = a;
      this.clipA = { clip: pick(), t: 0 };
      this.clipFade = 0;
    }
  }

  /**
   * After solve(): the clips' pose over the procedural one by clipW. Each bone turns towards the clip's rotation (about
   * the person's yaw), the pelvis towards the clip's hips over the ground between the feet, and the joints chain from
   * the pelvis with this person's own bind joints & scale.
   */
  applyClip() {
    const w = this.clipW, s = this.s, a = this.pose, j = this.bind;
    sampleClip(this.clipA, _clipQ, _clipH);
    if (this.clipB && this.clipFade < 1) {
      sampleClip(this.clipB, _clipQB, _clipHB);
      const old = 1 - smooth(0, 1, this.clipFade);
      for (let b = 0; b < BONE_COUNT; b++) _clipQ[b].slerp(_clipQB[b], old);
      _clipH.lerp(_clipHB, old);
    }
    qY(_qa, this.yaw);
    // the procedural pelvis joint, the clip's
    _qPelvis.set(a[0], a[1], a[2], a[3]);
    _pelvis.copy(j[BONE.PELVIS]).applyQuaternion(_qPelvis).multiplyScalar(s).add(_v.set(a[4], a[5], a[6]));
    const groundY = (this.feet[0].py + this.feet[1].py) * 0.5;
    for (let b = 0; b < BONE_COUNT; b++) _clipQ[b].premultiply(_qa);
    _v.copy(_clipH).multiplyScalar(s).applyQuaternion(_qa).add(_v2.set(this.x, groundY, this.z));
    _v2.set(0, PELVIS_Y - HIP_Y, 0).multiplyScalar(s).applyQuaternion(_clipQ[BONE.PELVIS]).add(_v);
    _pelvis.lerp(_v2, w);
    for (let b = 0; b < BONE_COUNT; b++) {
      const o = b * 8;
      if (b === LIMB.foot[0] || b === LIMB.foot[1]) {
        // a foot that stands lies flat on the ground (the capture's own feet slope by some ten degrees); one on its toes stays there
        _q.set(a[o], a[o + 1], a[o + 2], a[o + 3]);
        const up = _v.set(0, 1, 0).applyQuaternion(_clipQ[b]), flat = _v2.set(0, 1, 0).applyQuaternion(_q), lift = Math.min(1, Math.max(0, (up.angleTo(flat) - 0.27) / 0.25));
        _q2.setFromUnitVectors(up, flat).slerp(_q.identity(), lift * lift * (3 - 2 * lift));
        _clipQ[b].premultiply(_q2);
        _clipQ[b + 1].premultiply(_q2); // (its toes)
      }
      _clipQB[b].set(a[o], a[o + 1], a[o + 2], a[o + 3]).slerp(_clipQ[b], w);
    }
    _clipJ[0].copy(_pelvis);
    this.writeBone(0, _clipQB[0], _pelvis);
    for (let b = 1; b < BONE_COUNT; b++) {
      const p = CLIP_PARENT[b];
      _clipJ[b].copy(j[b]).sub(j[p]).multiplyScalar(s).applyQuaternion(_clipQB[p]).add(_clipJ[p]);
      this.writeBone(b, _clipQB[b], _clipJ[b]);
    }
  }

  /**
   * Riding a bicycle: `root` (Object3D) is the bike frame (pose in its parent's space, e.g. the scene; its origin on the
   * ground between the wheels), `crank` the pedal crank angle. Seat, bars and bottom bracket in the frame's space
   * (metres, +Z forward). `footDown` (0..1): stopped, one foot on the ground beside the bike (`footSide` 1: the left,
   * -1: the right; the caller tips the bike towards it), sitting up and forward off the saddle as far as that leg needs;
   * `look`: the head turned (radians, left positive); `stand` (0..1): up off the saddle on both pedals, hips back over
   * the rear wheel, elbows out (a mountain bike downhill); `grips`: the bars' grips, left & right, { at, dir (outwards) }
   * in the frame's space, for a rig whose hands close (rig.grip): its fists are on them, palms down; `lift`:
   * how far the frame has sunk into its springs, the ground that much higher in it.
   */
  /**
   * After update(): one arm (0 left, 1 right) reaches for `target` (world) by two-bone IK, the elbow bent towards `pole`
   * (a world direction): a racket held out and swung (js/missions-local.js, tennis). Returns the hand's position (target,
   * pulled in to the arm's length)
   */
  reachArm(i, target, pole, out = new THREE.Vector3()) {
    const a = this.pose, o = BONE.CHEST * 8, s = this.s, j = this.bind, side = SIDES[i];
    _qChest.set(a[o], a[o + 1], a[o + 2], a[o + 3]);
    _chest.set(a[o + 4], a[o + 5], a[o + 6]).add(_v2.copy(j[BONE.CHEST]).applyQuaternion(_qChest).multiplyScalar(s));
    _fwd.set(0, 0, 1).applyQuaternion(_qChest);
    _shoulder.copy(j[LIMB.upperArm[i]]).sub(j[BONE.CHEST]).multiplyScalar(s).applyQuaternion(_qChest).add(_chest);
    const l1 = UPPER_ARM * s, l2 = (FOREARM + 0.07) * s;
    _v.subVectors(target, _shoulder);
    let dist = _v.length();
    const dn = _v.divideScalar(dist || 1);
    dist = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min((l1 + l2) * 0.999, dist));
    _pole.copy(pole).addScaledVector(dn, -pole.dot(dn));
    if (_pole.lengthSq() < 1e-8) _pole.set(0, -1, 0);
    _pole.normalize();
    const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    _knee.copy(_shoulder).addScaledVector(dn, l1 * cosA).addScaledVector(_pole, l1 * sinA);
    _ankle.copy(_shoulder).addScaledVector(dn, dist);
    this.basis(_v2.subVectors(_shoulder, _knee), _fwd, _qUpper);
    _qUpper.multiply(qZ(_q, -side * ARM_BIND_ABDUCTION));
    this.writeBone(LIMB.upperArm[i], _qUpper, _shoulder);
    this.basis(_v2.subVectors(_knee, _ankle), _fwd, _q2);
    _q2.multiply(qZ(_q, -side * ARM_BIND_ABDUCTION));
    this.writeBone(LIMB.forearm[i], _q2, _knee);
    return out.copy(_ankle);
  }

  ride(root, crank, { seat, bars, gripHalf = 0.22, bracket, crankLength = 0.17, pedalHalf = 0.1, steerPivot, steerAngle = 0, lean = 0.42, footDown = 0, footSide = 1, look = 0, stand = 0, grips = null, lift = 0, bend = 0 }) {
    const s = this.s;
    const j = this.bind;
    this.gait = 0;
    this.run = 0;
    root.updateWorldMatrix(true, false);
    root.matrixWorld.decompose(_rootPos, _qRoot, _v);
    const toWorld = (local) => local.applyQuaternion(_qRoot).add(_rootPos);
    _fwd.set(0, 0, 1).applyQuaternion(_qRoot);
    this.yaw = Math.atan2(_fwd.x, _fwd.z);
    const fd = Math.min(1, Math.max(0, footDown));
    const down = fd > 0 ? (footSide > 0 ? 0 : 1) : -1; // (the leg on the ground)

    // Pelvis on the saddle, leaning forward; chest further forward, head up looking ahead. With a foot down the body
    // sits up over the tipped bike (turning with its heading only) and slides forward & down off the saddle
    qY(_qYaw, this.yaw);
    _qBody.copy(_qRoot).slerp(_qYaw, 0.85 * fd);
    qX(_qPelvis, lean * (1 - 0.55 * fd) + 0.3 * stand);
    if (bend) _qPelvis.premultiply(_qBend.setFromAxisAngle(_fwdLocal, -bend)); // (the body into a bend, + to the left; the hands stay where they hold)
    _qPelvis.premultiply(_qBody);
    _pelvis.set(0, seat.y + 0.055 * s + 0.1 * stand, seat.z + 0.03 + 0.07 * fd - 0.06 * stand);
    toWorld(_pelvis);
    if (down >= 0) {
      // the foot's spot: beside the bike on the ground under its frame's origin, a little ahead of the saddle
      _groundFoot.set(footSide * 0.27 * s, ANKLE_H * s + lift, seat.z + 0.16).applyQuaternion(_qYaw).add(_rootPos);
      _hip.copy(j[LIMB.thigh[down]]).sub(j[BONE.PELVIS]).multiplyScalar(s).applyQuaternion(_qPelvis).add(_pelvis);
      const short = _hip.distanceTo(_groundFoot) - 0.985 * (THIGH + SHIN) * s;
      _pelvis.y -= (Math.min(0.16, Math.max(0, short)) + 0.015) * fd;
    }
    this.writeBone(BONE.PELVIS, _qPelvis, _pelvis);
    _qChest.copy(_qPelvis).multiply(qX(_q, 0.2));
    _chest.copy(j[BONE.CHEST]).sub(j[BONE.PELVIS]).multiplyScalar(s).applyQuaternion(_qPelvis).add(_pelvis);
    this.writeBone(BONE.CHEST, _qChest, _chest);
    _qa.copy(_qBody).multiply(qY(_q, look)).multiply(qX(_q, -0.12 * (1 - fd)));
    _v.copy(j[BONE.HEAD]).sub(j[BONE.CHEST]).multiplyScalar(s).applyQuaternion(_qChest).add(_chest);
    this.writeBone(BONE.HEAD, _qa, _v);
    this.headPosition = (this.headPosition || new THREE.Vector3()).copy(_v);
    this.headQuaternion = (this.headQuaternion || new THREE.Quaternion()).copy(_qa);

    // Hands on the grips (two-bone arm IK, elbows out & down), feet on the pedals (leg IK, knees over the feet)
    for (let i = 0; i < 2; i++) {
      const side = SIDES[i];
      _shoulder.copy(j[LIMB.upperArm[i]]).sub(j[BONE.CHEST]).multiplyScalar(s).applyQuaternion(_qChest).add(_chest);
      const held = this.grip && grips ? grips[i] : null;
      if (held) _target.copy(held.at);
      else _target.set(side * gripHalf, bars.y + 0.02, bars.z - 0.07);
      if (steerAngle && !held) {
        const pivotX = steerPivot?.x || 0;
        const pivotZ = steerPivot?.z || 0;
        const localX = _target.x - pivotX;
        const localZ = _target.z - pivotZ;
        const sin = Math.sin(steerAngle), cos = Math.cos(steerAngle);
        _target.set(localX * cos + localZ * sin + pivotX, _target.y, -localX * sin + localZ * cos + pivotZ);
      }
      toWorld(_target);
      const l1 = UPPER_ARM * s;
      if (held) {
        this.holdGrip(i, held.dir, l1, stand);
        this.rideLeg(i, crank, bracket, crankLength, pedalHalf, toWorld, down, fd);
        continue;
      }
      const l2 = (FOREARM + 0.07) * s;
      _v.subVectors(_target, _shoulder);
      let dist = _v.length();
      const dn = _v.divideScalar(dist || 1);
      dist = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min((l1 + l2) * 0.999, dist));
      _pole.set(side * 0.6, -1, -0.4).applyQuaternion(_qRoot);
      _pole.addScaledVector(dn, -_pole.dot(dn)).normalize();
      const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      _knee.copy(_shoulder).addScaledVector(dn, l1 * cosA).addScaledVector(_pole, l1 * sinA);
      _ankle.copy(_shoulder).addScaledVector(dn, dist);
      // Bind arms point down & slightly out; their +Z (front) is kept towards the bike's front
      this.basis(_v2.subVectors(_shoulder, _knee), _fwd, _qUpper);
      _qUpper.multiply(qZ(_q, -side * ARM_BIND_ABDUCTION));
      this.writeBone(LIMB.upperArm[i], _qUpper, _shoulder);
      this.basis(_v2.subVectors(_knee, _ankle), _fwd, _q2);
      _q2.multiply(qZ(_q, -side * ARM_BIND_ABDUCTION));
      this.writeBone(LIMB.forearm[i], _q2, _knee);
      this.rideLeg(i, crank, bracket, crankLength, pedalHalf, toWorld, down, fd);
    }
  }

  /**
   * ride(): the arm i, its hand closed round the grip at _target (world) that runs outwards along `dir` (the frame's
   * space): the palm on it from above, the elbow out and down. (_shoulder and _qRoot as ride() left them)
   */
  holdGrip(i, dir, l1, stand) {
    const s = this.s, side = SIDES[i], l2 = this.grip.d * s, off = this.grip.off * s;
    _gripAlong.copy(dir).applyQuaternion(_qRoot);
    _pole.set(side * (0.75 + 0.9 * stand), -1, -0.35).applyQuaternion(_qRoot);
    _gripBack.set(0, 1, 0.3).applyQuaternion(_qRoot).normalize(); // (the back of the hand: up, to begin with)
    // the forearm's end lies off the grip by half a hand on the back's side, which turns with the forearm: round again
    for (let k = 0; k < 3; k++) {
      _wrist.copy(_target).addScaledVector(_gripBack, off);
      _v.subVectors(_wrist, _shoulder);
      let dist = _v.length();
      _v.divideScalar(dist || 1);
      dist = Math.max(Math.abs(l1 - l2) + 1e-3, Math.min((l1 + l2) * 0.999, dist));
      _v2.copy(_pole).addScaledVector(_v, -_pole.dot(_v)).normalize();
      const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
      _knee.copy(_shoulder).addScaledVector(_v, l1 * cosA).addScaledVector(_v2, l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
      _ankle.copy(_shoulder).addScaledVector(_v, dist);
      _v2.subVectors(_ankle, _knee).normalize(); // (along the forearm)
      _gripBack.crossVectors(_v2, _gripAlong).multiplyScalar(side).normalize();
    }
    // the upper arm bends towards the forearm and turns a little with the hand; the rest is in the forearm's own shape
    _v.subVectors(_knee, _shoulder).normalize();
    _front.copy(_v2).addScaledVector(_v, -_v2.dot(_v)).addScaledVector(_gripBack, 0.25);
    this.basis(_v2.subVectors(_shoulder, _knee), _front, _qUpper);
    _qUpper.multiply(qZ(_q, -side * ARM_BIND_ABDUCTION));
    this.writeBone(LIMB.upperArm[i], _qUpper, _shoulder);
    this.basis(_v2.subVectors(_knee, _ankle), _gripBack, _q2);
    _q2.multiply(qZ(_q, -side * ARM_BIND_ABDUCTION));
    this.writeBone(LIMB.forearm[i], _q2, _knee);
    // (for hands with fingers, js/character/in-game.js: the way the grip runs outwards, the back of the hand)
    const held = (this.held ??= [0, 1].map(() => ({ along: new THREE.Vector3(), back: new THREE.Vector3() })))[i];
    held.along.copy(_gripAlong); held.back.copy(_gripBack);
  }

  /** ride(): the leg i, its foot on the pedal the crank has carried round (`down`: the leg on the ground instead, by fd) */
  rideLeg(i, crank, bracket, crankLength, pedalHalf, toWorld, down, fd) {
    const s = this.s, j = this.bind, side = SIDES[i];
    // pedals go round bottom, back, top, front as `crank` grows (pedalling forwards)
    const a = crank + (i === 0 ? 0 : Math.PI);
    const pedal = _v.set(side * pedalHalf, bracket.y - Math.cos(a) * crankLength, bracket.z - Math.sin(a) * crankLength);
    const footPitch = 0.36 + 0.04 * Math.cos(a) + 0.26 * Math.sin(a); // (nearly flat as it pushes ahead, the heel up as it comes round behind)
    qX(_q2, footPitch);
    // ball of the foot on the pedal: ankle = pedal - R * (ball offset from the ankle)
    _v2.set(0, TOE_JOINT.y * s - 0.012, TOE_JOINT.z * s * 0.85).applyQuaternion(_q2);
    const ankleTarget = _target.copy(pedal).sub(_v2);
    toWorld(ankleTarget);
    _qa.copy(_qRoot).multiply(_q2);
    if (i === down) { // (the foot on the ground, flat, along the heading)
      ankleTarget.lerp(_groundFoot, fd);
      _qa.slerp(_qYaw, fd);
    }
    _hip.copy(j[LIMB.thigh[i]]).sub(j[BONE.PELVIS]).multiplyScalar(s).applyQuaternion(_qPelvis).add(_pelvis);
    const ankle = this.solveLeg(i, _hip, ankleTarget, this.yaw);
    this.writeBone(LIMB.foot[i], _qa, ankle);
    _v.copy(j[LIMB.toe[i]]).sub(j[LIMB.foot[i]]).multiplyScalar(s).applyQuaternion(_qa).add(ankle);
    this.writeBone(LIMB.toe[i], _qa, _v);
  }
}

export { BONE as PERSON_BONES, buildPersonGeometry, createPersonMaterial, HAIRSTYLE, PersonCrowd, PersonRig, habitsOf, PEDESTRIAN_DIVE_DURATION, rollHairstyle };
