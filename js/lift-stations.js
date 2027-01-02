import { KIND, Kit, STEEL, cellRect, paint } from './lift-parts.js';
import { CHAIR_DROP } from './lift-chairs.js';
import { QUALITY } from './quality.js';

// js/lift-stations.js
// The chair lifts' stations after photographs of each: a moulded cover on two columns over the bullwheel and the loop the
// chairs slow down on, the lift's name on its sides, the open mouth with the rope's rollers, a ladder, the notices, the
// attendant's hut, at the valley end the gates with their lights and the timetable. The styles:
//  - 'shell' (Clavadeler Bubble, Jatz Quattro, Usser Isch): white faceted shell, widest low down, a band of dark windows
//    under a flat roof, the back rounded in facets, the underside closed with the slot the hangers run in;
//  - 'sheet' (Parsenn Rapid, Totalp, Meierhofertäli): corrugated metal, straight walls under a steep hipped roof, open
//    below: the bullwheel, the rail and the tyres that drive the chairs show;
//  - 'glass' (Bräma Jet): blue glass bent over white ribs' feet, a flat grey back wall framed in white;
//  - 'yellow' (Carjöl): the yellow cover with its mirrored panes;
//  - 'open' (Schatzalp-Strelaberg, a fixed grip): the red bullwheel in its frame; at the top a red tin hood over it, a log
//    hut on a concrete foot and the boarded landing (photographs of 2012, alpinforum.com).
// Local frame: the origin on the ground under the bullwheel, +z down the line to the next support, x across; the ropes at
// x = ±gauge / 2, `H` over the ground. Each station has a near shape (built when the camera comes within reach,
// js/bergbahnen.js) and a far one, which stands a hand's breadth inside the near one and so needs no hiding.

const FINE = !QUALITY.mobile, STRIPS = QUALITY.mobile ? 4 : 8;
export const STATION_H = CHAIR_DROP + 0.1; // the rope over the ground in a chair lift's station
const white = paint(0xe4e6e6, 0.42, 0.05), pale = paint(0xc3cad1, 0.4, 0.1), windows = paint(0x18243c, 0.12, 0.3, KIND.PANES), slot = paint(0x0d0e10, 0.8, 0);
const sheet = (c) => paint(c, 0.5, 0.35, KIND.SHEET), roofGrey = paint(0xaeb3b7, 0.6, 0.2, KIND.SNOWED);
const HUTS = {
  red: { wall: paint(0x7c1f26, 0.7), door: STEEL.white, roof: paint(0x54595d, 0.7, 0.1, KIND.SNOWED) },
  timber: { wall: paint(0xa8662b, 0.8), door: STEEL.white, roof: paint(0x4a4038, 0.8, 0, KIND.SNOWED) },
  logs: { wall: paint(0x7a4a26, 0.8), door: paint(0x5c3a20, 0.8), roof: paint(0x8a5a40, 0.8, 0, KIND.SNOWED) },
  dark: { wall: paint(0x54402f, 0.85), door: STEEL.white, roof: paint(0x54595d, 0.7, 0.1, KIND.SNOWED) },
  night: { wall: paint(0x202329, 0.6, 0.2), door: STEEL.dark, roof: paint(0x2b2e32, 0.7, 0.1, KIND.SNOWED) },
  yellow: { wall: paint(0x8c2a26, 0.7), door: paint(0xe9a514, 0.5), roof: paint(0xe9a514, 0.5, 0, KIND.SNOWED) }
};
export const STATIONS = {
  clavadeler: { cover: 'shell', name: 'clavadeler', skin: white, hut: 'red', column: paint(0x596b86, 0.5, 0.2) },
  jatz: { cover: 'shell', name: 'jatz', skin: white, hut: 'red', column: paint(0x5a6c88, 0.5, 0.2) },
  usser: { cover: 'shell', name: 'usser', skin: white, hut: 'red', column: paint(0x8d979e, 0.5, 0.3) },
  rapid: { cover: 'sheet', name: 'parsennRapid', skin: sheet(0xaab0b5), top: sheet(0x868d94), hut: 'timber', column: STEEL.concrete, tall: 1 },
  totalp: { cover: 'sheet', name: 'totalp', skin: sheet(0xb6bbbf), top: sheet(0x9fa5aa), hut: 'dark', column: STEEL.concrete, rear: true, crane: paint(0x2b4c9e, 0.5, 0.1) },
  // (painted anthracite in the rebuilding of 2025; the control room at the top a dark box, at the valley end in the hall: js/meierhoftaelli.js)
  meierhof: { cover: 'sheet', name: 'meierhof', skin: sheet(0x3b4047), top: sheet(0x3b4047), roof: paint(0x2b2e32, 0.6, 0.2, KIND.SNOWED), hut: 'night', column: STEEL.concrete, rear: true, rail: false },
  braema: { cover: 'glass', name: 'braema', skin: paint(0x26334f, 0.1, 0.35, KIND.PANES), hut: 'red', column: paint(0xa0a5a8, 0.6, 0.1) },
  carjoel: { cover: 'yellow', name: 'carjoel', skin: paint(0xe8a21a, 0.35, 0.05), hut: 'yellow', column: STEEL.concrete, rear: true },
  schatz: { cover: 'open', hut: 'logs' }
};
const BY_LIFT = [[/Clavadeler/, 'clavadeler'], [/Jatz/, 'jatz'], [/Usser/, 'usser'], [/Rapid/, 'rapid'], [/Totalp/, 'totalp'], [/Meierhof/, 'meierhof'], [/Bräma/, 'braema'], [/Carjöl/, 'carjoel'], [/Schatzalp/, 'schatz']];
export const stationStyle = (r) => (BY_LIFT.find(([re]) => re.test(r.name)) || [0, (r.occupancy || 2) >= 4 ? 'meierhof' : 'schatz'])[1];

