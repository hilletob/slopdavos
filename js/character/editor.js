// js/character/editor.js
// Putting the player's own figure together (play.html #figure-dialog, opened by js/hud-dialogs.js): a picture of it that
// lives and turns, drawn by the game's own renderer into a small target and copied to a canvas (no second GPU device: a
// phone has no room for one), and the controls: who they are, face and hair, clothes for every day and for the sports.
// What is chosen is js/character/own.js's description; the ready-made six are starting points.
import * as THREE from 'three/webgpu';
import { poseBuffer, PersonRig } from '../pedestrians.js';
import { loadPersonClips } from '../person-clips.js';
import { QUALITY } from '../quality.js';
import { setLocalizedText } from '../i18n.js';
import { msg } from '../messages.js';
import { CharacterFigure } from './figure.js';
import { madeFigure, peopleReady } from './in-game.js';
import { OCCASIONS, outfitFor, ownPerson, readOwn } from './own.js';
import { FACES, randomPerson } from './spec.js';
import { HAIR_COLOURS, SKIN_TONES } from './wardrobe.js';

// What there is to choose from: [the catalogue's name, English, German]
const L = (o) => Object.entries(o).map(([k, [en, de]]) => ({ k, label: msg(en, de) }));
const HAIR = L({ short: ['Short', 'Kurz'], messy: ['Tousled', 'Wuschel'], fringe: ['Side parting', 'Seitenscheitel'], slick: ['Slicked back', 'Zurückgekämmt'], curly: ['Curls', 'Locken'], bob: ['Bob', 'Bob'], bobSide: ['Asymmetric bob', 'Asymmetrischer Bob'], long: ['Long', 'Lang'], ponytail: ['Ponytail', 'Rossschwanz'], braid: ['Braid', 'Zopf'], bun: ['Bun', 'Dutt'], buzz: ['Buzz cut', 'Millimeterschnitt'], mohawk: ['Mohawk', 'Irokese'], none: ['Bald', 'Kahl'] });
const EYES = L({ 0: ['Brown', 'Braun'], 1: ['Blue', 'Blau'], 2: ['Green', 'Grün'], 3: ['Grey', 'Grau'] });
const TOPS = L({ tee: ['T-shirt', 'T-Shirt'], longsleeve: ['Long sleeves', 'Langarmshirt'], shirt: ['Shirt', 'Hemd'], blouse: ['Blouse', 'Bluse'], sweater: ['Jumper', 'Pullover'], hoodie: ['Hoodie', 'Kapuzenpulli'], softshell: ['Softshell', 'Softshelljacke'], fieldJacket: ['Field jacket', 'Feldjacke'], suitJacket: ['Suit jacket', 'Veston'], skiJacket: ['Ski jacket', 'Skijacke'], downJacket: ['Down jacket', 'Daunenjacke'], jersey: ['Cycling jersey', 'Velotrikot'], hockeyJersey: ['Hockey jersey', 'Hockeytrikot'], dungarees: ['Dungarees', 'Latzhose'], raceSuit: ['Race suit', 'Rennanzug'] });
const BOTTOMS = L({ jeans: ['Jeans', 'Jeans'], suitTrousers: ['Trousers', 'Stoffhose'], sportPants: ['Tracksuit trousers', 'Trainerhose'], skiPants: ['Ski trousers', 'Skihose'], tights: ['Leggings', 'Leggings'], shorts: ['Shorts', 'Kurze Hose'], skirt: ['Skirt', 'Rock'] });
const SHOES = L({ sneakers: ['Trainers', 'Turnschuhe'], leatherShoes: ['Leather shoes', 'Lederschuhe'], hikingShoes: ['Hiking shoes', 'Wanderschuhe'], boots: ['Winter boots', 'Winterstiefel'] });
const HATS = L({ none: ['None', 'Ohne'], beanie: ['Beanie', 'Mütze'], pompom: ['Bobble hat', 'Bommelmütze'], headband: ['Headband', 'Stirnband'], cap: ['Cap', 'Dächlikappe'], sunglasses: ['Sunglasses', 'Sonnenbrille'] });
const HELMETS = { ski: L({ skiHelmet: ['Helmet and goggles', 'Helm und Brille'], skiHelmetUp: ['Helmet, goggles up', 'Helm, Brille oben'], beanie: ['Beanie', 'Mütze'], headband: ['Headband', 'Stirnband'] }), bike: L({ bikeHelmet: ['Road helmet', 'Strassenhelm'], mtbHelmet: ['Mountain bike helmet', 'Mountainbike-Helm'] }) };
const WHEN = { everyday: msg('Everyday', 'Alltag'), ski: msg('Skis & snowboard', 'Ski & Snowboard'), nordic: msg('Cross-country', 'Langlauf'), bike: msg('Bicycle', 'Velo') };
// (what makes sense for a sport; its boots go with it)
const TOPS_FOR = { everyday: TOPS.filter((o) => o.k !== 'raceSuit'), ski: TOPS.filter((o) => ['skiJacket', 'downJacket', 'softshell', 'fieldJacket', 'hoodie', 'sweater', 'raceSuit'].includes(o.k)), nordic: TOPS.filter((o) => ['raceSuit', 'softshell', 'longsleeve', 'sweater'].includes(o.k)), bike: TOPS };
const BOTTOMS_FOR = { everyday: BOTTOMS, ski: BOTTOMS.filter((o) => ['skiPants', 'jeans', 'sportPants'].includes(o.k)), nordic: BOTTOMS.filter((o) => ['tights', 'sportPants'].includes(o.k)), bike: BOTTOMS };
const CLOTH = [0xf0ede4, 0xb8bcc0, 0x6b7076, 0x2b2e33, 0x15171a, 0x7a1f2b, 0xc9341f, 0xe06a1c, 0xe0b13a, 0x59603f, 0x2f7d55, 0x1f7f84, 0x24557d, 0x1b3f94, 0x553a63, 0xb4506e, 0x6a4a30, 0xb8a98a];
const HAIRS = [...Object.values(HAIR_COLOURS), 0x3a5fa8, 0xb03a6a, 0x3f8a5a];
const SKINS = Array.from({ length: 9 }, (_, i) => (i / 8) * (SKIN_TONES.length - 1));
const css = (n) => `#${n.toString(16).padStart(6, '0')}`;
const skinColour = (v) => { const a = SKIN_TONES[Math.floor(v)], b = SKIN_TONES[Math.min(SKIN_TONES.length - 1, Math.floor(v) + 1)], k = v % 1; return [16, 8, 0].reduce((s, m) => s | (Math.round(((a >> m) & 255) * (1 - k) + ((b >> m) & 255) * k) << m), 0); };
const el = (tag, o = {}, ...kids) => { const n = Object.assign(document.createElement(tag), o); n.append(...kids.filter(Boolean)); return n; };
const text = (tag, source, o = {}) => { const n = el(tag, o); setLocalizedText(n, source); return n; };

