import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, hash, mix, normalWorld, smoothstep, step, uv, vec3, vertexColor } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { snowLies } from './season.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  JSCHALP, ROPES, S1, S2, STOREY, bellyY, eavesOf, groundOutlines, onWall, outwardRing, part, pointInRing, roofAt, topAt, wallFacing, wallFrame
} from './jschalp-data.js';

export { JSCHALP };

// The Jschalp, the Jakobshornbahn's middle station at 1930 m, rebuilt by hand (js/jschalp-data.js), standing in for its
// ten swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows: the
// Sektion 1 hall in grey-green metal behind its red portal (the cabins run in through it; inside the dark lining, the
// sloping floor under the tracks, the platform between them, the beam the ropes end on, lamps), the yellow Restaurant
// Jschalp with its timber storey and pitched roof, the terrace block with the name on its fascia, the deck with its
// railing, tables and loungers, the old Sektion 2 station in white under its timber band and the deep roof rising to the
// exit hall (brown boards, the opening the cabins leave by, lined inside), the long white building under its timber
// band and the big white hall behind the Bräma Jet's station. Walls carry their windows in the materials (uv: metres along the wall from its middle, metres up the floors'
// grid; the timber's row of windows from sill to head). Eight meshes: three wall skins with windows, the metal, the
// roofs, the trim (one vertex-coloured mesh: the portal, the eaves, railings, furniture, the stations' insides), the
// lettering and the lamps.

excludeBuildings(JSCHALP.exclude);
// (the player's walls on the surveyed volumes, not on OSM's outlines: js/landmarks.js)
for (const [osm, rings] of groundOutlines()) SURVEYED_FOOTPRINTS.set(osm, rings);
// (the name is on the fascia: no generic sign from js/shops-data.js, whose "Jschalp" is the node n321804665)
SHOP_EXCLUSIONS.add('n321804665');

// --- Measures --------------------------------------------------------------------------------------------------------------
// The windows of each plaster (m up from a storey's foot, half their width) and their bays
const WIN = {
  yellow: { lo: 1.05, hi: 2.4, half: 0.55, bay: 3.2 },
  white: { lo: 1.1, hi: 2.3, half: 0.6, bay: 3.0 }
};
const TIMBER = { bay: 1.7, half: 0.72 }; // the timber's row of windows
// v of a plaster wall: metres up the floors' grid (a floor's top at every multiple of its storey); closed walls v − CLOSED
const UP = (skin) => 40 * STOREY[skin];
const CLOSED = (skin) => 300 * STOREY[skin];
const BASE = 4; // how far under its survey's floor a volume's walls reach

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const ROOF = [0.27, 0.27, 0.26], YELLOW = [0.5, 0.4, 0.045], WHITE = [0.58, 0.58, 0.56], TIMBER_C = [0.2, 0.1, 0.045];
function plasterMaterial(skin, base) {
  const W = WIN[skin], shutters = skin === 'yellow';
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  const near = fade(60, 260), glow = nightGlow();
  const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: W.bay, storey: STOREY[skin], closed: CLOSED(skin), winHalf: W.half });
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: W.half, lo: W.lo, hi: W.hi, sill: { half: W.half + 0.07, lo: W.lo - 0.08, hi: W.lo } });
  const win = sunk.win;
  const pane = sunk.rect(W.half - 0.08, W.lo + 0.08, W.hi - 0.08).mul(open);
  const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(W.hi - 0.55)))).mul(near);
  const sill = sunk.flat(rect(W.half + 0.07, W.lo - 0.08, W.lo).mul(open).mul(near));
  const wall = mix(vec3(...base).mul(0.9), vec3(...base).mul(1.06), worldNoise(0.35));
  // (the restaurant's: grey shutters folded back beside each window, their louvres fading with distance)
  let c = mix(wall, vec3(0.5, 0.5, 0.48), sill);
  if (shutters) {
    const sh = rectMask2(abs(bu).sub(W.half * 1.5 + 0.04), fv, W.half / 2, W.lo, W.hi).mul(open);
    const louvre = smoothstep(0.35, 0.5, abs(fract(fv.div(0.09)).sub(0.5))).mul(fade(6, 22)).mul(0.3);
    c = mix(c, vec3(0.3, 0.32, 0.33).mul(float(1).sub(louvre)), sh);
  }
  c = mix(c, shutters ? vec3(0.62, 0.62, 0.6) : vec3(0.05, 0.05, 0.05), win);
  const glass = mix(vec3(0.02, 0.026, 0.032), vec3(0.08, 0.1, 0.12), worldNoise(0.08));
  c = mix(c, glass, pane.mul(float(1).sub(bars)));
  sunk.finish(m, c, vec3(0.5, 0.5, 0.48));
  const shiny = pane.mul(float(1).sub(bars));
  m.roughnessNode = mix(float(0.92), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  // (a mountain restaurant and a station: shut at night, a few rooms lit, a faint glow behind the others)
  const lit = litWindow(bay, storey.add(half.mul(3.3)), skin === 'yellow' ? 31 : 37, { share: 0.3, late: 0.08, tone: twoTones([1.0, 0.72, 0.42], [0.88, 0.92, 1.0], 0.85) });
  m.emissiveNode = lit.add(vec3(0.06, 0.045, 0.03)).mul(shiny).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, bay);
  return m;
}
// (a soft-edged rectangle |x| < hw, lo < y < hi)
const rectMask2 = (x, y, hw, lo, hi, e = 0.012) => smoothstep(hw + e, hw - e, abs(x)).mul(smoothstep(lo - e, lo + e, y)).mul(smoothstep(hi + e, hi - e, y));

