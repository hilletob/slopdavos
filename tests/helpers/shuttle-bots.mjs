import { HOLD, LEGS, SHUTTLE_MISSION, SHUTTLE_PADS, ZONE } from '../../js/missions-data-shuttle.js';
import { Pilot, mulberry } from './rega-bots.mjs';

// Pilots for the VIP shuttle, to try its rules and set the medals: `skill` 0..1; `straight`: through the closed airspace; `hasty`: off without the tower's word
const DT = 1 / 60;
export function playShuttle({ skill = 1, seed = 1, straight = false, hasty = false, waits = true, limit = 900 } = {}) {
  const m = SHUTTLE_MISSION, st = m.createState(), g = st.game, rnd = mulberry(seed), h = new Pilot(m.start, skill), events = [];
  let i = 0, t = 0, view = null, round = false, off = { x: 0, z: 0 };
  for (; t < limit; t += DT) {
    const leg = LEGS[g.leg], to = SHUTTLE_PADS[leg.to];
    if (g.stage === 'fly') {
      const wait = leg.hold && !g.held && waits, d = Math.hypot(h.x - to.x, h.z - to.z);
      // (round the ring in the east: over the Dischma's mouth)
      if (leg.hold && !straight && !round) { const via = { x: ZONE.x + ZONE.r + 260, z: ZONE.z + 330 }; if (h.fly(via, { agl: 90, gentle: skill > 0.5 }) < 160) round = true; }
      else if (wait) h.fly(HOLD, { agl: 60, gentle: skill > 0.7, most: Math.hypot(h.x - HOLD.x, h.z - HOLD.z) < 60 ? 0 : 60 });
      else h.fly({ x: to.x + off.x, z: to.z + off.z }, { agl: d < 7 ? 0 : d < 130 ? 22 : 80, gentle: skill > 0.5 && d > 60 });
    } else if (g.stage === 'board' && (g.cleared || hasty)) { h.fly(SHUTTLE_PADS[leg.from], { agl: 8 }); off = { x: (rnd() - 0.5) * (1 - skill) * 9, z: (rnd() - 0.5) * (1 - skill) * 9 }; }
    else { h.speed = 0; h.vs = 0; }
    const ctx = { ...h.frame(t * 1000), t: t * 1000, dt: DT };
    m.update(ctx, st);
    events.push(...g.events.splice(0).map((e) => e.kind));
    view = m.objectives[i].check(ctx, st);
    if (view.fail) return { fail: view.fail, t, g, events, points: m.score(st) };
    if (view.done && ++i >= m.objectives.length) break;
  }
  return { done: i >= m.objectives.length, t, g, events, points: m.score(st), st };
}
