// The ways a car takes between a parking bay beside a street and the street's lane (js/parking-traffic.js): pulling out
// of a bay along the street, backing out of one across it, nosing out of one it stands in tail first; and driving into
// a bay nose first. Pure geometry (no three.js), shared by the game and the tests.
//
// A lane here: the point of its centre line nearest the bay ({ x, z }: the foot) and its direction of travel
// ({ dx, dz }, a unit vector). A heading is the game's: the car faces (sin, cos). A path: { pts: [{ x, z, heading, d }],
// len, reverse, curveFrom } with d the metres driven so far and curveFrom where the turn begins (before it the car
// runs straight along the lane).
//
// A bay deeper in a car park has a way of several corners: searchWay finds it over the ground the caller calls drivable
// (the mapped driveway, the car park's asphalt), roundedPath drives it round its corners as tightly as a car turns.

const STEP = 0.3; // m between the points of a path
/** How much a bay may be turned from the street and still count as lying along it (the cosine) */
const ALONG = 0.75;

// A cubic curve from p0 leaving along m0 to p1 arriving along m1 (unit vectors, k0 and k1 m of lead), as points
function curve(pts, p0, m0, p1, m1, k0, k1, reverse) {
  const c1x = p0.x + m0.x * k0, c1z = p0.z + m0.z * k0, c2x = p1.x - m1.x * k1, c2z = p1.z - m1.z * k1;
  const rough = Math.hypot(p1.x - p0.x, p1.z - p0.z) + k0 + k1;
  const n = Math.max(8, Math.ceil(rough / STEP));
  const turn = reverse ? Math.PI : 0;
  for (let i = pts.length ? 1 : 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * u * p0.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * p1.x;
    const z = u * u * u * p0.z + 3 * u * u * t * c1z + 3 * u * t * t * c2z + t * t * t * p1.z;
    const tx = 3 * u * u * (c1x - p0.x) + 6 * u * t * (c2x - c1x) + 3 * t * t * (p1.x - c2x);
    const tz = 3 * u * u * (c1z - p0.z) + 6 * u * t * (c2z - c1z) + 3 * t * t * (p1.z - c2z);
    pts.push({ x, z, heading: Math.atan2(tx, tz) + turn, d: 0 });
  }
}
function measured(pts, reverse, curveFrom = 0) {
  for (let i = 1; i < pts.length; i++) pts[i].d = pts[i - 1].d + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return { pts, len: pts[pts.length - 1].d, reverse, curveFrom };
}

const straightOn = (foot, lane) => (along) => ({ x: foot.x + lane.dx * along, z: foot.z + lane.dz * along, dx: lane.dx, dz: lane.dz });

/**
 * Out of the bay: the car ({ x, z, heading }) onto the lane. Returns the path and `along`, where on the lane it ends
 * (m from the foot, in the direction of travel; negative: before it), or null for a car standing along the street but
 * against its traffic. `place(along)`: the lane there ({ x, z, dx, dz }, null where it ends) where it does not run straight.
 */
export function leavePath(car, foot, lane, place = straightOn(foot, lane)) {
  const f = { x: Math.sin(car.heading), z: Math.cos(car.heading) }, d = { x: lane.dx, z: lane.dz };
  const ux = foot.x - car.x, uz = foot.z - car.z, D = Math.hypot(ux, uz);
  const align = f.x * d.x + f.z * d.z;
  const pts = [];
  if (Math.abs(align) > ALONG) {
    if (align < 0) return null;
    const L = Math.min(14, Math.max(9, 3 * D));
    const to = place(L);
    if (!to) return null;
    curve(pts, car, f, to, { x: to.dx, z: to.dz }, L * 0.4, L * 0.4, false);
    return { ...measured(pts, false), along: L };
  }
  const R = Math.max(D, 5), k = R * 0.55;
  if (f.x * ux + f.z * uz > 0) { // nose to the street: out forwards, turning into the direction of travel
    const to = place(R);
    if (!to) return null;
    curve(pts, car, f, to, { x: to.dx, z: to.dz }, k, k, false);
    return { ...measured(pts, false), along: R };
  }
  // tail to the street: backed out, the tail swinging against the traffic so that the nose ends up with it
  const back = { x: -f.x, z: -f.z }, to = place(-R);
  if (!to) return null;
  curve(pts, car, back, to, { x: -to.dx, z: -to.dz }, k, k, true);
  return { ...measured(pts, true), along: -R };
}

/**
 * Into the bay ({ x, z, heading: its axis, either way }) nose first, from `run` m of straight lane before the turn.
 * Returns the path, `along` where on the lane it starts (negative: before the foot) and `heading`, how the car stands
 * in the bay at the end. (`place`: as leavePath's.)
 */
