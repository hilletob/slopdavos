import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { stepWalls } from './house-gaps.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  BAY, HOUSES, STOREY, WIN, at, groundOutlines, hips, onWall, outwardRing, partTop, planeAt, pointInRing, roofFrame, roofY, wallFrame, wallOut
} from './buenda-ost-data.js';

export { HOUSES };

// The houses along the eastern half of the Bündastrasse in Davos Dorf rebuilt by hand (js/buenda-ost-data.js), standing
// in for their swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows:
// each house's surveyed volumes, its saddle, hipped or long-sloped roofs on their eaves, its render's colour, logs or
// planks in the gables and top storeys of the chalets, windows drawn by the walls' material from their uv (metres along
// the wall from its middle, metres up the house's floors' grid) with the shutters of their house, balconies, doors,
// chimneys, eaves slabs, the red cube's solar panels and the long roof's posts. One merged mesh per material for the
// whole quarter: the walls (their colours as vertex colours), the dark, the brown and the tiled roofs, the trim (vertex
// colours) and the gable windows' glass.

for (const h of HOUSES) excludeBuildings(h.exclude);
// (the player's walls on the surveyed walls at the ground, not on OSM's outlines: js/landmarks.js)
for (const h of HOUSES) SURVEYED_FOOTPRINTS.set(h.id, groundOutlines(h));

const S = STOREY;
// v of a wall: metres up its house's floors' grid (the ground floor's foot at 40 storeys); closed walls carry
// v − CLOSED, timber ± TIMBER (all multiples of a storey: the window grid's place in its storey stays)
const UP = 40 * S, CLOSED = 300 * S, TIMBER = 1000 * S;
const vOf = (house, y) => y - house.floor + UP;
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
    // (the mobile profile: the houses' colours from the vertices, a window per bay and floor lit at night)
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
  // the render with a little weathering; logs or planks: a course every 0.2 m, each a shade of its own, dark joints
  const base = attribute('color', 'vec3');
  const render = base.mul(mix(float(0.95), float(1.05), worldNoise(0.4)));
  const course = V.div(0.2).floor(), fc = fract(V.div(0.2));
  const joint = smoothstep(0.12, 0.0, fc).max(smoothstep(0.88, 1.0, fc)).mul(fine).mul(0.45);
  const wood = base.mul(hash(course.mul(17.3)).mul(0.3).add(0.85)).mul(float(1).sub(joint));
  const wall = mix(render, wood, logs);
  // the shutters beside each window: green, white, brown or dark red by the house
  const sh = rect(WIN.half + 0.5, WIN.lo, WIN.hi).sub(rect(WIN.half + 0.06, WIN.lo - 0.02, WIN.hi + 0.02)).max(0)
    .mul(open).mul(step(0.5, kind));
  const slats = smoothstep(0.02, 0.0, abs(fract(fv.div(0.09)).sub(0.5)).sub(0.4)).mul(fine).mul(0.25);
  const shC = mix(mix(mix(vec3(0.07, 0.15, 0.08), vec3(0.58, 0.58, 0.55), step(1.5, kind)), vec3(0.17, 0.085, 0.045), step(2.5, kind)),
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
  // (the red cube's frames anthracite: its house index is 0)
  const frameC = mix(vec3(0.07, 0.075, 0.08), vec3(...FRAME_C), step(0.5, hi));
  let c = mix(wall, shC, sh);
  c = mix(c, vec3(0.3, 0.29, 0.27), sill);
  c = mix(c, frameC, win);
  c = mix(c, glassC, pane);
  c = mix(c, vec3(0.55, 0.52, 0.46), curtain);
  sunk.finish(m, c, vec3(0.3, 0.29, 0.27));
  const shiny = pane.mul(float(1).sub(curtain));
  m.roughnessNode = mix(float(0.88), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  // (houses of flats: a window lit here and there in the evening, fewer towards midnight)
  m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 71, { share: 0.3, late: 0.1, tone: twoTones([1.0, 0.82, 0.6], [0.9, 0.92, 1.0], 0.75) })
    .mul(pane).mul(mix(float(1), float(0.55), curtain)).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, id);
  M.walls = m;
  return M;
}

