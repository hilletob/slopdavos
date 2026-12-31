import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  BAY, HOUSES, STOREY, STYLES, WIN, groundOutlines, onWall, outwardRing, partTop, pointInRing, roofEdges, solid, wallFrame, wallOut
} from './hochgebirgsklinik-data.js';

export { HOUSES };

// The Hochgebirgsklinik's campus at Davos Wolfgang rebuilt by hand (js/hochgebirgsklinik-data.js), standing in for its
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: the clinic's podium under its
// green roof with its ribbon windows and the screen of white slats, the ward block's Y with a balcony on every floor and
// its projecting roof slab, the ochre and white blocks behind, the campus building and the research building II in their
// white lamellas over a dark ground floor, the children's clinic, Haus G, the staff houses behind their larch balconies,
// the flats on the Prättigauerstrasse and three houses along the road. The windows are drawn by the walls' material from
// their uv (metres along the wall from its middle, the part's storeys up a nominal grid), in the look of each part
// (punched with or without shutters, French windows, ribbons, slats, lamellas, glazing, a depot's boards); the balconies'
// rails are one panel each with their bars drawn by the same material. One merged mesh per material for all of them: the
// walls (their colours as vertex colours), the gravel, the green and the dark roofs, the trim (vertex colours), the glass,
// the lettering.

for (const h of HOUSES) excludeBuildings(h.exclude);
// (the player's walls on the surveyed walls at the ground, one union outline per house: js/landmarks.js)
for (const h of HOUSES) for (const [id, rings] of groundOutlines(h)) SURVEYED_FOOTPRINTS.set(id, rings);

