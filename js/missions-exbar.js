import * as THREE from 'three/webgpu';
import { box, cyl, glow, meshOf, paint, solid, textPlane } from './missions-gastro.js';
import { DRINKS, EXBAR, barPoints, barPress, chooseDrink, chooseSide, createBar, distOf, pushAt, pushFor, stepBar } from './missions-data-exbar.js';
import { Counter, placeNode } from './mission-counter.js';
import { rescueHud, styleOnce } from './missions-blaulicht.js';
import { chime, live, tone } from './police-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { msg } from './messages.js';
import { el } from './dom.js';

// js/missions-exbar.js
// The runtime of the night behind the bar of the Ex Bar (js/missions-data-exbar.js has the rules): the long counter running
// away from the player, the bottles at hand, the glass that fills, burns and slides, the guests along both sides
// (js/mission-counter.js) with their coasters in the colour of what they want. Built when one steps in, gone with the run.

const lerp = (a, b, k) => a + (b - a) * k;
const TOP = 1.06, Z0 = -0.3, LANE = 0.2, ME = { x: 0, z: 0.16 }, EYE = 1.7, REST = EXBAR.start;
const zOf = (d) => Z0 - d;
const BOTTLES = [0.38, 0.51, 0.64], BOTTLE_Z = -0.36;
const _p = new THREE.Vector3(), _b = new THREE.Vector3();

