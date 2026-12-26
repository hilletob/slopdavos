import { CABLE, OBSTACLES, obstacleTop } from './lake-sport-data.js';

// js/wake-ride.js
// Wakeboarding on the two-mast cable in the Salezerbucht (js/lake-sport-data.js has its line and the obstacles): the rules, without
// three.js. The carrier runs up and down the line and pulls at an even pace, up as well as ahead (whence the long, slow flights); the
// rider cuts out to the side against it. Cutting out loads the rope, Space held bends the knees, letting go jumps: high with a loaded
// rope, highest off the kicker's lip. In the air the sides spin, forward and back roll, Space grabs; coming down one had better point
// along the line again. The flat box, the rooftop and the tube are slid over: the sides hold the balance, back puts the board across.
// Tricks make a chain: every different one raises its multiplier, one done before counts half; the chain is banked at the turn at
// either end, a fall loses it. Forward and back on the water ask the operator for more or less speed.
//
// The frame: s along the line to the south, u to the east; dir: the way the rider goes (+1 south); steer + to the rider's left.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), TAU = Math.PI * 2;
export const WAKE = {
  speed: 8.3, slow: 6.7, fast: 10, ask: 1.6, // m/s: about 30 km/h, and what the operator gives (24 … 36)
  cut: 12.5, home: 0.36, far: 9, wall: 1.1, damp: 1.9, // the edge's pull aside, the rope's back to the middle, more of it from `far` m on
  load: 0.95, slack: 0.7, crouch: 2.4, g: 6.6, // 1/s; what is left of gravity on a rope that pulls upwards
  ollie: 2.3, legs: 1.1, rope: 3.3, lip: 3.2, window: 2.6, // m/s: a hop, what the bent knees, the loaded rope and the kicker's lip add; m before the lip that count
  spin: 6.3, flip: 5.6, turn: 9, // rad/s, how fast they come
  clean: 0.5, sketchy: 1, // rad off at the landing
  hold: 15, wobble: 2.6, railDamp: 1.7, across: 5, // on an obstacle
  round: 2.6, start: 1.5, swim: 3.4 // s: the turn at an end, off the dock, in the water after a fall
};
export const POINTS = { spin: 120, flip: 320, grab: 110, height: 45, air: 40, lip: 90, raley: 160, rail: 15, railAcross: 1.6, onSpin: 60, multStep: 0.5, multMax: 3, repeat: 0.5 };

export const createWakeRider = () => ({
  mode: 'dock', T: 0, s: -1.3, u: 0, y: 0.51, v: 0, vu: 0, vy: 0, dir: 1, ask: WAKE.speed, load: 0, crouch: 0, held: false, yaw: 0, // (yaw: how far the board is turned off its way)
  air: null, rail: null, onKicker: null, popS: null, passes: 0, of: Infinity, chain: null, done: {}, total: 0, best: 0, bestChain: 0, tricks: 0, falls: 0, slid: 0, t: 0, side: 1, events: []
});
export const chainWorth = (r) => (r.chain ? Math.round(r.chain.points * r.chain.mult) : 0);
export const riding = (r) => r.mode === 'ride' || r.mode === 'air' || r.mode === 'rail';

