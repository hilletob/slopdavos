import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, hash, mix, positionWorld, smoothstep, step, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { NATIONAL, groundOutlines, wingOutlines, local, loggiaBays, onWall, outwardRing, part, pillars, southU, wallFrame } from './national-data.js';

export { NATIONAL };

// The Hotel National rebuilt by hand (js/national-data.js), standing in for its swissBUILDINGS3D volume, which the
// streamed tiles drew as a white block with the town houses' windows: the long block in cream render, seven storeys
// to a white cornice on the south front (the garden floor under the terrace, the first floor's tall windows and its
// arcade, five floors of loggias between slender pillars with white iron railings, arches on the lowest, an orange
// soffit under every floor), the red-brown mansard rising from the cornice to the core, the hipped roof over the core
// and the tower at the east end with its dark brown eaves, the finial and a flag; the terrace before the south front
// with its railing and flower boxes, the entrance at its east end on the street; the narrow east face with the name;
// the low annexes on the north side; the wing on the Obere Strasse with its loggias, awnings and lettering. Windows
// are drawn by the walls' materials from their uv (metres along the wall from its middle, metres up the floors' grid). Six meshes: the walls, the loggias' back walls, the roofs, the glass,
// the trim (one vertex-coloured mesh) and the decals (one canvas atlas).

excludeBuildings([...NATIONAL.exclude, ...NATIONAL.wing.exclude]);
// (the player's walls on the surveyed volumes and the terrace, not on OSM's outlines: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(NATIONAL.osm, groundOutlines());
SURVEYED_FOOTPRINTS.set(NATIONAL.wing.osm, wingOutlines());
// (its name is on its east face, js/shops-data.js' hanging sign left out)
SHOP_EXCLUSIONS.add(NATIONAL.osm);

const STOREY = NATIONAL.storey, BAY = NATIONAL.bay, WIN = NATIONAL.win, LINE = NATIONAL.line;
// v of a wall: metres up the floors' grid, a storey's top at every multiple of STOREY (the wall's `line` at 40 of
// them); closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
const FIRST = LINE - 6 * STOREY; // the first floor's foot (21.15): the terrace's deck
const TOWER_LINE = LINE + 2 * STOREY; // the tower's two storeys over the cornice end at 45.95
// The loggias' French doors: two in each loggia, a bay of 1.8 m (m over the floor, half width)
const DOOR = { bay: 1.8, lo: 0.05, hi: 2.4, half: 0.45 };

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const CREAM = [0.56, 0.5, 0.375], BEIGE = [0.42, 0.355, 0.25], WHITE = [0.6, 0.6, 0.575], ROOF = [0.2, 0.085, 0.055];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.8);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 });
  M.glass = SIMPLE_SKINS.glow([0.07, 0.085, 0.095], 0.1, 0.8, [1.0, 0.82, 0.58], 0.55);
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.wall = SIMPLE_SKINS.windowed([0.5, 0.445, 0.33], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: WIN.half });
    M.loggia = SIMPLE_SKINS.windowed([0.55, 0.55, 0.52], STOREY, DOOR.lo / STOREY, DOOR.hi / STOREY, 0.9, 0.35, { bay: DOOR.bay, half: DOOR.half });
    return M;
  }
  const near = fade(140, 420), fine = fade(25, 80);
  const glow = nightGlow();
  const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.075, 0.09, 0.105), worldNoise(0.07));
  // The render: cream over the beige of the garden floor and the terrace, a window per bay and storey in a pale
  // surround, white sashes with a post and a transom, a sill; a curtain drawn in some
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    const plinth = step(positionWorld.y, FIRST);
    const surround = rect(WIN.half + 0.13, WIN.lo - 0.12, WIN.hi + 0.12).mul(open);
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.1, lo: WIN.lo - 0.1, hi: WIN.lo } });
    const sash = sunk.win;
    const bars = smoothstep(0.04, 0.025, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(WIN.hi - 0.62))));
    const pane = sunk.rect(WIN.half - 0.07, WIN.lo + 0.07, WIN.hi - 0.07).mul(float(1).sub(bars.mul(near))).mul(open);
    const sill = sunk.flat(rect(WIN.half + 0.1, WIN.lo - 0.1, WIN.lo).mul(open).mul(near));
    const course = smoothstep(0.03, 0.012, fv).mul(fine).mul(0.05);
    const cream = mix(vec3(...CREAM).mul(0.94), vec3(...CREAM).mul(1.05), worldNoise(0.3));
    const beige = mix(vec3(...BEIGE).mul(0.93), vec3(...BEIGE).mul(1.05), worldNoise(0.5));
    const wall = mix(cream, beige, plinth).mul(float(1).sub(course));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.62, id).mul(mix(float(0.3), float(0.85), step(0.86, id)));
    const curtain = step(float(WIN.hi - 0.07).sub(drawn.mul(WIN.hi - WIN.lo - 0.14)), sunk.v).mul(pane).mul(near);
    let c = mix(wall, mix(vec3(0.6, 0.57, 0.5), vec3(0.47, 0.42, 0.33), plinth), surround.mul(near.mul(0.5).add(0.2)));
    c = mix(c, vec3(...WHITE), sash);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.5, 0.47, 0.4), curtain);
    c = mix(c, vec3(0.62, 0.6, 0.56), sill);
    sunk.finish(m, c, vec3(0.62, 0.6, 0.56));
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 29, { share: 0.42, late: 0.12, tone: twoTones([1.0, 0.74, 0.46], [1.0, 0.86, 0.64], 0.7) })
      .mul(pane).mul(mix(float(1), float(0.45), curtain)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.wall = m;
  }
  // The loggias' back walls: white, two French doors in each loggia (white frames, a post, a transom), curtains
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open } = windowGrid({ bay: DOOR.bay, storey: STOREY, closed: CLOSED, winHalf: DOOR.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: DOOR.half, lo: DOOR.lo, hi: DOOR.hi });
    const sash = sunk.win;
    const bars = smoothstep(0.035, 0.02, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(DOOR.hi - 0.5))));
    const pane = sunk.rect(DOOR.half - 0.07, DOOR.lo + 0.1, DOOR.hi - 0.07).mul(float(1).sub(bars.mul(near))).mul(open);
    const id = hash(bay.mul(23.1).add(storey.mul(71.7)).add(half.mul(5.3)));
    const curtain = step(0.55, id).mul(pane).mul(near).mul(0.8);
    const wall = mix(vec3(...WHITE).mul(0.93), vec3(...WHITE).mul(1.02), worldNoise(0.4)).mul(float(1).sub(smoothstep(0.04, 0.015, fv).mul(fine).mul(0.06)));
    let c = mix(wall, vec3(0.63, 0.62, 0.59), sash);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.55, 0.5, 0.42), curtain);
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(curtain));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 47, { share: 0.35, late: 0.1, tone: twoTones([1.0, 0.74, 0.46], [1.0, 0.86, 0.64], 0.7) })
      .mul(pane).mul(mix(float(1), float(0.5), curtain)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.loggia = m;
  }
  return M;
}

