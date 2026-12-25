import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { t } from './i18n.js';
import { boardPlace, sponsorBoards } from './sponsor-boards.js';
import { painted } from './missions-props.js';
import { VEHICLES, createToast, particles, lump } from './missions-kit.js';
import { createBioLorry } from './lorry.js';
import { BIO_LORRY, CAB, lorryLamps } from './lorry-shape.js';
import { QUAD_MODEL, QUAD_PAINTS, createQuad, setQuadLamps } from './quad.js';
import {
  QUAD, QUAD_BUMPS, QUAD_PATCHES, QUAD_ROUTE, QUAD_GATE_LIST, quadNextGate, bumpAt, stepQuad,
  BIO_HOPPER, BIO_BARREL, BIO_BED, airTimeText
} from './missions-data-rural.js';

// js/missions-rural.js
// The runtime of the quad's mission (js/missions-data-rural.js has their definitions and logic; js/missions.js takes
// RURAL_FEATURES into its FEATURES). Both drive the player's car through js/missions-work.js workVehicle, which wears the
// vehicle registered here in its VEHICLES:
//   quadCourse  the quad (js/quad.js: body, bars, four wheels, and its rider), its body hopping and rocking in the
//               vehicle's pose() hook; the bumps, the mud and snow patches and the gates' flags as one merged mesh draped
//               on the terrain; the handling swapped through car.drive on the surfaces and in the air.
//   the open transporter (a dropside lorry of js/lorry.js, buildBioTruck), its barrels and the biogas plant with its hopper, for
//               the kitchen waste round (js/missions-bio.js), as is the way drawn on the radar.
// Everything is built for the run and goes with its group (js/missions.js disposes it).

const vertexMat = (o = {}) => new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.02, ...o });
const boxAt = (w, h, l, hex, x, y, z, rx = 0, ry = 0, rz = 0) => painted(new THREE.BoxGeometry(w, h, l), hex).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
const cylAt = (r0, r1, h, seg, hex, x, y, z, rx = 0, rz = 0) => painted(new THREE.CylinderGeometry(r0, r1, h, seg), hex).rotateX(rx).rotateZ(rz).translate(x, y, z);
const carGround = (run, x, z) => run.hooks.controllerManager.getGroundHeight(x, z, 'car');

// =====================================================================================================================
// 1. The quad
function buildQuadModel() {
  // (js/quad.js: the body, the bars and the four wheels; its own material, the race's ghosts fade it)
  const q = createQuad(QUAD_PAINTS[0]);
  const seat = { ...QUAD_MODEL.seat, steerPivot: QUAD_MODEL.steerPivot, steerAngle: 0 };
  return {
    group: q.group, wheels: q.wheels, drive: QUAD.drive,
    dims: QUAD_MODEL.dims, chase: QUAD_MODEL.chase, label: 'Quad', seat,
    lightSpec: QUAD_MODEL.lights,
    // the bars turn with the steering (the rider's hands with them), the lamps glow at night, the tail lamp under the brake
    animate(cm, car) {
      const riding = cm.activeMode === 'car';
      q.steer.rotation.y = seat.steerAngle = riding ? car.steerAngle || 0 : 0;
      setQuadLamps(q.look, { night: cm.beamScale || 0, high: !!cm.highBeam, brake: car.carState?.value.x || 0, on: riding });
    }
  };
}
VEHICLES.quad = buildQuadModel;

