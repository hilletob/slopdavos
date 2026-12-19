// The timber works of Künzli Davos at Dischmastrasse 63–65 (js/kuenzli.js): the open timber store on the street, the
// works behind it, the office, the white tower with the firm's name, the silo and the big hall towards the meadow. Pure
// data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (tile 11/1757/1011, batch 1: the works, the office, the tower and the hall, one batch; batch
// 5: the timber store; tile 11/1758/1011, batch 4: the silo): the outlines below are its roofs' outlines, the heights its
// roofs'. The user's photographs of December 2026: IMG_5228 and IMG_5229 (from the Dischmastrasse west of the store: its
// open front on the street under a band of vertical slats, the timber racks, the firm's board), IMG_5231 and IMG_5232
// (from the yard south-west of the office: the firm's banner on its corner, its south side's slats with two rows of
// windows and a dark band between them, the white wing and the silo behind it), IMG_5235 and IMG_5236 (from the meadow north of the works:
// the hall's weathered slats, its bands of windows and its open ground floor on piers, its green-edged roof; the white
// panelled works with green windows; the tower with the firm's name). The store's roof falls towards the street (the
// survey gives its highest point only; the photographs show its eaves 5–6 m over the street); the walls the photographs
// do not show (the works' and the hall's south sides, the store's back) are guessed in the same style.
// The passage (the user's photograph of 2026-12-19 from the Dischmastrasse, and IMG_5229): the Duchliweg runs under the
// store's roof through its west bay (swissTLM3D has the road 5 m in from the roof's west edge; OpenStreetMap drew it
// along the neighbour's wall). The roof stands on white posts there and reaches 3 m west of them over the old barn's
// eaves, a skirt of pale slats under its west edge; the bay's east side is a wall with the firm's forest banner, stacks
// of timber before it; the firm's board stands at that wall's street end, a big poster on the store's front beside it.
// The bay's width and the posts' places are read off the photographs (within a metre).
import { outwardRing, wallFrame, onWall, pointInRing } from './spital-data.js';

export { outwardRing, wallFrame, onWall, pointInRing };

// The store's roof: lowest along its street side (the line through these two corners), highest at its back
const STORE_FRONT = [[1512.9, -219.5], [1560.7, -214.4]];
const STORE_LOW = 13.4, STORE_HIGH = 21.09;
const frontDist = (x, z) => {
  // (metres from the street side towards the back, north)
  const [[ax, az], [bx, bz]] = STORE_FRONT, dx = bx - ax, dz = bz - az;
  return ((x - ax) * dz - (z - az) * dx) / Math.hypot(dx, dz);
};
const STORE_RING = [[1552.2, -235.3], [1562.8, -234.1], [1560.7, -214.4], [1512.9, -219.5], [1515.5, -243.6], [1523.2, -242.8], [1524.0, -250.7], [1553.5, -247.6]];
const STORE_DEPTH = Math.max(...STORE_RING.map(([x, z]) => frontDist(x, z)));
/** The store's roof over (x, z): rising from its street side to its back */
export const storeRoof = (x, z) => STORE_LOW + (STORE_HIGH - STORE_LOW) * Math.min(1, Math.max(0, frontDist(x, z) / STORE_DEPTH));

// Skins: slats (weathered larch, vertical), panel (white fibre cement), concrete (the tower). Rows of windows: y0–y1
// (absolute heights), w a window's width, bay the distance between their middles (w ≥ bay: one band), frame its colour
// key; `walls` which outer walls get them (a test on the wall's outward normal [x, z]), `skip` stretches [s0, s1] kept
// closed. `from`: the walls start there (a volume standing on another).
const facing = {
  any: () => true,
  north: (n) => n[1] < -0.5,
  notSouth: (n) => n[1] < 0.5,
  meadow: (n) => n[1] < -0.3 || n[0] < -0.6,
  street: (n) => n[1] > 0.6 || n[0] < -0.6
};

