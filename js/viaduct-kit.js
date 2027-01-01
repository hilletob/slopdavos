// js/viaduct-kit.js — a stone arch bridge of the railway in numbers: its line, its deck, its arches, piers and abutments. Pure
// data and functions (js/viaduct.js builds it), shared with the tests. Three stand in the game: js/wiesener-viadukt-data.js
// and the two of the Albula line in js/landwasser-viadukt-data.js.
//
// Distances `s` run along the line from its start; offsets `o` are across, positive to the left of its direction.

function polyline(flat, ys, past = []) {
  const pts = [], cum = [0];
  // (y read from the way's ys when asked: js/terrain.js sets the rail deck's ends on the track's bed once it loads)
  for (let i = 0; i < flat.length; i += 2) pts.push({ x: flat[i], z: flat[i + 1], get y() { return ys ? ys[i / 2] : 0; } });
  // (`past`: the masonry reaches on beyond the mapped bridge, [x, z, how much lower than its last point])
  const last = flat.length / 2 - 1;
  for (const [x, z, drop] of past) pts.push({ x, z, get y() { return (ys ? ys[last] : 0) - drop; } });
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { pts, cum, len: cum[cum.length - 1] };
}
// The point at s along a polyline (extended straight beyond its ends) and the height there
function along(line, s) {
  const { pts, cum, len } = line;
  let i = 1;
  if (s >= len) i = pts.length - 1;
  else while (i < pts.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i], seg = cum[i] - cum[i - 1] || 1e-6, t = (s - cum[i - 1]) / seg;
  const tc = Math.max(0, Math.min(1, t));
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * tc };
}


/**
 * The bridge over `rail` (a way of the map with its surveyed deck heights `ys`), or null without it. `path`: a footpath's deck
 * beside the track (DECK then has a walkway on the left). `past`: points beyond the way's end that the masonry reaches on to.
 * WIDTH: of the masonry (the arches' barrels and the spandrel walls); DECK: the slab's edges, its thickness, the curbs; RAILING;
 * BATTER: of the piers (horizontal per vertical, each side), along the bridge and across it; ARCHES: [{ name, from, to, rise,
 * crown (the intrados under the rails), ring (the voussoirs' depth) }] along s; ABUTMENTS: the masonry down into the slopes at
 * either end.
 */
