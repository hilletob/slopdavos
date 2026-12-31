import * as THREE from 'three/webgpu';
import { abs, float, floor, fract, hash, mix, mx_worley_noise_vec2, normalWorld, positionWorld, smoothstep, uv, vec2, vec3 } from 'three/tsl';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { snowLies } from './season.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, worldNoise } from './building-kit.js';
import { onWall, wallFrame } from './spital-data.js';
import { ST_JOHANN } from './st-johann-data.js';
import { KIND } from './street-walls-data.js';
import { wallMaterial } from './street-walls.js';
import { addLevelArea, groundHeight } from './terrain.js';
import { CHURCH, WALLS, at, groundOutlines, naveRoof, outline, wallOf, yardHeight, yardLevel, yardRing } from './st-johann-church-data.js';

// js/st-johann-church.js — the church of St. Johann beside its tower (sources and measures: js/st-johann-church-data.js),
// in the place of its swissBUILDINGS3D volumes, which the streamed tiles drew white with stripes of windows, the
// churchyard's wall too. The windows are cut into the walls, their panes 30 cm back, white surrounds round them. The
// churchyard stands level on its wall of rubble stone, over the ground that runs down the slope under it.

excludeBuildings(CHURCH.exclude);
SURVEYED_FOOTPRINTS.set(ST_JOHANN.osm, groundOutlines());
addLevelArea(yardRing().flat(), (x, z) => yardHeight(x, z, groundHeight(x, z)));

const C = {
  render: [0.315, 0.232, 0.142], white: [0.66, 0.63, 0.56], wood: [0.075, 0.048, 0.032], fascia: [0.05, 0.042, 0.035], dark: [0.016, 0.016, 0.018],
  door: [0.11, 0.062, 0.034], iron: [0.03, 0.03, 0.032], verdigris: [0.13, 0.24, 0.18]
};
const REVEAL = 0.3;

function materials(shingles) {
  const M = { shingles, rubble: wallMaterial(), coping: wallMaterial() };
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  if (QUALITY.simpleMaterials) {
    M.rubble = SIMPLE_SKINS.plain([0.185, 0.155, 0.12], 0.95);
    M.metal = SIMPLE_SKINS.snowRoof([0.055, 0.082, 0.056], 0.6);
    M.yard = SIMPLE_SKINS.snowRoof([0.12, 0.145, 0.055], 0.95);
    return M;
  }
  // rubble stone: stones of all sizes in much mortar, grey, brown and rust, their joints gone with the distance
  const s = M.rubble = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const wide = mx_worley_noise_vec2(vec2(uv().x, positionWorld.y.mul(1.45)).mul(2.3).add(worldNoise(1.6).mul(0.5)));
  const edge = wide.y.sub(wide.x), mortar = smoothstep(0.16, 0.05, edge).mul(fade(14, 60)), one = hash(floor(wide.x.mul(3.1).add(uv().x.mul(1.7))).add(floor(positionWorld.y.mul(2.1)).mul(17.3)));
  const stone = mix(mix(vec3(0.13, 0.112, 0.09), vec3(0.25, 0.175, 0.105), one), vec3(0.2, 0.192, 0.172), worldNoise(1.1)).mul(worldNoise(3.5).mul(0.7).add(0.65));
  s.colorNode = mix(stone, vec3(0.3, 0.275, 0.23), mortar.mul(0.75));
  // sheet metal in dark green, a standing seam every 55 cm, weathered in patches
  const m = M.metal = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.15 });
  const strip = uv().x.div(0.55), seam = smoothstep(0.06, 0.02, abs(fract(strip).sub(0.5)).negate().add(0.5)).mul(fade(18, 80));
  const tone = hash(floor(strip)).sub(0.5).mul(0.16).add(worldNoise(0.35).sub(0.5).mul(0.5)).add(1);
  const lap = smoothstep(0.03, 0.0, abs(fract(uv().y.div(3.6)).sub(0.5))).mul(0.25).mul(fade(18, 80));
  const green = mix(vec3(0.04, 0.062, 0.043), vec3(0.075, 0.102, 0.072), worldNoise(0.12)).mul(tone).mul(float(1).sub(seam.mul(0.5))).mul(float(1).sub(lap));
  m.colorNode = mix(green, vec3(0.84, 0.86, 0.9), smoothstep(0.35, 0.6, normalWorld.y).mul(snowLies()));
  const y = M.yard = new THREE.MeshStandardNodeMaterial({ roughness: 0.96, metalness: 0 });
  const grass = mix(vec3(0.085, 0.115, 0.035), vec3(0.16, 0.18, 0.07), worldNoise(0.9).mul(0.6).add(worldNoise(4).mul(0.4)));
  y.colorNode = mix(grass, vec3(0.84, 0.86, 0.9), snowLies());
  return M;
}

