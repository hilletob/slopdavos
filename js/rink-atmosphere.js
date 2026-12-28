import { clipsFor } from './rink-lines.js';
import { msg } from './messages.js';

// js/rink-atmosphere.js
// What is to be heard at a hockey match (js/missions-hockey.js), in the arena and on the pond: the ice (IceMix: whose
// blades, how hard), the crowd (danger, CrowdMood: the HCD's hall, or a few friends on the bank), what a thing that
// happened sounds like (soundsOf), the hall's speaker (speakerLine: what he says, Announcer: when, never two at once) and
// his voice (VOICE: the browser's own, on the device; without one he is silent). RinkAtmosphere puts them together over
// js/rink-audio.js. All but the last two are arithmetic: tests/rink-atmosphere.test.mjs plays matches on them.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, f) => a + (b - a) * f;
const panOf = (across) => clamp(across / 15, -0.75, 0.75);

// --- The ice -------------------------------------------------------------------------------------------------------------------
const STROKE = 1.55 / Math.PI; // (the skater's gait as poseSkater draws it: a stroke each half turn)
/** The skaters' blades as they are heard from the play: the player's man and the nearest to the puck, `n` in all. A stroke
 *  swells and dies away with his step, a bend cuts deeper, a hard stop is spray; the free puck slides */
export class IceMix {
  constructor(n) { this.voices = Array.from({ length: n }, () => ({ who: -1, level: 0, hz: 3000, pan: 0 })); this.under = this.spray = this.sprayPan = this.slide = this.slidePan = 0; this.slideHz = 900; this.d = []; }
  /** g: the match; way: the camera's heading in the rink's frame (left and right go by it) */
  step(g, way) {
    const pk = g.puck, V = this.voices, D = this.d, rx = -Math.sin(way), ry = Math.cos(way), cx = pk.x * 0.7, cy = pk.y * 0.7;
    this.spray = this.under = 0;
    for (const p of g.players) D[p.i] = p.off ? Infinity : p.i === g.me ? 0 : Math.hypot(p.x - pk.x, p.y - pk.y);
    // who keeps a voice stays with it while he is among the nearest: no jumping to and fro
    const n = V.length, order = g.players.map((p) => p.i).filter((i) => D[i] < 16).sort((a, b) => D[a] - D[b]).slice(0, n);
    for (const v of V) if (!order.includes(v.who)) v.who = -1;
    for (const i of order) if (!V.some((v) => v.who === i)) V.find((v) => v.who < 0).who = i;
    for (const v of V) {
      if (v.who < 0) { v.level = 0; continue; }
      const p = g.players[v.who], speed = Math.hypot(p.vx, p.vy), me = v.who === g.me, near = me ? 0.9 : 0.75 / (1 + (D[v.who] / 6) ** 2);
      const f = (p.gait * STROKE) % 1, step = f < 0.14 ? f / 0.14 : Math.exp((0.14 - f) * 4.4), k = clamp(speed / 9, 0, 1.1);
      const carve = clamp((Math.abs(p.lean) - 0.08) / 0.42, 0, 1) * k, moves = speed < 0.35 ? 0 : 1;
      v.level = moves * near * (0.1 * k + 0.55 * step * p.push * (0.25 + 0.75 * k) + 0.5 * carve);
      v.hz = 2500 + 1500 * k + 900 * step * p.push - 700 * carve + (v.who % 5) * 90;
      v.pan = panOf((p.x - cx) * rx + (p.y - cy) * ry);
      if (me) this.under = moves * (0.3 * k * step * p.push + 0.7 * carve);
      const s = p.stop > 0.2 ? near * clamp(p.stop, 0, 1) * clamp(speed / 5.5, 0, 1) : 0;
      if (s > this.spray) { this.spray = s; this.sprayPan = v.pan; }
    }
    const loose = pk.holder < 0 && !pk.inNet && pk.z < 0.02, u = loose ? Math.hypot(pk.vx, pk.vy) : 0;
    this.slide = u < 0.5 ? 0 : 0.12 + 0.55 * clamp(u / 22, 0, 1);
    this.slideHz = 620 + 46 * u; this.slidePan = panOf((pk.x - cx) * rx + (pk.y - cy) * ry);
    return this;
  }
}

