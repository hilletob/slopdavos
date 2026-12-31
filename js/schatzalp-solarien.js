import * as THREE from 'three/webgpu';
import { abs, float, fract, hash, length, max, min, mix, smoothstep, step, vec2, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { SOLARIEN, onWall, outwardRing, solariumOutlines, wallFrame, wallsOf } from './schatzalp-solarien-data.js';

export { SOLARIEN };

// The Solarium West and the Solarium Ost of the Schatzalp rebuilt by hand (js/schatzalp-solarien-data.js), standing in
// for swissBUILDINGS3D's roofs without walls, which hung in the air at the ends of the hotel's terrace: walls of
// cream-white boards from the ground up to the measured roofs, two floors of large windows with round corners in red
// frames, a red band between the floors, a grey plinth, flat mossy roofs with white eaves, and on each two square
// towers a red tent roof with a finial. Four meshes: the boards with their windows, the flat roofs, the tent roofs, the
// trim (one vertex-coloured mesh).

for (const h of SOLARIEN.houses) {
  excludeBuildings(h.exclude);
  // (the player's walls on the surveyed outlines, js/landmarks.js; the west one is not in OpenStreetMap: colliders())
  if (h.osm) SURVEYED_FOOTPRINTS.set(h.osm, solariumOutlines(h.id));
}

const STOREY = SOLARIEN.storey;
const BAY = 2.1;
const WIN = { lo: 0.68, hi: 2.62, half: 0.84, round: 0.26, frame: 0.1 };
// v of a wall: metres up its floors' grid, the ground floor's foot at 40 storeys; closed walls carry v − CLOSED
const UP = 40 * STOREY, CLOSED = 300 * STOREY;
const EAVES = 0.28; // how far the roofs reach out

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const BOARDS = [0.64, 0.6, 0.48], RED = [0.34, 0.035, 0.025], MOSS = [0.13, 0.15, 0.075], TENT = [0.29, 0.05, 0.035];
const C = { red: RED, white: [0.62, 0.61, 0.56], plinth: [0.24, 0.24, 0.23], glass: [0.03, 0.036, 0.042], knob: [0.4, 0.3, 0.12] };

function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(MOSS, 0.96);
  M.tent = SIMPLE_SKINS.snowRoof(TENT, 0.8);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: plain boards, a dark window per bay and floor, lit at night)
    M.boards = SIMPLE_SKINS.windowed(BOARDS, STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.85, 0.35, { bay: BAY, half: WIN.half });
    return M;
  }
  const near = fade(120, 380), fine = fade(18, 60);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  const { v, bay, bu, storey, fv, open } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
  // the distance to the window's outline, a rectangle with round corners (negative inside)
  const hh = (WIN.hi - WIN.lo) / 2, mid = (WIN.hi + WIN.lo) / 2;
  // sunk into the wall (js/window-depth.js)
  const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, depth: 0.12 });
  const q = abs(vec2(sunk.u, sunk.v.sub(mid))).sub(vec2(WIN.half - WIN.round, hh - WIN.round));
  const d = length(max(q, vec2(0, 0))).add(min(max(q.x, q.y), float(0))).sub(WIN.round);
  // (the red frame fills the opening's corners)
  const frame = sunk.win;
  const inner = smoothstep(0.012, -0.012, d.add(WIN.frame)).mul(sunk.win);
  const bars = smoothstep(0.045, 0.03, abs(sunk.u)).max(smoothstep(0.035, 0.02, abs(sunk.v.sub(WIN.hi - 0.62))));
  const pane = inner.mul(float(1).sub(bars.mul(near)));
  // the boards: a joint every 16 cm
  const joint = smoothstep(0.42, 0.5, abs(fract(v.div(0.16)).sub(0.5))).mul(fine);
  const wall = mix(vec3(...BOARDS).mul(0.93), vec3(...BOARDS).mul(1.04), worldNoise(0.35)).mul(float(1).sub(joint.mul(0.28)));
  const curtain = step(0.72, hash(bay.mul(41.3).add(storey.mul(17.9)))).mul(pane).mul(near);
  const glass = mix(vec3(0.022, 0.028, 0.032), vec3(0.075, 0.09, 0.105), worldNoise(0.09));
  let c = mix(wall, vec3(...RED), frame);
  c = mix(c, glass, pane);
  c = mix(c, vec3(0.5, 0.47, 0.4), curtain.mul(0.8));
  sunk.finish(m, c);
  const shiny = pane.mul(float(1).sub(curtain));
  m.roughnessNode = mix(float(0.85), float(0.12), shiny);
  m.metalnessNode = shiny.mul(0.5);
  m.emissiveNode = litWindow(bay, storey, 31, { share: 0.3, late: 0.06, tone: twoTones([1.0, 0.74, 0.44], [1.0, 0.86, 0.64], 0.6) })
    .mul(pane).mul(mix(float(1), float(0.5), curtain)).mul(nightGlow());
  sunk.mirror(m, shiny, bay.add(storey.mul(7.3)));
  M.boards = m;
  return M;
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The ground half a metre before a wall between s0 and s1: { lo, hi }
function groundBefore(F, s0, s1) {
  let lo = Infinity, hi = -Infinity;
  const n = Math.max(2, Math.ceil(s1 - s0));
  for (let k = 0; k <= n; k++) for (const o of [0, 0.5]) { const g = groundHeight(...onWall(F, s0 + (s1 - s0) * k / n, o)); lo = Math.min(lo, g); hi = Math.max(hi, g); }
  return { lo, hi };
}

