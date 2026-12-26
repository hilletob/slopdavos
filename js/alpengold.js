import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, length, max, min, mix, positionView, smoothstep, step, uv, vec2, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, worldNoise } from './building-kit.js';
import {
  ALPENGOLD, denseRing, entranceFrame, floorY, footprintRing, freePoint, freeSegment, onWall, outwardRing, planAt, planPoint,
  scaleAt, shellRing, wallFrame
} from './alpengold-data.js';

export { ALPENGOLD };

// The AlpenGold Hotel rebuilt by hand (js/alpengold-data.js), standing in for its swissBUILDINGS3D volumes, which the
// streamed tiles drew as a white faceted dome over white slabs: the "golden egg", a smooth shell over the surveyed plan
// (one ring of vertices a floor, the plan scaled by the surveyed profile) in a gold-champagne metal, its lattice drawn
// by the shell's material from uv (u the bays round, v the floors): a band a floor, an opening a bay with rounded
// corners, the members between them leaning one way on one floor and the other way on the next (the net of diagonals
// the photographs show), the window set back in each opening, rooms lit here and there at night. Under the shell the
// glazed storey with its white V columns where it stands free over the valley side, a plinth where the shell meets the
// hillside, the entrance with the name on its canopy on the drive, the crown with its railing, the lift's head, the
// chimney and a plant room. Five meshes: the shell, the glass, the roofs, the trim (one vertex-coloured mesh) and the
// lettering (one canvas atlas).

excludeBuildings(ALPENGOLD.exclude);
SHOP_EXCLUSIONS.add(ALPENGOLD.osm); // (its name on the entrance's canopy, below)
// (the player's walls on the glazed storey's glass and the shell where it meets the ground, not on OSM's outline:
// js/landmarks.js)
SURVEYED_FOOTPRINTS.set(ALPENGOLD.osm, [footprintRing()]);

