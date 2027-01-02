import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, attribute, float, floor, fract, hash, materialReference, mix, mx_noise_float, positionView, positionWorld, smoothstep, step, time, uv, vec3 } from 'three/tsl';
import { cityUniforms } from './tsl-materials.js';
import { onWall } from './spital-data.js';
import { QUALITY } from './quality.js';
import { grainyWall } from './surface-textures.js';
import { flagMaterial, flyAt } from './flag-wave.js';

// The scaffolding the buildings rebuilt by hand share (js/spital.js, js/alte-post.js, js/raetia-center.js,
// js/st-johann.js, js/belvedere.js, js/marienkirche.js; the night's threshold also js/landmark-buildings.js,
// js/pfadiheim.js, js/detail-houses.js, js/bergbahnen.js, js/swissbuildings3d.js): the night's glow, the materials'
// nodes for distance, weathering and windows lit at night, the canvas atlas and its decals, the Builder that collects
// quads into one mesh per material, a flat roof over an outline; and for the houses built of pieces on four faces
// (js/detail-houses.js, js/pfadiheim.js) the MergeBuilder, the faces and their wall pieces. The walls' frames (wallFrame, onWall, outwardRing,
// pointInRing) are js/spital-data.js', pure maths for the tests.

// --- The night ---------------------------------------------------------------------------------------------------------
// How lit the windows and the lamps are: 0 by day and at golden hour, ~0.7 at twilight, 1 from dusk to dawn
// (cityUniforms.uInteriorGlow, js/day-cycle.js)
export const nightGlow = () => smoothstep(0.7, 1.45, cityUniforms.uInteriorGlow);
// Towards midnight: fewer windows lit
export const lateNight = () => smoothstep(1.3, 1.55, cityUniforms.uInteriorGlow);

// --- The materials' nodes ----------------------------------------------------------------------------------------------
/** 1 near the camera, 0 from `hi` m on: a pattern's detail fading out with distance (no shimmer far off) */
export const fade = (lo, hi) => float(1).sub(smoothstep(lo, hi, positionView.z.negate()));
/** Noise over the world in 0–1 (weathering, stains), `s` its frequency per metre */
export const worldNoise = (s) => mx_noise_float(positionWorld.mul(s)).mul(0.5).add(0.5);
/** A soft-edged rectangle: |x| < hw, lo < y < hi (edges `e` wide) */
export const rectMask = (x, y, hw, lo, hi, e = 0.012) => smoothstep(hw + e, hw - e, abs(x)).mul(smoothstep(lo - e, lo + e, y)).mul(smoothstep(hi + e, hi - e, y));

/**
 * The windows' grid of a wall laid out by the Builder: uv.x metres along the wall from its middle, uv.y metres up the
 * floors' grid (closed walls carry v − `closed`, `up` taken off v), aHalf half the wall's length (0: a closed wall).
 * Returns the nodes: half, v, the bay and bu (metres from its middle), the storey and fv (metres up from its foot),
 * open (1 where a window `winHalf` m wide each side fits in the wall), rect(hw, lo, hi, e) a rectangle in the bay.
 */
export function windowGrid({ bay: BAY, storey: STOREY, closed, up = 0, winHalf }) {
  const U = uv().x, V = uv().y;
  const half = attribute('aHalf', 'float');
  let v = V.add(step(V, -1).mul(closed));
  if (up) v = v.sub(up);
  const bay = floor(U.div(BAY).add(0.5)), bu = U.sub(bay.mul(BAY));
  const storey = floor(v.div(STOREY)), fv = v.sub(storey.mul(STOREY));
  const open = step(abs(bay.mul(BAY)).add(winHalf + 0.4), half);
  const rect = (hw, lo, hi, e = 0.012) => rectMask(bu, fv, hw, lo, hi, e);
  return { half, v, bay, bu, storey, fv, open, rect };
}

/** Two tones of the lights behind a window: `a`, and `b` from `at` of its hash on ([r, g, b] linear) */
export const twoTones = (a, b, at) => (c) => mix(vec3(...a), vec3(...b), step(at, c));
/**
 * A window lit or dark (its colour, or black), re-rolled every 5–15 min: cx, cy its cell (nodes), `seed`; `share` of
 * them lit in the evening, `late` towards midnight; `tone(c)` its colour from a hash c in 0–1; `vary`: each a
 * brightness of its own (0.75–1.25)
 */