// --- What a thing sounds like -----------------------------------------------------------------------------------------------------
const GLASS = 1.05; // m: over the boards the glass begins
/** The sounds of one of the match's events: [[RinkAudio.hit kind, k], …] and, with a '!', those rinkSound has (js/missions-ice.js) */
export function soundsOf(e, g, arena) {
  switch (e.kind) {
    case 'drop': return [['drop', 1]];
    case 'draw': return [['sticks', 1], ['pass', 0.6]];
    case 'shot': return [['shot', e.power]];
    case 'pass': return [['pass', 0.85]];
    case 'received': return [['take', 0.7]];
    case 'deke': return [['tap', 0.9]];
    case 'switch': return e.why === 'hand' ? [['tap', 0.5]] : [];
    case 'boards': return e.body ? [arena ? ['check', e.k] : ['body', 0.5 * e.k]] : arena ? [[g.puck.z > GLASS ? 'glass' : 'boards', 0.25 + 0.75 * e.k]] : [['boots', 0.5 * e.k]]; // (the pond's: a bank of snow)
    case 'post': return [[arena ? 'post' : 'boots', 1]];
    case 'net': return [['net', 0.8]];
    case 'bulge': return [['net', 1]];
    case 'save': return [[e.glove ? 'glove' : 'pads', 0.5 + 0.5 * clamp(e.k, 0, 1)]];
    case 'block': return [['pads', 0.6]];
    case 'goaliePoke': return [['sticks', 1]];
    case 'poke': return [['sticks', e.hit ? 0.9 : 0.35]];
    case 'check': return arena ? [[nearBoards(g, e.on) ? 'check' : 'body', 1]] : [['body', 0.8]];
    case 'whistle': return [['!whistle', 1]];
    case 'periodEnd': return [['!buzzer', 1]];
    case 'goal': return arena && !e.team ? [['!horn', 1]] : [];
    default: return [];
  }
}
function nearBoards(g, i) { const p = g.players[i], R = g.rink; return !!p && (R.halfW - Math.abs(p.y) < 2 || R.halfL - Math.abs(p.x) < 2); }

// --- The crowd ------------------------------------------------------------------------------------------------------------------
/** How near a goal is: { us, them } 0..1, for the player's team and against it. The puck's place, a man alone before the
 *  goalie, a shot on its way */
export function danger(g, out = { us: 0, them: 0 }) {
  out.us = out.them = 0;
  if (g.phase !== 'play' && g.phase !== 'so') return out;
  const pk = g.puck, R = g.rink, who = pk.holder >= 0 ? pk.holder : pk.shot && pk.shotBy >= 0 ? pk.shotBy : pk.last;
  if (who < 0) return out;
  const team = g.players[who].team, s = team ? -1 : 1, x = pk.x * s, blue = R.blue ?? R.goalX * 0.3;
  let d = 0.6 * clamp((x - blue * 0.4) / (R.goalX - blue * 0.4), 0, 1) ** 1.4 * (1 - 0.45 * clamp(Math.abs(pk.y) / R.halfW, 0, 1));
  if (g.phase === 'so') d = 0.3 + 0.4 * clamp(x / R.goalX, 0, 1);
  else if (pk.holder >= 0 && x > -2 && x < R.goalX) {
    // (nobody but the goalie between him and the goal)
    const p = g.players[pk.holder];
    if (!g.players.some((q) => q.team !== team && !q.off && !(q.stun > 0) && q.x * s > p.x * s - 0.4 && Math.abs(q.y - p.y) < 6.5)) d += 0.36;
  }
  if (pk.holder < 0 && pk.shot && pk.shotT < 1.4 && pk.vx * s > 6) d += 0.3;
  out[team ? 'them' : 'us'] = clamp(d, 0, 1);
  return out;
}

