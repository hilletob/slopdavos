// The Jakobshorn's summit station (2590 m; js/jakobshorn-berg.js): the top station of the Jakobshornbahn's second
// section (the aerial tramway's cabin hall) and the summit restaurant beside it. Pure data and frame maths, shared by
// the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1757/985, batches 1, 2 and 3): the roofs' outlines and heights below are its flat
// roofs, each a prism down to the ground; their heights are swissSURFACE3D's (2020: 3.3 m lower than those bodies, the
// north wing 8.6 m), in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). Batch 3
// is the cabin hall (OpenStreetMap w1530502373), its roof falling towards the ropes' open end in the north-west; batches
// 1 and 2 the restaurant (w328492013): the main block with the rounded drum at its south-west end (roof 1022.8), the
// upper block east of it (1024.8) with the tower's head on it (1027.2), the low north wing (1010.7: the rest of its outline
// is the slope) and the east wing (1015.3). The restaurant's ring round the drum stands 3.5 m out (its roof at 1009.9).
// The ground falls from the summit in the east to the north-west and the south-west: 1010 at the east wing, 1001 under
// the drum, 1000 under the hall's open end. The look after photographs: the whole station from below in the south-west
// (Wikimedia Commons: the hall a box in rust-brown sheet on pink legs, open to the ropes; the drum in pink and cream with
// a ring of restaurant windows on its plinth, two storeys of small windows, a pink band, a glazed top storey and a pink
// parapet with a sawtooth frieze; the masts on the roof) and the south-east front (Panoramio: the glazed storey and the
// black panels with the name over the middle, the pink upper block, the cream east wing, the stone retaining wall with
// its timber rail).
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// --- The ropes: the Jakobshornbahn Sektion 2's last span (js/bergbahnen-data.js), the cabins' lanes ---------------------
// (js/bergbahnen.js: a cable car's two track ropes 10 m apart, a cabin under each; the Jakobshorn's 60-person cabin 3.0 m
// wide and 5.6 m long, its roof 4.6 m and its floor 7.2 m under the rope; the node a 'housed' end, the portal drawn by
// js/bergbahnen.js on the hall's open end 7.09 m out along the rope: LIFT_PORTALS)
export const ROPE = {
  node: { x: 1522.9, z: 2538.5, y: 1013.7, ground: 1002.7 },
  prev: { x: 1401.2, z: 2393.1, y: 945.6 },
  gauge: 10, sag: 0.035, portal: 7.09,
  cabin: { w: 3.0, l: 5.6, top: 4.6, floor: 7.2 }
};
const SPAN = Math.hypot(ROPE.prev.x - ROPE.node.x, ROPE.prev.z - ROPE.node.z);
/** The rope's direction from the node out towards the valley (world x, z, unit) */
export const ROPE_DIR = [(ROPE.prev.x - ROPE.node.x) / SPAN, (ROPE.prev.z - ROPE.node.z) / SPAN];
/** The rope's height `d` m out from the node (the chord less the sag; inside the hall, d < 0, the chord's slope) */
export function ropeY(d) {
  const f = d / SPAN;
  return ROPE.node.y + (ROPE.prev.y - ROPE.node.y) * f - (d > 0 ? 4 * ROPE.sag * SPAN * f * (1 - f) : 0);
}
/**
 * Whether the world point (x, y, z) lies in a cabin's way: within either lane (the track 5 m each side of the axis,
 * half the cabin's width and `margin` each side of it), between the cabin's floor and the rope (and `margin`), from
 * `from` m out along the rope (negative: past the node into the hall) to `to`
 */
export function inLane(x, y, z, { from = -ROPE.cabin.l / 2 - 0.2, to = 30, margin = 0.1 } = {}) {
  const rx = x - ROPE.node.x, rz = z - ROPE.node.z;
  const d = rx * ROPE_DIR[0] + rz * ROPE_DIR[1], across = rx * -ROPE_DIR[1] + rz * ROPE_DIR[0];
  if (d < from || d > to) return false;
  if (Math.abs(Math.abs(across) - ROPE.gauge / 2) > ROPE.cabin.w / 2 + margin) return false;
  const r = ropeY(d);
  return y > r - ROPE.cabin.floor - margin && y < r + margin;
}

