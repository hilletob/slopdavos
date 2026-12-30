import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, fade, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  BAY, HOUSES, STOREY, WIN, isFlat, onWall, pointInRing, roofAt, roofPlane, roofPolyY, storeyOf, wallFoot, wallFrame, wallOf, wallOn, wallTop, winOf
} from './boertjistrasse-data.js';

export { HOUSES };

// The houses along the Börtjistrasse in Davos Dorf rebuilt by hand (js/boertjistrasse-data.js), standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as boxes in the town's look: each house on its surveyed walls
// and roof faces (the hillside houses step up the slope in volumes of their own, the survey's walls between them kept),
// its render's colour (a wall may have one of its own: the new blocks' stone ends and loggias), logs on the chalets' top storeys and boards in the pensions' gables, windows drawn by the walls'
// material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid) with the
// shutters of their house, the lowest windows over the ground along each bay (the slope is steep: the uphill walls are
// mostly buried), the gables' windows, roofs with their fascias and soffits, railings round the terraces on the lower
// wings, balconies down the slope, a door towards the street with its step, chimneys, a grey plinth. One merged mesh per
// material for the whole street: the walls (their colours as vertex colours), the dark, the brown and the tiled roofs,
// the trim (vertex colours) and the gable windows' glass.

for (const h of HOUSES) excludeBuildings(h.exclude);
// (the player's walls on the surveyed walls at the ground, one outline per house: js/landmarks.js)
for (const h of HOUSES) SURVEYED_FOOTPRINTS.set(h.id, [h.outline]);

