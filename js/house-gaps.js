import * as THREE from 'three/webgpu';
import { HOUSE_GAPS, ROOF_HOLES } from './house-gaps-data.js';
import { WINDOW_COVERS } from './house-covers-data.js';

// The walls missing between two roofs. The survey draws a house's roofs, not always the wall where one roof stands over
// another, and since the roofs came down to their measured heights (js/house-heights.js, js/house-settle.js) some annexes'
// roofs lie lower than the wall over them begins: one looked into the house. js/house-gaps-data.js (written by
// tools/build-house-gaps.mjs from the finished houses, checked with tools/check-houses.mjs) holds the pieces:
// [ax, az, bx, bz, the top at a and b, the foot at a and b, the mesh whose skin it has], a to b from left to right.
// js/house-covers-data.js holds pieces of the same kind, 2.5 cm before the wall: over windows of which only a part would show.
const closed = new Set();
const off = () => globalThis.HOUSES_WITH_GAPS || globalThis.HOUSES_AS_SURVEYED;

function inRing(r, x, z) {
  let on = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) on = !on;
  return on;
}
/** All pieces of a module */
const piecesOf = (slug) => [...(HOUSE_GAPS[slug] || []), ...((!globalThis.HOUSES_WITH_CUT_WINDOWS && WINDOW_COVERS[slug]) || [])];
/** A piece as two triangles facing out */
const triangles = ([ax, az, bx, bz, ta, tb, ba, bb]) => [[ax, ba, az, bx, bb, bz, bx, tb, bz], [ax, ba, az, bx, tb, bz, ax, ta, az]];

/** Gives the houses of the quarter `slug` their missing walls, as `steps` its builder draws (js/house-heights.js calls it) */
export function closeGaps(slug, houses) {
  if (off() || closed.has(slug)) return;
  closed.add(slug);
  for (const [i, k, ...t] of ROOF_HOLES[slug] || []) houses[i].roofs[k].tris.push(t);
  const pieces = piecesOf(slug);
  if (!pieces.length) return;
  // (each house's highest roof and its parts, once: this runs while the phone loads, and must leave little behind)
  const all = houses.map((h) => {
    let top = -Infinity;
    for (const r of h.roofs || []) for (const t of r.tris || []) top = Math.max(top, t[1], t[4], t[7]);
    for (const p of h.parts || []) top = Math.max(top, p.top ?? -Infinity);
    return { h, top, rings: (h.parts || []).filter((p) => Array.isArray(p.ring?.[0]) && !p.deck && !p.stack).map((p) => p.ring) };
  });
  const own = new Set();
  for (const g of pieces) {
    const [ax, az, bx, bz] = g, L = Math.hypot(bx - ax, bz - az), x = (ax + bx) / 2, z = (az + bz) / 2, nx = (az - bz) / L, nz = (bx - ax) / L;
    // (the house whose part lies behind the piece, else the nearest; no wall over a house's highest roof: it is a neighbour's then)
    let best = null, least = Infinity;
    for (const { h, top, rings } of all) if (top > Math.max(g[4], g[5]) - 0.3) for (const r of rings) {
      let d = 0;
      if (!inRing(r, x - nx * 0.3, z - nz * 0.3)) { d = Infinity; for (const q of r) d = Math.min(d, Math.hypot(q[0] - x, q[1] - z)); d += 1; }
      if (d < least) { least = d; best = h; }
    }
    if (!best) continue;
    if (!own.has(best)) { own.add(best); best.steps = [...(best.steps || [])]; }
    best.steps.push(...triangles(g));
  }
}

const T = new THREE.Triangle(), C = new THREE.Vector3(), Q = new THREE.Vector3();
const beyond = (v, a, b, c) => { const d = Math.max(0, Math.min(a, b, c) - v, v - Math.max(a, b, c)); return d * d; };
/** The first corner of the triangle of a mesh nearest to a point (plain numbers only: over a big house this runs millions of
 * times, and an array each would be hundreds of megabytes for the phone to clear up) */
