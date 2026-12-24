import * as THREE from 'three/webgpu';
import { PAINT, barTable, barriers, container, flag, heater, pagoda, standing } from './event-kit.js';

// js/event-wef-houses.js
// The houses of the WEF along the Promenade (js/event-wef.js puts them up), after pictures and films of January 2025 and
// 2026: shop fronts dressed for a week, pavilions on every free plot, the church in black cloth. Shape, colour and kind
// of lettering follow the real ones; the names are jokes and nobody's. Where each front stands was measured in the
// game: the walls on both sides of the street every 2.5 m (FRONTS: the wall's middle, the way it faces, its length).

const { WHITE, ALU, WOOD, BLACK } = PAINT;
export const FRONTS = {
  misanthropic: { x: -672.6, z: 297.1, yaw: 0.645, w: 11 }, praline: { x: -650.5, z: 215.6, yaw: 1.473, w: 14 },
  yawn: { x: -621.2, z: 72.9, yaw: -1.679, w: 15 }, chain: { x: -607.0, z: -54.1, yaw: 1.281, w: 14 },
  hut: { x: -573.6, z: -170, yaw: 1.306, w: 19 }, chatter: { x: -559.8, z: -215.2, yaw: 1.25, w: 18 },
  murica: { x: -540.9, z: -248.0, yaw: 0.863, w: 11 }, lodge: { x: -396.4, z: -356.0, yaw: -2.306, w: 8 },
  farce: { x: -400.2, z: -367.5, yaw: 0.857, w: 13 }, doom: { x: -354.7, z: -397.0, yaw: -2.308, w: 38 },
  sapperlot: { x: 106.5, z: -645.2, yaw: 0.038, w: 22 }, macro: { x: 129.0, z: -644.35, yaw: 0.038, w: 18 },
  blabla: { x: 177.2, z: -645.3, yaw: 0.036, w: 32 }, sand: { x: 229.5, z: -653.7, yaw: 0.058, w: 17 },
  gloom: { x: 455.0, z: -788.7, yaw: 0.768, w: 18.6 }
};
/** Where the visitors to a house come from: the places on the map (js/event-wef.js) */
export const HOUSES = [
  ['Misanthropic', FRONTS.misanthropic], ['KI-Hüsli', FRONTS.hut], ['House of \'Murica', FRONTS.murica], ['Farceforce', FRONTS.farce], ['The Doom', FRONTS.doom],
  ['Beta', { x: -190.5, z: -528 }], ['Palantiri Eyes', { x: -103.5, z: -612 }], ['SAPperlot', FRONTS.sapperlot], ['Macrosoft', FRONTS.macro], ['Gloomberg', FRONTS.gloom], ['Googol', { x: 503, z: -841 }],
  ['NETNODE', { x: 79, z: -648 }], ['Kraftwerk AI', { x: -252, z: -488.5 }]
].map(([name, f]) => ({ name, x: f.x, z: f.z }));

