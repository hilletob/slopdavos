// js/rooms.js — rooms one walks through, inside buildings and under the ground (pure geometry, no three.js; js/room-builder.js
// draws them, js/parsenn-rooms-data.js lays out the Parsennbahn's stations with them).
//
// A room is either an area or a way:
//   { id, ring: [[x, z], …], y, top }                            an area with a level floor and a level ceiling
//   { id, path: [[x, z, y], …], side: [left, right], clear }     a way along a path, its floor the path's height (+ `up`), its
//                                                                 ceiling `clear` over it or at `top`, whichever is higher;
//                                                                 `steps`: a flight where it climbs; `open`: its ends without a wall
// Where two rooms touch or overlap there is no wall between them: below the other's floor and over its ceiling the wall goes
// on. A drop of more than a step gets a railing. Every wall is a collider, every drop too.

export const STEP_UP = 0.55; // m: what one walks over; more is a drop
const LOOK = 0.08, PIECE = 0.5; // m out of an edge to see what lies there; the pieces an edge is looked at in

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const areaOf = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
/** In a convex ring, either way round, `eps` m about it too */
export function inConvex(ring, x, z, eps = 0) {
  let sign = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const d = cross(a, b, [x, z]) / L;
    if (Math.abs(d) <= eps) continue;
    if (sign && Math.sign(d) !== sign) return false;
    sign = Math.sign(d);
  }
  return true;
}
/** A simple ring in triangles (ears cut off) */
export function triangles(ring) {
  const r = areaOf(ring) > 0 ? [...ring] : [...ring].reverse(), out = [];
  for (let guard = 0; r.length > 3 && guard < 500; guard++) {
    let cut = -1;
    for (let i = 0; i < r.length && cut < 0; i++) {
      const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length];
      if (cross(a, b, c) > 1e-6 && !r.some((p) => p !== a && p !== b && p !== c && inConvex([a, b, c], p[0], p[1]))) cut = i;
    }
    if (cut < 0) break;
    out.push([r[(cut + r.length - 1) % r.length], r[cut], r[(cut + 1) % r.length]]);
    r.splice(cut, 1);
  }
  out.push(r);
  return out;
}
const isConvex = (ring) => { let s = 0; return ring.every((a, i) => { const c = cross(a, ring[(i + 1) % ring.length], ring[(i + 2) % ring.length]); if (Math.abs(c) < 1e-6) return true; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); return true; }); };

/** A point of a path's cross section: `o` m to the right of it at point i (mitred at the bends) */
function rail(path, i, o) {
  const dir = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  const d0 = dir(path[Math.max(0, i - 1)], path[Math.max(1, i)]), d1 = dir(path[Math.min(path.length - 2, i)], path[Math.min(path.length - 1, i + 1)]);
  const n0 = [-d0[1], d0[0]], n1 = [-d1[1], d1[0]], m = [n0[0] + n1[0], n0[1] + n1[1]], k = 2 / (m[0] * m[0] + m[1] * m[1] || 1);
  return [path[i][0] + m[0] * k * o, path[i][1] + m[1] * k * o];
}

