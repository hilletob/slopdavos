// js/rescue-sledge.js
// The piste rescue's sledge (Davos Klosters Mountains, after photographs of those at the Jakobshorn's summit station,
// December 2026): a sheet of red or white plastic riveted onto a wooden frame, its bow bent up, a worn wooden strip along
// either side, two battens across the rear half, black webbing and cord to tie the casualty down, a chain at either side of
// the bow (the brake, thrown under it), and the two long wooden shafts, pinned to the sides behind the bow and tied to the
// bar across it with rope. Used by js/missions-sos.js: one with the patient, the others leaning against the station's wall.
// Everything is one drawing (atlas()) and one material; sledgeMaker() makes them for one run and shares what they have.
import * as THREE from 'three/webgpu';

/** The sledge's frame: +z to the bow, +y up, the base on the snow at y = 0 */
export const BOW = 1.05, STERN = -1.15, DECK = 0.05, HALF = 0.262;
/** Where the shafts are pinned, and how far on along them the hands hold (m) */
export const PIVOT = new THREE.Vector3(0, 0.11, 0.3), SHAFT = 2.05;
const TIP = 0.3, BEND = 0.4; // (what of a shaft is ahead of the hand; where the bow begins to rise)
/** How far the base has risen at z: flat, then up to the bow */
export const riseAt = (z) => { const t = Math.max(0, (z - BEND) / (BOW - BEND)); return 0.3 * t ** 1.9; };