// A piece of wall: `at` (its first bay's number) with a window in each of its bays, else closed
function boards(B, F, s0, s1, y0, y1, foot, at = null) {
  if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
  const P = (s, y) => { const [x, z] = onWall(F, s, 0); return [x, y, z]; };
  const v = (y) => y - foot + UP - (at === null ? CLOSED : 0), u0 = at === null ? 0 : (at - 0.5) * BAY, u1 = u0 + s1 - s0;
  B.quad('boards', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[u0, v(y0)], [u1, v(y0)], [u1, v(y1)], [u0, v(y1)]], { half: at === null ? 0 : 1e6 });
}

// A door in the middle of a wall: a red frame, a glazed leaf, a grey step
function door(B, F, y) {
  const m = F.len / 2, g = groundHeight(...onWall(F, m, 0.6));
  B.box('trim', F, m - 0.62, m + 0.62, 0, 0.07, y, y + 2.25, C.red);
  B.box('trim', F, m - 0.44, m + 0.44, 0.05, 0.09, y + 0.75, y + 2.07, C.glass);
  B.box('trim', F, m - 0.95, m + 0.95, 0, 0.75, Math.min(g, y) - 0.4, y, C.plinth);
}

function buildPart(B, house, part, count) {
  const { foot, floors, top } = part;
  for (const { F, edge, pieces } of wallsOf(house, part)) for (const { s0, s1, over } of pieces) {
    const L = s1 - s0, free = over === -Infinity;
    const ground = free ? groundBefore(F, s0, s1) : { lo: over, hi: over }, base = free ? ground.lo - 0.6 : over - 0.1;
    // the floors whose windows clear the ground (or the lower roof before the wall)
    const n = part.door === edge ? 0 : Math.floor((L - 0.4) / BAY);
    let first = 0;
    while (first < floors && foot + first * STOREY + WIN.lo < ground.hi + 0.15) first++;
    const y0 = foot + first * STOREY, y1 = foot + floors * STOREY;
    if (n > 0 && first < floors) {
      const w0 = (s0 + s1 - n * BAY) / 2, w1 = w0 + n * BAY;
      boards(B, F, s0, s1, base, y0, foot);
      boards(B, F, s0, w0, y0, y1, foot);
      boards(B, F, w0, w1, y0, y1, foot, count.bay);
      boards(B, F, w1, s1, y0, y1, foot);
      boards(B, F, s0, s1, y1, top, foot);
      count.bay += n + 3;
    } else boards(B, F, s0, s1, base, top, foot);
    if (free) B.box('trim', F, s0 - 0.03, s1 + 0.03, -0.05, 0.05, base, foot + 0.3, C.plinth);
    if (floors > 1 && foot + STOREY > ground.hi + 0.2) B.box('trim', F, s0 - 0.03, s1 + 0.03, -0.05, 0.05, foot + STOREY - 0.13, foot + STOREY + 0.13, C.red);
    // the eaves (a tower's go round it whole: tent)
    if (!part.apex) B.box('trim', F, s0 - (s0 < 0.01 ? EAVES : 0), s1 + (s1 > F.len - 0.01 ? EAVES : 0), -0.1, EAVES, top - 0.2, top + 0.03, C.white, { top: 'roof' });
    if (part.door === edge && free) door(B, F, foot + 0.02);
  }
  if (part.apex) tent(B, part);
  else flatRoof(B, outwardRing(part.ring), top);
}

