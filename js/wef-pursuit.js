import { closureAt } from './road-closures.js';
import { msg } from './messages.js';
import { francsText } from './economy.js';
import { resolveVehicleContact, vehicleContact } from './vehicle-physics.js';

// js/wef-pursuit.js
// The Kantonspolizei behind the player's car: all year when a patrol car sees somebody put in danger (js/police-watch.js,
// rules CITY), and harder during the WEF (rules CHASE), when driving through a gate is enough.
// The closed streets of the WEF's week: which they are, where their gates stand (js/event-wef.js builds them), and what
// happens to whoever drives in without a permit. On foot everything is free; at the wheel the Kantonspolizei comes after
// you: one patrol car, a second a little later. Far off they follow the way you drove; close by they drive for themselves:
// one goes for your rear quarter and pushes, falls back and comes again, the other overtakes on the free side, sets
// itself before your nose and brakes. They are bodies with a mass (js/vehicle-physics.js): they shove you, you shove them.
// They have you only when your car stands and one of them stands at it for a moment: `hold`. Break free and it falls
// again. Far enough ahead for a few seconds, or away on foot: they give up; the longer it lasts, the sooner they do.
// Caught: back before the gate and a small fine, never more than the wallet holds. Nothing else is lost.
// No three.js and no DOM in here (tests/wef-pursuit.test.mjs drives it); js/wef-pursuit-world.js is the runtime.

/** The closed streets. `buses`: the town's buses are the only ones let through (js/road-closures.js) */
export const WEF_CLOSURES = [
  { street: 'Promenade', from: [438, -764], to: [-61, -630], buses: false },
  { street: 'Hertistrasse', from: [206, -641], to: [276, -494], buses: false },
  { street: 'Richtstattweg', from: [206, -641], to: [207, -767], buses: false },
  { street: 'Obere Strasse', from: [-244, -507], to: [-333, -440], buses: true }
];
/** The gates: a point on the street, the way into the zone, half the carriageway */
export const GATES = [
  { id: 'west', x: -48, z: -630.2, yaw: 1.62, half: 3.6 }, { id: 'east', x: 427, z: -755, yaw: -0.876, half: 3.6 },
  { id: 'herti', x: 262.5, z: -500.5, yaw: -2.06, half: 3.2 }, { id: 'richtstatt', x: 209.6, z: -752.5, yaw: 0.187, half: 2.8 },
  { id: 'obere-dorf', x: -259, z: -507.8, yaw: -1.07, half: 3 }, { id: 'obere-platz', x: -327.5, z: -450.6, yaw: 2.38, half: 3 }
];
/** The manned control on the open street, just after the Bahnhofstrasse in Dorf: everybody drives through it, at a walk. No
 *  gate of the closed zone: nobody is chased for it, nobody caught is set down before it. The other control is the gate `east` */
export const CHECKPOINTS = [{ id: 'dorf', x: 698, z: -1469.2, yaw: -0.657, half: 3.25 }];

