import { DOOR, FIRE, HYDRANT, arrive, createScene, doorOpen, fireCells, jetReach, stepScene, burning } from '../../js/missions-data-feuerwehr.js';

// Players for the fire: `skill` 0..1 (how well they aim, how soon they see what matters), `hydrant`: when they go for it
const DT = 1 / 60, CELLS = fireCells();
export function fireBot(g, skill = 1, { rnd = Math.random, hydrant = 0.55, rescue = true } = {}) {
  let aim = null, target = null, think = 0;
  const go = (inp, x, z, stop) => { const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz); if (d > stop) { inp.x = dx / d; inp.z = dz / d; } return d; };
  // (round the barn's south-west corner)
  const via = (x, z) => (g.x < -1110.5 !== x < -1110.5 && Math.min(g.z, z) < 1757 ? { x: -1111.5, z: 1757.5 } : { x, z });
  return () => {
    const inp = { x: 0, z: 0, spray: false, hold: false, hit: aim };
    const door = CELLS.filter((c) => c.door && g.heat[c.i] > 0);
    if (!g.hydrant && g.tank < hydrant && (g.tank < 0.03 || g.person !== 'inside' || !rescue || door.length === 0)) { const q = via(HYDRANT.x, HYDRANT.z); if (go(inp, q.x, q.z, 1.4) < 2.2 && q.x === HYDRANT.x) inp.hold = true; return inp; }
    if (rescue && g.person === 'inside' && doorOpen(g) && skill > 0.15) { const q = via(DOOR.x, DOOR.z); if (go(inp, q.x, q.z, 1.2) < 2.1) inp.hold = true; return inp; }
    if ((think -= DT) <= 0) {
      think = 0.25 + (1 - skill) * 1.1;
      const nests = (g.nests || []).filter((n) => n.left > 0), hot = CELLS.filter((c) => g.heat[c.i] > 0);
      const score = (c) => g.heat[c.i] + (c.door && g.person === 'inside' && rescue ? 1.2 * skill : 0) + (target?.i === c.i ? 0.5 : 0) - (c.y > -25 ? 0.15 : 0);
      target = hot.length ? hot.sort((a, b) => score(b) - score(a))[0] : nests[0] || null;
      // (a good one wets what is about to break out)
      const wave = g.waveT >= 0 && skill > 0.7 ? FIRE.waves[g.wave].cells.filter((i) => g.wet[i] < FIRE.holds + 0.08 && g.heat[i] <= 0) : [];
      if (wave.length && !(rescue && g.person === 'inside')) target = CELLS[wave[0]];
      if (target) { const e = (1 - skill) * 1.5; aim = { x: target.x + (rnd() - 0.5) * e, y: target.y + (rnd() - 0.5) * e, z: target.z + (rnd() - 0.5) * e }; }
    }
    if (!target) return inp;
    // a place to spray from: before the target's face, inside the throw, out of the worst heat
    const S = target.face === 'W' || (target.face === undefined && target.x < -1108.4) ? { x: -1117.5, z: 1749 } : { x: Math.min(-1097, Math.max(-1107, target.x)), z: 1764 };
    const q = via(S.x, S.z), far = Math.hypot(target.x - g.x, target.z - g.z);
    if (g.hot > 0.8) { inp.x = q.x - g.x || 0.1; inp.z = q.z - g.z + 2; } else if (far > jetReach(g) - 2.5 || q.x !== S.x) go(inp, q.x, q.z, 1); else if (Math.hypot(S.x - g.x, S.z - g.z) > 5) go(inp, q.x, q.z, 3);
    inp.hit = aim; inp.spray = far < jetReach(g);
    return inp;
  };
}
/** The whole fire, from the engine's stop; `driveS`: how long the drive took */
export function playFire(skill = 1, { driveS = 95, limit = 420, ...o } = {}) {
  const g = createScene(), log = {};
  arrive(g, driveS);
  g.x = -1110; g.z = 1766;
  const bot = fireBot(g, skill, o);
  while (!g.done && g.barn > 0 && g.t < limit) {
    stepScene(g, DT, bot());
    for (const e of g.events) log[e.kind] = (log[e.kind] || 0) + 1;
    g.events.length = 0;
  }
  return { g, log, left: burning(g) };
}
export { FIRE };
