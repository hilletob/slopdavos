import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { Cast, POSES, bedding, between, ease, fewer, groundFrame, headingTo, waveElbow, waveTarget } from './mission-people.js';
import { chosenFigure } from './player-figure.js';
import { createToast, particles } from './missions-kit.js';
import { riderSpeed } from './missions-data-snow.js';
import { SKI_PISTES } from './ski-pistes-data.js';
import {
  SOS, SOS_RUNS, SOS_SKI_PARAMS, SOS_TOW_PARAMS, SOS_TEXT, createTow, stepTow, createTowFilter, towInput, comfortStep, besidePiste
} from './missions-data-sos.js';
import { el } from './dom.js';

// js/missions-sos.js
// The runtime of js/missions-data-sos.js (SOS_FEATURES, merged into js/missions.js FEATURES):
//   sos — the piste rescue on the Jakobshorn, on top of js/missions-snow.js's `skis` (the mission asks for both; `skis`
//         comes first: the pedestrian on skis, stepped by the controllers' personDriver). This feature gives that rider
//         its numbers and reads its keys (run.snow.P, run.snow.inputFilter): on skis to the casualty, held still for the
//         care, then between the shafts of the loaded sledge. What it builds: the SOS post's sign and a spare sledge by
//         the summit station, the crossed skis in the snow above the casualty, the rescue sledge (an Akja: an orange
//         tub on two skids, shafts at the bow, handles at the stern) with its yellow blanket and straps, the yellow
//         "LANGSAM" banners before the cat-track edge, the SOS sign at the hand-over. Every frame of the descent the
//         sledge follows its hitch (stepTow) and the patient's comfort is taken (comfortStep: the speed, the knolls, the
//         turns, the deep snow, the skiers of js/winter-sports.js run into); the meter at the foot of the screen, a toast
//         and a thump for a hard jolt, snow off the plough's edges.
// The people are js/mission-people.js's: the patroller (instead of the racer of `skis`), the colleague, the casualty, the
// companion and the cable car's crew (castPeople, posePeople below). Everything is built for the run and goes with its
// group and its cleanups.

const UP = new THREE.Vector3(0, 1, 0);
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _P = new THREE.Vector3(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _at = new THREE.Vector3(), _bed = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qAt = new THREE.Quaternion(), _qBed = new THREE.Quaternion(), _qSit = new THREE.Quaternion(), _m = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// The snow as drawn: a piste is a ribbon draped 0.22 m over the terrain (js/ski-pistes.js), a few centimetres more or
// less between its vertices. What stands on one of the way's pistes is lifted onto it, or its skis and skids are under
// the snow (js/winter-sports.js lifts its skiers the same way); beside them it stands on the terrain.
const RIBBONS = SOS_RUNS.map((id) => SKI_PISTES.runs.find((r) => r.id === id)).filter(Boolean);
function snowLift(x, z) {
  let inside = -Infinity; // (m inside the edge of the nearest of these pistes)
  for (const r of RIBBONS) {
    const p = r.pts;
    let best = Infinity;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    inside = Math.max(inside, r.w / 2 - best);
  }
  return 0.04 + 0.22 * clamp((inside + 0.5) / 1.5, 0, 1);
}
const C = { skis: 0xd21f1b, white: 0xf2f2f0, dark: 0x101114, alu: 0xb9c0c8, tub: 0xf07a12, blanket: 0xf2c400, strap: 0x1b1d22, grip: 0xc81e1e, ski: 0xc8e03a };

// --- Small parts: painted geometries, merged into one mesh a model ------------------------------------------------------
const tube = (a, b, r, hex, seg = 8) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r, r, L, seg).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize()));
  return painted(g.translate(A.x, A.y, A.z), hex);
};
const box = (c, s, hex, rot = null) => {
  const g = new THREE.BoxGeometry(...s);
  if (rot) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)));
  return painted(g.translate(...c), hex);
};
const paintMaterial = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, ...o });
const merged = (parts, material, name) => {
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  for (const g of parts) g.dispose();
  mesh.castShadow = true;
  mesh.name = name;
  return mesh;
};

