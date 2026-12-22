// tools/markings-roads.mjs — the paint on the streets of the traced cells, drawn anew by rule from what the photograph
// shows (tools/markings-clean.mjs): the strokes traced from it are evidence, never drawn themselves (in fragments, at
// random angles, half of them kerb stones and glints). The ways of one street are joined into chains, and
//  - a chain whose centre line the photo shows (a main road's, over a tenth of its length and more) gets it from end to
//    end, in the photographed colour, its dashes as long and as far apart as they are there on average; the wide two-way
//    streets get theirs in any case (white, 3 m every 9: js/city-grid.js's rule outside the cells). It stops at the
//    crossings and where a street of the same or a higher rank comes across;
//  - an edge line is drawn on the main roads without a sidewalk where the photo shows it over 12 m and more;
//  - a crossing: OSM's (js/crosswalks-data.js) and the ones the photo shows besides (three yellow bars and more side by
//    side on a street): a strip of regulation bars across the whole carriageway, square to it;
//  - give-way teeth (Wartelinie) across the lane of a street coming out on a main road, where the photo has white paint;
//  - BUS down the marked bus lanes.
// Lines are { c, w, pts, d? } (d: [period, duty], the dashes in the paint's own pattern), fills { c, ring }.
import { DAVOS_DATA } from '../js/davos-geodata.js';
import { CROSSWALKS } from '../js/crosswalks-data.js';
import { TRAFFIC_SIGNS } from '../js/traffic-signs-data.js';

const CARRIAGEWAY = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service)$/;
const RANK = { motorway: 6, trunk: 6, primary: 5, secondary: 4, tertiary: 3, unclassified: 2, residential: 2, living_street: 1, service: 0 };
const EDGE_INSET = 0.3, LINE = 0.13, EDGE = 0.12;
const median = (a) => { const b = [...a].sort((p, q) => p - q); return b.length ? b[Math.floor(b.length / 2)] : 0; };
const half = (v) => Math.round(v * 2) / 2;

