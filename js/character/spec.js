// js/character/spec.js
// What describes a person, in a few plain values that can be stored: body, age, build, face, skin, hair, eyes and clothes.
// No three.js, no DOM.
import { BOTTOMS, HAIR, HAIR_COLOURS, HATS, OUTFITS, SHOES, SKIN_TONES, TOPS } from './wardrobe.js';

export const BODIES = { woman: { label: 'Frau', female: true, height: 1.67 }, man: { label: 'Mann', female: false, height: 1.79 }, girl: { label: 'Mädchen', female: true, child: true, height: 1.3 }, boy: { label: 'Junge', female: false, child: true, height: 1.32 } };
export const FACES = { man: 8, woman: 8, boy: 4, girl: 4 };
const clamp = (v, a, b, or) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : or);
const known = (v, table, or) => (Object.hasOwn(table, v ?? '') ? v : or);
const colour = (v, or) => (Number.isInteger(v) && v >= 0 && v <= 0xffffff ? v : or);

/** Any (also half or wrongly filled in) description as a whole one; a person is never without a top, legs and shoes */
export function person(o = {}) {
  const body = known(o.body, BODIES, 'woman'), child = !!BODIES[body].child, d = typeof o.outfit === 'string' ? OUTFITS[o.outfit] : null, w = { ...(d || OUTFITS.alltag), ...(typeof o.outfit === 'object' && o.outfit ? o.outfit : {}) };
  const top = known(w.top, TOPS, 'tee'), suit = !!TOPS[top].suit, list = (l, n, or) => Array.from({ length: n }, (_, i) => colour(l?.[i], or[i]));
  return {
    body, height: clamp(o.height, child ? 1.0 : 1.5, child ? 1.5 : 2.02, BODIES[body].height),
    age: child ? 0 : clamp(o.age, 0, 1, 0), build: child ? 0 : clamp(o.build, -1, 1, 0), face: Math.floor(clamp(o.face, 0, FACES[body] - 1, 0)),
    skin: clamp(o.skin, 0, SKIN_TONES.length - 1, 0.6), hair: known(o.hair, HAIR, 'short'), hairColour: colour(o.hairColour, HAIR_COLOURS.braun), eyes: Math.floor(clamp(o.eyes, 0, 3, 0)), brows: Math.floor(clamp(o.brows, 0, 3, 0)),
    beard: child || BODIES[body].female ? 0 : clamp(o.beard, 0, 1, 0),
    outfit: {
      top, topColours: list(w.topColours, 3, [0x35607e, 0x20242b, 0xffffff]), bottom: suit ? null : known(w.bottom, BOTTOMS, 'jeans'), bottomColours: list(w.bottomColours, 3, [0x3b5474, 0x20242b, 0xffffff]), under: colour(w.under, 0x1b1c20),
      shoes: known(w.shoes, SHOES, 'sneakers'), shoeColours: list(w.shoeColours, 2, [0xd9d6cf, 0xe9e6e0]), gloves: w.gloves === null || w.gloves === undefined ? null : colour(w.gloves, 0x1b1c20), hat: known(w.hat, HATS, 'none'), hatColours: list(w.hatColours, 2, [0x25282d, 0xffffff])
    }
  };
}

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const FOR = { woman: ['long', 'ponytail', 'bob', 'bobSide', 'braid', 'ponytail', 'long', 'bun'], man: ['short', 'messy', 'slick', 'short', 'buzz', 'messy', 'none', 'curly'], girl: ['ponytail', 'braid', 'long', 'bob'], boy: ['messy', 'short', 'messy', 'curly'] };
/** Somebody from the street, the same for the same seed; season: 'winter' | 'summer' */
export function randomPerson(seed, { season = 'winter', children = 0.12, body = null } = {}) {
  const r = (k) => hash(seed * 1000 + k * 17.3), pick = (l, k) => l[Math.floor(r(k) * l.length) % l.length];
  const b = body || (r(1) < children ? (r(2) < 0.5 ? 'girl' : 'boy') : r(2) < 0.5 ? 'woman' : 'man'), child = !!BODIES[b].child, age = child ? 0 : r(3) < 0.25 ? 0.5 + r(4) * 0.5 : r(4) * 0.25, face = Math.floor(r(5) * FACES[b]);
  const last = FACES[b] - 2, tone = face === last ? 0.7 + r(6) * 0.9 : face === last + 1 ? 3 + r(6) * 2 : r(6) * 1.3; // (the faces from Asia and Africa and their skin)
  const natural = face >= last ? pick(['schwarz', 'schwarz', 'dunkelbraun'], 7) : pick(['schwarz', 'dunkelbraun', 'braun', 'braun', 'kastanie', 'dunkelblond', 'blond', 'hellblond', 'rot'], 7), grey = age > 0.55 ? (age > 0.8 ? 'weiss' : 'grau') : natural;
  const o = person({ body: b, height: BODIES[b].height * (0.94 + r(8) * 0.12), age, build: child ? 0 : (r(9) - 0.4) * 1.3, face, skin: tone, hair: face === last + 1 && r(10) < 0.6 ? 'curly' : pick(FOR[b], 10), hairColour: HAIR_COLOURS[grey], eyes: face >= last ? 0 : Math.floor(r(11) * 4), brows: Math.floor(r(12) * 4), beard: r(13) < 0.35 ? 0.4 + r(14) * 0.6 : 0, outfit: pick(season === 'winter' ? ['winter', 'winter', 'pullover', 'herbst', 'wandern', 'ski'] : ['alltag', 'hemd', 'hoodie', 'sommer', 'wandern', 'herbst'], 15) });
  const coats = [0x24557d, 0x7d2430, 0x2f3338, 0x8c7a5a, 0x3f5c46, 0xb9b2a3, 0x553a63, 0xc06a2a, 0x1f2c44, 0x9c3a2a], legs = [0x25303f, 0x3b5474, 0x2b2c30, 0x4d463c, 0x1f2530];
  o.outfit.topColours[0] = pick(coats, 16); o.outfit.bottomColours[0] = pick(legs, 17); o.outfit.hatColours[0] = pick(coats, 18);
  if (season === 'winter' && o.outfit.hat === 'pompom') o.outfit.hat = pick(['pompom', 'beanie', 'headband', 'none'], 19);
  if (o.outfit.hat === 'skiHelmet') o.outfit.hat = pick(['beanie', 'none', 'pompom', 'skiHelmet'], 20); // (few keep the helmet on in town)
  return o;
}
