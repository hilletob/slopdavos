import { msg } from './messages.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { clamp, dist2d, pct, share } from './missions-data-blaulicht.js';

// js/missions-data-oelwehr.js
// The oil on the lake (js/missions-data.js spreads OELWEHR_MISSIONS into MISSIONS; js/missions-oelwehr.js is the runtime:
// the boat, the boom, the film on the water). No three.js and no DOM in here: tests/missions-oelwehr.test.mjs plays it.
//
//   feuerwehr-oelsperre   A summer's afternoon on the Davosersee: a film of oil drifts before the wind towards the Strandbad.
//                         The brigade's workboat lies at the boathouse on the east shore. The player steers it, the boom
//                         runs off the reel behind him: the start buoy over board (E), then round the slick and back to the
//                         buoy, before the boom is at its end. It holds the oil as long as nobody drags it: pulled fast
//                         against the oil it lets it slip under. What reaches the shore is lost. Then the skimmer: a
//                         float with a pump, steered inside the ring. Where the film is thick it draws oil, where it is
//                         thin mostly water, and the tank is only so large.
//
// The lake's outline, the Strandbad and the boathouse are OpenStreetMap's (w957218565, w32652135). That the wind comes from the north in
// the afternoon is what the lake's sailors go by. The oil, where it comes from and that the brigade keeps a boat at the
// boathouse are made up.

const LAKE = DAVOS_DATA.water.find((w) => w.name === 'Davosersee').ring;
/** The boathouse on the east shore; where the boat lies before it, its bow to the lake */
export const BOATHOUSE = { x: 1679, z: -2336 };
export const START = { x: 1664, z: -2341, heading: -1.75 };
export const LEVEL = 0.4; // (the lake's surface: the origin of heights is the lake's)
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], zi = r[i + 1], xj = r[j], zj = r[j + 1]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
// (what of the shore lies near here: the pieces the boat, the oil and the boom can come to)
const SHORE = (() => { const out = []; for (let i = 0; i < LAKE.length; i += 2) { const j = (i + 2) % LAKE.length, a = [LAKE[i], LAKE[i + 1], LAKE[j], LAKE[j + 1]]; if (Math.max(a[1], a[3]) > -2620 && a[0] > 1290) out.push(a); } return out; })();
/** The shore nearest (x, z): { d, x, z, water } */
export function shoreAt(x, z) {
  let d = 1e9, px = x, pz = z;
  for (const [ax, az, bx, bz] of SHORE) { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), qx = ax + dx * t, qz = az + dz * t, q = Math.hypot(x - qx, z - qz); if (q < d) { d = q; px = qx; pz = qz; } }
  return { d, x: px, z: pz, water: inRing(LAKE, x, z) };
}

export const OIL = {
  n: 260, at: { x: 1585, z: -2392 }, a: 30, b: 13, turn: 0.5, tongue: { n: 48, x: 17, z: 25, r: 7.5 }, // the blobs, the middle of the slick, its half axes (m), how it lies; a tongue that has torn off ahead of it
  wind: { x: 0.15, z: 0.47 }, veer: 0.1, spread: 0.05, near: 1.7, // m/s: the film's drift, how the wind wavers, how it creeps apart
  // the boat: m/s, with the boom behind it slower; how it answers
  boat: { top: 8.2, tow: 4.6, back: 2.2, accel: 2.6, drag: 0.55, turn: 0.95, radius: 1.6 },
  boom: { length: 176, seg: 2, hook: 4.2, drift: 0.55, slip: 0.62, slipRate: 0.9 }, // m; m/s a stretch may move against the oil before it slips under
  // the skimmer: m/s, how wide it draws, what it pumps (tank units a second), blobs a second where the film is full thick
  skim: { speed: 5.2, reach: 3.0, pump: 1.0, take: 5, full: 15, tank: 56 },
  shoreS: 2.2, // (m from the shore, where the film sticks)
  ducks: { n: 6, at: { x: 1604, z: -2356 }, home: { x: 1668, z: -2372 }, fear: 9, safe: 17, speed: 3 }
};
export const POINTS = { oil: 1500, close: 250, slack: 1.6, clean: 3, ducks: 150, time: 500, timeFast: 120, timeSlow: 330, leak: 0 };

