import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, hash, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, canvasTexture, decalMaterial, fade, worldNoise } from './building-kit.js';
import { BIOGAS, VIEWS, around, at, groundOutlines, onWall, outwardRing, pointInRing, roofAt, wallFrame } from './davos-biogas-data.js';

export { BIOGAS, VIEWS };

// The biogas plant at the Duchli Ranch by hand after the user's photograph (js/davos-biogas-data.js), standing in for its
// streamed volumes, which had the digester as a tower with windows: the digester in brown ribbed sheet under its black gas
// dome, the open concrete tank with the banner, the low hall of boards and sheet, its bay of posts and pipes with the steel
// chimney, the timber hut on the slope behind. Seven meshes: the ribbed walls (sheet and boards, vertex colours, a rib every
// 0.2 m), the concrete, the roofs, the tank's cover, the dome, the trim (vertex colours) and the banner.

const D = BIOGAS;
excludeBuildings(D.exclude);
SURVEYED_FOOTPRINTS.set(D.osm, groundOutlines());

const C = {
  sheet: [0.075, 0.055, 0.045], boards: [0.15, 0.08, 0.045], darkBoards: [0.1, 0.055, 0.032], post: [0.24, 0.125, 0.06], fascia: [0.2, 0.11, 0.06],
  door: [0.13, 0.065, 0.035], steel: [0.27, 0.28, 0.29], dark: [0.02, 0.02, 0.02], pipe: [0.5, 0.5, 0.49], rim: [0.36, 0.35, 0.31],
  blue: [0.02, 0.1, 0.36], tarp: [0.03, 0.09, 0.3], motor: [0.05, 0.2, 0.2], binGreen: [0.03, 0.12, 0.06], light: [0.48, 0.48, 0.45]
};
const TAU = Math.PI * 2;

function bannerCanvas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const x = c.getContext('2d');
  x.fillStyle = '#dfe0dc'; x.fillRect(0, 0, 512, 320);
  x.textBaseline = 'middle'; x.textAlign = 'center';
  x.fillStyle = '#b9beb9'; x.font = '700 56px system-ui, sans-serif'; x.fillText('Strom aus Biogas', 256, 124, 470);
  x.fillStyle = '#3d423f'; x.font = '600 32px system-ui, sans-serif'; x.textAlign = 'right'; x.fillText('DAVOS BIOGAS', 488, 262);
  x.fillStyle = '#6d6f6c'; for (const y of [6, 308]) for (let i = 0; i < 18; i++) x.fillRect(10 + i * 28.6, y, 6, 6); // (its eyelets)
  return c;
}

function materials() {
  const M = {
    roof: SIMPLE_SKINS.snowRoof([0.12, 0.075, 0.055], 0.85), cover: SIMPLE_SKINS.snowRoof([0.13, 0.2, 0.12], 0.8),
    dome: SIMPLE_SKINS.plain([0.012, 0.0125, 0.0135], 0.78), trim: SIMPLE_SKINS.plain([1, 1, 1], 0.7, 0.05, { vertexColors: true }),
    decal: decalMaterial(canvasTexture(bannerCanvas()))
  };
  if (QUALITY.simpleMaterials) {
    M.ribs = SIMPLE_SKINS.plain([1, 1, 1], 0.85, 0, { vertexColors: true }); M.concrete = SIMPLE_SKINS.plain([0.33, 0.31, 0.25], 0.9);
    return M;
  }
  const U = uv().x, V = uv().y, far = fade(30, 90);
  // ribs of sheet and upright boards: a dark groove every 0.2 m, each strip its own shade
  M.ribs = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
  const k = fract(U.div(0.2)), groove = smoothstep(0.3, 0.5, abs(k.sub(0.5))).mul(0.42).mul(far);
  M.ribs.colorNode = attribute('color', 'vec3').mul(mix(float(1), hash(floor(U.div(0.2)).add(500)).mul(0.3).add(0.85), far)).mul(float(1).sub(groove)).mul(mix(float(0.9), float(1.08), worldNoise(0.3)));
  // the tank: the formwork's joints every 1.2 m, water stains down from its rim
  M.concrete = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
  const line = (v, w) => smoothstep(w, 0.0, abs(fract(v).sub(0.5)).sub(0.5).abs()), joints = line(U.div(1.2), 0.03).max(line(V.div(1.25), 0.03)).mul(0.3).mul(far);
  const stain = smoothstep(0.45, 0.8, hash(floor(U.div(0.35)).add(77))).mul(smoothstep(3.0, 4.6, V)).mul(0.4);
  M.concrete.colorNode = mix(vec3(0.29, 0.255, 0.175), vec3(0.21, 0.195, 0.15), worldNoise(0.6)).mul(float(1).sub(joints)).mul(float(1).sub(stain));
  return M;
}

