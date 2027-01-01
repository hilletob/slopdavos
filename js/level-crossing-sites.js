import { LEVEL_CROSSINGS } from './level-crossings-data.js';
import { DAVOS_DATA } from './davos-geodata.js';

// js/level-crossing-sites.js — where the RhB's level crossings lie and how they are laid out: the frame of each, the
// tracks its road goes over, its sidewalks and its kind. Plain geometry, no drawing: js/level-crossings.js builds them,
// js/city-grid.js leaves the kerbs out over the rails (offTheRails), tests/level-crossings.test.mjs checks them.

export const TRACK_REACH = 12;  // m along the road: other tracks this close to a crossing's own are part of the crossing
export const SIDE = 3.4;        // the barrier line: metres (square) outside the outermost track
export const EDGE = 1.5;        // the panels, with their concrete beam, reach this far either side of a track
const KERB_GAP = 1.75;          // no kerb this near a track where a road crosses it

// (each on its road: the data's points are the line's, up to 3 m beside where the mapped road meets the rails)
let sites = null;
export function crossingSites() {
  if (sites) return sites;
  return sites = (LEVEL_CROSSINGS?.crossings || []).map((c) => {
    const found = crossingRoad(c), p = found?.road.pts, i = found?.i;
    const cross = c.dx * c.rdz - c.dz * c.rdx; // (from the point, along the track by v, onto the road's line)
    if (!found || found.d < 0.2 || Math.abs(cross) < 0.35) return c;
    const v = ((p[i] - c.x) * c.dz - (p[i + 1] - c.z) * c.dx) / (c.rdx * c.dz - c.rdz * c.dx);
    return Math.abs(v) < 5 ? { ...c, x: c.x + c.rdx * v, z: c.z + c.rdz * v } : c;
  });
}

// The frame of a crossing, skewed to the track: at(d, l) is the point on the line parallel to the track `d` metres
// (square) from its centre line — positive towards where the road (dx, dz) goes — and `l` metres (square) from the
// road's centre line, positive to the right of the road. Where the road crosses at right angles that is the plain
// road frame; where it crosses obliquely, lines of constant d run along the rails (the barrier line, the panels' edges)
// and lines of constant l along the road (its edges). sin: of the angle between road and track (floored, so a road
// mapped nearly along the rails doesn't blow the layout up); cos: its complement.
export function crossingFrame(c) {
  const rx = c.rdx ?? -c.dz, rz = c.rdz ?? c.dx; // (no track direction: square)
  // road · track normal = right · track (unit vectors): the sine, its sign telling which way along the track is right
  const cross = -c.dz * rx + c.dx * rz, sign = cross < 0 ? -1 : 1;
  const sin = Math.min(1, Math.max(Math.abs(cross), 0.35)), cos = Math.sqrt(1 - sin * sin); // (the data's rounding)
  // Along the road by d / sin reaches distance d from the track; along the track by l / sin reaches l from the road
  const at = (d, l) => {
    const u = d / sin, v = sign * l / sin;
    return { x: c.x + c.dx * u + rx * v, z: c.z + c.dz * u + rz * v };
  };
  // (the way back: the d and l of a point)
  const nx = -sign * rz, nz = sign * rx; // square to the track, towards where the road goes
  const flip = nx * c.dx + nz * c.dz < 0 ? -1 : 1;
  const of = (x, z) => ({ d: ((x - c.x) * nx + (z - c.z) * nz) * flip, l: (x - c.x) * -c.dz + (z - c.z) * c.dx });
  return { at, of, sin, cos, nx: nx * flip, nz: nz * flip };
}

/** The railway's ways the crossing's road goes over, with where: [{ way, t }], t the track's centre line in the frame's
 *  square distance from the crossing's own track, in their order along the road */
export function crossingTrackList(c, railways = DAVOS_DATA?.railways || []) {
  const { sin } = crossingFrame(c), out = [];
  if (c.rdx === undefined) return out;
  for (const w of railways) {
    if (w.tunnel || w.kind !== 'narrow_gauge') continue;
    const p = w.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], ex = p[i + 2] - ax, ez = p[i + 3] - az, len = Math.hypot(ex, ez);
      if (len < 1e-6 || Math.abs(ex * c.rdx + ez * c.rdz) / len < 0.8) continue; // (not along the crossing's track)
      // The road's centre line c + t (dx, dz) meets the segment a + s e
      const den = c.dx * ez - c.dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((ax - c.x) * ez - (az - c.z) * ex) / den, s = ((ax - c.x) * c.dz - (az - c.z) * c.dx) / den;
      if (s < 0 || s > 1 || Math.abs(t) > TRACK_REACH) continue;
      // (along the road by u is u · sin from the track, as in crossingFrame)
      out.push({ way: w, t: t * sin });
    }
  }
  return out.sort((a, b) => a.t - b.t).filter((q, i, l) => !i || q.t - l[i - 1].t > 0.8); // (two ways joined on the road: one track)
}

