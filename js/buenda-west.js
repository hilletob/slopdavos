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
  ATLAS, ATLAS_SIZE, BAY, HOUSES, STOREY, WIN, at, groundOutline, onWall, outwardRing, partTop, pointInRing, roofFrame, roofY, storeyOf, wallFrame, wallOut
} from './buenda-west-data.js';

export { HOUSES, ATLAS };

// The houses along the Bündastrasse's west part in Davos Dorf rebuilt by hand (js/buenda-west-data.js), standing in for
// their swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows (the
// pitched roofs draped with the aerial photograph): each house's surveyed volumes, its saddle roofs on their eaves, its
// render's colour, logs or larch boards on the chalets, windows drawn by the walls' material from their uv (metres along
// the wall from its middle, metres up the house's floors' grid) with the shutters of their house, timber balcony bands,
// loggias, porches, garage doors, eaves slabs. One merged mesh per material for the whole quarter: the walls (their
// colours as vertex colours), the roofs, the trim (vertex colours), the porches' and gables' glass, Grisonetta's name and
// the house number of Dischmastrasse 17.

for (const h of HOUSES) excludeBuildings(h.exclude);
// (the player's walls on the surveyed walls at the ground, one union outline per house, not on OSM's outlines:
// js/landmarks.js; the garage block OpenStreetMap does not have returns its walls as colliders)
for (const h of HOUSES) if (h.id) SURVEYED_FOOTPRINTS.set(h.id, [groundOutline(h)]);

const S = STOREY;
// v of a wall: nominal metres up its house's floors' grid (a house's own storey drawn as S; the ground floor's foot at 40
// storeys); closed walls carry v − CLOSED, timber ± TIMBER (all multiples of a storey: the window grid's place stays)
const UP = 40 * S, CLOSED = 300 * S, TIMBER = 1000 * S;
const vOf = (house, y) => ((y - house.floor) * S) / storeyOf(house) + UP;
// a house's windows in metres over its storeys' feet (the nominal ones scaled to its storey)
const winOf = (house) => { const k = storeyOf(house) / S; return { lo: WIN.lo * k, hi: WIN.hi * k }; };
// aHalf: the half length the bays are laid out on (in the house's scaled metres), + 1000 × the shutters' kind +
// 10000 × the house's index (its lit windows of its own)
const halfCode = (hi, house, half) => half + 1000 * house.shutters + 10000 * hi;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const ROOF = [0.1, 0.096, 0.092], FRAME_C = [0.6, 0.6, 0.57];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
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
  // the render with a little weathering; logs or boards: a course every 0.2 m, each a shade of its own, dark joints
  const base = attribute('color', 'vec3');
  const render = base.mul(mix(float(0.95), float(1.05), worldNoise(0.4)));
  const course = V.div(0.2).floor(), fc = fract(V.div(0.2));
  const joint = smoothstep(0.12, 0.0, fc).max(smoothstep(0.88, 1.0, fc)).mul(fine).mul(0.45);
  const wood = base.mul(hash(course.mul(17.3)).mul(0.3).add(0.85)).mul(float(1).sub(joint));
  const wall = mix(render, wood, logs);
  // the shutters beside each window: green, white or brown by the house
  const sh = rect(WIN.half + 0.5, WIN.lo, WIN.hi).sub(rect(WIN.half + 0.06, WIN.lo - 0.02, WIN.hi + 0.02)).max(0)
    .mul(open).mul(step(0.5, kind));
  const slats = smoothstep(0.02, 0.0, abs(fract(fv.div(0.09)).sub(0.5)).sub(0.4)).mul(fine).mul(0.25);
  const shC = mix(mix(vec3(0.05, 0.16, 0.07), vec3(0.58, 0.58, 0.55), step(1.5, kind)), vec3(0.17, 0.085, 0.045), step(2.5, kind)).mul(float(1).sub(slats));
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
  c = mix(c, vec3(...FRAME_C), win);
  c = mix(c, glassC, pane);
  c = mix(c, vec3(0.55, 0.52, 0.46), curtain);
  sunk.finish(m, c, vec3(0.3, 0.29, 0.27));
  const shiny = pane.mul(float(1).sub(curtain));
  m.roughnessNode = mix(float(0.88), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  // (houses of flats: a window lit here and there in the evening, fewer towards midnight)
  m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 61, { share: 0.3, late: 0.1, tone: twoTones([1.0, 0.82, 0.6], [0.9, 0.92, 1.0], 0.75) })
    .mul(pane).mul(mix(float(1), float(0.55), curtain)).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, id);
  M.walls = m;
  return M;
}