/** The streets as chains of ways: [{ key, rank, name, road, pts, cum, len, half: [per segment], bridge: [per segment] }] */
export function chains(roads = DAVOS_DATA.roads) {
  const ways = roads.filter((r) => CARRIAGEWAY.test(r.kind) && !r.tunnel && !r.bay && r.pts.length >= 4);
  const keyOf = (r) => `${r.name}|${r.kind}|${r.oneway ? 1 : 0}|${r.bus || 0}|${r.reverse ? 1 : 0}`;
  const node = (r, end) => { const p = r.pts, i = end ? p.length - 2 : 0; return `${p[i].toFixed(1)},${p[i + 1].toFixed(1)}`; };
  const at = new Map();
  for (const r of ways) for (const e of [0, 1]) { const k = `${keyOf(r)}@${node(r, e)}`; if (!at.has(k)) at.set(k, []); at.get(k).push({ r, e }); }
  const used = new Set(), out = [];
  const heading = (r, e) => { const p = r.pts, n = p.length; const [ax, az, bx, bz] = e ? [p[n - 4], p[n - 3], p[n - 2], p[n - 1]] : [p[2], p[3], p[0], p[1]]; const l = Math.hypot(bx - ax, bz - az) || 1; return [(bx - ax) / l, (bz - az) / l]; }; // (outwards)
  // the way going on from `r`'s end `e`, the straightest one
  const next = (r, e) => {
    const [hx, hz] = heading(r, e);
    let best = null, bestCos = 0.5;
    for (const o of at.get(`${keyOf(r)}@${node(r, e)}`) || []) {
      if (o.r === r || used.has(o.r)) continue;
      const [ox, oz] = heading(o.r, o.e), cos = -(hx * ox + hz * oz);
      if (cos > bestCos) { best = o; bestCos = cos; }
    }
    return best;
  };
  for (const r of ways) {
    if (used.has(r)) continue;
    used.add(r);
    const list = [{ r, flip: false }];
    for (let tail = { r, e: 1 }; ;) { const n = next(tail.r, tail.e); if (!n) break; used.add(n.r); list.push({ r: n.r, flip: n.e === 1 }); tail = { r: n.r, e: 1 - n.e }; }
    for (let head = { r, e: 0 }; ;) { const n = next(head.r, head.e); if (!n) break; used.add(n.r); list.unshift({ r: n.r, flip: n.e === 0 }); head = { r: n.r, e: 1 - n.e }; }
    const pts = [], halves = [], bridge = [];
    for (const { r: w, flip } of list) {
      const p = [];
      for (let i = 0; i < w.pts.length; i += 2) { const j = flip ? w.pts.length - 2 - i : i; p.push(w.pts[j], w.pts[j + 1]); }
      for (let i = 0; i < p.length; i += 2) {
        if (pts.length && i === 0) continue;
        if (pts.length) { halves.push((w.width || 5) / 2); bridge.push(!!w.bridge); }
        pts.push(p[i], p[i + 1]);
      }
    }
    const cum = [0];
    for (let i = 2; i < pts.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
    out.push({ key: keyOf(r), rank: RANK[r.kind] ?? 0, name: r.name, road: r, ways: new Set(list.map((l) => l.r)), pts, cum, len: cum[cum.length - 1], half: halves, bridge });
  }
  return out;
}

/** The point of a chain at `s` metres, `d` to its right (z runs south): { x, z, ux, uz, half, k } */
export function chainAt(c, s, d = 0) {
  // (on from the segment asked for last, when that lies before s: the chains are walked along, metre by metre)
  let k = c.hint && c.cum[c.hint - 1] < s ? c.hint : 1;
  while (k < c.cum.length - 1 && c.cum[k] < s) k++;
  c.hint = k;
  const L = c.cum[k] - c.cum[k - 1] || 1e-6, t = Math.max(0, Math.min(1, (s - c.cum[k - 1]) / L)), i = 2 * k;
  const ux = (c.pts[i] - c.pts[i - 2]) / L, uz = (c.pts[i + 1] - c.pts[i - 1]) / L;
  return { x: c.pts[i - 2] + ux * L * t - uz * d, z: c.pts[i - 1] + uz * L * t + ux * d, ux, uz, half: c.half[k - 1], k: k - 1 };
}
/** The chain from s0 to s1, `offset(half)` to its right, mitred at its bends (flat points) */
function along(c, s0, s1, offset) {
  const out = [], put = (s) => { const p = chainAt(c, s); const d = offset(p.half); out.push(p.x - p.uz * d, p.z + p.ux * d); };
  put(s0);
  for (let k = 1; k < c.cum.length - 1; k++) {
    if (c.cum[k] <= s0 + 0.05 || c.cum[k] >= s1 - 0.05) continue;
    const a = chainAt(c, (c.cum[k - 1] + c.cum[k]) / 2), b = chainAt(c, (c.cum[k] + c.cum[k + 1]) / 2), d = offset(Math.min(a.half, b.half));
    let nx = -a.uz - b.uz, nz = a.ux + b.ux; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const m = d / Math.max(0.5, nx * -a.uz + nz * a.ux);
    out.push(c.pts[2 * k] + nx * m, c.pts[2 * k + 1] + nz * m);
  }
  put(s1);
  return out;
}

const CELL = 40;
/** Every segment of the chains by 40 m square, and what street lies under a point */
export function streetIndex(list) {
  const grid = new Map();
  for (const c of list) for (let k = 0; k < c.half.length; k++) {
    const ax = c.pts[2 * k], az = c.pts[2 * k + 1], bx = c.pts[2 * k + 2], bz = c.pts[2 * k + 3], L = c.cum[k + 1] - c.cum[k];
    if (L < 1e-3) continue;
    const g = { c, k, ax, az, ux: (bx - ax) / L, uz: (bz - az) / L, L, half: c.half[k] }, pad = 8;
    for (let i = Math.floor((Math.min(ax, bx) - pad) / CELL); i <= Math.floor((Math.max(ax, bx) + pad) / CELL); i++) {
      for (let j = Math.floor((Math.min(az, bz) - pad) / CELL); j <= Math.floor((Math.max(az, bz) + pad) / CELL); j++) {
        const key = `${i},${j}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(g);
      }
    }
  }
  /** The streets whose carriageway reaches within `pad` m of (x, z), nearest edge first: [{ c, s, d, half, ux, uz, out }] */
  return (x, z, pad = 0) => {
    const best = new Map();
    for (const g of grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || []) {
      const rx = x - g.ax, rz = z - g.az, t = Math.max(0, Math.min(g.L, rx * g.ux + rz * g.uz));
      const px = rx - g.ux * t, pz = rz - g.uz * t, dist = Math.hypot(px, pz), out = dist - g.half;
      if (out > pad) continue;
      const have = best.get(g.c);
      if (!have || out < have.out) best.set(g.c, { c: g.c, s: g.c.cum[g.k] + t, d: -rx * g.uz + rz * g.ux, half: g.half, ux: g.ux, uz: g.uz, out });
    }
    return [...best.values()].sort((a, b) => a.out - b.out);
  };
}

/** The yellow crossings in the traced strokes: broad bars side by side, three and more: [{ x, z, ux, uz, l, n }] */
function photoCrossings(strokes) {
  const bars = strokes.filter((s) => s.w >= 0.42 && s.pts.length === 4 && s.c === 'y').map((s) => {
    const [ax, az, bx, bz] = s.pts, l = Math.hypot(bx - ax, bz - az), f = bx < ax || (bx === ax && bz < az) ? -1 : 1;
    return { x: (ax + bx) / 2, z: (az + bz) / 2, ux: (f * (bx - ax)) / l, uz: (f * (bz - az)) / l, l };
  }).filter((b) => b.l >= 1.5 && b.l <= 7).sort((a, b) => a.x - b.x);
  const parent = bars.map((_, i) => i), find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < bars.length; i++) for (let j = i + 1; j < bars.length && bars[j].x - bars[i].x < 3; j++) {
    const a = bars[i], b = bars[j], rx = b.x - a.x, rz = b.z - a.z;
    if (Math.abs(a.ux * b.uz - a.uz * b.ux) > 0.17) continue;
    const across = Math.abs(rx * a.uz - rz * a.ux), alongs = Math.abs(rx * a.ux + rz * a.uz);
    if (across > 0.7 && across < 2.4 && alongs < 1.4) parent[find(i)] = find(j);
  }
  const groups = new Map();
  bars.forEach((b, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(b); });
  return [...groups.values()].filter((g) => g.length >= 3).map((g) => {
    const m = (f) => g.reduce((a, b) => a + f(b), 0) / g.length;
    return { x: m((b) => b.x), z: m((b) => b.z), ux: m((b) => b.ux), uz: m((b) => b.uz), l: median(g.map((b) => b.l)), n: g.length };
  });
}

/**
 * The markings of the streets: `strokes` and `fills` as traced (world frame, all the cells), `cellAt(x, z)` the traced
 * cell at a point or null. Returns { lines: [{ cell, c, w, pts, d }], fills: [{ cell, c, ring }], stats }.
 */
export function roadMarkings({ strokes, fills, cellAt }) {
  const list = chains(), under = streetIndex(list), lines = [], shapes = [];
  const stats = { chains: list.length, evidence: 0, centre: 0, centreRule: 0, edges: 0, crossings: 0, crossingsOsm: 0, crossingsPhoto: 0, giveWay: 0, giveWayUnseen: 0, bus: 0, length: 0 };
  // --- The evidence: thin strokes along a street, by chain
  const seen = new Map(list.map((c) => [c, []]));
  const white = new Map(), wkey = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`; // (white paint of any shape by 4 m square)
  const note = (x, z, a) => { const k = wkey(x, z); white.set(k, (white.get(k) || 0) + a); };
  for (const f of fills) if (f.c === 'w') note(f.ring[0], f.ring[1], 0.3);
  for (const s of strokes) {
    const n = s.pts.length, ax = s.pts[0], az = s.pts[1], bx = s.pts[n - 2], bz = s.pts[n - 1], L = Math.hypot(bx - ax, bz - az);
    if (s.c === 'w') note((ax + bx) / 2, (az + bz) / 2, L * 0.15);
    if (L < 1 || s.w > 0.4) continue;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, on = under(mx, mz, 1.2)[0];
    if (!on || Math.abs(((bx - ax) * on.ux + (bz - az) * on.uz) / L) < 0.97) continue;
    seen.get(on.c).push({ s: on.s, d: on.d, half: on.half, L, c: s.c });
    stats.evidence++;
  }
  // --- The crossings
  const crossings = [], addCrossing = (x, z, ux, uz, l, from) => {
    const on = under(x, z, 5).filter((o) => Math.abs(o.ux * ux + o.uz * uz) > 0.8 && !o.c.bridge[chainAt(o.c, o.s).k]).sort((a, b) => b.c.rank - a.c.rank || a.out - b.out)[0];
    if (!on || crossings.some((c) => c.c === on.c && Math.abs(c.s - on.s) < 7)) return false;
    // (not in the middle of a junction: another street's carriageway under it)
    crossings.push({ c: on.c, s: on.s, l: Math.max(3, Math.min(4, l)), from });
    return true;
  };
  for (const c of CROSSWALKS) if (cellAt(c.x, c.z) && addCrossing(c.x, c.z, c.ux, c.uz, 4, 'osm')) stats.crossingsOsm++;
  if (process.env.ROADS) for (const c of photoCrossings(strokes)) console.log('crossing', c.x.toFixed(0), c.z.toFixed(0), c.n, c.l.toFixed(1), 'osm', Math.min(...CROSSWALKS.map((o) => Math.hypot(o.x - c.x, o.z - c.z))).toFixed(0), under(c.x, c.z, 5).map((o) => `${o.c.name}/${o.out.toFixed(1)}/${(o.ux * c.ux + o.uz * c.uz).toFixed(2)}`).join(' '));
  for (const c of photoCrossings(strokes)) if (cellAt(c.x, c.z) && addCrossing(c.x, c.z, c.ux, c.uz, c.l, 'photo')) stats.crossingsPhoto++;
  const put = (line) => { const m = line.pts.length >> 2 << 1, x = (line.pts[0] + line.pts[line.pts.length - 2]) / 2, z = (line.pts[1] + line.pts[line.pts.length - 1]) / 2; const cell = cellAt(x, z) || cellAt(line.pts[m], line.pts[m + 1]); if (cell) lines.push({ cell, ...line }); };
  for (const x of crossings) {
    const p = chainAt(x.c, x.s), n = Math.max(3, Math.floor(2 * p.half - 0.3)); // (bars 0.5 m, 0.5 m apart, clear of the kerbs)
    // (in strips a metre wide side by side, so that they follow the ground along the street too, js/vector-ground.js)
    const strips = Math.round(x.l);
    for (let k = 0; k < strips; k++) {
      const o = ((k + 0.5) / strips - 0.5) * x.l, cx = p.x + p.ux * o, cz = p.z + p.uz * o;
      put({ c: 'y', w: x.l / strips, d: [1, 0.5], pts: [cx + p.uz * n / 2, cz - p.ux * n / 2, cx - p.uz * n / 2, cz + p.ux * n / 2] });
    }
    stats.crossings++;
  }
  // --- Where a line along a chain stops: at its crossings, and across a street of its rank or a higher one
  const stops = (c, d, step = 0.5) => {
    const out = [], cr = crossings.filter((x) => x.c === c);
    let from = null;
    for (let s = 0; s <= c.len; s += step) {
      const p = chainAt(c, s, d(chainAt(c, s).half));
      let free = !c.bridge[p.k] && !cr.some((x) => Math.abs(x.s - s) < x.l / 2 + 0.8);
      if (free) for (const o of under(p.x, p.z, 0.2)) {
        if (o.c === c) continue;
        // (another way of the same street in line with it, or a lesser one coming out on it, does not stop the centre line;
        // an edge line stops at every mouth)
        const same = o.c.name && o.c.name === c.name && Math.abs(o.ux * p.ux + o.uz * p.uz) > 0.9;
        if (d(3) !== 0 ? !same : o.c.rank >= c.rank && !same) { free = false; break; }
      }
      if (free && from === null) from = s;
      if ((!free || s + step > c.len) && from !== null) { if (s - from > 3) out.push([from, s]); from = null; }
    }
    return out;
  };
  // a line along a chain from s0 to s1, cut where it passes into another cell (between two dashes)
  const draw = (c, s0, s1, offset, colour, w, dash) => {
    const step = dash ? dash[0] : 4, n = Math.max(1, dash ? Math.round((s1 - s0) / step) : Math.ceil((s1 - s0) / step)), len = (s1 - s0) / n;
    if (dash && s1 - s0 < step * 0.8) return;
    let k0 = 0, cell = null;
    const cellOf = (k) => { const p = chainAt(c, s0 + (k + 0.5) * len); return cellAt(p.x, p.z); };
    for (let k = 0; k <= n; k++) {
      const now = k < n ? cellOf(k) : undefined;
      if (now === cell) continue;
      if (cell) {
        const a = s0 + k0 * len, b = s0 + k * len;
        lines.push({ cell, c: colour, w, pts: along(c, a, b, offset), ...(dash ? { d: [Math.round(len * 100) / 100, Math.round((dash[1] / dash[0]) * 1000) / 1000] } : {}) });
        stats.length += b - a;
      }
      cell = now; k0 = k;
    }
  };
  // --- The centre lines
  for (const c of list) {
    const ev = seen.get(c), mid = ev.filter((e) => Math.abs(e.d) < Math.min(1.6, e.half * 0.5)), own = {};
    for (const e of mid) own[e.c] = (own[e.c] || 0) + e.L;
    const colour = (own.y || 0) > (own.w || 0) ? 'y' : 'w', total = own[colour] || 0;
    // (the length of the chain in the traced cells)
    let traced = 0;
    for (let s = 1; s < c.len; s += 2) { const p = chainAt(c, s); if (cellAt(p.x, p.z)) traced += 2; }
    if (!traced) continue;
    const width = 2 * median(c.half), twoWay = !c.road.oneway, main = c.rank >= 3;
    const rule = (width >= 7 && twoWay && main) || c.road.bus;
    // (dashes in a row: at least four of one colour)
    const dashes = mid.filter((e) => e.c === colour && e.L < 5).sort((a, b) => a.s - b.s);
    const shown = main && width >= 5 && total / traced >= 0.1 && dashes.length + mid.filter((e) => e.L >= 5).length >= 4;
    if (!shown && !rule) continue;
    let dash = [9, 3];
    if (shown && dashes.length >= 6) {
      const gaps = [];
      for (let i = 1; i < dashes.length; i++) { const g = dashes[i].s - dashes[i - 1].s; if (g > 2 && g < 14) gaps.push(g); }
      if (gaps.length >= 4) { const on = Math.max(1, Math.min(4, half(median(dashes.map((e) => e.L))))); dash = [Math.max(on * 1.6, Math.min(12, half(median(gaps)))), on]; }
    }
    for (const [s0, s1] of stops(c, () => 0)) draw(c, s0, s1, () => 0, shown || c.road.bus ? (c.road.bus ? 'y' : colour) : 'w', LINE, dash);
    stats[shown ? 'centre' : 'centreRule']++;
    if (process.env.ROADS) console.log(c.road.name, c.road.kind, Math.round(traced), shown ? 'shown' : 'rule', colour, (total / traced).toFixed(2), dash.join('/'));
  }
  // --- The edge lines of the main roads
  for (const c of list) {
    const width = 2 * median(c.half);
    if (c.rank < 3 || width < 6.5) continue;
    for (const side of [-1, 1]) {
      const ev = seen.get(c).filter((e) => e.c === 'w' && e.L >= 1.5 && side * e.d > e.half - 1.4 && side * e.d < e.half + 0.8).sort((a, b) => a.s - b.s), runs = [];
      for (const e of ev) {
        const s0 = e.s - e.L / 2, s1 = e.s + e.L / 2, r = runs[runs.length - 1];
        if (r && s0 - r.s1 < 5) { r.on += Math.max(0, s1 - Math.max(s0, r.s1)); r.s1 = Math.max(r.s1, s1); } else runs.push({ s0, s1, on: s1 - s0 });
      }
      const good = runs.filter((r) => r.s1 - r.s0 >= 12 && r.on / (r.s1 - r.s0) > 0.6);
      if (!good.length) continue;
      const free = stops(c, (h) => side * (h - EDGE_INSET));
      for (const r of good) for (const [a, b] of free) {
        const s0 = Math.max(a, r.s0), s1 = Math.min(b, r.s1);
        if (s1 - s0 < 6) continue;
        // (a sidewalk's kerb stones read as one: none beside a raised sidewalk)
        const mid = chainAt(c, (s0 + s1) / 2), way = [...c.ways].find((w) => { for (let i = 2; i < w.pts.length; i += 2) if (Math.abs((mid.x - w.pts[i - 2]) * (w.pts[i + 1] - w.pts[i - 1]) - (mid.z - w.pts[i - 1]) * (w.pts[i] - w.pts[i - 2])) / (Math.hypot(w.pts[i] - w.pts[i - 2], w.pts[i + 1] - w.pts[i - 1]) || 1) < 0.1 && Math.min(w.pts[i - 2], w.pts[i]) - 0.1 <= mid.x && Math.max(w.pts[i - 2], w.pts[i]) + 0.1 >= mid.x) return true; return false; });
        if (way?.sidewalk) continue;
        draw(c, s0, s1, (h) => side * (h - EDGE_INSET), 'w', EDGE, null);
        stats.edges++;
      }
    }
  }
  // --- The give-way teeth of the streets coming out on a main road: white triangles pointing at the driver
  for (const c of list) {
    if (c.rank < 1 || c.rank > 3 || median(c.half) < 2.4) continue;
    // the stretches of the chain on a main road's carriageway, or at its mouth
    const mainAt = (p) => under(p.x, p.z, 0.5).find((o) => o.c !== c && o.c.rank >= Math.max(3, c.rank + 1) && Math.abs(o.ux * p.ux + o.uz * p.uz) < 0.8);
    const mouths = [], step = 0.25;
    let on = null;
    for (let s = 0; s <= c.len + step; s += step) {
      const main = s <= c.len ? mainAt(chainAt(c, s)) : null;
      if (main && !on) { on = main; if (s > 0) mouths.push({ s: s - step, dir: 1, main }); }
      if (!main && on) { if (s < c.len) mouths.push({ s, dir: -1, main: on }); on = null; }
    }
    for (const { s, dir, main } of mouths) {
      const p = chainAt(c, s), fx = p.ux * dir, fz = p.uz * dir, rx = -fz, rz = fx, cell = cellAt(p.x, p.z); // (f: towards the junction, r: the driver's right)
      if (!cell || crossings.some((x) => x.c === c && Math.abs(x.s - s) < x.l / 2 + 1.2)) continue;
      // (a one-way street only where it comes out)
      if (c.road.oneway && (c.road.reverse ? -1 : 1) !== dir && !c.road.bus) continue;
      // (shown on the lesser main roads only where the photo has white paint)
      let paint = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) paint += white.get(wkey(p.x + i * 4, p.z + j * 4)) || 0;
      if (paint < 0.3 && main.c.rank < 4) { stats.giveWayUnseen++; continue; }
      // (in a row along the main road's edge, however slanting the street comes out)
      const f = Math.sign(main.ux * rx + main.uz * rz) || 1, bx = main.ux * f, bz = main.uz * f, slant = 1 / Math.max(0.5, bx * rx + bz * rz);
      const g = Math.sign(-bz * fx + bx * fz) || 1, gx = -bz * g, gz = bx * g; // (g: square to the row, towards the main road)
      for (let u = (c.road.oneway ? -p.half + 0.4 : 0.2) * slant; u + 0.5 <= (p.half - 0.3) * slant; u += 0.75) {
        const cx = p.x + bx * (u + 0.25), cz = p.z + bz * (u + 0.25);
        shapes.push({ cell, c: 'w', ring: [cx - bx * 0.25 + gx * 0.3, cz - bz * 0.25 + gz * 0.3, cx + bx * 0.25 + gx * 0.3, cz + bz * 0.25 + gz * 0.3, cx - gx * 0.3, cz - gz * 0.3] });
      }
      stats.giveWay++;
    }
  }
  // --- BUS in yellow down the marked bus lanes (roads[].bus 2), reading the buses' way, as js/city-grid.js letters them
  {
    const sw = 0.24, sh = 0.12, LEN = 2.6, WIDE = 1.0, GAP = 0.7, WORD = 3 * LEN + 2 * GAP;
    const GLYPHS = [
      [[0, 0, sw, 1], [sw, 0, 0.78, sh], [sw, 0.5 - sh / 2, 0.78, 0.5 + sh / 2], [sw, 1 - sh, 0.78, 1], [1 - sw, sh, 1, 0.5 - sh / 2], [1 - sw, 0.5 + sh / 2, 1, 1 - sh]],
      [[0, sh, sw, 1], [1 - sw, sh, 1, 1], [sw * 0.4, 0, 1 - sw * 0.4, sh]],
      [[sw * 0.4, 1 - sh, 1, 1], [0, 0.5 + sh / 2, sw, 1 - sh], [sw * 0.4, 0.5 - sh / 2, 1 - sw * 0.4, 0.5 + sh / 2], [1 - sw, sh, 1, 0.5 - sh / 2], [0, 0, 1 - sw * 0.4, sh]]
    ];
    const marks = TRAFFIC_SIGNS.signs.filter((s) => s.mark).map((s) => [(s.mark[0] + s.mark[2]) / 2, (s.mark[1] + s.mark[3]) / 2, Math.hypot(s.mark[2] - s.mark[0], s.mark[3] - s.mark[1]) / 2]);
    for (const c of list) {
      if (c.road.bus !== 2) continue;
      const side = c.road.reverse ? 1 : -1;
      for (const [s0, s1] of stops(c, () => 0)) for (let s = s0 + 10 + WORD / 2; s <= s1 - 10 - WORD / 2; s += 70) {
        const p = chainAt(c, s), a = chainAt(c, s - WORD / 2), b = chainAt(c, s + WORD / 2);
        if (a.ux * b.ux + a.uz * b.uz < 0.985) continue;
        const lane = side * p.half / 2, fx = side * p.ux, fz = side * p.uz, rx = -fz, rz = fx, cx = p.x - p.uz * lane, cz = p.z + p.ux * lane, cell = cellAt(cx, cz);
        if (!cell || marks.some(([x, z, r]) => Math.hypot(x - cx, z - cz) < r + WORD / 2 + 3)) continue;
        if ([-1, 0, 1].some((k) => under(cx + fx * k * (WORD / 2 + 1), cz + fz * k * (WORD / 2 + 1), 1).some((o) => o.c !== c && Math.abs(o.ux * p.ux + o.uz * p.uz) < 0.9))) continue;
        GLYPHS.forEach((glyph, k) => {
          const y0 = -WORD / 2 + k * (LEN + GAP);
          for (const [a0, b0, a1, b1] of glyph) shapes.push({ cell, c: 'y', ring: [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].flatMap(([u, v]) => { const q = (u - 0.5) * WIDE, w = y0 + v * LEN; return [cx + rx * q + fx * w, cz + rz * q + fz * w]; }) });
        });
        stats.bus++;
      }
    }
  }
  return { lines, fills: shapes, crossings, chains: list, under, stats };
}
