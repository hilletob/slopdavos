import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, mix, normalWorld, normalize, positionWorld, texture, uniform, uv, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIELDS, RANKS, REEL, SUITS, WHEEL, colourOf, rankOf, suitOf } from './casino.js';

// js/casino-tables.js
// What stands in the Casino Davos (js/casino-room.js, loaded on the way in): the room, the wheel, the cards, the chips,
// the machines and their pictures, all drawn here. After the pictures on the casino's own site (www.casinodavos.ch, seen
// on 25 December 2026): walnut on the walls, a cream ceiling with a lit cove, ring lamps over the tables, a sand-coloured
// carpet with dark dabs, a round marble desk, cream stools, terracotta and ivory felt. The lettering and pictures are our own.
//
// The room has no lamps of its own for the renderer (they would make the town's shaders anew): one small light function
// in the materials does it, four warm pools and what comes back from the ceiling (roomLight). It is the same by day and
// by night: a casino has no windows. Everything that stands still is merged into four meshes.

export const ROOM = { w: 17, d: 11.5, h: 3.5, soffit: 3.0 };
export const ROULETTE = { x: -3.98, z: -0.7, w: 3.36, d: 1.36, top: 0.94, wheel: { x: -5.0, z: -0.7 }, cell: [0.128, 0.155], felt: { x: -4.32, z: -1.03 } }; // (felt: the zero's far left corner)
export const BLACKJACK = { x: 3.3, z: -1.35, top: 0.94, r: 1.12 };
export const MACHINES = { x: 7.95, z: [-3.7, -2.7, -1.7, -0.7, 0.3, 1.3], mine: 3, reel: { r: 0.36, w: 0.15, y: 1.2, gap: 0.17 } };

const TAU = Math.PI * 2;
const hexOf = (hex) => new THREE.Color(hex);

// --- Light -------------------------------------------------------------------------------------------------------------------------------
// [x, y, z, how far it reaches, r, g, b] in the room
const LAMPS = [[-3.7, 2.7, -0.5, 1.9, 2.5, 1.85, 1.2], [3.3, 2.7, -0.8, 1.7, 2.3, 1.75, 1.15], [0, 2.9, -4.2, 1.6, 1.5, 1.1, 0.75], [6.6, 2.2, -1.0, 1.5, 0.5, 0.62, 0.95], [0, 3.0, 3.6, 2.4, 1.5, 1.13, 0.77]];
/** The light on `albedo`; `gloss` 0..1: how much of the lamps shows in it */
function roomLight(origin, albedo, gloss) {
  const p = positionWorld.sub(origin), n = normalize(normalWorld), view = normalize(cameraPosition.sub(positionWorld));
  let light = mix(vec3(0.16, 0.12, 0.09), vec3(0.3, 0.255, 0.21), n.y.mul(0.5).add(0.5)), shine = float(0);
  for (const [x, y, z, reach, r, g, b] of LAMPS) {
    const to = vec3(x, y, z).sub(p), d2 = to.dot(to), l = to.div(d2.sqrt()), fall = float(1).div(d2.div(reach * reach).add(1));
    light = light.add(vec3(r, g, b).mul(fall).mul(n.dot(l).max(0).mul(0.8).add(0.12)));
    shine = shine.add(n.dot(normalize(l.add(view))).max(0).pow(70).mul(fall));
  }
  return albedo.mul(light).add(vec3(1.0, 0.82, 0.58).mul(shine).mul(gloss));
}
/** The materials of the room, all with the same light: `solid` (vertex colours), `print(map)`, `cards(map)` */
export function roomMaterials(origin) {
  const at = uniform(origin.clone()), made = [];
  const make = (colour, extra = {}) => { const m = new THREE.MeshBasicNodeMaterial({ fog: false, ...extra }); m.colorNode = colour; made.push(m); return m; };
  const shaded = (albedo) => { const kind = attribute('kind', 'vec2'); return roomLight(at, albedo, kind.y).add(albedo.mul(kind.x)); };
  return {
    made,
    /** colour attribute; kind.x: shining by itself, kind.y: polished */
    solid: () => make(shaded(attribute('color', 'vec3'))),
    /** a picture; kind as above */
    print: (map, extra) => make(shaded(texture(map, uv()).rgb), extra),
    /** the cards: an instance's cell of the sheet on the face, the back's on the other side */
    cards: (map, cols, rows) => {
      const size = vec2(1 / cols, 1 / rows), cell = mix(attribute('cell', 'vec2'), vec2(0, 4), attribute('back', 'float'));
      const at2 = vec2(cell.x.add(uv().x).mul(size.x), float(1).sub(cell.y.add(float(1).sub(uv().y)).mul(size.y)));
      const t = texture(map, at2), m = make(roomLight(at, t.rgb, float(0.03)), { alphaTest: 0.5 });
      m.opacityNode = t.a; // (the round corners)
      return m;
    },
    /** somebody's own material (js/mission-people.js) under the room's light instead of the town's sun, moon and sky */
    relight(m) { m.lights = false; m.fog = false; const c = m.emissiveNode ? m.colorNode.add(m.emissiveNode) : m.colorNode; m.emissiveNode = null; m.colorNode = roomLight(at, c, float(0.015)); m.userData.relit = true; },
    /** the chips: an instance's `dye` where the piece has no colour of its own (kind.x 0) */
    chips: () => make(roomLight(at, mix(attribute('dye', 'vec3'), attribute('color', 'vec3'), attribute('kind', 'vec2').x), float(0.12)))
  };
}

// --- Geometry: pieces with a colour and a kind -----------------------------------------------------------------------------------------------
function dress(g, hex, glow = 0, gloss = 0) {
  const out = g.index ? g.toNonIndexed() : g, n = out.attributes.position.count, c = hexOf(hex), colour = new Float32Array(n * 3), kind = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { colour[i * 3] = c.r; colour[i * 3 + 1] = c.g; colour[i * 3 + 2] = c.b; kind[i * 2] = glow; kind[i * 2 + 1] = gloss; }
  out.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  out.setAttribute('kind', new THREE.BufferAttribute(kind, 2));
  return out;
}
const box = (w, h, d, x, y, z, hex, glow, gloss) => dress(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, glow, gloss);
const tube = (r0, r1, h, x, y, z, hex, glow, gloss, seg = 14) => dress(new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y, z), hex, glow, gloss);
const lathe = (points, x, y, z, hex, glow, gloss, seg = 40, from = 0, arc = TAU) => dress(new THREE.LatheGeometry(points.map(([r, v]) => new THREE.Vector2(r, v)), seg, from, arc).translate(x, y, z), hex, glow, gloss);
/** A flat piece with a cell of the sheet, lying (`up`) or standing and turned by `yaw` */
function card(w, h, rect, glow = 0, gloss = 0) {
  const g = new THREE.PlaneGeometry(w, h), t = g.attributes.uv, [u0, v0, du, dv] = rect;
  for (let i = 0; i < t.count; i++) t.setXY(i, u0 + t.getX(i) * du, v0 + t.getY(i) * dv);
  return dress(g, 0xffffff, glow, gloss);
}
const tiled = (w, h, size, sizeV = size) => { const g = new THREE.PlaneGeometry(w, h), t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * w / size, t.getY(i) * h / sizeV); return g; };

