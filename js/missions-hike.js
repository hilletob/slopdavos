// js/missions-hike.js
// (hud-kit)
// The runtime of js/missions-data-hike.js:
//  - hikeTrail: the waymarks along the line, stakes and painted stones, the stone men at the shortcuts and on the summit (one
//    merged mesh), the trodden middle of the path, and the hike's walk, time and time off the path.
//  - hiker: the player's own figure in a hiker's clothes with rucksack and poles (js/mission-people.js, js/missions-tour.js),
//    and the pace: the controllers' own walk, quicker while Shift is held and the breath lasts, slower on loose ground.
//  - sunriseClock: the one mission clock that moves. js/game-clock.js holds it for a mission; this moves the held time on, in
//    half minutes, so the light steps are no more than the world's usual, and lets it go on past the sunrise.
//  - headlamp: the light of the lamp on her forehead: a pool on the ground, and in the materials of the path, the marks and
//    the stones (see LAMP: no light in the scene).
//  - wildlife: the chamois and ibex along the way, one instanced mesh for each look; their eyes shine in the lamp.
//  - stones: what the ibex kick loose above the path.
//  - summitView: on the top she sits down on a stone and looks at the sunrise, the camera beside her, the summits named.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import { Fn, attribute, mix, mx_noise_float, positionWorld, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import { groundHeight, trodHeight } from './terrain.js';
import { gameClock, dayOf, minuteOfDay, MINUTES_PER_DAY } from './game-clock.js';
import { sunVector } from './solar.js';
import { msg } from './messages.js';
import { createSummitLabels } from './names.js';
import { Cast, POSES, between, ease, groundFrame } from './mission-people.js';
import { BreathBar, PoleSet, playerModel, poleArms } from './missions-tour.js';
import { bindHold, createToast, holdKey, holding, particles } from './missions-kit.js';
import { seededRandom } from './missions-data-expert.js';
import { LapseClock, flyBeside } from './time-lapse.js';
import { waterAt } from './city-config.js';
import { QUALITY } from './quality.js';
import { ibexGeometry } from './ibex.js';
import {
  stepHike, lineLengths, pointAt, dawnMinute, dawnStart, sunriseMinute, DAWN, LAMP, lampVertexCount, lampStrength, lampPool,
  WILD, createWildlife, resetWildlife, stepWildlife, undisturbed, wildHop, hikeProgress, stepPace, createStones, stepStones, STONES,
  lapseDue, startLapse, stepLapse
} from './missions-data-hike.js';

const MARK_EVERY = 45; // m between the waymarks
const live = (run) => run.phase === 'ready' || run.phase === 'running';

const painted = (geo, hex) => {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[3 * i] = c.r; a[3 * i + 1] = c.g; a[3 * i + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};

// --- The way: the trail in the lamp's light, the waymarks, the stone men -------------------------------------------------
// The path itself is the game's (js/city-grid.js draws the mapped trail as a bench in the slope, js/path-bench.js): the
// line walked here is that trail's own (tools/build-hike-routes.mjs). What is laid on it is only its trodden middle, a
// little paler, so that it reads in the grey of the morning and in the lamp's light.
/** The headlamp for the materials (no light in the scene, see LAMP): where it is, where it points, how bright */
const lampAt = uniform(new THREE.Vector3()), lampTo = uniform(new THREE.Vector2(0, 1)), lampPower = uniform(0);
const lampLight = Fn(() => {
  const d = positionWorld.sub(lampAt), flat = d.xz.length(), along = d.xz.div(flat.max(0.01)).dot(lampTo);
  return smoothstep(0.84, 0.985, along).div(flat.div(9).pow(2).add(1)).mul(smoothstep(LAMP.far, LAMP.far * 0.5, flat)).mul(lampPower);
});
/** A material in the vertices' colours that takes the headlamp's light; `own`: how much of itself shows in the dark */
const lampMaterial = (own = 0, gain = 1.1, o = {}) => {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, ...o });
  m.emissiveNode = attribute('color', 'vec3').mul(lampLight().mul(gain).add(own));
  return m;
};