// --- The lettering: one canvas atlas (Grisonetta's name, the house number 17 on the Dischmastrasse) ------------------------
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  cell('grisonetta', (w, h) => {
    g.fillStyle = '#2a2420';
    g.font = `600 ${Math.round(h * 0.62)}px serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('GRISONETTA', w / 2, h / 2 + 2);
  });
  // a white plate with a black number in a thin frame
  cell('no17', (w, h) => {
    g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f2ee'; g.fillRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#151515'; g.font = `700 ${Math.round(h * 0.66)}px sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('17', w / 2, h / 2 + 2);
  });
  return canvasTexture(canvas);
}

// --- Geometry helpers ------------------------------------------------------------------------------------------------------
const TRIM = {
  plinth: [0.22, 0.215, 0.205], frame: FRAME_C, soffit: [0.09, 0.05, 0.028], fascia: [0.11, 0.058, 0.03],
  concrete: [0.36, 0.35, 0.33], timber: [0.16, 0.085, 0.045], metal: [0.2, 0.21, 0.22], glassRail: [0.2, 0.25, 0.27],
  sill: [0.3, 0.29, 0.27], slate: [0.12, 0.12, 0.13], larch: [0.34, 0.17, 0.075], greyBoards: [0.17, 0.155, 0.135]
};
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
/** A quad facing up (or down) whichever way its corners run */
function quadUp(B, bucket, pts, up, opt = {}) {
  const [a, b, c, d] = pts;
  const n = cross(sub(b, a), sub(d, a)).map((v, i) => v + cross(sub(c, b), sub(a, b))[i]);
  quad(B, bucket, (n[1] >= 0) === up ? [a, b, c, d] : [a, d, c, b], undefined, opt);
}
// (a point inside one of all the quarter's parts, but `self`: the highest of their tops there, or −Infinity)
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
  const st = storeyOf(house), k = Math.ceil((y - winOf(house).lo - house.floor) / st - 1e-9);
  return house.floor + k * st;
}
// (a wall the part names blind: its segment's ends on the wall's line, within it)
function blindWall(part, F) {
  return (part.blind || []).some((seg) => seg.every(([x, z]) => {
    const dx = x - F.a[0], dz = z - F.a[1], s = dx * F.u[0] + dz * F.u[1];
    return Math.abs(dx * F.n[0] + dz * F.n[1]) < 0.1 && s > -0.1 && s < F.len + 0.1;
  }));
}
const timberOn = (house) => (house.timber ? house.timber.from : Infinity);
const timberColour = (house) => house.timber?.colour || [0.2, 0.105, 0.055];

