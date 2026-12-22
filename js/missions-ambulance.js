import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { Cast, POSES, bedding, between, ease, fewer, headingTo, ramp, waveElbow, waveTarget } from './mission-people.js';
import { VEHICLES, createToast } from './missions-kit.js';
import { INTERIOR, SEATED, buildInterior, callScreenBuilt, doorLining, litMaterial, openBody, setCallScreen } from './ambulance-interior.js';
import { Sculpt } from './cockpit.js';
import { msg } from './messages.js';
import { inParkingBay } from './ground-markings-area.js';
import { t } from './i18n.js';
import { BODY_SPECS, buildCarGeometry, buildCarSidePatch, buildSteerableWheelGeo, createLoftedCarMaterial } from './actor-models.js';
import { AMBULANCE, BACK_LENGTH, OUT_LENGTH, SCENE, SPITAL_BAY, stepRide, givesWay, midBlock, makeWay, pullSide, pullRoom, carePose, handoverPose, shakeText, crashText } from './missions-data-ambulance.js';

// js/missions-ambulance.js
// The runtime of the ambulance mission (js/missions-data-ambulance.js has its definition and rules; js/missions.js takes
// AMBULANCE_FEATURES into its FEATURES). The player's car is driven through js/missions-work.js workVehicle, which wears
// the vehicle registered here in its VEHICLES:
//   ambulance   the rescue service's box ambulance (a Mercedes Sprinter chassis with a box body, as the Spital Davos and
//               the other rescue services of Graubünden run them): the traffic's lofted body on a spec of its own (the
//               bonnet and the cab with its glass, the box behind it standing higher), sulphur yellow (RAL 1016) with a
//               luminous red band, "AMBULANZ", "144" and the star of life on the box, the two rear doors on their
//               hinges (they swing open: `doors` 0-1), the light bar over the cab, the blue lamps in the grille and at
//               the box's rear corners; inside it the treatment compartment (js/ambulance-interior.js), seen through the
//               open doors, the frosted side windows and from the cab. `blue = true` and they flash in pose(); the car's headlamp spots hang on its
//               lamps for the run. The builder stands alone (a prop parks it: build, set `blue`, call
//               pose(group, null, dt) each frame for the flashing).
//   ambulance   (the feature) K switches the blue light and the siren (as the patrol car's, js/missions.js policeCar);
//               with them on the traffic ahead pulls over to the kerb and crawls (js/traffic.js v.aside and v.slow:
//               they steer and brake themselves; on a street of two lanes one way to either side, a lane for the ambulance between); the ride's rules each frame (stepRide) with their toasts; the scene at the Eisstadion (the
//               patient, two bystanders), the two paramedics with the stretcher, the nurse at the Spital's doors: the
//               people of js/mission-people.js, walking by their rigs' gait (carePose, handoverPose: when, scene(): how).
// Everything is built for the run and goes with its group (js/missions.js disposes it).

const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08, ...o });
const boxAt = (w, h, l, hex, x, y, z, rx = 0, ry = 0, rz = 0) => painted(new THREE.BoxGeometry(w, h, l), hex).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const cylAt = (r, h, seg, hex, x, y, z, rx = 0, rz = 0) => painted(new THREE.CylinderGeometry(r, r, h, seg), hex).rotateX(rx).rotateZ(rz).translate(x, y, z);
const wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const _f = new THREE.Vector3(), _m = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const HALF_TURN = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI), QUARTER_TURN = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2);
const live = (run) => run.phase === 'ready' || run.phase === 'running';

// =====================================================================================================================
// The ambulance
const YELLOW = 0xefe41c, RED = 0xe2351c, BLUE = 0x1552a8, DARK = 0x1b1d20, WHITE = 0xf2f2ee;
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
// The box behind the cab: from BOX_Z back to the tail, BOX_TOP high
const BOX_Z = 0.82, BOX_TOP = 2.72, Z_FRONT = 2.9, Z_REAR = -3.1;
const SPEC = {
  ...BODY_SPECS.truck,
  name: 'ambulance',
  zFront: Z_FRONT, zRear: Z_REAR,
  wheelRadius: 0.36, wheelZ: 1.82, wheelX: 0.9,
  archGap: 0.075, archFlare: 0.015, tuck: 0.05, lowerRound: 2.6, upperRound: 6,
  halfWidth: [[Z_FRONT, 0.9], [2.3, 0.97], [1.05, 0.99], [BOX_Z, 1.07], [Z_REAR, 1.07]],
  sill: [[Z_FRONT, 0.44], [1.3, 0.4], [BOX_Z, 0.42], [Z_REAR, 0.42]],
  shoulder: [[Z_FRONT, 0.84], [1.05, 0.98], [BOX_Z, 1.5], [Z_REAR, 1.5]],
  edge: [[2.8, 1.0], [2.45, 1.14], [2.1, 1.23], [1.02, 1.3], [BOX_Z, BOX_TOP - 0.04], [0, BOX_TOP], [Z_REAR, BOX_TOP]],
  crown: [[2.8, 0.03], [2.1, 0.02], [1.02, 0.008], [BOX_Z, 0.012], [Z_REAR, 0.012]],
  tumble: [[Z_FRONT, 0.07], [1.05, 0.05], [BOX_Z, 0.012], [Z_REAR, 0.012]],
  nose: { halfWidth: [0.26, 0.78, 3], edge: [0.12, 0.94, 3], crown: [0.12, 0.01, 2], sill: [0.12, 0.47, 2], shoulder: [0.18, 0.8, 2.4] },
  tail: { halfWidth: [0.06, 1.05, 2.6], edge: [0.03, BOX_TOP - 0.02, 4], crown: [0.03, 0, 2], sill: [0.06, 0.44, 2], shoulder: [0.06, 1.5, 2.4] },
  cabin: {
    ...BODY_SPECS.truck.cabin,
    cowl: 2.2, roofFront: 1.7, roofRear: 1.0, deck: 0.9,
    roofY: [[1.7, 2.28], [1.0, 2.32]],
    rail: [0.86, 0.86], inset: 0.03, bulge: 0.006, roofRound: 5, pillars: []
  },
  doors: [2.0, 1.04], handles: [1.22],
  headlight: [0.68, 0.9, 0.2, 0.075], taillight: [0.955, 1.05, 0.055, 0.2],
  grille: [0.86, 0.38, 0.11], intake: [0.54, 0.5, 0.05], plates: [0.56, 0.6], bumperLine: [0.92, 0.7],
  bumpers: [[0.5, 0.06], [0.5, 0.05]],
  chrome: false, cladding: 0.5, rails: false, sign: false, rearWiper: false
};
// (the car's headlamp spots hang here for the run: js/missions-work.js workVehicle, js/vehicle-lights.js)
const LAMPS = { headlight: [SPEC.headlight[0], SPEC.headlight[1]], zFront: Z_FRONT };
// The livery on the box's sides: from the box's front edge to the tail, from the skirt to under the roof's edge
const SIDE = { z0: Z_REAR + 0.05, z1: BOX_Z - 0.04, y0: 0.55, y1: 2.6 };
const BAND = [0.8, 1.14]; // the luminous red band's height on the body, cab and box
const DOOR = { w: 0.78, y0: 0.72, y1: 2.52, hinge: 0.8 }; // a rear door's leaf

/** A canvas as a decal texture */
function decalTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A lamp's glare: a soft round spot */
function glareTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return decalTexture(c);
}

/** The star of life: three bars crossed, blue with a white edge, the staff in its middle; centre (cx, cy), `r` its half height */
function starOfLife(x, cx, cy, r) {
  x.save();
  x.translate(cx, cy);
  for (const [w, col] of [[0.4, '#ffffff'], [0.31, css(BLUE)]]) {
    x.fillStyle = col;
    for (let i = 0; i < 3; i++) { x.save(); x.rotate((i * Math.PI) / 3); x.fillRect(-r * w, -r * (col === '#ffffff' ? 1 : 0.94), 2 * r * w, 2 * r * (col === '#ffffff' ? 1 : 0.94)); x.restore(); }
  }
  x.strokeStyle = '#ffffff'; x.lineCap = 'round';
  x.lineWidth = r * 0.11; x.beginPath(); x.moveTo(0, -r * 0.62); x.lineTo(0, r * 0.66); x.stroke();
  x.lineWidth = r * 0.075; x.beginPath();
  for (let i = 0; i <= 24; i++) { const t = i / 24, yy = -r * 0.5 + t * r * 1.05, xx = Math.sin(t * Math.PI * 3) * r * 0.2 * (1 - t * 0.4); if (i) x.lineTo(xx, yy); else x.moveTo(xx, yy); }
  x.stroke();
  x.restore();
}

