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
  ROOF_THICK, STYLE, WINDOW_SIZES, ZENTRUM_REST, bayScale, floorAt, footprints, onWall, outwardRing, partFloorsTop, partWalls, pointInRing,
  sideWall, storeyOf, stretch, wallFrame, wallLayout
} from './zentrum-rest-data.js';

export { ZENTRUM_REST };

// The last generic houses of Davos Platz's quarters off the Promenade rebuilt by hand (js/zentrum-rest-data.js): on the
// Kurgartenstrasse, the Guggerbachstrasse, the Talstrasse, the Scalettastrasse and the Mattastrasse, standing in for
// their swissBUILDINGS3D volumes, which the streamed tiles drew as white boxes with one grid of windows. Each house on its
// surveyed volumes in its own render (cream, white, ochre, pale pink, light grey, beige), its windows' size, frames and
// rhythm (white-framed, tall in dark frames, between shutters, in sgraffito surrounds, wide in dark frames), its
// balconies (timber, concrete, glass, rails), its stair towers, quoins, shop fronts and roofs with their fascias. On a
// slope the windows start over the highest ground along each wall, a closed plinth under them; on the low side the
// floors under the ground floor get their windows too. All of them share one set of materials, each house told apart by
// its vertex colours and its windows' style carried in aHalf, so the quarter costs five draws: the walls, the roofs, the
// trim (one vertex-coloured mesh: balconies, fascias, doors, canopies, towers, quoins, mullions, garage doors), the glass
// (balustrades, shop fronts) and the lettering of Salzgeber's showroom.

for (const h of ZENTRUM_REST.houses) excludeBuildings(h.exclude);
// (the player's walls on the surveyed outlines, not on OSM's: js/landmarks.js; the houses without an OSM id return
// their walls as colliders)
for (const [osm, rings] of footprints()) SURVEYED_FOOTPRINTS.set(osm, rings);

const G = ZENTRUM_REST.grid;
// v of a wall: metres up its house's floors' grid scaled to G.storey, from three storeys under the ground floor (the
// floors on a slope's low side); closed walls carry v − CLOSED (no window on either profile)
const UP = 3 * G.storey, CLOSED = 1000;
// aHalf carries the window style: style · STYLE_STEP + the wall's half length in the grid's metres
const STYLE_STEP = 1000;

// The windows of each style (their measures in js/zentrum-rest-data.js WINDOW_SIZES): the frame's colour; `bars`: a post
// and a transom; `shutters`: a shutter each side; `surround`: a light band round the window (the sgraffito house)
export const WINDOW_STYLES = [
  { frame: [0.55, 0.55, 0.53] }, // block: the 1960s–70s houses, white frames
  { frame: [0.07, 0.075, 0.08] }, // modern: wide, dark frames
  { frame: [0.2, 0.09, 0.035], bars: true }, // chalet: timber frames
  { frame: [0.55, 0.55, 0.52], bars: true, shutters: true }, // shutters
  { frame: [0.6, 0.6, 0.58], bars: true, surround: 0.2 }, // framed: white surrounds
  { frame: [0.1, 0.1, 0.105], bars: true }, // tall: the old house's windows in dark frames
  { frame: [0.3, 0.3, 0.3] } // small: the garages' high windows
].map((s, k) => ({ ...WINDOW_SIZES[k], ...s }));
const SHUTTER = [0.035, 0.085, 0.05], SURROUND = [0.62, 0.62, 0.6];

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.27, 0.265, 0.255], 0.92);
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
  const wHalf = pick('half'), lo = pick('lo'), hi = pick('hi'), bars = pick('bars'), shutters = pick('shutters'), surround = pick('surround');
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
  const ring = rect(wHalf.add(surround), lo.sub(surround), hi.add(surround)).mul(open).mul(step(0.01, surround)).mul(near);
  const cross = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(lo.add(hi.sub(lo).mul(0.62)))))).mul(bars).mul(near);
  const shutter = rect(wHalf.add(0.5), lo, hi).sub(rect(wHalf.add(0.05), lo.sub(0.1), hi.add(0.1))).max(0).mul(shutters).mul(open);
  const slats = smoothstep(0.35, 0.5, abs(fract(fv.div(0.09)).sub(0.5))).mul(fine).mul(0.35);
  // the render: the house's colour (its vertices), weathered
  const colour = attribute('color', 'vec3');
  const wall = colour.mul(mix(float(0.93), float(1.04), worldNoise(0.3)));
  // roller blinds drawn in some windows
  const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
  const drawn = step(0.55, id).mul(mix(float(0.3), float(1), step(0.85, id)));
  const blind = step(hi.sub(0.07).sub(drawn.mul(hi.sub(lo).sub(0.14))), sunk.v).mul(pane).mul(near);
  const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.08, 0.1, 0.115), worldNoise(0.07));
  let c = mix(wall, vec3(...SURROUND), ring);
  c = mix(c, colour.mul(0.82), sill);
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
  m.emissiveNode = litWindow(bay, storey.add(half.mul(3.7)), 29, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.72, 0.42], [0.85, 0.9, 1.0], 0.85) })
    .mul(shiny.add(blind.mul(0.35))).mul(glow.mul(1.05));
  sunk.mirror(m, shiny, id);
  M.walls = m;
  return M;
}

