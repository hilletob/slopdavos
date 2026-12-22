import { msg } from './messages.js';
import { routeOf, projectRoute, routeAhead, trailLength } from './missions-data-wef.js';

// js/missions-data-ambulance.js
// The ambulance of the Spital Davos' rescue service (js/missions-data.js spreads AMBULANCE_MISSIONS into MISSIONS;
// js/missions-ambulance.js has the runtime: the vehicle, the blue light, the scene, the stretcher). Like the other
// packages: no three.js and no DOM in here, so that tests/missions-ambulance.test.mjs drives the ride with a bot.
//
//   ambulanz-spital   144 has a call: before the HC Davos' home game a spectator has collapsed in the car park of the
//                     Eisstadion. The ambulance stands before the Spital's emergency entrance (the glazed hall on the
//                     forecourt, Promenade 4). Out with blue light and siren (K): the Promenade, the Tanzbühlstrasse
//                     down to the Talstrasse and along it (one-way towards Dorf) to the Kurgartenstrasse and the car
//                     park on the stadium's east side. Stop in the marked zone and stand still while the two
//                     paramedics fetch the patient on the stretcher. Then back: the Kurgartenstrasse up to the
//                     Promenade and along it (one-way towards Platz) to the Spital, now with someone lying in the box.
//                     Braking hard, cornering hard and above all a collision shake the patient: the patient's value
//                     falls, each point lost costs 1.5 s, a collision ten seconds more on either leg, and at zero the
//                     run is over. The brake pedal alone is already too hard (the ambulance's 6 m/s² against the
//                     3.2 the patient bears): the way to drive is to lift off early and roll into the bends, with a
//                     dab on the brake at most. With the siren on, the traffic ahead pulls over to the kerb and crawls.
//
// The ways are the OSM centrelines of js/davos-geodata.js (the shortest drivable way in the streets' one-way
// direction, simplified to 0.8 m), each from where the ambulance stands to where it stops. The marker leads along
// them a stretch ahead; who knows a better way may take it.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// (js/missions-data.js formatDistance: that module imports this one, and the texts here are built at run time only)
const formatDistance = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

export const AMBULANCE = {
  comfort: 100, // the patient's value at the start of the ride back
  // what shakes the patient (the accelerations smoothed over `smooth` s: a dab on the brake is not a full stop)
  brakeFree: 3.2, // m/s²: braking gentler than this costs nothing
  brakeRate: 1.1, // points a second for each m/s² over it
  walk: 2.2, // m/s: below a brisk walk the brake is not felt (coming to a stand at a light, manoeuvring)
  latFree: 3.6, // m/s² across: a bend taken gentler than this costs nothing
  latRate: 1.2,
  smooth: 0.18,
  // a knock: within a frame the velocity changed by more than joltDv + joltAcc · dt (m/s), which is more than the brakes
  // and the tyres together can do (a car, a wall, a post)
  joltDv: 0.7, joltAcc: 10,
  jolt: { base: 6, per: 3.2, max: 34 }, // points: the base, per m/s of the knock, at most
  joltPause: 1, // s before the next knock counts
  pointMs: 1500, // a point of the patient's value lost
  crashMs: 10000, // a collision, on either leg
  careS: 9, // s standing by the patient: the stretcher out, the patient on it, back into the box
  handoverS: 5, // s before the emergency entrance
  stopSpeed: 0.8, // m/s: standing
  timeLimitMs: 12 * 60000,
  // who gives way to the siren: what drives along the ambulance's street (either way) in the corridor ahead of it
  // (and how: steered over to the kerb as far as the carriageway goes, `kerbGap` m short of its edge and `most` m at
  // most, down to a walking pace `crawl` m/s between the junctions; nobody stops dead, or the queue behind and whoever
  // waits to turn across would stand for good. `hold` s a driver stays over after the corridor has left the car: the
  // ambulance swerving or just past is no reason to swing back out. `clear` m either side of the street's axis is what
  // the ambulance needs to drive up the middle: where the kerb comes before that, a driver puts two wheels on the
  // pavement, `onKerb` m at most)
  yield: { ahead: 70, behind: -3, side: 7.5, along: 0.6, crawl: 2.5, afterJunction: 12, beforeJunction: 10, kerbGap: 0.15, least: 0.25, most: 1.6, hold: 1.4, clear: 1.7, onKerb: 0.9 }
};

