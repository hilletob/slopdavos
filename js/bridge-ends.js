// js/bridge-ends.js
// Where a road's bridge meets its road. OpenStreetMap ends a bridge's way at the stream's edge on the middle line, and the deck's
// heights are surveyed at its nodes: across a stream that runs under the road at a slant a corner of the carriageway then hangs over
// the open channel, and an end surveyed half a metre high stands as a step in the road. Here each end is moved out along the road
// that joins it until the carriageway is on firm ground on both sides, and laid at that road's height. It changes the ways themselves
// (both the bridge's and the joining one's share the node), before anything is built on them (js/terrain.js). No three.js in here.

const DRIVE = /^(primary|secondary|tertiary|residential|unclassified|living_street|service)(_link)?$/;
export const ENDS = {
  step: 0.5, most: 5, keep: 1.5, // m: along the road, the farthest an end is moved, what is left before the next node
  dip: 0.35, edge: 0.3, // m lower than the middle is the channel; m past the carriageway's edge
  look: [1.5, 3, 5], even: 0.4, least: 0.04, off: 1.3 // m along the road where its height is read; its unevenness there, the steps that count
};

// (a number for a point to the decimetre: forty thousand of them made into texts took a tenth of a second)
const key = (x, z) => Math.round(x * 10) * 4194304 + Math.round(z * 10);
/** The ways at each point of the map's: key(x, z) → [{ road, dir (into the way from its end there, 0 on its way) }] */
function joints(roads) {
  const at = new Map();
  for (const road of roads) for (let i = 0, n = road.pts.length / 2; i < n && n > 1; i++) {
    const k = key(road.pts[i * 2], road.pts[i * 2 + 1]);
    if (!at.has(k)) at.set(k, []);
    at.get(k).push({ road, dir: i === 0 ? 1 : i === n - 1 ? -1 : 0 });
  }
  return at;
}
/** The point `m` metres along `road` from its end node, { x, z, ux, uz, k (the node before it), over (past its last) } */
function along(road, dir, m) {
  const P = road.pts, n = P.length / 2;
  let i = dir > 0 ? 0 : n - 1, left = m;
  for (;;) {
    const j = i + dir, dx = P[j * 2] - P[i * 2], dz = P[j * 2 + 1] - P[i * 2 + 1], L = Math.hypot(dx, dz) || 1e-6, last = j + dir < 0 || j + dir >= n;
    if (left <= L || last) { const t = Math.min(1, left / L); return { x: P[i * 2] + dx * t, z: P[i * 2 + 1] + dz * t, ux: dx / L, uz: dz / L, k: i, over: left > L }; }
    left -= L; i = j;
  }
}
/** The road a bridge goes on in at its end: on the ground, ending there too, the one straightest ahead */
function onward(at, bridge, i) {
  const P = bridge.pts, j = i ? i - 1 : 1, dx = P[i * 2] - P[j * 2], dz = P[i * 2 + 1] - P[j * 2 + 1], L = Math.hypot(dx, dz) || 1;
  let best = null;
  for (const q of at.get(key(P[i * 2], P[i * 2 + 1])) || []) {
    if (q.road === bridge) continue;
    if (q.road.bridge || q.road.tunnel || !q.dir) { if (q.road.bridge && !q.road.tunnel) return null; continue; } // (the bridge goes on in the next way)
    const p = along(q.road, q.dir, 1), ahead = (p.ux * dx + p.uz * dz) / L;
    if (ahead > 0.6 && (!best || ahead > best.ahead)) best = { ...q, ahead };
  }
  return best;
}

/**
 * Fits the ends of every bridge way of `roads` to the ground. `ground(x, z)`: the terrain, its channels cut in; `stream(x, z)`: there is
 * a channel here (or null); `halfOf(road)`: half its deck's width. Returns what was done: [{ id, end, out (m moved), by (m up) }]
 */
