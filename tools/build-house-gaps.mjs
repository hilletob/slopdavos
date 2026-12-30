// tools/build-house-gaps.mjs — writes js/house-gaps-data.js: the walls missing between two roofs of a house (js/house-gaps.js).
// Builds every module as the bake does and goes along the edges of its roofs: where one looks in under an edge from the open
// (the first face met is turned away), down to the lower roof or the ground, a piece of wall is noted: [ax, az, bx, bz, the
// top at a and b, the foot there], a to b from left to right seen from outside.
// usage: node tools/build-house-gaps.mjs [--list] [slug …]   (with slugs: prints only, writes nothing)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import * as THREE from 'three/webgpu';
import { groundHeight } from '../js/terrain.js';
import { HOUSE_SETTLE } from '../js/house-settle-data.js';
import { gridOf, modules, seen, trianglesOf } from './house-rays.mjs';

globalThis.HOUSES_WITH_GAPS = true;
const ROOT = path.resolve(import.meta.dirname, '..'), args = process.argv.slice(2), PARTS = 4;
const pi = args.indexOf('--part'), part = pi < 0 ? null : +args.splice(pi, 2)[1], list = args.includes('--list'), only = args.filter((a) => !a.startsWith('--'));
// (houses built on their own whose outlines in js/house-settle-data.js are close enough to say where a wall must stand; most are not)
const OUTLINED = new Set(['casa-bellina', 'einzelbauten-6', 'gredighaus', 'promenade-mitte', 'talstrasse-4']);
// (over the low wing's roof, which came down further than the block above it: too deep for the search)
const BY_HAND = { 'promenade-mansard': [[504.5, -905.2, 500.4, -906.3, 11.25, 11.25, 8.1, 8.1, 'Promenade mansard house plaster'], [495.6, -907.7, 492.6, -908.5, 11.25, 11.25, 8.1, 8.1, 'Promenade mansard house plaster']] };
const r2 = (v) => Math.round(v * 100) / 100;

if (part === null) {
  const got = await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((done) => {
    const c = spawn(process.execPath, [import.meta.filename, '--part', String(i), ...only], { stdio: ['ignore', 'pipe', 'inherit'] });
    let s = ''; c.stdout.on('data', (d) => (s += d)); c.on('close', () => done(JSON.parse(s.slice(s.indexOf('@@') + 2))));
  })));
  const both = Object.assign({}, ...got), all = Object.fromEntries(Object.entries(both).map(([s, v]) => [s, v.g])), holed = Object.keys(both).filter((s) => both[s].caps.length).sort(), slugs = Object.keys(all).sort();
  for (const s of slugs) if (list || only.length) console.log(`${s.padEnd(24)} ${all[s].length} pieces, ${Math.round(all[s].reduce((a, g) => a + Math.hypot(g[2] - g[0], g[3] - g[1]) * ((g[4] + g[5] - g[6] - g[7]) / 2), 0))} m²`);
  console.log(`${slugs.length} modules, ${slugs.reduce((a, s) => a + all[s].length, 0)} pieces, ${holed.reduce((a, s) => a + both[s].caps.length, 0)} roof triangles in ${holed.join(', ')}`);
  if (!only.length && !list) {
    writeFileSync(path.join(ROOT, 'js/house-gaps-data.js'), `// Written by tools/build-house-gaps.mjs: the walls missing between two roofs, by module: [ax, az, bx, bz, the top at a and b,\n// the foot at a and b, the mesh whose skin it has]\nexport const HOUSE_GAPS = {\n${slugs.map((s) => `  '${s}': [${all[s].map((g) => JSON.stringify(g)).join(',')}]`).join(',\n')}\n};\n/** The holes in roofs, by quarter: [the house's index, its roof's, a triangle] */\nexport const ROOF_HOLES = {\n${holed.map((s) => `  '${s}': ${JSON.stringify(both[s].caps)}`).join(',\n')}\n};\n`);
  }
  process.exit(0);
}