// --- The rescue sledge ---------------------------------------------------------------------------------------------------
// (local frame: +z towards the bow and the shafts, +y up, the skids' soles at y = 0; the tub 2.2 m long and 0.62 m wide)
const BOW = 1.05, STERN = -1.15, PIVOT = new THREE.Vector3(0, 0.3, 0.98), SHAFT = 1.4;
const LIE = { y: 0.045, z: -0.16 }; // (where the patient's pelvis lies over the tub's floor: js/mission-people.js POSES.sledge, the head at the stern)
const floorAt = (z) => 0.3 * Math.max(0, (z - 0.35) / (BOW - 0.35)) ** 2; // (the tub's floor rising to the bow)
/** The tub: a flat-bottomed tray, its bow drawn in and up */
function tubGeometry() {
  const N = 14, pos = [], idx = [];
  const section = (z) => {
    const t = Math.max(0, (z - 0.35) / (BOW - 0.35));
    const w = 0.31 - 0.2 * t * t, b = 0.045 + 0.3 * t * t, rim = 0.27 + 0.1 * t * t;
    return [[-w, rim], [-w * 0.84, b], [0, b - 0.01], [w * 0.84, b], [w, rim]];
  };
  for (let i = 0; i <= N; i++) {
    const z = STERN + ((BOW - STERN) * i) / N;
    for (const [x, y] of section(z)) pos.push(x, y, z);
    if (i) for (let k = 0; k < 4; k++) { const a = (i - 1) * 5 + k, b = i * 5 + k; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  // (the stern's wall and the bow's)
  for (const i of [0, N]) { const o = i * 5; idx.push(o, o + 1, o + 4, o + 1, o + 3, o + 4, o + 1, o + 2, o + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return painted(g, C.tub);
}

/**
 * The sledge: { group, load (the pillow, the stowed poles: with the patient), blanket and straps (over them), spare (the
 * folded blanket in the empty tub), shafts (the two shafts, a group at the bow's pivot: aimed at the patroller's hands,
 * or lying on the snow), set(cover) } — cover: null empty, 0-1 the patient aboard, the blanket coming down over them
 */
function buildAkja() {
  const group = new THREE.Group();
  group.name = 'RescueSledge';
  const hull = merged([
    tubGeometry(),
    // the skids, the rim's rail, the stern's two handles (the second patroller's, the brake's)
    ...[1, -1].flatMap((s) => [
      box([0.2 * s, 0.02, -0.12], [0.05, 0.04, 1.7], C.dark),
      tube([0.31 * s, 0.275, STERN], [0.31 * s, 0.275, 0.35], 0.018, C.alu, 6),
      tube([0.29 * s, 0.27, STERN + 0.03], [0.27 * s, 0.88, STERN - 0.3], 0.017, C.alu, 6),
      tube([0.27 * s, 0.88, STERN - 0.3], [0.27 * s, 0.9, STERN - 0.42], 0.022, C.grip, 6)
    ]),
    tube([-0.27, 0.88, STERN - 0.3], [0.27, 0.88, STERN - 0.3], 0.014, C.alu, 6),
    // the white cross on the bow
    box([0, 0.345, 0.93], [0.16, 0.012, 0.05], C.white, [-0.42, 0, 0]), box([0, 0.345, 0.93], [0.05, 0.012, 0.16], C.white, [-0.42, 0, 0])
  ], paintMaterial({ side: THREE.DoubleSide }), 'RescueSledgeTub');
  // the patient lies with the head at the stern (uphill on the way down) under the yellow blanket, strapped three times
  const load = merged([
    box([0, 0.085, -0.92], [0.36, 0.08, 0.28], C.white, [0.12, 0, 0]), // the pillow
    // the patroller's poles stowed along the rim
    tube([0.27, 0.3, -0.6], [0.25, 0.33, 0.62], 0.01, C.alu, 5), tube([0.29, 0.3, -0.6], [0.27, 0.33, 0.62], 0.01, C.alu, 5)
  ], paintMaterial(), 'RescueSledgeLoad');
  // (tucked in between the tub's sides, which close in towards the bow, and high enough there for ski boots and a splint)
  const b = bedding({
    half: (z) => 0.262 - 0.17 * Math.max(0, (z + LIE.z - 0.35) / (BOW - 0.35)) ** 2, bed: (z) => floorAt(z + LIE.z) * 0.8 + 0.02 + 0.13 * ease((z - 0.05) * 3), hang: 0,
    colour: C.blanket, strap: C.strap, straps: [-0.14, 0.28, 0.66]
  });
  const cloth = paintMaterial({ side: THREE.DoubleSide, roughness: 0.9 });
  const blanket = new THREE.Mesh(b.blanket, cloth), straps = new THREE.Mesh(b.straps, cloth);
  blanket.castShadow = true; blanket.receiveShadow = true;
  straps.position.set(0, LIE.y, LIE.z);
  const spare = merged([box([0, 0.1, -0.2], [0.42, 0.1, 0.55], C.blanket), box([0, 0.155, -0.2], [0.44, 0.012, 0.07], C.strap)], paintMaterial(), 'RescueSledgeBlanket');
  // the shafts: two tubes from the pivot to the grips, along the group's +z (its length scaled to the hands)
  const shafts = new THREE.Group();
  shafts.add(merged([1, -1].flatMap((s) => [
    tube([0.25 * s, 0, 0], [0.27 * s, 0, SHAFT - 0.16], 0.019, C.alu, 6),
    tube([0.27 * s, 0, SHAFT - 0.16], [0.27 * s, 0, SHAFT], 0.025, C.grip, 6)
  ]).concat([tube([-0.25, 0, 0.02], [0.25, 0, 0.02], 0.019, C.alu, 6)]), paintMaterial({ roughness: 0.45, metalness: 0.5 }), 'RescueSledgeShafts'));
  shafts.position.copy(PIVOT);
  group.add(hull, load, blanket, straps, spare, shafts);
  group.matrixAutoUpdate = false;
  return {
    group, spare, shafts,
    set(cover) {
      const aboard = cover !== null;
      load.visible = aboard; spare.visible = !aboard;
      blanket.visible = aboard && cover > 0.02; straps.visible = aboard && cover > 0.98;
      blanket.position.set(0, LIE.y + 0.3 * (1 - ease(cover || 0)), LIE.z);
    }
  };
}

/** The sledge's shafts towards a point in the sledge's own frame (the patroller's hands); null: lying ahead on the snow */
function aimShafts(akja, local) {
  const v = local ? _v.copy(local).sub(PIVOT) : _v.set(0, -0.26, SHAFT);
  const L = v.length() || 1;
  akja.shafts.rotation.set(-Math.asin(clamp(v.y / L, -1, 1)), Math.atan2(v.x, v.z), 0, 'YXZ');
  akja.shafts.scale.set(1, 1, clamp(L / SHAFT, 0.6, 1.5));
}

/** A pair of skis taken off, side by side on the snow, the poles stuck in beside them (local frame: +z their tips) */
function buildSkisOff() {
  const parts = [];
  for (const s of [1, -1]) {
    parts.push(box([0.06 * s, 0.025, 0.05], [0.075, 0.018, 1.5], C.skis), box([0.06 * s, 0.046, 0.885], [0.075, 0.016, 0.2], C.white, [-0.24, 0, 0]), box([0.06 * s, 0.05, -0.13], [0.06, 0.05, 0.1], C.dark), box([0.06 * s, 0.045, 0.2], [0.06, 0.03, 0.09], C.dark));
    parts.push(tube([0.22 + 0.06 * s, -0.15, -0.3], [0.24 + 0.1 * s, 1.02, -0.32 + 0.05 * s], 0.0085, C.alu, 5), tube([0.24 + 0.1 * s, 1.0, -0.32 + 0.05 * s], [0.243 + 0.105 * s, 1.14, -0.322 + 0.056 * s], 0.016, C.dark, 6));
  }
  const mesh = merged(parts, paintMaterial(), 'SkisOff');
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  return mesh;
}

// --- Signs, banners, the crossed skis ----------------------------------------------------------------------------------
function signTexture(draw, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** A board on two posts, facing `heading` (its text read from there), its foot on the snow at (x, z) */
function buildBoard(x, z, heading, { w, h, lift, post = 0x8d9399, draw, px = 512 }) {
  const g = new THREE.Group();
  const tex = signTexture(draw, px, Math.round((px * h) / w));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide }));
  face.position.set(0, lift + h / 2, 0.03);
  const rear = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), new THREE.MeshStandardNodeMaterial({ color: 0xdadde2, roughness: 0.7 }));
  rear.position.set(0, lift + h / 2, 0);
  g.add(face, rear);
  const postGeo = new THREE.CylinderGeometry(0.035, 0.035, lift + h + 0.5, 8).translate(0, (lift + h + 0.5) / 2 - 0.5, 0);
  const postMat = new THREE.MeshStandardNodeMaterial({ color: post, roughness: 0.5, metalness: 0.4 });
  for (const s of [1, -1]) { const p = new THREE.Mesh(postGeo, postMat); p.position.set(s * (w / 2 - 0.06), 0, -0.03); p.castShadow = true; g.add(p); }
  // (the lower of the posts' feet: the board is level on a slope)
  const cx = Math.cos(heading) * (w / 2), cz = -Math.sin(heading) * (w / 2);
  g.position.set(x, Math.max(groundHeight(x + cx, z + cz), groundHeight(x - cx, z - cz)), z);
  g.rotation.y = heading;
  return g;
}
const drawSos = (line) => (c, w, h) => {
  c.fillStyle = '#d6201a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff';
  const u = h * 0.5, cx = h * 0.42, cy = h * 0.42, t = u * 0.3;
  c.fillRect(cx - t / 2, cy - u / 2, t, u); c.fillRect(cx - u / 2, cy - t / 2, u, t);
  c.textBaseline = 'middle';
  c.font = `800 ${Math.round(h * 0.42)}px system-ui, sans-serif`; c.fillText('SOS', h * 0.84, h * 0.4);
  // (the line under it: as large as the board's width lets it be)
  c.font = `700 ${Math.round(h * 0.13)}px system-ui, sans-serif`;
  const fit = Math.min(1, (w - h * 0.2) / c.measureText(line).width);
  c.font = `700 ${Math.round(h * 0.13 * fit)}px system-ui, sans-serif`; c.fillText(line, h * 0.1, h * 0.84);
};
const drawSlow = (c, w, h) => {
  c.fillStyle = '#f6c800'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#15161a'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 ${Math.round(h * 0.56)}px system-ui, sans-serif`; c.fillText('LANGSAM · SLOW', w / 2, h * 0.54);
};

