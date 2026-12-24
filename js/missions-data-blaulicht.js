import { msg } from './messages.js';
import { routeOf, projectRoute, routeAhead, trailLength } from './missions-data-wef.js';

// js/missions-data-blaulicht.js
// What the calls with blue light and siren share (js/missions-data-feuerwehr.js, js/missions-data-drehleiter.js,
// js/missions-data-reanimation.js, js/missions-data-triage.js; at run time js/missions-blaulicht.js): the drive there with
// its marker ahead on the way, its knocks and its points. No three.js and no DOM in here.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const fmtM = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);
/** 1 at `fast` or sooner, 0 at `slow` or later */
export const share = (t, fast, slow) => clamp((slow - t) / (slow - fast), 0, 1);
export const pct = (v) => `${Math.max(0, Math.round(v))} %`;

/** A drive: the way as a flat list of points, where the vehicle stops, what it is worth: { drive, driveFast, driveSlow, crash } */
export function driveOf(points, stop, worth) {
  const route = routeOf(points), pr = { s: 0, d: 0 };
  return {
    points, route, length: trailLength(route), stop, worth,
    /** The marker: a stretch ahead on the way, the stop itself near it or off the way */
    guide(st, ctx) {
      if (dist2d(ctx, stop) < 90) return { x: stop.x, z: stop.z, r: stop.r, style: 'pad' };
      projectRoute(route, ctx.x, ctx.z, st.s, 40, 120, pr);
      if (pr.d > 50) projectRoute(route, ctx.x, ctx.z, 0, 0, 1e9, pr); // (a wrong turn: found again anywhere on it)
      if (pr.d > 50) return { x: stop.x, z: stop.z };
      st.s = pr.s;
      return routeAhead(route, st.s, 70);
    },
    score: (st) => (st.driveS > 0 ? Math.max(0, Math.round(worth.drive * share(st.driveS, worth.driveFast, worth.driveSlow)) - st.crashes * worth.crash) : 0)
  };
}
/** What the state of such a mission holds of its drive */
export const driveState = () => ({ s: 0, driveS: 0, crashes: 0, ride: { has: false, vx: 0, vz: 0, cool: 0 }, blue: true });

/** A knock: within a frame the velocity changed more than brakes and tyres can. Counts it, once a second, and the next
 *  only after driving on at KNOCK_FREE m/s: whoever works a way out, nose to nose with a lorry, pays once */
const KNOCK_FREE = 4;
export function stepKnock(st, vx, vz, dt) {
  const r = st.ride;
  r.cool = Math.max(0, r.cool - dt);
  const dv = r.has && dt > 0 && dt < 0.12 ? Math.hypot(vx - r.vx, vz - r.vz) : 0;
  r.vx = vx; r.vz = vz; r.has = true;
  if (dv < 0.9 + 11 * dt || r.cool > 0) { if (Math.hypot(vx, vz) > KNOCK_FREE) r.stuck = false; return false; }
  if (r.stuck) return false;
  r.cool = 1; r.stuck = true; st.crashes++;
  return true;
}

/** The first step of such a mission: there and standing. `texts`: { title, far: (distance) => text, stop } */
export function driveObjective(D, { title, far, stop = 'Stop in the marked zone', late, id = 'drive' }) {
  return {
    id, title,
    check(ctx, state) {
      const d = dist2d(ctx, D.stop), there = d <= D.stop.r, stands = Math.abs(ctx.speed) < 0.8, fail = late(ctx), done = !fail && there && stands;
      if (done && !state.driveS) state.driveS = Math.max(1, ctx.t / 1000);
      return { done, fail, progress: clamp(1 - d / D.length, 0, 1), text: there ? stop : far(fmtM(d)), target: D.guide(state, ctx), hint: state.blue ? null : 'Turn on the blue lights [K]' };
    }
  };
}
/** The summary's line on the drive */
export const driveLine = (st) => msg('There in {t} s, {c} knocks', (p) => `Nach ${p.t} s vor Ort, ${p.c} Rempler`, { t: Math.round(st.driveS), c: st.crashes });
