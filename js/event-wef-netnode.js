import * as THREE from 'three/webgpu';
import { float, fract, smoothstep, texture, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nightGlow } from './building-kit.js';
import { PAINT, barTable, flag, heater, truss } from './event-kit.js';
import { guests, shell } from './event-wef-houses.js';
import { N, TILE, paint } from './kraftwerk-signal.js';
import { NETNODE_BLUE, NETNODE_LETTERS } from './netnode-logo-data.js';
import { KRAFTWERK_FLAG, NETNODE_FLAG, SPONSOR_FONT as FONT, drawLogo } from './sponsor-boards.js';

// js/event-wef-netnode.js
// The houses of NETNODE and of Kraftwerk AI at the WEF, each in a place of its own. NETNODE: a tower for a week on the
// free wedge of slope beside the Hilton, across from the Congress Centre, the lettering of netnode.ch on its roof, solid
// and lit, as wide as the house. Kraftwerk AI: an annexe at the Platz end of the Kirchner Museum, to the museum's four
// cubes a fifth, with the K as a wall of lamps on all its sides, that thinks, works and ticks things off
// (js/kraftwerk-signal.js); the footpath to the Kurpark goes through under it. Not jokes like their neighbours: the
// user's own company, by request (December 2026). What the posters say is taken from netnode.ch and from the page of
// Kraftwerk AI.

const { ALU, WHITE, WOOD } = PAINT, SAND_HEX = 0xe9e4da, INK = '#1b1a18', SAND = '#f5f3ef', AMBER = '#ffab2e', AUB = '#221c2b', BLUE = '#0284c7';
export const NETNODE = { x: 78.9, z: -650.9, yaw: 0.04, w: 24.6, d: 7.2, h: 17.4 };
/** The annexe: its origin is the front corner of the museum's low hall, +x along the Promenade towards Platz, +z out to the street */
export const KRAFTWERK_AI = { x: -246, z: -489.9, yaw: -2.629, w: 20.6, d: 12, low: 4.3, cube: { x: 9.7, s: 11.4 }, way: [7.6, 11.9] };