/** Two skis planted in the snow, crossed: the sign of an accident below, on every piste */
function buildCrossedSkis(x, z, heading) {
  const parts = [];
  for (const s of [1, -1]) {
    parts.push(box([0, 0.72, 0.02 * s], [0.085, 1.75, 0.02], C.ski, [0, 0, 0.36 * s]));
    parts.push(box([-Math.sin(0.36 * s) * 0.9, 0.72 + Math.cos(0.36) * 0.9, 0.02 * s + 0.03], [0.085, 0.16, 0.02], C.ski, [0.5, 0, 0.36 * s])); // the tip
    parts.push(box([-Math.sin(0.36 * s) * 0.02, 0.74, 0.045 * s], [0.07, 0.2, 0.045], C.dark, [0, 0, 0.36 * s])); // the binding
  }
  const mesh = merged(parts, paintMaterial(), 'CrossedSkis');
  mesh.position.set(x, groundHeight(x, z) - 0.12, z);
  mesh.rotation.y = heading; // (across the way: seen from above)
  return mesh;
}

// --- The patient's meter ---------------------------------------------------------------------------------------------------
function buildHud(run) {
  const boxEl = el('div', 'panel mission-sos-hud');
  // (a phone held across: small and at the very foot of the screen, under the sledge, where a desktop has its key hints)
  const low = !!globalThis.matchMedia?.('(max-height: 520px)').matches;
  Object.assign(boxEl.style, {
    position: 'fixed', left: '50%', bottom: `calc(${low ? 6 : 62}px + env(safe-area-inset-bottom, 0px))`, transform: 'translateX(-50%)', zIndex: 14, pointerEvents: 'none',
    display: 'none', gap: low ? '7px' : '10px', alignItems: 'center', padding: low ? '3px 10px' : '7px 14px', borderRadius: '12px', font: `700 ${low ? 12 : 15}px/1.2 system-ui, sans-serif`,
    color: '#fff', background: 'rgba(12,14,20,0.72)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', border: '2px solid transparent', transition: 'border-color 0.3s'
  });
  const speed = el('span', null, '0 km/h');
  speed.style.minWidth = low ? '50px' : '62px';
  const limit = el('span', null, `max. ${Math.round(SOS.comfort.speed * 3.6)}`);
  Object.assign(limit.style, { opacity: '0.6', fontSize: low ? '10px' : '12px' });
  const meter = el('span');
  Object.assign(meter.style, { position: 'relative', width: low ? '84px' : '120px', height: low ? '7px' : '10px', borderRadius: '5px', background: 'rgba(255,255,255,0.18)', overflow: 'hidden' });
  const fill = el('span');
  Object.assign(fill.style, { position: 'absolute', left: 0, top: 0, bottom: 0, width: '100%', background: '#3fd66b', borderRadius: '5px' });
  meter.append(fill);
  const value = el('span', null, SOS_TEXT.comfort(100));
  value.style.minWidth = low ? '74px' : '92px';
  boxEl.append(speed, limit, meter, value);
  document.body.append(boxEl);
  run.cleanups.push(() => boxEl.remove());
  return { box: boxEl, speed, fill, value, shown: null, kmh: -1, pct: -1, flashT: 0 };
}

// --- The feature -----------------------------------------------------------------------------------------------------------
const SKI_HINTS = [[['A', 'D'], 'steer'], [['W'], 'tuck'], [['S'], 'brake']];
const TOW_HINTS = [[['A', 'D'], 'steer'], [['W'], 'let it run'], [['S'], 'brake']];
const CAMERA = { ski: [6.4, 2.3], care: [8.5, 4.4], tow: [9.6, 3.5] }; // (the chase camera's distance and height)

/** The mission's stage by its step: 'ski' to the casualty, 'care' beside them, 'tow' with the sledge */
const stageOf = (run) => (run.index <= 0 ? 'ski' : run.index === 1 ? 'care' : 'tow');

