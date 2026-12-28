import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BONES as B } from './mission-people.js';
import { painted } from './missions-props.js';

// js/snowshoe.js
// A pair of mountain snowshoes after photographs of the MSR Lightning Ascent (25 inches: 63.5 x 20.3 cm): the frame an
// upright blade of black aluminium with teeth along its lower edge, tapering to the tail and turned up at the nose; a grey
// deck with a window before the toes, held to the frame by metal clips; the binding, which turns on an axle under the ball
// of the foot: a red net over the toes, two red straps, a grey one round the heel, red claws below; the heel lifter's wire.
// The deck hangs on that axle: the heel comes up alone, the tail stays on the snow and is drawn after.

const DECK = { back: -0.363, front: 0.272 }, HOLE = { from: -0.012, to: 0.137, half: 0.072 }, UNDER = 0.012; // m from the axle; the deck under the sole
const BALL = 0.135; // m the ball of the foot lies before the ankle
/** How the legs go with a frame this wide under each foot (js/pedestrians.js PersonRig `footing`): apart, straight ahead, low */
export const SNOWSHOE_FOOTING = { spread: 0.128, toeOut: 0.035, flick: 0.15, stiff: true };

const OUTLINE = [[-0.363, 0.03], [-0.345, 0.043], [-0.296, 0.08], [-0.24, 0.091], [-0.15, 0.097], [-0.05, 0.101], [0.05, 0.1015], [0.12, 0.097], [0.18, 0.083], [0.225, 0.063], [0.253, 0.042], [0.268, 0.02], [0.272, 0]];
/** Half the deck's width at z */
export function halfWidth(z) {
  for (let i = 1; i < OUTLINE.length; i++) {
    const [a, wa] = OUTLINE[i - 1], [b, wb] = OUTLINE[i];
    if (z <= b) return wa + (wb - wa) * Math.max(0, (z - a) / (b - a));
  }
  return 0;
}
/** The deck's height at z over its middle: the nose turned up, the tail a little */
export const rocker = (z) => (z > 0.09 ? 0.066 * ((z - 0.09) / 0.182) ** 2 : z < -0.24 ? 0.014 * ((-0.24 - z) / 0.123) ** 2 : 0);
function window_(z) {
  const t = (z - HOLE.from) / (HOLE.to - HOLE.from);
  return t < 0 || t > 1 ? 0 : t < 0.35 ? HOLE.half * (0.9 + 0.1 * (t / 0.35)) : HOLE.half * Math.sqrt(Math.max(0, 1 - ((t - 0.35) / 0.65) ** 2));
}

/** A surface of rows of points [x, y, z]: smooth, seen from both sides */
function sheet(rows, uv = false) {
  const n = rows[0].length, pos = [], uvs = [], idx = [];
  rows.forEach((r, i) => r.forEach((p, j) => { pos.push(...p); uvs.push(j / (n - 1), i / (rows.length - 1)); if (i && j) { const a = i * n + j; idx.push(a, a - 1, a - n - 1, a, a - n - 1, a - n); } }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (uv) return g;
  const flat = g.toNonIndexed(); g.dispose(); return flat;
}
const box = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z).toNonIndexed();
const tube = (points, r, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.2), points.length * 5, r, 6, closed).toNonIndexed();
function joined(parts) { const g = mergeGeometries(parts); for (const p of parts) p.dispose(); return g; }