// --- The name, the loggias' arches and railings, the flowers, the flag: one canvas atlas ---------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  name: [0, 0, 512, 310], // "HOTEL / NATIONAL" on the east face (3.8 × 2.3 m)
  arch: [512, 0, 320, 180], // a loggia's arch between two pillars (3.2 × 1.8 m)
  rail: [512, 184, 320, 100], // a bay of the white iron railing (3.2 × 1.0 m)
  flowers: [512, 288, 384, 54], // the terrace's flower boxes (3.6 × 0.5 m)
  flag: [840, 0, 96, 96],
  roofName: [0, 314, 512, 80], // "NATIONAL" standing on the wing's roof (5.8 × 0.9 m)
  street: [0, 398, 336, 112], // "NATIONAL / HOTEL" on the wing's street face (2.4 × 0.8 m)
  awning: [512, 346, 320, 90], // an awning let down over a loggia's railing (2.84 × 0.9 m)
  hotel: [960, 100, 64, 352] // the vertical "★HOTEL" (0.8 × 8.3 m)
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the name in two lines, dark letters on the render
  cell('name', (w, h) => {
    g.fillStyle = '#2a2d33';
    g.font = `600 ${Math.round(h * 0.34)}px Futura, 'Century Gothic', Helvetica, Arial, sans-serif`;
    g.fillText('HOTEL', w / 2, h * 0.29, w - 20);
    g.fillText('NATIONAL', w / 2, h * 0.73, w - 20);
  });
  // the arch: the render's spandrels round a half circle open to the loggia behind, its soffit orange
  cell('arch', (w, h) => {
    const r = w / 2 - 2;
    g.fillStyle = '#efe3c6'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(w / 2, h, r, Math.PI, 2 * Math.PI); g.closePath(); g.fill();
    g.fillRect(2, h - 4, w - 4, 4);
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#e0702c'; g.lineWidth = 18;
    g.beginPath(); g.arc(w / 2, h, r - 9, Math.PI, 2 * Math.PI); g.stroke();
    g.strokeStyle = '#f6efdf'; g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, h, r, Math.PI, 2 * Math.PI); g.stroke();
  });
  // the railing: a top and a bottom rail, bars, a band of rings
  cell('rail', (w, h) => {
    g.fillStyle = '#f2f0ea'; g.strokeStyle = '#f2f0ea';
    g.fillRect(0, 0, w, 7); g.fillRect(0, h - 6, w, 6); g.fillRect(0, h * 0.62, w, 3);
    for (let x = 3; x < w; x += 10) g.fillRect(x, 6, 3, h - 10);
    g.lineWidth = 2.5;
    for (let x = 10; x < w; x += 20) { g.beginPath(); g.arc(x, h * 0.78, 6.5, 0, 2 * Math.PI); g.stroke(); }
    g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
  });
  // the flowers: leaves and blooms over the boxes' edge
  cell('flowers', (w, h) => {
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    g.fillStyle = '#2f5a22';
    for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(rnd() * w, h * 0.45 + rnd() * h * 0.55, 5 + rnd() * 6, 0, 2 * Math.PI); g.fill(); }
    const blooms = ['#d8344f', '#e85a8c', '#b02a7a', '#f2f0ee', '#e2492d', '#8f3fae'];
    for (let i = 0; i < 160; i++) {
      g.fillStyle = blooms[Math.floor(rnd() * blooms.length)];
      g.beginPath(); g.arc(rnd() * w, 6 + rnd() * h * 0.7, 2.5 + rnd() * 3.5, 0, 2 * Math.PI); g.fill();
    }
  });
  // the wing's lettering: gilt standing letters on the roof and down the corner, dark blue on the street face
  cell('roofName', (w, h) => {
    g.font = `bold ${Math.round(h * 0.8)}px Georgia, 'Times New Roman', serif`;
    g.lineWidth = 4; g.strokeStyle = '#4a3512'; g.fillStyle = '#d6ad4c';
    g.strokeText('NATIONAL', w / 2, h * 0.55, w - 10); g.fillText('NATIONAL', w / 2, h * 0.55, w - 10);
  });
  cell('street', (w, h) => {
    g.fillStyle = '#1d2c52'; g.font = `bold ${Math.round(h * 0.4)}px Helvetica, Arial, sans-serif`;
    g.textAlign = 'left';
    g.fillText('NATIONAL', 6, h * 0.28, w - 12); g.fillText('HOTEL', 6, h * 0.76, w - 12);
    g.textAlign = 'center';
  });
  cell('hotel', (w, h) => {
    g.fillStyle = '#c9a046'; g.strokeStyle = '#4a3512'; g.lineWidth = 2;
    g.font = `bold ${Math.round(w * 0.82)}px Georgia, 'Times New Roman', serif`;
    ['★', 'H', 'O', 'T', 'E', 'L'].forEach((ch, i) => { g.strokeText(ch, w / 2, w * 0.55 + (i * (h - w * 0.7)) / 5); g.fillText(ch, w / 2, w * 0.55 + (i * (h - w * 0.7)) / 5); });
  });
  // the awning: orange cloth in stripes, its scalloped hem
  cell('awning', (w, h) => {
    g.fillStyle = '#e2662a'; g.fillRect(0, 0, w, h - 10);
    g.fillStyle = '#c9521f';
    for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 8, h - 10);
    g.fillStyle = '#e2662a';
    for (let x = 8; x < w; x += 16) { g.beginPath(); g.arc(x, h - 10, 8, 0, Math.PI); g.fill(); }
    g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, 6);
  });
  cell('flag', (w, h) => {
    g.fillStyle = '#d5171c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.4, h * 0.19, w * 0.2, h * 0.62); g.fillRect(w * 0.19, h * 0.4, w * 0.62, h * 0.2);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  cornice: [0.62, 0.6, 0.55], cream: [0.57, 0.51, 0.39], orange: [0.62, 0.17, 0.035], eave: [0.07, 0.04, 0.025],
  deck: [0.33, 0.31, 0.28], coping: [0.55, 0.53, 0.49], gravel: [0.27, 0.26, 0.25], box: [0.24, 0.14, 0.07], skylight: [0.04, 0.05, 0.06],
  frame: [0.1, 0.1, 0.105], canopy: [0.12, 0.11, 0.1], finial: [0.58, 0.56, 0.5], pole: [0.55, 0.56, 0.57]
};
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
const isEdge = (a, b, p, q) => (near(a, p) && near(b, q)) || (near(a, q) && near(b, p));
const P3 = ([x, z], y) => [x, y, z];

/** A wall's frame from a to b or b to a, whichever faces `out` ([x, z]) */
function frameOut(a, b, out) {
  const F = wallFrame(a, b);
  return F.n[0] * out[0] + F.n[1] * out[1] >= 0 ? F : wallFrame(b, a);
}

/** A quad (or a triangle, three points) turned to face `out` ([x, y, z]) */
function face(B, bucket, pts, out, uvs, opt = {}) {
  const [a, b, , d] = pts.length === 4 ? pts : [...pts, pts[2]];
  const e = pts.length === 4 ? d : pts[2];
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
  const uv = uvs ?? pts.map((p) => [p[0] + p[2], p[1]]);
  if (pts.length === 3) {
    if (flip) B.tri(bucket, pts[0], pts[2], pts[1], [uv[0], uv[2], uv[1]], opt);
    else B.tri(bucket, pts[0], pts[1], pts[2], uv, opt);
  } else if (flip) B.quad(bucket, pts[0], pts[3], pts[2], pts[1], [uv[0], uv[3], uv[2], uv[1]], opt);
  else B.quad(bucket, pts[0], pts[1], pts[2], pts[3], uv, opt);
}
const UPWARD = [0, 1, 0];

/**
 * A wall: s0–s1 along F (`o` m before it) from y0 to y1, on the floors' grid whose storey ends at `line`. Windows in
 * the storeys under `line` (not in the `bands` kept closed), from the lowest storey whose windows clear the ground
 * along each bay (a closed plinth under them, no panes cut by the slope); `uOf(s)` u along the wall (its middle at 0 by
 * default), `half` the aHalf the windows' grid lays them out by, `bucket` the material ('wall' or 'loggia')
 */
function wall(B, F, s0, s1, y0, y1, { line, uOf = null, half = null, bucket = 'wall', bay = BAY, lo = WIN.lo, bands = [], windows = true, o = 0 }) {
  if (s1 - s0 < 0.05 || y1 - y0 < 0.01) return;
  const mid = (s0 + s1) / 2, U = uOf ?? ((s) => s - mid), H = half ?? (s1 - s0) / 2;
  const v = (y, closed) => y - line + UP - (closed ? CLOSED : 0);
  const P = (s, y) => P3(onWall(F, s, o), y);
  const quad = (a, b, ya, yb, open) => B.quad(bucket, P(a, ya), P(b, ya), P(b, yb), P(a, yb),
    [[U(a), v(ya, !open)], [U(b), v(ya, !open)], [U(b), v(yb, !open)], [U(a), v(yb, !open)]], { half: open ? H : 0 });
  if (!windows) { quad(s0, s1, y0, y1, false); return; }
  // (cut at the bays' boundaries: a bay's windows start over the highest ground before it)
  const u0 = U(s0), u1 = U(s1), cuts = [s0, s1];
  if (Math.abs(u1 - u0) > 1e-6) {
    const ua = Math.min(u0, u1), ub = Math.max(u0, u1);
    for (let m = Math.floor(ua / bay - 0.5); (m + 0.5) * bay < ub; m++) {
      const s = s0 + (((m + 0.5) * bay - u0) / (u1 - u0)) * (s1 - s0);
      if (s > s0 + 0.01 && s < s1 - 0.01) cuts.push(s);
    }
  }
  cuts.sort((p, q) => p - q);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const a = cuts[i], b = cuts[i + 1];
    let hi = groundHeight(...onWall(F, b, o + 0.5));
    for (let s = a; s < b; s += Math.max(0.4, (b - a) / 4)) hi = Math.max(hi, groundHeight(...onWall(F, s, o + 0.5)));
    const from = line - Math.floor((line - (hi + 0.25 - lo)) / STOREY + 1e-6) * STOREY;
    const ys = new Set([y0, y1]);
    for (const y of [from, line, ...bands.flat()]) if (y > y0 + 0.01 && y < y1 - 0.01) ys.add(y);
    const Y = [...ys].sort((p, q) => p - q);
    for (let j = 0; j + 1 < Y.length; j++) {
      const ym = (Y[j] + Y[j + 1]) / 2;
      quad(a, b, Y[j], Y[j + 1], ym > from && ym < line && !bands.some(([b0, b1]) => ym > b0 && ym < b1));
    }
  }
}

