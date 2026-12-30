import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  FLUEELASTRASSE, STYLE, floorAt, floorsTop, footprints, onWall, outwardRing, roofEdges, roofY, sideWall, stretch, wallFrame, wallTop, walls
} from './flueelastrasse-data.js';

export { FLUEELASTRASSE };

// The apartment houses along the Flüelastrasse rebuilt by hand (js/flueelastrasse-data.js), standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as white boxes with one grid of windows: each house on its
// surveyed outline (the new block on OpenStreetMap's) in its own render, its windows' size, frames and rhythm, its
// balconies (concrete parapets, timber, glass), its roof (flat roofs with their eaves and fascias, the two chalets'
// pitched roofs with timber soffits). All of them share one set of materials, each house told apart by its vertex
// colours and its windows' style and grid carried in uv and aHalf, so the street costs seven draws: the walls, the flat
// roofs, the slate and the tiles of the pitched roofs, the trim (one vertex-coloured mesh: balconies, fascias, soffits,
// doors, canopies), the glass (balustrades, winter gardens) and the lettering of "Am Flüelabach".

for (const h of FLUEELASTRASSE.houses) excludeBuildings(h.exclude);
// (the player's walls on the surveyed outlines, not on OSM's: js/landmarks.js)
for (const [osm, rings] of footprints()) SURVEYED_FOOTPRINTS.set(osm, rings);

const G = FLUEELASTRASSE.grid;
// v of a closed wall: v − CLOSED (no window on either profile)
const CLOSED = 1000;
// aHalf carries the window style: style · STYLE_STEP + the wall's half length in the grid's metres
const STYLE_STEP = 1000;