const basic = (color, o = {}) => new THREE.MeshBasicNodeMaterial({ color, ...o });
/** A shot glass: its foot, the drink in it, the flame over it */
function buildGlass() {
  const g = new THREE.Group();
  g.add(solid([cyl(0.024, 0.021, 0.014, 0, 0.007, 0, 0xcfe0ea, 14)]));
  const wall = meshOf(new THREE.CylinderGeometry(0.03, 0.022, 0.07, 16, 1, true).translate(0, 0.045, 0), basic(0xdcecf5, { transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
  const rim = meshOf(new THREE.TorusGeometry(0.03, 0.0018, 5, 20).rotateX(Math.PI / 2).translate(0, 0.08, 0), basic(0xffffff));
  const drink = meshOf(new THREE.CylinderGeometry(0.0285, 0.0215, 0.06, 14).translate(0, 0.03, 0), basic(0xe0452f));
  drink.position.y = 0.014;
  const flame = new THREE.Group(), outer = meshOf(new THREE.ConeGeometry(0.022, 0.1, 10, 1, true).translate(0, 0.05, 0), basic(0x3d7cff, { transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide })), inner = meshOf(new THREE.ConeGeometry(0.013, 0.075, 8).translate(0, 0.036, 0), basic(0xffb545)), halo = glow(0.34, 0.34, 0x6f9cff, 0.5);
  halo.position.y = 0.06; flame.add(outer, inner, halo); flame.position.y = 0.08;
  g.add(drink, wall, rim, flame); g.visible = false;
  return Object.assign(g, { drink, flame, halo });
}
function showGlass(g, { colour, fill = 0, burn = -1, T = 0, cam }) {
  g.drink.visible = fill > 0.02; g.drink.scale.y = Math.max(0.02, fill); g.drink.material.color.set(colour);
  g.flame.visible = burn >= 0;
  if (burn >= 0) { const k = (1.25 - 0.8 * Math.min(1, burn / EXBAR.burn)) * (0.93 + 0.1 * Math.sin(T * 23) + 0.05 * Math.sin(T * 41)); g.flame.scale.set(0.8 + 0.25 * k, k, 0.8 + 0.25 * k); g.flame.rotation.y = T * 3; g.halo.quaternion.copy(g.flame.quaternion).invert().multiply(cam.quaternion); g.halo.material.opacity = 0.5 * k; }
}
function buildRoom(group, P) {
  const W = 5.4, back = -8.2, front = 1.5, H = 2.9, mid = (back + front) / 2, D = front - back, end = zOf(EXBAR.end), wall = 0x1f2b4c, wood = 0x3a2418, top = 0x6d4228, parts = [
    box(W, 0.1, D, 0, -0.05, mid, 0x2a1d17), box(W, H, 0.1, 0, H / 2, back - 0.05, 0x182240), box(0.1, H, D, -W / 2 - 0.05, H / 2, mid, wall), box(0.1, H, D, W / 2 + 0.05, H / 2, mid, wall), box(W, 0.1, D, 0, H + 0.05, mid, 0x0d1120),
    ...[-1.2, -3.2, -5.2, -7.2].map((z) => box(W, 0.14, 0.16, 0, H - 0.07, z, 0x2b1b12)),
    // the counter: the head the player works at, the long arm with its brass rail
    box(2.1, 0.05, 0.46, 0, TOP - 0.026, -0.25, top), box(2.0, TOP - 0.06, 0.36, 0, (TOP - 0.06) / 2, -0.27, wood),
    box(0.94, 0.05, -end - 0.4, 0, TOP - 0.025, (end - 0.4) / 2, top), box(0.74, TOP - 0.06, -end - 0.5, 0, (TOP - 0.06) / 2, (end - 0.4) / 2, wood),
    ...[-1, 1].flatMap((s) => [box(0.014, 0.004, -end - 0.5, s * 0.4, TOP + 0.002, (end - 0.5) / 2, 0xc9a13a), box(0.03, 0.03, -end - 0.6, s * 0.47, 0.24, (end - 0.6) / 2, 0xc9a13a), ...Array.from({ length: 7 }, (_, i) => box(0.012, 0.72, 0.6, s * 0.376, 0.56, -0.95 - i * 0.72, 0x50321f))]),
    box(0.005, 0.004, -end - 0.5, 0, TOP + 0.002, (end - 0.5) / 2, 0x4a2b19)
  ];
  for (const m of [1, 2, 3, 4, 5]) parts.push(box(0.8, 0.003, 0.008, 0, TOP + 0.0018, zOf(m), 0x57341f)); // (a scratch every metre)
  // the shelves on the wall behind the guests: bottles against the light
  const cols = [0x2e6b2a, 0x8a4514, 0xd8c47a, 0x4aa3d0, 0xa8d0e0, 0x8c1c30, 0x2c5a8a, 0xc98a2a];
  for (const s of [-1, 1]) for (const [j, y] of [1.25, 1.75, 2.2].entries()) {
    parts.push(box(0.2, 0.03, 5.2, s * (W / 2 - 0.1), y, -4.2, 0x5a3b24));
    for (let i = 0; i < 24; i++) { const z = -1.8 - i * 0.21, c = cols[(i * 5 + j * 3 + (s > 0 ? 2 : 0)) % 8], h = 0.17 + ((i * 3 + j) % 4) * 0.02; parts.push(cyl(0.034, 0.034, h, s * (W / 2 - 0.1), y + 0.015 + h / 2, z, c, 8), cyl(0.012, 0.022, 0.09, s * (W / 2 - 0.1), y + 0.06 + h, z, c, 6)); }
  }
  // round tables at the back, the door
  for (const [x, z] of [[-1.7, -7.3], [1.6, -7.2]]) parts.push(cyl(0.32, 0.32, 0.03, x, 1.05, z, 0x7a5230, 18), cyl(0.035, 0.035, 1.05, x, 0.52, z, 0x1c1c20, 8), cyl(0.2, 0.2, 0.02, x, 0.01, z, 0x1c1c20, 14));
  parts.push(box(0.98, 2.1, 0.05, 2.0, 1.05, back + 0.02, 0x3b2417), box(0.6, 0.9, 0.02, 2.0, 1.4, back + 0.05, 0x35507c));
  // a tray for the glasses, the cloth, the lighter
  parts.push(box(0.4, 0.012, 0.26, -0.66, TOP + 0.006, -0.3, 0x8b9299), ...Array.from({ length: 12 }, (_, i) => cyl(0.026, 0.02, 0.07, -0.8 + (i % 4) * 0.09, TOP + 0.047, -0.38 + Math.floor(i / 4) * 0.08, 0xb9cfdc, 12)), box(0.16, 0.014, 0.12, 0.9, TOP + 0.007, -0.2, 0xb7c4d6));
  group.add(solid(parts));
  for (const [text, x, y, w, h, fg, z] of [['EX BAR', -0.35, 2.28, 2.2, 0.52, '#6fd0ff', back + 0.06]]) { const s = textPlane(text, w, h, { bg: '#0b1020', fg, font: '900 130px Inter, Arial, sans-serif' }); s.position.set(x, y, z); group.add(s); const l = glow(4.2, 1.9, 0x3aa8ff, 0.4); l.position.set(x, y, z + 0.05); group.add(l); }
  for (const s of [-1, 1]) for (const y of [1.42, 1.92, 2.36]) { const l = glow(5.4, 0.5, s < 0 ? 0x3a78ff : 0xff5a8a, 0.34, true); l.rotation.y = -s * Math.PI / 2; l.position.set(s * (W / 2 - 0.012), y, -4.2); group.add(l); }
  for (const z of [-1.3, -3.0, -4.7]) { group.add(solid([box(0.01, 0.62, 0.01, 0, H - 0.31, z, 0x101010), cyl(0.04, 0.12, 0.1, 0, H - 0.67, z, 0x16407a, 16)])); const h = glow(0.8, 0.8, 0xffd9a0, 0.42); h.position.set(0, H - 0.74, z + 0.02); const l = glow(1.5, 1.5, 0xffc890, 0.2); l.rotation.x = -Math.PI / 2; l.position.set(0, TOP + 0.006, z); group.add(h, l); }
  // the bottles at hand, each with its drink and its number
  P.bottles = DRINKS.map((d, i) => {
    const g = new THREE.Group(), c = new THREE.Color(d.colour).getHex(), num = textPlane(String(i + 1), 0.05, 0.05, { bg: '#f3ead2', fg: '#221a12', font: '900 420px Inter, Arial, sans-serif' });
    num.position.set(0, 0.085, 0.0375); g.add(solid([cyl(0.036, 0.036, 0.17, 0, 0.085, 0, c, 16), cyl(0.014, 0.036, 0.04, 0, 0.19, 0, c, 16), cyl(0.013, 0.013, 0.07, 0, 0.245, 0, c, 10), cyl(0.009, 0.007, 0.03, 0, 0.292, 0, 0xc9ced3, 8), cyl(0.0368, 0.0368, 0.08, 0, 0.085, 0, 0xf3ead2, 16)]), num);
    g.position.set(BOTTLES[i], TOP, BOTTLE_Z); group.add(g); return g;
  });
  P.jet = meshOf(new THREE.CylinderGeometry(0.0035, 0.002, 1, 6).translate(0, -0.5, 0), basic(0xffffff)); P.jet.visible = false; group.add(P.jet);
  P.glass = buildGlass(); group.add(P.glass);
  P.glasses = Array.from({ length: 9 }, () => { const g = buildGlass(); group.add(g); return g; });
  // the coasters before the places, the ring where the push would carry the glass, the puddle, the splinters
  P.mats = EXBAR.spots.map((s) => { const m = meshOf(new THREE.CylinderGeometry(0.084, 0.084, 0.004, 24), basic(0xffffff)), r = meshOf(new THREE.RingGeometry(0.088, 0.102, 28).rotateX(-Math.PI / 2), basic(0xffffff)); m.position.set(s.side * LANE, TOP + 0.004, zOf(s.d)); r.position.set(s.side * LANE, TOP + 0.007, zOf(s.d)); group.add(m, r); return { m, r }; });
  P.ring = meshOf(new THREE.RingGeometry(0.104, 0.136, 30).rotateX(-Math.PI / 2), basic(0xffe14f, { transparent: true, opacity: 0.95, depthWrite: false })); P.ring.visible = false; group.add(P.ring);
  P.lane = meshOf(new THREE.PlaneGeometry(0.022, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), basic(0xffe14f, { transparent: true, opacity: 0.35, depthWrite: false })); group.add(P.lane);
  P.wet = meshOf(new THREE.CircleGeometry(0.34, 26).rotateX(-Math.PI / 2).scale(1, 1, 1.9), basic(0x9fd0ff, { transparent: true, opacity: 0, depthWrite: false })); P.wet.position.set(0, TOP + 0.005, -1.35); group.add(P.wet);
  const n = Math.max(8, Math.round(20 * FX_SHARE));
  P.bits = new THREE.InstancedMesh(paint(new THREE.TetrahedronGeometry(0.012), 0xd8ecf6), new THREE.MeshBasicNodeMaterial({ vertexColors: true }), n); P.bits.frustumCulled = false; P.bits.count = 0; group.add(P.bits);
  P.bit = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 9 }));
}

