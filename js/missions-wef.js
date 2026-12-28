import { Voices } from './voices.js';
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BODY_SPECS, buildCarGeometry, createLoftedCarMaterial, setLightbar, buildSteerableWheelGeo } from './actor-models.js';
import { createPoliceCar } from './missions-props.js';
import { PersonRig, rollHairstyle } from './pedestrians.js';
import { peopleCrowd } from './character/street.js';
import { Cast } from './mission-people.js';
import { wrapAngle } from './bus-joint.js';
import { drawnHeight } from './drawn-ground.js';
import { releaseVehicle } from './hijack.js';
import { getLanguage, t } from './i18n.js';
import {
  ESCORT, ESCORT_ROUTE, escortDelay, escortScore, trailAt,
  LIAISON, MARCH, MARCH_ROUTE, MARCH_RHYTHM, MARCH_SLOGANS, RALLY, marchCall, marchChoose, chantQuality, marchScore
} from './missions-data-wef.js';
import { pullRoom } from './missions-data-ambulance.js';
import { VEHICLES } from './missions-kit.js';
import { blueAction, blueKey, patrolCockpit } from './police-kit.js';
import { EscortPosts } from './missions-wef-posts.js';
import { el } from './dom.js';
import { choiceCards, hudPanel, hudSay, missionPanel, setText, speech } from './hud-kit.js';
import { styleOnce } from './missions-blaulicht.js';
import { msg } from './messages.js';

// js/missions-wef.js
// (hud-kit)
// The runtime of the WEF week's two missions (js/missions-data-wef.js has their definitions and logic):
//  - wefEscort: beside the workVehicle feature of js/missions-work.js (the patrol car of js/police-kit.js with its cockpit,
//    handling and damage; K for the blue light and the siren): the three black limousines (one instanced draw of the
//    traffic's estate, with its shared material), a second patrol car behind them, the people who receive
//    them (js/missions-wef-posts.js) at the two checkpoints of the town's own set (js/event-wef-gates.js) and at the door.
//  - wefMarch: the crowd (js/character/street.js, mixed hairstyles by rollHairstyle) in ranks behind the player on
//    the recorded trail, the banner and the placards (an atlas drawn with t(), so in the player's language), the liaison's
//    car at the tail, the beat lane, the chant, the three calm answers.
// The traffic: js/traffic.js has no notion of a siren and the patrol car is not its player's business, so holdTraffic
// here works on its vehicles from outside (hooks.traffic, as js/gta.js gets it): the route ahead is a closure, what stands
// on it further off goes back to the traffic's pool (it respawns out of view); whatever is within reach of the convoy
// brakes to a stop (impactTime: a driver who does not accelerate) and eases out to the kerb (dl, the lane offset the
// traffic itself keeps); it drives on when the convoy has passed; what is already on a junction clears it. The convoy's
// cars are solid bodies for the traffic too (hooks.trafficBodies, like the trams). Everything is built on entry and
// disposed with the run (js/missions.js disposeTree).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// --- Styles -------------------------------------------------------------------------------------------------------------
// (the march's beat at the foot: the slogan, and the notes that run in to the white line)
const CSS = `
.wf-beat { width: min(420px, 100%); } .wf-call { display: flex; justify-content: center; gap: 10px; font-size: 17px; font-weight: 750; line-height: 1.25; text-align: center; } .wf-beat.is-resp .wf-call { color: var(--taxi); }
.wf-lane { position: relative; height: 24px; margin-top: 7px; border-radius: 12px; background: var(--well); overflow: hidden; }
.wf-lane > i { position: absolute; left: 34px; top: 0; bottom: 0; width: 4px; background: var(--tone, #fff); } .wf-lane > u { position: absolute; left: 0; top: 4px; width: 16px; height: 16px; border-radius: 50%; background: var(--taxi); will-change: transform; }
.wf-lane > em { position: absolute; right: 10px; top: 0; font-style: normal; font-weight: 700; line-height: 24px; color: var(--tone, #fff); }
.is-short #hud-dock:has(> .wf-answers:not([hidden])) { width: min(640px, 76vw); } .wf-answers > .hud-choice-row { --columns: 1; } .is-short .wf-answers > .hud-choice-row { --columns: 3; }
.is-compact .wf-beat { width: min(340px, 100%); } .is-compact .wf-call { font-size: var(--t-3); }
`;

// --- Merged scenery -------------------------------------------------------------------------------------------------------
function painted(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const c = new THREE.Color(hex), n = g.attributes.position.count, colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}
class Scenery {
  constructor(cm) { this.cm = cm; this.parts = []; }
  y(x, z) { return this.cm.getGroundHeight(x, z, 'car'); }
  box(x, y, z, w, h, d, yaw, hex) {
    this.parts.push(painted(new THREE.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y, z), hex));
  }
  /** A pile of cleared snow */
  snow(x, z, r) {
    const g = new THREE.SphereGeometry(r, 18, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // (as the plough leaves it: lumps, a flat foot running out over the road)
      const u = p.getX(i) / r, v = p.getY(i) / r, w = p.getZ(i) / r, k = 1 + 0.13 * Math.sin(u * 5 + x) * Math.sin(w * 6 + z) + 0.07 * Math.sin(u * 11 + z + v * 7), out = 1 + 0.3 * Math.max(0, 0.4 - v);
      p.setXYZ(i, u * r * 1.45 * k * out, v * r * 0.52 * k, w * r * k * out);
    }
    g.computeVertexNormals();
    this.parts.push(painted(g.translate(x, this.y(x, z) + 0.02, z), 0xdfe6ec));
  }
  mesh(material) {
    const m = new THREE.Mesh(mergeGeometries(this.parts), material);
    for (const g of this.parts) g.dispose();
    this.parts.length = 0;
    m.name = 'WefScenery';
    m.castShadow = true;
    m.frustumCulled = false;
    return m;
  }
}
const sceneryMaterial = () => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 });

