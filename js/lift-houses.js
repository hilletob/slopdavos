import { DAVOS_DATA } from './davos-geodata.js';
import { inFlatRing } from './ring.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { KIND, Kit, STEEL, paint } from './lift-parts.js';
import { bullwheel } from './lift-stations.js';
import { jakobshornValley, jschalpTop, jschalpValley } from './jakobshornbahn.js';
import { STRELABERG } from './lift-sites.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { addStorey } from './terrain.js';
import { QUALITY } from './quality.js';

// js/lift-houses.js
// The gondola's and tramways' station buildings after photographs, in place of their swissBUILDINGS3D volumes (which the
// tiles drew as blocks of flats): the Rinerhornbahn's valley station (a broad timber house over a concrete foot, its orange
// name and the mountain's line on the gable, green machinery in the mouth) and top station on Jatzmeder (the low timber
// restaurant with the gondolas' shed), the Pischabahn's raked concrete hall by the Flüela road and its brown one at the
// top (with the Bergrestaurant Pischa and its terrace), the Parsennhüttenbahn's valley hall behind the Parsennhütte and its top on the Weissfluhjoch, the Schiferbahn's
// middle station Obersäss, brown logs on concrete, the Gipfelbahn's on the Weissfluhgipfel; and the drive hall of the
// T-bar to the Strelapass below the Strelaberg with its ticket house.
// Each on its mapped footprint, in the terminal's frame (js/lift-terminals.js): the origin on the ground under the rope's
// end, z along the rope outwards, x across; `H` the rope.

const FINE = !QUALITY.mobile;
const boards = (c) => paint(c, 0.85, 0, KIND.SHEET), panes = paint(0x1a242c, 0.12, 0.25, KIND.PANES), lamp = paint(0xfff0d2, 0.4, 0, KIND.NIGHT);
const black = paint(0x0b0c0e, 0.9, 0), snowed = (c) => paint(c, 0.75, 0.1, KIND.SNOWED);
const concrete = paint(0xa5a29a, 0.95, 0), redBrown = boards(0x7c4628), larch = boards(0x9a5a2c), umber = boards(0x5a3626), timber = paint(0x5b3520, 0.85);

const SITES = {
  'Jakobshornbahn Sektion 1|valley': { osm: 'w97447428', build: jakobshornValley, own: true },
  'Jakobshornbahn Sektion 1|top': { build: jschalpTop }, // (what stands in Jschalp's halls: the halls are js/jschalp.js')
  'Jakobshornbahn Sektion 2|valley': { build: jschalpValley },
  'Rinerhornbahn|valley': { osm: 'w116881264', build: rinerhornValley },
  'Rinerhornbahn|top': { osm: 'w116881285', build: rinerhornTop },
  'Pischabahn|valley': { osm: 'w255807595', build: pischaValley },
  'Pischabahn|top': { osm: 'w255808856', build: pischaTop },
  'Strelaberg-Strelapass|valley': { osm: 'w1528449963', build: strelabergValley },
  'Parsennhüttenbahn|valley': { osm: 'w1528379290', build: huetteValley },
  'Schiferbahn 2|valley': { osm: 'w25708829', build: obersaess },
  'Parsennhüttenbahn|top': { osm: 'w107675930', build: huetteTop },
  'Gipfelbahn|top': { osm: 'w326999829', build: gipfelTop }
};
/** The hand-built station of a lift's end, or undefined */
const siteOf = (t) => SITES[`${t.lift}|${t.valley ? 'valley' : 'top'}`];
export const liftHouse = (t) => siteOf(t)?.build;
/** Whether its far shape is a mesh of its own, gone while the near one stands (else the far one hides inside the near) */
export const ownFar = (t) => !!siteOf(t)?.own;
for (const { osm } of Object.values(SITES)) {
  // (the survey splits them into several volumes: all whose middle lies on the footprint)
  const ring = (DAVOS_DATA.buildings || []).find((b) => b.id === osm)?.ring;
  if (!ring) continue;
  const xs = ring.filter((_, i) => !(i & 1)), zs = ring.filter((_, i) => i & 1), out = [];
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 3) for (let z = Math.min(...zs); z < Math.max(...zs); z += 3) if (inFlatRing(ring, x, z)) out.push({ x, z, r: 2.2 });
  excludeBuildings(out);
}
// (and what it has by the chair lift's top below the Strelaberg: a tower where the station is, the shed twice its height)
excludeBuildings([[-1364, -1255], [-1366, -1238], [-1363, -1238], [-1360, -1238], [-1357.5, -1238], [-1364, -1234], [-1361, -1234], [-1358, -1234], [-1361, -1230]].map(([x, z]) => ({ x, z, r: 2.6 })));
// (and the block swissBUILDINGS3D has beside the Jakobshornbahn's footprint, where its wing stands: js/jakobshornbahn.js)
excludeBuildings([-557.5, -553.5, -549.5].flatMap((x) => [444, 448, 452, 456, 460, 464].map((z) => ({ x, z, r: 2.6 }))));
// (the ground behind the Pischabahn's top station is up to 0.6 m higher than its platforms: cut out inside the hall, whose lanes'
// floor lies there instead, or the snow would lie on them)
{
  const s = BERGBAHNEN.ropeways.find((r) => r.name === 'Pischabahn')?.supports, a = s?.at(-1), b = s?.at(-2);
  if (a) {
    const l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, at = (z) => [a.x - 0.3 * uz + ux * z, a.z + 0.3 * ux + uz * z], [p, q] = [at(-8.4), at(3)];
    addStorey({ minX: a.x - 14, maxX: a.x + 14, minZ: a.z - 14, maxZ: a.z + 14, deck: () => NaN, floor: () => NaN, cuts: [{ ax: p[0], az: p[1], bx: q[0], bz: q[1], half: 8.4 }] });
  }
}

// --- The pieces -----------------------------------------------------------------------------------------------------------------
const lowest = (ground, x0, x1, z0, z1) => Math.min(...[[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, z1], [(x0 + x1) / 2, z0]].map(([x, z]) => ground(x, z)));
/** A wall between two plan points (seen from its right-hand side as one walks from a to b), from y0 to y1 */
function wall(k, a, b, y0, y1, m) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  k.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], m, [[0, 0], [l, 0], [l, 1], [0, 1]]);
}
/** Windows along such a wall: `n` of w x h from `s0` to `s1` (shares of the wall), the sill at y */
function windows(k, a, b, s0, s1, n, w, h, y, m = panes) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = -uz * 0.04, nz = ux * 0.04;
  for (let i = 0; i < n; i++) {
    const c = (s0 + ((s1 - s0) * (i + 0.5)) / n) * l, P = (s, v) => [a[0] + ux * s + nx, v, a[1] + uz * s + nz];
    k.face([P(c - w / 2, y), P(c + w / 2, y), P(c + w / 2, y + h), P(c - w / 2, y + h)], m, [[0, 0], [Math.max(1, Math.round(w / 0.8)), 0], [Math.max(1, Math.round(w / 0.8)), 1], [0, 1]]);
  }
}
/** A saddle roof over x0..x1, z0..z1 with its ridge along z (or x: `cross`): two slabs with their eaves `o` out, the gables */
function saddle(k, x0, x1, z0, z1, eave, ridge, o, roof, gable, { cross = false, near = true } = {}) {
  const [a0, a1, b0, b1] = cross ? [z0, z1, x0, x1] : [x0, x1, z0, z1], mid = (a0 + a1) / 2, half = (a1 - a0) / 2, drop = ((ridge - eave) * o) / half;
  const at = (a, y, b) => (cross ? [b, y, a] : [a, y, b]), order = (P, flip) => (flip !== cross ? [...P].reverse() : P);
  for (const e of [-1, 1]) {
    const lo = mid + e * (half + o), P = [at(lo, eave - drop, b1 + o), at(lo, eave - drop, b0 - o), at(mid, ridge, b0 - o), at(mid, ridge, b1 + o)];
    k.face(order(P, e < 0), roof);
    k.face(order(P.map(([x, y, z]) => [x, y - 0.3, z]), e > 0), timber);
    if (near) for (const b of [b0 - o, b1 + o]) k.bar(at(lo, eave - drop - 0.12, b), at(mid, ridge - 0.12, b), 0.14, 0.34, timber);
    if (near) k.bar(at(lo, eave - drop - 0.12, b0 - o), at(lo, eave - drop - 0.12, b1 + o), 0.14, 0.3, timber);
  }
  if (gable) for (const [b, e] of [[b1, 1], [b0, -1]]) { const l = a1 - a0, P = [at(a0, eave, b), at(a1, eave, b), at(mid, ridge - 0.05, b)]; k.face(order(P, e < 0), gable, e < 0 !== cross ? [[l / 2, 1], [l, 0], [0, 0]] : [[0, 0], [l, 0], [l / 2, 1]]); }
}
/** The gondolas' machinery in a mouth: rails, tyres, the wheel, on posts */
function machinery(k, R, H, z0, z1, m, zw, beam = 2 * R + 1.6) {
  bullwheel(k, R, H + 0.02, m, zw);
  for (const e of [-1, 1]) {
    k.box(0.3, 0.34, z1 - z0, e * (R - 0.45), H + 0.55, (z0 + z1) / 2, m);
    const n = Math.floor((z1 - z0) / (FINE ? 0.75 : 1.5));
    for (let i = 0; i < n; i++) k.wheel([e * R, H + 0.42, z0 + 0.4 + ((i + 0.5) * (z1 - z0 - 0.8)) / n], 0.09, 0.27, STEEL.rubber, { seg: FINE ? 9 : 6, side: STEEL.rim });
  }
  for (let z = z0 + 0.6; z < z1; z += 3.2) k.box(beam, 0.32, 0.26, 0, H + 0.95, z, m);
}
function rail(k, a, b, m = STEEL.galv, bars = 2) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / 1.6)), at = (t, y) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
  for (let i = 0; i <= n; i++) k.bar(at(i / n, 0), at(i / n, 1.02), 0.05, 0.05, m);
  for (let i = 1; i <= bars; i++) k.bar(at(0, i / bars), at(1, i / bars), 0.05, 0.05, m);
}