const S = STOREY;
// v of a wall: nominal metres up its house's storeys' grid (a house's storey drawn as S; the ground floor's foot at 40
// storeys); closed walls carry v − CLOSED, timber ± TIMBER (all multiples of a storey: the window grid's place stays)
const UP = 40 * S, CLOSED = 300 * S, TIMBER = 1000 * S;
const vOf = (house, y) => ((y - house.floor) * S) / storeyOf(house) + UP;
// aHalf: the half length the bays are laid out on (in the house's scaled metres), + 1000 × the shutters' kind +
// 10000 × the house's index (its lit windows of its own)
const halfCode = (hi, house, half) => half + 1000 * house.shutters + 10000 * hi;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const ROOF = [0.1, 0.096, 0.092], BROWN = [0.17, 0.085, 0.05], TILES = [0.42, 0.13, 0.06], FRAME_C = [0.6, 0.6, 0.57];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
  M.brown = SIMPLE_SKINS.snowRoof(BROWN, 0.8);
  M.tiles = SIMPLE_SKINS.snowRoof(TILES, 0.8);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.02 });
  M.glass = SIMPLE_SKINS.glow([0.03, 0.036, 0.042], 0.1, 0.5, [1.0, 0.8, 0.56], 0.3);
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the houses' colours from the vertices, a window per bay and floor, lit at night)
    M.walls = SIMPLE_SKINS.windowed([1, 1, 1], S, WIN.lo / S, WIN.hi / S, 0.85, 0.3, { bay: BAY, half: WIN.half });
    M.walls.vertexColors = true;
    return M;
  }
  const fine = fade(8, 28), near = fade(40, 160), glow = nightGlow();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
  const U = uv().x, V = uv().y, A = attribute('aHalf', 'float');
  const hi = floor(A.add(0.5).div(10000)), rest = A.sub(hi.mul(10000)), kind = floor(rest.add(0.5).div(1000)), half = rest.sub(kind.mul(1000));
  const logs = step(2000, V).add(step(V, -2000));
  const bay = floor(U.div(BAY).add(0.5)), bu = U.sub(bay.mul(BAY));
  const storey = floor(V.div(S)), fv = V.sub(storey.mul(S));
  // (a window and its shutters fit in the wall)
  const open = step(abs(bay.mul(BAY)).add(WIN.half + 0.45), half);
  const rect = (hw, lo, hiY) => rectMask(bu, fv, hw, lo, hiY);
  // the render with a little weathering; logs or boards: a course every 0.2 m (nominal), each a shade of its own, dark joints
  const base = attribute('color', 'vec3');
  const render = base.mul(mix(float(0.95), float(1.05), worldNoise(0.4)));
  const course = V.div(0.2).floor(), fc = fract(V.div(0.2));
  const joint = smoothstep(0.12, 0.0, fc).max(smoothstep(0.88, 1.0, fc)).mul(fine).mul(0.45);
  const wood = base.mul(hash(course.mul(17.3)).mul(0.3).add(0.85)).mul(float(1).sub(joint));
  const wall = mix(render, wood, logs);
  // the shutters beside each window: green, white, brown or dark red by the house (none on kinds 0, 5 and 6)
  const sh = rect(WIN.half + 0.5, WIN.lo, WIN.hi).sub(rect(WIN.half + 0.06, WIN.lo - 0.02, WIN.hi + 0.02)).max(0)
    .mul(open).mul(step(0.5, kind)).mul(step(kind, 4.5));
  const slats = smoothstep(0.02, 0.0, abs(fract(fv.div(0.09)).sub(0.5)).sub(0.4)).mul(fine).mul(0.25);
  const shC = mix(mix(mix(vec3(0.05, 0.16, 0.07), vec3(0.58, 0.58, 0.55), step(1.5, kind)), vec3(0.17, 0.085, 0.045), step(2.5, kind)),
    vec3(0.3, 0.045, 0.035), step(3.5, kind)).mul(float(1).sub(slats));
  // a window: a white frame, a post and a rail (four panes), a sill under it, a curtain drawn in some
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.07, lo: WIN.lo - 0.09, hi: WIN.lo } });
  const win = sunk.win;
  const rail = WIN.lo + (WIN.hi - WIN.lo) * 0.62;
  const bars = smoothstep(0.035, 0.02, abs(sunk.u)).max(smoothstep(0.03, 0.018, abs(sunk.v.sub(rail))));
  const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07).mul(float(1).sub(bars.mul(fine))).mul(open);
  const sill = sunk.flat(rect(WIN.half + 0.07, WIN.lo - 0.09, WIN.lo).mul(open).mul(near));
  const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(hi.mul(13.1)));
  const drawn = step(0.6, id).mul(mix(float(0.3), float(0.7), step(0.85, id)));
  const span = WIN.hi - WIN.lo - 0.14;
  const curtain = step(float(WIN.hi - 0.07).sub(drawn.mul(span)), sunk.v).mul(pane).mul(near);
  const glassC = mix(vec3(0.02, 0.024, 0.028), vec3(0.06, 0.075, 0.09), worldNoise(0.07));
  let c = mix(wall, shC, sh);
  c = mix(c, vec3(0.3, 0.29, 0.27), sill);
  // (frames: white; anthracite (kind 5) or larch (kind 6) on the new houses without shutters)
  const frameC = mix(mix(vec3(...FRAME_C), vec3(0.045, 0.045, 0.05), step(4.5, kind)), vec3(0.2, 0.1, 0.045), step(5.5, kind));
  c = mix(c, frameC, win);
  c = mix(c, glassC, pane);
  c = mix(c, vec3(0.55, 0.52, 0.46), curtain);
  sunk.finish(m, c, vec3(0.3, 0.29, 0.27));
  const shiny = pane.mul(float(1).sub(curtain));
  m.roughnessNode = mix(float(0.88), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  // (houses of flats and pensions: a window lit here and there in the evening, fewer towards midnight)
  m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 59, { share: 0.3, late: 0.1, tone: twoTones([1.0, 0.82, 0.6], [0.9, 0.92, 1.0], 0.75) })
    .mul(pane).mul(mix(float(1), float(0.55), curtain)).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, id);
  M.walls = m;
  return M;
}

