// js/rail-overhead.js — the RhB's overhead line, 11 kV 16.7 Hz: its masts and gantries stand where the laser survey saw them
// (js/rail-masts-data.js, tools/build-rail-masts.mjs): every 60 m on the straight, every 17 – 20 m in the tight curves, across all
// tracks in the stations. Where the survey has none (a tile without points, a mast it missed) one is put in by the same rule. What
// they look like is after photographs from Davos: rolled steel on a concrete foot, an arm of tube with its strut, both on brown
// insulators, under it the registration arm that holds the contact wire over the track; a lattice beam between the posts of a
// gantry with a cross wire below it; on top the cross arm with the two feeder lines.
//
// The contact wire runs straight from support to support, so it lies over the track only if the supports follow the curves: they
// hold it up to OFFSET m to the outside, and no span leaves the track's middle by more than ASIDE (tests/rhb-overhead-line.test.mjs).
// It keeps its height over the rails; the catenary wire sags between the supports and carries it on droppers.

import * as THREE from 'three/webgpu';
import { DAVOS_DATA } from './davos-geodata.js';
import { inMap } from './davos-frame.js';
import { LEVEL_CROSSINGS } from './level-crossings-data.js';
import { RAIL_SUPPORTS } from './rail-masts-data.js';
import { railSurfaceHeight, groundHeight, deckHeight } from './terrain.js';
import { SEEHORN_GALLERY } from './tunnel-profile.js';
import { VIADUCT_WAYS } from './wiesener-viadukt-data.js';
import { cullBetween, cullInstanced } from './scene-culling.js';
import { QUALITY } from './quality.js';

export const CONTACT_WIRE = 4.95, RAIL_TOP = 0.11, ASIDE = 0.5;
const OFFSET = 0.4, ZIGZAG = 0.2, LONGEST = 68, BEAM = 8.2, MAST_OFFSET = 2.6, POST_TOP = 10, DROPPER = 7.5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// --- The tracks, way after way joined to long lines ---------------------------------------------------------------------------------
function trackChains() {
  const open = DAVOS_DATA.railways.filter((r) => r.kind === 'narrow_gauge' && !r.tunnel && r.pts.length >= 4).map((r) => ({ parts: [{ r, back: false }] }));
  const end = (c, last) => {
    const { r, back } = c.parts[last ? c.parts.length - 1 : 0], n = r.pts.length, atEnd = last !== back, k = atEnd ? n - 2 : 0, q = atEnd ? n - 4 : 2, dx = r.pts[k] - r.pts[q], dz = r.pts[k + 1] - r.pts[q + 1], d = Math.hypot(dx, dz) || 1;
    return { x: r.pts[k], z: r.pts[k + 1], dx: dx / d, dz: dz / d }; // (outwards)
  };
  const turned = (c) => ({ parts: c.parts.slice().reverse().map(({ r, back }) => ({ r, back: !back })) });
  const ends = open.map((c) => [end(c, true), end(c, false)]), SIDES = [0, 1];
  for (;;) { // the straightest joint first: at a switch the through track runs on
    let best = null;
    for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length; j++) for (const ka of SIDES) for (const kb of SIDES) {
      const p = ends[i][ka], q = ends[j][kb], a = !ka, b = !kb;
      if (Math.abs(p.x - q.x) > 0.6 || Math.abs(p.z - q.z) > 0.6) continue;
      const straight = -(p.dx * q.dx + p.dz * q.dz);
      if (straight > 0.9 && (!best || straight > best.straight)) best = { i, j, a, b, straight };
    }
    if (!best) break;
    const first = best.a ? open[best.i] : turned(open[best.i]), then = best.b ? turned(open[best.j]) : open[best.j];
    open[best.i] = { parts: [...first.parts, ...then.parts] };
    open.splice(best.j, 1); ends.splice(best.j, 1);
    ends[best.i] = [end(open[best.i], true), end(open[best.i], false)];
  }
  return open.map(({ parts }) => {
    const pts = [], cum = [], ways = [];
    for (const { r, back } of parts) {
      const from = cum.length ? cum[cum.length - 1] : 0, n = r.pts.length / 2;
      let s = from;
      for (let k = 0; k < n; k++) {
        const i = (back ? n - 1 - k : k) * 2, p = { x: r.pts[i], z: r.pts[i + 1] }, last = pts[pts.length - 1], d = last ? Math.hypot(p.x - last.x, p.z - last.z) : 0;
        if (last && d < 0.6 && k === 0) continue;
        s += d; pts.push(p); cum.push(s);
      }
      ways.push({ r, from, to: s });
    }
    return { pts, cum, ways, len: cum[cum.length - 1] };
  }).filter((c) => c.pts.length > 1);
}
function pointOn({ pts, cum }, s) {
  let lo = 1, hi = cum.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < s) lo = mid + 1; else hi = mid; }
  const a = pts[lo - 1], b = pts[lo], seg = cum[lo] - cum[lo - 1] || 1e-6, t = clamp((s - cum[lo - 1]) / seg, 0, 1);
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / seg, dz: (b.z - a.z) / seg };
}
/** The ground or the deck at (x, z), whichever lies at the level `y` of the track there */
const levelAt = (x, z, y) => { const d = deckHeight(x, z), g = groundHeight(x, z); return d === d && Math.abs(d - y) <= Math.abs(g - y) ? d : g; };
const twoLevels = (p) => deckHeight(p.x, p.z) - groundHeight(p.x, p.z) >= 2;
/**
 * The rails' top `s` metres along a chain. Where a deck lies well above the ground the track may be on it (a way's end on the slab of
 * an underpass) or under it (a street's bridge over the line): the nearest place along the way without such a deck tells which
 */