const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export function createLake(seed = 4711) {
  const r = rnd(seed), O = OIL, c = Math.cos(O.turn), s = Math.sin(O.turn);
  const blobs = Array.from({ length: O.n }, (_, i) => { const a = r() * Math.PI * 2, q = Math.sqrt(r()), T = i < O.tongue.n ? O.tongue : null, u = Math.cos(a) * q * (T ? T.r : O.a), v = Math.sin(a) * q * (T ? T.r : O.b); return { x: O.at.x + (T ? T.x : 0) + u * c - v * s, z: O.at.z + (T ? T.z : 0) + u * s + v * c, k: r(), on: true, lost: false, in: false }; });
  return {
    t: 0, x: START.x, z: START.z, h: START.heading, v: 0, yaw: 0, phase: 'boat', // boat → tow → skim → done
    blobs, boom: [], paid: 0, ends: null, closed: false, ring: null, area: 0, tension: 0, slipT: 0,
    skim: null, tank: 0, taken: 0, water: 0, lost: 0, out: 0, density: 0, ducks: Array.from({ length: O.ducks.n }, (_, i) => ({ x: O.ducks.at.x + (i % 3) * 1.3, z: O.ducks.at.z + Math.floor(i / 3) * 1.5, h: 0.4, oiled: false, v: 0 })), horn: 0, safe: false,
    events: []
  };
}
export const drifting = (g) => g.blobs.reduce((n, b) => n + (b.on && !b.lost ? 1 : 0), 0);
export const held = (g) => (g.ring ? g.blobs.reduce((n, b) => n + (b.on && b.in ? 1 : 0), 0) : 0);

const _w = { x: 0, z: 0 };
/** The wind on the film at time t */
export const windAt = (t, O = OIL) => { const a = O.veer * 6 * Math.sin(t * 0.11) + O.veer * 3 * Math.sin(t * 0.31 + 1), c = Math.cos(a), s = Math.sin(a), k = 1 + 0.18 * Math.sin(t * 0.23); _w.x = (O.wind.x * c - O.wind.z * s) * k; _w.z = (O.wind.x * s + O.wind.z * c) * k; return _w; };
/** Does the step a → b cross the stretch p → q? { t (along p → q), side } */
function crosses(ax, az, bx, bz, px, pz, qx, qz) {
  const rx = bx - ax, rz = bz - az, sx = qx - px, sz = qz - pz, d = rx * sz - rz * sx;
  if (Math.abs(d) < 1e-9) return -1;
  const u = ((px - ax) * sz - (pz - az) * sx) / d, v = ((px - ax) * rz - (pz - az) * rx) / d;
  return u >= -0.02 && u <= 1.02 && v >= 0 && v <= 1 ? v : -1;
}