// --- Geometry helpers ------------------------------------------------------------------------------------------------------
const TRIM = {
  plinth: [0.22, 0.215, 0.205], frame: FRAME_C, soffit: [0.09, 0.05, 0.028], fascia: [0.11, 0.058, 0.03],
  coping: [0.34, 0.335, 0.32], concrete: [0.36, 0.35, 0.33], timber: [0.14, 0.072, 0.038], metal: [0.2, 0.21, 0.22],
  glassRail: [0.2, 0.25, 0.27], black: [0.025, 0.025, 0.027], larch: [0.3, 0.15, 0.065], sill: [0.3, 0.29, 0.27], slab: [0.5, 0.5, 0.48], chimney: [0.42, 0.41, 0.39], cap: [0.12, 0.12, 0.12]
};
const SKIN = { roof: 'roof', brown: 'brown', tiles: 'tiles' };
const DOOR_C = [0.2, 0.1, 0.05];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-5;
/** A quad (a, b, c, d) whose first corner may sit on its last (a triangle): turned so that its normal comes from two edges */
function quad(B, bucket, pts, uvs, opt) {
  const k = same(pts[0], pts[3]) ? 1 : same(pts[0], pts[1]) ? 2 : 0;
  const r = (q) => [q[k], q[(k + 1) % 4], q[(k + 2) % 4], q[(k + 3) % 4]];
  B.quad(bucket, ...r(pts), uvs && r(uvs), opt);
}
/** A quad facing away from `centre` (its corners turned round if they face it) */
function quadOut(B, bucket, pts, centre, opt = {}) {
  const [a, b, c, d] = pts;
  const n = cross(sub(b, a), sub(d, a)), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
  quad(B, bucket, dot(n, sub(m, centre)) >= 0 ? [a, b, c, d] : [a, d, c, b], undefined, opt);
}
/** A triangle facing up (or down) whichever way its corners run */
function triUp(B, bucket, [a, b, c], up, opt = {}) {
  const n = cross(sub(b, a), sub(c, a));
  if (Math.hypot(...n) < 1e-6) return;
  B.tri(bucket, ...((n[1] >= 0) === up ? [a, b, c] : [a, c, b]), undefined, opt);
}
/** A quad facing up (or down), as two triangles */
// The highest ground along a wall from s0 to s1, half a metre out of it
function groundAlong(F, s0 = 0, s1 = F.len) {
  let hi = -Infinity;
  const n = Math.max(2, Math.ceil((s1 - s0) / 0.5));
  for (let k = 0; k <= n; k++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * k) / n, 0.5)));
  return hi;
}
/** The foot of the lowest storey of a house whose windows stand `y` or higher */
function storeyFrom(house, y) {
  const st = storeyOf(house), k = Math.ceil((y - winOf(house).lo - house.floor) / st - 1e-9);
  return house.floor + k * st;
}
/** The foot of the highest storey whose windows fit under `top` */
function storeyUnder(house, top) {
  const st = storeyOf(house), W = winOf(house);
  return house.floor + Math.floor((top - 0.2 - W.hi - house.floor) / st + 1e-9) * st;
}

// --- The walls ---------------------------------------------------------------------------------------------------------------
// One wall: its top and foot sampled every 0.25 m, cut into runs where both are straight and at the bays' edges (each bay
// its lowest window over its own ground, its highest under its own top), each piece into slices at the levels where its
// look changes (the windows' band, the logs, the door's storey); the gables' windows as trim over the band; the plinth
export function wallLayout(house, W) {
  const F = wallOf(W), scale = house.bay || 1, st = storeyOf(house), Wn = winOf(house);
  const n = Math.max(1, Math.ceil(F.len / 0.25));
  const sK = [], top = [], bot = [];
  for (let k = 0; k <= n; k++) {
    const s = (F.len * k) / n;
    sK.push(s); top.push(wallTop(W, s)); bot.push(wallFoot(house, W, s));
  }
  const mid = F.len / 2, w = BAY * scale;
  // the pieces between the bays' edges
  const qs = [0];
  for (let k = Math.floor(-mid / w - 0.5); ; k++) { const q = mid + (k + 0.5) * w; if (q >= F.len - 1e-4) break; if (q > 1e-4) qs.push(q); }
  qs.push(F.len);
  const at = (arr, s) => { const f = (s / F.len) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i; return arr[i] + (arr[i + 1] - arr[i]) * t; };
  const pieces = [];
  for (let i = 0; i + 1 < qs.length; i++) {
    const a = qs[i], b = qs[i + 1];
    let tMin = Infinity, bMax = -Infinity;
    for (let k = 0; k <= n; k++) if (sK[k] >= a - 1e-6 && sK[k] <= b + 1e-6) { tMin = Math.min(tMin, top[k]); bMax = Math.max(bMax, bot[k]); }
    tMin = Math.min(tMin, at(top, a), at(top, b)); bMax = Math.max(bMax, at(bot, a), at(bot, b));
    const covered = bMax > house.base + 0.01;
    const clear = Math.max(0.15, (house.plinth || 0) + 0.1);
    const from = covered ? bMax + 0.3 : groundAlong(F, a, b) + clear;
    const win0 = W.closed ? Infinity : storeyFrom(house, from);
    const last = storeyUnder(house, tMin);
    // (a bay too narrow for a window has none: the material draws windows only where one fits)
    pieces.push({ a, b, win0, bandTop: last >= win0 - 1e-6 ? last + Wn.hi + 0.2 : -Infinity });
  }
  return { F, sK, top, bot, pieces, mid, st, Wn };
}