// The Spital's emergency entrance: the glazed hall on the forecourt (js/spital-data.js SPITAL.hall, its lettering
// "Notfall · Empfang · Besucher"). The ambulance stands 9.6 m before the hall's wall, west of the doors, clear of the
// canopy, its rear doors to the hall and its nose to the drive.
export const SPITAL_BAY = { x: -1122.8, z: 903.4, heading: -2.977, r: 6.5, door: { x: -1117.1, z: 908.6 }, out: { x: -0.164, z: -0.986 } }; // (out: the way out of the doors)
// The Eisstadion's car park on its east side, off the Kurgartenstrasse (OSM service road w374152029): the open
// asphalt behind the entrance, the patient on the ground south of the zone, near the rear doors of an ambulance that has
// come in from the street, their feet along `yaw`. The bystanders: who waves the ambulance in, where the one who
// kneels by the patient steps back to.
export const SCENE = {
  stop: { x: -160.5, z: -299.5, r: 7 },
  patient: { x: -157.5, z: -292.2, yaw: 0 },
  bystanders: [{ x: -151.6, z: -293.2 }, { x: -159.6, z: -290.9 }]
};

// Out: the Spital's drive, the Promenade, the Tanzbühlstrasse, the Talstrasse, the Kurgartenstrasse, the car park
export const OUT_ROUTE_PTS = [
  -1122.8, 903.4, -1124.2, 894.5, -1123.2, 888, -1121, 883, -1120.4, 877.9, -1120.6, 875.7, -1125.7, 851.8, -1112.2, 827.8,
  -1082, 768, -1067.3, 750.3, -1043.9, 726.8, -1020.4, 706.9, -939.7, 633.6, -934.7, 636.4, -926.3, 637.9, -884.4, 629.1,
  -872.1, 629.3, -859, 634.5, -826.9, 658.5, -814.6, 666.1, -807, 666.4, -798.5, 662.5, -760.1, 586, -754.6, 578,
  -687.6, 498.5, -635, 420.3, -627.9, 413.5, -605.2, 396.1, -535, 333.9, -500.2, 308.3, -487.3, 293.4, -481.8, 283.7,
  -472.1, 259.5, -437.1, 150.4, -427.6, 128.6, -353.6, 10, -328.8, -22, -292.8, -62, -206.7, -152.6, -143.7, -221.1,
  -105.1, -260.6, -140.1, -304.8, -154.8, -297.6, -160.5, -299.5
];
// Back: the Kurgartenstrasse up to the Promenade, the Promenade down to the Spital, in by the drive's one-way loop
export const BACK_ROUTE_PTS = [
  -160.5, -299.5, -154.8, -297.6, -140.1, -304.8, -149.5, -315.9, -226.1, -429.6, -229.2, -438.5, -228.7, -445.5, -224, -455.7,
  -190.7, -490.7, -169.2, -522.3, -165.9, -532.4, -166.5, -542.6, -170.4, -548.8, -177.1, -554.3, -182.9, -545.3, -192.2, -536.5,
  -274, -489.6, -289.3, -477.8, -390.9, -370.1, -471.9, -281.5, -480.1, -273.9, -491.3, -266.8, -515.2, -257.4, -525.7, -251.7,
  -535.5, -243.6, -541.6, -236.3, -547, -226, -560.4, -187.8, -620.5, 25.7, -627.8, 66.7, -648.5, 262.6, -652.2, 279.2,
  -656.3, 288.9, -658.8, 292.9, -665.9, 299.5, -733.1, 341.5, -748.3, 355.5, -756.5, 366.1, -775.4, 396.4, -867.1, 549.1,
  -891.1, 585.8, -910.6, 607.9, -1043.9, 726.8, -1067.3, 750.3, -1082, 768, -1112.2, 827.8, -1141, 879.1, -1144.8, 885,
  -1133.9, 890.4, -1129.5, 893, -1124.5, 899, -1122.8, 903.4
];
export const OUT_ROUTE = routeOf(OUT_ROUTE_PTS);
export const BACK_ROUTE = routeOf(BACK_ROUTE_PTS);
export const OUT_LENGTH = trailLength(OUT_ROUTE);
export const BACK_LENGTH = trailLength(BACK_ROUTE);