function materials() {
  const M = {};
  // (each part's own colour per vertex, under the winter's snow)
  M.roof = SIMPLE_SKINS.plain([1, 1, 1], 0.9);
  M.roof.colorNode = mix(attribute('color', 'vec3'), vec3(0.84, 0.86, 0.9), smoothstep(0.35, 0.6, normalWorld.y).mul(snowLies()));
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 });
  M.lamp = SIMPLE_SKINS.glow([0.75, 0.7, 0.6], 0.5, 0, [1.0, 0.76, 0.48], 3.0);
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a window per bay and floor lit at night, js/landmark-buildings.js SIMPLE_SKINS)
    const { windowed, plain } = SIMPLE_SKINS, Y = WIN.yellow, Wh = WIN.white;
    M.yellow = windowed(YELLOW, STOREY.yellow, Y.lo / STOREY.yellow, Y.hi / STOREY.yellow, 0.9, 0.3, { bay: Y.bay, half: Y.half });
    M.white = windowed(WHITE, STOREY.white, Wh.lo / STOREY.white, Wh.hi / STOREY.white, 0.9, 0.3, { bay: Wh.bay, half: Wh.half });
    // (the timber's v runs 0–1 from sill to head: one row in the first hundredth of a 100-unit grid)
    M.timber = windowed(TIMBER_C, 100, 0, 0.01, 0.85, 0.35, { bay: TIMBER.bay, half: TIMBER.half });
    M.metal = plain([1, 1, 1], 0.5, 0.3, { vertexColors: true });
    return M;
  }
  M.yellow = plasterMaterial('yellow', YELLOW);
  M.white = plasterMaterial('white', WHITE);
  // Dark timber boards (vertical, their joints fading with distance) with a row of windows in light frames from sill to
  // head (v 0–1), lit at night here and there
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
    const U = uv().x, V = uv().y, half = attribute('aHalf', 'float');
    const joint = smoothstep(0.42, 0.5, abs(fract(U.div(0.19)).sub(0.5))).mul(fade(8, 28));
    const boards = mix(vec3(...TIMBER_C).mul(0.8), vec3(...TIMBER_C).mul(1.2), hash(floor(U.div(0.19)).mul(17.3)).mul(0.5).add(worldNoise(0.4).mul(0.5)));
    const col = floor(U.div(TIMBER.bay).add(0.5)), bu = U.sub(col.mul(TIMBER.bay));
    const open = step(abs(col.mul(TIMBER.bay)).add(TIMBER.half + 0.3), half);
    const frame = rectMask2(bu, V, TIMBER.half + 0.06, 0, 1).mul(open);
    const pane = rectMask2(bu, V, TIMBER.half - 0.04, 0.05, 0.95).mul(open);
    const bar = smoothstep(0.035, 0.02, abs(bu)).mul(fade(20, 70));
    const glass = mix(vec3(0.025, 0.03, 0.035), vec3(0.09, 0.11, 0.12), worldNoise(0.08));
    m.colorNode = mix(mix(boards.mul(float(1).sub(joint.mul(0.4))), vec3(0.55, 0.53, 0.48), frame), glass, pane.mul(float(1).sub(bar)));
    const shiny = pane.mul(float(1).sub(bar));
    m.roughnessNode = mix(float(0.85), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    const lit = litWindow(col, floor(V).add(half.mul(2.1)), 43, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.74, 0.44], [1.0, 0.86, 0.66], 0.6) });
    m.emissiveNode = lit.add(vec3(0.07, 0.05, 0.03)).mul(shiny).mul(nightGlow().mul(1.1));
    M.timber = m;
  }
  // The hall's cladding: its colour per vertex (grey-green metal, the concrete plinth), vertical seams every 0.6 m
  {
    const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 });
    const U = uv().x;
    const seam = smoothstep(0.44, 0.49, abs(fract(U.div(0.6)).sub(0.5))).mul(fade(10, 40));
    m.colorNode = vertexColor().rgb.mul(float(1).sub(seam.mul(0.35))).mul(worldNoise(0.25).mul(0.12).add(0.94));
    M.metal = m;
  }
  return M;
}

