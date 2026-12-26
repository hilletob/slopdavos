import assert from 'node:assert/strict';
import test from 'node:test';
import { Announcer, CHANTS, CrowdMood, IceMix, RinkAtmosphere, STINGS, chantBeat, danger, pickVoice, soundsOf, speakerLine } from '../js/rink-atmosphere.js';
import { BANK, HALL, RATE, SOUNDS, bank, hallResponse } from '../js/rink-voices.js';
import { germanOf } from '../js/messages.js';
import { createMatch, nameOf, startMatch, stepMatch } from '../js/missions-data-hockey.js';
import { ARENA_RINK, createArenaMatch, seededRandom } from '../js/missions-data-ice.js';
import { createPondMatch } from '../js/missions-data-outdoor.js';
import { DT, decent } from './helpers/hockey-bots.mjs';

// tests/rink-atmosphere.test.mjs — what is heard at a hockey match (js/rink-atmosphere.js) and the voices it is made of
// (js/rink-voices.js): the decisions, without Web Audio.

const same = (v) => v;
function scene(place, holder = -1) {
  const g = createMatch({ rink: ARENA_RINK, rand: seededRandom(1), rules: { skaters: 5 } });
  g.phase = 'play';
  g.players.forEach((p, i) => Object.assign(p, { x: -20 + i, y: i % 2 ? 12 : -12, vx: 0, vy: 0 }, place[i] || {}));
  if (holder >= 0) { g.puck.holder = g.puck.last = holder; g.puck.x = g.players[holder].x; g.puck.y = g.players[holder].y; if (holder < g.n) g.me = holder; }
  return g;
}
const settle = (m, g, s) => { for (let t = 0; t < s; t += 1 / 60) m.step(1 / 60, g); return m; };

test('danger: the nearer to their goal the more, most for a man alone; nothing while the play rests', () => {
  const far = { ...danger(scene({ 0: { x: -10, y: 0 }, 5: { x: 5, y: 1 } }, 0)) }, near = { ...danger(scene({ 0: { x: 20, y: 0 }, 5: { x: 23, y: 1 } }, 0)) }, alone = { ...danger(scene({ 0: { x: 20, y: 0 } }, 0)) };
  assert.ok(far.us < 0.05 && far.them === 0);
  assert.ok(near.us > 0.25 && near.them === 0, `${near.us}`);
  assert.ok(alone.us > near.us + 0.3, 'the breakaway');
  const theirs = danger(scene({ 5: { x: -20, y: 0 }, 0: { x: -23, y: 1 } }, 5));
  assert.ok(theirs.them > 0.25 && theirs.us === 0);
  const g = scene({ 0: { x: 20, y: 0 } }, 0); g.phase = 'whistle';
  assert.deepEqual({ ...danger(g) }, { us: 0, them: 0 });
});

test('the hall: swells with the danger, roars for the HCD, falls silent for the others, hushes for the face-off', () => {
  const calm = scene({ 0: { x: -10, y: 0 }, 5: { x: 5, y: 1 } }, 0), hot = scene({ 0: { x: 20, y: 0 } }, 0), rand = seededRandom(4);
  const m = settle(new CrowdMood({ rand }), calm, 3), bed = m.murmur;
  assert.ok(bed > 0.3 && m.roar < 0.02);
  settle(m, hot, 1);
  assert.ok(m.murmur > bed * 1.3 && m.roar > 0.15);
  // a goal
  const goal = scene({}); goal.phase = 'goal';
  m.event({ kind: 'goal', team: 0, scorer: 0, assist: -1 }, goal); settle(m, goal, 1);
  assert.ok(m.roar > 0.75 && m.applause > 0.4, `${m.roar}`);
  settle(m, calm, 12);
  assert.ok(m.roar < 0.05 && m.applause < 0.05, 'and it ends');
  m.fetch();
  m.event({ kind: 'goal', team: 1, scorer: 5, assist: -1 }, goal); settle(m, goal, 1.5);
  assert.ok(m.murmur < bed * 0.75 && m.roar < 0.02);
  assert.deepEqual(m.fetch().map((c) => c[0]), ['boo']);
  settle(m, calm, 6);
  const f = scene({}); f.phase = 'faceoff'; m.event({ kind: 'faceoff' }, f); settle(m, f, 1.2);
  assert.ok(m.murmur < bed * 0.8, 'the hush');
  // a miss: the shot of ours into the boards behind the goal
  m.event({ kind: 'shot', by: 0, power: 0.6 }, hot); hot.puck.x = 28; m.event({ kind: 'boards', k: 0.5 }, hot);
  assert.equal(m.fetch()[0][0], 'groan');
});

