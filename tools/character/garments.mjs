// tools/character/garments.mjs
// The people's own clothes (winter, sport, work): cut from the cloth body MakeHuman wraps round its figure ("helper-tights",
// neck to ankles) by lines at a height or along an arm, laid off the body, smoothed so that no muscle shows through, with
// thick hems, collars and hoods, and zones for the colours. Every vertex is a mix of base vertices, so a garment is
// computed for each body of shapes.mjs alike. Their relief (seams, quilting, folds, zips, pockets) is drawn into one grey tile each.
import { baseMesh } from './mh.mjs';
import { WEIGHTS, fitted } from './shapes.mjs';
import { B, BONE_NAMES, UPPER_ARM } from '../../js/character/skeleton.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ramp = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit: (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); } };

// --- the cloth body, once -------------------------------------------------------------------------------------------------
const man = fitted('man');
const J = (n) => [0, 1, 2].map((k) => man.joints[B[n] * 3 + k]);
const ARM = [0, 1].map((i) => { const s = 'LR'[i], S = J(`upperArm${s}`), E = J(`forearm${s}`), W = J(`hand${s}`); return { S, E, W, u: V.unit(V.sub(E, S)), f: V.unit(V.sub(W, E)) }; });
const kind = BONE_NAMES.map((n) => (/^(upperArm|forearm|hand|finger)/.test(n) ? 1 : /^(thigh|shin|foot|toe)/.test(n) ? 2 : 0));
/** Where a base vertex is on the clothes: part 0 trunk, 1 arm, 2 leg; side; d (m) down the arm from the shoulder; a: the angle
 *  round trunk, arm or leg, 0 ahead (arms: outside), towards the left; the leg's height is y */
function place(v) {
  const p = [0, 1, 2].map((k) => man.pos[v * 3 + k]), w = [0, 0, 0];
  for (const [b, k] of WEIGHTS[v]) w[kind[b]] += k;
  const side = p[0] >= 0 ? 0 : 1, part = w[1] > 0.5 ? 1 : w[2] > 0.5 && p[1] < 0.93 ? 2 : 0, arm = ARM[side], sg = side ? -1 : 1;
  const fromE = V.dot(V.sub(p, arm.E), V.unit([0, 1, 2].map((k) => arm.u[k] + arm.f[k]))) > 0;
  const dir = fromE ? arm.f : arm.u, o = fromE ? arm.E : arm.S, d = V.sub(p, o), along = V.dot(d, dir), r = d.map((x, k) => x - dir[k] * along);
  const ahead = V.unit([0, 0, 1].map((x, k) => x - dir[k] * dir[2])), out = V.cross(ahead, dir).map((x) => x * sg);
  return { p, part, side, w, d: (fromE ? UPPER_ARM : 0) + along, ...round(p, r, ahead, out, sg, part) };
}
function round(p, r, ahead, out, sg, part) { const as = [Math.atan2(p[0], p[2] + 0.005), Math.atan2(V.dot(r, ahead), V.dot(r, out) * (V.dot(out, [sg, 0.4, 0]) > 0 ? 1 : -1)), Math.atan2(p[0] - sg * 0.09, p[2])]; return { a: as[part], as }; }
const CLOTH = (() => {
  const faces = baseMesh().faces.filter((f) => f.g === 'helper-tights'), at = new Map();
  for (const f of faces) for (const v of f.v) if (!at.has(v)) at.set(v, place(v));
  return { faces, at };
})();

