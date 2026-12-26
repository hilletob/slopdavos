import * as THREE from 'three/webgpu';
import { groundHeight, trodHeight } from './terrain.js';
import { particles } from './missions-kit.js';
import { makeCrowd, poseCrowd, blip } from './missions-gastro.js';
import { boardPlace, sponsorBoards } from './sponsor-boards.js';
import { dockPanel, hudSay } from './hud-kit.js';
import { FX_SHARE } from './missions-fx.js';
import { waving } from './flag-wave.js';
import { msg } from './messages.js';
import {
  TRAIL, COLUMNS, RIDE, MTB_CRASH_MS, flowCourse, trailSurface, createRide, stepRide, along, headingOf, placeOn, nearFlowTrail
} from './missions-data-bike.js';

// js/missions-bike.js
// (hud-kit)
// The bike race's runtime (js/missions-data-bike.js has the trail and the riding): the trail as earth on the slope, exactly
// the grid the bike rides on, in pieces along its way; the lips' planks and flags, the arches, spectators; the bike itself, which
// is the player's own (js/controllers.js `driver`), so that the cockpit view, the cluster and the touch controls go with it; a camera that
// follows the trail and not the bike's bars, so that a hairpin does not swing it round. Everything goes with the run.

const PIECE = 160, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (rate, dt) => 1 - Math.exp(-rate * dt), num = (k) => (k === true ? 1 : Number(k) || 0);
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const _m = new THREE.Matrix4(), _c = new THREE.Color(), _p = {}, _q = {};
const ARCH = { next: 0xff7a1a, ahead: 0xf2f2f0, done: 0x3fd66b };

