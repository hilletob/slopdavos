import * as THREE from 'three/webgpu';
import { groundHeight, cameraGround } from './terrain.js';
import { lv95ToWorld } from './davos-frame.js';
import { VEHICLE_SPECS, CAMERA_DEFAULTS } from './vehicle-specs.js';
import { seatPitch } from './cockpit-specs.js';

// js/cameras.js
// Multi-camera system supporting Third-Person Chase (with mouse/touch orbit + zoom),
// Low-Angle Action Cam, POV/Cockpit Cam, 7 Davos viewpoints, and Auto-Director Drone.

const CAMERA_PRESETS = [
  { id: 'chase',       name: '3rd-Person Chase',         short: 'Chase',       category: 'follow', fov: 56 },
  { id: 'action',      name: 'Low-Angle Action',         short: 'Action',      category: 'follow', fov: 60 },
  { id: 'pov',         name: 'First-Person / Cockpit',   short: 'POV / Dash',  category: 'follow', fov: 68 },
  { id: 'topdown',     name: "Bird's-Eye (top-down)",    short: 'Top-Down',    category: 'follow', fov: 42 },
  { id: 'promenade', name: 'Promenade Davos Platz', short: 'Promenade', category: 'scenic', fov: 52 },
  { id: 'kongress', name: 'Kongresszentrum', short: 'Kongress', category: 'scenic', fov: 50 },
  { id: 'bahnhofPlatz', name: 'Bahnhof Davos Platz', short: 'Bahnhof Platz', category: 'scenic', fov: 56 },
  { id: 'davosersee', name: 'Davosersee & Davos Dorf', short: 'Davosersee', category: 'scenic', fov: 50 },
  { id: 'schatzalp', name: 'Schatzalp over the valley', short: 'Schatzalp', category: 'scenic', fov: 52 },
  { id: 'eisstadion', name: 'Eisstadion & Kirchner Museum', short: 'Eisstadion', category: 'scenic', fov: 54 },
  { id: 'dischma', name: 'Dischma valley', short: 'Dischma', category: 'scenic', fov: 46 },
  { id: 'fixed',       name: 'Test camera',              short: 'Test',        category: 'scenic', fov: 55 },
  { id: 'drone',       name: 'Auto-Director Aerial',     short: 'Director',    category: 'scenic', fov: 50 }
];

// Davos viewpoints: [LV95 east, north, metres above the terrain] for the camera and the point it looks at
const VIEWPOINTS = {
  promenade: [[2781950, 1185690, 1.8], [2782323, 1186054, 8]], // Promenade by the Schatzalpbahn, up the street towards Dorf
  kongress: [[2782470, 1185960, 4.5], [2782631, 1186090, 12]], // Talstrasse side of the Kongresszentrum
  bahnhofPlatz: [[2781900, 1185140, 9], [2781786, 1184891, 4]], // above the Bahnhofplatz, down at the station of Davos Platz
  davosersee: [[2784450, 1188850, 18], [2783300, 1187000, 30]], // north shore of the Davosersee, over the lake to Davos Dorf
  schatzalp: [[2781222, 1186130, 8], [2783200, 1184800, 40]], // Schatzalp terrace, high over the valley to the Jakobshorn
  eisstadion: [[2782120, 1185690, 3], [2782265, 1185900, 10]], // Promenade, the Eisstadion and the Kirchner Museum behind it
  dischma: [[2783350, 1186450, 60], [2786574, 1182992, 60]] // over the Dischma's mouth, up the valley towards Teufi
};
const viewpoint = ([E, N, up]) => { const p = lv95ToWorld(E, N); return new THREE.Vector3(p.x, groundHeight(p.x, p.z) + up, p.z); };
// The bird's-eye camera (GTA2 style): straight down over the player, north at the top of the screen, pulling up as the
// player speeds up and leading the view ahead in the direction of travel. Base height by entity type, in metres:
// js/vehicle-specs.js `topdown`, as the presets' other per-mode numbers there (`camera`, else CAMERA_DEFAULTS)
const cameraSpec = (type) => VEHICLE_SPECS[type]?.camera ?? CAMERA_DEFAULTS;
const UP_WORLD = new THREE.Vector3(0, 1, 0);
const UP_NORTH = new THREE.Vector3(0, 0, -1); // world z = 1185500 − N: north is −z
// Where `object` stands in the world right now, from its own and its parents' positions and rotations: the scene's
// matrices are only set at the end of the frame (js/main.js), a frame late for a camera that rides in a vehicle
const _local = new THREE.Matrix4();
function liveMatrix(object, out) {
  out.identity();
  for (let o = object; o && !o.isScene; o = o.parent) out.premultiply(_local.compose(o.position, o.quaternion, o.scale));
  return out;
}