// --- The lettering: one canvas atlas ------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 128];
export const ATLAS = { name: [0, 0, 1024, 106] };
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  cell('name', (w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 84px "Arial Narrow", Helvetica, Arial, sans-serif';
    g.fillStyle = '#f4f1e8';
    g.fillText('RESTAURANT  JSCHALP', w / 2, h / 2 + 4, w - 24);
  });
  return canvasTexture(canvas);
}

// --- The walls ---------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  red: [0.56, 0.008, 0.025], redDark: [0.36, 0.006, 0.018], lining: [0.07, 0.07, 0.072], deck: [0.22, 0.22, 0.21], steel: [0.12, 0.13, 0.14],
  rail: [0.4, 0.42, 0.43], timber: TIMBER_C, timberLight: [0.3, 0.16, 0.07], concrete: [0.25, 0.25, 0.24], lounger: [0.5, 0.03, 0.03], white: [0.55, 0.55, 0.53]
};

/** The highest ground along a wall from s0 to s1, half a metre out of it */
function groundAlong(F, s0 = 0, s1 = F.len) {
  let hi = -Infinity;
  for (let s = s0; s <= s1 + 0.01; s += Math.max(0.5, (s1 - s0) / Math.ceil((s1 - s0) / 2) || 1)) {
    const g = groundHeight(...onWall(F, s, 0.5));
    if (Number.isFinite(g)) hi = Math.max(hi, g);
  }
  return hi;
}
// What stands against a wall at s: the highest roof of another volume 0.3 m out of it (null: open air)
function coverAt(p, F, s) {
  const [x, z] = onWall(F, s, 0.3);
  let top = null;
  for (const q of JSCHALP.parts) if (q !== p && pointInRing(q.ring, x, z)) top = Math.max(top ?? -Infinity, topAt(q, x, z));
  return top;
}
// Where along the wall the plane under the roof changes (a gable's ridge, a hip): the s of each crossing
function planeCrossings(planes, F) {
  const out = [];
  const h = (pl, s) => { const [x, z] = onWall(F, s); return pl.a * x + pl.b * z + pl.c; };
  for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) {
    const d0 = h(planes[i], 0) - h(planes[j], 0), d1 = h(planes[i], F.len) - h(planes[j], F.len);
    if (d0 * d1 < 0) out.push((F.len * d0) / (d0 - d1));
  }
  return out;
}
// The wall's stretches by what stands against it: [{ s0, s1, cover }] (transitions found to a centimetre)
function coverStretches(p, F) {
  const n = Math.max(2, Math.ceil(F.len / 0.5)), out = [];
  let s0 = 0, prev = coverAt(p, F, Math.min(F.len, 0.02));
  for (let k = 1; k <= n; k++) {
    const s = Math.min(F.len - 0.02, (k * F.len) / n), c = coverAt(p, F, s);
    if ((c === null) === (prev === null)) continue;
    let a = ((k - 1) * F.len) / n, b = s;
    for (let it = 0; it < 12; it++) { const m = (a + b) / 2; if ((coverAt(p, F, m) === null) === (prev === null)) a = m; else b = m; }
    out.push({ s0, s1: b, cover: prev });
    s0 = b; prev = c;
  }
  out.push({ s0, s1: F.len, cover: prev });
  // (a covered stretch: its neighbour's lowest roof along it)
  for (const st of out) if (st.cover !== null) {
    let lo = Infinity, over = true;
    for (let k = 0; k <= 8; k++) {
      const u = st.s0 + (st.s1 - st.s0) * (0.02 + 0.96 * k / 8), c = coverAt(p, F, u);
      if (c === null) continue;
      lo = Math.min(lo, c);
      if (c < topAt(p, ...onWall(F, u)) - 0.1) over = false;
    }
    st.cover = over ? Infinity : lo; // (one roof running on over both: no wall between them)
  }
  return out;
}