/** A chant is a rhythm of the hall's own drum and hands with a shout on it, in eighths: D the drum, x hands, O and E the two
 *  shouts ("Hopp!" and the three letters after it) */
export const CHANTS = {
  hopp: { eighth: 0.27, bars: ['DO', '', '', '', 'DxE', 'DxE', 'DxE', ''] },
  hands: { eighth: 0.21, bars: ['Dx', '', 'Dx', '', 'x', 'x', 'Dx', ''] }
};
/** What is hit in eighth `i` of a chant sung `times` times: { drum, hands, shout, k } or null (a pause, or over) */
export function chantBeat(id, i, times = 5) {
  const C = CHANTS[id], round = Math.floor(i / C.bars.length), b = C.bars[i % C.bars.length];
  if (round >= times || !b) return null;
  return { drum: b.includes('D'), hands: b.includes('x'), shout: b.includes('O') ? 'hopp' : b.includes('E') ? 'hey' : '', k: Math.min(1, 0.55 + 0.25 * round) * (round === times - 1 && times > 2 ? 0.8 : 1) };
}

/** The hall: it swells with the danger, hushes for the face-off, groans, cheers and boos. murmur, roar and applause are the
 *  loops' levels, tension 0..1 how sharp the talk; `calls` collects single sounds ([name, k]) until they are fetched.
 *  hall: false: the pond's bank, a few friends and the wind */
export class CrowdMood {
  constructor({ hall = true, rand = Math.random } = {}) { this.hall = hall; this.rand = rand; this.reset(); }
  reset() {
    Object.assign(this, { murmur: 0, roar: 0, applause: 0, tension: 0, gust: 0.3, calls: [], chant: null, joy: 0, clapS: 0, gloom: 0, groanCd: 0, quietT: 0, nextChant: 9 + 6 * this.rand(), nextCall: 4, shotBy: -1, shotT: 9, d: { us: 0, them: 0 }, t: 0 });
  }
  call(name, k) { if (this.calls.length < 4) this.calls.push([name, k]); }
  groan(k) { if (this.groanCd > 0) return; this.groanCd = 1.5; this.call(this.hall ? 'groan' : 'sigh', k); }
  sing(id, times) { if (this.hall && !this.chant) this.chant = { id, times }; }
  hush() { this.chant = null; }

  event(e, g) {
    const ours = (i) => i >= 0 && i < g.n;
    switch (e.kind) {
      case 'faceoff': this.joy = Math.min(this.joy, 0.8); this.hush(); this.quietT = 2; this.shotBy = -1; break;
      case 'draw': this.quietT = 0; break;
      case 'shot': this.shotBy = e.by; this.shotT = 0; if (!this.hall && ours(e.by) && e.power > 0.6 && this.rand() < 0.5) this.call('call', 0.4); break;
      case 'post': this.groan(1); break;
      case 'boards':
        // (a shot of ours past the goal, into the boards behind it)
        if (!e.body && ours(this.shotBy) && this.shotT < 1.6 && g.puck.x > g.rink.goalX - 0.5) { this.groan(0.65); this.shotBy = -1; }
        break;
      case 'save':
        this.shotBy = -1;
        if (e.team) { if (e.k > 0.3) this.groan(0.45 + 0.55 * clamp(e.k, 0, 1)); } else if (e.k > 0.3) { this.clapS = Math.max(this.clapS, 1.6); this.joy = Math.max(this.joy, 0.7 * this.hallK); }
        break;
      case 'block': this.shotBy = -1; break;
      case 'check': if (ours(e.by)) { this.joy = Math.max(this.joy, 0.8 * this.hallK); } else if (this.hall && this.rand() < 0.6) this.call('boo', 0.45); break;
      case 'whistle': if (!this.chant && this.rand() < 0.5) this.nextChant = Math.min(this.nextChant, 0.4); break;
      case 'periodEnd': this.hush(); this.clapS = 2.2; this.quietT = 0; break;
      case 'shootout': this.hush(); this.clapS = 1.5; break;
      case 'next': this.quietT = 1.4; break;
      case 'penalty': if (e.side) { this.joy = 2.2; this.clapS = 2.5; } else this.groan(1); break;
      case 'goal':
        this.hush(); this.shotBy = -1; this.quietT = 0;
        if (!e.team) { this.joy = this.hall ? 6.5 : 1.6; this.clapS = this.hall ? 8 : 0; this.nextChant = 7; if (!this.hall) this.call('cheer', 1); } else if (this.hall) { this.gloom = 3.4; this.joy = 0; this.clapS = 0; this.call('boo', 0.7); this.nextChant = 12; } else this.groan(0.8);
        break;
      case 'over': if (g.us > g.them) { this.joy = this.hall ? 9 : 2; this.clapS = this.hall ? 16 : 0; if (this.hall) this.nextChant = 6; else this.call('cheer', 1); } else { this.gloom = 2.5; this.clapS = this.hall ? 5 : 0; this.nextChant = 1e9; } break;
      default:
    }
  }
  get hallK() { return this.hall ? 1 : 0; }