/** The cornice along a wall (s0–s1): a white moulded band out over the wall's top */
function cornice(B, F, s0, s1, y) {
  B.box('trim', F, s0 - 0.38, s1 + 0.38, -0.1, 0.38, y - 0.3, y + 0.2, C.cornice);
  B.box('trim', F, s0 - 0.2, s1 + 0.2, -0.1, 0.2, y - 0.5, y - 0.3, C.cornice);
}

// The south front: the first floor's windows and arcade, the loggias over it, the cornice
function buildSouthFront(B, F) {
  const L = NATIONAL.loggias, Pl = pillars(), bays = loggiaBays(), len = F.len;
  const e0 = Pl[0] + L.half, e1 = Pl[L.count] - L.half; // the loggias between the solid piers at the ends
  const a1 = Pl[L.arcade.bays] - L.half; // the first floor's arcade ends here
  const top = LINE, uS = (s) => southU(s), half = 13.4;
  // (the garden floor under the terrace's deck is the terrace's, js below)
  // the first floor: the arcade's pier, its windows east of it
  wall(B, F, 0, e0, FIRST, top, { line: LINE, windows: false });
  wall(B, F, a1, len, FIRST, L.from, { line: LINE, uOf: uS, half });
  wall(B, F, e1, len, L.from, top, { line: LINE, windows: false });
  wall(B, F, 0, len, top, NATIONAL.eave, { line: LINE, windows: false });
  // the loggias' back wall and their ends
  const R = { a: onWall(F, 0, -L.depth), u: F.u, n: F.n, len };
  const uL = (s) => s - Pl[4] - DOOR.bay / 2;
  wall(B, R, e0, e1, L.from, top, { line: LINE, bucket: 'loggia', uOf: uL, half: 14, bay: DOOR.bay, lo: DOOR.lo });
  wall(B, R, e0, a1, FIRST, L.from, { line: LINE, bucket: 'loggia', uOf: uL, half: 14, bay: DOOR.bay, lo: DOOR.lo });
  const side = (s, y0, y1, dir) => {
    const p = (o, y) => P3(onWall(F, s, o), y);
    face(B, 'wall', [p(-L.depth, y0), p(0, y0), p(0, y1), p(-L.depth, y1)], [F.u[0] * dir, 0, F.u[1] * dir],
      [[0, y0 - CLOSED], [L.depth, y0 - CLOSED], [L.depth, y1 - CLOSED], [0, y1 - CLOSED]]);
  };
  side(e0, FIRST, top, 1);
  side(e1, L.from, top, -1);
  side(a1, FIRST, L.from, -1);
  // the slabs: the arcade's ceiling and the string course in cream, the loggias' soffits orange
  B.box('trim', F, -0.12, len + 0.12, -0.05, 0.14, L.from - 0.3, L.from, C.cornice);
  B.box('trim', F, e0, e1, -L.depth, 0.04, L.from - 0.28, L.from, C.cream);
  for (let y = L.from + STOREY; y <= top + 0.01; y += STOREY) B.box('trim', F, e0, e1, -L.depth, 0.06, y - 0.3, y, C.orange);
  // the pillars
  for (let k = 1; k < L.count; k++) {
    const y0 = k < L.arcade.bays ? FIRST : L.from;
    B.box('trim', F, Pl[k] - L.half, Pl[k] + L.half, -0.45, 0.07, y0, top - 0.3, C.cream);
  }
  // the railings at every loggia's floor, the arches on the lowest floor and on the arcade
  bays.forEach(([t0, t1], k) => {
    for (let y = L.from; y < top - 1; y += STOREY) B.decal(F, t0, t1, 0.03, y + 0.02, y + 1.02, 'rail');
    B.decal(F, t0, t1, 0.05, L.from + 1.02, L.from + STOREY - 0.3, 'arch');
    if (k < L.arcade.bays) {
      B.decal(F, t0, t1, 0.03, FIRST + 0.02, FIRST + 1.02, 'rail');
      B.decal(F, t0, t1, 0.05, FIRST + 1.02, L.from - 0.3, 'arch');
    }
  });
  cornice(B, F, 0, len, NATIONAL.eave);
}