function setStage(run, stage) {
  const s = run.sos, sn = run.snow, P = run.def.places;
  if (s.stage === stage) return;
  s.stage = stage;
  const tow = stage === 'tow';
  sn.P = tow ? SOS_TOW_PARAMS : SOS_SKI_PARAMS;
  [sn.person.chaseDistance, sn.person.chaseHeight] = CAMERA[tow ? 'tow' : 'ski'];
  s.hintsOff?.();
  s.hintsOff = run.hints(tow ? TOW_HINTS : SKI_HINTS);
  run.vehiclePanel(tow ? { label: 'Rescue sledge', topSpeedKmh: Math.round(SOS.comfort.speed * 3.6) } : { label: 'Skis', topSpeedKmh: 100 });
  s.akja.set(tow ? 1 : null);
  s.farewell = tow ? 5 : 0;
  s.tow = null;
  s.filter = createTowFilter();
  if (s.turned) { s.turned = false; run.hooks.cameraSystem.orbitYawOffset = 0; } // (the camera had turned to the casualty)
  if (tow) {
    // between the shafts of the sledge where it waits: the patroller steps over to it, the sledge stays
    const r = sn.rider;
    r.x = P.hitch.x; r.z = P.hitch.z; r.y = sn.height(r.x, r.z); r.heading = P.hitch.heading;
    r.vx = r.vy = r.vz = 0; r.airborne = false; r.air = null; r.crashT = 0;
    sn.steerSide = 1;
    sn.person.position.set(r.x, r.y + 0.03, r.z);
    sn.person.heading = r.heading;
    run.lastPos?.copy(sn.person.position);
    sn.landings.length = 0;
    s.tow = createTow(r, sn.height);
    s.tow.x = P.sledge.x; s.tow.z = P.sledge.z; s.tow.y = sn.height(P.sledge.x, P.sledge.z);
    s.toast.show(SOS_TEXT.loaded(), '#bff5c9', 2.6);
  }
}

/** _X, _Y, _Z: the frame of something heading along (fx, fz) on a slope rising by `slope` ahead, leant by `lean` (tan) to its left */
function frame(fx, slope, fz, lean) {
  _Z.set(fx, slope, fz).normalize();
  _X.crossVectors(UP, _Z).normalize();
  _Y.crossVectors(_Z, _X).normalize();
  if (lean) {
    _Y.addScaledVector(_X, lean).normalize();
    _X.crossVectors(_Y, _Z).normalize();
    _Z.crossVectors(_X, _Y).normalize();
  }
}

/** The sledge's group at (x, y, z), its bow along `heading`, pitched and rolled with the snow */
function placeAkja(akja, x, y, z, heading, pitch, roll) {
  const cp = Math.cos(pitch);
  _Z.set(Math.sin(heading) * cp, Math.sin(pitch), Math.cos(heading) * cp);
  _X.crossVectors(UP, _Z).normalize();
  _Y.crossVectors(_Z, _X).normalize();
  _Y.addScaledVector(_X, -Math.tan(clamp(roll, -0.6, 0.6))).normalize();
  _X.crossVectors(_Y, _Z).normalize();
  _Z.crossVectors(_X, _Y).normalize();
  akja.group.matrix.makeBasis(_X, _Y, _Z).setPosition(x, y + snowLift(x, z), z);
}

/** The snow's pitch and roll under a sledge standing at (x, z) along `heading` */
function restPose(height, x, z, heading) {
  const fx = Math.sin(heading), fz = Math.cos(heading), B = SOS.base;
  return {
    pitch: Math.atan2(height(x + fx * B, z + fz * B) - height(x - fx * B, z - fz * B), 2 * B),
    roll: Math.atan2(height(x + fz * 0.4, z - fx * 0.4) - height(x - fz * 0.4, z + fx * 0.4), 0.8)
  };
}

// --- The people -----------------------------------------------------------------------------------------------------------
// (js/mission-people.js: the game's figures in the piste rescue's jackets. The patroller is the player's own figure, on
// skis, on foot at the casualty and in the plough between the shafts; the colleague who brought the sledge, the casualty,
// their companion; the cable car's two at the Jschalp)
const CARE = { up: 0.25, lift: [0.52, 0.72], cover: [0.73, 0.82], back: 0.74, tucked: 0.95, splint: 0.36 }; // (s; the rest as shares of the care)
const snowGround = (run) => (_, x, z) => run.snow.height(x, z) + snowLift(x, z);

function castPeople(run) {
  const few = fewer(), cast = new Cast(run, 6);
  const chosen = chosenFigure(), me = { f02: 'f04', 'police-m01': 'm02' }[chosen] || (['f01', 'f04', 'm02', 'm04'].includes(chosen) ? chosen : 'm02');
  // (who else: nobody with the player's face if it can be helped, and three figures in all on a phone)
  const mate = me === 'm02' ? 'm04' : 'm02', patient = me === 'f01' ? 'f04' : 'f01', other = few ? mate : me === 'm04' || mate === 'm04' ? 'f04' : 'm04';
  const as = (model, outfit, seed, tall = 1) => cast.add({ model, outfit, seed, tall, female: model[0] === 'f' });
  const p = {
    cast, me: as(me, 'patrol', 0.31), mate: as(mate, 'patrol', 0.72, 1.02), patient: as(patient, 'skier', 0.15),
    friend: as(other === me ? mate : other, 'skier2', 0.58, 0.98), crew: [as(mate, 'liftman', 0.44, 0.99), as(patient, 'liftman', 0.93)],
    skis: [buildSkisOff(), buildSkisOff()], ground: snowGround(run)
  };
  run.group.add(...p.skis);
  return p;
}

/** The skis someone has taken off, on the snow at (x, z) */
function leaveSkis(mesh, x, z, yaw, ground) {
  groundFrame(x, z, yaw, ground, 1, _q);
  mesh.matrix.compose(_v.set(x, ground(null, x, z), z), _q, ONE);
  mesh.visible = true;
  mesh.updateMatrixWorld(true);
}

function placePeople(run) {
  const s = run.sos, p = s.people, P = run.def.places, g = p.ground;
  p.mate.place(P.colleague.x, P.colleague.z, headingTo(P.colleague, P.casualty), g);
  p.friend.place(P.companion.x, P.companion.z, headingTo(P.companion, P.skis), g);
  p.crew.forEach((c, i) => c.place(P.crew[i].x, P.crew[i].z, headingTo(P.crew[i], P.handover), g));
  p.patient.wear({ splint: false });
  p.kneelMe = p.kneelMate = 0; p.onFoot = false; p.wave = 1; p.crewWave = 0; p.tuck = 0; s.farewell = 0;
  p.skis[0].visible = false;
  // (the colleague's: beside the sledge's stern, down the piste)
  leaveSkis(p.skis[1], P.colleague.x - Math.sin(P.down) * 1.1, P.colleague.z - Math.cos(P.down) * 1.1, P.down + 1.35, g);
}