function launch(r, from, vy) {
  r.air = { from, time: 0, spin: 0, spinV: 0, flip: 0, flipV: 0, grab: 0, peak: 0, y0: r.y, load: r.load, lip: 0, u: r.u };
  r.vy = vy; r.mode = 'air'; r.crouch = 0; r.load *= 0.3; r.onKicker = null; r.popS = null;
}
function crash(r, how) {
  const lost = chainWorth(r);
  r.chain = null; r.falls++; r.air = r.rail = r.onKicker = null; r.mode = 'swim'; r.T = 0; r.y = 0; r.vy = 0; r.vu = 0; r.load = r.crouch = 0; r.yaw = 0;
  r.events.push({ kind: 'crash', how, lost });
}
/** A trick into the chain: { name, points, quality } */
function book(r, trick) {
  const c = (r.chain ||= { points: 0, mult: 1, names: [], n: 0 }), n = r.done[trick.key] || 0, points = Math.round(trick.points * POINTS.repeat ** Math.min(3, n));
  r.done[trick.key] = n + 1; r.tricks++; c.n++;
  if (!c.names.includes(trick.key)) { c.names.push(trick.key); c.mult = Math.min(POINTS.multMax, 1 + POINTS.multStep * (c.names.length - 1)); }
  c.points += points; if (points > r.best) r.best = points;
  r.events.push({ kind: 'trick', ...trick, points, repeat: n > 0, mult: c.mult, chain: chainWorth(r) });
}
/** What a flight was worth: { key, name, points } or null for a hop */
export function scoreFlight(a, quality) {
  const half = Math.round(Math.abs(a.spin) / Math.PI), flips = Math.round(Math.abs(a.flip) / TAU), grabbed = a.grab > 0.25, raley = !half && !flips && a.from === 'edge' && a.load > 0.7 && a.time > 1.1;
  if (a.time < 0.45 || (!half && !flips && !grabbed && !raley && a.from !== 'kicker')) return null;
  let p = half * POINTS.spin + (half > 2 ? (half - 2) * 60 : 0) + flips * POINTS.flip + (flips && half ? 120 : 0) + (grabbed ? POINTS.grab + Math.min(80, (a.grab - 0.25) * 110) : 0) + a.peak * POINTS.height + a.time * POINTS.air + a.lip * POINTS.lip + (raley ? POINTS.raley : 0);
  p *= quality === 'clean' ? 1 : 0.6;
  const parts = [];
  if (flips) parts.push(`${flips > 1 ? 'Double ' : ''}${a.flip > 0 ? 'Front roll' : 'Backroll'}`);
  if (half) parts.push(`${flips ? 'to ' : a.spin > 0 ? 'Backside ' : 'Frontside '}${half * 180}`);
  if (raley) parts.push('Raley');
  if (grabbed) parts.push(parts.length ? 'Grab' : 'Indy Grab');
  const name = parts.join(' ') || 'Straight air';
  return { key: `${a.from === 'kicker' ? 'k:' : ''}${name}`, name, points: Math.round(p / 5) * 5, quality };
}
function landing(r) {
  const a = r.air, es = Math.abs(a.spin - Math.round(a.spin / Math.PI) * Math.PI), ef = Math.abs(a.flip - Math.round(a.flip / TAU) * TAU);
  return es > WAKE.sketchy || ef > WAKE.sketchy ? 'crash' : es > WAKE.clean || ef > WAKE.clean || a.holding ? 'sketchy' : 'clean';
}
function land(r) {
  const a = r.air, quality = landing(r);
  if (quality === 'crash') return crash(r, 'landing');
  const trick = scoreFlight(a, quality);
  r.mode = 'ride'; r.air = null; r.y = 0; r.events.push({ kind: 'land', quality, v: -r.vy, time: a.time }); r.vy = 0; r.yaw = 0;
  if (trick) book(r, trick);
}
function getOn(r, o) {
  const a = r.air, spun = a ? Math.round(Math.abs(a.spin) / (Math.PI / 2)) : 0;
  if (a) { const q = landing(r), side = Math.abs(Math.abs(Math.sin(a.spin)) - 1) < 0.35; if (q === 'crash' && !side) return crash(r, 'rail'); const trick = scoreFlight(a, 'clean'); if (trick && a.from === 'kicker') book(r, trick); }
  r.rail = { o, bal: clamp((r.u - o.u) / o.half * 0.35 * r.dir, -0.35, 0.35), balV: clamp(r.vu * r.dir * 0.12, -0.6, 0.6), across: a && Math.abs(Math.sin(a.spin)) > 0.7 ? 1 : 0, time: 0, m: 0, acrossM: 0, spun: a ? spun : 0, seed: r.t * 7 };
  r.mode = 'rail'; r.air = null; r.vy = 0; r.crouch = 0; r.load = 0; r.events.push({ kind: 'on', o });
  return undefined;
}
function getOff(r, popped) {
  const q = r.rail, { o } = q;
  r.rail = null; r.slid += q.m;
  if (q.m > 2.5) {
    const across = q.acrossM > q.m * 0.45, points = q.m * POINTS.rail * o.worth * (1 + (POINTS.railAcross - 1) * q.acrossM / q.m) + q.spun * POINTS.onSpin;
    book(r, { key: `${o.id}${across ? ':across' : ''}${q.spun ? `:${q.spun}` : ''}`, name: `${o.name[0]} ${across ? 'Boardslide' : '50-50'}`, points: Math.round(points / 5) * 5, quality: 'clean' });
  }
  if (popped) launch(r, 'rail', WAKE.ollie + 0.9 + WAKE.legs * popped); else { r.mode = 'ride'; if (r.y > 0.3) launch(r, 'drop', 0.4); }
}

