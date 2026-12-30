import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, hash, length, mix, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { FLUEELA, coverAlong, doorAt, entranceFrame, firstStorey, groundRings, lineOf, onWall, outwardRing, wallFrame } from './flueela-data.js';

export { FLUEELA };

// The Hotel Flüela rebuilt by hand (js/flueela-data.js), standing in for its swissBUILDINGS3D volumes, which the streamed
// tiles drew as white blocks with the town houses' windows: the street block, its tower, the wings and the rear block up
// the slope in pale cream plaster over a warm sand-coloured raised ground floor and first floor; a white-framed window in
// every bay of every upper floor, tall arched windows in the lower ones (drawn by the walls' materials from their uv:
// metres along the wall from its middle, metres up the floors' grid), the band between them, dark cornices under the
// roofs, the tower's hipped roof; dark iron balconies stacked on the street front, the tower and the south-west side;
// the terrace along the street with the steps up to the door under the timber canopy and the hotel's name on its edge;
// the low restaurant wing on the south-west side in stone and dark boarding. Six meshes: the two walls, the roofs, the
// glass, the trim (one vertex-coloured mesh) and the decals (one canvas atlas). The hotel's hanging sign (js/shops.js)
// gives way to the name on the canopy.

excludeBuildings(FLUEELA.exclude);
SHOP_EXCLUSIONS.add(FLUEELA.osm);
// (the player's walls on the surveyed volumes, not on OSM's outline: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(FLUEELA.osm, groundRings());

const S = FLUEELA.storey, W = FLUEELA.win, BAND = FLUEELA.band, BAY = FLUEELA.bay;
// v of a wall: metres up its floors' grid, a floor's top at every multiple of the storey (the grid's line at 40 of them);
// closed walls carry v − CLOSED
const UP = { upper: 40 * S.upper, lower: 40 * S.lower };
const CLOSED = { upper: 300 * S.upper, lower: 300 * S.lower };

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const CREAM = [0.56, 0.52, 0.42], SAND = [0.43, 0.31, 0.19], WHITE = [0.62, 0.61, 0.57], ROOF = [0.085, 0.08, 0.078];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.upper = SIMPLE_SKINS.windowed([0.52, 0.48, 0.39], S.upper, W.upper.lo / S.upper, W.upper.hi / S.upper, 0.9, 0.4, { bay: BAY, half: W.upper.half });
    M.lower = SIMPLE_SKINS.windowed([0.4, 0.29, 0.18], S.lower, W.lower.lo / S.lower, W.lower.hi / S.lower, 0.9, 0.5, { bay: BAY, half: W.lower.half });
    M.glass = SIMPLE_SKINS.glow([0.08, 0.09, 0.1], 0.1, 0.8, [1.0, 0.8, 0.55], 0.5);
    return M;
  }
  const near = fade(140, 420), fine = fade(25, 80);
  const glow = nightGlow();
  const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.07, 0.085, 0.1), worldNoise(0.07));
  // The upper floors: cream plaster, a window per bay and floor in a white sash with a post and a transom, a sill under
  // it, white curtains drawn in some
  {
    const G = W.upper;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: S.upper, closed: CLOSED.upper, winHalf: G.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: G.half, lo: G.lo, hi: G.hi });
    const sash = sunk.win;
    const bars = smoothstep(0.035, 0.02, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(G.hi - 0.55))));
    const pane = sunk.rect(G.half - 0.08, G.lo + 0.08, G.hi - 0.08).mul(float(1).sub(bars.mul(near))).mul(open);
    const sill = rect(G.half + 0.1, G.lo - 0.1, G.lo).mul(open).mul(near);
    const wall = mix(vec3(...CREAM).mul(0.94), vec3(...CREAM).mul(1.05), worldNoise(0.3)).mul(float(1).sub(smoothstep(0.03, 0.012, fv).mul(fine).mul(0.04)));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.5, id).mul(mix(float(0.3), float(1), step(0.85, id)));
    const blind = step(float(G.hi - 0.08).sub(drawn.mul(G.hi - G.lo - 0.16)), sunk.v).mul(pane).mul(near);
    let c = mix(wall, vec3(...WHITE), sill.max(sash));
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.6, 0.58, 0.52), blind);
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.55);
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 31, { share: 0.45, late: 0.12, tone: twoTones([1.0, 0.74, 0.46], [1.0, 0.86, 0.66], 0.6) }).mul(pane).mul(mix(float(1), float(0.55), blind)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.upper = m;
  }
  // The raised ground floor and the first floor: warm sand plaster, tall windows with round heads in white frames (a
  // transom at the arch's spring), a sill; the lobby and the restaurant lit in the evening
  {
    const G = W.lower;
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: S.lower, closed: CLOSED.lower, winHalf: G.half });
    // an arched opening: a rectangle up to the spring, a half disc over it
    const arch = (hw, lo, hi) => {
      const cy = hi - hw;
      return rect(hw, lo, cy).max(smoothstep(hw + 0.012, hw - 0.012, length(vec2(bu, fv.sub(cy)))).mul(step(cy, fv)));
    };
    const spring = G.hi - G.half;
    const frame = arch(G.half, G.lo, G.hi).mul(open);
    const bars = smoothstep(0.035, 0.02, abs(bu)).max(smoothstep(0.035, 0.02, abs(fv.sub(spring))));
    const pane = arch(G.half - 0.09, G.lo + 0.09, G.hi - 0.09).mul(float(1).sub(bars.mul(near))).mul(open);
    const sill = rect(G.half + 0.12, G.lo - 0.12, G.lo).mul(open).mul(near);
    const wall = mix(vec3(...SAND).mul(0.93), vec3(...SAND).mul(1.06), worldNoise(0.25));
    let c = mix(wall, vec3(...WHITE), sill.max(frame));
    c = mix(c, glassC, pane);
    m.colorNode = c;
    m.roughnessNode = mix(float(0.92), float(0.12), pane);
    m.metalnessNode = pane.mul(0.55);
    m.emissiveNode = litWindow(bay, storey, 47, { share: 0.7, late: 0.35, tone: twoTones([1.0, 0.72, 0.42], [1.0, 0.82, 0.58], 0.5) }).mul(pane).mul(glow.mul(1.2));
    M.lower = m;
  }
  // The restaurant wing's windows: dark frames, warm light behind them at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.12, metalness: 0.7 });
    m.colorNode = mix(vec3(0.05, 0.06, 0.07), vec3(0.11, 0.12, 0.13), worldNoise(0.2));
    m.emissiveNode = vec3(1.0, 0.76, 0.48).mul(glow.mul(0.55));
    M.glass = m;
  }
  return M;
}

