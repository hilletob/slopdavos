import { heater } from './event-kit.js';
import { logoImage } from './logos.js';

// js/event-craft-beer.js
// The stand of Davoser Craft Beer at the year's events (the brewery itself: js/craft-beer-brewery.js): a navy canopy with
// the yellow lettering on its valance, the counter with the Wildmannli and three taps, kegs and crates behind it, the
// price board, oak barrels to stand at. Brewery, logo and beers are real, the prices are the game's.

const NAVY_CSS = '#14295c', YELLOW_CSS = '#f2cf2b', NAVY = 0x17387f, YELLOW = 0xf2cf2b, OAK = 0x9a6636, HOOP = 0x3a3d41, KEG = 0xb9bfc4;
const files = { wide: 'davoser-craft-beer.png', emblem: 'davoser-craft-beer-emblem.png' }, images = {};
/** Fetches the logo's files once; a set's atlas is drawn again when they have come (js/event-kit.js, `when`) */
const when = () => Promise.all(Object.entries(files).map(async ([k, file]) => { images[k] = await logoImage({ file }); }));

function fit(g, img, x, y, w, h) {
  const k = Math.min(w / img.width, h / img.height);
  g.imageSmoothingQuality = 'high'; g.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k);
}
const ground = (g, W, H) => { g.fillStyle = NAVY_CSS; g.fillRect(0, 0, W, H); };
function drawWide(g, W, H) {
  ground(g, W, H);
  if (images.wide) return fit(g, images.wide, W * 0.04, H * 0.1, W * 0.92, H * 0.8);
  g.fillStyle = YELLOW_CSS; g.font = `800 ${Math.min(H * 0.5, W * 0.085)}px Helvetica, Arial, sans-serif`; g.fillText('DAVOSER CRAFT BEER', W / 2, H * 0.53, W * 0.92);
}
function drawEmblem(g, W, H) { ground(g, W, H); if (images.emblem) fit(g, images.emblem, W * 0.12, H * 0.08, W * 0.76, H * 0.84); }
// What they brew, by the names in the brewery's own shop (davosercraftbeer.ch, December 2026); the last one by the season
const BEERS = ['Blonde', 'Mountain Pale Ale', 'IPA', 'Sunset Amber'];
const drawPrices = (season) => (g, W, H) => {
  ground(g, W, H);
  g.strokeStyle = YELLOW_CSS; g.lineWidth = W * 0.02; g.strokeRect(W * 0.04, W * 0.04, W * 0.92, H - W * 0.08);
  if (images.emblem) fit(g, images.emblem, W * 0.32, H * 0.05, W * 0.36, H * 0.24);
  const font = (k, weight = 700) => { g.font = `${weight} ${W * k}px Helvetica, Arial, sans-serif`; };
  g.fillStyle = '#fff'; font(0.105);
  [...BEERS, season].forEach((name, i) => g.fillText(name, W / 2, H * (0.35 + i * 0.082), W * 0.84));
  g.fillStyle = YELLOW_CSS; g.fillRect(W * 0.12, H * 0.735, W * 0.76, W * 0.012); font(0.1, 800);
  [['Stange', '5.–'], ['Kübel', '8.–'], ['Depot', '2.–']].forEach(([a, b], i) => { const y = H * (0.785 + i * 0.07); g.textAlign = 'left'; g.fillText(a, W * 0.14, y); g.textAlign = 'right'; g.fillText(b, W * 0.86, y); });
  g.textAlign = 'center';
};
/** The logo as `art` of js/event-kit.js: the wide one (4 : 1), in the middle of a long band, the emblem (square), the price board (2 : 3) */
export const CRAFT_BEER_LOGO = { key: 'craft-beer', ppm: 230, draw: drawWide, when }, CRAFT_BEER_BAND = { key: 'craft-beer-band', ppm: 130, draw: drawWide, when }, CRAFT_BEER_EMBLEM = { key: 'craft-beer-emblem', ppm: 130, draw: drawEmblem, when };
const PRICES = { key: 'craft-beer-prices', ppm: 260, draw: drawPrices('Bündner Arvenbier'), when }, PRICES_WINTER = { ...PRICES, key: 'craft-beer-prices-winter', draw: drawPrices('Bündner Winterbier') };