// --- Geometry helpers ------------------------------------------------------------------------------------------------------
const TRIM = {
  plinth: [0.22, 0.215, 0.205], frame: FRAME_C, soffit: [0.09, 0.05, 0.028], fascia: [0.11, 0.058, 0.03],
  concrete: [0.36, 0.35, 0.33], timber: [0.14, 0.072, 0.038], metal: [0.2, 0.21, 0.22], glassRail: [0.2, 0.25, 0.27],
  sill: [0.3, 0.29, 0.27], chimney: [0.42, 0.41, 0.39], cap: [0.12, 0.12, 0.12], solar: [0.02, 0.03, 0.06], stone: [0.34, 0.33, 0.31]
};
const SKIN = { roof: 'roof', brown: 'brown', tiles: 'tiles' };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A quad facing away from `centre` (its corners turned round if they face it) */
function quadOut(B, bucket, pts, centre, opt = {}) {
  const [a, b, c, d] = pts;
  const n = cross(sub(b, a), sub(d, a)), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
  B.quad(bucket, ...(dot(n, sub(m, centre)) >= 0 ? [a, b, c, d] : [a, d, c, b]), undefined, opt);
}
/** A triangle facing up (or down) whichever way its corners run */
function triUp(B, bucket, [a, b, c], up, opt = {}) {
  const n = cross(sub(b, a), sub(c, a));
  if (Math.hypot(...n) < 1e-6) return;
  B.tri(bucket, ...((n[1] >= 0) === up ? [a, b, c] : [a, c, b]), undefined, opt);
}
/** A face of four corners facing up (or down), as two triangles (a corner may repeat: a hip's end) */
function faceUp(B, bucket, [a, b, c, d], up, opt = {}) {
  triUp(B, bucket, [a, b, c], up, opt);
  triUp(B, bucket, [a, c, d], up, opt);
}
// (a point inside one of the quarter's parts, but `self`: the highest of their tops there, or −Infinity)
function coverAt(self, x, z) {
  let y = -Infinity;
  for (const h of HOUSES) for (const p of h.parts) {
    if (p === self || !pointInRing(p.ring, x, z)) continue;
    y = Math.max(y, partTop(h, p, x, z));
  }
  return y;
}
// The highest ground along a wall from s0 to s1, half a metre out of it
function groundAlong(F, s0 = 0, s1 = F.len) {
  let hi = -Infinity;
  const n = Math.max(2, Math.ceil((s1 - s0) / 0.5));
  for (let k = 0; k <= n; k++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * k) / n, 0.5)));
  return hi;
}
/** The foot of the lowest storey of a house whose windows stand `y` or higher */
function storeyFrom(house, y) {
  const k = Math.ceil((y - WIN.lo - house.floor) / S - 1e-9);
  return house.floor + k * S;
}
const timberOn = (house, pi, F) => {
  const T = house.timber;
  if (!T || (T.parts && !T.parts.includes(pi))) return Infinity;
  if (T.facing && F.n[0] * T.facing[0] + F.n[1] * T.facing[1] < 0.7) return Infinity;
  return T.from;
};
const timberColour = (house) => house.timber?.colour || [0.2, 0.105, 0.055];
function bandColour(house, part, y) {
  for (const [top, colour] of part.bands || house.bands || []) if (y < top) return colour;
  return part.colour || house.colour;
}
const pitched = (part) => (part.roofs?.length || 0) + (part.planes?.length || 0) > 0;

