import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, hash, mix, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  EDELWEISS, bulgeEdge, eaveRing, flights, groundOutlines, mainRing, onWall, outwardRing, pointInRing, postStations, southFrame, upperRing, wallFrame
} from './edelweiss-data.js';

export { EDELWEISS };

// The Hotel Edelweiss rebuilt by hand (js/edelweiss-data.js), standing in for its three swissBUILDINGS3D volumes, which
// the streamed tiles drew as white blocks with the town houses' windows: the main block on its stone plinth, the raised
// ground floor's wide arched windows on the south front and the white entrance bay with its three round arches on stone
// columns, the name over the door, the curved balcony over it, the terrace and the double stair down to the car park;
// over the ground floor three floors of continuous balconies (light railings, slim posts, red awnings' boxes under the
// slabs, glazed screens at the east end) before a recessed cream wall with a balcony door in every bay; the flat roof's
// wide eave, the flag on it, the timber-clad box over the north wall; plain grey-beige walls with windows in white frames
// on the other sides (drawn by the wall's material from its uv: metres along the wall from its middle, metres up the
// floors' grid); the annexes on the back with their timber attic and timber box; the banners on poles before the front.
// Seven meshes: the walls, the timber, the stone, the roofs, the glass, the trim (one vertex-coloured mesh) and the
// lettering (one canvas atlas). The hotel's hanging sign (js/shops.js) gives way to its own lettering.

excludeBuildings(EDELWEISS.exclude);
SHOP_EXCLUSIONS.add(EDELWEISS.osm);
// (the player's walls on the surveyed outlines, not on OSM's, which stood up to 1.1 m off them: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(EDELWEISS.osm, groundOutlines());

const E = EDELWEISS, N = E.entrance;
const STOREY = E.storey, BAY = 2.9;
// v of a wall: metres up the floors' grid, a floor's top at every multiple of STOREY (the wall's `line` at 40 of them);
// closed walls carry v − CLOSED, the balcony doors' wall v + DOORS
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
const DOORS = 600 * STOREY;
// A window in its storey (m up from the floor's foot) and its half width; the balcony doors, a door per bay between posts
const WIN = { lo: 0.95, hi: 2.45, half: 0.5 };
const DOOR = { lo: 0.05, hi: 2.4, half: 0.55, bay: (southFrame().len - E.pier) / E.balconies.bays };
// The timber's windows: their own grid (a floor of TSTOREY, its top at the part's timberLine)
const TSTOREY = 2.9, TWIN = { lo: 0.8, hi: 1.9, half: 0.5, bay: 2.6 };
const TUP = 40 * TSTOREY;

