// tools/markings-kerbs.mjs — the parking bays painted along the kerbs (tools/markings-clean.mjs): beside each street
// (its chain of ways, tools/markings-roads.mjs) the classified pixels of the photo are read in the street's own frame,
// metres along it and metres off its middle. There the separators of a row of bays are short lines square to the street,
// evenly spaced:
//  - `along`: boxes for parallel parking, 1.9 m deep, 4.7–6.9 m long, with a line along the street on one side at least;
//    a single box where all four of its sides show (the Promenade's);
//  - `square`: bays square to the street, 4.4 m deep, 2.2–3.1 m wide. (tools/markings-rows.mjs finds those whose
//    separators stand alone; here they hang together by the line along their row, one large blob of paint.)
// A row needs most of its separators; the hidden ones between them (a parked car, a tree) are filled in. The photo's
// street and the map's lie up to a few metres apart: a row is told by where it lies along the street and on which side,
// and `d`, how far off the street's middle it was seen; where the game puts it is the caller's.
import { chainAt } from './markings-roads.mjs';
import { asRows, bayRing, overlap } from './markings-rows.mjs';

const R = 10; // pixels a metre
const KINDS = {
  along: { deep: 19, min: 47, max: 69, seen: 0.45, past: 13, support: 0.7, least: 3 },
  square: { deep: 44, min: 22, max: 31, seen: 0.5, past: 0, support: 0.55, least: 4 }
};

/** The even spacings through the teeth [{ i, t }] of a line: [{ i0, S, n, teeth }] (n spaces), best first, none sharing a tooth */
function combs(teeth, { min, max, support, least }) {
  const out = [];
  for (let a = 0; a < teeth.length; a++) for (let b = a + 1; b < teeth.length && teeth[b].i - teeth[a].i <= max; b++) {
    let S = teeth[b].i - teeth[a].i;
    if (S < min) continue;
    const slack = Math.max(2.5, S * 0.06), hits = [{ k: 0, ...teeth[a] }];
    // on from tooth to tooth, the spacing corrected as it goes, over two missing ones at most
    for (let k = 1, miss = 0; miss < 3; k++) {
      const last = hits[hits.length - 1], want = last.i + S * (k - last.k);
      let best = null;
      for (const t of teeth) if (Math.abs(t.i - want) <= slack && (!best || Math.abs(t.i - want) < Math.abs(best.i - want))) best = t;
      if (best) { hits.push({ k, ...best }); miss = 0; if (hits.length > 2) S = (best.i - hits[0].i) / k; } else miss++;
    }
    const n = hits[hits.length - 1].k;
    if (hits.length < least || hits.length / (n + 1) < support || S < min - 1 || S > max + 1) continue;
    out.push({ i0: hits[0].i, S, n, teeth: hits.length, score: hits.reduce((x, h) => x + h.t, 0) * (hits.length / (n + 1)) });
  }
  return out.sort((p, q) => q.score - p.score);
}

/**
 * `list`: the chains; `paint(x, z)` → 1 white, 2 yellow, 0 none. Returns the rows:
 * [{ c, side (1: right of the chain), kind, d (m from its middle to the bays' near side), s0 (m along it), step, n, colour }]
 */