// --- The walls ---------------------------------------------------------------------------------------------------------------
// One wall of a part: its top (the part's roof) and its foot (the base, or the top of a part before it) sampled every
// 0.25 m, cut into runs where both are straight, each run into slices at the levels where its look changes (the
// windows' band, the logs, the render's bands); the gables' windows as trim over the band
function wall(B, hi, house, pi, F) {
  const part = house.parts[pi], scale = house.bay || 1;
  const n = Math.max(1, Math.ceil(F.len / 0.25));
  const sK = [], top = [], bot = [];
  for (let k = 0; k <= n; k++) {
    const s = (F.len * k) / n;
    sK.push(s);
    top.push(partTop(house, part, ...onWall(F, s, -0.05)));
    bot.push(Math.max(house.base, coverAt(part, ...onWall(F, s, 0.3))));
  }
  const mid = F.len / 2, half = mid / scale;
  const tBand = timberOn(house, pi, F);
  // the bays its doors stand in, left without windows on the doors' storey
  const doorBays = (house.doors || []).map((Dr) => {
    const [x, z] = onWall(wallOut(house, Dr.on[0], Dr.on[1]), Dr.s, 0), dx = x - F.a[0], dz = z - F.a[1];
    const sd = dx * F.u[0] + dz * F.u[1];
    if (Math.abs(dx * F.n[0] + dz * F.n[1]) > 0.3 || sd < 0 || sd > F.len) return null;
    const w = BAY * scale, k = Math.round((sd - mid) / w);
    return [Math.max(0, mid + (k - 0.5) * w), Math.min(F.len, mid + (k + 0.5) * w)];
  }).filter(Boolean);
  // the band of windows' top: the last storey whose windows fit under the wall's lowest top
  const minTop = Math.min(...top);
  let snap = storeyFrom(house, -100);
  while (snap + S + WIN.hi + 0.2 <= minTop) snap += S;
  const bandTop = part.closed ? -Infinity : snap + WIN.hi + 0.2;
  const bands = (part.bands || house.bands || []).map(([y]) => y);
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
  // the runs cut at the bays' edges (each bay's lowest window over its own ground: a wall along a slope keeps its ground
  // floor's windows where the ground is low)
  const pieces = [], w = BAY * scale;
  for (const [ka, kb] of runs) {
    const sa = sK[ka], sb = sK[kb];
    if (sb - sa < 1e-6) continue;
    const lerp = (y0, y1, s) => y0 + ((y1 - y0) * (s - sa)) / (sb - sa), qs = [sa];
    for (let k = Math.floor((sa - mid) / w - 0.5); ; k++) { const q = mid + (k + 0.5) * w; if (q >= sb - 1e-4) break; if (q > sa + 1e-4) qs.push(q); }
    qs.push(sb);
    for (let i = 0; i + 1 < qs.length; i++) {
      pieces.push([qs[i], qs[i + 1], lerp(top[ka], top[kb], qs[i]), lerp(top[ka], top[kb], qs[i + 1]), lerp(bot[ka], bot[kb], qs[i]), lerp(bot[ka], bot[kb], qs[i + 1])]);
    }
  }
  for (const [sa, sb, ta, tb, ba, bb] of pieces) {
    if (ta - ba < 0.01 && tb - bb < 0.01) continue;
    // the windows from: over the highest ground along the piece where it stands free, over the part before it elsewhere
    const covered = Math.max(ba, bb) > house.base + 0.01;
    const clear = Math.max(0.15, (house.plinth || 0) + 0.1);
    const from = covered ? Math.max(ba, bb) + 0.3 : groundAlong(F, sa, sb) + clear;
    const win0 = part.closed ? Infinity : storeyFrom(house, from);
    const doorTop = doorBays.length ? win0 + S : Infinity;
    const levels = [win0, bandTop, tBand, doorTop, ...bands].filter((y) => Number.isFinite(y)).sort((p, q) => p - q);
    // the run cut where its top or foot crosses a level
    const T = (s) => ta + ((tb - ta) * (s - sa)) / (sb - sa), Bt = (s) => ba + ((bb - ba) * (s - sa)) / (sb - sa);
    const cuts = [sa, sb];
    for (const L of levels) for (const [ya, yb] of [[ta, tb], [ba, bb]]) {
      if ((ya - L) * (yb - L) < 0) cuts.push(sa + ((L - ya) / (yb - ya)) * (sb - sa));
    }
    for (const [d0, d1] of doorBays) for (const d of [d0, d1]) if (d > sa && d < sb) cuts.push(d);
    // (and where the foot meets the top)
    if ((ta - ba) * (tb - bb) < 0) cuts.push(sa + ((ba - ta) / ((tb - ta) - (bb - ba))) * (sb - sa));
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
        const sm = (s0 + s1) / 2, atDoor = ym < doorTop && doorBays.some(([d0, d1]) => sm > d0 && sm < d1);
        const open = ym >= win0 - 1e-6 && ym <= bandTop + 1e-6 && !atDoor;
        const logs = yc >= tBand;
        const colour = logs ? timberColour(house) : bandColour(house, part, yc);
        const off = (logs ? (open ? TIMBER : -TIMBER) : 0) - (open ? 0 : CLOSED);
        const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
        const V = (y) => vOf(house, y) + off, Uu = (s) => (s - mid) / scale;
        const A0 = Math.min(a0, a1), B0 = Math.min(b0, b1), A1 = Math.max(a0, a1), B1 = Math.max(b0, b1);
        const uvs = [[Uu(s0), V(A0)], [Uu(s1), V(B0)], [Uu(s1), V(B1)], [Uu(s0), V(A1)]];
        const opt = { half: open ? halfCode(hi, house, half) : 0, colour };
        // (a slice coming to a point at one end is a triangle: a quad with two equal corners has no normal)
        if (A1 - A0 < 0.002) {
          B.tri('walls', P(s0, A0), P(s1, B0), P(s1, B1), [uvs[0], uvs[1], uvs[2]], opt);
          B.bucket('walls').half.splice(-3, 3, opt.half, opt.half, opt.half);
        } else if (B1 - B0 < 0.002) {
          B.tri('walls', P(s0, A0), P(s1, B0), P(s0, A1), [uvs[0], uvs[1], uvs[3]], opt);
          B.bucket('walls').half.splice(-3, 3, opt.half, opt.half, opt.half);
        } else {
          B.quad('walls', P(s0, A0), P(s1, B0), P(s1, B1), P(s0, A1), uvs, opt);
        }
      }
    }
  }
  // the gable's windows: a storey or two over the band where the gable is wide enough
  if (pitched(part) && !part.closed) {
    for (let y = snap + S; y + WIN.hi + 0.3 < Math.max(...top); y += S) {
      const need = y + WIN.hi + 0.3;
      let g0 = null, g1 = null;
      for (let k = 0; k <= n; k++) if (top[k] >= need && bot[k] < y + WIN.lo - 0.1) { if (g0 === null) g0 = sK[k]; g1 = sK[k]; }
      if (g0 === null || g1 - g0 < 1.6) continue;
      const m = (g0 + g1) / 2, list = g1 - g0 > 4.6 ? [m - 1.15, m + 1.15] : [m];
      for (const s of list) gableWindow(B, F, s, y);
    }
  }
  plinth(B, house, F, sK, bot);
}
// A window in a gable: its white frame, a post, its glass (lit at night)
function gableWindow(B, F, s, y) {
  const h = WIN.half;
  B.box('trim', F, s - h - 0.07, s + h + 0.07, 0, 0.05, y + WIN.lo - 0.07, y + WIN.hi + 0.07, TRIM.frame);
  B.box('trim', F, s - 0.035, s + 0.035, 0.08, 0.11, y + WIN.lo, y + WIN.hi, TRIM.frame);
  const P = (q, yy) => { const [x, z] = onWall(F, q, 0.08); return [x, yy, z]; };
  B.quad('glass', P(s - h, y + WIN.lo), P(s + h, y + WIN.lo), P(s + h, y + WIN.hi), P(s - h, y + WIN.hi));
  B.box('trim', F, s - h - 0.1, s + h + 0.1, 0, 0.14, y + WIN.lo - 0.12, y + WIN.lo - 0.05, TRIM.sill);
}
// A plinth of grey render along a wall's foot, `plinth` m over the ground where the wall stands free
function plinth(B, house, F, sK, bot) {
  const h = house.plinth || 0.3, n = Math.max(1, Math.ceil(F.len / 1.0));
  for (let k = 0; k < n; k++) {
    const a = (F.len * k) / n, b = (F.len * (k + 1)) / n;
    const ia = Math.round((a / F.len) * (sK.length - 1)), ib = Math.round((b / F.len) * (sK.length - 1));
    if (bot[ia] > house.base + 0.01 || bot[ib] > house.base + 0.01) continue;
    const ga = groundHeight(...onWall(F, a, 0.3)) + h, gb = groundHeight(...onWall(F, b, 0.3)) + h;
    const P = (s, y) => { const [x, z] = onWall(F, s, 0.03); return [x, y, z]; };
    B.quad('trim', P(a, house.base), P(b, house.base), P(b, Math.max(gb, house.base + 0.2)), P(a, Math.max(ga, house.base + 0.2)), undefined, { colour: TRIM.plinth });
  }
}