test('whole matches: every level stays in its bounds, chants come now and then and break off, the pond has no hall', () => {
  for (const [make, hall] of [[createArenaMatch, true], [createPondMatch, false]]) {
    const g = make(5), m = new CrowdMood({ hall, rand: seededRandom(9) }), ice = new IceMix(4), bot = decent(5);
    let chants = 0, was = null, stroke = 0, slid = 0, hits = 0;
    startMatch(g);
    for (let i = 0; i < 60 * 400 && g.phase !== 'done'; i++) {
      stepMatch(g, DT, bot(g, DT));
      for (const e of g.events) { m.event(e, g); hits += soundsOf(e, g, hall).length; }
      g.events.length = 0;
      m.step(DT, g); ice.step(g, 0.2);
      if (m.chant && m.chant !== was) chants++;
      if (m.chant && i % 400 === 399) m.hush(); // (sung to its end)
      was = m.chant;
      assert.ok(m.fetch().length <= 4);
      for (const k of ['murmur', 'roar', 'applause', 'tension', 'gust']) assert.ok(m[k] >= 0 && m[k] <= 1, `${k} ${m[k]}`);
      for (const v of ice.voices) { assert.ok(v.level >= 0 && v.level < 1.2 && v.hz > 1200 && v.hz < 6500 && Math.abs(v.pan) <= 0.75, JSON.stringify(v)); stroke = Math.max(stroke, v.level); }
      assert.equal(new Set(ice.voices.filter((v) => v.who >= 0).map((v) => v.who)).size, ice.voices.filter((v) => v.who >= 0).length, 'nobody twice');
      assert.ok(ice.voices.some((v) => v.who === g.me), 'the player\'s own man is always heard');
      slid = Math.max(slid, ice.slide);
    }
    assert.equal(g.phase, 'done');
    assert.ok(stroke > 0.35 && slid > 0.3 && hits > 40);
    if (hall) assert.ok(chants >= 2, `${chants} chants`); else { assert.equal(chants, 0); assert.equal(m.murmur + m.roar + m.applause, 0); }
  }
});

test('the ice: standing still is silent, strokes come and go, a hard stop is spray', () => {
  const g = scene({ 0: { x: 0, y: 0 } }, 0), mix = new IceMix(2), p = g.players[0];
  mix.step(g, 0);
  assert.ok(mix.voices.every((v) => v.level === 0) && mix.spray === 0 && mix.slide === 0);
  Object.assign(p, { vx: 7, push: 1 });
  const levels = Array.from({ length: 60 }, (_, i) => { p.gait = i / 10; mix.step(g, 0); return mix.voices.find((v) => v.who === 0).level; });
  assert.ok(Math.max(...levels) > 2.5 * Math.min(...levels), 'a rhythm');
  const straight = Math.min(...levels); p.lean = 0.45; p.push = 0; mix.step(g, 0);
  assert.ok(mix.voices.find((v) => v.who === 0).level > straight * 2, 'the edge cuts');
  p.stop = 1; mix.step(g, 0);
  assert.ok(mix.spray > 0.7);
  g.puck.holder = -1; g.puck.vx = 20; mix.step(g, 0);
  assert.ok(mix.slide > 0.5);
  g.puck.z = 0.5; mix.step(g, 0);
  assert.equal(mix.slide, 0, 'in the air it is silent');
});

test('the impacts: the glass over the boards, no glass and no horn on the pond', () => {
  const g = scene({});
  assert.equal(soundsOf({ kind: 'boards', k: 0.5 }, g, true)[0][0], 'boards');
  g.puck.z = 1.4;
  assert.equal(soundsOf({ kind: 'boards', k: 0.5 }, g, true)[0][0], 'glass');
  assert.equal(soundsOf({ kind: 'boards', k: 0.5 }, g, false)[0][0], 'boots');
  assert.equal(soundsOf({ kind: 'goal', team: 0 }, g, true)[0][0], '!horn');
  assert.deepEqual(soundsOf({ kind: 'goal', team: 1 }, g, true), []);
  assert.deepEqual(soundsOf({ kind: 'goal', team: 0 }, g, false), []);
});

test('the chants end by themselves, the organ stays with its few notes', () => {
  for (const [id, c] of Object.entries(CHANTS)) {
    const n = c.bars.length * 3, hit = Array.from({ length: n + 8 }, (_, i) => chantBeat(id, i, 3));
    assert.ok(hit.slice(0, n).some((b) => b?.drum && b.hands), id);
    assert.ok(hit.slice(n).every((b) => b === null));
  }
  for (const s of STINGS) assert.ok(s.length <= 8 && s.every(([at, long, hz]) => at + long < 1.6 && hz > 150 && hz < 700));
});