// The windows of each style in the grid's metres (u from a bay's middle, v up from a storey's foot): the half width, the
// sill and the lintel, the frame's colour; `shutters`: a shutter each side; `bars`: a post and a transom
export const WINDOW_STYLES = [
  { half: 0.6, lo: 0.85, hi: 2.3, frame: [0.55, 0.55, 0.53] }, // block: the 1960s–70s houses, white frames
  { half: 0.78, lo: 0.25, hi: 2.6, frame: [0.07, 0.075, 0.08] }, // modern: tall, dark frames
  { half: 0.52, lo: 0.9, hi: 2.2, frame: [0.2, 0.09, 0.035], bars: true }, // chalet: timber frames
  { half: 0.46, lo: 0.9, hi: 2.15, frame: [0.55, 0.55, 0.52], bars: true, shutters: true }, // shutters
  { half: 0.58, lo: 0.85, hi: 2.25, frame: [0.58, 0.58, 0.56] } // cladding: white frames in grey boards
];
const SHUTTER = [0.035, 0.085, 0.05];

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.27, 0.265, 0.255], 0.92);
  M.slate = SIMPLE_SKINS.snowRoof([0.09, 0.09, 0.1], 0.75);
  M.tiles = SIMPLE_SKINS.snowRoof([0.23, 0.075, 0.045], 0.8);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  M.glass = SIMPLE_SKINS.glow([0.1, 0.15, 0.145], 0.08, 0.6, [1.0, 0.82, 0.6], 0.12);
  const W = WINDOW_STYLES[0];
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the house's colour from its vertices, a lit band per floor at night, js/landmark-buildings.js
    // SIMPLE_SKINS)
    M.walls = SIMPLE_SKINS.windowed([1, 1, 1], G.storey, W.lo / G.storey, W.hi / G.storey, 0.9, 0.4, { bay: G.bay, half: W.half });
    M.walls.vertexColors = true;
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(120, 380), fine = fade(8, 28);
  const glow = nightGlow();
  const A = attribute('aHalf', 'float');
  const style = floor(A.div(STYLE_STEP).add(0.001));
  const half = A.sub(style.mul(STYLE_STEP));
  const is = (k) => step(k - 0.5, style).mul(step(style, k + 0.5));
  // a value per style (numbers, or [r, g, b]), as a node
  const pick = (key, d = 0) => WINDOW_STYLES.reduce((n, s, k) => n.add(is(k).mul(s[key] === undefined ? d : typeof s[key] === 'boolean' ? Number(s[key]) : s[key])), float(0));
  const pickC = (key) => WINDOW_STYLES.reduce((n, s, k) => n.add(vec3(...s[key]).mul(is(k))), vec3(0, 0, 0));
  const wHalf = pick('half'), lo = pick('lo'), hi = pick('hi'), bars = pick('bars'), shutters = pick('shutters');
  const bay = floor(U.div(G.bay).add(0.5)), bu = U.sub(bay.mul(G.bay));
  const storey = floor(V.div(G.storey)), fv = V.sub(storey.mul(G.storey));
  const open = step(abs(bay.mul(G.bay)).add(wHalf).add(shutters.mul(0.5)).add(0.4), half).mul(step(0, V));
  // a soft rectangle in the bay (its measures nodes: no plain-number maths on them)
  const rect = (hw, y0, y1, e = 0.012) => smoothstep(hw.add(e), hw.sub(e), abs(bu)).mul(smoothstep(y0.sub(e), y0.add(e), fv)).mul(smoothstep(y1.add(e), y1.sub(e), fv));
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: wHalf, lo: lo, hi: hi, sill: { half: wHalf.add(0.07), lo: lo.sub(0.08), hi: lo } });
  const win = sunk.win;
  const pane = sunk.rect(wHalf.sub(0.07), lo.add(0.07), hi.sub(0.07)).mul(open);
  const sill = sunk.flat(rect(wHalf.add(0.07), lo.sub(0.08), lo).mul(open).mul(near));
  const cross = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(lo.add(hi.sub(lo).mul(0.62)))))).mul(bars).mul(near);
  const shutter = rect(wHalf.add(0.5), lo, hi).sub(rect(wHalf.add(0.05), lo.sub(0.1), hi.add(0.1))).max(0).mul(shutters).mul(open);
  const slats = smoothstep(0.35, 0.5, abs(fract(fv.div(0.09)).sub(0.5))).mul(fine).mul(0.35);
  // the render: the house's colour (its vertices), weathered; grooves of the boards on the clad house
  const colour = attribute('color', 'vec3');
  const grooves = smoothstep(0.03, 0.0, abs(fract(V.div(0.3)).sub(0.5)).sub(0.47)).mul(is(STYLE.cladding)).mul(fine).mul(0.18);
  const wall = colour.mul(mix(float(0.93), float(1.04), worldNoise(0.3))).mul(float(1).sub(grooves));
  // roller blinds drawn in some windows
  const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
  const drawn = step(0.55, id).mul(mix(float(0.3), float(1), step(0.85, id)));
  const blind = step(hi.sub(0.07).sub(drawn.mul(hi.sub(lo).sub(0.14))), sunk.v).mul(pane).mul(near);
  const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.08, 0.1, 0.115), worldNoise(0.07));
  let c = mix(wall, colour.mul(0.82), sill);
  c = mix(c, vec3(...SHUTTER).mul(float(1).sub(slats)), shutter);
  c = mix(c, pickC('frame'), win);
  c = mix(c, glassC, pane.mul(float(1).sub(cross)));
  c = mix(c, vec3(0.42, 0.42, 0.4), blind);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  sunk.finish(m, c, colour.mul(0.82));
  const shiny = pane.mul(float(1).sub(blind)).mul(float(1).sub(cross));
  m.roughnessNode = mix(float(0.9), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  // (flats: lit in the evening here and there, fewer towards midnight)
  m.emissiveNode = litWindow(bay, storey.add(half.mul(3.7)), 23, { share: 0.42, late: 0.1, tone: twoTones([1.0, 0.72, 0.42], [0.85, 0.9, 1.0], 0.85) })
    .mul(shiny.add(blind.mul(0.35))).mul(glow.mul(1.05));
  sunk.mirror(m, shiny, id);
  M.walls = m;
  return M;
}

