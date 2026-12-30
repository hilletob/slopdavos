import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { winter } from './season.js';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { stepWalls } from './house-gaps.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, lateNight, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  BAY, HALL, HOUSES, STOREY, WIN, groundOutlines, hallPosts, hallRoof, hallSoffit, hallWalls, onWall, outwardRing, partTop, pointInRing, roofEdges,
  roofY, solid, storeyOf, wallFrame, wallOut, winOf
} from './nachzuegler-data.js';

export { HOUSES, HALL };

// The last four of the town's generic houses rebuilt by hand (js/nachzuegler-data.js), standing in for their
// swissBUILDINGS3D volumes: Sonnenborn at Flüelastrasse 6, Larix at Börtjistrasse 7b and the house at Mattawaldstrasse 4,
// each its surveyed volumes and its pitched roofs as the survey has them (a soffit and a fascia board along their edges),
// its render's colour, boards on the top storeys and gables of the chalets, windows drawn by the walls' material from their
// uv (metres along the wall from its middle, the house's storeys up a nominal grid) with the shutters of their house,
// balconies of boards storey by storey where the wall stands high enough over the ground (one panel each, no rods), doors,
// a garage door, chimneys, a terrace's railing and Sonnenborn's name on its plate; and the HCD training hall by the
// Eisstadion (the Hockey Club Davos' closed hall of 2018 over the former outdoor rink): walls of opal polycarbonate glowing
// warm at night, a black frame of diagonals in a zig-zag before every wall, a dark fascia round the flat roof, the canopy
// on posts along the running track, a timber deck at the foot of the track's and the hard court's walls, white double
// doors, the club's emblem (drawn simply) on the short wall to the hard court, PV and a few units on the roof. One merged
// mesh per material for all of them: the walls (their colours as vertex colours), the dark, the brown and the grey roofs,
// the trim (vertex colours), the glass, the decals, the hall's walls and its PV.
// The town has many such modules and the phone must cope: the bays of a wall whose windows start and end on the same
// storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the faces that
// are seen.

for (const h of HOUSES) excludeBuildings(h.exclude);
excludeBuildings(HALL.exclude);
// (the player's walls on the surveyed walls at the ground, one union outline per house: js/landmarks.js)
for (const h of HOUSES) for (const [id, rings] of groundOutlines(h)) SURVEYED_FOOTPRINTS.set(id, rings);
// (and the training hall's on its walls at the ground; its canopy's posts bring their own colliders)
SURVEYED_FOOTPRINTS.set(HALL.id, [HALL.ground]);

