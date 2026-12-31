// js/quality-governor.js
// How much of the town this device can draw in time. The profile (js/quality.js: phone, desktop, headset) guards the memory and is
// chosen by what the device is; the level (0 to 3, LEVELS there) guards the pace and is measured: how long the frames take while
// one plays. Too slow for a while: one level down (fewer people and cars, then things drawn less far). Quick for a good while: one up
// again, and never again to a level that has proved too much. Drawing less all the way down and the pace the same: the browser
// holds it there (a phone saving its battery shows 30 pictures a second), and everything is drawn again. The last level is kept for the next start.
// Pure: js/main.js hands in the frames and the clock, takes out the level. tests/quality-governor.test.mjs.

export const GOVERNOR = {
  settle: 25, // s after the start (shaders, streaming, the recorded town) before anything is measured
  window: 5, // s a measurement
  slow: 22, // ms from frame to frame (the middle one of a window): under 45 a second
  crawl: 40, // ms: the game itself slows down below 20 a second (js/main.js clamps its step); then one window is enough
  strikes: 2, // slow windows in a row for a step down
  roomy: 17.5, busy: 7.5, // ms: headroom is frames this quick with this little JavaScript in them
  patience: 60, // s of headroom before a step up
  helped: 0.92, // a step down that has not made the frames at least this much shorter has not helped
  trial: 45, // s after a step up within which a step down means: not again
  gap: 250 // ms: a longer gap is no frame (a hidden tab, a hitch of the browser's)
};
const median = (list) => { const a = [...list].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };

/** The level a device is likely to manage, before anything has been measured: by its cores, its memory, how long a bit of arithmetic
 *  takes (ms: about 12 on a laptop of 2021) */
export function guessLevel({ mobile = false, cores = 8, memory = 8, chore = 12 } = {}) {
  if (mobile) return 3; // (the phone's profile is the spare one already)
  if (cores <= 2 || chore > 70) return 0;
  if (cores <= 4 || memory < 8 || chore > 38) return 1;
  return chore > 24 ? 2 : 3;
}
/** That bit of arithmetic, timed */
export function chore(now = () => performance.now()) {
  const t = now(); let x = 0;
  for (let i = 1; i < 1.6e6; i++) x += Math.sqrt(i) * Math.sin(i);
  return x === 0 ? 0 : now() - t;
}

/** @param {{ level: number, ceiling?: number, G?: object }} o `ceiling`: the highest level that has not proved too much */
export function createGovernor({ level, ceiling = 3, G = GOVERNOR }) {
  let t = 0, gaps = [], work = [], from = 0, strikes = 0, room = 0, raisedAt = -Infinity, descent = null, held = 0; // (where the steps down began; the pace the browser holds)
  const g = {
    level, ceiling, pixels: false, last: null,
    /** The level to keep for the next start: while nothing says yet that drawing less helps, the one before */
    get keep() { return descent ? descent.level : g.level; },
    /** One frame: `gap` ms since the one before, `js` ms of JavaScript in it, `quiet` false: does not count (a map over it, a jump, a
     *  mission's opening). Returns the new { level, pixels } when it changes, else null */
    frame(gap, js, quiet = true) {
      t += gap / 1000;
      if (!quiet || gap > G.gap || t < G.settle) { gaps = []; work = []; from = t; return null; }
      gaps.push(gap); work.push(js);
      if (t - from < G.window || gaps.length < 20) return null;
      const pace = median(gaps), busy = median(work); gaps = []; work = []; from = t;
      g.last = { pace, busy };
      if (held && Math.abs(pace - held) <= held * 0.1) { strikes = room = 0; return null; }
      held = 0;
      if (descent && pace < descent.pace * G.helped) descent = null;
      strikes = pace > G.slow ? strikes + (pace > G.crawl ? G.strikes : 1) : 0;
      room = pace < G.roomy && busy < G.busy ? room + G.window : 0;
      if (strikes >= G.strikes) return down(busy < pace * 0.45, pace);
      if (room >= G.patience && (g.pixels || g.level < g.ceiling)) return up();
      return null;
    }
  };
  // (`gpu`: the JavaScript is not what takes the time. Fewer pixels are the last thing given up, and only then)
  function down(gpu, pace) {
    strikes = room = 0;
    const from = { level: g.level, pixels: g.pixels, ceiling: g.ceiling, pace };
    if (t - raisedAt < G.trial) g.ceiling = Math.max(0, g.level - 1);
    if (g.level > 0) g.level--; else if (gpu && !g.pixels) g.pixels = true; else if (gpu && descent) {
      // (at the bottom, and not a bit quicker)
      ({ level: g.level, pixels: g.pixels, ceiling: g.ceiling } = descent);
      held = pace; descent = null;
      return { level: g.level, pixels: g.pixels };
    } else return null;
    descent ||= from;
    return { level: g.level, pixels: g.pixels };
  }
  function up() {
    room = 0; raisedAt = t; descent = null;
    if (g.pixels) g.pixels = false; else g.level++;
    return { level: g.level, pixels: g.pixels };
  }
  return g;
}

/** What is kept: { v, profile, mode ('auto' | 'ultra' | 'high' | 'medium' | 'low'), level, ceiling }: the level and the ceiling are always the measured
 *  ones, whatever the mode is set to. readSaved: `level` the one to draw, `measured` that one (null: never measured on this profile) */
export const MODES = ['auto', 'ultra', 'high', 'medium', 'low']; // ('ultra': js/quality.js ULTRA, never chosen by itself)
export const FIXED = { ultra: 3, high: 3, medium: 1, low: 0 };
export function readSaved(storage, key, profile) {
  try {
    const s = JSON.parse(storage?.getItem(key) || 'null');
    if (s?.v !== 1 || !MODES.includes(s.mode)) return { mode: 'auto', level: null, measured: null, ceiling: 3 };
    const known = s.profile === profile && [0, 1, 2, 3].includes(s.level);
    return { mode: s.mode, level: s.mode === 'auto' ? (known ? s.level : null) : FIXED[s.mode], measured: known ? s.level : null, ceiling: known && [0, 1, 2, 3].includes(s.ceiling) ? Math.max(s.ceiling, s.level) : 3 };
  } catch { return { mode: 'auto', level: null, measured: null, ceiling: 3 }; }
}
export function save(storage, key, { profile, mode, level, ceiling = 3 }) {
  try { storage?.setItem(key, JSON.stringify({ v: 1, profile, mode, level, ceiling })); } catch { /* storage may be off */ }
}