const S = STOREY;
// v of a wall: nominal metres up its part's storeys' grid (a storey drawn as S; the ground floor's foot at 40 storeys);
// closed walls and the rails carry v − CLOSED (a multiple of a storey: the window grid's place stays)
const UP = 40 * S, CLOSED = 300 * S;
const vOf = (part, y) => ((y - part.floor) * S) / part.storey + UP;
// aHalf: the half length of the wall the windows are laid out on (m), + 1000 × its look (STYLES) + 10000 × the house's
// index (its lit windows of its own); −1 on the rails' panels
const halfCode = (hi, style, half) => half + 1000 * style + 10000 * hi;
const RAIL_CODE = -1;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const GRAVEL = [0.24, 0.235, 0.225], DARK = [0.1, 0.098, 0.095], GREEN = [0.16, 0.17, 0.08], WHITE_FRAME = [0.6, 0.6, 0.58];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(GRAVEL, 0.92);
  M.dark = SIMPLE_SKINS.snowRoof(DARK, 0.85);
  M.green = SIMPLE_SKINS.snowRoof(GREEN, 0.95);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.02 });
  M.glass = SIMPLE_SKINS.glow([0.03, 0.036, 0.042], 0.1, 0.5, [1.0, 0.82, 0.6], 0.35);
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the houses' colours from the vertices, a window per bay and floor, lit at night)
    M.walls = SIMPLE_SKINS.windowed([1, 1, 1], S, WIN.lo / S, WIN.hi / S, 0.85, 0.32, { bay: BAY, half: WIN.half });
    M.walls.vertexColors = true;
    return M;
  }
  const fine = fade(8, 28), near = fade(40, 160), glow = nightGlow();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
  const U = uv().x, V = uv().y, A = attribute('aHalf', 'float');
  const rail = step(A, -0.5), Ap = A.max(0);
  const hi = floor(Ap.add(0.5).div(10000)), rest = Ap.sub(hi.mul(10000)), kind = floor(rest.add(0.5).div(1000)), half = rest.sub(kind.mul(1000));
  const is = (k) => step(k - 0.5, kind).mul(step(kind, k + 0.5));
  const bay = floor(U.div(BAY).add(0.5)), bu = U.sub(bay.mul(BAY));
  const storey = floor(V.div(S)), fv = V.sub(storey.mul(S));
  // (a window and a margin fit in the wall; the bands run to 0.3 m short of its ends)
  const openBay = step(abs(bay.mul(BAY)).add(WIN.half + 0.4), half).mul(step(0.5, half));
  const openBand = step(abs(U), half.sub(0.3)).mul(step(0.5, half));
  const rect = (hw, lo, hiY) => rectMask(bu, fv, hw, lo, hiY);
  // sunk into the wall (js/window-depth.js): the punched windows and the French ones each by itself, the ribbons, the glazing and the
  // depot's windows as bands
  const ones = is(0).add(is(1)).add(is(8)), bands = is(3).add(is(6)).add(is(7));
  const of = (window, french, ribbon, glazing, depot) => ones.mul(window).add(is(2).mul(french)).add(is(3).mul(ribbon)).add(is(6).mul(glazing)).add(is(7).mul(depot));
  const top = of(WIN.hi, 2.45, 2.45, 2.9, 2.8), foot = of(WIN.lo, 0.06, 0.85, 0.12, 1.95);
  const sunk = windowDepth({ bu, fv, open: openBay.mul(ones.add(is(2))).add(openBand.mul(bands)).mul(float(1).sub(rail)), half: mix(float(BAY / 2), of(WIN.half, 0.85, 0, 0, 0), float(1).sub(bands)),
    lo: foot, hi: top, ribbon: BAY, joined: bands, sill: { half: WIN.half + 0.07, lo: WIN.lo - 0.09, hi: WIN.lo } });
  const win = sunk.win, inner = (hw, lo, hiY) => sunk.rect(hw, lo, hiY), Us = U.add(sunk.shift);
  // (a mullion every `pitch` m along the wall, `w` wide)
  const mullion = (pitch, w) => smoothstep(w, w * 0.6, abs(fract(Us.div(pitch).add(0.5)).sub(0.5)).mul(pitch));
  const base = attribute('color', 'vec3');
  const render = base.mul(mix(float(0.95), float(1.05), worldNoise(0.4)));
  const glassC = mix(vec3(0.02, 0.024, 0.028), vec3(0.06, 0.075, 0.09), worldNoise(0.07));
  const frameW = vec3(...WHITE_FRAME), frameD = vec3(0.07, 0.075, 0.08);
  const post = smoothstep(0.035, 0.02, abs(sunk.u));

  // punched windows (0, 1, 8): a white frame, a post and a rail, a sill; green or brown shutters beside them (1, 8)
  const pWin = win;
  const pPane = inner(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07)
    .mul(float(1).sub(post.max(smoothstep(0.03, 0.018, abs(sunk.v.sub(WIN.lo + (WIN.hi - WIN.lo) * 0.62)))).mul(fine)));
  const sill = sunk.flat(rect(WIN.half + 0.07, WIN.lo - 0.09, WIN.lo).mul(openBay).mul(near));
  const sh = rect(WIN.half + 0.5, WIN.lo, WIN.hi).sub(rect(WIN.half + 0.06, WIN.lo - 0.02, WIN.hi + 0.02)).max(0).mul(openBay).mul(is(1).add(is(8)));
  const slats = smoothstep(0.02, 0.0, abs(fract(fv.div(0.09)).sub(0.5)).sub(0.4)).mul(fine).mul(0.25);
  const shC = mix(vec3(0.06, 0.16, 0.08), vec3(0.17, 0.085, 0.045), is(8)).mul(float(1).sub(slats));
  let punched = mix(render, shC, sh);
  punched = mix(punched, vec3(0.3, 0.29, 0.27), sill);
  punched = mix(punched, frameW, pWin);
  punched = mix(punched, glassC, pPane);
  // French windows behind the balconies (2): a door's height, two leaves and a transom, white frames
  const bWin = win;
  const bPane = inner(0.78, 0.12, 2.38).mul(float(1).sub(post.max(smoothstep(0.03, 0.018, abs(sunk.v.sub(2.0)))).mul(fine)));
  const balconyC = mix(mix(render, frameW, bWin), glassC, bPane);
  // ribbons (3): a band of glass along each storey, a pale grey mullion every 1.5 m
  const rBand = win;
  const rPane = rBand.mul(float(1).sub(mullion(1.5, 0.05).mul(fine.mul(0.8).add(0.2))));
  const ribbonC = mix(mix(render, vec3(0.42, 0.42, 0.41), rBand), glassC, rPane);
  // the screen (4): white slats every 0.2 m over a ribbon from 0.5 to 2.8 m (their mean far off)
  const scBand = rectMask(float(0), fv, 1, 0.5, 2.8).mul(openBand);
  const slat = step(0.42, fract(fv.div(0.2))).mul(fine).add(float(1).sub(fine).mul(0.55));
  const screenC = mix(render, mix(glassC, vec3(0.62, 0.62, 0.6), slat), scBand);
  const scPane = scBand.mul(float(1).sub(slat));
  // the lamellas (5): dark glass behind white lamellas 0.18 m deep every 0.36 m, the floor's slab, a post every 1.5 m
  const lam = step(fract(fv.div(0.36)), 0.5).max(step(fv, 0.32)).max(mullion(1.5, 0.05).mul(0.8));
  const lamMix = lam.mul(fine).add(float(1).sub(fine).mul(0.62));
  const lamOpen = step(0.5, half);
  const lamellaC = mix(render, mix(glassC, vec3(0.62, 0.62, 0.6), lamMix), lamOpen);
  const lPane = lamOpen.mul(float(1).sub(lamMix));
  // glazing (6): storey-high glass in dark frames, a mullion every 1.5 m
  const gBand = win;
  const gPane = gBand.mul(float(1).sub(mullion(1.5, 0.06)));
  const glassWallC = mix(mix(render, frameD, gBand), glassC, gPane);
  // the depot (7): upright boards (a dark joint every 0.16 m), a band of windows under the storey's top
  const joint = smoothstep(0.012, 0.0, abs(fract(U.div(0.16)).sub(0.5)).sub(0.45)).mul(fine).mul(0.4);
  const boards = render.mul(float(1).sub(joint));
  const dBand = win;
  const dPane = dBand.mul(float(1).sub(mullion(1.5, 0.06)));
  const depotC = mix(mix(boards, frameD, dBand), glassC, dPane);

  let c = punched;
  c = mix(c, balconyC, is(2));
  c = mix(c, ribbonC, is(3));
  c = mix(c, screenC, is(4));
  c = mix(c, lamellaC, is(5));
  c = mix(c, glassWallC, is(6));
  c = mix(c, depotC, is(7));
  // the rails' panels: bars every 0.11 m in the rail's colour, the dark of the balcony between them
  const bars = smoothstep(0.022, 0.012, abs(fract(U.div(0.11)).sub(0.5)).mul(0.11).sub(0.03)).mul(fine).add(float(1).sub(fine).mul(0.6));
  c = mix(c, mix(vec3(0.05, 0.05, 0.05), base, bars), rail);
  const pane = pPane.mul(is(0).add(is(1)).add(is(8))).add(bPane.mul(is(2))).add(rPane.mul(is(3))).add(scPane.mul(is(4)))
    .add(lPane.mul(is(5))).add(gPane.mul(is(6))).add(dPane.mul(is(7))).mul(float(1).sub(rail));
  sunk.finish(m, c, vec3(0.3, 0.29, 0.27), ones);
  m.roughnessNode = mix(float(0.88), float(0.12), pane);
  m.metalnessNode = pane.mul(0.5);
  // (rooms and offices: a window lit here and there in the evening, fewer towards midnight; a cell per bay and storey)
  m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 59, { share: 0.32, late: 0.1, tone: twoTones([1.0, 0.82, 0.6], [0.9, 0.93, 1.0], 0.7) })
    .mul(pane).mul(glow.mul(1.05));
  sunk.mirror(m, pane, bay.add(sunk.over).add(storey.mul(7.3)));
  M.walls = m;
  return M;
}

