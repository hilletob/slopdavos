import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, positionWorld, smoothstep } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { gameClock, MINUTES_PER_DAY, dayOf } from './game-clock.js';
import { msg } from './messages.js';
import { painted } from './missions-props.js';
import { particles } from './missions-kit.js';
import { CameraShake, FX_SHARE, SlideSound, edgeSound, snowPuff, snowSpray } from './missions-fx.js';
import { BONES, Cast, POSES, between, ease, groundFrame, turnTowards } from './mission-people.js';
import { PoleSet, Speech, createSkinGait, playerModel, poleArms, skinPose } from './missions-tour.js';
import { beep, buildCrown, buildDebris } from './missions-splitboard.js';
import { addTrack, buildTrack } from './snow-track.js';
import { addToTrail, createPartner, createTrail, slopeAt, stepPartner, trailEnd } from './missions-data-splitboard.js';
import { lineLength, pointAt, riderSpeed, travelHeading } from './missions-data-snow.js';
import { skierPose } from './winter-sports.js';
import { tucking } from './character/freeride.js';
import { bumpRider, plank } from './ski-theft.js';
import { createSummitLabels } from './names.js';
import { QUALITY } from './quality.js';
import {
  BULLETINS, DOWN_ROUTE, KEYS, LIFT_ID, PLACES, SAY, STAGES, TOUR, UP_ROUTE, advance, clockMinute, corniceEdges, createTour, downAt, ground, multiplier, needleAt,
  says, settlePlan, stageOf, stepTour, toggleKey, upAt
} from './missions-data-pischahorn.js';
import { createPlanPanel, createTourHud } from './missions-pischahorn-hud.js';

// js/missions-pischahorn.js
// (hud-kit)
// The runtime of the ski tour on the Pischahorn (js/missions-data-pischahorn.js has the rules, js/missions-pischahorn-hud.js the
// panels). PISCHAHORN_FEATURES, merged into js/missions.js FEATURES:
//   pischahorn  the player's own figure in touring clothes and Flurina (js/mission-people.js), on their own touring skis: carried
//               into the cabin of the real Pischabahn (js/lift-rides.js; the lift's own figure steps aside meanwhile), skins
//               pressed on at the top, the skin track with its kick turns, the skis on the pack over the ridge, two tracks of
//               turns in the powder. The slope classes and both lines of each key slope lie on the snow like a map laid over it
//               (Q); the cornice along the lee of the crest, the gusts with their drift, the slab with its crown and the airbag.
//               The flat parts pass in a time lapse, the camera standing off and the sun moving; the clock goes with the way.
// Everything goes with the run's group and its cleanups.

const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _s = new THREE.Vector3();
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _eye = new THREE.Vector3(), _aim = new THREE.Vector3(), _e = new THREE.Euler();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const num = (v) => (v === true ? 1 : Number(v) || 0);
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const snow = (_o, x, z) => groundHeight(x, z) + 0.02;
const SIDES = [1, -1];

// --- What they carry -------------------------------------------------------------------------------------------------------------------
/** A pair of touring skis: placed one by one; the skins under them come and go */
function buildSkis(run, colour, tip) {
  const ski = (() => {
    const parts = [plank(1.68, 0.1, 0.016, 0.11, 0.02, 0.47)].map((g) => painted(g, colour));
    const bit = (w, h, d, x, y, z, hex) => painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), hex);
    parts.push(bit(0.085, 0.004, 0.3, 0, 0.019, 0.56, tip), bit(0.05, 0.026, 0.07, 0, 0.03, 0.13, 0x17191d), bit(0.055, 0.034, 0.075, 0, 0.034, -0.15, 0x17191d), bit(0.012, 0.03, 0.02, 0, 0.055, 0.15, 0xc4c9ce));
    for (const g of parts) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    const out = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    return out;
  })();
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.4, side: THREE.DoubleSide }), plush = new THREE.MeshStandardNodeMaterial({ color: 0x7a2fb5, roughness: 0.95 });
  const strip = new THREE.BoxGeometry(0.084, 0.006, 1).translate(0, -0.004, -0.5); // (from its tip back: as long as it is stuck on)
  return SIDES.map(() => {
    const m = new THREE.Mesh(ski, material), s = new THREE.Mesh(strip, plush);
    for (const o of [m, s]) { o.matrixAutoUpdate = false; o.frustumCulled = false; o.castShadow = !QUALITY.mobile || o === m; run.group.add(o); }
    m.name = 'TourSki';
    return { ski: m, skin: s };
  });
}
/** One ski at `p`, turned by `q`; `skin`: how much of the skin is on (0..1) */
function placeSki(one, p, q, skin = 0) {
  one.ski.matrix.compose(p, q, ONE); one.ski.matrixWorldNeedsUpdate = true;
  one.skin.visible = skin > 0.02;
  if (one.skin.visible) { _v.set(0, 0, 0.8).applyQuaternion(q).add(p); one.skin.matrix.compose(_v, q, _s.set(1, 1, 1.5 * skin)); one.skin.matrixWorldNeedsUpdate = true; }
}
const hideSkis = (pair) => { for (const k of pair) { k.ski.matrix.copy(HIDE); k.ski.matrixWorldNeedsUpdate = true; k.skin.visible = false; } };
/** Strapped to the sides of the rucksack, the tips together over the head (the chest's bone carries them) */
function skisOnPack(pair, fig) {
  const { rig } = fig, a = rig.pose, o = BONES.CHEST * 8, s = rig.s;
  _q.set(a[o], a[o + 1], a[o + 2], a[o + 3]); _p.set(a[o + 4], a[o + 5], a[o + 6]);
  pair.forEach((k, i) => {
    const side = SIDES[i];
    _w.set(side * 0.165, 1.34, -0.25).multiplyScalar(s).applyQuaternion(_q).add(_p);
    _q2.setFromEuler(_e.set(-Math.PI / 2, 0, side * 0.14, 'ZXY')).premultiply(_q);
    placeSki(k, _w, _q2);
  });
}
/** Standing upright in the snow or on the cabin's floor at (x, y, z) */
function skisUpright(pair, x, y, z, yaw) {
  _q2.setFromEuler(_e.set(-Math.PI / 2 + 0.05, 0, 0)).premultiply(_q.setFromAxisAngle(UP, yaw));
  pair.forEach((k, i) => placeSki(k, _w.set(x + Math.cos(yaw) * (i ? -0.06 : 0.06), y + 0.77, z - Math.sin(yaw) * (i ? -0.06 : 0.06)), _q2));
}
/** The airbag: the two cushions out of the rucksack */
function buildAirbag(run) {
  const m = new THREE.Mesh(mergeGeometries([new THREE.SphereGeometry(0.3, 14, 10).scale(1, 1.25, 0.75).translate(0.34, 0, 0), new THREE.SphereGeometry(0.3, 14, 10).scale(1, 1.25, 0.75).translate(-0.34, 0, 0)]), new THREE.MeshStandardNodeMaterial({ color: 0xff6a1a, roughness: 0.55 }));
  m.visible = false; m.castShadow = true; m.name = 'Airbag';
  run.group.add(m);
  return m;
}