const CSS = `
.xb-k { position: absolute; left: 0; top: 0; width: 170px; height: 20px; border-radius: 10px; background: rgba(10, 12, 20, 0.82); box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.35); overflow: hidden; } .xb-k[hidden], .xb-p[hidden] { display: none; }
.xb-k > i { position: absolute; top: 0; bottom: 0; background: #35b46a; } .xb-k > b { position: absolute; top: 0; bottom: 0; left: 0; width: 5px; margin-left: -2px; background: #fff; box-shadow: 0 0 6px #fff; }
.xb-p { position: absolute; left: calc(50% - 330px); bottom: 20%; width: 26px; height: 40vh; border-radius: 13px; background: rgba(10, 12, 20, 0.78); box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.28); }
.xb-p > u { position: absolute; left: 0; right: 0; top: 0; border-radius: 13px 13px 0 0; background: rgba(225, 60, 50, 0.65); } .xb-p > i { position: absolute; left: -5px; right: -5px; height: 9px; margin-bottom: -4.5px; border-radius: 5px; background: var(--c); box-shadow: 0 0 0 2px #fff; } .xb-p > i[hidden] { display: none; }
.xb-p > b { position: absolute; left: -10px; right: -10px; height: 5px; margin-bottom: -2.5px; border-radius: 3px; background: #ffe14f; box-shadow: 0 0 9px #ffe14f; bottom: 0; }
@media (max-width: 900px), (max-height: 520px) { .xb-p { left: max(14px, calc(50% - 250px)); width: 20px; height: 38vh; bottom: 9%; } .xb-k { width: 130px; height: 16px; } }
@media (max-width: 560px) { .xb-p { left: 18px; bottom: 34%; height: 30vh; } }
`;