// A tower's tent roof: the white eaves round it, four red slopes up to the tip, the finial
function tent(B, { ring, top, apex }) {
  const R = outwardRing(ring), F0 = wallFrame(R[0], R[1]);
  const cx = R.reduce((s, q) => s + q[0], 0) / 4, cz = R.reduce((s, q) => s + q[1], 0) / 4, y = top + 0.04;
  const far = 1 + EAVES * Math.SQRT2 / Math.hypot(R[0][0] - cx, R[0][1] - cz);
  const E = R.map(([x, z]) => [cx + (x - cx) * far, cz + (z - cz) * far]), tip = [cx, apex, cz];
  for (let i = 0; i < 4; i++) {
    const a = E[i], b = E[(i + 1) % 4], F = wallFrame(a, b);
    B.tri('tent', [a[0], y, a[1]], [b[0], y, b[1]], tip, [[0, 0], [F.len, 0], [F.len / 2, F.len / 2]]);
    B.quad('trim', [a[0], top - 0.2, a[1]], [b[0], top - 0.2, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], undefined, { colour: C.white });
    // (its underside, out from the wall)
    const c = R[i], d = R[(i + 1) % 4], u = top - 0.2;
    B.quad('trim', [c[0], u, c[1]], [d[0], u, d[1]], [b[0], u, b[1]], [a[0], u, a[1]], undefined, { colour: C.white });
  }
  // the finial: a post, a ball (an octahedron) and a point
  const F = { a: [cx, cz], u: F0.u, n: F0.n };
  B.box('trim', F, -0.05, 0.05, -0.05, 0.05, apex - 0.15, apex + 0.75, C.red);
  const r = 0.17, h = apex + 0.38, eq = [[r, 0], [0, r], [-r, 0], [0, -r]];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = eq[i], [bx, bz] = eq[(i + 1) % 4], a = [cx + ax, h, cz + az], b = [cx + bx, h, cz + bz];
    B.tri('trim', b, a, [cx, h + r, cz], undefined, { colour: C.knob });
    B.tri('trim', a, b, [cx, h - r, cz], undefined, { colour: C.knob });
  }
}

// A thin box along a wall from s0 to s1 (world heights, baseY set, so main.js' liftColliders leaves it be)
function wallCollider(F, s0, s1, baseY, top, hz = 0.22) {
  const [cx, cz] = onWall(F, (s0 + s1) / 2, 0), hx = (s1 - s0) / 2, cs = F.u[0], sn = -F.u[1];
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY, minY: baseY, maxY: top, obb: { cx, cz, hx, hz, cs, sn } };
}
/** The free walls of the house OpenStreetMap does not have (the west one) */
export function solariumColliders() {
  const out = [];
  for (const h of SOLARIEN.houses) if (!h.osm) for (const p of h.parts) for (const { F, pieces } of wallsOf(h, p)) for (const { s0, s1, over } of pieces) {
    if (over === -Infinity && s1 - s0 > 0.2) out.push(wallCollider(F, s0, s1, groundBefore(F, s0, s1).lo - 0.6, p.top));
  }
  return out;
}

/** Builds both solaria into `scene`. Returns { group, colliders } (the west one's walls; the east one's are on its outlines). */
export function buildSchatzalpSolarien(scene) {
  const root = new THREE.Group();
  root.name = 'Schatzalp Solarien';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ walls: 'boards', name: 'Schatzalp Solarien' }), count = { bay: 1 };
  for (const h of SOLARIEN.houses) for (const p of h.parts) buildPart(B, h, p, count);
  root.add(...B.meshes(materials()));
  scene.add(root);
  return { group: root, colliders: solariumColliders() };
}
