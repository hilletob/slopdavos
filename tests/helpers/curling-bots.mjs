import { CURL, ME, call, createMatch, lineNow, stepCurling, turnOf } from '../../js/missions-data-curling.js';

// tests/helpers/curling-bots.mjs — curlers who follow the skip's suggestion: `hand` how far off the weight they let go (power),
// `eye` how much of the sway they wait out (0..1), `sweeps` whether they listen to the skip's calls
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
function rng(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

export function playCurling({ seed = 1, hand = 0, eye = 1, sweeps = true, blind = false } = {}) {
  const g = createMatch(seed), rand = rng(seed * 53 + 11), dt = 1 / 60;
  let off = 0, n = 0, was = null, pause = 0;
  while (!g.over && n++ < 60 * 900) {
    const input = { hold: false };
    if (g.phase === 'aim') {
      if (was !== 'aim') { off = gauss(rand) * hand; pause = 0.4; if (blind) { g.spot.s = 17.4; g.spot.t = 0; g.hit = false; } }
      if ((pause -= dt) < 0) {
        const want = lineNow(g).power + off;
        input.hold = !(g.charging && Math.abs(g.charge - want) < 0.012 && (Math.abs(g.sway) < CURL.sway * (1.15 - eye) || g.holdT > 6));
      }
    } else if (g.phase === 'slide' && turnOf(g) === ME && sweeps) input.hold = call(g) === 'sweep';
    was = g.phase;
    stepCurling(g, input, dt);
    g.events.length = 0;
  }
  return g;
}