/** A mesh whose vertices are mixes of base vertices: { mix: [Map base vertex -> weight], f: [fields …], tri: [[a, b, c, zone]] } */
function clothMesh() {
  const ids = new Map(), mix = [], at = [], tri = [];
  const id = (v) => { if (!ids.has(v)) { ids.set(v, mix.length); mix.push(new Map([[v, 1]])); at.push({ ...CLOTH.at.get(v) }); } return ids.get(v); };
  for (const { v } of CLOTH.faces) for (let i = 1; i < v.length - 1; i++) tri.push([id(v[0]), id(v[i]), id(v[i + 1]), 0]);
  return { mix, at, tri };
}
const blendAngle = (a, b, t) => { let d = b - a; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; return a + d * t; };
/** Cut along field(at) = 0. keep: only the positive side stays; else both, the positive side's triangles go through zone() */
function cut(m, field, { keep = true, zone = null } = {}) {
  const val = m.at.map(field), made = new Map(), out = [];
  // (a vertex close to the line moves onto it: no slivers)
  const mid = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    if (!made.has(key)) {
      const [x, y] = a < b ? [a, b] : [b, a], t = clamp(val[x] / (val[x] - val[y]), 0.02, 0.98), M = new Map();
      for (const [v, w] of m.mix[x]) M.set(v, (M.get(v) || 0) + w * (1 - t));
      for (const [v, w] of m.mix[y]) M.set(v, (M.get(v) || 0) + w * t);
      const A = m.at[x], C = m.at[y], near = t < 0.5 ? A : C;
      m.mix.push(M);
      m.at.push({ ...near, p: A.p.map((q, k) => q + (C.p[k] - q) * t), as: A.as.map((x, k) => blendAngle(x, C.as[k], t)), a: A.part === C.part ? blendAngle(A.a, C.a, t) : near.a, d: A.d + (C.d - A.d) * t, w: A.w.map((q, k) => q + (C.w[k] - q) * t) });
      val.push(0);
      made.set(key, m.mix.length - 1);
    }
    return made.get(key);
  };
  for (const t of m.tri) {
    const s = t.slice(0, 3).map((v) => val[v] >= 0), n = s.filter(Boolean).length, z = (side) => (zone && side ? zone(t[3]) : t[3]);
    if (n === 3) out.push([t[0], t[1], t[2], z(true)]);
    else if (n === 0) { if (!keep) out.push([...t]); } else {
      const i = s.findIndex((x) => x === (n === 1)), a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], ab = mid(a, b), ca = mid(c, a); // (a is alone on its side)
      if (n === 1 || !keep) out.push([a, ab, ca, z(n === 1)]);
      if (n === 2 || !keep) out.push([ab, b, c, z(n === 2)], [ab, c, ca, z(n === 2)]);
    }
  }
  m.tri = out;
  return m;
}
const legField = (v) => Math.min(v.w[2] - 0.5, (0.93 - v.p[1]) * 6);
/** Only the pieces that hang together with a good part of the whole (no scraps left under the chin) */
function largest(m) {
  const par = m.mix.map((_, i) => i), root = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, n = new Map();
  for (const t of m.tri) { par[root(t[1])] = root(t[0]); par[root(t[2])] = root(t[0]); }
  for (const t of m.tri) { const r = root(t[0]); n.set(r, (n.get(r) || 0) + 1); }
  m.tri = m.tri.filter((t) => n.get(root(t[0])) > m.tri.length * 0.15);
}
/** Only the vertices the triangles use */
function compact(m) {
  const map = new Map(), id = (v) => { if (!map.has(v)) map.set(v, map.size); return map.get(v); };
  m.tri = m.tri.map((t) => [id(t[0]), id(t[1]), id(t[2]), t[3]]);
  const mix = [], at = []; for (const [v, i] of map) { mix[i] = m.mix[v]; at[i] = m.at[v]; }
  m.mix = mix; m.at = at;
  return m;
}
export function normalsOf(pos, tri) {
  const n = new Float64Array(pos.length);
  for (const [a, b, c] of tri) {
    const u = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]), v = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]), x = V.cross(u, v);
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[i * 3 + k] += x[k];
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}
function topology(m) {
  const near = m.mix.map(() => new Set()), edges = new Map();
  for (const [a, b, c] of m.tri) for (const [x, y] of [[a, b], [b, c], [c, a]]) { near[x].add(y); near[y].add(x); edges.set(`${x},${y}`, [x, y]); }
  const next = new Map(); for (const [x, y] of edges.values()) if (!edges.has(`${y},${x}`)) next.set(x, y); // (open edges, in the triangles' sense)
  const loops = [], seen = new Set();
  for (const s of next.keys()) { if (seen.has(s)) continue; const l = []; let v = s; while (v !== undefined && !seen.has(v)) { seen.add(v); l.push(v); v = next.get(v); } if (l.length > 4) loops.push(l); }
  return { near: near.map((s) => [...s]), loops, rim: new Set([...next.keys(), ...next.values()]) };
}

/** Below the hips a top hangs from them: round the outside of both legs, its edge level, whatever the body under it does */
function hang(Q, at, count) {
  const low = []; for (let v = 0; v < count; v++) if (at[v].w[1] < 0.3 && at[v].p[1] < 1.0) low.push(v);
  if (!low.length) return;
  // (how high the man's heights are on this body, from its sides)
  const side = low.filter((v) => Math.abs(at[v].p[0]) > 0.1), my = side.reduce((s, v) => s + at[v].p[1], 0) / side.length, mq = side.reduce((s, v) => s + Q[v * 3 + 1], 0) / side.length;
  const a = side.reduce((s, v) => s + (at[v].p[1] - my) * (Q[v * 3 + 1] - mq), 0) / Math.max(1e-9, side.reduce((s, v) => s + (at[v].p[1] - my) ** 2, 0));
  const P = low.map((v) => [Q[v * 3], Q[v * 3 + 2]]);
  low.forEach((v, i) => {
    const y = at[v].p[1], t = 1 - ramp(y, 0.9, 0.985), pts = P.filter((_, k) => Math.abs(at[low[k]].p[1] - y) < 0.022);
    if (!t || pts.length < 6) return;
    const cz = (Math.min(...pts.map((p) => p[1])) + Math.max(...pts.map((p) => p[1]))) / 2, x = P[i][0], z = P[i][1] - cz, r = Math.hypot(x, z) || 1e-6, dx = x / r, dz = z / r;
    // the hull's edge in this direction: the least, over all directions, of its reach there
    let R = 9; for (let k = -40; k <= 40; k++) { const w = Math.atan2(dz, dx) + (k / 41) * Math.PI / 2, c = Math.cos(w), s = Math.sin(w), reach = Math.max(...pts.map((p) => p[0] * c + (p[1] - cz) * s)); R = Math.min(R, reach / (dx * c + dz * s)); }
    if (R > r) { Q[v * 3] += dx * (R - r) * t; Q[v * 3 + 2] += dz * (R - r) * t; }
    Q[v * 3 + 1] += (mq + a * (y - my) - Q[v * 3 + 1]) * t;
  });
}
/**
 * One garment: { hem, neck, sleeve, leg: where it ends (y of the hem; neck: 1.4 + the opening's radius round the neck, trousers: the waist's y; m down the arm, y of the
 * trouser leg; null: none), off(at): m off the body, smooth: rounds, relief(at): m more or less (quilting), bands: [[field,
 * zone]] colour zones, collar: { rise, out, zone }, hood: { zone }, hemIn: m the hems turn in, tile: how its grey tile is drawn }
 * → { mix, at, tri, build(shape) → positions } with the turned-in hems, the collar and the hood as triangles of their own
 */
