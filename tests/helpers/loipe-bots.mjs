import { linePoint } from '../../js/missions-data-sport.js';
import { BEND, LOIPE, LOIPE_MISSION, TRAIL, createShift, crossingAt, snowAt, stepShift } from '../../js/missions-data-loipe.js';

// tests/helpers/loipe-bots.mjs — groomers on the Dischma trail with the snowcat's pace, turning and the tiller's second and a
// half: `wander` m they stray from the line, `heeds` what they look after ('pace', 'cross', 'bend', 'skier'), `late` s they are late
export function groom({ wander = 0, heeds = ['pace', 'cross', 'bend', 'skier'], late = 0, kmh = 16, onStep = null } = {}) {
  const g = createShift(), st = LOIPE_MISSION.start, cat = { x: st.x, z: st.z, heading: st.heading, speed: 0, tiller: false, setter: true }, dt = 1 / 30;
  let lift = 1, up = false;
  while (!g.done && g.t < 1200) {
    const v = Math.max(1, cat.speed), look = g.front + 5 + v * 0.8, p = linePoint(TRAIL, look), off = wander * Math.sin(g.t * 0.45) + wander * 0.5 * Math.sin(g.t * 1.13);
    const a = Math.atan2(p.x + p.dz * off - cat.x, p.z - p.dx * off - cat.z), e = Math.atan2(Math.sin(a - cat.heading), Math.cos(a - cat.heading));
    cat.heading += Math.max(-0.95, Math.min(0.95, e * 2.2)) * dt;
    const reach = v * 1.6 - v * late, over = heeds.includes('cross') && (crossingAt(g.s + reach, 0) || crossingAt(g.s + reach * 0.5, 0) || crossingAt(g.s, 0));
    up = !!over; lift += Math.max(-dt / 1.5, Math.min(dt / 1.5, (up ? 1 : 0) - lift)); cat.tiller = lift < 0.12;
    cat.setter = !(heeds.includes('bend') && g.s > BEND[0] - 3 && g.s < BEND[1]);
    const [lo, hi] = LOIPE.pace[snowAt(g.s + v * 0.5)], skier = heeds.includes('skier') && g.skiers.find((o) => !o.done && o.s - g.front < LOIPE.wide + 4 + v * v * 0.12);
    const want = (skier ? 6.5 : heeds.includes('pace') ? (lo + hi) / 2 : kmh) / 3.6;
    cat.speed += Math.max(-5 * dt, Math.min(2.4 * dt, want - cat.speed));
    cat.x += Math.sin(cat.heading) * cat.speed * dt; cat.z += Math.cos(cat.heading) * cat.speed * dt;
    stepShift(g, cat, dt); onStep?.(g, cat);
    g.events.length = 0;
  }
  return g;
}
