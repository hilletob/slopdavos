import { KIND, Kit, PART, STEEL, paint } from './lift-parts.js';
import { QUALITY } from './quality.js';

// js/lift-cabins.js
// The cabins of Davos's gondolas and aerial tramways after photographs. Origin on the rope (the track ropes), y up, +z
// along it, -x the outside, where a gondola's hanger passes the pylons' rollers.
//  - Rinerhornbahn: light grey barrel-shaped eight-seaters, brown-tinted panes in black frames, the name on both ends, the
//    ski boxes beside the doors; Schiferbahn 2: the same cabin in blue with blue glass, a white field with the name;
//  - Gipfelbahn: blue and yellow, eight-sided, on two grey arms with a platform and a ladder between them, red carriage;
//    Parsennhüttenbahn: white with a red field, on one light grey arm;
//  - Pischabahn: red with the big white name, hung on a lattice pyramid;
//  - Güggel: the small light grey cabin on its two rods.
//  - Jakobshornbahn, both sections: black and glazed all round, the red band along the floor, the hollow white name on all
//    four sides and the cabin's number, on one heavy black arm that kinks out round the pylons' saddles.
// cabinKit(id, near): the far shape has
// at most 60 triangles. DROP: how far under the rope the floor hangs.

const FINE = !QUALITY.mobile;
const glass = (c, o) => paint(c, 0.1, 0.25, KIND.PLAIN, o);
export const CABINS = {
  rinerhorn: { kind: 'gondola', body: paint(0xc9c8c3, 0.4, 0.2), panel: paint(0xe3e3e0, 0.4, 0.1), glass: glass(0x4e382b, 0.74), name: 'rinerhorn', rack: true },
  schifer: { kind: 'gondola', body: paint(0x1c6fa6, 0.35, 0.2), panel: paint(0xe8eaec, 0.4, 0.05), glass: glass(0x16506e, 0.72), name: 'parsenn', rack: true },
  gipfel: { kind: 'tram', w: 3.0, l: 5.6, h: 2.6, hang: 5.4, arms: 'twin', roof: paint(0xa9a82c, 0.5), body: paint(0x1b3c9b, 0.35, 0.05), frame: paint(0x565d40, 0.5, 0.2), end: paint(0xf2c321, 0.4), sill: STEEL.red, glass: glass(0x26313a, 0.62), name: 'gipfel', endName: 'gipfelEnd', carriage: STEEL.red },
  huette: { kind: 'tram', w: 3.2, l: 6.0, h: 2.6, hang: 5.4, arms: 'single', roof: paint(0xe9ecee, 0.5), body: paint(0xd9dcdd, 0.4, 0.05), frame: paint(0xe9ecee, 0.45, 0.1), end: paint(0xd9dcdd, 0.4, 0.05), sill: STEEL.galv, glass: glass(0x24343c, 0.66), name: 'huette', field: STEEL.red, carriage: STEEL.dark },
  pischa: { kind: 'tram', w: 3.2, l: 5.8, h: 2.7, hang: 5.9, arms: 'lattice', roof: STEEL.white, body: paint(0xc4281f, 0.35, 0.05), frame: paint(0xc4281f, 0.4, 0.05), end: paint(0xc4281f, 0.35, 0.05), sill: STEEL.white, glass: glass(0x26313a, 0.62), name: 'pischa', endName: 'pischa', carriage: STEEL.galv },
  jakob1: { kind: 'jakob', w: 3.4, l: 7.2, h: 2.7, hang: 6.0 },
  jakob2: { kind: 'jakob', w: 3.0, l: 5.6, h: 2.6, hang: 4.6 },
  gueggel: { kind: 'tram', w: 2.0, l: 2.9, h: 2.3, hang: 3.6, arms: 'twin', roof: STEEL.white, body: paint(0xc4c8c8, 0.4, 0.05), frame: paint(0xc4c8c8, 0.4, 0.05), end: paint(0xc4c8c8, 0.4, 0.05), sill: STEEL.galv, glass: glass(0x26313a, 0.62), carriage: STEEL.galv }
};
export const cabinId = (r) => (r.kind === 'gondola' || r.kind === 'mixed_lift' ? (/Schifer/.test(r.name) ? 'schifer' : 'rinerhorn')
  : /Jakobshorn/.test(r.name) ? (/Sektion 1/.test(r.name) ? 'jakob1' : 'jakob2') : /Gipfel/.test(r.name) ? 'gipfel' : /hütte/.test(r.name) ? 'huette' : /Pischa/.test(r.name) ? 'pischa' : (r.occupancy || 20) < 50 ? 'gueggel' : 'huette');
