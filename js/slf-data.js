// The WSL Institute for Snow and Avalanche Research SLF (Flüelastrasse 11, 7260 Davos Dorf; js/slf.js): its volumes,
// the facades' bands of floors, the entrance on the street with its sign pylon, the new east wing's garage and door, the
// flagpoles. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1756/1026, batches 3, 6 and 9): the roofs' outlines and heights below are its flat
// roofs, each a prism down to the ground; heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The
// institute is a U open to the north: the street wing along the Flüelastrasse (its street face towards the south, the
// ground there at y 5.1–6.2), two wings running north from it round a yard sunk to y 2.9–3.2, a low block at the north
// end of the west wing. OpenStreetMap: w117138547 (tagged "apartments", stale) is the street wing, w1178596285 (named)
// the west wing, w1527419588 the east wing; the north block has no outline of its own. Batch 2 of the tile (x 1250–1258)
// lies across the service road in the apartment house w493621960: not the institute's.
//
// The look after photographs: the street face seen from the Flüelastrasse in winter (the east half's ribbon windows over
// dark blue photovoltaic bands, the timber soffit, the silver-grey sheet of its end, the glass-and-steel canopy, the
// grey pylon and the sign beside it), the canopy and the pylon from close by (summer and winter), the flags before the
// east end, the street face before its renovation (the west half's paired windows between pilasters); the new east wing
// seen from the service road on its east (three floors of windows between photovoltaic bands, silver posts and rails,
// ribbed silver cladding, the garage door at its south end, the door under a small canopy near the north end). The west
// wing, the north block and the yard sides are on no photograph: their look is guessed in the same materials.
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

export const SLF = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [
    { x: 1277.7, z: -1892.4, r: 3 }, // batch 3: the west wing
    { x: 1298.0, z: -1883.8, r: 3 }, // batch 6: the street wing, the east wing and their links
    { x: 1290.7, z: -1904.3, r: 3 } // batch 9: the north block
  ],
  osm: 'w1178596285',
  base: 1.5, // how far down the walls reach (under the sunk yard)
  // The volumes, each a flat roof at `top` over its outline (world x, z); `osm`: the outline whose walls they replace;
  // `faces`: the style of its walls facing south, north and east/west (FACADES below)
  parts: [
    // the street wing's east half: the ribbon windows on the street, the entrance (the 1990s building, its faces clad
    // anew with photovoltaics)
    { id: 'front-east', top: 19.07, osm: 'w117138547', eaves: true, faces: { south: 'ribbon', north: 'paired', side: 'end' },
      ring: [[1294.1, -1871.3], [1326.5, -1872.0], [1326.5, -1862.4], [1328.1, -1856.8], [1294.5, -1856.0]] },
    // the narrow joint between the halves, set back from the street: a glazed stair
    { id: 'front-joint', top: 18.33, osm: 'w117138547', faces: { south: 'slot', north: 'slot', side: 'sheet' },
      ring: [[1291.9, -1858.4], [1294.4, -1858.5], [1294.2, -1868.6], [1291.7, -1868.6]] },
    // the street wing's west half: paired windows between photovoltaic bands
    { id: 'front-west', top: 19.39, osm: 'w117138547', eaves: true, faces: { south: 'paired', north: 'paired', side: 'end' },
      ring: [[1269.2, -1870.7], [1269.5, -1855.5], [1292.0, -1856.0], [1291.6, -1871.2]] },
    // the west wing and the block at its north end (guessed: ribbon windows between grey sheet)
    { id: 'west-wing', top: 17.87, osm: 'w1178596285', faces: { south: 'band', north: 'band', side: 'band' },
      ring: [[1269.6, -1875.8], [1286.3, -1876.1], [1285.7, -1909.0], [1269.0, -1908.7]] },
    { id: 'north-block', top: 13.43, osm: 'w1178596285', faces: { south: 'band', north: 'band', side: 'band' },
      ring: [[1295.5, -1909.2], [1295.7, -1899.5], [1285.9, -1899.3], [1285.7, -1909.0]] },
    // the new east wing (photographed from the service road), its glazed link to the street wing, the low annex at its
    // north end
    { id: 'east-wing', top: 16.08, osm: 'w1527419588', posts: true, faces: { south: 'grid', north: 'grid', side: 'grid' },
      ring: [[1309.4, -1909.1], [1326.2, -1909.5], [1326.9, -1874.8], [1310.1, -1874.5]] },
    { id: 'east-link', top: 15.69, osm: 'w1527419588', faces: { south: 'grid', north: 'grid', side: 'grid' },
      ring: [[1324.8, -1872.1], [1324.6, -1874.8], [1312.2, -1874.5], [1312.3, -1871.7]] },
    { id: 'east-annex', top: 11.05, osm: 'w1527419588', faces: { south: 'sheet', north: 'sheet', side: 'sheet' },
      ring: [[1319.1, -1909.3], [1324.8, -1909.4], [1324.7, -1912.5], [1319.0, -1912.4]] }
  ],
  // The street face's ground at its foot lies at 5.1–6.2; the yard at 2.9–3.2
  street: 5.8
};