// --- The Rinerhornbahn ------------------------------------------------------------------------------------------------------------
// (the walls on the official survey's outline, the roofs as swissSURFACE3D has them, 2020: two of one pitch, the one to the
// road a metre lower, their ridge over the ropes' axis, the eaves on the mountain's side 4 m out on posts)
function rinerhornValley(t, { H, R, ground, near }) {
  const k = new Kit(), c = near ? 0 : 0.12, belt = 2.8, foot = concrete, XM = -0.75, PITCH = 0.35;
  const wood = near ? redBrown : paint(0x7c4628, 0.85), skin = near ? snowed(0x6e6257) : paint(0x9b9a98, 0.8), W0 = -R - 2, W1 = R + 2, sill = H - 4.55, head = H + 1.75;
  const HALL = { x0: -11.3 + c, x1: 14.4 - c, z0: -9.2, z1: 10.9 - c, ridge: 14.85 - c, e0: -12.7, e1: 18.8, r0: -10.7, r1: 12.5 }, REAR = { x0: -11 + c, x1: 9.2 - c, z0: -19.5 + c, z1: -9.2, ridge: 13.85 - c, e0: -12.7, e1: 15.5, r0: -21.3, r1: -10.7 };
  const under = (B, x) => B.ridge - Math.abs(x - XM) * PITCH - 0.32, f = lowest(ground, -11.3, 14.4, -19.5, 10.9) - 0.8;
  /** A gable's piece from xa to xb over y0, up to the roof; to the slope (`front`) or to the road */
  const gable = (B, xa, xb, y0, z, front) => {
    const top = [[xb, under(B, xb)], ...(xa < XM && xb > XM ? [[XM, B.ridge - 0.32]] : []), [xa, under(B, xa)]], P = [[xa, y0], [xb, y0], ...top], F = front ? P : P.reverse();
    k.face(F.map(([x, y]) => [x, y, z]), wood, F.map(([x, y]) => [front ? x - xa : xb - x, (y - y0) / 12]));
  };
  for (const B of [HALL, REAR]) {
    // the long sides: concrete below, boards above
    for (const [a, b] of [[[B.x0, B.z0], [B.x0, B.z1]], [[B.x1, B.z1], [B.x1, B.z0]]]) { wall(k, a, b, f, belt, foot); wall(k, a, b, belt, under(B, a[0]), wood); }
    for (const e of [-1, 1]) {
      const x = (e < 0 ? B.e0 : B.e1) - e * c, y = B.ridge - Math.abs(x - XM) * PITCH, z0 = B.r0 + c, z1 = B.r1 - c, P = [[x, y, z1], [x, y, z0], [XM, B.ridge, z0], [XM, B.ridge, z1]];
      k.face(e < 0 ? [...P].reverse() : P, skin); k.face((e < 0 ? P : [...P].reverse()).map(([a, b, d]) => [a, b - 0.3, d]), timber);
      for (const z of [z0, z1]) k.bar([x, y - 0.14, z], [XM, B.ridge - 0.14, z], 0.14, 0.34, timber);
      k.bar([x, y - 0.14, z0], [x, y - 0.14, z1], 0.14, 0.32, timber);
    }
  }
  // the gables: to the road, the step between the roofs, to the slope with the cabins' mouth in it
  wall(k, [REAR.x1, REAR.z0], [REAR.x0, REAR.z0], f, belt, foot); gable(REAR, REAR.x0, REAR.x1, belt, REAR.z0, false);
  gable(HALL, HALL.x0, HALL.x1, belt, HALL.z0, false); wall(k, [HALL.x1, HALL.z0], [REAR.x1, HALL.z0], f, belt, foot);
  const z1 = HALL.z1, { x0, x1 } = HALL;
  for (const [a, b, y] of [[x0, W0, belt], [W1, x1, belt], [W0, W1, sill]]) wall(k, [a, z1], [b, z1], f, y, foot);
  gable(HALL, x0, W0, belt, z1, true); gable(HALL, W1, x1, belt, z1, true); gable(HALL, W0, W1, head, z1, true);
  // the posts under the eaves on the mountain's side
  for (let z = HALL.r0 + 1.2; z < HALL.r1; z += near ? 5.3 : 10.6) { const g = Math.min(ground(18.2, z), 6) - 0.5, y = under(HALL, 18.2); if (y - g > 1) k.box(0.3, y - g, 0.3, 18.2, (y + g) / 2, z, timber, { skip: 'tb' }); }
  if (!near) { const q = z1 - 12.6; k.face([[W0, sill, q], [W1, sill, q], [W1, head, q], [W0, head, q]], black); return k; /* (deep in the mouth: the near shape's stands open) */ }
  for (const B of [HALL, REAR]) for (const [x, e] of [[B.x0, -1], [B.x1, 1]]) k.bar([x + e * 0.02, belt, B.z0], [x + e * 0.02, belt, B.z1], 0.1, 0.22, timber);
  // inside the mouth: the floor, the dark, the green machinery, the lamps
  const d = 13;
  k.face([[W0, sill, z1], [W1, sill, z1], [W1, sill, z1 - d], [W0, sill, z1 - d]], STEEL.grate);
  k.face([[W0, sill, z1 - d], [W1, sill, z1 - d], [W1, head + 0.6, z1 - d], [W0, head + 0.6, z1 - d]], black);
  wall(k, [W0, z1], [W0, z1 - d], sill, head, { ...umber, k: KIND.LITSHEET }); wall(k, [W1, z1 - d], [W1, z1], sill, head, { ...umber, k: KIND.LITSHEET });
  k.face([[W0, head, z1 - d], [W1, head, z1 - d], [W1, head, z1], [W0, head, z1]], paint(0x3a2618, 0.9));
  machinery(k, R, H, -0.5, z1 + 0.6, STEEL.green, 0.2);
  for (const e of [-1, 1]) { k.box(0.5, head - sill, 0.5, e * (R - 1.6), (head + sill) / 2, 4, concrete); k.box(0.36, head - sill + 0.4, 0.36, e * (R + 1.9), (head + sill) / 2, z1 + 0.05, timber); }
  for (const x of [-R, 0, R]) for (const z of [3, 8]) k.box(0.22, 0.07, 1.6, x, head - 0.08, z, lamp);
  rail(k, [W0 + 0.2, sill, z1 - 0.15], [-R - 1.2, sill, z1 - 0.15]); rail(k, [-R + 1.2, sill, z1 - 0.15], [R - 1.2, sill, z1 - 0.15]); rail(k, [R + 1.2, sill, z1 - 0.15], [W1 - 0.2, sill, z1 - 0.15]);
  // the first rollers on their green bracket outside
  for (const e of [-1, 1]) { k.box(0.4, 0.5, 2.2, e * (R - 0.5), H - 0.5, z1 + 1.2, STEEL.green); for (let i = 0; i < 5; i++) k.wheel([e * R, H - 0.23, z1 + 0.3 + i * 0.47], 0.05, 0.2, STEEL.rubber, { seg: FINE ? 12 : 7, side: STEEL.rim }); }
  // windows: small ones in the foot, the boards' storeys, the tall glazing of the stairs on both sides
  const L0 = [x0, -19.5], L1 = [x0, z1], M0 = [x1, z1], M1 = [x1, HALL.z0];
  windows(k, L0, L1, 0.04, 0.96, 9, 1.0, 1.0, 0.9); windows(k, L0, L1, 0.06, 0.3, 2, 1.5, 1.3, 4.4); windows(k, L0, L1, 0.06, 0.3, 2, 1.5, 1.3, 7.0); windows(k, L0, L1, 0.36, 0.94, 6, 2.2, 5.4, 3.9);
  windows(k, M0, M1, 0.06, 0.94, 6, 1.0, 1.0, 0.9); windows(k, M0, M1, 0.3, 0.94, 4, 2.2, 3.9, 3.7); windows(k, [REAR.x1, REAR.z1], [REAR.x1, REAR.z0], 0.1, 0.9, 2, 1.5, 1.3, 4.4);
  // the back gable to the road: the name in orange, the mountain's line in white and orange under it, the doors
  const z = REAR.z0 - 0.05, X = (s) => REAR.x1 - s; // (s metres from the left as one reads it)
  k.sign([[X(5.9), 8.4, z], [X(15.1), 8.4, z], [X(15.1), 10.8, z], [X(5.9), 10.8, z]], 'rinerhornHouse', { ...redBrown, k: 0 });
  const line = [[1.3, 7.4], [3.7, 9.5], [6.4, 7.8], [17.5, 7.8]];
  for (const [o, m] of [[0, paint(0xf0a02c, 0.6)], [-0.36, STEEL.white]]) for (let i = 1; i < line.length; i++) k.bar([X(line[i - 1][0]), line[i - 1][1] + o, z], [X(line[i][0]), line[i][1] + o, z], 0.05, 0.3, m);
  windows(k, [REAR.x1, REAR.z0], [REAR.x0, REAR.z0], 0.16, 0.92, 4, 1.2, 1.1, 5.2);
  const at = (x) => Math.max(ground(x, REAR.z0), f);
  for (const s of [3, 7]) k.box(2.4, 2.6, 0.12, X(s), at(X(s)) + 1.3, REAR.z0, paint(0xb5531f, 0.8));
  k.box(5, 0.16, 1.8, X(14), 3 + at(X(14)), REAR.z0 - 0.9, snowed(0x54595d)); k.box(3.2, 2.5, 0.1, X(14), 1.3 + at(X(14)), REAR.z0 - 0.02, panes);
  return k;
}
function rinerhornTop(t, { H, R, ground, near }) {
  const k = new Kit(), c = near ? 0 : 0.12, wood = near ? umber : paint(0x5a3626, 0.85), roof = near ? snowed(0x5b5048) : paint(0xa3a19e, 0.8);
  const x0 = -10.5 + c, x1 = 12.5 - c, z0 = -12.9 + c, z1 = 9.2, s0 = -7 + c, s1 = 9.1 - c, z2 = 23.2 - c, f = lowest(ground, s0, s1, 0, z2) - 0.8, fm = lowest(ground, x0, x1, z0, z1) - 0.8;
  const slope = Math.max(0.12, (t.node.y - t.next.y) / (Math.hypot(t.next.x - t.node.x, t.next.z - t.node.z) || 1)), rope = (z) => H - slope * z, floor = rope(z2) - 4.55, eave = 6.4, ridge = 10.4, head = Math.min(eave - 0.2, rope(z2) + 1.6);
  // the restaurant across, the gondolas' shed down the line
  for (const [a, b] of [[[x0, z0], [x0, z1]], [[x1, z1], [x1, z0]], [[x1, z0], [x0, z0]], [[x0, z1], [s0, z1]], [[s1, z1], [x1, z1]]]) { wall(k, a, b, fm, 1.4, concrete); wall(k, a, b, 1.4, 5.6, wood); }
  for (const [a, b] of [[[s0, z1], [s0, z2]], [[s1, z2], [s1, z1]]]) { wall(k, a, b, f, floor + 0.4, concrete); wall(k, a, b, floor + 0.4, eave, wood); }
  const W0 = -R - 1.7, W1 = R + 1.7;
  for (const [a, b, y0, y1, m] of [[s0, W0, f, eave, wood], [W1, s1, f, eave, wood], [W0, W1, f, floor, concrete], [W0, W1, head, eave, wood]]) wall(k, [a, z2], [b, z2], y0, y1, m);
  saddle(k, x0, x1, z0, z1, 5.6, 9.6, 1.6 - c, roof, wood, { cross: true, near });
  saddle(k, s0, s1, -2, z2, eave, ridge, 1.3 - c, roof, wood, { near });
  if (!near) { k.face([[W0, floor, z2 - 9.2], [W1, floor, z2 - 9.2], [W1, head, z2 - 9.2], [W0, head, z2 - 9.2]], black); return k; }
  const d = 9;
  k.face([[W0, floor, z2], [W1, floor, z2], [W1, floor, z2 - d], [W0, floor, z2 - d]], STEEL.grate);
  k.face([[W0, floor, z2 - d], [W1, floor, z2 - d], [W1, head + 0.6, z2 - d], [W0, head + 0.6, z2 - d]], black);
  wall(k, [W0, z2], [W0, z2 - d], floor, head, umber); wall(k, [W1, z2 - d], [W1, z2], floor, head, umber);
  k.face([[W0, head, z2 - d], [W1, head, z2 - d], [W1, head, z2], [W0, head, z2]], paint(0x3a2618, 0.9));
  for (const e of [-1, 1]) {
    k.bar([e * (R - 0.45), rope(z2 - d) + 0.55, z2 - d], [e * (R - 0.45), rope(z2) + 0.55, z2 + 0.4], 0.3, 0.34, STEEL.green);
    for (let i = 0; i < 5; i++) k.wheel([e * R, rope(z2 + 0.3 + i * 0.47) - 0.23, z2 + 0.3 + i * 0.47], 0.05, 0.2, STEEL.rubber, { seg: FINE ? 12 : 7, side: STEEL.rim });
    k.box(0.36, 0.44, 2.2, e * (R - 0.5), rope(z2 + 1.2) - 0.5, z2 + 1.2, STEEL.green);
  }
  for (const x of [-R, 0, R]) k.box(0.22, 0.07, 1.6, x, head - 0.08, z2 - 3, lamp);
  rail(k, [-R + 1.2, floor, z2 - 0.1], [R - 1.2, floor, z2 - 0.1]);
  // the restaurant's bands of windows, the terrace with its rail and its flags
  for (const [a, b, n] of [[[x0, z0], [x0, z1], 8], [[x1, z1], [x1, z0], 8], [[x1, z0], [x0, z0], 9]]) windows(k, a, b, 0.05, 0.95, n, 1.9, 1.5, 2.6);
  const ty = 1.3, tz = z0 - 7;
  k.box(x1 - x0 + 2, 0.3, 7, (x0 + x1) / 2, ty - 0.15, z0 - 3.5, paint(0x8a6a4a, 0.9)); k.box(x1 - x0 + 1.4, 3, 0.3, (x0 + x1) / 2, ty - 1.7, tz + 0.3, umber);
  rail(k, [x0 - 1, ty, tz], [x1 + 1, ty, tz], timber, 3); rail(k, [x0 - 1, ty, z0], [x0 - 1, ty, tz], timber, 3); rail(k, [x1 + 1, ty, tz], [x1 + 1, ty, z0], timber, 3);
  for (let i = 0; i < 4; i++) { const x = x0 + 3 + i * 5.5; k.box(1.8, 0.07, 0.8, x, ty + 0.74, z0 - 3.6, larch); for (const e of [-0.65, 0.65]) k.box(1.8, 0.05, 0.28, x, ty + 0.45, z0 - 3.6 + e, larch); k.box(0.1, 0.72, 0.6, x, ty + 0.36, z0 - 3.6, STEEL.dark); }
  [[x0 + 2, STEEL.red], [x0 + 6, STEEL.white], [x0 + 10, STEEL.red]].forEach(([x, m]) => { k.tube([[x, ty, tz + 0.4], [x, ty + 7.5, tz + 0.4]], [0.06, 0.035], STEEL.white, { sides: 6 }); k.box(1.5, 1.4, 0.03, x + 0.8, ty + 6.6, tz + 0.4, m); });
  return k;
}

