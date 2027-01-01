// The Rhaetian Railway's line through the mapped valley (Landquart – Davos – Filisur), as two routes over the OSM
// metre-gauge tracks (railway=narrow_gauge in js/davos-geodata.js): pure functions, shared by js/rhb.js and the tests.
//
// The tracks are joined where they really meet: at a node two ways share, or where a way ends on another one (a turnout
// in the middle of it, its node simplified away). Tracks that merely run close beside each other, as they do on the
// last metres before a turnout, are not joined: a train changes over at the points, not over the gap. The line runs
// between the track's end nearest the map's northern edge and Filisur's station, northbound (to Wolfgang and Klosters) and
// southbound (through Wiesen to Filisur). The southbound route is the shortest path; the northbound one avoids the southbound's track where
// there is another (x1.6 cost), so that in the stations with a passing loop the two directions stand on different tracks.
// Neither reverses (no turn sharper than MAX_TURN). The drawn rails are the ways' straight pieces (js/trams.js); a route
// rounds their corners into arcs that leave them by EASE at the most, so that place and direction are continuous.
// Stations are railway=station/halt nodes within 40 m of both routes (the node often sits on the station building).

import { inMap } from './davos-frame.js';

const SAME = 0.05, JOIN = 0.6; // m: nodes in one place; a way's end on another way
const MAX_TURN = Math.cos((50 * Math.PI) / 180);
// Filisur: the Davos line ends at its own platform track, and this far past the station the trains reverse (the points at the yard's
// throat; the tracks run on into the Albula line, which is not ours)
const FILISUR_END = { x: -10750, z: 13682 };
// The Albula line (Thusis – Filisur – Bergün): from the map's western edge over the Landwasserviadukt to the spiral tunnel above Filisur
const ALBULA_ENDS = [{ x: -12552, z: 13755 }, { x: -9880, z: 13888 }];
const EASE = 0.12, ARC_STEP = 1, STRAIGHT_STEP = 20; // m

// The point of the segment a-b nearest (x, z): { t, d }
function onSegment(a, b, x, z) {
  const ex = b.x - a.x, ez = b.z - a.z, L2 = ex * ex + ez * ez || 1e-9;
  const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / L2));
  return { t, d: Math.hypot(a.x + ex * t - x, a.z + ez * t - z) };
}

/**
 * The stop a train ({ dir, s: its front, served: the s of the stop it was last at }) runs to: of `stops` ([{ name, s }] in
 * the order of its way) the next one that is open (`open(name)`), or null at the line's end. Decided once, as the train
 * leaves the stop before (kept in t.leg): what opens or closes meanwhile, at midnight or by a jump of the clock, holds
 * for the next train.
 */
export function nextStop(t, stops, open = () => true) {
  if (!t.leg || t.leg.served !== t.served || t.leg.dir !== t.dir) {
    t.leg = { served: t.served, dir: t.dir, stop: stops.find((q) => q.s > t.served + 1 && q.s > t.s - 1 && open(q.name)) || null };
  }
  return t.leg.stop;
}