// --- The lettering: one canvas atlas -----------------------------------------------------------------------------------
function atlasTexture() {
  const { size, cells } = FLUEELASTRASSE.atlas;
  const { canvas, g, cell } = atlasCanvas(size, cells);
  cell('flueelabach', (w, h) => {
    // (grey-brown italic letters on the ochre band, as on the photograph)
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4a3a24';
    g.font = 'italic bold 74px Georgia, "Times New Roman", serif';
    g.fillText('Am Flüelabach', w / 2, h / 2 + 4, w - 20);
  });
  return canvasTexture(canvas);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
const STEP = [0.34, 0.335, 0.32], DOOR = [0.07, 0.06, 0.05], DOOR_GLASS = [0.05, 0.06, 0.065], RAIL = [0.13, 0.135, 0.14];

/** The lowest and the highest ground along a house's walls */
function groundRange(h) {
  let lo = Infinity, hi = -Infinity;
  for (const F of walls(h)) for (let s = 0; s <= F.len + 1e-6; s += Math.max(0.5, F.len / 8)) {
    const [x, z] = onWall(F, Math.min(s, F.len), 0.3), y = groundHeight(x, z);
    lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  return { lo, hi };
}

// A house's walls: the plinth under its ground floor, the floors with their windows, the closed band or gable over them
function buildWalls(B, h, base) {
  const ku = G.bay / h.bay, kv = G.storey / h.storey, top = floorsTop(h), style = h.style * STYLE_STEP;
  for (const F of walls(h)) {
    const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
    const tops = wallTop(h, F), eave = Math.min(...tops.map((t) => t[1]));
    const windows = F.len >= 2.4, mid = F.len / 2;
    const u = (s) => (s - mid) * ku;
    // a band of the wall from y0 to y1, open (its windows) or closed
    const band = (y0, y1, colour, open) => {
      if (y1 - y0 < 0.02) return;
      const v = (y) => (y - h.foot) * kv - (open ? 0 : CLOSED);
      B.quad('walls', P(0, y0), P(F.len, y0), P(F.len, y1), P(0, y1), [[u(0), v(y0)], [u(F.len), v(y0)], [u(F.len), v(y1)], [u(0), v(y1)]],
        { half: style + (open && windows ? mid * ku : 0), colour });
    };
    band(base, h.foot, h.plinth, false);
    if (h.ground) { band(h.foot, h.foot + h.storey, h.ground, true); band(h.foot + h.storey, top, h.wall, true); } else band(h.foot, top, h.wall, true);
    band(top, eave, h.wall, false);
    // over the eaves' level: the gable (strips between the roof's breaks), closed
    const gable = h.gable || h.wall;
    for (let i = 0; i + 1 < tops.length; i++) {
      const [s0, y0] = tops[i], [s1, y1] = tops[i + 1];
      const v = (y) => (y - h.foot) * kv - CLOSED;
      const uvs = (s, y) => [u(s), v(y)];
      const opt = { half: style, colour: gable };
      if (y0 - eave < 0.02 && y1 - eave < 0.02) continue;
      if (y0 - eave < 0.02) B.tri('walls', P(s0, eave), P(s1, eave), P(s1, y1), [uvs(s0, eave), uvs(s1, eave), uvs(s1, y1)], opt);
      else if (y1 - eave < 0.02) B.tri('walls', P(s0, eave), P(s1, eave), P(s0, y0), [uvs(s0, eave), uvs(s1, eave), uvs(s0, y0)], opt);
      else B.quad('walls', P(s0, eave), P(s1, eave), P(s1, y1), P(s0, y0), [uvs(s0, eave), uvs(s1, eave), uvs(s1, y1), uvs(s0, y0)], opt);
    }
  }
}

// Triangles of an outline facing down at `y(q)` (a soffit under the eaves)
function ceiling(B, ring, y, colour) {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const p = [ring[i], ring[j], ring[k]].map((q) => [q[0], y(q), q[1]]);
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    const t = up ? [p[0], p[2], p[1]] : p;
    B.tri('trim', t[0], t[1], t[2], undefined, { colour });
  }
}

// A flat roof: its top over the eaves' outline, the fascia round it, the soffit under the overhang (or a coping on the
// wall where there is none)
function buildFlatRoof(B, h) {
  const R = h.roof, ring = outwardRing(R.ring || h.ring), over = !!R.ring;
  const y = (q) => roofY(h, q[0], q[1]);
  flatRoof(B, ring, y);
  const lift = over ? 0 : 0.08, out = over ? 0 : 0.07;
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 0.05) continue;
    const P = (s, yy, o = out) => { const [x, z] = onWall(F, s, o); return [x, yy, z]; };
    const ya = y(ring[i]), yb = y(ring[(i + 1) % ring.length]);
    const e = over ? 0 : out;
    B.quad('trim', P(-e, ya - R.thick), P(F.len + e, yb - R.thick), P(F.len + e, yb + lift), P(-e, ya + lift), undefined, { colour: R.fascia });
    if (!over) {
      // (the coping's top, back to the roof)
      B.quad('trim', P(-e, ya + lift), P(F.len + e, yb + lift), P(F.len, yb + lift, -0.12), P(0, ya + lift, -0.12), undefined, { colour: R.fascia });
    }
  }
  if (over) ceiling(B, ring, (q) => y(q) - R.thick, R.fascia.map((c) => Math.min(0.6, c * 1.6 + 0.04)));
}