const A = ALPENGOLD;
const N = A.segments, NB = A.bays;
// The lattice in the shell's uv (u in bays, v in floors): the opening's middle up its floor, its half height and half
// width (m, at the widest), its corners' radius, how far the members lean over a floor (in bays)
const BAY_M = 4.6;
const OPEN = { mid: 0.54, hy: 0.82, hx: 1.7, r: 0.5, lean: 0.16 };
// closed bays carry v − CLOSED
const CLOSED = 100;

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const GOLD = [0.55, 0.42, 0.2];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.5, 0.5, 0.485], 0.55, 0.3);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the gold with a dark opening a bay and floor, lit at night, js/landmark-buildings.js SIMPLE_SKINS)
    const lo = OPEN.mid - OPEN.hy / A.storey, hi = OPEN.mid + OPEN.hy / A.storey;
    M.shell = SIMPLE_SKINS.windowed([0.5, 0.38, 0.17], 1, lo, hi, 0.45, 0.35, { bay: 1, half: OPEN.hx / BAY_M, at: 0.5 });
    M.glass = SIMPLE_SKINS.glow([0.1, 0.13, 0.14], 0.1, 0.7, [1.0, 0.8, 0.55], 0.5);
    return M;
  }
  const U = uv().x, V = uv().y;
  const fine = fade(25, 80);
  const glow = nightGlow();
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.38, metalness: 0.6 });
    const k = floor(V), f = fract(V);
    // the members lean one way on even floors and the other on odd ones: the openings' sides slant, the bands between
    // them zigzag up the shell
    const sgn = fract(k.mul(0.5)).mul(4).sub(1);
    const us = U.sub(sgn.mul(OPEN.lean).mul(f.sub(0.5)));
    const bay = floor(us), px = fract(us).sub(0.5).mul(BAY_M), py = f.sub(OPEN.mid).mul(A.storey);
    // a rounded rectangle's distance (m; < 0 inside)
    const box = (hx, hy, r) => {
      const q = vec2(abs(px), abs(py)).sub(vec2(hx - r, hy - r));
      return length(max(q, vec2(0, 0))).add(min(max(q.x, q.y), float(0))).sub(r);
    };
    // (the edges a little softer far off: no shimmer)
    const e = positionView.z.negate().mul(0.004).add(0.03);
    const shut = step(0, V);
    const d = box(OPEN.hx, OPEN.hy, OPEN.r);
    const open = smoothstep(e, e.negate(), d).mul(shut);
    // the window set back in the opening: under a deep soffit, the reveals at its sides
    const glass = smoothstep(e, e.negate(), box(OPEN.hx - 0.3, OPEN.hy - 0.22, 0.12).max(py.sub(OPEN.hy - 0.45))).mul(shut);
    const reveal = mix(vec3(0.24, 0.18, 0.085), vec3(0.075, 0.056, 0.028), smoothstep(-OPEN.hy, OPEN.hy, py));
    // the band rolls into the opening: darker towards its edge
    const shade = mix(float(0.74), float(1), smoothstep(0, 0.55, d));
    const gold = vec3(...GOLD).mul(worldNoise(0.18).mul(0.12).add(0.94)).mul(shade);
    // the rooms' windows: a frame and a post every 1.3 m, a curtain drawn in some
    const id = hash(bay.mul(37.7).add(k.mul(91.3)));
    const posts = smoothstep(0.05, 0.025, abs(fract(px.div(1.3).add(0.5)).sub(0.5)).mul(1.3)).mul(fine);
    const drawn = step(0.62, id).mul(mix(float(0.3), float(0.9), hash(id.mul(17.1))));
    const top = OPEN.hy - 0.45, foot = -OPEN.hy + 0.22;
    const blind = step(float(top).sub(drawn.mul(top - foot)), py).mul(glass);
    const glassC = mix(vec3(0.022, 0.03, 0.038), vec3(0.07, 0.085, 0.1), worldNoise(0.06));
    let c = mix(gold, reveal, open);
    c = mix(c, glassC, glass);
    c = mix(c, vec3(0.36, 0.33, 0.28), blind);
    c = mix(c, vec3(0.09, 0.08, 0.065), posts.mul(glass));
    m.colorNode = c;
    const shiny = glass.mul(float(1).sub(blind));
    m.roughnessNode = mix(mix(float(0.38), float(0.55), open), float(0.08), shiny);
    m.metalnessNode = mix(mix(float(0.6), float(0.45), open), float(0.4), shiny);
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay, k, 23, { share: 0.3, late: 0.07, tone: twoTones([1.0, 0.76, 0.48], [0.88, 0.92, 1.0], 0.85) })
      .mul(glass).mul(mix(float(1), float(0.45), blind)).mul(glow.mul(1.2));
    M.shell = m;
  }
  // The glazed storey and the entrance: dark bronze posts every 1.6 m, a rail at 2.9 m, warm behind at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.8 });
    const mu = abs(fract(U.div(1.6)).sub(0.5)), mv = abs(fract(V.div(2.9)).sub(0.5));
    const frame = smoothstep(0.455, 0.47, mu).max(smoothstep(0.47, 0.48, mv)).mul(fade(60, 240).mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.6)).mul(13.1).add(floor(V.div(2.9)).mul(7.3)));
    m.colorNode = mix(mix(vec3(0.06, 0.08, 0.09), vec3(0.13, 0.16, 0.17), paneId), vec3(0.1, 0.085, 0.06), frame);
    m.roughnessNode = mix(float(0.1), float(0.5), frame);
    m.metalnessNode = mix(float(0.8), float(0.3), frame);
    m.emissiveNode = vec3(1.0, 0.78, 0.5).mul(float(1).sub(frame)).mul(paneId.mul(0.35).add(0.65)).mul(glow.mul(0.6));
    M.glass = m;
  }
  return M;
}

