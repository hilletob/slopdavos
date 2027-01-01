import { DEPARTURES, SUMMER_ONLY, WINTER_ONLY } from './timetable-data.js';

// js/bus-schedule.js
// When the buses of js/vbd.js leave: the national timetable's departures (js/timetable-data.js, tools/fetch-timetable.mjs) by the game's
// clock. A game minute is about a second, a bus drives at its real speed: so a bus leaves each end of its way at a minute of the
// timetable, and is not meant to pass every stop between at its own. Pure functions (no three.js, no clock of their own).

const DAY = 1440;
/** The buses a line has on the road while it runs */
export const COUNT = { 301: 4, 303: 2, 304: 2, 305: 2, 312: 2, 313: 2, N34: 1, 183: 2, 308: 2, 310: 1, 331: 2, 572: 1 };
/** Who drives what: the articulated VBD buses, its 12 m ones, PostAuto's two models (js/postauto.js; photographed on these lines: the Setra on the 308
 *  and the 331, the Crossway at Davos Platz). A bus free of its line (out of season, in the evening) takes another of its group */
export const GROUPS = {
  art: { lines: ['301'], buses: 4 },
  solo: { lines: ['303', '304', '305', '312', '313', 'N34'], buses: 8 },
  setra: { lines: ['308', '331'], buses: 4 },
  crossway: { lines: ['183', '310', '572'], buses: 4 }
};
/** A line's ways are driven by the other's buses too: the 303 and the 304, one ring between Platz and Dorf */
export const RING = { 303: '304', 304: '303' };

/** A way's departures in a season, minutes after midnight (those after 1440: the small hours) */
export function departuresOf(route, season) {
  if (season === 'summer' && WINTER_ONLY.includes(route.ref)) return [];
  return DEPARTURES[route.id] || (season === 'summer' && SUMMER_ONLY[route.id]) || [];
}
/** Minutes until a way's next departure (0: now), Infinity without one */
export function untilDeparture(route, season, minute) {
  let best = Infinity;
  for (const at of departuresOf(route, season)) {
    const wait = (((at - minute) % DAY) + DAY) % DAY;
    if (wait < best) best = wait;
  }
  return best;
}
/** Is a line on the road: a bus of it leaves within `ahead` minutes or left within the last `back` */
export function runs(routes, ref, season, minute, ahead = 40, back = 30) {
  return routes.some((r) => r.ref === ref && untilDeparture(r, season, minute - back) <= ahead + back);
}
/** The lines on the road, with their number of buses, out of a group's */
export function wanted(routes, group, season, minute) {
  return GROUPS[group].lines.filter((ref) => runs(routes, ref, season, minute)).map((ref) => [ref, COUNT[ref]]);
}
/** The way a bus takes on from the end of `route`, and the minutes until it leaves: of those starting there the one that leaves first */
export function onward(routes, route, season, minute, reach = 400) {
  const end = route.pts[route.pts.length - 1];
  let best = null;
  for (const q of routes) {
    if (q === route || (q.ref !== route.ref && q.ref !== RING[route.ref])) continue;
    if (Math.hypot(q.pts[0].x - end.x, q.pts[0].z - end.z) > reach) continue;
    const wait = untilDeparture(q, season, minute);
    if (wait < Infinity && (!best || wait < best.wait || (wait === best.wait && q.len > best.route.len))) best = { route: q, wait };
  }
  return best;
}
