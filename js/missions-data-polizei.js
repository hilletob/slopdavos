import { msg } from './messages.js';
import { routeOf, projectRoute, routeAhead, trailAt, trailBend, trailLength } from './missions-data-wef.js';

// js/missions-data-polizei.js
// Two calls for the patrol of the Kantonspolizei in Davos (js/missions-data.js spreads POLIZEI_MISSIONS into MISSIONS;
// js/missions-polizei.js is the runtime). No three.js and no DOM in here: tests/missions-polizei.test.mjs plays them with bots.
//
//   polizei-verfolgung   somebody has driven off from a check in a stolen car and races round the town's one-way loop: the
//                        Talstrasse out to Davos Dorf, the Promenade back to Platz. Ramming endangers everyone and costs. Stay
//                        close and he gets nervous; colleagues lay spike strips over one half of the road, and he takes
//                        the free half unless the patrol car is there. With flat tyres he is slow enough to be passed; then
//                        it is braking in front of him, going to the side he picks, until both stand.
//   polizei-spuerhund    a snowy evening: Toni, 79, has not come home from his walk on the Hohe Promenade. With the tracking
//                        dog Ayla on the long leash along his trail: the leash neither taut nor slack, the dog's body read at
//                        every fork (nose down and tail up: his trail; head up: none), his footprints with the stick's dot
//                        beside them compared with the others. The cold and the falling snow set the time.
// The streets are OSM's centrelines, the walks too (Hohe Promenade w856257885 w26127407, Thomas-Mann-Weg w856257883 …, a path
// w410323947): the people, the car and what happens are made up.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const share = (t, fast, slow) => clamp((slow - t) / (slow - fast), 0, 1);
const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const mulberry = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// =========================================================================================================================
// The pursuit
export const LOOP_PTS = [
  -816.9, 665, -809.5, 666.9, -802.1, 664.8, -798.5, 662.5, -760.1, 586, -754.6, 578, -687.6, 498.5, -635, 420.3, -627.9, 413.5, -605.2, 396.1, -535, 333.9, -500.2, 308.3,
  -487.3, 293.4, -481.8, 283.7, -472.1, 259.5, -437.1, 150.4, -427.6, 128.6, -353.6, 10, -328.8, -22, -292.8, -62, -80.8, -287.2, -61.6, -300.6, -25.5, -323.1, 35.6, -354.5,
  72, -374.6, 275.5, -493.8, 314.4, -512.2, 434.4, -564.7, 448.9, -572.5, 464.7, -583.7, 474.5, -592.6, 494.2, -613, 524.3, -646.6, 539.7, -666.9, 555.5, -692.3, 583, -744.9,
  596.3, -777, 601.8, -796.1, 606.4, -817.9, 644.3, -1170.9, 647.9, -1204.5, 656.8, -1240.5, 671.5, -1274.3, 681.3, -1290.2, 781.7, -1413.6, 784.8, -1423.2, 784.9, -1430.5,
  782.6, -1440.2, 777.5, -1459, 771.3, -1467.9, 759.6, -1468.8, 751.9, -1472.7, 735.2, -1484.7, 728, -1487.4, 719.3, -1487.8, 709.9, -1484.6, 690, -1458.8, 628.6, -1368.8,
  608.4, -1325.1, 590.8, -1277.8, 578.6, -1217.6, 553.1, -1071.4, 544.3, -1029, 533.9, -985.5, 515.2, -915.3, 501.9, -871.9, 491, -831.8, 485.4, -818.5, 479.5, -807.9,
  471.1, -795.7, 459.8, -783, 312.5, -658.2, 304.1, -652.2, 290.1, -646.1, 280.4, -643.5, 269.4, -642.7, -60.6, -629.5, -70.9, -628.5, -93.1, -623.3, -105.3, -619.3,
  -122.3, -611.6, -144.2, -598.9, -158.8, -585.8, -180.4, -548.9, -186, -542, -192.2, -536.5, -274, -489.6, -289.3, -477.8, -370.5, -390.6, -390.9, -370.1, -471.9, -281.5,
  -480.1, -273.9, -494.9, -265.1, -518.8, -255.8, -525.7, -251.7, -537.9, -241.1, -545.5, -229.6, -560.4, -187.8, -573.9, -137.5, -619.3, 20.3, -627.8, 66.7, -648.5, 262.6,
  -652.2, 279.2, -656.3, 288.9, -658.8, 292.9, -665.9, 299.5, -733.1, 341.5, -739, 346.1, -748.3, 355.5, -756.5, 366.1, -775.4, 396.4, -867.1, 549.1, -891.1, 585.8,
  -910.6, 607.9, -939.7, 633.6, -934.7, 636.4, -926.3, 637.9, -884.4, 629.1, -874.9, 629, -867.6, 630.4, -859, 634.5, -826.9, 658.5
];
/** Twice round: whoever is not stopped on the first lap gets a second */
export const LOOP = routeOf([...LOOP_PTS, ...LOOP_PTS, -816.9, 665]);
export const LAP = trailLength(LOOP) / 2;
const _t = { x: 0, z: 0, dx: 0, dz: 1 };
export function onLoop(s, lat = 0) { trailAt(LOOP, s, _t); return { x: _t.x - _t.dz * lat, z: _t.z + _t.dx * lat, yaw: Math.atan2(_t.dx, _t.dz) }; }
const _p = { s: 0, d: 0 };
/** Where (x, z) is on the loop near arc length `from`: { s, lat } */
export function loopAt(x, z, from = 0) {
  projectRoute(LOOP, x, z, from, 60, 90, _p);
  if (_p.d > 45) projectRoute(LOOP, x, z, from, 500, 700, _p);
  trailAt(LOOP, _p.s, _t);
  return { s: _p.s, lat: (x - _t.x) * -_t.dz + (z - _t.z) * _t.dx, off: _p.d };
}
export const CHASE = {
  start: 60, lead: 42, half: 2.35, // (m either side of the axis he uses: the carriageways are 6.5 to 8 m wide)
  top: 18.5, flatTop: [18.5, 14, 10.2, 7.4], acc: 3.4, brake: 7.5, bend: 5.4, side: 3.1,
  long: 4.5, wide: 1.95, // (two cars: their length, their width together)
  lost: 250, lostS: 14, close: 34, // m behind him: too far, close enough to press him
  stopGap: 11, holdS: 1.3, jamS: 3.5, chainS: 7, most: 4, timeLimit: 420,
  strips: [820, 1720, 2560, 3480, 4420, 5300], stripWide: 0.2 // (m along the loop from the start; it covers one half as far as this over the axis)
};
export const CHASE_POINTS = { catch: 900, time: 900, timeFast: 110, timeSlow: 360, strip: 150, press: 5, pressMost: 500, ram: 80, crash: 50, crashMost: 8, clean: 250 };
export function createChase(seed = 3) {
  return {
    rnd: mulberry(seed), t: 0, on: false, s: CHASE.start + CHASE.lead, lat: 0, v: 9, vlat: 0, want: 0, nerve: 0, flats: 0, me: { s: CHASE.start, lat: 0, v: 0 }, seen: [], gap: CHASE.lead, chain: 0, mult: 1, best: 1, pressed: 0, pressPts: 0,
    points: 0, rams: 0, ramT: 0, crashes: 0, farT: 0, holdT: 0, slipT: 0, nextSlip: 12, strip: 0, strips: CHASE.strips.map((s, i) => ({ s: s + CHASE.start, side: i % 2 ? -1 : 1, state: 'to come' })), told: -1, caught: false, lost: false, helper: { s: CHASE.start - 40, lat: 0, v: 0, on: false }, dodge: 0, events: []
  };
}
/** The side of the road free at `s` for a car `half` wide: the lateral place nearest `like`, or null */
function freeLat(blocks, like, W) {
  let best = null, cost = 1e9;
  for (let l = -W; l <= W + 1e-6; l += 0.3) {
    let c = Math.abs(l - like) + Math.abs(l) * 0.12;
    for (const b of blocks) { const d = Math.abs(l - b.lat) - b.half; if (d < 0) { c = 1e9; break; } c += Math.max(0, 0.7 - d) * 1.2; }
    if (c < cost) { cost = c; best = l; }
  }
  return cost < 1e8 ? best : null;
}
/** A step of the pursuit. `inp`: { me: { s, lat, v, ok (on the loop) }, others: [{ s, lat, v, half }] (what else is on the road), blue, crash } */
export function stepChase(g, dt, inp, C = CHASE, P = CHASE_POINTS) {
  if (!g.on || g.caught || g.lost) return;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o }), breakChain = () => { g.chain = 0; g.mult = 1; };
  g.t += dt; g.ramT = Math.max(0, g.ramT - dt); g.slipT = Math.max(0, g.slipT - dt);
  const me = inp.me; g.me = me;
  g.gap = g.s - me.s;
  // how he feels: somebody with a siren in his mirror
  const near = g.gap > -8 && g.gap < C.close && me.ok && inp.blue;
  g.nerve = clamp(g.nerve + (near ? 5.5 : g.gap > 70 ? -4 : -1) * dt, 0, 100);
  if (near) { g.chain += dt; g.pressed += dt; const was = g.mult; g.mult = Math.min(C.most, 1 + Math.floor(g.chain / C.chainS)); g.best = Math.max(g.best, g.mult); const n = Math.min(P.pressMost - g.pressPts, P.press * g.mult * dt); g.pressPts += n; g.points += n; if (g.mult > was) ev('press', { mult: g.mult }); }
  else if (g.gap > C.close + 14) { if (g.mult > 1) ev('loose'); breakChain(); }
  if (inp.crash) { if (++g.crashes <= P.crashMost) g.points -= P.crash; breakChain(); ev('crash'); }
  if (g.gap > C.lost || !me.ok && g.gap > 90) { g.farT += dt; if (g.farT > C.lostS) { g.lost = true; ev('lost'); return; } } else g.farT = Math.max(0, g.farT - dt * 2);
  // what he sees of the patrol car is a moment old: the more nervous, the older
  const lag = 0.26 + 0.5 * (g.nerve / 100);
  g.seen.push({ t: g.t, s: me.s, lat: me.lat, v: me.v });
  while (g.seen.length > 2 && g.seen[1].t < g.t - lag) g.seen.shift();
  const seen = g.seen[0], ds = me.s - g.s; // (how far off he judges well; to which side it goes, late)
  // --- the strips: announced, laid, taken or missed
  const S = g.strips[g.strip];
  if (S && S.state === 'to come' && S.s - g.s < 260) { S.state = 'laid'; ev('strip', { side: S.side, at: S.s }); }
  if (S && S.state === 'laid' && g.s >= S.s) {
    const hit = g.lat * S.side > -C.stripWide;
    S.state = hit ? 'hit' : 'missed'; g.strip++;
    if (hit) { g.flats = Math.min(3, g.flats + 1); g.points += P.strip; g.nerve = Math.min(100, g.nerve + 15); ev('flat', { n: g.flats, pts: P.strip }); } else ev('missed');
  }
  // --- what is in his way ahead
  // (with nobody in his mirror he takes it easier: whoever has touched a wall can close up again)
  const top = C.flatTop[g.flats] * (1 - 0.5 * clamp((g.gap - 60) / 85, 0, 1)), blocks = [], look = Math.max(12, g.v * 1.7);
  let want = top;
  const bend = Math.max(trailBend(LOOP, g.s + g.v * 0.55, 16), trailBend(LOOP, g.s + g.v * 1.1, 20));
  if (bend > 2e-3) want = Math.min(want, Math.sqrt((C.bend * (1 - 0.12 * g.flats)) / bend));
  for (const o of inp.others) { const d = o.s - g.s; if (d > -C.long && d < look + 14 && Math.abs(o.lat) < 6) blocks.push({ lat: o.lat, half: 0.98 + (o.half ?? 0.95), d, v: o.v }); }
  if (S && S.state === 'laid' && S.s - g.s < 34) blocks.push({ lat: S.side * (C.half + C.stripWide) / 2 + S.side * 0.3, half: (C.half - C.stripWide) / 2 + 0.55, d: S.s - g.s, v: 0, strip: true });
  const spikes = S && S.state === 'laid' && S.s - g.s < 34; // (before the spikes the patrol car close behind him in the free half is in his way as well)
  if (ds > (spikes ? -10.5 : -5.5) && ds < look) blocks.push({ lat: seen.lat, half: C.wide, d: ds, v: seen.v, me: true });
  blocks.sort((a, b) => a.d - b.d);
  const line = clamp(g.dodge, -C.half, C.half);
  let lat = freeLat(blocks, line, C.half), first = null;
  if (lat === null) { // (no way through past all of it: the strip rather than a car, then behind the first)
    lat = freeLat(blocks.filter((b) => !b.strip), line, C.half);
    first = blocks.find((b) => !b.strip && Math.abs(b.lat - g.lat) < b.half) || null;
    if (lat === null) { lat = freeLat(blocks.filter((b) => !b.strip && b.d < 7), g.lat, C.half) ?? g.lat; first = blocks.find((b) => !b.strip && b.d > 0) || first; }
  } else first = blocks.find((b) => !b.strip && b.d > 0 && b.d < 9 + g.v * 0.5 && Math.abs(b.lat - g.lat) < b.half - 0.1) || null;
  if (first) { const room = Math.max(0, first.d - C.long - 1.3); want = Math.min(want, Math.max(0, first.v) + Math.sqrt(2 * 5.5 * room)); if (room < 0.4) want = Math.min(want, Math.max(0, first.v)); }
  // he blocks whoever draws up behind him, and lets nobody look for long
  if (ds < -5 && ds > -17 && seen.v > g.v - 1 && g.nerve < 92) g.dodge += (clamp(seen.lat * 0.75, -1.5, 1.5) - g.dodge) * Math.min(1, dt * (1.5 - g.nerve * 0.009)); else g.dodge += (Math.sin(g.s * 0.021) * 0.5 - g.dodge) * Math.min(1, dt);
  // nerves: a bend taken too fast, a wheel over the kerb
  g.nextSlip -= dt * (g.nerve > 45 ? 1 : 0);
  if (g.nextSlip <= 0 && g.v > 8) { g.nextSlip = 9 + 9 * g.rnd(); g.slipT = 1.5; ev('slip'); }
  if (g.slipT > 0) want = Math.min(want, top * 0.5);
  g.want = want;
  g.v += clamp(want - g.v, -C.brake * dt, C.acc * (1 - 0.18 * g.flats) * dt); g.v = Math.max(0, g.v);
  const move = clamp((lat - g.lat) * 2.6, -1, 1) * Math.min(C.side, g.v * 0.34);
  g.vlat += clamp(move - g.vlat, -14 * dt, 14 * dt);
  let next = g.lat + g.vlat * dt;
  // beside the patrol car there is no room for him
  const along = me.s - g.s;
  if (Math.abs(along) < C.long && Math.abs(next - me.lat) < C.wide) { const s = Math.sign(g.lat - me.lat) || 1; next = clamp(me.lat + s * C.wide, -C.half - 0.25, C.half + 0.25); if (Math.abs(next - me.lat) < C.wide - 0.3) g.v = Math.min(g.v, along > 0 ? Math.max(0, me.v) : g.v); }
  g.lat = clamp(next, -C.half - 0.25, C.half + 0.25);
  g.s += g.v * dt;
  // a ram: into him with much more speed than he has
  if (g.ramT <= 0 && Math.abs(along) < C.long + 0.8 && Math.abs(me.lat - g.lat) < C.wide + 0.2 && along < 0 && me.v - g.v > 3.2) { g.ramT = 2.5; g.rams++; g.points -= P.ram; breakChain(); ev('ram'); }
  // --- the colleagues behind: they join, and close up when he slows
  const H = g.helper;
  if (!H.on && g.t > 26) { H.on = true; H.s = Math.min(me.s, g.s) - 75; H.v = 12; ev('helper'); }
  if (H.on) { const back = Math.min(me.s < g.s ? me.s - 7 : g.s - 6.4, g.s - 6.4), room = back - H.s, w = clamp(room * 0.8 + g.v * 0.9, 0, 30); H.v += clamp(w - H.v, -8 * dt, 6 * dt); H.s = Math.min(back, H.s + H.v * dt); H.lat += clamp((g.v < 3 ? g.lat : 0.6) - H.lat, -1.5 * dt, 1.5 * dt); }
  // --- stopped: the patrol car before him, both all but standing
  const boxed = along > 1.5 && along < C.stopGap && Math.abs(me.lat - g.lat) < 3 && me.v < 2.2 && g.v < 1.3;
  g.holdT = boxed ? g.holdT + dt : Math.max(0, g.holdT - dt);
  g.jamT = g.v < 3.2 && Math.abs(along) < 9 && me.v < 5 && g.t > 20 ? (g.jamT || 0) + dt : Math.max(0, (g.jamT || 0) - 2 * dt); // (hemmed in between the patrol car and somebody who has pulled over: it is over as well)
  if (g.holdT > C.holdS || g.jamT > C.jamS) { g.caught = true; g.points += P.catch + Math.round(P.time * share(g.t, P.timeFast, P.timeSlow)) + (g.rams + g.crashes ? 0 : P.clean); ev('caught', { clean: !(g.rams + g.crashes) }); }
}
/** The marker on him only while he is far ahead */
const farAhead = (st) => (st.game.gap > 65 && st.at ? { x: st.at.x, z: st.at.z } : null);
export const chaseScore = (st) => Math.max(0, Math.round(st.game.points));
/** What to do now */
export function chaseHint(g, C = CHASE) {
  const S = g.strips[g.strip];
  if (g.farT > 1) return 'You are losing him: faster!';
  if (S?.state === 'laid' && S.s - g.s < 170) return S.side > 0 ? 'Spikes on the right half: keep the left half shut!' : 'Spikes on the left half: keep the right half shut!';
  if (g.me.s > g.s + 2 && g.me.s < g.s + 26) return 'In front of him: go to the side he picks, and brake';
  if (g.flats >= 2) return 'His tyres are flat: get past him now';
  if (g.gap > C.close) return 'Close up: under 34 m he gets nervous';
  return null;
}
const LIMIT = 11 * 60000;
export const VERFOLGUNG_MISSION = {
  id: 'polizei-verfolgung',
  title: 'Police: the car that did not stop',
  intro: 'Control centre: a car reported stolen has driven off from a check in Davos Platz and is racing along the Tanzbühlstrasse to the Talstrasse. You are right behind it. Blue light and siren (K) clear the way. No ramming: that endangers everyone and costs points. Stay within 34 m and the driver gets nervous. Your colleagues lay spike strips over one half of the road; he takes the free half, unless you are already there, beside or just behind him. With flat tyres he gets slow: overtake, go to the side he picks and brake him down until you both stand.',
  mode: 'car', season: 'summer', time: 'twilight',
  features: ['workVehicle', 'pursuit'], vehicle: 'patrol', tough: 0.14, // (a wall or a car now and then does not end it: js/gta-damage.js)
  props: [],
  scoreMode: true, scoreUnit: 'pts',
  medals: { gold: 2300, silver: 1600, bronze: 900 },
  timeLimitMs: LIMIT, colour: '#2563eb', icon: 'pursuit',
  finish: 'Stopped, and nobody hurt. The car goes back to its owner, the driver along to the post, and the Talstrasse sounds like the Talstrasse again.',
  start: (() => { const p = onLoop(CHASE.start, 0); return { x: p.x, z: p.z, heading: p.yaw }; })(),
  createState() { return { game: createChase(), blue: true, crashes: 0, ride: { has: false, vx: 0, vz: 0, cool: 0 }, points: 0 }; },
  score: chaseScore,
  objectives: [
    {
      id: 'chase', title: 'Stay on him',
      check(ctx, st) {
        const g = st.game, fail = g.lost ? 'He has got away. The control centre sends his description to all the patrols.' : g.t > CHASE.timeLimit ? 'Broken off: too long, too dangerous for the town.' : null;
        return { done: !fail && g.flats >= 2 || g.caught, fail, progress: g.flats / 2, text: msg('{d} m behind him · {n} of 2 tyres flat', '{d} m hinter ihm · {n} von 2 Reifen platt', { d: Math.max(0, Math.round(g.gap)), n: Math.min(2, g.flats) }), target: farAhead(st), hint: st.blue ? chaseHint(g) : 'Turn on the blue lights [K]' };
      }
    },
    {
      id: 'stop', title: 'Brake him down to a stop',
      check(ctx, st) {
        const g = st.game, fail = g.lost ? 'He has got away. The control centre sends his description to all the patrols.' : g.t > CHASE.timeLimit ? 'Broken off: too long, too dangerous for the town.' : null;
        return { done: g.caught, fail, progress: clamp(1 - g.v / CHASE.top, 0, 1), text: msg('He drives {v} km/h', 'Er fährt noch {v} km/h', { v: Math.round(g.v * 3.6) }), target: farAhead(st), hint: st.blue ? chaseHint(g) : 'Turn on the blue lights [K]' };
      }
    },
    {
      id: 'arrest', title: 'Secure the driver',
      check(ctx, st) { st.arrestT = (st.arrestT || 0) + ctx.dt; return { done: st.arrestT > 5.2, progress: clamp(st.arrestT / 5.2, 0, 1), text: 'Engine off, hands where we can see them', target: null, hint: null }; }
    }
  ],
  summary(st) {
    const g = st.game;
    return [
      msg('Stopped after {t} s, {n} tyres flat', 'Gestoppt nach {t} s, {n} Reifen platt', { t: Math.round(g.t), n: g.flats }),
      msg('{p} s in his mirror, best x{m}', '{p} s in seinem Rückspiegel, beste Serie x{m}', { p: Math.round(g.pressed), m: g.best }),
      g.rams + g.crashes ? msg('{r} rams, {c} collisions', (q) => `${q.r}-mal gerammt, ${q.c} ${q.c === 1 ? 'Kollision' : 'Kollisionen'}`, { r: g.rams, c: g.crashes }) : 'Nobody touched: a clean stop'
    ];
  }
};
export const chaseAhead = (s, d) => routeAhead(LOOP, s, d);