// The chase camera's spring arm (GTA style): a building between the followed entity and the camera pulls the camera in
// front of it. Traced against the player's own building colliders (js/controllers.js nearColliders: boxes and oriented
// boxes with minY / maxY) rather than the scene's meshes, whose vertex arrays are gone once uploaded (js/gpu-memory.js).
// The camera keeps CAMERA_CLEARANCE off a wall (its near plane's corners reach ~0.45 m), snaps in at once and eases back
// out at ARM_RELEASE per second. Colliders lower than ARM_MIN_HEIGHT (parapets, low walls) and the parked vehicles are
// left out; the trees aren't colliders here: their crowns turn see-through between the camera and the entity instead
// (js/trees.js, camera.userData.seeThrough)
const CAMERA_CLEARANCE = 0.5;
const ARM_RELEASE = 2.6;
const ARM_MIN_HEIGHT = 2.4;
// Where along the segment a→b (0..1) it enters collider c grown by `grow` (null: it doesn't); a start within the
// grown box counts as entering only if it is within the collider itself less than `grow` away from its faces
function armEntry(c, ax, ay, az, bx, by, bz, grow) {
  let minX = c.minX, maxX = c.maxX, minZ = c.minZ, maxZ = c.maxZ;
  if (c.obb) {
    const o = c.obb;
    const x0 = ax - o.cx, z0 = az - o.cz, x1 = bx - o.cx, z1 = bz - o.cz;
    ax = x0 * o.cs - z0 * o.sn; az = x0 * o.sn + z0 * o.cs;
    bx = x1 * o.cs - z1 * o.sn; bz = x1 * o.sn + z1 * o.cs;
    minX = -o.hx; maxX = o.hx; minZ = -o.hz; maxZ = o.hz;
  }
  let minY = c.minY ?? -Infinity, maxY = c.maxY;
  // (the entity itself inside the box — a building one walks into, a hall — : that box says nothing about the camera)
  if (ax > minX && ax < maxX && az > minZ && az < maxZ && ay > minY && ay < maxY) return null;
  // (standing closer than `grow` to a wall: grow it only up to the entity, so the arm may still run along the wall)
  const gap = Math.max(minX - ax, ax - maxX, minZ - az, az - maxZ, minY - ay, ay - maxY);
  const g = Math.max(0, Math.min(grow, gap * 0.9));
  minX -= g; maxX += g; minZ -= g; maxZ += g; minY -= g; maxY += g;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  let enter = 0, exit = 1;
  for (let k = 0; k < 3; k++) {
    const a = k === 0 ? ax : k === 1 ? ay : az, d = k === 0 ? dx : k === 1 ? dy : dz;
    const lo = k === 0 ? minX : k === 1 ? minY : minZ, hi = k === 0 ? maxX : k === 1 ? maxY : maxZ;
    if (Math.abs(d) < 1e-9) {
      if (a <= lo || a >= hi) return null;
      continue;
    }
    const t0 = (lo - a) / d, t1 = (hi - a) / d;
    enter = Math.max(enter, Math.min(t0, t1));
    exit = Math.min(exit, Math.max(t0, t1));
    if (enter >= exit) return null;
  }
  return enter;
}

