import * as THREE from 'three/webgpu';
import { attribute, float, floor, fract, hash, min, mix, mx_noise_float, positionWorld, select, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { WIESENER } from './wiesener-viadukt-data.js';
import { LANDWASSER, SCHMITTENTOBEL } from './landwasser-viadukt-data.js';

// js/viaduct.js
// The railway's stone viaducts (js/viaduct-kit.js), built by hand in place of the generic bridge the railway had there (a thin
// slab on posts, js/city-grid.js): the limestone masonry of the spandrel walls and the abutments, the arches' barrels with their
// rings of voussoirs standing a hand proud of the faces, the battered piers down to the gorge's floor on their footings with an
// impost band under each springing, the deck slab with its cornice, the curbs, the Wiesener Viadukt's walkway on its corbels
// and the steel railings along both edges.
// One merged geometry each and one material (the masonry's courses, the voussoirs, the coping, the steel and the concrete told
// apart by a vertex attribute and drawn in the shader): a single draw, a few thousand triangles, also for the phones.
// Their heights are the surveyed decks' (main.js placeOnTerrain leaves them be): the rails, the overhead line and the trains
// run on exactly the top of the masonry.

const VIADUCTS = [WIESENER, LANDWASSER, SCHMITTENTOBEL];
// No tree grows out of the piers or through the deck (js/city-grid.js leaves the surveyed footprints clear)
for (const V of VIADUCTS) if (V.LINE) SURVEYED_FOOTPRINTS.set(V.name, [V.footprintRing(5)]);

// Surface kinds (the aKind attribute)
const K = { masonry: 0, voussoir: 1, coping: 2, steel: 3, concrete: 4, footing: 5 };

// --- Geometry ------------------------------------------------------------------------------------------------------------
class Mesher {
  constructor(V) { this.V = V; this.pos = []; this.uv = []; this.kind = []; }
  // A triangle, turned to face along `hint` (a world vector)
  tri(a, b, c, ua, ub, uc, kind, hint) {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    if (nx * nx + ny * ny + nz * nz < 1e-10) return;
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    this.pos.push(...a, ...b, ...c);
    this.uv.push(...ua, ...ub, ...uc);
    this.kind.push(kind, kind, kind);
  }
  quad(a, b, c, d, ua, ub, uc, ud, kind, hint) {
    this.tri(a, b, c, ua, ub, uc, kind, hint);
    this.tri(a, c, d, ua, uc, ud, kind, hint);
  }
  // A quad with its texture coordinates from the world: along the face and up for the walls, x and z for the flats
  flatQuad(a, b, c, d, kind, hint) {
    const vertical = Math.abs(hint[1]) < 0.7 * Math.hypot(...hint);
    const l = Math.hypot(hint[0], hint[2]) || 1, tx = -hint[2] / l, tz = hint[0] / l;
    const t = (p) => (vertical ? [p[0] * tx + p[2] * tz, p[1]] : [p[0], p[2]]);
    this.quad(a, b, c, d, t(a), t(b), t(c), t(d), kind, hint);
  }
  /**
   * A profile swept along the bridge: `samples` [{ s, profile: [[o, y, kind], …] }] (the profile counter-clockwise in
   * the (o, y) plane, o to the south, y up; `closed` joins its last point to its first; a point's kind is its edge's to
   * the next). Two samples at the same s make the face across the bridge between their profiles (a step).
   */
  sweep(samples, { closed = false } = {}) {
    const { frameAt } = this.V;
    for (let i = 0; i + 1 < samples.length; i++) {
      const A = samples[i], B = samples[i + 1], fa = frameAt(A.s), fb = frameAt(B.s), ds = B.s - A.s;
      const fm = frameAt((A.s + B.s) / 2);
      const n = A.profile.length, edges = closed ? n : n - 1;
      for (let k = 0; k < edges; k++) {
        const k2 = (k + 1) % n;
        const [o1, y1, kind] = A.profile[k], [o2, y2] = A.profile[k2], [p1, q1] = B.profile[k], [p2, q2] = B.profile[k2];
        // the outward normal in (s, o, y): (P_A(k+1) − P_A(k)) × (P_B(k+1) − P_A(k+1))
        const a = [0, o2 - o1, y2 - y1], b = [ds, p2 - o2, q2 - y2];
        const Ns = a[1] * b[2] - a[2] * b[1], No = a[2] * b[0] - a[0] * b[2], Ny = a[0] * b[1] - a[1] * b[0];
        const hint = [fm.tx * Ns + fm.nx * No, Ny, fm.tz * Ns + fm.nz * No];
        const w = (f, o, y) => [f.x + f.nx * o, y, f.z + f.nz * o];
        const P1 = w(fa, o1, y1), P2 = w(fa, o2, y2), P3 = w(fb, p2, q2), P4 = w(fb, p1, q1);
        // texture: along the bridge and up the walls / across the flats; across and up on a step
        const wall = Math.abs(y2 - y1) > Math.abs(o2 - o1);
        const t = ds < 1e-6 ? (o, y) => [o, y] : wall ? (o, y, s) => [s, y] : (o, y, s) => [s, o];
        this.quad(P1, P2, P3, P4, t(o1, y1, A.s), t(o2, y2, A.s), t(p2, q2, B.s), t(p1, q1, B.s), kind, hint);
      }
    }
  }
  /** A box with sloping sides: `bottom` and `top` four corners each ([x, y, z], going round the same way); `faces` to draw */
  hexa(bottom, top, kind, { faces = 'sides top bottom' } = {}) {
    const c = [0, 1, 2].map((j) => (bottom.reduce((a, p) => a + p[j], 0) + top.reduce((a, p) => a + p[j], 0)) / 8);
    const face = (pts) => {
      const m = [0, 1, 2].map((j) => pts.reduce((a, p) => a + p[j], 0) / 4);
      this.flatQuad(...pts, kind, [m[0] - c[0], m[1] - c[1], m[2] - c[2]]);
    };
    if (faces.includes('sides')) for (let i = 0; i < 4; i++) face([bottom[i], bottom[(i + 1) % 4], top[(i + 1) % 4], top[i]]);
    if (faces.includes('top')) face(top);
    if (faces.includes('bottom')) face(bottom);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.kind, 1));
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// The lowest ground across the masonry at s (and a margin under it): where the abutments and footings stop
const lowestAcross = ({ place }, ground, s, from, to) => Math.min(...[from, (from + to) / 2, to].map((o) => { const p = place(s, o, 0); return ground(p[0], p[2]); }));

// A box in the bridge's frame at s (straight: the frame of its middle): s0..s1 along, o0..o1 across, y0..y1
function frameBox(M, s0, s1, o0, o1, y0, y1, kind, faces) {
  const f = M.V.frameAt((s0 + s1) / 2), m = (s0 + s1) / 2;
  const P = (s, o, y) => [f.x + f.tx * (s - m) + f.nx * o, y, f.z + f.tz * (s - m) + f.nz * o];
  const ring = (y) => [P(s0, o0, y), P(s1, o0, y), P(s1, o1, y), P(s0, o1, y)];
  M.hexa(ring(y0), ring(y1), kind, { faces });
}

// The piers: frustums from their tops (the springings) down into the ground, battered along and across, on a footing
function buildPier(M, ground, i) {
  const { BATTER, PIERS, WIDTH, frameAt, pierTop } = M.V;
  const pier = PIERS[i], top = pierTop(i), f = frameAt((pier.from + pier.to) / 2), half = (pier.to - pier.from) / 2;
  const P = (ds, o, y) => [f.x + f.tx * ds + f.nx * o, y, f.z + f.tz * ds + f.nz * o];
  const widths = (y) => [half + BATTER.along * (top - y), WIDTH / 2 + BATTER.across * (top - y)];
  // the foot: under the lowest ground round it (twice: the batter widens it)
  let foot = top - 10, lowest = 0, highest = 0;
  for (let pass = 0; pass < 3; pass++) {
    const [a, c] = widths(foot);
    let low = Infinity, high = -Infinity;
    for (const [sa, sc] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
      const p = P(sa * (a + 0.6), sc * (c + 0.6), 0), g = ground(p[0], p[2]);
      low = Math.min(low, g); high = Math.max(high, g);
    }
    foot = low - 2.5;
    lowest = low; highest = high;
  }
  const ring = (y, pad = 0) => { const [a, c] = widths(y); return [P(-a - pad, -c - pad, y), P(a + pad, -c - pad, y), P(a + pad, c + pad, y), P(-a - pad, c + pad, y)]; };
  M.hexa(ring(foot), ring(top), K.masonry, { faces: 'sides' });
  // the footing, a step wider, from below the ground to a little over its highest point
  const low = lowest, footTop = Math.min(top - 1, highest + 0.8);
  if (footTop > foot) M.hexa(ring(foot, 0.45), ring(footTop, 0.45), K.footing, { faces: 'sides top' });
  // the impost band under the springings
  M.hexa(ring(top - 0.45, 0.14), ring(top + 0.02, 0.14), K.coping);
  return { top, foot, low };
}

// An arch's ring of voussoirs on both faces, a hand proud of the wall, with its soffit edge and its back
function buildArchRings(M, arch) {
  const { WIDTH, frameAt, place, springOf } = M.V;
  const half = (arch.to - arch.from) / 2, mid = (arch.from + arch.to) / 2, yc = springOf(arch), N = arch.rise > 15 ? 48 : 28;
  const at = (th, grow) => [mid - Math.cos(th) * (half + grow), yc + Math.sin(th) * (arch.rise + grow)];
  const PROUD = 0.1;
  for (const side of [-1, 1]) {
    const face = side * (WIDTH / 2 + PROUD), wall = side * (WIDTH / 2 - 0.02);
    let arc = 0;
    for (let k = 0; k < N; k++) {
      const t0 = (Math.PI * k) / N, t1 = (Math.PI * (k + 1)) / N;
      const [s0, y0] = at(t0, 0), [s1, y1] = at(t1, 0), [S0, Y0] = at(t0, arch.ring), [S1, Y1] = at(t1, arch.ring);
      const len = Math.hypot(s1 - s0, y1 - y0);
      const f = frameAt((s0 + s1) / 2), out = [f.nx * side, 0, f.nz * side];
      const u0 = arc, u1 = arc + len;
      arc = u1;
      // the face
      M.quad(place(s0, face, y0), place(s1, face, y1), place(S1, face, Y1), place(S0, face, Y0), [u0, 0], [u1, 0], [u1, arch.ring], [u0, arch.ring], K.voussoir, out);
      // the soffit's edge (facing down into the opening) and the ring's back (up, over it)
      const down = [Math.cos((t0 + t1) / 2) * f.tx, -Math.sin((t0 + t1) / 2), Math.cos((t0 + t1) / 2) * f.tz];
      M.quad(place(s0, wall, y0), place(s1, wall, y1), place(s1, face, y1), place(s0, face, y0), [u0, 0], [u1, 0], [u1, PROUD], [u0, PROUD], K.voussoir, down);
      M.quad(place(S0, wall, Y0), place(S1, wall, Y1), place(S1, face, Y1), place(S0, face, Y0), [u0, 0], [u1, 0], [u1, PROUD], [u0, PROUD], K.voussoir, down.map((v) => -v));
    }
  }
}

/**
 * The viaduct's geometry (one BufferGeometry: position, normal, uv, aKind), its railings' colliders and a few numbers.
 * `ground(x, z)`: the terrain's height (js/terrain.js groundHeight).
 */
export function viaductGeometry(V, ground = groundHeight) {
  if (!V.LINE) return null;
  const { ABUTMENTS, ARCHES, DECK, PIERS, RAILING, WIDTH, bottomSamples, deckAt, frameAt, place, walkwayAt } = V, M = new Mesher(V);
  const [west, east] = ABUTMENTS;
  const top = (s) => deckAt(s) - DECK.slab + 0.02;
  const abutmentFoot = (s) => lowestAcross(V, ground, s, -WIDTH / 2 - 0.5, WIDTH / 2 + 0.5) - 2;

  // The masonry: the spandrel walls and abutments down to the arches' intrados, the piers' tops and the ground
  const bottoms = bottomSamples(abutmentFoot, 1);
  const w = WIDTH / 2;
  M.sweep(bottoms.map(({ s, b }) => ({ s, profile: [[-w, top(s), K.masonry], [-w, b, K.masonry], [w, b, K.masonry], [w, top(s), K.masonry]] })));
  // (its ends in the slopes)
  for (const [s, out] of [[west.from, -1], [east.to, 1]]) {
    const f = frameAt(s), b = abutmentFoot(s);
    M.flatQuad(place(s, -w, b), place(s, w, b), place(s, w, top(s)), place(s, -w, top(s)), K.masonry, [f.tx * out, 0, f.tz * out]);
  }

  // The piers and the arches' rings
  const piers = PIERS.map((_, i) => buildPier(M, ground, i));
  for (const arch of ARCHES) buildArchRings(M, arch);

  // The deck slab: the cornice overhanging the north wall, the track's bed between its curbs, the step down to the
  // walkway, the walkway on the left with its edge curb (closed profile, counter-clockwise)
  const slab = [];
  const slabProfile = (s) => {
    const D = deckAt(s);
    if (!V.walkway) { // (the same on both sides)
      const e = -DECK.north;
      return [[-e, D - DECK.slab, K.coping], [e, D - DECK.slab, K.coping], [e, D + DECK.curb, K.coping], [e - 0.3, D + DECK.curb, K.coping],
        [e - 0.3, D, K.concrete], [0.3 - e, D, K.coping], [0.3 - e, D + DECK.curb, K.coping], [-e, D + DECK.curb, K.coping]];
    }
    const P = walkwayAt(s), wb = P - DECK.walkSlab;
    return [
      [DECK.north, D - DECK.slab, K.coping], [2.0, D - DECK.slab, K.coping], [2.0, wb, K.concrete], [DECK.edge, wb, K.concrete],
      [DECK.edge, P + 0.15, K.coping], [DECK.edge - 0.15, P + 0.15, K.coping], [DECK.edge - 0.15, P, K.concrete], [DECK.walkway, P, K.coping],
      [DECK.walkway, D, K.concrete], [DECK.north + 0.3, D, K.coping], [DECK.north + 0.3, D + DECK.curb, K.coping], [DECK.north, D + DECK.curb, K.coping]
    ];
  };
  for (let s = west.from; s < east.to; s += 1) slab.push({ s, profile: slabProfile(s) });
  slab.push({ s: east.to, profile: slabProfile(east.to) });
  M.sweep(slab, { closed: true });
  // (its ends: the profile's outline triangulated)
  for (const [s, out] of [[west.from, -1], [east.to, 1]]) {
    const f = frameAt(s), prof = slabProfile(s);
    const tris = THREE.ShapeUtils.triangulateShape(prof.map(([o, y]) => new THREE.Vector2(o, y)), []);
    for (const [a, b, c] of tris) {
      const p = [a, b, c].map((k) => place(s, prof[k][0], prof[k][1]));
      M.tri(p[0], p[1], p[2], [prof[a][0], prof[a][1]], [prof[b][0], prof[b][1]], [prof[c][0], prof[c][1]], K.coping, [f.tx * out, 0, f.tz * out]);
    }
  }

  // The walkway's corbels under its slab, every 2.5 m
  for (let s = 1.25; V.walkway && s < east.from; s += 2.5) {
    const P = walkwayAt(s) - DECK.walkSlab, f = frameAt(s);
    const Q = (ds, o, y) => [f.x + f.tx * ds + f.nx * o, y, f.z + f.tz * ds + f.nz * o];
    const ring = (o0, o1, y0, y1) => [Q(-0.22, o0, y0), Q(0.22, o0, y0), Q(0.22, o1, y1), Q(-0.22, o1, y1)];
    M.hexa(ring(w - 0.05, DECK.edge - 0.3, P - 0.8, P - 0.12), ring(w - 0.05, DECK.edge - 0.3, P + 0.01, P + 0.01), K.coping, { faces: 'sides bottom' });
  }

  // The railings: posts every 2 m on the curbs, a handrail and a middle rail
  const colliders = [];
  const railing = (o, from, to, baseAt) => {
    const h = RAILING.height;
    for (let s = from; s <= to + 1e-6; s += RAILING.post) {
      const b = baseAt(s);
      frameBox(M, s - 0.04, s + 0.04, o - 0.04, o + 0.04, b - 0.02, b + h, K.steel, 'sides top');
    }
    for (const [lo, hi] of [[h - 0.06, h + 0.02], [h * 0.48, h * 0.48 + 0.05]]) {
      const samples = [];
      for (let s = from; s < to; s += 2) samples.push({ s, profile: [[o - 0.03, baseAt(s) + lo, K.steel], [o + 0.03, baseAt(s) + lo, K.steel], [o + 0.03, baseAt(s) + hi, K.steel], [o - 0.03, baseAt(s) + hi, K.steel]] });
      const s = to;
      samples.push({ s, profile: [[o - 0.03, baseAt(s) + lo, K.steel], [o + 0.03, baseAt(s) + lo, K.steel], [o + 0.03, baseAt(s) + hi, K.steel], [o - 0.03, baseAt(s) + hi, K.steel]] });
      M.sweep(samples, { closed: true });
    }
    // (solid for the player: a box every ~6 m, as js/city-grid.js does the bridges' parapets)
    for (let s = from; s < to - 0.5; s += 6) {
      const s1 = Math.min(to, s + 6), f = frameAt((s + s1) / 2), [cx, , cz] = place((s + s1) / 2, o, 0);
      const hx = (s1 - s) / 2, hz = 0.15, cs = f.tx, sn = -f.tz;
      const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
      const y0 = Math.min(baseAt(s), baseAt(s1)), y1 = Math.max(baseAt(s), baseAt(s1));
      colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0 - 1, maxY: y1 + h, obb: { cx, cz, hx, hz, cs, sn } });
    }
  };
  railing(RAILING.north, west.from + 0.2, east.to - 0.2, (s) => deckAt(s) + DECK.curb);
  if (V.walkway) railing(RAILING.south, 0.2, east.to - 0.2, (s) => walkwayAt(s) + 0.15);
  else railing(-RAILING.north, west.from + 0.2, east.to - 0.2, (s) => deckAt(s) + DECK.curb);

  const geometry = M.geometry();
  return {
    geometry, colliders,
    stats: { triangles: M.pos.length / 9, piers: piers.map((p) => ({ top: p.top, foot: p.foot, height: p.top - p.low })), arches: ARCHES.length }
  };
}