// --- The tramways' halls ----------------------------------------------------------------------------------------------------------
/**
 * A hall open to the ropes, its roof running up to them and out over the mouth: x0..x1, z0 (the back) to z1 (the mouth's
 * foot), `over` how far the roof's edge leans out over the foot (or back from it), `yf` / `yb` the roof's height in front and behind, `floor` the
 * platforms', the walls' skin outside (`side`) and inside, `beam` the steelwork's paint, `rise` what the rope climbs a metre on
 * its way in (riseOf): a cabin hangs that much lower at the mouth, and its lane is open down to there
 */
const riseOf = ({ node, next, sag }) => 4 * sag - (next.y - node.y) / (Math.hypot(next.x - node.x, next.z - node.z) || 1);
/** m under the platforms the lanes' floor lies at z: below the cabin (3.4 m to its end) wherever it passes there */
export const laneDepth = (rise, z) => (rise > 0 ? Math.max(0.6, rise * (z + 3.4) + 0.4) : 1.6);
function tramHall(k, { rise, x0, x1, z0, z1, over, yf, yb, floor, f, side, edge, inner, beam, roof, R, H, near, gallery = false }) {
  const c = near ? 0 : 0.12, T = 0.45, zi = Math.max(z0 + 1, z1 - 15), X0 = x0 + c, X1 = x1 - c, plain = (m) => (near ? m : { ...m, k: 0 });
  const lane = (z) => Math.max(f, floor - laneDepth(rise, z)), sill = lane(z1);
  const top = (z) => yb + ((yf - yb) * (z - z0)) / (z1 + over - z0) - c;
  const flank = (x, zb) => [[x, f, zb], [x, f, z1], [x, floor, z1], [x, yf + 0.26, z1 + over], [x, top(zb) + 0.26, zb]];
  const uvs = (P) => P.map(([, y, z]) => [z, y / 10]);
  for (const [a, b] of [[z1 - c, 0], [0, Math.max(-3, zi)], [-3, zi - c]]) if (a > b) k.face([[x0 + T, lane(a), a], [x1 - T, lane(a), a], [x1 - T, lane(b), b], [x0 + T, lane(b), b]], black); // (the lanes' floor)
  let P = flank(X0, z0 + c); k.face(P, plain(side), uvs(P));
  P = flank(X1, z0 + c).reverse(); k.face(P, plain(side), uvs(P));
  wall(k, [X1, z0 + c], [X0, z0 + c], f, top(z0) + 0.26, plain(side));
  k.face([[X0 - 0.35, top(z0 - 0.4) + 0.3, z0 - 0.4], [X0 - 0.35, yf + 0.3 - c, z1 + over + 0.3 - c], [X1 + 0.35, yf + 0.3 - c, z1 + over + 0.3 - c], [X1 + 0.35, top(z0 - 0.4) + 0.3, z0 - 0.4]], plain(roof));
  if (!near) { k.face([[X0, f, z1 - c], [X1, f, z1 - c], [X1, sill, z1 - c], [X0, sill, z1 - c]], edge); k.face([[X0, sill, zi - c], [X1, sill, zi - c], [X1, top(zi) - 0.2, zi - c], [X0, top(zi) - 0.2, zi - c]], black); return; } // (the dark at the back: the near shape's hall is open)
  // the walls' thickness round the mouth, their insides, the ceiling with its beams, the back in the dark
  for (const [a, b] of [[x0, x0 + T], [x1 - T, x1]]) { wall(k, [a, z1], [b, z1], f, floor, edge); k.face([[a, floor, z1], [b, floor, z1], [b, yf, z1 + over], [a, yf, z1 + over]], edge); }
  const lit = { ...inner, k: KIND.LIT };
  P = flank(x0 + T, zi).reverse(); k.face(P, lit, uvs(P)); P = flank(x1 - T, zi); k.face(P, lit, uvs(P));
  wall(k, [x0 + T, z1], [x1 - T, z1], f, sill, edge); // (up to the lanes; the platforms' fronts stand above it)
  k.face([[x0, yf, z1 + over + 0.3], [x1, yf, z1 + over + 0.3], [x1, yf + 0.3, z1 + over + 0.3], [x0, yf + 0.3, z1 + over + 0.3]], edge);
  k.face([[x0, top(zi) - 0.05, zi], [x1, top(zi) - 0.05, zi], [x1, yf - 0.05, z1 + over + 0.3], [x0, yf - 0.05, z1 + over + 0.3]], paint(0x4c4034, 0.9, 0, KIND.LIT));
  k.face([[x0 + T, floor, zi], [x1 - T, floor, zi], [x1 - T, top(zi), zi], [x0 + T, top(zi), zi]], paint(0x26282a, 0.9, 0, KIND.LIT));
  for (let i = 0; i < 5; i++) { const z = zi + 1 + ((z1 + over - zi - 1.4) * i) / 4; k.box(x1 - x0 - 2 * T, 0.45, 0.28, (x0 + x1) / 2, top(z) - 0.35, z, beam); }
  // the platforms between the cabins' lanes and beside them, with their rails; the tubes that lead the cabins in
  const half = 1.95, zp = z1 - 0.4;
  for (const [a, b] of [[x0 + T, -R - half], [-R + half, R - half], [R + half, x1 - T]]) {
    if (b - a < 0.3) continue;
    k.box(b - a, 0.3, zp - zi, (a + b) / 2, floor - 0.15, (zp + zi) / 2, concrete); k.box(b - a, floor - sill, 0.3, (a + b) / 2, (floor + sill) / 2 - 0.2, zp - 0.15, concrete); wall(k, [a, z1], [b, z1], sill, floor, edge); k.face([[a, floor, z1], [b, floor, z1], [b, floor, zp], [a, floor, zp]], concrete);
    rail(k, [a + 0.1, floor, zp - 0.1], [b - 0.1, floor, zp - 0.1]);
  }
  for (const e of [-1, 1]) for (const s of [-1, 1]) {
    const x = e * R + s * (half - 0.12);
    k.tube([[x + s * 0.7, floor - 0.4, z1 + 2.6], [x + s * 0.25, floor + 1.2, z1 + 1.4], [x, floor + 1.6, z1 - 1], [x, floor + 1.6, z1 - 6]], 0.07, STEEL.white, { sides: 6, smooth: FINE ? 2 : 0 });
    for (const z of [z1 - 0.8, z1 - 4]) k.bar([x, floor - 0.1, z], [x, floor + 1.6, z], 0.09, 0.09, STEEL.white);
  }
  if (gallery) {
    // the machinist's gallery along one wall with its cabin, the flight of steps up to it, a door and lit windows, the
    // service walks hung under the ropes
    const gy = floor + 4.1, gx = x1 - T, za = zi + 0.4, ze = z1 - 3.4;
    k.box(1.15, 0.14, ze - za, gx - 0.57, gy, (za + ze) / 2, STEEL.grate); rail(k, [gx - 1.12, gy + 0.05, za], [gx - 1.12, gy + 0.05, ze]); rail(k, [gx - 1.12, gy + 0.05, ze], [gx - 0.05, gy + 0.05, ze]);
    k.box(1.1, 2.2, 2.6, gx - 0.56, gy + 1.15, za + 1.4, paint(0x8a5a34, 0.8)); k.box(0.06, 1.0, 2.0, gx - 1.14, gy + 1.45, za + 1.4, panes);
    for (let i = 0; i < 10; i++) k.box(0.9, 0.05, 0.3, gx - 0.6, floor + 0.35 + i * 0.4, ze - 0.4 - i * 0.42, STEEL.grate);
    k.box(1.0, 2.1, 0.08, x0 + T + 1.0, floor + 1.05, zi + 0.06, paint(0x6b3a22, 0.7)); for (const x of [-1.4, 1.4]) k.box(1.1, 1.1, 0.05, x, floor + 1.7, zi + 0.06, paint(0xffe2a8, 0.4, 0, KIND.NIGHT)); k.box(3.2, 1.0, 0.06, 0, floor + 3.2, zi + 0.06, STEEL.white);
    for (const x of [-R, R]) { k.box(0.8, 0.05, 5.6, x - Math.sign(x) * 1.0, H + 1.5, z1 - 6.4, larch, { rx: -0.2 }); for (const z of [z1 - 8.6, z1 - 4.2]) k.bar([x - Math.sign(x) * 1.0, H + 1.5, z], [x - Math.sign(x) * 1.0, top(z) - 0.4, z], 0.05, 0.05, STEEL.galv); }
  }
  // the ropes' saddles on their cross beams
  k.box(x1 - x0 - 2 * T, 0.5, 0.6, (x0 + x1) / 2, H + 1.1, z1 - 3, beam);
  for (const x of [-R, R]) {
    k.box(0.5, 1.4, 0.4, x, H + 0.5, z1 - 3, beam);
    for (const o of [-0.35, 0.35]) k.bar([x + o, H - 0.1, z1 - 8], [x + o, H - 0.12, z1 + over * 0.6], 0.12, 0.22, STEEL.galv, { caps: true });
    k.wheel([x, H - 1.2, z1 - 8.5], 0.18, 1.3, STEEL.galv, { seg: FINE ? 22 : 12 });
  }
  for (const x of [-R, 0, R]) k.box(1.4, 0.08, 0.3, x, top(z1 - 2) - 0.7, z1 - 2, lamp);
}
function pischaValley(t, { H, R, ground, near }) {
  const k = new Kit(), x0 = -8.6, x1 = 7.3, z0 = -10.3, z1 = 6.8, floor = H - 8.7, f = lowest(ground, x0, x1, z0, z1) - 0.9;
  tramHall(k, { rise: riseOf(t), x0, x1, z0, z1, over: -2.6, yf: 16.6, yb: 12.4, floor, f, side: concrete, edge: concrete, inner: paint(0x8f8d86, 0.95), beam: paint(0xb9cdcb, 0.5, 0.2), roof: snowed(0x5c5a56), R, H, near, gallery: true });
  // the brown boards on the hall's flanks behind the concrete frame, the name on them
  const c = near ? 0.05 : -0.1, m = near ? larch : paint(0x9a5a2c, 0.85), top = (z) => 12.4 + ((16.6 - 12.4) * (z - z0)) / 14.5 - 0.25, B = (x, za, zb, y0) => [[x, y0, za], [x, y0, zb], [x, top(zb), zb], [x, top(za), za]];
  let P = B(x0 - c, z0, 0.4, 5.4); k.face(P, m, P.map(([, y, z]) => [z, y / 10])); P = B(x1 + c, z0, 0.4, 5.4).reverse(); k.face(P, m, P.map(([, y, z]) => [z, y / 10]));
  // the low wing beside it
  const w0 = -31, w1 = x0, a = -8.2, b = 4.4, C = near ? 0 : 0.12, wf = lowest(ground, w0, w1, a, b) - 0.6;
  for (const [p, q] of [[[w1, a + C], [w0 + C, a + C]], [[w0 + C, a + C], [w0 + C, b - C]], [[w0 + C, b - C], [w1, b - C]]]) { wall(k, p, q, wf, 2.9, concrete); wall(k, p, q, 2.9, 5.9 - C, near ? larch : m); }
  k.box(w1 - w0 + 0.6 - C, 0.35, b - a + 1.2 - C, (w0 + w1) / 2, 6.05 - C, (a + b) / 2, near ? snowed(0x6a665f) : paint(0x9b9a98, 0.8));
  if (!near) return k;
  k.sign([[x0 - 0.06, 11.6, -7.5], [x0 - 0.06, 11.6, -2.6], [x0 - 0.06, 13.1, -2.6], [x0 - 0.06, 13.1, -7.5]], 'pischaHouse', { ...larch, k: 0 }, { lift: 0.03 });
  k.sign([[x1 + 0.06, 11.6, -2.6], [x1 + 0.06, 11.6, -7.5], [x1 + 0.06, 13.1, -7.5], [x1 + 0.06, 13.1, -2.6]], 'pischaHouse', { ...larch, k: 0 }, { lift: 0.03 });
  windows(k, [x0 - 0.05, z0], [x0 - 0.05, z1], 0.08, 0.6, 3, 1.3, 1.1, 7.6); windows(k, [x1 + 0.05, z1], [x1 + 0.05, z0], 0.35, 0.92, 3, 1.3, 1.1, 7.6);
  windows(k, [w0, b], [w1, b], 0.04, 0.96, 8, 1.7, 1.4, 3.7); windows(k, [w0, b], [w1, b], 0.3, 0.96, 5, 1.7, 1.3, 0.7); windows(k, [w1, a], [w0, a], 0.04, 0.96, 8, 1.7, 1.4, 3.7); windows(k, [w0, a], [w0, b], 0.1, 0.9, 4, 1.6, 1.4, 3.7);
  k.box(1.6, 8.6 - wf, 1.4, w1 - 5, (8.6 + wf) / 2, b + 0.7, concrete); // (the chimney)
  return k;
}
function pischaTop(t, { H, R, ground, near }) {
  const k = new Kit(), brown = boards(0x54302a), x0 = -9.2, x1 = 8.6, z0 = -12, z1 = 6.6, floor = H - 8.7, f = lowest(ground, x0, x1, z0, z1) - 0.9, C = near ? 0 : 0.12;
  tramHall(k, { rise: riseOf(t), x0, x1, z0, z1, over: 2.2, yf: 15.8, yb: 13.6, floor, f, side: brown, edge: paint(0x54302a, 0.7), inner: paint(0x5d6b6a, 0.8), beam: paint(0x2f7d84, 0.5, 0.2), roof: snowed(0x4e4a48), R, H, near });
  // the hall's concrete foot and the long restaurant wing on both sides, rubble under a band of windows
  const stone = paint(0x918d86, 0.95), wood = near ? umber : paint(0x5a3626, 0.85);
  for (const [a, b, zb, zf, h] of [[-19.8, x0, -26, 3.8, 5.4], [x1, 25, -20.4, 4.6, 4.9], [25, 60.5, -26.4, 4.6, 4.9]]) {
    const wf = Math.max(-12, lowest(ground, a, b, zb, zf) - 0.8), y = h - 2.8;
    for (const [p, q] of [[[b, zb + C], [a + C, zb + C]], [[a + C, zb + C], [a + C, zf - C]], [[a + C, zf - C], [b - C, zf - C]], [[b - C, zf - C], [b - C, zb + C]]]) { wall(k, p, q, wf, y, stone); wall(k, p, q, y, h, wood); if (near) windows(k, p, q, 0.03, 0.97, Math.max(2, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 3)), 2.2, 1.5, y + 0.7); }
    k.box(b - a + 1 - C, 0.4, zf - zb + 1 - C, (a + b) / 2, h + 0.2 - C, (zf + zb) / 2, near ? snowed(0x5c5a56) : paint(0x9b9a98, 0.8));
  }
  if (near) { const foot = Math.max(f + 0.2, floor - laneDepth(riseOf(t), z1) - 0.05); k.box(x1 - x0 + 0.1, foot - f, 0.2, (x0 + x1) / 2, (foot + f) / 2, z1 + 0.05, stone); windows(k, [x1 + 0.05, z1], [x1 + 0.05, z0], 0.2, 0.9, 2, 1.1, 1.4, 9.4); windows(k, [x0 - 0.05, z0], [x0 - 0.05, z1], 0.1, 0.8, 2, 1.1, 1.4, 9.4); }
  // the restaurant's wide hipped roof with its tin cap and masonry chimney, the rendered shaft by the hall, the lounge terrace on
  // the far end behind its plank rail (after two pictures of the house from the slope and one of the terrace: Davos Klosters
  // Mountains, Destination Davos Klosters; the walls to the valley are guessed)
  {
    const e = 5.1, yc = 8.9, cx = 36.5, cz = -10.6, r = 2.3, P = [[60.5, -26.4], [25, -26.4], [25, 4.6], [60.5, 4.6]], roof = near ? snowed(0x4e4a48) : paint(0x9b9a98, 0.8), cap = near ? boards(0x3b3a38) : paint(0x3b3a38, 0.7);
    const O = ([x, z], y = e) => [x < cx ? x - 0.9 + C : x + 0.9 - C, y, z < cz ? z - 0.9 + C : z + 0.9 - C], I = ([x, z]) => [x < cx ? cx - r : cx + r, yc, z < cz ? cz - r : cz + r];
    P.forEach((p, i) => { const q = P[(i + 1) % 4]; k.face([O(p), O(q), I(q), I(p)], roof); k.face([I(p), I(q), [cx, yc + 1, cz]], cap); k.face([O(p, e - 0.45), O(q, e - 0.45), O(q), O(p)], timber); });
    k.box(1.7, 3.2, 1.7, cx, yc + 1.7, cz, stone); k.box(2.3, 11 - f, 2.3, 10.2, (11 + f) / 2, -13.5, paint(0xc9c6bf, 0.9));
    const y = 2.3, d = [60.5, 67.4, -24.6, -10.2], g = Math.max(-12, lowest(ground, ...d) - 0.6), rough = near ? boards(0x6b4a33) : paint(0x6b4a33, 0.85);
    k.box(d[1] - d[0], y - g, d[3] - d[2], (d[0] + d[1]) / 2, (y + g) / 2, (d[2] + d[3]) / 2, rough);
  }
  if (near) {
    const rail = paint(0x4a3a2e, 0.9), wicker = paint(0x2c2522, 0.9), red = paint(0xa32a26, 0.8), y = 2.3;
    for (const h of [0.3, 0.62, 0.94]) { k.box(0.07, 0.2, 14.4, 67.3, y + h, -17.4, rail); for (const z of [-24.5, -10.3]) k.box(6.9, 0.2, 0.07, 63.95, y + h, z, rail); }
    for (let i = 0; i < 7; i++) k.box(0.12, 1.15, 0.12, 67.2, y + 0.55, -24.4 + i * 2.33, rail);
    // (wicker sofas with their red cushions along the rail, armchairs round low tables)
    for (const z of [-22.4, -17.8, -13]) {
      k.box(0.95, 0.4, 2.6, 66.5, y + 0.22, z, wicker); k.box(0.2, 0.85, 2.6, 66.95, y + 0.43, z, wicker); k.box(0.7, 0.12, 2.4, 66.4, y + 0.48, z, red); k.box(0.75, 0.42, 1.2, 65, y + 0.21, z, wicker);
      for (const e of [-0.75, 0.75]) { k.box(0.75, 0.42, 0.75, 63.5, y + 0.22, z + e, wicker); k.box(0.12, 0.9, 0.75, 63.1, y + 0.45, z + e, wicker); }
    }
    for (const [x, z] of [[24, -20], [9.4, -19.8]]) { k.tube([[x, 5.2, z], [x, 11.4, z]], 0.05, STEEL.galv); k.box(0.05, 3.4, 0.8, x, 9.4, z - 0.45, paint(0x1d3557, 0.8)); }
  }
  return k;
}
/** The Parsennhütte's: a brown box behind the restaurant, its roof rising to the glass over the mouth (two winter pictures of it, from
 * the slope and from the piste: remontees-mecaniques.net, Destination Davos Klosters; the sides not seen there are guessed) */
