import * as THREE from 'three/webgpu';
import { attribute, float, mix, positionGeometry, step, uniform } from 'three/tsl';

// js/ambulance-interior.js
// The inside of the ambulance of js/missions-ambulance.js, laid out as the Swiss rescue services' box ambulances are.
//   INTERIOR         the measures, in the vehicle's frame (x to the left, y up, z ahead; the rear doors at z -3.1): the
//                    floor and the ceiling, where the stretcher stands on its rails, the seat beside the patient, the
//                    side windows. js/missions-ambulance.js moves the stretcher and its crew by them.
//   cutHole()        a rectangle cut out of the body's sheet metal: the rear doorway, the two side windows. (Cut in the
//                    geometry: a mask in the paint's shader would be a second copy of the whole fleet's shader.)
//   buildInterior()  the treatment compartment: drawers, cupboards behind sliding panes, the monitor, oxygen, the rescue
//                    bags, the attendant's seat, the drip, the light strips. Two merged meshes on one unlit material:
//                    `upper` (what a side window shows) and `lower` (the rest). Their light is worked out once, for every
//                    corner, from the two light strips, and dimmed as a whole. The panes are a third, clear mesh.
//                    view() each frame: what of it can be seen at all from where the camera is.
//   doorLining()     the inner side of a rear door's leaf.
//   ambulanceCab()   what the driver's cab (js/cockpit.js, extras 'ambulance') has over a van's: the panel for the blue light and the siren,
//                    the radio's handset, the call's screen, the way through to the back.
//   setCallScreen()  what that screen shows.

export const INTERIOR = {
  half: 1.0, floor: 0.7, ceiling: 2.62, rear: -3.06, front: 0.72,
  door: { half: 0.79, y0: 0.73, y1: 2.51 }, // the rear doorway in the body
  window: { z0: -0.32, z1: 0.5, y0: 1.72, y1: 2.3 }, // the side windows
  hatch: { half: 0.44, y0: 1.5, y1: 1.99 }, // the window to the cab (js/cockpit.js: the cab's rear wall has it at the same place)
  deck: { x: 0.1, half: 0.28, z0: -3.0, z1: -1.0, top: 0.74 }, // the rails the stretcher stands on
  bed: -1.95, // z of the stretcher's middle
  aisle: -0.46, // x of the way past it
  seat: { x: -0.76, y: 1.15, z: -1.02 } // the attendant's seat, facing the patient: the cushion's top
};

/** Sitting on the attendant's seat, a hand on the patient (js/mission-people.js POSES; the frame on the floor, 1.75 m) */
export const SEATED = {
  hip: [0, 0.545, 0.02], hipR: [-0.06, 0, 0], spine: [0.2, 0, 0], head: [0.16, 0, 0],
  hands: [[0.16, 0.6, 0.42], [-0.12, 0.64, 0.4]], elbows: [[0.5, -0.6, -0.5], [-0.5, -0.6, -0.5]],
  feet: [[0.12, 0.08, 0.36], [-0.12, 0.08, 0.38]], feetR: [[0, 0.15, 0], [0, -0.15, 0]], knees: [[0.1, 0.6, 1], [-0.1, 0.6, 1]]
};

// --- The holes in the body --------------------------------------------------------------------------------------------------
/**
 * `geometry` (indexed) without what lies inside `rect` [a0, a1, b0, b1] over the axes `a`, `b` (0-2), of those triangles whose three
 * corners all pass `here(x, y, z)`. The triangles across its edge are clipped, every attribute interpolated.
 */
export function cutHole(geometry, a, b, [a0, a1, b0, b1], here) {
  const names = Object.keys(geometry.attributes), src = names.map((n) => geometry.attributes[n]), size = src.map((s) => s.itemSize);
  const width = size.reduce((s, n) => s + n, 0), pos = geometry.attributes.position, idx = geometry.index.array;
  let base = 0;
  for (let i = 0; names[i] !== 'position'; i++) base += size[i];
  const corner = (i) => { const out = []; src.forEach((s, k) => { for (let c = 0; c < size[k]; c++) out.push(s.array[i * size[k] + c]); }); return out; };
  /** A polygon's part on the side `sign` of axis = at */
  const clip = (poly, axis, at, sign) => {
    const out = [], d = (p) => (p[base + axis] - at) * sign;
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], dp = d(p), dq = d(q);
      if (dp >= 0) out.push(p);
      if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const k = dp / (dp - dq); out.push(p.map((v, j) => v + (q[j] - v) * k)); }
    });
    return out.length > 2 ? out : null;
  };
  const kept = [], added = [], count = pos.count;
  for (let t = 0; t < idx.length; t += 3) {
    const tri = [idx[t], idx[t + 1], idx[t + 2]];
    const lo = (axis) => Math.min(...tri.map((i) => pos.array[i * 3 + axis])), hi = (axis) => Math.max(...tri.map((i) => pos.array[i * 3 + axis]));
    if (hi(a) <= a0 || lo(a) >= a1 || hi(b) <= b0 || lo(b) >= b1 || !tri.every((i) => here(pos.array[i * 3], pos.array[i * 3 + 1], pos.array[i * 3 + 2]))) { kept.push(...tri); continue; }
    // (off with what lies before, behind, under and over the hole; what is left over is the hole)
    let rest = tri.map(corner);
    for (const [axis, at, sign] of [[a, a0, 1], [a, a1, -1], [b, b0, 1], [b, b1, -1]]) {
      const off = clip(rest, axis, at, -sign);
      if (off) for (let i = 1; i < off.length - 1; i++) { const n = count + added.length; added.push(off[0], off[i], off[i + 1]); kept.push(n, n + 1, n + 2); }
      rest = clip(rest, axis, at, sign);
      if (!rest) break;
    }
  }
  const out = new THREE.BufferGeometry();
  let o = 0;
  names.forEach((name, k) => {
    const s = src[k], array = new s.array.constructor((count + added.length) * size[k]);
    array.set(s.array.subarray(0, count * size[k]));
    added.forEach((p, i) => { for (let c = 0; c < size[k]; c++) array[(count + i) * size[k] + c] = p[o + c]; });
    out.setAttribute(name, new THREE.BufferAttribute(array, size[k], s.normalized));
    o += size[k];
  });
  if (o !== width) throw new Error('cutHole: attributes');
  out.setIndex(kept);
  return out;
}

/** The ambulance's body with its rear doorway and its side windows cut out */
export function openBody(geometry) {
  const D = INTERIOR.door, W = INTERIOR.window;
  const doorway = cutHole(geometry, 0, 1, [-D.half, D.half, D.y0, D.y1], (x, y, z) => z < -3.095);
  const left = cutHole(doorway, 2, 1, [W.z0, W.z1, W.y0, W.y1], (x) => x > 1);
  const both = cutHole(left, 2, 1, [W.z0, W.z1, W.y0, W.y1], (x) => x < -1);
  for (const g of [geometry, doorway, left]) g.dispose();
  return both;
}

// --- The materials ------------------------------------------------------------------------------------------------------------
/** A lit material for what the compartment's light reaches from time to time (the stretcher, the doors' inner side):
 *  { material, glow }, glow.value the share of its own colour it shines with (`from`: only what lies beyond that z) */
