import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { particles } from './missions-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { Cast, Poser, waveElbow, waveTarget } from './mission-people.js';
import { live, rescueHud, styleOnce } from './missions-blaulicht.js';
import { chime, tone } from './police-kit.js';
import { rinkSound } from './missions-ice.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';
import { HALL, HALL_TABLES, SHIFT, STATIONS, shout, taken, toWorld, walkPace, wanted } from './missions-data-spengler.js';

// js/missions-spengler.js
// The runtime of the shift in the Spengler Cup's tent (js/missions-data-spengler.js has the rules, js/event-spengler.js the
// tent): one feature, `festzelt`. The walking is the game's own, only slower and softer with a tray; on top come the tray with
// its glasses in the player's hands, the guests on their way through the aisles, those who stand up and wave with what they
// want over their heads, the display (the tray's lean, the orders in the head) and what is spilt.

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const floor = (_o, x, z) => groundHeight(x, z);
const COLOUR = { beer: '#f2b52c', punch: '#c8324a', food: '#d98b45' }, NAME = { beer: 'Beer', punch: 'Punch', food: 'Plate' };
const BUBBLES = 8;

const CSS = `
.fzt { margin-top: 8px; display: flex; flex-direction: column; gap: 5px; } .fzt-o { display: flex; align-items: center; gap: 6px; padding: 4px 7px; border-radius: 8px; background: rgba(255, 255, 255, 0.1); font-size: 12px; position: relative; overflow: hidden; }
.fzt-o[hidden] { display: none; } .fzt-o > i { position: absolute; left: 0; bottom: 0; height: 3px; width: 100%; transform-origin: left; background: #4ade80; } .fzt-o.is-low > i { background: #ff7a6b; } .fzt-o.is-ready { background: rgba(74, 222, 128, 0.26); }
.fzt-o span { display: inline-flex; align-items: center; gap: 3px; font-weight: 700; } .fzt-o b { width: 11px; height: 14px; border-radius: 2px 2px 4px 4px; background: var(--c); } .fzt-o b.food { height: 9px; width: 15px; border-radius: 9px 9px 3px 3px; } .fzt-o small { margin-left: auto; opacity: 0.75; }
@media (max-width: 820px), (max-height: 520px) { .fzt { margin-top: 5px; gap: 3px; } .fzt-o { font-size: 11px; padding: 3px 6px; } }
`;

// --- What is on the tray -----------------------------------------------------------------------------------------------------------------
const cyl = (r0, r1, h, hex, x, y, z, n = 12) => painted(new THREE.CylinderGeometry(r0, r1, h, n), hex).translate(x, y + h / 2, z);
const ITEM = {
  beer: () => mergeGeometries([cyl(0.036, 0.031, 0.13, 0xe9a41f, 0, 0, 0), cyl(0.0375, 0.0365, 0.028, 0xfff8ea, 0, 0.13, 0)]),
  punch: () => mergeGeometries([cyl(0.038, 0.032, 0.09, 0xf1f1ee, 0, 0, 0), cyl(0.034, 0.034, 0.004, 0x9a1f36, 0, 0.089, 0), painted(new THREE.TorusGeometry(0.024, 0.006, 6, 12), 0xf1f1ee).translate(0.045, 0.048, 0)]),
  food: () => mergeGeometries([cyl(0.075, 0.06, 0.012, 0xf4f2ec, 0, 0, 0, 16), painted(new THREE.CapsuleGeometry(0.016, 0.09, 4, 8).rotateZ(Math.PI / 2), 0x9c4a22).translate(0, 0.03, 0.02), painted(new THREE.SphereGeometry(0.03, 10, 8).scale(1.2, 0.7, 1), 0xc98d4b).translate(0, 0.028, -0.032)])
};
const PLACES = [[0, 0], [0.13, 0.07], [-0.13, 0.07], [0.13, -0.08], [-0.13, -0.08], [0, 0.16], [0, -0.16], [0.21, 0]];