// A pitched roof: the surveyed triangles, their soffit under them, the fascia boards round their edges, a chimney
function buildPitchedRoof(B, h) {
  const R = h.roof;
  let cx = 0, cz = 0, n = 0;
  for (const t of R.tris) for (const p of t) { cx += p[0]; cz += p[2]; n++; }
  cx /= n; cz /= n;
  for (const t of R.tris) {
    const [a, b, c] = t;
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
    const q = up ? [a, b, c] : [a, c, b];
    B.tri(R.bucket, q[0], q[1], q[2], q.map((p) => [p[0], p[2]]));
    const d = q.map((p) => [p[0], p[1] - R.thick, p[2]]);
    B.tri('trim', d[0], d[2], d[1], undefined, { colour: R.soffit });
  }
  for (const [p, q] of roofEdges(R.tris)) {
    // (facing away from the roof's middle)
    const mx = (p[0] + q[0]) / 2 - cx, mz = (p[2] + q[2]) / 2 - cz;
    const nx = -(q[2] - p[2]), nz = q[0] - p[0];
    const [a, b] = nx * mx + nz * mz > 0 ? [p, q] : [q, p];
    if (Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.05) continue;
    B.quad('trim', [a[0], a[1] - R.thick, a[2]], [b[0], b[1] - R.thick, b[2]], [b[0], b[1] + 0.04, b[2]], [a[0], a[1] + 0.04, a[2]], undefined, { colour: R.soffit });
  }
  if (R.chimney) {
    const [x, z] = R.chimney, y0 = roofY(h, x, z) - 0.4;
    const F = { a: [x - 0.35, z - 0.3], u: [1, 0], n: [0, 1], len: 0.7 };
    B.box('trim', F, 0, 0.7, 0, 0.6, y0, y0 + 1.6, [0.34, 0.33, 0.32]);
    B.box('trim', F, -0.08, 0.78, -0.08, 0.68, y0 + 1.6, y0 + 1.72, [0.2, 0.2, 0.2]);
  }
}