/** The patroller on the skis: the skis along the slope, turned across to brake; the trunk nearly upright over them, into the turn */
function poseSkier(run, dt, tow) {
  const s = run.sos, sn = run.snow, r = sn.rider, p = s.people, me = p.me;
  const across = tow || r.airborne ? 0 : r.brake * 1.15 * sn.steerSide, yaw = r.heading + across;
  const slopeTo = (a) => (r.airborne ? 0 : (sn.height(r.x + Math.sin(a) * 0.8, r.z + Math.cos(a) * 0.8) - sn.height(r.x, r.z)) / 0.8);
  const fallen = !tow && r.crashT > 0, lean = fallen ? Math.tan(1.3 * sn.steerSide) : Math.tan(clamp(r.lean * (tow ? 0.5 : 0.75), -0.8, 0.8));
  _P.set(r.x, r.y + snowLift(r.x, r.z), r.z);
  frame(Math.sin(yaw), slopeTo(yaw), Math.cos(yaw), tow ? 0 : lean);
  _q.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
  const body = r.heading + across * 0.45; // (the shoulders stay with the way down)
  frame(Math.sin(body), slopeTo(body) * (tow ? 0.35 : 0.45), Math.cos(body), lean);
  _q2.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
  let pose;
  if (tow) {
    // (the harder it brakes, the lower the hips and the wider the plough)
    const b = s.filter.brake;
    pose = { ...POSES.plough, hip: [0, 0.85 - 0.07 * b, -0.12 - 0.03 * b], feet: [[0.25 + 0.05 * b, 0.13, 0.02], [-0.25 - 0.05 * b, 0.13, 0.02]], feetR: [[0, -0.21 - 0.06 * b, -0.1 - 0.08 * b], [0, 0.21 + 0.06 * b, 0.1 + 0.08 * b]] };
  } else {
    p.tuck += ((r.airborne ? 0.55 : r.tuck) - p.tuck) * (1 - Math.exp(-dt * 7));
    pose = between(POSES.ski, POSES.tuck, clamp(p.tuck, 0, 1));
    const low = Math.min(0.1, Math.abs(r.lean) * 0.12) + (r.airborne ? 0 : r.brake * 0.05), swing = clamp(r.omega * 0.12, -0.12, 0.12);
    pose = { ...pose, hip: [pose.hip[0], pose.hip[1] - low, pose.hip[2]], hands: [[pose.hands[0][0], pose.hands[0][1] - low * 0.6, pose.hands[0][2] + swing], [pose.hands[1][0], pose.hands[1][1] - low * 0.6, pose.hands[1][2] - swing]] };
  }
  me.wear({ skis: true, poles: !tow });
  me.strike(pose, _P.x, _P.y, _P.z, _q, { lean: _q2 });
  me.x = r.x; me.z = r.z; me.yaw = r.heading;
}

/** Down on one knee at (x, z) beside the casualty, the feet along the slope, the trunk upright; `hold`: the hands (world) */
function kneelAt(f, k, yaw, g, hold, pose = POSES.kneel) {
  if (k < 0.01) return;
  groundFrame(f.x, f.z, yaw, g, 1, _q); groundFrame(f.x, f.z, yaw, g, 0.25, _q2);
  f.strike(pose, f.x, g(null, f.x, f.z), f.z, _q, { k: ease(k), lean: _q2, hold });
}