/** A round wall (or a frustum, a dome's strip) between two rings with smooth normals: `p(t)` [x, z] directions, r/y at foot and head */
function band(B, bucket, o, r0, y0, r1, y1, { seg = 40, colour = null, slope = null, inward = false } = {}) {
  const b = B.bucket(bucket), [n0, n1] = slope || [[1, 0], [1, 0]];
  const put = (t, r, y, n, v) => {
    const s = Math.sin(t), c = Math.cos(t), i = inward ? -1 : 1;
    b.pos.push(o.x + s * r, y, o.z + c * r); b.nrm.push(s * n[0] * i, n[1] * i, c * n[0] * i); b.uv.push(t * o.r, v); b.half.push(0);
    if (colour) b.col.push(...colour);
  };
  for (let i = 0; i < seg; i++) {
    const t0 = (i / seg) * TAU, t1 = ((i + 1) / seg) * TAU, a = [t0, r0, y0, n0, 0], e = [t1, r0, y0, n0, 0], f = [t1, r1, y1, n1, y1 - y0], g = [t0, r1, y1, n1, y1 - y0];
    for (const q of inward ? [a, f, e, a, g, f] : [a, e, f, a, f, g]) put(...q);
  }
}
/** A slab `y1` high over a ring */
function lid(B, bucket, o, r, y, opt, seg = 40) {
  for (let i = 0; i < seg; i++) { const p = around(o, (i / seg) * TAU, r), q = around(o, ((i + 1) / seg) * TAU, r); B.tri(bucket, [o.x, y, o.z], [p[0], y, p[1]], [q[0], y, q[1]], undefined, opt); }
}

/** A stretch of ribbed wall: uv in metres, `y1` a height or [left, right] */
function ribbed(B, F, s0, s1, y0, y1, colour, o = 0) {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, [a, b] = [].concat(y1, y1);
  B.quad('ribs', P(s0, y0), P(s1, y0), P(s1, b), P(s0, a), [[s0, y0], [s1, y0], [s1, b], [s0, a]], { colour });
}
const depthOf = ([x, z]) => { const o = at(0, 0), e = at(0, 1); return (x - o[0]) * (e[0] - o[0]) + (z - o[1]) * (e[1] - o[1]); };

