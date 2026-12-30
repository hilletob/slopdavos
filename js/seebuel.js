import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, uv, vec3, vertexColor } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  SEEBUEL, bays, coverAt, groundOutlines, onWall, part, roofY, staffOutlines, topAt, wallFrame, wallOf, wallStyle, wallTops, TINTS
} from './seebuel-data.js';

export { SEEBUEL };

// The Hotel Seebüel at the north end of the Davosersee rebuilt by hand (js/seebuel-data.js), standing in for its five
// swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks with the town houses' windows: the chalet in
// warm grey plaster under its two broad, dark roofs with deep eaves (the gables' lofts in dark boards), white-railed
// balconies on three floors round its south gable and west wing with yellow awnings over the upper ones; before it the
// café's curved pavilion, glazed between timber posts under a timber fascia, yellow awnings and the dark skirt up to its
// roof's white coping, and the white See Café block with its name and awnings; the white annex with the entrance on the
// road under the red band "Seebüel Hotel · Café · See"; the new wing in red-brown boards with three floors of balconies
// to the lake and solar panels on its roof, and the low house beyond it. Windows are drawn by the walls' materials from
// their uv (metres along the wall from the middle of the stretch where they fit, metres up the floors' grid), lit here
// and there at night; at night the café is shut, a faint glow behind its glass. The café's paved terrace with its
// parasols, the red sails over the lounge west of it and the banners before the See Café. Six meshes: the plaster, the
// timber, the roofs, the glass, the trim (one vertex-coloured mesh) and the lettering (one canvas atlas).

excludeBuildings(SEEBUEL.exclude);
// (the player's walls on the surveyed outlines, not on OSM's, which stood up to 1.1 m off them: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(SEEBUEL.osm, groundOutlines());
SURVEYED_FOOTPRINTS.set(SEEBUEL.staffOsm, staffOutlines());
// (the hotel's generic hanging sign: the house carries its own name over the entrance)
SHOP_EXCLUSIONS.add(SEEBUEL.osm);

