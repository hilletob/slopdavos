// js/snow-track.js
// What skis, boards and boots leave in the snow (the tours, the free skiing js/ski-theft.js, the slalom), and what makes
// riding on it feel right: the camera that follows the turns softly, the skis that come round when they slide backwards.
import * as THREE from 'three/webgpu';
import { QUALITY } from './quality.js';
import { riderSpeed, travelHeading } from './missions-data-snow.js';

const UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();
const wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** The heading of the chase camera behind a rider: it swings with the turns only a little, so that one sees down the slope */
export const followHeading = (heading, target, dt, rate = 3.2) => heading + wrapPi(target - heading) * (1 - Math.exp(-dt * rate));
/** Slid off backwards and slow: the skis come round to where they go */
/** The way the chase camera looks: along the skis, but the way the rider goes in the air, on a rail, in a crash and riding backwards
 *  (after a 180, landed the other end first: not up the hill). `slid`: just coming round (comeRound) */
export function viewHeading(r, slid = false) {
  const travel = travelHeading(r, r.heading), backwards = Math.hypot(r.vx, r.vz) > 1 && Math.abs(wrapPi(travel - r.heading)) > Math.PI / 2;
  return r.airborne || r.rail || r.crashT > 0 || slid || backwards ? travel : r.heading;
}
export function comeRound(r, dt) {
  const turned = wrapPi(travelHeading(r, r.heading) - r.heading);
  if (r.airborne || r.crashT > 0 || r.brake >= 0.3 || Math.abs(turned) <= 1.75 || riderSpeed(r) >= 6 || riderSpeed(r) < 0.3) return false;
  r.heading += Math.sign(turned) * 5 * dt;
  return true;
}

// The track in the snow: thin quads, the oldest dropped
export function buildTrack(run, max = QUALITY.mobile ? 1400 : 2600) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardNodeMaterial({ color: 0xb9c8da, roughness: 1, transparent: true, opacity: 0.85, depthWrite: false }), max);
  m.frustumCulled = false;
  m.renderOrder = 2;
  m.receiveShadow = true;
  for (let i = 0; i < max; i++) m.setMatrixAt(i, ZERO);
  m.name = 'SnowTrack';
  run.group.add(run.storage(m));
  return { mesh: m, max, next: 0, me: { last: null }, reto: { last: null }, dirty: false };
}
/** `w`: whose feet (each leaves a line of their own) */
export function addTrack(tr, w, x, z, height, width, offsets) {
  const last = w.last;
  if (!last) { w.last = { x, z }; return; }
  const dx = x - last.x, dz = z - last.z, L = Math.hypot(dx, dz);
  if (L < 1.6) return;
  if (L > 8) { w.last = { x, z }; return; } // (a jump, a restart)
  const h = Math.atan2(dx, dz), lx = Math.cos(h), lz = -Math.sin(h);
  for (const o of offsets) {
    const ax = last.x + lx * o, az = last.z + lz * o, bx = x + lx * o, bz = z + lz * o;
    const ya = height(ax, az) + 0.04, yb = height(bx, bz) + 0.04;
    _Z.set(bx - ax, yb - ya, bz - az);
    const len = _Z.length();
    _Z.divideScalar(len);
    _X.crossVectors(UP, _Z).normalize();
    _Y.crossVectors(_Z, _X);
    _m.makeBasis(_X.multiplyScalar(width), _Y, _Z.multiplyScalar(len + 0.05)).setPosition((ax + bx) / 2, (ya + yb) / 2, (az + bz) / 2);
    tr.mesh.setMatrixAt(tr.next, _m);
    tr.next = (tr.next + 1) % tr.max;
  }
  w.last = { x, z };
  tr.dirty = true;
}
export function clearTrack(tr) {
  for (let i = 0; i < tr.max; i++) tr.mesh.setMatrixAt(i, ZERO);
  tr.mesh.instanceMatrix.needsUpdate = true;
  tr.next = 0; tr.me.last = tr.reto.last = null;
}
/** After the frame's marks */
export function flushTrack(tr) { if (tr.dirty) { tr.mesh.instanceMatrix.needsUpdate = true; tr.dirty = false; } }