  /** One frame of `dt` s; freeze: the match stands still behind a replay (the hall goes on) */
  step(dt, g) {
    const d = danger(g, this.d), top = Math.max(d.us, d.them), ph = g.phase;
    this.t += dt; this.shotT += dt;
    for (const k of ['joy', 'clapS', 'gloom', 'groanCd', 'quietT']) this[k] = Math.max(0, this[k] - dt);
    this.gust = 0.5 + 0.28 * Math.sin(this.t * 0.31) + 0.2 * Math.sin(this.t * 0.83 + 1.7) * Math.sin(this.t * 0.13);
    // up in a moment, down in its own time
    const to = (key, v, up, down) => { this[key] += (v - this[key]) * Math.min(1, dt / (v > this[key] ? up : down)); };
    to('tension', Math.max(top, this.joy > 0 ? 0.8 : 0), 0.35, 1.8);
    if (!this.hall) {
      this.nextCall -= dt;
      if (this.nextCall <= 0 && ph === 'play') { this.nextCall = 5 + 8 * this.rand(); if (d.us > 0.25 || this.rand() < 0.4) this.call(this.rand() < 0.7 ? 'call' : 'clap', 0.35 + 0.35 * this.rand()); }
      return this;
    }
    const joy = clamp(this.joy / 1.6, 0, 1), quiet = this.gloom > 0 ? 0.45 : this.quietT > 0 && (ph === 'faceoff' || ph === 'so') ? 0.6 : 1;
    to('murmur', (0.42 + 0.4 * this.tension) * quiet, 0.4, 0.9);
    // (the others before our goal: a cry, not a cheer)
    to('roar', this.gloom > 0 ? 0 : Math.max(0.85 * joy, 0.5 * clamp((d.us - 0.35) / 0.6, 0, 1) ** 1.3, 0.22 * clamp((d.them - 0.45) / 0.55, 0, 1)), 0.22, 1.1);
    to('applause', this.clapS > 0 ? 0.6 * clamp(this.clapS / 1.5, 0.2, 1) : 0, 0.3, 0.8);
    // the chants: when little happens
    if (!this.chant && (this.nextChant -= dt) <= 0 && this.gloom <= 0 && top < 0.45 && (ph === 'play' || ph === 'whistle' || ph === 'break' || ph === 'done')) { this.nextChant = 15 + 14 * this.rand(); this.sing(this.rand() < 0.65 ? 'hopp' : 'hands', 4 + Math.floor(this.rand() * 3)); }
    else if (this.chant && top > 0.72) this.hush(); // (they are on their feet)
    return this;
  }
  fetch() { const c = this.calls; if (c.length) this.calls = []; return c; }
}