const SKIN = /(trim|decal|glass|flag|cloth|rail|glow|lamp|sign|metal|wood fence)$/i;
/** Whether a point is in the open: nothing over it or round it seen from behind, but towards (dx, dz) */
function free(ray, x, y, z, dx, dz) {
  // (beside a wide opening one may see one more wall from behind)
  return [[0, 1, 0], [-dx, 0, -dz], [dz, 0, -dx], [-dz, 0, dx]].filter((d) => ray(x, y, z, ...d, 60)?.back).length < 2;
}
/** The first roof or wall under a point, past the balconies' slabs and rails */
function below(ray, x, y, z) {
  for (let d = 0, i = 0; i < 12; i++) {
    const h = ray(x, y - d, z, 0, -1, 0, 80 - d);
    if (!h || !SKIN.test(h.tri.mesh)) return h && { ...h, t: h.t + d };
    d += h.t + 0.01;
  }
  return null;
}
/** `rings`: the outlines of the houses' parts. A roof's edge within them, over a lower roof, always has a wall under it */
export function gapsOf(tris, rings = []) {
  const boxed = rings.map((r) => ({ r, b: [Math.min(...r.map((q) => q[0])), Math.max(...r.map((q) => q[0])), Math.min(...r.map((q) => q[1])), Math.max(...r.map((q) => q[1]))] }));
  const within = (x, z) => boxed.some(({ r, b }) => x > b[0] && x < b[1] && z > b[2] && z < b[3] && ringHas(r, x, z));
  const ray = gridOf(tris), edges = new Map(), k3 = (p, i) => `${Math.round(p[i * 3] * 40)},${Math.round(p[i * 3 + 1] * 40)},${Math.round(p[i * 3 + 2] * 40)}`;
  for (const t of tris) {
    const p = t.p, ax = p[3] - p[0], ay = p[4] - p[1], az = p[5] - p[2], bx = p[6] - p[0], by = p[7] - p[1], bz = p[8] - p[2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-4 || ny / l < 0.3 || SKIN.test(t.mesh)) continue;
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, a = k3(p, i), b = k3(p, j), k = a < b ? `${a}|${b}` : `${b}|${a}`;
      const e = edges.get(k);
      if (e) e.n++; else edges.set(k, { n: 1, a: p.slice(i * 3, i * 3 + 3), b: p.slice(j * 3, j * 3 + 3), c: p.slice(((i + 2) % 3) * 3, ((i + 2) % 3) * 3 + 3) });
    }
  }
  // (which roofs are a house's: one somewhere sees a wall from behind under their edges; a carport's or an awning's do not)
  const up = new Map(), root = (k) => { let q = k; while (up.get(q) !== undefined && up.get(q) !== q) q = up.get(q); return q; };
  for (const [k] of edges) { const [a, b] = k.split('|'); for (const q of [a, b]) if (!up.has(q)) up.set(q, q); up.set(root(a), root(b)); }
  const inner = new Map(), out = [];
  for (const pass of [0, 1]) for (const [key, { n, a, b, c }] of edges) {
    const roof = root(key.split('|')[0]);
    if (pass && !rings.length && !((inner.get(roof) || 0) >= 2) && b[1] - groundHeight(b[0], b[2]) < 4) continue;
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (n !== 1 || L < 0.3) continue;
    const u = [(b[0] - a[0]) / L, (b[2] - a[2]) / L];
    let o = [u[1], -u[0]];
    if ((c[0] - a[0]) * o[0] + (c[2] - a[2]) * o[1] > 0) o = [-o[0], -o[1]];
    const m = Math.max(1, Math.round(L / 0.5)), cols = [];
    for (let k = 0; k < m; k++) {
      const s = ((k + 0.5) * L) / m, f = s / L, x = a[0] + (b[0] - a[0]) * f, z = a[2] + (b[2] - a[2]) * f, top = a[1] + (b[1] - a[1]) * f - 0.04;
      const X = x + o[0] * 0.12, Z = z + o[1] * 0.12, under = below(ray, X, top - 0.02, Z), low = Math.max(under && !under.back ? top - 0.02 - under.t : -Infinity, groundHeight(X, Z));
      const must = within(X + o[0] * 0.25, Z + o[1] * 0.25) && within(x - o[0] * 0.25, z - o[1] * 0.25), col = { s, spans: [], must };
      cols.push(col);
      if (top - low < 0.3 || (under?.back && top - 0.02 - under.t > low)) continue;
      // (a house's wall or roof seen from behind; how far in the wall over or under it stands)
      const ground = groundHeight(X, Z);
      let hung = false; // (a wall over the opening, which stands over a lower roof)
      const look = (y) => { const h = seen(ray, X, y, Z, -o[0], 0, -o[1], 40); return { open: must && !(h && !h.back && h.t < 1.6) ? !!pass : h?.back ? !SKIN.test(h.tri.mesh) : !!pass && (!h || h.t > (low > ground + 1 ? 1.9 : 5)) && ((inner.get(roof) || 0) >= 2 || (hung && low > ground + 1)), h }; };
      let run = null, t = null, skin = null;
      const step = 0.2, ys = [];
      for (let y = low + 0.06; y < top; y += step) ys.push(y);
      const edge = (y0, y1, was) => { for (let q = 0; q < 5; q++) { const y = (y0 + y1) / 2; if (look(y).open === was) y0 = y; else y1 = y; } return (y0 + y1) / 2; };
      if (pass) for (const y of ys) { const h = ray(X, y, Z, -o[0], 0, -o[1], 40); if (h && !h.back && h.t < 1.6 && !SKIN.test(h.tri.mesh)) hung = true; }
      ys.forEach((y, i) => {
        const g = look(y);
        if (g.open && !run) run = [i ? edge(ys[i - 1], y, false) : low, null];
        if (!g.open) {
          if (g.h && g.h.t < 3 && !SKIN.test(g.h.tri.mesh)) { t = g.h.t; skin = g.h.tri.mesh; }
          if (run) { run[1] = edge(ys[i - 1], y, true); col.spans.push(run); run = null; }
        }
      });
      if (run) { run[1] = null; col.spans.push(run); } // (up to the roof's edge)
      col.spans = col.spans.filter(([lo, hi]) => (hi ?? top) - lo > 0.25 && (must ? !ray(X, (lo + (hi ?? top)) / 2, Z, 0, 1, 0, 60)?.back : free(ray, X, (lo + (hi ?? top)) / 2, Z, -o[0], -o[1])));
      Object.assign(col, { t, skin, top, low });
      if (!pass && col.spans.length) inner.set(roof, (inner.get(roof) || 0) + 1);
    }
    if (!pass) continue;
    const ts = cols.map((q) => q.t).filter((v) => v != null).sort((p, q) => p - q), t = ts.length ? ts[ts.length >> 1] : 0.14;
    const skin = cols.find((q) => q.skin)?.skin || null, w = L / m;
    // the columns with the like opening beside each other: one piece
    const done = new Set();
    cols.forEach((q, k) => q.spans.forEach((sp, i) => {
      if (done.has(`${k},${i}`)) return;
      let e = k, low = sp[0], last = sp;
      for (; e + 1 < cols.length; e++) {
        const j = cols[e + 1].spans.findIndex((r) => (r[1] === null) === (sp[1] === null) && (r[1] === null || Math.abs(r[1] - sp[1]) < 0.08) && (Math.abs(r[0] - last[0]) < 0.6 || (q.must && cols[e + 1].must && sp[1] === null))); // (its foot goes under the lower roof)
        if (j < 0 || q.must !== cols[e + 1].must || (!q.must && Math.abs((cols[e + 1].t ?? t) - (q.t ?? t)) > 0.1)) break;
        last = cols[e + 1].spans[j]; low = Math.min(low, last[0]); done.add(`${e + 1},${j}`);
      }
      const s0 = k * w, s1 = (e + 1) * w, off = (q.must ? t : q.t ?? t) - 0.12, at = (s) => [a[0] + u[0] * s - o[0] * off, a[2] + u[1] * s - o[1] * off], T = (s) => (sp[1] ?? a[1] + ((b[1] - a[1]) * s) / L - 0.03);
      // (no fins: a wall has a roof over what is behind it, and a narrow piece only where a wall stands over or under it)
      const [mx, mz] = at((s0 + s1) / 2), my = (low + T((s0 + s1) / 2)) / 2, behind = [0.4, 1.2].some((d) => { const h = ray(mx - o[0] * d, my, mz - o[1] * d, 0, 1, 0, 60); return h && (h.back || SKIN.test(h.tri.mesh)); });
      if (!q.must && (!behind || (s1 - s0 < 0.9 && (q.t ?? null) === null && L > s1 - s0 + 0.01))) return;
      let p = [s0, s1];
      if (u[1] * o[0] - u[0] * o[1] > 0) p = [s1, s0]; // (from left to right, seen from outside)
      out.push([...at(p[0]).map(r2), ...at(p[1]).map(r2), r2(T(p[0])), r2(T(p[1])), r2(low - 0.05), r2(low - 0.05), q.skin || skin]);
    }));
  }
  return out;
}