// --- The lettering: one canvas atlas -----------------------------------------------------------------------------------
function atlasTexture() {
  const { size, cells } = ZENTRUM_REST.atlas;
  const { canvas, g, cell } = atlasCanvas(size, cells);
  cell('salzgeber', (w, h) => {
    // (white sans letters on the red-brown fascia, as on the photograph of 2013)
    g.fillStyle = '#5a1a10'; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f2ede6';
    g.font = 'bold 54px Helvetica, Arial, sans-serif';
    g.fillText('salzgeber.ch   Metallbau   Sonnenschutz', w / 2, h / 2 + 2, w - 40);
  });
  cell('salzgeberSign', (w, h) => {
    g.fillStyle = '#c0281c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f2ede6'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
    g.font = 'bold 84px Helvetica, Arial, sans-serif';
    g.fillText('salzgeber', w / 2, h / 2 + 4, w - 50);
  });
  return canvasTexture(canvas);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
const STEP = [0.34, 0.335, 0.32], DOOR = [0.07, 0.06, 0.05], DOOR_GLASS = [0.05, 0.06, 0.065], RAIL = [0.13, 0.135, 0.14];
const MULLION = [0.12, 0.12, 0.125];

/** A part's walls with their layout over the ground (js/zentrum-rest-data.js wallLayout), the buried ones left out */
function laidWalls(h, part) {
  const shop = [h.shopfront, h.shopfront2].filter((S) => S && (S.part || 0) === h.parts.indexOf(part));
  const fronts = shop.map((S) => sideWall(h, S.side, S.part || 0, S.near));
  return partWalls(part).map((F) => {
    const closedBelow = fronts.includes(F) ? h.foot + storeyOf(h) : -Infinity;
    return { F, L: wallLayout(h, part, F, groundHeight, closedBelow) };
  }).filter(({ L }) => L.lo < part.top - 0.3);
}

// A part's walls: the plinth under its windows, the floors, the closed band (or the house's band colour) under the roof
function buildWalls(B, h, part) {
  const kv = G.storey / storeyOf(h), ku = bayScale(h), style = h.style * STYLE_STEP;
  const eave = part.top - ROOF_THICK;
  for (const { F, L } of laidWalls(h, part)) {
    const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
    const windows = F.len >= 2.4, mid = F.len / 2;
    const u = (s) => (s - mid) * ku;
    // a band of the wall from s0 to s1, y0 to y1, open (its windows) or closed
    const band = (s0, s1, y0, y1, colour, open) => {
      if (y1 - y0 < 0.02 || s1 - s0 < 0.02) return;
      const v = (y) => (y - h.foot) * kv + UP - (open ? 0 : CLOSED);
      B.quad('walls', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[u(s0), v(y0)], [u(s1), v(y0)], [u(s1), v(y1)], [u(s0), v(y1)]],
        { half: style + (open && windows ? mid * ku : 0), colour });
    };
    const top = Math.min(L.top, eave), g1 = h.foot + storeyOf(h);
    // (each piece: the plinth under its windows, the floors; the ground floor in its own colour where the house has one)
    for (const piece of L.pieces) {
      const open = Math.min(piece.open, top);
      band(piece.s0, piece.s1, L.base, open, h.plinth, false);
      if (h.ground && open < g1 - 0.05) {
        band(piece.s0, piece.s1, open, Math.min(top, g1), h.ground, true);
        band(piece.s0, piece.s1, Math.min(top, g1), top, h.wall, true);
      } else band(piece.s0, piece.s1, open, top, h.wall, true);
    }
    band(0, F.len, top, eave, h.band || h.wall, false);
  }
}