const exbar = {
  setup(run) {
    styleOnce('exbar-css', CSS);
    const w = run.xb = { on: null, key: false, hold: false, T: 0 };
    w.hud = rescueHud(run, [{ id: 'time', label: 'Opening hours', colour: '#6fa8ff' }, { id: 'burn', label: 'Flame', colour: '#ffb545' }]);
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') w.key = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.key = w.hold = false; });
    // (a finger or the mouse on the picture: the hand; on the left or the right half of it the glass changes the side)
    run.listen(document.getElementById('canvas-container'), 'pointerdown', (e) => { if (!w.on || e.button || !live(run)) return; const g = run.state.game; if (g.step === 'lit') chooseSide(g, e.clientX < innerWidth / 2 ? -1 : 1); w.press = true; w.hold = true; });
    run.listen(window, 'pointerup', () => { w.hold = false; });
  },
  reset(run) { const w = run.xb; w.on?.dispose(); w.on = null; w.key = w.hold = w.press = false; w.hud.root.hidden = true; w.hud.clear(); for (const o of w.off || []) o?.(); w.off = null; if (run.state) run.state.game = null; },
  teardown(run) { run.xb.on?.dispose(); run.xb.on = null; },
  ownControls: (run) => !!run.xb?.on,
  key(run, e) {
    const w = run.xb, g = run.state?.game;
    if (!w.on || run.phase === 'intro') return;
    const c = e.code, n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[c];
    if (n === undefined && !['Space', 'KeyA', 'KeyD', 'KeyS', 'KeyW', 'KeyE', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Enter'].includes(c)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (c === 'Space') { if (!e.repeat) w.press = true; w.key = true; return; }
    if (e.repeat || !live(run)) return;
    if (n !== undefined) chooseDrink(g, n); else if (c === 'KeyA' || c === 'ArrowLeft') chooseSide(g, -1); else if (c === 'KeyD' || c === 'ArrowRight') chooseSide(g, 1); else if (c !== 'Enter') chooseDrink(g, g.drink + 1);
  },
  enter(run) {
    const w = run.xb, P = w.P = {};
    w.on = new Counter(run, {
      door: run.def.interior.door, me: ME, pool: 8, outfit: 'landlord', build: (g) => buildRoom(g, P),
      spot: (i) => { const s = EXBAR.spots[i]; return { x: s.side * 0.84, z: zOf(s.d) - 0.02, yaw: -s.side * (Math.PI / 2 - 0.42) }; }, ways: { in: { x: 1.95, z: -7.4, yaw: 0 }, out: { x: 2.3, z: -8.6 } }
    });
    w.on.high = 1.36;
    const g = run.state.game = createBar((Math.random() * 1e6) | 0), L = w.on.layer;
    w.k = { n: el('div', 'xb-k'), b: el('b'), memo: {} };
    const green = el('i'); green.style.left = `${EXBAR.line[0] * 100}%`; green.style.width = `${(EXBAR.line[1] - EXBAR.line[0]) * 100}%`; w.k.n.append(green, w.k.b); w.k.n.hidden = true;
    w.p = { n: el('div', 'xb-p'), b: el('b'), marks: EXBAR.spots.map((s) => { const m = el('i'); m.style.bottom = `${pushFor(s.d) * 100}%`; m.hidden = true; return m; }) };
    const over = el('u'); over.style.height = `${(1 - pushFor(EXBAR.end)) * 100}%`; w.p.n.append(over, ...w.p.marks, w.p.b);
    L.append(w.k.n, w.p.n);
    const full = () => g.step !== 'empty' && g.step !== 'pour';
    w.off = [run.button('up', null), run.button('use', null), run.actions([
      { id: 'x-hand', kind: 'hold', primary: true, label: () => (full() ? 'Slide' : 'Pour a shot'), icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', run: (on) => { if (on) w.press = true; w.hold = on; } },
      { id: 'x-next', primary: true, label: 'Other bottle', touchLabel: 'Bottle', glyph: '⇄', keys: ['KeyS'], kbd: ['1', '2', '3'], keyboard: false, pad: 'b', when: () => !full(), run: () => { chooseDrink(g, g.drink + 1); } },
      { id: 'x-right', primary: true, label: 'Right side', touchLabel: 'Right', glyph: '▶', keys: ['KeyD'], kbd: ['D'], keyboard: false, pad: 'right', run: () => { chooseSide(g, 1); } },
      { id: 'x-left', primary: true, label: 'Left side', touchLabel: 'Left', glyph: '◀', keys: ['KeyA'], kbd: ['A'], keyboard: false, pad: 'left', run: () => { chooseSide(g, -1); } }
    ], { replace: true })];
    run.vehiclePanel({ mode: 'person', label: 'Behind the bar', speed: false, camera: false });
    w.hud.root.hidden = false;
    run.hooks.actions?.notify();
  },
  update(run, ctx, dt) {
    const w = run.xb;
    if (!w.on && run.index >= 1 && live(run)) exbar.enter(run);
    const g = run.state?.game;
    if (!w.on || !g || run.phase !== 'running') return;
    w.T += dt;
    if (w.press) { w.press = false; barPress(g); }
    const step = g.step;
    stepBar(g, Math.min(dt, 0.1), w.key || w.hold);
    for (const e of g.events) exbar.event(run, e);
    g.events.length = 0;
    if (step !== g.step || w.was !== g.step) { w.was = g.step; run.hooks.actions?.notify(); }
    exbar.music(run);
  },
  event(run, e) {
    const w = run.xb, g = run.state.game, H = w.hud, who = e.id ? g.guests.find((q) => q.id === e.id) : null;
    if (e.kind === 'served') {
      H.flash(e.perfect ? msg('Right to the hand +{n}', 'Genau in die Hand +{n}', { n: e.got }) : msg('+{n}', '+{n}', { n: e.got }), e.perfect ? 'is-gold' : 'is-good', 1);
      w.on.say(who, !e.full ? 'Half a glass?' : e.perfect ? ['Woah, what a slide!', 'Straight to my hand!', 'Again, again!'][e.id % 3] : ['Got it!', 'Merci!'][e.id % 2], e.full ? 'is-good' : '', 1.7);
      tone(run, e.perfect ? [[784, 0, 0.08], [1175, 0.07, 0.16]] : [[660, 0, 0.12]], { level: 0.07 });
    } else if (e.kind === 'toast') { H.flash(msg('"Ex!" All {n} together: +{p}', '«Ex!» Alle {n} zusammen: +{p}', { n: e.size, p: e.got }), 'is-gold', 1.9); for (const q of g.guests) if (q.party.id === e.party) w.on.say(q, 'Ex!', 'is-good', 1.5); tone(run, [[784, 0.1, 0.08], [988, 0.18, 0.08], [1319, 0.26, 0.25]], { level: 0.09 }); }
    else if (e.kind === 'left') { H.flash(msg('Too slow: gone −{n}', 'Zu langsam: gegangen −{n}', { n: e.n }), 'is-bad', 1.5); w.on.say(who, 'I am off', 'is-bad', 2); chime(run, false); }
    else if (e.kind === 'falls') { H.flash(msg('Over the end! −{n}', 'Über das Ende hinaus! −{n}', { n: e.n }), 'is-bad', 1.5); exbar.splinters(run, 0, TOP - 0.4, zOf(EXBAR.end) - 0.3); }
    else if (e.kind === 'cracked') { H.flash(msg('Burnt too long: the glass cracks −{n}', 'Zu lange gebrannt: Das Glas springt −{n}', { n: e.n }), 'is-bad', 1.7); exbar.splinters(run, g.side * LANE, TOP + 0.05, zOf(REST)); }
    else if (e.kind === 'spilt') { H.flash('Over the brim: now it is slippery', 'is-bad', 1.7); tone(run, [[300, 0, 0.2, 180]], { level: 0.06 }); }
    else if (e.kind === 'wrong') { H.flash('That is not what they ordered', 'is-bad', 1.5); w.on.say(who, 'Not mine!', 'is-bad', 1.4); tone(run, [[262, 0, 0.16]], { level: 0.06 }); }
    else if (e.kind === 'stray') { H.flash('Nobody can reach it', 'is-bad', 1.2); tone(run, [[262, 0, 0.16]], { level: 0.06 }); }
    else if (e.kind === 'clink') { H.flash('Clink! An empty glass in the way', 'is-bad', 1.3); tone(run, [[2100, 0, 0.12], [2650, 0.03, 0.1]], { type: 'sine', level: 0.06 }); }
    else if (e.kind === 'lit') tone(run, [[180, 0, 0.25, 90]], { type: 'sawtooth', level: 0.03 });
    else if (e.kind === 'slide') { w.push = 0.35; tone(run, [[900, 0, 0.5, 500]], { type: 'sawtooth', level: 0.006 }); }
    else if (e.kind === 'choose' || e.kind === 'side') { tone(run, [[420, 0, 0.04]], { type: 'square', level: 0.02 }); run.hooks.actions?.notify(); }
    else if (e.kind === 'order') tone(run, [[523, 0, 0.06]], { level: 0.04 });
    else if (e.kind === 'closed') H.flash('Last orders!', 'is-good', 2);
  },
  /** A bass line in the room, fuller with the multiplier */
  music(run) {
    const w = run.xb, beat = Math.floor(w.T / 0.48), g = run.state.game;
    if (beat === w.beat || g.done) return;
    w.beat = beat;
    const line = [55, 55, 82.4, 55, 65.4, 65.4, 98, 73.4], f = line[beat % 8] * 2, m = 1 + Math.floor(g.streak.level);
    tone(run, [[f, 0, 0.2]], { type: 'triangle', level: 0.05 });
    if (m > 1) tone(run, [[f * 2, 0.24, 0.1]], { type: 'triangle', level: 0.025 });
    if (m > 3) tone(run, [[f * 6, 0.12, 0.06], [f * 8, 0.36, 0.06]], { type: 'square', level: 0.008 });
  },
  splinters(run, x, y, z) {
    for (const b of run.xb.P.bit) Object.assign(b, { x, y, z, vx: (Math.random() - 0.5) * 1.6, vy: 0.6 + Math.random() * 1.3, vz: (Math.random() - 0.5) * 1.6, t: 0 });
    tone(run, [[3100, 0, 0.07], [2500, 0.04, 0.08], [3700, 0.08, 0.12]], { type: 'sine', level: 0.05 });
  },
  after(run, ctx, dt) {
    const w = run.xb, g = run.state?.game;
    if (!live(run)) w.hud.root.hidden = true;
    if (!w.on || !g || run.phase === 'aborted') return;
    dt = Math.min(dt, 0.05);
    const P = w.P, C = w.on, cam = ctx.camera, wide = innerWidth / innerHeight, T = w.T, E = EXBAR;
    w.lean = lerp(w.lean || 0, g.step === 'empty' || g.step === 'pour' ? 0.05 : g.side * 0.07, 1 - Math.exp(-dt * 5));
    C.camera(cam, { x: w.lean, y: EYE, z: ME.z - 0.04 + (wide < 1 ? 0.3 : 0) }, { x: w.lean * 0.3, y: innerHeight < 480 ? 1.22 : 0.9, z: -2.35 }, wide < 1 ? 76 : 62);
    const x = g.side * LANE, z = zOf(REST), G = P.glass, held = g.step !== 'empty';
    // the glass at hand
    G.visible = held; w.push = Math.max(0, (w.push || 0) - dt);
    const sway = g.step === 'push' ? Math.sin(g.pushT * Math.PI / E.push - Math.PI / 2) * 0.02 : 0;
    if (held) { G.position.set(g.step === 'pour' ? 0.05 : lerp(G.position.x, x, 1 - Math.exp(-dt * 12)), TOP, z - sway); showGlass(G, { colour: DRINKS[g.drink].colour, fill: g.fill, burn: g.step === 'pour' ? -1 : g.burn, T, cam }); }
    // the bottles: the one in the hand tips over the glass
    const pour = g.step === 'pour';
    w.tip = lerp(w.tip || 0, pour ? 1 : 0, 1 - Math.exp(-dt * 14));
    P.bottles.forEach((b, i) => {
      const mine = i === g.drink, k = mine ? w.tip : 0;
      b.position.set(lerp(BOTTLES[i], 0.31, k), TOP + (mine && g.step === 'empty' ? 0.012 : 0) + 0.2 * k, lerp(BOTTLE_Z, z, k)); b.rotation.z = 1.95 * k;
      b.scale.setScalar(mine ? 1.06 : 0.96);
    });
    const mouth = P.bottles[g.drink], a = mouth.rotation.z, mx = mouth.position.x - Math.sin(a) * 0.32, my = mouth.position.y + Math.cos(a) * 0.32;
    P.jet.visible = pour && w.tip > 0.8;
    if (P.jet.visible) { P.jet.position.set(mx, my, z); P.jet.scale.y = Math.max(0.01, my - TOP - 0.02 - 0.05 * g.fill); P.jet.material.color.set(DRINKS[g.drink].colour); G.position.x = mx; }
    // the glasses on the counter
    P.glasses.forEach((m, i) => {
      const k = g.glasses[i];
      m.visible = !!k && k.state !== 'gone';
      if (!m.visible) return;
      const drunk = k.state === 'drunk' && k.t > 0.7, sip = k.state === 'drunk' && k.t < 1.5, f = sip ? C.of(k.q)?.f : null, u = sip ? Math.sin(Math.min(1, k.t / 1.5) * Math.PI) : 0;
      m.position.set(k.side * LANE, TOP - (k.state === 'falls' ? 4.9 * k.t * k.t : 0), zOf(k.d) - (k.state === 'falls' ? k.t * 1.4 : 0)); m.rotation.set(k.state === 'falls' ? -k.t * 7 : 0, 0, 0);
      if (f) { const s = Math.min(1, u * 1.4); m.position.x = lerp(m.position.x, f.x - C.o.x + Math.sin(f.yaw) * 0.17, s); m.position.z = lerp(m.position.z, f.z - C.o.z + Math.cos(f.yaw) * 0.17, s); m.position.y += s * 0.44; m.rotation.z = -k.side * (k.t > 0.6 ? u * 1.1 : 0); }
      showGlass(m, { colour: DRINKS[k.drink].colour, fill: drunk ? 0 : k.fill, burn: k.state === 'runs' || (k.state === 'drunk' && k.t < 0.35) ? k.burn : -1, T: T + i, cam });
    });
    // the coasters: whose drink is still to come
    const wait = E.spots.map((_s, i) => g.guests.find((q) => q.place === i && q.state === 'wait'));
    P.mats.forEach(({ m, r }, i) => { const q = wait[i]; m.material.color.set(q ? DRINKS[q.drink].colour : 0x3b2a20); r.material.color.set(q ? 0xffffff : 0x4b382b); w.p.marks[i].hidden = !q || E.spots[i].side !== g.side; if (q) w.p.marks[i].style.setProperty('--c', DRINKS[q.drink].colour); });
    const slick = g.wet > 0 ? 1 + E.slick : 1, p = g.step === 'push' ? pushAt(g.pushT) : 0, d = distOf(p) * slick;
    P.ring.visible = g.step === 'push'; P.ring.position.set(x, TOP + 0.009, zOf(Math.min(d, E.end + 0.1))); P.ring.material.color.set(d > E.end ? 0xff4a3a : 0xffe14f);
    P.lane.visible = g.step === 'lit' || g.step === 'push'; P.lane.position.set(x, TOP + 0.0045, z - 0.06); P.lane.scale.z = g.step === 'push' ? Math.max(0.05, Math.min(d, E.end) - REST - 0.06) : E.end - REST - 0.1;
    P.wet.material.opacity = 0.28 * Math.min(1, g.wet / 2);
    w.p.n.hidden = !(g.step === 'lit' || g.step === 'push'); w.p.b.style.bottom = `${(Math.min(1, pushFor(d)) * 100).toFixed(1)}%`;
    if (pour) { placeNode(w.k.n, C.at(G.position.x, TOP - 0.05, z, _p), cam, w.k.memo, { dy: 8 }); w.k.b.style.left = `${(g.fill * 100).toFixed(1)}%`; } else w.k.n.hidden = true;
    // the splinters
    P.bits.count = 0;
    for (const b of P.bit) { b.t += dt; if (b.t > 1.1) continue; b.vy -= 9.81 * dt; b.x += b.vx * dt; b.y = Math.max(0.01, b.y + b.vy * dt); b.z += b.vz * dt; _m.makeRotationX(b.t * 14 + b.vx).setPosition(b.x, b.y, b.z); P.bits.setMatrixAt(P.bits.count++, _m); }
    P.bits.instanceMatrix.needsUpdate = true;
    // the hands: at the bottle's neck, behind the glass, or resting
    const B = P.bottles[g.drink], sn = Math.sin(B.rotation.z), cs = Math.cos(B.rotation.z), grip = [B.position.x - sn * 0.1 + 0.02 * cs, B.position.y + cs * 0.1, B.position.z + 0.045];
    const follow = w.push > 0 ? Math.sin((1 - w.push / 0.35) * Math.PI) * 0.4 : 0, back = [x + 0.02, TOP + 0.045, z + 0.06 - sway - follow];
    const r = w.push > 0 || g.step === 'lit' || g.step === 'push' ? back : grip, l = pour ? [G.position.x - 0.09, TOP + 0.03, z + 0.05] : [-0.36, TOP + 0.02, z + 0.12];
    C.body1(dt, l, r, { x: 0, bend: 0.2 + follow * 0.3 });
    C.guests(dt, cam, g.guests, {
      patience: E.patience,
      order: (q) => ({ sign: String(q.drink + 1), colour: DRINKS[q.drink].colour, text: DRINKS[q.drink].name, small: '' }),
      // (they reach for the glass that comes to them, then drink)
      hold: (q) => { const i = g.glasses.findIndex((k) => k.q === q && k.t < 1.6); return i >= 0 ? C.at(P.glasses[i].position.x, P.glasses[i].position.y + 0.04, P.glasses[i].position.z, _b) : null; }
    });
    w.hud.update(dt, { points: barPoints(g), mult: Math.min(5, 1 + Math.floor(g.streak.level)), rows: { time: { f: 1 - g.t / E.length, text: '' }, burn: { f: g.step === 'lit' || g.step === 'push' ? 1 - g.burn / E.burn : 0, text: '', low: g.burn > E.burn * 0.7, hidden: false } } });
  }
};
const _m = new THREE.Matrix4();
export const EXBAR_FEATURES = { exbar };