/** The organ's short phrases: [s from the start, s long, Hz], played into a stoppage */
const N = (k) => 261.63 * 2 ** (k / 12);
export const STINGS = [
  [[0, 0.13, N(2)], [0.15, 0.13, N(5)], [0.3, 0.13, N(4)], [0.45, 0.13, N(7)], [0.64, 0.4, N(9)], [0.64, 0.4, N(2)]],
  [[0, 0.24, N(-3)], [0, 0.24, N(4)], [0.36, 0.1, N(5)], [0.5, 0.1, N(4)], [0.64, 0.1, N(7)], [0.78, 0.46, N(0)], [0.78, 0.46, N(5)]],
  [[0, 0.1, N(7)], [0.13, 0.1, N(5)], [0.26, 0.1, N(7)], [0.42, 0.2, N(10)], [0.7, 0.5, N(9)], [0.7, 0.5, N(5)], [0.7, 0.5, N(0)]]
];

// --- The speaker -----------------------------------------------------------------------------------------------------------------
const NTH = [['first', 'ersten'], ['second', 'zweiten'], ['third', 'dritten']];
const score = (g) => ({ a: g.us, b: g.them });
/** What the arena's speaker says to an event (or to 'welcome'): { text (msg), rank, after: s until it, stale: s it may wait,
 *  mood } or null. man(i): [number, name] */
export function speakerLine(e, g, man) {
  const who = (i) => { const [n, name] = man(i); return { n, name }; };
  switch (e.kind) {
    case 'welcome': return { text: msg('Welcome to the Eisstadion Davos! HC Davos against the ZSC Lions.', 'Herzlich willkommen im Eisstadion Davos! HC Davos gegen die ZSC Lions.'), rank: 1, after: 0.4, stale: 3 };
    case 'faceoff': return g.period === 3 && g.clock === 0 ? { text: msg('The last period: one minute to play.', 'Das letzte Drittel: noch eine Spielminute.'), rank: 2, after: 0, stale: 4 } : null;
    case 'goal': {
      const s = who(e.scorer), q = { n: s.n, name: s.name }, glad = !e.team;
      if (e.so) return { text: msg('Goal, number {n}, {name}!', 'Tor, Nummer {n}, {name}!', q), rank: 3, after: glad ? 1.2 : 0.4, stale: 4, glad };
      if (e.assist >= 0) { const b = who(e.assist); Object.assign(q, { m: b.n, by: b.name }); }
      const text = glad
        ? e.assist >= 0 ? msg('Goal for HC Davos! Number {n}, {name}. Assist: number {m}, {by}.', 'Tor für den HC Davos! Nummer {n}, {name}. Assist: Nummer {m}, {by}.', q) : msg('Goal for HC Davos! Number {n}, {name}.', 'Tor für den HC Davos! Nummer {n}, {name}.', q)
        : e.assist >= 0 ? msg('Goal for the ZSC Lions. Number {n}, {name}. Assist: number {m}, {by}.', 'Tor für die ZSC Lions. Nummer {n}, {name}. Assist: Nummer {m}, {by}.', q) : msg('Goal for the ZSC Lions. Number {n}, {name}.', 'Tor für die ZSC Lions. Nummer {n}, {name}.', q);
      // (once the horn is through)
      return { text, rank: 3, after: glad ? 2.4 : 0.9, stale: 6, glad, sad: !glad };
    }
    case 'periodEnd': {
      if (e.period >= g.rules.periods) return null; // (the final score, or the penalties, come at once)
      const [en, de] = NTH[e.period - 1];
      return { text: msg('End of the {en} period. HC Davos {a}, ZSC Lions {b}.', 'Ende des {de} Drittels. HC Davos {a}, ZSC Lions {b}.', { en, de, ...score(g) }), rank: 2, after: 1.2, stale: 6 };
    }
    case 'shootout': return { text: msg('A draw after three periods: penalties decide.', 'Unentschieden nach drei Dritteln: Das Penaltyschiessen entscheidet.'), rank: 2, after: 1.2, stale: 5 };
    case 'next': { const s = who(g.so.by); return { text: e.side ? msg('Penalty for the ZSC Lions: number {n}, {name}.', 'Penalty für die ZSC Lions: Nummer {n}, {name}.', s) : msg('Penalty for HC Davos: number {n}, {name}.', 'Penalty für den HC Davos: Nummer {n}, {name}.', s), rank: 1, after: 0, stale: 1 }; }
    case 'over': {
      const won = g.us > g.them;
      return { text: won ? msg('The final score: HC Davos {a}, ZSC Lions {b}. Davos wins!', 'Das Schlussresultat: HC Davos {a}, ZSC Lions {b}. Davos gewinnt!', score(g)) : msg('The final score: HC Davos {a}, ZSC Lions {b}.', 'Das Schlussresultat: HC Davos {a}, ZSC Lions {b}.', score(g)), rank: 3, after: 1.6, stale: 14, glad: won };
    }
    default: return null;
  }
}