// The balconies: a slab and a parapet at each floor over the ground (or the floors named)
function buildBalconies(B, h) {
  for (const spec of h.balconies || []) {
    const F = sideWall(h, spec.side, spec.near);
    const [s0, s1] = stretch(F, spec), o = spec.out;
    const floors = spec.floors || Array.from({ length: h.floors - 1 }, (_, k) => k + 1);
    for (const k of floors) {
      const y = floorAt(h, k);
      B.box('trim', F, s0, s1, 0, o, y - 0.2, y, spec.colour);
      if (spec.kind === 'solid') {
        B.box('trim', F, s0, s1, o - 0.12, o, y, y + 1.0, spec.colour);
        for (const s of [s0, s1 - 0.12]) B.box('trim', F, s, s + 0.12, 0, o - 0.12, y, y + 1.0, spec.colour);
        if (spec.flowers) {
          B.box('trim', F, s0 + 0.15, s1 - 0.15, o, o + 0.22, y + 0.75, y + 0.95, [0.035, 0.09, 0.025]);
          B.box('trim', F, s0 + 0.2, s1 - 0.2, o + 0.02, o + 0.26, y + 0.95, y + 1.12, [0.5, 0.035, 0.03]);
        }
      } else if (spec.kind === 'glass') {
        B.box('glass', F, s0 + 0.04, s1 - 0.04, o - 0.06, o - 0.03, y + 0.05, y + 1.0);
        for (const s of [s0 + 0.04, s1 - 0.07]) B.box('glass', F, s, s + 0.03, 0, o - 0.06, y + 0.05, y + 1.0);
        B.box('trim', F, s0, s1, o - 0.08, o, y + 1.0, y + 1.05, RAIL);
      } else if (spec.kind === 'timber') {
        // boards between a top and a bottom rail
        B.box('trim', F, s0, s1, o - 0.06, o, y + 0.12, y + 0.95, spec.rail);
        B.box('trim', F, s0 - 0.03, s1 + 0.03, o - 0.1, o + 0.03, y + 0.95, y + 1.05, spec.rail);
        for (const s of [s0, s1 - 0.08]) B.box('trim', F, s, s + 0.08, 0, o - 0.06, y + 0.12, y + 1.0, spec.rail);
      } else {
        // a metal rail: posts, a top and a bottom rail
        const n = Math.max(1, Math.round((s1 - s0) / 1.3));
        for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; B.box('trim', F, s - 0.03, s + 0.03, o - 0.06, o, y, y + 1.0, spec.rail); }
        B.box('trim', F, s0, s1, o - 0.07, o, y + 0.95, y + 1.02, spec.rail);
        B.box('trim', F, s0, s1, o - 0.05, o, y + 0.15, y + 0.2, spec.rail);
      }
    }
  }
}

// The clad house's winter gardens: a glass box on each floor over the ground at the north-west corner
function buildGardens(B, h) {
  const W = h.gardens;
  if (!W) return;
  const F = sideWall(h, W.side);
  for (let k = 1; k < h.floors; k++) {
    const y = floorAt(h, k);
    B.box('trim', F, W.from - 0.05, W.to + 0.05, 0, W.out + 0.05, y - 0.22, y, [0.5, 0.5, 0.49]);
    B.box('glass', F, W.from, W.to, 0, W.out, y, y + h.storey - 0.22);
    // (the frames: posts at the corners)
    for (const s of [W.from, W.to - 0.07]) B.box('trim', F, s, s + 0.07, W.out - 0.07, W.out + 0.01, y, y + h.storey - 0.22, [0.55, 0.55, 0.54]);
  }
  const y = floorsTop(h);
  B.box('trim', F, W.from - 0.05, W.to + 0.05, 0, W.out + 0.05, y - 0.22, y, [0.5, 0.5, 0.49]);
}

// The stair's band up the street front (brown panels between its landing windows)
function buildStair(B, h) {
  const S = h.stair;
  if (!S) return;
  const F = sideWall(h, S.side), m = S.at * F.len;
  B.box('trim', F, m - 0.95, m + 0.95, 0, 0.1, floorAt(h, 1) - 0.2, floorsTop(h) - 0.1, S.colour);
  for (let k = 1; k < h.floors; k++) {
    const y = floorAt(h, k) + h.storey * 0.5;
    B.box('trim', F, m - 0.55, m + 0.55, 0.1, 0.13, y - 0.05, y + 1.1, DOOR_GLASS);
    B.box('trim', F, m - 0.62, m + 0.62, 0.1, 0.12, y - 0.12, y - 0.05, [0.55, 0.55, 0.53]);
  }
}

