import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';
import { createToast } from './missions-kit.js';
import { missionPanel } from './hud-kit.js';
import { AMBULANCE_FEATURES } from './missions-ambulance.js';
import { stepKnock } from './missions-data-blaulicht.js';
import { releaseVehicle } from './hijack.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { el } from './dom.js';

// js/missions-blaulicht.js
// (hud-kit)
// What the calls with blue light and siren share at run time (js/missions-feuerwehr.js, js/missions-drehleiter.js,
// js/missions-reanimation.js, js/missions-triage.js; the rules: js/missions-data-blaulicht.js):
//   BlueDrive   K the blue lamps and the siren on the player's vehicle (js/missions-work.js workVehicle), the traffic
//               making way (js/missions-ambulance.js has how), the knocks with their word
//   closeRoad   the road closed about a place: what drives there goes, what comes waits
//   Hose        a hose or a line through points
//   getOut      out of the vehicle, onto one's own feet
//   rescueHud   the panel at the top: points, a multiplier, rows with bars, a short word for what just happened

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _v = new THREE.Vector3();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const live = (run) => run.phase === 'ready' || run.phase === 'running';
export const num = (v) => (v === true ? 1 : +v || 0);

export class BlueDrive {
  /** `siren`: 'fire' or 'ambulance' (js/missions-fx.js); `crash`: the points a knock costs; `driving`: () => whether the player is on the way still */
  constructor(run, { crash, driving, siren = 'ambulance' }) {
    Object.assign(this, { run, crash, driving, horn: siren });
    this.toast = createToast(run);
    run.blueLight = true;
    run.actions([
      { id: 'blue', kind: 'toggle', label: 'Blue light', icon: 'i-beacon', keys: ['KeyK'], keyboard: false, pad: 'right', when: driving, state: () => !!run.blueLight, run: () => this.key({ code: 'KeyK' }) }
    ], { replace: false });
  }
  key(e) {
    if (e.code !== 'KeyK' || e.repeat || !this.driving() || this.run.phase === 'intro') return false;
    this.run.blueLight = !this.run.blueLight;
    return true;
  }
  /** Every frame, also while the vehicle stands at the scene: its lamps flash on, the siren is off */
  update(ctx, dt, cm) {
    const { run } = this, st = run.state, v = run.vehicle, car = cm.entities.car, on = live(run) && ctx.mode === 'car' && this.driving();
    st.blue = !!run.blueLight; v.blue = st.blue; v.work = !on;
    run.audio.siren(on && st.blue, this.horn);
    if (on && run.phase === 'running') {
      const h = car.heading, sp = car.speed || 0;
      if (stepKnock(st, Math.sin(h) * sp + (car.vx || 0), Math.cos(h) * sp + (car.vz || 0), dt)) { this.toast.show(msg('Collision! −{n}', 'Kollision! −{n}', { n: this.crash }), '#ff8f80', 1.8); run.audio?.thump?.(0.6); }
    } else st.ride.has = false;
    AMBULANCE_FEATURES.ambulance.traffic(run, car, dt, on && st.blue);
    this.toast.update(dt);
  }
  reset() { this.run.blueLight = true; AMBULANCE_FEATURES.ambulance.releaseTraffic(this.run); this.toast.hide(); }
  teardown() { this.run.audio.siren(false); AMBULANCE_FEATURES.ambulance.releaseTraffic(this.run); if (this.run.vehicle) this.run.vehicle.blue = false; }
}

/** The road closed about `zone` { x, z, near, far } (m): what drives within `near` goes (it comes back out of sight), what
 *  comes within `far` waits; `on` false lets it drive on */
export function closeRoad(run, zone, on) {
  const tr = run.hooks.traffic;
  if (!tr) return;
  for (const list of [tr.cars, tr.buses, tr.bikes]) for (const v of list || []) {
    const d = Math.hypot(v.x - zone.x, v.z - zone.z), wait = on && d < zone.far;
    if (!v.edge || v.held || v.parked) continue;
    if (wait && d < zone.near) { v.conn = v.trail = v.commit = v.move = null; v.speed = 0; v._shut = false; v.slow = Infinity; releaseVehicle(v); continue; }
    if (wait) { v._shut = true; v.slow = 0; } else if (v._shut) { v._shut = false; v.slow = Infinity; }
  }
}