// --- The drawing -----------------------------------------------------------------------------------------------------------
const W = 768, H = 1024; // two sheets of 256, then the strips of wood 64 wide, then flat colours
const STRIP = { redWood: 512, wood: 576, black: 640 }, FLAT = { strap: '#17181b', olive: '#3a3f2c', metal: '#7d8388', rope: '#b9b2a4', cord: '#26282b', pink: '#c9626a', white: '#eceeee', orange: '#d8622a', skiBlack: '#15161a', snow: '#f4f7fa' };
const rnd = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
function atlas() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), R = rnd(4711);
  const sheet = (x0, base, light, dark, rivet, stain) => {
    x.save(); x.translate(x0, 0); x.beginPath(); x.rect(0, 0, 256, H); x.clip();
    x.fillStyle = base; x.fillRect(0, 0, 256, H);
    // (the light through the sheet between the frame's timbers, scratches along it, snow rubbed into the lower half)
    for (let i = 0; i < 60; i++) { const X = R() * 256, Y = R() * H, r = 30 + R() * 90, g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, i % 2 ? light : dark); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = 0.13; x.fillStyle = g; x.fillRect(X - r, Y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 90; i++) { const X = R() * 256, Y = R() * H; x.globalAlpha = 0.05 + R() * 0.12; x.strokeStyle = i % 3 ? '#ffffff' : dark; x.lineWidth = 0.6 + R(); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + (R() - 0.5) * 14, Y + 20 + R() * 90); x.stroke(); }
    for (let i = 0; i < 26; i++) { x.globalAlpha = 0.16 + R() * 0.25; x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(R() * 256, H * 0.62 + R() * H * 0.37, 3 + R() * 16, 2 + R() * 7, R() * 3, 0, 7); x.fill(); }
    if (stain) { x.globalAlpha = 0.3; x.strokeStyle = stain; x.lineWidth = 10; x.beginPath(); x.arc(128, 300, 92, 0.35, Math.PI - 0.35); x.stroke(); }
    x.globalAlpha = 1;
    for (let y = 14; y < H; y += 27) for (const X of [10, 128, 246]) { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(X + 0.8, y + 1, 3.1, 0, 7); x.fill(); x.fillStyle = rivet; x.beginPath(); x.arc(X, y, 2.5, 0, 7); x.fill(); }
    // the red cross on its white square, whose edge has come off here and there
    x.fillStyle = '#f6f6f3'; x.beginPath(); x.moveTo(74, 66);
    for (let i = 1; i <= 8; i++) x.lineTo(74 + i * 13.5, 66 + R() * 3); for (let i = 1; i <= 8; i++) x.lineTo(182 - R() * 4, 66 + i * 13.5); for (let i = 1; i <= 12; i++) x.lineTo(182 - i * 9, 174 - R() * 15); for (let i = 1; i < 8; i++) x.lineTo(74 + R() * 4, 174 - i * 13.5); x.closePath(); x.fill();
    x.fillStyle = '#c4141c'; x.fillRect(117, 86, 22, 62); x.fillRect(97, 106, 62, 22);
    x.restore();
  };
  sheet(0, '#c01f27', '#e2454a', '#7d0c14', '#d9c9c6', null);
  sheet(256, '#dfe4ea', '#ffffff', '#b9c3cf', '#4e5a55', '#cdbb72');
  const wood = (x0, base, bare, wear) => {
    x.fillStyle = bare; x.fillRect(x0, 0, 64, H);
    for (let i = 0; i < 40; i++) { x.globalAlpha = 0.18; x.strokeStyle = i % 2 ? '#6d4c26' : '#e8cb96'; x.lineWidth = 0.7 + R() * 1.5; const X = x0 + R() * 64; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + (R() - 0.5) * 9, H * 0.3, X + (R() - 0.5) * 9, H * 0.6, X + (R() - 0.5) * 6, H); x.stroke(); }
    x.globalAlpha = 1; if (!base) return;
    // (the paint has come off at the edges, all along)
    x.fillStyle = base; x.beginPath(); const left = [], right = [];
    for (let y = 0; y <= H; y += 6) { left.push([x0 + Math.max(0, (R() ** 3) * wear), y]); right.push([x0 + 64 - Math.max(0, (R() ** 3) * wear), y]); }
    [...left, ...right.reverse()].forEach(([X, Y], i) => (i ? x.lineTo(X, Y) : x.moveTo(X, Y))); x.closePath(); x.fill();
    for (let i = 0; i < 46; i++) { x.fillStyle = bare; x.globalAlpha = 0.75; x.fillRect(x0 + R() * 60, R() * H, 1 + R() * 2.5, 4 + R() * 26); }
    x.globalAlpha = 1;
  };
  wood(STRIP.redWood, '#c9191c', '#c79a5c', 17); wood(STRIP.wood, null, '#a9743c', 0); wood(STRIP.black, '#17181a', '#8d7450', 7);
  Object.values(FLAT).forEach((hex, i) => { x.fillStyle = hex; x.fillRect(704, i * 64, 64, 64); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const strip = (name) => (across, along) => [(STRIP[name] + 1 + across * 62) / W, 0.002 + 0.996 * along];
const flat = (name) => { const uv = [736 / W, 1 - (Object.keys(FLAT).indexOf(name) * 64 + 32) / H]; return () => uv; };

// --- Shapes -------------------------------------------------------------------------------------------------------------------
/** What is built from: triangles with their normals and their place in the drawing */
export class Build {
  constructor() { this.P = []; this.N = []; this.UV = []; }
  /** Four corners in turn, their normals, their places */
  quad(p, n, uv) {
    const [a, b, c] = p, u = [0, 1, 2].map((k) => b[k] - a[k]), v = [0, 1, 2].map((k) => c[k] - a[k]), g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const order = g[0] * n[0][0] + g[1] * n[0][1] + g[2] * n[0][2] >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const i of order) { this.P.push(...p[i]); this.N.push(...n[i]); this.UV.push(...uv[i]); }
  }
  /**
   * Something long: `path` [[x, y, z] …], w wide along `side` (a direction across the path), h high; round: that many sides
   * and w across. `paint`: strip() or flat()
   */
  bar(path, w, h, paint, { side = [1, 0, 0], round = 0, close = true } = {}) {
    const V = path.map((p) => new THREE.Vector3(...p)), n = V.length, S = new THREE.Vector3(...side), rows = [];
    let long = 0; const at = V.map((p, i) => (long += i ? p.distanceTo(V[i - 1]) : 0));
    for (let i = 0; i < n; i++) {
      const T = V[Math.min(n - 1, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize(), U = T.clone().cross(S).normalize(), X = U.clone().cross(T).normalize(), k = round || 4;
      rows.push(Array.from({ length: k }, (_, j) => {
        if (round) { const a = (j / k) * Math.PI * 2, d = X.clone().multiplyScalar(Math.cos(a)).addScaledVector(U, Math.sin(a)); return { p: V[i].clone().addScaledVector(d, w / 2).toArray(), n: d.toArray() }; }
        const [sx, sy] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][j]; return { p: V[i].clone().addScaledVector(X, (sx * w) / 2).addScaledVector(U, (sy * h) / 2).toArray(), n: [U, X.clone().negate(), U.clone().negate(), X][j].toArray() };
      }));
    }
    const k = rows[0].length;
    for (let i = 1; i < n; i++) for (let j = 0; j < k; j++) {
      const a = rows[i - 1][j], b = rows[i - 1][(j + 1) % k], c = rows[i][(j + 1) % k], d = rows[i][j], v0 = at[i - 1] / long, v1 = at[i] / long;
      this.quad([a.p, b.p, c.p, d.p], round ? [a.n, b.n, c.n, d.n] : [a.n, a.n, d.n, d.n], [paint(0, v0), paint(1, v0), paint(1, v1), paint(0, v1)]);
    }
    if (close && !round) for (const [r, i, s] of [[rows[0], 0, -1], [rows[n - 1], n - 1, 1]]) { const T = V[Math.min(n - 1, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize().multiplyScalar(s).toArray(); this.quad(r.map((q) => q.p), [T, T, T, T], [paint(0.4, 0.5), paint(0.6, 0.5), paint(0.6, 0.52), paint(0.4, 0.52)]); }
    return this;
  }
  /** A cord, a strap's edge or a rope through points, smooth */
  cord(points, d, paint, { round = 5, steps = 14 } = {}) { return this.bar(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))).getPoints(steps).map((p) => p.toArray()), d, d, paint, { round, side: [0.31, 0.2, 0.93] }); }
  strap(points, w, paint, side = [0, 0, 1], steps = 16) { return this.bar(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))).getPoints(steps).map((p) => p.toArray()), w, 0.004, paint, { side }); }
  /** A chain hanging along points */
  chain(points, links, paint = flat('metal')) {
    const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), pts = line.getSpacedPoints(links);
    for (let i = 0; i < links; i++) {
      const a = pts[i], b = pts[i + 1], T = b.clone().sub(a), l = T.length() * 0.68, m = a.clone().add(b).multiplyScalar(0.5); T.normalize();
      const X = new THREE.Vector3(i % 2 ? 1 : 0.1, 0.1, i % 2 ? 0 : 1).cross(T).normalize(), ring = [];
      for (let j = 0; j <= 8; j++) { const q = (j / 8) * Math.PI * 2; ring.push(m.clone().addScaledVector(T, Math.cos(q) * l).addScaledVector(X, Math.sin(q) * l * 0.52).toArray()); }
      this.bar(ring, 0.0065, 0.0065, paint, { round: 4, side: X.clone().cross(T).toArray() });
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, a, n] of [['position', this.P, 3], ['normal', this.N, 3], ['uv', this.UV, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    return g;
  }
}
const SIDES = [1, -1], on = (z, up = 0) => riseAt(z) + DECK + up;