// --- The name on the canopy: one canvas atlas -----------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 128];
export const ATLAS = { name: [0, 0, 1024, 72] };

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  cell('name', (w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e2c98c';
    g.font = '600 50px Helvetica, Arial, sans-serif';
    g.fillText('AlpenGold Hotel', w / 2, h / 2 + 2, w - 60);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  white: [0.62, 0.62, 0.6], soffit: [0.5, 0.46, 0.36], plinth: [0.3, 0.3, 0.29], rail: [0.34, 0.35, 0.36],
  bronze: [0.07, 0.06, 0.045], canopy: [0.08, 0.07, 0.055], plant: [0.52, 0.52, 0.51], paving: [0.3, 0.29, 0.27],
  pipeTop: [0.12, 0.12, 0.12]
};

// A quad facing `out` (any vector on its outer side), into a bucket: the trim's with a colour, the others' with uv
function faceOut(B, bucket, a, b, c, d, out, uvs, colour = null) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
  const q = flip ? [a, d, c, b] : [a, b, c, d];
  const w = uvs ? (flip ? [uvs[0], uvs[3], uvs[2], uvs[1]] : uvs) : undefined;
  B.quad(bucket, q[0], q[1], q[2], q[3], w, { colour });
}

// Smooth quads: the shell's and the crown's rings, each vertex its own normal (the surface's, from the plan and the
// profile)
function pushSmooth(B, bucket, verts) {
  const b = B.bucket(bucket);
  for (const v of verts) {
    b.pos.push(v.p[0], v.p[1], v.p[2]); b.nrm.push(v.n[0], v.n[1], v.n[2]); b.uv.push(v.uv[0], v.uv[1]); b.half.push(0);
  }
}
// The shell's point i at height y: { p, n }
function shellVertex(i, y) {
  const [cx, cz] = A.centre, s = scaleAt(y), h = 0.05;
  const ds = (scaleAt(y + h) - scaleAt(y - h)) / (2 * h);
  const r = planPoint(i, 1), p0 = planPoint(i - 1, 1), p1 = planPoint(i + 1, 1);
  const rx = r[0] - cx, rz = r[1] - cz;
  // the tangents: round the ring, and up the profile
  const t1 = [(p1[0] - p0[0]) * s, 0, (p1[1] - p0[1]) * s], t2 = [rx * ds, 1, rz * ds];
  let n = [t1[1] * t2[2] - t1[2] * t2[1], t1[2] * t2[0] - t1[0] * t2[2], t1[0] * t2[1] - t1[1] * t2[0]];
  if (n[0] * rx + n[2] * rz < 0) n = n.map((v) => -v);
  const l = Math.hypot(...n);
  return { p: [cx + rx * s, y, cz + rz * s], n: n.map((v) => v / l) };
}
function smoothBand(B, bucket, y0, y1, uvOf) {
  for (let i = 0; i < N; i++) {
    const a = shellVertex(i, y0), b = shellVertex(i + 1, y0), c = shellVertex(i + 1, y1), d = shellVertex(i, y1);
    const [ua, ub, uc, ud] = uvOf(i);
    const V = (v, w) => ({ ...v, uv: w });
    pushSmooth(B, bucket, [V(a, ua), V(b, ub), V(c, uc), V(a, ua), V(c, uc), V(d, ud)]);
  }
}

// The bays of the lowest floor closed where the ground comes up to its sills (the hillside), or the entrance is
function closedBays() {
  const sill = floorY(0) + (OPEN.mid * A.storey - OPEN.hy) - 0.25, closed = new Set();
  const E = entranceFrame();
  for (let j = 0; j < NB; j++) {
    let g = -Infinity;
    for (let t = 2 * j; t <= 2 * j + 2; t += 0.5) g = Math.max(g, groundHeight(...planAt(t, scaleAt(A.foot) + 0.02)));
    const [mx, mz] = planAt(2 * j + 1, scaleAt(floorY(0.5)));
    const s = (mx - E.F.a[0]) * E.F.u[0] + (mz - E.F.a[1]) * E.F.u[1], o = (mx - E.F.a[0]) * E.F.n[0] + (mz - E.F.a[1]) * E.F.n[1];
    if (g > sill || (s > -2.5 && s < E.len + 2.5 && Math.abs(o) < 4)) closed.add(j);
  }
  return closed;
}

