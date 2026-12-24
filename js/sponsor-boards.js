import * as THREE from 'three/webgpu';
import { N, inK } from './kraftwerk-signal.js';
import { NETNODE_LETTERS } from './netnode-logo-data.js';
import { SCHLUSSGANG_LOGO, SCHLUSSGANG_SIZE } from './schlussgang-logo-data.js';

// js/sponsor-boards.js
// NETNODE and Kraftwerk AI, the user's own companies, advertise at every sporting event in the game (his rule of December
// 2026; the other sponsors are made up): their boards, flags and logos in one place. For the events' sets as `art` of
// js/event-kit.js (barriers(set, line, { banner: withSponsors([…]) }), f.sign(w, h, x, y, z, NETNODE_BOARD)); for a
// mission's own scene as finished meshes (sponsorBoards()). A new sporting event takes them from here.

export const SPONSOR_FONT = '"Sofia Pro", Outfit, "Avenir Next", Helvetica, Arial, sans-serif', NETNODE_CSS = '#0284c7', AMBER_CSS = '#ffab2e', TILE_CSS = '#221c2b';

/** NETNODE's lettering flat: `across` its share of the width, `y` its middle (share of the height) */
export function drawLogo(g, W, H, { across = 0.8, y = 0.5, colour = '#fff' } = {}) {
  const s = Math.min((W * across) / 145.25, (H * 0.8) / 22.28);
  g.save(); g.translate(W / 2 - 72.625 * s, H * y - 16 * s); g.scale(s, s); g.fillStyle = colour;
  for (const letter of NETNODE_LETTERS) { g.beginPath(); for (const r of letter) { for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](r[i], r[i + 1]); g.closePath(); } g.fill('evenodd'); }
  g.restore();
}
/** Kraftwerk AI's K dot by dot, s wide, its top left at (x, y) */
export function drawMark(g, x, y, s, on = AMBER_CSS, off = '#3a3142') {
  const c = s / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = inK(i, j); if (!k && !off) continue; g.fillStyle = k ? on : off; g.fillRect(x + i * c + c * 0.17, y + j * c + c * 0.17, c * 0.66, c * 0.66); }
}
export function drawNetnode(g, W, H) { g.fillStyle = NETNODE_CSS; g.fillRect(0, 0, W, H); drawLogo(g, W, H, { across: 0.84 }); }
export function drawKraftwerk(g, W, H) {
  g.fillStyle = TILE_CSS; g.fillRect(0, 0, W, H);
  // (the lettering as large as fits beside the K, never squeezed)
  const s = H * 0.86, gap = H * 0.06, room = W - s - gap - H * 0.24;
  g.save(); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle';
  const font = (px) => { g.font = `700 ${px}px ${SPONSOR_FONT}`; return g.measureText?.('Kraftwerk AI')?.width || px * 5.6; };
  const px = H * 0.5 * Math.min(1, room / font(H * 0.5)), text = font(px), left = (W - s - gap - text) / 2;
  g.fillText('Kraftwerk AI', left + s + gap, H * 0.53); g.restore();
  drawMark(g, left, H * 0.07, s, AMBER_CSS, null);
}
/** schlussgang.ch, the portal of Swiss wrestling (its logo by the user's leave): at the Schwinget only */
export function drawSchlussgang(g, W, H) {
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const [w, h] = SCHLUSSGANG_SIZE, wide = W / H > 5, s = Math.min((W * (wide ? 0.6 : 0.9)) / w, (H * (wide ? 0.72 : 0.5)) / h), y = wide ? (H - h * s) / 2 : H * 0.4 - (h * s) / 2;
  g.save(); g.translate(wide ? W * 0.04 : (W - w * s) / 2, y); g.scale(s, s);
  for (const [colour, path] of SCHLUSSGANG_LOGO) { g.fillStyle = colour; g.fill(new Path2D(path)); }
  g.restore();
  g.save(); g.fillStyle = '#c92a2a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * (wide ? 0.42 : 0.24)}px "Open Sans", ${SPONSOR_FONT}`;
  g.fillText('schlussgang.ch', wide ? W * 0.04 + w * s + (W * 0.96 - w * s) / 2 : W / 2, wide ? H * 0.52 : H * 0.8, wide ? W * 0.9 - w * s : W * 0.9); g.restore();
}
const upright = (draw) => (g, W, H) => { g.translate(W / 2, H / 2); g.rotate(-Math.PI / 2); g.translate(-H / 2, -W / 2); draw(g, H, W); };