export function litWindow(cx, cy, seed, { share, late, tone, vary = true }) {
  const h = hash(cx.mul(157.1).add(cy.mul(311.7)).add(seed));
  const slot = time.div(mix(float(300), float(900), hash(h.mul(977)))).add(hash(h.mul(531))).floor();
  const on = step(hash(h.mul(1.3e4).floor().add(slot.mul(7)).add(seed)), mix(float(share), float(late), lateNight()));
  const lit = tone(hash(h.mul(733))).mul(on);
  return vary ? lit.mul(hash(h.mul(41)).mul(0.5).add(0.75)) : lit;
}

/** The uv of a whole pane belonging to the room at (x, y, z): the same for every pane of a window, for roomGlass */
export const roomUV = (x, y, z) => {
  const U = ((Math.round(x * 1.7 + z * 2.3) % 499) + 499) % 499 + 0.5, V = ((Math.round(y * 1.3) % 97) + 97) % 97 + 0.5;
  return [[U, V], [U, V], [U, V], [U, V]];
};
/** Glass lit room by room (its panes' uv: roomUV); `share`, `late`: see litWindow. For the desktop, the phone keeps SIMPLE_SKINS.glow */
export function roomGlass(colour, { share = 0.4, late = 0.1, seed = 29, roughness = 0.12 } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness, metalness: 0.5 });
  const key = [...colour, share, late, seed].join(); // (the houses whose glass is the same: one graph)
  if (!roomNodes.has(key)) roomNodes.set(key, { colorNode: vec3(...colour), emissiveNode: litWindow(floor(uv().x), floor(uv().y), seed, { share, late, tone: twoTones([1.0, 0.72, 0.42], [1.0, 0.86, 0.66], 0.6) }).mul(nightGlow()) });
  return Object.assign(m, roomNodes.get(key));
}
const roomNodes = new Map();

/**
 * Glass in frames, as the houses' shop fronts, halls and stairs have it (uv in metres along and up): posts every `bay` m, either a
 * beam every `storey` m or one `rail` at a height, a bottom rail (`foot`), the panes in two tones, each lit at night in its own
 * measure. One graph, and so one shader made, for all of them: what differs are the material's own numbers.
 * `post`, `beam`: from where to where the frame sets in, as |fract(u / bay) − 0.5|; `bar`, `foot`: the same in metres from the rail's
 * middle and the ground; `rows`: m a row of panes (one tone each), or `halves`: over and under the rail; `near`: m over which the
 * frame fades to `far` of it; `lit`: [light of a dim pane, of a bright one, from which pane's hash on, + this much by its hash].
 */
export function framedGlass({ bay, post, storey = 1, beam = [2, 3], rail = -1e4, bar = [0.05, 0.03], foot = [-2e4, -3e4], rows = 0, halves = false, seed = 0, near, far, dark, light, frame, rough, metal, glow, lit, strength }) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: rough[0], metalness: metal[0] });
  const v4 = (...n) => new THREE.Vector4(...n);
  m.userData.frames = {
    post: v4(bay, post[0], post[1], seed), beam: v4(storey, beam[0], beam[1], rows && 1 / rows), bar: v4(rail, bar[0], bar[1], halves ? 1 : 0), foot: v4(foot[0], foot[1], near[0], near[1]),
    dark: v4(...dark, far), light: v4(...light, strength), frame: v4(...frame, 0), glow: v4(...glow, 0), lit: v4(...lit), skin: v4(rough[0], rough[1], metal[0], metal[1])
  };
  return Object.assign(m, frameNodes ??= framedNodes());
}
let frameNodes = null;
function framedNodes() {
  const of = (name) => materialReference(`userData.frames.${name}`, 'vec4');
  const P = of('post'), E = of('beam'), R = of('bar'), F = of('foot'), D = of('dark'), L = of('light'), K = of('frame'), G = of('glow'), I = of('lit'), S = of('skin');
  const U = uv().x, V = uv().y, w = U.div(P.x), h = V.div(E.x);
  const shows = float(1).sub(smoothstep(F.z, F.w, positionView.z.negate())).mul(float(1).sub(D.w)).add(D.w);
  const edge = (a, b, x) => { const t = x.sub(a).div(b.sub(a)).clamp(0, 1); return t.mul(t).mul(float(3).sub(t.mul(2))); }; // (smoothstep, also falling)
  const bars = edge(P.y, P.z, abs(fract(w).sub(0.5))).max(edge(E.y, E.z, abs(fract(h).sub(0.5)))).max(edge(R.y, R.z, abs(V.sub(R.x)))).max(edge(F.x, F.y, V)).mul(shows).toVar();
  const row = floor(V.mul(E.w)).add(step(R.x, V).mul(R.w));
  const id = hash(floor(w).mul(13.1).add(row.mul(7.3)).add(P.w)).toVar();
  const open = float(1).sub(bars);
  return {
    colorNode: mix(mix(D.xyz, L.xyz, id), K.xyz, bars), roughnessNode: mix(S.x, S.y, bars), metalnessNode: mix(S.z, S.w, bars),
    emissiveNode: G.xyz.mul(open).mul(mix(I.x, I.y, step(I.z, id)).add(id.mul(I.w))).mul(nightGlow().mul(L.w))
  };
}

