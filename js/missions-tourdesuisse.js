import * as THREE from 'three/webgpu';
import { rinkSound } from './missions-ice.js';
import { closeRoad as wideBerth, live, num } from './missions-blaulicht.js';
import { missionPanel } from './hud-kit.js';
import { msg } from './messages.js';
import { BIKE_KINDS, TRAFFIC_FRAMES, createBikeTraffic } from './bicycles.js';
import { crossingSites } from './level-crossing-sites.js';
import { KIT, RIDER_GRIP, riderShape } from './bike-riders.js';
import { PersonRig } from './pedestrians.js';
import { peopleCrowd } from './character/street.js';
import { seenFromInside } from './character/in-game.js';
import { upright } from './cockpit-specs.js';
import { chosenFigure } from './player-figure.js';
import { QUALITY } from './quality.js';
import { t } from './i18n.js';
import { BENDS, LINE_S, RIDERS, TDS, TDS_TEXT, WAY, bendAt, bestAt, createRace, gradeAt, nextBend, placeNow, pointsNow, raceClock, RACE_BEFORE, stepRace, toGo, wayPoint } from './missions-data-tourdesuisse.js';

// js/missions-tourdesuisse.js
// (hud-kit)
// The runtime of the breakaway at the Tour de Suisse (js/missions-data-tourdesuisse.js has the race): one feature, `breakaway`.
// The player's bike is the game's own cyclist on a racing bike, moved along the way by the race (js/controllers.js: the bike's
// `driver`), so the game's camera, cluster and touch controls go with it. The four others and the field are drawn like the
// traffic's cyclists (js/bicycles.js, js/pedestrians.js), in their teams' jerseys. On the road: the best line before a bend, in
// green, yellow or red by the speed. The streets of the way are closed for the traffic and the buses until the run is over;
// what stands at the finish is the event's (js/event-tour.js).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (r, dt) => 1 - Math.exp(-r * dt);
const _d = new THREE.Object3D(), _p = {}, _c = new THREE.Color();
const ROAD = BIKE_KINDS.indexOf('road');
/** The jerseys: the four who are away, then the field's teams */
const JERSEYS = [...RIDERS.map((r) => r.colour), 0x29a9d8, 0x1f8a50, 0x23262b, 0x7a4f8c, 0xf5dc1e, 0xd6d8da, 0xf5dc1e];
const FIELD = QUALITY.mobile ? 18 : 44, FIELD_NEAR = QUALITY.mobile ? 150 : 260;
const G = (run) => run.state?.game;

/** The ribbon of the best line through a bend, from where one has to begin to brake */
function lineOf(b, height) {
  const pos = [], idx = [], s0 = b.s0 - 75, s1 = b.s1 + 14, n = Math.ceil((s1 - s0) / 3);
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n, w = 0.17 * Math.min(1, i / 5, (n - i) / 3);
    for (const k of [1, -1]) { const p = wayPoint(s, bestAt(s) + k * w, _p); pos.push(p.x, height(p.x, p.z) + 0.045, p.z); }
    if (i < n) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}