// --- The name on the canopy and the entrance's doors: one canvas atlas ---------------------------------------------------
const ATLAS_SIZE = [1024, 256];
export const ATLAS = {
  board: [0, 0, 768, 120], // the canopy's board (4.6 × 0.72 m)
  door: [776, 0, 144, 240] // the doors (2.6 × 4.3 m)
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  cell('board', (w, h) => {
    g.fillStyle = '#2a2018'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b99a58'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#e4c77e';
    g.font = `${Math.round(h * 0.58)}px Georgia, 'Times New Roman', serif`;
    g.fillText('F L Ü E L A', w * 0.42, h * 0.55, w * 0.62);
    g.font = `${Math.round(h * 0.3)}px Georgia, 'Times New Roman', serif`;
    g.fillText('DAVOS', w * 0.86, h * 0.56, w * 0.2);
  });
  // two glazed doors in a timber frame, a fanlight over them
  cell('door', (w, h) => {
    g.fillStyle = '#4a2d16'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c1a16'; g.fillRect(10, 10, w - 20, h * 0.3 - 14);
    g.fillStyle = '#2b2418';
    g.fillRect(12, h * 0.3 + 4, w / 2 - 16, h * 0.7 - 16); g.fillRect(w / 2 + 4, h * 0.3 + 4, w / 2 - 16, h * 0.7 - 16);
    g.fillStyle = '#c9a24a'; g.fillRect(w / 2 - 10, h * 0.62, 4, 24); g.fillRect(w / 2 + 6, h * 0.62, 4, 24);
    g.strokeStyle = '#6a4424'; g.lineWidth = 3;
    for (const x of [w / 3, (2 * w) / 3]) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, h * 0.3 - 4); g.stroke(); }
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  cornice: [0.07, 0.05, 0.035], frieze: [0.5, 0.46, 0.37], band: [0.5, 0.42, 0.3], wingEdge: [0.52, 0.47, 0.37],
  iron: [0.045, 0.034, 0.028], slab: [0.5, 0.47, 0.39], stone: [0.27, 0.26, 0.24], paving: [0.36, 0.35, 0.33],
  step: [0.42, 0.41, 0.39], timber: [0.24, 0.12, 0.05], boards: [0.085, 0.055, 0.035], frame: [0.05, 0.04, 0.035]
};

/** A wall's corners in the world: s along it, y up */
const at = (F, s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };

/** The highest ground half a metre before a stretch of wall */
function groundAlong(F, s0, s1) {
  let hi = -Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 1));
  for (let i = 0; i <= n; i++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * i) / n, 0.5)));
  return hi;
}