// --- The cabin hall ------------------------------------------------------------------------------------------------------
// Its own frame: dp metres from the open end's wall into the hall (towards the south-east, against the rope), x across
// (towards the north-east). The hall's walls run along it: the north-east one where the survey has it (6.65 m from the
// axis), the south-west one moved 1.2 m out from the survey's (5.75 m), so the game's cabins, 10 m apart, run in clear
// of it (the real hall holds two cabins closer together)
const E = [-ROPE_DIR[0], -ROPE_DIR[1]], ACROSS = [E[1], -E[0]];
const P0 = [ROPE.node.x + ROPE_DIR[0] * ROPE.portal, ROPE.node.z + ROPE_DIR[1] * ROPE.portal];
export const HALL = {
  osm: 'w1530502373',
  e: E, across: ACROSS, p0: P0,
  sw: -6.95, ne: 6.65,
  // the roof: 1014.9 at the eave 1.1 m out over the open end, rising to 1017.3 at 6 m in and flat from there
  eave: 1.1, low: 1014.9, top: 1017.3, break: 6.0,
  clad: 1005.6, slab: 1005.2, // the sheet from the slab under the cabins' floor up; under it the pink legs
  // the legs (dp) along the south-west and the north-east wall
  legs: { sw: [0.5, 4.3, 8.1, 11.0], ne: [0.5, 4.8, 9.1] },
  // the platform between the two lanes, at the cabins' floor; the steel frames across the hall (dp)
  platform: { x: 3.2, from: 3.0, to: 11.0, top: 1006.3 },
  frames: [2.0, 6.0, 10.0]
};
/** The world point at (dp, x) of the hall's frame */
export const hallWorld = (dp, x) => [P0[0] + E[0] * dp + ACROSS[0] * x, P0[1] + E[1] * dp + ACROSS[1] * x];
/** The hall's frame coordinates { dp, x } of a world point */
export function hallLocal(X, Z) {
  const rx = X - P0[0], rz = Z - P0[1];
  return { dp: rx * E[0] + rz * E[1], x: rx * ACROSS[0] + rz * ACROSS[1] };
}
/** The hall's roof over a world point */
export function hallTop(X, Z) {
  const { dp } = hallLocal(X, Z);
  return Math.min(HALL.top, HALL.low + ((dp + HALL.eave) * (HALL.top - HALL.low)) / (HALL.break + HALL.eave));
}
// The hall's outline at the ground: the open end, the north-east wall up to the north wing (batch 2), along the north
// wing's west wall and the main block's north side, the moved south-west wall back to the open end (a point where the
// roof's slope ends on each side wall)
export const HALL_RING = (() => {
  const S4 = [1523.6, 2545.2], W = [1520.7, 2548.2]; // the main block's north corner and its north-west edge
  // where the moved south-west wall meets the main block's north-west edge
  const a = hallLocal(...S4), b = hallLocal(...W), t = (HALL.sw - a.x) / (b.x - a.x);
  const corner = hallWorld(a.dp + (b.dp - a.dp) * t, HALL.sw);
  return [hallWorld(0, HALL.sw), hallWorld(0, HALL.ne), hallWorld(HALL.break, HALL.ne + 0.01), [1529.7, 2536.2], [1534.3, 2541.5], [1532.4, 2542.0], [1528.4, 2543.4], S4,
    corner, hallWorld(HALL.break, HALL.sw)];
})();
/** Whether the edge a → b is the hall's open end (both its points at dp ≈ 0) */
export const isOpenEnd = (a, b) => Math.abs(hallLocal(...a).dp) < 0.05 && Math.abs(hallLocal(...b).dp) < 0.05;

