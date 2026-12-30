import * as THREE from 'three/webgpu';
import { stepWalls } from './house-gaps.js';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  BAY, HOUSES, STOREY, WIN, at, groundOutline, onWall, outwardRing, partTop, pointInRing, roofFrame, roofY, storeyOf, wallFrame, wallOut, winOf
} from './dorfstrasse-data.js';

export { HOUSES };

// The Dorfstrasse's houses in Davos Dorf rebuilt by hand (js/dorfstrasse-data.js), standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows: each house's
// surveyed volumes, the Engadin house's saddle roof, its render's colour, dark boards on the Hotel Real's top storeys,
// windows drawn by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a
// nominal grid) with the shutters of their house, balconies, glazed shop fronts under their slabs, the hotel's bay
// window and stone portals, garage and bus doors, eaves slabs, the showroom block's pilasters, lettering. One merged
// mesh per material for the whole street: the walls (their colours as vertex colours), the roofs, the trim (vertex
// colours), the glass, the lettering.

for (const h of HOUSES) excludeBuildings(h.exclude);
// (the player's walls on the surveyed walls at the ground, one union outline per house, the annexes OpenStreetMap does
// not have within their house's: js/landmarks.js)
for (const h of HOUSES) SURVEYED_FOOTPRINTS.set(h.id, [groundOutline(h)]);
// (the Hotel Real's white house carries its name itself: no generic sign for the hotel's node on it)
SHOP_EXCLUSIONS.add('n656444213');

const S = STOREY;
// v of a wall: nominal metres up its house's storeys' grid (a house's storey drawn as S; the ground floor's foot at 40
// storeys); closed walls carry v − CLOSED, boards ± TIMBER (all multiples of a storey: the window grid's place stays)
const UP = 40 * S, CLOSED = 300 * S, TIMBER = 1000 * S;
const vOf = (house, y) => ((y - house.floor) * S) / storeyOf(house) + UP;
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
  const boards = step(2000, V).add(step(V, -2000));
  const bay = floor(U.div(BAY).add(0.5)), bu = U.sub(bay.mul(BAY));
  const storey = floor(V.div(S)), fv = V.sub(storey.mul(S));
  // (a window and its shutters fit in the wall)
  const open = step(abs(bay.mul(BAY)).add(WIN.half + 0.45), half);
  const rect = (hw, lo, hiY) => rectMask(bu, fv, hw, lo, hiY);
  // the render with a little weathering; boards: a course every 0.2 m (nominal), each a shade of its own, dark joints
  const base = attribute('color', 'vec3');
  const render = base.mul(mix(float(0.95), float(1.05), worldNoise(0.4)));
  const course = V.div(0.2).floor(), fc = fract(V.div(0.2));
  const joint = smoothstep(0.12, 0.0, fc).max(smoothstep(0.88, 1.0, fc)).mul(fine).mul(0.45);
  const wood = base.mul(hash(course.mul(17.3)).mul(0.3).add(0.85)).mul(float(1).sub(joint));
  const wall = mix(render, wood, boards);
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
  // (hotels and flats: a window lit here and there in the evening, fewer towards midnight)
  m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 67, { share: 0.3, late: 0.1, tone: twoTones([1.0, 0.82, 0.6], [0.9, 0.92, 1.0], 0.75) })
    .mul(pane).mul(mix(float(1), float(0.55), curtain)).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, id);
  M.walls = m;
  return M;
}