// --- The canvas atlas and its decals -----------------------------------------------------------------------------------
/**
 * A canvas of `size` px ([w, h], or the side of a square) to draw an atlas into: { canvas, g, cell }, cell(key, draw)
 * drawing into the atlas' cell `cells[key]` ([x, y, w, h] px; clipped to it, the origin at its corner, draw(w, h))
 */
export function atlasCanvas(size, cells) {
  const canvas = document.createElement('canvas');
  const [width, height] = typeof size === 'number' ? [size, size] : size;
  // Draw in logical coordinates straight into the texture. Keeping a full-size canvas alongside
  // each phone atlas used four times as many extra pixels as the texture itself.
  const scale = width > 64 ? Math.max(0.5, QUALITY.atlasScale ?? 1) : 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const g = canvas.getContext('2d');
  if (scale !== 1) g.scale(canvas.width / width, canvas.height / height);
  const cell = (key, draw) => { const [x, y, w, h] = cells[key]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(w, h); g.restore(); };
  return { canvas, g, cell };
}
/** The finished atlas as a texture (sRGB, anisotropic). */
export function canvasTexture(canvas) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
const decalAtlases = new WeakMap();
// (the atlas read from the material being drawn: one graph, and so one shader made, for all the houses' decals)
const decalNodes = new Map();
function decalNodesFor(shade) {
  if (!decalNodes.has(shade)) { const t = materialReference('atlas', 'texture'); decalNodes.set(shade, { colorNode: shade === null ? t.rgb : t.rgb.mul(shade), opacityNode: t.a }); }
  return decalNodes.get(shade);
}

/** The decals' material: the atlas' colours and alpha, drawn over the wall behind (`shade` darkens the colours) */
export function decalMaterial(map, { roughness = 0.75, shade = null } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness, metalness: 0, transparent: true });
  m.atlas = map;
  Object.assign(m, decalNodesFor(shade));
  m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
  decalAtlases.set(m, map);
  return m;
}

// The flags' material out of the decals' atlas
function ofAtlas(decal) {
  const map = decalAtlases.get(decal), m = flagMaterial(map);
  decalAtlases.set(m, map);
  return m;
}

