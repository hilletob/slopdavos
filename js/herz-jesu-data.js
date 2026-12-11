// The Herz-Jesu-Kirche (the Catholic church of Davos Dorf; js/herz-jesu.js): the nave under its big gabled roof, the
// porch before its east gable, the polygonal apse at its west end, the square bell tower by its south-west corner, the
// low wing under a lean-to roof along its south side. Pure data and frame maths, shared by the browser module and the
// tests.
//
// Sources: swissBUILDINGS3D (tile 11/1751/1018, batches 3: the nave, 18: the porch, 6: the apse, 5: the tower, 9: the
// wing), heights in the world frame (y = m a.s.l. − 1558, js/davos-frame.js). The survey's roofs are kept: the nave's
// ridge along its long axis with gables at both ends (eaves 18.9, ridge 23.9, a metre over all round), the porch's small
// gabled roof, the apse's hipped half-polygon, the tower's saddle roof with its gables east and west (eaves 37.0, ridge
// 39.4), the wing's lean-to with a hip at each end. The ground falls some 4 m from the apse (10.7) to the porch (6.2).
// OpenStreetMap's footprint is w118240367 (without the apse). The church stands 14.9° off the frame's axes: everything
// below is in its own frame, `a` m east (along the ridge) and `b` m south of the nave's middle (toWorld).
//
// The look after photographs found on the web (reference only): the east gable with the porch seen from the east and
// the north-east (cream-sand roughcast, the white sgraffito frieze under the rakes, the line across the gable foot, the
// monograms over it, the round window in its dotted ring, the porch's front covered in white diamonds on grey round a
// round-arched timber door with a fanlight, granite steps; the deep dark timber eaves on purlin ends), the tower and the
// wing from the south-west (grey rubble stone, a round-arched sound opening near the top, slits; the wing's door and
// barred windows; a round window in the nave's south wall over the wing's roof). The nave's north wall, the apse and
// the tower's north face are on no photograph: their windows are guessed.
import { groundHeight } from './terrain.js';
import { onWall, wallFrame } from './spital-data.js';