// Triangles of an outline facing down at `y` (a soffit under the eaves)
function ceiling(B, ring, y, colour) {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const p = [ring[i], ring[j], ring[k]].map((q) => [q[0], y, q[1]]);
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    const t = up ? [p[0], p[2], p[1]] : p;
    B.tri('trim', t[0], t[1], t[2], undefined, { colour });
  }
}

// A flat roof: its top over the eaves' outline, the fascia round it, the soffit under the overhang (or a coping on the
// wall where there is none); `depth` the fascia's (the showroom's deep one carries the name)
function buildFlatRoof(B, h, part) {
  const ring = outwardRing(part.roof || part.ring), over = !!part.roof, y = part.top;
  const depth = h.fasciaDepth && !part.up ? h.fasciaDepth : ROOF_THICK;
  flatRoof(B, ring, y);
  const lift = over ? 0 : 0.08, out = over ? 0 : 0.07;
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 0.05) continue;
    const P = (s, yy, o = out) => { const [x, z] = onWall(F, s, o); return [x, yy, z]; };
    const e = over ? 0 : out;
    B.quad('trim', P(-e, y - depth), P(F.len + e, y - depth), P(F.len + e, y + lift), P(-e, y + lift), undefined, { colour: h.fascia });
    if (!over) B.quad('trim', P(-e, y + lift), P(F.len + e, y + lift), P(F.len, y + lift, -0.12), P(0, y + lift, -0.12), undefined, { colour: h.fascia });
  }
  if (over) ceiling(B, ring, y - ROOF_THICK, h.fascia.map((c) => Math.min(0.6, c * 1.6 + 0.04)));
}

// The stair towers over the roof: a box inside the nearest wall, its cap dark
function buildTowers(B, h) {
  const part = h.parts[0];
  for (const T of h.towers || []) {
    let best = null;
    for (const F of partWalls(part)) {
      const t = Math.max(0, Math.min(F.len, (T.near[0] - F.a[0]) * F.u[0] + (T.near[1] - F.a[1]) * F.u[1]));
      const [x, z] = onWall(F, t), d = Math.hypot(x - T.near[0], z - T.near[1]);
      if (!best || d < best.d) best = { F, t, d };
    }
    const { F, t } = best, y0 = part.top - 0.5, y1 = part.top + T.rise;
    const s0 = Math.max(0, Math.min(F.len - T.w, t - T.w / 2));
    B.box('trim', F, s0, s0 + T.w, -T.d, 0.02, y0, y1, h.wall);
    B.box('trim', F, s0 - 0.08, s0 + T.w + 0.08, -T.d - 0.08, 0.1, y1, y1 + 0.3, h.fascia);
    // (a small window on its face)
    B.box('trim', F, s0 + T.w / 2 - 0.35, s0 + T.w / 2 + 0.35, 0.02, 0.05, y0 + 0.6, y1 - 0.25, DOOR_GLASS);
  }
}