// The shell: a band of quads a floor, smooth; u the bays round (two quads a bay), v the floors
function buildShell(B) {
  const closed = closedBays();
  for (let k = 0; k < A.storeys; k++) {
    smoothBand(B, 'shell', floorY(k), floorY(k + 1), (i) => {
      const u0 = (i / N) * NB, u1 = ((i + 1) / N) * NB;
      const off = k === 0 && closed.has(Math.floor(i / 2)) ? CLOSED : 0;
      return [[u0, k - off], [u1, k - off], [u1, k + 1 - off], [u0, k + 1 - off]];
    });
  }
  // the crown: the metal sloping in over the last floor to the roof zone (the roofs' mesh: snow on it in winter), the
  // roof zone, its railing
  const rings = [floorY(A.storeys), 80.6, 81.8, A.roof];
  for (let r = 0; r + 1 < rings.length; r++) smoothBand(B, 'roof', rings[r], rings[r + 1], () => [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const top = shellRing(A.roof);
  flatRoof(B, top, A.roof);
  for (let i = 0; i < N; i++) {
    const F = wallFrame(top[i], top[(i + 1) % N]);
    B.box('trim', F, 0, F.len, -0.42, -0.36, A.roof + 1.0, A.roof + 1.06, C.rail);
    B.box('trim', F, 0, F.len, -0.41, -0.37, A.roof + 0.5, A.roof + 0.53, C.rail);
    if (i % 3 === 0) B.box('trim', F, 0, 0.06, -0.42, -0.36, A.roof, A.roof + 1.0, C.rail);
  }
}

// The ground along the plan's segment i at scale s: [lowest, highest]
function groundSpan(i, s) {
  let lo = Infinity, hi = -Infinity;
  for (let t = i; t <= i + 1.001; t += 0.25) { const g = groundHeight(...planAt(t, s)); lo = Math.min(lo, g); hi = Math.max(hi, g); }
  return [lo, hi];
}

// Under the shell: the glazed storey where it stands free (glass from the ground up to the shell's foot, a concrete
// plinth under the glass where the ground falls along it, the shell's soffit over it), the plinth under the shell's
// foot where the shell meets the ground, the white V columns; returns the columns' feet (for the colliders)
function buildLegs(B) {
  const L = A.legs, sFoot = scaleAt(A.foot), y1 = A.foot, feet = [];
  const P = (xz, y) => [xz[0], y, xz[1]];
  const outOf = (xz) => [xz[0] - A.centre[0], 0, xz[1] - A.centre[1]];
  let along = 0;
  for (let i = 0; i < N; i++) {
    const a = planPoint(i, L.glass), b = planPoint(i + 1, L.glass), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (freeSegment(i)) {
      const [lo, hi] = groundSpan(i, L.glass), g0 = hi + 0.05;
      faceOut(B, 'glass', P(a, g0), P(b, g0), P(b, y1), P(a, y1), outOf(mid), [[along, g0 - A.base], [along + len, g0 - A.base], [along + len, y1 - A.base], [along, y1 - A.base]]);
      if (g0 - lo > 0.05) faceOut(B, 'trim', P(a, lo - 0.4), P(b, lo - 0.4), P(b, g0), P(a, g0), outOf(mid), null, C.plinth);
      // the soffit from the glass out to the shell's foot
      const fa = planPoint(i, sFoot), fb = planPoint(i + 1, sFoot);
      faceOut(B, 'trim', P(a, y1), P(b, y1), P(fb, y1), P(fa, y1), [0, -1, 0], null, C.soffit);
    } else {
      const fa = planPoint(i, sFoot), fb = planPoint(i + 1, sFoot);
      const [lo] = groundSpan(i, sFoot);
      if (lo < y1 - 0.05) faceOut(B, 'trim', P(fa, lo - 0.4), P(fb, lo - 0.4), P(fb, y1), P(fa, y1), outOf(mid), null, C.plinth);
    }
    along += len;
  }
  // the plinth's ends where the glazed storey begins and ends: from the glass out to the shell's foot
  for (const i of L.free) {
    const a = planPoint(i, L.glass), b = planPoint(i, sFoot);
    const lo = Math.min(groundHeight(...a), groundHeight(...b)) - 0.4;
    const t = [planPoint(i + 1, 1)[0] - planPoint(i - 1, 1)[0], 0, planPoint(i + 1, 1)[1] - planPoint(i - 1, 1)[1]];
    for (const sg of [1, -1]) faceOut(B, 'trim', P(a, lo), P(b, lo), P(b, y1), P(a, y1), t.map((v) => v * sg), null, C.plinth);
  }
  // the V columns: a foot on the terrace, two arms up to the shell's foot
  for (let i = L.free[0] + 1; i <= L.free[1] - 1; i++) {
    if (i % L.every || !freePoint(i - 2) || !freePoint(i + 2)) continue;
    const f = planPoint(i, L.column), g = groundHeight(...f);
    if (g > A.foot - 3) continue;
    for (const sg of [-1, 1]) strut(B, [f[0], g - 0.3, f[1]], P(planAt(i + sg * L.arm, L.column + 0.01), y1 + 0.05), outOf(f), 0.5, 0.42, C.white);
    feet.push({ x: f[0], z: f[1], y: g, t: [planPoint(i + 1, 1)[0] - planPoint(i - 1, 1)[0], planPoint(i + 1, 1)[1] - planPoint(i - 1, 1)[1]] });
  }
  return feet;
}

// A strut from p to q, w wide (across `side`, a horizontal vector) and d deep
function strut(B, p, q, side, w, d, colour) {
  const ax = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], al = Math.hypot(...ax), a = ax.map((v) => v / al);
  const sl = Math.hypot(...side), s0 = side.map((v) => v / sl);
  // e1 ⟂ the axis in the plane of the side, e2 ⟂ both
  const k = s0[0] * a[0] + s0[1] * a[1] + s0[2] * a[2];
  let e1 = [s0[0] - a[0] * k, s0[1] - a[1] * k, s0[2] - a[2] * k];
  const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1);
  const e2 = [a[1] * e1[2] - a[2] * e1[1], a[2] * e1[0] - a[0] * e1[2], a[0] * e1[1] - a[1] * e1[0]];
  const at = (o, i, j) => [o[0] + e1[0] * i * d / 2 + e2[0] * j * w / 2, o[1] + e1[1] * i * d / 2 + e2[1] * j * w / 2, o[2] + e1[2] * i * d / 2 + e2[2] * j * w / 2];
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let c = 0; c < 4; c++) {
    const [i0, j0] = corners[c], [i1, j1] = corners[(c + 1) % 4];
    const out = [e1[0] * (i0 + i1) + e2[0] * (j0 + j1), e1[1] * (i0 + i1) + e2[1] * (j0 + j1), e1[2] * (i0 + i1) + e2[2] * (j0 + j1)];
    faceOut(B, 'trim', at(p, i0, j0), at(p, i1, j1), at(q, i1, j1), at(q, i0, j0), out, null, colour);
  }
}

