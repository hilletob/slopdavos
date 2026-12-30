import * as THREE from 'three/webgpu';
import { stepWalls } from './house-gaps.js';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  BAY, HOUSES, STOREY, WIN, at, groundOutline, onWall, outwardRing, partTop, pointInRing, roofFrame, roofY, storeyOf, wallFrame, wallOut
} from './museumstrasse-data.js';

export { HOUSES };

// The houses along the Museumstrasse in Davos Dorf east rebuilt by hand (js/museumstrasse-data.js), standing in for
// their swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows (the
// pitched roofs draped with the aerial photograph): each house's surveyed volumes, the Heimatmuseum's and Casa
// Monadura's saddle roofs on their eaves, the museum's dormers and chimneys, its render's colour, larch boards on the
// newer blocks, windows drawn by the walls' material from their uv (metres along the wall from its middle, metres up
// the house's floors' grid) with the shutters or the dark frames of their house, timber and glass balconies, the twins'
// curved balconies, eaves slabs, terraces, doors and garage doors. One merged mesh per material for the whole street:
// the walls (their colours as vertex colours), the dark and the brown roofs, the trim (vertex colours), the gable and
// dormer windows' glass and Casa Monadura's name.

for (const h of HOUSES) excludeBuildings(h.exclude);
// (the player's walls on the surveyed walls at the ground, one union outline per house, not on OSM's outlines:
// js/landmarks.js; the two garage buildings OpenStreetMap does not have return their walls as colliders)
for (const h of HOUSES) if (h.id) SURVEYED_FOOTPRINTS.set(h.id, [groundOutline(h)]);

const S = STOREY;
// v of a wall: metres up its house's floors' grid (the ground floor's foot at 40 storeys; a house of higher storeys
// squeezed onto the grid of STOREY); closed walls carry v − CLOSED, timber ± TIMBER (all multiples of a storey: the
// window grid's place in its storey stays)
const UP = 40 * S, CLOSED = 300 * S, TIMBER = 1000 * S;
const ratio = (house) => storeyOf(house) / S;
const vOf = (house, y) => (y - house.floor) / ratio(house) + UP;
// aHalf: the half length the bays are laid out on (in the house's scaled metres), + 1000 × the windows' kind +
// 10000 × the house's index (its lit windows of its own)
const halfCode = (hi, house, half) => half + 1000 * house.shutters + 10000 * hi;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const ROOF = [0.1, 0.096, 0.092], BROWN = [0.17, 0.085, 0.05], FRAME_C = [0.6, 0.6, 0.57];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
  M.brown = SIMPLE_SKINS.snowRoof(BROWN, 0.8);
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
  const boards = step(2000, V).add(step(V, -2000));
  const bay = floor(U.div(BAY).add(0.5)), bu = U.sub(bay.mul(BAY));
  const storey = floor(V.div(S)), fv = V.sub(storey.mul(S));
  // (a window and its shutters fit in the wall)
  const open = step(abs(bay.mul(BAY)).add(WIN.half + 0.45), half);
  const rect = (hw, lo, hiY) => rectMask(bu, fv, hw, lo, hiY);
  // the render with a little weathering; larch boards: a course every 0.2 m, each a shade of its own, dark joints
  const base = attribute('color', 'vec3');
  const render = base.mul(mix(float(0.95), float(1.05), worldNoise(0.4)));
  const course = V.div(0.2).floor(), fc = fract(V.div(0.2));
  const joint = smoothstep(0.12, 0.0, fc).max(smoothstep(0.88, 1.0, fc)).mul(fine).mul(0.45);
  const wood = base.mul(hash(course.mul(17.3)).mul(0.3).add(0.85)).mul(float(1).sub(joint));
  const wall = mix(render, wood, boards);
  // the shutters beside each window: green, white, brown or dark red by the house (none for kinds 0 and 5)
  const sh = rect(WIN.half + 0.5, WIN.lo, WIN.hi).sub(rect(WIN.half + 0.06, WIN.lo - 0.02, WIN.hi + 0.02)).max(0)
    .mul(open).mul(step(0.5, kind)).mul(step(kind, 4.5));
  const slats = smoothstep(0.02, 0.0, abs(fract(fv.div(0.09)).sub(0.5)).sub(0.4)).mul(fine).mul(0.25);
  const shC = mix(mix(mix(vec3(0.07, 0.15, 0.08), vec3(0.58, 0.58, 0.55), step(1.5, kind)), vec3(0.17, 0.085, 0.045), step(2.5, kind)),
    vec3(0.3, 0.045, 0.035), step(3.5, kind)).mul(float(1).sub(slats));
  // a window: a frame (white, anthracite on the newer blocks), a post and a rail, a sill under it, a curtain drawn in some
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
  const frameC = mix(vec3(...FRAME_C), vec3(0.07, 0.075, 0.08), step(4.5, kind));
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
  m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 83, { share: 0.3, late: 0.1, tone: twoTones([1.0, 0.82, 0.6], [0.9, 0.92, 1.0], 0.75) })
    .mul(pane).mul(mix(float(1), float(0.55), curtain)).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, id);
  M.walls = m;
  return M;
}

