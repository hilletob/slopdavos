import { TBAR, callSingle, createLift, danger, frontReady, hangerAt, letGo, need, pointOut, setRope, stepLift, takeBar } from '../../js/missions-data-tbar.js';

// tests/helpers/tbar-bots.mjs — attendants of different care: `jitter` s off the best moment to let go, `react` s until they see what is needed,
// `minds` which needs they look after, `pace` the notch they run the rope at when nothing speaks against it
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
function rng(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

export function workLift({ seed = 1, jitter = 0, react = 0.5, minds = ['stop', 'slow', 'single', 'strap'], pace = 2 } = {}) {
  const g = createLift(seed), rand = rng(seed * 31 + 9), dt = 1 / 60;
  let at = gauss(rand) * jitter, bar = 0, seen = null, since = 0, rope = 0;
  while (!g.done) {
    if (g.next !== bar) { bar = g.next; at = gauss(rand) * jitter; }
    const n = need(g), what = n && minds.includes(n) ? n : null;
    if (what !== seen) { seen = what; since = 0; } else since += dt;
    rope = Math.max(0, rope - dt);
    if (what && since >= react) {
      if (what === 'single') callSingle(g); else if (what === 'strap') pointOut(g); else if (rope <= 0) { if (what === 'stop' ? g.notch > 0 : g.notch > 1) { setRope(g, -1); rope = 0.16; } }
    } else if (!what && rope <= 0 && !danger(g)) {
      const kids = g.lane[0]?.kind === 'kids' && minds.includes('slow'), want = kids ? 1 : pace;
      if (g.notch !== want && since > react * 0.6) { setRope(g, Math.sign(want - g.notch)); rope = 0.2; }
    }
    const h = hangerAt(g, g.hold?.bar ?? g.next);
    if (g.hold) { if (h >= 1 + at * Math.max(g.v, 1) && g.hold.t > TBAR.pull * 0.9) letGo(g); } else if (h > -2.9 && frontReady(g) && !(what && what !== 'stop')) takeBar(g);
    stepLift(g, dt);
    g.events.length = 0;
  }
  return g;
}
