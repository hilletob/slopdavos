import { closureAt } from './road-closures.js';
import { msg } from './messages.js';
import { francsText } from './economy.js';

// js/wef-pursuit.js
// The closed streets of the WEF's week: which they are, where their gates stand (js/event-wef.js builds them), and what
// happens to whoever drives in without a permit. On foot everything is free; at the wheel the Kantonspolizei comes after
// you: one patrol car, a second a little later, along the way you drive. Heat is all there is to it: it rises while they are
// at your bumper, fast when you stand, and falls with the distance. Full: they have you, back before the gate and a small
// fine, never more than the wallet holds. Empty: they give up. Nothing else is lost.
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

export const CHASE = {
  half: 4.6, ends: 13, // (m either side of a closed street's axis; the ends belong to the crossing)
  speed: 2, // m/s: who rolls slower than this over the line is turned back with a wave
  step: 1.5, trail: 700, // (the way driven, a point every so many metres; m of it kept)
  behind: 34, second: 5, gap: 7.5, // the first starts so far behind, the second so many seconds later; the distance they keep
  react: 1.3, top: 25, acc: 4.6, brake: 8, bend: 5.5,
  heat: 0.4, near: 14, far: 55, away: 120, slow: 2.5,
  fine: 120, back: 16, calm: 8 // Fr.; m before the gate; s without a new chase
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
export const fineFor = (francs, C = CHASE) => clamp(Math.floor(francs), 0, C.fine);

/**
 * step(dt, me) every frame, me { x, z, yaw, speed (m/s), driving, exempt, closures }; `driving`: at the wheel of a car. Returns
 * null | { type: 'start' | 'lost' | 'caught', gate? }. `cops` [{ x, z, yaw, v, brake }] are to be drawn, `heat` 0–1 to be shown.
 */
export function createPursuit(C = CHASE) {
  let trail = [], end = 0, inside = true, wasDriving = false, calm = 0, t = 0, seen = 0;
  const p = {
    on: false, heat: 0, cops: [], gate: null,
    stop() { p.on = false; p.heat = 0; p.cops = []; calm = C.calm; },
    step(dt, me) {
      if (!(dt > 0)) return null;
      calm = Math.max(0, calm - dt);
      const last = trail[trail.length - 1], moved = last ? Math.hypot(me.x - last.x, me.z - last.z) : 0;
      if (last && moved > 25) { trail = []; end = 0; if (p.on) { p.stop(); return { type: 'lost' }; } } // (gone by some other means)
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
        if (!crossed || me.exempt || calm > 0) return null;
        Object.assign(p, { on: true, heat: C.heat, gate: nearestGate(me.x, me.z), cops: [] });
        t = 0; seen = 0;
        return { type: 'start', gate: p.gate };
      }
      if (me.exempt || !me.closures.length) { p.stop(); return { type: 'lost' }; }
      t += dt;
      for (const [k, at] of [[0, 0], [1, C.second]]) if (!p.cops[k] && t >= at && trail.length) p.cops.push({ s: Math.max(trail[0].s, (k ? Math.min(p.cops[0].s - C.gap, end - C.behind * 1.6) : end - C.behind)), v: 0, wait: C.react, x: 0, z: 0, yaw: me.yaw, brake: false });
      let near = Infinity;
      p.cops.forEach((c, k) => {
        c.wait -= dt;
        const stop = (k ? p.cops[0].s : end) - C.gap, room = stop - c.s, lead = k ? p.cops[0].v : me.driving ? Math.abs(me.speed) : 0; // (m free ahead, how fast that moves on)
        const want = c.wait > 0 ? 0 : Math.min(C.top, bendSpeed(c.s), Math.sqrt((room > 0.5 ? lead * lead * 0.95 : 0) + 2 * C.brake * 0.6 * Math.max(0, room)));
        c.brake = want < c.v - 0.3 || (c.v < 0.3 && c.wait <= 0);
        c.v += clamp(want - c.v, -C.brake * dt, C.acc * dt);
        c.s = Math.min(Math.max(c.s, stop), c.s + c.v * dt);
        const a = at(c.s - 1.3), b = at(c.s + 1.3);
        c.x = (a.x + b.x) / 2; c.z = (a.z + b.z) / 2;
        if (Math.hypot(b.x - a.x, b.z - a.z) > 0.4) c.yaw += wrap(Math.atan2(b.x - a.x, b.z - a.z) - c.yaw) * Math.min(1, dt * 9);
        near = Math.min(near, Math.hypot(c.x - me.x, c.z - me.z));
      });
      const still = Math.abs(me.speed) < C.slow;
      let rate;
      if (!me.driving) rate = near > 22 ? -0.16 : near > 9 ? -0.05 : 0; // (on foot nobody is held; walking off is enough)
      else if (near < C.near) rate = still ? 0.42 : 0.075;
      else rate = near < C.far ? -0.02 : near < C.away ? -0.075 : -0.22;
      if (me.driving && !inside && near >= C.near) rate -= 0.02;
      if (t < C.react) rate = 0;
      p.heat = clamp(p.heat + rate * dt, 0, 1);
      seen = near;
      if (p.heat >= 1) { const gate = p.gate; p.stop(); return { type: 'caught', gate }; }
      if (p.heat <= 0) { p.stop(); return { type: 'lost' }; }
      return null;
    },
    /** m to the nearest patrol car */
    get near() { return seen; },
    get inside() { return inside; }
  };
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
export const startSubText = () => msg('The police are after you: shake them off or walk away', 'Die Polizei ist hinter dir her: Häng sie ab oder geh zu Fuss weg');
export const chaseText = (metres) => msg('Police · {m} m behind', 'Polizei · {m} m hinter dir', { m: Math.round(metres) });
export const lostText = () => msg('Shaken off', 'Abgehängt');
export const lostSubText = () => msg('They have a summit to look after', 'Sie müssen noch einen Gipfel bewachen');
export const caughtText = (fine) => (fine ? msg('Stopped · fine {fr}', 'Angehalten · Busse {fr}', { fr: francsText(fine) }) : msg('Stopped', 'Angehalten'));
export const caughtSubText = (fine) => (fine ? msg('Back before the gate. Please go round by the Talstrasse', 'Zurück vor die Schranke. Bitte über die Talstrasse fahren') : msg('An empty wallet: this time it is a warning', 'Das Portemonnaie ist leer: diesmal bleibt es bei einer Ermahnung'));