/** One room laid out: { room, cells: [{ ring, floor(x, z), ceil(x, z) }], edges: [{ a, b, fa, fb, ca, cb, n }], box } */
export function layRoom(room) {
  const cells = [], edges = [];
  // (n: out of the room)
  const edge = (a, b, fa, fb, ca, cb, inside, extra = {}) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.01) return;
    let n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    if ((inside[0] - a[0]) * n[0] + (inside[1] - a[1]) * n[1] > 0) n = [-n[0], -n[1]];
    edges.push({ a, b, fa, fb, ca, cb, n, L, ...extra });
  };
  if (room.ring) {
    const { ring, y } = room, top = room.top ?? y + room.clear, sgn = areaOf(ring) > 0 ? 1 : -1;
    for (const part of isConvex(ring) ? [ring] : triangles(ring)) cells.push({ ring: part, floor: () => y, ceil: () => top });
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = ((b[1] - a[1]) / L) * sgn, nz = (-(b[0] - a[0]) / L) * sgn;
      edge(a, b, y, y, top, top, [(a[0] + b[0]) / 2 - nx, (a[1] + b[1]) / 2 - nz]);
    });
  } else {
    const { path, side: [l, r], up = 0 } = room, n = path.length;
    const at = path.map((p, i) => { const f = p[2] + up; return { L: rail(path, i, l), R: rail(path, i, r), f, c: Math.max(f + room.clear, room.top ?? -Infinity), p }; });
    for (let i = 1; i < n; i++) {
      const A = at[i - 1], B = at[i], mid = [(A.L[0] + B.R[0]) / 2, (A.L[1] + B.R[1]) / 2];
      const off = (P, x, z) => Math.abs(cross(P.L, P.R, [x, z])) / (Math.hypot(P.R[0] - P.L[0], P.R[1] - P.L[1]) || 1);
      const mix = (k) => (x, z) => { const a = off(A, x, z), b = off(B, x, z), t = a + b ? a / (a + b) : 0; return A[k] + (B[k] - A[k]) * t; };
      const slope = (B.f - A.f) / (Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1]) || 1);
      cells.push({ ring: [A.L, B.L, B.R, A.R], floor: mix('f'), ceil: mix('c'), flight: !!room.steps && Math.abs(slope) > 0.1, A, B });
      edge(A.L, B.L, A.f, B.f, A.c, B.c, mid, { along: true });
      edge(A.R, B.R, A.f, B.f, A.c, B.c, mid, { along: true });
    }
    for (const [i, j, end] of [[0, 1, 0], [n - 1, n - 2, 1]]) {
      const P = at[i], Q = at[j];
      edge(P.L, P.R, P.f, P.f, P.c, P.c, [(Q.L[0] + Q.R[0]) / 2, (Q.L[1] + Q.R[1]) / 2], { end, open: (room.open || []).includes(end) });
    }
  }
  const xs = cells.flatMap((c) => c.ring.map((p) => p[0])), zs = cells.flatMap((c) => c.ring.map((p) => p[1]));
  return { room, cells, edges, box: { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) } };
}

const within = (b, x, z, m = 0) => x >= b.minX - m && x <= b.maxX + m && z >= b.minZ - m && z <= b.maxZ + m;
/** A room's floor and ceiling at (x, z): { f, c } or null */
export function levelAt(laid, x, z, eps = 0.005) {
  if (!within(laid.box, x, z, eps)) return null;
  for (const c of laid.cells) if (inConvex(c.ring, x, z, eps)) return { f: c.floor(x, z), c: c.ceil(x, z), laid };
  return null;
}

/** A set of rooms laid out together: `rooms`, `roomAt(x, z, y)` the room somebody at height y is in (or the nearest floor's) */
export function layRooms(list) {
  const rooms = list.map(layRoom), b = rooms.map((r) => r.box);
  const box = { minX: Math.min(...b.map((q) => q.minX)), maxX: Math.max(...b.map((q) => q.maxX)), minZ: Math.min(...b.map((q) => q.minZ)), maxZ: Math.max(...b.map((q) => q.maxZ)) };
  return {
    rooms, box,
    roomAt(x, z, y) {
      if (!within(box, x, z, 0.01)) return null;
      let best = null, far = Infinity;
      for (const r of rooms) {
        const q = levelAt(r, x, z);
        if (!q) continue;
        // (where a way's pit and its platform meet, or two floors overlap: the one under the feet)
        const d = y === undefined ? -q.f : Math.abs(y - q.f);
        if (d < far) { far = d; best = q; }
      }
      return best;
    }
  };
}

/**
 * The faces an edge has, piece by piece along it: [{ s0, s1, walls: [[lo0, lo1, hi0, hi1]], drop }] (heights at s0 and s1;
 * `drop` { lo, hi: [at s0, at s1] } where this room's floor lies over the next one's by more than a step)
 */