// =========================================================================================================================
// The tracking dog
/** The way he took, node to node; at each node its arms: the first metres of every way that goes on there */
export const LEGS = [
  [123, -1010.3, 119.4, -998.8, 115.5, -992.8, 110.9, -988.5, 105.6, -985.3, 88.8, -980.9, 83.3, -975.9, 68.1, -967.1, 55.5, -958.7, 54.1, -956.8],
  [54.1, -956.8, 54.5, -953.3, 45.8, -944.8, 40.7, -937.7, 22.1, -908.3, 4.8, -893.3, -10, -882.3, -17.7, -873.7, -22, -850.1, -36.6, -833, -52.6, -824.6],
  [-52.6, -824.6, -39.9, -840.8, -35.7, -853.8, -33.2, -881.5, -30.9, -888.2, -25.3, -897.8, -23.1, -903.7],
  [-23.1, -903.7, -20.9, -909.1, -15.4, -913.9, -10.7, -926.2, -9.9, -934.4, -7.4, -943, -1.9, -952.6, 2.1, -959.7],
  [2.1, -959.7, 5.3, -980.3, 10.6, -999, 21.9, -1017.4, 41.9, -1034.7, 43.4, -1037.6, 50.7, -1044.6, 51.1, -1053.4, 50.1, -1058.1, 46.3, -1060.9, 41.8, -1062.7, 36.1, -1061.4, 16.8, -1054.3],
  [16.8, -1054.3, -26.2, -1048, -41.6, -1048.2, -56.1, -1046.5, -66.8, -1043.2, -87.6, -1030.4, -105.4, -1023.4, -113, -1016]
].map((p) => routeOf(p));
/** kind of the prints on an arm: his (`toni`), or somebody else's: boots without a stick, two poles, a stick but another sole,
 *  none at all; `pull`: what the dog makes of it: 0 nothing, 1 his trail, 'lure' something that smells better */
