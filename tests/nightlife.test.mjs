import assert from 'node:assert/strict';
import test from 'node:test';
import './helpers/dom-stub.mjs';
import { CLUBS, DOOR_REACH, DRINKS, FLOOR, PLACES, TIPSY, cardOf, createFloor, createTipsy, doorText, endlessSong, isOpen, order, placeAt, sectionAt, servedText, sway } from '../js/nightlife.js';
import * as WORDS from '../js/nightlife.js';
import { createWalletStore } from '../js/economy.js';
import { germanOf } from '../js/messages.js';

const same = (s) => s;
const purse = (francs) => { const w = createWalletStore(null); if (francs) w.earn(francs); return w; };

test('the houses: every one with a door of its own, a card of four to six that suits everybody', () => {
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length);
  for (const p of PLACES) {
    assert.equal(placeAt(p.door.x, p.door.z), p, p.id);
    const card = cardOf(p);
    assert.ok(card.length >= 4 && card.length <= 6 && card.every(Boolean), p.id);
    assert.ok(card.some((d) => d.units <= 0), `${p.id}: something without alcohol`);
    if (p.cafe) assert.ok(card.every((d) => d.units <= 0));
    for (const d of card) assert.ok(d.price >= 3 && d.price <= 14 && Number.isInteger(d.price), d.id);
  }
  const p = PLACES[0].door;
  assert.equal(placeAt(p.x + DOOR_REACH + 0.5, p.z), null);
});