// --- The picture ---------------------------------------------------------------------------------------------------------
const flat = () => 0;
class Mirror {
  constructor(renderer, canvas) {
    this.renderer = renderer; this.canvas = canvas; this.pen = canvas.getContext('2d'); this.yaw = 0.35; this.face = 0; this.near = 0; this.busy = false; this.live = false; this.t = 0; this.last = 0;
    const s = this.scene = new THREE.Scene(), key = new THREE.DirectionalLight(0xfff1e0, 2.5), rim = new THREE.DirectionalLight(0xbcd4ff, 1.5), fill = new THREE.DirectionalLight(0xdfe8ff, 0.5);
    key.position.set(2.2, 3.2, 3.4); rim.position.set(-2.6, 2.6, -2.8); fill.position.set(-3, 1, 2.4);
    s.add(key, rim, fill, new THREE.HemisphereLight(0xdfe9f5, 0x8c857c, 1.25));
    this.turn = new THREE.Group(); s.add(this.turn);
    this.camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
    this.target = null;
  }
  /** (closed, dispose(), or somebody else asked for by the time the people have come: nobody) */
  async show(spec) {
    const mine = (this.asked = (this.asked || 0) + 1);
    if (!this.figure) {
      const [lib, clips] = await Promise.all([peopleReady(), loadPersonClips().catch(() => null)]);
      if (mine !== this.asked) return;
      this.figure = new CharacterFigure(lib, spec, { level: 0, lean: !!QUALITY.mobile, poseBuffer, seed: 0.62 });
      this.figure.mesh.castShadow = this.figure.mesh.receiveShadow = false; this.turn.add(this.figure.mesh); this.clips = clips;
      this.rig = new PersonRig({ seed: 0.62, scale: this.figure.scale, female: this.figure.female }); this.rig.reset(0, 0, 0, flat);
    } else this.figure.dress(spec);
    this.height = spec.height; this.rig.setBuild({ scale: this.figure.scale, female: this.figure.female });
    if (this.clips && this.of !== this.figure.female) this.rig.setClips(this.clips.idle(this.of = this.figure.female));
  }
  start() { if (this.live) return; this.live = true; this.last = performance.now(); const loop = () => { if (!this.live) return; requestAnimationFrame(loop); this.draw().catch((e) => { console.warn('[figure editor]', e); this.live = false; }); }; loop(); }
  stop() { this.live = false; }
  async draw() {
    const now = performance.now(); if (this.busy || !this.figure || now - this.last < (QUALITY.mobile ? 45 : 25)) return;
    const dt = Math.min(0.1, (now - this.last) / 1000), { renderer: r, canvas } = this, box = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, QUALITY.mobile ? 1.5 : 2), w = Math.round(box.width * k / 64) * 64, h = Math.round(box.height * k);
    this.last = now; if (!w || !h) return;
    this.busy = true;
    try {
      if (!this.target || this.target.width !== w || this.target.height !== h) { this.target?.dispose(); this.target = new THREE.RenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }); canvas.width = w; canvas.height = h; this.image = new ImageData(w, h); }
      this.rig.update(dt, 0, 0, 0, flat); this.near += (this.face - this.near) * (1 - Math.exp(-dt / 0.16)); this.turn.rotation.y = this.yaw;
      const at = this.height * (0.53 + 0.385 * this.near), dist = this.height * (2.75 - 2.02 * this.near), c = this.camera; c.aspect = w / h; c.position.set(0, at + 0.03, dist * Math.max(1, 0.62 / c.aspect * (1 - this.near) + this.near)); c.lookAt(0, at, 0); c.updateProjectionMatrix();
      const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), z = c.position.z; this.figure.watch([-sn * z, c.position.y, cs * z]); // (at whoever looks at it)
      this.figure.pose(this.rig, null, dt);
      const was = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), tone = r.toneMapping, shadows = r.shadowMap.enabled;
      r.setRenderTarget(this.target); r.setClearColor(0, 0); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = false;
      try { r.render(this.scene, c); } finally { r.setRenderTarget(was); r.setClearColor(clear, alpha); r.toneMapping = tone; r.shadowMap.enabled = shadows; }
      const px = await r.readRenderTargetPixelsAsync(this.target, 0, 0, w, h);
      // (WebGL reads from the bottom up)
      const out = this.image.data, row = w * 4, up = !r.backend.isWebGPUBackend; for (let y = 0; y < h; y++) out.set(px.subarray((up ? h - 1 - y : y) * row, (up ? h - y : y + 1) * row), y * row);
      this.pen.putImageData(this.image, 0, 0); canvas.dataset.drawn = '1';
    } finally { this.busy = false; }
  }
  dispose() { this.stop(); this.asked = (this.asked || 0) + 1; this.figure?.dispose(); this.target?.dispose(); this.figure = this.target = null; }
}