export const FORKS = [
  { arms: [{ to: [54.5, -953.3, 45.8, -944.8, 40.7, -937.7, 22.1, -908.3], right: true, prints: 'toni' }, { to: [68.2, -962.2, 93.8, -971.1, 117.1, -976.1], prints: 'boots', pull: 0 }] },
  { arms: [{ to: [-61.4, -821.5, -66.5, -817, -106.1, -785.6], prints: 'poles', pull: 0 }, { to: [-39.9, -840.8, -35.7, -853.8, -33.2, -881.5], right: true, prints: 'toni' }] },
  { arms: [{ to: [-45.4, -891.4, -91.6, -869.1], prints: 'round', pull: 0.35 }, { to: [-20.9, -909.1, -15.4, -913.9, -10.7, -926.2, -9.9, -934.4], right: true, prints: 'toni' }, { to: [-14.3, -907, -3, -912.9, 5.2, -918, 30, -935.9], prints: 'boots', pull: 'lure' }] },
  { arms: [{ to: [-0.9, -958.8, -29.5, -944, -32.8, -948.7], prints: 'none', pull: 'lure' }, { to: [5.3, -980.3, 10.6, -999, 21.9, -1017.4], right: true, prints: 'toni' }] },
  { arms: [{ to: [5.6, -1060.9, 3.5, -1071.8, 12.8, -1084.9, 29.1, -1090.4], prints: 'poles', pull: 0.35 }, { to: [-26.2, -1048, -41.6, -1048.2], right: true, prints: 'toni' }, { to: [0.9, -1036.5, -19.7, -1025.8], prints: 'round', pull: 0 }] }
].map((f) => ({ arms: f.arms.map((a) => ({ pull: 1, ...a })) }));
FORKS.forEach((f, i) => { const L = LEGS[i], n = L.xs.length - 1; f.x = L.xs[n]; f.z = L.zs[n]; for (const a of f.arms) { a.way = routeOf([f.x, f.z, ...a.to]); a.len = trailLength(a.way); } });
export const DOG_START = (() => { const p = trailAt(LEGS[0], 0, { x: 0, z: 0, dx: 0, dz: 1 }); return { x: p.x, z: p.z, heading: Math.atan2(p.dx, p.dz) }; })();
/** Where he sits: off the path, under the trees */
export const TONI = { x: -118.4, z: -1013.2, yaw: 0.9 };
export const TRACK = {
  top: 3.9, trot: 3.2, taut: 8.2, good: [2.6, 7.2], close: 1.6, // m of leash between the two
  castS: 1.7, armR: 5.2, commit: 6.4, lose: 10,
  lureS: 1.7, lureAway: 6, lureLost: 4.5, chainS: 9, most: 4,
  cold: 0.2, blanketS: 1.6, findR: 2.7,
  lures: [{ leg: 0, s: 46, what: 'cat' }, { leg: 1, s: 88, what: 'sausage' }, { leg: 2, s: 48, what: 'deer' }, { leg: 4, s: 74, what: 'squirrel' }, { leg: 5, s: 40, what: 'deer' }],
  asks: [{ leg: 1, s: 118, who: 'a' }, { leg: 4, s: 104, who: 'b' }], askR: 2.6, askS: 2.2
};
export const TRACK_POINTS = { find: 700, warm: 6, fork: 110, forkLate: 35, wrong: 40, lure: 45, false: 15, lead: 0.7, ask: 30 }; // (lead: a metre with the leash as it should be)
const _l = { x: 0, z: 0, dx: 0, dz: 1 };
export function createTrack(seed = 5) {
  const a = DOG_START;
  return {
    rnd: mulberry(seed), t: 0, on: false, leg: 0, s: 5, mode: 'trail', x: a.x + Math.sin(a.heading) * 5, z: a.z + Math.cos(a.heading) * 5, yaw: a.heading, v: 0, nose: 1, tail: 0.5, ears: 0, pull: 0, leash: 5, arm: -1, seen: [], cast: 0, castT: 0, armS: 0, tried: 0, lure: null, lures: 0, lureN: 0, falseT: 0,
    chain: 0, mult: 1, best: 1, points: 0, warm: 100, right: 0, wrong: 0, asked: [false, false], askT: 0, found: false, blanket: 0, done: false, events: []
  };
}
/** The dog's place on the trail as a point */
const place = (g, way, s) => { trailAt(way, s, _l); return _l; };
/** A step of the search. `inp`: { x, z (the handler), go (pressed: "Such!"), hold (E held) } */
export function stepTrack(g, dt, inp, C = TRACK, P = TRACK_POINTS) {
  if (!g.on || g.done) return;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o }), slack = () => { if (g.mult > 1) ev('chain'); g.chain = 0; g.mult = 1; };
  g.t += dt; g.falseT = Math.max(0, g.falseT - dt);
  if (!g.found) g.warm = Math.max(0, g.warm - C.cold * dt);
  const L = g.leash = Math.hypot(inp.x - g.x, inp.z - g.z), way = LEGS[g.leg], end = trailLength(way), fork = FORKS[g.leg];
  const to = (x, z, most) => { // (the dog trots to a point; the leash holds it)
    const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), ahead = L > C.taut && dx * (g.x - inp.x) + dz * (g.z - inp.z) > 0;
    const want = ahead ? 0 : Math.min(most, d * 4); g.v += clamp(want - g.v, -14 * dt, 7 * dt);
    if (d > 0.02) { const go = Math.min(d, g.v * dt); g.x += (dx / d) * go; g.z += (dz / d) * go; if (g.v > 0.2) g.yaw += wrap(Math.atan2(dx, dz) - g.yaw) * Math.min(1, dt * 9); }
    return d;
  };
  const mood = (nose, tail, pull, ears = 0) => { const k = Math.min(1, dt * 5); g.nose += (nose - g.nose) * k; g.tail += (tail - g.tail) * k; g.pull += (pull - g.pull) * k; g.ears += (ears - g.ears) * k; };
  if (inp.go && !g.lure && g.falseT <= 0 && g.mode === 'trail') { g.falseT = 1.2; g.points -= P.false; slack(); ev('false'); }
  // --- somebody to ask
  const A = C.asks.findIndex((a, i) => !g.asked[i] && a.leg === g.leg && (() => { const p = trailAt(LEGS[a.leg], a.s, { x: 0, z: 0, dx: 0, dz: 1 }); return Math.hypot(p.x - inp.x, p.z - inp.z) < C.askR + 1.2; })());
  g.askAt = A;
  if (A >= 0 && inp.hold) { if ((g.askT += dt) > C.askS) { g.asked[A] = true; g.askT = 0; g.points += P.ask; ev('answer', { who: C.asks[A].who, pts: P.ask }); } } else g.askT = Math.max(0, g.askT - dt * 2);
  // --- something more interesting than an old man's trail
  const U = C.lures[g.lureN];
  if (!g.lure && U && g.mode === 'trail' && g.leg === U.leg && g.s > U.s) { g.lureN++; const side = g.rnd() < 0.5 ? -1 : 1; trailAt(way, g.s + 3, _l); g.lure = { what: U.what, t: 0, gone: 0, x: _l.x - _l.dz * side * C.lureAway, z: _l.z + _l.dx * side * C.lureAway }; ev('lure', { what: U.what }); }
  if (g.lure) {
    const u = g.lure; u.t += dt;
    if (u.gone > 0) { u.gone -= dt; to(u.x, u.z, 3.4); mood(0.15, 0.95, 0.9, 1); if (u.gone <= 0) { g.lure = null; ev('back'); } return; }
    if (inp.go) { g.lure = null; g.lures++; const n = P.lure * g.mult; g.points += n; ev('focus', { pts: n }); } else if (u.t > C.lureS) { u.gone = C.lureLost; slack(); ev('off'); }
    mood(0.1, 0.9, 0.3, 1); g.v = Math.max(0, g.v - 12 * dt); g.yaw += wrap(Math.atan2(u.x - g.x, u.z - g.z) - g.yaw) * Math.min(1, dt * 7);
    return;
  }
  // --- on the trail: it goes as fast as the leash lets it, and the trail reads best with the leash hanging a little
  if (g.mode === 'trail') {
    const p = place(g, way, g.s), off = Math.hypot(p.x - g.x, p.z - g.z), good = L >= C.good[0] && L <= C.good[1];
    if (L > C.taut) { g.v = Math.max(0, g.v - 16 * dt); mood(0.8, 0.5, 1); if (!g.tautT) ev('taut'); g.tautT = 1; } else {
      if (L < C.taut - 1) g.tautT = 0;
      const most = L < C.close ? 1.7 : L < C.good[0] ? 2.7 : g.leg > 1 ? C.trot : C.top;
      g.v += clamp(most - g.v, -10 * dt, 4 * dt); g.s = Math.min(end, g.s + g.v * dt * (off > 1.5 ? 0.4 : 1));
      mood(1, 0.72, 0.45 + 0.4 * clamp((L - 4) / 4, 0, 1));
    }
    const q = place(g, way, g.s), sway = Math.sin(g.s * 1.1) * 0.35, x = q.x - q.dz * sway, z = q.z + q.dx * sway, dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), go = Math.min(d, Math.max(g.v, 2.5) * dt * 1.3);
    if (d > 1e-3) { g.x += (dx / d) * go; g.z += (dz / d) * go; if (g.v > 0.3) g.yaw += wrap(Math.atan2(q.dx, q.dz) + Math.cos(g.s * 1.1) * 0.3 - g.yaw) * Math.min(1, dt * 7); }
    if (good && g.v > 1) { g.chain += dt; const was = g.mult; g.mult = Math.min(C.most, 1 + Math.floor(g.chain / C.chainS)); g.best = Math.max(g.best, g.mult); g.points += P.lead * g.mult * g.v * dt; if (g.mult > was) ev('lead', { mult: g.mult }); } else if (L > C.taut + 0.8 || L < C.close) slack();
    if (g.s >= end - 0.4) {
      if (!fork) { g.mode = 'found'; g.found = true; ev('found'); return; }
      g.mode = 'fork'; g.seen = fork.arms.map(() => false); g.shut = fork.arms.map(() => false); g.cast = 0; g.castT = 0; g.tried = 0; g.arm = -1; ev('fork', { n: g.leg });
    }
    return;
  }
  // --- at a fork: it casts into one arm after the other, and says with its whole body what it finds there
  if (g.mode === 'fork') {
    const i = g.cast, a = fork.arms[i], q = place(g, a.way, C.armR), d = g.home ? to(fork.x, fork.z, 3) : to(q.x, q.z, 3);
    g.arm = -1;
    if (g.home) { mood(0.5, 0.35, 0.1); if (d < 0.6) { g.home = false; do g.cast = (g.cast + 1) % fork.arms.length; while (g.shut[g.cast]); } }
    else if (d < 0.5) {
      const w = a.pull === 1 ? 1 : a.pull; g.castT += dt;
      if (w === 'lure') mood(0.12, 1, 0.7, 1); else if (w >= 1) mood(1, 0.92, 1, 0); else if (w > 0) mood(0.75 - 0.5 * Math.max(0, Math.sin(g.t * 3)), 0.45, 0.25, 0.2); else mood(0.12, 0.15, 0, 0);
      g.yaw += wrap(Math.atan2(q.dx, q.dz) - g.yaw) * Math.min(1, dt * 6);
      if (g.castT > C.castS) { g.castT = 0; g.seen[i] = true; g.home = true; }
    } else mood(0.6, 0.4, 0.2);
    // the handler's choice: the arm he walks into
    let best = -1, bs = C.commit;
    fork.arms.forEach((b, k) => { if (g.shut[k]) return; const r = projectRoute(b.way, inp.x, inp.z, 0, 0, 1e9); if (r.d < 3.2 && r.s > bs) { bs = r.s; best = k; } });
    if (best >= 0) {
      const b = fork.arms[best]; g.home = false; g.castT = 0;
      if (b.right) { const pts = g.tried ? P.forkLate : P.fork * (g.mult > 1 ? 1 : 1); g.points += pts; g.right += g.tried ? 0 : 1; ev('right', { pts, first: !g.tried }); g.leg++; g.mode = 'trail'; const r = projectRoute(LEGS[g.leg], g.x, g.z, 0, 0, 20); g.s = Math.max(1, r.s); }
      else { g.arm = best; g.mode = 'false'; g.armS = projectRoute(b.way, g.x, g.z, 0, 0, 20).s; ev('into', { arm: best }); }
    }
    return;
  }
  // --- in a wrong arm: a few metres it still tries, then there is nothing
  if (g.mode === 'false') {
    const b = fork.arms[g.arm];
    if (g.armS < C.lose) { g.armS += 2.6 * dt; const q = place(g, b.way, g.armS); to(q.x, q.z, 3); const f = 1 - g.armS / C.lose; mood(0.3 + 0.4 * f, 0.2 + 0.3 * f, 0.1); if (g.armS >= C.lose) { g.wrong++; g.tried++; g.points -= P.wrong; g.shut[g.arm] = true; slack(); ev('nothing'); } } else {
      mood(0.08, 0.05, 0); to(fork.x, fork.z, 2.6);
      if (Math.hypot(inp.x - fork.x, inp.z - fork.z) < 4.6) { g.mode = 'fork'; g.arm = -1; g.cast = g.shut.findIndex((s) => !s); g.castT = 0; g.home = false; }
    }
    return;
  }
  // --- there he is: the dog lies down beside him; the blanket round his shoulders
  const d = to(TONI.x + 1.1, TONI.z + 0.4, 2.6); mood(d < 0.6 ? 0.45 : 0.9, 0.95, 0, 0); g.down = d < 0.5;
  if (dist2d(inp, TONI) < C.findR && inp.hold) { if ((g.blanket += dt) >= C.blanketS) { g.done = true; g.points += P.find + Math.round(g.warm * P.warm); ev('done'); } } else g.blanket = Math.max(0, g.blanket - dt);
}
export const trackScore = (st) => Math.max(0, Math.round(st.game.points));
export const PRINT_NAMES = { toni: 'Zigzag sole, a stick on the right', boots: 'Zigzag sole, no stick', poles: 'Zigzag sole, two poles', round: 'A stick, but a studded sole', none: 'No footprints, only a deer\'s' };
/** What somebody on the way has seen */
export const answerText = (who) => (who === 'a' ? '"An old man with a stick? Yes, a good half hour ago. He went up into the forest, not along the Promenade."' : '"Somebody with two poles went up to the right, but he was young and fast. Your man? No. Try straight on."');
export function trackHint(g, C = TRACK) {
  if (g.lure) return g.lure.gone > 0 ? 'She is after something else …' : 'She is distracted: "Such!" [Space]';
  if (g.askAt >= 0) return msg('Ask: hold (E)', 'Fragen: (E) halten');
  if (g.mode === 'fork') return g.seen.every(Boolean) ? 'Read the dog and the prints, then walk into the right way' : 'Let her cast about: nose down and tail up is his trail';
  if (g.mode === 'false') return g.shut[g.arm] ? 'No trail here: back to the fork' : null;
  if (g.found) return msg('Hold (E): the blanket round his shoulders', '(E) halten: die Decke um seine Schultern');
  if (g.leash > C.taut) return 'The leash is taut: keep up with her';
  if (g.leash < C.good[0]) return 'Too close: give her leash';
  return null;
}
export const SPUERHUND_MISSION = {
  id: 'polizei-spuerhund',
  title: 'Police: Ayla looks for Toni',
  intro: 'A snowy evening above Davos Platz. Toni, 79, has not come home from his walk on the Hohe Promenade, and it is getting cold. You lead Ayla, the tracking dog of the Kantonspolizei, on the long leash; she has smelled his cap. Keep the leash neither taut nor slack, and she follows him by herself. At a fork she casts into every way: nose down, tail up and pulling is his trail; head up is nothing, or something tastier. Compare the footprints: Toni\'s boots have a zigzag sole, and his stick leaves a dot on the right. Walk into the way you believe in. When something distracts her, bring her back with "Such!" (Space). People on the way may have seen him: ask them (E).',
  mode: 'person', season: 'winter', time: 'twilight', weather: 'snow',
  features: ['trackingDog'], props: [],
  scoreMode: true, scoreUnit: 'pts',
  medals: { gold: 3000, silver: 2350, bronze: 1400 },
  timeLimitMs: LIMIT, colour: '#1d4ed8', icon: 'dog',
  finish: 'Toni is cold, but well. He strokes Ayla, says he only wanted to see the lights, and asks whether she likes cheese. She does.',
  start: { x: DOG_START.x, z: DOG_START.z, heading: DOG_START.heading },
  createState() { return { game: createTrack(), points: 0 }; },
  score: trackScore,
  objectives: [
    {
      id: 'track', title: 'Follow Ayla on the trail',
      check(ctx, st) {
        const g = st.game, fail = g.warm <= 0 ? 'It took too long: a second team has found him from above, chilled through.' : ctx.t > LIMIT ? 'Too late: the search goes on with more people.' : null;
        return { done: !fail && g.found, fail, progress: clamp((g.leg + (g.mode === 'trail' ? g.s / trailLength(LEGS[g.leg]) : 1)) / LEGS.length, 0, 1), text: msg('Fork {n} of {m} · warmth {w} %', 'Abzweigung {n} von {m} · Wärme {w} %', { n: Math.min(FORKS.length, g.leg + (g.mode === 'trail' ? 0 : 1)), m: FORKS.length, w: Math.round(g.warm) }), target: null, hint: trackHint(g) };
      }
    },
    {
      id: 'warm', title: 'Look after Toni',
      check(ctx, st) { const g = st.game; return { done: g.done, progress: clamp(g.blanket / TRACK.blanketS, 0, 1), text: 'He sits under the trees beside the path', target: null, hint: trackHint(g) }; }
    }
  ],
  summary(st) {
    const g = st.game;
    return [
      msg('Found after {t} s, warmth {w} %', 'Gefunden nach {t} s, Wärme {w} %', { t: Math.round(g.t), w: Math.round(g.warm) }),
      msg('{n} of {m} forks right at once', '{n} von {m} Abzweigungen auf Anhieb richtig', { n: g.right, m: FORKS.length }),
      msg('{n} distractions called off, best x{b}', '{n}-mal zurückgeholt, beste Serie x{b}', { n: g.lures, b: g.best })
    ];
  }
};

export const POLIZEI_MISSIONS = [VERFOLGUNG_MISSION, SPUERHUND_MISSION];
