import { onWall, outwardRing, pointInRing, ringArea2, wallFrame } from './spital-data.js';

export { onWall, outwardRing, pointInRing, ringArea2, wallFrame };

// Five named houses rebuilt by hand (js/einzelbauten-6.js), each standing in for the white block with the town houses'
// windows the streamed tiles drew (or, the Hotel Casanna, for nothing at all: swissBUILDINGS3D lacks it). Pure data and
// frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the parts' outlines and roof heights below, world frame: x east, z south, y = m a.s.l. −
// 1558), OpenStreetMap (the Casanna's outline), Mapillary street photographs (CC BY-SA) and photographs on the web:
//   Krawattenhaus  w127025150  Bündastrasse 13, Davos Dorf (1960, six floors), on the Bünda sports ground's north side:
//                  a web photo across the track from the south-east (the red house west of it and the garages north
//                  of it as on Mapillary's 2025 photos) and one of its south-west corner: cream with a pink tinge,
//                  orange-red roller blinds down at many windows, balconies with sand-coloured solid parapets along
//                  the south front and at the east gable's north end, awnings over the gable's, a wide flat eave, the
//                  low garage north of it with three doors towards the service road in the east. North and west guessed.
//   Rose           w116881233  Scalettastrasse 29 (1978, four floors): a web photo of the street front (south) with "Rose"
//                  on the carport's fascia: four floors of glazed loggias behind parapets of dark brown timber with
//                  cream panels, a dark brown fascia band under the flat roof, cream gables with punched windows, the
//                  carport under a deck with a timber railing before the house. The north front guessed.
//   Casanna        w117012144  the Hotel Casanna, Alteinstrasse 6 (web photos): the street fronts (the north-north-west end
//                  and the east-north-east front) ochre over a granite plinth, tall narrow windows in white surrounds
//                  in pairs on the end, the entrance under a dark timber canopy with the hotel's white plaque beside it,
//                  dark timber eaves; the garden front (west-south-west) and the south end white with tiers of dark
//                  timber balconies and geraniums, HOTEL CASANNA in gilt letters on the roof. Not in swissBUILDINGS3D
//                  (nor drawn by js/buildings.js: only its walls stood there): on OSM's outline, five floors over the
//                  street (height guessed), two more at the south end where the ground drops 7 m. The grey stone
//                  cladding a web photo shows on the lower floors of one end is left out (which end is not certain).
//   Caselva        w117012253  Scalettastrasse 3a (2008), the white block on the slope behind the English church (a web
//                  photo from the church, two from its builders from down the slope): the higher west part and the
//                  lower east part, wide windows in grey frames with grey blinds, white balcony trays with glass rails
//                  stacked at the south front's both ends and round the west corner; eight floors to the valley in
//                  the east and south, two to the Buolstrasse up the slope in the north-west. North and west guessed.
//   SAMD Aula      w225913310  the SAMD's hall north of the Guggerbachstrasse (web photos from the street): white plaster as
//                  the main building (js/samd.js), dark green frames, ribbon windows with grey blinds on the entrance
//                  wing and the four-storey block to the west, AULA beside the entrance, the hall's closed street wall
//                  with SCHWEIZERISCHE ALPINE MITTELSCHULE in dark green letters, three flagpoles on the roof. The
//                  hall's rounded corner left square; the yard's and the hall's north sides guessed.
//   Not built: Nino Unold (w127047393), its surveyed volume is one batch (11/1755/1025 batch 7) with the whole block
//   of 67 × 79 m (four houses); js/flueelastrasse-data.js left the same batch as it was.