// --- On the snow: the slope classes, the lines, the cornice ----------------------------------------------------------------------------
const YELLOW = [1, 0.86, 0.25], ORANGE = [0.97, 0.56, 0.2], RED = [0.88, 0.24, 0.38], CORE = [0.96, 0.22, 0.6];
/** Seen from afar, gone under the feet: close by the snow stays snow */
const flat = (near = 5, far = 30, least = 0.2) => {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 }), c = attribute('tint', 'vec4');
  m.colorNode = c.xyz;
  m.opacityNode = c.w.mul(smoothstep(near, far, positionWorld.distance(cameraPosition)).mul(1 - least).add(least));
  return m;
};
const tinted = (pos, col, idx, material) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  return new THREE.Mesh(g, material);
};
/** The slope classes round a key slope as a wash of colour over the snow, running out softly at 30°; the core zone's in magenta */
function buildClasses(key, critical) {
  const all = [...key.safe, ...key.direct], xs = all.filter((_, i) => i % 2 === 0), zs = all.filter((_, i) => i % 2), cell = QUALITY.mobile ? 8 : 5, pad = 60, S = {};
  const x0 = Math.min(...xs) - pad, z0 = Math.min(...zs) - pad, nx = Math.ceil((Math.max(...xs) + pad - x0) / cell), nz = Math.ceil((Math.max(...zs) + pad - z0) / cell), pos = [], col = [], idx = [], mix = (p, q, f) => p.map((v, k) => v + (q[k] - v) * clamp(f, 0, 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * cell, z = z0 + j * cell;
    slopeAt(groundHeight, x, z, S, 11);
    const d = (S.slope * 180) / Math.PI, rim = Math.min(1, (Math.min(i, j, nx - i, nz - j) * cell) / 40);
    const rgb = critical ? mix(CORE, RED, (d - 38) / 14) : d < 36 ? mix(YELLOW, ORANGE, (d - 31) / 5) : mix(ORANGE, RED, (d - 36) / 6);
    pos.push(x, groundHeight(x, z) + 0.22, z);
    col.push(...rgb, ease(clamp((d - 28.5) / 4.5, 0, 1)) * rim * (critical ? 0.3 : 0.16));
    if (!i || !j) continue;
    const v = j * (nx + 1) + i, w = v - nx - 1, at = (k) => col[k * 4 + 3];
    if (at(v) + at(v - 1) + at(w) + at(w - 1) > 0.004) idx.push(w - 1, v - 1, w, w, v - 1, v);
  }
  const m = tinted(pos, col, idx, flat());
  m.renderOrder = 1; m.name = 'SlopeClasses';
  return m;
}
/** Dashes along a line on the snow, soft at both edges */
function buildLine(pts, rgb, { wide = 0.62, dash = 3.6, gap = 4.4, alpha = 0.6, from = 0, to = lineLength(pts) } = {}) {
  const pos = [], col = [], idx = [];
  for (let s = from; s < to - 1; s += dash + gap) for (let k = 0; k <= 4; k++) {
    const u = Math.min(to, s + (dash * k) / 4), p = pointAt(pts, u), a = pointAt(pts, Math.max(0, u - 3)), b = pointAt(pts, u + 3), L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = (b.z - a.z) / L, nz = -(b.x - a.x) / L, v = pos.length / 3;
    for (const e of [-1, 0, 1]) { const x = p.x + nx * e * wide * 0.5, z = p.z + nz * e * wide * 0.5; pos.push(x, groundHeight(x, z) + 0.24, z); col.push(...rgb, e ? 0 : k === 0 || k === 4 ? alpha * 0.25 : alpha); }
    if (k) for (const e of [0, 1]) { const q = v - 3 + e, r = v + e; idx.push(q, r, q + 1, q + 1, r, r + 1); }
  }
  const m = tinted(pos, col, idx, flat(3, 14, 0.5));
  m.renderOrder = 2; m.name = 'TourLine';
  return m;
}
const BLUE = [0.12, 0.42, 0.95], GREEN = [0.1, 0.72, 0.36];
/** The cornice: the wind's lip of snow along the lee of the crest, hanging over */
function buildCornice(run) {
  const E = corniceEdges(groundHeight), pos = [], idx = [];
  // (across it: back on the ridge, the top, the lip, under it, the wall)
  const across = [[-2.6, 0.02], [-1.1, 0.34], [0.1, 0.52], [0.75, 0.36], [0.62, 0.02], [-0.1, -0.7]];
  const line = [];
  for (let i = 0; i < E.length - 1; i++) for (const f of [0, 0.5]) { const a = E[i], b = E[i + 1], mix = (k) => a[k] + (b[k] - a[k]) * f; line.push({ x: mix('x') + mix('lx') * mix('d'), z: mix('z') + mix('lz') * mix('d'), lx: mix('lx'), lz: mix('lz'), k: 0.8 + 0.25 * Math.sin(i * 1.7 + f * 2) }); }
  line.forEach((e, i) => {
    const end = Math.min(1, i / 6, (line.length - 1 - i) / 6);
    for (const [d, y] of across) { const x = e.x + e.lx * d * e.k, z = e.z + e.lz * d * e.k; const lip = groundHeight(e.x + e.lx * Math.min(0, d), e.z + e.lz * Math.min(0, d)) + y * e.k + 0.05, under = groundHeight(x, z) - 0.2; pos.push(x, under + (lip - under) * end, z); }
    if (i) for (let k = 0; k < across.length - 1; k++) { const a = (i - 1) * across.length + k, b = i * across.length + k; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ color: 0xf1f5fa, roughness: 0.95, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true; m.name = 'Cornice'; m.userData.keepCpu = true;
  run.group.add(m);
  return { mesh: m, home: Float32Array.from(pos), per: across.length, line };
}
function breakCornice(c, x, z) {
  const p = c.mesh.geometry.attributes.position;
  c.line.forEach((e, i) => { const d = Math.hypot(e.x - x, e.z - z); if (d > 6) return; for (let k = 1; k < c.per; k++) { const v = i * c.per + k; p.setY(v, groundHeight(p.getX(v), p.getZ(v)) - 0.12); } });
  p.needsUpdate = true; c.mesh.geometry.computeVertexNormals();
}
function mendCornice(c) { c.mesh.geometry.attributes.position.array.set(c.home); c.mesh.geometry.attributes.position.needsUpdate = true; c.mesh.geometry.computeVertexNormals(); }

/** The safe spots: a ring of small flags in the snow */
function buildSpots(run, spots) {
  const parts = [];
  for (const p of spots) for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.6, x = p.x + Math.cos(a) * TOUR.spotR * 0.62, z = p.z + Math.sin(a) * TOUR.spotR * 0.62, y = groundHeight(x, z);
    parts.push(painted(new THREE.CylinderGeometry(0.018, 0.018, 1.5, 6).translate(x, y + 0.65, z), 0x23262c), painted(new THREE.BoxGeometry(0.42, 0.28, 0.012).translate(x + 0.22, y + 1.25, z), 0x22b35e));
  }
  const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7 }));
  for (const g of parts) g.dispose();
  m.castShadow = true; m.name = 'SafeSpots';
  run.group.add(m);
}

// --- The feature --------------------------------------------------------------------------------------------------------------------------
const pischahorn = {
  setup(run) {
    const cm = run.hooks.controllerManager, person = cm.entities.person;
    const cast = new Cast(run, 2), model = playerModel(), female = model[0] === 'f';
    const me = cast.add({ model, me: true, outfit: 'skitourer', seed: 0.31, female }), mate = cast.add({ model: model === 'f04' ? 'f01' : 'f04', outfit: 'skitourerF', seed: 0.66, female: true });
    for (const f of [me, mate]) f.wear({ pack: true, poles: false });
    const s = run.tour = {
      cast, me, mate, person, poles: new PoleSet(run, 2), skis: [buildSkis(run, 0x1c2a44, 0xf2a21a), buildSkis(run, 0xf4f5f3, 0x18a2a6)], gaits: [createSkinGait(), createSkinGait()],
      airbag: buildAirbag(run), track: buildTrack(run), hud: createTourHud(run), speech: new Speech(run, 'Flurina'), shake: new CameraShake(), wind: new SlideSound(run.audio?.audio, 'edge'),
      map: null, showMap: true, plan: null, stage: null, key: {}, btn: false, tap: false, was: false, t: 0, said: {}, clock: -1, spray: [{ acc: 0 }, { acc: 0 }], shape: { style: 'carve', skill: 1, lean: 0, plant: 0, phase: 0 },
      partner: null, trail: null, replay: [], behind: 0, side: 1, drift: 0, gust: 0, boarding: false, labels: createSummitLabels(), look: 0, kneel: 0, brace: 0, fall: 0,
      saved: { chaseDistance: person.chaseDistance, chaseHeight: person.chaseHeight }, savedY: person.cameraTargetOffset.y, liftPoser: cm.liftPoser
    };
    s.labels.root.style.display = 'none';
    run.cleanups.push(() => s.labels.root.remove());
    s.cornice = buildCornice(run);
    buildSpots(run, run.def.objectives ? SPOT_LIST : []);
    cm.personDriver = (dt) => drive(run, dt, cm);
    const g = () => run.state?.game, at = (...ids) => live(run) && ids.includes(g() && stageOf(g()).kind || '') || (live(run) && !!g() && ids.includes(stageOf(g()).id));
    run.button('up', null);
    const hint = (kbd, label, ...on) => ({ kind: 'hint', kbd, label, when: () => at(...on) });
    run.actions([
      hint(['W'], 'walk', 'skin', 'foot'), hint(['A', 'D'], 'turn', 'skin', 'foot'),
      hint(['A', 'D'], 'turn, left and right in one rhythm', 'ski'), hint(['W'], 'tuck', 'ski'), hint(['S'], 'brake', 'ski'),
      { id: 'pi-board', role: 'act', label: 'Get in', icon: 'i-hand', keyboard: false, when: () => at('valley'), run: () => { board(run); } },
      ...[0, 1, 2].map((k) => ({ id: `pi-slope-${k}`, label: () => msg('slope {n}', 'Hang {n}', { n: k + 1 }), keys: [`Digit${k + 1}`], kbd: [String(k + 1)], keyboard: false, touch: false, pad: ['x', 'y', 'b'][k], when: () => at('ride') && !g().plan.done, run: () => mark(run, k) })),
      { id: 'pi-settle', role: 'act', label: 'settle the plan', keyboard: false, touch: false, when: () => at('ride') && !g().plan.done, run: () => settle(run) },
      { id: 'pi-act', role: 'act', kind: 'hold', label: () => ACT[actOf(g())][0], touchLabel: () => ACT[actOf(g())][1], icon: 'i-swap', keyboard: false, when: () => at('skins', 'skin', 'pack', 'foot', 'summit'), run: (on) => { s.btn = on; if (on) s.tap = true; } },
      { id: 'pi-jump', role: 'act', kind: 'hold', label: 'hold and let go: jump', touchLabel: 'Jump', icon: 'i-press', keyboard: false, when: () => at('ski'), run: (on) => { s.btn = on; } },
      { id: 'pi-push', role: 'fast', kind: 'hold', label: 'hold: quicker', touchLabel: 'Quicker', icon: 'i-forward', keyboard: false, when: () => at('skin', 'foot'), run: (on) => { s.pushBtn = on; } },
      { id: 'pi-map', role: 'look', label: 'slope map', touchLabel: 'Slopes', icon: 'i-map', keyboard: false, when: () => at('skin', 'ski'), run: () => { s.showMap = !s.showMap; } }
    ], { replace: true });
    run.listen(window, 'keyup', (e) => { if (e.code === 'Space') s.key.space = false; else if (e.key === 'Shift') s.key.push = false; }, { capture: true });
    run.listen(window, 'blur', () => { s.key = {}; s.btn = s.pushBtn = false; });
    run.vehiclePanel({
      label: 'Ski tour', topSpeedKmh: 80, camera: true,
      at: () => { const p = cm.getActiveEntity().position; return { x: p.x, y: p.y, z: p.z }; }, speed: () => cm.getActiveEntity().speed
    });
  },
  /** The stages with nothing to walk or steer: no joystick meanwhile */
  ownControls(run) { const g = run.state?.game; return !!g && (['valley', 'ride', 'skins', 'pack', 'summit'].includes(stageOf(g).id) || stageOf(g).kind === 'lapse'); },
  key(run, e) {
    const s = run.tour, g = run.state?.game;
    if (!g || !(live(run) || run.phase === 'loading')) return;
    const S = stageOf(g), eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.code === 'Space') { eat(); if (e.repeat) return; if (S.id === 'ride') settle(run); else if (S.id === 'valley') board(run); else { s.key.space = true; s.tap = true; } } else if (e.key === 'Shift') s.key.push = true;
    else if (e.repeat) return;
    else if (e.code === 'KeyE' || (e.code === 'KeyF' && S.id === 'valley')) { eat(); if (S.id === 'valley') board(run); } else if (e.code === 'KeyF' || e.code === 'KeyT') eat(); // (no getting off half-way, no skipping)
    else if (e.code === 'KeyC' || e.code === 'KeyQ') { eat(); s.showMap = !s.showMap; } else if (S.id === 'ride' && /^(Digit|Numpad)[123]$/.test(e.code)) { eat(); mark(run, Number(e.code.at(-1)) - 1); }
  },
  reset(run) {
    const s = run.tour, cm = run.hooks.controllerManager, st = run.resolveStart();
    const g = run.state.game = createTour(groundHeight, BULLETINS[Math.floor(Math.random() * BULLETINS.length)]);
    if (cm.liftPoser !== s.liftPoser) cm.liftPoser = s.liftPoser;
    Object.assign(g.sk, { x: st.x, z: st.z, y: groundHeight(st.x, st.z), heading: st.heading });
    s.stage = null; s.said = {}; s.clock = -1; s.boarding = false; s.wants &&= run.phase === 'loading'; s.key = {}; s.btn = s.tap = s.pushBtn = false; s.t = 0; s.replay.length = 0; s.behind = 0; s.kneel = s.brace = s.fall = 0;
    s.speech.clear(); s.plan?.remove(); s.plan = null; s.showMap = true;
    for (const k of ['crown', 'debris', 'map']) if (s[k]) { s[k].removeFromParent(); s[k].traverse((o) => o.geometry?.dispose()); s[k] = null; }
    s.map = buildMap(run, g);
    mendCornice(s.cornice);
    for (let i = 0; i < s.track.mesh.count; i++) s.track.mesh.setMatrixAt(i, HIDE);
    s.track.mesh.instanceMatrix.needsUpdate = true; s.track.next = 0; s.track.me.last = s.track.reto.last = null;
    s.poles.hide(0); s.poles.hide(1);
    s.labels.root.style.display = 'none';
    s.day = dayOf(gameClock.total);
    cm.personDriver = (dt) => drive(run, dt, cm);
    cm.setEntityHidden('person', true);
    s.me.place(st.x, st.z, st.heading, snow);
    const m = { x: st.x - 1.5, z: st.z + 0.8 };
    s.mate.place(m.x, m.z, Math.atan2(st.x - m.x, st.z - m.z), snow);
    s.partner = createPartner();
    enter(run, cm);
    turnClock(run, true);
  },
  teardown(run) {
    const s = run.tour, cm = run.hooks.controllerManager, p = cm.entities.person;
    if (!s) return;
    cm.liftPoser = s.liftPoser; cm.personDriver = null;
    if (cm.activeMode === 'lift') run.hooks.selectMode('person');
    cm.setEntityHidden('person', cm.activeMode !== 'person');
    Object.assign(p, s.saved); p.cameraTargetOffset.y = s.savedY; p.slopePitch = 0; p.speed = 0;
    p.rig.placed = false;
    p.position.y = groundHeight(p.position.x, p.position.z);
    s.wind.set(0, 1);
  },
  update(run, ctx, dt, cm) {
    run.audio?.prepare?.('snow-whump', 'avalanche-roar');
    const s = run.tour, g = run.state?.game;
    if (!g) return;
    s.t += dt;
    s.speech.update(dt);
    run.workParticles?.update(dt, ctx.camera);
    const S = stageOf(g);
    if (s.wants && run.phase !== 'loading') board(run);
    if (S.id === 'ride' && live(run)) ride(run, g, dt, cm);
    if (s.stage !== S.id) enter(run, cm);
    for (const e of g.events.splice(0)) heard(run, g, e);
    turnClock(run);
    hud(run, g, dt);
    talk(run, g);
    if (s.map) { const on = s.showMap && (S.kind === 'skin' || S.kind === 'ski'); s.map.visible = on; }
  },
  after(run, ctx, dt, cm, cs) {
    const s = run.tour, g = run.state?.game;
    if (!g) return;
    const S = stageOf(g), pov = cs.activePresetId === 'pov' && (S.kind === 'skin' || S.kind === 'ski' || S.kind === 'foot');
    if (s.plan) s.plan.show(live(run));
    s.me.shown = !pov; s.mate.shown = true;
    if (cm.activeMode !== 'lift') pose(run, g, dt);
    s.cast.flush();
    if (s.track.dirty) { s.track.mesh.instanceMatrix.needsUpdate = true; s.track.dirty = false; }
    camera(run, g, S, dt, cs);
    s.shake.apply(cs.camera, dt);
  }
};