// The walls' tints (linear; the vertex colour of the plaster's quads): the ground floor's cream, the recessed front's
// warmer cream, the grey-beige of the sides and the back
const CREAM = [0.56, 0.5, 0.38], FRONT = [0.56, 0.48, 0.32], GREIGE = [0.42, 0.39, 0.33];
const C = {
  white: [0.62, 0.62, 0.6], slab: [0.5, 0.5, 0.48], rail: [0.45, 0.47, 0.47], post: [0.5, 0.52, 0.52], awning: [0.26, 0.05, 0.04],
  screen: [0.25, 0.3, 0.32], stone: [0.27, 0.26, 0.24], wood: [0.2, 0.09, 0.03], pane: [0.03, 0.04, 0.05], frame: [0.6, 0.6, 0.58],
  gutter: [0.08, 0.08, 0.08], step: [0.42, 0.42, 0.4], pole: [0.55, 0.56, 0.57], panel: [0.03, 0.04, 0.07], timberEave: [0.16, 0.09, 0.04]
};

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.3, 0.3, 0.29], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.plaster = SIMPLE_SKINS.windowed([0.5, 0.45, 0.35], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: WIN.half });
    M.timber = SIMPLE_SKINS.windowed([0.3, 0.16, 0.07], TSTOREY, TWIN.lo / TSTOREY, TWIN.hi / TSTOREY, 0.85, 0.4, { bay: TWIN.bay, half: TWIN.half });
    M.stone = SIMPLE_SKINS.plain([0.22, 0.21, 0.2], 0.95);
    M.glass = SIMPLE_SKINS.glow([0.08, 0.1, 0.11], 0.15, 0.5, [1.0, 0.8, 0.55], 0.35);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(140, 420), fine = fade(8, 28);
  const glow = nightGlow();
  const warm = twoTones([1.0, 0.76, 0.48], [1.0, 0.88, 0.7], 0.7);
  // The plaster: a window in a white frame per bay and floor (two casements, a light sill); on the recessed front a
  // balcony door per bay between the posts; closed walls plain
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const half = attribute('aHalf', 'float'), tint = attribute('aTint', 'vec3');
    const closed = step(V, -1), door = step(DOORS / 2, V);
    const v = V.add(closed.mul(CLOSED)).sub(door.mul(DOORS));
    const bayW = mix(float(BAY), float(DOOR.bay), door), shift = door.mul(DOOR.bay / 2);
    const Us = U.add(shift);
    const bay = floor(Us.div(bayW).add(0.5)), bu = Us.sub(bay.mul(bayW));
    const storey = floor(v.div(STOREY)), fv = v.sub(storey.mul(STOREY));
    const wh = mix(float(WIN.half), float(DOOR.half), door), lo = mix(float(WIN.lo), float(DOOR.lo), door), hi = mix(float(WIN.hi), float(DOOR.hi), door);
    const open = step(abs(bay.mul(bayW).sub(shift)).add(wh).add(0.3), half).mul(float(1).sub(closed));
    // (the window's measures are nodes here, mixed between windows and doors: rectMask adds its edge with JS' +, so the
    // rectangle is made with the nodes' own add and sub; with rectMask the walls came out black)
    const e = 0.012;
    const rect = (hw, l, h) => smoothstep(hw.add(e), hw.sub(e), abs(bu)).mul(smoothstep(l.sub(e), l.add(e), fv)).mul(smoothstep(h.add(e), h.sub(e), fv));
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: wh, lo: lo, hi: hi, sill: { half: wh.add(0.07), lo: lo.sub(0.08), hi: lo } });
    const win = sunk.win;
    const post = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(hi.sub(0.5)))).mul(door.oneMinus()));
    const pane = sunk.rect(wh.sub(0.08), lo.add(0.08), hi.sub(0.08)).mul(float(1).sub(post.mul(near))).mul(open);
    const sill = sunk.flat(rect(wh.add(0.07), lo.sub(0.08), lo).mul(open).mul(near).mul(door.oneMinus()));
    const wall = tint.mul(mix(float(0.93), float(1.05), worldNoise(0.35)));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.55, id).mul(mix(float(0.3), float(0.9), step(0.85, id)));
    const blind = step(hi.sub(0.08).sub(drawn.mul(hi.sub(lo).sub(0.16))), sunk.v).mul(pane).mul(near);
    const glassC = mix(vec3(0.02, 0.028, 0.034), vec3(0.08, 0.1, 0.115), worldNoise(0.07));
    let c = mix(wall, vec3(...C.white), sill);
    c = mix(c, vec3(...C.frame), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.5, 0.47, 0.4), blind);
    sunk.finish(m, c, vec3(...C.white), float(1).mul(door.oneMinus()));
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 23, { share: 0.35, late: 0.1, tone: warm }).mul(pane).mul(mix(float(1), float(0.45), blind)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The timber: vertical larch boards, weathered, the windows in dark frames
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
    const half = attribute('aHalf', 'float');
    const closed = step(V, -1), v = V.add(closed.mul(CLOSED));
    const bay = floor(U.div(TWIN.bay).add(0.5)), bu = U.sub(bay.mul(TWIN.bay));
    const storey = floor(v.div(TSTOREY)), fv = v.sub(storey.mul(TSTOREY));
    const open = step(abs(bay.mul(TWIN.bay)).add(TWIN.half + 0.3), half).mul(float(1).sub(closed));
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: TWIN.half, lo: TWIN.lo, hi: TWIN.hi });
    const win = sunk.win;
    const pane = sunk.rect(TWIN.half - 0.07, TWIN.lo + 0.07, TWIN.hi - 0.07).mul(open);
    const board = floor(U.div(0.14));
    const joint = smoothstep(0.42, 0.48, abs(fract(U.div(0.14)).sub(0.5))).mul(fine);
    const grain = hash(board.mul(17.3)).mul(0.25).add(0.85).mul(mix(float(0.9), float(1.08), worldNoise(0.6)));
    let c = vec3(0.3, 0.16, 0.07).mul(grain).mul(float(1).sub(joint.mul(0.45)));
    c = mix(c, vec3(...C.timberEave), win);
    c = mix(c, mix(vec3(0.02, 0.028, 0.034), vec3(0.08, 0.1, 0.115), worldNoise(0.07)), pane);
    sunk.finish(m, c);
    m.roughnessNode = mix(float(0.85), float(0.12), pane);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(2.1)), 41, { share: 0.4, late: 0.12, tone: warm }).mul(pane).mul(glow);
    sunk.mirror(m, pane, bay);
    M.timber = m;
  }
  // The plinth's rubble: grey stones of two sizes, a little mottled, darker joints near by
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
    const big = worldNoise(2.2), small = worldNoise(6.5);
    const joint = smoothstep(0.47, 0.5, abs(big.sub(0.5)).add(abs(small.sub(0.5)).mul(0.4))).mul(fine);
    const c = mix(vec3(0.17, 0.165, 0.155), vec3(0.3, 0.29, 0.27), big.mul(0.7).add(small.mul(0.3)));
    m.colorNode = c.mul(float(1).sub(joint.mul(0.5)));
    M.stone = m;
  }
  // The arched windows' and the doors' glass: dark, now and then a curtain; lit here and there at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.6 });
    const cell = floor(positionWorld.x.div(3.6)).add(floor(positionWorld.z.div(3.6)).mul(7.1));
    const row = floor(positionWorld.y.div(3.0));
    const curtain = step(0.6, hash(cell.mul(3.7).add(row.mul(5.3))));
    m.colorNode = mix(mix(vec3(0.03, 0.04, 0.05), vec3(0.1, 0.12, 0.13), worldNoise(0.1)), vec3(0.45, 0.43, 0.38), curtain.mul(0.5));
    m.roughnessNode = mix(float(0.1), float(0.5), curtain);
    m.emissiveNode = litWindow(cell, row, 59, { share: 0.55, late: 0.2, tone: warm }).mul(glow.mul(0.9)).add(vec3(1.0, 0.8, 0.55).mul(glow.mul(0.08)));
    M.glass = m;
  }
  return M;
}