// The walls' material draws a window per bay and storey from the uv: u metres along the wall from its middle and v
// metres up the house's floors' grid, both scaled to these (a house's own bay and storey become BAY and STOREY)
export const BAY = 3.0, STOREY = 3.0;
// v of a quad: (y − floor) / storey × STOREY + UP; closed quads carry v − CLOSED (the phone's skin: no windows where v < 0)
export const UP = 40 * STOREY, CLOSED = 300 * STOREY;
// The windows' kinds (in BAY / STOREY units): punched, wide with a grey frame and blinds, a ribbon, garage doors, a
// loggia's glazing (a ribbon from the parapet to the ceiling), tall narrow windows in pairs (PAIR from the bay's middle)
export const KIND = { punched: 0, wide: 1, ribbon: 2, garage: 3, loggia: 4, pair: 5 };
export const WINDOWS = [
  { half: 0.62, lo: 0.95, hi: 2.45 },
  { half: 1.15, lo: 0.55, hi: 2.45 },
  { half: 1.5, lo: 1.0, hi: 2.3 },
  { half: 1.2, lo: 0.05, hi: 2.4 },
  { half: 1.5, lo: 0.95, hi: 2.85 },
  { half: 0.33, lo: 0.7, hi: 2.5 }
];
export const PAIR = 0.72;
/** Is the kind laid out as a ribbon (along the whole wall short of its ends)? */
export const ribbonLike = (kind) => kind === KIND.ribbon || kind === KIND.loggia;
// aHalf: the half length the bays are laid out on (in BAY units) + 1000 × the kind + 10000 × the house's index
export const halfCode = (hi, kind, half) => half + 1000 * kind + 10000 * hi;