const ACT = {
  skins: ['press the skin on', 'Press on'], kick: ['kick turn · flick the heel', 'Kick turn'], pack: ['hold: skis on the pack', 'Hold'], foot: ['hold: stand in the gust', 'Stand'], summit: ['hold: skins off', 'Hold']
};
const actOf = (g) => { const S = g && stageOf(g); return !S ? 'kick' : S.kind === 'foot' ? 'foot' : ACT[S.id] ? S.id : 'kick'; };
const SPOT_LIST = [505, 960].map((s) => downAt(s));

function buildMap(run, g) {
  const m = new THREE.Group();
  m.name = 'TourMap';
  KEYS.forEach((k, i) => {
    const crit = g.critical[i];
    m.add(buildClasses(k, crit), buildLine(k.safe, BLUE, { alpha: crit ? 0.8 : 0.35 }));
    if (!crit) m.add(buildLine(k.direct, GREEN, { alpha: 0.85 }));
  });
  for (const S of STAGES) if (S.kind === 'skin' && S.key == null) m.add(buildLine(UP_ROUTE, BLUE, { from: S.from, to: S.to }));
  const at = (id) => STAGES.find((q) => q.id === id);
  m.add(buildLine(UP_ROUTE, BLUE, { from: at('gap').from, to: 692 }), buildLine(DOWN_ROUTE, BLUE, { from: 325, to: at('taelli').to }), buildLine(DOWN_ROUTE, BLUE, { from: at('meder').from, to: at('meder').to }));
  for (const o of m.children) { o.matrixAutoUpdate = false; o.frustumCulled = true; }
  run.group.add(m);
  return m;
}

// --- The Pischabahn --------------------------------------------------------------------------------------------------------------------------
function board(run) {
  const s = run.tour, cm = run.hooks.controllerManager, g = run.state?.game, lifts = cm.lifts, line = lifts?.lines.find((l) => l.id === LIFT_ID);
  if (s.boarding || !g || stageOf(g).id !== 'valley' || run.phase === 'intro') return;
  s.wants = run.phase === 'loading'; // (the town still coming: as soon as it stands)
  if (s.wants) return;
  s.boarding = true;
  const go = () => {
    s.boarding = false;
    if (run.disposed || !live(run)) return;
    if (!line) { advance(g); settlePlan(g); arrive(run); return; } // (no lift on the map: up all the same)
    lifts.board({ line, end: 'valley' }, { soon: true });
    cm.liftPoser = (dt, person) => { person.rig.pose.fill(0); person.rig.placed = false; run.lastPos.copy(cm.entities.lift.position); inCabin(run, dt, lifts); lookOn(run, lifts, cm); }; // (the cabin brought down from up the line is no teleport)
    s.pace = 1; s.outside = null;
    run.hooks.selectMode('lift');
    recentre(run);
    advance(g);
  };
  if (run.hooks.fastForward?.behindVeil) run.hooks.fastForward.behindVeil(go)?.then((ok) => { if (!ok) s.boarding = false; }); else go();
}
const recentre = (run) => { const cs = run.hooks.cameraSystem; cs?.resetOrbit?.(); if (cs) { cs.followEntity = null; cs.initialized = false; } };
function mark(run, k) { const g = run.state.game; toggleKey(g, k); beep(run, g.plan.marks[k] ? 880 : 620, 0.05, 0.05); run.tour.plan?.paint(g.plan.marks, null); run.hooks.actions?.notify(); }
function settle(run) {
  const g = run.state.game, s = run.tour;
  if (g.plan.done || stageOf(g).id !== 'ride' || g.t < 0.6) return;
  const right = g.plan.marks.map((m, k) => m === g.critical[k]);
  settlePlan(g);
  s.plan?.paint(g.critical, right);
  s.planGone = 4.5;
  run.hooks.actions?.notify();
}
/** How many times as fast as by itself with `left` s of it to go: quickly on the line, slowing down evenly from far off (5 m/s² at the
 *  Pischabahn's 4.2 m/s) into the station, where it still rolls in twice as fast */
export const rollIn = (left) => Math.max(2, Math.min(13, Math.sqrt(2.4 * Math.max(0, left))));
/** The camera on the way: in the cabin with them until it is out of the hall, then, with a cut, behind it from outside. There it stays
 *  to the end and sees it roll into the station, instead of going in through the cabin's back wall */