/** The course's ground and flags: one merged mesh */
function buildCourse(run) {
  const parts = [];
  const earth = new THREE.Color(0x6a5230), grass = new THREE.Color(0x56702e), c = new THREE.Color();
  // the mounds: a grid draped on the ground, its height from bumpAt
  const b0 = {};
  for (const b of QUAD_BUMPS) {
    const nx = 8, nz = 12, s = Math.sin(b.heading), co = Math.cos(b.heading);
    const pos = [], col = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const across = (i / nx - 0.5) * 2 * b.halfW, along = (j / nz - 0.5) * 2 * b.halfL;
      const x = b.x + s * along + co * across, z = b.z + co * along - s * across;
      bumpAt(x, z, b0, [b]);
      pos.push(x, carGround(run, x, z) + b0.h - 0.01, z);
      c.copy(grass).lerp(earth, Math.min(1, b0.h / (b.h * 0.35)));
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
    parts.push(gridGeometry(pos, col, idx));
  }
  // the patches: discs draped on the ground, a dappled edge
  const MUD = new THREE.Color(0x2a1f14), MUD2 = new THREE.Color(0x4a3822), SNOW = new THREE.Color(0xe6ebf2), SNOW2 = new THREE.Color(0xb9c2cc);
  QUAD_PATCHES.forEach((p, n) => {
    const rings = 4, seg = 20, pos = [p.x, carGround(run, p.x, p.z) + 0.05, p.z], col = [], idx = [];
    const [a, e] = p.kind === 'snow' ? [SNOW, SNOW2] : [MUD, MUD2];
    col.push(a.r, a.g, a.b);
    for (let i = 1; i <= rings; i++) for (let j = 0; j < seg; j++) {
      const w = (j / seg) * Math.PI * 2, r = (p.r * i) / rings * (1 + 0.1 * Math.sin(w * 3 + n) * (i / rings));
      const x = p.x + Math.cos(w) * r, z = p.z + Math.sin(w) * r;
      pos.push(x, carGround(run, x, z) + 0.05, z);
      c.copy(a).lerp(e, i === rings ? 1 : 0.15 * (j % 3));
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < seg; j++) idx.push(0, 1 + (j + 1) % seg, 1 + j);
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) {
      const a0 = 1 + i * seg + j, a1 = 1 + i * seg + (j + 1) % seg, b1 = a0 + seg, b2 = a1 + seg;
      idx.push(a0, a1, b1, a1, b2, b1);
    }
    parts.push(gridGeometry(pos, col, idx));
  });
  // the gates: either side of the way a tall pole striped red and white, a traffic cone at its foot, a pennant on top
  // (the number boards: buildGateBoards)
  for (const g of QUAD_GATE_LIST) {
    if (g.finish) continue;
    const ax = Math.cos(g.heading), az = -Math.sin(g.heading);
    for (const side of [-1, 1]) {
      const px = g.x + ax * side * QUAD.gateHalf, pz = g.z + az * side * QUAD.gateHalf, y = carGround(run, px, pz);
      for (let k = 0; k < 8; k++) parts.push(cylAt(0.07, 0.07, 0.5, 8, k % 2 ? 0xf4f4f0 : 0xe0301e, px, y + 0.25 + k * 0.5, pz));
      parts.push(cylAt(0.04, 0.3, 0.75, 12, 0xff6a13, px, y + 0.38, pz), boxAt(0.62, 0.05, 0.62, 0x1b1c1e, px, y + 0.025, pz, 0, g.heading));
      for (const h of [0.22, 0.5]) parts.push(cylAt(0.04 + 0.26 * (1 - h / 0.75) + 0.012, 0.04 + 0.26 * (1 - (h + 0.08) / 0.75) + 0.012, 0.08, 12, 0xf4f4f0, px, y + h + 0.04, pz));
      parts.push(boxAt(0.03, 0.55, 0.95, side > 0 ? 0xe2471a : 0xf0c419, px + ax * side * 0.5, y + 3.7, pz + az * side * 0.5, 0, g.heading + Math.PI / 2));
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), vertexMat({ roughness: 0.88, side: THREE.DoubleSide }));
  mesh.name = 'QuadCourse';
  // the advertising either side of the finish and of every third gate, facing the rider
  run.group.add(sponsorBoards(QUAD_GATE_LIST.filter((g, i) => g.finish || i % 3 === 1).flatMap((g, i) => [1, -1].map((side) => { const o = QUAD.gateHalf + 2.6; return boardPlace((x, z) => carGround(run, x, z), g.x + Math.cos(g.heading) * o * side, g.z - Math.sin(g.heading) * o * side, g.heading + Math.PI, { who: (i + (side > 0 ? 1 : 0)) % 2 }); }))));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  run.group.add(mesh);
}