export function litMaterial(o = {}, from = null) {
  const glow = uniform(0), material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08, ...o });
  material.emissiveNode = attribute('color', 'vec3').mul(from === null ? glow : step(from, positionGeometry.z).mul(glow));
  return { material, glow };
}

const WALL = 0xeef1f1, PANEL = 0xdfe4e7, EDGE = 0x1f4d9c, FLOOR = 0x3a4a5a, GREY = 0x8b939a, DARK = 0x1f2327, ALU = 0xb4bbc1, SEAT = 0x1d4aa6, YELLOW = 0xf2b51a, RED = 0xc4161c, ORANGE = 0xf0651a, GREEN = 0x2f9e4f, SKY = 0x5aa9d6, WHITE = 0xffffff;
const NONE = 0, LIT = 1; // (the `lamp` number of js/cockpit.js Sculpt: what shines by itself)

/** The light of the two strips on a corner at p facing n (1: a table under them), with what the white walls give back */
export function stripLight(x, y, z, nx, ny, nz) {
  let sum = 0;
  for (const sx of [-0.42, 0.42]) {
    for (let i = 0; i < 6; i++) {
      const dx = sx - x, dy = INTERIOR.ceiling - y, dz = -2.8 + i * 0.66 - z, d2 = dx * dx + dy * dy + dz * dz + 0.12, d = Math.sqrt(d2);
      sum += (Math.max(0, (dx * nx + dy * ny + dz * nz) / d) * (0.25 + 0.75 * Math.max(0, dy / d))) / d2;
    }
  }
  return Math.min(1.15, 0.36 + 0.1 * ny + sum * 0.2);
}