/** One step of dt s; input { steer, y: 1 forward … −1 back, act: Space held } */
export function stepWake(r, input, dt) {
  const W = WAKE, act = !!input.act, let_go = r.held && !act; // (let go in this step)
  r.t += dt; r.T += dt; r.held = act;
  if (r.mode === 'dock') { r.v = 0; if (act || input.y > 0.4) { r.mode = 'start'; r.T = 0; r.crouch = 0; r.events.push({ kind: 'go' }); } return r; }
  if (r.mode === 'done') { r.v *= Math.exp(-dt * 1.2); r.s += r.dir * r.v * dt; r.y = Math.max(-0.9, r.y - dt * 0.5); return r; }
  if (r.mode === 'swim') {
    r.v *= Math.exp(-dt * 2.6); r.s = clamp(r.s + r.dir * r.v * dt, CABLE.from - 6, CABLE.to + 6);
    // (an obstacle lies there: swum clear of it)
    for (const o of OBSTACLES) if (Math.abs(r.s - o.s) < o.length / 2 + 1 && Math.abs(r.u - o.u) < o.half + 0.7) r.u += (o.u > 0 ? -1 : 1) * dt * 2.4;
    if (r.T > W.swim) { r.mode = 'start'; r.T = 0; r.events.push({ kind: 'pulled' }); }
    return r;
  }
  if (r.mode === 'start') {
    const k = clamp(r.T / W.start, 0, 1);
    r.v = r.ask * k * k * (3 - 2 * k); r.y = k < 0.5 ? r.y + (-0.28 - r.y) * Math.min(1, dt * 7) : r.y * Math.exp(-dt * 6);
    r.s += r.dir * r.v * dt; r.u *= Math.exp(-dt * 0.8);
    if (k >= 1) { r.mode = 'ride'; r.y = 0; }
    ends(r); return r;
  }
  if (r.mode === 'turn') {
    // the carrier has turned round: one coasts on, sinks in a little, swings round and is off the other way
    const k = r.T / W.round;
    r.v = r.ask * Math.cos(Math.PI * clamp(k, 0, 1)); r.y = -0.22 * (1 - Math.abs(r.v) / r.ask);
    r.u += (r.side * 2.4 * Math.sin(Math.PI * k) - r.u) * Math.min(1, dt * 2); r.vu = 0; r.s += r.dir * r.v * dt;
    if (k >= 1) { r.dir = -r.dir; r.v = r.ask; r.mode = 'ride'; r.T = 0; r.y = 0; }
    return r;
  }

  const st = clamp(input.steer || 0, -1, 1), s0 = r.s;
  if (r.mode === 'ride') {
    r.ask = clamp(r.ask + clamp(input.y || 0, -1, 1) * W.ask * dt, W.slow, W.fast);
    r.v += (r.ask * (1 - 0.05 * Math.abs(st)) - r.v) * Math.min(1, dt * 1.6);
    const out = st * r.dir, away = out * r.u >= -0.6 || Math.abs(r.u) < 1.2;
    r.vu += (out * W.cut - r.u * W.home - Math.sign(r.u) * Math.max(0, Math.abs(r.u) - W.far) * W.wall - r.vu * W.damp) * dt; r.u += r.vu * dt;
    if (st) r.side = Math.sign(out);
    r.load = clamp(r.load + (away && Math.abs(st) > 0.3 ? W.load * Math.abs(st) : -W.slack) * dt, 0, 1);
    r.crouch = act ? clamp(r.crouch + W.crouch * dt, 0, 1) : r.crouch;
    r.s += r.dir * r.v * dt;
    ground(r, s0, let_go);
    if (r.mode === 'ride') { if (let_go && r.crouch > 0.12 && !r.onKicker) { const load = r.load; launch(r, 'edge', W.ollie + W.legs * r.crouch + W.rope * load); r.events.push({ kind: 'pop', load }); } else if (!act) r.crouch = Math.max(0, r.crouch - dt * 5); }
    r.yaw += (-r.vu * r.dir * -0.05 + st * 0.35 - r.yaw) * Math.min(1, dt * 7);
  } else if (r.mode === 'air') {
    const a = r.air, f = clamp(input.y || 0, -1, 1);
    a.time += dt; r.vy -= W.g * dt; r.y += r.vy * dt; a.peak = Math.max(a.peak, r.y - Math.min(a.y0, 0.6));
    // (nothing held: the turn runs out and comes to rest pointing along)
    const ease = (v, target, at, unit) => (target ? v + (target - v) * Math.min(1, dt * W.turn) : v * Math.exp(-dt * 7) + clamp(Math.round(at / unit) * unit - at, -0.7, 0.7) * dt * 17);
    a.spinV = ease(a.spinV, st * W.spin, a.spin, Math.PI); a.flipV = ease(a.flipV, f * W.flip, a.flip, TAU); a.spin += a.spinV * dt; a.flip += a.flipV * dt;
    a.holding = act && a.time > 0.15; if (a.holding) a.grab += dt;
    r.vu += (-r.u * 0.5 - r.vu * 0.4) * dt; r.u = clamp(r.u + r.vu * dt, -14, 14); r.s += r.dir * r.v * dt;
    ground(r, s0, false);
  } else if (r.mode === 'rail') {
    const q = r.rail, { o } = q;
    q.time += dt; const want = (input.y || 0) < -0.4 ? 1 : 0; q.across += clamp(want - q.across, -W.across * dt, W.across * dt);
    q.balV += ((o.tip * (1 + 0.25 * q.across)) * q.bal + W.wobble * (Math.sin(q.time * 5.1 + q.seed) * 0.6 + Math.sin(q.time * 8.7 + q.seed * 2) * 0.4) + st * W.hold - q.balV * W.railDamp) * dt; q.bal += q.balV * dt;
    r.v += (r.ask * 0.94 - r.v) * Math.min(1, dt); r.s += r.dir * r.v * dt; r.u += (o.u - r.u) * Math.min(1, dt * 5); r.vu = 0;
    q.m += r.v * dt; q.acrossM += r.v * dt * q.across; r.yaw = q.across * Math.PI / 2 * r.side;
    r.crouch = act ? clamp(r.crouch + W.crouch * dt, 0, 1) : r.crouch;
    const top = obstacleTop(o, r.s, o.u);
    if (Math.abs(q.bal) > 1) { r.u = o.u + Math.sign(q.bal) * r.dir * (o.half + 0.9); return crash(r, 'balance'), r; }
    if (!(top >= 0)) { r.y = 0; getOff(r, 0); } else { r.y = top; if (let_go && r.crouch > 0.12) getOff(r, r.crouch); }
  }
  ends(r);
  return r;
}
/** What lies under the board: the water, a ramp, the kicker, an obstacle's side */
function ground(r, s0, let_go) {
  const W = WAKE;
  for (const o of OBSTACLES) {
    const a = o.s - o.length / 2, b = o.s + o.length / 2, top = obstacleTop(o, r.s, clamp(r.u, o.u - o.half, o.u + o.half)), beside = Math.abs(r.u - o.u) - o.half;
    if (Number.isNaN(top)) {
      // over the kicker's lip in this step
      if (r.onKicker === o && r.mode === 'ride') {
        const k = r.popS == null ? (r.held ? 0.15 : 0) : clamp(1 - (b - r.popS) / W.window, 0, 1);
        const slope = o.h * 1.45 / o.length;
        launch(r, 'kicker', r.v * slope + W.legs * Math.max(r.crouch, k * 0.8) + W.lip * k); r.air.lip = k; r.events.push({ kind: 'lip', k });
      }
      continue;
    }
    if (beside > 0.25) continue;
    if (o.kind === 'kicker') {
      if (r.onKicker === o) { r.y = top; if (let_go && r.crouch > 0.12) r.popS = r.s; if (beside > 0) { r.onKicker = null; launch(r, 'drop', 0.5); } return; }
      if (r.y >= top - 0.35 && (r.mode === 'ride' || r.y <= top + 0.02)) { if (r.dir < 0) return crash(r, 'behind'); if (r.mode === 'air' && r.vy > 0) return; if (r.mode === 'air') { land(r); if (r.mode !== 'ride') return; } r.onKicker = o; r.y = top; r.popS = null; if (r.s - a < 2.5) r.events.push({ kind: 'ramp', o }); return; }
      if (r.y < top - 0.35) return crash(r, r.dir < 0 ? 'behind' : 'side');
      return;
    }
    if (r.y > top + 0.02 || (r.mode === 'air' && r.vy > 0 && r.y > top - 0.3)) return;
    if (r.y >= top - 0.4) return getOn(r, o);
    return crash(r, 'side');
  }
  if (r.mode === 'air' && r.y <= 0) land(r); else if (r.mode === 'ride') r.y = 0;
}
/** At either end: the chain is banked, the carrier turns round */
function ends(r) {
  if (r.dir > 0 ? r.s < CABLE.to : r.s > CABLE.from) return;
  if (r.mode === 'air') { r.v = Math.max(3, r.v * 0.985); if (Math.abs(r.s - (r.dir > 0 ? CABLE.to : CABLE.from)) < 5) return; land(r); if (r.mode === 'swim') return; }
  if (r.mode === 'swim') return;
  if (r.rail) getOff(r, 0);
  const got = chainWorth(r);
  r.total += got; r.bestChain = Math.max(r.bestChain, got); r.passes++;
  r.events.push({ kind: 'bank', points: got, n: r.chain?.n || 0, mult: r.chain?.mult || 1, pass: r.passes });
  r.chain = null; r.air = null; r.load = r.crouch = 0; r.y = 0; r.yaw = 0; r.T = 0; r.side = r.u >= 0 ? 1 : -1;
  if (r.passes >= r.of) { r.mode = 'done'; r.events.push({ kind: 'done' }); } else r.mode = 'turn';
}