// The terrace before the south front: the garden floor's walls, the entrance at its east end, the deck, the railing
// and the flower boxes
function buildTerrace(B) {
  const T = part('terrace'), ring = outwardRing(T.ring), main = part('main').ring;
  const E = NATIONAL.entrance;
  const flowers = [], rails = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (isEdge(a, b, main[0], main[6])) continue; // (against the block)
    const F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    if (isEdge(a, b, E.a, E.b)) buildEntrance(B, F);
    else if (F.len > 20) {
      // the long front: the bays laid on the loggias' over it
      const t = (s) => local(...onWall(F, s))[0];
      const t0 = t(0), t1 = t(F.len);
      wall(B, F, 0, F.len, NATIONAL.base, T.top, { line: T.line, uOf: (s) => southU(t0 + ((t1 - t0) * s) / F.len), half: 13.4 });
      // the flower boxes along the deck's edge, between the ends
      const n = Math.round((F.len - 4) / 3.6);
      for (let k = 0; k < n; k++) {
        const s0 = 2 + ((F.len - 4) * k) / n, s1 = 2 + ((F.len - 4) * (k + 1)) / n - 0.15;
        B.box('trim', F, s0, s1, -0.55, -0.12, T.top, T.top + 0.32, C.box);
        flowers.push([F, s0, s1]);
      }
    } else wall(B, F, 0, F.len, NATIONAL.base, T.top, { line: T.line });
    // the coping and the railing round the deck
    B.box('trim', F, -0.06, F.len + 0.06, -0.15, 0.1, T.top - 0.2, T.top + 0.06, C.coping);
    const n = Math.max(1, Math.round(F.len / 3.4));
    for (let k = 0; k < n; k++) rails.push([F, (F.len * k) / n, (F.len * (k + 1)) / n]);
  }
  // (the flowers before the railing in the decals' order: the railing's clear parts drawn over them)
  for (const [F, s0, s1] of flowers) B.decal(F, s0, s1, -0.1, T.top + 0.22, T.top + 0.72, 'flowers');
  for (const [F, s0, s1] of rails) B.decal(F, s0, s1, 0.0, T.top + 0.06, T.top + 1.0, 'rail');
  flatRoof(B, T.ring, T.top, { bucket: 'trim', colour: C.deck });
}