export const HOUSES = [
  {
    key: 'krawattenhaus', osm: 'w127025150', name: 'Krawattenhaus',
    exclude: [{ x: 942.6, z: -1196.1, r: 3 }],
    floor: -4.8, storey: 2.8, bay: 2.9,
    colour: [0.64, 0.565, 0.5], plinth: [0.3, 0.29, 0.28], frame: [0.62, 0.61, 0.58], coping: [0.6, 0.59, 0.56], eave: 0.7,
    // (orange-red roller blinds down at a share of the windows)
    blinds: { colour: [0.5, 0.1, 0.035], share: 0.4 },
    parts: [
      { id: 'block', top: 12.1, kind: KIND.punched,
        ring: [[950.1, -1194.5], [950.2, -1198.9], [962.3, -1198.5], [961.8, -1183.1], [923.5, -1184.2], [923.5, -1186.5],
          [922.3, -1186.5], [922.6, -1199.7], [933.2, -1199.4], [933.1, -1195.0]] },
      // (the garage north of the block, its doors towards the service road in the east)
      { id: 'garage', top: 0.14, kind: KIND.punched, kinds: [{ facing: [1, 0], kind: KIND.garage }], colour: [0.5, 0.48, 0.45], low: true,
        ring: [[950.2, -1198.9], [962.3, -1198.5], [962.7, -1209.9], [950.1, -1210.3]] }
    ],
    balconies: [
      // along the south front's western 23 m (the surveyed strip) and its east part: solid sand-coloured parapets
      { a: [923.6, -1183.6], b: [946.6, -1183.0], floors: [1, 5], depth: 1.3, rail: 'sand' },
      { a: [948.6, -1182.9], b: [960.8, -1182.6], floors: [1, 5], depth: 1.2, rail: 'sand' },
      // the gable's north end, awnings over them
      { a: [962.1, -1191.6], b: [962.3, -1197.6], floors: [1, 5], depth: 1.2, rail: 'sand', awning: [0.6, 0.48, 0.3] }
    ],
    doors: [{ at: [962.0, -1187.0], w: 1.6, canopy: [0.45, 0.44, 0.42] }]
  },
  {
    key: 'rose', osm: 'w116881233', name: 'Rose',
    exclude: [{ x: 364.8, z: -807, r: 3 }],
    floor: 11.0, storey: 3.2, bay: 3.0,
    colour: [0.63, 0.565, 0.37], plinth: [0.3, 0.28, 0.24], frame: [0.6, 0.58, 0.52], coping: [0.12, 0.062, 0.033], eave: 0.5, eaveDrop: 1.55,
    parts: [
      // (the street front in the south: the loggias' glazing over the parapets)
      { id: 'block', top: 25.38, kind: KIND.punched, kinds: [{ facing: [0.07, 1.0], kind: KIND.loggia }],
        ring: [[349.4, -815.7], [378.7, -817.7], [380.1, -798.2], [350.8, -796.2]] }
    ],
    balconies: [],
    // the loggias' parapets: dark brown timber with cream panels at the same places on every floor
    parapets: { wall: [[350.8, -796.2], [380.1, -798.2]], floors: [1, 3], panels: [0.21, 0.5, 0.79], panel: 1.5,
      colour: [0.13, 0.065, 0.035], cream: [0.6, 0.5, 0.27] },
    // the carport under a deck before the house, at its floor, a cream fascia and a timber railing
    deck: { wall: [[350.8, -796.2], [380.1, -798.2]], s: [-0.4, 33.4], depth: 7.2, top: 11.0, fascia: 1.1, posts: [6, 14.5, 23, 31.5] },
    doors: [{ at: [350.6, -799.6], w: 1.4, canopy: [0.12, 0.062, 0.033], depth: 1.0 }],
    signs: [{ wall: [[350.8, -796.2], [380.1, -798.2]], key: 'rose', s: [11.4, 14.6], out: 7.2 + 0.025, y: [10.0, 10.95] }]
  },
  {
    key: 'casanna', osm: 'w117012144', name: 'Hotel Casanna', shop: 'w117012144',
    exclude: [],
    floor: -6.0, storey: 3.0, bay: 2.8,
    colour: [0.62, 0.6, 0.56], plinth: [0.44, 0.43, 0.41], frame: [0.66, 0.65, 0.62], coping: [0.11, 0.065, 0.035], eave: 0.8,
    // (the windows' white surrounds, in the walls' units)
    surround: 0.16,
    // the street fronts (east-north-east and the north-north-west end) ochre
    colours: [{ facing: [0.86, -0.52], colour: [0.68, 0.38, 0.075] }, { facing: [-0.51, -0.86], colour: [0.68, 0.38, 0.075] }],
    parts: [
      { id: 'hotel', top: 9.6, kind: KIND.punched, railing: true, kinds: [{ facing: [-0.51, -0.86], kind: KIND.pair }],
        ring: [[335.2, -603.9], [343.8, -589.6], [342.8, -589], [345, -585.3], [343.1, -584.2], [343.7, -583.3], [337.4, -579.5],
          [336.6, -580.8], [332.5, -578.4], [323.5, -593.2], [324.7, -594], [323.7, -595.7], [328.6, -598.7], [328, -599.6]] }
    ],
    balconies: [
      // the garden front's tiers (west-south-west) and round the south end, where the ground drops: dark timber,
      // geraniums
      { a: [324.6, -591.4], b: [331.6, -579.9], floors: [1, 4], depth: 1.6, rail: 'timber', flowers: true },
      { a: [338.4, -580.1], b: [342.8, -582.8], floors: [-1, 4], depth: 1.4, rail: 'timber', flowers: true },
      { a: [333.0, -578.7], b: [336.1, -580.5], floors: [-1, 4], depth: 1.4, rail: 'timber', flowers: true }
    ],
    doors: [{ at: [339.6, -596.8], w: 1.8, canopy: [0.1, 0.06, 0.035], depth: 1.1 }],
    signs: [
      // the gilt letters standing on the roof, read from the garden and from the street
      { wall: [[323.5, -593.2], [332.5, -578.4]], key: 'casanna', s: [2.0, 15.0], in: 2.2, y: [0.4, 1.7] },
      // the hotel's white plaque beside the entrance (s from the street front's north end), over the ground
      { wall: [[335.2, -603.9], [343.8, -589.6]], key: 'plaque', s: [6.0, 6.95], out: 0.03, y: [1.35, 2.45], ground: true }
    ]
  },
  {
    key: 'caselva', osm: 'w117012253', name: 'Caselva',
    exclude: [{ x: -98, z: -689.6, r: 3 }],
    floor: 4.8, storey: 2.9, bay: 3.2,
    colour: [0.66, 0.66, 0.64], plinth: [0.3, 0.3, 0.29], frame: [0.34, 0.35, 0.36], coping: [0.58, 0.58, 0.57],
    parts: [
      { id: 'east', top: 28.12, kind: KIND.wide, ring: [[-92.2, -684.8], [-99.2, -696.5], [-88.1, -702.9], [-81.3, -691.1]] },
      { id: 'west', top: 30.17, kind: KIND.wide,
        ring: [[-107.2, -676.3], [-114.6, -686.6], [-106.5, -693.0], [-99.3, -696.6], [-92.1, -684.6]] }
    ],
    balconies: [
      // white trays with glass rails stacked at the south front's ends, round the east corner and the west corner
      { a: [-86.6, -687.7], b: [-81.9, -690.4], floors: [1, 7], depth: 1.6, rail: 'glass', tray: true },
      { a: [-84.6, -696.9], b: [-87.6, -702.1], floors: [1, 7], depth: 1.6, rail: 'glass', tray: true },
      { a: [-107.4, -677.4], b: [-112.8, -684.9], floors: [1, 8], depth: 1.5, rail: 'glass', tray: true },
      { a: [-106.5, -676.8], b: [-100.9, -679.9], floors: [1, 8], depth: 1.6, rail: 'glass', tray: true }
    ],
    doors: [{ at: [-110.6, -689.8], w: 1.8, canopy: [0.58, 0.58, 0.57] }]
  },
  {
    key: 'samd-aula', osm: 'w225913310', name: 'SAMD Aula',
    exclude: [{ x: -504.5, z: 35.9, r: 3 }],
    floor: -12.2, storey: 3.4, bay: 2.9,
    colour: [0.6, 0.6, 0.575], plinth: [0.3, 0.3, 0.29], frame: [0.03, 0.085, 0.075], coping: [0.5, 0.5, 0.48],
    parts: [
      // (the hall's street wall closed: the school's name on it)
      { id: 'hall-1', top: -3.65, kind: KIND.ribbon, shut: [{ facing: [-0.51, 0.86] }],
        ring: [[-499.1, 55.5], [-507.3, 50.6], [-503.8, 44.6], [-506.1, 43.3], [-504.3, 40.2], [-493.7, 46.4]] },
      { id: 'hall-2', top: -3.38, kind: KIND.ribbon, ring: [[-503.5, 38.9], [-504.3, 40.2], [-490.9, 48.1], [-487.7, 42.6], [-500.7, 34.8], [-503.2, 39.0]] },
      { id: 'hall-3', top: -2.96, kind: KIND.ribbon, ring: [[-487.7, 42.6], [-500.7, 34.8], [-499.1, 32.0], [-499.3, 31.9], [-498.5, 30.5], [-485.2, 38.4]] },
      { id: 'hall-4', top: -2.58, kind: KIND.ribbon, ring: [[-503.2, 39.0], [-503.5, 38.9], [-501.9, 36.2], [-507.5, 32.9], [-504.9, 28.6], [-499.1, 32.0]] },
      { id: 'hall-5', top: -2.58, kind: KIND.ribbon, ring: [[-482.5, 33.9], [-495.8, 26.0], [-498.5, 30.5], [-485.2, 38.4]] },
      { id: 'hall-6', top: -2.32, kind: KIND.ribbon, ring: [[-493.1, 21.5], [-495.8, 26.0], [-482.5, 33.9], [-479.9, 29.4]] },
      { id: 'hall-7', top: -1.29, kind: KIND.ribbon, ring: [[-479.9, 29.4], [-493.6, 21.2], [-490.4, 15.8], [-476.6, 23.9]] },
      { id: 'foyer', top: -0.27, kind: KIND.ribbon,
        ring: [[-503.8, 44.6], [-506.1, 43.3], [-501.9, 36.2], [-507.5, 32.9], [-509.6, 36.4], [-512.3, 34.8], [-517.9, 44.3], [-507.3, 50.6]] },
      { id: 'block', top: 5.47, kind: KIND.punched,
        ring: [[-519.1, 46.2], [-532.7, 38.2], [-528.0, 30.3], [-529.8, 29.2], [-527.5, 25.3], [-529.4, 24.2], [-527.9, 21.6], [-523.0, 24.6],
          [-520.0, 19.6], [-504.9, 28.6], [-509.6, 36.4], [-512.3, 34.8]] }
    ],
    balconies: [],
    // the entrance from the street, the side door the SAMD's yard walks to (js/missions-data-samd.js)
    doors: [{ at: [-512.6, 47.45], w: 2.4, canopy: [0.5, 0.5, 0.48], depth: 1.6 }, { at: [-503.2, 53.1], w: 1.6, canopy: [0.5, 0.5, 0.48], depth: 1.0 }],
    signs: [
      // AULA beside the entrance between the ribbons (s from the block's end), the school's name on the hall's wall
      { wall: [[-517.9, 44.3], [-507.3, 50.6]], key: 'aula', s: [1.5, 3.3], out: 0.04, y: [-5.95, -5.15] },
      { wall: [[-507.3, 50.6], [-499.1, 55.5]], key: 'samd', s: [0.8, 8.8], out: 0.04, y: [-8.15, -4.25] }
    ],
    // three flagpoles on the entrance wing's roof
    poles: { at: [[-514.66, 44.54], [-512.08, 46.07], [-509.5, 47.6]], h: 7.5 }
  }
];

