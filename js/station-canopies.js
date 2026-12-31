import * as THREE from 'three/webgpu';
import { abs, attribute, exp, float, fract, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight, inOpening } from './terrain.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, nightGlow } from './building-kit.js';
import { PLATFORM_RISE } from './landmark-buildings-data.js';
import { CANOPIES, TUBES, at, innerAt, posts, topAt } from './station-canopies-data.js';

// js/station-canopies.js — the platform roofs of Davos Dorf and Davos Platz, the house platforms' and the island's
// (sources and shapes: js/station-canopies-data.js). A roof is its sheet, snowy in winter, a copper edge over a white
// board, white boards beneath on rafters, and the frames that carry it: steel with purlins and ties in Davos Dorf,
// concrete curving from the post into the beam in Davos Platz; under it the lights, the blue name boards and a clock.

for (const R of CANOPIES) if (R.exclude) excludeBuildings(R.exclude);
// (OSM's hut on the island platform: nothing was ever drawn there, only its walls stood in the way, 9 m high)
SURVEYED_FOOTPRINTS.set('w853184692', []);

const COLOURS = {
  copper: [0.2, 0.078, 0.042], board: [0.62, 0.61, 0.57], rafter: [0.56, 0.55, 0.52], steel: [0.03, 0.036, 0.046], concrete: [0.6, 0.545, 0.42],
  hanger: [0.05, 0.052, 0.058], blue: [0.012, 0.03, 0.16]
};
const EDGE = 0.1, BOARD = 0.24; // (m down from the surface: the copper, the white board under it)
const SOFFIT = 0.16, RAFTER = 0.12;
const ATLAS = { dorf: [0, 0, 384, 64], platz: [0, 64, 384, 64], clock: [384, 0, 128, 128] }, ATLAS_SIZE = [512, 128];

function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [key, text] of [['dorf', 'Davos Dorf'], ['platz', 'Davos Platz']]) cell(key, (w, h) => {
    g.fillStyle = '#1b3486'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.font = 'bold 42px Helvetica, Arial, sans-serif'; g.fillText(text, w / 2, h / 2 + 2, w - 24);
  });
  cell('clock', (w, h) => {
    const r = w / 2 - 2, hand = (a, l, width, colour) => { g.strokeStyle = colour; g.lineWidth = width; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.sin(a) * r * l, h / 2 - Math.cos(a) * r * l); g.stroke(); };
    g.fillStyle = '#22262c'; g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f6f6f2'; g.beginPath(); g.arc(w / 2, h / 2, r - 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#111';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, l = i % 3 ? 0.7 : 0.62;
      g.lineWidth = i % 3 ? 4 : 7; g.beginPath(); g.moveTo(w / 2 + Math.sin(a) * r * l, h / 2 - Math.cos(a) * r * l); g.lineTo(w / 2 + Math.sin(a) * r * 0.86, h / 2 - Math.cos(a) * r * 0.86); g.stroke();
    }
    hand((10 + 10 / 60) / 12 * Math.PI * 2, 0.5, 9, '#111'); hand((10 / 60) * Math.PI * 2, 0.76, 7, '#111'); hand((40 / 60) * Math.PI * 2, 0.66, 3, '#c8141c');
  });
  return canvasTexture(canvas);
}

// What the tubes light at (uv: metres along from the first tube's middle, metres in from the track's edge), `reach` m wide
const TUBE_LIGHT = [1.0, 0.95, 0.84];
const underTubes = (reach) => {
  const along = abs(fract(uv().x.div(TUBES.every).add(0.5)).sub(0.5)).mul(TUBES.every).sub(TUBES.length / 2).max(0), across = abs(uv().y).sub(TUBES.off);
  return exp(along.mul(along).add(across.mul(across)).div(-reach * reach));
};

