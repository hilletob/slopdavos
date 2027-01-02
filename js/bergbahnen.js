import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIFT_TOWERS, TOWER_FIXES } from './lift-towers-data.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { excludeBuildings, carveBuildings } from './swissbuildings3d.js';
import { addStorey, deckHeight, groundHeight, funicularEnclosedAt, getFunicularTunnels, funicularTunnelParts, TUNNEL_ROOF } from './terrain.js';
import { funicularTrack } from './funicular-track.js';
import { at, linesSphere, polyline, shuttle, vehicleMaterial } from './lift-track.js';
import { liftMaterial } from './lift-parts.js';
import { CAR_SHEET, carKit } from './funicular-cars.js';
import { buildFunicularWay } from './funicular-way.js';
import { LIFT_CONTROLS, buildRopeways } from './lift-lines.js';
import { liftOpen } from './lift-hours.js';
import { QUALITY } from './quality.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { STRELABERG } from './lift-sites.js';
import { MEIERHOF } from './meierhoftaelli.js';
import { JAKOBSHORN_VALLEY } from './jakobshornbahn.js';
import { inFlatRing as inRing } from './ring.js';

// The mountain railways of Davos (js/bergbahnen-data.js, tools/fetch-bergbahnen.mjs):
//  - the funiculars — Parsennbahn (Davos Dorf – Höhenweg – Weissfluhjoch: two trains of two coupled cars below, of one
//    long car above) and Schatzalpbahn (Davos Platz – Schatzalp, two cars): rails and sleepers up the slope, each car one
//    body sheared parallel to the track (ends plumb) like the real ones, the two trains of a line tied to one rope (one
//    climbs as the other descends) and passing each other on the loop half-way, dwelling at the stations;
//  - the aerial tramways (Jakobshornbahn's two sections, the Parsennhüttenbahn, the Gipfelbahn, the Pischabahn...): two
//    track ropes over the pylons, two cabins shuttling between the stations, swaying as they start and stop;
//  - the circulating lifts — gondolas, chair lifts, T-bars and drag lifts: the loop of rope over the pylons, the
//    vehicles going up on one side and down on the other.
// The funiculars are built here, with the plan of the lifts' ends and what the houses make room for; the ropeways, their
// ropes and what moves on them, in js/lift-lines.js, from the chairs, cabins, pylons and stations of js/lift-chairs.js,
// js/lift-cabins.js, js/lift-pylons.js, js/lift-stations.js, js/lift-terminals.js and js/lift-houses.js.
// Everything is in absolute heights (userData.terrain = 'absolute'); the vehicles move in update(dt).

const SAG = { cable_car: 0.035, gondola: 0.022, mixed_lift: 0.022, chair_lift: 0.02, 't-bar': 0.012, drag_lift: 0.012, platter: 0.012 };
const GAUGE = { cable_car: 10, gondola: 5.6, mixed_lift: 5.6, chair_lift: 5, 't-bar': 2.6, drag_lift: 2.6, platter: 2.6 }; // rope spacing
// (the Güggelbahn has a single cabin on one pair of ropes: no spacing; it stops at the landing before its station, js/gueggel.js)
const GUEGGEL = 'w31065221', gaugeOf = (r) => (r.id === GUEGGEL ? 0 : r.name === 'Parsennhüttenbahn' ? 6 : r.name === 'Gipfelbahn' ? 13 : GAUGE[r.kind] || 4); // (the Parsennhütte's hall is under ten metres wide; the Gipfelbahn's two mouths stand 13 m apart)

// --- Funiculars -------------------------------------------------------------------------------------------------------------
// The passing loop: half-way up, the two cars swing apart (±1.7 m from the centre line over ~60 m)
const loopOffset = (s, len) => {
  const d = Math.abs(s - len / 2), ease = (u) => u * u * (3 - 2 * u);
  return d > 95 ? 0 : d < 35 ? 1.7 : 1.7 * ease(1 - (d - 35) / 60);
};
// The track (js/funicular-track.js): the plan eased and a smooth grade line instead of the survey's bumps; `tunnel` on
// the stretches enclosed between portals (js/terrain.js funicularTunnelParts: bores and cut-and-cover galleries, drawn by
// js/tunnels.js), where no bed, rails or railing are laid
// (the grade line lies on the ground under its middle: where the slope crosses the track, the passing loop's upper side and
// the walkways would lie in it. The track is lifted there just clear of it, a metre at the most, eased in and out)
function clearLift(f, raw, line) {
  const wide = f.gauge / 2 + (/Schatzalp/.test(f.name) ? 1.3 : 0.5), need = raw.map((p, i) => {
    const s = line.cum[i];
    if (s < 45 || line.len - s < 45 || funicularEnclosedAt(p.x, p.z)) return 0;
    const q = at(line, s), h = Math.hypot(q.dx, q.dz) || 1, o = loopOffset(s, line.len) + wide;
    return Math.max(0, Math.min(1, Math.max(...[-o, -o / 2, o / 2, o].map((d) => groundHeight(p.x - (q.dz / h) * d, p.z + (q.dx / h) * d) - p.y)) + 0.08));
  });
  const reach = 12, most = need.map((_, i) => Math.max(...need.slice(Math.max(0, i - reach), i + reach + 1)));
  return most.map((_, i) => { const w = most.slice(Math.max(0, i - reach), i + reach + 1); const m = w.reduce((a, b) => a + b, 0) / w.length; return line.cum[i] < 30 || line.len - line.cum[i] < 30 ? 0 : m; });
}
function carPath(f, side) {
  const raw = funicularTrack(f)[0];
  const line = polyline(raw), up = clearLift(f, raw, line);
  // Offset sideways through the loop (the OSM tracks rarely separate it)
  const pts = raw.map((p, i) => {
    const q = at(line, line.cum[i]), h = Math.hypot(q.dx, q.dz) || 1, o = loopOffset(line.cum[i], line.len) * side;
    return { x: p.x - (q.dz / h) * o, y: p.y + up[i], z: p.z + (q.dx / h) * o, tunnel: funicularEnclosedAt(p.x, p.z), bridge: p.bridge };
  });
  const out = polyline(pts);
  // The enclosed stretches [from, to] along the path (a mission's camera rides through them: js/missions-parsenn.js)
  out.bores = [];
  for (let i = 0; i < pts.length; i++) {
    if (!pts[i].tunnel || (i > 0 && pts[i - 1].tunnel)) continue;
    let e = i;
    while (e + 1 < pts.length && pts[e + 1].tunnel) e++;
    out.bores.push([out.cum[i], out.cum[e]]);
  }
  return out;
}