// --- The restaurant's volumes ------------------------------------------------------------------------------------------
export const JAKOBSHORN_BERG = {
  // swissBUILDINGS3D's three buildings (their centres): left out of the streamed tiles
  exclude: [{ x: 1523.9, z: 2537.3, r: 3 }, { x: 1541, z: 2538.5, r: 3 }, { x: 1537.9, z: 2551.2, r: 3 }],
  osm: 'w328492013',
  storey: 3.1,
  base: 996, // how far down the walls reach (under the hall's open end the ground lies at 1000)
  parts: [
    // the main block: the drum at its south-west end, the hall against its north side, the upper block east of it
    { id: 'main', top: 1022.8, scheme: 'main',
      ring: [[1519.2, 2551.8], [1520.0, 2555.8], [1521.7, 2558.5], [1523.9, 2560.4], [1527.1, 2561.5], [1530.0, 2561.4], [1533.5, 2560.1], [1535.4, 2563.1],
        [1541.6, 2557.5], [1531.3, 2542.8], [1532.6, 2542.2], [1532.4, 2542.0], [1528.4, 2543.4], [1523.6, 2545.2], [1520.7, 2548.2]] },
    { id: 'upper', top: 1024.8, scheme: 'upper',
      ring: [[1544.6, 2540.2], [1547.8, 2541.9], [1549.3, 2544.4], [1549.7, 2548.5], [1542.1, 2558.3], [1531.3, 2542.8], [1536.1, 2540.7], [1539.9, 2539.6]] },
    // the tower's head on the upper block, flush with its south-east wall (`foot`: where its walls begin)
    { id: 'head', top: 1027.2, foot: 1024.8, scheme: 'head',
      ring: [[1549.7, 2548.5], [1546.39, 2552.77], [1541.3, 2549.3], [1539.4, 2545.2], [1541.6, 2541.6], [1545.5, 2542.0], [1548.2, 2543.9]] },
    // the north wing (batch 2)
    { id: 'north', top: 1010.7, scheme: 'north',
      ring: [[1539.9, 2539.6], [1544.6, 2540.2], [1543.2, 2536.7], [1541.3, 2531.8], [1529.7, 2536.2], [1534.0, 2541.2], [1534.3, 2541.5], [1536.1, 2540.7]] },
    { id: 'east', top: 1015.3, scheme: 'east',
      ring: [[1545.2, 2554.3], [1551.2, 2555.1], [1554.0, 2555.0], [1555.4, 2553.0], [1556.6, 2545.1], [1557.4, 2541.5], [1553.4, 2541.5], [1553.0, 2545.0], [1549.3, 2544.9], [1549.7, 2548.5]] }
  ],
  // The walls' bands from the foot up, [kind, y0, y1, tone] (kind: closed, windows (a storey of the floors' grid),
  // frieze (the sawtooth: pink teeth hanging from the band above onto `tone`), glass (a ribbon of windows, `tone` its
  // frames)); `line` a floor's top of the windows' grid. The drum after the south-west photograph: the pink plinth,
  // the restaurant's floor (its ring of windows out before the drum: `bulge`), two storeys of small windows in cream,
  // the pink band with the frieze, the glazed top storey, the parapet with the frieze again
  schemes: {
    main: { line: 1015.8, bands: [['closed', 996, 1006.5, 'pink'], ['windows', 1006.5, 1009.6, 'cream'], ['windows', 1009.6, 1012.7, 'cream'], ['windows', 1012.7, 1015.8, 'cream'],
      ['frieze', 1015.8, 1016.6, 'cream'], ['closed', 1016.6, 1017.6, 'pink'], ['glass', 1017.6, 1020.7, 'white'], ['closed', 1020.7, 1021.1, 'cream'],
      ['frieze', 1021.1, 1021.9, 'cream'], ['closed', 1021.9, 1022.8, 'pink']] },
    // the upper block: the same floors up to the band, two storeys in pale pink over it, the frieze under its roof
    upper: { line: 1022.0, bands: [['closed', 996, 1006.5, 'pink'], ['windows', 1006.5, 1009.6, 'cream'], ['windows', 1009.6, 1012.7, 'cream'], ['windows', 1012.7, 1015.8, 'cream'],
      ['frieze', 1015.8, 1016.6, 'cream'], ['windows', 1016.6, 1018.9, 'pale'], ['windows', 1018.9, 1022.0, 'pale'], ['closed', 1022.0, 1024.0, 'pale'], ['frieze', 1024.0, 1024.8, 'pale']] },
    head: { line: 1025.1, bands: [['closed', 1024.8, 1026.4, 'pale'], ['frieze', 1026.4, 1027.2, 'pale']] },
    north: { line: 1010.3, bands: [['closed', 996, 1010.7, 'pink']] },
    // the east wing: plain cream-white (the south-east photograph)
    east: { line: 1014.4, bands: [['closed', 996, 1008.2, 'white'], ['windows', 1008.2, 1011.3, 'white'], ['windows', 1011.3, 1014.4, 'white'], ['closed', 1014.4, 1015.3, 'white']] }
  },
  // Stretches of walls whose bands differ (a → b as in the part's ring, from/to metres from a): the black panels over the
  // south-east front's glazed storey (the name on the main block's), the upper block's black corner rising to its roof
  overrides: [
    { part: 'main', a: [1535.4, 2563.1], b: [1541.6, 2557.5], from: 0, to: 99, bands: [['closed', 1020.7, 1022.8, 'black']] },
    { part: 'upper', a: [1549.7, 2548.5], b: [1542.1, 2558.3], from: 5.4, to: 99, bands: [['closed', 1016.6, 1017.6, 'pink'], ['glass', 1017.6, 1020.7, 'white'], ['closed', 1020.7, 1024.8, 'black']] }
  ],
  // The restaurant's ring round the drum, `out` m before its walls (the main block's ring from `from` to `to`): brown timber
  // and glass on a pink sill, a dark roof over them; on its first `solid` walls from the hall the plinth stands under it, from there struts
  bulge: { from: [1520.7, 2548.2], to: [1533.5, 2560.1], out: 3.5, y0: 1006.1, glass: [1007.0, 1009.2], ledge: 1009.6, top: 1010.1, solid: 4 },
  // The name on the black panels over the south-east front's glazed storey (the main block's wall, a → b)
  name: { a: [1535.4, 2563.1], b: [1541.6, 2557.5], from: 0.6, w: 6.4, y0: 1021.1, y1: 1022.4 },
  // The terrace before the south-east front at the restaurant's floor, on timber posts, a rail round it, three benches
  deck: { a: [1535.4, 2563.1], b: [1541.6, 2557.5], from: -3.0, to: 8.0, out: 4.8, y: 1006.5, rail: 1.0, posts: 5, benches: [0.9, 2.8, 6.3] },
  // The door from the restaurant onto the terrace
  door: { a: [1535.4, 2563.1], b: [1541.6, 2557.5], at: 4.6, w: 1.3, h: 2.3 },
  // The stone retaining wall with its timber rail on the slope east of the east wing (the 1992 photographs and the
  // south-east one): `up` its top over the ground, `down` its foot under it
  wall: { pts: [[1558.6, 2537.5], [1559.8, 2545.0], [1559.4, 2552.5], [1557.6, 2559.0]], thick: 0.6, up: 1.1, down: 1.5 },
  // The masts on the upper block's roof and its head: short lattices with antennas (the 20 m one of the older photographs
  // throws no shadow in the aerial picture of 2025, and the surface of 2020 knows only these)
  masts: [{ at: [1534.9, 2546.4], h: 5.5, w: 0.5, antennas: true }, { at: [1542.2, 2546.0], h: 2.6, w: 0.5, antennas: false }],
  // A rail round the main block's roof
  railing: { h: 1.0, step: 2.2 }
};

