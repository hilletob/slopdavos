import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';
import { VEHICLES, particles, lump } from './missions-kit.js';
import { CameraShake, FX_SHARE, SlideSound } from './missions-fx.js';
import { snowHud } from './missions-snowhud.js';
import { msg } from './messages.js';
import { createPloughLorry } from './lorry.js';
import { PLOUGH_LORRY, lorryLamps } from './lorry-shape.js';
import { releaseVehicle } from './hijack.js';
import { routePoint } from './missions-data-work.js';
import {
  PLOUGH, PLOUGH_JOINTS, PLOUGH_JUNCTIONS, createPloughRoute, createPloughGrid, resetPloughGrid, createPoles, laneShare,
  stepPlough, poleHits, jointCrossed, buriedJunction, boxesOverlap, roadPose, zoneAt, bladeGeometry, buriedText,
  driftAhead, throughDrift, stepRun, endOfWay, ploughAhead, ploughCost
} from './missions-data-plough.js';

// js/missions-plough.js
// (hud-kit)
// The runtime of the snow plough over the Wolfgang (js/missions-data-plough.js; js/missions.js takes PLOUGH_FEATURES into
// its FEATURES):
//   the lorry  — registered in js/missions-work.js VEHICLES as `plough`, worn by the player's car through workVehicle:
//                js/lorry.js' cab-over lorry in the municipal orange, the salt spreader on its frame with its spinner
//                turning behind, the reversible blade on its push frame in front (it swings to the throw side and
//                lifts), the plough lamps beside the windscreen's foot, the beacons and work lamps on the cab's roof,
//                the flags at the blade's ends; twin tyres behind.
//                The car's own two headlamp spots move onto the plough lamps for the run (no light more for the shaders).
//   plough     — the snow map along the Prättigauerstrasse as 34 meshes of 64 m (a vertex a cell: the snow's depth its
//                height, the cleared asphalt dark and wet), the snow poles on the verges (one instanced draw; knocked
//                ones lie in the snow), the yellow-black plough markers at the Totalpbach bridge's joints, the sign at
//                the Passhöhe; the blade's spray (js/missions-fx.js particles); the keys V (swing) and F (lift); the
//                penalties; the oncoming traffic eased to the kerb and kept rolling past the blade.
// Everything goes with the run's group and its cleanups.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, ...o });
const boxAt = (w, h, l, hex, x, y, z, rx = 0, ry = 0, rz = 0) => painted(new THREE.BoxGeometry(w, h, l), hex).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const cylAt = (r0, r1, h, seg, hex, x, y, z, rx = 0, rz = 0) => painted(new THREE.CylinderGeometry(r0, r1, h, seg), hex).rotateX(rx).rotateZ(rz).translate(x, y, z);

// --- The plough lorry ------------------------------------------------------------------------------------------------
// A 2-axle municipal lorry of the 18-tonne class as the Kanton runs on its passes: js/lorry.js createPloughLorry(), built
// after photographs of Swiss ones, with the salt spreader on its frame and the 3.9 m reversible blade on the bumper.
const ORANGE = 0xf07d1a, BLACK = 0x17181a, GREY = 0x5d6267, YELLOW = 0xf2c200;

function buildPloughModel() {
  const { group, wheels, light, blade, spinner } = createPloughLorry({ bladeZ: PLOUGH.bladeAhead, bladeHalf: PLOUGH.bladeHalf });
  return {
    group, wheels, blade, spinner,
    drive: { speed: 16.5, reverseSpeed: 3.5, acceleration: 1.9, powerSpeed: 8, rolling: 0.25, drag: 0.0009, coast: 0.6, brake: 6.5, wheelbase: 3.1, grip: 7, cornering: 5.2 },
    dims: { halfW: 1.25, halfL: 3.3, top: 3.3, mass: 14000 }, chase: [13, 4.8], label: 'Snow plough',
    // (the player car's lamps; the beacons turn and the work lamps are lit while somebody drives it)
    pose(_, car) {
      const s = car.carState?.value, l = car.lampState?.value;
      if (s) light(s.x, s.y, s.z, lorryLamps((l?.x ?? 1) > 0.5, { high: l?.y > 0.5, reverse: s.w > 0.5, beacon: true, work: true }));
    }
  };
}
VEHICLES.plough = buildPloughModel;