// Where a line runs into a station building (an OSM footprint over the track near the path's end, outside the tunnels:
// the Höhenweg's for both sections, the Schatzalp's): a hall through the building. Its box is carved out of the
// swissBUILDINGS3D tiles (js/swissbuildings3d.js carveBuildings) and lined: the walls (2.7 m left of the track, 5.4 m right,
// over the platform), the ceiling parallel to the track, the floor, the platform, a wall behind the track's end, and at
// the open end a concrete portal frame. The hall reaches HALL.out samples (~6 m) out of the footprint (swissBUILDINGS3D's
// facade may stand off it) and HALL.beyond m past the track's end. The Schatzalp's station is built by hand
// (js/schatzalp-bergstation.js): its hall begins at that front, higher and whitewashed, the arch there is its portal.
const WALKED = (id) => /^Parsennbahn\|/.test(id);
const HALL = { left: 2.7, right: 5.4, height: 6.2, out: 3, beyond: 6 };
function stationHalls() {
  const halls = [];
  for (const f of BERGBAHNEN.funiculars || []) {
    const byHand = /Schatzalp/.test(f.name), out = byHand || WALKED(f.id) ? 0 : HALL.out;
    const p = funicularTrack(f)[0], n = p.length, cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z));
    const near = (DAVOS_DATA.buildings || []).filter((b) => b.ring && [p[0], p[n - 1]].some((e) => Math.hypot(b.ring[0] - e.x, b.ring[1] - e.z) < 250));
    const inside = p.map((q, i) => (cum[i] < 80 || cum[n - 1] - cum[i] < 80) && !funicularEnclosedAt(q.x, q.z) && near.some((b) => inRing(b.ring, q.x, q.z)));
    for (let a = 0; a < n; a++) {
      if (!inside[a] || (a > 0 && inside[a - 1])) continue;
      let b = a;
      while (b + 1 < n && inside[b + 1]) b++;
      const i0 = a === 0 ? 0 : Math.max(0, a - out), i1 = b === n - 1 ? n - 1 : Math.min(n - 1, b + out);
      const pts = p.slice(i0, i1 + 1).map((q) => ({ x: q.x, y: q.y, z: q.z }));
      // past the track's end(s): on in its direction and grade
      const extend = (A, B, list, push) => {
        const h = Math.hypot(B.x - A.x, B.z - A.z) || 1, g = (B.y - A.y) / h;
        for (let d = 2; d <= HALL.beyond; d += 2) push.call(list, { x: B.x + (B.x - A.x) / h * d, y: B.y + g * d, z: B.z + (B.z - A.z) / h * d });
      };
      if (b === n - 1) extend(pts[pts.length - 2], pts[pts.length - 1], pts, pts.push);
      if (a === 0) { const pre = []; extend(pts[1], pts[0], pre, pre.push); pts.unshift(...pre.reverse()); }
      halls.push({ line: f.id, pts, open0: a !== 0, open1: b !== n - 1, ...(byHand && { height: 8.4, white: true }) });
    }
  }
  return halls;
}
const hallDir = (pts, i) => { const A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i + 1)], h = Math.hypot(B.x - A.x, B.z - A.z) || 1; return { dx: (B.x - A.x) / h, dz: (B.z - A.z) / h }; };
const STATION_HALLS = stationHalls();
// The stations underground (Davos Dorf, the Weissfluhjoch: js/missions-parsenn.js lines their halls) are carved too, the
// last 45 m and 8 m past the track's end: a station building's floor stands over them and would poke into the hall
function undergroundEnds() {
  const out = [];
  for (const f of BERGBAHNEN.funiculars || []) {
    const p = funicularTrack(f)[0];
    for (const list of [p, [...p].reverse()]) {
      if (!funicularEnclosedAt(list[0].x, list[0].z)) continue;
      const pts = [];
      let L = 0;
      for (let i = 0; i < list.length && L < 45; i++) { if (i) L += Math.hypot(list[i].x - list[i - 1].x, list[i].z - list[i - 1].z); pts.push(list[i]); }
      const A = list[1], B = list[0], h = Math.hypot(B.x - A.x, B.z - A.z) || 1, g = (B.y - A.y) / h;
      for (let d = 2; d <= 8; d += 2) pts.unshift({ x: B.x + (B.x - A.x) / h * d, y: B.y + g * d, z: B.z + (B.z - A.z) / h * d });
      // (in the uphill order, so that `right` stays the platform's side)
      out.push({ pts: list === p ? pts : pts.reverse(), height: 7.5 }); // (over the mission's hall and its lamps)
    }
  }
  return out;
}
// The bores' last metres at the portals (js/tunnels.js): a house standing on a portal (the Parsennbahn's at the
// Palüdastrasse, js/terrain.js FUNICULAR_HOUSE_PORTALS) would close the opening; its walls and floors are cut away round
// the bore, the gallery's concrete box and the portal's face (js/tunnels.js) take their place
function portalEnds() {
  const out = [];
  for (const t of getFunicularTunnels()) {
    const parts = funicularTunnelParts(t);
    if (!parts) continue;
    for (const [m, dir] of [...(t.stationStart ? [] : [[parts.from, 1]]), ...(t.stationEnd ? [] : [[parts.to, -1]])]) {
      const pts = [];
      for (let d = -1; d <= 16; d += 1.5) pts.push(t.at(m + dir * d));
      out.push({ pts: dir < 0 ? pts.reverse() : pts, height: TUNNEL_ROOF.rail + 0.3, half: t.width / 2 + 0.4 });
    }
  }
  return out;
}
// (carved now, before the first tile is baked)
carveBuildings(portalEnds().flatMap(({ pts, height, half }) => pts.slice(1).map((B, k) => {
  const A = pts[k], L = Math.hypot(B.x - A.x, B.z - A.z) || 1;
  return { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, ux: (B.x - A.x) / L, uz: (B.z - A.z) / L, hl: L / 2 + 0.05, hw: half, y0: Math.min(A.y, B.y) - 1, y1: Math.max(A.y, B.y) + height };
})));
carveBuildings([...STATION_HALLS, ...undergroundEnds()].flatMap(({ pts, height = HALL.height }) => pts.slice(1).map((B, k) => {
  const A = pts[k], L = Math.hypot(B.x - A.x, B.z - A.z) || 1, ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, o = (HALL.right - HALL.left) / 2;
  return { x: (A.x + B.x) / 2 - uz * o, z: (A.z + B.z) / 2 + ux * o, ux, uz, hl: L / 2 + 0.05, hw: (HALL.left + HALL.right) / 2 + 0.05, y0: Math.min(A.y, B.y) - 1, y1: Math.max(A.y, B.y) + height + 0.05 };
})));
// The cutting before a hall: where the ground still lies over the track (the Schatzalp's last 15 m: up to 3 m of meadow, or snow, that
// the cars ran through), it is cut away, in the hall too, and held back by a concrete wall on either side
const CUTTING = { half: 2.35, wall: 0.3, over: 0.35, bed: 0.32 };
const CUTTINGS = STATION_HALLS.map((h) => {
  const f = BERGBAHNEN.funiculars.find((q) => q.id === h.line), p = funicularTrack(f)[0], top = !h.open1;
  const list = top ? p : [...p].reverse(), first = h.pts[top ? 0 : h.pts.length - 1], end = list.findIndex((q) => Math.hypot(q.x - first.x, q.z - first.z) < 0.01);
  const over = (i) => { const q = list[i], d = hallDir(list, i); return Math.max(...[-CUTTING.half, 0, CUTTING.half].map((o) => groundHeight(q.x - d.dz * o, q.z + d.dx * o))) - q.y; };
  let from = end;
  while (from > 0 && end - from < 24 && over(from - 1) > -0.15) from--;
  const pts = list.slice(from, end + 1).map(({ x, y, z }) => ({ x, y, z }));
  // (cut out of the ground: the open piece as wide as its walls, the hall as wide as it is)
  const piece = (P, half, off) => P.slice(1).map((B, k) => { const A = P[k], L = Math.hypot(B.x - A.x, B.z - A.z) || 1, ux = (B.x - A.x) / L, uz = (B.z - A.z) / L; return { ax: A.x - uz * off - ux * 0.2, az: A.z + ux * off - uz * 0.2, bx: B.x - uz * off + ux * 0.2, bz: B.z + ux * off + uz * 0.2, half }; });
  const cuts = [...(pts.length > 2 ? piece(pts, CUTTING.half, 0) : []), ...piece(h.pts, (HALL.left + HALL.right) / 2, (HALL.right - HALL.left) / 2)];
  const xs = [...pts, ...h.pts].map((q) => q.x), zs = [...pts, ...h.pts].map((q) => q.z);
  const line = pts.length > 2;
  // (whoever steps into the cutting stands on its bed; on the footbridge over it they stay up there)
  const floor = (x, z) => {
    if (!line) return NaN;
    for (let i = 1; i < pts.length; i++) {
      const A = pts[i - 1], B = pts[i], dx = B.x - A.x, dz = B.z - A.z, t = ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1);
      if (t >= 0 && t <= 1 && Math.hypot(A.x + dx * t - x, A.z + dz * t - z) < CUTTING.half - 0.1) { const y = A.y + (B.y - A.y) * t - CUTTING.bed + 0.1; return y < groundHeight(x, z) ? y : NaN; }
    }
    return NaN;
  };
  addStorey({ minX: Math.min(...xs) - 6, maxX: Math.max(...xs) + 6, minZ: Math.min(...zs) - 6, maxZ: Math.max(...zs) + 6, deck: (x, z) => deckHeight(x, z), floor, cuts });
  return { line: h.line, pts: line ? pts : [] };
});
function cuttingGeometry({ pts }) {
  const pos = [], col = [], WALL = [0.56, 0.55, 0.52], CAP = [0.64, 0.63, 0.6], BED = [0.3, 0.29, 0.27], { half, wall, over, bed } = CUTTING;
  const quad = (c, a, b, d, e) => { pos.push(...a, ...b, ...d, ...a, ...d, ...e); for (let k = 0; k < 6; k++) col.push(...c); };
  const P = (i, side, y) => { const q = pts[i], d = hallDir(pts, i); return [q.x - d.dz * side, y, q.z + d.dx * side]; };
  // (a wall's crown: a little over the ground behind it, never under the rails)
  const crown = (i, s) => { const [x, , z] = P(i, s * (half + 0.5), 0); return Math.max(pts[i].y - bed, groundHeight(x, z) + over); };
  for (let i = 1; i < pts.length; i++) {
    const a = i - 1, ya = pts[a].y - bed, yb = pts[i].y - bed;
    quad(BED, P(a, -half, ya), P(a, half, ya), P(i, half, yb), P(i, -half, yb));
    for (const s of [-1, 1]) {
      const ha = crown(a, s), hb = crown(i, s), I = s * half, O = s * (half + wall);
      quad(WALL, P(a, I, ya - 0.3), P(i, I, yb - 0.3), P(i, I, hb), P(a, I, ha));
      quad(CAP, P(a, I, ha), P(i, I, hb), P(i, O, hb), P(a, O, ha));
      quad(WALL, P(a, O, ha - 1.4), P(i, O, hb - 1.4), P(i, O, hb), P(a, O, ha));
      if (i === 1) quad(WALL, P(a, I, ya - 0.3), P(a, O, ya - 0.3), P(a, O, ha), P(a, I, ha));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
/** (`bare`: the portal frames alone, the hall itself is a room one walks through: js/parsenn-rooms.js) */
function hallGeometry({ pts, open0, open1, height = HALL.height, white = false, line }) {
  const bare = WALKED(line); // (the Höhenweg's: the building has its own openings, js/hoehenweg.js)
  const pos = [], col = [];
  const WALL = white ? [0.62, 0.61, 0.57] : [0.5, 0.49, 0.47], CEIL = white ? [0.3, 0.17, 0.085] : [0.42, 0.42, 0.41], FLOOR = [0.33, 0.32, 0.31], PLAT = [0.6, 0.59, 0.56], EDGE = [0.85, 0.66, 0.05], FRAME = [0.66, 0.65, 0.62];
  const P = (i, side, up) => { const q = pts[i], d = hallDir(pts, i); return [q.x - d.dz * side, q.y + up, q.z + d.dx * side]; };
  const quad = (c, a, b, d, e) => { pos.push(...a, ...b, ...d, ...a, ...d, ...e); for (let k = 0; k < 6; k++) col.push(...c); };
  const L = -HALL.left, R = HALL.right, H = height;
  for (let i = 1; i < pts.length && !bare; i++) {
    const a = i - 1, b = i;
    quad(WALL, P(a, L, -0.3), P(b, L, -0.3), P(b, L, H), P(a, L, H));
    quad(WALL, P(a, R, -0.3), P(b, R, -0.3), P(b, R, H), P(a, R, H));
    quad(CEIL, P(a, L, H), P(b, L, H), P(b, R, H), P(a, R, H));
    quad(FLOOR, P(a, L, -0.02), P(a, R, -0.02), P(b, R, -0.02), P(b, L, -0.02));
    // the platform: level steps up beside the cars, each with its yellow edge along the track and across the riser
    const rise = pts[b].y - pts[a].y, n = Math.max(1, Math.round(Math.abs(rise) / 0.19));
    for (let q = 0; q < n; q++) {
      const y = pts[a].y + (rise * (q + 0.5)) / n + 0.95, mixed = (t, side) => { const A = P(a, side, 0), B = P(b, side, 0); return [A[0] + (B[0] - A[0]) * t, y, A[2] + (B[2] - A[2]) * t]; }, down = (v, d) => [v[0], v[1] - d, v[2]];
      const t0 = q / n, t1 = (q + 1) / n, A = mixed(t0, 2.15), B = mixed(t1, 2.15), C = mixed(t1, R), D = mixed(t0, R), A1 = mixed(t0, 2.4), B1 = mixed(t1, 2.4), lip = t0 + 0.1 / n;
      quad(PLAT, down(A, 1.3), down(B, 1.3), B, A);
      quad(EDGE, A, B, B1, A1); quad(PLAT, mixed(lip, 2.4), B1, C, mixed(lip, R)); quad(EDGE, A1, mixed(lip, 2.4), mixed(lip, R), D);
      quad(FRAME, down(A, rise / n), down(D, rise / n), D, A);
    }
  }
  const n = pts.length - 1;
  for (const [i, open] of [[0, open0], [n, open1]]) {
    if (bare) continue;
    if (!open) { quad(WALL, P(i, L, -0.3), P(i, R, -0.3), P(i, R, H), P(i, L, H)); continue; }
    if (white) continue; // (its arch: js/schatzalp-bergstation.js)
    // the portal frame: posts beside the walls, the lintel over the opening (plumb, 0.8 m deep, out from the hall's end)
    const d = hallDir(pts, i), sgn = i === 0 ? -1 : 1, q = pts[i];
    const at = (side, up, along) => [q.x - d.dz * side + d.dx * along * sgn, q.y + up, q.z + d.dx * side + d.dz * along * sgn];
    const box = (s0, s1, u0, u1, l0, l1) => {
      const c = (s, u, l) => at(s, u, l);
      quad(FRAME, c(s0, u0, l1), c(s1, u0, l1), c(s1, u1, l1), c(s0, u1, l1));
      quad(FRAME, c(s0, u0, l0), c(s0, u1, l0), c(s1, u1, l0), c(s1, u0, l0));
      quad(FRAME, c(s0, u0, l0), c(s0, u0, l1), c(s0, u1, l1), c(s0, u1, l0));
      quad(FRAME, c(s1, u0, l0), c(s1, u1, l0), c(s1, u1, l1), c(s1, u0, l1));
      quad(FRAME, c(s0, u1, l0), c(s0, u1, l1), c(s1, u1, l1), c(s1, u1, l0));
      quad(FRAME, c(s0, u0, l0), c(s1, u0, l0), c(s1, u0, l1), c(s0, u0, l1));
    };
    box(L - 0.7, L, -1.5, H + 1.2, -0.4, 0.6);
    box(R, R + 0.7, -1.5, H + 1.2, -0.4, 0.6);
    box(L - 0.7, R + 0.7, H, H + 1.2, -0.4, 0.6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** The funicular lines a mission can drive, by their id in js/bergbahnen-data.js (filled by buildBergbahnen) */
export const FUNICULAR_CONTROLS = new Map();

// The cars of each line (js/funicular-cars.js), each a mesh of its own shape: `flip` the valley car of a two-car train,
// its driving end downhill (its steps built against the other grade)
function carsOf(f) {
  const grade = f.rise / Math.sqrt(Math.max(1, f.length * f.length - f.rise * f.rise)), length = f.carLength;
  if (/Schatzalp/.test(f.name)) return { id: 'schatzalp', opts: [{ length, grade }], numbers: [1, 2] };
  const width = parsennWidth(f.gauge);
  if ((f.cars || 1) > 1) return { id: 'parsennLower', opts: [{ length, width, grade: -grade }, { length, width, grade }], numbers: [1, 2] };
  return { id: 'parsennUpper', opts: [{ length, width, grade }], numbers: [3, 4] };
}
// The steps in a car (js/funicular-cars.js inside()): m over the track, and how far the middle of the last one is from the car's end
const STEP = { schatzalp: { floor: 0.98, end: 0.67 }, parsennLower: { floor: 1.02, end: 1.5 }, parsennUpper: { floor: 1.02, end: 1.5 } };
const parsennWidth = (gauge) => (gauge >= 1.1 ? 2.7 : 2.45);
const carNear = () => (QUALITY.mobile ? 110 : 260); // m

function buildFuniculars(group) {
  const GONE = new THREE.Matrix4().makeScale(0, 0, 0);
  const lines = [];
  const material = liftMaterial({ glass: true, poses: true, sheet: CAR_SHEET });
  for (const f of BERGBAHNEN.funiculars) {
    // The trains (js/bergbahnen-data.js): Parsenn's lower section two coupled cars, its upper section one long car,
    // the Schatzalpbahn one car; `gap` between coupled cars (the bellows)
    const cars = f.cars || 1, carLength = f.carLength, gap = 0.5, trainLength = cars * carLength + (cars - 1) * gap;
    const paths = [carPath(f, 1), carPath(f, -1)], sphere = linesSphere(paths, carLength / 2 + 6), { id, opts, numbers } = carsOf(f);
    // Two trains on one rope: all their cars in one far mesh; near the camera a full one for each place in the train
    // (built level, sheared to the track per instance; the train's number by the instance)
    const mesh = (g, m, n, name) => {
      const o = new THREE.InstancedMesh(g, m, n);
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      o.castShadow = o.receiveShadow = true;
      o.boundingSphere = sphere;
      o.name = name;
      group.add(o);
      return o;
    };
    const far = mesh(carKit(id, false, opts.at(-1)).plain(), vehicleMaterial(), 2 * cars, f.label);
    const near = opts.map((opt) => {
      const g = carKit(id, true, opt).geometry();
      g.setAttribute('pose', new THREE.InstancedBufferAttribute(new Float32Array(numbers.flatMap((n) => [1, 0, 0, n])), 4));
      return mesh(g, material, 2, `${f.label} near`);
    });
    for (const p of paths) p.walked = WALKED(f.id);
    lines.push({ f, paths, far, near, cars, carLength, gap, trainLength, run: shuttle(paths[0].len - trainLength - 0.6, f.speed, 0.7, 45) });
  }
  const way = buildFunicularWay(group, lines.map(({ f, paths }) => ({ f, paths, steel: /Schatzalp/.test(f.name) })), (x, z) => STATION_HALLS.some((h) => h.pts.some((q) => Math.hypot(q.x - x, q.z - z) < 2.5)));
  // The station halls through the buildings (one draw, both sides lit)
  if (STATION_HALLS.length) {
    const mesh = new THREE.Mesh(mergeGeometries([...STATION_HALLS.map(hallGeometry), ...CUTTINGS.filter((c) => c.pts.length > 2).map(cuttingGeometry)], false), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
    mesh.name = 'Funicular station halls';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // A car on the track: its ends on the rails at s ∓ length/2 along the path; the matrix turns it to the chord between
  // them and shears it to the chord's grade (y += grade·z: sills and roof parallel to the track, the ends plumb), the
  // car's level length foreshortened to the chord's run so that it spans the slope length; `flip` turns it round.
  const m = new THREE.Matrix4(), sh = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY(Math.PI), A = {}, B = {};
  const placeCar = (p, s, length, flip, out) => {
    at(p, s - length / 2, A); at(p, s + length / 2, B);
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, run = Math.hypot(dx, dz) || 1e-6;
    if (!p.walked && inBore(p, s, length)) return out.makeScale(0, 0, 0);
    const k = run / length;
    // columns: x across, y up, z along the chord (rise dy over the car's length)
    sh.set(1, 0, 0, 0, 0, 1, dy / length, 0, 0, 0, k, 0, 0, 0, 0, 1);
    out.makeRotationY(Math.atan2(dx, dz)).multiply(sh);
    if (flip) out.multiply(turn);
    return out.setPosition((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  };
  const inBore = (p, s, length) => point(p, s - length / 2 - 12).tunnel && point(p, s + length / 2 + 12).tunnel;
  const point = (p, v) => { const k = p.cum.findIndex((c) => c >= v); return p.pts[k < 0 ? p.pts.length - 1 : k]; };
  const trainStart = ({ paths, run, trainLength }, t) => (t ? paths[1].len - 0.3 - run.s - trainLength : run.s + 0.3);
  const placeLine = (l) => {
    const { paths, far, near, cars, carLength, gap } = l;
    let close = false;
    const reach = carNear();
    // Train 0 climbs on path 0 from the valley; train 1 descends on path 1 (its distance from the valley is the rest).
    // sTrain: the train's valley end; car c (0 = the valley car) centred above it; with two cars the valley car is
    // turned round (its driving end downhill)
    [0, 1].forEach((t) => {
      const p = paths[t], sTrain = trainStart(l, t);
      for (let c = 0; c < cars; c++) {
        placeCar(p, sTrain + c * (carLength + gap) + carLength / 2, carLength, cars > 1 && c === 0, m);
        if (t === 0 && l.hideClimbing) m.makeScale(0, 0, 0); // (the camera rides in it: js/missions-parsenn.js)
        const by = eye && Math.hypot(m.elements[12] - eye.x, m.elements[13] - eye.y, m.elements[14] - eye.z) < reach;
        close ||= by;
        far.setMatrixAt(t * cars + c, by ? GONE : m);
        near[c].setMatrixAt(t, by || !eye ? m : GONE);
      }
    });
    for (const o of [far, ...near]) o.instanceMatrix.needsUpdate = true;
    for (const o of near) o.visible = close || !eye; // (before the first frame all of them: their pipelines are made then)
  };
  let eye = null;
  const update = (dt, focus = null) => {
    if (focus) { eye = focus; way.update(focus); }
    for (const l of lines) {
      const r = l.run, rests = r.v === 0 && !r.ridden && !r.held && (r.s === 0 || r.s === r.len) && !liftOpen(l.f.id); // (after the last way down: js/lift-hours.js)
      if (!rests) for (let n = r.boost || 1; n > 0; n--) r.update(dt);
      placeLine(l);
    }
  };
  // A mission may take a line over (js/missions-parsenn.js, the machinist's cab): hold(true) stops its own shuttle,
  // the mission sets run.s (train 0's valley end from the bottom of its run) and place() puts the cars there at once;
  // at(k, s) is a point of path k (0 the climbing train's, 1 the other's) with its direction; hideClimbing(true) leaves
  // train 0 out (a camera inside a car sees its boxes' backs). The player riding along (js/lift-rides.js): stand(t, up, out)
  // where one stands in train t at the end it leaves behind, going `up` or down: on the lowest or the highest step { x, y, z }
  // (y the floor), its direction uphill { dx, dy, dz }, `hidden` in a bore
  const TAIL = 15;
  for (const l of lines) {
    const runLen = l.paths[0].len - l.trainLength - 0.6;
    FUNICULAR_CONTROLS.set(l.f.id, {
      f: l.f, run: l.run, paths: l.paths, runLen, trainLength: l.trainLength, carLength: l.carLength, cars: l.cars,
      hold(on) { l.run.held = !!on; if (on) { l.run.wait = 0; l.run.v = 0; l.run.a = 0; } },
      place() { placeLine(l); },
      hideClimbing(on) { l.hideClimbing = !!on; placeLine(l); },
      portalHoles() {}, // (the portals are js/tunnels.js' now, lit inside: nothing to hide for a camera in the tunnel)
      walked: WALKED(l.f.id), // (its stations underground are rooms, its tunnels lined all along: one rides from platform to platform)
      bores: l.paths[0].bores, // [[from, to]] along path 0: the stretches enclosed between portals
      at: (k, s, out = {}) => at(l.paths[k], s, out),
      stand(t, up, out = {}) {
        const { floor, end } = STEP[carsOf(l.f).id], p = l.paths[t], s = trainStart(l, t) + (up ? 0 : (l.cars - 1) * (l.carLength + l.gap)) + l.carLength / 2;
        at(p, s - l.carLength / 2, A); at(p, s + l.carLength / 2, B);
        const run = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) || 1, u = up ? end / l.carLength : 1 - end / l.carLength;
        Object.assign(out, { x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u + floor, z: A.z + (B.z - A.z) * u, dx: (B.x - A.x) / run, dy: (B.y - A.y) / run, dz: (B.z - A.z) / run });
        out.hidden = !p.walked && inBore(p, s, l.carLength);
        out.tunnel = !!p.walked && (point(p, s).tunnel || point(p, s + (up ? -TAIL : TAIL)).tunnel || false); // (or the camera behind it: js/controllers.js updateLift)
        return out;
      }
    });
  }
  update.ropes = way.ropes;
  update.lines = lines; // (test hooks: the shuttles' state, see group.userData.funiculars)
  return update;
}

// --- Ropeways ---------------------------------------------------------------------------------------------------------------
// The Bünda T-bar in Davos Dorf (OSM w213404322), after the user's photographs of December 2026: its bullwheel and drive
// hang in the open bay of the valley station's east gable (js/bedraweg-data.js BUENDA_BAY: keep the two together), the
// rope 3.1 m over the ground there, not 4.5 m over a node on the wall. Heights absolute (y = m a.s.l. − 1558).
const BUENDA_ID = 'w213404322';
export const BUENDA_WHEEL = { x: 1120.98, z: -1354.92, ground: -2.01, y: 1.1 };
// A ropeway's supports as built: the towers where the aerial picture has them (js/lift-towers-data.js), the Bünda T-bar's valley end replaced
// (the Jakobshornbahn's valley end 0.8 m higher than mapped: its cabins' floors passed half a metre under the sill of the red mouth; its upper end 3 m nearer the portal, where Jschalp's hall is high enough for the carriage, Sektion 2's valley end in the exit hall alone, js/jschalp-data.js ROPES)
function ropeSupports(r) {
  // (the Güggelbahn's rope ends before its valley station's north wall, its cabin at the landing's level: js/gueggel.js)
  if (r.id === GUEGGEL) return r.supports.map((s, i) => (i ? s : { ...s, x: 1595.2, z: 2826.2, ground: 911.6, y: 920.2 }));
  if (r.name === 'Jakobshornbahn Sektion 1') return r.supports.map((s, i, all) => (i === 0 ? { ...s, y: s.y + 0.8 } : i === all.length - 1 ? { ...s, x: 271.36, z: 969.7 } : s));
  if (r.name === 'Jakobshornbahn Sektion 2') return r.supports.map((s, i) => (i ? s : { ...s, x: 252.24, z: 1021.33, y: s.y + 1.1 }));
  // (the Gipfelbahn's ends in its two towers' mouths, its cabins on their floor; the Schiferbahn's wheel under its hall's roof: js/weissfluhjoch-data.js)
  if (r.name === 'Gipfelbahn') return r.supports.map((s, i) => (i ? s : { ...s, x: -2002.2, z: -4133.4, ground: 1103.8, y: 1112 }));
  if (r.name === 'Schiferbahn 2') return r.supports.map((s, i, all) => (i < all.length - 1 ? s : { ...s, y: s.y - 1.3 }));
  const S = r.id === BUENDA_ID ? [{ ...r.supports[0], ...BUENDA_WHEEL, kind: 'station' }, ...r.supports.slice(1)] : r.supports;
  const list = LIFT_TOWERS[r.id], fix = TOWER_FIXES[r.id];
  if (!list && !fix) return S;
  const a = S[0], z = S.at(-1), L = Math.hypot(z.x - a.x, z.z - a.z), far = (s) => Math.hypot(s.x - a.x, s.z - a.z);
  const tower = (d, h) => { const x = a.x + ((z.x - a.x) * d) / L, q = a.z + ((z.z - a.z) * d) / L, ground = groundHeight(x, q); return { x, z: q, ground, y: ground + h, kind: 'pylon', d }; };
  // (a T-bar's right after the wheel are low: the rope comes up from it)
  if (list) return [a, ...list.map((d) => ({ ...tower(d, d < 25 ? 5.5 : 7.5), known: true })), z];
  const h = S[1].y - S[1].ground;
  return [a, ...[...S.slice(1, -1).filter((s) => far(s) < fix.from || far(s) > fix.to), ...fix.at.map((d) => tower(d, h))].sort((p, q) => far(p) - far(q)), z];
}
// The terminals' own buildings: where OSM maps a small building round a chair lift's end (the terminal's canopy), its
// swissBUILDINGS3D volume is left out (js/swissbuildings3d.js) and the terminal below stands in its place (as at the
// Jakobshornbahn's valley station); the OSM footprint still gives the walker's collider
function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length / 2 - 1; i < ring.length / 2; j = i++) a += ring[2 * j] * ring[2 * i + 1] - ring[2 * i] * ring[2 * j + 1];
  return Math.abs(a / 2);
}
// (and the attendants' huts, the tiny ones beside it: the terminal brings its own)
function ringCentre(ring) {
  let x = 0, z = 0;
  for (let i = 0; i < ring.length; i += 2) { x += ring[i]; z += ring[i + 1]; }
  return { x: (x * 2) / ring.length, z: (z * 2) / ring.length };
}
export const CHAIRLIFT_TERMINAL_BUILDINGS = BERGBAHNEN.ropeways.filter((r) => r.kind === 'chair_lift').flatMap((r) => [r.supports[0], r.supports.at(-1)])
  .flatMap((s) => (DAVOS_DATA.buildings || []).filter((b) => {
    const a = ringArea(b.ring), c = ringCentre(b.ring);
    return (a < 250 && inRing(b.ring, s.x, s.z)) || (a < 40 && Math.hypot(c.x - s.x, c.z - s.z) < 10);
  }).map((b) => ({ id: b.id, ...ringCentre(b.ring), r: 5, node: s })));
excludeBuildings(CHAIRLIFT_TERMINAL_BUILDINGS);
// (and the covers swissBUILDINGS3D has where OpenStreetMap maps none, by their centres along the first metres of the line)
excludeBuildings(BERGBAHNEN.ropeways.filter((r) => r.kind === 'chair_lift').flatMap(({ supports: S }) => [[S[0], S[1]], [S.at(-1), S.at(-2)]])
  .flatMap(([a, b]) => { const l = Math.hypot(b.x - a.x, b.z - a.z); return [1, 5, 9].map((d) => ({ x: a.x + ((b.x - a.x) / l) * d, z: a.z + ((b.z - a.z) / l) * d, r: 3 })); }));
// (and a hut on the Parsenn Rapid's top station, which the tiles draw as a chalet of four storeys)
excludeBuildings([[-6, 9], [-1, 10], [4, 10]].map(([d, o]) => { const S = BERGBAHNEN.ropeways.find((r) => r.name === 'Parsenn Rapid').supports, a = S.at(-1), b = S.at(-2), l = Math.hypot(b.x - a.x, b.z - a.z), x = (b.x - a.x) / l, z = (b.z - a.z) / l; return { x: a.x + x * d - z * o, z: a.z + z * d + x * o, r: 4 }; }));

// --- The other lifts' terminals: T-bars, drag lifts, gondolas and aerial tramways -----------------------------------------------
// Each end of a lift gets one of (LIFT_TERMINALS, planned once from the data):
//  - 'frame' (T-bars and drag lifts in the open): the bullwheel in its frame, the drive or the counterweight, the rack
//    the bars are stored on and the operator's hut by the boarding lane (each unless a building stands there: a small one
//    close by is the real hut);
//  - 'housed' (the end lies inside a mapped building): the wheel on its arm outside the wall, or the mouth the ropes
//    leave through; six of these stations stand as whole buildings in js/lift-houses.js;
//  - 'station' (a gondola or tramway end with no building mapped): a hall of its own;
//  - 'shared' (where one drag lift ends the next begins: one terminal) and 'custom' (the Jakobshornbahn's valley
//    station, js/jakobshornbahn.js, the Güggelbahn's, js/gueggel.js, and Jschalp's halls, js/jschalp.js): nothing more.
// (js/lift-terminals.js builds them.)
// (The data maps no middle stations on these lifts: only their two ends are stations.)
// Where the housed ends' ropes really leave their station building (the OSM footprint's wall lies up to a few metres off
// the swissBUILDINGS3D volume drawn), per end ("<lift>|valley" or "<lift>|top"), in the end's local frame (metres; origin
// the rope's end node on the ground, +z along the rope, +x across it): d the facade along the rope axis, left / right
// its run across the rope (+x / -x) in that plane, foot0 / footL / footR its lowest point under the axis and the posts,
// top its highest over the axis (heights over the node's ground); osm the footprint's exit it replaces. Measured in the
// game against the loaded tiles and written here by tools/measure-lift-portals.mjs (re-run it after a new buildings
// release or new lift data); an end missing from it keeps the footprint's exit.
// <lift-portals> (generated)
export const LIFT_PORTALS = {
  'Gipfelbahn|top': { d: 5.5, left: 5, right: 4.75, top: 16.25, foot0: -4.5, footL: -4.5, footR: -4.5, osm: 7 },
  'Schiferbahn 2|top': { d: 15.89, left: 5, right: 4.75, top: 7.5, foot0: -6.25, footL: -6.25, footR: -6.25, osm: 13.25 },
  'Parsennhüttenbahn|top': { d: 14.71, left: 6.75, right: 3.5, top: 13, foot0: -6, footL: -6, footR: -6, osm: 12.5 },
  'Jakobshornbahn Sektion 2|top': { d: 7.09, left: 5.75, right: 6.5, top: 13.25, foot0: -3.75, footL: -3.75, footR: -3.75, osm: 5.5 },
  'Bolgen|valley': { d: 5.31, left: 3, right: 4.25, top: 8, foot0: -0.75, footL: -0.75, footR: -0.75, osm: 7.25 },
  'Pischabahn|valley': { d: 6.27, left: 7.75, right: 5.5, top: 17.25, foot0: -0.5, footL: -0.5, footR: -0.5, osm: 6.25 },
  'Pischabahn|top': { d: 7.27, left: 6.25, right: 7, top: 16.5, foot0: -4.5, footL: -4.5, footR: -4.5, osm: 7.5 },
  'Rinerhornbahn|valley': { d: 10.22, left: 14, right: 11, top: 17.25, foot0: -1.75, footL: -1.75, footR: -1.75, osm: 12.5 },
  'Rinerhornbahn|top': { d: 22.01, left: 7, right: 6.75, top: 10.75, foot0: -4.25, footL: -4.25, footR: -4.25, osm: 23.5 },
  'Juonli I|valley': { d: 5.66, left: 1.25, right: 10.75, top: 11, foot0: -2.75, footL: -2.75, footR: -2.75, osm: 6.75 },
  'Juonli II|valley': { d: 5.59, left: 10.75, right: 1.25, top: 11, foot0: -2.75, footL: -2.75, footR: -2.75, osm: 6.75 },
  'Nüllisch I|valley': { d: 7, left: 4, right: 11.75, top: 12.75, foot0: -3, footL: -3, footR: -3, osm: 7.25 },
  'Nüllisch II|valley': { d: 7.05, left: 12.25, right: 3.5, top: 12.75, foot0: -3.25, footL: -3.25, footR: -3.25, osm: 6.75 },
  'Juonlimeder Trainer|valley': { d: 4.54, left: 3.75, right: 2, top: 9.75, foot0: -1, footL: -1, footR: -1, osm: 5 },
  'Bünda|valley': { d: 0.2, left: 9, right: 0.5, top: 8, foot0: -0.5, footL: -0.5, footR: -0.5, osm: 2 },
  'Strelaberg-Strelapass|valley': { d: 6.37, left: 3.5, right: 2.5, top: 11.5, foot0: -0.75, footL: -0.75, footR: -0.75, osm: 6.5 },
  'Schiferbahn 2|valley': { d: 24.71, left: 2.75, right: 5.75, top: 10, foot0: -3.25, footL: -3.25, footR: -3.25, osm: 27.75 },
  'Parsennhüttenbahn|valley': { d: 3.2, left: 5.5, right: 5.5, top: 15.5, foot0: -6.25, footL: -6.25, footR: -6.25, osm: 9.5 },
  'Seetäli|top': { d: 2.4, left: 4.75, right: 1, top: 5.25, foot0: -4.5, footL: -4.5, footR: -4.5, osm: 3.25 },
  'Kreuzweg|top': { d: 2.96, left: 1.5, right: 5.5, top: 7.25, foot0: -4, footL: -4, footR: -4, osm: 3.5 }
};
// </lift-portals>
const LIFT_TYPE = { 't-bar': 'tbar', drag_lift: 'tbar', platter: 'tbar', gondola: 'aerial', mixed_lift: 'aerial', cable_car: 'aerial' };
function ringDistance(ring, x, z) {
  let d = Infinity;
  for (let i = 0; i < ring.length; i += 2) d = Math.min(d, Math.hypot(ring[i] - x, ring[i + 1] - z));
  return inRing(ring, x, z) ? 0 : d;
}
// How far along the rope (towards `next`) it leaves the footprint `ring`
function exitDistance(ring, node, next) {
  const span = Math.hypot(next.x - node.x, next.z - node.z) || 1, dx = (next.x - node.x) / span, dz = (next.z - node.z) / span;
  for (let d = 0; d <= Math.min(60, span * 0.8); d += 0.25) if (!inRing(ring, node.x + dx * d, node.z + dz * d)) return d;
  return null;
}
export const LIFT_TERMINALS = (() => {
  const out = [], seen = [], buildings = DAVOS_DATA.buildings || [];
  for (const r of BERGBAHNEN.ropeways) {
    const type = LIFT_TYPE[r.kind], supports = ropeSupports(r), n = supports.length;
    if (!type) continue;
    for (const [node, next, valley] of [[supports[0], supports[1], true], [supports[n - 1], supports[n - 2], false]]) {
      const t = { r, lift: r.name || r.id, kind: r.kind, type, node, next, valley, gauge: gaugeOf(r), sag: SAG[r.kind] || 0.02, occupancy: r.occupancy || 0 };
      out.push(t);
      if (seen.some((o) => Math.hypot(o.x - node.x, o.z - node.z) < 3)) { t.mode = 'shared'; continue; }
      seen.push(node);
      if (valley && (r.id === GUEGGEL || /^Jakobshornbahn Sektion 1/.test(r.name))) { t.mode = 'custom'; continue; }
      // (Jschalp's two halls are js/jschalp.js's: the red portal of Sektion 1's top, Sektion 2's valley station)
      if ((!valley && /^Jakobshornbahn Sektion 1/.test(r.name)) || (valley && /^Jakobshornbahn Sektion 2/.test(r.name))) { t.mode = 'custom'; continue; }
      // (the Gipfelbahn's two mouths on the Weissfluhjoch are js/weissfluhjoch.js')
      if (valley && r.name === 'Gipfelbahn') { t.mode = 'custom'; continue; }
      const home = buildings.find((b) => inRing(b.ring, node.x, node.z));
      t.exit = home ? exitDistance(home.ring, node, next) : null;
      t.mode = t.exit != null ? 'housed' : type === 'aerial' ? 'station' : 'frame';
      // (housed: the drawn wall, measured against swissBUILDINGS3D, where the footprint's lies off it)
      t.facade = t.mode === 'housed' ? LIFT_PORTALS[`${t.lift}|${valley ? 'valley' : 'top'}`] || null : null;
      t.osmExit = t.exit;
      if (t.facade) t.exit = t.facade.d;
      // (no hut of its own where a small building stands close by, nor where another lift ends: one hut per lift chain)
      const junction = BERGBAHNEN.ropeways.some((o) => o !== r && [o.supports[0], o.supports.at(-1)].some((s) => Math.hypot(s.x - node.x, s.z - node.z) < 3));
      t.hut = type === 'tbar' && valley && t.mode === 'frame' && !junction && !buildings.some((b) => ringArea(b.ring) < 80 && ringDistance(b.ring, node.x, node.z) < 14);
      // (the bars' rack beside the down rope, unless a building stands there)
      const span = Math.hypot(next.x - node.x, next.z - node.z) || 1, sin = (next.x - node.x) / span, cos = (next.z - node.z) / span, rx = t.gauge / 2 + 1.9;
      t.rack = type === 'tbar' && valley && t.mode === 'frame' && !buildings.some((b) => ringDistance(b.ring, node.x + rx * cos + sin, node.z - rx * sin + cos) < 3.5);
    }
  }
  return out;
})();

export { LIFT_CONTROLS };

export function buildBergbahnen(scene) {
  const group = new THREE.Group();
  group.name = 'Bergbahnen';
  group.userData.terrain = 'absolute';
  const updateFuniculars = buildFuniculars(group);
  const ropeways = buildRopeways(group, { supportsOf: ropeSupports, gaugeOf, sags: SAG, terminals: LIFT_TERMINALS, ropes: updateFuniculars.ropes, covers: CHAIRLIFT_TERMINAL_BUILDINGS.map((b) => b.id) });
  // (under a station's cover one walks: the player's walls stand on its column, js/buildings.js, not on the footprint)
  for (const { id, node } of CHAIRLIFT_TERMINAL_BUILDINGS) SURVEYED_FOOTPRINTS.set(id, [[[node.x - 0.6, node.z - 0.6], [node.x + 0.6, node.z - 0.6], [node.x + 0.6, node.z + 0.6], [node.x - 0.6, node.z + 0.6]]]);
  // (the Meierhoftälli's hall for the chairs, js/meierhoftaelli.js, beside that column)
  if (SURVEYED_FOOTPRINTS.has(MEIERHOF.osm)) SURVEYED_FOOTPRINTS.get(MEIERHOF.osm).push(MEIERHOF.ring);
  // (and on the T-bar's drive hall and ticket house below the Strelaberg, js/lift-houses.js)
  const worldOf = (lift) => {
    const t = LIFT_TERMINALS.find((q) => q.valley && q.lift === lift);
    if (!t) return null;
    const { node, next } = t, yaw = Math.atan2(next.x - node.x, next.z - node.z), c = Math.cos(yaw), s = Math.sin(yaw);
    return (ring) => ring.map(([x, z]) => [node.x + x * c + z * s, node.z - x * s + z * c]);
  };
  const world = worldOf('Strelaberg-Strelapass'), jakob = worldOf('Jakobshornbahn Sektion 1');
  if (jakob) SURVEYED_FOOTPRINTS.set('w97447428', JAKOBSHORN_VALLEY.map(jakob));
  if (world) {
    SURVEYED_FOOTPRINTS.set('w1528449963', [world(STRELABERG.hall)]); SURVEYED_FOOTPRINTS.set('w26127045', [world(STRELABERG.tickets)]); SURVEYED_FOOTPRINTS.set('w1528449962', [world(STRELABERG.shed)]);
  }
  scene.add(group);
  group.userData.colliders = ropeways.colliders;
  group.userData.stats = { funiculars: BERGBAHNEN.funiculars.length, ropeways: BERGBAHNEN.ropeways.length };
  group.userData.funiculars = updateFuniculars.lines.map((l) => ({ label: l.f.label, run: l.run, length: l.paths[0].len - l.trainLength - 0.6 }));
  return { group, colliders: ropeways.colliders, setSkiers: ropeways.setSkiers, onLeave: ropeways.onLeave, clearTrees: ropeways.clearTrees, update(dt, focus = null) { dt = Math.min(dt, 0.1); updateFuniculars(dt, focus); ropeways.update(dt, focus); } };
}
