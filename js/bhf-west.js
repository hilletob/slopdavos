import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, fract, hash, mix, positionWorld, smoothstep, step, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { BHF_WEST, footprint, garageFront, garageRing, onWall, outwardRing, part, pointInRing, towerRing, wallFrame, wallOver } from './bhf-west-data.js';

export { BHF_WEST };

// The ochre block with its stair tower on the west side of the Bahnhofstrasse, across the street from the Coop, and its
// annex, rebuilt by hand (js/bhf-west-data.js), standing in for their swissBUILDINGS3D volumes, which the streamed tiles
// drew as white blocks with the town houses' windows: the surveyed volumes in ochre plaster over a grey stone plinth, a
// square window in a light frame in every bay of every floor (drawn by the wall's material from its uv: metres along
// the wall from its middle, metres up the floors' grid), the lowest windows over the highest ground along each wall,
// a dark eave round the roofs, the stair tower's shaft on the north-east face rising a storey over the roof with its
// windows one per landing, the white garage wing before that face with its glass bricks, the house door and the roller
// door under an overhanging slab, the annex in concrete with its garage doors. Five meshes: the plaster, the concrete, the
// roofs, the trim (one vertex-coloured mesh) and the doors (one canvas atlas).

excludeBuildings(BHF_WEST.exclude);
// (the player's walls on the surveyed outlines, not on OSM's, which stands up to a metre off them: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(BHF_WEST.osm, [footprint()]);
SURVEYED_FOOTPRINTS.set(BHF_WEST.annexOsm, [BHF_WEST.annex.ring]);

const BAY = BHF_WEST.bay;
const STOREY = BHF_WEST.storey;
// v of a wall: metres up the floors' grid, a floor's top at every multiple of STOREY (the part's `line` at 40 of them);
// closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
// A window in its storey (m up from the floor's foot) and its half width: square, two casements
const WIN = { lo: 0.9, hi: 2.15, half: 0.6 };

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const OCHRE = [0.43, 0.29, 0.085], FRAME = [0.52, 0.5, 0.45], CONCRETE = [0.27, 0.265, 0.25];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.24, 0.235, 0.22], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit window per bay and floor at night, js/landmark-buildings.js)
    M.plaster = SIMPLE_SKINS.windowed([0.4, 0.28, 0.1], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: WIN.half });
    M.concrete = SIMPLE_SKINS.plain(CONCRETE, 0.9);
    return M;
  }
  const near = fade(140, 420), fine = fade(8, 28);
  const glow = nightGlow();
  // Ochre plaster with a window per bay and floor: a light frame, a post down its middle, dark panes, a stone sill; a
  // curtain drawn part of the way down in some (dim: by day the panes read dark)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.93, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.06, lo: WIN.lo - 0.07, hi: WIN.lo } });
    const win = sunk.win;
    const post = smoothstep(0.05, 0.035, abs(sunk.u)).mul(near);
    const pane = sunk.rect(WIN.half - 0.08, WIN.lo + 0.08, WIN.hi - 0.08).mul(float(1).sub(post)).mul(open);
    const sill = sunk.flat(rect(WIN.half + 0.06, WIN.lo - 0.07, WIN.lo).mul(open).mul(near));
    // the reveal's shadow along the frame's top and its left side (the plaster stands proud of the frame)
    const reveal = rect(WIN.half, WIN.hi - 0.12, WIN.hi).max(smoothstep(-WIN.half + 0.1, -WIN.half + 0.04, bu)).mul(win).mul(near).mul(0.35);
    // the plaster: weathered a little, darker streaks under the sills, a shade at the foot of each floor
    const streak = rect(WIN.half - 0.15, WIN.lo - 0.9, WIN.lo - 0.07, 0.25).mul(open).mul(0.06);
    const wall = mix(vec3(...OCHRE).mul(0.9), vec3(...OCHRE).mul(1.06), worldNoise(0.35)).mul(float(1).sub(streak)).mul(float(1).sub(smoothstep(0.03, 0.012, fv).mul(fine).mul(0.05)));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.72, id).mul(mix(float(0.25), float(0.55), step(0.9, id)));
    const span = WIN.hi - WIN.lo - 0.16;
    const curtain = step(float(WIN.hi - 0.08).sub(drawn.mul(span)), sunk.v).mul(pane).mul(near);
    const glassC = mix(vec3(0.018, 0.024, 0.03), vec3(0.07, 0.085, 0.1), worldNoise(0.07));
    let c = mix(wall, vec3(0.3, 0.3, 0.29), sill);
    c = mix(c, vec3(...FRAME), win);
    c = mix(c, vec3(...FRAME).mul(0.55), reveal);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.15, 0.14, 0.12), curtain);
    sunk.finish(m, c, vec3(0.3, 0.3, 0.29));
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.93), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    // (flats and offices: a share of the rooms lit in the evening, few towards midnight)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.1)), 23, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.72, 0.42], [0.85, 0.9, 1.0], 0.8) })
      .mul(pane).mul(mix(float(1), float(0.45), curtain)).mul(glow.mul(1.05));
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The annex's concrete: board-marked in bands of 0.5 m (faded out with distance), weathered
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
    const board = smoothstep(0.47, 0.49, abs(fract(positionWorld.y.div(0.5)).sub(0.5))).mul(fine).mul(0.12);
    const tone = mix(vec3(...CONCRETE).mul(0.88), vec3(...CONCRETE).mul(1.08), worldNoise(0.4));
    m.colorNode = tone.mul(float(1).sub(board)).mul(float(1).sub(worldNoise(1.7).mul(0.08)));
    M.concrete = m;
  }
  return M;
}