const NAPE = 1.528;
export function garment(o) {
  const down = o.skirt || 0;
  const m = clothMesh();
  // what it covers
  if (o.sleeve === null) cut(m, (v) => 0.5 - v.w[1] + (o.armhole || 0)); else cut(m, (v) => (v.part === 1 ? o.sleeve - v.d : 1));
  if (o.leg === null) cut(m, (v) => (v.w[1] > 0.4 ? 1 : v.p[1] - (typeof o.hem === 'function' ? o.hem(v) : o.hem))); else cut(m, (v) => (v.w[1] > 0.4 ? 1 : v.p[1] - o.leg));
  cut(m, (v) => (v.w[1] > 0.6 ? 1 : o.neck < 1.3 ? o.neck - v.p[1] : Math.max(1.44 - v.p[1], Math.hypot(v.p[0], v.p[2] + 0.012) - o.neck + 1.4, NAPE - (o.neck - 1.479) * 2.5 - v.p[1] - 0.15 * ramp(v.p[2] + 0.012, -0.05, -0.005)))); // (round the neck, and up to the nape behind: the neck leans forward, a radius alone would dip there)
  cut(m, (v) => v.w[1] - 0.5, { keep: false }); cut(m, legField, { keep: false }); // (edges where sleeves and trouser legs are sewn on)
  largest(m); compact(m);
  for (const [field, zone] of o.bands || []) cut(m, field, { keep: false, zone: (z) => (typeof zone === 'function' ? zone(z) : zone) });
  compact(m);
  const T = topology(m), count = m.mix.length;
  const rimZone = new Map(); for (const t of m.tri) for (const v of t.slice(0, 3)) if (T.rim.has(v)) rimZone.set(v, t[3]);
  // the hems turned in, the collar standing up: rows of vertices added along the open edges; how each lies is said per row
  const rows = []; // { from: rim loop, ids, move(shape context) }
  const addRow = (loop, prev, how, zone, flip = false) => {
    const ids = loop.map((v) => { m.mix.push(m.mix[v]); m.at.push({ ...m.at[v] }); return m.mix.length - 1; });
    for (let i = 0; i < loop.length; i++) { const j = (i + 1) % loop.length, z = zone ?? rimZone.get(loop[i]) ?? 0, q = [prev[i], prev[j], ids[j], ids[i]]; m.tri.push(flip ? [q[0], q[1], q[2], z] : [q[1], q[0], q[3], z], flip ? [q[0], q[2], q[3], z] : [q[1], q[3], q[2], z]); }
    rows.push({ loop, ids, how });
    return ids;
  };
  for (const loop of T.loops) {
    const c = loop.reduce((s, v) => s.map((x, k) => x + m.at[v].p[k] / loop.length), [0, 0, 0]), isNeck = c[1] > 1.4 && Math.abs(c[0]) < 0.05;
    if (isNeck && o.hood) { // a hood lying on the back: [out, up] from the neck's edge, before and behind, from its outside over the opening down into it
      const front = [[0.004, 0.006], [0.010, 0.014], [0.014, 0.024], [0.014, 0.033], [0.011, 0.040], [0.008, 0.043], [0.005, 0.042], [0.002, 0.038], [-0.004, 0.03], [-0.01, 0.006]];
      const back = [[0.018, -0.045], [0.046, -0.092], [0.082, -0.070], [0.098, -0.012], [0.086, 0.036], [0.064, 0.050], [0.046, 0.030], [0.030, 0.012], [0.008, 0.046], [-0.008, 0.012]];
      let last = loop; front.forEach((f, i) => { last = addRow(loop, last, { hood: [f, back[i]] }, i > 4 ? 1 : 0); });
    } else if (isNeck && o.collar) {
      const { rise = 0.05, out = 0.004, lean = 0.012, zone } = o.collar;
      const a = addRow(loop, loop, { up: 0.5, rise, out: out + 0.002 }, zone), b = addRow(loop, a, { up: 1, rise, out: out - lean }, zone), d = addRow(loop, b, { up: 1.02, rise, out: out - lean - 0.007 }, zone);
      addRow(loop, d, { up: 0.2, rise, out: out - 0.012 }, zone);
    } else {
      const t = o.hemIn ?? 0.008, d = c[1] < 1 && Math.abs(c[0]) < 0.05 ? down : 0, s = d ? addRow(loop, loop, { in: -0.004, back: 0, down: d }) : loop, a = addRow(loop, s, { in: t, back: -0.001, down: d });
      addRow(loop, a, { in: t * 1.4, back: 0.02, down: d });
    }
  }
  const build = (shape) => {
    const base = shape.pos, P = new Float64Array(m.mix.length * 3);
    m.mix.forEach((mx, i) => { for (const [v, w] of mx) for (let k = 0; k < 3; k++) P[i * 3 + k] += base[v * 3 + k] * w; });
    const body = m.tri.filter((t) => t[0] < count && t[1] < count && t[2] < count), N0 = normalsOf(P, body), Q = P.slice(0, count * 3);
    const relax = (A, n, k) => { for (let r = 0; r < n; r++) { const C = A.slice(); for (let v = 0; v < count; v++) { const near = T.rim.has(v) ? T.near[v].filter((x) => T.rim.has(x)) : T.near[v]; if (!near.length) continue; let d = 0; for (let i = 0; i < 3; i++) { let s = 0; for (const x of near) s += C[x * 3 + i]; d += (s / near.length - C[v * 3 + i]) * N0[v * 3 + i]; } for (let i = 0; i < 3; i++) A[v * 3 + i] += N0[v * 3 + i] * d * k; } } };
    for (let r = 0; r < 3; r++) { const C = N0.slice(); for (const v of T.rim) { const near = T.near[v].filter((x) => T.rim.has(x)); for (let k = 0; k < 3; k++) N0[v * 3 + k] = C[v * 3 + k] + near.reduce((s, x) => s + C[x * 3 + k], 0); const l = Math.hypot(N0[v * 3], N0[v * 3 + 1], N0[v * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N0[v * 3 + k] /= l; } }
    const off = m.at.slice(0, count).map((a) => (typeof o.off === 'function' ? o.off(a) : o.off));
    for (let v = 0; v < count; v++) for (let k = 0; k < 3; k++) Q[v * 3 + k] += N0[v * 3 + k] * off[v];
    // smooth, and out again where it came nearer the body than it should
    for (let r = 0; r < (o.smooth ?? 6); r++) {
      relax(Q, 2, 0.5);
      for (let v = 0; v < count; v++) { let d = 0; for (let k = 0; k < 3; k++) d += (Q[v * 3 + k] - P[v * 3 + k]) * N0[v * 3 + k]; const want = off[v] * (o.close ?? 0.75); if (d < want) for (let k = 0; k < 3; k++) Q[v * 3 + k] += N0[v * 3 + k] * (want - d); }
    }
    relax(Q, 1, 0.35);
    for (let r = 0; r < 3; r++) { const C = Q.slice(); for (const v of T.rim) { const near = T.near[v].filter((x) => T.rim.has(x)); if (near.length === 2) for (let k = 0; k < 3; k++) Q[v * 3 + k] = C[v * 3 + k] * 0.5 + (C[near[0] * 3 + k] + C[near[1] * 3 + k]) * 0.25; } }
    if (o.layout === 'top') hang(Q, m.at, count);
    const N = normalsOf(Q, body);
    // (the exact cut leaves slivers at the edges, whose normals point anywhere: the edge's own run decides there)
    for (let r = 0; r < 6; r++) { const C = N.slice(); for (const v of T.rim) { const near = T.near[v].filter((x) => T.rim.has(x)), all = r < 2 ? T.near[v] : near; for (let k = 0; k < 3; k++) N[v * 3 + k] = C[v * 3 + k] * (r < 2 ? 0.2 : 1) + all.reduce((s, x) => s + C[x * 3 + k], 0); const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N[v * 3 + k] /= l; } }
    if (o.relief) for (let v = 0; v < count; v++) { const r = o.relief(m.at[v]); for (let k = 0; k < 3; k++) Q[v * 3 + k] += N[v * 3 + k] * r; }
    const R = new Float64Array(m.mix.length * 3); R.set(Q);
    for (const { loop, ids, how } of rows) {
      const c = [0, 1, 2].map((k) => loop.reduce((s, v) => s + Q[v * 3 + k], 0) / loop.length);
      const ahead = loop.filter((v) => { const x = Q[v * 3] - c[0], z = Q[v * 3 + 2] - c[2]; return z > 0.85 * Math.hypot(x, z); }), front = ahead.reduce((s, v) => s + Q[v * 3 + 1], 0) / (ahead.length || 1); // (the edge's height in front)
      // (the way back into the garment: from the edge towards the vertices behind it)
      let ways = loop.map((v) => { const inner = T.near[v].filter((x) => !T.rim.has(x)); return inner.length ? V.unit([0, 1, 2].map((k) => inner.reduce((s, x) => s + Q[x * 3 + k], 0) / inner.length - Q[v * 3 + k])) : [0, 0, 0]; });
      for (let r = 0; r < 8; r++) ways = ways.map((w, i) => { const a = ways[(i + 1) % ways.length], z = ways[(i + ways.length - 1) % ways.length]; return V.unit([0, 1, 2].map((k) => w[k] + a[k] + z[k])); });
      loop.forEach((v, i) => {
        const p = [0, 1, 2].map((k) => Q[v * 3 + k]), n = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], b = ways[i];
        let q;
        if (how.hood) {
          const h = V.unit([p[0] - c[0], 0, p[2] - c[2]]), t = ramp(-h[2], -0.35, 0.8), [f, r] = how.hood, out = f[0] + (r[0] - f[0]) * t, up = f[1] + (r[1] - f[1]) * t * (r[1] < f[1] ? 0.35 + 0.65 * ramp(-h[2], 0.3, 1) : 1);
          q = [p[0] + h[0] * out, p[1] + up, p[2] + h[2] * out];
        } else if (how.up !== undefined) { const h = V.unit([p[0] - c[0], 0, p[2] - c[2]]); 
          // (a high collar's upper edge is one even line, a little higher behind: over the shoulders, where the jacket itself climbs the neck, less of it stands up)
          const tall = how.rise > 0.036, side = 1 - Math.abs(h[2]), rise = tall ? Math.max(how.rise * 0.42, front + how.rise + 0.05 * ramp(-h[2], -1, 0.35) - p[1]) : how.rise, up = how.up * rise, out = how.out - (tall ? 0.012 * side * Math.min(1, how.up) : 0);
          q = [p[0] + h[0] * out, p[1] + up, p[2] + h[2] * out + up * 0.12];
        } else { q = p.map((x, k) => x - n[k] * how.in + b[k] * how.back); q[1] -= how.down || 0; }
        R.set(q, ids[i] * 3);
      });
    }
    return R;
  };
  return { ...m, build, name: o.name };
}

// --- the grey tiles -------------------------------------------------------------------------------------------------------
// charts in a tile (u, v from the lower left): front, back of the trunk; one sleeve; one leg (left and right share them)
const CHART = {
  top: { front: [0.01, 0.42, 0.485, 0.57], back: [0.505, 0.42, 0.485, 0.57], arm: [0.01, 0.01, 0.98, 0.39] },
  legs: { front: [0.01, 0.76, 0.485, 0.23], back: [0.505, 0.76, 0.485, 0.23], leg: [0.01, 0.01, 0.98, 0.73] },
  full: { front: [0.01, 0.64, 0.485, 0.35], back: [0.505, 0.64, 0.485, 0.35], arm: [0.01, 0.37, 0.98, 0.25], leg: [0.01, 0.01, 0.98, 0.34] }
};
const SPAN = { top: [0.78, 1.62], legs: [0.8, 1.14], full: [0.8, 1.62], leg: [0.04, 0.96], arm: [-0.08, 0.6] };
/** uv per triangle corner */
export function chartUv(m, layout) {
  const C = CHART[layout], uv = [];
  for (const t of m.tri) {
    const at = t.slice(0, 3).map((v) => m.at[v]), mid = (f) => (f(at[0]) + f(at[1]) + f(at[2])) / 3, part = C.arm && mid((v) => v.w[1]) > 0.5 ? 1 : C.leg && mid(legField) > 0 ? 2 : 0;
    const mean = Math.atan2(mid((v) => Math.sin(v.as[part])), mid((v) => Math.cos(v.as[part]))), near = (a) => { let d = a - mean; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; return mean + d; };
    uv.push(at.map((a) => {
      if (part) { const c = part === 1 ? C.arm : C.leg, [lo, hi] = part === 1 ? SPAN.arm : SPAN.leg, s = part === 1 ? a.d : a.p[1], ang = near(a.as[part]) * (part === 2 && a.side ? -1 : 1); return [c[0] + c[2] * clamp(ang / (2 * Math.PI) + 0.5, 0, 1), c[1] + c[3] * clamp((s - lo) / (hi - lo))]; }
      const front = Math.abs(mean) < Math.PI / 2, c = front ? C.front : C.back, [lo, hi] = SPAN[layout], half = front ? near(a.as[0]) : near(a.as[0]) - Math.sign(mean) * Math.PI;
      return [c[0] + c[2] * clamp(half / Math.PI + 0.5), c[1] + c[3] * clamp((a.p[1] - lo) / (hi - lo))];
    }));
  }
  return uv;
}
// value noise
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 3) * 0.15;
/** Creases across a sleeve or a leg: long, a little slanted, only where the cloth is pressed together (`where` 0 … 1) */
const creases = (a, s, where, f = 46) => { const w = fbm(a * 1.6 + s * 6, s * 9) * 5.2, r = 1 - Math.abs(Math.sin((s * f + a * 1.1 + w))); return (r ** 2.2 - 0.32) * where; };
const line = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
/** A stitched seam: a dark groove with a light edge each side */
const seam = (x, c, w = 0.0022) => -0.26 * line(x, c, w) + 0.06 * (line(x, c - w * 2.4, w) + line(x, c + w * 2.4, w));