// The balconies: a slab and a parapet at each floor clear of the ground under it, up to the part's last floor
function buildBalconies(B, h) {
  for (const spec of h.balconies || []) {
    const part = h.parts[spec.part || 0], F = sideWall(h, spec.side, spec.part || 0, spec.near);
    if (!F) continue;
    const [s0, s1] = stretch(F, spec), o = spec.out, slab = spec.slab || spec.colour;
    const [gx, gz] = onWall(F, (s0 + s1) / 2, o / 2), g = Math.max(groundHeight(gx, gz), groundHeight(...onWall(F, s0, o)), groundHeight(...onWall(F, s1, o)));
    const floors = balconyFloors(h, part, spec, g);
    for (const k of floors) {
      const y = floorAt(h, k);
      B.box('trim', F, s0, s1, 0, o, y - 0.2, y, slab);
      if (spec.kind === 'solid') {
        B.box('trim', F, s0, s1, o - 0.12, o, y, y + 1.0, spec.colour);
        for (const e of [s0, s1 - 0.12]) B.box('trim', F, e, e + 0.12, 0, o - 0.12, y, y + 1.0, spec.colour);
        if (spec.flowers) {
          B.box('trim', F, s0 + 0.15, s1 - 0.15, o, o + 0.22, y + 0.75, y + 0.95, [0.035, 0.09, 0.025]);
          B.box('trim', F, s0 + 0.2, s1 - 0.2, o + 0.02, o + 0.26, y + 0.95, y + 1.12, [0.5, 0.035, 0.03]);
        }
      } else if (spec.kind === 'glass') {
        B.box('glass', F, s0 + 0.04, s1 - 0.04, o - 0.06, o - 0.03, y + 0.05, y + 1.0);
        for (const e of [s0 + 0.04, s1 - 0.07]) B.box('glass', F, e, e + 0.03, 0, o - 0.06, y + 0.05, y + 1.0);
        B.box('trim', F, s0, s1, o - 0.08, o, y + 1.0, y + 1.05, RAIL);
      } else if (spec.kind === 'timber') {
        // boards between a top and a bottom rail, geraniums on some
        B.box('trim', F, s0, s1, o - 0.06, o, y + 0.12, y + 0.95, spec.rail);
        B.box('trim', F, s0 - 0.03, s1 + 0.03, o - 0.1, o + 0.03, y + 0.95, y + 1.05, spec.rail);
        for (const e of [s0, s1 - 0.08]) B.box('trim', F, e, e + 0.08, 0, o - 0.06, y + 0.12, y + 1.0, spec.rail);
        if (spec.flowers) B.box('trim', F, s0 + 0.3, s1 - 0.3, o, o + 0.2, y + 0.95, y + 1.15, [0.5, 0.04, 0.035]);
      } else {
        // a metal rail: posts, a top and a bottom rail
        const n = Math.max(1, Math.round((s1 - s0) / 1.3));
        for (let i = 0; i <= n; i++) { const e = s0 + ((s1 - s0) * i) / n; B.box('trim', F, e - 0.03, e + 0.03, o - 0.06, o, y, y + 1.0, spec.rail); }
        B.box('trim', F, s0, s1, o - 0.07, o, y + 0.95, y + 1.02, spec.rail);
        B.box('trim', F, s0, s1, o - 0.05, o, y + 0.15, y + 0.2, spec.rail);
      }
    }
    // the white posts from the ground to the top slab (the nine-storey block)
    if (spec.posts && floors.length) {
      const yTop = floorAt(h, floors.at(-1)) + 1.0;
      for (let i = 0; i < spec.posts; i++) {
        const e = s0 + ((s1 - s0) * (i + 0.5)) / spec.posts;
        B.box('trim', F, e - 0.14, e + 0.14, o - 0.02, o + 0.26, g - 0.3, yTop, [0.6, 0.6, 0.58]);
      }
    }
  }
}

/** The floors a balcony runs on: from the first whose slab clears the ground under it by 2.3 m to the part's last but its
 *  top one (`ground`: the highest ground under the balcony) */
export function balconyFloors(h, part, spec, ground) {
  const out = [], top = Math.min(partFloorsTop(h, part), part.top - ROOF_THICK);
  for (let k = -3; k < 40; k++) {
    const y = floorAt(h, k);
    if (y + storeyOf(h) > top + 1e-6) break;
    if (y - 0.2 - ground > 2.3 && (k >= 1 || y > ground + 2.3)) out.push(k);
  }
  return spec.floors || out;
}

// The sgraffito quoins: grey blocks alternating long and short up both ends of the main block's longer walls
function buildQuoins(B, h) {
  if (!h.quoins) return;
  const part = h.parts[0];
  for (const { F, L } of laidWalls(h, part)) {
    if (F.len < 4) continue;
    const top = Math.min(L.top, part.top - ROOF_THICK);
    for (let y = L.open, i = 0; y + 0.55 <= top; y += 0.6, i++) {
      const w = i % 2 ? 0.45 : 0.8;
      B.box('trim', F, 0, w, 0, 0.03, y, y + 0.55, h.quoins);
      B.box('trim', F, F.len - w, F.len, 0, 0.03, y, y + 0.55, h.quoins);
    }
  }
}

