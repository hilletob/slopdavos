// js/character/baked.js
// The people of js/character/ where many are drawn at once in clothes of a mission or an event (js/mission-people.js):
//   frozenBody()  one of them standing still in a pose, as corners with a role each (jacket, trousers, skin …), for the
//                 instanced crowds that colour themselves by it: bakeFigure()
//   coarse()      the same with a fraction of the triangles, for those far off
//   crowdBody(), crowdMaterial()  the body of a DressedCrowd: the bones of everybody from one buffer, each in their own colours
//   whenPeople()  what was built before the library was there is built once more
import * as THREE from 'three/webgpu';
import { Fn, If, abs, attribute, cross, dot, float, instanceIndex, int, max, mix, normalize, smoothstep, step, texture, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { QUALITY } from '../quality.js';
import { loadPersonModel } from '../person-models.js';
import { SLOT, buildPerson, palette } from './body.js';
import { HOLD, bake } from './crowd.js';
import { press } from './headwear.js';
import { breeched, newFigures, people, peopleReady, tanned } from './in-game.js';
import { CHEST, crossOn, personMaterial } from './material.js';
import { person, randomPerson } from './spec.js';

/** The library if the new people are on and it is there, else null */
export const bodies = () => (newFigures() ? people() : null);

/**
 * What a DressedCrowd asks for as its `model`: with the new people only the size and the sex of the figure `id`
 * (js/player-figure.js FIGURES), once they are there; else, or if they cannot be had, that figure's file
 */
export const crowdModel = (id) => (newFigures() ? peopleReady().then(() => ({ name: id, female: id[0] === 'f', scale: id[0] === 'f' ? 0.9753 : 0.9987 }), () => loadPersonModel(id)) : loadPersonModel(id));

const waiting = [];
let asked = false;
function next() { // (one at a time, a moment apart: a body is some milliseconds' work)
  const fn = waiting.shift();
  if (!fn) return;
  try { fn(); } catch (e) { console.warn('[character] swap', e); }
  setTimeout(next, 40);
}
/** `fn()` once the library has come, if it is still on its way: whoever has just built the figures from before builds them again */
export function whenPeople(fn) {
  if (!newFigures() || people()) return;
  waiting.push(fn);
  if (asked) return;
  asked = true;
  peopleReady().then(next, () => { waiting.length = 0; asked = false; }); // (it could not be had: they stay as they are)
}
/** Another geometry for a mesh of one or many: what each of them has of their own goes over with it */
export function swapGeometry(mesh, geometry) {
  const old = mesh.geometry;
  if (old === geometry) return;
  for (const [name, a] of Object.entries(old.attributes)) if (a.isInstancedBufferAttribute) { old.deleteAttribute(name); geometry.setAttribute(name, a); }
  mesh.geometry = geometry;
  old.dispose();
}

/** `geometry` as it is, filled anew with `again()`'s once the people are there: for a figure that is a part of something bigger */
export function refilled(geometry, again) {
  if (!newFigures() || people()) return geometry;
  geometry.userData.unfinished = true; // (js/gpu-memory.js would put a flat copy in its place at the first draw, and that one nobody fills)
  whenPeople(() => {
    delete geometry.userData.unfinished;
    const g = again();
    for (const [name, a] of Object.entries(g.attributes)) geometry.setAttribute(name, a);
    geometry.setIndex(g.index);
  });
  return geometry;
}
/** A frozen figure into a kit (js/lift-parts.js Kit), moved by `at`; `paints`: one a role */
export function intoKit(kit, f, paints, [x, y, z] = [0, 0, 0]) {
  const known = new Map();
  for (let i = 0; i < f.count; i++) {
    const p = f.position.slice(i * 3, i * 3 + 3), n = f.normal.slice(i * 3, i * 3 + 3), key = `${[...p, ...n].map((v) => Math.round(v * 2000))}|${f.role[i]}`;
    let v = known.get(key); if (v === undefined) known.set(key, v = kit.vertex(p[0] + x, p[1] + y, p[2] + z, ...n, paints[f.role[i]]));
    kit.index.push(v);
  }
  return kit;
}
/** A kit whose geometry() is made once more by `again` (the same kit's maker) when the people are there */
export const twice = (kit, again) => Object.assign(kit, { geometry: () => refilled(Object.getPrototypeOf(kit).geometry.call(kit), () => again().geometry()) });

// --- What of the wardrobe an outfit of js/mission-people.js is ---------------------------------------------------------------
const SWAPPED = new Set(['collar', 'beanie', 'skiBoots', 'softBoots']);
const SHIRT = { top: 'shirt', bottom: 'jeans' }, UNIFORM = { top: 'softshell', bottom: 'suitTrousers', shoes: 'boots' }, JERSEY = { top: 'hockeyJersey', bottom: 'tights', shoes: 'sneakers' };
const WORN = {
  evCoat: { top: 'fieldJacket', bottom: 'suitTrousers', shoes: 'leatherShoes' }, evBadge: { top: 'suitJacket', bottom: 'suitTrousers', shoes: 'leatherShoes' }, evSummer: { top: 'tee', bottom: 'jeans', shoes: 'sneakers' },
  fan: { top: 'hockeyJersey', bottom: 'jeans' }, fanScarf: { top: 'sweater', bottom: 'jeans' }, kapo: UNIFORM, kapoVis: UNIFORM, kapoWinter: { ...UNIFORM, top: 'skiJacket' },
  hockeyHome: JERSEY, hockeyAway: JERSEY, goalieHome: JERSEY, goalieAway: JERSEY, schwCrowd: { ...SHIRT, shoes: 'hikingShoes' }, schwRef: SHIRT
};
const dim = (hex, k) => [16, 8, 0].reduce((s, b) => s | (Math.round(((hex >> b) & 255) * k) << b), 0);
const plain = (hex, or) => (hex >= 0 ? hex : or);
/** { outfit (js/character/spec.js), swaps (whether a part of the gear is worn as one of its pieces) } of the outfit `o` called `name`; board: in a snowboarder's boots */
export function wearOf(name, o, gear, { board = false } = {}) {
  const has = (what) => gear.find((g) => g.what === what), W = WORN[name] || {}, puff = o.puff ?? 0.012, ski = has('skiBoots'), soft = has('softBoots'), cap = has('beanie'), helmet = has('helmet');
  const top = o.top ?? 0x3a4654, legs = o.legs ?? 0x2b3340, second = o.top2 ?? dim(top, 0.62), outfit = {
    top: W.top || (o.sleeves === false ? 'tee' : puff >= 0.03 ? 'fieldJacket' : puff >= 0.018 ? 'skiJacket' : puff > 0.0125 || o.top2 !== undefined ? 'softshell' : 'sweater'), topColours: [top, second, o.band ?? dim(top, 0.8)],
    bottom: W.bottom || (ski || soft || puff >= 0.018 ? 'skiPants' : 'jeans'), bottomColours: [legs, dim(legs, 0.62), dim(legs, 0.8)], under: legs,
    shoes: W.shoes || (breeched(o) ? 'sneakers' : puff >= 0.018 ? 'boots' : 'hikingShoes'), shoeColours: [o.shoes ?? 0x24262a, dim(o.shoes ?? 0x24262a, 0.7)], gloves: o.hands ?? null, hat: 'none', hatColours: [0x2a2d33, 0x2a2d33]
  };
  if (breeched(o)) Object.assign(outfit, { bottom: 'drill', bottomColours: [o.top2, dim(o.top2, 0.8), dim(o.top2, 0.8)] });
  if (soft && (board || !ski)) Object.assign(outfit, { shoes: 'snowboardBoots', shoeColours: [plain(soft.hex, 0x3a332c), 0x4a443c] });
  else if (ski) Object.assign(outfit, { shoes: 'skiBoots', shoeColours: [plain(ski.hex, 0x2a2d33), 0xb8bec4] });
  const goggles = helmet?.goggles !== undefined && !gear.some((g) => g.what === 'helmet' && g.kind > 1);
  if (goggles) Object.assign(outfit, { hat: helmet.worn ? 'skiHelmet' : 'skiHelmetUp', hatColours: [plain(helmet.hex, 0xf2f2f0), 0xb4541a] });
  else if (cap) Object.assign(outfit, { hat: gear.filter((g) => g.what === 'beanie').length > 2 ? 'pompom' : 'beanie', hatColours: [plain(cap.hex, 0x2a2f36), plain(gear.filter((g) => g.what === 'beanie')[1]?.hex ?? cap.hex, 0x2a2f36)] });
  // (a collar in the accent's colour is a scarf: it stays, except under a ski jacket's own)
  return { outfit, swaps: (g) => (g.what === 'helmet' ? goggles : SWAPPED.has(g.what) && !(g.what === 'collar' && g.hex === -2 && outfit.top !== 'skiJacket')) };
}
const seedOf = (name) => [...name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) / 997;
/** Somebody grown up in those clothes: the same one for the same outfit */
const wearer = (name, outfit, female, frozen) => {
  const p = randomPerson(seedOf(name) + (female ? 3.1 : 5.7), { body: female ? 'woman' : 'man', children: 0 });
  return person({ ...p, skin: tanned(p.skin), age: Math.min(p.age, 0.5), hair: frozen ? (female ? 'bun' : 'short') : p.hair === 'none' ? 'short' : p.hair, outfit }); // (the frozen have no strands: a bun shows)
};

const CROWN = 0.014, THICK = ['skiJacket', 'downJacket', 'softshell', 'fieldJacket', 'suitJacket'];
/** The gear is cut for the old body, whose back was straighter: a rucksack goes in against this one, a collar's back too, and a scarf's ends hang on the chest */
function fitBack(rest, geometry) {
  const pos = geometry.attributes.position.array, tag = geometry.attributes.tag.array, cloth = (v) => tag[v * 4 + 2] >= SLOT.TOP && tag[v * 4 + 2] < SLOT.BOTTOM;
  const back = (y, x) => { let z = 0; for (let v = 0; v < pos.length / 3; v++) if (cloth(v) && Math.abs(pos[v * 3 + 1] - y) < 0.05 && Math.abs(pos[v * 3]) < x) z = Math.min(z, pos[v * 3 + 2]); return z; };
  const box = (g) => { g.geometry.computeBoundingBox(); return g.geometry.boundingBox; }, chest = rest.filter((g) => g.bone === 1), behind = chest.filter((g) => box(g).max.z < -0.1 && box(g).min.y > 0.9);
  if (behind.length) {
    const at = [1.12, 1.2, 1.28].map((y) => back(y, 0.07)).filter((z) => z < 0), by = at.length ? at.reduce((s, z) => s + z, 0) / at.length + 0.015 - Math.max(...behind.map((g) => box(g).max.z)) : 0;
    for (const g of behind) g.geometry.translate(0, 0, Math.max(0, by));
  }
  for (const g of chest) {
    const b = box(g);
    if (b.min.z > 0.08 && b.max.z - b.min.z < 0.06) { // (what hangs in front)
      const p = g.geometry.attributes.position, x = (b.min.x + b.max.x) / 2, high = b.max.y - b.min.y;
      const front = (y) => { let z = 0; for (let v = 0; v < pos.length / 3; v++) if (cloth(v) && Math.abs(pos[v * 3 + 1] - y) < 0.04 && Math.abs(pos[v * 3] - x) < 0.05) z = Math.max(z, pos[v * 3 + 2]); return z; };
      // (straight from its top to its bottom, clear of the chest between them)
      const low = front(b.min.y), top = front(b.max.y), out = 0.004 + Math.max(0, front((b.min.y + b.max.y) / 2) - (low + top) / 2);
      if (low > 0.05 && top > 0.05) for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.min(0, low + (top - low) * (high ? (p.getY(i) - b.min.y) / high : 0) + out - b.min.z));
      continue;
    }
    if (g.what !== 'collar' && g.what !== 'scarf') continue;
    const from = (b.min.z + b.max.z) / 2, z = back(1.46, 0.09) - 0.014, p = g.geometry.attributes.position, k = (z - from) / (b.min.z - from);
    if (z < 0 && k > 0.3 && k < 1) for (let i = 0; i < p.count; i++) if (p.getZ(i) < from) p.setZ(i, from + (p.getZ(i) - from) * k);
  }
}