const STOREY = SEEBUEL.storey, BAY = SEEBUEL.bay, WIN = SEEBUEL.win;
// v of a wall: metres up the floors' grid (each part's floors scaled to STOREY, its lowest floor's foot at 40 of
// them); closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
const vOf = (p, y, open) => (y - p.floor) * (STOREY / p.storey) + UP - (open ? 0 : CLOSED);

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const PLASTER = [0.6, 0.6, 0.58], TIMBER = [0.27, 0.1, 0.05], FRAME = [0.6, 0.6, 0.58], LARCH = [0.36, 0.2, 0.09];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.13, 0.12, 0.115], 0.85);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([0.5, 0.48, 0.44], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.timber = SIMPLE_SKINS.windowed([0.2, 0.08, 0.04], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.85, 0.35, { bay: BAY, half: WIN.half });
    M.glass = SIMPLE_SKINS.glow([0.07, 0.085, 0.09], 0.15, 0.5, [1.0, 0.82, 0.58], 0.12);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(140, 420), fine = fade(8, 28);
  const glow = nightGlow();
  const tint = vertexColor().rgb;
  // A window in the bay: its white frame, a post and a rail in it, the panes, a curtain drawn in some; lit here and
  // there at night
  const windowOf = (g, seed) => {
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu: g.bu, fv: g.fv, open: g.open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.08, lo: WIN.lo - 0.08, hi: WIN.lo } });
    const win = sunk.win;
    const bars = smoothstep(0.035, 0.02, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(WIN.hi - 0.5))));
    const pane = sunk.rect(WIN.half - 0.08, WIN.lo + 0.08, WIN.hi - 0.08).mul(float(1).sub(bars.mul(near))).mul(g.open);
    const id = hash(g.bay.mul(37.7).add(g.storey.mul(91.3)).add(g.half.mul(13.1)));
    const curtain = smoothstep(0.62, 0.64, id).mul(smoothstep(0.3, 0.28, abs(sunk.u.div(WIN.half)).sub(0.55))).mul(pane).mul(near);
    const glassC = mix(vec3(0.02, 0.026, 0.03), vec3(0.08, 0.09, 0.1), worldNoise(0.07));
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    const lit = litWindow(g.bay, g.storey.add(g.half.mul(3.3)), seed, { share: 0.35, late: 0.1, tone: twoTones([1.0, 0.74, 0.46], [1.0, 0.86, 0.68], 0.7) });
    return { sunk, id, win, pane, curtain, glassC, lit };
  };
  // Plaster in the vertex colour's shade (the chalet's warm grey, the annexes' white): a window per bay and floor in a
  // white frame with a light sill
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const g = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, up: UP, winHalf: WIN.half });
    const { sunk, id, win, pane, curtain, glassC, lit } = windowOf(g, 31);
    const sill = sunk.flat(g.rect(WIN.half + 0.08, WIN.lo - 0.08, WIN.lo).mul(g.open).mul(near));
    const wall = vec3(...PLASTER).mul(tint).mul(worldNoise(0.3).mul(0.1).add(0.94));
    let c = mix(wall, vec3(0.5, 0.5, 0.48), sill);
    c = mix(c, vec3(...FRAME), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.5, 0.48, 0.44), curtain);
    sunk.finish(m, c, vec3(0.5, 0.5, 0.48));
    m.roughnessNode = mix(float(0.92), float(0.12), pane.mul(float(1).sub(curtain)));
    m.metalnessNode = pane.mul(float(1).sub(curtain)).mul(0.5);
    m.emissiveNode = lit.mul(pane).mul(mix(float(1), float(0.5), curtain)).mul(glow.mul(1.1));
    sunk.mirror(m, pane, id);
    M.plaster = m;
  }
  // Boards in the vertex colour's shade (the wing's red-brown, the gables' dark brown): vertical boards of a shade each
  // (their joints fading out with distance), a window per bay and floor in a white frame
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
    const g = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, up: UP, winHalf: WIN.half });
    const { sunk, id, win, pane, curtain, glassC, lit } = windowOf(g, 37);
    const board = floor(U.div(0.15));
    const joint = smoothstep(0.42, 0.5, abs(fract(U.div(0.15)).sub(0.5))).mul(fine).mul(0.45);
    const wood = vec3(...TIMBER).mul(tint).mul(mix(float(0.85), float(1.18), hash(board.mul(17.3).add(floor(V.div(3.1)).mul(5.1))))).mul(float(1).sub(joint));
    let c = mix(wood, vec3(...FRAME), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.5, 0.48, 0.44), curtain);
    sunk.finish(m, c);
    m.roughnessNode = mix(float(0.85), float(0.12), pane.mul(float(1).sub(curtain)));
    m.metalnessNode = pane.mul(float(1).sub(curtain)).mul(0.5);
    m.emissiveNode = lit.mul(pane).mul(mix(float(1), float(0.5), curtain)).mul(glow.mul(1.1));
    sunk.mirror(m, pane, id);
    M.timber = m;
  }
  // The café's glazing and the entrance's doors: larch posts every 1.4 m, a rail 2.4 m up; at night the café is shut,
  // a faint glow behind most panes, a few brighter
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.7 });
    const mu = abs(fract(U.div(1.4)).sub(0.5));
    const frame = smoothstep(0.44, 0.465, mu).max(smoothstep(0.05, 0.03, abs(V.sub(2.4)))).mul(near.mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.4)).mul(13.1).add(floor(V.div(2.4)).mul(7.3)));
    m.colorNode = mix(mix(vec3(0.05, 0.065, 0.07), vec3(0.12, 0.14, 0.14), paneId), vec3(...LARCH), frame);
    m.roughnessNode = mix(float(0.1), float(0.7), frame);
    m.metalnessNode = mix(float(0.7), float(0), frame);
    m.emissiveNode = vec3(1.0, 0.82, 0.58).mul(float(1).sub(frame)).mul(mix(float(0.04), float(0.3), smoothstep(0.78, 0.8, paneId))).mul(glow);
    M.glass = m;
  }
  return M;
}

