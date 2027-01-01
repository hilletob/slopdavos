// js/character/climate.js
// What the passers-by have on, by the season, the weather and the time of day (js/character/street.js dresses them,
// js/umbrella.js draws the umbrellas). Nobody dresses quite like their neighbour: some are always cold, some never.
// No three.js, no DOM.
import { SKIN_TONES } from './wardrobe.js';

/**
 * hot: a fine summer's day; mild: a grey one, its mornings and evenings; rain; winter: dry cold; snow: it is falling
 */
export const CLIMATES = ['hot', 'mild', 'rain', 'winter', 'snow'];
/** `weather`: js/weather.js at(); `was`: what it has been, kept where it is on the edge */
export function climateOf({ winter, minute, weather = {} }, was = null) {
  const { rain = 0, snow = 0, overcast = 0 } = weather;
  if (winter) return snow > (was === 'snow' ? 0.1 : 0.3) ? 'snow' : 'winter';
  if (rain > (was === 'rain' ? 0.05 : 0.2)) return 'rain';
  const slack = was === 'hot' ? 30 : 0;
  return minute > 600 - slack && minute < 1170 + slack && overcast < (was === 'hot' ? 0.45 : 0.3) ? 'hot' : 'mild';
}
/** A season's name as a climate, for whoever only knows that */
export const asClimate = (name) => (CLIMATES.includes(name) ? name : name === 'summer' ? 'mild' : 'winter');

// top | legs | shoes | hat: the i-th woman and the i-th man
const CLOTHES = {
  hot: {
    woman: ['tee shorts sneakers sunglasses', 'blouse skirt sneakers none', 'tee jeans sneakers none', 'tee skirt sneakers sunglasses', 'tee shorts sneakers cap', 'blouse jeans leatherShoes sunglasses', 'tee sportPants hikingShoes cap', 'tee shorts sneakers none'],
    man: ['tee shorts sneakers none', 'shirt jeans leatherShoes sunglasses', 'tee shorts sneakers cap', 'tee jeans sneakers sunglasses', 'shirt shorts sneakers none', 'tee sportPants hikingShoes cap', 'tee shorts sneakers sunglasses', 'shirt suitTrousers leatherShoes none'],
    child: ['tee shorts sneakers cap']
  },
  mild: {
    woman: ['sweater jeans sneakers none', 'blouse jeans leatherShoes none', 'softshell sportPants hikingShoes none', 'longsleeve jeans sneakers none', 'hoodie jeans sneakers none', 'fieldJacket jeans boots none', 'sweater skirt boots none', 'softshell jeans sneakers headband'],
    man: ['hoodie jeans sneakers none', 'shirt jeans leatherShoes none', 'softshell sportPants hikingShoes cap', 'sweater jeans sneakers none', 'fieldJacket jeans hikingShoes none', 'longsleeve jeans sneakers cap', 'suitJacket suitTrousers leatherShoes none', 'sweater suitTrousers leatherShoes none'],
    child: ['hoodie jeans sneakers none']
  },
  rain: {
    woman: ['fieldJacket jeans boots none', 'softshell sportPants hikingShoes cap', 'softshell jeans boots none', 'skiJacket jeans hikingShoes cap', 'fieldJacket jeans boots none', 'softshell jeans sneakers beanie', 'softshell skirt boots none', 'skiJacket sportPants hikingShoes cap'],
    man: ['fieldJacket jeans boots none', 'softshell sportPants hikingShoes cap', 'suitJacket suitTrousers leatherShoes none', 'skiJacket jeans hikingShoes cap', 'softshell jeans boots none', 'fieldJacket jeans boots beanie', 'fieldJacket suitTrousers leatherShoes none', 'softshell jeans sneakers cap'],
    child: ['skiJacket sportPants boots beanie']
  },
  winter: {
    woman: ['downJacket jeans boots pompom', 'fieldJacket jeans boots beanie', 'skiJacket skiPants skiBoots headband', 'downJacket skirt boots beanie', 'skiJacket jeans boots pompom', 'downJacket jeans boots none', 'fieldJacket skirt boots pompom', 'skiJacket skiPants snowboardBoots beanie'],
    man: ['downJacket jeans boots beanie', 'fieldJacket jeans boots none', 'skiJacket skiPants skiBoots skiHelmet', 'downJacket jeans hikingShoes pompom', 'fieldJacket suitTrousers boots beanie', 'skiJacket jeans boots headband', 'downJacket suitTrousers boots none', 'skiJacket skiPants snowboardBoots pompom'],
    child: ['skiJacket skiPants boots pompom']
  }
};
// (while it snows: the same, but nobody goes bareheaded)
const CAPPED = { none: 'beanie', headband: 'pompom' };
const COLOURS = {
  tee: [0xe7e2d6, 0x20262b], blouse: [0xd8d3c8], shirt: [0x9fb4c9], longsleeve: [0x4a6a72, 0x20262b], sweater: [0xb8ab90, 0x7b2d2a], hoodie: [0x596472],
  softshell: [0x3b8a62, 0x20262b], fieldJacket: [0x59603f, 0xc9c0ad], suitJacket: [0x23262d, 0xeceae4, 0x7a1f2b], skiJacket: [0xc9341f, 0x1d232c], downJacket: [0x24557d]
};
const SHOE_COLOURS = { sneakers: [0xd9d6cf, 0xe9e6e0], leatherShoes: [0x4a2f1e, 0x26282c], hikingShoes: [0x7a5636, 0x3c3c3a], boots: [0x4b3423, 0x23201d], skiBoots: [0xe9e9e4, 0x23262c], snowboardBoots: [0x2b2c30, 0xe3dfd4] };
const HAT_COLOURS = [[0xb23a2e, 0xece7dc], [0x2b3a52, 0xd8d5cd], [0xe0ded8, 0x8a8f99], [0x3f5c46, 0xece7dc]];

