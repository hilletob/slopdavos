// js/character/in-game.js
// The people of js/character/ in the game: the player's figure (js/player-figure.js) and the missions' people
// (js/mission-people.js). Who the figures of the choice are, how the missions' OUTFITS are worn by these bodies, and a
// player's figure that is used like a js/pedestrians.js PersonCrowd of one. ?qset=newFigures:false: the figures before.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, float, max, mix, smoothstep, step, texture, uniform, vec2, vec3 } from 'three/tsl';
import { QUALITY } from '../quality.js';
import { poseBuffer } from '../pedestrians.js';
import { SLOT, buildPerson } from './body.js';
import { CharacterFigure } from './figure.js';
import { press } from './headwear.js';
import { life, lineNow, moodOf } from './life.js';
import { CHEST, crossOn } from './material.js';
import { loadPeople } from './library.js';
import { Life } from './moves.js';
import { Supple } from './supple.js';
import { B, BONES, bindPose, qrot } from './skeleton.js';
import { outfitFor, readOwn } from './own.js';
import { person, randomPerson } from './spec.js';
import { HAIR_COLOURS, SHOES } from './wardrobe.js';

export const newFigures = () => QUALITY.newFigures === true;
const lean = () => !!QUALITY.mobile;

let lib = null;
/** The library, asked for once; `people()`: it, once it is there (null until then, or when it could not be had) */
export const peopleReady = () => loadPeople({ scale: lean() ? 0.5 : 1 }).then((l) => (lib = l));
export const people = () => lib;

// --- Who -------------------------------------------------------------------------------------------------------------------
// The ids of js/player-figure.js FIGURES (what a save holds), as tall as the figures before them: everything the game puts
// into their hands is made to that
const WOMAN = 1.707, MAN = 1.748;
const WHO = {
  f04: { body: 'woman', height: WOMAN, face: 1, skin: 0.85, hair: 'bun', hairColour: HAIR_COLOURS.hellblond, brows: 1, eyes: 1, build: -0.1, outfit: { top: 'fieldJacket', topColours: [0x46302a, 0x1d1c1f, 0x8c8478], bottom: 'jeans', bottomColours: [0x6b674c, 0x4c4936], shoes: 'boots', shoeColours: [0x201d1c, 0x191817] } },
  m02: { body: 'man', height: MAN, face: 2, skin: 1.0, hair: 'messy', hairColour: HAIR_COLOURS.dunkelbraun, brows: 0, eyes: 0, outfit: { top: 'sweater', topColours: [0xa3988a, 0x4a3a33], bottom: 'suitTrousers', bottomColours: [0x2b2a29, 0x222120], shoes: 'leatherShoes', shoeColours: [0x7a5236, 0x2a2320] } },
  f01: { body: 'woman', height: WOMAN, face: 3, skin: 0.95, hair: 'ponytail', hairColour: HAIR_COLOURS.blond, brows: 2, eyes: 2, outfit: { top: 'blouse', topColours: [0xb4506e, 0xd9b3bd], bottom: 'jeans', bottomColours: [0x3a5a75, 0x2a4055], shoes: 'sneakers', shoeColours: [0x2a2628, 0xd9d6cf] } },
  m04: { body: 'man', height: MAN, face: 7, skin: 3.3, hair: 'curly', hairColour: HAIR_COLOURS.schwarz, brows: 1, eyes: 0, beard: 0.45, outfit: { top: 'hoodie', topColours: [0x2c2e31, 0x9a9a98], bottom: 'jeans', bottomColours: [0x4c4338, 0x3a332b], shoes: 'sneakers', shoeColours: [0xdedbd6, 0xb06a8c] } },
  f02: { body: 'woman', height: WOMAN, face: 4, skin: 1.1, hair: 'bob', hairColour: HAIR_COLOURS.dunkelbraun, brows: 0, eyes: 3, outfit: { top: 'sweater', topColours: [0xb9bdb6, 0xc9d8e6], bottom: 'skirt', bottomColours: [0x24374a, 0x1b2937], shoes: 'leatherShoes', shoeColours: [0x1b1a1a, 0x1b1c20] } },
  'police-m01': { body: 'man', height: MAN, face: 5, skin: 1.7, hair: 'short', hairColour: HAIR_COLOURS.schwarz, brows: 1, eyes: 0, beard: 0.4, outfit: { top: 'softshell', topColours: [0x2f4a70, 0x1f3049], bottom: 'suitTrousers', bottomColours: [0x26384f, 0x1c2a3d], shoes: 'boots', shoeColours: [0x1f1f21, 0x19191b], hat: 'cap', hatColours: [0x31507a, 0x1c2c45] } }
};
/** A ready-made figure's person by its id */
export const madeFigure = (id) => person(WHO[id] || WHO.f04);
/**
 * The player: the one put together in the menu, else the ready-made figure `id`; `occasion` (js/character/own.js): dressed
 * for 'ski' (board: a snowboard), 'nordic' or 'bike'. Whoever draws the player anywhere takes them from here.
 */