/** A stretch of plastered wall from ya to yb on a grid (`g` upper or lower, its top floor's top `line`), with windows or closed */
function plaster(B, g, F, st, line, ya, yb, windows) {
  if (yb - ya < 0.01) return;
  const mid = (st.from + st.to) / 2, v = (y) => y - line + UP[g] - (windows ? 0 : CLOSED[g]);
  B.quad(g, at(F, st.from, ya), at(F, st.to, ya), at(F, st.to, yb), at(F, st.from, yb),
    [[st.from - mid, v(ya)], [st.to - mid, v(ya)], [st.to - mid, v(yb)], [st.from - mid, v(yb)]], { half: windows ? (st.to - st.from) / 2 : 0 });
}

// A plastered part: each wall cut into the stretches that show (what stands before it covers the rest), the lower floors
// under the band, the upper ones over it (an annex: from the ground), windows from the first floor clear of the ground on
// that stretch, the band's moulding, the cornice under the roof, the roof
function buildPart(B, p) {
  if (p.style === 'timber') return buildStube(B, p);
  const R = outwardRing(p.ring), base = FLUEELA.base, line = lineOf(p), annex = p.style === 'annex';
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.05) continue;
    const stretches = coverAlong(p, F);
    for (const st of stretches) {
      if (annex || st.cover >= Math.min(BAND, p.top) - 0.01) continue;
      const y0 = Math.max(base, st.cover), windows = st.to - st.from >= 2.4;
      const clear = Math.max(groundAlong(F, st.from, st.to) + 0.25, st.cover + 0.2);
      const top = Math.min(BAND, p.top);
      const from = windows ? Math.max(y0, firstStorey(BAND, S.lower, W.lower.lo, clear)) : top;
      plaster(B, 'lower', F, st, BAND, y0, Math.min(from, top), false);
      plaster(B, 'lower', F, st, BAND, Math.min(from, top), top, true);
      if (p.top > BAND + 0.5) B.box('trim', F, st.from, st.to, 0, 0.12, BAND - 0.2, BAND + 0.04, C.band);
    }
    // (over the band what stands lower than it covers nothing: the stretches joined where they show from the same height,
    // so that the upper floors' bays run on across them)
    const upper = [];
    for (const st of stretches) {
      const cover = annex ? st.cover : Math.max(st.cover, BAND), last = upper[upper.length - 1];
      if (last && last.cover === cover) last.to = st.to;
      else upper.push({ ...st, cover });
    }
    for (const st of upper) {
      if (st.cover >= p.top - 0.05) continue;
      const ya = Math.max(base, st.cover), yb = Math.min(p.top, line), windows = st.to - st.from >= 2.4;
      const clear = Math.max(groundAlong(F, st.from, st.to) + 0.25, st.cover + 0.2, annex ? -Infinity : BAND + 0.15);
      const from = windows ? Math.max(ya, firstStorey(line, S.upper, W.upper.lo, clear)) : yb;
      plaster(B, 'upper', F, st, line, ya, Math.min(from, yb), false);
      plaster(B, 'upper', F, st, line, Math.min(from, yb), yb, windows);
      plaster(B, 'upper', F, st, line, Math.max(ya, yb), p.top, false);
    }
    // the cornice under the roof (round a corner: past the wall's ends), the corner wing's moulding
    for (const st of upper) {
      if (st.cover >= p.top - 0.05 && p.top > BAND) continue;
      if (Math.min(...stretches.filter((t) => t.from < st.to - 0.01 && t.to > st.from + 0.01).map((t) => t.cover)) >= p.top - 0.05) continue;
      const e0 = st.from < 0.01 ? -0.5 : 0, e1 = st.to > F.len - 0.01 ? 0.5 : 0;
      if (p.top > BAND + 0.5) {
        B.box('trim', F, st.from + e0, st.to + e1, 0, 0.5, p.top - 0.38, p.top + 0.06, C.cornice);
        B.box('trim', F, st.from, st.to, 0, 0.07, p.top - 0.72, p.top - 0.38, C.frieze);
      } else B.box('trim', F, st.from + e0 * 0.6, st.to + e1 * 0.6, 0, 0.3, p.top - 0.3, p.top + 0.08, annex ? C.frieze : C.wingEdge);
    }
  }
  if (p.hip) buildHip(B, p, R);
  else flatRoof(B, R, p.top + 0.02);
}