// --- The snow map as meshes of 64 m ------------------------------------------------------------------------------------
const CHUNK = 64;
const SNOW = new THREE.Color(0.9, 0.92, 0.96), WET = new THREE.Color(0.045, 0.048, 0.055), SALTED = new THREE.Color(0.16, 0.16, 0.17);
const LIFT = 0.035;

class SnowRoad {
  constructor(grid, route, groundY) {
    this.grid = grid;
    this.group = new THREE.Group();
    this.group.name = 'PloughSnow';
    this.material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.88 });
    this.chunks = [];
    const { cols, rows } = grid, pt = {};
    this.base = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      routePoint(route, (i + 0.5) * grid.cs, (j + 0.5) * grid.cd - grid.half, pt);
      this.base[k] = groundY(pt.x, pt.z) + LIFT;
    }
    for (let c0 = 0; c0 < cols - 1; c0 += CHUNK) {
      const c1 = Math.min(cols - 1, c0 + CHUNK), n = (c1 - c0 + 1) * rows;
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      const w = c1 - c0 + 1;
      for (let j = 0; j < rows; j++) for (let i = c0; i <= c1; i++) {
        routePoint(route, (i + 0.5) * grid.cs, (j + 0.5) * grid.cd - grid.half, pt);
        const v = j * w + (i - c0);
        pos[v * 3] = pt.x; pos[v * 3 + 2] = pt.z;
      }
      // (s along the road and d to its left: the faces' winding so that they look up)
      const idx = new Uint16Array((w - 1) * (rows - 1) * 6);
      let q = 0;
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < w - 1; i++) {
        const k = j * w + i;
        idx.set([k, k + 1, k + w, k + 1, k + w + 1, k + w], q);
        q += 6;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const mesh = new THREE.Mesh(geo, this.material);
      mesh.receiveShadow = true;
      mesh.name = `PloughSnow${c0}`;
      const chunk = { c0, c1, w, mesh, dirty: false, normals: false };
      this.chunks.push(chunk);
      this.group.add(mesh);
      this.fill(chunk, 0, rows - 1);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      geo.boundingSphere.radius += 2;
    }
    this.flip();
    this.normalT = 0;
  }
  /** Turns the faces up if the frame's winding put them down (decided once, on the first chunk) */
  flip() {
    const geo = this.chunks[0].mesh.geometry, n = geo.attributes.normal;
    let up = 0;
    for (let v = 0; v < n.count; v += 7) up += n.getY(v);
    if (up >= 0) return;
    for (const c of this.chunks) {
      const idx = c.mesh.geometry.index.array;
      for (let q = 0; q < idx.length; q += 3) { const t = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = t; }
      c.mesh.geometry.index.needsUpdate = true;
      c.mesh.geometry.computeVertexNormals();
    }
  }
  fill(chunk, j0, j1) {
    const g = this.grid, geo = chunk.mesh.geometry, pos = geo.attributes.position.array, col = geo.attributes.color.array;
    for (let j = Math.max(0, j0); j <= Math.min(g.rows - 1, j1); j++) for (let i = chunk.c0; i <= chunk.c1; i++) {
      const k = j * g.cols + i, v = j * chunk.w + (i - chunk.c0), h = g.h[k];
      // (the outermost rows ease down to the ground: no dark cliff at the map's edge)
      const rim = Math.min(j, g.rows - 1 - j, i, g.cols - 1 - i);
      pos[v * 3 + 1] = this.base[k] + (rim === 0 ? -0.03 : rim === 1 ? h * 0.35 : rim === 2 ? h * 0.75 : h);
      if (h < PLOUGH.clearAt) _c.copy(WET).lerp(SALTED, clamp(h / PLOUGH.clearAt, 0, 1) * 0.5 + 0.15 * hash(k));
      else if (h < 0.1) _c.copy(SALTED).lerp(SNOW, (h - PLOUGH.clearAt) / 0.04);
      else _c.copy(SNOW).multiplyScalar(0.94 + 0.06 * hash(k));
      col[v * 3] = _c.r; col[v * 3 + 1] = _c.g; col[v * 3 + 2] = _c.b;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    chunk.normals = true;
  }
  /** Takes the grid's changes (each frame); the normals of the changed chunks at most ten times a second */
  update(dt, force = false) {
    const d = this.grid.dirty;
    if (d) {
      this.grid.dirty = null;
      for (const c of this.chunks) if (c.c1 >= d.i0 - 1 && c.c0 <= d.i1 + 1) this.fill(c, d.j0 - 1, d.j1 + 1);
    }
    this.normalT += dt;
    if (force || this.normalT > 0.1) {
      this.normalT = 0;
      for (const c of this.chunks) if (c.normals) { c.normals = false; c.mesh.geometry.computeVertexNormals(); }
    }
  }
}