export const HERZ_JESU = {
  // swissBUILDINGS3D's buildings (their centres): left out of the streamed tiles
  exclude: [
    { x: 485.2, z: -969.9, r: 3 }, // the nave
    { x: 499.1, z: -966.1, r: 3 }, // the porch
    { x: 471.5, z: -973.5, r: 3 }, // the apse
    { x: 477.1, z: -962.2, r: 3 }, // the tower
    { x: 484.3, z: -958.3, r: 3 } // the wing
  ],
  osm: 'w118240367',
  origin: [485.2, -969.9], // the nave's middle (world x, z)
  east: [0.9666, 0.2563], // the direction of `a` (the direction of `b` is this turned a quarter to the south)
  base: 4.0, // how far down the walls reach (the ground: 6.0 at the porch, 10.8 at the apse)
  // The parts under gabled roofs: a rectangle each ([a0, a1, b0, b1]: west, east, north, south), the ridge along `a` at
  // b = axis, the eaves `over` m out from the walls (`front`: out from the gable)
  nave: { rect: [-12.1, 12.0, -7.77, 7.8], axis: 0, eaves: 18.9, over: 1.0, ridge: 23.9, front: 1.0 },
  porch: { rect: [12.0, 16.44, -2.69, 2.96], axis: 0.135, eaves: 12.7, over: 0.3, ridge: 14.6, front: 0.25, sill: 6.7 },
  tower: { rect: [-8.39, -3.32, 7.4, 11.64], axis: 9.52, eaves: 37.0, over: 0.27, ridge: 39.4, front: 0.25 },
  // the apse before the west gable: half a polygon (a, b), its roof hipped from the eaves to a short ridge
  apse: {
    ring: [[-12.1, 2.6], [-14.54, 2.51], [-16.24, 0.79], [-16.3, -1.37], [-14.88, -2.67], [-12.1, -2.69]],
    eaves: 20.9, over: 0.7, ridge: 23.3, ridgeB: -0.3, ridgeTo: -14.9, wallTop: 21.35
  },
  // the wing along the nave's south side, round the tower's foot: its outline (a, b); the lean-to from the eaves at
  // `eaveB` up to the nave's wall, hipped down to the eaves at its east end (from `hipA` on the nave's wall) and at its
  // west end (against the tower's south face, from `towerHip`)
  wing: {
    ring: [[-7.56, 11.64], [-7.56, 13.27], [11.28, 13.27], [11.28, 7.8], [-3.32, 7.8], [-3.32, 11.64]],
    eaves: 14.0, top: 16.4, eaveB: 13.8, west: -8.08, east: 11.8, hipA: 8.2, towerHip: -6.84, wallTop: 14.2
  },
  // The windows (a along the wall's line, heights world y): the nave's tall round-headed windows on the north (guessed)
  // and one west of the tower, the round ones over the wing's roof, the east gable's rose and small window, the apse's
  arch: { w: 1.3, y0: 13.0, y1: 17.1 },
  northArches: [-7.8, -2.6, 2.6, 7.8],
  southArches: [-10.25],
  oculus: { r: 0.7, y: 17.95 },
  southOculi: [-1.2, 2.4, 6.0, 9.6],
  rose: { r: 1.3, y: 16.6 },
  gable: { y0: 18.75, y1: 23.75, line: 19.3 },
  eastWindow: { b: 5.4, w: 0.6, y0: 8.3, y1: 9.0 },
  apseWindow: { w: 0.7, y0: 15.0, y1: 16.6 },
  // the tower: the sound openings (each side), the slits (side: heights)
  sound: { w: 1.1, y0: 33.6, y1: 35.8 },
  slits: { south: [17.6, 22.4, 27.2], west: [15.4, 20.4, 25.4], north: [24.2, 28.6], east: [19.0, 24.6] },
  slit: { w: 0.3, h: 0.9 },
  // the wing's south wall (s m from its west end): the door, the barred windows (sill over the highest ground along it)
  wingDoor: { s: 7.2, w: 1.15, h: 2.3 },
  wingWindows: [3.2, 10.6, 13.6, 16.6],
  wingWindow: { w: 1.0, h: 1.1 },
  // the porch's front: the door's width, the arch's radius over it
  door: { w: 1.7, h: 2.5, arch: 1.2 },
  // The forecourt before the porch, from the east gable to the Promenade (whose edge runs at a ≈ 39.8): asphalt between
  // two low walls of field stone under a flat coping, `half` m each side of the axis (the big spruce north of the porch
  // and the pine south of it stand behind them, as in the photographs); the walls step down with the ground, a
  // segment ~`seg` m long each, `height` m over the court; on the south wall the old board fence. The granite kerb at the
  // foot of the porch's steps, the street lamp by them, faint bays by the south wall, a worn patch in the middle
  forecourt: {
    a0: 12.0, a1: 37.0, half: 6.2, lift: 0.045,
    wall: { thick: 0.45, height: 1.0, seg: 3.0, coping: 0.08 },
    fence: { h: 1.05, post: 2.5 },
    kerb: { a: 17.79, w: 0.25, half: 2.4 },
    lamp: { a: 18.9, b: 3.9, h: 3.3 },
    bays: [21.5, 24.0, 26.5, 29.0], bay: 2.3,
    worn: { a: 27, b: 0.3, r: 7.5 }
  }
};

const K = HERZ_JESU;
/** The world point `a` m east and `b` m south of the nave's middle: [x, z] */
export function toWorld(a, b) {
  const [ex, ez] = K.east;
  return [K.origin[0] + a * ex - b * ez, K.origin[1] + a * ez + b * ex];
}
/** The church's frame of a world point: [a, b] */
export function toChurch(x, z) {
  const [ex, ez] = K.east, dx = x - K.origin[0], dz = z - K.origin[1];
  return [dx * ex + dz * ez, -dx * ez + dz * ex];
}
/** A rectangle's four walls ([a0, a1, b0, b1]), each a wallFrame (its left end first for someone before it) with its
 *  side's name */
