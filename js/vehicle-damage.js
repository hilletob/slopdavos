// js/vehicle-damage.js
// What an impact does to a vehicle, and what the damage does to its driving. Pure functions, no three.js:
// tests/vehicle-damage.test.mjs. js/gta-damage.js keeps a record on each vehicle the player drives in the open world
// (none in a mission), js/vehicle-damage-view.js draws it, js/repair-shops.js has it put right.
//
// A record:
//   total: 0 (whole) .. 1 (a wreck: the engine is off); front, rear, left, right: what each side took, 0..1;
//   lamps: the broken lamps, bits of LAMP; dents: at most MAX_DENTS of { x, y, z, ax, az, r, depth } in the body's frame
//   (x to its left, z ahead, m): where, the way it was pushed in, how wide and how deep.
// An impact counts by the speed it took off the vehicle itself, squared (its energy): against a wall 20 km/h leaves
// scratches, 50 km/h takes nearly half, 80 km/h is the end. Heavy vehicles take it better.

export const LAMP = { frontLeft: 1, frontRight: 2, rearLeft: 4, rearRight: 8 };
export const MAX_DENTS = 9;
/** The deepest dent, m */
export const MAX_DEPTH = 0.28;
/** Below this change of speed (m/s) nothing happens */
export const MIN_IMPACT = 2.5;
const WRECK_IMPACT = 21; // (m/s, for a vehicle up to TOUGH_FROM kg)
const TOUGH_FROM = 2600;
const MERGE_S = 0.25; // (contacts this close together are one impact)
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const newDamage = () => ({ total: 0, front: 0, rear: 0, left: 0, right: 0, lamps: 0, dents: [] });
export const isDamaged = (d) => !!d && (d.total > 0.004 || d.dents.length > 0);
export const isWreck = (d) => !!d && d.total >= 1;

/** The speed (m/s) an impact takes off a vehicle of `mass` kg: `speed` the closing speed, `other` the mass of what it hit
 *  (Infinity: a wall) */
export const ownDeltaV = (speed, mass, other = Infinity) => (other === Infinity ? speed : (speed * other) / (mass + other));

/** What a heavy vehicle takes better, 0.4..1 */
const toughness = (mass) => Math.max(0.4, Math.min(1, Math.sqrt(TOUGH_FROM / Math.max(1, mass))));
/** How much of a vehicle of `mass` kg an impact of `dv` m/s takes: 0..1 and more */
export function severity(dv, mass = 1600) {
  if (!(dv > MIN_IMPACT)) return 0;
  return (dv / WRECK_IMPACT) ** 2 * toughness(mass);
}
/**
 * What a contact at `speed` does to a vehicle of `mass` that changes its own by `dv`: { dv: what its panels feel, share: how much of
 * that counts for the vehicle as a whole }. A bus hardly slows down when a car runs into it, and has a dent all the same.
 */
export function blow(speed, dv, mass) {
  if (mass <= TOUGH_FROM) return { dv, share: 1 };
  const felt = Math.max(dv, speed * 0.55);
  return { dv: felt, share: felt > 0 ? toughness(mass) * (dv / felt) ** 2 : 0 };
}

/**
 * An impact into the record `d`: `hit` { x, z (where, the body's frame), nx, nz (the way it is pushed, the same frame, unit),
 * amount (severity), look (the same for the panels alone, blow(): the dents and the lamps), wall (a wide flat thing) },
 * `body` { halfW, halfL, tall (a bus), lamps: { front: [|x|, y], rear: [|x|, y] } }.
 */