/** Lines of text one under the other: [text, size, weight, colour, space before], sizes in shares of the height */
const lines = (key, ppm, bg, rows, extra = null) => ({ key: `nn-${key}`, ppm, draw(g, W, H) {
  g.fillStyle = bg; g.fillRect(0, 0, W, H); extra?.(g, W, H);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let y = 0;
  for (const [text, size, weight, colour, before = 0.35] of rows) { y += size * (1 + before); g.font = `${weight} ${H * size}px ${FONT}`; g.fillStyle = colour; g.fillText(text, W * 0.06, H * y, W * 0.88); }
} });
const CLAIM = lines('claim', 56, '#ffffff', [['KI, digitale Produkte', 0.125, 700, INK, 0.8], ['und Websites,', 0.125, 700, INK, 0.12], ['die dein Team', 0.125, 700, INK, 0.12], ['handlungsfähig', 0.155, 700, BLUE, 0.12], ['machen.', 0.125, 700, INK, 0.12], ['Für KMU, Kulturorganisationen, Verbände und NGOs.', 0.042, 500, '#66625b', 1.7], ['netnode.ch', 0.08, 700, BLUE, 0.6]]);
const FACTS = lines('facts', 56, BLUE, [['800+', 0.2, 700, '#ffffff', 0.35], ['Projekte realisiert', 0.07, 500, '#ffffff', 0.35], ['Seit 2003', 0.13, 700, '#ffffff', 0.75], ['inhabergeführt', 0.07, 500, '#ffffff', 0.45], ['und unabhängig', 0.07, 500, '#ffffff', 0.2], ['Luzern und Zürich', 0.07, 700, '#ffffff', 1.1]]);
const offer = (key, a, b) => lines(key, 84, '#ffffff', [[a, 0.17, 700, BLUE, 0.7], [b, 0.17, 700, INK, 0.12]], (g, W, H) => { g.fillStyle = BLUE; g.fillRect(0, 0, W, H * 0.03); drawLogo(g, W, H, { across: 0.4, y: 0.88, colour: BLUE }); });
const OFFERS = [offer('ki', 'KI', 'Lösungen.'), offer('schulung', 'KI', 'Schulungen.'), offer('web', 'Web &', 'Platform.')];
/** The band over the annexe's front: the name, what it says, whom it is for */
const KRAFTWERK = { key: 'nn-kraftwerk', ppm: 58, draw(g, W, H) {
  g.fillStyle = AUB; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'left';
  g.font = `700 ${H * 0.66}px ${FONT}`; g.fillStyle = AMBER; g.fillText('Kraftwerk AI', W * 0.02, H * 0.53, W * 0.36);
  g.font = `700 ${H * 0.36}px ${FONT}`; g.fillStyle = '#ffffff'; g.fillText('Menschen und Agents. Ein Arbeitsplatz.', W * 0.42, H * 0.36, W * 0.56);
  g.font = `500 ${H * 0.24}px ${FONT}`; g.fillStyle = '#cfc7d6'; g.fillText('KI-Plattform für Schweizer KMU', W * 0.42, H * 0.73, W * 0.56);
} };
const product = (key, name, a, b, price, per) => lines(key, 84, SAND, [['Kraftwerk', 0.085, 500, '#66625b', 0.8], [name, 0.13, 700, INK, 0.12], [a, 0.078, 500, INK, 0.9], [b, 0.078, 500, INK, 0.25], [price, 0.13, 700, INK, 0.9], [per, 0.065, 500, '#66625b', 0.35]], (g, W, H) => { g.fillStyle = AMBER; g.fillRect(0, 0, W, H * 0.03); });
const PRODUCTS = [
  product('chat', 'Chat', 'KI-Chat fürs ganze Team,', 'mit souveränen Modellen.', 'CHF 20', 'pro Person und Monat'),
  product('workspace', 'Workspace', 'Dein Team und Agents', 'arbeiten zusammen.', 'CHF 250', 'im Monat'),
  product('spaces', 'Knowledge Spaces', 'Das Wissen deiner Firma,', 'mit Quelle.', 'Neu', 'Preis auf Anfrage')
];
const TALK = lines('talk', 90, AMBER, [['Erstgespräch', 0.3, 700, INK, 0.35], ['30 Minuten, kostenlos', 0.19, 500, INK, 0.45]]);
const CALL = lines('call', 90, BLUE, [['Erstgespräch', 0.3, 700, '#ffffff', 0.35], ['vereinbaren', 0.24, 500, '#ffffff', 0.35]]);
/** The logo running up a wall */
const SIDE = { key: 'nn-side', ppm: 40, draw(g, W, H) { g.fillStyle = BLUE; g.fillRect(0, 0, W, H); g.translate(W / 2, H / 2); g.rotate(-Math.PI / 2); g.translate(-H / 2, -W / 2); drawLogo(g, H, W, { across: 0.88 }); } };
const BOOK = lines('book', 120, SAND, [['Das Buch «Agentische KI', 0.24, 700, INK, 0.3], ['im Unternehmen»', 0.24, 700, INK, 0.1], ['erscheint im Januar 2027', 0.18, 500, '#66625b', 0.35]]);
/** The lettering as solid letters, `width` m wide, standing on y with its middle at x */
function letters(f, width, x, y, z, { deep = 0.5, glow = 1.2 } = {}) {
  const s = width / 145.25, foot = 27.13;
  for (const rings of NETNODE_LETTERS) {
    const path = (r, P) => { const p = new P(); for (let i = 0; i < r.length; i += 2) p[i ? 'lineTo' : 'moveTo']((r[i] - 72.625) * s, (foot - r[i + 1]) * s); p.closePath(); return p; };
    const shape = path(rings[0], THREE.Shape);
    for (const hole of rings.slice(1)) shape.holes.push(path(hole, THREE.Path));
    f.put(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false }), NETNODE_BLUE, x, y, z, { glow });
  }
}