// Graph of track points: [{ x, z, edges: [{ to, len, tunnel, bridge }] }]
export function trackGraph(railways) {
  const ways = railways.filter((r) => r.kind === 'narrow_gauge' && r.pts.length >= 4)
    .map((r) => ({ tunnel: !!r.tunnel, bridge: !!r.bridge, pts: Array.from({ length: r.pts.length >> 1 }, (_, i) => ({ x: r.pts[2 * i], z: r.pts[2 * i + 1] })) }));
  // A way that ends on another one, away from its points: the other gets a point there, and the end moves onto it
  for (const w of ways) for (const end of [w.pts[0], w.pts[w.pts.length - 1]]) {
    let best = null;
    for (const v of ways) {
      if (v === w) continue;
      for (let i = 1; i < v.pts.length; i++) {
        const a = v.pts[i - 1], b = v.pts[i];
        if (Math.min(a.x, b.x) > end.x + JOIN || Math.max(a.x, b.x) < end.x - JOIN || Math.min(a.z, b.z) > end.z + JOIN || Math.max(a.z, b.z) < end.z - JOIN) continue;
        const h = onSegment(a, b, end.x, end.z);
        if (h.d < JOIN && (!best || h.d < best.d)) best = { v, i, a, b, ...h };
      }
    }
    if (!best) continue;
    const { v, i, a, b, t } = best, len = Math.hypot(b.x - a.x, b.z - a.z);
    const at = t * len < SAME ? a : (1 - t) * len < SAME ? b : { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    if (at !== a && at !== b) v.pts.splice(i, 0, at);
    end.x = at.x; end.z = at.z;
  }
  const nodes = [], cells = new Map();
  const nodeAt = (x, z) => {
    const cx = Math.round(x), cz = Math.round(z);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const id of cells.get(`${cx + i},${cz + j}`) || []) if (Math.hypot(nodes[id].x - x, nodes[id].z - z) < SAME) return id;
    }
    const id = nodes.push({ x, z, edges: [] }) - 1, key = `${cx},${cz}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(id);
    return id;
  };
  for (const { pts, tunnel, bridge } of ways) {
    let prev = nodeAt(pts[0].x, pts[0].z);
    for (let i = 1; i < pts.length; i++) {
      const id = nodeAt(pts[i].x, pts[i].z);
      if (id === prev) continue;
      const len = Math.hypot(nodes[id].x - nodes[prev].x, nodes[id].z - nodes[prev].z);
      nodes[prev].edges.push({ to: id, len, tunnel, bridge }); nodes[id].edges.push({ to: prev, len, tunnel, bridge });
      prev = id;
    }
  }
  return nodes;
}

// The shortest way from one node to another that a train can take: over directed edges, each only from one that runs on
// into it without a sharp turn. The edges in order, or null
function shortestPath(nodes, from, to, cost = () => 1) {
  const first = [0], edges = [];
  nodes.forEach((n, u) => { for (const e of n.edges) edges.push({ u, ...e, dx: (nodes[e.to].x - n.x) / e.len, dz: (nodes[e.to].z - n.z) / e.len }); first.push(edges.length); });
  const dist = new Float64Array(edges.length).fill(Infinity), prev = new Int32Array(edges.length).fill(-1);
  // Binary heap of [distance, edge]
  const heap = [];
  const push = (item) => { heap.push(item); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
      }
    }
    return top;
  };
  const reach = (id, d, by) => {
    const nd = d + edges[id].len * cost(edges[id].u, edges[id].to);
    if (nd < dist[id]) { dist[id] = nd; prev[id] = by; push([nd, id]); }
  };
  for (let k = first[from]; k < first[from + 1]; k++) reach(k, 0, -1);
  while (heap.length) {
    const [d, id] = pop(), e = edges[id];
    if (d > dist[id]) continue;
    if (e.to === to) {
      const path = [];
      for (let k = id; k >= 0; k = prev[k]) path.push(edges[k]);
      return path.reverse();
    }
    for (let k = first[e.to]; k < first[e.to + 1]; k++) if (edges[k].dx * e.dx + edges[k].dz * e.dz > MAX_TURN) reach(k, d, id);
  }
  return null;
}

/**
 * A route over a path of edges: { pts: [{ x, z, dx, dz (the unit direction there) }], cum (their distance along it),
 * tunnel, bridge (whether the piece from point i - 1 to i is one), len }. The corners are rounded: a circle's arc
 * between the two straight pieces, as long as they allow and no further from the corner than EASE.
 */
function route(nodes, path) {
  // straight pieces first: points in one line, all of one kind, are one
  const legs = [];
  for (const e of path) {
    const last = legs[legs.length - 1];
    if (last && last.tunnel === e.tunnel && last.bridge === e.bridge && last.dx * e.dz - last.dz * e.dx < 1e-4 && last.dx * e.dz - last.dz * e.dx > -1e-4) last.to = nodes[e.to];
    else legs.push({ from: nodes[e.u], to: nodes[e.to], tunnel: e.tunnel, bridge: e.bridge, dx: e.dx, dz: e.dz });
  }
  for (const l of legs) { l.len = Math.hypot(l.to.x - l.from.x, l.to.z - l.from.z); l.dx = (l.to.x - l.from.x) / l.len; l.dz = (l.to.z - l.from.z) / l.len; }
  // each corner: the angle it turns by, and how far before and after it the arc reaches
  const turns = legs.map((l, i) => {
    const n = legs[i + 1];
    if (!n) return { angle: 0, reach: 0 };
    const angle = Math.atan2(l.dx * n.dz - l.dz * n.dx, l.dx * n.dx + l.dz * n.dz), half = Math.abs(angle) / 2;
    if (half < 1e-5) return { angle: 0, reach: 0 };
    return { angle, reach: Math.min((EASE * Math.sin(half)) / (1 - Math.cos(half)), l.len / 2, n.len / 2) };
  });
  const pts = [], cum = [], tunnel = [], bridge = [];
  const add = (x, z, dx, dz, leg, d = 0) => {
    const n = pts.length;
    if (n && d < 1e-6 && Math.hypot(x - pts[n - 1].x, z - pts[n - 1].z) < 1e-6) return;
    pts.push({ x, z, dx, dz }); cum.push(n ? cum[n - 1] + d : 0); tunnel.push(leg.tunnel); bridge.push(leg.bridge);
  };
  legs.forEach((l, i) => {
    const before = i ? turns[i - 1].reach : 0, { angle, reach } = turns[i], straight = l.len - before - reach;
    if (!i) add(l.from.x, l.from.z, l.dx, l.dz, l);
    for (let k = 1, n = Math.max(1, Math.ceil(straight / STRAIGHT_STEP)); k <= n; k++) {
      const s = before + (straight * k) / n;
      add(l.from.x + l.dx * s, l.from.z + l.dz * s, l.dx, l.dz, l, straight / n);
    }
    if (!angle) return;
    const r = reach / Math.tan(Math.abs(angle) / 2), arc = r * Math.abs(angle), n = 2 * Math.max(1, Math.ceil(arc / ARC_STEP / 2)), side = Math.sign(angle);
    const x0 = l.to.x - l.dx * reach, z0 = l.to.z - l.dz * reach, cx = x0 - l.dz * r * side, cz = z0 + l.dx * r * side; // (the arc's middle, square to the leg)
    for (let k = 1; k <= n; k++) {
      const a = (angle * k) / n, dx = l.dx * Math.cos(a) - l.dz * Math.sin(a), dz = l.dx * Math.sin(a) + l.dz * Math.cos(a);
      add(cx + dz * r * side, cz - dx * r * side, dx, dz, k > n / 2 ? legs[i + 1] : l, arc / n);
    }
  });
  return { pts, cum, tunnel, bridge, len: cum[cum.length - 1] };
}

// Position and unit direction at distance s along a route (clamped), into `out`
export function routePoint(r, s, out = {}) {
  const { pts, cum } = r;
  s = Math.max(0, Math.min(r.len, s));
  let lo = 1, hi = cum.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < s) lo = mid + 1; else hi = mid; }
  const a = pts[lo - 1], b = pts[lo], t = (s - cum[lo - 1]) / (cum[lo] - cum[lo - 1] || 1e-6);
  out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t;
  const dx = a.dx + (b.dx - a.dx) * t, dz = a.dz + (b.dz - a.dz) * t, d = Math.hypot(dx, dz) || 1;
  out.dx = dx / d; out.dz = dz / d;
  out.tunnel = r.tunnel[lo]; out.bridge = r.bridge[lo];
  return out;
}

/** The radius (m) of the bend at s, over 40 m of the way (straight: 1e6) */
export function bendRadius(r, s) {
  const a = routePoint(r, s - 20, {}), b = routePoint(r, s + 20, {}), turn = Math.abs(Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz));
  return turn > 4e-5 ? 40 / turn : 1e6;
}

/**
 * A car on a route, its leading end at s, carried by its two bogies (`car`: { len, front, rear }, their places behind that
 * end): its ends swing out in a curve, its middle in. Into `out`: x, z of its middle, its yaw, the bogies' points a and
 * b and how far from a to b the middle lies (k).
 */
export function carOnRoute(r, s, car, out = {}) {
  const a = routePoint(r, s - car.front, out.a ||= {}), b = routePoint(r, s - car.rear, out.b ||= {});
  out.k = (car.len / 2 - car.front) / (car.rear - car.front);
  out.x = a.x + (b.x - a.x) * out.k; out.z = a.z + (b.z - a.z) * out.k;
  out.yaw = Math.atan2(a.x - b.x, a.z - b.z);
  return out;
}

// Distance along a route of the point nearest (x, z), and how far off it lies
export function project(r, x, z) {
  let best = { s: 0, d: Infinity };
  for (let i = 1; i < r.pts.length; i++) {
    const { t, d } = onSegment(r.pts[i - 1], r.pts[i], x, z);
    if (d < best.d) best = { s: r.cum[i - 1] + (r.cum[i] - r.cum[i - 1]) * t, d };
  }
  return best;
}

/**
 * The line: { south, north } routes (each runs in its direction of travel, from s = 0 at its entry into the map) and
 * the stations in southbound order: [{ name, kind, south: s, north: s, loop }], `loop` when the two directions stand on
 * different tracks there (a passing loop: trains may cross). `inside(x, z)`: whether a place lies on the map.
 */
export function buildLine(railways, stations, inside = inMap) {
  const nodes = trackGraph(railways);
  if (!nodes.length) return null;
  // The ends: the northernmost dead end of the track network through Davos Platz, and the points behind Filisur's station
  const platz = stations.find((s) => s.name === 'Davos Platz') || { x: 0, z: 0 };
  let seed = 0;
  nodes.forEach((n, i) => { if (Math.hypot(n.x - platz.x, n.z - platz.z) < Math.hypot(nodes[seed].x - platz.x, nodes[seed].z - platz.z)) seed = i; });
  const reached = new Uint8Array(nodes.length), stack = [seed];
  reached[seed] = 1;
  while (stack.length) for (const e of nodes[stack.pop()].edges) if (!reached[e.to]) { reached[e.to] = 1; stack.push(e.to); }
  const ends = nodes.map((n, i) => i).filter((i) => reached[i] && nodes[i].edges.length === 1);
  const north = ends.reduce((a, b) => (nodes[b].z < nodes[a].z ? b : a));
  const away = (i) => Math.hypot(nodes[i].x - FILISUR_END.x, nodes[i].z - FILISUR_END.z);
  let south = seed;
  nodes.forEach((n, i) => { if (reached[i] && away(i) < away(south)) south = i; });
  const sPath = shortestPath(nodes, north, south);
  if (!sPath) return null;
  const used = new Set(sPath.map((e) => `${e.u}/${e.to}`));
  const nPath = shortestPath(nodes, south, north, (a, b) => (used.has(`${b}/${a}`) ? 1.6 : 1));
  if (!nPath) return null;
  const southbound = route(nodes, sPath), northbound = route(nodes, nPath);
  const list = [];
  for (const st of stations) {
    const a = project(southbound, st.x, st.z), b = project(northbound, st.x, st.z);
    if (a.d > 40 || b.d > 40) continue;
    // Do the two routes run apart around the station's platform?
    const p = routePoint(southbound, a.s), q = routePoint(northbound, b.s);
    list.push({ name: st.name, kind: st.kind, south: a.s, north: b.s, loop: Math.hypot(p.x - q.x, p.z - q.z) > 2.5 });
  }
  list.sort((p, q) => p.south - q.south);
  return { south: southbound, north: northbound, stations: list, inside };
}

/**
 * The Albula line beside it: { south (up to Bergün), north (down to Thusis) } over the same single track, and its stations as
 * buildLine's. On tracks of its own everywhere: in Filisur it runs at least 9 m from the Davos line's. Null without it.
 */
export function buildAlbula(railways, stations) {
  const nodes = trackGraph(railways), nearest = (p) => nodes.reduce((a, n, i) => (Math.hypot(n.x - p.x, n.z - p.z) < Math.hypot(nodes[a].x - p.x, nodes[a].z - p.z) ? i : a), 0);
  if (!nodes.length) return null;
  const [west, east] = ALBULA_ENDS.map(nearest), up = shortestPath(nodes, west, east), down = up && shortestPath(nodes, east, west);
  if (!down) return null;
  const south = route(nodes, up), north = route(nodes, down), list = [];
  for (const st of stations) {
    const a = project(south, st.x, st.z), b = project(north, st.x, st.z);
    if (a.d < 40 && b.d < 40) list.push({ name: st.name, kind: st.kind, south: a.s, north: b.s, loop: false });
  }
  return { south, north, stations: list.sort((p, q) => p.south - q.south), inside: () => true };
}