export function kerbRows(list, paint) {
  const rows = [];
  for (const c of list) for (const side of [1, -1]) {
    const n = Math.floor(c.len * R), half = c.half.reduce((a, b) => a + b, 0) / c.half.length, W = Math.round((half + 9.5) * R);
    if (n < 80) continue;
    const P = new Uint8Array(n * W);
    let any = 0;
    for (let i = 0; i < n; i++) {
      const p = chainAt(c, i / R);
      for (let k = 0; k < W; k++) { const d = (side * (k + 0.5)) / R, v = paint(p.x - p.uz * d, p.z + p.ux * d); if (v) { P[i * W + k] = v; any++; } }
    }
    if (any < 40) continue;
    const on = (i, k) => P[i * W + k] || P[(i - 1) * W + k] || P[(i + 1) * W + k];
    // the share of paint along the street at `e` (± 0.2 m) from i0 to i1
    const line = (i0, i1, e) => { let best = 0; for (let q = -2; q <= 2; q++) { let m = 0; for (let i = i0 + 3; i < i1 - 3; i++) { const k = i * W + e + q; if (P[k] || P[k + 1] || P[k - 1]) m++; } best = Math.max(best, m / (i1 - i0 - 6)); } return best; };
    const found = [];
    for (const [kind, K] of Object.entries(KINDS)) for (let d = Math.max(6, Math.round((half - 2.8) * R)); d + K.deep + 14 < W && d < (half + 4.5) * R; d += 2) {
      // how much of a line square to the street over the bay's depth is paint, at every 0.1 m
      const T = new Float32Array(n), teeth = [];
      for (let i = 1; i < n - 1; i++) { let m = 0; for (let k = d; k < d + K.deep; k++) if (on(i, k)) m++; T[i] = m / K.deep; }
      for (let i = 7; i < n - 7; i++) {
        if (T[i] < K.seen || T[i - 6] > 0.4 || T[i + 6] > 0.4) continue;
        let top = true;
        for (let q = -5; q <= 5 && top; q++) if (T[i + q] > T[i] || (T[i + q] === T[i] && q < 0)) top = false;
        if (!top) continue;
        if (K.past) { // (it ends where the box does: no bay's separator running on)
          let past = 0;
          for (let k = d + K.deep + 4; k < d + K.deep + 4 + K.past; k++) if (on(i, k)) past++;
          for (let k = Math.max(0, d - 4 - K.past); k < d - 4; k++) if (on(i, k)) past++;
          if (past > K.past / 2) continue;
        }
        teeth.push({ i, t: T[i] });
      }
      if (teeth.length < 2) continue;
      const empty = (i0, i1) => { let m = 0; for (let i = i0 + 8; i < i1 - 8; i++) if (T[i] > 0.5) m++; return m <= 3; };
      for (const f of combs(teeth, K)) {
        const i1 = Math.round(f.i0 + f.S * f.n), near = line(f.i0, i1, d), far = line(f.i0, i1, d + K.deep), edge = Math.max(near, far);
        if (kind === 'along' && (edge < 0.45 || !Array.from({ length: f.n }, (_, k) => k).every((k) => empty(Math.round(f.i0 + f.S * k), Math.round(f.i0 + f.S * (k + 1)))))) continue;
        found.push({ kind, d, ...f, i1, near, far, mean: f.score / f.teeth / (f.teeth / (f.n + 1)), score: f.score * (0.5 + edge) * (kind === 'square' ? 1.6 : 1) });
      }
      if (kind === 'along') for (let a = 0; a < teeth.length; a++) for (let b = a + 1; b < teeth.length && teeth[b].i - teeth[a].i <= K.max; b++) {
        const i0 = teeth[a].i, i1 = teeth[b].i, near = line(i0, i1, d), far = line(i0, i1, d + K.deep);
        if (i1 - i0 < K.min || Math.min(teeth[a].t, teeth[b].t) < 0.6 || Math.max(near, far) < 0.65 || Math.min(near, far) < 0.4 || !empty(i0, i1)) continue;
        found.push({ kind, d, i0, i1, S: i1 - i0, n: 1, teeth: 2, near, far, mean: (teeth[a].t + teeth[b].t) / 2, score: (teeth[a].t + teeth[b].t) * 0.5 + near + far - 1 });
      }
    }
    // the best first, one over a stretch
    found.sort((p, q) => q.score - p.score);
    const kept = [];
    for (const f of found) if (!kept.some((o) => f.i0 < o.i1 - 6 && f.i1 > o.i0 + 6)) kept.push(f);
    // (rows one after the other in the same step and line are one: the photo's street turns a little against the map's)
    kept.sort((p, q) => p.i0 - q.i0);
    for (let k = 0; k + 1 < kept.length;) {
      const p = kept[k], q = kept[k + 1], gap = q.i0 - p.i1, m = Math.round(gap / p.S), step = (q.i1 - p.i0) / (p.n + m + q.n);
      const joined = p.kind === q.kind && p.n + q.n > 2 && m >= 0 && m <= 3 && Math.abs(gap - m * p.S) < 7 && Math.abs(p.S - q.S) < p.S * 0.08 && Math.abs(p.d - q.d) < 20 &&
        (m === 0 || Math.max(line(p.i1, q.i0, (p.d + q.d) >> 1), line(p.i1, q.i0, ((p.d + q.d) >> 1) + KINDS[p.kind].deep)) > 0.4);
      if (!joined) { k++; continue; }
      const n = p.n + m + q.n, w = (key) => (p[key] * p.n + q[key] * q.n) / (p.n + q.n);
      kept.splice(k, 2, { kind: p.kind, i0: p.i0, i1: q.i1, S: step, n, d: w('d'), teeth: p.teeth + q.teeth, near: w('near'), far: w('far'), mean: w('mean'), score: p.score + q.score });
    }
    const colour = (f) => { let y = 0, w = 0; for (let i = Math.round(f.i0) - 2; i <= f.i1 + 2; i++) for (let k = Math.max(0, Math.round(f.d) - 3); k < f.d + KINDS[f.kind].deep + 3; k++) { const v = P[i * W + k]; if (v === 2) y++; else if (v) w++; } return y > w ? 'y' : 'w'; };
    // (a box or two by themselves: all four sides, or nearly whole lines; a longer row by its number)
    const sure = (f) => f.kind === 'square' || (f.mean >= 0.8 && (Math.min(f.near, f.far) > 0.5 || Math.max(f.near, f.far) > 0.9)) || (f.n >= 4 && f.teeth >= 5 && f.mean >= 0.58);
    for (const f of kept) f.sure = sure(f);
    // (and a paler one on a side that has sure ones near by)
    for (const f of kept) if (!f.sure && f.mean > 0.55 && Math.min(f.near, f.far) > 0.5 && kept.some((o) => o.sure && o !== f && o.kind === 'along' && Math.abs(o.i0 - f.i0) < 1500 && Math.abs(o.d - f.d) < 20 && Math.abs(o.S - f.S) < 14)) f.near2 = true;
    for (const f of kept) if (f.sure || f.near2) rows.push({ c, side, colour: colour(f), kind: f.kind, d: f.d / R, s0: f.i0 / R, step: f.S / R, n: f.n, teeth: f.teeth, near: f.near, far: f.far, mean: f.mean, score: f.score });
  }
  return rows;
}

