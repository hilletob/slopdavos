import * as THREE from 'three/webgpu';
import { float, fract, mix, mx_noise_float, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight, inOpening } from './terrain.js';
import { KIND, Kit, STEEL, liftMaterial, paint } from './lift-parts.js';
import { at, polyline } from './lift-track.js';
import { mappedRoadSegments } from './mapped-geometry.js';
import { QUALITY } from './quality.js';

// js/funicular-way.js
// The funiculars' track in the open after photographs (the tunnels are js/tunnels.js', the stations' halls
// js/bergbahnen.js'): the Parsennbahn's on a pale concrete beam with upright flanks, on masonry where the ground falls away
// and on masonry arches where it falls far, a flight of steel stairs with its railing beside it; the Schatzalpbahn's of
// steel on a low trestle, a grating walkway and a railing on both sides. Both ropes run between the rails (drawn with the
// lifts' ropes, js/lift-lines.js). What only shows close by, the rails' sides, their clips and ties, the rope's rollers in
// their pits, is drawn from pools round the camera.

const PHONE = QUALITY.mobile;
const concrete = paint(0xb1aca0, 0.95, 0), masonry = paint(0x8f8779, 0.95, 0, KIND.STONE), beam = paint(0x70767a, 0.5, 0.45);
const BEAM = 0.8; // the concrete beam's depth
const BAY = 7, PIER = 1.5, HIGH = 2.6; // the arches' spacing, and how high over the ground the track must run for them

const flat = (d) => { d.h = Math.hypot(d.dx, d.dz) || 1; return d; };
/** The path moved `o` to the right of the way up */
export function beside(p, o) {
  const tmp = {};
  return polyline(p.pts.map((q, i) => { const d = flat(at(p, p.cum[i], tmp)); return { x: q.x - (d.dz / d.h) * o, y: q.y, z: q.z + (d.dx / d.h) * o, tunnel: q.tunnel }; }));
}
/** A strip along the path (uv.x across, uv.y metres along), left out in the tunnels */
function strip(line, width, lift) {
  const pos = [], uvs = [], tmp = {};
  for (let i = 1; i < line.pts.length; i++) {
    const a = line.pts[i - 1], b = line.pts[i];
    if (a.tunnel && b.tunnel) continue;
    const d = flat(at(line, (line.cum[i - 1] + line.cum[i]) / 2, tmp)), nx = -d.dz / d.h, nz = d.dx / d.h;
    const P = (q, s) => [q.x + nx * s * width / 2, q.y + lift, q.z + nz * s * width / 2], T = (s, side) => [(side + 1) / 2, s];
    pos.push(...P(a, -1), ...P(b, 1), ...P(b, -1), ...P(a, -1), ...P(a, 1), ...P(b, 1)); // (counter-clockwise from above)
    uvs.push(...T(line.cum[i - 1], -1), ...T(line.cum[i], 1), ...T(line.cum[i], -1), ...T(line.cum[i - 1], -1), ...T(line.cum[i - 1], 1), ...T(line.cum[i], 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

// --- The materials ----------------------------------------------------------------------------------------------------------------
function bedMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  m.name = 'Funicular concrete track bed';
  const grit = QUALITY.simpleMaterials ? float(0.5) : mx_noise_float(positionWorld.mul(vec3(3, 3, 3))).mul(0.5).add(0.5);
  // pale concrete, darkened between the rails by the rope's grease, a steel tie every 0.9 m, a joint every 7.2 m
  const across = uv().x.sub(0.5).abs().mul(2), tie = smoothstep(0.05, 0.03, fract(uv().y.div(0.9)).sub(0.5).abs()).mul(step(across, 0.8)), joint = smoothstep(0.004, 0.0015, fract(uv().y.div(7.2)).sub(0.5).abs());
  const base = mix(vec3(0.3, 0.285, 0.26), vec3(0.44, 0.425, 0.39), grit).mul(mix(0.66, 1, smoothstep(0.05, 0.45, across)));
  m.colorNode = mix(base, vec3(0.1, 0.095, 0.09), tie.mul(0.8).max(joint.mul(0.7)));
  return m;
}
/** The Schatzalpbahn's cross ties over the open trestle */
function tiesMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.5 });
  m.name = 'Funicular steel sleepers';
  const tie = smoothstep(0.12, 0.09, fract(uv().y.div(0.9)).sub(0.5).abs()), edge = smoothstep(0.4, 0.42, uv().x.sub(0.5).abs());
  m.colorNode = mix(vec3(0.2, 0.17, 0.14), vec3(0.3, 0.31, 0.32), edge);
  m.opacityNode = tie.max(edge);
  m.alphaTest = 0.5;
  return m;
}
/** The stairs' treads and the walkways' grating */
function gratingMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.45, metalness: 0.7, side: THREE.DoubleSide });
  m.name = 'Funicular walkway grate';
  const tread = step(fract(uv().y.div(0.32)), 0.72), edge = smoothstep(0.45, 0.46, uv().x.sub(0.5).abs());
  m.colorNode = mix(vec3(0.42, 0.44, 0.46).mul(step(0.2, fract(uv().y.div(0.04))).mul(0.35).add(0.65)), vec3(0.5, 0.52, 0.54), edge);
  m.opacityNode = tread.max(edge);
  m.alphaTest = 0.5;
  return m;
}