const GONG_S = 0.95, PAUSE_S = 0.5, RECORDED_S = 30; // (s: no line is longer)
/** One line after the other: a gong, then the voice. What ranks higher cuts the line that runs; an equal one waits its turn,
 *  one lower waits too, until it is `stale`. port: { gong(), speak(line) → does he? ('recorded': he takes his time), stop() }; ended() when the voice is through */
export class Announcer {
  constructor(port) { this.port = port; this.clear(); }
  /** From the gong to the last word */
  get talking() { return this.stage === 'gong' || this.stage === 'voice'; }
  get busy() { return !!this.line; }
  say(line) {
    if (!line) return;
    if (!this.line) return this.begin(line);
    if (line.rank > this.line.rank) { if (this.stage === 'voice') this.port.stop(); return this.begin(line); }
    if (!this.next || line.rank >= this.next.rank) { this.next = line; this.waited = 0; }
  }
  begin(line) { this.line = line; this.stage = 'wait'; this.t = 0; }
  tick(dt) {
    if (this.next && (this.waited += dt) > this.next.stale) this.next = null;
    if (!this.line) {
      if (this.next && (this.t += dt) > PAUSE_S) { const n = this.next; this.next = null; this.begin({ ...n, after: Math.max(0, n.after - this.waited) }); }
      return;
    }
    this.t += dt;
    if (this.stage === 'wait' && this.t >= this.line.after) { this.stage = 'gong'; this.t = 0; this.port.gong(); }
    else if (this.stage === 'gong' && this.t >= GONG_S) { this.stage = 'voice'; this.t = 0; const how = this.port.speak(this.line); this.limit = how === 'recorded' ? RECORDED_S : 3 + this.line.text.length / 9; if (!how) this.ended(); }
    // (a browser that never says that it is through)
    else if (this.stage === 'voice' && this.t > this.limit) { this.port.stop(); this.ended(); }
  }
  ended() { if (this.stage !== 'voice') return; this.line = null; this.stage = ''; this.t = 0; }
  clear() { if (this.stage === 'voice') this.port.stop(); this.line = this.next = null; this.stage = ''; this.t = this.waited = 0; }
}

// (the joke and effect voices a Mac brings along)
const ODD = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|deranged|hysterical|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley/i;
/** The device's best voice for 'de' (Swiss, German, any) or 'en'; none that speaks over the network, none of a wrong language */
export function pickVoice(voices, lang) {
  let best = null, top = -1;
  for (const v of voices || []) {
    const [l, region = ''] = String(v.lang).toLowerCase().split(/[-_]/);
    if (l !== lang || v.localService === false) continue;
    const q = (lang === 'de' ? { ch: 5, de: 4 } : { gb: 4, us: 4 })[region] ?? 1, s = (ODD.test(v.name) ? 0 : 10) + q + (/premium|enhanced|erweitert|siri/i.test(v.name) ? 3 : 0) + (v.default ? 0.5 : 0);
    if (s > top) { top = s; best = v; }
  }
  return best;
}