/** A pane of dark glass with a streak of sky on it */
function glassPane(x, px, py, w, h, r) {
  x.fillStyle = '#10161d';
  x.beginPath(); x.roundRect(px, py, w, h, r); x.fill();
  const g = x.createLinearGradient(px, py, px + w, py + h);
  g.addColorStop(0, 'rgba(150,180,205,0.5)'); g.addColorStop(0.45, 'rgba(60,80,100,0.12)'); g.addColorStop(1, 'rgba(20,30,40,0)');
  x.fillStyle = g;
  x.beginPath(); x.roundRect(px, py, w, h, r); x.fill();
  x.strokeStyle = '#0a0c0e'; x.lineWidth = Math.max(2, r * 0.5);
  x.beginPath(); x.roundRect(px, py, w, h, r); x.stroke();
}

/**
 * A side of the box. `frontLeft`: the vehicle's front is at the canvas's left (its left side, +x; js/actor-models.js
 * buildCarSidePatch lays u from the front on that side and from the back on the other). `door`: the side door's seams
 * and its window (the kerb side); the other side has the box's window alone.
 */
function sideTexture(frontLeft, door) {
  const Lm = SIDE.z1 - SIDE.z0, Hm = SIDE.y1 - SIDE.y0, S = 1024 / Lm;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(Hm * S);
  const x = c.getContext('2d');
  const X = (m) => (frontLeft ? m : Lm - m) * S; // m behind the box's front edge
  const Y = (y) => (SIDE.y1 - y) * S; // m over the ground
  // the luminous red band with its blue pin lines, along the whole box at the cab's band height
  x.fillStyle = css(RED); x.fillRect(0, Y(BAND[1]), c.width, (BAND[1] - BAND[0]) * S);
  x.fillStyle = css(BLUE);
  x.fillRect(0, Y(BAND[1] + 0.07), c.width, 0.035 * S); x.fillRect(0, Y(BAND[0] - 0.035), c.width, 0.035 * S);
  // the band sweeps up to the roof at the tail: a wedge of red, a wedge of blue before it
  const wedge = (m0, m1, col) => {
    x.fillStyle = col;
    x.beginPath(); x.moveTo(X(m0), Y(BAND[1])); x.lineTo(X(m0 + 0.95), Y(SIDE.y1)); x.lineTo(X(m1 + 0.95), Y(SIDE.y1)); x.lineTo(X(m1), Y(BAND[1])); x.closePath(); x.fill();
  };
  wedge(Lm - 1.05, Lm - 0.55, css(RED));
  wedge(Lm - 1.2, Lm - 1.11, css(BLUE));
  // the window in the box, the kerb side's door round it
  const wx = 0.28, ww = 0.82, wy1 = 2.3, wy0 = 1.72;
  if (door) {
    x.strokeStyle = 'rgba(40,44,30,0.75)'; x.lineWidth = 4;
    x.strokeRect(Math.min(X(0.14), X(1.22)), Y(2.5), 1.08 * S, (2.5 - 0.6) * S);
    x.fillStyle = '#2a2d31'; x.fillRect(Math.min(X(1.04), X(1.16)), Y(1.36), 0.12 * S, 0.04 * S); // its handle
  }
  // (a hole with a rubber round it: the body is open here, the frosted pane is js/ambulance-interior.js's)
  const px = Math.min(X(wx), X(wx + ww)), py = Y(wy1), pw = ww * S, ph = (wy1 - wy0) * S, e = 0.012 * S;
  x.fillStyle = '#0d1013'; x.beginPath(); x.roundRect(px - 2 * e, py - 2 * e, pw + 4 * e, ph + 4 * e, 0.05 * S); x.fill();
  x.save(); x.beginPath(); x.roundRect(px, py, pw, ph, 0.04 * S); x.clip(); x.clearRect(px, py, pw, ph); x.restore();
  // AMBULANZ over the band's length, the star of life, 144, the service's name
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = css(BLUE);
  x.font = `900 ${Math.round(0.31 * S)}px system-ui, "Helvetica Neue", Arial, sans-serif`;
  x.fillText('AMBULANZ', X(2.2), Y(2.03));
  starOfLife(x, X(0.69), Y(1.36), 0.19 * S);
  x.fillStyle = css(RED);
  x.font = `900 ${Math.round(0.42 * S)}px system-ui, "Helvetica Neue", Arial, sans-serif`;
  x.fillText('144', X(1.52), Y(1.5));
  x.fillStyle = '#20242a';
  x.font = `700 ${Math.round(0.105 * S)}px system-ui, "Helvetica Neue", Arial, sans-serif`;
  x.fillText('Rettungsdienst', X(2.4), Y(1.6));
  x.fillText('Spital Davos', X(2.4), Y(1.46));
  return decalTexture(c);
}

/** A rear door's leaf from behind: the window, the red and yellow warning chevrons below, the handle at its inner edge.
 *  `left`: the leaf on the viewer's left (its handle on the right) */
function doorTexture(left) {
  const S = 256 / DOOR.w, Hm = DOOR.y1 - DOOR.y0;
  const c = document.createElement('canvas');
  c.width = 256; c.height = Math.round(Hm * S);
  const x = c.getContext('2d');
  x.fillStyle = css(YELLOW); x.fillRect(0, 0, c.width, c.height);
  // the chevrons: stripes rising towards the middle of the vehicle, over the lower 0.7 m
  const h = 0.7 * S, top = c.height - h, step = 0.2 * S;
  x.save();
  x.beginPath(); x.rect(0, top, c.width, h); x.clip();
  x.fillStyle = css(RED);
  for (let i = -8; i < 12; i++) {
    const a = i * step * 2;
    x.beginPath();
    if (left) { x.moveTo(a, c.height); x.lineTo(a + step, c.height); x.lineTo(a + step + h, top); x.lineTo(a + h, top); }
    else { x.moveTo(a, top); x.lineTo(a + step, top); x.lineTo(a + step + h, c.height); x.lineTo(a + h, c.height); }
    x.closePath(); x.fill();
  }
  x.restore();
  glassPane(x, 0.1 * S, 0.14 * S, (DOOR.w - 0.2) * S, 0.62 * S, 0.04 * S);
  x.fillStyle = '#2a2d31';
  x.fillRect(left ? c.width - 0.1 * S : 0.04 * S, c.height * 0.52, 0.06 * S, 0.2 * S);
  x.strokeStyle = 'rgba(40,44,30,0.8)'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, c.width - 3, c.height - 3);
  return decalTexture(c);
}

/** What stands on the body: the light bar's housing, the fairing over the cab, the mirrors, the rear step, the lamps' bezels */
function ambulanceFittings() {
  const p = [];
  // the fairing over the cab's roof: the box's front leaning forward over it, the light bar's housing in its face
  p.push(boxAt(1.9, 0.34, 0.5, YELLOW, 0, BOX_TOP - 0.2, BOX_Z + 0.2, 0.5));
  p.push(boxAt(1.62, 0.15, 0.2, DARK, 0, BOX_TOP - 0.2, BOX_Z + 0.52, 0.5));
  // the van's mirrors on their arms
  for (const sx of [-1, 1]) {
    p.push(boxAt(0.22, 0.035, 0.035, DARK, sx * 1.07, 1.52, 1.98), boxAt(0.2, 0.38, 0.09, DARK, sx * 1.22, 1.52, 1.98, 0, sx * 0.2));
    // (their glass, a wide-angle pane under the large one)
    for (const [y, h] of [[1.57, 0.23], [1.39, 0.08]]) p.push(boxAt(0.17, h, 0.006, 0x4d5b66, sx * 1.211, y, 1.933, 0, sx * 0.2));
  }
  // the rear step under the doors, the bezels of the rear corner lamps, the roof's hatch and aerial
  p.push(boxAt(1.9, 0.07, 0.26, 0x2a2d31, 0, 0.44, Z_REAR - 0.1));
  for (const sx of [-1, 1]) p.push(boxAt(0.2, 0.13, 0.06, DARK, sx * 0.86, BOX_TOP - 0.12, Z_REAR - 0.02));
  p.push(boxAt(0.7, 0.05, 0.7, WHITE, 0, BOX_TOP + 0.03, -1.2), cylAt(0.012, 0.7, 6, DARK, 0.6, BOX_TOP + 0.35, -2.4));
  // the box's marker lamps along its top edge (amber) and the scene lamps on its sides
  for (const sx of [-1, 1]) for (const z of [0.3, -1.1, -2.6]) p.push(boxAt(0.03, 0.05, 0.14, z === -1.1 ? WHITE : 0xff9a1f, sx * 1.075, BOX_TOP - 0.1, z));
  return mergeGeometries(p);
}

