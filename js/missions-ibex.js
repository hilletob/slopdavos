import * as THREE from 'three/webgpu';
import { surfaceHeight as survey } from './terrain.js';
import { multiplier } from './missions-data-snowwork.js';
import { CLASS_IDS, HUNT, ROCKS, broadside, className, eyeOf, fire, inSight, judge, knotsOf, moveCard, onLine, openCard, rockAt, shutCard, stepHunt, stepHunter, whyText, windOf } from './missions-data-ibex.js';
import { createIbex, hornLength } from './ibex.js';
import { particles } from './missions-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { BONES as B, POSES, Poser, between } from './mission-people.js';
import { onScreen, rescueHud, styleOnce } from './missions-blaulicht.js';
import { Badges, boxAt, chime, live, num, tone, vertexMat, wrapPi } from './police-kit.js';
import { Lens, pickCard } from './missions-lens.js';
import { painted } from './missions-props.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-ibex.js
// The runtime of the ibex hunt on the Schiawang (js/missions-data-ibex.js has the rules, js/ibex.js the animals): the herd
// on its terraces, the rocks one hides behind, the spotting scope with the card to judge by, the rifle and its scope, the wind
// (a vane in the panel, seeds in the air), the hunter's own walk, low and upright.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (k) => k * k * (3 - 2 * k);
// (the ground as it is drawn and walked on: a hand's breadth over the survey, js/controllers.js getGroundHeight)
const surfaceHeight = (x, z) => survey(x, z) + 0.09;
const UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _eye = new THREE.Vector3();
const KNEEL = between(POSES.stoop, POSES.kneel, 0.8), SWAY = { base: 0.00075, breath: 0.0062, rock: 0.3, low: 0.7, held: 0.22 };
const CSS = `
.ib-wind { display: flex; align-items: center; gap: 9px; margin-top: 7px; font-size: 11px; font-weight: 600; } .ib-wind b { width: 86px; opacity: 0.78; font-weight: 600; } .ib-wind i { display: inline-block; font: 800 17px/1 system-ui, sans-serif; } .ib-wind.is-bad { color: #ff9484; }
@media (max-width: 820px), (max-height: 520px) { .ib-wind { margin-top: 4px; font-size: 10px; gap: 7px; } .ib-wind b { width: 74px; } }
`;

/** A horn from the side, as many knots on it as the class has at least */
function drawHorn(id) {
  const a = { nanny: { sex: 'f', age: 6 }, young: { sex: 'm', age: 3 }, middle: { sex: 'm', age: 5 }, old: { sex: 'm', age: 9 } }[id], L = hornLength(a), n = knotsOf(a);
  return (x, w, h) => {
    const R = a.sex === 'f' ? 0.3 : 0.44, S = 128, at = (k) => { const f = (k * L) / R; return [w * 0.74 - (R - R * Math.cos(f)) * S * 1.45, h * 0.93 - R * Math.sin(f) * S * 1.45, f]; }, thick = (k) => (a.sex === 'f' ? 5 : 8.5 + a.age * 0.35) * (1 - 0.75 * k ** 1.6);
    x.fillStyle = '#55493c'; x.beginPath();
    for (let i = 0; i <= 24; i++) { const k = i / 24, [px, py, f] = at(k), r = thick(k); x.lineTo(px + Math.cos(f) * r, py - Math.sin(f) * r); }
    for (let i = 24; i >= 0; i--) { const k = i / 24, [px, py, f] = at(k), r = thick(k); x.lineTo(px - Math.cos(f) * r, py + Math.sin(f) * r); }
    x.fill();
    x.strokeStyle = '#b39a78'; x.lineCap = 'round'; x.lineWidth = n > 12 ? 4 : 5.5;
    for (let i = 0; i < n; i++) { const k = 0.05 + (0.83 * (i + 0.5)) / n, [px, py, f] = at(k), r = thick(k); x.beginPath(); x.moveTo(px + Math.cos(f) * r * 0.2, py - Math.sin(f) * r * 0.2); x.lineTo(px + Math.cos(f) * (r + 3.5), py - Math.sin(f) * (r + 3.5)); x.stroke(); }
  };
}