// --- The ride: what the patient feels -----------------------------------------------------------------------------------
/** The time the run has been charged so far: the patient's points lost, the collisions */
export const ridePenaltyMs = (st, A = AMBULANCE) => Math.round((A.comfort - st.comfort) * A.pointMs) + st.crashes * A.crashMs;

/** What a knock of `dv` m/s costs the patient */
export const joltLoss = (dv, A = AMBULANCE) => Math.min(A.jolt.max, A.jolt.base + A.jolt.per * dv);

/**
 * One frame of the ride. `s`: { vx, vz } the ambulance's velocity over the ground (m/s, world), `heading`. Looks at how
 * the velocity changed since the last frame: along the way it went (braking) and across it (a bend), smoothed; a
 * change no brake makes is a knock. The patient feels it only while aboard (state.loaded); a knock counts as a
 * collision on either leg. Returns { loss (points), kind: 'brake' | 'bend' | 'crash' | null, jolt (m/s) }.
 */
export function stepRide(st, s, dt, A = AMBULANCE) {
  const r = st.ride, out = { loss: 0, kind: null, jolt: 0 };
  r.cool = Math.max(0, r.cool - dt);
  st.rough = Math.max(0, st.rough - dt);
  // (the first frame, a reset, a frame that stood: nothing to compare with)
  if (!r.has || !(dt > 0) || dt > 0.12) { r.vx = s.vx; r.vz = s.vz; r.has = true; r.long = r.lat = 0; return out; }
  const dvx = s.vx - r.vx, dvz = s.vz - r.vz, dv = Math.hypot(dvx, dvz), v = Math.hypot(r.vx, r.vz);
  const ux = v > 0.5 ? r.vx / v : Math.sin(s.heading || 0), uz = v > 0.5 ? r.vz / v : Math.cos(s.heading || 0);
  const long = (dvx * ux + dvz * uz) / dt, lat = (dvx * uz - dvz * ux) / dt;
  r.vx = s.vx; r.vz = s.vz;
  if (dv > A.joltDv + A.joltAcc * dt) {
    r.long = r.lat = 0; // (a knock is not braking as well)
    if (r.cool <= 0) {
      r.cool = A.joltPause;
      st.crashes++;
      out.jolt = dv; out.kind = 'crash';
      if (st.loaded) out.loss = joltLoss(dv, A);
    }
  } else {
    const k = Math.min(1, dt / A.smooth);
    r.long += (long - r.long) * k;
    r.lat += (lat - r.lat) * k;
    if (st.loaded) {
      const brake = v < A.walk ? 0 : Math.max(0, -r.long - A.brakeFree) * A.brakeRate, bend = Math.max(0, Math.abs(r.lat) - A.latFree) * A.latRate;
      out.loss = (brake + bend) * dt;
      if (out.loss > 0) out.kind = brake >= bend ? 'brake' : 'bend';
    }
  }
  if (out.loss > 0) {
    st.comfort = Math.max(0, st.comfort - out.loss);
    st.rough = 0.8;
    st.roughKind = out.kind;
  }
  st.penaltyMs = ridePenaltyMs(st, A);
  return out;
}

/** A vehicle of the traffic { x, z, yaw } gives way to the ambulance { x, z, heading } with its siren on: it drives
 *  along the ambulance's street, with it or towards it, in the corridor ahead (cross traffic drives on and clears) */
export function givesWay(amb, veh, Y = AMBULANCE.yield) {
  const fx = Math.sin(amb.heading), fz = Math.cos(amb.heading);
  const dx = veh.x - amb.x, dz = veh.z - amb.z;
  const ahead = dx * fx + dz * fz, side = dx * fz - dz * fx;
  if (ahead < Y.behind || ahead > Y.ahead || Math.abs(side) > Y.side) return false;
  return Math.abs(Math.sin(veh.yaw) * fx + Math.cos(veh.yaw) * fz) > Y.along;
}

/** A vehicle `s` m along its street of `len` m between two junctions slows down only in between: what has just come out
 *  of a junction drives on to clear its mouth, what is about to enter one drives through it by the junction's own rules
 *  (a slow car with the right of way would hold up everyone who waits for it to turn) */
export const midBlock = (s, len, Y = AMBULANCE.yield) => s > Y.afterJunction && len - s > Y.beforeJunction;

/** What a vehicle making way is asked to do (js/traffic.js drives it there itself: it steers over, with its blinker,
 *  and brakes gently): `slow` m/s at most, the crawl between the junctions (`mid`), nothing asked near one */