// A shop front: the ground storey's glazing between mullions and a beam over it
function buildShopfront(B, h, S) {
  if (!S) return;
  const F = sideWall(h, S.side, S.part || 0, S.near);
  const [s0, s1] = stretch(F, S), s = storeyOf(h);
  let hi = -Infinity;
  for (let t = s0; t <= s1; t += 0.5) hi = Math.max(hi, groundHeight(...onWall(F, t, 0.6)));
  const y0 = Math.max(h.foot, hi) + 0.35, y1 = Math.min(h.foot + s - 0.35, h.parts[S.part || 0].top - ROOF_THICK - 0.3);
  if (y1 - y0 < 1.2) return;
  B.box('trim', F, s0 - 0.1, s1 + 0.1, 0, 0.08, y0 - 0.35, y0, [0.25, 0.25, 0.25]);
  B.box('glass', F, s0, s1, 0.02, 0.06, y0, y1);
  const n = Math.max(1, Math.round((s1 - s0) / 2.2));
  for (let i = 0; i <= n; i++) { const e = s0 + ((s1 - s0) * i) / n; B.box('trim', F, e - 0.06, e + 0.06, 0, 0.1, y0, y1, MULLION); }
  B.box('trim', F, s0 - 0.1, s1 + 0.1, 0, 0.14, y1, y1 + 0.3, MULLION);
}

// The garages' doors along the exposed wall of the garage block
function buildGarages(B, h) {
  const Gs = h.garages;
  if (!Gs) return;
  const F = sideWall(h, Gs.side), w = (F.len - 0.6) / Gs.n;
  for (let i = 0; i < Gs.n; i++) {
    const a = 0.3 + i * w + 0.25, b = 0.3 + (i + 1) * w - 0.25, g = groundHeight(...onWall(F, (a + b) / 2, 0.8));
    if (g + 2.4 > h.parts[0].top - ROOF_THICK) continue;
    B.box('trim', F, a, b, 0, 0.05, g - 0.2, g + 2.25, Gs.colour);
    // (the door's ribs)
    for (let y = g + 0.4; y < g + 2.2; y += 0.45) B.box('trim', F, a + 0.05, b - 0.05, 0.05, 0.07, y, y + 0.05, [0.24, 0.25, 0.25]);
  }
}

// The terrace's railing round the deck's edges where it stands a metre over the ground
function buildRailing(B, h) {
  if (!h.railing) return;
  const part = h.parts[0], ring = outwardRing(part.roof || part.ring), y = part.top + 0.08;
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 1 || groundHeight(...onWall(F, F.len / 2, 0.5)) > part.top - 1.0) continue;
    const n = Math.max(1, Math.round(F.len / 1.4));
    for (let k = 0; k <= n; k++) { const e = (F.len * k) / n; B.box('trim', F, e - 0.03, e + 0.03, -0.12, -0.06, y, y + 1.0, h.railing); }
    B.box('trim', F, 0, F.len, -0.13, -0.05, y + 0.95, y + 1.02, h.railing);
  }
}

// The entrance: a door, a canopy over it, steps up from the ground where the floor lies a little over it; returns the
// steps' collider (or nothing)
function buildDoor(B, h) {
  const D = h.door;
  if (!D) return [];
  const F = sideWall(h, D.side, D.part || 0, D.near), m = D.at * F.len;
  const [gx, gz] = onWall(F, m, 1.2), g = groundHeight(gx, gz);
  // (a floor more than a few steps over the ground there: the door into the plinth, at the ground)
  const y0 = h.foot - g > 0.65 ? g + 0.05 : Math.max(h.foot, g + 0.05);
  B.box('trim', F, m - 0.75, m + 0.75, 0, 0.05, y0, y0 + 2.35, [0.3, 0.3, 0.29]);
  B.box('trim', F, m - 0.62, m + 0.62, 0.05, 0.08, y0, y0 + 2.25, DOOR);
  B.box('trim', F, m - 0.5, m + 0.5, 0.08, 0.1, y0 + 0.9, y0 + 2.1, DOOR_GLASS);
  B.box('trim', F, m - 1.5, m + 1.5, 0, 1.5, y0 + 2.6, y0 + 2.78, D.canopy);
  if (y0 - g < 0.18) return [];
  B.box('trim', F, m - 1.1, m + 1.1, 0, 1.1, g - 0.4, y0, STEP);
  return [obb(F, m, 0.55, 1.1, 0.55, g - 0.4, y0)];
}

