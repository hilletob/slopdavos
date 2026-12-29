// tools/character-studio/studio.mjs: the studio's views and controls (index.html), over stage.mjs
import * as THREE from 'three/webgpu';
import { SPORTS, Stage } from './stage.mjs';
import { BODIES, FACES, person, randomPerson } from '../../js/character/spec.js';
import { BOTTOMS, HAIR, HAIR_COLOURS, HATS, OUTFITS, SHOES, SKIN_TONES, TOPS } from '../../js/character/wardrobe.js';
import { MOODS } from '../../js/character/face.js';

const Q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id), el = (tag, o = {}, ...kids) => { const n = Object.assign(document.createElement(tag), o); n.append(...kids); return n; };
OUTFITS.schwinger ??= { ...OUTFITS.hemd, topColours: [0xe9e6dd], bottom: 'suitTrousers', bottomColours: [0x8d7a56], shoes: 'leatherShoes', shoeColours: [0x3a271a, 0x26282c] };
const VIEWS = { person: 'Figur', moods: 'Mimik', faces: 'Gesichter', clothes: 'Kleider', sports: 'Alle Sportarten', levels: 'Detailstufen', group: 'Gruppe', crowd: 'Menge', before: 'Alt gegen neu' };
const TEXT = 'Grüezi mitenand! Heute fährt die Parsennbahn, und auf dem Weissfluhjoch scheint die Sonne. Nehmen Sie einen Helm, bitte.';
const state = { view: Q.get('view') || 'person', move: Q.get('move') || 'idle', mood: Q.get('mood') || 'neutral', speak: Q.has('speak') };
let playbackRate = 1;
let spec = Q.has('seed') ? randomPerson(+Q.get('seed') / 97, { body: Q.get('body') }) : person({ body: Q.get('body') || 'woman', face: +(Q.get('face') || 1), hair: Q.get('hair') || 'ponytail', hairColour: HAIR_COLOURS[Q.get('haircolour')] ?? HAIR_COLOURS.kastanie, eyes: +(Q.get('eyes') || 2), skin: +(Q.get('skin') || 0.4), age: +(Q.get('age') || 0), build: +(Q.get('build') || 0), beard: +(Q.get('beard') || 0), outfit: Q.get('outfit') || 'pullover' });
const stage = globalThis.__studio = new Stage($('view'));
await stage.init();
if (Q.has('t')) stage.time = 0;
const labels = []; // [text, Vector3]
const people = (n, f) => Array.from({ length: n }, (_, i) => f(i));

