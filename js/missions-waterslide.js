import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { t as tr } from './i18n.js';
import { painted } from './missions-props.js';
import { particles } from './missions-kit.js';
import { FX_SHARE, edgeSound, snowPuff, snowSpray } from './missions-fx.js';
import { Cast, POSES, between } from './mission-people.js';
import { blip } from './missions-local.js';
import { live, rescueHud } from './missions-blaulicht.js';
import { chime, num, tone, whistle } from './police-kit.js';
import { msg } from './messages.js';
import { COSTUMES, CONTEST, DEVICES, LANE, RIDE, act, doing, enough, laneAt, laneY, pick, rideOver, ridersLeft } from './missions-data-waterslide.js';

// js/missions-waterslide.js
// The runtime of the waterslide contest (js/missions-data-waterslide.js has the rules, js/event-closing.js the place): one
// feature, `basin`. The six riders with what they ride and wear, the spray, the fall into the water; the player's own ride with the
// game's camera behind; on the water a little level shows how the body stands. A and D pick and steer, Space pushes off and waves.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => a + (b - a) * k;
const UP = new THREE.Vector3(0, 1, 0), WEST = -Math.PI / 2;
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const DRESS = ['slideTrunks', 'slideBanana', 'slideMarmot'], MODELS = ['m02', 'f01', 'm04', 'f02', 'm02', 'm04'];
const CSS = `
.wsl{position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:13;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:8px;color:#fff;font:700 15px/1.25 system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.7)}
.wsl-pick{display:grid;gap:6px;padding:10px 18px;border-radius:14px;background:rgba(8,28,52,.78);min-width:240px;text-align:center}
.wsl-pick b{font-size:19px}.wsl-pick small{font-weight:600;opacity:.8}
.wsl-ball{position:relative;left:210px;width:128px;height:128px;border-radius:50%;background:radial-gradient(circle,rgba(31,155,224,.35),rgba(8,28,52,.78));border:3px solid rgba(255,255,255,.75)}
.wsl-ball i{position:absolute;left:50%;top:calc(50% + 14px);width:46px;height:46px;margin:-23px;border-radius:50%;border:3px dashed #4ade80}
.wsl-ball span{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px;border-radius:50%;background:#4ade80;box-shadow:0 0 0 3px rgba(0,0,0,.35)}
.wsl-list{position:fixed;right:18px;top:50%;transform:translateY(-50%);z-index:12;pointer-events:none;padding:10px 14px;border-radius:12px;background:rgba(8,28,52,.72);color:#fff;font:650 14px/1.6 system-ui,sans-serif}
.wsl-list div{display:flex;gap:10px;justify-content:space-between}.wsl-list .out{opacity:.45;text-decoration:line-through}.wsl-list .me{color:#ffd84a}
.wsl [hidden],.wsl-list[hidden],.wsl[hidden]{display:none}
@media (max-width:900px),(pointer:coarse){.wsl{bottom:calc(20px + env(safe-area-inset-bottom))}.wsl-ball{left:min(130px,24vw);bottom:40px;width:104px;height:104px}.wsl-list{font-size:11px;line-height:1.45;padding:5px 9px;top:calc(142px + env(safe-area-inset-top));transform:none;right:18px}.wsl-pick{min-width:200px;padding:8px 12px}}`;
const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };

/** What is ridden, lying along +z, its top at y 0 */
function deviceGeometry(id) {
  const box = (w, h, d, x, y, z, hex, rx = 0) => painted(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), hex);
  let list;
  if (id === 'board') list = [box(0.28, 0.018, 1.16, 0, 0.09, 0, 0x7a3fc2), box(0.27, 0.017, 0.24, 0, 0.118, 0.68, 0xf0c419, -0.26), box(0.27, 0.017, 0.24, 0, 0.118, -0.68, 0xf0c419, 0.26), box(0.24, 0.05, 0.13, 0, 0.12, 0.26, 0x17181b), box(0.24, 0.05, 0.13, 0, 0.12, -0.26, 0x17181b)];
  else if (id === 'ski') list = [-0.13, 0.13].flatMap((x) => [box(0.08, 0.016, 1.5, x, 0.09, 0.05, 0x1f9be0), box(0.09, 0.015, 0.22, x, 0.117, 0.89, 0xffffff, -0.26), box(0.07, 0.04, 0.3, x, 0.11, 0, 0x17181b)]);
  else list = Array.from({ length: 5 }, (_, i) => painted(new THREE.CapsuleGeometry(0.085, 1.62, 4, 10).rotateX(Math.PI / 2).translate((i - 2) * 0.155, 0.09, 0.1), i % 2 ? 0xffffff : 0xe8452f)).concat(painted(new THREE.CapsuleGeometry(0.11, 0.6, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.17, -0.72), 0xffd23a));
  return mergeGeometries(list.map((g) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'color'].includes(k)) o.deleteAttribute(k); return o; }));
}