// An oriented box collider in a wall's frame: centred `s` along it and `o` out of it, half sizes hx along, hz across
function obb(F, s, o, hx, hz, y0, y1) {
  const [cx, cz] = onWall(F, s, o), cs = F.u[0], sn = -F.u[1];
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/** The walls of a house without an OSM id, as the player's colliders: those standing a metre over the ground */
export function ownWallColliders(h) {
  const out = [];
  for (const part of h.parts) {
    if (part.up) continue;
    for (const F of partWalls(part)) {
      if (F.len < 0.3) continue;
      let lo = Infinity;
      for (let t = 0; t <= F.len; t += Math.max(0.5, F.len / 8)) lo = Math.min(lo, groundHeight(...onWall(F, t, 0.3)));
      if (part.top - lo < 1.0) continue;
      out.push(obb(F, F.len / 2, -0.22, F.len / 2, 0.22, lo - 0.5, part.top));
    }
  }
  return out;
}

// The name and the sign of Salzgeber's showroom
function buildLettering(B, h) {
  if (h.lettering) {
    const N = h.lettering, part = h.parts[N.part || 0], F = sideWall(h, N.side, N.part || 0);
    const [s0, s1] = stretch(F, N), d = h.fasciaDepth || ROOF_THICK;
    B.decal(F, s0, s1, 0.1, part.top - d + 0.12, part.top - 0.1, N.key);
  }
  if (h.sign) {
    const S = h.sign, F = sideWall(h, S.side, S.part || 0), s = S.at * F.len, y = h.foot + storeyOf(h) - 1.4;
    B.box('trim', F, s - S.w / 2 - 0.05, s + S.w / 2 + 0.05, 0.06, 0.14, y - 0.05, y + S.w / 4 + 0.05, [0.3, 0.06, 0.04]);
    B.decal(F, s - S.w / 2, s + S.w / 2, 0.16, y, y + S.w / 4, S.key);
  }
}

/** The places the decals take on their walls (for the tests): [{ F, s0, s1, y0, y1, key }] */
export function decalPlaces() {
  const out = [];
  for (const h of ZENTRUM_REST.houses) {
    if (h.lettering) {
      const N = h.lettering, part = h.parts[N.part || 0], F = sideWall(h, N.side, N.part || 0), [s0, s1] = stretch(F, N), d = h.fasciaDepth || ROOF_THICK;
      out.push({ h, F, s0, s1, y0: part.top - d + 0.12, y1: part.top - 0.1, key: N.key });
    }
    if (h.sign) {
      const S = h.sign, F = sideWall(h, S.side, S.part || 0), s = S.at * F.len, y = h.foot + storeyOf(h) - 1.4;
      out.push({ h, F, s0: s - S.w / 2, s1: s + S.w / 2, y0: y, y1: y + S.w / 4, key: S.key });
    }
  }
  return out;
}

/**
 * Builds the quarter's houses into `scene`. Returns { group, colliders }: the walls' colliders of the houses with an OSM
 * id stand on the registered outlines (js/buildings.js); the colliders here are the entrance steps standing before them
 * and the walls of the garages and the deck, which OpenStreetMap does not have.
 */
export function buildZentrumRest(scene) {
  const root = new THREE.Group();
  root.name = 'Zentrum rest';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const { size, cells } = ZENTRUM_REST.atlas;
  const B = new Builder({ atlas: cells, atlasSize: size, walls: 'walls', name: 'Zentrum rest' });
  const colliders = [];
  for (const h of ZENTRUM_REST.houses) {
    for (const part of h.parts) { buildWalls(B, h, part); buildFlatRoof(B, h, part); }
    buildTowers(B, h);
    buildBalconies(B, h);
    buildQuoins(B, h);
    buildShopfront(B, h, h.shopfront);
    buildShopfront(B, h, h.shopfront2);
    buildGarages(B, h);
    buildRailing(B, h);
    buildLettering(B, h);
    colliders.push(...buildDoor(B, h));
    if (!h.osm) colliders.push(...ownWallColliders(h));
  }
  const M = materials();
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('zentrum-rest', { group: root, colliders });
}

export { STYLE, pointInRing };