const ATLAS_SIZE = [256, 256], ATLAS = { round: [0, 0, 80, 236], pointed: [84, 0, 80, 236], rect: [168, 0, 84, 128], small: [168, 132, 64, 64] };
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  const glass = (w, h, colour, bars, cols, rows, wide) => {
    const k = g.createLinearGradient(0, 0, 0, h);
    k.addColorStop(0, colour[0]); k.addColorStop(1, colour[1]);
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.fillStyle = bars;
    for (let i = 0; i <= cols; i++) g.fillRect((w * i) / cols - wide / 2, 0, wide, h);
    for (let j = 0; j <= rows; j++) g.fillRect(0, (h * j) / rows - wide / 2, w, wide);
  };
  cell('round', (w, h) => glass(w, h, ['#3c4854', '#20262c'], '#cfc9b8', 3, 9, 4));
  // the choir's panes: lead and dark coloured glass (Augusto Giacometti's, seen from outside)
  cell('pointed', (w, h) => glass(w, h, ['#5a6b78', '#39444e'], '#23282d', 4, 14, 2));
  cell('rect', (w, h) => glass(w, h, ['#3b4650', '#1f252b'], '#e4dfd0', 4, 5, 5));
  cell('small', (w, h) => { glass(w, h, ['#15130f', '#0f0d0b'], '#3a2a1c', 2, 2, 7); });
  return canvasTexture(canvas);
}

