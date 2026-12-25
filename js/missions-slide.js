import * as THREE from 'three/webgpu';
import { Stage, blip, box, keyHints, merged, meshOf, paint } from './missions-local.js';
import { SLIDE, createRider, slideAt, slideCenterline, slideLength, stepRider, thetaEq } from './missions-data-local.js';
import { Cast, waveElbow, waveTarget } from './mission-people.js';
import { QUALITY } from './quality.js';
import { hudSay, missionPanel } from './hud-kit.js';
import { msg } from './messages.js';
import { t as tr } from './i18n.js';

// js/missions-slide.js
// The runtime of the slide race at the eau-là-là (js/missions-data-local.js has the ride's rules): the tube, dark with its
// rings of light and see-through by turns, the water that runs down it and up the wall in the bends, the lamps with the jet
// behind them, the sky and the mountains round its upper half, the hall round its lower half, and the pool one lands in.
// How the stretches follow each other and the hall's inside are the game's invention. Built when one sits down at the top.
// (hud-kit)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
const live = (run) => run.phase === 'running' || run.phase === 'ready';
const UP = new THREE.Vector3(0, 1, 0);
// m along the slide: where one sees out, and through what colour; between them it is dark
const OPEN = [[20, 42, 0x46d3f2], [62, 88, 0xffd34d], [114, 142, 0x5fe0c8], [154, 184, 0xbfeaff]];
const ROOF = 13, WATER = 1.15; // m: the hall's roof over its floor; the pool's water below the slide's mouth
const FALL = 0.95; // s from the splash until the ride is over
const basic = (o) => new THREE.MeshBasicNodeMaterial({ fog: false, ...o });