function wall(B, hi, house, W) {
  const { F, sK, top, bot, pieces, mid, st, Wn } = wallLayout(house, W);
  const scale = house.bay || 1, n = sK.length - 1, half = mid / scale;
  const tBand = house.timber ? house.timber.from : Infinity;
  // the doors on this wall: their bays without windows on the door's storey
  const doorBays = (house.doors || []).filter((Dr) => wallOn(house, Dr.on) === W).map((Dr) => {
    const k = Math.round((Dr.s - mid) / (BAY * scale));
    return [Math.max(0, mid + (k - 0.5) * BAY * scale), Math.min(F.len, mid + (k + 0.5) * BAY * scale), Dr];
  });
  // runs where top and foot are straight
  const runs = [];
  let k0 = 0;
  const straight = (a, b) => {
    for (let k = a + 1; k < b; k++) {
      const f = (sK[k] - sK[a]) / (sK[b] - sK[a]);
      if (Math.abs(top[a] + (top[b] - top[a]) * f - top[k]) > 0.01 || Math.abs(bot[a] + (bot[b] - bot[a]) * f - bot[k]) > 0.01) return false;
    }
    return true;
  };
  for (let k = 1; k <= n; k++) if (!straight(k0, k)) { runs.push([k0, k - 1]); k0 = k - 1; }
  runs.push([k0, n]);
  for (const [ka, kb] of runs) {
    const sa = sK[ka], sb = sK[kb];
    if (sb - sa < 1e-6) continue;
    const T = (s) => top[ka] + ((top[kb] - top[ka]) * (s - sa)) / (sb - sa), Bt = (s) => bot[ka] + ((bot[kb] - bot[ka]) * (s - sa)) / (sb - sa);
    for (const P of pieces) {
      const pa = Math.max(sa, P.a), pb = Math.min(sb, P.b);
      if (pb - pa < 1e-5) continue;
      const door = doorBays.find(([d0, d1]) => pa >= d0 - 1e-6 && pb <= d1 + 1e-6);
      const doorTop = door ? P.win0 + st : -Infinity;
      const levels = [P.win0, P.bandTop, tBand, doorTop].filter((y) => Number.isFinite(y)).sort((p, q) => p - q);
      const cuts = [pa, pb];
      for (const L of levels) for (const f of [T, Bt]) {
        const ya = f(pa), yb = f(pb);
        if ((ya - L) * (yb - L) < 0) cuts.push(pa + ((L - ya) / (yb - ya)) * (pb - pa));
      }
      // (and where the foot meets the top)
      if ((T(pa) - Bt(pa)) * (T(pb) - Bt(pb)) < 0) cuts.push(pa + ((Bt(pa) - T(pa)) / ((T(pb) - T(pa)) - (Bt(pb) - Bt(pa)))) * (pb - pa));
      cuts.sort((p, q) => p - q);
      const edges = [-Infinity, ...levels, Infinity];
      for (let j = 0; j + 1 < cuts.length; j++) {
        const s0 = cuts[j], s1 = cuts[j + 1];
        if (s1 - s0 < 1e-4) continue;
        for (let e = 0; e + 1 < edges.length; e++) {
          const lo = edges[e], up = edges[e + 1];
          const a0 = Math.max(Bt(s0), lo), a1 = Math.min(T(s0), up), b0 = Math.max(Bt(s1), lo), b1 = Math.min(T(s1), up);
          if (a1 - a0 < 0.002 && b1 - b0 < 0.002) continue;
          const ym = (Math.max(a0, b0) + Math.min(a1, b1)) / 2, yc = (a0 + a1 + b0 + b1) / 4;
          const open = ym >= P.win0 - 1e-6 && ym <= P.bandTop + 1e-6 && !(door && ym < doorTop);
          const wood = yc >= tBand;
          const colour = wood ? house.timber.colour : W.colour || house.colour;
          const off = (wood ? (open ? TIMBER : -TIMBER) : 0) - (open ? 0 : CLOSED);
          const Pt = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
          const V = (y) => vOf(house, y) + off, Uu = (s) => (s - mid) / scale;
          // (an end where the foot meets the top: its two corners one point)
          const A0 = Math.min(a0, a1), A1 = Math.max(a0, a1), B0 = Math.min(b0, b1), B1 = Math.max(b0, b1);
          quad(B, 'walls', [Pt(s0, A0), Pt(s1, B0), Pt(s1, B1), Pt(s0, A1)],
            [[Uu(s0), V(A0)], [Uu(s1), V(B0)], [Uu(s1), V(B1)], [Uu(s0), V(A1)]],
            { half: open ? halfCode(hi, house, half) : 0, colour });
        }
      }
    }
  }
  // the gable's windows: over the bays' band where the gable is wide and high enough
  if (!W.closed && Math.max(...top) - Math.min(...top) > 1.5) {
    const bandAt = (s) => (pieces.find((P) => s >= P.a - 1e-6 && s <= P.b + 1e-6) || { bandTop: Infinity }).bandTop;
    for (let y = storeyFrom(house, Math.min(...top) - st); y + Wn.hi + 0.3 < Math.max(...top); y += st) {
      const need = y + Wn.hi + 0.3;
      let g0 = null, g1 = null;
      for (let k = 0; k <= n; k++) {
        if (top[k] >= need && bot[k] < y + Wn.lo - 0.1 && bandAt(sK[k]) < y + Wn.lo) { if (g0 === null) g0 = sK[k]; g1 = sK[k]; }
      }
      if (g0 === null || g1 - g0 < 1.6) continue;
      const m = (g0 + g1) / 2, list = g1 - g0 > 4.6 ? [m - 1.15, m + 1.15] : [m];
      for (const s of list) gableWindow(B, F, s, y + Wn.lo, y + Wn.hi);
    }
  }
  plinth(B, house, F, sK, bot);
}
// A window in a gable: its white frame, a post, its glass (lit at night)
function gableWindow(B, F, s, lo, up) {
  const h = WIN.half;
  B.box('trim', F, s - h - 0.07, s + h + 0.07, 0, 0.05, lo - 0.07, up + 0.07, TRIM.frame);
  B.box('trim', F, s - 0.035, s + 0.035, 0.08, 0.11, lo, up, TRIM.frame);
  const P = (q, yy) => { const [x, z] = onWall(F, q, 0.08); return [x, yy, z]; };
  B.quad('glass', P(s - h, lo), P(s + h, lo), P(s + h, up), P(s - h, up));
  B.box('trim', F, s - h - 0.1, s + h + 0.1, 0, 0.14, lo - 0.12, lo - 0.05, TRIM.sill);
}
// A plinth of grey render along a wall's foot, `plinth` m over the ground where the wall stands on it
function plinth(B, house, F, sK, bot) {
  const h = house.plinth || 0.3, n = Math.max(1, Math.ceil(F.len / 1.0));
  for (let k = 0; k < n; k++) {
    const a = (F.len * k) / n, b = (F.len * (k + 1)) / n;
    const ia = Math.round((a / F.len) * (sK.length - 1)), ib = Math.round((b / F.len) * (sK.length - 1));
    if (bot[ia] > house.base + 0.01 || bot[ib] > house.base + 0.01) continue;
    const ga = groundHeight(...onWall(F, a, 0.3)) + h, gb = groundHeight(...onWall(F, b, 0.3)) + h;
    const P = (s, y) => { const [x, z] = onWall(F, s, 0.03); return [x, y, z]; };
    quad(B, 'trim', [P(a, house.base), P(b, house.base), P(b, Math.max(gb, house.base + 0.2)), P(a, Math.max(ga, house.base + 0.2))], undefined, { colour: TRIM.plinth });
  }
}