/** Builds the church into `root` (js/st-johann.js): returns the churchyard wall's colliders. `shingles`: the spire's material */
export function buildChurch(root, shingles) {
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'none', name: 'St. Johann church' }), D = CHURCH, base = D.base;
  const P = (a, y, b) => { const [x, z] = at(a, b); return [x, y, z]; };
  const W = (F, s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };

  // a piece of a wall: `pts` ([s, y], anticlockwise seen from outside) less its `holes`, `o` m before the wall
  const panel = (bucket, F, pts, { holes = [], o = 0, colour = null, uvOf = (q) => q } = {}) => {
    const v = (q) => new THREE.Vector2(...q), all = [pts, ...holes].flat();
    for (const t of THREE.ShapeUtils.triangulateShape(pts.map(v), holes.map((h) => h.map(v)))) {
      let [p, q, r] = t.map((i) => all[i]);
      if ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) < 0) [q, r] = [r, q];
      B.tri(bucket, W(F, ...[p[0], o, p[1]]), W(F, q[0], o, q[1]), W(F, r[0], o, r[1]), [p, q, r].map(uvOf), { colour });
    }
  };
  const wall = (F, pts, holes = [], colour = C.render) => {
    const cut = holes.map((h) => outline(h));
    panel('trim', F, pts, { holes: cut, colour });
    holes.forEach((h, i) => {
      const [s, y, w, hh, kind] = h, O = cut[i], blind = kind === 'blind', deep = kind === 'gate' ? 0.9 : blind ? 0.14 : REVEAL, n = O.length;
      const edge = blind || kind === 'gate' ? colour : C.white;
      for (let k = 0; k < n; k++) {
        const p = O[k], q = O[(k + 1) % n];
        B.quad('trim', W(F, p[0], 0, p[1]), W(F, q[0], 0, q[1]), W(F, q[0], -deep, q[1]), W(F, p[0], -deep, p[1]), undefined, { colour: edge });
      }
      if (blind || kind === 'gate') { panel('trim', F, O, { o: -deep, colour: blind ? colour : C.door }); return; }
      const [ax, ay, aw, ah] = ATLAS[kind], [S, T] = ATLAS_SIZE;
      panel('decal', F, O, { o: -deep, uvOf: ([u, v]) => [(ax + ((u - s) / w + 0.5) * aw) / S, 1 - (ay + (1 - (v - y) / hh) * ah) / T] });
      // the surround: a white band round the opening, a hand before the render
      const wide = kind === 'small' ? 0.1 : w < 0.6 ? 0.1 : 0.17, R = outline(h, wide), o = 0.035;
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n;
        B.quad('trim', W(F, R[k][0], o, R[k][1]), W(F, R[j][0], o, R[j][1]), W(F, O[j][0], o, O[j][1]), W(F, O[k][0], o, O[k][1]), undefined, { colour: C.white });
      }
    });
  };
  // a roof's face: [a, y, b] round it, the first two its eaves; sheet above, boards beneath, a dark edge along `edges` (its sides by number)
  const face = (pts, edges = [0], bucket = 'metal') => {
    let q = pts.map((p) => P(...p));
    const e = [q[1][0] - q[0][0], q[1][2] - q[0][2]], L = Math.hypot(...e), u = [e[0] / L, e[1] / L];
    const uvOf = (p) => { const dx = p[0] - q[0][0], dz = p[2] - q[0][2], s = dx * u[0] + dz * u[1]; return [s, Math.hypot(dx - s * u[0], p[1] - q[0][1], dz - s * u[1])]; };
    const up = (r, s, t) => (s[2] - r[2]) * (t[0] - r[0]) - (s[0] - r[0]) * (t[2] - r[2]) > 0;
    const uvs = q.map(uvOf), low = (p) => [p[0], p[1] - 0.16, p[2]], n = q.length;
    const good = up(q[0], q[1], q[2]), order = good ? q.map((_, i) => i) : q.map((_, i) => n - 1 - i), put = n === 4 ? 'quad' : 'tri';
    B[put](bucket, ...order.map((i) => q[i]), order.map((i) => uvs[i]));
    B[put]('trim', ...[...order].reverse().map((i) => low(q[i])), undefined, { colour: C.wood });
    const c = q.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[2] / n], [0, 0]);
    for (const i of edges) {
      let r = q[i], t = q[(i + 1) % n];
      if ((t[0] - r[0]) * (c[1] - r[2]) - (t[2] - r[2]) * (c[0] - r[0]) > 0) [r, t] = [t, r];
      B.quad('trim', low(r), low(t), t, r, undefined, { colour: C.fascia });
    }
  };
  // a low part's walls under a roof plane falling along a from [a0, y0] to [a1, y1]
  const leanTo = ({ a: [a0, a1], b: [b0, b1], roof: [r0, y0, r1, y1] }, holes = {}) => {
    const y = (a) => y0 + ((y1 - y0) * (a - r0)) / (r1 - r0) - 0.1;
    wall(wallOf([a0, b1], [a1, b1]), [[0, base], [a1 - a0, base], [a1 - a0, y(a1)], [0, y(a0)]], holes.south);
    wall(wallOf([a1, b0], [a0, b0]), [[0, base], [a1 - a0, base], [a1 - a0, y(a0)], [0, y(a1)]], holes.north);
    wall(wallOf([a1, b1], [a1, b0]), [[0, base], [b1 - b0, base], [b1 - b0, y(a1)], [0, y(a1)]], holes.east);
    face([[r1, y1, b1 + 0.35], [r1, y1, b0 - 0.35], [r0, y0, b0 - 0.35], [r0, y0, b1 + 0.35]], [0, 1, 3]);
  };

  // --- the nave ---
  const N = D.nave, long = N.a[1] - N.a[0], broad = N.b[1] - N.b[0], under = (b) => naveRoof(b) - 0.12, [rb, ry] = N.ridge;
  const side = (key, y) => wall(wallOf(...WALLS[key].on), [[0, base], [long, base], [long, y], [0, y]], WALLS[key].holes);
  side('south', under(N.b[1])); side('north', under(N.b[0]));
  wall(wallOf(...WALLS.east.on), [[0, base], [broad, base], [broad, under(N.b[0])], [N.b[1] - rb, ry - 0.12], [0, under(N.b[1])]], WALLS.east.holes);
  wall(wallOf(...WALLS.west.on), [[0, base], [broad, base], [broad, under(N.b[1])], [rb - N.b[0], ry - 0.12], [0, under(N.b[0])]], WALLS.west.holes);
  for (const [b, y] of [N.south, N.north]) face([[N.over[0], y, b], [N.over[1], y, b], [N.over[1], ry, rb], [N.over[0], ry, rb]], [0, 1, 3]);
  // the purlins' ends under the gable's verge
  for (const b of [-7, -3.4, 0.2, 4, 7.8]) B.box('trim', wallOf([N.a[1], b + 0.12], [N.a[1], b - 0.12]), 0, 0.24, 0, 0.7, naveRoof(b) - 0.46, naveRoof(b) - 0.18, C.wood);
  // rain pipes down the south side, between the windows
  for (const s of [0.35, 4.05, 12.3, 20.4]) B.box('trim', wallOf(...WALLS.south.on), s - 0.05, s + 0.05, 0.02, 0.12, base, under(N.b[1]) - 0.1, C.fascia);

  // --- the choir ---
  const K = D.choir, kw = K.walls, ke = K.eaves, [ra, rm, rt] = K.ridge;
  for (let i = 0; i + 1 < kw.length; i++) {
    const F = wallOf(kw[i], kw[i + 1]);
    wall(F, [[0, base], [F.len, base], [F.len, K.top], [0, K.top]], [WALLS.choir[i]]);
  }
  const E = (i) => [ke[i][0], K.y, ke[i][1]], tip = [ra, rt, rm], root0 = [ke[0][0], rt, rm];
  face([E(0), E(1), tip, root0]); face([E(1), E(2), tip]); face([E(2), E(3), tip]); face([E(3), E(4), tip]); face([E(4), E(5), root0, tip]);

  // --- the small tower: rubble, a crown of boards, the shingled spire ---
  const T = D.turret, [ta, tb] = T.middle;
  const sides = [[[T.a[0], T.b[1]], [T.a[1], T.b[1]]], [[T.a[1], T.b[1]], [T.a[1], T.b[0]]], [[T.a[1], T.b[0]], [T.a[0], T.b[0]]], [[T.a[0], T.b[0]], [T.a[0], T.b[1]]]];
  for (const [p, q] of sides) { const F = wallOf(p, q); panel('rubble', F, [[0, base], [F.len, base], [F.len, T.top], [0, T.top]]); }
  // (its corner number i at the radius r to the sides' middles)
  const oct = (i, r, y) => { const t = ((i + 0.5) * Math.PI) / 4, q = r / Math.cos(Math.PI / 8); return P(ta + Math.cos(t) * q, y, tb + Math.sin(t) * q); };
  for (let i = 0; i < 8; i++) {
    const { r, foot, top } = T.crown, boards = QUALITY.simpleMaterials ? 1 : 7;
    const lerp = (p, q, k) => p.map((v, j) => v + (q[j] - v) * k);
    // (i + 1 on the left for someone outside: the angle grows clockwise seen from above)
    for (let k = 0; k < boards; k++) {
      const [l0, l1] = [k / boards, (k + 1) / boards], shade = 0.72 + (((i * 7 + k) * 37) % 11) / 16, c = C.wood.map((v) => v * shade * 1.25);
      B.quad('trim', lerp(oct(i + 1, r, foot), oct(i, r, foot), l0), lerp(oct(i + 1, r, foot), oct(i, r, foot), l1), lerp(oct(i + 1, r, top), oct(i, r, top), l1), lerp(oct(i + 1, r, top), oct(i, r, top), l0), undefined, { colour: c });
    }
    B.tri('trim', oct(i, r, foot), oct(i + 1, r, foot), P(ta, foot, tb), undefined, { colour: C.fascia });
    const S = T.spire;
    B.tri('trim', oct(i, S[0][1], S[0][0]), oct(i + 1, S[0][1], S[0][0]), P(ta, S[0][0] + 0.1, tb), undefined, { colour: C.wood });
    for (let k = 0; k + 1 < S.length; k++) {
      const [y0, r0] = S[k], [y1, r1] = S[k + 1], w0 = r0 * 0.414, w1 = r1 * 0.414;
      B.quad('shingles', oct(i + 1, r0, y0), oct(i, r0, y0), oct(i, r1, y1), oct(i + 1, r1, y1), [[i * 3 - w0, y0], [i * 3 + w0, y0], [i * 3 + w1, y1], [i * 3 - w1, y1]]);
    }
  }
  {
    const F = wallOf([ta - 1, tb], [ta + 1, tb]), y = T.spire.at(-1)[0];
    B.box('trim', F, 0.98, 1.02, -0.02, 0.02, y - 0.5, T.rod, C.iron);
    B.box('trim', F, 0.72, 1.28, -0.015, 0.015, y + 1.25, y + 1.31, C.iron);
    B.box('trim', F, 1.02, 1.5, -0.01, 0.01, y + 1.55, y + 1.85, C.iron);
  }

  // --- the low parts ---
  leanTo(D.vestry, { north: [[1.3, -5.6, 0.5, 0.9, 'round']] });
  leanTo(D.cellar);
  leanTo(D.porch, { south: [[1.2, -6.75, 1.0, 1.95, 'gate']] });
  {
    // the gabled house towards the Rathaus
    const { a: [a0, a1], b: [b0, b1], ridge: [ga, gy], eaves, over } = D.link, w = a1 - a0, pitch = (gy - eaves) / (ga - a0 + over), y = (a) => gy - Math.abs(a - ga) * pitch - 0.1;
    const gable = [[0, base], [w, base], [w, y(a1)], [ga - a0, y(ga)], [0, y(a0)]];
    wall(wallOf(...WALLS.link.on), gable, WALLS.link.holes);
    wall(wallOf([a1, b0], [a0, b0]), gable.map(([s, h]) => [w - s, h]).reverse());
    for (const [p, q, a] of [[[a1, b1], [a1, b0], a1], [[a0, b0], [a0, b1], a0]]) wall(wallOf(p, q), [[0, base], [b1 - b0, base], [b1 - b0, y(a)], [0, y(a)]]);
    for (const a of [a0 - over, a1 + over]) face([[a, gy - Math.abs(a - ga) * pitch, b0 - 0.3], [a, gy - Math.abs(a - ga) * pitch, b1 + 0.5], [ga, gy, b1 + 0.5], [ga, gy, b0 - 0.3]], [0, 1, 3]);
  }
  // two parts in the corners by the tower under hipped roofs: the outer sides on −a and on `s` of b
  for (const [key, s] of [['corner', 1], ['north', -1]]) {
    const { a: [a0, a1], b: [b0, b1], eaves, top, over, slope } = D[key], w = a1 - a0, d = b1 - b0, y = eaves + 0.25, out = s > 0 ? b1 : b0, inn = s > 0 ? b0 : b1;
    wall(s > 0 ? wallOf([a0, b1], [a1, b1]) : wallOf([a1, b0], [a0, b0]), [[0, base], [w, base], [w, y], [0, y]], key === 'corner' ? WALLS.corner.holes : [[1.6, -4.6, 0.75, 1.5, 'round'], [4.2, -4.6, 0.75, 1.5, 'round']]);
    wall(wallOf([a0, b0], [a0, b1]), [[0, base], [d, base], [d, y], [0, y]]);
    const ea = a0 - over, eb = out + s * over, ha = ea + slope, hb = eb - s * slope;
    face([[ea, eaves, inn], [ea, eaves, eb], [ha, top, hb], [ha, top, inn]]);
    face([[ea, eaves, eb], [a1, eaves, eb], [a1, top, hb], [ha, top, hb]]);
    face([[ha, top, hb], [a1, top + 0.03, hb], [a1, top + 0.03, inn], [ha, top, inn]], []);
  }

  const colliders = buildYard(B);
  const M = materials(shingles);
  M.decal = decalMaterial(atlasTexture(), { roughness: 0.35 });
  for (const mesh of B.meshes(M)) {
    const kind = mesh.name.endsWith('rubble') ? KIND.rubble : mesh.name.endsWith('coping') ? KIND.coping : null;
    if (kind !== null) mesh.geometry.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count).fill(kind), 1));
    root.add(mesh);
  }
  return colliders;
}