/** Dispose a streamed building material and its dedicated decal atlas, if any. */
export function disposeBuildingMaterial(material) {
  decalAtlases.get(material)?.dispose?.();
  material.dispose();
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// One mesh per material: quads pushed as two triangles, counter-clockwise seen from their front. `atlas` the decals'
// cells ([x, y, w, h] px) in a canvas of `atlasSize` [w, h], `walls` the bucket (or buckets) whose mesh carries aHalf
// (windowGrid), `name` the meshes' prefix
// (the buckets whose material is plaster, boards or stone: they get its grain, js/surface-textures.js)
const GRAINY = new Set(['walls', 'wall', 'trim', 'wood', 'timber', 'boards', 'plinth', 'concrete']);

export class Builder {
  constructor({ atlas = {}, atlasSize = [1024, 1024], walls = 'none', name = 'building' } = {}) {
    this.buckets = new Map();
    Object.assign(this, { atlas, atlasSize, walls, name });
  }
  bucket(name) {
    let b = this.buckets.get(name);
    if (!b) this.buckets.set(name, (b = { pos: [], nrm: [], uv: [], half: [], col: [], fly: [] }));
    return b;
  }
  /** a, b, c, d: [x, y, z] round the quad; uvs: [[u, v] × 4]; `half` (the walls' aHalf), `colour` ([r, g, b], the trim) */
  quad(name, a, b, c, d, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], { half = 0, colour = null } = {}) {
    const B = this.bucket(name);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (let k = 0; k < 6; k++) {
      const i = k < 3 ? k : k === 3 ? 0 : k - 2, p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d;
      B.pos.push(p[0], p[1], p[2]); B.nrm.push(nx, ny, nz); B.uv.push(uvs[i][0], uvs[i][1]); B.half.push(half);
      if (colour) B.col.push(colour[0], colour[1], colour[2]);
    }
  }
  tri(name, a, b, c, uvs = [[0, 0], [1, 0], [0, 1]], { colour = null } = {}) {
    const B = this.bucket(name);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    [a, b, c].forEach((p, i) => {
      B.pos.push(p[0], p[1], p[2]); B.nrm.push(nx / l, ny / l, nz / l); B.uv.push(uvs[i][0], uvs[i][1]); B.half.push(0);
      if (colour) B.col.push(colour[0], colour[1], colour[2]);
    });
  }
  /** A box in a wall's frame: s along it, o out of it, y up; `colour` (the trim) or uv in metres (s or o, y) */
  box(name, F, s0, s1, o0, o1, y0, y1, colour = null, { top = name, back = true, under = true } = {}) {
    const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    const opt = { colour };
    const face = (a, b, c, d, w, h, bucket = name) => this.quad(bucket, a, b, c, d, [[0, 0], [w, 0], [w, h], [0, h]], bucket === name ? opt : {});
    const L = s1 - s0, D = o1 - o0, H = y1 - y0;
    face(P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), L, H); // the front (out of the wall)
    if (back) face(P(s1, o0, y0), P(s0, o0, y0), P(s0, o0, y1), P(s1, o0, y1), L, H); // the back (`back: false`: it lies against a wall, nobody sees it)
    face(P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), D, H); // the ends
    face(P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), D, H);
    face(P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), L, D, top); // the top
    if (under) face(P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), L, D); // the underside (`under: false`: it stands on something)
  }
  /** A decal from the atlas on a wall: s0–s1 along it (left to right seen from outside), `o` m before it */
  /**
   * A flag's cloth, one face of it (js/flag-wave.js): a, b, c, d and uvs as in quad (a, b its foot); `pole` 1: held along a–d,
   * −1: along b–c (the back face: it swings with the front one); `hang`: from its top edge. Into the bucket 'flag' (the
   * decals' atlas), with a `colour` 'cloth'; `from`: how far off the pole it begins (m).
   */
  fly(a, b, c, d, uvs, { pole = 1, hang = false, colour = null, from = 0 } = {}) {
    const name = colour ? 'cloth' : 'flag', w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const mid = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k), at = (P, s, t) => mid(mid(P[0], P[1], s), mid(P[3], P[2], s), t);
    const n = hang ? 2 : Math.max(3, Math.min(8, Math.round(w / 0.2))), m = hang ? Math.max(3, Math.min(14, Math.round(h / 0.35))) : 2;
    const uv = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]], out = this.bucket(name).fly;
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
      const c4 = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([x, y]) => [x / n, y / m]);
      this.quad(name, ...c4.map(([s, t]) => at([a, b, c, d], s, t)), c4.map(([s, t]) => at(uv, s, t)), { colour });
      for (const j of [0, 1, 2, 0, 2, 3]) out.push(...flyAt((pole > 0 ? c4[j][0] : 1 - c4[j][0]) + from / w, c4[j][1], w, h, { hang, side: pole }));
    }
  }
  /** `fly`: it is a flag's cloth, held at s0 (1) or at s1 (−1); `hang`: from its top edge (fly) */
  decal(F, s0, s1, o, y0, y1, key, { mirror = false, fly = 0, hang = false } = {}) {
    const [ax, ay, aw, ah] = this.atlas[key], [W, H] = this.atlasSize;
    const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    let u0 = ax / W, u1 = (ax + aw) / W;
    if (mirror) [u0, u1] = [u1, u0];
    const v0 = 1 - (ay + ah) / H, v1 = 1 - ay / H;
    const corners = [P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1)], uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    if (fly) this.fly(...corners, uvs, { pole: fly, hang });
    else this.quad('decal', ...corners, uvs);
  }
  meshes(M) {
    const out = [];
    for (const [name, b] of this.buckets) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      if ([].concat(this.walls).includes(name)) g.setAttribute('aHalf', new THREE.Float32BufferAttribute(b.half, 1));
      if (b.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      if (b.fly.length) g.setAttribute('aFly', new THREE.Float32BufferAttribute(b.fly, 2));
      const mesh = new THREE.Mesh(g, M[name] ??= name === 'flag' ? ofAtlas(M.decal) : name === 'cloth' ? flagMaterial() : undefined);
      if (GRAINY.has(name)) grainyWall(mesh.material);
      mesh.name = `${this.name} ${name}`;
      mesh.castShadow = name !== 'decal' && name !== 'flag';
      mesh.receiveShadow = true;
      out.push(mesh);
    }
    return out;
  }
}