/** Whether a piece can be seen from the open, and shuts something: a way out from its front, and no wall just behind it */
function matters(ray, [ax, az, bx, bz, ta, tb, ba, bb]) {
  const L = Math.hypot(bx - ax, bz - az), n = [(az - bz) / L, (bx - ax) / L], c = Math.SQRT1_2;
  const out = [[n[0], 0, n[1]], [n[0] * 0.9, 0.44, n[1] * 0.9], [n[0] * 0.5, 0.87, n[1] * 0.5], [(n[0] + n[1]) * c, 0.2, (n[1] - n[0]) * c], [(n[0] - n[1]) * c, 0.2, (n[1] + n[0]) * c]];
  for (const f of L > 1.5 ? [0.2, 0.5, 0.8] : [0.5]) for (const g of [0.25, 0.6, 0.93]) {
    const lo = ba + (bb - ba) * f, y = lo + (ta + (tb - ta) * f - lo) * g, x = ax + (bx - ax) * f + n[0] * 0.05, z = az + (bz - az) * f + n[1] * 0.05;
    if (y < groundHeight(x, z)) continue;
    const back = seen(ray, x, y, z, -n[0], 0, -n[1], 0.5);
    if (back && !back.back && !SKIN.test(back.tri.mesh)) continue;
    if (out.some((d) => !ray(x, y, z, ...d, 45))) return true;
  }
  return false;
}
/** The holes in a house's roofs (`roofs` of triangles, 9 numbers each): closed lines of their open edges round a spot from
 * which one sees the house's walls from behind on three sides at least (a courtyard has walls that face it) */