/** `gear(head)`: an outfit's parts, for the head they sit on (js/mission-people.js) → { body, rest: the parts that are not clothes, head } */
function dressed(lib, name, o, { female = false, level = 2, low = true, board = false, frozen = false } = {}) {
  const make = (head) => (o.gear ? o.gear(head) : []), guess = { x: 0, y: 1.66, z: 0.01, rx: 0.08, ry: 0.12, rz: 0.1, female, low };
  const first = make(guess), { outfit, swaps } = wearOf(name, o, first, { board });
  for (const g of first) g.geometry.dispose();
  const body = buildPerson(lib, wearer(name, outfit, female, frozen), level), head = { ...body.head, y: body.head.y + CROWN, female: body.female, low }, rest = [];
  for (const g of make(head)) if (swaps(g)) g.geometry.dispose(); else rest.push(g);
  // (what hangs on the trunk goes out onto a thick jacket; the hair in under a cap that is none of the wardrobe's)
  if (THICK.includes(outfit.top)) for (const g of rest) if (g.bone < 2) { const p = g.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.02 * Math.max(-1, Math.min(1, p.getZ(i) / 0.05))); }
  fitBack(rest, body.geometry);
  if (outfit.hat === 'none' && rest.some((g) => g.bone === 2)) { const pos = body.geometry.attributes.position.array, tag = body.geometry.attributes.tag.array; for (let v = 0; v < pos.length / 3; v++) if (tag[v * 4 + 2] === SLOT.HAIR && pos[v * 3 + 1] > body.head.y - 0.05) press(pos, v * 3, body.head, 0.97, () => 1.75); }
  return { body, rest, head, outfit };
}

