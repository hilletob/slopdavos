import * as THREE from 'three/webgpu';
import { wayPoint } from './missions-data-tourdesuisse.js';
import { craftBeerStand } from './event-craft-beer.js';
import { EventSet, PAINT, barTable, barriers, beerTable, container, flag, pagoda, screen, standing, walk } from './event-kit.js';
import { KRAFTWERK_BOARD, KRAFTWERK_FLAG, KRAFTWERK_LONG, NETNODE_BOARD, NETNODE_FLAG, NETNODE_LONG, withSponsors } from './sponsor-boards.js';

// js/event-tour.js
// The Tour de Suisse arrives in Davos (js/event-world.js puts it up on its day in June): the finish on the Talstrasse beside
// the athletics track, after the pictures of the stages of June 2016 there (the green boards with the crowd leaning over them,
// the yellow and green distance boards, the arch, the row of pagodas on the red track, the podium with the town's name) and, for
// what those do not show, of other finishes of the race (the red gantry with its clock, the cabin of two containers, the folding
// podium lorry, the coaches, the caravan). Up the Flüela road the fans stand in the bends, a devil with his trident among them.
// Where exactly the line lay is written nowhere: beside the track it fits the pictures. Sponsors and teams are made up, but for
// NETNODE and Kraftwerk AI (js/sponsor-boards.js), who advertise at every sporting event.
// The race itself is js/missions-tourdesuisse.js: it rides under the gantry, so nothing stands on the roadway.

/** The finish line on the Talstrasse's middle and the way the riders come through (+z of the frame: on towards Dorf, +x: the track) */
export const FINISH = { x: -210, z: -149.15, yaw: 2.379 };
export const ROAD_HALF = 3.25;
const GREEN = '#1f6b45', YELLOW = '#f5dc1e', RED = '#c3202b', MAROON = '#7a1f2b', WHITE = '#f4f5f3';
const H = 'Helvetica, Arial, sans-serif';