/** Traffic cones in rows across a road: [{ x, z, a (the row's direction), n }] */
export function coneRows(run, rows) {
  const cone = mergeGeometries([painted(new THREE.CylinderGeometry(0.03, 0.15, 0.62, 12), 0xe8501a).translate(0, 0.34, 0), painted(new THREE.CylinderGeometry(0.078, 0.108, 0.13, 12), 0xf1f3f3).translate(0, 0.37, 0), painted(new THREE.BoxGeometry(0.4, 0.04, 0.4), 0x1b1d20).translate(0, 0.02, 0)]);
  const at = rows.flatMap((r) => Array.from({ length: r.n || 5 }, (_, i) => { const k = (i - ((r.n || 5) - 1) / 2) * 1.35; return { x: r.x + Math.cos(r.a) * k, z: r.z - Math.sin(r.a) * k }; })), m = new THREE.Matrix4();
  const mesh = run.storage(new THREE.InstancedMesh(cone, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6 }), at.length));
  mesh.frustumCulled = false; mesh.castShadow = true;
  at.forEach((o, i) => mesh.setMatrixAt(i, m.makeTranslation(o.x, groundHeight(o.x, o.z) + 0.05, o.z)));
  run.group.add(mesh);
  return mesh;
}

// --- The hoses ------------------------------------------------------------------------------------------------------------------
/** A hose through a list of points: lay(points { x, y, z }, how many of them) */
export class Hose {
  constructor(run, max, hex, r) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, 1, 7, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.8 }), max);
    this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.count = 0;
    run.group.add(run.storage(this.mesh));
  }
  lay(points, n = points.length) {
    let c = 0;
    for (let i = 1; i < n && c < this.max; i++) {
      const a = points[i - 1], b = points[i];
      _a.set(b.x - a.x, b.y - a.y, b.z - a.z);
      const l = _a.length();
      if (l < 1e-3) continue;
      _q.setFromUnitVectors(_v.set(0, 0, 1), _a.divideScalar(l));
      this.mesh.setMatrixAt(c++, _m.compose(_p.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), _q, _s.set(1, 1, l + 0.03)));
    }
    this.mesh.count = c; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** Out of the vehicle: true once the player stands on foot (the game sets the walker down beside the door in the next
 *  frame, so it takes two calls). `w`: where the feature keeps what it knows of this */
export function getOut(run, w) {
  if (w.swapped) return run.hooks.controllerManager.activeMode === 'person';
  const car = run.hooks.controllerManager.entities.car;
  w.swapped = true; car.speed = 0; car.vx = car.vz = 0;
  run.hooks.selectMode('person');
  return false;
}
/** The game's walker given back as it was: drawn, on the ground, moved by the game */
export function walkerBack(run) {
  const cm = run.hooks.controllerManager, p = cm.entities.person;
  cm.personDriver = null; cm.personPoser = null;
  cm.setEntityHidden?.('person', cm.activeMode !== 'person');
  p.rig.placed = false; p.speed = 0; p.verticalVel = 0; p.position.y = cm.getGroundHeight(p.position.x, p.position.z, 'person');
}

const _w = new THREE.Vector3();
/** A point of the world on the screen: `v` becomes its place there (-1..1); false behind the camera or outside `edge`
 *  (a projected depth does not tell what lies behind: the renderer may count it backwards) */
export function onScreen(v, cam, edge = 1) {
  if (_w.copy(v).applyMatrix4(cam.matrixWorldInverse).z > -0.3) return false;
  v.project(cam);
  return Math.abs(v.x) < edge && Math.abs(v.y) < edge;
}

// --- The display -----------------------------------------------------------------------------------------------------------
/** A style sheet once in the page */
export function styleOnce(id, css) {
  if (document.getElementById(id)) return;
  const s = el('style', null, css);
  s.id = id;
  document.head.append(s);
}
/**
 * The panel of a call (js/hud-kit.js missionPanel): `rows`: [{ id, label, colour, band: [from, to] (a green range, 0..1) }]. Every
 * frame update(dt, { points, mult, rows: { id: { f (0..1), text, low, label, hidden } } }); flash(text, 'is-good' | 'is-gold' |
 * 'is-bad', seconds). Hidden until its mission shows it (root.hidden)
 */
export const rescueHud = (run, rows, { mult = true } = {}) => missionPanel(run, { rows, mult, hidden: true });