// --- Roofs ------------------------------------------------------------------------------------------------------------------
/** The frame along a roof polygon's edge a→b (or b→a) whose n leaves the polygon */
function edgeOut(P, a, b) {
  const F = wallFrame([a[0], a[2]], [b[0], b[2]]), ring = P.map((q) => [q[0], q[2]]);
  return pointInRing(ring, ...onWall(F, F.len / 2, 0.05)) ? wallFrame([b[0], b[2]], [a[0], a[2]]) : F;
}
// (an edge of a house's roof polygons that another one shares, end to end or along a part of it)
function sharedEdge(house, P, a, b) {
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (const Q of house.roofs) {
    if (Q === P) continue;
    for (let i = 0; i < Q.length; i++) {
      const c = Q[i], d = Q[(i + 1) % Q.length], cd = sub(d, c), L2 = dot(cd, cd);
      if (L2 < 1e-6) continue;
      const t = dot(sub(m, c), cd) / L2;
      if (t < 0 || t > 1) continue;
      const q = [c[0] + cd[0] * t, c[1] + cd[1] * t, c[2] + cd[2] * t];
      if (Math.hypot(...sub(m, q)) < 0.06) return true;
    }
  }
  return false;
}
// A roof face: its triangles in the house's skin (flat ones gravel-dark), the soffit under the pitched ones, a fascia
// board along its free edges (a coping on the flat ones), a railing where a flat face is a terrace before a higher wall
function roofFace(B, house, P) {
  const flat = isFlat(P), bucket = flat ? 'roof' : SKIN[house.roof] || 'roof';
  const ring = P.map((q) => new THREE.Vector2(q[0], q[2]));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring, [])) {
    triUp(B, bucket, [P[i], P[j], P[k]], true);
    if (!flat) triUp(B, 'trim', [P[i], P[j], P[k]].map((p) => [p[0], p[1] - 0.1, p[2]]), false, { colour: TRIM.soffit });
  }
  const c = P.reduce((s, q) => [s[0] + q[0] / P.length, s[1] + q[1] / P.length, s[2] + q[2] / P.length], [0, 0, 0]);
  const centre = [c[0], c[1] - 1, c[2]];
  const railing = flat && terraceOf(house, P);
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.05 || sharedEdge(house, P, a, b)) continue;
    const up = flat ? 0.08 : 0.03, down = flat ? 0.3 : 0.26;
    quadOut(B, 'trim', [[a[0], a[1] + up, a[2]], [b[0], b[1] + up, b[2]], [b[0], b[1] - down, b[2]], [a[0], a[1] - down, a[2]]], centre, { colour: flat ? house.coping || TRIM.coping : house.fascia || TRIM.fascia });
    if (railing && !againstWall(house, a, b)) rail(B, P, a, b);
  }
}
// The survey leaves some steps between two volumes' roofs open (a higher roof's edge over a lower one, no wall under it):
// a wall from the lower roof up to the edge, where a lower roof of the house lies just outside it (windows like any wall
// where it is high enough)
// (an edge with one of the house's walls under it)
function walled(house, a, b) {
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  return house.walls.some((W) => {
    const F = wallOf(W), dx = m[0] - F.a[0], dz = m[2] - F.a[1];
    const s = dx * F.u[0] + dz * F.u[1], off = dx * F.n[0] + dz * F.n[1];
    return Math.abs(off) < 0.15 && s > -0.1 && s < F.len + 0.1 && wallTop(W, Math.min(Math.max(s, 0), F.len)) > m[1] - 0.3;
  });
}
export function skirtWalls(house, P) {
  const out = [];

  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.3 || sharedEdge(house, P, a, b) || walled(house, a, b)) continue;
    const F = edgeOut(P, a, b), [p, q] = F.a[0] === a[0] && F.a[1] === a[2] ? [a, b] : [b, a];
    const n = Math.max(1, Math.ceil(F.len / 0.5)), lows = [];
    for (let k = 0; k <= n; k++) {
      const s = Math.min(Math.max((F.len * k) / n, 0.05), F.len - 0.05), y = p[1] + ((q[1] - p[1]) * s) / F.len;
      const [x, z] = onWall(F, s, 0.15);
      let low = -Infinity;
      for (const Q of house.roofs) { if (Q === P) continue; const r = roofPolyY(Q, x, z); if (r !== null && r < y - 0.15) low = Math.max(low, r); }
      lows.push([(F.len * k) / n, low]);
    }
    // (runs where a lower roof lies under the edge: each its own wall)
    for (let k = 0; k < n; ) {
      if (!Number.isFinite(lows[k][1]) || !Number.isFinite(lows[k + 1][1])) { k++; continue; }
      let e = k + 1;
      while (e < n && Number.isFinite(lows[e + 1][1])) e++;
      const s0 = lows[k][0], s1 = lows[e][0], A = onWall(F, s0, 0.01), Bq = onWall(F, s1, 0.01), len = s1 - s0;
      const yAt = (s) => p[1] + ((q[1] - p[1]) * s) / F.len;
      // (but not where the house's data says the survey's eave overhangs a terrace there: a lone wall standing under it)
      const mid = [(A[0] + Bq[0]) / 2, (A[1] + Bq[1]) / 2];
      if (!(house.openEaves || []).some(([x, z]) => Math.hypot(mid[0] - x, mid[1] - z) < 1)) {
        out.push({ on: [A, Bq], top: [[0, yAt(s0)], [len, yAt(s1)]], bot: lows.slice(k, e + 1).map(([s, l]) => [s - s0, l]), skirt: true });
      }
      k = e;
    }
  }
  return out;
}
// (a wall of the house rising more than a metre over the edge a→b of a flat face, along it)
function againstWall(house, a, b) {
  const m = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2], y = (a[1] + b[1]) / 2;
  return house.walls.some((W) => {
    const F = wallOf(W), dx = m[0] - F.a[0], dz = m[1] - F.a[1], s = dx * F.u[0] + dz * F.u[1];
    return Math.abs(dx * F.n[0] + dz * F.n[1]) < 0.35 && s > -0.1 && s < F.len + 0.1 && wallTop(W, s) > y + 1.0;
  });
}
/** A flat face before a higher wall of its house: a terrace */
export function terraceOf(house, P) {
  return P.some((a, i) => againstWall(house, a, P[(i + 1) % P.length]));
}
// A railing along a terrace's edge, 0.1 m in from it: a rail, a lower rail, posts
function rail(B, P, a, b) {
  const F = edgeOut(P, a, b), y = Math.max(a[1], b[1]) + 0.08;
  B.box('trim', F, 0, F.len, -0.16, -0.1, y + 0.95, y + 1.02, TRIM.metal);
  B.box('trim', F, 0, F.len, -0.15, -0.11, y + 0.12, y + 0.17, TRIM.metal);
  const n = Math.max(1, Math.round(F.len / 1.2));
  for (let k = 0; k <= n; k++) { const s = (F.len * k) / n; B.box('trim', F, s - 0.03, s + 0.03, -0.16, -0.1, y, y + 1.0, TRIM.metal); }
}

