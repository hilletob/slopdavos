import * as THREE from 'three/webgpu';
import { box, cyl, glow, meshOf, paint, solid, textPlane } from './missions-gastro.js';
import { CHEESES, KAECH, RACLETTE, choose, counterPoints, createCounter, meltOf, press, stepCounter, swing } from './missions-data-raclette.js';
import { Counter, placeNode } from './mission-counter.js';
import { onScreen, rescueHud, styleOnce } from './missions-blaulicht.js';
import { chime, live, tone } from './police-kit.js';
import { ease } from './mission-people.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-raclette.js
// The runtime of the raclette counter (js/missions-data-raclette.js has the rules): the grill with its two glowing places, the
// three half wheels whose faces melt, bubble and brown, the knife and the plate in the player's hands, the guests across
// the counter (js/mission-counter.js). Built when one steps in, gone with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
const TOP = 0.93, LONG = 0.35, WIDE = 0.12, FACE = 1.12; // m: the table, a wheel's face, its height
const HOME = [-0.44, 0, 0.44], SLOT = [-0.25, 0.25], HOME_Z = -0.5, SLOT_Z = -0.78;
const ME = { x: 0, z: 0.16 }, EYE = 1.68;
const SPOTS = [-0.99, -0.33, 0.33, 0.99];
const _b = new THREE.Vector3(), _c = new THREE.Color(), _d = new THREE.Color(), _p = new THREE.Vector3();

