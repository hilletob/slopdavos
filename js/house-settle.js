import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { HOUSE_SETTLE } from './house-settle-data.js';

// The houses built one by one stood too high: their data hold the survey's heights, whose bodies begin some 3 m under the
// ground (js/house-heights.js has the rows of houses, whose data share one shape). What they are made of differs from
// module to module, so here the finished geometry is settled onto the measured roof: the ground floor and all under it
// stay, the storeys over it are pressed together a little, or one storey is taken out where they would become too low,
// and the roof with all on it comes down as it is. js/house-settle-data.js (tools/build-house-settle.mjs) holds for each
// module its regions { ring, top, map }: the outline of a part, its roof as built, and `map`, the heights [y, new y]
// between which it is linear; two knots with the same new y are the storey taken out (its triangles go).

/** The new height of y under a region's map */
export function settleY(map, y) {
  if (y <= map[0][0]) return y + map[0][1] - map[0][0];
  for (let i = 1; i < map.length; i++) {
    const [a, A] = map[i - 1], [b, B] = map[i];
    if (y <= b) return b === a ? B : A + ((y - a) / (b - a)) * (B - A);
  }
  const [a, A] = map[map.length - 1];
  return y + A - a;
}

const STAYS = { map: [[0, 0], [1, 1]] };
const inside = (r, x, z) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};
const off = (r, x, z) => {
  let best = Infinity;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const dx = r[i][0] - r[j][0], dz = r[i][1] - r[j][1], t = Math.max(0, Math.min(1, ((x - r[j][0]) * dx + (z - r[j][1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - r[j][0] - dx * t, z - r[j][1] - dz * t));
  }
  return best;
};
/** The region a point of the walls or the roof belongs to: `y` the highest of its triangle, `n` the wall's normal [x, z] */
export function regionAt(regions, x, z, y, n = null) {
  const pick = (list) => list.reduce((a, b) => (!a ? b : Math.abs(b.top - y) < 0.03 && Math.abs(a.top - y) >= 0.03 ? b : Math.abs(a.top - y) < 0.03 ? a
    : a.top < y - 0.3 ? (b.top > a.top ? b : a) : b.top >= y - 0.3 && b.top < a.top ? b : a), null);
  const d = regions.map((r) => (inside(r.ring, x, z) ? 0 : off(r.ring, x, z))), least = Math.min(...d);
  // (what is well over the roof it lies on: the eaves of a taller part beside it)
  const eaves = (own) => (own.top < y - 2 ? regions.filter((r, i) => d[i] <= 6 && r.top > y - 0.5).reduce((a, b) => (a === own || b.top < a.top ? b : a), own) : own);
  if (n) { const own = pick(regions.filter((r) => inside(r.ring, x - n[0] * 0.35, z - n[1] * 0.35))); if (own) return eaves(own); }
  // (before the walls: what stands low on the ground stays; a canopy or a post is the house's, not its low annexe's)
  if (least > 0.15 && y < groundHeight(x, z) + 3) return STAYS;
  if (least > 0.4) return regions.filter((r, i) => d[i] <= Math.max(2.5, least + 0.5)).reduce((a, b) => (b.top > a.top ? b : a));
  return eaves(pick(regions.filter((r, i) => d[i] <= Math.max(0.3, least + 0.3))));
}

// The signs, windows and pictures laid on the walls (two triangles each): a small one moves as it is, a tall one from foot
// to head; one within the storey taken out goes only where the like hangs a storey over or under it
function settleDecals(geometry, regions) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone(), P = g.attributes.position, quads = [], keep = [];
  for (let i = 0; i + 5 < P.count; i += 6) {
    let x = 0, z = 0, lo = Infinity, hi = -Infinity;
    for (let k = i; k < i + 6; k++) { x += P.getX(k) / 6; z += P.getZ(k) / 6; lo = Math.min(lo, P.getY(k)); hi = Math.max(hi, P.getY(k)); }
    const ax = P.getX(i + 1) - P.getX(i), az = P.getZ(i + 1) - P.getZ(i), l = Math.hypot(ax, az) || 1;
    quads.push({ i, x, z, lo, hi, n: [-az / l, ax / l] });
  }
  for (const q of quads) {
    const { map } = regionAt(regions, q.x, q.z, q.hi, q.n), m = (q.lo + q.hi) / 2, h = q.hi - q.lo;
    const k = map.findIndex((p, j) => j && p[0] > m && map[j - 1][0] <= m && p[1] - map[j - 1][1] < 1e-6);
    if (k > 0 && h < 2.6) {
      const s = map[k][0] - map[k - 1][0];
      if (quads.some((p) => p !== q && Math.hypot(p.x - q.x, p.z - q.z) < 0.4 && Math.abs(Math.abs(p.lo - q.lo) - s) < 0.4 && Math.abs(p.hi - p.lo - h) < 0.1)) continue;
    }
    const to = settleY(map, m);
    for (let v = q.i; v < q.i + 6; v++) { const y = P.getY(v); P.setY(v, h < 2.6 ? y - m + to : settleY(map, y)); keep.push(v); }
  }
  for (let v = quads.length * 6; v < P.count; v++) keep.push(v);
  const res = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) {
    const out = new a.array.constructor(keep.length * a.itemSize);
    keep.forEach((v, j) => { for (let c = 0; c < a.itemSize; c++) out[j * a.itemSize + c] = a.array[v * a.itemSize + c]; });
    res.setAttribute(k, new THREE.BufferAttribute(out, a.itemSize, a.normalized));
  }
  return res;
}