function lookOn(run, lifts, cm) {
  const s = run.tour, r = lifts.ride, at = lifts.seat(), e = cm.entities.lift;
  if (!r || !at) return;
  const outside = at.along > 16 || r.line.share(r.k, 'valley', 'top') > 0.5;
  if (outside) { const k = ease(clamp((at.along - 14) / 45, 0, 1)); e.chaseDistance = 13.5 + 2.5 * k; e.chaseYaw = 0.35 * k; e.chaseHeight = 2.8; } else { e.chaseDistance = 2.4; e.chaseYaw = 0; }
  if (s.outside !== null && s.outside !== outside) recentre(run);
  s.outside = outside;
}
/** The way up: at its own pace while the plan is made, then on quickly; off at the top behind a fade */
function ride(run, g, dt, cm) {
  const s = run.tour, lifts = cm.lifts, r = lifts?.ride;
  if (run.phase === 'running') g.t += dt;
  if (s.plan && g.plan.done && (s.planGone -= dt) <= 0) { s.plan.remove(); s.plan = null; }
  if (!r) { if (!s.boarding) { settle(run); arrive(run); } return; }
  const left = r.line.left(r.k, 'top');
  s.pace = Math.min(rollIn(left), (g.plan.done && !s.plan) || g.t > 40 ? 13 : g.t > 5 ? 3 : 1, s.pace + 5 * dt);
  lifts.hurry(Math.round(s.pace));
  if (r.state !== 'there' && r.state !== 'off') return;
  if (g.t < 5 || s.boarding) return;
  if (!g.plan.done) settle(run);
  s.boarding = true;
  const go = () => { s.boarding = false; if (!run.disposed && live(run) && stageOf(g).id === 'ride') arrive(run); };
  if (run.hooks.fastForward?.behindVeil) run.hooks.fastForward.behindVeil(go).then((ok) => { if (!ok) s.boarding = false; }); else go();
}
function arrive(run) {
  const s = run.tour, cm = run.hooks.controllerManager, g = run.state.game, p = upAt(0);
  s.plan?.remove(); s.plan = null;
  cm.lifts?.hurry(false);
  run.hooks.selectMode('person');
  cm.liftPoser = s.liftPoser;
  cm.setEntityHidden('person', true);
  Object.assign(g.sk, { x: p.x, z: p.z, y: groundHeight(p.x, p.z), heading: p.heading, speed: 0 });
  advance(g);
  put(run, p.x, g.sk.y, p.z, p.heading);
  run.lastMode = 'person'; run.lastPos.copy(cm.entities.person.position);
  s.me.place(p.x, p.z, p.heading, snow);
  recentre(run);
}
/** The two of them in the cabin, holding on, the skis beside them, looking at the plan and out of the window */
const CABIN = { hip: [0, 0.94, 0], hipR: [0.02, 0, 0], spine: [0.05, 0, 0], head: [0.05, 0, 0], hands: [[0.2, 1.18, 0.34], [-0.36, 1.12, 0.12]], elbows: [[0.6, -0.7, -0.4], [-0.6, -0.8, 0]], feet: [[0.14, 0.08, 0.03], [-0.14, 0.08, -0.03]], feetR: [[0, 0.2, 0], [0, -0.2, 0]], knees: [[0.1, 0, 1], [-0.1, 0, 1]] };
function inCabin(run, dt, lifts) {
  const s = run.tour, at = lifts.seat();
  if (!at) return;
  const floor = at.y - lifts.ride.line.drop, yaw = at.heading, c = Math.cos(yaw), n = Math.sin(yaw), sway = 0.03 * Math.sin(s.t * 1.7);
  [[s.me, -0.55, 1.2, 0.5], [s.mate, 0.6, 0.7, -0.9]].forEach(([fig, x, z, turn], i) => {
    const px = at.x + c * x + n * z, pz = at.z - n * x + c * z, look = yaw + turn + 0.25 * Math.sin(s.t * 0.4 + i * 2);
    fig.x = px; fig.z = pz; fig.yaw = look;
    Object.assign(fig.rig, { x: px, z: pz, yaw: look, placed: true });
    fig.strike({ ...CABIN, spine: [0.05, 0, sway] }, px, floor, pz, _q3.setFromAxisAngle(UP, look));
    const o = i ? 0.38 : -0.38;
    skisUpright(s.skis[i], px + Math.cos(look) * o, floor, pz - Math.sin(look) * o, look);
  });
  s.poles.hide(0); s.poles.hide(1);
}

// --- Stage by stage -------------------------------------------------------------------------------------------------------------------------------
function enter(run, cm) {
  const s = run.tour, g = run.state.game, S = stageOf(g), prev = s.stage, p = s.person;
  s.stage = S.id;

  run.hooks.actions?.notify();
  s.btn = s.tap = false; s.key.space = false;
  if (S.id === 'ride') { s.plan?.remove(); s.plan = createPlanPanel(run, g.bulletin, { onToggle: (i) => { if (!g.plan.done) mark(run, i); }, onDone: () => settle(run) }); s.planGone = 0; }
  p.cameraTargetOffset.y = s.savedY;
  p.chaseDistance = S.kind === 'ski' ? 7.2 : S.kind === 'foot' ? 6.4 : 6.6;
  p.chaseHeight = S.kind === 'ski' ? 2.7 : 2.8;
  s.me.wear({ poles: S.kind === 'ski' || S.down }); s.mate.wear({ poles: S.kind === 'ski' || S.down });
  if (S.kind === 'skin' || S.kind === 'foot') {
    // she comes along behind in the track
    s.trail = createTrail(g.sk.x, g.sk.z, g.sk.heading);
    Object.assign(s.partner, createPartner()); s.beside = S.id === 'start' || S.id === 'gap' ? 1 : 0; s.mateYaw = g.sk.heading;
    s.track.me.last = s.track.reto.last = null;
    put(run, g.sk.x, g.sk.y, g.sk.z, g.sk.heading);
    if (S.kind === 'foot') { s.me.place(g.sk.x, g.sk.z, g.sk.heading, snow); const q = upAt(S.from + 6); s.mate.place(q.x - 2.9 * Math.cos(q.heading), q.z + 2.9 * Math.sin(q.heading), q.heading, snow); s.mateYaw = q.heading; s.mateBrace = 0; }
  }
  if (S.kind === 'ski') {
    s.replay.length = 0; s.behind = 0; s.track.me.last = s.track.reto.last = null; s.waits = S.id === 'taelli';
    s.mateAt = S.id === 'taelli' ? { x: PLACES.summit.x - 2.2, z: PLACES.summit.z + 1.2, heading: 3.6 } : null;
    put(run, g.r.x, g.r.y, g.r.z, g.r.heading);
  }
  s.view = null;
  if (prev && S.kind !== 'lapse' && prev !== S.id) recentre(run);
  if (S.kind === 'lapse') { s.lapseS = undefined; s.track.me.last = s.track.reto.last = null; }
  if (S.id === 'summit') { s.flag = 0; s.speech.clear(); s.look = 0; const q = PLACES.summit; s.me.place(q.x, q.z, 4.1, snow); s.mate.place(q.x + 1.3, q.z - 1.4, 4.0, snow); put(run, q.x, groundHeight(q.x, q.z), q.z, 4.1); }
  if (S.id !== 'summit') s.labels.root.style.display = 'none';
  cm.setEntityHidden('person', true);
}
function put(run, x, y, z, heading) {
  const p = run.tour.person;
  p.position.set(x, y + 0.03, z); p.heading = heading; p.speed = 0; p.verticalVel = 0;
  run.lastPos?.copy(p.position);
}

/** The minute of the day from the way made (js/missions-data-pischahorn.js clockMinute): in steps, forced only in the time lapse */
function turnClock(run, now = false) {
  const s = run.tour, g = run.state.game, lapse = stageOf(g).kind === 'lapse', step = lapse ? 4 : 2, m = Math.round(clockMinute(g) / step) * step;
  if (!now && Math.abs(m - s.clock) < step) return;
  s.clock = m;
  gameClock.jumpTo(s.day * MINUTES_PER_DAY + m);
  if (!lapse && !now) gameClock.takeJump(); // (the light follows by itself within a few seconds)
}