export function playerSpec(id, occasion = 'everyday', how = {}) {
  const p = readOwn() || { ...madeFigure(id), sport: {} };
  return { ...person(p), outfit: person({ ...p, outfit: outfitFor(p, occasion, how) }).outfit };
}

/** (the valley's sun is brighter than the studio's lamps: fair skin a little darker) */
export const tanned = (skin) => skin + 0.6 * Math.max(0, 1 - skin / 3);

/** Somebody of a mission: `model` who they were (their body and their own clothes), a face and hair of their own by the seed */
function somebody(model, seed, { me = false, female = false, tall = 1, outfit = {} } = {}) {
  const base = me ? playerSpec(model) : WHO[model] || WHO[female ? 'f04' : 'm02'], woman = base.body === 'woman', height = base.height * tall;
  if (me) return { ...base, height };
  if (height < 1.45) { const r = randomPerson(seed, { body: woman ? 'girl' : 'boy' }); return { ...r, skin: tanned(r.skin), height, outfit: base.outfit }; }
  const r = randomPerson(seed + (woman ? 3.1 : 5.7), { body: base.body });
  const grey = outfit.hair !== undefined ? { hairColour: outfit.hair, age: 0.75 } : { age: Math.min(r.age, 0.5) };
  return { ...r, skin: tanned(r.skin), ...grey, height, build: Math.min(1, r.build + (outfit.belly ? 0.7 : 0)), outfit: base.outfit };
}

