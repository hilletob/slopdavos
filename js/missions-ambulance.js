import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted, createHelper } from './missions-props.js';
import { VEHICLES, createToast } from './missions-kit.js';
import { BODY_SPECS, buildCarGeometry, buildCarSidePatch, buildSteerableWheelGeo, createLoftedCarMaterial } from './actor-models.js';
import { AMBULANCE, SCENE, SPITAL_BAY, stepRide, givesWay, midBlock, makeWay, pullSide, pullRoom, carePose, handoverPose, shakeText, crashText } from './missions-data-ambulance.js';

// js/missions-ambulance.js
// The runtime of the ambulance mission (js/missions-data-ambulance.js has its definition and rules; js/missions.js takes
// AMBULANCE_FEATURES into its FEATURES). The player's car is driven through js/missions-work.js workVehicle, which wears
// the vehicle registered here in its VEHICLES:
//   ambulance   the rescue service's box ambulance (a Mercedes Sprinter chassis with a box body, as the Spital Davos and
//               the other rescue services of Graubünden run them): the traffic's lofted body on a spec of its own (the
//               bonnet and the cab with its glass, the box behind it standing higher), sulphur yellow (RAL 1016) with a
//               luminous red band, "AMBULANZ", "144" and the star of life on the box, the two rear doors on their
//               hinges (they swing open: `doors` 0-1), the light bar over the cab, the blue lamps in the grille and at
//               the box's rear corners. `blue = true` and they flash in pose(); the car's headlamp spots hang on its
//               lamps for the run. The builder stands alone (a prop parks it: build, set `blue`, call
//               pose(group, null, dt) each frame for the flashing).
//   ambulance   (the feature) K switches the blue light and the siren (as the patrol car's, js/missions.js policeCar);
//               with them on the traffic ahead pulls over to the kerb and crawls (js/traffic.js v.aside and v.slow:
//               they steer and brake themselves; on a street of two lanes one way to either side, a lane for the ambulance between); the ride's rules each frame (stepRide) with their toasts; the scene at the Eisstadion (the
//               patient, two bystanders), the two paramedics with the stretcher, the nurse at the Spital's doors.
// Everything is built for the run and goes with its group (js/missions.js disposes it).

const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08, ...o });
const boxAt = (w, h, l, hex, x, y, z, rx = 0, ry = 0, rz = 0) => painted(new THREE.BoxGeometry(w, h, l), hex).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const cylAt = (r, h, seg, hex, x, y, z, rx = 0, rz = 0) => painted(new THREE.CylinderGeometry(r, r, h, seg), hex).rotateX(rx).rotateZ(rz).translate(x, y, z);
const capAt = (r, len, hex, x, y, z, rx = 0, ry = 0, rz = 0) => painted(new THREE.CapsuleGeometry(r, len, 3, 8), hex).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const live = (run) => run.phase === 'ready' || run.phase === 'running';