// --- What is drawn ------------------------------------------------------------------------------------------------------------
const marmot = (g, x, y, s, hex) => { g.fillStyle = hex; g.beginPath(); g.ellipse(x, y + s * 0.12, s * 0.3, s * 0.38, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x, y - s * 0.26, s * 0.2, 0, 7); g.fill(); for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * s * 0.15, y - s * 0.42, s * 0.07, 0, 7); g.fill(); } };
const murmeli = { key: 'board-murmeli', ppm: 60, draw(g, w, h) { g.fillStyle = GREEN; g.fillRect(0, 0, w, h); marmot(g, w * 0.13, h * 0.5, h * 0.8, '#fff'); g.fillStyle = '#fff'; g.font = `800 ${h * 0.44}px ${H}`; g.fillText('murmeli', w * 0.58, h * 0.44); g.font = `600 ${h * 0.17}px ${H}`; g.fillText('Versicherung mit Winterschlaf', w * 0.58, h * 0.78); } };
const watt = { key: 'board-watt', ppm: 60, draw(g, w, h) { g.fillStyle = WHITE; g.fillRect(0, 0, w, h); g.strokeStyle = '#29a9d8'; g.lineWidth = h * 0.1; g.beginPath(); g.arc(w * 0.14, h * 0.5, h * 0.26, 0.6, 5.4); g.stroke(); g.fillStyle = '#1b5fa8'; g.font = `800 ${h * 0.42}px ${H}`; g.fillText('watt ebbes', w * 0.6, h * 0.52); } };
const kaes = { key: 'board-kaes', ppm: 60, draw(g, w, h) { g.fillStyle = RED; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23a'; g.beginPath(); g.moveTo(w * 0.05, h * 0.75); g.lineTo(w * 0.25, h * 0.25); g.lineTo(w * 0.25, h * 0.75); g.fill(); g.fillStyle = '#fff'; g.font = `900 ${h * 0.42}px ${H}`; g.fillText('LOCH & RINDE', w * 0.63, h * 0.52, w * 0.68); } };
const distance = (m) => ({ key: `dist-${m}`, ppm: 90, draw(g, w, h) { g.fillStyle = GREEN; g.fillRect(0, 0, w, h * 0.46); g.fillStyle = YELLOW; g.fillRect(0, h * 0.46, w, h * 0.54); marmot(g, w * 0.17, h * 0.24, h * 0.34, '#fff'); g.fillStyle = '#fff'; g.font = `800 ${h * 0.2}px ${H}`; g.fillText('murmeli', w * 0.6, h * 0.24); g.fillStyle = '#111'; g.font = `900 ${h * 0.44}px ${H}`; g.fillText(String(m), w / 2, h * 0.75); } });
const cross = (g, x, y, s) => { g.fillStyle = '#fff'; g.fillRect(x - s * 0.1, y - s * 0.32, s * 0.2, s * 0.64); g.fillRect(x - s * 0.32, y - s * 0.1, s * 0.64, s * 0.2); };
const swiss = { key: 'swiss', ppm: 60, draw(g, w, h) { g.fillStyle = '#d8232a'; g.fillRect(0, 0, w, h); cross(g, w / 2, h / 2, Math.min(w, h)); } };
const beam = { key: 'beam', ppm: 90, draw(g, w, h) {
  g.fillStyle = WHITE; g.fillRect(0, 0, w, h); g.fillStyle = MAROON; g.fillRect(0, h * 0.62, w, h * 0.38);
  g.fillStyle = MAROON; g.font = `900 ${h * 0.36}px ${H}`; g.fillText('ZIEL · ARRIVÉE · DAVOS', w / 2, h * 0.33, w * 0.62);
  g.fillStyle = '#fff'; g.font = `700 ${h * 0.21}px ${H}`; g.fillText('TOUR DE SUISSE', w / 2, h * 0.82); g.fillText('watt ebbes', w * 0.14, h * 0.82); g.fillText('murmeli', w * 0.86, h * 0.82);
  g.fillStyle = '#d8232a'; for (const x of [0.07, 0.93]) { g.fillRect(w * x - h * 0.22, h * 0.09, h * 0.44, h * 0.44); cross(g, w * x, h * 0.31, h * 0.44); }
} };
const leg = { key: 'leg', ppm: 60, draw(g, w, h) { g.fillStyle = MAROON; g.fillRect(0, 0, w, h); ['murmeli', 'watt ebbes', 'LOCH & RINDE', 'TICK TACK', 'Gipfeli-Express', 'Alpsprudel'].forEach((s, i) => { g.fillStyle = ['#1f6b45', '#f4f5f3', '#ffd23a', '#111', '#e98a2d', '#29a9d8'][i]; const y = h * (0.06 + i * 0.155); g.fillRect(w * 0.1, y, w * 0.8, h * 0.115); g.fillStyle = i === 1 || i === 2 ? '#111' : '#fff'; g.font = `800 ${h * 0.045}px ${H}`; g.fillText(s, w / 2, y + h * 0.06, w * 0.7); }); } };
const film = { key: 'film', ppm: 90, draw(g, w, h) {
  // the helicopter's picture: the Flüela road, the break and the field behind it
  g.fillStyle = '#4e7a3c'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b8f4b'; g.beginPath(); g.ellipse(w * 0.2, h * 0.25, w * 0.25, h * 0.2, 0.4, 0, 7); g.fill(); g.fillStyle = '#2f5530'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(w * ((i * 37) % 100) / 100, h * ((i * 61) % 45) / 100, h * 0.03, 0, 7); g.fill(); }
  g.strokeStyle = '#8d9196'; g.lineWidth = h * 0.16; g.beginPath(); g.moveTo(-10, h * 0.9); g.quadraticCurveTo(w * 0.5, h * 0.95, w * 0.62, h * 0.55); g.quadraticCurveTo(w * 0.72, h * 0.2, w * 1.05, h * 0.3); g.stroke();
  const dot = (x, y, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(w * x, h * y, h * 0.022, h * 0.03, 0.8, 0, 7); g.fill(); };
  ['#d8232a', '#f5dc1e', '#1b5fa8', '#e98a2d', '#fff'].forEach((c, i) => dot(0.7 + i * 0.03, 0.38 - i * 0.022, c)); for (let i = 0; i < 46; i++) dot(0.02 + i * 0.0085, 0.88 + ((i * 7) % 5) * 0.018, ['#1b5fa8', '#f5dc1e', '#29a9d8', '#333', '#7a4f8c', '#fff'][i % 6]);
  g.fillStyle = MAROON; g.fillRect(w * 0.03, h * 0.05, w * 0.4, h * 0.14); g.fillStyle = '#fff'; g.font = `800 ${h * 0.085}px ${H}`; g.fillText('AUSREISSER  +0:45', w * 0.23, h * 0.125);
} };
const road = (key, text, hex = '#f2f2ee', bg = null) => ({ key: `road-${key}`, ppm: 60, draw(g, w, h) { g.fillStyle = bg || '#55585c'; g.fillRect(0, 0, w, h); g.fillStyle = hex; const L = text.split('\n'); g.font = `900 ${h / L.length * 0.86}px "Arial Narrow", ${H}`; L.forEach((l, i) => g.fillText(l, w / 2, h * (i + 0.54) / L.length, w * 0.94)); } });

/** A picture on the asphalt, w × d, its middle at (x, z), lying on the road as it falls; to be read by who comes along +z */
function painted(f, w, d, x, z, art) {
  const cell = f.set.art(art, w, d), g = new THREE.PlaneGeometry(w, d, 2, 4), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const px = x - q.getX(i), pz = z + q.getY(i), [wx, wz] = f.world(px, pz); q.setXYZ(i, px, f.set.ground(wx, wz) - f.y + 0.05, pz); }
  g.computeVertexNormals(); g.userData.cell = cell;
  f.put(g, 0xffffff, 0, 0, 0, { bucket: 'sign', glow: 0 });
}

// --- Pieces of the finish --------------------------------------------------------------------------------------------------------
/** The unbroken row of advertising boards along a line of the world, its picture to the left of the way walked */
function boards(set, line, arts, { gap = null } = {}) {
  walk(line, 2.5, (x, z, yaw, k) => {
    if (gap?.(x, z)) return;
    const f = set.at(x, z, yaw + Math.PI / 2);
    f.box(2.48, 1.06, 0.05, 0, 0.02, -0.06, 0x35604a, { pitch: -0.1 }); f.sign(2.48, 1.04, 0, 0.55, 0.005, arts[Math.floor(k / 2) % arts.length], { pitch: -0.1, glow: 0.1 });
    f.rod([-1, 0.9, -0.14], [-1, 0, -0.6], 0.015, PAINT.ALU).rod([1, 0.9, -0.14], [1, 0, -0.6], 0.015, PAINT.ALU);
    f.solid(2.5, 1.1, 0.24, 0, -0.08);
  });
}
/** Those who stand behind the boards: rows from x0 outwards (side ±1), more of them the nearer the line */
function along(s, z0, z1, x0, side, rows, gap = () => false) {
  const set = s.set;
  for (let r = 0; r < rows; r++) for (let z = z0; z < z1; z += 0.72 + r * 0.34 + set.rand() * 0.3) {
    if (gap(z, r)) continue;
    const p = set.rand(), pose = r === 0 ? (p < 0.34 ? 'cheer' : p < 0.66 ? 'clap' : p < 0.86 ? 'wave' : 'stand') : p < 0.4 ? 'wave' : p < 0.7 ? 'cheer' : 'stand';
    s.person(side * (x0 + r * 0.72 + set.rand() * 0.16), z, -side * Math.PI / 2 + (set.rand() - 0.5) * 0.7, { pose, jump: pose === 'cheer' ? 0.1 : pose === 'clap' ? 0.03 : 0, beat: 7 + set.rand() * 3, accent: [0x1f8a50, 0x1f8a50, 0xf2f3f1, 0x3aa0d8][Math.floor(set.rand() * 4)] });
    // (the little flags of paper over the boards, the blue clapping sticks)
    if (r === 0 && set.rand() < 0.36) { const x = side * (x0 - 0.42), y = 1.15 + set.rand() * 0.5; s.rod([x, y - 0.35, z], [x - side * 0.16, y + 0.22, z], 0.008, 0xd8c9a3, { seg: 3 }); s.sign(0.34, 0.34, x - side * 0.17, y + 0.1, z + 0.17, swiss, { yaw: -side * Math.PI / 2, glow: 0, both: true }); }
  }
}
function gantry(f) {
  // a square girder clad in panels: legs a metre wide, the beam with the race's name, the clock hanging under it
  const a = 5.05, top = 5.5;
  for (const s of [-1, 1]) {
    f.box(1, top, 0.9, s * a, 0, 0, 0x7a1f2b); f.box(1.3, 0.3, 1.8, s * a, 0, 0, 0x34373b); f.solid(1.1, top, 1.2, s * a, 0);
    for (const q of [0, Math.PI]) f.sign(0.94, 4, s * a, 2.3, q ? -0.46 : 0.46, leg, { yaw: q, glow: 0.25 });
  }
  f.box(2 * a + 1, 1.25, 1, 0, top - 1.1, 0, 0xf0f1ef);
  for (const q of [0, Math.PI]) {
    f.sign(2 * a + 0.96, 1.2, 0, top - 0.48, q ? -0.51 : 0.51, beam, { yaw: q, glow: 0.4 });
    f.sign(2.2, 0.52, 0, top - 1.42, q ? -0.16 : 0.16, { key: 'clock', ppm: 90, draw(g, w, h) { g.fillStyle = '#0c0d0e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc62b'; g.font = `800 ${h * 0.72}px "Courier New", monospace`; g.fillText('3:12:47', w / 2, h * 0.55); } }, { yaw: q, glow: 2 });
  }
  f.box(2.3, 0.6, 0.28, 0, top - 1.72, 0, 0x121315);
  // on the beam, side by side, to be read by those who come and from behind the line
  f.box(10.2, 1.02, 0.12, 0, top + 0.17, 0, 0xe8e9e6);
  for (const q of [0, Math.PI]) [NETNODE_LONG, KRAFTWERK_LONG].forEach((art, i) => f.sign(4.96, 0.94, (i ? 2.53 : -2.53) * (q ? -1 : 1), top + 0.68, q ? -0.07 : 0.07, art, { yaw: q, glow: 0.5 }));
  // the line itself, the field with the sponsor before it
  painted(f, 2 * ROAD_HALF, 0.34, 0, 0, { key: 'line', ppm: 20, draw(g, w, h) { g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.fillRect(0, h * 0.42, w, h * 0.16); } });
}
/** The cabin of the speakers and the timekeepers: two containers one on the other, their windows to the road */
function cabin(f, on) {
  container(f, { l: 6, h: 2.5, w: 2.5, hex: 0x24272b, windows: 3, glow: 0.6 }); container(f, { l: 6, h: 2.5, w: 2.5, y: 2.55, hex: 0xe9ebea, solid: false });
  f.box(5.4, 1.35, 0.06, 0, 3.35, 1.27, 0x9fc0cc, { glow: 0.5 }); for (let i = 0; i <= 4; i++) f.box(0.07, 1.35, 0.1, -2.7 + i * 1.35, 3.35, 1.28, 0xf2f3f2);
  f.sign(5.9, 0.62, 0, 5.35, 1.29, { text: 'TICK TACK · ZEITMESSUNG', bg: '#15171a', fg: '#fff' }, { glow: 0.6 }); f.sign(5.9, 0.5, 0, 2.5, 1.33, { text: 'Schaufenster TV', sub: '', bg: RED, fg: '#fff' }, { glow: 0.5 });
  f.box(6.2, 0.08, 3.2, 0, 5.1, 0.2, 0xdfe2e1);
  f.solid(6, 2.6, 2.5, 0, 0, { y: 2.55 });
  if (on) for (let i = 0; i < 3; i++) f.person(-1.8 + i * 1.8, 0.7, 0, { pose: i === 1 ? 'wave' : 'stand', y: 2.72, keep: true });
}
/** The podium: a lorry that folds open into a stage, its front to +z */
function podium(f, on) {
  const w = 10.5, deck = 1.2, d = 5, a = w / 2, cloth = (pts, hex, glow = 0.15) => f.face(pts, hex, { glow });
  f.box(w, 0.14, d, 0, deck - 0.14, 0, 0xb3202c); f.box(w - 0.2, deck - 0.14, d - 0.2, 0, 0, 0, 0x2a2c30);
  f.sign(w, deck - 0.06, 0, (deck - 0.06) / 2, d / 2 + 0.03, { key: 'skirt', ppm: 90, draw(g, W, h) { g.fillStyle = '#d8d9d7'; g.fillRect(0, 0, W, h); g.fillStyle = '#c3202b'; for (let i = 0; i < 40; i++) for (let k = 0; k < 5; k++) if ((i * 7 + k * 5) % 3) g.fillRect(i * W / 40, k * h / 5, W / 40, h / 5); g.fillStyle = '#fff'; g.fillRect(W * 0.28, h * 0.14, W * 0.44, h * 0.72); g.fillStyle = '#c3202b'; g.font = `900 ${h * 0.44}px ${H}`; g.fillText('TOUR DE SUISSE', W / 2, h * 0.53, W * 0.4); } }, { glow: 0.2 });
  // the back wall, curved: white, the green screen in it, the town's name above
  for (let i = -3; i < 3; i++) { const x0 = i * 0.75, x1 = x0 + 0.75, q = (x) => -d / 2 + 0.35 + (x * x) * 0.09; cloth([[x0, deck, q(x0)], [x1, deck, q(x1)], [x1, deck + 3.5, q(x1)], [x0, deck + 3.5, q(x0)]], 0xf1f2f0, 0.3); }
  f.sign(3.9, 2.2, 0, deck + 1.35, -d / 2 + 0.72, { key: 'led', ppm: 70, draw(g, W, h) { g.fillStyle = '#17a049'; g.fillRect(0, 0, W, h); g.fillStyle = '#fff'; g.font = `800 ${h * 0.12}px ${H}`; for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) g.fillText('murmeli', W * (0.2 + i * 0.32 + (k % 2) * 0.08), h * (0.1 + k * 0.2)); } }, { glow: 1.6 });
  f.sign(4.2, 0.6, 0, deck + 3.1, -d / 2 + 0.95, { text: 'DAVOS', bg: '#f4f5f3', fg: '#111', weight: 800 }, { glow: 0.6 });
  // the wings in red waves, the sponsors on them
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const x0 = s * (2.35 + i * 0.75), x1 = s * (2.35 + (i + 1) * 0.75), z = (k) => -d / 2 + 0.75 + k * 0.42; cloth([[x0, deck, z(i)], [x1, deck, z(i + 1)], [x1, deck + 3 - i * 0.28, z(i + 1)], [x0, deck + 3.2 - i * 0.28, z(i)]], i % 2 ? 0x8f1b26 : 0xb3202c, 0.2); }
    f.sign(1.7, 0.55, s * 3.7, deck + 1.9, -d / 2 + 1.72, s < 0 ? murmeli : watt, { yaw: -s * 0.51, glow: 0.4 }); f.sign(1.7, 0.55, s * 3.7, deck + 1.2, -d / 2 + 1.72, s < 0 ? kaes : murmeli, { yaw: -s * 0.51, glow: 0.4 });
  }
  // the roof: the lorry's side folded up
  for (let i = 0; i < 6; i++) { const z = (k) => -d / 2 - 0.2 + k * 1.05, y = (k) => deck + 3.75 + Math.sin(k / 6 * 1.7) * 1.05; cloth([[-a - 0.2, y(i), z(i)], [a + 0.2, y(i), z(i)], [a + 0.2, y(i + 1), z(i + 1)], [-a - 0.2, y(i + 1), z(i + 1)]], 0xd9dbd9, 0.2); }
  f.sign(6.5, 0.8, 0, deck + 4.55, d / 2 + 1.5, { text: 'murmeli', sub: '', bg: '#17803f', fg: '#fff' }, { glow: 0.7, pitch: -0.1 });
  for (const s of [-1, 1]) f.rod([s * a, deck, -d / 2 + 0.3], [s * a, deck + 3.9, -d / 2 + 0.3], 0.06, 0x8b9196).rod([s * a, deck, 0.4], [s * a, deck + 4.6, d / 2 + 0.4], 0.05, 0x8b9196);
  // the three steps, the trophy, the carpet
  f.carpet(w, 4, 0xb3202c, { at: [0, d / 2 + 2] });
  for (const [x, h, n] of [[0, 0.55, '1'], [1.25, 0.36, '2'], [-1.25, 0.24, '3']]) { f.box(1.2, h, 1, x, deck, -0.5, 0xf3f4f2); f.sign(0.3, 0.22, x, deck + h * 0.5, 0.01, { text: n, bg: '#f3f4f2', fg: '#111' }, { glow: 0.2 }); }
  f.cyl(0.12, 0.2, 0.7, 2.6, deck, 0.2, 0xc9ced2, { seg: 16 }).cyl(0.17, 0.17, 0.1, 2.6, deck, 0.2, 0xb3202c, { seg: 16 });
  for (let i = 0; i < 4; i++) f.box(1.1, 0.26, 0.32, -a - 0.7, i * 0.3, d / 2 - 1.4 - i * 0.32, 0x565b60);
  f.solid(w, deck, d, 0, 0); f.solid(w, 3.6, 0.3, 0, -d / 2 + 0.3, { y: deck });
  if (!on) return;
  const ceremony = [15, 18.5];
  for (const [x, y, jacket, pose] of [[0, 0.55, 0xf5d21a, 'cheer'], [1.25, 0.36, 0x1b5fa8, 'wave'], [-1.25, 0.24, 0xe98a2d, 'clap']]) f.person(x, -0.5, 0, { pose, y: deck + y, jacket, pants: 0x15171a, keep: true, hours: ceremony, beat: 3, jump: pose === 'cheer' ? 0.04 : 0 });
  for (const s of [-1, 1]) f.person(s * 2.4, 0.5, -s * 0.5, { pose: 'clap', y: deck, jacket: 0xf4f5f3, pants: 0x1f8a50, keep: true, hours: ceremony });
  f.person(3.9, 1.6, -0.6, { pose: 'drink', y: deck, jacket: 0x1c2027, keep: true });
}