// the face's colour by its melt: the pale cut, the gloss, gold, brown blisters, black
const MELT = [[0, 0xecd08a], [0.42, 0xefc255], [0.6, 0xe9a51f], [0.78, 0xc97516], [0.92, 0x8a4612], [1.05, 0x33200f], [1.25, 0x140d08]].map(([m, h]) => [m, new THREE.Color(h)]);
function meltColour(m, out) {
  for (let i = 1; i < MELT.length; i++) if (m <= MELT[i][0]) { const [a, ca] = MELT[i - 1], [b, cb] = MELT[i]; return out.copy(ca).lerp(cb, clamp((m - a) / (b - a), 0, 1)); }
  return out.copy(MELT[MELT.length - 1][1]);
}
const NX = 22, NZ = 8;
/** The melting face: a small grid whose heights and colours follow the melt */
function faceMesh(i) {
  const g = new THREE.PlaneGeometry(LONG - 0.012, WIDE - 0.012, NX, NZ).rotateX(-Math.PI / 2), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const m = meshOf(g, new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const spots = new Float32Array(n), phase = new Float32Array(n), base = g.attributes.position.array.slice();
  for (let k = 0; k < n; k++) { const x = Math.sin(k * 12.9898 + i * 7) * 43758.5453; spots[k] = x - Math.floor(x); phase[k] = spots[k] * 40; }
  return { m, spots, phase, base, was: -1 };
}
function paintFace(F, melt, cut, T, cheese) {
  const pos = F.m.geometry.attributes.position, col = F.m.geometry.attributes.color, P = pos.array, C = col.array;
  for (let k = 0; k < F.spots.length; k++) {
    const x = F.base[k * 3], z = F.base[k * 3 + 2], s = F.spots[k], edge = Math.max(0, z / (WIDE / 2) - 0.2) * Math.max(0, melt - 0.42), fresh = cut >= 0 && z < -WIDE / 2 + WIDE * cut * 1.02, m = fresh ? RACLETTE.fresh : melt;
    // (it runs over the front edge, bubbles rise and sink, brown ones stay)
    const bub = m > 0.5 ? Math.max(0, Math.sin(T * (2 + s * 3) + F.phase[k]) - 0.55) * (m - 0.45) * 0.012 : 0;
    P[k * 3] = x; P[k * 3 + 1] = (fresh ? -0.006 : 0.004 * Math.min(1, m * 1.6)) + bub - edge * edge * 0.09 * (0.6 + s); P[k * 3 + 2] = z + edge * 0.02;
    meltColour(clamp(m + (s - 0.5) * 0.17 * clamp((m - 0.45) * 2.4, 0, 1), 0, 1.25), _c);
    if (cheese === 1 && s > 0.8 && m < 1) _c.lerp(_d.setHex(0x2d2c20), 0.7); else if (cheese === 2) _c.lerp(_d.setHex(0xc07a34), 0.16);
    const shine = 1 + bub * 26 + (m > 0.45 && m < 0.95 ? 0.07 * Math.sin(x * 40 + T * 1.3 + s * 3) : 0);
    C[k * 3] = Math.min(1, _c.r * shine); C[k * 3 + 1] = Math.min(1, _c.g * shine); C[k * 3 + 2] = Math.min(1, _c.b * shine);
  }
  pos.needsUpdate = col.needsUpdate = true;
}
/** A half wheel lying in its cradle, the cut face up; `rind`: the crust that comes to stand round the face */
function buildWheel(i) {
  const g = new THREE.Group(), rind = [0xc98a3c, 0x9c6b34, 0x7d4521][i], R = LONG / 2;
  const half = new THREE.CylinderGeometry(R, R, WIDE, 26, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI);
  const side = (z) => { const s = new THREE.CircleGeometry(R - 0.004, 26, Math.PI, Math.PI); if (z < 0) s.rotateY(Math.PI); s.translate(0, 0, z); return paint(s, rind); };
  g.add(solid([paint(half, rind), side(WIDE / 2 + 0.0005), side(-WIDE / 2 - 0.0005),
    // the cradle: two arms, a foot, the handle towards the player
    box(0.024, 0.19, WIDE + 0.03, -R - 0.014, -0.085, 0, 0x6d747c), box(0.024, 0.19, WIDE + 0.03, R + 0.014, -0.085, 0, 0x6d747c), box(LONG + 0.05, 0.016, 0.05, 0, -0.182, 0, 0x4e555c), cyl(0.014, 0.014, 0.12, R + 0.014, -0.03, WIDE / 2 + 0.06, 0x1d1f23, 10)]));
  const F = faceMesh(i); F.m.position.y = 0.002; g.add(F.m);
  const crust = solid([box(LONG, 0.03, 0.007, 0, 0.012, WIDE / 2 - 0.002, 0xb9742c), box(LONG, 0.03, 0.007, 0, 0.012, -WIDE / 2 + 0.002, 0xb9742c), box(0.007, 0.03, WIDE, R - 0.002, 0.012, 0, 0xb9742c), box(0.007, 0.03, WIDE, -R + 0.002, 0.012, 0, 0xb9742c)]);
  g.add(crust);
  return { g, F, crust, x: HOME[i], z: HOME_Z, tilt: 0 };
}
function buildPlate() {
  const g = new THREE.Group();
  g.add(solid([cyl(0.115, 0.07, 0.014, 0, 0.007, 0, 0xf4f2ec, 26), cyl(0.09, 0.09, 0.004, 0, 0.0145, 0, 0xffffff, 24),
    ...[[-0.062, 0.03], [-0.045, -0.03]].map(([x, z]) => { const s = new THREE.SphereGeometry(0.024, 10, 8); s.scale(1.15, 0.85, 1); s.translate(x, 0.034, z); return paint(s, 0xe3c579); }),
    paint(new THREE.CapsuleGeometry(0.01, 0.04, 3, 7).rotateX(1.57).translate(-0.07, 0.026, -0.0), 0x5d7a2e)]));
  const cheese = meshOf(new THREE.SphereGeometry(0.058, 16, 8).scale(1.1, 0.24, 0.9), new THREE.MeshBasicNodeMaterial({ color: 0xf6c33d }));
  cheese.position.set(0.022, 0.018, 0); g.add(cheese); g.cheese = cheese; g.visible = false;
  return g;
}
function buildShop(group, P) {
  const W = 5.6, D = 5.2, H = 2.85, back = -3.3, wood = 0x7b5230, dark = 0x3d2817, parts = [
    box(W, 0.1, D, 0, -0.05, -0.8, 0x8f7a62), box(W, H, 0.1, 0, H / 2, back - 0.05, 0xe5dac3), box(0.1, H, D, -W / 2 - 0.05, H / 2, -0.8, 0xdccfb4), box(0.1, H, D, W / 2 + 0.05, H / 2, -0.8, 0xdccfb4), box(W, 0.1, D, 0, H + 0.05, -0.8, 0xefe7d6),
    ...[-2, -0.7, 0.6, 1.9].map((x) => box(0.14, 0.14, D, x, H - 0.07, -0.8, 0x8a5f38)),
    // the work table, the counter the guests stand at
    box(2.9, 0.05, 0.86, 0, TOP - 0.025, -0.52, 0xb9bec4), box(2.8, TOP - 0.06, 0.7, 0, (TOP - 0.06) / 2, -0.55, 0x5d3f27), box(3.1, 0.045, 0.3, 0, 1.06, -1.16, wood), box(3.0, 0.14, 0.05, 0, 0.97, -1.03, dark), box(3.0, 1.0, 0.05, 0, 0.52, -1.27, dark),
    // the grill: two posts, the rail over the back, the hood behind the glowing bars
    ...[-0.62, 0.62].map((x) => box(0.035, 0.42, 0.035, x, TOP + 0.21, SLOT_Z - 0.13, 0x2b2f34)), box(1.28, 0.03, 0.05, 0, TOP + 0.42, SLOT_Z - 0.13, 0x2b2f34),
    ...SLOT.flatMap((x) => [box(0.43, 0.012, 0.07, x, FACE + 0.165, SLOT_Z - 0.05, 0x3a3f45), box(0.014, 0.012, 0.13, x - 0.19, FACE + 0.17, SLOT_Z - 0.1, 0x2b2f34), box(0.014, 0.012, 0.13, x + 0.19, FACE + 0.17, SLOT_Z - 0.1, 0x2b2f34)]),
    // a pan of potatoes, the jar of gherkins, a stack of plates
    cyl(0.13, 0.115, 0.11, 0.98, TOP + 0.055, -0.42, 0x33373c, 20), ...Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, r = i < 4 ? 0.035 : 0.085, s = new THREE.SphereGeometry(0.031, 8, 6); s.scale(1.2, 0.85, 1); s.translate(0.98 + Math.cos(a) * r, TOP + 0.115 + (i < 4 ? 0.016 : 0), -0.42 + Math.sin(a) * r); return paint(s, i % 3 ? 0xe0c176 : 0xcfa95c); }),
    cyl(0.05, 0.05, 0.13, 0.98, TOP + 0.065, -0.74, 0x8aa05a, 14), cyl(0.052, 0.052, 0.018, 0.98, TOP + 0.14, -0.74, 0xd8b23a, 14), ...Array.from({ length: 7 }, (_, i) => cyl(0.115, 0.075, 0.012, -1.0, TOP + 0.006 + i * 0.013, -0.42, i % 2 ? 0xf4f2ec : 0xe6e2d8, 22))
  ];
  // the shop behind the guests: shelves full of wheels, a cool counter's light, the door to the street
  for (const [x, w] of [[-1.75, 1.75], [0.35, 2.0]]) for (const [j, y] of [0.55, 1.05, 1.55, 2.05].entries()) {
    parts.push(box(w, 0.035, 0.34, x, y, back + 0.2, wood));
    for (let i = 0; i < Math.floor(w / 0.29); i++) { const r = 0.1 + ((i * 7 + j * 3) % 4) * 0.009, h = 0.07 + ((i + j) % 3) * 0.02, px = x - w / 2 + 0.17 + i * 0.29, c = [0xd9a441, 0xe6c573, 0xb9773a, 0xeed9a0, 0x8d5c2f][(i * 3 + j * 2) % 5]; for (let s = 0; s < 1 + ((i + j) % 2); s++) parts.push(cyl(r, r, h, px, y + 0.02 + h / 2 + s * (h + 0.004), back + 0.2, c, 18)); }
  }
  for (const x of [-2.66, -0.85, -0.68, 1.37]) parts.push(box(0.035, 1.9, 0.34, x, 1.3, back + 0.2, dark));
  parts.push(box(0.98, 2.1, 0.06, 2.05, 1.05, back + 0.02, 0x2a3f52), box(0.06, 2.16, 0.09, 1.55, 1.08, back + 0.03, dark), box(0.06, 2.16, 0.09, 2.55, 1.08, back + 0.03, dark), box(1.06, 0.07, 0.09, 2.05, 2.15, back + 0.03, dark));
  group.add(solid(parts));
  const sign = textPlane('GOURMET KÄCH', 1.9, 0.26, { bg: '#5b1f1c', fg: '#f4e4bf', font: '800 58px Georgia, serif' }); sign.position.set(-0.4, 2.42, back + 0.03); group.add(sign);
  for (const x of [-1.3, 0, 1.3]) { const cord = solid([box(0.01, 0.7, 0.01, x, H - 0.35, -1.75, 0x1d1d1d), cyl(0.05, 0.13, 0.11, x, H - 0.75, -1.75, 0x7a2a22, 18)]); group.add(cord); const h = glow(0.9, 0.9, 0xffc98a, 0.34); h.position.set(x, H - 0.82, -1.74); group.add(h); }
  // the bars that glow, their light on the faces
  P.bars = SLOT.map((x) => { const m = meshOf(new THREE.CylinderGeometry(0.009, 0.009, 0.37, 10).rotateZ(Math.PI / 2).translate(x, FACE + 0.148, SLOT_Z - 0.03), new THREE.MeshBasicNodeMaterial({ color: 0xff7a2a })); const h = glow(0.62, 0.36, 0xff6a1e, 0.5); h.position.set(x, FACE + 0.1, SLOT_Z + 0.03); group.add(m, h); return { m, h }; });
  P.wheels = CHEESES.map((_c1, i) => { const w = buildWheel(i); group.add(w.g); return w; });
  P.knife = new THREE.Group(); P.knife.add(solid([box(0.17, 0.05, 0.0035, 0, 0.012, 0, 0xdfe5ea), box(0.17, 0.006, 0.005, 0, -0.012, 0, 0xffffff), cyl(0.013, 0.011, 0.11, 0.13, 0.024, 0, 0x5a3620, 10).rotateZ(0)])); group.add(P.knife);
  P.plate = buildPlate(); P.plates = Array.from({ length: 7 }, buildPlate); group.add(P.plate, ...P.plates);
  P.sheet = meshOf(new THREE.PlaneGeometry(0.15, 1, 6, 1).translate(0, -0.5, 0), new THREE.MeshBasicNodeMaterial({ color: 0xf6c33d, side: THREE.DoubleSide })); P.sheet.visible = false; group.add(P.sheet);
  P.smoke = [0, 1, 2].map(() => { const h = glow(0.4, 0.5, 0x8d8a86, 0); group.add(h); return h; });
}

