// tools/check-houses.mjs — looks at every house a module of its own builds (as the phone builds it) for two faults:
//   cut   windows the walls' material draws (SIMPLE_SKINS.windowed) that do not lie wholly on their wall: cut off by its
//         end, its top or foot, a roof, or the ground
//   open  walls or roofs one sees into: seen from outside, the first face met is turned away (and so not drawn)
// usage: node tools/check-houses.mjs [--json <file>] [--covers] [slug …]   (four processes at once; --part <i> is one of them)
// --covers writes js/house-covers-data.js: plain wall over every window of which only a part is to be seen (js/house-gaps.js)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import * as THREE from 'three/webgpu';
import { groundHeight } from '../js/terrain.js';
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { gridOf, modules, seen } from './house-rays.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), args = process.argv.slice(2);
const value = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const ci = args.indexOf('--covers'), covering = ci >= 0 && !!args.splice(ci, 1);
if (covering) globalThis.HOUSES_WITH_CUT_WINDOWS = true;
// (walls that run on round a bend, their windows with them; bands; skins told apart by v, so no plain one for a cover)
const WHOLE = new Set(['alpengold', 'landmark-buildings', 'hoehenweg', 'weissfluhjoch', 'schulen-platz']);
const part = value('--part'), json = value('--json'), only = args, PARTS = 4;
if (process.env.AS_SURVEYED) globalThis.HOUSES_AS_SURVEYED = true; // (before js/house-heights.js and js/house-settle.js)

if (part === null) {
  const got = await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((done) => {
    const c = spawn(process.execPath, [import.meta.filename, '--part', String(i), ...(covering ? ['--covers'] : []), ...only], { stdio: ['ignore', 'pipe', 'inherit'] });
    let s = ''; c.stdout.on('data', (d) => (s += d)); c.on('close', () => done(JSON.parse(s.slice(s.indexOf('@@') + 2))));
  })));
  const rows = got.flatMap((g) => g.rows).sort((a, b) => b.cut.length + b.open.length - a.cut.length - a.open.length), failed = got.flatMap((g) => g.failed);
  for (const r of rows) if (r.cut.length || r.open.length) {
    const kinds = Map.groupBy(r.cut, (c) => c.why), houses = Map.groupBy(r.open, (o) => o.house);
    console.log(`${r.slug.padEnd(24)} windows ${String(r.windows).padStart(5)}  cut ${String(r.cut.length).padStart(4)} ${[...kinds].map(([k, l]) => `${k} ${l.length}`).join(', ').padEnd(40)} open ${String(r.open.length).padStart(4)} at ${houses.size} houses`);
  }
  const sum = (f) => rows.reduce((a, r) => a + f(r), 0);
  console.log(`${rows.length} modules, ${sum((r) => r.windows)} windows, cut ${sum((r) => r.cut.length)}, open ${sum((r) => r.open.length)} at ${sum((r) => new Set(r.open.map((o) => o.house)).size)} houses`);
  if (failed.length) console.log('not built:', failed.join('; '));
  if (covering) {
    const all = rows.filter((r) => r.covers.length).sort((a, b) => (a.slug < b.slug ? -1 : 1));
    console.log(`${all.reduce((a, r) => a + r.covers.length, 0)} covers in ${all.length} modules`);
    if (!only.length) writeFileSync(path.join(ROOT, 'js/house-covers-data.js'), `// Written by tools/check-houses.mjs --covers: plain wall over the windows that a roof, an annexe, the ground or the wall's\n// own end cuts, by module: as the pieces of js/house-gaps-data.js\nexport const WINDOW_COVERS = {\n${all.map((r) => `  '${r.slug}': ${JSON.stringify(r.covers)}`).join(',\n')}\n};\n`);
  }
  if (json) writeFileSync(json, JSON.stringify(rows));
  process.exit(0);
}