// --- Frozen ------------------------------------------------------------------------------------------------------------------
/** js/mission-people.js bakeFigure's roles: 0 the jacket, 1 the trousers, 2 the accent, 3 skin, 4 dark, 5 metal, 6 the goggles' lens */
const ROLE = (slot, helmet) => (slot >= SLOT.TOP && slot < SLOT.BOTTOM ? 0 : slot >= SLOT.BOTTOM && slot < SLOT.SHOES ? 1 : slot === SLOT.UNDER ? 1 : slot === SLOT.HAT ? 2 : slot === SLOT.HAT + 1 ? (helmet ? 6 : 2) : slot === SLOT.SKIN ? 3 : 4);
const turned = (q, i, x, y, z) => { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx]; };
const inHand = (rest) => (rest.some((g) => g.kind === 3) ? HOLD.poles : undefined); // (fists for whoever has poles)
/**
 * The body in an outfit, in the pose of a rig's 15 bones: { position, normal, role, count } (corners, no index), rest and
 * head for what else the outfit has. `level` 2 or 3 (js/character/body.js)
 */
export function frozenBody(lib, name, o, pose, how = {}) {
  const { body, rest, head, outfit } = dressed(lib, name, o, { ...how, frozen: true }), g = bake(body, inHand(rest)), P = g.attributes.position.array, N = g.attributes.normal.array, at = g.attributes.boneAt.array, w = g.attributes.weight.array, tag = g.attributes.tag.array, index = g.index.array, n = P.length / 3;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), covered = outfit.hat !== 'none' || rest.some((q) => q.bone === 2), helmet = outfit.hat.startsWith('skiHelmet'), short = outfit.bottom === 'shorts';
  for (let v = 0; v < n; v++) for (let i = 0; i < 4; i++) {
    const k = w[v * 4 + i] / 255; if (!k) continue;
    const b = at[v * 4 + i] * 8, p = turned(pose, b, P[v * 3], P[v * 3 + 1], P[v * 3 + 2]), q = turned(pose, b, N[v * 3], N[v * 3 + 1], N[v * 3 + 2]), s = pose[b + 7];
    for (let j = 0; j < 3; j++) { pos[v * 3 + j] += (p[j] * s + pose[b + 4 + j]) * k; nor[v * 3 + j] += q[j] * k; }
  }
  const out = { position: [], normal: [], role: [], count: 0, rest, head };
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t], slot = tag[a * 4 + 2];
    // (strands of hair are cut out of their picture, which these do without: the scalp is dark instead)
    if (tag[a * 4 + 1] > 7 || slot === SLOT.GLASS || slot === SLOT.TEETH || slot === SLOT.LASH) continue;
    if (!short && shaft(tag, P, index, t)) continue;
    const scalp = slot === SLOT.SKIN && !covered && (tag[a * 4 + 3] + tag[index[t + 1] * 4 + 3] + tag[index[t + 2] * 4 + 3]) > 380 && (P[a * 3 + 1] > body.eye[1] - 0.01 || P[a * 3 + 2] < head.z) /* (not a beard) */, role = scalp ? 4 : ROLE(slot, helmet);
    for (let c = 0; c < 3; c++) {
      const v = index[t + c] * 3, l = Math.hypot(nor[v], nor[v + 1], nor[v + 2]) || 1, off = scalp ? 0.012 : 0;
      out.position.push(pos[v] + nor[v] / l * off, pos[v + 1] + nor[v + 1] / l * off, pos[v + 2] + nor[v + 2] / l * off); out.normal.push(nor[v] / l, nor[v + 1] / l, nor[v + 2] / l); out.role.push(role); out.count++;
    }
  }
  g.dispose();
  return out;
}