// The tower's hipped roof: from its cornice's edge up to a point over its middle
function buildHip(B, p, R) {
  const cx = R.reduce((s, q) => s + q[0], 0) / R.length, cz = R.reduce((s, q) => s + q[1], 0) / R.length;
  const o = 0.5, n = R.length, y = p.top + 0.06, apex = [cx, p.top + p.hip, cz];
  // the eaves' corners: each corner pushed out along both its walls' normals
  const E = R.map((q, i) => {
    const F0 = wallFrame(R[(i - 1 + n) % n], q), F1 = wallFrame(q, R[(i + 1) % n]);
    return [q[0] + (F0.n[0] + F1.n[0]) * o, y, q[1] + (F0.n[1] + F1.n[1]) * o];
  });
  for (let i = 0; i < n; i++) {
    const a = E[i], b = E[(i + 1) % n];
    // (counter-clockwise seen from above and outside: the ring runs clockwise in x, z)
    const up = (b[2] - a[2]) * (apex[0] - a[0]) - (b[0] - a[0]) * (apex[2] - a[2]) > 0;
    const t = up ? [a, b, apex] : [a, apex, b];
    B.tri('roof', t[0], t[1], t[2], t.map((q) => [q[0], q[2]]));
  }
}

// The restaurant wing: a stone ground floor (windows where the ground lies low enough), dark boarding over it with a row
// of windows, the boarded roof's edge
function buildStube(B, p) {
  const R = outwardRing(p.ring), base = FLUEELA.base;
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.05) continue;
    for (const st of coverAlong(p, F)) {
      if (st.cover >= p.top - 0.05) continue;
      const y0 = Math.max(base, st.cover), ys = Math.max(y0, p.stone), len = st.to - st.from;
      const g = groundAlong(F, st.from, st.to);
      B.quad('trim', at(F, st.from, y0), at(F, st.to, y0), at(F, st.to, ys), at(F, st.from, ys), undefined, { colour: C.stone });
      B.quad('trim', at(F, st.from, ys), at(F, st.to, ys), at(F, st.to, p.top), at(F, st.from, p.top), undefined, { colour: C.boards });
      const e0 = st.from < 0.01 ? -0.6 : 0, e1 = st.to > F.len - 0.01 ? 0.6 : 0;
      B.box('trim', F, st.from + e0, st.to + e1, 0, 0.6, p.top - 0.4, p.top + 0.06, C.boards);
      B.box('trim', F, st.from, st.to, 0, 0.1, ys - 0.12, ys + 0.06, C.stone);
      if (len < 3 || st.cover > -Infinity) continue;
      // (the glass 7 cm before the wall, in a dark frame)
      const Fg = { a: onWall(F, 0, 0.07), u: F.u, n: F.n, len: F.len };
      const win = (s, ya, yb) => {
        B.box('trim', F, s - 0.9, s + 0.9, 0, 0.06, ya - 0.08, yb + 0.08, C.frame);
        B.quad('glass', at(Fg, s - 0.82, ya), at(Fg, s + 0.82, ya), at(Fg, s + 0.82, yb), at(Fg, s - 0.82, yb));
      };
      const k = Math.floor((len - 0.6) / 2.4), s0 = (st.from + st.to) / 2 - ((k - 1) * 2.4) / 2;
      for (let j = 0; j < k; j++) {
        const s = s0 + j * 2.4;
        win(s, ys + 1.0, p.top - 1.3);
        if (g + 0.6 < p.stone - 2.4) win(s, Math.max(g + 0.6, y0 + 0.3), p.stone - 0.5);
      }
    }
  }
  flatRoof(B, R, p.top + 0.02);
}

// A balcony at each of its floors: a slab, a dark iron rail of bars between a top and a bottom rail round its front and
// ends
function buildBalconies(B) {
  for (const Bc of FLUEELA.balconies) {
    const F = wallFrame(Bc.a, Bc.b), o = Bc.out, s0 = Bc.from, s1 = Bc.to;
    for (const y of Bc.floors) {
      B.box('trim', F, s0, s1, 0, o, y - 0.2, y, C.slab);
      const rail = (a0, a1, alongWall) => {
        // a run of rail: along the wall at its front (o) or out from it at an end (s = a0)
        const box = (p0, p1, y0, y1, w) => (alongWall ? B.box('trim', F, p0, p1, o - w, o, y0, y1, C.iron) : B.box('trim', F, a0 - w / 2, a0 + w / 2, p0, p1, y0, y1, C.iron));
        const [b0, b1] = alongWall ? [a0, a1] : [0, o];
        box(b0, b1, y + 0.94, y + 1.0, 0.06);
        box(b0, b1, y + 0.06, y + 0.12, 0.05);
        const n = Math.max(2, Math.round((b1 - b0) / 0.2));
        for (let k = 0; k <= n; k++) {
          const c = b0 + ((b1 - b0) * k) / n;
          if (alongWall) B.box('trim', F, c - 0.018, c + 0.018, o - 0.04, o - 0.01, y + 0.12, y + 0.94, C.iron);
          else B.box('trim', F, a0 - 0.015, a0 + 0.015, c - 0.018, c + 0.018, y + 0.12, y + 0.94, C.iron);
        }
      };
      rail(s0, s1, true);
      rail(s0 + 0.03, 0, false);
      rail(s1 - 0.03, 0, false);
    }
  }
}