const WOOD = 0x6b4329, DARK = 0x17130f, BRASS = 0xc79a4e, CREAM = 0xe9dcc3, MARBLE = 0xe8d6c2, LEATHER = 0x1b1816, COVE = 0xffe2ae;

// --- Canvases ----------------------------------------------------------------------------------------------------------------------------------
function sheet(w, h, draw, { repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.round(w); c.height = Math.round(h);
  draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const seeded = (a) => () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
const SANS = '"Avenir Next", Avenir, Inter, Arial, sans-serif';

/** The carpet: sand with dark dabs, every one a little different, going on over the edges */
const drawCarpet = (g, w, h) => {
  const r = seeded(77), at = [];
  g.fillStyle = '#96795a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 13; j++) at.push([(i + (j % 2) / 2 + r() * 0.35) * w / 9, (j + r() * 0.35) * h / 13, 0.55 + r() * 0.6, r()]);
  for (const [x, y, s, k] of at) for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
    if (x + dx < -40 || x + dx > w + 40 || y + dy < -40 || y + dy > h + 40) continue;
    g.fillStyle = 'rgba(72, 54, 47, 0.55)'; g.beginPath(); g.ellipse(x + dx, y + dy, w * 0.047 * s, h * 0.026 * s, k * 0.5 - 0.25, 0, TAU); g.fill();
    g.fillStyle = 'rgba(38, 29, 29, 0.88)'; g.beginPath(); g.ellipse(x + dx + (k - 0.5) * 4, y + dy, w * 0.03 * s, h * 0.016 * s, k * 0.7 - 0.3, 0, TAU); g.fill();
  }
};
/** Walnut: upright grain in boards of different tone */
const drawWood = (g, w, h) => {
  const r = seeded(31), n = 6;
  for (let i = 0; i < n; i++) {
    const x = (i * w) / n, tone = 0.86 + r() * 0.24, c = (v) => Math.round(v * tone);
    g.fillStyle = `rgb(${c(112)}, ${c(73)}, ${c(47)})`; g.fillRect(x, 0, w / n + 1, h);
    for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(${r() < 0.6 ? '52, 26, 12' : '176, 112, 66'}, ${0.08 + r() * 0.16})`; g.lineWidth = 0.6 + r() * 1.6; const gx = x + r() * (w / n), b = (r() - 0.5) * 5; g.beginPath(); g.moveTo(gx, 0); g.bezierCurveTo(gx + b, h * 0.3, gx - b, h * 0.7, gx, h); g.stroke(); }
    g.fillStyle = 'rgba(20, 9, 4, 0.7)'; g.fillRect(x, 0, 1.6, h);
  }
};

/** The casino's star, the one of the front (js/landmark-buildings.js snowStar) */
export function star(g, x, y, r, colour) {
  g.save(); g.translate(x, y); g.strokeStyle = colour; g.lineCap = 'butt'; g.lineWidth = r * 0.13;
  for (let i = 0; i < 12; i++) {
    g.rotate(Math.PI / 6);
    g.beginPath(); g.moveTo(0, -r * 0.36); g.lineTo(0, -r * (i % 2 ? 0.78 : 1)); g.stroke();
    if (i % 2) continue;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -r * 0.6); g.lineTo(s * r * 0.24, -r * 0.84); g.stroke(); }
  }
  g.beginPath(); g.arc(0, 0, r * 0.36, 0, TAU); g.stroke();
  g.restore();
}

/** The pictures of the machines, `s` px round (x, y) */
export function drawSymbol(g, id, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineJoin = g.lineCap = 'round';
  const path = (d, fill, stroke, w = 3) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(p); } };
  const disc = (cx, cy, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill(); };
  if (id === 'edelweiss') {
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) {
      g.save(); g.rotate(((i + ring * 0.5) / 7) * TAU);
      path('M0 -6 C-13 -20 -10 -38 0 -46 C10 -38 13 -20 0 -6Z', ring ? '#fffef8' : '#c9d2bf', '#6f7f66', 2.4);
      g.restore(); if (ring) g.scale(0.985, 0.985);
    }
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; disc(Math.cos(a) * 8, Math.sin(a) * 8, 5, i % 2 ? '#e6b93a' : '#c99a24'); }
    disc(0, 0, 5, '#f1cf62');
  } else if (id === 'bell') {
    path('M-30 -34 L-26 -46 L26 -46 L30 -34Z', '#8a2a22'); path('M-26 -40 H26', null, '#f4ecd8', 3);
    path('M-24 -34 H24 C28 -10 34 8 40 26 C22 34 -22 34 -40 26 C-34 8 -28 -10 -24 -34Z', '#d9a63a', '#7a5414', 3);
    path('M-14 -28 C-18 -8 -22 10 -26 22', null, '#f6dc8e', 6); path('M-38 22 C-18 30 18 30 38 22', null, '#a87a20', 4); disc(0, 37, 8, '#7a5414');
    path('M-7 -10 H7 M0 -17 V-3', null, '#fff6da', 5);
  } else if (id === 'sledge') {
    path('M-42 24 H26 C44 24 46 6 36 -4', null, '#5b3315', 6); path('M-34 -6 H30', null, '#c98d4c', 8); path('M-34 -16 H28', null, '#e0aa66', 8);
    path('M-24 -2 V22 M4 -2 V22', null, '#8a5426', 6); path('M36 -4 C28 -18 18 -30 2 -34', null, '#c9372c', 3);
  } else if (id === 'fondue') {
    path('M-34 -10 H34 C34 18 20 28 0 28 C-20 28 -34 18 -34 -10Z', '#c23a28', '#6c1a12', 3); path('M34 -4 L50 -12', null, '#6c1a12', 8);
    path('M-34 -10 C-20 -20 20 -20 34 -10 C20 -2 -20 -2 -34 -10Z', '#f4d873', '#b98d28', 2); path('M-20 -9 C-22 6 -14 8 -14 -6', '#f4d873');
    path('M2 -12 L22 -44', null, '#c4c9cc', 4); path('M-8 -16 L4 -10 L-2 -2 L-13 -8Z', '#cf9448', '#8a5a20', 2);
    path('M-12 32 H12 L18 42 H-18Z', '#3a3d42'); path('M0 28 C-6 36 6 36 0 28', '#6fb6ff');
  } else if (id === 'ibex') {
    path('M-8 -14 C-24 -48 -48 -34 -40 -8 C-42 -28 -24 -34 -14 -8Z', '#6d5a45', '#3b2f23', 2.5); path('M8 -14 C24 -48 48 -34 40 -8 C42 -28 24 -34 14 -8Z', '#6d5a45', '#3b2f23', 2.5);
    path('M-18 -8 C-20 -18 20 -18 18 -8 C16 10 12 26 8 36 C4 42 -4 42 -8 36 C-12 26 -16 10 -18 -8Z', '#a5835c', '#4d3821', 2.5);
    path('M-18 -8 L-32 0 L-17 4Z M18 -8 L32 0 L17 4Z', '#8a6b48', '#4d3821', 2); disc(-8, 6, 3, '#1c140c'); disc(8, 6, 3, '#1c140c'); path('M-5 32 H5', null, '#2c1f14', 4); path('M-4 40 L0 50 L4 40Z', '#6d5a45');
  } else { // the Tinzenhorn over the valley, the sun behind it
    disc(0, 0, 47, '#2b5f9e'); disc(20, -20, 12, '#ffd55c');
    g.save(); g.beginPath(); g.arc(0, 0, 47, 0, TAU); g.clip();
    path('M-60 40 L-30 4 L-14 16 L2 -34 L10 -26 L26 10 L40 2 L64 40Z', '#8d97a6'); path('M2 -34 L10 -26 L20 -4 L12 -8 L6 4 L0 -10 L-6 2Z', '#ffffff'); path('M-60 34 C-30 18 20 26 60 30 V60 H-60Z', '#e8eef4');
    for (const px of [-34, -24, 26, 36]) path(`M${px} 22 l-7 16 h14Z`, '#28543a');
    g.restore(); g.strokeStyle = '#e4b84e'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.stroke();
  }
  g.restore();
}

/** Where a field lies on the table, in cells from the zero's far corner: { c, r, w, h } (the zero, twelve rows of three, the columns) */
export function cellOf(id) {
  if (id === 'n0') return { c: 0, r: 0, w: 1, h: 3 };
  if (id[0] === 'n') { const n = +id.slice(1); return { c: Math.ceil(n / 3), r: 2 - ((n - 1) % 3), w: 1, h: 1 }; }
  if (/^c\d/.test(id)) return { c: 13, r: 3 - +id[1], w: 1, h: 1 };
  if (/^d\d/.test(id)) return { c: 1 + (+id[1] - 1) * 4, r: 3, w: 4, h: 1 };
  return { c: 1 + ['low', 'even', 'red', 'black', 'odd', 'high'].indexOf(id) * 2, r: 4, w: 2, h: 1 };
}
/** A field's middle in the room */
export function fieldAt(id, out = new THREE.Vector3()) {
  const { c, r, w, h } = cellOf(id), [cw, ch] = ROULETTE.cell;
  return out.set(ROULETTE.felt.x + (c + w / 2) * cw, ROULETTE.top + 0.012, ROULETTE.felt.z + (r + h / 2) * ch);
}

// The one sheet of the printed things: the two felts, the desk's name, the wall's, the machines' faces
const SHEET = { W: 1024, H: 1088, roulette: [0, 0, 1024, 502], black: [0, 506, 700, 400], name: [0, 910, 700, 88], desk: [0, 1002, 300, 60], art: [[704, 506, 160, 200], [868, 506, 156, 200], [704, 710, 160, 200], [868, 710, 156, 200]], mine: [704, 914, 320, 84], pay: [304, 1002, 720, 84] };
const cellUv = ([x, y, w, h]) => [x / SHEET.W, 1 - (y + h) / SHEET.H, w / SHEET.W, h / SHEET.H];
const FELT_PAD = 0.1; // m of felt round the printed table
function drawSheet(g, w) {
  g.scale(w / SHEET.W, w / SHEET.W);
  const text = (t, x, y, font, colour, align = 'center') => { g.font = font; g.fillStyle = colour; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const cell = ([x, y, cw, ch], bg, draw) => { g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip(); g.fillStyle = bg; g.fillRect(x, y, cw, ch); g.translate(x, y); draw(cw, ch); g.restore(); };
  // the roulette's felt: terracotta, the fields in ivory lines
  cell(SHEET.roulette, '#9c4a33', (cw, ch) => {
    const mw = 14 * ROULETTE.cell[0] + 2 * FELT_PAD, k = cw / mw, u = ROULETTE.cell[0] * k, v = ROULETTE.cell[1] * k, x0 = FELT_PAD * k, y0 = FELT_PAD * k;
    g.strokeStyle = '#f0e2cb'; g.lineWidth = 3;
    for (const f of Object.values(FIELDS)) {
      const { c, r, w: fw, h: fh } = cellOf(f.id), x = x0 + c * u, y = y0 + r * v, mx = x + (fw * u) / 2, my = y + (fh * v) / 2;
      if (f.id[0] === 'n') { const n = +f.id.slice(1); g.fillStyle = n === 0 ? '#2d7a52' : colourOf(n) === 'red' ? '#c8202a' : '#17161a'; g.beginPath(); g.ellipse(mx, my, u * 0.42, v * (n ? 0.4 : 0.9), 0, 0, TAU); g.fill(); text(String(n), mx, my + 2, `700 ${n ? 34 : 44}px ${SANS}`, '#fbf5ea'); }
      else if (f.id === 'red' || f.id === 'black') { g.fillStyle = f.id === 'red' ? '#c8202a' : '#17161a'; g.beginPath(); g.moveTo(mx - u * 0.6, my); g.lineTo(mx, my - v * 0.36); g.lineTo(mx + u * 0.6, my); g.lineTo(mx, my + v * 0.36); g.fill(); }
      else text({ even: 'PAIR', odd: 'IMPAIR', low: '1–18', high: '19–36', d1: '1st 12', d2: '2nd 12', d3: '3rd 12' }[f.id] || '2 to 1', mx, my + 2, `600 ${f.id[0] === 'c' ? 19 : 27}px ${SANS}`, '#f7ecd8');
      g.strokeRect(x, y, fw * u, fh * v);
    }
    void ch;
  });
  // the blackjack table's: ivory, the rule in an arc
  cell(SHEET.black, '#cdbb9c', (cw, ch) => {
    const cx = cw / 2, arc = (t, r, font, colour, step) => { g.font = font; g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'middle'; const a0 = Math.PI / 2 + ((t.length - 1) * step) / 2; [...t].forEach((c, i) => { const a = a0 - i * step; g.save(); g.translate(cx + Math.cos(a) * r, -60 + Math.sin(a) * r); g.rotate(a - Math.PI / 2); g.fillText(c, 0, 0); g.restore(); }); };
    arc('BLACK JACK PAYS 3 TO 2', 232, `800 29px ${SANS}`, '#231a17', 0.073);
    arc('Dealer must stand on 17 and must draw to 16', 268, `500 16px ${SANS}`, '#8b5a44', 0.034);
    arc('INSURANCE PAYS 2 TO 1', 292, `700 15px ${SANS}`, '#231a17', 0.041);
    g.strokeStyle = '#a2674c'; g.lineWidth = 3; g.beginPath(); g.arc(cx, 350, 32, 0, TAU); g.stroke(); star(g, cx, 350, 22, '#a2674c');
    void ch;
  });
  cell(SHEET.name, '#17130f', (cw, ch) => { star(g, 70, ch / 2, 36, '#ffe9c4'); text('CASINO', 290, ch / 2 + 3, `400 62px ${SANS}`, '#ffe9c4'); text('DAVOS', 548, ch / 2 + 3, `800 62px ${SANS}`, '#ffe9c4'); });
  cell(SHEET.desk, '#d9c5ac', (cw, ch) => text('K A S S E', cw / 2, ch / 2 + 2, `700 34px ${SANS}`, '#8a6124'));
  SHEET.art.forEach((r, i) => cell(r, ['#1a1440', '#07283a', '#33081a', '#0b2a20'][i], (cw, ch) => {
    const s = g.createRadialGradient(cw / 2, 60, 5, cw / 2, 60, 130); s.addColorStop(0, ['#6a57e0', '#2aa3d6', '#e0405e', '#35b27a'][i]); s.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = s; g.fillRect(0, 0, cw, ch);
    drawSymbol(g, ['peak', 'ibex', 'bell', 'edelweiss'][i], cw / 2, 56, 84);
    for (let k = 0; k < 3; k++) { g.fillStyle = '#f5efe2'; g.fillRect(cw / 2 - 66 + k * 45, 118, 42, 50); drawSymbol(g, REEL[(i * 5 + k * 3) % 20], cw / 2 - 45 + k * 45, 143, 36); }
    g.fillStyle = 'rgba(255, 220, 140, 0.9)'; g.fillRect(cw / 2 - 40, 180, 80, 8);
  }));
  cell(SHEET.mine, '#0d1d3c', (cw, ch) => { drawSymbol(g, 'peak', 44, ch / 2, 70); drawSymbol(g, 'peak', cw - 44, ch / 2, 70); text('Tinzenhorn', cw / 2, ch / 2 + 2, `800 27px ${SANS}`, '#ffe3a0'); });
  cell(SHEET.pay, '#14110f', (cw, ch) => Object.entries({ peak: 500, ibex: 150, fondue: 25, sledge: 15, bell: 9, edelweiss: 5 }).forEach(([id, n], i) => { drawSymbol(g, id, 34 + i * 120, ch / 2, 54); text(`${n}×`, 66 + i * 120, ch / 2 + 2, `700 20px ${SANS}`, '#ffe3a0', 'left'); }));
}

// --- The room itself -------------------------------------------------------------------------------------------------------------------------------
const stool = (x, z, yaw) => {
  const parts = [tube(0.21, 0.23, 0.09, 0, 0.7, 0, CREAM, 0, 0.05, 16), lathe([[0.24, 0], [0.26, 0.16], [0.25, 0.32], [0.235, 0.32], [0.23, 0.16], [0.215, 0]], 0, 0.72, 0, CREAM, 0, 0.05, 14, Math.PI * 0.62, Math.PI * 0.76)];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(dress(new THREE.CylinderGeometry(0.016, 0.012, 0.68, 6).rotateX(sz * 0.12).rotateZ(-sx * 0.12).translate(sx * 0.17, 0.34, sz * 0.17), 0x2a1c14, 0, 0.05));
  return parts.map((g) => g.rotateY(yaw).translate(x, 0, z));
};
const ringLamp = (x, y, z, r) => [dress(new THREE.TorusGeometry(r, 0.035, 8, 40).rotateX(Math.PI / 2).translate(x, y, z), COVE, 1.1), dress(new THREE.TorusGeometry(r + 0.035, 0.022, 6, 40).rotateX(Math.PI / 2).translate(x, y + 0.03, z), 0x2a2320),
  ...[0, 1, 2].map((i) => tube(0.004, 0.004, ROOM.h - y, x + Math.cos((i / 3) * TAU) * r, (ROOM.h + y) / 2, z + Math.sin((i / 3) * TAU) * r, 0x2a2320, 0, 0, 5))];
/** One machine, its front to +z, at the origin: [the solid pieces, the printed ones]; `mine`: with an open window for the reels */
function machine(art, mine) {
  const body = 0x14141a, light = mine ? 0xffc46a : 0x3f8cff, w = 0.72, solid = [], print = [], F = 0.3;
  solid.push(box(w, 0.78, 0.6, 0, 0.39, -0.02, body, 0, 0.12), box(w, 0.04, 0.34, 0, 0.86, 0.32, 0x22222b, 0, 0.3), box(w, 0.14, 0.3, 0, 0.79, 0.3, body, 0, 0.1));
  for (let i = 0; i < 4; i++) solid.push(tube(0.024, 0.02, 0.02, -0.2 + i * 0.11, 0.885, 0.38, [0xd23a35, 0xe8c25a, 0xe9e4da, 0xe9e4da][i], 0.25, 0.3, 10));
  if (mine) { // (a frame round the window, the reels behind it)
    solid.push(box(0.08, 0.62, 0.3, -0.32, 1.19, F - 0.15, body, 0, 0.12), box(0.08, 0.62, 0.3, 0.32, 1.19, F - 0.15, body, 0, 0.12), box(w, 0.13, 0.3, 0, 0.945, F - 0.15, body, 0, 0.12), box(w, 0.22, 0.3, 0, 1.485, F - 0.15, body, 0, 0.12));
    solid.push(box(w, 0.72, 0.1, 0, 1.19, -0.35, body), box(0.012, 0.36, 0.016, -0.085, 1.19, F - 0.006, BRASS, 0, 0.4), box(0.012, 0.36, 0.016, 0.085, 1.19, F - 0.006, BRASS, 0, 0.4));
    // (the line that counts: a wire over and under it, a pointer at either end)
    for (const s of [-1, 1]) solid.push(box(0.52, 0.004, 0.004, 0, 1.2 + s * 0.058, F + 0.002, BRASS, 0.5, 0.4), dress(new THREE.ConeGeometry(0.022, 0.03, 3).rotateZ(s * Math.PI / 2).translate(s * 0.272, 1.2, F + 0.006), 0xe0463a, 0.8));
  } else {
    solid.push(box(w, 0.72, 0.5, 0, 1.19, -0.04, body, 0, 0.12));
    print.push(card(0.62, 0.62, cellUv(art), 0.75, 0.1).translate(0, 1.2, 0.216));
  }
  solid.push(box(w, 0.44, 0.44, 0, 1.76, -0.06, body, 0, 0.12), box(w * 0.5, 0.05, 0.3, 0, 2.0, -0.06, light, 0.9));
  print.push(card(0.64, mine ? 0.17 : 0.36, cellUv(mine ? SHEET.mine : art), 0.7, 0.05).translate(0, mine ? 1.83 : 1.76, 0.166));
  if (mine) print.push(card(0.64, 0.075, cellUv(SHEET.pay), 0.6, 0).translate(0, 1.67, 0.166));
  for (const s of [-1, 1]) solid.push(box(0.014, 1.2, 0.02, s * (w / 2 + 0.003), 1.4, mine ? F : 0.2, light, 1.0));
  return [solid, print];
}

/** The still parts of the room as meshes in `group` */
export function buildRoom(group, materials, few) {
  const { w, d, h, soffit } = ROOM, hw = w / 2, hd = d / 2, solid = [], print = [], wood = [];
  const R = ROULETTE, B = BLACKJACK;
  // the ceiling: a walnut soffit round the edge, the cream field over it, light in the step between
  const inX = hw - 1.5, inZ = hd - 1.4;
  solid.push(dress(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2).translate(0, h, 0), CREAM, 0.14));
  for (const [bw, bd, x, z] of [[w, 1.4, 0, -hd + 0.7], [w, 1.4, 0, hd - 0.7], [1.5, 2 * inZ, -hw + 0.75, 0], [1.5, 2 * inZ, hw - 0.75, 0]]) solid.push(box(bw, 0.06, bd, x, soffit, z, 0x5a3019, 0, 0.03));
  for (const [bw, bd, x, z] of [[2 * inX, 0.04, 0, -inZ], [2 * inX, 0.04, 0, inZ], [0.04, 2 * inZ, -inX, 0], [0.04, 2 * inZ, inX, 0]]) solid.push(box(bw, 0.05, bd, x, soffit + 0.07, z, COVE, 1.2), box(bw ? bw : 0.1, 0.42, bd, x, h - 0.2, z, CREAM, 0.42));
  solid.push(...ringLamp(R.x, 2.55, R.z, 0.62), ...ringLamp(B.x, 2.55, B.z + 0.35, 0.5));
  if (!few) solid.push(...ringLamp(0, 2.7, 1.8, 0.42));
  // the walls: walnut boards, a dark base, brass at its top; lights between the boards of the back wall
  const wall = (len, x, z, yaw) => wood.push(dress(tiled(len, soffit, 1.5, soffit).translate(0, soffit / 2, 0).rotateY(yaw).translate(x, 0, z), 0xffffff, 0, 0.05));
  wall(w, 0, -hd, 0); wall(w, 0, hd, Math.PI); wall(d, -hw, 0, Math.PI / 2); wall(d, hw, 0, -Math.PI / 2);
  for (const z of [-hd + 0.02, hd - 0.02]) solid.push(box(w, 0.14, 0.04, 0, 0.07, z, DARK), box(w, 0.012, 0.05, 0, 0.146, z, BRASS, 0, 0.5));
  for (const x of [-hw + 0.02, hw - 0.02]) solid.push(box(0.04, 0.14, d, x, 0.07, 0, DARK), box(0.05, 0.012, d, x, 0.146, 0, BRASS, 0, 0.5));
  for (const x of [-7.4, -5.2, -3.4, 3.4, 5.2]) solid.push(box(0.05, 1.5, 0.04, x, 1.7, -hd + 0.05, COVE, 1.0), box(0.16, 1.62, 0.02, x, 1.7, -hd + 0.02, BRASS, 0, 0.45));
  for (const z of [-3, 0.2, 3.2]) solid.push(box(0.04, 0.9, 0.05, -hw + 0.05, 1.75, z, COVE, 1.0), dress(new THREE.SphereGeometry(0.13, 12, 8).scale(0.35, 1, 1).translate(-hw + 0.07, 1.75, z), 0xffeccb, 0.7));
  // two walnut piers that open into the ceiling
  for (const x of [-2.05, 2.05]) solid.push(lathe([[0.34, 0], [0.27, 0.12], [0.25, 0.5], [0.25, 2.2], [0.3, 2.6], [0.5, 2.9], [0.95, soffit + 0.02]], x, 0, -4.3, WOOD, 0, 0.12, few ? 18 : 28));
  // the name on the back wall, the round marble desk before it
  print.push(card(2.7, 0.34, cellUv(SHEET.name), 0.75).translate(0, 2.42, -hd + 0.06));
  solid.push(box(2.9, 0.5, 0.05, 0, 2.42, -hd + 0.025, 0x17130f, 0, 0.1));
  solid.push(lathe([[1.25, 0], [1.29, 0.1], [1.43, 0.5], [1.44, 0.75], [1.36, 0.98], [1.42, 0.99], [1.42, 1.06], [1.02, 1.06]], 0, 0, -5.55, MARBLE, 0, 0.35, few ? 20 : 36, -Math.PI / 2, Math.PI), lathe([[1.27, 0], [1.31, 0.02], [1.31, 0.1], [1.27, 0.1]], 0, 0, -5.55, BRASS, 0, 0.5, 30, -Math.PI / 2, Math.PI));
  print.push(card(0.62, 0.124, cellUv(SHEET.desk), 0, 0.2).translate(0, 0.72, -4.095));
  // --- the roulette table: a dark body, the padded rim, the felt, the bowl of the wheel sunk into its left end
  const tw = R.w, td = R.d, cx = R.x, cz = R.z, rim = 0.13, y = R.top;
  solid.push(box(tw - 0.5, 0.62, td - 0.45, cx, 0.42, cz, 0x3a1f12, 0, 0.1), box(tw - 0.1, 0.1, td - 0.1, cx, y - 0.06, cz, 0x2a170d, 0, 0.1), box(tw - 0.44, 0.02, td - 0.39, cx, 0.12, cz, BRASS, 0, 0.4));
  for (const s of [-1, 1]) solid.push(dress(new THREE.CylinderGeometry(rim / 2, rim / 2, tw - rim, 10).rotateZ(Math.PI / 2).translate(cx, y + 0.01, cz + s * (td - rim) / 2), LEATHER, 0, 0.12), dress(new THREE.CylinderGeometry(rim / 2, rim / 2, td - rim, 10).rotateX(Math.PI / 2).translate(cx + s * (tw - rim) / 2, y + 0.01, cz), LEATHER, 0, 0.12));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid.push(dress(new THREE.SphereGeometry(rim / 2, 10, 8).translate(cx + sx * (tw - rim) / 2, y + 0.01, cz + sz * (td - rim) / 2), LEATHER, 0, 0.12));
  const fw = 14 * R.cell[0] + 2 * FELT_PAD, fh = (fw * SHEET.roulette[3]) / SHEET.roulette[2];
  solid.push(box(tw - 0.2, 0.01, td - 0.2, cx, y + 0.002, cz, 0x9c4a33));
  print.push(card(fw, fh, cellUv(SHEET.roulette)).rotateX(-Math.PI / 2).translate(R.felt.x - FELT_PAD + fw / 2, y + 0.009, R.felt.z - FELT_PAD + fh / 2));
  const W = R.wheel, seg = few ? 40 : 64;
  solid.push(lathe([[0.5, 0], [0.5, 0.1], [0.485, 0.125], [0.455, 0.125], [0.44, 0.11]], W.x, y, W.z, 0x4b2411, 0, 0.6, seg), lathe([[0.44, 0.11], [0.425, 0.075], [0.4, 0.062], [0.31, 0.035], [0.3, 0.03]], W.x, y, W.z, 0x7c4420, 0, 0.55, seg));
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; solid.push(dress(new THREE.OctahedronGeometry(0.016).scale(i % 2 ? 1.7 : 0.7, 0.5, i % 2 ? 0.7 : 1.7).rotateY(-a).translate(W.x + Math.cos(a) * 0.36, y + 0.056, W.z + Math.sin(a) * 0.36), 0xe5c069, 0.05, 0.6)); }
  // the bank's chips, at the croupier's hand
  for (let i = 0; i < 6; i++) solid.push(tube(0.028, 0.028, 0.05 + ((i * 7) % 4) * 0.012, -4.1 + i * 0.075, y + 0.04, -1.19, CHIP_COLOURS[[5, 10, 25, 50, 100, 500][i]], 0, 0.1, 12));
  // --- the blackjack table: half a disc, the dealer at its straight side
  const half = (r, top, bot, hex, gloss) => dress(new THREE.CylinderGeometry(r, r, top - bot, 40, 1, false, -Math.PI / 2, Math.PI).translate(B.x, (top + bot) / 2, B.z), hex, 0, gloss);
  solid.push(half(B.r, y - 0.01, y - 0.1, 0x2a170d, 0.1), dress(new THREE.TorusGeometry(B.r, rim / 2, 8, 36, Math.PI).rotateX(Math.PI / 2).translate(B.x, y, B.z), LEATHER, 0, 0.12), box(2 * B.r, 0.1, 0.06, B.x, y - 0.045, B.z - 0.03, 0x2a170d, 0, 0.1));
  solid.push(lathe([[0.42, 0], [0.42, 0.04], [0.2, 0.1], [0.17, 0.4], [0.24, 0.84]], B.x, 0, B.z + 0.42, 0x3a1f12, 0, 0.15, 24), lathe([[0.43, 0], [0.43, 0.035], [0.41, 0.045]], B.x, 0, B.z + 0.42, BRASS, 0, 0.5, 24));
  { // (the felt: the disc's half with the sheet's picture laid over it)
    const g = new THREE.CircleGeometry(B.r - 0.03, 40, -Math.PI, Math.PI), p = g.attributes.position, t = g.attributes.uv, [u0, v0, du, dv] = cellUv(SHEET.black);
    for (let i = 0; i < t.count; i++) t.setXY(i, u0 + du * Math.min(1, Math.max(0, 0.5 + p.getX(i) / (2 * B.r * 0.99))), v0 + dv * Math.min(1, Math.max(0, 1 + p.getY(i) / (B.r * 1.0))));
    print.push(dress(g, 0xffffff).rotateX(-Math.PI / 2).translate(B.x, y + 0.004, B.z));
  }
  solid.push(box(0.16, 0.12, 0.3, B.x + 0.82, y + 0.06, B.z + 0.17, 0x1a1a1e, 0, 0.3), box(0.11, 0.01, 0.16, B.x + 0.78, y + 0.09, B.z + 0.36, 0xf4efe4));
  solid.push(box(0.62, 0.02, 0.13, B.x, y + 0.012, B.z + 0.09, 0x1a1a1e, 0, 0.1));
  for (let i = 0; i < 8; i++) solid.push(dress(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10).rotateX(Math.PI / 2).translate(B.x - 0.26 + i * 0.074, y + 0.034, B.z + 0.09), Object.values(CHIP_COLOURS)[i % 6], 0, 0.1));
  // --- stools, machines
  for (const [x, z, yaw] of [[-2.9, 0.55, 0], [-4.1, 0.55, 0.15], [B.x - 0.95, B.z + 1.35, -0.6], [B.x + 0.95, B.z + 1.35, 0.6], ...(few ? [] : [[-1.65, -0.1, 1.45], [B.x, B.z + 1.72, 0]])]) solid.push(...stool(x, z, yaw + Math.PI));
  const place = (list, x, z, yaw, into) => { for (const g of list) into.push(g.rotateY(yaw).translate(x, 0, z)); };
  MACHINES.z.forEach((z, i) => { const [s, p] = machine(SHEET.art[i % 4], i === MACHINES.mine); place(s, MACHINES.x, z, -Math.PI / 2, solid); place(p, MACHINES.x, z, -Math.PI / 2, print); if (!few || i === MACHINES.mine) solid.push(...stool(MACHINES.x - 1.0, z, Math.PI / 2)); });
  for (const [i, z] of (few ? [2.6] : [2.2, 3.2, 4.2]).entries()) { const [s, p] = machine(SHEET.art[(i + 1) % 4], false); place(s, -7.95, z, Math.PI / 2, solid); place(p, -7.95, z, Math.PI / 2, print); }

  const k = few ? 0.5 : 1, maps = { sheet: sheet(SHEET.W * (few ? 0.75 : 1.5), SHEET.H * (few ? 0.75 : 1.5), drawSheet), carpet: sheet(512 * k, 512 * k, drawCarpet, { repeat: true }), wood: sheet(512 * k, 512 * k, drawWood, { repeat: true }) };
  const carpet = dress(tiled(w, d, 1.5).rotateX(-Math.PI / 2), 0xffffff);
  const add = (list, material, name) => { const m = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), material); for (const g of list) g.dispose(); m.name = `Casino ${name}`; m.castShadow = m.receiveShadow = false; group.add(m); return m; };
  for (const g of solid) g.deleteAttribute('uv');
  add(solid, materials.solid(), 'room');
  add(print, materials.print(maps.sheet), 'print');
  add(wood, materials.print(maps.wood), 'walls');
  add([carpet], materials.print(maps.carpet), 'carpet');
  return { maps };
}

// --- The wheel and its ball --------------------------------------------------------------------------------------------------------------------------
const POCKET = 0.212, TRACK = 0.418;
/** { group, turn(angle), ball(r, angle) , pocket(n): its angle on the wheel } */
export function buildWheel(group, materials, few) {
  const n = WHEEL.length, R = 0.3, px = few ? 384 : 640;
  const map = sheet(px, px, (g, w) => {
    const c = w / 2, k = c / R;
    g.fillStyle = '#5a2f17'; g.fillRect(0, 0, w, w); g.translate(c, c);
    for (let i = 0; i < n; i++) {
      const a0 = ((i - 0.5) / n) * TAU - Math.PI / 2, a1 = ((i + 0.5) / n) * TAU - Math.PI / 2, col = { red: '#c01f28', black: '#141316', green: '#1f8052' }[colourOf(WHEEL[i])];
      for (const [r0, r1, dim] of [[0.247, 0.298, 1], [0.185, 0.247, 0.55]]) { g.globalAlpha = 1; g.fillStyle = col; g.beginPath(); g.arc(0, 0, r1 * k, a0, a1); g.arc(0, 0, r0 * k, a1, a0, true); g.fill(); if (dim < 1) { g.fillStyle = `rgba(0, 0, 0, ${1 - dim})`; g.fill(); } }
      g.save(); g.rotate((i / n) * TAU); g.fillStyle = '#fbf6ea'; g.font = `700 ${Math.round(0.031 * k)}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(WHEEL[i]), 0, -0.272 * k); g.restore();
      g.strokeStyle = '#e3c57c'; g.lineWidth = 0.0035 * k; g.beginPath(); g.moveTo(Math.cos(a0) * 0.185 * k, Math.sin(a0) * 0.185 * k); g.lineTo(Math.cos(a0) * 0.298 * k, Math.sin(a0) * 0.298 * k); g.stroke();
    }
    for (const r of [0.185, 0.247, 0.298]) { g.strokeStyle = '#d9b566'; g.lineWidth = 0.004 * k; g.beginPath(); g.arc(0, 0, r * k, 0, TAU); g.stroke(); }
    for (let i = 0; i < 8; i++) { g.save(); g.rotate((i / 8) * TAU); g.fillStyle = i % 2 ? '#7c4420' : '#8f5228'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 0.18 * k, -Math.PI / 8, Math.PI / 8); g.fill(); g.restore(); }
  });
  const flat = (g, glow = 0, gloss = 0.25) => { const p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, 0.5 + p.getX(i) / (2 * R), 0.5 - p.getZ(i) / (2 * R)); return dress(g, 0xffffff, glow, gloss); };
  const disc = flat(new THREE.LatheGeometry([[0.0, 0.095], [0.03, 0.09], [0.1, 0.06], [0.183, 0.03], [0.186, 0.012], [0.245, 0.014], [0.247, 0.03], [0.3, 0.036]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), few ? 74 : 111), 0.1);
  const rotor = new THREE.Group(), face = new THREE.Mesh(disc, materials.print(map, { side: THREE.DoubleSide }));
  const brass = [lathe([[0.034, 0.08], [0.03, 0.1], [0.012, 0.115], [0.014, 0.15], [0.022, 0.16], [0.012, 0.175], [0, 0.18]], 0, 0, 0, BRASS, 0.05, 0.9, 20)];
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; brass.push(dress(new THREE.CylinderGeometry(0.006, 0.006, 0.085, 6).rotateZ(Math.PI / 2).translate(0.045, 0.142, 0).rotateY(a), BRASS, 0.05, 0.9), dress(new THREE.SphereGeometry(0.011, 8, 6).translate(0.09, 0.142, 0).rotateY(a), BRASS, 0.05, 0.9)); }
  for (const g of brass) g.deleteAttribute('uv');
  const turret = new THREE.Mesh(mergeGeometries(brass), materials.solid());
  rotor.add(face, turret);
  rotor.position.set(ROULETTE.wheel.x, ROULETTE.top, ROULETTE.wheel.z);
  const white = dress(new THREE.SphereGeometry(0.0135, 14, 10), 0xfffdf4, 0.35, 1); white.deleteAttribute('uv');
  const ball = new THREE.Mesh(white, turret.material);
  ball.visible = false;
  group.add(rotor, ball);
  return {
    rotor, ball, map, POCKET, TRACK,
    pocket: (number) => (WHEEL.indexOf(number) / n) * TAU,
    /** The ball `r` m from the axis at the angle `a` of the room, `lift` m over the bowl there */
    setBall(r, a, lift = 0) {
      const y = r > 0.31 ? 0.035 + ((r - 0.31) / 0.108) * 0.035 : r > 0.25 ? 0.034 : 0.013;
      ball.position.set(ROULETTE.wheel.x + Math.sin(a) * r, ROULETTE.top + y + 0.0135 + lift, ROULETTE.wheel.z - Math.cos(a) * r);
    }
  };
}