function railTop(chain, s) {
  const p = pointOn(chain, s), way = chain.ways.find((w) => s <= w.to) || chain.ways[chain.ways.length - 1];
  if (way.r.bridge) { const d = deckHeight(p.x, p.z); return (d === d ? d : groundHeight(p.x, p.z)) + RAIL_TOP; }
  if (!twoLevels(p)) return railSurfaceHeight(p.x, p.z) + RAIL_TOP;
  for (let o = 1; o < way.to - way.from; o++) for (const t of [s - o, s + o]) {
    if (t < way.from || t > way.to) continue;
    const e = pointOn(chain, t);
    if (!twoLevels(e)) return levelAt(p.x, p.z, railSurfaceHeight(e.x, e.z)) + RAIL_TOP;
  }
  return railSurfaceHeight(p.x, p.z) + RAIL_TOP;
}

// --- Where it is held ----------------------------------------------------------------------------------------------------------------
/** How far the track leaves the straight line from s to t, to its left: [least, most] */
function bulge(chain, s, t) {
  const a = pointOn(chain, s), b = pointOn(chain, t), L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
  let lo = 0, hi = 0;
  for (let q = s + 1; q < t; q++) { const p = pointOn(chain, q), l = (p.x - a.x) * nx + (p.z - a.z) * nz; if (l < lo) lo = l; if (l > hi) hi = l; }
  return [lo, hi];
}
function clearOfCrossings(chain, s) {
  for (let pass = 0; pass < 3; pass++) {
    const p = pointOn(chain, s);
    let moved = false;
    for (const c of LEVEL_CROSSINGS?.crossings || []) {
      const vx = c.x - p.x, vz = c.z - p.z;
      if (Math.abs(vx) > 30 || Math.abs(vz) > 30 || Math.abs(vx * -p.dz + vz * p.dx) > 8) continue; // (another track's crossing)
      const d = vx * p.dx + vz * p.dz, sin = Math.max(0.35, Math.abs(p.dx * c.dz - p.dz * c.dx)), clear = (c.width / 2 + 1.5 + MAST_OFFSET * Math.sqrt(Math.max(0, 1 - sin * sin))) / sin;
      if (Math.abs(d) >= clear) continue;
      s = clamp(d > 0 ? s + d - clear : s + d + clear, 0, chain.len);
      moved = true;
    }
    if (!moved) break;
  }
  return s;
}

