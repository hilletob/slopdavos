// The player's own person (js/character/own.js), kept, dressed for a sport and shown in the missions, and what goes on in the faces (js/character/life.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
globalThis.location ??= { search: '' };
const { OCCASIONS, outfitFor, ownPerson, readOwn, rememberOwn } = await import('../js/character/own.js');
const { FIGURES, chosenFigure, rememberFigure } = await import('../js/player-figure.js');
const { KEYS } = await import('../js/storage-keys.js');
const { HAIR, TOPS, BOTTOMS, SHOES } = await import('../js/character/wardrobe.js');
const { buildPerson } = await import('../js/character/body.js');
const { readPeople } = await import('../js/character/library.js');
const { life, spoken, hushed, ended, feel, moodOf, speakerOf } = await import('../js/character/life.js');
const { MOODS } = await import('../js/character/face.js');
const { PersonRig } = await import('../js/pedestrians.js');

test('an own person comes back as it was put together', () => {
  const me = ownPerson({ body: 'man', height: 1.84, hair: 'mohawk', face: 5, outfit: { top: 'hoodie', topColours: [0x336699] }, sport: { ski: { top: 'downJacket' } } });
  rememberOwn(me);
  assert.deepEqual(readOwn(), JSON.parse(JSON.stringify(me)));
  assert.equal(chosenFigure(), 'm02'); // (by the id of a ready-made man, for whoever asks for one)
  rememberOwn({ ...me, body: 'woman' });
  assert.equal(chosenFigure(), 'f04');
});

test('the six ready-made ids stay what they were, and choosing one ends the own person', () => {
  for (const { id } of FIGURES) { rememberFigure(id); assert.equal(chosenFigure(), id); assert.equal(readOwn(), null); }
  kept.set(KEYS.figure, 'm04'); // (bare, as the first saves had it)
  assert.equal(chosenFigure(), 'm04');
});

test('whatever a save holds, a whole grown-up in clothes comes of it', () => {
  for (const bad of ['', 'null', '[]', '{}', '17', '{"body":', '"nobody"']) { kept.set(KEYS.figure, bad); assert.equal(readOwn(), null, bad); assert.equal(chosenFigure(), FIGURES[0].id, bad); }
  for (const odd of [{ body: 'girl', height: 1.2 }, { body: 'man', height: 9, hair: 'nope', face: 99, outfit: { top: 'nope', bottom: null, shoes: 'none' } }, { body: 'woman', height: 'x', build: null, skin: -4, outfit: 'x', sport: 'x' }]) {
    kept.set(KEYS.figure, JSON.stringify(odd));
    const p = readOwn();
    assert.ok(['woman', 'man'].includes(p.body), p.body);
    assert.ok(p.height >= 1.55 && p.height <= 1.95, `${p.height} m`);
    assert.ok(HAIR[p.hair] !== undefined || p.hair === 'none', p.hair);
    for (const k of OCCASIONS) { const w = outfitFor(p, k); assert.ok(TOPS[w.top] && (BOTTOMS[w.bottom] || TOPS[w.top].suit) && SHOES[w.shoes], `${k}: ${w.top}, ${w.bottom}, ${w.shoes}`); }
  }
});

test('they dress for the sport, in their own colours, and a body comes of every occasion', () => {
  const raw = zlib.gunzipSync(fs.readFileSync(new URL('../assets/models/character/people.bin.gz', import.meta.url))), lib = readPeople(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const p = ownPerson({ body: 'woman', outfit: { topColours: [0x2f7a52] } });
  assert.equal(outfitFor(p, 'ski').shoes, 'skiBoots');
  assert.equal(outfitFor(p, 'ski', { board: true }).shoes, 'snowboardBoots');
  assert.equal(outfitFor(p, 'nordic').shoes, 'nordicBoots');
  assert.equal(outfitFor(p, 'bike').hat, 'bikeHelmet');
  for (const k of OCCASIONS) { assert.equal(outfitFor(p, k).topColours[0], 0x2f7a52, k); assert.ok(buildPerson(lib, { ...p, outfit: outfitFor(p, k) }, 2).triangles > 500, k); }
  assert.equal(outfitFor(ownPerson({ ...p, sport: { ski: { top: 'downJacket' } } }), 'ski').top, 'downJacket');
});

test('a line is spoken by the one named, by the one in talk, else by the nearest, and not by somebody far off or by the player', () => {
  const who = (x, o = {}) => ({ x, z: 0, shown: true, body: {}, moodNow: 'idle', ...o }), me = who(0, { me: true }), a = who(3), b = who(5, { moodNow: 'talk' }), c = who(8, { name: 'Reto' });
  life.me = [0, 1.6, 0];
  spoken('Grüezi', 'Reto'); assert.equal(speakerOf([me, a, b, c]), c);
  spoken('Grüezi', ''); assert.equal(speakerOf([me, a, b, c]), b);
  spoken('Grüezi', ''); assert.equal(speakerOf([me, a]), a);
  assert.equal(speakerOf([me, a, b]), a, 'and they go on speaking it');
  spoken('Grüezi', ''); assert.equal(speakerOf([me, who(60)]), null);
  assert.equal(speakerOf([me, a], { named: true }), null, 'a passer-by does not take up a line that is not theirs');
  assert.equal(speakerOf([me, b]), b, 'and it stays free for whoever it belongs to');
  hushed(); assert.equal(speakerOf([me, a]), null);
});

test('the moods follow what somebody does, and are ones a face knows', () => {
  const rig = new PersonRig({ seed: 0.3 }), flat = () => 0, mood = (o) => { const [m, k] = moodOf(rig, { me: true, ...o }); assert.ok(MOODS[m], m); assert.ok(k > 0 && k <= 1, `${m} ${k}`); return m; };
  rig.reset(0, 0, 0, flat); rig.update(1 / 60, 0, 0, 0, flat);
  mood({});
  assert.equal(mood({ speed: 6 }), 'effort');
  assert.equal(mood({ speed: 15 }), 'focus');
  rig.pose[8] = Math.SQRT1_2; assert.equal(mood({}), 'pain', 'lying'); rig.pose[8] = 0;
  feel('shock', 5); assert.equal(mood({}), 'shock'); life.own = null;
  ended(true); assert.equal(mood({}), 'laugh'); ended(false); assert.equal(mood({}), 'sad'); life.end = null;
  assert.equal(moodOf(rig, { feeling: 'angry' })[0], 'angry');
});

test('climbing the ladder: a hand that is not on its way holds a rung, and hands and feet take turns', async () => {
  const { climbPose } = await import('../js/missions-outdoor.js');
  const onRung = (y) => { const k = (y - 0.3) / 0.32; return Math.abs(k - Math.round(k)) < 0.02; };
  for (let h = 0; h < 3; h += 0.05) {
    const p = climbPose(h), hands = p.hands.map((v) => onRung(v[1] + h)), feet = p.feet.map((v) => onRung(v[1] - 0.1 + h));
    assert.ok(hands.some(Boolean) && feet.some(Boolean), `at ${h.toFixed(2)} m a hand and a foot hold`);
    for (const v of p.feet) assert.ok(v[1] > -0.1 && v[1] < 0.5, `a foot at ${v[1]}`);
    for (const v of p.hands) assert.ok(v[1] > 1.1 && v[1] < 1.75, `a hand at ${v[1]}`);
  }
});