/** The bubble over a table: what it wants, and how long it will wait */
function bubble() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteNodeMaterial({ map, transparent: true, depthWrite: false }));
  s.scale.set(1.5, 0.75, 1); s.renderOrder = 6; s.visible = false;
  return { s, c, map, key: '' };
}
function drawBubble(b, o) {
  const left = Math.ceil(o.patience * 16), key = `${o.id}/${o.state}/${o.items.length}/${left}`;
  if (b.key === key) return;
  b.key = key;
  const g = b.c.getContext('2d'), W = 256, H = 128, wave = o.state === 'wave';
  g.clearRect(0, 0, W, H);
  g.fillStyle = wave ? '#ffffff' : '#12324f'; g.strokeStyle = o.patience < 0.3 ? '#ff5a48' : wave ? '#18b8c4' : '#6fe08f'; g.lineWidth = 7;
  g.beginPath(); g.roundRect(6, 6, W - 12, 92, 22); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(W / 2 - 14, 97); g.lineTo(W / 2, 122); g.lineTo(W / 2 + 14, 97); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (wave) { g.fillStyle = '#12324f'; g.font = '900 64px Helvetica, Arial'; g.fillText(o.round ? '!!' : '!', W / 2, 50); }
  else {
    const n = {}; for (const k of o.items) n[k] = (n[k] || 0) + 1;
    const list = Object.entries(n), w = W / (list.length + 0.4);
    list.forEach(([k, m], i) => {
      const x = w * (i + 0.7) - 18;
      g.fillStyle = COLOUR[k];
      if (k === 'food') { g.beginPath(); g.ellipse(x, 56, 24, 12, 0, 0, 7); g.fill(); g.fillStyle = '#8a3f1d'; g.beginPath(); g.roundRect(x - 26, 38, 52, 14, 7); g.fill(); }
      else { g.beginPath(); g.roundRect(x - 15, 32, 30, 44, 5); g.fill(); g.fillStyle = k === 'beer' ? '#fff8ea' : '#ffffff'; g.fillRect(x - 17, 25, 34, k === 'beer' ? 13 : 6); }
      g.fillStyle = '#fff'; g.font = '800 40px Helvetica, Arial'; g.fillText(m, x + 42, 54);
    });
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(30, 84, W - 60, 6); g.fillStyle = o.patience < 0.3 ? '#ff5a48' : '#4ade80'; g.fillRect(30, 84, (W - 60) * clamp(o.patience, 0, 1), 6);
  b.map.needsUpdate = true;
}

const festzelt = {
  setup(run) {
    styleOnce('festzelt-css', CSS);
    const cm = run.hooks.controllerManager, w = run.fzt = { t: 0, shown: [], splash: [], last: 0, say: 0, cheer: 0, beat: 0, tray: new THREE.Group(), flying: [] }, rig = cm.entities.person.rig;
    const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.35, emissive: 0x201c18 });
    w.geo = { beer: ITEM.beer(), punch: ITEM.punch(), food: ITEM.food() };
    const plate = new THREE.Mesh(mergeGeometries([cyl(0.29, 0.27, 0.014, 0x2a2d31, 0, 0, 0, 28), painted(new THREE.TorusGeometry(0.285, 0.011, 6, 28).rotateX(Math.PI / 2), 0xb9bec2).translate(0, 0.016, 0)]), mat);
    plate.castShadow = true; w.tray.add(plate);
    w.slots = PLACES.map(([x, z]) => { const m = new THREE.Mesh(w.geo.beer, mat); m.position.set(x, 0.015, z); m.visible = false; m.castShadow = true; w.tray.add(m); return m; });
    w.flying = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(w.geo.beer, mat); m.visible = false; run.group.add(m); return { m, t: 0, v: new THREE.Vector3() }; });
    run.group.add(w.tray);
    run.cleanups.push(() => { for (const g of Object.values(w.geo)) g.dispose(); });
    // the player's own arms: the walk as ever, then the hands under the tray
    w.arms = Object.assign(Object.create(Poser.prototype), { rig, saved: new Float32Array(rig.pose.length) });
    w.pose = (dt, p) => festzelt.pose(run, dt, p, cm);
    cm.personPoser = w.pose;
    run.cleanups.push(() => { if (cm.personPoser === w.pose) cm.personPoser = null; });
    // the guests in the aisles, those who wave from their tables
    const cast = w.cast = new Cast(run, SHIFT.guests.rush + 6), models = ['m02', 'f01', 'm04', 'f02', 'm02', 'f04', 'm04', 'f01'], dress = ['fan', 'own', 'greenJacket', 'fanScarf', 'own', 'fan'];
    w.guests = Array.from({ length: SHIFT.guests.rush }, (_, i) => cast.add({ model: models[i % 8], outfit: dress[i % 6], seed: 0.13 + i * 0.05, female: i % 2 === 1, tall: 0.96 + (i % 5) * 0.02 }));
    w.wavers = Array.from({ length: 6 }, (_, i) => ({ f: cast.add({ model: models[(i * 3 + 2) % 8], outfit: dress[(i * 2 + 1) % 6], seed: 0.5 + i * 0.07, female: (i * 3 + 2) % 2 === 1 }), o: null, k: 0 }));
    w.bubbles = Array.from({ length: BUBBLES }, () => { const b = bubble(); run.group.add(b.s); return b; });
    run.cleanups.push(() => { for (const b of w.bubbles) { b.map.dispose(); b.s.material.dispose(); } });
    // the counters: a ring on the floor where the tray is filled
    w.rings = STATIONS.map((s) => {
      const q = toWorld(s.x, s.z), m = new THREE.Mesh(new THREE.RingGeometry(SHIFT.reach - 0.42, SHIFT.reach - 0.28, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: COLOUR[s.id], transparent: true, opacity: 0.9, depthWrite: false }));
      m.position.set(q.x, groundHeight(q.x, q.z) + 0.19, q.z); run.group.add(m); return m;
    });
    // the display
    const hud = w.hud = rescueHud(run, [{ id: 'tray', label: 'Tray', colour: '#4ade80' }]), box = el('div', 'fzt');
    w.rows = Array.from({ length: SHIFT.head }, () => { const r = el('div', 'fzt-o'), what = el('span'), far = el('small'), bar = el('i'); r.append(what, far, bar); r.hidden = true; box.append(r); return { r, what, far, bar, key: '' }; });
    hud.root.append(box);
    run.hints([[['W', 'A', 'S', 'D'], 'walk: gently with a full tray'], [['Space'], 'shout: "Mind your backs!"']]);
    run.button('up', null);
    run.actions([{ id: 'fzt-shout', primary: true, label: 'Mind your backs!', icon: 'i-horn', keys: ['Space'], kbd: ['Space'], keyboard: false, hint: false, pad: 'a', run: () => festzelt.shout(run) }], { replace: false });
  },
  reset(run) {
    const w = run.fzt, g = run.state.game;
    w.hud.root.hidden = false; w.hud.clear(); run.workParticles?.clear();
    w.last = 0; w.cheer = 0; w.say = 0;
    g.guests.forEach((q, i) => { const p = toWorld(q.x, q.z); w.guests[i].place(p.x, p.z, HALL.yaw + q.yaw, floor); });
    for (const v of w.wavers) { v.o = null; v.f.shown = false; }
    for (const f of w.flying) f.m.visible = false;
    for (const b of w.bubbles) { b.s.visible = false; b.key = ''; }
  },
  key(run, e) {
    if (e.code !== 'Space' || run.phase === 'intro') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) festzelt.shout(run);
  },
  shout(run) {
    const g = run.state?.game;
    if (!g || !live(run)) return;
    if (!shout(g)) { run.fzt.hud.flash('Your voice needs a moment', '', 0.8); return; }
  },
  update(run, _ctx, dt, cm) {
    // slower with the tray, and it takes a step or two to stop: whoever lets go of W early keeps it level
    const w = run.fzt, g = run.state?.game, p = cm.entities.person;
    if (!g || cm.activeMode !== 'person') return;
    const most = walkPace(g), soft = g.tray.length ? 6 : 12;
    p.speed = clamp(p.speed, -most * 0.6, most);
    if (Math.abs(p.speed) < Math.abs(w.last)) p.speed = Math.sign(w.last) * Math.max(Math.abs(p.speed) * (Math.sign(p.speed) === Math.sign(w.last) ? 1 : 0), Math.abs(w.last) - soft * dt);
    w.last = p.speed;
  },
  /** The controllers' personPoser: walking as ever, the tray on the left hand */
  pose(run, dt, p, cm) {
    const w = run.fzt, g = run.state?.game, air = p.position.y - cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
    p.rig.update(dt, p.position.x, p.position.z, p.heading, (c, x, z, near) => c.getGroundHeight(x, z, 'person', near), cm, air > 0.02 ? air : 0);
    const sn = Math.sin(p.heading), cs = Math.cos(p.heading), bob = (p.rig.pose[5] - p.position.y - 0.95) * 0.5;
    w.tray.visible = !!g && run.phase !== 'intro';
    if (!w.tray.visible) return;
    // (on the left hand beside the shoulder, as waiters carry it: seen from behind, too)
    w.tray.position.set(p.position.x + cs * 0.4 + sn * 0.2, p.position.y + 1.4 + bob, p.position.z - sn * 0.4 + cs * 0.2);
    // (the lean is in the tent's frame: turned into the world's)
    const T = g.tilt, c = Math.cos(HALL.yaw), s = Math.sin(HALL.yaw), tx = T.x * c + T.z * s, tz = -T.x * s + T.z * c;
    _a.set(tz, 0, -tx); const lean = _a.length();
    w.tray.quaternion.setFromAxisAngle(lean > 1e-4 ? _a.divideScalar(lean) : _a.set(1, 0, 0), Math.min(0.5, lean)).multiply(_q.setFromEuler(_e.set(0, p.heading, 0)));
    _a.set(0, -0.035, 0).applyQuaternion(w.tray.quaternion).add(w.tray.position);
    w.arms.reach(0, _a, _b.set(cs * 0.5 - sn * 0.35, -1, -sn * 0.5 - cs * 0.35), 1);
    // (the other hand goes to the rim when it leans)
    const help = g.tray.length ? clamp((g.lean - 0.35) * 2.5, 0, 1) : 0;
    if (help > 0) { _a.set(-0.25, 0, 0.1).applyQuaternion(w.tray.quaternion).add(w.tray.position); w.arms.reach(1, _a, _b.set(-cs * 0.5, -1, sn * 0.5), help); }
  },
  after(run, ctx, dt, cm) {
    const w = run.fzt, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt; w.cheer = Math.max(0, w.cheer - dt);
    for (const e of g.events.splice(0)) festzelt.event(run, g, e, cm);
    // the guests on their way
    g.guests.forEach((q, i) => {
      const f = w.guests[i], p = toWorld(q.x, q.z);
      f.shown = q.on;
      if (!q.on) return;
      if (Math.hypot(p.x - f.x, p.z - f.z) > 2) f.place(p.x, p.z, HALL.yaw + q.yaw, floor);
      f.step(dt, p.x, p.z, HALL.yaw + q.yaw, floor);
      if (w.cheer > 0) for (const s of [0, 1]) f.reach(s, _a.set(p.x + (s ? -0.25 : 0.25), groundHeight(p.x, p.z) + 1.95 + 0.12 * Math.sin(w.t * 9 + i), p.z), waveElbow(_b, f, s), Math.min(1, w.cheer));
      else if (Math.hypot(ctx.x - p.x, ctx.z - p.z) < 4) f.look(dt, { x: ctx.x, y: ctx.y + 1.6, z: ctx.z });
    });
    // who waves: one stands up at the end of each table
    for (const v of w.wavers) if (v.o && !g.orders.includes(v.o)) v.o = null;
    for (const o of g.orders) {
      if (w.wavers.some((v) => v.o === o)) continue;
      const v = w.wavers.find((q) => !q.o);
      if (!v) break;
      const T = HALL_TABLES[o.table], p = toWorld(T.x + 0.45, T.z + 1.45);
      v.o = o; v.f.place(p.x, p.z, HALL.yaw + 0.3, floor); v.f.shown = true;
    }
    for (const v of w.wavers) {
      v.f.shown = !!v.o;
      if (!v.o) continue;
      const want = Math.atan2(ctx.x - v.f.x, ctx.z - v.f.z), d = want - v.f.yaw, y = groundHeight(v.f.x, v.f.z);
      v.f.step(dt, v.f.x, v.f.z, v.f.yaw + (d - Math.round(d / (Math.PI * 2)) * Math.PI * 2) * Math.min(1, dt * 4), floor);
      if (v.o.state === 'wave') v.f.reach(1, waveTarget(_a, v.f, y, w.t * (v.o.patience < 0.3 ? 1.7 : 1)), waveElbow(_b, v.f), 1);
      v.f.look(dt, { x: ctx.x, y: ctx.y + 1.6, z: ctx.z });
    }
    for (const f of w.cast.people) { const u = f.mesh.material.userData.lit; if (u) u.value = 0.4; } // (under the tent's lamps)
    w.cast.flush();
    if (run.marker) run.marker.visible = false; // (the bubbles and the rings at the counters show the way; the arrow in the card stays)
    w.bubbles.forEach((b, i) => {
      const o = g.orders[i];
      b.s.visible = !!o && run.phase !== 'intro';
      if (!b.s.visible) return;
      const T = HALL_TABLES[o.table], p = toWorld(T.x, T.z + 0.6), far = Math.hypot(ctx.x - p.x, ctx.z - p.z), k = clamp(far / 9, 0.55, 1.7);
      drawBubble(b, o); b.s.position.set(p.x, groundHeight(p.x, p.z) + 2.25 + 0.25 * k + (o.state === 'wave' ? 0.07 * Math.sin(w.t * 5 + i) : 0), p.z); b.s.scale.set(1.35 * k, 0.68 * k, 1);
    });
    // the tray, and what falls off it
    w.slots.forEach((m, i) => { const k = g.tray[i]; m.visible = !!k; if (k && m.geometry !== w.geo[k]) m.geometry = w.geo[k]; });
    for (const f of w.flying) {
      if (!f.m.visible) continue;
      f.v.y -= 9.8 * dt; f.m.position.addScaledVector(f.v, dt); f.m.rotation.x += dt * 7; f.m.rotation.z += dt * 4;
      const y = groundHeight(f.m.position.x, f.m.position.z) + 0.15;
      if (f.m.position.y > y) continue;
      f.m.visible = false;
      for (let i = 0; i < 14 * FX_SHARE; i++) particles(run).spawn({ x: f.m.position.x, y, z: f.m.position.z, vx: (Math.random() - 0.5) * 2.4, vy: 0.8 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 2.4, gravity: 9.8, life: 0.45, size0: 0.05, size1: 0.03, r: 0.95, g: 0.75, b: 0.35, alpha: 0.9 });
      tone(run, [[2700, 0, 0.05], [3900, 0.02, 0.09], [3300, 0.06, 0.12]], { type: 'triangle', level: 0.05 });
    }
    const want = wanted(g);
    STATIONS.forEach((s, i) => { const on = want[s.id] > 0; w.rings[i].visible = on; if (on) w.rings[i].material.opacity = 0.6 + 0.35 * Math.sin(w.t * 5); });
    run.workParticles?.update(dt, ctx.camera);
    if (run.phase !== 'intro') festzelt.draw(run, g, dt, ctx);
  },
  event(run, g, e) {
    const w = run.fzt, S = (x, c = '', s = 1.5) => w.hud.flash(x, c, s);
    if (e.kind === 'taken') { chime(run); S(e.o.round ? 'A round for everybody!' : 'Order taken', 'is-good', 1.1); }
    else if (e.kind === 'full') S('Three orders are all your head holds', 'is-bad', 1.4);
    else if (e.kind === 'load') tone(run, [[900 + g.tray.length * 70, 0, 0.05]], { level: 0.05 });
    else if (e.kind === 'put') tone(run, [[1250, 0, 0.04], [1700, 0.03, 0.06]], { level: 0.05 });
    else if (e.kind === 'served') { chime(run); S(e.tip > 30 ? msg('Cheers! Tip +{n}', 'Zum Wohl! Trinkgeld +{n}', { n: e.tip }) : 'Cheers!', e.tip > 120 ? 'is-gold' : 'is-good'); }
    else if (e.kind === 'spill') {
      S(msg('Spilt!  {p}', 'Verschüttet!  {p}', { p: e.points }), 'is-bad', 1.4);
      const f = w.flying.find((q) => !q.m.visible) || w.flying[0]; f.m.geometry = w.geo[e.item]; f.m.position.copy(w.tray.position).y += 0.08; f.m.visible = true;
      const T = toWorld(g.tilt.x, g.tilt.z), O = toWorld(0, 0); f.v.set((T.x - O.x) * 4, 1.1, (T.z - O.z) * 4);
    } else if (e.kind === 'bump') { S(e.hard ? 'Hey! Watch it!' : 'Oops, sorry', 'is-bad', 0.9); run.audio?.thump?.(e.hard ? 0.3 : 0.14); }
    else if (e.kind === 'shout') { S('Mind your backs!', e.n ? 'is-good' : '', 1); tone(run, [[330, 0, 0.12, 390], [390, 0.14, 0.26, 300]], { type: 'sawtooth', level: 0.05 }); }
    else if (e.kind === 'left') S(msg('A table has given up  {p}', 'Ein Tisch hat aufgegeben  {p}', { p: e.points }), 'is-bad', 1.5);
    else if (e.kind === 'rush') { S('Intermission: here they come!', 'is-gold', 3); rinkSound(run, 'horn'); }
    else if (e.kind === 'third') S('The third period begins', 'is-good', 2.4);
    else if (e.kind === 'goal') { S('GOAL for the HCD! One table wants a round', 'is-gold', 3.6); w.cheer = SHIFT.cheerS; rinkSound(run, 'horn'); rinkSound(run, 'cheer'); festzelt.confetti(run); }
    else if (e.kind === 'done') { S('Last orders!', 'is-gold', 3); rinkSound(run, 'cheer', 0.5); }
  },
  confetti(run) {
    const c = [[0.1, 0.25, 0.6], [0.95, 0.76, 0], [1, 1, 1]];
    for (let i = 0; i < 160 * FX_SHARE; i++) { const p = toWorld((Math.random() - 0.5) * 18, -14 + Math.random() * 26), [r, g, b] = c[i % 3]; particles(run).spawn({ x: p.x, y: groundHeight(p.x, p.z) + 3.4 + Math.random() * 1.8, z: p.z, vx: (Math.random() - 0.5) * 1.6, vy: 0.4, vz: (Math.random() - 0.5) * 1.6, gravity: 0.9, life: 2.6 + Math.random(), size0: 0.05, size1: 0.05, r, g, b, alpha: 1 }); }
  },
  draw(run, g, dt, ctx) {
    const w = run.fzt, lean = clamp(g.lean, 0, 1), n = g.tray.length;
    w.hud.update(dt, { points: g.points, mult: g.mult, rows: { tray: { f: n ? lean : 0, colour: lean > 0.75 ? '#ff7a6b' : lean > 0.5 ? '#ffc83d' : '#4ade80', low: n > 0 && lean > 0.75, text: `${n}/${SHIFT.tray}` } } });
    const T = taken(g);
    w.rows.forEach((r, i) => {
      const o = T[i];
      if (r.r.hidden !== !o) r.r.hidden = !o;
      if (!o) { r.key = ''; return; }
      const cnt = {}; for (const k of o.items) cnt[k] = (cnt[k] || 0) + 1;
      const key = `${o.id}/${o.items.join()}`, all = o.items.every((k) => g.tray.filter((q) => q === k).length >= cnt[k]);
      if (r.key !== key) { r.key = key; r.what.replaceChildren(...Object.entries(cnt).flatMap(([k, m]) => { const b = el('b', k); b.style.setProperty('--c', COLOUR[k]); b.title = t(NAME[k]); return [document.createTextNode(`${m}×`), b]; })); }
      r.r.classList.toggle('is-ready', all); r.r.classList.toggle('is-low', o.patience < 0.3);
      r.bar.style.transform = `scaleX(${clamp(o.patience, 0, 1).toFixed(3)})`;
      const q = toWorld(HALL_TABLES[o.table].x, HALL_TABLES[o.table].z), far = `${Math.round(Math.hypot(ctx.x - q.x, ctx.z - q.z))} m`;
      if (r.far.textContent !== far) r.far.textContent = far;
    });
  }
};

export const SPENGLER_FEATURES = { festzelt };