const VIEWS = Object.fromEntries(Object.entries(VIEWPOINTS).map(([id, [pos, look]]) => [id, { pos: viewpoint(pos), look: viewpoint(look) }]));

class CameraSystem {
  constructor(domElement, controllerManager) {
    this.domElement = domElement;
    this.controllerManager = controllerManager;

    this.camera = new THREE.PerspectiveCamera(
      56,
      window.innerWidth / window.innerHeight,
      0.35,
      200000 // the Alps stand 50-90 km away on the horizon (reversed float depth keeps precision)
    );

    this.activePresetId = 'chase';
    this.xr = null; // (js/xr.js, the VR headset's rig, while it presents)
    this.orbitYawOffset = 0.0;
    this.orbitPitchOffset = 0.09;
    this.zoomMultiplier = 1.0;
    this.isDragging = false;
    this.userOrbitTimer = 0;
    // (seconds for which the orbit is not eased back behind the entity although nobody drags: a touch screen's stick
    // walks the figure by the camera's view, js/controllers.js _cameraSteered; unlike userOrbitTimer it does not tell
    // the missions that the player is looking around)
    this.orbitHold = 0;

    this.currentPos = new THREE.Vector3(0, 10, 380);
    this.currentLookAt = new THREE.Vector3(0, 8, 440);
    this.initialized = false;

    // Follow cameras (chase / action) are smoothed relative to the followed entity, see update()
    this.followEntity = null;
    this.followOffset = new THREE.Vector3();
    this.followLookOffset = new THREE.Vector3();
    this.followBaseY = 0;
    this.smoothedSpeed = 0;
    this._desiredPos = new THREE.Vector3();
    this._desiredLook = new THREE.Vector3();
    // The 'pov' camera in a vehicle's seat (entity.pov.seat): riding in the vehicle's frame this frame, its up the
    // vehicle's; js/cockpit.js shows the interior while `seated`
    this.seated = false;
    this._seatMatrix = new THREE.Matrix4();
    this._seatUp = new THREE.Vector3(0, 1, 0);
    // The spring arm (see armEntry): its current length (Infinity: free) and the point it hangs from
    this.armLength = Infinity;
    this._pivot = new THREE.Vector3();
    // What the trees fade out between (js/trees.js): the camera's position and this focus, the followed entity
    this.seeThrough = { focus: new THREE.Vector3(), radius: 1.8, active: false };
    (this.camera.userData ??= {}).seeThrough = this.seeThrough;

    this.bindPointerControls();
  }

