// js/sail-physics.js
// Sailing, by the forces: the wind one feels on the moving hull (the apparent wind), lift and drag of the sail at the angle the sheet
// leaves it, what of it drives and what heels, the crew's weight against that, the hull that ploughs through the water until it climbs
// out of it and planes. The points of sail come of it by themselves: nothing drives with the bow too near the wind, a beam reach is
// the fastest, dead before the wind is slow. No three.js in here: js/lake-sport.js sails it, tests/lake-sport.test.mjs too.
//
// The hands stay simple: the crew trims the sail to the course as anybody would, the player decides how hard: forward hauls it all in,
// back lets it fly (and takes the power out of a gust), nothing keeps it a little eased. The sides steer. Space: on the board it pumps
// the rig onto the plane and, held, hangs in the harness; in the dinghy, held, one leans right out. Gone over, Space held rights it.
//
// The frame is the world's: x east, z south, a heading h goes to (sin h, cos h), steering + to the left.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrapPi = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const RAD = Math.PI / 180;

export const CRAFTS = {
  windsurf: {
    k: 0.042, drag: 0.29, glide: 0.036, plane: [2.3, 3.6], // the sail's pull (m/s² a (m/s)²); the water's, ploughing and planing; from where to where it climbs out
    turn: [0.55, 0.32, 1.5], grip: 6.4, scrub: 0.12, keel: 0.11, // rad/s: standing, a m/s more, at most; m/s² across at most
    crew: 2.75, crewRate: 1.9, form: 0.25, tipGain: 1.7, over: 1.0, rightS: 1.7, helm: 0.05,
    trimIn: 1.7, trimOut: 3.4, boomIn: 14, pump: 0.62, radius: 1.1, top: 13
  },
  dinghy: {
    k: 0.026, drag: 0.205, glide: 0.062, plane: [2.7, 4.2],
    turn: [0.3, 0.34, 1.15], grip: 4.6, scrub: 0.2, keel: 0.09,
    crew: 1.6, crewRate: 1.1, form: 0.75, tipGain: 1.5, over: 1.08, rightS: 2.8, helm: 0.24,
    trimIn: 1.3, trimOut: 3, boomIn: 13, pump: 0, radius: 1.7, top: 9
  }
};
export const NEUTRAL = 0.74; // how much of the sail's power the hands off the sheet leave

export const createSailor = (kind, x, z, heading) => ({
  kind, P: CRAFTS[kind], x, z, heading, v: 0, side: 0, omega: 0, // m/s ahead, m/s of leeway (+ to the left), rad/s
  trim: 0.4, boom: 0, heel: 0, heelV: 0, crew: 0, hike: 0, // the boom's angle (+ out to the left), the heel (+ to the left), the crew out to windward 0 … 1
  beta: 0, aw: 0, drive: 0, plane: 0, luff: 1, over: false, right: 0, pumpT: 9, irons: 0, t: 0, dist: 0, best: 0, tacks: 0, gybes: 0, capsizes: 0, events: []
});

/** The sail's lift and drag at the angle `a` (rad) to the wind it feels */
export function foil(a, out = {}) {
  const top = 20 * RAD;
  out.lift = a <= 0 ? 0 : a < top ? 1.42 * Math.sin((a / top) * Math.PI / 2) : 1.42 * Math.cos(((a - top) / (Math.PI / 2 - top)) * Math.PI / 2);
  out.drag = 0.09 + 1.2 * Math.sin(clamp(a, 0, Math.PI / 2)) ** 2;
  return out;
}
/** The boom's best angle for the wind felt at `beta` off the bow */
export const bestBoom = (beta, inmost = 5) => clamp(Math.abs(beta) - 20 * RAD, inmost * RAD, 80 * RAD);