function materials() {
  const M = {
    roof: SIMPLE_SKINS.snowRoof([0.2, 0.2, 0.195], 0.85),
    trim: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 }),
    light: SIMPLE_SKINS.glow([0.75, 0.76, 0.74], 0.4, 0, TUBE_LIGHT, 1.6)
  };
  M.decal = decalMaterial(atlasTexture());
  if (QUALITY.simpleMaterials) { M.soffit = SIMPLE_SKINS.glow(COLOURS.board, 0.8, 0, TUBE_LIGHT, 0.12); return M; }
  // the boards, 0.14 m wide along the platform, a joint between two; gone with the distance before they shimmer
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
  const joint = smoothstep(0.42, 0.49, abs(fract(uv().y.div(0.14)).sub(0.5))).mul(fade(7, 24));
  m.colorNode = mix(vec3(...COLOURS.board), vec3(...COLOURS.board).mul(0.45), joint);
  m.emissiveNode = m.colorNode.mul(vec3(...TUBE_LIGHT)).mul(underTubes(0.9).mul(0.5).add(0.09)).mul(nightGlow());
  M.soffit = m;
  // (the frames in the tubes' light, and the pools under them on the platform: light added to what lies there)
  M.trim.emissiveNode = attribute('color', 'vec3').mul(vec3(...TUBE_LIGHT)).mul(nightGlow().mul(0.1));
  const p = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  p.colorNode = vec3(...TUBE_LIGHT).mul(underTubes(2.2).mul(nightGlow()).mul(float(0.07)));
  M.pool = p;
  return M;
}

/** One roof's pieces in its own frame (u along, w across, y up) */
function frameOf(B, R) {
  const P = ([u, w, y]) => { const [x, z] = at(R, u, w); return [x, y, z]; };
  // a face, turned so that it looks away from `from` (a point behind it, in the frame)
  const face = (bucket, pts, from, colour = null, uvs = undefined) => {
    const q = pts.map(P), f = P(from), [a, b, d] = [q[0], q[1], q.at(-1)];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, c = [0, 1, 2].map((k) => q.reduce((s, p) => s + p[k], 0) / q.length);
    let t = uvs ?? (q.length === 4 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [1, 0], [0, 1]]);
    if (nx * (c[0] - f[0]) + ny * (c[1] - f[1]) + nz * (c[2] - f[2]) < 0) { q.reverse(); t = [...t].reverse(); }
    if (q.length === 4) B.quad(bucket, ...q, t, { colour }); else B.tri(bucket, ...q, t, { colour });
  };
  // an outline [[w, y] …] across the platform, from u0 to u1 thick
  const plate = (ring, u0, u1, colour, bucket = 'trim') => {
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring.map(([w, y]) => new THREE.Vector2(w, y)), [])) {
      for (const [u, other] of [[u0, u1], [u1, u0]]) face(bucket, [i, j, k].map((n) => [u, ...ring[n]]), [other, ...ring[i]], colour);
    }
    const turn = Math.sign(ring.reduce((s, [w, y], i) => { const [w2, y2] = ring[(i + 1) % ring.length]; return s + w * y2 - w2 * y; }, 0));
    ring.forEach(([w, y], i) => {
      const [w2, y2] = ring[(i + 1) % ring.length], n = [(y2 - y) * turn, (w - w2) * turn]; // (out of the outline)
      face(bucket, [[u0, w, y], [u1, w, y], [u1, w2, y2], [u0, w2, y2]], [(u0 + u1) / 2, (w + w2) / 2 - n[0], (y + y2) / 2 - n[1]], colour);
    });
  };
  // a bar between two points, `a` wide (level) and `h` high
  const bar = ([u0, w0, y0], [u1, w1, y1], a, h, colour, bucket = 'trim') => {
    const L = Math.hypot(u1 - u0, w1 - w0) || 1, n = [-(w1 - w0) / L * a / 2, (u1 - u0) / L * a / 2], mid = [(u0 + u1) / 2, (w0 + w1) / 2, (y0 + y1) / 2];
    const c = (e, s, t) => (e ? [u1 + n[0] * s, w1 + n[1] * s, y1 + (t * h) / 2] : [u0 + n[0] * s, w0 + n[1] * s, y0 + (t * h) / 2]);
    for (const s of [1, -1]) face(bucket, [c(0, s, -1), c(1, s, -1), c(1, s, 1), c(0, s, 1)], mid, colour);
    for (const t of [1, -1]) face(bucket, [c(0, -1, t), c(1, -1, t), c(1, 1, t), c(0, 1, t)], mid, colour);
    for (const e of [0, 1]) face(bucket, [c(e, -1, -1), c(e, 1, -1), c(e, 1, 1), c(e, -1, 1)], mid, colour);
  };
  return { P, face, plate, bar };
}

