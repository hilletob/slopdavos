import { msg } from './messages.js';
import { clamp, dist2d, driveOf, driveState, fmtM as fmt, share, pct } from './missions-data-blaulicht.js';
export { stepKnock } from './missions-data-blaulicht.js';

// js/missions-data-feuerwehr.js
// The fire brigade's call (js/missions-data.js spreads FEUERWEHR_MISSIONS into MISSIONS; js/missions-feuerwehr.js is the
// runtime: the engine, the flames, the hose, the people). No three.js and no DOM in here: tests/missions-feuerwehr.test.mjs
// plays it with bots.
//
//   feuerwehr-heustock   118 has a call: hay that was brought in too damp has heated up and caught fire in a barn at the
//                        Clavadelerstrasse. The engine leaves the depot in Platz (Promenade 18a, the official register of
//                        addresses; OSM's "Stützpunkt Feuerwehr Davos"), its red doors on the Promenade: down it (one-way
//                        that way), over the Landwasserstrasse into the Clavadelerstrasse, 1.5 km with blue light and siren.
//                        Then on foot with the nozzle. The flames climb and spread from board to board; what is wet does
//                        not catch. The engine's tank lasts for half a minute of spraying, the hydrant up
//                        the road gives water without end and a longer throw. The farmer is still in the stable with a
//                        calf: the south door has to be cool enough to fetch them. When the flames are out, the
//                        embers that glow on behind the boards are soaked.
// The barn stands there (js/crestannes-data.js has its survey: the stone foot, the boards, the roof); that it burns is
// made up, and so is where exactly the hydrant stands.

// --- The places ------------------------------------------------------------------------------------------------------------
/** Before the middle one of the depot's three doors, the nose to the Promenade */
export const DEPOT = { x: -870.2, z: 561.7, heading: Math.atan2(-0.857, -0.515) };
export const ROUTE_PTS = [
  -870.2, 561.7, -875.6, 562.6, -882.7, 573.9, -891.1, 585.8, -910.6, 607.9, -1043.9, 726.8, -1067.3, 750.3, -1082, 768, -1112.2, 827.8, -1141, 879.1, -1155.7, 901,
  -1244.7, 1019.5, -1251.7, 1032.7, -1255.4, 1045.6, -1256.1, 1060.8, -1255.1, 1068.1, -1240.1, 1126.2, -1226.9, 1171.3, -1210.3, 1238.2, -1209.6, 1256.1,
  -1212.6, 1276.8, -1217.4, 1291.4, -1222.5, 1302.2, -1230, 1313.6, -1243, 1327.4, -1266.3, 1343.1, -1317.5, 1367.1, -1245, 1513.1, -1135.2, 1694.3,
  -1125.6, 1717.2, -1118.6, 1738.3, -1112.4, 1768
];
/** Where the engine stops: on the Clavadelerstrasse, a length past the barn's gable, clear of the flames */
export const STOP = { x: -1113, z: 1768, r: 8 };
export const HYDRANT = { x: -1115, z: 1735.5 };

/** The road is closed while the hoses lie on it: cones across it at either end, the traffic waits before them */
export const CLOSED = { x: -1114, z: 1757, near: 46, far: 66, cones: [{ x: -1125.3, z: 1716.5, a: 0.37 }, { x: -1103.6, z: 1798.6, a: 0.26 }] };