function buildHall(B) {
  const T = D.roof.thick, inside = (p, not) => [D.hall, D.bay].some((q) => q !== not && pointInRing(q.ring, ...p));
  for (const part of [D.hall, D.bay]) {
    const R = outwardRing(part.ring);
    R.forEach((a, i) => {
      const e = R[(i + 1) % R.length], F = wallFrame(a, e), top = [roofAt(depthOf(a)) - T, roofAt(depthOf(e)) - T];
      if (inside(onWall(F, F.len / 2, 0.4), part)) return; // (between the hall and its bay)
      const front = Math.abs(depthOf(a)) < 0.1 && Math.abs(depthOf(e)) < 0.1, g = (s) => groundHeight(...onWall(F, s, 0.5));
      if (part === D.bay) return void openBay(B, F, top, front);
      ribbed(B, F, 0, F.len, D.base, top, C.boards);
      if (!front) return;
      // the yard's front: three doors of boards, a sheet panel towards the bay, a strip of windows
      for (const s of [4, 9.6]) { B.box('trim', F, s - 1.9, s + 1.9, 0, 0.09, g(s) - 0.1, g(s) + 3.1, C.door); B.box('trim', F, s - 1.98, s + 1.98, 0.02, 0.13, g(s) + 3.05, g(s) + 3.25, C.post); }
      B.box('trim', F, 13.2, 14.2, 0, 0.07, g(13.7) - 0.1, g(13.7) + 2.05, C.steel);
      ribbed(B, F, F.len - 5.4, F.len, D.base, top, C.sheet, 0.05);
    });
  }
  // the roof over both: its slabs, the boards of its edge
  const o = D.roof.over, edge = [[-20.8 - o, -o], [5.8 + o, -o], [5.8 + o, 6.6], [0.2, 6.6], [0.2, 13.1 + o], [-20.8 - o, 13.1 + o]];
  const P = ([a, b], dy = 0) => { const [x, z] = at(a, b); return [x, roofAt(b) + dy, z]; };
  const slab = (a0, a1, b0, b1) => {
    const q = [P([a0, b0]), P([a1, b0]), P([a1, b1]), P([a0, b1])], low = q.map(([x, y, z]) => [x, y - T, z]);
    B.quad('roof', ...q); B.quad('trim', low[3], low[2], low[1], low[0], undefined, { colour: C.fascia });
  };
  slab(-20.8 - o, 5.8 + o, -o, 6.6); slab(-20.8 - o, 0.2, 6.6, 13.1 + o);
  edge.forEach((p, i) => { const q = edge[(i + 1) % edge.length]; B.quad('trim', P(p, -T), P(q, -T), P(q), P(p), undefined, { colour: C.fascia }); });
}

/** The bay before the digester: posts, a wall of boards set back in the shade with a door, pipes and a control box */
function openBay(B, F, top, front) {
  const g = groundHeight(...onWall(F, F.len / 2, 0.5)), y1 = Math.min(...top), n = Math.round(F.len / 1.9);
  ribbed(B, F, 0, F.len, D.base, top, C.darkBoards, -0.5);
  for (let i = 0; i <= n; i++) { const s = Math.min(F.len - 0.09, Math.max(0.09, (i / n) * F.len)); B.box('trim', F, s - 0.09, s + 0.09, -0.5, 0, D.base, y1, C.post); }
  B.box('trim', F, 0, F.len, -0.14, 0, y1 - 0.3, y1, C.post);
  if (!front) return;
  B.box('trim', F, 2.15, 3.15, -0.5, -0.43, g - 0.1, g + 2.05, C.door);
  B.box('trim', F, 0.5, 1.2, -0.5, -0.22, g + 0.9, g + 1.9, C.light);
  for (const [s, c] of [[1.5, C.pipe], [1.68, C.pipe], [3.45, C.steel]]) B.box('trim', F, s - 0.05, s + 0.05, -0.42, -0.32, g, y1 - 0.3, c);
  B.box('trim', F, 1.5, 5.6, -0.42, -0.32, y1 - 0.75, y1 - 0.65, C.pipe);
  // (two bins before it)
  for (const [s, c] of [[-1.2, C.binGreen], [-0.45, C.blue]]) { const y = groundHeight(...onWall(F, s, 0.7)); B.box('trim', F, s - 0.28, s + 0.28, 0.4, 1, y, y + 1.05, c); }
}