// --- The snow poles, the joints' markers, the pass sign -------------------------------------------------------------------
function poleGeometry() {
  const p = [];
  for (let i = 0; i < 8; i++) p.push(cylAt(0.028, 0.028, 0.25, 6, i % 2 ? BLACK : ORANGE, 0, 0.125 + i * 0.25, 0));
  return mergeGeometries(p);
}
function markerGeometry() {
  // a yellow and black plough marker: the post, the plate with its stripes facing the road both ways
  const p = [cylAt(0.04, 0.04, 1.5, 8, GREY, 0, 0.75, 0)];
  for (let i = 0; i < 5; i++) p.push(boxAt(0.32, 0.12, 0.03, i % 2 ? BLACK : YELLOW, 0, 1.25 + i * 0.12, 0, 0, 0, i % 2 ? 0 : 0));
  return mergeGeometries(p);
}
function signTexture(lines) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#111'; x.lineWidth = 10; x.strokeRect(14, 14, 484, 228);
  x.fillStyle = '#111'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 92px system-ui, sans-serif'; x.fillText(lines[0], 256, 100);
  x.font = '700 58px system-ui, sans-serif'; x.fillText(lines[1], 256, 186);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const PASS_SIGN = { s: 2124, d: -6.6 };

const plough = {
  setup(run) {
    const cm = run.hooks.controllerManager, car = cm.entities.car;
    const route = createPloughRoute();
    const grid = createPloughGrid(route);
    const ground = (x, z) => cm.getGroundHeight(x, z, 'car');
    const snow = new SnowRoad(grid, route, ground);
    run.group.add(snow.group);
    // the snow poles
    const poles = createPoles(route);
    const poleMesh = new THREE.InstancedMesh(poleGeometry(), vertexMat({ roughness: 0.5 }), poles.length);
    poleMesh.castShadow = true;
    poleMesh.frustumCulled = false;
    const pt = {};
    for (const pole of poles) {
      routePoint(route, pole.s, pole.d, pt);
      pole.x = pt.x; pole.z = pt.z; pole.y = ground(pt.x, pt.z); pole.heading = pt.heading;
    }
    run.group.add(run.storage(poleMesh));
    // the markers at the joints, both verges; the sign at the Passhöhe
    const markers = [];
    for (const j of PLOUGH_JOINTS) for (const side of [-1, 1]) { routePoint(route, j, side * 5.4, pt); markers.push(markerGeometry().rotateY(pt.heading).translate(pt.x, ground(pt.x, pt.z), pt.z)); }
    const markerMesh = new THREE.Mesh(mergeGeometries(markers), vertexMat({ roughness: 0.5 }));
    markerMesh.castShadow = true;
    run.group.add(markerMesh);
    routePoint(route, PASS_SIGN.s, PASS_SIGN.d, pt);
    const sign = new THREE.Group();
    const posts = new THREE.Mesh(mergeGeometries([cylAt(0.045, 0.045, 2.6, 8, GREY, -0.75, 1.3, 0), cylAt(0.045, 0.045, 2.6, 8, GREY, 0.75, 1.3, 0)]), vertexMat());
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.0).translate(0, 2.1, 0.05), new THREE.MeshStandardNodeMaterial({ map: signTexture(['Wolfgang', '1631 m ü. M.']), roughness: 0.6 }));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.0).rotateY(Math.PI).translate(0, 2.1, 0.03), new THREE.MeshStandardNodeMaterial({ map: signTexture(['Wolfgang', 'Pass 1631 m']), roughness: 0.6 }));
    sign.add(posts, face, back);
    sign.position.set(pt.x, ground(pt.x, pt.z), pt.z);
    sign.rotation.y = pt.heading + Math.PI; // (its face to the lorry coming up)
    run.group.add(sign);
    run.work = { route, grid, snow, poles, poleMesh, hud: snowHud(run, { road: true, drift: 'Snow drift: take a run at it' }), shake: new CameraShake(), sound: new SlideSound(run.audio?.audio, 'blade', { name: 'plough-blade', level: 0.26 }), deep: 0, pose: {}, prevBladeS: null, lastHit: new Map(), spawnAcc: 0, buriedNow: new Set(), wasUp: true, lit: () => 0.62 };
    // the keys: V swings the blade, F lifts it (the capture listener, key(), swallows them: F would get out, V turn the camera);
    // getting out (F) leaves the key bar and the touch buttons for the run
    run.button('use', null);
    run.actions([
      { id: 'plough-side', label: 'Swing the blade', touchLabel: 'Blade side', icon: 'i-chute', keys: ['KeyV'], keyboard: false, pad: 'right', run: () => plough.swing(run) },
      { id: 'plough-lift', kind: 'toggle', label: 'Lift the blade', touchLabel: 'Lift', icon: 'i-tiller', keys: ['KeyF'], keyboard: false, pad: 'left', state: () => !run.state?.lowered, run: () => plough.lift(run) }
    ]);
    // the car's two headlamp spots onto the plough lamps for the run (the T3's are hidden with it)
    const v = run.vehicle;
    if (v && car.headLights) {
      const saved = { lightSpec: car.lightSpec, parents: car.headLights.map((s) => [s.parent, s.target.parent]) };
      for (const s of car.headLights) v.group.add(s, s.target);
      car.lightSpec = PLOUGH_LORRY.lamps;
      car._highBeam = undefined; // (placed afresh at the plough lamps: js/controllers.js updateVehicleLights)
      run.cleanups.push(() => {
        car.headLights.forEach((s, i) => { const [p, pt2] = saved.parents[i]; p?.add(s); pt2?.add(s.target); });
        car.lightSpec = saved.lightSpec;
        car._highBeam = undefined;
      });
    }
    plough.placePoles(run);
  },
  reset(run) {
    const w = run.work;
    resetPloughGrid(w.grid);
    w.snow.update(0, true);
    for (const p of w.poles) p.hit = false;
    plough.placePoles(run);
    w.prevBladeS = null;
    w.lastHit.clear();
    w.buriedNow.clear();
    w.deep = 0;
    run.workParticles?.clear();
    const car = run.hooks.controllerManager.entities.car;
    car.speed = 0;
  },
  teardown(run) { plough.releaseTraffic(run); },
  key(run, e) {
    if (run.phase === 'intro' || e.repeat) return;
    if (e.code === 'KeyV') { e.preventDefault(); e.stopImmediatePropagation(); plough.swing(run); }
    else if (e.code === 'KeyF') { e.preventDefault(); e.stopImmediatePropagation(); plough.lift(run); }
  },
  swing(run) { if (run.state) run.state.side = -run.state.side; },
  lift(run) { if (run.state) run.state.lowered = !run.state.lowered; },
  placePoles(run) {
    const w = run.work, m = w.poleMesh;
    w.poles.forEach((p, i) => {
      // (a knocked pole lies over, out towards its verge)
      _e.set(0, p.heading, p.hit ? -p.side * 1.35 : 0);
      _q.setFromEuler(_e);
      m.setMatrixAt(i, _m.compose(_p.set(p.x, p.y + (p.hit ? 0.05 : -0.1), p.z), _q, _s.set(1, 1, 1)));
    });
    m.instanceMatrix.needsUpdate = true;
  },
  update(run, ctx, dt, cm) {
    const w = run.work, st = run.state, car = cm.entities.car, v = run.vehicle;
    const P = PLOUGH;
    const pose = roadPose(w.route, car.position.x, car.position.z, car.heading, w.pose);
    const speed = car.speed || 0;
    st.s = pose.s; st.d = pose.d; st.up = pose.up;
    st.moving = Math.abs(speed) > 1;
    st.roadThrow = st.zoneFast = st.jointAhead = false;
    st.junctionAhead = null;
    const running = run.phase === 'running';
    const b = bladeGeometry(pose, pose.a, st.side);
    if (live(run) && ctx.mode === 'car') {
      const out = stepPlough(w.grid, pose, pose.a, speed, st.lowered, st.side, dt);
      // the throw: onto the road (the blade swung the wrong way), or far over the verge by the houses
      if (out.vol > 0 && out.onRoad / out.vol > 0.5 && Math.abs(Math.cos(pose.a)) > 0.8) { // (turning round one cannot help it)
        st.roadThrow = true;
        if (running) st.roadSec += dt;
      }
      if (st.lowered && speed > P.zoneSpeed && zoneAt(b.c.s) && Math.abs(pose.d) < 6) {
        st.zoneFast = true;
        if (running) st.zoneSec += dt;
      }
      // the bridge joints
      if (w.prevBladeS != null && st.lowered && Math.abs(speed) > P.jointSpeed && Math.abs(pose.d) < 6) {
        const j = jointCrossed(w.prevBladeS, b.c.s);
        if (j != null && running) {
          st.joints++;
          w.hud.flash('The blade hit the bridge joint!', 'is-bad', 2);
          run.audio?.thump?.(); w.shake.kick(0.035, { seconds: 0.5 });
          car.speed *= 0.6;
        }
      }
      const dir = pose.up ? 1 : -1;
      if (st.lowered && Math.abs(pose.d) < 6) st.jointAhead = PLOUGH_JOINTS.some((j) => (j - b.c.s) * dir > 0 && (j - b.c.s) * dir < 45);
      // the side roads on the throw side (the wall's side of the road)
      const wallSide = Math.sign(b.lv * st.side) || 1;
      if (st.lowered && Math.abs(pose.d) < 6) {
        const jn = PLOUGH_JUNCTIONS.find((j) => j.side === wallSide && (j.s - b.c.s) * dir > 3 && (j.s - b.c.s) * dir < 50);
        if (jn) st.junctionAhead = jn.name;
      }
      const buried = buriedJunction(out.wall);
      if (buried) {
        const key = `${buried.s}:${pose.up ? 'up' : 'down'}`;
        if (!w.buriedNow.has(key) && running) {
          w.buriedNow.add(key);
          st.buried++;
          w.hud.flash(buriedText(buried.name), 'is-bad', 2.2);
        }
      }
      // the snow poles
      const hits = poleHits(w.poles, pose, pose.a, st.side, Math.abs(speed) * dt);
      if (hits.length) {
        plough.placePoles(run);
        if (running) {
          st.poles += hits.length;
          w.hud.flash('Snow pole knocked down!', 'is-bad', 1.6);
        }
      }
      // the drifts: they hold the lorry, at speed it goes through in a cloud
      const deep = st.lowered && speed > 0.2 && Math.abs(pose.d) < 7 ? driftAhead(w.grid, b) : 0;
      w.deep += (deep - w.deep) * Math.min(1, dt / 0.12);
      if (deep > 0) {
        car.speed = throughDrift(speed, deep, dt);
        if (speed > 5) { w.shake.kick(0.004 + 0.0011 * speed * deep, { seconds: 0.2 }); plough.burst(run, car, speed, deep, dt); }
      }
      st.stuckNow = st.lowered && !!st.drift && st.slowed && Math.abs(speed) < 1.5 && !st.through[st.drift];
      if (running) {
        const way = st.s >= P.passS && !st.judged[`${P.sections.length - 2}u`] ? endOfWay(st, w.grid, true) : st.home && !st.judged['0d'] ? endOfWay(st, w.grid, false) : stepRun(st, w.grid, b.c.s, pose.up, speed);
        if (way) plough.tell(run, way);
      }
      if (out.vol > 0) plough.spray(run, car, out, dt);
      w.sound.set(st.lowered && Math.abs(speed) > 0.6 ? clamp(Math.abs(speed) / 13, 0.12, 1) * (out.vol > 0 ? 1 : 0.8) : 0, 0.75 + Math.abs(speed) / 26);
      st.offLane = pose.up ? pose.d > -1.0 || pose.d < -3.8 : pose.d < 1.0 || pose.d > 3.8;
      plough.traffic(run, car, dt, running);
    }
    if (pose.up !== w.wasUp) { w.wasUp = pose.up; w.buriedNow.clear(); }
    w.prevBladeS = b.c.s;
    st.north = laneShare(w.grid, 1);
    st.south = laneShare(w.grid, 2);
    w.snow.update(dt);
    w.hud.update(dt, { points: Math.max(0, st.points - ploughCost(st)), mult: Math.min(P.chainMax, st.chain + 1), left: st.chain / P.chainMax, ahead: ploughAhead(st, b.c.s, pose.up, Math.sign(st.side) || -1) });
    if (v?.blade) {
      // the blade swings to its side and lifts; the spinner turns while the lorry moves
      const yaw = st.side * PLOUGH.bladeAngle;
      v.blade.rotation.y += (yaw - v.blade.rotation.y) * Math.min(1, dt * 3);
      const y = st.lowered ? 0 : 0.38;
      v.blade.position.y += (y - v.blade.position.y) * Math.min(1, dt * 4);
      v.spinner.rotation.y += dt * (Math.abs(speed) > 0.5 ? 14 : 1.5);
    }
  },
  after(run, ctx, dt) {
    if (run.disposed) return;
    run.work.shake.apply(ctx.camera, dt);
    run.workParticles?.update(dt, ctx.camera);
  },
  /** What the sections and the drifts brought */
  tell(run, e) {
    const w = run.work;
    if (e.kind === 'clean') w.hud.flash(msg('Clean section ×{m} +{n}', 'Sauberer Abschnitt ×{m} +{n}', { m: e.chain, n: e.got }), e.chain >= 4 ? 'is-gold' : 'is-good', 1.8);
    else if (e.kind === 'section') w.hud.flash('Section not clean: the chain starts again', '', 1.6);
    else if (e.kind === 'drift') { w.hud.flash(msg('Through the drift! +{n}', 'Durch die Wehe! +{n}', { n: e.got }), 'is-gold', 1.6); run.audio?.thump?.(0.5); }
    else if (e.kind === 'stuck') { w.hud.flash('Stuck in the drift!', 'is-bad', 1.8); run.audio?.thump?.(0.7); }
  },
  /** A drift bursting over the blade and round the cab */
  burst(run, car, speed, deep, dt) {
    const w = run.work, pb = particles(run), h = car.heading, fx = Math.sin(h), fz = Math.cos(h), lx = fz, lz = -fx, lit = w.lit();
    w.burstAcc = (w.burstAcc || 0) + Math.min(1, deep * 1.8) * speed * 9 * FX_SHARE * dt;
    while (w.burstAcc >= 1) {
      w.burstAcc--;
      const side = (Math.random() - 0.5) * 2, up = 1.5 + Math.random() * 0.3 * speed;
      pb.spawn({ x: car.position.x + fx * 4.2 + lx * side * 1.7, y: car.position.y + 0.5 + Math.random() * 0.6, z: car.position.z + fz * 4.2 + lz * side * 1.7, vx: fx * speed * 0.7 + lx * side * (2 + speed * 0.35), vy: up, vz: fz * speed * 0.7 + lz * side * (2 + speed * 0.35), gravity: 6, drag: 0.9, life: 0.9 + 0.6 * Math.random(), size0: 0.4, size1: 2.4, alpha: 0.55, r: 0.9 * lit, g: 0.94 * lit, b: lit, kind: 'lump' });
    }
  },
  /** The snow leaving the blade's trailing end in an arc onto the wall */
  spray(run, car, out, dt) {
    const w = run.work, pb = particles(run);
    w.spawnAcc += Math.min(1.8, out.vol / Math.max(dt, 1e-3) / 1.2) * (40 + 3 * Math.abs(car.speed || 0)) * FX_SHARE * dt;
    if (w.spawnAcc < 1) return;
    const st = run.state, h = car.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    const across = PLOUGH.bladeHalf * Math.cos(PLOUGH.bladeAngle), back = PLOUGH.bladeHalf * Math.sin(PLOUGH.bladeAngle);
    const o = { x: car.position.x + fx * (PLOUGH.bladeAhead - back) + lx * st.side * across, y: car.position.y + 0.9, z: car.position.z + fz * (PLOUGH.bladeAhead - back) + lz * st.side * across };
    const tgt = routePoint(w.route, out.wall.s, out.wall.d);
    const gy = run.hooks.controllerManager.getGroundHeight(tgt.x, tgt.z, 'car');
    while (w.spawnAcc >= 1) {
      w.spawnAcc--;
      const b = { x: tgt.x + (Math.random() - 0.5) * 1.6, y: gy + 0.4, z: tgt.z + (Math.random() - 0.5) * 1.6 };
      // (faster, the snow stands off the blade in a higher arc)
      lump(pb, o, b, 0.35 + Math.random() * 0.25 + out.far * 0.14, { size: 0.24, grow: 0.5 + out.far * 0.35, alpha: 0.7, r: 0.9 * w.lit(), g: 0.94 * w.lit(), bl: w.lit() });
    }
  },
  /** The traffic round the plough: what comes towards it eases to its kerb and slows, keeps rolling; a car that stands in
   *  front of the blade for long goes back to the traffic's pool (it reappears out of view); hitting one costs */
  traffic(run, car, dt, running) {
    const tr = run.hooks.traffic, w = run.work, st = run.state;
    if (!tr) return;
    const h = car.heading, fx = Math.sin(h), fz = Math.cos(h);
    const me = { x: car.position.x + fx * 0.45, z: car.position.z + fz * 0.45, h, halfW: 1.3, halfL: 3.4 };
    const now = performance.now();
    for (const list of [tr.cars, tr.buses, tr.bikes]) {
      for (const veh of list || []) {
        if (!veh.edge || veh.held) continue;
        const dx = veh.x - car.position.x, dz = veh.z - car.position.z;
        if (Math.abs(dx) > 130 || Math.abs(dz) > 130) { letGo(veh); continue; }
        const ahead = dx * fx + dz * fz, side = dx * fz - dz * fx;
        const facing = Math.sin(veh.yaw) * fx + Math.cos(veh.yaw) * fz;
        // (nobody drives ahead of the plough up the uncleared lane: far off, out of its light, such a one is gone)
        if (facing > 0.5 && ahead > (run.phase === 'running' ? 58 : 6) && ahead < 130 && Math.abs(side) < 9 && !veh.bus) { letGo(veh); veh.speed = 0; releaseVehicle(veh); continue; }
        if (Math.abs(dx) > 70 || Math.abs(dz) > 70) { letGo(veh); continue; }
        // a collision
        if (Math.abs(ahead) < 9 && Math.abs(side) < 5 && boxesOverlap(me, { x: veh.x, z: veh.z, h: veh.yaw, halfW: veh.halfWidth || 0.9, halfL: veh.half || 2.2 })) {
          const last = w.lastHit.get(veh) || -1e9;
          if (now - last > 3000 && running && Math.abs(car.speed || 0) + (veh.speed || 0) > 1.2) {
            st.hits++;
            w.hud.flash('You hit a car!', 'is-bad', 2);
            run.audio?.thump?.(); w.shake.kick(0.03, { seconds: 0.5 });
          }
          w.lastHit.set(veh, now);
        }
        if (facing > -0.5 || ahead < -4 || ahead > 65 || veh.conn) { letGo(veh); continue; }
        // oncoming: steers over to the kerb and passes slowly (js/traffic.js drives it there itself: v.aside, v.slow)
        veh._ploughMet = true;
        if (!veh.bus) veh.aside = 0.7;
        veh.slow = ahead < 25 ? 6 : 10;
        veh._plough = (veh._plough || 0) + (veh.speed < 0.4 && ahead < 35 && Math.abs(side) < 4 ? dt : -dt);
        if (veh._plough < 0) veh._plough = 0;
        if (veh._plough > 2.5) {
          letGo(veh);
          veh.conn = veh.trail = veh.commit = veh.move = null;
          veh.speed = 0;
          releaseVehicle(veh);
        }
      }
    }
  },
  releaseTraffic(run) {
    const tr = run.hooks.traffic;
    if (!tr) return;
    for (const list of [tr.cars, tr.buses, tr.bikes]) for (const veh of list || []) letGo(veh);
  }
};

/** An oncoming vehicle that has passed: back to the middle of its lane and its own speed */
function letGo(veh) {
  veh._plough = 0;
  if (!veh._ploughMet) return;
  veh._ploughMet = false;
  veh.aside = 0;
  veh.slow = Infinity;
}

export const PLOUGH_FEATURES = { plough };