const CSS = `
.rcl-g { position: absolute; left: 0; top: 0; width: 132px; padding: 6px 8px 8px; border-radius: 12px; background: rgba(14, 15, 20, 0.76); color: #fff; font: 700 13px/1.1 system-ui, sans-serif; pointer-events: none; box-sizing: border-box; border: 2px solid transparent; will-change: transform; }
.rcl-g[hidden], .rcl-k[hidden] { display: none; } .rcl-g.is-at { border-color: #ffd45e; background: rgba(38, 30, 12, 0.88); }
.rcl-g > div { display: flex; align-items: center; gap: 6px; } .rcl-g kbd { font: 800 11px/16px system-ui, sans-serif; width: 16px; height: 16px; border-radius: 4px; text-align: center; background: rgba(255, 255, 255, 0.2); } .rcl-g u { width: 10px; height: 10px; border-radius: 50%; box-shadow: 0 0 0 1.5px #fff; } .rcl-g small { margin-left: auto; font-size: 11px; color: #ffd45e; letter-spacing: 1px; }
.rcl-b { position: relative; height: 13px; margin-top: 6px; border-radius: 7px; background: rgba(255, 255, 255, 0.16); overflow: hidden; } .rcl-b > i { position: absolute; top: 0; bottom: 0; } .rcl-b > i.s { background: #f2c02e; } .rcl-b > i.c { background: #b9661d; } .rcl-b > i.x { background: #2a1713; right: 0; }
.rcl-b > b { position: absolute; top: -1px; bottom: -1px; left: 0; width: 4px; margin-left: -2px; background: #fff; box-shadow: 0 0 5px #fff; }
.rcl-g.is-hot { animation: rcl-hot 0.3s infinite alternate; } @keyframes rcl-hot { to { border-color: #ff5a3c; } }
.rcl-k { position: absolute; left: 0; top: 0; width: 210px; height: 20px; border-radius: 10px; background: rgba(12, 13, 18, 0.8); box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.35); overflow: hidden; } .rcl-k > i { position: absolute; top: 0; bottom: 0; background: #35b46a; } .rcl-k > b { position: absolute; top: 0; bottom: 0; width: 5px; margin-left: -2px; background: #fff; box-shadow: 0 0 6px #fff; }
@media (max-width: 900px), (max-height: 520px) { .rcl-g { width: 98px; padding: 4px 6px 6px; font-size: 11px; } .rcl-b { height: 10px; margin-top: 4px; } .rcl-g kbd { display: none; } .rcl-k { width: 150px; height: 16px; } }
`;
const pct = (v) => `${((100 * v) / RACLETTE.burnt / 1.06).toFixed(1)}%`;