const breakaway = {
  // (a touch screen keeps its stick and its pedals)
  ownControls: () => !document.body.classList.contains('touch-enabled'),
  setup(run) {
    const cm = run.hooks.controllerManager, bike = cm.entities.cyclist, height = (x, z, y) => cm.getGroundHeight(x, z, 'cyclist', y);
    const w = run.tds = { height, attack: false, tuck: false, back: false, t: 0, stand: 0, low: 0, pose: [], field: [], cheer: 0, shut: 0, bank: 0, fall: 0 };
    // --- the others and the field
    w.bikes = createBikeTraffic(4 + FIELD);
    const make = (i, team, paint) => {
      const h = (k) => { const v = Math.sin(i * 91.3 + k * 47.9) * 23421.6; return v - Math.floor(v); };
      return { rig: new PersonRig({ seed: i * 2.414 + 0.37, scale: 0.98 + h(1) * 0.06, girth: 0.78 + h(2) * 0.1, hair: h(3) * 0.3, grip: RIDER_GRIP, kit: KIT.RACE + 1 + team }), tint: new THREE.Color(paint), crank: h(4) * 6, spin: 0, stand: 0, low: h(5) * 0.3, bank: 0, y: null, rate: 9 + h(6) * 1.4 };
    };
    w.pose = RIDERS.map((r, i) => make(i, i, r.bike));
    w.me = make(5, JERSEYS.length - 1, 0); // (the player's rider, in the leader's yellow; the bike is the game's)
    w.crowd = peopleCrowd(5 + FIELD, {
      role: 'racers', tint: (r) => [JERSEYS[r.kit - KIT.RACE - 1], -1, r.seed % 1 < 0.5 ? 0xf1f1ee : JERSEYS[r.kit - KIT.RACE - 1], -1],
      me: { rig: w.me.rig, id: chosenFigure(), occasion: 'bike', wear: { top: 'jersey', topColours: [JERSEYS[JERSEYS.length - 1], 0x17191c, 0xffffff], bottom: 'shorts', bottomColours: [0x17181b, 0x17181b], shoes: 'sneakers', shoeColours: [0xf0f0ee, 0xf0f0ee], hat: 'bikeHelmet' } },
      farDistance: 34, dress: { riders: true, team: JERSEYS }, shape: riderShape
    });
    for (const m of [...w.bikes.meshes, ...w.crowd.meshes]) run.group.add(m);
    // (the field: four abreast, a little untidy, a pointed head)
    for (let i = 0; i < FIELD; i++) {
      const q = make(i + 9, 4 + (i * 7) % 6, [0x17181a, 0xd6d8da, 0x1f4f8f, 0xa81e22][i % 4]), row = Math.floor((i + 2) / 4), k = (i + 2) % 4;
      w.field.push({ ...q, back: row * 2.15 + (k % 2) * 0.9 + (i * 0.37) % 0.6, off: (k - 1.5) * 1.15 + Math.sin(i * 5.1) * 0.22, push: 0 });
    }
    w.frame = { ...TRAFFIC_FRAMES[ROAD], footDown: 0, look: 0, stand: 0 };
    // --- the lines through the bends
    w.lines = BENDS.map((b) => { const m = new THREE.Mesh(lineOf(b, height), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); m.visible = false; m.renderOrder = 2; run.group.add(m); return m; });
    // --- the bike
    const look = bike.bikeLook || null;
    cm.setBikeKind?.('road', 0xf5dc1e);
    bike.ownRider = true;
    bike.driver = (dt, m) => breakaway.drive(run, bike, dt, m);
    run.cleanups.push(() => {
      bike.driver = null; bike.posture = null; bike.leanAngle = 0; bike.speed = 0; bike.leanPivot.rotation.z = 0; bike.ownRider = false;
      cm.setBikeKind?.(look?.kind || 'ebike', look?.paint ?? null);
      const cam = run.hooks.cameraSystem; if (cam) { cam.lookShare = 0; cam.orbitYawOffset = 0; }
    });
    run.cleanups.push(() => { raceClock.at = null; });
    breakaway.close(run);
    // --- the display and the controls
    w.hud = missionPanel(run, { mult: false, hidden: true, stats: [{ id: 'place', label: msg('Place', 'Rang') }, { id: 'far', label: msg('To go', 'Noch') }, { id: 'field', label: 'Field' }], rows: [{ id: 'legs', label: 'Strength', tone: 'ok' }, { id: 'wind', label: 'Shelter', tone: 'info' }] });
    run.button('up', null);
    run.actions([
      { id: 'tds-attack', role: 'act', kind: 'hold', label: 'Attack, sprint', touchLabel: 'Attack', icon: 'i-press', glyph: '»', keyboard: false, run: (on) => { w.attack = !!on; } },
      { id: 'tds-low', role: 'low', primary: true, kind: 'hold', label: 'Get low', touchLabel: () => msg('Duck', 'Ducken'), icon: 'i-chevron-down', keyboard: false, run: (on) => { w.tuck = !!on; } },
      { id: 'tds-back', role: 'look', kind: 'hold', label: 'Look back', touchLabel: 'Back', icon: 'i-eye', keyboard: false, run: (on) => { w.back = !!on; } },
      { kind: 'hint', kbd: ['W'], label: 'pedal' }, { kind: 'hint', kbd: ['S'], label: 'brake' }, { kind: 'hint', kbd: ['A', 'D'], label: 'your line on the road' }
    ], { replace: true });
    // (held keys: from the page itself, so that a key let go of elsewhere does not stick)
    const keys = { Space: 'attack', KeyQ: 'tuck', ShiftLeft: 'tuck', ShiftRight: 'tuck', KeyC: 'back' }; // (Shift: getting low before it was Q)
    const on = (e) => { const k = keys[e.code]; if (!k || run.phase === 'intro' || e.target?.closest?.('input, textarea')) return; if (e.type === 'keydown' && live(run)) { e.preventDefault(); w[k] = true; } else if (e.type === 'keyup') w[k] = false; };
    const off = () => { w.attack = w.tuck = w.back = false; };
    addEventListener('keydown', on); addEventListener('keyup', on); addEventListener('blur', off);
    run.cleanups.push(() => { removeEventListener('keydown', on); removeEventListener('keyup', on); removeEventListener('blur', off); });
    run.vehiclePanel({ mode: 'cyclist', label: 'Racing bike', speed: () => G(run)?.me.v || 0, topSpeedKmh: 100 });
  },
  /** The streets of the way are free of the traffic and of the buses while the run lasts */
  close(run) {
    const { traffic, vbd, eventWorld } = run.hooks, pts = [];
    for (let s = 0; s <= WAY.length; s += 12) { const p = wayPoint(s, 0, {}); pts.push({ x: p.x, z: p.z }); }
    const others = Array.isArray(eventWorld?.closures) ? eventWorld.closures : [];
    traffic?.setClosures?.([...others, { street: 'the race', pts }]);
    vbd?.setClosure?.({ pts, r: 11 });
    // the level crossing of the RhB: no train between the five and the field
    const near = crossingSites().map((c) => ({ c, s: pts.findIndex((q) => Math.hypot(q.x - c.x, q.z - c.z) < 14) * 12 })).filter((c) => c.s > 0 && Number.isFinite(c.c.south) && Number.isFinite(c.c.north));
    run.rails = near[0] || null;
    run.cleanups.push(() => run.hooks.rhb?.keepFree?.(null));
    run.cleanups.push(() => { traffic?.setClosures?.(others); vbd?.setClosure?.(null); wideBerth(run, { x: 0, z: 0, near: 0, far: 0 }, false); });
  },
  reset(run) {
    run.audio.prepareApplause();
    const w = run.tds;
    run.state.game = createRace(1 + Math.floor(Math.random() * 1e6));
    Object.assign(w, { attack: false, tuck: false, back: false, stand: 0, low: 0, fall: 0, bank: 0, cheer: 0, at: null });
    w.hud.clear();
    breakaway.drive(run, run.hooks.controllerManager.entities.cyclist, 0);
  },
  key(run, e) { // (these are the race's)
    if (run.phase === 'intro' || !['Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyC'].includes(e.code)) return;
    e.preventDefault?.();
  },
  update(run, _ctx, dt, cm) {
    const w = run.tds, g = G(run), k = cm.keys;
    if (!g || !live(run)) return;
    raceClock.at = RACE_BEFORE + g.t;
    const pedal = num(k.forward), brake = num(k.backward);
    if (run.phase === 'ready' && (pedal > 0.1 || w.attack)) { run.phase = 'running'; run.startedAt = run.gameClock || 0; run.ui.panel.dataset.phase = 'running'; }
    if (run.phase !== 'running') return;
    const input = { pedal, brake, attack: w.attack, tuck: w.tuck, steer: clamp(cm.turnInput(dt), -1, 1) }; // (nobody else asks for it here: the bike's own driving, which does, stands aside for `drive`)
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) { const s = Math.min(left, 1 / 60); stepRace(g, input, s); left -= s; }
    for (const e of g.events.splice(0)) breakaway.event(run, g, e);
    if (run.rails) { const { c, s } = run.rails; run.hooks.rhb?.keepFree?.(Math.max(...g.all.map((r) => r.s)) > s - 900 && Math.min(g.me.s, g.field) < s + 80 ? c : null); }
    // (whoever would cross the way waits while the race goes by)
    if ((w.shut -= dt) <= 0) { w.shut = 0.4; const p = wayPoint(g.me.s + 45, 0, _p); wideBerth(run, { x: p.x, z: p.z, near: 9, far: 95 }, g.me.fin === null); }
  },
  event(run, g, e) {
    const w = run.tds, S = (x, c = '', s = 1.7) => w.hud.flash(x, c, s), boom = (v) => run.audio?.thump?.(v);
    if (e.kind === 'bend') S(TDS_TEXT.bend(e), 'is-good', 1.2);
    else if (e.kind === 'turn') S(TDS_TEXT.turn(e), 'is-good', 1.4);
    else if (e.kind === 'enough') S('Turn done: steer aside!', 'is-good', 1.8);
    else if (e.kind === 'swing' && e.next) S('Your turn in front', '', 1.6);
    else if (e.kind === 'attack') { S(TDS_TEXT.attack(e), 'is-bad', 2.4); rinkSound(run, 'whistle', 0.5); }
    else if (e.kind === 'back') S(TDS_TEXT.back(e), 'is-good', 1.6);
    else if (e.kind === 'nag') S(TDS_TEXT.nag(e), 'is-bad', 2.8);
    else if (e.kind === 'edge') S('Off the road!', 'is-bad', 0.9);
    else if (e.kind === 'touch') { S('Touched a wheel', 'is-bad', 0.9); boom(0.25); }
    else if (e.kind === 'crash') { S('Crash!', 'is-bad', 2.4); boom(0.9); w.fall = 1; w.side = Math.sign(g.me.off) || 1; }
    else if (e.kind === 'up') w.fall = 0;
    else if (e.kind === 'caught') { S('The field has caught you', 'is-bad', 3); }
    else if (e.kind === 'sprint') { S(TDS_TEXT.sprint(e), 'is-bad', 2); w.cheer = 14; rinkSound(run, 'cheer'); }
    else if (e.kind === 'finish') { S(TDS_TEXT.finish(e), e.place === 1 ? 'is-gold' : e.place <= 5 ? 'is-good' : '', 6); rinkSound(run, 'applause'); rinkSound(run, 'horn'); }
  },
  /** The player's bike to where the race has it (js/controllers.js calls it in place of its own driving) */
  drive(run, b, dt) {
    const w = run.tds, g = G(run);
    if (!g || w.at && Math.hypot(b.position.x - w.at.x, b.position.z - w.at.z) > 30) return; // (teleported away: the run is over, js/missions.js watchPlayer)
    const r = g.me, p = wayPoint(r.s, r.off, _p), down = r.down > 0, rolling = run.phase === 'running' || run.phase === 'done', v = rolling ? r.v : 0;
    b.position.set(p.x, w.height(p.x, p.z, b.position.y), p.z);
    (w.at ||= { x: 0, z: 0 }).x = p.x; w.at.z = p.z; run.lastPos?.copy(b.position);
    b.heading = p.yaw + (v > 1 ? Math.atan2(r.u, Math.max(6, r.v)) * 1.25 : 0);
    b.speed = v;
    // (into the bend as far as the speed asks for; out of the saddle the bike rocks with the pedals; on the ground on its side)
    const up = r.up && rolling;
    w.stand += ((up ? 1 : 0) - w.stand) * ease(6, dt); w.low += ((r.tuck && rolling ? 1 : 0) - w.low) * ease(5, dt);
    const lean = down ? 1.32 * (w.side || 1) * -1 : clamp(-Math.atan(v * v * bendAt(r.s) / 9.81), -0.62, 0.62) - clamp(r.u * 0.085, -0.3, 0.3);
    w.bank += (lean - w.bank) * ease(down ? 9 : 6, dt);
    b.leanAngle = w.bank; b.footDown = rolling ? 0 : 1;
    b.leanPivot.rotation.z = w.bank + Math.sin(b.pedalPhase) * 0.1 * w.stand - b.footDown * 0.14;
    const turn = v * dt / b.rearWheelRadius;
    b.frontWheel.rotation.x += turn; b.rearWheel.rotation.x += turn;
    if (rolling && r.P > 40 && !down) b.pedalPhase += dt * (up ? 11.6 : 8.4 + r.P * 0.003);
    const steer = clamp(bendAt(r.s) * 1.2 + r.u * 0.06, -0.35, 0.35);
    b.frontSteerPivot.rotation.y = b.handlebarPivot.rotation.y = steer; if (b.bikeFrame?.steerPivot) b.bikeFrame.steerAngle = steer;
    b.gaze = clamp(bendAt(r.s + 18) * 14, -0.45, 0.45);
    b.posture = { ...b.bikeFrame, footDown: b.footDown, footSide: 1, look: b.gaze * (rolling ? 1 : 0), lift: 0, stand: 0.75 * w.stand, lean: (b.bikeFrame.lean ?? 0.42) + 0.2 * w.low - 0.1 * w.stand };
  },
  after(run, ctx, dt) {
    const w = run.tds, g = G(run);
    if (run.disposed || !g) return;
    dt = Math.min(dt, 0.05); w.t += dt; w.cheer = Math.max(0, w.cheer - dt);
    if (live(run)) run.audio.roadside(clamp(w.cheer / 2, 0, 1));
    const cam = ctx.camera.position, moving = run.phase === 'running';
    w.bikes.begin(); w.crowd.begin();
    const bike = run.hooks.controllerManager.entities.cyclist;
    if (!bike.hidden && bike.posture && seenFromInside(w.crowd, !!bike.cockpitShown)) { w.me.rig.ride(bike.leanPivot, bike.pedalPhase, upright(bike.posture, bike.cockpitShown)); w.crowd.add(w.me.rig, 0); }
    g.others.forEach((r, i) => breakaway.rider(w, w.pose[i], r.s, r.off, moving ? r.v : 0, r.u, r.up, r.tuck, r.P > 40, cam, dt));
    // the field, once it is near: round the player and the others, not through them; behind the line it rolls out
    const at = (s) => (s > LINE_S ? LINE_S + 42 * (1 - Math.exp((LINE_S - s) / 60)) : s);
    if (Math.abs(g.field - g.me.s) < FIELD_NEAR + 100) for (const q of w.field) {
      const s = at(g.field - q.back);
      if (s < 3) continue;
      let push = 0;
      for (const o of g.all) { const d = s - o.s, x = q.off + q.push - o.off; if (Math.abs(d) < 2.6 && Math.abs(x) < 0.95 && s > LINE_S - 4000) push = (x >= 0 ? 1 : -1) * 0.95 - (q.off - o.off); }
      q.push += (push - q.push) * ease(4, dt);
      breakaway.rider(w, q, s, clamp(q.off + q.push, -3.1, 3.1), moving ? g.fieldV : 0, 0, toGo(g) < 260 && g.field > LINE_S - 260, false, true, cam, dt);
    }
    w.bikes.end(true, (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }); w.crowd.end();
    // the line through the next bend, by the speed
    const b = nextBend(g, 170), show = live(run) && b ? BENDS.findIndex((q) => q.s1 > g.me.s) : -1;
    w.lines.forEach((m, i) => { m.visible = i === show; });
    if (show >= 0) { const v2 = Math.sqrt(Math.max(0, g.me.v ** 2 - 2 * TDS.brake * 0.75 * b.d)), over = v2 / b.v; w.lines[show].material.color.copy(_c.set(over > 1.02 ? 0xff4b3a : over > 0.86 || g.me.v > b.v ? 0xffc83d : 0x4ade80)); }
    // the look back
    const C = run.hooks.cameraSystem;
    if (C) { C.lookShare = w.back ? 1 : 0; if (w.back && live(run)) C.orbitYawOffset = Math.PI; else if (w.wasBack) C.orbitYawOffset = 0; w.wasBack = w.back; }
    // the display
    const H = w.hud, r = g.me;
    H.root.hidden = !live(run);
    H.update(dt, {
      points: pointsNow(g),
      stats: g.caught ? { place: null, far: null, field: { text: t('in the field'), tone: 'bad' } } : { place: `${placeNow(g)}.`, far: toGo(g) > 0 ? t(TDS_TEXT.far(toGo(g))) : t('finish'), field: { text: `${g.gapS >= 0 ? '−' : '+'}${Math.abs(Math.round(g.gapS))} s`, tone: g.gapS < 9 ? 'bad' : '' } },
      rows: { legs: { f: r.w, tone: r.blown || r.w < 0.2 ? 'bad' : 'ok', low: r.blown || r.w < 0.2, text: r.blown ? t('empty') : `${Math.round(r.w * 100)} %` }, wind: { f: r.shelter, text: r.shelter > 0.5 ? t('in the wheel') : r.shelter > 0.1 ? t('some') : t('none') } }
    });
  },
  /** One of the others on his bike */
  rider(w, q, s, off, v, u, up, tuck, pedals, cam, dt) {
    const p = wayPoint(s, off, _p), d = Math.hypot(p.x - cam.x, p.z - cam.z);
    if (d > FIELD_NEAR) { q.y = null; return; }
    q.y = w.height(p.x, p.z, q.y ?? undefined);
    q.stand += ((up ? 1 : 0) - q.stand) * ease(5, dt); q.tuck = (q.tuck || 0) + ((tuck ? 1 : 0) - (q.tuck || 0)) * ease(4, dt);
    q.bank += (clamp(-Math.atan(v * v * bendAt(s) / 9.81), -0.6, 0.6) - q.bank) * ease(6, dt);
    if (pedals && v > 0) q.crank += dt * (up ? 11.8 : q.rate);
    q.spin += v * dt / 0.34;
    _d.position.set(p.x, q.y, p.z);
    _d.rotation.set(-Math.atan(gradeAt(s)), p.yaw + (v > 1 ? Math.atan2(u, Math.max(6, v)) * 0.7 : 0), q.bank + Math.sin(q.crank) * 0.1 * q.stand - (v > 0 ? 0 : 0.14), 'YXZ');
    _d.updateMatrix();
    const steer = clamp(bendAt(s) * 1.2, -0.3, 0.3);
    w.bikes.add(d < 40, _d.matrix, { tint: q.tint, kind: ROAD, spin: q.spin, crank: q.crank, steer });
    const f = w.frame;
    f.stand = 0.75 * q.stand; f.lean = TRAFFIC_FRAMES[ROAD].lean + 0.2 * q.tuck - 0.1 * q.stand + q.low * 0.2; f.footDown = v > 0 ? 0 : 1; f.look = clamp(bendAt(s + 18) * 14, -0.4, 0.4);
    q.rig.ride(_d, q.crank, f);
    w.crowd.add(q.rig, d);
  }
};

export const TDS_FEATURES = { breakaway };