/**
 * A garment's tile, `size` px square, 8 bit grey (0.62 is flat). draw({ part: 'front' | 'back' | 'arm' | 'leg', x: m across from the
 * middle (arms, legs: round, from the outside / the front), y: height, d: m down the arm }) → what is added
 */
export function tile(layout, draw, size = 512, soft = 1) {
  const out = new Uint8Array(size * size).fill(158), C = CHART[layout];
  for (const [part, c] of Object.entries(C)) {
    const x0 = Math.max(0, Math.floor((c[0] - 0.006) * size)), x1 = Math.min(size, Math.ceil((c[0] + c[2] + 0.006) * size)), y0 = Math.max(0, Math.floor((c[1] - 0.006) * size)), y1 = Math.min(size, Math.ceil((c[1] + c[3] + 0.006) * size));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      const u = ((i + 0.5) / size - c[0]) / c[2] - 0.5, v = ((j + 0.5) / size - c[1]) / c[3];
      let s;
      if (part === 'arm') { const d = SPAN.arm[0] + v * (SPAN.arm[1] - SPAN.arm[0]); s = { part, x: u * 0.34, a: u * 2 * Math.PI, d, y: 0 }; } else if (part === 'leg') { const y = SPAN.leg[0] + v * (SPAN.leg[1] - SPAN.leg[0]); s = { part, x: u * 0.44, a: u * 2 * Math.PI, y, d: 0 }; } else { const [lo, hi] = SPAN[layout]; s = { part, x: u * 0.5, a: u * Math.PI, y: lo + v * (hi - lo), d: 0 }; }
      // the folds every cloth has
      const f = part === 'arm' ? creases(s.a, s.d, 0.2 + 0.9 * line(s.d, 0.3, 0.09) + 0.5 * line(s.d, 0.5, 0.06)) : part === 'leg' ? creases(s.a, s.y, 0.12 + 0.75 * line(s.y, 0.49, 0.09) + 0.85 * line(s.y, 0.13, 0.08) + 0.45 * line(s.y, 0.84, 0.06), 38)
        : creases(s.x * 7, s.y + Math.abs(s.x) * 0.5, 0.1 + 0.5 * line(s.y, 1.06, 0.1) + 0.45 * line(Math.abs(s.x), 0.19, 0.05) * line(s.y, 1.33, 0.09), 30);
      const g = 0.62 + soft * f * 0.13 + (fbm(s.x * 26, (s.y + s.d) * 26) - 0.5) * 0.07 * soft + draw(s);
      out[(size - 1 - j) * size + i] = Math.round(clamp(g) * 255);
    }
  }
  return out;
}