/**
 * A flat roof over an outline (`ring` of [x, z], or [x, z, h]): its triangles facing up, at `top` (a height, or
 * top(q) of each point q of the ring), into `bucket`; uv uvOf([x, y, z]) (metres over the plan), `colour` (the trim's)
 */
export function flatRoof(B, ring, top, { bucket = 'roof', uvOf = (q) => [q[0], q[2]], colour = null } = {}) {
  const y = typeof top === 'function' ? top : () => top;
  const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const p = [ring[i], ring[j], ring[k]].map((q) => [q[0], y(q), q[1]]);
    // (facing up whichever way the triangulation turned)
    const up = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) > 0;
    const t = up ? p : [p[0], p[2], p[1]];
    B.tri(bucket, t[0], t[1], t[2], t.map(uvOf), { colour });
  }
}

// --- The houses built of pieces on four faces (js/detail-houses.js, js/pfadiheim.js) -----------------------------------
// Parts collected per material, each a geometry of its own, merged into one mesh each: `name` the meshes' prefix,
// `unshadowed` the materials casting no shadow, `uv1` whether every part carries a second uv (zeros if it has none)
export class MergeBuilder {
  constructor({ name, unshadowed = [], uv1 = false }) {
    this.parts = new Map();
    Object.assign(this, { name, unshadowed, uv1 });
  }
  add(mat, g) {
    g = g.index ? g.toNonIndexed() : g;
    g.clearGroups();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'uv1'].includes(name)) g.deleteAttribute(name);
    const n = g.attributes.position.count;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (this.uv1 && !g.attributes.uv1) g.setAttribute('uv1', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
    return g;
  }
  // A box: size (sx, sy, sz), centre (x, y, z), turned by rx about x, rz about z, then ry about y
  box(mat, sx, sy, sz, x, y, z, { ry = 0, rx = 0, rz = 0 } = {}) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return this.add(mat, g);
  }
  // a box from (x0, y0, z0) to (x1, y1, z1)
  span(mat, x0, x1, y0, y1, z0, z1) { return this.box(mat, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  cylinder(mat, r, h, x, y, z, seg = 10) {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    g.translate(x, y, z);
    return this.add(mat, g);
  }
  meshes(M) {
    return [...this.parts].map(([key, list]) => {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), M[key]);
      mesh.castShadow = !this.unshadowed.includes(key);
      mesh.receiveShadow = true;
      mesh.name = `${this.name} ${key}`;
      return mesh;
    });
  }
}

// The faces: the outward axis and its sign, and how the shape's x runs along the wall (so that ShapeGeometry's +z turns
// outward; flip × a is the viewer's right)
export const FACES = {
  S: { axis: 'z', out: 1, flip: 1 }, N: { axis: 'z', out: -1, flip: -1 },
  E: { axis: 'x', out: 1, flip: -1 }, W: { axis: 'x', out: -1, flip: 1 }
};
/** A point of face `face` at (a, y), `d` out from its plane (a along the face: x on S/N, z on E/W) */
export const onFace = (face, plane, a, y, d = 0) => {
  const F = FACES[face], o = plane + F.out * d;
  return F.axis === 'z' ? [a, y, o] : [o, y, a];
};

/**
 * A flat piece of wall: the polygon pts ([a, y]) on the plane of `face`, with rectangular holes [a0, a1, y0, y1]; uv in
 * metres (a, y), or `uvOf(a, y)`
 */
export function wallPiece(face, plane, pts, holes = [], uvOf = null) {
  const F = FACES[face];
  const shape = new THREE.Shape(pts.map(([a, y]) => new THREE.Vector2(F.flip * a, y)));
  for (const [a0, a1, y0, y1] of holes) shape.holes.push(new THREE.Path([[a0, y0], [a1, y0], [a1, y1], [a0, y1]].map(([a, y]) => new THREE.Vector2(F.flip * a, y))));
  const g = new THREE.ShapeGeometry(shape).toNonIndexed();
  const p = g.attributes.position, n = p.count;
  const nor = new Float32Array(n * 3), uvs = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = F.flip * p.getX(i), y = p.getY(i);
    if (F.axis === 'z') p.setXYZ(i, a, y, plane); else p.setXYZ(i, plane, y, a);
    nor[i * 3 + (F.axis === 'z' ? 2 : 0)] = F.out;
    [uvs[i * 2], uvs[i * 2 + 1]] = uvOf ? uvOf(a, y) : [a, y];
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return g;
}

/** A quad from four corners ([x, y, z], counter-clockwise seen from where it faces), flat-shaded */
export function flatQuad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return g;
}