/** The sheet, its edges and the boards beneath */
function buildSheet(R, K) {
  const y = (w) => topAt(R, w), folds = R.top.map(([w]) => w), first = R.parts[0][0] + TUBES.first;
  for (const [u0, u1, a, b] of R.parts) {
    // (across: from the edge over the track to the inner one, a strip per slope)
    const lo = Math.min(R.outer, a, b), hi = Math.max(R.outer, a, b), s = Math.sign(a - R.outer);
    const cuts = [0, 1, ...folds.filter((w) => w > lo + 0.05 && w < hi - 0.05).map((w) => (w - R.outer) / (Math.max(s * (a - R.outer), s * (b - R.outer)) * s))].sort((p, q) => p - q);
    for (let i = 1; i < cuts.length; i++) {
      const W = (e, k) => R.outer + ((e ? b : a) - R.outer) * k, [k0, k1] = [cuts[i - 1], cuts[i]];
      const q = [[u0, W(0, k0)], [u1, W(1, k0)], [u1, W(1, k1)], [u0, W(0, k1)]], t = q.map(([u, w]) => [u - first, w - R.outer]);
      K.face('roof', q.map(([u, w]) => [u, w, y(w)]), [(u0 + u1) / 2, q[0][1], -1000], null, t);
      K.face('soffit', q.map(([u, w]) => [u, w, y(w) - SOFFIT]), [(u0 + u1) / 2, q[0][1], 1000], null, t);
    }
  }
  // the edges: over the track in one, inside along each part, at the ends and where the roof steps in
  const edge = (p, q, from) => {
    const down = (v, d0, d1, o) => [[v[0][0], v[0][1], y(v[0][1]) - d0], [v[1][0], v[1][1], y(v[1][1]) - d0], [v[1][0], v[1][1], y(v[1][1]) - d1], [v[0][0], v[0][1], y(v[0][1]) - d1]].map(([u, w, h]) => [u + o[0], w + o[1], h]);
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let n = [(q[1] - p[1]) / L, (p[0] - q[0]) / L];
    if ((from[0] - p[0]) * n[0] + (from[1] - p[1]) * n[1] > 0) n = [-n[0], -n[1]];
    const back = [from[0], from[1], y(p[1]) - EDGE / 2], O = 0.045;
    K.face('trim', down([p, q], -0.03, EDGE, [n[0] * O, n[1] * O]), back, COLOURS.copper);
    K.face('trim', down([p, q], EDGE, BOARD, [0, 0]), back, COLOURS.board);
    // (the copper's top and foot, its thickness before the board)
    const lip = (d, side) => K.face('trim', [[p[0], p[1], y(p[1]) - d], [q[0], q[1], y(q[1]) - d], [q[0] + n[0] * O, q[1] + n[1] * O, y(q[1]) - d], [p[0] + n[0] * O, p[1] + n[1] * O, y(p[1]) - d]], [p[0], p[1], side * 1000], COLOURS.copper);
    lip(-0.03, -1); lip(EDGE, 1);
  };
  const head = R.parts[0], last = R.parts.at(-1), split = (w0, w1) => [w0, ...folds.filter((w) => w > Math.min(w0, w1) + 0.05 && w < Math.max(w0, w1) - 0.05).sort((p, q) => (p - q) * Math.sign(w1 - w0)), w1];
  const across = (u, w0, w1, inU) => { const s = split(w0, w1); for (let i = 1; i < s.length; i++) if (Math.abs(s[i] - s[i - 1]) > 0.05) edge([u, s[i - 1]], [u, s[i]], [inU, (s[i] + s[i - 1]) / 2]); };
  edge([head[0], R.outer], [last[1], R.outer], [(head[0] + last[1]) / 2, last[3]]);
  R.parts.forEach(([u0, u1, a, b], i) => {
    edge([u0, a], [u1, b], [(u0 + u1) / 2, R.outer]);
    const next = R.parts[i + 1];
    if (next) across(u1, b, next[2], Math.abs(b - R.outer) > Math.abs(next[2] - R.outer) ? u0 : next[1]);
  });
  across(head[0], R.outer, head[2], head[1]); across(last[1], R.outer, last[3], last[0]);
}

