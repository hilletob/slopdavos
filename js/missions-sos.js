import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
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
//         tub on two skids, shafts at the bow, handles at the stern) with the colleague who brought it, the patient in
//         it under a yellow blanket once the care is far enough, the patroller in a snow plough between the shafts (a
//         figure of its own for the descent: the skier of `skis` stands with parallel skis and poles), the yellow
//         "LANGSAM" banners before the cat-track edge, the SOS sign at the hand-over. Every frame of the descent the
//         sledge follows its hitch (stepTow) and the patient's comfort is taken (comfortStep: the speed, the knolls, the
//         turns, the deep snow, the skiers of js/winter-sports.js run into); the meter at the foot of the screen, a toast
//         and a thump for a hard jolt, snow off the plough's edges.
// The casualty, the companion and the cable car's crew are the mission's props (js/missions-props.js). Everything is
// built for the run and goes with its group and its cleanups.

const UP = new THREE.Vector3(0, 1, 0);
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _P = new THREE.Vector3(), _v = new THREE.Vector3();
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
const C = { jacket: 0xd7261e, pants: 0x15161a, skis: 0x23262d, white: 0xf2f2f0, skin: 0xd9a383, dark: 0x101114, alu: 0xb9c0c8, tub: 0xf07a12, tubIn: 0xd9690c, blanket: 0xf2c400, strap: 0x1b1d22, grip: 0xc81e1e, ski: 0xc8e03a };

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
const ball = (c, r, hex, scale = [1, 1, 1], top = false) => painted(new THREE.SphereGeometry(r, 12, 9, 0, Math.PI * 2, 0, top ? Math.PI * 0.6 : Math.PI).scale(...scale).translate(...c), hex);
const paintMaterial = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, ...o });
const merged = (parts, material, name) => {
  const mesh = new THREE.Mesh(mergeGeometries(parts), material);
  for (const g of parts) g.dispose();
  mesh.castShadow = true;
  mesh.name = name;
  return mesh;
};

// --- The rescue sledge ---------------------------------------------------------------------------------------------------
// (local frame: +z towards the bow and the shafts, +y up, the skids' soles at y = 0; the tub 2.05 m long and 0.62 m wide)
const BOW = 1.05, STERN = -1.0, PIVOT = new THREE.Vector3(0, 0.3, 0.98), SHAFT = 1.4;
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
 * The sledge: { group, patient (on board, shown once loaded), spare (the folded blanket in the empty tub), shafts (the
 * two shafts, a group at the bow's pivot: aimed at the patroller's hands, or lying on the snow) }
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
      tube([0.29 * s, 0.27, STERN + 0.03], [0.27 * s, 0.74, STERN - 0.3], 0.017, C.alu, 6),
      tube([0.27 * s, 0.74, STERN - 0.3], [0.27 * s, 0.76, STERN - 0.42], 0.022, C.grip, 6)
    ]),
    tube([-0.27, 0.74, STERN - 0.3], [0.27, 0.74, STERN - 0.3], 0.014, C.alu, 6),
    // the white cross on the bow
    box([0, 0.345, 0.93], [0.16, 0.012, 0.05], C.white, [-0.42, 0, 0]), box([0, 0.345, 0.93], [0.05, 0.012, 0.16], C.white, [-0.42, 0, 0])
  ], paintMaterial({ side: THREE.DoubleSide }), 'RescueSledgeTub');
  // the patient: bedded under the yellow blanket, the head at the stern (uphill on the way down), strapped three times
  const patient = merged([
    painted(new THREE.CapsuleGeometry(0.2, 1.2, 4, 12).rotateX(Math.PI / 2).scale(1.18, 0.74, 1).translate(0, 0.23, 0.02), C.blanket),
    box([0, 0.09, -0.72], [0.34, 0.07, 0.3], C.white), // the pillow
    ball([0, 0.22, -0.74], 0.105, C.skin), ball([0, 0.235, -0.77], 0.128, C.white, [1, 1, 1.05], true),
    ...[-0.38, 0.05, 0.5].map((z) => box([0, 0.335 - Math.abs(z - 0.05) * 0.05, z], [0.6, 0.02, 0.07], C.strap)),
    // the patroller's poles stowed along the rim
    tube([0.27, 0.3, -0.6], [0.25, 0.33, 0.62], 0.01, C.alu, 5), tube([0.29, 0.3, -0.6], [0.27, 0.33, 0.62], 0.01, C.alu, 5)
  ], paintMaterial(), 'RescueSledgePatient');
  const spare = merged([box([0, 0.1, -0.2], [0.42, 0.1, 0.55], C.blanket), box([0, 0.155, -0.2], [0.44, 0.012, 0.07], C.strap)], paintMaterial(), 'RescueSledgeBlanket');
  // the shafts: two tubes from the pivot to the grips, along the group's +z (its length scaled to the hands)
  const shafts = new THREE.Group();
  shafts.add(merged([1, -1].flatMap((s) => [
    tube([0.25 * s, 0, 0], [0.27 * s, 0, SHAFT - 0.16], 0.019, C.alu, 6),
    tube([0.27 * s, 0, SHAFT - 0.16], [0.27 * s, 0, SHAFT], 0.025, C.grip, 6)
  ]).concat([tube([-0.25, 0, 0.02], [0.25, 0, 0.02], 0.019, C.alu, 6)]), paintMaterial({ roughness: 0.45, metalness: 0.5 }), 'RescueSledgeShafts'));
  shafts.position.copy(PIVOT);
  group.add(hull, patient, spare, shafts);
  group.matrixAutoUpdate = false;
  return { group, patient, spare, shafts };
}

