// js/road-closures.js
// The streets closed for an event (js/event-world.js): one place for all closures of the calendar. A closure is a stretch
// of a street between two points of it, { street, from: [x, z], to: [x, z], buses } — `buses`: the town's buses may use it
// nevertheless. The traffic (js/traffic.js) neither turns into a closed street nor appears on it, the buses (js/vbd.js)
// take a detour over the streets that are open. A mission's own short stop of the traffic about its scene stays where it
// is (closeRoad, js/police-kit.js): it works on the vehicles, not on the streets, and the two do not touch.
// Pure logic, no three.js (tests/road-closures.test.mjs).

export const CLOSURE_HALF_WIDTH = 7; // m either side of a closed street's centreline
const DRIVABLE = { primary: 1, secondary: 1, tertiary: 1.05, unclassified: 1.2, residential: 1.25 };
const NARROW = 1.6; // a street under 5 m wide, for a bus
const OWN = 0.5; // what a piece of the line's own route costs on its way round a closure
const FROM = 700; // m before a closure a bus may already leave its route, and after it come back to it

// (streets meet where their points do: the mapped node numbers do not agree at every seam between two pieces of a street)
const nodesOf = (r) => { const out = []; for (let i = 0; i < r.pts.length; i += 2) out.push({ id: `${Math.round(r.pts[i] * 10)},${Math.round(r.pts[i + 1] * 10)}`, x: r.pts[i], z: r.pts[i + 1] }); return out; };

/** The streets as a graph: Map node id → { x, z, out: [{ to, d, cost, road }] }; one-way streets one way only */
export function streetGraph(roads, { use = (r) => r.kind in DRIVABLE, cost = (r) => (DRIVABLE[r.kind] ?? 2) * ((r.width || 6) < 5 ? NARROW : 1), oneway = true } = {}) {
  const graph = new Map(), node = (n) => { let g = graph.get(n.id); if (!g) graph.set(n.id, (g = { id: n.id, x: n.x, z: n.z, out: [] })); return g; };
  for (const r of roads) {
    if (!use(r)) continue;
    const ns = nodesOf(r), k = cost(r);
    for (let i = 1; i < ns.length; i++) {
      const a = node(ns[i - 1]), b = node(ns[i]), d = Math.hypot(b.x - a.x, b.z - a.z);
      const back = oneway && r.oneway && r.reverse;
      if (!back) a.out.push({ to: b, d, cost: d * k, road: r });
      if (!(oneway && r.oneway) || back) b.out.push({ to: a, d, cost: d * k, road: r });
    }
  }
  return graph;
}

export function nearestNode(graph, x, z) {
  let best = null, d2 = Infinity;
  for (const n of graph.values()) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < d2) { d2 = d; best = n; } }
  return best && { node: best, d: Math.sqrt(d2) };
}

/** The cheapest way from one node to another: its nodes, or null. `price(a, b)`: this piece's cost times that, 0: closed */
export function wayBetween(from, to, price = () => 1) {
  const cost = new Map([[from, 0]]), came = new Map(), done = new Set(), heap = [[0, from]];
  while (heap.length) {
    // (a binary heap: the town has some ten thousand nodes)
    const [c, n] = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[i], heap[m]] = [heap[m], heap[i]]; i = m;
      }
    }
    if (n === to) { const way = [n]; while (came.has(way[0])) way.unshift(came.get(way[0])); return way; }
    if (done.has(n)) continue;
    done.add(n);
    for (const e of n.out) {
      if (done.has(e.to)) continue;
      const p = price(n, e.to), k = c + e.cost * p;
      if (!p || k >= (cost.get(e.to) ?? Infinity)) continue;
      cost.set(e.to, k); came.set(e.to, n);
      heap.push([k, e.to]);
      for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    }
  }
  return null;
}

/** The centreline [{ x, z }] of the stretch of a closure on the mapped streets, or null when the street does not lead from one to the other */
export function stretchOf(roads, { street, from, to }) {
  const graph = streetGraph(roads, { use: (r) => r.name === street, cost: () => 1, oneway: false });
  const a = nearestNode(graph, from[0], from[1]), b = nearestNode(graph, to[0], to[1]);
  if (!a || !b || a.d > 60 || b.d > 60) return null;
  return wayBetween(a.node, b.node)?.map((n) => ({ x: n.x, z: n.z })) ?? null;
}

const toLine = (pts, x, z) => {
  let best = Infinity, along = 0, dx = 0, dz = 0, run = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], ux = b.x - a.x, uz = b.z - a.z, L = Math.hypot(ux, uz) || 1e-6;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ux + (z - a.z) * uz) / (L * L))), d = Math.hypot(x - a.x - ux * t, z - a.z - uz * t);
    if (d < best) { best = d; along = run + t * L; dx = ux / L; dz = uz / L; }
    run += L;
  }
  return { d: best, s: along, len: run, dx, dz };
};

/** Closures ready for use: [{ ...closure, pts }] (those whose street is not mapped fall away with a warning) */
export function layClosures(roads, list) {
  return list.flatMap((c) => {
    const pts = c.pts || stretchOf(roads, c);
    if (!pts || pts.length < 2) { console.warn(`[closures] no stretch of ${c.street} there`); return []; }
    return [{ ...c, pts }];
  });
}

/** Does an edge of js/road-network.js run along one of these stretches? */
export const edgeAlong = (e, closures) => { const x = e.x0 ?? e.sx, z = e.z0 ?? e.sz, L = e.span ?? e.len; return runsAlong(closures, { x, z }, { x: x + e.dx * L, z: z + e.dz * L }); };

/** The closure a point lies in, or null (`half`: m either side of the centreline) */
export function closureAt(closures, x, z, half = CLOSURE_HALF_WIDTH) {
  for (const c of closures) if (toLine(c.pts, x, z).d < half) return c;
  return null;
}