/** The part by id */
export const part = (id) => JAKOBSHORN_BERG.parts.find((p) => p.id === id);
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;

/** The part a point lies in (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of JAKOBSHORN_BERG.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

/** The override over the wall a → b (either way round) as [from, to] m from a, with its bands, or [] */
function overridesOf(p, a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [];
  for (const o of JAKOBSHORN_BERG.overrides) {
    if (o.part !== p.id) continue;
    const ol = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
    const f = Math.min(ol, o.from), t = Math.min(ol, o.to);
    if (near(o.a, a) && near(o.b, b)) out.push({ from: f, to: t, bands: o.bands });
    else if (near(o.a, b) && near(o.b, a)) out.push({ from: len - t, to: len - f, bands: o.bands });
  }
  return out;
}

// Where the segment a → b crosses an edge of `ring` (m from a, strictly inside it)
function crossings(a, b, ring) {
  const out = [], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], ex = q[0] - p[0], ez = q[1] - p[1];
    const den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((p[0] - a[0]) * ez - (p[1] - a[1]) * ex) / den, u = ((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / den;
    if (t > 1e-3 && t < 1 - 1e-3 && u > -1e-3 && u < 1 + 1e-3) out.push(t * len);
  }
  return out;
}

/** A part's wall a → b cut into stretches [{ from, to }]: at the overrides' ends and where the hall's walls meet it */
export function stretchesOf(p, a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const cuts = [0, len];
  for (const o of overridesOf(p, a, b)) cuts.push(Math.max(0, o.from), Math.min(len, o.to));
  cuts.push(...crossings(a, b, HALL_RING));
  const s = [...new Set(cuts.map((c) => Math.round(c * 1000) / 1000))].sort((x, y) => x - y);
  const out = [];
  for (let i = 1; i < s.length; i++) if (s[i] - s[i - 1] > 0.02) out.push({ from: s[i - 1], to: s[i] });
  return out;
}

