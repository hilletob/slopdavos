import { CHASE, FORKS, LEGS, LOOP, SPUERHUND_MISSION, TONI, TRACK, VERFOLGUNG_MISSION, stepChase, stepTrack } from '../../js/missions-data-polizei.js';
import { trailAt, trailBend } from '../../js/missions-data-wef.js';

// Players for the two calls of the police, to try the rules and set the medals: `skill` 0..1

const DT = 1 / 60;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mulberry = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Where the patrol wants to be: { lat, v }, from what it sees `skill` well */
export function chaseBot(g, skill = 1, rnd = Math.random) {
  let wait = 0, plan = { lat: 0, v: 20 };
  return () => {
    if ((wait -= DT) > 0) return plan;
    wait = 0.08 + 0.45 * (1 - skill) * rnd();
    const me = g.me, S = g.strips[g.strip], gap = g.s - me.s, pass = g.flats >= 2;
    if (gap < 1.5 && gap > -30) { // (past him, or beside: in front, on his side, slower than he is)
      const ahead = -gap;
      if (g.v < 5.5 && ahead > 4.8) return (plan = { lat: g.lat, v: g.v < 2.2 ? 0 : g.v - 2.4 });
      return (plan = ahead < 5.4 ? { lat: ahead > 4.7 ? g.lat : g.me.lat, v: g.v + 4 } : { lat: clamp(g.lat + g.vlat * 0.35 * skill, -2.4, 2.4), v: Math.max(0, g.v - (1.5 + 2.5 * skill)) });
    }
    if (S?.state === 'laid' && S.s - g.s < 150 && skill > 0.25) return (plan = { lat: -S.side * 1.7, v: g.v + clamp((gap - 4.9) * 0.9, -4, 9) }); // (the free half, close behind him)
    if (pass && gap < 24) { return (plan = { lat: clamp(g.lat + (g.lat > 0 ? -2.3 : 2.3), -2.6, 2.6), v: g.v + (Math.abs(me.lat - g.lat) > 1.95 || gap > 8 ? 6 : 0) }); }
    return (plan = { lat: g.lat * 0.4, v: g.v + clamp((gap - (9 + 12 * (1 - skill))) * 0.5, -6, 14) });
  };
}
export function playChase({ skill = 1, seed = 1, traffic = true, log = null } = {}) {
  const m = VERFOLGUNG_MISSION, st = m.createState(), g = st.game, rnd = mulberry(seed), bot = chaseBot(g, skill, rnd), me = { s: CHASE.start, lat: 0, v: 0, ok: true };
  const others = traffic ? Array.from({ length: 26 }, (_, i) => ({ s: 320 + i * 205 + rnd() * 90, lat: 1.9 + rnd() * 0.7, v: 2.5, half: 0.9 })) : [];
  g.on = true;
  while (!g.caught && !g.lost && g.t < CHASE.timeLimit) {
    const p = bot(), bend = trailBend(LOOP, me.s + me.v, 18), top = Math.min(30, bend > 2e-3 ? Math.sqrt((5 + 2.4 * skill) / bend) : 99), want = clamp(p.v, 0, top);
    me.v += clamp(want - me.v, -9 * DT, 5 * DT);
    let lat = p.lat, crash = false;
    for (const o of others) { const d = o.s - me.s; if (d > -4 && d < 26 && Math.abs(lat - o.lat) < 2.1) lat = o.lat - 2.3; if (Math.abs(d) < 4.4 && Math.abs(me.lat - o.lat) < 1.8 && !o.hit) { o.hit = true; crash = true; me.v *= 0.6; } }
    me.lat += clamp((lat - me.lat) * 3, -1, 1) * Math.min(2.6 + skill, me.v * 0.3 + 0.2) * DT;
    const along = me.s - g.s;
    if (Math.abs(along) < CHASE.long && Math.abs(me.lat - g.lat) < CHASE.wide - 0.1) { if (along < 0) { me.s = Math.min(me.s, g.s - CHASE.long); me.v = Math.min(me.v, g.v); } else me.lat += Math.sign(me.lat - g.lat || 1) * 0.02; }
    me.s += me.v * DT;
    for (const o of others) o.s += o.v * DT;
    stepChase(g, DT, { me: { ...me }, others, blue: true, crash }); log?.(g); g.events.length = 0;
  }
  return { score: m.score(st), t: g.t, caught: g.caught, lost: g.lost, flats: g.flats, rams: g.rams, crashes: g.crashes, best: g.best, strips: g.strips.map((s) => s.state[0]).join(''), st };
}