// --- What: an outfit of js/mission-people.js on these bodies ---------------------------------------------------------------
// (by its name where the cloth is something else than its colours and thickness say)
const STAFF = { top: 'tee', bottom: 'suitTrousers', shoes: 'sneakers' }, UNIFORM = { top: 'softshell', bottom: 'suitTrousers', shoes: 'boots' }, TEAM = { top: 'hockeyJersey', bottom: 'tights', shoes: 'sneakers' }, RACE = { top: 'raceSuit', shoes: 'sneakers' }, WET = { top: 'wetsuit', shoes: 'sneakers' };
const PIECES = {
  nurse: STAFF, landlord: { ...STAFF, shoes: 'leatherShoes' }, brewer: { ...STAFF, bottom: 'jeans' }, poolGuard: { ...STAFF, bottom: 'shorts' }, slideTrunks: { ...STAFF, bottom: 'shorts' }, croupier: { top: 'shirt', bottom: 'suitTrousers', shoes: 'leatherShoes' },
  kapo: UNIFORM, kapoVis: UNIFORM, kapoWinter: { ...UNIFORM, top: 'skiJacket' }, airGuard: UNIFORM, medic: { top: 'fieldJacket', bottom: 'sportPants', shoes: 'boots' }, regaCrew: { top: 'fieldJacket', bottom: 'sportPants', shoes: 'boots' },
  fan: { top: 'hockeyJersey', bottom: 'jeans' }, fanScarf: { top: 'sweater', bottom: 'jeans' }, hikerDay: { top: 'softshell', bottom: 'jeans' }, hikerNight: { top: 'softshell', bottom: 'jeans' },
  firefighter: { top: 'fieldJacket', bottom: 'sportPants', shoes: 'boots' }, fireOfficer: { top: 'fieldJacket', bottom: 'sportPants', shoes: 'boots' },
  skateInner: RACE, skateOuter: RACE, wakeRider: WET, wakeClub: WET, hockeyHome: TEAM, hockeyAway: TEAM, goalieHome: TEAM, goalieAway: TEAM, farmer: { top: 'shirt', bottom: 'jeans', shoes: 'boots' }, robe: { top: 'fieldJacket', bottom: 'sportPants' }
};
const darker = (hex, k = 0.62) => [16, 8, 0].reduce((s, b) => s | (Math.round(((hex >> b) & 255) * k) << b), 0);
/** Whether the lower part of an outfit's `top` is breeches over the trousers (js/schwinger-figures.js) */
export const breeched = (o) => o.split !== undefined && o.top2 !== undefined && o.hem < 0.7;
/** The clothes of an outfit `o` (named `name`), `gear` its parts: what the catalogue has instead of them is left out of `rest` */
function clothes(name, o, gear, own) {
  const has = (w) => gear.find((g) => g.what === w), P = PIECES[name] || {}, w = { ...own };
  const puff = o.puff ?? 0.012, ski = has('skiBoots'), soft = has('softBoots'), beanie = has('beanie'), helmet = has('helmet');
  const swaps = new Set(['collar', 'armband']);
  if (o.top !== undefined) {
    w.top = P.top || (o.sleeves === false ? 'tee' : puff >= 0.03 ? 'fieldJacket' : puff >= 0.018 ? 'skiJacket' : puff > 0.0125 ? 'softshell' : o.top2 !== undefined ? 'softshell' : 'sweater');
    w.topColours = [o.top, P.top === 'hockeyJersey' && o.band !== undefined ? o.band : o.split === undefined && o.top2 !== undefined ? o.top2 : darker(o.top, o.split === undefined ? 0.62 : 0.93), o.band ?? darker(o.top, 0.8)];
    w.bottom = P.bottom || own.bottom;
    w.hat = 'none';
  }
  if (o.legs !== undefined) {
    w.bottom = P.bottom || (ski || soft || puff >= 0.018 ? 'skiPants' : 'jeans');
    w.bottomColours = [o.legs, darker(o.legs), darker(o.legs, 0.8)]; w.under = o.legs;
  }
  if (breeched(o)) { w.bottom = 'drill'; w.bottomColours = [o.top2, darker(o.top2, 0.8), darker(o.top2, 0.8)]; }
  if (name === 'slideTrunks') w.bottomColours = [0xe8452f, 0xb8331f];
  w.gloves = o.hands ?? null;
  if (o.shoes !== undefined) { w.shoes = P.shoes || (breeched(o) ? 'sneakers' : puff >= 0.018 || o.top === undefined ? 'boots' : 'hikingShoes'); w.shoeColours = [o.shoes, darker(o.shoes, 0.7)]; }
  if (ski && SHOES.skiBoots) { w.shoes = 'skiBoots'; w.shoeColours = [ski.hex, gear.find((g) => g.what === 'skiBoots' && g.hex !== ski.hex)?.hex ?? 0xb8bec4]; swaps.add('skiBoots'); }
  if (soft && SHOES.snowboardBoots) { w.shoes = 'snowboardBoots'; w.shoeColours = [soft.hex, darker(soft.hex)]; swaps.add('softBoots'); }
  if (beanie) { const c = gear.filter((g) => g.what === 'beanie'); w.hat = c.length > 2 ? 'pompom' : 'beanie'; w.hatColours = [c[0].hex, c[1]?.hex ?? c[0].hex]; swaps.add('beanie'); }
  const fire = has('fireHelmet'); if (fire) { w.hat = 'fireHelmet'; w.hatColours = [fire.hex, 0xc4c8cc]; swaps.add('fireHelmet'); }
  // (a helmet whose goggles are on the eyes or on the shell as the mission goes keeps the ones it has)
  if (helmet?.goggles !== undefined && !gear.some((g) => g.what === 'helmet' && g.kind > 1)) { w.hat = helmet.worn ? 'skiHelmet' : 'skiHelmetUp'; w.hatColours = [helmet.hex, helmet.goggles]; swaps.add('helmet'); }
  return { outfit: w, rest: gear.filter((g) => !swaps.has(g.what)) };
}