const { SIMPLE_SKINS } = await import('../js/landmark-buildings.js');
const drawn = SIMPLE_SKINS.windowed;
SIMPLE_SKINS.windowed = (rgb, h, lo, hi, r, s, o = {}) => {
  const m = drawn(rgb, h, lo, hi, r, s, o);
  m.userData.windows = { h, lo: lo * h, hi: hi * h, bay: 2.6, half: 0.6, at: 0, ...o };
  return m;
};
// The footprints, by 16 m cells
const G = new Map(), C = 16;
for (const b of DAVOS_DATA.buildings) {
  const r = b.ring, xs = r.filter((_, i) => !(i % 2)), zs = r.filter((_, i) => i % 2), o = { id: b.id, r };
  for (let x = Math.floor(Math.min(...xs) / C); x <= Math.floor(Math.max(...xs) / C); x++) for (let z = Math.floor(Math.min(...zs) / C); z <= Math.floor(Math.max(...zs) / C); z++) { const k = `${x},${z}`; (G.get(k) || G.set(k, []).get(k)).push(o); }
}
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const houseAt = (x, z) => (G.get(`${Math.floor(x / C)},${Math.floor(z / C)}`) || []).find((b) => inside(b.r, x, z));

/** The area of a triangle [[u, v] × 3] within a rectangle */
function areaIn(t, u0, u1, v0, v1) {
  let p = t;
  for (const [k, at, s] of [[0, u0, 1], [0, u1, -1], [1, v0, 1], [1, v1, -1]]) {
    const q = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], da = (a[k] - at) * s, db = (b[k] - at) * s;
      if (da >= 0) q.push(a);
      if (da * db < 0) { const f = da / (da - db); q.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    }
    p = q;
    if (p.length < 3) return 0;
  }
  return Math.abs(p.reduce((a, [x, y], i) => { const [q, r] = p[(i + 1) % p.length]; return a + x * r - q * y; }, 0)) / 2;
}