/**
 * Where a balcony may stand along its wall at a floor `y`: the longest stretch of [s0, s1] (in half metres) over which
 * the ground stays clear under it, no house of the street stands and the wall rises a storey over it; null if none of 1 m
 */
export function balconyStretch(house, W, s0, s1, depth, y) {
  const F = wallOf(W);
  let best = null, cur = null;
  const n = Math.max(1, Math.round((s1 - s0) / 0.5));
  for (let k = 0; k <= n; k++) {
    const s = s0 + ((s1 - s0) * k) / n;
    const ok = wallTop(W, s) > y + 2.2 && [0.3, depth - 0.1].every((o) => {
      const [x, z] = onWall(F, s, o);
      return groundHeight(x, z) < y - 0.6 && !HOUSES.some((h) => pointInRing(h.outline, x, z));
    });
    if (ok) { cur = cur ? [cur[0], s] : [s, s]; if (!best || cur[1] - cur[0] > best[1] - best[0]) best = cur; } else cur = null;
  }
  return best && best[1] - best[0] >= 1 ? best : null;
}
// A balcony: its slab out of the wall, a railing round its three free sides (timber boards, glass or metal bars), or a
// loggia's frame ('bars')
function balcony(B, house, Bl) {
  const W = wallOn(house, Bl.on), F = wallOf(W);
  const d = Bl.depth, rh = 1.0;
  const kinds = {
    timber: { slab: TRIM.concrete, panel: TRIM.timber, rail: TRIM.timber, post: TRIM.timber },
    glass: { slab: TRIM.slab, panel: TRIM.glassRail, rail: TRIM.metal, post: TRIM.metal },
    metal: { slab: TRIM.slab, panel: null, rail: TRIM.metal, post: TRIM.metal },
    bars: { slab: TRIM.slab, panel: null, rail: TRIM.black, post: TRIM.black }
  };
  const K = kinds[Bl.rail] || kinds.timber;
  const top = Math.max(...Bl.floors);
  for (const y of Bl.floors) {
    const span = balconyStretch(house, W, Bl.s0, Bl.s1, d, y);
    if (!span) continue;
    const [s0, s1] = span;
    B.box('trim', F, s0, s1, 0, d, y - 0.2, y, K.slab);
    if (Bl.rail === 'bars') {
      // (a loggia in a concrete frame: its cheeks up to the next slab, the top one under a slab of its own; across its
      // front a larch handrail over black bars)
      const up = Math.min(y + storeyOf(house) - 0.2, wallTop(W, s0), wallTop(W, s1));
      B.box('trim', F, s0, s0 + 0.25, 0, d, y, up, K.slab);
      B.box('trim', F, s1 - 0.25, s1, 0, d, y, up, K.slab);
      if (y === top) B.box('trim', F, s0, s1, 0, d, up, up + 0.25, K.slab);
      B.box('trim', F, s0 + 0.25, s1 - 0.25, d - 0.12, d - 0.02, y + rh - 0.06, y + rh, TRIM.larch);
      for (const h of [0.2, 0.42, 0.64, 0.86]) B.box('trim', F, s0 + 0.25, s1 - 0.25, d - 0.1, d - 0.06, y + h, y + h + 0.03, K.rail);
      const m = Math.max(1, Math.round((s1 - s0) / 2));
      for (let k = 1; k < m; k++) { const q = s0 + ((s1 - s0) * k) / m; B.box('trim', F, q - 0.025, q + 0.025, d - 0.11, d - 0.05, y, y + rh, K.post); }
      continue;
    }
    const sides = [
      { G: F, a: s0, b: s1, o: d },
      { G: wallFrame(onWall(F, s0, 0), onWall(F, s0, d)), a: 0, b: d, o: 0 },
      { G: wallFrame(onWall(F, s1, d), onWall(F, s1, 0)), a: 0, b: d, o: 0 }
    ];
    for (const { G, a, b, o } of sides) {
      B.box('trim', G, a, b, o - 0.06, o + 0.02, y + rh - 0.07, y + rh, K.rail);
      if (K.panel) B.box('trim', G, a, b, o - 0.04, o, y + 0.1, y + rh - 0.1, K.panel);
      else B.box('trim', G, a, b, o - 0.04, o, y + 0.12, y + 0.18, K.rail);
      const m = Math.max(1, Math.round((b - a) / (K.panel ? 1.8 : 1.0)));
      for (let k = 0; k <= m; k++) {
        const s = a + ((b - a) * k) / m;
        B.box('trim', G, s - 0.03, s + 0.03, o - 0.07, o + 0.01, y, y + rh, K.post);
      }
    }
  }
}