/** What happened: the words, the sounds, the snow */
function heard(run, g, e) {
  const s = run.tour, H = s.hud, pb = () => particles(run), plus = (n) => (n ? ` +${n}` : '');
  const who = stageOf(g).kind === 'ski' ? g.r : g.sk;
  if (e.kind === 'mult') { if (e.m > 1) beep(run, 700 + 160 * e.m, 0.06, 0.05); } else if (e.kind === 'plan') { s.speech.now(says(e.right === 3 ? SAY.right : SAY.wrong)); H.flash(msg('{n} of 3 right{p}', '{n} von 3 richtig{p}', { n: e.right, p: plus(e.got) }), e.right === 3 ? 'is-gold' : 'is-good', 2.4); beep(run, e.right === 3 ? 1320 : 760, 0.14, 0.07); } else if (e.kind === 'skin') { H.flash(msg(...[['Sits perfectly{p}', 'Sitzt perfekt{p}'], ['It holds{p}', 'Hält{p}'], ['Snow under the skin: it holds less', 'Schnee unter dem Fell: Es hält schlechter']][e.grade], { p: plus(e.got) }), ['is-gold', 'is-good', 'is-bad'][e.grade]); beep(run, [1320, 980, 300][e.grade], 0.09, 0.07); } else if (e.kind === 'kick') {
    if (e.clean) { if (e.got) H.flash(msg('Clean kick turn{p}', 'Saubere Spitzkehre{p}', { p: plus(e.got) }), 'is-good', 1.1); beep(run, 1180, 0.05, 0.05); } else { H.flash('The tip caught: heel too late or too early', 'is-bad', 1.5); beep(run, 260, 0.12, 0.07); }
    snowPuff(pb(), g.sk.x, g.sk.y, g.sk.z, 6, 0, 0);
  } else if (e.kind === 'red') { H.flash('Pulse too high', 'is-bad'); once(run, 'red', SAY.red, 40); } else if (e.kind === 'slip') { H.flash('The skins slip!', 'is-bad', 1.2); snowPuff(pb(), g.sk.x, g.sk.y, g.sk.z, 8, 0, 0); } else if (e.kind === 'whumpf') {
    H.flash(msg('WHUMPF! The snowpack is cracking', 'WUMM! Die Schneedecke bricht'), 'is-bad', 2); run.audio?.whump?.(); s.shake.kick(0.02, { seconds: 0.7 }); s.speech.now(says(SAY.whumpf)); snowPuff(pb(), who.x, who.y, who.z, 14, 0, 0);
  } else if (e.kind === 'slab') slab(run, e); else if (e.kind === 'free') { s.speech.now(says(SAY.free)); recentre(run); s.track.me.last = null; s.replay.length = 0; if (s.trail) { s.trail = createTrail(g.sk.x, g.sk.z, g.sk.heading); Object.assign(s.partner, createPartner()); } } else if (e.kind === 'chosen') {
    const line = { direct: ['Straight up a sound slope{p}', 'Direkt durch den sicheren Hang{p}'], safe: ['The right way round{p}', 'Richtig umgangen{p}'], lucky: ['That slope was critical. Lucky!', 'Dieser Hang war kritisch. Glück gehabt!'], careful: ['Careful: the direct line would have held', 'Vorsichtig: Direkt hätte es auch gehalten'] }[e.how];
    H.flash(msg(...line, { p: plus(e.got) }), e.got ? 'is-gold' : '', 2.2); if (e.got) beep(run, 1480, 0.12, 0.07);
  } else if (e.kind === 'lost') { H.flash('Back to the line', 'is-bad', 1.8); recentre(run); s.track.me.last = null; } else if (e.kind === 'warn') { beep(run, 210, 0.4, 0.05); } else if (e.kind === 'held') { H.flash(msg('Stood firm{p}', 'Standgehalten{p}', { p: plus(e.got) }), 'is-good', 1.3); beep(run, 1100, 0.07, 0.06); } else if (e.kind === 'blown') { H.flash('Blown over!', 'is-bad', 1.6); snowPuff(pb(), g.sk.x, g.sk.y, g.sk.z, 16, 0, 0); s.shake.kick(0.012); } else if (e.kind === 'cornice') {
    H.flash(msg('The cornice breaks! −{c}', 'Die Wechte bricht! −{c}', { c: e.cost }), 'is-bad', 2.2); breakCornice(s.cornice, e.x, e.z); run.audio?.boom?.(120, 0.6); s.shake.kick(0.02); for (let i = 0; i < 26 * FX_SHARE; i++) pb().spawn({ x: e.x + (Math.random() - 0.5) * 9 * e.lz, y: groundHeight(e.x, e.z) + 0.4, z: e.z - (Math.random() - 0.5) * 9 * e.lx, vx: e.lx * (1 + Math.random() * 3), vy: 0.5, vz: e.lz * (1 + Math.random() * 3), gravity: 6, life: 1.6, size0: 0.6, size1: 2, alpha: 0.8, r: 0.94, g: 0.96, b: 1, kind: 'lump' }); recentre(run);
  } else if (e.kind === 'turn') {
    if (e.even && e.row % 4 === 0) H.flash(msg('{n} turns in one rhythm', '{n} Schwünge in einem Rhythmus', { n: e.row }), 'is-gold', 1.1);
    if (e.even) beep(run, e.side > 0 ? 520 : 590, 0.035, 0.028);
    // (the powder up to the hips)
    const r = g.r, c = Math.cos(r.heading), n = Math.sin(r.heading);
    for (let i = 0; i < 12 * FX_SHARE; i++) { const a = Math.random(); pb().spawn({ x: r.x + n * (0.6 - a), y: r.y + 0.25 + 0.5 * a, z: r.z + c * (0.6 - a), vx: r.vx * 0.55 + c * e.side * (1 + 2.6 * a), vy: 1.2 + 1.8 * a, vz: r.vz * 0.55 - n * e.side * (1 + 2.6 * a), gravity: 4, drag: 1.1, life: 0.9 + 0.5 * a, size0: 0.35, size1: 1.7, alpha: 0.5, r: 1, g: 0.97, b: 0.94, kind: 'smoke' }); }
  } else if (e.kind === 'land') snowPuff(pb(), g.r.x, g.r.y, g.r.z, e.quality === 'crash' ? 24 : 9, g.r.vx, g.r.vz); else if (e.kind === 'crash') H.flash('Wipe-out!', 'is-bad', 1.5); else if (e.kind === 'spot') { H.flash(msg('Safe spot: legs rested{p}', 'Sicherer Punkt: Beine erholt{p}', { p: plus(e.got) }), 'is-gold', 2); beep(run, 1480, 0.12, 0.07); s.waits = false; if (e.k === 0) s.speech.now(says(SAY.spot)); } else if (e.kind === 'packed') beep(run, 900, 0.1, 0.06); else if (e.kind === 'home') { H.flash('The Flüelastrasse!', 'is-gold', 3); beep(run, 1600, 0.2, 0.08); }
}
function once(run, k, line, again = 1e9) { const s = run.tour; if (s.t - (s.said[k] ?? -1e9) < again) return; s.said[k] = s.t; s.speech.say(says(line)); }
function slab(run, e) {
  const s = run.tour, ux = Math.sin(e.up), uz = Math.cos(e.up);
  s.hud.flash(msg('Slab! −{c}', 'Schneebrett! −{c}', { c: e.cost }), 'is-bad', 3);
  for (const k of ['crown', 'debris']) if (s[k]) { s[k].removeFromParent(); s[k].geometry.dispose(); }
  s.crown = buildCrown(e.x, e.z, e.up, 13); run.group.add(s.crown);
  s.debris = buildDebris(run, e.x, e.z, e.x - ux * 48, e.z - uz * 48);
  particles(run).avalanche(e.x + ux * 9, e.z + uz * 9, { count: Math.round(210 * FX_SHARE), seconds: 2.6, spread: 20, run: 75, width: 40, crack: true });
  run.audio?.boom?.(110, 0.9); run.audio?.avalanche?.(120, { seconds: 7, severity: 0.8 }); s.shake.kick(0.03, { seconds: 1.6 });
}
/** What Flurina says, once, where it belongs */
function talk(run, g) {
  const s = run.tour, S = stageOf(g), C = g.critical;
  if (!live(run)) return;
  if (S.id === 'start') once(run, 'start', SAY.start); else if (S.id === 'gap') once(run, 'gap', C[0] ? SAY.gapCore : SAY.gapFree); else if (S.id === 'headwall') once(run, 'wall', C[1] ? SAY.wallCore : SAY.wallFree);
  else if (S.id === 'pack') once(run, 'pack', SAY.pack); else if (S.id === 'ridge') once(run, 'ridge', SAY.ridge); else if (S.id === 'summit') { if (g.t > 0.8) once(run, 'top', SAY.top); if (g.t > 5) once(run, 'down', C[2] ? SAY.downCore : SAY.downFree); } else if (S.id === 'taelli') once(run, 'down', C[2] ? SAY.downCore : SAY.downFree); else if (S.id === 'meder') once(run, 'meder', SAY.meder);
  if (S.id === 'taelli' && s.said.down === s.t) s.speech.now(says(C[2] ? SAY.downCore : SAY.downFree));
}

const _g = {};
function hud(run, g, dt) {
  const s = run.tour, S = stageOf(g), kind = S.kind === 'lapse' ? 'skin' : S.kind, T = TOUR;
  let moment = null;
  if (live(run) && S.id === 'skins' && g.skins.n < 2) moment = { text: 'Press the skin on in the middle', ok: [0.5 - T.needle.ok / 2, 0.5 + T.needle.ok / 2], good: [0.5 - T.needle.good / 2, 0.5 + T.needle.good / 2], at: 0.5 + needleAt(g) / 2 };
  else if (live(run) && g.kick && !g.kick.said) moment = { text: 'Flick the heel!', ok: null, good: T.kick.window, at: g.kick.t / T.kick.s };
  else if (live(run) && (S.id === 'pack' || S.id === 'summit') && g.hold > 0) moment = { text: S.id === 'pack' ? 'Skis on the pack' : 'Skins off, boots closed', ok: null, good: [0, Math.min(1, g.hold / (S.id === 'pack' ? 1.5 : 2))], at: Math.min(1, g.hold / (S.id === 'pack' ? 1.5 : 2)) };
  const w = kind === 'ski' ? g.r : g.sk, G = kind === 'ski' || kind === 'skin' ? ground(g, w.x, w.z, _g) : null;
  s.hud.update(dt, { points: g.points, mult: multiplier(g), stage: live(run) && S.id !== 'valley' && S.id !== 'ride' ? kind || 'plain' : null, pulse: g.pulse, red: g.red, legs: g.legs, wind: g.foot?.wind ?? 0, warn: !!g.foot?.gust, slope: G?.slope ?? 0, core: !!G?.core && G.slope >= 0.5, moment });
}