const _tan = { x: 0, z: 0, dx: 0, dz: 1 };

// --- The traffic holds back -----------------------------------------------------------------------------------------------
const CLOSURE_R = 11; // m round each of the route's points ahead
/** The route's points ahead of arc length s, from `from` m on, every 25 m up to `to` m */
function closureAhead(route, s, from, to) {
  const out = [];
  for (let k = from; k <= to; k += 25) { const p = trailAt(route, s + k); out.push({ x: p.x, z: p.z }); }
  return out;
}

/** A view from above and behind in the chase camera's place, so that the convoy or the crowd behind the player shows.
 *  (V and a drag on the view still give the player's own cameras) */
function followCamera(run, ctx, dt, back, up, ahead) {
  const cs = run.hooks.cameraSystem, wf = run.wf, cam = ctx.camera;
  if (!cam || cs.activePresetId !== 'chase' || cs.isDragging || cs.userOrbitTimer > 0) { wf.camH = null; return; }
  // (behind the way the player goes; on a touch screen, where the stick walks the figure by the camera's view, behind
  // that view: js/cameras.js followYaw)
  const heading = cs.followYaw ? cs.followYaw(ctx.heading) : ctx.heading;
  if (wf.camH == null) wf.camH = heading;
  let d = heading - wf.camH;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  wf.camH += d * Math.min(1, dt * 1.6);
  const sx = Math.sin(wf.camH), sz = Math.cos(wf.camH);
  cam.position.set(ctx.x - sx * back, ctx.y + up, ctx.z - sz * back);
  cam.lookAt(ctx.x + sx * ahead, ctx.y + 1, ctx.z + sz * ahead);
  cam.updateMatrixWorld();
}

function holdTraffic(run, pts, radius, dt, closure = null) {
  const tr = run.hooks.traffic;
  if (!tr) return;
  const r2 = radius * radius;
  for (const list of [tr.cars, tr.buses, tr.bikes]) {
    for (const v of list || []) {
      if (!v.edge || v.parked || v.held) continue;
      // the closed route ahead: back to the pool (js/hijack.js releaseVehicle; the occupancy is rebuilt each frame)
      if (closure && closure.some((p) => Math.abs(v.x - p.x) < CLOSURE_R && Math.abs(v.z - p.z) < CLOSURE_R)) {
        v.conn = v.trail = v.commit = v.move = null;
        v.speed = 0;
        letGo(v);
        releaseVehicle(v);
        continue;
      }
      if (v.conn) { letGo(v); continue; } // (on a junction: it clears the way by driving on)
      let near = false;
      for (const p of pts) {
        const dx = v.x - p.x, dz = v.z - p.z;
        if (Math.abs(dx) < radius && Math.abs(dz) < radius && dx * dx + dz * dz < r2) { near = true; break; }
      }
      if (!near) { letGo(v); continue; }
      // (js/traffic.js steers it over to the kerb and brakes it to a stand itself; a bus stops in its lane)
      v._wefHeld = true;
      v.slow = 0;
      if (!v.bus) v.aside = pullRoom(v.edge.half, v.edge.lanes[v.lane], v.halfWidth, 1);
    }
  }
}
/** A vehicle held back drives on, back to the middle of its lane */
function letGo(v) {
  if (!v._wefHeld) return;
  v._wefHeld = false;
  v.aside = 0;
  v.slow = Infinity;
}
function releaseTraffic(run) {
  run.hooks.vbd?.setClosure?.(null);
  const tr = run.hooks.traffic;
  if (!tr) return;
  for (const list of [tr.cars, tr.buses, tr.bikes]) for (const v of list || []) letGo(v);
}

/** A traffic body (js/traffic.js tramBodies) for something on the trail */
function trafficBody(run, halfL = 2.4) {
  const b = { x: 0, z: -1e6, prevX: 0, prevZ: -1e6, y: 0, sin: 0, cos: 1, halfW: 0.95, halfL, mass: 1800, vx: 0, vz: 0, angularVel: 0, parked: 'wef' };
  run.hooks.trafficBodies?.push(b);
  run.trafficBodies.push(b);
  return b;
}
function placeBody(b, f, y) {
  b.prevX = b.x; b.prevZ = b.z;
  b.x = f.x; b.z = f.z; b.y = y;
  b.sin = f.dx; b.cos = f.dz;
  b.vx = f.dx * f.v; b.vz = f.dz * f.v;
}

// =========================================================================================================================
// 1. The escort
const LIMO_STRETCH = 1.12;
const CONVOY = 4, LIMOS = CONVOY - 1; // (the last of them is the second patrol car)
const _m = new THREE.Matrix4(), _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _m2 = new THREE.Matrix4(), _wq = new THREE.Quaternion(), _wp = new THREE.Vector3(), _ax = new THREE.Vector3(1, 0, 0), _one = new THREE.Vector3(1, 1, 1);