// --- Roofs ------------------------------------------------------------------------------------------------------------------
// A pitched roof: its faces (two sides, the hips' ends; a shed's one), the soffit under them, a fascia board round its edges
function roof(B, R) {
  const F = roofFrame(R), L = F.L, [h0, h1] = hips(R);
  const P = (t, c, dy = 0) => { const [x, z] = at(F, t, c); return [x, roofY(R, x, z) + dy, z]; };
  const bucket = SKIN[R.skin] || 'roof';
  const faces = [[[0, -R.cL], [h0, 0], [L - h1, 0], [L, -R.cL]]];
  if (R.cR > 0) faces.push([[0, R.cR], [L, R.cR], [L - h1, 0], [h0, 0]]);
  if (h0 > 0) faces.push([[0, -R.cL], [0, R.cR], [h0, 0], [h0, 0]]);
  if (h1 > 0) faces.push([[L, R.cR], [L, -R.cL], [L - h1, 0], [L - h1, 0]]);
  for (const f of faces) {
    // (the ridge's points a hair inside, so that roofY there is the ridge's)
    const pts = f.map(([t, c]) => P(Math.min(Math.max(t, 1e-4), L - 1e-4), c));
    faceUp(B, bucket, pts, true);
    faceUp(B, 'trim', pts.map((p) => [p[0], p[1] - 0.1, p[2]]), false, { colour: TRIM.soffit });
  }
  // the fascia: round the outline, along the eaves and up the verges (a shed's high edge too)
  const [cx, cz] = at(F, L / 2, (R.cR - R.cL) / 2), centre = [cx, Math.min(R.eaves, R.eavesR ?? R.eaves) - 1, cz];
  const edge = [[0, -R.cL], [L, -R.cL], ...(h1 > 0 || R.cR === 0 ? [] : [[L - 1e-4, 0]]), [L, R.cR], [0, R.cR], ...(h0 > 0 || R.cR === 0 ? [] : [[1e-4, 0]])];
  fascia(B, edge.map(([t, c]) => P(Math.min(Math.max(t, 1e-4), L - 1e-4), c)), centre);
}
// A fascia board along a roof's edge (its corners [x, y, z] round it), facing away from `centre`
function fascia(B, pts, centre) {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.05) continue;
    quadOut(B, 'trim', [[a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]], [b[0], b[1] - 0.26, b[2]], [a[0], a[1] - 0.26, a[2]]], centre, { colour: TRIM.fascia });
  }
}
// A roof's face over any outline (a plane): its triangles, the soffit, the fascia round it
function plane(B, P) {
  const bucket = SKIN[P.skin] || 'roof';
  const pts = P.ring.map(([x, z]) => [x, planeAt(P, x, z), z]);
  const ring = P.ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring, [])) {
    triUp(B, bucket, [pts[i], pts[j], pts[k]], true);
    triUp(B, 'trim', [pts[i], pts[j], pts[k]].map((p) => [p[0], p[1] - 0.1, p[2]]), false, { colour: TRIM.soffit });
  }
  const c = P.ring.reduce(([a, b], [x, z]) => [a + x / P.ring.length, b + z / P.ring.length], [0, 0]);
  fascia(B, pts, [c[0], Math.min(...pts.map((p) => p[1])) - 1, c[1]]);
}
// The eaves slab round a flat part's top: a box along every edge whose wall stands free up there
function slab(B, part, out, thick, colour, y) {
  const R = outwardRing(part.ring);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.3) continue;
    const [x, z] = onWall(F, F.len / 2, 0.3);
    if (coverAt(part, x, z) >= y - 0.05) continue;
    B.box('trim', F, -out, F.len + out, -0.05, out, y - thick, y + 0.03, colour);
  }
}