/** A door's sill: on the highest ground before it */
export function doorSill(house, Dr) {
  const F = wallOf(wallOn(house, Dr.on));
  return groundAlong(F, Dr.s - Dr.w / 2, Dr.s + Dr.w / 2) + 0.12;
}
// A door: a box in its colour in a frame, a step before it, a small canopy over it
function door(B, house, Dr) {
  const F = wallOf(wallOn(house, Dr.on)), h = Dr.w / 2, g = doorSill(house, Dr), dh = 2.25;
  B.box('trim', F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.05, g, g + dh + 0.1, TRIM.sill);
  B.box('trim', F, Dr.s - h, Dr.s + h, 0.05, 0.08, g, g + dh, Dr.colour || DOOR_C);
  B.box('trim', F, Dr.s - h - 0.2, Dr.s + h + 0.2, 0, 0.4, house.base, g, TRIM.concrete);
  B.box('trim', F, Dr.s - h - 0.45, Dr.s + h + 0.45, 0, 1.0, g + dh + 0.3, g + dh + 0.42, TRIM.timber);
}
// A chimney: a rendered stack from under the roof to `top`, its dark cap
function chimney(B, house, [x, z, top]) {
  const F = wallFrame([x - 0.35, z], [x + 0.35, z]);
  const low = Math.min(...[[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]].map(([dx, dz]) => roofAt(house, x + dx, z + dz))) - 0.2;
  B.box('trim', F, 0, 0.7, -0.3, 0.3, low, top, TRIM.chimney);
  B.box('trim', F, -0.08, 0.78, -0.38, 0.38, top, top + 0.1, TRIM.cap);
}

/** The camera spots for a look along the street */
export { VIEWS } from './boertjistrasse-data.js';

/**
 * Builds the street into `scene`. Returns { group, colliders }: no colliders, every house's walls stand on its surveyed
 * outline (js/landmarks.js); the balconies hang over the ground, the doors' steps stand within 0.4 m of the walls.
 */
export function buildBoertjistrasse(scene) {
  const root = new THREE.Group();
  root.name = 'Börtjistrasse';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ walls: 'walls', name: 'Börtjistrasse' }), M = materials();
  HOUSES.forEach((house, hi) => {
    for (const W of house.walls) wall(B, hi, house, W);
    for (const P of house.roofs) { roofFace(B, house, P); for (const W of skirtWalls(house, P)) wall(B, hi, house, W); }
    for (const Bl of house.balconies || []) balcony(B, house, Bl);
    for (const Dr of house.doors || []) door(B, house, Dr);
    for (const Ch of house.chimneys || []) chimney(B, house, Ch);
  });
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('boertjistrasse', { group: root, colliders: [] });
}

export { roofPlane };