// --- The lettering: one canvas atlas ----------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  sign: [0, 0, 1024, 112], // the red band over the entrance (7.6 × 0.8 m)
  cafe: [0, 120, 768, 156], // the name across the See Café block (6.4 × 1.3 m)
  banner: [800, 120, 96, 360] // a banner (0.8 × 3 m)
};
const RED = '#a8131f';

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textBaseline = 'middle';
  // The band: the name large on the left, the three words on the right, white on red
  cell('sign', (w, h) => {
    g.fillStyle = RED; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.font = '500 78px Georgia, "Times New Roman", serif';
    g.fillText('Seebüel', 34, h / 2 + 2, 360);
    g.textAlign = 'right';
    g.font = '500 50px Georgia, "Times New Roman", serif';
    g.fillText('Hotel · Café · See', w - 34, h / 2 + 6, 560);
  });
  // The See Café's name in red capitals on the white plaster
  cell('cafe', (w, h) => {
    g.fillStyle = '#b3202a';
    g.textAlign = 'center';
    g.font = 'bold 118px Helvetica, Arial, sans-serif';
    g.fillText('SEE  CAFE', w / 2, h / 2 + 4, w - 30);
  });
  // A banner: red, the café's name running up it in white, a white strip at its foot
  cell('banner', (w, h) => {
    g.fillStyle = RED; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(0, h - 26, w, 10);
    g.save(); g.translate(w / 2, h / 2 - 10); g.rotate(-Math.PI / 2);
    g.textAlign = 'center'; g.font = 'bold 50px Helvetica, Arial, sans-serif';
    g.fillText('SEE CAFE', 0, 2, h - 70);
    g.restore();
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  plinth: [0.3, 0.29, 0.27], coping: [0.5, 0.5, 0.48], slab: [0.48, 0.47, 0.45], rail: [0.62, 0.62, 0.6], railGrey: [0.36, 0.37, 0.37],
  divider: [0.36, 0.46, 0.4], yellow: [0.66, 0.47, 0.06], yellowDark: [0.45, 0.3, 0.04], larch: LARCH, dark: [0.07, 0.04, 0.022],
  soffit: [0.09, 0.05, 0.028], soffitWhite: [0.5, 0.5, 0.48], fascia: [0.08, 0.045, 0.025], red: [0.42, 0.02, 0.035], redDark: [0.26, 0.015, 0.02],
  panel: [0.42, 0.43, 0.43], seam: [0.3, 0.31, 0.31], post: [0.58, 0.58, 0.56], paving: [0.36, 0.34, 0.31], kerb: [0.28, 0.27, 0.25],
  canvas: [0.66, 0.65, 0.6], pole: [0.5, 0.5, 0.48], sail: [0.5, 0.035, 0.05], solar: [0.025, 0.04, 0.085], solarFrame: [0.25, 0.26, 0.27],
  step: [0.33, 0.32, 0.3], door: [0.1, 0.1, 0.105]
};

/** The highest ground along a wall (or a stretch s0–s1 of it), `o` m out of it */
function groundAlong(F, s0 = 0, s1 = F.len, o = 0.5) {
  let hi = -Infinity;
  for (let s = s0; s <= s1 + 0.01; s += Math.max(0.5, (s1 - s0) / 12)) hi = Math.max(hi, groundHeight(...onWall(F, Math.min(s, s1), o)));
  return hi;
}
/** The lowest ground along a stretch of a frame (s0–s1, o out of it) */
function lowAlong(F, s0 = 0, s1 = F.len, o = 0) {
  let lo = Infinity;
  for (let s = s0; s <= s1 + 0.01; s += Math.max(0.5, (s1 - s0) / 12)) lo = Math.min(lo, groundHeight(...onWall(F, Math.min(s, s1), o)));
  return lo;
}

/** The longest stretch [from, to] of a wall where ok(s) holds (sampled every 5 cm), or null */
function stretchWhere(ok, len) {
  let best = null, start = null;
  const n = Math.max(1, Math.ceil(len / 0.05));
  for (let i = 0; i <= n + 1; i++) {
    const s = Math.min(len, (i * len) / n), good = i <= n && ok(s);
    if (good && start === null) start = s;
    if ((!good || i > n) && start !== null) {
      const end = Math.min(len, ((i - 1) * len) / n);
      if (!best || end - start > best[1] - best[0]) best = [start, end];
      start = null;
      if (i > n) break;
    }
  }
  return best;
}

/**
 * What stands before a wall, every 0.25 m along it: the ground half a metre out, the roof of another part standing
 * against it (or −Infinity). low(s): the higher of the two near s
 */
function besideWall(p, F) {
  const n = Math.max(2, Math.ceil(F.len / 0.25)), ground = [], cover = [];
  for (let j = 0; j <= n; j++) {
    const s = (j * F.len) / n;
    ground.push(groundHeight(...onWall(F, s, 0.5)));
    cover.push(coverAt(p, ...onWall(F, s, 0.3)));
  }
  const idx = (s) => Math.max(0, Math.min(n, Math.round((s / F.len) * n)));
  const low = (s) => { const j = idx(s); let y = -Infinity; for (let k = Math.max(0, j - 1); k <= Math.min(n, j + 1); k++) y = Math.max(y, ground[k], cover[k]); return y; };
  return { n, ground, cover, low, at: (j) => (j * F.len) / n };
}

/**
 * A part's wall i from its base up to its roof, in floor bands: each band's windows laid out from the middle of the
 * longest stretch where they fit under the roof (a gable's upper floors in its middle) and over the ground and the
 * roofs of the parts against it (on a slope the lowest floor's windows only where the ground falls away), the rest
 * closed; a grey plinth along the ground. Returns its frame and tops
 */
function buildWall(B, p, i) {
  const F = wallOf(p.id, i);
  if (F.len < 0.05) return null;
  if (p.id === 'cafe' && SEEBUEL.pavilion.walls.includes(i)) return buildPavilionWall(B, p, F);
  const tops = wallTops(F, p);
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const side = besideWall(p, F);
  const scale = p.storey / STOREY; // (the window's measures in this part's floors)
  const maxTop = Math.max(...tops.map((t) => t.y));
  const bands = [{ k: -1, lo: p.base, hi: p.floor }];
  for (let k = 0; p.floor + k * p.storey < maxTop - 0.01; k++) bands.push({ k, lo: p.floor + k * p.storey, hi: p.floor + (k + 1) * p.storey });
  // (a flat roof's last band reaches up to the roof, whatever is left over the floors)
  if (p.top !== undefined) bands[bands.length - 1].hi = Math.max(bands[bands.length - 1].hi, p.top);
  for (const { k, lo, hi } of bands) {
    const st = wallStyle(p.id, i, k, lo);
    const yLo = lo + WIN.lo * scale, yHi = lo + WIN.hi * scale + 0.3;
    let I = st.windows ? stretchWhere((s) => topAt(tops, s) >= yHi && side.low(s) + 0.2 <= yLo, F.len) : null;
    if (I && I[1] - I[0] < 2 * (WIN.half + 0.4) + 0.01) I = null;
    // the breaks: the roof's kinks, where the top crosses the band's edges, the windowed stretch's ends
    const S = new Set(tops.map((t) => t.s));
    if (I) { S.add(I[0]); S.add(I[1]); }
    for (let j = 1; j < tops.length; j++) {
      const a = tops[j - 1], b = tops[j];
      for (const y of [lo, hi]) if ((a.y - y) * (b.y - y) < 0) S.add(a.s + ((y - a.y) * (b.s - a.s)) / (b.y - a.y));
    }
    const ss = [...S].filter((s) => s >= 0 && s <= F.len).sort((x, y) => x - y);
    for (let j = 1; j < ss.length; j++) {
      const s0 = ss[j - 1], s1 = ss[j];
      if (s1 - s0 < 0.005) continue;
      const t0 = Math.min(hi, topAt(tops, s0)), t1 = Math.min(hi, topAt(tops, s1));
      if (t0 <= lo + 1e-3 && t1 <= lo + 1e-3) continue;
      const open = !!I && (s0 + s1) / 2 > I[0] && (s0 + s1) / 2 < I[1];
      const mid = open ? (I[0] + I[1]) / 2 : F.len / 2, half = open ? (I[1] - I[0]) / 2 : 0;
      const UV = (s, y) => [s - mid, vOf(p, y, open)];
      const colour = st.tint;
      if (t0 <= lo + 1e-3) B.tri(st.bucket, P(s0, lo), P(s1, lo), P(s1, t1), [UV(s0, lo), UV(s1, lo), UV(s1, t1)], { colour });
      else if (t1 <= lo + 1e-3) B.tri(st.bucket, P(s0, lo), P(s1, lo), P(s0, t0), [UV(s0, lo), UV(s1, lo), UV(s0, t0)], { colour });
      else B.quad(st.bucket, P(s0, lo), P(s1, lo), P(s1, t1), P(s0, t0), [UV(s0, lo), UV(s1, lo), UV(s1, t1), UV(s0, t0)], { half, colour });
    }
  }
  // the plinth where the wall stands on the ground (not inside another part): grey up to a little over the ground,
  // stepping along it a metre at a time
  const m = Math.max(1, Math.round(F.len / 1.0));
  for (let j = 0; j < m; j++) {
    const s0 = (j * F.len) / m, s1 = ((j + 1) * F.len) / m;
    let g = -Infinity, lowG = Infinity, c = -Infinity;
    for (let q = 0; q <= side.n; q++) {
      const s = side.at(q);
      if (s < s0 - 0.13 || s > s1 + 0.13) continue;
      g = Math.max(g, side.ground[q]); lowG = Math.min(lowG, side.ground[q]); c = Math.max(c, side.cover[q]);
    }
    if (c < g && g + 0.15 < maxTop) B.box('trim', F, s0, s1, 0, 0.03, lowG - 0.4, g + 0.15, C.plinth);
  }
  // a flat roof's coping
  if (p.top !== undefined) B.box('trim', F, -0.05, F.len + 0.05, -0.28, 0.07, p.top - 0.14, p.top + 0.12, C.coping);
  return { F, tops };
}

/** A strip of closed plaster on a wall from y0 to y1 (tint: the vertex colour) */
function plasterStrip(B, p, F, y0, y1, tint = TINTS.white) {
  if (y1 - y0 < 0.01) return;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const UV = (s, y) => [s - F.len / 2, vOf(p, y, false)];
  B.quad('plaster', P(0, y0), P(F.len, y0), P(F.len, y1), P(0, y1), [UV(0, y0), UV(F.len, y0), UV(F.len, y1), UV(0, y1)], { colour: tint });
}

// The pavilion's glazed wall: closed plaster under its foot, the glass from the terrace up, the larch posts at its ends,
// the timber fascia, the dark skirt up to the roof's white coping
function buildPavilionWall(B, p, F) {
  const Pv = SEEBUEL.pavilion, foot = Math.max(SEEBUEL.deck.y, groundAlong(F) + 0.1), g1 = SEEBUEL.deck.y + Pv.glass, f1 = g1 + Pv.fascia;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  plasterStrip(B, p, F, p.base, foot);
  B.quad('glass', P(0, foot), P(F.len, foot), P(F.len, g1), P(0, g1), [[0, 0], [F.len, 0], [F.len, g1 - foot], [0, g1 - foot]]);
  for (const s of [0, F.len]) B.box('trim', F, s - 0.11, s + 0.11, -0.05, 0.16, foot, g1, C.larch);
  B.box('trim', F, 0, F.len, 0, 0.06, foot - 0.08, foot + 0.04, C.dark); // (the sill)
  B.box('trim', F, -0.02, F.len + 0.02, 0, 0.14, g1, f1, C.larch);
  B.quad('roof', P(0, f1), P(F.len, f1), P(F.len, p.top - 0.14), P(0, p.top - 0.14), [[0, 0], [F.len, 0], [F.len, p.top - f1], [0, p.top - f1]]);
  B.box('trim', F, -0.05, F.len + 0.05, -0.28, 0.1, p.top - 0.14, p.top + 0.12, C.coping);
  return { F, tops: wallTops(F, p) };
}

/** A sloping awning over s0–s1 of a wall: from `y` at the wall down `drop` to `out`, striped faces both sides, a valance */
function awning(B, F, s0, s1, y, out, drop, c = C.yellow) {
  const Q = (s, o, yy) => { const [x, z] = onWall(F, s, o); return [x, yy, z]; };
  const w0 = Q(s0, 0.05, y), w1 = Q(s1, 0.05, y), f0 = Q(s0, out, y - drop), f1 = Q(s1, out, y - drop);
  B.quad('trim', f0, f1, w1, w0, undefined, { colour: c });
  B.quad('trim', w0, w1, f1, f0, undefined, { colour: C.yellowDark });
  B.box('trim', F, s0, s1, out - 0.02, out, y - drop - 0.22, y - drop, c);
  B.box('trim', F, s0, s1, 0, 0.14, y - 0.02, y + 0.12, C.coping); // (the box it rolls into)
}

// The roofs: the surveyed triangles facing up, the soffit under them, a fascia round their edges (the chalet's dark
// timber, the wing's and the low house's white)
function buildRoofs(B) {
  const T = SEEBUEL.roofT;
  const key = (x, z) => `${x.toFixed(1)},${z.toFixed(1)}`;
  for (const [name, tris] of Object.entries(SEEBUEL.roofs)) {
    const soffit = name === 'chalet' ? C.soffit : C.soffitWhite, fascia = name === 'chalet' ? C.fascia : C.soffitWhite;
    const edges = new Map();
    for (const t of tris) {
      let p = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]];
      const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
      if (!up) p = [p[0], p[2], p[1]];
      B.tri('roof', p[0], p[1], p[2], p.map((q) => [q[0], q[2]]));
      const d = p.map((q) => [q[0], q[1] - T, q[2]]);
      B.tri('trim', d[0], d[2], d[1], undefined, { colour: soffit });
      for (let i = 0; i < 3; i++) {
        const a = p[i], b = p[(i + 1) % 3], c = p[(i + 2) % 3];
        const k = [key(a[0], a[2]), key(b[0], b[2])].sort().join('|');
        const e = edges.get(k);
        if (e) e.n++; else edges.set(k, { a, b, c, n: 1 });
      }
    }
    for (const { a, b, c, n } of edges.values()) {
      if (n > 1) continue;
      // (outwards: away from the triangle's third corner)
      const nx = -(b[2] - a[2]), nz = b[0] - a[0];
      const [p, q] = nx * (a[0] - c[0]) + nz * (a[2] - c[2]) >= 0 ? [a, b] : [b, a];
      B.quad('trim', [p[0], p[1] - T - 0.08, p[2]], [q[0], q[1] - T - 0.08, q[2]], [q[0], q[1] + 0.04, q[2]], [p[0], p[1] + 0.04, p[2]], undefined, { colour: fascia });
    }
  }
  for (const p of SEEBUEL.parts) if (p.top !== undefined) flatRoof(B, p.ring, p.top);
}