// --- The lettering, the railings, the banners and the flag: one canvas atlas ---------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  name: [0, 0, 512, 128],
  rail: [512, 0, 256, 128],
  flag: [768, 0, 128, 128],
  bannerY: [0, 128, 112, 384],
  bannerG: [112, 128, 112, 384]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // The name over the door: dark grey serif on the white wall
  cell('name', (w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#3a3a3a';
    g.font = '86px Georgia, "Times New Roman", serif';
    g.fillText('Edelweiss', w / 2, h / 2 + 4, w - 20);
  });
  // A railing's stretch: a top and a bottom bar, upright bars every 12 cm (2 m of rail over the cell's width)
  cell('rail', (w, h) => {
    g.fillStyle = '#c4c8c8';
    g.fillRect(0, 0, w, 7); g.fillRect(0, h - 9, w, 9);
    for (let x = 4; x < w; x += 16) g.fillRect(x, 0, 3, h);
  });
  cell('flag', (w, h) => {
    g.fillStyle = '#d5171c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.4, h * 0.19, w * 0.2, h * 0.62); g.fillRect(w * 0.19, h * 0.4, w * 0.62, h * 0.2);
  });
  // The banners: the hotel's name running up a yellow one and a grey one, a white star of a flower at the foot
  const banner = (bg, ink) => (w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h * 0.42); g.rotate(-Math.PI / 2);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
    g.font = 'bold 30px Helvetica, Arial, sans-serif';
    g.fillText('HOTEL EDELWEISS', 0, 0, h * 0.75);
    g.restore();
    g.fillStyle = '#ffffff';
    g.save(); g.translate(w / 2, h * 0.87);
    for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.ellipse(0, -14, 6, 14, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  };
  cell('bannerY', banner('#e2b33c', '#ffffff'));
  cell('bannerG', banner('#a9acaa', '#ffffff'));
  return canvasTexture(c);
}

// --- Geometry helpers --------------------------------------------------------------------------------------------------
const P3 = (F, s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A quad facing away from `centre` (a solid's middle) or along `toward` */
function facing(B, bucket, q, { centre = null, toward = null, colour = null, uvs } = {}) {
  const n = cross(sub(q[1], q[0]), sub(q[3], q[0]));
  const mid = q.reduce((m, p) => [m[0] + p[0] / 4, m[1] + p[1] / 4, m[2] + p[2] / 4], [0, 0, 0]);
  const want = toward ?? sub(mid, centre);
  const quad = dot(n, want) >= 0 ? q : [q[0], q[3], q[2], q[1]];
  B.quad(bucket, ...quad, uvs, { colour });
}
/** A beam from p0 to p1 (world points): `w` wide across, `h` high; into the trim */
function beam(B, p0, p1, w, h, colour) {
  const d = sub(p1, p0);
  let side = cross(d, [0, 1, 0]);
  const l = Math.hypot(...side);
  side = l < 1e-6 ? [1, 0, 0] : side.map((v) => v / l);
  let up = cross(side, d);
  const lu = Math.hypot(...up) || 1;
  up = up.map((v) => v / lu);
  const c = [];
  for (let i = 0; i < 8; i++) {
    const p = i & 1 ? p1 : p0, a = (i & 2 ? 0.5 : -0.5) * w, b = (i & 4 ? 0.5 : -0.5) * h;
    c.push([p[0] + side[0] * a + up[0] * b, p[1] + side[1] * a + up[1] * b, p[2] + side[2] * a + up[2] * b]);
  }
  const centre = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2];
  for (const f of [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]]) facing(B, 'trim', f.map((i) => c[i]), { centre, colour });
}
/** Triangles of a flat outline facing down at y (a soffit, a slab's underside) */
function flatUnder(B, ring, y, bucket, colour) {
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const p = [ring[i], ring[j], ring[k]].map((q) => [q[0], y, q[1]]);
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    const t = up ? [p[0], p[2], p[1]] : p;
    B.tri(bucket, t[0], t[1], t[2], [[0, 0], [1, 0], [0, 1]], { colour });
  }
}
/** The highest ground along a wall, half a metre out of it (from s0 to s1) */
function groundAlong(F, s0 = 0, s1 = F.len) {
  let hi = -Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 2));
  for (let i = 0; i <= n; i++) hi = Math.max(hi, groundHeight(...onWall(F, s0 + ((s1 - s0) * i) / n, 0.5)));
  return hi;
}
/** The lowest floor's foot of a grid (floors of `storey` m, a top at `line`) whose windows (from `lo` m up) clear `hi` */
function firstFloor(line, storey, lo, hi, min) {
  const foot = line - storey * Math.floor((line - Math.max(hi - lo, min)) / storey);
  return foot;
}