/** One step. `input`: { gas (-1..1), steer (+ left), act (E once), horn (held), x, z (the way of the skimmer, world) } */
export function stepLake(g, dt, input, O = OIL) {
  if (g.phase === 'done') return;
  g.t += dt;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o });
  const wind = windAt(g.t, O);
  if (g.phase === 'skim') stepSkim(g, dt, input, O, ev); else stepBoat(g, dt, input, O, ev);
  stepBoom(g, dt, wind, O);
  stepOil(g, dt, wind, O, ev);
  stepDucks(g, dt, input, O, ev);
}
function stepBoat(g, dt, input, O, ev) {
  const B = O.boat, tow = g.phase === 'tow', load = tow ? clamp(g.paid / O.boom.length, 0, 1) : 0, top = tow ? B.top + (B.tow - B.top) * (0.45 + 0.55 * load) : B.top;
  const gas = clamp(input.gas || 0, -1, 1), want = gas > 0 ? gas * top : gas * B.back;
  g.v += (want - g.v) * Math.min(1, dt * (Math.abs(want) > Math.abs(g.v) ? B.accel * 0.35 : B.drag));
  // (a boat steers by its way through the water)
  const bite = clamp(Math.abs(g.v) / 2.2, 0.12, 1) * (tow ? 0.85 : 1);
  g.yaw += (clamp(input.steer || 0, -1, 1) * B.turn * bite * (g.v < -0.2 ? -1 : 1) - g.yaw) * Math.min(1, dt * 3.2);
  g.h += g.yaw * dt;
  const px = g.x, pz = g.z;
  g.x += Math.sin(g.h) * g.v * dt; g.z += Math.cos(g.h) * g.v * dt;
  const q = shoreAt(g.x, g.z), r = B.radius;
  if (!q.water || q.d < r) { // (run up the shore: pushed off)
    const k = q.water ? 1 : -1, dx = ((g.x - q.x) / (q.d || 1)) * k, dz = ((g.z - q.z) / (q.d || 1)) * k;
    if (q.water || q.d < 6) { g.x = q.x + dx * r; g.z = q.z + dz * r; } else { g.x = px; g.z = pz; }
    if (g.v > 2) ev('shore');
    g.v *= 0.3;
  }
  if (input.act && !g.acted) {
    if (g.phase === 'boat') {
      g.phase = 'tow'; g.start = { x: g.x, z: g.z }; g.boom = [{ x: g.x, z: g.z, px: g.x, pz: g.z }]; g.paid = 0; ev('buoy');
    } else if (tow && g.paid > 24 && dist2d(g, g.boom[0]) < O.boom.hook) close(g, ev, O);
    else if (tow && g.paid < 24 && dist2d(g, g.boom[0]) < 14) { g.phase = 'boat'; g.boom = []; g.paid = 0; ev('back'); } // (the buoy in again)
  }
  g.acted = !!input.act;
}
/** The two ends hooked together: whatever oil lies inside is held */
function close(g, ev, O) {
  const B = g.boom;
  B.push({ x: B[0].x, z: B[0].z, px: B[0].x, pz: B[0].z });
  g.closed = true; g.paid = Math.min(O.boom.length, g.paid + 2);
  mark(g);
  const n = held(g), all = drifting(g);
  g.closeT = g.t; g.closeShare = n / O.n; g.spare = Math.max(0, O.boom.length - g.paid);
  if (n < O.n * 0.12) { // (nearly nothing in it: the boom comes in again)
    g.closed = false; g.ring = null; g.boom = []; g.paid = 0; g.phase = 'boat'; for (const b of g.blobs) b.in = false; ev('empty');
    return;
  }
  g.phase = 'skim'; g.v = 0; g.yaw = 0;
  let mx = 0, mz = 0; for (const b of g.blobs) if (b.on && b.in) { mx += b.x / n; mz += b.z / n; }
  g.skim = { x: mx, z: mz, vx: 0, vz: 0 }; g.start0 = n;
  ev('closed', { share: n / O.n, all });
}
/** Which blobs lie inside the closed ring */
function mark(g) {
  const r = g.ring = g.boom.flatMap((p) => [p.x, p.z]);
  let A = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; A += r[i] * r[j + 1] - r[j] * r[i + 1]; }
  g.area = Math.abs(A / 2);
  for (const b of g.blobs) if (b.on && !b.lost) b.in = inRing(r, b.x, b.z);
}