/** Is there a house or a carriageway at (x, z)? */
function builtOver(x, z) {
  for (const { ring } of DAVOS_DATA.buildings) {
    if (Math.abs(ring[0] - x) > 120 || Math.abs(ring[1] - z) > 120) continue;
    let inside = false;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      if ((ring[i + 1] > z) !== (ring[j + 1] > z) && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) inside = !inside;
      if (pieceAway(x, z, ring[j], ring[j + 1], ring[i], ring[i + 1]) < 0.5) return true;
    }
    if (inside) return true;
  }
  return onCarriageway(x, z);
}
let carriageways = null; // (the roads asked about, each with its box: every mast asks for a few places, along two thousand roads)
function onCarriageway(x, z, clear = 0.3) {
  carriageways ??= DAVOS_DATA.roads.filter(({ kind, tunnel, bridge }) => !(tunnel || bridge || /foot|path|steps|track|cycle/.test(kind))).map(({ pts, width }) => {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (let k = 0; k < pts.length; k += 2) { b[0] = Math.min(b[0], pts[k]); b[1] = Math.min(b[1], pts[k + 1]); b[2] = Math.max(b[2], pts[k]); b[3] = Math.max(b[3], pts[k + 1]); }
    return { pts, width, b };
  });
  return carriageways.some(({ pts, width, b }) => {
    const reach = (width || 5) / 2 + clear;
    if (b[0] > x + reach || b[2] < x - reach || b[1] > z + reach || b[3] < z - reach) return false;
    for (let k = 2; k < pts.length; k += 2) {
      const ax = pts[k - 2], az = pts[k - 1], bx = pts[k], bz = pts[k + 1];
      if ((ax > x + reach && bx > x + reach) || (ax < x - reach && bx < x - reach) || (az > z + reach && bz > z + reach) || (az < z - reach && bz < z - reach)) continue;
      if (pieceAway(x, z, ax, az, bx, bz) < reach) return true;
    }
    return false;
  });
}
function pieceAway(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
}

/**
 * The overhead line: { masts: [{ x, z, base, top, feeder, ux, uz }], beams: [{ ax, az, bx, bz, y, kind }], holds: [{ x, z, y (the rails'), beam, mast, … }]
 * (where a wire is held), spans: [{ chain, s, t, a, b }], wires, feeders (line segments' coordinates) }
 */