export function edgeFaces(set, laid, e) {
  if (e.open) return [];
  const n = Math.max(1, Math.round(e.L / PIECE)), out = [], lerp = (a, b, t) => a + (b - a) * t;
  const others = set.rooms.filter((r) => r !== laid && r.box.minX - 0.2 < Math.max(e.a[0], e.b[0]) && r.box.maxX + 0.2 > Math.min(e.a[0], e.b[0]) && r.box.minZ - 0.2 < Math.max(e.a[1], e.b[1]) && r.box.maxZ + 0.2 > Math.min(e.a[1], e.b[1]));
  const look = (t) => {
    const x = lerp(e.a[0], e.b[0], t) + e.n[0] * LOOK, z = lerp(e.a[1], e.b[1], t) + e.n[1] * LOOK, f = lerp(e.fa, e.fb, t), c = lerp(e.ca, e.cb, t);
    return others.map((r) => levelAt(r, x, z)).filter((q) => q && q.c > f + 0.3 && q.f < c - 0.3).sort((p, q) => p.f - q.f);
  };
  // (where the next room begins or ends within a piece the piece is parted there, to 2 cm)
  const key = (t) => look(t).map((q) => q.laid.room.id).join(), cuts = [0], m = n * 2;
  for (let i = 0, from = 0.005 / e.L, was = key(from); i < m; i++) {
    const to = i === m - 1 ? 1 - 0.005 / e.L : (i + 1) / m, is = key(to);
    if (is !== was) { let a = from, b = to; while ((b - a) * e.L > 0.01) { const c = (a + b) / 2; if (key(c) === was) a = c; else b = c; } cuts.push((a + b) / 2); }
    if (i % 2 && i < m - 1) cuts.push(to);
    from = to; was = is;
  }
  cuts.push(1);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const t0 = cuts[i], t1 = cuts[i + 1];
    if ((t1 - t0) * e.L < 0.004) continue;
    const near = look((t0 + t1) / 2), f0 = lerp(e.fa, e.fb, t0), f1 = lerp(e.fa, e.fb, t1), c0 = lerp(e.ca, e.cb, t0), c1 = lerp(e.ca, e.cb, t1);
    const last = out.at(-1);
    if (!near.length) {
      if (last?.full) Object.assign(last, { t1, walls: [[last.walls[0][0], f1, last.walls[0][2], c1]] });
      else out.push({ t0, t1, full: true, walls: [[f0, f1, c0, c1]] });
      continue;
    }
    // (the openings into the next rooms, from the lowest floor up; the wall between and over them)
    const walls = [], k0 = look(t0 + Math.min(0.01 / e.L, (t1 - t0) / 3)), k1 = look(t1 - Math.min(0.01 / e.L, (t1 - t0) / 3));
    const val = (ks, q, key) => (ks.find((k) => k.laid === q.laid) || q)[key];
    let lo0 = f0, lo1 = f1;
    for (const q of near) {
      const a0 = Math.max(lo0, val(k0, q, 'f')), a1 = Math.max(lo1, val(k1, q, 'f'));
      if (a0 > lo0 + 0.01 || a1 > lo1 + 0.01) { const k = q.laid.room.steps ? 0.1 : 0; walls.push([lo0, lo1, Math.max(lo0, Math.min(a0, c0) - k), Math.max(lo1, Math.min(a1, c1) - k)]); } // (under a flight's treads)
      lo0 = Math.max(lo0, val(k0, q, 'c')); lo1 = Math.max(lo1, val(k1, q, 'c'));
    }
    if (lo0 < c0 - 0.01 || lo1 < c1 - 0.01) walls.push([Math.min(lo0, c0), Math.min(lo1, c1), c0, c1]);
    const g0 = val(k0, near[0], 'f'), g1 = val(k1, near[0], 'f'), drop = f0 - g0 > STEP_UP || f1 - g1 > STEP_UP ? { lo: [g0, g1], hi: [f0, f1], into: near[0].laid.room } : null;
    out.push({ t0, t1, walls, drop, next: near[0].laid.room });
  }
  return out;
}