/** The sheet and the frame it is riveted on; white: the white one, its timbers bare */
export function hullOf(white, low = false) {
  const b = new Build(), n = low ? 14 : 26, timber = strip(white ? 'wood' : 'redWood'), x0 = white ? 256 : 0, z = (i) => STERN + ((BOW - STERN) * i) / n;
  let long = 0; const at = [0]; for (let i = 1; i <= n; i++) at.push((long += Math.hypot(z(i) - z(i - 1), riseAt(z(i)) - riseAt(z(i - 1)))));
  const half = (i) => HALF - 0.012 * Math.max(0, (z(i) - BEND) / (BOW - BEND)), up = (i) => { const d = (riseAt(z(i) + 0.01) - riseAt(z(i) - 0.01)) / 0.02, l = Math.hypot(1, d); return [0, 1 / l, -d / l]; };
  for (let i = 1; i <= n; i++) {
    const row = (k, s) => [s * half(k), on(z(k)), z(k)], uv = (k, s) => [(x0 + 128 + s * 127) / W, at[k] / long], a = up(i - 1), c = up(i);
    b.quad([row(i - 1, -1), row(i - 1, 1), row(i, 1), row(i, -1)], [a, a, c, c], [uv(i - 1, -1), uv(i - 1, 1), uv(i, 1), uv(i, -1)]);
    // (the base under it: the same sheet, scraped)
    const down = (q) => q.map((v) => -v), low2 = (k, s) => [s * half(k), riseAt(z(k)) + 0.004, z(k)];
    b.quad([low2(i - 1, -1), low2(i - 1, 1), low2(i, 1), low2(i, -1)], [down(a), down(a), down(c), down(c)], [uv(i - 1, -1), uv(i - 1, 1), uv(i, 1), uv(i, -1)]);
  }
  const along = Array.from({ length: n + 1 }, (_, i) => i);
  for (const s of SIDES) {
    b.bar(along.map((i) => [s * (half(i) + 0.012), riseAt(z(i)) + 0.036, z(i)]), 0.026, 0.066, timber); // the strips along the sides
    b.bar([[s * 0.283, 0.039, -0.92], [s * 0.283, 0.039, -0.66]], 0.007, 0.075, flat('metal')); // an iron at the edge near the stern
    b.bar([[s * 0.284, 0.07, 0.18], [s * 0.284, 0.09, 0.42]], 0.008, 0.055, flat('metal')); // where the shaft is pinned, its ring
    if (!low) b.cord([0, 1, 2, 3, 4, 5, 6].map((k) => { const a = (k / 6) * Math.PI * 2; return [s * 0.262, 0.1 + 0.02 * Math.cos(a), 0.235 + 0.02 * Math.sin(a)]; }), 0.006, flat('metal'), { round: 4, steps: 10 });
    // the chain at the bow, hooked up at its side
    const e = [s * 0.258, on(0.62, 0.012), 0.62]; b.bar([[e[0], e[1], 0.56], [e[0], on(0.7, 0.012), 0.7]], 0.045, 0.008, flat('metal'));
    if (low) b.cord([e, [s * 0.3, 0.05, 0.6], [s * 0.29, 0.03, 0.5], [s * 0.27, on(0.47), 0.47]], 0.012, flat('metal'), { round: 3, steps: 6 });
    else b.chain([e, [s * 0.302, 0.1, 0.62], [s * 0.305, 0.045, 0.55], [s * 0.3, 0.05, 0.48], [s * 0.27, 0.105, 0.46]], 11);
  }
  b.bar([[-0.275, on(BOW, 0.018), BOW - 0.02], [0.275, on(BOW, 0.018), BOW - 0.02]], 0.045, 0.036, timber, { side: [0, 0, 1] }); // the bar across the bow
  for (const Z of [-0.17, -0.67]) b.bar([[-0.262, on(Z, 0.013), Z], [0.262, on(Z, 0.013), Z]], 0.045, 0.026, timber, { side: [0, 0, 1] }); // the battens
  b.bar([[-0.275, 0.03, STERN - 0.008], [0.275, 0.03, STERN - 0.008]], 0.016, 0.055, timber, { side: [0, 0, 1] });
  return b.geometry();
}
/** The webbing and the cord, lying loose on an empty sledge */
export function strapsOf(white) {
  const b = new Build(), y = (z, up) => on(z, up), belt = flat('strap'), lash = flat(white ? 'olive' : 'cord');
  b.strap([[0.255, y(0.02, 0.02), 0.02], [0.16, y(0, 0.035), -0.03], [0.06, y(0, 0.012), -0.13], [0.03, y(0, 0.034), -0.2], [0.05, y(0, 0.008), -0.36], [0.07, y(0, 0.006), -0.5]], 0.046, belt, [0.6, 0, 0.8]);
  b.strap([[-0.255, y(0.02, 0.02), 0.02], [-0.18, y(0, 0.03), 0.0], [-0.08, y(0, 0.014), -0.07], [0.03, y(0, 0.022), -0.11]], 0.046, belt, [-0.4, 0, 0.9]);
  b.bar([[0.02, y(0, 0.042), -0.17], [0.05, y(0, 0.042), -0.235]], 0.055, 0.01, flat('metal'));
  const tie = (pts) => (white ? b.strap(pts, 0.024, lash, [0.5, 0, 0.8], 8) : b.cord(pts, 0.009, lash, { steps: 8 }));
  // crossed over the rear half, from hook to hook
  tie([[-0.25, y(0, 0.025), -0.62], [0, y(0, 0.03), -0.66], [0.25, y(0, 0.025), -0.6]]); tie([[0.25, y(0, 0.02), -0.6], [0, y(0, 0.014), -0.85], [-0.24, y(0, 0.014), -1.1]]); tie([[-0.25, y(0, 0.02), -0.62], [0, y(0, 0.02), -0.86], [0.24, y(0, 0.014), -1.1]]);
  tie([[-0.24, y(0, 0.012), -1.1], [0, y(0, 0.007), -1.12], [0.24, y(0, 0.012), -1.1]]);
  for (const [X, Z] of [[-0.25, -0.61], [0.25, -0.61], [-0.24, -1.1], [0.24, -1.1]]) b.bar([[X, y(0, 0.016), Z - 0.022], [X, y(0, 0.016), Z + 0.022]], 0.02, 0.008, flat('metal'));
  return b.geometry();
}
/** The two shafts from their pins on, along +z: over the bow, tied to its bar; bare wood at the tips, a loop for the wrist at each */
export function shaftsOf(paint = 'redWood', low = false) {
  const b = new Build();
  for (const s of SIDES) {
    const at = (z) => { const t = clamp01(z / 0.42); return [s * (0.246 + 0.012 * clamp01((z - 0.9) / 1)), 0.055 * t * t * (3 - 2 * t) * clamp01((SHAFT + 0.2 - z) / 0.9), z]; };
    b.bar([-0.05, 0.08, 0.2, 0.32, 0.44, 0.8, 1.3, 1.7, SHAFT - 0.02, SHAFT + TIP - 0.12].map(at), 0.036, 0.044, strip(paint));
    b.bar([SHAFT + TIP - 0.121, SHAFT + TIP].map(at), 0.034, 0.042, strip('wood'));
    // the rope: two turns round shaft and bar, the knot over them
    const z = 0.835, c = at(z);
    for (const d of [-0.045, 0.035]) { const turn = []; for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI * 2; turn.push([c[0] + 0.031 * Math.sin(a), c[1] - 0.006 + 0.037 * Math.cos(a), z + d + 0.012 * Math.sin(a)]); } b.cord(turn, 0.013, flat('rope'), { round: low ? 3 : 5, steps: low ? 8 : 14 }); }
    b.cord([[c[0] - 0.012 * s, c[1] + 0.03, z + 0.03], [c[0] - 0.036 * s, c[1] + 0.026, z - 0.01], [c[0] - 0.02 * s, c[1] + 0.036, z - 0.04], [c[0] - 0.05 * s, c[1] + 0.01, z - 0.05], [c[0] - 0.06 * s, c[1] - 0.02, z - 0.1]], 0.017, flat('rope'), { round: low ? 3 : 5, steps: 10 });
    // the wrist's loop
    const h = at(SHAFT + 0.06); b.strap([[h[0], h[1] + 0.022, h[2]], [h[0] - 0.03 * s, h[1] + 0.02, h[2] - 0.02], [h[0] - 0.035 * s, h[1] - 0.09, h[2] - 0.03], [h[0] - 0.01 * s, h[1] - 0.15, h[2] - 0.03], [h[0] + 0.012 * s, h[1] - 0.07, h[2] - 0.02], [h[0], h[1] - 0.022, h[2]]], 0.026, flat('strap'), [0, 0, 1], low ? 8 : 14);
  }
  return b.geometry();
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));