// A stretch of plaster from y0 to y1, s0 to s1 along F: its uv from the wall's reference middle (`ref`: { mid, half },
// so that the windows of a wall cut in pieces line up), v on the grid of `line` (`k`: storeys of STOREY / k m);
// `mode`: 'windows', 'closed' or 'doors'
function plaster(B, F, s0, s1, y0, y1, { line, k = 1, mode = 'windows', ref = null, tint = GREIGE }) {
  if (y1 - y0 < 0.01 || s1 - s0 < 0.01) return;
  const r = ref ?? { mid: (s0 + s1) / 2, half: (s1 - s0) / 2 };
  const off = mode === 'closed' ? -CLOSED : mode === 'doors' ? DOORS : 0;
  const v = (y) => (y - line) * k + UP + off;
  B.quad('plaster', P3(F, s0, y0), P3(F, s1, y0), P3(F, s1, y1), P3(F, s0, y1),
    [[s0 - r.mid, v(y0)], [s1 - r.mid, v(y0)], [s1 - r.mid, v(y1)], [s0 - r.mid, v(y1)]], { half: mode === 'closed' ? 0 : r.half, colour: tint });
}
function timber(B, F, y0, y1, line) {
  if (y1 - y0 < 0.01) return;
  const mid = F.len / 2, open = F.len >= 2.2;
  const v = (y) => y - line + TUP - (open ? 0 : CLOSED);
  B.quad('timber', P3(F, 0, y0), P3(F, F.len, y0), P3(F, F.len, y1), P3(F, 0, y1),
    [[-mid, v(y0)], [mid, v(y0)], [mid, v(y1)], [-mid, v(y1)]], { half: open ? mid : 0 });
}
function stone(B, F, s0, s1, y0, y1) {
  if (y1 - y0 < 0.01) return;
  B.quad('stone', P3(F, s0, y0), P3(F, s1, y0), P3(F, s1, y1), P3(F, s0, y1), [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
}

// The main block's walls a wall of the upper floors lies on (for its windows' columns): { mid, half } in F's s
function refFor(F) {
  const ring = outwardRing(mainRing());
  for (let i = 0; i < ring.length; i++) {
    const M = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (M.u[0] * F.u[0] + M.u[1] * F.u[1] < 0.999) continue;
    const dx = F.a[0] - M.a[0], dz = F.a[1] - M.a[1];
    if (Math.abs(dx * M.n[0] + dz * M.n[1]) > 0.15) continue;
    const mx = M.a[0] + M.u[0] * M.len / 2 - F.a[0], mz = M.a[1] + M.u[1] * M.len / 2 - F.a[1];
    return { mid: mx * F.u[0] + mz * F.u[1], half: M.len / 2 };
  }
  return null;
}

// --- The main block ----------------------------------------------------------------------------------------------------
function buildMain(B) {
  const S = southFrame();
  // The ground floor: the stone plinth up to its floor round the block, plaster over it (the south front closed: its
  // arched windows are glass of their own), its roof the first balconies' floor
  const lower = outwardRing(mainRing());
  for (let i = 0; i < lower.length; i++) {
    const F = wallFrame(lower[i], lower[(i + 1) % lower.length]);
    stone(B, F, 0, F.len, E.base, E.floor0);
    if (F.n[1] > 0.8) { plaster(B, F, 0, F.len, E.floor0, E.floor1, { line: E.ceiling, mode: 'closed', tint: CREAM }); continue; }
    const from = firstFloor(E.ceiling, STOREY, WIN.lo, groundAlong(F) + 0.25, E.floor0);
    plaster(B, F, 0, F.len, E.floor0, Math.min(from, E.floor1), { line: E.ceiling, mode: 'closed' });
    if (from < E.floor1) plaster(B, F, 0, F.len, from, E.floor1, { line: E.ceiling, ref: { mid: F.len / 2, half: F.len / 2 } });
  }
  flatRoof(B, lower, E.floor1);
  // the cornice over the ground floor's front
  B.box('trim', S, -0.05, S.len + 0.05, 0, 0.14, E.floor1 - 0.3, E.floor1, C.white, { top: 'roof' });
  // The upper floors: the recessed front with its balcony doors, the pier and the other walls with windows, a closed
  // band under the eave
  const upper = outwardRing(upperRing());
  for (let i = 0; i < upper.length; i++) {
    const F = wallFrame(upper[i], upper[(i + 1) % upper.length]);
    if (F.len < 0.05) continue;
    const ref = refFor(F);
    const front = F.n[1] > 0.8;
    if (front && F.len > 5) {
      plaster(B, F, 0, F.len, E.floor1, E.ceiling, { line: E.ceiling, mode: 'doors', tint: FRONT });
      plaster(B, F, 0, F.len, E.ceiling, E.eave.y0, { line: E.ceiling, mode: 'closed', tint: FRONT });
      continue;
    }
    if (!ref || F.len < 2.4) { plaster(B, F, 0, F.len, E.floor1, E.eave.y0, { line: E.ceiling, mode: 'closed', tint: front ? FRONT : GREIGE }); continue; }
    plaster(B, F, 0, F.len, E.floor1, E.ceiling, { line: E.ceiling, ref });
    plaster(B, F, 0, F.len, E.ceiling, E.eave.y0, { line: E.ceiling, mode: 'closed' });
  }
  // The eave: a white fascia round the roof, its soffit over the top floor's balconies, the roof
  const eave = outwardRing(eaveRing());
  for (let i = 0; i < eave.length; i++) {
    const a = eave[i], b = eave[(i + 1) % eave.length], F = wallFrame(a, b);
    facing(B, 'trim', [P3(F, 0, E.eave.y0), P3(F, F.len, E.eave.y0), P3(F, F.len, E.top), P3(F, 0, E.top)], { toward: [F.n[0], 0, F.n[1]], colour: C.white });
    B.box('trim', F, 0, F.len, -0.3, 0, E.top, E.top + 0.12, C.white, { top: 'roof' });
  }
  flatUnder(B, eave, E.eave.y0, 'trim', C.white);
  flatRoof(B, eave, E.top);
  // the solar panels on the roof, two rows each side of the timber box
  for (const [s0, s1] of [[1.5, 10.5], [24.5, 32.0]]) for (const o of [-4.5, -8.0]) B.box('trim', S, s0, s1, o - 1.6, o, E.top, E.top + 0.35, C.panel);
}

// The balconies on the south front: the slabs, the posts, the railings, the awnings' boxes, the screens at the east end
function buildBalconies(B) {
  const F = southFrame(), Bc = E.balconies, R = E.recess, posts = postStations(), end = F.len;
  for (const y of Bc.floors.slice(1)) {
    B.box('trim', F, E.pier, end, -R, 0.05, y - Bc.slab, y, C.slab, { top: 'roof' });
  }
  // the red awnings' boxes under each slab over a balcony and under the eave
  for (const y of [...Bc.floors.slice(1).map((y) => y - Bc.slab), E.eave.y0]) B.box('trim', F, E.pier, end, -0.32, -0.08, y - 0.24, y, C.awning);
  for (const s of posts) B.box('trim', F, s - 0.04, s + 0.04, -0.06, 0.04, E.floor1, E.eave.y0, C.post);
  // the railings, a decal per stretch between posts (the first floor's broken by the curved balcony over the entrance)
  for (const y of Bc.floors) {
    const stretches = [];
    for (let i = 0; i + 1 < posts.length; i++) stretches.push([posts[i], posts[i + 1]]);
    const cut = y === Bc.floors[0] ? stretches.flatMap(([a, b]) => {
      if (b <= N.s0 || a >= N.s1) return [[a, b]];
      return [[a, Math.min(b, N.s0)], [Math.max(a, N.s1), b]].filter(([p, q]) => q - p > 0.1);
    }) : stretches;
    for (const [a, b] of cut) {
      const n = Math.max(1, Math.round((b - a) / 2));
      for (let j = 0; j < n; j++) B.decal(F, a + ((b - a) * j) / n, a + ((b - a) * (j + 1)) / n, 0.03, y + 0.05, y + Bc.rail - 0.04, 'rail');
      B.box('trim', F, a, b, -0.02, 0.06, y + Bc.rail - 0.05, y + Bc.rail + 0.02, C.rail);
    }
    // the glazed screen closing the balcony at the east end
    B.box('trim', F, end - 0.06, end - 0.01, -R + 0.02, 0.02, y + 0.05, y + STOREY - Bc.slab - 0.05, C.screen);
  }
}

// An arched window on F (its middle at s, `w` wide): glass from the sill to the arch, a frame round it, two mullions and a
// transom at the spring; `round`: a half circle over it, else a segment up to `crown`
function archWindow(B, F, s, w, sill, spring, crown, o, frame, { mullions = 2, transom = true } = {}) {
  const hw = w / 2, rise = crown - spring;
  const R = (hw * hw + rise * rise) / (2 * rise), cy = crown - R;
  const a0 = Math.atan2(spring - cy, hw), n = 10;
  const arc = Array.from({ length: n + 1 }, (_, i) => { const t = a0 + ((Math.PI - 2 * a0) * i) / n; return [s + R * Math.cos(t), cy + R * Math.sin(t)]; });
  const outline = [[s - hw, sill], [s + hw, sill], ...arc];
  const toward = [F.n[0], 0, F.n[1]];
  const foot = P3(F, s, sill, o + 0.02);
  for (let i = 1; i + 1 < outline.length; i++) {
    const p = P3(F, outline[i][0], outline[i][1], o + 0.02), q = P3(F, outline[i + 1][0], outline[i + 1][1], o + 0.02);
    const nrm = cross(sub(p, foot), sub(q, foot));
    const [b, c] = dot(nrm, toward) >= 0 ? [p, q] : [q, p];
    B.tri('glass', foot, b, c, [[0, 0], [1, 0], [0, 1]]);
  }
  const t = 0.09, d0 = o, d1 = o + 0.1;
  const fb = (p, q) => beam(B, P3(F, p[0], p[1], (d0 + d1) / 2), P3(F, q[0], q[1], (d0 + d1) / 2), 0.1, t, frame);
  B.box('trim', F, s - hw - 0.08, s + hw + 0.08, o, o + 0.16, sill - 0.08, sill, C.white);
  B.box('trim', F, s - hw - t / 2, s - hw + t / 2, d0, d1, sill, spring, frame);
  B.box('trim', F, s + hw - t / 2, s + hw + t / 2, d0, d1, sill, spring, frame);
  for (let i = 0; i < n; i++) fb(arc[i], arc[i + 1]);
  // the mullions up to the arch, the transom at the spring
  for (let i = 1; i <= mullions; i++) {
    const ms = s - hw + (w * i) / (mullions + 1), dx = ms - s;
    const top = cy + Math.sqrt(Math.max(0, R * R - dx * dx));
    B.box('trim', F, ms - 0.03, ms + 0.03, d0, d1 - 0.02, sill, top, frame);
  }
  if (transom) B.box('trim', F, s - hw, s + hw, d0, d1 - 0.02, spring - 0.03, spring + 0.03, frame);
}

// The ground floor's south front: the arched windows, the entrance bay, the curved balcony, the terrace, the stair, the
// basement's windows in the plinth
function buildFront(B) {
  const F = southFrame(), A = E.arches;
  for (const s of A.at) archWindow(B, F, s, A.w, A.sill, A.spring, A.crown, 0, C.frame);
  // The entrance bay: white, proud of the wall, the three round arches, the stone columns, the door, the name
  B.box('trim', F, N.s0, N.s1, 0, N.proud, E.floor0, N.top, C.white);
  const o = N.proud;
  N.arches.forEach((s, i) => {
    const r = N.archW / 2;
    if (i === 1) {
      // the door: two wooden leaves up to the spring, the fanlight over it
      B.box('trim', F, s - r, s + r, o, o + 0.05, E.floor0, N.archSpring, C.wood);
      B.box('trim', F, s - 0.03, s + 0.03, o + 0.05, o + 0.08, E.floor0, N.archSpring, C.gutter);
      B.box('trim', F, s - r + 0.2, s + r - 0.2, o + 0.05, o + 0.07, E.floor0 + 1.1, N.archSpring - 0.25, C.pane);
      archWindow(B, F, s, N.archW, N.archSpring, N.archSpring + 0.01, N.archSpring + r, o, C.wood, { mullions: 0, transom: false });
    } else archWindow(B, F, s, N.archW, E.floor0 + 0.95, N.archSpring, N.archSpring + r, o, C.wood, { mullions: 1 });
  });
  for (const s of N.columns) {
    const h = N.column / 2;
    B.box('trim', F, s - h, s + h, o, o + N.column, E.floor0, N.columnTop, C.stone);
    B.box('trim', F, s - h - 0.06, s + h + 0.06, o, o + N.column + 0.06, N.columnTop, N.columnTop + 0.14, C.stone);
  }
  B.decal(F, N.mid - N.name.w / 2, N.mid + N.name.w / 2, o + 0.02, N.name.y0, N.name.y1, 'name');
  // The curved balcony over the entrance: its slab (the top the first balconies' floor), its gutter, the rail round it
  const edge = bulgeEdge().map(([s, d]) => onWall(F, s, d));
  const ring = outwardRing(edge);
  flatRoof(B, ring, E.floor1);
  flatUnder(B, ring, N.bulge.y0, 'trim', C.white);
  for (let i = 0; i + 1 < edge.length; i++) {
    const G = wallFrame(edge[i], edge[i + 1]); // (out of the curve: the edge runs west to east round the front)
    facing(B, 'trim', [P3(G, 0, N.bulge.y0), P3(G, G.len, N.bulge.y0), P3(G, G.len, E.floor1), P3(G, 0, E.floor1)], { toward: [G.n[0], 0, G.n[1]], colour: C.white });
    B.box('trim', G, 0, G.len, 0, 0.08, N.bulge.y0 - 0.1, N.bulge.y0 + 0.04, C.gutter);
    B.decal(G, 0, G.len, -0.04, E.floor1 + 0.05, E.floor1 + E.balconies.rail - 0.04, 'rail');
    B.box('trim', G, -0.02, G.len + 0.02, -0.1, -0.02, E.floor1 + E.balconies.rail - 0.05, E.floor1 + E.balconies.rail + 0.02, C.rail);
  }
  // The terrace before the door at the ground floor's level, its railings, the landing and the two flights
  const T = N.terrace, L = N.landing, W = N.flight.w;
  B.box('trim', F, T.s0, T.s1, 0, T.out, E.floor0 - T.slab, E.floor0, C.step, { top: 'roof' });
  B.box('trim', F, L.s0, L.s1, T.out, L.out, E.floor0 - T.slab, E.floor0, C.step, { top: 'roof' });
  const railAt = (s0, s1, d) => {
    B.decal(F, s0, s1, d + 0.02, E.floor0 + 0.05, E.floor0 + 0.95, 'rail');
    B.box('trim', F, s0, s1, d - 0.03, d + 0.03, E.floor0 + 0.93, E.floor0 + 0.99, C.rail);
  };
  railAt(T.s0, L.s0, T.out - 0.05);
  railAt(L.s1, T.s1, T.out - 0.05);
  for (const s of [T.s0, T.s1]) B.box('trim', F, s - 0.03, s + 0.03, 0, T.out, E.floor0 + 0.93, E.floor0 + 0.99, C.rail);
  for (const s of [T.s0, L.s0, L.s1, T.s1]) B.box('trim', F, s - 0.03, s + 0.03, T.out - 0.08, T.out - 0.02, E.floor0, E.floor0 + 0.99, C.rail);
  for (const fl of flights()) {
    const foot = groundHeight(...onWall(F, fl.bottom, L.out - W / 2));
    const rise = E.floor0 - foot, n = Math.max(3, Math.round(rise / 0.18) - 1), h = rise / (n + 1), tread = (fl.top - fl.bottom) / n * -fl.dir;
    for (let i = 0; i < n; i++) {
      const a = fl.top + fl.dir * tread * i, b = fl.top + fl.dir * tread * (i + 1), y = E.floor0 - h * (i + 1);
      B.box('trim', F, Math.min(a, b), Math.max(a, b), L.out - W, L.out, y - 0.3, y, C.step, { top: 'roof' });
    }
    // the handrails on both sides, posts at their ends
    for (const d of [L.out - W + 0.04, L.out - 0.04]) {
      beam(B, P3(F, fl.top, E.floor0 + 0.95, d), P3(F, fl.bottom, foot + 0.95, d), 0.05, 0.05, C.rail);
      for (const [s, y] of [[fl.top, E.floor0], [fl.bottom, foot]]) B.box('trim', F, s - 0.03, s + 0.03, d - 0.03, d + 0.03, y, y + 0.98, C.rail);
    }
    // the stringer under the steps
    beam(B, P3(F, fl.top, E.floor0 - 0.45, L.out - W / 2), P3(F, fl.bottom, foot - 0.2, L.out - W / 2), W - 0.1, 0.25, C.step);
  }
  // The basement's windows in the plinth, where the car park lies low enough under them
  const Bs = E.basement;
  for (const s of Bs.at) {
    if (groundAlong(F, s - Bs.half, s + Bs.half) + 0.15 > Bs.y0) continue;
    B.box('trim', F, s - Bs.half, s + Bs.half, 0, 0.05, Bs.y0, Bs.y1, C.frame);
    B.box('trim', F, s - Bs.half + 0.08, s - 0.03, 0.05, 0.07, Bs.y0 + 0.08, Bs.y1 - 0.08, C.pane);
    B.box('trim', F, s + 0.03, s + Bs.half - 0.08, 0.05, 0.07, Bs.y0 + 0.08, Bs.y1 - 0.08, C.pane);
  }
}

// The banners on their poles before the front, the flag on the roof
function buildFlags(B) {
  const F = southFrame(), Bn = E.banners;
  const twoSided = (G, s0, s1, o, y0, y1, key, hang = false) => {
    B.decal(G, s0, s1, o, y0, y1, key, { fly: 1, hang });
    const back = { a: onWall(G, s1, o), u: [-G.u[0], -G.u[1]], n: [-G.n[0], -G.n[1]], len: s1 - s0 };
    B.decal(back, 0, s1 - s0, 0.02, y0, y1, key, { fly: -1, hang });
  };
  Bn.at.forEach((s, i) => {
    const g = groundHeight(...onWall(F, s, Bn.out));
    B.box('trim', F, s - 0.05, s + 0.05, Bn.out - 0.05, Bn.out + 0.05, g - 0.3, g + Bn.pole, C.pole);
    B.box('trim', F, s, s + Bn.w + 0.12, Bn.out - 0.02, Bn.out + 0.02, g + Bn.y1 + 0.02, g + Bn.y1 + 0.06, C.pole);
    twoSided(F, s + 0.08, s + 0.08 + Bn.w, Bn.out, g + Bn.y0, g + Bn.y1, Bn.kinds[i], true);
  });
  const Fl = E.flag, y1 = E.top + Fl.pole;
  B.box('trim', F, Fl.s - 0.05, Fl.s + 0.05, -Fl.in - 0.05, -Fl.in + 0.05, E.top, y1, C.pole);
  twoSided(F, Fl.s + 0.06, Fl.s + 0.06 + Fl.w, -Fl.in, y1 - Fl.w - 0.1, y1 - 0.1, 'flag');
}

// The volumes besides the main block: the timber box on the roof, the annexes on the back
function buildPart(B, p) {
  const ring = outwardRing(p.ring);
  const covered = (x, z, top) => (pointInRing(mainRing(), x, z) && top <= E.eave.y0) || E.parts.some((q) => q !== p && q.top >= top && pointInRing(q.ring, x, z));
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 0.05) continue;
    // (a wall against the main block or a taller part stays hidden: left out)
    if (covered(...onWall(F, F.len / 2, 0.3), p.top) && p.id !== 'roof-box') continue;
    const y0 = p.id === 'roof-box' ? p.floor : E.base;
    if (p.plaster > y0 + 0.01) {
      const k = STOREY / p.storey;
      const lo = WIN.lo / k, hi = groundAlong(F) + 0.25;
      const from = firstFloor(p.line, p.storey, lo, hi, p.floor);
      const windows = p.id !== 'annex-low' && F.len >= 2.4;
      if (!windows || from >= p.line) plaster(B, F, 0, F.len, y0, p.plaster, { line: p.line, k, mode: 'closed' });
      else {
        plaster(B, F, 0, F.len, y0, from, { line: p.line, k, mode: 'closed' });
        plaster(B, F, 0, F.len, from, p.line, { line: p.line, k });
        plaster(B, F, 0, F.len, p.line, p.plaster, { line: p.line, k, mode: 'closed' });
      }
      // the low annex's arched windows (the back's photograph: two on its north wall)
      if (p.id === 'annex-low' && F.len >= 3) {
        const n = Math.floor(F.len / 2.4), crown = p.plaster - 0.4, w = 0.9, sill = hi + 0.2;
        if (crown - w / 2 - sill > 0.6) for (let j = 0; j < n; j++) archWindow(B, F, (F.len * (j + 0.5)) / n, w, sill, crown - w / 2, crown, 0, C.frame, { mullions: 1 });
      }
    }
    if (p.top > p.plaster + 0.01) timber(B, F, Math.max(p.plaster, y0), p.top, p.timberLine);
    // the coping, the timber's eave
    if (p.timberLine) B.box('trim', F, -0.25, F.len + 0.25, -0.05, 0.3, p.top - 0.16, p.top, C.timberEave, { top: 'roof' });
    else B.box('trim', F, -0.05, F.len + 0.05, -0.3, 0.06, p.top - 0.12, p.top + 0.1, C.white, { top: 'roof' });
  }
  flatRoof(B, ring, p.top);
}