// --- The walls ---------------------------------------------------------------------------------------------------------------
// One wall of a part: its top (the part's roof) and its foot (the base, or the top of a part before it) sampled every
// 0.25 m, cut into runs where both are straight, each run into slices at the levels where its look changes (the
// windows' band, the logs); the gables' windows as trim over the band
function wall(B, hi, house, pi, F) {
  const part = house.parts[pi], scale = house.bay || 1, st = storeyOf(house), W = winOf(house);
  const n = Math.max(1, Math.ceil(F.len / 0.25));
  const sK = [], top = [], bot = [];
  for (let k = 0; k <= n; k++) {
    const s = (F.len * k) / n;
    sK.push(s);
    top.push(partTop(house, part, ...onWall(F, s, -0.05)));
    bot.push(Math.max(house.base, coverAt(part, ...onWall(F, s, 0.3))));
  }
  const mid = F.len / 2, half = mid / scale;
  const tBand = timberOn(house);
  // the band of windows' top: the last storey whose windows fit under the wall's lowest top
  const minTop = Math.min(...top);
  let snap = storeyFrom(house, -100);
  while (snap + st + W.hi + 0.2 <= minTop) snap += st;
  const bandTop = part.closed ? -Infinity : snap + W.hi + 0.2;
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
    const ta = top[ka], tb = top[kb], ba = bot[ka], bb = bot[kb];
    if (ta - ba < 0.01 && tb - bb < 0.01) continue;
    // the windows from: over the highest ground along the run where it stands free, over the part before it elsewhere
    const covered = Math.max(ba, bb) > house.base + 0.01;
    const clear = Math.max(0.15, (house.plinth || 0) + 0.1);
    let from = covered ? Math.max(ba, bb) + 0.3 : groundAlong(F, sa, sb) + clear;
    if (part.winFrom !== undefined) from = Math.max(from, part.winFrom + W.lo);
    const win0 = part.closed || blindWall(part, F) ? Infinity : storeyFrom(house, from);
    const levels = [win0, bandTop, tBand].filter((y) => Number.isFinite(y)).sort((p, q) => p - q);
    // the run cut where its top or foot crosses a level
    const T = (s) => ta + ((tb - ta) * (s - sa)) / (sb - sa), Bt = (s) => ba + ((bb - ba) * (s - sa)) / (sb - sa);
    const cuts = [sa, sb];
    for (const L of levels) for (const [ya, yb] of [[ta, tb], [ba, bb]]) {
      if ((ya - L) * (yb - L) < 0) cuts.push(sa + ((L - ya) / (yb - ya)) * (sb - sa));
    }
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
        const open = ym >= win0 - 1e-6 && ym <= bandTop + 1e-6;
        const logs = yc >= tBand && !part.closed;
        const colour = logs ? timberColour(house) : part.colour || house.colour;
        const off = (logs ? (open ? TIMBER : -TIMBER) : 0) - (open ? 0 : CLOSED);
        const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
        const V = (y) => vOf(house, y) + off, Uu = (s) => (s - mid) / scale;
        // (an end where the foot meets the top: its two corners one point)
        const A0 = Math.min(a0, a1), A1 = Math.max(a0, a1), B0 = Math.min(b0, b1), B1 = Math.max(b0, b1);
        quad(B, 'walls', [P(s0, A0), P(s1, B0), P(s1, B1), P(s0, A1)],
          [[Uu(s0), V(A0)], [Uu(s1), V(B0)], [Uu(s1), V(B1)], [Uu(s0), V(A1)]],
          { half: open ? halfCode(hi, house, half) : 0, colour });
      }
    }
  }
  // the gable's windows: a storey or two over the band where the gable is wide enough
  if (part.roofs && !part.closed) {
    for (let y = snap + st; y + W.hi + 0.3 < Math.max(...top); y += st) {
      const need = y + W.hi + 0.3;
      let g0 = null, g1 = null;
      for (let k = 0; k <= n; k++) if (top[k] >= need && bot[k] < y + W.lo - 0.1) { if (g0 === null) g0 = sK[k]; g1 = sK[k]; }
      if (g0 === null || g1 - g0 < 1.6) continue;
      const m = (g0 + g1) / 2, list = g1 - g0 > 4.6 ? [m - 1.15, m + 1.15] : [m];
      for (const s of list) gableWindow(B, F, s, y, W);
    }
  }
  plinth(B, house, F, sK, bot);
}
// A window in a gable: its white frame, a post, its glass (lit at night)
function gableWindow(B, F, s, y, W = WIN) {
  const h = WIN.half;
  B.box('trim', F, s - h - 0.07, s + h + 0.07, 0, 0.05, y + W.lo - 0.07, y + W.hi + 0.07, TRIM.frame);
  B.box('trim', F, s - 0.035, s + 0.035, 0.08, 0.11, y + W.lo, y + W.hi, TRIM.frame);
  const P = (q, yy) => { const [x, z] = onWall(F, q, 0.08); return [x, yy, z]; };
  B.quad('glass', P(s - h, y + W.lo), P(s + h, y + W.lo), P(s + h, y + W.hi), P(s - h, y + W.hi));
  B.box('trim', F, s - h - 0.1, s + h + 0.1, 0, 0.14, y + W.lo - 0.12, y + W.lo - 0.05, TRIM.sill);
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
// A saddle roof: its two faces, the soffit under them, a fascia board round its edges
function roof(B, R) {
  const F = roofFrame(R), L = F.L;
  const P = (t, c, dy = 0) => { const [x, z] = at(F, t, c); return [x, roofY(R, x, z) + dy, z]; };
  const faces = [
    [[0, R.cR], [L, R.cR], [L, 0], [0, 0]],
    [[0, -R.cL], [0, 0], [L, 0], [L, -R.cL]]
  ];
  for (const f of faces) {
    // (the ridge's points a hair inside, so that roofY there is the ridge's)
    const pts = f.map(([t, c]) => P(Math.min(Math.max(t, 1e-4), L - 1e-4), c));
    quadUp(B, 'roof', pts, true);
    quadUp(B, 'trim', pts.map((p) => [p[0], p[1] - 0.1, p[2]]), false, { colour: TRIM.soffit });
  }
  // the fascia: round the outline, along the eaves and up the verges
  const [cx, cz] = at(F, L / 2, (R.cR - R.cL) / 2), centre = [cx, R.eaves - 1, cz];
  const edge = [[0, -R.cL], [L, -R.cL], [L - 1e-4, 0], [L, R.cR], [0, R.cR], [1e-4, 0]];
  for (let i = 0; i < edge.length; i++) {
    const [ta, ca] = edge[i], [tb, cb] = edge[(i + 1) % edge.length];
    const a = P(Math.min(Math.max(ta, 1e-4), L - 1e-4), ca), b = P(Math.min(Math.max(tb, 1e-4), L - 1e-4), cb);
    quadOut(B, 'trim', [[a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]], [b[0], b[1] - 0.26, b[2]], [a[0], a[1] - 0.26, a[2]]], centre, { colour: TRIM.fascia });
  }
}
// The eaves slab round a flat part's top (or a slab at `y`): a box along every edge whose wall stands free up there;
// `roofed`, the roof's skin over it too (a wide overhang, its snow in winter, the box's top under it)
function slab(B, part, out, thick, colour, y, roofed = false) {
  const R = outwardRing(part.ring);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.3) continue;
    const [x, z] = onWall(F, F.len / 2, 0.3);
    if (coverAt(part, x, z) >= y - 0.05) continue;
    B.box('trim', F, -out, F.len + out, -0.05, out, y - thick, y + 0.03, colour);
    if (roofed) {
      const P = (s, o) => { const [px, pz] = onWall(F, s, o); return [px, y + 0.045, pz]; };
      quadUp(B, 'roof', [P(-out, -0.05), P(F.len + out, -0.05), P(F.len + out, out), P(-out, out)], true);
    }
  }
}