// The entrance on the street: glazed doors in a dark frame under a canopy, the render round them
function buildEntrance(B, F) {
  const E = NATIONAL.entrance, T = part('terrace');
  let gy = -Infinity;
  for (let s = 0; s <= F.len; s += 0.5) gy = Math.max(gy, groundHeight(...onWall(F, s, 0.5)));
  const s0 = (F.len - E.w) / 2, s1 = s0 + E.w, y0 = gy + 0.08, y1 = gy + E.h;
  const opt = { line: T.line, windows: false };
  wall(B, F, 0, s0, NATIONAL.base, T.top, opt);
  wall(B, F, s1, F.len, NATIONAL.base, T.top, opt);
  wall(B, F, s0, s1, NATIONAL.base, y0, opt);
  wall(B, F, s0, s1, y1, T.top, opt);
  const P = (s, y) => P3(onWall(F, s), y);
  B.quad('glass', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[0, 0], [E.w, 0], [E.w, E.h], [0, E.h]]);
  for (const s of [s0, s0 + E.w / 2, s1]) B.box('trim', F, s - 0.06, s + 0.06, -0.02, 0.08, y0, y1, C.frame);
  B.box('trim', F, s0 - 0.06, s1 + 0.06, -0.02, 0.08, y1 - 0.1, y1, C.frame);
  B.box('trim', F, s0 - 0.6, s1 + 0.6, 0, 1.3, y1 + 0.25, y1 + 0.45, C.canopy);
  B.box('trim', F, s0 - 0.5, s1 + 0.5, -0.1, 1.0, y0 - 0.5, y0, C.coping);
}

