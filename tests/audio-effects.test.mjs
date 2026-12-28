import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { AudioEffects, CUES, EffectLoop, PICK, nearbyCar, recordingOf } from '../js/audio-effects.js';
import { MissionAudio, SlideSound, strideSound } from '../js/missions-fx.js';
import { ChurchClocks, TOWERS, createSoundscape, crowdNear, inWood, ringing, streamNear, struck } from '../js/soundscape.js';
import { PASTURES, grazing } from '../js/cow-pastures.js';
import { CityAudioSources } from '../js/audio-sources.js';
import { CityAudioSystem, crashSound } from '../js/audio-system.js';
import { createAnnouncements } from '../js/announcements.js';
import { Radio } from '../js/radio.js';
import { playThunder } from '../js/audio-events.js';
import { Vario } from '../js/missions-paraglide.js';
import { rinkSound } from '../js/missions-ice.js';
import { RinkAudio } from '../js/rink-audio.js';

const clips = ['applause', 'funicular-horn', 'ice-hockey', 'police-radio', 'train-ride'];
const param = () => ({
  value: 0, setValueAtTime(v) { this.value = v; }, setTargetAtTime(v) { this.value = v; },
  linearRampToValueAtTime(v) { this.value = v; }, cancelScheduledValues() {}
});
function audioFor(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else delete globalThis.document; });
  globalThis.document = { hidden: false };
  const played = [];
  const node = () => ({ connect(n) { return n; }, disconnect() { this.disconnected = true; } });
  const context = {
    state: 'running', currentTime: 1,
    createGain: () => ({ ...node(), gain: param() }),
    createStereoPanner: () => ({ ...node(), pan: param() }),
    createBufferSource: () => ({
      ...node(), playbackRate: param(),
      start(at, offset) { this.offset = offset; played.push(this); },
      stop(at) { this.until = at; }
    })
  };
  const a = Object.assign(Object.create(CityAudioSystem.prototype), { enabled: true, context, mix: node(), haveListener: true, played });
  a.effects = new AudioEffects(a);
  for (const name of clips) a.effects.buffers.set(name, { name, duration: 10 });
  return a;
}

test('only load an effect once, in a live context, and never replay a late or muted event', async (t) => {
  const a = audioFor(t), bank = a.effects;
  bank.buffers.clear();
  const fetch = t.mock.method(globalThis, 'fetch', async (url) => new Response(readFileSync(url)));
  a.context.decodeAudioData = async bytes => { assert.ok(bytes.byteLength > 10000); return {}; };
  a.enabled = false;
  assert.equal(bank.play('applause', 1), null);
  assert.equal(fetch.mock.callCount(), 0);
  a.enabled = true;
  for (const name of clips) { bank.get(name); bank.get(name); }
  await Promise.all(bank.pending.values());
  assert.equal(fetch.mock.callCount(), clips.length);
  assert.equal(bank.buffers.size, clips.length);
  assert.equal(a.played.length, 0);
  const v = bank.play('applause', 1);
  bank.stop();
  assert.ok(v.over && a.played[0].disconnected);
  document.hidden = true;
  assert.equal(bank.play('applause', 1), null);
});

test('only a moving surface carriage within earshot is audible from outside', () => {
  const ear = { x: 0, y: 0, z: 0 }, car = { ...ear, x: 14, vx: 10, vz: 0 };
  const silent = [{ ...car, x: 1, tunnel: true }, { ...car, x: 2, vx: 0 }, { ...car, y: 110 }];
  assert.equal(nearbyCar(silent, ear, 105), null);
  assert.equal(nearbyCar([...silent, { ...car, x: 55 }, car], ear, 105), car);
});

test('RhB reuses its loop, follows speed, makes room for announcements and stops at the platform', (t) => {
  const a = audioFor(t);
  a.updateRail({ speed: 4 }, [], false);
  const { src, gain } = a.rail, slow = src.playbackRate.value;
  assert.ok(src.loop && src.buffer.name === 'train-ride');
  a.updateRail({ speed: 18 }, [], false);
  assert.ok(src.playbackRate.value > slow);
  const fast = gain.gain.value;
  a.updateRail({ speed: 18 }, [], true);
  assert.ok(gain.gain.value < fast);
  a.updateRail({ speed: 0 }, [], false);
  assert.equal(a.played.length, 1);
  assert.equal(a.rail, null);
  assert.ok(src.until > a.context.currentTime);
  src.onended();
  assert.ok(src.disconnected && gain.disconnected);
});