/** A triangle of the boots' shafts: in the trouser legs, which a bent knee would push it through */
function shaft(tag, P, index, t) {
  const a = index[t], slot = tag[a * 4 + 2];
  return (slot === SLOT.SHOES || slot === SLOT.SHOES + 1 || slot === SLOT.DARK) && P[a * 3 + 1] + P[index[t + 1] * 3 + 1] + P[index[t + 2] * 3 + 1] > 0.45 && P[a * 3 + 1] < 0.6;
}

/** The corners of a figure ({ position, normal, role, count, … }) with everything within `far` m drawn together: fewer triangles, the same outline; `finer(y)`: how much of it at a height */
export function coarse(f, far, finer = () => 1) {
  const cells = new Map(), of = new Int32Array(f.count), sums = [];
  for (let i = 0; i < f.count; i++) {
    // (what has another colour stays apart, or the helmet would run into the face)
    const cell = far * finer(f.position[i * 3 + 1]), k = `${Math.round(f.position[i * 3] / cell)},${Math.round(f.position[i * 3 + 1] / cell)},${Math.round(f.position[i * 3 + 2] / cell)},${f.role[i]}`;
    let c = cells.get(k); if (c === undefined) { cells.set(k, c = sums.length); sums.push([0, 0, 0, 0, 0, 0, 0]); }
    const s = sums[of[i] = c]; for (let j = 0; j < 3; j++) { s[j] += f.position[i * 3 + j]; s[3 + j] += f.normal[i * 3 + j]; } s[6]++;
  }
  const out = Object.fromEntries(Object.entries(f).filter(([, v]) => Array.isArray(v)).map(([k]) => [k, []])), seen = new Set();
  out.count = 0;
  for (let t = 0; t < f.count; t += 3) {
    const a = of[t], b = of[t + 1], c = of[t + 2];
    if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((x, y) => x - y).join();
    if (seen.has(key)) continue; seen.add(key);
    for (let i = t; i < t + 3; i++) {
      const s = sums[of[i]], l = Math.hypot(s[3], s[4], s[5]) || 1;
      out.position.push(s[0] / s[6], s[1] / s[6], s[2] / s[6]); out.normal.push(s[3] / l, s[4] / l, s[5] / l);
      for (const k in out) if (k !== 'position' && k !== 'normal' && k !== 'count') out[k].push(f[k][i]);
      out.count++;
    }
  }
  return out;
}