export function arrivePath(bay, foot, lane, run = 12, place = straightOn(foot, lane)) {
  let d = { x: lane.dx, z: lane.dz };
  let a = { x: Math.sin(bay.heading), z: Math.cos(bay.heading) };
  const ux = bay.x - foot.x, uz = bay.z - foot.z, D = Math.hypot(ux, uz);
  const along = Math.abs(a.x * d.x + a.z * d.z) > ALONG;
  // (along the street: facing with the traffic; across it: nose away from the street)
  if ((along ? a.x * d.x + a.z * d.z : a.x * ux + a.z * uz) < 0) a = { x: -a.x, z: -a.z };
  const R = along ? Math.min(14, Math.max(9, 3 * D)) : Math.max(D, 5), k = along ? R * 0.4 : R * 0.55;
  const start = place(-R);
  if (!start) return null;
  d = { x: start.dx, z: start.dz };
  const pts = [];
  const n = Math.max(1, Math.ceil(run / STEP));
  const heading = Math.atan2(d.x, d.z);
  for (let i = 0; i < n; i++) pts.push({ x: start.x - d.x * run * (1 - i / n), z: start.z - d.z * run * (1 - i / n), heading, d: 0 });
  pts.push({ x: start.x, z: start.z, heading, d: 0 });
  curve(pts, start, d, bay, a, k, k, false);
  return { ...measured(pts, false, run), along: -(R + run), heading: Math.atan2(a.x, a.z) };
}

/** Where the car is after `dist` m of the path: out = { x, z, heading } */
export function pathAt(path, dist, out = {}) {
  const pts = path.pts;
  if (dist <= 0) return Object.assign(out, { x: pts[0].x, z: pts[0].z, heading: pts[0].heading });
  if (dist >= path.len) { const p = pts[pts.length - 1]; return Object.assign(out, { x: p.x, z: p.z, heading: p.heading }); }
  let lo = 0, hi = pts.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (pts[mid].d <= dist) lo = mid; else hi = mid; }
  const a = pts[lo], b = pts[hi], t = (dist - a.d) / (b.d - a.d || 1);
  let dh = b.heading - a.heading;
  dh -= Math.round(dh / (Math.PI * 2)) * Math.PI * 2;
  out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t; out.heading = a.heading + dh * t;
  return out;
}

/** The speed (m/s) a car may have `rest` m before a point it must pass at `target` m/s, braking at `brake` m/s² */
export const speedBefore = (rest, target, brake) => Math.sqrt(target * target + 2 * brake * Math.max(0, rest));

const RADIUS = 5.5, TIGHTEST = 3.7; // m: the bends a car takes at ease and at full lock (its middle)
/**
 * A way through `points` ([{ x, z }]), its corners rounded; null where one is too tight for a car. `reverse`: driven
 * backwards. `radius`: how wide the bends are where there is room.
 */
export function roundedPath(points, reverse = false, radius = RADIUS) {
  const p = [];
  for (const q of points) if (!p.length || Math.hypot(q.x - p[p.length - 1].x, q.z - p[p.length - 1].z) > 0.05) p.push(q);
  const n = p.length - 1;
  if (n < 1) return null;
  const len = [], dir = [];
  for (let i = 0; i < n; i++) {
    const dx = p[i + 1].x - p[i].x, dz = p[i + 1].z - p[i].z;
    len.push(Math.hypot(dx, dz));
    dir.push({ x: dx / len[i], z: dz / len[i] });
  }
  // How much of the way before and after a corner its bend takes: where two of them want the same stretch, each gets
  // what the tightest bend needs and its share of the rest
  const angle = [0], want = [0];
  for (let i = 1; i < n; i++) {
    const a = dir[i - 1], b = dir[i];
    angle.push(Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)));
    if (angle[i] > 2.4) return null;
    want.push(radius * Math.tan(angle[i] / 2));
  }
  angle.push(0); want.push(0);
  const share = (l, i, k) => {
    if (want[i] + want[k] <= l) return want[i];
    const a = want[i] * TIGHTEST / radius, b = want[k] * TIGHTEST / radius;
    return a + b >= l ? l * a / (a + b) : a + (l - a - b) * a / (a + b);
  };
  const pts = [];
  let from = p[0];
  const straight = (to) => {
    const d = Math.hypot(to.x - from.x, to.z - from.z), k = Math.ceil(d / STEP), i = pts.length ? 1 : 0;
    const heading = d > 1e-6 ? Math.atan2(to.x - from.x, to.z - from.z) + (reverse ? Math.PI : 0) : 0;
    if (d > 1e-3) for (let j = i; j <= k; j++) pts.push({ x: from.x + (to.x - from.x) * j / k, z: from.z + (to.z - from.z) * j / k, heading, d: 0 });
    from = to;
  };
  for (let i = 1; i < n; i++) {
    const t = Math.min(share(len[i - 1], i, i - 1), share(len[i], i, i + 1));
    if (angle[i] > 0.12 && t / Math.tan(angle[i] / 2) < TIGHTEST - 0.01) return null;
    if (angle[i] < 1e-3) continue;
    const a = dir[i - 1], b = dir[i], end = { x: p[i].x + b.x * t, z: p[i].z + b.z * t };
    straight({ x: p[i].x - a.x * t, z: p[i].z - a.z * t });
    const k = 4 / 3 * Math.tan(angle[i] / 4) * t / Math.tan(angle[i] / 2);
    curve(pts, from, a, end, b, k, k, reverse);
    from = end;
  }
  straight(p[n]);
  return pts.length > 1 ? measured(pts, reverse) : null;
}