test('every word is there in English and German, spelled the Swiss way', () => {
  const texts = [];
  for (const d of Object.values(DRINKS)) texts.push(d.name());
  for (const p of PLACES) texts.push(doorText(p), WORDS.openText(p), WORDS.closedText(p), ...p.lines.map((l) => l()));
  for (const c of Object.values(CLUBS)) for (const m of c.moves) texts.push(m.label(), m.touch());
  for (const [name, fn] of Object.entries(WORDS)) if (name.endsWith('Text') && fn.length === 0) texts.push(fn());
  for (const text of texts) {
    const de = germanOf(text, same);
    assert.ok(de, text);
    assert.ok(!/ß|undefined|\{/.test(text + de), de);
    assert.ok(de.length < 72, `short: ${de}`);
  }
});

test('open by the clock, over midnight too', () => {
  const box = PLACES.find((p) => p.id === 'box'), kafi = PLACES.find((p) => p.id === 'kafi');
  assert.ok(isOpen(box, 22 * 60) && isOpen(box, 60) && !isOpen(box, 12 * 60) && !isOpen(box, 4 * 60));
  assert.ok(isOpen(kafi, 8 * 60) && !isOpen(kafi, 22 * 60));
  for (const p of PLACES) if (p.club) assert.ok(!isOpen(p, 10 * 60) && isOpen(p, 23 * 60));
});

test('a drink costs its price; without the money it is on the house; after enough of them there is water', () => {
  const tipsy = createTipsy(), wallet = purse(10);
  const a = order(DRINKS.stange, wallet, tipsy);
  assert.deepEqual([a.paid, a.free, wallet.francs], [6, false, 4]);
  const b = order(DRINKS.stange, wallet, tipsy);
  assert.deepEqual([b.paid, b.free, wallet.francs], [0, true, 4]);
  assert.match(servedText(b), /on the house/);
  const rich = purse(500);
  for (let i = 0; i < 12; i++) order(DRINKS.margarita, rich, tipsy);
  assert.ok(tipsy.units <= TIPSY.most + 1);
  while (!tipsy.enough) tipsy.take(DRINKS.stange);
  const francs = rich.francs, w = order(DRINKS.margarita, rich, tipsy);
  assert.ok(w.water && w.item === DRINKS.water && rich.francs === francs);
});

test('one drink is not felt, three are; it wears off with the game time, sooner with coffee and food', () => {
  const tipsy = createTipsy();
  tipsy.step(1000, 0.016);
  tipsy.take(DRINKS.stange);
  assert.equal(tipsy.strength, 0);
  tipsy.take(DRINKS.stange); tipsy.take(DRINKS.stange);
  const three = tipsy.strength;
  assert.ok(three > 0.3 && three < 0.8);
  tipsy.take(DRINKS.creme);
  assert.ok(tipsy.strength < three);
  tipsy.step(1000 + 30, 0.016);
  const u = tipsy.units;
  tipsy.step(500, 0.016); // (a mission set the clock back)
  assert.ok(u - tipsy.units < 0.01);
  tipsy.step(500 + 4 * 60, 0.016);
  assert.equal(tipsy.units, 0);
});

test('the swaying is small and slow, and turns nobody round', () => {
  let heading = 0, most = 0;
  for (let t = 0; t < 120; t += 1 / 60) { const s = sway(t, 1); heading += s.turn / 60; most = Math.max(most, Math.abs(heading)); assert.ok(Math.abs(s.roll) < 0.03); }
  assert.ok(most < 0.8);
  assert.deepEqual([sway(3, 0).turn, sway(3, 0).roll].map(Math.abs), [0, 0]);
});

test('the dance floor: on the beat the mood rises until the party breaks loose; off it nothing is lost', () => {
  const beat = 60 / CLUBS.bolgen.bpm, floor = createFloor(beat);
  const low = floor.hype;
  assert.deepEqual(floor.press(beat * 4.5), { on: false, party: false });
  assert.equal(floor.hype, low);
  assert.ok(floor.press(beat * 5 + 0.05).on);
  const once = floor.hype;
  floor.press(beat * 5 + 0.06); // (the same beat twice counts once)
  assert.equal(floor.hype, once);
  let party = 0;
  for (let n = 6; n < 30 && !party; n++) { floor.step(n * beat, beat); if (floor.press(n * beat).party) party = n; }
  assert.ok(party > 10, 'a few bars of dancing');
  assert.ok(floor.party(party * beat + 0.1));
  floor.step((party + FLOOR.party) * beat + 0.01, 0.016);
  assert.ok(!floor.party((party + FLOOR.party) * beat + 0.02));
  assert.ok(Math.abs(floor.hype - FLOOR.after) < 0.01);
});

test('the clubs: six moves each, a key each, a song that never ends', () => {
  for (const [id, club] of Object.entries(CLUBS)) {
    assert.ok(PLACES.some((p) => p.club === id));
    assert.equal(club.moves.length, 6);
    assert.equal(new Set(club.moves.map((m) => m.key)).size, 6);
    assert.ok(club.moves.every((m) => m.key !== 'KeyF'));
    const song = endlessSong(club), beats = song.song.reduce((n, p) => n + p.bars * 4, 0);
    assert.equal(beats % 16, 0, 'the chords come round with the song');
    for (const b of [0, 5, beats - 1]) assert.equal(sectionAt(song, b), sectionAt(song, b + 3 * beats));
  }
});

test('the moves: whole bodies on every beat, each a pose of its own', async () => {
  const { bodyAt, DANCE_IDS } = await import('../js/nightlife-moves.js');
  for (const c of Object.values(CLUBS)) for (const m of c.moves) assert.ok(DANCE_IDS.includes(m.id), m.id);
  const seen = new Set();
  for (const id of DANCE_IDS) {
    for (let b = 0; b < 9; b += 0.13) {
      const a = bodyAt(id, b), flat = Object.values(a.pose).flat(2);
      assert.ok(flat.every(Number.isFinite) && [a.air, a.turn, a.side].every(Number.isFinite), id);
      assert.ok(a.pose.hip[1] > 0.6 && a.pose.hip[1] < 1 && a.air >= 0 && a.air < 0.4);
    }
    seen.add(JSON.stringify([bodyAt(id, 0.45).pose, bodyAt(id, 0.95).pose]));
  }
  assert.equal(seen.size, DANCE_IDS.length);
});