export const makeWay = (mid, Y = AMBULANCE.yield) => (mid ? Y.crawl : Infinity);

/**
 * How far a vehicle pulls over, m from its lane's centre: to the edge of the carriageway (`half` m either side of the
 * street's axis, the lane's centre `lane` m right of it, the vehicle `halfWidth` m wide either side); onto the pavement
 * only on a street too narrow to leave the ambulance its way up the middle (Y.clear), and then with two wheels at
 * most (Y.onKerb); to the left (`dir` −1, the left lane of two) as far as `left` m right of the axis: the axis itself, 0, with
 * oncoming traffic beyond it, the other kerb, −half, on a one-way street. A lane with no room beside it still gives the
 * little a driver finds.
 */
export function pullRoom(half, lane, halfWidth, dir, left = 0, Y = AMBULANCE.yield) {
  let room = (dir > 0 ? half - lane : lane - left) - halfWidth - Y.kerbGap;
  if (!Number.isFinite(room)) return Y.least;
  // (its inner side Y.clear m from the axis: what is missing to that, over the kerb)
  if (dir > 0) room = Math.max(room, Math.min(room + Y.kerbGap + Y.onKerb, Y.clear + halfWidth - lane));
  return clamp(room, Y.least, Y.most);
}

/**
 * To which side a vehicle that gives way pulls over: +1 to its right kerb, −1 to its left. To the right, as the law has
 * it; on a street with several lanes its way (the Talstrasse's two towards Dorf) those in a left lane go left, and the
 * ambulance drives up the lane between them (the "Rettungsgasse"). `lanes`: the lane centres of the vehicle's
 * carriageway across it (m, growing to the right), `lane` its own.
 */
export function pullSide(amb, veh, lanes, lane) {
  if (!lanes || lanes.length < 2) return 1;
  if (Math.sin(veh.yaw) * Math.sin(amb.heading) + Math.cos(veh.yaw) * Math.cos(amb.heading) <= 0) return 1; // (oncoming)
  let mid = 0;
  for (const l of lanes) mid += l / lanes.length;
  return lanes[lane] < mid - 0.1 ? -1 : 1;
}

// --- The scene's course: the stretcher's way while the ambulance stands ----------------------------------------------------
const ramp = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
/**
 * The care at the scene at `share` (0-1) of its time: { doors (0 shut, 1 open), slide (the stretcher in the box, 0, or
 * out behind it, 1), reach (its way from there, 0, to the patient, 1), lift (the patient from the ground, 0, onto the
 * stretcher, 1), cover (the blanket and the straps over them), on (the patient lies on it), inside (nothing of the
 * stretcher and its crew is out) }
 */
export function carePose(share) {
  const t = clamp(share, 0, 1), lift = ramp(t, 0.45, 0.54);
  return {
    doors: Math.min(ramp(t, 0, 0.1), 1 - ramp(t, 0.92, 1)), slide: Math.min(ramp(t, 0.09, 0.17), 1 - ramp(t, 0.82, 0.93)),
    reach: Math.min(ramp(t, 0.17, 0.44), 1 - ramp(t, 0.58, 0.82)), lift, cover: ramp(t, 0.54, 0.58), on: lift >= 0.5, inside: t < 0.03 || t >= 0.99
  };
}
/** The hand-over at the Spital: the doors open, the stretcher rolls to the emergency entrance (reach 1) */
export function handoverPose(share) {
  const t = clamp(share, 0, 1);
  return { doors: ramp(t, 0, 0.12), slide: ramp(t, 0.1, 0.26), reach: ramp(t, 0.26, 0.92), lift: 1, cover: 1, on: true, inside: t < 0.04 };
}

// --- The mission ---------------------------------------------------------------------------------------------------------
const _proj = { s: 0, d: 0 };
/** The marker: a stretch ahead on the way while the ambulance is on it, the destination itself near it or off the way */
function guide(route, st, key, ctx, dest) {
  if (dist2d(ctx, dest) < 110) return { x: dest.x, z: dest.z, r: dest.r, style: 'pad' };
  projectRoute(route, ctx.x, ctx.z, st[key], 40, 120, _proj);
  if (_proj.d > 50) projectRoute(route, ctx.x, ctx.z, 0, 0, 1e9, _proj); // (a short cut, a wrong turn: found again anywhere on it)
  if (_proj.d > 50) return { x: dest.x, z: dest.z };
  st[key] = _proj.s;
  return routeAhead(route, st[key], 70);
}