// --- The outfits' marks: another colour below a line, reflective bands, what is printed on it ------------------------------
const within = (v, a, b) => smoothstep(a.sub(0.002), a.add(0.002), v).mul(smoothstep(b.add(0.002), b.sub(0.002), v));
/** js/character/material.js `paint`: (the slot's colour, the slot) → the colour here; as js/mission-people.js outfitMaterial draws them */
function marks(o, print) {
  const colour = (hex) => uniform(new THREE.Color(hex ?? 0xffffff)), top2 = colour(o.top2 ?? o.top), legs = colour(o.legs), band = colour(o.band), v4 = (...a) => uniform(new THREE.Vector4(...a));
  const cut = v4(o.split ?? 0, o.braces ? 1 : 0, o.legBands ? 1 : 0, o.print ? 1 : 0), bands = v4(...(o.bands || [9, 9, 9, 9])), suit = v4(o.legs !== undefined ? 1 : 0, o.crosses ? 1 : 0, 0, 0), front = v4(...(o.chest || CHEST)), cuff = colour(o.armband), cuffed = uniform(o.armband !== undefined ? 1 : 0);
  const paint = (rgb, slot) => Fn(() => {
    const p = attribute('rest', 'vec4').toVar(), x = abs(p.x), arm = step(0.5, p.w), body = arm.oneMinus();
    const isTop = step(1.5, slot).mul(step(slot, 4.5)), isLeg = step(4.5, slot).mul(step(slot, 7.5)), trim = mix(float(1), float(0.88), step(2.5, slot));
    const below = step(p.y, 0.86).mul(body); // (a suit's legs)
    const stripes = max(max(within(p.y, bands.x, bands.y), within(p.y, bands.z, bands.w)), within(x, float(0.075), float(0.115)).mul(step(bands.y, p.y)).mul(body).mul(cut.y));
    const shin = max(within(p.y, float(0.29), float(0.335)), within(p.y, float(0.4), float(0.445))).mul(cut.z);
    const coat = mix(mix(mix(top2.mul(trim), rgb, step(cut.x, p.y)), legs, below.mul(suit.x)), band, stripes);
    const worn = within(p.y, float(1.185), float(1.255)).mul(arm).mul(step(p.x, 0)).mul(cuffed); // (an armband on the right one: part of the sleeve, whatever the arm)
    const onBack = step(p.z, -0.03).mul(body), back = vec2(float(0.5).sub(p.x.div(0.27)), p.y.sub(1.06).div(0.27)), chest = vec2(p.x.sub(front.x).div(front.z).add(0.5), p.y.sub(front.y).div(front.w));
    const at = mix(chest, back, onBack), inside = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1)).mul(body).mul(cut.w);
    const mark = texture(print, vec2(at.x.clamp(0.01, 0.99).mul(0.5).add(mix(float(0.5), float(0), onBack)), at.y)).toVar();
    return mix(mix(rgb, mix(mix(coat, mark.rgb, mark.a.mul(inside)), vec3(0.9), crossOn(p, arm).mul(suit.y)).mul(worn.oneMinus()).add(cuff.mul(worn)), isTop), band, isLeg.mul(shin));
  })();
  return { paint, top2, legs };
}
const marked = (o) => o.top !== undefined && (o.split !== undefined || o.bands || o.print || o.legBands);