/** Whether the wall a → b (of the main block's ring, either way round) lies on the restaurant's bulge */
export function onBulge(a, b) {
  const chain = bulgeChain();
  return chain.some((q, i) => i > 0 && ((near(chain[i - 1], a) && near(q, b)) || (near(chain[i - 1], b) && near(q, a))));
}
/** The main block's outward ring from the bulge's first point to its last ([x, z], in the outward ring's order) */
export function bulgeChain() {
  const ring = outwardRing(part('main').ring), G = JAKOBSHORN_BERG.bulge;
  const i0 = ring.findIndex((q) => near(q, G.from)), i1 = ring.findIndex((q) => near(q, G.to));
  const fwd = (i1 - i0 + ring.length) % ring.length, back = (i0 - i1 + ring.length) % ring.length;
  const [s, n] = fwd <= back ? [i0, fwd] : [i1, back];
  return Array.from({ length: n + 1 }, (_, k) => ring[(s + k) % ring.length]);
}
/** The bulge's outline `out` m before the chain (mitred at its corners): [[x, z], …], one per chain point */
export function offsetChain(chain, out) {
  const nOf = (p, q) => { const F = wallFrame(p, q); return F.n; };
  return chain.map((p, i) => {
    const n0 = i > 0 ? nOf(chain[i - 1], p) : null, n1 = i < chain.length - 1 ? nOf(p, chain[i + 1]) : null;
    if (!n0 || !n1) { const n = n0 || n1; return [p[0] + n[0] * out, p[1] + n[1] * out]; }
    const k = out / (1 + n0[0] * n1[0] + n0[1] * n1[1]);
    return [p[0] + (n0[0] + n1[0]) * k, p[1] + (n0[1] + n1[1]) * k];
  });
}