/** The compartment: `Sculpt` of js/cockpit.js */
export function buildInterior(Sculpt) {
  const I = INTERIOR, upper = new Sculpt(), lower = new Sculpt(), glass = [];
  const W = I.half, F = I.floor, C = I.ceiling;
  /** A wall, a floor: a plane with corners enough for its light; `turn` from facing +z */
  const plane = (S, w, h, nw, nh, x, y, z, hex, { rx = 0, ry = 0 } = {}) => S.add(new THREE.PlaneGeometry(w, h, nw, nh).rotateX(rx).rotateY(ry).translate(x, y, z), hex);
  const wall = (S, side, z0, z1, y0, y1, hex = WALL) => plane(S, z1 - z0, y1 - y0, Math.max(1, Math.round((z1 - z0) / 0.45)), Math.max(1, Math.round((y1 - y0) / 0.4)), side * W, (y0 + y1) / 2, (z0 + z1) / 2, hex, { ry: -side * Math.PI / 2 });
  const box = (S, x0, x1, y0, y1, z0, z1, hex, o) => S.box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, hex, o);
  /** A pane: four corners, its colour, how much it covers */
  const pane = (p, hex, alpha) => glass.push({ p, hex, alpha });

  // --- the shell: the floor, the ceiling, the walls round the windows, the partition round its window, the doorway's frame
  plane(lower, 2 * W, I.front - I.rear, 6, 10, 0, F, (I.front + I.rear) / 2, FLOOR, { rx: -Math.PI / 2 });
  plane(upper, 2 * W, I.front - I.rear, 6, 10, 0, C, (I.front + I.rear) / 2, WALL, { rx: Math.PI / 2 });
  const N = I.window;
  for (const s of [1, -1]) {
    wall(lower, s, I.rear, I.front, F, 1.3);
    wall(upper, s, I.rear, N.z0, 1.3, C);
    wall(upper, s, N.z0, N.z1, 1.3, N.y0); wall(upper, s, N.z0, N.z1, N.y1, C); wall(upper, s, N.z1, I.front, 1.3, C);
    // (the window's reveal and its rubber)
    const x0 = s > 0 ? W - 0.012 : -W - 0.07, x1 = s > 0 ? W + 0.07 : -W + 0.012;
    box(upper, x0, x1, N.y0 - 0.03, N.y0, N.z0 - 0.03, N.z1 + 0.03, DARK); box(upper, x0, x1, N.y1, N.y1 + 0.03, N.z0 - 0.03, N.z1 + 0.03, DARK);
    box(upper, x0, x1, N.y0, N.y1, N.z0 - 0.03, N.z0, DARK); box(upper, x0, x1, N.y0, N.y1, N.z1, N.z1 + 0.03, DARK);
    // (the jambs of the rear doorway with their yellow handles)
    const D = I.door;
    for (const [S, y0, y1] of [[lower, F, 1.3], [upper, 1.3, C]]) box(S, s > 0 ? D.half : -W, s > 0 ? W : -D.half, y0, y1, -3.098, I.rear + 0.02, PANEL);
    upper.tube([s * 0.75, 1.32, -2.99], [s * 0.75, 1.82, -2.99], 0.015, YELLOW, 7);
    for (const y of [1.34, 1.8]) upper.tube([s * 0.75, y, -2.99], [s * 0.82, y, -3.06], 0.012, YELLOW, 6);
  }
  box(upper, -I.door.half, I.door.half, I.door.y1, C, -3.098, I.rear + 0.02, PANEL);
  box(lower, -I.door.half, I.door.half, 0.6, F + 0.028, -3.098, I.rear + 0.06, ALU);
  for (let i = 0; i < 9; i++) box(lower, -0.72 + i * 0.16, -0.64 + i * 0.16, F + 0.028, F + 0.031, -3.09, I.rear + 0.05, i % 2 ? DARK : YELLOW);
  const H = I.hatch, zF = I.front;
  const front = (S, x0, x1, y0, y1) => plane(S, x1 - x0, y1 - y0, Math.max(1, Math.round((x1 - x0) / 0.45)), Math.max(1, Math.round((y1 - y0) / 0.4)), (x0 + x1) / 2, (y0 + y1) / 2, zF, WALL, { ry: Math.PI });
  front(lower, -W, W, F, 1.3); front(upper, -W, W, 1.3, H.y0); front(upper, -W, W, H.y1, C); front(upper, -W, -H.half, H.y0, H.y1); front(upper, H.half, W, H.y0, H.y1);
  // (the sliding door of the passage round it, its frame, the window's tunnel through to the cab)
  for (const s of [1, -1]) { box(lower, s * 0.55 - 0.02, s * 0.55 + 0.02, F, 1.3, zF - 0.03, zF, EDGE); box(upper, s * 0.55 - 0.02, s * 0.55 + 0.02, 1.3, 2.2, zF - 0.03, zF, EDGE); box(upper, s * (H.half + 0.013) - 0.013, s * (H.half + 0.013) + 0.013, H.y0 - 0.026, H.y1 + 0.026, zF - 0.02, 0.9, GREY); }
  box(upper, -0.8, 0.57, 2.2, 2.25, zF - 0.045, zF, ALU);
  for (const y of [H.y0 - 0.013, H.y1 + 0.013]) box(upper, -H.half - 0.026, H.half + 0.026, y - 0.013, y + 0.013, zF - 0.02, 0.9, GREY);
  pane([[H.half, H.y0, zF + 0.01], [-H.half, H.y0, zF + 0.01], [-H.half, H.y1, zF + 0.01], [H.half, H.y1, zF + 0.01]], 0x141a20, 0.35);
  box(lower, -0.5, -0.44, 1.14, 1.29, zF - 0.035, zF, DARK);
  // (over it the clock, the heater's grille and the loudspeaker)
  box(upper, -0.17, 0.17, 2.34, 2.47, zF - 0.04, zF, DARK);
  upper.frame(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, 2.405, zF - 0.041));
  upper.text('14', -0.062, 0, 0.066, 0.001, 0xff2a1a, LIT).text('26', 0.062, 0, 0.066, 0.001, 0xff2a1a, LIT);
  for (const y of [-0.014, 0.014]) upper.disc(0, y, 0.006, 0.001, 0xff2a1a, LIT, 6);
  upper.frame();
  box(upper, 0.6, 0.94, 2.3, 2.5, zF - 0.03, zF, GREY);
  for (let i = 0; i < 4; i++) box(upper, 0.62, 0.92, 2.325 + i * 0.045, 2.345 + i * 0.045, zF - 0.036, zF - 0.028, DARK);
  upper.add(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 12).rotateX(Math.PI / 2).translate(-0.75, 2.42, zF - 0.01), DARK);

  // --- the ceiling: the light strips, the hatch, the grab rails, the drip
  for (const x of [-0.42, 0.42]) {
    box(upper, x - 0.05, x + 0.05, C - 0.018, C, -2.92, 0.62, ALU);
    box(upper, x - 0.035, x + 0.035, C - 0.022, C - 0.012, -2.9, 0.6, WHITE, { lamp: LIT });
  }
  box(upper, -0.27, 0.27, C - 0.03, C, -1.5, -0.9, PANEL); box(upper, -0.21, 0.21, C - 0.036, C - 0.026, -1.44, -0.96, 0xa9c4d4);
  for (const x of [-0.6, 0.6]) {
    upper.tube([x, 2.53, -2.8], [x, 2.53, 0.2], 0.016, x < 0 ? YELLOW : EDGE, 7);
    for (const z of [-2.75, -1.3, 0.15]) box(upper, x - 0.012, x + 0.012, 2.53, C, z - 0.02, z + 0.02, ALU);
  }
  {
    const x = 0.56, z = -1.62;
    upper.tube([x, 2.53, z], [x, 2.42, z], 0.006, ALU, 5);
    upper.add(new THREE.SphereGeometry(0.075, 8, 6).scale(1, 1.5, 0.4).translate(x, 2.31, z), 0xcfe3ea);
    box(upper, x - 0.042, x + 0.042, 2.27, 2.35, z - 0.034, z + 0.034, WHITE); box(upper, x - 0.043, x + 0.043, 2.325, 2.345, z - 0.035, z + 0.035, SKY);
    upper.tube([x, 2.2, z], [x, 2.1, z], 0.012, 0xcfe3ea, 6);
    const way = [[x, 2.1, z], [x - 0.02, 1.86, z + 0.02], [x - 0.03, 1.7, z + 0.07], [x - 0.05, 1.74, z + 0.15], [x - 0.04, 1.9, z + 0.14], [x - 0.03, 2.2, z + 0.01]];
    for (let i = 1; i < way.length; i++) upper.tube(way[i - 1], way[i], 0.0035, 0xb9d2dc, 4);
  }

  // --- the left wall: drawers under a worktop, the devices on it, cupboards with sliding panes over them
  const Z0 = -2.5, Z1 = -0.42, top = 1.24;
  box(lower, 0.72, W, F, top - 0.02, Z0, Z1, PANEL);
  box(upper, 0.68, W, top - 0.02, top + 0.012, Z0, Z1, EDGE);
  const labels = [RED, SKY, YELLOW, GREEN, ORANGE, EDGE, 0x8f4fa8, 0xd8dde0];
  for (let c = 0; c < 4; c++) {
    const w = (Z1 - Z0) / 4, z0 = Z0 + c * w;
    [0.05, 0.27, 0.41].forEach((y, r) => {
      const h = [0.21, 0.13, 0.09][r];
      box(lower, 0.704, 0.722, F + y, F + y + h, z0 + 0.012, z0 + w - 0.012, WALL);
      box(lower, 0.69, 0.706, F + y + h - 0.034, F + y + h - 0.014, z0 + 0.16, z0 + w - 0.16, EDGE);
      box(lower, 0.7, 0.706, F + y + h - 0.045, F + y + h - 0.012, z0 + 0.03, z0 + 0.13, labels[(c * 3 + r) % 8]);
    });
  }
  // (the cupboards: open boards with coloured bins on them, behind panes that slide past each other)
  const y0 = 1.93, y1 = 2.42;
  box(upper, 0.74, W, y0 - 0.025, y0, Z0, Z1, WALL); box(upper, 0.76, W, 2.17, 2.185, Z0, Z1, PANEL); box(upper, 0.72, W, y1, C, Z0, Z1, PANEL);
  for (let i = 0; i <= 3; i++) { const z = Z0 + ((Z1 - Z0) * i) / 3; box(upper, 0.74, W, y0, y1, z - 0.011, z + 0.011, PANEL); }
  for (const y of [y0 + 0.006, y1 - 0.006]) box(upper, 0.728, 0.746, y - 0.012, y + 0.012, Z0, Z1, EDGE);
  const bins = [0xdfe7ea, SKY, 0xf2efe2, GREEN, YELLOW, 0xdfe7ea, RED, SKY, ORANGE, 0xf2efe2, 0x8f4fa8];
  for (let bay = 0; bay < 3; bay++) {
    const w = (Z1 - Z0) / 3, z = Z0 + bay * w;
    for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
      const h = 0.1 + 0.06 * (((bay * 5 + row * 3 + i * 7) % 4) / 3), b = row ? 2.185 : y0;
      box(upper, 0.79, 0.95, b, b + h, z + 0.03 + i * 0.163, z + 0.17 + i * 0.163, bins[(bay * 7 + row * 4 + i * 3) % 11]);
    }
    for (const [k, x] of [[0, 0.741], [1, 0.733]]) {
      const a = z + 0.012 + k * (w / 2 - 0.02), e = a + w / 2;
      pane([[x, y0 + 0.018, a], [x, y0 + 0.018, e], [x, y1 - 0.018, e], [x, y1 - 0.018, a]], 0xcfe2ea, 0.2);
      pane([[x - 0.001, y0 + 0.018, a + 0.05], [x - 0.001, y0 + 0.018, a + 0.1], [x - 0.001, y1 - 0.018, a + 0.24], [x - 0.001, y1 - 0.018, a + 0.19]], WHITE, 0.22);
      box(upper, x - 0.004, x + 0.002, 2.13, 2.21, k ? e - 0.03 : a + 0.012, k ? e - 0.012 : a + 0.03, EDGE);
    }
    box(upper, 0.708, 0.722, y1 + 0.06, y1 + 0.1, z + w / 2 - 0.05, z + w / 2 + 0.05, EDGE);
  }
  // (the monitor with its defibrillator, turned a little to the doors: the heart's trace in green, the figures)
  {
    const M = new THREE.Matrix4().makeRotationY(-Math.PI / 2 - 0.55).setPosition(0.8, top + 0.03, -1.3);
    upper.frame(M);
    upper.box(0.36, 0.27, 0.15, 0, 0.145, -0.075, 0x2c3137).box(0.4, 0.2, 0.12, 0, 0.12, -0.08, 0x9c1a1f).box(0.24, 0.03, 0.04, 0, 0.31, -0.07, DARK);
    for (const s of [-1, 1]) upper.box(0.03, 0.05, 0.04, s * 0.105, 0.285, -0.07, DARK);
    upper.poly([[-0.155, 0.085], [0.085, 0.085], [0.085, 0.262], [-0.155, 0.262]], 0.002, 0x04110c, LIT);
    const beat = [[0, 0], [0.028, 0], [0.034, 0.007], [0.041, 0], [0.046, -0.006], [0.052, 0.045], [0.058, -0.014], [0.064, 0], [0.074, 0], [0.083, 0.011], [0.092, 0]];
    for (const at of [-0.15, -0.055]) for (let i = 1; i < beat.length; i++) upper.line(at + beat[i - 1][0], 0.198 + beat[i - 1][1], at + beat[i][0], 0.198 + beat[i][1], 0.0045, 0.003, 0x2bff6a, LIT);
    for (let i = 0; i < 14; i++) { const p = (k) => 0.12 + 0.013 * Math.max(0, Math.sin(k * 1.25)); upper.line(-0.15 + i * 0.0136, p(i), -0.15 + (i + 1) * 0.0136, p(i + 1), 0.0035, 0.003, 0x35c8ff, LIT); }
    upper.text('78', 0.057, 0.222, 0.034, 0.003, 0x2bff6a, LIT).text('97', 0.057, 0.165, 0.03, 0.003, 0x35c8ff, LIT).text('128', 0.057, 0.112, 0.022, 0.003, 0xffd23a, LIT);
    upper.disc(0.132, 0.225, 0.02, 0.002, GREEN, NONE, 10).disc(0.132, 0.17, 0.02, 0.002, YELLOW, NONE, 10).disc(0.132, 0.115, 0.02, 0.002, RED, NONE, 10);
    for (let i = 0; i < 5; i++) upper.box(0.034, 0.016, 0.008, -0.13 + i * 0.048, 0.05, 0.002, GREY);
    upper.frame();
    upper.tube([0.78, top + 0.14, -1.13], [0.74, top + 0.03, -1.02], 0.007, DARK, 5).tube([0.74, top + 0.03, -1.02], [0.8, top + 0.025, -0.86], 0.007, DARK, 5);
  }
  // (the ventilator with its hose, the suction pump's jar, the oxygen's outlets with a flow meter)
  box(upper, 0.8, 0.97, 1.3, 1.52, -2.02, -1.72, 0xf4f6f6); box(upper, 0.794, 0.802, 1.4, 1.5, -1.9, -1.75, 0x0d3a4c, { lamp: LIT }); box(upper, 0.79, 0.802, 1.32, 1.37, -2.0, -1.74, SKY); box(upper, 0.86, 0.9, 1.52, 1.57, -1.96, -1.78, DARK);
  for (const y of [1.35, 1.46]) upper.add(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 8).rotateZ(Math.PI / 2).translate(0.788, y, -1.96), DARK);
  const hose = [[0.78, 1.35, -1.96], [0.72, 1.3, -2.04], [0.73, 1.29, -2.14], [0.79, 1.31, -2.2], [0.86, 1.29, -2.12]];
  for (let i = 1; i < hose.length; i++) upper.tube(hose[i - 1], hose[i], 0.013, 0xd5e2e8, 6);
  upper.add(new THREE.CylinderGeometry(0.055, 0.05, 0.16, 10).translate(0.86, 1.34, -0.62), 0xdfe9ec); upper.add(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 10).translate(0.86, 1.43, -0.62), YELLOW);
  box(upper, 0.97, W, 1.62, 1.76, -2.42, -2.1, ALU);
  for (const z of [-2.36, -2.26]) upper.add(new THREE.CylinderGeometry(0.024, 0.024, 0.05, 9).rotateZ(Math.PI / 2).translate(0.955, 1.69, z), WHITE);
  upper.tube([0.93, 1.66, -2.16], [0.93, 1.84, -2.16], 0.014, 0xcfe3ea, 7).tube([0.93, 1.64, -2.16], [0.93, 1.67, -2.16], 0.02, GREEN, 7);
  // (three boxes of gloves on the wall over the worktop)
  [SKY, 0x8f4fa8, GREEN].forEach((hex, i) => { box(upper, 0.91, W, 1.56 + i * 0.105, 1.655 + i * 0.105, -0.98, -0.74, hex); box(upper, 0.906, 0.912, 1.585 + i * 0.105, 1.63 + i * 0.105, -0.91, -0.81, WHITE); });

  // --- behind the left door: the open locker, the red rescue rucksack and the yellow bag strapped in it
  const L0 = I.rear + 0.03, L1 = Z0, lx = 0.6;
  box(lower, lx, W, F, F + 0.05, L0, L1, PANEL); box(lower, lx, W, F, 1.3, L1 - 0.02, L1, PANEL); box(upper, lx, W, 1.3, C, L1 - 0.02, L1, PANEL);
  box(upper, lx, W, 1.4, 1.425, L0, L1, WALL); box(upper, lx, W, 2.06, C, L0, L1 - 0.02, WALL);
  box(upper, lx - 0.008, lx + 0.002, 2.1, 2.58, L0 + 0.02, L1 - 0.04, PANEL); box(upper, lx - 0.016, lx - 0.006, 2.16, 2.2, -2.8, -2.7, EDGE);
  box(lower, lx, lx + 0.025, F, 1.3, L0, L0 + 0.025, ALU); box(upper, lx, lx + 0.025, 1.3, 2.06, L0, L0 + 0.025, ALU);
  /** A stuffed bag: a ball pressed into a box with round corners */
  const bag = (S, x, y, z, w, h, l, hex) => {
    const g = new THREE.SphereGeometry(1, 10, 8), p = g.attributes.position, full = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.45) / 2;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, full(p.getX(i)) * w, full(p.getY(i)) * h, full(p.getZ(i)) * l);
    S.add(g.translate(x, y, z), hex);
  };
  bag(lower, 0.79, F + 0.33, -2.78, 0.32, 0.54, 0.4, RED);
  box(lower, 0.67, 0.91, F + 0.12, F + 0.27, -3.0, -2.95, 0xa01016); // (its pocket)
  for (const y of [0.17, 0.31, 0.5]) box(lower, 0.625, 0.955, F + y, F + y + 0.022, -2.99, -2.57, 0xdfe5e8);
  box(lower, 0.765, 0.815, F + 0.36, F + 0.47, -2.992, -2.97, WHITE); box(lower, 0.735, 0.845, F + 0.39, F + 0.44, -2.992, -2.97, WHITE);
  box(lower, 0.62, 0.632, F + 0.36, F + 0.47, -2.805, -2.755, WHITE); box(lower, 0.62, 0.632, F + 0.39, F + 0.44, -2.835, -2.725, WHITE);
  bag(upper, 0.79, 1.61, -2.78, 0.3, 0.35, 0.4, 0xe6e21e);
  box(upper, 0.633, 0.95, 1.57, 1.61, -2.985, -2.575, 0xdfe5e8); box(upper, 0.76, 0.82, 1.78, 1.81, -2.86, -2.7, DARK);
  for (const [S, y] of [[lower, 1.08], [upper, 1.68]]) S.beam([lx - 0.004, y, L0 + 0.01], [lx - 0.004, y + 0.02, L1 - 0.02], 0.035, 0.006, DARK); // (the strap across)

  // --- under the left window: the cabinet with the waste and the disinfectant
  box(lower, 0.68, W, F, 1.3, Z1, zF, PANEL); box(upper, 0.66, W, 1.38, 1.41, Z1, zF, EDGE); box(upper, 0.68, W, 1.3, 1.38, Z1, zF, PANEL);
  for (const [a, e] of [[Z1 + 0.02, 0.14], [0.16, zF - 0.02]]) { box(lower, 0.668, 0.682, F + 0.05, 1.29, a, e, WALL); box(lower, 0.655, 0.67, 1.08, 1.16, e - 0.08, e - 0.05, EDGE); }
  box(lower, 0.662, 0.67, 1.18, 1.27, 0.26, 0.54, DARK); box(lower, 0.66, 0.668, 1.0, 1.05, 0.3, 0.5, YELLOW);
  upper.tube([0.86, 1.41, 0.6], [0.86, 1.56, 0.6], 0.035, 0xe9f2f4, 9).tube([0.86, 1.56, 0.6], [0.86, 1.6, 0.6], 0.012, SKY, 6);
  box(upper, 0.78, 0.96, 1.41, 1.47, -0.3, 0.0, 0xf4f6f6); box(upper, 0.8, 0.94, 1.47, 1.475, -0.27, -0.03, SKY);

  // --- the right wall: the side door with its lever and its bar
  const S0 = -0.46, S1 = 0.66;
  for (const [S, a, e] of [[lower, F, 1.3], [upper, 1.3, 2.5]]) for (const z of [S0, S1]) box(S, -W, -W + 0.02, a, e, z - 0.018, z + 0.018, DARK);
  box(upper, -W, -W + 0.02, 2.5, 2.53, S0 - 0.018, S1 + 0.018, DARK);
  box(lower, -W, -W + 0.014, 0.8, 1.24, S0 + 0.12, S1 - 0.12, PANEL); box(lower, -W, -W + 0.02, 0.72, 0.78, S0 + 0.04, S1 - 0.04, YELLOW);
  box(upper, -W, -W + 0.03, 1.42, 1.56, S0 + 0.08, S0 + 0.16, DARK); box(upper, -W + 0.03, -W + 0.05, 1.47, 1.5, S0 + 0.08, S0 + 0.26, ALU);
  lower.tube([-W + 0.06, 0.95, S1 - 0.08], [-W + 0.06, 1.3, S1 - 0.08], 0.015, YELLOW, 7); upper.tube([-W + 0.06, 1.3, S1 - 0.08], [-W + 0.06, 1.66, S1 - 0.08], 0.015, YELLOW, 7);
  lower.tube([-W, 0.95, S1 - 0.08], [-W + 0.06, 0.95, S1 - 0.08], 0.012, YELLOW, 6); upper.tube([-W, 1.66, S1 - 0.08], [-W + 0.06, 1.66, S1 - 0.08], 0.012, YELLOW, 6);

  // --- the plinth over the wheel, the attendant's seat on it with its belt, the second one folded up, the intercom
  box(lower, -W, -0.72, F, F + 0.17, -2.42, -0.7, WALL); box(lower, -0.722, -0.716, F + 0.03, F + 0.14, -2.4, -0.72, PANEL);
  const Q = I.seat;
  const chair = (z, down) => {
    lower.box(0.24, 0.2, 0.3, -0.85, F + 0.26, z, DARK);
    if (down) {
      lower.box(0.46, 0.1, 0.46, Q.x + 0.02, Q.y - 0.05, z, SEAT);
      for (const s of [-1, 1]) lower.box(0.44, 0.05, 0.07, Q.x + 0.02, Q.y + 0.012, z + s * 0.2, 0x163a85);
    } else lower.box(0.09, 0.44, 0.44, -0.82, F + 0.5, z, SEAT, { rz: 0.06 });
    upper.box(0.09, 0.62, 0.42, -0.94, Q.y + 0.36, z, SEAT, { rz: 0.07 });
    for (const s of [-1, 1]) upper.box(0.12, 0.56, 0.07, -0.91, Q.y + 0.34, z + s * 0.2, 0x163a85, { rz: 0.07 });
    upper.box(0.08, 0.18, 0.27, -0.955, Q.y + 0.79, z, SEAT, { rz: 0.07 });
    // (the belt over the backrest, its buckle)
    upper.beam([-0.885, Q.y + 0.62, z - 0.16], [-0.862, Q.y + 0.1, z + 0.15], 0.006, 0.045, DARK);
    lower.box(0.05, 0.03, 0.045, Q.x - 0.08, Q.y + 0.02, z + 0.2, ORANGE);
  };
  chair(Q.z, true); chair(-1.78, false);
  box(upper, -W, -W + 0.06, 1.62, 1.84, -0.66, -0.58, DARK); box(upper, -W + 0.06, -W + 0.066, 1.74, 1.77, -0.64, -0.6, GREEN, { lamp: LIT });

  // --- behind the right door: the oxygen bottles, the sharps bin, over all of it the long locker
  box(lower, -W, -0.68, F, 1.3, -2.46, -2.44, PANEL); box(upper, -W, -0.68, 1.3, 1.62, -2.46, -2.44, PANEL);
  for (const z of [-2.62, -2.84]) {
    lower.add(new THREE.CylinderGeometry(0.082, 0.082, 0.62, 12).translate(-0.86, F + 0.34, z), 0xf3f5f5);
    lower.add(new THREE.SphereGeometry(0.082, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(-0.86, F + 0.65, z), WHITE);
    lower.add(new THREE.CylinderGeometry(0.084, 0.084, 0.07, 12).translate(-0.86, F + 0.46, z), SKY);
    upper.tube([-0.86, F + 0.6, z], [-0.86, F + 0.8, z], 0.02, 0xc9a23a, 7).tube([-0.86, F + 0.76, z], [-0.79, F + 0.76, z], 0.013, 0xc9a23a, 6);
    upper.add(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 10).rotateZ(Math.PI / 2).translate(-0.77, F + 0.79, z), WHITE);
  }
  for (const y of [0.24, 0.54]) box(lower, -0.99, -0.765, F + y, F + y + 0.03, -2.94, -2.52, ORANGE);
  box(upper, -W, -0.76, 1.68, 1.7, L0, -2.44, ALU); box(upper, -0.96, -0.8, 1.7, 1.88, -2.72, -2.54, YELLOW); box(upper, -0.95, -0.81, 1.88, 1.9, -2.71, -2.55, RED); box(upper, -0.96, -0.8, 1.7, 1.82, -2.98, -2.78, 0xf4f6f6); box(upper, -0.796, -0.79, 1.74, 1.78, -2.94, -2.82, SKY);
  box(upper, -W, -0.74, 2.2, C, L0, -0.56, PANEL);
  for (let i = 0; i < 4; i++) { const z = L0 + i * 0.617; box(upper, -0.742, -0.732, 2.22, C - 0.02, z + 0.01, z + 0.605, WALL); box(upper, -0.734, -0.722, 2.25, 2.28, z + 0.26, z + 0.36, EDGE); }

  // --- the stretcher's rails
  const K = I.deck;
  box(lower, K.x - K.half, K.x + K.half, F, F + 0.018, K.z0, K.z1, ALU);
  for (const s of [-1, 1]) { box(lower, K.x + s * 0.24 - 0.035, K.x + s * 0.24 + 0.035, F, K.top, K.z0, K.z1, GREY); box(lower, K.x + s * 0.285 - 0.008, K.x + s * 0.285 + 0.008, F, K.top + 0.025, K.z0 + 0.1, K.z1, YELLOW); }
  box(lower, K.x - K.half, K.x + K.half, F, F + 0.06, K.z1, K.z1 + 0.05, DARK); box(lower, K.x - 0.05, K.x + 0.05, F + 0.06, F + 0.1, K.z1 + 0.01, K.z1 + 0.04, RED);

  // --- the meshes
  const level = uniform(0.8), lamps = uniform(1);
  const material = new THREE.MeshBasicNodeMaterial();
  const colour = attribute('color', 'vec3'), lamp = attribute('lamp', 'float');
  material.colorNode = colour.mul(mix(level, lamps, lamp));
  material.name = 'AmbulanceInterior';
  const group = new THREE.Group();
  group.name = 'AmbulanceInterior';
  const mesh = (S) => {
    const { pos, nor, col } = S;
    for (let i = 0; i < pos.length; i += 3) {
      if (S.lamp[i / 3]) continue;
      const e = stripLight(pos[i], pos[i + 1], pos[i + 2], nor[i], nor[i + 1], nor[i + 2]);
      col[i] *= e; col[i + 1] *= e; col[i + 2] *= e;
    }
    const g = S.geometry();
    g.deleteAttribute('normal');
    const m = new THREE.Mesh(g, material);
    group.add(m);
    return m;
  };
  const up = mesh(upper), low = mesh(lower);
  // the panes: the cupboards', and the side windows', frosted but for a strip along the top
  const solid = uniform(1), milk = uniform(0);
  const clear = new THREE.MeshStandardNodeMaterial({ roughness: 0.32, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const tint = attribute('tint', 'vec4');
  clear.colorNode = tint.rgb;
  clear.opacityNode = mix(tint.a, float(1), solid);
  clear.emissiveNode = tint.rgb.mul(milk);
  clear.name = 'AmbulanceGlass';
  const panes = (list) => {
    const p = [], n = [], t = [], c = new THREE.Color(), a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3();
    for (const q of list) {
      a.fromArray(q.p[1]).sub(o.fromArray(q.p[0])); b.fromArray(q.p[3]).sub(o); a.cross(b).normalize();
      c.setHex(q.hex);
      for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...q.p[i]); n.push(a.x, a.y, a.z); t.push(c.r, c.g, c.b, q.alpha); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(t, 4));
    const m = new THREE.Mesh(g, clear);
    group.add(m);
    return m;
  };
  const doors = panes(glass);
  const sides = [];
  for (const s of [1, -1]) {
    const x = s * 1.064, y = N.y1 - 0.13, quad = (a, e) => { const q = [[x, a, N.z1], [x, a, N.z0], [x, e, N.z0], [x, e, N.z1]]; return s > 0 ? q : [q[1], q[0], q[3], q[2]]; };
    sides.push({ p: quad(N.y0, y), hex: 0x9db0ba, alpha: 0.66 }, { p: quad(y, N.y1), hex: 0x36434c, alpha: 0.5 });
  }
  const windows = panes(sides);
  // (drawn for the first frames whatever the camera sees, so that their shaders are made before the doors open)
  let warm = 3;
  const inverse = new THREE.Matrix4(), eye = new THREE.Vector3(), look = new THREE.Vector3();
  const seen = { all: false, people: false };
  return {
    group, material, triangles: { upper: upper.count / 3, lower: lower.count / 3, glass: (glass.length + sides.length) * 2 },
    /** How brightly the compartment's light shines on what stands in it (the stretcher, the people): litMaterial's glow */
    glow: 0,
    /**
     * Each frame: what can be seen from `camera`: all of it through the open rear doors (`doors` 0-1) or, from the
     * driver's seat (`cab`), through the window to the cab when looking back; from the side only what stands behind the
     * frosted window. `night` 0-1; `lit`: its lights are on. Returns { all, people }.
     */
    view(vehicle, camera, { doors: open = 0, cab = false, night = 0, lit = true } = {}) {
      eye.copy(camera.position).applyMatrix4(inverse.copy(vehicle.matrixWorld).invert());
      look.setFromMatrixColumn(camera.matrixWorld, 2).transformDirection(inverse); // (the camera looks along -z)
      const near = eye.x * eye.x + eye.z * eye.z;
      const side = !cab && Math.abs(eye.x) > 1.1 && near < 26 * 26;
      const within = Math.abs(eye.x) < W && eye.z < I.front && eye.z > I.rear;
      seen.all = cab ? look.z > -0.35 : within || (open > 0.01 && eye.z < -2.6 && near < 90 * 90);
      seen.people = seen.all || (side && near < 14 * 14);
      low.visible = doors.visible = seen.all || warm > 0;
      up.visible = seen.all || side || warm > 0;
      if (warm > 0) warm--;
      const day = 1 - night, on = lit ? 1 : 0;
      level.value = 0.2 * day + 0.02 + on * (0.62 - 0.1 * night);
      lamps.value = on ? 1.7 : 0.35;
      this.glow = on * (0.05 + 0.33 * night);
      solid.value = up.visible ? 0 : 1;
      milk.value = on * (0.1 + 0.22 * night);
      return seen;
    },
    windows
  };
}