const S = STOREY;
// v of a wall: nominal metres up its house's storeys' grid (a house's storey drawn as S; the ground floor's foot at 40
// storeys); closed walls carry v − CLOSED, boards ± TIMBER (all multiples of a storey: the window grid's place stays)
const UP = 40 * S, CLOSED = 300 * S, TIMBER = 1000 * S;
const vOf = (house, y) => ((y - house.floor) * S) / storeyOf(house) + UP;
// aHalf: the half length the bays are laid out on (in the house's scaled metres), + 1000 × the shutters' kind +
// 10000 × the house's index (its lit windows of its own)
const halfCode = (hi, house, half) => half + 1000 * house.shutters + 10000 * hi;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const ROOF = [0.1, 0.096, 0.092], BROWN = [0.17, 0.085, 0.05], SHEET = [0.3, 0.31, 0.31], FRAME_C = [0.6, 0.6, 0.57];
// the training hall: its polycarbonate walls (light grey-white), their glow at night, the PV's cells
const POLY = [0.55, 0.57, 0.57], POLY_GLOW = [1.0, 0.8, 0.5], PV = [0.03, 0.04, 0.065];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
  M.brown = SIMPLE_SKINS.snowRoof(BROWN, 0.8);
  M.sheet = SIMPLE_SKINS.snowRoof(SHEET, 0.6);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.02 });
  M.glass = SIMPLE_SKINS.glow([0.03, 0.036, 0.042], 0.1, 0.5, [1.0, 0.8, 0.56], 0.3);
  M.decal = decalMaterial(atlasTexture());
  if (QUALITY.simpleMaterials) {
    // (the training hall: its walls one colour glowing from dusk on, the PV one dark colour)
    M.poly = SIMPLE_SKINS.glow(POLY, 0.6, 0, POLY_GLOW, 0.3);
    M.pv = SIMPLE_SKINS.snowRoof(PV, 0.35, 0.2);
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
  // the shutters beside each window: green, white, brown or dark red by the house (none for kind 0 and 5)
  const shutters = step(0.5, kind).mul(step(kind, 4.5));
  const sh = rect(WIN.half + 0.5, WIN.lo, WIN.hi).sub(rect(WIN.half + 0.06, WIN.lo - 0.02, WIN.hi + 0.02)).max(0).mul(open).mul(shutters);
  const slats = smoothstep(0.02, 0.0, abs(fract(fv.div(0.09)).sub(0.5)).sub(0.4)).mul(fine).mul(0.25);
  const shC = mix(mix(mix(vec3(0.06, 0.16, 0.08), vec3(0.58, 0.58, 0.55), step(1.5, kind)), vec3(0.17, 0.085, 0.045), step(2.5, kind)),
    vec3(0.3, 0.045, 0.035), step(3.5, kind)).mul(float(1).sub(slats));
  // a window: a white frame, a post and a rail (four panes), a sill, a curtain in some
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.07, lo: WIN.lo - 0.09, hi: WIN.lo }, shutters });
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
  const frameC = mix(vec3(...FRAME_C), vec3(0.07, 0.075, 0.08), step(4.5, kind));
  let c = mix(wall, shC, sh);
  c = mix(c, vec3(0.3, 0.29, 0.27), sill);
  c = mix(c, frameC, win);
  c = mix(c, glassC, pane);
  c = mix(c, vec3(0.55, 0.52, 0.46), curtain);
  sunk.finish(m, c, vec3(0.3, 0.29, 0.27));
  const shiny = pane.mul(float(1).sub(curtain));
  m.roughnessNode = mix(float(0.88), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  // (flats and holiday flats: a window lit here and there in the evening, fewer towards midnight)
  m.emissiveNode = litWindow(bay.add(hi.mul(31)), storey, 73, { share: 0.28, late: 0.08, tone: twoTones([1.0, 0.82, 0.6], [0.9, 0.92, 1.0], 0.75) })
    .mul(pane).mul(mix(float(1), float(0.55), curtain)).mul(glow.mul(1.1));
  sunk.mirror(m, shiny, id);
  M.walls = m;
  M.poly = polyMaterial(fine, glow);
  M.pv = pvMaterial();
  return M;
}
// The training hall's walls: opal polycarbonate in panels ~0.5 m wide (faint seams, u metres along the wall), glowing warm
// from inside at night while the ice is in use (dimmer after midnight)
function polyMaterial(fine, glow) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0 });
  const d = abs(fract(uv().x.div(0.5)).sub(0.5));
  const seam = smoothstep(0.455, 0.49, d).mul(fine);
  m.colorNode = vec3(...POLY).mul(mix(float(0.97), float(1.03), worldNoise(0.05))).mul(float(1).sub(seam.mul(0.14)));
  m.emissiveNode = vec3(...POLY_GLOW).mul(float(1).sub(seam.mul(0.3))).mul(glow.mul(0.3)).mul(float(1).sub(lateNight().mul(0.5)));
  return m;
}
// The PV on its roof: cells of 1.72 × 1.05 m (uv metres along the canopy's wall and across), each a shade of its own, light
// frames between them that fade with distance; white in winter
function pvMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.32, metalness: 0.25 });
  const U = uv().x.div(1.72), V = uv().y.div(1.05), du = abs(fract(U).sub(0.5)), dv = abs(fract(V).sub(0.5));
  const gap = smoothstep(0.46, 0.485, du).max(smoothstep(0.44, 0.47, dv)).mul(fade(10, 45));
  const cell = vec3(...PV).mul(hash(floor(U).add(floor(V).mul(57.1))).mul(0.5).add(0.8));
  m.colorNode = mix(mix(cell, vec3(0.3, 0.31, 0.32), gap), vec3(0.84, 0.86, 0.9), winter.mul(0.9));
  return m;
}

// --- The name: one small canvas atlas --------------------------------------------------------------------------------------
const ATLAS_SIZE = [512, 384];
export const ATLAS = { sonnenborn: [0, 0, 512, 128], hcd: [0, 128, 256, 256] };
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // (Sonnenborn's name in dark letters on a white plate with a thin grey edge)
  cell('sonnenborn', (w, h) => {
    g.fillStyle = '#8a8680'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#efece4'; g.fillRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#3a342e'; g.font = `500 ${Math.round(h * 0.56)}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Sonnenborn', w / 2, h / 2 + 3);
  });
  // (the HCD's emblem, drawn simply: a dark disc in a yellow ring edged dark, a yellow H in a yellow ring at its middle,
  // the ring's lettering as a row of dark marks; the cell's corners clear)
  cell('hcd', (w, h) => {
    const c = w / 2, R = w / 2 - 4, disc = (r, colour) => { g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fillStyle = colour; g.fill(); };
    disc(R, '#14213d'); disc(R - 7, '#f2c200'); disc(R * 0.66, '#14213d');
    g.fillStyle = '#14213d';
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) < 0.22) continue;
      g.save(); g.translate(c + Math.cos(a) * R * 0.83, c + Math.sin(a) * R * 0.83); g.rotate(a + Math.PI / 2); g.fillRect(-4, -7, 8, 14); g.restore();
    }
    g.strokeStyle = '#f2c200'; g.lineWidth = R * 0.07;
    g.beginPath(); g.arc(c, c, R * 0.5, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#f2c200';
    const hw = R * 0.26, hh = R * 0.34, bar = R * 0.11;
    g.fillRect(c - hw, c - hh, bar, 2 * hh); g.fillRect(c + hw - bar, c - hh, bar, 2 * hh); g.fillRect(c - hw, c - bar / 2, 2 * hw, bar);
  });
  return canvasTexture(canvas);
}

