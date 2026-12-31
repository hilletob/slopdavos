// js/underpass-parts.js
// What stands round a road underpass beneath the tracks (tools/underpass.mjs: the Hofstrasse under the station yard of Davos Platz;
// js/city-grid.js draws it): the lid of the yard over the trench, the walls along the carriageway, which follow the street out onto
// the ramp where it bends, a face to either end that closes the wider trench beside the opening, beams under the tracks, kerbs, a
// railing along the lid's edges, lamps under it. Pure: the parts are upright boxes { mat, x, z, ux, uz (the way its length points),
// L (its length), W (its width), y0, y1 (and y2: its top at the far end, where it slopes), solid }. tests/underpass-parts.test.mjs.
//
// The frame of `u`: from its end a (ax, az) along (ux, uz), `len` long, the carriageway `half` to either side, the lid from `left` to
// `right` beside its middle line at the height `y`; the side is + to (−uz, ux).

export const UNDERPASS = {
  verge: 0.6, wall: 0.4, // m: the kerb's width between carriageway and wall, the wall's thickness
  slab: 0.5, beam: 0.2, beamEvery: 3.1, // the lid's, the beams' depth under it
  wing: 11, falls: 6, crown: 0.25, // m the walls follow the ramp at most, over how many they fall from the lid, how far they stand over the ground behind
  lampEvery: 6.2, post: 2.4, rail: 1.05
};
const lerp = (a, b, t) => a + (b - a) * t;

/** Does (x, z) lie on the lid (`m` m within its edges)? No bridge's girders, piers and railings there: the way lies on the yard */
export function onLid(u, x, z, m = 0) {
  const s = (x - u.ax) * u.ux + (z - u.az) * u.uz, v = -(x - u.ax) * u.uz + (z - u.az) * u.ux;
  return s > m && s < u.len - m && v > -u.left + m && v < u.right - m && !(u.corner && v > u.corner.v - m && s > u.corner.s - m);
}

/** Does (x, z) lie on the carriageway or its kerbs in one of the `list`'s underpasses, or a few metres before it? No wall of the survey's or
 *  the terrain's there: it has its own */
export const inWayUnder = (list, x, z) => (list || []).some((u) => {
  const s = (x - u.ax) * u.ux + (z - u.az) * u.uz, v = -(x - u.ax) * u.uz + (z - u.az) * u.ux;
  return s > -3 && s < u.len + 3 && Math.abs(v) < u.half + UNDERPASS.verge - 0.1;
});

/** The street's middle line past the end (x, z) of the underpass, `reach` m outward along whichever way of the same name begins there */
export function rampLine(u, roads, end, reach) {
  const x = end ? u.ax + u.ux * u.len : u.ax, z = end ? u.az + u.uz * u.len : u.az;
  for (const r of roads) {
    if (r.id === u.id || r.name !== u.name) continue;
    const pts = []; for (let i = 0; i + 1 < r.pts.length; i += 2) pts.push([r.pts[i], r.pts[i + 1]]);
    for (const line of [pts, [...pts].reverse()]) {
      if (Math.hypot(line[0][0] - x, line[0][1] - z) > 0.5) continue;
      const out = [[x, z]];
      let left = reach;
      for (let i = 1; i < line.length && left > 1e-3; i++) {
        const [px, pz] = out[out.length - 1], [qx, qz] = line[i], L = Math.hypot(qx - px, qz - pz);
        if (L < 1e-3) continue;
        const f = Math.min(1, left / L);
        out.push([lerp(px, qx, f), lerp(pz, qz, f)]); left -= L;
      }
      return out;
    }
  }
  return [[x, z]];
}
/** The line `pts` moved `off` m to its side (+: to (−dz, dx)), mitred at its corners */
export function besideLine(pts, off) {
  return pts.map(([x, z], i) => {
    const way = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [-dz / L, dx / L]; };
    const n0 = i ? way(pts[i - 1], pts[i]) : way(pts[i], pts[i + 1]), n1 = i < pts.length - 1 ? way(pts[i], pts[i + 1]) : n0;
    let mx = n0[0] + n1[0], mz = n0[1] + n1[1]; const L = Math.hypot(mx, mz) || 1; mx /= L; mz /= L;
    const k = off / Math.max(0.5, mx * n1[0] + mz * n1[1]);
    return [x + mx * k, z + mz * k];
  });
}