// --- The doors: one canvas atlas -----------------------------------------------------------------------------------------
const ATLAS_SIZE = [512, 512];
export const ATLAS = {
  door: [0, 0, 192, 320],
  garage: [200, 0, 300, 260],
  bricks: [0, 328, 280, 184],
  roller: [288, 268, 224, 200]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // The house door: two leaves of glass in light grey frames, a push bar across, the bell board beside
  cell('door', (w, h) => {
    g.fillStyle = '#a9a69e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d2328';
    g.fillRect(14, 14, w / 2 - 20, h - 40); g.fillRect(w / 2 + 6, 14, w / 2 - 20, h - 40);
    g.fillStyle = '#5e6266'; g.fillRect(w / 2 - 3, 0, 6, h);
    g.fillStyle = '#c9c7c0'; g.fillRect(24, h * 0.52, w / 2 - 40, 7); g.fillRect(w / 2 + 16, h * 0.52, w / 2 - 40, 7);
    g.fillStyle = '#7d7a72'; g.fillRect(0, h - 22, w, 22);
    // (the sky in the glass, a little)
    const grd = g.createLinearGradient(0, 14, 0, h * 0.5);
    grd.addColorStop(0, 'rgba(150,170,190,0.25)'); grd.addColorStop(1, 'rgba(150,170,190,0)');
    g.fillStyle = grd; g.fillRect(14, 14, w - 28, h * 0.5);
  });
  // A sectional garage door: light grey panels, a groove between each, a handle
  cell('garage', (w, h) => {
    g.fillStyle = '#c8c6bf'; g.fillRect(0, 0, w, h);
    for (let i = 1; i < 5; i++) { const y = (h * i) / 5; g.fillStyle = '#8f8d86'; g.fillRect(0, y - 2, w, 4); g.fillStyle = '#dedcd6'; g.fillRect(0, y + 2, w, 2); }
    g.strokeStyle = '#7b7972'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#55534e'; g.fillRect(w / 2 - 18, h * 0.62, 36, 8);
  });
  // The panel of glass bricks: pale translucent squares in light mortar, a shade of blue-grey in each
  cell('bricks', (w, h) => {
    g.fillStyle = '#d8d8d2'; g.fillRect(0, 0, w, h);
    const n = 14, m = Math.round((n * h) / w), bw = w / n, bh = h / m;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const t = 150 + ((i * 7 + j * 13) % 5) * 9;
      g.fillStyle = `rgb(${t - 12},${t},${t + 14})`; g.fillRect(i * bw + 2, j * bh + 2, bw - 4, bh - 4);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(i * bw + 4, j * bh + 4, bw * 0.35, bh * 0.35);
    }
    g.strokeStyle = '#b9b8b1'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  });
  // The white roller door: its slats (fading into the mipmaps far off), the guide rails, the box over it
  cell('roller', (w, h) => {
    g.fillStyle = '#e4e3de'; g.fillRect(0, 0, w, h);
    for (let y = 22; y < h; y += 7) { g.fillStyle = '#c4c3bd'; g.fillRect(0, y, w, 2); }
    g.fillStyle = '#d0cfc9'; g.fillRect(0, 0, w, 20);
    g.fillStyle = '#9a9993'; g.fillRect(0, 0, 8, h); g.fillRect(w - 8, 0, 8, h); g.fillRect(0, 18, w, 3);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  eave: [0.075, 0.055, 0.045], stone: [0.2, 0.2, 0.19], canopy: [0.33, 0.33, 0.31], step: [0.3, 0.3, 0.29], frame: FRAME, pane: [0.02, 0.026, 0.03],
  coping: [0.16, 0.16, 0.16], lintel: [0.22, 0.22, 0.21], white: [0.6, 0.6, 0.58], slab: [0.52, 0.52, 0.5], fence: [0.13, 0.1, 0.07]
};

/** The highest ground along a wall, a step before it (and the lowest) */
function groundAlong(F) {
  let hi = -Infinity, lo = Infinity;
  for (let s = 0; s <= F.len + 0.01; s += Math.max(0.5, F.len / Math.ceil(F.len / 2))) {
    const y = groundHeight(...onWall(F, Math.min(s, F.len), 0.5));
    hi = Math.max(hi, y); lo = Math.min(lo, y);
  }
  return { hi, lo };
}

/** A stretch of plaster wall s0–s1 from y0 to y1 on the grid whose top floor ends at `line`, with windows or closed */
function plaster(B, F, s0, s1, y0, y1, line, windows) {
  if (y1 - y0 < 0.01 || s1 - s0 < 0.01) return;
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const mid = (s0 + s1) / 2, open = windows && s1 - s0 >= 2.4;
  const v = (y) => y - line + UP - (open ? 0 : CLOSED);
  B.quad('plaster', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0 - mid, v(y0)], [s1 - mid, v(y0)], [s1 - mid, v(y1)], [s0 - mid, v(y1)]], { half: open ? (s1 - s0) / 2 : 0 });
}

