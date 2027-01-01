// tests/helpers/house-geometry.mjs
// The measuring tools the house tests share (one test file a quarter, ~80 of them). Each had a copy of its own that went
// through every building, track and house of the valley for every quarter of a metre of wall: two thirds of the suite's
// time. Here the same answers with the far ones passed over by their bounding boxes.
import { DAVOS_DATA } from '../../js/davos-geodata.js';

const rings = new Map();

/** The outline of an OpenStreetMap building as [x, z] pairs, null where there is none (one frozen ring for all callers) */
export function osmRing(id) {
  if (!rings.size) for (const b of DAVOS_DATA.buildings) if (!rings.has(b.id)) rings.set(b.id, b.ring);
  let r = rings.get(id);
  if (!r) return null;
  if (!Array.isArray(r[0])) {
    const flat = r;
    r = [];
    for (let i = 0; i < flat.length; i += 2) r.push(Object.freeze([flat[i], flat[i + 1]]));
    rings.set(id, Object.freeze(r));
  }
  return r;
}

const boxOf = (points) => {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of points) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { x0, x1, z0, z1 };
};

/** (x, z) => the distance to the nearest of the lines (`pts`: x, z, x, z …), Infinity without any */
export function distanceToLines(lines) {
  const blocks = [];
  for (const { pts } of lines) for (let i = 0; i + 3 < pts.length; i += 24) {
    const own = [];
    for (let j = i; j < Math.min(i + 24, pts.length - 3); j += 2) own.push([pts[j], pts[j + 1], pts[j + 2], pts[j + 3]]);
    blocks.push({ own, ...boxOf(own.flatMap(([ax, az, bx, bz]) => [[ax, az], [bx, bz]])) });
  }
  return (x, z) => {
    let d = Infinity;
    for (const b of blocks) {
      if (Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) > d) continue;
      for (const [ax, az, bx, bz] of b.own) {
        const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z));
      }
    }
    return d;
  };
}

/** (x, z) => whether it lies in a part of any of the houses, balcony decks aside */
export function inAnyPart(houses, pointInRing) {
  const parts = houses.flatMap((h) => h.parts.filter((p) => !p.deck).map((p) => ({ ring: p.ring, ...boxOf(p.ring) })));
  return (x, z) => parts.some((p) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && pointInRing(p.ring, x, z));
}
