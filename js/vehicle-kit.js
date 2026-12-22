import * as THREE from 'three/webgpu';
import { float, vec2, abs, clamp, fwidth, length, max, min, smoothstep } from 'three/tsl';

// js/vehicle-kit.js
// What the working vehicles built in code are put together from (js/lorry.js, js/ambulance-body.js): a Hull gathers
// triangles, each corner with its normal, a colour and the number of its part, and gives them as one geometry; its
// skins are surfaces S(u, v) with their normals taken off the surface itself, so that a coarse grid still looks round.
// Beside it the shapes a paint in TSL is drawn with (cov, rect, line, path ...), as in js/citaro.js.
//
// A vertex is 20 bytes: position (3 floats), normal (3 signed bytes) and `tint` (4 bytes: the colour's square root, or
// what else the part keeps there, e.g. its place on a number plate; the part's number).

const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _c = new THREE.Color();
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Hull {
  constructor() { this.position = []; this.normal = []; this.tint = []; this.part = 0; this.colour = [255, 255, 255]; }
  get triangles() { return this.position.length / 9; }
  /** What comes next belongs to `part`, in the colour `hex` */
  as(part, hex = 0xffffff) {
    _c.set(hex);
    this.part = part;
    this.colour = [_c.r, _c.g, _c.b].map((v) => Math.round(Math.sqrt(v) * 255));
    return this;
  }
  /** One triangle, wound to face its normals; `at`: what its corners keep as their tint instead ([r, g, b] 0-1 each) */
  tri(a, b, c, na, nb = na, nc = na, at = null) {
    const n = cross(sub(b, a), sub(c, a));
    if (dot(n, n) < 1e-14) return this;
    const flip = dot(n, na) + dot(n, nb) + dot(n, nc) < 0, order = flip ? [0, 2, 1] : [0, 1, 2], P = [a, b, c], N = [na, nb, nc];
    for (const i of order) {
      this.position.push(...P[i]); this.normal.push(...N[i]);
      if (at) this.tint.push(...at[i].map((v) => Math.round(v * 255)), this.part); else this.tint.push(...this.colour, this.part);
    }
    return this;
  }
  /** A quad a b c d (round its edge); n: one normal, or one a corner, or none: its own, away from `from` */
  quad(a, b, c, d, n = null, at = null) {
    const [na, nb, nc, nd] = Array.isArray(n?.[0]) ? n : [n, n, n, n].map((v) => v || unit(cross(sub(b, a), sub(c, a))));
    this.tri(a, b, c, na, nb, nc, at && [at[0], at[1], at[2]]);
    return this.tri(a, c, d, na, nc, nd, at && [at[0], at[2], at[3]]);
  }
  /** A geometry of three.js, turned (rx, ry, rz) and put at (x, y, z) */
  add(geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, n = g.attributes.normal;
    _m.makeRotationFromEuler(_e.set(rx, ry, rz)).setPosition(x, y, z);
    for (let i = 0; i < p.count; i += 3) {
      const P = [], N = [];
      for (let k = 0; k < 3; k++) { P.push(_v.fromBufferAttribute(p, i + k).applyMatrix4(_m).toArray()); N.push(_v.fromBufferAttribute(n, i + k).transformDirection(_m).toArray()); }
      this.tri(...P, ...N);
    }
    geometry.dispose();
    return this;
  }
  box(w, h, l, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, l), x, y, z, rx, ry, rz); }
  /** A box with its edges taken off by r, the bevels shaded round; w across, h up, l along, the outline w by h */
  soft(w, h, l, r, x, y, z, rx = 0, ry = 0, rz = 0, round = 2) {
    const a = w / 2 - r, b = h / 2 - r, e = Math.min(r, l * 0.35), pts = [];
    for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let k = 0; k <= round; k++) {
      const t = (a0 + (90 * k) / round) * Math.PI / 180;
      pts.push([sx * a, sy * b, Math.cos(t), Math.sin(t)]);
    }
    _m.makeRotationFromEuler(_e.set(rx, ry, rz)).setPosition(x, y, z);
    const M = _m.clone(), at = (p) => _v.set(...p).applyMatrix4(M).toArray(), dir = (n) => _v.set(...n).transformDirection(M).toArray();
    const ring = (inset, dz) => pts.map(([cx, cy, nx, ny]) => [cx + nx * (r - inset), cy + ny * (r - inset), dz]);
    const layers = [ring(e, -l / 2), ring(0, -l / 2 + e), ring(0, l / 2 - e), ring(e, l / 2)], nz = [-1, 0, 0, 1];
    for (let j = 0; j < pts.length; j++) {
      const k = (j + 1) % pts.length;
      for (let i = 0; i < 3; i++) {
        const n = (q, f) => dir([pts[q][2] * (f ? 0.7 : 1), pts[q][3] * (f ? 0.7 : 1), f * 0.7]);
        this.quad(at(layers[i][j]), at(layers[i][k]), at(layers[i + 1][k]), at(layers[i + 1][j]), [n(j, nz[i]), n(k, nz[i]), n(k, nz[i + 1]), n(j, nz[i + 1])]);
      }
      for (const [i, f] of [[0, -1], [3, 1]]) this.tri(at([0, 0, (f * l) / 2]), at(layers[i][j]), at(layers[i][k]), dir([0, 0, f]));
    }
    return this;
  }
  /** A cylinder about `axis` ('x' | 'y' | 'z') */
  cyl(r, len, axis, x, y, z, seg = 12, r2 = r, open = false) {
    return this.add(new THREE.CylinderGeometry(r, r2, len, seg, 1, open), x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0);
  }
  /** A round bar from a to b */
  rod(a, b, r, seg = 6) {
    const d = sub(b, a), l = Math.hypot(...d), g = new THREE.CylinderGeometry(r, r, l, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit(d))));
    return this.add(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  /** A flat or square bar from a to b, w across and h thick */
  bar(a, b, w, h = w) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
    const m = new THREE.Matrix4().lookAt(d, new THREE.Vector3(), Math.abs(d.y) > 0.98 * l ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0));
    return this.add(new THREE.BoxGeometry(w, h, l).applyMatrix4(m), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  /** A bent tube through points */
  tube(points, r, { along = 0, round = 6, bend = 0.5 } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', bend);
    return this.add(new THREE.TubeGeometry(curve, along || (points.length - 1) * 3, r, round));
  }
  /**
   * The surface S(u, v) → [x, y, z] over the grid `us` by `vs`. `out(p)`: roughly which way is outwards there; `part(u, v)`
   * its part by the cell's middle (null: left open); `both`: its mirror image at -x too
   */
  surface(S, us, vs, { out, part = null, hex = 0xffffff, both = false } = {}) {
    const e = 1e-3, clampTo = (v, list) => Math.max(list[0], Math.min(list[list.length - 1], v));
    const at = (u, v) => {
      const p = S(u, v), du = sub(S(clampTo(u + e, us), v), S(clampTo(u - e, us), v)), dv = sub(S(u, clampTo(v + e, vs)), S(u, clampTo(v - e, vs)));
      let n = unit(cross(du, dv));
      if (dot(n, out(p)) < 0) n = n.map((c) => -c);
      return { p, n };
    };
    const grid = us.map((u) => vs.map((v) => at(u, v))), mx = ([x, y, z]) => [-x, y, z], keep = this.part;
    for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) {
      const id = part ? part((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2) : keep;
      if (id === null) continue;
      if (part) this.as(id, hex);
      const c = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
      this.quad(...c.map((q) => q.p), c.map((q) => q.n));
      if (both) this.quad(...c.map((q) => mx(q.p)), c.map((q) => mx(q.n)));
    }
    return this;
  }
  /** Rings [x, radius] turned about the x axis at (y, z), `side` the way they face; `parts[i]` [part, hex] of the band after ring i */
  turned(rings, parts, side, x, y, z, seg) {
    const at = ([d, r], t) => [x + side * d, y + r * Math.sin(t), z + r * Math.cos(t)];
    for (let i = 0; i + 1 < rings.length; i++) {
      const dx = rings[i + 1][0] - rings[i][0], dr = rings[i + 1][1] - rings[i][1], l = Math.hypot(dx, dr) || 1, nx = -dr / l, nr = dx / l;
      const n = (t) => [side * nx, nr * Math.sin(t), nr * Math.cos(t)];
      this.as(...parts[i]);
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * 2 * Math.PI, b = ((k + 1) / seg) * 2 * Math.PI;
        this.quad(at(rings[i], a), at(rings[i], b), at(rings[i + 1], b), at(rings[i + 1], a), [n(a), n(b), n(b), n(a)]);
      }
    }
    return this;
  }
  /** A strip bent round an axle: from radius r0 to r1 over the angles a0..a1 (degrees, 0 ahead, 90 up), from x0 to x1 */
  mudguard(y, z, r, thick, x0, x1, a0, a1, seg = 10) {
    const p = (x, rr, t) => [x, y + rr * Math.sin(t), z + rr * Math.cos(t)], n = (t, s) => [0, s * Math.sin(t), s * Math.cos(t)];
    for (let k = 0; k < seg; k++) {
      const a = (a0 + ((a1 - a0) * k) / seg) * Math.PI / 180, b = (a0 + ((a1 - a0) * (k + 1)) / seg) * Math.PI / 180, R = r + thick;
      this.quad(p(x0, R, a), p(x1, R, a), p(x1, R, b), p(x0, R, b), [n(a, 1), n(a, 1), n(b, 1), n(b, 1)]);
      this.quad(p(x0, r, a), p(x1, r, a), p(x1, r, b), p(x0, r, b), [n(a, -1), n(a, -1), n(b, -1), n(b, -1)]);
      for (const [x, s] of [[x0, Math.sign(x0 - x1)], [x1, Math.sign(x1 - x0)]]) this.quad(p(x, r, a), p(x, R, a), p(x, R, b), p(x, r, b), [s, 0, 0]);
    }
    return this;
  }
  /** Everything so far as one geometry, its equal corners shared */
  geometry() {
    const n = this.position.length / 3, known = new Map(), index = [], kept = [], normal = new Int8Array(n * 3);
    for (let i = 0; i < n * 3; i++) normal[i] = Math.round(Math.max(-1, Math.min(1, this.normal[i])) * 127);
    for (let i = 0; i < n; i++) {
      const key = `${this.position.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 5000)).join()}|${normal.slice(i * 3, i * 3 + 3).join()}|${this.tint.slice(i * 4, i * 4 + 4).join()}`;
      let at = known.get(key);
      if (at === undefined) { known.set(key, at = kept.length); kept.push(i); }
      index.push(at);
    }
    const take = (src, size, Type) => { const a = new Type(kept.length * size); kept.forEach((i, k) => { for (let c = 0; c < size; c++) a[k * size + c] = src[i * size + c]; }); return a; };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(take(this.position, 3, Float32Array), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(take(normal, 3, Int8Array), 3, true));
    g.setAttribute('tint', new THREE.BufferAttribute(take(this.tint, 4, Uint8Array), 4, true));
    g.setIndex(index);
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}
/** Both sides: fn(-1) the right one, fn(1) the left one */
export const both = (fn) => { fn(-1); fn(1); };
/** Eased from 0 at a to 1 at b */
export const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A curve through [[x, value], ...] (x rising), straight between its points */
export const through = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, a] = pts[i - 1], [x1, b] = pts[i]; return a + ((b - a) * (x - x0)) / (x1 - x0); }
  return pts[pts.length - 1][1];
};