// A cover's outlines from the underside up: [y over its lower edge, half width, how far its back reaches behind the wheel
// (of the half width), how much its roof line falls to the front]
function profile(cover, G) {
  const g = G / 2;
  if (cover === 'shell') return [[0, g + 0.7, 1.05, 0], [1.05, g + 1.85, 1.06, 0], [1.7, g + 1.65, 1.06, 0.1], [3.1, g + 0.62, 1.08, 0.5], [3.95, g - 0.05, 1.08, 0.8], [4.25, g - 0.35, 1.08, 1]];
  if (cover === 'sheet') return [[0.25, g + 1.55, 1.0, 0], [0.3, g + 1.75, 1.0, 0], [2.1, g + 1.75, 1.0, 0.45], [4.0, g - 0.75, 0.75, 1]];
  if (cover === 'glass') return [[0, g + 0.9, 0.82, 0], [0.75, g + 1.75, 0.86, 0], [1.0, g + 1.78, 0.86, 0], [2.0, g + 1.55, 0.88, 0.3], [2.9, g + 0.95, 0.92, 0.6], [3.55, g + 0.1, 1.0, 0.85], [3.9, g - 0.8, 1.2, 1]];
  return [[0, g + 0.8, 0.9, 0], [0.8, g + 1.5, 0.92, 0], [1.5, g + 1.5, 0.92, 0.1], [3.2, g + 0.65, 0.95, 0.7], [3.65, g + 0.15, 0.95, 1], [3.85, g - 0.4, 0.95, 1]];
}

/**
 * One end of a chair lift. `style` of STATIONS, `G` the gauge, `L` how far the cover reaches along the line, `H` the rope,
 * `ground(x, z)` the terrain relative to the origin, `valley`, `gates`: with gates and timetable, `hut`: null or the side (±1)
 */