// --- Vehicles ---------------------------------------------------------------------------------------------------------------------
/** A body cut from its side view: points [z, y] (the front at +x of the frame), w wide */
function profile(pts, w, bevel = 0.12) {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: w - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -(w - 2 * bevel) / 2);
}
const wheelsOf = (f, xs, r, w, hub = 0xaab0b5) => { for (const x of xs) for (const s of [-1, 1]) { f.put(new THREE.CylinderGeometry(r, r, 0.3, 18).rotateX(Math.PI / 2), 0x17181a, x, r, s * (w / 2 - 0.15)); f.put(new THREE.CylinderGeometry(r * 0.56, r * 0.5, 0.04, 14).rotateX(Math.PI / 2), hub, x, r, s * (w / 2 + 0.005)); } };
/** A team's three-axle coach, 13 m, the front to +x; its awning on the side +z */
function teamBus(f, { name, sub, hex, band, ink = '#fff', bg }) {
  const w = 2.55, l = 13, a = l / 2;
  f.put(profile([[-a, 0.42], [a - 0.18, 0.38], [a - 0.02, 1.1], [a - 0.5, 3.1], [a - 0.95, 3.52], [-a + 0.3, 3.6], [-a, 3.2]], w), hex, 0, 0, 0);
  for (const s of [-1, 1]) {
    f.box(l - 1.5, 1.02, 0.04, -0.42, 1.95, s * (w / 2 + 0.005), 0x15191e); for (let i = 1; i < 7; i++) f.box(0.05, 1.02, 0.05, -a + 0.7 + i * 1.62, 1.95, s * (w / 2 + 0.012), 0x2b3036);
    f.box(l - 0.9, 0.2, 0.04, -0.25, 0.62, s * (w / 2 + 0.005), band); f.sign(6.4, 0.95, -1.2, 1.36, s * (w / 2 + 0.03), { key: `bus-${name}`, ppm: 60, draw(g, W, h) { g.fillStyle = bg; g.fillRect(0, 0, W, h); g.fillStyle = ink; g.font = `italic 900 ${h * 0.6}px ${H}`; g.fillText(name, W / 2, h * 0.42, W * 0.94); g.font = `700 ${h * 0.2}px ${H}`; g.fillText(sub, W / 2, h * 0.85, W * 0.9); } }, { yaw: s > 0 ? 0 : Math.PI, glow: 0.2 });
    f.box(0.1, 0.55, 0.18, a + 0.12, 2.35, s * 1.42, band); f.rod([a - 0.4, 3, s * 1.2], [a + 0.12, 2.85, s * 1.42], 0.03, 0x15191e);
  }
  f.put(new THREE.BoxGeometry(0.05, 1.7, 2.2), 0x15191e, a - 0.19, 1.98, 0, { roll: 0.235 }); f.box(0.06, 0.16, 0.5, a - 0.03, 0.72, 0.85, 0xf5f2dc, { glow: 0.3 }).box(0.06, 0.16, 0.5, a - 0.03, 0.72, -0.85, 0xf5f2dc, { glow: 0.3 });
  wheelsOf(f, [a - 2.7, -a + 3.9, -a + 2.6], 0.5, w); f.box(2.2, 0.24, 1.6, 1, 3.58, 0, 0xd4d7d9);
  // the awning, under it the trestles with the bikes, the box of bottles, folding chairs
  const z1 = w / 2 + 2.6;
  f.face([[-4.5, 3, w / 2], [2, 3, w / 2], [2, 2.55, z1], [-4.5, 2.55, z1]], band, { glow: 0.1 }); for (const x of [-4.4, 1.9]) f.rod([x, 0, z1 - 0.05], [x, 2.55, z1 - 0.05], 0.025, PAINT.ALU);
  for (let i = 0; i < 4; i++) bike(f.at(-3.8 + i * 1.05, w / 2 + 1.5, 0.12), [hex, band][i % 2]);
  f.box(0.6, 0.4, 0.45, 1.3, 0, w / 2 + 0.9, 0x2b6fb0); f.box(1.2, 0.05, 0.6, -5.4, 0.74, w / 2 + 1, 0xdddfe0); for (const x of [-5.9, -4.9]) f.box(0.04, 0.74, 0.5, x, 0, w / 2 + 1, 0x8b9196);
  f.solid(l, 3.6, w, 0, 0); f.solid(4.6, 1, 0.9, -2.2, w / 2 + 1.5);
}
/** A racing bike on its stand (flat wheels and tubes; seen from a few metres) */
function bike(f, hex) {
  for (const z of [-0.5, 0.5]) { f.put(new THREE.TorusGeometry(0.33, 0.016, 5, 20).rotateY(Math.PI / 2), 0x17181a, 0, 0.34, z); f.put(new THREE.TorusGeometry(0.3, 0.018, 4, 20).rotateY(Math.PI / 2), 0x33373c, 0, 0.34, z); }
  const p = { head: [0, 0.86, 0.36], low: [0, 0.74, 0.39], bb: [0, 0.28, -0.05], seat: [0, 0.82, -0.2], top: [0, 0.96, -0.24], rear: [0, 0.34, -0.5], front: [0, 0.34, 0.5] };
  for (const [a, b, r] of [['head', 'seat', 0.016], ['low', 'bb', 0.021], ['bb', 'top', 0.015], ['bb', 'rear', 0.01], ['seat', 'rear', 0.008], ['head', 'front', 0.014]]) f.rod(p[a], p[b], r, hex, { seg: 6 });
  f.box(0.13, 0.04, 0.26, 0, 0.96, -0.26, 0x15171a); f.rod([-0.2, 0.92, 0.42], [0.2, 0.92, 0.42], 0.013, 0x15171a); for (const s of [-1, 1]) f.rod([s * 0.2, 0.92, 0.42], [s * 0.2, 0.8, 0.46], 0.013, 0x15171a);
}
/** An estate car of the caravan or of the race's direction, the front to +x; `load(f)` rides on its roof (from y = 1.5) */
function estate(f, hex, { art = null, glass = 0x171b20, load = null, rack = 0 } = {}) {
  const l = 4.7, a = l / 2, w = 1.84;
  f.put(profile([[-a, 0.42], [-a + 0.05, 0.98], [-a + 0.35, 1.02], [a - 1.45, 1.0], [a - 0.3, 0.84], [a, 0.66], [a - 0.03, 0.32], [-a + 0.1, 0.3]], w, 0.1), hex, 0, 0, 0);
  f.put(profile([[-a + 0.12, 1], [-a + 0.45, 1.42], [-a + 0.9, 1.47], [0.35, 1.47], [a - 1.3, 1]], w - 0.22, 0.1), glass, 0, 0, 0); f.put(profile([[-a + 0.5, 1.42], [-a + 0.8, 1.5], [0.2, 1.5], [0.42, 1.43]], w - 0.3, 0.05), hex, 0, 0.02, 0);
  for (const s of [-1, 1]) { f.box(0.12, 0.13, 0.42, a - 0.13, 0.62, s * 0.62, 0xf5f2dc, { glow: 0.3 }).box(0.06, 0.2, 0.26, -a - 0.01, 0.72, s * 0.7, 0xa3131a, { glow: 0.3 }).box(0.16, 0.12, 0.2, 0.72, 1, s * (w / 2 + 0.08), hex); if (art) f.sign(2.5, 0.5, -0.35, 0.72, s * (w / 2 + 0.012), art, { yaw: s > 0 ? 0 : Math.PI, glow: 0.1 }); }
  wheelsOf(f, [a - 0.85, -a + 0.9], 0.33, w);
  for (let i = 0; i < rack; i++) bike(f.at(-0.5, -0.6 + i * 0.4, Math.PI / 2, { level: true, y: 1.56 }), [0xf5dc1e, 0x1b5fa8, 0xd8232a, 0xf4f5f3][i % 4]);
  load?.(f);
  f.solid(l, 1.5, w, 0, 0);
}
const gipfeli = (f) => { const c = new THREE.CatmullRomCurve3([[-1.1, 1.75, 0.5], [-0.75, 1.95, -0.05], [0, 2.1, -0.3], [0.75, 1.95, -0.05], [1.1, 1.75, 0.5]].map((p) => new THREE.Vector3(...p))); for (let i = 0; i <= 12; i++) { const t = i / 12, p = c.getPoint(t); f.ball(0.14 + 0.34 * Math.sin(Math.PI * t), p.x - 0.3, p.y, p.z, i % 2 ? 0xc47a2a : 0xd9943c, { seg: 10, rings: 7 }); } };
const cheese = (f) => { f.put(new THREE.CylinderGeometry(0.95, 0.95, 0.75, 20, 1, false, 0.5, 5), 0xf2c437, -0.3, 1.95, 0); for (let i = 0; i < 9; i++) f.ball(0.09 + (i % 3) * 0.03, -0.3 + Math.sin(1 + i * 0.52) * 0.93, 1.75 + (i % 3) * 0.2, Math.cos(1 + i * 0.52) * 0.93, 0xc9962a, { seg: 7, rings: 5 }); };
const bigMarmot = (f) => { const B = 0x9a6a3c; f.ball(0.6, -0.3, 2.05, 0, B).ball(0.4, 0, 2.75, 0, B).ball(0.2, 0.34, 2.66, 0, 0xd9b58a).ball(0.06, 0.52, 2.72, 0, 0x17181a); for (const s of [-1, 1]) f.ball(0.11, -0.1, 3.08, s * 0.24, B).ball(0.05, 0.3, 2.86, s * 0.16, 0x17181a).ball(0.17, 0.12, 2.2, s * 0.42, B); f.box(0.06, 0.14, 0.14, 0.5, 2.48, 0, 0xf4f5f3); };
const giantRider = (f) => { const Y = 0xf5dc1e; bike(f.at(-0.3, 0, Math.PI / 2, { level: true, y: 1.55 }), 0x15171a); f.rod([-0.55, 2.55, 0], [0.02, 2.95, 0], 0.17, Y, { seg: 10 }).ball(0.16, 0.24, 3.12, 0, 0xe5bd9f).ball(0.18, 0.2, 3.2, 0, Y).rod([0, 2.92, 0.14], [0.12, 2.5, 0.16], 0.05, Y).rod([0, 2.92, -0.14], [0.12, 2.5, -0.16], 0.05, Y).rod([-0.52, 2.5, 0.09], [-0.18, 2.2, 0.1], 0.08, 0x15171a).rod([-0.18, 2.2, 0.1], [-0.32, 1.85, 0.1], 0.05, 0xe5bd9f).rod([-0.52, 2.5, -0.09], [-0.25, 2.3, -0.1], 0.08, 0x15171a).rod([-0.25, 2.3, -0.1], [-0.3, 2, -0.1], 0.05, 0xe5bd9f); };