const raclette = {
  setup(run) {
    styleOnce('raclette-css', CSS);
    const w = run.rcl = { on: null, key: {}, hold: false, T: 0, fly: [] };
    w.hud = rescueHud(run, [{ id: 'time', label: 'Service', colour: '#ffb627' }]);
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') w.key.Space = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key = {}; w.hold = false; });
    // a wheel under the finger: a tap chooses it or swings it, held down the knife goes
    const box0 = document.getElementById('canvas-container');
    run.listen(box0, 'pointerdown', (e) => { if (!w.on || e.button || !live(run)) return; const i = raclette.under(run, e.clientX, e.clientY); if (i < 0) return; w.tap = { i, t: w.T, was: run.state.game.at }; choose(run.state.game, i); });
    run.listen(window, 'pointerup', () => { if (w.tap && w.on && w.T - w.tap.t < 0.2 && w.tap.was === w.tap.i) swing(run.state.game, w.tap.i); w.tap = null; w.hold = false; });
  },
  reset(run) { const w = run.rcl; w.on?.dispose(); w.on = null; w.key = {}; w.hold = false; w.tap = null; w.fly = []; w.hud.root.hidden = true; w.hud.clear(); for (const o of w.off || []) o?.(); w.off = null; if (run.state) run.state.game = null; },
  teardown(run) { run.rcl.on?.dispose(); run.rcl.on = null; },
  ownControls: (run) => !!run.rcl?.on,
  /** Which wheel is meant by a point of the picture */
  under(run, x, y) {
    const w = run.rcl, cam = run.hooks.cameraSystem.camera; let best = -1, at = Math.max(70, innerWidth * 0.09);
    for (const [i, q] of w.P.wheels.entries()) { w.on.at(q.x, FACE - 0.06, q.z, _p); if (!onScreen(_p, cam, 1.2)) continue; const d = Math.hypot((_p.x * 0.5 + 0.5) * innerWidth - x, ((0.5 - _p.y * 0.5) * innerHeight - y) * 0.7); if (d < at) { at = d; best = i; } }
    return best;
  },
  key(run, e) {
    const w = run.rcl, g = run.state?.game;
    if (!w.on || run.phase === 'intro') return;
    const c = e.code, n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[c];
    if (n === undefined && !['Space', 'KeyA', 'KeyD', 'KeyS', 'KeyW', 'KeyE', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Enter'].includes(c)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (c === 'Space') { if (!e.repeat) w.press = true; w.key.Space = true; return; }
    if (e.repeat || !live(run)) return;
    if (n !== undefined) choose(g, n); else if (c === 'KeyA' || c === 'ArrowLeft') choose(g, Math.max(0, g.at - 1)); else if (c === 'KeyD' || c === 'ArrowRight') choose(g, Math.min(2, g.at + 1)); else swing(g);
  },
  enter(run) {
    const w = run.rcl, P = w.P = {};
    w.on = new Counter(run, { door: KAECH.door, me: ME, pool: 8, outfit: 'cheesemonger', build: (g) => buildShop(g, P), spot: (i) => ({ x: SPOTS[i], z: -1.62, yaw: Math.atan2(-SPOTS[i] * 0.5, 1.7) }), ways: { in: { x: 2.05, z: -2.75, yaw: -0.8 }, out: { x: 3.3, z: -2.7 } } });
    const g = run.state.game = createCounter((Math.random() * 1e6) | 0);
    w.gauges = CHEESES.map((c, i) => {
      const n = el('div', 'rcl-g'), top = el('div'), key = el('kbd', null, String(i + 1)), dot = el('u'), name = el('span', null, t(c.name)), crust = el('small'), bar = el('div', 'rcl-b'), s = el('i', 's'), k = el('i', 'c'), x = el('i', 'x'), at = el('b');
      dot.style.background = c.colour; s.style.left = pct(RACLETTE.soft[0]); s.style.width = pct(RACLETTE.soft[1] - RACLETTE.soft[0]); k.style.left = pct(RACLETTE.crisp[0]); k.style.width = pct(RACLETTE.crisp[1] - RACLETTE.crisp[0]); x.style.left = pct(RACLETTE.burnt);
      top.append(key, dot, name, crust); bar.append(s, k, x, at); n.append(top, bar); w.on.layer.append(n);
      return { n, at, crust, name, memo: {}, dots: -1 };
    });
    const kn = w.kn = { n: el('div', 'rcl-k'), i: el('i'), b: el('b'), memo: {} };
    kn.i.style.left = `${RACLETTE.portion[0] * 100}%`; kn.i.style.width = `${(RACLETTE.portion[1] - RACLETTE.portion[0]) * 100}%`; kn.n.append(kn.i, kn.b); kn.n.hidden = true; w.on.layer.append(kn.n);
    w.off = [run.button('up', null), run.button('use', null), run.actions([
      { id: 'r-knife', kind: 'hold', primary: true, label: 'Scrape the cheese', touchLabel: 'Knife', icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: (on) => { if (on) w.press = true; w.hold = on; } },
      { id: 'r-swing', primary: true, label: () => (g.wheels[g.at].slot >= 0 ? 'Off the grill' : 'Under the grill'), touchLabel: 'Grill', glyph: '♨', keys: ['KeyS'], kbd: ['S'], keyboard: false, pad: 'b', run: () => { swing(g); } },
      { id: 'r-right', primary: true, label: 'Next wheel', touchLabel: 'Right', glyph: '▶', keys: ['KeyD'], kbd: ['D'], keyboard: false, pad: 'right', run: () => { choose(g, Math.min(2, g.at + 1)); } },
      { id: 'r-left', primary: true, label: 'Wheel before', touchLabel: 'Left', glyph: '◀', keys: ['KeyA'], kbd: ['A'], keyboard: false, pad: 'left', run: () => { choose(g, Math.max(0, g.at - 1)); } }
    ], { replace: true })];
    run.vehiclePanel({ mode: 'person', label: 'At the counter', speed: false, camera: false });
    w.hud.root.hidden = false;
    run.hooks.actions?.notify();
  },
  update(run, ctx, dt) {
    const w = run.rcl;
    if (!w.on && run.index >= 1 && live(run)) raclette.enter(run);
    const g = run.state?.game;
    if (!w.on || !g || run.phase !== 'running') return;
    w.T += dt;
    if (w.tap && w.T - w.tap.t >= 0.2 && !w.hold && !g.knife) { w.press = true; w.hold = true; }
    if (w.press) { w.press = false; press(g); }
    stepCounter(g, Math.min(dt, 0.1), !!(w.key.Space || w.hold));
    for (const e of g.events) raclette.event(run, e);
    g.events.length = 0;
  },
  event(run, e) {
    const w = run.rcl, g = run.state.game, H = w.hud, who = e.id ? g.guests.find((q) => q.id === e.id) : null;
    if (e.kind === 'plate') {
      const p = w.P.plates.find((m) => !m.visible) || w.P.plates[0];
      p.visible = true; p.cheese.material.color.copy(w.P.plate.cheese.material.color); p.cheese.scale.copy(w.P.plate.cheese.scale);
      w.fly.push({ p, q: who, t: 0, from: w.P.plate.position.clone() });
      const small = e.portion === 'small' ? 'A small one, but good' : e.portion === 'big' ? 'That is a lot!' : null;
      w.on.say(who, !e.r ? (e.want === 'crisp' ? 'I wanted it crisp …' : 'I wanted it soft …') : small || (e.r === 2 ? ['Mmh, perfect!', 'Exactly right!', 'Oh, how good that smells!'][e.id % 3] : ['Merci!', 'Thank you!'][e.id % 2]), !e.r ? 'is-bad' : 'is-good', 1.6);
      H.flash(e.r === 2 && e.portion === 'green' ? msg('Perfect +{n}', 'Perfekt +{n}', { n: e.got }) : msg('+{n}', '+{n}', { n: e.got }), !e.r ? '' : e.r === 2 ? 'is-gold' : 'is-good', 1);
      if (e.r) tone(run, e.r === 2 ? [[784, 0, 0.08], [1175, 0.07, 0.16]] : [[660, 0, 0.12]], { level: 0.07 }); else tone(run, [[262, 0, 0.16]], { level: 0.06 });
    } else if (e.kind === 'together') { H.flash(msg('All {n} together: +{p}', 'Alle {n} zusammen: +{p}', { n: e.size, p: e.got }), 'is-gold', 1.7); tone(run, [[784, 0.1, 0.08], [988, 0.18, 0.08], [1319, 0.26, 0.22]], { level: 0.08 }); }
    else if (e.kind === 'crust') { H.flash(msg('The crust! +{n}, and everybody waits gladly', 'Die Kruste! +{n}, und alle warten gern', { n: e.got }), 'is-gold', 2.2); tone(run, [[523, 0, 0.09], [659, 0.08, 0.09], [784, 0.16, 0.09], [1047, 0.24, 0.3]], { level: 0.08 }); }
    else if (e.kind === 'left') { H.flash(msg('Gone hungry −{n}', 'Hungrig gegangen −{n}', { n: e.n }), 'is-bad', 1.5); w.on.say(who, 'I cannot wait any longer', 'is-bad', 2); chime(run, false); }
    else if (e.kind === 'waste') { H.flash(msg('Burnt: into the bin −{n}', 'Verbrannt: in den Abfall −{n}', { n: e.n }), 'is-bad', 1.6); chime(run, false); }
    else if (e.kind === 'burning') { H.flash('It burns! Off with it', 'is-bad', 1.4); tone(run, [[196, 0, 0.25]], { type: 'sawtooth', level: 0.04 }); }
    else if (e.kind === 'spare') H.flash('Nobody waits for this one: it is yours', '', 1.6);
    else if (e.kind === 'cold') H.flash('Not melted yet', '', 0.9);
    else if (e.kind === 'full') { H.flash('Only two fit under the grill', '', 1.2); tone(run, [[220, 0, 0.1]], { level: 0.05 }); }
    else if (e.kind === 'in' || e.kind === 'out') { tone(run, [[e.kind === 'in' ? 320 : 260, 0, 0.05]], { type: 'square', level: 0.02 }); run.hooks.actions?.notify(); }
    else if (e.kind === 'choose') run.hooks.actions?.notify();
    else if (e.kind === 'knife') tone(run, [[1500, 0, 0.5, 900]], { type: 'sawtooth', level: 0.008 });
    else if (e.kind === 'order') tone(run, [[523, 0, 0.06]], { level: 0.04 });
    else if (e.kind === 'closed') H.flash('The grill goes off', 'is-good', 2);
  },
  after(run, ctx, dt) {
    const w = run.rcl, g = run.state?.game;
    if (!live(run)) w.hud.root.hidden = true;
    if (!w.on || !g || run.phase === 'aborted') return;
    dt = Math.min(dt, 0.05);
    const P = w.P, C = w.on, cam = ctx.camera, wide = innerWidth / innerHeight, at = P.wheels[g.at], T = w.T;
    // the camera: the player's eyes, leaning a little to the wheel at hand
    w.lean = lerp(w.lean || 0, at.x * 0.16, 1 - Math.exp(-dt * 5));
    const off = wide < 1 ? 0.5 : 0;
    C.high = innerHeight < 480 ? 1.0 : 1.3; // (a short screen: the orders at the counter's edge, below the panels)
    C.camera(cam, { x: w.lean, y: EYE + off * 0.2, z: ME.z - 0.05 + off }, { x: w.lean * 0.7, y: 1.18, z: -1.0 }, wide < 1 ? 74 : 63);
    // the wheels: home, or in their place under the grill; the one at the knife is tilted towards the player
    for (const [i, q] of g.wheels.entries()) {
      const m = P.wheels[i], cut = g.knife?.i === i, tx = q.slot >= 0 && !cut ? SLOT[q.slot] : HOME[i], tz = q.slot >= 0 && !cut ? SLOT_Z : cut ? HOME_Z - 0.02 : HOME_Z, k = 1 - Math.exp(-dt * (cut ? 14 : 8));
      m.x = lerp(m.x, tx, k); m.z = lerp(m.z, tz, k); m.tilt = lerp(m.tilt, cut ? 0.95 : 0, 1 - Math.exp(-dt * 13));
      m.g.position.set(m.x, FACE + (cut ? 0.02 : 0), m.z); m.g.rotation.x = m.tilt;
      paintFace(m.F, q.melt, cut ? g.knife.s : -1, T + i * 3, i);
      m.crust.scale.y = 0.25 + Math.min(1, q.plates / RACLETTE.crust) * 1.1; m.crust.visible = q.plates > 0;
      const G = w.gauges[i], kind = meltOf(q.melt);
      placeNode(G.n, C.at(m.x, FACE - 0.05, m.z + WIDE / 2, _p), cam, G.memo, { dy: 4 });
      G.at.style.left = pct(Math.min(q.melt, RACLETTE.burnt * 1.05));
      G.n.classList.toggle('is-at', g.at === i); G.n.classList.toggle('is-hot', kind === 'dark' || kind === 'burnt');
      if (G.dots !== q.plates) { G.dots = q.plates; G.crust.textContent = q.plates >= RACLETTE.crust ? t('Crust!') : '•'.repeat(q.plates); }
      const s = P.smoke[i]; s.material.opacity = clamp((q.melt - 0.9) * 1.6, 0, 0.5); s.visible = s.material.opacity > 0.01; s.position.set(m.x + 0.02 * Math.sin(T * 2 + i), FACE + 0.26, m.z); s.quaternion.copy(cam.quaternion);
    }
    for (const [i, b] of P.bars.entries()) { const on = g.wheels.some((q) => q.slot === i && g.knife?.i !== q.i), k = b.k = lerp(b.k ?? 0, on ? 1 : 0.45, 1 - Math.exp(-dt * 4)); b.h.material.opacity = 0.5 * k * (0.93 + 0.07 * Math.sin(T * 9 + i)); b.h.quaternion.copy(cam.quaternion); }
    raclette.hands(run, dt, cam);
    // the plates on their way to the guests, then in their hands
    for (const f of w.fly) {
      f.t += dt;
      const p = C.of(f.q), k = ease(f.t / 0.5), s = C.spot(f.q.place), G = p?.f, yaw = G?.yaw ?? s.yaw, gx = (G ? G.x - C.o.x : s.x) + Math.sin(yaw) * 0.34, gz = (G ? G.z - C.o.z : s.z) + Math.cos(yaw) * 0.34;
      f.p.position.set(lerp(f.from.x, gx, k), lerp(f.from.y, 1.16, k) + Math.sin(k * Math.PI) * 0.16, lerp(f.from.z, gz, k));
      if (!p || f.q.state === 'gone') { f.p.visible = false; f.out = true; }
    }
    w.fly = w.fly.filter((f) => !f.out);
    C.guests(dt, cam, g.guests, {
      patience: RACLETTE.patience,
      order: (q) => ({ sign: '', colour: CHEESES[q.cheese].colour, text: CHEESES[q.cheese].name, small: q.want === 'crisp' ? 'crisp' : 'soft' }),
      hold: (q) => { const f = w.fly.find((o) => o.q === q); return f && f.t > 0.25 ? C.at(f.p.position.x, f.p.position.y + 0.01, f.p.position.z, _b) : null; }
    });
    w.hud.update(dt, { points: counterPoints(g), mult: Math.min(5, 1 + Math.floor(g.streak.level)), rows: { time: { f: 1 - g.t / RACLETTE.length, text: '' } } });
  },
  /** The knife in the right hand, the plate in the left: at rest over the table, or at work on the face */
  hands(run, dt, cam) {
    const w = run.rcl, g = run.state.game, P = w.P, k = g.knife, m = P.wheels[k ? k.i : g.at];
    P.plate.visible = !!k; P.sheet.visible = !!k && k.s > 0.05;
    let l, r;
    if (k) {
      // down the tilted face, from its far edge to the near one
      const s = k.s, a = m.tilt, along = lerp(-WIDE / 2, WIDE / 2, s), ky = FACE + 0.02 - Math.sin(a) * along + Math.cos(a) * 0.012, kz = m.z + Math.cos(a) * along + Math.sin(a) * 0.012, low = FACE - 0.115, pz = m.z + 0.175;
      P.knife.position.set(m.x, ky, kz); P.knife.rotation.set(a - 1.15, 0, 0);
      P.plate.position.set(m.x - 0.01, low, pz); P.plate.rotation.set(0, 0, 0);
      const amount = 0.35 + s * 0.85;
      P.plate.cheese.scale.set(amount, 0.5 + s * 0.9, amount); meltColour(k.melt, P.plate.cheese.material.color); P.plate.cheese.visible = s > 0.08;
      P.sheet.material.color.copy(P.plate.cheese.material.color).multiplyScalar(0.96);
      P.sheet.position.set(m.x, ky - 0.012, kz + 0.006); P.sheet.scale.set(0.95 - 0.2 * s, Math.max(0.01, ky - low - 0.03), 1); P.sheet.rotation.x = -0.25;
      r = [m.x + 0.155, ky + 0.02, kz + 0.02]; l = [m.x - 0.115, low + 0.004, pz + 0.05];
      placeNode(w.kn.n, w.on.at(m.x, FACE + 0.13, m.z, _p), cam, w.kn.memo, { dy: -30 });
      w.kn.b.style.left = `${(s * 100).toFixed(1)}%`;
    } else {
      w.kn.n.hidden = true;
      const x = m.x + 0.24, y = FACE + 0.02 + 0.006 * Math.sin(w.T * 1.7);
      P.knife.position.set(x - 0.13, y, HOME_Z + 0.24); P.knife.rotation.set(-0.5, 0.35, 0.1);
      r = [x + 0.0, y + 0.01, HOME_Z + 0.27]; l = [m.x - 0.3, TOP + 0.03, HOME_Z + 0.2];
    }
    w.on.body1(dt, l, r, { x: m.x * 0.5 });
  }
};
export const RACLETTE_FEATURES = { raclette };