// The facades: bands of floors at world heights, bottom up ('glass': a ribbon of windows, 'pv': photovoltaic panels,
// 'win': a row of windows punched into the sheet); the sheet fills what lies between them, under them and over them.
// A row of windows starts over the highest ground along its wall; less than ROW_MIN of it left, the sheet stays closed.
export const ROW_MIN = 1.2;
export const FACADES = {
  // the street face's east half: the ground floor glazed, two floors of ribbon windows over photovoltaic bands, the top
  // windows up under the soffit
  ribbon: [['glass', 5.8, 9.15], ['pv', 9.15, 11.05], ['glass', 11.05, 13.55], ['pv', 13.55, 15.45], ['glass', 15.45, 18.1]],
  // the west half and the yard sides: pairs of windows in the sheet, the photovoltaic bands at the same heights
  paired: [['win', 6.2, 8.8], ['pv', 9.15, 11.05], ['win', 11.35, 13.35], ['pv', 13.55, 15.45], ['win', 15.75, 17.85]],
  // the new east wing over the service road (y 4.2–5.3): a plinth, three floors of windows each under a photovoltaic
  // band, the top band the parapet, a coping over it
  grid: [['glass', 5.2, 7.1], ['pv', 7.1, 8.7], ['glass', 8.7, 10.6], ['pv', 10.6, 12.2], ['glass', 12.2, 14.1], ['pv', 14.1, 15.7]],
  // the west wing and the north block (guessed): four floors of 3.5 m from y 3.6, a ribbon of windows in each
  band: [['glass', 4.55, 6.6], ['glass', 8.05, 10.1], ['glass', 11.55, 13.6], ['glass', 15.05, 17.1]],
  // an end wall: closed sheet with a glazed slot up its middle; the joint: glazed from the street up
  end: [['strip', 5.8, 18.1]],
  slot: [['glass', 5.8, 17.6]],
  sheet: []
};
// The windows punched into the sheet ('win'): pairs of panes, 2.4 m wide, every 3.6 m from the wall's middle
export const PAIRED = { pitch: 3.6, half: 1.2 };
// The end walls' slot ('strip'): 1.4 m of glass up the wall's middle, on walls longer than 8 m (closed on shorter ones)
export const END_SLOT = { half: 0.7, minLen: 8 };
// The east wing's bays (the silver posts): 11 along its long faces
export const GRID_BAY = 3.15;
// The soffit over the street wing's long faces: larch boards on rafters, a grey sheet fascia
export const EAVES = { out: 1.2, depth: 0.42, rafter: 1.25 };

// The street face's east half towards the Flüelastrasse (a on the left for someone standing before it, the west end)
export const FRONT = {
  a: [1294.5, -1856.0], b: [1328.1, -1856.8],
  // the entrance: glass and steel over the doors, two slim posts at its front
  canopy: { s0: 17.9, s1: 23.3, out: 2.8, y0: 8.85, y1: 9.1 },
  doors: { s0: 19.4, s1: 21.8 },
  // the pylon with the institute's name (its faces east and west, across the street face) and the sign on its frame
  // between it and the wall
  pylon: { s: 24.8, out: 3.15, w: 0.55, t: 0.18, h: 4.2 },
  sign: { s: 24.6, out: 1.95, w: 1.3, posts: 1.2, y0: 2.9, y1: 4.2, panel: [1.75, 2.55] },
  // the flagpoles before the east end
  flags: { s: [28.2, 30.2, 32.2], out: 3.4, h: 9.0, w: 0.8, len: 2.9, keys: ['flagCh', 'flagWsl', 'flagSlf'] }
};