export const KUENZLI = {
  // the streamed batches: the works with the hall (one batch), the store, the silo
  exclude: [{ x: 1587.7, z: -272.2, r: 3 }, { x: 1537.7, z: -232.4, r: 3 }, { x: 1600.7, z: -276.9, r: 2 }],
  // OpenStreetMap's footprints of the works (their walls the player's, js/buildings.js)
  osm: ['w111014307', 'w1528041302', 'w1528041304', 'w1528041305'],
  volumes: [
    {
      key: 'store', ring: STORE_RING, base: 5.3, top: storeRoof, skin: 'slats', edge: 'brownEdge',
      // its street side open under the slats up to 11.8 m (racks of timber behind posts); its west bay the passage
      open: { y1: 11.8, depth: 3.4, post: 7.5, walls: 'street' },
      rows: []
    },
    {
      key: 'works', ring: [[1552.1, -235.2], [1591.0, -230.6], [1595.3, -247.4], [1553.5, -252.4], [1552.9, -247.1], [1553.3, -247.0]],
      base: 5.3, top: 19.79, skin: 'panel', edge: 'darkEdge',
      rows: [
        { y0: 9.4, y1: 11.2, w: 1.3, bay: 2.8, frame: 'green', walls: 'any' },
        { y0: 13.6, y1: 15.4, w: 1.3, bay: 2.8, frame: 'green', walls: 'any' }
      ]
    },
    {
      key: 'core', ring: [[1599.7, -273.4], [1592.9, -247.7], [1553.5, -252.4], [1552.9, -247.2], [1552.6, -247.3], [1554.3, -260.8], [1541.9, -261.0], [1542.1, -261.5], [1547.0, -261.6], [1559.8, -273.9], [1560.7, -272.9], [1566.8, -278.8], [1563.1, -282.6], [1562.7, -282.2], [1560.7, -284.2], [1564.1, -287.6], [1570.9, -280.5], [1577.2, -286.5], [1578.4, -285.2], [1582.7, -289.4], [1581.3, -290.9], [1585.7, -295.1], [1578.6, -302.4], [1579.0, -302.8], [1592.3, -305.9], [1587.4, -291.2], [1599.8, -287.1], [1597.7, -278.7]],
      base: 4.8, top: 18.12, skin: 'panel', edge: 'darkEdge',
      rows: [
        { y0: 7.4, y1: 9.2, w: 4.4, bay: 4.4, frame: 'green', walls: 'any' },
        { y0: 12.0, y1: 13.4, w: 1.3, bay: 2.8, frame: 'green', walls: 'any' },
        { y0: 15.0, y1: 16.4, w: 1.3, bay: 2.8, frame: 'green', walls: 'any' }
      ]
    },
    {
      key: 'office', ring: [[1555.2, -290.0], [1562.7, -282.2], [1557.0, -276.8], [1559.8, -273.9], [1547.0, -261.6], [1527.3, -261.3], [1523.8, -265.0], [1537.2, -277.9], [1539.6, -275.4], [1555.1, -290.1]],
      base: 4.8, top: 21.06, skin: 'slats', edge: 'greenEdge', plinth: 1.4,
      // the dark band between its two rows of windows
      band: { y0: 12.1, y1: 15.2 },
      rows: [
        { y0: 10.0, y1: 12.0, w: 1.5, bay: 2.7, frame: 'white', walls: 'any' },
        { y0: 15.4, y1: 17.6, w: 1.5, bay: 2.7, frame: 'white', walls: 'any' }
      ],
      // the firm's banner on its corner towards the yard and the street (south-west)
      banner: { wall: [[1527.3, -261.3], [1523.8, -265.0]], s0: 0.9, s1: 4.2, y0: 9.6, y1: 18.6 }
    },
    {
      key: 'wing', ring: [[1578.4, -285.2], [1582.7, -289.4], [1581.3, -290.9], [1585.7, -295.1], [1578.1, -303.0], [1563.1, -288.6], [1570.9, -280.5], [1577.2, -286.5]],
      base: 4.8, top: 20.81, skin: 'panel', edge: 'darkEdge',
      rows: [
        { y0: 8.2, y1: 9.6, w: 4.8, bay: 4.8, frame: 'green', walls: 'any' },
        { y0: 15.6, y1: 17.0, w: 1.3, bay: 2.6, frame: 'green', walls: 'any' },
        { y0: 18.4, y1: 19.8, w: 1.3, bay: 2.6, frame: 'green', walls: 'any' }
      ]
    },
    {
      key: 'annex', ring: [[1559.5, -294.1], [1563.9, -289.5], [1563.1, -288.6], [1564.1, -287.6], [1560.7, -284.2], [1555.2, -290.0]],
      base: 4.8, top: 17.65, skin: 'panel', edge: 'darkEdge',
      rows: [{ y0: 12.0, y1: 13.4, w: 1.3, bay: 2.6, frame: 'green', walls: 'any' }]
    },
    {
      key: 'siloHouse', ring: [[1604.2, -277.2], [1606.1, -285.0], [1599.8, -287.1], [1597.7, -278.7]],
      base: 6.5, top: 20.26, skin: 'panel', edge: 'darkEdge', rows: []
    },
    {
      key: 'tower', ring: [[1557.0, -276.8], [1563.1, -282.6], [1566.8, -278.8], [1560.7, -272.9]],
      base: 6.0, from: 18.0, top: 31.8, skin: 'concrete', edge: 'darkEdge', rows: [],
      // the firm's name high on its two broad sides
      names: [{ wall: [[1557.0, -276.8], [1563.1, -282.6]] }, { wall: [[1566.8, -278.8], [1560.7, -272.9]] }]
    },
    {
      key: 'hall', ring: [[1587.4, -291.2], [1642.0, -273.2], [1646.5, -287.2], [1604.1, -300.9], [1607.8, -314.4], [1592.7, -307.1]],
      base: 6.0, top: 26.51, skin: 'slats', edge: 'greenEdge', plinth: 0.8,
      open: { y1: 4.4, piers: 6.4, walls: 'meadow', above: 'ground' },
      rows: [
        { y0: 15.2, y1: 17.0, w: 2.4, bay: 3.2, frame: 'dark', walls: 'notSouth' },
        { y0: 20.6, y1: 22.3, w: 1.4, bay: 3.2, frame: 'dark', walls: 'notSouth' }
      ]
    },
    {
      key: 'hallNorth', ring: [[1604.1, -300.9], [1646.5, -287.2], [1650.8, -300.6], [1608.4, -314.3]],
      base: 6.0, top: 28.32, skin: 'slats', edge: 'greenEdge', plinth: 0.8,
      open: { y1: 4.4, piers: 6.4, walls: 'meadow', above: 'ground' },
      // the strip of glass over the lower roof on its south side
      clerestory: { y0: 26.75, y1: 28.0 },
      rows: [
        { y0: 15.2, y1: 17.0, w: 2.4, bay: 3.2, frame: 'dark', walls: 'notSouth' },
        { y0: 20.6, y1: 22.3, w: 1.4, bay: 3.2, frame: 'dark', walls: 'notSouth' }
      ]
    }
  ],
  // the silo: a white drum with a domed top
  silo: { c: [1600.7, -276.9], r: 3.5, y0: 18.0, y1: 34.9, dome: 1.25 },
  // The passage through the store's west bay: `width` along the street front from the store's west corner to its east
  // wall, which runs to the roof's inner `corner`; the posts `inset` from the roof's west edge, one every `every` m;
  // the joists under the roof `joists` apart; the banner on the east wall (m from its street end, m over the ground);
  // the stacks of timber before that wall ({ s0, s1 } from its street end, `out` deep, `h` high, `tarp`: covered)
  passage: {
    width: 9.6, corner: [1523.2, -242.8],
    posts: { inset: 2.6, every: 5.8, first: 0.5, size: 0.3 },
    joists: 1.2,
    banner: { s0: 2.4, s1: 17.8, y0: 0.3, y1: 4.7 },
    stacks: [{ s0: 4.4, s1: 8.6, out: 1.7, h: 1.5, tarp: true }, { s0: 9.6, s1: 13.0, out: 1.2, h: 1.1 }]
  },
  // the firm's board on its posts before the store's street side, at the passage's east wall
  board: { wall: [[1512.9, -219.5], [1560.7, -214.4]], s0: 9.9, s1: 12.1, out: 0.6, h: 4.2 },
  // the poster on the store's street side beside the board (m along the same wall, m over the ground)
  poster: { s0: 12.6, s1: 18.6, h: 4.3 }
};
export const FACING = facing;