// The entrance: the terrace along the front at the raised ground floor's level (its low parapet), the steps up from the
// street, the timber canopy on two posts with the name on its edge, the doors
function buildEntrance(B) {
  const E = FLUEELA.entrance, F = entranceFrame(), T = E.terrace, St = E.steps, K = E.canopy, y = E.floor, low = FLUEELA.street - 0.6;
  B.box('trim', F, T.s0, 0, T.wing, T.out, low, y, C.stone);
  B.box('trim', F, 0, T.s1, 0, T.out, low, y, C.stone);
  for (const [a, b] of [[T.s0, St.s0], [St.s1, T.s1]]) B.box('trim', F, a, b, T.out - 0.3, T.out, y, y + 0.55, C.stone);
  // (the terrace's paving: a lighter top just over the stone)
  B.box('trim', F, T.s0 + 0.02, 0, T.wing, T.out - 0.3, y - 0.02, y + 0.01, C.paving);
  B.box('trim', F, 0, T.s1 - 0.02, 0, T.out - 0.3, y - 0.02, y + 0.01, C.paving);
  const n = Math.ceil((y - FLUEELA.street) / 0.17), rise = (y - FLUEELA.street) / n, tread = (St.out - T.out) / n;
  for (let k = 0; k < n; k++) B.box('trim', F, St.s0, St.s1, T.out - 0.05, St.out - k * tread, low, FLUEELA.street + (k + 1) * rise, C.step);
  // the canopy: a timber box over the terrace, its posts at the steps' sides
  B.box('trim', F, K.s0, K.s1, 0, K.out, K.y0, K.y1, C.timber, { top: 'roof' });
  for (const s of K.posts) B.box('trim', F, s - 0.15, s + 0.15, K.out - 0.45, K.out - 0.15, y, K.y0, C.timber);
  const bm = (K.s0 + K.s1) / 2;
  B.decal(F, bm - E.board.w / 2, bm + E.board.w / 2, K.out + 0.02, K.y0 + 0.2, K.y0 + 0.2 + E.board.h, 'board');
  const d = doorAt();
  B.decal(F, d - E.door.w / 2, d + E.door.w / 2, 0.05, y, y + E.door.h, 'door');
}

/** The colliders of what stands free of the outlines: the terrace's front either side of the steps and its ends, the
 *  canopy's posts (thin oriented boxes at world heights) */
export function entranceColliders() {
  const E = FLUEELA.entrance, F = entranceFrame(), T = E.terrace, St = E.steps, K = E.canopy, y0 = FLUEELA.street, y1 = E.floor + 0.55;
  const out = [];
  const box = (s0, s1, o0, o1, top) => {
    const [ax, az] = onWall(F, s0, (o0 + o1) / 2), [bx, bz] = onWall(F, s1, (o0 + o1) / 2);
    const cx = (ax + bx) / 2, cz = (az + bz) / 2, hx = (s1 - s0) / 2, hz = (o1 - o0) / 2;
    const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    out.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: top, obb: { cx, cz, hx, hz, cs, sn } });
  };
  box(T.s0, St.s0, T.out - 0.4, T.out, y1);
  box(St.s1, T.s1, T.out - 0.4, T.out, y1);
  box(T.s0, T.s0 + 0.4, T.wing, T.out, y1);
  box(T.s1 - 0.4, T.s1, T.tower, T.out, y1);
  for (const s of K.posts) box(s - 0.15, s + 0.15, K.out - 0.45, K.out - 0.15, K.y0);
  return out;
}

/**
 * Builds the Hotel Flüela into `scene`. Returns { group, colliders }: the terrace's edges and the canopy's posts (the walls
 * are the surveyed outlines', registered for js/buildings.js above), at world heights (baseY set).
 */
export function buildFlueela(scene) {
  const root = new THREE.Group();
  root.name = 'Hotel Flüela';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['upper', 'lower'], name: 'Hotel Flüela' }), M = materials();
  for (const p of FLUEELA.parts) buildPart(B, p);
  buildBalconies(B);
  buildEntrance(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('flueela', { group: root, colliders: entranceColliders() });
}