function deckGeometry() {
  const parts = [], zs = [HOLE.from, HOLE.to];
  for (let i = 0; i <= 44; i++) zs.push(DECK.back + (DECK.front - DECK.back) * (i / 44));
  for (let i = 1; i < 8; i++) zs.push(HOLE.to - 0.03 * (i / 8) ** 2);
  zs.sort((a, b) => a - b);
  // the deck: whole behind and before the window, two arms beside it
  const spans = [[DECK.back, HOLE.from, 0], [HOLE.from, HOLE.to, 1], [HOLE.to, DECK.front, 0]];
  for (const [from, to, open] of spans) for (const s of open ? [-1, 1] : [0]) {
    parts.push(painted(sheet(zs.filter((z) => z >= from && z <= to).map((z) => {
      const w = halfWidth(z), h = open ? window_(z) : 0, y = rocker(z);
      return s ? [[s * h, y, z], [s * (h + w) / 2, y, z], [s * w, y, z]] : [[-w, y, z], [-w / 3, y, z], [w / 3, y, z], [w, y, z]];
    })), 0x3d4247));
  }
  // the frame: a blade on its edge all round, toothed where the foot stands
  const ring = [], N = 150;
  { const side = []; for (let i = 0; i < OUTLINE.length; i++) side.push(new THREE.Vector2(OUTLINE[i][1], OUTLINE[i][0]));
    const all = [...side, ...side.slice(0, -1).reverse().map((v) => new THREE.Vector2(-v.x, v.y))], len = [0];
    for (let i = 1; i < all.length; i++) len.push(len[i - 1] + all[i].distanceTo(all[i - 1]));
    const last = all[all.length - 1].distanceTo(all[0]), total = len[len.length - 1] + last;
    for (let i = 0; i <= N; i++) { let d = (i / N) * total, k = 1; while (k < len.length && len[k] < d) k++; const a = all[k - 1], b = all[k % all.length], l = (len[k] ?? total) - len[k - 1]; d = (d - len[k - 1]) / l; ring.push([a.x + (b.x - a.x) * d, a.y + (b.y - a.y) * d]); } }
  const low = (z, i) => rocker(z) - 0.027 - (Math.abs(z + 0.02) < 0.15 ? (i % 2 ? 0.007 : 0) : 0), out = 1.012;
  parts.push(painted(sheet([ring.map(([x, z]) => [x * out, rocker(z) + 0.006, z]), ring.map(([x, z], i) => [x * out, low(z, i) + 0.003, z])]), 0x15171a));
  parts.push(painted(sheet([ring.map(([x, z]) => [x * out, rocker(z) + 0.008, z]), ring.map(([x, z]) => [x * out, rocker(z) + 0.005, z])]), 0x9aa0a6)); // (the paint worn off its edges)
  parts.push(painted(sheet([ring.map(([x, z], i) => [x * out, low(z, i) + 0.004, z]), ring.map(([x, z], i) => [x * out, low(z, i), z])]), 0xa9afb5));
  // the clips that hold the deck
  for (const s of [-1, 1]) for (const z of [-0.33, -0.26, -0.18, -0.1, -0.03, 0.05, 0.12, 0.19, 0.235]) {
    const w = halfWidth(z), turn = Math.atan2(halfWidth(z + 0.01) - halfWidth(z - 0.01), 0.02) * s;
    parts.push(painted(box(0.016, 0.003, 0.011, s * (w - 0.007), rocker(z) + 0.003, z, turn), 0xc3c8cc));
    parts.push(painted(new THREE.CylinderGeometry(0.0032, 0.0032, 0.004, 8).rotateZ(Math.PI / 2).translate(s * (w * out + 0.001), rocker(z) - 0.01, z).toNonIndexed(), 0xc3c8cc));
  }
  // two toothed bars across below, the axle, the heel lifter's wire
  for (const [z, w] of [[-0.014, 0.1], [-0.2, 0.093]]) {
    const n = 14, top = [], bottom = []; for (let i = 0; i <= n; i++) { const x = -w + (2 * w * i) / n; top.push([x, 0, z]); bottom.push([x, -0.024 - (i % 2 ? 0.012 : 0), z]); }
    parts.push(painted(sheet([top, bottom]), 0x15171a));
  }
  parts.push(painted(new THREE.CylinderGeometry(0.004, 0.004, 0.196, 8).rotateZ(Math.PI / 2).translate(0, -0.006, 0).toNonIndexed(), 0x9aa0a6));
  parts.push(painted(tube([[-0.05, 0.007, -0.13], [-0.066, 0.007, -0.15], [-0.068, 0.007, -0.255], [-0.055, 0.007, -0.272], [0.055, 0.007, -0.272], [0.068, 0.007, -0.255], [0.066, 0.007, -0.15], [0.05, 0.007, -0.13]], 0.0032), 0x0f1012));
  parts.push(painted(box(0.03, 0.0015, 0.005, 0, rocker(0.2) + 0.001, 0.2), 0xc8322b), painted(box(0.03, 0.0015, 0.004, 0, rocker(-0.31) + 0.001, -0.31), 0xc8322b));
  return joined(parts);
}