/** The boom: floats on a line, dragged by the boat, lying in the water else; it drifts a little with the wind */
function stepBoom(g, dt, wind, O) {
  const B = g.boom, S = O.boom.seg;
  if (!B.length) return;
  if (g.closed) return drawIn(g, dt);
  const damp = Math.exp(-dt * 2.6), k = O.boom.drift * (1 - damp) * dt; // (the water takes it along, a little slower than the film)
  for (const p of B) { const vx = (p.x - p.px) * damp, vz = (p.z - p.pz) * damp; p.px = p.x; p.pz = p.z; p.x += vx + wind.x * k; p.z += vz + wind.z * k; }
  if (g.phase === 'tow') {
    // off the reel over the stern, while there is some
    const sx = g.x - Math.sin(g.h) * 2.3, sz = g.z - Math.cos(g.h) * 2.3;
    let last = B[B.length - 1];
    while (Math.hypot(sx - last.x, sz - last.z) > S && g.paid + S <= O.boom.length) { const d = Math.hypot(sx - last.x, sz - last.z); last = { x: last.x + ((sx - last.x) / d) * S, z: last.z + ((sz - last.z) / d) * S }; last.px = last.x; last.pz = last.z; B.push(last); g.paid += S; }
    g.tail = { x: sx, z: sz };
    // at its end: the boat drags the whole of it
    const d = Math.hypot(sx - last.x, sz - last.z);
    g.tension = g.paid + S > O.boom.length ? clamp((d - S * 0.5) / S, 0, 1) : 0;
    if (g.tension > 0 && d > S) { const k = (d - S) / d; last.x += (sx - last.x) * k; last.z += (sz - last.z) * k; g.v *= 1 - Math.min(0.5, dt * 1.6); }
  } else g.tension = 0;
  // (the line does not stretch: over the whole of it a few times)
  const n = B.length;
  for (let it = 0; it < 6; it++) {
    for (let i = 1; i < n; i++) {
      const a = B[i - 1], b = B[i], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-6;
      if (d <= S) continue;
      const k = ((d - S) / d) * 0.5, fixA = i === 1 ? 0.25 : 1;
      a.x += dx * k * fixA; a.z += dz * k * fixA; b.x -= dx * k; b.z -= dz * k;
    }
  }
  for (const p of B) { const q = shoreAt(p.x, p.z); if (!q.water && q.d < 8) { p.x = q.x; p.z = q.z; } }
}
/** The ring hooked together: the mate draws it in as it empties, rounder and smaller, so that the oil lies thicker */
function drawIn(g, dt) {
  const B = g.boom, n = B.length - 1, r = g.ring;
  let cx = 0, cz = 0;
  for (let i = 0; i < n; i++) { cx += B[i].x / n; cz += B[i].z / n; }
  const R = Math.sqrt(Math.max(110, 40 * Math.sqrt(held(g))) / Math.PI), k = Math.min(1, dt * 0.085), now = Math.sqrt(g.area / Math.PI);
  if (g.round === undefined) { let t = 0; for (let i = 0; i < n; i++) { const p = B[i], q = B[(i + 1) % n], d = Math.atan2(q.x - cx, q.z - cz) - Math.atan2(p.x - cx, p.z - cz); t += d - Math.round(d / (Math.PI * 2)) * Math.PI * 2; } g.round = t < 0 ? -1 : 1; g.round0 = Math.atan2(B[0].x - cx, B[0].z - cz); }
  let A = 0;
  for (let i = 0; i <= n; i++) {
    const p = B[i], a = g.round0 + (g.round * i * Math.PI * 2) / n, w = Math.min(R, now);
    p.px = p.x; p.pz = p.z;
    p.x += (cx + Math.sin(a) * w - p.x) * k; p.z += (cz + Math.cos(a) * w - p.z) * k;
    r[i * 2] = p.x; r[i * 2 + 1] = p.z;
  }
  for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; A += r[i] * r[j + 1] - r[j] * r[i + 1]; }
  g.area = Math.abs(A / 2); g.mid = { x: cx, z: cz };
}