// A balcony: its slab out of the wall, a railing round its three free sides (timber boards or glass)
function balcony(B, house, Bl) {
  const F = wallOut(house, Bl.on[0], Bl.on[1]);
  const s0 = Bl.s0 ?? 0.2, s1 = Bl.s1 ?? F.len - 0.2, d = Bl.depth, rh = 1.0;
  const kinds = {
    timber: { slab: TRIM.concrete, panel: TRIM.timber, rail: TRIM.timber, post: TRIM.timber },
    glass: { slab: TRIM.concrete, panel: TRIM.glassRail, rail: TRIM.metal, post: TRIM.metal },
    // fresh larch boards (Dischmastrasse 17's front), and boards gone grey with the weather (its side wings')
    larch: { slab: TRIM.larch, panel: TRIM.larch, rail: TRIM.larch, post: TRIM.larch },
    grey: { slab: TRIM.greyBoards, panel: TRIM.greyBoards, rail: TRIM.greyBoards, post: TRIM.greyBoards }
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
      const n = Math.max(1, Math.round((b - a) / 1.8));
      for (let k = 0; k <= n; k++) {
        const s = a + ((b - a) * k) / n;
        B.box('trim', G, s - 0.03, s + 0.03, o - 0.07, o + 0.01, y, y + rh, K.post);
      }
    }
  }
}

// An awning over a terrace's door band: a sloping canvas from the wall, its valance
function awning(B, house, Aw) {
  const F = wallOut(house, Aw.on[0], Aw.on[1]);
  const P = (s, y, o) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  quadUp(B, 'trim', [P(Aw.s0, Aw.y, 0.05), P(Aw.s1, Aw.y, 0.05), P(Aw.s1, Aw.y - 0.5, 1.4), P(Aw.s0, Aw.y - 0.5, 1.4)], true, { colour: Aw.colour });
  quadUp(B, 'trim', [P(Aw.s0, Aw.y - 0.05, 0.05), P(Aw.s1, Aw.y - 0.05, 0.05), P(Aw.s1, Aw.y - 0.55, 1.4), P(Aw.s0, Aw.y - 0.55, 1.4)], false, { colour: Aw.colour });
  B.box('trim', F, Aw.s0, Aw.s1, 1.37, 1.42, Aw.y - 0.75, Aw.y - 0.5, Aw.colour);
}