/** The outfit (js/character/wardrobe.js) of the i-th of a `body`; `skin`: for bare legs under a skirt */
export function clothesFor(body, i, climate, skin = 0.6) {
  const c = asClimate(climate), rows = CLOTHES[c === 'snow' ? 'winter' : c], row = rows[body] || rows.child, [top, bottom, shoes, cap] = row[i % row.length].split(' ');
  const cold = c === 'winter' || c === 'snow', hat = c === 'snow' ? CAPPED[cap] || cap : cap;
  return {
    top, topColours: COLOURS[top], bottom, bottomColours: c === 'hot' && bottom === 'shorts' ? [0x6a6450, 0x57523f] : [0x2b3a50, 0x20242b], shoes, shoeColours: SHOE_COLOURS[shoes], hat,
    hatColours: hat === 'sunglasses' ? [0x17181b, 0x17181b] : HAT_COLOURS[(i + (body === 'man')) % HAT_COLOURS.length], gloves: cold ? 0x22252b : null,
    ...(bottom === 'skirt' && c === 'hot' ? { under: SKIN_TONES[Math.round(Math.min(SKIN_TONES.length - 1, skin))] } : {})
  };
}

/** Who has an umbrella with them (whatever they wear: it is up within half a minute, dry clothes are not): every other grown-up */
export const hasUmbrella = (body, i) => (body === 'woman' || body === 'man') && i % 2 === 0;
/** Is it up? `share` 0 … 1, somebody's own: all of them in the rain, hardly anybody in the snow (one has a hat) */
export const umbrellaUp = (climate, share) => climate === 'rain' || (climate === 'snow' && share < 0.12);

/** What somebody in ski or snowboard boots carries through the town: on the way to the lifts and back, most of them (`share` 0 … 1, somebody's own) */
const GEAR = { skiBoots: 'skis', snowboardBoots: 'board' };
export const gearOf = (outfit) => GEAR[outfit.shoes] || null;
export const gearAlong = (minute, share) => minute > 450 && minute < 1140 && share < 0.85;

const COATS = [0x24557d, 0x7d2430, 0x2f3338, 0x8c7a5a, 0x3f5c46, 0xb9b2a3, 0x553a63, 0xc06a2a, 0x1f2c44, 0x9c3a2a], TROUSERS = [0x25303f, 0x3b5474, 0x2b2c30, 0x4d463c, 0x1f2530];
const LIGHT = [0xe7e2d6, 0xd9dfe4, 0x7fa3bd, 0xc9553f, 0xe0b84e, 0x5f8f7a, 0xe3a9a0, 0x35607e, 0x2a2d33, 0xa9b98a], SUMMERY = [0x6a6450, 0x3b5474, 0x8a8168, 0x2f3a4a, 0x9a9484];
const RAINWEAR = [0xd9a81e, 0x1f3f66, 0xb8322c, 0x47543a, 0x2b2f36, 0x2f7f86, 0x6b2f4a, 0x59636e];
/** What everybody's own colours are taken from: [tops, legs, hats] */
export const DYES = { hot: [LIGHT, SUMMERY, COATS], mild: [COATS, TROUSERS, COATS], rain: [RAINWEAR, TROUSERS, RAINWEAR], winter: [COATS, TROUSERS, COATS], snow: [COATS, TROUSERS, COATS] };