function rocksMesh(run) {
  const base = new THREE.IcosahedronGeometry(1, 3), P = base.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color(), g = new THREE.Color(0x8c8a84), l = new THREE.Color(0x8f8a4e);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = Math.sin(x * 3.1 + 1) * Math.sin(y * 2.7 + z * 2.2) * 0.16 + Math.sin(x * 7.3 + z * 5.1) * Math.sin(y * 6.7) * 0.06, k = 1 + n;
    P.setXYZ(i, x * k, Math.max(-0.75, Math.min(0.92, y * k)), z * k);
    c.copy(g).lerp(l, clamp(0.5 * Math.sin(x * 9 + z * 11) * Math.sin(y * 8) + 0.25 * y, 0, 0.6)).multiplyScalar(0.72 + 0.3 * (y * 0.5 + 0.5)); col.set([c.r, c.g, c.b], i * 3);
  }
  base.setAttribute('color', new THREE.BufferAttribute(col, 3)); base.computeVertexNormals();
  const mesh = run.storage(new THREE.InstancedMesh(base, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.96, flatShading: true }), ROCKS.length)), m = new THREE.Matrix4(), s = new THREE.Vector3(), p = new THREE.Vector3();
  ROCKS.forEach((r, i) => mesh.setMatrixAt(i, m.compose(p.set(r.x, surfaceHeight(r.x, r.z) + r.h * 0.08, r.z), _q.setFromAxisAngle(UP, i * 1.9), s.set(r.r, r.h, r.r * (0.82 + 0.05 * (i % 4))))));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'IbexRocks';
  run.group.add(mesh);
}
function buildRifle() {
  const parts = [boxAt(0.045, 0.1, 0.34, 0x5b3a20, 0, -0.03, -0.3, 0.12), boxAt(0.042, 0.055, 0.42, 0x64421f, 0, 0, 0.06), painted(new THREE.CylinderGeometry(0.011, 0.013, 0.62, 10).rotateX(Math.PI / 2).translate(0, 0.022, 0.5), 0x1b1d20), boxAt(0.034, 0.045, 0.2, 0x24272b, 0, 0.03, -0.02), painted(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 12).rotateX(Math.PI / 2).translate(0, 0.088, 0.02), 0x15171a), painted(new THREE.CylinderGeometry(0.028, 0.022, 0.08, 12).rotateX(Math.PI / 2).translate(0, 0.088, 0.17), 0x15171a)].map((g) => (g.index ? g.toNonIndexed() : g));
  const m = new THREE.Mesh(mergeGeometries(parts), vertexMat({ roughness: 0.5 })); for (const g of parts) g.dispose(); m.castShadow = true; m.name = 'Rifle';
  return m;
}
function buildPack() {
  const parts = [painted(new THREE.CapsuleGeometry(0.15, 0.24, 5, 12).scale(1, 1, 0.62), 0x5b6b3c), painted(new THREE.CapsuleGeometry(0.075, 0.12, 4, 10).scale(1, 1, 0.6).translate(0, -0.08, -0.085), 0x4b5a31), boxAt(0.2, 0.05, 0.14, 0x6f4a2a, 0, 0.21, 0.0)].map((g) => (g.index ? g.toNonIndexed() : g));
  const m = new THREE.Mesh(mergeGeometries(parts), vertexMat({ roughness: 0.85 })); for (const g of parts) g.dispose(); m.castShadow = true;
  return m;
}