  bindPointerControls() {
    const canvas = this.domElement;
    const pointers = new Map();
    canvas.style.touchAction = 'none';

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || pointers.size >= 2) return;
      // Only two touch pointers may share a gesture; mouse and pen drags stay independent.
      if (pointers.size && (e.pointerType !== 'touch' || pointers.values().next().value.type !== 'touch')) return;
      e.preventDefault();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
      canvas.setPointerCapture(e.pointerId);
      this.isDragging = true;
      this.userOrbitTimer = 4.0;
    });

    canvas.addEventListener('pointermove', (e) => {
      const pointer = pointers.get(e.pointerId);
      if (!pointer) return;
      e.preventDefault();
      const dx = e.clientX - pointer.x;
      const dy = e.clientY - pointer.y;
      const pair = pointers.size === 2 ? [...pointers.values()] : null;
      const previousDistance = pair ? Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y) : 0;
      pointer.x = e.clientX;
      pointer.y = e.clientY;

      if (pair) {
        const distance = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y);
        if (previousDistance > 1 && distance > 1) {
          this.zoomMultiplier = Math.max(0.45, Math.min(this.maxZoom(), this.zoomMultiplier * previousDistance / distance));
        }
      } else {
        this.orbitYawOffset -= dx * 0.0065;
        this.orbitPitchOffset = Math.max(-0.32, Math.min(0.68, this.orbitPitchOffset + dy * 0.005));
      }
      this.userOrbitTimer = 4.0;
    });

    const releasePointer = (id) => {
      if (!pointers.delete(id)) return;
      this.isDragging = pointers.size > 0;
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, (e) => releasePointer(e.pointerId));
    }
    const clearPointers = () => {
      for (const id of pointers.keys()) releasePointer(id);
    };
    this._clearPointers = clearPointers;
    window.addEventListener('blur', clearPointers);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearPointers();
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomMultiplier = Math.max(0.45, Math.min(this.maxZoom(), this.zoomMultiplier + e.deltaY * 0.001));
    }, { passive: false });
  }

  // (the bird's-eye view may pull up much farther than the chase camera may pull back)
  maxZoom() { return this.activePresetId === 'topdown' ? 5 : 2.4; }

  setCameraPreset(presetId, snapImmediately = false) {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    this.activePresetId = preset.id;
    this.zoomMultiplier = Math.min(this.zoomMultiplier, this.maxZoom());
    this.camera.fov = preset.fov;
    this.camera.updateProjectionMatrix();
    if (snapImmediately) {
      this.initialized = false;
    }
  }

  applyGamepadInput(lookX, lookY, zoom, dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    if (this.activePresetId === 'topdown') {
      if (zoom) this.zoomMultiplier = Math.max(0.45, Math.min(this.maxZoom(), this.zoomMultiplier + zoom * 0.9 * dt));
      return;
    }
    if (this.activePresetId !== 'chase' && this.activePresetId !== 'pov') return;
    // POV uses the orbit angles, but only chase renders a zoomed camera distance.
    if (this.activePresetId !== 'chase') zoom = 0;
    if (!lookX && !lookY && !zoom) return;
    this.orbitYawOffset -= lookX * 2.0 * dt;
    this.orbitPitchOffset = Math.max(-0.32, Math.min(0.68, this.orbitPitchOffset + lookY * 1.25 * dt));
    this.zoomMultiplier = Math.max(0.45, Math.min(this.maxZoom(), this.zoomMultiplier + zoom * 0.9 * dt));
    this.userOrbitTimer = 4.0;
  }

  /** The heading a mission's own follow camera should stand behind (js/missions-wef.js): the entity's, or, where a
   *  touch screen's stick walks the figure by the camera's view, that view (the heading and the orbit around it), so
   *  that "up on the stick" stays "into the picture" under the mission's camera too */
  followYaw(heading) {
    const cm = this.controllerManager;
    return cm?.cameraSteering && cm.touchSteered ? heading + this.orbitYawOffset : heading;
  }

  resetOrbit() {
    this.orbitHold = 0;
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0.09;
    this.zoomMultiplier = 1;
    this.userOrbitTimer = 0;
  }

  resetForTeleport() {
    // Arrive with a fresh chase view, without carrying a previous drive or gesture into the destination.
    this._clearPointers();
    this.isDragging = false;
    this.resetOrbit();
    this.armLength = Infinity;
    this.smoothedSpeed = 0;
    this.followEntity = null;
    this.followOffset.set(0, 0, 0);
    this.followLookOffset.set(0, 0, 0);
    this.followBaseY = 0;
    // (the bird's-eye view is a way of playing, kept across a teleport; every other camera arrives as the chase)
    this.setCameraPreset(this.activePresetId === 'topdown' ? 'topdown' : 'chase', true);
  }

  // Pulls the camera in front of the buildings between it and the followed entity (see armEntry)
  applySpringArm(entity, dt) {
    const pivot = this._pivot.set(entity.position.x, entity.position.y + (entity.cameraTargetOffset?.y ?? 1.2), entity.position.z);
    const cur = this.currentPos;
    const dx = cur.x - pivot.x, dy = cur.y - pivot.y, dz = cur.z - pivot.z;
    const length = Math.hypot(dx, dy, dz);
    this.seeThrough.focus.copy(pivot);
    this.seeThrough.radius = entity.type === 'person' || entity.type === 'cyclist' ? 1.6 : 2.6;
    if (!(length > 0.3) || typeof this.controllerManager.nearColliders !== 'function') { this.armLength = Infinity; return; }
    let free = length;
    const mx = (pivot.x + cur.x) * 0.5, mz = (pivot.z + cur.z) * 0.5;
    const solids = this._armSolids ??= [];
    solids.length = 0;
    for (const c of this.controllerManager.nearColliders(mx, mz, Math.hypot(dx, dz) * 0.5 + CAMERA_CLEARANCE + 0.5)) {
      if (c.vehicle || c.parked || c.tree || c.post || !(c.maxY - (c.minY ?? -Infinity) >= ARM_MIN_HEIGHT)) continue;
      solids.push(c);
      const t = armEntry(c, pivot.x, pivot.y, pivot.z, cur.x, cur.y, cur.z, CAMERA_CLEARANCE);
      if (t !== null && t * length < free) free = t * length;
    }
    // in at once, out eased (a frame inside a wall shows its inside; a camera springing back and forth is worse)
    const ease = 1 - Math.exp(-dt * ARM_RELEASE);
    const target = Math.min(free, length);
    if (free < length && target < this.armLength) this.armLength = target;
    else if (this.armLength < length) {
      this.armLength += (target - this.armLength) * ease;
      if (target >= length && this.armLength > length - 0.05) this.armLength = Infinity; // (back out: free again)
    } else this.armLength = Infinity;
    if (!(this.armLength < length)) return;
    const k = Math.max(0, this.armLength) / length;
    cur.set(pivot.x + dx * k, pivot.y + dy * k, pivot.z + dz * k);
    // the shorter the arm, the more it rises, to look over the head or the roof instead of into the back of them (as
    // far as an overhang or a balcony above lets it)
    const lift = (1 - k) * (entity.type === 'person' || entity.type === 'cyclist' ? 0.12 : 1.0);
    let room = 1;
    for (const c of solids) {
      const t = armEntry(c, cur.x, cur.y, cur.z, cur.x, cur.y + lift, cur.z, CAMERA_CLEARANCE);
      if (t !== null && t < room) room = t;
    }
    cur.y += lift * room;
    // and turns toward the entity, which would otherwise slip out of the frame's edge or bottom at that distance
    this.currentLookAt.lerp(pivot, (1 - k) * 0.35);
    cur.y = Math.max(cameraGround(cur.x, cur.z, entity.position.y) + 0.55, cur.y);
  }

  getActivePreset() {
    return CAMERA_PRESETS.find((p) => p.id === this.activePresetId) || CAMERA_PRESETS[0];
  }

  onResize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  update(dt, elapsed) {
    const entity = this.controllerManager.getActiveEntity();
    // (in a VR headset the head is the camera: js/xr.js places the rig at the eye instead of a preset)
    if (this.xr?.presenting) {
      this.seeThrough.active = false;
      this.armLength = Infinity;
      this.initialized = false;
      this.xr.place(entity, dt);
      return;
    }
    const desiredPos = this._desiredPos;
    const desiredLook = this._desiredLook;

    if (this.userOrbitTimer > 0 && !this.isDragging) {
      this.userOrbitTimer = Math.max(0, this.userOrbitTimer - dt);
    }

    if (this.orbitHold > 0) this.orbitHold = Math.max(0, this.orbitHold - dt);
    if (!this.isDragging && this.userOrbitTimer <= 0 && !(this.orbitHold > 0) && Math.abs(entity.speed) > 0.5) {
      this.orbitYawOffset -= Math.round(this.orbitYawOffset / (Math.PI * 2)) * (Math.PI * 2);
      this.orbitYawOffset += (0.0 - this.orbitYawOffset) * (1 - Math.exp(-dt * 2.2));
    }

    // The follow cameras pull back with speed, eased so that they drift back as the entity speeds up (and in as it
    // slows down); speedLag is about how far their former world-space smoothing left them trailing at 60 FPS
    this.smoothedSpeed += (Math.abs(entity.speed) - this.smoothedSpeed) * (1 - Math.exp(-dt * 3.0));
    const speedLag = this.smoothedSpeed * 0.1;

    const totalYaw = entity.heading + this.orbitYawOffset;
    let seated = false;

    switch (this.activePresetId) {
      case 'chase': {
        const dist = entity.chaseDistance * this.zoomMultiplier * (1 + Math.min(0.25, this.smoothedSpeed * 0.01));
        const height = entity.chaseHeight * this.zoomMultiplier + Math.sin(this.orbitPitchOffset) * dist * 0.85;
        const horizDist = Math.cos(this.orbitPitchOffset) * dist + speedLag;
        // Wheeled vehicles on Davos' slopes: the camera frame tilts with the road (entity.slopePitch, positive when
        // the road falls away ahead), so that the camera stays over the road behind and the view down a hill keeps
        // the framing of level ground instead of turning into a bird's eye
        const slope = Math.tan(entity.slopePitch || 0) * Math.cos(this.orbitYawOffset);
        desiredPos.set(
          entity.position.x - Math.sin(totalYaw) * horizDist,
          entity.position.y + height + slope * horizDist,
          entity.position.z - Math.cos(totalYaw) * horizDist
        );
        // (never under the ground behind: Davos' streets lie well below the flat world's y = 0)
        desiredPos.y = Math.max(cameraGround(desiredPos.x, desiredPos.z, entity.position.y) + 0.65, desiredPos.y);

        const cam = cameraSpec(entity.type);
        const lookUpBias = cam.lookUpBias ?? CAMERA_DEFAULTS.lookUpBias;
        const lookAhead = cam.lookAhead ?? CAMERA_DEFAULTS.lookAhead;
        // (a touch screen on foot, walking by the camera's view, js/controllers.js _cameraSteered: the camera looks on
        // along its own view instead of ahead of the figure, so the picture stands still while the figure turns in it
        // and "right on the stick" stays right on the screen)
        const cm = this.controllerManager;
        const lookYaw = cm.cameraSteering && cm.touchSteered ? totalYaw : entity.heading;
        desiredLook.set(
          entity.position.x + Math.sin(lookYaw) * lookAhead,
          entity.position.y + entity.cameraTargetOffset.y + lookUpBias - slope * lookAhead,
          entity.position.z + Math.cos(lookYaw) * lookAhead
        );
        break;
      }

      case 'action': {
        const action = cameraSpec(entity.type).action ?? CAMERA_DEFAULTS.action;
        const sideOffset = action.side;
        const backDist = action.back + speedLag;
        const lowY = entity.type === 'helicopter' ? entity.position.y + 1.2 : entity.position.y + 0.92;

        desiredPos.set(
          entity.position.x - Math.sin(entity.heading) * backDist + Math.cos(entity.heading) * sideOffset,
          Math.max(cameraGround(entity.position.x, entity.position.z, entity.position.y) + 0.55, lowY),
          entity.position.z - Math.cos(entity.heading) * backDist - Math.sin(entity.heading) * sideOffset
        );
        desiredLook.set(
          entity.position.x + Math.sin(entity.heading) * 3.2,
          entity.position.y + 1.05,
          entity.position.z + Math.cos(entity.heading) * 3.2
        );
        break;
      }

      case 'pov': {
        // (the eye over the entity and ahead of it: the driver's seat, the groomer's high in its cab, the train
        // driver's behind the raked windscreen, the entity being the cab on the rails; `entity.pov`: the seat of the
        // body the car wears, js/gta-takeover.js)
        const pov = entity.pov ?? cameraSpec(entity.type).pov ?? CAMERA_DEFAULTS.pov;
        if (pov.seat && entity.mesh) {
          // A seat in the vehicle's own frame (js/cockpit-specs.js: [x to the driver's left, y up, z ahead]): the eye
          // rides with the body, its slope and its springs, so that the interior round it (js/cockpit.js) stands
          // still in the picture and the road moves; the drag looks about from the seat
          const m = liveMatrix(pov.anchor ?? entity.chassisPivot ?? entity.mesh, this._seatMatrix);
          // (pov.pitch: a seat that looks further down by itself, the quad's rider at the bars and the track)
          const pitch = seatPitch(this.orbitPitchOffset) - (pov.pitch || 0), yaw = this.orbitYawOffset, level = Math.cos(pitch);
          desiredPos.fromArray(pov.seat).applyMatrix4(m);
          desiredLook.set(Math.sin(yaw) * level, Math.sin(pitch), Math.cos(yaw) * level).transformDirection(m).multiplyScalar(40).add(desiredPos);
          this._seatUp.set(0, 1, 0).transformDirection(m);
          seated = true;
          break;
        }
        const fwdOffset = pov.forward;
        const eyeY = pov.eye;

        desiredPos.set(
          entity.position.x + Math.sin(entity.heading) * fwdOffset,
          entity.position.y + eyeY,
          entity.position.z + Math.cos(entity.heading) * fwdOffset
        );
        desiredLook.set(
          entity.position.x + Math.sin(totalYaw) * 40.0,
          entity.position.y + eyeY + Math.sin(-this.orbitPitchOffset) * 18.0 + 1.5,
          entity.position.z + Math.cos(totalYaw) * 40.0
        );
        break;
      }

      case 'topdown': {
        // (drags don't orbit here: north stays up, the wheel / a pinch / the pad zoom)
        const base = VEHICLE_SPECS[entity.type]?.topdown ?? 30;
        // the field of view is vertical: on a portrait screen (a phone) the width would shrink to a narrow strip of the
        // street, so the camera climbs until the width shows about what a landscape screen does
        const portrait = this.camera.aspect < 1 ? Math.pow(1 / this.camera.aspect, 0.75) : 1;
        const height = (base + Math.min(90, this.smoothedSpeed * 1.8)) * this.zoomMultiplier * portrait;
        const lead = Math.min(25, this.smoothedSpeed * 0.45);
        const tx = entity.position.x + Math.sin(entity.heading) * lead;
        const tz = entity.position.z + Math.cos(entity.heading) * lead;
        desiredLook.set(tx, entity.position.y, tz);
        desiredPos.set(tx, entity.position.y + height, tz);
        break;
      }

      case 'promenade': {
        const sway = Math.sin(elapsed * 0.22) * 1.5;
        desiredPos.copy(VIEWS.promenade.pos).x += sway;
        desiredLook.copy(VIEWS.promenade.look);
        break;
      }

      case 'kongress': {
        const sway = Math.sin(elapsed * 0.22) * 1.5;
        desiredPos.copy(VIEWS.kongress.pos).x += sway;
        desiredLook.copy(VIEWS.kongress.look);
        break;
      }

      case 'bahnhofPlatz': {
        const sway = Math.sin(elapsed * 0.22) * 1.5;
        desiredPos.copy(VIEWS.bahnhofPlatz.pos).x += sway;
        desiredLook.copy(VIEWS.bahnhofPlatz.look);
        break;
      }

      case 'davosersee': {
        const sway = Math.sin(elapsed * 0.22) * 1.5;
        desiredPos.copy(VIEWS.davosersee.pos).x += sway;
        desiredLook.copy(VIEWS.davosersee.look);
        break;
      }

      case 'schatzalp': {
        const sway = Math.sin(elapsed * 0.22) * 1.5;
        desiredPos.copy(VIEWS.schatzalp.pos).x += sway;
        desiredLook.copy(VIEWS.schatzalp.look);
        break;
      }

      case 'eisstadion': {
        const sway = Math.sin(elapsed * 0.22) * 1.5;
        desiredPos.copy(VIEWS.eisstadion.pos).x += sway;
        desiredLook.copy(VIEWS.eisstadion.look);
        break;
      }

      case 'dischma': {
        const sway = Math.sin(elapsed * 0.22) * 1.5;
        desiredPos.copy(VIEWS.dischma.pos).x += sway;
        desiredLook.copy(VIEWS.dischma.look);
        break;
      }

      case 'fixed': {
        // Spike test camera: window.__slopdavos.setCamera(px, py, pz, tx, ty, tz)
        desiredPos.copy(this.fixedPos || desiredPos);
        desiredLook.copy(this.fixedLook || desiredLook);
        break;
      }

      case 'drone': {
        const angle = elapsed * 0.07 + 0.65;
        const radius = 720.0 + Math.sin(elapsed * 0.23) * 140.0;
        const alt = 330.0 + Math.cos(elapsed * 0.19) * 90.0;
        const dx = Math.cos(angle) * radius;
        const dz = Math.sin(angle) * radius;
        // The valley's slopes rise hundreds of metres within the orbit: stay well above the terrain
        desiredPos.set(dx, Math.max(alt, groundHeight(dx, dz) + 120), dz);
        desiredLook.set(0.0, 35.0, 0.0);
        break;
      }
    }

    if (!this.initialized || this.activePresetId === 'pov') {
      this.currentPos.copy(desiredPos);
      this.currentLookAt.copy(desiredLook);
      this.initialized = true;
      this.followEntity = null; // the follow cameras re-anchor from here
    } else if (this.activePresetId === 'chase' || this.activePresetId === 'action' || this.activePresetId === 'topdown') {
      // Smoothed in the followed entity's frame rather than in world space. A world-space follower trails a moving
      // target by a distance that depends on the frame time (about speed x dt), so with uneven frame times the camera
      // surged back and forth behind an accelerating or fast car. Relative to the entity a steady drive keeps the
      // camera steady, while turns, orbit drags, zoom & the speed pull-back are still eased. The entity's height is
      // eased in world space (curbs, park lawns, jumps, the helicopter climbing).
      if (this.followEntity !== entity) {
        // preset or mode switch: start from where the camera is and glide over to the new framing
        this.followEntity = entity;
        this.followBaseY = entity.position.y;
        this.followOffset.subVectors(this.currentPos, entity.position);
        this.followLookOffset.subVectors(this.currentLookAt, entity.position);
      }
      const k = 1 - Math.exp(-dt * 8.5);
      this.followBaseY += (entity.position.y - this.followBaseY) * k;
      this.followOffset.lerp(desiredPos.sub(entity.position), k);
      this.followLookOffset.lerp(desiredLook.sub(entity.position), k);
      this.currentPos.set(entity.position.x, this.followBaseY, entity.position.z).add(this.followOffset);
      this.currentLookAt.set(entity.position.x, this.followBaseY, entity.position.z).add(this.followLookOffset);
      this.currentPos.y = Math.max(cameraGround(this.currentPos.x, this.currentPos.z, entity.position.y) + 0.55, this.currentPos.y);
    } else {
      this.followEntity = null;
      const k = 1 - Math.exp(-dt * 8.5);
      this.currentPos.lerp(desiredPos, k);
      this.currentLookAt.lerp(desiredLook, k);
    }

    const follow = this.activePresetId === 'chase' || this.activePresetId === 'action';
    if (follow) this.applySpringArm(entity, dt);
    else this.armLength = Infinity;
    this.seeThrough.active = follow;

    this.camera.position.copy(this.currentPos);
    // (straight down, lookAt needs an up that isn't the view direction: north)
    this.seated = seated;
    this.camera.up.copy(this.activePresetId === 'topdown' ? UP_NORTH : seated ? this._seatUp : UP_WORLD);
    this.camera.lookAt(this.currentLookAt);
  }
}

export { CAMERA_PRESETS, CameraSystem };
