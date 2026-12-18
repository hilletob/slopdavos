// The ways a car takes between a parking bay beside a street and the street's lane (js/parking-traffic.js): pulling out
// of a bay along the street, backing out of one across it, nosing out of one it stands in tail first; and driving into
// a bay nose first. Pure geometry (no three.js), shared by the game and the tests.
//
// A lane here: the point of its centre line nearest the bay ({ x, z }: the foot) and its direction of travel
// ({ dx, dz }, a unit vector). A heading is the game's: the car faces (sin, cos). A path: { pts: [{ x, z, heading, d }],
// len, reverse, curveFrom } with d the metres driven so far and curveFrom where the turn begins (before it the car
// runs straight along the lane).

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

/**
 * Out of the bay: the car ({ x, z, heading }) onto the lane. Returns the path and `along`, where on the lane it ends
 * (m from the foot, in the direction of travel; negative: before it), or null for a car standing along the street but
 * against its traffic.
 */
export function leavePath(car, foot, lane) {
  const f = { x: Math.sin(car.heading), z: Math.cos(car.heading) }, d = { x: lane.dx, z: lane.dz };
  const ux = foot.x - car.x, uz = foot.z - car.z, D = Math.hypot(ux, uz);
  const align = f.x * d.x + f.z * d.z;
  const pts = [];
  if (Math.abs(align) > ALONG) {
    if (align < 0) return null;
    const L = Math.min(14, Math.max(9, 3 * D));
    curve(pts, car, f, { x: foot.x + d.x * L, z: foot.z + d.z * L }, d, L * 0.4, L * 0.4, false);
    return { ...measured(pts, false), along: L };
  }
  const R = Math.max(D, 5), k = R * 0.55;
  if (f.x * ux + f.z * uz > 0) { // nose to the street: out forwards, turning into the direction of travel
    curve(pts, car, f, { x: foot.x + d.x * R, z: foot.z + d.z * R }, d, k, k, false);
    return { ...measured(pts, false), along: R };
  }
  // tail to the street: backed out, the tail swinging against the traffic so that the nose ends up with it
  const back = { x: -f.x, z: -f.z }, up = { x: -d.x, z: -d.z };
  curve(pts, car, back, { x: foot.x + up.x * R, z: foot.z + up.z * R }, up, k, k, true);
  return { ...measured(pts, true), along: -R };
}

/**
 * Into the bay ({ x, z, heading: its axis, either way }) nose first, from `run` m of straight lane before the turn.
 * Returns the path, `along` where on the lane it starts (negative: before the foot) and `heading`, how the car stands
 * in the bay at the end.
 */
export function arrivePath(bay, foot, lane, run = 12) {
  const d = { x: lane.dx, z: lane.dz };
  let a = { x: Math.sin(bay.heading), z: Math.cos(bay.heading) };
  const ux = bay.x - foot.x, uz = bay.z - foot.z, D = Math.hypot(ux, uz);
  const along = Math.abs(a.x * d.x + a.z * d.z) > ALONG;
  // (along the street: facing with the traffic; across it: nose away from the street)
  if ((along ? a.x * d.x + a.z * d.z : a.x * ux + a.z * uz) < 0) a = { x: -a.x, z: -a.z };
  const R = along ? Math.min(14, Math.max(9, 3 * D)) : Math.max(D, 5), k = along ? R * 0.4 : R * 0.55;
  const start = { x: foot.x - d.x * R, z: foot.z - d.z * R };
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