// Flags: each comes down with the head of its pole, its cloth as it is
function settleFlags(geometry, regions) {
  const g = geometry.clone(), P = g.attributes.position, flags = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    let f = flags.find((q) => q.at.some((a) => Math.hypot(a[0] - x, a[1] - y, a[2] - z) < 0.7));
    if (!f) flags.push((f = { at: [], v: [], x, z, hi: y }));
    if (!f.at.some((a) => Math.hypot(a[0] - x, a[1] - y, a[2] - z) < 0.1)) f.at.push([x, y, z]);
    f.v.push(i); f.hi = Math.max(f.hi, y);
  }
  for (const f of flags) {
    const d = settleY(regionAt(regions, f.x, f.z, f.hi).map, f.hi) - f.hi;
    for (const i of f.v) P.setY(i, P.getY(i) + d);
  }
  return g;
}

// One mesh: each triangle cut at the knots of its region's map, its corners moved
function settleGeometry(geometry, regions) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const names = Object.keys(g.attributes), at = names.map((k) => g.attributes[k]), P = names.indexOf('position');
  const out = names.map(() => []), A = g.attributes.position;
  const corner = (i) => at.map((a) => { const v = []; for (let k = 0; k < a.itemSize; k++) v.push(a.array[i * a.itemSize + k]); return v; });
  const mix = (p, q, t) => p.map((v, i) => v.map((w, k) => w + (q[i][k] - w) * t));
  const half = (poly, y, up) => {
    const res = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], a = (p[P][1] - y) * up, b = (q[P][1] - y) * up;
      if (a >= 0) res.push(p);
      if ((a > 0 && b < 0) || (a < 0 && b > 0)) res.push(mix(p, q, a / (a - b)));
    });
    return res;
  };
  const push = (poly, map) => {
    const moved = poly.map((p) => p.map((v, i) => (i === P ? [v[0], settleY(map, v[1]), v[2]] : v)));
    for (let i = 1; i + 1 < moved.length; i++) for (const p of [moved[0], moved[i], moved[i + 1]]) p.forEach((v, k) => out[k].push(...v));
  };
  for (let i = 0; i < A.count; i += 3) {
    const t = [corner(i), corner(i + 1), corner(i + 2)], [a, b, c] = t.map((p) => p[P]);
    const lo = Math.min(a[1], b[1], c[1]), hi = Math.max(a[1], b[1], c[1]);
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, nz);
    const { map } = regionAt(regions, (a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3, hi, hi - lo > 0.01 && l > 0 ? [nx / l, nz / l] : null);
    if (hi <= map[0][0]) { push(t, map); continue; }
    if (hi - lo < 0.5) { // (a small piece: moved whole, gone with a storey whose middle it lies in)
      const m = (hi + lo) / 2, k = map.findIndex((q) => q[0] > m);
      if (!(k > 0 && map[k][1] - map[k - 1][1] < 1e-6)) push(t, map);
      continue;
    }
    const cuts = [-Infinity, ...map.map((k) => k[0]), Infinity];
    for (let k = 1; k < cuts.length; k++) {
      const [y0, y1] = [cuts[k - 1], cuts[k]];
      if (hi < y0 || lo > y1 || (hi === y0 && lo < y0) || (lo === y1 && hi > y1)) continue;
      const gone = k > 1 && k < cuts.length - 1 && map[k - 1][1] - map[k - 2][1] < 1e-6;
      if (gone) continue;
      let poly = t;
      if (lo < y0) poly = half(poly, y0, 1);
      if (hi > y1) poly = half(poly, y1, -1);
      if (poly.length > 2) push(poly, map);
    }
  }
  const res = new THREE.BufferGeometry();
  names.forEach((k, i) => res.setAttribute(k, new THREE.BufferAttribute(new at[i].array.constructor(out[i]), at[i].itemSize, at[i].normalized)));
  return res;
}

/** What a builder returns, settled: `slug` the module's name; { group, colliders } with world coordinates in its meshes */
export function settled(slug, built) {
  const regions = HOUSE_SETTLE[slug];
  if (!regions || globalThis.HOUSES_AS_SURVEYED) return built;
  built.group.traverse((m) => {
    if (!m.isMesh || !m.geometry?.attributes?.position) return;
    const old = m.geometry;
    m.geometry = (/ decal$/.test(m.name) ? settleDecals : / (flag|cloth)$/.test(m.name) ? settleFlags : settleGeometry)(old, regions);
    old.dispose();
  });
  built.colliders = built.colliders.map((c) => {
    const x = (c.minX + c.maxX) / 2, z = (c.minZ + c.maxZ) / 2;
    if (!Number.isFinite(c.maxY) || !Number.isFinite(x)) return c;
    const { map } = regionAt(regions, x, z, c.maxY), r = { ...c, maxY: settleY(map, c.maxY) };
    for (const k of ['minY', 'baseY']) if (Number.isFinite(c[k])) r[k] = settleY(map, c[k]);
    return r;
  });
  return built;
}
/** A height on a settled house (a roof something stands on): the new y of `y` at (x, z) */
export function settledY(slug, x, z, y) {
  const regions = HOUSE_SETTLE[slug];
  return regions && !globalThis.HOUSES_AS_SURVEYED ? settleY(regionAt(regions, x, z, y).map, y) : y;
}