// A balcony: its slab, the rail (posts, a top and a bottom rail; white on the chalet, grey with glass-green dividers on
// the wing), an awning over it on some floors
function buildBalconies(B) {
  for (const bc of SEEBUEL.balconies) {
    const F = wallOf(bc.part, bc.wall), s0 = bc.s0, s1 = F.len - bc.s1, o = bc.out;
    const rail = bc.part === 'chalet' ? C.rail : C.railGrey;
    const storey = part(bc.part).storey;
    for (const y of bc.floors) {
      B.box('trim', F, s0, s1, 0, o, y - 0.2, y, C.slab);
      for (const [e0, e1, f0, f1] of [[s0, s1, o - 0.05, o], [s0, s0 + 0.05, 0, o], [s1 - 0.05, s1, 0, o]]) {
        B.box('trim', F, e0, e1, f0, f1, y + 0.95, y + 1.02, rail);
        B.box('trim', F, e0, e1, f0, f1, y + 0.08, y + 0.14, rail);
      }
      const n = Math.max(1, Math.round((s1 - s0) / 1.1));
      for (let j = 0; j <= n; j++) { const s = s0 + ((s1 - s0) * j) / n; B.box('trim', F, s - 0.025, s + 0.025, o - 0.05, o, y, y + 1.0, rail); }
      for (const s of [s0 + 0.03, s1 - 0.03]) for (const f of [0.45, 0.9]) B.box('trim', F, s - 0.025, s + 0.025, f - 0.025, f + 0.025, y, y + 1.0, rail);
      if (bc.dividers) {
        const m = Math.max(1, Math.round((s1 - s0) / (bc.dividers * BAY)));
        for (let j = 1; j < m; j++) { const s = s0 + ((s1 - s0) * j) / m; B.box('trim', F, s - 0.03, s + 0.03, 0, o - 0.08, y, y + Math.min(2.4, storey - 0.25), C.divider); }
      }
      if (bc.awnings?.includes(y)) awning(B, F, s0 + 0.1, s1 - 0.1, y + 2.55, o - 0.1, 0.55);
    }
  }
}

