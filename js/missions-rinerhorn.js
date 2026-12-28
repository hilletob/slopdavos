import { holding } from './character/hands.js';
import * as THREE from 'three/webgpu';
import { groundHeight, trodHeight } from './terrain.js';
import { PersonCrowd, PersonRig } from './pedestrians.js';
import { PlayerCrowd, newFigures } from './character/in-game.js';
import { peopleCrowd } from './character/street.js';
import { loadPersonModel } from './person-models.js';
import { particles } from './missions-kit.js';
import { poseCrowd, blip } from './missions-gastro.js';
import { SLEDGE_POSE, buildSledge } from './missions-sledge.js';
import { dockPanel, hudSay } from './hud-kit.js';
import { msg } from './messages.js';
import { along, createRide, placeOn, stepRide, trailSurface } from './flow-line.js';
import { ARCH, SNOW, buildArches, buildCrowds, buildLips, buildSurface, dust, followLine, rasp } from './flow-line-view.js';
import { HORN_CRASH_MS, hornLine } from './missions-data-rinerhorn.js';

// js/missions-rinerhorn.js
// (hud-kit)
// The horn sledge race at the Rinerhorn (js/missions-data-rinerhorn.js has the run and the race, js/flow-line.js the riding,
// js/flow-line-view.js what the run looks like and the camera): the player's own figure on the front of the sledge of
// js/missions-sledge.js, hands on the horns, the partner behind. js/controllers.js `personDriver` moves it instead of the walk, `personPoser`
// seats the two. Orange stakes stand along the walls' rims: snow on snow is hard to read. Everything goes with the run.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (rate, dt) => 1 - Math.exp(-rate * dt), num = (k) => (k === true ? 1 : Number(k) || 0);
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const _m = new THREE.Matrix4(), _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _c = new THREE.Color(), _p = {};
const PRESS_KEYS = ['Space'];

/** The stakes: along both edges every 12 m, along a wall's rim every 4 m */
export function buildStakes(run, S) {
  const { c } = S, marks = [];
  for (const side of [-1, 1]) {
    for (let s = 5; s < c.length; ) {
      const rim = Math.max(0, -side * along(c, c.bank, s)) > 0.4, d = side * (side < 0 ? along(c, c.right, s) : along(c, c.left, s));
      placeOn(c, s, d + side * 0.25, _p); marks.push([_p.x, S.at(s, d) - 0.1, _p.z, rim]);
      s += rim ? 4 : 12;
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.028, 0.032, 1.25, 5).translate(0, 0.6, 0), new THREE.MeshStandardNodeMaterial({ roughness: 0.5 }), marks.length);
  marks.forEach(([x, y, z, rim], i) => { mesh.setMatrixAt(i, _m.makeTranslation(x, y, z)); mesh.setColorAt(i, _c.set(rim ? 0xff6a12 : 0x1f5fd1)); });
  mesh.frustumCulled = false; mesh.name = 'SledgeStakes';
  run.group.add(run.storage(mesh));
}