const _v = new THREE.Vector3();
/** The shafts towards `local`, a point in the sledge's own frame (the middle between the patroller's hands); null: resting on the bow */
export function aimShafts(shafts, local) {
  const v = local ? _v.copy(local).sub(PIVOT) : _v.set(0, 0.62, SHAFT), L = v.length() || 1;
  shafts.rotation.set(-Math.asin(Math.min(1, Math.max(-1, v.y / L))), Math.min(0.12, Math.max(-0.12, Math.atan2(v.x, v.z))), 0, 'YXZ'); // (the rope gives a little to the side, no more)
  shafts.scale.set(1, 1, Math.min(1.25, Math.max(0.8, L / SHAFT)));
}

/**
 * The sledges of one run: { sledge({ white, shafts }) → { group, shafts, straps }, wall(...) }. They share their geometries, the
 * drawing and the material, which go with the run's group
 */
export function sledgeMaker({ low = false } = {}) {
  const material = new THREE.MeshStandardNodeMaterial({ map: atlas(), roughness: 0.55, metalness: 0, side: THREE.DoubleSide }), had = new Map();
  const made = (key, make) => { if (!had.has(key)) had.set(key, make()); return had.get(key); };
  const mesh = (key, make, name) => { const m = new THREE.Mesh(made(key, make), material); m.name = name; m.castShadow = m.receiveShadow = true; return m; };
  const sledge = ({ white = false, paint = white ? 'black' : 'redWood' } = {}) => {
    const group = new THREE.Group(), shafts = new THREE.Group(), straps = mesh(`straps${white}`, () => strapsOf(white), 'RescueSledgeStraps');
    group.name = 'RescueSledge';
    shafts.add(mesh(`shafts${paint}`, () => shaftsOf(paint, low), 'RescueSledgeShafts')); shafts.position.copy(PIVOT); aimShafts(shafts, null);
    group.add(mesh(`hull${white}`, () => hullOf(white, low), 'RescueSledgeHull'), straps, shafts);
    return { group, shafts, straps };
  };
  /**
   * As they stand at the station: leaning against a wall from `a` along the unit vector `along` (x, z), `out` the way out of it,
   * pegs between them and a cord before each, a pair of skis beside them. ground(x, z)
   */
  const wall = (a, along, out, ground, kinds = [{ white: true, paint: 'redWood' }, {}, { paint: 'wood' }, {}]) => {
    const group = new THREE.Group(), LEAN = 0.17, STEP = 0.74, b = new Build(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(out.x, 0, out.z), t = new THREE.Vector3(along.x, 0, along.z);
    const Z = up.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(n, -Math.sin(LEAN)), Y = n.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(up, Math.sin(LEAN)), X = Y.clone().cross(Z);
    group.name = 'RescueSledgesAtTheWall';
    const spot = (s, o) => { const x = a.x + t.x * s + n.x * o, z = a.z + t.z * s + n.z * o; return new THREE.Vector3(x, ground(x, z), z); }, rel = (p) => p.toArray();
    kinds.forEach((k, i) => {
      const s = sledge(k), foot = spot(0.4 + i * STEP, 0.34); foot.y -= 0.08 + 0.05 * (i % 2);
      s.group.matrixAutoUpdate = false; s.group.matrix.makeBasis(X, Y, Z).setPosition(foot.addScaledVector(Z, -STERN)); group.add(s.group);
    });
    const high = (s) => spot(s, 0.3).y + 1.22, pegs = Array.from({ length: kinds.length + 1 }, (_, i) => { const s = 0.03 + i * STEP, w = spot(s, 0); w.y = high(s); return w; });
    for (const w of pegs) { b.bar([rel(w.clone().addScaledVector(n, 0.01)), rel(w.clone().addScaledVector(n, 0.14))], 0.1, 0.12, strip('wood'), { side: rel(t) }); b.bar([rel(w.clone().addScaledVector(n, 0.12)), rel(w.clone().addScaledVector(n, 0.56).add(new THREE.Vector3(0, 0.03, 0)))], 0.034, 0.034, strip('wood'), { side: rel(t) }); }
    for (let i = 1; i < pegs.length; i++) { const end = (w) => w.clone().addScaledVector(n, 0.55), p = end(pegs[i - 1]), q = end(pegs[i]), m = p.clone().lerp(q, 0.4); m.y -= 0.17; b.cord([rel(p), rel(m), rel(q)], 0.011, flat('cord')); }
    // the skis: white and black, orange in the middle
    for (const k of [0, 1]) {
      const s0 = 0.4 + kinds.length * STEP + k * 0.05, foot = spot(s0, 0.36 - k * 0.03); foot.y -= 0.1; const lean = 0.19, z = up.clone().multiplyScalar(Math.cos(lean)).addScaledVector(n, -Math.sin(lean)), y = n.clone().multiplyScalar(k ? -1 : 1), at = (d, o = 0) => rel(foot.clone().addScaledVector(z, d).addScaledVector(y, o));
      for (const [d0, d1, w, c] of [[0, 0.32, 0.1, 'white'], [0.32, 0.5, 0.093, 'skiBlack'], [0.5, 1.2, 0.09, 'orange'], [1.2, 1.4, 0.1, 'skiBlack'], [1.4, 1.68, 0.108, 'white']]) b.bar([at(d0), at(d1)], w, 0.012, flat(c), { side: rel(t) });
      b.bar([at(1.68), at(1.75, 0.012), at(1.79, 0.03)], 0.085, 0.01, flat('white'), { side: rel(t) });
      b.bar([at(0.62, 0.03), at(0.74, 0.03)], 0.055, 0.05, flat('skiBlack'), { side: rel(t) }); b.bar([at(0.96, 0.025), at(1.04, 0.025)], 0.055, 0.04, flat('metal'), { side: rel(t) });
    }
    const more = new THREE.Mesh(b.geometry(), material); more.castShadow = true; more.name = 'RescueSledgePegs'; group.add(more);
    return group;
  };
  return { sledge, wall, material };
}