/** The top of a volume over (x, z) */
export const topOf = (v, x, z) => (typeof v.top === 'function' ? v.top(x, z) : v.top);
/** Whether (x, z) lies in a volume other than `v` that reaches up to `y` */
export const coveredAt = (v, x, z, y) => KUENZLI.volumes.some((q) => q !== v && pointInRing(q.ring, x, z) && topOf(q, x, z) > y && (q.from ?? -Infinity) < y);

/** The passage's east wall seen from the passage: its frame's `a` the north end (the roof's inner corner), `n` west */
export function passageWall() {
  const [[ax, az], [bx, bz]] = STORE_FRONT, L = Math.hypot(bx - ax, bz - az), w = KUENZLI.passage.width;
  return wallFrame(KUENZLI.passage.corner, [ax + ((bx - ax) * w) / L, az + ((bz - az) * w) / L]);
}
/** How far (x, z) lies west of the passage's east wall, m (under the store's roof: that far into the passage) */
export const intoPassage = (x, z) => { const F = passageWall(); return (x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1]; };
/** The stretch [s0, s1] of one of the store's walls that stands in the passage (open from the ground to the slats), or null */
export function passageStretch(F) {
  const da = intoPassage(...F.a), db = intoPassage(...onWall(F, F.len)), eps = 0.05;
  if (Math.max(da, db) <= eps) return null;
  if (Math.min(da, db) >= -eps) return [0, F.len];
  const s = (F.len * da) / (da - db);
  return da > 0 ? [0, s] : [s, F.len];
}
/** The store's outline at the ground, without the passage: the player's walls (js/landmarks.js SURVEYED_FOOTPRINTS) */
export function storeGround() {
  const F = passageWall(), south = onWall(F, F.len), out = [];
  for (const p of STORE_RING) {
    if (intoPassage(...p) <= 0.05) out.push(p);
    else if (out[out.length - 1] !== south) out.push(south);
  }
  return out;
}
/** A point in the passage: `across` m east of the roof's west edge (along the street front's line), `along` m north of the street front */
export function inPassage(across, along) {
  const [[ax, az], [bx, bz]] = STORE_FRONT, L = Math.hypot(bx - ax, bz - az), [nx, nz] = STORE_RING[4];
  const W = Math.hypot(nx - ax, nz - az);
  return [ax + ((nx - ax) * along) / W + ((bx - ax) * across) / L, az + ((nz - az) * along) / W + ((bz - az) * across) / L];
}
/** The passage's length along the roof's west edge, m */
export const PASSAGE_LENGTH = Math.hypot(STORE_RING[4][0] - STORE_RING[3][0], STORE_RING[4][1] - STORE_RING[3][1]);