/** Where a wall's windows begin: the foot of the lowest floor whose sill stands over `sill` (the ground, a door) */
function windowsFrom(foot, sill) {
  return foot + Math.max(0, Math.ceil((sill - foot - WIN.lo) / STOREY)) * STOREY;
}

// A volume: its walls from the base (or the roof of the part it rises out of) to its roof: a closed plinth of stone,
// the windows from over the highest ground along the wall, the parapet; the eave round the roof, the roof. `skip`: the
// stretches of a wall (a → b, s0–s1 along it) left out (the stair tower's shaft stands in them)
function buildPart(B, p, skip = []) {
  const ring = outwardRing(p.ring), over = p.over ? part(p.over) : null, base = BHF_WEST.base;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    // (a wall inside a taller part: nothing of it shows)
    if (BHF_WEST.parts.some((q) => q !== p && q.top > p.top && [0.25, 0.5, 0.75].every((f) => pointInRing(q.ring, ...onWall(F, F.len * f, 0.3))))) continue;
    if (over && wallOver(over, a, b)) {
      // (over the lower part's roof: the upper floors only)
      const from = windowsFrom(p.foot, over.top + 0.2);
      plaster(B, F, 0, F.len, over.top - 0.3, from, p.line, false);
      plaster(B, F, 0, F.len, from, p.line, p.line, true);
      plaster(B, F, 0, F.len, p.line, p.top, p.line, false);
    } else {
      const g = groundAlong(F);
      // the stretch cut out of this wall (the tower's shaft stands there, its own walls)
      const near = (q, r) => Math.hypot(q[0] - r[0], q[1] - r[1]) < 0.06;
      const cut = skip.find((c) => near(c.a, a) && near(c.b, b));
      const from = windowsFrom(p.foot, g.hi + 0.25);
      const runs = cut ? [[0, cut.s0, true], [cut.s1, F.len, true]] : [[0, F.len, true]];
      for (const [s0, s1, win] of runs) {
        plaster(B, F, s0, s1, base, Math.min(from, p.line), p.line, false);
        if (from < p.line) plaster(B, F, s0, s1, from, p.line, p.line, win);
        plaster(B, F, s0, s1, p.line, p.top, p.line, false);
      }
      // the stone plinth: to half a metre over the highest ground, under the lowest sill
      const plinth = Math.max(g.lo + 0.35, Math.min(g.hi + 0.5, from + WIN.lo - 0.15));
      B.box('trim', F, -0.04, F.len + 0.04, 0, 0.05, base, plinth, C.stone);
    }
    // the dark eave round the roof
    B.box('trim', F, -0.3, F.len + 0.3, -0.2, 0.3, p.top - 0.32, p.top + 0.04, C.eave);
  }
  flatRoof(B, ring, p.top);
}