const SHUTTERED = new Set(['buenda']); // (shutters without a mark in aHalf)
const FIVE = [0.05, 0.275, 0.5, 0.725, 0.95];
const on = (t, u, v) => { const s = (a, b) => (b[0] - a[0]) * (v - a[1]) - (b[1] - a[1]) * (u - a[0]), q = [s(t[0], t[1]), s(t[1], t[2]), s(t[2], t[0])]; return q.every((x) => x > -1e-3) || q.every((x) => x < 1e-3); };
const quarter = (slug) => { const f = path.join(ROOT, 'js', `${slug}-data.js`); return existsSync(f) && readFileSync(f, 'utf8').includes('lowerHouses('); };
const rows = [], failed = [];
const num = (v) => Math.round(v * 100) / 100;
for (const [slug, fn] of modules(only).filter((_, i) => i % PARTS === +part)) {
  const scene = new THREE.Scene();
  try { (await import(path.join(ROOT, 'js', `${slug}.js`)))[fn](scene, {}); } catch (e) { failed.push(`${slug}: ${e.message.slice(0, 60)}`); continue; }
  scene.updateMatrixWorld(true);
  const list = [], walls = new Map(), v3 = new THREE.Vector3();
  scene.traverse((o) => {
    const P = o.geometry?.attributes?.position, ix = o.geometry?.index?.array, m = o.material;
    if (!P || !o.isMesh || o.isInstancedMesh || !m || m.transparent || Array.isArray(m)) return;
    const W = m.userData.windows, uv = o.geometry.attributes.uv, A = o.geometry.attributes.aHalf, both = m.side === THREE.DoubleSide;
    for (let i = 0, n = ix ? ix.length : P.count; i + 2 < n; i += 3) {
      const id = [0, 1, 2].map((k) => (ix ? ix[i + k] : i + k)), p = [];
      for (const k of id) { v3.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld); p.push(v3.x, v3.y, v3.z); }
      list.push({ p, both, mesh: o.name });
      if (!W || !uv) continue;
      const t = id.map((k) => [uv.getX(k), uv.getY(k)]);
      if (Math.max(...t.map((q) => q[1])) <= 0) continue;
      const e = [p[3] - p[0], p[5] - p[2], p[6] - p[0], p[8] - p[2]], ny = [p[4] - p[1], p[7] - p[1]];
      let nx = ny[0] * e[3] - e[1] * ny[1], nz = e[0] * ny[1] - ny[0] * e[2];
      const l = Math.hypot(nx, nz);
      if (l < 1e-6) continue;
      nx /= l; nz /= l;
      // (metres along the wall, and where u is 0 on it: walls on one plane with bays of their own stay apart)
      const s = (k) => p[k * 3] * nz - p[k * 3 + 2] * nx, [a, b] = Math.abs(t[1][0] - t[0][0]) > Math.abs(t[2][0] - t[0][0]) ? [0, 1] : [0, 2];
      const du = t[b][0] - t[a][0];
      if (Math.abs(du) < 1e-5) continue;
      const f = (s(b) - s(a)) / du, s0 = s(a) - t[a][0] * f, half = A ? A.getX(id[0]) : null;
      // (matched within a tolerance: rounded keys would tear a wall whose measures lie at a rounding's edge)
      const d = p[0] * nx + p[2] * nz, key = [Math.round(p[0] / 40), half === null ? '' : Math.round(half * 10)].join();
      let near = null;
      for (let q = -1; q <= 1 && !near; q++) near = (walls.get([Math.round(p[0] / 40) + q, half === null ? '' : Math.round(half * 10)].join()) || []).find((w) => w.W === W && w.n[0] * nx + w.n[1] * nz > 0.9995 && Math.abs(w.p[0] * nx + w.p[2] * nz - d) < 0.06 && Math.abs(w.p[0] * nz - w.p[2] * nx - w.u * f - s0) < 0.12 && Math.abs(w.f - f) < 0.03);
      if (!near) { near = { W, mesh: o.name, n: [nx, nz], p, u: t[0][0], f, half, tris: [] }; (walls.get(key) || walls.set(key, []).get(key)).push(near); }
      near.tris.push({ t, p });
    }
  });
  const ray = gridOf(list), cut = [], covers = [];
  let windows = 0;
  const flat = [...walls.values()].flat();
  for (const w of flat) {
    const { W } = w, seen = new Set();
    for (const { t } of w.tris) {
      const us = t.map((q) => q[0]), vs = t.map((q) => q[1]), bay = W.bay || 1e6;
      for (let k = Math.ceil((Math.min(...us) - W.at - W.half) / bay); k <= Math.floor((Math.max(...us) - W.at + W.half) / bay); k++) for (let j = Math.max(0, Math.floor(Math.min(...vs) / W.h)); j <= Math.floor(Math.max(...vs) / W.h); j++) seen.add(`${k},${j}`);
    }
    if (!W.bay) continue; // (a band along the wall: cut by its nature)
    for (const c of seen) {
      const [k, j] = c.split(',').map(Number), u = W.at + k * W.bay, box = [u - W.half, u + W.half, j * W.h + W.lo, j * W.h + W.hi];
      const all = (box[1] - box[0]) * (box[3] - box[2]);
      const got = w.tris.reduce((a, { t }) => a + areaIn(t, ...box), 0) / all;
      if (got < 0.03) continue;
      // (as the desktop: no window where the wall has no room for it)
      const lone = w.half === null ? null : ((w.half + 0.5) % 1000) - 0.5;
      const fits = lone === null || Math.abs(k * W.bay) + W.half + 0.4 <= lone;
      if (!fits) continue; // (not drawn: js/landmark-buildings.js windowed)
      windows++;
      // where it is in the world: from the triangle that carries most of it
      const best = w.tris.reduce((a, q) => { const v = areaIn(q.t, ...box); return v > a.v ? { v, q } : a; }, { v: 0 }).q;
      // (a settled house's storeys are not all pressed alike: each spot from the triangle it lies on)
      const at = (U, V) => { const { t: [[u0, v0], [u1, v1], [u2, v2]], p } = w.tris.find((q) => on(q.t, U, V)) || best, D = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0), a = ((U - u0) * (v2 - v0) - (u2 - u0) * (V - v0)) / D, b = ((u1 - u0) * (V - v0) - (U - u0) * (v1 - v0)) / D; return [0, 1, 2].map((i) => p[i] + a * (p[3 + i] - p[i]) + b * (p[6 + i] - p[i])); };
      const mid = at(u, (box[2] + box[3]) / 2), tell = (why, share) => cut.push({ why, share: num(share), at: mid.map(num), n: w.n.map(num), house: houseAt(mid[0] - w.n[0] * 0.5, mid[2] - w.n[1] * 0.5)?.id || '' });
      // how much of it is to be seen: not past the wall's end, not in the ground, not within another part of the house
      let off = 0, low = 0, hid = 0, plain = 0;
      const rows5 = FIVE.map(() => 0);
      for (const fu of FIVE) for (const fv of FIVE) {
        const U = box[0] + (box[1] - box[0]) * fu, V = box[2] + (box[3] - box[2]) * fv;
        if (!w.tris.some(({ t }) => on(t, U, V))) { off++; continue; }
        const [x, y, z] = at(U, V), X = x + w.n[0] * 0.005, Z = z + w.n[1] * 0.005;
        if (groundHeight(X, Z) > y) { low++; continue; }
        const out = ray(X, y, Z, w.n[0], 0, w.n[1], 30);
        if (out?.back && out.t < 0.06) plain++; // (covered: js/house-covers-data.js)
        // (within a part one sees its walls and roof from behind all round; a balcony's front alone hides nothing)
        else if (!(out?.back && [[0, 1, 0], [w.n[0] * 0.5 + w.n[1] * 0.87, 0, w.n[1] * 0.5 - w.n[0] * 0.87], [w.n[0] * 0.5 - w.n[1] * 0.87, 0, w.n[1] * 0.5 + w.n[0] * 0.87]].every((d) => ray(X, y, Z, ...d, 30)?.back))) rows5[FIVE.indexOf(fv)]++;
        else hid++;
      }
      const seenOf = 25 - off - low - hid - plain;
      if (seenOf < 1 || seenOf > 22 || (plain && (seenOf < 4 || off + low + hid === 0)) || WHOLE.has(slug)) continue;
      // cut level by an eave: a lower window, and good; by the ground or its wall's foot: made shorter, a strip of wall under it
      const first = rows5.findIndex((v) => v), last = rows5.findLastIndex((v) => v), level = rows5.slice(first + 1, last + 1).every((v) => v === 5), high = box[3] - box[2];
      if (level && first === 0 && rows5[0] === 5 && last >= 2) continue;
      const sill = box[2] + (first < 0 ? 0 : (rows5[first] === 5 ? FIVE[first] : FIVE[first + 1] ?? 1)) * high + 0.2, short = level && last === 4 && first <= 2 && box[3] - sill > Math.max(0.55, high * 0.45);
      if (short && plain) continue;
      // (where a settled house lost a storey, the halves of two rows meet and make one window: js/house-settle.js)
      if (off && !low && !hid) {
        const has = (V) => w.tris.some(({ t }) => on(t, u, V)), mv = [0.5, 0.275, 0.725, 0.05, 0.95].map((q) => box[2] + high * q).find(has);
        const meets = (dir) => {
          if (mv === undefined) return false;
          let V = mv;
          while (V > box[2] && V < box[3] && has(V + dir * 0.02)) V += dir * 0.02;
          if (V <= box[2] || V >= box[3]) return true; // (whole on this side)
          const p = at(u, V), y = p[1] + dir * 0.06;
          return flat.some((o) => o.W === W && o.n[0] * w.n[0] + o.n[1] * w.n[1] > 0.999 && Math.abs((o.p[0] - p[0]) * w.n[0] + (o.p[2] - p[2]) * w.n[1]) < 0.08 && o.tris.some(({ t, p: P }) => {
            const S = (k) => [P[k * 3] * w.n[1] - P[k * 3 + 2] * w.n[0], P[k * 3 + 1]], A = [S(0), S(1), S(2)], q = [p[0] * w.n[1] - p[2] * w.n[0], y];
            if (!on(A, ...q)) return false;
            const E = (A[1][0] - A[0][0]) * (A[2][1] - A[0][1]) - (A[2][0] - A[0][0]) * (A[1][1] - A[0][1]);
            if (Math.abs(E) < 1e-9) return false;
            const g = ((q[0] - A[0][0]) * (A[2][1] - A[0][1]) - (A[2][0] - A[0][0]) * (q[1] - A[0][1])) / E, h = ((A[1][0] - A[0][0]) * (q[1] - A[0][1]) - (q[0] - A[0][0]) * (A[1][1] - A[0][1])) / E;
            const ou = t[0][0] + g * (t[1][0] - t[0][0]) + h * (t[2][0] - t[0][0]), ov = t[0][1] + g * (t[1][1] - t[0][1]) + h * (t[2][1] - t[0][1]), f = ov - Math.floor(ov / W.h) * W.h;
            return Math.abs(((((ou - W.at) / W.bay + 0.5) % 1) + 1) % 1 - 0.5) * W.bay < W.half && f > W.lo - 0.07 && f < W.hi + 0.07;
          }));
        };
        if (meets(1) && meets(-1)) continue;
      }
      tell(low >= Math.max(off, hid) ? 'ground' : hid >= off ? 'hidden' : 'edge', seenOf / 25);
      (w.bad ||= new Map()).set(c, { k, j, box, at, sill: short ? sill : 0 });
    }
    if (covering) for (const b of w.bad?.values() || []) {
      if (!b.sill && w.bad.get(`${b.k - 1},${b.j}`)?.sill === 0) continue; // (a row of them: one strip, from its first)
      let last = b;
      if (!b.sill) for (let q; (q = w.bad.get(`${last.k + 1},${b.j}`)) && !q.sill; ) last = q;
      // (with its frame and sill, and its shutters where the wall has any)
      const m = (w.half || 0) >= 500 || SHUTTERED.has(slug) ? 0.7 : 0.36, u0 = b.box[0] - m, u1 = last.box[1] + m, v0 = b.box[2] - 0.42, v1 = b.sill || b.box[3] + 0.42;
      const mu = b.box[0] + W.half, from = [0.5, 0.275, 0.725, 0.05, 0.95].map((q) => b.box[2] + (b.box[3] - b.box[2]) * q).find((V) => w.tris.some(({ t }) => on(t, mu, V))) ?? (b.box[2] + b.box[3]) / 2;
      const us = [...new Set([u0, u1, ...w.tris.flatMap(({ t }) => t.map((q) => q[0])).filter((u) => u > u0 && u < u1)].map((u) => Math.round(u * 1000) / 1000))].sort((p, q) => p - q);
      // the wall's height at u, from one side; its own storey's only (where one was taken out, the next row stands right over the cut)
      const span = (u) => {
        const l = [];
        for (const { t } of w.tris) {
          let lo = Infinity, hi = -Infinity;
          for (let i = 0; i < 3; i++) { const p = t[i], q = t[(i + 1) % 3]; if ((p[0] - u) * (q[0] - u) > 0 || p[0] === q[0]) continue; const v = p[1] + ((q[1] - p[1]) * (u - p[0])) / (q[0] - p[0]); lo = Math.min(lo, v); hi = Math.max(hi, v); }
          if (hi > lo) l.push([lo, hi]);
        }
        const one = [];
        for (const q of l.sort((a, b2) => a[0] - b2[0])) if (one.length && q[0] < one.at(-1)[1] + 0.01) one.at(-1)[1] = Math.max(one.at(-1)[1], q[1]); else one.push([...q]);
        const off = (q) => Math.max(0, q[0] - from, from - q[1]), [lo, hi] = one.sort((a, b2) => off(a) - off(b2))[0] || [Infinity, -Infinity];
        return [Math.max(v0, lo), Math.min(v1, hi)];
      };
      let run = null;
      const strips = [];
      for (let i = 0; i + 1 < us.length; i++) {
        if (us[i + 1] - us[i] < 0.02) continue;
        const l = span(us[i] + 0.004), r = span(us[i + 1] - 0.004);
        if (l[1] - l[0] + r[1] - r[0] < 0.1 || !Number.isFinite(l[0] + r[0])) { run = null; continue; }
        const like = (a, b2) => Math.abs(a - b2) < 0.02;
        if (run && [l, r].every((q) => like(q[0], run.l[0]) && like(q[1], run.l[1])) && like(run.r[0], run.l[0]) && like(run.r[1], run.l[1])) { run.b = us[i + 1]; run.r = r; } else strips.push((run = { a: us[i], b: us[i + 1], l, r }));
      }
      for (const { a, b: e, l, r } of strips) {
        const P = [[a, l[1]], [a, l[0]], [e, r[1]], [e, r[0]]].map(([u, v]) => b.at(u, Math.max(v, v0))), o = [w.n[0] * 0.025, w.n[1] * 0.025];
        const [ta, ba, tb, bb] = P, L = (tb[0] - ta[0]) * w.n[1] - (tb[2] - ta[2]) * w.n[0] > 0 ? [ta, tb, ba, bb] : [tb, ta, bb, ba];
        const g = [L[0][0] + o[0], L[0][2] + o[1], L[1][0] + o[0], L[1][2] + o[1], L[0][1], L[1][1], L[2][1], L[3][1]].map(num);
        g[6] = Math.min(g[6], g[4]); g[7] = Math.min(g[7], g[5]); // (under a slope it may come to a point)
        if (g[4] + g[5] - g[6] - g[7] < 0.05) continue;
        covers.push(quarter(slug) ? g : [...g, w.mesh]);
      }
    }
  }
  // Into the houses: rays from round about, level and down from 25°, to what stands on their footprints
  const open = [], houses = new Map();
  for (const { p } of list) { const x = (p[0] + p[3] + p[6]) / 3, z = (p[2] + p[5] + p[8]) / 3, h = houseAt(x, z); if (!h) continue; const o = houses.get(h) || houses.set(h, { top: -Infinity, n: 0 }).get(h); o.n++; o.top = Math.max(o.top, p[1], p[4], p[7]); }
  for (const [h, { top, n }] of houses) {
    if (n < 12) continue;
    const r = h.r, turn = Math.sign(r.reduce((a, v, i) => (i % 2 ? a : a + v * r[(i + 3) % r.length] - r[(i + 2) % r.length] * r[i + 1]), 0)), found = new Set();
    for (let i = 0; i < r.length; i += 2) {
      const ax = r[i], az = r[i + 1], bx = r[(i + 2) % r.length], bz = r[(i + 3) % r.length], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.8) continue;
      const ox = ((bz - az) / L) * turn, oz = (-(bx - ax) / L) * turn, m = Math.max(1, Math.round(L / 1.1));
      for (let k = 0; k < m; k++) for (const [away, slope] of [[2.5, 0], [6, -0.47]]) {
        const s = (k + 0.5) / m, x = ax + (bx - ax) * s, z = az + (bz - az) * s, sx = x + ox * away, sz = z + oz * away, ground = Math.max(groundHeight(x, z), groundHeight(sx, sz));
        for (let y = ground + 0.6; y < top + 0.5; y += 0.9) {
          const oy = y - slope * away, l = Math.hypot(1, slope), d = [-ox / l, slope / l, -oz / l];
          const hit = seen(ray, sx, oy, sz, ...d, 40);
          if (!hit?.back || /(trim|glass|rail|metal|panel|ribs)$/i.test(hit.tri.mesh)) continue; // (pergolas, awnings, panes)
          // (from within a neighbour one sees his walls from behind: only from the open)
          if (houseAt(sx, sz) || ray(sx, oy, sz, 0, 1, 0, 60)?.back || [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([a, b]) => a * d[0] + b * d[2] < 0.3 && ray(sx, oy, sz, a, 0, b, 60)?.back)) continue;
          const q = [sx + d[0] * hit.t, oy + d[1] * hit.t, sz + d[2] * hit.t];
          // (the bare underside of eaves apart: the ray has to come in over the walls)
          const deep = inside(r, q[0], q[2]) && r.every((_, e) => { if (e % 2) return true; const px = r[e], pz = r[e + 1], ex = r[(e + 2) % r.length] - px, ez = r[(e + 3) % r.length] - pz, t = Math.max(0, Math.min(1, ((q[0] - px) * ex + (q[2] - pz) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(q[0] - px - ex * t, q[2] - pz - ez * t) > 0.35; });
          if (!deep || q[1] < groundHeight(q[0], q[2])) continue;
          const spot = `${Math.round(x)},${Math.round(z)},${Math.round(y / 1.5)}`;
          if (found.has(spot)) continue;
          found.add(spot);
          open.push({ house: h.id, at: [num(x), num(y), num(z)], from: [num(sx), num(oy), num(sz)], sees: hit.tri.mesh, down: slope !== 0 });
        }
      }
    }
  }
  rows.push({ slug, windows, cut, open, covers });
}
process.stdout.write(`@@${JSON.stringify({ rows, failed })}`, () => process.exit(0));
