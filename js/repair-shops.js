import { tally } from './play-stats.js';
import { SHOPS_DATA } from './shops-data.js';
import { msg } from './messages.js';
import { francsText } from './economy.js';

// js/repair-shops.js
// Where a damaged vehicle (js/vehicle-damage.js) is put right, and for how much: the town's real garages (js/shops-data.js,
// kind car_repair), each with the place on the nearest road where one stops. js/gta-damage.js has the prompt and the map's
// marks. No three.js: tests/repair-shops.test.mjs.

/** How near the place on the road (m) one has to stand */
export const REPAIR_REACH = 14;
/** At most this fast (m/s) */
export const REPAIR_SPEED = 0.8;
export const PRICE_MIN = 50, PRICE_MAX = 1500;
/** What the tow truck asks on top of the repair */
export const TOW_PRICE = 200;
/** The T3's owner puts it right themself this near (m) one of their homes' doors */
export const YARD_REACH = 30;

const CLASS = { t3: 0.6, quad: 0.35, hatch: 0.6, sedan: 0.75, taxi: 0.75, police: 0.9, suv: 0.9, pv5: 0.85, sport: 1.15, gt: 1.4, truck: 1.3, bus: 1.6, plough: 1.6 };

/** The francs a repair costs: the damage (0..1) by the vehicle's kind (js/vehicle-specs.js dynamicsKind), in tens */
export function repairPrice(total, kind) {
  if (!(total > 0)) return 0;
  const full = (PRICE_MAX - PRICE_MIN) * (CLASS[kind] ?? 0.75);
  return Math.max(PRICE_MIN, Math.min(PRICE_MAX, Math.round((PRICE_MIN + full * total) / 10) * 10));
}

/** The garages: { name, x, z (the house), stop: { x, z } }; `nearest(x, z)` gives the place on the road
 *  (js/city-config.js nearestDrivingPoint) */
export function repairShops(nearest, shops = SHOPS_DATA) {
  const out = [];
  for (const s of shops) {
    if (s.kind !== 'car_repair') continue;
    const at = nearest(s.x, s.z);
    if (at) out.push({ name: s.name.replace(/\s+(GmbH|AG|GMBH)$/, ''), x: s.x, z: s.z, stop: { x: at.x, z: at.z } });
  }
  return out;
}
/** The garage whose stop is within reach of (x, z), or null */
export function shopAt(shops, x, z, reach = REPAIR_REACH) {
  let best = null, bestD = reach;
  for (const s of shops) { const d = Math.hypot(s.stop.x - x, s.stop.z - z); if (d <= bestD) { best = s; bestD = d; } }
  return best;
}

/** Pays for a repair out of `wallet` (js/economy.js): 'free' | 'paid' | 'poor' */
export function payRepair(wallet, price) {
  if (!(price > 0)) return 'free';
  if (!wallet?.spend?.(price)) return 'poor';
  tally('repairs', price);
  return 'paid';
}

export const repairText = (price) => (price > 0 ? msg('Repair · {fr}', 'Reparieren · {fr}', { fr: francsText(price) }) : msg('Repair · free', 'Reparieren · gratis'));
/** The tow truck for a car on its side: only back onto its wheels */
export const rightText = (price) => (price > 0 ? msg('Tow truck: back on its wheels · {fr}', 'Abschleppdienst: aufstellen · {fr}', { fr: francsText(price) }) : msg('Tow truck: +{s} s', 'Abschleppdienst: +{s} s', { s: TOW_S }));
/** What the tow truck costs in a mission: time (s), no money */
export const TOW_S = 20;
export const towText = (price) => msg('Tow and repair · {fr}', 'Abschleppen und reparieren · {fr}', { fr: francsText(price) });
export const poorText = (price) => msg('That costs {fr}: not enough money', 'Das kostet {fr}: nicht genug Geld', { fr: francsText(price) });
export const repairedText = () => msg('As good as new', 'Wie neu');
export const wreckText = () => msg('Written off: the engine is dead', 'Totalschaden: Der Motor ist aus');
export const yardText = () => msg('In your own yard', 'Im eigenen Hof');