const blueHint = (st) => (st.blue ? null : 'Turn on the blue lights [K]');
const LATE = 'Too late: the control centre has sent the ambulance from Klosters over the Wolfgang.';
const CRITICAL = 'The ride was too rough: the patient is in a bad way. You pull over, and the emergency doctor takes over at the roadside.';
const late = (ctx) => (ctx.t > AMBULANCE.timeLimitMs ? LATE : null);
const pctText = (f) => Math.min(100, Math.floor(f * 100 + 1e-9));
/** The patient's value as the HUD shows it: whole points, never 0 while the ride goes on */
export const patientPct = (st) => (st.comfort <= 0 ? 0 : Math.max(1, Math.round(st.comfort)));

/** The toast of what just shook the patient (js/missions-ambulance.js) */
export const shakeText = (kind, loss) => {
  const n = Math.max(1, Math.round(loss));
  return kind === 'crash' ? msg('Collision! Patient −{n}', 'Kollision! Patient −{n}', { n })
    : kind === 'bend' ? msg('Too hard into the bend! Patient −{n}', 'Zu hart in die Kurve! Patient −{n}', { n })
    : msg('Braked too hard! Patient −{n}', 'Zu hart gebremst! Patient −{n}', { n });
};
/** The toast of a collision without a patient aboard */
export const crashText = () => msg('Collision! +{s} s', 'Kollision! +{s} s', { s: AMBULANCE.crashMs / 1000 });