// --- The trail -------------------------------------------------------------------------------------------------------------
/** Packed earth, light: the ruts of the tyres along it, small stones (v along the trail, 4 m a turn) */
function earthTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#cfcac2'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const l = 120 + rnd() * 130 | 0; g.fillStyle = `rgba(${l},${l - 6},${l - 16},${0.1 + rnd() * 0.2})`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 4, 1 + rnd() * 5); }
  for (const [x, w, a] of [[104, 10, 0.2], [142, 12, 0.22], [124, 8, 0.13]]) { g.fillStyle = `rgba(70,58,46,${a})`; for (let y = 0; y < 256; y += 4) g.fillRect(x + Math.sin((y / 256) * 6.283) * 4, y, w, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function plankTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { const l = 150 + ((i * 53) % 40); g.fillStyle = `rgb(${l},${l * 0.78 | 0},${l * 0.52 | 0})`; g.fillRect(0, i * 16, 128, 15); g.fillStyle = 'rgba(40,24,10,.75)'; g.fillRect(0, i * 16 + 14, 128, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** The trail's meshes: the grid's columns, and on either side the bank down into the slope */
function buildTrail(run, S) {
  const { c, y, cols } = S, W = cols + 4, EARTH = [0.5, 0.37, 0.25], RIM = [0.42, 0.33, 0.21], GRASS = [0.2, 0.25, 0.1];
  const mat = new THREE.MeshStandardNodeMaterial({ map: earthTexture(), vertexColors: true, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (let from = 0; from < c.n - 1; from += PIECE) {
    const rows = Math.min(PIECE, c.n - 1 - from) + 1, pos = new Float32Array(rows * W * 3), uv = new Float32Array(rows * W * 2), col = new Float32Array(rows * W * 3), idx = [];
    for (let a = 0; a < rows; a++) {
      const i = from + a, s = i * c.step;
      const put = (j, d, h, C) => {
        const k = a * W + j; placeOn(c, s, d, _p);
        pos[k * 3] = _p.x; pos[k * 3 + 1] = h ?? groundHeight(_p.x, _p.z) - 0.3; pos[k * 3 + 2] = _p.z;
        uv[k * 2] = 0.5 + d / 6; uv[k * 2 + 1] = s / 4; col.set(C, k * 3);
      };
      for (let j = 0; j < cols; j++) { const u = COLUMNS[j], edge = u < 0 ? c.right[i] : c.left[i]; put(j + 2, u * edge, y[i * cols + j], Math.abs(u) > 0.9 ? RIM : EARTH); }
      for (const [side, near, far, j] of [[-1, 1, 0, 0], [1, W - 2, W - 1, cols - 1]]) {
        const edge = side < 0 ? c.right[i] : c.left[i], h = y[i * cols + j];
        placeOn(c, s, side * (edge + 0.8), _q);
        put(near, side * (edge + 0.3), h - 0.04, GRASS);
        let foot = clamp((h - groundHeight(_q.x, _q.z)) * 1.3, 0.5, 2.6);
        // (not out over the next leg of a hairpin)
        while (foot > 0.4 && (placeOn(c, s, side * (edge + 0.5 + foot), _q), nearFlowTrail(_q.x, _q.z, 3.1, s))) foot -= 0.4;
        put(far, side * (edge + 0.3 + Math.max(0.1, foot)), null, GRASS);
      }
      if (a) for (let j = 0; j < W - 1; j++) { const p = (a - 1) * W + j, q = a * W + j; idx.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.name = 'FlowTrail'; m.receiveShadow = true;
    run.group.add(m);
  }
}
/** The lips: planks up to the edge, their two sides, a flag at each corner */
function buildLips(run, S) {
  const { c } = S, tables = c.features.filter((f) => f.kind === 'table'), wide = 1.15, pos = [], uv = [], idx = [];
  const quad = (P, U) => { const b = pos.length / 3; for (let i = 0; i < 4; i++) { pos.push(...P[i]); uv.push(...U[i]); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const at = (s, d, h) => { placeOn(c, s, d, _p); return [_p.x, S.at(s, d) + h, _p.z]; };
  const poles = [], colour = new THREE.MeshBasicNodeMaterial({ color: 0xff7a1a, side: THREE.DoubleSide });
  for (const f of tables) {
    const end = f.s0 + f.T.lip, n = 8, from = f.s0 + 1.2;
    for (let i = 0; i < n; i++) {
      const a = from + ((end - from) * i) / n, b = from + ((end - from) * (i + 1)) / n;
      quad([at(a, -wide, 0.05), at(a, wide, 0.05), at(b, wide, 0.05), at(b, -wide, 0.05)], [[0, a], [1, a], [1, b], [0, b]]);
    }
    quad([at(end, -wide, 0.05), at(end, wide, 0.05), at(end + 0.02, wide, -0.25), at(end + 0.02, -wide, -0.25)], [[0, 0], [1, 0], [1, 0.3], [0, 0.3]]);
    for (const side of [-1, 1]) { placeOn(c, end, side * (TRAIL.half + 0.15), _q); poles.push([_q.x, S.at(end, side * TRAIL.half), _q.z, _q.h, side]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const wood = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ map: plankTexture(), roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  wood.name = 'FlowTrailLips'; wood.receiveShadow = true;
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 5).translate(0, 0.75, 0), new THREE.MeshStandardNodeMaterial({ color: 0x2a2d33, roughness: 0.6 }), poles.length);
  const cloth = new THREE.InstancedMesh(waving(new THREE.PlaneGeometry(0.42, 0.28, 4, 1).translate(0.23, 1.32, 0), colour, 0.02), colour, poles.length);
  poles.forEach(([x, h, z, yaw, side], i) => { _m.makeRotationY(yaw + (side < 0 ? Math.PI : 0)).setPosition(x, h - 0.05, z); pole.setMatrixAt(i, _m); cloth.setMatrixAt(i, _m); });
  pole.frustumCulled = cloth.frustumCulled = false; pole.name = cloth.name = 'FlowTrailFlags';
  run.group.add(wood, run.storage(pole), run.storage(cloth));
}

function buildArches(run, S, cps) {
  // two posts and a banner over the trail, one instanced mesh
  const parts = [new THREE.BoxGeometry(0.16, 3.4, 0.16).translate(2.3, 1.7, 0), new THREE.BoxGeometry(0.16, 3.4, 0.16).translate(-2.3, 1.7, 0), new THREE.BoxGeometry(4.9, 0.6, 0.08).translate(0, 3.2, 0)];
  const arches = new THREE.InstancedMesh(mergeBoxes(parts), new THREE.MeshStandardNodeMaterial({ roughness: 0.6 }), cps.length);
  cps.forEach((q, i) => { arches.setMatrixAt(i, _m.makeRotationY(Math.atan2(q.tx, q.tz)).setPosition(q.x, S.at(q.s, 0) - 0.15, q.z)); arches.setColorAt(i, _c.set(ARCH.ahead)); });
  arches.castShadow = true; arches.frustumCulled = false; arches.name = 'MtbCheckpoints';
  run.group.add(run.storage(arches));
  // the advertising beside the last arches, facing the rider
  run.group.add(sponsorBoards(cps.slice(-4).flatMap((q, i) => { const h = Math.atan2(q.tx, q.tz); return [1, -1].map((side) => boardPlace(groundHeight, q.x + Math.cos(h) * 4.3 * side, q.z - Math.sin(h) * 4.3 * side, h + Math.PI, { w: 2.8, h: 0.8, who: (i + (side > 0 ? 1 : 0)) % 2 })); })));
  return arches;
}
function mergeBoxes(parts) {
  const pos = [], nor = [], idx = [];
  for (const g of parts) { const base = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (const i of g.index.array) idx.push(base + i); g.dispose(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
  return geo;
}
/** A few people beside two of the jumps and at the finish */
function buildCrowds(run, S) {
  const { c } = S, tables = c.features.filter((f) => f.kind === 'table'), spots = [0.3, 0.72].map((k) => { const f = tables[Math.round(k * (tables.length - 1))]; return f.s0 + f.T.lip + f.T.top; });
  return [...spots, c.length - 6].map((s, n) => {
    const p = placeOn(c, s, 0, {}), g = new THREE.Group();
    const at = [[-3.6, -1.2], [-3.9, 0.1], [-3.5, 1.3], [3.7, 0.4]].map(([side, ahead], i) => {
      const x = Math.cos(p.h) * side + Math.sin(p.h) * ahead, z = -Math.sin(p.h) * side + Math.cos(p.h) * ahead;
      return { x, z, y: groundHeight(p.x + x, p.z + z), yaw: Math.atan2(-x, -z), female: i % 2 === 1, figure: ['m04', 'f04', 'm02', 'f01'][(i + n) % 4] };
    });
    // (each on their own ground: one group a person's height, the slope is steep)
    const people = at.map((q) => { const one = new THREE.Group(); one.position.set(p.x + q.x, q.y, p.z + q.z); g.add(one); return makeCrowd([{ x: 0, z: 0, yaw: q.yaw, female: q.female, figure: q.figure }], one); });
    run.group.add(g);
    return { x: p.x, z: p.z, group: g, people };
  });
}

// --- Sounds and dust --------------------------------------------------------------------------------------------------------
/** The tyres over the dirt: a short rasp of filtered noise, lower than the horn sledge's runner */
function rasp(run, level = 0.4) {
  const A = run.audio;
  if (!A?.live) return;
  const ctx = A.audio.context, now = ctx.currentTime, src = A._noiseSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  bp.type = 'bandpass'; bp.Q.value = 1.8;
  bp.frequency.setValueAtTime(1500, now); bp.frequency.exponentialRampToValueAtTime(650, now + 0.45);
  g.gain.setValueAtTime(0.001, now); g.gain.exponentialRampToValueAtTime(level, now + 0.04); g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
  src.connect(bp).connect(g).connect(A.audio.mix);
  src.start(now, Math.random()); src.stop(now + 0.55);
}
function dust(run, r, n, out = 0) {
  const pb = run.workParticles, h = headingOf(flowCourse(), r.s); placeOn(flowCourse(), r.s, r.d, _p);
  for (let i = 0; i < n * FX_SHARE; i++) {
    const a = Math.random() * 6.3, v = 0.4 + Math.random() * 1.4;
    pb.spawn({ x: _p.x - Math.sin(h) * 0.5, y: r.y + 0.12, z: _p.z - Math.cos(h) * 0.5, vx: Math.sin(h) * r.v * 0.3 + Math.cos(a) * v + Math.cos(h) * out, vy: 0.5 + Math.random() * 1.1, vz: Math.cos(h) * r.v * 0.3 + Math.sin(a) * v - Math.sin(h) * out, gravity: 0.8, drag: 1.4, life: 0.7 + Math.random() * 0.6, size0: 0.15, size1: 1.1, alpha: 0.26, r: 0.62, g: 0.5, b: 0.36, kind: 'smoke' });
  }
}

// --- The feature --------------------------------------------------------------------------------------------------------------
const PRESS_KEYS = ['Space'];
const mtb = {
  setup(run) {
    const cm = run.hooks.controllerManager, bike = cm.entities.cyclist, S = trailSurface((x, z) => trodHeight(x, z, 1.2) + 0.04), cps = run.def.createState().cps;
    buildTrail(run, S); buildLips(run, S);
    particles(run);
    const w = run.mtb = {
      S, arches: buildArches(run, S, cps), crowds: buildCrowds(run, S), shown: -1, press: false, crouch: 0, bank: 0, tip: 0, dustT: 0, eye: new THREE.Vector3(), look: new THREE.Vector3(), camOn: false, lean0: bike.bikeFrame?.lean,
      hud: dockPanel(run, { rows: [{ id: 'flow', label: 'Flow' }], hidden: true })
    };
    cm.setBikeKind?.('mtb'); // (js/bicycles.js)
    w.lean0 = bike.bikeFrame?.lean;
    bike.driver = (dt, m) => mtb.drive(run, bike, dt, m);
    // (the ground under the wheels is the trail's: a plane through the bike along its way, in the air too)
    const plane = (x, z) => {
      const r = run.state?.ride, b = bike.position, dx = x - b.x, dz = z - b.z;
      return r && cm.activeMode === 'cyclist' && dx * dx + dz * dz < 6 ? b.y + (dx * Math.sin(bike.heading) + dz * Math.cos(bike.heading)) * w.tip : NaN;
    };
    cm.groundPatch = plane;
    run.cleanups.push(() => {
      if (cm.groundPatch === plane) cm.groundPatch = null;
      Object.assign(bike, { driver: null, coasting: false, leanAngle: 0, speed: 0 });
      bike.leanPivot.rotation.z = 0;
      if (bike.bikeFrame && w.lean0 !== undefined) bike.bikeFrame.lean = w.lean0;
      bike.position.y = groundHeight(bike.position.x, bike.position.z);
      cm.setBikeKind?.('ebike'); // (back on one's own)
    });
    run.vehiclePanel({ label: 'Mountain bike' }); // (the cluster at the bottom right, js/main.js: the cyclist's speed)
    run.actions([
      { id: 'mtb-press', role: 'act', kind: 'hold', label: 'press down · let go on a lip', touchLabel: 'Press', icon: 'i-press', keyboard: false, run: (on) => { w.press = !!on; } },
      { kind: 'hint', kbd: ['W'], label: 'pedal' }, { kind: 'hint', kbd: ['S'], label: 'brake' }, { kind: 'hint', kbd: ['A', 'D'], label: 'higher or lower on the wall' }
    ], { replace: true });
    run.listen(window, 'keyup', (e) => { if (PRESS_KEYS.includes(e.code)) w.press = false; });
    run.listen(window, 'blur', () => { w.press = false; });
  },
  key(run, e) {
    if (run.phase === 'intro' || !PRESS_KEYS.includes(e.code)) return;
    e.preventDefault?.(); e.stopImmediatePropagation?.();
    run.mtb.press = true;
  },
  reset(run) {
    const w = run.mtb, bike = run.hooks.controllerManager.entities.cyclist;
    run.state.ride = createRide(w.S);
    Object.assign(w, { shown: -1, press: false, crouch: 0, bank: 0, tip: 0, camOn: false });
    mtb.drive(run, bike, 0, run.hooks.controllerManager);
  },
  /** The bike to where the ride has it; js/controllers.js calls it in place of the bike's own driving, once a frame */
  drive(run, b, dt, cm) {
    const w = run.mtb, st = run.state, r = st?.ride, c = w.S.c;
    if (!r) return;
    const going = run.phase === 'running' || run.phase === 'done', pedal = num(cm.keys.forward), brake = run.phase === 'done' ? 0.6 : num(cm.keys.backward);
    if (going && dt > 0) {
      const input = { pedal: run.phase === 'done' ? 0 : pedal, brake, steer: clamp(cm.turnInput(dt), -1, 1), press: w.press };
      let left = Math.min(dt, 0.1);
      while (left > 1e-6) { const q = Math.min(left, 1 / 120); stepRide(r, input, q, w.S); left -= q; }
      st.crashes = r.crashes; st.penaltyMs = r.crashes * MTB_CRASH_MS;
      for (const e of r.events.splice(0)) if (run.phase === 'running') mtb.event(run, r, e);
    }
    placeOn(c, r.s, r.d, _p);
    const v = going ? r.v : 0, k = along(c, c.k, r.s), fallen = r.crashT > 0;
    b.position.set(_p.x, r.y, _p.z);
    run.lastPos?.copy(b.position);
    b.heading = _p.h + (v > 1 ? Math.atan2(r.dv, Math.max(4, v)) * 0.8 : 0);
    b.speed = v;
    const slope = r.air ? clamp(r.vy / Math.max(4, v), -0.55, 0.5) : (w.S.at(r.s + 0.5, r.d) - w.S.at(r.s - 0.5, r.d));
    w.tip += (slope - w.tip) * (dt > 0 ? ease(r.air ? 5 : 22, dt) : 1);
    // into the bend with the wall; laid over in the air for a style; on its side on the ground
    const styled = r.air && w.press ? 0.75 * (r.d >= 0 ? 1 : -1) : 0;
    const lean = fallen ? -1.3 * Math.sign(r.side || 1) : (r.air ? 0 : clamp(-Math.atan((v * v * k) / 9.81), -0.85, 0.85)) - clamp(r.dv * 0.07, -0.25, 0.25) + styled;
    w.bank += (lean - w.bank) * ease(fallen ? 9 : 7, dt);
    w.crouch += ((w.press && !r.air ? 1 : r.air ? 0.35 : 0) - w.crouch) * ease(12, dt);
    b.leanAngle = w.bank;
    b.footDown = (b.footDown || 0) + ((v < 0.35 && !fallen ? 1 : 0) - (b.footDown || 0)) * ease(5, dt);
    b.leanPivot.rotation.z = w.bank - b.footDown * 0.14;
    if (b.bikeFrame && w.lean0 !== undefined) b.bikeFrame.lean = w.lean0 + 0.24 * w.crouch;
    const turn = (v * dt) / (b.rearWheelRadius || 0.35), legs = pedal > 0 && !r.air && !w.press && v < RIDE.legs + 1 && Math.abs(k) < 1 / 12;
    b.coasting = !legs;
    b.frontWheel.rotation.x += turn; b.rearWheel.rotation.x += turn;
    if (legs) b.pedalPhase += Math.min(turn / 3.2 * 1.6, 11 * dt);
    b.crankPivot.rotation.x = b.pedalPhase;
    for (const q of b.pedals) q.rotation.x = -b.pedalPhase;
    const steer = clamp(k * 1.1 + r.dv * 0.05 + (styled ? 0.5 : 0), -0.5, 0.5);
    if (b.frontSteerPivot) b.frontSteerPivot.rotation.y = steer;
    if (b.handlebarPivot) b.handlebarPivot.rotation.y = steer;
    if (b.bikeFrame?.steerPivot) b.bikeFrame.steerAngle = steer;
    b.gaze = clamp(along(c, c.k, r.s + 6) * 3, -0.6, 0.6);
    // (the earth off the walls and behind hard braking)
    if (going && !r.air && v > 5 && (r.latG > 0.9 || brake > 0.3) && (w.dustT -= dt) <= 0) { w.dustT = 0.05; dust(run, r, 2, -Math.sign(k) * 1.2); }
  },
  event(run, r, e) {
    if (e.kind === 'pump') { blip(run, 'pock'); }
    else if (e.kind === 'air') { if (e.pop) blip(run, 'good'); }
    else if (e.kind === 'land') {
      const text = { t: e.time.toFixed(1) };
      run.audio?.thump?.(e.quality === 'soft' ? 0.18 : e.quality === 'ok' ? 0.3 : 0.6);
      dust(run, r, e.quality === 'soft' ? 6 : 14);
      if (e.styled) { hudSay(msg('Style! {t} s in the air', 'Style! {t} s in der Luft', text), 'gold', 1.3); blip(run, 'good'); }
      else if (e.quality === 'loose') hudSay('Let go of Space before the landing', 'warn', 1.6);
      else if (e.quality === 'hard') hudSay('Hard landing', 'warn', 1.1);
      else if (e.time > 0.7) hudSay(msg('{t} s in the air', '{t} s in der Luft', text), 'ok', 1);
    } else if (e.kind === 'grass') { hudSay('Over the edge!', 'warn', 1); rasp(run); dust(run, r, 8); }
    else if (e.kind === 'crash') { hudSay(msg('Crash! +{s} s', 'Sturz! +{s} s', { s: MTB_CRASH_MS / 1000 }), 'bad', 2); run.audio?.thump?.(0.8); rasp(run, 0.6); dust(run, r, 26); }
    else if (e.kind === 'rail' && e.g > 1.2 && r.flow > 0.4) blip(run, 'good');
  },
  update(run, ctx, dt) {
    const w = run.mtb, st = run.state, r = st?.ride;
    run.workParticles?.update(dt, ctx.camera);
    if (!st || w.shown === st.next) return;
    // the arches' colours: the next one orange, the passed ones green
    for (let i = 0; i < st.cps.length; i++) w.arches.setColorAt(i, _c.set(i < st.next ? ARCH.done : i === st.next ? ARCH.next : ARCH.ahead));
    w.arches.instanceColor.needsUpdate = true;
    if (w.shown >= 0 && r && st.next > 0) blip(run, 'good');
    w.shown = st.next;
  },
  after(run, ctx, dt) {
    const w = run.mtb, r = run.state?.ride, cs = run.hooks.cameraSystem;
    for (const q of w.crowds) { const near = Math.hypot(ctx.x - q.x, ctx.z - q.z) < 130; q.group.visible = near; if (near) for (const p of q.people) poseCrowd(p, dt); }
    w.hud.show(live(run) && !!r);
    if (!r) return;
    w.hud.update({ rows: { flow: { f: r.flow, tone: r.flow > 0.75 ? 'gold' : r.flow > 0.35 ? 'ok' : 'info' } } });
    if (run.disposed || run.phase === 'intro' || cs?.activePresetId !== 'chase' || cs.isDragging || cs.userOrbitTimer > 0) { w.camOn = false; return; }
    camera(w, r, ctx.camera, dt);
  }
};
/** Behind the bike along the trail, a little above the wall; it looks through the bend, and lets a jump rise in the picture */
const CAM = { back: 5.4, fast: 0.13, up: 2.15, ahead: 5 };
function camera(w, r, cam, dt) {
  const { S } = w, c = S.c, back = CAM.back + CAM.fast * r.v, s = r.s - back, over = Math.min(0, s), want = _eye, aim = _aim;
  placeOn(c, Math.max(0, s), r.d * 0.55, _p);
  want.set(_p.x + Math.sin(_p.h) * over, 0, _p.z + Math.cos(_p.h) * over);
  // (in a hairpin the way back is not the way behind: half of each keeps the bike in the picture)
  const h = headingOf(c, r.s); placeOn(c, r.s, r.d, _q);
  want.x += (_q.x - Math.sin(h) * back - want.x) * 0.45; want.z += (_q.z - Math.cos(h) * back - want.z) * 0.45;
  const floor = Math.max(groundHeight(want.x, want.z), S.at(Math.max(0, s), 0));
  want.y = Math.max(floor + 1.5, S.at(r.s, 0) + CAM.up + (r.y - S.at(r.s, r.d)) * 0.4);
  placeOn(c, Math.min(c.length, r.s + (r.crashT > 0 ? 0.5 : CAM.ahead * (0.35 + 0.65 * Math.min(1, r.v / 8)))), r.d * 0.6, _p);
  aim.set(_q.x + (_p.x - _q.x) * 0.7, r.y + 0.95, _q.z + (_p.z - _q.z) * 0.7);
  if (!w.camOn || w.eye.distanceTo(want) > 20) { w.eye.copy(want); w.look.copy(aim); } else { w.eye.lerp(want, ease(6.5, dt)); w.look.lerp(aim, ease(11, dt)); }
  w.camOn = true;
  cam.position.copy(w.eye);
  cam.lookAt(w.look);
  cam.updateMatrixWorld();
}
const _eye = new THREE.Vector3(), _aim = new THREE.Vector3();

export const BIKE_FEATURES = { mtb };