// --- Geometry helpers ------------------------------------------------------------------------------------------------------
const TRIM = {
  plinth: [0.22, 0.215, 0.205], frame: FRAME_C, soffit: [0.09, 0.05, 0.028], fascia: [0.11, 0.058, 0.03],
  concrete: [0.36, 0.35, 0.33], timber: [0.14, 0.072, 0.038], metal: [0.2, 0.21, 0.22], sill: [0.3, 0.29, 0.27],
  slab: [0.5, 0.5, 0.48], chimney: [0.42, 0.41, 0.39], cap: [0.12, 0.12, 0.12],
  // the training hall: its black frame and posts, the fascia, the canopy's soffit, the deck's larch, its doors, the units
  black: [0.03, 0.03, 0.032], hallFascia: [0.04, 0.04, 0.042], hallSoffit: [0.035, 0.034, 0.033], deck: [0.4, 0.3, 0.17],
  doorFrame: [0.58, 0.58, 0.56], door: [0.68, 0.68, 0.66], doorJoint: [0.2, 0.2, 0.2], unit: [0.3, 0.15, 0.08], unitCap: [0.6, 0.6, 0.58]
};
const SKIN = { roof: 'roof', brown: 'brown' };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A quad facing away from `centre` (its corners turned round if they face it) */
function quadOut(B, bucket, pts, centre, opt = {}) {
  const [a, b, c, d] = pts;
  const n = cross(sub(b, a), sub(d, a)), m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2];
  B.quad(bucket, ...(dot(n, sub(m, centre)) >= 0 ? [a, b, c, d] : [a, d, c, b]), undefined, opt);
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
// (a point inside one of the houses' parts, but `self`: the highest of their tops there, or −Infinity)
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