function buildDigester(B) {
  const o = D.digester, H = o.dome - o.top;
  band(B, 'ribs', o, o.r, o.base, o.r, o.top, { seg: 44, colour: C.sheet });
  // the dome: a cap of a sphere, its hem hanging over the wall in folds, eight seams up to its top
  const R = (o.r * o.r + H * H) / (2 * H), rows = 8, y = (r) => o.top + Math.sqrt(R * R - r * r) - (R - H), n = (r) => [r / R, Math.sqrt(1 - (r / R) ** 2)];
  band(B, 'dome', o, o.r + 0.2, o.top - 0.42, o.r + 0.04, o.top + 0.02, { seg: 44 });
  for (let i = 0; i < rows; i++) { const r0 = o.r * (1 - i / rows) + (i ? 0 : 0.04), r1 = o.r * (1 - (i + 1) / rows), c = Math.min(r0, o.r); band(B, 'dome', o, r0, y(c), Math.max(r1, 1e-3), y(r1), { seg: 44, slope: [n(c), n(r1)] }); }
  for (let k = 0; k < 8; k++) {
    const t = (k / 8) * TAU + 0.2;
    for (let i = 0; i < rows; i++) {
      const r0 = o.r * (1 - i / rows), r1 = o.r * (1 - (i + 1) / rows), w = 0.035, P = (r, s) => { const [x, z] = around(o, t, r); return [x + Math.cos(t) * s, y(r) + 0.012, z - Math.sin(t) * s]; };
      B.quad('trim', P(r0, -w), P(r0, w), P(r1, w), P(r1, -w), undefined, { colour: [0.028, 0.029, 0.03] });
    }
  }
  // the agitator: a blue drum slanting out of its bracket at the rim
  const t = D.agitator.angle, foot = around(o, t, o.r + 0.05), dir = [Math.sin(t) * 0.62, 0.78, Math.cos(t) * 0.62];
  rod(B, [foot[0], o.top - 0.75, foot[1]], dir, 0.2, 0.75, C.light); rod(B, [foot[0] + dir[0] * 0.7, o.top - 0.2, foot[1] + dir[2] * 0.7], dir, 0.3, 1.05, C.blue); rod(B, [foot[0] + dir[0] * 1.72, o.top + 0.6, foot[1] + dir[2] * 1.72], dir, 0.25, 0.12, C.light);
}
/** A round bar from `p` along `d`, `len` long, with its head */
function rod(B, p, d, r, len, colour, seg = 10) {
  const l = Math.hypot(...d), w = d.map((v) => v / l), a = Math.abs(w[1]) > 0.99 ? [1, 0, 0] : [w[2], 0, -w[0]], al = Math.hypot(...a), u = a.map((v) => v / al), v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  const q = (i, h) => { const t = (i / seg) * TAU, c = Math.cos(t) * r, s = Math.sin(t) * r; return [0, 1, 2].map((j) => p[j] + u[j] * c + v[j] * s + w[j] * h); }, top = [0, 1, 2].map((j) => p[j] + w[j] * len);
  for (let i = 0; i < seg; i++) { B.quad('trim', q(i, 0), q(i + 1, 0), q(i + 1, len), q(i, len), undefined, { colour }); B.tri('trim', top, q(i, len), q(i + 1, len), undefined, { colour }); }
}

function buildTank(B) {
  const o = D.tank;
  band(B, 'concrete', o, o.r, o.base, o.r, o.top, { seg: 48 });
  band(B, 'trim', o, o.r, o.top, o.r - o.wall, o.top, { seg: 48, colour: C.rim, slope: [[0, 1], [0, 1]] });
  band(B, 'trim', o, o.r - o.wall, o.top - 0.5, o.r - o.wall, o.top, { seg: 48, colour: C.rim, inward: true });
  lid(B, 'cover', o, o.r - o.wall, o.top - 0.22, undefined, 48);
  // the pump's green motor and the gangway's pipe on the rim towards the digester
  const t = Math.atan2(D.digester.x - o.x, D.digester.z - o.z), p = around(o, t - 1.1, o.r - 0.15);
  rod(B, [p[0], o.top, p[1]], [0, 1, 0], 0.17, 0.85, C.motor); rod(B, [p[0], o.top + 0.85, p[1]], [0, 1, 0], 0.22, 0.2, C.motor);
  // the banner on its two rails
  const b = D.banner, m = around(o, b.angle, o.r + 0.12), u = [Math.cos(b.angle), -Math.sin(b.angle)], F = wallFrame([m[0] - (u[0] * b.w) / 2, m[1] - (u[1] * b.w) / 2], [m[0] + (u[0] * b.w) / 2, m[1] + (u[1] * b.w) / 2]);
  for (const y of [b.y0 - 0.1, b.y1 + 0.04]) B.box('trim', F, -0.05, b.w + 0.05, -0.3, 0, y, y + 0.06, C.dark);
  B.decal(F, 0, b.w, 0.02, b.y0, b.y1, 'banner'); B.box('trim', F, 0, b.w, -0.03, 0, b.y0, b.y1, C.light);
}