// The entrance on the drive: a glazed front in the shell's lowest floor, a dark canopy with the name, two posts;
// returns the posts (for the colliders)
function buildEntrance(B) {
  const E = A.entrance, { F, len, offset } = entranceFrame();
  let g0 = -Infinity;
  for (let s = 0; s <= len + 0.01; s += 0.5) g0 = Math.max(g0, groundHeight(...onWall(F, s, 0.6)));
  const y0 = g0 + 0.05, yT = y0 + E.height, back = offset(y0) - 0.4, front = offset(yT + 0.5) + 0.15;
  // the frame round the opening and the glass in it, the doors' posts
  B.box('trim', F, -0.25, len + 0.25, back, front, g0 - 0.4, y0, C.plinth);
  B.box('trim', F, -0.25, 0, back, front, y0, yT + 0.3, C.bronze);
  B.box('trim', F, len, len + 0.25, back, front, y0, yT + 0.3, C.bronze);
  B.box('trim', F, 0, len, back, front, yT, yT + 0.3, C.bronze);
  const P = (s, y) => { const [x, z] = onWall(F, s, front - 0.05); return [x, y, z]; };
  B.quad('glass', P(0, y0), P(len, y0), P(len, yT), P(0, yT), [[0, 0], [len, 0], [len, yT - y0], [0, yT - y0]]);
  for (const s of [len / 2 - 1.3, len / 2, len / 2 + 1.3]) B.box('trim', F, s - 0.05, s + 0.05, front - 0.05, front + 0.03, y0, yT, C.bronze);
  // the canopy: its back in the shell, the name on its front
  const c0 = yT + 0.3, c1 = c0 + 0.55, out = front + E.canopy;
  B.box('trim', F, -0.7, len + 0.7, back, out, c0, c1, C.canopy, { top: 'roof' });
  B.decal(F, 0.2, len - 0.2, out + 0.02, c0 + 0.06, c1 - 0.06, 'name');
  const posts = [];
  for (const s of [-0.45, len + 0.45]) {
    const [px, pz] = onWall(F, s, out - 0.3), gp = groundHeight(px, pz);
    B.box('trim', F, s - 0.07, s + 0.07, out - 0.37, out - 0.23, gp - 0.3, c0, C.bronze);
    posts.push({ x: px, z: pz, y: gp, t: F.u });
  }
  return posts;
}