// --- Moving ---------------------------------------------------------------------------------------------------------------------------------------
function drive(run, dt, cm) {
  const s = run.tour, g = run.state?.game, p = s.person, k = cm.keys;
  if (!g) return;
  const S = stageOf(g), held = !!(s.key.space || s.btn || (S.kind === 'ski' && k.up)), steer = cm.turnInput ? cm.turnInput(dt) : num(k.left) - num(k.right);
  const input = { steer, forward: num(k.forward), back: num(k.backward), push: !!(s.key.push || s.pushBtn), hold: held, tap: s.tap };
  s.tap = false;
  if (S.id === 'valley') { p.position.set(g.sk.x, groundHeight(g.sk.x, g.sk.z) + 0.03, g.sk.z); p.heading = g.sk.heading; p.speed = 0; return; }
  if (run.phase === 'running' && !s.boarding) stepTour(g, input, Math.min(dt, 0.1));
  else if (run.phase === 'done' && g.r) { const f = Math.exp(-dt * 1.4), r = g.r; r.vx *= f; r.vz *= f; r.x += r.vx * dt; r.z += r.vz * dt; r.y = groundHeight(r.x, r.z); r.lean *= f; r.brake += (1 - r.brake) * Math.min(1, dt * 2); }
  const N = stageOf(g);
  if (N === S && S.kind === 'ski' && !g.r.airborne) keepOut(cm, p, g.r);
  if (N !== S) { if (N.kind || N.id === 'summit' || N.id === 'done') { const w = N.kind === 'ski' ? g.r : N.id === 'done' ? g.r : g.sk; put(run, w.x, groundHeight(w.x, w.z), w.z, w.heading); } return; }
  const skiing = S.kind === 'ski' || (S.id === 'done' && g.r), w = skiing ? g.r : g.sk;
  if (S.id === 'summit' || S.id === 'pack' || S.id === 'skins') { p.speed = 0; return; }
  const far = Math.hypot(p.position.x - w.x, p.position.z - w.z) > 20; // (put back after a slab, or from far off the line: no teleport)
  p.position.set(w.x, w.y + 0.03, w.z);
  if (far) run.lastPos.copy(p.position);
  if (skiing) {
    const r = g.r, travel = travelHeading(r, r.heading), back = !r.airborne && !(r.crashT > 0) && r.brake < 0.3 && Math.abs(wrapPi(travel - r.heading)) > 1.75;
    if (back && riderSpeed(r) < 6) r.heading += Math.sign(wrapPi(travel - r.heading)) * 5 * dt;
    if (input.steer) s.side = Math.sign(input.steer);
    // (the camera swings with the turns only a little: down the slope one sees where it goes)
    p.heading += wrapPi((r.airborne || r.crashT > 0 ? travel : r.heading) - p.heading) * (1 - Math.exp(-dt * 3.2));
    p.speed = riderSpeed(r); p.verticalVel = r.vy;
    if (!r.airborne) addTrack(s.track, s.track.me, r.x, r.z, groundHeight, 0.14, [0.13, -0.13], true); else s.track.me.last = null;
    snowSpray(particles(run), r, dt, s.spray[0], s.side);
    edgeSound(run, r);
    if (S.kind === 'ski') { s.replay.push({ t: g.run, x: r.x, y: r.y, z: r.z, heading: r.heading, lean: r.lean, tuck: r.tuck, brake: r.brake, omega: r.omega, v: p.speed }); if (s.replay.length > 6000) s.replay.shift(); }
  } else {
    p.heading = g.kick ? turnTowards(p.heading, g.sk.heading, dt * 1.6) : g.sk.heading;
    p.speed = Math.abs(g.sk.speed); p.verticalVel = 0;
    if (S.kind === 'skin') addTrack(s.track, s.track.me, w.x, w.z, groundHeight, 0.12, [0.12, -0.12]);
    else if (S.kind === 'foot') footprints(s, s.track.me, w.x, w.z);
    if (s.trail) addToTrail(s.trail, w.x, w.z);
  }
  gusts(run, g, dt);
  const fx = Math.sin(p.heading), fz = Math.cos(p.heading), pitch = Math.atan2(groundHeight(w.x - fx * 2, w.z - fz * 2) - groundHeight(w.x + fx * 2, w.z + fz * 2), 4);
  p.slopePitch = (p.slopePitch ?? pitch) + (pitch - (p.slopePitch ?? pitch)) * Math.min(1, dt * 4);
}
const _hit = new THREE.Vector3();
/** Down at the road stand trees and stables: round them, not through them */
function keepOut(cm, p, r) {
  _hit.set(r.x, r.y, r.z);
  cm.resolveHorizontalCollision?.(_hit, 0.45, null, p); cm.keepOutOfBuildings?.(_hit, 0.45);
  const dx = _hit.x - r.x, dz = _hit.z - r.z;
  if (Math.abs(dx) + Math.abs(dz) < 1e-4) return;
  bumpRider(r, dx, dz);
  r.x = _hit.x; r.z = _hit.z; r.y = groundHeight(r.x, r.z);
}
function footprints(s, w, x, z) { addTrack(s.track, w, x, z, groundHeight, 0.13, [w.odd ? 0.12 : -0.12]); w.odd = !w.odd; }
/** The wind over the crest: the drift it carries across (from the south-west to the lee), its voice */
function gusts(run, g, dt) {
  const s = run.tour, S = stageOf(g), f = g.foot, on = S.kind === 'foot' ? f.wind : S.id === 'headwall' && g.sk.y > 1318 ? 0.25 : 0;
  s.wind.set(on * 0.9, 0.24 + 0.16 * on);
  if (on < 0.05) return;
  const p = g.sk, lx = 0.86, lz = -0.5, pb = particles(run); // (north-east)
  s.drift += dt * (16 + 150 * on ** 1.5) * FX_SHARE;
  while (s.drift >= 1) {
    s.drift--;
    const a = (Math.random() - 0.5) * 30, b = -14 + Math.random() * 22, x = p.x + lx * b - lz * a, z = p.z + lz * b + lx * a, v = 6 + 13 * on + Math.random() * 5;
    pb.spawn({ x, y: groundHeight(x, z) + 0.15 + Math.random() * (0.5 + 1.5 * on), z, vx: lx * v, vy: 0.2 + 0.9 * on * Math.random(), vz: lz * v, life: 0.9 + Math.random() * 0.7, size0: 0.5, size1: 2.4 + 2.6 * on, alpha: 0.2 + 0.4 * on, r: 1, g: 0.95, b: 0.88, kind: 'smoke' });
  }
}

// --- The figures -------------------------------------------------------------------------------------------------------------------------------------
const height = (x, z) => groundHeight(x, z);
/** On skins: the figure and its two skis under it */
function skinner(s, i, at, dt) {
  const fig = i ? s.mate : s.me, gait = s.gaits[i], q = skinPose(fig, gait, s.poles, i, at, height, snow, dt), k = fig.rig.s;
  _q3.copy(q);
  s.skis[i].forEach((one, j) => { const c = gait.skis[j]; _w.set(c.x * k, c.y * k + 0.012, c.z * k + 0.02).applyQuaternion(_q3); _w.x += at.x; _w.y += at.y; _w.z += at.z; placeSki(one, _w, _q2.setFromAxisAngle(UP, c.yaw).premultiply(_q3), 1); });
}
/** Skiing: `r` { x, y, z, heading, lean, tuck, brake, omega, air, fallen } */
function skier(s, i, r, side, dt) {
  const fig = i ? s.mate : s.me, yaw = r.heading + (r.air ? 0 : r.brake * 1.1 * side), lean = r.fallen ? 1.25 * side : r.air ? 0 : clamp(r.lean * 0.85, -0.85, 0.85);
  _Z.set(Math.sin(yaw), 0, Math.cos(yaw));
  if (!r.air) { _Z.y = (groundHeight(r.x + _Z.x * 0.7, r.z + _Z.z * 0.7) - groundHeight(r.x - _Z.x * 0.7, r.z - _Z.z * 0.7)) / 1.4; _Z.normalize(); }
  _X.crossVectors(UP, _Z).normalize(); _Y.crossVectors(_Z, _X).normalize();
  _Y.addScaledVector(_X, Math.tan(lean)).normalize(); _X.crossVectors(_Y, _Z).normalize(); _Z.crossVectors(_X, _Y).normalize();
  _q3.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
  Object.assign(s.shape, { lean: Math.tan(clamp(lean, -0.8, 0.8)), phase: s.t * 1.5, plant: r.air ? 0 : clamp(r.omega * 0.8, -1, 1) * (Math.abs(r.lean) < 0.3 ? 1 : 0) });
  let pose = skierPose(s.shape);
  const tuck = clamp(r.tuck * 0.85 + (r.air ? 0.4 : 0), 0, 1), k = fig.rig.s, y = r.y - 0.06; // (sunk into the powder)
  if (tuck > 0.03) pose = between(pose, tucking(s.shape.lean, s.t), tuck);
  // (each ski on the snow, the inside leg bent: the frame leans about the middle between them)
  if (!r.air && !r.fallen) {
    const lx = Math.cos(yaw) * 0.3, lz = -Math.sin(yaw) * 0.3, across = (groundHeight(r.x + lx, r.z + lz) - groundHeight(r.x - lx, r.z - lz)) / 0.6, up = (across * Math.hypot(_X.x, _X.z) - _X.y) / Math.max(0.5, _Y.y);
    pose = { ...pose, feet: pose.feet.map((f) => [f[0], f[1] + clamp(f[0] * up, -0.2, 0.2), f[2]]) };
  }
  Object.assign(fig.rig, { placed: true });
  fig.strike(pose, r.x, y, r.z, _q3);
  fig.x = r.x; fig.z = r.z; fig.yaw = fig.rig.yaw = r.heading;
  for (let j = 0; j < 2; j++) placeSki(s.skis[i][j], _w.set(pose.feet[j][0] * k, 0.02 + (pose.feet[j][1] - 0.13) * k, pose.feet[j][2] * k).applyQuaternion(_q3).add(_p.set(r.x, y, r.z)), _q3);
  for (let j = 0; j < 2; j++) {
    const sd = SIDES[j], plant = Math.max(0, sd * s.shape.plant), n = Math.sin(r.heading), c = Math.cos(r.heading), tx = r.x + n * 0.75 + c * sd * 0.55, tz = r.z + c * 0.75 - n * sd * 0.55;
    fig.palm(j, _w);
    s.poles.aim(i, j, _w.clone(), plant > 0.55, _v.set(tx, groundHeight(tx, tz), tz).clone(), _s.set(sd * 0.12, -0.72 + 0.45 * tuck, -0.72).normalize().applyQuaternion(_q3).clone(), snow, dt);
  }
}
const BRACE = { ...POSES.stand, hip: [0, 0.8, -0.08], hipR: [0.5, 0, 0], spine: [0.42, 0, 0], head: [-0.25, 0, 0], hands: [[0.34, 0.82, 0.42], [-0.34, 0.82, 0.42]], elbows: [[0.6, -0.7, -0.4], [-0.6, -0.7, -0.4]], feet: [[0.2, 0.08, 0.16], [-0.2, 0.08, -0.16]], feetR: [[0, 0.2, 0], [0, -0.2, 0]], knees: [[0.15, 0, 1], [-0.15, 0, 1]] };
/** On foot with the skis on the pack; `brace`: into the wind on the poles, `fall`: blown over */
function hiker(s, i, x, z, yaw, dt, brace, fall) {
  const fig = i ? s.mate : s.me, y = snow(null, x, z);
  fig.step(dt, x, z, yaw, snow);
  if (brace < 0.5 && fall < 0.3) poleArms(fig, s.poles, i, snow, dt);
  const windward = Math.atan2(-0.86, 0.5);
  if (brace > 0.02) {
    fig.strike(BRACE, x, y, z, groundFrame(x, z, yaw + wrapPi(windward - yaw) * 0.55 * ease(brace), snow, 0.25), { k: ease(brace) });
    if (brace >= 0.5) for (const j of [0, 1]) { fig.palm(j, _w); const n = Math.sin(windward), c = Math.cos(windward), tx = x + n * 0.7 + c * SIDES[j] * 0.3, tz = z + c * 0.7 - n * SIDES[j] * 0.3; s.poles.aim(i, j, _w.clone(), true, _v.set(tx, snow(null, tx, tz), tz).clone(), _s.set(0, -1, 0).clone(), snow, dt); }
  }
  if (fall > 0.02) { fig.strike(POSES.sit, x, y, z, groundFrame(x, z, yaw, snow, 0.8), { k: ease(fall) }); if (fall > 0.3) s.poles.hide(i); }
  skisOnPack(s.skis[i], fig);
}
/** Standing about, the skis stuck in the snow beside */
function stander(s, i, x, z, yaw, dt, skisAt = 0.6) {
  const fig = i ? s.mate : s.me;
  fig.step(dt, x, z, yaw, snow);
  s.poles.hide(i);
  const sx = x + Math.cos(yaw) * skisAt * (i ? 1 : -1), sz = z - Math.sin(yaw) * skisAt * (i ? 1 : -1);
  skisUpright(s.skis[i], sx, groundHeight(sx, sz) - 0.22, sz, yaw + 0.3);
}