// --- Frames ----------------------------------------------------------------------------------------------------------------
/** The part of a house (other than `self`) over (x, z) that stands highest there: its top, or −Infinity */
export function coverAt(house, self, x, z) {
  let y = -Infinity;
  for (const p of house.parts) if (p !== self && pointInRing(p.ring, x, z)) y = Math.max(y, p.top);
  return y;
}
/** Is (x, z) inside one of the house's parts? */
export const insideHouse = (house, x, z) => house.parts.some((p) => pointInRing(p.ring, x, z));
/** Inside any of the houses? */
export const insideAny = (x, z) => HOUSES.some((h) => insideHouse(h, x, z));
/** Every wall of every part: { part, F } (outside on F.n) */
export function walls(house) {
  return house.parts.flatMap((part) => {
    const R = outwardRing(part.ring);
    return R.map((a, i) => ({ part, F: wallFrame(a, R[(i + 1) % R.length]) })).filter(({ F }) => F.len >= 0.3);
  });
}
/** The outer walls: those whose outside (0.3 m out of their middle) is no other part of the house */
export const outerWalls = (house) => walls(house).filter(({ part, F }) => coverAt(house, part, ...onWall(F, F.len / 2, 0.3)) === -Infinity);
/** The outer wall nearest a point, and how far along it the point lies */
export function wallAt(house, [x, z]) {
  let best = null;
  for (const w of outerWalls(house)) {
    const { F } = w, dx = x - F.a[0], dz = z - F.a[1];
    const s = dx * F.u[0] + dz * F.u[1], sc = Math.max(0, Math.min(F.len, s));
    const d = Math.hypot(x - (F.a[0] + F.u[0] * sc), z - (F.a[1] + F.u[1] * sc));
    if (!best || d < best.d) best = { ...w, s, d };
  }
  return best;
}
/** The look of a wall: its colour (a house's facing colours first) and window kind */
export function wallLook(house, part, F) {
  const by = (list) => (list || []).find((c) => F.n[0] * c.facing[0] + F.n[1] * c.facing[1] > 0.8);
  return { colour: by(house.colours)?.colour || part.colour || house.colour, kind: by(part.kinds)?.kind ?? part.kind, shut: !!by(part.shut) };
}
// a house's metres → the material's units
export const uOf = (house, F, s) => ((s - F.len / 2) * BAY) / house.bay;
export const vOf = (house, y) => ((y - house.floor) * STOREY) / house.storey + UP;
/** A kind's window in metres of the house: its sill and lintel over the storey's foot, its half width */
export const winMetres = (house, kind) => {
  const W = WINDOWS[kind];
  return { lo: (W.lo * house.storey) / STOREY, hi: (W.hi * house.storey) / STOREY, half: (W.half * house.bay) / BAY };
};
/** Does a wall of `len` m hold a window of the kind (one bay from its middle, or a ribbon's stretch)? */
export function fits(house, kind, len) {
  const half = ((len / 2) * BAY) / house.bay;
  return ribbonLike(kind) ? half > 0.6 + 0.5 : half >= WINDOWS[kind].half + (kind === KIND.pair ? PAIR : 0) + 0.35;
}