// The See Café block's front: the name across its top floor, yellow awnings over the windows of the floor under it
function buildSeeCafe(B) {
  const S = SEEBUEL.seeCafe, F = wallOf('cafe', S.wall), n = S.name, A = S.awnings;
  B.decal(F, (F.len - n.w) / 2, (F.len + n.w) / 2, 0.04, n.y0, n.y1, 'cafe');
  for (const s of bays(0, F.len)) awning(B, F, s - 0.85, s + 0.85, A.y, A.out, A.drop);
}

// The pavilion's awnings: over the glass of its curved front, rolled out
function buildPavilionAwnings(B) {
  const Pv = SEEBUEL.pavilion, A = Pv.awning, y = SEEBUEL.deck.y + Pv.glass - 0.1;
  for (const i of A.walls) {
    const F = wallOf('cafe', i);
    awning(B, F, 0.12, F.len - 0.12, y, A.out, A.drop);
  }
}

// The entrance on the road: the doors in a dark red surround, the grey panel beside them, the step, the red band over
// them as a canopy on two white posts with the name on its front. Returns the posts' colliders
function buildEntrance(B) {
  const E = SEEBUEL.entrance, F = wallOf(E.part, E.wall), y = E.floor, Bd = E.band, colliders = [];
  const [d0, d1] = E.doors, [p0, p1] = E.panel;
  B.box('trim', F, d0 - 0.35, d1 + 0.35, 0, 0.03, y, Bd.y0, C.redDark);
  const P = (s, yy) => { const [x, z] = onWall(F, s, 0.05); return [x, yy, z]; };
  B.quad('glass', P(d0, y), P(d1, y), P(d1, y + 2.35), P(d0, y + 2.35), [[0, 0], [d1 - d0, 0], [d1 - d0, 2.35], [0, 2.35]]);
  for (const s of [d0, (d0 + d1) / 2, d1]) B.box('trim', F, s - 0.05, s + 0.05, 0, 0.09, y, y + 2.35, C.door);
  B.box('trim', F, d0 - 0.05, d1 + 0.05, 0, 0.09, y + 2.35, y + 2.45, C.door);
  B.box('trim', F, p0, p1, 0, 0.06, y - 0.1, Bd.y0 - 0.05, C.panel);
  for (let s = p0 + (p1 - p0) / 4; s < p1 - 0.1; s += (p1 - p0) / 4) B.box('trim', F, s - 0.015, s + 0.015, 0.06, 0.07, y - 0.1, Bd.y0 - 0.05, C.seam);
  const g = lowAlong(F, d0 - 0.4, d1 + 0.4, 0.8);
  B.box('trim', F, d0 - 0.4, d1 + 0.4, 0, 1.3, g - 0.3, y, C.step);
  // the band: a red box out over the doors, the name on its front, white underneath
  const s0 = Bd.s0, s1 = F.len - Bd.s0;
  B.box('trim', F, s0, s1, 0, Bd.out, Bd.y0, Bd.y1, C.red);
  B.box('trim', F, s0 + 0.03, s1 - 0.03, 0.03, Bd.out - 0.03, Bd.y0 - 0.02, Bd.y0, C.soffitWhite);
  B.decal({ a: onWall(F, 0, Bd.out), u: F.u, n: F.n }, s0 + 0.1, s1 - 0.1, 0.012, Bd.y0 + 0.05, Bd.y1 - 0.05, 'sign');
  for (const s of E.posts) {
    const o = Bd.out - 0.2, gy = groundHeight(...onWall(F, s, o));
    B.box('trim', F, s - 0.09, s + 0.09, o - 0.09, o + 0.09, gy - 0.3, Bd.y0, C.post);
    colliders.push(collider(F, s - 0.12, s + 0.12, o - 0.12, o + 0.12, gy - 0.3, Bd.y0));
  }
  return colliders;
}