export function fitBridgeEnds(roads, ground, stream, halfOf = (r) => r.width / 2, E = ENDS) {
  const at = joints(roads), done = [];
  for (const b of roads) {
    if (!b.bridge || b.tunnel || !b.ys || b.ys.length * 2 !== b.pts.length || b.ends) continue;
    b.ends = true;
    const last = b.ys.length - 1, by = [0, 0];
    for (const [e, i] of [[0, 0], [1, last]]) {
      const q = onward(at, b, i);
      if (!q) continue;
      const R = q.road;
      // How far the open channel reaches in under the carriageway (or the way itself)
      let out = 0;
      if (DRIVE.test(b.kind)) {
        const half = halfOf(b) + E.edge, across = Array.from({ length: Math.ceil(half * 2) + 1 }, (_, k, n = Math.ceil(half * 2)) => half * (2 * k / n - 1)), P = R.pts, n = P.length / 2;
        for (let m = 0; m <= E.most; m += E.step) {
          const p = along(R, q.dir, m), mid = ground(p.x, p.z);
          if (p.over) break;
          // (across the road there, and across the bridge as it would lie then)
          const c = i ? 0 : last, bx = p.x - b.pts[c * 2], bz = p.z - b.pts[c * 2 + 1], bl = Math.hypot(bx, bz) || 1;
          const open = (ux, uz) => across.some((o) => { const x = p.x - uz * o, z = p.z + ux * o; return stream(x, z) && ground(x, z) < mid - E.dip; });
          if (open(p.ux, p.uz) || open(bx / bl, bz / bl) || (stream(p.x, p.z) && ground(p.x, p.z) < b.ys[i] - 1)) out = m + E.step;
        }
        // (up to the next node other ways hang on, or the way's other end)
        let room = -E.keep;
        for (let k = q.dir > 0 ? 0 : n - 1; k + q.dir >= 0 && k + q.dir < n; k += q.dir) {
          room += Math.hypot(P[(k + q.dir) * 2] - P[k * 2], P[(k + q.dir) * 2 + 1] - P[k * 2 + 1]);
          if (at.get(key(P[(k + q.dir) * 2], P[(k + q.dir) * 2 + 1])).length > 1) break;
        }
        out = Math.min(out, room);
        if (at.get(key(b.pts[i * 2], b.pts[i * 2 + 1])).length > 2) out = 0; // (a third way begins here)
      }
      if (out > 0.2) {
        const p = along(R, q.dir, out), n = R.pts.length / 2, two = [{ road: b, dir: i ? -1 : 1 }, { road: R, dir: q.dir }];
        // (the joining way begins there; what it had before is the bridge's)
        if (q.dir > 0) R.pts.splice(0, (p.k + 1) * 2, p.x, p.z); else R.pts.splice(p.k * 2, (n - p.k) * 2, p.x, p.z);
        // (no stub of a segment before the road's next bend)
        const m = q.dir > 0 ? 1 : R.pts.length / 2 - 2;
        if (R.pts.length > 4 && Math.hypot(R.pts[m * 2] - p.x, R.pts[m * 2 + 1] - p.z) < 1.5 && at.get(key(R.pts[m * 2], R.pts[m * 2 + 1])).length < 2) R.pts.splice(m * 2, 2);
        b.pts[i * 2] = p.x; b.pts[i * 2 + 1] = p.z;
        at.set(key(p.x, p.z), two);
      } else out = 0;
      // Its height: the road's where it lies level beside the bridge, carried on to the end
      const h = E.look.map((m) => { const p = along(R, q.dir, m); return p.over ? NaN : ground(p.x, p.z); }).filter((v) => v === v);
      if (h.length === E.look.length && Math.max(...h) - Math.min(...h) < E.even) {
        // (an even slope is carried on; where the bank dips off to the stream it is the road's level a little away from it)
        const g = (h[1] - h[0]) / (E.look[1] - E.look[0]), g2 = (h[2] - h[1]) / (E.look[2] - E.look[1]);
        const y = Math.abs(g - g2) < 0.06 ? h[0] - g * E.look[0] : [...h].sort((p, q2) => p - q2)[1], d = y - b.ys[i];
        if (Math.abs(d) > E.least && Math.abs(d) < E.off) by[e] = d;
      }
      if (out || by[e]) done.push({ id: b.id, name: b.name || b.kind, end: e, out, by: by[e] });
    }
    // (the nodes between go along with their ends)
    if (by[0] || by[1]) { let L = 0; const s = b.ys.map((_, k) => (L += k ? Math.hypot(b.pts[k * 2] - b.pts[k * 2 - 2], b.pts[k * 2 + 1] - b.pts[k * 2 - 1]) : 0)); b.ys = b.ys.map((y, k) => y + by[0] + (by[1] - by[0]) * (s[k] / (L || 1))); }
  }
  return done;
}

/**
 * The ground under a bridge's deck and beside its ends: no higher than the deck. A function (x, z) → the height it may have there, and
 * the box it is about: { box: [x0, x1, z0, z1], limit }
 */
export function deckLimit(road, half, { under = 0.1, beside = 3, before = 6, rise = 0.7 } = {}) {
  const P = road.pts, n = road.ys.length, pad = before + half, xs = P.filter((_, i) => !(i % 2)), zs = P.filter((_, i) => i % 2);
  return {
    box: [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad],
    limit(x, z) {
      let top = Infinity, near = Infinity;
      for (let i = 0; i + 1 < n; i++) {
        const ax = P[i * 2], az = P[i * 2 + 1], dx = P[i * 2 + 2] - ax, dz = P[i * 2 + 3] - az, L = Math.hypot(dx, dz) || 1;
        const s = ((x - ax) * dx + (z - az) * dz) / L, o = Math.abs((x - ax) * dz - (z - az) * dx) / L, t = Math.max(0, Math.min(1, s / L));
        const past = Math.max(0, s < 0 ? -s : s - L), side = Math.max(0, o - half), d = Math.hypot(past, side);
        if ((past && (i ? s < 0 : false)) || (past && i + 2 < n && s > L) || past > before || side > beside || d >= near) continue;
        near = d; top = road.ys[i] + (road.ys[i + 1] - road.ys[i]) * t - under + d * rise;
      }
      return top;
    }
  };
}