// The entrance: a door, a canopy over it, steps up from the ground where the floor lies a little over it; returns the
// steps' collider (or nothing)
function buildDoor(B, h) {
  const D = h.door;
  if (!D) return [];
  const F = sideWall(h, D.side), m = D.at * F.len;
  const [gx, gz] = onWall(F, m, 1.2), g = groundHeight(gx, gz);
  // (a floor more than a few steps over the ground there: the door into the plinth, at the ground)
  const y0 = h.foot - g > 0.65 ? g + 0.05 : Math.max(h.foot, g + 0.05);
  B.box('trim', F, m - 0.75, m + 0.75, 0, 0.05, y0, y0 + 2.35, [0.3, 0.3, 0.29]);
  B.box('trim', F, m - 0.62, m + 0.62, 0.05, 0.08, y0, y0 + 2.25, DOOR);
  B.box('trim', F, m - 0.5, m + 0.5, 0.08, 0.1, y0 + 0.9, y0 + 2.1, DOOR_GLASS);
  B.box('trim', F, m - 1.5, m + 1.5, 0, 1.5, y0 + 2.6, y0 + 2.78, D.canopy);
  if (y0 - g < 0.18) return [];
  B.box('trim', F, m - 1.1, m + 1.1, 0, 1.1, g - 0.4, y0, STEP);
  // (the steps stand out of the house's outline: a box for the player)
  const [cx, cz] = onWall(F, m, 0.55), hx = 1.1, hz = 0.55, cs = F.u[0], sn = -F.u[1];
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return [{ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: g - 0.4, minY: g - 0.4, maxY: y0, obb: { cx, cz, hx, hz, cs, sn } }];
}

// The gable's attic window and the name on the wall
function buildDetails(B, h) {
  if (h.attic) {
    const A = h.attic, F = sideWall(h, A.side), tops = wallTop(h, F);
    const peak = tops.reduce((p, q) => (q[1] > p[1] ? q : p));
    const y0 = floorsTop(h) + 0.9, s = peak[0];
    B.box('trim', F, s - A.w / 2, s + A.w / 2, 0, 0.06, y0, y0 + A.h, A.frame);
    B.box('trim', F, s - A.w / 2 + 0.1, s + A.w / 2 - 0.1, 0.06, 0.08, y0 + 0.1, y0 + A.h - 0.1, DOOR_GLASS);
  }
  if (h.lettering) {
    const N = h.lettering, F = sideWall(h, N.side), W = WINDOW_STYLES[h.style], k = h.storey / G.storey;
    // (in the band between the floor's lintels and the next floor's sills)
    const y0 = floorAt(h, N.floor) + W.hi * k + 0.08, y1 = floorAt(h, N.floor + 1) + W.lo * k - 0.08;
    const s0 = N.from * F.len;
    B.decal(F, s0, s0 + N.w, 0.03, y0, y1, N.key);
  }
}

/** The name's place on its wall (for the tests): { F, s0, s1, y0, y1 } */
export function namePlace(h) {
  const N = h.lettering, F = sideWall(h, N.side), W = WINDOW_STYLES[h.style], k = h.storey / G.storey;
  return { F, s0: N.from * F.len, s1: N.from * F.len + N.w, y0: floorAt(h, N.floor) + W.hi * k + 0.08, y1: floorAt(h, N.floor + 1) + W.lo * k - 0.08 };
}

/**
 * Builds the Flüelastrasse's houses into `scene`. Returns { group, colliders }: the walls' colliders stand on the
 * registered outlines (js/buildings.js); the colliders here are the entrance steps standing before them.
 */
export function buildFlueelastrasse(scene) {
  const root = new THREE.Group();
  root.name = 'Flüelastrasse';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const { size, cells } = FLUEELASTRASSE.atlas;
  const B = new Builder({ atlas: cells, atlasSize: size, walls: 'walls', name: 'Flüelastrasse' });
  const colliders = [];
  for (const h of FLUEELASTRASSE.houses) {
    const base = groundRange(h).lo - 1.2;
    buildWalls(B, h, base);
    if (h.roof.kind === 'flat') buildFlatRoof(B, h); else buildPitchedRoof(B, h);
    buildBalconies(B, h);
    buildGardens(B, h);
    buildStair(B, h);
    colliders.push(...buildDoor(B, h));
    buildDetails(B, h);
  }
  const M = materials();
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('flueelastrasse', { group: root, colliders });
}