// The stair tower: a shaft standing a little out of the tall part's north-east face, a storey over its roof under its
// own eave; its windows one per landing, half a floor under the rooms', from over the garage wing's roof
function buildTower(B, garageTop) {
  const T = BHF_WEST.tower, N = part('north'), ring = towerRing(), base = BHF_WEST.base;
  const top = N.top + T.head, line = N.line - STOREY / 2;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], W = wallFrame(a, b);
    if (i === 3) { plaster(B, W, 0, W.len, N.top - 0.3, top, line, false); continue; } // (the back, over the roof)
    // (the front: a window per landing; the sides, a step deep in front of the face and over the roof: closed)
    const from = i === 1 ? windowsFrom(N.foot - STOREY / 2, garageTop + 0.45) : top;
    plaster(B, W, 0, W.len, base, Math.min(from, top), line, false);
    if (from < top) {
      // (the last landing's window under the head's eave)
      const end = Math.min(top - 0.35, line + Math.floor((top - 0.35 - WIN.hi - line) / STOREY + 1) * STOREY);
      plaster(B, W, 0, W.len, from, end, line, true);
      plaster(B, W, 0, W.len, end, top, line, false);
    }
    B.box('trim', W, -0.25, W.len + 0.25, -0.2, 0.28, top - 0.3, top + 0.04, C.eave);
  }
  flatRoof(B, ring, top);
}

// The garage wing before the north-east face: white walls, a flat slab overhanging its front and its street side, the
// glass bricks, the house door and the roller door in its front, a low timber fence on along the lane. Returns its
// roof's height
function buildGarage(B) {
  const G = BHF_WEST.garage, ring = garageRing(), base = BHF_WEST.base, Fr = garageFront();
  const g = groundAlong(Fr), street = groundHeight(...onWall(Fr, 0, 0.5));
  const top = Math.max(street + G.height, g.hi + 2.5);
  const P = (F, s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const blocks = [part('north'), part('south')];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    // (its back against the block: only where it stands free, past the street corner)
    const free = (s) => !blocks.some((p) => pointInRing(p.ring, ...onWall(F, s, 0.3)));
    let s0 = 0, s1 = F.len;
    while (s0 < s1 && !free(s0 + 0.05)) s0 += 0.1;
    while (s1 > s0 && !free(s1 - 0.05)) s1 -= 0.1;
    if (s1 - s0 < 0.1) continue;
    B.box('trim', F, s0, s1, -0.2, 0, base, top, C.white);
    // the slab: overhanging the front and the street side
    const over = i === 1 || i === 0 ? G.eave : 0.1;
    B.box('trim', F, s0 - (i === 1 ? G.eave : 0), s1 + (i === 0 ? G.eave : 0), -0.2, over, top, top + 0.25, C.slab, { top: 'roof' });
  }
  flatRoof(B, ring, top + 0.25);
  // the front: the glass bricks, the house door in its frame under the tower, the roller door
  const [b0, b1] = G.bricks, gb = Math.max(g.lo, street);
  B.decal(Fr, b0, b1, 0.02, gb + 0.5, gb + 0.5 + ((b1 - b0) * 184) / 280, 'bricks');
  const dY = groundHeight(...onWall(Fr, G.house, 0.6)) + 0.1, hw = G.door.w / 2;
  B.box('trim', Fr, G.house - hw - 0.12, G.house + hw + 0.12, 0, 0.06, dY - 0.02, dY + G.door.h + 0.12, C.lintel);
  B.decal(Fr, G.house - hw, G.house + hw, 0.07, dY, dY + G.door.h, 'door');
  B.box('trim', Fr, G.house - 1.0, G.house + 1.0, 0, 0.8, dY - 0.6, dY, C.step);
  const [r0, r1] = G.roller, rY = groundHeight(...onWall(Fr, (r0 + r1) / 2, 0.6)) + 0.02;
  B.decal(Fr, r0, r1, 0.02, rY, Math.min(top - 0.15, rY + ((r1 - r0) * 200) / 224), 'roller');
  // the low fence along the lane on from the wing's far end (posts and two rails)
  const L = 6, s = G.s1 - G.s0;
  const fy = (t) => groundHeight(...onWall(Fr, s + t, 0.3));
  for (let t = 0.3; t <= L; t += 1.5) B.box('trim', Fr, s + t - 0.05, s + t + 0.05, 0.25, 0.35, fy(t) - 0.4, fy(t) + 1.0, C.fence);
  const y0 = fy(0.3), y1 = fy(L);
  for (const h of [0.45, 0.9]) B.quad('trim', P(Fr, s + 0.2, y0 + h - 0.06, 0.36), P(Fr, s + L, y1 + h - 0.06, 0.36), P(Fr, s + L, y1 + h + 0.06, 0.36), P(Fr, s + 0.2, y0 + h + 0.06, 0.36), undefined, { colour: C.fence });
  return top + 0.25;
}