// --- The speaker -----------------------------------------------------------------------------------------------------------------
test('the speaker: names, numbers and the score, in both languages', () => {
  const g = createArenaMatch(1), man = (i) => nameOf(g, ['hcd', 'zsc'], i);
  const say = (e) => { const l = speakerLine(e, g, man); return l && [l.text, germanOf(l.text, same)]; };
  assert.deepEqual(say({ kind: 'goal', team: 0, scorer: 0, assist: 2 }), ['Goal for HC Davos! Number 19, Flütsch. Assist: number 27, Zinsli.', 'Tor für den HC Davos! Nummer 19, Flütsch. Assist: Nummer 27, Zinsli.']);
  assert.deepEqual(say({ kind: 'goal', team: 1, scorer: 5, assist: -1 }), ['Goal for the ZSC Lions. Number 91, Keller.', 'Tor für die ZSC Lions. Nummer 91, Keller.']);
  Object.assign(g, { us: 2, them: 1 });
  assert.equal(say({ kind: 'periodEnd', period: 1 })[1], 'Ende des ersten Drittels. HC Davos 2, ZSC Lions 1.');
  assert.equal(say({ kind: 'periodEnd', period: 3 }), null, 'the final score says it');
  assert.equal(say({ kind: 'over' })[1], 'Das Schlussresultat: HC Davos 2, ZSC Lions 1. Davos gewinnt!');
  assert.equal(say({ kind: 'faceoff' }), null);
  g.period = 3;
  assert.equal(say({ kind: 'faceoff' })[1], 'Das letzte Drittel: noch eine Spielminute.');
  g.clock = 20;
  assert.equal(say({ kind: 'faceoff' }), null, 'once');
  assert.equal(say({ kind: 'pass', by: 1 }), null);
});

function studio(mute = false) {
  const log = [];
  const a = new Announcer({ gong: () => log.push('gong'), speak: (l) => { if (mute) return false; log.push(l.text); return true; }, stop: () => log.push('stop') });
  return { a, log, run: (s) => { for (let t = 0; t < s; t += 0.02) a.tick(0.02); } };
}
const line = (text, rank, more = {}) => ({ text, rank, after: 0, stale: 3, ...more });

test('the announcer: a gong first, never two at once, a goal cuts a routine line, what is stale is dropped', () => {
  const { a, log, run } = studio();
  a.say(line('welcome', 1)); run(1.5);
  assert.deepEqual(log, ['gong', 'welcome']);
  a.say(line('goal', 3, { after: 1 }));
  assert.deepEqual(log.slice(2), ['stop'], 'at once');
  a.ended(); // (the cut line's end reported late: not the goal's)
  run(0.5); assert.equal(log.length, 3);
  run(1.7); assert.deepEqual(log.slice(3), ['gong', 'goal']);
  a.say(line('period', 2, { stale: 2 })); a.say(line('final', 3, { stale: 9 })); a.say(line('late', 1));
  run(1.8); assert.equal(log.length, 5, 'they wait');
  a.ended(); run(2);
  assert.deepEqual(log.slice(5), ['gong', 'final']);
  a.ended(); a.say(line('b', 1)); a.say(line('c', 1, { stale: 1 })); run(2.5); a.ended(); run(4);
  assert.deepEqual(log.slice(7), ['gong', 'b'], 'nobody wants to hear c any more');
});

test('the announcer: without a voice, with one that never ends, and called off', () => {
  const mute = studio(true); mute.a.say(line('x', 1)); mute.run(2);
  assert.deepEqual(mute.log, ['gong']); assert.equal(mute.a.busy, false);
  const s = studio(); s.a.say(line('hangs', 1)); s.run(8);
  assert.deepEqual(s.log, ['gong', 'hangs', 'stop']); assert.equal(s.a.busy, false);
  const c = studio(); c.a.say(line('x', 1)); c.a.say(line('y', 1)); c.run(1.5); c.a.clear(); c.run(5);
  assert.deepEqual(c.log, ['gong', 'x', 'stop']);
});

test('the voice: Swiss before German, on the device only, no effect voices, else none', () => {
  const v = (name, lang, localService = true) => ({ name, lang, localService });
  const list = [v('Zarvox', 'en-US'), v('Daniel', 'en-GB'), v('Google Deutsch', 'de-DE', false), v('Grandma', 'de-DE'), v('Anna', 'de_DE'), v('Leni', 'de-CH')];
  assert.equal(pickVoice(list, 'de').name, 'Leni');
  assert.equal(pickVoice(list.slice(0, 5), 'de').name, 'Anna');
  assert.equal(pickVoice(list, 'en').name, 'Daniel');
  assert.equal(pickVoice([v('Google Deutsch', 'de-DE', false), v('Daniel', 'en-GB')], 'de'), null);
  assert.equal(pickVoice(undefined, 'de'), null);
});