// --- Chips -----------------------------------------------------------------------------------------------------------------------------------------------
export const CHIP_COLOURS = { 5: 0xb9322c, 10: 0x2f6fb0, 25: 0x2f8a56, 50: 0xc8791f, 100: 0x26242a, 500: 0x7a3f96 };
const MAX_CHIPS = 160, THICK = 0.009;
/** `francs` in chips, the large ones first (a short stack: at most eight) */
export function chipsFor(francs) {
  const out = [];
  for (const v of [500, 100, 50, 25, 10, 5]) while (francs >= v && out.length < 8) { out.push(v); francs -= v; }
  return out.length ? out : [5];
}
export function buildChips(group, materials) {
  const parts = [dress(new THREE.CylinderGeometry(0.036, 0.036, THICK, 20), 0xffffff)];
  for (let i = 0; i < 6; i++) parts.push(dress(new THREE.BoxGeometry(0.015, THICK * 1.03, 0.009).translate(0, 0, 0.0322).rotateY((i / 6) * TAU), 0xf6f0e2, 1));
  parts.push(dress(new THREE.CylinderGeometry(0.02, 0.02, THICK * 1.06, 16), 0xf0e8d8, 1));
  const g = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p.index ? p.toNonIndexed() : p; }));
  const mesh = new THREE.InstancedMesh(g, materials.chips(), MAX_CHIPS), M = new THREE.Matrix4(), c = new THREE.Color(), dye = new THREE.InstancedBufferAttribute(new Float32Array(MAX_CHIPS * 3), 3);
  g.setAttribute('dye', dye);
  mesh.name = 'Casino chips'; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false;
  mesh.count = 0;
  group.add(mesh);
  return {
    mesh,
    /** stacks: [{ x, y, z, francs }] */
    show(stacks) {
      let k = 0;
      for (const s of stacks) for (const [i, v] of chipsFor(s.francs).entries()) {
        if (k >= MAX_CHIPS) break;
        M.makeRotationY(i * 0.7 + s.x * 9).setPosition(s.x, s.y + (i + 0.5) * THICK, s.z);
        c.set(CHIP_COLOURS[v]);
        mesh.setMatrixAt(k, M); dye.setXYZ(k++, c.r, c.g, c.b);
      }
      mesh.count = k;
      mesh.visible = k > 0;
      mesh.instanceMatrix.needsUpdate = true; dye.needsUpdate = true;
    }
  };
}