// --- The walls ---------------------------------------------------------------------------------------------------------------
// One wall of a part: its top (the part's roof) and its foot (the base, or the top of a part before it) sampled every
// 0.25 m, cut into runs where both are straight, each run at the bays' edges (each bay's lowest window over its own
// ground) and into slices at the levels where its look changes (the windows' band, the boards, the door's storey); the
// gables' windows as trim over the band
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
  const tBand = house.timber ? house.timber.from : Infinity;
  // the bays its doors stand in, left without windows on the doors' storey (a garage's: up to its door's top only)
  const doorBays = (house.doors || []).map((Dr) => {
    const [x, z] = onWall(wallOut(house, Dr.on[0], Dr.on[1]), Dr.s, 0), dx = x - F.a[0], dz = z - F.a[1];
    const sd = dx * F.u[0] + dz * F.u[1];
    if (Math.abs(dx * F.n[0] + dz * F.n[1]) > 0.3 || sd < 0 || sd > F.len) return null;
    const w = Math.max(BAY * scale, Dr.w + 0.4), k = Math.round((sd - mid) / (BAY * scale));
    const c = Dr.garage ? sd : mid + k * BAY * scale, d0 = Math.max(0, c - w / 2), d1 = Math.min(F.len, c + w / 2);
    return [d0, d1, Dr.garage ? groundAlong(F, d0, d1) + 0.02 + (Dr.h || 2.3) + 0.1 : null];
  }).filter(Boolean);
  // the band of windows' top in each bay: the last storey whose windows fit under the bay's lowest top
  const w = BAY * scale, bayOf = (s) => Math.round((s - mid) / w);
  const snapOf = (k) => {
    let lo = Infinity;
    for (let j = 0; j <= n; j++) if (bayOf(sK[j]) === k || Math.abs(sK[j] - (mid + (k + 0.5) * w)) < 1e-6 || Math.abs(sK[j] - (mid + (k - 0.5) * w)) < 1e-6) lo = Math.min(lo, top[j]);
    let y = storeyFrom(house, -100);
    while (y + st + W.hi + 0.2 <= lo) y += st;
    return y;
  };
  const snaps = new Map();
  for (const s of sK) if (!snaps.has(bayOf(s))) snaps.set(bayOf(s), snapOf(bayOf(s)));
  const bandAt = (s) => snaps.get(bayOf(s)) + W.hi + 0.2;
  const snap = Math.max(...snaps.values());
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
  // (the bays of a run whose windows start and end on the same storeys drawn as one piece: its top and foot are straight,
  // the material lays the bays out from uv, so the merged piece looks the same with fewer triangles)
  const covered = (ba, bb) => Math.max(ba, bb) > house.base + 0.01;
  const clear = Math.max(0.15, (house.plinth || 0) + 0.1);
  const levelsOf = (sa, sb, ba, bb) => {
    // the windows from: over the highest ground along the piece where it stands free, over the part before it elsewhere
    const from = covered(ba, bb) ? Math.max(ba, bb) + 0.3 : groundAlong(F, sa, sb) + clear;
    return { win0: storeyFrom(house, from), bandTop: bandAt((sa + sb) / 2) };
  };
  const pieces = [];
  for (const [ka, kb] of runs) {
    const sa = sK[ka], sb = sK[kb];
    if (sb - sa < 1e-6) continue;
    const lerp = (y0, y1, s) => y0 + ((y1 - y0) * (s - sa)) / (sb - sa), qs = [sa];
    for (let k = Math.floor((sa - mid) / w - 0.5); ; k++) { const q = mid + (k + 0.5) * w; if (q >= sb - 1e-4) break; if (q > sa + 1e-4) qs.push(q); }
    qs.push(sb);
    let last = null;
    for (let i = 0; i + 1 < qs.length; i++) {
      const p = [qs[i], qs[i + 1], lerp(top[ka], top[kb], qs[i]), lerp(top[ka], top[kb], qs[i + 1]), lerp(bot[ka], bot[kb], qs[i]), lerp(bot[ka], bot[kb], qs[i + 1])];
      const L = levelsOf(p[0], p[1], p[4], p[5]);
      if (last && last.L.win0 === L.win0 && last.L.bandTop === L.bandTop && covered(last.p[4], last.p[5]) === covered(p[4], p[5])) {
        last.p[1] = p[1]; last.p[3] = p[3]; last.p[5] = p[5];
      } else {
        last = { p, L };
        pieces.push(last);
      }
    }
  }
  for (const { p: [sa, sb, ta, tb, ba, bb], L: { win0, bandTop } } of pieces) {
    if (ta - ba < 0.01 && tb - bb < 0.01) continue;
    const doorTop = doorBays.length ? Math.max(win0, house.floor) + st : Infinity;
    const levels = [win0, bandTop, tBand, doorTop].filter((y) => Number.isFinite(y)).sort((p, q) => p - q);
    // the piece cut where its top or foot crosses a level
    const T = (s) => ta + ((tb - ta) * (s - sa)) / (sb - sa), Bt = (s) => ba + ((bb - ba) * (s - sa)) / (sb - sa);
    const cuts = [sa, sb];
    for (const L of levels) for (const [ya, yb] of [[ta, tb], [ba, bb]]) {
      if ((ya - L) * (yb - L) < 0) cuts.push(sa + ((L - ya) / (yb - ya)) * (sb - sa));
    }
    for (const [d0, d1] of doorBays) for (const d of [d0, d1]) if (d > sa && d < sb) cuts.push(d);
    // (and where the foot meets the top)
    if ((ta - ba) * (tb - bb) < 0) cuts.push(sa + ((ba - ta) / ((tb - ta) - (bb - ba))) * (sb - sa));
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
        const sm = (s0 + s1) / 2, atDoor = doorBays.some(([d0, d1, top]) => sm > d0 && sm < d1 && ym < (top ?? doorTop));
        const open = ym >= win0 - 1e-6 && ym <= bandTop + 1e-6 && !atDoor;
        const wood = yc >= tBand;
        const colour = wood ? house.timber.colour : part.colour || house.colour;
        const off = (wood ? (open ? TIMBER : -TIMBER) : 0) - (open ? 0 : CLOSED);
        const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
        const V = (y) => vOf(house, y) + off, Uu = (s) => (s - mid) / scale;
        const A0 = Math.min(a0, a1), B0 = Math.min(b0, b1), A1 = Math.max(a0, a1), B1 = Math.max(b0, b1);
        const uvs = [[Uu(s0), V(A0)], [Uu(s1), V(B0)], [Uu(s1), V(B1)], [Uu(s0), V(A1)]];
        const opt = { half: open ? halfCode(hi, house, half) : 0, colour };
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
  // the gable's windows: a storey or two over the band where the gable is wide enough
  if (part.roof !== undefined) {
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
/**
 * A box in a wall's frame with only the faces that are seen (B.box draws all six): `faces` a string of f (the front, out of
 * the wall), k (the back), e (the two ends), t (the top), u (the underside); into the trim in `colour`
 */
function pbox(B, F, s0, s1, o0, o1, y0, y1, colour, faces = 'fetu') {
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, opt = { colour };
  if (faces.includes('f')) B.quad('trim', P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), undefined, opt);
  if (faces.includes('k')) B.quad('trim', P(s1, o0, y0), P(s0, o0, y0), P(s0, o0, y1), P(s1, o0, y1), undefined, opt);
  if (faces.includes('e')) {
    B.quad('trim', P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), undefined, opt);
    B.quad('trim', P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), undefined, opt);
  }
  if (faces.includes('t')) B.quad('trim', P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), undefined, opt);
  if (faces.includes('u')) B.quad('trim', P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), undefined, opt);
}
// A window in a gable: its white frame, a post, its glass (lit at night)
function gableWindow(B, F, s, lo, up) {
  const h = WIN.half;
  pbox(B, F, s - h - 0.07, s + h + 0.07, 0, 0.05, lo - 0.07, up + 0.07, TRIM.frame, 'f');
  pbox(B, F, s - 0.035, s + 0.035, 0.08, 0.11, lo, up, TRIM.frame, 'fe');
  const P = (q, yy) => { const [x, z] = onWall(F, q, 0.08); return [x, yy, z]; };
  B.quad('glass', P(s - h, lo), P(s + h, lo), P(s + h, up), P(s - h, up));
  pbox(B, F, s - h - 0.1, s + h + 0.1, 0, 0.14, lo - 0.12, lo - 0.05, TRIM.sill, 'ft');
}
// A plinth of grey render along a wall's foot, `plinth` m over the ground where the wall stands free
// (sampled every metre, the samples on a straight line within 5 cm drawn as one quad)
function plinth(B, house, F, sK, bot) {
  const h = house.plinth || 0.3, n = Math.max(1, Math.ceil(F.len / 1.0));
  const s = [], g = [], free = [];
  for (let k = 0; k <= n; k++) {
    s.push((F.len * k) / n);
    g.push(Math.max(groundHeight(...onWall(F, s[k], 0.3)) + h, house.base + 0.2));
    free.push(bot[Math.round((k / n) * (sK.length - 1))] <= house.base + 0.01);
  }
  const P = (q, y) => { const [x, z] = onWall(F, q, 0.03); return [x, y, z]; };
  const straight = (a, b) => { for (let k = a + 1; k < b; k++) if (Math.abs(g[a] + ((g[b] - g[a]) * (s[k] - s[a])) / (s[b] - s[a]) - g[k]) > 0.05) return false; return true; };
  let a = 0;
  while (a < n) {
    if (!free[a] || !free[a + 1]) { a++; continue; }
    let b = a + 1;
    while (b < n && free[b + 1] && straight(a, b + 1)) b++;
    B.quad('trim', P(s[a], house.base), P(s[b], house.base), P(s[b], g[b]), P(s[a], g[a]), undefined, { colour: TRIM.plinth });
    a = b;
  }
}