/**
 * The bands of a stretch (from–to m along the wall a → b of part p, standing outside it): [{ kind, y0, y1, tone }] from
 * the base to the part's roof. `ground` the highest ground along it: windows and glass under it (and a storey's sill
 * over it) closed in the plinth's tone; where the stretch faces into the hall, closed in the hall's dark up to its roof;
 * on the bulge the restaurant's band behind its glass closed; against a neighbouring volume closed under its roof
 */
export function bandsFor(p, a, b, from, to, ground = -Infinity) {
  const S = JAKOBSHORN_BERG.schemes[p.scheme], F = wallFrame(a, b);
  let bands = S.bands.map(([kind, y0, y1, tone]) => ({ kind, y0, y1, tone }));
  const mid = (from + to) / 2;
  for (const o of overridesOf(p, a, b)) {
    if (mid < o.from || mid > o.to) continue;
    const lo = Math.min(...o.bands.map((q) => q[1])), hi = Math.max(...o.bands.map((q) => q[2]));
    bands = clipBands(bands, lo, hi).concat(o.bands.map(([kind, y0, y1, tone]) => ({ kind, y0, y1, tone })));
  }
  if (onBulge(a, b)) bands = bands.map((q) => (q.y0 < JAKOBSHORN_BERG.bulge.ledge - 0.01 ? { ...q, kind: 'closed' } : q));
  const plinth = bands[0].tone;
  bands = bands.map((q) => ((q.kind === 'windows' || q.kind === 'glass') && q.y0 < ground + 0.3 ? { ...q, kind: 'closed', tone: plinth } : q));
  // (against a neighbouring volume: no window under its roof)
  const [x, z] = onWall(F, mid, 0.3);
  const against = JAKOBSHORN_BERG.parts.filter((q) => q !== p && pointInRing(q.ring, x, z)).reduce((m, q) => Math.max(m, q.top), -Infinity);
  bands = bands.map((q) => ((q.kind === 'windows' || q.kind === 'glass') && q.y0 < against + 0.3 ? { ...q, kind: 'closed' } : q));
  // (into the hall: the hall's dark inside up to its roof)
  if (pointInRing(HALL_RING, x, z)) {
    const top = hallTop(x, z) + 0.05;
    bands = clipBands(bands, -Infinity, top).concat([{ kind: 'closed', y0: JAKOBSHORN_BERG.base, y1: Math.min(top, p.top), tone: 'interior' }]);
  }
  return bands.map((q) => ({ ...q, y0: Math.max(q.y0, p.foot ?? JAKOBSHORN_BERG.base), y1: Math.min(q.y1, p.top) })).filter((q) => q.y1 - q.y0 > 0.02).sort((q, r) => q.y0 - r.y0);
}
/** The bands with the range y0–y1 cut out of them */
export function clipBands(bands, y0, y1) {
  const out = [];
  for (const q of bands) {
    if (q.y1 <= y0 || q.y0 >= y1) { out.push(q); continue; }
    if (q.y0 < y0) out.push({ ...q, y1: y0 });
    if (q.y1 > y1) out.push({ ...q, y0: y1 });
  }
  return out;
}

/** The plinth's outline under the ring: the drum's first `solid` walls and the ring's before them */
export function plinthRing() {
  const c = bulgeChain(), G = JAKOBSHORN_BERG.bulge, i0 = near(c[0], G.from) ? c : [...c].reverse(), n = G.solid + 1;
  return [...i0.slice(0, n), ...offsetFrom(c, i0, G.out).slice(0, n).reverse()];
}
// (the ring's outline in the order of `order`, the chain or the chain reversed)
function offsetFrom(chain, order, out) { const o = offsetChain(chain, out); return order === chain ? o : o.reverse(); }

/** The outlines the player's walls stand on at the ground: OSM id → rings */
export const FOOTPRINTS = {
  [JAKOBSHORN_BERG.osm]: [...JAKOBSHORN_BERG.parts.filter((p) => p.foot === undefined).map((p) => p.ring), plinthRing()],
  [HALL.osm]: [HALL_RING]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
