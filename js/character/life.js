// js/character/life.js
// What goes on in the people's faces in the game: whoever a line belongs to speaks it (js/hud-kit.js speech() reports every
// one), people near each other look at one another, and a mood comes from what somebody is doing — running, lying in the
// snow, a mission won or lost — unless a mission says better (Figure.feeling, js/mission-people.js; feel() for the player).
// No three.js, no DOM.
export const life = {
  eye: [0, -1e6, 0], // the camera (js/main.js, every frame)
  me: null, // the player's head (world), while they are drawn: [x, y, z]
  line: null, // what is being said: { text, who, until (s), speaker (a figure, once found), n }
  end: null, // the mission that has just ended: { won, until }
  cold: 0, // how cold it is out here, 0 … 1 (js/main.js)
  climate: null, // what the passers-by dress for (js/character/climate.js; js/main.js)
  own: null // the player's mood by a mission: { mood, until }
};
const seconds = () => performance.now() / 1000;
let n = 0;

/** A line begins (`who`: the name over it, as text), for `long` s (0: until hushed()) */
export function spoken(text, who = '', long = 0) { if (text) life.line = { text: String(text), who: String(who || ''), until: long ? seconds() + long : Infinity, speaker: undefined, n: ++n }; }
export function hushed() { life.line = null; }
/** A mission is over */
export function ended(won) { life.end = { won, until: seconds() + 7 }; }
/** The player feels `mood` (js/character/face.js MOODS) for `long` s */
export function feel(mood, long = 3) { life.own = { mood, until: seconds() + long }; }

const upright = (rig, bone) => { const a = rig.pose, o = bone * 8; return 1 - 2 * (a[o] * a[o] + a[o + 2] * a[o + 2]); }; // (how far a bone's up points up)
/**
 * The mood of whoever `rig` (js/pedestrians.js PersonRig) is: [mood, strength]. me: the player; feeling: what a mission says;
 * light: in clothes too thin for the winter or a stretcher; speed: m/s where the rig does not know it (on skis)
 */
export function moodOf(rig, { me = false, feeling = null, light = false, speed = rig.speed || 0, seed = 0.3 } = {}) {
  const t = seconds();
  if (life.end && t > life.end.until) life.end = null;
  if (me && life.own) { if (t < life.own.until) return [life.own.mood, 1]; life.own = null; }
  if (feeling) return typeof feeling === 'string' ? [feeling, 1] : feeling;
  if (rig.diving) return ['shock', 1];
  if (upright(rig, 1) < 0.35) return ['pain', 0.6];
  if (life.end) return life.end.won ? [me ? 'laugh' : 'happy', 1] : ['sad', me ? 0.9 : 0.5];
  if (speed > 9) return ['focus', 1];
  if (speed > 3.4) return ['effort', Math.min(0.85, (speed - 3) * 0.2)];
  if (life.cold > (light ? 0.1 : 0.7)) return ['cold', light ? 1 : 0.7];
  return seed % 0.31 > 0.17 ? ['happy', 0.45] : ['neutral', 1];
}

/** The line that is on, or null once its time is up */
export function lineNow() { if (life.line && seconds() > life.line.until) life.line = null; return life.line; }
/**
 * Who says the line that is on: of `people` ({ x, z, me, shown, moodNow, name }) the one named, the one in talk, else the nearest to
 * the player. `named`: only by name (people who are about anyway, at a bus stop say: a mission's line is not theirs)
 */
export function speakerOf(people, { at = life.me, named = false } = {}) {
  const l = lineNow(); if (!l) return null;
  if (l.speaker !== undefined) return l.speaker;
  const there = people.filter((f) => f.shown && f.body), others = there.filter((f) => !f.me), said = others.filter((f) => f.moodNow === 'talk');
  const far = (f) => (at ? Math.hypot(f.x - at[0], f.z - at[2]) : 0), near = (list) => list.reduce((a, b) => (!a || far(b) < far(a) ? b : a), null);
  const one = others.find((f) => f.name && f.name === l.who) || (named ? null : near(said) || near(others));
  if (one && far(one) < 14) l.speaker = one; // (else whoever comes near, or somebody of another group)
  return l.speaker ?? null;
}