/**
 * The inner side of a rear door's leaf, a list of coloured geometries in its hinge's frame (`side` 1: the left one;
 * `w`, `h` the leaf): the white lining, the frosted window, the yellow handrail, the latch, the red and white
 * reflectors that warn the traffic when it stands open; on the left leaf the strip that covers the gap between the two.
 */
export function doorLining(side, w, h, { box, tube }) {
  const s = side, x = (v) => -s * v, z = 0.03, p = [], m = w / 2;
  p.push(box(w - 0.07, h - 0.08, 0.02, 0xe8ecec, x(m), 0, z));
  p.push(box(0.52, 0.64, 0.012, 0x1f2327, x(m), 0.42, z + 0.012), box(0.46, 0.58, 0.012, 0x9fb1ba, x(m), 0.42, z + 0.016), box(0.46, 0.13, 0.012, 0x4d5b65, x(m), 0.645, z + 0.0165));
  // (the handrail: along the middle, then down to the hinge)
  const rail = [[x(w - 0.12), -0.03], [x(0.2), -0.03], [x(0.13), -0.09], [x(w - 0.16), -0.5]];
  for (let i = 1; i < rail.length; i++) p.push(tube([...rail[i - 1], z + 0.07], [...rail[i], z + 0.07], 0.015, 0xf2b51a));
  for (const i of [0, 1, 3]) p.push(tube([...rail[i], z], [...rail[i], z + 0.078], 0.013, 0xf2b51a));
  p.push(box(0.07, 0.17, 0.03, 0x1f2327, x(w - 0.09), -0.24, z + 0.02), box(0.03, 0.12, 0.03, 0xb4bbc1, x(w - 0.09), -0.24, z + 0.045));
  p.push(box(0.18, 0.13, 0.006, 0xffffff, x(0.24), -0.62, z + 0.013), box(0.18, 0.03, 0.007, 0x2f9e4f, x(0.24), -0.57, z + 0.0135), box(0.12, 0.012, 0.007, 0x6b747c, x(0.24), -0.62, z + 0.0135), box(0.12, 0.012, 0.007, 0x6b747c, x(0.24), -0.65, z + 0.0135));
  for (let i = 0; i < 6; i++) p.push(box((w - 0.12) / 6, 0.07, 0.006, i % 2 ? 0xffffff : 0xe2241c, x(0.06 + ((w - 0.12) / 6) * (i + 0.5)), -h / 2 + 0.1, z + 0.013));
  for (let i = 0; i < 6; i++) p.push(box(0.045, 0.11, 0.006, i % 2 ? 0xffffff : 0xe2241c, x(w - 0.07), 0.13 + 0.11 * i, z + 0.013));
  if (s > 0) p.push(box(0.09, h, 0.012, 0xefe41c, x(w + 0.01), 0, z - 0.004));
  return p;
}