// The solar panels on the wing's lake-side slope, a little over the roof, in two rows
function buildSolar(B) {
  const S = SEEBUEL.solar, F = wallOf('wing', 0), s0 = S.s0, s1 = F.len - S.s1;
  const cols = Math.max(1, Math.round((s1 - s0) / 1.05)), w = (s1 - s0) / cols;
  const R = (s, o) => { const [x, z] = onWall(F, s, o); return [x, (roofY(x, z, 'wing') ?? 22.3) + 0.09, z]; };
  for (const [o0, o1] of [[S.o0 + 0.25, -1.75], [-1.85, -S.o1]]) {
    for (let j = 0; j < cols; j++) {
      const a = s0 + j * w + 0.03, b = s0 + (j + 1) * w - 0.03;
      faced(B, 'trim', [R(a, o0), R(b, o0), R(b, o1), R(a, o1)], [0, 1, 0], C.solar);
    }
    faced(B, 'trim', [R(s0, o0 + 0.04), R(s1, o0 + 0.04), R(s1, o0), R(s0, o0)].map((v) => [v[0], v[1] + 0.01, v[2]]), [0, 1, 0], C.solarFrame);
  }
}

/** A quad into `bucket` turned to face `dir` (its corners round it either way), `colour` the trim's */
function faced(B, bucket, q, dir, colour = null) {
  const [a, b, , d] = q;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const along = n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] >= 0;
  B.quad(bucket, ...(along ? q : [q[0], q[3], q[2], q[1]]), undefined, { colour });
}