/** `rest`: where each vertex is in the rig's own resting pose (arms hanging), w: an arm; what the marks are measured in */
function addRest(geometry, full) {
  const P = geometry.attributes.position.array, at = geometry.attributes.boneAt.array, w = geometry.attributes.weight.array, n = P.length / 3, out = new Float32Array(n * 4), m = full.expand(bindPose(1));
  const Q = Array.from({ length: BONES }, (_, b) => m.slice(b * 8, b * 8 + 4)), arm = new Uint8Array(BONES);
  for (const L of 'LR') for (let b = B[`upperArm${L}`]; b <= B[`finger53${L}`]; b++) arm[b] = 1;
  for (let v = 0; v < n; v++) {
    const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    let on = 0;
    for (let i = 0; i < 4; i++) {
      const k = w[v * 4 + i] / 255; if (!k) continue;
      const b = at[v * 4 + i], x = qrot(Q[b], p);
      for (let j = 0; j < 3; j++) out[v * 4 + j] += (x[j] * m[b * 8 + 7] + m[b * 8 + 4 + j]) * k;
      on += arm[b] * k;
    }
    out[v * 4 + 3] = on;
  }
  geometry.setAttribute('rest', new THREE.BufferAttribute(out, 4));
}

/** A head as js/mission-people.js measures it, for what an outfit puts on it */
const headOf = (body) => ({ ...body.head, y: body.head.y + CROWN, female: body.female, low: false });
const CROWN = 0.014; // (m: their caps were made to sit on the hair)
const THICK = ['skiJacket', 'downJacket', 'softshell', 'fieldJacket', 'hoodie'];
/** What hangs on the trunk (straps, belts, a radio) out onto a thick jacket */
function overJacket(gear, by = 0.02) {
  for (const g of gear) if (g.bone < 2 && g.what !== 'belt') { const p = g.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setZ(i, z + by * Math.max(-1, Math.min(1, z / 0.05))); if (g.bone === 0) p.setX(i, x + by * Math.max(-1, Math.min(1, x / 0.08))); } }
}
/** The belts of `gear` drawn round what is worn at their height: a tight line round it, not into its hollows */
export function girdle(gear, geometry) {
  const belts = gear.filter((g) => g.what === 'belt'); if (!belts.length) return;
  const own = geometry.attributes.position, ring = belts[0].geometry.attributes.position; let low = 9, high = -9;
  for (let i = 0; i < ring.count; i++) { low = Math.min(low, ring.getY(i)); high = Math.max(high, ring.getY(i)); }
  const pts = []; for (let i = 0; i < own.count; i++) { const x = own.getX(i), y = own.getY(i), z = own.getZ(i); if (y > low - 0.025 && y < high + 0.025 && Math.abs(x) < 0.23) pts.push([x, z]); }
  if (pts.length < 8) return;
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half(pts.reverse())], reach = (c, s) => { let r = 9; hull.forEach((a, i) => { const b = hull[(i + 1) % hull.length], nx = b[1] - a[1], nz = a[0] - b[0], d = nx * c + nz * s; if (d > 1e-9) r = Math.min(r, (nx * a[0] + nz * a[1]) / d); }); return r; };
  const front = reach(0, 1);
  belts.forEach((g, k) => {
    const p = g.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      if (k) { p.setZ(i, z - 0.136 + front + 0.007); continue; } // (its buckle)
      const c0 = Math.sign(x) * (Math.abs(x) / 0.17) ** 1.25, s0 = Math.sign(z) * (Math.abs(z) / 0.13) ** 1.25, l = Math.hypot(c0, s0) || 1, c = c0 / l, s = s0 / l, r = reach(c, s) + (l > 1.02 ? 0.009 : -0.004);
      p.setX(i, c * r); p.setZ(i, s * r);
    }
    p.needsUpdate = true; g.geometry.computeVertexNormals();
  });
}
/** The hair pressed under a cap that is not one of the wardrobe's */
function tuckHair(geometry, h, most = 0.97) {
  const pos = geometry.attributes.position.array, tag = geometry.attributes.tag.array;
  for (let v = 0; v < pos.length / 3; v++) if (tag[v * 4 + 2] === SLOT.HAIR && pos[v * 3 + 1] > h.y - 0.05) press(pos, v * 3, h, most, () => 1.75);
}

