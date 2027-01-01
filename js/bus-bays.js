import { nearestMappedRoad } from './mapped-geometry.js';
import { GROUND_MARKINGS } from './ground-markings-data.js';

// js/bus-bays.js — the bus bays (Haltebuchten): at these stops the street widens for the bus to pull in, out of the
// lane. OSM doesn't map them (no bus_bay tags in Davos); they were read off the 0.1 m SWISSIMAGE by eye, where the
// stop's yellow zigzag lies in the widening beside the through lane. Each by its stop's kerb marking
// (js/traffic-signs-data.js `mark`), a standard depth of 3 m (the photo's blur and the map's streets lying a metre or
// two off it don't allow a measured one).
// busBaySegments(): carriageway pieces for js/city-grid.js (the bay: the zigzag's length and 1 m either end at full
// depth, a 6 m taper either side at half of it, each reaching 0.6 m into the street), so that the asphalt, the curbs
// (the street's own is clipped where the bay lies) and the sidewalk behind follow; busBayShift(mark): how far the
// stop's post, zigzag and bench move out into it (js/traffic-signs.js).
// streetBaySegments(): the same for the parking bays beside the streets, whose places tools/markings-kerbs.mjs worked out.
export const BUS_BAY_MARKS = [
  [-2220.21, 3251.92, -2231.54, 3260.15], [-2206.92, 3249.99, -2195.41, 3242.01], // Landwasserstrasse, Frauenkirch
  [-1386.68, 1424.75, -1394.3, 1436.5], [-1395.99, 1453.27, -1389.95, 1440.64], // Landwasserstrasse, Spinabad
  [-1153.56, 892.71, -1161.45, 904.28], // Promenade, Islen
  [-150.38, -217.73, -159.9, -207.47], [-157.4, -202.52, -147.87, -212.78], // Talstrasse, Coop Pronto
  [232.48, -471.86, 220.44, -464.71], [221.2, -459.47, 233.24, -466.61], // Talstrasse
  [873.11, -1595.23, 864.48, -1584.21], [867.93, -1578.89, 876.57, -1589.91], // Bahnhofstrasse, Davos Dorf
  [1296.61, -1850.94, 1282.63, -1850.16], [1588.52, -1783.2, 1602.12, -1779.88], [1623.96, -1782.95, 1610.36, -1786.28],
  [1755.29, -1761.85, 1769.29, -1762.11], // Flüelastrasse
  // (confirmed by someone who knows them)
  [-650.31, 262.67, -654.14, 276.14], // Promenade
  [-345.83, 3.97, -337.25, -7.09], // Talstrasse
  [5.74, -629.91, 19.73, -630.45], // Promenade
  [232.1, -644.15, 218.11, -643.68], [216.25, -638.22, 230.24, -638.68], // Promenade, Eisstadion
  [493.34, -850, 489.78, -836.46], [494.48, -833.1, 498.04, -846.64], // Promenade
  [573.39, -1200.92, 570.96, -1187.13], // Promenade
  [1106.34, -1787.79, 1119.56, -1792.42] // Flüelastrasse
];
export const BUS_BAY_DEPTH = 3;
const OVERLAP = 0.6, TAPER = 6, END = 1;

const sameMark = (a, b) => a && b && a.every((v, i) => Math.abs(v - b[i]) < 0.05);

/** The bay of a stop's mark: { nx, nz (out of the street), depth, near (the street's segment), half, t0, t1 } or null */
function bayOf(mark) {
  const [ax, az, bx, bz] = mark, mx = (ax + bx) / 2, mz = (az + bz) / 2;
  const near = nearestMappedRoad(mx, mz, 10);
  if (!near) return null;
  let nx = mx - near.x, nz = mz - near.z;
  const nl = Math.hypot(nx, nz);
  if (nl < 0.5) return null;
  nx /= nl; nz /= nl;
  const ta = (ax - near.x) * near.ux + (az - near.z) * near.uz, tb = (bx - near.x) * near.ux + (bz - near.z) * near.uz;
  return { nx, nz, depth: BUS_BAY_DEPTH, near, half: near.width / 2, t0: Math.min(ta, tb), t1: Math.max(ta, tb) };
}