export function overheadLinePlan() {
  const chains = trackChains(), onMap = (p) => inMap(p.x, p.z);
  const gallery = DAVOS_DATA.railways.find((r) => r.id === SEEHORN_GALLERY)?.pts, portals = gallery ? [gallery.slice(0, 2), gallery.slice(-2)] : [];
  const masts = [], beams = [], holds = [], spans = [], wires = [], feeders = [];
  // (beside a viaduct's track, over the valley: on its pier's head, just under the deck)
  const addMast = (x, z, y, top, feeder, ux, uz) => { const l = levelAt(x, z, y), m = { x, z, rail: y, base: y - l > 3 ? y - 0.75 : l, top, feeder, ux, uz }; masts.push(m); return m; };
  const trackAside = (x, z, own) => { // m to the nearest other track
    let d = Infinity;
    for (const c of chains) if (c !== own) for (let i = 1; i < c.pts.length; i++) {
      const a = c.pts[i - 1], b = c.pts[i];
      if (Math.min(a.x, b.x) > x + 9 || Math.max(a.x, b.x) < x - 9 || Math.min(a.z, b.z) > z + 9 || Math.max(a.z, b.z) < z - 9) continue;
      const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      d = Math.min(d, Math.hypot(a.x + dx * t - x, a.z + dz * t - z));
    }
    return d;
  };

  // The surveyed supports: every track a beam reaches is held by it
  const on = new Map(chains.map((c) => [c, []]));
  for (const [ax, az, bx, bz, h, posts] of RAIL_SUPPORTS) {
    const L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L, met = [];
    for (const c of chains) for (let i = 1; i < c.pts.length; i++) {
      const p = c.pts[i - 1], q = c.pts[i], dx = q.x - p.x, dz = q.z - p.z, det = ux * dz - uz * dx, seg = Math.hypot(dx, dz);
      if (Math.abs(det) < seg * 0.6) continue;
      const l = ((p.x - ax) * dz - (p.z - az) * dx) / det, t = ((p.x - ax) * uz - (p.z - az) * ux) / det;
      if (l > -1.3 && l < L + 1.3 && t >= 0 && t <= 1 && !met.some((m) => m.c === c)) met.push({ c, l, s: c.cum[i - 1] + t * seg });
    }
    if (!met.length) continue;
    const y = railTop(met[0].c, met[0].s), ls = met.map((m) => m.l), at = (l) => [ax + ux * l, az + uz * l];
    const own = posts.map(([x, z, top, feeder]) => ({ l: (x - ax) * ux + (z - az) * uz, top: feeder ? clamp(top, h + 1.2, 11.2) : clamp(top, h + 0.25, h + 0.9), feeder: !!feeder }))
      .filter((p) => met.every((m) => Math.abs(m.l - p.l) > 1.45)).sort((p, q) => p.l - q.l); // (never in a track)
    if (!own.length) continue;
    for (const p of own) { // (the street is drawn a little wider than it is there: the post at its edge, not in it)
      const l = ls.reduce((n, q) => (Math.abs(q - p.l) < Math.abs(n - p.l) ? q : n)), way = Math.sign(l - p.l);
      if (onCarriageway(...at(p.l), 0.1)) for (let o = 0.1; o <= 1.6 && Math.abs(l - p.l) - o > 1.6; o += 0.1) if (!onCarriageway(...at(p.l + way * o), 0.1)) { p.l += way * o; break; }
    }
    const from = Math.min(0, ...ls.map((l) => l - 0.45), own[0].l), to = Math.max(L, ...ls.map((l) => l + 0.45), own[own.length - 1].l), made = own.map((p) => addMast(...at(p.l), y, p.top, p.feeder, ux, uz));
    const beam = { y: y + h, rail: y, ux, uz, masts: made, parts: [], surveyed: true };
    beams.push(beam);
    own.forEach((p, i) => { if (i) beam.parts.push({ kind: 'lattice', from: at(own[i - 1].l), to: at(p.l), tracks: ls.filter((l) => l > own[i - 1].l && l < p.l).map(at) }); });
    for (const [m, l, e, way] of [[made[0], own[0].l, from, -1], [made[made.length - 1], own[own.length - 1].l, to, 1]]) {
      const tracks = ls.filter((q) => (q - l) * way > 0);
      if (tracks.length) beam.parts.push({ kind: 'arm', from: at(l), to: at(way < 0 ? Math.max(e, Math.min(...tracks) - 1.2) : Math.min(e, Math.max(...tracks) + 1.2)), mast: m, tracks: tracks.map(at) });
    }
    for (const m of met) on.get(m.c).push({ s: m.s, beam, h });
  }
  // (a post whose neighbours on both sides carry the feeders carries them too: the survey saw few points of it)
  for (const list of on.values()) {
    list.sort((a, b) => a.s - b.s);
    const has = (k) => list[k]?.beam.masts.some((m) => m.feeder);
    const fill = list.map((_, k) => !has(k) && (has(k - 1) || has(k - 2)) && (has(k + 1) || has(k + 2)));
    fill.forEach((f, k) => { if (f) { const { beam, h } = list[k], m = beam.masts[beam.masts.length - 1]; m.feeder = true; m.top = Math.max(m.top, h + 1.6); } });
  }

  for (const c of chains) {
    const list = [];
    for (const q of on.get(c)) if (!list.length || q.s - list[list.length - 1].s > 2.5) list.push(q);
    // What the survey left open: a span too long, or one that would leave the track, is divided
    const put = (s, by) => {
      s = clearOfCrossings(c, s);
      const p = pointOn(c, s), y = railTop(c, s), nx = -p.dz, nz = p.dx, way = c.ways.find((w) => s <= w.to) || c.ways[0];
      if (portals.some(([gx, gz]) => Math.hypot(p.x - gx, p.z - gz) < 3)) return null; // (in the Seehorn gallery's portals the wire hangs from its slab)
      // on the neighbours' side, and not on another track; on the Wiesener Viadukt by the north railing: the walkway runs along the south side
      const last = by?.beam.masts[0], lean = VIADUCT_WAYS.has(way.r.id) ? -Math.sign((way.r.pts[way.r.pts.length - 2] - way.r.pts[0]) * p.dx + (way.r.pts[way.r.pts.length - 1] - way.r.pts[1]) * p.dz) : last ? Math.sign((last.x - by.x) * nx + (last.z - by.z) * nz) || 1 : 1;
      const places = [lean * MAST_OFFSET, -lean * MAST_OFFSET, lean * 3.4, -lean * 3.4, lean * 5.5, -lean * 5.5, lean * 7.5, -lean * 7.5]
        .filter((q) => trackAside(p.x + nx * q, p.z + nz * q, c) > 1.9 && !masts.some((m) => Math.hypot(m.x - p.x - nx * q, m.z - p.z - nz * q) < 2));
      const l = places.find((q) => !builtOver(p.x + nx * q, p.z + nz * q)) ?? places[0] ?? null;
      if (l === null) return null;
      const feeder = !!by && by.beam.masts.some((m) => m.feeder), side = Math.sign(l), m = addMast(p.x + nx * l, p.z + nz * l, y, feeder ? POST_TOP : BEAM + 0.5, feeder, -nx * side, -nz * side);
      const beam = { y: y + BEAM, rail: y, ux: -nx * side, uz: -nz * side, masts: [m], parts: [{ kind: 'arm', from: [m.x, m.z], to: [p.x - nx * side * 0.5, p.z - nz * side * 0.5], mast: m, tracks: [[p.x, p.z]] }], surveyed: false };
      beams.push(beam);
      return { s, beam, h: BEAM };
    };
    const place = (q) => { const p = pointOn(c, q.s); q.x = p.x; q.z = p.z; return q; };
    list.forEach(place);
    const ends = [{ s: 0, bare: true }, { s: c.len, bare: true }], all = [], divide = (a, b, depth = 0) => {
      const [lo, hi] = bulge(c, a.s, b.s);
      if (b.s - a.s < 9 || depth > 6 || (b.s - a.s <= LONGEST && hi - lo <= (a.bare || b.bare ? 0.45 : 0.7))) return [];
      const n = Math.max(2, Math.ceil((b.s - a.s) / LONGEST)), by = [a, b].find((q) => q.beam), made = [];
      let from = a;
      for (let k = 1; k <= n; k++) {
        const to = k === n ? b : onMap(pointOn(c, a.s + ((b.s - a.s) * k) / n)) ? put(a.s + ((b.s - a.s) * k) / n, by) : null;
        if (!to) continue;
        if (to !== b) place(to);
        if (to.s - from.s > 2) { made.push(...(n > 2 || from !== a || to !== b ? divide(from, to, depth + 1) : [])); if (to !== b) made.push(to); from = to; }
      }
      return made;
    };
    const fixed = [...(list[0]?.s > 2 || !list.length ? [ends[0]] : []), ...list, ...(!list.length || c.len - list[list.length - 1].s > 2 ? [ends[1]] : [])];
    fixed.forEach((q, i) => { if (i) all.push(...divide(fixed[i - 1], q)); all.push(q); });
    all.sort((a, b) => a.s - b.s);

    // Held to the outside of a curve, by turns left and right on the straight
    const bow = all.map((q, i) => { if (!i) return 0; const [lo, hi] = bulge(c, all[i - 1].s, q.s); return Math.abs(lo) > hi ? lo : hi; });
    all.forEach((q, i) => {
      const f = ((bow[i] || 0) + (bow[i + 1] || 0)) / (i && i < all.length - 1 ? 2 : 1);
      q.off = q.bare ? 0 : clamp(Math.abs(f) > 0.16 ? f / 2 : i % 2 ? ZIGZAG : -ZIGZAG, -OFFSET, OFFSET);
    });
    // (where the curve changes within a span or beside it: shifted until the wire lies in the track's middle on the whole)
    for (let pass = 0; pass < 12; pass++) for (let i = 1; i < all.length; i++) {
      const a = all[i - 1], b = all[i], p = pointOn(c, a.s), q = pointOn(c, b.s), ax = p.x - p.dz * a.off, az = p.z + p.dx * a.off, ex = q.x - q.dz * b.off - ax, ez = q.z + q.dx * b.off - az, L = Math.hypot(ex, ez) || 1;
      let lo = 0, hi = 0;
      for (let s = a.s; s <= b.s; s++) { const e = pointOn(c, s), l = ((e.z - az) * ex - (e.x - ax) * ez) / L; lo = Math.min(lo, l); hi = Math.max(hi, l); }
      if (Math.max(-lo, hi) < 0.36) continue;
      for (const e of [a, b]) if (!e.bare) e.off = clamp(e.off + (lo + hi) * 0.3, -OFFSET, OFFSET);
    }
    all.forEach((q) => {
      const p = pointOn(c, q.s);
      q.y = railTop(c, q.s);
      q.x = p.x - p.dz * q.off; q.z = p.z + p.dx * q.off; q.inside = onMap(p); q.dx = p.dx; q.dz = p.dz;
      q.sling = q.bare ? q.y + CONTACT_WIRE + 1.1 : q.beam.y - 0.5;
      if (q.beam && q.inside) holds.push(q);
    });
    for (let i = 1; i < all.length; i++) {
      const a = all[i - 1], b = all[i], L = b.s - a.s;
      if (!a.inside || !b.inside || L < 0.5) continue;
      spans.push({ chain: c, a, b });
      // The contact wire at the rails' height, smoothed; the catenary wire above it, sagging; under a street's bridge both close together
      const n = Math.max(2, Math.round(L / DROPPER)), sag = 1.75 * (L / 60) ** 2, line = [];
      for (let k = 0; k <= n; k++) {
        const t = k / n, s = a.s + L * t, p = pointOn(c, s), low = k && k < n && deckHeight(p.x, p.z) > groundHeight(p.x, p.z) + 2 && deckHeight(p.x, p.z) - railTop(c, s) > 2;
        const even = k && k < n ? (railTop(c, Math.max(a.s, s - 4)) + railTop(c, s) + railTop(c, Math.min(b.s, s + 4))) / 3 : railTop(c, s), y = even + CONTACT_WIRE;
        line.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y, up: low ? y + 0.12 : Math.max(y + 0.35, a.sling + (b.sling - a.sling) * t - sag * 4 * t * (1 - t)) });
      }
      line.forEach((q, k) => {
        if (k) { const p = line[k - 1]; wires.push(p.x, p.y, p.z, q.x, q.y, q.z, p.x, p.up, p.z, q.x, q.up, q.z); }
        if (k && k < n) wires.push(q.x, q.y, q.z, q.x, q.up, q.z);
      });
    }
  }

  // The feeder lines from cross arm to cross arm
  const done = new Set(), order = new Map(masts.map((m, i) => [m, i])), posts = masts.filter((m) => m.feeder);
  for (const c of chains) {
    const here = new Set(on.get(c)); for (const s of spans) if (s.chain === c) here.add(s.a).add(s.b);
    const own = holds.filter((q) => here.has(q)).sort((a, b) => a.s - b.s).map((q) => q.beam.masts.find((m) => m.feeder)).filter((m, i, l) => m && l.indexOf(m) === i);
    for (let i = 1; i < own.length; i++) {
      const a = own[i - 1], b = own[i], L = Math.hypot(b.x - a.x, b.z - a.z), id = [order.get(a), order.get(b)].sort().join();
      if (L > 75 || done.has(id)) continue;
      // (not past a post between them: another track's neighbours)
      if (posts.some((p) => p !== a && p !== b && ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / L > 2 && ((p.x - b.x) * (a.x - b.x) + (p.z - b.z) * (a.z - b.z)) / L > 2 && Math.abs((p.x - a.x) * (b.z - a.z) - (p.z - a.z) * (b.x - a.x)) / L < 6)) continue;
      done.add(id);
      const same = a.ux * b.ux + a.uz * b.uz >= 0 ? 1 : -1, n = QUALITY.simpleMaterials ? 3 : 6, sag = 1.1 * (L / 60) ** 2;
      for (const side of [-0.55, 0.55]) {
        const p = [a.x + a.ux * side, a.rail + a.top - 0.5, a.z + a.uz * side], q = [b.x + b.ux * side * same, b.rail + b.top - 0.5, b.z + b.uz * side * same], at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
        for (let k = 1; k <= n; k++) feeders.push(...at((k - 1) / n), ...at(k / n));
      }
    }
  }
  return { masts, beams, holds, spans, wires, feeders };
}