// --- Roofs ------------------------------------------------------------------------------------------------------------------
// A pitched roof as the survey has it: its triangles, the soffit under them, a fascia board along its outline's edges
function roof(B, R) {
  const bucket = SKIN[R.skin] || 'roof';
  let cx = 0, cz = 0, cy = Infinity;
  for (const t of R.tris) {
    const p = [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)];
    triUp(B, bucket, p, true);
    triUp(B, 'trim', p.map((q) => [q[0], q[1] - 0.1, q[2]]), false, { colour: TRIM.soffit });
    for (const q of p) { cx += q[0] / (3 * R.tris.length); cz += q[2] / (3 * R.tris.length); cy = Math.min(cy, q[1]); }
  }
  for (const [a, b] of roofEdges(R)) {
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.05) continue;
    quadOut(B, 'trim', [[a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]], [b[0], b[1] - 0.26, b[2]], [a[0], a[1] - 0.26, a[2]]], [cx, cy - 1, cz], { colour: TRIM.fascia });
  }
}

// The rail kinds: a parapet of upright boards (the chalets'); `pitch` the boards' spacing (m), drawn by the walls' material
// on one panel (no rods: they cost triangles and shimmer)
const RAILS = {
  timber: { slab: TRIM.timber, panel: TRIM.timber, rail: TRIM.timber, pitch: 0.16 }
};
/**
 * A panel of upright boards in the walls' material: its two faces `o` before a frame's stretch a → b, from y0 to y1, closed
 * (no windows); its boards from v (metres along it over `pitch`, so the material's courses stand upright)
 */