// --- Moving: the body of a DressedCrowd ------------------------------------------------------------------------------------
// `kit` of a vertex: its own colour (the root of it), and when it is there + 8 × whose colour it has (1 the jacket's, 2 the accent's)
const ON = { ALWAYS: 0, SKIER: 1, BOARDER: 2, SKIS: 3, POLE_L: 4, POLE_R: 5, BOARD: 6 };
const KIND = { 1: ON.ALWAYS, 2: ON.SKIS, 5: ON.ALWAYS, 6: ON.BOARD }; // (js/mission-people.js: ALWAYS, SKIS, PACK, BOARD; the poles by their hand)
/**
 * The geometry of an outfit for crowdMaterial(): the body in the rig's bind pose, the gear with it. Who may be on skis or
 * on a board has the legs and the boots for both, one of them folded away. → { geometry, outfit, head, spec }
 */
export function crowdBody(lib, name, o, { female = false } = {}) {
  const level = QUALITY.mobile ? 2 : 1, how = { female, level, low: !!QUALITY.mobile }, one = dressed(lib, name, o, how), both = one.outfit.shoes === 'skiBoots' && one.rest.some((g) => g.kind === 6);
  const two = both ? dressed(lib, name, o, { ...how, board: true }) : null, meshes = [one, two].filter(Boolean).map((d) => bake(d.body, inHand(d.rest)));
  for (const g of two?.rest || []) g.geometry.dispose();
  const legs = (tag, y, v) => { const s = tag[v * 4 + 2]; return (s >= SLOT.BOTTOM && s < SLOT.GLOVES) || s === SLOT.UNDER || (s === SLOT.DARK && y[v * 3 + 1] < 0.5); };
  let total = meshes.reduce((s, g) => s + g.attributes.position.count, 0); const bodyEnd = total; for (const g of one.rest) total += g.geometry.attributes.position.count;
  const position = new Float32Array(total * 3), normal = new Float32Array(total * 3), uv = new Uint16Array(total * 2), boneAt = new Uint8Array(total * 4), weight = new Uint8Array(total * 4), tag = new Uint8Array(total * 4), kit = new Uint8Array(total * 4), index = [];
  let v0 = 0;
  meshes.forEach((g, k) => {
    const a = g.attributes, T = a.tag.array, y = a.position.array, n = a.position.count, ix = g.index.array;
    position.set(y, v0 * 3); normal.set(a.normal.array, v0 * 3); uv.set(a.uv.array, v0 * 2); boneAt.set(a.boneAt.array, v0 * 4); weight.set(a.weight.array, v0 * 4); tag.set(T, v0 * 4);
    if (both) for (let v = 0; v < n; v++) if (legs(T, y, v)) kit[(v0 + v) * 4 + 3] = k ? ON.BOARDER : ON.SKIER;
    for (let t = 0; t < ix.length; t += 3) { const own = legs(T, y, ix[t]) && legs(T, y, ix[t + 1]) && legs(T, y, ix[t + 2]); if (k && !own) continue; if (T[ix[t] * 4 + 2] === SLOT.GLASS || (one.outfit.bottom !== 'shorts' && shaft(T, y, ix, t))) continue; index.push(ix[t] + v0, ix[t + 1] + v0, ix[t + 2] + v0); }
    v0 += n; g.dispose();
  });
  for (const g of one.rest) {
    const a = g.geometry.attributes, m = a.position.count, kind = g.kind === 3 ? (g.bone === 4 ? ON.POLE_L : ON.POLE_R) : KIND[g.kind] ?? ON.ALWAYS, whose = g.hex === -1 ? 1 : g.hex === -2 ? 2 : 0, ix = g.geometry.index;
    position.set(a.position.array.subarray(0, m * 3), v0 * 3); normal.set(a.normal.array.subarray(0, m * 3), v0 * 3);
    for (let v = v0; v < v0 + m; v++) {
      for (let c = 0; c < 3; c++) kit[v * 4 + c] = Math.round(Math.sqrt(Math.max(0, Math.min(1, a.color.array[(v - v0) * 3 + c]))) * 255);
      kit[v * 4 + 3] = kind + 8 * whose; boneAt[v * 4] = g.bone; weight[v * 4] = 255; uv[v * 2] = uv[v * 2 + 1] = 16384; tag[v * 4 + 1] = 5; tag[v * 4 + 2] = SLOT.DARK;
    }
    if (ix) for (const i of ix.array) index.push(v0 + i); else for (let i = 0; i < m; i++) index.push(v0 + i);
    v0 += m; g.geometry.dispose();
  }
  // (told apart from the body's own dark parts by the hat's slot, which has no zone 3)
  const geometry = new THREE.BufferGeometry(), add = (k, a, size, norm = false) => geometry.setAttribute(k, new THREE.BufferAttribute(a, size, norm));
  for (let v = bodyEnd; v < total; v++) kit[v * 4 + 3] += 64;
  add('position', position, 3); add('normal', Int8Array.from(normal, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 127)), 3, true); add('uv', uv, 2, true); add('boneAt', boneAt, 4); add('weight', weight, 4, true); add('tag', tag, 4); add('kit', kit, 4);
  geometry.setIndex(new THREE.BufferAttribute(total > 65535 ? Uint32Array.from(index) : Uint16Array.from(index), 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2);
  geometry.userData.head = one.head;
  return { geometry, outfit: one.outfit, spec: wearer(name, one.outfit, female), dyedHat: (o.gear ? hatDyed(o, one.head) : false) };
}
const hatDyed = (o, head) => { const parts = o.gear(head), on = parts.some((g) => (g.what === 'helmet' || g.what === 'beanie') && g.hex === -2); for (const g of parts) g.geometry.dispose(); return on; };