/** A wall of 16 × 16 lamps: its picture is a texture of as many dots, painted anew 20 times a second while somebody is near */
function lamps(set, walls) {
  const data = paint(0, new Uint8Array(N * N * 4)), map = new THREE.DataTexture(data, N, N);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = map.minFilter = THREE.NearestFilter; map.needsUpdate = true;
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.45 }), at = fract(uv().mul(N)).sub(0.5).abs(), soft = float(0.03);
  const lamp = float(1).sub(smoothstep(float(0.33).sub(soft), float(0.33).add(soft), at.x.max(at.y))), t = texture(map, uv());
  material.colorNode = vec3(0.016, 0.012, 0.024).mix(t.rgb, lamp);
  material.emissiveNode = t.rgb.mul(lamp).mul(t.a.mul(1.5).add(nightGlow().mul(0.25)));
  const geometry = mergeGeometries(walls.map(({ f, s, x, y, z, yaw = 0 }) => { const [wx, wz] = f.world(x, z); return new THREE.PlaneGeometry(s, s).rotateY(f.yaw + yaw).translate(wx, f.y + y, wz); }));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material), { x: mx, z: mz } = geometry.boundingSphere.center;
  mesh.name = 'Kraftwerk signal'; set.group.add(mesh);
  let time = 0, next = 0;
  set.updates.push((dt, { camera }) => {
    time += dt;
    if ((next -= dt) > 0 || (camera && Math.hypot(camera.x - mx, camera.z - mz) > 900)) return;
    next = 0.05; paint(time, data); map.needsUpdate = true;
  });
  set.disposals.push(() => { map.dispose(); material.dispose(); geometry.dispose(); });
}