/** The point of the boom nearest (x, z) */
function edgeOf(B, x, z) {
  let d = 1e9, out = null;
  for (let i = 1; i < B.length; i++) { const p = B[i - 1], q = B[i], dx = q.x - p.x, dz = q.z - p.z, t = clamp(((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = p.x + dx * t, ez = p.z + dz * t, e = Math.hypot(x - ex, z - ez); if (e < d) { d = e; out = { x: ex, z: ez }; } }
  return out;
}
const GRID = 3;
function stepOil(g, dt, wind, O, ev) {
  const B = g.boom, n = B.length, live = [];
  // (a blob pushes away from the others in its cell: the film creeps apart; packed close it gets thick instead)
  const cells = new Map(), key = (x, z) => Math.floor(x / GRID) * 4096 + Math.floor(z / GRID);
  for (const b of g.blobs) { if (!b.on || b.lost) continue; live.push(b); const k = key(b.x, b.z); let c = cells.get(k); if (!c) cells.set(k, c = { n: 0, x: 0, z: 0 }); c.n++; c.x += b.x; c.z += b.z; }
  let slips = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  let cx = 0, cz = 0;
  for (const p of B) { cx += p.x / n; cz += p.z / n; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  for (const b of live) {
    const c = cells.get(key(b.x, b.z)), w = b.k * 6.283, jig = O.spread * (0.6 + 0.8 * Math.sin(g.t * 0.7 + w * 3));
    let vx = wind.x * (0.86 + 0.28 * b.k) + Math.cos(w + g.t * 0.13) * jig, vz = wind.z * (0.86 + 0.28 * b.k) + Math.sin(w + g.t * 0.13) * jig;
    if (c.n > 1) { const dx = b.x - c.x / c.n, dz = b.z - c.z / c.n, d = Math.hypot(dx, dz) || 1, push = Math.min(0.55, 0.035 * (c.n - 1)); vx += (dx / d) * push; vz += (dz / d) * push; }
    // the boat's wash parts it
    if (g.phase !== 'skim') { const dx = b.x - g.x, dz = b.z - g.z, d = Math.hypot(dx, dz); if (d < 3.2 && d > 0.01) { const k = (3.2 - d) * (0.25 + 0.2 * Math.abs(g.v)); vx += (dx / d) * k; vz += (dz / d) * k; } }
    let nx = b.x + vx * dt, nz = b.z + vz * dt;
    if (g.closed) { // (the ring holds: what would leave it stays at its edge, what is outside stays outside)
      if (nx > x0 - 2 && nx < x1 + 2 && nz > z0 - 2 && nz < z1 + 2 && inRing(g.ring, nx, nz) !== !!b.in) {
        if (b.in) { const e = edgeOf(B, nx, nz), dx = cx - e.x, dz = cz - e.z, d = Math.hypot(dx, dz) || 1; nx = e.x + (dx / d) * 0.35; nz = e.z + (dz / d) * 0.35; } else { nx = b.x; nz = b.z; }
      }
    } else if (n > 1 && nx > x0 - 2 && nx < x1 + 2 && nz > z0 - 2 && nz < z1 + 2) {
      for (let i = 1; i < n; i++) {
        const p = B[i - 1], q = B[i];
        if (Math.abs(p.x - nx) > 3.5 || Math.abs(p.z - nz) > 3.5) continue;
        const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1, ux = dz / L, uz = -dx / L; // (the normal)
        // where the blob lay to the stretch before both moved, and lies now
        const s0 = (b.x - p.px) * ux + (b.z - p.pz) * uz, s1 = (nx - p.x) * ux + (nz - p.z) * uz, along = ((nx - p.x) * dx + (nz - p.z) * dz) / (L * L);
        const cross = along > -0.1 && along < 1.1 && ((s0 > 0 && s1 < 0.12) || (s0 < 0 && s1 > -0.12)) && Math.abs(s0) < 1.8 && Math.abs(s1) < 2.2;
        if (!cross && crosses(b.x, b.z, nx, nz, p.x, p.z, q.x, q.z) < 0) continue;
        // the stretch's own speed against the oil: too fast and it slips under
        const pv = dt > 0 ? Math.abs((p.x - p.px) * ux + (p.z - p.pz) * uz) / dt : 0;
        if (pv > O.boom.slip) { slips++; if (((b.k * 97 + g.t * 3.7) % 1) < O.boom.slipRate * dt * 6) continue; }
        const side = s0 >= 0 ? 1 : -1, to = 0.14 * side, k = to - s1;
        nx += ux * k; nz += uz * k;
      }
    }
    // the shore: there it sticks
    if ((b.see = (b.see || b.k * 0.4) - dt) <= 0) { b.see = 0.4; b.shore = shoreAt(nx, nz); if (!b.shore.water || b.shore.d < O.shoreS) { b.lost = true; b.in = false; g.lost++; b.x = b.shore.x; b.z = b.shore.z; ev('ashore', { n: g.lost }); continue; } }
    b.x = nx; b.z = nz;
  }
  g.slipping = slips > 1;
  if (g.slipping) { if ((g.slipT -= dt) <= 0) { g.slipT = 2.2; ev('slip'); } } else g.slipT = Math.min(g.slipT, 0.4);
  if (g.phase !== 'skim' && g.lost > O.n * 0.45) ev('spoilt');
}

/** The skimmer inside the ring: where the film is thick the pump draws oil, else mostly water */
function stepSkim(g, dt, input, O, ev) {
  const S = O.skim, k = g.skim, L = Math.hypot(input.x || 0, input.z || 0), m = Math.min(1, L);
  k.vx += (((input.x || 0) / (L || 1)) * m * S.speed - k.vx) * Math.min(1, dt * 3); k.vz += (((input.z || 0) / (L || 1)) * m * S.speed - k.vz) * Math.min(1, dt * 3);
  let nx = k.x + k.vx * dt, nz = k.z + k.vz * dt;
  if (!inRing(g.ring, nx, nz)) { nx = k.x; nz = k.z; k.vx *= -0.2; k.vz *= -0.2; }
  k.x = nx; k.z = nz;
  if (g.mid && !inRing(g.ring, k.x, k.z)) { k.x += (g.mid.x - k.x) * Math.min(1, dt * 2); k.z += (g.mid.z - k.z) * Math.min(1, dt * 2); }
  const near = g.blobs.filter((b) => b.on && b.in && Math.hypot(b.x - k.x, b.z - k.z) < S.reach);
  g.density = clamp(near.length / S.full, 0, 1);
  g.pumping = !!input.pump && g.tank < S.tank;
  if (g.pumping) {
    g.tank = Math.min(S.tank, g.tank + S.pump * dt); g.water += S.pump * dt * (1 - g.density);
    g.take = (g.take || 0) + S.take * g.density * dt;
    near.sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z));
    while (g.take >= 1 && near.length) { g.take--; const b = near.shift(); b.on = false; b.in = false; g.taken++; }
    // (what lies near is drawn towards it)
    for (const b of g.blobs) if (b.on && b.in) { const dx = k.x - b.x, dz = k.z - b.z, d = Math.hypot(dx, dz); if (d < 6 && d > 0.4) { b.x += (dx / d) * 0.7 * dt; b.z += (dz / d) * 0.7 * dt; } }
    if (g.tank >= S.tank) ev('full');
  }
  const mile = Math.floor((g.taken / (g.start0 || 1)) * 4);
  if (mile > (g.mile || 0)) { g.mile = mile; if (mile < 4) ev('quarter', { n: mile * 25 }); }
  if (held(g) <= Math.max(3, (g.start0 || 0) * 0.05) || g.tank >= S.tank) { g.phase = 'done'; ev('done'); }
}

/** The ducks before the slick: the horn drives them off */
function stepDucks(g, dt, input, O, ev) {
  const D = O.ducks;
  g.horn = Math.max(0, g.horn - dt);
  if (input.horn && g.horn <= 0) { g.horn = 1.6; ev('horn'); }
  let safe = 0;
  for (const d of g.ducks) {
    if (d.oiled) continue;
    let near = 1e9, nx = 0, nz = 0;
    for (const b of g.blobs) if (b.on && !b.lost) { const q = Math.hypot(b.x - d.x, b.z - d.z); if (q < near) { near = q; nx = b.x; nz = b.z; } }
    if (near < 1.1) { d.oiled = true; ev('duck'); continue; }
    const boat = Math.hypot(g.x - d.x, g.z - d.z), scared = (g.horn > 0 && boat < 45) || boat < D.fear;
    if (scared) { const a = Math.atan2(d.x - nx, d.z - nz), e = Math.atan2(d.x - g.x, d.z - g.z); d.h = Math.atan2(Math.sin(a) * 1.4 + Math.sin(e), Math.cos(a) * 1.4 + Math.cos(e)); d.flee = 2; d.off = true; }
    d.flee = Math.max(0, (d.flee || 0) - dt);
    // (once driven off they make for the bay by the boathouse and stay there)
    const home = Math.hypot(D.home.x - d.x, D.home.z - d.z);
    if (d.off && d.flee <= 0 && home > 4) d.h = Math.atan2(D.home.x - d.x, D.home.z - d.z);
    d.v += ((d.flee > 0 ? D.speed : d.off && home > 4 ? D.speed * 0.6 : 0.1) - d.v) * Math.min(1, dt * 2);
    const x = d.x + Math.sin(d.h) * d.v * dt, z = d.z + Math.cos(d.h) * d.v * dt, q = shoreAt(x, z);
    if (q.water && q.d > 2.5) { d.x = x; d.z = z; } else d.h += 2.4 * dt;
    if (near > D.safe) safe++;
  }
  if (!g.safe && safe && safe === g.ducks.filter((d) => !d.oiled).length && g.ducks.some((d) => d.off)) { g.safe = true; ev('ducksSafe', { n: safe }); }
}

export const OILED = (g) => g.ducks.filter((d) => d.oiled).length;
export function lakePoints(g, O = OIL, P = POINTS) {
  const skim = g.taken / O.n, share0 = g.closeShare || 0;
  return Math.round(P.oil * skim + (g.closed ? P.close * share0 + (g.spare || 0) * P.slack : 0) + ((O.ducks.n - OILED(g)) / O.ducks.n) * (g.safe ? P.ducks : g.closed ? P.ducks * 0.4 : 0)
    + (g.phase === 'done' ? Math.max(0, O.skim.tank - g.water) * P.clean + P.time * share(g.t, P.timeFast, P.timeSlow) * clamp(skim * 1.4, 0, 1) : 0));
}

// --- The mission ---------------------------------------------------------------------------------------------------------------
const LIMIT = 11 * 60000;
const fail = (ctx, g) => (g.phase !== 'skim' && g.phase !== 'done' && g.lost >= OIL.n * 0.45 ? 'The oil lies along the shore of the Strandbad: now it takes shovels and days.' : ctx.t > LIMIT ? 'Too late: the film has come apart all over the lake.' : null);
const share100 = (g, v) => pct((100 * v) / OIL.n);
export function lakeHint(g) {
  if (g.phase === 'boat') {
    if (g.t < 5) return 'Round the slick: it drifts south, towards the Strandbad';
    return g.ducks.some((d) => !d.oiled && g.blobs.some((b) => b.on && !b.lost && Math.hypot(b.x - d.x, b.z - d.z) < 8)) ? msg('The ducks lie in the oil\'s way: sound the horn (B)', 'Die Enten liegen dem Öl im Weg: Gib Horn (B)') : 'E: start buoy over board, a little way off the oil\'s edge';
  }
  if (g.phase === 'tow') {
    if (g.slipping) return 'Too fast: the oil slips under the boom. Slow down!';
    if (g.tension > 0) return 'The boom is at its end: back to the buoy';
    const d = dist2d(g, g.boom[0]);
    if (g.paid > 24 && d < OIL.boom.hook) return 'E: hook the ends together';
    if (g.paid > 100 && d < 30) return 'Slowly up to the buoy';
    return null;
  }
  if (g.phase === 'skim') return g.density > 0.5 ? null : 'Steer the skimmer to where the film is dark and thick';
  return null;
}
const OELWEHR_MISSION = {
  id: 'feuerwehr-oelsperre',
  title: 'Oil on the Davosersee',
  intro: msg('A summer\'s afternoon, and a film of oil drifts before the north wind towards the Strandbad; nobody knows yet where it comes from. The fire brigade\'s workboat lies at the boathouse. Set the start buoy over board (E), run the boom off the reel round the slick and hook it on at the buoy again, before its 176 metres are at an end. Pulled fast against the oil, the boom lets it slip under: there go slowly. Drive the ducks out of its way with the horn (B). Then you steer the skimmer inside the ring and pump with Space: where the film is dark it draws oil, where it is thin only water, and the tank is soon full.', 'Ein Sommernachmittag, und ein Ölfilm treibt vor dem Nordwind aufs Strandbad zu; woher er kommt, weiss noch niemand. Das Arbeitsboot der Feuerwehr liegt beim Bootshaus. Setz die Startboje über Bord (E), leg die Ölsperre von der Rolle rund um den Teppich und häng sie an der Boje wieder ein, bevor ihre 176 Meter zu Ende sind. Zu schnell gegen das Öl gezogen, lässt die Sperre es unten durch: dort langsam fahren. Vertreib die Enten mit dem Horn aus seinem Weg (B). Dann steuerst du den Skimmer im Ring und pumpst mit der Leertaste: Wo der Film dunkel ist, saugt er Öl, wo er dünn ist, nur Wasser, und der Tank ist bald voll.'),
  mode: 'person',
  season: 'summer',
  time: 'midday',
  features: ['oilBoom'],
  props: [],
  colour: '#1f6f8f',
  icon: 'boom',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 2050, silver: 1550, bronze: 900 },
  timeLimitMs: LIMIT,
  finish: 'The lake is clean again. The boom lies on the grass to dry, and the first ones are already back in the water.',
  start: { x: 1682, z: -2329, heading: START.heading },
  createState() { return { game: createLake() }; },
  score: (st) => Math.max(0, lakePoints(st.game)),
  objectives: [
    {
      id: 'boom',
      title: 'Lay the boom round the oil',
      check(ctx, state) {
        const g = state.game, f = fail(ctx, g);
        return { done: !f && (g.phase === 'skim' || g.phase === 'done'), fail: f, progress: g.phase === 'tow' ? 1 - g.paid / OIL.boom.length : null,
          text: g.phase === 'tow' ? msg('Boom left {m} m · ashore {s}', 'Sperre noch {m} m · am Ufer {s}', { m: Math.round(OIL.boom.length - g.paid), s: share100(g, g.lost) }) : msg('Oil on the lake {a} · ashore {s}', 'Öl auf dem See {a} · am Ufer {s}', { a: share100(g, drifting(g)), s: share100(g, g.lost) }), target: null, hint: lakeHint(g) };
      }
    },
    {
      id: 'skim',
      title: 'Skim the oil off',
      check(ctx, state) {
        const g = state.game, f = fail(ctx, g);
        return { done: !f && g.phase === 'done', fail: f, progress: clamp(1 - held(g) / (g.start0 || 1), 0, 1), text: msg('Skimmed off {a} · tank {t}', 'Abgeschöpft {a} · Tank {t}', { a: share100(g, g.taken), t: pct((100 * g.tank) / OIL.skim.tank) }), target: null, hint: lakeHint(g) };
      }
    }
  ],
  summary(state) {
    const g = state.game;
    return [
      msg('{a} of the oil skimmed off, {s} washed ashore', '{a} des Öls abgeschöpft, {s} ans Ufer getrieben', { a: share100(g, g.taken), s: share100(g, g.lost) }),
      msg('Ring closed after {t} s with {m} m of boom to spare', 'Ring nach {t} s geschlossen, {m} m Sperre übrig', { t: Math.round(g.closeT || 0), m: Math.round(g.spare || 0) }),
      OILED(g) ? msg('{n} ducks got into the oil and go to the wildlife station for a bath', '{n} Enten gerieten ins Öl und kommen zum Waschen in die Pflegestation', { n: OILED(g) }) : 'All the ducks are well and clean'
    ];
  }
};
export { OELWEHR_MISSION };
export const OELWEHR_MISSIONS = [OELWEHR_MISSION];