export function viaduct({ name, rail, path = null, past, WIDTH, DECK, RAILING, BATTER, ARCHES, ABUTMENTS }) {
  const LINE = rail && Array.isArray(rail.ys) ? polyline(rail.pts, rail.ys, past) : null, PATH = path ? polyline(path.pts, path.ys) : null;
  // The piers between the arches (each one from the end of an arch to the start of the next)
  const PIERS = ARCHES.slice(1).map((a, i) => ({ from: ARCHES[i].to, to: a.from, main: a.name === 'main' || ARCHES[i].name === 'main' }));

  /** The frame at s: the centreline's point, its unit tangent (tx, tz; smoothed over ±3 m round the way's bends) and the
   *  unit normal to the left (nx, nz), and the rails' deck height y */
  function frameAt(s) {
    const p = along(LINE, s), a = along(LINE, s - 3), b = along(LINE, s + 3);
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    const tx = dx / l, tz = dz / l;
    return { x: p.x, z: p.z, y: along(LINE, Math.max(0, Math.min(LINE.len, s))).y, tx, tz, nx: -tz, nz: tx };
  }
  /** The world point at s along, o across (to the south), height y */
  function place(s, o, y) {
    const f = frameAt(s);
    return [f.x + f.nx * o, y, f.z + f.nz * o];
  }
  /** The rails' deck height at s (the surveyed deck, constant beyond the ends) */
  const deckAt = (s) => along(LINE, Math.max(0, Math.min(LINE.len, s))).y;

  /** The walkway's height at s: the footpath's surveyed deck where it runs beside the track (else 0.4 m under the rails) */
  function walkwayAt(s) {
    if (!PATH) return deckAt(s) - 0.4;
    const f = frameAt(s), x = f.x + f.nx * 2.8, z = f.z + f.nz * 2.8;
    let best = Infinity, y = NaN;
    const { pts } = PATH;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], ex = b.x - a.x, ez = b.z - a.z, L2 = ex * ex + ez * ez || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / L2));
      const d = Math.hypot(a.x + ex * t - x, a.z + ez * t - z);
      if (d < best) { best = d; y = a.y + (b.y - a.y) * t; }
    }
    // (the walkway never stands over the rails, and not more than a metre under them)
    return Math.max(deckAt(s) - 1, Math.min(deckAt(s), best < 6 ? y : deckAt(s) - 0.4));
  }

  // --- The arches ----------------------------------------------------------------------------------------------------------
  /** An arch's springing (the height its intrados starts from at both ends): its crown under the rails at mid-span, less its rise */
  function springOf(arch) {
    return deckAt((arch.from + arch.to) / 2) - arch.crown - arch.rise;
  }
  /** The intrados of `arch` at s (a semicircle for the side arches, a semi-ellipse for the main arch), or NaN outside it */
  function intrados(arch, s) {
    const half = (arch.to - arch.from) / 2, u = (s - (arch.from + arch.to) / 2) / half;
    if (Math.abs(u) > 1 + 1e-9) return NaN;
    return springOf(arch) + arch.rise * Math.sqrt(Math.max(0, 1 - u * u));
  }
  /** A pier's top: the lower of the two springings it carries */
  function pierTop(i) {
    return Math.min(springOf(ARCHES[i]), springOf(ARCHES[i + 1]));
  }

  /**
   * The bottom of the masonry along the bridge, as samples { s, b } from west to east (two at the same s where it steps):
   * the arches' intrados, the piers' tops (the piers themselves go down to the ground on their own), and the abutments'
   * foot `abutmentFoot(s)` (the ground, less a margin).
   */
  function bottomSamples(abutmentFoot, step = 1) {
    const out = [];
    const push = (s, b) => out.push({ s, b });
    const [west, east] = ABUTMENTS;
    for (let s = west.from; s < west.to; s += step) push(s, abutmentFoot(s));
    push(west.to, abutmentFoot(west.to));
    ARCHES.forEach((arch, i) => {
      // (finer near the springings, where the circle turns steep)
      const n = Math.max(12, Math.round((arch.to - arch.from) / step * 1.2));
      for (let k = 0; k <= n; k++) {
        const u = -Math.cos((Math.PI * k) / n), s = (arch.from + arch.to) / 2 + u * (arch.to - arch.from) / 2;
        push(s, intrados(arch, s));
      }
      if (i < PIERS.length) {
        const p = PIERS[i], top = pierTop(i);
        push(p.from, top);
        push(p.to, top);
      }
    });
    push(east.from, abutmentFoot(east.from));
    for (let s = east.from + step; s < east.to; s += step) push(s, abutmentFoot(s));
    push(east.to, abutmentFoot(east.to));
    return out;
  }

  /** The ring (pairs [x, z]) round the viaduct's footprint, `pad` metres out from the masonry: no tree grows in it */
  function footprintRing(pad = 3) {
    const left = [], right = [];
    for (let s = ABUTMENTS[0].from; s <= ABUTMENTS[1].to + 1e-6; s += 4) {
      const p = place(s, -WIDTH / 2 - pad - 1, 0), q = place(s, (DECK.edge ?? WIDTH / 2 + 1) + pad, 0);
      left.push([p[0], p[2]]); right.push([q[0], q[2]]);
    }
    return [...left, ...right.reverse()];
  }
  return { name, LINE, WIDTH, DECK, RAILING, BATTER, ARCHES, ABUTMENTS, PIERS, walkway: !!PATH, frameAt, place, deckAt, walkwayAt, springOf, intrados, pierTop, bottomSamples, footprintRing };
}