function huetteValley(t, { H, R, ground, near }) {
  const k = new Kit(), red = boards(0x6e3a26), x0 = -5.5, x1 = 5.75, z0 = -9.3, z1 = 3.2, f = lowest(ground, x0, x1, z0, z1) - 0.9, floor = H - 8.2;
  tramHall(k, { rise: riseOf(t), x0, x1, z0, z1, over: 1.2, yf: 15.6, yb: 12.1, floor, f, side: red, edge: paint(0x6e3a26, 0.7), inner: paint(0x6a5a4c, 0.8), beam: STEEL.galv, roof: snowed(0x4e4a48), R, H, near });
  if (near) {
    windows(k, [x1 + 0.05, z1], [x1 + 0.05, z0], 0.08, 0.5, 3, 1.5, 2.2, 8.4); windows(k, [x0 - 0.05, z0], [x0 - 0.05, z1], 0.5, 0.92, 3, 1.5, 2.2, 8.4); windows(k, [x1, z0 - 0.05], [x0, z0 - 0.05], 0.1, 0.9, 4, 1.4, 1.2, 6.2);
    k.box(1.3, 2.2, 0.08, x0 - 0.02, floor - 0.2, -6, paint(0x3a2618, 0.8), { ry: Math.PI / 2 });
  }
  return k;
}
/** Obersäss, where the Schiferbahn's two sections meet and the map's part of it begins. On the survey's outline, the look and the
 * heights after pictures of March 2026 (remontees-mecaniques.net): three saddle roofs of one pitch in a row, brown logs on a
 * concrete floor that stands on walls and posts; at both ends the cabins' hall, glazed at its sides, open in front under a
 * gable of logs, blue machinery, a yellow wheel; the stairs up to the cabins on both sides, the name on the gable to Schifer */