/** How far a stop moves out into its bay: { x, z } (0, 0 for a stop without one) */
export function busBayShift(mark) {
  if (!mark || !BUS_BAY_MARKS.some((m) => sameMark(m, mark))) return { x: 0, z: 0 };
  const b = bayOf(mark);
  return b ? { x: b.nx * b.depth, z: b.nz * b.depth } : { x: 0, z: 0 };
}

let segments = null;
/** The bays' carriageway pieces, in the form of mapped-geometry.js mappedRoadSegments */
export function busBaySegments() {
  if (segments) return segments;
  segments = [];
  BUS_BAY_MARKS.forEach((mark, k) => {
    const b = bayOf(mark);
    if (!b) return;
    const { near, nx, nz, half, depth } = b, ux = near.ux, uz = near.uz;
    // (which side of the street: index 1 of a road's sidewalk is its left, js/city-grid.js stripPoints)
    const left = nx * -uz + nz * ux > 0, own = near.road.sidewalk?.[left ? 1 : 0] || 0;
    const piece = (t0, t1, d, part) => {
      const width = d + OVERLAP, c = half - OVERLAP + width / 2;
      const P = (t) => ({ x: near.x + ux * t + nx * c, z: near.z + uz * t + nz * c });
      const a = P(t0), bb = P(t1), len = t1 - t0;
      // the sidewalk behind the bay where the street's own is narrower than the bay is deep (else what's left of it stays)
      const sidewalk = own && own <= d ? (left ? [0, own] : [own, 0]) : null;
      const road = { id: `bay${k}${part}`, kind: 'tertiary', name: near.road.name, width, oneway: true, bay: true, sidewalk,
        pts: [a.x, a.z, bb.x, bb.z] };
      segments.push({ a, b: bb, len, road, width, ux, uz, pedestrian: false, bridge: false });
    };
    piece(b.t0 - END - TAPER, b.t0 - END, depth / 2, 'a');
    piece(b.t0 - END, b.t1 + END, depth, 'b');
    piece(b.t1 + END, b.t1 + END + TAPER, depth / 2, 'c');
  });
  return segments;
}

let kerbside = null;
/**
 * The carriageway pieces of the parking bays beside the streets (js/ground-markings-data.js kerbs: [ax, az, bx, bz,
 * width, kerb, sidewalk left, right], each reaching 0.6 m into its street): the recess of the boxes along the kerb with
 * a kerb and the street's sidewalk behind it, or the strip that takes the kerb away before bays square to the street
 */
export function streetBaySegments() {
  return (kerbside ??= (GROUND_MARKINGS.kerbs || []).map(([ax, az, bx, bz, width, kerb, left, right], k) => {
    const a = { x: ax, z: az }, b = { x: bx, z: bz }, len = Math.hypot(bx - ax, bz - az);
    const road = { id: `kerb${k}`, kind: kerb ? 'tertiary' : 'service', name: '', width, oneway: true, bay: true, sidewalk: left || right ? [left, right] : null, pts: [ax, az, bx, bz] };
    return { a, b, len, road, width, ux: (bx - ax) / len, uz: (bz - az) / len, pedestrian: false, bridge: false };
  }));
}

/** The bays where a bus pulls in: [{ ax, az, bx, bz (the zigzag), cx, cz, nx, nz (out of the street), half, depth }] */
export function busBays() {
  return BUS_BAY_MARKS.map((mark) => {
    const b = bayOf(mark);
    if (!b) return null;
    const [ax, az, bx, bz] = mark;
    return { ax, az, bx, bz, cx: (ax + bx) / 2, cz: (az + bz) / 2, nx: b.nx, nz: b.nz, half: b.half, depth: b.depth };
  }).filter(Boolean);
}

/** The bays beside the streets, the buses' and the parking ones, as ways ({ pts, width, kind }): what may not stand in them (js/signpost-sites.js) */
export const bayRoads = () => [...busBaySegments(), ...streetBaySegments()].map((s) => s.road);