function pose(run, g, dt) {
  const s = run.tour, S = stageOf(g), sk = g.sk;
  s.airbag.visible = false;
  if (S.id === 'valley') {
    stander(s, 0, sk.x, sk.z, sk.heading, dt); const m = s.mate; stander(s, 1, m.x, m.z, Math.atan2(sk.x - m.x, sk.z - m.z), dt); m.look(dt, _aim.set(s.me.x, groundHeight(s.me.x, s.me.z) + 1.6, s.me.z), 0.8);
  } else if (S.id === 'skins') pressSkins(run, g, dt);
  else if (S.kind === 'skin' || S.kind === 'lapse') {
    const down = S.down, kick = g.kick ? clamp(g.kick.t / TOUR.kick.s, 0, 1) : null;
    if (g.slab.caught > 0) return tumble(run, g, sk, dt);
    if (down) {
      const lean = 0.42 * Math.sin(g.t * 5), at = (o) => { const p = downAt(Math.max(0, g.s - o)), l = 5 * Math.sin((g.s - o) / 14); return { x: p.x + Math.cos(p.heading) * l, z: p.z - Math.sin(p.heading) * l, heading: p.heading + 0.4 * Math.cos((g.s - o) / 14) }; };
      [0, 1].forEach((i) => { const q = at(i ? 16 : 0); skier(s, i, { ...q, y: groundHeight(q.x, q.z), lean, tuck: 0.2, brake: 0, omega: 0 }, 1, dt); }); lapseTracks(s, g, at, [0, 16], 0.14, 0.13);
      return;
    }
    if (S.kind === 'lapse') lapseTracks(s, g, (o) => upAt(Math.max(0, g.s - o)), [0, 7], 0.12, 0.12);
    const lapse = S.kind === 'lapse', v = lapse ? 3.2 : sk.speed;
    skinner(s, 0, { x: sk.x, y: sk.y + 0.02, z: sk.z, yaw: sk.heading, v: Math.max(0, v), glide: sk.gliding && !lapse, kick, from: g.kick?.from ?? 0, to: g.kick?.to ?? 0, tired: g.red ? 1 : 0 }, dt);
    if (lapse) { const p = upAt(Math.max(0, g.s - 7)); skinner(s, 1, { x: p.x, y: groundHeight(p.x, p.z) + 0.02, z: p.z, yaw: p.heading, v: 3.2 }, dt); return; }
    follow(run, g, dt, S);
  } else if (S.id === 'pack') {
    const k = ease(clamp(g.hold / 1.5, 0, 1));
    s.me.step(dt, sk.x, sk.z, sk.heading, snow); s.poles.hide(0);
    if (k > 0.05) for (const j of [0, 1]) s.me.reach(j, _w.set(sk.x + Math.cos(sk.heading) * SIDES[j] * 0.2 - Math.sin(sk.heading) * 0.1, snow(null, sk.x, sk.z) + 0.9 + 0.75 * k, sk.z - Math.sin(sk.heading) * SIDES[j] * 0.2 - Math.cos(sk.heading) * 0.1), _v.set(Math.cos(sk.heading) * SIDES[j], -0.4, -Math.sin(sk.heading) * SIDES[j]), Math.min(1, k * 3) * (1 - clamp((k - 0.85) / 0.15, 0, 1)));
    if (k < 0.3) { const x = sk.x + Math.cos(sk.heading) * 0.55, z = sk.z - Math.sin(sk.heading) * 0.55; skisUpright(s.skis[0], x, groundHeight(x, z) - 0.2 + k, z, sk.heading); } else skisOnPack(s.skis[0], s.me);
    const m = { x: sk.x + Math.sin(sk.heading) * 2.4 + Math.cos(sk.heading) * 1.5, z: sk.z + Math.cos(sk.heading) * 2.4 - Math.sin(sk.heading) * 1.5 };
    if (Math.hypot(s.mate.x - m.x, s.mate.z - m.z) > 12) s.mate.place(m.x, m.z, sk.heading, snow);
    s.mate.walk(dt, m.x, m.z, 2, sk.heading, snow); s.poles.hide(1); skisOnPack(s.skis[1], s.mate);
  } else if (S.kind === 'foot') {
    const f = g.foot;
    s.brace += ((f.stand && f.down <= 0 ? 1 : 0) - s.brace) * (1 - Math.exp(-dt * 9)); s.fall += ((f.down > 0.35 ? 1 : 0) - s.fall) * (1 - Math.exp(-dt * 7));
    hiker(s, 0, sk.x, sk.z, sk.heading, dt, s.brace, s.fall);
    follow(run, g, dt, S);
  } else if (S.id === 'summit') {
    const q = PLACES.summit, k = clamp(g.hold / 2, 0, 1), yaw = 4.1;
    stander(s, 0, q.x, q.z, yaw, dt, 0.7); stander(s, 1, q.x + 1.3, q.z - 1.4, 4.0, dt, 0.7);
    if (k > 0.03) s.me.strike(POSES.stoop, q.x, snow(null, q.x, q.z), q.z, groundFrame(q.x, q.z, yaw, snow, 0), { k: ease(Math.min(1, k * 4)) });
    else if (g.t > 2) s.me.look(dt, _aim.set(q.x - 60, q.y ?? groundHeight(q.x, q.z) - 4, q.z + 40), 0.7);
    if (g.t > 1.5 && g.t < 5) s.mate.reach(1, _w.set(q.x + 0.75, groundHeight(q.x, q.z) + 1.62, q.z - 1.0), _v.set(0, -1, 0), ease(Math.min(1, g.t - 1.5, 5 - g.t))); // (there, look!)
  } else if (g.r) {
    if (g.slab.caught > 0) return tumble(run, g, g.r, dt);
    const r = g.r;
    skier(s, 0, { x: r.x, y: r.y, z: r.z, heading: r.heading, lean: r.lean, tuck: r.tuck, brake: r.brake, omega: r.omega, air: r.airborne, fallen: r.crashT > 0 }, s.side, dt);
    mateDown(run, g, dt, S);
  }
}
/** The two tracks of a time lapse, however far one frame carries them; `at(o)`: where one was `o` m before the first */
function lapseTracks(s, g, at, offs, wide, half) {
  const from = s.lapseS === undefined || s.lapseS > g.s ? g.s : s.lapseS, n = Math.min(90, Math.ceil((g.s - from) / 2.4));
  offs.forEach((o, i) => { for (let k = n - 1; k >= 0; k--) { const q = at(o + ((g.s - from) * k) / Math.max(1, n)); addTrack(s.track, i ? s.track.reto : s.track.me, q.x, q.z, groundHeight, wide, [half, -half]); } });
  s.lapseS = g.s;
}
/** Caught by the slab: on the back in the moving snow, the airbag open */
function tumble(run, g, w, dt) {
  const s = run.tour, L = g.slab, k = clamp((TOUR.slab.caught - L.caught) / 0.5, 0, 1), y = groundHeight(w.x, w.z) + 0.15, yaw = w.heading ?? 0;
  s.me.strike(POSES.lie, w.x, y, w.z, groundFrame(w.x, w.z, yaw + Math.sin(L.caught * 2) * 0.5, snow, 1), { k: ease(k) });
  hideSkis(s.skis[0]); s.poles.hide(0);
  s.airbag.visible = true;
  const a = s.me.rig.pose, o = BONES.CHEST * 8;
  _q.set(a[o], a[o + 1], a[o + 2], a[o + 3]);
  s.airbag.position.set(0, 1.48, -0.2).multiplyScalar(s.me.rig.s).applyQuaternion(_q).add(_p.set(a[o + 4], a[o + 5], a[o + 6]));
  s.airbag.quaternion.copy(_q); s.airbag.scale.setScalar(ease(Math.min(1, k * 1.4)));
  if (Math.random() < dt * 40) snowPuff(particles(run), w.x + (Math.random() - 0.5) * 3, y, w.z + (Math.random() - 0.5) * 3, 4, 0, 0);
}
/** The skins at the mountain station: down on one knee, the ski before you, the skin pressed on from the tip to the tail */
function pressSkins(run, g, dt) {
  const s = run.tour, p = upAt(0), K = g.skins, fx = Math.sin(p.heading), fz = Math.cos(p.heading), rx = fz, rz = -fx, y = snow(null, p.x, p.z);
  const at = (d, side) => _w.set(p.x + fx * d + rx * side, 0, p.z + fz * d + rz * side), done = (i) => (i < K.n - 1 || (i === K.n - 1 && K.rest <= 0) ? 1 : i === K.n - 1 ? 1 - K.rest / TOUR.needle.s : 0);
  const cur = Math.min(1, K.rest > 0 ? K.n - 1 : K.n), slide = K.rest > 0 ? done(cur) : 0.03 + 0.03 * Math.sin(K.needle);
  _q3.setFromEuler(_e.set(0, p.heading + Math.PI / 2, 0));
  s.skis[0].forEach((one, i) => {
    // (base up on the snow, across before the knee; the finished one beside)
    const c = at(i === cur ? 0.52 : 0.86, 0.1).clone(); c.y = groundHeight(c.x, c.z) + 0.05;
    placeSki(one, c, _q2.copy(_q3).multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), Math.PI)), Math.max(0.03, i === cur ? slide : done(i)));
  });
  const along = 0.78 - 1.45 * slide, hand = (o) => at(0.52, 0.1).clone().addScaledVector(_v.set(rx, 0, rz), along * 1 + o).setY(y + 0.16);
  s.me.x = p.x; s.me.z = p.z; s.me.yaw = p.heading;
  Object.assign(s.me.rig, { placed: true, yaw: p.heading });
  s.me.strike({ ...POSES.kneel, spine: [0.5, 0, clamp(-along * 0.35, -0.25, 0.25)] }, p.x, y, p.z, groundFrame(p.x, p.z, p.heading, snow, 0.3), { hold: [hand(0.12), hand(-0.12)] });
  s.poles.hide(0);
  const m = at(0.5, -1.7);
  if (Math.hypot(s.mate.x - m.x, s.mate.z - m.z) > 6) s.mate.place(m.x, m.z, p.heading + 0.9, snow);
  stander(s, 1, s.mate.x, s.mate.z, p.heading + 0.9, dt, 0.55); s.mate.look(dt, _aim.set(p.x, y + 0.6, p.z), 0.7);
}
const BEHIND = { gap: 4.5, steepGap: 13, steepFrom: 0.52, downGap: 5, upSpeed: 8, downSpeed: 24, beside: 2.4 };
/** Flurina in your track: further back where it is steep, one at a time */
function follow(run, g, dt, S) {
  const s = run.tour, P = s.partner, sk = g.sk;
  if (!s.trail) return;
  if (S.kind === 'foot') { // she goes ahead over the ridge, a little to windward, and stands when the gust comes
    const f = g.foot, to = upAt(Math.min(S.to - 1, Math.max(g.furthest, g.s) + 8)), still = f.gust && f.gust.t > TOUR.foot.warn - 0.45, wx = to.x - 2.9 * Math.cos(to.heading), wz = to.z + 2.9 * Math.sin(to.heading), M = s.mate;
    const dx = wx - M.x, dz = wz - M.z, d = Math.hypot(dx, dz), v = still ? 0 : Math.min(4.4, d * 0.9), k = Math.min(1, (v * dt) / (d || 1));
    s.mateYaw = turnTowards(s.mateYaw ?? to.heading, d > 1 && v > 0.4 ? Math.atan2(dx, dz) : to.heading, dt * 3);
    s.mateBrace = (s.mateBrace || 0) + ((still ? 1 : 0) - (s.mateBrace || 0)) * (1 - Math.exp(-dt * 6));
    hiker(s, 1, M.x + dx * k, M.z + dz * k, s.mateYaw, dt, s.mateBrace, 0);
    if (v > 0.4) footprints(s, s.track.reto, M.x, M.z);
    return;
  }
  stepPartner(P, s.trail, trailEnd(s.trail, sk.x, sk.z), dt, height, 'up', BEHIND);
  s.mateYaw = turnTowards(s.mateYaw ?? P.heading, P.heading, dt * 2.6);
  // (where it is flat the two walk side by side and talk)
  const flatHere = S.kind === 'skin' && g.sk.slope < 0.34 && !g.kick && g.sk.speed > 1.5 && !(S.key === 1);
  s.beside = (s.beside || 0) + ((flatHere ? 1 : 0) - (s.beside || 0)) * (1 - Math.exp(-dt * 0.9));
  if (s.beside > 0.01) {
    const h = s.mateYaw, k = ease(s.beside), x = sk.x + Math.cos(h) * 2.3 + Math.sin(h) * 1.4, z = sk.z - Math.sin(h) * 2.3 + Math.cos(h) * 1.4;
    skinner(s, 1, { x: P.x + (x - P.x) * k, y: groundHeight(P.x + (x - P.x) * k, P.z + (z - P.z) * k) + 0.02, z: P.z + (z - P.z) * k, yaw: h, v: P.speed, glide: sk.gliding }, dt);
    addTrack(s.track, s.track.reto, s.mate.x, s.mate.z, groundHeight, 0.12, [0.12, -0.12]);
    if (s.speech.talking) s.mate.look(dt, _aim.set(sk.x, sk.y + 1.5, sk.z), 0.8); else s.mate.look(dt, null);
    return;
  }
  skinner(s, 1, { x: P.x, y: groundHeight(P.x, P.z) + 0.02, z: P.z, yaw: s.mateYaw, v: P.speed, glide: P.speed > 7 }, dt);
  if (s.speech.talking) s.mate.look(dt, _aim.set(sk.x, sk.y + 1.5, sk.z), 0.8); else s.mate.look(dt, null);
}
/** On the way down she waits until you are out of the first slope, then skis your line beside your track */
function mateDown(run, g, dt, S) {
  const s = run.tour, R = s.replay;
  if (S.id === 'taelli' && s.waits && g.s < 560) { const a = s.mateAt; stander(s, 1, a.x, a.z, a.heading, dt); s.mate.look(dt, _aim.set(g.r.x, g.r.y + 1, g.r.z), 0.9); return; }
  if (R.length < 2) return;
  if (!s.behindT || s.behindT > g.run || s.behindT < R[0].t) s.behindT = R[0].t;
  const want = S.id === 'done' ? 0.9 : 1.7, lag = g.run - s.behindT;
  s.behindT = S.id === 'done' ? Math.min(R[R.length - 1].t - 0.9, s.behindT + dt) : Math.min(g.run - want * 0.6, s.behindT + dt * (lag > 12 ? 5 : lag > want + 1.2 ? 1.7 : 1));
  let i = R.findIndex((q) => q.t >= s.behindT);
  if (i < 1) i = i < 0 ? R.length - 1 : 1;
  const a = R[i - 1], b = R[i], f = clamp((s.behindT - a.t) / ((b.t - a.t) || 1), 0, 1), h = a.heading + wrapPi(b.heading - a.heading) * f, o = 2.3, mix = (k) => a[k] + (b[k] - a[k]) * f;
  const x = mix('x') + Math.cos(h) * o, z = mix('z') - Math.sin(h) * o;
  skier(s, 1, { x, y: groundHeight(x, z), z, heading: h, lean: mix('lean'), tuck: mix('tuck'), brake: mix('brake'), omega: mix('omega') }, 1, dt);
  if (mix('v') > 0.5) addTrack(s.track, s.track.reto, x, z, groundHeight, 0.14, [0.13, -0.13]);
  if (mix('v') > 5) snowSpray(particles(run), { ...b, x, z, y: groundHeight(x, z), vx: Math.sin(h) * b.v, vz: Math.cos(h) * b.v, vy: 0, deep: 0.8, skid: 0, airborne: false }, dt * 0.6, s.spray[1], 1);
}