// A balcony: its slab out of the wall, a railing round its three free sides (timber boards, or glass in steel)
function balcony(B, house, Bl) {
  const F = wallOut(house, Bl.on[0], Bl.on[1]);
  const s0 = Bl.s0 ?? 0.2, s1 = Bl.s1 ?? F.len - 0.2, d = Bl.depth, rh = 1.0;
  const kinds = {
    timber: { slab: TRIM.timber, panel: TRIM.timber, rail: TRIM.timber, post: TRIM.timber, boards: true },
    glass: { slab: TRIM.concrete, panel: TRIM.glassRail, rail: TRIM.metal, post: TRIM.metal }
  };
  const K = kinds[Bl.rail] || kinds.timber;
  for (const y of Bl.floors) {
    B.box('trim', F, s0, s1, 0, d, y - 0.2, y, K.slab);
    const sides = [
      { G: F, a: s0, b: s1, o: d },
      { G: wallFrame(onWall(F, s0, 0), onWall(F, s0, d)), a: 0, b: d, o: 0 },
      { G: wallFrame(onWall(F, s1, d), onWall(F, s1, 0)), a: 0, b: d, o: 0 }
    ];
    for (const { G, a, b, o } of sides) {
      B.box('trim', G, a, b, o - 0.06, o + 0.02, y + rh - 0.07, y + rh, K.rail);
      B.box('trim', G, a, b, o - 0.04, o, y + 0.1, y + rh - 0.1, K.panel);
      // (the timber railing's boards: a dark gap every 0.16 m, seen near only as the walls' patterns are)
      const n = Math.max(1, Math.round((b - a) / (K.boards ? 0.9 : 1.8)));
      for (let k = 0; k <= n; k++) {
        const s = a + ((b - a) * k) / n;
        B.box('trim', G, s - 0.04, s + 0.04, o - 0.07, o + 0.01, y, y + rh, K.post);
      }
    }
  }
}

