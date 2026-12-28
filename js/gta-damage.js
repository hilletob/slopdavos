import { tally } from './play-stats.js';
import { heliSeverity, heliEffects, heliDent, HELI_OUTLINE, newDamage, addImpact, blow, effectsOf, isDamaged, isWreck, createImpactMerger, ownDeltaV, packDamage, unpackDamage, LAMP } from './vehicle-damage.js';
import { showDamage, undent } from './vehicle-damage-view.js';
import { dynamicsKind, playerMass } from './vehicle-specs.js';
import { groundOf, rightTip } from './vehicle-dynamics.js';
import { surfaceAt } from './ground-grip.js';
import { surfaceHeight } from './terrain.js';
import { DEPOTS } from './vehicle-depots.js';
import { nearestDrivingPoint } from './city-config.js';
import { isWinter } from './season.js';
import { ParticleBatch, FX_SHARE, SlideSound } from './missions-fx.js';
import { TyreMarks } from './tyre-marks.js';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { el } from './dom.js';
import { T3 } from './vw-t3.js';
import { lotCars } from './parking.js';
import { BODY_SPECS } from './actor-models.js';
import { PV5_KINDS } from './kia-pv5-shape.js';
import { LORRY } from './lorry-shape.js';
import { TRAFFIC_MASS, TRAFFIC_MASS_DEFAULT } from './vehicle-specs.js';
import {
  repairShops, shopAt, repairPrice, payRepair, repairText, towText, rightText, poorText, repairedText, wreckText, yardText,
  REPAIR_SPEED, TOW_PRICE, TOW_S, YARD_REACH
} from './repair-shops.js';

// js/gta-damage.js
// The harder rules for whoever drives (js/gta.js), in the open world and in the missions: the real forces switched on
// (js/vehicle-dynamics.js, with the ground under the wheels), the impacts and what they leave on the vehicle
// (js/vehicle-damage.js, js/vehicle-damage-view.js), the smoke, and the garages that put it right (js/repair-shops.js: R
// at a garage's kerb; the T3 for nothing in one's own yard; a wrecked car of the player's towed home and repaired, F).
// In a mission the vehicle it gives is whole at every start, takes the same damage, and a wreck is the end of the run
// (js/missions.js asks missions.damage.wrecked); no garage repairs it, and nothing of it is left afterwards.
// The record hangs on the vehicle itself (the traffic's car, the garage's, the bus, the quad, the plough: `damage`), so it
// stays with it wherever it is left; one of the traffic's is whole again when it goes back into service.
// What the player rams is dented as well: the traffic's cars, the ones parked in the car parks, the ones left standing. The
// line buses as well (js/vbd.js, each car of an articulated one on its own). The
// traffic's drives on with its dents (it is never a wreck), a cyclist falls and gets up again; it is whole again once it is out of the way.

// The missions' vehicles (their `vehicle`, js/missions-kit.js VEHICLES) as kinds of js/vehicle-specs.js DYNAMICS
const MISSION_KINDS = {
  ambulance: 'ambulance', postVan: 'pv5', plough: 'plough', quad: 'quad', bioTruck: 'truck', garbage: 'hgv', snowfarmTipper: 'hgv',
  blower: 'blower', mower: 'mower', zamboni: 'resurfacer', patrol: 'police'
};
const SMOKE_FROM = 0.6;
const POST_MASS = 450; // (kg: what a lamp post is worth before it breaks off)
const SHOW_DELAY = 0.1; // (s after a contact: the dents of one impact in one go)
const MAX_RAMMED = QUALITY.mobile ? 4 : 10; // (each is drawn on its own)
const HEAL_M = 350; // (m from the player)
const COOL_S = 90; // (a vehicle left standing smokes this long)

// Where a pane is hit, m over the ground: by the roof of what it is
const glassOf = (spec) => (spec === T3 ? 1.5 : spec === LORRY ? 1.95 : Object.values(PV5_KINDS).includes(spec) ? 1.5 : spec === BODY_SPECS.suv ? 1.34 : 1.18);
/** The same of one car of a line bus (js/vbd.js), `half` its half length */
const busOutline = (half) => ({ halfW: 1.27, halfL: half, tall: true, glassY: 1.9, lamps: { front: [0.95, 0.72], rear: [1.08, 1.05] } });
/** The body a damage record is about: its outline and lamps in its own frame */
export function outlineOf(spec, dims = null) {
  const halfL = spec?.zFront ?? dims?.halfL ?? 2.3;
  return { halfW: dims?.halfW ?? 0.9, halfL, glassY: glassOf(spec), lamps: spec?.headlight ? { front: spec.headlight, rear: spec.taillight || spec.headlight } : null };
}
const holderOf = (b) => b?.own || b?.quad?.v || b?.v || b?.bus || b?.plough || null;
const kindOf = (b) => (!b ? 't3' : b.kind === 'traffic' ? (b.police ? 'police' : dynamicsKind(b.bodyType)) : dynamicsKind(b.kind));