const _f = {};
/** One step of dt s. `input` { steer: -1 … 1 (+ left), trim: -1 … 1 (haul in, let fly), act: held }; `wind` { x, z }: where it blows to, m/s */
export function stepSailor(s, input, dt, wind) {
  const P = s.P;
  s.t += dt; s.pumpT += dt;
  const fx = Math.sin(s.heading), fz = Math.cos(s.heading), lx = fz, lz = -fx;
  const ax = wind.x - fx * s.v - lx * s.side, az = wind.z - fz * s.v - lz * s.side, aw = Math.hypot(ax, az);
  const beta = Math.atan2(-(ax * lx + az * lz), -(ax * fx + az * fz)), lee = beta > 0 ? -1 : 1; // (the wind's side: + it comes from the left)
  s.aw = aw; s.beta = beta;
  if (s.over) return capsized(s, input, dt, wind);

  // the sheet, and the boom that swings to the leeward side
  const want = input.trim > 0.1 ? NEUTRAL + (1 - NEUTRAL) * input.trim : input.trim < -0.1 ? NEUTRAL * (1 + input.trim) : NEUTRAL;
  s.trim += clamp(want - s.trim, -P.trimOut * dt, P.trimIn * dt);
  const best = bestBoom(beta, P.boomIn), out = lee * Math.min(best + (1 - s.trim) * 0.5, 84 * RAD), was = s.boom, abaft = Math.abs(beta) > 1.9;
  s.boom += clamp(out - s.boom, -(abaft ? 4.6 : 3) * dt, (abaft ? 4.6 : 3) * dt);
  if (was * s.boom < 0) {
    if (abaft) { s.gybes++; const slam = clamp(aw * aw * 0.022 * (1.35 - s.trim), 0, 1.5); s.heelV += lee * slam; s.events.push({ kind: 'gybe', slam }); } else { s.tacks++; s.events.push({ kind: 'tack' }); }
  }
  // what the sail gives: its angle to the wind felt, less while it swings across, less the further it is let out
  const swing = clamp(1 - (Math.abs(out - s.boom) - 0.12) / 0.5, 0, 1), full = foil(Math.abs(beta) - best, _f), power = smooth(s.trim / 0.95) * swing;
  s.luff = 1 - power * clamp(full.lift / 1.1 + full.drag, 0, 1);
  const L = full.lift * power, D = 0.1 + (full.drag - 0.09) * power, sb = Math.sin(Math.abs(beta)), cb = Math.cos(beta), q = P.k * aw * aw * Math.max(0.25, Math.cos(s.heel));
  s.drive = q * (L * sb - D * cb);
  const press = q * (L * cb + D * sb);

  // the crew's weight and the heel
  const lean = input.act ? 1 : 0;
  s.hike += (lean - s.hike) * Math.min(1, dt * 5);
  const reach = P.crew * (1 + 0.3 * s.hike), needs = clamp(press / reach, 0, 0.92 + 0.08 * s.hike);
  s.crew += clamp(needs - s.crew, -2.6 * dt, (P.crewRate + 1.6 * s.hike) * dt);
  s.heelV += (P.tipGain * (lee * press * Math.cos(s.heel) - lee * s.crew * reach * Math.cos(s.heel)) - P.form * 4 * Math.sin(s.heel) - s.heelV * 2.1) * dt;
  s.heel += s.heelV * dt;
  if (Math.abs(s.heel) > P.over) { s.over = true; s.right = 0; s.capsizes++; s.events.push({ kind: 'capsize', v: s.v, lee: Math.sign(s.heel) === lee }); return s; }

  // Space on the board: a pull at the rig, in rhythm
  if (input.pump && P.pump && s.pumpT > 0.45 && s.plane < 0.85 && Math.abs(beta) > 0.7) { s.v += P.pump * clamp(aw / 6, 0.2, 1) * clamp(s.pumpT / 0.8, 0.5, 1); s.pumpT = 0; s.events.push({ kind: 'pump' }); }

  // the hull: ploughing, then on top of the water
  s.plane = smooth((s.v - P.plane[0]) / (P.plane[1] - P.plane[0]));
  const water = (P.drag + (P.glide - P.drag) * s.plane) * s.v * Math.abs(s.v) + 0.05 * s.v + 0.5 * Math.max(0, Math.abs(s.heel) - 0.3) * s.v;
  const rate = clamp(P.turn[0] + P.turn[1] * Math.abs(s.v), 0, Math.min(P.turn[2], P.grip / Math.max(1, Math.abs(s.v))));
  // (a heeled hull and a sail hauled in turn up into the wind)
  const helm = P.helm * clamp(s.heel * lee, -0.3, 1) * Math.sign(beta) * clamp(s.v, 0, 2);
  s.omega += ((input.steer || 0) * rate + helm - s.omega) * Math.min(1, dt * 6);
  s.v = clamp(s.v + (s.drive - water - P.scrub * Math.abs(s.omega) * s.v) * dt, -0.7, P.top);
  // stuck head to wind: she drifts back and falls off to one side
  if (Math.abs(beta) < 0.5 && s.v < 0.35) { s.irons += dt; const off = Math.sign(input.steer || -beta || 1); s.omega += off * 1.1 * dt; } else s.irons = 0;
  const slip = lee * press * P.keel * (1.2 + 1.6 / (1 + Math.abs(s.v)));
  s.side += (slip - s.side) * Math.min(1, dt * 2);
  s.heading = wrapPi(s.heading + s.omega * dt);
  move(s, fx, fz, lx, lz, dt);
  return s;
}
function move(s, fx, fz, lx, lz, dt) {
  s.x += (fx * s.v + lx * s.side) * dt; s.z += (fz * s.v + lz * s.side) * dt;
  s.dist += Math.abs(s.v) * dt; if (s.v > s.best) s.best = s.v;
}
/** In the water: the hull drifts with the wind; Space held brings it up again */
function capsized(s, input, dt, wind) {
  const lie = Math.sign(s.heel || 1) * 1.5;
  s.heelV = 0; s.heel += (lie - s.heel) * Math.min(1, dt * 3); s.v *= Math.exp(-dt * 2); s.omega *= Math.exp(-dt * 3); s.crew = 0; s.trim = 0.1; s.plane = 0; s.luff = 1; s.drive = 0;
  s.x += wind.x * 0.035 * dt + Math.sin(s.heading) * s.v * dt; s.z += wind.z * 0.035 * dt + Math.cos(s.heading) * s.v * dt;
  s.heading = wrapPi(s.heading + (input.steer || 0) * 0.35 * dt); // (swum round)
  s.right = input.act ? Math.min(1, s.right + dt / s.P.rightS) : Math.max(0, s.right - dt * 0.4);
  if (s.right >= 1) { s.over = false; s.right = 0; s.heel = Math.sign(lie) * 0.25; s.heelV = 0; s.boom = 0; s.side = 0; s.events.push({ kind: 'righted' }); }
  return s;
}
/** Against a jetty, the shore, another hull: pushed out by (dx, dz), what runs into it is gone. Returns the speed of the blow */
export function bumpSailor(s, dx, dz) {
  const d = Math.hypot(dx, dz);
  if (d < 1e-5) return 0;
  const into = -(Math.sin(s.heading) * s.v * dx + Math.cos(s.heading) * s.v * dz) / d;
  if (into <= 0) return 0;
  s.v = Math.max(0, s.v - into * 1.1); s.side *= 0.3;
  return into;
}