/** The rafters under the boards, the lights between them */
function buildRafters(R, K, near) {
  const y = (w) => topAt(R, w) - SOFFIT, u0 = R.parts[0][0], u1 = R.parts.at(-1)[1], folds = R.top.map(([w]) => w);
  if (near) for (let u = u0 + 0.12; u < u1; u += R.kind === 'steel' ? 0.85 : 0.7) {
    const wi = innerAt(R, u), s = Math.sign(wi - R.outer), run = [R.outer + s * 0.03, ...folds.filter((w) => s * (w - R.outer) > 0.1 && s * (wi - w) > 0.1).sort((p, q) => s * (p - q)), wi - s * 0.03];
    for (let i = 1; i < run.length; i++) {
      const [a, b] = [run[i - 1], run[i]], c = (du, w, d) => [u + du, w, y(w) - d], mid = [u, (a + b) / 2, y((a + b) / 2) - RAFTER / 2], h = 0.045;
      for (const du of [h, -h]) K.face('trim', [c(du, a, 0), c(du, b, 0), c(du, b, RAFTER), c(du, a, RAFTER)], mid, COLOURS.rafter);
      K.face('trim', [c(-h, a, RAFTER), c(h, a, RAFTER), c(h, b, RAFTER), c(-h, b, RAFTER)], mid, COLOURS.rafter);
    }
    K.face('trim', [[u - 0.045, run[0], y(run[0])], [u + 0.045, run[0], y(run[0])], [u + 0.045, run[0], y(run[0]) - RAFTER], [u - 0.045, run[0], y(run[0]) - RAFTER]], [u, wi, y(run[0]) - RAFTER / 2], COLOURS.rafter);
  }
  const wl = R.outer + Math.sign(R.parts[0][2] - R.outer) * TUBES.off, half = TUBES.length / 2;
  for (let u = u0 + TUBES.first; u < u1 - 1; u += TUBES.every) K.bar([u - half, wl, y(wl) - RAFTER - 0.05], [u + half, wl, y(wl) - RAFTER - 0.05], 0.12, 0.08, null, 'light');
}

/** Davos Dorf's frames: H columns, beams tapering to both edges, purlins along, ties crossed in every third bay */
function buildSteel(R, K, colliders, near) {
  const P = posts(R), u0 = R.parts[0][0], u1 = R.parts.at(-1)[1], C = COLOURS.steel;
  const under = (w) => topAt(R, w) - SOFFIT - RAFTER, PURLIN = 0.18, beamTop = (w) => under(w) - PURLIN;
  for (const [u, w] of P) {
    const wi = innerAt(R, u), s = Math.sign(wi - R.outer), [x, z] = at(R, u, w), g = groundHeight(x, z) - 0.15, foot = beamTop(w) - 0.5;
    colliders.push({ minX: x - 0.22, maxX: x + 0.22, minZ: z - 0.22, maxZ: z + 0.22, baseY: g, minY: g, maxY: foot });
    // the column: two flanges and the web between them, a plate at its foot
    K.plate([[w - 0.19, g], [w - 0.15, g], [w - 0.15, foot], [w - 0.19, foot]], u - 0.16, u + 0.16, C);
    K.plate([[w + 0.15, g], [w + 0.19, g], [w + 0.19, foot], [w + 0.15, foot]], u - 0.16, u + 0.16, C);
    K.plate([[w - 0.15, g], [w + 0.15, g], [w + 0.15, foot], [w - 0.15, foot]], u - 0.025, u + 0.025, C);
    K.plate([[w - 0.26, g], [w + 0.26, g], [w + 0.26, g + 0.3], [w - 0.26, g + 0.3]], u - 0.22, u + 0.22, C);
    // the beams: web and flanges, from 0.5 m deep over the column to 0.2 m near the edges
    for (const e of [R.outer + s * 0.35, wi - s * 0.3]) {
      if (Math.abs(e - w) < 0.4) continue;
      const a = [w, beamTop(w)], b = [e, beamTop(e)], da = 0.52, db = 0.2;
      K.plate([a, b, [b[0], b[1] - db], [a[0], a[1] - da]], u - 0.02, u + 0.02, C);
      K.plate([a, b, [b[0], b[1] - 0.035], [a[0], a[1] - 0.035]], u - 0.11, u + 0.11, C);
      K.plate([[a[0], a[1] - da + 0.035], [b[0], b[1] - db + 0.035], [b[0], b[1] - db], [a[0], a[1] - da]], u - 0.11, u + 0.11, C);
    }
  }
  const s = Math.sign(R.parts[0][2] - R.outer);
  // the purlins: near the edge over the track, half way and over the columns all along, inside where the roof is wide
  for (const [w, a, b] of [[R.outer + s * 0.6, u0, u1], [R.outer + s * 2.4, u0, u1], ...R.parts.flatMap(([a, b, wi]) => [R.post - s * 0.25, R.post + s * 2.1, R.post + s * 4].filter((w) => s * (wi - w) > 0.3).map((w) => [w, a, b]))]) {
    const y = under(w) - PURLIN / 2;
    K.bar([a + 0.1, w, y], [b - 0.1, w, y], near ? 0.03 : 0.1, PURLIN, C);
    if (near) for (const d of [1, -1]) K.bar([a + 0.1, w, y + d * (PURLIN / 2 - 0.012)], [b - 0.1, w, y + d * (PURLIN / 2 - 0.012)], 0.11, 0.024, C);
  }
  if (near) for (let i = 0; i + 1 < P.length; i += 3) {
    const [ua, ub] = [P[i][0], P[i + 1][0]], [wa, wb] = [R.outer + s * 0.6, R.post - s * 0.25], y = (w) => beamTop(w) - 0.03;
    K.bar([ua, wa, y(wa)], [ub, wb, y(wb)], 0.035, 0.035, C); K.bar([ua, wb, y(wb)], [ub, wa, y(wa)], 0.035, 0.035, C);
  }
}