/** Boards (about 2.4 × 0.84 m) and long ones (6 × 0.9 m and longer) */
export const NETNODE_BOARD = { key: 'sponsor-netnode', ppm: 90, draw: drawNetnode }, KRAFTWERK_BOARD = { key: 'sponsor-kraftwerk', ppm: 90, draw: drawKraftwerk };
export const NETNODE_LONG = { key: 'sponsor-netnode-long', ppm: 60, draw: drawNetnode }, KRAFTWERK_LONG = { key: 'sponsor-kraftwerk-long', ppm: 60, draw: drawKraftwerk };
/** Upright flags (about 1 × 3.4 m) for flag(f, art, { banner: true }) */
export const NETNODE_FLAG = { key: 'sponsor-netnode-flag', ppm: 56, draw: upright(drawNetnode) }, KRAFTWERK_FLAG = { key: 'sponsor-kraftwerk-flag', ppm: 56, draw: upright(drawKraftwerk) };
export const SCHLUSSGANG_BOARD = { key: 'sponsor-schlussgang', ppm: 110, draw: drawSchlussgang }, SCHLUSSGANG_LONG = { key: 'sponsor-schlussgang-long', ppm: 80, draw: drawSchlussgang }, SCHLUSSGANG_FLAG = { key: 'sponsor-schlussgang-flag', ppm: 64, draw: upright(drawSchlussgang) };
/** A row of boards with the two in it: every other board theirs, the event's own between them */
export function withSponsors(own = []) {
  const list = [].concat(own);
  return list.length ? list.flatMap((art, i) => [i % 2 ? KRAFTWERK_BOARD : NETNODE_BOARD, art]).concat(list.length % 2 ? [KRAFTWERK_BOARD, list[0]] : []) : [NETNODE_BOARD, KRAFTWERK_BOARD];
}

/**
 * Boards for a mission's own scene, one mesh for them all: `places` [{ x, y, z (the middle of its foot), yaw (the way it
 * faces), w = 3, h = 0.8, who: 0 NETNODE, 1 Kraftwerk AI (by turns if not given), both: seen from behind too }].
 * `stand`: on two short legs; `glow`: how far they shine by themselves (a hall's own light), 'flat': unlit.
 * Returns the mesh; it goes with the mission's group.
 */
export function sponsorBoards(places, { stand = true, glow = 0 } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 512;
  const g = canvas.getContext('2d');
  [drawNetnode, drawKraftwerk].forEach((draw, i) => { g.save(); g.translate(0, i * 256); g.beginPath(); g.rect(0, 0, 1024, 256); g.clip(); draw(g, 1024, 256); g.restore(); });
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const position = [], normal = [], uv = [];
  const quad = (p, yaw, w, h, y, who, back) => {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), out = back ? -0.03 : 0.03, u = who < 0 ? [0.002, 0.004] : [0, 1], v = who < 0 ? [0.99, 0.995] : [who ? 0.005 : 0.505, who ? 0.495 : 0.995], s = back ? -1 : 1;
    const at = (a, b) => [p.x + a * s * cs + out * sn, p.y + y + b, p.z - a * s * sn + out * cs];
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { position.push(...at((a - 0.5) * w, b * h)); normal.push(sn * s, 0, cs * s); uv.push(u[a], v[b]); }
  };
  places.forEach((p, i) => {
    const { w = 3, h = 0.8, yaw = 0, both = false } = p, who = p.who ?? i % 2, foot = stand ? 0.12 : 0;
    quad(p, yaw, w, h, foot, who, false); quad(p, yaw, w, h, foot, both ? who : -1, true);
    if (stand) for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) for (const back of [false, true]) quad({ x: p.x + x * Math.cos(yaw), y: p.y, z: p.z - x * Math.sin(yaw) }, yaw, 0.08, foot + 0.62, -0.6, -1, back);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const material = glow === 'flat' ? new THREE.MeshBasicNodeMaterial({ map }) : new THREE.MeshStandardNodeMaterial({ map, roughness: 0.55, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}) });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sponsor boards'; mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
/** A board's place on the ground `height(x, z)`: as high as the higher of its two ends */
export function boardPlace(height, x, z, yaw, o = {}) {
  const e = (o.w ?? 3) / 2 - 0.2, cs = Math.cos(yaw), sn = Math.sin(yaw);
  return { x, z, yaw, y: Math.max(height(x + e * cs, z - e * sn), height(x - e * cs, z + e * sn), height(x, z)), ...o };
}
/** Along the inside of an ice rink's boards (its middle at 0, x along it): on both long sides, behind one or both goals */
export function rinkPlaces({ halfL, halfW, corner }, { ends = [-1, 1], step = 6.2, w = 3.2, h = 0.78, y = 0.23 } = {}) {
  const out = [], n = Math.floor((2 * (halfL - corner) - w) / step), half = halfW - corner;
  for (const s of [-1, 1]) for (let i = 0; i <= n; i++) out.push({ x: (i - n / 2) * step, y, z: s * (halfW - 0.05), yaw: s > 0 ? Math.PI : 0, w, h, who: (i + (s > 0 ? 1 : 0)) % 2 });
  for (const s of ends) for (const k of [-1, 1]) out.push({ x: s * (halfL - 0.05), y, z: k * Math.min(half - w / 2, 2.6), yaw: -s * Math.PI / 2, w, h, who: k > 0 ? 1 : 0 });
  return out;
}