export const CHASE = {
  half: 4.6, ends: 13, // (m either side of a closed street's axis; the ends belong to the crossing)
  speed: 2, // m/s: who rolls slower than this over the line is turned back with a wave
  step: 1.5, trail: 700, // (the way driven, a point every so many metres; m of it kept)
  behind: 34, second: 4, react: 1.1, // the first starts so far behind, the second so many s later; s before they move
  roll: 12, top: 31, extra: 7, acc: 6.2, brake: 10, bend: 7, grip: 13, turn: 1.7, // m/s as they come, at most, over your own speed, m/s², across, rad/s
  halfW: 0.95, halfL: 2.35, mass: 1900,
  engage: 24, push: 0.9, rest: [1.3, 2.6], press: 2.8, slide: 2.7, spin: 1.1, // m: they drive for themselves; s a push lasts, s between two, m/s sideways; the most a push gives your car across (m/s) and round (rad/s): shoved, not thrown over
  still: 1.4, at: 3.4, held: [2.8, 1.8], loose: 0.8, // m/s: your car stands; m from its side to theirs; s until they have you, one or two of them; how fast it falls
  far: 85, gone: 170, lostS: 4.5, tired: 45, tiredFar: 38, over: 130, foot: 5, // m, m: at once, s; from so many s on they give up sooner, down to m, and at last altogether; s on foot
  fine: 120, back: 16, calm: 8 // Fr.; m before the gate; s without a new chase
};
/** The rest of the year, and everywhere: later help, softer and rarer pushes, sooner tired. On foot you have to get away from them */
export const CITY = {
  ...CHASE, behind: 60, second: 15, hide: true, top: 29, extra: 5.5, acc: 5.4,
  push: 0.7, rest: [2.8, 5], press: 1.9, slide: 1.9, spin: 0.7, held: [3.4, 2.2],
  far: 75, gone: 150, lostS: 4, tired: 30, over: 100, footFar: 16, grab: 5.5, fine: 200, calm: 12
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** Is (x, z) on one of the laid closures, clear of its ends? */
export function onClosed(closures, x, z, C = CHASE) {
  const c = closureAt(closures, x, z, C.half);
  if (!c) return false;
  const a = c.pts[0], b = c.pts[c.pts.length - 1];
  return Math.min(Math.hypot(x - a.x, z - a.z), Math.hypot(x - b.x, z - b.z)) > C.ends;
}
export const nearestGate = (x, z) => GATES.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
/** Where whoever is caught finds the car again: before the gate, its nose away from it */
export function beforeGate(gate, C = CHASE) {
  return { x: gate.x - Math.sin(gate.yaw) * C.back, z: gate.z - Math.cos(gate.yaw) * C.back, yaw: wrap(gate.yaw + Math.PI) };
}
export const fineFor = (francs, C = CHASE) => clamp(Math.floor(francs), 0, C.fine); // (`C`: the rules of the chase)

/** How far a point is from a car's outline (0: inside) */
function gapTo(b, x, z) {
  const dx = x - b.x, dz = z - b.z, l = Math.abs(dx * b.cos - dz * b.sin) - b.halfW, f = Math.abs(dx * b.sin + dz * b.cos) - b.halfL;
  return Math.hypot(Math.max(0, l), Math.max(0, f));
}

/**
 * step(dt, me) every frame, me { x, z, yaw, speed (m/s), driving, exempt, permit, closures, body }; `permit`: the gates are open to it; `driving`: at the wheel of a car;
 * `body`: that car for js/vehicle-physics.js { x, z, sin, cos, halfW, halfL, mass, vx, vz, angularVel }, changed when they
 * run into it (p.hits: [{ x, z, nx, nz, speed, impulse }] of this frame). `free(x, z, yaw)`: no wall there.
 * Returns null | { type: 'start' | 'lost' | 'caught', gate? }. `cops` [{ x, z, yaw, v, brake }] are to be drawn; `hold` 0–1:
 * how nearly they have you, `away` 0–1: how nearly you are rid of them.
 */
export function createPursuit(rules = CHASE, { free = () => true, rand = Math.random } = {}) {
  let C = rules, trail = [], end = 0, inside = true, wasDriving = false, calm = 0, t = 0, seen = 0, foot = 0, distant = 0, weary = 0;
  const contact = {}, stand = { x: 0, z: 0, sin: 0, cos: 1, halfW: 0.95, halfL: 2.3, mass: 1500, vx: 0, vz: 0, angularVel: 0 };
  const p = {
    on: false, hold: 0, away: 0, cops: [], hits: [], gate: null, cause: null, rules: C,
    /** Seen by a patrol car: it comes from where it is, `by` { x, z, yaw, v } (null: from behind); `cause` as js/police-watch.js */
    begin(cause, me, by = null, how = CITY) {
      if (p.on || calm > 0 || me.exempt || !me.driving) return null;
      start(cause, how);
      if (by) {
        const d = Math.hypot(me.x - by.x, me.z - by.z);
        trail = [{ x: by.x, z: by.z, s: 0 }, { x: me.x, z: me.z, s: d }]; end = d; // (straight over to you: they see you)
        const c = patrol(0), v = by.v || 0;
        p.cops.push(Object.assign(c, { s: 0, x: by.x, z: by.z, yaw: by.yaw, sin: Math.sin(by.yaw), cos: Math.cos(by.yaw), v, wait: 0.7 }));
        c.vx = c.sin * v; c.vz = c.cos * v;
      }
      return { type: 'start', cause };
    },
    /** There is more: it takes them longer to tire */
    more() { if (p.on) weary = Math.max(0, weary - 12); },
    /** Time passes without a step (no chase, no closed street): the calm after the last one runs out here too */
    rest(dt) { calm = Math.max(0, calm - dt); wasDriving = false; inside = true; if (!p.on && trail.length) { trail = []; end = 0; } },
    stop() { p.on = false; p.hold = p.away = 0; p.cops = []; p.hits.length = 0; calm = C.calm; },
    step(dt, me) {
      p.hits.length = 0;
      if (!(dt > 0)) return null;
      dt = Math.min(dt, 0.1);
      calm = Math.max(0, calm - dt);
      const last = trail[trail.length - 1], moved = last ? Math.hypot(me.x - last.x, me.z - last.z) : 0;
      if (last && moved > 25) { trail = []; end = 0; if (p.on) { const left = p.cops; p.stop(); return { type: 'lost', left }; } } // (gone by some other means)
      if (me.driving && (!trail.length || moved > C.step)) {
        end += trail.length ? moved : 0;
        trail.push({ x: me.x, z: me.z, s: end });
        while (end - trail[0].s > C.trail) trail.shift();
      }
      const was = inside, now = me.closures.length > 0 && onClosed(me.closures, me.x, me.z, C);
      // (only driving in counts, not getting into a car that stands there)
      inside = now && (was || !me.driving || !wasDriving || Math.abs(me.speed) > C.speed);
      const crossed = inside && !was && me.driving && wasDriving;
      wasDriving = me.driving;
      if (!p.on) {
        if (!crossed || me.exempt || me.permit || calm > 0) return null;
        start('gate', rules); p.gate = nearestGate(me.x, me.z);
        return { type: 'start', cause: 'gate', gate: p.gate };
      }
      const gated = p.cause === 'gate';
      if (me.exempt || (gated && (me.permit || !me.closures.length))) { const left = p.cops; p.stop(); return { type: 'lost', left }; }
      t += dt; weary += inside || !gated ? dt : dt * 1.6; // (out of the closed streets they lose interest sooner)
      const body = me.body || Object.assign(stand, { x: me.x, z: me.z, sin: Math.sin(me.yaw), cos: Math.cos(me.yaw), vx: Math.sin(me.yaw) * me.speed, vz: Math.cos(me.yaw) * me.speed, angularVel: 0 });
      for (const [k, at] of [[0, 0], [1, C.second]]) if (!p.cops[k] && t >= at && trail.length && !(C.hide && k && end - trail[0].s < C.behind * 1.5)) p.cops.push(patrol(k));
      let near = Infinity, close = 0;
      for (const c of p.cops) {
        drive(c, body, me, dt);
        near = Math.min(near, Math.hypot(c.x - me.x, c.z - me.z));
      }
      // (their own cars first, then yours: whatever is left of an overlap is not between you and them)
      if (p.cops.length > 1) bump(p.cops[0], p.cops[1], 0.5);
      if (me.driving) for (const c of p.cops) {
        const l0 = body.vx * body.cos - body.vz * body.sin, w0 = body.angularVel, speed = bump(c, body, body.mass / (body.mass + c.mass));
        const l1 = body.vx * body.cos - body.vz * body.sin, l = clamp(l1, Math.min(l0, -C.slide), Math.max(l0, C.slide));
        body.vx += body.cos * (l - l1); body.vz -= body.sin * (l - l1); body.angularVel = clamp(body.angularVel, Math.min(w0, -C.spin), Math.max(w0, C.spin));
        if (speed > 0.4) p.hits.push({ x: contact.x, z: contact.z, nx: -contact.nx, nz: -contact.nz, speed, impulse: contact.impulse, cop: c });
      }
      for (const c of p.cops) { c.v = c.vx * c.sin + c.vz * c.cos; if (Math.min(gapTo(body, c.x, c.z), gapTo(body, c.x + c.sin * c.halfL, c.z + c.cos * c.halfL)) < C.at && Math.abs(c.v) < 2.5) close++; }
      seen = near;
      // Standing with one of them at the car: they have you in a moment
      const still = me.driving && Math.hypot(body.vx, body.vz) < C.still;
      const grabbed = !me.driving && C.grab && p.cops.some((c) => gapTo(c, me.x, me.z) < C.grab && Math.abs(c.v) < 2.5); // (out of the car beside them)
      p.hold = clamp(p.hold + (((still && close) || grabbed) && t > C.react ? dt / C.held[close > 1 ? 1 : 0] : -C.loose * dt), 0, 1);
      if (p.hold >= 1) { const { gate, cause } = p, fine = C.fine; p.stop(); return { type: 'caught', gate, cause, fine }; }
      // Rid of them: far ahead for a while (they tire), or gone on foot
      foot = me.driving ? 0 : near > (C.footFar || 0) ? foot + dt : Math.max(0, foot - dt);
      const far = C.far + (C.tiredFar - C.far) * clamp((weary - C.tired) / 60, 0, 1);
      distant = me.driving && p.cops.length && near > far ? distant + dt : Math.max(0, distant - dt * 2);
      p.away = clamp(me.driving ? distant / C.lostS : foot / C.foot, 0, 1);
      if (p.away >= 1 || (weary > C.over && p.hold < 0.2) || (near > C.gone && near < Infinity)) { const left = p.cops; p.stop(); return { type: 'lost', left }; }
      return null;
    },
    /** m to the nearest patrol car */
    get near() { return seen; },
    get inside() { return inside; }
  };

  function start(cause, how) {
    C = p.rules = how;
    Object.assign(p, { on: true, hold: 0, away: 0, gate: null, cause, cops: [] });
    t = seen = foot = distant = weary = 0;
  }
  function patrol(k) {
    const s = Math.max(trail[0].s, end - C.behind * (k ? 1.5 : 1)), a = at(s), b = at(s + 2), yaw = Math.hypot(b.x - a.x, b.z - a.z) > 0.2 ? Math.atan2(b.x - a.x, b.z - a.z) : 0;
    return { k, s, x: a.x, z: a.z, yaw, sin: Math.sin(yaw), cos: Math.cos(yaw), vx: Math.sin(yaw) * C.roll, vz: Math.cos(yaw) * C.roll, angularVel: 0, v: C.roll, halfW: C.halfW, halfL: C.halfL, mass: C.mass, wait: 0, brake: false, side: k ? -1 : 1, push: 0, rest: 0.8, free: 0, stuck: 0, ahead: false };
  }
  /** One patrol car for one frame: where to, how fast, then the car's own motion */
  function drive(c, body, me, dt) {
    c.wait -= dt;
    while (c.s < end && near2(c, c.s + 1) < near2(c, c.s)) c.s += 1; // (how far along your way it is)
    const dx = c.x - body.x, dz = c.z - body.z, along = dx * body.sin + dz * body.cos, across = dx * body.cos - dz * body.sin, d = Math.hypot(dx, dz); // (in your car's frame, + the left)
    const vMe = body.vx * body.sin + body.vz * body.cos, v = c.vx * c.sin + c.vz * c.cos;
    c.free = Math.max(0, c.free - dt); c.rest = Math.max(0, c.rest - dt);
    const own = c.wait <= 0 && me.driving && d < C.engage && c.free <= 0 && end - c.s < C.engage * 1.6;
    let tx, tz, want;
    const spot = (l, f, ahead = 0.25) => { tx = body.x + body.cos * l + body.sin * f + body.vx * ahead; tz = body.z - body.sin * l + body.cos * f + body.vz * ahead; };
    if (!own) { // along the way you drove
      const look = at(c.s + Math.max(5, Math.abs(v) * 0.5)); tx = look.x; tz = look.z;
      const room = end - c.s - C.halfL * 2 - 1.5;
      want = c.wait > 0 ? 0 : Math.min(C.top, Math.max(15, Math.abs(vMe) + C.extra), bendSpeed(c.s), Math.sqrt(Math.max(0, me.driving ? vMe * Math.abs(vMe) : 0) + 2 * C.brake * 0.5 * Math.max(0, room)));
      c.push = 0; c.ahead = false;
    } else if (Math.abs(vMe) < 3) { // you hardly move: one at the back or the side, one across your nose
      if (c.k) spot(along > 1 ? 0 : c.side * 2.6, C.halfL * 2 + 0.9, 0); else spot(across > 0 ? 1.1 : -1.1, -(C.halfL * 2 + 0.35), 0);
      const left = Math.hypot(tx - c.x, tz - c.z);
      want = gapTo(body, c.x + c.sin * (C.halfL + 0.3), c.z + c.cos * (C.halfL + 0.3)) < 0.35 || left < 1 ? 0 : Math.min(7, 1.2 + left * 0.9);
    } else if (c.k) { // past you on the free side, before your nose, on the brake
      if (along > C.halfL * 2 + 1.6) c.ahead = true; else if (along < 1) c.ahead = false;
      if (c.ahead) { spot(across * 0.35, along + 9); want = Math.max(0, vMe - 4.2 + Math.max(0, along - 9) * -0.5 + (along < 6 ? 1.6 : 0)); }
      else { spot(c.side * (C.halfW * 2 + 0.75), along + 11); want = Math.min(C.top + 3, vMe + C.extra + 1.5); }
    } else { // at your rear quarter: beside it, then into it
      if (c.push > 0) {
        c.push -= dt;
        if (c.push <= 0) { c.rest = (C.rest[0] + rand() * (C.rest[1] - C.rest[0])) * (1 + clamp((weary - C.tired) / 50, 0, 1.2)); if (rand() < 0.45) c.side = -c.side; }
        spot(-c.side * 1.6, along + 7); want = vMe + 1.4;
      } else if (c.rest > 0) { spot(c.side * (C.halfW * 2 + 0.9), along + 8); want = vMe + clamp((-6.2 - along) * 0.9, -5, 5); }
      else {
        spot(c.side * (C.halfW * 2 + 0.55), along + 9); want = Math.min(C.top + 2, vMe + clamp((-1.7 - along) * 1.3, -3, C.extra));
        if (Math.abs(along + 1.7) < 1.4 && Math.abs(across) < C.halfW * 2 + 1.5 && Math.sign(across) === c.side) c.push = C.push;
      }
    }
    // the car: it steers towards there, as sharply as its speed lets it, and holds the road sideways
    const to = Math.atan2(tx - c.x, tz - c.z), off = wrap(to - c.yaw), most = Math.min(C.turn, Math.abs(v) * 0.42, C.grip * 0.9 / Math.max(3, Math.abs(v)));
    const steer = Math.hypot(tx - c.x, tz - c.z) < 0.6 ? 0 : clamp(off * 4.5, -most, most);
    c.angularVel += (steer - c.angularVel) * (1 - Math.exp(-dt * 9));
    c.yaw = wrap(c.yaw + c.angularVel * dt); c.sin = Math.sin(c.yaw); c.cos = Math.cos(c.yaw);
    if (Math.abs(off) > 1.2) want = Math.min(want, 5);
    let f = c.vx * c.sin + c.vz * c.cos, l = c.vx * c.cos - c.vz * c.sin;
    c.brake = want < f - 0.4 || (Math.abs(f) < 0.3 && want < 0.1);
    f += clamp(want - f, -C.brake * dt, C.acc * dt); l -= clamp(l, -C.grip * dt, C.grip * dt);
    const press = c.push > 0 ? -Math.sign(across || c.side) * C.press : 0; // (a push: a quick swerve into you)
    c.vx = c.sin * f + c.cos * l; c.vz = c.cos * f - c.sin * l;
    const nx = c.x + (c.vx + body.cos * press) * dt, nz = c.z + (c.vz - body.sin * press) * dt;
    if (press) { c.vx += (body.cos * press - c.cos * l) * Math.min(1, dt * 10); c.vz += (-body.sin * press + c.sin * l) * Math.min(1, dt * 10); }
    const way = at(c.s), onWay = Math.hypot(nx - way.x, nz - way.z) < 1.6;
    if (onWay || free(nx, nz, c.yaw)) { c.x = nx; c.z = nz; c.stuck = 0; } else { // a wall: back to your way
      c.vx *= 0.4; c.vz *= 0.4; c.free = 1.4; c.push = 0; c.side = -c.side; c.stuck += dt;
      const k = Math.min(1, dt * 4); c.x += (way.x - c.x) * k; c.z += (way.z - c.z) * k;
    }
    c.v = f;
  }
  const near2 = (c, s) => { const q = at(s); return (q.x - c.x) ** 2 + (q.z - c.z) ** 2; };
  /** Two cars in contact pushed apart, `share` of it by the first; how fast they met */
  function bump(a, b, share) {
    if (!vehicleContact(a, b, contact)) return 0;
    const { nx, nz, depth } = contact, speed = resolveVehicleContact(a, b, contact);
    a.x += nx * depth * share; a.z += nz * depth * share; b.x -= nx * depth * (1 - share); b.z -= nz * depth * (1 - share);
    return speed;
  }
  function at(s) {
    let lo = 0, hi = trail.length - 1;
    if (hi < 0) return { x: 0, z: 0 };
    if (s <= trail[0].s) return trail[0];
    if (s >= trail[hi].s) return trail[hi];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (trail[m].s <= s) lo = m; else hi = m; }
    const a = trail[lo], b = trail[hi], k = (s - a.s) / (b.s - a.s);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  }
  // How fast the way ahead of arc length s may be driven
  function bendSpeed(s) {
    let v = C.top;
    for (const d of [4, 10, 18]) {
      const a = at(s + d - 4), b = at(s + d), c = at(s + d + 4), turn = Math.abs(wrap(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z)));
      if (Math.hypot(c.x - b.x, c.z - b.z) < 0.5 || turn < 0.05) continue;
      v = Math.min(v, Math.sqrt(C.bend * 4 / turn + 2 * C.brake * 0.6 * Math.max(0, d - 4)));
    }
    return v;
  }
  return p;
}