test('a funicular signals once on leaving the station and stops on exit', (t) => {
  const audio = audioFor(t);
  let atStation = true;
  const lifts = { ride: { line: { kind: 'funicular', there: () => atStation }, state: 'ride', from: 'valley', to: 'top' } };
  const announcements = createAnnouncements({ audio, lifts, lang: () => 'de', clock: { minute: 1 } });
  announcements.voices.load = () => {};
  const tick = () => announcements.update(0.02, { x: 0, z: 0 }, 'lift');
  tick();
  assert.equal(audio.played.length, 0);
  atStation = false;
  tick(); tick();
  assert.equal(audio.played[0].buffer.name, 'funicular-horn');
  assert.equal(audio.played.length, 1);
  lifts.ride = null; tick();
  assert.ok(audio.played[0].disconnected);
});

test('the German chase call plays once with its own clicks, English and missing clips use the dispatcher', (t) => {
  const audio = audioFor(t);
  let lang = 'de';
  const radio = new Radio(audio, () => lang), words = [];
  radio.voices.has = () => true;
  radio.voices.say = (id) => { words.push(id); return { over: true }; };
  radio.voices.squelch = () => words.push('click');
  radio.call('kapo-chase'); radio.update(0.1);
  radio.call('kapo-stop'); radio.update(1);
  assert.equal(audio.played[0].buffer.name, 'police-radio');
  assert.deepEqual(words, []);
  audio.played[0].onended(); radio.update(0.6);
  assert.deepEqual(words, ['click', 'kapo-stop']);
  lang = 'en'; radio.update(1); radio.call('kapo-chase'); radio.update(1);
  assert.equal(words.at(-1), 'kapo-chase');
  lang = 'de'; audio.effects.buffers.clear(); audio.effects.retry.set('police-radio', Infinity);
  radio.call('kapo-chase'); radio.update(1);
  assert.equal(words.filter(w => w === 'kapo-chase').length, 2);
  assert.equal(audio.played.length, 1);
});

test('rink clips are short, timed to the contact and stay within the ice voice budget', (t) => {
  const audio = audioFor(t);
  const rink = new RinkAudio({ live: true, audio }, { hall: true, mobile: true });
  rink.on = true; rink.ice = audio.mix;
  rink.hit('shot', 1, 0); rink.hit('pass', 1, 0);
  assert.ok(rink.cue('stop', 0.8, 0, 1));
  assert.equal(new Set(audio.played.map(s => s.offset)).size, 3);
  for (const src of audio.played) {
    assert.equal(src.buffer.name, 'ice-hockey');
    assert.ok(src.until > 1 && src.until < 2);
    src.onended();
  }
  assert.equal(rink.shots.ice, 0);
  rink.shots.ice = 8;
  assert.equal(rink.cue('stop', 1, 0, 1), false);
});