// --- A run ---------------------------------------------------------------------------------------------------------------------
test('a run: silent while the sound is off, only the hall in the replay, the speaker off with the sound, all of it gone at the end', (t) => {
  const spoken = [], listeners = {}, context = { currentTime: 0, addEventListener: (k, f) => { listeners[k] = f; }, removeEventListener: (k) => { delete listeners[k]; } };
  const before = ['document', 'window', 'speechSynthesis', 'SpeechSynthesisUtterance'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  t.after(() => { for (const [k, d] of before) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; });
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  put('document', { hidden: false }); put('window', {});
  put('SpeechSynthesisUtterance', class { constructor(text) { this.text = text; } });
  put('speechSynthesis', { getVoices: () => [{ name: 'Anna', lang: 'de-DE', localService: true }], speak: (u) => spoken.push(u), cancel: () => spoken.push('cancel') });
  const seen = [], cabin = [];
  class Fake { constructor(_a, o) { this.blades = o.blades; this.ctx = context; this.ice = {}; } init() { return true; } frame(ice, crowd, talking) { seen.push({ ice, talking }); } play() {} hit(k) { seen.push(k); } gong() {} organ() {} dispose() { seen.push('gone'); } }
  const audio = { live: false, audio: { context, master: { gain: { value: 0.65 } }, setCabin: (v) => cabin.push(v) } }, run = { audio, disposed: false, cleanups: [], listen() {} };
  const g = createArenaMatch(2), a = new RinkAtmosphere(run, { arena: true, RinkAudio: Fake, horn: (k) => seen.push(k), man: (i) => nameOf(g, ['hcd', 'zsc'], i), lang: () => 'de', translate: (s) => germanOf(s, same) });
  const go = (s, view = { phase: 'ready' }) => { for (let i = 0; i < s * 60; i++) { context.currentTime += DT; a.frame(DT, g, view); } };
  a.reset(); go(2); a.event({ kind: 'whistle', why: 'stuck' }, g);
  assert.deepEqual(seen, [], 'the sound is off');
  audio.live = true; go(2);
  assert.match(spoken[0].text, /^Herzlich willkommen im Eisstadion Davos!/);
  assert.ok(spoken[0].volume > 0.4 && spoken[0].volume < 0.65 && spoken[0].voice.name === 'Anna');
  assert.ok(seen.at(-1).ice && seen.at(-1).talking);
  go(0.1, { phase: 'running', replay: true });
  assert.equal(seen.at(-1).ice, null, 'nothing on the ice is heard in the replay');
  // switched off in mid-sentence: no frame need come any more
  audio.live = false; listeners.statechange();
  assert.equal(spoken[1], 'cancel');
  audio.live = true; a.reset(); go(2);
  assert.match(spoken[2].text, /^Herzlich/, 'a restart welcomes again');
  a.event({ kind: 'goal', team: 0, scorer: 0, assist: -1 }, g);
  assert.equal(seen.at(-1), 'horn'); assert.equal(spoken[3], 'cancel', 'the goal goes first');
  run.disposed = true; for (const f of run.cleanups.splice(0).reverse()) f();
  assert.equal(seen.at(-1), 'gone'); assert.deepEqual(listeners, {}); assert.equal(cabin.at(-1), 0);
  const n = seen.length; go(5); assert.equal(seen.length, n); assert.equal(spoken.length, 4);
});

// --- The voices ------------------------------------------------------------------------------------------------------------------
test('the hall and the bank are made a voice at a time, at their loudness, and their loops have no seam', () => {
  for (const [names, share, stereo] of [[HALL, 1, true], [HALL, 0.4, false], [BANK, 1, true]]) {
    const made = {}; let steps = 0, samples = 0;
    for (const s of bank(names, { share, stereo })) { steps++; if (s) { made[s.name] = s; samples += s.channels.length * s.channels[0].length; } }
    assert.deepEqual(Object.keys(made), names);
    assert.ok(steps > (names === HALL ? 80 : 10));
    assert.ok(samples * 4 < (stereo ? 4e6 : 1.8e6), `${samples * 4} bytes`);
    for (const s of Object.values(made)) for (const d of s.channels) {
      let top = 0, sum = 0, jump = 0;
      for (let i = 0; i < d.length; i++) { top = Math.max(top, Math.abs(d[i])); sum += d[i] * d[i]; if (i) jump = Math.max(jump, Math.abs(d[i] - d[i - 1])); }
      assert.ok(Number.isFinite(sum) && top <= 0.96 && Math.sqrt(sum / d.length) > SOUNDS[s.name].rms * 0.3, `${s.name} ${top} ${Math.sqrt(sum / d.length)}`);
      if (s.loop) assert.ok(Math.abs(d[0] - d[d.length - 1]) <= jump, `${s.name} comes round`);
      else assert.ok(Math.abs(d[d.length - 1]) < 0.03, `${s.name} ends in silence`);
    }
  }
  const ir = hallResponse(RATE, 0.7, 1)[0];
  const e = (a, b) => ir.slice(a * RATE, b * RATE).reduce((s, v) => s + v * v, 0);
  assert.ok(e(0, 0.2) > 8 * e(0.45, 0.65), 'the echo dies away');
});

// --- The recordings (js/rink-lines.js) ----------------------------------------------------------------------------------------------
test('every line of the speaker is made of clips that say the same', async () => {
  const { TOP_SCORE, clipsFor, speakerClips } = await import('../js/rink-lines.js');
  const { readFileSync, existsSync } = await import('node:fs');
  const list = speakerClips(), by = new Map(list.map((c) => [c.id, c]));
  assert.equal(by.size, list.length, 'no id twice');
  const g = createArenaMatch(1), man = (i) => nameOf(g, ['hcd', 'zsc'], i), plain = (s) => s.toLowerCase().replace(/[^a-zäöü0-9]+/g, ' ').trim();
  g.so = { by: 7 }; g.period = 3;
  const events = [{ kind: 'welcome' }, { kind: 'faceoff' }, { kind: 'shootout' }, { kind: 'next', side: 1 }, { kind: 'periodEnd', period: 1 }, { kind: 'periodEnd', period: 2 }, { kind: 'over' }];
  for (let i = 0; i < 10; i++) for (const assist of [-1, i < 5 ? (i + 1) % 5 : 5 + ((i + 1) % 5)]) events.push({ kind: 'goal', team: i < 5 ? 0 : 1, scorer: i, assist }, { kind: 'goal', so: true, team: i < 5 ? 0 : 1, scorer: i, assist: -1 });
  for (const [us, them] of [[2, 1], [0, TOP_SCORE]]) for (const e of events) {
    Object.assign(g, { us, them, clock: 0 });
    const line = speakerLine(e, g, man), clips = clipsFor(e, g, (i) => man(i)[0]);
    assert.ok(line && clips.every((id) => by.has(id)), `${JSON.stringify(e)}: ${clips}`);
    assert.equal(plain(clips.map((id) => by.get(id).de).join(' ')), plain(germanOf(line.text, same)));
  }
  // what has been recorded says what the game says today
  const home = new URL('../assets/sounds/speaker/', import.meta.url), manifest = JSON.parse(readFileSync(new URL('clips.json', home), 'utf8'));
  for (const [lang, ids] of Object.entries(manifest)) for (const [id, text] of Object.entries(ids)) {
    assert.equal(text, by.get(id)?.[lang], `${lang}/${id}: npm run build:speaker`);
    assert.ok(existsSync(new URL(`${lang}/${id}.mp3`, home)), `${lang}/${id}`);
  }
});

test('a clip loses the silence at its ends and comes out as loud as the others', async () => {
  const { trim } = await import('../js/rink-clips.js');
  const d = Float32Array.from({ length: 32000 }, (_, i) => (i > 8000 && i < 20000 ? 0.05 * Math.sin(i / 9) : 0.001)), t = trim(d, 32000);
  assert.ok(Math.abs(t.from - 0.24) < 0.01 && Math.abs(t.to - 0.665) < 0.01, JSON.stringify(t));
  assert.ok(t.gain > 2 && t.gain * 0.05 <= 0.9);
  assert.ok(Number.isFinite(trim(new Float32Array(100), 32000).gain));
});

test('a recorded line is heard to its end, the browser\'s voice is given up on when it never reports back', () => {
  for (const [how, heard] of [['recorded', true], [true, false]]) {
    let stopped = false;
    const a = new Announcer({ gong() {}, speak: () => how, stop: () => { stopped = true; } });
    a.say({ text: 'Goal, assist', rank: 3, after: 0, stale: 3 });
    for (let t = 0; t < 15; t += 0.02) a.tick(0.02);
    assert.equal(stopped, !heard); assert.equal(a.talking, heard);
  }
});