// --- Under the rails ----------------------------------------------------------------------------------------------------------------
// One kit for all the lines, in the world frame
/** A face given as one goes round it looking out from within (up the way, then up): turned to be seen from outside */
const skin = (k, points, m, at = null) => k.face([...points].reverse(), m, at && [...at].reverse());
function underneath(k, p, half, steel) {
  const tmp = {}, pts = p.pts, n = pts.length;
  const side = pts.map((q, i) => { const d = flat(at(p, p.cum[i], tmp)), ux = d.dx / d.h, uz = d.dz / d.h, e = (o) => [q.x - uz * o, q.z + ux * o], L = e(-half), R = e(half); return { L, R, ux, uz, gl: groundHeight(...L), gr: groundHeight(...R) }; });
  const high = pts.map((q, i) => q.y - Math.min(side[i].gl, side[i].gr));
  const both = (i, yl0, yl1, yr0, yr1, m) => { // the flanks from i − 1 to i between depths (at the left, at the right)
    const a = side[i - 1], b = side[i], s0 = p.cum[i - 1], s1 = p.cum[i], U = (y0, y1) => [[s0, y0[0]], [s1, y0[1]], [s1, y1[1]], [s0, y1[0]]];
    skin(k, [[a.L[0], yl0[0], a.L[1]], [b.L[0], yl0[1], b.L[1]], [b.L[0], yl1[1], b.L[1]], [a.L[0], yl1[0], a.L[1]]], m, U(yl0, yl1));
    skin(k, [[b.R[0], yr0[1], b.R[1]], [a.R[0], yr0[0], a.R[1]], [a.R[0], yr1[0], a.R[1]], [b.R[0], yr1[1], b.R[1]]], m, [U(yr0, yr1)[1], U(yr0, yr1)[0], U(yr0, yr1)[3], U(yr0, yr1)[2]]);
  };
  if (steel) {
    // two longitudinal girders, and every 5.4 m a bent: two legs on their footings with a cross beam
    let next = 0;
    for (let i = 1; i < n; i++) {
      if (pts[i - 1].tunnel || pts[i].tunnel) { next = p.cum[i]; continue; }
      const t = [pts[i - 1].y + 0.1, pts[i].y + 0.1], b = [t[0] - 0.36, t[1] - 0.36];
      both(i, b, t, b, t, beam);
      if (p.cum[i] < next) continue;
      next = p.cum[i] + 5.4;
      const s = side[i], q = pts[i];
      for (const [e, g] of [[s.L, s.gl], [s.R, s.gr]]) { if (q.y - g > 0.35) k.bar([e[0], g - 0.4, e[1]], [e[0], q.y - 0.2, e[1]], 0.16, 0.16, beam); k.box(0.5, 0.9, 0.5, e[0], Math.min(g, q.y - 0.4) - 0.3, e[1], concrete, { skip: 'b', ry: Math.atan2(s.ux, s.uz) }); }
      if (high[i] > 0.7) k.bar([s.L[0], q.y - 0.34, s.L[1]], [s.R[0], q.y - 0.34, s.R[1]], 0.14, 0.2, beam);
    }
    return;
  }
  // the masonry flanks, open where a way passes under the track (js/subways.js)
  const masonryUnder = (i, fl, fr, u) => {
    const a = side[i - 1], b = side[i], n = 8, mix = (p, q, t) => p + (q - p) * t, way = (t) => inOpening(mix(pts[i - 1].x, pts[i].x, t), mix(pts[i - 1].z, pts[i].z, t));
    if (!Array.from({ length: n + 1 }, (_, m) => m / n).some(way)) { both(i, fl, u, fr, u, masonry); return; }
    for (let m = 0; m < n; m++) {
      const t0 = m / n, t1 = (m + 1) / n; if (way((t0 + t1) / 2)) continue;
      const s0 = mix(p.cum[i - 1], p.cum[i], t0), s1 = mix(p.cum[i - 1], p.cum[i], t1);
      for (const [A, B, f, turn] of [[a.L, b.L, fl, false], [a.R, b.R, fr, true]]) {
        const P = (t, y) => [mix(A[0], B[0], t), y, mix(A[1], B[1], t)], y = (h, t) => mix(h[0], h[1], t);
        const v = [P(t0, y(f, t0)), P(t1, y(f, t1)), P(t1, y(u, t1)), P(t0, y(u, t0))], w = [[s0, y(f, t0)], [s1, y(f, t1)], [s1, y(u, t1)], [s0, y(u, t0)]];
        skin(k, turn ? [v[1], v[0], v[3], v[2]] : v, masonry, turn ? [w[1], w[0], w[3], w[2]] : w);
      }
    }
  };
  // The stretches high enough for arches, whole bays of them; else the beam's flank and the masonry under it to the ground
  const arched = new Uint8Array(n), roads = roadsUnder(p);
  for (let i = 1; i < n; i++) {
    if (pts[i].tunnel || !(high[i] > HIGH || (pts[i].bridge && high[i] > 1.9))) continue;
    let e = i;
    while (e + 1 < n && !pts[e + 1].tunnel && (high[e + 1] > HIGH || (pts[e + 1].bridge && high[e + 1] > 1.9))) e++;
    const len = p.cum[e] - p.cum[i];
    if (len >= BAY) {
      const cut = baysOf(p.cum[i], p.cum[e], roads);
      for (let b = 1; b < cut.length; b++) arch(k, p, cut[b - 1], cut[b] - cut[b - 1], half, b === 1, b === cut.length - 1);
      for (let j = i + 1; j <= e; j++) arched[j] = 1;
    }
    i = e;
  }
  for (let i = 1; i < n; i++) {
    if (pts[i - 1].tunnel || pts[i].tunnel) continue;
    const a = side[i - 1], b = side[i], t = [pts[i - 1].y + 0.05, pts[i].y + 0.05], u = [t[0] - BEAM, t[1] - BEAM], foot = (g, y) => Math.min(g - 0.35, y);
    both(i, u, t, u, t, concrete);
    if (arched[i]) { skin(k, [[a.L[0], u[0], a.L[1]], [a.R[0], u[0], a.R[1]], [b.R[0], u[1], b.R[1]], [b.L[0], u[1], b.L[1]]], concrete); continue; }
    if (u[0] - Math.min(a.gl, a.gr) > -0.1 || u[1] - Math.min(b.gl, b.gr) > -0.1) masonryUnder(i, [foot(a.gl, u[0]), foot(b.gl, u[1])], [foot(a.gr, u[0]), foot(b.gr, u[1])], u);
  }
}
// The streets a track crosses: { s: where along it, room: how much of its length each takes up }
function roadsUnder(p) {
  const out = [], T = p.pts;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const t of T) { x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z); }
  for (const { a, b, width, road } of mappedRoadSegments()) {
    if (width < 2.8 || road.bridge || road.tunnel || Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.z, b.z) < z0 || Math.min(a.z, b.z) > z1) continue;
    for (let i = 1; i < T.length; i++) {
      const u = T[i - 1], v = T[i], dx = v.x - u.x, dz = v.z - u.z, ex = b.x - a.x, ez = b.z - a.z, det = dx * ez - dz * ex;
      if (Math.abs(det) < 1e-9) continue;
      const t = ((a.x - u.x) * ez - (a.z - u.z) * ex) / det, w = ((a.x - u.x) * dz - (a.z - u.z) * dx) / det;
      if (t < 0 || t >= 1 || w < 0 || w >= 1) continue;
      out.push({ s: p.cum[i - 1] + (p.cum[i] - p.cum[i - 1]) * t, room: (width * Math.hypot(dx, dz) * Math.hypot(ex, ez)) / Math.abs(det) });
    }
  }
  return out.sort((a, b) => a.s - b.s);
}
/** The bays' ends from s0 to s1: every street in the middle of an opening of its own, the rest shared out evenly */
export function baysOf(s0, s1, roads) {
  const cut = [s0], fill = (to) => { const a = cut.at(-1), m = Math.max(1, Math.floor((to - a) / BAY)); for (let i = 1; i <= m; i++) cut.push(a + ((to - a) * i) / m); };
  for (const { s, room } of roads) {
    const len = Math.max(BAY, Math.min(12, room + PIER + 0.8)), a = s - (len + PIER) / 2, b = a + len;
    if (a < cut.at(-1) - 1e-6 || b > s1) continue;
    if (a - cut.at(-1) >= 4) fill(a);
    cut.push(b);
  }
  if (s1 - cut.at(-1) >= 4 || cut.length === 1) fill(s1); else cut[cut.length - 1] = s1;
  return cut;
}
// A bay from s: its half piers, the round arch over the opening with its ring of cut stones, the spandrels over it up to the beam.
// The stones run on over the pieces: metres along the track and over the sea
const ring = paint(0xa39b8b, 0.9, 0, KIND.STONE);
function arch(k, p, s, len, half, first, last) {
  const N = PHONE ? 4 : 12, pier = PIER, r = (len - pier) / 2, q = {}, w = half * 0.96;
  const P = (t, o, y) => { const d = flat(at(p, s + t, q)); return [d.x - (d.dz / d.h) * o, y, d.z + (d.dx / d.h) * o]; };
  const top = (t) => at(p, s + t, q).y + 0.05 - BEAM, foot = (t, o) => { const v = P(t, o, 0); return groundHeight(v[0], v[2]) - 0.6; };
  /** Between ta and tb on the flank at o, from ya, yb up to za, zb */
  const flank = (o, ta, tb, ya, yb, za, zb, m = masonry) => {
    const v = [P(ta, o, ya), P(tb, o, yb), P(tb, o, zb), P(ta, o, za)], u = [[s + ta, ya], [s + tb, yb], [s + tb, zb], [s + ta, za]];
    if (o > 0) skin(k, [v[1], v[0], v[3], v[2]], m, [u[1], u[0], u[3], u[2]]); else skin(k, v, m, u);
  };
  const post = (a, b, before, behind) => {
    const g = (t, o) => Math.min(foot(t, o), top(t) - 0.2);
    for (const o of [-w, w]) flank(o, a, b, g(a, o), g(b, o), top(a), top(b));
    for (const [t, e] of [[a, before && -1], [b, behind && 1]]) if (e) skin(k, [P(t, -w * e, g(t, -w * e)), P(t, w * e, g(t, w * e)), P(t, w * e, top(t)), P(t, -w * e, top(t))], masonry, [[0, g(t, -w * e)], [2 * w, g(t, w * e)], [2 * w, top(t)], [0, top(t)]]);
  };
  post(0, pier / 2, first, true); post(len - pier / 2, len, true, last);
  const rise = Math.min(r, 2.6), crown = 0.35, curve = (t) => top(t) - crown - rise * (1 - Math.sqrt(Math.max(0, 1 - ((t - len / 2) / r) ** 2)));
  // (even steps round the arch, not along it: it stands upright on its piers)
  const T = Array.from({ length: N + 1 }, (_, i) => len / 2 - r * Math.cos((Math.PI * i) / N));
  for (let i = 0; i < N; i++) {
    const a = T[i], b = T[i + 1], ya = curve(a), yb = curve(b);
    for (const o of [-w, w]) flank(o, a, b, ya, yb, top(a), top(b));
    skin(k, [P(a, -w, ya), P(a, w, ya), P(b, w, yb), P(b, -w, yb)], masonry, [[0, s + a], [2 * w, s + a], [2 * w, s + b], [0, s + b]]);
  }
  if (PHONE) return;
  // the ring: a stone each step, a hand's width proud of the wall, their joints pointing to the middle
  const cx = len / 2, thick = 0.42, out = 0.035, at1 = (i) => { const a = (Math.PI * i) / N, c = -Math.cos(a), n = Math.sin(a), t = cx + r * c, y = curve(t), k1 = thick / r, tt = cx + r * c * (1 + k1); return { t, y, tt: Math.max(0, Math.min(len, tt)), yy: Math.min(top(t) - 0.02, y + thick * Math.max(0.12, n)) }; };
  for (const e of [-1, 1]) for (let i = 0; i < N; i++) {
    const A = at1(i), B = at1(i + 1), o = e * (w + out), v = [P(A.t, o, A.y), P(B.t, o, B.y), P(B.tt, o, B.yy), P(A.tt, o, A.yy)], c = s * 3 + i * 0.6, u = [[c + 0.03, 0.03], [c + 0.57, 0.03], [c + 0.57, 0.39], [c + 0.03, 0.39]];
    skin(k, e > 0 ? [v[1], v[0], v[3], v[2]] : v, ring, e > 0 ? [u[1], u[0], u[3], u[2]] : u);
    // (its edge under the arch and over it)
    const under = [P(A.t, e * w, A.y), P(A.t, o, A.y), P(B.t, o, B.y), P(B.t, e * w, B.y)], over = [P(A.tt, e * w, A.yy), P(B.tt, e * w, B.yy), P(B.tt, o, B.yy), P(A.tt, o, A.yy)];
    skin(k, e > 0 ? under : [...under].reverse(), ring, u); skin(k, e > 0 ? over : [...over].reverse(), ring, u);
  }
}