/** An oak barrel on end with its hoops, h m high */
function barrel(f, x, z, h = 1.02) {
  f.cyl(0.29, 0.36, h / 2, x, 0, z, OAK, { seg: 14 }).cyl(0.36, 0.29, h / 2, x, h / 2, z, OAK, { seg: 14 });
  for (const [y, r] of [[0.05, 0.31], [0.3, 0.355], [h - 0.35, 0.355], [h - 0.1, 0.31]]) f.cyl(r, r, 0.05, x, y, z, HOOP, { seg: 14 });
}
/** The brewery's crate of bottles */
function crate(f, x, y, z) {
  f.box(0.4, 0.24, 0.3, x, y, z, NAVY);
  for (let i = 0; i < 6; i++) f.cyl(0.03, 0.03, 0.06, x - 0.13 + (i % 3) * 0.13, y + 0.23, z - 0.07 + (i >> 1 > 0 && i > 2 ? 0.14 : 0), YELLOW, { seg: 5 });
}

/**
 * The stand on the frame `f`, its counter to +z, 3.6 m square with 2.6 m before it for the barrels.
 * `on`: people there (the landlords, those who drink); `barrels`: places [x, z] of the oak barrels; `keeper`: what the landlords wear.
 */
export function craftBeerStand(f, { on = true, barrels = [[-1.5, 3.7], [1.6, 3.9]], kind = undefined, keeper = 'landlord', board = [2.35, 2] } = {}) {
  const s = 3.6, a = s / 2, H = 2.35, peak = 3.5, winter = f.set.winter, ring = [[-a, a], [a, a], [a, -a], [-a, -a]];
  // the canopy: four slopes, navy and yellow by turns, the valance with the lettering on three sides
  ring.forEach(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % 4], k = 1.08;
    f.face([[x0 * k, H, z0 * k], [x1 * k, H, z1 * k], [0, peak, 0]], NAVY, { glow: 0.12 });
    if (winter) f.face([[x0 * 0.8, H + 0.42, z0 * 0.8], [x1 * 0.8, H + 0.42, z1 * 0.8], [0, peak + 0.12, 0]], 0xf4f7fa);
    f.face([[x0 * k, H - 0.5, z0 * k], [x1 * k, H - 0.5, z1 * k], [x1 * k, H, z1 * k], [x0 * k, H, z0 * k]], NAVY, { glow: 0.12 });
    f.box(0.09, H, 0.09, x0 * 0.97, 0, z0 * 0.97, YELLOW);
  });
  f.ball(0.09, 0, peak + (winter ? 0.16 : 0.04), 0, YELLOW, { seg: 8, rings: 6 });
  for (const yaw of [0, Math.PI / 2, -Math.PI / 2]) f.sign(1.92, 0.48, Math.sin(yaw) * (a * 1.08 + 0.02), H - 0.25, Math.cos(yaw) * (a * 1.08 + 0.02), CRAFT_BEER_LOGO, { yaw, glow: 0.9 });
  // the back wall with the emblem, seen from behind too
  f.box(s - 0.2, H - 0.45, 0.06, 0, 0, -a + 0.06, NAVY).sign(1.1, 1.1, 0.95, 1.3, -a + 0.11, CRAFT_BEER_EMBLEM, { glow: 0.7 }).sign(2.8, 0.7, 0, 1.15, -a + 0.01, CRAFT_BEER_LOGO, { yaw: Math.PI, glow: 0.4 });
  // the counter: its front with the logo, the top of oak, the tower with three taps, glasses
  f.box(s - 0.25, 1, 0.62, 0, 0, a - 0.35, NAVY).box(s - 0.05, 0.06, 0.8, 0, 1, a - 0.33, OAK).sign(2.8, 0.7, 0, 0.52, a - 0.02, CRAFT_BEER_LOGO, { glow: 0.6 });
  const top = 1.06, z = a - 0.4;
  for (const x of [-1.05, -0.35]) f.cyl(0.04, 0.04, 0.42, x, top, z, KEG, { seg: 8 });
  f.box(0.95, 0.11, 0.11, -0.7, top + 0.4, z, KEG).box(0.95, 0.03, 0.26, -0.7, top, z + 0.05, 0x6d7378);
  for (let i = 0; i < 3; i++) f.box(0.035, 0.2, 0.035, -1 + i * 0.3, top + 0.5, z - 0.02, YELLOW).cyl(0.014, 0.014, 0.1, -1 + i * 0.3, top + 0.31, z + 0.09, 0xd9dde0, { seg: 5 });
  for (let i = 0; i < 9; i++) f.cyl(0.036, 0.042, 0.15, 0.25 + (i % 5) * 0.12, top, z - 0.1 + (i > 4 ? 0.14 : 0), i % 3 ? 0xdde6ea : 0xe3a62c, { seg: 7 });
  crate(f, 1.35, top, z);
  // kegs and crates along the back, a chain of lamps under the canopy
  for (let i = 0; i < 4; i++) f.cyl(0.2, 0.2, 0.56, -1.4 + i * 0.44, 0, -a + 0.4, KEG, { seg: 12 }).cyl(0.205, 0.205, 0.05, -1.4 + i * 0.44, 0.24, -a + 0.4, NAVY, { seg: 12 });
  for (let i = 0; i < 5; i++) crate(f, 0.75 + (i % 2) * 0.45, Math.floor(i / 2) * 0.25, -a + 0.4);
  for (let i = 0; i <= 7; i++) f.ball(0.045, -a + 0.1 + (s - 0.2) * i / 7, H - 0.56, a * 0.98, 0xffd9a0, { glow: 1.1, seg: 6, rings: 4 });
  f.solid(s - 0.05, 1.1, 0.8, 0, a - 0.33).solid(s, H, 0.3, 0, -a + 0.2);
  for (const e of [-1, 1]) f.solid(0.15, H, s, e * a, 0);
  // the price board on its two legs
  if (board) { const b = f.at(board[0], board[1], -0.3); b.box(0.86, 1.26, 0.04, 0, 0.06, -0.04, 0x8f959a, { pitch: -0.12 }).sign(0.8, 1.2, 0, 0.7, 0, winter ? PRICES_WINTER : PRICES, { pitch: -0.12, glow: 0.6 }).rod([-0.36, 0.95, -0.08], [-0.36, 0, -0.5], 0.02, 0x8f959a).rod([0.36, 0.95, -0.08], [0.36, 0, -0.5], 0.02, 0x8f959a).solid(0.9, 1.2, 0.5, 0, -0.2); }
  // the barrels, whoever stands at them, the landlords
  for (const [x, z1] of barrels) {
    const b = f.at(x, z1); barrel(b, 0, 0); b.cyl(0.4, 0.4, 0.045, 0, 1.02, 0, OAK, { seg: 16 }).solid(0.7, 1.05, 0.7, 0, 0);
    for (let i = 0; i < 3; i++) { const t = i * 2.1 + x; b.cyl(0.034, 0.04, 0.14, Math.sin(t) * 0.22, 1.065, Math.cos(t) * 0.22, 0xe3a62c, { seg: 7 }).cyl(0.041, 0.041, 0.03, Math.sin(t) * 0.22, 1.2, Math.cos(t) * 0.22, 0xf8f4e6, { seg: 7 }); if (on) b.person(Math.sin(t) * 0.8, Math.cos(t) * 0.8, t + Math.PI, { kind, pose: i === 1 ? 'stand' : 'drink' }); }
  }
  if (winter) heater(f.at(-2.5, 2.3));
  if (!on) return f;
  for (const x of [-0.75, 0.7]) f.person(x, 0.55, x < 0 ? 0.1 : -0.1, { kind: keeper, keep: x < 0 });
  f.person(-0.5, a + 0.75, Math.PI, { kind, pose: 'drink', keep: true }).person(0.45, a + 0.8, Math.PI + 0.2, { kind, pose: 'stand' });
  return f;
}