export function rectWalls([a0, a1, b0, b1]) {
  const W = (side, p, q) => ({ side, ...wallFrame(toWorld(...p), toWorld(...q)) });
  return {
    north: W('north', [a1, b0], [a0, b0]),
    west: W('west', [a0, b0], [a0, b1]),
    south: W('south', [a0, b1], [a1, b1]),
    east: W('east', [a1, b1], [a1, b0])
  };
}
/** A rectangle's corners in the world, in the walls' order */
export const rectRing = ([a0, a1, b0, b1]) => [[a1, b0], [a0, b0], [a0, b1], [a1, b1]].map((p) => toWorld(...p));
/** A ring of the church's frame in the world, turned so that its walls run as wallFrame wants them (outside on −u.z, u.x) */
export function worldRing(ring) {
  const w = ring.map((p) => toWorld(...p));
  let s = 0;
  for (let i = 0; i < w.length; i++) { const p = w[i], q = w[(i + 1) % w.length]; s += p[0] * q[1] - q[0] * p[1]; }
  return s < 0 ? w : w.reverse();
}
/** How far along a wall (from its left end) a point of the church's frame lies */
export function alongWall(F, a, b) {
  const [x, z] = toWorld(a, b);
  return (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1];
}

/** A gabled roof's covering over a point `d` m across from its ridge's line (a part with rect, eaves, over, ridge) */
export function roofHeight(part, d) {
  const run = (part.rect[3] - part.rect[2]) / 2 + part.over;
  return part.ridge - (part.ridge - part.eaves) * Math.min(1, Math.abs(d) / run);
}
/** The height of a gabled part's long walls (the covering where it passes over them) */
export const wallTop = (part) => roofHeight(part, (part.rect[3] - part.rect[2]) / 2);
/** The wing's lean-to's covering over the point (a, b) of its main slope */
export const wingRoofY = (b) => {
  const W = K.wing;
  return W.eaves + ((W.top - W.eaves) * (W.eaveB - b)) / (W.eaveB - K.nave.rect[3]);
};

/** The outlines the walls stand on at the ground (world [x, z]): the nave, the porch, the apse, the tower, the wing */
export function footprints() {
  return [rectRing(K.nave.rect), rectRing(K.porch.rect), worldRing(K.apse.ring), rectRing(K.tower.rect), worldRing(K.wing.ring)];
}

/**
 * The decals on the walls: { wall, key, s0, s1, y0, y1 } (s along the wall from its left end, m; `wall` the part and
 * side, e.g. 'nave.north'). The arched and round windows also give the glass behind them: { glass: 'arch' | 'round' }.
 */
export function decals() {
  const out = [];
  const nv = rectWalls(K.nave.rect), tw = rectWalls(K.tower.rect), pc = rectWalls(K.porch.rect);
  const put = (wall, key, mid, w, y0, y1, glass = null) => out.push({ wall, key, s0: mid - w / 2, s1: mid + w / 2, y0, y1, glass });
  const A = K.arch;
  for (const a of K.northArches) put('nave.north', 'archWin', alongWall(nv.north, a, K.nave.rect[2]), A.w, A.y0, A.y1, 'arch');
  for (const a of K.southArches) put('nave.south', 'archWin', alongWall(nv.south, a, K.nave.rect[3]), A.w, A.y0, A.y1, 'arch');
  const O = K.oculus;
  for (const a of K.southOculi) put('nave.south', 'oculus', alongWall(nv.south, a, K.nave.rect[3]), O.r * 2, O.y - O.r, O.y + O.r, 'round');
  // the east gable: the rose over the porch, the frieze, the line and the monograms, the small window south of the porch
  const E = nv.east, R = K.rose, G = K.gable;
  put('nave.east', 'rose', E.len / 2, R.r * 2, R.y - R.r, R.y + R.r, 'round');
  put('nave.east', 'gable', E.len / 2, E.len, G.y0, G.y1);
  const EW = K.eastWindow;
  put('nave.east', 'smallWin', alongWall(E, K.nave.rect[1], EW.b), EW.w, EW.y0, EW.y1);
  // the porch: its front, an arched window in each side
  const P = K.porch;
  put('porch.east', 'porchFront', pc.east.len / 2, pc.east.len, P.sill, P.ridge - 0.2);
  const AW = K.apseWindow;
  for (const side of ['north', 'south']) put(`porch.${side}`, 'apseWin', pc[side].len / 2, 0.6, 8.2, 9.6, 'arch');
  // the apse: one window in each of its three outer faces
  for (const i of [1, 2, 3]) put(`apse.${i}`, 'apseWin', apseWalls()[i].len / 2, AW.w, AW.y0, AW.y1, 'arch');
  // the tower: the sound opening on each side, the slits
  for (const side of ['north', 'west', 'south', 'east']) {
    const F = tw[side];
    put(`tower.${side}`, 'sound', F.len / 2, K.sound.w, K.sound.y0, K.sound.y1);
    K.slits[side].forEach((y) => put(`tower.${side}`, 'slit', F.len / 2, K.slit.w, y, y + K.slit.h));
  }
  // the wing's south wall: the door a step over the ground before it, the barred windows over the highest ground along
  // the wall, and where the ground falls away under them a small cellar window; its east wall: two windows
  const ws = wingWalls();
  const D = K.wingDoor, foot = groundHeight(...onWall(ws.south, D.s, 0.6)) + 0.15;
  put('wing.south', 'wingDoor', D.s, D.w, foot, foot + D.h);
  const WW = K.wingWindow, sill = groundAlong(ws.south).hi + 0.9;
  for (const s of K.wingWindows) {
    put('wing.south', 'grilleWin', s, WW.w, sill, sill + WW.h);
    const g = Math.max(groundHeight(...onWall(ws.south, s - 0.4, 0.4)), groundHeight(...onWall(ws.south, s + 0.4, 0.4)));
    if (g + 0.35 < sill - 1.6) put('wing.south', 'cellarWin', s, 0.8, g + 0.35, g + 0.85);
  }
  const eastSill = groundAlong(ws.east).hi + 0.9;
  for (const t of [0.3, 0.7]) put('wing.east', 'grilleWin', ws.east.len * t, WW.w, eastSill, eastSill + WW.h);
  return out;
}