/** Across the boot at z (from the axle), `u` 0..1 from one side over the top to the other; `off` over the leather */
const BOOT = [[-0.21, 0.036, 0.1], [-0.1, 0.053, 0.118], [-0.07, 0.056, 0.106], [-0.03, 0.06, 0.084], [0, 0.06, 0.07], [0.03, 0.054, 0.058], [0.06, 0.042, 0.048], [0.08, 0.03, 0.04]];
function boot(z, u, off = 0.004) {
  let i = 1; while (i < BOOT.length - 1 && BOOT[i][0] < z) i++;
  const [a, wa, ha] = BOOT[i - 1], [b, wb, hb] = BOOT[i], k = Math.min(1, Math.max(0, (z - a) / (b - a))), w = wa + (wb - wa) * k + off, h = ha + (hb - ha) * k + off, c = Math.cos(u * Math.PI), s = Math.sin(u * Math.PI);
  return [-w * Math.sign(c) * Math.abs(c) ** 0.55, h * s ** 0.8, z];
}
const RED = 0xc5202b, GREY = 0x4a545c;
function bindingGeometry(side) {
  const parts = [], band = (z0, z1, width, off, hex, a = 0, b = 1) => { const n = 18, r = (e) => Array.from({ length: n + 1 }, (_v, i) => { const u = a + ((b - a) * i) / n; return boot(z0 + (z1 - z0) * Math.sin(u * Math.PI) + e * width, u, off); }); parts.push(painted(sheet([r(-0.5), r(0.5)]), hex)); };
  // the plate under the boot with its cheeks
  parts.push(painted(sheet([[-0.17, 0.034], [-0.12, 0.044], [-0.05, 0.054], [0, 0.058], [0.035, 0.05]].map(([z, w]) => [[-w, -0.006, z], [0, -0.006, z], [w, -0.006, z]])), GREY));
  for (const s of [-1, 1]) parts.push(painted(sheet([[-0.115, 0.012], [-0.09, 0.034], [-0.05, 0.04], [-0.01, 0.03], [0.02, 0.012]].map(([z, h]) => { const x = s * (Math.abs(boot(z, 0)[0]) + 0.004); return [[s * 0.045, -0.006, z], [x, -0.004, z], [x + s * 0.002, h, z]]; })), GREY));
  // the two straps over the instep, their ends as loops on the outside, the buckles
  band(-0.052, -0.06, 0.019, 0.008, RED); band(-0.018, -0.024, 0.017, 0.008, RED);
  for (const [z, w] of [[-0.052, 0.019], [-0.018, 0.017]]) {
    const u = 0.17, p = boot(z, side > 0 ? 1 - u : u, 0.012);
    parts.push(painted(box(0.005, 0.017, w + 0.007, p[0], p[1], z), 0xb9bec3));
    parts.push(painted(sheet([0, 1, 2, 3].map((i) => { const x = p[0] + side * (0.003 + i * 0.006), y = p[1] + 0.008 - i * 0.004; return [[x, y, z - w / 2], [x, y, z + w / 2]]; })), RED));
    parts.push(painted(new THREE.TorusGeometry(0.0095, 0.0028, 5, 14).rotateX(Math.PI / 2).rotateZ(-0.6 * side).translate(p[0] + side * 0.028, p[1] - 0.009, z).toNonIndexed(), RED));
  }
  // round the heel, up from the cheeks
  { const pts = [[-0.062, 0.02, -0.055], [-0.06, 0.034, -0.1], [-0.052, 0.05, -0.16], [-0.036, 0.058, -0.205], [0, 0.06, -0.225], [0.036, 0.058, -0.205], [0.052, 0.05, -0.16], [0.06, 0.034, -0.1], [0.062, 0.02, -0.055]], c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))).getPoints(28);
    parts.push(painted(sheet([c.map((p) => [p.x, p.y - 0.01, p.z]), c.map((p) => [p.x, p.y + 0.01, p.z])]), 0x7b858b));
    parts.push(painted(box(0.005, 0.026, 0.016, side * 0.062, 0.038, -0.11), 0xb9bec3)); }
  // the claws below
  for (const s of [-1, 1]) {
    parts.push(painted(sheet([[[s * 0.022, -0.008, 0.02], [s * 0.05, -0.008, 0.02]], [[s * 0.03, -0.03, 0.045], [s * 0.046, -0.03, 0.045]], [[s * 0.037, -0.046, 0.066], [s * 0.039, -0.046, 0.066]]]), RED));
    parts.push(painted(sheet([[[s * 0.02, -0.008, -0.03], [s * 0.05, -0.008, -0.03]], [[s * 0.034, -0.04, -0.034], [s * 0.037, -0.04, -0.034]]]), RED));
  }
  return joined(parts);
}
/** The net over the toes: open in front, where they look out */
function netGeometry() {
  const n = 20, m = 8, rows = [];
  for (let i = 0; i <= m; i++) rows.push(Array.from({ length: n + 1 }, (_v, j) => { const u = 0.03 + (0.94 * j) / n, e = Math.sin(u * Math.PI); return boot(-0.05 + (i / m) * (0.112 - 0.022 * e ** 3), u, 0.005); }));
  return sheet(rows, true);
}
function netTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 128); x.globalCompositeOperation = 'destination-out';
  const r = 7.2, dx = 15.4, dy = 13.4;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 17; i++) { const cx = 6 + i * dx + (j % 2 ? dx / 2 : 0), cy = 11 + j * dy; if (cx > 249 || cy > 119) continue; x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(cx + r * Math.sin((k * Math.PI) / 3), cy + r * Math.cos((k * Math.PI) / 3)); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

/** How far the deck is turned about its axle (rad, below 0: the nose up), `up` m over the snow with the boot at `boot`: the tail on the snow, never through the sole */
export const hang = (up, lie, boot) => Math.min(boot, lie - Math.asin(Math.min(0.62, Math.max(0, up) / -DECK.back)));

const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Euler();
/** The pair in `parent`: place(rig, ground, dt) puts them under the feet of a PersonRig; `ground(x, z)`: the snow */
export function createSnowshoes(parent) {
  const solid = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1, side: THREE.DoubleSide }), alpha = netTexture();
  const net = new THREE.MeshStandardNodeMaterial({ color: RED, map: alpha, alphaTest: 0.5, roughness: 0.55, side: THREE.DoubleSide }), deckGeo = deckGeometry(), netGeo = netGeometry();
  const pair = [1, -1].map((side) => {
    const deck = new THREE.Mesh(deckGeo, solid), binding = new THREE.Mesh(bindingGeometry(side), solid); binding.add(new THREE.Mesh(netGeo, net));
    for (const m of [deck, binding, binding.children[0]]) m.castShadow = m.receiveShadow = true;
    parent.add(deck, binding); return { side, deck, binding, turn: 0 };
  });
  return {
    pair,
    show(on) { for (const s of pair) s.deck.visible = s.binding.visible = on; },
    place(rig, ground, dt) {
      const a = rig.pose;
      [B.FOOT_L, B.FOOT_R].forEach((b, i) => {
        const o = b * 8, S = pair[i], k = rig.s, at = S.binding;
        at.quaternion.set(a[o], a[o + 1], a[o + 2], a[o + 3]); at.scale.setScalar(k); S.deck.scale.setScalar(k);
        at.position.set(rig.bind[b].x + S.side * 0.009, 0, rig.bind[b].z + BALL).multiplyScalar(k).applyQuaternion(at.quaternion); at.position.x += a[o + 4]; at.position.y += a[o + 5]; at.position.z += a[o + 6];
        // which way the boot looks, how far its heel is up; the snow under nose and tail
        _v.set(0, 0, 1).applyQuaternion(at.quaternion); const flat = Math.hypot(_v.x, _v.z), pitch = Math.atan2(-_v.y, flat), yaw = flat > 0.2 ? Math.atan2(_v.x, _v.z) : S.yaw ?? 0, x = at.position.x, z = at.position.z, sn = Math.sin(yaw), cs = Math.cos(yaw);
        S.yaw = yaw;
        const back = ground(x + sn * DECK.back * k, z + cs * DECK.back * k), ahead = ground(x + sn * 0.2 * k, z + cs * 0.2 * k), here = ground(x, z), lie = -Math.atan2(ahead - back, (0.2 - DECK.back) * k), want = hang((at.position.y - here) / k, lie, pitch);
        S.turn += (want - S.turn) * (dt > 0 ? 1 - Math.exp(-dt / 0.035) : 1); S.turn = Math.min(S.turn, pitch + 0.02);
        S.deck.quaternion.copy(_q.setFromEuler(_e.set(S.turn, yaw, 0, 'YXZ'))); S.deck.position.copy(at.position); S.deck.position.y -= UNDER * k;
      });
    }
  };
}
/** The print one of them leaves, into a canvas of w x h, the nose up */
export function drawSnowshoePrint(x, w, h) {
  const at = (z, s) => [w / 2 + (s * halfWidth(z) * w * 0.94) / 0.21, h - ((z - DECK.back) / (DECK.front - DECK.back)) * (h - 4) - 2], line = (z, half) => { x.beginPath(); x.moveTo(w / 2 - half, at(z, 0)[1]); x.lineTo(w / 2 + half, at(z, 0)[1]); x.stroke(); };
  x.fillStyle = 'rgba(66,92,132,.5)'; x.strokeStyle = 'rgba(38,56,92,.62)'; x.lineWidth = w * 0.05; x.lineJoin = 'round';
  x.beginPath(); for (const [z] of OUTLINE) x.lineTo(...at(z, 1)); for (const [z] of [...OUTLINE].reverse()) x.lineTo(...at(z, -1)); x.closePath(); x.fill(); x.stroke();
  line(-0.2, w * 0.4); line(-0.014, w * 0.43); x.fillStyle = 'rgba(38,56,92,.55)';
  for (const [z, d] of [[0.05, 0.17], [-0.034, 0.16], [-0.2, 0.2], [-0.2, 0]]) for (const s of d ? [-1, 1] : [1]) { const [, y] = at(z, 0); x.beginPath(); x.ellipse(w / 2 + s * d * w, y, w * 0.045, w * 0.08, 0, 0, 7); x.fill(); }
}