export function capsOf(house, ray) {
  const key = (x, y, z) => `${Math.round(x * 20)},${Math.round(z * 20)}`, pts = new Map(), edges = new Map(), out = [];
  (house.roofs || []).forEach((R, ri) => { for (const t of R.tris || []) {
    const up = (t[5] - t[2]) * (t[6] - t[0]) - (t[3] - t[0]) * (t[8] - t[2]) > 0, v = up ? [0, 3, 6] : [0, 6, 3];
    const k = v.map((i) => { const q = key(t[i], t[i + 1], t[i + 2]); if (!pts.has(q)) pts.set(q, [t[i], t[i + 1], t[i + 2]]); return q; });
    for (let i = 0; i < 3; i++) { const a = k[i], b = k[(i + 1) % 3]; if (a === b) continue; if (edges.has(`${b}|${a}`)) edges.delete(`${b}|${a}`); else edges.set(`${a}|${b}`, [a, b, ri]); }
  } });
  const next = Map.groupBy(edges.values(), (e) => e[0]), used = new Set();
  for (const e of edges.values()) {
    if (used.has(e)) continue;
    const loop = [e[0]], ways = [e];
    for (let at = e[1]; at !== e[0] && loop.length < 60; ) { loop.push(at); const n = (next.get(at) || []).find((q) => !used.has(q) && !ways.includes(q)); if (!n) { loop.length = 0; break; } ways.push(n); at = n[1]; }
    if (loop.length < 3 || loop.length >= 60) continue;
    ways.forEach((q) => used.add(q));
    const P = loop.map((k) => pts.get(k)), area = P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[2] * q[0] - p[0] * q[2]; }, 0) / 2;
    // (the outer line runs the one way round, a hole's the other)
    if (area > -0.6 || area < -160) continue;
    const tris = THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(p[0], p[2])), []);
    let inner = 0, all = 0;
    for (const t of tris) {
      const x = t.reduce((a, i) => a + P[i][0], 0) / 3, z = t.reduce((a, i) => a + P[i][2], 0) / 3, y = groundHeight(x, z) + 1.2, down = ray(x, y + 90, z, 0, -1, 0, 89);
      all++;
      if ((!down || down.back) && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => ray(x, y, z, a, 0, b, 60)?.back).length >= 3) inner++;
    }
    if (inner * 2 < all) continue;
    for (const t of tris) out.push([e[2], ...t.flatMap((i) => P[i].map(r2))]);
  }
  return out;
}