/** A volume's walls, turned outward ({ a, u, n, len } of js/spital-data.js wallFrame) */
export function wallsOf(v) {
  const R = outwardRing(v.ring), out = [];
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len > 0.05) out.push(F);
  }
  return out;
}

/** The frame of a wall named by its ends (as in the data; turned outward if need be) of volume `v` */
export function namedWall(v, [a, b]) {
  const F = wallFrame(a, b), m = onWall(F, F.len / 2, 0.3);
  return pointInRing(v.ring, ...m) ? wallFrame(b, a) : F;
}

/** Stretches [s0, s1] of a wall kept closed (the banner, the names) */
function closedStretches(v, F) {
  const out = [];
  const same = (G) => Math.hypot(G.a[0] - F.a[0], G.a[1] - F.a[1]) < 0.05 && Math.abs(G.len - F.len) < 0.05;
  if (v.banner) { const G = namedWall(v, v.banner.wall); if (same(G)) out.push([v.banner.s0 - 0.4, v.banner.s1 + 0.4]); }
  return out;
}

/**
 * The windows of every volume: { v, F, s, w, y0, y1, frame } (s the middle along the wall), on the walls the rows name,
 * a bay from each wall's middle outwards, not where another volume stands before the wall or a closed stretch is
 */
export function windows() {
  const out = [];
  for (const v of KUENZLI.volumes) for (const row of v.rows) for (const F of wallsOf(v)) {
    if (!facing[row.walls](F.n) || F.len < Math.min(row.w, row.bay) + 1) continue;
    const band = row.w >= row.bay;
    const closed = closedStretches(v, F);
    const place = (s0, s1) => {
      const s = (s0 + s1) / 2;
      if (closed.some(([a, b]) => s1 > a && s0 < b)) return;
      // (before it free at its middle and ends, under the volume's top)
      for (const t of [s0, s, s1]) {
        const [x, z] = onWall(F, t, 0.6);
        if (coveredAt(v, x, z, row.y0)) return;
        const [ix, iz] = onWall(F, t, -0.3);
        if (topOf(v, ix, iz) < row.y1 + 0.3) return;
      }
      out.push({ v, F, s, w: s1 - s0, y0: row.y0, y1: row.y1, frame: row.frame, band });
    };
    if (band) {
      // one band from end to end, 0.8 m in from the corners, split where something stands before it
      const step = row.bay;
      for (let s0 = 0.8; s0 + 1 < F.len - 0.8; s0 += step) place(s0, Math.min(s0 + step - 0.25, F.len - 0.8));
    } else {
      // from the wall's middle outwards
      const K = Math.floor((F.len / 2 - 0.8 - row.w / 2) / row.bay);
      for (let k = -K; k <= K; k++) { const s = F.len / 2 + k * row.bay; place(s - row.w / 2, s + row.w / 2); }
    }
  }
  return out;
}

/** The camera spots of the photographs (eye height over the ground at the spot, looking at the building) */
export const VIEWS = {
  store: [1503, 8.0, -206, 1540, 11, -226],
  office: [1514, 7.0, -247, 1537, 13, -268],
  meadow: [1568, 6.3, -368, 1585, 16, -290],
  meadowEast: [1590, 9.4, -352, 1615, 17, -300],
  street: [1590, 11.2, -196, 1560, 13, -232],
  passage: [1518.5, 8.3, -203, 1518.5, 12, -232]
};