export const AMBULANCE_ID = 'ambulanz-spital';
export const AMBULANCE_MISSION = {
  id: AMBULANCE_ID,
  title: 'Ambulance: emergency at the Eisstadion',
  intro: 'Call from 144 to the rescue service of the Spital Davos: before the HCD\'s home game a spectator has collapsed in the car park of the Eisstadion. Drive there with blue light and siren (K): the traffic ahead pulls over for the siren. Take the Promenade, the Tanzbühlstrasse and the Talstrasse to the Kurgartenstrasse, stop in the marked zone and stand still while the paramedics fetch the patient. Then back along the Promenade to the Spital\'s emergency entrance: fast, but gently. Lift off early and let the ambulance roll into the bends: hard braking, hard cornering and above all a collision shake the patient. Every point lost costs 1.5 seconds, a collision ten seconds more, and at zero the run is over.',
  mode: 'car',
  season: null,
  time: 'midday',
  nightTime: 'midnight',
  features: ['workVehicle', 'ambulance'],
  props: [],
  vehicle: 'ambulance',
  colour: '#e2412d',
  icon: 'ambulance',
  // (the drivers of tests/missions-ambulance.test.mjs over the 1.75 km out and the 2.15 km back, the care and the
  // hand-over between: a gentle one — 60 km/h on the straights, rolling into the bends, 3.4 m/s² across — brings the
  // patient in at 97 % in ~5:15; one who races and brakes late is a minute quicker on the clock and loses it again
  // with the patient's points. Gold leaves a quarter of a minute for the traffic, silver a rough ride or a collision,
  // bronze a careful run at 40 km/h)
  bonusMs: 330000,
  medals: { gold: 330000, silver: 400000, bronze: 510000 },
  timeLimitMs: AMBULANCE.timeLimitMs,
  finish: 'Patient handed over at the emergency entrance: the Spital\'s team takes it from here, and the ambulance is ready for the next call.',
  start: { x: SPITAL_BAY.x, z: SPITAL_BAY.z, heading: SPITAL_BAY.heading },
  createState() {
    return {
      comfort: AMBULANCE.comfort, crashes: 0, penaltyMs: 0, loaded: false, delivered: false, blue: false, rough: 0, roughKind: null,
      ride: { has: false, vx: 0, vz: 0, long: 0, lat: 0, cool: 0 }, careT: 0, handT: 0, atScene: false, atBay: false, outS: 0, backS: 0
    };
  },
  update(ctx, state) {
    state.atScene = dist2d(ctx, SCENE.stop) <= SCENE.stop.r;
    state.atBay = dist2d(ctx, SPITAL_BAY) <= SPITAL_BAY.r;
  },
  objectives: [
    {
      id: 'alarm',
      title: 'Drive to the Eisstadion',
      check(ctx, state) {
        const fail = late(ctx);
        const d = dist2d(ctx, SCENE.stop);
        return {
          done: !fail && state.atScene, fail, progress: null,
          text: msg('{d} to the Eisstadion\'s car park', '{d} bis zum Parkplatz des Eisstadions', { d: formatDistance(d) }),
          target: guide(OUT_ROUTE, state, 'outS', ctx, SCENE.stop), hint: blueHint(state)
        };
      }
    },
    {
      id: 'care',
      title: 'Stand still while the patient is fetched',
      check(ctx, state) {
        const fail = late(ctx);
        const standing = state.atScene && Math.abs(ctx.speed) < AMBULANCE.stopSpeed;
        if (standing && !fail) state.careT += ctx.dt;
        const share = state.careT / AMBULANCE.careS, done = !fail && share >= 1;
        if (done) state.loaded = true;
        return {
          done, fail, progress: clamp(share, 0, 1),
          text: standing ? (share < 0.5 ? msg('The paramedics are with the patient … {pct} %', 'Die Rettungssanitäter sind beim Patienten … {pct} %', { pct: pctText(share) })
            : msg('The patient is coming aboard … {pct} %', 'Der Patient wird eingeladen … {pct} %', { pct: pctText(share) })) : 'Stop in the marked zone',
          target: { x: SCENE.stop.x, z: SCENE.stop.z, r: SCENE.stop.r, style: 'pad' },
          hint: standing ? null : 'Stand still: the stretcher is on its way'
        };
      }
    },
    {
      id: 'transport',
      title: 'Bring the patient to the Spital',
      check(ctx, state) {
        const fail = late(ctx) || (state.comfort <= 0 ? CRITICAL : null);
        const d = dist2d(ctx, SPITAL_BAY);
        return {
          done: !fail && state.atBay, fail, progress: clamp(state.comfort / AMBULANCE.comfort, 0, 1),
          text: msg('Patient {p} % · {d} to the Spital', 'Patient {p} % · {d} bis zum Spital', { p: patientPct(state), d: formatDistance(d) }),
          target: guide(BACK_ROUTE, state, 'backS', ctx, SPITAL_BAY),
          hint: state.rough > 0 ? 'Gently: the patient is being shaken' : blueHint(state)
        };
      }
    },
    {
      id: 'handover',
      title: 'Stop at the emergency entrance',
      check(ctx, state) {
        const fail = late(ctx) || (state.comfort <= 0 ? CRITICAL : null);
        const standing = state.atBay && Math.abs(ctx.speed) < AMBULANCE.stopSpeed;
        if (standing && !fail) state.handT += ctx.dt;
        const share = state.handT / AMBULANCE.handoverS, done = !fail && share >= 1;
        if (done) { state.delivered = true; state.loaded = false; }
        return {
          done, fail, progress: clamp(share, 0, 1),
          text: standing ? msg('Handing the patient over … {pct} %', 'Patient wird übergeben … {pct} %', { pct: pctText(share) }) : 'Stop before the emergency entrance',
          target: { x: SPITAL_BAY.x, z: SPITAL_BAY.z, r: SPITAL_BAY.r, style: 'pad' },
          hint: standing ? null : 'Stand still: the stretcher rolls out'
        };
      }
    }
  ],
  summary(state) {
    const A = AMBULANCE, lost = A.comfort - state.comfort, s = Math.round((lost * A.pointMs) / 1000);
    const lines = [lost < 0.5 ? msg('Patient handed over at {p} %: a ride as on rails', 'Patient mit {p} % übergeben: eine Fahrt wie auf Schienen', { p: patientPct(state) })
      : msg('Patient handed over at {p} % (+{s} s)', 'Patient mit {p} % übergeben (+{s} s)', { p: patientPct(state), s })];
    if (state.crashes) {
      lines.push(msg('{n} collision{pl} (+{s} s)', (q) => `${q.n} ${q.n === 1 ? 'Kollision' : 'Kollisionen'} (+${q.s} s)`, { n: state.crashes, pl: state.crashes === 1 ? '' : 's', s: (state.crashes * A.crashMs) / 1000 }));
    }
    return lines;
  }
};

export const AMBULANCE_MISSIONS = [AMBULANCE_MISSION];