export function chairStation(style, { G, L, H = STATION_H, seats = 4, ground = () => 0, valley = true, gates = valley, hut = 1, near = true }) {
  const s = STATIONS[style], k = new Kit();
  if (s.cover === 'open') return openStation(k, { G, H, ground, valley, gates, hut, near });
  const g = G / 2, base = H - 0.85, P = profile(s.cover, G), shrink = near ? 0 : 0.14;
  const back = s.cover === 'glass' ? 1 : s.cover === 'sheet' ? 3 : near && FINE ? 7 : 5, front = L;
  // An outline's corners from the +x front corner round the back to the -x one
  const outline = ([y, hw, rr, fall], i) => {
    const w = hw - shrink, r = w * rr, zf = front - shrink - (i > 1 ? (s.cover === 'shell' ? (i - 1) * 0.12 : 0) : 0);
    const Y = (z) => base + y - (fall * 1.15 * (z + r)) / (front + r) + (i === 0 ? shrink : i === P.length - 1 ? -shrink : 0);
    const out = [[w, Y(zf), zf], [w, Y(0), s.cover === 'sheet' ? -r * 0.45 : s.cover === 'glass' ? -r : 0]];
    if (s.cover === 'sheet') out.push([w * 0.62, Y(-r), -r], [-w * 0.62, Y(-r), -r]);
    else if (s.cover !== 'glass') for (let j = 1; j < back; j++) { const q = (j / back) * Math.PI; out.push([Math.cos(q) * w, Y(-Math.sin(q) * r), -Math.sin(q) * r]); }
    out.push([-w, Y(0), s.cover === 'sheet' ? -r * 0.45 : s.cover === 'glass' ? -r : 0], [-w, Y(zf), zf]);
    return out;
  };
  const O = P.map(outline), n = O[0].length, last = O.length - 1;
  const skinOf = (i, j) => {
    const side = j === 0 || j === n - 2;
    if (s.cover === 'shell') return i === 0 ? pale : i === 3 ? windows : s.skin;
    if (s.cover === 'sheet') return i === 2 ? s.top : i === 0 ? STEEL.dark : s.skin;
    if (s.cover === 'glass') return !side ? paintOf(i) : i < 1 ? STEEL.galv : i === 1 ? white : i === 5 ? pale : s.skin;
    return i === 2 ? mirror : s.skin;
  };
  for (let i = 0; i < last; i++) for (let j = 0; j < n - 1; j++) {
    const a = O[i][j], b = O[i][j + 1], c = O[i + 1][j + 1], d = O[i + 1][j], m = skinOf(i, j), l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const u = m.k === KIND.PANES ? Math.max(1, Math.round(l / (s.cover === 'glass' ? 1.1 : 1.25))) : l;
    // (the sides are twisted, the roof line falling to the front: in strips, so that the lettering lies on them)
    const N = near && (j === 0 || j === n - 2) && i ? STRIPS : 1, on = (t, v) => a.map((A, q) => (A + (b[q] - A) * t) * (1 - v) + (d[q] + (c[q] - d[q]) * t) * v);
    for (let q = 0; q < N; q++) k.face([on(q / N, 0), on((q + 1) / N, 0), on((q + 1) / N, 1), on(q / N, 1)], near ? m : { ...m, k: 0 }, [[(u * q) / N, 0], [(u * (q + 1)) / N, 0], [(u * (q + 1)) / N, 1], [(u * q) / N, 1]]);
  }
  const lid = s.roof || roofGrey;
  k.face(O[last], near ? lid : { ...lid, k: 0 }); // the roof
  // The mouth: a dark wall with panes, its frame
  const mouth = [...Array(last + 1).keys()].map((i) => O[i][n - 1]).concat([...Array(last + 1).keys()].reverse().map((i) => O[i][0]));
  for (let i = 0; i < last; i++) k.face([O[i][n - 1], O[i][0], O[i + 1][0], O[i + 1][n - 1]].map(([x, y, z]) => [x, y, z - 0.5]), near ? STEEL.dark : STEEL.black);
  if (!near) {
    k.face([...O[0]].reverse(), { ...pale, rgb: pale.rgb.map((c) => c * 0.4) });
    k.box(0.9, base + 1.5, 1.1, 0, base / 2 - 0.65, -0.2, s.column, { skip: 'tb' });
    k.box(0.5, base + 1.5, 0.5, 0, base / 2 - 0.65, front - 3, STEEL.mast, { skip: 'tb' });
    if (hut) hutKit(k, s, hut, G, ground, false);
    return k;
  }
  const closed = s.cover !== 'sheet', lower = O[0];
  if (closed) {
    k.face([...lower].reverse(), s.cover === 'yellow' ? s.skin : belly);
    // the slot the hangers run in: straight, round the wheel and back
    loop(k, g, front - 0.6, base - 0.025, 0.34, slot);
    loop(k, g, front - 0.6, base - 0.03, 0.07, STEEL.galv);
  } else {
    // open below: the ceiling's frame, the wheel, the rail and the tyres
    k.face(lower.map(([x, y, z]) => [x * 0.985, y + 1.75, z * 0.985]).reverse(), STEEL.dark);
    bullwheel(k, g, H + 0.02, STEEL.galv);
    loop(k, g + 0.16, front - 0.4, H - 0.12, 0.12, STEEL.galv);
    for (const e of [-1, 1]) {
      const N = Math.floor((front - 1) / (FINE ? 0.62 : 1.24));
      for (let i = 0; i < N; i++) k.wheel([e * (g + 0.02), H + 0.42, 0.8 + (i * (front - 1.6)) / (N - 1)], 0.09, 0.27, STEEL.rubber, { seg: FINE ? 10 : 6, side: STEEL.rim });
      k.box(0.3, 0.3, front, e * (g - 0.35), H + 0.45, front / 2, STEEL.grate);
    }
    for (const z of [0.2, front * 0.45, front - 0.8]) k.box(G + 3, 0.28, 0.24, 0, H + 0.95, z, STEEL.galv);
  }
  // The frame round the mouth, its bars, the rollers and the ropes' funnels at both sides
  const F = mouth.map(([x, y, z]) => [x, y, z - 0.02]);
  for (let i = 0; i < F.length; i++) k.bar(F[i], F[(i + 1) % F.length], 0.12, 0.12, s.cover === 'shell' || s.cover === 'glass' ? white : s.skin.k ? STEEL.galv : s.skin);
  const mid = base + 1.9;
  for (const x of [-g * 0.45, 0, g * 0.45]) k.bar([x, base + 0.3, front - 0.42], [x, base + 2.9, front - 0.42], 0.09, 0.05, STEEL.galv);
  for (const y of [mid - 0.9, mid, mid + 0.7]) k.bar([-g * 0.8, y, front - 0.42], [g * 0.8, y, front - 0.42], 0.09, 0.05, STEEL.galv);
  k.box(g * 0.8, 0.8, 0.04, -g * 0.23, mid - 0.45, front - 0.45, windows);
  for (const e of [-1, 1]) {
    k.box(0.5, 0.35, 1.7, e * (g - 0.42), H - 0.2, front + 0.2, STEEL.grate);
    for (let i = 0; i < 4; i++) k.wheel([e * g, H - 0.23, front - 0.5 + i * 0.46], 0.05, 0.2, STEEL.rubber, { seg: FINE ? 12 : 7, side: STEEL.rim });
    k.bar([e * (g + 0.12), H - 0.3, front - 0.4], [e * (g + 0.55), H - 0.75, front + 1.0], 0.06, 0.3, STEEL.dark); // the hangers' guide
  }
  // The columns, the front one with its ladder
  const foot = (z) => Math.min(ground(0, z), 0) - 1.6;
  const column = s.column;
  k.face([[0.75, foot(0), 1.0], [0.75, foot(0), -1.2], [0.5, base + 0.1, -0.85], [0.5, base + 0.1, 0.7]], column).face([[-0.75, foot(0), -1.2], [-0.75, foot(0), 1.0], [-0.5, base + 0.1, 0.7], [-0.5, base + 0.1, -0.85]], column)
    .face([[-0.75, foot(0), 1.0], [0.75, foot(0), 1.0], [0.5, base + 0.1, 0.7], [-0.5, base + 0.1, 0.7]], column).face([[0.75, foot(0), -1.2], [-0.75, foot(0), -1.2], [-0.5, base + 0.1, -0.85], [0.5, base + 0.1, -0.85]], column);
  k.sign([[0.28, 1.0, -1.13], [-0.28, 1.0, -1.13], [-0.28, 1.85, -1.05], [0.28, 1.85, -1.05]], 'notice', column, { lift: 0.03 });
  k.sign([[0.62, 1.0, -0.4], [0.62, 1.0, -0.95], [0.57, 1.8, -0.95], [0.57, 1.8, -0.4]].reverse().map((p) => [p[0] + 0.04, p[1], p[2]]).reverse(), 'rules', column, { lift: 0.05 });
  const zc = front - 3, fz = foot(zc);
  k.tube([[0, fz, zc], [0, base + 0.1, zc]], [0.42, 0.36], STEEL.mast, { sides: FINE ? 12 : 8 });
  k.box(1.5, 1.2, 1.5, 0, Math.min(ground(0, zc), 0.1) - 0.5, zc, STEEL.concrete, { skip: 'b' });
  const lx = 0.62, l0 = Math.min(ground(0, zc - 1.2), 0) - 0.2;
  for (const x of [lx, lx + 0.42]) k.bar([x, l0, zc - 1.0], [x, base + 0.1, zc - 0.35], 0.05, 0.05, STEEL.galv);
  for (let i = 1; i < (FINE ? 11 : 7); i++) { const t = i / (FINE ? 11 : 7), y = l0 + (base + 0.1 - l0) * t, z = zc - 1.0 + 0.65 * t; k.bar([lx, y, z], [lx + 0.42, y, z], 0.03, 0.03, STEEL.galv); }
  // The name on both sides (or on the back), the chimney pipe
  const on = (i, j, u, v) => { const a = O[i][j], b = O[i][j + 1], c = O[i + 1][j + 1], d = O[i + 1][j]; return a.map((A, t) => (A + (b[t] - A) * u) * (1 - v) + (d[t] + (c[t] - d[t]) * u) * v); };
  // (`cell` on the face [i, j] from u0 to u1 as one reads it, v0 to v1 up)
  const letter = (cell, i, j, u0, u1, v0, v1, m, lift = 0.03) => {
    const [U0, V0, U1, V1] = cellRect(cell), N = STRIPS;
    for (let q = 0; q < N; q++) {
      const f = q / N, e = (q + 1) / N, P = [on(i, j, u0 + (u1 - u0) * f, v0), on(i, j, u0 + (u1 - u0) * e, v0), on(i, j, u0 + (u1 - u0) * e, v1), on(i, j, u0 + (u1 - u0) * f, v1)];
      const x = P[1].map((v, t) => v - P[0][t]), y = P[3].map((v, t) => v - P[0][t]), N3 = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...N3) || 1;
      k.face(P.map((p) => p.map((v, t) => v + (N3[t] / l) * lift)), { ...m, k: KIND.SIGN }, [[U0 + (U1 - U0) * f, V0], [U0 + (U1 - U0) * e, V0], [U0 + (U1 - U0) * e, V1], [U0 + (U1 - U0) * f, V1]]);
    }
  };
  for (const j of [0, n - 2]) {
    const at = (a, b) => (j ? [1 - b, 1 - a] : [a, b]); // (measured from the mouth on both sides)
    if (s.cover === 'shell') letter(s.name, 2, j, ...at(0.1, 0.72), 0.08, 0.88, s.skin);
    else if (s.cover === 'glass') letter(s.name, 3, j, ...at(0.2, 0.75), 0.08, 0.95, { ...s.skin, k: 0 }, 0.06);
    else if (s.cover === 'yellow') letter(s.name, 1, j, ...at(0.12, 0.92), 0.1, 0.9, s.skin);
    else {
      if (!s.rear) letter(s.name, 1, j, ...at(0.12, 0.5), 0.2, 0.86, STEEL.galv, 0.08);
      const [a, b] = at(0.1, 0.46), q = [on(2, j, a, 0.16), on(2, j, b, 0.16), on(2, j, b, 0.6), on(2, j, a, 0.6)];
      k.face(q.map(([x, y, z]) => [x * 1.015, y + 0.07, z]), windows, [[0, 0], [5, 0], [5, 1], [0, 1]]);
    }
  }
  if (s.rear && s.cover === 'sheet') letter(s.name, 1, 2, 0.15, 0.85, 0.12, 0.62, s.name === 'totalp' ? { ...s.skin, k: 0 } : STEEL.galv, 0.08);
  if (s.cover === 'glass') {
    // the back wall: grey panels in a white frame, two windows, the louvres
    const w = O.map((o) => o[1]), v = O.map((o) => o[2]), ring = w.concat([...v].reverse());
    for (let i = 0; i < ring.length; i++) k.bar(ring[i], ring[(i + 1) % ring.length], 0.22, 0.3, white);
    for (const e of [-1, 1]) { k.box(1.0, 0.65, 0.06, e * g * 0.75, base + 2.1, w[2][2] - 0.02, windows); for (let i = 0; i < 6; i++) k.box(0.9, 0.05, 0.08, e * 0.62, base + 1.7 + i * 0.15, w[2][2] - 0.03, STEEL.dark, { rz: -e * 0.12 }); }
  }
  k.tube([[g * 0.5, base + 3.4, -0.6], [g * 0.5, base + 4.9, -0.6]], 0.11, STEEL.galv, { sides: 7, caps: true });
  // Lamps under the cover
  for (const [x, z] of [[-g - 0.2, 1.2], [g + 0.2, 1.2], [0, -g - 0.4], [0, front * 0.6]]) k.box(0.9, 0.06, 0.18, x, base - (closed ? 0.06 : -0.3), z, paint(0xfff0d2, 0.4, 0, KIND.NIGHT));
  apron(k, G, front, ground);
  if (hut) hutKit(k, s, hut, G, ground, true);
  // The rail to the garage for the chairs: a beam from the cover over the hut to a post
  if (hut && s.rail !== false && s.cover !== 'yellow' && s.cover !== 'glass') {
    const m = s.crane || STEEL.dark, x0 = hut * (g + 1.4), x1 = hut * (g + 8.2), z = -g * 0.62, y = base + 0.55, gy = Math.min(ground(x1, z), 0.5) - 0.6;
    k.box(Math.abs(x1 - x0), 0.34, 0.2, (x0 + x1) / 2, y, z, m); k.box(0.24, y - gy, 0.24, x1 - hut * 0.2, (y + gy) / 2, z, m);
    k.bar([x1 - hut * 1.4, y, z], [x1 - hut * 0.2, y - 1.2, z], 0.14, 0.14, m);
  }
  if (gates) entry(k, { G, seats, ground, side: hut || 1 }); else if (!valley) exits(k, G, ground);
  return k;
}
const belly = paint(0x7484a0, 0.35, 0.15);
const mirror = paint(0x8fa3b8, 0.1, 0.45);
const wall = paint(0x687077, 0.55, 0.15);
const paintOf = (i) => (i === 0 ? pale : wall);