// The bands of one wall from the bottom up, each [y0, y1, skin, kind] with kind 'win' (its windows) or 'closed'
function wallBands(p, F) {
  const out = [];
  let y = -Infinity;
  for (const b of p.bands) {
    const y1 = b.to;
    if (b.skin === 'yellow' || b.skin === 'white') {
      // the windows from the first floor whose sill stands over the highest ground along the wall
      const W = WIN[b.skin], S = STOREY[b.skin], hi = groundAlong(F) + 0.1;
      const lowest = b.line - Math.floor((b.line - (p.floor - 0.2)) / S) * S; // the lowest floor's foot
      const from = hi <= lowest + W.lo ? lowest : lowest + Math.ceil((hi - lowest - W.lo) / S) * S;
      if (b.closed || F.len < 2.4) out.push([y, y1, b.skin, 'closed', b]);
      else {
        out.push([y, Math.min(from, b.line), b.skin, 'closed', b]);
        if (from < b.line) out.push([from, b.line, b.skin, 'win', b]);
        out.push([b.line, y1, b.skin, 'closed', b]);
      }
    } else if (b.skin === 'timber') {
      out.push([y, b.sill, 'timber', 'closed', b], [b.sill, b.head, 'timber', F.len >= 2.4 ? 'win' : 'closed', b], [b.head, y1, 'timber', 'closed', b]);
    } else out.push([y, y1, b.skin, 'closed', b]);
    y = y1;
  }
  return out.filter(([a, c]) => c > a);
}

// One wall: its stretches (by what stands against it, the roof's planes, the bands, an opening) as quads
function buildWall(B, p, F, hole = null) {
  const base = p.floor - BASE, mid = F.len / 2, half = F.len / 2;
  const top = (s) => { const [x, z] = onWall(F, s); return topAt(p, x, z); };
  const bands = wallBands(p, F);
  // every s where something changes
  const cuts = new Set([0, F.len, ...planeCrossings(p.planes, F)]);
  const stretches = coverStretches(p, F);
  for (const st of stretches) cuts.add(st.s0).add(st.s1);
  if (hole) cuts.add(hole.s0).add(hole.s1);
  const levels = new Set(bands.flatMap(([a, b]) => [a, b]));
  for (const st of stretches) if (st.cover !== null) levels.add(st.cover);
  if (hole) levels.add(hole.y0).add(hole.y1);
  // (the roof's line crossing a level between two cuts)
  const sorted0 = [...cuts].sort((a, b) => a - b);
  for (let i = 1; i < sorted0.length; i++) {
    const a = sorted0[i - 1], b = sorted0[i], ta = top(a), tb = top(b);
    for (const y of levels) if (Number.isFinite(y) && (ta - y) * (tb - y) < 0) cuts.add(a + ((b - a) * (y - ta)) / (tb - ta));
  }
  const s = [...cuts].filter((v) => v >= 0 && v <= F.len).sort((a, b) => a - b);
  const P = (u, y) => { const [x, z] = onWall(F, u); return [x, y, z]; };
  for (let i = 1; i < s.length; i++) {
    const s0 = s[i - 1], s1 = s[i];
    if (s1 - s0 < 0.005) continue;
    const sm = (s0 + s1) / 2, st = stretches.find((q) => sm >= q.s0 && sm <= q.s1);
    const bottom = st && st.cover !== null ? Math.max(base, st.cover) : base;
    const t0 = top(s0), t1 = top(s1);
    // (an opening: nothing between its sill and its head)
    const gaps = hole && sm > hole.s0 && sm < hole.s1 ? [[hole.y0, hole.y1]] : [];
    for (const [y0b, y1b, skin, kind, band] of bands) {
      let lo = Math.max(bottom, y0b);
      const h0 = Math.min(t0, y1b), h1 = Math.min(t1, y1b);
      if (h0 <= lo + 0.001 && h1 <= lo + 0.001) continue;
      // split round the opening
      const pieces = [];
      if (gaps.length) {
        const [g0, g1] = gaps[0];
        if (g0 > lo) pieces.push([lo, Math.min(g0, h0), Math.min(g0, h1)]);
        if (h0 > g1 || h1 > g1) pieces.push([Math.max(lo, g1), Math.max(h0, Math.max(lo, g1)), Math.max(h1, Math.max(lo, g1))]);
      } else pieces.push([lo, h0, h1]);
      for (const [l, a0, a1] of pieces) {
        if (a0 <= l + 0.001 && a1 <= l + 0.001) continue;
        // (no windows cut by a neighbour's roof, the roof's line or an opening)
        const win = kind === 'win' && l <= y0b + 0.01 && Math.min(a0, a1) >= y1b - 0.01;
        let uvs, opt = {};
        if (skin === 'metal') {
          uvs = [[s0 - mid, l], [s1 - mid, l], [s1 - mid, a1], [s0 - mid, a0]];
          opt = { colour: band.colour };
        } else if (skin === 'timber') {
          const v = (y) => (y - band.sill) / (band.head - band.sill) - (win ? 0 : 100);
          uvs = [[s0 - mid, v(l)], [s1 - mid, v(l)], [s1 - mid, v(a1)], [s0 - mid, v(a0)]];
          opt = { half: win ? half : 0 };
        } else {
          const v = (y) => y - band.line + UP(skin) - (win ? 0 : CLOSED(skin));
          uvs = [[s0 - mid, v(l)], [s1 - mid, v(l)], [s1 - mid, v(a1)], [s0 - mid, v(a0)]];
          opt = { half: win ? half : 0 };
        }
        B.quad(skin, P(s0, l), P(s1, l), P(s1, a1), P(s0, a0), uvs, opt);
      }
    }
  }
}

