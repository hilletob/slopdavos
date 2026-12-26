// tools/underpass.mjs — the short road underpasses beneath the RhB (the Hofstrasse under the station yard of Davos
// Platz), shared by tools/build-davos-terrain.mjs and tools/build-davos-geodata.mjs.
// OSM maps them as a road in a tunnel, which the engine leaves out: the street simply ended at a bank in front of the
// tracks. An 8 m terrain grid can't hold a 6 m road beneath the ground either, so an underpass is built the other way
// round: the terrain tool cuts the road's trench through, and the geodata tool opens the road and carries what crosses
// above (the tracks, the Grischunaweg) over the cut on decks, under which js/city-grid.js lays the lid and the walls.
import { lonLatToWorld, WORLD_BOUNDS } from '../js/davos-frame.js';

const DRIVE = /^(primary|secondary|tertiary|residential|unclassified|living_street|service)(_link)?$/;
const MAX_LENGTH = 60; // (m) longer ones are real tunnels
// Checked by hand on the map: this only suits a level yard above the road, not a line on a hillside (the Landwasserstrasse
// or the Gründjistrasse further down the valley would need a look of their own).
const BUILT = new Set([75116483]); // the Hofstrasse in Davos Platz
const isOn = (v) => !!v && v !== 'no';
const world = (e) => e.geometry.map((p) => lonLatToWorld(p.lon, p.lat));
const crosses = (a, b, c, d) => {
  const den = (b.x - a.x) * (d.z - c.z) - (b.z - a.z) * (d.x - c.x);
  if (Math.abs(den) < 1e-9) return false;
  const t = ((c.x - a.x) * (d.z - c.z) - (c.z - a.z) * (d.x - c.x)) / den, u = ((c.x - a.x) * (b.z - a.z) - (c.z - a.z) * (b.x - a.x)) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
};

/** The drivable ways in a short tunnel crossing a metre-gauge track: { way, a, b, len, ux, uz, half } */
export function findUnderpasses(osm) {
  const ways = osm.elements.filter((e) => e.type === 'way' && e.geometry);
  const rails = ways.filter((e) => e.tags?.railway === 'narrow_gauge').map(world);
  const out = [];
  for (const way of ways) {
    const t = way.tags || {};
    if (!BUILT.has(way.id) || !DRIVE.test(t.highway || '') || !isOn(t.tunnel) || t.tunnel === 'building_passage' || t.access === 'private' || t.access === 'no') continue;
    const pts = world(way), a = pts[0], b = pts[pts.length - 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len > MAX_LENGTH || len < 1) continue;
    const [x0, z0, x1, z1] = WORLD_BOUNDS;
    if (a.x < x0 || a.x > x1 || a.z < z0 || a.z > z1) continue;
    if (!rails.some((r) => r.some((p, i) => i > 0 && pts.some((q, k) => k > 0 && crosses(r[i - 1], p, pts[k - 1], q))))) continue;
    out.push({ way, a, b, len, ux: (b.x - a.x) / len, uz: (b.z - a.z) / len, half: (parseFloat(t.width) || 6) / 2 });
  }
  return out;
}

/** The way that carries on from node `id` away from the underpass, as world points walking outward over `reach` m */
export function approachFrom(osm, underpass, id, reach) {
  let best = [];
  for (const e of osm.elements) {
    if (e.type !== 'way' || !e.geometry || e === underpass.way || !DRIVE.test(e.tags?.highway || '') || !e.nodes) continue;
    const at = e.nodes.indexOf(id);
    if (at < 0) continue;
    const pts = world(e);
    for (const walk of [pts.slice(at), pts.slice(0, at + 1).reverse()]) {
      const named = e.tags.name === underpass.way.tags.name;
      if (walk.length >= 2 && (named || !best.length) && (named || best.named === undefined)) { best = walk; best.named = named; if (named) break; }
    }
    if (best.named) break;
  }
  const out = best.length ? [best[0]] : [];
  let left = reach;
  for (let i = 1; i < best.length && left > 0; i++) {
    const p = best[i - 1], q = best[i], L = Math.hypot(q.x - p.x, q.z - p.z), f = Math.min(1, left / (L || 1));
    out.push({ x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f });
    left -= L;
  }
  return out;
}

// The lid's corner beside the carriageway (more than `v` m to its side, beyond `s` m along it) is left open: there a way goes down from
// the yard to the street outside, which would otherwise sink through the lid into the underpass (the Grischunaweg at the
// Hofstrasse, checked by hand)
const CORNER = { v: 4, s: 24 };
/** Marks the corner on each of the geodata's underpasses and bends the ways that go down through it: level on the lid, falling from its edge on */
export function openCorner(underpasses, roads) {
  const r1 = (v) => Math.round(v * 10) / 10;
  for (const u of underpasses) {
    const local = (x, z) => [(x - u.ax) * u.ux + (z - u.az) * u.uz, -(x - u.ax) * u.uz + (z - u.az) * u.ux];
    for (const r of roads) {
      if (!r.bridge || r.pts.length !== 4 || !r.ys || r.ys[0] !== u.y || r.ys[1] > u.y - 1) continue;
      const [, v0] = local(r.pts[0], r.pts[1]), [s1, v1] = local(r.pts[2], r.pts[3]), f = (CORNER.v - v0) / (v1 - v0);
      if (!(v0 < 0 && v1 > CORNER.v && s1 > CORNER.s)) continue;
      const [ax, az, bx, bz] = r.pts;
      r.pts = [ax, az, r1(ax + (bx - ax) * f), r1(az + (bz - az) * f), bx, bz]; r.ys = [r.ys[0], u.y, r.ys[1]];
      u.corner = CORNER;
    }
  }
}