// A door: a box in its colour in a frame, a step before it; an arched one under a round head of stone
function door(B, house, Dr) {
  const F = wallOut(house, Dr.on[0], Dr.on[1]), h = Dr.w / 2, g = groundAlong(F, Dr.s - h, Dr.s + h) + 0.12;
  B.box('trim', F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.05, g, g + 2.35, Dr.arch ? TRIM.stone : TRIM.sill);
  B.box('trim', F, Dr.s - h, Dr.s + h, 0.05, 0.08, g, g + 2.25, Dr.colour);
  if (Dr.arch) {
    // the head: a half disc of the door's colour in a stone ring, in steps of 15°
    const top = g + 2.25, P = (s, y, o) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    for (let k = 0; k < 12; k++) {
      const a0 = (Math.PI * k) / 12, a1 = (Math.PI * (k + 1)) / 12;
      const ring = (r, a, o) => P(Dr.s + Math.cos(a) * r, top + Math.sin(a) * r, o);
      B.quad('trim', ring(h + 0.18, a0, 0.06), ring(h + 0.18, a1, 0.06), ring(h, a1, 0.06), ring(h, a0, 0.06), undefined, { colour: TRIM.stone });
      B.tri('trim', P(Dr.s, top, 0.08), ring(h, a0, 0.08), ring(h, a1, 0.08), undefined, { colour: Dr.colour });
    }
  }
  B.box('trim', F, Dr.s - h - 0.2, Dr.s + h + 0.2, 0, 0.4, house.base, g, TRIM.concrete);
}

// A railing round a flat roof (a terrace): posts and a rail along its free edges
function terrace(B, part) {
  const R = outwardRing(part.ring);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.5) continue;
    const [x, z] = onWall(F, F.len / 2, 0.3);
    if (coverAt(part, x, z) >= part.top - 0.05) continue;
    const y = part.top;
    B.box('trim', F, 0, F.len, -0.12, -0.06, y + 0.95, y + 1.02, part.railing);
    const n = Math.max(1, Math.round(F.len / 1.2));
    for (let k = 0; k <= n; k++) { const s = (F.len * k) / n; B.box('trim', F, s - 0.03, s + 0.03, -0.12, -0.06, y, y + 1.0, part.railing); }
  }
}