function obersaess(t, { H, R, ground, near }) {
  const k = new Kit(), c = near ? 0 : 0.12, PITCH = 0.355, floor = H - 4.6, belt = floor - 0.45, steel = paint(0xaab6c0, 0.45, 0.35), blue = paint(0x2468b4, 0.45, 0.2);
  const log = near ? boards(0x70482c) : paint(0x70482c, 0.85), skin = near ? snowed(0x77777a) : paint(0xa3a3a4, 0.8), pale = paint(0xc9c4b8, 0.95, 0), glassy = paint(0x86a3b5, 0.1, 0.35), lit = paint(0x6a4426, 0.9, 0, KIND.LITSHEET);
  const f = lowest(ground, -14.3, 10.5, -26, 28) - 0.8, GLASS = 7.4, DEEP = 9.6;
  // x0..x1, z0..z1, the ridge's line and height; `open`: the end (1 to the Weissfluhjoch, -1 to Schifer) the cabins leave by
  const SOUTH = { x0: -7.3, x1: 4.5, z0: 10, z1: 27.9, m: -1.4, ridge: 11.35, open: 1 }, MID = { x0: -14.3, x1: 10.4, z0: -8.4, z1: 10, m: -0.4, ridge: 11.75 }, NORTH = { x0: -4.9, x1: 7.7, z0: -26, z1: -8.4, m: 1.4, ridge: 11.35, open: -1 };
  const under = (B, x) => B.ridge - Math.abs(x - B.m) * PITCH - 0.34;
  const gable = (B, z, y0, front) => {
    const P = [[B.x0 + c, y0], [B.x1 - c, y0], [B.x1 - c, under(B, B.x1)], [B.m, B.ridge - 0.34], [B.x0 + c, under(B, B.x0)]], F = front ? P : P.reverse();
    k.face(F.map(([x, y]) => [x, y, z]), log, F.map(([x, y]) => [front ? x - B.x0 : B.x1 - x, (y - y0) / 8]));
  };
  for (const B of [SOUTH, MID, NORTH]) {
    const x0 = B.x0 + c, x1 = B.x1 - c, z0 = B.z0 + (B.open === -1 ? c : 0), z1 = B.z1 - (B.open === 1 ? c : 0), g0 = B.open === -1 ? z0 + GLASS : z0, g1 = B.open === 1 ? z1 - GLASS : z1;
    // the long sides: pale walls below, the floor's edge, logs over it, glass beside the open ends
    for (const [x, e] of [[x0, -1], [x1, 1]]) {
      const run = (a, b, y0, y1, m) => (e < 0 ? wall(k, [x, a], [x, b], y0, y1, m) : wall(k, [x, b], [x, a], y0, y1, m));
      run(z0, z1, f, belt, B.open ? concrete : pale); run(z0, z1, belt, floor, concrete); run(g0, g1, floor, under(B, x), log);
      if (B.open) {
        const a = B.open === 1 ? g1 : z0, b = a + GLASS, top = under(B, x);
        run(a, b, floor, top, glassy);
        if (near) { // (from inside too; the bars)
          const xi = x - e * 0.1; if (e < 0) wall(k, [xi, b], [xi, a], floor, top, glassy); else wall(k, [xi, a], [xi, b], floor, top, glassy);
          for (let i = 0; i <= 5; i++) k.box(i % 5 ? 0.09 : 0.24, top - floor, i % 5 ? 0.09 : 0.24, x + e * 0.03, (top + floor) / 2, a + 0.1 + (i * (GLASS - 0.2)) / 5, steel, { skip: 'tb' });
          for (const q of [0.02, 0.34, 0.67, 0.98]) k.box(0.1, 0.1, GLASS, x + e * 0.02, floor + (top - floor) * q, a + GLASS / 2, steel);
        }
      }
    }
    // the roof
    const o = 1.0 - c, r0 = z0 - (B.open === -1 ? 1.1 : 0.15), r1 = z1 + (B.open === 1 ? 1.1 : 0.15);
    for (const e of [-1, 1]) {
      const x = e < 0 ? x0 - o : x1 + o, y = B.ridge - Math.abs(x - B.m) * PITCH, P = [[x, y, r1], [x, y, r0], [B.m, B.ridge, r0], [B.m, B.ridge, r1]];
      k.face(e < 0 ? [...P].reverse() : P, skin); k.face((e < 0 ? P : [...P].reverse()).map(([a, b, d]) => [a, b - 0.3, d]), timber);
      for (const z of [r0, r1]) k.bar([x, y - 0.14, z], [B.m, B.ridge - 0.14, z], 0.14, 0.34, timber);
      k.bar([x, y - 0.14, r0], [x, y - 0.14, r1], 0.14, 0.3, timber);
    }
    if (!B.open) { for (const [z, front] of [[z1, true], [z0, false]]) { gable(B, z, floor, front); const [a, b] = front ? [[x0, z], [x1, z]] : [[x1, z], [x0, z]]; wall(k, a, b, f, belt, pale); wall(k, a, b, belt, floor, concrete); } continue; }
    // the open end: the concrete under it, the gable of logs, the hall behind
    const front = B.open === 1, z = front ? z1 : z0, back = z - B.open * DEEP, head = Math.min(under(B, B.x0), under(B, B.x1)) - 0.05;
    const across = (q, y0, y1, m, out) => (out === front ? wall(k, [x0, q], [x1, q], y0, y1, m) : wall(k, [x1, q], [x0, q], y0, y1, m));
    across(z, f, floor, concrete, true); gable(B, z, head, front); gable(B, z - B.open * 0.12, head, !front); across(back, floor, B.ridge - 0.4, near ? lit : black, true);
    if (!near) continue;
    k.face((front ? [[x0, z], [x1, z], [x1, back], [x0, back]] : [[x1, z], [x0, z], [x0, back], [x1, back]]).map(([x, q]) => [x, floor + 0.02, q]), STEEL.grate);
    // (on from the glass: logs inside as well)
    for (const [x, e] of [[x0 + 0.1, 1], [x1 - 0.1, -1]]) { const a = Math.min(back, z - B.open * GLASS), b = Math.max(back, z - B.open * GLASS); if (e > 0) wall(k, [x, b], [x, a], floor, under(B, x), lit); else wall(k, [x, a], [x, b], floor, under(B, x), lit); }
    for (const x of [x0 + 0.12, front ? 0 : B.m, x1 - 0.12]) k.box(0.3, head - floor + 0.3, 0.3, x, (head + floor) / 2, z - B.open * 0.16, steel, { skip: 'tb' });
    k.box(x1 - x0, 0.3, 0.3, (x0 + x1) / 2, head, z - B.open * 0.16, steel);
    for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) { const X = B.m + x, y = under(B, X) - 0.1; k.bar([X, y - 0.1, z], [X, y - 0.1, z + B.open * 1.0], 0.2, 0.26, timber); k.bar([X, y - 1.0, z + B.open * 0.05], [X, y - 0.2, z + B.open * 0.85], 0.1, 0.12, timber); }
    // the cabins' way: to the Weissfluhjoch on the line's axis, to Schifer on that section's own
    const M = new Kit(); machinery(M, R, H, 0.4, DEEP + 0.5, blue, 2.4, 2 * R + 1.2);
    for (const q of [1.6, 7.4]) M.tube([[0, floor, q], [0, H + 0.9, q]], 0.42, blue, { sides: FINE ? 14 : 8 });
    for (const x of [-R, 0, R]) M.box(0.22, 0.07, 1.6, x, head - 0.3, 5, lamp);
    k.add(M, { x: front ? 0 : B.m, z: back, ry: front ? 0 : Math.PI });
    bullwheel(k, R - 0.1, H + 0.06, paint(0xe5a92a, 0.5, 0.15), back + B.open * 2.4);
    // the net before the edge
    for (const x of [x0 + 0.4, (x0 + x1) / 2, x1 - 0.4]) k.bar([x, floor - 0.25, z], [x, floor - 0.1, z + B.open * 2.6], 0.1, 0.12, STEEL.galv);
    for (const d of [0.9, 1.75, 2.6]) k.bar([x0, floor - 0.25 + d * 0.06, z + B.open * d], [x1, floor - 0.25 + d * 0.06, z + B.open * d], 0.05, 0.05, STEEL.galv);
  }
  if (!near) return k;
  // the name, white, on the gable to Schifer; over the lower way in the direction
  const n = NORTH, zn = n.z0 - 0.02; k.sign([[n.m + 2.5, 8.95, zn], [n.m - 2.5, 8.95, zn], [n.m - 2.5, 10.1, zn], [n.m + 2.5, 10.1, zn]], 'schifer', { ...log, k: 0 });
  // bands of windows over the floor
  const [wy, wh] = [floor + 0.95, 1.15];
  for (const B of [SOUTH, NORTH]) { const a = B.open === 1 ? B.z0 : B.z0 + GLASS, b = B.open === 1 ? B.z1 - GLASS : B.z1; windows(k, [B.x0, a], [B.x0, b], 0.08, 0.92, 4, 1.7, wh, wy); windows(k, [B.x1, b], [B.x1, a], 0.08, 0.92, 4, 1.7, wh, wy); }
  windows(k, [MID.x0, MID.z0], [MID.x0, MID.z1], 0.03, 0.97, 8, 1.8, wh, wy); windows(k, [MID.x1, MID.z1], [MID.x1, MID.z0], 0.03, 0.97, 8, 1.8, wh, wy);
  windows(k, [MID.x0, MID.z1], [SOUTH.x0, MID.z1], 0.06, 0.94, 3, 1.8, wh, wy); windows(k, [SOUTH.x1, MID.z1], [MID.x1, MID.z1], 0.08, 0.92, 2, 1.8, wh, wy);
  windows(k, [MID.x1, MID.z0], [NORTH.x1, MID.z0], 0.1, 0.9, 1, 1.9, wh, wy); windows(k, [NORTH.x0, MID.z0], [MID.x0, MID.z0], 0.06, 0.94, 3, 1.8, wh, wy);
  // the upright posts between the logs, the concrete ones and the dark ways between them below
  for (const [x, e] of [[MID.x0, -1], [MID.x1, 1]]) for (let i = 0; i <= 4; i++) {
    const z = MID.z0 + 0.15 + (i * (MID.z1 - MID.z0 - 0.3)) / 4, top = under(MID, x);
    k.box(0.14, top - floor, 0.26, x + e * 0.05, (top + floor) / 2, z, timber, { skip: 'tb' }); k.box(0.2, belt - f, 0.5, x + e * 0.06, (belt + f) / 2, z, concrete, { skip: 'tb' });
    if (i === 1 || i === 3) { const g = ground(x + e, z + 2.2); if (belt - g > 2.2) { k.box(0.06, 2.1, 2.6, x + e * 0.02, g + 1.05, z + 2.2, i === 1 ? black : larch); } }
  }
  // the stairs up to the cabins, one on either side, and the board with the hours
  for (const [x, z, e] of [[SOUTH.x1, 12.2, 1], [SOUTH.x0, 12.2, -1]]) {
    const g = ground(x + e * 4.6, z), st = Math.max(3, Math.round((floor - g) / 0.18)), L = st * 0.29;
    for (let i = 0; i < st; i++) k.box(0.3, 0.07, 1.7, x + e * (0.2 + L - i * 0.29), g + ((i + 0.8) * (floor - g)) / st, z, STEEL.grate);
    for (const q of [-0.9, 0.9]) { k.bar([x + e * (0.1 + L), g + 0.05, z + q], [x + e * 0.1, floor, z + q], 0.06, 0.24, STEEL.galv); rail(k, [x + e * (0.1 + L), g, z + q], [x + e * 0.1, floor, z + q]); }
    k.box(0.07, 2.15, 1.5, x + e * 0.03, floor + 1.08, z, panes); k.box(0.05, 2.3, 1.7, x + e * 0.015, floor + 1.12, z, steel);
  }
  return k;
}
function huetteTop(t, { H, R, ground, near }) {
  const k = new Kit(), brown = boards(0x6f5038), x0 = -5.6, x1 = 6.2, z0 = -17.5, z1 = 12.2, f = lowest(ground, x0, x1, z0, z1) - 0.9; // (width and roof after swissSURFACE3D)
  tramHall(k, { rise: riseOf(t), x0, x1, z0, z1, over: 2.4, yf: 14.4, yb: 8.4, floor: H - 8.2, f, side: brown, edge: paint(0x6f5038, 0.7), inner: paint(0x6a6e70, 0.8), beam: STEEL.galv, roof: snowed(0x4e4a48), R, H, near });
  if (near) { windows(k, [x0 - 0.05, z0], [x0 - 0.05, z1], 0.06, 0.45, 4, 1.4, 1.2, 5.2); windows(k, [x1 + 0.05, z1], [x1 + 0.05, z0], 0.55, 0.94, 4, 1.4, 1.2, 5.2); k.tube([[2, 9, -10], [2, 17, -10]], [0.09, 0.04], STEEL.white, { sides: 6 }); }
  return k;
}
function gipfelTop(t, { H, R, ground, near }) {
  const k = new Kit(), dark = boards(0x3d2f29), x0 = -8.3, x1 = 8.3, z0 = -13.8, z1 = 6.4, f = lowest(ground, x0, x1, z0, z1) - 0.9;
  tramHall(k, { rise: riseOf(t), x0, x1, z0, z1, over: 1.2, yf: 15.6, yb: 14.6, floor: H - 8.2, f, side: dark, edge: concrete, inner: paint(0x5d6062, 0.8), beam: STEEL.galv, roof: snowed(0x4e4a48), R, H, near });
  // the annex under its own roof, the masts
  const C = near ? 0 : 0.12, a = x1, b = 14.5, zb = -13.6, zf = -4, wf = Math.max(-9, lowest(ground, a, b, zb, zf) - 0.8), grey = near ? boards(0x8d8f90) : paint(0x8d8f90, 0.7);
  for (const [p, q] of [[[b - C, zb + C], [a, zb + C]], [[a, zf - C], [b - C, zf - C]], [[b - C, zf - C], [b - C, zb + C]]]) wall(k, p, q, wf, 7.5, grey);
  k.box(b - a + 0.8 - C, 0.35, zf - zb + 1 - C, (a + b) / 2, 7.65 - C, (zb + zf) / 2, near ? snowed(0x3d3a38) : paint(0x9b9a98, 0.8));
  if (near) {
    windows(k, [b, zf], [b, zb], 0.1, 0.9, 3, 1.3, 1.1, 4.6); windows(k, [a, zf], [b, zf], 0.15, 0.85, 2, 1.3, 1.1, 4.6);
    for (const [x, z, h] of [[-5, -9, 9], [4, -11, 12], [6.5, -6, 7]]) { k.tube([[x, 14.5, z], [x, 15 + h, z]], [0.1, 0.03], STEEL.white, { sides: 6 }); k.bar([x - 0.6, 15 + h * 0.7, z], [x + 0.6, 15 + h * 0.7, z], 0.05, 0.05, STEEL.white); }
  }
  return k;
}

