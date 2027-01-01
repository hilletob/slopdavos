// Point in polygon (even-odd rule, a ray along +x) for the three shapes the rings come in: flat lists of coordinates,
// {x, z} points and [x, z] pairs. No imports, so the data modules and the build tools can use it too.

/** Inside the flat ring [x0, z0, x1, z1, ...]? */
export function inFlatRing(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], zi = ring[i + 1], xj = ring[j], zj = ring[j + 1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Inside the ring of {x, z} points? */
export function inPointRing(pts, x, z) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** Inside the ring of [x, z] pairs? */
export function inPairRing(pts, x, z) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/**
 * For a quarter's houses (js/house-group.js and the quarters with an engine of their own): a function (self, x, z) → the highest top of
 * the solid parts over (x, z) but `self`, −Infinity where none stands. The walls ask every quarter of a metre, so the parts are put down
 * in cells of a few metres once (when first asked: a module may still add to its houses) instead of every ring tried each time.
 */
export function coverIndex(houses, { pointInRing, partTop, solid = () => true }) {
  const CELL = 8, EDGE = 1e-3;
  let cells = null;
  const build = () => {
    cells = new Map();
    for (const h of houses) for (const p of h.parts) {
      if (!solid(p)) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const q of p.ring) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < z0) z0 = q[1]; if (q[1] > z1) z1 = q[1]; }
      const entry = { h, p, x0: x0 - EDGE, x1: x1 + EDGE, z0: z0 - EDGE, z1: z1 + EDGE };
      for (let i = Math.floor(entry.x0 / CELL); i <= Math.floor(entry.x1 / CELL); i++) for (let j = Math.floor(entry.z0 / CELL); j <= Math.floor(entry.z1 / CELL); j++) {
        const k = i * 65536 + j, list = cells.get(k);
        if (list) list.push(entry); else cells.set(k, [entry]);
      }
    }
  };
  return (self, x, z) => {
    if (!cells) build();
    const list = cells.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL));
    let y = -Infinity;
    if (list) for (const { h, p, x0, x1, z0, z1 } of list) {
      if (p === self || x < x0 || x > x1 || z < z0 || z > z1 || !pointInRing(p.ring, x, z)) continue;
      y = Math.max(y, partTop(h, p, x, z));
    }
    return y;
  };
}