export const GONDOLA_DROP = 4.42;
export const cabinDropOf = (id) => (CABINS[id].kind === 'gondola' ? GONDOLA_DROP : CABINS[id].hang + CABINS[id].h);
export const cabinKit = (id, near = true) => (CABINS[id].kind === 'jakob' ? jakobshorn(CABINS[id], near) : CABINS[id].kind === 'gondola' ? gondola(CABINS[id], near) : tram(CABINS[id], near));

// A plan of twelve corners, its own rounded by c: [y, half width, half length, c]
function ring([y, x, z, c]) {
  const e = c * 0.3;
  return [[-x + c, y, z], [x - c, y, z], [x - e, y, z - e], [x, y, z - c], [x, y, -z + c], [x - e, y, -z + e], [x - c, y, -z], [-x + c, y, -z], [-x + e, y, -z + e], [-x, y, -z + c], [-x, y, z - c], [-x + e, y, z - e]];
}
const LIT = [[0.5, 0.5], [0.5, 0.5], [0.5, 0.5], [0.5, 0.5]];
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// --- The eight-seaters ----------------------------------------------------------------------------------------------------------
function gondola(s, near) {
  const k = new Kit(), roof = -2.42, floor = -GONDOLA_DROP, belt = -3.52;
  // [y, half width, half length, corner]: the barrel shape, bulging at the belt
  const L = [[roof, 0.66, 0.6, 0.1], [roof - 0.14, 0.84, 0.8, 0.15], [-2.95, 0.97, 0.95, 0.17], [belt, 1.02, 1.01, 0.18], [-3.95, 0.97, 0.95, 0.17], [floor + 0.06, 0.8, 0.76, 0.14], [floor, 0.7, 0.66, 0.1]];
  if (!near) {
    k.bar([-0.2, 0, 0], [-0.3, -1.4, 0], 0.13, 0.13, STEEL.galv);
    k.bar([-0.3, -1.35, 0], [0, -1.95, 0], 0.13, 0.13, STEEL.galv);
    k.bar([0, -1.9, 0], [0, roof, 0], 0.13, 0.13, STEEL.galv);
    const box = (a, b, m) => { const q = ([y, x, z]) => [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], A = q(a), B = q(b); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; k.face([A[i], A[j], B[j], B[i]], m); } };
    box(L[3], L[1], s.glass); box(L[6], L[3], s.panel); // (glass above, the panels below)
    k.face([[-0.84, L[1][0], 0.8], [0.84, L[1][0], 0.8], [0.84, L[1][0], -0.8], [-0.84, L[1][0], -0.8]], s.body);
    k.face([[-0.7, floor, -0.66], [0.7, floor, -0.66], [0.7, floor, 0.66], [-0.7, floor, 0.66]], STEEL.dark);
    return k;
  }
  // The grip, the hanger outside past the rollers and in over the roof, its post
  k.as(PART.GRIP, () => {
    k.box(0.15, 0.2, 0.6, -0.1, 0.03, 0, STEEL.dark);
    for (const z of [-0.22, 0.22]) {
      k.tube([[-0.24, 0.14, z], [-0.02, 0.14, z]], 0.06, STEEL.galv, { sides: 6, caps: FINE });
      k.wheel([-0.34, 0.08, z], 0.03, 0.085, STEEL.black, { seg: FINE ? 9 : 6 });
    }
  });
  k.tube([[-0.16, 0.05, 0], [-0.34, -0.2, 0], [-0.36, -0.9, 0], [-0.33, -1.3, 0], [-0.16, -1.62, 0], [0.16, -1.74, 0]], 0.055, STEEL.galv, { sides: 6, smooth: FINE ? 2 : 1, caps: true });
  k.bar([0.05, -1.66, 0], [0.05, roof + 0.02, 0], 0.1, 0.13, STEEL.galv);
  k.box(0.7, 0.07, 0.24, 0, roof + 0.05, 0, STEEL.dark);
  // The body: rings of twelve corners, the corners in the frame's colour, panes over the belt, panels under it
  const rings = L.map(ring), panes = [];
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < 12; j++) {
    const q = [rings[i + 1][j], rings[i + 1][(j + 1) % 12], rings[i][(j + 1) % 12], rings[i][j]], flat = j % 3 === 0, upper = i === 1 || i === 2;
    if (flat && upper) { panes.push(q); continue; }
    k.face(q, flat && (i === 3 || i === 4) ? (j % 6 === 0 ? s.panel : s.body) : i === 5 ? STEEL.dark : s.body);
  }
  k.face(rings[0], s.body); // the roof
  k.face([...rings.at(-1)].reverse(), STEEL.dark); // the floor's underside
  k.face(ring([floor + 0.1, 0.78, 0.74, 0.14]), STEEL.dark); // the floor inside, the benches along both ends
  for (const e of [-1, 1]) { k.box(1.4, 0.07, 0.36, 0, floor + 0.52, e * 0.6, STEEL.dark); k.box(1.4, 0.42, 0.05, 0, floor + 0.78, e * 0.82, STEEL.dark, { rx: -e * 0.1 }); }
  // Black pane frames: round each end's window, the doors' rails and the gap between their leaves
  const at = (i, j, t, u) => { const a = rings[i][j], b = rings[i][(j + 1) % 12]; return a.map((v, c) => v + (b[c] - v) * t + (u ? 0 : 0)); };
  for (const j of [0, 3, 6, 9]) {
    const cols = j % 6 === 0 ? [0.015, 0.985] : [0.015, 0.33, 0.5, 0.67, 0.985];
    for (const t of cols) for (const [a, b] of [[3, 2], [2, 1]]) k.bar(at(a, j, t), at(b, j, t), 0.05, 0.035, STEEL.black);
    for (const i of [1, 3]) k.bar(at(i, j, 0), at(i, j, 1), 0.035, i === 3 ? 0.09 : 0.06, STEEL.black);
    if (j % 6) for (const t of [0.33, 0.5, 0.67]) { k.bar(at(5, j, t), at(4, j, t), 0.03, 0.03, STEEL.dark); k.bar(at(4, j, t), at(3, j, t), 0.03, 0.03, STEEL.dark); }
  }
  // The name on both ends, the black grips at the belt's corners, the ski boxes beside the doors
  for (const j of [0, 6]) {
    k.sign([at(5, j, 0.02), at(5, j, 0.98), at(4, j, 0.98), at(4, j, 0.02)], s.name, s.panel, { inset: 0.05, lift: 0.015 });
    k.face([at(4, j, 0.02), at(4, j, 0.98), at(3, j, 0.98), at(3, j, 0.02)].map(([x, y, z]) => [x, y, z * 1.004]), STEEL.grate);
  }
  if (s.rack) for (const e of [-1, 1]) for (const z of [-0.4, 0.4]) {
    k.box(0.17, 0.42, 0.42, e * 1.06, floor + 0.38, z, STEEL.galv, { skip: 't' });
    k.box(0.12, 0.05, 0.4, e * 1.04, belt + 0.4, z, STEEL.black);
  }
  for (const e of [-1, 1]) k.tube([[e * 0.45, floor, -0.5], [e * 0.45, floor - 0.1, 0], [e * 0.45, floor, 0.5]], 0.025, STEEL.galv, { sides: 4 });
  for (const q of panes) k.face(q, s.glass);
  return k;
}