function posePeople(run, camera, dt) {
  const s = run.sos, p = s.people, sn = run.snow, r = sn.rider, P = run.def.places, g = p.ground, eye = camera.position;
  if (!r) return;
  const { me, mate, patient, friend, crew } = p, tow = s.stage === 'tow' && !!s.tow, done = run.phase === 'done';
  s.t += dt;
  sn.figure.visible = false; // (the racer of `skis`: this patroller skis instead)
  const near = (q, d) => Math.abs(eye.x - q.x) < d && Math.abs(eye.z - q.z) < d;
  const care = s.stage === 'care' ? run.state.care : tow ? SOS.care.seconds : 0, u = care / SOS.care.seconds, working = s.stage === 'care' && care > CARE.up;
  const C = P.casualty, sit = P.sitting, here = near(C, 220);
  // a point beside the casualty, in their frame (the left, ahead)
  const beside = (l, f) => ({ x: C.x + Math.cos(sit) * l + Math.sin(sit) * f, z: C.z - Math.sin(sit) * l + Math.cos(sit) * f });
  const lift = tow ? 1 : clamp((u - CARE.lift[0]) / (CARE.lift[1] - CARE.lift[0]), 0, 1), carried = ease(lift);
  const ease7 = 1 - Math.exp(-dt * 7);
  // to a place on the casualty's right, behind their back or past their feet if one comes from the other side
  const goTo = (f, K, most, face) => {
    const dx = f.x - C.x, dz = f.z - C.z, l = dx * Math.cos(sit) - dz * Math.sin(sit), ahead = dx * Math.sin(sit) + dz * Math.cos(sit);
    if (l > -0.05) { const w = beside(-0.25, ahead > 0.9 && f === me ? 1.6 : -1); f.walk(dt, w.x, w.z, most, face, g); return 9; }
    return f.walk(dt, K.x, K.z, most, face, g);
  };

  // --- the sledge, and the casualty in the snow, carried over, in the sledge
  if (!tow) s.akja.set(lift < 1 ? null : clamp((u - CARE.cover[0]) / (CARE.cover[1] - CARE.cover[0]), 0, 1));
  patient.shown = tow || here;
  patient.wear({ splint: u > CARE.splint });
  const e = s.akja.group.matrix;
  _qBed.setFromRotationMatrix(e); _bed.set(0, LIE.y, LIE.z).applyMatrix4(e);
  if (patient.shown) {
    const y = g(null, C.x, C.z), rock = 0.03 * Math.sin(s.t * 1.9) * (1 - carried);
    groundFrame(C.x, C.z, sit, g, 1, _qSit);
    _at.set(C.x, y, C.z).lerp(_bed, carried); _at.y += 0.5 * Math.sin(Math.PI * carried);
    _qAt.copy(_qSit).slerp(_qBed, carried);
    const pose = between(POSES.sit, POSES.sledge, carried);
    // (rocking a little with the pain; in the sledge the head gives with the bumps)
    patient.strike(rock ? { ...pose, spine: [pose.spine[0] + rock, 0, rock * 0.4] } : tow ? { ...pose, head: [0.24 + clamp(s.tow.vertG, 0, 1) * 0.12 * Math.sin(s.t * 19), 0.12 * Math.sin(s.t * 0.6), 0] } : pose, _at.x, _at.y, _at.z, _qAt);
    patient.look(dt, lift > 0 ? null : _v.set(working ? me.x : r.x, y + (p.kneelMe > 0.5 ? 1 : 1.6), working ? me.z : r.z), 0.85);
  }

  // --- the patroller: on skis; at the casualty out of them, down at the hurt leg, carrying, and to the shafts
  me.shown = true;
  if (!working) {
    if (p.onFoot) { p.onFoot = false; p.kneelMe = 0; p.skis[0].visible = false; }
    poseSkier(run, dt, tow);
  } else {
    if (!p.onFoot) {
      p.onFoot = true;
      me.place(r.x, r.z, headingTo(r, C), g);
      me.wear({ skis: false, poles: false });
      leaveSkis(p.skis[0], r.x, r.z, r.heading + r.brake * 1.15 * sn.steerSide, g);
    }
    const K = beside(-0.78, 0.5), face = sit + Math.PI / 2;
    const leg = beside(-0.14, 0.42), shin = beside(-0.14, 0.72 + 0.02 * Math.sin(s.t * 3));
    if (u < CARE.lift[0]) {
      const d = goTo(me, K, 4.2, face);
      p.kneelMe += ((d < 0.3 ? 1 : 0) - p.kneelMe) * ease7;
      kneelAt(me, p.kneelMe, face, g, [_a.set(leg.x, g(null, leg.x, leg.z) + 0.24, leg.z), _b.set(shin.x, g(null, shin.x, shin.z) + 0.2, shin.z)]);
      me.look(dt, p.kneelMe > 0.3 ? _v.copy(_at).setY(_at.y + (Math.sin(s.t * 0.9) > 0.2 ? 0.85 : 0.2)) : null, 0.8);
    } else if (u < CARE.back) carry(me, -0.52, 0.5, 1);
    else { me.walk(dt, P.hitch.x, P.hitch.z, 4.4, P.hitch.heading, g); me.look(dt, null); }
  }
  /** Lifting and walking along with the casualty: at (l, f) in their frame, both hands under them; `end`: 1 the legs, -1 the shoulders */
  function carry(f, l, ahead, end) {
    const k = f === me ? 'kneelMe' : 'kneelMate';
    p[k] *= Math.exp(-dt * 6);
    _v.set(l, 0, ahead).applyQuaternion(_qAt).setY(0);
    const x = _at.x + _v.x, z = _at.z + _v.z;
    const along = 1 - Math.exp(-dt * 13);
    f.step(dt, f.x + (x - f.x) * along, f.z + (z - f.z) * along, Math.atan2(_at.x + _v.x * 0.2 - x, _at.z + _v.z * 0.2 - z), g);
    const under = (o, a, w) => o.set(w, 0.06, a).applyQuaternion(_qAt).add(_at);
    const a0 = end > 0 ? 0.6 : -0.12, a1 = end > 0 ? 0.25 : -0.45, w = l * 0.12, hand = l < 0 ? [a1, a0] : [a0, a1], hold = 1 - clamp((lift - 0.92) * 12, 0, 1);
    if (p[k] > 0.02) kneelAt(f, p[k], f.rig.yaw, g, null, POSES.stoop);
    f.reach(0, under(_a, hand[0], w), _v2.set(0, -0.6, 0).add(_v.set(Math.cos(f.rig.yaw), 0, -Math.sin(f.rig.yaw)).multiplyScalar(0.6)), hold);
    f.reach(1, under(_b, hand[1], w), _v2.set(0, -0.6, 0).sub(_v.set(Math.cos(f.rig.yaw), 0, -Math.sin(f.rig.yaw)).multiplyScalar(0.6)), hold);
    f.look(dt, _v.copy(_at).setY(_at.y + 0.25), 0.8);
  }

  // --- the colleague: waits at the sledge, helps, then sees them off
  mate.shown = friend.shown = here;
  if (here) {
    const K = beside(-0.6, -0.42), face = sit + 0.95, side = P.colleague, y0 = g(null, C.x, C.z);
    if (working && u < CARE.lift[0]) {
      const d = goTo(mate, K, 3.4, face);
      p.kneelMate += ((d < 0.3 ? 1 : 0) - p.kneelMate) * ease7;
      // (behind them: a hand on either shoulder)
      const h1 = beside(0.12, -0.2), h2 = beside(-0.2, -0.16);
      kneelAt(mate, p.kneelMate, face, g, [_a.set(h1.x, y0 + 0.56, h1.z), _b.set(h2.x, y0 + 0.54, h2.z)]);
      mate.look(dt, _v.copy(_at).setY(_at.y + 0.8), 0.8);
    } else if (working && u < CARE.lift[1]) carry(mate, -0.55, -0.42, -1);
    else if (working && u < CARE.tucked) {
      // (down beside the sledge: the blanket over, the straps tight)
      _v.set(-0.74, 0, -0.35).applyMatrix4(e);
      mate.walk(dt, _v.x, _v.z, 2, P.sledge.heading + Math.PI / 2, g);
      p.kneelMate += (1 - p.kneelMate) * ease7;
      const pull = 0.05 * Math.sin(s.t * 7);
      kneelAt(mate, p.kneelMate, P.sledge.heading + Math.PI / 2, g, [_a.set(-0.1 - pull, 0.42, -0.42).applyMatrix4(e), _b.set(-0.1 + pull, 0.4, 0.05).applyMatrix4(e)]);
      mate.look(dt, _v.set(0, 0.4, -0.5).applyMatrix4(e), 0.8);
    }
    else {
      p.kneelMate *= Math.exp(-dt * 6);
      if (tow || u >= CARE.tucked) mate.walk(dt, side.x, side.z, 2, tow ? headingTo(mate, r) : P.down, g);
      else mate.step(dt, mate.x, mate.z, headingTo(mate, near(C, 60) ? r : C), g);
      s.farewell = Math.max(0, s.farewell - dt);
      const y = g(null, mate.x, mate.z);
      if (tow) mate.reach(1, waveTarget(_a, mate, y, s.t), waveElbow(_v2, mate), ease(Math.min(s.farewell, 5 - s.farewell) * 2));
      if (p.kneelMate > 0.02) kneelAt(mate, p.kneelMate, mate.rig.yaw, g, null);
      mate.look(dt, _v.set(r.x, r.y + 1.5, r.z), 0.8);
    }
    // the companion: waves until help is there
    const waiting = s.stage === 'ski' || (s.stage === 'care' && !working), y = g(null, friend.x, friend.z);
    p.wave += ((waiting ? 1 : 0) - p.wave) * (1 - Math.exp(-dt * 4));
    friend.step(dt, friend.x, friend.z, headingTo(friend, waiting || tow ? r : lift > 0 ? P.sledge : C), g);
    friend.reach(1, waveTarget(_a, friend, y, s.t + 1), waveElbow(_v2, friend), ease(p.wave));
    friend.reach(0, waveTarget(_a, friend, y, s.t + 1.25, 0), waveElbow(_v2, friend, 0), ease(p.wave * 2 - 1)); // (both arms: the piste rescue's "here")
    friend.look(dt, waiting || tow ? _v.set(r.x, r.y + 1.5, r.z) : _v.copy(_at).setY(_at.y + 0.5), 0.8);
  }

  // --- the cable car's two: wave the sledge in, take it over
  const H = P.handover, there = near(H, 220);
  for (const [i, c] of crew.entries()) {
    c.shown = there;
    if (!there) continue;
    const y = g(null, c.x, c.z), d = Math.hypot(r.x - H.x, r.z - H.z), calls = tow && !done && d < 110 && d > 9 && i === 0;
    if (done && tow) {
      // (one to the sledge's handles, the other down beside the patient)
      const t = s.tow, f = { x: Math.sin(t.heading), z: Math.cos(t.heading) }, l = { x: f.z, z: -f.x }, side = Math.sign((c.x - t.x) * l.x + (c.z - t.z) * l.z) || 1;
      c.side ??= side;
      const [ax, sx] = i ? [-0.62, 0.72 * c.side] : [STERN - 0.7, 0], to = { x: t.x + f.x * ax + l.x * sx, z: t.z + f.z * ax + l.z * sx }, face = i ? t.heading - c.side * Math.PI / 2 : t.heading;
      const left = c.walk(dt, to.x, to.z, 1.9, face, g), k = (c.k = (c.k || 0) + ((left < 0.25 ? 1 : 0) - (c.k || 0)) * (1 - Math.exp(-dt * 5)));
      if (i) {
        _a.set(c.side * 0.12, 0.42, -0.42).applyMatrix4(e); _b.set(c.side * 0.16, 0.42, -0.72).applyMatrix4(e);
        kneelAt(c, k, face, g, c.side > 0 ? [_a, _b] : [_b, _a]);
      }
      else for (const h of [0, 1]) c.reach(h, _a.set(h ? -0.27 : 0.27, 0.93, STERN - 0.36).applyMatrix4(e), _v2.set(-f.x, -0.6, -f.z), ease(k));
      c.look(dt, _v.set(0, 0.35, -0.95).applyMatrix4(e), 0.8);
      continue;
    }
    c.side = undefined; c.k = 0;
    c.step(dt, c.x, c.z, headingTo(c, tow && d < 160 ? r : H), g);
    if (i === 0) {
      p.crewWave += ((calls ? 1 : 0) - p.crewWave) * (1 - Math.exp(-dt * 4));
      c.reach(1, waveTarget(_a, c, y, s.t), waveElbow(_v2, c), ease(p.crewWave));
    }
    c.look(dt, tow && d < 160 ? _v.set(r.x, r.y + 1.4, r.z) : null, 0.8);
  }

  // --- the shafts end in the patroller's hands
  if (tow) {
    const hands = me.palm(0, _a).add(me.palm(1, _b)).multiplyScalar(0.5);
    aimShafts(s.akja, hands.applyMatrix4(_m.copy(e).invert()));
    s.akja.group.updateMatrixWorld(true);
  }
  p.cast.flush();
}