// The barn: its four corners (north-west, south-west, south-east, north-east), the ground, the boards' foot, eaves, ridge
// (as it stands with its roof taken down to the measured height, js/house-heights.js; the test holds the two together)
export const BARN = {
  nw: [-1108.23, 1744.16], sw: [-1109.06, 1752.93], se: [-1093.74, 1754.38], ne: [-1092.91, 1745.61],
  ground: -31.6, boards: -28.95, eaves: -26.7, ridge: -24.4, over: 0.75
};
const along = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return { o: a, L, ux: dx / L, uz: dz / L }; };
/** The burning faces: the gable on the road (W, from the north), the long side (S, from the gable), the roof over it (R) */
export const FACES = { W: along(BARN.nw, BARN.sw), S: along(BARN.sw, BARN.se) };
FACES.W.n = { x: -FACES.W.uz, z: FACES.W.ux }; // (outwards: to the road)
FACES.S.n = { x: -FACES.S.uz, z: FACES.S.ux }; // (to the south)
const HALF = Math.hypot(BARN.sw[0] - BARN.nw[0], BARN.sw[1] - BARN.nw[1]) / 2, RISE = (BARN.ridge - BARN.eaves) / (HALF + BARN.over);
/** A point of a face in the world: `u` m along it, `v` m up from the ground (the roof: m in from its eave), `off` m before it */
export function onFace(face, u, v, off = 0) {
  if (face === 'R') { const F = FACES.S, inn = v - BARN.over; return { x: F.o[0] + F.ux * u - F.n.x * inn, y: BARN.eaves + v * RISE + 0.1 + off, z: F.o[1] + F.uz * u - F.n.z * inn }; }
  const F = FACES[face];
  return { x: F.o[0] + F.ux * u + F.n.x * off, y: BARN.ground + v, z: F.o[1] + F.uz * u + F.n.z * off };
}
/** The door the farmer is behind: in the middle of the long side */
export const DOOR = { ...onFace('S', 7.69, 0, 1.1), u: 7.69 };
/** Where people are safe: on the meadow behind the engine's side, away from the barn */
export const SAFE = { x: -1105.5, z: 1777 };

// --- The fire --------------------------------------------------------------------------------------------------------------
export const FIRE = {
  // the places it burns at: face, m along, m up; `door`: one of those over and at the farmer's door
  cells: [
    ['W', 4.4, 1.2], ['W', 1.4, 2.8], ['W', 4.4, 3.1], ['W', 7.4, 2.8], ['W', 2.5, 4.6], ['W', 6.3, 4.6], ['W', 4.4, 6.0],
    ['S', 7.69, 1.2, 1], ['S', 1.9, 2.8], ['S', 5.0, 2.7, 1], ['S', 10.3, 2.7, 1], ['S', 13.5, 2.8], ['S', 3.5, 4.3], ['S', 7.7, 4.3], ['S', 11.9, 4.3],
    ['R', 3.0, 2.3], ['R', 7.7, 2.3], ['R', 12.4, 2.3]
  ],
  first: { 9: 0.9, 13: 0.8, 10: 0.75, 7: 0.6, 12: 0.45, 14: 0.35, 8: 0.3 }, // burning when the engine arrives (heat 0..1)
  // the hay inside settles and the fire breaks out somewhere else: `warnS` s of smoke before; a place wet enough holds
  waves: [{ cells: [1, 2, 3, 5], by: 38 }, { cells: [15, 16, 17, 6], by: 72 }], warnS: 5.5, holds: 0.5, flare: 0.55,
  grow: 0.05, // a second: how fast a fire rises to its full heat
  reach: 4.4, spread: 0.04, up: 1.7, storey: 1.4, // m to what may catch, how fast it does at full heat, upwards that much faster; what a metre of height counts (the walls are low)
  dry: 0.022, // a second: what was wet dries
  harm: 0.075, // of the barn's hundred, a second at full heat of one place
  late: { from: 125, rate: 0.14, most: 12 }, // s of driving from which it burns on meanwhile, how much of it, at most
  // the water: how fast it takes the heat in the middle of the jet, how wide it works, how fast it wets
  quench: 0.36, wide: 1.5, soak: 0.55,
  tankS: 32, refill: 2.4, // s of spraying out of the tank; how much faster the hydrant fills it than the nozzle empties it
  throwTank: 19, throwHydrant: 27, weak: 0.72, // m the jet carries; the tank's jet against the hydrant's
  hydrantS: 2, hydrantR: 4.2, // s it takes to connect it, from how near (one press: it goes on by itself while one stays)
  // the farmer: the air in the stable (100), what goes a second by itself and by the heat about the door
  air: 0.42, smoke: 1.0, coolS: 0.34, fetchS: 2.0, fetchR: 2.8,
  // too close to the flames: what a place at full heat gives at 1 m, how much of it one bears
  radiate: 7.5, bear: 1, shield: 0.55,
  nests: 3, nestS: 1.3, nestWide: 1.25, nestWait: 32,
  walk: 4.4, spraying: 2.0
};
export const POINTS = {
  drive: 400, driveFast: 95, driveSlow: 230, crash: 30, barn: 1200, person: 500, air: 3, hydrant: 80, nest: 40, held: 30,
  scene: 500, sceneFast: 75, sceneSlow: 230, burn: 6
};
const CELLS = FIRE.cells.map(([face, u, v, door], i) => ({ i, face, u, v, door: !!door, ...onFace(face, u, v, 0.05) }));
/** Who lights whom: [index, how readily] */
const NEAR = CELLS.map((a) => CELLS.filter((b) => b !== a).map((b) => { const d = Math.hypot(a.x - b.x, (a.y - b.y) * FIRE.storey, a.z - b.z); return [b.i, d < FIRE.reach ? (1 - (d / FIRE.reach) ** 2) * (b.y > a.y + 1 ? FIRE.up : b.y < a.y - 1 ? 0.45 : 1) + 0.12 : 0]; }).filter(([, w]) => w > 0));
export const fireCells = () => CELLS;