const isJump = () => state.move === 'jump' || state.move === 'leap';
const SHOW = {
  person() {
    const a = stage.add(spec, { move: state.move }); play(a); stage.shadowSpan(3);
    const face = Q.get('at') === 'face';
    const span = spec.height + (isJump() ? 1 : 0);
    const height = Q.has('height') ? spec.height * +Q.get('height') : span * 0.52;
    stage.look(face ? [0, spec.height * 0.915, 0.05] : [0, height, 0], +(Q.get('dist') || (face ? 1.15 : span * 2.55)), +(Q.get('yaw') || 0.35), +(Q.get('pitch') || 0.06));
  },
  moods() { heads(Object.entries(MOODS).map(([k, m]) => [{ ...spec, outfit: { ...spec.outfit, hat: 'none' } }, m.label, (a) => { a.figure.face.feel(k); if (Q.has('t')) a.figure.face.nextBlink = 1e9; }]), 4); },
  faces() {
    heads(Object.entries(FACES).flatMap(([b, n]) => people(n, (i) => [b, i])).map(([body, face], i) => {
      const last = FACES[body] - 2, r = (k) => Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1, hair = { man: ['short', 'messy', 'slick', 'fringe', 'none', 'buzz', 'short', 'curly'], woman: ['long', 'ponytail', 'bob', 'bobSide', 'braid', 'bun', 'long', 'curly'], boy: ['messy', 'short', 'short', 'curly'], girl: ['ponytail', 'braid', 'bob', 'long'] }[body][face], colours = Object.values(HAIR_COLOURS);
      return [person({ body, face, hair, hairColour: face >= last ? colours[0] : colours[1 + Math.floor(r(1) * 6)], skin: face === last ? 1 : face === last + 1 ? 3.6 : r(2) * 1.2, eyes: face >= last ? 0 : i % 4, brows: i % 4, beard: body === 'man' && [2, 4, 5].includes(face) ? 0.5 + r(3) * 0.5 : 0, outfit: ['pullover', 'hoodie', 'hemd', 'herbst'][i % 4] }), `${BODIES[body].label} ${face + 1}`, (a) => { a.figure.face.feel('happy', 0.4); if (Q.has('t')) a.figure.face.nextBlink = 1e9; }];
    }), 8);
  },
  clothes() { const l = Object.keys(OUTFITS); l.forEach((o, i) => { const row = i < 9 ? 0 : 1, a = stage.add(randomPerson(i * 0.37 + 0.11, { children: 0 }), { x: ((row ? i - 9 : i) - (row ? (l.length - 10) / 2 : 4)) * 0.92, z: row ? 0.9 : -0.9, seed: i * 0.13, move: 'idle' }); a.dress({ ...a.figure.spec, outfit: OUTFITS[o] }); labels.push([o[0].toUpperCase() + o.slice(1), new THREE.Vector3(a.root.position.x, 0.02, a.root.position.z + 0.3)]); }); stage.shadowSpan(6); stage.look([0, 0.75, 0], Math.max(10.4, 19 / stage.camera.aspect), 0, 0.27); },
  film() { // (?view=film&film=golf:1:0.2,swim&n=8 with t=2: a movement a row, picture by picture from a second on)
    const n = +(Q.get('n') || 8), l = (Q.get('film') || 'walk').split(',').map((x) => x.split(':')); stage.cols = n; stage.top = 0; stage.view.yaw = +(Q.get('yaw') || 0.62); stage.view.pitch = +(Q.get('pitch') || 0.1); stage.shadowSpan(40);
    stage.cells = l.flatMap(([k, from = 2, step = 0.2], r) => Array.from({ length: n }, (_, i) => { const S = SPORTS[k], c = r * n + i, at = +from + i * step, actor = stage.add(person({ body: r % 2 ? 'man' : 'woman', hair: r % 2 ? 'short' : 'ponytail', outfit: S.outfit || 'alltag' }), { x: (c - (l.length * n - 1) / 2) * 2.6, seed: 0.3, move: k }); if (S.hat) actor.dress({ ...actor.figure.spec, outfit: { ...actor.figure.spec.outfit, hat: S.hat } }); actor.t = +from - 2; for (let f = 0; f < i * step * 60 - 0.5; f++) actor.update(1 / 60); return { actor, at: +(Q.get('height') || (S.air ? 1.3 : 0.95)), dist: +(Q.get('dist') || 5), water: S.water, air: S.air, label: `${k} ${at.toFixed(2)}` }; }));
  },
  phases() { // (?view=phases&move=skiAir&from=0.9&to=2.6&n=10&t=0: one movement at several moments, side by side)
    const n = Math.min(30, +(Q.get('n') || 10)), a0 = +(Q.get('from') || 0), a1 = +(Q.get('to') || 3), S = SPORTS[state.move]; stage.cols = +(Q.get('cols') || Math.ceil(n / 2)); stage.top = 0; stage.view.yaw = +(Q.get('yaw') || 0.5); stage.view.pitch = +(Q.get('pitch') || 0.1); stage.shadowSpan(40);
    stage.cells = people(n, (i) => { const time = a0 + ((a1 - a0) * i) / Math.max(1, n - 1), actor = stage.add(person({ ...spec, outfit: OUTFITS[Q.get('outfit') || S.outfit] || spec.outfit }), { x: (i - n / 2) * 2.4, seed: 0.3, move: state.move }); for (let k = 0; k < Math.round(time * 60); k++) actor.update(1 / 60); return { actor, at: +(Q.get('height') || (isJump() ? 1.35 : 0.9)), dist: +(Q.get('dist') || (isJump() ? 6.6 : 4.2)), label: Q.has('plain') ? '' : `${time.toFixed(2)} s` }; });
  },
  helmets() { // (?view=helmets&hat=skiHelmet,skiHelmetUp&body=man&t=1: from the front, the side, behind)
    const l = (Q.get('hat') || 'skiHelmet,skiHelmetUp').split(','), yaws = [0.3, 1.3, 2.7], who = (Q.get('body') || 'man,woman').split(','); stage.cols = yaws.length * who.length; stage.top = 0; stage.view.yaw = 0; stage.view.pitch = +(Q.get('pitch') || 0.08); stage.shadowSpan(40);
    stage.cells = l.flatMap((hat, r) => who.flatMap((body, b) => yaws.map((y, i) => { const actor = stage.add(person({ body, face: 1 + b, hair: b ? 'long' : 'short', outfit: { ...OUTFITS.ski, hat, hatColours: [0xf2f3f1, 0xc2391f] } }), { x: (r * 6 + b * 3 + i - 6) * 1.4, seed: 0.3, yaw: -y, move: 'idle' }); return { actor, at: actor.figure.spec.height * 0.92, dist: +(Q.get('dist') || 1.05), label: Q.has('plain') ? '' : HATS[hat].label }; })));
  },
  collars() { // (?view=collars&yaw=0.5&t=1: every top's collar from near, on a woman and a man; &height=0.52&move=walk: its hem)
    const l = Object.keys(TOPS).filter((k) => k !== 'dungarees' && (!Q.has('tops') || Q.get('tops').split(',').includes(k))); stage.cols = l.length > 8 ? Math.ceil(l.length / 2) * 1 : l.length; stage.top = 0; stage.view.yaw = +(Q.get('yaw') || 0.5); stage.view.pitch = +(Q.get('pitch') || 0.1); stage.shadowSpan(40);
    stage.cells = ['woman', 'man'].flatMap((body, r) => l.map((top, i) => { const actor = stage.add(person({ body, face: 1, hair: Q.get('hair') || (r ? 'short' : 'bun'), outfit: { top, topColours: [0xc9341f, 0x23282f, 0xe8e6e0], bottom: 'jeans', bottomColours: [0x2b3a50], shoes: 'boots', shoeColours: [0x333333, 0x222222] } }), { x: (r * l.length + i - l.length) * 1.4, seed: 0.3, move: Q.get('move') || 'idle' }); return { actor, at: actor.figure.spec.height * +(Q.get('height') || 0.86), dist: +(Q.get('dist') || 1.5), label: Q.has('plain') ? '' : TOPS[top].label }; }));
  },
  sports() {
    const l = Object.keys(SPORTS).filter((k) => !SPORTS[k].pair); stage.cols = innerWidth < 760 ? 3 : 7; stage.top = Q.has('bare') ? 0 : 58; stage.view.yaw = 0.62; stage.view.pitch = 0.1; stage.shadowSpan(28);
    stage.cells = l.map((k, i) => { const S = SPORTS[k], actor = stage.add(randomPerson(i * 0.71 + 0.2, { children: 0 }), { x: (i - (l.length - 1) / 2) * 2.6, seed: i * 0.17, move: k }); if (S.outfit) actor.dress({ ...actor.figure.spec, outfit: { ...OUTFITS[S.outfit], ...(S.hat ? { hat: S.hat } : {}) } }); if (S.mood) actor.figure.face.feel(S.mood); if (S.speech) actor.figure.face.say(TEXT); return { actor, at: S.air ? 1.3 : 0.86, dist: S.air ? 9 : 5.6, label: S.label, water: S.water, air: S.air }; });
  },
  levels() { const near = people(4, (i) => { const a = stage.add(spec, { level: i, x: (i - 1.5) * 1.0, seed: 0.3, move: state.move }); labels.push([`Stufe ${i} · ${a.figure.body.triangles.toLocaleString('de-CH')} Dreiecke`, new THREE.Vector3(a.root.position.x, 0.02, 0.35)]); return a; }); void near; stage.look([0, 0.9, 0], Math.max(6.4, 9.6 / stage.camera.aspect), 0.12, 0.06); },
  group() { const n = 26; people(n, (i) => { const r = (k) => Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43758.5) % 1, row = Math.floor(i / 9), s = randomPerson(i * 0.093 + 0.017 + +(Q.get('g') || 0), { season: Q.get('season') || 'winter', children: 0.2 }); return stage.add(s, { level: row > 1 ? 1 : 0, x: ((i % 9) - 4) * 0.86 + (row % 2) * 0.4, z: -row * 1.0, yaw: (r(2) - 0.5) * 0.8, seed: r(3), move: r(4) < 0.2 ? 'talk' : 'idle' }); }); stage.shadowSpan(6); stage.look([0, 0.85, -0.6], Math.max(9.6, 17.5 / stage.camera.aspect), 0.05, 0.1); },
  crowd() { stage.crowd(people(12, (i) => randomPerson(i * 0.093 + 0.017, { season: Q.get('season') || 'winter', children: i > 9 ? 1 : 0 })), 150); stage.shadowSpan(14); stage.look([0, 1.2, -8], 19, 0.16, 0.14); },
  before() { const ids = [['m02', false, 'own'], ['f04', true, 'own'], ['m04', false, 'own'], ['f02', true, 'rider']]; stage.before(ids.map(([model, female, outfit], i) => ({ model, female, outfit, seed: 0.3 + i * 0.2, x: -4.2 + i * 1.05 }))); const mine = [person({ body: 'man', hair: 'short', beard: 0.6, outfit: 'herbst', face: 2 }), person({ body: 'woman', hair: 'long', hairColour: HAIR_COLOURS.dunkelblond, outfit: 'pullover', face: 3 }), person({ body: 'boy', outfit: 'winter', face: 1 }), person({ body: 'woman', age: 0.9, hair: 'bob', hairColour: HAIR_COLOURS.weiss, outfit: 'winter' })]; mine.forEach((s, i) => stage.add(s, { x: 1.05 + i * 1.05, seed: 0.2 + i * 0.2 })); labels.push(['Heute', new THREE.Vector3(-2.6, 0.02, 0.5)], ['Neu', new THREE.Vector3(2.6, 0.02, 0.5)]); stage.shadowSpan(6); stage.look([0, 0.88, 0], Math.max(8.6, 15 / stage.camera.aspect), 0.0, 0.06); }
};
/** A picture each of heads: [[person, label, (actor) => {}] …] */
function heads(list, cols) {
  stage.cols = innerWidth < 760 ? Math.ceil(cols / 2) : cols; stage.top = Q.has('bare') ? 0 : 58; stage.view.yaw = 0.22; stage.view.pitch = 0.02;
  stage.cells = list.map(([s, label, f], i) => { const actor = stage.add(s, { x: (i - (list.length - 1) / 2) * 1.6, seed: 0.31, move: 'idle' }); f(actor); return { actor, at: s.height * 0.912, dist: cols > 6 ? 1.02 : 0.86, label }; });
  stage.shadowSpan(16);
}