/** The teams of the race: their coach's name, colours; js/missions-data-tourdesuisse.js has the riders */
const TEAMS = [
  { name: 'GIPFELI-EXPRESS', sub: 'Das Team mit Butter in den Beinen', hex: 0xe98a2d, band: 0x7a3f14, bg: '#e98a2d', ink: '#3b1d08' },
  { name: 'Gelato Volante', sub: 'Squadra Ciclistica', hex: 0xf1f2f0, band: 0x1f8f6a, bg: '#f1f2f0', ink: '#c3202b' },
  { name: 'Polder Pannenkoek', sub: 'Wielerploeg · altijd tegenwind', hex: 0x1b5fa8, band: 0xf27a1a, bg: '#1b5fa8' }
];

// --- The set ------------------------------------------------------------------------------------------------------------------------
function finish(set, on) {
  const s = set.at(FINISH.x, FINISH.z, FINISH.yaw), at = (x, z) => s.world(x, z), E = ROAD_HALF + 0.62;
  gantry(s);
  // the boards on both sides; ways through: before the first houses, and behind the line at z = 22 .. 25
  const door = (x, z) => { const q = (x - s.x) * s.sn + (z - s.z) * s.cs; return q > 21 && q < 25.6; };
  const arts = withSponsors([murmeli, watt, murmeli, kaes]);
  boards(set, [at(E, 46), at(E, -118)], arts, { gap: door }); boards(set, [at(-E, -118), at(-E, 46)], arts, { gap: door });
  cabin(s.at(10.2, 2, -Math.PI / 2, { level: true }), on);
  screen(s.at(11.2, -24, -Math.PI / 2, { level: true }), film, { w: 6, h: 3.6, y: 2.3 });
  // the distance boards on their posts, the arch at 100 m
  for (const [m, x] of [[25, E + 0.5], [50, -E - 0.5], [75, E + 0.5], [100, -E - 0.5], [150, -E - 0.4]]) { const f = s.at(x, -m, Math.PI); f.cyl(0.05, 0.05, 3.1, 0, 0, 0, PAINT.ALU, { seg: 8 }); f.box(2, 1.5, 0.05, x > 0 ? 0.3 : -0.3, 3, 0, 0xe8e9e6); f.sign(2, 1.5, x > 0 ? 0.3 : -0.3, 3.75, 0.03, distance(m), { glow: 0.3, both: true }); f.solid(0.2, 3, 0.2, 0, 0); }
  inflated(s.at(0, -104, Math.PI, { level: true }));
  // on the asphalt before the line
  painted(s, 3.6, 2.2, 0.6, -9, road('murmeli', 'murmeli', '#ffffff', GREEN)); painted(s, 3.6, 2.2, -0.7, -15, road('watt', 'watt ebbes', '#1b5fa8', '#eef2f3'));
  // the festival on the red track: green and white pagodas, tables, balloons, flags
  for (let i = 0; i < 8; i++) { const f = s.at(18.6, -66 + i * 6.4, -Math.PI / 2); pagoda(f, { s: 5, hex: i < 4 ? 0x1f9a56 : 0xf1f2f0, wall: i < 4 ? 0x1f8a50 : 0xe9ebe9, glow: 0.25 }); f.box(3.6, 0.95, 0.6, 0, 0, 1.6, i < 4 ? 0xeef0ee : 0x2a2d31); f.solid(3.6, 1, 0.6, 0, 1.6); f.sign(3.4, 0.5, 0, 0.6, 1.92, [murmeli, { text: 'Kappen gratis!', bg: GREEN, fg: '#fff' }, { text: 'Glücksrad', bg: GREEN, fg: '#fff' }, murmeli, { text: 'Bratwurst 9.–', bg: '#15171a', fg: '#fff' }, { text: 'Alpsprudel', bg: '#29a9d8', fg: '#fff' }, { text: 'Velo-Check', bg: '#15171a', fg: YELLOW }, { text: 'Magenbrot', bg: RED, fg: '#fff' }][i], { glow: 0.3 }); if (on) { f.person(-0.6, 0.6, 0, { keep: i % 2 === 0 }); f.person(0.4 + set.rand(), 2.9, Math.PI, { pose: 'stand' }); if (i % 2) f.person(-0.7, 3.1, Math.PI - 0.4, { pose: 'drink' }); } }
  for (let i = 0; i < 6; i++) beach(s.at(14.6, -14 + i * 2.2), i % 2 ? '#29a9d8' : GREEN, i % 2 ? 'Alpsprudel' : 'murmeli', [null, NETNODE_FLAG, null, null, KRAFTWERK_FLAG][i]);
  flag(s.at(25, 14), swiss, { pole: 7, w: 2, h: 2 });
  for (let i = 0; i < 8; i++) beerTable(s.at(20.5 + (i % 2) * 4.2, -6 + (i >> 1) * 3.2, (set.rand() - 0.5) * 0.1), { n: on ? 2 + Math.floor(set.rand() * 5) : 0 });
  for (const [x, z] of [[16.4, 10], [16.8, 15], [28.4, 3]]) barTable(s.at(x, z), { n: on ? 3 : 0 });
  craftBeerStand(s.at(22.4, 10.4, Math.PI), { on });
  podium(s.at(25, 47, Math.PI), on);
  barriers(set, [at(30.6, 38.6), at(19.4, 38.6)], { banner: [NETNODE_BOARD, KRAFTWERK_BOARD], both: true });
  // the coaches and the caravan on the car park across the street, the direction's red cars behind the line
  TEAMS.forEach((t, i) => teamBus(s.at(-19.5, 6 + i * 17, -Math.PI / 2), t));
  [[0x1f8a50, murmeli, giantRider], [0xf4f5f3, kaes, cheese], [0xe98a2d, { text: 'GIPFELI-EXPRESS', bg: '#e98a2d', fg: '#3b1d08' }, gipfeli], [0x29a9d8, watt, bigMarmot]].forEach(([hex, art, load], i) => estate(s.at(-29.5, 0 + i * 8.4, Math.PI / 2), hex, { art, load }));
  for (let i = 0; i < 2; i++) estate(s.at(-11.6, 38 + i * 7, Math.PI / 2), 0xc3202b, { art: { text: 'RENNLEITUNG', bg: RED, fg: '#fff' }, rack: 3 });
  for (const [z, x] of [[128, 4.4], [128, -4.4]]) closedSign(s.at(x, z, 0));
  if (!on) return;
  const free = (z) => (z > 20 && z < 26.5) || z > 44;
  along(s, -78, 40, E + 0.72, 1, 3, (z, r) => free(z) || Math.abs(z) < 1.3 || (r > 0 && z > -30 && z < -18 && set.rand() < 0.3) || (r === 2 && (z > 12 || z < -50)));
  along(s, -34, 40, E + 0.72, -1, 2, (z) => free(z) || Math.abs(z) < 1.3 || (z > -22 && z < -10));
  along(s, -116, -80, E + 0.72, 1, 1, () => set.rand() < 0.4);
  // photographers behind the line, stewards in yellow, those before the podium
  for (let i = 0; i < 7; i++) s.person(-2.9 + i * 0.36 + (i > 3 ? 3.6 : 0), 62 + (i % 2) * 0.9, Math.PI, { pose: 'drink', jacket: 0x3a3f45, keep: true });
  for (const [x, z, yaw] of [[2.6, 23, -1.6], [-2.6, 23.6, 1.6], [3.4, -121, -1.7], [-3.4, 60.5, 2.6]]) s.person(x, z, yaw, { pose: 'stand', jacket: 0xe7ee2b, keep: true });
  standing(s.at(25, 32, 0), 46, 13, 10, { poses: ['stand', 'clap', 'cheer', 'wave'], jump: 0.05, beat: 6 });
  standing(s.at(14.2, -30, 0), 26, 2.6, 60, { poses: ['stand', 'stand', 'drink'], turn: 3, clear: (x, z) => z > 1 && z < 12 });
  standing(s.at(-15.4, 20, 0), 12, 1.6, 40, { poses: ['stand', 'wave', 'drink'], turn: 3 });
  for (const t of [0, 1, 2]) s.person(-17.2, 8 + t * 17, 1.2, { pose: 'stand', jacket: TEAMS[t].hex, keep: true });
}
/** The inflated arch over the road, green, 9 m wide */
function inflated(f) {
  const a = 5.2, h = 5.1, G = 0x1f9a56, c = new THREE.CatmullRomCurve3([[-a, 0], [-a, h * 0.6], [-a * 0.74, h], [a * 0.74, h], [a, h * 0.6], [a, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.25);
  f.put(new THREE.TubeGeometry(c, 40, 0.62, 14, false), G, 0, 0, 0);
  for (const q of [0, Math.PI]) f.sign(6.6, 0.86, 0, h, q ? -0.63 : 0.63, murmeli3, { yaw: q, glow: 0.3 });
  for (const s of [-1, 1]) f.solid(1.2, h, 1.3, s * a, 0);
}
const murmeli3 = { key: 'arch', ppm: 60, draw(g, w, h) { g.fillStyle = '#1f9a56'; g.fillRect(0, 0, w, h); marmot(g, w * 0.1, h * 0.5, h * 0.85, '#fff'); marmot(g, w * 0.9, h * 0.5, h * 0.85, '#fff'); g.fillStyle = '#fff'; g.font = `800 ${h * 0.72}px ${H}`; g.fillText('murmeli', w / 2, h * 0.52); } };
function beach(f, bg, text, art = null) {
  f.cyl(0.03, 0.02, 4.2, 0, 0, 0, 0x2b2e33, { seg: 6 }); f.box(0.5, 0.05, 0.5, 0, 0, 0, 0x2b2e33);
  f.sign(0.8, 3.2, 0.42, 2.5, 0, art || { key: `beach-${text}`, ppm: 60, draw(g, w, h) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; g.font = `800 ${w * 0.62}px ${H}`; g.fillText(text, 0, 0, h * 0.86); g.restore(); } }, { both: true, glow: 0.1 });
}
/** The board beside a street that is closed */
function closedSign(f) {
  for (const s of [0, Math.PI]) f.sign(1.5, 1, 0, 1.35, s ? -0.03 : 0.03, { key: 'closed', ppm: 90, draw(g, w, h) { g.fillStyle = '#f7a21b'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = `800 ${h * 0.2}px ${H}`; g.fillText('Talstrasse gesperrt', w / 2, h * 0.24, w * 0.9); g.font = `700 ${h * 0.15}px ${H}`; g.fillText('Tour de Suisse', w / 2, h * 0.5); g.fillText('Umleitung: Promenade', w / 2, h * 0.76, w * 0.9); } }, { yaw: s, glow: 0.4 });
  for (const s of [-1, 1]) f.rod([s * 0.6, 0, 0.35], [s * 0.6, 1.8, 0], 0.02, PAINT.ALU).rod([s * 0.6, 0, -0.35], [s * 0.6, 1.8, 0], 0.02, PAINT.ALU);
  f.solid(1.5, 1.8, 0.3, 0, 0);
}

/** The fans up the Flüela road, where the race goes by (js/missions-data-tourdesuisse.js WAY): [s, the side (1: left of the riders), how many, what is painted] */
const FANS = [[300, 1, 13, 'HOPP\nBEAT'], [430, -1, 9, 'GINO ♥'], [900, 1, 9, 'ALLEZ\nALLEZ'], [1000, -1, 14, 'devil'], [1070, 1, 12, 'WADEN\nBEISS'], [1385, -1, 12, '¡VAMOS\nPEPE!'], [1660, 1, 9, 'JOOST'], [2060, -1, 9, 'NO 3 KM']];
const NETHERLANDS = { key: 'nl', ppm: 40, draw(g, w, h) { ['#ae1c28', '#ffffff', '#21468b'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, h * i / 3, w, h / 3 + 1); }); } };
const ITALY = { key: 'it', ppm: 40, draw(g, w, h) { ['#009246', '#ffffff', '#ce2b37'].forEach((c, i) => { g.fillStyle = c; g.fillRect(w * i / 3, 0, w / 3 + 1, h); }); } };
const SPAIN = { key: 'es', ppm: 40, draw(g, w, h) { g.fillStyle = '#aa151b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1bf00'; g.fillRect(0, h * 0.25, w, h * 0.5); } };
const trident = { key: 'road-trident', ppm: 50, draw(g, w, h) { g.fillStyle = '#55585c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2f2ee'; g.lineWidth = w * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h * 0.95); g.lineTo(w / 2, h * 0.08); g.moveTo(w * 0.16, h * 0.12); g.lineTo(w * 0.16, h * 0.3); g.quadraticCurveTo(w * 0.16, h * 0.45, w / 2, h * 0.45); g.quadraticCurveTo(w * 0.84, h * 0.45, w * 0.84, h * 0.3); g.lineTo(w * 0.84, h * 0.12); g.stroke(); } };
/** One who waves a flag on a pole over his head */
function flagFan(f, art) {
  f.person(0, 0, 0, { pose: 'wave', keep: true, sway: 0.05 });
  f.rod([0.2, 1.2, 0.18], [0.5, 3.1, 0.35], 0.014, 0xd8c9a3, { seg: 5 }).sign(1.3, 0.9, 1.12, 2.68, 0.33, art, { both: true, roll: 0.1, glow: 0 });
}
/** The devil of the Alpine passes (no particular one): red from top to toe, the trident taller than himself */
function devil(f) {
  const R = 0xb3131d;
  f.person(0, 0, 0, { pose: 'cheer', jacket: R, pants: R, keep: true, jump: 0.22, beat: 5 });
  f.rod([0.62, 0, 0.1], [0.62, 2.3, 0.1], 0.02, 0x2a2c30).rod([0.42, 2.3, 0.1], [0.82, 2.3, 0.1], 0.018, 0x2a2c30); for (const x of [0.42, 0.62, 0.82]) f.rod([x, 2.3, 0.1], [x, 2.72, 0.1], 0.016, 0x2a2c30).put(new THREE.ConeGeometry(0.04, 0.12, 6), 0x2a2c30, x, 2.76, 0.1);
  f.solid(0.3, 2.3, 0.3, 0.62, 0.1);
}
function fans(set, on) {
  FANS.forEach(([s0, side, n, paint], k) => {
    const at = (s, off) => { const p = wayPoint(s, off, {}); return set.at(p.x, p.z, p.yaw); };
    // on the asphalt: to be read by who comes down (the letters stay for years up there, whoever is to be seen)
    if (paint === 'devil') for (const d of [-34, -26]) painted(at(s0 + d, 0.9), 1.5, 3.6, 0, 0, trident);
    else { const rows = paint.split('\n'); rows.forEach((word, i) => painted(at(s0 - 34 + i * 4.6, 0.4 - (k % 2) * 0.8), Math.min(5.6, word.length * 0.95), 3.4, 0, 0, road(word, word, k % 3 === 1 ? '#f5dc1e' : '#f2f2ee'))); }
    if (k === 0) camper(at(s0 + 13, 8.7)); if (k === 5) { estate(at(s0 + 11, -8.9).at(0, 0, -Math.PI / 2), 0x3c6f9e, { rack: 2 }); estate(at(s0 + 17.4, -8.9).at(0, 0, -Math.PI / 2), 0xb9bdc0); }
    if (!on) return;
    for (let i = 0; i < n; i++) {
      const s = s0 - 9 + i * 18 / n + set.rand() * 0.8, f = at(s, side * (6 + (i % 3 === 2 ? 0.95 : 0) + set.rand() * 0.35)), yaw = side > 0 ? -Math.PI / 2 : Math.PI / 2, turn = (side > 0 ? -1 : 1) * 0.45, p = set.rand();
      if (i % 5 === 1) flagFan(f.at(0, 0, yaw + turn), [swiss, k % 4 === 1 ? ITALY : k % 4 === 2 ? NETHERLANDS : swiss, SPAIN][(i / 5 + k) % 3 | 0]);
      else f.person(0, 0, yaw + turn + (set.rand() - 0.5) * 0.5, { pose: p < 0.45 ? 'cheer' : p < 0.7 ? 'clap' : p < 0.88 ? 'wave' : 'drink', jump: p < 0.45 ? 0.12 : 0, beat: 7 + set.rand() * 3, keep: i % 3 !== 2 });
    }
    if (paint === 'devil') devil(at(s0 + 11, side * 5.7).at(0, 0, Math.PI / 2 + 0.5));
  });
}
/** A small camping van at the roadside, its awning out to the side away from the road, the front to +z */
function camper(f) {
  f.box(2, 2.1, 4.2, 0, 0.45, -0.6, 0xf1efe8).box(1.9, 1.05, 1.3, 0, 0.45, 2.1, 0xd96f2c).box(2.02, 0.35, 5.4, 0, 0.62, 0, 0xd96f2c); f.box(1.7, 0.6, 0.06, 0, 1.55, 1.52, 0x1b2126, { pitch: -0.12 });
  for (const s of [-1, 1]) { f.box(0.05, 0.6, 1.2, s * 1, 1.5, -1.2, 0x1b2126); for (const z of [1.75, -1.7]) f.put(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 16).rotateZ(Math.PI / 2), 0x17181a, s * 0.86, 0.34, z); }
  f.solid(2, 2.5, 5.6, 0, 0);
}

export const tour = {
  id: 'tour',
  places: [{ x: FINISH.x, z: FINISH.z }, { x: -180, z: -196 }, { x: 2379, z: -1660 }],
  build({ phase, winter = false }) {
    const set = new EventSet('Tour de Suisse', { winter, seed: 9, atlas: 2048 }), on = phase === 'on';
    set.hours = [8, 20];
    finish(set, on); fans(set, on);
    return set.part();
  },
  closures: (phase) => (phase === 'on' ? [{ street: 'Talstrasse', from: [-427, 128], to: [-105, -261], buses: false }] : []),
  clear: () => { const s = Math.sin(FINISH.yaw), c = Math.cos(FINISH.yaw), at = (x, z) => [FINISH.x + x * c + z * s, FINISH.z - x * s + z * c]; return [[at(8, -128), at(8, 60), at(-6, 60), at(-6, -128)], [at(-6, -12), at(-6, 56), at(-34, 56), at(-34, -12)]]; }
};