// --- The driver's cab -----------------------------------------------------------------------------------------------------------
const SCREEN = { w: 256, h: 160, wide: 0.2 };
let screen = null;
function screenOf() {
  if (screen) return screen;
  const canvas = document.createElement('canvas');
  canvas.width = SCREEN.w; canvas.height = SCREEN.h;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
  screen = { canvas, map, key: null };
  drawCall(null);
  return screen;
}
function drawCall(s) {
  const x = screen.canvas.getContext('2d'), font = (w, px) => { x.font = `${w} ${px}px system-ui, "Helvetica Neue", Arial, sans-serif`; };
  const fit = (w, px, text, room) => { do font(w, px--); while (px > 12 && x.measureText(text).width > room); };
  x.fillStyle = '#0c1a2a'; x.fillRect(0, 0, SCREEN.w, SCREEN.h);
  x.textBaseline = 'middle'; x.textAlign = 'left';
  x.fillStyle = s?.urgent ? '#b81d1d' : '#1a4f8f'; x.fillRect(0, 0, SCREEN.w, 34);
  x.fillStyle = '#ffffff'; font(800, 20); x.fillText('144', 10, 18);
  if (s) {
    x.textAlign = 'right'; fit(700, 18, s.head, 180); x.fillText(s.head, SCREEN.w - 10, 18); x.textAlign = 'left';
    x.fillStyle = '#9fc3e6'; fit(600, 17, s.line, 236); x.fillText(s.line, 10, 54);
    x.fillStyle = '#ffffff'; fit(800, 28, s.place, 236); x.fillText(s.place, 10, 82);
    x.fillStyle = '#ffd23a'; fit(800, 30, s.distance, 150); x.fillText(s.distance, 10, 117);
    // (the way there: how much of it is driven)
    x.fillStyle = '#23384f'; x.fillRect(10, 140, 236, 9); x.fillStyle = '#39c46a'; x.fillRect(10, 140, 236 * Math.max(0, Math.min(1, s.share || 0)), 9);
  }
  screen.map.needsUpdate = true;
}
/** The call on the cab's screen: { head, line, place, distance, share (of the way), urgent }; drawn only when it changes */
export function setCallScreen(s) {
  if (!screen) return; // (nobody has looked into the cab yet)
  const key = s ? [s.head, s.line, s.place, s.distance, Math.round((s.share || 0) * 60), s.urgent].join('|') : '';
  if (key === screen.key) return;
  screen.key = key;
  drawCall(s);
}
export const callScreenBuilt = () => !!screen;

