import { tally } from './play-stats.js';
import { EffectLoop, PICK } from './audio-effects.js';
import * as THREE from 'three/webgpu';
import { Interior } from './missions-fun.js';
import { BONES, Cast, OUTFITS, boxOf, fewer, part } from './mission-people.js';
import { chosenFigure } from './player-figure.js';
import {
  CHIPS, FIELDS, LIMIT, SLOT_STAKES, backText, brokeText, closesAt, closingText, createBlackjack, createLayout, createShoe, isOpen, lastRoundText, layText, leaveText, limitText, nightOf, noMoreText, numberText,
  outcomeText, playRoulette, playSlot, poorText, RANKS, rankOf, REEL, roundText, secureRandom, shuffledText, SUITS, suitOf, valueOf, welcomeText
} from './casino.js';
import { BLACKJACK, CARD, MACHINES, ROOM, ROULETTE, buildCards, buildChips, buildReels, buildRoom, buildWheel, fieldAt, roomMaterials } from './casino-tables.js';
import { createPanel } from './casino-panel.js';

// js/casino-room.js
// An evening in the Casino Davos, loaded on the way in (js/casino-world.js): the room (js/casino-tables.js), the croupiers and
// a few guests, the camera that goes to a table and looks at what matters there, and the three games as they are seen.
// What is seen never decides anything: js/casino.js has drawn the number, the cards and the reels and moved the money
// before the ball rolls, so nothing here can be broken off to somebody's advantage. `pending` is the winnings already
// booked but not yet shown: the money at the top leaves them out until the ball lies.
// The room floats high over its door like the other interiors (js/missions-fun.js Interior) and is gone on the way out.

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// the staff in black with a dark red bow tie
OUTFITS.croupier ||= { top: 0x17171a, hem: 0.88, puff: 0.008, legs: 0x1d1e22, shoes: 0x121214, gear: () => [
  part(boxOf(0.034, 0.026, 0.012, 0.022, 1.522, 0.066, -0.15), 0x8e1f2a, BONES.CHEST), part(boxOf(0.034, 0.026, 0.012, -0.022, 1.522, 0.066, -0.15), 0x8e1f2a, BONES.CHEST), part(boxOf(0.013, 0.016, 0.016, 0, 1.522, 0.068), 0x6d1620, BONES.CHEST)] };

// --- Sound: the ball in its bowl, chips, cards, the reels' stops, three soft notes for a win ------------------------------------------
class TableSounds {
  constructor(audio) { this.audio = audio; }
  get ctx() { const a = this.audio; return a && a.enabled && a.context?.state === 'running' && a.mix ? a.context : null; }
  get out() {
    const c = this.ctx;
    if (!c) return null;
    if (!this.gain) {
      this.gain = c.createGain(); this.gain.gain.value = 0.5; this.gain.connect(this.audio.mix);
      const n = c.sampleRate, b = c.createBuffer(1, n, n), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
    }
    return this.gain;
  }
  burst(freq, q, level, length, when = 0) {
    const out = this.out, c = this.ctx;
    if (!out) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + when;
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + length + 0.02);
  }
  take(among) { const fx = this.audio?.effects, out = this.out; return !!out && !!fx?.get('casino-chips') && !!fx.play('casino-chips', 0.9, out, { cue: fx.take('casino-chips', among), rate: 0.95 + 0.1 * Math.random() }); }
  /** Every frame: the guests round the tables */
  room() { const fx = this.audio?.effects; fx?.get('casino-chips'); fx?.get('roulette-ball'); (this.guests ??= new EffectLoop(this.audio, 'crowd-indoor')).set(0.15); }
  chip() { if (this.take(PICK.chip)) return; this.burst(4200, 6, 0.5, 0.05); this.burst(3100, 7, 0.35, 0.05, 0.035); }
  card() { if (this.take(PICK.card)) return; this.burst(1900, 0.8, 0.22, 0.11); }
  stop() { this.burst(420, 2, 0.8, 0.08); this.burst(1500, 3, 0.3, 0.04); }
  tick() { this.burst(2600, 9, 0.35, 0.03); }
  win() {
    const out = this.out, c = this.ctx;
    if (!out) return;
    [523.25, 659.25, 783.99].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * 0.11; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(g).connect(out); o.start(t); o.stop(t + 0.95); });
  }
  /** The ball rolling, for `seconds` */
  roll(seconds) {
    const out = this.out, c = this.ctx;
    this.quiet();
    if (!out) return;
    // (the recorded ball leaves its track 5.1 s after the throw)
    this.ball = this.audio.effects?.play('roulette-ball', 1.3, out, { after: Math.max(0, seconds - 5.1) });
    if (this.ball) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 5; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(420, t + seconds);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.3); g.gain.linearRampToValueAtTime(0.07, t + seconds);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + seconds + 0.05); this.rolling = [s, g];
  }
  quiet() { this.ball?.stop(0.3); this.ball = null; if (this.rolling) { try { this.rolling[0].stop(); } catch { /* (it has stopped by itself) */ } this.rolling = null; } }
  dispose() { this.quiet(); this.guests?.stop(0.4); this.gain?.disconnect(); }
}