// --- the wardrobe's own cuts ----------------------------------------------------------------------------------------------
const zipOn = (s, from, to) => (s.part === 'front' && s.y > from && s.y < to ? -0.34 * line(Math.abs(s.x), 0.0055, 0.0028) + 0.16 * line(s.x, 0, 0.0022) * (Math.sin(s.y * 1400) > 0 ? 1 : 0.2) : 0);
const slantZip = (s, y0, y1, x0, x1) => { if (s.part !== 'front' || s.y < y0 || s.y > y1) return 0; const x = x0 + ((x1 - x0) * (s.y - y0)) / (y1 - y0); return -0.4 * line(Math.abs(s.x), x, 0.003) + 0.12 * line(Math.abs(s.x), x + 0.006, 0.0025); };
const ribs = (s, on, f = 900) => (on ? 0.09 * Math.sin((s.part === 'arm' || s.part === 'leg' ? s.x : s.x) * f) : 0);
const isArm = (v) => v.w[1] > 0.5, isLeg = (v) => v.part === 2;
const shoulderSeam = () => 0; // (the sleeve's own edge shows it)
const roomy = (trunk, arm, leg) => (v) => { const a = v.w[1], l = v.part === 2 ? 1 : 0; return trunk * (1 - a) * (1 - l) + arm * a * (0.8 + 0.4 * ramp(v.d, 0, 0.3)) + leg * l; };
const snug = (v, at, by) => by * line(v.p[1], at, 0.03);