// The east end's narrow face on the street: two columns of windows, the name on its first floor
function buildEastFace(B) {
  const EF = NATIONAL.eastFace, F = frameOut(EF.a, EF.b, NATIONAL.block.u), h = EF.free / 2;
  // (frameOut runs it from the front's corner: s 0 there)
  for (const [s0, s1] of [[0, h], [h, EF.free]]) {
    wall(B, F, s0, s1, NATIONAL.base, NATIONAL.eave, { line: LINE, uOf: (s) => s - (s0 + s1) / 2, half: h / 2, bands: [[FIRST, FIRST + STOREY]] });
  }
  wall(B, F, EF.free, F.len, NATIONAL.base, NATIONAL.eave, { line: LINE, windows: false });
  B.decal(F, h - EF.name.w / 2, h + EF.name.w / 2, 0.03, EF.name.y0, EF.name.y1, 'name');
  cornice(B, F, 0, F.len, NATIONAL.eave);
}

// The block: its walls (the south front, the east face and the tower apart), the mansard, the tower's walls over it
function buildBlock(B) {
  const M = part('main'), ring = outwardRing(M.ring), K = NATIONAL.core, EF = NATIONAL.eastFace;
  const [sw, , , , , , se] = M.ring;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (isEdge(a, b, sw, se)) buildSouthFront(B, F);
    else if (isEdge(a, b, K.tnw, K.tne)) towerWall(B, frameOut(K.tnw, K.tne, F.n), NATIONAL.base);
    else if (isEdge(a, b, K.tne, se)) {
      buildEastFace(B);
      towerWall(B, frameOut(EF.b, K.tne, F.n), NATIONAL.base);
    } else {
      wall(B, F, 0, F.len, NATIONAL.base, M.top, { line: LINE });
      cornice(B, F, 0, F.len, M.top);
    }
  }
  // the tower's west face over the mansard's north slope
  towerWall(B, frameOut(K.tnw, K.n1, [-NATIONAL.block.u[0], -NATIONAL.block.u[1]]), M.top);
  buildMansard(B);
}

/** A wall of the tower from y0 to the attic's top: two storeys over the cornice, a string course at the cornice */
function towerWall(B, F, y0) {
  wall(B, F, 0, F.len, y0, NATIONAL.attic, { line: TOWER_LINE });
  B.box('trim', F, -0.1, F.len + 0.1, -0.05, 0.14, NATIONAL.eave - 0.3, NATIONAL.eave, C.cornice);
}