function buildRest(B) {
  // the chimney: a thick foot, a thin pipe, its cap
  const [x, z] = D.chimney.p, y = groundHeight(x, z);
  rod(B, [x, y - 0.2, z], [0, 1, 0], 0.27, 2.3, C.steel); rod(B, [x, y + 2.05, z], [0, 1, 0], 0.12, D.chimney.top - y - 2.05, C.steel); rod(B, [x, D.chimney.top - 0.15, z], [0, 1, 0], 0.17, 0.18, C.steel);
  // the hut on the slope: boards, a flat roof, the tarpaulin over its far corner, the lamp's post
  const R = outwardRing(D.hut.ring), top = D.hut.top;
  R.forEach((a, i) => { const F = wallFrame(a, R[(i + 1) % R.length]); ribbed(B, F, 0, F.len, D.base, top - 0.16, C.boards); B.box('trim', F, -0.25, F.len + 0.25, -0.05, 0.25, top - 0.18, top, C.fascia); });
  const P = (a, b, h) => { const [px, pz] = at(a, b); return [px, h, pz]; }, H = D.hut;
  B.quad('roof', P(H.a[0] - 0.25, H.b[0] - 0.25, top + 0.02), P(H.a[1] + 0.25, H.b[0] - 0.25, top + 0.02), P(H.a[1] + 0.25, H.b[1] + 0.25, top + 0.02), P(H.a[0] - 0.25, H.b[1] + 0.25, top + 0.02));
  B.quad('trim', P(H.a[1] + 0.28, H.b[0] - 0.1, top - 1.2), P(H.a[1] + 0.28, H.b[1] - 0.6, top - 0.9), P(H.a[1] + 0.27, H.b[1] - 0.6, top + 0.04), P(H.a[1] + 0.27, H.b[0] - 0.1, top + 0.04), undefined, { colour: C.tarp });
  const [lx, lz] = at(H.a[1] + 0.5, H.b[0] + 0.2); rod(B, [lx, groundHeight(lx, lz) - 0.2, lz], [0, 1, 0], 0.07, top + 1.6 - groundHeight(lx, lz), C.dark);
}

/** The round walls for the player: a box every eighth of the circle, the hut's and the chimney's (world heights: baseY set) */
function buildColliders() {
  const out = [], put = (cx, cz, hx, hz, cs, sn, y0, y1) => { const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz; out.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } }); };
  for (const [o, y1] of [[D.digester, D.digester.dome], [D.tank, D.tank.top + 0.3]]) for (let i = 0; i < 6; i++) { const t = (i / 12) * TAU, h = o.r * Math.sin(TAU / 24); put(o.x, o.z, h, o.r * Math.cos(TAU / 24) + 0.05, Math.cos(t), Math.sin(t), o.base, y1); }
  const H = D.hut, [hx, hz] = at((H.a[0] + H.a[1]) / 2, (H.b[0] + H.b[1]) / 2), u = [at(1, 0)[0] - at(0, 0)[0], at(1, 0)[1] - at(0, 0)[1]];
  put(hx, hz, (H.a[1] - H.a[0]) / 2, (H.b[1] - H.b[0]) / 2, u[0], -u[1], D.base, H.top);
  put(...D.chimney.p, 0.27, 0.27, 1, 0, D.base, D.chimney.top);
  return out;
}

/** Builds the plant into `scene`: { group, colliders } */
export function buildDavosBiogas(scene) {
  const root = new THREE.Group();
  root.name = 'DavosBiogas';
  root.userData.terrain = 'absolute'; // its heights are the world's (main.js placeOnTerrain leaves it be)
  const B = new Builder({ name: 'DavosBiogas', atlas: { banner: [0, 0, 512, 320] }, atlasSize: [512, 320] });
  buildHall(B); buildDigester(B); buildTank(B); buildRest(B);
  root.add(...B.meshes(materials()));
  scene.add(root);
  return { group: root, colliders: buildColliders() };
}