/** The sledge's shafts towards a point in the sledge's own frame (the patroller's hands); null: lying ahead on the snow */
function aimShafts(akja, local) {
  const v = local ? _v.copy(local).sub(PIVOT) : _v.set(0, -0.26, SHAFT);
  const L = v.length() || 1;
  akja.shafts.rotation.set(-Math.asin(clamp(v.y / L, -1, 1)), Math.atan2(v.x, v.z), 0, 'YXZ');
  akja.shafts.scale.set(1, 1, clamp(L / SHAFT, 0.6, 1.5));
}

// --- The patroller ---------------------------------------------------------------------------------------------------------
// (local frame: +z ahead, +x the left, the skis' soles at y = 0; the look of the `skis` feature's racer: red jacket,
// black trousers, white helmet, with the rescue's rucksack and its white cross)
const HANDS = new THREE.Vector3(0, 0.9, -0.06); // (between the two grips, in the plough figure's frame)
function buildPatroller(plough) {
  const parts = [], low = []; // (low: the skis and the boots, which lie on the snow whatever the body does)
  const stance = plough ? 0.21 : 0.11, turn = plough ? 0.2 : 0;
  for (const s of [1, -1]) {
    // the skis: in the plough their tips together, their tails apart
    low.push(box([(stance - 0.11 * Math.sin(turn)) * s, 0.035, 0.1], [0.085, 0.05, 1.62], C.skis, [0, -turn * s, plough ? 0.12 * s : 0]));
    low.push(box([stance * s, 0.15, 0], [0.12, 0.24, 0.3], C.dark, [0, -turn * s, 0]));
    const knee = plough ? [0.13 * s, 0.55, 0.17] : [0.115 * s, 0.56, 0.12], hip = [0.1 * s, plough ? 0.84 : 0.9, plough ? -0.06 : 0];
    parts.push(tube([stance * s, 0.24, 0.03], knee, 0.062, C.pants), tube(knee, hip, 0.078, C.pants));
    const shoulder = [0.2 * s, plough ? 1.27 : 1.33, plough ? -0.04 : 0.05];
    const elbow = plough ? [0.28 * s, 1.05, -0.12] : [0.26 * s, 1.08, 0.06], hand = plough ? [0.275 * s, HANDS.y + 0.03, HANDS.z] : [0.27 * s, 0.84, 0.14];
    parts.push(tube(shoulder, elbow, 0.053, C.jacket), tube(elbow, hand, 0.047, C.jacket), box(hand, [0.09, 0.1, 0.1], C.dark));
  }
  const waist = plough ? [0, 0.82, -0.06] : [0, 0.86, 0], neck = plough ? [0, 1.32, -0.02] : [0, 1.38, 0.06];
  const torso = tube(waist, neck, 0.185, C.jacket, 10); // (round here; the racer's is flatter)
  parts.push(torso);
  const head = [neck[0], neck[1] + 0.2, neck[2] + 0.05];
  parts.push(ball(head, 0.1, C.skin, [0.92, 1.08, 1]), ball([head[0], head[1] + 0.015, head[2] - 0.01], 0.125, C.white, [0.95, 1, 1.1], true));
  parts.push(box([head[0], head[1] - 0.01, head[2] + 0.105], [0.2, 0.065, 0.03], 0xf07a12), box([head[0], head[1] - 0.01, head[2] + 0.09], [0.215, 0.08, 0.02], C.dark));
  // the rucksack and its cross
  const back = [0, (waist[1] + neck[1]) / 2 + 0.03, waist[2] - 0.2];
  parts.push(box(back, [0.3, 0.42, 0.14], 0xb01a14), box([back[0], back[1], back[2] - 0.075], [0.16, 0.05, 0.012], C.white), box([back[0], back[1], back[2] - 0.075], [0.05, 0.16, 0.012], C.white));
  if (!plough) { // (standing: one piece)
    const mesh = merged(parts.concat(low), paintMaterial(), 'Patroller');
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
  const material = paintMaterial(), body = merged(parts, material, 'Patroller (plough)'), skis = merged(low, material, 'Patroller (skis)');
  body.matrixAutoUpdate = skis.matrixAutoUpdate = false;
  return { body, skis };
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
  s.plough.body.visible = s.plough.skis.visible = tow;
  s.akja.patient.visible = tow;
  s.akja.spare.visible = !tow;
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

const sos = {
  setup(run) {
    const P = run.def.places, height = run.snow.height;
    const s = run.sos = {
      stage: null, tow: null, filter: createTowFilter(), akja: buildAkja(), plough: buildPatroller(true), toast: createToast(run), hud: buildHud(run),
      riders: run.scene.getObjectByName('Skiers & snowboarders')?.userData.riders || null, hitCool: 0, sprayT: 0, patient: null, turned: false
    };
    run.group.add(s.akja.group, s.plough.body, s.plough.skis);
    s.patient = run.props.find((p) => p.def.id === 'patient')?.obj || null;
    // the colleague who brought the sledge, at its stern: skis across the fall line, turned to the casualty's side
    const mate = buildPatroller(false), across = P.down + Math.PI / 2;
    const facing = Math.sin(across) * (P.casualty.x - P.colleague.x) + Math.cos(across) * (P.casualty.z - P.colleague.z) > 0 ? across : across + Math.PI;
    mate.matrix.makeRotationY(facing).setPosition(P.colleague.x, height(P.colleague.x, P.colleague.z) + snowLift(P.colleague.x, P.colleague.z), P.colleague.z);
    run.group.add(mate, buildCrossedSkis(P.skis.x, P.skis.z, P.down));
    // the SOS post at the summit: its sign on the side of the track where the ground is more level, a spare sledge on its end against it
    const st = P.start, lx = Math.cos(st.heading), lz = -Math.sin(st.heading);
    const side = Math.abs(height(st.x + lx * 4, st.z + lz * 4) - height(st.x, st.z)) < Math.abs(height(st.x - lx * 4, st.z - lz * 4) - height(st.x, st.z)) ? 1 : -1;
    const bx = st.x + lx * 3.6 * side + Math.sin(st.heading) * 3, bz = st.z + lz * 3.6 * side + Math.cos(st.heading) * 3;
    run.group.add(buildBoard(bx, bz, st.heading + Math.PI, { w: 1.7, h: 0.85, lift: 1.25, draw: drawSos('Pisten- und Rettungsdienst Jakobshorn') }));
    const spare = buildAkja();
    spare.patient.visible = false;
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
    if (s.patient) s.patient.visible = true;
    aimShafts(s.akja, null);
    const rest = restPose(height, P.sledge.x, P.sledge.z, P.sledge.heading);
    placeAkja(s.akja, P.sledge.x, height(P.sledge.x, P.sledge.z), P.sledge.z, P.sledge.heading, rest.pitch, rest.roll);
    run.workParticles?.clear();
  },

  update(run, ctx, dt, cm, cs) {
    const s = run.sos, sn = run.snow, st = run.state, r = sn.rider;
    s.toast.update(dt);
    run.workParticles?.update(dt, ctx.camera);
    setStage(run, stageOf(run));
    if (s.stage === 'care') {
      // the last third of the care: the casualty lies in the sledge
      const bedded = st.care >= SOS.care.seconds * 0.66;
      if (s.patient) s.patient.visible = !bedded;
      s.akja.patient.visible = bedded;
      s.akja.spare.visible = !bedded;
      // at work: the camera draws back and up, and comes round to the casualty and the sledge (the drag-orbit's yaw,
      // js/cameras.js)
      const [far, high] = st.care > 0.25 ? CAMERA.care : CAMERA.ski, ease = 1 - Math.exp(-dt * 2.5);
      sn.person.chaseDistance += (far - sn.person.chaseDistance) * ease;
      sn.person.chaseHeight += (high - sn.person.chaseHeight) * ease;
      if (st.care > 0.25 && cs && !cs.isDragging) {
        const P = run.def.places, mx = (P.casualty.x + P.sledge.x) / 2, mz = (P.casualty.z + P.sledge.z) / 2;
        const want = Math.atan2(mx - r.x, mz - r.z) - sn.person.heading;
        const d = Math.atan2(Math.sin(want - cs.orbitYawOffset), Math.cos(want - cs.orbitYawOffset));
        cs.orbitYawOffset += d * (1 - Math.exp(-dt * 3));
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
      for (const side of [1, -1]) {
        pb.spawn({ x: r.x + lx * 0.45 * side, y: r.y + 0.15, z: r.z + lz * 0.45 * side, vx: r.vx * 0.35 + lx * side * (1 + k), vy: 0.6 + k, vz: r.vz * 0.35 + lz * side * (1 + k), drag: 2.2, life: 0.55 + k * 0.3, size0: 0.35, size1: 1.2 + k, alpha: 0.5, r: 0.95, g: 0.97, b: 1, kind: 'dust' });
      }
    }
  },

  after(run, ctx, dt) {
    const s = run.sos, sn = run.snow, r = sn.rider, hud = s.hud;
    const tow = s.stage === 'tow' && !!s.tow;
    // the meter: only with the sledge
    if (hud.shown !== tow) { hud.shown = tow; hud.box.style.display = tow ? 'flex' : 'none'; }
    if (!tow || !r) return;
    if (run.phase === 'done') stepTow(s.tow, r, dt, sn.height); // (handed over: the sledge comes to rest behind the patroller)
    sn.figure.visible = false; // (the racer of `skis`: the plough figure stands in between the shafts)
    // the patroller: the skis lie on the slope; the body stands a third of the way with it, braced a little into the turn
    const yaw = r.heading, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const slope = r.airborne ? 0 : (sn.height(r.x + fx * 0.8, r.z + fz * 0.8) - sn.height(r.x, r.z)) / 0.8;
    const lean = Math.tan(clamp(r.lean * 0.5, -0.35, 0.35)), crouch = 1 - s.filter.brake * 0.07;
    _P.set(r.x, r.y + snowLift(r.x, r.z), r.z);
    frame(fx, slope, fz, 0);
    s.plough.skis.matrix.makeBasis(_X, _Y, _Z).setPosition(_P);
    frame(fx, slope * 0.35, fz, lean);
    s.plough.body.matrix.makeBasis(_X, _v.copy(_Y).multiplyScalar(crouch), _Z).setPosition(_P);
    // the hands, in the world: where the shafts end
    const hands = _P.addScaledVector(_Y, HANDS.y * crouch).addScaledVector(_Z, HANDS.z);
    const t = s.tow;
    placeAkja(s.akja, t.x, t.y, t.z, t.heading, t.pitch, t.roll);
    // (into the sledge's frame: its matrix is a rotation and a translation)
    const e = s.akja.group.matrix.elements;
    hands.set(hands.x - e[12], hands.y - e[13], hands.z - e[14]);
    aimShafts(s.akja, _v.set(hands.x * e[0] + hands.y * e[1] + hands.z * e[2], hands.x * e[4] + hands.y * e[5] + hands.z * e[6], hands.x * e[8] + hands.y * e[9] + hands.z * e[10]));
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
