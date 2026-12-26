import { msg } from './messages.js';

// js/wef-airspace.js
// The closed airspace over the Kongresszentrum while the WEF is on, for whoever flies about freely: under the paraglider
// (js/paraglide-free.js) or in a helicopter. Coming near one is warned with the distance; inside there are a few seconds to turn away,
// with a last warning on which a helicopter of the air force comes; whoever stays is taken out: the paraglider on a winch
// (the scene's times below), a helicopter by escort. Both are set down on the open field at the Bünda and fined, never more than the wallet
// holds (js/wef-pursuit.js fineFor). The missions have rules of their own (js/missions-data-shuttle.js uses the same zone).
// No three.js, no DOM and no economy.js in here (it leads back to the missions, which have the zone from here; tests/wef-airspace.test.mjs); js/wef-airspace-world.js is the runtime, js/wef-airspace-view.js the
// red wall and the map's ring.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

/** The zone, all the way up. `out`, `again`: the shuttle's own patience (s in it altogether; a warning every so many s) */
export const ZONE = { x: 185, z: -650, r: 480, out: 12, again: 5 };
export const AIRSPACE = {
  near: 380, // m outside the wall: the first word
  repeat: 9, // s between two words outside, only while one still comes closer
  last: 7, grace: 13, turning: 0.4, // s inside: the last warning (the helicopter comes), then it takes one out; how fast they pass for one on the way out
  forget: 0.5, // s of patience won back a second outside
  fine: 150, low: 1.5, // Fr.; m over the ground: lower is no flying
  see: 2600 // m: from here on the wall is drawn
};
/** Where one is set down: open, level snow in the fields at the Bünda, 580 m outside the wall */
export const SETDOWN = { x: 1035, z: -1290, yaw: -2.2 };
export const zoneGap = (x, z) => Math.hypot(x - ZONE.x, z - ZONE.z) - ZONE.r;

/** The watch on one flight: { inside, t (s of patience used), warned, events } */
export const createAirspace = () => ({ inside: false, t: 0, gap: Infinity, quiet: 0, said: false, last: false, seized: false, events: [] });
/** Back to nothing: on the ground, a mission, a teleport, the WEF over */
export function restAirspace(a) { if (a.t || a.said || a.inside || a.seized || a.gap !== Infinity) Object.assign(a, createAirspace()); }

/** One frame in the air at (x, z). The events: { kind: 'near', m } | 'in' | 'last' | 'clear' | 'seize' */
export function stepAirspace(a, x, z, dt) {
  if (a.seized || !(dt > 0)) return a;
  const A = AIRSPACE, gap = zoneGap(x, z), closing = gap < a.gap, leaving = gap > a.gap + 0.01;
  a.gap = gap; a.quiet = Math.max(0, a.quiet - dt);
  if (gap < 0) {
    if (!a.inside) { a.inside = true; a.said = true; a.events.push({ kind: a.last ? 'last' : 'in' }); }
    a.t += dt * (leaving ? A.turning : 1);
    if (!a.last && a.t >= A.last) { a.last = true; a.events.push({ kind: 'last' }); }
    if (a.t >= A.grace) { a.seized = true; a.events.push({ kind: 'seize' }); }
    return a;
  }
  if (a.inside) { a.inside = false; a.quiet = A.repeat; a.events.push({ kind: 'clear' }); }
  a.t = Math.max(0, a.t - dt * A.forget);
  if (a.last && a.t < A.last * 0.5) a.last = false;
  if (gap < A.near && closing && !a.quiet) { a.said = true; a.quiet = A.repeat; a.events.push({ kind: 'near', m: Math.max(10, Math.round(gap / 10) * 10) }); }
  if (gap > A.near * 1.6) a.said = false;
  return a;
}
/** s left to turn away */
export const patience = (a) => Math.max(0, AIRSPACE.grace - a.t);

// --- The scene: the helicopter takes the pilot out -------------------------------------------------------------------------------
/** s: it comes overhead and lets the hook down; the wing is folded; away with him; behind the veil to the field; down; it leaves */
export const LIFT = { come: 3.4, hook: 1.5, away: 5.2, down: 4.2, leave: 7, rope: 17, high: 17, climb: 46, out: 230, from: 26 };
export const LIFT_AIR = LIFT.come + LIFT.hook + LIFT.away;
/** Which way out: from the pilot away from the zone's middle, the shortest */
export const wayOut = (x, z) => { const d = Math.hypot(x - ZONE.x, z - ZONE.z); return d < 1 ? { x: 0, z: 1 } : { x: (x - ZONE.x) / d, z: (z - ZONE.z) / d }; };
/**
 * The pilot's place in the air part at `t` s from the hook on, from { x, y, z, vx, vz } where the hook took them, along the way out
 * `u`: { x, y, z, fold (0 the wing full .. 1 a bundle), speed, away (0..1) }. The first metres still carry the flight's own speed;
 * a rising slope (`groundAt`) lifts the way
 */
export function liftPath(from, u, t, groundAt = null) {
  const k = clamp((t - LIFT.hook) / LIFT.away, 0, 1), run = k * k * (1.6 - 0.6 * k), drift = LIFT.hook * (1 - Math.exp(-t / LIFT.hook));
  const up = ease(clamp(t / (LIFT.hook + LIFT.away), 0, 1)), x = from.x + (from.vx || 0) * drift + u.x * LIFT.out * run, z = from.z + (from.vz || 0) * drift + u.z * LIFT.out * run;
  return {
    x, z, y: Math.max(from.y + LIFT.climb * up, groundAt ? groundAt(x, z) + 14 * Math.min(1, up * 3) : -Infinity), fold: ease(t / LIFT.hook), away: k
  };
}
/** How high over the field the pilot still hangs `t` s after the veil */
export const lowerPath = (t) => LIFT.from * (1 - ease(t / LIFT.down));

// --- Words -------------------------------------------------------------------------------------------------------------------------
export const AIR_TEXT = {
  near: (m) => msg('Radio: closed airspace over the Kongresszentrum in {m} m. Change your course.', 'Funk: Sperrzone über dem Kongresszentrum in {m} m. Ändern Sie den Kurs.', { m }),
  in: 'Radio: you are in the closed airspace! Turn away at once!',
  last: 'Last warning! The air force is on its way.',
  clear: 'You are out of the closed airspace. Thank you.',
  seize: 'The air force is taking you out of the air.',
  escort: 'The air force is escorting you out.',
  left: (s) => msg('Closed airspace: turn away, {s} s', 'Sperrzone: abdrehen, noch {s} s', { s }),
  veil: 'Out of the closed airspace …',
  /** `francs`: the fine in words (js/economy.js francsText), null for none */
  done: (francs) => (francs
    ? msg('Set down at the Bünda. The fine for flying in the closed airspace: {f}', 'Auf der Bünda abgesetzt. Die Busse für den Flug in der Sperrzone: {f}', { f: francs })
    : msg('Set down at the Bünda. Your pockets are empty: a warning this time.', 'Auf der Bünda abgesetzt. Deine Taschen sind leer: Diesmal bleibt es bei einer Verwarnung.'))
};