function play(a) {
  const S = SPORTS[state.move]; a.start(state.move);
  if (S.pair) { const b = stage.add({ ...randomPerson(0.55, { body: 'man' }), outfit: OUTFITS.schwinger }, { move: state.move, seed: 0.7 }); stage.wrestle(a, b); }
  a.figure.face.feel(state.mood === 'neutral' && S.mood ? S.mood : state.mood);
  if (state.speak || S.speech) a.figure.face.say(TEXT);
}
function show() {
  labels.length = 0; stage.clear();
  const S = SPORTS[state.move]; if (state.view === 'person' && S.outfit && !Q.has('keep')) spec = person({ ...spec, outfit: OUTFITS[S.outfit] }); if (S.hat && state.view === 'person') spec.outfit.hat = S.hat;
  chips(); stage.resize();
  SHOW[state.view](); $('labels').replaceChildren(...(stage.cells || labels).map((l) => el('span', { textContent: l.label ?? l[0] }))); form(); for (const b of $('tabs').children) b.setAttribute('aria-current', b.dataset.id === state.view);
}
function chips() {
  const box = $('chips'), out = [];
  if (['person', 'levels'].includes(state.view)) { let group = ''; for (const [k, S] of Object.entries(SPORTS)) { if (S.pair && state.view === 'levels') continue; if (S.group !== group) { group = S.group; out.push(el('span', { textContent: group })); } out.push(el('button', { type: 'button', textContent: S.label, onclick: () => { state.move = k; show(); }, ariaCurrent: k === state.move })); } }
  if (state.view === 'group') out.push(el('button', { type: 'button', textContent: 'Andere Leute', onclick: () => { Q.set('g', Math.random() * 90); show(); } }), ...['winter', 'summer'].map((s) => el('button', { type: 'button', textContent: s === 'winter' ? 'Winter' : 'Sommer', onclick: () => { Q.set('season', s); show(); } })));
  box.replaceChildren(...out);
  box.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
// --- the controls ---------------------------------------------------------------------------------------------------------
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
function form() {
  const set = (o) => { spec = person({ ...spec, ...o }); refresh(); }, wear = (o) => set({ outfit: { ...spec.outfit, ...o } });
  const row = (label, node) => el('label', { className: 'row' }, el('span', { textContent: label }), node), pick = (table, now, on) => { const s = el('select', { onchange: (e) => on(e.target.value) }, ...Object.entries(table).map(([k, v]) => el('option', { value: k, textContent: v.label ?? v, selected: k === String(now) }))); return s; };
  const slide = (now, lo, hi, on, step = 0.01) => el('input', { type: 'range', min: lo, max: hi, step, value: now, oninput: (e) => on(+e.target.value) }), sw = (list, now, on) => el('div', { className: 'swatches' }, ...list.map(([v, c, title]) => el('button', { type: 'button', title: title || '', style: `background:${hex(c)}`, ariaPressed: String(v === now), onclick: () => { on(v); form(); } })));
  const cols = (key, n) => el('div', { className: 'colours' }, ...Array.from({ length: n }, (_, i) => el('input', { type: 'color', value: hex(spec.outfit[key][i]), oninput: (e) => { const l = [...spec.outfit[key]]; l[i] = parseInt(e.target.value.slice(1), 16); wear({ [key]: l }); } })));
  const child = BODIES[spec.body].child, part = (title, ...rows) => el('fieldset', {}, el('legend', { textContent: title }), ...rows.filter(Boolean)), o = spec.outfit, names = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, `Gesicht ${i + 1}`]));
  const pause = el('button', { type: 'button', className: 'btn' });
  const playback = (running) => {
    stage.time = running ? playbackRate : 0;
    pause.textContent = running ? 'Pause' : 'Abspielen';
  };
  pause.onclick = () => playback(!stage.time);
  playback(stage.time > 0);
  const step = el('button', { type: 'button', className: 'btn', textContent: 'Einzelbild +', title: 'Um 1/60 Sekunde weiter', onclick: () => {
    playback(false);
    stage.advance(1 / 60);
  } });
  $('form').replaceChildren(
    part('Wiedergabe', el('div', { className: 'row' }, pause, step),
      row('Tempo', slide(playbackRate, 0.05, 1.5, (v) => { playbackRate = v; if (stage.time) stage.time = v; }, 0.05))),
    el('button', { type: 'button', className: 'btn main', textContent: 'Zufällige Person', onclick: () => { spec = randomPerson(Math.random() * 90); refresh(); form(); } }),
    part('Person', row('Wer', pick(BODIES, spec.body, (body) => { set({ body, height: BODIES[body].height, face: 0 }); form(); })), row('Grösse', slide(spec.height, child ? 1 : 1.5, child ? 1.5 : 2.02, (height) => set({ height }))), !child && row('Alter', slide(spec.age, 0, 1, (age) => set({ age }))), !child && row('Statur', slide(spec.build, -1, 1, (build) => set({ build }))), row('Haut', slide(spec.skin, 0, SKIN_TONES.length - 1, (skin) => set({ skin })))),
    part('Gesicht', row('Gesicht', pick(names(FACES[spec.body]), spec.face, (v) => set({ face: +v }))), row('Augen', pick({ 0: 'Braun', 1: 'Blau', 2: 'Grün', 3: 'Grau' }, spec.eyes, (v) => set({ eyes: +v }))), row('Brauen', slide(spec.brows, 0, 3, (brows) => set({ brows }), 1)), row('Haare', pick(HAIR, spec.hair, (hair) => set({ hair }))), row('Haarfarbe', sw(Object.entries(HAIR_COLOURS).map(([n, c]) => [c, c, n]), spec.hairColour, (hairColour) => set({ hairColour }))), !child && !BODIES[spec.body].female && row('Bart', slide(spec.beard, 0, 1, (beard) => set({ beard }))),
      row('Stimmung', pick(MOODS, state.mood, (v) => { state.mood = v; stage.actors[0]?.figure.face?.feel(v); })), el('button', { type: 'button', className: 'btn', textContent: 'Sprechen lassen', onclick: () => stage.actors[0]?.figure.face?.say(TEXT) })),
    part('Kleider', row('Garderobe', pick({ '': 'Auswählen …', ...Object.fromEntries(Object.keys(OUTFITS).map((k) => [k, k[0].toUpperCase() + k.slice(1)])) }, '', (v) => { if (v) { set({ outfit: v }); form(); } })), row('Oberteil', pick(TOPS, o.top, (top) => { wear({ top, bottom: o.bottom || 'jeans' }); form(); })), row('Farben', cols('topColours', 3)), !TOPS[o.top].suit && row('Unterteil', pick(BOTTOMS, o.bottom, (bottom) => wear({ bottom }))), !TOPS[o.top].suit && row('Farben', cols('bottomColours', 3)), row('Schuhe', pick(SHOES, o.shoes, (shoes) => wear({ shoes }))), row('Farben', cols('shoeColours', 2)), row('Kopf', pick(HATS, o.hat, (hat) => wear({ hat }))), row('Farben', cols('hatColours', 2)), row('Handschuhe', pick({ 0: 'Ohne', 1: 'Mit' }, o.gloves === null ? 0 : 1, (v) => wear({ gloves: +v ? 0x1d1f24 : null })))),
  );
}
let later = 0;
function refresh() { clearTimeout(later); later = setTimeout(() => { if (state.view === 'person') { stage.actors[0]?.dress(spec); } else if (['levels', 'moods'].includes(state.view)) show(); }, 30); }