// The annex: concrete walls on its outline, a row of small windows under its roof, the two garage doors on its lane,
// a coping round the roof
function buildAnnex(B) {
  const X = BHF_WEST.annex, ring = outwardRing(X.ring), base = BHF_WEST.base, Wn = X.windows;
  const lower = part('south');
  const P = (F, s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    // (its walls against the lower part stand inside it)
    if ([0.25, 0.5, 0.75].every((f) => pointInRing(lower.ring, ...onWall(F, F.len * f, 0.3)))) continue;
    B.quad('concrete', P(F, 0, base), P(F, F.len, base), P(F, F.len, X.top), P(F, 0, X.top), [[0, base], [F.len, base], [F.len, X.top], [0, X.top]]);
    B.box('trim', F, -0.06, F.len + 0.06, -0.15, 0.08, X.top - 0.12, X.top + 0.12, C.coping);
    // the small windows under the roof, in bays from the wall's middle (not over the garage doors' lane)
    const garage = Math.hypot(a[0] - X.garage.a[0], a[1] - X.garage.a[1]) < 0.06 || Math.hypot(b[0] - X.garage.a[0], b[1] - X.garage.a[1]) < 0.06;
    if (F.len < 3 || garage) continue;
    const n = Math.floor((F.len - 1.2) / Wn.bay);
    for (let k = 0; k <= n; k++) {
      const s = F.len / 2 + (k - n / 2) * Wn.bay;
      if (s - Wn.half < 0.5 || s + Wn.half > F.len - 0.5) continue;
      B.box('trim', F, s - Wn.half, s + Wn.half, 0, 0.04, Wn.y0, Wn.y1, C.frame);
      B.box('trim', F, s - Wn.half + 0.07, s + Wn.half - 0.07, 0.04, 0.05, Wn.y0 + 0.07, Wn.y1 - 0.07, C.pane);
    }
  }
  flatRoof(B, ring, X.top);
  // the garage doors, each in a concrete frame at the lane's level
  const G = X.garage, F = wallFrame(G.a, G.b);
  for (const s of G.at) {
    const y0 = Math.max(X.floor, groundHeight(...onWall(F, s, 0.8)) + 0.02), y1 = y0 + G.h;
    B.box('trim', F, s - G.w / 2 - 0.15, s + G.w / 2 + 0.15, 0, 0.06, y0 - 0.02, y1 + 0.15, C.lintel);
    B.decal(F, s - G.w / 2, s + G.w / 2, 0.07, y0, y1, 'garage');
  }
}

/**
 * Builds the block, its garage wing and its annex into `scene`. Returns { group, colliders } (none of its own: the
 * player's walls are the outlines registered above, the garage wing in them; the steps are low, the fence's rails
 * thin).
 */
export function buildBhfWest(scene) {
  const root = new THREE.Group();
  root.name = 'Bahnhofstrasse West';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'plaster', name: 'Bahnhofstrasse West' }), M = materials();
  const T = BHF_WEST.tower, cut = { a: T.a, b: T.b, s0: T.s0, s1: T.s1 };
  for (const p of BHF_WEST.parts) buildPart(B, p, p.id === 'north' ? [cut] : []);
  buildTower(B, buildGarage(B));
  buildAnnex(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('bhf-west', { group: root, colliders: [] });
}