export function netnodeHouse(set, on) {
  const { w, d, h } = NETNODE, f = set.at(NETNODE.x, NETNODE.z, NETNODE.yaw, set.ground(NETNODE.x, NETNODE.z + 1.5)), L = -w / 2, first = 4.1, split = L + 15;
  if (!on) { shell(f, w, h, { deep: d }); return; }
  // the body, dug into the slope; the ground floor set back under the upper ones
  f.box(w - 0.5, h - first, d - 0.3, 0, first, -d / 2 - 0.1, 0xf3f1ec).box(w - 0.8, first + 3, d - 1.2, 0, -3, -d / 2 - 0.4, 0xe9e4da).box(w + 0.6, 0.4, 2.6, 0, -0.32, 0.35, 0x8f8a83);
  f.box(w + 0.2, 0.42, d + 0.5, 0, first - 0.3, -d / 2 + 0.1, 0x14304a).box(w + 0.2, 0.34, d + 0.5, 0, h, -d / 2 + 0.1, 0x14304a);
  f.solid(w, h + 3, d, 0, -d / 2, { y: -3 });
  // ground floor: what it does in the windows, the door in its blue, larch round it
  [-9.9, -6.1, -2.3].forEach((x, i) => f.box(3.5, 3.5, 0.1, x, 0.12, -0.92, 0x17151a).sign(3.2, 3.2, x, 1.87, -0.85, OFFERS[i], { glow: 0.95 }));
  door(f, 2.2, -0.9, NETNODE_BLUE); larch(f, 4.35, 24, -0.94); f.sign(5.6, 1.5, 8.1, 2.25, -0.72, CALL, { glow: 0.95 });
  f.box(w - 1, 0.06, 0.06, 0, first - 0.36, 0.02, 0xd9efff, { glow: 1.6 });
  // above: what it says on white, the figures on blue; the logo up both sides
  const upper = h - first - 0.12, mid = first + 0.12 + upper / 2;
  f.box(15, upper, 0.16, L + 7.5, first + 0.12, 0.02, 0xffffff).sign(14.7, upper - 0.3, L + 7.5, mid, 0.115, CLAIM, { glow: 0.8 });
  f.box(w - 15, upper, 0.36, split + (w - 15) / 2, first + 0.12, 0.02, NETNODE_BLUE).sign(w - 15.4, upper - 0.3, split + (w - 15) / 2, mid, 0.215, FACTS, { glow: 0.9 });
  for (const s of [-1, 1]) f.box(0.2, upper, d - 0.1, s * (w / 2 - 0.05), first + 0.12, -d / 2, NETNODE_BLUE).sign(d - 0.4, upper - 0.3, s * (w / 2 + 0.07), mid, -d / 2, SIDE, { yaw: s * Math.PI / 2, glow: 1.05 });
  // the roof: a frame of trusses, the lettering on it
  const deck = h + 0.34, high = deck + 0.75, tall = (27.13 - 4.85) * 23.6 / 145.25;
  for (const y of [deck + 0.5, high + tall * 0.55]) truss(f, [L + 0.5, y, -1.5], [-L - 0.5, y, -1.5]);
  for (let i = 0; i <= 6; i++) { const x = L + 0.8 + i * (w - 1.6) / 6; f.rod([x, deck, -1.4], [x, high + tall * 0.9, -1.4], 0.05, ALU).rod([x, high + tall * 0.8, -1.4], [x, deck, -d + 0.8], 0.04, ALU); }
  f.box(w - 0.6, 0.12, 0.6, 0, high - 0.13, -0.9, 0x2a2d31); letters(f, 23.6, 0, high, -1.15);
  // before it: flags, tables, warmth, people who want in
  for (const [x, z] of [[-13.4, 1.4], [-13.4, 3], [12.9, 2.2], [12.9, 3.8]]) flag(f.at(x, z), NETNODE_FLAG, { pole: 7, w: 1.15, h: 4, banner: true });
  for (const x of [6.6, 9.4]) barTable(f.at(x, 1.9), { n: 3, kind: 'delegate', cloth: NETNODE_BLUE });
  heater(f.at(8, 1.3)); guests(f, 1.2, 8, { side: -1 });
  f.person(3.5, 0.4, 0.3, { kind: 'delegate', pose: 'wave', keep: true });
}
function door(f, x, z, hex) {
  f.box(3.2, 3.6, 0.3, x, 0.08, z, hex, { glow: 0.5 }).box(2.5, 3.1, 0.1, x, 0.1, z + 0.16, 0x17151a).box(2.2, 2.9, 0.06, x, 0.14, z + 0.22, 0xffe2b5, { glow: 0.9 }).box(0.06, 2.9, 0.08, x, 0.14, z + 0.26, 0x17151a);
}
/** Upright laths of larch, `n` of them from x on */
function larch(f, x, n, z) { for (let i = 0; i < n; i++) f.box(0.16, 3.55, 0.14, x + i * 0.33, 0.1, z + (i % 3) * 0.05, i % 2 ? 0xc49a64 : 0xb58a55, { glow: 0.15 }); }