// --- The controls --------------------------------------------------------------------------------------------------------
/**
 * The editor in `box` (an element of the dialog). made: the ready-made figures [{ id, label, src }], chosen(): the id of the
 * present one, use(what): an id or a person of the player's own is taken. → { open(), close() }
 */
export function createFigureEditor({ box, renderer, made, chosen, use }) {
  const canvas = el('canvas', { className: 'figure-mirror' }), panel = el('div', { className: 'figure-panel' }), tabs = el('div', { className: 'figure-tabs' }), mirror = new Mirror(renderer, canvas);
  tabs.setAttribute('role', 'tablist');
  let own = null, from = null, tab = 'who', when = 'everyday', changed = false, later = 0;
  const save = text('button', 'Use this figure', { type: 'button', className: 'figure-use', onclick: () => { use(changed ? own : from ?? own); } });
  const dice = text('button', 'Surprise me', { type: 'button', className: 'figure-dice', onclick: () => { const r = randomPerson(Math.random() * 900, { children: 0, season: 'summer' }); own = ownPerson({ ...r, outfit: { ...r.outfit, gloves: null } }); from = null; changed = true; draw(); form(); } });
  box.replaceChildren(el('div', { className: 'figure-stage' }, canvas, dice), el('div', { className: 'figure-side' }, tabs, panel, save));
  const dressed = () => ({ ...own, outfit: outfitFor(own, tab === 'clothes' ? when : 'everyday') });
  const draw = () => { clearTimeout(later); later = setTimeout(() => mirror.show(dressed()).catch((e) => console.warn('[figure editor]', e)), 20); };
  const set = (o, again = true) => { own = ownPerson({ ...own, ...o }); from = null; changed = true; draw(); if (again) form(); };
  // the clothes for the occasion shown: a sport's are the player's own from the first change on
  const wear = (o) => { const w = { ...outfitFor(own, when), ...o }; set(when === 'everyday' ? { outfit: w } : { sport: { ...own.sport, [when]: w } }); };

  const row = (label, ...what) => el('div', { className: 'figure-row' }, text('span', label, { className: 'figure-row-name' }), ...what.filter(Boolean));
  const choice = (list, now, on, name) => { const g = el('div', { className: 'figure-chips' }); g.setAttribute('role', 'radiogroup'); setName(g, name); g.append(...list.map((o) => { const b = text('button', o.label, { type: 'button', className: 'figure-chip', onclick: () => on(o.k) }); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(String(o.k) === String(now))); return b; })); return g; };
  const colours = (list, now, on, name, custom = false) => {
    const g = el('div', { className: 'figure-swatches' }), near = list.findIndex((c) => c.hex === now); g.setAttribute('role', 'radiogroup'); setName(g, name);
    g.append(...list.map((c, i) => { const b = el('button', { type: 'button', className: 'figure-swatch', onclick: () => on(c.v ?? c.hex) }); b.style.background = css(c.hex); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === near)); b.setAttribute('aria-label', `${i + 1}`); return b; }));
    if (custom) { const i = el('input', { type: 'color', value: css(now), className: 'figure-swatch', onchange: (e) => on(parseInt(e.target.value.slice(1), 16)) }); setName(i, name); if (near < 0) i.setAttribute('aria-checked', 'true'); g.append(i); }
    return g;
  };
  const slide = (now, lo, hi, on, name) => { const i = el('input', { type: 'range', min: lo, max: hi, step: 0.01, value: now, oninput: (e) => on(+e.target.value) }); setName(i, name); return i; };
  const setName = (node, source) => { const s = text('span', source); node.setAttribute('aria-label', s.textContent); };
  const hexes = (l) => l.map((hex) => ({ hex }));

  const PAGES = {
    who: [msg('Figure', 'Figur'), () => {
      const grid = el('div', { className: 'figure-made' }); grid.setAttribute('role', 'radiogroup');
      grid.append(...made.map((m) => { const b = el('button', { type: 'button', className: 'figure-option', onclick: () => { own = ownPerson(madeFigure(m.id)); from = m.id; changed = false; draw(); form(); } }, el('img', { src: m.src, alt: '', loading: 'lazy' }), text('span', m.label)); b.dataset.figure = m.id; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(from === m.id)); return b; }));
      return [text('p', msg('Start from one of these and change what you like.', 'Fang mit einer davon an und ändere, was du magst.'), { className: 'figure-note' }), grid,
        row(msg('Body', 'Körper'), choice([{ k: 'woman', label: msg('Woman', 'Frau') }, { k: 'man', label: msg('Man', 'Mann') }], own.body, (body) => { if (body !== own.body) set({ body, face: 0, beard: 0, height: own.height + (body === 'man' ? 0.09 : -0.09), hair: body === 'man' ? 'short' : 'ponytail' }); }, msg('Body', 'Körper'))),
        row(msg('Height', 'Grösse'), slide(own.height, 1.55, 1.95, (height) => set({ height }, false), msg('Height', 'Grösse'))), row(msg('Build', 'Statur'), slide(own.build, -1, 1, (build) => set({ build }, false), msg('Build', 'Statur'))), row(msg('Age', 'Alter'), slide(own.age, 0, 1, (age) => set({ age }, false), msg('Age', 'Alter')))];
    }],
    face: [msg('Face & hair', 'Gesicht & Haare'), () => [
      row(msg('Face', 'Gesicht'), choice(Array.from({ length: FACES[own.body] }, (_, i) => ({ k: i, label: String(i + 1) })), own.face, (v) => set({ face: +v }), msg('Face', 'Gesicht'))),
      row(msg('Skin', 'Haut'), colours(SKINS.map((v) => ({ hex: skinColour(v), v })), skinColour(SKINS.reduce((a, b) => (Math.abs(b - own.skin) < Math.abs(a - own.skin) ? b : a))), (skin) => set({ skin }), msg('Skin', 'Haut'))),
      row(msg('Eyes', 'Augen'), choice(EYES, own.eyes, (v) => set({ eyes: +v }), msg('Eyes', 'Augen'))),
      row(msg('Hair', 'Haare'), choice(HAIR, own.hair, (hair) => set({ hair }), msg('Hair', 'Haare'))),
      row(msg('Hair colour', 'Haarfarbe'), colours(hexes(HAIRS), own.hairColour, (hairColour) => set({ hairColour }), msg('Hair colour', 'Haarfarbe'), true)),
      row(msg('Eyebrows', 'Augenbrauen'), slide(own.brows, 0, 3, (brows) => set({ brows }, false), msg('Eyebrows', 'Augenbrauen'))),
      own.body === 'man' && row(msg('Beard', 'Bart'), slide(own.beard, 0, 1, (beard) => set({ beard }, false), msg('Beard', 'Bart')))
    ]],
    clothes: [msg('Clothes', 'Kleider'), () => {
      const w = outfitFor(own, when), one = (key, i) => (hex) => { const l = [...w[key]]; l[i] = hex; wear({ [key]: l }); }, suit = !BOTTOMS.some((b) => b.k === w.bottom), hats = HELMETS[when] || HATS;
      return [
        row(msg('For', 'Für'), choice(OCCASIONS.map((k) => ({ k, label: WHEN[k] })), when, (k) => { when = k; draw(); form(); }, msg('For', 'Für'))),
        row(msg('Top', 'Oberteil'), choice(TOPS_FOR[when], w.top, (top) => wear({ top, bottom: w.bottom ?? BOTTOMS_FOR[when][0].k }), msg('Top', 'Oberteil')), colours(hexes(CLOTH), w.topColours[0], one('topColours', 0), msg('Colour', 'Farbe'), true), null),
        row(msg('Second colour', 'Zweite Farbe'), colours(hexes(CLOTH), w.topColours[1], one('topColours', 1), msg('Second colour', 'Zweite Farbe'), true)),
        !suit && row(msg('Legs', 'Beine'), choice(BOTTOMS_FOR[when], w.bottom, (bottom) => wear({ bottom }), msg('Legs', 'Beine')), colours(hexes(CLOTH), w.bottomColours[0], one('bottomColours', 0), msg('Colour', 'Farbe'), true)),
        row(msg('Shoes', 'Schuhe'), (when === 'everyday' || when === 'bike') && choice(SHOES, w.shoes, (shoes) => wear({ shoes }), msg('Shoes', 'Schuhe')), colours(hexes(CLOTH), w.shoeColours[0], one('shoeColours', 0), msg('Colour', 'Farbe'), true)),
        row(msg('Head', 'Kopf'), choice(hats, w.hat, (hat) => wear({ hat }), msg('Head', 'Kopf')), w.hat !== 'none' && colours(hexes(CLOTH), w.hatColours[0], one('hatColours', 0), msg('Colour', 'Farbe'), true)),
        row(msg('Gloves', 'Handschuhe'), choice([{ k: 'no', label: msg('None', 'Ohne') }, { k: 'yes', label: msg('Gloves', 'Handschuhe') }], w.gloves === null ? 'no' : 'yes', (v) => wear({ gloves: v === 'yes' ? 0x1b1c20 : null }), msg('Gloves', 'Handschuhe')), w.gloves !== null && colours(hexes(CLOTH), w.gloves, (gloves) => wear({ gloves }), msg('Colour', 'Farbe'), true))
      ];
    }]
  };
  function form() {
    const at = panel.scrollTop;
    tabs.replaceChildren(...Object.entries(PAGES).map(([k, [name]]) => { const b = text('button', name, { type: 'button', className: 'figure-tab', onclick: () => { tab = k; mirror.face = k === 'face' ? 1 : 0; panel.scrollTop = 0; draw(); form(); } }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === tab)); return b; }));
    panel.replaceChildren(...PAGES[tab][1]().filter(Boolean)); panel.scrollTop = at;
  }
  // turned by dragging it
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, mirror.yaw]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (drag) mirror.yaw = drag[1] + (e.clientX - drag[0]) * 0.011; });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { drag = null; });
  box.addEventListener('keydown', (e) => e.stopPropagation()); // (nothing here drives the game)
  return {
    mirror,
    open() { const mine = readOwn(); from = mine ? null : chosen(); own = mine || ownPerson(madeFigure(from)); changed = false; tab = 'who'; when = 'everyday'; mirror.face = 0; mirror.yaw = 0.35; form(); mirror.start(); mirror.show(dressed()).catch((e) => console.warn('[figure editor]', e)); },
    close() { clearTimeout(later); mirror.dispose(); mirror.of = undefined; }
  };
}