// =====================================================================================================================
// The ambulance
const YELLOW = 0xefe41c, RED = 0xe2351c, BLUE = 0x1552a8, DARK = 0x1b1d20, GREY = 0x8d949b, WHITE = 0xf2f2ee;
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
  // the window in the box (dark glass), the kerb side's door round it
  const wx = 0.28, ww = 0.82, wy1 = 2.3, wy0 = 1.72;
  if (door) {
    x.strokeStyle = 'rgba(40,44,30,0.75)'; x.lineWidth = 4;
    x.strokeRect(Math.min(X(0.14), X(1.22)), Y(2.5), 1.08 * S, (2.5 - 0.6) * S);
    x.fillStyle = '#2a2d31'; x.fillRect(Math.min(X(1.04), X(1.16)), Y(1.36), 0.12 * S, 0.04 * S); // its handle
  }
  glassPane(x, Math.min(X(wx), X(wx + ww)), Y(wy1), ww * S, (wy1 - wy0) * S, 0.05 * S);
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
    p.push(boxAt(0.22, 0.035, 0.035, DARK, sx * 1.07, 1.52, 1.98), boxAt(0.06, 0.34, 0.2, DARK, sx * 1.2, 1.5, 1.96, 0, sx * 0.15));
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
  const body = new THREE.Mesh(buildCarGeometry(SPEC, false), bodyMat);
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
  // the rear: the box's inside behind the doors (seen when they stand open), the two leaves on their hinges
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(2 * DOOR.hinge - 0.04, DOOR.y1 - DOOR.y0 - 0.04).rotateY(Math.PI).translate(0, (DOOR.y0 + DOOR.y1) / 2, Z_REAR - 0.006),
    new THREE.MeshStandardNodeMaterial({ color: 0x33373c, emissive: 0xfff0d0, emissiveIntensity: 0.22, roughness: 0.8 }));
  g.add(inside);
  const leafGeo = boxAt(DOOR.w, DOOR.y1 - DOOR.y0, 0.04, YELLOW, 0, 0, 0);
  const leaves = [1, -1].map((side) => {
    // (hinged at the box's corner post, the leaf reaching in to the middle; from behind the +x leaf is on the left)
    const hinge = new THREE.Group();
    hinge.position.set(side * DOOR.hinge, (DOOR.y0 + DOOR.y1) / 2, Z_REAR - 0.03);
    const slab = new THREE.Mesh(leafGeo, fitMat);
    slab.position.x = -side * DOOR.w / 2;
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
        inside.visible = shown > 0.01;
        group.updateMatrixWorld(true);
      }
    }
  };
}
VEHICLES.ambulance = buildAmbulance;

// =====================================================================================================================
// The figures and the stretcher
/** Someone standing: the legs, the torso with both arms down, the head; `band`: a reflective band round chest and legs */
function standingFigure({ jacket, arms = jacket, trousers, hair = 0x3a2a1c, cap = null, band = null }) {
  const p = [
    capAt(0.11, 0.45, trousers, -0.13, 0.42, 0), capAt(0.11, 0.45, trousers, 0.13, 0.42, 0),
    capAt(0.2, 0.42, jacket, 0, 1.08, 0),
    capAt(0.08, 0.5, arms, -0.3, 1.0, 0.03, 0, 0, 0.2), capAt(0.08, 0.5, arms, 0.3, 1.0, 0.03, 0, 0, -0.2),
    painted(new THREE.SphereGeometry(0.13, 12, 9), 0xe9c3a3).translate(0, 1.55, 0),
    painted(new THREE.SphereGeometry(0.14, 12, 9, 0, Math.PI * 2, 0, Math.PI / 2), cap ?? hair).translate(0, 1.56, 0)
  ];
  if (band) {
    p.push(cylAt(0.212, 0.06, 12, band, 0, 1.0, 0), cylAt(0.212, 0.06, 12, band, 0, 1.2, 0));
    for (const sx of [-1, 1]) p.push(cylAt(0.122, 0.05, 10, band, sx * 0.13, 0.3, 0));
  }
  const m = new THREE.Mesh(mergeGeometries(p), vertexMat({ roughness: 0.75 }));
  m.castShadow = true;
  return m;
}
/** Someone lying on the back along +z (the head at +z), the origin under the chest */
function lyingFigure({ jacket, trousers, scarf = null, hair = 0x6b5a48 }) {
  const p = [
    capAt(0.19, 0.5, jacket, 0, 0.21, 0.05, Math.PI / 2),
    painted(new THREE.SphereGeometry(0.13, 12, 9), 0xe9c3a3).translate(0, 0.2, 0.56),
    painted(new THREE.SphereGeometry(0.135, 12, 9, 0, Math.PI * 2, 0, Math.PI / 2), hair).rotateX(Math.PI / 2 + 0.5).translate(0, 0.21, 0.58),
    capAt(0.085, 0.42, jacket, -0.3, 0.14, 0.0, Math.PI / 2, 0, 0), capAt(0.085, 0.42, jacket, 0.3, 0.14, 0.0, Math.PI / 2, 0, 0),
    capAt(0.1, 0.5, trousers, -0.12, 0.15, -0.62, Math.PI / 2), capAt(0.1, 0.5, trousers, 0.12, 0.15, -0.62, Math.PI / 2),
    boxAt(0.1, 0.2, 0.1, 0x2a2622, -0.12, 0.17, -1.0), boxAt(0.1, 0.2, 0.1, 0x2a2622, 0.12, 0.17, -1.0)
  ];
  if (scarf) p.push(cylAt(0.15, 0.09, 10, scarf, 0, 0.21, 0.4, Math.PI / 2), boxAt(0.1, 0.03, 0.34, scarf, 0.12, 0.38, 0.2));
  const m = new THREE.Mesh(mergeGeometries(p), vertexMat({ roughness: 0.75 }));
  m.castShadow = true;
  return m;
}
/** The stretcher: the frame on its folding legs and four wheels, the mattress, the raised head end; along +z, the head at +z */
function buildStretcher() {
  const p = [boxAt(0.56, 0.04, 1.95, GREY, 0, 0.78, 0), boxAt(0.5, 0.09, 1.3, 0xf08a1c, 0, 0.84, -0.3), boxAt(0.5, 0.09, 0.6, 0xf08a1c, 0, 0.93, 0.66, -0.3)];
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) p.push(cylAt(0.018, 0.82, 6, GREY, sx * 0.24, 0.42, sz * 0.52, sz * 0.32), cylAt(0.06, 0.04, 10, DARK, sx * 0.24, 0.06, sz * 0.66, 0, Math.PI / 2));
    p.push(cylAt(0.016, 0.5, 6, GREY, 0, 0.1, sz * 0.66, 0, Math.PI / 2));
  }
  for (const sx of [-1, 1]) p.push(cylAt(0.014, 1.95, 6, 0xc8ccd0, sx * 0.3, 0.9, 0, Math.PI / 2));
  const m = new THREE.Mesh(mergeGeometries(p), vertexMat({ roughness: 0.5, metalness: 0.3 }));
  m.castShadow = true;
  return m;
}