/** Davos Platz' frames: concrete posts whose sides curve out into the beams to both edges; a beam along near the edge */
function buildConcrete(R, K, colliders) {
  const C = COLOURS.concrete, H = 0.17;
  const under = (w) => topAt(R, w) - SOFFIT - RAFTER, s = Math.sign(R.parts[0][2] - R.outer);
  for (const [u, w] of posts(R)) {
    // (over the stairs and the ramp of the island platform, js/subways.js, a post either side of them; by the house's
    // ramp it stands on their middle wall, its foot down beside it)
    const wi = innerAt(R, u), [x0, z0] = at(R, u, w), HALF = 0.24, open = inOpening(x0, z0, 0.3), apart = open && R.id === 'island' ? 1.52 : 0;
    const g = groundHeight(x0, z0) - (open && !apart ? 2.4 : 0.15), feet = apart ? [w + Math.sign(R.outer - w) * apart, w - Math.sign(R.outer - w) * apart] : [w, w];
    for (const f of apart ? feet : [w]) { const [x, z] = at(R, u, f); colliders.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25, baseY: g, minY: g, maxY: under(f) }); }
    // one outline: along the beams' top, down to a tip, back in to the curve, down the post, and the same on the other side
    const side = (e, w) => {
      const d = Math.sign(e - w), reach = Math.abs(e - w) - HALF, r = Math.min(1.25, Math.max(0, reach)), tip = 0.24, root = 0.5;
      if (reach < 0.25) return [[w + d * HALF, under(w)], [w + d * HALF, g]];
      const low = (v) => under(v) - tip - (root - tip) * (1 - (Math.abs(v - w) - HALF) / reach), a = w + d * (HALF + r), pts = [[e, under(e)], [e, low(e)]];
      const y0 = low(a), drop = Math.min(1.15, y0 - g - 1.6);
      for (let i = 0; i <= 7; i++) { const t = (i / 7) * Math.PI / 2; pts.push([w + d * (HALF + r * (1 - Math.sin(t))), y0 - drop * (1 - Math.cos(t))]); }
      return [...pts, [w + d * HALF, g]];
    };
    const [p, q] = [side(R.outer + s * 0.45, feet[0]), side(wi - s * 0.3, feet[1])];
    const gate = apart ? [0, 1].flatMap((i) => { const v = feet[i] - Math.sign(feet[i] - w) * HALF, leg = [[v, g], [v, under(v) - 0.42]]; return i ? leg.reverse() : leg; }) : [];
    K.plate([[w, under(w)], ...p, ...gate, ...q.reverse()], u - H, u + H, C);
  }
  // the beam along, 0.9 m in from the edge over the track, and the one over the posts
  for (const [w, h] of [[R.outer + s * 0.9, 0.26], ...(R.id === 'island' ? [[R.post + s * 2.2, 0.26]] : [])]) {
    for (const [a, b, wi, wj] of R.parts) { if (s * (Math.min(s * wi, s * wj) * s - w) > 0.3) K.bar([a, w, under(w) - h / 2 + 0.06], [b, w, under(w) - h / 2 + 0.06], 0.16, h, C); }
  }
}