/** The slide's middle and its frame at s: P, T (on), R (right), U (up) */
function frameAt(pts, s) {
  const k = clamp(Math.floor(s), 0, pts.length - 2), f = clamp(s - k, 0, 1), a = pts[k], b = pts[k + 1], c = pts[Math.min(pts.length - 1, k + 2)];
  const P = new THREE.Vector3(lerp(a.x, b.x, f), lerp(a.y, b.y, f), lerp(a.z, b.z, f));
  const T = new THREE.Vector3(lerp(b.x - a.x, c.x - b.x, f), lerp(b.y - a.y, c.y - b.y, f), lerp(b.z - a.z, c.z - b.z, f));
  if (T.lengthSq() < 1e-6) T.set(b.x - a.x, b.y - a.y, b.z - a.z);
  T.normalize();
  const R = new THREE.Vector3().crossVectors(T, UP).normalize();
  return { P, T, R, U: new THREE.Vector3().crossVectors(R, T).normalize() };
}
/** A strip along the slide between two angles on its wall (0 the bottom, + as the rider's θ); `mid(s)` turns it */
function wallStrip(pts, s0, s1, { a0, a1, n, r, step = 0.5, mid = () => 0, u = 1 }) {
  const pos = [], uv = [], idx = [], rows = Math.max(1, Math.round((s1 - s0) / step));
  for (let i = 0; i <= rows; i++) {
    const s = lerp(s0, s1, i / rows), { P, R, U } = frameAt(pts, s), m = mid(s);
    for (let j = 0; j <= n; j++) { const a = m + lerp(a0, a1, j / n), x = Math.sin(a) * r, y = -Math.cos(a) * r; pos.push(P.x + R.x * x + U.x * y, P.y + R.y * x + U.y * y, P.z + R.z * x + U.z * y); uv.push(s * u, j / n); }
    if (i) for (let j = 0; j < n; j++) { const q = (i - 1) * (n + 1) + j, w = q + n + 1; idx.push(q, w, q + 1, q + 1, w, w + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function texture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
/** The dark stretches: night blue, a ring of light every three metres, stars */
const nightTexture = () => texture(256, 64, (g) => {
  const grd = g.createLinearGradient(0, 0, 0, 64); grd.addColorStop(0, '#0d1b4a'); grd.addColorStop(0.5, '#16327c'); grd.addColorStop(1, '#0d1b4a'); g.fillStyle = grd; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#35f0ff'; g.fillRect(0, 0, 7, 64); g.fillStyle = '#ff4fd8'; g.fillRect(128, 0, 5, 64);
  g.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 18; k++) g.fillRect(Math.random() * 256, Math.random() * 64, 2, 2);
});
/** Running water: long pale streaks that fade out to its edges */
const waterTexture = () => texture(256, 64, (g) => {
  g.clearRect(0, 0, 256, 64);
  const grd = g.createLinearGradient(0, 0, 0, 64); for (const [k, a] of [[0, 0], [0.25, 0.5], [0.5, 0.62], [0.75, 0.5], [1, 0]]) grd.addColorStop(k, `rgba(120,205,240,${a})`); g.fillStyle = grd; g.fillRect(0, 0, 256, 64);
  for (let k = 0; k < 46; k++) { const y = 10 + Math.random() * 44, l = 24 + Math.random() * 90, x = Math.random() * 256; g.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.55})`; for (const o of [0, -256]) { g.beginPath(); g.ellipse(x + o + l / 2, y, l / 2, 0.8 + Math.random() * 1.1, 0, 0, 7); g.fill(); } }
});
const poolTexture = () => texture(256, 256, (g) => {
  g.fillStyle = '#25a9d6'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(214,248,255,.6)'; g.lineWidth = 2.4; g.lineCap = 'round';
  for (let k = 0; k < 60; k++) { const x = Math.random() * 256, y = Math.random() * 256, r = 9 + Math.random() * 15, a = Math.random() * 6; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.beginPath(); g.arc(x + ox, y + oy, r, a, a + 1.5 + Math.random()); g.stroke(); } }
});

/** Sky and mountains round the upper half */
function buildOutside(group, pts) {
  const mid = pts[70], g = new THREE.SphereGeometry(150, 32, 20), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(0xa9d6f2), b = new THREE.Color(0x2b7fcf), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, clamp(p.getY(i) / 95, 0, 1)); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sky = meshOf(g, basic({ vertexColors: true, side: THREE.BackSide })); sky.position.set(mid.x, mid.y, mid.z); group.add(sky);
  // three ranges, each nearer one greener, their edges jagged
  for (const [r, base, high, seed, low, top] of [[138, 6, 40, 1, 0x5f7f99, 0xd4e0ea], [118, -4, 26, 4, 0x2f5f49, 0x647f86], [96, -14, 17, 9, 0x1f5230, 0x3a7040]]) {
    const pos = [], cc = [], idx = [], n = 96, A = new THREE.Color(low), B = new THREE.Color(top);
    for (let i = 0; i <= n; i++) { const w = (i / n) * Math.PI * 2, h = base + high * (0.45 + 0.28 * Math.sin(w * 3 + seed) + 0.17 * Math.sin(w * 7 + seed * 2) + 0.1 * Math.abs(Math.sin(w * 19 + seed * 5))); pos.push(Math.cos(w) * r, -60, Math.sin(w) * r, Math.cos(w) * r, h, Math.sin(w) * r); cc.push(A.r, A.g, A.b, B.r, B.g, B.b); if (i) { const q = i * 2; idx.push(q - 2, q, q - 1, q - 1, q, q + 1); } }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); m.setIndex(idx);
    const mesh = meshOf(m, basic({ vertexColors: true, side: THREE.DoubleSide })); mesh.position.set(mid.x, mid.y, mid.z); group.add(mesh);
  }
}
/** The hall round the lower half, in the frame of the slide's mouth: z on, x to the left; its floor at y 0 */
function buildHall(group, ws, pts) {
  const end = pts[pts.length - 1], h = end.heading, floor = end.y - WATER - 0.12, S = Math.sin(h), C = Math.cos(h);
  const inHall = (q) => ({ x: (q.x - end.x) * C - (q.z - end.z) * S, z: (q.x - end.x) * S + (q.z - end.z) * C }), low = pts.filter((q) => q.y < floor + ROOF + 1).map(inHall);
  const x0 = Math.min(-9, ...low.map((q) => q.x)) - 4, x1 = Math.max(9, ...low.map((q) => q.x)) + 4, z0 = Math.min(...low.map((q) => q.z)) - 4, z1 = 17, W = x1 - x0, L = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  const hall = new THREE.Group(); hall.position.set(end.x, floor, end.z); hall.rotation.y = h; group.add(hall); ws.hall = hall; ws.floor = floor;
  const PX = 5.2, PZ0 = -1.4, PZ1 = 13, parts = [
    // the floor round the pool, its edge, the walls: tiles below, windows above, beams of wood under the roof
    box(PX + x1 - PX - PX, 0.3, L, (PX + x1) / 2, -0.15, mz, '#b7c9cd'), box(-PX - x0, 0.3, L, (x0 - PX) / 2, -0.15, mz, '#b7c9cd'), box(PX * 2, 0.3, PZ0 - z0, 0, -0.15, (z0 + PZ0) / 2, '#b7c9cd'), box(PX * 2, 0.3, z1 - PZ1, 0, -0.15, (PZ1 + z1) / 2, '#b7c9cd'),
    ...[[-PX, 1], [PX, 1]].map(([x]) => box(0.3, 0.12, PZ1 - PZ0, x, 0.04, (PZ0 + PZ1) / 2, '#2f86b5')), ...[PZ0, PZ1].map((z) => box(PX * 2 + 0.3, 0.12, 0.3, 0, 0.04, z, '#2f86b5')),
    ...[[x0, 0], [x1, 0]].map(([x]) => box(0.3, 3, L, x, 1.5, mz, '#2f97a6')), box(W, 3, 0.3, mx, 1.5, z1, '#2f97a6'), box(W, 3, 0.3, mx, 1.5, z0, '#2f97a6'),
    ...[[x0, 0], [x1, 0]].map(([x]) => box(0.3, 1.2, L, x, ROOF - 0.6, mz, '#f1ede2')), ...[z0, z1].map((z) => box(W, 1.2, 0.3, mx, ROOF - 0.6, z, '#f1ede2'))
  ];
  for (let z = z0 + 1; z < z1; z += 4.2) { parts.push(box(W, 0.75, 0.34, mx, ROOF - 0.5, z, '#b98149'), box(0.34, ROOF, 0.34, x0 + 0.3, ROOF / 2, z, '#c9925a'), box(0.34, ROOF, 0.34, x1 - 0.3, ROOF / 2, z, '#c9925a')); }
  for (let x = x0 + 3; x < x1; x += 3.6) parts.push(box(0.1, ROOF - 4, 0.1, x, 3 + (ROOF - 4.2) / 2, z1 - 0.1, '#ffffff'), box(0.1, ROOF - 4, 0.1, x, 3 + (ROOF - 4.2) / 2, z0 + 0.1, '#ffffff'));
  for (const z of [z0 + 0.12, z1 - 0.12]) parts.push(box(W, 0.1, 0.1, mx, 6.4, z, '#ffffff'));
  // loungers along the pool, plants in their tubs, the ladder
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const z = 0.6 + i * 2.6, x = s * (PX + 2.1); parts.push(box(1.7, 0.08, 0.62, x, 0.34, z, s > 0 ? '#ffb13d' : '#ff6f61'), box(0.62, 0.07, 0.62, x + s * 0.98, 0.52, z, s > 0 ? '#ffb13d' : '#ff6f61'), box(0.06, 0.32, 0.5, x - 0.7, 0.16, z, '#ffffff'), box(0.06, 0.32, 0.5, x + 0.7, 0.16, z, '#ffffff')); }
  for (const [x, z] of [[-PX - 1, z1 - 1.6], [PX + 1, z1 - 1.6], [-PX - 1.2, -3], [PX + 1.2, -3]]) {
    parts.push(paint(new THREE.CylinderGeometry(0.42, 0.32, 0.6, 14).toNonIndexed().translate(x, 0.3, z), '#e9e2d2'), paint(new THREE.CylinderGeometry(0.07, 0.1, 2.2, 8).toNonIndexed().translate(x, 1.6, z), '#8a6238'));
    for (let k = 0; k < 9; k++) { const w = (k / 9) * Math.PI * 2, leaf = new THREE.ConeGeometry(0.17, 1.55, 5).toNonIndexed().scale(1, 1, 0.3).translate(0, 0.78, 0).rotateX(1.15 + (k % 3) * 0.2).rotateY(w); parts.push(paint(leaf.translate(x, 2.7, z), k % 2 ? '#2f8f4a' : '#48a85a')); }
  }
  for (const x of [-0.25, 0.25]) parts.push(box(0.05, 0.9, 0.05, PX - 0.1, 0.45, 9 + x, '#e8eef0'));
  const same = parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(n)) q.deleteAttribute(n); if (!q.attributes.normal) q.computeVertexNormals(); return q; });
  hall.add(meshOf(merged(same), basic({ vertexColors: true })));
  // daylight in the windows, the ceiling, the pool's bottom under its water
  const pane = (w, hh, x, y, z, ry) => { const m = meshOf(new THREE.PlaneGeometry(w, hh), basic({ color: 0x9bd3f0, side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; hall.add(m); };
  pane(L, ROOF - 4.2, x0 + 0.02, 3 + (ROOF - 4.2) / 2, mz, Math.PI / 2); pane(L, ROOF - 4.2, x1 - 0.02, 3 + (ROOF - 4.2) / 2, mz, Math.PI / 2); pane(W, ROOF - 4.2, mx, 3 + (ROOF - 4.2) / 2, z0 + 0.02, 0); pane(W, ROOF - 4.2, mx, 3 + (ROOF - 4.2) / 2, z1 - 0.02, 0);
  const roof = meshOf(new THREE.PlaneGeometry(W, L).rotateX(Math.PI / 2), basic({ color: 0xa98a62, side: THREE.DoubleSide })); roof.position.set(mx, ROOF, mz); hall.add(roof);
  const tex = poolTexture(); tex.repeat.set(3, 4);
  ws.water = meshOf(new THREE.PlaneGeometry(PX * 2, PZ1 - PZ0).rotateX(-Math.PI / 2), basic({ map: tex, transparent: true, opacity: 0.93 })); ws.water.position.set(0, 0.0, (PZ0 + PZ1) / 2); hall.add(ws.water);
  const bottom = meshOf(new THREE.PlaneGeometry(PX * 2 + 2, PZ1 - PZ0 + 2).rotateX(-Math.PI / 2), basic({ color: 0x1b86b4 })); bottom.position.set(0, -0.9, (PZ0 + PZ1) / 2); hall.add(bottom);
  ws.foam = [0, 1, 2].map((i) => { const m = meshOf(new THREE.RingGeometry(0.72, 1, 40).rotateX(-Math.PI / 2), basic({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.position.y = 0.02 + i * 0.004; m.visible = false; hall.add(m); return m; });
  // the drops of the splash
  const n = QUALITY.mobile ? 90 : 260;
  ws.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.021, 8, 6), basic({ color: 0xeefaff }), n); ws.drops.count = 0; ws.drops.frustumCulled = false; hall.add(ws.drops);
  ws.dropState = Array.from({ length: n }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, s: 1 }));
  ws.toWorld = (x, y, z, out = new THREE.Vector3()) => out.set(end.x + C * x + S * z, floor + y, end.z - S * x + C * z);
}
function buildSlide(run, group, ws) {
  const pts = slideCenterline(1), L = slideLength(), r = SLIDE.tube + 0.04, seg = QUALITY.mobile ? 14 : 24;
  ws.line = pts;
  // the tube: dark and see-through by turns, a collar at every change, ribs along the open stretches
  const night = nightTexture(), dark = basic({ map: night, side: THREE.DoubleSide }), all = { a0: 0, a1: Math.PI * 2, n: seg, r, u: 1 / 3 };
  let from = 0; const ribs = [];
  const ring = (s, w, col, rr = r) => { const { P, R, U, T } = frameAt(pts, s), g = new THREE.TorusGeometry(rr, w, 5, seg).toNonIndexed(); g.applyMatrix4(new THREE.Matrix4().makeBasis(R, U, T).setPosition(P)); ribs.push(paint(g, col)); };
  const darkPart = (a, b) => { if (b - a > 0.1) group.add(meshOf(wallStrip(pts, a, b, all), dark)); };
  for (const [a, b, col] of OPEN) {
    darkPart(from, a); from = b;
    const m = meshOf(wallStrip(pts, a, Math.min(b, L), all), basic({ color: col, transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 2; group.add(m);
    const css = `#${new THREE.Color(col).multiplyScalar(0.85).getHexString()}`;
    for (let s = a; s <= Math.min(b, L); s += 2.75) ring(s, s === a ? 0.05 : 0.018, s === a ? '#f4f7f8' : css);
    if (b < L) ring(b, 0.05, '#f4f7f8');
  }
  darkPart(from, L);
  group.add(meshOf(merged(ribs), basic({ vertexColors: true })));
  // the water: on the bottom, a good way up the outer wall in a bend
  const lean = (s) => { let a = 0; for (let k = -4; k <= 4; k++) a += thetaEq(5.2, slideAt(clamp(s + k * 0.6, 0, L - 0.01)).curve); return (a / 9) * 0.62; };
  const wt = ws.flow = waterTexture();
  const film = meshOf(wallStrip(pts, 0, L, { a0: -0.62, a1: 0.62, n: 8, r: SLIDE.tube + 0.012, mid: lean, u: 0.42 }), basic({ map: wt, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); film.renderOrder = 3; group.add(film);
  // the lamps: a ladder of them, three metres long, that leads up to the jet; ridden over they turn green
  ws.lights = SLIDE.lights.map((l) => {
    const parts = [];
    for (let j = 0; j < 9; j++) { const { P, R, U } = frameAt(pts, Math.max(0, l.s - 3 + j * 0.42)); for (let i = -3; i <= 3; i++) { const a = l.a + (i / 3) * SLIDE.reach, q = SLIDE.tube - 0.025, x = Math.sin(a) * q, y = -Math.cos(a) * q; parts.push(paint(new THREE.SphereGeometry(0.026 + j * 0.0016, 7, 5).toNonIndexed().translate(P.x + R.x * x + U.x * y, P.y + R.y * x + U.y * y, P.z + R.z * x + U.z * y), '#ffffff')); } }
    const m = meshOf(merged(parts), basic({ vertexColors: true, color: 0xffd21f })); m.renderOrder = 4; group.add(m); return m;
  });
  buildOutside(group, pts);
  buildHall(group, ws, pts);
  void run;
}

const waterslide = {
  setup(run) {
    run.ws = { stage: null, cast: null, countdown: 0, T: 0, fallT: -1, hit: null, seen: 0 };
    run.ws.hud = missionPanel(run, { points: false, stats: [{ id: 'v', label: msg('Speed', 'Tempo'), unit: 'km/h' }, { id: 'lights', label: msg('Lights', 'Lichter') }, { id: 'left', label: msg('to the pool', 'bis zum Becken'), unit: 'm' }], hidden: true });
    // in the tube: A / D, the stick or the gamepad lean (the game's steering, eased: cm.turnInput); the jump button goes
    const inTube = () => !!run.ws.stage;
    run.button('up', null);
    keyHints(run, [[['A', 'D'], 'lean into the bends'], [['←', '→'], 'or the arrows']], inTube, inTube);
  },
  leave(run) {
    const ws = run.ws;
    ws.stage?.dispose(); ws.stage = null;
    if (ws.cast) { ws.cast.gone = true; for (const f of ws.cast.people) { f.mesh.removeFromParent(); f.mesh.geometry.dispose(); f.mesh.material.dispose(); } ws.cast = null; }
  },
  reset(run) { waterslide.leave(run); run.state.rider = null; Object.assign(run.ws, { wet: false, countdown: 0, fallT: -1, hit: null, seen: 0 }); },
  teardown(run) { waterslide.leave(run); },
  update(run, ctx, dt, cm) {
    const ws = run.ws;
    if (!ws.stage && run.index >= 1 && live(run)) {
      ws.stage = new Stage(run, { x: run.def.start.x, z: run.def.start.z }, (g) => { buildSlide(run, g, ws); run.storage(g); }, { joystick: true });
      // two at the pool: the lifeguard, a friend
      ws.cast = new Cast(run, 2);
      ws.folk = [{ f: ws.cast.add({ model: 'm02', outfit: 'poolGuard', seed: 0.3 }), x: -6.3, z: 6.4 }, { f: ws.cast.add({ model: 'f04', outfit: 'own', seed: 0.6, female: true }), x: 1.6, z: 14.2 }];
      run.state.rider = null;
      ws.countdown = 2.4;
      run.hooks.actions?.notify(); // (the key bar: the tube's)
    }
    if (!ws.stage || !live(run)) return;
    ws.T += dt;
    if (run.phase !== 'running') return;
    if (ws.countdown > 0) { ws.countdown -= dt; if (ws.countdown <= 0) run.state.rider = { ...createRider(), landed: false }; return; }
    const r = run.state.rider;
    if (!r) return;
    if (r.done) { ws.fallT += dt; if (ws.hit !== null && ws.fallT - ws.hit > FALL) r.landed = true; return; }
    // (the walker waits: this is the frame's one driver, and the lean eases in like the game's steering, + left)
    const steer = cm.turnInput(dt);
    // (small steps: the bends are tight)
    for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.01)); i < n; i++) stepRider(r, steer, dt / n);
    if (r.next !== ws.seen) { ws.seen = r.next; const on = r.hits[r.next - 1]; ws.lights[r.next - 1]?.material.color.set(on ? 0x4dff9a : 0x8a3f38); if (on) blip(run, 'good'); }
    if (r.done) ws.fallT = 0;
  },
  /** Into the water: drops, rings of foam */
  splash(run, x, z, v) {
    const ws = run.ws;
    blip(run, 'splash');
    for (const d of ws.dropState) { const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 3.4; Object.assign(d, { x: x + Math.cos(a) * 0.35, y: 0.05, z: z + 0.5 + Math.sin(a) * 0.35, vx: Math.cos(a) * s, vy: 1.6 + Math.random() * 4.6, vz: Math.sin(a) * s + v * 0.35, s: 0.4 + Math.random() * 1.5 }); }
    ws.foam.forEach((m) => { m.visible = true; m.position.x = x; m.position.z = z + 0.4; });
  },
  after(run, ctx, dt) {
    const ws = run.ws, r = run.state.rider || createRider(), sliding = !!ws.stage && (run.phase === 'running' || run.phase === 'done');
    ws.hud.root.hidden = !sliding;
    if (!ws.stage) return;
    dt = Math.min(dt, 0.05);
    const L = ws.line;
    ws.flow.offset.x -= dt * 2.6 * 0.42; // (the water is a little slower than the rider)
    const wt = ws.water.material.map; wt.offset.x = 0.03 * Math.sin(ws.T * 0.7); wt.offset.y += dt * 0.02;
    const { P, T, R, U } = frameAt(L, clamp(r.s, 0, slideLength() - 0.02)), th = r.theta, rr = SLIDE.tube - 0.3;
    const off = R.clone().multiplyScalar(Math.sin(th) * rr).addScaledVector(U, -Math.cos(th) * rr), eye = P.clone().add(off).addScaledVector(U, 0.3);
    if (!r.done) {
      const ahead = frameAt(L, Math.min(slideLength() - 0.02, r.s + 5)).P.add(off.clone().multiplyScalar(0.6));
      if (r.s > slideLength() - 5) ahead.addScaledVector(T, r.s + 5 - slideLength());
      ws.stage.camera(ctx.camera, eye, ahead, off.clone().negate().normalize().lerp(UP, 0.35).normalize());
    } else {
      // out of the mouth in an arc, into the pool, up again: the hall lies ahead
      if (run.phase === 'done') ws.fallT += dt;
      const t = Math.max(0, ws.fallT), v = Math.min(r.v, 7), y0 = WATER + 0.12 + 0.02, fall = Math.sqrt((2 * (y0 - 0.1)) / 9.81), k = Math.min(t, fall), z = v * k * 0.8, after = t - fall;
      if (after >= 0 && ws.hit === null) { ws.hit = ws.fallT; waterslide.splash(run, 0, z, v); }
      const glide = after > 0 ? 1.5 * (1 - Math.exp(-after * 1.8)) : 0, y = after < 0 ? y0 - 4.905 * k * k : 0.1 - 0.04 * Math.sin(Math.min(1, after / 0.35) * Math.PI) + 0.62 * clamp((after - 0.3) / 0.9, 0, 1), look = clamp(after / 1.4, 0, 1);
      const from = ws.toWorld(0, y, z + glide), to = ws.toWorld(-1.4 * look, lerp(y - 0.55 + 0.5 * Math.min(1, t * 3), 1.15, look), z + glide + 5);
      ws.stage.camera(ctx.camera, from, to);
      if (after >= 0) ws.foam.forEach((m, i) => { const q = Math.max(0, after - i * 0.16), s = 0.35 + q * (2.6 - i * 0.5); m.scale.set(s, 1, s); m.material.opacity = 0.75 * Math.max(0, 1 - q / 1.9); });
    }
    if (ws.hit !== null) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(); let n = 0;
      for (const d of ws.dropState) { d.vy -= 9.81 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y > -0.05) ws.drops.setMatrixAt(n++, m.compose(p.set(d.x, d.y, d.z), q, s.setScalar(d.s))); }
      ws.drops.count = n; ws.drops.instanceMatrix.needsUpdate = true;
    }
    waterslide.folk(run, dt, ctx.camera, r);
    const s = slideAt(r.s), dev = (r.theta - thetaEq(r.v, s.curve)) * Math.sign(s.curve || 1), line = s.curve === 0 ? 'straight' : dev > SLIDE.rubFree ? 'too high: braking!' : dev < -SLIDE.joltFree ? 'too low: bumpy' : 'ideal line';
    ws.hud.update(dt, { stats: { v: { text: (r.v * 3.6).toFixed(0), tone: ws.countdown > 0 || r.done || line === 'straight' ? '' : line === 'ideal line' ? 'ok' : 'bad' }, lights: String(r.lit), left: String(Math.max(0, Math.round(slideLength() - r.s))) } });
    // (a word when it changes: the line one holds, the lights' jet)
    const say = ws.countdown > 0 ? null : r.done ? null : r.t - r.litT < 0.7 ? 'the jet pushes!' : line === 'too high: braking!' || line === 'too low: bumpy' ? line : null;
    ws.sayT = say === ws.said ? (ws.sayT || 0) + dt : 0; ws.said = say;
    if (ws.countdown > 0) hudSay(`${Math.ceil(ws.countdown)}`, 'gold', 0.5, { big: true });
    else if (say && (ws.sayT > 0.25 || say === 'the jet pushes!')) hudSay(say, say === 'the jet pushes!' ? 'ok' : 'bad', 0.4);
    else if (r.done && !ws.wet) { ws.wet = true; hudSay(`${tr('Splash!')} ${r.t.toFixed(1)} s ${tr('on the slide')}`, 'gold', 2.4); }
  },
  folk(run, dt, cam, r) {
    const ws = run.ws, o = ws.stage.origin, a = new THREE.Vector3(), b = new THREE.Vector3(), near = r.s > 100, ground = () => o.y + ws.floor;
    for (const [i, p] of ws.folk.entries()) {
      const { f } = p; f.shown = near;
      if (!near) continue;
      ws.toWorld(p.x, 0, p.z, a); ws.toWorld(0, 0, i ? 6 : 5, b);
      const x = o.x + a.x, z = o.z + a.z, yaw = Math.atan2(b.x - a.x, b.z - a.z);
      if (!p.set) { p.set = true; f.place(x, z, yaw, ground); }
      f.step(dt, x, z, yaw, ground);
      if (r.done && ws.fallT > 0.5 + i * 0.25) f.reach(1, waveTarget(a, f, ground(), ws.T), waveElbow(b, f), 1);
      f.look(dt, cam.position, 0.9);
      f.mesh.castShadow = false; const lit = f.mesh.material.userData.lit; if (lit) lit.value = 0.25;
    }
    ws.cast.flush();
  }
};
export const SLIDE_FEATURES = { waterslide };