// --- What is painted -----------------------------------------------------------------------------------------------------
const SANS = 'Helvetica, Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
const seededIn = (n) => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
/** A room behind glass: a coloured wall under spots, people with cups before it, a sentence on the wall */
const room = (key, wall, { text = '', fg = '#fff', people = 4, deep = '#1b1512' } = {}) => ({ key: `room-${key}`, ppm: 42, draw(g, W, H) {
  const c = g.createLinearGradient(0, 0, 0, H), r = seededIn(key.length * 977 + key.charCodeAt(0));
  c.addColorStop(0, wall); c.addColorStop(0.72, wall); c.addColorStop(1, deep); g.fillStyle = c; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 3; i++) { const x = W * (0.2 + i * 0.3), l = g.createRadialGradient(x, H * 0.05, 1, x, H * 0.1, H * 0.55); l.addColorStop(0, 'rgba(255,240,210,.4)'); l.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = l; g.fillRect(0, 0, W, H); }
  if (text) { g.fillStyle = fg; g.font = `600 ${H * 0.11}px ${SANS}`; const lines = text.split('\n'); lines.forEach((t, i) => g.fillText(t, W / 2, H * (0.25 + i * 0.13), W * 0.92)); }
  for (let i = 0; i < people; i++) {
    const x = W * (0.12 + r() * 0.78), h = H * (0.5 + r() * 0.1), y = H * 0.97;
    g.fillStyle = ['#20242b', '#2c2f36', '#3a3230', '#16202f'][Math.floor(r() * 4)]; g.beginPath(); g.ellipse(x, y - h * 0.42, h * 0.13, h * 0.42, 0, 0, 7); g.fill();
    g.fillStyle = ['#c99a78', '#8b5b3e', '#e0b999'][Math.floor(r() * 3)]; g.beginPath(); g.arc(x, y - h * 0.93, h * 0.075, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(10,12,16,.6)'; g.lineWidth = Math.max(1, W * 0.006); g.strokeRect(0, 0, W, H);
} });
const words = (text, bg, fg, o = {}) => ({ text, bg, fg, ...o });
const eagle = (g, W, y, s) => { // the eagle of the 'Murica cloths: with sunglasses
  g.fillStyle = '#e8ebef'; g.beginPath(); g.ellipse(W / 2, y, s * 0.42, s * 0.34, -0.2, 0, 7); g.fill(); g.beginPath(); g.moveTo(W / 2 - s * 0.36, y + s * 0.1); g.lineTo(W / 2 - s * 0.6, y + s * 0.75); g.lineTo(W / 2 + s * 0.5, y + s * 0.75); g.lineTo(W / 2 + s * 0.3, y + s * 0.1); g.fill();
  g.fillStyle = '#e6a32a'; g.beginPath(); g.moveTo(W / 2 + s * 0.3, y - s * 0.1); g.quadraticCurveTo(W / 2 + s * 0.75, y - s * 0.05, W / 2 + s * 0.58, y + s * 0.3); g.quadraticCurveTo(W / 2 + s * 0.45, y + s * 0.12, W / 2 + s * 0.28, y + s * 0.14); g.fill();
  g.fillStyle = '#10141f'; g.fillRect(W / 2 - s * 0.05, y - s * 0.17, s * 0.4, s * 0.15);
};
const stars = (g, W, y, r, n = 13) => { g.fillStyle = '#fff'; for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.save(); g.translate(W / 2 + Math.cos(a) * r, y + Math.sin(a) * r); g.beginPath(); for (let k = 0; k < 10; k++) { const q = k * 0.628 - 1.571, m = (k % 2 ? 0.045 : 0.11) * r; g[k ? 'lineTo' : 'moveTo'](Math.cos(q) * m, Math.sin(q) * m); } g.fill(); g.restore(); } };
const murica = (kind) => ({ key: `murica-${kind}`, ppm: 60, draw(g, W, H) {
  g.fillStyle = '#10141f'; g.fillRect(0, 0, W, H); g.textAlign = 'center';
  for (let i = 0; i < 5; i++) { g.strokeStyle = i % 2 ? '#e9ecef' : '#b3202c'; g.lineWidth = H * 0.028; g.beginPath(); g.moveTo(0, H * (0.8 + i * 0.045)); g.bezierCurveTo(W * 0.3, H * (0.7 + i * 0.045), W * 0.6, H * (0.92 + i * 0.045), W, H * (0.78 + i * 0.045)); g.stroke(); }
  g.fillStyle = '#fff'; g.font = `700 ${W * 0.125}px ${SERIF}`; g.fillText('HOUSE OF', W / 2, H * 0.27); g.fillText('\'MURICA', W / 2, H * 0.27 + W * 0.14);
  stars(g, W, H * 0.12, W * 0.17); g.font = `700 ${W * 0.09}px ${SERIF}`; g.fillText(kind === 'burger' ? '1776 %' : '#1', W / 2, H * 0.125);
  if (kind === 'eagle') eagle(g, W, H * 0.71, W * 0.5);
  else { // a burger held high like a torch
    g.fillStyle = '#d8a56b'; g.fillRect(W * 0.43, H * 0.72, W * 0.14, H * 0.18); g.beginPath(); g.ellipse(W / 2, H * 0.6, W * 0.24, H * 0.055, 0, Math.PI, 0); g.fill(); g.fillStyle = '#5c9a3c'; g.fillRect(W * 0.25, H * 0.6, W * 0.5, H * 0.014); g.fillStyle = '#5b3220'; g.fillRect(W * 0.27, H * 0.614, W * 0.46, H * 0.03); g.fillStyle = '#d8a56b'; g.fillRect(W * 0.27, H * 0.644, W * 0.46, H * 0.028);
    g.fillStyle = '#ffb02e'; for (const s of [-1, 0, 1]) { g.beginPath(); g.ellipse(W * (0.5 + s * 0.1), H * 0.52, W * 0.045, H * 0.045, s * 0.3, 0, 7); g.fill(); }
  }
} });
const cloud = { key: 'farce-cloud', ppm: 70, draw(g, W, H) { g.fillStyle = '#0b5cd6'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; for (const [x, y, r] of [[0.33, 0.52, 0.2], [0.5, 0.42, 0.25], [0.67, 0.5, 0.21], [0.42, 0.62, 0.18], [0.6, 0.63, 0.18]]) { g.beginPath(); g.arc(W * x, H * y, H * r, 0, 7); g.fill(); } g.fillStyle = '#0b5cd6'; g.font = `italic 700 ${H * 0.2}px ${SANS}`; g.fillText('farceforce', W / 2, H * 0.54); } };
const agents = { key: 'farce-agents', ppm: 74, draw(g, W, H) {
  const c = g.createLinearGradient(0, 0, 0, H); c.addColorStop(0, '#4a2a8c'); c.addColorStop(1, '#1f6fe0'); g.fillStyle = c; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.font = `600 ${H * 0.13}px ${SANS}`;
  ['Weltwirtschaft,', 'angetrieben von', 'Agentenfarce.', 'Alles automatisch.', 'Niemand weiss was.'].forEach((t, i) => { g.fillStyle = i > 2 ? '#9fd2ff' : '#fff'; g.fillText(t, W * 0.07, H * (0.14 + i * 0.17), W * 0.88); });
} };
const eye = (bg, fg) => ({ key: `eye-${bg}`, ppm: 60, draw(g, W, H) { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = H * 0.07; g.beginPath(); g.arc(H * 0.5, H * 0.5, H * 0.27, 0, 7); g.stroke(); g.fillStyle = fg; g.beginPath(); g.ellipse(H * 0.5, H * 0.5, H * 0.07, H * 0.19, 0, 0, 7); g.fill(); g.textAlign = 'left'; g.font = `500 ${H * 0.36}px ${SANS}`; g.fillText('Palantiri Eyes', H * 0.98, H * 0.53, W - H * 1.1); } });
const beta = { key: 'beta', ppm: 80, draw(g, W, H) { g.fillStyle = '#16307e'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = `700 ${H * 0.62}px ${SANS}`; g.textAlign = 'left'; g.fillText('β', W * 0.12, H * 0.46); g.font = `600 ${H * 0.34}px ${SANS}`; g.fillText('Beta', W * 0.4, H * 0.52, W * 0.5); } };
const updating = { key: 'macro', ppm: 84, draw(g, W, H) {
  g.fillStyle = '#f3f5f7'; g.fillRect(0, 0, W, H); const s = H * 0.17, x = W * 0.14, y = H * 0.2;
  ['#d9583b', '#8fae3a', '#3f86b8', '#e3b23c'].forEach((c, i) => { g.save(); g.translate(x + (i % 2) * s * 1.12, y + (i >> 1) * s * 1.12); if (i === 3) g.rotate(0.35); g.fillStyle = c; g.fillRect(0, 0, s, s); g.restore(); });
  g.fillStyle = '#5b6167'; g.textAlign = 'left'; g.font = `600 ${H * 0.17}px ${SANS}`; g.fillText('Macrosoft', W * 0.38, H * 0.32, W * 0.56);
  g.textAlign = 'center'; g.font = `500 ${H * 0.085}px ${SANS}`; g.fillText('Update läuft: 17 %', W / 2, H * 0.68); g.fillText('Davos bitte nicht ausschalten', W / 2, H * 0.8, W * 0.9);
} };
const googol = { key: 'googol', ppm: 60, draw(g, W, H) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const t = 'Goooooogol', c = ['#2f7dc9', '#e07b2c', '#8f5bc0', '#2f7dc9', '#2ba46a', '#e07b2c', '#8f5bc0', '#2ba46a', '#e07b2c', '#2f7dc9']; g.font = `600 ${H * 0.5}px ${SANS}`; g.textAlign = 'left'; let x = W / 2 - g.measureText(t).width / 2; [...t].forEach((ch, i) => { g.fillStyle = c[i]; g.fillText(ch, x, H * 0.44); x += g.measureText(ch).width; }); g.textAlign = 'center'; g.fillStyle = '#5f6368'; g.font = `500 ${H * 0.15}px ${SANS}`; g.fillText('Meinten Sie: Davos?', W / 2, H * 0.82); } };
const gloomGlass = { key: 'gloom-glass', ppm: 40, draw(g, W, H) { const c = g.createLinearGradient(0, 0, 0, H); c.addColorStop(0, '#dfe9e2'); c.addColorStop(1, '#8fa59a'); g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = '#15181a'; g.font = `800 ${H * 0.92}px ${SANS}`; g.fillText('Gloomberg', W / 2, H * 0.55, W * 0.9); } };
const pixels = { key: 'hut-band', ppm: 46, draw(g, W, H) {
  g.fillStyle = '#d4145a'; g.fillRect(0, 0, W, H); const r = seededIn(71); g.font = `700 ${H * 0.16}px monospace`;
  for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.4})`; g.fillText(['+', '›', '</>', '01', '?', '·'][Math.floor(r() * 6)], r() * W, r() * H); }
  g.fillStyle = '#d4145a'; g.fillRect(W * 0.17, H * 0.16, W * 0.66, H * 0.68); g.save(); g.translate(W * 0.24, H * 0.5); g.rotate(0.785); g.fillStyle = '#fff'; g.fillRect(-H * 0.13, -H * 0.13, H * 0.26, H * 0.26); g.restore();
  g.fillStyle = '#fff'; g.font = `600 ${H * 0.42}px ${SERIF}`; g.fillText('K I - H Ü S L I', W * 0.55, H * 0.52, W * 0.52);
} };
const wave = (key, a, b, c2) => ({ key: `wave-${key}`, ppm: 32, draw(g, W, H) { const c = g.createLinearGradient(0, 0, W, H); c.addColorStop(0, a); c.addColorStop(1, b); g.fillStyle = c; g.fillRect(0, 0, W, H); for (let i = 0; i < 7; i++) { g.strokeStyle = c2; g.globalAlpha = 0.16 + i * 0.07; g.lineWidth = H * 0.05; g.beginPath(); g.moveTo(-5, H * (0.2 + i * 0.12)); g.bezierCurveTo(W * 0.3, H * (i * 0.1 - 0.2), W * 0.6, H * (1.1 - i * 0.05), W + 5, H * (0.1 + i * 0.13)); g.stroke(); } g.globalAlpha = 1; } });
const peaks = { key: 'sand-peaks', ppm: 60, draw(g, W, H) { const c = g.createLinearGradient(0, 0, 0, H); c.addColorStop(0, '#1746c9'); c.addColorStop(1, '#e0b77c'); g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = '#d6a766'; g.beginPath(); g.moveTo(0, H); g.quadraticCurveTo(W * 0.3, H * 0.55, W * 0.55, H * 0.75); g.quadraticCurveTo(W * 0.8, H * 0.6, W, H * 0.82); g.lineTo(W, H); g.fill(); g.fillStyle = '#fff'; g.font = `600 ${W * 0.15}px ${SANS}`; g.fillText('Sandland', W / 2, H * 0.24, W * 0.88); g.font = `500 ${W * 0.085}px ${SANS}`; g.fillText('Vision 2099', W / 2, H * 0.36); g.fillText('Pistenbau in Arbeit', W / 2, H * 0.44, W * 0.85); } };

// --- How a front is built ------------------------------------------------------------------------------------------------
/** A dressed shop front w × h on the wall: bays [{ w, art, door, hex }] between piers of `hex` over a plinth, a fascia with its lettering */
function shopFront(f, { w, h = 3.3, hex, bays, fascia = null, plinth = 0.45, depth = 0.22, glow = 0.15, top = h - 0.35 }) {
  const free = w - bays.reduce((n, b) => n + b.w, 0), pier = free / (bays.length + 1), z = depth / 2;
  let x = -w / 2;
  const wall = (a, b, y0, y1, colour = hex) => f.box(b - a, y1 - y0, depth, (a + b) / 2, y0, z, colour, { glow });
  for (const b of bays) {
    wall(x, x + pier, -0.6, h); x += pier;
    const foot = b.door ? 0.02 : plinth;
    wall(x, x + b.w, -0.6, foot); wall(x, x + b.w, top, h);
    if (b.door) { f.box(b.w, top - foot, 0.05, x + b.w / 2, foot, 0.05, b.hex ?? 0x14171b, { glow: 0.1 }); f.box(b.w * 0.86, top - foot - 0.12, 0.03, x + b.w / 2, foot + 0.04, 0.09, 0xffdca6, { glow: 0.7 }); f.box(0.05, top - foot - 0.1, 0.05, x + b.w / 2, foot, 0.12, b.hex ?? 0x14171b); f.box(0.04, 0.5, 0.06, x + b.w / 2 + 0.12, 1, 0.15, ALU); }
    else f.sign(b.w, top - foot, x + b.w / 2, (top + foot) / 2, 0.09, b.art, { glow: b.glow ?? 0.85 });
    x += b.w;
  }
  wall(x, w / 2, -0.6, h);
  if (fascia) { const { h: fh = 1, y = h, art, hex: c = hex, aw = Math.min(w * 0.7, fh * 6), out = 0.34, glow: g = 1 } = fascia; f.box(w + 0.1, fh, out, 0, y, out / 2, c, { glow }); if (art) f.sign(aw, fh * 0.92, fascia.x ?? 0, y + fh / 2, out + 0.012, art, { glow: g }); }
  f.solid(w, h, depth + 0.1, 0, z);
  return f;
}
/** While it is built, or taken down: the bare frame behind white sheeting, a scaffold, pallets, hands */
export function shell(f, w, h, { deep = 0 } = {}) {
  const n = Math.max(2, Math.round(w / 2.6));
  for (let i = 0; i <= n; i++) { const x = -w / 2 + w * i / n; f.box(0.12, h, 0.12, x, 0, 0.3, WOOD); if (deep) { f.box(0.12, h, 0.12, x, 0, -deep, WOOD); f.box(0.1, 0.16, deep + 0.3, x, h - 0.16, -deep / 2 + 0.15, WOOD); } }
  for (const y of [0.1, h - 0.16]) f.box(w, 0.14, 0.1, 0, y, 0.3, WOOD);
  for (let i = 0; i < n; i++) if ((i * 7) % 3) f.box(w / n - 0.14, h - 0.4, 0.04, -w / 2 + w * (i + 0.5) / n, 0.22, 0.3, (i * 5) % 4 ? 0xc9a36c : 0xe9ecec);
  for (let i = 0; i < 3; i++) f.box(1.2, 0.16 + i * 0.22, 0.8, -w / 2 + 1 + i * 1.5, 0, 1.15, i % 2 ? 0xe4e6e6 : 0xb98a58);
  f.solid(w, h, deep ? deep + 0.4 : 0.35, 0, deep ? -deep / 2 + 0.2 : 0.3);
  f.person(w / 2 - 1.4, 1.3, Math.PI, { kind: 'warden', hours: [7, 18] }); f.person(w / 2 - 2.6, 1.7, 2.2, { kind: 'warden', hours: [7, 18] });
}
/** People in dark coats before a door: a queue along the wall, a few in talk */
export function guests(f, x, n, { side = 1, hours = [8, 23.5] } = {}) {
  const from = f.set.crowd.length;
  for (let i = 0; i < n; i++) f.person(x + side * (0.7 + i * 0.62), 0.9 + (i % 3) * 0.16, -side * 1.57 + (f.set.rand() - 0.5) * 0.7, { kind: 'delegate', pose: i % 4 === 1 ? 'phone' : i % 5 === 3 ? 'drink' : 'stand' });
  for (const p of f.set.crowd.slice(from)) p.hours = hours;
}

// --- The houses ----------------------------------------------------------------------------------------------------------
function shops(set, on) {
  const at = (k, out = 0.06) => { const q = FRONTS[k]; return set.at(q.x + Math.sin(q.yaw) * out, q.z + Math.cos(q.yaw) * out, q.yaw); };
  if (!on) { for (const [k, h] of [['misanthropic', 3.2], ['hut', 3.4], ['murica', 3.3], ['farce', 3.4], ['doom', 7], ['sapperlot', 6.6], ['gloom', 3.4], ['chatter', 3.3]]) shell(at(k), Math.min(FRONTS[k].w, 24), h); return; }
  let f = at('misanthropic');
  // Misanthropic: the quietest of all, warm terracotta behind bronze frames
  shopFront(f, { w: 11, h: 3, hex: 0xd9d2c3, plinth: 0.6, bays: [{ w: 3, art: room('mis1', '#c9773f', { text: 'Hilfreich. Harmlos.\nLeicht genervt.', fg: '#fbeee2', people: 2 }) }, { w: 1.5, door: true, hex: 0x6b4a2e }, { w: 3.4, art: room('mis2', '#c06c38', { text: 'Bitte keine\nFragen mehr.', fg: '#fbeee2', people: 1 }) }], fascia: { h: 0.6, hex: 0xd9d2c3 } });
  f.sign(3.4, 0.52, 3.3, 3.3, 0.36, words('Misanthropic', '#d9d2c3', '#2b2622', { font: SERIF, weight: 500 }), { glow: 0.6 }); // (over the big window: the house's porch hides the middle)
  for (const s of [-1, 1]) { f.box(0.08, 0.6, 1.6, s * 5.3, 2.35, 1.05, 0x111315); for (const k of [-1, 1]) f.sign(1.6, 0.6, s * 5.3 + k * 0.05, 2.65, 1.05, words('MISANTHROPIC', '#111315', '#fff', { weight: 500 }), { yaw: k * Math.PI / 2, glow: 1 }); }
  guests(f, 0.4, 3);
  // Pralinistan: black fascia, rough timber round the door, the ribbon in the flag's colours
  f = at('praline');
  shopFront(f, { w: 14, h: 3.2, hex: 0x1a1a1c, bays: [{ w: 2.6, art: room('pra1', '#7a4a2a', { text: 'Pralinistan' }) }, { w: 2.6, art: room('pra2', '#8a5430', { people: 3 }) }, { w: 1.7, door: true, hex: 0x8a5a34 }, { w: 2.6, art: room('pra3', '#7a4a2a', { text: 'Invest in\nSchmelz', people: 2 }) }, { w: 2.6, art: room('pra4', '#8a5430') }], fascia: { h: 0.9, hex: 0x141416, art: words('PRALINISTAN HOUSE', '#141416', '#f4d35e', { sub: 'Klein. Süss. Steuerfrei.' }) } });
  ['#111', '#f2c230', '#c8202b'].forEach((c, i) => { for (let k = 0; k < 13; k++) f.box(1.12, 0.13, 0.03, -6.5 + k * 1.08, 1.1 + i * 0.14 + Math.sin(k * 0.9) * 0.28, 0.27, new THREE.Color(c).getHex(), { roll: Math.cos(k * 0.9) * 0.24 }); });
  // Yawnizant, across the street: dark ribs over a front of blue waves
  f = at('yawn');
  shopFront(f, { w: 15, h: 3.1, hex: 0x12203f, bays: [{ w: 4.4, art: wave('yawn', '#0d1b45', '#2b6fd0', '#3fd6d0') }, { w: 1.8, door: true, hex: 0xb98a54 }, { w: 6.4, art: wave('yawn', '#0d1b45', '#2b6fd0', '#3fd6d0') }], fascia: { h: 1, hex: 0x23272c, art: words('yawnizant', '#23272c', '#dfe7ea', { sub: 'Wir haben eine Folie dazu' }) } });
  // Blockchainistan: a board in blue and yellow on a concrete front
  f = at('chain');
  shopFront(f, { w: 14, h: 3.2, hex: 0x9b9c9a, bays: [{ w: 3.2, art: room('cha1', '#20304f', { text: 'Heute +400 %', people: 2 }) }, { w: 1.7, door: true }, { w: 3.2, art: room('cha2', '#4f2030', { text: 'Morgen auch,\nehrlich', people: 2 }) }, { w: 3, art: room('cha3', '#20304f') }], fascia: { h: 1.5, hex: 0x1f56b5, art: words('BLOCKCHAINISTAN', '#1f56b5', '#ffd23a', { sub: 'Das Land gibt es nicht. Die Münze schon.' }), aw: 9 } });
  // the KI-Hüsli: a magenta band over all the shop's piers, pixels, a blade at the corner, a tunnel for an entrance
  f = at('hut');
  shopFront(f, { w: 19, h: 3, hex: 0xd4145a, glow: 0.35, bays: [{ w: 3.4, art: room('hut1', '#d4145a', { text: 'Prompt & Raclette', people: 5 }) }, { w: 3.4, art: room('hut2', '#a00f45', { people: 4 }) }, { w: 2.2, door: true, hex: 0xd4145a }, { w: 3.4, art: room('hut3', '#d4145a', { text: 'Bald ersetzt:\ndu.', people: 3 }) }, { w: 3.4, art: room('hut4', '#a00f45', { people: 5 }) }], fascia: { h: 1.9, hex: 0xd4145a, art: pixels, aw: 18.6 } });
  for (const s of [-1, 1]) f.box(1, 2.6, 0.12, s * 5.1, 5.1, 0.12, 0xd4145a, { glow: 0.5 });
  for (const s of [-1, 1]) { f.box(0.14, 2.7, 1.5, s * 1.3, 0, 0.95, 0xd4145a, { glow: 0.5 }); for (let i = 0; i < 5; i++) f.box(0.03, 0.05, 1.45, s * 1.22, 0.4 + i * 0.5, 0.95, 0xffd9ea, { glow: 2 }); }
  f.box(2.74, 0.14, 1.5, 0, 2.7, 0.95, 0xd4145a, { glow: 0.5 }); f.solid(0.2, 2.7, 1.5, -1.3, 0.95).solid(0.2, 2.7, 1.5, 1.3, 0.95);
  guests(f, 1.6, 9); guests(f, -1.6, 4, { side: -1 });
  // Quasselkomm: navy cloth over the first floor's balcony
  f = at('chatter');
  shopFront(f, { w: 18, h: 3, hex: 0x1e2350, bays: [{ w: 4, art: room('qua1', '#2b3a7a', { text: 'Wer spricht?', people: 5 }) }, { w: 1.8, door: true }, { w: 4, art: room('qua2', '#1c2a5e', { people: 6 }) }, { w: 4, art: room('qua3', '#2b3a7a', { text: 'Alle.', people: 6 }) }], fascia: { h: 1.2, hex: 0x1e2350, art: words('QUASSELKOMM', '#1e2350', '#fff', { sub: 'Panels den ganzen Tag, zugehört wird abends' }), aw: 13 } });
  guests(f, 0, 5);
  // the shop of the House of 'Murica
  f = at('murica');
  shopFront(f, { w: 11, h: 3.1, hex: 0x10141f, bays: [{ w: 2.5, art: murica('eagle') }, { w: 1.8, door: true }, { w: 2.5, art: murica('burger') }, { w: 2.5, art: murica('eagle') }], fascia: { h: 0.9, hex: 0x10141f, art: words('HOUSE OF \'MURICA', '#10141f', '#fff', { font: SERIF, weight: 700 }) } });
  f.box(11.1, 0.05, 0.02, 0, 3.12, 0.36, 0xc8202b, { glow: 0.6 }); guests(f, 0.6, 5, { side: -1 });
  // Farceforce: the front in royal blue, the lodge across the street with its board
  f = at('farce');
  shopFront(f, { w: 13, h: 3.1, hex: 0x0b5cd6, glow: 0.3, bays: [{ w: 4, art: room('far1', '#2a78e0', { text: 'Dein Agent\nhat Pause', people: 3 }) }, { w: 1.8, door: true, hex: 0x0a3f94 }, { w: 4.6, art: room('far2', '#1b62c8', { people: 5 }) }], fascia: { h: 1.3, hex: 0x0b5cd6, art: cloud, aw: 3.2, x: -3.4 } });
  f.sign(5.6, 0.9, 2.4, 3.75, 0.36, words('Farceforce House', '#0b5cd6', '#fff'), { glow: 1 }); guests(f, -1, 4);
  f = at('lodge');
  shopFront(f, { w: 8, h: 3, hex: 0x0b5cd6, glow: 0.3, bays: [{ w: 4, art: room('lod', '#e07fb0', { text: 'Lodge', people: 3 }) }, { w: 1.6, door: true, hex: 0x0a3f94 }] });
  f.box(5, 4.6, 0.16, 0, 3.15, 0.1, 0x20222a); f.sign(4.8, 4.4, 0, 5.45, 0.19, agents, { glow: 1.2 });
  for (const s of [-1, 1]) { f.rod([s * 1.4, 7.8, 0.1], [s * 1.4, 8.1, 1], 0.025, 0x222222); f.box(0.4, 0.14, 0.24, s * 1.4, 8, 1.05, 0x222222); }
}

/** The Doom (the long red box of glass on cream slabs), its kiosk with free coffee before it */
function doom(set, on) {
  if (!on) return;
  const q = FRONTS.doom, f = set.at(q.x + Math.sin(q.yaw) * 0.06, q.z + Math.cos(q.yaw) * 0.06, q.yaw), w = 38;
  f.box(w, 4.1, 0.4, 0, -0.6, 0.2, 0xede3d3, { glow: 0.2 });
  const red = (i, k) => [0xa3121f, 0x7c0f2c, 0xc21f2c, 0x5e1440, 0x8f1530][(i * 3 + k * 2 + (i * k) % 3) % 5];
  for (let i = 0; i < 19; i++) for (let k = 0; k < 2; k++) f.box(1.94, 1.82, 0.5, -w / 2 + 1 + i * 2, 3.5 + k * 1.86, 0.3, red(i, k), { glow: 0.55 });
  f.box(w, 0.1, 0.62, 0, 3.44, 0.3, 0x2a1016); f.box(w, 0.1, 0.62, 0, 7.2, 0.3, 0x2a1016);
  for (let i = 0; i < 15; i++) if (i !== 2 && i !== 3) f.box(0.6, 2.6, 0.1, -w / 2 + 1.4 + i * 2.5, 0.35, 0.4, 0xa00f1e, { glow: 0.8 });
  // the portal in gold
  f.box(3.8, 3.5, 0.5, -w / 2 + 7.7, 0, 0.36, 0xb98a3c, { glow: 0.35 }); f.box(2.6, 2.8, 0.1, -w / 2 + 7.7, 0.02, 0.6, 0x2a1016); f.box(2.3, 2.6, 0.06, -w / 2 + 7.7, 0.04, 0.65, 0xffc27a, { glow: 0.8 });
  f.sign(9.5, 1.7, -w / 2 + 8, 5.35, 0.62, words('THE DOOM', '#7c0f2c', '#fff', { weight: 900, sub: 'Weltuntergang mit Apéro' }), { glow: 1.1 }); f.sign(7, 1.3, w / 2 - 6, 5.35, 0.62, words('Panel 14 Uhr:\nWird schon', '#7c0f2c', '#fff'), { glow: 1.1 });
  f.solid(w, 7.3, 0.7, 0, 0.3); guests(f, -w / 2 + 9.6, 5);
  const k = f.at(3, 2.15, 0);
  k.box(2.5, 2.8, 1.5, 0, 0, 0, 0xf3f1ec, { glow: 0.25 }); k.box(1.7, 1, 0.06, 0, 1.15, 0.76, 0xffcf8c, { glow: 1 }); k.box(1.9, 0.06, 0.4, 0, 1.1, 0.9, WOOD); k.sign(2.1, 0.42, 0, 2.45, 0.77, words('Gratis-Kafi bis zum Ende', '#1f7fc4', '#fff'), { glow: 1 }); k.solid(2.5, 2.8, 1.5, 0, 0);
  const from = set.crowd.length;
  for (let i = 0; i < 8; i++) k.person(1.7 + i * 0.6, 0.35 + (i % 2) * 0.35, -1.57, { kind: 'delegate', pose: i % 3 ? 'stand' : 'phone' });
  k.person(0, 0.2, 0, { kind: 'summer', y: 0.12, keep: true }); for (const p of set.crowd.slice(from)) p.hours = [8, 22];
}

/** Beta: a flat box all in royal blue beside the Kirchner Museum, bays of clear glass, a robot's arm that pours the coffee */
function betaHouse(set, on) {
  const f = set.at(-189.6, -526.6, -2.56), w = 18, d = 6, h = 4;
  if (!on) return shell(f, w, h, { deep: d });
  const B = 0x16307e, b = d / 2;
  f.box(w, 1, d, 0, -0.5, -b, B); f.box(w + 0.4, 1.2, d + 0.4, 0, 2.95, -b, B, { glow: 0.3 }); f.box(w + 0.2, 0.08, d + 0.2, 0, 4.15, -b, 0xf2f5f8);
  for (const [x, z] of [[-w / 2, -b], [w / 2, -b]]) f.box(0.2, 3, d, x, 0, z, B); f.box(w, 3, 0.2, 0, 0, -d, B);
  for (let i = 0; i <= 8; i++) f.box(0.14, 2.5, 0.16, -w / 2 + w * i / 8, 0.45, 0, B);
  for (let i = 0; i < 8; i++) { const x = -w / 2 + w * (i + 0.5) / 8; if (i === 5) { f.box(1.9, 2.5, 0.05, x, 0.46, -0.05, 0x0d1c4d); f.box(1.6, 2.3, 0.04, x, 0.48, 0, 0xffe2b5, { glow: 0.7 }); f.box(2.2, 0.23, 1, x, 0, 0.5, 0x24408f).box(2.2, 0.45, 0.5, x, 0, 0.25, 0x24408f); } else f.sign(w / 8 - 0.14, 2.45, x, 1.7, 0.02, room(`beta${i % 3}`, ['#dfe6f2', '#c7d3ea', '#dfe6f2'][i % 3], { text: ['Immer noch\nin der Beta', '', 'Du gefällst\n0 Personen'][i % 3], fg: '#16307e', people: 3, deep: '#7f8fb5' }), { glow: 0.85 }); }
  f.box(3, 4.6, 0.35, -w / 2 + 0.4, 0, 0.35, B, { glow: 0.3 }); f.sign(2.6, 1.3, -w / 2 + 0.4, 3.3, 0.54, beta, { glow: 1 });
  f.solid(w, 4, d, 0, -b); guests(f, 3.6, 5);
  // the kiosk of light spruce
  const k = f.at(w / 2 + 3.2, 0.2, -0.2);
  k.box(3.6, 0.5, 1.8, 0, 2.5, -0.6, 0xd9c49a); k.box(3.6, 1.05, 0.2, 0, 0, 0.2, 0x24408f); k.box(3.6, 2.5, 0.1, 0, 0, -1.45, 0xd9c49a, { glow: 0.4 }); for (const s of [-1, 1]) k.box(0.2, 2.5, 1.8, s * 1.7, 0, -0.6, 0xd9c49a);
  k.box(3.7, 0.05, 0.5, 0, 1.05, 0.2, WOOD); k.sign(2.6, 0.4, 0, 2.75, 0.31, words('Roboter-Kafi (Beta)', '#16307e', '#fff'), { glow: 1 }); k.solid(3.6, 2.6, 1.9, 0, -0.6);
  k.cyl(0.13, 0.1, 0.25, 0.5, 1.1, -0.3, 0xf3f5f7).rod([0.5, 1.35, -0.3], [0.15, 1.85, -0.2], 0.05, 0xf3f5f7).rod([0.15, 1.85, -0.2], [-0.25, 1.5, 0.05], 0.04, 0xf3f5f7).ball(0.08, 0.15, 1.85, -0.2, 0x2f6fe0).cyl(0.04, 0.05, 0.12, -0.27, 1.32, 0.07, 0xffffff);
}

/** Palantiri Eyes: a low house of brown slats on the last plot before the church, that looks back at whoever looks */
function eyes(set, on) {
  const f = set.at(-103.2, -611.2, -2.78, set.ground(-104.6, -615)), w = 25, d = 7, h = 4.4; // (level with the pavement, the slope behind it falls away)
  if (!on) return shell(f, w, h, { deep: d });
  f.box(w, h, d - 0.2, 0, -0.1, -d / 2 - 0.1, 0x2c1d16).box(w - 0.6, 5, d - 0.8, 0, -5.05, -d / 2, 0x6f7478);
  const brown = [0x4a2e22, 0x5a3626, 0x8a4a30, 0x52301f];
  for (let i = 0; i < 12; i++) f.box(w + 0.1, 0.08, 0.1, 0, 2.72 + i * 0.145, 0.02, brown[i % 4], { glow: 0.3 });
  for (let i = 0; i < 12; i++) { const x = -w / 2 + 6.6 + i * 1.5; if (i === 3) continue; f.box(1.4, 2.6, 0.08, x, 0.02, -0.02, 0x101113); f.sign(1.24, 2.42, x, 1.32, 0.03, room(`eye${i % 3}`, ['#3a2a1f', '#50382a', '#2f2520'][i % 3], { people: 1 + (i % 2), text: i % 5 === 1 ? 'Wir wissen,\nwo du parkierst' : '', fg: '#e9c79a' }), { glow: 0.75 }); }
  f.box(1.6, 2.6, 0.12, -w / 2 + 11.1, 0.02, 0, 0xa9502c, { glow: 0.25 }); f.box(2.6, 0.12, 1.3, -w / 2 + 11.1, 2.65, 0.6, BLACK);
  // the corner towards the congress: the slats turned askew on their facets, the eye lit on them
  for (let i = 0; i < 17; i++) f.box(0.1, 4.7, 0.12, -w / 2 + 0.2 + i * 0.32, -0.15, 0.08 - Math.abs(i - 6) * 0.02, brown[(i * 3) % 4], { roll: -0.3, glow: 0.45 });
  f.sign(4.4, 0.9, -w / 2 + 3, 3.2, 0.28, eye('#4a2e22', '#fff'), { glow: 1.2 });
  f.solid(w, h + 5, d, 0, -d / 2, { y: -5 }); guests(f, -w / 2 + 12.4, 4);
  for (const x of [-3, 0.5, 4, 7.5]) f.cyl(0.32, 0.38, 0.5, x + 3, 0, 0.8, 0x7e8184).cyl(0.36, 0.02, 1.4, x + 3, 0.45, 0.8, 0x27452e, { seg: 9 });
  // two cameras on a mast turn after you
  const m = f.at(-w / 2 - 0.8, 0.6, 0); m.cyl(0.06, 0.05, 4.6, 0, 0, 0, 0x2a2d31, { seg: 8 });
  const head = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.5).translate(0, 0, 0.12), new THREE.MeshStandardNodeMaterial({ color: 0xe9ebec, roughness: 0.5 })), lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 12).rotateX(Math.PI / 2).translate(0, 0, 0.4), new THREE.MeshStandardNodeMaterial({ color: 0x220000, emissive: 0xff2010, emissiveIntensity: 1.6 }));
  head.add(box, lens); head.position.set(m.x, m.y + 4.7, m.z); set.group.add(head);
  set.updates.push((dt, { player }) => { const p = player?.position || player; if (!p) return; const dx = p.x - head.position.x, dz = p.z - head.position.z, r = Math.hypot(dx, dz); head.visible = r < 140; if (r < 60) head.rotation.set(Math.atan2(head.position.y - p.y - 1.5, r), Math.atan2(dx, dz), 0, 'YXZ'); });
  set.disposals.push(() => { for (const o of [box, lens]) { o.geometry.dispose(); o.material.dispose(); } });
}

/** The English Church in the 'Murica's cloths, white tents at its porch, red rope */
function church(set, on) {
  const f = set.at(-70.6, -644.9, 0.39);
  if (!on) return;
  [[-6.7, 'eagle'], [-2.4, 'burger'], [1.9, 'eagle'], [6.2, 'burger']].forEach(([x, kind]) => { f.box(2.6, 4, 0.05, x, 0.35, 0.32, 0x10141f); f.sign(2.5, 3.9, x, 2.32, 0.36, murica(kind), { glow: 0.8 }); f.box(0.34, 0.2, 0.3, x, 0, 1.3, 0x1a1c1f); f.box(0.26, 0.02, 0.2, x, 0.2, 1.3, 0xff3a2a, { glow: 1.4 }); });
  const p = set.at(-84.6, -632.6, 0.39);
  pagoda(p, { s: 4.6, eave: 2.4, peak: 4.4, wall: WHITE, open: ['front', 'back'] });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { p.cyl(0.03, 0.03, 0.95, s * 1.1, 0, 2.8 + i * 0.9, 0xd8dcdf, { seg: 7 }); if (i) p.rod([s * 1.1, 0.88, 1.9 + i * 0.9], [s * 1.1, 0.88, 2.8 + i * 0.9], 0.025, 0xb3202c); }
  p.person(-1.6, 3.2, 0, { kind: 'agent', keep: true }); p.person(1.6, 3.2, 0, { kind: 'agent', keep: true }); guests(p.at(0, 6.4, 0), 0, 6);
}

/** The block across from the Congress Centre: SAPperlot, Macrosoft; Blabla & Company, Sandland; and round the corner Gloomberg and Googol */
function congressSide(set, on) {
  if (!on) return;
  const at = (k, out = 0.06) => { const q = FRONTS[k]; return set.at(q.x + Math.sin(q.yaw) * out, q.z + Math.cos(q.yaw) * out, q.yaw); };
  let f = at('sapperlot');
  // a frame of white concrete two floors high, the upper one a little out, eight square windows on each
  f.box(22, 0.4, 0.9, 0, 6.55, 0.45, 0xeceeed); f.box(22, 0.55, 0.9, 0, 3.05, 0.45, 0xeceeed); f.box(22, 0.8, 0.4, 0, -0.5, 0.2, 0xd8dad8);
  for (let i = 0; i <= 8; i++) { f.box(0.35, 3, 0.8, -10.82 + i * 2.705, 3.55, 0.42, 0xeceeed, { glow: 0.2 }); f.box(0.35, 2.8, 0.3, -10.82 + i * 2.705, 0.25, 0.2, 0xd8dad8, { glow: 0.2 }); }
  for (let i = 0; i < 8; i++) { const x = -9.47 + i * 2.705; f.sign(2.36, 2.95, x, 5.05, 0.5, room(`sap${i % 3}`, ['#3f7fc0', '#e3e6ea', '#4a4fb0'][i % 3], { people: 2 + (i % 3), deep: '#28313d' }), { glow: 0.8 }); if (i !== 4) f.sign(2.36, 2.75, x, 1.65, 0.16, room(`sap${(i + 1) % 3}`, '#3f7fc0'), { glow: 0.8 }); else { f.box(2.2, 2.75, 0.08, x, 0.28, 0.12, 0x1c2128); f.box(1.9, 2.55, 0.04, x, 0.3, 0.18, 0xffe2b5, { glow: 0.8 }); } }
  f.sign(8.6, 0.5, -4, 3.32, 0.915, words('SAPperlot House in Davos', '#eceeed', '#15181a'), { glow: 0.5 }); f.sign(1.7, 0.85, 9.6, 6.9, 0.94, words('SAPperlot', '#1d7fc9', '#fff', { weight: 900 }), { glow: 1 }); f.box(1.7, 0.85, 0.1, 9.6, 6.475, 0.88, 0x1d7fc9);
  f.solid(22, 7, 0.9, 0, 0.45); guests(f, 2.6, 6);
  f = at('macro');
  shopFront(f, { w: 18, h: 3.2, hex: 0x84888b, bays: [{ w: 4, art: room('mac1', '#d6dde3', { text: 'Kopilot sucht\nPilot', fg: '#3b4046', people: 3, deep: '#6f7a83' }) }, { w: 1.8, door: true }, { w: 4, art: room('mac2', '#c9d6e0', { people: 5, deep: '#6f7a83' }) }, { w: 4, art: room('mac3', '#d6dde3', { text: 'Neu starten?', fg: '#3b4046', people: 2, deep: '#6f7a83' }) }] });
  for (let i = 0; i < 37; i++) f.box(0.14, 3.1, 0.34, -9 + i * 0.5, 3.2, 0.17, 0x9a9ea1); f.box(2.7, 2.3, 0.2, -3, 3.6, 0.44, 0xdfe3e5); f.sign(2.6, 2.2, -3, 4.75, 0.55, updating, { glow: 1.3 }); f.box(2.3, 3.1, 0.2, 5, 3.3, 0.44, 0xdfe3e5); f.sign(2.2, 3, 5, 4.85, 0.55, peaks, { glow: 1.1 });
  guests(f, -3, 4);
  f = at('blabla');
  f.box(32, 0.95, 0.3, 0, 2.95, 0.15, 0x15171a); f.sign(11, 0.85, -6, 3.42, 0.32, words('Blabla & Company · Glashaus', '#15171a', '#fff', { weight: 500 }), { glow: 1 }); f.sign(9, 0.85, 7, 3.42, 0.32, words('Wer im Glashaus sitzt, verrechnet Stunden', '#15171a', '#d98b5a', { weight: 500 }), { glow: 1 }); guests(f, -2, 5);
  f = at('sand');
  shopFront(f, { w: 17, h: 3.4, hex: 0xb8b2a3, bays: [{ w: 3.6, art: peaks }, { w: 2, door: true, hex: 0x146b5c }, { w: 3.6, art: room('san1', '#146b5c', { text: 'Skifahren ohne\nSchnee: läuft', people: 4 }) }, { w: 3.6, art: peaks }], fascia: { h: 0.9, hex: 0x146b5c, art: words('SANDLAND HOUSE', '#146b5c', '#f1e3c2') } });
  for (let i = 0; i < 5; i++) flag(f.at(-7 + i * 3.5, 3.4), { key: `sandflag-${i % 2}`, ppm: 34, draw(g, W, H) { const c = g.createLinearGradient(0, 0, 0, H); c.addColorStop(0, i % 2 ? '#146b5c' : '#1746c9'); c.addColorStop(1, '#22b3a6'); g.fillStyle = c; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; g.font = `700 ${W * 0.4}px ${SANS}`; g.fillText('Sandland 2099', 0, 0, H * 0.8); g.restore(); } }, { pole: 5.4, w: 1, h: 3.4, banner: true });
  // Gloomberg: green glass round the ground floor, letters as tall as the panes, two black boxes with the name
  f = at('gloom');
  f.box(18.6, 0.5, 0.3, 0, -0.45, 0.15, 0x3a3532); f.sign(18.2, 3.1, 0, 1.62, 0.2, gloomGlass, { glow: 0.9 }); for (let i = 0; i <= 7; i++) f.box(0.08, 3.15, 0.1, -9.2 + i * 2.63, 0.05, 0.22, 0xb9c4be);
  f.box(18.7, 0.4, 0.4, 0, 3.2, 0.2, 0x15181a); for (const x of [-6.4, 2.4]) { f.box(3.6, 1.3, 0.3, x, 3.65, 0.2, 0x0f1113); f.sign(3.5, 1.2, x, 4.3, 0.36, words('Gloomberg\nHouse', '#0f1113', '#fff', { align: 'left' }), { glow: 1.1 }); }
  f.sign(16, 0.34, 0, 3.4, 0.41, words('+++ Kurse fallen +++ Stimmung auch +++ Apéro hält sich stabil +++ Gipfeli +4,2 % +++', '#15181a', '#ffb53a', { weight: 700 }), { glow: 1.6 });
  f.solid(18.6, 3.4, 0.35, 0, 0.15); guests(f, 3, 5);
}

/** Tents, bar tables and heaters on the terrace over the Belvédère's wall and before the Loft */
function terrace(set, on) {
  if (!on) return;
  const f = set.at(-209.4, -536.8, 0.51);
  standing(f.at(-14, 5.4), 5, 8, 2.4, { kind: 'delegate', poses: ['stand', 'drink', 'phone'], turn: 3 });
  for (const x of [-12, -17]) { barTable(f.at(x, 5), { n: 3, kind: 'delegate', cloth: 0xffffff }); heater(f.at(x + 1.6, 4.4)); }
}

export function houses(set, on) {
  shops(set, on); doom(set, on); betaHouse(set, on); eyes(set, on); church(set, on); congressSide(set, on); terrace(set, on);
  if (!on) for (const [x, z, yaw] of [[-586, -64, 1.28], [-372, -376, 0.8], [448, -770, 0.8]]) container(set.at(x, z, yaw + Math.PI / 2), { hex: 0xb8432f });
  if (on) barriers(set, [[-91.5, -634.5], [-79.5, -629.8]], { gap: (k) => k === 2 });
}
export const googolBoard = (f) => { f.box(6.4, 2.4, 0.2, 0, 3.1, 0.1, 0xffffff); f.sign(6.2, 2.2, 0, 4.3, 0.22, googol, { glow: 1.2 }); };