const GAP = 0.12, BOX_W = 2, BAY_L = 5, OVERLAP = 0.6;

/** The raised sidewalk's width beside a chain at `s` on `side` (0: none) */
function sidewalkAt(c, s, side) {
  const p = chainAt(c, s);
  for (const w of c.ways) {
    if (!w.sidewalk) continue;
    for (let i = 2; i < w.pts.length; i += 2) {
      const dx = w.pts[i] - w.pts[i - 2], dz = w.pts[i + 1] - w.pts[i - 1], L = Math.hypot(dx, dz) || 1, t = ((p.x - w.pts[i - 2]) * dx + (p.z - w.pts[i - 1]) * dz) / L;
      if (t < -0.1 || t > L + 0.1 || Math.abs((p.x - w.pts[i - 2]) * dz - (p.z - w.pts[i - 1]) * dx) / L > 0.2) continue;
      const same = dx * p.ux + dz * p.uz > 0;
      return w.sidewalk[(side > 0) === same ? 1 : 0] || 0;
    }
  }
  return 0;
}

/**
 * The rows (kerbRows) put beside the game's streets: out of the carriageway, whose lanes are the traffic's and the
 * buses', however the photo's street lies: the boxes for parallel parking in a recess of their own right behind the
 * kerb, the raised sidewalk moved out behind them; the bays square to the street where they were seen, or as far out as
 * it takes to clear it. A bay is left out where it would lie in a house, on the tracks, on another street or its mouth,
 * within 4 m of a crossing, at a bus stop, or on a slope.
 * `world`: { free(x, z), under (tools/markings-roads.mjs streetIndex), crossings, stops [[ax, az, bx, bz]], height(x, z), walled(bay) }.
 * Returns { rows: [{ x, z, dx, dz, angle, w, l, n, c, along, seen: [bays as photographed] }],
 *   pieces: [[ax, az, bx, bz, width, kerb (1: a kerb round it), sidewalk left, right]] (carriageway beside the street,
 *   js/bus-bays.js streetBaySegments) }.
 */