// The mansard from the cornice to the core: its slopes, the plaster closing its ends, skylights on the south
function buildMansard(B) {
  const Mn = NATIONAL.mansard, y0 = NATIONAL.eave, y1 = NATIONAL.attic;
  const slope = ({ outer, inner }) => face(B, 'roof', [P3(outer[0], y0), P3(outer[1], y0), P3(inner[1], y1), P3(inner[0], y1)], UPWARD);
  slope(Mn.south);
  for (const s of Mn.north) slope(s);
  const u = NATIONAL.block.u, west = [-u[0], 0, -u[1]], east = [u[0], 0, u[1]];
  const v = (y) => y - LINE + UP - CLOSED;
  // the west end: a trapezoid of render from the cornice's corners to the core's
  const [nw0] = Mn.north[0].outer, [nw1] = Mn.north[0].inner, [sw0] = Mn.south.outer, [sw1] = Mn.south.inner;
  face(B, 'wall', [P3(nw0, y0), P3(sw0, y0), P3(sw1, y1), P3(nw1, y1)], west,
    [[0, v(y0)], [16, v(y0)], [11, v(y1)], [5, v(y1)]]);
  // the east end over the name's face, and the step in the north slope
  const se0 = Mn.south.outer[1], se1 = Mn.south.inner[1];
  face(B, 'wall', [P3(se0, y0), P3(se1, y0), P3(se1, y1)], east, [[0, v(y0)], [5, v(y0)], [5, v(y1)]]);
  face(B, 'roof', [P3(Mn.north[0].outer[1], y0), P3(Mn.north[1].outer[0], y0), P3(Mn.north[0].inner[1], y1)], east);
  // skylights: dark panes lying on the south slope
  const [ti0, ci0] = local(...sw1), [ti1, ci1] = local(...se1);
  const yAt = (t, c) => { const ci = ci0 + ((ci1 - ci0) * (t - ti0)) / (ti1 - ti0); return y0 + ((y1 - y0) * c) / ci + 0.05; };
  const W = (t, c) => P3(NATIONAL.block.o.map((o, i) => o + NATIONAL.block.u[i] * t + NATIONAL.block.n[i] * c), yAt(t, c));
  for (const t of Mn.skylights) {
    face(B, 'trim', [W(t - 0.4, -1.9), W(t + 0.4, -1.9), W(t + 0.4, -3.0), W(t - 0.4, -3.0)], UPWARD, null, { colour: C.skylight });
  }
}

// The hipped roof over the core and the tower: its faces, the dark brown eaves, the finial, the flag
function buildRoof(B) {
  const R = NATIONAL.roof, e = NATIONAL.roofEave, top = NATIONAL.ridge;
  const pt = (k) => (R.eaves[k] ? P3(R.eaves[k], e) : P3(R.ridge[k], top));
  for (const f of R.faces) face(B, 'roof', f.map(pt), UPWARD, f.map((k) => { const p = pt(k); return [p[0], p[2]]; }));
  const E = outwardRing(['sw', 'nw', 'n1', 'n2', 'ne', 'se'].map((k) => R.eaves[k]));
  for (let i = 0; i < E.length; i++) {
    const F = wallFrame(E[i], E[(i + 1) % E.length]);
    B.box('trim', F, -0.04, F.len + 0.04, -0.75, 0.04, e - 0.32, e + 0.02, C.eave);
  }
  // the finial on the tower's ridge
  const m = [(R.ridge.t[0] + R.ridge.n[0]) / 2, (R.ridge.t[1] + R.ridge.n[1]) / 2];
  const F0 = { a: m, u: [1, 0], n: [0, 1], len: 0 };
  B.box('trim', F0, -0.3, 0.3, -0.3, 0.3, top - 0.3, top + 0.45, C.finial);
  B.box('trim', F0, -0.05, 0.05, -0.05, 0.05, top + 0.45, top + R.finial, C.finial);
  B.box('trim', F0, -0.13, 0.13, -0.13, 0.13, top + 0.9, top + 1.15, C.finial);
  // the flag on the main ridge: the pole, the flag out along the ridge, both its sides
  const G = R.flag, u = NATIONAL.block.u, n = NATIONAL.block.n, y1 = top + G.pole;
  const Fp = { a: G.at, u, n, len: 0 };
  B.box('trim', Fp, -0.05, 0.05, -0.05, 0.05, top - 0.4, y1, C.pole);
  const p = [G.at[0] + u[0] * 0.06, G.at[1] + u[1] * 0.06];
  const front = { a: p, u, n, len: G.w }, back = { a: [p[0] + u[0] * G.w, p[1] + u[1] * G.w], u: [-u[0], -u[1]], n: [-n[0], -n[1]], len: G.w };
  B.decal(front, 0, G.w, 0.01, y1 - G.w - 0.1, y1 - 0.1, 'flag', { fly: 1 });
  B.decal(back, 0, G.w, 0.01, y1 - G.w - 0.1, y1 - 0.1, 'flag', { fly: -1 });
}

// The annexes on the north side: their walls, a coping, gravel roofs
function buildAnnexes(B) {
  for (const id of ['annex-west', 'annex-east']) {
    const p = part(id), ring = outwardRing(p.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 0.05) continue;
      wall(B, F, 0, F.len, NATIONAL.base, p.top, { line: p.line });
      B.box('trim', F, -0.06, F.len + 0.06, -0.25, 0.08, p.top - 0.25, p.top + 0.12, C.coping);
    }
    flatRoof(B, ring, p.top, { bucket: 'trim', colour: C.gravel });
  }
}