export const GARMENTS = {
  skiJacket: {
    layout: 'top', hem: 0.87, neck: 1.479, sleeve: 0.548, leg: null, smooth: 10, close: 0.8, hemIn: 0.014, zones: ['main', 'second', 'accent'],
    off: (v) => roomy(0.034, 0.026, 0.034)(v) - 0.008 * ramp(v.p[1], 1.38, 1.47) * (1 - v.w[1]), collar: { rise: 0.075, out: 0.006, lean: 0.008, zone: 1 },
    bands: [[(v) => (isArm(v) ? 0.13 - v.d : v.p[1] - 1.335), 1], [(v) => (isArm(v) ? v.d - 0.5 : -1), 1]],
    draw: (s) => zipOn(s, 0.87, 1.6) + slantZip(s, 1.0, 1.15, 0.105, 0.135) + slantZip(s, 1.27, 1.39, 0.09, 0.085) + shoulderSeam(s) + (s.part === 'arm' ? seam(s.d, 0.13) + seam(s.d, 0.5) - 0.2 * line(s.d, 0.525, 0.006) : seam(s.y, 1.335) + seam(s.y, 0.895))
  },
  downJacket: {
    layout: 'top', hem: 0.93, neck: 1.479, sleeve: 0.545, leg: null, smooth: 10, close: 0.85, hemIn: 0.018, zones: ['main', 'second'], off: roomy(0.036, 0.03, 0.034), collar: { rise: 0.07, out: 0.01, lean: 0.006, zone: 0 },
    relief: (v) => 0.011 * (Math.abs(Math.sin(((isArm(v) ? v.d : v.p[1]) * Math.PI) / 0.075)) ** 0.7 - 0.6),
    draw: (s) => { const t = (s.part === 'arm' ? s.d : s.y) / 0.075, k = Math.abs(Math.sin(t * Math.PI)), up = Math.sin(((t % 1) + 1) % 1 * Math.PI * 2) * (s.part === 'arm' ? -1 : 1); return -0.42 * (1 - k) ** 5 + 0.1 * k ** 0.6 - 0.05 - 0.07 * up + 0.07 * creases(s.x * 24, (s.y + s.d) * 0.4, (1 - k) ** 0.8, 20) + zipOn(s, 0.9, 1.6) + slantZip(s, 1.0, 1.13, 0.11, 0.13); }
  },
  softshell: {
    layout: 'top', hem: 0.93, neck: 1.479, sleeve: 0.55, leg: null, smooth: 7, close: 0.8, zones: ['main', 'second', 'accent'], off: roomy(0.021, 0.014, 0.02), collar: { rise: 0.06, out: 0.004, lean: 0.006, zone: 0 },
    bands: [[(v) => (isArm(v) ? -1 : Math.abs(v.a) - 1.05 - (v.p[1] > 1.32 ? (v.p[1] - 1.32) * 6 : 0)) , 1], [(v) => (isArm(v) ? Math.abs(Math.abs(v.a) - Math.PI) < 1.1 && v.d > 0.02 ? 1.1 - Math.abs(Math.abs(v.a) - Math.PI) : -0.01 - Math.abs(Math.abs(v.a) - 2.04) * 0.02 : -1), 1]],
    draw: (s) => zipOn(s, 0.93, 1.6) + slantZip(s, 1.0, 1.12, 0.105, 0.125) + slantZip(s, 1.28, 1.37, 0.075, 0.075) * (s.x > 0 ? 1 : 0) + shoulderSeam(s) + (s.part === 'arm' ? seam(s.d, 0.52) : seam(s.y, 0.95))
  },
  sweater: {
    layout: 'top', hem: 0.94, neck: 1.472, sleeve: 0.55, leg: null, smooth: 6, close: 0.75, zones: ['main', 'second', 'accent'], off: (v) => roomy(0.018, 0.013, 0.02)(v) - snug(v, 0.95, 0.004), collar: { rise: 0.018, out: 0.002, lean: 0.004, zone: 0 },
    bands: [[(v) => (isArm(v) ? 0.03 - Math.abs(v.d - 0.1) : 0.028 - Math.abs(v.p[1] - 1.375)), 1]],
    draw: (s) => { const rib = s.part === 'arm' ? s.d > 0.49 : s.y < 0.99 || s.y > 1.49; return ribs(s, rib) + (rib ? 0 : 0.045 * Math.sin(s.x * 1300) * Math.sin((s.y + s.d) * 1100)) + shoulderSeam(s) + (s.part === 'arm' ? seam(s.d, 0.49) : seam(s.y, 0.99)); }
  },
  hoodie: {
    layout: 'top', hem: 0.92, neck: 1.479, sleeve: 0.55, leg: null, smooth: 7, close: 0.75, zones: ['main', 'second'], hood: true, off: (v) => roomy(0.023, 0.018, 0.022)(v) - snug(v, 0.93, 0.006), collar: { rise: 0.04, out: 0.012, lean: 0.002, zone: 0 },
    draw: (s) => ribs(s, s.part === 'arm' ? s.d > 0.5 : s.y < 0.965) + shoulderSeam(s) + (s.part === 'arm' ? seam(s.d, 0.5) : seam(s.y, 0.965)) + (s.part === 'front' && s.y > 0.985 && s.y < 1.16 ? (Math.abs(Math.abs(s.x) - (0.135 - Math.max(0, s.y - 1.04) * 0.55)) < 0.0035 ? -0.2 : 0) + (Math.abs(s.y - 1.157) < 0.0035 && Math.abs(s.x) < 0.075 ? -0.2 : 0) : 0) + (s.part === 'front' && s.y > 1.3 ? 0.3 * line(Math.abs(s.x), 0.03 + (s.y - 1.3) * 0.1, 0.003) : 0)
  },
  jersey: {
    layout: 'top', hem: 0.94, neck: 1.472, sleeve: 0.2, leg: null, smooth: 3, close: 0.7, zones: ['main', 'second', 'accent'], off: roomy(0.009, 0.009, 0.01), collar: { rise: 0.022, out: 0.002, lean: 0.003, zone: 1 },
    bands: [[(v) => (isArm(v) ? Math.max(v.d - 0.165, Math.min(0.075 - v.d, v.p[1] - 1.375)) : v.p[1] - 1.375), 1]], // (the yoke ends on the sleeve in a line of its own, not along the armhole's vertices)
    draw: (s) => zipOn(s, 1.0, 1.6) + shoulderSeam(s) + (s.part === 'back' && s.y < 1.08 ? seam(s.y, 1.075) + (s.y < 1.075 ? seam(Math.abs(s.x), 0.05) : 0) : 0)
  },
  raceSuit: {
    layout: 'full', hem: 0.8, neck: 1.472, sleeve: 0.555, leg: 0.085, smooth: 3, close: 0.7, zones: ['main', 'second', 'accent'], off: roomy(0.007, 0.006, 0.006), collar: { rise: 0.035, out: 0.002, lean: 0.004, zone: 1 }, soft: 0.55,
    bands: [[(v) => (isArm(v) ? Math.min(0.42 - Math.abs(v.a), (v.d - 0.07) * 6) : isLeg(v) ? 0.5 - Math.abs(Math.abs(v.a) - Math.PI / 2) : Math.abs(v.a) > 1.25 && Math.abs(v.a) < 1.9 && v.p[1] < 1.36 ? 0.3 - Math.abs(Math.abs(v.a) - Math.PI / 2) : -0.02), 1]],
    draw: (s) => zipOn(s, 1.0, 1.6) + shoulderSeam(s)
  },
  wetsuit: {
    layout: 'full', hem: 0.8, neck: 1.472, sleeve: 0.555, leg: 0.085, smooth: 4, close: 0.75, zones: ['main', 'second'], off: roomy(0.009, 0.008, 0.008), collar: { rise: 0.03, out: 0.002, lean: 0.004, zone: 0 }, soft: 0.5,
    bands: [[(v) => (isArm(v) || isLeg(v) ? -1 : Math.min(v.p[1] - 1.1, 1.05 - Math.abs(Math.abs(v.a) - Math.PI / 2 - 0.4))), 1]],
    draw: (s) => (s.part === 'leg' ? -0.12 * line(s.y, 0.5, 0.07) * (Math.abs(s.a) < 1 ? 1 : 0) * (0.6 + 0.4 * Math.sin(s.y * 260)) : 0) + (s.part === 'back' && s.y > 0.95 ? zipOn({ ...s, part: 'front' }, 0.95, 1.5) : 0)
  },
  hockeyJersey: {
    layout: 'top', hem: 0.888, skirt: 0.085, neck: 1.482, sleeve: 0.545, leg: null, smooth: 12, close: 0.85, zones: ['main', 'second', 'accent'], collar: { rise: 0.012, out: 0.002, lean: 0.004, zone: 1 },
    off: (v) => roomy(0.05, 0.034, 0.05)(v) + 0.016 * line(v.p[1], 1.42, 0.05) * (1 - 0.3 * v.w[1]) * (Math.abs(v.p[0]) > 0.1 ? 1 : 0),
    bands: [[0.37, 0.991, 1], [0.43, 0.939, 0], [0.443, 0.926, 2], [0.467, 0.902, 0]].map(([d, y, z]) => [(v) => (isArm(v) ? v.d - d : y - v.p[1]), z]), // (one after the other downwards: a narrow stripe lies between two rows of vertices)
    draw: (s) => (Math.sin(s.x * 900) * Math.sin((s.y + s.d) * 900) > 0.72 ? -0.08 : 0) + shoulderSeam(s)
  },
  skiPants: {
    layout: 'legs', hem: 0.8, neck: 1.03, sleeve: null, leg: 0.075, smooth: 9, close: 0.8, hemIn: 0.014, zones: ['main', 'second', 'accent'], off: (v) => (isLeg(v) ? 0.023 + 0.016 * ramp(v.p[1], 0.4, 0.12) : 0.02 - 0.01 * ramp(v.p[1], 0.94, 1.03)),
    bands: [[(v) => (isLeg(v) && v.p[1] < 0.2 ? 0.2 - v.p[1] : -0.02), 1]],
    draw: (s) => (s.part === 'leg' ? seam(Math.abs(s.a), Math.PI / 2, 0.014) + (s.a > 0 ? 0 : 0) + seam(s.y, 0.2) - 0.3 * line(Math.abs(s.a) - Math.PI / 2, 0.12, 0.018) * (s.y > 0.62 && s.y < 0.86 ? 1 : 0) : slantZip(s, 0.86, 0.98, 0.13, 0.1) + (s.y > 0.985 ? 0.05 : 0) + seam(s.y, 0.985) + (s.part === 'front' && s.y < 0.985 ? seam(s.x, 0) : 0))
  },
  tights: {
    layout: 'legs', hem: 0.8, neck: 1.03, sleeve: null, leg: 0.085, smooth: 3, close: 0.7, zones: ['main', 'second', 'accent'], off: (v) => (isLeg(v) ? 0.006 : 0.008), soft: 0.5, bands: [[(v) => (isLeg(v) ? 0.42 - Math.abs(Math.abs(v.a) - Math.PI / 2) : -0.02), 1]],
    draw: (s) => (s.part === 'leg' ? seam(s.y, 0.12) : seam(s.y, 0.99))
  },
  shorts: {
    layout: 'legs', hem: 0.8, neck: 1.03, sleeve: null, leg: 0.5, smooth: 8, close: 0.8, zones: ['main', 'second', 'accent'], off: (v) => (isLeg(v) ? 0.016 + 0.014 * ramp(v.p[1], 0.8, 0.5) : 0.014 - 0.004 * ramp(v.p[1], 0.94, 1.03)), bands: [[(v) => (isLeg(v) ? 0.17 - Math.abs(Math.abs(v.a) - Math.PI / 2) : -0.02), 1]],
    draw: (s) => (s.part === 'leg' ? seam(s.y, 0.525) + seam(Math.abs(s.a), Math.PI / 2, 0.014) : seam(s.y, 0.985) + slantZip(s, 0.88, 0.97, 0.13, 0.1))
  },
  hockeyPants: {
    layout: 'legs', hem: 0.8, neck: 1.03, sleeve: null, leg: 0.53, smooth: 10, close: 0.85, zones: ['main', 'second', 'accent'], off: (v) => (isLeg(v) ? 0.034 + 0.018 * ramp(v.p[1], 0.8, 0.55) : 0.026 - 0.01 * ramp(v.p[1], 0.94, 1.03)), bands: [[(v) => (isLeg(v) ? 0.28 - Math.abs(Math.abs(v.a) - Math.PI / 2) : -0.02), 1]],
    draw: (s) => (s.part === 'leg' ? seam(s.y, 0.56) + seam(s.y, 0.72) : seam(s.y, 0.985) + (s.part === 'front' && s.y < 0.98 ? 0.2 * (Math.abs(Math.abs(s.x) - Math.abs(((s.y * 60) % 1) - 0.5) * 0.02) < 0.002 ? 1 : 0) : 0))
  },
  bootLegs: { // the shaft of a winter boot; its foot is a shoe's (pack.mjs)
    layout: 'legs', hem: 0.8, neck: 0.3, sleeve: null, leg: 0.07, smooth: 5, close: 0.8, zones: ['main', 'second'], off: (v) => 0.03 - 0.006 * ramp(v.p[1], 0.13, 0.24), collar: null, hemIn: 0.008, soft: 0.6,
    draw: (s) => (s.part === 'leg' ? seam(s.y, 0.265) + 0.08 * Math.sin(s.x * 600) * (s.y > 0.27 ? 1 : 0) : 0)
  }
};