/**
 * One of a mission's cast on a new body: { figure (CharacterFigure), rest (the outfit's gear that is not clothes), head }.
 * o: { model, name (the outfit's), outfit, seed, tall, female, me, spec (somebody in particular instead), print (a texture), mesh, castShadow }
 */
export function dressCast({ model, name, outfit, seed, tall, female, me, spec = null, print, mesh, was = null }) {
  if (was) { was.glaze(null); was.release(); mesh.material.dispose(); mesh.material = new THREE.MeshBasicMaterial(); } // (somebody dressed anew)
  const who = spec || somebody(model, seed, { me, female, tall, outfit });
  // (the gear's makers want the head it sits on: the same whatever is worn)
  const bare = buildPerson(lib, person({ ...who, outfit: { ...who.outfit, hat: 'none' } }), 1); const head = headOf(bare); bare.geometry.dispose();
  const { outfit: wear, rest } = clothes(name, outfit, outfit.gear ? outfit.gear(head) : [], who.outfit), m = marked(outfit) ? marks(outfit, print) : null;
  overJacket(rest, THICK.includes(wear.top) ? 0.02 : 0.012);
  const capped = wear.hat === 'none' && rest.some((g) => g.bone === 2);
  const lit = uniform(0), glow = uniform(outfit.glow ?? 0); let girded = false;
  const figure = new CharacterFigure(lib, { ...who, outfit: wear }, {
    level: me ? 0 : 1, lean: lean(), poseBuffer, seed, mesh, paint: m?.paint,
    onBody: (body, full) => { if (!girded) { girded = true; girdle(rest, body.geometry); } if (capped) tuckHair(body.geometry, body.head); if (m) addRest(body.geometry, full); body.geometry.userData.head = headOf(body); },
    onMaterial: (mat) => {
      const tone = (k) => ({ value: { setHex(hex) { const c = new THREE.Color(hex); mat.userData.tones[k].set(c.r, c.g, c.b, mat.userData.tones[k].w); } } });
      mat.emissiveNode = mat.emissiveNode.add(mat.colorNode.mul(lit.add(glow)));
      mat.userData.lit = lit;
      mat.userData.dye = { top: tone(SLOT.TOP), top2: m ? m.top2 : tone(SLOT.TOP + 1), legs: tone(SLOT.BOTTOM), use: { value: { set x(v) { if (!v) { mat.userData.dye.top.value.setHex(who.outfit.topColours[0]); mat.userData.dye.top2.value.setHex(who.outfit.topColours[1]); } }, set y(v) { if (!v) mat.userData.dye.legs.value.setHex(who.outfit.bottomColours[0]); } } } }; // (js/stop-people.js; use 0: in the colours of their own)
    }
  });
  figure.mesh.name = 'MissionPerson';
  return { figure, rest, head };
}

// --- The player ------------------------------------------------------------------------------------------------------------
const V = (v) => [v.x, v.y, v.z];
/** What a rig says about its hands: those closed round a handlebar's grips (PersonRig.holdGrip), or what a poser left in rig.extra */
export function handsOf(rig) {
  if (rig.extra) return rig.extra;
  if (rig.grip && rig.held) return { hand: rig.held.map((h) => ({ along: V(h.along), palm: V(h.back).map((x) => -x), bend: 0.9 })), curl: [0.82, 0.82], thumb: [0.7, 0.7] };
  return null;
}
/** Where a handlebar's grip runs in these hands (PersonRig.grip): from the elbow along the forearm, off its line towards the palm */
export const GRIP = { d: 0.335, off: 0.028 };

/**
 * Is the rider `who` (a PlayerCrowd, or a figure) to be drawn, `inside`: the camera sits in their head (js/cockpit.js)? The new
 * figures are, without the head: one sees one's own arms on the bars. Those from before are not
 */
export function seenFromInside(who, inside) {
  const f = who?.figure || who?.body || who?.player?.figure;
  if (!f?.veil) return !inside;
  f.headless(inside);
  return true;
}