// A flat ribbon along the chairs' loop, seen from below
function loop(k, g, front, y, w, m) {
  const seg = FINE ? 14 : 8, pts = [[-g, front, 1, 0], [-g, 0, 1, 0]];
  for (let i = 1; i < seg; i++) { const q = (i / seg) * Math.PI; pts.push([-Math.cos(q) * g, -Math.sin(q) * g, Math.cos(q), Math.sin(q)]); }
  pts.push([g, 0, -1, 0], [g, front, -1, 0]);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x, z, nx, nz] = pts[i], [X, Z, Nx, Nz] = pts[i + 1], h = w / 2;
    k.face([[x - nx * h, y, z - nz * h], [x + nx * h, y, z + nz * h], [X + Nx * h, y, Z + Nz * h], [X - Nx * h, y, Z - Nz * h]], m);
  }
}
/** A bullwheel lying level: rim, spokes, hub */
export function bullwheel(k, r, y, m = STEEL.galv, z = 0) {
  const seg = FINE ? 28 : 16;
  k.drum([0, y, z], [[-0.13, r - 0.16], [-0.13, r], [0.13, r], [0.13, r - 0.16], [-0.13, r - 0.16]], m, { axis: 'y', seg });
  k.drum([0, y, z], [[-0.25, 0.01], [-0.25, 0.34], [0.25, 0.34], [0.25, 0.01]], STEEL.dark, { axis: 'y', seg: 10 });
  for (let i = 0; i < 8; i++) { const q = (i / 8) * Math.PI * 2; k.bar([Math.sin(q) * 0.3, y, z + Math.cos(q) * 0.3], [Math.sin(q) * (r - 0.1), y, z + Math.cos(q) * (r - 0.1)], 0.12, 0.16, m); }
}
// The trodden place under the chairs, evening the slope out: gravel in summer, snow in winter
function apron(k, G, front, ground) {
  const x = G / 2 + 2.3, z0 = -G / 2 - 3.2, z1 = Math.min(front, G / 2 + 2.5), y = 0.05, mid = (z0 + z1) / 2, n = FINE ? 20 : 12, top = [], out = [];
  for (let i = 0; i < n; i++) {
    // a rounded rectangle, its flank running out at 1 : 2.6 until it meets the slope
    const q = (i / n) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), a = Math.sign(c) * Math.abs(c) ** 0.5 * x, b = Math.sign(s) * Math.abs(s) ** 0.5 * (z1 - z0) / 2 + mid, l = Math.hypot(a, b - mid);
    let d = 0.6; while (d < 8 && y - d / 2.6 > ground(a + (a / l) * d, b + ((b - mid) / l) * d) - 0.12) d += 0.4;
    top.push([a, y, b]); out.push([a + (a / l) * d, y - d / 2.6 - 0.1, b + ((b - mid) / l) * d]);
  }
  k.face([...top].reverse(), STEEL.ground);
  // (one smooth skin over the edge: a trodden heap, no slab)
  const base = k.count;
  top.forEach((p, i) => { const o = out[i], h = Math.hypot(o[0] - p[0], o[2] - p[2]), nx = (o[0] - p[0]) / h, nz = (o[2] - p[2]) / h; k.vertex(...p, 0, 1, 0, STEEL.ground); k.vertex(...o, nx * 0.36, 0.93, nz * 0.36, STEEL.ground); });
  for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; k.index.push(a, b, b + 1, a, b + 1, a + 1); }
}
/** The attendant's hut alone (the T-bars'): `look` of HUTS */
export const stationHut = (k, look, side, G, ground, near) => hutKit(k, { hut: look }, side, G, ground, near);
function hutKit(k, s, side, G, ground, near) {
  const h = HUTS[s.hut], W = 3.4, D = 2.5, x = side * (G / 2 + 5.0), z = -G / 2 - 0.6, q = [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]].map(([a, b]) => ground(x + a, z + b)), top = Math.max(0, Math.min(1.2, Math.max(...q))) + 0.12, low = Math.min(0, ...q) - 0.5, c = near ? 0 : 0.1;
  if (!near) { k.box(W - c, 2.4 + top - low, D - c, x, (2.4 + top + low) / 2, z, h.wall, { skip: 'b' }); k.box(W + 0.5, 0.14, D + 0.5, x, top + 2.5, z, { ...h.roof, k: 0 }, { skip: 'b' }); return; }
  k.box(W + 0.9, top - low, D + 0.7, x, (top + low) / 2, z, STEEL.concrete, { skip: 'b' });
  k.box(W, 0.95, D, x, top + 0.47, z, h.wall); k.box(W, 0.35, D, x, top + 2.23, z, h.wall);
  k.box(W - 0.06, 1.15, D - 0.06, x, top + 1.5, z, paint(0x1a242c, 0.1, 0.2, KIND.PANES));
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.16, 1.2, 0.16, x + a * (W / 2 - 0.08), top + 1.5, z + b * (D / 2 - 0.08), h.wall);
  const f = -side; // (the door towards the chairs, the window beside it)
  k.box(0.08, 2.05, 0.85, x + f * (W / 2 + 0.02), top + 1.04, z + D * 0.2, h.door); k.box(0.1, 0.9, 0.6, x + f * (W / 2 + 0.03), top + 1.45, z + D * 0.2, paint(0x1a242c, 0.1, 0.2));
  k.box(W + 0.7, 0.16, D + 0.7, x, top + 2.48, z, h.roof);
  k.box(0.5, 0.12, 0.9, x + f * (W / 2 + 0.35), top - 0.06, z + D * 0.2, STEEL.grate);
  k.box(0.5, 0.16, 0.2, x + f * (W / 2 + 0.2), top + 2.3, z - D * 0.3, paint(0xfff0d2, 0.4, 0, KIND.NIGHT));
}
// The valley end's gates: a lane a seat between posts with their flaps, a red and a green light over each, the mat to the
// boarding line; the timetable on its posts; striped poles. Where the slope falls away behind the station the gates stand on
// it, each post down to its own ground, and the mat climbs from them in strips (it hung in the air at the Clavadeler Bubble
// and over the Schatzalp)
function entry(k, { G, seats, ground, side }) {
  const z = -G / 2 - 6.2, n = Math.min(seats, 6), w = 0.62, x0 = -side * (G / 2 - 0.2), on = (x, a) => Math.max(-2.5, Math.min(0.6, ground(x, a)));
  const top = (x) => Math.max(on(x, z - 0.37), on(x, z + 0.37)); // (the row steps down across the slope)
  for (let i = 0; i <= n; i++) {
    const x = x0 + (i - n / 2) * w, y = top(x), foot = Math.min(on(x, z - 0.37), on(x, z + 0.37)) - 0.05;
    k.box(0.13, y + 1.02 - foot, 0.75, x, (y + 1.02 + foot) / 2, z, STEEL.galv); k.box(0.16, 0.1, 0.8, x, y + 1.06, z, STEEL.dark);
    if (i < n) { k.box(w - 0.18, 0.05, 0.04, x + w / 2, (y + top(x + w)) / 2 + 0.82, z + 0.25, STEEL.red); k.box(0.08, 0.05, 0.06, x, y + 1.14, z + 0.2, paint(0x2fd15a, 0.4, 0, KIND.LAMP)); k.box(0.08, 0.05, 0.06, x, y + 1.14, z + 0.3, paint(0xe0261c, 0.4, 0, KIND.LAMP)); }
  }
  for (const e of [-1, 1]) {
    const x = x0 + e * (n / 2 * w + 0.1), y = top(x), g = on(x, z + 3.4), h = Math.max(y, g);
    for (const d of [0.4, 0.85]) k.tube([[x, y + d, z], [x, h + d, z + 3.4]], 0.03, STEEL.galv, { sides: 5 });
    k.bar([x, g - 0.3, z + 3.4], [x, h + 0.85, z + 3.4], 0.06, 0.06, STEEL.galv);
  }
  const mat = Array.from({ length: 6 }, (_, i) => { const a = z + 0.8 + (i * 4.6) / 5, h = [-1, 0, 1].map((e) => on(x0 + (e * n * w) / 2, a)); return { a, l: Math.max(h[0], (h[0] + h[1]) / 2) + 0.07, r: Math.max(h[2], (h[1] + h[2]) / 2) + 0.07 }; });
  const x1 = x0 - (n * w) / 2, x2 = x0 + (n * w) / 2;
  for (let i = 1; i < mat.length; i++) {
    const p = mat[i - 1], q = mat[i];
    k.face([[x1, p.l, p.a], [x1, q.l, q.a], [x2, q.r, q.a], [x2, p.r, p.a]], STEEL.rubber);
    k.face([[x1, p.l - 0.25, p.a], [x1, q.l - 0.25, q.a], [x1, q.l, q.a], [x1, p.l, p.a]], STEEL.rubber);
    k.face([[x2, q.r - 0.25, q.a], [x2, p.r - 0.25, p.a], [x2, p.r, p.a], [x2, q.r, q.a]], STEEL.rubber);
  }
  k.face([[x1, mat[0].l - 0.25, mat[0].a], [x1, mat[0].l, mat[0].a], [x2, mat[0].r, mat[0].a], [x2, mat[0].r - 0.25, mat[0].a]], STEEL.rubber);
  const bx = x0 + side * (n / 2 * w + 1.9), by = Math.min(ground(bx, z), 0.3) - 0.5;
  for (const e of [-1, 1]) k.tube([[bx + e * 1.47, by, z], [bx + e * 1.47, 3.6, z]], 0.06, STEEL.mast, { sides: 7 });
  k.box(2.8, 1.4, 0.08, bx, 2.85, z, paint(0x26365c, 0.5));
  for (const e of [-1, 1]) k.sign([[bx + e * -1.35, 2.18, z + e * 0.04], [bx + e * 1.35, 2.18, z + e * 0.04], [bx + e * 1.35, 3.52, z + e * 0.04], [bx + e * -1.35, 3.52, z + e * 0.04]], 'timetable', paint(0x26365c, 0.5), { lift: 0.01 });
  for (const [a, b] of [[-G / 2 - 2.6, 2.5], [G / 2 + 2.6, 2.5], [-side * (G / 2 + 2.4), -G / 2 - 3]]) striped(k, a, ground(a, b), b);
}
function exits(k, G, ground) {
  for (const [a, b] of [[-G / 2 - 2.6, 1.5], [G / 2 + 2.6, 1.5], [-G / 2 - 1.8, -G / 2 - 3.4], [G / 2 + 1.8, -G / 2 - 3.4]]) striped(k, a, ground(a, b), b);
  const x = G / 2 + 2.6, z = 3.4, y = ground(x, z);
  k.bar([x, y - 0.5, z], [x, y + 1.9, z], 0.06, 0.06, STEEL.galv);
  k.sign([[x + 0.55, y + 1.2, z], [x - 0.55, y + 1.2, z], [x - 0.55, y + 1.9, z], [x + 0.55, y + 1.9, z]], 'slow', STEEL.yellow, { lift: 0.04 });
}
function striped(k, x, y, z) { for (let i = 0; i < 6; i++) k.tube([[x, y - 0.3 + i * 0.36, z], [x, y + 0.06 + i * 0.36, z]], 0.035, i % 2 ? STEEL.black : STEEL.yellow, { sides: 5 }); }