// --- Lettering: one canvas atlas ---------------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 128];
const ATLAS = { name: [0, 0, 1024, 128] };
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // (the clinic's name in its grey sans-serif, plain text)
  cell('name', (w, h) => {
    g.fillStyle = '#4a5560'; g.font = `600 ${Math.round(h * 0.62)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Hochgebirgsklinik Davos', w / 2, h / 2 + 2);
  });
  return canvasTexture(canvas);
}

// --- Geometry helpers ------------------------------------------------------------------------------------------------------
const TRIM = {
  plinth: [0.24, 0.235, 0.225], coping: [0.5, 0.5, 0.49], eaves: [0.56, 0.56, 0.54], soffit: [0.09, 0.05, 0.028],
  fascia: [0.11, 0.058, 0.03], concrete: [0.36, 0.35, 0.33], slab: [0.52, 0.52, 0.5], larch: [0.36, 0.2, 0.085],
  railWhite: [0.6, 0.6, 0.58], railLarch: [0.4, 0.24, 0.11], darkFrame: [0.07, 0.075, 0.08], door: [0.2, 0.11, 0.055],
  garage: [0.45, 0.45, 0.43], canopy: [0.58, 0.58, 0.56]
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A quad facing away from `centre` (its corners turned round if they face it) */
function quadOut(B, bucket, pts, centre, opt = {}) {
  const [a, b, c, d] = pts;
  const n = cross(sub(b, a), sub(d, a)), mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
  B.quad(bucket, ...(dot(n, sub(mid, centre)) >= 0 ? [a, b, c, d] : [a, d, c, b]), undefined, opt);
}
/** A triangle facing up (or down) whichever way its corners run; none if it has no area */
function triUp(B, bucket, [a, b, c], up, opt = {}) {
  const n = cross(sub(b, a), sub(c, a));
  if (Math.hypot(...n) < 1e-6) return;
  B.tri(bucket, ...((n[1] >= 0) === up ? [a, b, c] : [a, c, b]), undefined, opt);
}
// A flat face over an outline at `y` into the trim, facing up or down
function flatFace(B, ring, y, up, colour) {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) triUp(B, 'trim', [ring[i], ring[j], ring[k]].map(([x, z]) => [x, y, z]), up, { colour });
}
// (a point inside one of the campus' solid parts, but `self`: the highest of their tops there, or −Infinity)
function coverAt(self, x, z) {
  let y = -Infinity;
  for (const h of HOUSES) for (const p of h.parts) {
    if (p === self || !solid(p) || !pointInRing(p.ring, x, z)) continue;
    y = Math.max(y, partTop(h, p, x, z));
  }
  return y;
}
// The highest ground along a wall from s0 to s1, half a metre out of it
function groundAlong(F, s0 = 0, s1 = F.len) {
  let g = -Infinity;
  const n = Math.max(2, Math.ceil((s1 - s0) / 0.5));
  for (let k = 0; k <= n; k++) g = Math.max(g, groundHeight(...onWall(F, s0 + ((s1 - s0) * k) / n, 0.5)));
  return g;
}
// (where a look's windows start over a storey's foot, in metres of the part)
const LOW = { [STYLES.balcony]: 0.06, [STYLES.lamella]: 0.3, [STYLES.glass]: 0.12, [STYLES.screen]: 0.5, [STYLES.ribbon]: 0.85, [STYLES.depot]: 1.95 };
const lowOf = (part, style) => ((LOW[style] ?? WIN.lo) * part.storey) / S;
// (storey-high glass and the lamellas may stand on ground up to 0.8 m over their storey's foot: a shop front on a slope)
const SLACK = { [STYLES.lamella]: 0.8, [STYLES.glass]: 0.8 };
/** The foot of the lowest storey of a part whose windows (of `style`) stand `y` or higher */
function storeyFrom(part, style, y) {
  const k = Math.ceil((y - (SLACK[style] ?? 0) - lowOf(part, style) - part.floor) / part.storey - 1e-9);
  return part.floor + k * part.storey;
}
/** A part's look and colour at a height: its levels' (the first whose top lies over it), or its own */
function lookAt(part, y) {
  for (const [below, style, colour] of part.levels || []) if (y < below) return [style, colour || part.colour];
  return [part.style ?? STYLES.punched, part.colour];
}

// --- The walls ---------------------------------------------------------------------------------------------------------------
// One wall of a part: its top (the part's roof) and its foot (the base, or the top of a part before it) sampled every
// 0.25 m, cut into runs where both are straight, each run at the bays' edges (each bay's lowest window over its own
// ground) and into slices at the levels where its look changes (the windows' band, the part's levels)
function wall(B, hi, house, part, F) {
  const st = part.storey;
  const n = Math.max(1, Math.ceil(F.len / 0.25));
  const sK = [], top = [], bot = [];
  for (let k = 0; k <= n; k++) {
    const s = (F.len * k) / n;
    sK.push(s);
    top.push(partTop(house, part, ...onWall(F, s, -0.05)));
    bot.push(Math.max(house.base, coverAt(part, ...onWall(F, s, 0.3))));
  }
  const mid = F.len / 2, half = mid, w = BAY;
  const bayOf = (s) => Math.round((s - mid) / w);
  // the band of windows' top in each bay: the top of the last storey that fits under the bay's lowest top
  const tops = new Map();
  for (let j = 0; j <= n; j++) { const k = bayOf(sK[j]); tops.set(k, Math.min(tops.get(k) ?? Infinity, top[j])); }
  const bandAt = (s) => {
    if (part.closed) return -Infinity;
    const lo = tops.get(bayOf(s));
    return part.floor + Math.floor((lo - part.floor + 0.1) / st) * st;
  };
  const levels = (part.levels || []).map(([y]) => y);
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
  const pieces = [];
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
    const from = covered ? Math.max(ba, bb) + 0.3 : groundAlong(F, sa, sb) + 0.15;
    const lowStyle = lookAt(part, from)[0];
    const win0 = part.closed ? Infinity : storeyFrom(part, lowStyle, from);
    const bandTop = bandAt((sa + sb) / 2);
    const cutsY = [win0, bandTop, ...levels].filter((y) => Number.isFinite(y)).sort((p, q) => p - q);
    const T = (s) => ta + ((tb - ta) * (s - sa)) / (sb - sa), Bt = (s) => ba + ((bb - ba) * (s - sa)) / (sb - sa);
    const cuts = [sa, sb];
    for (const L of cutsY) for (const [ya, yb] of [[ta, tb], [ba, bb]]) {
      if ((ya - L) * (yb - L) < 0) cuts.push(sa + ((L - ya) / (yb - ya)) * (sb - sa));
    }
    // (and where the foot meets the top)
    if ((ta - ba) * (tb - bb) < 0) cuts.push(sa + ((ba - ta) / ((tb - ta) - (bb - ba))) * (sb - sa));
    cuts.sort((p, q) => p - q);
    const edges = [-Infinity, ...cutsY, Infinity];
    for (let j = 0; j + 1 < cuts.length; j++) {
      const s0 = cuts[j], s1 = cuts[j + 1];
      if (s1 - s0 < 1e-4) continue;
      for (let e = 0; e + 1 < edges.length; e++) {
        const lo = edges[e], up = edges[e + 1];
        const a0 = Math.max(Bt(s0), lo), a1 = Math.min(T(s0), up), b0 = Math.max(Bt(s1), lo), b1 = Math.min(T(s1), up);
        if (a1 - a0 < 0.002 && b1 - b0 < 0.002) continue;
        const ym = (Math.max(a0, b0) + Math.min(a1, b1)) / 2, yc = (a0 + a1 + b0 + b1) / 4;
        const open = ym >= win0 - 1e-6 && ym <= bandTop + 1e-6;
        const [style, colour] = lookAt(part, yc);
        const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
        const V = (y) => vOf(part, y) - (open ? 0 : CLOSED), Uu = (s) => s - mid;
        const A0 = Math.min(a0, a1), B0 = Math.min(b0, b1), A1 = Math.max(a0, a1), B1 = Math.max(b0, b1);
        const uvs = [[Uu(s0), V(A0)], [Uu(s1), V(B0)], [Uu(s1), V(B1)], [Uu(s0), V(A1)]];
        const opt = { half: open ? halfCode(hi, style, half) : 0, colour };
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
  plinth(B, house, part, F, sK, bot);
}
// A plinth of grey render along a wall's foot, 0.35 m over the ground where the wall stands free (in pieces of up to 4 m)
function plinth(B, house, part, F, sK, bot) {
  if (part.levels?.length) return; // (the campus' dark ground floor is its own plinth)
  const n = Math.max(1, Math.ceil(F.len / 4));
  for (let k = 0; k < n; k++) {
    const a = (F.len * k) / n, b = (F.len * (k + 1)) / n;
    const ia = Math.round((a / F.len) * (sK.length - 1)), ib = Math.round((b / F.len) * (sK.length - 1));
    if (bot[ia] > house.base + 0.01 || bot[ib] > house.base + 0.01) continue;
    const ga = groundHeight(...onWall(F, a, 0.3)) + 0.35, gb = groundHeight(...onWall(F, b, 0.3)) + 0.35;
    const P = (s, y) => { const [x, z] = onWall(F, s, 0.03); return [x, y, z]; };
    B.quad('trim', P(a, house.base), P(b, house.base), P(b, Math.max(gb, house.base + 0.2)), P(a, Math.max(ga, house.base + 0.2)), undefined, { colour: TRIM.plinth });
  }
}

// --- Roofs ------------------------------------------------------------------------------------------------------------------
// A pitched roof as the survey has it: its triangles, the soffit under them, a fascia board along its outline's edges
function roof(B, R) {
  let cx = 0, cz = 0, cy = Infinity;
  for (const t of R.tris) {
    const p = [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)];
    triUp(B, 'dark', p, true);
    triUp(B, 'trim', p.map((q) => [q[0], q[1] - 0.1, q[2]]), false, { colour: TRIM.soffit });
    for (const q of p) { cx += q[0] / (3 * R.tris.length); cz += q[2] / (3 * R.tris.length); cy = Math.min(cy, q[1]); }
  }
  for (const [a, b] of roofEdges(R)) {
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.05) continue;
    quadOut(B, 'trim', [[a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]], [b[0], b[1] - 0.24, b[2]], [a[0], a[1] - 0.24, a[2]]], [cx, cy - 1, cz], { colour: TRIM.fascia });
  }
}
// The edges of a flat part's roof whose walls stand free up there (a step out of them is over no higher part)
function freeEdges(part, y) {
  const R = outwardRing(part.ring), out = [];
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.3) continue;
    const [x, z] = onWall(F, F.len / 2, 0.3);
    if (coverAt(part, x, z) >= y - 0.05) continue;
    out.push(F);
  }
  return out;
}
// a thin bar along a frame's stretch: its front, back and top only (its ends and underside are not seen)
function bar(B, G, a, b, o0, o1, y0, y1, colour) {
  const P = (s, o, y) => { const [x, z] = onWall(G, s, o); return [x, y, z]; };
  B.quad('trim', P(a, o1, y0), P(b, o1, y0), P(b, o1, y1), P(a, o1, y1), undefined, { colour });
  B.quad('trim', P(b, o0, y0), P(a, o0, y0), P(a, o0, y1), P(b, o0, y1), undefined, { colour });
  B.quad('trim', P(a, o1, y1), P(b, o1, y1), P(b, o0, y1), P(a, o0, y1), undefined, { colour });
}
// The capping along a flat roof's free edges; or the projecting roof slab (`eaves`) round it
function roofEdge(B, part) {
  for (const F of freeEdges(part, part.top)) {
    if (part.eaves) {
      const { out, thick } = part.eaves;
      B.box('trim', F, -out, F.len + out, -0.05, out, part.top - thick + 0.1, part.top + 0.1, TRIM.eaves);
    } else {
      bar(B, F, -0.02, F.len + 0.02, -0.3, 0.06, part.top - 0.22, part.top + 0.12, TRIM.coping);
    }
  }
}

// --- Balconies -------------------------------------------------------------------------------------------------------------
const RAILS = {
  white: { slab: TRIM.slab, rail: TRIM.railWhite, post: TRIM.railWhite, depth: 1.5 },
  timber: { slab: TRIM.larch, rail: TRIM.railLarch, post: TRIM.larch, depth: 1.8 }
};
/**
 * A rail's panel: its two faces `o` before a frame's stretch a → b, from y0 to y1, in the walls' material (bars every
 * 0.11 m drawn by it, u metres along the stretch; v under the grid, so the phone draws it plain)
 */
function panel(B, G, a, b, o, y0, y1, colour) {
  const P = (s, oo, y) => { const [x, z] = onWall(G, s, oo); return [x, y, z]; };
  const v0 = -CLOSED - 2, v1 = v0 + (y1 - y0), opt = { half: RAIL_CODE, colour };
  B.quad('walls', P(a, o, y0), P(b, o, y0), P(b, o, y1), P(a, o, y1), [[a, v0], [b, v0], [b, v1], [a, v1]], opt);
  B.quad('walls', P(b, o - 0.03, y0), P(a, o - 0.03, y0), P(a, o - 0.03, y1), P(b, o - 0.03, y1), [[b, v0], [a, v0], [a, v1], [b, v1]], opt);
}
// A railing along a frame's stretch a → b, `o` before it, from the floor `y`: a panel of bars under a handrail
function railing(B, G, a, b, o, y, K) {
  if (b - a < 0.05) return;
  bar(B, G, a - 0.03, b + 0.03, o - 0.07, o + 0.02, y + 0.93, y + 1.0, K.rail);
  panel(B, G, a, b, o, y + 0.02, y + 0.93, K.rail);
}
// (the stretches along a wall where `ok(s)` holds, sampled every 0.5 m, each at least `min` m long)
function stretches(F, ok, min) {
  const out = [];
  let cur = null;
  for (let s = 0.25; s <= F.len - 0.2; s += 0.5) {
    if (ok(s)) cur = cur ? [cur[0], s + 0.25] : [s - 0.25, s + 0.25];
    else { if (cur && cur[1] - cur[0] >= min) out.push(cur); cur = null; }
  }
  if (cur && cur[1] - cur[0] >= min) out.push(cur);
  return out.map(([a, b]) => [Math.max(0.15, a), Math.min(F.len - 0.15, b)]);
}
// The balconies along a part's wall, storey by storey: a slab where the storey stands 2.2 m or more over the ground and
// over the parts before it, its wall reaching a storey higher; a railing round its free sides, posts between the slabs
function balconies(B, house, part, F) {
  const spec = part.balconies;
  if (!spec || F.len < 4 || (spec.dir !== undefined && F.n[1] < spec.dir)) return;
  const K = RAILS[spec.rail], d = K.depth, st = part.storey;
  for (let y = part.floor + st; ; y += st) {
    const ok = (s) => {
      const [x, z] = onWall(F, s, -0.05);
      if (partTop(house, part, x, z) < y + st - 0.1) return false;
      for (const o of [0.3, d / 2, d - 0.1]) {
        const p = onWall(F, s, o);
        if (groundHeight(...p) > y - 2.2 || coverAt(part, ...p) > y - 0.3) return false;
      }
      return true;
    };
    if (y + st > part.top + 0.1 && part.roof === undefined) break;
    if (y > part.floor + 40) break;
    for (const [s0, s1] of stretches(F, ok, 2.4)) {
      B.box('trim', F, s0, s1, 0, d, y - 0.2, y, K.slab);
      railing(B, F, s0, s1, d, y, K);
      railing(B, wallFrame(onWall(F, s0, 0), onWall(F, s0, d)), 0.05, d - 0.05, 0, y, K);
      railing(B, wallFrame(onWall(F, s1, d), onWall(F, s1, 0)), 0.05, d - 0.05, 0, y, K);
      // (posts from the slab to the next one: every `posts` m, at the ends)
      const every = spec.posts || 0;
      if (every) {
        const m = Math.max(1, Math.round((s1 - s0) / every));
        for (let i = 0; i <= m; i++) {
          const s = s0 + ((s1 - s0) * i) / m;
          bar(B, F, s - 0.07, s + 0.07, d - 0.16, d - 0.02, y, y + st - 0.2, K.post);
        }
      }
    }
  }
}
// A stack of balconies the survey has as a thin volume: along each of its free edges a slab on every storey's foot of
// the house it hangs on where it stands 2.2 m or more over the ground, a railing on its edge, carried by the house;
// its roof a slab over the top balcony
function stack(B, house, part) {
  const R = outwardRing(part.ring), K = RAILS[part.rail] || RAILS.timber;
  const host = house.parts.filter((p) => solid(p)).sort((p, q) => (q.top ?? 0) - (p.top ?? 0))[0];
  const free = [];
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.3) continue;
    const [x, z] = onWall(F, F.len / 2, 0.25);
    if (coverAt(null, x, z) > part.top - 0.5) continue;
    free.push(F);
  }
  for (const F of free) {
    if (F.len < 1) continue;
    const d = Math.min(2.5, Math.max(0.8, ...part.ring.map(([x, z]) => -((x - F.a[0]) * F.n[0] + (z - F.a[1]) * F.n[1]))));
    for (let y = host.floor + host.storey; y < part.top - 1.5; y += host.storey) {
      const ok = (s) => groundHeight(...onWall(F, s, -0.1)) < y - 2.2 && groundHeight(...onWall(F, s, 0.2 - d)) < y - 2.2;
      for (const [s0, s1] of stretches(F, ok, 0.9)) {
        B.box('trim', F, s0, s1, -d, 0, y - 0.18, y, K.slab);
        railing(B, F, s0, s1, -0.02, y, K);
      }
    }
  }
  flatFace(B, part.ring, part.top, true, K.slab);
  flatFace(B, part.ring, part.top - 0.3, false, K.slab);
}

// --- Doors -------------------------------------------------------------------------------------------------------------------
/** A door's sill: on the ground before it, or its part's floor where that lies higher */
export function doorSill(house, F, Dr) {
  return groundAlong(F, Dr.s - Dr.w / 2, Dr.s + Dr.w / 2) + 0.12;
}
// A door: the clinic's glazed entrance under its canopy with the name; a house's door with a step and a little roof; a
// garage's panelled door; the depot's hall doors with a row of panes
function door(B, house, Dr) {
  const F = wallOut(house, Dr.on[0], Dr.on[1]), h = Dr.w / 2, g = doorSill(house, F, Dr);
  const P = (s, y, o) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  if (Dr.kind === 'entrance') {
    const dh = 2.7;
    B.box('trim', F, Dr.s - h - 0.12, Dr.s + h + 0.12, 0, 0.08, g - 0.1, g + dh + 0.12, TRIM.darkFrame);
    B.quad('glass', P(Dr.s - h, g, 0.1), P(Dr.s + h, g, 0.1), P(Dr.s + h, g + dh, 0.1), P(Dr.s - h, g + dh, 0.1));
    for (const s of [Dr.s - h / 2, Dr.s, Dr.s + h / 2]) B.box('trim', F, s - 0.04, s + 0.04, 0.08, 0.13, g, g + dh, TRIM.darkFrame);
    // the canopy, cantilevered: a white slab 3 m deep, the name along its front
    const c0 = Dr.s - h - 2.2, c1 = Dr.s + h + 2.2, cy = g + 3.3;
    B.box('trim', F, c0, c1, 0, 3.0, cy, cy + 0.45, TRIM.canopy);
    B.decal(F, c0 + 0.4, c1 - 0.4, 3.03, cy + 0.04, cy + 0.41, 'name');
    B.box('trim', F, Dr.s - h - 1.2, Dr.s + h + 1.2, 0, 2.6, house.base, g, TRIM.concrete);
    return;
  }
  if (Dr.kind === 'garage') {
    const top = g + 2.3;
    B.box('trim', F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.04, g - 0.1, top + 0.08, TRIM.concrete);
    B.box('trim', F, Dr.s - h, Dr.s + h, 0.04, 0.07, g - 0.1, top, TRIM.garage);
    for (let y = g + 0.45; y < top - 0.1; y += 0.45) B.box('trim', F, Dr.s - h + 0.05, Dr.s + h - 0.05, 0.07, 0.085, y - 0.03, y, TRIM.darkFrame);
    return;
  }
  if (Dr.kind === 'hall') {
    const top = g + 4.5;
    B.box('trim', F, Dr.s - h - 0.12, Dr.s + h + 0.12, 0, 0.05, g - 0.1, top + 0.12, TRIM.darkFrame);
    B.box('trim', F, Dr.s - h, Dr.s + h, 0.05, 0.08, g - 0.1, top, TRIM.garage);
    for (let y = g + 0.6; y < top - 0.2; y += 0.6) B.box('trim', F, Dr.s - h + 0.05, Dr.s + h - 0.05, 0.08, 0.095, y - 0.03, y, TRIM.darkFrame);
    // (a row of panes at eye height)
    B.quad('glass', P(Dr.s - h + 0.2, g + 1.85, 0.1), P(Dr.s + h - 0.2, g + 1.85, 0.1), P(Dr.s + h - 0.2, g + 2.35, 0.1), P(Dr.s - h + 0.2, g + 2.35, 0.1));
    return;
  }
  const dh = 2.2;
  B.box('trim', F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.05, g, g + dh + 0.1, TRIM.slab);
  B.box('trim', F, Dr.s - h, Dr.s + h, 0.05, 0.08, g, g + dh, TRIM.door);
  B.box('trim', F, Dr.s - h - 0.2, Dr.s + h + 0.2, 0, 0.4, house.base, g, TRIM.concrete);
  B.box('trim', F, Dr.s - h - 0.45, Dr.s + h + 0.45, 0, 1.0, g + dh + 0.35, g + dh + 0.5, TRIM.slab);
}

/** The camera spots for a look at the houses */
export { VIEWS } from './hochgebirgsklinik-data.js';

/**
 * Builds the campus into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so no collider of its own is needed (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls, the entrance's canopy is cantilevered).
 */
export function buildHochgebirgsklinik(scene) {
  const root = new THREE.Group();
  root.name = 'Hochgebirgsklinik';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ walls: 'walls', name: 'Hochgebirgsklinik', atlas: ATLAS, atlasSize: ATLAS_SIZE }), M = materials();
  HOUSES.forEach((house, hi) => {
    for (const part of house.parts) {
      if (part.stack) { stack(B, house, part); continue; }
      const R = outwardRing(part.ring);
      for (let i = 0; i < R.length; i++) {
        const F = wallFrame(R[i], R[(i + 1) % R.length]);
        if (F.len < 0.05) continue;
        wall(B, hi, house, part, F);
        balconies(B, house, part, F);
      }
      if (part.roof === undefined) {
        flatRoof(B, R, part.top, { bucket: part.roofSkin === 'green' ? 'green' : 'roof' });
        roofEdge(B, part);
      }
    }
    for (const R of house.roofs) roof(B, R);
    for (const Dr of house.doors || []) door(B, house, Dr);
  });
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('hochgebirgsklinik', { group: root, colliders: [] });
}