// --- The aerial tramways' cabins ------------------------------------------------------------------------------------------------
function tram(s, near) {
  const { w, l, h, hang } = s, k = new Kit(), roof = -hang, floor = roof - h, sill = floor + h * 0.4, big = w > 2.5;
  const cx = w * 0.2, cz = l * 0.13;
  const plan = (y, f = 1) => { const x = (w / 2) * f, z = (l / 2) * f; return [[-x + cx, y, z], [x - cx, y, z], [x, y, z - cz], [x, y, -z + cz], [x - cx, y, -z], [-x + cx, y, -z], [-x, y, -z + cz], [-x, y, z - cz]]; };
  const skin = (a, b, m) => { for (let j = 0; j < 8; j++) k.face([a[j], a[(j + 1) % 8], b[(j + 1) % 8], b[j]], typeof m === 'function' ? m(j) : m); };
  const lower = (j) => (j === 0 || j === 4 ? s.end : s.body);
  if (!near) {
    skin(plan(floor, 0.95), plan(sill), lower); // 16
    skin(plan(sill), plan(roof - 0.1), { ...s.glass, rgb: s.glass.rgb.map((c) => c + 0.02) });
    k.face(plan(roof - 0.1), s.roof); // 6
    const x = big ? 0.35 : 0.2;
    if (s.arms === 'single') { k.bar([-0.7, 0, 0], [-0.7, -hang * 0.5, 0], 0.34, 0.5, STEEL.white); k.bar([-0.7, -hang * 0.5, 0], [0, roof, 0], 0.3, 0.45, STEEL.white); }
    else if (s.arms === 'lattice') for (const e of [-1, 1]) k.bar([0, -0.4, e * 0.35], [0, roof, e * 1.2], 0.4, 0.1, STEEL.white);
    else for (const e of [-1, 1]) k.bar([e * x, -0.3, 0], [e * x, roof, 0], 0.14, 0.24, STEEL.galv);
    return k; // (54, the carriage left to the ropes)
  }
  // The body: panels under the sill, the panes with their posts, the roof's edge, the floor's beams
  const F = plan(floor, 0.95), S = plan(sill), T = plan(roof - 0.16, 0.985), U = plan(roof), f1 = plan(floor - 0.05, 0.93);
  skin(F, S, lower);
  skin(f1, plan(floor + 0.05, 0.965), s.sill);
  skin(T, U, s.roof);
  k.face(plan(roof), paint(0x8d9296, 0.7, 0.2));
  k.face([...f1].reverse(), STEEL.grate);
  k.face(plan(floor + 0.12, 0.93), STEEL.dark);
  for (let i = 0; i < 4; i++) k.box(w * 0.86, 0.09, 0.09, 0, floor - 0.1, (i - 1.5) * l * 0.23, STEEL.grate);
  for (let j = 0; j < 8; j++) {
    const a = S[j], b = S[(j + 1) % 8], c = T[j], d = T[(j + 1) % 8], n = j === 2 || j === 6 ? (big ? 5 : 3) : j % 4 === 0 ? 2 : 1;
    for (let i = 0; i < n; i++) k.bar(lerp(a, b, i / n), lerp(c, d, i / n), 0.06, 0.06, s.frame);
    k.bar(a, b, 0.05, 0.08, s.frame);
    k.bar(lerp(a, c, 0.36), lerp(b, d, 0.36), 0.025, 0.025, STEEL.galv); // the rail inside
  }
  for (const [j, name, m, t] of [[2, s.name, s.field || s.body, [0.14, 0.78]], [6, s.name, s.field || s.body, [0.14, 0.78]], [0, s.endName, s.end, [0.04, 0.96]], [4, s.endName, s.end, [0.04, 0.96]]]) {
    if (!name) continue;
    const a = F[j], b = F[(j + 1) % 8], c = S[(j + 1) % 8], d = S[j], v = [0.14, 0.9], q = (x, y) => lerp(lerp(a, b, x), lerp(d, c, x), y);
    const wide = name === 'pischa' ? t : [t[0], t[1]], tall = name === 'pischa' ? v : name === 'gipfelEnd' ? [0.3, 0.75] : [0.38, 0.8];
    k.sign([q(wide[0], tall[0]), q(wide[1], tall[0]), q(wide[1], tall[1]), q(wide[0], tall[1])], name, m, { lift: 0.02 });
  }
  if (s === CABINS.gipfel) for (const j of [2, 6]) { // the yellow field at the sides' end
    const a = F[j], b = F[(j + 1) % 8], c = S[(j + 1) % 8], d = S[j], q = (x, y) => lerp(lerp(a, b, x), lerp(d, c, x), y);
    const P = [q(0.82, 0.04), q(0.995, 0.04), q(0.995, 0.97), q(0.88, 0.97)], o = Math.sign(a[0]) * 0.012;
    k.face(P.map((p) => [p[0] + o, p[1], p[2]]), s.end);
  }
  // The carriage on the two track ropes, tilted along them (PART.GRIP): its beam, the running wheels, the grip of the haul rope;
  // the axle and the hanger, which hangs plumb from it
  const len = big ? 3.6 : 1.8, steel = STEEL.galv;
  k.as(PART.GRIP, () => {
    for (const x of [-0.35, 0.35]) {
      k.box(0.1, 0.3, len, x * 0.62, -0.02, 0, s.carriage);
      const n = big ? 8 : 4;
      for (let i = 0; i < n; i++) k.wheel([x, 0.16, ((i + 0.5) / n - 0.5) * len], 0.05, 0.16, STEEL.dark, { seg: FINE ? 9 : 6 });
    }
    k.box(0.55, 0.32, 0.7, 0, 0.35, len * 0.36, steel);
  });
  k.box(0.9, 0.24, 0.5, 0, -0.06, 0, steel);
  if (s.arms === 'lattice') {
    // the pyramid of tubes: four legs from the carriage to the roof, braced
    const X = w * 0.32, Z = l * 0.22, legs = [[-1, 1], [1, 1], [1, -1], [-1, -1]], p = (i, t) => { const [a, b] = legs[i % 4]; return [a * (0.14 + (X - 0.14) * t), -0.2 + (roof + 0.2) * t, b * (0.32 + (Z - 0.32) * t)]; };
    const N = FINE ? 5 : 3;
    for (let i = 0; i < 4; i++) {
      k.tube([p(i, 0), p(i, 1)], 0.055, STEEL.white, { sides: 5 });
      for (let j = 0; j < N; j++) { const a = j / N, b = (j + 1) / N; k.bar(p(i, b), p(i + 1, b), 0.04, 0.04, STEEL.white); k.bar(p(i + (j % 2), a), p(i + 1 - (j % 2), b), 0.035, 0.035, STEEL.white); }
    }
  } else if (s.arms === 'single') {
    // one light grey arm, plumb beside the ropes and in to the roof, a ladder on its back
    const o = -0.72, q = -hang * 0.5;
    k.box(Math.abs(o) + 0.3, 0.4, 0.7, o / 2, 0.12, 0, STEEL.white);
    k.bar([o, 0.3, 0], [o, q - 0.1, 0], 0.34, 0.5, STEEL.white); k.bar([o, q, 0], [0, roof + 0.1, 0], 0.3, 0.48, STEEL.white);
    k.box(0.7, 0.2, 2.4, 0, roof + 0.12, 0, STEEL.white); for (const z of [-1.5, 1.4]) k.box(0.7, 0.4, 0.8, 0.3, roof + 0.2, z, STEEL.white);
    for (const z of [-0.17, 0.17]) k.bar([o - 0.28, q, z], [o - 0.28, 0.1, z], 0.03, 0.03, steel);
    for (let i = 0; i < 7; i++) k.bar([o - 0.28, q + 0.2 + i * 0.35, -0.17], [o - 0.28, q + 0.2 + i * 0.35, 0.17], 0.025, 0.025, steel);
  } else {
    const x = big ? 0.46 : 0.24, z = big ? 0.12 : 0.1, foot = big ? 0.95 : 0.4;
    for (const e of [-1, 1]) {
      k.bar([e * 0.3, -0.05, 0], [e * x, -hang * 0.22, 0], z, 0.24, steel);
      k.bar([e * x, -hang * 0.2, 0], [e * x, roof + 0.05, 0], z, 0.26, steel);
      if (big) for (const d of [-1, 1]) k.face([[e * x, roof + 0.95, d * 0.1], [e * x, roof + 0.05, d * foot], [e * x, roof + 0.05, 0], [e * x, roof + 0.95, 0]].map((q, i, a) => (d * e > 0 ? a[3 - i] : q)), steel);
      k.box(z + 0.08, 0.14, big ? 2.2 : 0.8, e * x, roof + 0.08, 0, steel);
    }
    if (big) {
      // the platform half-way with its rail, the ladder up to it, the lockers on the roof
      const y = -hang * 0.56;
      k.box(1.3, 0.05, 0.7, 0, y, 0, STEEL.grate);
      for (const d of [-0.34, 0.34]) { for (const u of [0.5, 1]) k.bar([-0.65, y + u, d], [0.65, y + u, d], 0.03, 0.03, steel); for (const e of [-0.65, 0.65]) k.bar([e, y, d], [e, y + 1, d], 0.03, 0.03, steel); }
      for (const d of [-0.16, 0.16]) k.bar([x + 0.14, roof + 0.1, d], [x + 0.14, y + 1, d], 0.025, 0.025, steel);
      for (let i = 0; i < 9; i++) k.bar([x + 0.14, roof + 0.3 + i * 0.35, -0.16], [x + 0.14, roof + 0.3 + i * 0.35, 0.16], 0.02, 0.02, steel);
      k.box(0.8, 0.45, 0.9, 0, roof + 0.23, l * 0.26, steel);
      k.box(0.7, 0.3, 1.2, 0, roof + 0.15, -l * 0.25, STEEL.grate);
    }
  }
  for (let j = 0; j < 8; j++) k.face([S[j], S[(j + 1) % 8], T[(j + 1) % 8], T[j]], { ...s.glass, k: KIND.PANES }, LIT);
  return k;
}

