import { onWall, wallFrame } from './spital-data.js';

// The Schatzalpbahn's top station (Bobbahnstrasse 21, 1861 m) and the covered white way from it to the Berghotel's
// entrance. swissBUILDINGS3D has of the station one hipped block, 3 m too low, and of the way a roof without posts; the
// shape here is read off the measured surface (swissSURFACE3D, 0.5 m), which shows every roof. Pure data and maths, for
// the tests; js/schatzalp-bergstation.js builds it.
//
// The station's own frame: `s` along its valley front, from the north-east corner to the south-west, `t` into the slope,
// the way the cars come in (they run on s = 9). Heights: m a.s.l. − 1558.
//
// After photographs (looked at, none kept in the repo): the white front with its round arch over the track, the steps on
// the arch's right, the brown door and the small arched niche on the terrace left of it
// (ckkaempfe.de/bahn/companies/standseilbahn/schatzalpbahn.html, January 2019; seilbahne.ch/davos-schatzalp); the kiosk
// of round logs under the big roof's end with its boards (schatzalp.ch/en/funicular); the way's white posts with curved
// braces, its railing, the oval sign (Commons: "Schatzalp-Hotel 1992.jpg", "Blick zum Hotel Schatzalp.jpg").
// Guessed: the north-east and the rear walls, the windows of the upper block and of the northern block, how the walls are
// split between plaster and timber beside the front, the terrace on the south-west corner.
const ORIGIN = [-1066.2, -587.3], S = [-0.7609, 0.6489], T = [-0.6489, -0.7609];
/** World [x, z] of a point in the station's frame */
export const toWorld = (s, t) => [ORIGIN[0] + S[0] * s + T[0] * t, ORIGIN[1] + S[1] * s + T[1] * t];
/** … and back: [s, t] */
export const toStation = (x, z) => { const dx = x - ORIGIN[0], dz = z - ORIGIN[1]; return [dx * S[0] + dz * S[1], dx * T[0] + dz * T[1]]; };

/**
 * A wall's frame by the way it faces, and where a place along it lies in that frame: 'front' (to the valley) and 'back'
 * stand on a t and run along s, 'sw' and 'ne' stand on an s and run along t. Returns { F, at(v) }
 */
export function face(kind, plane) {
  if (kind === 'front') return { F: wallFrame(toWorld(60, plane), toWorld(-20, plane)), at: (s) => 60 - s };
  if (kind === 'back') return { F: wallFrame(toWorld(-20, plane), toWorld(60, plane)), at: (s) => s + 20 };
  if (kind === 'sw') return { F: wallFrame(toWorld(plane, 60), toWorld(plane, -20)), at: (t) => 60 - t };
  return { F: wallFrame(toWorld(plane, -20), toWorld(plane, 60)), at: (t) => t + 20 };
}

const ridge = 17.5, wingRidge = 7.7;
/** The big roof's height over t (its valley side, its ridge, its rear side), and the south-west wing's */
export const mainRoof = (t) => (t <= ridge ? 305.55 + 0.266 * t : 310.2 - 0.236 * (t - ridge));
export const wingRoof = (t) => (t <= wingRidge ? 305.55 + 0.266 * t : 307.6 - 0.24 * (t - wingRidge));