/** Does the piece from a to b run along a closure (not just across its end or over it)? */
export function runsAlong(closures, a, b, half = CLOSURE_HALF_WIDTH) {
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  if (L < 0.5) return !!closureAt(closures, (a.x + b.x) / 2, (a.z + b.z) / 2, 1);
  const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, n = Math.max(3, Math.ceil(L / 8));
  for (const c of closures) {
    let on = 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n * L, p = toLine(c.pts, a.x + ux * t, a.z + uz * t);
      // (the ends themselves are open: what crosses the street there still may)
      if (p.d < half && p.s > 0.5 && p.s < p.len - 0.5 && Math.abs(p.dx * ux + p.dz * uz) > 0.7) on++;
    }
    if (on * 2 > n || on * (L / n) > 12) return true;
  }
  return false;
}

/**
 * Marks the traffic's streets (js/road-network.js edges): e.closed for those along a closure, and for those that lead
 * nowhere but into one. Returns how many are closed.
 */
export function closeEdges(edges, closures) {
  let n = 0;
  for (const e of edges) {
    if (e.spare && !e.open) continue; // (a bus lane: no way for cars today, setContraflow of js/road-network.js)
    e.closed = closures.length > 0 && edgeAlong(e, closures);
    if (e.closed) n++;
  }
  if (n) for (let found = true; found;) {
    found = false;
    for (const e of edges) {
      if (e.closed || !e.moves.length || !e.moves.every((m) => m.to.closed)) continue;
      e.closed = found = true; n++;
    }
  }
  return n;
}

/**
 * An event's own bus line (js/vbd.js setLines) over the streets: `via` [[x, z], …] the points it goes by from end to end,
 * `stops` [{ name, at: [x, z] }] in any order. Returns { pts, stops: [{ s, name }] } there and back, or null when a street
 * is missing. `closures`: those a bus may not use.
 */
export function lineOver(graph, { via, stops }, closures = []) {
  const own = closures.filter((c) => !c.buses), price = (a, b) => (runsAlong(own, a, b) ? 0 : 1);
  const leg = (list) => {
    const pts = [];
    for (let i = 1; i < list.length; i++) {
      const a = nearestNode(graph, ...list[i - 1]), b = nearestNode(graph, ...list[i]);
      if (!a || !b || a.d > 60 || b.d > 60) return null;
      const way = wayBetween(a.node, b.node, price);
      if (!way) return null;
      for (const n of way) if (!pts.length || pts[pts.length - 1].x !== n.x || pts[pts.length - 1].z !== n.z) pts.push({ x: n.x, z: n.z });
    }
    if (pts.length < 2) return null;
    const on = stops.map((q) => ({ name: q.name, ...toLine(pts, ...q.at) })).filter((q) => q.d < 30).sort((a, b) => a.s - b.s);
    const len = pts.reduce((n, p, i) => n + (i ? Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);
    // (a bus stands with its whole length on the line, also at its ends)
    return { pts, stops: on.map((q) => ({ name: q.name, s: Math.max(14, Math.min(len - 2, q.s)) })) };
  };
  const there = leg(via), back = leg([...via].reverse());
  return there && back ? [there, back] : null;
}

/**
 * A bus route { pts: [{ x, z }], cum, len, stops: [{ s, ... }] } round the closures: { pts, stops } with the stops still
 * served, null when it does not touch them, and false when there is no way round.
 */
export function detourOf(route, closures, graph) {
  const own = closures.filter((c) => !c.buses);
  let first = -1, last = -1;
  if (own.length) for (let i = 1; i < route.pts.length; i++) if (runsAlong(own, route.pts[i - 1], route.pts[i])) { if (first < 0) first = i - 1; last = i; }
  if (first < 0) return null;
  // (its own streets as long as it can: that is where its stops are)
  const key = (a, b) => `${Math.round(a.x)},${Math.round(a.z)}|${Math.round(b.x)},${Math.round(b.z)}`;
  const line = new Set(route.pts.slice(1).map((p, k) => key(route.pts[k], p)));
  const price = (a, b) => (runsAlong(own, a, b) ? 0 : line.has(key(a, b)) ? OWN : 1);
  // from the route's street node FROM m before the closure to the one as far behind it
  let i = first, j = last;
  while (i > 0 && route.cum[first] - route.cum[i] < FROM) i--;
  while (j < route.pts.length - 1 && route.cum[j] - route.cum[last] < FROM) j++;
  const at = (k) => { const n = nearestNode(graph, route.pts[k].x, route.pts[k].z); return n.d < 25 ? n.node : null; };
  while (i < first && !at(i)) i++;
  while (j > last && !at(j)) j--;
  const a = at(i), b = at(j), way = a && b && wayBetween(a, b, price);
  if (!way || way.length < 2) return false;
  const pts = [...route.pts.slice(0, i), ...way.map((n) => ({ x: n.x, z: n.z })), ...route.pts.slice(j + 1)];
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z));
  // the stops the bus still passes: within a few metres of the new way
  const pointOf = (s) => { let k = 1; while (k < route.cum.length - 1 && route.cum[k] < s) k++; const u = (s - route.cum[k - 1]) / (route.cum[k] - route.cum[k - 1] || 1), p = route.pts[k - 1], q = route.pts[k]; return { x: p.x + (q.x - p.x) * u, z: p.z + (q.z - p.z) * u }; };
  const stops = [];
  for (const stop of route.stops) {
    const p = pointOf(stop.s), on = toLine(pts, p.x, p.z);
    if (on.d < 4 && (!stops.length || on.s > stops[stops.length - 1].s)) stops.push({ ...stop, s: on.s });
  }
  return { pts, stops };
}