const sos = {
  setup(run) {
    const P = run.def.places, height = run.snow.height;
    const s = run.sos = {
      stage: null, tow: null, filter: createTowFilter(), akja: buildAkja(), toast: createToast(run), hud: buildHud(run),
      riders: run.scene.getObjectByName('Skiers & snowboarders')?.userData.riders || null, hitCool: 0, sprayT: 0, turned: false, t: 0
    };
    run.group.add(s.akja.group);
    s.people = castPeople(run);
    run.group.add(buildCrossedSkis(P.skis.x, P.skis.z, P.down));
    // the SOS post at the summit: its sign on the side of the track where the ground is more level, a spare sledge on its end against it
    const st = P.start, lx = Math.cos(st.heading), lz = -Math.sin(st.heading);
    const side = Math.abs(height(st.x + lx * 4, st.z + lz * 4) - height(st.x, st.z)) < Math.abs(height(st.x - lx * 4, st.z - lz * 4) - height(st.x, st.z)) ? 1 : -1;
    const bx = st.x + lx * 3.6 * side + Math.sin(st.heading) * 3, bz = st.z + lz * 3.6 * side + Math.cos(st.heading) * 3;
    run.group.add(buildBoard(bx, bz, st.heading + Math.PI, { w: 1.7, h: 0.85, lift: 1.25, draw: drawSos('Pisten- und Rettungsdienst Jakobshorn') }));
    const spare = buildAkja();
    spare.set(null);
    aimShafts(spare, null);
    const sx = bx + lx * 1.5 * side, sz = bz + lz * 1.5 * side, rest = restPose(height, sx, sz, st.heading);
    placeAkja(spare, sx, height(sx, sz), sz, st.heading, rest.pitch, rest.roll);
    run.group.add(spare.group);
    // the hand-over: the same sign behind the cable car's two, turned to the ring
    run.group.add(buildBoard(P.sign.x, P.sign.z, P.sign.heading, { w: 1.7, h: 0.85, lift: 1.25, draw: drawSos('Patientenübergabe Jschalp') }));
    // "LANGSAM" before the edge: a banner at either side of the piste, read from above
    for (const b of P.banners) for (const side2 of [1, -1]) {
      const x = b.x + b.tz * 9.5 * side2, z = b.z - b.tx * 9.5 * side2;
      run.group.add(buildBoard(x, z, b.heading + Math.PI, { w: 3.2, h: 0.7, lift: 0.9, post: 0xe2231a, draw: drawSlow, px: 1024 }));
    }
    // (the rider's numbers and keys are this mission's: the herringbone step, the hold at the casualty, the sledge)
    run.snow.P = SOS_SKI_PARAMS;
    run.snow.inputFilter = (input, dt, rider) => {
      if (s.stage === 'tow') return towInput(input, s.filter, riderSpeed(rider), dt);
      if (s.stage === 'care' && run.state?.care > 0.25) return { steer: 0, tuck: 0, brake: 1, spin: 0, flip: 0, grab: false }; // (at work beside the casualty)
      return input;
    };
    run.cleanups.push(() => { if (run.snow) run.snow.inputFilter = null; });
  },

  reset(run) {
    const s = run.sos, P = run.def.places, height = run.snow.height;
    s.stage = null;
    setStage(run, 'ski');
    s.hitCool = 0;
    s.toast.hide();
    aimShafts(s.akja, null);
    const rest = restPose(height, P.sledge.x, P.sledge.z, P.sledge.heading);
    placeAkja(s.akja, P.sledge.x, height(P.sledge.x, P.sledge.z), P.sledge.z, P.sledge.heading, rest.pitch, rest.roll);
    run.workParticles?.clear();
    placePeople(run);
    posePeople(run, run.hooks.cameraSystem.camera, 0.016);
  },

  update(run, ctx, dt, cm, cs) {
    const s = run.sos, sn = run.snow, st = run.state, r = sn.rider;
    s.toast.update(dt);
    run.workParticles?.update(dt, ctx.camera);
    setStage(run, stageOf(run));
    if (s.stage === 'care') {
      // at work: the camera draws back and up, and comes round to the casualty and the sledge: the rider left standing
      // there (unseen, the patroller is on foot) turns to them, which the camera follows
      const [far, high] = st.care > 0.25 ? CAMERA.care : CAMERA.ski, ease = 1 - Math.exp(-dt * 2.5);
      sn.person.chaseDistance += (far - sn.person.chaseDistance) * ease;
      sn.person.chaseHeight += (high - sn.person.chaseHeight) * ease;
      if (st.care > 0.25 && cs && !cs.isDragging) {
        const P = run.def.places, mx = (P.casualty.x + P.sledge.x) / 2, mz = (P.casualty.z + P.sledge.z) / 2;
        const want = Math.atan2(mx - r.x, mz - r.z) - r.heading, d = Math.atan2(Math.sin(want), Math.cos(want));
        r.heading += clamp(d * (1 - Math.exp(-dt * 3.5)), -2.2 * dt, 2.2 * dt);
        if (!(cs.userOrbitTimer > 0)) cs.orbitYawOffset *= Math.exp(-dt * 3);
        s.turned = true;
      }
      return;
    }
    if (s.stage !== 'tow' || !s.tow || run.phase !== 'running') return;
    stepTow(s.tow, r, dt, sn.height);
    let impact = 0;
    for (const l of sn.landings) impact = Math.max(impact, l.impact || 0);
    sn.landings.length = 0;
    // a skier ahead or beside, run into (those who come from behind are theirs to avoid)
    let hit = false;
    s.hitCool -= dt;
    const speed = riderSpeed(r);
    if (s.riders && s.hitCool <= 0 && speed > 2) {
      for (const a of s.riders) {
        if (!a.active) continue;
        const dx = a.x - r.x, dz = a.z - r.z;
        if (dx * dx + dz * dz > 1.7 || dx * r.vx + dz * r.vz < -0.6 * speed) continue;
        hit = true; s.hitCool = SOS.comfort.hitCool;
        r.vx *= 0.5; r.vy *= 0.5; r.vz *= 0.5;
        break;
      }
    }
    st.off = besidePiste(run.def.course, r.x, r.z);
    const jolt = comfortStep(st.comfort, { speed, vertG: s.tow.vertG, latG: s.tow.latG, impact, off: st.off, hit }, dt);
    if (jolt && jolt.loss >= 0.5) {
      s.toast.show(SOS_TEXT.jolt(jolt.kind, jolt.loss), '#ff8f80', 1.8);
      run.audio.thump?.(clamp(0.35 + jolt.loss / 30, 0.35, 1));
      s.hud.flashT = 0.5;
    }
    // snow off the plough's edges, more the harder it brakes
    s.sprayT -= dt;
    if (s.filter.brake > 0.3 && speed > 2.5 && !r.airborne && s.sprayT <= 0) {
      s.sprayT = 0.07;
      const pb = particles(run), lx = Math.cos(r.heading), lz = -Math.sin(r.heading), k = s.filter.brake;
      const lit = 1 - 0.8 * Math.min(1, cm.beamScale || 0); // (the particles are not lit: by night the spray is as dark as the snow)
      for (const side of [1, -1]) {
        pb.spawn({ x: r.x + lx * 0.45 * side, y: r.y + 0.15, z: r.z + lz * 0.45 * side, vx: r.vx * 0.35 + lx * side * (1 + k), vy: 0.6 + k, vz: r.vz * 0.35 + lz * side * (1 + k), drag: 2.2, life: 0.55 + k * 0.3, size0: 0.35, size1: 1.2 + k, alpha: 0.5, r: 0.95 * lit, g: 0.97 * lit, b: lit, kind: 'dust' });
      }
    }
  },

  after(run, ctx, dt) {
    const s = run.sos, sn = run.snow, r = sn.rider, hud = s.hud;
    const tow = s.stage === 'tow' && !!s.tow;
    // the meter: only with the sledge
    if (hud.shown !== tow) { hud.shown = tow; hud.box.style.display = tow ? 'flex' : 'none'; }
    if (!r) return;
    if (tow && run.phase === 'done') stepTow(s.tow, r, dt, sn.height); // (handed over: the sledge comes to rest behind the patroller)
    if (tow) { const t = s.tow; placeAkja(s.akja, t.x, t.y, t.z, t.heading, t.pitch, t.roll); }
    posePeople(run, ctx.camera, dt);
    if (!tow) return;
    // the meter
    const c = run.state.comfort, kmh = Math.round(riderSpeed(r) * 3.6), pct = Math.max(0, Math.ceil(c.value - 1e-9));
    if (kmh !== hud.kmh) { hud.kmh = kmh; hud.speed.textContent = `${kmh} km/h`; hud.speed.style.color = kmh > SOS.comfort.speed * 3.6 + 0.5 ? '#ff8f80' : '#fff'; }
    if (pct !== hud.pct) {
      hud.pct = pct;
      hud.value.textContent = SOS_TEXT.comfort(c.value);
      hud.fill.style.width = `${pct}%`;
      hud.fill.style.background = pct > 60 ? '#3fd66b' : pct > 30 ? '#ffc21a' : '#ff5a4d';
    }
    const flash = hud.flashT > 0 || !!c.strain;
    if (hud.flashT > 0) hud.flashT -= dt;
    hud.box.style.borderColor = flash ? '#ff5a4d' : 'transparent';
  },

  teardown(run) {
    if (run.sos?.turned) run.hooks.cameraSystem.orbitYawOffset = 0; // (left during the care: the camera straight again)
  }
};

export const SOS_FEATURES = { sos };