export function placeKerbRows(found, world) {
  const rows = [], pieces = [];
  for (const f of found) {
    const { c, side } = f, along = f.kind === 'along', oneWay = c.road.oneway ? (c.road.reverse ? -1 : 1) : 0, bays = [];
    for (let k = 0; k < f.n; k++) {
      const s = f.s0 + f.step * (k + 0.5), p = chainAt(c, s), nx = -p.uz * side, nz = p.ux * side, walk = sidewalkAt(c, s, side);
      const near = along ? p.half + GAP : Math.max(f.d, p.half + GAP + 0.1), deep = along ? BOX_W : BAY_L;
      if (near - f.d > 3.4) continue;
      const at = (d) => ({ x: p.x + nx * d, z: p.z + nz * d });
      const angle = along ? Math.atan2(p.ux * (oneWay || side), p.uz * (oneWay || side)) : Math.atan2(-nx, -nz);
      const size = along ? { w: BOX_W, l: Math.min(6.5, f.step), step: f.step } : { w: f.step, l: BAY_L, step: f.step };
      const b = { ...at(near + deep / 2), angle, ...size, s, near, walk, seen: { ...at(f.d + (along ? 0.95 : 2.2)), angle, w: along ? 1.9 : f.step, l: along ? f.step : 4.6 } };
      const ring = bayRing(b, -0.05), pts = [[b.x, b.z]];
      for (let i = 0; i < 8; i += 2) pts.push([ring[i], ring[i + 1]], [(ring[i] + b.x) / 2, (ring[i + 1] + b.z) / 2]);
      if (pts.some(([x, z]) => !world.free(x, z)) || world.walled(b)) continue;
      // (room for the sidewalk behind the box, and no house at the bays' backs)
      const back = near + deep + (along ? Math.max(0.3, walk && Math.min(walk, 1.6)) : 0.1);
      if ([-0.45, 0, 0.45].some((t) => { const q = at(back); return !world.free(q.x + p.ux * f.step * t, q.z + p.uz * f.step * t); })) continue;
      if (pts.some(([x, z]) => world.under(x, z, 2.5).some((o) => o.c !== c && o.out < (o.c.rank ? 2.5 : 0.3) && !(o.c.name && o.c.name === c.name && Math.abs(o.ux * p.ux + o.uz * p.uz) > 0.9 && o.out > 0)))) continue;
      if (world.crossings.some((q) => q.c === c && Math.abs(q.s - s) < q.l / 2 + 4 + f.step / 2)) continue;
      if (world.stops.some(([ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - b.x, az + dz * t - b.z) < 6; })) continue;
      const kerb = at(p.half), h = world.height(kerb.x, kerb.z), far = at(near + deep);
      if (Math.abs(world.height(far.x, far.z) - h) > (along ? 0.4 : 0.9)) continue;
      if (rows.some((r) => r.bays.some((o) => overlap(o, b, 0.2)))) continue;
      bays.push(b);
    }
    // the runs of neighbours: none of the bays square to a street alone
    const runs = [];
    for (const b of bays) { const last = runs[runs.length - 1]?.at(-1); if (last && b.s - last.s < f.step * 1.2) runs[runs.length - 1].push(b); else runs.push([b]); }
    for (const run of runs) {
      if (!along && run.length < 3) continue;
      rows.push({ bays: run, c: f.colour, along, chain: c, side, bus: !!c.road.bus && side !== oneWay });
    }
  }
  // The carriageway widened for them, piece by piece along the street's own; two rows of bays square to it a few metres
  // apart in one go (else a stub of the raised sidewalk stood between them)
  const spans = rows.map((r) => ({ ...r, s0: r.bays[0].s - r.bays[0].step / 2 - 0.3, s1: r.bays.at(-1).s + r.bays[0].step / 2 + 0.3, near: r.bays[0].near, walk: Math.max(...r.bays.map((b) => b.walk)) }));
  spans.sort((p, q) => p.s0 - q.s0);
  for (const p of spans) for (const q of spans) if (p !== q && !p.gone && !q.gone && !p.along && !q.along && p.chain === q.chain && p.side === q.side && q.s0 >= p.s0 && q.s0 - p.s1 < 14) { p.s1 = Math.max(p.s1, q.s1); p.near = Math.max(p.near, q.near); p.walk = Math.max(p.walk, q.walk); q.gone = true; }
  for (const { chain: c, side, along, s0, s1, near, walk, gone } of spans) {
    if (gone) continue;
    const cuts = [s0, ...c.cum.filter((s) => s > s0 + 0.5 && s < s1 - 0.5), s1];
    for (let k = 1; k < cuts.length; k++) {
      const a = chainAt(c, cuts[k - 1] + 0.01), b = chainAt(c, cuts[k] - 0.01), deep = along ? GAP + BOX_W + 0.1 : near - a.half + (walk ? BAY_L + 0.1 : 0.4), width = OVERLAP + deep, d = side * (a.half - OVERLAP + width / 2);
      pieces.push([a.x - a.uz * d, a.z + a.ux * d, b.x - b.uz * d, b.z + b.ux * d, width, along ? 1 : 0, along && side < 0 ? walk : 0, along && side > 0 ? walk : 0]);
    }
  }
  return {
    rows: rows.flatMap(({ bays, c, along, bus }) => { let i = 0; return asRows(bays).map((r) => ({ ...r, c, along, bus, seen: bays.slice(i, (i += r.n)).map((b) => b.seen) })); }),
    pieces
  };
}
