import { Voices } from './voices.js';

// js/radio.js
// The radio: a dispatcher or a tower calls, one after the other, with the hiss and the click of a set (js/voices.js 'radio'). What is
// said and to which step of which mission: RADIO, the texts in js/voice-lines.js. Behind the player's car the police speak through
// their own loudspeaker (createPatrolVoice, js/wef-pursuit-world.js drives them).

/** Mission → what is said at its start, when a step begins (its id), at its end */
export const RADIO = {
  'rega-lawine': { start: 'rega-lawine-start', winch: 'rega-lawine-winch', return: 'rega-spital', done: 'rega-done' },
  'rega-rettung': { start: 'rega-rettung-start', in: 'rega-rettung-in', return: 'rega-spital', done: 'rega-done' },
  'toeff-unfall': { start: 'rega-toeff-start', return: 'rega-spital', done: 'rega-done' },
  'polizei-verfolgung': { start: 'kapo-chase', stop: 'kapo-stop', arrest: 'kapo-arrest', done: 'kapo-done' },
  'toeff-unfall-polizei': { start: 'kapo-toeff', done: 'kapo-done' }
};
/** Which line the mission's present state calls for, null for none: `run` { def, phase, index } */
export function radioLine(run) {
  const R = RADIO[run?.def?.id];
  if (!R) return null;
  if (run.phase === 'done') return R.done || null;
  if (run.phase !== 'ready' && run.phase !== 'running') return null;
  return run.index ? R[run.def.objectives[run.index]?.id] || null : R.start;
}

/** A radio set: call(id) says a line once whatever is being said is through; `now`: over it */
export class Radio {
  constructor(audio, lang) { this.voices = new Voices(audio, lang); this.queue = []; this.now = null; this.wait = 0; }
  load(prefix) { return this.voices.load(prefix); }
  call(id, { now = false, after = 0 } = {}) {
    if (now) { this.queue.length = 0; this.now?.stop(); this.now = null; }
    if (id === 'kapo-chase' && this.voices.lang() === 'de') this.voices.audio?.effects?.get('police-radio');
    this.queue.push(id); this.wait = Math.max(this.wait, after);
  }
  update(dt) {
    if (this.now && !this.now.over) return;
    if (this.now) {
      if (!this.premixed) this.voices.squelch(0.05);
      this.now = null; this.wait = Math.max(this.wait, 0.5);
    }
    if ((this.wait -= dt) > 0 || !this.queue.length) return;
    const id = this.queue[0];
    // The Swiss German chase dispatch already includes both clicks and the radio filter.
    if (id === 'kapo-chase' && this.voices.lang() === 'de' && this.voices.live) {
      const effects = this.voices.audio.effects;
      this.now = effects.play('police-radio', 0.72);
      if (this.now) { this.premixed = true; this.queue.shift(); return; }
      if (effects.loading('police-radio') && this.wait > -1) return;
    }
    this.premixed = false;
    this.queue.shift();
    if (!this.voices.has(id) || !this.voices.live) return;
    this.voices.squelch(0.07);
    this.now = this.voices.say(id, 'radio', { gain: 0.85, after: 0.14 });
  }
  clear() { this.queue.length = 0; this.now?.stop(); this.now = null; }
}

/** The dispatchers of RADIO, following the mission that runs */
export function createDispatch({ audio, lang, missions }) {
  const radio = new Radio(audio, lang);
  let run = null, said = null;
  return {
    radio,
    update(dt) {
      const r = missions?.run || null;
      if (r !== run) { run = r; said = null; radio.clear(); if (r && RADIO[r.def.id]) radio.load(RADIO[r.def.id].start.split('-')[0] + '-'); }
      if (!run || !RADIO[run.def.id]) return;
      const id = radioLine(run);
      // (a restart: from the beginning again; until its clip has come the first line waits)
      if (id && id !== said && (said || radio.voices.has(id))) { said = id; radio.call(id, { after: 0.6 }); }
      radio.update(dt);
    }
  };
}

/** What the patrol behind one calls: `state` { on, cause, driving, held }, what was said last → an id or null; pure */
export function patrolCall({ on, cause, driving, held }, n) {
  if (!on) return null;
  if (!driving) return 'police-foot';
  if (held) return 'police-held';
  return n === 0 ? (cause === 'gate' ? 'police-gate' : 'police-halt') : `police-again-${(n - 1) % 2}`;
}
const NEAR = 14, REACH = 140;
export function createPatrolVoice({ audio, lang }) {
  const voices = new Voices(audio, lang);
  let voice = null, n = 0, wait = 0, last = null;
  return {
    /** `cops` [{ x, z }], (x, z) the player */
    update(dt, state, cops, x, z) {
      const c = cops?.[0], d = c ? Math.min(...cops.map((q) => Math.hypot(q.x - x, q.z - z))) : Infinity, k = Math.max(0, Math.min(1, 1 - (d - NEAR) / (REACH - NEAR))) ** 1.5;
      if (voice && !voice.over) { voice.gain(k); return; }
      voice = null;
      if (!state.on) { n = 0; wait = 1.4; last = null; return; }
      voices.load('police-');
      const id = patrolCall(state, n);
      // (something new is said soon, the same again after a while)
      if ((wait -= dt) > (id !== last && last && !id.startsWith('police-again') ? 6 : 0) || k < 0.05 || !voices.has(id)) return;
      voice = voices.say(id, 'megaphone', { gain: k, outside: true });
      if (voice) { last = id; n++; wait = 7.5 + (n % 3) * 1.5; }
    }
  };
}