// On the crown: the lift's head, the chimney, the plant room
function buildCrown(B) {
  const H = A.liftHead, ring = outwardRing(H.ring);
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    B.box('trim', F, 0, F.len, -0.05, 0, H.base, H.top, C.plant);
  }
  flatRoof(B, ring, H.top);
  const Ch = A.chimney, sides = 10;
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
    const p = (a, y) => [Ch.x + Math.cos(a) * Ch.r, y, Ch.z + Math.sin(a) * Ch.r];
    const am = (a0 + a1) / 2, out = [Math.cos(am), 0, Math.sin(am)];
    faceOut(B, 'trim', p(a0, A.roof - 0.2), p(a1, A.roof - 0.2), p(a1, Ch.top - 0.35), p(a0, Ch.top - 0.35), out, null, C.white);
    faceOut(B, 'trim', p(a0, Ch.top - 0.35), p(a1, Ch.top - 0.35), p(a1, Ch.top), p(a0, Ch.top), out, null, C.pipeTop);
  }
  // the plant room, along the egg's long axis
  const R = A.plantRoom, ax = [0.599, 0.801];
  const F = wallFrame([R.x - ax[0] * R.half[0], R.z - ax[1] * R.half[0]], [R.x + ax[0] * R.half[0], R.z + ax[1] * R.half[0]]);
  B.box('trim', F, 0, F.len, -R.half[1], R.half[1], R.base, R.top, C.plant, { top: 'roof' });
}

// The paved terraces at the foot, level with the ground
function buildTerraces(B) {
  for (const t of A.terraces) flatRoof(B, outwardRing(t), (q) => groundHeight(q[0], q[1]) + 0.06, { bucket: 'trim', colour: C.paving });
}

// A collider: a thin box round (x, z), its long axis along t, from y0 to y1
function collider(x, z, t, hx, hz, y0, y1) {
  const l = Math.hypot(t[0], t[1]), cs = t[0] / l, sn = -t[1] / l;
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx: x, cz: z, hx, hz, cs, sn } };
}

/**
 * Builds the AlpenGold Hotel into `scene`. Returns { group, colliders }: the V columns' feet and the canopy's posts, at
 * world heights (baseY set, so liftColliders leaves them be); the shell's walls are js/buildings.js' on the outline
 * registered above.
 */
export function buildAlpengold(scene) {
  const root = new THREE.Group();
  root.name = 'AlpenGold';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  denseRing();
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'none', name: 'AlpenGold' }), M = materials();
  buildShell(B);
  const feet = buildLegs(B);
  const posts = buildEntrance(B);
  buildCrown(B);
  buildTerraces(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  const colliders = [
    ...feet.map((f) => collider(f.x, f.z, f.t, 0.45, 0.35, f.y - 0.3, f.y + 2.4)),
    ...posts.map((p) => collider(p.x, p.z, p.t, 0.1, 0.1, p.y - 0.3, p.y + 2.8))
  ];
  return settled('alpengold', { group: root, colliders });
}