export function createScene() {
  return {
    heat: CELLS.map(() => 0), wet: CELLS.map(() => 0), lit: CELLS.map(() => 0), burnt: CELLS.map(() => 0), // (lit: how near it is to catching)
    started: false, t: 0, barn: 100, tank: 1, hydrant: false, hydrantT: 0, job: null, power: 0, spraying: false,
    air: 100, savedAir: 0, person: 'inside', wave: 0, waveT: -1, held: 0, fetchT: 0, hot: 0, burn: 0, out: false, nests: null, done: false, dousedT: 0,
    x: 0, z: 0, h: 0, vx: 0, vz: 0, events: []
  };
}
export const burning = (g) => g.heat.reduce((n, h) => n + (h > 0 ? 1 : 0), 0);
export const heatSum = (g) => g.heat.reduce((a, h) => a + h, 0);
/** The heat about the farmer's door (0..1: the hottest of its places) */
export const doorHeat = (g) => CELLS.reduce((m, c) => (c.door ? Math.max(m, g.heat[c.i] * (c.v < 2 ? 1.25 : 0.9)) : m), 0);
export const doorOpen = (g) => doorHeat(g) <= FIRE.coolS;

/** The fire by itself for dt s: it grows, creeps on, dries what was wet */
export function stepFire(g, dt, F = FIRE) {
  for (const c of CELLS) {
    const i = c.i, h = g.heat[i];
    g.wet[i] = Math.max(0, g.wet[i] - F.dry * dt);
    if (h > 0) {
      g.heat[i] = Math.min(1, h + F.grow * (1 - 0.7 * g.wet[i]) * dt); g.burnt[i] = Math.min(1, g.burnt[i] + h * 0.035 * dt);
      g.barn = Math.max(0, g.barn - F.harm * h * dt);
      for (const [n, w] of NEAR[i]) if (g.heat[n] <= 0) g.lit[n] += h * w * F.spread * (1 - g.wet[n]) * dt;
    }
  }
  for (const c of CELLS) {
    const i = c.i;
    if (g.heat[i] > 0) continue;
    if (g.lit[i] >= 1) { g.lit[i] = 0; g.heat[i] = 0.12; g.events.push({ kind: 'catch', i }); } else g.lit[i] = Math.max(0, g.lit[i] - 0.012 * dt);
  }
}
/** The engine arrives after `s` s: the longer it took, the further the fire has come */
export function arrive(g, s, F = FIRE) {
  for (const [i, h] of Object.entries(F.first)) { g.heat[i] = h; g.burnt[i] = 0.3; }
  for (let left = clamp((s - F.late.from) * F.late.rate, 0, F.late.most); left > 0; left -= 0.1) stepFire(g, 0.1);
  g.events.length = 0; g.barn = 100; g.started = true;
}
export const jetReach = (g, F = FIRE) => (g.hydrant ? F.throwHydrant : F.throwTank);

/**
 * One step at the scene. `input`: { x, z (the way to walk, world, length 0..1), spray, hold (E pressed), hit: { x, y, z } the point
 * aimed at }. What happened is in g.events.
 */