/** The ground along a wall half a metre before it: { lo, hi } */
export function groundAlong(F) {
  let lo = Infinity, hi = -Infinity;
  const n = Math.max(2, Math.ceil(F.len / 1.5));
  for (let i = 0; i <= n; i++) { const y = groundHeight(...onWall(F, (F.len * i) / n, 0.5)); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  return { lo, hi };
}

/** The apse's walls (outward, from the nave's north-west corner round to the south-west one): wallFrames */
export function apseWalls() {
  const r = K.apse.ring.map((p) => toWorld(...p));
  // (the ring runs from the south end at the nave's wall to the north end; outward the walls run north → south)
  const out = [];
  for (let i = r.length - 1; i > 0; i--) out.push(wallFrame(r[i], r[i - 1]));
  return out;
}

/** The wing's free walls: the south wall (its left end the west one), the east wall, the west wall */
export function wingWalls() {
  const W = K.wing.ring;
  return {
    south: wallFrame(toWorld(...W[1]), toWorld(...W[2])),
    east: wallFrame(toWorld(...W[2]), toWorld(...W[3])),
    west: wallFrame(toWorld(...W[0]), toWorld(...W[1]))
  };
}

/** The forecourt's walls: { north, south }, each a wallFrame along its line from the gable to the street (north: from
 *  the street back), `n` out of the court, the court's face on the line (o = 0), the wall `thick` m out from it */
export function forecourtWalls() {
  const Q = K.forecourt;
  return {
    north: wallFrame(toWorld(Q.a1, -Q.half), toWorld(Q.a0, -Q.half)),
    south: wallFrame(toWorld(Q.a0, Q.half), toWorld(Q.a1, Q.half))
  };
}
/** A forecourt wall's segments: { s0, s1, top, low } (top: the coping's top, `height` over the court at its middle;
 *  low: the lowest ground on either side, the foot of its stones' face) */
export function wallSegments(F) {
  const W = K.forecourt.wall, n = Math.max(1, Math.round(F.len / W.seg)), out = [];
  for (let i = 0; i < n; i++) {
    const s0 = (F.len * i) / n, s1 = (F.len * (i + 1)) / n, mid = (s0 + s1) / 2;
    const top = Math.round((groundHeight(...onWall(F, mid, -0.6)) + W.height) * 10) / 10;
    let low = Infinity;
    for (const s of [s0, mid, s1]) for (const o of [-0.3, W.thick + 0.3]) low = Math.min(low, groundHeight(...onWall(F, s, o)));
    out.push({ s0, s1, top, low });
  }
  return out;
}
/** Is the point (a, b) of the church's frame on the forecourt's asphalt (between the walls, east of the gable, off the
 *  porch)? */
export function onForecourt(a, b) {
  const Q = K.forecourt, P = K.porch.rect;
  if (a < Q.a0 || a > Q.a1 || Math.abs(b) > Q.half) return false;
  return !(a < P[1] && b > P[2] && b < P[3]);
}

export { onWall, wallFrame };