// The east wing's face over the service road (a: its south end)
export const EAST = {
  a: [1326.9, -1874.8], b: [1326.2, -1909.5],
  // the garage door at the south end, up to the first photovoltaic band's top; the bay beside it closed; the first floor
  // closed over the three southern bays
  garage: { s0: 2.7, s1: 7.8, y1: 8.7 },
  closed: [{ s0: 0, s1: 2.7, y0: 0, y1: 7.1 }, { s0: 0, s1: 9.5, y0: 8.7, y1: 10.6 }],
  // the door near the north end, glazed to the ground, under a small flat canopy
  door: { s0: 25.6, s1: 27.9, y1: 7.1 },
  canopy: { s0: 25.2, s1: 28.3, out: 1.3, y0: 7.1, y1: 7.38 }
};

export const part = (id) => SLF.parts.find((p) => p.id === id);

/** The part of the institute a point lies in (the highest roof over it), or null */
export function partAt(x, z) {
  let best = null;
  for (const p of SLF.parts) if (pointInRing(p.ring, x, z) && (!best || p.top > best.top)) best = p;
  return best;
}

/** The style of a wall from its outward normal: south (bigger z), north, or an end */
export function faceOf(p, F) {
  if (F.n[1] > 0.7) return p.faces.south;
  if (F.n[1] < -0.7) return p.faces.north;
  return p.faces.side;
}

/** The windows punched into a wall `len` long: [{ s0, s1 }], from its middle, a pier of 0.6 m at least at its ends */
export function pairedWindows(len) {
  const out = [];
  const n = Math.floor((len / 2 - PAIRED.half - 0.6) / PAIRED.pitch);
  for (let k = -n; k <= n; k++) {
    const m = len / 2 + k * PAIRED.pitch;
    out.push({ s0: m - PAIRED.half, s1: m + PAIRED.half });
  }
  return out;
}

/** The east wing's posts along a wall `len` long: the bay nearest GRID_BAY that fits a whole number of times */
export function gridPosts(len) {
  const n = Math.max(1, Math.round(len / GRID_BAY)), bay = len / n;
  return { bay, at: Array.from({ length: n + 1 }, (_, k) => k * bay) };
}

/**
 * The rows of a wall: [{ k, y0, y1 }] from `base` up to `top`, the facade's bands with the sheet between them; a row of
 * windows starts over `hi` (the highest ground along the wall), under ROW_MIN of it left it is sheet; nothing reaches
 * within 0.45 m of the roof
 */
export function wallRows(style, base, top, hi) {
  const rows = [];
  let at = base;
  for (const [k, y0, y1raw] of FACADES[style]) {
    const y1 = Math.min(y1raw, top - 0.45);
    const from = k === 'pv' ? y0 : Math.max(y0, hi); // (a row of windows over the ground; the panels stay where they are)
    if (y1 - from < (k === 'pv' ? 0.3 : ROW_MIN) || from < at - 1e-9) continue;
    if (from > at + 1e-9) rows.push({ k: 'sheet', y0: at, y1: from });
    rows.push({ k, y0: from, y1 });
    at = y1;
  }
  if (top > at + 1e-9) rows.push({ k: 'sheet', y0: at, y1: top });
  return rows;
}

/**
 * The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS), by OpenStreetMap's outline: every
 * part stands on the ground (the north block, which has no outline of its own, with the west wing's)
 */
export function groundOutlines() {
  const out = new Map();
  for (const p of SLF.parts) {
    if (!out.has(p.osm)) out.set(p.osm, []);
    out.get(p.osm).push(p.ring);
  }
  return out;
}

/**
 * What stands free before the walls (the player's colliders, js/slf.js): [{ a, b, half, h | top }] — a thin box from a
 * to b, `half` its half thickness, from the ground up `h` m, or up to the height `top`
 */
export function freeStanding() {
  const F = wallFrame(FRONT.a, FRONT.b), C = FRONT.canopy, P = FRONT.pylon, S = FRONT.sign, G = FRONT.flags;
  const out = [];
  // the canopy's two posts
  for (const s of [C.s0 + 0.15, C.s1 - 0.15]) out.push({ a: onWall(F, s - 0.08, C.out - 0.15), b: onWall(F, s + 0.08, C.out - 0.15), half: 0.08, top: C.y0 });
  // the pylon (across the face) and the sign's frame
  out.push({ a: onWall(F, P.s, P.out - P.w / 2), b: onWall(F, P.s, P.out + P.w / 2), half: P.t / 2 + 0.02, h: P.h });
  out.push({ a: onWall(F, S.s, S.out - S.w / 2), b: onWall(F, S.s, S.out + S.w / 2), half: 0.1, h: S.y1 });
  // the flagpoles
  for (const s of G.s) out.push({ a: onWall(F, s - 0.08, G.out), b: onWall(F, s + 0.08, G.out), half: 0.08, h: G.h });
  return out;
}

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
