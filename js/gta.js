import { hoursText } from './lift-hours.js';
import { heliModel, regOf, turnHeli, wearHeli } from './own-heli.js';
import * as THREE from 'three/webgpu';
import { surfaceHeight } from './terrain.js';
import { QUALITY } from './quality.js';
import { isWinter, onSeasonChange } from './season.js';
import { DAVOS_DATA } from './davos-geodata.js';
import {
  DEPOTS, VEHICLE_LABELS, VEHICLE_FOOTPRINTS, BOARD_RADIUS, GTA_START,
  findEnterable, canExit, exitSpots, pickExitSpot, inSeason, seasonOf, depotsByDistance,
  RETURN_TYPES, ROAD_TYPES, atDepot, returnDepot, shouldReturn
} from './vehicle-depots.js';
import { createTakeover } from './gta-takeover.js';
import { createDamage } from './gta-damage.js';
import { t } from './i18n.js';
import { msg } from './messages.js';
import { missionAllowsTakeover, RELEASE_DISTANCE } from './hijack.js';
import { el } from './dom.js';
import { KEYS, readJson } from './storage-keys.js';

// js/gta.js
// The GTA mode: the player is a pedestrian who gets into the vehicles of the valley, on the road or standing about (F, or G; in the snow
// groomer, whose tiller is F, only G; the touch screen's "Get in" button, the gamepad's X; Enter stays the missions'
// start, js/missions-world.js) and out of them again where they stop. There is no other way to change vehicles
// (the mode bar of the old game is gone); the missions still put the player straight into their vehicle
// (js/missions.js selectMode).
//
// One controlled entity per vehicle type (js/controllers.js); every other vehicle is a parked stand-in: a copy of the
// entity's model sharing its geometry and materials, no physics but a
// collider (controllers.parkedVehicles). Getting into a stand-in moves the real entity to its place and leaves a
// stand-in where the real one stood: any number of places, one entity per type. The places start at the depots of
// js/vehicle-depots.js (snow groomers, helicopters) and are kept in localStorage (STATE_KEY) as the player leaves them
// about. The car and the bike have no depots: they are put away (hidden, not solid) until the player takes one off the
// road or a mission brings its own, and what is left standing goes again once the player is far away. A helicopter left
// off its pads is flown back to the nearest empty depot by its crew once the player has been away from it a while
// (returnStrays; js/vehicle-depots.js shouldReturn), so the pads do not stand empty for good.
// The RhB (js/rhb.js): at a station, beside a train standing at the platform, "Board the RhB" rides along as a
// passenger (the camera follows the train, no controls) to any later station; at the line's end stations "T: Drive"
// takes the train over (the rhb mode).
// The vehicles on the road (js/gta-takeover.js, js/hijack.js): beside a car of the traffic standing or crawling (the VW
// T3s among them), "Take the <kind>" (F) puts the player into it; a VBD bus standing: "Drive the bus", one coming along: "Stop the bus";
// a bike standing at a signal: "Take the bike"; a car parked in a car park (js/parking.js): "Get in the <kind>". Got out
// of, they stand where they were left until the player is far away. The traffic's quads (js/gta-quads.js): "Take the quad".
// The lifts (js/lift-rides.js): at a station, on foot or on somebody's skis (the T-bars: only on them), F gets on; Space held hurries that line, T goes
// straight to the other end; off a chair at the top by itself, off a car where it stands in the station.
// Things at hand that are no vehicles (the door of a home, js/homebase-world.js) offer themselves through `offers`:
// the same prompt, key and touch button.

const STATE_KEY = KEYS.gta;
const STATE_VERSION = 1;
const VEHICLES = Object.keys(VEHICLE_LABELS); // (the modes one gets into: car, cyclist, helicopter, snowcat)
const STAND_INS = VEHICLES.filter((type) => type !== 'car'); // (a car left standing is the traffic's, js/gta-takeover.js)
// Stand-ins drawn round the camera (the mobile profile: fewer and nearer, to keep the draw calls down)
const SHOW_RADIUS = QUALITY.mobile ? { cyclist: 90, helicopter: 600, snowcat: 320 } : { cyclist: 220, helicopter: 1500, snowcat: 900 };
const MAX_SHOWN = QUALITY.mobile ? 5 : 24;
const GLYPHS = { in: '↗', out: '↙', board: '⇢' };
const ICONS = { car: { letter: 'T3', colour: '#3b82f6' }, cyclist: { letter: 'B', colour: '#22c55e' }, helicopter: { letter: 'H', colour: '#e11d2e' }, snowcat: { letter: 'G', colour: '#f97316' } };
const STATION_POS = new Map((DAVOS_DATA.stations || []).map((s) => [s.name, s]));
const ROAD_KINDS_OFF = new Set(['footway', 'path', 'track', 'steps', 'cycleway', 'pedestrian', 'bridleway', 'platform', 'corridor']);

/** Has the GTA mode been played here before (its parked vehicles saved)? */
export function hasGtaState() {
  return readJson(STATE_KEY)?.version === STATE_VERSION;
}