// --- Material ------------------------------------------------------------------------------------------------------------
// Grey-beige limestone in courses of rough blocks with recessed mortar joints, the voussoirs cut radially, the coping in
// long smooth stones, dark grey-green steel, grey concrete; weathered darker in streaks down the faces.
let shared = null;
function viaductMaterial() {
  if (shared) return shared;
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  const kind = attribute('aKind', 'float');
  const u = uv().x.add(5000), v = uv().y.add(5000);
  const is = (k) => step(k - 0.5, kind).mul(step(kind, k + 0.5));
  // the courses: 0.38–0.58 m high, blocks 0.6–1.4 m long, each course shifted
  const course = float(0.47), row = floor(v.div(course)), rowSeed = hash(row);
  const blockLen = mix(float(0.6), float(1.4), rowSeed);
  const uu = u.div(blockLen).add(rowSeed.mul(13.1)), col = floor(uu);
  const fu = fract(uu), fv = fract(v.div(course));
  const blockSeed = hash(col.add(row.mul(7919)));
  const jointCourse = min(min(fu, fu.oneMinus()).mul(blockLen), min(fv, fv.oneMinus()).mul(course));
  // the voussoirs: radial joints every ~0.55 m along the arch (u), none along it
  const vu = u.div(0.55), vfu = fract(vu), vSeed = hash(floor(vu).add(17));
  const jointVoussoir = min(vfu, vfu.oneMinus()).mul(0.55);
  // the coping: 1.6 m stones
  const cu = u.div(1.6), cfu = fract(cu), cSeed = hash(floor(cu).add(29));
  const jointCoping = min(cfu, cfu.oneMinus()).mul(1.6);

  const voussoir = is(K.voussoir), coping = is(K.coping), steel = is(K.steel), concrete = is(K.concrete), footing = is(K.footing);
  const joint = select(voussoir.greaterThan(0.5), jointVoussoir, select(coping.greaterThan(0.5), jointCoping, jointCourse));
  const seed = select(voussoir.greaterThan(0.5), vSeed, select(coping.greaterThan(0.5), cSeed, blockSeed));
  const mortar = smoothstep(0.035, 0.012, joint).mul(float(1).sub(steel).sub(concrete));
  // the stone: grey to beige from block to block, rough within it
  const rough = mx_noise_float(positionWorld.mul(2.3)).mul(0.5).add(0.5);
  const grain = mx_noise_float(positionWorld.mul(9.0)).mul(0.5).add(0.5);
  const grey = vec3(0.19, 0.188, 0.18), beige = vec3(0.25, 0.222, 0.18), pale = vec3(0.27, 0.262, 0.24);
  let stone = mix(grey, beige, seed.mul(0.8).add(rough.mul(0.3)).clamp(0, 1));
  stone = stone.mul(rough.mul(0.18).add(grain.mul(0.12)).add(0.82));
  stone = mix(stone, pale.mul(grain.mul(0.15).add(0.88)), coping.mul(0.75));
  stone = mix(stone, stone.mul(0.78), footing);
  // weathering: dark streaks running down the faces from the deck, a damp darkening towards the foot
  const streak = smoothstep(0.55, 0.85, mx_noise_float(positionWorld.mul(vec3(0.9, 0.04, 0.9))).mul(0.5).add(0.5));
  stone = stone.mul(float(1).sub(streak.mul(0.28)));
  const masonryColour = mix(stone, vec3(0.11, 0.106, 0.098), mortar);
  const steelColour = vec3(0.06, 0.075, 0.07), concreteColour = vec3(0.2, 0.2, 0.195).mul(grain.mul(0.1).add(0.92));
  m.colorNode = mix(mix(masonryColour, steelColour, steel), concreteColour, concrete);
  m.roughnessNode = mix(mix(float(0.93), float(0.55), steel), float(0.85), concrete).add(mortar.mul(0.05)).min(1);
  m.metalnessNode = steel.mul(0.45);
  return shared = m;
}

const SEEN = 3500; // m: how far off they show on a phone, across their valley

/** Builds the viaducts into `scene`. Returns { group, colliders } (the railings, at world heights: baseY set, so liftColliders
 *  leaves them be). `near` (js/near-parts.js, the phone): each only when the camera comes near */
export function buildViaducts(scene, near = null) {
  const group = new THREE.Group(), colliders = [];
  group.name = 'Viaducts';
  group.userData.terrain = 'absolute'; // their heights are surveyed (main.js placeOnTerrain leaves them be)
  const build = (V) => {
    const built = viaductGeometry(V, groundHeight), mesh = new THREE.Mesh(built.geometry, viaductMaterial());
    mesh.name = V.name;
    mesh.castShadow = mesh.receiveShadow = true;
    return { objects: [mesh], colliders: built.colliders };
  };
  for (const V of VIADUCTS) {
    if (!V.LINE) continue;
    if (near) {
      const ring = V.footprintRing(5), xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      near.add({ name: V.name, box: { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) }, reach: SEEN, into: group, build: () => build(V) });
      continue;
    }
    const built = build(V);
    group.add(...built.objects);
    colliders.push(...built.colliders);
  }
  scene.add(group);
  return { group, colliders };
}