const rinerhorn = {
  setup(run) {
    const cm = run.hooks.controllerManager, person = cm.entities.person, S = trailSurface((x, z) => trodHeight(x, z, 1.2) + 0.04, hornLine()), cps = run.def.createState().cps;
    buildSurface(run, S, SNOW); buildLips(run, S); buildStakes(run, S);
    particles(run);
    const sledge = buildSledge(), crowd = peopleCrowd(1, { role: 'sledge', farDistance: 1e9 });
    sledge.matrixAutoUpdate = false;
    run.group.add(sledge);
    for (const m of crowd.meshes) run.group.add(m);
    run.horn = {
      S, sledge, crowd, partner: new PersonRig({ seed: 0.4142, female: true, hair: 0.8, girth: 0.98, scale: 0.96 }), person, arches: buildArches(run, S, cps), crowds: buildCrowds(run, S), shown: -1,
      press: false, crouch: 0, duck: 0, roll: 0, into: 0, tip: 0, sprayT: 0, eye: new THREE.Vector3(), look: new THREE.Vector3(), camOn: false,
      hud: dockPanel(run, { rows: [{ id: 'flow', label: 'Flow' }], hidden: true }), saved: { chaseDistance: person.chaseDistance, chaseHeight: person.chaseHeight }
    };
    // (without the people of js/character/: the partner is one of the figures the player chooses from, once it is loaded; until then the lofted one)
    if (!newFigures()) loadPersonModel('m04').then((model) => {
      const w = run.horn;
      if (run.disposed || !w) return;
      const own = new PersonCrowd(1, { farDistance: Infinity, dress: { model: { ...model, geometry: model.geometry.clone() } } });
      for (const q of w.crowd.meshes) q.visible = false;
      for (const q of own.meshes) run.group.add(q);
      w.partner.setBuild({ scale: model.scale, female: model.female });
      w.crowd = own;
    }).catch((e) => console.warn('[missions-rinerhorn] the partner', e));
    PlayerCrowd.dress(run, person, 'skiHelmet');
    run.cleanups.push(() => {
      cm.personDriver = cm.personPoser = null;
      person.rig.placed = false; // (the walk starts afresh where the sledge stopped)
      person.position.y = groundHeight(person.position.x, person.position.z);
      Object.assign(person, { speed: 0, slopePitch: 0, verticalVel: 0 }, run.horn.saved);
    });
    run.vehiclePanel({ label: 'Horn sledge', topSpeedKmh: 100 });
    run.actions([
      { id: 'horn-press', role: 'act', kind: 'hold', label: 'press down · let go on a lip', touchLabel: 'Press', icon: 'i-press', keyboard: false, run: (on) => { run.horn.press = !!on; } },
      { kind: 'hint', kbd: ['W'], label: 'duck · push off' }, { kind: 'hint', kbd: ['S'], label: 'brake' }, { kind: 'hint', kbd: ['A', 'D'], label: 'higher or lower on the wall' }
    ], { replace: true });
    run.listen(window, 'keyup', (e) => { if (PRESS_KEYS.includes(e.code)) run.horn.press = false; });
    run.listen(window, 'blur', () => { run.horn.press = false; });
  },
  key(run, e) {
    if (run.phase === 'intro' || !PRESS_KEYS.includes(e.code)) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    run.horn.press = true;
  },
  reset(run) {
    const w = run.horn, cm = run.hooks.controllerManager;
    run.state.ride = createRide(w.S);
    Object.assign(w, { shown: -1, press: false, crouch: 0, duck: 0, roll: 0, into: 0, tip: 0, camOn: false });
    cm.personDriver = (dt) => rinerhorn.drive(run, dt, cm);
    cm.personPoser = holding((dt, person) => rinerhorn.pose(run, person));
    cm.setEntityHidden?.('person', false);
    rinerhorn.drive(run, 0, cm);
  },
  drive(run, dt, cm) {
    const w = run.horn, st = run.state, r = st?.ride, c = w.S.c, p = w.person;
    if (!r) return;
    const going = run.phase === 'running' || run.phase === 'done', over = run.phase === 'done', duck = num(cm.keys.forward), brake = over ? 0.7 : num(cm.keys.backward);
    if (going && dt > 0) {
      const input = { pedal: over ? 0 : duck, brake, steer: clamp(cm.turnInput(dt), -1, 1), press: w.press };
      let left = Math.min(dt, 0.1);
      while (left > 1e-6) { const q = Math.min(left, 1 / 120); stepRide(r, input, q, w.S); left -= q; }
      st.crashes = r.crashes; st.penaltyMs = r.crashes * HORN_CRASH_MS;
      for (const e of r.events.splice(0)) if (!over) rinerhorn.event(run, r, e);
    }
    placeOn(c, r.s, r.d, _p);
    const v = going ? r.v : 0, k = along(c, c.k, r.s), fallen = r.crashT > 0;
    p.position.set(_p.x, r.y, _p.z);
    run.lastPos?.copy(p.position);
    p.heading = _p.h + (v > 1 ? Math.atan2(r.dv, Math.max(5, v)) * 0.8 : 0);
    p.speed = v; p.verticalVel = 0;
    const slope = r.air ? clamp(r.vy / Math.max(5, v), -0.5, 0.45) : (w.S.at(r.s + 0.9, r.d) - w.S.at(r.s - 0.9, r.d)) / 1.8;
    w.tip += (slope - w.tip) * (dt > 0 ? ease(r.air ? 4 : 20, dt) : 1);
    p.slopePitch = -w.tip;
    // on the wall as the wall is; a runner lifted in a style; over on its side after a fall
    const wall = r.air ? 0 : clamp((w.S.at(r.s, r.d + 0.3) - w.S.at(r.s, r.d - 0.3)) / 0.6, -1.1, 1.1), styled = r.air && w.press ? 0.55 * (r.d >= 0 ? 1 : -1) : 0;
    // (about its length: + to the right. It lies as the wall does and a good deal further into the bend, the two on it further still)
    const into = r.air ? 0 : clamp((v * v * k) / 9.81, -1.3, 1.3), roll = fallen ? -1.45 * (r.side || 1) : Math.atan(wall) - into * 0.16 + styled;
    w.into += (into - w.into) * (dt > 0 ? ease(6, dt) : 1);
    w.roll += (roll - w.roll) * (dt > 0 ? ease(fallen ? 7 : 12, dt) : 1);
    w.crouch += ((w.press && !r.air ? 1 : 0) - w.crouch) * ease(12, dt);
    w.duck += (duck - w.duck) * ease(6, dt);
    if (going && !r.air && v > 6 && (r.latG > 0.8 || brake > 0.3) && (w.sprayT -= dt) <= 0) { w.sprayT = 0.04; dust(run, c, r, brake > 0.3 ? 4 : 2, -Math.sign(k) * 1.8, SNOW); }
  },
  /** The sledge on the run, the two of them on it (js/controllers.js personPoser) */
  pose(run, person) {
    const w = run.horn, r = run.state?.ride, g = w.sledge, h = person.heading;
    if (!r) return;
    _Z.set(Math.sin(h), w.tip, Math.cos(h)).normalize();
    _X.set(Math.cos(h), 0, -Math.sin(h));
    _Y.crossVectors(_Z, _X).normalize();
    _Y.applyAxisAngle(_Z, w.roll);
    _X.crossVectors(_Y, _Z).normalize();
    g.matrix.makeBasis(_X, _Y, _Z).setPosition(person.position.x, r.y + 0.01 + (r.crashT > 0 ? 0.25 * Math.abs(Math.sin(w.roll)) : 0), person.position.z);
    g.matrixWorldNeedsUpdate = true;
    g.updateMatrixWorld(true);
    const D = SLEDGE_POSE.driver, P = SLEDGE_POSE.partner, low = 0.45 * w.duck + 0.3 * w.crouch - (r.air ? 0.15 : 0);
    person.rig.ride(g, 0, { ...D, lean: D.lean + low, bend: 0.3 * w.into });
    Object.assign(person.rig, { placed: true, x: person.position.x, z: person.position.z, yaw: h });
    if (!w.partner) return; // (alone, in the open world: js/flow-trail-world.js)
    w.partner.ride(g, 0, { ...P, lean: P.lean + low * 0.9, bend: 0.38 * w.into });
    w.crowd.begin(); w.crowd.add(w.partner, 0); w.crowd.end();
  },
  event(run, r, e) {
    const c = run.horn.S.c;
    if (e.kind === 'pump') blip(run, 'pock');
    else if (e.kind === 'air') { if (e.pop) blip(run, 'good'); }
    else if (e.kind === 'land') {
      const text = { t: e.time.toFixed(1) };
      run.audio?.thump?.(e.quality === 'soft' ? 0.25 : e.quality === 'ok' ? 0.4 : 0.7);
      dust(run, c, r, e.quality === 'soft' ? 10 : 22, 0, SNOW);
      if (e.styled) { hudSay(msg('Style! {t} s in the air', 'Style! {t} s in der Luft', text), 'gold', 1.3); blip(run, 'good'); }
      else if (e.quality === 'loose') hudSay('Let go of Space before the landing', 'warn', 1.6);
      else if (e.quality === 'hard') hudSay('Hard landing', 'warn', 1.1);
      else if (e.time > 0.8) hudSay(msg('{t} s in the air', '{t} s in der Luft', text), 'ok', 1);
    } else if (e.kind === 'grass') { hudSay('Over the edge!', 'warn', 1); rasp(run); dust(run, c, r, 14, 0, SNOW); }
    else if (e.kind === 'crash') { hudSay(run.free ? 'Tipped over!' : msg('Tipped over! +{s} s', 'Umgekippt! +{s} s', { s: HORN_CRASH_MS / 1000 }), 'bad', 2); run.audio?.thump?.(0.8); rasp(run, 0.6); dust(run, c, r, 40, 0, SNOW); }
    else if (e.kind === 'rail' && e.g > 1.2 && r.flow > 0.4) blip(run, 'good');
  },
  update(run, ctx, dt) {
    const w = run.horn, st = run.state;
    run.workParticles?.update(dt, ctx.camera);
    if (!st || w.shown === st.next) return;
    for (let i = 0; i < st.cps.length; i++) w.arches.setColorAt(i, _c.set(i < st.next ? ARCH.done : i === st.next ? ARCH.next : ARCH.ahead));
    w.arches.instanceColor.needsUpdate = true;
    if (w.shown >= 0 && st.next > 0) blip(run, 'good');
    w.shown = st.next;
  },
  after(run, ctx, dt) {
    const w = run.horn, r = run.state?.ride, cs = run.hooks.cameraSystem;
    for (const q of w.crowds) { const near = Math.hypot(ctx.x - q.x, ctx.z - q.z) < 130; q.group.visible = near; if (near) for (const p of q.people) poseCrowd(p, dt); }
    w.hud.show(live(run) && !!r);
    if (!r) return;
    w.hud.update({ rows: { flow: { f: r.flow, tone: r.flow > 0.75 ? 'gold' : r.flow > 0.35 ? 'ok' : 'info' } } });
    if (run.disposed || run.phase === 'intro' || cs?.activePresetId !== 'chase' || cs.isDragging || cs.userOrbitTimer > 0) { w.camOn = false; return; }
    followLine(w, r, ctx.camera, dt);
  }
};

export const RINERHORN_FEATURES = { rinerhorn };

// --- The same run in the open world (js/flow-trail-world.js) ----------------------------------------------------------------------
export const rideHorn = rinerhorn.drive, poseHorn = rinerhorn.pose;
export const followHorn = (run, camera, dt) => followLine(run.horn, run.state.ride, camera, dt);