// --- What is built -------------------------------------------------------------------------------------------------------------------
const STEEL = [0.3, 0.315, 0.325], TUBE = [0.42, 0.435, 0.44], CERAMIC = [0.085, 0.04, 0.028], CONCRETE = [0.34, 0.33, 0.3], PLATE = [0.72, 0.72, 0.68];
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** Instances of a unit shape along +y from 0 to 1, laid from point to point */
class Bars {
  constructor() { this.m = []; this.c = []; }
  /** from a to b, `w` wide (towards `side`, level), `d` deep */
  add(a, b, w, d, colour, side = null) {
    Y.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const L = Y.length();
    if (L < 1e-3) return this;
    Y.divideScalar(L);
    if (side) X.set(side[0], 0, side[1]); else X.crossVectors(Y, Math.abs(Y.y) > 0.95 ? X.set(1, 0, 0).clone() : UP);
    X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y);
    this.m.push(new THREE.Matrix4().makeBasis(X.clone().multiplyScalar(w), Y.clone().multiplyScalar(L), Z.clone().multiplyScalar(d)).setPosition(P.set(...a)));
    this.c.push(colour);
    return this;
  }
  mesh(geometry, material, name) {
    const mesh = new THREE.InstancedMesh(geometry, material, this.m.length), c = new THREE.Color();
    this.m.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setRGB(...this.c[i])); });
    mesh.name = name; mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}