/** A direction in one float (its octahedron, 12 bits each way; never 0): js/mission-people.js DressedCrowd.add; wayOf() reads it in the shader */
export function packedWay({ x, y, z }) {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let u = x / l, v = z / l;
  if (y < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
  return Math.round((u * 0.5 + 0.5) * 4095) * 4096 + Math.round((v * 0.5 + 0.5) * 4095) + 1;
}
/** The same back again (the shader's wayOf() in plain numbers, for the tests) */
export function unpackedWay(c) {
  let u = (Math.floor((c - 1) / 4096) / 4095) * 2 - 1, v = (((c - 1) % 4096) / 4095) * 2 - 1; const y = 1 - Math.abs(u) - Math.abs(v), t = Math.max(-y, 0);
  u -= t * (u < 0 ? -1 : 1); v -= t * (v < 0 ? -1 : 1); const l = Math.hypot(u, y, v);
  return { x: u / l, y: y / l, z: v / l };
}
const wayOf = (c) => {
  const n = c.sub(1), u = n.div(4096).floor().div(4095).mul(2).sub(1), v = n.mod(4096).div(4095).mul(2).sub(1), y = float(1).sub(abs(u)).sub(abs(v)), t = max(y.negate(), 0), sg = (e) => step(0, e).mul(2).sub(1);
  return normalize(vec3(u.sub(t.mul(sg(u))), y, v.sub(t.mul(sg(v)))));
};
const spun = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
const GRIPPED = [0.265, 0.82, 0.045], POLE_WAY = [0.027, 0.306, -0.9517]; // the left pole in the bind pose: where the fist is, which way it goes (js/mission-people.js poles())

const unpacked = (c) => vec3(c.div(65536).floor(), c.div(256).floor().mod(256), c.mod(256)).add(0.001).div(255).pow(vec3(2.2));
const within = (v, a, b) => smoothstep(a.sub(0.002), a.add(0.002), v).mul(smoothstep(b.add(0.002), b.sub(0.002), v));
/**
 * Everybody of a DressedCrowd: their bones from `pose`, `stride` vec4 each, the last two of them the colours (jacket,
 * trousers, accent, what they are on; the jacket's lower part, where it begins, the ways of the two poles). `print`: what the outfit has on its back
 */
export function crowdMaterial(lib, { spec, dyedHat }, o, pose, stride, print = null) {
  const own = (k) => pose.element(int(instanceIndex).mul(stride).add(stride - 2 + k));
  // (a pipeline hands on sixteen values at most: the colours go over as they are packed)
  const flat = (v) => varying(v).setInterpolation('flat'), dyes = flat(own(0)), lower = flat(own(1).xy);
  const jacket = unpacked(dyes.x), pants = unpacked(dyes.y), accent = unpacked(dyes.z), second = unpacked(lower.x), split = lower.y, hat = uniform(dyedHat ? 1 : 0), helmet = uniform(spec.outfit.hat.startsWith('skiHelmet') ? 1 : 0);
  const bands = uniform(new THREE.Vector4(...(o.bands || [9, 9, 9, 9]))), band = uniform(new THREE.Color(o.band ?? 0xffffff)), more = uniform(new THREE.Vector4(o.braces ? 1 : 0, o.legBands ? 1 : 0, print ? 1 : 0, o.crosses ? 1 : 0)), front = uniform(new THREE.Vector4(...(o.chest || CHEST)));
  const own4 = flat(vec4(attribute('kit', 'uvec4'))), kit = own4.xyz.div(255), code = own4.w;
  const paint = (rgb, slot) => Fn(() => {
    // (the body is in the rig's own bind pose: where something is on the clothes is where it is in the geometry)
    const p = attribute('position', 'vec3').toVar(), x = abs(p.x), arm = smoothstep(0.17, 0.19, x).mul(step(p.y, 1.42)).mul(step(0.7, p.y)), body = arm.oneMinus();
    const isTop = step(1.5, slot).mul(step(slot, 4.5)), isLeg = step(4.5, slot).mul(step(slot, 7.5)), isHat = step(abs(slot.sub(SLOT.HAT + 0.5)), 0.75).mul(hat);
    const trim = mix(float(1), float(0.72), step(0.5, slot.sub(mix(float(SLOT.TOP), float(SLOT.BOTTOM), isLeg))));
    const stripes = max(max(within(p.y, bands.x, bands.y), within(p.y, bands.z, bands.w)), within(x, float(0.075), float(0.115)).mul(step(bands.y, p.y)).mul(body).mul(more.x));
    const shin = max(within(p.y, float(0.29), float(0.335)), within(p.y, float(0.4), float(0.445))).mul(more.y);
    const coat = mix(mix(second, jacket, step(split, p.y)).mul(trim), band, stripes).toVar();
    if (print) {
      const onBack = step(p.z, -0.03).mul(body), back = vec2(float(0.5).sub(p.x.div(0.27)), p.y.sub(1.06).div(0.27)), chest = vec2(p.x.sub(front.x).div(front.z).add(0.5), p.y.sub(front.y).div(front.w)), at = mix(chest, back, onBack);
      const inside = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1)).mul(body), mark = texture(print, vec2(at.x.clamp(0.01, 0.99).mul(0.5).add(mix(float(0.5), float(0), onBack)), at.y)).toVar();
      coat.assign(mix(coat, mark.rgb, mark.a.mul(inside)));
    }
    if (o.crosses) coat.assign(mix(coat, vec3(0.9), crossOn(p, arm).mul(more.w)));
    const cloth = mix(mix(mix(rgb, coat, isTop), mix(pants.mul(trim), band, shin), isLeg), accent, isHat.mul(mix(float(1), step(slot, SLOT.HAT + 0.5), helmet)));
    const gear = step(63.5, code), whose = code.sub(64).div(8).floor(), piece = mix(mix(kit.mul(kit), jacket, step(abs(whose.sub(1)), 0.5)), accent, step(abs(whose.sub(2)), 0.5));
    return mix(cloth, piece, gear);
  })();
  const mat = personMaterial(lib.map, pose, { colours: palette(spec), near: false, stride, paint });
  // on: 0 skis, 1 a snowboard, 2 on foot, 3 and 4 skis with both poles in the left or the right hand
  const k = float(attribute('kit', 'uvec4').w).mod(8), is = (v) => step(abs(k.sub(v)), 0.25), w = own(0).w, boards = step(abs(w.sub(1)), 0.5), foot = step(abs(w.sub(2)), 0.5), skis = boards.add(foot).oneMinus();
  const shown = is(ON.ALWAYS).add(is(ON.SKIER).mul(boards.oneMinus())).add(is(ON.BOARDER).add(is(ON.BOARD)).mul(boards)).add(is(ON.SKIS).mul(skis))
    .add(is(ON.POLE_L).mul(skis).mul(step(abs(w.sub(4)), 0.5).oneMinus())).add(is(ON.POLE_R).mul(skis).mul(step(abs(w.sub(3)), 0.5).oneMinus()));
  // the poles about the fist, to where they are held
  const put = mat.positionNode;
  mat.positionNode = Fn(() => {
    const P = put.toVar(), left = is(ON.POLE_L), pole = left.add(is(ON.POLE_R)), c = mix(own(1).w, own(1).z, left), s = left.mul(2).sub(1);
    If(pole.mul(step(0.5, c)).greaterThan(0.5), () => {
      const i = int(instanceIndex).mul(stride).add(int(attribute('boneAt', 'uvec4').x).mul(2)), q = pose.element(i), t = pose.element(i.add(1));
      const grip = spun(q, vec3(s.mul(GRIPPED[0]), GRIPPED[1], GRIPPED[2])).mul(t.w).add(t.xyz), a = spun(q, vec3(s.mul(POLE_WAY[0]), POLE_WAY[1], POLE_WAY[2])), d = wayOf(c);
      const r = normalize(vec4(cross(a, d), max(dot(a, d).add(1), 0.001)));
      P.assign(spun(r, P.sub(grip)).add(grip));
    });
    return P.mul(shown);
  })();
  const lit = uniform(0), glow = uniform(o.glow ?? 0);
  mat.emissiveNode = mat.emissiveNode.add(mat.colorNode.mul(lit.add(glow)));
  mat.userData.lit = lit;
  mat.name = 'PersonDressed';
  return mat;
}