export function kraftwerkHouse(set, on) {
  const { w, d, low, cube, way } = KRAFTWERK_AI, o = set.at(KRAFTWERK_AI.x, KRAFTWERK_AI.z, KRAFTWERK_AI.yaw), f = set.at(o.x, o.z, o.yaw, Math.max(...[2, 10, 18].map((x) => set.ground(...o.world(x, 0.5)))));
  if (!on) { shell(set.at(...o.world(w / 2, 0), o.yaw, f.y), w - 1, low, { deep: d }); return; }
  const back = -d / 2 + 0.3, dark = 0x2b2435;
  // the low part, as high as the museum's hall, in two halves with the footpath between them
  for (const [a, b] of [[0.15, way[0]], [way[1], w]]) {
    f.box(b - a, low + 2, d - 0.6, (a + b) / 2, -2, back - 0.3, SAND_HEX).box(b - a + 0.1, 0.35, d + 0.2, (a + b) / 2, -0.33, back, 0x8f8a83);
    f.solid(b - a, low + 2, d, (a + b) / 2, back, { y: -2 });
  }
  f.box(w + 0.2, 0.4, d + 0.7, w / 2 + 0.1, low - 0.1, back + 0.15, TILE);
  // the way through under the cube: dark, ribs of light
  const mid = (way[0] + way[1]) / 2, wide = way[1] - way[0];
  f.carpet(wide - 0.2, d + 1.4, 0x5a5348, { at: [mid, back], step: 1.2 });
  for (const x of way) f.box(0.12, low, d, x, -0.1, back, dark);
  for (let i = 0; i < 6; i++) { const z = 0.1 - i * (d - 0.8) / 5; f.box(wide, 0.07, 0.09, mid, low - 0.24, z, 0xffab2e, { glow: 2 }); for (const s of [-1, 1]) f.box(0.07, low - 0.2, 0.09, mid + s * (wide / 2 - 0.1), 0, z, 0xffab2e, { glow: 2 }); }
  // the front: the door, the three products, the talk that costs nothing
  door(f, 2, 0.32, 0xffab2e); PRODUCTS.forEach((art, i) => { const x = [5.6, 14, 17.9][i]; f.box(3.5, 3.5, 0.14, x, 0.12, 0.3, 0x17151a).sign(3.2, 3.2, x, 1.87, 0.4, art, { glow: 0.95 }); });
  f.box(w, 1.72, 0.3, w / 2 + 0.05, low + 0.05, 0.62, TILE).sign(14.8, 1.6, 7.6, low + 0.91, 0.785, KRAFTWERK, { glow: 1.1 });
  f.sign(5, 1.35, w + 0.13, 2.4, -4, TALK, { yaw: Math.PI / 2, glow: 0.95 });
  // the fifth cube: glass in the dark of the K's tile, its panels a metre wide as the museum's are, the K on every side
  const { x, s } = cube, foot = low + 0.3, z = -s / 2 + 0.45, tall = s + 0.5, m = foot + tall / 2;
  f.box(s, tall, s, x, foot, z, TILE).box(s + 0.12, 0.22, s + 0.12, x, foot + tall, z, 0x4a4156).solid(s, tall, s, x, z, { y: foot });
  for (let i = 0; i <= 11; i++) { const k = -s / 2 + i * s / 11; for (const q of [-1, 1]) f.box(0.05, tall, 0.05, x + k, foot, z + q * (s / 2 + 0.02), dark).box(0.05, tall, 0.05, x + q * (s / 2 + 0.02), foot, z + k, dark); }
  lamps(set, [0, 1, 2, 3].map((i) => { const yaw = i * Math.PI / 2, r = s / 2 + 0.09; return { f, s: 10.2, x: x + Math.sin(yaw) * r, y: m, z: z + Math.cos(yaw) * r, yaw }; }));
  // before it: flags, tables, the book, people who want in
  for (const [q, r] of [[-0.9, 2.6], [-0.9, 4.2], [21.6, 1.6], [21.6, 3.2]]) flag(f.at(q, r), KRAFTWERK_FLAG, { pole: 7, w: 1.15, h: 4, banner: true });
  for (const q of [14.4, 17.2]) barTable(f.at(q, 2.7), { n: 3, kind: 'delegate', cloth: 0xffab2e });
  heater(f.at(15.8, 2)); guests(f, 3.4, 6);
  f.person(0.3, 1.2, 0.3, { kind: 'delegate', pose: 'wave', keep: true });
  const b = f.at(12.9, 4.3); // the table with the book, a sign on it
  b.box(1.7, 0.95, 0.7, 0, 0, 0, WOOD).box(1.8, 0.05, 0.8, 0, 0.95, 0, WHITE).solid(1.8, 1, 0.8, 0, 0); for (let i = 0; i < 4; i++) b.box(0.24, 0.05 * (i + 1), 0.32, -0.6 + i * 0.33, 1, 0.1, i % 2 ? 0xffab2e : TILE);
  b.sign(1.6, 0.62, 0, 0.55, 0.365, BOOK, { glow: 0.8 });
}