const HOME = new URL('../assets/sounds/effects/', import.meta.url);
test('every recording the game asks for is there', () => {
  const js = new URL('../js/', import.meta.url), asked = new Set(Object.keys(CUES));
  for (const f of readdirSync(js)) {
    if (!f.endsWith('.js')) continue;
    const s = readFileSync(new URL(f, js), 'utf8');
    for (const m of s.matchAll(/(?:effects\??\.(?:get|play|loop|take)|fx\??\.(?:get|play|take)|\.placed|\.take\?\.|\.hold\?\.|prepare\?\.|new EffectLoop\([^']*)\(?\s*'([a-z]+-[a-z-]+)'/g)) asked.add(m[1]);
  }
  for (const kind of ['hatch', 'bus', 't3', 'quad', 'snowcat', 'electric', 'helicopter', 'siren', 'cyclist']) for (const high of [0, 0.3, 1]) for (const q of recordingOf(kind, { player: true, speed: 9, high })) asked.add(q.name);
  assert.ok(asked.size > 40, [...asked].join());
  for (const name of asked) assert.ok(existsSync(new URL(`${name}.mp3`, HOME)), name);
});

test('a take is never the same twice running, plays its own seconds and has soft edges', (t) => {
  const a = audioFor(t), bank = a.effects;
  let last = null;
  for (let i = 0; i < 60; i++) { const c = bank.take('dog-bark'); assert.notEqual(c, last); last = c; assert.ok(c[1] > c[0]); }
  bank.buffers.set('dog-bark', { name: 'dog-bark', duration: 4 });
  bank.play('dog-bark', 0.4, a.mix, { cue: [2, 2.6], rate: 2 });
  assert.equal(a.played[0].offset, 2);
  assert.ok(Math.abs(a.played[0].until - 1.3) < 1e-9);
});

test('a loop sounds for as long as it is asked for, and frees its nodes', (t) => {
  const a = audioFor(t);
  a.effects.buffers.set('fire-crackle', { duration: 9 });
  const fire = new EffectLoop(a, 'fire-crackle');
  assert.equal(fire.set(0.5), true);
  const src = a.played[0];
  assert.ok(src.loop);
  a.context.currentTime = 2; fire.set(0.3, 1.1);
  assert.equal(a.played.length, 1);
  assert.equal(src.playbackRate.value, 1.1);
  assert.equal(fire.set(0), false);
  assert.ok(src.until > 2); src.onended(); assert.ok(src.disconnected);
  fire.set(0.5); a.effects.stop();
  assert.ok(a.played[1].disconnected);
  assert.equal(fire.set(0.5), true, 'and starts again after a mute');
  assert.equal(a.played.length, 3);
  assert.equal(new EffectLoop(a, 'fire-hose').set(0), false);
});

test('loops nobody plays are let go of, single sounds stay', (t) => {
  const a = audioFor(t), bank = a.effects;
  bank.buffers.set('fire-hose', {}); bank.get('fire-hose'); bank.get('applause');
  bank.trim(performance.now() + 60e3); assert.ok(bank.buffers.has('fire-hose'));
  bank.trim(performance.now() + 200e3); assert.ok(!bank.buffers.has('fire-hose') && bank.buffers.has('applause'));
});

test('an engine\'s recordings fade from idling to the top, and take their share of the computed voice', () => {
  const at = (kind, high, o = {}) => recordingOf(kind, { high, ...o }), names = (list) => list.map((q) => q.name).join();
  assert.equal(names(at('bus', 0)), 'engine-diesel-idle'); assert.equal(names(at('bus', 0.3)), 'engine-diesel'); assert.equal(names(at('hatch', 0.95)), 'engine-petrol-high');
  assert.equal(names(at('hatch', 0.1)), 'engine-petrol-idle,engine-petrol');
  for (let h = 0; h <= 1; h += 0.02) for (const kind of ['bus', 'suv', 't3', 'quad', 'snowcat']) {
    const list = at(kind, h), share = list.reduce((n, q) => n + q.share, 0);
    assert.ok(list.length && share > 0.5 && share < 0.7, `${kind} ${h}`); assert.ok(list.every((q) => q.rate >= 0.7 && q.rate <= 1.5 && q.level <= 0.3));
  }
  assert.equal(names(at('suv', 0, { full: false })), 'engine-petrol'); assert.equal(names(at('suv', 0.9, { full: false })), '');
  assert.equal(recordingOf('electric', { speed: 9 }).length, 0);
  assert.equal(recordingOf('cyclist', { player: true, speed: 9, load: 0.5 }).length, 0);
});

test('police, fire and ambulance have their own sirens, the computed one stands in, never two at once', (t) => {
  const a = audioFor(t), made = [];
  a.context.createOscillator = () => { const o = { type: '', frequency: param(), connect: (n) => n, disconnect() {}, start() {}, stop() { this.stopped = true; } }; made.push(o); return o; };
  a.context.createBiquadFilter = () => ({ type: '', frequency: param(), connect: (n) => n });
  for (const id of ['police-siren', 'fire-engine-siren', 'ambulance-siren']) a.effects.buffers.set(id, { name: id, duration: 6 });
  for (const n of [a.mix]) n.connect ??= () => n;
  const gain = a.context.createGain; a.context.createGain = () => { const g = gain(); g.gain.exponentialRampToValueAtTime = () => {}; return g; };
  const m = new MissionAudio(a);
  m.siren(true); m.siren(true); assert.equal(a.played.length, 1); assert.equal(a.played[0].buffer.name, 'police-siren');
  m.siren(true, 'fire'); assert.ok(a.played[0].until); assert.equal(a.played[1].buffer.name, 'fire-engine-siren');
  m.siren(true, 'ambulance'); assert.ok(a.played[1].until); assert.equal(a.played[2].buffer.name, 'ambulance-siren'); assert.equal(made.length, 0);
  a.effects.buffers.delete('ambulance-siren'); a.effects.retry.set('ambulance-siren', Infinity); m.siren(false);
  m.siren(true, 'ambulance'); assert.equal(made.length, 2); assert.equal(m.sirenClip, null);
  m.siren(false); assert.equal(m.sirenNodes, null);
  m.siren(true); m.dispose(); assert.equal(m.sirenClip, null);
});

test('a take of the skis is two strides', (t) => {
  const a = audioFor(t), run = { audio: { audio: a } };
  a.effects.buffers.set('cross-country-ski', { duration: 7.5 });
  for (let i = 0; i < 6; i++) strideSound(run, 1.1);
  assert.equal(a.played.length, 3);
});

test('the bells: in summer, by day, on alps above the valley', () => {
  assert.ok(PASTURES.length > 20 && PASTURES.every((q) => q.y > 200 && q.y < 900));
  assert.equal(grazing(true, 720).length, 0); assert.equal(grazing(false, 60).length, 0); assert.ok(grazing(false, 720).length);
});

test('the buses of the lines are heard, not those in the depot or at the player\'s wheel', () => {
  const s = new CityAudioSources({
    controllerManager: { entities: {}, keys: {}, getActiveEntity: () => ({ type: 'person', rig: { speed: 0 } }) },
    trafficSystem: { cars: [], buses: [], peds: [] }, highwayTraffic: { cars: [] }, streetDetails: { audioSignals: [] }
  });
  const bus = (o) => ({ cx: 5, cy: 2, cz: 5, yaw: 0, speed: 3, braking: 0, ...o }), on = bus();
  s.lines = [bus({ held: true }), bus({ parked: true }), bus({ off: true }), bus({ diverted: true }), bus({ cx: undefined }), on];
  s.collect({ x: 0, y: 0, z: 0 }, 0);
  assert.deepEqual(s.motors.items.map((m) => [m.id === on, m.kind, m.speed]), [[true, 'bus', 3]]);
});

test('what sounds round a place: streams, birds, bells, a crowd', () => {
  const near = streamNear(-846.6, -4279.6), clock = { winter: false, minute: 400 }; // (the Totalpbach)
  assert.ok(near && near.d < 40);
  assert.equal(streamNear(-846.6, -4279.6, true), null, 'a small one lies under the snow');
  let wood = null;
  for (let x = -3000; x < 3000 && !wood; x += 60) for (let z = -2000; z < 3000 && !wood; z += 60) if (inWood(x, z)) wood = [x, z];
  const heard = createSoundscape({ ground: () => 0, winter: () => clock.winter, minute: () => clock.minute }), names = (...p) => heard(...p).map((q) => q.name);
  assert.ok(names(wood[0], 1, wood[1]).includes('forest-birds')); clock.minute = 900; assert.ok(!names(wood[0], 1, wood[1]).includes('forest-birds'));
  assert.ok(ringing(665) === 1 && ringing(700) === 0 && ringing(1145) === 1);
  clock.minute = 665; assert.ok(names(TOWERS[0].x + 50, 1, TOWERS[0].z).includes('church-bells')); assert.ok(!names(9000, 1, 9000).includes('church-bells'));
  const crowd = Array.from({ length: 30 }, (_, i) => ({ x: i, z: 0 }));
  assert.equal(crowdNear({ crowd, hours: [7, 0.5] }, 0, 0, 12).n, 30); assert.equal(crowdNear({ crowd, hours: [7, 0.5] }, 0, 0, 3), null); assert.equal(crowdNear(null, 0, 0, 12), null);
});

test('the church towers strike the hours: twelve at midnight, none after a jump or where the bells ring', (t) => {
  assert.deepEqual([[1439.9, 0.1], [59.9, 60], [779.5, 780.2], [659.9, 660.1], [30, 31], [300, 900], [60, 60]].map((q) => struck(...q)), [12, 1, 1, 0, 0, 0, 0]);
  const a = audioFor(t), c = a.context, clock = { minute: 1439.9 }, made = [];
  c.sampleRate = 8000; c.createBuffer = (n, length) => { const d = new Float32Array(length); return { getChannelData: () => d }; };
  a.listener = {}; a.spatial = () => { const e = { input: {}, update() {}, dispose() { this.gone = true; } }; made.push(e); return e; };
  const clocks = new ChurchClocks(a, { minute: () => clock.minute, ground: () => 0 }), at = TOWERS.find((q) => q.id === 'st-theodul');
  clocks.update(at.x, at.z); clock.minute = 0.1;
  for (let i = 0; i < 400; i++) { clocks.update(at.x, at.z); c.currentTime += 0.1; }
  assert.equal(a.played.length, 12); assert.ok(made.length === 1 && made[0].gone && !clocks.jobs.length);
  // (by night: eleven at 23:00, half a minute later the twelve of midnight, the last of the eleven still ringing out)
  a.played.length = 0; clock.minute = 1379.9; clocks.was = null; clocks.update(at.x, at.z);
  for (let i = 0; i < 700; i++) { clock.minute = (1379.9 + i * 0.2) % 1440; if (i * 0.2 < 119) clocks.update(at.x, at.z); c.currentTime += 0.1; }
  assert.equal(a.played.length, 23);
});

test('a blow has the recording of what was struck', () => {
  const name = (q, light, severity) => crashSound({ speed: 10, ...q }, light, severity)?.name, box = (hx, hz, h) => ({ obb: { hx, hz }, minY: 0, maxY: h });
  assert.equal(name({ kind: 'vehicle' }, false, 0.1), 'crash-light'); assert.equal(name({ kind: 'vehicle' }, false, 0.6), 'crash-heavy');
  assert.equal(name({ kind: 'building', b: box(8, 6, 9) }, false, 0.5), 'crash-wall'); assert.equal(name({ kind: 'building', b: box(8, 6, 9) }, false, 0.1), 'crash-light');
  assert.equal(name({ kind: 'building', b: box(4, 0.06, 1.1) }, false, 0.5), 'crash-barrier'); assert.equal(name({ kind: 'post', b: {} }, false, 0.3), 'crash-barrier');
  assert.equal(name({ kind: 'building', b: { tree: true } }, false, 0.3), 'crash-wood'); assert.equal(name({ kind: 'building', b: { ...box(1, 2, 2), vehicle: {} } }, false, 0.5), 'crash-heavy');
  assert.equal(name({ kind: 'vehicle' }, true, 0.3), 'crash-bike'); assert.equal(name({ b: {} }, false, 0.1), undefined);
});

test('the recorded vario: higher and quicker with the climb, the low tone sinking hard', (t) => {
  const a = audioFor(t), v = new Vario(a), heard = (climb) => { a.played.length = 0; a.context.currentTime += 2; v.next = v.nextBuzz = 0; v.update(climb, true); return a.played[0]; };
  for (const n of ['vario-climb', 'vario-sink', 'vario-near']) a.effects.buffers.set(n, { name: n, duration: 2 });
  const weak = heard(0.3), strong = heard(4);
  assert.ok(weak.offset === 0 && strong.offset === 1.5); assert.ok(Math.abs(700 * weak.playbackRate.value - 671) < 1 && Math.abs(1400 * strong.playbackRate.value - 1300) < 1);
  assert.equal(heard(0).buffer.name, 'vario-near'); assert.equal(heard(-3).buffer.name, 'vario-sink'); assert.equal(heard(-1), undefined);
  v.dispose();
});

test('every recording of the folder is used, but the motorbike', () => {
  const js = new URL('../js/', import.meta.url), all = readdirSync(js).filter((f) => f.endsWith('.js') && f !== 'audio-effects.js').map((f) => readFileSync(new URL(f, js), 'utf8')).join('\n');
  const home = new URL('../assets/sounds/effects/', import.meta.url);
  for (const f of readdirSync(home).filter((n) => n.endsWith('.mp3'))) {
    const name = f.slice(0, -4);
    if (!/^engine-|^(quad-engine|snow-groomer|mtb-freehub|rescue-helicopter|dog-bark)$/.test(name)) assert.ok(all.includes(`'${name}'`) || all.includes(`thunder-$`) && name.startsWith('thunder-'), name);
  }
});

test('takes: only those asked for, never twice running; what is held is not trimmed', (t) => {
  const a = audioFor(t), fx = a.effects;
  let was = null;
  for (let i = 0; i < 40; i++) { const c = fx.take('hockey-save', PICK.glove); assert.ok(CUES['hockey-save'].indexOf(c) >= 2); assert.notEqual(c, was); was = c; }
  assert.deepEqual(fx.take('bar-nail', PICK.beside), CUES['bar-nail'][3]);
  for (const n of ['goal-horn', 'crowd-cheer']) fx.buffers.set(n, { name: n, duration: 4 });
  const free = fx.hold('goal-horn'); fx.get('crowd-cheer');
  fx.trim(performance.now() + 1e6); assert.ok(fx.buffers.has('goal-horn') && !fx.buffers.has('crowd-cheer'));
  free(); free(); fx.trim(performance.now() + 1e6); assert.ok(!fx.buffers.has('goal-horn'));
});

test('a slide gives way to its recording', (t) => {
  const a = audioFor(t), s = new SlideSound(a, 'blade', { name: 'plough-blade', level: 0.26 });
  a.effects.buffers.set('plough-blade', { name: 'plough-blade', duration: 5 });
  s.set(1, 1); assert.equal(a.played.length, 1); assert.equal(a.played[0].buffer.name, 'plough-blade'); assert.equal(s.voice, null);
});

test('the rink takes the recorded horn, whistle and cheer', (t) => {
  const a = audioFor(t), run = { audio: new MissionAudio(a) };
  for (const n of ['goal-horn', 'referee-whistle', 'crowd-cheer', 'stadium-ooh', 'applause-small', 'applause-big']) a.effects.buffers.set(n, { name: n, duration: 10 });
  for (const k of ['horn', 'whistle', 'cheer', 'ooh', 'clap', 'applause']) rinkSound(run, k);
  assert.deepEqual(a.played.map((v) => v.buffer.name), ['goal-horn', 'referee-whistle', 'crowd-cheer', 'stadium-ooh', 'applause-small', 'applause-big']);
});

test('the recorded thunder comes as late as the computed one', (t) => {
  const a = audioFor(t), at = [], c = a.context;
  c.createBiquadFilter = () => ({ connect(n) { return n; }, disconnect() {}, frequency: param(), Q: param() });
  c.createBufferSource = () => ({ connect(n) { return n; }, disconnect() {}, playbackRate: param(), start(...p) { at.push(p); } });
  playThunder(c, {}, a.mix, { distance: 686, clip: { buffer: {}, cue: [6.6, 12.6] } });
  assert.equal(at[0][0], 3); assert.equal(at[0][1], 6.6); assert.ok(Math.abs(at[0][2] - 6) < 1e-9);
});

test('an event has its own crowd and what sounds at its places, at their hours', () => {
  const crowd = Array.from({ length: 30 }, (_, i) => ({ x: 9000 + i, z: 9000 })), clock = { minute: 660 };
  const set = { crowd, hours: [8, 20], murmur: 'festival-crowd', sounds: [{ id: 'b', name: 'festival-brass', x: 9000, y: 2, z: 9000, level: 0.4, ref: 14, range: 190, hours: [12, 18] }] };
  const heard = createSoundscape({ ground: () => 0, winter: () => false, minute: () => clock.minute, event: () => set }), names = () => heard(9000, 1, 9000).map((q) => q.name).filter((n) => /^festival/.test(n));
  assert.deepEqual(names(), ['festival-crowd']); clock.minute = 800; assert.deepEqual(names(), ['festival-brass', 'festival-crowd']);
});