function buildConvoy(run) {
  const spec = BODY_SPECS.sedan, root = new THREE.Group();
  root.name = 'WefConvoy';
  const geo = buildCarGeometry(spec, false);
  const paint = new Float32Array(3 * LIMOS), state = new Float32Array(4 * LIMOS);
  for (let i = 0; i < LIMOS; i++) paint.set([0.018, 0.02, 0.025], i * 3);
  geo.setAttribute('paintColor', new THREE.InstancedBufferAttribute(paint, 3));
  geo.setAttribute('carState', new THREE.InstancedBufferAttribute(state, 4));
  const mat = createLoftedCarMaterial(spec);
  mat.userData.shared = true; // (cached by js/actor-models.js, the traffic's own)
  const bodies = new THREE.InstancedMesh(geo, mat, LIMOS);
  bodies.castShadow = true;
  bodies.frustumCulled = false;
  const wheelMat = createLoftedCarMaterial(spec, true);
  wheelMat.userData.shared = true;
  const wheels = [-1, 1].map((sideSign) => {
    const m = new THREE.InstancedMesh(buildSteerableWheelGeo(spec, sideSign), wheelMat, LIMOS * 2);
    m.frustumCulled = false;
    m.castShadow = true;
    m.userData.side = sideSign;
    return m;
  });
  const tail = VEHICLES.patrol(); // (the same car as the player's, its blue light on with yours)
  root.add(bodies, ...wheels, tail.group);
  return { root, bodies, wheels, tail, spec, state, spin: 0 };
}

function placeConvoy(w, convoy, cm, dt, blue = false) {
  const { bodies, wheels, tail, spec, state } = w;
  let brakeChanged = false, spinMean = 0;
  convoy.forEach((f, i) => {
    const stretch = LIMO_STRETCH, yaw = Math.atan2(f.dx, f.dz);
    const y = cm.getGroundHeight(f.x, f.z, 'car');
    const yF = cm.getGroundHeight(f.x + f.dx * 2, f.z + f.dz * 2, 'car'), yB = cm.getGroundHeight(f.x - f.dx * 2, f.z - f.dz * 2, 'car');
    _e.set(-Math.atan2(yF - yB, 4), yaw, 0);
    spinMean += f.v;
    if (i >= LIMOS) {
      tail.group.position.set(f.x, y, f.z); tail.group.rotation.copy(_e);
      for (const wheel of tail.wheels) wheel.mesh.rotation.x += f.v * dt / wheel.r;
      tail.blue = blue; tail.pose(tail.group, null, dt);
      return;
    }
    _q.setFromEuler(_e);
    _m.compose(_pos.set(f.x, y, f.z), _q, _s.set(1, 1, stretch));
    bodies.setMatrixAt(i, _m);
    const brake = f.v < 0.3 ? 1 : 0;
    if (state[i * 4] !== brake) { state[i * 4] = brake; brakeChanged = true; }
    _m.compose(_pos, _q, _one);
    for (const wm of wheels) {
      [spec.wheelZ * stretch, -spec.wheelZ * stretch].forEach((wz, k) => {
        _m2.compose(_wp.set(wm.userData.side * spec.wheelX, spec.wheelRadius, wz), _wq.setFromAxisAngle(_ax, w.spin), _one);
        _m2.premultiply(_m);
        wm.setMatrixAt(i * 2 + k, _m2);
      });
    }
  });
  w.spin += (spinMean / CONVOY) * dt / 0.35;
  if (brakeChanged) bodies.geometry.attributes.carState.needsUpdate = true;
  bodies.instanceMatrix.needsUpdate = true;
  for (const wm of wheels) wm.instanceMatrix.needsUpdate = true;
}