// --- The camera where it does not follow ------------------------------------------------------------------------------------------------------------------
function camera(run, g, S, dt, cs) {
  const s = run.tour, cam = cs.camera;
  const from = (x, y, z, tx, ty, tz, k = 1) => {
    _eye.set(x, Math.max(y, groundHeight(x, z) + 1.1), z); _aim.set(tx, ty, tz);
    if (!s.view) s.view = { eye: _eye.clone(), aim: _aim.clone() }; else { s.view.eye.lerp(_eye, k); s.view.aim.lerp(_aim, k); }
    cam.position.copy(s.view.eye); cam.up.set(0, 1, 0); cam.lookAt(s.view.aim); cam.updateMatrixWorld();
  };
  if (run.phase === 'intro' || run.disposed) return;
  if (g.slab.caught > 0 && live(run)) { // from beside the slab, a little below: the one carried down, the crown above
    const w = S.kind === 'ski' ? g.r : g.sk, u = slopeAt(groundHeight, w.x, w.z, _g, 8).up, ux = Math.sin(u), uz = Math.cos(u), y = groundHeight(w.x, w.z);
    from(w.x + uz * 9 - ux * 4.5, y + 3.6, w.z - ux * 9 - uz * 4.5, w.x + ux * 2, y + 1.3, w.z + uz * 2, 1 - Math.exp(-dt * 5));
  } else if (S.kind === 'lapse') {
    // flying along beside them, the line's own bends smoothed out of the flight
    const at = S.down ? downAt : upAt, a = at(Math.max(0, g.s - 45)), b = at(g.s + 45), L = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, side = S.down ? -1 : 1, now = at(g.s), f = g.t / S.s;
    const off = 19 - 5 * f, y = groundHeight(now.x, now.z);
    from(now.x - dx * (17 - 6 * f) + dz * off * side, y + 7.5 + 2 * f, now.z - dz * (17 - 6 * f) - dx * off * side, now.x + dx * 9, y + 3.2, now.z + dz * 9, 1 - Math.exp(-dt * 14));
  } else if (S.id === 'skins') {
    const p = upAt(0), a = p.heading + 0.85, y = groundHeight(p.x, p.z);
    from(p.x + Math.sin(a) * 2.9, y + 1.35, p.z + Math.cos(a) * 2.9, p.x + Math.sin(p.heading) * 0.35, y + 0.55, p.z + Math.cos(p.heading) * 0.35);
  } else if (S.id === 'pack') {
    const p = g.sk, a = p.heading + 2.5, y = groundHeight(p.x, p.z);
    from(p.x + Math.sin(a) * 4.8, y + 1.9, p.z + Math.cos(a) * 4.8, p.x, y + 1.55, p.z, 1 - Math.exp(-dt * 4));
  } else if (S.id === 'summit') {
    // round the two of them, from the light into it: the sea of fog over Davos, then the ridge one came along
    s.look += dt;
    const q = PLACES.summit, y = groundHeight(q.x, q.z), a = 1.15 + 0.6 * ease(Math.min(1, s.look / 14)) - 0.35 * Math.max(0, Math.min(1, (s.look - 14) / 20)), d = 5.6 + 1.4 * ease(Math.min(1, s.look / 6)), k = Math.max(0.62, Math.min(1, cam.aspect / 1.5));
    from(q.x + 0.6 + Math.sin(a) * d / k, y + 2.5, q.z - 0.7 - Math.cos(a) * d / k, q.x + 0.4 - Math.sin(a) * 6, y + 1.35, q.z - 0.5 + Math.cos(a) * 6, 1 - Math.exp(-dt * 2.5));
    const on = s.look > 2.2 && live(run);
    s.labels.root.style.display = on ? '' : 'none';
    if (on) s.labels.update(cam, dt, true);
  } else s.view = null;
}

export const PISCHAHORN_FEATURES = { pischahorn };