/** What the course is called, by the true wind's angle off the bow (rad) */
export function pointOfSail(angle) {
  const a = Math.abs(angle) / RAD;
  return a < 40 ? 'nogo' : a < 62 ? 'close' : a < 82 ? 'fetch' : a < 108 ? 'beam' : a < 155 ? 'broad' : 'run';
}
export const trueAngle = (s, wind) => wrapPi(Math.atan2(-wind.x, -wind.z) - s.heading);

/** Somebody else at the helm, to (x, z): the steering and the sheet; upwind in tacks. `m` their memory { tack } */
export function helmTo(s, x, z, wind, m, out = { steer: 0, trim: 0, act: false }) {
  const from = Math.atan2(-wind.x, -wind.z), way = Math.atan2(x - s.x, z - s.z), rel = wrapPi(way - from), least = 0.84;
  let course = way;
  if (Math.abs(rel) < least) {
    m.tack ||= rel >= 0 ? 1 : -1;
    // (over to the other tack once the mark lies well on that side)
    if (rel * m.tack < -0.45) m.tack = -m.tack;
    course = from + m.tack * least;
  } else m.tack = Math.sign(rel);
  const off = wrapPi(course - s.heading);
  out.steer = clamp(off * 2, -1, 1);
  out.trim = Math.abs(s.heel) > 0.45 ? -0.8 : 0.6;
  out.act = s.over || Math.abs(s.heel) > 0.3;
  return out;
}