/** The gates' numbers: a board on each pole, both faces, facing the way in (one canvas of the numbers, one draw call) */
function numberAtlas(n) {
  const cols = 8, rows = Math.ceil(n / cols), c = document.createElement('canvas');
  c.width = cols * 128; c.height = rows * 128;
  const x = c.getContext('2d');
  for (let i = 0; i < n; i++) {
    const cx = (i % cols) * 128, cy = Math.floor(i / cols) * 128;
    x.fillStyle = '#ffffff'; x.fillRect(cx + 4, cy + 4, 120, 120);
    x.lineWidth = 10; x.strokeStyle = '#e0301e'; x.strokeRect(cx + 9, cy + 9, 110, 110);
    x.fillStyle = '#16181b'; x.font = '900 76px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String(i + 1), cx + 64, cy + 68);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, cols, rows };
}

function buildGateBoards(run) {
  const gates = QUAD_GATE_LIST.filter((g) => !g.finish), { tex, cols, rows } = numberAtlas(gates.length), parts = [];
  for (const g of gates) {
    const i = g.n - 1, u0 = (i % cols) / cols, v1 = 1 - Math.floor(i / cols) / rows, u1 = u0 + 1 / cols, v0 = v1 - 1 / rows;
    const ax = Math.cos(g.heading), az = -Math.sin(g.heading);
    for (const side of [-1, 1]) {
      const px = g.x + ax * side * QUAD.gateHalf, pz = g.z + az * side * QUAD.gateHalf, y = carGround(run, px, pz);
      // (two planes back to back, so the number reads the right way round from both sides)
      for (const back of [0, 1]) {
        const q = new THREE.PlaneGeometry(0.95, 0.95);
        const uv = q.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
        q.rotateY(g.heading + Math.PI + (back ? Math.PI : 0)).translate(px - Math.sin(g.heading) * (back ? -0.09 : 0.09), y + 2.75, pz - Math.cos(g.heading) * (back ? -0.09 : 0.09));
        parts.push(q);
      }
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardNodeMaterial({ map: tex, roughness: 0.5, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.25 }));
  mesh.name = 'QuadGateNumbers';
  mesh.frustumCulled = false;
  run.group.add(mesh);
}

/** Chevrons on the ground all along the course, pointing on to the next gate: yellow and a little lit, on the mounds too */
function buildChevrons(run) {
  const pts = QUAD_ROUTE, pos = [], b = {};
  const put = (x, z, lift) => { bumpAt(x, z, b); pos.push(x, carGround(run, x, z) + b.h + lift, z); };
  let s = 0, next = 4;
  for (let i = 2; i < pts.length; i += 2) {
    const dx = pts[i] - pts[i - 2], dz = pts[i + 1] - pts[i - 1], L = Math.hypot(dx, dz);
    if (!L) continue;
    const fx = dx / L, fz = dz / L, lx = fz, lz = -fx;
    while (next <= s + L) {
      const u = next - s, cx = pts[i - 2] + fx * u, cz = pts[i - 1] + fz * u;
      next += QUAD.chevronStep;
      if (QUAD_GATE_LIST.some((g) => Math.hypot(g.x - cx, g.z - cz) < 5)) continue;
      // a V of two arms, the tip forward: each arm a quad 0.28 m wide
      for (const side of [-1, 1]) {
        const tip = [cx + fx * 0.6, cz + fz * 0.6], end = [cx - fx * 0.45 + lx * side * 1.1, cz - fz * 0.45 + lz * side * 1.1];
        const w = 0.2, ox = fx * w, oz = fz * w;
        const quad = [[tip[0] + ox, tip[1] + oz], [tip[0] - ox, tip[1] - oz], [end[0] - ox, end[1] - oz], [end[0] + ox, end[1] + oz]];
        for (const k of [0, 1, 2, 0, 2, 3]) put(quad[k][0], quad[k][1], 0.14);
      }
    }
    s += L;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardNodeMaterial({ color: 0xffa81a, emissive: 0xff7400, emissiveIntensity: 0.4, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'QuadChevrons';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  run.group.add(mesh);
}

/** Two columns of light: the next gate's bright, the one after it faint (where the way goes on) */
function buildBeams(run) {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
  const beam = (hex, opacity) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicNodeMaterial({ color: hex, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    m.renderOrder = 2;
    run.group.add(m);
    return m;
  };
  const ys = QUAD_GATE_LIST.map((g) => carGround(run, g.x, g.z));
  return { next: beam(0x3fd6ff, 0.32), after: beam(0xffb347, 0.16), ys, at: -1 };
}

function placeBeams(run) {
  const q = run.quad, B = q.beams, st = run.state;
  const k = st && (run.phase === 'ready' || run.phase === 'running' || run.phase === 'intro') ? quadNextGate(st, run.index) : -1;
  if (k === B.at) return;
  B.at = k;
  for (const [m, i, r, h] of [[B.next, k, 1.1, 34], [B.after, k + 1, 0.7, 22]]) {
    const g = i >= 0 ? QUAD_GATE_LIST[i] : null;
    m.visible = !!g;
    if (!g) continue;
    m.position.set(g.x, B.ys[i] - 0.5, g.z);
    m.scale.set(r, h, r);
  }
}

/** Positions, colours, indices as a geometry that merges with painted() ones */
function gridGeometry(pos, col, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  flat.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2));
  return flat;
}

const quadCourse = {
  setup(run) {
    buildCourse(run);
    run.cleanups.push(() => { run.hooks.controllerManager.entities.car.airborne = false; });
    buildGateBoards(run);
    buildChevrons(run);
    const v = run.vehicle, q = run.quad = { s: 0, spray: 0, toast: createToast(run), b: {}, tilt: 0, beams: buildBeams(run) };
    // (on the radar and the full map: the course, the gates by number, the next one ringed)
    addRouteOverlay(run, QUAD_ROUTE, () => {
      const k = run.state ? quadNextGate(run.state, run.index) : 0;
      return QUAD_GATE_LIST.map((g, i) => ({ x: g.x, z: g.z, label: g.finish ? t('Finish') : String(g.n), done: i < k, next: i === k, square: g.finish }));
    }, '#ffc23a');
    // (the body over the car's physics: js/missions-work.js workVehicle.follow calls this before posing the rider)
    v.pose = (g, car, dt) => {
      const st = run.state;
      if (!st) return;
      const j = st.jump, speed = car.speed || 0;
      q.s += Math.abs(speed) * dt;
      const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
      bumpAt(car.position.x, car.position.z, q.b);
      const up = j.air ? j.hopY : q.b.h;
      // (the slope of the mound as driven: nose up on the way in, down on the way out)
      const along = q.b.bump ? fx * Math.sin(q.b.bump.heading) + fz * Math.cos(q.b.bump.heading) : 1;
      const want = j.air ? -clampTilt(j.vy * 0.045) : -Math.atan(q.b.slope * along);
      q.tilt += (want - q.tilt) * Math.min(1, dt * 12);
      // off the road it rocks with the ground, the faster the more (the wheels follow in opposite phase)
      const rough = (run.index === 1 ? 1 : 0.22) * Math.min(1, Math.abs(speed) / 12) * (j.air ? 0 : 1);
      const a = Math.sin(q.s * 1.9) + 0.6 * Math.sin(q.s * 3.7 + 1), b = Math.sin(q.s * 2.6 + 2);
      g.position.y += up + rough * 0.025 * b;
      g.rotation.x += q.tilt + rough * QUAD.chatter * 0.6 * b;
      g.rotation.z += rough * QUAD.chatter * a;
      for (const w of v.wheels) {
        const side = Math.sign(w.mesh.position.x);
        w.mesh.position.y = w.y + (j.air ? -0.08 : rough * 0.035 * side * a);
      }
    };
  },
  reset(run) {
    const q = run.quad;
    q.s = 0; q.tilt = 0; q.toast.hide(); q.beams.at = -2;
    Object.assign(run.hooks.controllerManager.entities.car, { drive: run.vehicle.drive, airborne: false });
  },
  update(run, ctx, dt, cm) {
    const st = run.state, q = run.quad, car = cm.entities.car, v = run.vehicle;
    const live = run.phase === 'ready' || run.phase === 'running';
    if (live && ctx.mode === 'car') {
      const ev = stepQuad(st, { x: car.position.x, z: car.position.z, speed: car.speed || 0 }, dt);
      car.drive = st.jump.air ? QUAD.air : QUAD.surfaces[st.surface] || v.drive;
      car.airborne = st.jump.air; // (js/controllers.js: nothing to push against; its own flight over the mounds)
      if (ev === 'land') {
        // (the sprung chassis takes the landing; the harder, the more it bounces)
        const hard = Math.min(1, st.lastAir / 1.1);
        car.heaveVel = (car.heaveVel || 0) - 1.8 * hard;
        car.pitchVel = (car.pitchVel || 0) + 1.3 * hard;
        run.audio?.thump?.();
        if (st.cleanLanding) q.toast.show(airTimeText(st.lastAir), '#ffd76a', 1.2);
      }
      if (st.surface && Math.abs(car.speed) > 2) quadCourse.spray(run, car, st.surface, dt);
    }
    placeBeams(run);
    q.toast.update(dt);
    run.workParticles?.update(dt, ctx.camera);
  },
  spray(run, car, kind, dt) {
    const q = run.quad;
    q.spray += dt * 26;
    if (q.spray < 1) return;
    const pb = particles(run), fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const tint = kind === 'snow' ? { r: 0.92, g: 0.94, bl: 0.98 } : { r: 0.2, g: 0.15, bl: 0.09 };
    while (q.spray >= 1) {
      q.spray--;
      const side = Math.random() < 0.5 ? -0.5 : 0.5;
      const a = { x: car.position.x - fx * 0.7 + fz * side, y: car.position.y + 0.25, z: car.position.z - fz * 0.7 - fx * side };
      const back = 1.8 + Math.random() * 2.2;
      lump(pb, a, { x: a.x - fx * back + (Math.random() - 0.5) * 1.5, y: a.y - 0.1, z: a.z - fz * back + (Math.random() - 0.5) * 1.5 }, 0.45, { size: 0.14, grow: 0.12, alpha: 1, ...tint });
    }
  }
};
const clampTilt = (v) => (v < -0.4 ? -0.4 : v > 0.4 ? 0.4 : v);

// =====================================================================================================================
// 2. The green-waste round
// The open transporter: the small dropside lorry the municipality's green waste goes round with, js/lorry.js
// createBioLorry(): the lorries' cab in white with a green band, green dropsides round the floor the barrels stand on
// (BIO_BED), the grid before the cab's rear wall, the beacon on the roof; here the lettering on its doors.
function doorDecalTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 192;
  const x = c.getContext('2d');
  // a leaf in a circle, the round's sign
  x.fillStyle = '#3f8a3a'; x.beginPath(); x.arc(78, 72, 58, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#f4f6ef'; x.beginPath(); x.ellipse(78, 72, 20, 40, 0.7, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#3f8a3a'; x.lineWidth = 5; x.beginPath(); x.moveTo(56, 98); x.lineTo(100, 46); x.stroke();
  x.fillStyle = '#1f3b22'; x.textBaseline = 'middle';
  x.font = '800 64px system-ui, sans-serif'; x.fillText('DAVOS', 156, 52);
  x.fillStyle = '#3f8a3a'; x.font = '700 31px system-ui, sans-serif'; x.fillText(t('Green waste round'), 158, 112);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildBioTruck() {
  const { group, wheels, light } = createBioLorry(BIO_BED);
  // the doors' lettering, a hair's breadth off the cab's sides
  const decalMat = new THREE.MeshStandardNodeMaterial({ map: doorDecalTexture(), transparent: true, alphaTest: 0.02, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
  const plane = (s) => new THREE.PlaneGeometry(0.88, 0.33).rotateY((s * Math.PI) / 2).translate(s * (CAB.halfW + 0.006), 1.29, BIO_LORRY.cabZ - 0.88);
  group.add(new THREE.Mesh(mergeGeometries([plane(-1), plane(1)]), decalMat));
  return {
    group, wheels, lightSpec: BIO_LORRY,
    drive: { speed: 13.5, reverseSpeed: 3.5, acceleration: 2.1, powerSpeed: 7, rolling: 0.25, drag: 0.0009, coast: 0.6, brake: 6.5, wheelbase: 3.1, grip: 7, cornering: 5.4 },
    dims: { halfW: 1.15, halfL: 2.9, top: 2.9, mass: 6500 }, chase: [10, 4.4], label: 'Open transporter',
    // (the player car's lamps; the beacon turns)
    pose(_, car) {
      const s = car.carState?.value, l = car.lampState?.value;
      if (s) light(s.x, s.y, s.z, lorryLamps((l?.x ?? 1) > 0.5, { high: l?.y > 0.5, reverse: s.w > 0.5, beacon: true }));
    }
  };
}
VEHICLES.bioTruck = buildBioTruck;

/** A round barrel, its foot at y 0: the drum with its hoops; `top`: what is seen in its open mouth */
export function barrelGeometry(top) {
  const { r, h } = BIO_BARREL, body = 0x2f7f3a, hoop = 0x245f2c;
  return mergeGeometries([
    cylAt(r, r * 0.92, h, 14, body, 0, h / 2, 0),
    cylAt(r + 0.015, r + 0.015, 0.05, 14, hoop, 0, h * 0.35, 0), cylAt(r + 0.015, r + 0.015, 0.05, 14, hoop, 0, h * 0.72, 0),
    cylAt(r * 0.94, r * 0.94, 0.02, 14, top, 0, h - 0.04, 0)
  ]);
}

/** The hopper the lorry is emptied into (BIO_HOPPER); the plant itself is js/davos-biogas.js */
export function buildPlant(run) {
  const H = BIO_HOPPER, y0 = carGround(run, H.x, H.z);
  const concrete = 0x9a9a92, dark = 0x1d2315, mash = 0x4a5a22;
  const hopper = [
    boxAt(H.halfW * 2 + 0.5, 1.5, 0.25, concrete, 0, 0.75, H.halfL + 0.12), boxAt(H.halfW * 2 + 0.5, 1.5, 0.25, concrete, 0, 0.75, -H.halfL - 0.12),
    boxAt(0.25, 1.5, H.halfL * 2, concrete, H.halfW + 0.12, 0.75, 0), boxAt(0.25, 1.5, H.halfL * 2, concrete, -H.halfW - 0.12, 0.75, 0),
    boxAt(H.halfW * 2, 0.1, H.halfL * 2, dark, 0, 0.5, 0), boxAt(H.halfW * 1.6, 0.14, H.halfL * 1.5, mash, 0.2, 0.62, -0.1),
    boxAt(0.4, 2.3, 0.4, 0x8c9298, H.halfW + 0.6, 1.15, 0) // the auger's drive
  ].map((g) => g.rotateY(H.heading).translate(H.x, y0, H.z));
  const mesh = new THREE.Mesh(mergeGeometries(hopper), vertexMat({ roughness: 0.82 }));
  mesh.name = 'BiogasPlant';
  mesh.castShadow = mesh.receiveShadow = true;
  run.group.add(mesh);
}

/** A mission's way on the radar and the full map (js/town-map.js overlays): the line, and its places from `points()`
 *  ({ x, z, label, done, next, square }: those done left out, the next ringed, square: a depot or a finish) */
export function addRouteOverlay(run, route, points, hex) {
  const map = run.hooks.mapSystem;
  if (!map) return;
  const overlay = {
    draw(ctx, v, mini) {
      if (!run.state) return;
      ctx.save();
      ctx.lineJoin = ctx.lineCap = 'round';
      const path = () => {
        ctx.beginPath();
        for (let i = 0; i < route.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](v.toX(route[i]), v.toY(route[i + 1]));
      };
      path(); ctx.strokeStyle = 'rgba(10, 14, 8, 0.75)'; ctx.lineWidth = mini ? 5 : 6.5; ctx.stroke();
      path(); ctx.strokeStyle = hex; ctx.lineWidth = mini ? 2.6 : 3.4; ctx.stroke();
      const r = mini ? 3.4 : 5, label = !mini && v.s >= 0.4;
      ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (const p of points()) {
        if (p.done) continue;
        const x = v.toX(p.x), y = v.toY(p.z);
        if (Math.abs(x) > v.w * 0.5 + 20 || Math.abs(y) > v.h * 0.5 + 20) continue;
        ctx.fillStyle = p.square ? '#ffffff' : hex; ctx.strokeStyle = 'rgba(10, 14, 8, 0.9)'; ctx.lineWidth = 1.6;
        if (p.square) { ctx.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4); ctx.strokeRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4); }
        else { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        if (p.next) { ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.strokeStyle = '#3fd6ff'; ctx.lineWidth = 2.5; ctx.stroke(); }
        if (label || (p.next && !mini)) {
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)'; ctx.fillStyle = '#fff';
          ctx.strokeText(p.label, x, y + r + 3); ctx.fillText(p.label, x, y + r + 3);
        }
      }
      ctx.restore();
    }
  };
  (map.overlays ||= []).push(overlay);
  run.cleanups.push(() => { const i = map.overlays.indexOf(overlay); if (i >= 0) map.overlays.splice(i, 1); });
}

export const RURAL_FEATURES = { quadCourse };