/**
 * What the ambulance's cab has over a van's (js/cockpit.js buildCabin: `S` its Sculpt, `c` its measures, `kit`, `parts`
 * its moving parts): right of the wheel the panel for the blue light and the siren, whose lamps light with them
 * (LAMP.BEACON), the call's screen over it, the radio's handset on its curly cord; a map lamp and a clipboard on the
 * passenger's side, a torch, the frame of the window to the compartment, the passenger's handle.
 */
export function ambulanceCab(S, c, { LAMP, faceFrame }, parts) {
  const [ex, ey, ez] = c.seat, D = c.dash, P = c.cluster, BLACK = 0x17191c, KEY = 0x3a3f46;
  const turned = (x, y, z, tilt, yaw) => new THREE.Matrix4().makeRotationY(-yaw).setPosition(x, y, z).multiply(faceFrame(0, 0, 0, tilt));
  // the panel, turned to the driver: two rows of keys, the first the blue light and the horn, their lamps over them
  const at = [ex - 0.35, D.top - 0.135, D.edge - 0.03], yaw = 0.42, tilt = 0.42;
  S.beam([at[0], at[1] - 0.12, at[2] + 0.09], [at[0], at[1] - 0.02, at[2] + 0.03], 0.09, 0.05, BLACK);
  S.frame(turned(...at, tilt, yaw));
  S.box(0.235, 0.125, 0.035, 0, 0, -0.018, BLACK).box(0.222, 0.112, 0.004, 0, 0, 0, 0x25282d);
  const key = (i, r, hex, lamp, w = 0.044) => { const x = -0.081 + i * 0.054, y = 0.022 - r * 0.052; S.box(w, 0.034, 0.008, x, y, 0.004, hex ? KEY : BLACK); if (hex) S.poly([[x - 0.015, y - 0.01], [x + 0.015, y - 0.01], [x + 0.015, y + 0.01], [x - 0.015, y + 0.01]], 0.0086, hex, lamp); };
  key(0, 0, 0x071640, LAMP.BEACON); key(1, 0, 0x071640, LAMP.BEACON); key(2, 0, 0x2a1602, LAMP.BEACON); key(3, 0, 0x5b6066, LAMP.BACKLIGHT);
  key(0, 1, 0x8a8f95, LAMP.BACKLIGHT); key(1, 1, 0x8a8f95, LAMP.BACKLIGHT); key(2, 1, 0x7a2a22, LAMP.BACKLIGHT); key(3, 1, 0x3f7a4a, LAMP.BACKLIGHT);
  // (on the first the beacon, on the third the horn, drawn)
  S.disc(-0.081, 0.02, 0.005, 0.0092, 0x8a93a8, LAMP.BEACON, 8).line(-0.09, 0.015, -0.072, 0.015, 0.0025, 0.0092, 0x8a93a8, LAMP.BEACON);
  S.poly([[0.02, 0.018], [0.03, 0.014], [0.034, 0.014], [0.034, 0.03], [0.03, 0.03], [0.02, 0.026]], 0.0092, 0xa08a58, LAMP.BEACON);
  S.disc(-0.027, 0.022, 0.006, 0.0092, 0x8a93a8, LAMP.BEACON, 8);
  S.frame();
  // the call's screen on its arm over the panel (a phone held upright sees no further than the pod: there it is in it)
  const w = SCREEN.wide, h = (w * SCREEN.h) / SCREEN.w, k = P.scale ?? 1;
  const screenAt = [ex - 0.35, P.at[1] + 0.075, P.at[2] - 0.02];
  S.tube([screenAt[0], screenAt[1] - 0.03, screenAt[2] + 0.02], [screenAt[0] - 0.19, D.top - 0.02, screenAt[2] + 0.12], 0.012, BLACK, 6);
  const back = new S.constructor();
  back.box(w + 0.02, h + 0.02, 0.02, 0, 0, -0.0115, BLACK);
  const inPod = new THREE.Vector3(-P.width * 0.315, 0.004 * k, 0.03).applyMatrix4(faceFrame(P.at[0], P.at[1], P.at[2], P.tilt)).toArray();
  parts.push({ geometry: back.geometry(), place: (aspect) => (aspect < 1.1 ? { position: inPod, tilt: P.tilt, scale: (P.width * 0.31) / w } : { position: screenAt, tilt: P.tilt * 0.8, yaw: -0.36, scale: 1 }) });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h).toNonIndexed(), new THREE.MeshBasicNodeMaterial({ map: screenOf().map }));
  face.name = 'CallScreen';
  parts.push({ mesh: face, parent: parts.length });
  // the radio: the set under the panel, the handset in its cradle, the curly cord between
  const rx = -0.02, ry = D.top - 0.115, rz = D.edge - 0.012;
  S.box(0.055, 0.17, 0.03, rx, ry - 0.09, rz - 0.004, BLACK).box(0.046, 0.045, 0.045, rx, ry - 0.035, rz - 0.02, BLACK).box(0.046, 0.045, 0.045, rx, ry - 0.145, rz - 0.02, BLACK).box(0.03, 0.09, 0.035, rx, ry - 0.09, rz - 0.022, 0x2a2d32);
  S.box(0.012, 0.012, 0.004, rx, ry - 0.09, rz - 0.041, 0x2f9e4f, { lamp: LAMP.ALWAYS });
  let last = null;
  for (let i = 0; i <= 30; i++) {
    const t = i / 30, a = t * Math.PI * 14, p = [rx - 0.02 - 0.12 * t + Math.cos(a) * 0.009, ry - 0.17 - 0.11 * Math.sin(t * Math.PI) + 0.03 * t, rz - 0.012 + Math.sin(a) * 0.009];
    if (last) S.tube(last, p, 0.0032, BLACK, 4);
    last = p;
  }
  // the passenger's side: a map lamp on its goose neck, the clipboard with the report on the dash, gloves, the handle
  const px = -ex;
  const neck = [[px + 0.22, D.top + 0.01, D.edge + 0.1], [px + 0.22, D.top + 0.14, D.edge + 0.1], [px + 0.2, D.top + 0.2, D.edge + 0.05], [px + 0.15, D.top + 0.2, D.edge]];
  for (let i = 1; i < neck.length; i++) S.tube(neck[i - 1], neck[i], 0.006, BLACK, 6);
  S.tube(neck[3], [px + 0.12, D.top + 0.17, D.edge - 0.02], 0.016, BLACK, 8);
  S.box(0.23, 0.008, 0.31, px - 0.04, D.top + 0.022, D.edge + 0.19, 0x7a5a38, { ry: 0.2 }).box(0.2, 0.004, 0.27, px - 0.04, D.top + 0.028, D.edge + 0.18, 0xaeb2b0, { ry: 0.2 }).box(0.09, 0.012, 0.02, px - 0.07, D.top + 0.033, D.edge + 0.32, 0x9aa1a8, { ry: 0.2 });
  for (let i = 0; i < 4; i++) S.box(0.13, 0.002, 0.008, px - 0.03 + i * 0.006, D.top + 0.031, D.edge + 0.1 + i * 0.035, i ? 0x6b747c : 0xc4161c, { ry: 0.2 });
  S.tube([-c.halfW + 0.03, ey + 0.1, c.screen.z0 - 0.42], [-c.halfW + 0.05, ey - 0.16, c.screen.z0 - 0.24], 0.013, BLACK, 7);
  // over the windscreen the console with its reading lamps; on the wall behind the seats the window's frame, a torch, a jacket's hook
  const s = c.screen, back0 = c.back.z;
  S.box(0.34, 0.045, 0.16, 0, c.roof - 0.02, s.z1 - 0.12, 0x6c7076).box(0.05, 0.004, 0.05, 0.1, c.roof - 0.044, s.z1 - 0.13, 0xb9bdb8, { lamp: LAMP.BACKLIGHT }).box(0.05, 0.004, 0.05, -0.1, c.roof - 0.044, s.z1 - 0.13, 0xb9bdb8, { lamp: LAMP.BACKLIGHT });
  const y0 = c.belt + 0.22, y1 = c.roof - 0.16, hw = 0.46;
  for (const y of [y0, y1]) S.box(2 * hw + 0.04, 0.03, 0.02, 0, y, back0 + 0.008, BLACK);
  for (const sx of [-1, 0, 1]) S.box(sx ? 0.03 : 0.018, y1 - y0, 0.02, sx * hw, (y0 + y1) / 2, back0 + (sx ? 0.008 : 0.004), BLACK);
  S.tube([-0.7, c.belt + 0.06, back0 + 0.045], [-0.7, c.belt + 0.3, back0 + 0.045], 0.018, 0xe0a81c, 8).tube([-0.7, c.belt + 0.28, back0 + 0.045], [-0.7, c.belt + 0.35, back0 + 0.045], 0.027, BLACK, 8);
  // the door posts at the wall, the belts on them, a red folder between the seats
  for (const sx of [-1, 1]) S.beam([sx * (c.halfW + 0.02), c.belt, back0 + 0.05], [sx * (c.roofHalfW + 0.02), c.roof, back0 + 0.05], 0.05, 0.16, c.trim.pillar).beam([sx * (c.halfW - 0.02), ey + 0.12, back0 + 0.08], [sx * (c.halfW - 0.06), c.floor + 0.3, back0 + 0.1], 0.045, 0.006, BLACK);
  S.box(0.05, 0.26, 0.2, 0.02, c.floor + 0.32, ez - 0.05, 0xb3121b).box(0.2, 0.3, 0.32, 0, c.floor + 0.14, ez - 0.04, 0x2b2e33);
}