/** The handler: where to walk, when to call */
export function trackBot(g, skill = 1, rnd = Math.random) {
  let wait = 0, react = 0, pick = -1, at = -1;
  const out = { x: 0, z: 0, go: false, hold: false, v: 0 };
  return (me) => {
    out.go = false; out.hold = false;
    if (g.lure && !g.lure.gone) { if (g.lure.t > 0.35 + (1 - skill) * 1.7 * (react ||= 0.5 + rnd())) out.go = true; } else react = 0;
    if (g.found) { Object.assign(out, { x: TONI.x + 0.8, z: TONI.z + 0.8, v: 5 }); out.hold = Math.hypot(me.x - TONI.x, me.z - TONI.z) < TRACK.findR; return out; }
    if (g.mode === 'fork') {
      const f = FORKS[g.leg];
      if (at !== g.leg * 10 + g.tried) { at = g.leg * 10 + g.tried; pick = -1; wait = 0; }
      if (pick < 0) { const right = f.arms.findIndex((a) => a.right); if (g.seen[right] || skill < 0.3 || g.seen.every(Boolean)) { wait += DT; if (wait > 0.5 + 1.5 * (1 - skill)) { const open = f.arms.map((_, i) => i).filter((i) => !g.shut[i]); pick = rnd() < 0.35 + 0.65 * skill ? right : open[Math.floor(rnd() * open.length)]; } } Object.assign(out, { x: f.x, z: f.z, v: Math.hypot(me.x - f.x, me.z - f.z) > 1.5 ? 4 : 0 }); return out; }
      const p = trailAt(f.arms[pick].way, 9); Object.assign(out, { x: p.x, z: p.z, v: 4 }); return out;
    }
    if (g.mode === 'false') { const f = FORKS[g.leg]; Object.assign(out, { x: f.x, z: f.z, v: g.shut[g.arm] ? 4.5 : 0 }); return out; }
    // behind the dog, the leash as it should be
    const L = g.leash, best = 4.8 + (rnd() - 0.5) * 2 * (1 - skill);
    wait = 0;
    const p = trailAt(LEGS[g.leg], Math.max(0, g.s - L * 0.6)); void p;
    Object.assign(out, { x: g.x, z: g.z, v: clamp(g.v + (L - best) * (0.5 + skill), 0, 6.5) });
    if (g.askAt >= 0 && skill > 0.5 && L < 7.4) { out.hold = true; }
    return out;
  };
}
export function playTrack({ skill = 1, seed = 1 } = {}) {
  const m = SPUERHUND_MISSION, st = m.createState(), g = st.game, rnd = mulberry(seed), bot = trackBot(g, skill, rnd), me = { x: m.start.x, z: m.start.z };
  g.on = true;
  while (!g.done && g.warm > 0) {
    const o = bot(me), d = Math.hypot(o.x - me.x, o.z - me.z), v = Math.min(o.v, 5.2);
    if (d > 0.4) { me.x += ((o.x - me.x) / d) * v * DT; me.z += ((o.z - me.z) / d) * v * DT; }
    stepTrack(g, DT, { x: me.x, z: me.z, go: o.go, hold: o.hold }); g.events.length = 0;
  }
  return { score: m.score(st), t: g.t, found: g.found, warm: g.warm, right: g.right, wrong: g.wrong, lures: g.lures, best: g.best, asked: g.asked, st };
}