/** The browser's voice as the Announcer's port */
class HallVoice {
  constructor({ gong, lang, translate, volume, done }) { Object.assign(this, { gong, lang, translate, volume, done, now: null }); this.synth = globalThis.speechSynthesis; try { this.synth?.getVoices(); } catch { this.synth = null; } }
  get voice() { return this.synth && globalThis.SpeechSynthesisUtterance ? pickVoice(this.synth.getVoices(), this.lang()) : null; }
  /** Inside a tap or a key: iOS lets nobody speak who has not begun there */
  prime() { if (this.primed || !this.voice) return; this.primed = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth.speak(u); }
  speak(line) {
    const voice = this.voice;
    if (!voice || document.hidden) return false;
    const u = this.now = new SpeechSynthesisUtterance(this.translate(line.text)); // (kept: a browser forgets one nobody holds)
    u.voice = voice; u.lang = voice.lang; u.volume = clamp(this.volume(), 0, 1);
    u.rate = line.glad ? 1.02 : line.sad ? 0.92 : 0.96; u.pitch = line.glad ? 1.08 : line.sad ? 0.86 : 0.95;
    u.onend = u.onerror = () => { if (this.now === u) { this.now = null; this.done(); } };
    this.synth.speak(u);
    return true;
  }
  stop() { if (!this.now) return; this.now = null; this.synth.cancel(); }
}

// --- All together ----------------------------------------------------------------------------------------------------------------
/** The sounds of a run of a hockey mission: event() for each of the match's events, frame() each picture, reset() at a restart;
 *  gone with the run. horn(kind, k, out): the whistle, the buzzer and the goal horn (rinkSound). Silent while the sound is off */
export class RinkAtmosphere {
  /** @param RinkAudio the class (js/rink-audio.js): handed in, so that the decisions above need no Web Audio */
  constructor(run, { arena, mobile = false, horn, man, lang, translate, RinkAudio, ClipVoice = null }) {
    Object.assign(this, { run, arena, horn, man, welcomed: false, beat: 0, beatAt: 0, singing: null, stingT: 0 });
    this.sound = new RinkAudio(run.audio, { hall: arena, mobile, blades: mobile ? 2 : arena ? 5 : 4 });
    this.ice = new IceMix(this.sound.blades);
    this.mood = new CrowdMood({ hall: arena });
    if (!arena) return void run.cleanups.push(() => this.dispose());
    this.voice = new HallVoice({ gong: () => this.sound.gong(), lang, translate, volume: () => 0.95 * (run.audio.audio?.master?.gain.value ?? 0), done: () => this.speaker.ended() });
    // (recordings where there are any, js/rink-lines.js; the browser's voice for the rest)
    this.clips = ClipVoice ? new ClipVoice({ sound: this.sound, lang, done: () => this.speaker.ended() }) : null;
    this.speaker = new Announcer({
      gong: () => this.sound.gong(), speak: (line) => (this.clips?.speak(line) ? 'recorded' : this.voice.speak(line)), stop: () => { this.clips?.stop(); this.voice.stop(); }
    });
    // (the sound switched off, the page left, the game paused: all of them stop the context, and no frame may come any more)
    this.hold = () => { if (!run.audio?.live) this.speaker.clear(); };
    this.gone = () => { if (document.hidden) this.speaker.clear(); };
    const tap = () => { if (run.audio?.live) this.voice.prime(); };
    run.listen(document, 'visibilitychange', this.gone); run.listen(window, 'pagehide', () => this.speaker.clear());
    run.listen(window, 'pointerup', tap); run.listen(window, 'keydown', tap);
    run.audio.audio?.setCabin?.(HALL_WALLS);
    run.cleanups.push(() => { run.audio.audio?.setCabin?.(0); this.dispose(); });
  }
  get live() { return !!this.run.audio?.live && !this.run.disposed; }

