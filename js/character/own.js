// js/character/own.js
// The player's own person, put together in the menu (js/character/editor.js): kept in this browser under the figure's key
// (js/storage-keys.js KEYS.figure, so it goes with the account's cloud save) as a whole description (js/character/spec.js)
// where one of the six ready-made figures is only an id. And what the player wears for a sport. No three.js, no DOM.
import { KEYS } from '../storage-keys.js';
import { QUALITY } from '../quality.js';
import { person } from './spec.js';
import { OUTFITS } from './wardrobe.js';

/** What one dresses for: everyday clothes, and those that go on with skis, on the track and on a bicycle */
export const OCCASIONS = ['everyday', 'ski', 'nordic', 'bike'];
const SPORTS = OCCASIONS.slice(1);

/** Any description as the player's own: a grown-up, whole, with the sports' clothes they chose themselves */
export function ownPerson(o) {
  const p = person({ ...o, body: o?.body === 'man' ? 'man' : 'woman' }), sport = {};
  for (const k of SPORTS) if (o?.sport?.[k] && typeof o.sport[k] === 'object') sport[k] = person({ ...p, outfit: o.sport[k] }).outfit;
  return { ...p, height: Math.min(1.95, Math.max(1.55, p.height)), sport };
}

/** The one kept in this browser, or null: a ready-made figure (or none) was chosen */
export function readOwn() {
  if (QUALITY.playerModel) return null;
  try { const o = JSON.parse(localStorage.getItem(KEYS.figure)); return o && typeof o === 'object' && !Array.isArray(o) && o.body ? ownPerson(o) : null; } catch { return null; }
}
export function rememberOwn(o) {
  try { localStorage.setItem(KEYS.figure, JSON.stringify(ownPerson(o))); } catch { /* storage is optional */ }
}

const mixed = (hex, to, k) => [16, 8, 0].reduce((s, b) => s | (Math.round(((hex >> b) & 255) * (1 - k) + ((to >> b) & 255) * k) << b), 0);
/** What a player wears for `occasion`: their own choice, else sports clothes in the colours of their everyday ones; board: on a snowboard, trail: on a mountain bike */
export function outfitFor(p, occasion, { board = false, trail = false, gloves = false } = {}) {
  const w = p.outfit, own = p.sport?.[occasion], main = w.topColours[0], second = mixed(main, 0x0c0e12, 0.62);
  if (occasion === 'snowshoe') return { ...w, shoes: 'hikingShoes', shoeColours: OUTFITS.herbst.shoeColours, gloves: w.gloves ?? 0x1d2023 }; // (their own clothes, in hiking boots and gloves)
  if (occasion === 'water') return { ...OUTFITS.wasser, topColours: [OUTFITS.wasser.topColours[0], main] }; // (a wetsuit with a stripe of their colour)
  if (!SPORTS.includes(occasion)) return w;
  if (occasion === 'bike' && gloves) { const o = outfitFor(p, occasion); return { ...o, gloves: o.gloves ?? 0x1d2023 }; }
  if (occasion === 'bike') return own || (w.hat === 'cap' ? w : { ...w, hat: trail ? 'mtbHelmet' : 'bikeHelmet', hatColours: OUTFITS[trail ? 'mountainbike' : 'velo'].hatColours });
  if (occasion === 'nordic') return own || { ...OUTFITS.langlauf, topColours: [main, mixed(main, 0xffffff, 0.62), 0xffffff], hatColours: [mixed(main, 0xffffff, 0.62), 0xffffff] };
  const ski = own || { ...OUTFITS.ski, topColours: [main, second, 0xffffff], hatColours: [0xf2f3f1, 0xf07a1a] };
  return board && ski.shoes === 'skiBoots' ? { ...ski, shoes: 'snowboardBoots', shoeColours: OUTFITS.snowboard.shoeColours } : ski;
}