function panel(B, G, a, b, o, y0, y1, colour, pitch) {
  const P = (s, oo, y) => { const [x, z] = onWall(G, s, oo); return [x, y, z]; };
  const v = (s) => (s * 0.2) / pitch - CLOSED - TIMBER, opt = { half: 0, colour };
  B.quad('walls', P(a, o, y0), P(b, o, y0), P(b, o, y1), P(a, o, y1), [[0, v(a)], [0, v(b)], [1, v(b)], [1, v(a)]], opt);
  B.quad('walls', P(b, o - 0.03, y0), P(a, o - 0.03, y0), P(a, o - 0.03, y1), P(b, o - 0.03, y1), [[0, v(b)], [0, v(a)], [1, v(a)], [1, v(b)]], opt);
}
// A railing along a frame's stretch a → b, `o` before it, from the floor `y`: a panel of boards under a handrail, no posts
// (a balcony's short sides without the handrail: it is not seen at their length)
function railing(B, G, a, b, o, y, K, handrail = true) {
  const rh = 1.0;
  if (b - a < 0.05) return;
  if (handrail) pbox(B, G, a - 0.03, b + 0.03, o - 0.07, o + 0.02, y + rh - 0.07, y + rh, K.rail, 'f');
  panel(B, G, a, b, o, y + 0.02, y + rh - 0.07, K.panel, K.pitch);
}
// A balcony: its slab out of the wall, a railing along its front; on a single storey a railing on its short sides too, in
// a stack of storeys over each other a fin of the house's render at each end from the lowest slab to over the top railing
function balcony(B, house, Bl) {
  const F = wallOut(house, Bl.on[0], Bl.on[1]), K = RAILS[Bl.rail] || RAILS.timber, d = Bl.depth, st = storeyOf(house);
  const floors = [...Bl.floors].sort((p, q) => p - q), runs = [];
  for (const y of floors) {
    const r = runs[runs.length - 1];
    if (r && Math.abs(y - r[r.length - 1] - st) < 0.05) r.push(y); else runs.push([y]);
  }
  for (const run of runs) {
    for (const y of run) {
      pbox(B, F, Bl.s0, Bl.s1, 0, d, y - 0.2, y, K.slab, 'ftu');
      railing(B, F, Bl.s0, Bl.s1, d, y, K);
      if (run.length > 1) continue;
      railing(B, wallFrame(onWall(F, Bl.s0, 0), onWall(F, Bl.s0, d)), 0.05, d - 0.05, 0, y, K, false);
      railing(B, wallFrame(onWall(F, Bl.s1, d), onWall(F, Bl.s1, 0)), 0.05, d - 0.05, 0, y, K, false);
    }
    if (run.length < 2) continue;
    const y0 = run[0] - 0.2, y1 = run[run.length - 1] + 1.1, colour = house.colour;
    pbox(B, F, Bl.s0 - 0.16, Bl.s0, 0, d + 0.02, y0, y1, colour, 'fet');
    pbox(B, F, Bl.s1, Bl.s1 + 0.16, 0, d + 0.02, y0, y1, colour, 'fet');
  }
}

/** A door's sill: on the ground before it, or the house's floor where that lies higher */
export function doorSill(house, F, Dr) {
  return Math.max(groundAlong(F, Dr.s - Dr.w / 2, Dr.s + Dr.w / 2) + 0.12, house.floor);
}
// A door: a box in its colour in a frame, a step before it, a canopy over it; a garage's: a panelled up-and-over door
function door(B, house, Dr) {
  const F = wallOut(house, Dr.on[0], Dr.on[1]), h = Dr.w / 2;
  if (Dr.garage) {
    const g = groundAlong(F, Dr.s - h, Dr.s + h) + 0.02, top = g + (Dr.h || 2.3);
    pbox(B, F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.04, g, top + 0.08, TRIM.sill, 'f');
    pbox(B, F, Dr.s - h, Dr.s + h, 0.04, 0.07, g, top, Dr.colour, 'f');
    for (let y = g + 0.45; y < top - 0.1; y += 0.45) pbox(B, F, Dr.s - h + 0.05, Dr.s + h - 0.05, 0.07, 0.085, y - 0.03, y, TRIM.metal, 'f');
    return;
  }
  const g = doorSill(house, F, Dr), dh = 2.25;
  pbox(B, F, Dr.s - h - 0.08, Dr.s + h + 0.08, 0, 0.05, g, g + dh + 0.1, TRIM.sill, 'f');
  pbox(B, F, Dr.s - h, Dr.s + h, 0.05, 0.08, g, g + dh, Dr.colour, 'f');
  pbox(B, F, Dr.s - h - 0.2, Dr.s + h + 0.2, 0, 0.4, house.base, g, TRIM.concrete, 'fet');
  pbox(B, F, Dr.s - h - 0.45, Dr.s + h + 0.45, 0, 1.0, g + dh + 0.35, g + dh + 0.5, TRIM.timber, 'ftu');
}

// A railing round a flat roof (a terrace): a parapet of boards in the railing's colour along its free edges
function terrace(B, part) {
  const R = outwardRing(part.ring);
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.5) continue;
    const [x, z] = onWall(F, F.len / 2, 0.3);
    if (coverAt(part, x, z) >= part.top - 0.05) continue;
    railing(B, F, 0, F.len, -0.06, part.top, { rail: part.railing, panel: part.railing, pitch: 0.16 });
  }
}

// A chimney: a rendered stack from under the roof to `top`, its dark cap
function chimney(B, house, [x, z, top]) {
  const F = wallFrame([x - 0.35, z], [x + 0.35, z]);
  let low = Infinity;
  for (const [dx, dz] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) {
    for (const R of house.roofs) { const y = roofY(R, x + dx, z + dz); if (y !== null) low = Math.min(low, y); }
  }
  if (!Number.isFinite(low)) return;
  pbox(B, F, 0, 0.7, -0.3, 0.3, low - 0.2, top, TRIM.chimney, 'fke');
  pbox(B, F, -0.08, 0.78, -0.38, 0.38, top, top + 0.1, TRIM.cap, 'fket');
}