const DRESSED = { skiBoots: ['ski', { board: false }], snowboardBoots: ['ski', { board: true }], nordicBoots: ['nordic', {}], gliding: ['bike', { gloves: true }], snowshoes: ['snowshoe', {}], wetsuit: ['water', {}] }; // (gliding: a paraglider's pilot, in gloves)
/** What the player's face does (before figure.pose()), also where a mission draws them itself; speed: m/s */
export function playerFace(figure, rig, speed = rig.speed) {
  if (!figure.face) return;
  figure.face.feel(...moodOf(rig, { me: true, speed, light: THIN.has(figure.spec.outfit.top) })); figure.watch(lineNow()?.speaker?.body?.eyes() || null);
}
const THIN = new Set(['tee', 'longsleeve', 'shirt', 'blouse', 'jersey']); // (no jacket: cold in the winter)
/** The player's figure as a crowd of one (js/pedestrians.js PersonCrowd: begin(), add(rig), end()) */
export class PlayerCrowd {
  /** occasion: what they are dressed for (js/character/own.js outfitFor(), `how` its details) until wear() says otherwise */
  constructor(id, { occasion = 'everyday', how = {} } = {}) {
    this.id = id; this.usual = occasion; this.how = how; this.now = `${occasion},`;
    this.figure = new CharacterFigure(lib, playerSpec(id, occasion, how), { level: 0, lean: lean(), poseBuffer, seed: 0.3 });
    const h = this.figure.body.head, m = this.figure.mesh;
    m.name = 'Player';
    this.meshes = [m]; this.character = true; this.rig = null; this.last = 0; this.was = null; this.speed = 0;
    this.supple = new Supple(); this.alive = new Life();
    this.model = { name: id, scale: this.figure.scale, female: this.figure.female, helmetFit: { y: h.y + h.ry - 1.516, z: h.z + h.rz - 0.083, s: Math.min(1.3, Math.max(0.9, (2 * h.rx + 0.04) / 0.21)) } };
  }

  /** Dressed for what they have on: a helmet ('skiHelmet', 'bikeHelmet') and boots ('skiBoots', 'snowboardBoots', 'nordicBoots'); null, null: as usual */
  wear(hat, shoes = null) {
    const [occasion, how] = DRESSED[shoes] || (hat === 'bikeHelmet' ? ['bike', {}] : hat === 'skiHelmet' ? ['ski', {}] : [this.usual, this.how]), now = `${occasion},${how.board ? 'board' : how.gloves ? 'gloves' : ''}`;
    if (now === this.now) return;
    this.now = now; this.figure.dress(playerSpec(this.id, occasion, how));
  }

  /** wear() for as long as a mission's `run` lasts (the figures from before have nothing to change into) */
  static dress(run, person, hat, shoes = null) {
    person.dressedFor = [hat, shoes]; // (also for a figure that comes later: js/player-figure.js)
    if (person.crowd?.character) person.crowd.wear(hat, shoes);
    run.cleanups.push(() => { person.dressedFor = null; if (person.crowd?.character) person.crowd.wear(null); });
  }

  begin() { this.rig = null; }
  add(rig) { this.rig = rig; }
  end() {
    const { mesh } = this.figure, now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    mesh.count = this.rig ? 1 : 0; if (this.figure.visor) this.figure.visor.count = mesh.count;
    if (!this.rig) return;
    this.last = now;
    // (how fast they go, on foot or on whatever carries them)
    const p = this.rig.pose, x = p[4], z = p[6], v = this.was && dt > 0 ? Math.min(40, Math.hypot(x - this.was[0], z - this.was[1]) / dt) : 0;
    this.was = [x, z]; this.speed += (v - this.speed) * (1 - Math.exp(-dt / 0.4));
    playerFace(this.figure, this.rig, this.speed);
    const holds = handsOf(this.rig);
    this.supple.step(this.rig, dt);
    this.figure.pose(this.rig, this.alive.step(this.figure.full, this.rig, dt, holds && { hand: [{}, {}], ...holds }), dt);
    life.me = this.figure.eyes();
  }

  dispose() { this.figure.dispose(); }
}