export function stepScene(g, dt, input, F = FIRE) {
  if (!g.started || g.done) return;
  const ev = (kind, o = {}) => g.events.push({ kind, ...o });
  g.t += dt;
  // walking: slower with the jet on
  const want = Math.min(1, Math.hypot(input.x, input.z)), top = (g.spraying ? F.spraying : F.walk) * (g.hot > 0.75 ? 0.75 : 1), L = Math.hypot(input.x, input.z) || 1, k = Math.min(1, dt * 9);
  g.vx += ((input.x / L) * want * top - g.vx) * k; g.vz += ((input.z / L) * want * top - g.vz) * k;
  const p = keepOut(g.x + g.vx * dt, g.z + g.vz * dt);
  g.x = p.x; g.z = p.z;
  // what E begins goes on by itself while one stays there: the hydrant, the farmer behind the cooled door
  const atHydrant = !g.hydrant && dist2d(g, HYDRANT) < F.hydrantR;
  const atDoor = g.person === 'inside' && dist2d(g, DOOR) < F.fetchR, open = doorOpen(g);
  if (input.hold && atHydrant) g.job = 'hydrant'; else if (input.hold && atDoor && open) g.job = 'farmer';
  if ((g.job === 'hydrant' && !atHydrant) || (g.job === 'farmer' && !(atDoor && open))) g.job = null;
  if (g.job === 'hydrant') { if ((g.hydrantT += dt) >= F.hydrantS) { g.hydrant = true; g.job = null; ev('hydrant'); } } else if (!g.hydrant) g.hydrantT = Math.max(0, g.hydrantT - dt * 2);
  // the farmer: the door cool, close to it
  if (g.job === 'farmer') { if ((g.fetchT += dt) >= F.fetchS) { g.person = 'saved'; g.savedAir = g.air; g.job = null; ev('saved', { air: g.air }); } } else if (g.person === 'inside') g.fetchT = Math.max(0, g.fetchT - dt * 2);
  if (g.person === 'inside') {
    g.air = Math.max(0, g.air - (F.air + F.smoke * doorHeat(g)) * dt);
    if (g.air <= 0) { g.person = 'crew'; ev('crew'); } // (the men with the breathing apparatus bring her out)
  }
  // the water
  const busy = !!g.job;
  g.spraying = !!input.spray && !busy && g.tank > 0;
  if (g.hydrant) g.tank = Math.min(1, g.tank + (F.refill / F.tankS) * dt);
  if (g.spraying) { g.tank = Math.max(0, g.tank - dt / F.tankS); if (g.tank <= 0) ev('empty'); }
  g.power = g.hydrant ? 1 : F.weak;
  g.reach = input.hit ? Math.hypot(input.hit.x - g.x, input.hit.z - g.z) <= jetReach(g) : false;
  if (g.spraying && g.reach) {
    for (const c of CELLS) {
      const d = Math.hypot(input.hit.x - c.x, input.hit.y - c.y, input.hit.z - c.z), w = Math.exp(-((d / F.wide) ** 2));
      if (w < 0.05) continue;
      g.wet[c.i] = Math.min(1, g.wet[c.i] + F.soak * w * g.power * dt); g.lit[c.i] = Math.max(0, g.lit[c.i] - w * dt);
      if (g.heat[c.i] > 0) { g.heat[c.i] -= F.quench * w * g.power * dt; if (g.heat[c.i] <= 0) { g.heat[c.i] = 0; g.wet[c.i] = Math.max(g.wet[c.i], 0.8); ev('out', { i: c.i }); } }
    }
    if (g.nests) for (const n of g.nests) if (n.left > 0 && Math.hypot(input.hit.x - n.x, input.hit.y - n.y, input.hit.z - n.z) < F.nestWide) { n.left -= g.power * dt; if (n.left <= 0) { n.left = 0; ev('nest', { left: g.nests.filter((q) => q.left > 0).length }); } }
  }
  stepFire(g, dt);
  // the next outbreak: announced, then the places that are not wet catch all at once
  const W = F.waves[g.wave];
  if (W && g.waveT < 0 && (burning(g) <= 2 || g.t > W.by)) { g.waveT = 0; ev('crackle', { cells: W.cells }); }
  if (W && g.waveT >= 0 && (g.waveT += dt) >= F.warnS) {
    let n = 0;
    for (const i of W.cells) if (g.heat[i] <= 0) { if (g.wet[i] >= F.holds) { g.held++; n++; } else { g.heat[i] = F.flare; g.burnt[i] = Math.max(g.burnt[i], 0.25); } }
    g.wave++; g.waveT = -1; ev('flare', { cells: W.cells, held: n });
  }
  // the heat on the one with the nozzle: his own spray shields him
  let rad = 0;
  for (const c of CELLS) if (g.heat[c.i] > 0) rad += (F.radiate * g.heat[c.i]) / Math.max(1.5, (c.x - g.x) ** 2 + (c.z - g.z) ** 2 + (c.y - BARN.ground - 1.4) ** 2);
  if (g.spraying) rad *= F.shield;
  g.hot += (rad - g.hot) * Math.min(1, dt * 2.5);
  if (g.hot > F.bear) { if (g.burn === 0 || Math.floor(g.burn) !== Math.floor(g.burn + dt)) ev('hot'); g.burn += dt; }
  if (g.barn <= 0) return ev('lost');
  // out: the embers behind the boards; one left alone breaks out again
  if (!burning(g) && !g.nests && g.wave >= F.waves.length) {
    g.out = true;
    g.nests = CELLS.map((c) => c).sort((a, b) => g.burnt[b.i] - g.burnt[a.i]).slice(0, F.nests).map((c, n) => ({ i: c.i, ...onFace(c.face, c.u + [0.9, -1.0, 0.6][n], c.v + (c.v < 2 ? 1.0 : [-0.7, 0.5, 0.3][n]), 0.05), left: F.nestS }));
    g.nestT = 0; ev('flamesOut');
  }
  if (g.nests) {
    g.nestT += dt;
    if (g.nestT > F.nestWait && !burning(g)) { const n = g.nests.find((q) => q.left > 0); g.nestT = 0; if (n) { g.heat[n.i] = 0.3; g.wet[n.i] = 0; ev('again', { i: n.i }); } }
    if (!burning(g) && g.nests.every((n) => n.left <= 0) && g.person !== 'inside') { g.done = true; ev('done'); }
  }
}