// --- Cards ------------------------------------------------------------------------------------------------------------------------------------------------
export const CARD = { w: 0.115, h: 0.165 };
const MAX_CARDS = 32;
export function buildCards(group, materials, few) {
  const cw = few ? 72 : 112, ch = Math.round((cw * CARD.h) / CARD.w);
  const map = sheet(cw * 13, ch * 5, (g) => {
    const page = (x, y, back) => { g.save(); g.translate(x, y); g.beginPath(); g.roundRect(1, 1, cw - 2, ch - 2, cw * 0.09); g.fillStyle = back ? '#7d2f26' : '#fdfbf5'; g.fill(); g.strokeStyle = back ? '#f3e6cf' : '#c9c2b4'; g.lineWidth = 1.5; g.stroke(); };
    for (let c = 0; c < 52; c++) {
      const s = suitOf(c), r = rankOf(c), colour = s % 2 ? '#c4161f' : '#17161a';
      page(r * cw, s * ch);
      g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'middle';
      const corner = () => { g.font = `800 ${cw * 0.34}px ${SANS}`; g.fillText(RANKS[r], cw * 0.24, ch * 0.15); g.font = `${cw * 0.3}px serif`; g.fillText(SUITS[s], cw * 0.24, ch * 0.34); };
      corner(); g.save(); g.translate(cw, ch); g.rotate(Math.PI); corner(); g.restore();
      g.font = `${cw * 0.62}px serif`; g.fillText(SUITS[s], cw * 0.55, ch * 0.54);
      g.restore();
    }
    page(0, 4 * ch, true); star(g, cw / 2, ch / 2, cw * 0.34, '#f3e6cf'); g.restore();
  });
  const face = (back) => { const p = new THREE.PlaneGeometry(CARD.w, CARD.h).rotateX(-Math.PI / 2); if (back) p.rotateZ(Math.PI); p.setAttribute('back', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count).fill(back), 1)); return p; };
  const g = mergeGeometries([face(0), face(1)]), cell = new THREE.InstancedBufferAttribute(new Float32Array(MAX_CARDS * 2), 2);
  g.setAttribute('cell', cell);
  const mesh = new THREE.InstancedMesh(g, materials.cards(map, 13, 5), MAX_CARDS), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  mesh.name = 'Casino cards'; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; mesh.count = 0; mesh.visible = false;
  group.add(mesh);
  return {
    mesh, map,
    /** cards: [{ card, x, y, z, yaw, flip (0 open .. 1 face down) }] */
    show(cards) {
      const n = Math.min(MAX_CARDS, cards.length);
      for (let i = 0; i < n; i++) {
        const c = cards[i];
        cell.setXY(i, rankOf(c.card), suitOf(c.card));
        mesh.setMatrixAt(i, M.compose(v.set(c.x, c.y + Math.sin(c.flip * Math.PI) * CARD.w * 0.5, c.z), q.setFromEuler(e.set(0, c.yaw || 0, c.flip * Math.PI, 'YXZ')), one));
      }
      mesh.count = n; mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true; cell.needsUpdate = true;
    }
  };
}