// A door: a box in its colour in a frame, a step before it; a porch (two posts under a small gable roof) or a canopy; a
// garage's: a sectional door `h` high on the ground, its panels' joints, no step
function door(B, house, Dr) {
  const F = wallOut(house, Dr.on[0], Dr.on[1]), h = Dr.w / 2;
  if (Dr.garage) {
    const g0 = groundAlong(F, Dr.s - h, Dr.s + h) + 0.02, top = g0 + (Dr.h || 2.3);
    B.box('trim', F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.04, g0, top + 0.08, TRIM.sill);
    B.box('trim', F, Dr.s - h, Dr.s + h, 0.04, 0.07, g0, top, Dr.colour);
    for (let y = g0 + 0.5; y < top - 0.1; y += 0.5) B.box('trim', F, Dr.s - h + 0.04, Dr.s + h - 0.04, 0.07, 0.08, y - 0.02, y, TRIM.metal);
    return;
  }
  const g = groundAlong(F, Dr.s - h, Dr.s + h) + 0.12;
  B.box('trim', F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.05, g, g + 2.35, TRIM.sill);
  B.box('trim', F, Dr.s - h, Dr.s + h, 0.05, 0.08, g, g + 2.25, Dr.colour);
  B.box('trim', F, Dr.s - h - 0.2, Dr.s + h + 0.2, 0, 0.4, house.base, g, TRIM.concrete);
  if (Dr.canopy) B.box('trim', F, Dr.s - h - 0.5, Dr.s + h + 0.5, 0, 1.2, g + 2.55, g + 2.7, Dr.canopy);
  if (Dr.porch) {
    const w = h + 0.55, d = 1.5, eave = g + 2.6, ridge = eave + 0.75;
    for (const s of [Dr.s - w + 0.08, Dr.s + w - 0.08]) B.box('trim', F, s - 0.07, s + 0.07, d - 0.16, d - 0.02, g - 0.12, eave, Dr.porch);
    const P = (s, y, o) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    const centre = P(Dr.s, eave - 1, d / 2);
    for (const [sa, sb] of [[Dr.s - w - 0.15, Dr.s], [Dr.s, Dr.s + w + 0.15]]) {
      const ya = sa < Dr.s ? eave - 0.1 : ridge, yb = sb > Dr.s ? eave - 0.1 : ridge;
      quadUp(B, 'roof', [P(sa, ya, 0), P(sb, yb, 0), P(sb, yb, d + 0.2), P(sa, ya, d + 0.2)], true);
      quadUp(B, 'trim', [P(sa, ya - 0.08, 0), P(sb, yb - 0.08, 0), P(sb, yb - 0.08, d + 0.2), P(sa, ya - 0.08, d + 0.2)], false, { colour: TRIM.soffit });
    }
    // (its gable over the door: a board triangle)
    const ga = P(Dr.s - w, eave, d), gb = P(Dr.s + w, eave, d), gt = P(Dr.s, ridge - 0.05, d);
    const n = cross(sub(gb, ga), sub(gt, ga));
    if (dot(n, sub(ga, centre)) >= 0) B.tri('trim', ga, gb, gt, undefined, { colour: Dr.porch });
    else B.tri('trim', ga, gt, gb, undefined, { colour: Dr.porch });
  }
}

// A railing round a flat roof (a terrace): posts and a rail along its free edges
function terrace(B, part) {
  const R = outwardRing(part.ring);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.5) continue;
    const [x, z] = onWall(F, F.len / 2, 0.3);
    if (coverAt(part, x, z) >= part.top - 0.05) continue;
    const [ix, iz] = onWall(F, F.len / 2, -0.4);
    if (coverAt(part, ix, iz) > part.top + 0.5) continue;
    const y = part.top;
    B.box('trim', F, 0, F.len, -0.12, -0.06, y + 0.95, y + 1.02, part.railing);
    const n = Math.max(1, Math.round(F.len / 1.2));
    for (let k = 0; k <= n; k++) { const s = (F.len * k) / n; B.box('trim', F, s - 0.03, s + 0.03, -0.12, -0.06, y, y + 1.0, part.railing); }
  }
}