$('tabs').append(...Object.entries(VIEWS).map(([id, name]) => { const b = el('button', { type: 'button', textContent: name, onclick: () => { state.view = id; show(); } }); b.dataset.id = id; return b; }));
show();
const v = new THREE.Vector3(); let ms = 0, last = performance.now();
stage.after = () => {
  const box = $('view').getBoundingClientRect(), nodes = $('labels').children; if (stage.cells) { const rows = Math.ceil(stage.cells.length / stage.cols), ch = (box.height - stage.top) / rows; stage.cells.forEach((_, i) => { nodes[i].style.left = `${((i % stage.cols) + 0.5) * box.width / stage.cols}px`; nodes[i].style.top = `${stage.top + (Math.floor(i / stage.cols) + 1) * ch - 32}px`; }); } else labels.forEach(([, p], i) => { v.copy(p).project(stage.camera); nodes[i].style.left = `${(v.x * 0.5 + 0.5) * box.width}px`; nodes[i].style.top = `${(0.5 - v.y * 0.5) * box.height}px`; });
  const now = performance.now(); ms += (now - last - ms) * 0.05; last = now;
  if (stage.frames % 20 === 0) $('info').textContent = `${stage.backend} · ${(1000 / ms).toFixed(0)} Bilder/s · ${stage.actors.reduce((s, a) => s + a.figure.body.triangles, 0).toLocaleString('de-CH')} Dreiecke`;
};
const frame = stage.frame.bind(stage); stage.frame = (dt) => { frame(dt); stage.after(); };
// for pictures: run to a moment and stand still there
if (Q.has('t')) for (let i = 0; i < Math.round(+Q.get('t') * 60); i++) stage.advance(1 / 60);
const from = stage.frames || 0; const wait = setInterval(() => { if (stage.frames > from + 12) { clearInterval(wait); document.title = 'ok'; if (!Q.has('t') && !Q.has('bare')) document.title = 'Figuren-Studio · GTA Davos'; stage.ready = true; } }, 100);