/** Cuts a convex polygon (points whose first two numbers are x and z) by a line: what lies left of a → b */
function keepLeft(poly, a, b) {
  const f = (p) => cross(a, b, p), out = [];
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q); if (fp >= 0) out.push(p); if ((fp > 0 && fq < 0) || (fp < 0 && fq > 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
  return out;
}
/**
 * Where the ground stands in the rooms and has to be cut away: convex rings. Whole cells where that is so all over them; a
 * cell the ground leaves again through its ceiling in metre squares, so that nothing is cut that closes it from above
 */
export function groundCuts(set, ground) {
  const out = [];
  for (const { cells, room } of set.rooms) for (const c of cells) {
    const xs = c.ring.map((p) => p[0]), zs = c.ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const state = (x, z) => { const g = ground(x, z); return g < c.floor(x, z) - 0.25 ? 0 : !room.sky && g > c.ceil(x, z) + 0.05 ? 2 : 1; };
    const seen = new Set();
    for (let i = 0; i <= 8; i++) for (let k = 0; k <= 8; k++) { const x = x0 + ((x1 - x0) * i) / 8, z = z0 + ((z1 - z0) * k) / 8; if (inConvex(c.ring, x, z, 0.02)) seen.add(state(x, z)); }
    if (!seen.has(1)) { if (!(seen.has(0) && seen.has(2))) continue; }
    if (!seen.has(2)) { out.push(c.ring); continue; }
    const ring = areaOf(c.ring) > 0 ? c.ring : [...c.ring].reverse();
    for (let x = Math.floor(x0); x < x1; x++) for (let z = Math.floor(z0); z < z1; z++) {
      let q = ring;
      for (const [a, b] of [[[x, z], [x + 1, z]], [[x + 1, z], [x + 1, z + 1]], [[x + 1, z + 1], [x, z + 1]], [[x, z + 1], [x, z]]]) if (q.length) q = keepLeft(q, a, b);
      if (q.length < 3 || Math.abs(areaOf(q)) < 0.01) continue;
      if (q.some((p) => state(p[0], p[1]) === 1)) out.push(q);
    }
  }
  return out;
}

/** Opens the walls others have put across the rooms (a house's outline over its own door): new colliders for those cut */
export function openColliders(list, sets) {
  const out = [];
  for (const c of list) {
    const o = c.obb || { cx: (c.minX + c.maxX) / 2, cz: (c.minZ + c.maxZ) / 2, hx: (c.maxX - c.minX) / 2, hz: (c.maxZ - c.minZ) / 2, cs: 1, sn: 0 };
    const near = sets.filter((s) => s.box.minX < c.maxX && s.box.maxX > c.minX && s.box.minZ < c.maxZ && s.box.maxZ > c.minZ);
    if (!near.length) { out.push(c); continue; }
    const long = o.hx >= o.hz, half = long ? o.hx : o.hz, ux = long ? o.cs : o.sn, uz = long ? -o.sn : o.cs, n = Math.max(1, Math.round((2 * half) / 0.2));
    const inRoom = (t) => {
      const x = o.cx + ux * t, z = o.cz + uz * t;
      for (const s of near) for (const r of s.rooms) { const q = levelAt(r, x, z, 0); if (q && (c.maxY ?? Infinity) > q.f + 0.3 && (c.minY ?? c.baseY ?? -Infinity) < Math.min(q.c, q.f + 2)) return q; }
      return null;
    };
    const part = (from, to, over = {}) => {
      const t = (from + to) / 2, h = (to - from) / 2, cx = o.cx + ux * t, cz = o.cz + uz * t, hx = long ? h : o.hx, hz = long ? o.hz : h;
      const ex = Math.abs(o.cs) * hx + Math.abs(o.sn) * hz, ez = Math.abs(o.sn) * hx + Math.abs(o.cs) * hz;
      if (h > 0.05) out.push({ ...c, minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, obb: { ...o, cx, cz, hx, hz }, ...over });
    };
    const hits = Array.from({ length: n }, (_, i) => inRoom(-half + ((i + 0.5) * 2 * half) / n));
    if (!hits.some(Boolean)) { out.push(c); continue; }
    for (let i = 0; i < n;) {
      let e = i + 1;
      while (e < n && !!hits[e] === !!hits[i]) e++;
      const from = -half + (i * 2 * half) / n, to = -half + (e * 2 * half) / n;
      if (!hits[i]) part(from, to);
      else { // (over the opening the wall goes on)
        const lid = Math.max(...hits.slice(i, e).map((q) => q.c));
        if ((c.maxY ?? Infinity) > lid + 0.3) part(from, to, { baseY: lid, minY: lid });
      }
      i = e;
    }
  }
  return out;
}
