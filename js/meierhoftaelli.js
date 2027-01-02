import { KIND, Kit, STEEL, paint } from './lift-parts.js';
import { QUALITY } from './quality.js';

// js/meierhoftaelli.js
// The hall for the chairs beside the Meierhoftälli's valley station, built with the lift's renewal from July to November 2025:
// its outline from the official survey, the look after the operator's and the engineers' pictures of it (autumn and winter
// 2025): a long flat-roofed hall of anthracite trapezoidal sheet on a concrete plinth, light posts between the sheets, its
// uphill end concrete up to the roof, level with the station's cover; before it, under the cover, the control room.
// Its frame: the origin on the ground at the hall's south-west corner, +x along the front to the east, +z out of the front
// towards the chairs, y up.

const FINE = !QUALITY.mobile;
const A = [-348.2, -4083.5], U = [0.9797, 0.2003]; // the front's west end, the way along it
const ROOF = 6.75; // m over the ground at the station (the cover's top in the pictures)
const world = ([x, z]) => [A[0] + U[0] * x - U[1] * z, A[1] + U[1] * x + U[0] * z];
const W = 32.75, D = -10.75, D2 = -11.85; // the front's length, the depth, deeper from STEP on
const STEP = 17.8, CUT = 30.2; // (the north-east corner cut off)
const PLAN = [[0, 0], [W, 0], [W, -9.35], [CUT, D2], [STEP, D2], [STEP, D], [0, D]];
const ROOM = { x0: 20.4, x1: 28.2, z: 2.3 }; // the control room

export const MEIERHOF = {
  lift: 'w30718127', osm: 'w327001748',
  origin: { x: A[0], y: 673.4, z: A[1], yaw: -Math.atan2(U[1], U[0]) },
  ring: [[0, 0], [ROOM.x0, 0], [ROOM.x0, ROOM.z], [ROOM.x1, ROOM.z], [ROOM.x1, 0], ...PLAN.slice(1)].map(world)
};

const sheet = paint(0x3b4047, 0.5, 0.35, KIND.SHEET), trim = paint(0x1b1d20, 0.5, 0.3), lid = paint(0x2b2e32, 0.65, 0.2, KIND.SNOWED), post = paint(0xa9aca9, 0.7, 0.1), concrete = paint(0xb0aca3, 0.95, 0), panes = paint(0x18222b, 0.12, 0.25, KIND.PANES), lamp = paint(0xfff0d2, 0.4, 0, KIND.NIGHT);
const plain = (m) => ({ ...m, k: KIND.PLAIN });

export function chairHall(near = true) {
  const k = new Kit(), c = near ? 0 : 0.12, foot = -1.6, plinth = 1.15, top = ROOF - c, END = 5.2;
  const cx = W / 2, cz = D / 2, P = PLAN.map(([x, z]) => [x + Math.sign(cx - x) * c, z + Math.sign(cz - z) * c]);
  const wall = (a, b, y0, y1, m) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); k.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], near ? m : plain(m), [[0, 0], [l, 0], [l, 1], [0, 1]]); };
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    if (i === P.length - 1) { wall(a, b, foot, top, concrete); continue; } // (the uphill end)
    if (i === 0) { const m = [END, a[1]]; wall(a, m, foot, top, concrete); wall(m, b, foot, plinth, concrete); wall(m, b, plinth, top, sheet); continue; }
    wall(a, b, foot, plinth, concrete); wall(a, b, plinth, top, sheet);
  }
  // The roof, a hand's breadth over the walls all round, its dark edge
  const o = 0.22 - c, R = PLAN.map(([x, z]) => [x + Math.sign(x - cx) * o, z + Math.sign(z - cz) * o]);
  k.face(R.map(([x, z]) => [x, top + 0.26, z]), near ? lid : plain(lid));
  for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length]; k.face([[a[0], top - 0.06, a[1]], [b[0], top - 0.06, b[1]], [b[0], top + 0.26, b[1]], [a[0], top + 0.26, a[1]]], trim); }
  // The control room under the station's cover: concrete, a band of windows towards the chairs
  const { x0, x1, z } = ROOM, h = 2.75;
  k.box(x1 - x0 - c, h - foot, z, (x0 + x1) / 2, (h + foot) / 2, z / 2 - c, concrete, { skip: 'bk' });
  if (!near) return k;
  // The light posts between the sheets, along the front and the back
  for (let x = END + 3.6; x < W - 1; x += 3.6) k.box(0.34, top - plinth, 0.12, x, (top + plinth) / 2, 0.03, post, { skip: 'tbk' });
  for (let x = 3.6; x < STEP - 1; x += 3.6) k.box(0.34, top - plinth, 0.12, x, (top + plinth) / 2, D - 0.03, post, { skip: 'tbf' });
  // The joints of the concrete's shuttering
  if (FINE) for (const y of [2.3, 4.9]) { k.box(END, 0.03, 0.02, END / 2, y, 0.005, trim, { skip: 'tbk' }); k.box(0.02, 0.03, -D, -0.005, y, D / 2, trim, { skip: 'tbr' }); }
  // The gate the chairs run in by, at the front's east end beside the station, the door, the lamps
  k.box(3.6, 4.1, 0.1, W - 2.3, 2.05 + 0.15, 0.02, paint(0x3a3f45, 0.55, 0.3, KIND.SHEET), { skip: 'bk' });
  k.box(3.9, 0.2, 0.18, W - 2.3, 4.35, 0.05, trim, { skip: 'k' });
  k.box(x1 - x0 - 0.9, 1.0, 0.06, (x0 + x1) / 2, 1.75, z + 0.01, panes, { skip: 'k' });
  k.box(0.06, 2.05, 0.95, x0 - 0.02, 1.05, z * 0.5, STEEL.dark, { skip: 'r' });
  for (const x of [8, 16, W - 2.3]) k.box(0.5, 0.14, 0.18, x, 4.75, 0.1, lamp);
  return k;
}