export const BERGSTATION = {
  osm: 'w117012176',
  // (the tile 11/1742/1015: 2 the hipped block; 1 and 6 the storeys above it, 5 a house with a gable where the flat northern
  // block stands: all four stood in the new walls and roofs)
  exclude: [{ x: -1091.6, z: -577.4, r: 2 }, { x: -1085.2, z: -592.2, r: 1 }, { x: -1085.2, z: -587.7, r: 1 }, { x: -1091.4, z: -614.7, r: 1 }],
  foot: 288, // the walls' foot, in the slope
  track: 9, // the cars' s
  // the arch in the front: from–to in s, where its curve springs, a half circle over it
  arch: { from: 5.4, to: 10.9, spring: 298.65, deep: 0.45 },
  restaurant: 302.4, // the underside of the restaurant's floor, which stands out over the white wall
  jut: 0.6,
  ridge, wingRidge,
  main: { s0: 4.6, s1: 20.4, back: 34.3, eaves: 0.9 },
  wing: { s0: 20.4, s1: 30.9, t0: 0.8, t1: 15.4, hip: 27, eave: 32.4 },
  strip: { s0: 0, s1: 4.6, t1: 30.3, top: 306.15 }, // the flat roof along the north-east side
  notch: { s0: 4.6, s1: 7.6, t0: ridge, t1: 30.3, top: 306.45 }, // … and its wider rear part
  block: { s0: 7.6, s1: 18.4, t0: 17.5, t1: 29.4, top: 312.1 }, // the storeys standing out of the big roof
  north: { s0: -5, s1: 7.2, t0: 30.3, t1: 43.5, top: 308.7 },
  corner: { s0: -4.5, s1: 0, t0: 26.2, t1: 30.3, top: 307.6 },
  kiosk: { s: 19.4, from: 29.8, to: 34, sill: 304.35, head: 305.75, floor: 303.3 },
  entrance: { from: 26.4, to: 29.2, top: 305.55 },
  terrace: { s1: 34.8, t0: 6, t1: 14.5, deck: 303.5, rail: 304.5 },
  // the ledge left of the arch, before the brown door and the niche
  ledge: { from: 12.4, to: 19, out: 2.2, y: 297.5 },
  door: { s: 14.3, half: 0.6, h: 2.2 }, niche: { s: 17.4, half: 0.75, h: 2.1 }
};

/** The covered way's axis from its east end (the sign) to the solarium's low annex, its roof and its posts */
export const WAY = {
  osm: 'w425943697',
  from: [-1107.55, -581.5], to: [-1122.35, -578.5], half: 1.65,
  roof: { high: 307.35, low: 307.0, thick: 0.16, over: 0.3 }, // (high on the valley side)
  bays: 5, post: 0.09, rail: 1.0, inset: 0.9 // (the first posts stand back from the footpath at the east end)
};
/** The way's frame: s along it from the sign, `n` to the valley side */
export const wayFrame = () => wallFrame(WAY.to, WAY.from);
/** The posts: { s (in wayFrame), side: 1 valley, −1 forecourt } */
export function wayPosts() {
  const F = wayFrame(), out = [];
  for (let i = 0; i <= WAY.bays; i++) for (const side of [1, -1]) out.push({ s: 0.25 + (F.len - WAY.inset - 0.25) * i / WAY.bays, side });
  return out;
}

const box = (kind, plane, a, b, top) => ({ kind, plane, from: Math.min(a, b), to: Math.max(a, b), top });
/** The station's walls a player meets: { kind, plane, from, to, top }; the arch and the track behind it stay open */
export function solidWalls() {
  const { arch: A, wing: W, main: M, north: N, terrace: D, entrance: E, corner: C } = BERGSTATION, hall = 20.2;
  return [
    box('front', 0, 0, A.from, 305), box('front', 0, A.to, W.s0 + 2.7, 305), box('front', W.t0, W.s0 + 2.7, W.s1, 305),
    box('sw', D.s1, D.t0, D.t1, D.rail), box('front', D.t0, W.s1, D.s1, D.rail), box('back', D.t1, W.s1, D.s1, D.rail),
    box('sw', W.s1, D.t1, W.t1, 306), box('back', W.t1, W.s0, W.s1, 306),
    box('sw', M.s1, W.t1, E.from - 0.4, 309), box('sw', M.s1 - 1, E.from - 0.4, M.back, 306.5), box('back', M.back, N.s1, M.s1 - 1, 306.4),
    box('sw', N.s1, M.back, N.t1, N.top), box('back', N.t1, N.s0, N.s1, N.top), box('ne', N.s0, C.t0, N.t1, N.top),
    box('front', C.t0, N.s0, 0, C.top), box('ne', 0, 0, C.t0, 306),
    // the hall round the track: its two sides and its end
    box('ne', 11.75, 0, hall, 305), box('sw', 3.55, 0, hall, 305), box('front', hall, 3.55, 11.75, 306)
  ];
}

/** A collider (js/controllers.js) of a stretch from–to along a wall's frame, `thick` behind its plane */
export function wallCollider(F, a, b, thick, y0, y1) {
  const [cx, cz] = onWall(F, (a + b) / 2, -thick / 2), hx = Math.abs(b - a) / 2, hz = thick / 2, cs = F.u[0], sn = -F.u[1];
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}
export { onWall };