// Where one walks: the meadow and the road round the barn's gable and long side; not into the barn, not through the engine
const FIELD = { x0: -1127, x1: -1088, z0: 1726, z1: 1783 };
const BOX = (() => { const c = { x: (BARN.nw[0] + BARN.se[0]) / 2, z: (BARN.nw[1] + BARN.se[1]) / 2 }; return { ...c, ux: FACES.S.ux, uz: FACES.S.uz, hu: FACES.S.L / 2 + 0.75, hv: FACES.W.L / 2 + 0.75 }; })();
let parked = null; // (the engine as it stands: { x, z, heading, halfW, halfL })
export const parkEngine = (e) => { parked = e; };
function pushOut(p, cx, cz, ux, uz, hu, hv) {
  const dx = p.x - cx, dz = p.z - cz, u = dx * ux + dz * uz, v = dz * ux - dx * uz;
  if (Math.abs(u) >= hu || Math.abs(v) >= hv) return;
  if (hu - Math.abs(u) < hv - Math.abs(v)) { const k = (Math.sign(u) || 1) * hu - u; p.x += ux * k; p.z += uz * k; } else { const k = (Math.sign(v) || 1) * hv - v; p.x -= uz * k; p.z += ux * k; }
}
export function keepOut(x, z) {
  const p = { x: clamp(x, FIELD.x0, FIELD.x1), z: clamp(z, FIELD.z0, FIELD.z1) };
  pushOut(p, BOX.x, BOX.z, BOX.ux, BOX.uz, BOX.hu, BOX.hv);
  if (parked) pushOut(p, parked.x, parked.z, Math.sin(parked.heading), Math.cos(parked.heading), parked.halfL + 0.35, parked.halfW + 0.35);
  return p;
}

/** Where a ray from `o` along the unit `d` meets the barn or the ground: { x, y, z, face } */
export function rayHit(o, d) {
  let best = null, at = 1e9;
  const test = (t, face) => { if (t > 0.3 && t < at) { at = t; best = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t, face }; } };
  const wall = (F, face) => {
    const den = d.x * F.n.x + d.z * F.n.z;
    if (den > -1e-3) return;
    const t = ((F.o[0] - o.x) * F.n.x + (F.o[1] - o.z) * F.n.z) / den, u = (o.x + d.x * t - F.o[0]) * F.ux + (o.z + d.z * t - F.o[1]) * F.uz, y = o.y + d.y * t;
    const top = face === 'W' ? BARN.ridge - Math.abs(u - F.L / 2) * RISE : BARN.eaves;
    if (u > -0.6 && u < F.L + 0.6 && y > BARN.ground - 0.4 && y < top + 0.15) test(t, face);
  };
  wall(FACES.W, 'W'); wall(FACES.S, 'S');
  // the roof's southern half: the plane through the eave, rising inwards
  const F = FACES.S, nx = F.n.x * RISE, nz = F.n.z * RISE, den = d.x * nx + d.y + d.z * nz;
  if (den < -1e-3) {
    const ex = F.o[0] + F.n.x * BARN.over, ez = F.o[1] + F.n.z * BARN.over, t = ((ex - o.x) * nx + (BARN.eaves - o.y) + (ez - o.z) * nz) / den;
    const px = o.x + d.x * t - ex, pz = o.z + d.z * t - ez, u = px * F.ux + pz * F.uz, inn = -(px * F.n.x + pz * F.n.z);
    if (u > -0.8 && u < F.L + 0.8 && inn > 0 && inn < HALF + BARN.over) test(t, 'R');
  }
  if (d.y < -1e-3) test((BARN.ground - o.y) / d.y, null);
  return best;
}