// The tracks a crossing's road goes over: the data has one point per crossing, on the line's own track, but in the
// stations (Davos Dorf's Mühlestrasse: the main track and a siding 4.3 m beside it) the road crosses parallel tracks
// in one go. Every way of the railway (js/davos-geodata.js) that the road's centre line meets within TRACK_REACH of the
// crossing, running about along its track, counts. Returns the span { lo, hi } of their centre lines, in the frame's
// square distance from the crossing's own track (lo ≤ 0 ≤ hi; positive towards where the road goes): the panels cover
// all of it, the stop lines, posts and booms stand outside it.
export function crossingTracks(c, railways) {
  let lo = 0, hi = 0;
  for (const { t } of crossingTrackList(c, railways)) { lo = Math.min(lo, t); hi = Math.max(hi, t); }
  return { lo, hi };
}

/** A track's centre line where the crossing's line `l` (constant, along the road) meets it: { x, z, dx, dz } (the way's
 *  direction there), over the ways that go on from one another; null past their ends */
export function trackAt(c, track, l, railways = DAVOS_DATA?.railways || []) {
  const { at } = crossingFrame(c), o = at(track.t, l);
  let best = null;
  for (const w of [track.way, ...railways]) {
    if (best && w !== track.way && best.off < 0.4) break;
    if (w.tunnel || w.kind !== 'narrow_gauge') continue;
    const p = w.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], ex = p[i + 2] - ax, ez = p[i + 3] - az, len = Math.hypot(ex, ez);
      if (len < 1e-6 || Math.abs(ax - o.x) + Math.abs(az - o.z) > len * 1.5 + 12) continue;
      const den = c.dx * ez - c.dz * ex;
      if (Math.abs(den) < 0.2 * len) continue;
      const u = ((ax - o.x) * ez - (az - o.z) * ex) / den, s = ((ax - o.x) * c.dz - (az - o.z) * c.dx) / den;
      if (s < -1e-6 || s > 1 + 1e-6 || Math.abs(u) > 2.2) continue;
      if (!best || Math.abs(u) < best.off) best = { x: ax + ex * s, z: az + ez * s, dx: ex / len, dz: ez / len, off: Math.abs(u) };
    }
  }
  return best;
}

const DRIVEN = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service|track)(_link)?$/;
/** The mapped road over a crossing: { road, i (its segment), turn (1: the road's points run the crossing's way) } */
export function crossingRoad(c, roads = DAVOS_DATA?.roads || []) {
  let best = null;
  for (const r of roads) {
    if (r.bridge || r.tunnel || (!c.foot && !DRIVEN.test(r.kind))) continue;
    for (let i = 2; i < r.pts.length; i += 2) {
      const ax = r.pts[i - 2], az = r.pts[i - 1], ex = r.pts[i] - ax, ez = r.pts[i + 1] - az;
      // (far off, as nearly all of the valley's roads are: said without the root)
      if (Math.abs(ax - c.x) + Math.abs(az - c.z) > (Math.abs(ex) + Math.abs(ez)) * 1.5 + 12.001) continue;
      const L = Math.hypot(ex, ez);
      if (L < 0.1 || Math.abs(ax - c.x) + Math.abs(az - c.z) > L * 1.5 + 12) continue;
      const cos = (ex * c.dx + ez * c.dz) / L;
      if (Math.abs(cos) < 0.97) continue;
      const t = Math.max(0, Math.min(1, ((c.x - ax) * ex + (c.z - az) * ez) / (L * L)));
      const d = Math.hypot(ax + ex * t - c.x, az + ez * t - c.z);
      if (d < 5 && (!best || d < best.d)) best = { road: r, i, d, turn: cos < 0 ? -1 : 1 };
    }
  }
  return best;
}
/** The sidewalks beside the road over a crossing: { left, right } widths in metres (0: none), of the crossing's direction */
export function crossingSidewalks(c) {
  if (c.foot) return { left: 0, right: 0 };
  const found = crossingRoad(c), [a = 0, b = 0] = found?.road.sidewalk || [];
  const out = !found || found.turn > 0 ? { left: a, right: b } : { left: b, right: a };
  // (or mapped as a way of its own beside the road)
  const { of } = crossingFrame(c), half = c.width / 2;
  for (const r of DAVOS_DATA?.roads || []) {
    if (r.bridge || r.tunnel || !/^(footway|cycleway|path|pedestrian)$/.test(r.kind)) continue;
    for (let i = 2; i < r.pts.length; i += 2) {
      if (Math.abs(r.pts[i] - c.x) > 60 || Math.abs(r.pts[i + 1] - c.z) > 60) continue;
      const p = of(r.pts[i - 2], r.pts[i - 1]), q = of(r.pts[i], r.pts[i + 1]);
      if (p.d * q.d > 0 || Math.abs(q.d - p.d) < 1e-6) continue;
      const l = p.l + ((q.l - p.l) * -p.d) / (q.d - p.d), side = l < 0 ? 'left' : 'right', far = Math.abs(l) + (r.width || 2) / 2 - half;
      if (Math.abs(l) > half - 1 && far > 0.3 && far < 4.2) out[side] = Math.max(out[side], far);
    }
  }
  return out;
}