/** An insulator: sheds on a rod, 1 m long and 1 m wide */
function shedGeometry() {
  const g = [], n = 4;
  g.push([0.3, 0]);
  for (let k = 0; k < n; k++) { const y = (k + 0.2) / n; g.push([0.3, y], [1, y + 0.05], [0.3, y + 0.6 / n]); }
  g.push([0.3, 1]);
  return new THREE.LatheGeometry(g.map(([r, y]) => new THREE.Vector2(r / 2, y)), 7);
}

/** Builds the overhead line into `group` (world heights, already in the scene) */
export function buildOverheadLine(group) {
  const { masts, beams, holds, wires, feeders } = overheadLinePlan();
  if (!masts.length) return;
  const frame = new Bars(), tubes = new Bars(), fine = new Bars(), rods = new Bars(), sheds = new Bars(), cross = [];
  for (const m of masts) {
    const { x, z, ux, uz, base, rail } = m, top = rail + m.top, side = [ux, uz], at = (o, y) => [x + ux * o, y, z + uz * o], deep = m.top > 9.3 ? 0.24 : 0.2;
    // rolled steel: the flanges face the track, the web between them
    for (const s of [-1, 1]) frame.add(at((s * deep) / 2, base - 0.3), at((s * deep) / 2, top), 0.022, 0.2, STEEL, side);
    frame.add(at(0, base - 0.3), at(0, top), deep, 0.014, STEEL, side);
    fine.add(at(0, base - 0.5), at(0, base + 0.16), 0.62, 0.62, CONCRETE, side);
    fine.add(at(-deep / 2 - 0.02, rail + 2.05), at(-deep / 2 - 0.02, rail + 2.3), 0.012, 0.26, PLATE, side).add(at(deep / 2 + 0.02, rail + 2.05), at(deep / 2 + 0.02, rail + 2.3), 0.012, 0.26, PLATE, side);
    if (m.feeder) {
      fine.add(at(-0.66, top - 0.08), at(0.66, top - 0.08), 0.07, 0.07, STEEL);
      for (const s of [-0.55, 0.55]) sheds.add(at(s, top - 0.5), at(s, top - 0.12), 0.13, 0.13, CERAMIC);
    }
  }
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], up = ([x, z], y) => [x, y, z];
  for (const b of beams) {
    const held = b.rail + CONTACT_WIRE;
    for (const part of b.parts) {
      const { from, to, kind } = part, L = Math.hypot(to[0] - from[0], to[1] - from[1]), on = (m) => mix(from, to, clamp(m / L, 0, 1));
      if (kind === 'lattice') {
        // two chords and the zigzag between them
        for (const o of [-0.24, 0.24]) frame.add(up(from, b.y + o), up(to, b.y + o), 0.09, 0.07, STEEL);
        const n = Math.max(2, Math.round(L / 0.95));
        for (let k = 0; k < n; k++) fine.add(up(mix(from, to, k / n), b.y + (k % 2 ? 0.22 : -0.22)), up(mix(from, to, (k + 1) / n), b.y + (k % 2 ? -0.22 : 0.22)), 0.05, 0.03, STEEL);
      } else if (L < 5) {
        // the arm: the tube, its strut below, each on an insulator at the post
        tubes.add(up(on(0.72), b.y), up(to, b.y), 0.075, 0.075, TUBE);
        fine.add(up(on(0.1), b.y), up(on(0.34), b.y), 0.05, 0.05, STEEL);
        sheds.add(up(on(0.32), b.y), up(on(0.74), b.y), 0.14, 0.14, CERAMIC);
        const foot = b.y - Math.min(1.25, L * 0.42), reach = L * 0.68, rise = (m) => foot + ((b.y - foot) * m) / reach;
        sheds.add(up(on(0.1), foot), up(on(0.5), rise(0.45)), 0.13, 0.13, CERAMIC);
        rods.add(up(on(0.48), rise(0.45)), up(on(reach), b.y - 0.03), 0.05, 0.05, TUBE);
      } else {
        // a long arm over two tracks hangs by a stay from the post's top
        sheds.add(up(on(0.12), b.y), up(on(0.56), b.y), 0.15, 0.15, CERAMIC);
        tubes.add(up(on(0.54), b.y), up(to, b.y), 0.1, 0.1, TUBE);
        const top = Math.max(b.y + 0.7, Math.min(part.mast.rail + part.mast.top - 0.15, b.y + 1.7));
        if (part.mast.rail + part.mast.top < top) frame.add(up(from, b.y), up(from, top + 0.1), 0.12, 0.12, STEEL);
        rods.add(up(on(0.1), top), up(on(L * 0.8), b.y + 0.05), 0.035, 0.035, TUBE);
      }
      // Over several tracks a cross wire holds the contact wires, on insulators at its ends
      if (kind === 'lattice' ? part.tracks.length : L >= 5) {
        const y = held + 0.42, e = kind === 'lattice' ? L - 0.6 : L - 0.2;
        cross.push(...up(on(0.1), y), ...up(on(kind === 'lattice' ? L : e), y));
        sheds.add(up(on(0.35), y), up(on(0.75), y), 0.11, 0.11, CERAMIC);
        if (kind === 'lattice') sheds.add(up(on(L - 0.75), y), up(on(L - 0.35), y), 0.11, 0.11, CERAMIC);
        else rods.add(up(on(e), y), up(on(e), b.y), 0.03, 0.03, TUBE);
        part.crossed = true;
      }
    }
  }
  for (const q of holds) {
    const wire = q.y + CONTACT_WIRE, { beam } = q, part = beam.parts.find((p) => p.tracks.some((t) => Math.hypot(t[0] - q.x, t[1] - q.z) < 0.9)) || beam.parts[0];
    if (!part) continue;
    // the catenary wire hangs under the tube or the beam
    const under = part.kind === 'lattice' ? beam.y - 0.24 : beam.y - 0.03;
    if (under - q.sling > 0.3) sheds.add([q.x, q.sling, q.z], [q.x, under, q.z], 0.12, 0.12, CERAMIC); else rods.add([q.x, q.sling, q.z], [q.x, under, q.z], 0.03, 0.03, TUBE);
    const dx = part.from[0] - q.x, dz = part.from[1] - q.z, d = Math.hypot(dx, dz) || 1, to = (m, y) => [q.x + (dx / d) * m, y, q.z + (dz / d) * m];
    if (part.crossed) { rods.add(to(0, wire + 0.02), to(0.85, wire + 0.4), 0.028, 0.028, TUBE); continue; }
    // the registration arm from the post, and the light steady arm that holds the wire from it
    const y = wire + 0.38, pull = Math.min(0.95, d * 0.35);
    sheds.add(to(d - 0.12, y), to(d - 0.52, y), 0.12, 0.12, CERAMIC);
    rods.add(to(d - 0.5, y), to(-0.3, y + 0.05), 0.045, 0.045, TUBE).add(to(pull, y), to(0, wire + 0.02), 0.026, 0.026, TUBE);
  }

  const steel = new THREE.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.25 });
  steel.name = 'RhB masts';
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true).translate(0, 0.5, 0);
  // (the small parts only where they are more than a pixel)
  for (const [bars, shape, name, reach] of [[frame, box, 'RhB masts', 2600], [tubes, tube, 'RhB mast arms', 900], [fine, box, 'RhB mast parts', 420], [rods, tube, 'RhB mast rods', 320], [sheds, shedGeometry(), 'RhB insulators', 260]]) {
    const mesh = bars.mesh(shape, steel, name);
    if (reach < 900) mesh.castShadow = name === 'RhB mast parts';
    group.add(mesh);
    cullInstanced(mesh, { cell: reach < 900 ? 260 : 600, maxDistance: reach });
  }
  // The wires, in squares the view culls (over the pistes and the road paint, as the ropeways' ropes: js/lift-lines.js)
  const material = new THREE.LineBasicNodeMaterial({ color: 0x2a2c2e }), cells = new Map(), all = [wires, feeders, cross];
  for (const list of all) for (let i = 0; i < list.length; i += 6) { const k = `${Math.floor(list[i] / 700)},${Math.floor(list[i + 2] / 700)}`; if (!cells.has(k)) cells.set(k, []); const c = cells.get(k); for (let j = 0; j < 6; j++) c.push(list[i + j]); }
  let first = null;
  for (const list of cells.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    g.computeBoundingSphere();
    const lines = new THREE.LineSegments(g, material);
    lines.name = 'RhB overhead wires'; lines.renderOrder = 2.8; lines.boundingSphere = g.boundingSphere;
    if (first) lines.userData.sharesPipelineWith = first; else first = lines;
    group.add(lines);
    cullBetween(lines, 0, 1500);
  }
  group.userData.overheadLine = { masts: masts.length, wireSegments: all.reduce((t, l) => t + l.length / 6, 0), bars: [frame, tubes, fine, rods, sheds].map((b) => b.m.length) };
}
