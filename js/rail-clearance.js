// js/rail-clearance.js — the strip along the railway that is kept free of trees and shrubs (js/city-grid.js clearSite). The
// habitat map's shrubs are what the laser survey met between two and nine metres over the ground, and along the RhB that
// was often the contact wire: a row of "shrubs" 5.5 m high between the rails.
import { SEEHORN_GALLERY } from './tunnel-profile.js';

const CELL = 32, STRIP = 3.2; // m from the track's middle; the caller's margin comes on top

/** (x, z, margin) → whether that lies within the strip along one of `railways` (tunnels aside, the Seehorn gallery with them) */
export function railClearance(railways) {
  const cells = new Map();
  for (const r of railways) {
    if (r.kind !== 'narrow_gauge' || (r.tunnel && r.id !== SEEHORN_GALLERY)) continue;
    for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const seg = r.pts.slice(i, i + 4), [ax, az, bx, bz] = seg, reach = 8;
      for (let gx = Math.floor((Math.min(ax, bx) - reach) / CELL); gx <= Math.floor((Math.max(ax, bx) + reach) / CELL); gx++) {
        for (let gz = Math.floor((Math.min(az, bz) - reach) / CELL); gz <= Math.floor((Math.max(az, bz) + reach) / CELL); gz++) {
          const key = gx * 100000 + gz;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(seg);
        }
      }
    }
  }
  return (x, z, margin = 0) => {
    const list = cells.get(Math.floor(x / CELL) * 100000 + Math.floor(z / CELL));
    if (!list) return false;
    const reach = STRIP + margin;
    return list.some(([ax, az, bx, bz]) => {
      const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
      return (x - ax - ux * t) ** 2 + (z - az - uz * t) ** 2 < reach * reach;
    });
  };
}