// --- The T-bar below the Strelaberg ----------------------------------------------------------------------------------------------
/**
 * The drive hall of the T-bar to the Strelapass, the ticket house before it. Outlines from the survey, heights from
 * swissSURFACE3D (2020: the roofs at 562.7 to 561.4 and 559.5 to 559.0, on ground from 556.2 down to 554.3); the look after
 * two photographs of a trip report on alpinforum.com (11 February 2012) and SWISSIMAGE: weathered upright boards under a
 * roof that falls to the valley and leans out over the open mouth on struts, the green wheel and the green beam with its
 * rollers in the mouth between concrete posts; the ticket house rendered white under a rusty tin roof, the counter's
 * window under a board, pink lettering sprayed beside it (here a word of the game's own).
 */
function strelabergValley(t, { H, R, ground, near }) {
  const k = new Kit(), c = near ? 0 : 0.1, grey = near ? boards(0x6b5138) : paint(0x5c4632, 0.9), dim = paint(0x33281e, 0.95), frame = paint(0x3f7a4a, 0.5, 0.2);
  // the hall
  const x0 = -2.92, x1 = 3.85, z0 = -2.95, z1 = 6.65, over = 0.95;
  const top = (z) => 6.25 + ((z - z0) / (z1 - z0)) * 1.2 - c, f = lowest(ground, x0, x1, z0, z1) - 0.8, a = -R - 0.75, b = R + 0.75, head = H + 0.35;
  const side = (x, za, zb, m, flip) => { const P = [[x, f, za], [x, f, zb], [x, top(zb), zb], [x, top(za), za]]; k.face(flip ? [...P].reverse() : P, m, (flip ? [...P].reverse() : P).map(([, y, z]) => [z, y / 10])); };
  side(x0 + c, z0 + c, z1 - c, grey, false); side(x1 - c, z0 + c, z1 - c, grey, true);
  wall(k, [x1 - c, z0 + c], [x0 + c, z0 + c], f, top(z0), grey);
  for (const [p, q, lo] of [[x0 + c, a, f], [b, x1 - c, f], [a, b, head]]) wall(k, [p, z1 - c], [q, z1 - c], lo, top(z1), grey);
  const roof = near ? snowed(0x57524e) : paint(0x8f8d8a, 0.8), r0 = z0 - 0.35, r1 = z1 + over, e0 = x0 - 0.4 + c, e1 = x1 + 0.4 - c, T = 0.24;
  const slab = (m, y, up) => { const P = [[e0, top(r0) + y, r0], [e0, top(r1) + y, r1], [e1, top(r1) + y, r1], [e1, top(r0) + y, r0]]; k.face(up ? P : [...P].reverse(), m); };
  slab(roof, T, true); slab(dim, 0, false);
  for (const [p, q] of [[[e0, r0], [e0, r1]], [[e0, r1], [e1, r1]], [[e1, r1], [e1, r0]], [[e1, r0], [e0, r0]]]) k.face([[p[0], top(p[1]), p[1]], [q[0], top(q[1]), q[1]], [q[0], top(q[1]) + T, q[1]], [p[0], top(p[1]) + T, p[1]]], dim);
  // the ticket house
  const Q = STRELABERG.tickets, mx = Q.reduce((s, p) => s + p[0], 0) / 4, mz = Q.reduce((s, p) => s + p[1], 0) / 4, P = Q.map(([x, z]) => { const l = Math.hypot(x - mx, z - mz); return [x + ((mx - x) / l) * c * 1.4, z + ((mz - z) / l) * c * 1.4]; });
  const white = paint(0xd9d4c4, 0.92), rust = near ? { ...snowed(0x8d5638) } : paint(0x96694f, 0.85), low = Math.min(...Q.map(([x, z]) => ground(x, z))) - 0.8;
  const lid = (z) => 3.62 + ((z - 0.45) / 11.56) * 0.5 - c; // (falling to the valley)
  for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; k.face([[p[0], low, p[1]], [q[0], low, q[1]], [q[0], lid(q[1]), q[1]], [p[0], lid(p[1]), p[1]]], white); }
  // (its tin roof: a hand out over the wall uphill, more than a metre downhill)
  const long = [Q[2][0] - Q[1][0], Q[2][1] - Q[1][1]], L = Math.hypot(...long), u = [long[0] / L, long[1] / L], n = [u[1], -u[0]], out = (p, s, o) => [p[0] + u[0] * s + n[0] * o, p[1] + u[1] * s + n[1] * o];
  const E = [out(Q[0], -0.35 + c, 1.15 - c), out(Q[1], -0.35 + c, -0.4 + c), out(Q[2], 0.4 - c, -0.4 + c), out(Q[3], 0.4 - c, 1.15 - c)], y = (p) => lid(p[1]);
  k.face(E.map((p) => [p[0], y(p) + 0.2, p[1]]), rust); k.face([...E].reverse().map((p) => [p[0], y(p), p[1]]), dim);
  for (let i = 0; i < 4; i++) { const p = E[i], q = E[(i + 1) % 4]; k.face([[p[0], y(p), p[1]], [q[0], y(q), q[1]], [q[0], y(q) + 0.2, q[1]], [p[0], y(p) + 0.2, p[1]]], near ? paint(0xb9b6ae, 0.7) : dim); }
  // the shed of boards by the chair lift's top: 4 m high under a rusty roof that falls to the valley
  {
    const S = STRELABERG.shed, m = [0, 1].map((i) => S.reduce((s, p) => s + p[i], 0) / 4), grow = (p, o) => { const l = Math.hypot(p[0] - m[0], p[1] - m[1]); return [p[0] + ((p[0] - m[0]) / l) * o, p[1] + ((p[1] - m[1]) / l) * o]; };
    const y = ([, z]) => 10.3 + ((z - 42.42) / 7.78) * 0.6 - c, lo = Math.min(...S.map(([x, z]) => ground(x, z))) - 0.6;
    for (let i = 0; i < 4; i++) { const p = grow(S[i], -c), q = grow(S[(i + 1) % 4], -c), l = Math.hypot(q[0] - p[0], q[1] - p[1]); k.face([[q[0], lo, q[1]], [p[0], lo, p[1]], [p[0], y(p), p[1]], [q[0], y(q), q[1]]].reverse(), grey, [[l, 0], [0, 0], [0, 1], [l, 1]].reverse()); }
    const e = S.map((p) => grow(p, 0.45 - c));
    k.face(e.map((p) => [p[0], y(p) + 0.16, p[1]]), rust); k.face([...e].reverse().map((p) => [p[0], y(p), p[1]]), dim);
    for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4]; k.face([[p[0], y(p), p[1]], [q[0], y(q), q[1]], [q[0], y(q) + 0.16, q[1]], [p[0], y(p) + 0.16, p[1]]], dim); }
  }
  // (from afar the dark lies at the back of the hall: the far shape stays inside the near one and would close its mouth)
  if (!near) { k.face([[x0 + c, f, z0 + 0.3], [x1 - c, f, z0 + 0.3], [x1 - c, 6, z0 + 0.3], [x0 + c, 6, z0 + 0.3]], black); return k; }

  // in the mouth: concrete posts, the boards hanging down from the lintel, the hall's inside in the dark, the floor
  const g1 = Math.min(ground(a, z1), ground(b, z1));
  for (const x of [a, b]) k.box(0.45, head - f, 0.5, x, (head + f) / 2, z1 - 0.2, concrete);
  for (let i = 0; i < 9; i++) { const w = (b - a - 0.5) / 9, x = a + 0.25 + (i + 0.5) * w, d = 0.35 + 0.5 * Math.abs(Math.sin(i * 1.3)); k.box(w - 0.02, d, 0.05, x, head - d / 2 + 0.1, z1 + 0.02, grey); }
  const X0 = x0 + 0.12, X1 = x1 - 0.12, Z0 = z0 + 0.12, Z1 = z1 - 0.05, inner = paint(0x6a5540, 0.95, 0, KIND.LITSHEET);
  wall(k, [X0, Z1], [X0, Z0], f, 6.2, inner); wall(k, [X1, Z0], [X1, Z1], f, 6.2, inner); wall(k, [X0, Z0 + 0.25], [X1, Z0 + 0.25], f, 6.2, inner);
  k.face([[X0, g1 + 0.06, Z1], [X1, g1 + 0.06, Z1], [X1, ground(0, z0) + 0.35, Z0], [X0, ground(0, z0) + 0.35, Z0]], concrete);
  for (const x of [X0 + 0.1, X1 - 0.1]) for (const [p, q] of [[Z0 + 0.3, 1.6], [4.6, 1.9]]) k.bar([x, 0.4, p], [x, 5.8, q], 0.12, 0.16, umber); // (the braces)
  // the drive: the wheel and its frame, the motor over it, the oil drum, the red bars on their hook
  bullwheel(k, R, H, frame);
  for (const e of [-1, 1]) { k.box(0.24, H + 1.2 - 0.2, 0.24, e * (R + 0.35), (H + 1.2) / 2 + 0.1, -0.6, frame); k.bar([e * (R + 0.35), 0.4, -0.6], [e * (R + 0.35), H + 0.6, 2.2], 0.1, 0.1, frame); }
  k.box(2 * R + 1, 0.28, 0.3, 0, H + 1.1, -0.6, frame); k.bar([0, H + 1.05, -0.8], [0, H + 1.05, 2.4], 0.2, 0.28, frame, { caps: true }); k.box(0.8, 0.55, 0.9, 0, H + 1.45, 0.2, paint(0x2f3438, 0.5, 0.3));
  k.drum([X1 - 0.55, 0.95, 4.2], [[-0.44, 0.01], [-0.44, 0.29], [0.44, 0.29], [0.44, 0.01]], paint(0xb02a24, 0.5, 0.2), { axis: 'y', seg: FINE ? 14 : 8 });
  for (let i = 0; i < 5; i++) k.bar([X1 - 0.12, 1.9, 1.2 + i * 0.13], [X1 - 0.12, 3.1, 1.2 + i * 0.13], 0.05, 0.05, paint(0xc8352c, 0.6));
  k.box(1.2, 0.07, 0.2, 0, 5.75, 4.4, lamp);
  // the beam across the mouth with the rollers the ropes run out over; the roof's struts and the tube under its edge
  k.box(2 * R + 2.3, 0.42, 0.34, 0, H + 0.62, z1 + 0.42, frame);
  for (const e of [-1, 1]) {
    k.box(0.34, 0.95, 0.4, e * (R + 0.95), H + 0.35, z1 + 0.42, frame);
    for (let i = 0; i < 3; i++) k.wheel([e * R, H + 0.2, z1 + 0.05 + i * 0.4], 0.06, 0.18, STEEL.rubber, { seg: FINE ? 12 : 7, side: STEEL.rim });
    k.bar([e * R, H + 0.42, z1 + 0.05], [e * R, H + 0.42, z1 + 0.9], 0.08, 0.12, frame);
  }
  for (const x of [x0 + 0.3, (x0 + x1) / 2, x1 - 0.3]) k.bar([x, top(z1) - 1.3, z1 + 0.03], [x, top(r1) - 0.08, r1 - 0.15], 0.12, 0.14, umber);
  k.box(x1 - x0 + 0.6, 0.16, 0.14, (x0 + x1) / 2, top(r1) - 0.1, r1 - 0.15, umber);

  // the ticket house: the counter's front to the south-west, the door and a shutter uphill
  const wallAt = (p, q, s0, s1, y0, y1, o) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, X = (s, v) => [p[0] + ux * s - uz * o, v, p[1] + uz * s + ux * o]; return [X(s0, y0), X(s1, y0), X(s1, y1), X(s0, y1)]; };
  const [, B, C, D] = Q, gC = ground(...C), gB = ground(...B);
  const at = (s0, s1, y0, y1, m, o = 0.05) => k.face(wallAt(C, D, s0, s1, y0, y1, o), m);
  at(0.75, 2.05, gC + 0.95, gC + 1.75, paint(0x5b5a55, 0.8), 0.03); at(0.85, 1.95, gC + 1.02, gC + 1.7, paint(0x20262a, 0.2, 0.2), 0.06);
  k.bar([...wallAt(C, D, 0.65, 0, gC + 0.9, 0, 0.14)[0]], [...wallAt(C, D, 2.15, 0, gC + 0.9, 0, 0.14)[0]], 0.28, 0.05, umber, { caps: true });
  at(0.1, 0.62, gC + 0.85, gC + 1.65, STEEL.white, 0.05); // (the timetable)
  at(0.75, 3.35, gC + 2.05, gC + 2.68, paint(0xd8dcda, 0.6), 0.07); at(1.45, 2.75, gC + 2.09, gC + 2.64, paint(0xe6d483, 0.6), 0.09);
  k.sign(wallAt(C, D, 1.5, 2.7, gC + 2.16, gC + 2.57, 0.1), 'strelaberg', paint(0xe6d483, 0.6), { lift: 0.01 });
  k.drum([...wallAt(C, D, 3.06, 0, gC + 2.36, 0, 0.1)[0]], [[-0.2, 0.001], [0.2, 0.001]], STEEL.white, { seg: 4 });
  k.sign(wallAt(C, D, 2.45, 5.85, gC + 0.1, gC + 1.63, 0.04), 'sprayed', { ...white, k: 0 }, { lift: 0.01 });
  k.face(wallAt(B, C, 8.6, 9.5, gC + 0.02, gC + 2.0, 0.05), paint(0x5a4030, 0.85)); k.face(wallAt(B, C, 2.2, 3.4, gB + 1.0, gB + 1.9, 0.05), paint(0x4e463c, 0.85));
  k.tube([[...wallAt(C, D, 0.2, 0, lid(C[1]), 0, -0.5)[0]], [...wallAt(C, D, 0.2, 0, lid(C[1]) + 2.6, 0, -0.5)[0]]], 0.02, STEEL.galv, { sides: 5 });
  return k;
}