// A roof slab on posts (the garage row's): its top, its underside, a pale edge round it, posts along a line under it
function canopy(B, Cp) {
  const R = outwardRing(Cp.ring), y0 = Cp.y - Cp.thick;
  flatRoof(B, R, Cp.y);
  const contour = R.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const p = [R[i], R[j], R[k]].map((q) => [q[0], y0, q[1]]);
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    const t = up ? [p[0], p[2], p[1]] : p;
    B.tri('trim', t[0], t[1], t[2], undefined, { colour: TRIM.soffit });
  }
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    B.box('trim', F, -0.02, F.len + 0.02, -0.02, 0.04, y0 - 0.02, Cp.y + 0.04, Cp.edge);
  }
  for (const [x, z] of canopyPosts(Cp)) {
    const F = wallFrame([x - 0.08, z], [x + 0.08, z]);
    B.box('trim', F, 0, 0.16, -0.08, 0.08, groundHeight(x, z) - 0.3, y0, TRIM.metal);
  }
}
/** The canopy's posts: along its line, every `step` m or less */
export function canopyPosts(Cp) {
  const [a, b] = Cp.posts, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / Cp.step));
  const out = [];
  for (let k = 0; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  return out;
}

/** An oriented collider box along a wall a → b (thin, centred on it), from `baseY` up to `top` (js/promenade-dorf.js') */
function wallCollider(a, b, baseY, top, hz = 0.22) {
  const F = wallFrame(a, b), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, hx = F.len / 2;
  const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY, minY: baseY, maxY: top, obb: { cx, cz, hx, hz, cs, sn } };
}
/** The colliders of the houses OpenStreetMap does not have: a thin box along every wall not inside another house */
export function quarterColliders() {
  const out = [];
  for (const h of HOUSES.filter((q) => q.colliders)) {
    for (const p of h.parts) {
      const R = outwardRing(p.ring);
      for (let i = 0; i < R.length; i++) {
        const a = R[i], b = R[(i + 1) % R.length];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) continue;
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (HOUSES.some((o) => o !== h && o.id && pointInRing(groundOutline(o), ...m))) continue;
        out.push(wallCollider(a, b, h.base, partTop(h, p, ...a)));
      }
    }
    // (the canopy's posts, standing free)
    if (h.canopy) for (const [x, z] of canopyPosts(h.canopy)) out.push(wallCollider([x - 0.1, z], [x + 0.1, z], h.base, h.canopy.y - h.canopy.thick, 0.1));
  }
  return out;
}

/** The camera spots for a look along the street */
export { VIEWS } from './buenda-west-data.js';

/**
 * Builds the quarter into `scene`. Returns { group, colliders }: the two garage buildings' walls and the garage row's
 * canopy posts (OpenStreetMap has no building there), at world heights (baseY set); the other houses' walls stand on their surveyed outlines (js/landmarks.js); the
 * balconies, awnings, porches' roofs and canopies hang over the ground, the doors' steps and the porches' posts stand
 * within 1.5 m of the walls.
 */
export function buildBuendaWest(scene) {
  const root = new THREE.Group();
  root.name = 'Bündastrasse west';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'walls', name: 'Bündastrasse west' }), M = materials();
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
    if (Cn) house.parts.forEach((p, pi) => { if (p.top !== undefined && (!Cn.parts || Cn.parts.includes(pi))) slab(B, p, Cn.out, Cn.thick, Cn.colour, p.top, Cn.roofed); });
    for (const Sl of house.slabs || []) slab(B, house.parts[Sl.part], Sl.out, Sl.thick, Sl.colour, Sl.y);
    stepWalls(B, house, (y) => vOf(house, y) - CLOSED);
    for (const Bl of house.balconies || []) balcony(B, house, Bl);
    for (const Aw of house.awnings || []) awning(B, house, Aw);
    for (const Dr of house.doors || []) door(B, house, Dr);
    if (house.canopy) canopy(B, house.canopy);
    if (house.stair) {
      const St = house.stair, F = wallOut(house, St.on[0], St.on[1]), top = house.parts[0].top;
      B.box('trim', F, St.s0, St.s1, 0, 0.06, groundAlong(F, St.s0, St.s1) + 0.4, top - 0.4, St.colour);
    }
    for (const Lt of house.letters || []) {
      const F = wallOut(house, Lt.on[0], Lt.on[1]);
      B.decal(F, Lt.s - Lt.w / 2, Lt.s + Lt.w / 2, Lt.o ?? 0.03, Lt.y0, Lt.y1, Lt.key);
    }
  });
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: quarterColliders() };
}