// The red tin hood over the top station's wheel: upright sides, its roof falling to the front and to both sides
function hood(k, g, H, c) {
  const x = g + 0.45 - c, a = -g - 1.1 + c, b = g + 0.5 - c, y = H + 0.42, m = c ? paint(0xa3202a, 0.5, 0.2) : sheet(0xa3202a), P = [[-x, a], [x, a], [x, b], [-x, b]], h = [0.6, 0.6, 0.25, 0.25], T = [[-x + 0.9, a + 0.5, 1.1 - c], [x - 0.9, a + 0.5, 1.1 - c], [x - 0.9, b - 1.2, 0.75 - c], [-x + 0.9, b - 1.2, 0.75 - c]];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, p = P[i], q = P[j], l = Math.hypot(q[0] - p[0], q[1] - p[1]), uv = [[l, 0], [0, 0], [0, 1], [l, 1]];
    k.face([[q[0], y, q[1]], [p[0], y, p[1]], [p[0], y + h[i], p[1]], [q[0], y + h[j], q[1]]], m, uv);
    k.face([[q[0], y + h[j], q[1]], [p[0], y + h[i], p[1]], [T[i][0], y + T[i][2], T[i][1]], [T[j][0], y + T[j][2], T[j][1]]], m, uv);
  }
  k.face([...T].reverse().map(([X, z, t]) => [X, y + t, z]), { ...m, k: KIND.SNOWED });
  k.face(P.map(([X, z]) => [X, y, z]), paint(0x5a1218, 0.8));
}
// A fixed grip's end: the bullwheel under a beam between two columns, the counterweight or the drive on it, the hut
function openStation(k, { G, H, ground, valley, gates, hut, near }) {
  const g = G / 2, z = -g - 0.9, f = Math.min(ground(0, z), 0) - 1.4, m = STEEL.galv;
  if (!near) {
    k.box(0.4, H + 0.5 - f, 0.4, 0, (H + 1.3 + f) / 2, z, m, { skip: 'b' }); k.box(0.4, 0.4, g + 2.4, 0, H + 0.95, z / 2 + 0.3, m);
    k.drum([0, H, 0], [[-0.1, g - 0.1], [0.1, g - 0.1]], m, { axis: 'y', seg: 12 });
    if (!valley) hood(k, g, H, 0.08);
    if (hut) hutKit(k, STATIONS.schatz, hut, G, ground, false);
    return k;
  }
  k.box(1.8, 1.4, 1.8, 0, f + 1.0, z, STEEL.concrete);
  for (const e of [-1, 1]) { k.bar([e * 0.75, f + 1, z], [e * 0.28, H + 1.0, z], 0.2, 0.24, m); k.bar([e * 0.28, H + 1.0, z], [e * 0.28, H + 1.0, 2.2], 0.18, 0.3, m, { caps: true }); }
  for (const y of [1.4, 2.6]) k.bar([-0.7 + y * 0.09, y, z], [0.7 - y * 0.09, y, z], 0.1, 0.12, m);
  bullwheel(k, g, H, STEEL.red);
  if (!valley) hood(k, g, H, 0);
  k.drum([0, H + 0.5, 0], [[-0.5, 0.12], [0.5, 0.12]], STEEL.dark, { axis: 'y', seg: 8 });
  if (valley) { k.box(1.1, 0.7, 1.5, 0, H + 1.5, -0.3, paint(0x3f6a55, 0.5, 0.2)); k.box(0.6, 0.5, 0.9, 0, H + 1.4, -1.6, STEEL.dark); }
  else { k.box(1.3, 1.1, 0.8, 0, H - 1.6, z - 1.2, STEEL.concrete); for (const e of [-0.4, 0.4]) k.bar([e, H + 0.9, z - 1.2], [e, H - 1.1, z - 1.2], 0.05, 0.05, STEEL.dark); k.box(1.0, 0.18, 1.5, 0, H + 0.95, z - 0.6, m); }
  for (const e of [-1, 1]) for (let i = 0; i < 3; i++) k.wheel([e * g, H - 0.2, 1.0 + i * 0.45], 0.05, 0.17, STEEL.rubber, { seg: FINE ? 10 : 6, side: STEEL.rim });
  k.box(G + 0.4, 0.2, 0.24, 0, H + 0.85, 1.5, m);
  for (const e of [-1, 1]) k.bar([e * (g - 0.15), H + 0.85, 1.5], [e * (g - 0.15), H - 0.2, 1.5], 0.09, 0.09, m);
  apron(k, G, 6, ground);
  if (hut) hutKit(k, STATIONS.schatz, hut, G, ground, true);
  if (gates) entry(k, { G, seats: 2, ground, side: hut || 1 }); else if (!valley) exits(k, G, ground);
  return k;
}

/** What stands in the way at a chair lift's end: [x, z, half width, half depth, height] in the station's frame */
export function stationBoxes(style, { G, L, hut }) {
  const open = STATIONS[style].cover === 'open', out = open ? [[0, -G / 2 - 0.9, 0.8, 0.5, 4]] : [[0, -0.1, 0.7, 1.0, 3.2], [0, L - 3, 0.4, 0.4, 3.2]];
  if (hut) out.push([hut * (G / 2 + 5), -G / 2 - 0.6, 1.72, 1.27, 2.7]);
  return out;
}