export function buildGta({ scene, controllerManager: cm, touchControls, actions = null, selectMode, rhb, missions = null, mapSystem = null, savePlayerState = null, traffic = null, vbd = null, trafficBodies = null, audio = null, lifts = null, veil = null, settled = null, cameraSystem = null }) {
  cm.gtaParkedLook = true;
  const missionRun = () => missions?.run || null;
  const winter = () => isWinter();

  // --- The stand-ins' models ------------------------------------------------------------------------------------------
  // A copy of an entity's model: shared geometry and materials, no lights, its moving parts at rest. The instanced
  // parts get storage attributes like the city's on WebGPU (js/main.js), so that they share their pipelines.
  function cloneModel(src) {
    const copy = src.clone(true);
    const a = [], b = [];
    src.traverse((o) => a.push(o));
    copy.traverse((o) => b.push(o));
    const lights = [];
    b.forEach((o, i) => {
      if (o.isLight) lights.push(o);
      if (o.isInstancedMesh && a[i]?.instanceMatrix?.isStorageInstancedBufferAttribute && !o.instanceMatrix.isStorageInstancedBufferAttribute) {
        o.instanceMatrix = new THREE.StorageInstancedBufferAttribute(o.instanceMatrix.array, 16);
      }
    });
    for (const l of lights) { l.target?.parent?.remove(l.target); l.parent?.remove(l); }
    copy.position.set(0, 0, 0);
    copy.rotation.set(0, 0, 0);
    copy.matrixAutoUpdate = true;
    return copy;
  }

  const templates = {};
  function buildTemplate(type) {
    const ent = cm.entities[type];
    if (!ent?.mesh) return null;
    // (the moving parts at rest while the model is copied: the bike upright, the helicopter level, its strobes dark)
    const saved = [];
    const hold = (obj, key, value) => { if (!obj) return; saved.push([obj, key, obj[key]]); obj[key] = value; };
    const visible = ent.mesh.visible;
    ent.mesh.visible = true;
    if (type === 'cyclist') { hold(ent.leanPivot?.rotation, 'z', 0); hold(ent.frontSteerPivot?.rotation, 'y', 0); hold(ent.handlebarPivot?.rotation, 'y', 0); }
    if (type === 'helicopter') {
      hold(ent.tiltPivot?.rotation, 'x', 0); hold(ent.tiltPivot?.rotation, 'z', 0); hold(ent.tiltPivot?.position, 'y', 0);
      for (const s of ent.strobes || []) hold(s, 'visible', false);
      hold(ent.rotorDisc, 'visible', false); // (the rotor at rest: no blur)
    }
    const copy = cloneModel(ent.mesh);
    for (let i = saved.length - 1; i >= 0; i--) { const [obj, key, value] = saved[i]; obj[key] = value; }
    ent.mesh.visible = visible;
    if (type === 'snowcat' || type === 'cyclist') ent.model?.park?.(copy); // (nobody in it, whatever the driven one's tiller and setter do; the bike on its stand)
    copy.name = `Parked${type}`;
    return copy;
  }
  for (const type of STAND_INS) templates[type] = buildTemplate(type);
  // Taking over the vehicles on the road
  const damage = createDamage({ scene, cm, traffic, missions, actions, mapSystem, audio }); // (the real forces, impacts, repairs)
  const takeover = createTakeover({ scene, cm, traffic, vbd, trafficBodies, audio, damage });
  damage.attach(takeover);
  damage.onChange = () => { dirty = true; };
  let savedTakeover = null, savedFlown = null;

  // --- The parked vehicles ------------------------------------------------------------------------------------------
  // { id, type, x, z, heading, season, label, depot, since, position: { x, y, z }, visual }
  // (since: when the player left it there, ms of Date.now(); null at a depot)
  let parked = [];
  const leftAt = {}; // { [type]: ms }: when the player got out of each type's entity (the real one, not a stand-in)
  let nextId = 1;
  let dirty = true;
  const group = new THREE.Group();
  group.name = 'GtaParkedVehicles';
  scene.add(group);

  const restY = (type, x, z) => (type === 'helicopter' ? surfaceHeight(x, z) + 0.25 : cm.getGroundHeight(x, z, type));
  function addParked({ type, x, z, heading, label = null, depot = null, season = seasonOf(type), since = depot ? null : Date.now(), bike = null, own = null }) {
    if (!STAND_INS.includes(type) || ![x, z, heading].every(Number.isFinite)) return null;
    const p = { id: nextId++, type, x, z, heading, label, depot, season, since, bike, own, position: { x, y: restY(type, x, z), z }, visual: null };
    parked.push(p);
    dirty = true;
    return p;
  }
  function removeParked(p) {
    parked = parked.filter((q) => q !== p);
    if (p.visual) { group.remove(p.visual); p.visual = null; }
    dirty = true;
  }
  // The stand-ins in this season are solid (controllers.js dynamicColliders)
  // (a mission that lands on a pad, def.pad: the helicopter that stands there has made room as long as it runs; its box
  // held the arriving one off, 1.3 + 4.5 = 5.8 m beside the middle)
  let padOf = null; // (the run's pad, or null)
  const madeRoom = (p) => !!padOf && p.type === 'helicopter' && Math.hypot(p.x - padOf.x, p.z - padOf.z) < padOf.r + VEHICLE_FOOTPRINTS.helicopter.halfL;
  function clearPad() {
    const run = missionRun(), pad = run?.def?.mode === 'helicopter' && Number.isFinite(run.def.pad?.r) ? run.def.pad : null;
    if (pad === padOf) return;
    padOf = pad;
    refreshColliders();
  }
  function refreshColliders() {
    cm.parkedVehicles = parked.filter((p) => inSeason(p, winter()) && !madeRoom(p)).concat(takeover.colliders());
  }

  // On the slope like the driven vehicles (controllers.js update: pitch over the wheelbase, roll over the track)
  const SLOPE = { cyclist: [0.55, 0], snowcat: [2.4, 1.6], helicopter: [0, 0] };
  function placeVisual(p) {
    const v = p.visual;
    p.position.y = restY(p.type, p.x, p.z);
    v.position.set(p.x, p.position.y, p.z);
    v.rotation.order = 'YXZ';
    v.rotation.set(0, p.heading, 0);
    const [half, track] = SLOPE[p.type];
    if (half) {
      const fx = Math.sin(p.heading), fz = Math.cos(p.heading), y = p.position.y;
      const front = surfaceHeight(p.x + fx * half, p.z + fz * half, y), back = surfaceHeight(p.x - fx * half, p.z - fz * half, y);
      v.rotation.x = Math.atan2(back - front, 2 * half);
      if (track) {
        const left = surfaceHeight(p.x + fz * track, p.z - fx * track, y), right = surfaceHeight(p.x - fz * track, p.z + fx * track, y);
        v.rotation.z = Math.atan2(left - right, 2 * track);
      }
    }
    v.updateMatrixWorld(true);
  }

  let frame = 0;
  const camPos = new THREE.Vector3();
  function updateVisuals(camera) {
    camPos.copy(camera.position);
    const w = winter();
    const near = [];
    for (const p of parked) {
      const d = Math.hypot(p.x - camPos.x, p.z - camPos.z);
      const want = inSeason(p, w) && !madeRoom(p) && d < SHOW_RADIUS[p.type] && templates[p.type];
      if (want) near.push([d, p]);
      else if (p.visual) {
        p.visual.visible = false;
        // (far away: let the copy go; it is cheap to make again)
        if (d > SHOW_RADIUS[p.type] * 2) { group.remove(p.visual); p.visual = null; }
      }
    }
    near.sort((a, b) => a[0] - b[0]);
    near.forEach(([, p], i) => {
      const show = i < MAX_SHOWN;
      if (show && !p.visual) {
        p.visual = p.own ? ownVisual(p.own) : templates[p.type].clone(true);
        if (p.bike) cm.entities.cyclist.model?.park?.(p.visual, p.bike);
        // (the instanced parts: storage attributes again, see cloneModel)
        p.visual.traverse((o) => { if (o.isInstancedMesh && !o.instanceMatrix.isStorageInstancedBufferAttribute && cm.entities[p.type]?.mesh) fixInstanced(o, p.type); });
        group.add(p.visual);
        placeVisual(p);
      }
      if (p.visual) {
        if (show && !p.visual.visible) placeVisual(p); // (the terrain under it may have sharpened meanwhile)
        p.visual.visible = show;
      }
    });
  }
  /** One of the player's own helicopters at rest (its origin where the Rega's is: js/own-heli.js) */
  function ownVisual(own) { const g = new THREE.Group(), m = heliModel(own.look).group; m.position.y = -0.25; g.add(m); return g; }
  const storageTypes = {};
  function fixInstanced(o, type) {
    if (storageTypes[type] === undefined) {
      let storage = false;
      cm.entities[type].mesh.traverse((q) => { if (q.isInstancedMesh && q.instanceMatrix.isStorageInstancedBufferAttribute) storage = true; });
      storageTypes[type] = storage;
    }
    if (storageTypes[type]) o.instanceMatrix = new THREE.StorageInstancedBufferAttribute(o.instanceMatrix.array, 16);
  }

  // The bike while nobody has one: put away, hidden, until the player gets onto one at a signal or in a mission. (The car
  // likewise: js/gta-takeover.js leaveCar.)
  const stowed = new Set();
  function stow(type) {
    stowed.add(type);
    cm.setEntityHidden(type, true);
  }

  // --- Saved state ----------------------------------------------------------------------------------------------------
  function save() {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify({
        version: STATE_VERSION,
        parked: parked.filter((p) => !p.own).map(({ type, x, z, heading, label, depot, since }) => ({ type, x: +x.toFixed(2), z: +z.toFixed(2), heading: +heading.toFixed(4), label, depot, since })),
        leftAt, flown: cm.entities.helicopter.own?.id ?? null, // (one's own: the others stand on their pads again)
        takeover: takeover.state()
      }));
      dirty = false;
    } catch { /* (no storage) */ }
    savePlayerState?.(); // (the players' places go with the stand-ins')
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STATE_KEY));
      if (s?.version !== STATE_VERSION || !Array.isArray(s.parked)) return false;
      // (an older save without `since`: left just now; a stand-in of a depot given up since stays away. What was left of
      // the road's vehicles does not outlast the page, like a taken car: nor do the vans and bikes of an older save, at
      // the fixed places they had or left about)
      for (const p of s.parked) if (!ROAD_TYPES.includes(p.type) && (!p.depot || DEPOTS.some((d) => d.id === p.depot))) addParked(p);
      Object.assign(leftAt, s.leftAt || {});
      savedTakeover = s.takeover || null;
      savedFlown = s.flown || null;
      return true;
    } catch { return false; }
  }

  // A first visit: each type's entity at its depot nearest the start, a stand-in at each other depot (the car and the bike
  // have none: put away below); the pedestrian by the Bahnhof Davos Platz
  // (a mission begun by link, ?mission=: its vehicle stays where the mission put the player, every depot gets a stand-in)
  function firstVisit() {
    const busy = !!missionRun();
    for (const type of VEHICLES) {
      if (ROAD_TYPES.includes(type)) continue;
      const depots = depotsByDistance(DEPOTS, type, GTA_START.x, GTA_START.z);
      const own = busy && type === cm.activeMode ? null : depots.shift();
      if (own) cm.placeEntity(type, own.x, own.z, own.heading);
      for (const d of depots) addParked({ type, x: d.x, z: d.z, heading: d.heading, label: d.label, depot: d.id, season: d.season });
    }
    if (busy) {
      cm.placeEntity('person', GTA_START.x, GTA_START.z, GTA_START.heading);
      return;
    }
    selectMode('person');
    cm.teleportActiveTo(GTA_START.x, GTA_START.z, GTA_START.heading);
  }

  const restored = load();
  if (!restored) firstVisit();
  else if (cm.activeMode === 'rhb') {
    // (saved on a train: back on foot by the tracks)
    const p = cm.getActiveEntity().position;
    const { x, z } = p;
    selectMode('person');
    cm.teleportActiveTo(x, z, 0);
  }
  cm.setEntityHidden('person', cm.activeMode !== 'person');
  if (cm.activeMode !== 'cyclist') stow('cyclist');
  for (const type of RETURN_TYPES) if (type !== cm.activeMode && !Number.isFinite(leftAt[type])) leftAt[type] = Date.now(); // (an older save)
  takeover.restore(savedTakeover); // (the taken car or bus driven on, or the car put away)
  function applySeason() {
    // the groomer stays in its shed in summer (unless the player drives it)
    cm.setEntityHidden('snowcat', !winter() && cm.activeMode !== 'snowcat');
    refreshColliders();
  }
  applySeason();
  onSeasonChange(applySeason);
  save(); // (with the players where this has put them: a reload finds both)

  // --- Modes changed by anyone (getting in and out here; a mission putting the player into its vehicle) -------------
  let switching = false; // (a change made here: no bookkeeping for code switches)
  let codeSwitch = null; // { type, x, z, heading, frames }: a vehicle taken by code, where it stood before
  cm.onModeChange((prev, next) => {
    // (out of a taken vehicle by code, a mission's start: it stays where it stands)
    if (prev === 'car' && !switching && takeover.body) takeover.leaveBody();
    // (the car, or the bike put away: it comes out where the mission puts it, no stand-in where it was hidden)
    const revived = next === 'car' || stowed.has(next);
    cm.setEntityHidden('person', next !== 'person');
    stowed.delete(next);
    if (VEHICLES.includes(next) && cm.entities[next].hidden) cm.setEntityHidden(next, false);
    if (prev === 'snowcat' && !winter()) cm.setEntityHidden('snowcat', true);
    if (!switching && VEHICLES.includes(next) && !revived) {
      const e = cm.entities[next];
      codeSwitch = { type: next, x: e.position.x, z: e.position.z, heading: e.heading, frames: 0 };
    }
    if (RETURN_TYPES.includes(prev)) leftAt[prev] = Date.now();
    delete leftAt[next];
    if (next !== 'rhb') ride = null;
  });
  // A mission taking the player out of a vehicle of the road (a taken taxi, a bus): it stays where it stands, as when
  // getting out, and the mission drives the player's own car. Otherwise the car went on wearing the taken body (a
  // mission already in 'car' changes no mode), getting out of the mission's car left that body standing and put the car
  // away, and there was nothing to get back into (the patrol car of the speed check).
  missions?.beforeStart?.add(() => {
    if (!takeover.body) return;
    const inCar = cm.activeMode === 'car';
    takeover.leaveBody();
    if (inCar) cm.setEntityHidden('car', false);
    refreshColliders();
    save();
  });

  // A vehicle moved by code (a mission's start) leaves a stand-in where it stood, and takes the place of a stand-in it
  // lands on (the mission's helipad), so the count stays the same
  function bookkeepCodeSwitch() {
    const mode = cm.activeMode;
    if (codeSwitch) {
      const e = cm.entities[codeSwitch.type];
      if (Math.hypot(e.position.x - codeSwitch.x, e.position.z - codeSwitch.z) > 20) {
        if (!parked.some((p) => p.type === codeSwitch.type && Math.hypot(p.x - codeSwitch.x, p.z - codeSwitch.z) < 6)) addParked({ ...codeSwitch, since: Date.now() });
        codeSwitch = null;
      } else if (++codeSwitch.frames > 90) codeSwitch = null;
    }
    if (VEHICLES.includes(mode)) {
      const e = cm.entities[mode];
      for (const p of parked) {
        if (p.type === mode && Math.hypot(p.x - e.position.x, p.z - e.position.z) < Math.max(2, 2 * VEHICLE_FOOTPRINTS[mode].halfL)) { removeParked(p); break; }
      }
    }
  }

  // --- Roads (the pedestrian steps out beside the vehicle, off the roadway if it can) --------------------------------
  let roadCells = null;
  const ROAD_CELL = 32;
  function onRoad({ x, z }) {
    if (!roadCells) {
      roadCells = new Map();
      for (const r of DAVOS_DATA.roads || []) {
        if (ROAD_KINDS_OFF.has(r.kind) || !r.pts) continue;
        const half = (r.width || 4) / 2;
        for (let i = 0; i + 3 < r.pts.length; i += 2) {
          const seg = [r.pts[i], r.pts[i + 1], r.pts[i + 2], r.pts[i + 3], half];
          const x0 = Math.floor((Math.min(seg[0], seg[2]) - half) / ROAD_CELL), x1 = Math.floor((Math.max(seg[0], seg[2]) + half) / ROAD_CELL);
          const z0 = Math.floor((Math.min(seg[1], seg[3]) - half) / ROAD_CELL), z1 = Math.floor((Math.max(seg[1], seg[3]) + half) / ROAD_CELL);
          for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
            const k = `${ix},${iz}`;
            (roadCells.get(k) || roadCells.set(k, []).get(k)).push(seg);
          }
        }
      }
    }
    for (const [ax, az, bx, bz, half] of roadCells.get(`${Math.floor(x / ROAD_CELL)},${Math.floor(z / ROAD_CELL)}`) || []) {
      const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
      const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
      if (Math.hypot(x - ax - t * dx, z - az - t * dz) < half + 0.4) return true;
    }
    return false;
  }

  // --- What the player can do here -------------------------------------------------------------------------------
  let ride = null; // { train, lastStation }: riding the RhB as a passenger
  // What else is at hand for the pedestrian: (p) => { distance, label, sub, tap (the touch button's word), passing, run() } | null
  const offers = [(p) => damage.towOffer(p)];
  function offerAt(p) {
    let best = null;
    for (const offer of offers) {
      const o = offer(p);
      if (o && (!best || o.distance < best.distance)) best = o;
    }
    return best ? { kind: 'offer', ...best } : null;
  }
  // During a mission only the switches its current step allows (e.g. out of the patrol car and back)
  function missionAllows(mode) {
    const run = missionRun();
    if (!run) return true;
    if (run.phase === 'intro' || run.phase === 'done' || run.phase === 'failed' || run.phase === 'aborted') return false;
    const allowed = run.def?.objectives?.[run.index]?.allowModes || run.def?.allowModes || [run.def?.mode];
    return allowed.includes(mode);
  }
  function enterCandidates() {
    const w = winter();
    const list = [];
    for (const p of parked) if (inSeason(p, w)) list.push({ kind: 'parked', type: p.type, x: p.x, y: p.position.y, z: p.z, heading: p.heading, ref: p });
    for (const type of VEHICLES) {
      const e = cm.entities[type];
      // (a mission may hide the van behind its own car, the patrol car: it can still be got into)
      if (!e || e.hidden || (e.mesh.visible === false && !missionRun()) || type === cm.activeMode) continue;
      list.push({ kind: 'entity', type, x: e.position.x, y: e.position.y, z: e.position.z, heading: e.heading, ref: e });
    }
    return list;
  }
  // The action on offer: { kind: 'enter' | 'board' | 'exit', label, ... } or null; `blocked`: why getting out waits
  function currentAction() {
    const mode = cm.activeMode;
    const ent = cm.getActiveEntity();
    const p = ent.position;
    if (mode === 'person' && cm.paragliding) return null; // (the wing is out, js/paraglide-free.js: no vehicles meanwhile)
    // (the lifts: not during a mission, whose own way it is; on skis while they are slow enough)
    const lift = mode === 'person' && !missionRun() && (!cm.snowGear || cm.snowGear.calm) ? lifts?.boardable(p.x, p.y, p.z, { gear: !!cm.snowGear }) : null;
    const ascent = lift && { kind: 'lift', lift, distance: lift.distance, label: lift.line.kind === 'tow' ? msg('Take the T-bar: {line}', 'Anbügeln: {line}', { line: lift.line.name }) : msg('Get on: {line}', 'Einsteigen: {line}', { line: lift.line.name }), tap: lift.line.kind === 'tow' ? msg('T-bar', 'Anbügeln') : null, sub: liftWay(lift.line, lift.to) };
    if (mode === 'person' && cm.snowGear) { // (on somebody's skis, js/ski-theft.js: off with them first)
      const shut = ascent ? null : closedLift(p, true), own = cm.snowGear.action();
      return ascent || (shut && own ? { ...own, sub: `${shut.label}: ${shut.sub}` } : own);
    }
    if (mode === 'person') {
      const vehicle = findEnterable({ x: p.x, y: p.y, z: p.z }, enterCandidates().filter((c) => missionAllows(c.type)));
      // (a door at hand, nearer than any vehicle; not during a mission. A lift stands back behind whatever is right here,
      // but not behind somebody who only comes past: `passing`, the skiers of js/ski-theft.js)
      const door = missionRun() || !offers.length ? null : offerAt(p), offer = ascent && !(door && !door.passing && door.distance < 3) ? ascent : door;
      if (offer === ascent && ascent && !(vehicle && vehicle.distance < 3)) return ascent;
      const nearer = (o) => !!o && !!offer && offer.distance < o.distance;
      const train = missionAllows('rhb') && !missionRun() ? rhb?.boardable?.(p.x, p.z, BOARD_RADIUS) : null;
      if (train && (!vehicle || train.distance < vehicle.distance) && !nearer(train)) {
        const drive = rhb.isTerminus?.(train.station);
        return { kind: 'board', train: train.train, station: train.station, drive, label: 'Board the RhB', sub: `${train.station.name}${drive ? ' · T: drive it' : ''}` };
      }
      // the vehicles on the road (during a mission only if it allows it)
      const taking = missionAllowsTakeover(missionRun()) ? takeover.candidate({ x: p.x, y: p.y, z: p.z }) : null;
      if (taking && (!vehicle || taking.distance < vehicle.distance) && (!train || taking.distance < train.distance) && !nearer(taking)) return taking;
      if (offer && (!vehicle || offer.distance < vehicle.distance)) return offer;
      // (a mission's work vehicle on the player's car, js/missions-work.js workVehicle: by its own name)
      const name = (vehicle?.kind === 'entity' && vehicle.type === 'car' && (missionRun()?.vehicle?.label || (missionRun()?.features?.policeCar && 'patrol car'))) || (ownName(vehicle) || VEHICLE_LABELS[vehicle?.type]);
      if (vehicle) return { kind: 'enter', target: vehicle, label: msg('Get in the {v}', 'Einsteigen: {v|t}', { v: name }), sub: vehicle.kind === 'parked' ? vehicle.ref.label || null : null };
      return offer || closedLift(p) || towHint(p) || doorHint(p);
    }
    if (mode === 'lift') {
      const out = lifts.exit();
      return out && (out.ok || !lifts.ride.line.circulates) ? { kind: 'exit', ok: out.ok, reason: msg('Only at the station', 'Erst an der Station'), label: 'Get off', sub: out.ok ? out.name : null } : null; // (a chair lets go by itself)
    }
    if (!missionAllows('person')) return null;
    if (mode === 'rhb') {
      const train = cm.rhbPassenger;
      const seat = train ? rhb?.seat?.(train) : null;
      const station = train ? seat?.station : 'cab';
      const check = canExit('rhb', { speed: ent.speed, station });
      if (!train && !check.ok) check.reason = 'Brake to a stop first (S)';
      // (single track: the signal at the passing loop holds the driver until the other train is through)
      const wait = !train && !missionRun() ? rhb?.waiting?.() : null;
      if (wait) return { kind: 'exit', ok: check.ok, reason: check.reason, label: 'Leave the cab', sub: msg(`Signal at stop in ${wait.name}: another train on the single track, it is on its way`, `Signal auf Halt in ${wait.name}: Auf der Einspurstrecke fährt noch ein Zug, er kommt gleich`) };
      return { kind: 'exit', ok: check.ok, reason: check.reason, label: train ? 'Get off' : 'Leave the cab', sub: train && seat?.station ? seat.station.name : check.reason };
    }
    if (!VEHICLES.includes(mode)) return null;
    const agl = p.y - surfaceHeight(p.x, p.z);
    const check = canExit(mode, { speed: ent.speed + Math.abs(ent.verticalSpeed || 0), agl });
    return { kind: 'exit', ok: check.ok, reason: check.reason, label: 'Get out', sub: check.ok ? null : check.reason };
  }

  // --- The player's own helicopters (js/homebase.js ownHelis, js/own-heli.js) ------------------------------------------
  cm.heliWorn = (ent, dt, running) => turnHeli(ent, dt, running, !!ent.cockpitShown);
  const ownName = (v) => { const own = v?.type === 'helicopter' && (v.kind === 'parked' ? v.ref.own : cm.entities.helicopter.own); return own ? msg('{reg}, your helicopter', '{reg}, dein Helikopter', { reg: regOf(own.look) }) : null; };
  /** Which there are now: new ones stand on their pads, sold or let ones go */
  function setOwnHelis(list) {
    const ent = cm.entities.helicopter;
    cm.ownHelis = list; // (js/missions-shuttle.js flies the first of them)
    if (savedFlown) { const own = list.find((q) => q.id === savedFlown); if (own) wearHeli(ent, own); savedFlown = null; }
    for (const p of parked.filter((q) => q.own && !list.some((o) => o.id === q.own.id))) removeParked(p);
    for (const own of list) if (ent.own?.id !== own.id && !parked.some((p) => p.own?.id === own.id)) addParked({ type: 'helicopter', x: own.x, z: own.z, heading: own.heading, label: null, since: null, own });
    refreshColliders();
  }
  // (a mission flies the Rega's, or another of its own: the player's stays where it stands, or goes back to its pad from the air)
  missions?.beforeStart?.add(() => {
    const ent = cm.entities.helicopter, own = ent.own;
    if (!own) return;
    const low = ent.position.y - surfaceHeight(ent.position.x, ent.position.z) < 1.5, at = low ? { x: ent.position.x, z: ent.position.z, heading: ent.heading } : own;
    addParked({ type: 'helicopter', x: at.x, z: at.z, heading: at.heading, label: null, own });
    wearHeli(ent, null);
    if (cm.activeMode !== 'helicopter') stow('helicopter');
    refreshColliders();
  });

  // --- Getting in ---------------------------------------------------------------------------------------------------
  // (a bike left standing looks as the one that was ridden: { kind, paint }, js/controllers.js setBikeKind)
  const bikeLook = (type) => (type === 'cyclist' ? cm.entities.cyclist.bikeLook || null : null);
  const ownOf = (type) => (type === 'helicopter' ? cm.entities.helicopter.own || null : null);
  function enter(target) {
    const type = target.type;
    const ent = cm.entities[type];
    switching = true;
    try {
      if (target.kind === 'parked') {
        const stand = target.ref;
        // the real one (where it was left) becomes a stand-in; it takes the stand-in's place
        if (!ent.hidden && ent.mesh.visible !== false) {
          addParked({ type, x: ent.position.x, z: ent.position.z, heading: ent.heading, label: ownOf(type) ? regOf(ownOf(type).look) : null, bike: bikeLook(type), own: ownOf(type) });
        }
        if (type === 'cyclist') cm.setBikeKind?.(stand.bike?.kind, stand.bike?.paint);
        if (type === 'helicopter') wearHeli(ent, stand.own);
        removeParked(stand);
        cm.setEntityHidden(type, false);
        cm.placeEntity(type, stand.x, stand.z, stand.heading);
      }
      selectMode(type);
    } finally {
      switching = false;
    }
    refreshColliders();
    save();
  }

  // A vehicle of the road (js/gta-takeover.js): the player's entity of its type to its place, a stand-in left where the
  // entity stood (unless it was put away)
  function take(a) {
    switching = true;
    try {
      takeover.take(a, {
        place(type, x, z, heading, wear = null) {
          const ent = cm.entities[type];
          if (!ent.hidden && ent.mesh.visible !== false) {
            if (type === 'car') takeover.leaveCar(); // (a mission's van got out of: one of the traffic's from here on)
            else addParked({ type, x: ent.position.x, z: ent.position.z, heading: ent.heading, label: ownOf(type) ? regOf(ownOf(type).look) : null, bike: bikeLook(type), own: ownOf(type) });
          }
          cm.setEntityHidden(type, false);
          wear?.();
          cm.placeEntity(type, x, z, heading);
          selectMode(type);
        }
      });
    } finally {
      switching = false;
    }
    refreshColliders();
    save();
  }

  function board(action, drive = false) {
    switching = true;
    try {
      if (drive) cm.setMode('rhb', { train: action.train });
      else cm.setMode('rhb', { passenger: action.train });
      if (cm.activeMode !== 'rhb') return false;
      selectMode('rhb');
    } finally {
      switching = false;
    }
    ride = drive ? null : { train: action.train, lastStation: action.station };
    return true;
  }

  // --- The lifts ----------------------------------------------------------------------------------------------------
  const liftWay = (line, end) => msg('To: {place}', 'Nach: {place|t}', { place: lifts.placeName(line, end) });
  /** By a lift that does not run at this hour (js/lift-hours.js): when it does */
  function closedLift(p, gear = false) {
    const at = missionRun() ? null : lifts?.boardable(p.x, p.y, p.z, { gear, gearless: true, closed: true });
    if (!at) return null;
    const hours = hoursText(at.line.id, at.end), why = msg('Closed, runs {hours}', 'Geschlossen, fährt {hours}', { hours });
    return { kind: 'offer', distance: at.distance, label: at.line.name, sub: why, tap: msg('Closed', 'Geschlossen'), run: () => flash(msg('{lift} runs {hours}', '{lift} fährt {hours} Uhr', { lift: at.line.name, hours }), 3200) };
  }
  /** On foot by a T-bar: what it takes to ride it */
  function towHint(p) {
    const at = missionRun() ? null : lifts?.boardable(p.x, p.y, p.z, { gearless: true });
    if (at?.line.kind !== 'tow') return null;
    const why = msg('On skis or a snowboard only', 'Nur mit Ski oder Snowboard');
    return { kind: 'offer', distance: at.distance, label: at.line.name, sub: why, tap: msg('Skis only', 'Nur mit Ski'), run: () => flash(msg('Borrow somebody’s skis first: stop a skier on the run', 'Hol dir zuerst Ski: Halte auf der Piste jemanden an'), 3200) };
  }
  /** At the door of a station one walks into (js/parsenn-rooms.js): where its train is */
  function doorHint(p) {
    const at = missionRun() ? null : lifts?.doorway?.(p.x, p.y, p.z);
    if (!at) return null;
    const why = msg('Inside, on the platform', 'Drinnen auf dem Perron');
    return { kind: 'offer', distance: at.distance, label: at.line.name, sub: why, tap: msg('Go in', 'Hinein'), run: () => flash(msg('Walk in through the door and follow the signs to the train', 'Geh durch die Tür hinein und folge den Schildern zum Zug'), 3200) };
  }
  // Onto the next chair, or into the car that stands there; a long wait passes behind a fade
  function boardLift(at) {
    const soon = lifts.fades(at);
    const go = () => {
      if (cm.activeMode !== 'person' || missionRun() || !at.line.running()) return;
      const stop = at.line.stops[at.end];
      cm.snowGear?.suspend?.();
      lifts.board(at, { soon });
      switching = true;
      try { selectMode('lift'); } finally { switching = false; }
      // (the pedestrian the save knows waits at the station's door: js/main.js savePlayerState)
      cm.placeEntity('person', stop.x, stop.z, stop.heading);
      cameraSystem?.resetOrbit();
      if (soon) recentre();
    };
    if (soon && veil) veil(go); else go();
    return true;
  }
  /** The camera behind the player at once (after a jump behind the fade) */
  function recentre() { if (cameraSystem) { cameraSystem.followEntity = null; cameraSystem.initialized = false; } }
  // Off: set down at the station's spot in the open, on the skis if the player came with them
  function leaveLift() {
    const stop = lifts.exit()?.stop;
    switching = true;
    try { selectMode('person'); } finally { switching = false; } // (js/controllers.js lets go of the chair)
    if (stop) {
      const room = cm.snowGear ? null : stop.inside; // (on the platform; with skis outside)
      if (room) cm.placeEntity('person', room.x, room.z, room.heading, room.y);
      else if (cm.isSpotClear('person', stop.x, stop.z, stop.heading)) cm.placeEntity('person', stop.x, stop.z, stop.heading);
      else cm.teleportActiveTo(stop.x, stop.z, stop.heading);
    }
    cm.snowGear?.resume?.();
    cameraSystem?.resetOrbit();
    save();
  }
  function skipLift() {
    if (!lifts?.skippable) return false;
    // (on a phone the town at the other end is built meanwhile: js/main.js `settled`)
    if (veil) veil(() => { if (lifts.skip()) { leaveLift(); recentre(); return settled?.(); } }); else if (lifts.skip()) leaveLift();
    return true;
  }
  // At the end of the way the chair lets go of the player by itself; into a tunnel (the Parsennbahn's ends) behind a fade
  let leavingLift = false;
  function followLift() {
    const ride = lifts?.ride;
    if (cm.activeMode !== 'lift' || ride?.state !== 'off') { leavingLift = false; return; }
    if (!ride.dark || !veil) leaveLift();
    else if (!leavingLift) { leavingLift = true; veil(() => { if (cm.activeMode === 'lift') { leaveLift(); recentre(); } }); }
  }

  // --- Getting out --------------------------------------------------------------------------------------------------
  const tooHigh = (spot, y) => Math.abs(cm.getGroundHeight(spot.x, spot.z, 'person', y) - y) > 1.6;
  function exit() {
    const mode = cm.activeMode;
    if (mode === 'lift') { leaveLift(); return; }
    const ent = cm.getActiveEntity();
    let spots;
    if (mode === 'rhb') {
      const train = cm.rhbPassenger || rhb?.trains?.find((t) => t.manual);
      spots = train ? rhb.alightSpots(train, { driver: !cm.rhbPassenger }) : [];
    } else spots = exitSpots(mode, ent.position.x, ent.position.z, ent.heading, mode === 'car' ? takeover.footprint() : null);
    // (it stays where it stands, one of the traffic's, and the car is put away; a mission's own car waits for the player)
    const leaving = mode === 'car' && (!!takeover.body || !missionRun());
    const baseY = mode === 'rhb' ? ent.position.y - 0.9 : mode === 'helicopter' ? ent.position.y - 0.25 : ent.position.y;
    const free = (s) => cm.isSpotClear('person', s.x, s.z, s.heading) && !tooHigh(s, baseY);
    const spot = pickExitSpot(spots, free, onRoad) || spots[0];
    switching = true;
    try {
      selectMode('person');
    } finally {
      switching = false;
    }
    ride = null;
    if (spot) {
      if (free(spot)) cm.placeEntity('person', spot.x, spot.z, spot.heading);
      else cm.teleportActiveTo(spot.x, spot.z, spot.heading); // (nothing free right beside it: the nearest clear spot)
    }
    if (mode === 'snowcat' && !winter()) cm.setEntityHidden('snowcat', true);
    if (leaving) { takeover.leaveCar(); refreshColliders(); }
    save();
  }

  // A helicopter left off its pads (a stand-in, or the entity itself with the player out of it) goes back to the nearest
  // empty depot once it has stood a while and the player is far away (js/vehicle-depots.js shouldReturn, returnDepot);
  // not during a mission (its helicopter stands where the mission put it)
  function returnStrays() {
    if (missionRun()) return;
    const me = cm.getActiveEntity().position;
    const now = Date.now();
    for (const type of RETURN_TYPES) {
      if (cm.activeMode === type) continue;
      const e = cm.entities[type];
      const all = parked.filter((p) => p.type === type).map((p) => ({ x: p.x, z: p.z, ref: p, entity: false }));
      if (e && !e.hidden && e.mesh.visible !== false) all.push({ x: e.position.x, z: e.position.z, ref: e, entity: true });
      for (const v of all) {
        const since = v.entity ? leftAt[type] : v.ref.since;
        const own = type === 'helicopter' && v.ref.own, places = own ? [{ id: `own-${own.id}`, type, x: own.x, z: own.z, heading: own.heading, season: 'all', label: regOf(own.look) }] : DEPOTS;
        if (!shouldReturn(places, type, v.x, v.z, since, me, now)) continue;
        const home = returnDepot(places, type, v.x, v.z, all.filter((o) => o !== v));
        if (!home) continue;
        if (v.entity) {
          cm.placeEntity(type, home.x, home.z, home.heading);
          leftAt[type] = now; // (standing at a depot now: shouldReturn lets it be)
        } else {
          Object.assign(v.ref, { x: home.x, z: home.z, heading: home.heading, label: home.label, depot: home.id, since: null });
          v.ref.position.y = restY(type, home.x, home.z);
          if (v.ref.visual) placeVisual(v.ref);
        }
        v.x = home.x; v.z = home.z; // (the pad is taken now, for the next stray)
        dirty = true;
        flash(msg('The crew flew the {what} back to {where}', 'Die Crew hat den {what} zurück nach {where|t} geflogen', { what: VEHICLE_LABELS[type], where: home.label }));
      }
    }
  }

  // What a mission leaves behind: its van with the player out of it becomes one of the traffic's, like any car got out of
  // (not where the mission drove a model of its own, a mower or the patrol car: that goes with it, and the car is put
  // away); and the car the player still sits in is seen again (such a mission had hidden it, js/missions-work.js)
  let ownModel = false;
  function settleCar() {
    const car = cm.entities.car;
    if (missionRun()) { ownModel = !car.mesh.visible; return; }
    if (car.hidden) return;
    if (cm.activeMode === 'car') { if (!car.mesh.visible) car.mesh.visible = true; return; }
    if (ownModel && !takeover.body) cm.setEntityHidden('car', true); else takeover.leaveCar();
    dirty = true;
  }
  // A bike got off stands where it was left until the player is far away, as a taken car does
  function clearBikes() {
    if (missionRun() || cm.activeMode === 'cyclist') return;
    const me = cm.getActiveEntity().position, e = cm.entities.cyclist;
    const far = (x, z) => Math.hypot(x - me.x, z - me.z) > RELEASE_DISTANCE;
    if (e && !e.hidden && far(e.position.x, e.position.z)) { stow('cyclist'); dirty = true; }
    for (const p of parked) if (p.type === 'cyclist' && far(p.x, p.z)) removeParked(p);
  }

  // The ridden train left the map (it turns back beyond its end): the passenger gets off at the last station
  function followRide() {
    if (!ride || cm.activeMode !== 'rhb' || !cm.rhbPassenger) return;
    const seat = rhb.seat(ride.train);
    if (seat?.station) ride.lastStation = seat.station;
    if (seat?.visible) return;
    const st = STATION_POS.get(ride.lastStation?.name);
    switching = true;
    try { selectMode('person'); } finally { switching = false; }
    ride = null;
    if (st) cm.teleportActiveTo(st.x, st.z, 0);
    flash('End of the line: you got off');
  }

  // --- The prompt, the touch button, the keys -------------------------------------------------------------------------
  const prompt = el('button', 'panel gta-prompt');
  prompt.type = 'button';
  prompt.hidden = true;
  const keyF = el('kbd', 'gta-key-f', 'F');
  const keyG = el('kbd', 'gta-key-g', 'G');
  const promptBody = el('span', 'gta-prompt-body');
  const promptText = el('span', 'gta-prompt-text');
  const promptSub = el('span', 'gta-prompt-sub');
  promptBody.append(promptText, promptSub);
  prompt.append(keyF, keyG, promptBody);
  prompt.addEventListener('click', () => use());
  document.body.append(prompt);
  const tapButton = touchControls?.addTapButton?.({ className: 'touch-use', label: 'Get in', icon: GLYPHS.in, onTap: () => use() }) || null;

  let action = null;
  let flashText = null, flashUntil = 0;
  function flash(text, ms = 1800) { flashText = text; flashUntil = performance.now() + ms; render(); }

  function use({ drive = false } = {}) {
    if (mapSystem?.isFullMapOpen || missions?.listOpen) return false;
    const a = currentAction();
    if (!a) return false;
    if (a.kind === 'enter') { enter(a.target); return true; }
    if (a.kind === 'take') { take(a); return true; }
    if (a.kind === 'board') return board(a, drive && a.drive);
    if (a.kind === 'lift') return boardLift(a.lift);
    if (a.kind === 'offer') { a.run(); return true; }
    if (a.kind === 'exit') {
      if (!a.ok) { flash(a.reason); return false; }
      if (a.run) a.run(); else exit();
      return true;
    }
    return false;
  }

  // The keys, the key bar and the gamepad (js/actions.js; js/main.js keeps them quiet while the map, the missions'
  // list or a mission's intro is open): F, or G (F is the groomer's tiller: out of the groomer with G); Enter is the
  // missions' start (js/missions-world.js). T boards a bus to drive it. K in a taken patrol car: the blue light and
  // the siren (the mission's own patrol car has its own K). The touch button above is the use action's own face.
  actions?.layer('gta', [
    // (in the key bar only while there is something to get into or out of: a mission whose step allows no switch
    // offers nothing, and an F there would only mislead)
    { id: 'use', keys: ['KeyF', 'KeyG'], when: () => !!action, kbd: () => (cm.activeMode === 'snowcat' ? ['G'] : ['F']), pad: 'x', touch: false, label: () => (cm.activeMode === 'person' ? (action?.kind === 'offer' ? action.tap || 'Open' : 'Get in') : 'Get out'), run: (code) => (code === 'KeyF' && cm.activeMode === 'snowcat' ? false : use()) },
    { id: 'drive', keys: ['KeyT'], hint: false, touch: false, when: () => cm.activeMode === 'person', run: () => { const a = currentAction(); if (a?.kind !== 'board' || !a.drive) return false; use({ drive: true }); } },
    // (on a touch screen a button of its own: the big one rides along)
    { id: 'drive-touch', primary: true, label: msg('Drive it', 'Selber fahren'), glyph: '⇢', keyboard: false, hint: false, when: () => cm.activeMode === 'person' && action?.kind === 'board' && !!action.drive, run: () => use({ drive: true }) },
    // (the RhB, ridden or driven: between the stations several times as fast, js/rhb-pace.js)
    { id: 'rhb-lapse', kind: 'toggle', primary: true, label: 'Time lapse', touchLabel: 'Time lapse', glyph: '»', keys: ['KeyT'], pad: 'right', when: () => cm.activeMode === 'rhb' && !!rhb?.lapse, state: () => rhb.lapse.on, run: () => { rhb.lapse.on = !rhb.lapse.on; } },
    { id: 'lift-fast', kind: 'hold', primary: true, label: () => msg('Hold: faster', 'Halten: schneller'), touchLabel: () => msg('Faster', 'Schneller'), glyph: '»', keys: ['Space'], pad: 'a', when: () => cm.activeMode === 'lift' && !!lifts?.moving, run: (on) => lifts.hurry(on) },
    { id: 'lift-skip', primary: true, label: () => msg('Straight to: {place}', 'Direkt ans Ziel: {place|t}', { place: lifts.placeName(lifts.ride.line, lifts.ride.to) }), touchLabel: () => msg('Skip', 'Ans Ziel'), glyph: '⇥', keys: ['KeyT'], pad: 'right', when: () => cm.activeMode === 'lift' && !!lifts?.skippable, run: () => skipLift() },
    { id: 'blue', kind: 'toggle', label: 'Blue light', keys: ['KeyK'], icon: 'i-beacon', pad: 'right', when: () => !missionRun() && takeover.inPatrolCar(), state: () => takeover.blueOn(), run: () => takeover.toggleBlue() }
  ]);

  function render() {
    const now = performance.now();
    const flashing = flashText && now < flashUntil;
    const a = action;
    // (a mission start in reach shows its own prompt above this one: Enter for it, F here)
    const show = !!a && !a.quiet && !mapSystem?.isFullMapOpen && // (`quiet`: the key bar alone names it)
      (a.kind !== 'exit' || a.ok || flashing);
    const hidden = !show || document.body.classList.contains('touch-enabled');
    if (prompt.hidden !== hidden) prompt.hidden = hidden; // (every frame: written only when it changes)
    if (show) {
      const reasonShown = flashing && (a.kind === 'offer' || (a.kind === 'exit' && !a.ok));
      promptText.textContent = reasonShown ? flashText : a.label;
      promptSub.textContent = reasonShown ? '' : a.sub || '';
      promptSub.hidden = reasonShown || !a.sub;
      keyF.hidden = cm.activeMode === 'snowcat';
      keyG.hidden = cm.activeMode !== 'snowcat';
      prompt.dataset.kind = a.kind;
    } else if (flashing) {
      prompt.hidden = document.body.classList.contains('touch-enabled');
      promptText.textContent = flashText;
      promptSub.hidden = true;
    }
    // the touch button: also while moving (a tap then tells why not)
    const label = !a ? null : a.kind === 'take' ? (a.tap ? a.tap : a.parked ? 'Get in' : 'Take') : a.kind === 'enter' ? 'Get in' : a.kind === 'lift' ? a.tap || 'Get in' : a.kind === 'board' ? 'Board' : a.kind === 'offer' ? a.tap || 'Open' : a.kind === 'exit' ? a.tap || (a.label === 'Get off' ? 'Get off' : 'Get out') : null;
    touchControls?.setTapButton?.(tapButton, label, !a ? null : a.kind === 'exit' ? GLYPHS.out : a.kind === 'board' || a.kind === 'lift' ? GLYPHS.board : GLYPHS.in);
    if (tapButton) tapButton.classList.toggle('is-waiting', !!a && a.kind === 'exit' && !a.ok);
  }

  // --- The maps: the vehicles' places (the radar: those near; the full map: all) -----------------------------------
  // The helicopters stand out: a larger disc with the rotor's ring round it, and on the full map the name of the place
  // (its depot's label, or where it was set down), so that one sees from anywhere in the valley where the nearest is.
  const overlay = {
    draw(ctx, v, isMinimap) {
      const w = winter();
      const items = [];
      for (const p of parked) if (inSeason(p, w)) items.push({ type: p.type, x: p.x, z: p.z, label: p.label });
      for (const type of VEHICLES) {
        const e = cm.entities[type];
        if (e && !e.hidden && e.mesh.visible !== false && type !== cm.activeMode) items.push({ type, x: e.position.x, z: e.position.z, label: null });
      }
      // (the helicopters last: on top of the others)
      items.sort((a, b) => (a.type === 'helicopter') - (b.type === 'helicopter'));
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of items) {
        const heli = p.type === 'helicopter';
        const r = (isMinimap ? 5 : 7.5) * (heli ? 1.35 : 1);
        const x = v.toX(p.x), y = v.toY(p.z);
        if (Math.abs(x) > v.w * 0.5 - r || Math.abs(y) > v.h * 0.5 - r) continue;
        const icon = ICONS[p.type];
        ctx.font = `700 ${(isMinimap ? 6.5 : 8.5) * (heli ? 1.3 : 1)}px Inter, system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(8, 12, 20, 0.85)';
        ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = icon.colour;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        if (heli) {
          // the rotor: a thin ring, its two blades
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.lineWidth = isMinimap ? 1 : 1.5;
          ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x - r - 4, y); ctx.lineTo(x - r - 1, y); ctx.moveTo(x + r + 1, y); ctx.lineTo(x + r + 4, y); ctx.stroke();
        }
        ctx.fillStyle = '#fff';
        ctx.fillText(icon.letter, x, y + 0.5);
        if (heli && !isMinimap) {
          // (the entity, or a stand-in left by the player, standing on a pad: the pad's name)
          const label = t(p.label || atDepot(DEPOTS, p.type, p.x, p.z)?.label || 'Rega set down here');
          ctx.font = '600 11px Inter, system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)';
          ctx.strokeText(label, x + r + 8, y); ctx.fillText(label, x + r + 8, y);
          ctx.textAlign = 'center';
        }
      }
      ctx.restore();
    },
    hover(mx, my, v) {
      const w = winter();
      for (const p of parked) {
        if (!inSeason(p, w)) continue;
        if (Math.hypot(v.toX(p.x) + v.w / 2 - mx, v.toY(p.z) + v.h / 2 - my) < 9) return msg('{what} · Click to teleport here', '{what} · Klicken, um hierher zu teleportieren', { what: `${VEHICLE_LABELS[p.type]}${p.label ? ` · ${p.label}` : ''}` });
      }
      return null;
    }
  };
  if (mapSystem) (mapSystem.overlays ||= []).push(overlay);

  // --- Every frame --------------------------------------------------------------------------------------------------
  let saveAt = 0, liftMoves = false;
  function update(dt, camera) {
    frame++;
    clearPad();
    bookkeepCodeSwitch();
    settleCar();
    if (frame % 120 === 60) { returnStrays(); clearBikes(); }
    followRide();
    followLift();
    const leftBefore = takeover.left.length;
    takeover.update(dt);
    const boarding = takeover.stepHail(dt, cm.activeMode === 'person' && !cm.paragliding && !cm.snowGear && missionAllowsTakeover(missionRun()) ? cm.getActiveEntity().position : null);
    if (boarding) take(boarding); // (the bus flagged down stands: in, without a second press)
    if (takeover.left.length !== leftBefore) dirty = true; // (one went back into service: its collider goes)
    if (takeover.standsMoved()) { refreshColliders(); dirty = true; } // (a plough back at its stand)
    damage.update(dt, camera);
    if (frame % 6 === 0) updateVisuals(camera);
    const offered = !!action, moved = liftMoves;
    liftMoves = !!lifts?.moving;
    action = mapSystem?.isFullMapOpen ? null : currentAction();
    if (!!action !== offered || liftMoves !== moved) actions?.notify(); // (the key bar: F comes and goes with it)
    render();
    if (dirty) refreshColliders();
    const now = performance.now();
    if (dirty && now > saveAt) { save(); saveAt = now + 4000; }
  }
  window.addEventListener('pagehide', save);

  return {
    update, use, save,
    get parked() { return parked; },
    get action() { return action; },
    addParked, removeParked, setOwnHelis, takeover, damage, offers,
    setPlayerCarBody: takeover.setPlayerCarBody
  };
}