// A volume: its walls (but the Sektion 1 hall's portal face, which is the red frame), the roof over its eaves
function buildPart(B, p) {
  const ring = outwardRing(p.ring);
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 0.05) continue;
    if (p.portal && F.n[0] * S1.Z[0] + F.n[1] * S1.Z[1] > 0.9) continue;
    let hole = null;
    if (p.exit && F.n[0] * S2.Z[0] + F.n[1] * S2.Z[1] > 0.9) {
      // (the opening's run along the wall from its ends' places across the ropes)
      const xa = S2.local(...F.a)[0], xb = S2.local(...onWall(F, F.len))[0], E = JSCHALP.exit;
      const sx = (x) => ((x - xa) / (xb - xa)) * F.len;
      const [h0, h1] = [sx(E.x0), sx(E.x1)].sort((a, b) => a - b);
      hole = { s0: h0, s1: h1, y0: E.y0, y1: E.y1 };
    }
    buildWall(B, p, F, hole);
  }
  buildRoof(B, p);
}

// Clip a polygon ([x, z]) to the half-plane k·(x, z) + c <= 0
function clipHalf(poly, kx, kz, c) {
  const out = [], f = (q) => kx * q[0] + kz * q[1] + c;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if (fa * fb < 0) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
// The roof: each plane over the part of the eaves where it is the lowest, facing up; where the eaves stand out of the
// walls a soffit under them and an edge round them in the trim's colour
function buildRoof(B, p) {
  const E = outwardRing(eavesOf(p)), planes = p.planes, deck = p.deck !== undefined;
  for (let i = 0; i < planes.length; i++) {
    let poly = E.map((q) => [...q]);
    for (let j = 0; j < planes.length && poly.length >= 3; j++) {
      if (j === i) continue;
      poly = clipHalf(poly, planes[i].a - planes[j].a, planes[i].b - planes[j].b, planes[i].c - planes[j].c);
    }
    if (poly.length < 3) continue;
    const pl = planes[i], y = (q) => pl.a * q[0] + pl.b * q[1] + pl.c;
    const contour = poly.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const t = [poly[a], poly[b], poly[c]].map((q) => [q[0], y(q), q[1]]);
      const up = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) > 0;
      const tri = up ? t : [t[0], t[2], t[1]];
      B.tri('roof', tri[0], tri[1], tri[2], tri.map((q) => [q[0], q[2]]), { colour: pl.colour || p.roof || ROOF });
      if (p.eaves || p.overhang) {
        const d = tri.map((q) => [q[0], q[1] - 0.22, q[2]]);
        B.tri('trim', d[0], d[2], d[1], undefined, { colour: p.trim });
      }
    }
  }
  if (!(p.eaves || p.overhang) || deck) return;
  // the edge round the eaves (split where the planes change)
  for (let i = 0; i < E.length; i++) {
    const F = wallFrame(E[i], E[(i + 1) % E.length]);
    if (F.len < 0.05) continue;
    const s = [0, ...planeCrossings(planes, F), F.len];
    for (let k = 1; k < s.length; k++) {
      const P = (u, dy) => { const [x, z] = onWall(F, u); return [x, roofAt(planes, x, z) + dy, z]; };
      B.quad('trim', P(s[k - 1], -0.24), P(s[k], -0.24), P(s[k], 0.01), P(s[k - 1], 0.01), undefined, { colour: p.trim });
    }
  }
}