// --- Lettering and posters: one canvas atlas -----------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  hotelReal: [0, 0, 512, 64], hotelRealWhite: [512, 0, 512, 64], roessli: [0, 64, 512, 64], vbd: [512, 64, 256, 64],
  redBand: [768, 64, 256, 64], posterA: [0, 128, 256, 128], posterB: [256, 128, 256, 128]
};
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  const text = (t, colour, font, w, h) => {
    g.fillStyle = colour; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t, w / 2, h / 2 + 2);
  };
  // (the Hotel Real's name on its top storey's dark boards, pale; on the white house, dark)
  cell('hotelReal', (w, h) => text('HOTEL REAL', '#e6dcc2', `600 ${Math.round(h * 0.7)}px serif`, w, h));
  cell('hotelRealWhite', (w, h) => text('HOTEL REAL', '#2b2520', `600 ${Math.round(h * 0.58)}px serif`, w, h));
  cell('roessli', (w, h) => text('RÖSSLI', '#3a2414', `700 ${Math.round(h * 0.72)}px serif`, w, h));
  cell('vbd', (w, h) => text('VBD', '#e9eaea', `800 ${Math.round(h * 0.8)}px sans-serif`, w, h));
  cell('redBand', (w, h) => { g.fillStyle = '#a3241c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f0ea'; g.fillRect(0, h * 0.82, w, h * 0.06); });
  // (two posters, drawn freely: a coloured field, a band, a block of type)
  cell('posterA', (w, h) => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e2661f'; g.fillRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#1d3f73'; g.fillRect(6, h * 0.62, w - 12, h * 0.2);
    text('DAVOS', '#ffffff', `800 ${Math.round(h * 0.3)}px sans-serif`, w, h * 0.7);
  });
  cell('posterB', (w, h) => {
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f5f9e'; g.fillRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#f4c12e'; g.beginPath(); g.arc(w * 0.75, h * 0.35, h * 0.2, 0, Math.PI * 2); g.fill();
    text('SOMMER', '#ffffff', `800 ${Math.round(h * 0.24)}px sans-serif`, w * 0.8, h * 1.3);
  });
  return canvasTexture(canvas);
}