/** `ground(x, z)`: the terrain's height; `open(x, z)`: does a way or the track cross the lid's edge there (no railing)? */
export function underpassParts(u, roads, ground, open = () => false) {
  const U = UNDERPASS, out = [], nx = -u.uz, nz = u.ux, at = (s, v) => [u.ax + u.ux * s + nx * v, u.az + u.uz * s + nz * v];
  const floor = Math.min(ground(...at(0, 0)), ground(...at(u.len, 0))), under = u.y - U.slab, edge = u.half + U.verge;
  // (from s0 to s1 along the street, v0 to v1 beside it)
  const box = (mat, s0, s1, v0, v1, y0, y1, solid = false) => { const [x, z] = at((s0 + s1) / 2, (v0 + v1) / 2); out.push({ mat, x, z, ux: u.ux, uz: u.uz, L: s1 - s0, W: v1 - v0, y0, y1, solid }); };
  // along (ax, az) → (bx, bz), W wide to its + side
  const run = (mat, [ax, az], [bx, bz], W, y0, y1, solid = false, over = 0) => {
    const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) return null;
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    const part = { mat, x: (ax + bx) / 2 - uz * W / 2, z: (az + bz) / 2 + ux * W / 2, ux, uz, L: L + over, W: Math.abs(W), y0, y1, solid };
    out.push(part);
    return part;
  };
  // (its corner to the + side is open where a way goes down there, u.corner)
  const wide = u.corner ? edge + U.wall : u.right, rightTo = u.corner ? u.corner.s : u.len;
  box('wall', 0, u.len, -u.left, wide, under, u.y - 0.02);
  if (u.corner) box('wall', 0, rightTo, wide, u.right, under, u.y - 0.02);
  const beams = Math.round(u.len / U.beamEvery);
  for (let k = 0; k <= beams; k++) { const s = Math.min(u.len - 0.15, Math.max(0.15, (u.len * k) / beams)); box('wall', s - 0.15, s + 0.15, -edge, edge, under - U.beam, under); }
  for (const side of [-1, 1]) {
    const v = (a, b) => (side < 0 ? [-b, -a] : [a, b]);
    box('wall', 0, u.len, ...v(edge, edge + U.wall), floor - 0.5, under, true);
    box('kerb', 0, u.len, ...v(u.half, edge), floor - 0.3, floor + 0.14);
    for (let s = U.lampEvery / 2; s < u.len; s += U.lampEvery) box('lamp', s - 0.6, s + 0.6, ...v(edge - 0.14, edge), under - 0.55, under - 0.4);
    // the faces beside the opening, as far as the trench is open there
    const far = side < 0 ? u.left : u.right;
    for (const s of [0, side < 0 ? u.len : rightTo]) box('wall', s - U.wall / 2, s + U.wall / 2, ...v(edge + U.wall, far), floor - 0.5, under, true);
    // the walls out onto the ramps: down from the lid with the street, and as high as the ground behind them for as long as there is any
    for (const end of [0, 1]) {
      const line = rampLine(u, roads, end, U.wing); if (line.length < 2) continue;
      // (cut fine, so that the crown follows the ground; seen outward from the mouth the sides swap at the start)
      const fine = [line[0]]; for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5)); for (let k = 1; k <= n; k++) fine.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); }
      const s = end ? side : -side, inner = besideLine(fine, s * edge), behind = [1.2, 2.4, 3.6].map((d) => besideLine(fine, s * (edge + d)));
      const tops = [];
      let gone = 0;
      for (let i = 1; i < inner.length; i++) {
        gone += Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]);
        const base = Math.min(ground(...fine[i - 1]), ground(...fine[i])), high = Math.max(...behind.flatMap((b) => [ground(...b[i - 1]), ground(...b[i])]));
        const falls = lerp(under, base + 0.9, Math.min(1, gone / U.falls)); // (never over the lid: beyond, the ramp's own walls, js/street-walls.js, carry on)
        const top = Math.min(u.y + U.crown, Math.max(falls, high + U.crown));
        if (gone > U.falls && high - base < 0.35) break;
        tops.push([inner[i - 1], inner[i], base - 0.5, top, Math.min(u.y + U.crown, high + U.crown)]);
      }
      // (no dip where the ground behind rises again further out: the wall keeps that height from the lid on)
      for (let k = tops.length - 2; k >= 0; k--) if (tops[k + 1][4] > tops[k][3]) { tops[k][3] = tops[k + 1][4]; tops[k][4] = Math.max(tops[k][4], tops[k + 1][4]); } else tops[k][4] = Math.max(tops[k][4], tops[k + 1][4]);
      // (their crowns in one line: each piece from the height between it and the one before to the one between it and the next)
      tops.forEach(([p, q, y0, y], k) => { const w = run('wall', p, q, s * U.wall, y0, k ? (tops[k - 1][3] + y) / 2 : y, true, 0.06); if (w) w.y2 = tops[k + 1] ? (tops[k + 1][3] + y) / 2 : y; });
    }
  }
  // the railing along the lid's two edges over the street
  for (const s of [0.1, u.len - 0.1]) {
    const to = s > 1 ? wide : u.right, n = Math.round((u.left + to) / U.post);
    for (let k = 0; k <= n; k++) {
      const v = lerp(-u.left, to, k / n), w = lerp(-u.left, to, (k + 1) / n), free = (q) => !open(...at(s, q));
      if (free(v)) box('steel', s - 0.03, s + 0.03, v - 0.03, v + 0.03, u.y - 0.02, u.y + U.rail);
      if (k < n && free(v) && free(w) && free((v + w) / 2)) for (const h of [0.35, 0.7, U.rail]) box('steel', s - 0.025, s + 0.025, v, w, u.y + h - 0.05, u.y + h, h === U.rail);
    }
  }
  return out;
}