export function addImpact(d, hit, body) {
  const s = hit.amount, look = hit.look ?? s;
  if (!(look > 0)) return d;
  d.total = clamp01(d.total + s);
  if (d.total > 0.985) d.total = 1;
  d.front = clamp01(d.front + s * Math.max(0, -hit.nz));
  d.rear = clamp01(d.rear + s * Math.max(0, hit.nz));
  d.left = clamp01(d.left + s * Math.max(0, -hit.nx));
  d.right = clamp01(d.right + s * Math.max(0, hit.nx));

  const k = Math.sqrt(Math.min(1, look)), big = body.tall ? 1.35 : 1, x = Math.max(-body.halfW, Math.min(body.halfW, hit.x)), z = Math.max(-body.halfL, Math.min(body.halfL, hit.z));
  const flat = hit.wall && Math.abs(hit.nz) > 0.8;
  const dent = { x: flat ? x * 0.5 : x, y: body.tall ? (flat ? 1.15 : 0.85) : flat ? 0.6 : 0.62, z, ax: hit.nx, az: hit.nz, r: (flat ? 0.5 + 0.7 * k : 0.34 + 0.56 * k) * big, depth: 0.03 + 0.23 * Math.min(1, k * 1.1) };
  // (one more blow in the same place deepens the dent there)
  const same = d.dents.find((o) => Math.hypot(o.x - dent.x, o.z - dent.z) < 0.45 && o.ax * dent.ax + o.az * dent.az > 0.7);
  if (same) { same.depth = Math.min(MAX_DEPTH, Math.hypot(same.depth, dent.depth)); same.r = Math.max(same.r, dent.r); }
  else {
    d.dents.push(dent);
    if (d.dents.length > MAX_DENTS) d.dents.splice(d.dents.reduce((m, o, i, l) => (o.depth < l[m].depth ? i : m), 0), 1);
  }

  if (look > 0.12) {
    const L = body.lamps;
    for (const [end, dir] of [['front', 1], ['rear', -1]]) {
      if (!L?.[end]) continue;
      for (const side of [1, -1]) {
        if (Math.hypot(side * L[end][0] - dent.x, dir * body.halfL - z) > dent.r + 0.12) continue;
        d.lamps |= LAMP[`${end}${side > 0 ? 'Left' : 'Right'}`];
      }
    }
  }
  return d;
}

/** What the damage does to the driving (js/vehicle-dynamics.js stepSpeed, js/controllers.js updateCar), null for none:
 *  power and brake: factors; steer: how much of the lock is left; pull: the share of it the wheels stand off to the left (+) or
 *  right on their own; dead: no engine */
export function effectsOf(d) {
  if (!isDamaged(d)) return null;
  const dead = isWreck(d);
  // (the first scratches do nothing yet)
  const past = (v, from) => clamp01((v - from) / (1 - from));
  return {
    power: dead ? 0 : 1 - 0.5 * past(d.front, 0.1) - 0.15 * past(d.total, 0.3),
    brake: 1 - 0.35 * past(d.total, 0.2),
    steer: 1 - 0.25 * past(Math.max(d.left, d.right, d.front), 0.25),
    pull: 0.3 * (past(d.left, 0.08) - past(d.right, 0.08)),
    dead
  };
}

// --- The helicopter ------------------------------------------------------------------------------------------------------------
// What it takes without harm (m/s): the skids setting down, a nudge against a wall; and what on top of that wrecks it at one blow.
// Holding "down" right onto the ground (16 m/s) costs it a third; a cable or a mast is the rotor's business: far worse.
export const HELI_TAKES = { ground: [8, 22], building: [3, 16], post: [2, 20] };
export const HELI_STRIKE = 0.18; // (a touch of the rotor on a cable costs at least this)
export function heliSeverity(kind, speed) {
  const [free, wreck] = HELI_TAKES[kind] || HELI_TAKES.building;
  if (!(speed > free)) return 0;
  return Math.max(kind === 'post' ? HELI_STRIKE : 0, (speed - free) / wreck);
}
export const HELI_OUTLINE = { halfW: 0.9, halfL: 3.2 };
/** Where a blow dents its airframe (js/actor-models.js, +z ahead): `kind`, the way it is pushed (nx, nz: its own frame), `s` the severity,
 *  `chance` 0..1 the place along the side. From the ground the skid on one side and the belly over it are pushed up */