// --- The Jakobshornbahn's ----------------------------------------------------------------------------------------------------------
const gloss = paint(0x121417, 0.22, 0.3), redBand = paint(0xc3121d, 0.3, 0.1), clear = (m) => ({ ...m, o: 0 });
function jakobshorn(s, near) {
  const { w, l, h, hang } = s, k = new Kit(), roof = -hang, floor = roof - h, X = w / 2, Z = l / 2, band = floor + 0.5, off = -(X * 0.5), rake = h * 0.24; // (the ends lean in to the roof)
  if (!near) {
    const box = (a, b, m) => { const q = ([y, x, z]) => [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], A = q(a), B = q(b); for (let i = 0; i < 4; i++) k.face([A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]], m); };
    box([floor, X - 0.1, Z - 0.2], [band, X, Z], redBand); box([band, X, Z], [roof - 0.15, X - 0.1, Z - rake], paint(0x1d242b, 0.12, 0.3));
    k.face([[-X + 0.1, roof - 0.15, Z - rake], [X - 0.1, roof - 0.15, Z - rake], [X - 0.1, roof - 0.15, -Z + rake], [-X + 0.1, roof - 0.15, -Z + rake]], gloss);
    k.bar([off, 0, 0], [off, -hang * 0.42, 0], 0.4, 0.55, STEEL.white); k.bar([off, -hang * 0.42, 0], [0, roof, 0], 0.4, 0.6, STEEL.black);
    k.box(0.7, 0.4, 1.2, 0, -0.1, 0, STEEL.dark, { skip: 'fk' }); // (short: the far shape is all one piece, its carriage does not tilt)
    return k;
  }
  const L = [[roof, X - 0.45, Z - rake - 0.42, 0.3], [roof - 0.09, X - 0.2, Z - rake - 0.12, 0.36], [roof - 0.32, X - 0.05, Z - rake + 0.05, 0.36], [band, X, Z - 0.02, 0.34], [floor + 0.2, X - 0.02, Z, 0.34], [floor, X - 0.2, Z - 0.24, 0.3]], R = L.map(ring), panes = [];
  for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < 12; j++) {
    const q = [R[i + 1][j], R[i + 1][(j + 1) % 12], R[i][(j + 1) % 12], R[i][j]], end = j % 6 === 0, side = j % 6 === 3;
    if (i === 2) { panes.push(q); continue; }
    k.face(q, i === 3 ? (side ? gloss : redBand) : i === 4 ? (side ? STEEL.grate : redBand) : gloss);
    if (end && i === 3) k.bar(lerp(q[0], q[3], 0.12), lerp(q[1], q[2], 0.12), 0.03, 0.05, STEEL.black); // (the black joint through the ends' red)
  }
  k.face(R[0], paint(0x1a1c1f, 0.5, 0.2)); k.face([...R.at(-1)].reverse(), paint(0x55585a, 0.7, 0.1)); k.face(ring([floor + 0.24, X - 0.1, Z - 0.1, 0.3]), paint(0x2a2c2f, 0.8));
  k.face(ring([roof - 0.3, X - 0.12, Z - rake - 0.05, 0.3]).reverse(), redBand); // the red ceiling
  for (const [x, z] of [[-w * 0.2, 0.18 * l], [w * 0.2, -0.18 * l], [-w * 0.2, -0.18 * l], [w * 0.2, 0.18 * l]]) k.bar([x, floor + 0.24, z], [x, roof - 0.3, z], 0.045, 0.045, STEEL.rim);
  // the grey edge round both ends of each side, the posts between the doors' panes, one in the middle of each end
  for (const j of [3, 9]) for (const t of [0, 1]) k.bar(lerp(R[4][j], R[4][(j + 1) % 12], t), lerp(R[2][j], R[2][(j + 1) % 12], t), 0.09, 0.06, STEEL.grate);
  for (const j of [0, 3, 6, 9]) {
    const n = j % 6 ? 4 : 2;
    for (let i = 1; i < n; i++) k.bar(lerp(R[3][j], R[3][(j + 1) % 12], i / n), lerp(R[2][j], R[2][(j + 1) % 12], i / n), 0.07, 0.05, gloss);
    for (const t of [0.3, 0.44, 0.58]) { const a = lerp(R[3][j], R[2][j], t), b = lerp(R[3][(j + 1) % 12], R[2][(j + 1) % 12], t), f = (p) => [p[0] * 0.95, p[1], p[2] * 0.97]; k.bar(f(a), f(b), 0.03, 0.03, STEEL.rim); }
    k.bar(R[2][j], R[2][(j + 1) % 12], 0.05, 0.05, gloss);
    if (!(j % 6)) for (let i = 0; i < 6; i++) { const e = j ? -1 : 1, x = (i - 2.5) * w * 0.14; for (const y of [0.33, 0.4]) k.box(0.36, 0.022, 0.03, x, floor + y, e * (Z + 0.004), STEEL.black); } // (the vents in the ends' red)
  }
  for (const e of [-1, 1]) k.box(0.1, 0.12, l - 0.5, e * (X - 0.02), floor + 0.14, 0, STEEL.galv); // the gutter along the floor
  // The roof's frames, the hatches, the arm's shoe
  for (const e of [-1, 1]) { k.box(w * 0.7, 0.16, 0.16, 0, roof + 0.32, e * l * 0.19, STEEL.black); for (const x of [-w * 0.32, w * 0.32]) k.box(0.16, 0.34, 0.16, x, roof + 0.15, e * l * 0.19, STEEL.black); k.box(0.6, 0.06, 0.45, -e * w * 0.2, roof + 0.05, e * l * 0.3, STEEL.dark); }
  k.box(0.7, 0.24, l * 0.38 + 0.3, 0, roof + 0.26, 0, STEEL.black);
  // The arm: black from the roof up, kinked outwards, its upper part light grey with the platform and its rail
  const kink = -hang * 0.42;
  k.bar([0, roof + 0.2, 0], [off, kink, 0], 0.4, 0.62, STEEL.black); k.bar([off, kink - 0.12, 0], [off, 0.2, 0], 0.42, 0.62, STEEL.black);
  k.box(0.44, -kink * 0.8, 0.66, off, kink * 0.4 + 0.25, 0, STEEL.white); k.bar([off, kink * 0.72, 0], [off * 0.8, kink * 1.12, 0], 0.4, 0.66, STEEL.white);
  for (const z of [-0.16, 0.16]) k.bar([off - 0.34, kink + 0.1, z], [off - 0.34, 0.3, z], 0.03, 0.03, STEEL.black);
  for (let i = 0; i < 7; i++) k.bar([off - 0.34, kink + 0.3 + i * 0.34, -0.16], [off - 0.34, kink + 0.3 + i * 0.34, 0.16], 0.025, 0.025, STEEL.black);
  k.box(0.7, 0.05, 1.4, off - 0.2, -0.95, 0, STEEL.grate); for (const z of [-0.7, 0.7]) k.bar([off - 0.52, -0.95, z], [off - 0.52, 0.05, z], 0.03, 0.03, STEEL.galv); k.bar([off - 0.52, 0.05, -0.7], [off - 0.52, 0.05, 0.7], 0.03, 0.03, STEEL.galv);
  // The carriage: eight pairs of wheels on the two track ropes under a grey hood, the arm's head at its side
  const len = l * 0.55;
  k.box(Math.abs(off) + 0.2, 0.42, 0.8, off / 2, 0.25, 0, STEEL.white);
  k.as(PART.GRIP, () => { // (tilted along the ropes, the arm plumb)
    for (const x of [-0.35, 0.35]) {
      k.box(0.12, 0.24, len, x * 0.6, 0.12, 0, STEEL.dark); k.box(0.34, 0.1, len + 0.3, x, 0.42, 0, STEEL.galv);
      for (let i = 0; i < 8; i++) k.wheel([x, 0.17, ((i + 0.5) / 8 - 0.5) * len], 0.055, 0.17, STEEL.black, { seg: FINE ? 9 : 6, side: STEEL.grate });
    }
    k.box(0.3, 0.3, len * 0.8, 0, -0.18, 0, STEEL.dark);
  });
  for (const q of panes) k.face(q, { ...glass(0x1a2128, 0.6), k: KIND.PANES }, LIT); // (lit from inside at night)
  // The red rising along the sides, the name on all four, the number on the ends
  const on = (j, a, b, y0, y1, low = 4) => { const A = R[low][j], B = R[low][(j + 1) % 12], C = R[2][j], D = R[2][(j + 1) % 12], P = (u, v) => lerp(lerp(A, B, u), lerp(C, D, u), v); return [P(a, y0), P(b, y0), P(b, y1), P(a, y1)]; };
  for (const j of [3, 9]) { k.sign(on(j, 0.01, 0.99, 0.0, 0.42), 'swoosh', clear(gloss), { lift: 0.03 }); k.sign(on(j, 0.04, 0.96, 0.05, 0.66), 'jakobshorn', clear(gloss), { lift: 0.045 }); }
  for (const j of [0, 6]) { k.sign(on(j, 0.03, 0.76, 0.01, 0.22, 3), 'jakobshorn', clear(gloss), { lift: 0.035 }); k.sign(on(j, 0.84, 0.97, 0.02, 0.24, 3), 'count1', clear(gloss), { lift: 0.035, kind: KIND.COUNT }); }
  return k;
}