function buildTrail(route) {
  const lengths = lineLengths(route), total = lengths[lengths.length - 1], pos = [], uvs = [], idx = [], HALF = 0.4;
  // (every 1.5 m and at the bends)
  const at = [];
  for (let s = 0; s < total; s += 1.5) at.push(s);
  at.push(...lengths);
  at.sort((a, b) => a - b);
  const S = at.filter((s, i) => i === 0 || s - at[i - 1] > 0.25);
  S.forEach((s, i) => {
    const p = pointAt(route, lengths, s), q = pointAt(route, lengths, s + 0.7), r = pointAt(route, lengths, s - 0.7), dx = q.x - r.x, dz = q.z - r.z, L = Math.hypot(dx, dz) || 1;
    const nx = (dz / L) * HALF, nz = (-dx / L) * HALF, y = trodHeight(p.x, p.z, 0.3);
    // (level across on the bench, with the ground where that rises over it)
    for (const k of [1, 0, -1]) { const x = p.x + nx * k, z = p.z + nz * k; pos.push(x, Math.max(y, groundHeight(x, z)) + 0.1, z); uvs.push(k, s); }
    if (i) { const a = (i - 1) * 3, b = i * 3; idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
  const grain = mx_noise_float(positionWorld.xz.mul(5.2)).mul(0.5).add(0.5), patch = mx_noise_float(positionWorld.xz.mul(0.9)).mul(0.5).add(0.5);
  const stone = mix(vec3(0.2, 0.17, 0.135), vec3(0.38, 0.335, 0.275), grain);
  mat.colorNode = stone;
  mat.opacityNode = smoothstep(1, 0.35, uv().x.abs().add(patch.sub(0.5).mul(0.8))).mul(grain.mul(0.35).add(0.6));
  mat.emissiveNode = stone.mul(lampLight().mul(0.8).add(0.045));
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.receiveShadow = true;
  m.renderOrder = 3;
  m.name = 'HikeTrail';
  return m;
}

/** A stone man at (x, z), `tall` m: flat stones laid on each other, narrower towards the top */
function stoneMan(x, z, tall, rand) {
  const out = [], rows = Math.max(3, Math.round(tall / 0.17));
  let y = groundHeight(x, z) - 0.06;
  for (let k = 0; k < rows; k++) {
    const f = k / rows, r = (0.5 - 0.36 * f) * tall * 0.75, n = Math.max(1, Math.round(5 - 5 * f)), h = tall / rows;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand() * 0.8 + k, d = n === 1 ? 0 : r * 0.62, size = n === 1 ? r * 1.15 : r * 0.72, tone = 0.8 + rand() * 0.5;
      const c = new THREE.Color(0x6d6a63).multiplyScalar(tone);
      out.push(painted(new THREE.DodecahedronGeometry(1, 0).scale(size * (0.9 + 0.3 * rand()), h * 0.62, size * (0.75 + 0.3 * rand())).rotateY(rand() * 6).rotateX((rand() - 0.5) * 0.2).translate(x + Math.cos(a) * d, y + h * 0.5, z + Math.sin(a) * d), c));
    }
    y += h * 0.92;
  }
  return out;
}
/** Where the summit's stone man stands, beside the line's end, and the flat stone one sits on, towards the sunrise */
const summitSpots = (route) => { const [x, z] = route[route.length - 1]; return { cairn: { x: x + 2.4, z: z + 1.6 }, seat: { x: x + 1.3, z: z - 1.1 } }; };

function buildMarks(route, cuts, seat) {
  const lengths = lineLengths(route), total = lengths[lengths.length - 1], rand = seededRandom(3), parts = [];
  let n = 0;
  for (let s = 12; s < total - 15; s += MARK_EVERY, n++) {
    const p = pointAt(route, lengths, s), q = pointAt(route, lengths, s + 2), dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1;
    // a little to the side of the line, as a stake stands beside a path
    const side = n % 2 ? 1.15 : -1.05, x = p.x + (dz / L) * side, z = p.z - (dx / L) * side, ground = Math.min(trodHeight(p.x, p.z, 0.3), groundHeight(x, z)), yaw = Math.atan2(dx, dz);
    if (n % 3 === 0) {
      // a stake: red, white, red, white at its top
      parts.push(painted(new THREE.CylinderGeometry(0.04, 0.045, 1.3, 7).translate(x, ground + 0.6, z), 0xb3261e));
      for (const y of [1.12, 0.8]) parts.push(painted(new THREE.CylinderGeometry(0.044, 0.044, 0.16, 7).translate(x, ground + y, z), 0xf4f4f0));
    } else {
      // a stone with the mark of a Swiss mountain path painted on it: white, red, white, facing who comes up
      const w = 0.42 + rand() * 0.2, h = 0.5 + rand() * 0.18, tone = new THREE.Color(0x77736a).multiplyScalar(0.8 + rand() * 0.4);
      parts.push(painted(new THREE.DodecahedronGeometry(1, 0).scale(w, h, w * 0.62).rotateZ((rand() - 0.5) * 0.3).rotateY(yaw).translate(x, ground + h * 0.42, z), tone));
      for (const [k, hex] of [[1, 0xf4f4f0], [0, 0xc4271d], [-1, 0xf4f4f0]]) parts.push(painted(new THREE.BoxGeometry(0.3, 0.085, 0.03).translate(0, k * 0.085, -w * 0.62 + 0.045).rotateX(0.1).rotateY(yaw).translate(x, ground + h * 0.62, z), hex));
    }
  }
  const { cairn } = summitSpots(route);
  parts.push(...stoneMan(cairn.x, cairn.z, 1.55, rand));
  for (const c of cuts) for (const [p, k] of [[c.a, 1.3], [c.b, -1.3]]) parts.push(...stoneMan(p.x + k, p.z + 0.5, 0.62, rand));
  if (seat) { const s = summitSpots(route).seat; const y = groundHeight(s.x, s.z); parts.push(painted(new THREE.DodecahedronGeometry(1, 0).scale(0.62, 0.26, 0.5).rotateY(0.7).translate(s.x, y + 0.06, s.z), 0x5f5c55), painted(new THREE.DodecahedronGeometry(1, 0).scale(0.48, 0.13, 0.4).rotateY(1.9).translate(s.x + 0.04, y + 0.31, s.z), 0x716e67)); }
  const marks = new THREE.Mesh(mergeGeometries(parts), lampMaterial(0.1, 1.5));
  for (const g of parts) g.dispose();
  marks.castShadow = !QUALITY.mobile;
  marks.receiveShadow = true;
  marks.frustumCulled = false;
  marks.name = 'HikeMarks';
  return marks;
}

const hikeTrail = {
  setup(run) {
    const { route, cuts } = run.def.createState().hike;
    lampPower.value = 0;
    run.group.add(buildMarks(route, cuts, !!run.def.features.includes('summitView')), buildTrail(route));
  },
  update(run, ctx, dt) {
    const h = run.state?.hike;
    if (h && run.phase === 'running') stepHike(h, ctx.x, ctx.z, dt);
  }
};

// --- The hiker ---------------------------------------------------------------------------------------------------------
const _look = new THREE.Vector3();
const walkGround = (cm) => (_, x, z) => cm.getGroundHeight(x, z, 'person', cm.entities.person.position.y);
const LAPSE_WALK = 1.9; // m/s: the steps of the figure in the time lapse
function carried(me, dx, dz, ground) {
  const { rig } = me, dy = ground(null, me.x + dx, me.z + dz) - ground(null, me.x, me.z);
  me.x += dx; me.z += dz; rig.x += dx; rig.z += dz; rig.pelvisY += dy;
  for (const f of rig.feet) for (const [k, d] of [['x', dx], ['y', dy], ['z', dz]]) for (const at of ['p', 'a', 'l', 't']) if (Number.isFinite(f[at + k])) f[at + k] += d;
}
const HIKE_HINTS = [[['W', 'S'], 'Walk'], [['A', 'D'], 'Turn'], [['Drag'], 'Orbit']];
const hiker = {
  setup(run) {
    const cm = run.hooks.controllerManager, cast = new Cast(run, 1), model = playerModel(), race = run.def.features.includes('sunriseClock');
    run.work ||= {};
    run.hiker = { cast, me: cast.add({ model, me: true, outfit: run.def.outfit, seed: 0.31, female: model[0] === 'f' }), poles: new PoleSet(run, 1), bar: new BreathBar(run, { race }), toast: createToast(run), clock: new LapseClock(), carry: { x: 0, z: 0 }, ground: walkGround(cm), fall: 0, seat: 0, breathT: 0 };
    run.hiker.me.rig.trackHead = true;
    run.hints(HIKE_HINTS);
    bindHold(run);
    run.listen(window, 'keyup', (e) => { if (e.key === 'Shift') run.work.keyHold = false; }, { capture: true });
    run.button('up', null); // (no jumping with the poles)
    run.actions([{ id: 'hike-push', role: 'fast', kind: 'hold', label: 'hold: quicker', touchLabel: 'Quicker', icon: 'i-forward', keyboard: false, run: (on) => { run.work.touchHold = on; } }]);
    // the controllers' own walk at the hike's pace (their collisions, their stick on a touch screen); sat down on the
    // summit, hit by a stone or sliding, no step
    const walk = Object.getPrototypeOf(cm).updatePerson;
    cm.updatePerson = (dt) => {
      if (hiker.lapse(run, cm, dt)) return;
      const k = cm.keys, f = k.forward, b = k.backward, pace = run.hiker.pace ?? 1, held = run.hiker.held;
      if (held) k.forward = k.backward = 0; else { if (f) k.forward = Number(f) * pace; if (b) k.backward = Number(b) * Math.min(1, pace); }
      if (held) k.left = k.right = 0;
      k.up = false;
      walk.call(cm, dt);
      k.forward = f; k.backward = b;
    };
    run.cleanups.push(() => { delete cm.updatePerson; });
  },
  /** The even stretches in a time lapse (js/missions-data-hike.js lapses): along the path at a walk, the ground going by under
   *  the feet, the clock running on. True while it lasts */
  lapse(run, cm, dt) {
    const h = run.state?.hike, H = run.hiker, p = cm.entities.person, s = run.state?.stones;
    if (!h || run.phase !== 'running' || (s?.loose && !s.through)) return false;
    if (!h.lapse) {
      const due = lapseDue(h, run.def.lapses);
      if (!due) return false;
      startLapse(h, due, run.def.lapses);
      const q = pointAt(h.route, h.lengths, h.furthest);
      H.beside = { x: p.position.x - q.x, z: p.position.z - q.z };
      run.work.touchHold = false;
    }
    const L = h.lapse, at = (d) => pointAt(h.route, h.lengths, d);
    stepLapse(h, Math.min(dt, 0.1));
    const left = Math.exp(-L.t * 1.6), a = at(L.s), b = at(L.s + 4), c = at(L.s - 4), x = a.x + H.beside.x * left, z = a.z + H.beside.z * left;
    const yaw = Math.atan2(b.x - c.x, b.z - c.z), turn = Math.atan2(Math.sin(yaw - p.heading), Math.cos(yaw - p.heading));
    const dx = x - p.position.x, dz = z - p.position.z, d = Math.hypot(dx, dz), over = d > 0 ? Math.max(0, 1 - (LAPSE_WALK * dt) / d) : 0;
    p.position.set(x, cm.getGroundHeight(x, z, 'person', groundHeight(x, z) + 1), z);
    H.carry.x += dx * over; H.carry.z += dz * over;
    p.heading += turn * Math.min(1, dt * 7); p.speed = LAPSE_WALK; p.verticalVel = 0;
    run.lastPos.copy(p.position);
    if (L.l.minutes) H.clock.to(run.def.lapses.slice(0, h.lapses - 1).reduce((m, l) => m + l.minutes, 0) + L.l.minutes * L.f);
    return true;
  },
  reset(run) {
    const cm = run.hooks.controllerManager, H = run.hiker, st = run.resolveStart();
    H.carry.x = H.carry.z = 0;
    H.clock.reset();
    H.fall = H.seat = 0; H.held = false; H.pace = 1;
    run.work.keyHold = run.work.touchHold = false;
    cm.setEntityHidden('person', true);
    H.me.place(st.x, st.z, st.heading, H.ground);
    H.me.wear({ pack: true });
    H.toast.hide();
  },
  teardown(run) { const cm = run.hooks.controllerManager; cm.setEntityHidden('person', cm.activeMode !== 'person'); },
  // (Shift; Space, the key of before, still does it)
  key(run, e) { if (run.phase !== 'ready' && run.phase !== 'running') return; if (e.key === 'Shift') run.work.keyHold = true; else holdKey(run, e); },
  update(run, ctx, dt, cm) {
    const H = run.hiker, h = run.state?.hike, p = cm.entities.person, k = cm.keys;
    H.toast.update(dt);
    if (!h) return;
    const sx = Math.sin(ctx.heading), cx = Math.cos(ctx.heading), e = 1.2, moving = Math.abs(p.speed) > 0.4 && !!(k.forward || k.backward);
    const gx = (groundHeight(ctx.x + e, ctx.z) - groundHeight(ctx.x - e, ctx.z)) / (2 * e), gz = (groundHeight(ctx.x, ctx.z + e) - groundHeight(ctx.x, ctx.z - e)) / (2 * e);
    const slips = h.slips, wind = h.breath.winded, on = run.phase === 'running' && h.arrivedAt === null;
    H.pace = on && !h.lapse ? stepPace(h, { push: holding(run), moving, grade: gx * sx + gz * cx, slope: Math.atan(Math.hypot(gx, gz)) }, dt) : 1;
    H.held = h.stunT > 0 || h.slipT > 0 || h.arrivedAt !== null;
    if (h.slips > slips) { H.toast.show(msg('Loose ground!', 'Loses Geröll!'), '#ffd0a8', 1.2); run.audio?.rumble?.(40, { seconds: 1.2, severity: 0.5 }); }
    if (h.breath.winded && !wind) H.toast.show(msg('Out of breath', 'Ausser Atem'), '#ffb3a8', 1.2);
    if (h.slipT > 0) {
      // the ground goes, down the slope with it
      const g = Math.hypot(gx, gz) || 1, back = 1.7 * Math.min(1, h.slipT * 2.5) * dt;
      p.position.x -= (gx / g) * back; p.position.z -= (gz / g) * back;
      p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person', p.position.y);
      if (Math.random() < dt * 14) dust(run, p.position.x, p.position.y, p.position.z, -gx / g, -gz / g);
    }
    H.bar.show(on || run.phase === 'ready');
    H.bar.set(h.breath, hikeProgress(h), h.time / DAWN.climb);
  },
  after(run, ctx, dt, cm, cs) {
    const H = run.hiker, h = run.state?.hike, { me } = H, p = cm.entities.person.position, y = H.ground(null, p.x, p.z);
    me.shown = cm.activeMode === 'person' && cs.activePresetId !== 'pov';
    const L = h?.lapse;
    if (L && me.shown && !run.disposed) flyBeside(cs.camera, (s) => pointAt(h.route, h.lengths, s), L.s, L.f, ease(L.t / 1.1) * ease((L.l.s - L.t) / 1.2), { off: 13, back: 11, up: 5 });
    if (!live(run) && !run.view) H.bar.show(false);
    if (run.view?.pose(dt)) { H.poles.hide(0); H.cast.flush(); return; }
    // (what the time lapse goes further than a walk: the figure is carried over it, feet and all)
    const { carry } = H;
    if (carry.x || carry.z) { carried(me, carry.x, carry.z, H.ground); carry.x = carry.z = 0; }
    me.step(dt, p.x, p.z, cm.entities.person.heading, H.ground);
    // sliding, hit by a stone: down on a knee, and up again
    const down = h && (h.stunT > 0 || h.slipT > 0);
    H.fall += ((down ? 1 : 0) - H.fall) * (1 - Math.exp(-dt * (down ? 9 : 5)));
    if (me.shown) poleArms(me, H.poles, 0, H.ground, dt); else H.poles.hide(0);
    if (H.fall > 0.02) me.strike(POSES.kneel, p.x, y, p.z, groundFrame(p.x, p.z, me.yaw, H.ground, 0.8), { k: ease(H.fall), lean: groundFrame(p.x, p.z, me.yaw, H.ground, 0.2) });
    // (the breath in the cold air, thicker the harder it goes)
    const cold = lampStrength(minuteOfDay(gameClock.total));
    if (cold > 0.05 && h && run.def.features.includes('headlamp')) {
      H.breathT -= dt * (h.breath.left < 0.35 || h.breath.pushing ? 1.7 : 1);
      if (H.breathT <= 0 && me.rig.headPosition) {
        H.breathT = 1.5;
        const a = me.rig.headPosition, s = Math.sin(me.yaw), c = Math.cos(me.yaw), v = Math.abs(cm.entities.person.speed);
        for (let i = 0; i < 3; i++) particles(run).spawn({ x: a.x + s * 0.24, y: a.y + 0.1, z: a.z + c * 0.24, vx: s * (v + 0.5), vy: 0.12 + 0.1 * i, vz: c * (v + 0.5), drag: 2.4, life: 0.9 + 0.2 * i, size0: 0.08, size1: 0.5, alpha: 0.13 * cold, r: 0.8, g: 0.85, b: 0.95, kind: 'smoke' });
      }
    }
    H.cast.flush();
  }
};
/** A puff of dust off loose ground, and what rolls away with it */
function dust(run, x, y, z, dx, dz, much = 1) {
  const pb = particles(run);
  pb.spawn({ x, y: y + 0.12, z, vx: dx * 1.4 + (Math.random() - 0.5), vy: 0.7, vz: dz * 1.4 + (Math.random() - 0.5), drag: 1.6, life: 1.1, size0: 0.25 * much, size1: 1.3 * much, alpha: 0.32, r: 0.42, g: 0.39, b: 0.34, kind: 'dust' });
}

const sunriseClock = {
  setup(run) { run.dawn = { day: dayOf(gameClock.total), shown: -1, watch: 0 }; },
  reset(run) {
    run.dawn.day = dayOf(gameClock.total);
    run.dawn.shown = -1; run.dawn.watch = 0; run.dawn.from = null;
  },
  update(run, ctx, dt) {
    const h = run.state?.hike, d = run.dawn;
    if (!h || !live(run)) return;
    const rise = sunriseMinute();
    let minute = dawnMinute(h);
    if (h.arrivedAt !== null) {
      // on the summit: the clock runs up to the sunrise and a little past it, in a set time however early you came
      d.watch += dt;
      const from = d.from ?? (d.from = minute), t = Math.min(1, d.watch / DAWN.watch);
      minute = Math.max(from, from + (Math.max(rise, from) + DAWN.afterglow - from) * t);
      run.state.watchK = t; // (the last objective's bar: how far the sunrise has come)
      if (t >= 1) run.state.watched = true;
    }
    minute = Math.max(dawnStart(), Math.min(rise + 40, minute));
    const step = Math.round(minute * 2) / 2;
    if (step !== d.shown) { d.shown = step; gameClock.jumpTo(d.day * MINUTES_PER_DAY + step); }
  }
};

// --- The headlamp ------------------------------------------------------------------------------------------------------
const LAMP_COLOUR = new THREE.Color(0xfff1d6);
const LAMP_GAIN = 0.7;
function buildLampPool() {
  const n = lampVertexCount(), g = new THREE.BufferGeometry(), index = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  for (let a = 0; a < LAMP.rays - 1; a++) for (let i = 0; i < LAMP.rings - 1; i++) {
    const p = a * LAMP.rings + i, q = p + LAMP.rings;
    index.push(p, p + 1, q, q, p + 1, q + 1);
  }
  g.setIndex(index);
  const mat = new MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  // (what it falls on: stones and tufts of grass, not a sheet of paper)
  const rough = mx_noise_float(positionWorld.xz.mul(3.1)).mul(0.34).add(mx_noise_float(positionWorld.xz.mul(0.7)).mul(0.3)).add(0.62);
  mat.colorNode = attribute('color', 'vec3').mul(rough.clamp(0.2, 1.2));
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}
const _lampAt = new THREE.Vector3();
const headlamp = {
  setup(run) {
    const pool = buildLampPool();
    run.group.add(pool);
    run.lamp = { pool, lit: new Float32Array(lampVertexCount()) };
  },
  teardown() { lampPower.value = 0; },
  /** After the hiker is posed: the lamp is on her brow (js/mission-people.js headlampOn), its light on the ground, the path, the marks */
  after(run, ctx) {
    const L = run.lamp, me = run.hiker?.me;
    if (!L) return;
    const power = live(run) ? lampStrength(minuteOfDay(gameClock.total)) : 0;
    lampPower.value = power;
    if (me) me.mesh.material.userData.lit.value = 0.05 * power; // (the lamp's own spill: she is no black cut-out against it)
    L.pool.visible = power > 0.01;
    if (!L.pool.visible) return;
    const head = me?.rig.headPosition, q = me?.rig.headQuaternion;
    if (head) _lampAt.set(0, 0.16, 0.16).applyQuaternion(q).add(head); else _lampAt.set(ctx.x, ctx.y + 1.72, ctx.z);
    lampAt.value.copy(_lampAt);
    lampTo.value.set(Math.sin(ctx.heading), Math.cos(ctx.heading));
    const g = L.pool.geometry, pos = g.attributes.position, col = g.attributes.color;
    lampPool(_lampAt.x, _lampAt.y, _lampAt.z, ctx.heading, groundHeight, pos.array, L.lit);
    for (let i = 0; i < L.lit.length; i++) {
      const v = L.lit[i] * power * LAMP_GAIN;
      col.array[3 * i] = v * LAMP_COLOUR.r; col.array[3 * i + 1] = v * LAMP_COLOUR.g; col.array[3 * i + 2] = v * LAMP_COLOUR.b;
    }
    pos.needsUpdate = col.needsUpdate = true;
  }
};

// --- The animals -------------------------------------------------------------------------------------------------------
const part = (geo, hex) => painted(geo, hex);
const blob = (sx, sy, sz, x, y, z, hex, seg = 10) => part(new THREE.SphereGeometry(1, seg, Math.max(6, seg * 0.6 | 0)).scale(sx, sy, sz).translate(x, y, z), hex);
/** A chamois: lighter of build than the ibex, a dark stripe down the back, the pale face with its dark bands, short hooked horns */
function chamoisGeometry() {
  const fur = 0x94714a, dark = 0x2f261d, pale = 0xe2d6bd, horn = 0x17130f;
  const parts = [
    blob(0.2, 0.25, 0.5, 0, 0.78, 0, fur, 12), blob(0.205, 0.05, 0.42, 0, 1.0, 0, dark, 8), blob(0.17, 0.14, 0.34, 0, 0.64, 0, 0xb59a74, 8),
    blob(0.19, 0.25, 0.22, 0, 0.84, 0.34, fur, 10),
    part(new THREE.CylinderGeometry(0.075, 0.11, 0.42, 8).rotateX(-0.6).translate(0, 1.08, 0.5), fur),
    blob(0.08, 0.095, 0.17, 0, 1.28, 0.68, pale, 10),
    blob(0.083, 0.03, 0.15, 0.03, 1.29, 0.7, dark, 6), blob(0.083, 0.03, 0.15, -0.03, 1.29, 0.7, dark, 6),
    blob(0.05, 0.05, 0.06, 0, 1.24, 0.84, dark, 6),
    blob(0.04, 0.06, 0.05, 0, 0.92, -0.5, dark, 6)
  ];
  for (const [x, z] of [[-0.1, 0.36], [0.1, 0.36], [-0.1, -0.36], [0.1, -0.36]]) {
    parts.push(part(new THREE.CylinderGeometry(0.034, 0.024, 0.64, 6).translate(x, 0.32, z), dark));
  }
  for (const s of [-1, 1]) {
    const pts = [[0.035, 1.34, 0.66], [0.045, 1.46, 0.65], [0.05, 1.54, 0.6], [0.05, 1.53, 0.53]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z));
    parts.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.012, 5, false), horn));
    parts.push(part(new THREE.ConeGeometry(0.025, 0.1, 4).rotateZ(s * 1.0).translate(s * 0.085, 1.36, 0.6), fur));
  }
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}
const LOOKS = {
  chamois: () => chamoisGeometry(),
  buck: () => ibexGeometry({ sex: 'm', age: 8 }),
  nanny: () => ibexGeometry({ sex: 'f', age: 5 }, { graze: 1 })
};
const lookOf = (a, i) => (a.kind === 'chamois' ? 'chamois' : i % 3 === 0 ? 'buck' : 'nanny');
const _dummy = new THREE.Object3D();
_dummy.rotation.order = 'YXZ';
const HASTE = 1.7; // (going fast you are heard from that many times further: past them at a steady pace)
const wildlife = {
  setup(run) {
    const w = createWildlife(run.def.createState().hike.route, run.def.wildlife);
    const mat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    const herds = {};
    w.animals.forEach((a, i) => { (herds[lookOf(a, i)] ||= []).push(a); });
    run.wild = { w, meshes: Object.entries(herds).map(([look, animals]) => {
      const m = new THREE.InstancedMesh(LOOKS[look](), mat, animals.length);
      m.frustumCulled = false;
      m.castShadow = !QUALITY.mobile;
      run.group.add(m);
      return { m, animals };
    }) };
    // their eyes: they shine back at a lamp
    if (run.def.features.includes('headlamp')) {
      const eyes = run.wild.eyes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.021, 0), new MeshBasicNodeMaterial({ color: 0xc8ffd8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), w.animals.length * 2);
      eyes.frustumCulled = false; eyes.name = 'WildEyes';
      run.group.add(run.storage(eyes));
    }
    wildlife.place(run);
  },
  eyes(run, ctx) {
    const { eyes, w } = run.wild;
    if (!eyes) return;
    const power = lampPower.value;
    eyes.visible = power > 0.05;
    if (!eyes.visible) return;
    w.animals.forEach((a, i) => {
      const dx = a.x - ctx.x, dz = a.z - ctx.z, d = Math.hypot(dx, dz), off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - ctx.heading), Math.cos(Math.atan2(dx, dz) - ctx.heading)));
      // (seen from ahead only, in the beam, and further than the light on the ground carries)
      const facing = (Math.sin(a.heading) * -dx + Math.cos(a.heading) * -dz) / (d || 1), k = d < 90 && off < 0.6 && facing > 0.1 ? power * (1 - d / 100) * Math.min(1, facing * 2) : 0;
      const s = WILD[a.kind].scale * (a.young ? 0.72 : 1), sx = Math.sin(a.heading), cx = Math.cos(a.heading), y = groundHeight(a.x, a.z) + wildHop(a), [up, ahead] = a.kind === 'chamois' ? [1.31, 0.78] : [1.23, 0.98];
      for (const e of [0, 1]) {
        const q = (e ? 1 : -1) * 0.07 * s;
        _dummy.position.set(a.x + sx * ahead * s + cx * q, y + up * s, a.z + cx * ahead * s - sx * q);
        _dummy.rotation.set(0, 0, 0); _dummy.scale.setScalar(k > 0.02 ? 0.6 + k * (1 + d / 40) : 0);
        _dummy.updateMatrix();
        eyes.setMatrixAt(i * 2 + e, _dummy.matrix);
      }
    });
    eyes.instanceMatrix.needsUpdate = true;
  },
  reset(run) { resetWildlife(run.wild.w); wildlife.place(run); },
  place(run) {
    for (const { m, animals } of run.wild.meshes) {
      animals.forEach((a, i) => {
        const sx = Math.sin(a.heading), cx = Math.cos(a.heading);
        const y = groundHeight(a.x, a.z), slope = (groundHeight(a.x + sx * 0.7, a.z + cx * 0.7) - groundHeight(a.x - sx * 0.7, a.z - cx * 0.7)) / 1.4;
        _dummy.position.set(a.x, y - 0.02 + wildHop(a), a.z);
        _dummy.rotation.set(-Math.atan(slope) * 0.8, a.heading, 0);
        _dummy.scale.setScalar(WILD[a.kind].scale * (a.young ? 0.72 : 1));
        _dummy.updateMatrix();
        m.setMatrixAt(i, _dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  },
  update(run, ctx, dt) {
    const h = run.state?.hike;
    stepWildlife(run.wild.w, dt, ctx.x, ctx.z, waterAt, h?.breath.pushing ? HASTE : 1);
    if (run.state && 'calm' in run.state) run.state.calm = { left: undisturbed(run.wild.w), of: run.def.wildlife.length };
    wildlife.place(run);
    this.eyes(run, ctx);
  }
};

// --- The stones ----------------------------------------------------------------------------------------------------------
const stones = {
  setup(run) {
    const m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardNodeMaterial({ color: 0x9a948a, roughness: 0.95 }), STONES.count);
    m.material.emissiveNode = vec3(0.32, 0.3, 0.27).mul(lampLight().mul(1.2).add(0.42)); // (paler than life: they come out of the dark, and one has to see them)
    m.frustumCulled = false; m.castShadow = !QUALITY.mobile; m.visible = false; m.name = 'HikeStones';
    run.group.add(run.storage(m));
    run.stones = m;
  },
  reset(run) {
    const h = run.state.hike, at = h.total * run.def.stonesAt;
    run.state.stones = createStones(pointAt(h.route, h.lengths, at), groundHeight);
    run.state.stones.s = at;
    run.stones.visible = false;
  },
  update(run, ctx, dt) {
    const s = run.state?.stones, h = run.state?.hike, H = run.hiker;
    if (!s || !h || run.phase !== 'running') return;
    if (!s.loose && h.furthest > s.s - STONES.ahead) {
      s.loose = true;
      H?.toast.show(msg('Stones!', 'Steinschlag!'), '#ffd34d', 2);
      run.audio?.rumble?.(70, { seconds: 5.5, severity: 0.7 });
    }
    const m = run.stones;
    m.visible = s.loose && !s.through;
    if (stepStones(s, ctx.x, ctx.z, groundHeight, dt) && h.stunT <= 0) {
      h.stunT = STONES.stun; h.breath.left *= 0.4;
      H?.toast.show(msg('Hit!', 'Getroffen!'), '#ffb3a8', 1.6);
      run.audio?.thump?.(0.6);
    }
    if (!m.visible) return;
    s.list.forEach((k, i) => {
      const on = !k.gone && s.t > k.wait, y = groundHeight(k.x, k.z);
      _dummy.position.set(k.x, y + k.r * 0.7 + k.hop, k.z);
      _dummy.rotation.set(k.roll, Math.atan2(k.vx, k.vz), 0); _dummy.scale.set(on ? k.r * 1.15 : 0, on ? k.r * 0.85 : 0, on ? k.r : 0);
      _dummy.updateMatrix();
      m.setMatrixAt(i, _dummy.matrix);
      if (on && k.hop === 0) dust(run, k.x, y, k.z, k.vx * 0.12, k.vz * 0.12, 1.7);
    });
    m.instanceMatrix.needsUpdate = true;
  }
};

// --- The summit ----------------------------------------------------------------------------------------------------------
// Sat on a flat stone, the cup of the thermos in both hands
const PERCH = { ...POSES.sit, hip: [0, 0.5, -0.06], hipR: [0.1, 0, 0], spine: [0.24, 0, 0], head: [-0.16, 0, 0], hands: [[0.07, 0.86, 0.3], [-0.07, 0.86, 0.3]], elbows: [[0.7, -0.7, 0], [-0.7, -0.7, 0]], feet: [[0.13, 0.08, 0.4], [-0.12, 0.08, 0.34]], feetR: [[0, 0.12, 0], [0, -0.12, 0]], knees: [[0.12, 0.6, 1], [-0.12, 0.6, 1]] };
const _from = new THREE.Vector3(), _to = new THREE.Vector3(), _eye = new THREE.Vector3(), _aim = new THREE.Vector3(), _sun = { x: 0, y: 0, z: 0 };
const summitView = {
  setup(run) {
    const cup = new THREE.Mesh(mergeGeometries([painted(new THREE.CylinderGeometry(0.04, 0.033, 0.075, 12), 0xc9ced3), painted(new THREE.CylinderGeometry(0.034, 0.034, 0.004, 12).translate(0, 0.036, 0), 0x3a2012)]), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.4 }));
    cup.visible = false; cup.name = 'ThermosCup';
    run.group.add(cup);
    const labels = createSummitLabels();
    run.cleanups.push(() => labels.root.remove());
    // the sun itself, brighter than the sky's own small disc (js/lighting.js): far behind the last mountains
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'), glow = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [[0, 1], [0.13, 1], [0.17, 0.55], [0.35, 0.2], [0.65, 0.05], [1, 0]]) glow.addColorStop(at, `rgba(255,${Math.round(246 - 60 * at)},${Math.round(214 - 130 * at)},${a})`);
    x.fillStyle = glow; x.fillRect(0, 0, 128, 128);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const disc = new THREE.Sprite(new THREE.SpriteNodeMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
    disc.visible = false; disc.frustumCulled = false; disc.name = 'HikeSunrise';
    run.group.add(disc);
    const v = { t: 0, on: false, cup, labels, disc, sit: 0, steam: 0 };
    run.view = { ...v, pose: (dt) => summitView.pose(run, dt) };
  },
  reset(run) { const v = run.view; v.t = 0; v.on = false; v.sit = 0; v.cup.visible = v.disc.visible = false; v.seat = null; v.labels.root.style.display = 'none'; },
  /** She walks over to the stone, sits down and has the cup in her hands; true while this poses her */
  pose(run, dt) {
    const v = run.view, h = run.state?.hike, H = run.hiker;
    if (!h || h.arrivedAt === null || !H) return false;
    const { me } = H, cm = run.hooks.controllerManager, person = cm.entities.person;
    if (!v.on) {
      v.on = true;
      v.seat = summitSpots(h.route).seat;
      sunVector(sunriseMinute() + 6, 0, _sun);
      v.yaw = Math.atan2(_sun.x, _sun.z);
      if (Math.hypot(me.x - person.position.x, me.z - person.position.z) > 2) me.place(person.position.x, person.position.z, person.heading, H.ground);
    }
    v.t += dt;
    const S = v.seat, y = groundHeight(S.x, S.z), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), stand = { x: S.x + fx * 0.5, z: S.z + fz * 0.5 };
    const left = me.walk(dt, stand.x, stand.z, 1.9, v.yaw, H.ground);
    if (left < 0.12 && Math.abs(Math.sin((me.rig.yaw - v.yaw) / 2)) < 0.15) v.sit = Math.min(1, v.sit + dt / 1.3);
    person.position.set(me.x, H.ground(null, me.x, me.z), me.z); person.heading = me.rig.yaw; person.speed = 0;
    run.lastPos?.copy(person.position);
    if (v.sit > 0) {
      const sip = ease(Math.max(0, Math.min(1, Math.sin(v.t * 0.55 - 1.2) * 4 - 2.6)));
      const pose = { ...PERCH, hands: PERCH.hands.map(([a, b, c]) => [a * (1 - 0.35 * sip), b + 0.36 * sip, c - 0.07 * sip]), head: [-0.16 - 0.12 * sip, 0.12 * Math.sin(v.t * 0.3), 0] };
      const k = ease(v.sit);
      me.strike(between(POSES.stand, pose, k), S.x + fx * 0.5 * (1 - k), y, S.z + fz * 0.5 * (1 - k), groundFrame(S.x, S.z, v.yaw, H.ground, 0));
      v.cup.visible = v.sit > 0.7;
      if (v.cup.visible) {
        me.palm(0, _from); me.palm(1, _to);
        v.cup.position.copy(_from).add(_to).multiplyScalar(0.5); v.cup.position.x += fx * 0.03; v.cup.position.z += fz * 0.03; v.cup.position.y += 0.02;
        v.cup.rotation.set(-0.9 * sip, v.yaw, 0, 'YXZ');
        v.steam -= dt;
        if (v.steam <= 0) { v.steam = 0.16; const c = v.cup.position; particles(run).spawn({ x: c.x, y: c.y + 0.06, z: c.z, vx: (Math.random() - 0.5) * 0.06, vy: 0.22, vz: (Math.random() - 0.5) * 0.06, life: 1.4, size0: 0.04, size1: 0.22, alpha: 0.12, r: 1, g: 0.95, b: 0.9, kind: 'smoke' }); }
      }
    }
    return true;
  },
  /** The camera: round from behind the walker to beside the one who sits, towards the sun, slowly closer */
  after(run, ctx, dt, cm, cs) {
    const v = run.view;
    if (!v?.on || !v.seat) return;
    const k = ease(v.t / 3.2), S = v.seat, y = groundHeight(S.x, S.z), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), drift = Math.min(1, v.t / 24);
    const back = 4.6 - 1.1 * drift, side = (1.55 - 0.3 * drift) * Math.max(0.35, Math.min(1, cs.camera.aspect / 1.5)); // (upright on a phone the view is narrow: more behind her)
    _eye.set(S.x - fx * back + fz * side, 0, S.z - fz * back - fx * side);
    _eye.y = Math.max(y + 1.5, groundHeight(_eye.x, _eye.z) + 0.8);
    _aim.set(S.x + fx * 60 + fz * 2, y + 1.6, S.z + fz * 60 - fx * 2);
    const cam = cs.camera;
    if (k < 1) {
      cam.getWorldDirection(_look);
      _eye.lerpVectors(cam.position, _eye, k);
      _eye.y = Math.max(_eye.y, groundHeight(_eye.x, _eye.z) + 0.8);
      _aim.sub(_eye).normalize(); _aim.lerpVectors(_look, _aim, k).normalize().multiplyScalar(20).add(_eye);
    }
    cam.position.copy(_eye);
    cam.up.set(0, 1, 0);
    cam.lookAt(_aim);
    cam.updateMatrixWorld();
    const up = sunVector(minuteOfDay(gameClock.total), 0, _sun).y * 57.3, D = cam.far * 0.92, size = D * 0.13;
    v.disc.visible = up > -0.6;
    v.disc.material.opacity = Math.min(1, (up + 0.6) / 1.3);
    v.disc.position.set(_sun.x, _sun.y, _sun.z).multiplyScalar(D).add(cam.position);
    v.disc.scale.set(size, size, 1);
    const show = v.t > 4 && live(run);
    v.labels.root.style.display = show ? '' : 'none';
    if (show) v.labels.update(cam, dt, true);
  }
};

export const HIKE_FEATURES = { hikeTrail, hiker, sunriseClock, headlamp, wildlife, stones, summitView };