const hillGround = (_o, x, z) => surfaceHeight(x, z);
const ibexHunt = {
  setup(run) {
    styleOnce('ibex-hunt-css', CSS);
    const cm = run.hooks.controllerManager, w = run.work = { t: 0, poser: new Poser(), kneel: 0, sneakKey: false, sneakBtn: false, breathKey: false, breathBtn: false, stick: false, kick: 0, herd: [], eye: new THREE.Vector3(), seeds: 0, steps: 0, known: null };
    rocksMesh(run);
    w.lens = new Lens(run, { scope: { fov: [9, 1.5], glass: 'scope' }, rifle: { fov: [5, 1.9], glass: 'rifle' } });
    w.card = pickCard(run, (i) => { const g = run.state?.game; if (g?.card && live(run)) judge(g, i); });
    w.hud = rescueHud(run, [{ id: 'breath', label: 'Breath', colour: '#9fd0ff', band: [0, 0.4] }, { id: 'noise', label: 'Your steps', colour: '#cfe3ff' }, { id: 'ears', label: 'Their unease', colour: '#ffc83d' }]);
    w.wind = el('div', 'ib-wind'); w.arrow = el('i', null, '➤'); w.windText = el('span'); w.wind.append(el('b', null, t('Wind')), w.arrow, w.windText); w.hud.root.append(w.wind);
    w.badges = new Badges(run);
    w.rifle = buildRifle(); w.pack = buildPack(); run.group.add(w.rifle, w.pack);
    run.vehiclePanel({ label: 'On the hunt', topSpeedKmh: 16 });
    run.button('up', null); run.button('down', null);
    const S = () => run.state?.game, free = () => live(run) && !S()?.over, lens = () => free() && w.lens.on;
    run.actions([
      { id: 'ibex-use', primary: true, label: () => (S()?.card ? 'That is it' : w.lens.kind === 'rifle' ? 'Fire' : 'Judge the animal'), touchLabel: () => (S()?.card ? 'That is it' : w.lens.kind === 'rifle' ? 'Fire' : 'Judge'), icon: 'i-eye', keys: ['Space'], kbd: ['Space'], keyboard: false, pad: 'a', when: lens, run: () => ibexHunt.use(run) },
      { id: 'ibex-scope', kind: 'toggle', label: 'Spotting scope', touchLabel: 'Scope', icon: 'i-search', keys: ['KeyC'], kbd: ['C'], keyboard: false, pad: 'x', when: free, state: () => w.lens.kind === 'scope', run: () => ibexHunt.raise(run, 'scope') },
      { id: 'ibex-rifle', kind: 'toggle', label: 'Rifle', icon: 'i-fire', keys: ['KeyF'], kbd: ['F'], keyboard: false, pad: 'y', when: free, state: () => w.lens.kind === 'rifle', run: () => ibexHunt.raise(run, 'rifle') },
      { id: 'ibex-zoom', label: 'Zoom', icon: 'i-plus', keys: ['KeyE'], kbd: ['E'], keyboard: false, pad: 'up', when: lens, run: () => { w.lens.want = w.lens.want > 0.5 ? 0 : 1; } },
      { id: 'ibex-breath', kind: 'hold', label: 'Hold your breath', touchLabel: 'Breath', icon: 'i-press', keys: ['ShiftLeft'], kbd: ['Shift'], keyboard: false, pad: 'b', when: () => lens() && w.lens.kind === 'rifle', run: (on) => { w.breathBtn = on; } },
      { id: 'ibex-sneak', kind: 'hold', label: 'Low and quiet', touchLabel: 'Low', icon: 'i-walk', keys: ['KeyQ'], kbd: ['Q'], keyboard: false, pad: 'b', when: () => free() && !w.lens.on, run: (on) => { w.sneakBtn = on; } }
    ], { replace: false });
    run.listen(window, 'keyup', (e) => { if (e.code === 'KeyQ') w.sneakKey = false; if (e.code.startsWith('Shift')) w.breathKey = false; }, { capture: true });
    run.listen(window, 'blur', () => { w.sneakKey = w.sneakBtn = w.breathKey = w.breathBtn = false; });
    run.listen(window, 'wheel', (e) => { if (w.lens.on) w.lens.want = clamp(w.lens.want - Math.sign(e.deltaY) * 0.25, 0, 1); }, { passive: true });
    cm.personDriver = (dt) => ibexHunt.drive(run, dt, cm);
    cm.personPoser = (dt, p) => ibexHunt.pose(run, dt, p, cm);
    run.cleanups.push(() => { w.lens.close(); cm.personDriver = null; cm.personPoser = null; const p = cm.entities.person; p.mesh.visible = true; p.rig.placed = false; p.speed = 0; p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person'); });
  },
  reset(run) {
    const w = run.work, g = run.state.game, p = run.hooks.controllerManager.entities.person;
    w.lens.close(); w.card.update(null); w.badges.hide(); g.height = surfaceHeight; // (what is shot at stands where it is drawn)
    for (const o of w.herd) { o.model.group.removeFromParent(); o.model.group.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); }
    w.herd = g.herd.map((a) => { const model = createIbex(a); if (QUALITY.mobile) model.group.traverse((m) => { m.castShadow = false; }); model.group.rotation.order = 'YXZ'; run.group.add(model.group); return { a, model, fall: 0 }; });
    g.walker.heading = p.heading; w.kneel = w.kick = 0; w.sneakKey = w.sneakBtn = w.breathKey = w.breathBtn = false; w.known = null;
    w.hud.clear(); w.hud.root.hidden = false; run.workParticles?.clear?.(); run.hooks.cameraSystem.orbitYawOffset = 0;
    ibexHunt.place(run, 0);
    w.hud.flash(msg('Your permit: {what|t}', 'Dein Patent: {what|t}', { what: className(g.permit) }), 'is-gold', 4);
  },
  key(run, e) {
    const w = run.work, g = run.state?.game;
    if (run.phase === 'intro' || !g || !live(run)) return;
    if (e.code.startsWith('Shift')) { w.breathKey = true; return; }
    const digit = g.card && !g.card.answer && /^Digit[1-4]$/.test(e.code);
    if (!digit && !['Space', 'KeyC', 'KeyF', 'KeyE', 'KeyQ', 'Escape'].includes(e.code)) return;
    if (e.code === 'Escape' && !w.lens.on) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'KeyQ') { w.sneakKey = true; return; }
    if (e.repeat) return;
    if (digit) judge(g, +e.code[5] - 1);
    else if (e.code === 'Space') ibexHunt.use(run); else if (e.code === 'KeyC') ibexHunt.raise(run, 'scope'); else if (e.code === 'KeyF') ibexHunt.raise(run, 'rifle'); else if (e.code === 'KeyE') w.lens.want = w.lens.want > 0.5 ? 0 : 1; else if (g.card) shutCard(g); else w.lens.close();
  },
  me(run) { const p = run.hooks.controllerManager.entities.person.position; return { x: p.x, z: p.z, aim: run.work.lens.kind === 'rifle' }; },
  /** The scope or the rifle up to the eye, or down */
  raise(run, kind) {
    const w = run.work, g = run.state?.game, p = run.hooks.controllerManager.entities.person;
    if (!g || g.over || !live(run) || g.card) return;
    if (w.lens.kind === kind) { w.lens.close(); return; }
    // (towards the herd if it stands about where one looks, else straight ahead)
    const seen = g.herd.filter((a) => a.state === 'rest' && Math.abs(wrapPi(Math.atan2(a.x - p.position.x, a.z - p.position.z) - p.heading)) < 0.9), mine = seen.filter((a) => a.judged === g.permit), c = (mine[0] ? mine : seen).sort((a, b) => Math.hypot(a.x - p.position.x, a.z - p.position.z) - Math.hypot(b.x - p.position.x, b.z - p.position.z))[0];
    const eye = p.position.y + eyeOf(g, { ...ibexHunt.me(run), aim: kind === 'rifle' }), d = c ? Math.hypot(c.x - p.position.x, c.z - p.position.z) : 60, x = c ? c.x : p.position.x + Math.sin(p.heading) * 60, z = c ? c.z : p.position.z + Math.cos(p.heading) * 60;
    w.lens.open(kind, Math.atan2(x - p.position.x, z - p.position.z), Math.atan2(surfaceHeight(x, z) + 0.8 - eye, d));
  },
  use(run) {
    const w = run.work, g = run.state?.game;
    if (!g || g.over || !live(run) || !w.lens.on) return;
    if (g.card) { judge(g); return; }
    if (w.lens.kind === 'rifle') { if (w.kick <= 0) fire(g, ibexHunt.me(run), w.lens.eye, w.lens.dir); return; }
    const a = ibexHunt.under(run);
    if (a && !openCard(g, a) && a.judged) w.hud.flash(msg('Judged already: {what|t}', 'Schon angesprochen: {what|t}', { what: className(a.judged) }), 'is-good', 1.4);
  },
  /** The animal nearest the middle of the glass */
  under(run) {
    const { lens } = run.work, g = run.state.game, most = (lens.fov() * Math.PI) / 360 * 0.55;
    let best = null, off = most;
    for (const a of g.herd) { if (a.state !== 'rest') continue; _a.set(a.x, surfaceHeight(a.x, a.z) + 0.85, a.z).sub(lens.eye); const far = _a.length(), o = _a.angleTo(lens.dir) - 0.5 / far; if (o < off && inSight(lens.eye.x, lens.eye.z, lens.eye.y - surfaceHeight(lens.eye.x, lens.eye.z), a)) { off = o; best = a; } }
    return best;
  },
  drive(run, dt, cm) {
    const w = run.work, p = cm.entities.person, g = run.state?.game, k = cm.keys;
    if (!g) { p.speed = 0; return; }
    const W = g.walker, hold = w.lens.on || !!g.over || !live(run), s = Math.sin(p.heading), c = Math.cos(p.heading), dir = W.speed < 0 ? -1 : 1, x = p.position.x, z = p.position.z;
    W.heading = p.heading;
    const steer = cm.turnInput(dt), low = w.sneakKey || w.sneakBtn;
    stepHunter(W, hold ? { sneak: low || W.low } : { forward: num(k.forward), back: num(k.backward), steer, sneak: low }, dt, { grade: (surfaceHeight(x + s * dir * 1.5, z + c * dir * 1.5) - surfaceHeight(x, z)) / 1.5 });
    if (w.lens.on) W.heading += wrapPi(w.lens.yaw - W.heading) * Math.min(1, dt * 6);
    p.heading = W.heading; p.speed = W.speed;
    p.position.x += Math.sin(W.heading) * W.speed * dt; p.position.z += Math.cos(W.heading) * W.speed * dt;
    for (const r of ROCKS) { const dx = p.position.x - r.x, dz = p.position.z - r.z, d = Math.hypot(dx, dz), m = r.r * 0.92 + 0.3; if (d < m && d > 1e-3) { p.position.x = r.x + (dx / d) * m; p.position.z = r.z + (dz / d) * m; } }
    cm.resolveHorizontalCollision(p.position, 0.48, null, p);
    p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y); p.verticalVel = 0;
    w.steps += Math.abs(W.speed) * dt;
    if (w.steps > 0.75) { w.steps = 0; if (W.noise > 0.12) ibexHunt.gravel(run, W.noise); }
  },
  gravel(run, loud) {
    if (!run.audio?.live) return;
    const a = run.audio.audio, ctx = a.context, now = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.1), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() < 0.09 ? Math.random() * 2 - 1 : 0.1 * (Math.random() * 2 - 1)) * (1 - i / n) ** 1.4;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 0.7; g.gain.value = 0.05 + 0.28 * loud; src.connect(f).connect(g).connect(a.mix); src.start(now);
  },
  pose(run, dt, p, cm) {
    const w = run.work, g = run.state?.game, rig = p.rig, P = w.poser, x = p.position.x, z = p.position.z, y = p.position.y;
    rig.update(dt, x, z, p.heading, hillGround, cm, 0); P.rig = rig;
    const on = cm.activeMode === 'person' && !w.lens.on; w.rifle.visible = w.pack.visible = on;
    if (!g || cm.activeMode !== 'person') return;
    const still = Math.abs(p.speed) < 0.12, low = g.walker.low;
    w.kneel = clamp(w.kneel + (low && still ? dt / 0.5 : -dt / 0.3), 0, 1); w.bend = (w.bend || 0) + ((low && !still ? 0.42 : 0) - (w.bend || 0)) * Math.min(1, dt * 7);
    _q.setFromAxisAngle(UP, p.heading);
    if (w.bend > 0.02) P.strike(POSES.stoop, x, y, z, _q, { k: w.bend });
    if (w.kneel > 0) P.strike(KNEEL, x, y, z, _q, { k: ease(w.kneel) });
    // the rucksack on the back, the rifle slung over it
    const a = rig.pose, o = B.CHEST * 8, j = rig.bind[B.CHEST], set = (m, dx, dy, dz, rx, ry, rz) => { m.quaternion.set(a[o], a[o + 1], a[o + 2], a[o + 3]); m.position.set(j.x + dx, j.y + dy, j.z + dz).applyQuaternion(m.quaternion).multiplyScalar(rig.s); m.position.x += a[o + 4]; m.position.y += a[o + 5]; m.position.z += a[o + 6]; m.quaternion.multiply(_q.setFromEuler(new THREE.Euler(rx, ry, rz))); };
    set(w.pack, 0, 0.12, -0.2, 0, 0, 0); set(w.rifle, -0.13, 0.12, -0.29, -1.45, 0, 0.12);
  },
  /** The herd where the rules have it */
  place(run, dt) {
    const w = run.work;
    for (const o of w.herd) {
      const a = o.a, G = o.model.group, y = surfaceHeight(a.x, a.z);
      if (a.state === 'down') { o.fall = Math.min(1, o.fall + dt / 0.8); o.model.pose(dt, { up: false, lie: true }); G.position.set(a.x, y + 0.1 * ease(o.fall), a.z); G.rotation.set(0, a.heading, -1.35 * ease(o.fall)); continue; }
      const s = Math.sin(a.heading), c = Math.cos(a.heading), pitch = Math.atan2(surfaceHeight(a.x - s * 0.5, a.z - c * 0.5) - surfaceHeight(a.x + s * 0.5, a.z + c * 0.5), 1);
      o.fall = 0; G.position.set(a.x, y + 0.02, a.z); G.rotation.set(0, a.heading, 0);
      o.model.pose(dt, { up: a.up, run: a.state === 'flee' ? a.run || 0 : 0, walk: a.walk, lie: a.lie, look: a.look, slope: pitch });
    }
  },
  update(run, ctx, dt, cm) {
    const w = run.work, g = run.state.game, L = w.lens, k = cm.keys, W = g.walker;
    w.t += dt; if (w.kick > 0) w.kick -= dt;
    if (w.phase !== run.phase) { w.phase = run.phase; run.hooks.actions?.notify(); } // (the key bar: which keys count now)
    if (g.card) { const x = num(k.right) - num(k.left); if (Math.abs(x) > 0.5 && !w.stick) moveCard(g, Math.sign(x)); w.stick = Math.abs(x) > 0.3; }
    if (run.phase === 'running') {
      const held = (w.breathKey || w.breathBtn) && L.kind === 'rifle' && !W.blown && W.breath < 0.93;
      w.held = held; if (held) W.breath = clamp(W.breath + (HUNT.breath.held + HUNT.breath.rest) * dt, 0, 1);
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 60) stepHunt(g, ibexHunt.me(run), Math.min(left, 1 / 60));
      for (const e of g.events) ibexHunt.event(run, e, cm);
      g.events.length = 0;
    }
    if (L.on) { const a = L.kind === 'scope' && !g.card ? ibexHunt.under(run) : null; if (!g.card) L.turn(dt, k, a ? 0.5 : 1); if (!live(run) || g.over === 'gone' || g.over === 'late') L.close(); }
    const wind = windOf(g.t), alarm = g.alarm || 0;
    w.hud.update(dt, { points: g.points, mult: multiplier(g.streak), rows: {
      breath: { f: W.breath, colour: W.breath < 0.4 ? '#4ade80' : W.breath < 0.8 ? '#ffc83d' : '#f87171', low: W.blown },
      noise: { f: W.noise, colour: W.noise < 0.35 ? '#4ade80' : W.noise < 0.7 ? '#ffc83d' : '#f87171' },
      ears: { f: alarm, low: alarm > 0.6, colour: alarm < 0.35 ? '#4ade80' : alarm < 0.65 ? '#ffc83d' : '#f87171', text: g.why === 'smelt' ? '≋' : g.why === 'seen' ? '◉' : g.why === 'heard' ? '♪' : '' } } });
    // (the arrow as one looks: up is away from the camera)
    const look = L.on ? L.yaw : run.hooks.controllerManager.entities.person.heading, turn = Math.round(((look - wind.dir) * 180) / Math.PI - 90);
    if (w.turn !== turn) { w.turn = turn; w.arrow.style.transform = `rotate(${turn}deg)`; }
    const say = t(wind.turning ? 'The wind is turning' : wind.upwards ? 'Up the slope' : 'Down the slope'); if (w.windText.textContent !== say) w.windText.textContent = say; w.wind.classList.toggle('is-bad', !!g.smelt);
    { const hide = !!g.card; if (w.hud.root.hidden !== hide) w.hud.root.hidden = hide; } // (the horns have the glass for themselves)
    w.card.update(g.card ? { key: g.card, title: g.card.answer ? (g.card.answer.right ? (g.card.answer.is === 'nanny' ? 'A nanny it is' : msg('{k} knots: {y} years', '{k} Knoten: {y} Jahre', { k: g.card.answer.knots, y: g.card.answer.age })) : (g.card.answer.is === 'nanny' ? 'No: thin horns, no knots, a nanny' : msg('No: {k} knots, that is {y} years', 'Nein: {k} Knoten, das sind {y} Jahre', { k: g.card.answer.knots, y: g.card.answer.age }))) : 'Count the knots: halve them, add one', picks: CLASS_IDS.map((id) => ({ id, label: className(id), draw: drawHorn(id) })), sel: g.card.sel, right: g.card.answer ? CLASS_IDS.indexOf(g.card.answer.is) : null, wrong: g.card.answer && !g.card.answer.right ? g.card.sel : null } : null);
  },
  event(run, e, cm) {
    const w = run.work, H = w.hud, g = run.state.game, p = cm.entities.person.position;
    if (e.kind === 'card' || e.kind === 'cardShut') run.hooks.actions?.notify();
    else if (e.kind === 'move') tone(run, [[700, 0, 0.03]], { level: 0.03 });
    else if (e.kind === 'judged') { H.flash(e.mine ? msg('That is your buck! +{n}', 'Das ist dein Bock! +{n}', { n: e.got }) : msg('Rightly judged +{n}', 'Richtig angesprochen +{n}', { n: e.got }), e.mine ? 'is-gold' : 'is-good', 2.2); chime(run); } else if (e.kind === 'misjudged') { H.flash(msg('That was: {what|t}', 'Das war: {what|t}', { what: className(e.is) }), 'is-bad', 2.2); chime(run, false); } else if (e.kind === 'whistle') {
      // (the ibex's warning: a short sharp whistle through the nose)
      const d = Math.hypot(e.a.x - p.x, e.a.z - p.z); tone(run, [[2900, 0, 0.13, 2300]], { type: 'sine', level: 0.12 * clamp(1.2 - d / 260, 0.25, 1) }); H.flash(whyText(e.why || 'seen'), 'is-bad', 1.6);
    } else if (e.kind === 'fled') { if (e.from !== 'shot') { H.flash(msg('The herd is off −{n}', 'Das Rudel zieht ab −{n}', { n: e.cost }), 'is-bad', 2.4); chime(run, false); if (w.lens.on) w.lens.close(); } } else if (e.kind === 'overRidge') H.flash('Over the ridge and gone', 'is-bad', 3);
    else if (e.kind === 'late') H.flash('Too late: the hunt is over for today', 'is-bad', 3);
    else if (e.kind === 'shot') {
      run.audio.boom?.(140, 0.42); w.kick = 1.1;
      const s = e.shot;
      if (e.result === 'miss') H.flash('Missed. They run', 'is-bad', 2.4);
      else if (e.result === 'wrong') H.flash(msg('The wrong animal: {what|t} −{n}', 'Das falsche Tier: {what|t} −{n}', { what: className(s.is), n: HUNT.points.wrong }), 'is-bad', 3.2);
      else if (e.result === 'poor') H.flash(msg('Not a clean shot +{n}', 'Kein sauberer Schuss +{n}', { n: s.got }), 'is-bad', 3);
      else H.flash(s.risky ? msg('Clean, but another stood behind it +{n}', 'Sauber, aber dahinter stand ein anderes +{n}', { n: s.got }) : msg('A clean shot at {d} m +{n}', 'Ein sauberer Schuss auf {d} m +{n}', { d: Math.round(s.far), n: s.got }), 'is-gold', 3.2);
      if (e.result === 'clean') chime(run); run.hooks.actions?.notify();
    } else if (e.kind === 'end' && g.over === 'shot') chime(run);
  },
  after(run, ctx, dt, cm) {
    const w = run.work, g = run.state?.game, cam = ctx.camera, L = w.lens, p = cm.entities.person.position;
    if (run.disposed || !g || run.phase === 'intro') return;
    dt = Math.min(dt, 0.05);
    ibexHunt.place(run, dt);
    const W = g.walker, me = ibexHunt.me(run), wind = windOf(g.t);
    if (L.on) {
      _eye.set(p.x, p.y + eyeOf(g, me), p.z);
      const c = g.card?.a, rock = me.aim && rockAt(p.x, p.z), calm = (rock ? SWAY.rock : W.low ? SWAY.low : 1) * (w.held ? SWAY.held : 1), b = (SWAY.base + SWAY.breath * W.breath ** 1.5) * calm * (L.kind === 'scope' ? 0.35 : 1), f = 1.5 + 1.8 * W.breath;
      if (c) { const o = w.herd.find((q) => q.a === c); o.model.head.getWorldPosition(_a); _a.y += 0.36 * hornLength(c); { const f = 0.22 * hornLength(c); _a.x -= Math.sin(c.heading) * f; _a.z -= Math.cos(c.heading) * f; } L.follow(dt, _a, _eye, 7); w.near = (w.near || L.fov()) + ((2 * Math.atan((0.2 + 0.55 * hornLength(c)) * (innerHeight < 520 ? 1.5 : 1.18) / _a.distanceTo(_eye)) * 180) / Math.PI - (w.near || L.fov())) * Math.min(1, dt * 5); } else w.near = 0;
      if (w.kick > 0.75) L.pitch += 0.05 * dt * (w.kick - 0.4);
      if (c) { w.low = Math.tan((w.near * Math.PI) / 360) * (innerHeight < 520 ? 0.34 : 0.16); L.pitch -= w.low * Math.min(1, dt * 7); }
      L.apply(cam, _eye, { x: b * 0.8 * Math.sin(w.t * f), y: b * Math.sin(w.t * f * 1.31 + 1) + b * 0.14 * Math.sin(w.t * 8.5) }, c ? w.near : undefined);
      let line = '', good = '';
      if (L.kind === 'rifle' && !g.over) {
        const hit = onLine(g, _eye, L.dir), a = hit?.a;
        if (a) { const side = broadside(a, p.x, p.z), behind = onLine(g, _eye, L.dir, a), known = a.judged; line = msg('{d} m · {what|t} · {how|t}', '{d} m · {what|t} · {how|t}', { d: Math.round(hit.far), what: known ? className(known) : 'not judged', how: behind && behind.far - hit.far < 45 ? 'another behind it' : side < 0.62 ? 'not broadside' : hit.far > HUNT.far ? 'too far' : 'broadside' }); good = known === g.permit && !(behind && behind.far - hit.far < 45) && side >= 0.62 && hit.far <= HUNT.far ? 'good' : known && known !== g.permit ? 'bad' : ''; } else line = msg('{n} rounds · {rest|t}', '{n} Patronen · {rest|t}', { n: g.rounds, rest: rock ? 'the rifle lies on the rock' : 'freehand: a rock would steady it' });
      } else if (!c && !g.over) { const a = ibexHunt.under(run); if (a) line = a.judged ? className(a.judged) : msg('{d} m · Space: judge it', '{d} m · Space: ansprechen', { d: Math.round(Math.hypot(a.x - p.x, a.z - p.z)) }); if (a?.judged === g.permit) good = 'good'; }
      L.say(line, good);
    }
    cm.entities.person.mesh.visible = !L.on;
    // one's own buck stays marked, and so does the first of the herd as long as none is found
    const mine = g.herd.filter((a) => a.judged === g.permit && a.state !== 'down').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], a = mine || g.herd[0], d = Math.hypot(a.x - p.x, a.z - p.z), y = surfaceHeight(a.x, a.z) + 1.9;
    w.badges.show('herd', cam, live(run) && !L.on && !g.over ? { x: a.x, y, z: a.z } : null, { text: mine ? msg('Your buck · {d} m', 'Dein Bock · {d} m', { d: Math.round(d) }) : msg('Ibex · {d} m', 'Steinböcke · {d} m', { d: Math.round(d) }), tone: mine ? 'go' : 'blue', share: g.alarm || 0, edge: d }, () => ibexHunt.raise(run, 'scope'));
    const rock = live(run) && !g.over && !L.on && W.low ? rockAt(p.x, p.z) : null;
    w.badges.show('rock', cam, rock && onScreen(_b.set(rock.x, surfaceHeight(rock.x, rock.z) + rock.h + 0.3, rock.z), cam) ? { x: rock.x, y: surfaceHeight(rock.x, rock.z) + rock.h + 0.3, z: rock.z } : null, { text: 'In cover', tone: 'go' });
    // the seeds in the air: which way it blows
    w.seeds += dt * 9 * FX_SHARE * clamp(wind.speed / 2, 0.2, 1.6);
    const pb = particles(run);
    while (w.seeds > 1 && !L.on) { w.seeds -= 1; const q = Math.random() * 6.28, r = 2 + Math.random() * 11, x = p.x + Math.cos(q) * r, z = p.z + Math.sin(q) * r; pb.spawn({ x, y: surfaceHeight(x, z) + 0.5 + 1.9 * Math.random(), z, vx: Math.sin(wind.dir) * wind.speed, vy: 0.12 * (Math.random() - 0.3), vz: Math.cos(wind.dir) * wind.speed, gravity: 0, life: 2.6, size0: 0.045, size1: 0.05, alpha: 0.75, r: 0.98, g: 0.96, b: 0.86 }); }
    if (w.seeds > 3) w.seeds = 0;
    run.workParticles?.update(dt, cam);
  }
};
export const IBEX_FEATURES = { ibexHunt };