/** The tubes' light on the platform: a sheet close over it, from the track's edge to the platform's inner one (R.deck) */
function buildPools(R, K) {
  const u0 = R.parts[0][0], u1 = R.parts.at(-1)[1], first = u0 + TUBES.first, s = Math.sign(R.parts[0][2] - R.outer);
  const w1 = (u) => R.deck ?? innerAt(R, u) - s * 0.9, y = (u, w) => groundHeight(...at(R, u, w)) + PLATFORM_RISE + 0.055;
  const n = Math.ceil((u1 - u0) / 1.5), across = 3;
  for (let i = 0; i < n; i++) {
    const a = u0 + ((u1 - u0) * i) / n, b = u0 + ((u1 - u0) * (i + 1)) / n, W = (u, j) => R.outer + ((w1(u) - R.outer) * j) / across;
    for (let j = 0; j < across; j++) {
      const q = [[a, W(a, j)], [b, W(b, j)], [b, W(b, j + 1)], [a, W(a, j + 1)]];
      K.face('pool', q.map(([u, w]) => [u, w, y(u, w)]), [a, R.outer, -1000], null, q.map(([u, w]) => [u - first, w - R.outer]));
    }
  }
}

/** A board along a wall under the roof's inner edge (R.walls: [u0, u1]): the roof ends on it, the wall's own eave behind */
function buildWallPlates(R, K) {
  for (const [a, b] of R.walls || []) {
    const s = Math.sign(R.parts[0][2] - R.outer), w = (u) => innerAt(R, u) - s * 0.05, y = (u) => topAt(R, w(u)) - SOFFIT - 0.23;
    K.bar([a, w(a + 0.01), y(a + 0.01)], [b, w(b - 0.01), y(b - 0.01)], 0.1, 0.46, COLOURS.concrete);
  }
}

/** The blue name boards and the clocks hanging under a roof, read from both ways along the platform */
function buildSigns(B, R, K) {
  const s = Math.sign(R.parts[0][2] - R.outer), [W, H] = ATLAS_SIZE;
  const hang = (key, u, w, half, y0, y1) => {
    const [x, y, a, b] = ATLAS[key], v = [1 - (y + b) / H, 1 - y / H], top = topAt(R, w) - SOFFIT - RAFTER;
    if (key !== 'clock') K.bar([u, w - half - 0.02, (y0 + y1) / 2], [u, w + half + 0.02, (y0 + y1) / 2], 0.1, y1 - y0 + 0.04, COLOURS.blue);
    for (const o of key === 'clock' ? [0] : [-half * 0.7, half * 0.7]) K.bar([u - 0.02, w + o, (top + y1) / 2], [u + 0.02, w + o, (top + y1) / 2], 0.04, top - y1, COLOURS.hanger);
    for (const d of [1, -1]) {
      // (left to right for whoever stands before it)
      const n = [K.P([u + d, w, 0]), K.P([u, w, 0])], dx = n[0][0] - n[1][0], dz = n[0][2] - n[1][2], e = K.P([u, w + 1, 0]), right = Math.sign((e[0] - n[1][0]) * dz - (e[2] - n[1][2]) * dx);
      const at4 = [[-1, y0], [1, y0], [1, y1], [-1, y1]].map(([k, h]) => K.P([u + d * (key === 'clock' ? 0.05 : 0.06), w + k * right * half, h]));
      B.quad('decal', ...at4, [[x / W, v[0]], [(x + a) / W, v[0]], [(x + a) / W, v[1]], [x / W, v[1]]]);
    }
  };
  const w = R.outer + s * 2.6, y = topAt(R, w) - 1.15;
  for (const u of R.signs) hang(R.name, u, w, 1.2, y - 0.2, y + 0.2);
  for (const u of R.clocks) hang('clock', u, R.outer + s * 1.7, 0.36, y - 0.36, y + 0.36);
}

/** Builds the roofs into `scene`: { group, colliders } (the posts') */
export function buildStationCanopies(scene) {
  const root = new THREE.Group(), colliders = [], near = !QUALITY.simpleMaterials;
  root.name = 'Station canopies';
  root.userData.terrain = 'absolute';
  const M = materials();
  // (a set of meshes per station: each is left out of the picture by itself)
  for (const [name, roofs] of [['Davos Dorf', CANOPIES.filter((R) => R.id === 'dorf')], ['Davos Platz', CANOPIES.filter((R) => R.id !== 'dorf')]]) {
    const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: `${name} canopy` });
    for (const R of roofs) {
      const K = frameOf(B, R);
      buildSheet(R, K); buildRafters(R, K, near);
      (R.kind === 'steel' ? buildSteel : buildConcrete)(R, K, colliders, near);
      buildWallPlates(R, K);
      if (near) buildPools(R, K);
      buildSigns(B, R, K);
    }
    root.add(...B.meshes(M));
    for (const m of root.children) if (m.material === M.pool) { m.castShadow = m.receiveShadow = false; m.renderOrder = 2; }
  }
  scene.add(root);
  return { group: root, colliders };
}