// --- The reels of the player's machine ------------------------------------------------------------------------------------------------------------------------
export function buildReels(group, materials, few) {
  const n = REEL.length, { r, w, y, gap } = MACHINES.reel, px = few ? 64 : 112;
  const map = sheet(px, px * n, (g, cw, chh) => {
    g.fillStyle = '#ead9b4'; g.fillRect(0, 0, cw, chh);
    for (let i = 0; i < n; i++) { const cy = chh - (i + 0.5) * px; g.fillStyle = 'rgba(120, 90, 40, 0.28)'; g.fillRect(0, cy - px / 2, cw, 1); drawSymbol(g, REEL[i], cw / 2, cy, px * 0.84); }
  });
  const seg = n * 3, pos = [], uvs = [], idx = [];
  for (let j = 0; j <= seg; j++) { const a = (j / seg) * TAU; for (const s of [0, 1]) { pos.push((s - 0.5) * w, Math.sin(a) * r, Math.cos(a) * r); uvs.push(s, j / seg); } }
  for (let j = 0; j < seg; j++) { const a = j * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const strip = new THREE.BufferGeometry();
  strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); strip.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); strip.setIndex(idx); strip.computeVertexNormals();
  const geometry = dress(strip, 0xffffff, 0.55, 0), material = materials.print(map), drum = new THREE.Group();
  const reels = [-1, 0, 1].map((k) => { const m = new THREE.Mesh(geometry, material); m.position.set(k * gap, y, 0.285 - r); drum.add(m); return m; });
  drum.position.set(MACHINES.x, 0, MACHINES.z[MACHINES.mine]); drum.rotation.y = -Math.PI / 2;
  group.add(drum);
  return { reels, map, angleOf: (stop) => ((stop + 0.5) / n) * TAU };
}