/** The way the rider looks (world heading, rad): along the line, round at the turns */
export const wakeHeading = (r) => CABLE.heading + (r.dir > 0 ? 0 : Math.PI) + (r.mode === 'turn' ? r.side * r.dir * Math.PI * clamp(r.T / WAKE.round, 0, 1) : clamp(r.vu * r.dir / Math.max(4, r.v), -0.6, 0.6) * (r.mode === 'ride' ? 1 : 0.6));

// --- Somebody who can ride ---------------------------------------------------------------------------------------------------------------
/** skill 0 … 1: how far the hands are off, how much is dared; for the rider at the bay, and the tests that set the medals */
export function wakeBot({ skill = 0.7, rand = Math.random } = {}) { return { skill, rand, pass: -1, plan: [], out: { steer: 0, y: 0, act: false }, trick: null, slip: 0 }; }
function planPass(b, r) {
  const p = b.rand, dare = b.skill, tricks = [[1, 0], [-1, 0], [0, 0, 1], [2, 0], [0, -1], [-2, 0], [0, 1], [3, 0], [1, -1]], pick = () => tricks[Math.min(tricks.length - 1, Math.floor(p() * (2 + dare * 7.5)))];
  const rail = (id) => ({ kind: 'rail', o: OBSTACLES.find((o) => o.id === id), across: p() < dare * 0.8 }), edge = (s, side = p() < 0.5 ? 1 : -1) => ({ kind: 'edge', s, side, trick: pick() }); // (towards what comes next)
  const far = p() < 0.25 + dare * 0.4 ? 'tube' : 'rooftop', side = far === 'tube' ? 1 : -1;
  b.plan = r.dir > 0 ? [edge(24, 1), { kind: 'kicker', o: OBSTACLES[0], trick: pick() }, rail(far), edge(158)] : [edge(168, side), rail(far), edge(97, -1), rail('box'), edge(26)];
  b.plan = b.plan.filter(() => p() > (1 - dare) * 0.55);
}
/** (how much too late the hands let go of a turn; now and then not at all) */
const slip = (b) => (b.rand() < (1 - b.skill) * 0.3 ? -9 : (1 - b.skill) * (b.rand() * 1.4 - 0.7));
export function thinkWake(b, r) {
  const o = b.out; o.steer = 0; o.y = 0; o.act = false;
  if (r.mode === 'dock') { o.act = r.T > 0.6; return o; }
  if (b.pass !== r.passes && r.mode === 'ride') { b.pass = r.passes; planPass(b, r); }
  if (r.mode === 'air') {
    const a = r.air, t = b.trick || [0, 0], left = (r.vy + Math.sqrt(Math.max(0, r.vy * r.vy + 2 * WAKE.g * Math.max(0, r.y)))) / WAKE.g, want = t[0] * Math.PI, roll = t[1] * TAU;
    if (Math.abs(want) - Math.abs(a.spin) > 0.75 + b.slip) o.steer = Math.sign(want);
    if (Math.abs(roll) - Math.abs(a.flip) > 0.7 + b.slip) o.y = Math.sign(roll);
    o.act = (!!t[2] || b.skill > 0.8) && a.time > 0.2 && left > 0.35;
    return o;
  }
  if (r.mode === 'rail') { const q = r.rail; o.steer = clamp(-(q.bal * 1.6 + q.balV * 0.5) * (0.55 + 0.6 * b.skill) + (1 - b.skill) * 0.5 * Math.sin(r.t * 2.3 + b.pass), -1, 1); if (b.plan[0]?.across && q.time > 0.4) o.y = -1; b.onRail = true; return o; }
  if (b.onRail) { b.onRail = false; b.plan.shift(); }
  if (r.mode !== 'ride') return o;
  const ahead = (s) => (s - r.s) * r.dir;
  while (b.plan.length && ahead(b.plan[0].kind === 'edge' ? b.plan[0].s : b.plan[0].o.s) < -3) b.plan.shift();
  const p = b.plan[0];
  if (!p) return o;
  // (between the obstacles, clear of those one does not mean to ride)
  const to = (u) => { o.steer = clamp(((u - r.u) * 0.55 - r.vu * 0.45 + u * WAKE.home / WAKE.cut) * r.dir, -1, 1); };
  if (p.kind === 'edge') {
    const d = ahead(p.s);
    if (d > r.v * 1.25) to(0); else { o.steer = p.side * r.dir; o.act = d > 0; if (d <= 0) { b.trick = p.trick; b.slip = slip(b); b.plan.shift(); } }
    return o;
  }
  to(p.o.u + (1 - b.skill) * 0.9 * Math.sin(p.o.s + r.passes * 3));
  if (p.kind === 'kicker' && r.onKicker) { const d = p.o.s + p.o.length / 2 - r.s; o.act = d > 0.5 + (1 - b.skill) * 2.2; b.trick = p.trick; b.slip = slip(b); }
  return o;
}