export function createDamage({ scene, cm, traffic = null, missions = null, actions = null, mapSystem = null, audio = null }) {
  const car = cm.entities.car;
  const missionRun = () => missions?.run || null;
  const shops = repairShops(nearestDrivingPoint);
  const merger = createImpactMerger();
  const van = { damage: null }; // (the blue T3 no traffic car stands for: what is left of a mission's, until it is got out of)
  let takeover = null, worn = null; // { body, holder, mesh, outline, kind }
  let clock = 0, showAt = 0, weather = null, homes = () => [], say = null, warned = false;

  // --- The physics of the open world ----------------------------------------------------------------------------------------
  // (the van on winter roads: js/missions-winterroad.js reckons its slope and its tyres itself)
  cm.freePhysics = () => !missionRun()?.def.tyres;
  cm.groundUnder = (x, z, out) => groundOf(surfaceAt(x, z, cm.getActiveEntity()?.position.y), { winter: isWinter(), wet: weather?.()?.wet || 0 }, out);

  // --- What the car wears -----------------------------------------------------------------------------------------------------
  const record = () => worn?.holder?.damage || null;
  function refresh(look = true) {
    const d = record();
    car.damage = effectsOf(d);
    car.lampsOut = d ? [!!(d.lamps & LAMP.frontRight), !!(d.lamps & LAMP.frontLeft)] : null; // (as car.headLights: right, left)
    if (!look || !worn?.mesh) return;
    if (d) showDamage(worn.mesh, d, worn.outline); else undent(worn.mesh);
  }
  /** The car wears `body` from here on (js/gta-takeover.js setPlayerCarBody), drawn by `mesh` (null: no dents on it) */
  function wear(body, mesh, spec) {
    if (!body) van.damage = null;
    worn = { body, holder: body ? holderOf(body) : van, mesh, outline: body?.kind === 'bus' ? busOutline(car.dims.halfL) : outlineOf(spec || (mesh ? T3 : null), car.dims), kind: kindOf(body) };
    car.dynamics = worn.kind;
    merger.reset();
    showAt = 0;
    warned = (record()?.total || 0) > 0.35;
    refresh();
  }
  /** The body comes off: its mesh is drawn for the next one too */
  function unwear() {
    if (worn?.mesh && worn.body?.kind !== 'bus') undent(worn.mesh); // (a bus's is its own: it keeps its dents)
    worn = null;
    car.damage = car.lampsOut = null;
  }

  // --- In a mission -------------------------------------------------------------------------------------------------------------
  // The vehicle it gives: { mesh, kind, spec }: its work vehicle (the loader's blower, then its tipper), the patrol car, else the T3
  function missionBody(run) {
    const v = run.vehicle?.drive && run.vehicle.group ? run.vehicle : null;
    if (v) return { mesh: v.group, kind: v.label === 'Tipper' ? 'hgv' : MISSION_KINDS[run.def.vehicle] || 'truck', spec: v.lightSpec || null };
    if (run.police) return { mesh: run.police, kind: 'police', spec: BODY_SPECS.sedan };
    return { mesh: takeover.t3Mesh, kind: 't3', spec: T3 };
  }
  function followMission() {
    const run = missionRun();
    if (!run) {
      if (worn?.run) leaveMission(worn.run);
      if (!worn && takeover && !takeover.body && cm.activeMode === 'car') wear(null, takeover.t3Mesh, T3); // (driven on after a mission: a car like any other)
      return;
    }
    if (takeover?.body || run.disposed || !run.state || !takeover) return; // (a vehicle of the road's taken meanwhile: its own record)
    const b = missionBody(run), fresh = worn?.run !== run || worn.state !== run.state; // (a new state: a start, or one more)
    if (!fresh && worn.mesh === b.mesh) return;
    if (worn?.run !== run) run.cleanups.push(() => leaveMission(run)); // (before its models go)
    if (fresh) { for (const w of run.wornBodies || []) undent(w.mesh); run.wornBodies = []; warned = false; }
    let w = run.wornBodies.find((q) => q.mesh === b.mesh);
    if (!w) {
      const outline = outlineOf(b.spec, car.dims);
      if (car.dims?.top > 2.2) outline.glassY = car.dims.top * 0.62; // (a cab's windscreen)
      run.wornBodies.push(w = { run, state: run.state, body: null, holder: { damage: null }, mesh: b.mesh, outline, kind: b.kind });
    }
    if (worn && !worn.run) unwear();
    worn = w;
    car.dynamics = w.kind;
    merger.reset();
    showAt = 0;
    refresh(false);
  }
  function leaveMission(run) {
    for (const w of run.wornBodies || []) undent(w.mesh);
    run.wornBodies = [];
    if (worn?.run !== run) return;
    worn = null;
    car.damage = car.lampsOut = null;
    car.dynamics = null;
  }
  if (missions) missions.damage = {
    /** Why the mission is over, its vehicle being a wreck; null while it is none */
    wrecked: (run, mode) => (mode === 'helicopter' ? (copter.state === run.state && copter.total >= 1 ? msg('The helicopter is a wreck.', 'Der Helikopter hat Totalschaden.') : null)
      : worn?.run === run && worn.state === run.state && isWreck(record()) ? msg('The vehicle is a wreck.', 'Das Fahrzeug hat Totalschaden.') : null)
  };

  // --- The helicopter: one number, and its dents (js/vehicle-damage.js heliSeverity, heliEffects) ------------------------------------------
  const heli = cm.entities.helicopter;
  const copter = { total: 0, state: null, at: -Infinity, worst: 0, x: 0, z: 0, flown: false, warned: false, dents: [], blow: null, showAt: 0 };
  function healCopter() {
    if (copter.dents.length && heli.bodyMesh) undent(heli.bodyMesh);
    Object.assign(copter, { total: 0, at: -Infinity, worst: 0, warned: false, dents: [], blow: null, showAt: 0 });
    heli.damage = null;
  }
  // The dent of this blow: the hardest of its frames says how deep; one more in the same place goes deeper
  function dentCopter(kind, nx, nz, s) {
    const sin = Math.sin(heli.heading), cos = Math.cos(heli.heading);
    copter.blow ??= { dent: null, chance: Math.random() };
    const dent = heliDent(kind, nx * cos - nz * sin, nx * sin + nz * cos, s, copter.blow.chance), list = copter.dents;
    if (copter.blow.dent) Object.assign(copter.blow.dent, dent, { depth: Math.max(dent.depth, copter.blow.dent.depth) });
    else {
      const same = list.find((o) => !!o.ay === !!dent.ay && Math.hypot(o.x - dent.x, o.y - dent.y, o.z - dent.z) < 0.5);
      if (same) { same.depth = Math.min(0.32, Math.hypot(same.depth, dent.depth)); same.r = Math.max(same.r, dent.r); } else list.push(dent);
      copter.blow.dent = same || dent;
      if (list.length > (QUALITY.mobile ? 4 : 8)) list.shift();
    }
    copter.showAt = clock + SHOW_DELAY;
  }
  function followCopter() {
    if (!heli) return;
    // (whole at every start of a mission and after it; and once the crew has fetched it, or another one is taken)
    const state = missionRun()?.state || null, flown = cm.activeMode === 'helicopter', { x, z } = heli.position;
    if (state !== copter.state) { copter.state = state; healCopter(); }
    if (copter.total && !(flown && copter.flown) && Math.hypot(x - copter.x, z - copter.z) > 30) healCopter();
    copter.x = x; copter.z = z; copter.flown = flown;
    if (copter.showAt && clock >= copter.showAt) { copter.showAt = 0; if (heli.bodyMesh) showDamage(heli.bodyMesh, { dents: copter.dents, lamps: 0 }, HELI_OUTLINE); }
  }
  function hitCopter(kind, x, z, nx, nz, speed) {
    const run = missionRun();
    if (cm.activeMode !== 'helicopter' || (run && run.phase !== 'running' && run.phase !== 'ready')) return;
    if (clock - copter.at > 0.7) { copter.worst = 0; copter.blow = null; }
    const s = heliSeverity(kind, speed);
    if (!s) return;
    if (clock - copter.at > 1.5) tally('crash');
    copter.at = clock; // (the frames of one blow: the hardest of them counts)
    if (s <= copter.worst) return;
    const was = copter.total;
    copter.total = Math.min(1, was + s - copter.worst);
    if (copter.total > 0.985) copter.total = 1;
    if (copter.total === 1 && was < 1) tally('wreck');
    copter.worst = s;
    heli.damage = heliEffects(copter.total);
    dentCopter(kind, nx, nz, s);
    debris(x, heli.position.y + (kind === 'ground' ? 0 : 0.8), z, nx, nz, Math.min(1, s * 1.5), 0);
    if (copter.total >= 1) { if (was < 1 && !run) say?.(msg('The engines are out', 'Die Triebwerke sind aus'), msg('It comes down on the turning rotor: land and get out', 'Er sinkt mit drehendem Rotor: landen und aussteigen'), 5200); }
    else if (copter.total > 0.35 && !copter.warned) {
      copter.warned = true;
      say?.(msg('The helicopter is badly damaged', 'Der Helikopter ist stark beschädigt'), run ? msg('A wreck ends the mission', 'Ein Totalschaden beendet die Mission') : msg('It is repaired on any of its pads', 'Repariert wird er auf jedem seiner Landeplätze'), 4600);
    } else if (kind === 'ground') say?.(msg('A hard landing', 'Harte Landung'), msg('Gently over the last metres', 'Die letzten Meter sanft'), 2600);
  }
  const heliPad = () => DEPOTS.find((d) => d.type === 'helicopter' && Math.hypot(d.x - heli.position.x, d.z - heli.position.z) < 14);

  // --- Impacts ------------------------------------------------------------------------------------------------------------------
  // (x, z) in the world, the normal from what was hit towards the car, `speed` the closing speed along it
  function impact(e, kind, x, z, nx, nz, speed, mass, other = null) {
    cm.onStrike?.(e, speed, other); // (js/wef-pursuit-world.js: does the police see it)
    if (other?.bike) traffic.knockOver(other, -nx, -nz, speed); // (js/bike-fall.js)
    if (e === heli && heli) return hitCopter(kind, x, z, nx, nz, speed);
    if (e !== car || !worn?.holder || cm.activeMode !== 'car') return;
    if (worn.run && worn.run.phase !== 'running' && worn.run.phase !== 'ready') return;
    const own = playerMass('car', car.dims), hitCar = struck(other);
    if (hitCar) { mass = hitCar.mass; ram(hitCar, x, z, -nx, -nz, speed, ownDeltaV(speed, hitCar.mass, own)); }
    const felt = blow(speed, ownDeltaV(speed, own, kind === 'post' ? POST_MASS : mass), own), look = merger.add(felt.dv, 0, clock), amount = look * felt.share * (worn.run?.def.tough ?? 1); // (`tough`: a mission of hard driving, whose vehicle bears more: js/missions-data-polizei.js)
    if (!(look > 0)) return;
    debris(x, car.position.y, z, nx, nz, look, car.speed);
    const d = worn.holder.damage ||= newDamage(), was = d.total;
    if (clock - (d.hot ?? -9) > 1.5) tally('crash'); // (a scrape along a wall is one)
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading), dx = x - car.position.x, dz = z - car.position.z;
    addImpact(d, { x: dx * cos - dz * sin, z: dx * sin + dz * cos, nx: nx * cos - nz * sin, nz: nx * sin + nz * cos, amount, look, wall: mass === Infinity && kind !== 'post' }, worn.outline);
    d.hot = clock;
    if (isWreck(d) && was < 1) tally('wreck');
    showAt = clock + SHOW_DELAY;
    refresh(false);
    if (worn.run) { if (d.total > 0.55 && d.total < 1 && !warned) { warned = true; say?.(msg('The vehicle is badly damaged', 'Das Fahrzeug ist stark beschädigt'), msg('A wreck ends the mission', 'Ein Totalschaden beendet die Mission'), 4200); } }
    else if (isWreck(d) && was < 1) say?.(wreckText(), worn.body?.own ? msg('Get out and have it towed', 'Steig aus und lass es abschleppen') : msg('Get out and take another one', 'Steig aus und nimm ein anderes'), 5200);
    else if (d.total > 0.35 && !warned) { warned = true; say?.(msg('The car is badly damaged', 'Das Fahrzeug ist stark beschädigt'), msg('Garages are marked on the map', 'Die Garagen sind auf der Karte markiert'), 4600); }
  }
  // --- What the player runs into ---------------------------------------------------------------------------------------------
  const rammed = new Map(); // the traffic's and the car parks' dented ones: record holder -> { lot, merger, showAt, x, z }
  const specOf = (t) => (t === 't3' ? T3 : t === 'truck' ? LORRY : PV5_KINDS[t] || BODY_SPECS[t] || BODY_SPECS.sedan);
  /** The car behind a contact's other side, null for anything else: { v (its record's holder), x, z, heading, kind, halfW, mass, … } */
  function struck(b) {
    const as = (v, x, z, heading, kind, halfW, more) => ({ v, x, z, heading, kind, halfW, mass: TRAFFIC_MASS[kind] || TRAFFIC_MASS_DEFAULT, ...more });
    if (!b) return null;
    if (b.of) { // (a line bus: one body for both cars of an articulated one while it is in service)
      const o = b.of, back = b === o.rearBody || (o.rear && o.rearPose && !o.parked && Math.hypot(car.position.x - o.rearPose.x, car.position.z - o.rearPose.z) < Math.hypot(car.position.x - o.cx, car.position.z - o.cz));
      const p = back ? o.rearPose : { x: o.cx, z: o.cz, yaw: o.yaw };
      return as(back ? (o.back ||= { damage: null }) : o, p.x, p.z, p.yaw, 'bus', 1.27, { bus: o, mesh: (back ? o.rear : o.mesh).children[0], outline: busOutline((back ? o.rearLen : o.frontLen) / 2), mass: 12000 });
    }
    if (b.loose) return as(b.loose, b.loose.x, b.loose.z, b.loose.heading, b.loose.kind, b.loose.halfWidth, { lot: true, mass: b.loose.mass });
    if (b.vehicle) { // (standing where the player left it)
      const l = takeover?.left.find((r) => r.collider === b.vehicle);
      if (l) return l.ref.bodyType ? as(l.ref, l.x, l.z, l.heading, l.ref.bodyType, l.ref.halfWidth, { left: true }) : null;
      const q = takeover?.garage.cars.find((c) => c.collider === b.vehicle);
      return q ? as(q, q.x, q.z, q.heading, q.bodyType, q.dims.halfW, { garage: true }) : null;
    }
    return b.bodyType && !b.bus && !b.bike && !b.quad ? as(b, b.x, b.z, (b.yaw || 0) + (b.yawOffset || 0), b.bodyType, b.halfWidth, { moving: true }) : null;
  }
  // (nx, nz): the way it is pushed, `dv` what the blow changes its speed by
  function ram(c, x, z, nx, nz, speed, dv) {
    let r = rammed.get(c.v);
    if (!r) r = { ...c, merger: createImpactMerger(), showAt: 0 };
    const felt = blow(speed, dv, c.mass), look = r.merger.add(felt.dv, 0, clock);
    if (!(look > 0)) return;
    const d = c.v.damage ||= newDamage(), sin = Math.sin(c.heading), cos = Math.cos(c.heading), dx = x - c.x, dz = z - c.z;
    addImpact(d, { x: dx * cos - dz * sin, z: dx * sin + dz * cos, nx: nx * cos - nz * sin, nz: nx * sin + nz * cos, amount: look * felt.share, look, wall: false }, c.outline || outlineOf(specOf(c.kind), { halfW: c.halfW }));
    if (c.moving || c.bus) d.total = Math.min(0.95, d.total);
    d.hot = clock;
    r.x = c.x; r.z = c.z;
    r.showAt = clock + SHOW_DELAY + 0.05;
    rammed.delete(c.v);
    rammed.set(c.v, r); // (the latest last)
  }
  function heal(v, bus = rammed.get(v)?.bus) {
    const r = rammed.get(v);
    rammed.delete(v);
    if (bus) { v.damage = null; if (r) undent(r.mesh); return; }
    takeover.dropStandIn(v);
    v.damage = null;
  }
  function stepRammed() {
    const p = car.position;
    let shown = false;
    for (const [v, r] of [...rammed]) {
      if (r.showAt && clock >= r.showAt && !shown) {
        r.showAt = 0;
        shown = true; // (one a frame: a few ms each)
        if (r.bus) showDamage(r.mesh, v.damage, r.outline); else if (r.garage) takeover.garage.dress(v); else if (v.damage && !v.held && !v.taken) takeover.standIn(v, !!r.lot);
      }
      if (r.bus) {
        // (its front car the player's now: the record goes with it, wear())
        if (r.bus.held && v === r.bus) rammed.delete(v);
        else if (!r.bus.held && !r.bus.parked && Math.hypot(r.bus.cx - p.x, r.bus.cz - p.z) > HEAL_M) heal(v);
        continue;
      }
      if (r.garage || r.left) { if (!r.showAt && clock - r.merger.last > 1) rammed.delete(v); continue; } // (its record stays with it)
      if (v.held || v.parked) { rammed.delete(v); continue; } // (the player's now)
      // (back in the pool, or handed out again somewhere else; the car park's cell taken down; far away)
      const lost = r.lot ? v.taken || lotCars.get(v.key) !== v : !v.edge || Math.hypot(v.x - r.x, v.z - r.z) > 30;
      const me = cm.activeMode === 'car' ? p : cm.getActiveEntity().position;
      if (lost || Math.hypot(v.x - me.x, v.z - me.z) > HEAL_M) { heal(v); continue; }
      r.x = v.x; r.z = v.z;
    }
    const own = [...rammed].filter(([, r]) => r.lot || r.moving);
    for (let i = 0; i < own.length - MAX_RAMMED; i++) heal(own[i][0]);
  }

  cm.onImpact = impact;
  // Fallen on its side (`side` 1: onto the right one): the sheet metal pays for it, a quarter of the vehicle. A quad gets up again by
  // itself; anything else stays there: the tow truck (below), or out of it and on in another car.
  cm.onRollover = (e, side) => {
    if (e !== car || !worn?.holder || cm.activeMode !== 'car') return;
    if (worn.run && worn.run.phase !== 'running' && worn.run.phase !== 'ready') return;
    const d = worn.holder.damage ||= newDamage(), half = worn.outline.halfW || 0.9;
    for (const z of [0.5, -0.45]) addImpact(d, { x: -side * half, z: z * (worn.outline.halfL || 2), nx: side, nz: 0, amount: 0.11, look: 0.3, wall: true }, worn.outline);
    d.hot = clock;
    showAt = clock + SHOW_DELAY;
    refresh(false);
    tally('rollover');
    const soft = isWinter() && !cm.groundUnder(car.position.x, car.position.z, under)?.paved, name = soft ? 'crash-snow' : 'car-rollover';
    audio?.placed?.(name, { x: car.position.x, y: car.position.y + 0.6, z: car.position.z }, { level: soft ? 0.5 : 0.57, cue: audio.effects.take(name), ref: 9, range: 150 });
    if (!isWreck(d) || !missionRun()) say?.(msg('Over on its side!', 'Umgekippt!'), !e.tip?.stays ? null : missionRun() ? msg('Call the tow truck', 'Ruf den Abschleppdienst') : msg('Call the tow truck, or get out and find another car', 'Ruf den Abschleppdienst, oder steig aus und such dir ein anderes Auto'), 4200);
    actions?.notify();
  };
  // The tow truck, called from the seat: in the open world for money, in a mission for time (js/missions.js penaltyMs), since a run
  // could not be brought to its end otherwise
  const lies = () => cm.activeMode === 'car' && !!car.tip?.down && car.tip.stays && !car.tip.rising && Math.hypot(car.speed, car.vx, car.vz) < 1;
  const rightPrice = () => (missionRun() ? 0 : TOW_PRICE);
  let lay = false; // (the button comes and goes with it)
  function callTow() {
    if (!lies()) return false;
    const price = rightPrice(), run = missionRun();
    if (payRepair(missions?.wallet, price) === 'poor') { say?.(poorText(price), msg('Get out and find another car', 'Steig aus und such dir ein anderes Auto'), 3600); return true; }
    if (run && run.phase === 'running') run.towMs = (run.towMs || 0) + TOW_S * 1000;
    rightTip(car.tip);
    actions?.notify();
    return true;
  }
  traffic?.setImpactListener?.(impact);
  traffic?.setBlowListener?.((e, push) => cm.tipKick?.(e, push));
  const touch = { nx: 0, nz: 0, depth: 0 };
  traffic?.setSolid?.((x, z, y = car.position.y) => {
    for (const c of cm.nearColliders(x, z, 1)) if (cm.boxContact(c, x, y, z, 0, 0.35, 0.35, 1.7, touch)) return true;
    return false;
  });

  // --- Smoke --------------------------------------------------------------------------------------------------------------------
  let smoke = null, puffs = 0;
  function smokeAt(p, heading, halfL, total, dt, speed) {
    puffs += dt * (4 + 16 * (total - SMOKE_FROM)) * FX_SHARE;
    while (puffs >= 1) {
      puffs--;
      smoke ??= new ParticleBatch(scene, { max: QUALITY.mobile ? 24 : 70 });
      const sin = Math.sin(heading), cos = Math.cos(heading), side = (Math.random() - 0.5) * 0.9, k = isFinite(total) && total >= 1 ? 0.1 : 0.42;
      const tone = k + Math.random() * 0.1;
      smoke.spawn({
        x: p.x + sin * (halfL - 0.35) + cos * side, y: p.y + 0.95, z: p.z + cos * (halfL - 0.35) - sin * side,
        vx: sin * speed * 0.35 + (Math.random() - 0.5) * 0.3, vy: 1 + Math.random() * 0.7, vz: cos * speed * 0.35 + (Math.random() - 0.5) * 0.3, drag: 0.5,
        life: 1.7 + Math.random() * 1.3, size0: 0.35, size1: 1.7 + Math.random() * 0.9, alpha: 0.42 + 0.4 * (total - SMOKE_FROM), r: tone, g: tone, b: tone * 1.03, kind: 'smoke'
      });
    }
  }
  // Glass and paint flying off the place that was hit, and the dust knocked out from under the car
  function debris(x, y, z, nx, nz, look, speed) {
    if (look < 0.04) return;
    smoke ??= new ParticleBatch(scene, { max: QUALITY.mobile ? 24 : 110 });
    const n = Math.round((5 + 34 * Math.min(1, look)) * FX_SHARE), on = speed * 0.25, fx = Math.sin(car.heading) * on, fz = Math.cos(car.heading) * on;
    for (let i = 0; i < n; i++) {
      const side = (Math.random() - 0.5) * 1.5, out = 1 + Math.random() * 3.5, glass = Math.random() < 0.6, k = glass ? 0.72 + Math.random() * 0.25 : 0.05 + Math.random() * 0.12;
      smoke.spawn({
        x: x - nz * side * 0.6, y: y + 0.45 + Math.random() * 0.45, z: z + nx * side * 0.6,
        vx: fx + nx * out - nz * side * 2.4, vy: 1.4 + Math.random() * 2.8, vz: fz + nz * out + nx * side * 2.4, gravity: 9.8, drag: 0.3,
        life: 0.55 + Math.random() * 0.4, size0: 0.05 + Math.random() * 0.06, size1: 0.04, alpha: 1, r: k, g: k * (glass ? 1.03 : 1), b: k * (glass ? 1.07 : 1), kind: 'shard'
      });
    }
    for (let i = 0; i < 1 + 4 * look * FX_SHARE; i++) smoke.spawn({ x, y: y + 0.25, z, vx: nx + (Math.random() - 0.5) * 1.6, vy: 0.5, vz: nz + (Math.random() - 0.5) * 1.6, drag: 1.4, life: 0.9 + Math.random() * 0.5, size0: 0.4, size1: 1.7, alpha: 0.28, r: 0.55, g: 0.53, b: 0.5, kind: 'smoke' });
  }
  // On its side and sliding: sparks and grit from under the sheet metal
  let grind = 0;
  const scraping = new SlideSound(audio, 'metal', { name: 'metal-scrape', level: 0.24 }), squeal = new SlideSound(audio, 'tyre');
  const under = {};
  // Sideways on its wheels over a hard dry road: the tyres
  function stepSqueal() {
    if (cm.activeMode !== 'car' || car.airborne || car.tip?.down) return;
    const slide = car.skid || 0;
    if (slide < 1.8) return;
    const mu = cm.groundUnder(car.position.x, car.position.z, under)?.mu ?? 0;
    if (mu > 0.7) squeal.set((slide - 1.4) / 6, 0.92 + 0.16 * Math.min(1, slide / 10));
  }
  // What the sliding tyres leave: marks, smoke, snow, dust (js/tyre-marks.js)
  let marks = null;
  const on = { paved: true, winter: false, wet: 0 };
  const puff = (p) => (smoke ??= new ParticleBatch(scene, { max: QUALITY.mobile ? 24 : 110 })).spawn(p);
  function stepMarks(dt) {
    if (cm.activeMode !== 'car' || !(car.skid > 1)) { if (marks) marks.last[0] = marks.last[1] = null; return; }
    on.paved = cm.groundUnder(car.position.x, car.position.z, under)?.paved ?? true; on.winter = isWinter(); on.wet = weather?.()?.wet || 0;
    const base = (car.drive?.wheelbase ?? 2.46) / 2, y = car.position.y;
    (marks ??= new TyreMarks(scene)).step(dt, car, { half: (car.dims?.halfW ?? 0.93) * 0.8, axle: base, ground: (x, z) => cm.getGroundHeight(x, z, 'car', y), on, spawn: puff, share: FX_SHARE });
  }
  // Off the cleared road into the snow beside it, at speed
  let onRoad = true, plunged = -9;
  function stepSnow() {
    if (cm.activeMode !== 'car' || !isWinter() || car.airborne) { onRoad = true; return; }
    audio?.effects?.get('crash-snow');
    const paved = cm.groundUnder(car.position.x, car.position.z, under)?.paved ?? true, v = Math.hypot(car.speed, car.vx || 0, car.vz || 0);
    if (onRoad && !paved && v > 7 && clock - plunged > 5) {
      plunged = clock;
      audio?.placed?.('crash-snow', { x: car.position.x, y: car.position.y + 0.4, z: car.position.z }, { level: Math.min(0.45, 0.12 + v / 60), cue: audio.effects.take('crash-snow'), ref: 7, range: 90 });
    }
    onRoad = paved;
  }
  function stepGrind(dt) {
    const v = Math.hypot(car.speed, car.vx || 0, car.vz || 0), side = car.tip?.down;
    car.rub = Math.max(0, (car.rub || 0) - dt);
    // (over already, or nearly: its recording at hand)
    if (cm.activeMode === 'car' && Math.abs(car.tip?.a || 0) > 0.15) audio?.effects?.get('car-rollover');
    if (!side && car.rub && v > 2.5 && cm.activeMode === 'car') scraping.set(0.12 + v / 26, 0.8 + Math.min(1, v / 18) * 0.4);
    if (side && v > 0.8 && cm.activeMode === 'car') scraping.set(0.25 + v / 14, 0.75 + Math.min(1, v / 18) * 0.5);
    if (!side || v < 1.5 || cm.activeMode !== 'car') { grind = 0; return; }
    smoke ??= new ParticleBatch(scene, { max: QUALITY.mobile ? 24 : 110 });
    const sin = Math.sin(car.heading), cos = Math.cos(car.heading), half = car.dims?.halfL ?? 2.3, top = car.dims?.top ?? 1.9;
    const vx = sin * car.speed + (car.vx || 0), vz = cos * car.speed + (car.vz || 0);
    for (grind += dt * Math.min(150, 18 * v) * FX_SHARE; grind >= 1; grind--) {
      // (it lies on its right side for +1: the roof points that way)
      const along = (Math.random() * 2 - 1) * half * 0.8, across = -side * (0.6 + Math.random() * top), hot = Math.random() < 0.7 && !isWinter(), sp = 0.3 + Math.random() * 0.5;
      const at = { x: car.position.x + sin * along + cos * across, y: car.position.y + 0.08, z: car.position.z + cos * along - sin * across };
      smoke.spawn(hot
        ? { ...at, vx: vx * sp + (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 3, vz: vz * sp + (Math.random() - 0.5) * 2, gravity: 9.8, life: 0.35 + Math.random() * 0.45, size0: 0.07 + Math.random() * 0.07, size1: 0.03, alpha: 1, r: 1, g: 0.62 + Math.random() * 0.3, b: 0.2, kind: 'shard' }
        : { ...at, vx: vx * 0.3, vy: 0.5, vz: vz * 0.3, drag: 1.5, life: 0.8, size0: 0.3, size1: 1.3, alpha: 0.25, r: 0.6, g: 0.58, b: 0.55, kind: 'smoke' });
    }
  }
  function stepSmoke(dt, camera) {
    const eye = camera?.position;
    const near = (p) => !eye || Math.hypot(p.x - eye.x, p.z - eye.z) < 140;
    const d = record();
    if (d && d.total >= SMOKE_FROM && near(car.position)) smokeAt(car.position, car.heading, worn.outline.halfL, d.total, dt, car.speed);
    const standing = (v, x, y, z, heading, halfL) => {
      const r = v.damage;
      if (r && r.total >= SMOKE_FROM && clock - (r.hot ?? -Infinity) < COOL_S && near({ x, z })) smokeAt({ x, y, z }, heading, halfL, r.total, dt, 0);
    };
    if (copter.total >= SMOKE_FROM && (cm.activeMode === 'helicopter' || clock - copter.at < COOL_S) && near(heli.position)) smokeAt({ x: heli.position.x, y: heli.position.y + 1.8, z: heli.position.z }, heli.heading, -0.4, copter.total, dt, heli.speed); // (out of the engine deck)
    for (const q of takeover?.garage.cars || []) if (!q.held) standing(q, q.x, q.y, q.z, q.heading, q.dims.halfL);
    for (const [v, r] of rammed) if (r.lot || r.moving) standing(v, v.x, v.y, v.z, r.lot ? v.heading : v.yaw + v.yawOffset, r.lot ? v.half : v.half - 0.07);
    for (const l of takeover?.left || []) if (l.collider) standing(l.ref, l.x, l.collider.position.y, l.z, l.heading, l.collider.dims.halfL);
    if (smoke?.particles.length || smoke?.mesh.count) smoke.update(dt, camera);
  }

  // --- Put right ----------------------------------------------------------------------------------------------------------------
  /** What can be had here for the vehicle driven: { price, place, free } or null */
  function repairHere() {
    const d = record();
    if (cm.activeMode === 'helicopter') {
      const pad = copter.total > 0.02 && !missionRun() && Math.abs(heli.speed) + Math.abs(heli.verticalSpeed) < REPAIR_SPEED ? heliPad() : null;
      return pad && heli.position.y < surfaceHeight(pad.x, pad.z) + 3 ? { price: 2 * repairPrice(copter.total, 'truck'), place: pad.label } : null;
    }
    if (!isDamaged(d) || missionRun() || cm.activeMode !== 'car' || Math.abs(car.speed) > REPAIR_SPEED) return null;
    const { x, z } = car.position;
    if (worn.kind === 't3' && homes().some((h) => Math.hypot(h.x - x, h.z - z) < YARD_REACH)) return { price: 0, place: yardText() };
    const shop = shopAt(shops, x, z);
    return shop ? { price: repairPrice(d.total, worn.kind), place: shop.name } : null;
  }
  function repair() {
    const at = repairHere();
    if (!at) return false;
    if (payRepair(missions?.wallet, at.price) === 'poor') { say?.(poorText(at.price), at.place, 3000); return true; }
    if (cm.activeMode === 'helicopter') { healCopter(); say?.(repairedText(), at.place, 2600); return true; }
    worn.holder.damage = null;
    warned = false;
    merger.reset();
    refresh();
    say?.(repairedText(), at.place, 2600);
    api.onChange?.();
    return true;
  }
  /** For the pedestrian by a wrecked car of their own (js/gta.js offers) */
  function towOffer(p) {
    if (!takeover) return null;
    // (on its side: a car of one's own goes home repaired as a wreck does, any other is put back on its wheels)
    const down = takeover.lyingAt(p);
    if (down) {
      const home = !!down.own, cost = home ? TOW_PRICE + repairPrice(down.own.damage?.total || 0, dynamicsKind(down.own.bodyType)) : TOW_PRICE;
      return {
        distance: down.distance - 0.01, label: home ? towText(cost) : rightText(cost), sub: down.label, tap: msg('Tow', 'Abschleppen'),
        run() {
          if (payRepair(missions?.wallet, cost) === 'poor') { say?.(poorText(cost), down.label, 3000); return; }
          if (home) { takeover.garage.mend(down.own); say?.(repairedText(), msg('It is back in its bay', 'Es steht wieder auf seinem Parkfeld'), 3600); } else { down.right(); say?.(msg('Back on its wheels', 'Wieder auf den Rädern'), down.label, 2600); }
          api.onChange?.();
        }
      };
    }
    const near = takeover.garage.find(p);
    if (!near || !isWreck(near.car.damage)) return null;
    const q = near.car, price = repairPrice(1, dynamicsKind(q.bodyType)) + TOW_PRICE;
    return {
      distance: near.distance - 0.01, label: towText(price), sub: q.label, tap: msg('Tow', 'Abschleppen'),
      run() {
        if (payRepair(missions?.wallet, price) === 'poor') { say?.(poorText(price), q.label, 3000); return; }
        takeover.garage.mend(q);
        say?.(repairedText(), msg('It is back in its bay', 'Es steht wieder auf seinem Parkfeld'), 3600);
        api.onChange?.();
      }
    };
  }

  const prompt = el('button', 'panel gta-prompt repair-prompt');
  prompt.type = 'button';
  prompt.hidden = true;
  const text = el('span', 'gta-prompt-text'), sub = el('span', 'gta-prompt-sub'), words = el('span', 'gta-prompt-body');
  words.append(text, sub);
  prompt.append(el('kbd', null, 'R'), words);
  prompt.addEventListener('click', () => repair());
  document.body.append(prompt);
  let offer = null;
  actions?.layer('repair', [
    { id: 'repair', label: 'Repair', keys: ['KeyR'], icon: 'i-wrench', when: () => !!offer, run: () => repair() },
    { id: 'tow', label: () => rightText(rightPrice()), touchLabel: () => msg('Tow truck', 'Abschleppen'), keys: ['KeyT'], kbd: ['T'], pad: 'y', icon: 'i-wrench', primary: true, when: lies, run: callTow }
  ]);
  function renderPrompt() {
    if (lies() !== lay) { lay = !lay; actions?.notify(); }
    const had = !!offer;
    offer = repairHere();
    if (!!offer !== had) actions?.notify();
    const hidden = !offer || mapSystem?.isFullMapOpen || document.body.classList.contains('touch-enabled');
    if (prompt.hidden !== !!hidden) prompt.hidden = !!hidden;
    if (!offer) return;
    const label = repairText(offer.price);
    if (text.textContent !== label) { text.textContent = label; sub.textContent = offer.place; }
  }

  // --- The map: the garages (on the radar only while something needs one) ----------------------------------------------------
  (mapSystem ? (mapSystem.overlays ||= []) : []).push({
    draw(ctx, v, isMinimap) {
      const hurt = isDamaged(record());
      if (missionRun() || (isMinimap && !hurt)) return;
      ctx.save();
      ctx.textBaseline = 'middle';
      for (const s of shops) {
        const x = v.toX(s.stop.x), y = v.toY(s.stop.z), r = isMinimap ? 5 : 7;
        if (Math.abs(x) > v.w * 0.5 - r || Math.abs(y) > v.h * 0.5 - r) continue;
        ctx.fillStyle = 'rgba(8, 12, 20, 0.9)';
        ctx.beginPath(); ctx.arc(x, y, r + 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = hurt ? '#f97316' : '#94a3b8';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        // a spanner
        ctx.strokeStyle = '#0b1220'; ctx.lineWidth = r * 0.36; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - r * 0.45, y + r * 0.45); ctx.lineTo(x + r * 0.12, y - r * 0.12); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + r * 0.3, y - r * 0.3, r * 0.27, -Math.PI * 0.1, Math.PI * 1.35); ctx.stroke();
        if (!isMinimap && hurt) {
          ctx.font = '600 11px Inter, system-ui, sans-serif'; ctx.textAlign = 'left';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8, 12, 20, 0.85)';
          ctx.strokeText(s.name, x + r + 6, y); ctx.fillStyle = '#fff'; ctx.fillText(s.name, x + r + 6, y);
        }
      }
      ctx.restore();
    },
    hover(mx, my, v) {
      if (missionRun()) return null;
      const s = shops.find((q) => Math.hypot(v.toX(q.stop.x) + v.w / 2 - mx, v.toY(q.stop.z) + v.h / 2 - my) < 9);
      return s ? msg('{name} · repairs vehicles', '{name} · repariert Fahrzeuge', { name: s.name }) : null;
    }
  });

  const api = {
    wear, unwear, repair, towOffer, shops, rammed,
    /** What the blue T3 without a traffic car has taken (js/gta-takeover.js adoptT3) */
    get vanDamage() { return worn?.holder === van ? van.damage : null; },
    /** A line bus goes back on its line whole */
    healBus(b) { for (const [v, m] of [[b, b.mesh], [b.back, b.rear]]) if (v?.damage) { rammed.delete(v); v.damage = null; undent(m.children[0]); } },
    attach(t) { takeover = t; },
    /** Every frame (js/gta.js) */
    update(dt, camera) {
      clock += dt;
      followMission();
      followCopter();
      if (showAt && clock >= showAt) { showAt = 0; refresh(); }
      stepRammed();
      stepGrind(dt);
      stepSqueal();
      stepSnow();
      stepMarks(dt);
      stepSmoke(dt, camera);
      renderPrompt();
    },
    /** The share of the vehicle driven that is still whole, null while there is nothing to tell (js/main.js: the bar) */
    condition() {
      if (cm.activeMode === 'helicopter') return copter.total > 0.02 ? 1 - copter.total : null;
      const d = record();
      return cm.activeMode === 'car' && isDamaged(d) ? 1 - d.total : null;
    },
    get record() { return record(); },
    copter,
    /** The save's: what the body worn has taken */
    pack: () => packDamage(record()),
    unpack: unpackDamage,
    set weather(fn) { weather = fn; },
    /** The doors of the player's homes: () => [{ x, z }] */
    set homes(fn) { homes = fn; },
    set say(fn) { say = fn; },
    onChange: null
  };
  return api;
}
