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
// white gabled valley station, the Gipfelbahn's on the Weissfluhgipfel; and the drive hall of the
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
  'Schiferbahn 2|valley': { osm: 'w25708829', build: schiferValley },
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
function rinerhornValley(t, { H, R, ground, near }) {
  const k = new Kit(), c = near ? 0 : 0.12, x0 = -13.8 + c, x1 = 18.6 - c, z0 = -20.8 + c, z1 = 12.2 - c, f = lowest(ground, x0, x1, z0, z1) - 0.8, belt = 2.8, eave = 10.6, ridge = 16.4;
  const wood = near ? redBrown : paint(0x7c4628, 0.85), foot = concrete, W0 = -R - 2, W1 = R + 2, sill = H - 4.55, head = H + 1.75;
  // the long sides and the back gable: concrete below, boards above
  for (const [a, b] of [[[x0, z0], [x0, z1]], [[x1, z1], [x1, z0]], [[x1, z0], [x0, z0]]]) { wall(k, a, b, f, belt, foot); wall(k, a, b, belt, eave, wood); }
  // the gable to the slope, the cabins' mouth in it
  for (const [a, b, y0, y1, m] of [[x0, W0, f, belt, foot], [W1, x1, f, belt, foot], [x0, W0, belt, eave, wood], [W1, x1, belt, eave, wood], [W0, W1, f, sill, foot], [W0, W1, head, eave, wood]]) wall(k, [a, z1], [b, z1], y0, y1, m);
  saddle(k, x0, x1, z0, z1, eave, ridge, 1.5 - c, near ? snowed(0x6e6257) : paint(0x9b9a98, 0.8), wood, { near });
  if (!near) { k.face([[W0, sill, z1 - 13.2], [W1, sill, z1 - 13.2], [W1, head, z1 - 13.2], [W0, head, z1 - 13.2]], black); return k; }
  k.bar([x0 - 0.02, belt, z0], [x0 - 0.02, belt, z1], 0.1, 0.22, timber); k.bar([x1 + 0.02, belt, z0], [x1 + 0.02, belt, z1], 0.1, 0.22, timber);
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
  for (const [a, b] of [[[x0, z0], [x0, z1]], [[x1, z1], [x1, z0]]]) {
    windows(k, a, b, 0.04, 0.96, 9, 1.0, 1.0, 0.9); windows(k, a, b, 0.06, 0.3, 2, 1.5, 1.3, 4.6); windows(k, a, b, 0.06, 0.3, 2, 1.5, 1.3, 7.6);
    windows(k, a, b, 0.36, 0.94, 6, 2.2, 5.8, 3.9);
  }
  windows(k, [x1, z0], [x0, z0], 0.3, 0.92, 4, 1.2, 1.1, 6.6);
  // the back gable to the road: the name in orange, the mountain's line in white and orange under it, the doors
  const y = 9.6, z = z0 - 0.05, X = (s) => x1 - s; // (s metres from the left as one reads it)
  k.sign([[X(12.5), y, z], [X(22.5), y, z], [X(22.5), y + 2.7, z], [X(12.5), y + 2.7, z]], 'rinerhornHouse', { ...redBrown, k: 0 });
  const line = [[3.2, 8.4], [6.2, 10.9], [10.4, 8.0], [25, 8.0]];
  for (const [o, m] of [[0, paint(0xf0a02c, 0.6)], [-0.42, STEEL.white]]) for (let i = 1; i < line.length; i++) k.bar([X(line[i - 1][0]), line[i - 1][1] + o, z], [X(line[i][0]), line[i][1] + o, z], 0.05, 0.36, m);
  for (const s of [5, 9]) k.box(2.4, 2.6, 0.12, X(s), Math.max(ground(X(s), z0), f) + 1.3, z0, paint(0xb5531f, 0.8));
  k.box(5, 0.16, 1.8, X(20), 3 + Math.max(ground(X(20), z0), f), z0 - 0.9, snowed(0x54595d)); k.box(3.2, 2.5, 0.1, X(20), 1.3 + Math.max(ground(X(20), z0), f), z0 - 0.02, panes);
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
/** The Schifer's: a low white gabled house with the gondolas' dark mouth and its name on the gable, a pale edge along its
 * roof; the broad house behind it, white with boards in its gables, a third one across its back (two pictures, 2019 and after) */
function schiferValley(t, { H, R, ground, near }) {
  const k = new Kit(), c = near ? 0 : 0.12, white = paint(0xe6e3da, 0.92), roof = near ? snowed(0x6a5a4c) : paint(0x96928d, 0.8), wood = near ? umber : paint(0x5a3626, 0.85), pale = paint(0xb9cdd6, 0.7);
  const f = lowest(ground, -14.3, 9, -26, 25) - 0.8, x0 = -6.1 + c, x1 = 3.2 - c, z1 = 25 - c, zb = 8.6, eave = 8, ridge = 11.1, a = -R - 1.5, b = Math.min(x1 - 0.3, R + 1.4), floor = H - 4.6, head = H + 1.15;
  // the broad house and the one behind it
  for (const [p0, p1, q0, q1, e, r] of [[-14.3, 9.1, -8.6, 8.9, 7.1, 11.7], [-8.9, 5.9, -25.8, -8.6, 7.5, 10.7]]) {
    const X0 = p0 + c, X1 = p1 - c, Z0 = q0 + c, Z1 = q1 - c;
    for (const [p, q] of [[[X0, Z0], [X0, Z1]], [[X1, Z1], [X1, Z0]], [[X1, Z0], [X0, Z0]], [[X0, Z1], [X1, Z1]]]) wall(k, p, q, f, e, white);
    saddle(k, X0, X1, Z0, Z1, e, r, 1.1 - c, roof, wood, { near });
    if (near) {
      windows(k, [X0, Z0], [X0, Z1], 0.06, 0.94, Math.round((Z1 - Z0) / 3.1), 1.15, 1.3, 1.1); windows(k, [X1, Z1], [X1, Z0], 0.06, 0.94, Math.round((Z1 - Z0) / 3.1), 1.15, 1.3, 1.1);
      windows(k, [X0, Z0], [X0, Z1], 0.06, 0.94, Math.round((Z1 - Z0) / 3.1), 1.15, 1.3, 4.1); windows(k, [X1, Z1], [X1, Z0], 0.06, 0.94, Math.round((Z1 - Z0) / 3.1), 1.15, 1.3, 4.1);
      windows(k, [X0, Z1], [X1, Z1], 0.05, 0.32, 2, 1.15, 1.3, 4.1); windows(k, [X0, Z1], [X1, Z1], 0.82, 0.97, 1, 1.15, 1.3, 4.1); windows(k, [X1, Z0], [X0, Z0], 0.08, 0.92, 5, 1.15, 1.3, 4.1); windows(k, [X0, Z1], [X1, Z1], 0.3, 0.7, 3, 1.1, 1.1, e + 0.5);
    }
  }
  // the gondolas' hall
  wall(k, [x0, zb], [x0, z1], f, eave, white); wall(k, [x1, z1], [x1, zb], f, eave, white);
  for (const [p, q, y0, y1] of [[x0, a, f, eave], [b, x1, f, eave], [a, b, f, floor], [a, b, head, eave]]) wall(k, [p, z1], [q, z1], y0, y1, white);
  saddle(k, x0, x1, zb - 0.6, z1, eave, ridge, 1.1 - c, roof, white, { near });
  const d = 8;
  if (!near) { k.face([[a, floor, z1 - d], [b, floor, z1 - d], [b, head, z1 - d], [a, head, z1 - d]], black); return k; }
  for (const e of [-1, 1]) { const m = (x0 + x1) / 2, w = (x1 - x0) / 2 + 1.1, y = eave - ((ridge - eave) * 1.1) / ((x1 - x0) / 2); k.bar([m + e * w, y + 0.06, z1 + 1.16], [m, ridge + 0.06, z1 + 1.16], 0.1, 0.42, pale); }
  k.sign([[-4.2, eave + 0.25, z1 + 0.02], [1.3, eave + 0.25, z1 + 0.02], [1.3, eave + 1.1, z1 + 0.02], [-4.2, eave + 1.1, z1 + 0.02]], 'schifer', white);
  k.face([[a, floor, z1], [b, floor, z1], [b, floor, z1 - d], [a, floor, z1 - d]], STEEL.grate);
  k.face([[a, floor, z1 - d], [b, floor, z1 - d], [b, head + 0.5, z1 - d], [a, head + 0.5, z1 - d]], black);
  const dim = paint(0x8d8a82, 0.9, 0, KIND.LIT), blue = paint(0x2c5c9c, 0.5, 0.2);
  wall(k, [a, z1], [a, z1 - d], floor, head, dim); wall(k, [b, z1 - d], [b, z1], floor, head, dim);
  k.face([[a, head, z1 - d], [b, head, z1 - d], [b, head, z1], [a, head, z1]], paint(0x55524c, 0.9));
  machinery(k, R, H, z1 - d + 0.4, z1 + 0.6, blue, z1 - d + 2.6, 2 * R - 0.3);
  for (const x of [-R, 0, R]) k.box(0.22, 0.07, 1.6, x, head - 0.08, z1 - 3, lamp);
  rail(k, [-R + 1.2, floor, z1 - 0.1], [R - 1.2, floor, z1 - 0.1]);
  // the lit window beside the mouth, a flight of steps down from the platform
  for (let i = 0; i < 6; i++) k.box(1.6, 0.1, 0.34, a + 0.9, floor - 0.05 - i * 0.36, z1 + 0.25 + i * 0.34, STEEL.grate);
  windows(k, [x0, zb], [x0, z1], 0.1, 0.9, 4, 1.2, 1.3, 4.1); windows(k, [x1, z1], [x1, zb], 0.1, 0.9, 4, 1.2, 1.3, 4.1);
  return k;
}
function huetteTop(t, { H, R, ground, near }) {
  const k = new Kit(), brown = boards(0x6f5038), x0 = -7.3, x1 = 7.3, z0 = -17.5, z1 = 12.2, f = lowest(ground, x0, x1, z0, z1) - 0.9;
  tramHall(k, { rise: riseOf(t), x0, x1, z0, z1, over: 2.4, yf: 15.4, yb: 12.2, floor: H - 8.2, f, side: brown, edge: paint(0x6f5038, 0.7), inner: paint(0x6a6e70, 0.8), beam: STEEL.galv, roof: snowed(0x4e4a48), R, H, near });
  if (near) { windows(k, [x0 - 0.05, z0], [x0 - 0.05, z1], 0.06, 0.45, 4, 1.4, 1.2, 5.2); windows(k, [x1 + 0.05, z1], [x1 + 0.05, z0], 0.55, 0.94, 4, 1.4, 1.2, 5.2); k.tube([[2, 13, -10], [2, 21, -10]], [0.09, 0.04], STEEL.white, { sides: 6 }); }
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