// --- Close by -----------------------------------------------------------------------------------------------------------------------
const TIE = 0.9;
/** 0.9 m of track: the rails' sides, their clips, the tie; the origin between the rails on the bed */
function fittingsKit(gauge, steel) {
  const k = new Kit(), rust = paint(0x6b5244, 0.6, 0.4), clip = paint(0x3b3532, 0.7, 0.3);
  for (const e of [-1, 1]) {
    const x = (e * gauge) / 2;
    k.box(0.066, 0.045, TIE + 0.02, x, 0.18, 0, paint(0xb9bdc0, 0.25, 0.8), { skip: 'bfk' }); k.box(0.02, 0.1, TIE + 0.02, x, 0.11, 0, rust, { skip: 'tbfk' }); k.box(0.13, 0.025, TIE + 0.02, x, 0.07, 0, rust, { skip: 'bfk' });
    for (const s of [-1, 1]) k.box(0.1, 0.07, 0.14, x + s * 0.1, 0.09, 0, clip, { skip: 'b' });
  }
  k.box(gauge + (steel ? 0.62 : 0.3), 0.05, steel ? 0.14 : 0.08, 0, 0.05, 0, steel ? beam : clip, { skip: 'b' });
  return k;
}
/** A pair of the rope's rollers, leaning, their green rims in a dark pit */
function rollersKit() {
  const k = new Kit(), green = paint(0x2f9c86, 0.5, 0.1), pit = paint(0x1d1c1a, 0.95, 0);
  k.face([[-0.26, 0.075, 0.42], [0.26, 0.075, 0.42], [0.34, 0.075, 0.26], [0.34, 0.075, -0.26], [0.26, 0.075, -0.42], [-0.26, 0.075, -0.42], [-0.34, 0.075, -0.26], [-0.34, 0.075, 0.26]], pit);
  for (const e of [-1, 1]) { const w = new Kit(); w.wheel([0, 0, 0], 0.035, 0.15, green, { seg: PHONE ? 8 : 14, side: STEEL.grate }); w.wheel([0, 0, 0], 0.045, 0.05, STEEL.dark, { seg: 6 }); k.add(w, { x: e * 0.08, y: 0.11, z: e * 0.12, rz: e * 0.75 }); k.box(0.3, 0.05, 0.06, e * 0.05, 0.1, e * 0.12, STEEL.dark, { skip: 'b' }); }
  return k;
}