  event(e, g) {
    this.mood.event(e, g);
    if (!this.live) return;
    const S = this.sound;
    if (!S.init()) return;
    for (const [kind, k] of soundsOf(e, g, this.arena)) {
      if (k <= 0) continue;
      if (kind[0] === '!') this.horn(kind.slice(1), k, S.ice); else S.hit(kind, k, this.pan(e, g));
    }
    if (!this.arena) return;
    this.announce(e, g);
    // the organ, into a stoppage nobody speaks in
    if ((e.kind === 'whistle' || e.kind === 'faceoff') && this.stingT <= 0 && !this.speaker.busy && Math.random() < 0.6) { this.stingT = 16; S.organ(STINGS[Math.floor(Math.random() * STINGS.length)]); }
  }
  announce(e, g) { const line = speakerLine(e, g, this.man); if (line) this.speaker.say({ ...line, clips: clipsFor(e, g, (i) => this.man(i)[0]) }); }
  /** The side it comes from: whose it is, or where the puck is */
  pan(e, g) { const p = g.players[e.on ?? e.by] || g.puck, w = this.way || 0; return panOf((p.x - g.puck.x * 0.7) * -Math.sin(w) + (p.y - g.puck.y * 0.7) * Math.cos(w)); }

  /** g: the match; view: { way: the camera's heading, replay: the goal once more (only the hall is heard) } */
  frame(dt, g, { way = 0, replay = false, phase = 'running' } = {}) {
    if (this.run.disposed) return;
    this.way = way; this.stingT -= dt;
    const M = this.mood.step(dt, g), S = this.sound;
    if (!this.live) { M.fetch(); M.hush(); this.singing = null; if (this.heard) { this.heard = false; this.speaker?.clear(); } return; }
    this.clips?.load();
    if (!this.heard) { this.heard = true; if (this.arena && !this.watched) { this.watched = true; S.ctx.addEventListener?.('statechange', this.hold); } }
    const ice = !replay && (phase === 'running' || phase === 'ready') ? this.ice.step(g, way) : null;
    S.frame(ice, M, !!this.speaker?.talking);
    for (const [name, k] of M.fetch()) S.play(name, k, { rate: 0.95 + 0.1 * Math.random(), pan: this.arena ? 0 : Math.random() * 1.2 - 0.6 });
    this.sing(S);
    if (!this.arena) return;
    if (!this.welcomed && (phase === 'ready' || phase === 'running') && g.period === 1 && g.clock < 1) { this.welcomed = true; this.announce({ kind: 'welcome' }, g); }
    this.speaker.tick(dt);
  }
  /** The chant's next eighths on the context's own clock, a quarter of a second ahead */
  sing(S) {
    const c = this.mood.chant;
    if (c !== this.singing) {
      this.singing = c; this.beat = 0; this.beatAt = S.ctx.currentTime + 0.1;
      this.fans?.stop(0.5);
      this.fans = c?.id === 'hands' ? S.fans?.() : null; // (the recorded drum and hands, in one piece)
    }
    if (!c) return;
    if (this.fans) { if (this.fans.over) { this.fans = this.singing = null; this.mood.hush(); } return; }
    const { eighth, bars } = CHANTS[c.id], now = S.ctx.currentTime;
    while (this.beatAt < now + 0.25) {
      if (this.beat >= bars.length * c.times) { this.mood.hush(); this.singing = null; return; }
      const b = chantBeat(c.id, this.beat++, c.times), at = this.beatAt, k = b && b.k * (this.speaker?.talking ? 0.6 : 1);
      this.beatAt += eighth;
      if (!b || at < now - 0.05) continue; // (a picture that took too long: that one is past)
      if (b.drum) S.play('drum', 0.75 * k, { at, pan: -0.45 });
      if (b.hands) S.play('claps', 0.6 * k, { at });
      if (b.shout) S.play(b.shout, 0.5 * k, { at, rate: lerp(0.98, 1.02, Math.random()) });
    }
  }
  reset() { this.sound.reset?.(); this.mood.reset(); this.speaker?.clear(); this.fans?.stop(); this.fans = this.singing = null; this.welcomed = false; this.stingT = 6; }
  dispose() {
    this.speaker?.clear();
    this.clips?.dispose();
    this.fans?.stop();
    if (this.watched) this.run.audio.audio?.context?.removeEventListener?.('statechange', this.hold);
    this.sound.dispose();
  }
}
const HALL_WALLS = 0.62; // (the town's traffic and wind through the arena's walls: CityAudioSystem.setCabin)