// --- The HCD training hall ----------------------------------------------------------------------------------------------
// A diagonal of the frame before a wall: from (sA, yA) to (sB, yB) in its frame, `hw` m each side of its line along the
// wall, `o` m out of it: its front and its two sides into the trim
function diagonal(B, F, sA, yA, sB, yB, hw, o, colour) {
  const P = (s, oo, y) => { const [x, z] = onWall(F, s, oo); return [x, y, z]; };
  const c = P((sA + sB) / 2, o / 2, (yA + yB) / 2), opt = { colour };
  quadOut(B, 'trim', [P(sA - hw, o, yA), P(sA + hw, o, yA), P(sB + hw, o, yB), P(sB - hw, o, yB)], c, opt);
  quadOut(B, 'trim', [P(sA - hw, 0, yA), P(sA - hw, o, yA), P(sB - hw, o, yB), P(sB - hw, 0, yB)], c, opt);
  quadOut(B, 'trim', [P(sA + hw, 0, yA), P(sA + hw, o, yA), P(sB + hw, o, yB), P(sB + hw, 0, yB)], c, opt);
}
/** A flat quad in `bucket` facing up whichever way its corners run */
function quadUp(B, bucket, [a, b, c, d], uvs, opt = {}) {
  const n = cross(sub(b, a), sub(d, a));
  if (n[1] >= 0) B.quad(bucket, a, b, c, d, uvs, opt);
  else B.quad(bucket, a, d, c, b, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], opt);
}
// The training hall: its four walls of polycarbonate (one quad each, uv metres along and up), the frame's zig-zag before
// them and a post at each corner, a dark plinth along their foot, the roof with the canopy (gravel, PV, a few units), the
// fascia round it and its underside, the canopy's posts with a beam back to the wall each, the deck, the doors, the emblem.
// The posts' colliders: a box each, at world heights (the walls stand on the registered outline)
function hall(B, colliders) {
  const walls = hallWalls(), yt = HALL.top, yf = hallSoffit(), o = HALL.proud, hw = HALL.member / 2;
  const base = Math.min(...HALL.ground.map(([x, z]) => groundHeight(x, z))) - 0.6;
  const deckOf = (wi) => HALL.deck.find((d) => d.wall === wi);
  walls.forEach((F, wi) => {
    const P = (s, y, oo = 0) => { const [x, z] = onWall(F, s, oo); return [x, y, z]; };
    const top = yf + 0.3;
    B.quad('poly', P(0, base), P(F.len, base), P(F.len, top), P(0, top), [[0, base], [F.len, base], [F.len, top], [0, top]]);
    // the zig-zag: from each top down to the bottom halfway to the next and up again (the ends clear of the corner posts)
    const n = HALL.vees[wi], w = F.len / n, end = (s) => Math.min(F.len - hw - 0.45, Math.max(hw + 0.45, s));
    for (let k = 0; k < n; k++) {
      const sb = (k + 0.5) * w, g = groundHeight(...onWall(F, sb, 0.5)) - 0.15;
      diagonal(B, F, end(k * w), yf, sb, g, hw, o, TRIM.black);
      diagonal(B, F, end((k + 1) * w), yf, sb, g, hw, o, TRIM.black);
    }
    // (the corner post at the wall's start: the next wall's start is this one's end)
    pbox(B, F, 0, 0.45, 0, o, base, yf, TRIM.black, 'fe');
    // the plinth: a dark band 0.3 m over the ground, in pieces of ~4 m
    const m = Math.max(1, Math.round(F.len / 4));
    for (let k = 0; k < m; k++) {
      const s0 = (F.len * k) / m, s1 = (F.len * (k + 1)) / m;
      const g0 = groundHeight(...onWall(F, s0, 0.5)) + 0.3, g1 = groundHeight(...onWall(F, s1, 0.5)) + 0.3;
      B.quad('trim', P(s0, base, 0.02), P(s1, base, 0.02), P(s1, g1, 0.02), P(s0, g0, 0.02), undefined, { colour: TRIM.black });
    }
    // the deck: a step of larch along the foot, its top over the ground in pieces of ~4 m
    const D = deckOf(wi);
    if (D) {
      for (let k = 0; k < m; k++) {
        const s0 = (F.len * k) / m, s1 = (F.len * (k + 1)) / m, g = groundHeight(...onWall(F, (s0 + s1) / 2, D.depth / 2));
        pbox(B, F, s0, s1, 0, D.depth, g - 0.3, g + D.h, TRIM.deck, 'fte');
      }
    }
  });
  // the doors: white double doors in a frame, their sill on the deck or the ground
  for (const [wi, s] of HALL.doors) {
    const F = walls[wi], D = deckOf(wi), h = HALL.door.w / 2;
    const y0 = groundHeight(...onWall(F, s, D ? D.depth / 2 : 0.5)) + (D ? D.h : 0.05), y1 = y0 + HALL.door.h;
    pbox(B, F, s - h - 0.12, s + h + 0.12, 0, 0.06, y0, y1 + 0.12, TRIM.doorFrame, 'fet');
    pbox(B, F, s - h, s + h, 0.06, 0.09, y0, y1, TRIM.door, 'f');
    pbox(B, F, s - 0.02, s + 0.02, 0.09, 0.1, y0, y1, TRIM.doorJoint, 'f');
  }
  // the emblem on the short wall to the hard court, before the frame
  const E = HALL.emblem, Fe = walls[E.wall], ye = yf - E.below;
  B.decal(Fe, E.s - E.r, E.s + E.r, o + 0.03, ye - E.r, ye + E.r, 'hcd');
  // the roof: gravel over the outline with the canopy, the fascia round it, its underside
  const RR = outwardRing(hallRoof());
  flatRoof(B, RR, yt, { bucket: 'sheet' });
  flatFace(B, RR, yf, false, TRIM.hallSoffit);
  for (let i = 0; i < RR.length; i++) {
    const G = wallFrame(RR[i], RR[(i + 1) % RR.length]);
    pbox(B, G, 0, G.len, -0.25, 0, yf, yt + 0.08, TRIM.hallFascia, 'ftu');
  }
  // the PV: two fields along the canopy's wall, an aisle between them, 3 m clear of the edges; the units in the aisle
  const Fc = walls[HALL.canopy.wall], across = walls[(HALL.canopy.wall + 1) % 4].len;
  const R = (s, oo, y) => { const [x, z] = onWall(Fc, s, oo); return [x, y, z]; };
  const aisle = -across / 2, yp = yt + 0.14;
  for (const [o0, o1] of [[-2, aisle + 1.5], [aisle - 1.5, -across + 2]]) {
    const s0 = 3, s1 = Fc.len - 3;
    quadUp(B, 'pv', [R(s0, o0, yp), R(s1, o0, yp), R(s1, o1, yp), R(s0, o1, yp)], [[s0, o0], [s1, o0], [s1, o1], [s0, o1]]);
  }
  for (const s of [Fc.len * 0.3, Fc.len * 0.62]) {
    pbox(B, Fc, s - 0.7, s + 0.7, aisle - 0.7, aisle + 0.7, yt, yt + 0.9, TRIM.unit, 'fket');
    pbox(B, Fc, s - 0.85, s + 0.85, aisle - 0.85, aisle + 0.85, yt + 0.9, yt + 1.15, TRIM.unitCap, 'fketu');
  }
  pbox(B, Fc, Fc.len - 9, Fc.len - 4, aisle - 1.2, aisle + 1.2, yt, yt + 0.6, TRIM.unitCap, 'fket');
  // the canopy: a post under each top of its wall's zig-zag, a beam from each back to the wall under the soffit
  const P2 = HALL.canopy.post / 2;
  for (const [k, [x, z]] of hallPosts().entries()) {
    const g = groundHeight(x, z);
    const G = wallFrame([x - Fc.u[0] * P2, z - Fc.u[1] * P2], [x + Fc.u[0] * P2, z + Fc.u[1] * P2]);
    pbox(B, G, 0, HALL.canopy.post, -P2, P2, g - 0.3, yf, TRIM.black, 'fke');
    colliders.push(obb(x, z, P2 + 0.03, P2 + 0.03, Fc.u[0], -Fc.u[1], g - 0.3, yf));
    const s = (Fc.len * k) / HALL.vees[HALL.canopy.wall];
    pbox(B, Fc, s - 0.15, s + 0.15, 0, HALL.canopy.depth, yf - 0.7, yf, TRIM.black, 'eu');
  }
}