// --- Casa Monadura's name: one canvas atlas -------------------------------------------------------------------------------
const ATLAS_SIZE = [512, 64];
export const ATLAS = { monadura: [0, 0, 512, 64] };
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  cell('monadura', (w, h) => {
    g.fillStyle = '#3a2416';
    g.font = `italic 600 ${Math.round(h * 0.66)}px serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Casa Monadura', w / 2, h / 2 + 2);
  });
  return canvasTexture(canvas);
}

// --- Geometry helpers ------------------------------------------------------------------------------------------------------
const TRIM = {
  plinth: [0.22, 0.215, 0.205], frame: FRAME_C, soffit: [0.09, 0.05, 0.028], fascia: [0.11, 0.058, 0.03],
  concrete: [0.36, 0.35, 0.33], timber: [0.14, 0.072, 0.038], metal: [0.2, 0.21, 0.22], glassRail: [0.2, 0.25, 0.27],
  sill: [0.3, 0.29, 0.27], chimney: [0.42, 0.41, 0.39], cap: [0.12, 0.12, 0.12], stone: [0.34, 0.33, 0.31], slab: [0.55, 0.55, 0.53]
};
const SKIN = { roof: 'roof', brown: 'brown' };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A quad facing away from `centre` (its corners turned round if they face it) */
function quadOut(B, bucket, pts, centre, opt = {}) {
  const [a, b, c, d] = pts;
  const n = cross(sub(b, a), sub(d, a)), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
  B.quad(bucket, ...(dot(n, sub(m, centre)) >= 0 ? [a, b, c, d] : [a, d, c, b]), undefined, opt);
}
/** A triangle facing along `dir` ([x, y, z]) whichever way its corners run */
function triToward(B, bucket, [a, b, c], dir, opt = {}) {
  const n = cross(sub(b, a), sub(c, a));
  if (Math.hypot(...n) < 1e-6) return;
  B.tri(bucket, ...(dot(n, dir) >= 0 ? [a, b, c] : [a, c, b]), undefined, opt);
}
/** A triangle facing up (or down) */
const triUp = (B, bucket, tri, up, opt = {}) => triToward(B, bucket, tri, [0, up ? 1 : -1, 0], opt);
/** A face of four corners facing up (or down), as two triangles */
function faceUp(B, bucket, [a, b, c, d], up, opt = {}) {
  triUp(B, bucket, [a, b, c], up, opt);
  triUp(B, bucket, [a, c, d], up, opt);
}
// (a point inside one of the street's parts, but `self`: the highest of their tops there, or −Infinity)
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
  const st = storeyOf(house), k = Math.ceil((y - WIN.lo * ratio(house) - house.floor) / st - 1e-9);
  return house.floor + k * st;
}
/** The foot of the storey a height stands in */
const storeyAt = (house, y) => house.floor + Math.floor((y - house.floor) / storeyOf(house) + 1e-9) * storeyOf(house);
const timberOn = (house, pi) => {
  const T = house.timber;
  if (!T || (T.parts && !T.parts.includes(pi))) return Infinity;
  return T.from;
};
const timberColour = (house) => house.timber?.colour || [0.3, 0.16, 0.07];
/** The foot of a door: a step over the highest ground before it */
const doorFoot = (F, Dr) => groundAlong(F, Dr.s - Dr.w / 2, Dr.s + Dr.w / 2) + 0.12;

// --- The walls ---------------------------------------------------------------------------------------------------------------
// One wall of a part: its top (the part's roof) and its foot (the base, or the top of a part before it) sampled every
// 0.25 m, cut into runs where both are straight, the runs at the bays' edges, each piece into slices at the levels where
// its look changes (the windows' band, the boards, the doors' storeys); the gables' windows as trim over the band
function wall(B, hi, house, pi, F) {
  const part = house.parts[pi], scale = house.bay || 1, st = storeyOf(house), r = ratio(house);
  const n = Math.max(1, Math.ceil(F.len / 0.25));
  const sK = [], top = [], bot = [];
  for (let k = 0; k <= n; k++) {
    const s = (F.len * k) / n;
    sK.push(s);
    top.push(partTop(house, part, ...onWall(F, s, -0.05)));
    // (a part before the wall sampled a little in from its ends: at a corner the step out may miss it, leaving a sliver)
    const sc = F.len > 0.8 ? Math.min(Math.max(s, 0.3), F.len - 0.3) : s;
    bot.push(Math.max(house.base, coverAt(part, ...onWall(F, sc, 0.3))));
  }
  const mid = F.len / 2, half = mid / scale;
  const tBand = timberOn(house, pi);
  // the bays its doors stand in, left without windows on the door's storey: [s0, s1, y0, y1]
  const doorBays = (house.doors || []).map((Dr) => {
    const G = wallOut(house, Dr.on[0], Dr.on[1]), [x, z] = onWall(G, Dr.s, 0), dx = x - F.a[0], dz = z - F.a[1];
    const sd = dx * F.u[0] + dz * F.u[1];
    if (Math.abs(dx * F.n[0] + dz * F.n[1]) > 0.3 || sd < 0 || sd > F.len) return null;
    const w = BAY * scale, k = Math.round((sd - mid) / w), y0 = storeyAt(house, doorFoot(G, Dr));
    return [Math.max(0, mid + (k - 0.5) * w - (Dr.w > w ? Dr.w / 2 : 0)), Math.min(F.len, mid + (k + 0.5) * w + (Dr.w > w ? Dr.w / 2 : 0)), y0, y0 + st];
  }).filter(Boolean);
  // the band of windows' top: the last storey whose windows fit under the wall's lowest top
  const minTop = Math.min(...top);
  let snap = storeyFrom(house, -100);
  while (snap + st + WIN.hi * r + 0.2 <= minTop) snap += st;
  const bandTop = part.closed ? -Infinity : snap + WIN.hi * r + 0.2;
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
    let from = covered ? Math.max(ba, bb) + 0.3 : groundAlong(F, sa, sb) + clear;
    if (part.winFrom !== undefined) from = Math.max(from, part.winFrom + WIN.lo * r);
    const win0 = part.closed ? Infinity : storeyFrom(house, from);
    const levels = [win0, bandTop, tBand, ...doorBays.flatMap(([, , y0, y1]) => [y0, y1])].filter((y) => Number.isFinite(y)).sort((p, q) => p - q);
    // the piece cut where its top or foot crosses a level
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
        const sm = (s0 + s1) / 2, atDoor = doorBays.some(([d0, d1, y0, y1]) => sm > d0 && sm < d1 && ym > y0 && ym < y1);
        const open = ym >= win0 - 1e-6 && ym <= bandTop + 1e-6 && !atDoor;
        const boards = yc >= tBand;
        const colour = boards ? timberColour(house) : part.colour || house.colour;
        const off = (boards ? (open ? TIMBER : -TIMBER) : 0) - (open ? 0 : CLOSED);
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
  if (part.roofs && !part.closed) {
    for (let y = snap + st; y + WIN.hi * r + 0.3 < Math.max(...top); y += st) {
      const need = y + WIN.hi * r + 0.3;
      let g0 = null, g1 = null;
      for (let k = 0; k <= n; k++) if (top[k] >= need && bot[k] < y + WIN.lo * r - 0.1) { if (g0 === null) g0 = sK[k]; g1 = sK[k]; }
      if (g0 === null || g1 - g0 < 1.6) continue;
      const m = (g0 + g1) / 2, list = g1 - g0 > 4.6 ? [m - 1.15, m + 1.15] : [m];
      for (const s of list) gableWindow(B, F, s, y + WIN.lo * r, y + WIN.hi * r);
    }
  }
  plinth(B, house, F, sK, bot);
}
// A window in a gable or a dormer: its white frame, a post, its glass (lit at night), a sill
function gableWindow(B, F, s, lo, hiY, h = WIN.half) {
  B.box('trim', F, s - h - 0.07, s + h + 0.07, 0, 0.05, lo - 0.07, hiY + 0.07, TRIM.frame);
  B.box('trim', F, s - 0.035, s + 0.035, 0.08, 0.11, lo, hiY, TRIM.frame);
  const P = (q, yy) => { const [x, z] = onWall(F, q, 0.08); return [x, yy, z]; };
  B.quad('glass', P(s - h, lo), P(s + h, lo), P(s + h, hiY), P(s - h, hiY));
  B.box('trim', F, s - h - 0.1, s + h + 0.1, 0, 0.14, lo - 0.12, lo - 0.05, TRIM.sill);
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
// A pitched roof: its faces (two sides; a shed's one), the soffit under them, a fascia board round its edges
function roof(B, R) {
  const F = roofFrame(R), L = F.L;
  const P = (t, c, dy = 0) => { const [x, z] = at(F, t, c); return [x, roofY(R, x, z) + dy, z]; };
  const bucket = SKIN[R.skin] || 'roof';
  const faces = [[[0, -R.cL], [0, 0], [L, 0], [L, -R.cL]]];
  if (R.cR > 0) faces.push([[0, R.cR], [L, R.cR], [L, 0], [0, 0]]);
  for (const f of faces) {
    // (the ridge's points a hair inside, so that roofY there is the ridge's)
    const pts = f.map(([t, c]) => P(Math.min(Math.max(t, 1e-4), L - 1e-4), c));
    faceUp(B, bucket, pts, true);
    faceUp(B, 'trim', pts.map((p) => [p[0], p[1] - 0.1, p[2]]), false, { colour: TRIM.soffit });
  }
  // the fascia: round the outline, along the eaves and up the verges (a shed's high edge too)
  const [cx, cz] = at(F, L / 2, (R.cR - R.cL) / 2), centre = [cx, Math.min(R.eaves, R.eavesR ?? R.eaves) - 1, cz];
  const edge = [[0, -R.cL], [L, -R.cL], ...(R.cR === 0 ? [] : [[L - 1e-4, 0]]), [L, R.cR], [0, R.cR], ...(R.cR === 0 ? [] : [[1e-4, 0]])];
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
// The eaves slab round a flat part's top (or a slab at `y`): a box along every edge whose wall stands free up there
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
/** The height a roof of a house reaches at (t, c) of its frame */
const roofAtTC = (R, t, c) => roofY(R, ...at(roofFrame(R), t, c));
/** How far from the ridge a roof's face stands at height y (the side of c's sign) */
function cAtHeight(R, y, side) {
  if (y >= R.y) return 0;
  return side > 0 ? ((R.y - y) * R.cR) / (R.y - (R.eavesR ?? R.eaves)) : -((R.y - y) * R.cL) / (R.y - R.eaves);
}
// A dormer on a pitched roof: its front of white render with a window, two cheeks down to the roof, a low roof of its
// own falling back into the main one
function dormer(B, house, D) {
  const R = house.roofs[D.roof], F = roofFrame(R), side = Math.sign(D.c), t0 = D.t - D.w / 2, t1 = D.t + D.w / 2;
  const yb = roofAtTC(R, D.t, D.c) - 0.15, yT = yb + 0.15 + D.h, cb = cAtHeight(R, yT, side);
  const P = (t, c, y) => { const [x, z] = at(F, t, c); return [x, y, z]; };
  const along = [F.u[0], 0, F.u[1]];
  const colour = house.colour;
  // the front, facing down the roof
  quadOut(B, 'trim', [P(t0, D.c, yb), P(t1, D.c, yb), P(t1, D.c, yT), P(t0, D.c, yT)], P(D.t, cb, yT), { colour });
  // the cheeks
  for (const [t, s] of [[t0, -1], [t1, 1]]) triToward(B, 'trim', [P(t, D.c, yb), P(t, D.c, yT), P(t, cb, yT)], along.map((v) => v * s), { colour });
  // its roof: from 0.25 m over the front back into the main roof, the soffit under it
  const yr = yT + 0.12, cr = cAtHeight(R, yr, side), ce = D.c + side * 0.3;
  const face = [P(t0 - 0.15, ce, yr), P(t1 + 0.15, ce, yr), P(t1 + 0.15, cr, yr - 0.02), P(t0 - 0.15, cr, yr - 0.02)];
  faceUp(B, SKIN[R.skin] || 'roof', face, true);
  faceUp(B, 'trim', face.map((p) => [p[0], p[1] - 0.08, p[2]]), false, { colour: TRIM.soffit });
  quadOut(B, 'trim', [face[0], face[1], [face[1][0], yr - 0.2, face[1][2]], [face[0][0], yr - 0.2, face[0][2]]], P(D.t, cb, yr), { colour: TRIM.fascia });
  // the window in the front (its frame's outside down the roof)
  const pa = at(F, t0, D.c), pb = at(F, t1, D.c);
  const W = side > 0 ? wallFrame(pa, pb) : wallFrame(pb, pa);
  gableWindow(B, W, D.w / 2, yb + 0.3, yT - 0.2, 0.45);
}
// A chimney: a rendered stack from under the roof to `top`, its dark cap
function chimney(B, house, [x, z, top]) {
  const F = wallFrame([x - 0.35, z], [x + 0.35, z]);
  let low = Infinity;
  for (const [dx, dz] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) {
    for (const R of house.roofs || []) { const r = roofY(R, x + dx, z + dz); if (r !== null) low = Math.min(low, r); }
  }
  B.box('trim', F, 0, 0.7, -0.3, 0.3, low - 0.2, top, TRIM.chimney);
  B.box('trim', F, -0.08, 0.78, -0.38, 0.38, top, top + 0.1, TRIM.cap);
}

// --- Balconies, terraces, doors ------------------------------------------------------------------------------------------------
const RAILS = {
  timber: { slab: TRIM.timber, panel: TRIM.timber, rail: TRIM.timber, post: TRIM.timber, boards: true },
  glass: { slab: TRIM.slab, panel: TRIM.glassRail, rail: TRIM.metal, post: TRIM.metal }
};
// A railing along a frame's stretch a–b, `o` out of it, from y: a top rail, a panel (boards or glass), posts
function railing(B, G, a, b, o, y, K) {
  const rh = 1.0;
  B.box('trim', G, a, b, o - 0.06, o + 0.02, y + rh - 0.07, y + rh, K.rail);
  B.box('trim', G, a, b, o - 0.04, o, y + 0.1, y + rh - 0.1, K.panel);
  const n = Math.max(1, Math.round((b - a) / (K.boards ? 0.9 : 1.8)));
  for (let k = 0; k <= n; k++) {
    const s = a + ((b - a) * k) / n;
    B.box('trim', G, s - 0.04, s + 0.04, o - 0.07, o + 0.01, y, y + rh, K.post);
  }
}
// A balcony: its slab out of the wall, a railing round its three free sides (timber boards, or glass in steel)
function balcony(B, house, Bl) {
  const F = wallOut(house, Bl.on[0], Bl.on[1]);
  const s0 = Bl.s0 ?? 0.2, s1 = Bl.s1 ?? F.len - 0.2, d = Bl.depth;
  const K = RAILS[Bl.rail] || RAILS.timber;
  for (const y of Bl.floors) {
    B.box('trim', F, s0, s1, 0, d, y - 0.2, y, K.slab);
    railing(B, F, s0, s1, d, y, K);
    railing(B, wallFrame(onWall(F, s0, 0), onWall(F, s0, d)), 0, d, 0, y, K);
    railing(B, wallFrame(onWall(F, s1, d), onWall(F, s1, 0)), 0, d, 0, y, K);
  }
}
// A slab over an outline from y0 to y1: its top, its underside, its edge round it
function slabPoly(B, ring, y0, y1, colour) {
  const R = outwardRing(ring);
  flatRoof(B, R, y1, { bucket: 'trim', colour });
  const contour = R.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) triUp(B, 'trim', [R[i], R[j], R[k]].map((q) => [q[0], y0, q[1]]), false, { colour });
  for (let i = 0; i < R.length; i++) {
    const a = R[i], b = R[(i + 1) % R.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.02) continue;
    const F = wallFrame(a, b), [x, z] = onWall(F, 0, 0), m = onWall(F, F.len / 2, -1);
    quadOut(B, 'trim', [[x, y0, z], [b[0], y0, b[1]], [b[0], y1, b[1]], [x, y1, z]], [m[0], (y0 + y1) / 2, m[1]], { colour });
  }
}
/** A bow's free edges (those not along its house's wall): [a, b] pairs */
export function bowEdges(house, Bw) {
  const out = [], O = groundOutline(house);
  const d = (x, z) => {
    let m = Infinity;
    for (let i = 0; i < O.length; i++) {
      const a = O[i], b = O[(i + 1) % O.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
      m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z));
    }
    return m;
  };
  for (let i = 0; i < Bw.ring.length; i++) {
    const a = Bw.ring[i], b = Bw.ring[(i + 1) % Bw.ring.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.1 || d((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < 0.3) continue;
    out.push([a, b]);
  }
  return out;
}
// Curved balconies stacked before a front: a slab on every floor with a glass railing along its free edges, a roof slab
function bow(B, house, Bw) {
  const K = RAILS.glass;
  for (const y of Bw.floors) {
    slabPoly(B, Bw.ring, y - 0.22, y, TRIM.slab);
    for (const [a, b] of bowEdges(house, Bw)) railing(B, wallFrame(a, b), 0, Math.hypot(b[0] - a[0], b[1] - a[1]), 0, y, K);
  }
  if (Bw.top !== undefined) slabPoly(B, Bw.ring, Bw.top - 0.3, Bw.top, TRIM.slab);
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
// A door: a box in its colour in a frame, a step before it; a canopy over it, or an arched head of stone; a garage's
// wider and without a step
function door(B, house, Dr) {
  const F = wallOut(house, Dr.on[0], Dr.on[1]), h = Dr.w / 2, g = doorFoot(F, Dr) - (Dr.garage ? 0.1 : 0);
  const tall = Dr.garage ? 2.4 : 2.25;
  B.box('trim', F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.05, g, g + tall + 0.1, Dr.arch ? TRIM.stone : TRIM.sill);
  B.box('trim', F, Dr.s - h, Dr.s + h, 0.05, 0.08, g, g + tall, Dr.colour);
  if (Dr.garage) {
    // (the sectional door's panels: a dark line every half metre)
    for (let y = g + 0.5; y < g + tall - 0.1; y += 0.5) B.box('trim', F, Dr.s - h + 0.05, Dr.s + h - 0.05, 0.08, 0.09, y - 0.02, y + 0.02, Dr.colour.map((v) => v * 0.55));
    return;
  }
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
  if (Dr.canopy) B.box('trim', F, Dr.s - h - 0.5, Dr.s + h + 0.5, 0, 1.2, g + 2.55, g + 2.7, Dr.canopy);
  B.box('trim', F, Dr.s - h - 0.2, Dr.s + h + 0.2, 0, 0.4, house.base, g, TRIM.concrete);
}

// --- Colliders ----------------------------------------------------------------------------------------------------------------
/** An oriented collider box along a wall a → b (thin, centred on it), from `baseY` up to `top` (js/buildings.js' obb) */
function wallCollider(a, b, baseY, top, hz = 0.22) {
  const F = wallFrame(a, b), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, hx = F.len / 2;
  const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY, minY: baseY, maxY: top, obb: { cx, cz, hx, hz, cs, sn } };
}
/** The colliders of the buildings OpenStreetMap does not have: a thin box along every wall not inside another house */
export function streetColliders() {
  const out = [];
  for (const h of HOUSES.filter((q) => q.colliders)) {
    for (const p of h.parts) {
      const R = outwardRing(p.ring);
      for (let i = 0; i < R.length; i++) {
        const a = R[i], b = R[(i + 1) % R.length];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) continue;
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], F = wallFrame(a, b), o = onWall(F, F.len / 2, 0.3);
        if (HOUSES.some((q) => q !== h && q.id && (pointInRing(groundOutline(q), ...m) || pointInRing(groundOutline(q), ...o)))) continue;
        out.push(wallCollider(a, b, h.base, partTop(h, p, ...a)));
      }
    }
  }
  return out;
}

/** The camera spots for a look along the street */
export { VIEWS } from './museumstrasse-data.js';

/**
 * Builds the street into `scene`. Returns { group, colliders }: the two garage buildings' walls (OpenStreetMap has no
 * building there), at world heights (baseY set); the other houses' walls stand on their surveyed outlines
 * (js/landmarks.js); the balconies, bows, canopies and dormers hang over the ground or the roofs, the doors' steps stand
 * within 0.4 m of the walls.
 */
export function buildMuseumstrasse(scene) {
  const root = new THREE.Group();
  root.name = 'Museumstrasse';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'walls', name: 'Museumstrasse' }), M = materials();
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
    const Cn = house.cornice;
    if (Cn) house.parts.forEach((p, pi) => { if (p.top !== undefined && (!Cn.parts || Cn.parts.includes(pi))) slab(B, p, Cn.out, Cn.thick, Cn.colour, p.top); });
    for (const Sl of house.slabs || []) slab(B, house.parts[Sl.part], Sl.out, Sl.thick, Sl.colour, Sl.y);
    stepWalls(B, house, (y) => vOf(house, y) - CLOSED);
    for (const Bl of house.balconies || []) balcony(B, house, Bl);
    for (const Bw of house.bows || []) bow(B, house, Bw);
    for (const Dr of house.doors || []) door(B, house, Dr);
    for (const Ch of house.chimneys || []) chimney(B, house, Ch);
    for (const D of house.dormers || []) dormer(B, house, D);
    for (const Lt of house.letters || []) {
      const F = wallOut(house, Lt.on[0], Lt.on[1]);
      B.decal(F, Lt.s - Lt.w / 2, Lt.s + Lt.w / 2, 0.03, Lt.y0, Lt.y1, Lt.key);
    }
  });
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: streetColliders() };
}