/**
 * Into the casino. `hooks` { controllerManager, cameraSystem, audio }; `bank`, `evening` (js/casino.js); `clock` the game's;
 * `onLeave()` when the player goes or the house closes. update(dt) every frame after the game's camera; dispose() on the way out.
 */
export function openCasino({ scene, hooks, actions, touch, clock, bank, evening, rand = secureRandom, onLeave }) {
  const few = fewer(), group = new THREE.Group(), cs = hooks.cameraSystem;
  group.name = 'Casino';
  scene.add(group);
  const run = { group, scene, hooks, cleanups: [] };
  cs.resetOrbit?.();
  let materials, still, wheel, chips, cards, reels;
  const door = hooks.controllerManager.entities.person.position;
  const room = new Interior(run, { x: door.x, z: door.z }, (g) => {
    materials = roomMaterials(g.position);
    still = buildRoom(g, materials, few); wheel = buildWheel(g, materials, few); chips = buildChips(g, materials); cards = buildCards(g, materials, few); reels = buildReels(g, materials, few);
  });
  const o = room.origin, sounds = new TableSounds(hooks.audio);

  // --- The people: the player's own figure in the room, the staff, some guests
  const cast = new Cast(run, 8), people = [], ground = () => o.y;
  const person = (x, z, yaw, look) => { const f = cast.add({ outfit: 'own', ...look }); f.place(o.x + x, o.z + z, yaw, ground); f.mesh.castShadow = false; f.shown = true; const p = { f, x, z, yaw }; people.push(p); return p; };
  const mine = chosenFigure(), other = (id, or) => (id === mine ? or : id); // (nobody meets their own double)
  const me = person(1.05, 1.9, Math.PI + 0.12, { model: mine, me: true, seed: 0.29 });
  const croupier = person(-4.35, -1.78, 0.25, { model: other('m02', 'm04'), outfit: 'croupier', seed: 0.4 });
  const dealer = person(BLACKJACK.x, BLACKJACK.z - 0.42, 0, { model: other('f01', 'f04'), outfit: 'croupier', female: true, seed: 0.6 });
  person(6.75, -2.7, Math.PI / 2, { model: other('m04', 'm02'), seed: 0.8 });
  if (!few) {
    person(0, -5.2, 0, { model: other('f04', 'f02'), outfit: 'croupier', female: true, seed: 0.15 });
    person(-1.72, -0.95, -Math.PI / 2 - 0.15, { model: other('f02', 'f01'), female: true, seed: 0.7 });
    person(4.85, -0.95, -Math.PI / 2 + 0.2, { model: other('f01', 'f02'), female: true, seed: 0.05 });
  }

  // --- What is going on
  let place = 'room', look = 'roulette', now = 0, gone = false, pending = 0, closing = 0, warned = false, goingAt = 0;
  let show = null; // the round on show: { kind, t, r, … }; no new one until it is over
  let chip = CHIPS[0], slotStake = SLOT_STAKES[0], lastHit = null, after = null; // (after: the bets still lying round the winning number)
  const layout = createLayout(), jack = createBlackjack({ shoe: createShoe(rand), bank });
  let laid = [], laidBefore = [], laidOut = []; // blackjack: the chips of the stake, of the last one, the cards on the table
  const laidTotal = () => laid.reduce((a, b) => a + b, 0);

  const panel = createPanel({
    back: () => back(), go: (id) => go(id), look: (id) => { look = id; },
    field(id) {
      if (busy()) return;
      const no = layout.lay(id, chip, bank.francs);
      if (no) { panel.say(no === 'poor' ? poorText() : limitText()); return; }
      after = null; lastHit = null; sounds.chip(); refresh();
    },
    chip(n) {
      if (busy()) return;
      if (place === 'roulette') { chip = n; panel.chip(n); return; }
      if (laidTotal() + n > LIMIT.max) { panel.say(limitText()); return; }
      if (laidTotal() + n > bank.francs) { panel.say(poorText()); return; }
      clearCards(); laid.push(n); sounds.chip(); refresh();
    },
    undo() { if (busy()) return; if (place === 'roulette') layout.undo(); else laid.pop(); sounds.chip(); refresh(); },
    clear() { if (busy()) return; if (place === 'roulette') layout.clear(); else laid = []; refresh(); },
    repeat() {
      if (busy()) return;
      if (place === 'roulette') { if (layout.repeat(bank.francs)) panel.say(poorText()); else { after = null; lastHit = null; } }
      else if (laidBefore.reduce((a, b) => a + b, 0) > bank.francs) panel.say(poorText());
      else { clearCards(); laid = laidBefore.slice(); }
      sounds.chip(); refresh();
    },
    main: () => start(), act: (what) => decide(what),
    stake(n) { if (busy()) return; slotStake = n; refresh(); }
  });
  const busy = () => !!show || closing > 0;

  function refresh() {
    const purse = bank.francs - pending, S = jack.state, playing = S.phase === 'play' || show?.kind === 'cards';
    const stake = place === 'roulette' ? show?.r.staked ?? layout.total : place === 'blackjack' ? (playing ? S.hands.reduce((n, h) => n + h.stake, 0) + S.insured : laidTotal()) : place === 'slots' ? slotStake : 0;
    // (what lies on the table but is not paid yet is already missing from the purse shown)
    const open = place === 'roulette' && !show ? layout.total : place === 'blackjack' && !playing ? laidTotal() : 0;
    panel.money({ purse: purse - open, stake, last: evening.last, net: evening.net });
    if (place === 'roulette') {
      panel.bets(show ? show.r.bets : layout.bets(), show ? null : lastHit); panel.chip(chip);
      panel.can({ chips: () => true, undo: layout.total > 0, clear: layout.total > 0, repeat: layout.canRepeat, main: layout.total > 0 });
    } else if (place === 'blackjack') {
      const mid = S.phase === 'play' && !show;
      panel.cards(handsShown(), mid ? (what) => jack.can(what) : null, jack.insurance);
      if (!mid) panel.can({ chips: (n) => !show && laidTotal() + n <= Math.min(LIMIT.max, bank.francs), undo: laid.length > 0, clear: laid.length > 0, repeat: !laid.length && laidBefore.length > 0, main: !show && laid.length > 0 });
    } else if (place === 'slots') {
      panel.chip(slotStake);
      panel.can({ chips: (n) => n <= purse, main: !show && slotStake <= purse });
    }
    layChips();
  }

  // --- The chips on the tables
  function layChips() {
    const out = [], at = new THREE.Vector3(), y = BLACKJACK.top + 0.006;
    const bets = show?.kind === 'spin' ? show.r.bets : after ? after.bets : layout.bets();
    for (const [id, francs] of Object.entries(bets)) {
      const fallen = after || show?.done, won = fallen ? winsWith(id) : 0;
      if (fallen && !won) continue; // (the lost ones are swept away)
      fieldAt(id, at); out.push({ x: at.x, y: at.y, z: at.z, francs });
      if (won) out.push({ x: at.x + 0.062, y: at.y, z: at.z - 0.03, francs: won });
    }
    const S = jack.state;
    if (laidOut.length) S.hands.forEach((h, i) => {
      // (once it is over: the stake back with what it won beside it, or taken away)
      const spot = { x: handX(i), y, z: BLACKJACK.z + 0.98 }, beside = { ...spot, x: spot.x + 0.08 }, over = S.phase === 'over' && !show;
      if (over && ['lost', 'bust'].includes(h.outcome)) return;
      out.push({ ...spot, francs: h.doubled ? h.stake / 2 : h.stake });
      if (h.doubled) out.push({ ...beside, francs: h.stake / 2 });
      if (over && h.outcome !== 'push') out.push({ ...spot, x: spot.x - 0.08, francs: h.outcome === 'natural' ? Math.ceil(h.stake * 1.5) : h.stake });
    });
    else if (laid.length) out.push({ x: BLACKJACK.x, y, z: BLACKJACK.z + 0.98, francs: laidTotal() });
    if (laidOut.length && S.insured && (S.phase === 'play' || show || S.result.dealerNatural)) out.push({ x: BLACKJACK.x, y, z: BLACKJACK.z + 0.62, francs: S.insured });
    chips.show(out);
  }
  /** What the field wins with the number on show, 0 for nothing */
  const winsWith = (id) => (after || show?.r)?.pays[id] || 0;

  // --- Roulette: the ball
  const SPIN = 6.4; let rotorAt = 0, rotorSpeed = 0.35, rest = null; // (rest: the pocket the ball lies in)
  function spin() {
    const bets = layout.bets(), r = playRoulette(layout, bank, rand);
    if (!r) { panel.say(layout.total ? poorText() : layText()); return; }
    r.pays = Object.fromEntries(Object.entries(bets).map(([id, francs]) => [id, FIELDS[id].covers(r.n) ? francs * FIELDS[id].pays : 0]));
    pending = r.paid;
    // the wheel turns one way, the ball the other: its way is laid backwards from the pocket where it will lie
    show = { kind: 'spin', t: 0, r, seat: wheel.pocket(r.n) }; after = null; rest = null; lastHit = null;
    rotorSpeed = 2.1;
    sounds.roll(SPIN - 1.2); panel.away(true); panel.say(noMoreText(), { seconds: 2 }); refresh();
  }
  function rollBall(dt) {
    const target = show?.kind === 'spin' && show.t < SPIN ? 2.1 - 1.3 * smooth(show.t / SPIN) : 0.35;
    rotorSpeed += (target - rotorSpeed) * Math.min(1, dt * 1.2);
    rotorAt = (rotorAt + rotorSpeed * dt) % TAU;
    wheel.rotor.rotation.y = rotorAt;
    // (a pocket at the angle a of the wheel stands at a − rotation in the room: js/casino-tables.js)
    if (show?.kind === 'spin') {
      const left = Math.max(0, SPIN - show.t), a = show.seat - rotorAt, way = left * 1.5 + left * left * 0.62; // (rad still to go, faster the longer ago)
      const fall = smooth((1.7 - left) / 1.25), hop = left > 0 && left < 1.0 ? Math.abs(Math.sin(left * 9)) * 0.022 * left : 0;
      wheel.ball.visible = true;
      wheel.setBall(wheel.TRACK + (wheel.POCKET - wheel.TRACK) * fall, a + way, hop);
      if (left < 1.1 && !show.fell) { show.fell = true; if (!sounds.ball) sounds.tick(); } else if (left < 0.65 && show.fell && !show.fell2) { show.fell2 = true; if (!sounds.ball) sounds.tick(); }
    } else if (rest !== null) wheel.setBall(wheel.POCKET, rest - rotorAt);
  }

  // --- Blackjack: the cards. laidOut: { card, hand (-1 the dealer), i, from (s), x, z, yaw, flip }
  const handX = (i) => BLACKJACK.x + (jack.state.hands.length > 1 ? (i ? 0.3 : -0.3) : 0);
  const SHOE = { x: BLACKJACK.x + 0.78, z: BLACKJACK.z + 0.36 }, DEAL = 0.42;
  const cardText = (c) => `${RANKS[rankOf(c)]}${SUITS[suitOf(c)]}`;
  function clearCards() { if (jack.state.phase !== 'play') laidOut = []; }
  /** New cards of the state come out of the shoe, one after the other; those of a split hand move over */
  function layCards() {
    const S = jack.state;
    if (S.hands.length > 1 && !laidOut.some((c) => c.hand === 1)) { const c = laidOut.find((k) => k.hand === 0 && k.i === 1); if (c) { c.hand = 1; c.i = 0; } }
    let at = Math.max(now, ...laidOut.map((c) => c.from + DEAL * 0.8));
    const want = [...S.hands.flatMap((h, hand) => h.cards.map((card, i) => ({ card, hand, i }))), ...S.dealer.map((card, i) => ({ card, hand: -1, i }))];
    for (const w of want) if (!laidOut.some((c) => c.hand === w.hand && c.i === w.i)) { laidOut.push({ ...w, from: at, x: SHOE.x, z: SHOE.z, yaw: -0.5, flip: 1 }); at += DEAL * 0.8; }
    show = { kind: 'cards', t: 0, until: at + DEAL * 0.35, r: S.result ? { ...S.result } : null };
  }
  const seat = (c) => {
    const n = laidOut.filter((k) => k.hand === c.hand).length, step = Math.min(0.062, 0.3 / n);
    return c.hand < 0 ? { x: BLACKJACK.x + (c.i - (n - 1) / 2) * (n > 4 ? 0.09 : CARD.w + 0.012), z: BLACKJACK.z + 0.28 } : { x: handX(c.hand) + (c.i - (n - 1) / 2) * step, z: BLACKJACK.z + 0.79 - c.i * 0.006 };
  };
  function moveCards(dt) {
    const list = [];
    for (const c of laidOut) {
      if (now < c.from) continue;
      if (!c.heard) { c.heard = true; sounds.card(); refresh(); }
      const s = seat(c), k = 1 - Math.exp(-dt * 13);
      c.x += (s.x - c.x) * k; c.z += (s.z - c.z) * k; c.yaw += (0 - c.yaw) * k; c.flip = 1 - smooth((now - c.from - 0.1) / 0.26);
      list.push({ card: c.card, x: c.x, y: BLACKJACK.top + 0.008 + c.i * 0.0012, z: c.z, yaw: c.yaw, flip: c.flip });
    }
    cards.show(list);
  }
  /** The hands as the panel tells them: only what has fallen */
  function handsShown() {
    const S = jack.state, seen = (hand) => laidOut.filter((c) => c.hand === hand && now >= c.from).sort((a, b) => a.i - b.i).map((c) => c.card), out = [], over = S.phase === 'over' && !show;
    if (!laidOut.length) return out;
    const d = seen(-1);
    if (d.length) out.push({ who: 'dealer', cards: d.map(cardText).join(' '), total: String(valueOf(d).total) });
    S.hands.forEach((h, i) => { const c = seen(i); if (c.length) out.push({ who: 'you', cards: c.map(cardText).join(' '), total: String(valueOf(c).total), note: over ? outcomeText(h.outcome) : null, turn: S.phase === 'play' && i === S.at && S.hands.length > 1 }); });
    return out;
  }
  function deal() {
    const stake = laidTotal();
    laidOut = [];
    if (!jack.deal(stake)) { panel.say(stake ? poorText() : layText()); return; }
    laidBefore = laid; laid = [];
    if (jack.state.shuffled) panel.say(shuffledText(), { seconds: 1.8 });
    layCards(); pending = jack.state.result?.paid || 0; refresh();
  }
  function decide(what) {
    if (show || jack.state.phase !== 'play' || !jack.act(what)) return;
    if (what !== 'hit' && what !== 'stand') sounds.chip();
    layCards(); pending = jack.state.result?.paid || 0; refresh();
  }

  // --- The machine: the reels run on and stop where they were drawn, always after the same time
  const STOPS = [1.0, 1.4, 1.8], SPEED = 15, turned = [REEL.indexOf('edelweiss'), REEL.indexOf('bell'), REEL.indexOf('sledge')].map((s) => reels.angleOf(s));
  reels.reels.forEach((m, i) => { m.rotation.x = turned[i]; });
  function pull() {
    const r = playSlot(slotStake, bank, rand);
    if (!r) { panel.say(poorText()); return; }
    pending = r.paid;
    show = { kind: 'reels', t: 0, r, stopped: 0, end: r.stops.map((s, i) => { const a = reels.angleOf(s), least = turned[i] + SPEED * STOPS[i] * 0.8; return a + Math.ceil((least - a) / TAU) * TAU; }), begin: turned.slice() };
    sounds.tick(); panel.pays(null); refresh();
  }
  function turnReels() {
    if (show?.kind !== 'reels') return;
    for (let i = 0; i < 3; i++) {
      const T = STOPS[i], k = clamp(show.t / T, 0, 1), e = k < 0.8 ? k * 1.0 / 0.9 : 1 - ((1 - k) ** 2) / (0.2 * 0.9 * 2); // (even, then braked)
      turned[i] = show.begin[i] + (show.end[i] - show.begin[i]) * Math.min(1, e);
      reels.reels[i].rotation.x = turned[i];
      if (k >= 1 && show.stopped === i) { show.stopped++; sounds.stop(); }
    }
  }

  // --- A round's end: the money shown, the word, the account
  function settle(r) {
    pending = 0;
    evening.record(r.staked, r.paid);
    tally('casino');
    const won = r.paid > r.staked;
    if (won) sounds.win();
    panel.say(roundText(r), { win: won, seconds: won ? 3.4 : 2.6 });
  }
  function step(dt) {
    if (!show) return;
    show.t += dt;
    if (show.kind === 'spin') {
      if (show.t >= SPIN && !show.done) { show.done = true; rest = show.seat; sounds.quiet(); sounds.tick(); panel.say(numberText(show.r.n), { seconds: 1.7 }); layChips(); }
      if (show.t >= SPIN + 1.8) { const r = show.r; after = r; lastHit = r.n; show = null; panel.away(false); settle(r); refresh(); panel.focus(panel.views.roulette.querySelector("[data-act='repeat']:not(:disabled)"), true); if (goingAt) go('room'); }
    } else if (show.kind === 'cards') {
      if (now >= show.until) { const r = show.r; show = null; if (r) settle(r); refresh(); if (goingAt && r) goingAt = now + 1.6; else if (goingAt && jack.state.phase === 'play') back(); } // (on the way out: the hand just dealt stands, and its end is shown)
    } else if (show.t >= STOPS[2] + 0.25) {
      const r = show.r, line = r.stops.map((s) => REEL[s]);
      show = null;
      if (r.times) panel.pays(new Set(line).size === 1 ? line[0] : 'pair');
      for (let i = 0; i < 3; i++) turned[i] %= TAU;
      settle(r); refresh(); if (goingAt) go('room');
    }
  }
  /** What is on show, at once at its end */
  function hurry() {
    if (show?.kind === 'spin' && show.t < SPIN) { show.t = SPIN; return true; }
    if (show?.kind === 'reels' && show.t < STOPS[2]) { show.t = STOPS[2]; return true; }
    if (show?.kind === 'cards') { for (const c of laidOut) c.from = Math.min(c.from, now); show.until = now + 0.45; return true; }
    return false;
  }

  // --- From table to table, and out
  function start() { if (closing || hurry()) return; if (place === 'roulette') spin(); else if (place === 'blackjack') { if (jack.state.phase !== 'play') deal(); } else if (place === 'slots') pull(); }
  function go(id) {
    if (closing && id !== 'room') return;
    if (id !== place) panel.quiet();
    place = id; goingAt = 0;
    if (id === 'room') { layout.clear(); laid = []; after = null; lastHit = null; clearCards(); }
    else { look = id; sounds.chip(); if (bank.francs < LIMIT.min) panel.say(brokeText(), { seconds: 4 }); }
    me.f.shown = id === 'room';
    panel.away(false); panel.show(id); panel.pays(null); refresh();
  }
  function back() {
    if (gone) return;
    if (place === 'room') { onLeave(); return; }
    // (in the middle of a round: it is brought to its end first, open hands stand)
    if (show) { goingAt = now + 0.1; hurry(); return; }
    if (place === 'blackjack' && jack.state.phase === 'play') { jack.standAll(); layCards(); pending = jack.state.result.paid; goingAt = now + 30; refresh(); return; }
    go('room');
  }
  /** The house closes: no new round; the one going on is played out, then everybody goes */
  function hours() {
    const total = clock.total, until = (((closesAt(total) - total) % 1440) + 1440) % 1440;
    if (!warned && isOpen(total) && until <= 10) { warned = true; panel.say(closingText(total), { seconds: 5 }); }
    if (!isOpen(total) && !closing) {
      if (show) return;
      if (jack.state.phase === 'play') { jack.standAll(); layCards(); pending = jack.state.result.paid; refresh(); return; }
      closing = now + 3; panel.away(true); panel.say(lastRoundText(), { seconds: 4 });
    }
    if (closing && now > closing) onLeave();
  }

  // --- The keys and the gamepad (the fingers have the panel's own buttons)
  const nav = (id, dx, dy, keys, pad) => ({ id: `cas-${id}`, label: '', touch: false, hint: false, keys, pad, run: () => panel.move(dx, dy) });
  const off = actions.layer('casino', [
    nav('left', -1, 0, ['KeyA', 'ArrowLeft'], 'left'), nav('right', 1, 0, ['KeyD', 'ArrowRight'], 'right'), nav('up', 0, -1, ['KeyW', 'ArrowUp'], 'up'), nav('down', 0, 1, ['KeyS', 'ArrowDown'], 'down'),
    { id: 'cas-press', label: '', touch: false, hint: false, keys: ['Enter', 'NumpadEnter'], pad: 'a', run: () => press() },
    { id: 'cas-main', label: '', touch: false, hint: false, keys: ['Space'], pad: 'x', run: () => { if (!hurry()) panel.main(); } },
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ id: `cas-${n}`, label: '', touch: false, hint: false, keys: [`Digit${n}`, `Numpad${n}`], run: () => panel.key(n) })),
    { id: 'cas-back', leave: true, touch: false, hint: false, label: () => (place === 'room' ? leaveText() : backText()), keys: ['KeyF', 'Escape'], pad: 'b', run: back }
  ], { replace: true, rank: 5 });
  function press() { if (!hurry()) panel.press(); }
  // (a tap on the picture brings what is on show to its end)
  const tap = (e) => { if (!panel.root.contains(e.target)) hurry(); };
  addEventListener('pointerdown', tap);
  const jump = actions.override('up');
  actions.relabel('up', null);
  touch?.reset?.();

  // --- The camera: `at` what it looks at, `from` the way to it, `w`, `h` how much of it has to be seen (half, m)
  const VIEWS = {
    roulette: { at: [ROULETTE.x, 0.95, ROULETTE.z + 0.02], from: [0, 0.86, 0.62], w: 1.72, h: 0.62 },
    wheel: { at: [ROULETTE.wheel.x, 0.98, ROULETTE.wheel.z], from: [0.12, 0.8, 0.62], w: 0.56, h: 0.5 },
    blackjack: { at: [BLACKJACK.x, 0.95, BLACKJACK.z + 0.57], from: [0, 0.86, 0.55], w: 0.62, h: 0.5 },
    slots: { at: [MACHINES.x - 0.28, 1.43, MACHINES.z[MACHINES.mine]], from: [-1, 0.06, 0], w: 0.36, h: 0.52 }
  };
  const LOOKS = { roulette: [-3.4, 0.95, -0.9], blackjack: [3.2, 0.95, -1.2], slots: [7.0, 1.2, -1.2] };
  const eye = new THREE.Vector3(0, 1.75, 5.0), aim = new THREE.Vector3(0, 1.1, -1.5), wantEye = new THREE.Vector3(), wantAim = new THREE.Vector3(), calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let tilt = 0, first = true;
  function camera(dt) {
    const cam = cs.camera, H = innerHeight || 1, aspect = cam.aspect || innerWidth / H, tan = Math.tan((cam.fov * Math.PI) / 360), [top, bottom] = panel.free(), share = clamp((bottom - top) / H, 0.16, 1), mid = 1 - (top + bottom) / H;
    if (place === 'room') {
      const L = LOOKS[look], k = aspect < 1 ? 1 : 0.42;
      wantEye.set(L[0] * (aspect < 1 ? 0.3 : 0.06), 1.95, 5.15); wantAim.set(L[0] * k, 1.0, L[2] - 0.6);
    } else {
      const v = VIEWS[place === 'roulette' && show?.kind === 'spin' ? 'wheel' : place], d = Math.max(v.h / (tan * share), v.w / (tan * aspect)) * 1.04;
      wantAim.fromArray(v.at); wantEye.fromArray(v.from).normalize().multiplyScalar(d).add(wantAim);
      // (under the ceiling: as far away as before, but from further back)
      const lid = ROOM.soffit - 0.18, up = Math.min(wantEye.y, lid) - wantAim.y;
      if (wantEye.y > lid) { const flat = Math.hypot(v.from[0], v.from[2]) || 1, back = Math.sqrt(Math.max(0, d * d - up * up)); wantEye.set(wantAim.x + (v.from[0] / flat) * back, wantAim.y + up, Math.min(wantAim.z + (v.from[2] / flat) * back, ROOM.d / 2 - 0.25)); }
    }
    const e = first || calm?.matches ? 1 : 1 - Math.exp(-dt * 4.2);
    first = false;
    eye.lerp(wantEye, e); aim.lerp(wantAim, e);
    tilt += (Math.atan(mid * tan) * (place === 'room' ? 0.55 : 1) - tilt) * e;
    room.camera(cam, eye, aim);
    cam.rotateX(-tilt); cam.updateMatrixWorld();
  }

  // --- The people, frame by frame: they stand and breathe; the croupiers' hands go to the ball and the cards
  const hand = new THREE.Vector3(), elbow = new THREE.Vector3(-0.7, -0.5, -0.4), gaze = new THREE.Vector3();
  function stir(dt) {
    for (const p of people) {
      p.f.step(dt, o.x + p.x, o.z + p.z, p.yaw, ground);
      for (const m of [p.f.mesh, p.f.gear]) if (m && !m.material.userData.relit) materials.relight(m.material); // (also the figure's own once its model has come)
      p.f.mesh.castShadow = p.f.mesh.receiveShadow = false;
    }
    if (show?.kind === 'spin' && show.t < 1.3) {
      const k = smooth(show.t / 0.25) * (1 - smooth((show.t - 0.7) / 0.6)), W = ROULETTE.wheel;
      hand.set(o.x + W.x + 0.3 - 0.25 * smooth(show.t / 0.8), o.y + ROULETTE.top + 0.17, o.z + W.z - 0.3);
      croupier.f.reach(1, hand, elbow, k);
    }
    const c = laidOut.find((q) => now >= q.from && now < q.from + DEAL);
    if (c) { const k = smooth((now - c.from) / 0.1) * (1 - smooth((now - c.from - 0.26) / 0.16)); hand.set(o.x + c.x, o.y + BLACKJACK.top + 0.06, o.z + Math.min(c.z, BLACKJACK.z + 0.42) - 0.05); dealer.f.reach(c.x > BLACKJACK.x + 0.1 ? 0 : 1, hand, elbow, k); }
    gaze.set(o.x + ROULETTE.wheel.x, o.y + 0.9, o.z + ROULETTE.wheel.z);
    croupier.f.look(dt, show?.kind === 'spin' ? gaze : cs.camera.position, 0.8);
    dealer.f.look(dt, place === 'blackjack' ? cs.camera.position : null, 0.7);
    cast.flush();
  }

  panel.show('room'); refresh(); panel.say(welcomeText(), { seconds: 2.4 });
  let shownNight = nightOf(clock.total);

  function update(dt) {
    sounds.room();
    if (gone) return;
    dt = Math.min(dt, 0.05); now += dt;
    if (shownNight !== nightOf(clock.total)) { shownNight = nightOf(clock.total); evening.open(shownNight); }
    hours();
    if (gone) return;
    step(dt); rollBall(dt); moveCards(dt); turnReels();
    if (goingAt && !show && now > goingAt) go('room');
    panel.step(); camera(dt); stir(dt);
    room.group.updateMatrixWorld(true);
  }
  function dispose() {
    if (gone) return;
    gone = true;
    // (broken off from outside, by a mission say: open hands stand, and what is booked is told to tonight's account)
    if (jack.state.phase === 'play') { jack.standAll(); evening.record(jack.state.result.staked, jack.state.result.paid); } else if (show?.r) evening.record(show.r.staked, show.r.paid);
    off(); removeEventListener('pointerdown', tap);
    actions.relabel('up', jump);
    sounds.dispose(); panel.dispose();
    for (const f of cast.people) { f.mesh.removeFromParent(); f.mesh.geometry.dispose(); f.mesh.material.dispose(); }
    room.dispose();
    for (const m of [...Object.values(still.maps), wheel.map, cards.map, reels.map]) m.dispose();
    for (const m of materials.made) m.dispose();
    for (const fn of run.cleanups) fn();
    group.removeFromParent();
  }
  return { update, dispose, press, go, start, decide, back, hurry, panel, layout, jack, get place() { return place; }, get show() { return show; }, get pending() { return pending; }, get closing() { return closing; }, get hidden() { return gone; }, view: () => ({ eye, aim, tilt }) };
}