const PARAMEDIC = { jacket: 0xe8e21c, arms: 0xd9261c, trousers: 0xd9261c, band: 0xd8dde2 };
const SPECTATOR = { jacket: 0x1c3f8f, trousers: 0x3b4048, scarf: 0xf2c200 }; // (the HCD's blue and yellow)

// =====================================================================================================================
// The feature
const ambulance = {
  setup(run) {
    const cm = run.hooks.controllerManager;
    const ground = (x, z) => cm.getGroundHeight(x, z, 'person');
    const put = (o, x, z, yaw = 0, lift = 0) => { o.position.set(x, ground(x, z) + lift, z); o.rotation.y = yaw; return o; };
    const sc = SCENE.patient;
    // the scene: the patient on the asphalt, one bystander waving the ambulance in, another standing by
    const patient = put(lyingFigure(SPECTATOR), sc.x, sc.z, sc.yaw);
    const waver = put(createHelper(), SCENE.bystanders[0].x, SCENE.bystanders[0].z, Math.atan2(SCENE.stop.x - SCENE.bystanders[0].x, SCENE.stop.z - SCENE.bystanders[0].z));
    const other = put(standingFigure({ jacket: 0x2f6b3a, trousers: 0x23262b, cap: 0x1c3f8f }), SCENE.bystanders[1].x, SCENE.bystanders[1].z, Math.atan2(sc.x - SCENE.bystanders[1].x, sc.z - SCENE.bystanders[1].z));
    // the crew: two paramedics, the stretcher with the patient lying on it once fetched
    const crew = [standingFigure(PARAMEDIC), standingFigure({ ...PARAMEDIC, hair: 0xb98a4a })];
    const stretcher = new THREE.Group();
    stretcher.name = 'Stretcher';
    const lying = lyingFigure(SPECTATOR);
    lying.position.set(0, 0.86, -0.1);
    stretcher.add(buildStretcher(), lying);
    // the nurse at the Spital's doors, waiting for the hand-over
    const d = SPITAL_BAY.door;
    const nurse = put(standingFigure({ jacket: 0x9fd0d8, trousers: 0x9fd0d8, hair: 0x2a1d14 }), d.x - 1.3, d.z + 0.1, Math.atan2(SPITAL_BAY.x - d.x, SPITAL_BAY.z - d.z));
    for (const o of [patient, waver, other, ...crew, stretcher, nurse]) { o.name ||= 'AmbulanceScene'; run.group.add(o); }
    run.amb = { ground, patient, waver, other, crew, stretcher, lying, nurse, toast: createToast(run), from: null, lossShown: 0, walk: 0 };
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
    w.patient.visible = w.waver.visible = w.other.visible = true;
    w.stretcher.visible = false;
    for (const c of w.crew) c.visible = false;
    w.from = null; w.lossShown = 0;
    w.toast.hide();
    ambulance.releaseTraffic(run);
  },
  teardown(run) { run.audio.siren(false); ambulance.releaseTraffic(run); },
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
    ambulance.scene(run, ctx, dt, car);
    w.toast.update(dt);
  },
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
        veh.aside = veh._ambDir * pullRoom(e.half, e.lanes[veh.lane], veh.halfWidth, veh._ambDir, e.opposite ? 0 : -e.half);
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
  /** The stretcher's way: at the scene from the rear doors to the patient and back, at the Spital to the doors */
  scene(run, ctx, dt, car) {
    const w = run.amb, st = run.state, v = run.vehicle;
    const step = run.def.objectives[Math.min(run.index, run.def.objectives.length - 1)].id;
    const care = step === 'care' && st.careT > 0, hand = step === 'handover' && st.handT > 0;
    const pose = care ? carePose(st.careT / AMBULANCE.careS) : hand ? handoverPose(st.handT / AMBULANCE.handoverS) : run.phase === 'done' ? handoverPose(1) : null;
    w.patient.visible = !st.loaded && !st.delivered && !(care && pose.on);
    w.waver.visible = w.other.visible = !st.loaded && !st.delivered;
    v.doors = pose ? pose.doors : 0;
    const out = !!pose && !pose.inside;
    w.stretcher.visible = out;
    for (const c of w.crew) c.visible = out;
    if (!pose) { w.from = null; return; }
    w.lying.visible = pose.on;
    // from behind the rear doors (where the ambulance stood when the stretcher came out) to the patient or the doors
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    w.from ??= { x: car.position.x - fx * (v.rear + 1.25), z: car.position.z - fz * (v.rear + 1.25) };
    const to = care ? { x: SCENE.patient.x + Math.cos(SCENE.patient.yaw) * 0.75, z: SCENE.patient.z - Math.sin(SCENE.patient.yaw) * 0.75 } : SPITAL_BAY.door;
    const k = pose.reach, x = w.from.x + (to.x - w.from.x) * k, z = w.from.z + (to.z - w.from.z) * k;
    const L = Math.hypot(to.x - w.from.x, to.z - w.from.z) || 1, ux = (to.x - w.from.x) / L, uz = (to.z - w.from.z) / L;
    // (the head end towards the ambulance on the way out, so that it goes in head first)
    const yaw = Math.atan2(-ux, -uz), y = w.ground(x, z);
    w.stretcher.position.set(x, y, z);
    w.stretcher.rotation.y = yaw;
    const moving = k > 0.001 && k < 0.999, back = care && st.careT / AMBULANCE.careS > 0.5;
    w.walk += moving ? dt * 9 : 0;
    w.crew.forEach((c, i) => {
      const s = i ? 1.3 : -1.3, cx = x + ux * s, cz = z + uz * s;
      c.position.set(cx, w.ground(cx, cz) + (moving ? Math.abs(Math.sin(w.walk + i * 1.6)) * 0.035 : 0), cz);
      // (walking: the way they go; standing: turned to the stretcher)
      c.rotation.y = !moving ? Math.atan2(x - cx, z - cz) : back ? Math.atan2(-ux, -uz) : Math.atan2(ux, uz);
    });
  }
};

export const AMBULANCE_FEATURES = { ambulance };