/** A thin oriented box collider at world heights (js/buildings.js): its middle, half sizes, the long axis (cs, −sn) */
function obb(cx, cz, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/** The camera spots for a look at the houses */
export { VIEWS } from './nachzuegler-data.js';

/**
 * Builds the houses and the HCD training hall into `scene`. Returns { group, colliders }: the houses' and the hall's walls
 * stand on their surveyed outlines (js/landmarks.js), so they need no collider of their own (the balconies hang over the
 * ground, the doors' steps stand within 0.4 m of the walls); the hall's canopy posts return a box each.
 */
export function buildNachzuegler(scene) {
  const root = new THREE.Group();
  root.name = 'Nachzuegler';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'walls', name: 'Nachzuegler' }), M = materials();
  const colliders = [];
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
    for (const R of house.roofs) roof(B, R);
    stepWalls(B, house, (y) => vOf(house, y) - CLOSED);
    for (const Bl of house.balconies || []) balcony(B, house, Bl);
    for (const Dr of house.doors || []) door(B, house, Dr);
    for (const Ch of house.chimneys || []) chimney(B, house, Ch);
    for (const Lt of house.letters || []) {
      const F = wallOut(house, Lt.on[0], Lt.on[1]);
      B.decal(F, Lt.s - Lt.w / 2, Lt.s + Lt.w / 2, 0.04, Lt.y0, Lt.y1, Lt.key);
    }
  });
  hall(B, colliders);
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders };
}