// --- What is said ---------------------------------------------------------------------------------------------------------
export const startText = () => msg('No permit!', 'Keine Durchfahrtsbewilligung!');
export const startSubText = () => msg('The police are after you: do not let them stop you, or walk away', 'Die Polizei ist hinter dir her: Lass dich nicht anhalten oder geh zu Fuss weg');
// ... the rest of the year
export const seenText = () => msg('The police saw that!', 'Die Polizei hat das gesehen!');
export const seenSubText = (cause) => (cause === 'car' ? msg('You ran into somebody: stop, or shake them off', 'Du hast jemanden gerammt: Halt an oder häng sie ab')
  : msg('You put somebody in danger: stop, or shake them off', 'Du hast jemanden gefährdet: Halt an oder häng sie ab'));
export const runText = () => msg('On foot: get away from them', 'Zu Fuss: Lauf ihnen davon');
export const calmText = () => msg('Drive a little more carefully', 'Fahr ab jetzt etwas vorsichtiger');
export const fineSubText = (fine) => (fine ? msg('For endangering others in traffic', 'Wegen Gefährdung anderer im Verkehr') : msg('An empty wallet: this time it is a warning', 'Das Portemonnaie ist leer: diesmal bleibt es bei einer Ermahnung'));
export const chaseText = (metres) => msg('Police · {m} m', 'Polizei · {m} m', { m: Math.round(metres) });
export const holdText = () => msg('They are boxing you in: drive!', 'Sie stellen dich: Gib Gas!');
export const awayText = () => msg('Losing them …', 'Du hängst sie ab …');
export const footText = () => msg('On foot: they are letting you go', 'Zu Fuss: Sie lassen dich ziehen');
export const lostText = () => msg('Shaken off', 'Abgehängt');
export const lostSubText = () => msg('They have a summit to look after', 'Sie müssen noch einen Gipfel bewachen');
export const caughtText = (fine) => (fine ? msg('Stopped · fine {fr}', 'Angehalten · Busse {fr}', { fr: francsText(fine) }) : msg('Stopped', 'Angehalten'));
export const caughtSubText = (fine) => (fine ? msg('Back before the gate. Please go round by the Talstrasse', 'Zurück vor die Schranke. Bitte über die Talstrasse fahren') : msg('An empty wallet: this time it is a warning', 'Das Portemonnaie ist leer: diesmal bleibt es bei einer Ermahnung'));