/** The churchyard: its ground in 2 m cells, the rubble wall round it with a coping, the gate's two posts */
function buildYard(B) {
  const { wall: line, thick, parapet } = CHURCH.yard, ring = yardRing(), colliders = [];
  const height = (x, z) => yardHeight(x, z, groundHeight(x, z));
  // (the outline cut to one cell after the other)
  const clip = (R, i, lim, s) => {
    const out = [];
    R.forEach((p, k) => {
      const q = R[(k + 1) % R.length], a = (p[i] - lim) * s, b = (q[i] - lim) * s;
      if (a >= 0) out.push(p);
      if ((a >= 0) !== (b >= 0)) out.push([0, 1].map((j) => p[j] + ((q[j] - p[j]) * a) / (a - b)));
    });
    return out;
  };
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), STEP = 2, houses = groundOutlines();
  const inside = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > z) !== (R[j][1] > z) && x < ((R[j][0] - R[i][0]) * (z - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };
  for (let x = Math.floor(Math.min(...xs)); x < Math.max(...xs); x += STEP) {
    const strip = clip(clip(ring, 0, x, 1), 0, x + STEP, -1);
    for (let z = Math.floor(Math.min(...zs)); z < Math.max(...zs); z += STEP) {
      const cell = clip(clip(strip, 1, z, 1), 1, z + STEP, -1);
      // (none under the church)
      if (cell.length < 3 || houses.some((R) => cell.every((p) => inside(R, ...p)))) continue;
      const v = cell.map((p) => new THREE.Vector2(...p));
      for (const t of THREE.ShapeUtils.triangulateShape(v, [])) {
        let [p, q, r] = t.map((i) => cell[i]);
        if ((q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) < 0) [q, r] = [r, q];
        B.tri('yard', ...[p, q, r].map(([a, b]) => [a, height(a, b), b]), [p, q, r]);
      }
    }
  }
  const post = (F, s, y, foot) => {
    B.box('rubble', F, s - 0.45, s + 0.45, -0.9, 0, foot, y + 2.3);
    const P = (ds, o, h) => { const [x, z] = onWall(F, s + ds, o - 0.45); return [x, y + h, z]; }, r = 0.62;
    const c = [[-r, r], [r, r], [r, -r], [-r, -r]];
    c.forEach((p, i) => B.tri('trim', P(...p, 2.3), P(...c[(i + 1) % 4], 2.3), P(0, 0, 3.05), undefined, { colour: C.verdigris }));
  };
  line.slice(0, -1).forEach((p, i) => {
    // (the line runs round the yard with the outside on its right: turned, the outside is before the wall)
    const F = outward(p, line[i + 1], ring), n = Math.max(1, Math.round(F.len / 2)), O = 0.06;
    let low = Infinity, high = -Infinity;
    for (let k = 0; k < n; k++) {
      const s0 = (F.len * k) / n, s1 = (F.len * (k + 1)) / n, e0 = k ? s0 : -O, e1 = k + 1 < n ? s1 : s1 + O;
      const at3 = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
      const top = (s) => yardLevel(onWall(F, s, 0)[0]) + parapet, foot = (s) => Math.min(...[0.3, 1.5].map((o) => groundHeight(...onWall(F, s, o)))) - 0.8;
      const f = Math.min(foot(s0), foot(s1)), t0 = top(s0), t1 = top(s1);
      low = Math.min(low, f); high = Math.max(high, t0, t1);
      B.quad('rubble', at3(s0, 0, f), at3(s1, 0, f), at3(s1, 0, t1), at3(s0, 0, t0), [[s0, f], [s1, f], [s1, t1], [s0, t0]]);
      B.quad('rubble', at3(s1, -thick, t1 - 2.2), at3(s0, -thick, t0 - 2.2), at3(s0, -thick, t0), at3(s1, -thick, t1), [[s1, 0], [s0, 0], [s0, 2], [s1, 2]]);
      // the coping: a slab a hand wider than the wall
      const c = 0.12;
      B.quad('coping', at3(e0, O, t0), at3(e1, O, t1), at3(e1, O, t1 + c), at3(e0, O, t0 + c), [[s0, 0], [s1, 0], [s1, c], [s0, c]]);
      B.quad('coping', at3(e1, -thick - O, t1), at3(e0, -thick - O, t0), at3(e0, -thick - O, t0 + c), at3(e1, -thick - O, t1 + c), [[s1, 0], [s0, 0], [s0, c], [s1, c]]);
      B.quad('coping', at3(e0, O, t0 + c), at3(e1, O, t1 + c), at3(e1, -thick - O, t1 + c), at3(e0, -thick - O, t0 + c), [[s0, 0], [s1, 0], [s1, 1], [s0, 1]]);
    }
    const [cx, cz] = onWall(F, F.len / 2, -thick / 2), hx = F.len / 2, hz = thick / 2, cs = F.u[0], sn = -F.u[1];
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: low, minY: low, maxY: high + 0.1, obb: { cx, cz, hx, hz, cs, sn } });
    if (i === 0) {
      const s = onWall(F, 0, 0)[0] < onWall(F, F.len, 0)[0] ? 0.2 : F.len - 0.2, [x, z] = onWall(F, s, 0);
      post(F, s, yardLevel(x), groundHeight(x, z) - 1);
    }
  });
  return colliders;
}
/** The frame of the yard's wall from p to q, its outside before it */
function outward(p, q, ring) {
  const F = wallFrame(p, q), [x, z] = onWall(F, F.len / 2, 0.3);
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > z) !== (ring[j][1] > z) && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c;
  return c ? wallFrame(q, p) : F;
}