// --- Geometry helpers ------------------------------------------------------------------------------------------------------
const TRIM = {
  plinth: [0.22, 0.215, 0.205], frame: FRAME_C, soffit: [0.09, 0.05, 0.028], fascia: [0.11, 0.058, 0.03],
  concrete: [0.36, 0.35, 0.33], timber: [0.16, 0.085, 0.045], metal: [0.2, 0.21, 0.22], glassRail: [0.2, 0.25, 0.27],
  sill: [0.3, 0.29, 0.27], slab: [0.5, 0.5, 0.48]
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
// (a point inside one of all the street's parts, but `self`: the highest of their tops there, or −Infinity)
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
const boardsOf = (house, part) => part.timber || house.timber || null;

// --- The walls ---------------------------------------------------------------------------------------------------------------
// One wall of a part: its top (the part's roof) and its foot (the base, or the top of a part before it) sampled every
// 0.25 m, cut into runs where both are straight, each run into slices at the levels where its look changes (the
// windows' band, the boards); the gables' windows as trim over the band; the Engadin house's painted gables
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
  const bd = boardsOf(house, part), tBand = bd ? bd.from : Infinity;
  // the band of windows' top: the last storey whose windows fit under the wall's lowest top
  const minTop = Math.min(...top);
  let snap = storeyFrom(house, -100);
  while (snap + st + W.hi + 0.2 <= minTop) snap += st;
  const bandTop = snap + W.hi + 0.2;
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
    const T = (s) => ta + ((tb - ta) * (s - sa)) / (sb - sa), Bt = (s) => ba + ((bb - ba) * (s - sa)) / (sb - sa);
    // the windows from: over the highest ground along each bay where the wall stands free (on a slope the lowest
    // storey with windows steps up bay by bay), over the part before it elsewhere
    const covered = Math.max(ba, bb) > house.base + 0.01;
    const clear = Math.max(0.15, (house.plinth || 0) + 0.1);
    const winFrom = (p0, p1) => {
      if (blindWall(part, F)) return Infinity;
      let from = covered ? Math.max(Bt(p0), Bt(p1)) + 0.3 : groundAlong(F, p0, p1) + clear;
      if (part.winFrom !== undefined) from = Math.max(from, part.winFrom + W.lo);
      return storeyFrom(house, from);
    };
    const step = BAY * scale, edgesS = [sa];
    for (let k = Math.ceil((sa - mid) / step - 0.5); mid + (k + 0.5) * step < sb; k++) if (mid + (k + 0.5) * step > sa + 1e-6) edgesS.push(mid + (k + 0.5) * step);
    edgesS.push(sb);
    const pieces = [];
    for (let i = 0; i + 1 < edgesS.length; i++) {
      const w0 = winFrom(edgesS[i], edgesS[i + 1]), last = pieces[pieces.length - 1];
      if (last && last.win0 === w0) last.pb = edgesS[i + 1];
      else pieces.push({ pa: edgesS[i], pb: edgesS[i + 1], win0: w0 });
    }
    for (const { pa, pb, win0 } of pieces) {
      const levels = [win0, bandTop, tBand].filter((y) => Number.isFinite(y)).sort((p, q) => p - q);
      // the piece cut where its top or foot crosses a level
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
          const open = ym >= win0 - 1e-6 && ym <= bandTop + 1e-6;
          const wood = yc >= tBand;
          const colour = wood ? bd.colour : part.colour || house.colour;
          const off = (wood ? (open ? TIMBER : -TIMBER) : 0) - (open ? 0 : CLOSED);
          const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
          const V = (y) => vOf(house, y) + off, Uu = (s) => (s - mid) / scale;
          // (an end where the foot meets the top: its two corners one point)
          const A0 = Math.min(a0, a1), A1 = Math.max(a0, a1), B0 = Math.min(b0, b1), B1 = Math.max(b0, b1);
          quad(B, 'walls', [P(s0, A0), P(s1, B0), P(s1, B1), P(s0, A1)],
            [[Uu(s0), V(A0)], [Uu(s1), V(B0)], [Uu(s1), V(B1)], [Uu(s0), V(A1)]],
            { half: open ? halfCode(hi, house, half) : 0, colour });
        }
      }
      if (house.pediments && Number.isFinite(win0)) pediments(B, house, F, pa, pb, win0, bandTop, Math.min(T(pa), T(pb)));
    }
  }
  // the gable's windows: a storey or two over the band where the gable is wide enough
  if (part.roofs) {
    for (let y = snap + st; y + W.hi + 0.3 < Math.max(...top); y += st) {
      const need = y + W.hi + 0.3;
      let g0 = null, g1 = null;
      for (let k = 0; k <= n; k++) if (top[k] >= need && bot[k] < y + W.lo - 0.1) { if (g0 === null) g0 = sK[k]; g1 = sK[k]; }
      if (g0 === null || g1 - g0 < 1.6) continue;
      const m = (g0 + g1) / 2, list = g1 - g0 > 4.6 ? [m - 1.15, m + 1.15] : [m];
      for (const s of list) gableWindow(B, F, s, y + W.lo, y + W.hi);
    }
  }
  plinth(B, house, F, sK, bot);
}
/** The windows' middles along a wall (the walls' material's bays, laid out from its middle), s in metres from its start */
export function bayCentres(house, F) {
  const sc = house.bay || 1, mid = F.len / 2, out = [];
  for (let k = -20; k <= 20; k++) if (Math.abs(k) * BAY + WIN.half + 0.45 <= mid / sc + 1e-9) out.push(mid + k * BAY * sc);
  return out;
}
// The Engadin house's painted gables: a pale triangle with a dark edge over every window of a run
function pediments(B, house, F, sa, sb, win0, bandTop, runTop) {
  const st = storeyOf(house), W = winOf(house), w = (WIN.half + 0.14) * (house.bay || 1);
  for (const s of bayCentres(house, F)) {
    if (s - w < sa || s + w > sb) continue;
    for (let y = win0; y + W.hi + 0.2 <= bandTop + 1e-6; y += st) {
      const y0 = y + W.hi + 0.1, y1 = y0 + 0.38;
      if (y1 > runTop - 0.2) continue;
      const P = (q, yy, o) => { const [x, z] = onWall(F, q, o); return [x, yy, z]; };
      B.tri('trim', P(s - w - 0.05, y0 - 0.04, 0.02), P(s + w + 0.05, y0 - 0.04, 0.02), P(s, y1 + 0.05, 0.02), undefined, { colour: house.pediments });
      B.tri('trim', P(s - w + 0.08, y0 + 0.02, 0.035), P(s + w - 0.08, y0 + 0.02, 0.035), P(s, y1 - 0.08, 0.035), undefined, { colour: [0.62, 0.6, 0.55] });
    }
  }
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

/**
 * Where a balcony may stand along its wall at a floor `y`: the longest stretch of [s0, s1] (in half metres) over which
 * the ground and every part of the street stay clear under it (a balcony neither buried in the slope nor in a lower
 * wing's roof); null if none of 1 m
 */
export function balconyStretch(F, s0, s1, depth, y) {
  let best = null, cur = null;
  const n = Math.max(1, Math.round((s1 - s0) / 0.5));
  for (let k = 0; k <= n; k++) {
    const s = s0 + ((s1 - s0) * k) / n;
    const ok = [0.3, depth - 0.1].every((o) => { const [x, z] = onWall(F, s, o); return groundHeight(x, z) < y - 0.6 && coverAt(null, x, z) < y - 0.3; });
    if (ok) { cur = cur ? [cur[0], s] : [s, s]; if (!best || cur[1] - cur[0] > best[1] - best[0]) best = cur; } else cur = null;
  }
  return best && best[1] - best[0] >= 1 ? best : null;
}
// A balcony: its slab out of the wall, a railing round its three free sides (timber boards, glass or metal bars)
function balcony(B, house, Bl) {
  const F = wallOut(house, Bl.on[0], Bl.on[1]);
  const d = Bl.depth, rh = 1.0;
  const kinds = {
    timber: { slab: TRIM.concrete, panel: TRIM.timber, rail: TRIM.timber, post: TRIM.timber },
    glass: { slab: TRIM.slab, panel: TRIM.glassRail, rail: TRIM.metal, post: TRIM.metal },
    metal: { slab: TRIM.slab, panel: null, rail: TRIM.metal, post: TRIM.metal }
  };
  const K = kinds[Bl.rail] || kinds.timber;
  for (const y of Bl.floors) {
    const span = balconyStretch(F, Bl.s0 ?? 0.2, Bl.s1 ?? F.len - 0.2, d, y);
    if (!span) continue;
    const [s0, s1] = span;
    B.box('trim', F, s0, s1, 0, d, y - 0.2, y, K.slab);
    const sides = [
      { G: F, a: s0, b: s1, o: d },
      { G: wallFrame(onWall(F, s0, 0), onWall(F, s0, d)), a: 0, b: d, o: 0 },
      { G: wallFrame(onWall(F, s1, d), onWall(F, s1, 0)), a: 0, b: d, o: 0 }
    ];
    for (const { G, a, b, o } of sides) {
      B.box('trim', G, a, b, o - 0.06, o + 0.02, y + rh - 0.07, y + rh, K.rail);
      if (K.panel) B.box('trim', G, a, b, o - 0.04, o, y + 0.1, y + rh - 0.1, K.panel);
      else B.box('trim', G, a, b, o - 0.04, o, y + 0.12, y + 0.18, K.rail);
      const n = Math.max(1, Math.round((b - a) / (K.panel ? 1.8 : 1.0)));
      for (let k = 0; k <= n; k++) {
        const s = a + ((b - a) * k) / n;
        B.box('trim', G, s - 0.03, s + 0.03, o - 0.07, o + 0.01, y, y + rh, K.post);
      }
    }
  }
}

// An awning over a shop front: a sloping canvas from the wall, its valance
function awning(B, house, Aw) {
  const F = wallOut(house, Aw.on[0], Aw.on[1]);
  const P = (s, y, o) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  quadUp(B, 'trim', [P(Aw.s0, Aw.y, 0.05), P(Aw.s1, Aw.y, 0.05), P(Aw.s1, Aw.y - 0.5, 1.4), P(Aw.s0, Aw.y - 0.5, 1.4)], true, { colour: Aw.colour });
  quadUp(B, 'trim', [P(Aw.s0, Aw.y - 0.05, 0.05), P(Aw.s1, Aw.y - 0.05, 0.05), P(Aw.s1, Aw.y - 0.55, 1.4), P(Aw.s0, Aw.y - 0.55, 1.4)], false, { colour: Aw.colour });
  B.box('trim', F, Aw.s0, Aw.s1, 1.37, 1.42, Aw.y - 0.75, Aw.y - 0.5, Aw.colour);
}

/** A door's sill: on the ground before it, or the house's floor where that lies higher (the steps up under it) */
export function doorSill(house, F, Dr) {
  return Math.max(groundAlong(F, Dr.s - Dr.w / 2, Dr.s + Dr.w / 2) + 0.12, house.floor);
}
// A door: a box in its colour in a frame (a stone portal round it), a step before it; a porch or a canopy
function door(B, house, Dr) {
  const F = wallOut(house, Dr.on[0], Dr.on[1]), h = Dr.w / 2, g = doorSill(house, F, Dr), dh = Dr.h || 2.25;
  B.box('trim', F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.05, g, g + dh + 0.1, TRIM.sill);
  B.box('trim', F, Dr.s - h, Dr.s + h, 0.05, 0.08, g, g + dh, Dr.colour);
  B.box('trim', F, Dr.s - h - 0.2, Dr.s + h + 0.2, 0, 0.4, house.base, g, TRIM.concrete);
  if (Dr.stone) {
    // (the portal: two jambs, a lintel stepped up in three blocks as an arch's outline)
    for (const s of [Dr.s - h - 0.42, Dr.s + h + 0.08]) B.box('trim', F, s, s + 0.34, 0, 0.12, g, g + dh, Dr.stone);
    B.box('trim', F, Dr.s - h - 0.42, Dr.s + h + 0.42, 0, 0.12, g + dh, g + dh + 0.35, Dr.stone);
    B.box('trim', F, Dr.s - h * 0.6, Dr.s + h * 0.6, 0, 0.12, g + dh + 0.35, g + dh + 0.6, Dr.stone);
  }
  if (Dr.canopy) B.box('trim', F, Dr.s - h - 0.5, Dr.s + h + 0.5, 0, 1.2, g + dh + 0.3, g + dh + 0.45, Dr.canopy);
}

/** A glazed ground floor's frame: its sill (the floor or the ground, whichever is higher) and its head */
export function shopSpan(house, F, Sh) {
  const y0 = Math.max(groundAlong(F, Sh.s0, Sh.s1) + 0.35, house.floor + 0.3), y1 = house.floor + storeyOf(house) - 0.5;
  return [y0, y1];
}
// A shop front: a glazed band in a frame with mullions every 1.5 m or so, a sill under it
function shop(B, house, Sh) {
  const F = wallOut(house, Sh.on[0], Sh.on[1]), [y0, y1] = shopSpan(house, F, Sh);
  if (y1 - y0 < 1) return;
  const P = (s, y) => { const [x, z] = onWall(F, s, 0.06); return [x, y, z]; };
  B.quad('glass', P(Sh.s0, y0), P(Sh.s1, y0), P(Sh.s1, y1), P(Sh.s0, y1));
  B.box('trim', F, Sh.s0 - 0.12, Sh.s1 + 0.12, 0, 0.1, y1, y1 + 0.14, Sh.colour);
  B.box('trim', F, Sh.s0 - 0.12, Sh.s1 + 0.12, 0, 0.16, y0 - 0.12, y0, TRIM.sill);
  const n = Math.max(1, Math.round((Sh.s1 - Sh.s0) / 1.5));
  for (let k = 0; k <= n; k++) {
    const s = Sh.s0 + ((Sh.s1 - Sh.s0) * k) / n;
    B.box('trim', F, s - 0.05, s + 0.05, 0, 0.1, y0, y1, Sh.colour);
  }
}
// A slab over a shop front
function canopySlab(B, house, Cn) {
  const F = wallOut(house, Cn.on[0], Cn.on[1]);
  B.box('trim', F, Cn.s0, Cn.s1, 0, Cn.depth, Cn.y - 0.22, Cn.y, Cn.colour);
}
// A bay window standing out of a wall: its timber box, its glass on the front and the sides storey by storey
function oriel(B, house, Or) {
  const F = wallOut(house, Or.on[0], Or.on[1]), h = Or.w / 2, d = Or.depth, st = storeyOf(house);
  B.box('trim', F, Or.s - h, Or.s + h, 0, d, Or.y0, Or.y1, Or.colour);
  const P = (s, y, o) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  for (let y = house.floor + Math.ceil((Or.y0 - house.floor) / st - 1e-9) * st; y + st <= Or.y1 + 1e-6; y += st) {
    const lo = y + 0.95, up = y + st - 0.6;
    B.quad('glass', P(Or.s - h + 0.2, lo, d + 0.02), P(Or.s + h - 0.2, lo, d + 0.02), P(Or.s + h - 0.2, up, d + 0.02), P(Or.s - h + 0.2, up, d + 0.02));
    // (the sides' narrow panes, facing along the wall)
    const L = wallFrame(onWall(F, Or.s - h - 0.02, 0.12), onWall(F, Or.s - h - 0.02, d - 0.12));
    const R = wallFrame(onWall(F, Or.s + h + 0.02, d - 0.12), onWall(F, Or.s + h + 0.02, 0.12));
    for (const G of [L, R]) {
      const Q = (s, yy) => { const [x, z] = onWall(G, s, 0); return [x, yy, z]; };
      B.quad('glass', Q(0, lo), Q(G.len, lo), Q(G.len, up), Q(0, up));
    }
    B.box('trim', F, Or.s - h - 0.05, Or.s + h + 0.05, 0, d + 0.08, y - 0.12, y, TRIM.sill);
  }
}
// Pilasters on a wall: a box on every bay's edge from the first storey to the top
function fins(B, house, part, Fi) {
  const F = wallOut(house, Fi.on[0], Fi.on[1]), sc = house.bay || 1, mid = F.len / 2;
  const y0 = house.floor + storeyOf(house), y1 = partTop(house, part, ...onWall(F, mid, -0.1)) - 0.05;
  for (let k = -20; k <= 20; k++) {
    const s = mid + (k + 0.5) * BAY * sc;
    if (s < 0.2 || s > F.len - 0.2) continue;
    B.box('trim', F, s - 0.16, s + 0.16, 0, Fi.depth, y0, y1, Fi.colour);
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

/** The camera spots for a look along the street */
export { VIEWS } from './dorfstrasse-data.js';

/**
 * Builds the street into `scene`. Returns { group, colliders }: no colliders, every house's walls stand on its surveyed
 * outline (js/landmarks.js; the annexes OpenStreetMap does not have within their house's); the balconies, awnings,
 * canopies and the bay window hang over the ground, the doors' steps stand within half a metre of the walls.
 */
export function buildDorfstrasse(scene) {
  const root = new THREE.Group();
  root.name = 'Dorfstrasse';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'walls', name: 'Dorfstrasse' }), M = materials();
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
    stepWalls(B, house, (y) => vOf(house, y) - CLOSED);
    for (const Bl of house.balconies || []) balcony(B, house, Bl);
    for (const Sh of house.shops || []) shop(B, house, Sh);
    for (const Cp of house.canopies || []) canopySlab(B, house, Cp);
    for (const Aw of house.awnings || []) awning(B, house, Aw);
    for (const Dr of house.doors || []) door(B, house, Dr);
    for (const Or of house.oriels || []) oriel(B, house, Or);
    for (const Fi of house.fins || []) fins(B, house, house.parts.find((p) => p.ring.some(([x, z]) => Math.hypot(x - Fi.on[0][0], z - Fi.on[0][1]) < 0.05)) || house.parts[0], Fi);
    for (const Lt of house.letters || []) {
      const F = wallOut(house, Lt.on[0], Lt.on[1]);
      B.decal(F, Lt.s - Lt.w / 2, Lt.s + Lt.w / 2, 0.04, Lt.y0, Lt.y1, Lt.key);
    }
  });
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: [] };
}
