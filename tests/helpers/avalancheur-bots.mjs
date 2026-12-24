import { AVA, POST, blockedSlope, createBlasting, elevationFor, fire, flight, stepBlasting } from '../../js/missions-data-avalancheur.js';

// tests/helpers/avalancheur-bots.mjs — bots at the Avalancheur: `know` how much of the wind's push they allow for (1: all of
// it, 0: none), `noise` m their aim is off, `think` s they take to aim, `order` the slopes, `low` m they aim below the crown
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
function rng(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

export function playBlasting(groundAt, { seed = 1, know = 1, noise = 0, think = 4, order = [1, 2, 3, 7, 6, 5, 4], low = 0, blind = false } = {}) {
  const g = createBlasting(groundAt, seed), rand = rng(seed * 77 + 5);
  let wait = think;
  const dt = 1 / 30;
  while (!g.over && g.t < 400) {
    if (!g.shell && g.reload <= 0) {
      wait -= dt;
      if (wait <= 0) {
        const blocked = blind ? null : blockedSlope(g);
        const s = order.map((id) => g.slopes[id - 1]).find((q) => q.left > 0 && q !== blocked);
        if (s) {
          const aim = { x: s.x + s.down.x * low, z: s.z + s.down.z * low };
          let yaw = Math.atan2(aim.x - POST.x, aim.z - POST.z), elev = elevationFor(groundAt, aim);
          for (let i = 0; i < 4; i++) { // (against the wind: the difference between the two flights, taken off)
            const a = flight(groundAt, yaw, elev), b = flight(groundAt, yaw, elev, g.wind);
            const t = { x: aim.x - (b.x - a.x) * know, z: aim.z - (b.z - a.z) * know };
            yaw = Math.atan2(t.x - POST.x, t.z - POST.z); elev = elevationFor(groundAt, t) ?? elev;
          }
          const D = Math.hypot(aim.x - POST.x, aim.z - POST.z);
          fire(g, yaw + (gauss(rand) * noise) / D, elev + (gauss(rand) * noise) / (D * 2.2));
        }
        wait = think;
      }
    }
    stepBlasting(g, dt);
    g.events.length = 0;
  }
  return g;
}
export const LIMIT = AVA.limitS;