const basin = {
  setup(run) {
    const cm = run.hooks.controllerManager, person = cm.entities.person;
    const w = run.basin = { t: 0, wave: false, saved: { chaseDistance: person.chaseDistance, chaseHeight: person.chaseHeight }, spray: { acc: 0 } };
    const geos = Object.fromEntries(DEVICES.map((d) => [d.id, deviceGeometry(d.id)])), mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.4 });
    w.cast = new Cast(run, 8);
    // (the player in each costume, so that a change shows at once; the rivals in theirs)
    const make = (dress, model, seed, female) => ({ f: w.cast.add({ model, outfit: dress, seed, female }), dev: Object.fromEntries(DEVICES.map((d) => { const m = new THREE.Mesh(geos[d.id], mat); m.castShadow = true; m.visible = false; run.group.add(m); return [d.id, m]; })), spray: { acc: 0 }, sink: 0 });
    w.me = DRESS.map((d, i) => make(d, 'm02', 0.31 + i * 0.01, false));
    w.rivals = [0, 1, 2, 3, 4].map((i) => make(DRESS[[0, 0, 1, 0, 2][i]], MODELS[i], 0.12 + i * 0.17, i === 1 || i === 3));
    run.cleanups.push(() => { for (const g of Object.values(geos)) g.dispose(); mat.dispose(); });
    w.line = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, LANE.half * 2), new THREE.MeshBasicNodeMaterial({ color: '#e0261d' })); run.group.add(w.line);
    // the level, the choice, the list
    if (!document.getElementById('wsl-css')) { const s = el('style'); s.id = 'wsl-css'; s.textContent = CSS; document.head.append(s); }
    w.root = el('div', 'wsl', document.body); w.pickBox = el('div', 'wsl-pick', w.root); w.ball = el('div', 'wsl-ball', w.root); el('i', '', w.ball); w.dot = el('span', '', w.ball); w.list = el('div', 'wsl-list', document.body);
    run.cleanups.push(() => { w.root.remove(); w.list.remove(); });
    w.hud = rescueHud(run, [{ id: 'speed', label: 'Speed', colour: '#7cc4ff' }, { id: 'carry', label: 'Will it carry?', colour: '#4ade80' }], { mult: false });
    run.hints([[['A', 'D'], 'device · steer · stay upright'], [['W', 'S'], 'costume · tuck · lean forward and back'], [['Space'], 'ready · push off · wave on the water']]);
    run.button('up', null);
    const label = () => ({ pick: 'Ready', rivals: 'Hurry on', push: 'Push!', run: 'Push!', water: 'Wave' })[doing(run.state?.game || { phase: 'pick' })] || 'Ready';
    run.actions([{ id: 'slide-act', kind: 'hold', primary: true, label, touchLabel: label, icon: 'i-hand', keys: ['Space'], kbd: ['Space'], keyboard: false, hint: false, pad: 'a', run: (on) => basin.act(run, on) }], { replace: false });
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') w.wave = false; });
    w.drive = (dt) => basin.drive(run, dt, cm); cm.personDriver = w.drive;
    run.cleanups.push(() => { if (cm.personDriver === w.drive) cm.personDriver = null; });
  },
  reset(run) {
    const w = run.basin, cm = run.hooks.controllerManager, p = cm.entities.person;
    w.hud.root.hidden = false; w.hud.clear(); run.workParticles?.clear(); w.wave = false; w.said = ''; w.was = { x: 0, y: 0 }; w.listed = ''; w.picked = '';
    cm.personDriver = w.drive; cm.setEntityHidden('person', true); p.chaseDistance = 6.2; p.chaseHeight = 2.4;
    for (const o of [...w.me, ...w.rivals]) { o.sink = 0; o.gone = null; }
  },
  teardown(run) {
    const w = run.basin, cm = run.hooks.controllerManager, p = cm.entities.person;
    cm.personDriver = null; cm.setEntityHidden('person', cm.activeMode !== 'person'); Object.assign(p, w.saved); p.slopePitch = 0; p.speed = 0;
    // (off the lane, onto the meadow beside the jury)
    const q = laneAt(LANE.l + LANE.pool + 6, -8.5); p.position.set(q.x, cm.getGroundHeight(q.x, q.z, 'person'), q.z);
    w.root.hidden = w.list.hidden = true; w.hud.root.hidden = true;
  },
  key(run, e) {
    if (e.code !== 'Space' || run.phase === 'intro') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat) basin.act(run, true);
  },
  act(run, on) {
    const w = run.basin, g = run.state?.game;
    w.wave = on;
    if (!on || !g || !live(run)) return;
    // (the first step of the mission's clock may be this key)
    act(g);
  },
  /** The controllers' personDriver: the player stands and rides where the rules say */
  drive(run, dt, cm) {
    const w = run.basin, g = run.state?.game, p = cm.entities.person, k = cm.keys;
    if (!g) return;
    const x = clamp(num(k.right) - num(k.left), -1, 1), y = clamp(num(k.forward) - num(k.backward), -1, 1), sig = run.state.input, W = w.was ||= { x: 0, y: 0 };
    if (g.phase === 'pick' && run.phase !== 'intro') {
      const dx = Math.abs(x) > 0.55 && Math.abs(W.x) <= 0.55 ? Math.sign(x) : 0, dy = Math.abs(y) > 0.55 && Math.abs(W.y) <= 0.55 ? Math.sign(y) : 0;
      if (dx || dy) pick(g, dx, -dy);
    }
    W.x = x; W.y = y; sig.x = x; sig.y = y; sig.wave = w.wave;
    w.aside = mix(w.aside || 0, g.phase === 'rivals' ? 1.9 : 0, 1 - Math.exp(-dt * 3)); // (beside the line while the others start)
    const r = g.ride, at = basin.spot(g, r, w.aside), fast = r && !rideOver(r) && g.phase === 'mine';
    p.position.set(at.x, at.y, at.z); run.lastPos?.copy(p.position); /* (back to the start: no teleport) */ p.heading = WEST - (fast ? clamp((r.vu || 0) * 0.08, -0.25, 0.25) : 0); p.speed = fast ? r.v : 0; p.verticalVel = 0;
    const slope = at.s < LANE.l ? Math.atan(LANE.grade) : 0; p.slopePitch = mix(p.slopePitch || 0, slope, Math.min(1, dt * 3));
  },
  /** Where the player is: at the line, on the ride, gliding out or in the water */
  spot(g, r, aside = 0) {
    if (!r) { const s = LANE.l - RIDE.runs[g.round], q = laneAt(s, aside); return { ...q, s, y: laneY(s) }; }
    let s = r.s;
    if (g.phase === 'show' && r.state === 'out') s += (LANE.end - 4 - s) * (1 - Math.exp(-g.T * 1.1));
    return { ...laneAt(s, r.u + (r.state === 'gate' ? aside : 0)), s, y: laneY(s) };
  },
  after(run, ctx, dt) {
    const w = run.basin, g = run.state?.game;
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt;
    for (const e of g.events.splice(0)) basin.event(run, g, e);
    w.me.forEach((o, i) => { if (i !== g.costume) basin.hide(o); });
    const mine = w.me[g.costume], at = basin.spot(g, g.ride, w.aside);
    basin.figure(run, mine, g.ride || { s: at.s, u: 0, v: 0, vu: 0, p: 0, q: 0, state: 'gate', wave: 0, dev: DEVICES[g.dev] }, at, dt, g.phase === 'show' ? g.T : 0);
    // the player's skis bite, the rivals' too
    if (g.ride && g.phase === 'mine' && g.ride.state === 'run') { const r = g.ride, body = basin.body(r, at); snowSpray(particles(run), body, dt, w.spray, 1, 1); edgeSound(run, body); } else edgeSound(run, { vx: 0, vy: 0, vz: 0 });
    g.rivals.forEach((r, i) => {
      const o = w.rivals[i];
      if (!r.ride) { basin.hide(o); o.gone = null; return; }
      const end = rideOver(r.ride); o.gone = end ? (o.gone ?? 0) + dt : null;
      if (end && o.gone > 3.2) { basin.hide(o); return; }
      const s = r.ride.state === 'out' ? r.ride.s + (LANE.end - 3 - r.ride.s) * (1 - Math.exp(-(o.gone || 0) * 1.3)) : r.ride.s, q = laneAt(s, r.ride.u + (r.ride.state === 'out' ? (o.gone || 0) * (i % 2 ? 0.9 : -0.9) : 0));
      basin.figure(run, o, r.ride, { ...q, s, y: laneY(s) }, dt, o.gone || 0);
      if (r.ride.state === 'run') snowSpray(particles(run), basin.body(r.ride, { ...q, y: laneY(s) }), dt, o.spray, 1, 1);
    });
    w.cast.flush();
    const start = LANE.l - RIDE.runs[g.round], q = laneAt(start + 0.7, 0); w.line.position.set(q.x, laneY(start + 0.7) + 0.02, q.z); w.line.rotation.z = Math.atan(LANE.grade);
    run.workParticles?.update(dt, ctx.camera);
    basin.panels(run, g, dt);
  },
  body: (r, at) => ({ x: at.x, y: at.y, z: at.z, vx: -r.v, vy: -r.v * LANE.grade, vz: -(r.vu || 0), heading: WEST, lean: clamp((r.vu || 0) * 0.12, -0.5, 0.5), brake: 0, skid: Math.abs(r.vu || 0) * 0.6, airborne: false, crashT: 0, deep: Math.abs(r.u) > LANE.half ? 0.8 : 0 }),
  hide(o) { o.f.shown = false; o.sink = 0; for (const m of Object.values(o.dev)) m.visible = false; },
  figure(run, o, r, at, dt, after) {
    const w = run.basin, id = r.dev.id, onLane = at.s < LANE.l, wet = r.state === 'sunk' || r.state === 'fell', water = r.state === 'water';
    o.f.shown = true;
    for (const [k, m] of Object.entries(o.dev)) m.visible = k === id;
    o.sink = mix(o.sink, wet ? 1 : 0, 1 - Math.exp(-dt * (wet ? 5 : 20)));
    // the frame: down the lane, leaning with the balance; under the water with whoever fell
    const slope = onLane ? Math.atan(LANE.grade) : 0, calm = r.state === 'out' ? Math.exp(-after * 3) : 1, p = clamp(r.p || 0, -1.2, 1.2) * calm, q = clamp(r.q || 0, -1.2, 1.2) * calm, side = clamp((r.vu || 0) * 0.07, -0.3, 0.3);
    const bob = water ? Math.sin(w.t * 9 + r.s) * 0.02 : 0, y = at.y + (water ? 0.02 - 0.05 * clamp(1 - (r.v - r.dev.sink) / 3, 0, 1) : 0) + bob - o.sink * (id === 'mat' ? 0.55 : 0.85);
    const yaw = WEST - side, D = o.dev[id];
    _q.setFromEuler(_e.set(slope + (water ? -0.05 - p * 0.16 : 0), yaw, water ? q * 0.2 : side * 0.5));
    D.position.set(at.x, wet ? at.y - 0.02 + Math.sin(w.t * 3) * 0.02 : y - 0.07, at.z); D.quaternion.copy(_q);
    if (wet) { _q2.setFromAxisAngle(UP, after * 0.35 + 0.6); D.quaternion.multiply(_q2); }
    // the body
    const fall = wet ? Math.min(1, after * 4) : 0, lean = _q.setFromEuler(_e.set(slope * 0.4 - p * 0.55 * (1 - fall), yaw, (q * 0.7 + side) * (1 - fall))), tuck = r.state === 'run' && at.s < LANE.l ? clamp(o === w.me[run.state.game.costume] ? run.state.input.y : 1, 0, 1) : 0;
    let pose = POSES.ski, ground = _q2.copy(D.quaternion);
    if (wet) { pose = POSES.stand; ground = lean; }
    else if (id === 'board') { pose = tuck > 0 ? between(POSES.board, { ...POSES.board, hip: [0, 0.6, -0.12], hipR: [0.5, 0.3, 0] }, tuck) : POSES.board; const turn = new THREE.Quaternion().setFromAxisAngle(UP, -Math.PI / 2); ground = ground.multiply(turn); lean.multiply(turn); }
    else if (id === 'mat') pose = POSES.sit;
    else if (tuck > 0) pose = between(POSES.ski, POSES.tuck, tuck);
    // the hands: out for the balance on the water, one up to wave; both up for joy or for help
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -fz, rz = fx, up = r.state === 'out' ? clamp(after * 2, 0, 1) : wet ? clamp((after - 0.5) * 2, 0, 1) : 0, out = water ? 1 : 0, wave = water ? r.wave || 0 : 0;
    const lift = id === 'mat' && !wet ? 0.14 : 0, sit = id === 'mat' && !wet ? 0.75 : 0;
    o.f.strike(pose, at.x, y + lift, at.z, ground, { lean });
    if (up + out > 0.01) for (const i of [0, 1]) {
      const e = i ? 1 : -1, swing = Math.sin(w.t * 7 + i * 2) * 0.12, h = 1.25 - sit + (i ? wave : 0) * 0.6 + up * 0.6 + q * e * -0.35 + swing * (up || (i ? wave : 0.3)), side2 = 0.72 - 0.35 * up - (i ? wave * 0.3 : 0);
      o.f.reach(i, _a.set(at.x + rx * e * side2 + fx * 0.15, y + lift + h, at.z + rz * e * side2 + fz * 0.15), _b.set(rx * e * 0.5, -0.8, rz * e * 0.5), Math.max(up, out));
    }
    // the fan of water either side, the wake
    if (!water) return;
    o.wake = (o.wake || 0) + dt * FX_SHARE * r.v * 14;
    while (o.wake > 1) {
      o.wake--; const e = Math.random() < 0.5 ? -1 : 1, v = r.v * (0.16 + Math.random() * 0.3);
      particles(run).spawn({ x: at.x + 0.3, y: at.y + 0.05, z: at.z + e * 0.2, vx: -r.v * 0.45, vy: 1 + Math.random() * r.v * 0.28, vz: e * v, gravity: 9, life: 0.45 + Math.random() * 0.4, size0: 0.07, size1: 0.24, r: 0.8, g: 0.92, b: 1, alpha: 0.75 });
    }
  },
  splash(run, s, u, n) {
    const q = laneAt(s, u);
    for (let i = 0; i < n * FX_SHARE; i++) { const a = Math.random() * Math.PI * 2, v = 0.8 + Math.random() * 3.2; particles(run).spawn({ x: q.x, y: LANE.water + 0.05, z: q.z, vx: Math.cos(a) * v - 1.5, vy: 2 + Math.random() * 4.5, vz: Math.sin(a) * v, gravity: 9.8, life: 0.7 + Math.random() * 0.6, size0: 0.09, size1: 0.3, r: 0.82, g: 0.93, b: 1, alpha: 0.85 }); }
  },
  panels(run, g, dt) {
    const w = run.basin, on = run.phase !== 'intro', d = doing(g), r = g.ride;
    if (d !== w.said) { w.said = d; run.hooks.actions?.notify(); }
    w.root.hidden = !on || !(d === 'pick' || d === 'water'); w.pickBox.hidden = d !== 'pick'; w.ball.hidden = d !== 'water'; w.list.hidden = !on || d === 'pick';
    if (!on) return;
    if (d === 'pick') {
      const D = DEVICES[g.dev], C = COSTUMES[g.costume], key = `${D.id}|${C.id}`, x = (v) => `×${v.toFixed(1)}`;
      if (key !== w.picked) {
        w.picked = key; w.pickBox.replaceChildren();
        for (const [a, b, o, k] of [['◀', '▶', D, 'What you ride'], ['▲', '▼', C, 'What you wear']]) { el('small', '', w.pickBox).textContent = tr(k); el('b', '', w.pickBox).textContent = `${a} ${tr(o.name[0])} ${b}`; }
        el('small', '', w.pickBox).textContent = `${tr('Style')} ${x(D.style * C.style)}`;
      }
    } else if (d === 'water') {
      const off = Math.abs(r.p - RIDE.best) + Math.abs(r.q) * 0.7;
      w.dot.style.transform = `translate(${(clamp(r.q, -1, 1) * 54).toFixed(1)}px,${(clamp(r.p, -1, 1) * 54).toFixed(1)}px)`; w.dot.style.background = off < 0.25 ? '#4ade80' : off < 0.55 ? '#ffc83d' : '#ff6a5a';
    }
    const list = g.rivals.map((o) => [o.name, o.out ? 'out' : '', o.out ? '' : o.result === 'out' ? '✓' : o.result ? '💦' : '']).concat([[tr('You'), 'me', r?.state === 'out' ? '✓' : r && rideOver(r) ? '💦' : '']]), key = JSON.stringify(list);
    if (key !== w.listed) { w.listed = key; w.list.replaceChildren(...list.map(([n, c, s]) => { const e = el('div', c); el('span', '', e).textContent = n; el('span', '', e).textContent = s; return e; })); }
    const k = r && g.phase === 'mine' && r.state !== 'gate' ? enough(r) : 0;
    w.hud.update(dt, { points: g.points, rows: {
      speed: { f: r && g.phase === 'mine' ? r.v / 12 : 0, text: r && g.phase === 'mine' ? `${Math.round(r.v * 3.6)} km/h` : '–' },
      carry: { f: k, colour: k > 0.62 ? '#4ade80' : k > 0.5 ? '#ffc83d' : '#ff6a5a', text: k ? tr(k > 0.62 ? 'yes' : k > 0.5 ? 'barely' : 'no') : '–' }
    } });
  },
  event(run, g, e) {
    const w = run.basin, S = (x, c = '', s = 1.6) => w.hud.flash(x, c, s);
    if (e.kind === 'pick') tone(run, [[620, 0, 0.05]], { level: 0.06 });
    else if (e.kind === 'round') { whistle(run); S(msg('Round {n}: {m} m of run-in', 'Runde {n}: {m} m Anlauf', { n: e.n, m: e.len }), 'is-gold', 2.2); }
    else if (e.kind === 'mine') { chime(run); S(ridersLeft(g) === 2 ? 'You and one other. Go!' : 'Your turn!', 'is-good', 1.8); }
    else if (e.kind === 'push') { const q = basin.spot(g, g.ride); snowPuff(particles(run), q.x + 0.4, q.y, q.z, 5, 1, 0); blip(run, 'pock'); S(e.on > 0.75 ? 'Good push!' : e.on > 0.4 ? 'Push' : 'Too hasty', e.on > 0.75 ? 'is-good' : '', 0.7); }
    else if (e.kind === 'splash') { basin.splash(run, LANE.l + 0.6, g.ride.u, 26); blip(run, 'splash'); S('Lean back!', '', 0.9); }
    else if (e.kind === 'fell' || e.kind === 'sunk') { basin.splash(run, g.ride.s, g.ride.u, 60); blip(run, 'splash'); }
    else if (e.kind === 'across') { chime(run); S(msg('Dry across!  +{p}', 'Trocken drüben!  +{p}', { p: e.points }), 'is-gold', 2.4); }
    else if (e.kind === 'wet') { chime(run, false); S({ nose: 'Over the front!', back: 'Sat down in it!', side: 'Tipped over!', sunk: 'Too slow: glug, glug …' }[e.how], 'is-bad', 2.4); }
    else if (e.kind === 'again') { whistle(run); S('The crowd wants to see that again: one more try!', 'is-good', 2.6); }
    else if (e.kind === 'rivalEnd' && e.how !== 'out') { basin.splash(run, e.r.ride.s, e.r.ride.u, 36); blip(run, 'splash'); S(msg('{n} is in the water', '{n} liegt im Wasser', { n: e.r.name }), '', 1.4); }
    else if (e.kind === 'done') S(e.place === 1 ? msg('The last one dry! The ham is yours  +{p}', 'Als Letzter trocken! Der Schinken gehört dir  +{p}', { p: e.points }) : msg('Place {n} of {m}  +{p}', 'Rang {n} von {m}  +{p}', { n: e.place, m: CONTEST.rivals + 1, p: e.points }), e.place === 1 ? 'is-gold' : '', 4);
  }
};

export const WATERSLIDE_FEATURES = { basin };