const ringHas = (r, x, z) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
/** The holes that reach a roof's edge, which have no line of their own: a piece of roof a little under the ones round it, in
 * their slope, over each spot (a grid of 0.5 m) from which one sees the walls from behind on three sides at least */
export function patchesOf(house, ray) {
  const T = (house.roofs || []).flatMap((R, ri) => (R.tris || []).map((t) => [ri, t])), out = [];
  if (!T.length) return out;
  const xs = T.flatMap(([, t]) => [t[0], t[3], t[6]]), zs = T.flatMap(([, t]) => [t[2], t[5], t[8]]), S = 0.5, bad = new Map(), bare = new Map();
  const roofAt = (x, z) => { const h = ray(x, groundHeight(x, z) + 90, z, 0, -1, 0, 89); return h && !h.back && !SKIN.test(h.tri.mesh) ? groundHeight(x, z) + 90 - h.t : null; };
  for (let i = Math.ceil(Math.min(...xs) / S); i * S < Math.max(...xs); i++) for (let j = Math.ceil(Math.min(...zs) / S); j * S < Math.max(...zs); j++) {
    const x = i * S + 0.013, z = j * S + 0.017, g = groundHeight(x, z), h = ray(x, g + 90, z, 0, -1, 0, 89.5);
    if (h && !h.back) continue;
    if ((house.parts || []).some((q) => !q.deck && !q.stack && Array.isArray(q.ring?.[0]) && ringHas(q.ring, x, z))) bare.set(`${i},${j}`, [i, j]);
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => ray(x, g + 1.2, z, a, 0, b, 60)?.back).length >= 3) bad.set(`${i},${j}`, [i, j]);
  }
  while (bad.size) {
    const [k0, c0] = bad.entries().next().value, spot = [], todo = [Object.assign([...c0], { far: 0 })];
    bad.delete(k0); bare.delete(k0);
    while (todo.length) { const c = todo.shift(); spot.push(c); // (0.5 m a step: no further than 1.5 m from what is seen into)
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${c[0] + a},${c[1] + b}`; const seed = bad.has(k); if (seed || (bare.has(k) && c.far < 3)) { todo.push(Object.assign([c[0] + a, c[1] + b], { far: seed ? 0 : c.far + 1 })); bad.delete(k); bare.delete(k); } } }
    if (spot.length < 8 || spot.length > 480) continue;
    // the plane of the roofs round it (least squares), those well off it left out once
    const own = new Set(spot.map((c) => c.join())), rim = [];
    for (const [i, j] of spot) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!own.has(`${i + a},${j + b}`)) { const y = roofAt((i + a * 1.4) * S, (j + b * 1.4) * S); if (y !== null && y > groundHeight(i * S, j * S) + 1.8) rim.push([(i + a * 1.4) * S, (j + b * 1.4) * S, y]); }
    if (rim.length < 4) continue;
    const cx = rim.reduce((s, q) => s + q[0], 0) / rim.length, cz = rim.reduce((s, q) => s + q[1], 0) / rim.length;
    const fit = (L) => { const m = new THREE.Matrix3(), n = L.length, s = (f) => L.reduce((a, [x, z, y]) => a + f(x - cx, z - cz, y), 0); m.set(s((x) => x * x) + 0.5, s((x, z) => x * z), s((x) => x), s((x, z) => x * z), s((x, z) => z * z) + 0.5, s((x, z) => z), s((x) => x), s((x, z) => z), n); return new THREE.Vector3(s((x, z, y) => x * y), s((x, z, y) => z * y), s((x, z, y) => y)).applyMatrix3(m.invert()); };
    const at = (p, x, z) => p.x * (x - cx) + p.y * (z - cz) + p.z;
    let p = fit(rim);
    const off = rim.map((q) => Math.abs(q[2] - at(p, q[0], q[1]))), mid = [...off].sort((a, b) => a - b)[off.length >> 1], near = rim.filter((_, i) => off[i] <= mid + 0.05);
    p = fit(near);
    const like = near.map((q) => T.findIndex(([, t]) => Math.hypot((t[0] + t[3] + t[6]) / 3 - q[0], (t[2] + t[5] + t[8]) / 3 - q[1]) < 6)).find((i) => i >= 0) ?? 0;
    // its outline: the line round all its spots (the holes are triangles and rectangles), 0.35 m past them
    const pts = spot.flatMap(([i, j]) => [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([a, b]) => [i * S + a * 0.35, j * S + b * 0.35])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const side = (L) => { const h = []; for (const q of L) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
    const hull = [...side(pts), ...side(pts.reverse())].filter((q, k, L) => { const o = L[(k + 1) % L.length]; return Math.hypot(o[0] - q[0], o[1] - q[1]) > 0.12; }).map(([x, z]) => [x, at(p, x, z) - 0.07, z].map(r2));
    for (let k = 1; k + 1 < hull.length; k++) out.push([T[like][0], ...hull[0], ...hull[k + 1], ...hull[k]]);
  }
  return out;
}

const res = {}, mods = modules(only).filter(([s]) => !['hoehenweg', 'weissfluhjoch'].includes(s)); // (the funiculars' halls are open)
const lies = (t) => Math.abs((t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2])) > 0.012; // (a roof's face, some plan area)
for (const [slug, fn] of mods.filter((_, i) => i % PARTS === part)) {
  const build = async () => { const scene = new THREE.Scene(); (await import(path.join(ROOT, 'js', `${slug}.js`)))[fn](scene, {}); return trianglesOf(scene); };
  let tris, caps = [], rings = OUTLINED.has(slug) || process.env.OUTLINES ? (HOUSE_SETTLE[slug] || []).map((r) => r.ring) : [];
  const own = rings.length > 0;
  try { tris = await build(); } catch (e) { console.error(slug, e.message); continue; }
  const file = path.join(ROOT, 'js', `${slug}-data.js`);
  if (existsSync(file) && readFileSync(file, 'utf8').includes('lowerHouses(')) {
    const { HOUSES } = await import(file), ray = gridOf(tris);
    rings = HOUSES.flatMap((h) => (h.parts || []).filter((p) => !p.deck && !p.stack && Array.isArray(p.ring?.[0])).map((p) => p.ring));
    HOUSES.forEach((h, i) => { for (const [ri, ...t] of capsOf(h, ray)) if (lies(t)) { caps.push([i, ri, ...t]); h.roofs[ri].tris.push(t); } });
    if (caps.length) tris = await build();
    const again = gridOf(tris), patches = HOUSES.flatMap((h, i) => patchesOf(h, again).filter(([, ...t]) => lies(t)).map((t) => [i, ...t]));
    for (const [i, ri, ...t] of patches) HOUSES[i].roofs[ri].tris.push(t);
    if (patches.length) { caps.push(...patches); tris = await build(); }
  }
  const all = gridOf(tris), g = gapsOf(tris, rings).filter((p) => p[4] > p[6] && p[5] > p[7] && matters(all, p) && Math.hypot(p[2] - p[0], p[3] - p[1]) * ((p[4] + p[5] - p[6] - p[7]) / 2) > 0.5);
  g.push(...(BY_HAND[slug] || []));
  if (rings.length && !own) for (const p of g) p.length = 8; // (a quarter's walls take their skin from the house)
  if (g.length || caps.length) res[slug] = { g, caps };
}
process.stdout.write(`@@${JSON.stringify(res)}`, () => process.exit(0));