/**
 * What stands at a crossing. barrier: 'full' (the whole road shut: four booms where it has two lanes, else one a side), 'half'
 * or null; lights: the flashing triangle; saltire: 'over' (above the triangle, where no boom comes down: SSV 3.22, 3.24) or
 * 'alone' on its post. The paths in the stations, where a train may stand in the way of the view, flash; the paths and
 * farm tracks out in the meadows, with the line in full view, have the saltire alone.
 */
export function crossingKind(c, stations = DAVOS_DATA?.stations || []) {
  const barrier = c.barrier === 'no' || !c.barrier ? null : c.barrier === 'half' ? 'half' : 'full';
  const station = c.foot && !barrier && stations.some((s) => Math.hypot(s.x - c.x, s.z - c.z) < 80);
  return { barrier, station, lights: !!barrier || (!!c.light && station), saltire: barrier ? null : station && c.light ? 'over' : 'alone', two: c.width >= 5 };
}

let cells = null;
const CELL = 64;
function roadCrossingsNear(x, z) {
  if (!cells) {
    cells = new Map();
    for (const c of crossingSites()) {
      if (c.foot) continue;
      const f = crossingFrame(c), s = { ...f, tracks: crossingTrackList(c).map((t) => t.t), reach: c.width / 2 + 5 };
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const k = `${Math.floor(c.x / CELL) + i},${Math.floor(c.z / CELL) + j}`;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(s);
      }
    }
  }
  return cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`);
}
/** Whether (x, z) lies on the rails of a road crossing: no kerb stands there */
export function onCrossingRails(x, z) {
  for (const s of roadCrossingsNear(x, z) || []) {
    const { d, l } = s.of(x, z);
    if (Math.abs(l) < s.reach && s.tracks.some((t) => Math.abs(d - t) < KERB_GAP)) return true;
  }
  return false;
}
/** The parts [t0, t1] of a kerb's run from a to b (0 .. 1) that stay off the rails of the road crossings */
export function offTheRails(a, b, [start, end]) {
  const at = (t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }), p = at(start), q = at(end), len = Math.hypot(q.x - p.x, q.z - p.z);
  const near = new Set();
  for (let s = 0; s <= len; s += Math.min(CELL / 2, Math.max(len, 1))) { const o = at(start + (end - start) * (s / (len || 1))); for (const c of roadCrossingsNear(o.x, o.z) || []) near.add(c); }
  let runs = [[start, end]];
  for (const s of near) {
    const A = s.of(p.x, p.z), B = s.of(q.x, q.z), dd = B.d - A.d, dl = B.l - A.l;
    for (const t of s.tracks) {
      // the share of the run within KERB_GAP of the track, and within reach of the road
      const span = (from, by, lo, hi) => (Math.abs(by) < 1e-6 ? (from > lo && from < hi ? [0, 1] : [1, 0]) : [(lo - from) / by, (hi - from) / by].sort((u, v) => u - v));
      const [a0, a1] = span(A.d, dd, t - KERB_GAP, t + KERB_GAP), [b0, b1] = span(A.l, dl, -s.reach, s.reach);
      const lo = start + (end - start) * Math.max(a0, b0, 0), hi = start + (end - start) * Math.min(a1, b1, 1);
      if (hi <= lo) continue;
      runs = runs.flatMap(([u, v]) => (hi <= u || lo >= v ? [[u, v]] : [[u, lo], [hi, v]].filter(([m, n]) => (n - m) * len / (end - start || 1) > 0.15)));
    }
  }
  return runs;
}

// --- The signs on the road ahead ------------------------------------------------------------------------------------------------
// SSV 1.15 "Schranken" (a fence in the red triangle) on the roads that lead to a crossing with booms, 1.16 "Bahnübergang ohne
// Schranken" (an engine) to one without, 50 m before it in the town; out of the town, on the roads of some rank that run up long enough, 240 m
// ahead with the first of the three distance beacons (1.17: three, two, one red stripe) below it, the others 80 m apart.
const AHEAD = 50, LEAST = 24, BEACONS = [240, 160, 80];
/** The points { x, z, dx, dz (towards the crossing), width, walk (the sidewalk at the right) } `back` metres before a crossing on the
 *  approach from side `side` (-1: the traffic heads the crossing's way), along the road and the ways of its name; null past its end */
function approachPoint(c, side, back, roads) {
  const found = crossingRoad(c, roads);
  if (!found) return null;
  // (dir: which way along the points one walks away from the crossing)
  let { road, i } = found, dir = found.turn * side, x = c.x, z = c.z, left = back, k = dir > 0 ? i : i - 2;
  for (let hop = 0; hop < 400; hop++) {
    if (k < 0 || k >= road.pts.length) {
      const [ex, ez] = dir > 0 ? road.pts.slice(-2) : road.pts, next = roads.find((r) => r !== road && r.name === road.name && r.name && !r.bridge && !r.tunnel
        && (Math.hypot(r.pts[0] - ex, r.pts[1] - ez) < 0.3 || Math.hypot(r.pts.at(-2) - ex, r.pts.at(-1) - ez) < 0.3));
      if (!next) return null;
      road = next; dir = Math.hypot(road.pts[0] - ex, road.pts[1] - ez) < 0.3 ? 1 : -1; k = dir > 0 ? 2 : road.pts.length - 4;
      continue;
    }
    const px = road.pts[k], pz = road.pts[k + 1], L = Math.hypot(px - x, pz - z);
    if (L >= left && L > 1e-6) {
      const ux = (px - x) / L, uz = (pz - z) / L, [a = 0, b = 0] = road.sidewalk || [];
      // (the traffic comes the other way: against the points when dir > 0, so its right is the way's left)
      return { x: x + ux * left, z: z + uz * left, dx: -ux, dz: -uz, width: road.width || 6, walk: dir > 0 ? a : b, road };
    }
    left -= L; x = px; z = pz; k += dir * 2;
  }
  return null;
}
/** The posts of those signs, as js/traffic-signs-data.js lists its own */
export function crossingSigns(others = [], roads = DAVOS_DATA?.roads || []) {
  const out = [];
  for (const c of crossingSites()) {
    if (c.foot || c.kind === 'service') continue;
    const plate = crossingKind(c).barrier ? 'railbarrier' : 'railopen';
    for (const side of [-1, 1]) {
      const post = (back, plates) => {
        for (const e of [0, 4, -4, 8, -8]) {
          const p = approachPoint(c, side, back + e, roads);
          if (!p) continue;
          const off = p.width / 2 + (p.walk ? p.walk + 0.25 : 0.55), x = p.x - p.dz * off, z = p.z + p.dx * off;
          if ([...others, ...out].some((s) => Math.hypot(s.x - x, s.z - z) < 6)) continue;
          out.push({ t: plates[0], x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, yaw: Math.round(Math.atan2(-p.dx, -p.dz) * 1000) / 1000, plates, src: 'rule', road: p.road.name || '' });
          return true;
        }
        return false;
      };
      const town = (DAVOS_DATA?.stations || []).some((s) => Math.hypot(s.x - c.x, s.z - c.z) < 420);
      const long = !town && /^(primary|secondary|tertiary)$/.test(c.kind) && approachPoint(c, side, BEACONS[0] + 10, roads);
      if (long) BEACONS.forEach((back, k) => post(back, k ? [`beacon${3 - k}`] : [plate, 'beacon3']));
      else for (const back of [AHEAD, 36, LEAST]) if (approachPoint(c, side, back + 8, roads) && post(back, [plate])) break;
    }
  }
  return out;
}