const wefEscort = {
  setup(run) {
    const cm = run.hooks.controllerManager;
    const mat = sceneryMaterial();
    const sc = new Scenery(cm);
    patrolCockpit(run);
    Object.assign(cm.entities.car, { chaseDistance: 8.2, chaseHeight: 3.1 }); // (the game's own camera, a little higher: the gates over the roof; js/missions-work.js gives it back)
    run.blueLight = false;
    const wf = run.wf = { convoy: buildConvoy(run), bodies: [] };
    wf.posts = new EscortPosts(run);
    // snow cleared to the kerbs along the way, and at the station
    for (const k of [120, 300, 480, 640, 860, 1040]) {
      trailAt(ESCORT_ROUTE, k, _tan);
      sc.snow(_tan.x + _tan.dz * 5.4, _tan.z - _tan.dx * 5.4, 1.5);
      sc.snow(_tan.x - _tan.dz * 5.4 + _tan.dx * 8, _tan.z + _tan.dx * 5.4 + _tan.dz * 8, 1.2);
    }
    run.group.add(sc.mesh(mat));
    run.storage(wf.convoy.root);
    run.group.add(wf.convoy.root);
    for (let i = 0; i < CONVOY; i++) wf.bodies.push(trafficBody(run));
    wefEscort.buildHud(run);
  },
  buildHud(run) {
    // (the bar of the gap: full close behind you, empty where the delegation is lost)
    run.wf.hud = missionPanel(run, { points: false, hidden: true, stats: [{ id: 'schedule', label: 'Schedule' }], rows: [{ id: 'gap', label: 'Gap', tone: 'ok' }, { id: 'composure', label: 'Composure', tone: 'info' }] });
    run.actions([blueAction(run)]); // (the small touch row, the gamepad, the key bar: js/actions.js)
  },
  reset(run) {
    const wf = run.wf;
    releaseTraffic(run);
    run.blueLight = run.vehicle.blue = false;
    run.audio.siren(false);
    placeConvoy(wf.convoy, run.state.escort.convoy, run.hooks.controllerManager, 0);
    wf.said = null;
  },
  teardown(run) { run.audio.siren(false); releaseTraffic(run); },
  key(run, e) {
    if (run.phase === 'intro') return;
    blueKey(run, e);
    // (the door stays shut: F and G would climb out of the car and end the run)
    if (e.code === 'KeyF' || e.code === 'KeyG') { e.preventDefault(); e.stopImmediatePropagation(); }
  },
  update(run, ctx, dt, cm) {
    const st = run.state.escort, wf = run.wf;
    run.vehicle.blue = !!run.blueLight;
    run.audio.siren(!!run.blueLight && ctx.mode === 'car' && (run.phase === 'running' || run.phase === 'ready'));
    // the blue light clears the way ahead; the convoy's own cars are held for
    if (ctx.blueLight) holdTraffic(run, [{ x: ctx.x + Math.sin(ctx.heading) * 25, z: ctx.z + Math.cos(ctx.heading) * 25 }, ctx, st.convoy[0], st.convoy[3]], 32, dt, st.boarded ? closureAhead(ESCORT_ROUTE, st.routeS, 45, 145) : null);
    // the VBD's buses are not the traffic's: with the blue light on, the street is closed to them from behind the motorcade
    // to well ahead, as for the march (one waiting at its stop on the Promenade filled the lane)
    run.hooks.vbd?.setClosure?.(ctx.blueLight && st.boarded ? { pts: closureAhead(ESCORT_ROUTE, Math.max(30, st.routeS - 60), 0, 420), r: 14 } : null);
    st.convoy.forEach((f, i) => placeBody(wf.bodies[i], f, cm.getGroundHeight(f.x, f.z, 'car')));
  },
  after(run, ctx, dt, cm) {
    const st = run.state.escort, wf = run.wf;
    placeConvoy(run.wf.convoy, st.convoy, cm, dt, !!run.blueLight);
    if (run.phase === 'done' || run.phase === 'failed' || run.phase === 'aborted') run.hooks.vbd?.setClosure?.(null);
    run.wf.posts.update(dt, ctx);
    const { hud } = wf, on = run.phase === 'ready' || run.phase === 'running', delay = st.boarded ? Math.round(escortDelay(st)) : 0;
    if (hud.root.hidden === on) hud.root.hidden = !on;
    hud.update(dt, {
      stats: { schedule: { text: `${delay > 0 ? '+' : ''}${delay} s`, tone: delay > 0 ? 'gold' : '' } },
      rows: {
        gap: { f: st.boarded ? 1 - st.gap / ESCORT.gapLost : 1, tone: st.gap > ESCORT.gapWarn ? 'bad' : st.gap > ESCORT.gapGood ? 'gold' : 'ok', low: st.gap > ESCORT.gapWarn, text: st.boarded ? `${Math.round(st.gap)} m` : '' },
        composure: { f: st.composure / 100, tone: st.composure < 35 ? 'bad' : 'info', text: String(Math.round(st.composure)) }
      }
    });
    if (on && st.last && st.lastAt !== wf.said) { wf.said = st.lastAt; if (ctx.t - st.lastAt < 4000) hudSay(st.last, '', 4); }
  }
};

// =========================================================================================================================
// 2. The march
const RANK = 5, RANK_GAP = 1.6, FILE_GAP = 1.25;
const SIGNS = ['FAIR TAXES', 'CLIMATE NOW', 'MORE FONDUE, FEWER HELICOPTERS'];

/** The banner and the placards' texture: drawn with t(), so in the player's language */
function drawAtlas() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#f4efe2'; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = '#c0301e'; g.fillRect(0, 0, 1024, 14); g.fillRect(0, 114, 1024, 14);
  const fit = (text, x, y, w, size) => {
    let s = size;
    do { g.font = `900 ${s}px Inter,sans-serif`; s -= 2; } while (g.measureText(text).width > w && s > 14);
    g.fillText(text, x, y);
  };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#1b1b1b';
  fit(t('DAVOS FOR THE DAVOSERS'), 512, 66, 980, 74);
  const colours = ['#ffe14f', '#bfe8c4', '#ffd0c0'];
  SIGNS.forEach((text, i) => {
    const x = i * 341;
    g.fillStyle = colours[i]; g.fillRect(x + 2, 130, 337, 250);
    g.fillStyle = '#1b1b1b';
    const words = t(text).split(' '), lines = [];
    let line = '';
    for (const w of words) { if ((line + ' ' + w).length > 11 && line) { lines.push(line); line = w; } else line = line ? `${line} ${w}` : w; }
    lines.push(line);
    lines.forEach((l, k) => fit(l, x + 170, 255 + (k - (lines.length - 1) / 2) * 56, 310, 52));
  });
  g.fillStyle = '#3b2c20'; g.fillRect(0, 400, 1024, 112); // (the sticks' colour)
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const STICK_UV = [0.5, 1 - 450 / 512];