function buildAmbulance() {
  const g = new THREE.Group();
  g.name = 'Ambulance';
  const bodyMat = createLoftedCarMaterial(SPEC, YELLOW);
  bodyMat.userData.shared = true; // (cached by js/actor-models.js: not the run's to dispose)
  const body = new THREE.Mesh(openBody(buildCarGeometry(SPEC, false)), bodyMat);
  body.castShadow = true;
  g.add(body);
  const fitMat = vertexMat();
  const fittings = new THREE.Mesh(ambulanceFittings(), fitMat);
  fittings.castShadow = true;
  g.add(fittings);
  // the livery: the box's two sides (the kerb side, −x, with the side door), the band on the cab's doors and the bonnet
  // (both faces: js/actor-models.js buildCarSidePatch winds the −x side's patch inwards)
  const decal = (map) => new THREE.MeshStandardNodeMaterial({ map, transparent: true, alphaTest: 0.04, roughness: 0.38, metalness: 0.05, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const side of [1, -1]) {
    g.add(new THREE.Mesh(buildCarSidePatch(SPEC, side, SIDE.z0, SIDE.z1, SIDE.y0, SIDE.y1, 0.006, 4, 6), decal(sideTexture(side > 0, side < 0))));
  }
  const bandMat = new THREE.MeshStandardNodeMaterial({ color: RED, roughness: 0.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const side of [1, -1]) g.add(new THREE.Mesh(buildCarSidePatch(SPEC, side, 1.06, 2.42, BAND[0], BAND[1], 0.006, 10, 3), bandMat));
  // the rear: the compartment behind the doors, the two leaves on their hinges
  const inside = buildInterior(Sculpt), leafMat = litMaterial({}, 0.0205);
  g.add(inside.group);
  const tubeAt = (a, b, r, hex) => { _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = _v.length(); return painted(new THREE.CylinderGeometry(r, r, l, 7), hex).applyQuaternion(_q.setFromUnitVectors(UP, _v.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
  const leaves = [1, -1].map((side) => {
    // (hinged at the box's corner post, the leaf reaching in to the middle; from behind the +x leaf is on the left)
    const hinge = new THREE.Group();
    hinge.position.set(side * DOOR.hinge, (DOOR.y0 + DOOR.y1) / 2, Z_REAR - 0.03);
    const height = DOOR.y1 - DOOR.y0;
    const slab = new THREE.Mesh(mergeGeometries([boxAt(DOOR.w, height, 0.04, YELLOW, -side * DOOR.w / 2, 0, 0), ...doorLining(side, DOOR.w, height, { box: boxAt, tube: tubeAt })]), leafMat.material);
    slab.castShadow = true;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.y1 - DOOR.y0).rotateY(Math.PI).translate(-side * DOOR.w / 2, 0, -0.022),
      new THREE.MeshStandardNodeMaterial({ map: doorTexture(side > 0), roughness: 0.4, metalness: 0.05 }));
    hinge.add(slab, face);
    g.add(hinge);
    return { hinge, side };
  });
  // the blue lamps: the light bar's two halves, the grille's flashers, the rear corners; one half flashes after the other
  const lensMats = [0, 1].map(() => new THREE.MeshStandardNodeMaterial({ color: 0x0f3c9a, emissive: 0x2a6cff, emissiveIntensity: 0, roughness: 0.2, metalness: 0.1 }));
  const lens = (i, geo) => { const m = new THREE.Mesh(geo, lensMats[i]); g.add(m); return m; };
  [1, -1].forEach((sx, i) => {
    lens(i, new THREE.BoxGeometry(0.66, 0.11, 0.1).rotateX(0.5).translate(sx * 0.42, BOX_TOP - 0.17, BOX_Z + 0.61));
    lens(i, new THREE.BoxGeometry(0.14, 0.06, 0.03).translate(sx * 0.3, 0.86, Z_FRONT - 0.005));
    lens(1 - i, new THREE.BoxGeometry(0.16, 0.09, 0.04).translate(sx * 0.86, BOX_TOP - 0.12, Z_REAR - 0.05));
    lens(i, new THREE.BoxGeometry(0.03, 0.08, 0.18).translate(sx * 1.085, BOX_TOP - 0.3, -0.4));
  });
  // their glare: an additive sprite over each lamp, lit with its half
  const glareMap = glareTexture();
  const glareMats = [0, 1].map(() => new THREE.SpriteNodeMaterial({ map: glareMap, color: 0x3d7dff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const glares = [];
  const glare = (i, x, y, z, size) => {
    const sp = new THREE.Sprite(glareMats[i]);
    sp.position.set(x, y, z); sp.scale.set(size, size, 1);
    sp.renderOrder = 999; sp.visible = false;
    g.add(sp); glares.push(sp);
  };
  [1, -1].forEach((sx, i) => {
    glare(i, sx * 0.42, BOX_TOP - 0.1, BOX_Z + 0.7, 1.9);
    glare(i, sx * 0.3, 0.86, Z_FRONT + 0.05, 0.8);
    glare(1 - i, sx * 0.86, BOX_TOP - 0.1, Z_REAR - 0.1, 1.5);
  });
  // the wheels: the traffic's, scaled to the van (YXZ: the spin about the axle, then the steer)
  const wheelMat = createLoftedCarMaterial(BODY_SPECS.sedan, 0x30343a);
  wheelMat.userData.shared = true;
  const R = SPEC.wheelRadius, scale = R / BODY_SPECS.sedan.wheelRadius, wheels = [];
  for (const side of [-1, 1]) {
    const geo = buildSteerableWheelGeo(BODY_SPECS.sedan, side);
    for (const z of [SPEC.wheelZ, -SPEC.wheelZ]) {
      const w = new THREE.Mesh(geo, wheelMat);
      w.scale.setScalar(scale);
      w.rotation.order = 'YXZ';
      w.position.set(side * SPEC.wheelX, R, z);
      w.castShadow = true;
      g.add(w);
      wheels.push({ mesh: w, r: R, front: z > 0 });
    }
  }
  let t = 0, shown = -1;
  return {
    group: g, wheels, lightSpec: LAMPS,
    blue: false, // the blue lamps flash
    doors: 0, // the rear doors: 0 shut, 1 open
    inside, leafGlow: leafMat.glow, // the compartment: ambulance.scene() lights it and says what the camera sees of it
    rear: -Z_REAR, // m from the origin back to the rear doors
    // (a box on a van's chassis: quick away, a tall body that leans on its tyres in a bend; lifting off the pedal the
    // diesel holds it back: the gentle brake of the ride with a patient, js/missions-data-ambulance.js)
    drive: { speed: 28, reverseSpeed: 7, acceleration: 3.9, powerSpeed: 12, rolling: 0.2, drag: 0.0013, coast: 1.8, brake: 6, wheelbase: 2 * SPEC.wheelZ, grip: 8.5, cornering: 6.5 },
    dims: { halfW: 1.07, halfL: 3.05, top: 2.9, mass: 3800 }, chase: [9.8, 3.1], label: 'Ambulance',
    /** Each frame: the player car's brake and indicator lamps on the body, the blue lamps' double flash, the doors */
    pose(group, car, dt = 0) {
      const s = car?.carState?.value, lit = bodyMat.userData.carState?.value;
      if (s && lit) lit.copy(s);
      t += dt;
      if (this.blue) {
        // (two short flashes of one half, then two of the other, three rounds in two seconds)
        const p = (t * 1.5) % 1, on = (a) => { const q = (p - a + 1) % 1; return q < 0.12 || (q > 0.2 && q < 0.32); };
        [0, 1].forEach((i) => { const lit = on(i * 0.5); lensMats[i].emissiveIntensity = lit ? 8 : 0.3; glareMats[i].opacity = lit ? 0.85 : 0; });
      } else if (lensMats[0].emissiveIntensity !== 0) lensMats[0].emissiveIntensity = lensMats[1].emissiveIntensity = 0;
      if (glares[0].visible !== this.blue) for (const sp of glares) sp.visible = this.blue;
      if (this.doors !== shown) {
        shown = this.doors;
        for (const l of leaves) l.hinge.rotation.y = -l.side * 1.85 * shown;
        group.updateMatrixWorld(true);
      }
    }
  };
}
VEHICLES.ambulance = buildAmbulance;

// =====================================================================================================================
// The stretcher
// (local frame, js/mission-people.js's of someone lying: the feet at +z, the head at -z, the patient's pelvis over PELVIS)
const BED = 0.86, PELVIS = -0.06, GRIP = { x: 0.21, y: 0.95, z: 1.1 }, TILT = 0.34;
const VIEW = { care: [14.5, 3.4], hand: [13.5, 2.9] }; // (the chase camera's distance and height at the scene and the Spital)
// (aboard: its legs folded to FOLD of their length, the frame RISE over where it stands with them down; on the way out it
// rolls on the box's rails until the head end's wheels are past the sill, DECK m on, the feet's come down before that)
const FOLD = 0.42, RISE = INTERIOR.deck.top - (BED - 0.1) * (1 - FOLD), DECK = 1.9, SLIDE = 2.45;
const raised = (z) => Math.max(0, -0.1 - z) * Math.tan(TILT); // (the head end's back rest over the mattress)
/** The stretcher: the frame with its grips, the mattress, the raised head end; the folding legs on their wheels; the
 *  blanket with its straps: { group, legs, cover, straps, set(slide, cover) } */
function buildStretcher() {
  const { material, glow } = litMaterial({ roughness: 0.5, metalness: 0.15 }), { material: cloth, glow: clothGlow } = litMaterial({ roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
  const mesh = (parts, mat) => { const m = new THREE.Mesh(mergeGeometries(parts), mat); for (const g of parts) g.dispose(); m.castShadow = m.receiveShadow = true; return m; };
  const rail = (y, x, z0, z1, r, hex) => cylAt(r, z1 - z0, 8, hex, x, y, (z0 + z1) / 2, Math.PI / 2);
  const top = [boxAt(0.5, 0.025, 1.8, 0x5d646b, 0, BED - 0.085, 0.02), boxAt(0.56, 0.07, 1.16, 0x23272d, 0, BED - 0.035, 0.42)];
  const back = 0.82, zb = PELVIS - 0.1; // (the back rest, hinged behind the hips)
  top.push(painted(new THREE.BoxGeometry(0.56, 0.07, back), 0x23272d).translate(0, -0.035, -back / 2).rotateX(TILT).translate(0, BED, zb));
  top.push(painted(new THREE.BoxGeometry(0.38, 0.07, 0.26), WHITE).translate(0, 0.035, -back + 0.16).rotateX(TILT).translate(0, BED, zb));
  for (const sx of [-1, 1]) {
    top.push(rail(BED - 0.06, sx * 0.29, -1.0, 1.0, 0.017, 0xd9dde1), rail(BED + 0.11, sx * 0.31, 0.0, 0.62, 0.011, 0xe0a81c));
    for (const z of [0.02, 0.6]) top.push(cylAt(0.009, 0.17, 6, 0xe0a81c, sx * 0.31, BED + 0.025, z));
    for (const sz of [-1, 1]) top.push(cylAt(0.013, 0.17, 6, 0xd9dde1, sx * GRIP.x, BED + 0.01, sz * 1.04, sz * 0.55), rail(GRIP.y, sx * GRIP.x, sz > 0 ? 1.06 : -1.18, sz > 0 ? 1.18 : -1.06, 0.017, 0x1b1d20));
  }
  for (const sz of [-1, 1]) top.push(cylAt(0.013, 0.6, 6, 0xd9dde1, 0, BED - 0.06, sz * 1.0, 0, Math.PI / 2));
  // the legs, a pair at either end (scaled up under the frame as they fold), and what rolls under them
  const H = BED - 0.1, ends = [1, -1].map((sz) => {
    const legs = [], feet = [cylAt(0.012, 0.46, 6, 0xaab1b8, 0, 0.09, sz * 0.72, 0, Math.PI / 2)];
    for (const sx of [-1, 1]) {
      legs.push(cylAt(0.014, Math.hypot(H - 0.1, 0.72), 6, 0xaab1b8, sx * 0.23, -(H - 0.1) / 2, sz * 0.36, sz * -Math.atan2(0.72, H - 0.1)));
      feet.push(cylAt(0.075, 0.035, 14, DARK, sx * 0.24, 0.075, sz * 0.72, 0, Math.PI / 2), cylAt(0.03, 0.045, 8, 0xc8ccd0, sx * 0.24, 0.075, sz * 0.72, 0, Math.PI / 2));
    }
    const end = { legs: mesh(legs, material), feet: mesh(feet, material) };
    end.legs.position.y = H;
    return end;
  });
  const group = new THREE.Group(), b = bedding({ half: 0.28, bed: raised, hang: 0.13, straps: [-0.1, 0.3, 0.7] });
  group.name = 'Stretcher';
  const cover = new THREE.Mesh(b.blanket, cloth), straps = new THREE.Mesh(b.straps, cloth);
  cover.castShadow = cover.receiveShadow = true;
  group.add(mesh(top, material), ...ends.flatMap((e) => [e.legs, e.feet]), cover, straps);
  return {
    group,
    glow: (v) => { glow.value = clothGlow.value = v; }, // (the compartment's light on it)
    /** `s` m out of the box, the frame `over` m higher than with its legs on the ground: the legs folded or down, the
     *  feet's pair first; the blanket drawn up from the feet (0-1), then the straps */
    set(s, over, up) {
      ends.forEach((e, i) => {
        const k = i ? ramp(s, DECK - 0.05, SLIDE - 0.1) : ramp(s, 0.75, 1.3), long = H * FOLD + (H + over - H * FOLD) * ease(k);
        e.legs.scale.y = long / H;
        e.feet.position.y = H - long;
      });
      cover.visible = up > 0.02; straps.visible = up > 0.98;
      const k = Math.max(0.05, ease(up));
      cover.scale.z = k;
      cover.position.set(0, BED, PELVIS + b.foot * (1 - k));
      straps.position.set(0, BED, PELVIS);
    }
  };
}

/** The share of a way covered at the share `u` of its time: speeding up over the first sixth, slowing down over the last */
const underWay = (u, r = 0.16) => (u < r ? u * u : u > 1 - r ? 2 * r * (1 - r) - (1 - u) ** 2 : 2 * r * u - r * r) / (2 * r * (1 - r));
/** A way over the ground through `points`, its corners rounded: { length, at(s) → { x, z, yaw } } */
function smoothWay(points, round = 0.7) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  const length = cum[cum.length - 1];
  const raw = (s) => {
    let i = 1;
    while (i < points.length - 1 && cum[i] < s) i++;
    const k = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = points[i - 1], b = points[i]; // (beyond the ends: straight on)
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  };
  return { length, at(s) { const a = raw(s - round), b = raw(s + round), m = raw(s), c = raw(s - 1.8 * round), d = raw(s + 1.8 * round); return { x: (a.x + b.x + 2 * m.x) / 4, z: (a.z + b.z + 2 * m.z) / 4, yaw: Math.atan2(d.x - c.x, d.z - c.z) }; } };
}

// =====================================================================================================================
// The feature
const ambulance = {
  setup(run) {
    // the ground as drawn: the car park's asphalt lies over the terrain (js/parking.js), the Spital's forecourt is the
    // terrain itself, with a threshold slab before the doors (js/spital.js)
    const D = SPITAL_BAY.door, out = SPITAL_BAY.out;
    const ground = (_, x, z) => {
      if (Math.hypot(x - D.x, z - D.z) > 60) return groundHeight(x, z) + 0.09;
      const dx = x - D.x, dz = z - D.z, o = dx * out.x + dz * out.z, side = Math.abs(dx * out.z - dz * out.x);
      return groundHeight(D.x + out.x * Math.max(0.6, o) + (dx - out.x * o), D.z + out.z * Math.max(0.6, o) + (dz - out.z * o)) + (side < 1.65 && o < 1.32 ? 0.05 : 0.01);
    };
    // the people (js/mission-people.js): the two paramedics, the patient, who waves the ambulance in and who kneels by
    // the patient, the nurse at the Spital's doors (on a phone three figures wear it all)
    const cast = new Cast(run, 6), few = fewer();
    const crew = [cast.add({ model: 'm02', outfit: 'medic', seed: 0.21, tall: 1.02 }), cast.add({ model: 'f04', outfit: 'medic', seed: 0.67, female: true })];
    const patient = cast.add({ model: 'm04', outfit: 'fan', seed: 0.4 });
    const waver = cast.add(few ? { model: 'm02', outfit: 'greenJacket', seed: 0.83 } : { model: 'f02', outfit: 'own', seed: 0.83, female: true });
    const friend = cast.add({ model: few ? 'f04' : 'f01', outfit: 'fanScarf', seed: 0.52, female: true, tall: 0.98 });
    const nurse = cast.add({ model: few ? 'f04' : 'f01', outfit: 'nurse', seed: 0.11, female: true });
    const stretcher = buildStretcher();
    // the rescue rucksack, set down beside the patient
    const bag = new THREE.Mesh(mergeGeometries([painted(new THREE.CapsuleGeometry(0.15, 0.2, 4, 10).scale(1, 1, 0.62).rotateX(Math.PI / 2), 0xc4161c), boxAt(0.12, 0.012, 0.036, WHITE, 0, 0.093, 0), boxAt(0.036, 0.012, 0.12, WHITE, 0, 0.093, 0)]), vertexMat({ roughness: 0.8 }));
    bag.castShadow = true;
    run.group.add(stretcher.group, bag);
    run.amb = { ground, cast, crew, patient, waver, friend, nurse, stretcher, bag, few, toast: createToast(run), way: null, lossShown: 0, t: 0, turned: false };
    run.blueLight = false;
    // K as an action of the register (js/actions.js): the touch button, the gamepad, the key bar; the key itself stays
    // with key() below
    run.actions([
      { id: 'blue', kind: 'toggle', label: 'Blue light', icon: 'i-beacon', keys: ['KeyK'], keyboard: false, pad: 'right', state: () => !!run.blueLight, run: () => ambulance.key(run, { code: 'KeyK', repeat: false }) }
    ]);
  },
  reset(run) {
    const w = run.amb, v = run.vehicle;
    run.blueLight = false;
    run.audio.siren(false);
    if (v) { v.blue = false; v.doors = 0; }
    w.stretcher.group.visible = w.bag.visible = false;
    w.way = null; w.lossShown = 0; w.placed = false;
    if (w.turned) ambulance.camera(run);
    w.toast.hide();
    ambulance.releaseTraffic(run);
  },
  teardown(run) {
    run.audio.siren(false);
    ambulance.releaseTraffic(run);
    if (run.amb?.turned) run.hooks.cameraSystem.orbitYawOffset = 0; // (the distance: js/missions-work.js workVehicle puts back the car's own)
  },
  key(run, e) {
    if (e.code === 'KeyK' && !e.repeat && run.phase !== 'intro') {
      run.blueLight = !run.blueLight;
      run.audio.siren(run.blueLight);
    }
  },
  update(run, ctx, dt, cm) {
    const w = run.amb, st = run.state, v = run.vehicle, car = cm.entities.car;
    const driving = live(run) && ctx.mode === 'car';
    st.blue = !!run.blueLight;
    v.blue = st.blue;
    if (!driving) run.audio.siren(false);
    else if (run.blueLight) run.audio.siren(true);
    // the ride: what the patient feels, the collisions
    if (driving && run.phase === 'running') {
      const h = car.heading, sp = car.speed || 0;
      const ev = stepRide(st, { vx: Math.sin(h) * sp + (car.vx || 0), vz: Math.cos(h) * sp + (car.vz || 0), heading: h }, dt);
      if (ev.kind === 'crash') {
        w.toast.show(st.loaded ? shakeText('crash', ev.loss) : crashText(), '#ff8f80', 2);
        run.audio?.thump?.(0.6);
        w.lossShown = 0;
      } else if (ev.loss > 0) {
        w.lossShown += ev.loss;
        if (w.lossShown >= 1) w.toast.show(shakeText(ev.kind, w.lossShown), '#ffd84a', 1.2);
      } else if (st.rough <= 0) w.lossShown = 0;
    } else st.ride.has = false;
    // (also while the ambulance stands: what has pulled over would otherwise ease back into its way)
    ambulance.traffic(run, car, dt, driving && run.blueLight);
    w.toast.update(dt);
    if (car.cockpitShown && callScreenBuilt() && (w.callT = (w.callT || 0) - dt) <= 0) { w.callT = 0.4; ambulance.call(run, car); }
  },
  /** The call on the screen in the cab (js/ambulance-interior.js): where to, how far, how much of the way is driven */
  call(run, car) {
    const st = run.state, back = st.loaded || st.delivered, to = back ? SPITAL_BAY : SCENE.stop;
    const d = Math.hypot(car.position.x - to.x, car.position.z - to.z), route = back ? BACK_LENGTH : OUT_LENGTH;
    const far = d > 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`;
    setCallScreen({
      head: t(back ? msg('Patient aboard', 'Patient an Bord') : msg('Collapse', 'Kollaps')), urgent: !!run.blueLight,
      line: t(back ? msg('Emergency entrance', 'Notfalleingang') : msg('Car park, east side', 'Parkplatz Ostseite')),
      place: back ? 'Spital Davos' : 'Eisstadion', distance: far, share: (back ? st.backS : st.outS) / route
    });
  },
  // (the people also before the start and after the end: they breathe on, the nurse takes over)
  after(run, ctx, dt, cm, cs) { ambulance.scene(run, ctx, dt, cm.entities.car, cs); },
  /** With the siren on, what drives ahead on the ambulance's street pulls over to the kerb and crawls; behind it, it
   *  drives on. The traffic steers and brakes itself (js/traffic.js v.aside, v.slow): here only who, where to, how slow */
  traffic(run, car, dt, on) {
    const tr = run.hooks.traffic;
    if (!tr) return;
    const amb = { x: car.position.x, z: car.position.z, heading: car.heading }, Y = AMBULANCE.yield;
    for (const list of [tr.cars, tr.buses, tr.bikes]) {
      for (const veh of list || []) {
        if (!veh.edge || veh.parked || veh.held) { if (veh._ambT) ambulance.release(veh); continue; }
        const near = on && Math.abs(veh.x - amb.x) < 90 && Math.abs(veh.z - amb.z) < 90;
        if (near && givesWay(amb, veh)) veh._ambT = Y.hold;
        else if (veh._ambT > 0) veh._ambT = near ? veh._ambT - dt : 0; // (the siren off, far away: back at once)
        if (!(veh._ambT > 0)) { if (veh._ambT !== undefined) ambulance.release(veh); continue; }
        // (on a junction it drives on by the junction's rules: straight across it stays over as it is, in a turn it
        // goes back to the middle of its way, or it would cut the corner)
        veh.slow = veh.conn ? Infinity : makeWay(midBlock(veh.s, veh.edge.len));
        if (veh.bus) { veh.aside = 0; continue; } // (a bus slows down in its lane)
        if (veh.conn) { if (veh.move?.turn !== 'S') veh.aside = 0; continue; }
        // (the side is chosen once; how far, by the street it is on now)
        veh._ambDir ||= pullSide(amb, veh, veh.edge.lanes, veh.lane);
        const e = veh.edge;
        let room = pullRoom(e.half, e.lanes[veh.lane], veh.halfWidth, veh._ambDir, e.opposite ? 0 : -e.half);
        // (cars parked beside the street, here or just ahead: over to the kerb, not over it)
        if (room > Y.least && [0, 6, 12].some((d) => { const o = veh._ambDir * (e.half + 0.7), s = veh.s + d; return inParkingBay(e.sx + e.dx * s + e.rx * o, e.sz + e.dz * s + e.rz * o, 0.3); })) room = Math.min(room, Math.max(0.1, e.half - veh._ambDir * e.lanes[veh.lane] - veh.halfWidth - Y.kerbGap));
        veh.aside = veh._ambDir * room;
      }
    }
  },
  release(veh) {
    veh._ambT = undefined;
    veh._ambDir = 0;
    veh.aside = 0;
    veh.slow = Infinity;
  },
  releaseTraffic(run) {
    const tr = run.hooks.traffic;
    if (!tr) return;
    for (const list of [tr.cars, tr.buses, tr.bikes]) for (const veh of list || []) if (veh._ambT !== undefined) ambulance.release(veh);
  },
  /**
   * The people of the scene. At the Eisstadion: one waves, one kneels by the patient; the ambulance stands: the first
   * paramedic runs ahead with the rucksack and kneels down, the second brings the stretcher, together they lift the
   * patient onto it, cover and strap them and roll back into the box, the second leading, the first pushing. At the
   * Spital: out of the box feet first, the first leading, to the doors, where the nurse comes to meet them.
   */
  scene(run, ctx, dt, car, cs) {
    const w = run.amb, st = run.state, v = run.vehicle, { crew: [first, second], patient, waver, friend, nurse, stretcher, cast, few } = w;
    const step = run.def.objectives[Math.min(run.index, run.def.objectives.length - 1)].id;
    const care = step === 'care' && st.careT > 0, hand = step === 'handover' && st.handT > 0, done = run.phase === 'done';
    const pose = care ? carePose(st.careT / AMBULANCE.careS) : hand ? handoverPose(st.handT / AMBULANCE.handoverS) : done ? handoverPose(1) : null;
    w.t += dt;
    v.doors = pose ? pose.doors : 0;
    if (v.doors > 0.01) run.marker.visible = false; // (the column of light would stand in the open box; the zone's ring stays)
    const P = SCENE.patient, S = SPITAL_BAY, eye = ctx.camera.position;
    const near = (p, d) => Math.abs(eye.x - p.x) < d && Math.abs(eye.z - p.z) < d;
    if (!w.placed) { // (a run begins: everyone where they wait)
      w.placed = true;
      const N = w.nurseAt = { x: S.door.x + S.out.x * 0.75 - S.out.z * 1.05, z: S.door.z + S.out.z * 0.75 + S.out.x * 1.05 };
      nurse.place(N.x, N.z, headingTo(N, S), w.ground);
      const [a, b] = SCENE.bystanders;
      waver.place(a.x, a.z, headingTo(a, SCENE.stop), w.ground);
      friend.place(P.x - 0.62, P.z - 0.3, Math.PI / 2, w.ground);
      w.friendAt = b; w.friendK = 1; w.kneel = 0;
    }
    // --- the stretcher on its way
    const out = !!pose && !pose.inside;
    first.shown = second.shown = stretcher.group.visible = out;
    // (what the camera sees of the box's inside, and who is in it with the doors shut: on the way out the first
    // paramedic on the seat, on the way back beside the patient; the second is in front)
    const I = v.inside, night = Math.min(1, run.hooks.controllerManager.beamScale || 0);
    const seen = I.view(v.group, ctx.camera, { doors: v.doors, cab: !!car.cockpitShown, night, lit: v.doors > 0.01 || st.loaded || !!car.cockpitShown });
    const aboard = !out && run.phase !== 'done' && seen.people && (!few || seen.all);
    v.leafGlow.value = I.glow * 0.7;
    stretcher.glow(I.glow);
    first.lit = second.lit = patient.lit = 0;
    w.bag.visible = false;
    let bed = null;
    if (out) {
      w.way ??= ambulance.way(run, car, care);
      // (out of the box and on in one go, getting under way and slowing down again: slide and reach follow each other)
      const W = w.way, share = !care ? 0.2 : pose.lift < 1 ? 0.23 : 0.31;
      W.s = W.path.length * underWay(share * pose.slide + (1 - share) * pose.reach);
      pose.slide = Math.min(1, W.s / W.out);
      bed = W.path.at(W.s);
      // (on the box's rails, then down onto its wheels)
      const y = w.ground(null, bed.x, bed.z), deck = 1 - ease(ramp(W.s, DECK, SLIDE)), over = (_f.set(INTERIOR.deck.x, RISE, W.tail + 1.15 - W.s).applyMatrix4(v.group.matrixWorld).y - y) * deck;
      bed.y = y + over;
      _q.setFromAxisAngle(UP, bed.yaw);
      if (deck > 0) _q.slerp(_q2.setFromRotationMatrix(v.group.matrixWorld).multiply(HALF_TURN), deck);
      stretcher.group.position.set(bed.x, bed.y, bed.z);
      stretcher.group.quaternion.copy(_q);
      stretcher.set(W.s, over, pose.cover);
      stretcher.group.updateMatrixWorld(true);
      ambulance.crew(run, dt, pose, bed, car, care);
    } else {
      w.way = null; w.crewOut = false; w.kneel = 0; first.wear({ pack: false });
      if (aboard) {
        // (riding: everything in the vehicle's own frame, whichever way it leans)
        const M = v.group.matrixWorld;
        bed = { y: 0 };
        _q.setFromRotationMatrix(M).multiply(HALF_TURN);
        stretcher.group.position.set(INTERIOR.deck.x, RISE, INTERIOR.bed).applyMatrix4(M);
        stretcher.group.quaternion.copy(_q);
        stretcher.set(0, RISE, st.loaded ? 1 : 0);
        stretcher.group.visible = seen.all;
        stretcher.group.updateMatrixWorld(true);
        const Q = INTERIOR.seat, side = _q2.setFromRotationMatrix(M).multiply(QUARTER_TURN);
        _v.set(Q.x, INTERIOR.floor, Q.z).applyMatrix4(M);
        first.shown = true;
        // (a hand on the patient's shoulder; without one both on the knees)
        first.strike(SEATED, _v.x, _v.y, _v.z, side, { hold: st.loaded ? [_a.set(-0.1, 1.33, -1.3 + 0.01 * Math.sin(w.t * 1.3)).applyMatrix4(M), _b.set(-0.34, 1.32, -0.92).applyMatrix4(M)] : null });
        first.look(dt, st.loaded ? _v.set(0.1, 1.4, -1.05).applyMatrix4(M) : _v.set(0.4, 1.75, 0.6).applyMatrix4(M), 0.75);
        first.lit = I.glow;
      }
    }
    // --- the patient: on the ground, lifted over, in bed
    const lift = pose ? pose.lift : st.loaded || st.delivered ? 1 : 0;
    patient.shown = lift >= 1 ? out || (aboard && seen.all) : !st.delivered && near(P, 200);
    if (patient.shown) {
      const k = ease(lift);
      _a.set(P.x, w.ground(null, P.x, P.z), P.z);
      _q2.setFromAxisAngle(UP, P.yaw);
      if (bed) {
        _b.set(0, BED, PELVIS).applyQuaternion(_q).add(stretcher.group.position);
        _a.lerp(_b, k); _a.y += 0.14 * Math.sin(Math.PI * k);
        _q2.slerp(_q, k);
      }
      if (aboard && lift >= 1) patient.lit = I.glow;
      patient.strike(between(POSES.lie, POSES.bedRaised, k), _a.x, _a.y, _a.z, _q2);
      patient.look(dt, lift > 0 ? _v.set(first.x, _a.y + 1.4, first.z) : care && first.shown ? _v.set(first.x, _a.y + 1.2, first.z) : _v.set(friend.x, _a.y + 0.9, friend.z), 0.8);
    }
    // --- the bystanders
    waver.shown = friend.shown = !st.delivered && near(P, 200) && (!st.loaded || near(P, 90));
    if (waver.shown) {
      const waiting = !st.loaded && !care, h = headingTo(waver, waiting ? car.position : st.loaded ? car.position : P);
      waver.step(dt, waver.x, waver.z, h, w.ground);
      w.wave = (w.wave || 0) + ((waiting ? 1 : 0) - (w.wave || 0)) * (1 - Math.exp(-dt * 4));
      const y = w.ground(null, waver.x, waver.z);
      waver.reach(1, waveTarget(_v, waver, y, w.t), waveElbow(_v2, waver), ease(w.wave));
      waver.look(dt, waiting ? _v.set(car.position.x, car.position.y + 1.6, car.position.z) : _v.set(P.x, y + 0.6, P.z), 0.8);
      // the friend by the patient, a hand on their shoulder; up and out of the way once the paramedics come
      const up = care || st.loaded;
      w.friendK += ((up ? 0 : 1) - w.friendK) * (1 - Math.exp(-dt * 6));
      const B = w.friendAt;
      if (up && w.friendK < 0.35) friend.walk(dt, B.x, B.z, 1.7, headingTo(B, st.loaded ? car.position : P), w.ground);
      else friend.step(dt, friend.x, friend.z, Math.PI / 2, w.ground);
      const fy = w.ground(null, friend.x, friend.z);
      if (w.friendK > 0.01) {
        _q2.setFromAxisAngle(UP, Math.PI / 2);
        friend.strike(POSES.tend, friend.x, fy, friend.z, _q2, { k: ease(w.friendK), hold: [_a.set(P.x - 0.13, fy + 0.27, P.z - 0.42 + 0.015 * Math.sin(w.t * 1.7)), _b.set(P.x - 0.2, fy + 0.22, P.z - 0.12)] });
      } else { // (on the phone, telling someone about it)
        const c = Math.cos(friend.rig.yaw), n = Math.sin(friend.rig.yaw), s = friend.rig.s;
        const k = ease(1 - friend.speed);
        friend.reach(1, _v.set(friend.x - c * 0.115 * s + n * 0.04, fy + 1.6 * s, friend.z + n * 0.115 * s + c * 0.04), _v2.set(-c - n * 0.4, -0.7, n - c * 0.4), k);
        friend.wear({ poles: k > 0.5 });
      }
      friend.look(dt, w.friendK > 0.3 && care ? _v.set(first.x, fy + 1.3, first.z) : _v.set(P.x, fy + 0.4, P.z), 0.7);
      if (w.friendK > 0.3) friend.wear({ poles: false });
    }
    // --- the nurse: waits before the doors, comes to meet the stretcher and walks in beside it
    nurse.shown = near(S, 160);
    if (nurse.shown) {
      const N = w.nurseAt, y = w.ground(null, nurse.x, nurse.z);
      if ((hand || done) && out) {
        const at = pose.reach > 0.4 ? bed : w.way.path.at(w.way.out + (w.way.path.length - w.way.out) * 0.5), side = w.way.nurseSide;
        nurse.walk(dt, at.x + Math.cos(at.yaw) * 0.82 * side + Math.sin(at.yaw) * -0.2, at.z - Math.sin(at.yaw) * 0.82 * side + Math.cos(at.yaw) * -0.2, 2.4, at.yaw - side * (pose.reach > 0.95 ? 1.2 : 0.2), w.ground);
        nurse.look(dt, _v.set(bed.x - Math.sin(bed.yaw) * 0.6, y + 1.1, bed.z - Math.cos(bed.yaw) * 0.6), 0.9);
        if (pose.reach > 0.9) nurse.reach(side > 0 ? 1 : 0, _v.set(bed.x + Math.cos(bed.yaw) * 0.3 * side, y + BED + 0.28, bed.z - Math.sin(bed.yaw) * 0.3 * side), _v2.set(0, -1, 0), ease((pose.reach - 0.9) * 10));
      } else {
        nurse.walk(dt, N.x, N.z, 1.2, headingTo(N, near(S, 40) ? car.position : S), w.ground);
        nurse.look(dt, near(S, 60) ? _v.set(car.position.x, y + 1.6, car.position.z) : null, 0.7);
      }
    }
    // (in the box, and just behind it, its light falls on whoever is there)
    if (out) {
      _m.copy(v.group.matrixWorld).invert();
      const lamp = (at) => I.glow * pose.doors / (1 + (Math.max(0, -v.rear - 0.3 - _f.set(at.x, car.position.y, at.z).applyMatrix4(_m).z) / 1.6) ** 2);
      first.lit = lamp(first); second.lit = lamp(second);
      const bedLit = lamp(stretcher.group.position);
      stretcher.glow(bedLit);
      if (lift >= 1) patient.lit = bedLit;
    }
    for (const f of [first, second, patient]) f.mesh.material.userData.lit.value = f.lit;
    cast.flush();
    // --- the chase camera comes round to the scene's side, a little further off (a drag takes it over as always; once
    // the ambulance drives on it turns back by itself, js/cameras.js)
    const show = (care || hand || done) && ctx.mode === 'car', ck = 1 - Math.exp(-dt * 2.2);
    const [far, high] = show ? VIEW[care ? 'care' : 'hand'] : v.chase;
    if (show || w.turned) {
      car.chaseDistance += (far - car.chaseDistance) * ck;
      car.chaseHeight += (high - car.chaseHeight) * ck;
      w.turned = show || Math.abs(car.chaseDistance - far) > 0.01;
    }
    if (show && cs && cs.activePresetId === 'chase' && !cs.isDragging && !(cs.userOrbitTimer > 0)) {
      // (at the car park from beyond the patient; at the Spital, whose hall stands right behind the ambulance, from ahead
      // of it, past its flank to the doors)
      const from = care ? headingTo(car.position, P) + 0.3 : 3.05, turn = wrapPi(from + Math.PI - car.heading - cs.orbitYawOffset);
      cs.orbitYawOffset += Math.sign(turn) * Math.min(Math.abs(turn) * ck, 2 * dt);
    }
  },

  /** The chase camera's distance and height as the ambulance has them */
  camera(run) {
    const car = run.hooks.controllerManager.entities.car, v = run.vehicle;
    if (v) [car.chaseDistance, car.chaseHeight] = v.chase;
    run.amb.turned = false;
  },

  /** The stretcher's way out of the box and to the patient or the doors, round the ambulance if they lie ahead of its tail */
  way(run, car, care) {
    const v = run.vehicle, f = { x: Math.sin(car.heading), z: Math.cos(car.heading) }, l = { x: f.z, z: -f.x }, tail = -v.rear;
    const at = (ahead, left) => ({ x: car.position.x + f.x * ahead + l.x * left, z: car.position.z + f.z * ahead + l.z * left });
    const P = SCENE.patient, S = SPITAL_BAY;
    // (beside the patient, on their left, the head end to the head; before the doors, the feet towards them)
    const end = care ? { x: P.x + Math.cos(P.yaw) * 0.8, z: P.z - Math.sin(P.yaw) * 0.8, yaw: P.yaw } : { x: S.door.x + S.out.x * 1.75, z: S.door.z + S.out.z * 1.75, yaw: Math.atan2(-S.out.x, -S.out.z) };
    // (straight on until who walks at its head end is out between the open doors)
    const X = INTERIOR.deck.x, pts = [at(INTERIOR.bed, X), at(INTERIOR.bed - SLIDE - 0.7, X)], last = { x: end.x - Math.sin(end.yaw) * 0.9, z: end.z - Math.cos(end.yaw) * 0.9 };
    const local = (p) => { const dx = p.x - car.position.x, dz = p.z - car.position.z; return [dx * f.x + dz * f.z, dx * l.x + dz * l.z]; };
    const [ahead, left] = local(last), side = Math.sign(left) || 1;
    if (ahead > tail - 0.6) {
      pts.push(at(tail - 1.2, side * 2));
      if (Math.abs(left) < 2 && ahead > 0) pts.push(at(3.9, side * 2));
    }
    pts.push(last, end);
    const nurseSide = (w) => { const dx = w.x - end.x, dz = w.z - end.z; return dx * Math.cos(end.yaw) - dz * Math.sin(end.yaw) > 0 ? 1 : -1; };
    return { path: smoothWay(pts), out: SLIDE, pts, end, i: 1, at, tail, nurseSide: nurseSide(run.amb.nurseAt) };
  },

  /** The two paramedics round the stretcher standing at `bed` */
  crew(run, dt, pose, bed, car, care) {
    const w = run.amb, st = run.state, W = w.way, [first, second] = w.crew, P = SCENE.patient;
    const t = care ? st.careT / AMBULANCE.careS : 0, back = care && pose.lift >= 1;
    // what they stand on: the ground, the step at the tail, the box's floor
    const f = { x: Math.sin(car.heading), z: Math.cos(car.heading) };
    const floor = (_, x, z) => {
      const y = w.ground(null, x, z), dx = x - car.position.x, dz = z - car.position.z, ahead = dx * f.x + dz * f.z, left = dx * f.z - dz * f.x;
      if (Math.abs(left) > 1.05 || ahead < W.tail - 0.3 || ahead > 1) return y;
      const K = INTERIOR.deck, up = ahead < W.tail - 0.02 ? 0.475 : ahead > K.z0 && ahead < K.z1 && Math.abs(left - K.x) < K.half ? K.top : INTERIOR.floor;
      return Math.max(y, _f.set(left, up, ahead).applyMatrix4(run.vehicle.group.matrixWorld).y);
    };
    const spot = (x, z) => ({ x: bed.x + Math.cos(bed.yaw) * x + Math.sin(bed.yaw) * z, z: bed.z - Math.sin(bed.yaw) * x + Math.cos(bed.yaw) * z });
    const grip = (out, end, side) => { const p = spot(GRIP.x * side, GRIP.z * end + 0.02 * end); return out.set(p.x, bed.y + GRIP.y, p.z); };
    /** At an end of the stretcher (1: the feet, -1: the head): behind it with both hands on the grips, or ahead with the hands back to them */
    const roll = (c, end, leads, most, k) => {
      const p = spot(0, end * (GRIP.z + (leads ? 0.34 : 0.44))), ahead = bed.yaw + (end > 0 === leads ? 0 : Math.PI);
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d > 0.45 || most < 4) c.walk(dt, p.x, p.z, most, ahead, floor);
      else { // (at the pace of a run at most: where the way bends, an end of the stretcher swings round faster than legs go)
        const go = Math.min(1, (4.2 * dt) / (d || 1));
        c.step(dt, c.x + (p.x - c.x) * go, c.z + (p.z - c.z) * go, ahead, floor);
      }
      const turned = Math.abs(wrapPi(c.rig.yaw - ahead)), hold = k * ease(1 - turned * 1.4) * ease((0.75 - d) * 3);
      // (each hand on the grip of its own side)
      const own = Math.cos(c.rig.yaw - bed.yaw) > 0 ? 1 : -1, bx = -Math.sin(c.rig.yaw), bz = -Math.cos(c.rig.yaw);
      c.reach(0, grip(_v, end, own), _v2.set(bx, -0.5, bz), hold);
      c.reach(1, grip(_v, end, -own), _v2.set(bx, -0.5, bz), hold);
      return d;
    };
    if (!care) { // (at the Spital: out feet first, the first paramedic ahead)
      if (!w.crewOut) { w.crewOut = true; const a = W.at(W.tail + 0.6, INTERIOR.aisle), b = spot(0, -GRIP.z - 0.44); first.place(a.x, a.z, bed.yaw, floor); second.place(b.x, b.z, bed.yaw, floor); }
      if (run.phase === 'done') first.step(dt, first.x, first.z, bed.yaw + 2.6, floor); // (there: he turns round to the patient)
      else if (pose.doors < 0.7) first.step(dt, first.x, first.z, bed.yaw, floor); // (in the aisle beside it until the doors are open)
      else roll(first, 1, true, 9, 1);
      roll(second, -1, false, 9, 1);
      _v.set(bed.x - Math.sin(bed.yaw) * 0.7, bed.y + 1.1, bed.z - Math.cos(bed.yaw) * 0.7);
      first.look(dt, pose.reach > 0.97 ? _v : null, 0.8);
      second.look(dt, _v, 0.6);
      return;
    }
    if (st.careT < 0.35 || !w.crewOut) {
      w.crewOut = true; w.kneel = 0; W.i = 1;
      const a = W.at(W.tail + 0.7, INTERIOR.aisle), b = spot(0, -GRIP.z - 0.44);
      first.place(a.x, a.z, car.heading + Math.PI, floor); second.place(b.x, b.z, bed.yaw, floor);
      first.wear({ pack: true });
    }
    const py = w.ground(null, P.x, P.z), right = (x, z) => ({ x: P.x + Math.cos(P.yaw) * x + Math.sin(P.yaw) * z, z: P.z - Math.sin(P.yaw) * x + Math.cos(P.yaw) * z });
    // --- the first: to the patient's right side, down on one knee, then lifting with the second, then pushing
    const K = right(-0.62, -0.2), faceP = P.yaw + Math.PI / 2;
    w.bag.visible = false;
    if (!back) {
      const goal = W.i < W.pts.length - 2 ? W.pts[W.i] : K;
      const shut = t < 0.1 && pose.doors < 0.55; // (he waits for the doors)
      const d = shut ? 9 : first.walk(dt, goal.x, goal.z, goal === K ? 3.6 : 3.9, faceP, floor);
      if (shut) first.step(dt, first.x, first.z, car.heading + Math.PI, floor);
      if (goal !== K && d < 1) W.i++;
      const there = goal === K && d < 0.25;
      w.kneel += ((there ? 1 : 0) - w.kneel) * (1 - Math.exp(-dt * 7));
      const up = ease(pose.lift * 1.6);
      if (w.kneel > 0.01) {
        const q = _q2.setFromAxisAngle(UP, faceP), n = w.t;
        // (the hands: one at the wrist for the pulse, one on the chest; to lift, under the back and the thighs)
        const h1 = right(-0.12 + 0.02 * Math.sin(n * 2.1), -0.36), h2 = right(-0.24, -0.02 + 0.03 * Math.sin(n * 1.3));
        _a.set(h1.x, py + 0.3, h1.z); _b.set(h2.x, py + 0.24, h2.z);
        if (t > 0.42) {
          const k = ease((t - 0.42) * 20), m = ease(pose.lift), y = py + 0.08 + (BED - 0.02) * m, sx = -0.16 + 0.55 * m;
          const u1 = right(sx, -0.3), u2 = right(sx, 0.32);
          _a.lerp(_v.set(u1.x, y, u1.z), k); _b.lerp(_v.set(u2.x, y, u2.z), k);
        }
        first.strike(between(POSES.kneel, POSES.carry, up), first.x, py, first.z, q, { k: ease(w.kneel), hold: [_a, _b] });
        first.wear({ pack: w.kneel < 0.4 });
      }
      if (w.kneel >= 0.4) { const b = right(-0.75, 0.62); w.bag.visible = true; w.bag.position.set(b.x, w.ground(null, b.x, b.z) + 0.095, b.z); w.bag.rotation.y = 0.5; w.bag.updateMatrixWorld(true); }
      first.look(dt, w.kneel > 0.2 ? _v.set(P.x - Math.sin(P.yaw) * 0.68, py + 0.2 + pose.lift * 0.9, P.z - Math.cos(P.yaw) * 0.68) : null, 0.85);
    } else {
      w.kneel *= Math.exp(-dt * 9);
      first.wear({ pack: true });
      if (pose.slide < 0.45) { // (in after it, past it to the seat)
        const mine = (first.x - car.position.x) * f.x + (first.z - car.position.z) * f.z, g = W.at(Math.min(INTERIOR.seat.z, mine + 1.5), INTERIOR.aisle);
        first.walk(dt, g.x, g.z, 3.6, car.heading, floor);
      }
      else roll(first, 1, false, 4.2, 1);
      if (w.kneel > 0.02) first.strike(POSES.carry, first.x, py, first.z, _q2.setFromAxisAngle(UP, first.rig.yaw), { k: ease(w.kneel) });
      first.look(dt, null);
    }
    // --- the second: brings the stretcher, lifts at the shoulders, leads it back
    const H = right(0.25 * (1 - ease(pose.lift)) + 0.8 * ease(pose.lift), -1.12), lifting = ramp(t, 0.42, 0.46) * (1 - ramp(t, 0.54, 0.58));
    if (lifting > 0) {
      second.walk(dt, H.x, H.z, 2.6, P.yaw, floor);
      const m = ease(pose.lift), y = py + 0.1 + (BED + 0.1) * m, sx = 0.8 * m;
      const a = right(sx + 0.2, -0.5), b = right(sx - 0.2, -0.5);
      second.strike(between(POSES.stoop, POSES.carry, m), second.x, py, second.z, _q2.setFromAxisAngle(UP, P.yaw), { k: ease(lifting), hold: [_a.set(a.x, y, a.z), _b.set(b.x, y, b.z)] });
      second.look(dt, _v.set(P.x + sx, y + 0.2, P.z - 0.6), 0.7);
    } else {
      roll(second, -1, back, back ? 4.2 : 9, 1);
      second.look(dt, null);
    }
  }
};

export const AMBULANCE_FEATURES = { ambulance };