/** A thin oriented box collider in a wall's frame (s along it, o out of it), at world heights */
function collider(F, s0, s1, o0, o1, y0, y1) {
  const [cx, cz] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2), hx = (s1 - s0) / 2, hz = (o1 - o0) / 2;
  const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}
// A frame along the world's x at a point (a post's)
const at = (x, z) => ({ a: [x, z], u: [1, 0], n: [0, 1], len: 0 });

// The café's terrace: the paved deck with its kerb down to the ground where it stands over it, the parasols; the red
// sails on their posts over the lounge west of it; the banners before the See Café. Returns the poles' and posts'
// colliders
function buildTerrace(B) {
  const D = SEEBUEL.deck, y = D.y, colliders = [];
  flatRoof(B, D.ring, y, { bucket: 'trim', colour: C.paving });
  // (the outer edges: the ring's first five; the rest lie along the pavilion's front)
  for (let i = 0; i < 5; i++) {
    const R = wallFrame(D.ring[i], D.ring[i + 1]);
    B.box('trim', R, -0.06, R.len + 0.06, -0.12, 0.12, lowAlong(R, 0, R.len, 0.3) - 0.3, y + 0.05, C.kerb);
  }
  for (const [x, z] of SEEBUEL.parasols) {
    const F = at(x, z), top = y + 2.45, r = 1.5, apex = top + 0.42;
    B.box('trim', F, -0.03, 0.03, -0.03, 0.03, y, apex, C.pole);
    B.box('trim', F, -0.25, 0.25, -0.25, 0.25, y, y + 0.08, C.pole);
    for (let j = 0; j < 8; j++) {
      const a0 = (j / 8) * Math.PI * 2, a1 = ((j + 1) / 8) * Math.PI * 2;
      const e0 = [x + Math.cos(a0) * r, top, z + Math.sin(a0) * r], e1 = [x + Math.cos(a1) * r, top, z + Math.sin(a1) * r];
      B.tri('trim', e1, e0, [x, apex, z], undefined, { colour: C.canvas });
      B.tri('trim', e0, e1, [x, apex - 0.06, z], undefined, { colour: C.canvas.map((v) => v * 0.7) });
    }
    colliders.push(collider(F, -0.08, 0.08, -0.08, 0.08, y - 0.1, y + 2.2));
  }
  // the sails: a red triangle stretched between three posts, both faces
  for (const sail of SEEBUEL.sails) {
    const c = sail.map(([x, z, h]) => [x, groundHeight(x, z) + h, z]);
    B.tri('trim', c[0], c[1], c[2], undefined, { colour: C.sail });
    B.tri('trim', c[0], c[2], c[1], undefined, { colour: C.sail.map((v) => v * 0.8) });
    for (const [x, z] of sail) {
      const g = groundHeight(x, z), top = c.find((q) => q[0] === x && q[2] === z)[1];
      B.box('trim', at(x, z), -0.05, 0.05, -0.05, 0.05, g - 0.3, top + 0.12, C.pole);
      colliders.push(collider(at(x, z), -0.1, 0.1, -0.1, 0.1, g - 0.3, top));
    }
  }
  // the banners: a pole, an arm at its top, the banner hanging from it beside the pole (its two faces)
  const Bn = SEEBUEL.banners, F = wallOf('cafe', SEEBUEL.seeCafe.wall);
  for (const s of Bn.s) {
    const g = groundHeight(...onWall(F, s, Bn.o)), top = g + Bn.pole;
    B.box('trim', F, s - 0.04, s + 0.04, Bn.o - 0.04, Bn.o + 0.04, g - 0.3, top, C.pole);
    B.box('trim', F, s, s + Bn.w + 0.06, Bn.o - 0.02, Bn.o + 0.02, top - 0.12, top - 0.06, C.pole);
    const y1 = top - 0.12, y0 = y1 - Bn.h;
    B.decal(F, s + 0.06, s + 0.06 + Bn.w, Bn.o + 0.012, y0, y1, 'banner', { fly: 1, hang: true });
    const back = { a: onWall(F, s + 0.06 + Bn.w, Bn.o - 0.012), u: [-F.u[0], -F.u[1]], n: [-F.n[0], -F.n[1]] };
    B.decal(back, 0, Bn.w, 0, y0, y1, 'banner', { fly: -1, hang: true });
    colliders.push(collider(F, s - 0.08, s + 0.08, Bn.o - 0.08, Bn.o + 0.08, g - 0.3, top));
  }
  return colliders;
}

/**
 * Builds the Hotel Seebüel into `scene`. Returns { group, colliders }: the poles and posts round the terrace and the
 * entrance's (the walls are the surveyed outlines', js/buildings.js), at world heights.
 */
export function buildSeebuel(scene) {
  const root = new THREE.Group();
  root.name = 'Hotel Seebüel';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['plaster', 'timber'], name: 'Hotel Seebüel' }), M = materials();
  for (const p of SEEBUEL.parts) for (let i = 0; i < p.ring.length; i++) buildWall(B, p, i);
  buildRoofs(B);
  buildBalconies(B);
  buildSeeCafe(B);
  buildPavilionAwnings(B);
  const colliders = [...buildEntrance(B), ...buildTerrace(B)];
  buildSolar(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('seebuel', { group: root, colliders });
}