/** `path` with the way along `points` driven before it (they end where it begins): curveFrom is where the path begins */
export function withRunUp(points, path) {
  const run = roundedPath(points), pts = [];
  if (run) pts.push(...run.pts);
  else for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP)), heading = Math.atan2(b.x - a.x, b.z - a.z);
    for (let k = i > 1 ? 1 : 0; k <= n; k++) pts.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n, heading, d: 0 });
  }
  const from = pts.length - 1;
  const all = measured([...pts, ...path.pts.slice(1).map((p) => ({ ...p }))], false);
  return { ...path, ...all, curveFrom: all.pts[from].d };
}

// A search's tables (~850 KB), kept for the next one: dozens of searches follow each other. One that is running has them for
// itself, a second beside it gets its own; one given up half-way simply lets them go.
let spare = null;
const TURNS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
/**
 * The cheapest way over a 1 m grid from `start` to the nearest place where `goal(x, z)` gives something, over ground
 * that costs `cost(x, z)` a metre (1 a driveway or a car park, more where a car would rather not, 0 where it cannot).
 * A generator, so that the caller spreads the search over the frames: it yields now and then, and returns
 * { points, goal, cost } with the way pulled straight, or null.
 */
export function* searchWay(start, cost, goal, limit = 110) {
  const tables = spare || { costs: new Float32Array(CELLS), best: new Float32Array(CELLS), from: new Int32Array(CELLS), done: new Uint8Array(CELLS) };
  spare = null;
  const found = yield* search(tables, start, cost, goal, limit);
  spare = tables;
  return found;
}
const W = 256, H = W / 2, CELLS = W * W;
function* search({ costs, best, from, done }, start, cost, goal, limit) {
  const X = (k) => start.x + (k >> 8) - H, Z = (k) => start.z + (k & 255) - H;
  costs.fill(-1); best.fill(Infinity); from.fill(-1); done.fill(0);
  const costAt = (k) => (costs[k] < 0 ? (costs[k] = cost(X(k), Z(k))) : costs[k]);
  // (a heap of cells by their cost so far)
  const heap = [], keys = [];
  const push = (g, k) => {
    let i = heap.length;
    heap.push(k); keys.push(g);
    while (i) { const q = (i - 1) >> 1; if (keys[q] <= g) break; heap[i] = heap[q]; keys[i] = keys[q]; i = q; }
    heap[i] = k; keys[i] = g;
  };
  const pop = () => {
    const top = heap[0], k = heap.pop(), g = keys.pop(), n = heap.length;
    if (n) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && keys[c + 1] < keys[c]) c++; if (keys[c] >= g) break; heap[i] = heap[c]; keys[i] = keys[c]; i = c; }
      heap[i] = k; keys[i] = g;
    }
    return top;
  };
  const middle = H * W + H;
  if (!costAt(middle)) return null;
  best[middle] = 0;
  push(0, middle);
  let end = -1, found = null, looked = 0;
  while (heap.length) {
    const k = pop();
    if (done[k]) continue;
    done[k] = 1;
    if ((found = goal(X(k), Z(k)))) { end = k; break; }
    if (++looked % 6 === 0) yield;
    const i = k >> 8, j = k & 255, here = costAt(k);
    if (i < 1 || j < 1 || i > W - 2 || j > W - 2) continue;
    for (const [a, b] of TURNS) {
      const q = k + a * W + b;
      if (done[q]) continue;
      const c = costAt(q);
      if (!c || (a && b && (!costAt(k + a * W) || !costAt(k + b)))) continue;
      const g = best[k] + (here + c) / 2 * (a && b ? Math.SQRT2 : 1);
      if (g < limit && g < best[q]) { best[q] = g; from[q] = k; push(g, q); }
    }
  }
  if (end < 0) return null;
  const cells = [];
  for (let k = end; k >= 0; k = from[k]) cells.push(k);
  cells.reverse();
  // Pulled straight: from each point on to the farthest one that a straight line reaches over ground hardly dearer
  // (a corner cut over a yard's edge)
  const straight = (a, b) => {
    let dear = 0;
    for (let k = a; k <= b; k++) dear += costAt(cells[k]);
    dear /= b - a + 1;
    const i = cells[a] >> 8, j = cells[a] & 255, di = (cells[b] >> 8) - i, dj = (cells[b] & 255) - j, n = Math.max(1, Math.ceil(Math.hypot(di, dj))), most = dear * (n + 1) + 16;
    let sum = 0;
    for (let k = 0; k <= n; k++) { const c = costAt(Math.round(i + di * k / n) * W + Math.round(j + dj * k / n)); if (!c || (sum += c) > most) return false; }
    return true;
  };
  const points = [];
  for (let a = 0; ;) {
    points.push({ x: X(cells[a]), z: Z(cells[a]) });
    if (a >= cells.length - 1) break;
    let b = Math.min(cells.length - 1, a + 60);
    while (b > a + 1 && !straight(a, b)) { b -= b - a > 20 ? 3 : 1; yield; }
    a = b;
  }
  return { points, goal: found, cost: best[end] };
}