/** A flat sign with both faces readable; (u0, v0)-(u1, v1) in the atlas */
function signGeometry(w, h, u0, v0, u1, v1, y, z = 0) {
  const front = new THREE.PlaneGeometry(w, h), back = new THREE.PlaneGeometry(w, h).rotateY(Math.PI);
  for (const g of [front, back]) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    g.translate(0, y, z);
  }
  return [front, back];
}
function stickGeometry(h, x, r = 0.025) {
  const g = new THREE.CylinderGeometry(r, r, h, 5);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, STICK_UV[0], STICK_UV[1]);
  return g.translate(x, h / 2, 0);
}
const mergeOwn = (parts) => {
  const m = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  for (const g of parts) g.dispose();
  return m;
};

function drumOf(audio) {
  const live = () => !!(audio && audio.enabled && audio.context && audio.context.state === 'running' && audio.mix);
  let noise = null;
  return {
    live,
    beat(vol = 0.3) {
      if (!live()) return;
      const c = audio.context, at = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(50, at + 0.1);
      g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
      o.connect(g).connect(audio.mix); o.start(at); o.stop(at + 0.18);
    },
    megaphone() {
      if (!live()) return;
      const c = audio.context, at = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'square'; o.frequency.value = 410;
      f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 2;
      g.gain.setValueAtTime(0.18, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
      o.connect(f).connect(g).connect(audio.mix); o.start(at); o.stop(at + 0.24);
    },
    roar(vol = 0.2, dur = 1.1) {
      if (!live()) return;
      const c = audio.context, at = c.currentTime;
      if (!noise) {
        noise = c.createBuffer(1, c.sampleRate * 1.2, c.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noise;
      f.type = 'bandpass'; f.frequency.value = 780; f.Q.value = 0.8;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.1); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
      s.connect(f).connect(g).connect(audio.mix); s.start(at, 0, dur);
    }
  };
}

const wefMarch = {
  // (js/missions.js hides the game's own controls while this is true: talking to the police liaison (answers 1 2 3); the march keeps them)
  ownControls: (run) => !!run.state?.march?.dialog,
  setup(run) {
    styleOnce('wf-css', CSS);
    const cm = run.hooks.controllerManager;
    const wf = run.wf = { people: [], placards: [], bodies: [], lastBar: -1, lastBeat: -1, called: -1, voices: new Voices(run.hooks.audio, getLanguage) };
    wf.voices.load('demo-');
    // the police liaison beside the street, who has a word with you (js/missions-data-wef.js LIAISON)
    wf.cast = new Cast(run, 1);
    wf.officer = wf.cast.add({ model: 'f04', female: true, outfit: 'kapoWinter', seed: 0.62 });
    wf.officer.shown = true;
    wf.officerY = drawnHeight(LIAISON.standX, LIAISON.standZ); // (on the drawn snow; asked once, she keeps her place)
    wf.officer.place(LIAISON.standX, LIAISON.standZ, Math.atan2(LIAISON.x - LIAISON.standX, LIAISON.z - LIAISON.standZ), () => wf.officerY);
    // the crowd
    const crowd = wf.crowd = peopleCrowd(MARCH.maxCount, { role: 'winter', farDistance: 45, castShadow: false });
    for (const m of crowd.meshes) run.group.add(m);
    for (let i = 0; i < MARCH.maxCount; i++) {
      const seed = ((i + 11) * 0.6180339) % 1, female = i % 2 === 0;
      const rig = new PersonRig({ seed, female, ...rollHairstyle(((i + 5) * 0.7548776) % 1, female), girth: 0.92 + ((i * 3) % 7) * 0.035, scale: 0.94 + ((i * 5) % 7) * 0.016, armSwing: 0.8 });
      wf.people.push({ rig, row: Math.floor(i / RANK), file: (i % RANK) - (RANK - 1) / 2, wob: (i * 2.4) % 6.28, y: 0, yAt: -1 });
    }
    // the banner and the placards
    const tex = wf.tex = drawAtlas();
    const mat = new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.85, side: THREE.FrontSide });
    const bannerGeo = mergeOwn([...signGeometry(4.6, 0.72, 0, 1 - 128 / 512, 1, 1, 2.0), stickGeometry(2.4, -2.3), stickGeometry(2.4, 2.3)]);
    wf.banner = new THREE.Mesh(bannerGeo, mat);
    wf.banner.frustumCulled = false;
    wf.banner.castShadow = true;
    run.group.add(wf.banner);
    const each = Math.ceil(MARCH.maxCount / 4 / SIGNS.length);
    wf.signMeshes = SIGNS.map((_, i) => {
      const u0 = (i * 341 + 2) / 1024, u1 = (i * 341 + 339) / 1024;
      const geo = mergeOwn([...signGeometry(0.72, 0.54, u0, 1 - 380 / 512, u1, 1 - 130 / 512, 2.3), stickGeometry(2.1, 0)]);
      const m = new THREE.InstancedMesh(geo, mat, each);
      m.frustumCulled = false;
      m.count = 0;
      m.castShadow = true;
      return m;
    });
    for (const m of wf.signMeshes) run.group.add(m);
    // the megaphone in the player's hand
    const megaphone = wf.megaphone = new THREE.Mesh(mergeOwn([painted(new THREE.CylinderGeometry(0.13, 0.04, 0.34, 10).rotateX(Math.PI / 2).translate(0, 0, 0.17), 0xf2f2f0), painted(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 6).translate(0, -0.1, 0.02), 0xd2232a)]), sceneryMaterial());
    megaphone.castShadow = true;
    run.group.add(megaphone);
    // snow, a tail car (the fence is the town's own gate across the Promenade, js/event-wef-gates.js)
    const sc = new Scenery(cm), smat = sceneryMaterial();
    for (const k of [50, 110, 170, 240, 320, 400]) {
      trailAt(MARCH_ROUTE, k, _tan);
      sc.snow(_tan.x + _tan.dz * 5.2, _tan.z - _tan.dx * 5.2, 1.4);
    }
    sc.snow(RALLY.x + 6, RALLY.z - 5, 1.8);
    run.group.add(sc.mesh(smat));
    wf.tailCar = run.storage(createPoliceCar());
    setLightbar(wf.tailCar.userData.lightbar, true);
    run.group.add(wf.tailCar);
    run.storage(run.group);
    wf.body = trafficBody(run);
    wf.drum = drumOf(run.hooks.audio);
    wefMarch.buildHud(run);
  },
  buildHud(run) {
    const wf = run.wf;
    wf.hud = missionPanel(run, { points: false, hidden: true, stats: [{ id: 'count', label: 'Marchers' }, { id: 'morale', label: 'Morale' }, { id: 'chant', label: 'Chant' }] });
    const ui = wf.ui = { beat: hudPanel(run, 'dock', 'act', 'wf-beat'), call: el('div', 'wf-call'), lane: el('div', 'wf-lane'), hit: el('em'), notes: [] };
    ui.lane.append(el('i'), ui.hit);
    for (let i = 0; i < 5; i++) { const u = el('u'); ui.lane.append(u); ui.notes.push(u); }
    ui.beat.append(ui.call, ui.lane);
    ui.beat.hidden = true;
    // the police liaison: the word and the three answers
    ui.liaison = speech(run, t('The police liaison'), { tone: 'info' });
    ui.answers = choiceCards(run, { onPick: (choice) => wefMarch.choose(run, choice) });
    ui.answers.root.classList.add('wf-answers');
    // the call and the liaison's answers in the register (js/actions.js): the call is the big touch button, the key
    // bar's Space and the pad's A (the jump button goes: Space calls); the answers are the cards' own buttons on a
    // touch screen, 1-3 in the key bar, the d-pad on a gamepad (up, right, down as the buttons stand)
    const talking = () => !!run.state?.march?.dialog;
    run.button('up', null);
    run.actions([
      { id: 'march-call', role: 'act', label: 'Call', icon: 'i-sound', keyboard: false, when: () => !talking(), run: () => wefMarch.call(run) },
      { id: 'march-stop', label: 'Stop and talk', keys: ['Digit1'], keyboard: false, touch: false, hint: false, pad: 'up', when: talking, run: () => wefMarch.choose(run, 'stop') },
      { id: 'march-sit', label: 'Sit-in, in the snow', keys: ['Digit2'], keyboard: false, touch: false, hint: false, pad: 'right', when: talking, run: () => wefMarch.choose(run, 'sit') },
      { id: 'march-back', label: 'Turn back to the agreed route', keys: ['Digit3'], keyboard: false, touch: false, hint: false, pad: 'down', when: talking, run: () => wefMarch.choose(run, 'back') },
      { kind: 'hint', kbd: ['1', '2', '3'], label: 'Answer', when: talking }
    ]);
  },
  call(run) {
    if (run.phase !== 'running' && run.phase !== 'ready') return;
    const since = run.wf.frameAt ? Math.min(0.05, (performance.now() - run.wf.frameAt) / 1000) : 0;
    const r = marchCall(run.state.march, { t: run.elapsed }, since);
    if (r?.grade === 'perfect' || r?.grade === 'good') wefMarch.shout(run);
  },
  /** The slogan through the megaphone, on the first beat of the call that sits; its other beats and a slogan nobody has recorded: a short blare */
  shout(run) {
    const wf = run.wf, bar = Math.floor((Math.floor(run.state.march.songT / MARCH_RHYTHM.beat + 0.5) - MARCH_RHYTHM.countIn) / 4), pair = Math.floor(bar / 2);
    if (bar >= 0 && bar % 2 === 0 && wf.called === pair) return;
    if (bar >= 0 && bar % 2 === 0 && wf.voices.say(`demo-${pair % MARCH_SLOGANS.length}-call`, 'megaphone', { gain: 0.9 })) { wf.called = pair; return; }
    wf.drum.megaphone();
  },
  choose(run, choice) {
    if (marchChoose(run.state.march, choice, { t: run.elapsed })) run.wf.drum.roar(0.14, 0.7);
  },
  key(run, e) {
    if (run.phase === 'intro') return;
    const st = run.state?.march;
    if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) wefMarch.call(run); }
    if (e.code === 'KeyF' || e.code === 'KeyG' || e.code === 'KeyT') { e.preventDefault(); e.stopImmediatePropagation(); }
    if (st?.dialog && !e.repeat) {
      const choice = { Digit1: 'stop', Digit2: 'sit', Digit3: 'back' }[e.code];
      if (choice) { e.preventDefault(); e.stopImmediatePropagation(); wefMarch.choose(run, choice); }
    }
  },
  reset(run) {
    const wf = run.wf;
    releaseTraffic(run);
    wf.camH = null;
    for (const p of wf.people) { p.rig.placed = false; p.yAt = -1; }
    wf.lastBar = -1; wf.lastBeat = -1; wf.said = null; wf.called = -1;
    wefMarch.pose(run, 0, run.hooks.controllerManager);
  },
  teardown(run) { releaseTraffic(run); },
  update(run, ctx, dt, cm) {
    const st = run.state.march, wf = run.wf, ent = cm.getActiveEntity();
    // nobody runs with a megaphone; the talk with the liaison holds everybody up
    const max = st.dialog || st.action?.kind === 'sit' ? 0 : MARCH.playerMax;
    ent.speed = clamp(ent.speed, -Math.min(2.5, max || 0), max);
    holdTraffic(run, [ctx, st.crowd, st.tail], 32, dt, closureAhead(MARCH_ROUTE, st.routeS, 30, 105));
    // the VBD's buses (js/vbd.js, not the traffic's): the march's street is closed to them from behind the crowd to
    // well ahead, so that none comes towards it; they wait short of it or are diverted
    run.hooks.vbd?.setClosure?.({ pts: [ctx, st.crowd, st.tail, ...closureAhead(MARCH_ROUTE, Math.max(0, st.routeS - 60), 0, 420)], r: 16 });
    wf.frameAt = performance.now();
    placeBody(wf.body, st.tail, cm.getGroundHeight(st.tail.x, st.tail.z, 'car'));
    wefMarch.chantBeats(run);
  },
  /** The drum on the beat, the crowd's roar on the answer */
  chantBeats(run) {
    const st = run.state.march, wf = run.wf, beat = MARCH_RHYTHM.beat;
    if (st.dialog) return;
    const b = Math.floor(st.songT / beat);
    if (b === wf.lastBeat) return;
    wf.lastBeat = b;
    const k = b - MARCH_RHYTHM.countIn;
    if (k < 0) { wf.drum.beat(0.12); return; }
    const bar = Math.floor(k / 4), inBar = k % 4;
    wf.drum.beat(inBar === 0 ? 0.3 : 0.18);
    if (bar % 2 === 1 && inBar === 0) {
      // (the louder the better the chant went)
      const spoken = wf.voices.say(`demo-${Math.floor(bar / 2) % MARCH_SLOGANS.length}-answer`, 'crowd', { gain: 0.35 + 0.65 * (st.morale / 100) });
      wf.drum.roar((0.08 + 0.2 * (st.morale / 100)) * (spoken ? 0.4 : 1), 1.3);
    }
  },
  pose(run, dt, cm) {
    const st = run.state.march, wf = run.wf, cam = run.hooks.cameraSystem.camera;
    const sit = st.action?.kind === 'sit' || st.arrived;
    let y = 0;
    const ground = () => y;
    wf.crowd.begin();
    wf.gameT = (wf.gameT || 0) + dt;
    const counts = wf.signMeshes.map(() => 0);
    const heldUp = st.dialog || st.action?.kind === 'stop';
    for (let i = 0; i < st.count; i++) {
      const p = wf.people[i], s = st.crowd.s - p.row * RANK_GAP;
      trailAt(st.trail, s, _tan);
      const nx = _tan.dz, nz = -_tan.dx, wob = Math.sin(wf.gameT * 0.7 + p.wob) * 0.18;
      const x = _tan.x + nx * (p.file * FILE_GAP + wob) + _tan.dx * Math.cos(p.wob) * 0.25, z = _tan.z + nz * (p.file * FILE_GAP + wob) + _tan.dz * Math.cos(p.wob) * 0.25;
      if (wf.gameT - p.yAt > 0.5 || p.yAt < 0) { p.y = cm.getGroundHeight(x, z, 'person'); p.yAt = wf.gameT + (i % 10) * 0.05; }
      y = p.y - (sit ? 0.5 : 0);
      const yaw = Math.atan2(_tan.dx, _tan.dz);
      p.rig.update(dt, x, z, yaw, ground);
      const d = cam ? Math.hypot(x - cam.position.x, z - cam.position.z) : 0;
      wf.crowd.add(p.rig, d);
      // every fourth marcher carries a placard (not the banner's front rank)
      if (p.row > 0 && i % 4 === 0) {
        const kind = (i >> 2) % SIGNS.length, m = wf.signMeshes[kind], n = counts[kind];
        if (n < m.instanceMatrix.count) {
          const hop = heldUp ? 0 : Math.sin(wf.gameT * 3 + p.wob) * 0.05;
          _e.set(0, yaw, Math.sin(wf.gameT * 2 + p.wob) * 0.08);
          _q.setFromEuler(_e);
          _m.compose(_pos.set(x + nx * 0.28, y + 0.1 + hop, z + nz * 0.28), _q, _one);
          m.setMatrixAt(n, _m);
          counts[kind]++;
        }
      }
    }
    wf.crowd.end();
    wf.signMeshes.forEach((m, k) => { m.count = counts[k]; m.instanceMatrix.needsUpdate = true; });
    // the banner, across the front rank
    trailAt(st.trail, st.crowd.s + 0.5, _tan);
    const by = cm.getGroundHeight(_tan.x, _tan.z, 'person');
    wf.banner.position.set(_tan.x, by - (sit ? 0.5 : 0), _tan.z);
    wf.banner.rotation.y = Math.atan2(_tan.dx, _tan.dz);
    // the tail car
    const f = st.tail, cy = cm.getGroundHeight(f.x, f.z, 'car');
    wf.tailCar.position.set(f.x, cy, f.z);
    wf.tailCar.rotation.y = Math.atan2(f.dx, f.dz);
    for (const w of wf.tailCar.userData.wheels) w.rotation.x += f.v * dt / 0.35;
    // the megaphone at the player's mouth
    const ent = cm.getActiveEntity(), h = ent.heading, up = 1.42;
    wf.megaphone.position.set(ent.position.x + Math.sin(h) * 0.32 + Math.cos(h) * -0.18, ent.position.y + up, ent.position.z + Math.cos(h) * 0.32 - Math.sin(h) * -0.18);
    wf.megaphone.rotation.set(0, h, 0);
  },
  /** The liaison: turned to you while you are near, talking while the question stands */
  officer(wf, st, ctx, dt) {
    const f = wf.officer, near = Math.hypot(ctx.x - f.x, ctx.z - f.z) < 14;
    f.mood(st.dialog ? 'talk' : 'idle');
    f.step(dt, f.x, f.z, near ? f.yaw + clamp(wrapAngle(Math.atan2(ctx.x - f.x, ctx.z - f.z) - f.yaw), -2.4 * dt, 2.4 * dt) : f.yaw, () => wf.officerY);
    if (near) f.look(dt, _pos.set(ctx.x, ctx.y + 1.6, ctx.z), 0.9);
    wf.cast.flush();
  },
  after(run, ctx, dt, cm) {
    const st = run.state.march, wf = run.wf, ui = wf.ui;
    if (run.phase === 'done' || run.phase === 'failed' || run.phase === 'aborted') run.hooks.vbd?.setClosure?.(null); // (the street opens again)
    wefMarch.pose(run, dt, cm);
    wefMarch.officer(wf, st, ctx, dt);
    followCamera(run, ctx, dt, 26, 13, 2);
    const on = run.phase === 'ready' || run.phase === 'running', talk = on && !!st.dialog;
    wf.hud.root.hidden = !on; ui.beat.hidden = !on || talk;
    wf.hud.update(dt, { stats: { count: String(st.count), morale: { text: String(Math.round(st.morale)), tone: st.morale < 35 ? 'bad' : '' }, chant: `${Math.round(chantQuality(st) * 100)} %` } });
    // the lane: the notes come in from the right to the white line
    const chart = st.game.chart;
    let n = st.game.next;
    for (const u of ui.notes) {
      const note = chart[n];
      if (note && note.t - st.songT < 3.4 && !st.dialog) {
        u.style.display = '';
        u.style.transform = `translateX(${Math.round(28 + (note.t - st.songT) * 95)}px)`;
        n++;
      } else u.style.display = 'none';
    }
    // the slogan: the call while you call, the answer in the next bar
    const k = Math.floor(st.songT / MARCH_RHYTHM.beat) - MARCH_RHYTHM.countIn;
    if (k >= 0) {
      const bar = Math.floor(k / 4), pair = MARCH_SLOGANS[Math.floor(bar / 2) % MARCH_SLOGANS.length], resp = bar % 2 === 1;
      setText(ui.call, t(pair[resp ? 1 : 0]));
      ui.beat.classList.toggle('is-resp', resp);
    } else setText(ui.call, t('Get ready …'));
    // (how the last call sat, at the end of the lane)
    const hit = st.lastHit && ctx.t - st.lastHitAt < 500 ? st.lastHit : '';
    setText(ui.hit, hit ? t({ perfect: 'Perfect!', good: 'Good', off: 'Off the beat' }[hit]) : '');
    ui.lane.dataset.tone = { perfect: 'gold', good: 'ok', off: 'bad' }[hit] || '';
    if (on && st.say && st.sayAt !== wf.said) { wf.said = st.sayAt; if (ctx.t - st.sayAt < 4000) hudSay(st.say, '', 4); }
    // the liaison's three answers
    if (talk !== !!wf.talk) {
      wf.talk = talk;
      if (!talk) { ui.liaison.hush(); ui.answers.hide(); return; }
      ui.liaison.say(st.dialog.reason === 'stray' ? 'You have left the registered route, and the fence is that way. What now?' : msg('The crowd wants to go on to the fence. The permit ends at the rally point. How do you answer?', 'Die Menge will weiter bis zum Zaun. Die Bewilligung endet beim Kundgebungsplatz. Was antwortest du?'), { seconds: 0 });
      ui.answers.show({ items: [{ id: 'stop', label: 'Stop and talk', key: '1' }, { id: 'sit', label: 'Sit-in, in the snow', key: '2' }, { id: 'back', label: 'Turn back to the agreed route', key: '3' }] });
    }
  }
};

export const WEF_FEATURES = { wefEscort, wefMarch };
export { escortScore, marchScore };