// --- Colliders ---------------------------------------------------------------------------------------------------------
/** A thin oriented box collider at world heights (js/buildings.js): its middle, half sizes, the long axis (cs, −sn) */
function obb(cx, cz, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}
/** The colliders of what stands before the walls: the terrace with the stair (one block), the banners' poles */
export function edelweissColliders() {
  const F = southFrame(), L = N.landing, fl = flights();
  const s0 = Math.min(N.terrace.s0, ...fl.map((f) => f.bottom)), s1 = Math.max(N.terrace.s1, ...fl.map((f) => f.bottom));
  const [cx, cz] = onWall(F, (s0 + s1) / 2, L.out / 2);
  const out = [obb(cx, cz, (s1 - s0) / 2, L.out / 2, F.u[0], -F.u[1], E.base, E.floor0 + 1.0)];
  for (const s of E.banners.at) {
    const [x, z] = onWall(F, s, E.banners.out), g = groundHeight(x, z);
    out.push(obb(x, z, 0.12, 0.12, F.u[0], -F.u[1], g - 0.3, g + E.banners.pole));
  }
  return out;
}

/**
 * Builds the Hotel Edelweiss into `scene`. Returns { group, colliders }: the terrace with its stair and the banners'
 * poles, at world heights (baseY set, so liftColliders leaves them be); the walls are js/buildings.js' on the surveyed
 * outlines (SURVEYED_FOOTPRINTS, above).
 */
export function buildEdelweiss(scene) {
  const root = new THREE.Group();
  root.name = 'Hotel Edelweiss';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['plaster', 'timber'], name: 'Hotel Edelweiss' }), M = materials();
  buildMain(B);
  buildBalconies(B);
  buildFront(B);
  buildFlags(B);
  for (const p of E.parts) buildPart(B, p);
  M.decal = decalMaterial(atlasTexture());
  const meshes = B.meshes(M);
  // (the plaster's tints go to the shader as an attribute of its own, aTint, as the windows' aHalf: 'color' is the
  // vertex colours' name, which this material does not use)
  for (const m of meshes) {
    const g = m.geometry, col = g.attributes.color;
    if (m.material === M.plaster && col) { g.setAttribute('aTint', col); g.deleteAttribute('color'); }
  }
  root.add(...meshes);
  scene.add(root);
  return settled('edelweiss', { group: root, colliders: edelweissColliders() });
}