// The wing on the Obere Strasse: its walls, the loggias on its south face with their railings and awnings, the plain
// east end and its lettering, the dark brown eave round its flat roof
function buildWing(B) {
  const W = NATIONAL.wing, line = W.line, ring = outwardRing(W.ring);
  const S = W.front, St = W.street;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    if (isEdge(a, b, S.a, S.b)) wingFront(B, frameOut(S.a, S.b, F.n));
    else if (isEdge(a, b, St.a, St.b)) {
      const E = frameOut(St.a, St.b, F.n), cut = St.name.s1 + 1.0;
      wall(B, E, 0, cut, NATIONAL.base, W.top, { line, bands: [[St.name.y0 - 0.3, St.name.y1 + 2]] });
      wall(B, E, cut, E.len, NATIONAL.base, W.top, { line });
      B.decal(E, St.name.s0, St.name.s1, 0.03, St.name.y0, St.name.y1, 'street');
    } else wall(B, F, 0, F.len, NATIONAL.base, W.top, { line });
    B.box('trim', F, -0.3, F.len + 0.3, -0.3, 0.8, W.top - 0.3, W.top + 0.08, C.eave);
  }
  flatRoof(B, ring, W.top + 0.08);
}

// The wing's south face: the piers, the loggias' back walls with their doors, posts, soffits, railings and awnings;
// the plain east end with the vertical name, the name on the roof over it
function wingFront(B, F) {
  const W = NATIONAL.wing, L = W.loggias, line = W.line, top = line;
  const posts = Array.from({ length: L.count + 1 }, (_, k) => L.first + k * L.step);
  const e0 = posts[0] + L.half, e1 = posts[L.count] - L.half;
  // the ground floor across the face, the piers, the plain end, the band under the eave
  wall(B, F, 0, F.len, NATIONAL.base, L.from, { line });
  wall(B, F, 0, e0, L.from, top, { line, windows: false });
  const plainMid = (e1 + F.len) / 2, H = W.hotel;
  wall(B, F, e1, F.len, L.from, top, { line, uOf: (s) => s - plainMid, half: (F.len - e1) / 2 });
  wall(B, F, 0, F.len, top, W.top, { line, windows: false });
  // the loggias' back wall: two doors in each (the bays of the doors' grid stretched to the posts')
  const R = { a: onWall(F, 0, -L.depth), u: F.u, n: F.n, len: F.len };
  const k = (DOOR.bay * 2) / L.step, c0 = L.first + L.step / 2;
  wall(B, R, e0, e1, L.from, top, { line, bucket: 'loggia', uOf: (s) => (s - c0) * k - DOOR.bay / 2, half: 14, bay: DOOR.bay, lo: DOOR.lo });
  const side = (s, dir) => {
    const p = (o, y) => P3(onWall(F, s, o), y);
    face(B, 'wall', [p(-L.depth, L.from), p(0, L.from), p(0, top), p(-L.depth, top)], [F.u[0] * dir, 0, F.u[1] * dir],
      [[0, L.from - CLOSED], [L.depth, L.from - CLOSED], [L.depth, top - CLOSED], [0, top - CLOSED]]);
  };
  side(e0, 1);
  side(e1, -1);
  // the floors' slabs (the first one cream over the ground floor, the soffits orange), the posts
  B.box('trim', F, -0.1, F.len + 0.1, -0.05, 0.14, L.from - 0.3, L.from, C.cornice);
  for (let y = L.from + STOREY; y <= top + 0.01; y += STOREY) B.box('trim', F, e0, e1, -L.depth, 0.06, y - 0.28, y, C.orange);
  for (let i = 1; i < L.count; i++) B.box('trim', F, posts[i] - L.half, posts[i] + L.half, -0.36, 0.06, L.from, top - 0.28, C.cream);
  // the railings, the awnings let down over them on the middle floors
  for (let i = 0; i < L.count; i++) {
    const t0 = posts[i] + L.half, t1 = posts[i + 1] - L.half;
    for (let f = 0; f < 5; f++) {
      const y = L.from + f * STOREY;
      B.decal(F, t0, t1, 0.03, y + 0.02, y + 1.0, L.awnings.includes(f) ? 'awning' : 'rail');
    }
  }
  // the vertical name down the plain end by the corner, the name standing on the roof over it
  B.decal(F, H.s, H.s + H.w, 0.04, H.y0, H.y1, 'hotel');
  const N = W.roofName;
  B.box('trim', F, N.s0, N.s1, -0.5, -0.42, W.top + 0.08, W.top + 0.2, C.frame);
  B.decal(F, N.s0, N.s1, -0.4, W.top + 0.15, W.top + 0.15 + N.h, 'roofName');
}

/**
 * Builds the Hotel National into `scene`. Returns { group, colliders } (no colliders of its own: the player's walls
 * stand on the surveyed outlines and the terrace's, js/landmarks.js SURVEYED_FOOTPRINTS; nothing stands free of them).
 */
export function buildNational(scene) {
  const root = new THREE.Group();
  root.name = 'Hotel National';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['wall', 'loggia'], name: 'National' }), M = materials();
  buildBlock(B);
  buildTerrace(B);
  buildRoof(B);
  buildAnnexes(B);
  buildWing(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('national', { group: root, colliders: [] });
}