const REACH = PHONE ? 22 : 60;
/**
 * Builds the track of `lines` ([{ f, paths, steel }]) into `group`. Returns { ropes: polylines with their radius for
 * js/lift-lines.js (the haul ropes, the railings), update(focus) }; `inHall(x, z)`: in a station's hall, where the
 * platform stands in the walkway's place
 */
export function buildFunicularWay(group, lines, inHall = () => false) {
  const parts = new Map(), posts = [], ropes = [], close = [];
  const bed = bedMaterial(), ties = tiesMaterial(), grating = gratingMaterial(), rail = new THREE.MeshStandardNodeMaterial({ color: 0xa8acb0, roughness: 0.3, metalness: 0.85 });
  let under = new Kit();
  const add = (material, g) => { if (!parts.has(material)) parts.set(material, []); parts.get(material).push(g); };
  const tmp = {};
  for (const { f, paths, steel } of lines) {
    const half = f.gauge / 2 + (steel ? 0.22 : 0.36);
    paths.forEach((path, w) => {
      // (outside the passing loop both cars share one track: the second path's is left out there)
      const p = w ? { ...path, pts: path.pts.map((q, i) => (Math.hypot(q.x - paths[0].pts[i].x, q.z - paths[0].pts[i].z) < 0.12 ? { ...q, tunnel: true } : q)) } : path;
      add(steel ? ties : bed, strip(p, half * 2 + (steel ? 0.2 : 0), 0.06));
      for (const o of [-1, 1]) add(rail, strip(beside(p, (o * f.gauge) / 2), 0.07, 0.205));
      underneath(under, p, half, steel);
      // the haul rope between the rails
      ropes.push(...open(beside(path, w ? -0.05 : 0.05), 0.27).map((line) => ({ line, radius: 0.019 })));
    });
    // the stairs or walkways, the railing outside them: the Schatzalp's on both sides
    for (const [p, o] of steel ? [[paths[0], 1], [paths[1], -1]] : [[paths[0], 1]]) {
      const outside = { ...p, pts: p.pts.map((q) => (q.tunnel || inHall(q.x, q.z) ? { ...q, tunnel: true } : q)) };
      add(grating, strip(beside(outside, o * (half + (steel ? 0.55 : 0.5))), steel ? 0.85 : 0.68, steel ? 0.1 : -0.02));
      const edge = beside(outside, o * (half + (steel ? 1.0 : 0.92)));
      let run = [];
      const flush = () => { if (run.length > 1) for (const h of [1.05, 0.55]) ropes.push({ line: polyline(run.map((q) => ({ x: q.x, y: q.y + h, z: q.z }))), radius: h > 1 ? 0.022 : 0.016 }); run = []; };
      for (let s = 0; s < edge.len; s += 2.5) {
        const i = edge.cum.findIndex((c) => c >= s), q = at(edge, s, tmp);
        if (edge.pts[Math.max(0, i)]?.tunnel) { flush(); continue; }
        run.push({ x: q.x, y: q.y, z: q.z }); posts.push({ x: q.x, y: q.y, z: q.z });
      }
      flush();
    }
    close.push({ paths, fittings: null, gauge: f.gauge, steel });
  }
  for (const [material, list] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(list, false), material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  parts.clear();
  const base = new THREE.Mesh(under.geometry(), liftMaterial({ stone: true }));
  under = null; // (update() would hold on to the 8 MB they are made from)
  base.name = 'Funicular substructure';
  base.castShadow = base.receiveShadow = true;
  group.add(base);
  const post = new THREE.InstancedMesh(new Kit().box(0.055, 1.35, 0.055, 0, 0.4, 0, STEEL.galv, { skip: 'tb' }).geometry(), liftMaterial(), posts.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  posts.forEach((o, i) => post.setMatrixAt(i, m.makeTranslation(o.x, o.y, o.z)));
  post.name = 'Funicular railing';
  group.add(post);
  // The pools: one per line for the fittings, one for all the rollers
  const pool = (kit, max, name) => {
    const mesh = new THREE.InstancedMesh(kit.geometry(), liftMaterial(), max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = name; mesh.frustumCulled = false; mesh.receiveShadow = true;
    mesh.setMatrixAt(0, m.makeTranslation(0, -2000, 0)); // (below the map until the first update: compiled with the rest)
    mesh.count = 1;
    group.add(mesh);
    return mesh;
  };
  const most = Math.ceil((REACH * 2) / TIE) * 2 + 4, rollers = pool(rollersKit(), 48, 'Funicular rope rollers'), P = {};
  for (const c of close) c.fittings = pool(fittingsKit(c.gauge, c.steel), most, 'Funicular track fittings');
  const show = (mesh, n) => { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = true; };
  const put = (mesh, i, p, s) => { const d = flat(at(p, s, P)); e.set(-Math.atan2(d.dy, d.h), Math.atan2(d.dx, d.dz), 0); mesh.setMatrixAt(i, m.compose(pos.set(d.x, d.y, d.z), q.setFromEuler(e), one)); };
  let last = null;
  return {
    ropes,
    update(focus) {
      if (last && Math.hypot(last.x - focus.x, last.y - focus.y, last.z - focus.z) < 4) return;
      last = { x: focus.x, y: focus.y, z: focus.z };
      let r = 0;
      for (const { paths, fittings } of close) {
        let n = 0;
        paths.forEach((p, w) => {
          let best = REACH, i0 = -1;
          for (let i = 0; i < p.pts.length; i += 3) { const d = Math.hypot(p.pts[i].x - focus.x, p.pts[i].y - focus.y, p.pts[i].z - focus.z); if (d < best) { best = d; i0 = i; } }
          if (i0 < 0) return;
          const s0 = p.cum[i0], reach = Math.sqrt(REACH * REACH - best * best), other = paths[0];
          for (let j = Math.ceil(Math.max(0, s0 - reach) / TIE); j * TIE < Math.min(p.len, s0 + reach); j++) {
            const s = j * TIE; at(p, s, P);
            const i = near(p, s); if (p.pts[i].tunnel) continue;
            // (outside the passing loop both cars share one track)
            if (w) { const O = other.pts[Math.min(other.pts.length - 1, i)]; if (Math.hypot(O.x - p.pts[i].x, O.z - p.pts[i].z) < 0.25) continue; }
            if (n < fittings.instanceMatrix.count) put(fittings, n++, p, s);
            if (j % 8 === 0 && r < rollers.instanceMatrix.count) put(rollers, r++, p, s + TIE / 2);
          }
        });
        show(fittings, n);
      }
      show(rollers, r);
    }
  };
}
// The index of the path's point next after s
function near(p, s) { let lo = 0, hi = p.cum.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (p.cum[mid] < s) lo = mid + 1; else hi = mid; } return lo; }
// The open stretches of a path as lines of their own, lifted
function open(p, lift) {
  const out = []; let run = [];
  for (const q of p.pts) { if (q.tunnel) { if (run.length > 1) out.push(polyline(run)); run = []; } else run.push({ x: q.x, y: q.y + lift, z: q.z }); }
  if (run.length > 1) out.push(polyline(run));
  return out;
}
