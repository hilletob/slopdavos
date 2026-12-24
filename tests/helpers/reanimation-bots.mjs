import { BEAT, CPR, arrive, clearOf, createHeart, stepHeart } from '../../js/missions-data-reanimation.js';

// Players for the heart alarm: `skill` 0..1 (how close to the beat, how quick to see the crowd and the device)
const DT = 1 / 60;
export function heartBot(g, skill = 1, { rnd = Math.random } = {}) {
  let beat = -1, at = 0, hold = false, until = 0.66, seen = 0;
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  return () => {
    const inp = { press: false, hold: false, left: false, right: false, act: false };
    if (g.phase === 'set') {
      hold = false;
      const next = Math.max(g.beatDone + 1, Math.floor((g.clock + BEAT * 0.5) / BEAT));
      if (next !== beat && next >= 0) { beat = next; at = next * BEAT + gauss() * (0.03 + 0.2 * (1 - skill)); if (rnd() < 0.1 * (1 - skill)) at = 1e9; }
      if (g.clock >= at && next >= 0) { inp.press = true; at = 1e9; }
    } else { beat = -1; at = 1e9; }
    if (g.phase === 'breath') { if (!hold && g.gap <= 0 && !g.blowing) { hold = true; until = 0.66 + gauss() * 0.4 * (1 - skill); } if (hold && g.breath >= until) hold = false; inp.hold = hold; }
    const K = g.crowd, eye = 0.55 + 0.35 * (1 - skill);
    if (K.cool <= 0 && rnd() < DT * (3 + 9 * skill)) { if (K.l > eye) inp.left = true; else if (K.r > eye) inp.right = true; else if (g.phase === 'clear' && !clearOf(g)) inp[K.l > K.r ? 'left' : 'right'] = true; }
    if (K.asked && !K.helper && skill > 0.35 && g.t > CPR.crowd.helperAt + 3) inp.act = true;
    if (g.phase === 'clear') { seen += DT; if (clearOf(g) && seen > 0.6 + (1 - skill) * 2.5) { inp.act = true; seen = 0; } } else seen = 0;
    return inp;
  };
}
export function playHeart(skill = 1, { driveS = 85, limit = 400, rnd = Math.random } = {}) {
  const g = createHeart(), log = {};
  arrive(g, driveS);
  const bot = heartBot(g, skill, { rnd });
  while (!g.done && g.reserve > 0 && g.t < limit) { stepHeart(g, DT, bot()); for (const e of g.events) { const k = e.how || e.kind; log[k] = (log[k] || 0) + 1; } g.events.length = 0; }
  return { g, log };
}