// The highest of a house's roofs over a point (its pitched roofs and planes), or −Infinity
function roofsAt(house, x, z) {
  let y = -Infinity;
  for (const R of house.roofs || []) { const r = roofY(R, x, z); if (r !== null) y = Math.max(y, r); }
  for (const P of house.planes || []) if (pointInRing(P.ring, x, z)) y = Math.max(y, planeAt(P, x, z));
  for (const p of house.parts) if (p.top !== undefined && pointInRing(p.ring, x, z)) y = Math.max(y, p.top);
  return y;
}
// A chimney: a rendered stack from under the roof to `top`, its dark cap
function chimney(B, house, [x, z, top]) {
  const F = wallFrame([x - 0.35, z], [x + 0.35, z]);
  const low = Math.min(...[[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]].map(([dx, dz]) => roofsAt(house, x + dx, z + dz))) - 0.2;
  B.box('trim', F, 0, 0.7, -0.3, 0.3, low, top, TRIM.chimney);
  B.box('trim', F, -0.08, 0.78, -0.38, 0.38, top, top + 0.1, TRIM.cap);
}
// Solar panels on a flat roof: rows of dark panels tilted 25° to the south on low frames
function solar(B, Sp) {
  const F = wallFrame([Sp.at[0], Sp.at[1]], [Sp.at[0] + 1, Sp.at[1]]);
  for (let r = 0; r < Sp.rows; r++) for (let k = 0; k < Sp.cols; k++) {
    const s0 = k * 1.15 - (Sp.cols * 1.15) / 2, s1 = s0 + 1.05, o0 = r * 2.4 - 1.2, o1 = o0 + 1.6;
    const lo = Sp.y + 0.25, hiY = lo + 0.68;
    const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    // (o along the frame's n: south; the panel's high edge on its north)
    faceUp(B, 'trim', [P(s0, o1, lo), P(s1, o1, lo), P(s1, o0, hiY), P(s0, o0, hiY)], true, { colour: TRIM.solar });
    faceUp(B, 'trim', [P(s0, o1, lo - 0.04), P(s1, o1, lo - 0.04), P(s1, o0, hiY - 0.04), P(s0, o0, hiY - 0.04)], false, { colour: TRIM.metal });
    B.box('trim', F, s0 + 0.1, s0 + 0.16, o0 + 0.05, o0 + 0.11, Sp.y, hiY - 0.05, TRIM.metal);
    B.box('trim', F, s1 - 0.16, s1 - 0.1, o0 + 0.05, o0 + 0.11, Sp.y, hiY - 0.05, TRIM.metal);
  }
}

/** A thin oriented box collider at world heights (js/buildings.js): its middle, half sizes, the long axis (cs, −sn) */
function obb(cx, cz, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}
// A timber post from the ground up under a roof; its collider
function post(B, house, [x, z], colliders) {
  const F = wallFrame([x - 0.1, z], [x + 0.1, z]), g = groundHeight(x, z), top = roofsAt(house, x, z) - 0.1;
  B.box('trim', F, 0, 0.2, -0.1, 0.1, g - 0.3, top, TRIM.timber);
  B.box('trim', F, -0.05, 0.25, -0.15, 0.15, g - 0.3, g + 0.15, TRIM.concrete);
  colliders.push(obb(x, z, 0.12, 0.12, 1, 0, g - 0.3, top));
}

/** The camera spots for a look along the street */
export { VIEWS } from './buenda-ost-data.js';

/**
 * Builds the quarter into `scene`. Returns { group, colliders }: the player's walls stand on the surveyed outlines
 * (js/landmarks.js); the colliders are the long roof's posts, which stand free of them (the balconies hang over the
 * ground, the doors' steps stand within 0.4 m of the walls).
 */
export function buildBuendaOst(scene) {
  const root = new THREE.Group();
  root.name = 'Bündastrasse east';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ walls: 'walls', name: 'Bündastrasse east' }), M = materials();
  const colliders = [];
  HOUSES.forEach((house, hi) => {
    house.parts.forEach((part, pi) => {
      const R = outwardRing(part.ring);
      for (let i = 0; i < R.length; i++) {
        const F = wallFrame(R[i], R[(i + 1) % R.length]);
        if (F.len >= 0.05) wall(B, hi, house, pi, F);
      }
      if (part.top !== undefined) flatRoof(B, R, part.top);
      if (part.railing) terrace(B, part);
    });
    for (const R of house.roofs || []) roof(B, R);
    for (const P of house.planes || []) plane(B, P);
    const C = house.cornice;
    if (C) house.parts.forEach((p, pi) => { if (p.top !== undefined && (!C.parts || C.parts.includes(pi))) slab(B, p, C.out, C.thick, C.colour, p.top); });
    stepWalls(B, house, (y) => vOf(house, y) - CLOSED);
    for (const Bl of house.balconies || []) balcony(B, house, Bl);
    for (const Dr of house.doors || []) door(B, house, Dr);
    for (const Ch of house.chimneys || []) chimney(B, house, Ch);
    for (const Po of house.posts || []) post(B, house, Po, colliders);
    if (house.solar) solar(B, house.solar);
  });
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders };
}