/**
 * A wall cut into the quads its look changes at, in chunks of ≤ 2.5 m along it (the ground under each): the plinth to
 * 0.35 m over the highest ground, closed render up to the first storey whose windows clear the ground (or the roof of a
 * lower part before it), the windows' band up to the last storey whose lintel fits under the roof, closed render over
 * it. `ground(x, z)`, `base` the house's foot. Quads: { s0, s1, y0, y1, look: 'plinth' | 'closed' | 'open' }
 */
export function wallQuads(house, part, F, ground, base) {
  const { kind, shut } = wallLook(house, part, F), W = winMetres(house, kind);
  const open = !part.closed && !shut && fits(house, kind, F.len);
  const n = Math.max(1, Math.ceil(F.len / 2.5)), out = [];
  const S = house.storey, top = part.top;
  const kTop = Math.floor((top - 0.3 - W.hi - house.floor) / S);
  const yw = Math.min(top, house.floor + kTop * S + W.hi + 0.15);
  for (let k = 0; k < n; k++) {
    const s0 = (F.len * k) / n, s1 = (F.len * (k + 1)) / n;
    const cover = Math.max(coverAt(house, part, ...onWall(F, (s0 + s1) / 2, 0.3)), coverAt(house, part, ...onWall(F, s0 + 0.05, 0.3)), coverAt(house, part, ...onWall(F, s1 - 0.05, 0.3)));
    const foot = Math.max(base, cover);
    if (foot >= top - 0.02) continue;
    let gHi = -Infinity;
    for (let j = 0; j <= 4; j++) gHi = Math.max(gHi, ground(...onWall(F, s0 + ((s1 - s0) * j) / 4, 0.5)));
    const plinthTop = cover > -Infinity ? foot : Math.min(top, Math.max(foot, gHi + 0.35));
    const ks = Math.ceil((Math.max(gHi + 0.15, foot + 0.1) - W.lo - house.floor) / S - 1e-9);
    const yc = Math.max(plinthTop, house.floor + ks * S);
    const q = (y0, y1, look) => { if (y1 > y0 + 0.01) out.push({ s0, s1, y0, y1, look }); };
    q(foot, plinthTop, 'plinth');
    if (open && yw > yc + W.hi - 0.5) {
      q(plinthTop, yc, 'closed');
      q(yc, yw, 'open');
      q(Math.max(yw, plinthTop), top, 'closed');
    } else q(plinthTop, top, 'closed');
  }
  return out;
}
/** The walls a player walks against: each part's outline at the ground (the Hotel Casanna on OSM's) */
export const groundOutlines = (house) => house.parts.map((p) => p.ring);