export function heliDent(kind, nx, nz, s, chance = 0.5) {
  const k = Math.sqrt(Math.min(1, s)), depth = 0.05 + 0.2 * k;
  if (kind === 'ground') return { x: chance < 0.5 ? -1.1 : 1.1, y: 0.07, z: chance * 2 % 1 < 0.5 ? 0.95 : -1.1, ax: 0, ay: 1, az: 0, r: 0.8 + 0.5 * k, depth: Math.min(0.24, depth), fold: 0.1 } /* (tubes bend, they do not crumple) */;
  const l = Math.hypot(nx, nz) || 1, ax = nx / l, az = nz / l, high = kind === 'post' ? 0.45 : 0, r = 0.45 + 0.55 * k;
  if (Math.abs(az) > 0.6) {
    // (the nose, or the tail cone over the end of the boom)
    return az < 0 ? { x: -ax * 0.5, y: 1.05 + high, z: 2.95 - high, ax, az, r, depth, fold: 0.6 } : { x: 0, y: 1.8, z: -7.2, ax, az, r: r * 0.8, depth };
  }
  return { x: -Math.sign(ax) * 0.88, y: 1.15 + high, z: 1.7 - chance * 2.9 - az, ax, az, r, depth, fold: 0.7 };
}
/** What `total` (0..1) does to its flying, null for nothing: power (the speed and the climb left), drift (rad/s the tail lets it turn
 *  on its own), shake (0..1), dead (the engines are off: it comes down on the turning rotor) */
export function heliEffects(total) {
  if (!(total > 0.05)) return null;
  const past = (from) => clamp01((total - from) / (1 - from));
  return { power: 1 - 0.55 * past(0.1), drift: 0.34 * past(0.35), shake: past(0.2), dead: total >= 1 };
}

/** The contacts of one impact as one: `add(dv, mass, t)` gives what this contact adds to the damage (the hardest of
 *  those within MERGE_S counts, once), 0 for one that adds nothing */
export function createImpactMerger() {
  let last = -Infinity, worst = 0;
  return {
    /** When the last contact that counted was */
    get last() { return last; },
    add(dv, mass, t) {
      if (t - last > MERGE_S || t < last) worst = 0;
      if (!(dv > MIN_IMPACT)) return 0;
      last = t;
      if (dv <= worst) return 0;
      const more = severity(dv, mass) - severity(worst, mass);
      worst = dv;
      return more;
    },
    reset() { last = -Infinity; worst = 0; }
  };
}

// --- Saved ------------------------------------------------------------------------------------------------------------------
const r3 = (v) => Math.round(v * 1000) / 1000;
/** The record for the save (short), undefined for a whole vehicle */
export function packDamage(d) {
  if (!isDamaged(d)) return undefined;
  return { t: r3(d.total), s: [d.front, d.rear, d.left, d.right].map(r3), l: d.lamps, d: d.dents.map((o) => [o.x, o.y, o.z, o.ax, o.az, o.r, o.depth].map(r3)) };
}
/** The record of a save, null for a whole vehicle or what is no record */
export function unpackDamage(s) {
  if (!s || !Number.isFinite(s.t) || s.t < 0) return null;
  const n = (v) => (Number.isFinite(v) ? clamp01(v) : 0), sides = Array.isArray(s.s) ? s.s : [];
  const d = { total: clamp01(s.t), front: n(sides[0]), rear: n(sides[1]), left: n(sides[2]), right: n(sides[3]), lamps: (s.l | 0) & 15, dents: [] };
  for (const o of (Array.isArray(s.d) ? s.d : []).slice(0, MAX_DENTS)) {
    if (!Array.isArray(o) || o.length !== 7 || !o.every(Number.isFinite)) continue;
    d.dents.push({ x: o[0], y: o[1], z: o[2], ax: o[3], az: o[4], r: Math.max(0.1, Math.min(1.7, o[5])), depth: Math.max(0, Math.min(MAX_DEPTH, o[6])) });
  }
  return isDamaged(d) ? d : null;
}