// --- The drive ---------------------------------------------------------------------------------------------------------------
const DRIVE = driveOf(ROUTE_PTS, STOP, POINTS);
export const ROUTE = DRIVE.route, ROUTE_LENGTH = DRIVE.length;
export const drivePoints = DRIVE.score;
export function firePoints(g, P = POINTS) {
  if (!g.started) return 0;
  return Math.round((g.person === 'saved' ? P.person + g.savedAir * P.air : 0) + (g.hydrant ? P.hydrant : 0) + g.held * P.held + (g.nests ? g.nests.filter((n) => n.left <= 0).length * P.nest : 0)
    + (g.done ? P.barn * (g.barn / 100) + P.scene * share(g.t, P.sceneFast, P.sceneSlow) : 0) - g.burn * P.burn);
}
export const fireScore = (st) => Math.max(0, drivePoints(st) + firePoints(st.game));

// --- The mission ---------------------------------------------------------------------------------------------------------------
const LIMIT = 12 * 60000;
const late = (ctx) => (ctx.t > LIMIT ? 'Too late: the neighbouring brigades have taken over.' : null);
const lost = (g) => (g.barn <= 0 ? 'The roof has fallen in. Everyone is out, but the barn could not be saved.' : null);
const sceneText = (g) => msg('Barn {b} · {n} places burning', (p) => `Stall ${p.b} · ${p.n} ${p.n === 1 ? 'Brandherd' : 'Brandherde'}`, { b: pct(g.barn), n: burning(g) });
/** What to do now, on foot */
export function sceneHint(g) {
  if (g.hot > 0.85) return 'Too close to the flames: step back!';
  if (g.tank <= 0 && !g.hydrant) return 'The tank is empty: connect the hydrant up the road (E)';
  if (!g.hydrant && dist2d(g, HYDRANT) < FIRE.hydrantR) return g.job ? msg('Connecting the hydrant …', 'Der Hydrant wird angeschlossen …') : msg('Connect the hydrant (E)', 'Hydrant anschliessen (E)');
  if (g.person === 'inside' && dist2d(g, DOOR) < FIRE.fetchR + 1.5) return doorOpen(g) ? (g.job ? msg('Stay with her …', 'Bleib bei ihr …') : msg('Bring the farmer out (E)', 'Bäuerin herausholen (E)')) : 'Too hot: cool the door and the boards above it';
  if (g.waveT >= 0) return g.wave ? 'It crackles under the roof: wet it before it breaks out' : 'It crackles in the gable on the road: wet it before it breaks out';
  if (!g.hydrant && g.tank < 0.45) return 'The tank runs low: connect the hydrant up the road';
  return null;
}
/** Where to go now, if anywhere: the hydrant, once the tank runs down (it stands up the road, behind whoever faces the fire; near it one sees it, and its own ring) */
export const sceneTarget = (g) => (g.started && !g.hydrant && !g.done && g.tank < (g.person === 'inside' ? 0.3 : 0.6) && dist2d(g, HYDRANT) > 9 ? { x: HYDRANT.x, z: HYDRANT.z, r: 1.6, style: 'plain' } : null);
export const FEUERWEHR_MISSION = {
  id: 'feuerwehr-heustock',
  title: 'Fire brigade: the burning hay barn',
  intro: 'Alarm at the depot in Davos Platz: hay that was brought in too damp has heated up by itself, and a barn at the Clavadelerstrasse is on fire. Take the engine down the Promenade with blue light and siren (K); the traffic pulls over. There you take the nozzle. Aim with the mouse or a finger, Space sprays: the flames climb and spread along the boards, and what is wet does not catch. The tank lasts for half a minute; the hydrant up the road (E) gives water without end and a longer throw. The farmer is still in the stable with a calf: cool the south door, then bring them out (E). At the end soak the embers behind the boards.',
  mode: 'car',
  season: 'summer',
  time: 'twilight',
  features: ['workVehicle', 'fireBrigade'],
  props: [],
  vehicle: 'fireEngine',
  colour: '#d8261c',
  icon: 'fireengine',
  scoreMode: true,
  scoreUnit: 'pts',
  medals: { gold: 2700, silver: 1900, bronze: 1000 },
  timeLimitMs: LIMIT,
  finish: 'Fire out! The barn still stands, the farmer and the calf are well, and somebody has already put coffee on for the crew.',
  start: { x: DEPOT.x, z: DEPOT.z, heading: DEPOT.heading },
  createState() { return { ...driveState(), game: createScene(), points: 0 }; },
  score: fireScore,
  objectives: [
    {
      id: 'drive',
      title: 'Drive to the fire',
      check(ctx, state) {
        const d = dist2d(ctx, STOP), there = d <= STOP.r, stands = Math.abs(ctx.speed) < 0.8, fail = late(ctx), done = !fail && there && stands;
        if (done && !state.driveS) state.driveS = Math.max(1, ctx.t / 1000);
        return { done, fail, progress: clamp(1 - d / 1300, 0, 1), text: there ? 'Stop beside the barn' : msg('{d} to the barn at the Clavadelerstrasse', '{d} bis zum Stall an der Clavadelerstrasse', { d: fmt(d) }), target: DRIVE.guide(state, ctx), hint: state.blue ? null : 'Turn on the blue lights [K]' };
      }
    },
    {
      id: 'person',
      title: 'Bring the farmer out of the stable',
      allowModes: ['person'],
      check(ctx, state) {
        const g = state.game, fail = late(ctx) || lost(g);
        return { done: !fail && g.person !== 'inside', fail, progress: g.air / 100, text: msg('Air in the stable {a} · barn {b}', 'Luft im Stall {a} · Gebäude {b}', { a: pct(g.air), b: pct(g.barn) }), target: sceneTarget(g), hint: g.started ? sceneHint(g) || (g.t < 9 ? 'Water on the door in the long side: cool it down' : null) : null };
      }
    },
    {
      id: 'fire',
      title: 'Put the fire out',
      allowModes: ['person'],
      check(ctx, state) { const g = state.game, fail = late(ctx) || lost(g); return { done: !fail && g.out, fail, progress: g.barn / 100, text: sceneText(g), target: sceneTarget(g), hint: sceneHint(g) }; }
    },
    {
      id: 'embers',
      title: 'Soak the embers',
      allowModes: ['person'],
      check(ctx, state) {
        const g = state.game, fail = late(ctx) || lost(g), n = g.nests ? g.nests.filter((q) => q.left > 0).length : 0;
        return { done: !fail && g.done, fail, progress: g.nests ? 1 - n / FIRE.nests : 0, text: burning(g) ? sceneText(g) : msg('{n} of {m} embers left', 'Noch {n} von {m} Glutnestern', { n, m: FIRE.nests }), target: sceneTarget(g), hint: sceneHint(g) || (g.nestT < 8 ? 'They glow behind the boards: hold the jet on them' : null) };
      }
    }
  ],
  summary(state) {
    const g = state.game;
    return [
      msg('There in {t} s, {c} knocks · barn {b} saved', (p) => `Nach ${p.t} s vor Ort, ${p.c} Rempler · Stall zu ${p.b} gerettet`, { t: Math.round(state.driveS), c: state.crashes, b: pct(g.barn) }),
      g.person === 'saved' ? msg('Farmer and calf out with {a} air left', 'Bäuerin und Kalb draussen, noch {a} Luft', { a: pct(g.savedAir) }) : 'The crew with the breathing apparatus had to fetch the farmer',
      msg('Fire out after {t} s, hydrant {h}', (p) => `Feuer aus nach ${p.t} s, Hydrant ${p.y ? 'angeschlossen' : 'nicht gebraucht'}`, { t: Math.round(g.t), h: g.hydrant ? 'connected' : 'not needed', y: g.hydrant })
    ];
  }
};
export const FEUERWEHR_MISSIONS = [FEUERWEHR_MISSION];