// ---- What a paint is drawn with (TSL) -----------------------------------------------------------------------------------
/** How much of the pixel lies inside, by the signed distance d (m) */
export const cov = (d) => { const w = max(fwidth(d), 0.0008); return smoothstep(w, w.negate(), d); };
export const line = (d, half) => cov(abs(d).sub(half));
/** Distances: a rounded rectangle about (0, 0), a stretch, a way through points, a convex outline (anticlockwise) */
export const rect = (u, v, hw, hh, r = 0.01) => {
  const qx = abs(u).sub(hw - r), qy = abs(v).sub(hh - r);
  return length(max(vec2(qx, qy), 0.0)).add(min(max(qx, qy), 0.0)).sub(r);
};
export const segment = (u, v, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, pu = u.sub(ax), pv = v.sub(ay), h = clamp(pu.mul(dx).add(pv.mul(dy)).div(dx * dx + dy * dy), 0.0, 1.0);
  return length(vec2(pu.sub(h.mul(dx)), pv.sub(h.mul(dy))));
};
export const path = (u, v, pts) => pts.slice(1).reduce((d, p, i) => { const s = segment(u, v, pts[i], p); return d ? min(d, s) : s; }, null);
export const convex = (u, v, pts) => pts.reduce((d, [ax, ay], i) => {
  const [bx, by] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, by - ay), s = u.sub(ax).mul((by - ay) / l).sub(v.sub(ay).mul((bx - ax) / l));
  return d ? max(d, s) : s;
}, null);
/** The value at v of a curve through [[v, value], ...], straight between its points */
export const curve = (v, pts) => pts.slice(1).reduce((y, [x, h], i) => y.add(clamp(v.sub(pts[i][0]).div(x - pts[i][0]), 0.0, 1.0).mul(h - pts[i][1])), float(pts[0][1]));