// --- The Sektion 1 portal and hall's inside ----------------------------------------------------------------------------------
function roundedRect(path, x0, y0, x1, y1, r) {
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0); path.quadraticCurveTo(x1, y0, x1, y0 + r);
  path.lineTo(x1, y1 - r); path.quadraticCurveTo(x1, y1, x1 - r, y1);
  path.lineTo(x0 + r, y1); path.quadraticCurveTo(x0, y1, x0, y1 - r);
  path.lineTo(x0, y0 + r); path.quadraticCurveTo(x0, y0, x0 + r, y0);
  return path;
}
// A geometry made in a rope's frame (x across, y up, z along the ropes) into a bucket, in the trim's colour
function addLocal(B, bucket, S, geometry, colour) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, b = B.bucket(bucket), node = S === S1 ? ROPES.s1.node : ROPES.s2.node;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    b.pos.push(node.x + x * S.X[0] + z * S.Z[0], y, node.z + x * S.X[1] + z * S.Z[1]);
    b.nrm.push(nx * S.X[0] + nz * S.Z[0], ny, nx * S.X[1] + nz * S.Z[1]);
    b.uv.push(0, 0); b.half.push(0); b.col.push(...colour);
  }
}
// A box in a rope's frame: x across, z along, y up (world heights)
function localBox(B, S, x0, x1, z0, z1, y0, y1, colour, bucket = 'trim') {
  const node = S === S1 ? ROPES.s1.node : ROPES.s2.node;
  B.box(bucket, { a: [node.x, node.z], u: S.X, n: S.Z, len: 1 }, x0, x1, z0, z1, y0, y1, colour);
}
// A quad in a rope's frame through four points [x, y, z], turned to face `want` ([x, y, z] in the frame)
function localQuad(B, S, pts, want, colour) {
  const node = S === S1 ? ROPES.s1.node : ROPES.s2.node;
  const W = pts.map(([x, y, z]) => [node.x + x * S.X[0] + z * S.Z[0], y, node.z + x * S.X[1] + z * S.Z[1]]);
  const w = [want[0] * S.X[0] + want[2] * S.Z[0], want[1], want[0] * S.X[1] + want[2] * S.Z[1]];
  const u = W[1].map((v, k) => v - W[0][k]), v = W[3].map((q, k) => q - W[0][k]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const q = n[0] * w[0] + n[1] * w[1] + n[2] * w[2] >= 0 ? W : [W[0], W[3], W[2], W[1]];
  B.quad('trim', q[0], q[1], q[2], q[3], undefined, { colour });
}

// The red frame round the portal (a collar standing before the hall's face, its reveals running into the hall), the
// lining of the hall's inside, the floor sloping under the tracks, the platform between them, the beam the ropes end on,
// the lamps
function buildPortal(B) {
  const P = JSCHALP.portal, O = P.outer, H = P.hole, r = ROPES.s1;
  const shape = roundedRect(new THREE.Shape(), O.x0, O.y0, O.x1, O.y1, O.r);
  const hole = () => roundedRect(new THREE.Path(), H.x0, H.y0, H.x1, H.y1, H.r);
  shape.holes.push(hole());
  const collar = new THREE.ExtrudeGeometry(shape, { depth: P.z1 - P.z0, bevelEnabled: false, curveSegments: 6 });
  collar.translate(0, 0, P.z0);
  addLocal(B, 'trim', S1, collar, C.red);
  const inset = 0.15, reveal = roundedRect(new THREE.Shape(), H.x0, H.y0, H.x1, H.y1, H.r);
  reveal.holes.push(roundedRect(new THREE.Path(), H.x0 + inset, H.y0 + inset, H.x1 - inset, H.y1 - inset, H.r - inset));
  const rev = new THREE.ExtrudeGeometry(reveal, { depth: P.z0 - P.reveal, bevelEnabled: false, curveSegments: 6 });
  rev.translate(0, 0, P.reveal);
  addLocal(B, 'trim', S1, rev, C.redDark);
  // The lining: the back wall, the sides, the ceiling 20 cm under the roof and its round shoulders, falling with it to the rear
  const xa = -10.4, xb = 7.2, zb = -5.6, zf = P.reveal, low = 365.0;
  const under = (x, z) => { const [wx, wz] = S1.world(x, z); return topAt(part(z < 8.9 ? 's1-rear' : 's1-front'), wx, wz) - 0.2; };
  const across = [xa, -9.6, -8.2, 5, 6.4, xb];
  for (const [z0, z1] of [[zb + 0.2, 1], [1, 8.9], [8.9, zf]]) {
    for (let i = 1; i < across.length; i++) localQuad(B, S1, [[across[i - 1], under(across[i - 1], z0), z0], [across[i], under(across[i], z0), z0], [across[i], under(across[i], z1), z1], [across[i - 1], under(across[i - 1], z1), z1]], [0, -1, 0], C.lining);
    for (const [x, e] of [[xa + 0.02, 1], [xb - 0.02, -1]]) localQuad(B, S1, [[x, low, z0], [x, low, z1], [x, under(x, z1), z1], [x, under(x, z0), z0]], [e, 0, 0], C.lining);
  }
  for (let i = 1; i < across.length; i++) localQuad(B, S1, [[across[i - 1], low, zb + 0.2], [across[i], low, zb + 0.2], [across[i], under(across[i], zb + 0.2), zb + 0.2], [across[i - 1], under(across[i - 1], zb + 0.2), zb + 0.2]], [0, 0, 1], C.lining);
  // The floor under the tracks: just under the cabins' bellies (they hang level from the rope), down to the
  // frame's sill at the portal, its front face to the ground
  const belly = (z) => bellyY(r, z) - 0.2;
  const zs = [P.z0, 14, 11, 8, 5, 3, 0, zb];
  for (let i = 1; i < zs.length; i++) localQuad(B, S1, [[xa, belly(zs[i - 1]), zs[i - 1]], [xb, belly(zs[i - 1]), zs[i - 1]], [xb, belly(zs[i]), zs[i]], [xa, belly(zs[i]), zs[i]]], [0, 1, 0], C.deck);
  localQuad(B, S1, [[xa, low, P.z0], [xb, low, P.z0], [xb, belly(P.z0), P.z0], [xa, belly(P.z0), P.z0]], [0, 0, 1], C.concrete);
  // the platform between the tracks at the cabins' floor, its railings; the steel frame and the beam behind the cabins
  const floorY = r.node.y - 8.75, gap = 5 - r.cabin.w / 2 - 0.35;
  localBox(B, S1, -gap, gap, zb + 0.2, 5.5, belly(0), floorY, C.concrete);
  for (const x of [-gap + 0.05, gap - 0.05]) localBox(B, S1, x - 0.04, x + 0.04, zb + 0.2, 5.5, floorY + 0.95, floorY + 1.05, C.rail);
  const beam = under(0, -5.3) - 0.9;
  for (const x of [0, -9.1]) localBox(B, S1, x - 0.25, x + 0.25, -5.3, -4.8, belly(-5), beam + 0.3, C.steel);
  localBox(B, S1, -9.35, 0.25, -5.35, -4.75, beam, beam + 0.5, C.steel);
  localBox(B, S1, -gap, gap, -5.35, -4.75, beam, beam + 0.5, C.steel);
  // lamps under the ceilings
  for (const z of [-2, 4, 10, 14]) localBox(B, S1, -2.5, 2.5, z - 0.2, z + 0.2, under(0, z - 0.2) - 0.2, under(0, z - 0.2) - 0.05, null, 'lamp');
}

// The Sektion 2 exit hall's inside: the lining, the floor under the tracks to the opening's sill, the platform
function buildExit(B) {
  const r = ROPES.s2, E = JSCHALP.exit;
  const xa = -7.1, xb = 7.1, zb = 4.72, zf = E.z - 0.1, low = 366.0;
  // (the ceiling 20 cm under the roof)
  const under = (z) => topAt(part('s2-exit'), ...S2.world(0, z)) - 0.2;
  localQuad(B, S2, [[xa, low, zb + 0.2], [xb, low, zb + 0.2], [xb, under(zb), zb + 0.2], [xa, under(zb), zb + 0.2]], [0, 0, 1], C.lining);
  localQuad(B, S2, [[xa, under(zb), zb], [xb, under(zb), zb], [xb, under(zf), zf], [xa, under(zf), zf]], [0, -1, 0], C.lining);
  for (const e of [-1, 1]) localQuad(B, S2, [[e * (xb - 0.2), low, zb], [e * (xb - 0.2), low, zf], [e * (xb - 0.2), under(zf), zf], [e * (xb - 0.2), under(zb), zb]], [-e, 0, 0], C.lining);
  const belly = (z) => Math.min(E.y0, bellyY(r, z) - 0.2);
  const zs = [zf, 12, 9, zb];
  for (let i = 1; i < zs.length; i++) localQuad(B, S2, [[xa, belly(zs[i - 1]), zs[i - 1]], [xb, belly(zs[i - 1]), zs[i - 1]], [xb, belly(zs[i]), zs[i]], [xa, belly(zs[i]), zs[i]]], [0, 1, 0], C.deck);
  const floorY = r.node.y - 7.2, gap = 5 - r.cabin.w / 2 - 0.35;
  localBox(B, S2, -gap, gap, zb + 0.2, 12, belly(r.end), floorY, C.concrete);
  localBox(B, S2, -gap, gap, zb + 0.2, zb + 0.8, r.node.y - 0.9, r.node.y - 0.3, C.steel);
  for (const z of [6, 9.5, 13]) localBox(B, S2, -2.5, 2.5, z - 0.2, z + 0.2, under(z - 0.2) - 0.2, under(z - 0.2) - 0.05, null, 'lamp');
}

// --- The terrace ----------------------------------------------------------------------------------------------------------
// The fascia with the name, the railing round the deck (but along the restaurant), tables with benches, red loungers
function buildTerrace(B) {
  const p = part('terrace'), ring = outwardRing(p.ring), deck = p.deck, rail = p.rail;
  // the fascia on the north-west face, the name on it
  const N = wallFacing(p, [-0.84, -0.54]), nm = JSCHALP.name;
  B.box('trim', N, 0.3, N.len - 0.3, 0, 0.14, nm.y0 - 0.1, nm.y1 + 0.1, C.timber);
  B.decal(N, (N.len - nm.w) / 2, (N.len + nm.w) / 2, 0.16, nm.y0, nm.y1, 'name');
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (coverAt(p, F, F.len / 2) !== null) continue; // (along the restaurant)
    B.box('trim', F, 0, F.len, -0.1, 0.05, rail - 0.1, rail, C.timberLight);
    B.box('trim', F, 0, F.len, -0.06, 0.0, deck, rail - 0.25, C.timber);
    for (let s = 0; s <= F.len + 0.01; s += F.len / Math.ceil(F.len / 1.6)) B.box('trim', F, Math.max(0, s - 0.06), Math.min(F.len, s + 0.06), -0.12, 0.04, deck, rail, C.timberLight);
  }
  // tables in rows across the deck (from the north-west face inwards), loungers at the south-west end
  const depth = -Math.min(...p.ring.map(([x, z]) => (x - N.a[0]) * N.n[0] + (z - N.a[1]) * N.n[1]));
  for (let o = -2.4; o > -depth + 1.5; o -= 3.0) {
    for (let s = 2.2; s < N.len - 4.5; s += 3.2) {
      B.box('trim', N, s - 1.1, s + 1.1, o - 0.35, o + 0.35, deck + 0.7, deck + 0.76, C.timberLight);
      B.box('trim', N, s - 0.9, s + 0.9, o - 0.25, o + 0.25, deck, deck + 0.7, C.timber);
      for (const b of [-0.75, 0.75]) B.box('trim', N, s - 1.0, s + 1.0, o + b - 0.15, o + b + 0.15, deck, deck + 0.45, C.timberLight);
    }
  }
  for (let o = -2.0; o > -depth + 1.5; o -= 1.4) B.box('trim', N, N.len - 3.2, N.len - 1.2, o - 0.35, o + 0.35, deck, deck + 0.35, C.lounger);
}

/**
 * Builds the Jschalp into `scene`. Returns { group, colliders } (none of its own: the walls of the volumes stand on the
 * surveyed outlines registered for js/buildings.js, the red frame's collar included).
 */
export function buildJschalp(scene) {
  const root = new THREE.Group();
  root.name = 'Jschalp';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['yellow', 'white', 'timber'], name: 'Jschalp' }), M = materials();
  for (const p of JSCHALP.parts) buildPart(B, p);
  buildPortal(B);
  buildExit(B);
  buildTerrace(B);
  M.decal = decalMaterial(atlasTexture());
  const meshes = B.meshes(M);
  for (const m of meshes) if (m.name.endsWith('lamp')) m.castShadow = false;
  root.add(...meshes);
  scene.add(root);
  return settled('jschalp', { group: root, colliders: [] });
}