// --- The streets under a rail bridge ------------------------------------------------------------------------------------
// The other way round from the above: OSM maps the track as the bridge (the RhB over the Mattastrasse in Davos Platz)
// and the street on the ground beneath it, untagged. The terrain tool laid the tracks' bed over the street (a level
// crossing on the deck's height); it leaves the street there at its surveyed level instead, cuts the abutments into the
// ground along it (tools/street-walls.mjs) and js/city-grid.js draws the deck over it (js/terrain.js OVERPASSES).
export const RAIL_OVERPASS = {
  CLEARANCE: 3, // (m) between the deck and the street under it: lower, a bridgehead meeting the street, not a span over it
  ALONG: 24, // (m) the street's stretch kept off the tracks' bed either side of the crossing
  // (the abutments, js/city-grid.js and the walls of tools/build-davos-terrain.mjs alike: their faces VERGE m beyond the
  // carriageway, along the street under the deck — DECK_HALF m either side of the track, measured across it — and the
  // ground over them levelled WING m on; js/city-grid.js stands their concrete under the deck only)
  DECK_HALF: 3, VERGE: 1.5, WING: 1,
  // (the levelled ground's depth back from the faces, the deck's slab: its underside that far under the deck)
  DEPTH: 4, SLAB: 0.8,
  // (the wing walls go on BANK m past the blocks, their crown falling with the embankment behind to END_H m over the
  // street, where they end blunt; round it all the ground falls BANK_SLOPE m a metre)
  BANK: 4.5, BANK_SLOPE: 1, END_H: 1,
  // (and short of another road's carriageway by ON_ROAD m)
  ON_ROAD: 1.5,
  // (past the walls' ends the ground beside the street PAST_V m behind their line lies at the street's level)
  PAST_V: 1,
  // (the ground beside the street smoothed out to SMOOTH m off the crossing, but not the track's bed, TRACK_HALF m either
  // side: a fine cell and a bit, so that every triangle under the ballast lies on the bed's level)
  SMOOTH: 20, TRACK_HALF: 4.5,
  // (the streets meeting it close by — a junction where it lies at its surveyed level — ease down to it along themselves
  // over JOIN m, else held there alone they dip into a pit: at these streets' underpasses only (OSM way ids: the
  // Rotschstrasse, met by the Landwasserstrasse); the others' junctions lie on their laid profile. Not the
  // Monsteinerstrasse: the Hauptstrasse meeting it runs along the foot of the railway's embankment, and lowered to its
  // surveyed level the bank pokes up through the junction's asphalt)
  JOIN: 30, JOIN_ROADS: [106403465],
};
/** Every drivable street on the ground crossing a rail bridge: { x, z, ux, uz, sin, half, road, rail, deck } — (x, z) the
 *  crossing, (ux, uz) the street's direction, sin the sine of the angle between street and track, deck the deck's height there from `deckAt(rail way, x, z)` (NaN: none),
 *  only where it stands CLEARANCE over `groundAt(x, z)` */
export function findRailOverpasses(osm, { deckAt, groundAt, widthOf }) {
  const ways = osm.elements.filter((e) => e.type === 'way' && e.geometry);
  const rails = ways.filter((e) => /^(rail|narrow_gauge)$/.test(e.tags?.railway || '') && isOn(e.tags.bridge) && !isOn(e.tags.tunnel));
  const out = [];
  if (!rails.length) return out;
  const railPts = rails.map((e) => [e, world(e)]);
  for (const way of ways) {
    const t = way.tags || {};
    if (!DRIVE.test(t.highway || '') || isOn(t.bridge) || isOn(t.tunnel) || t.covered === 'yes' || (parseFloat(t.layer) || 0) < 0 || t.area === 'yes') continue;
    const pts = world(way);
    for (const [rail, r] of railPts) for (let i = 1; i < r.length; i++) for (let k = 1; k < pts.length; k++) {
      const a = r[i - 1], b = r[i], c = pts[k - 1], d = pts[k];
      const den = (b.x - a.x) * (d.z - c.z) - (b.z - a.z) * (d.x - c.x);
      if (Math.abs(den) < 1e-9) continue;
      const f = ((c.x - a.x) * (d.z - c.z) - (c.z - a.z) * (d.x - c.x)) / den, g = ((c.x - a.x) * (b.z - a.z) - (c.z - a.z) * (b.x - a.x)) / den;
      if (f < 0 || f > 1 || g < 0 || g > 1) continue;
      const x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, deck = deckAt(rail, x, z);
      if (!(deck - groundAt(x, z) >= RAIL_OVERPASS.CLEARANCE)) continue;
      const L = Math.hypot(d.x - c.x, d.z - c.z), M = Math.hypot(b.x - a.x, b.z - a.z), ux = (d.x - c.x) / L, uz = (d.z - c.z) / L;
      const sin = Math.abs(ux * (b.z - a.z) - uz * (b.x - a.x)) / M;
      out.push({ x, z, ux, uz, sin, half: widthOf(t) / 2, road: way, rail, deck });
    }
  }
  return out;
}
/** (s, v): a point's place along and across the street at an overpass `o` */
export const overpassFrame = (o, x, z) => ({ s: (x - o.x) * o.ux + (z - o.z) * o.uz, v: -(x - o.x) * o.uz + (z - o.z) * o.ux });