function nearest(P, ix, x, y, z) {
  const n = ix ? ix.length : P.count, V = P.array; // (plain floats, read straight: getX alone took half the time)
  let k = 0, d = Infinity;
  C.set(x, y, z);
  for (let i = 0; i < n; i += 3) {
    const a = (ix ? ix[i] : i) * 3, b = (ix ? ix[i + 1] : i + 1) * 3, c = (ix ? ix[i + 2] : i + 2) * 3;
    // (as far off as its box at least)
    let far = beyond(x, V[a], V[b], V[c]);
    if (far >= d) continue;
    far += beyond(z, V[a + 2], V[b + 2], V[c + 2]);
    if (far >= d) continue;
    far += beyond(y, V[a + 1], V[b + 1], V[c + 1]);
    if (far >= d) continue;
    T.a.fromArray(V, a); T.b.fromArray(V, b); T.c.fromArray(V, c);
    const e = T.closestPointToPoint(C, Q).distanceToSquared(C);
    if (e < d) { d = e; k = a / 3; }
  }
  return k;
}

/** The same for a house built on its own: the pieces have the skin of the mesh they belong to */
export function closeGapsOf(slug, group) {
  if (off() || !piecesOf(slug).length) return;
  const meshes = new Map();
  group.traverse((m) => { if (m.isMesh && m.geometry?.attributes?.position && !meshes.has(m.name)) meshes.set(m.name, m); });
  const wall = [...meshes.values()].find((m) => /wall|plaster|render/i.test(m.name));
  for (const [m, pieces] of Map.groupBy(piecesOf(slug), (g) => (/roof/i.test(g[8] || '') ? null : meshes.get(g[8])) || wall)) {
    if (!m) continue;
    // (added behind the mesh's own corners, its index kept: a mesh of their own would be a draw call more for each house)
    const G = m.geometry, P = G.attributes.position, ix = G.index?.array, n = P.count, tris = pieces.flatMap(triangles), res = new THREE.BufferGeometry();
    // (the colour of the wall nearest to each piece)
    const like = Object.keys(G.attributes).some((k) => !['position', 'normal', 'uv', 'aHalf'].includes(k)) && tris.map((t) => nearest(P, ix, (t[0] + t[3] + t[6]) / 3, (t[1] + t[4] + t[7]) / 3, (t[2] + t[5] + t[8]) / 3));
    for (const [name, a] of Object.entries(G.attributes)) {
      const c = a.itemSize, out = new a.array.constructor((n + tris.length * 3) * c), f = a.normalized ? (a.array instanceof Int8Array ? 127 : 32767) : 1;
      out.set(a.array);
      tris.forEach((t, i) => {
        const s = pieces[i >> 1], w = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1, dx = (s[2] - s[0]) / w, dz = (s[3] - s[1]) / w;
        for (let k = 0; k < 3; k++) {
          const x = t[k * 3], y = t[k * 3 + 1], z = t[k * 3 + 2], at = (n + i * 3 + k) * c;
          if (name === 'position') { out[at] = x; out[at + 1] = y; out[at + 2] = z; }
          else if (name === 'normal') { out[at] = -dz * f; out[at + 2] = dx * f; }
          // (under −1 a wall carries no windows: js/building-kit.js windowGrid)
          else if (name === 'uv') { out[at] = x * dx + z * dz; out[at + 1] = y - 2000; }
          else if (name !== 'aHalf') for (let j = 0; j < c; j++) out[at + j] = a.array[like[i] * c + j];
        }
      });
      res.setAttribute(name, new THREE.BufferAttribute(out, c, a.normalized));
    }
    if (ix) {
      const all = n + tris.length * 3, out = new (all > 65535 ? Uint32Array : ix.constructor)(ix.length + tris.length * 3);
      out.set(ix);
      for (let i = 0; i < tris.length * 3; i++) out[ix.length + i] = n + i;
      res.setIndex(new THREE.BufferAttribute(out, 1));
    }
    m.geometry = res;
    G.dispose();
  }
}

/** Draws a house's `steps` for the builders that have no such walls of their own: closed walls, `vAt(y)` their v */
export function stepWalls(B, house, vAt) {
  for (const t of house.steps || []) {
    const p = [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)], y = (t[1] + t[4] + t[7]) / 3, wood = house.timber && y >= house.timber.from;
    const nx = (t[4] - t[1]) * (t[8] - t[2]) - (t[5] - t[2]) * (t[7] - t[1]), nz = (t[3] - t[0]) * (t[7] - t[1]) - (t[4] - t[1]) * (t[6] - t[0]), l = Math.hypot(nx, nz);
    if (l < 1e-6) continue;
    B.tri('walls', ...p, p.map((q) => [(q[2] * nx - q[0] * nz) / l, vAt(q[1])]), { colour: wood ? house.timber.colour || [0.2, 0.105, 0.055] : house.colour });
    B.bucket('walls').half.splice(-3, 3, 0, 0, 0);
  }
}
