// js/character/body.js
// One person's geometry, put together from the pieces they show (js/character/library.js) into one mesh with one
// material: the body's shape mixed (woman, man, child; age, build), the face, the hair pressed under the hat, the clothes over
// each other. Every colour is a slot of the person's palette, so that changing clothes' colours touches no geometry.
//
// Attributes: position, normal, uv (in the texture array's layer), boneAt & weight (4 of the bones), tag ("meta" is a word of WGSL's own): the layer,
// the channel (0 … 3 a grey tile, 4 a colour, +8: with the outline in the next channel), the slot, how much beard.
// The face's vertices come first: js/character/face.js moves them.
import * as THREE from 'three/webgpu';
import { greyPlace, skinPlace } from './library.js';
import { B, BONES, withRibs } from './skeleton.js';
import { fitShaft, footwear } from './footwear.js';
import { bun, crest, hat, measureHead, press } from './headwear.js';
import { BOTTOMS, HAIR, SHOES, SKIN_TONES, TOPS } from './wardrobe.js';
import { BODIES } from './spec.js';

export const SLOT = { SKIN: 0, HAIR: 1, TOP: 2, BOTTOM: 5, SHOES: 8, GLOVES: 10, HAT: 11, DARK: 13, UNDER: 14, RAW: 15, LASH: 16, GLASS: 17, LENS: 18, TEETH: 19 };
export const SLOTS = 20;
const FACE = ['head', 'eyes', 'lashes', 'brows', 'teeth'];

/** How much of each of the library's bodies is in a person */
export function shapeWeights(lib, spec) {
  const w = new Float32Array(lib.shapes.length), F = BODIES[spec.body].female, at = (n) => lib.shapes.indexOf(n);
  if (BODIES[spec.body].child) { w[at(spec.body)] = 1; return w; }
  const name = F ? 'Woman' : 'Man', old = spec.age, build = spec.build * (1 - 0.35 * old), wide = Math.abs(build);
  w[at(`old${name}`)] = old;
  w[at(`${build >= 0 ? 'broad' : 'slim'}${name}`)] = wide * (1 - old * 0.5);
  w[at(F ? 'woman' : 'man')] = 1 - old - wide * (1 - old * 0.5);
  return w;
}
const mixed = (list, w) => { const out = new Float32Array(list[0].length); list.forEach((l, i) => { if (w[i]) for (let k = 0; k < out.length; k++) out[k] += l[k] * w[i]; }); return out; };

/** The pieces a person shows: [{ name, slot: where its zones begin, … }] */
export function wearing(spec) {
  const { outfit: o } = spec, top = TOPS[o.top], bottom = o.bottom ? BOTTOMS[o.bottom] : null, list = [];
  list.push({ name: 'head', slot: SLOT.SKIN }, { name: 'eyes', slot: SLOT.RAW }, { name: 'lashes', slot: SLOT.LASH }, { name: `brows${spec.brows + 1}`, slot: SLOT.HAIR }, { name: 'teeth', slot: SLOT.TEETH });
  const cut0 = HAIR[spec.hair], hair = cut0.piece === undefined ? spec.hair : cut0.piece;
  if (spec.hair !== 'none' && hair) list.push({ name: hair, slot: SLOT.HAIR, hair: true, bun: cut0.bun });
  for (const s of 'LR') {
    list.push({ name: `hand${s}`, slot: o.gloves === null ? SLOT.SKIN : SLOT.GLOVES, glove: o.gloves !== null });
    if (top.arms) list.push({ name: `arm${s}`, slot: SLOT.SKIN });
    if (bottom?.legs) list.push({ name: `leg${s}`, slot: SLOT.SKIN });
  }
  list.push({ name: o.top, slot: SLOT.TOP });
  const high = SHOES[o.shoes].high || 0, boots = high > 0, cut = boots && o.bottom !== 'skiPants' ? high - 0.06 : 0;
  if (bottom?.over) list.push({ name: bottom.over, slot: SLOT.UNDER, one: true, above: cut, ...(o.bottom === 'skirt' ? { below: 0.71, slim: 0.6 } : { below: bottom.piece ? 0.68 : 0.75 }) }); // (slim: drawn in from there up, where the skirt swings over them)
  if (o.bottom) list.push({ name: bottom.piece || o.bottom, slot: SLOT.BOTTOM, below: top.hem + 0.045, above: cut, waist: true, tuck: cut > 0 ? high : 0 });
  if (top.suit && cut) Object.assign(list.find((l) => l.name === o.top), { above: cut, tuck: high });
  for (const n of SHOES[o.shoes].pieces) list.push({ name: n, slot: SLOT.SHOES });
  return list;
}

const lin = (hex) => new THREE.Color(hex);
/** The colours of the slots: [r, g, b (linear), roughness] each */
export function palette(spec, out = new Float32Array(SLOTS * 4)) {
  const o = spec.outfit, put = (s, c, rough) => { const k = c.isColor ? c : lin(c); out.set([k.r, k.g, k.b, rough], s * 4); };
  const i = Math.min(SKIN_TONES.length - 1.001, spec.skin), a = Math.floor(i);
  put(SLOT.SKIN, lin(SKIN_TONES[a]).lerp(lin(SKIN_TONES[a + 1]), i - a), 0.55);
  put(SLOT.HAIR, spec.hairColour, 0.5);
  const sleek = { skiJacket: 0.55, downJacket: 0.38, softshell: 0.62, raceSuit: 0.42, wetsuit: 0.45, jersey: 0.6 }[o.top] ?? 0.84;
  for (let k = 0; k < 3; k++) { put(SLOT.TOP + k, o.topColours[k], sleek); put(SLOT.BOTTOM + k, o.bottomColours[k], o.bottom === 'skiPants' ? 0.58 : 0.86); }
  put(SLOT.SHOES, o.shoeColours[0], 0.6); put(SLOT.SHOES + 1, o.shoeColours[1], 0.85);
  put(SLOT.GLOVES, o.gloves ?? 0x17181b, 0.7);
  put(SLOT.HAT, o.hatColours[0], /elmet/.test(o.hat) ? 0.3 : 0.92); put(SLOT.HAT + 1, o.hatColours[1], o.hat.startsWith('skiHelmet') ? 0.12 : 0.6);
  put(SLOT.DARK, 0x17181b, 0.75); put(SLOT.UNDER, o.under, 0.7); put(SLOT.RAW, 0xffffff, 0.18); put(SLOT.LASH, 0x0c0a09, 0.8); put(SLOT.GLASS, 0x9fb2bf, 0.06); put(SLOT.LENS, 0x0b0d10, 0.08);
  return out;
}

const ramp = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Where a beard grows: 0 … 1 at a point of the man's head, (x, y, z) from the middle between the eyes (m) */
export function beardAt(x, y, z) {
  const ax = Math.abs(x), chin = ramp(y, -0.128, -0.104) * (1 - ramp(y, -0.052 - ax * 0.1, -0.043 - ax * 0.1)), cheek = ramp(ax, 0.036, 0.046), jaw = chin * (1 - cheek * ramp(y, -0.083 + ax * 0.42, -0.06 + ax * 0.42));
  const lips = 1 - Math.exp(-(((ax / 0.026) ** 2 + ((y + 0.0715) / 0.0088) ** 2) ** 2)), side = ramp(ax, 0.058, 0.064) * ramp(z, -0.075, -0.06) * (1 - ramp(z, -0.052, -0.036)) * (1 - ramp(y, -0.012, 0.01)) * ramp(y, -0.09, -0.07);
  return Math.max(jaw * lips * ramp(z, -0.085, -0.055), side);
}

/** Long hair laid on what is worn on the trunk: whatever of it hangs below `from` and lies in the cloth comes out of it, to the front or to the back of `middle` (z) */
const CELL = 0.012, LIFT = 0.007; // m
function overClothes(parts, middle, from) {
  const hair = parts.filter((q) => q.w.hair && q.pos.some((c, i) => i % 3 === 1 && c < from - 0.1)); if (!hair.length) return;
  const out = new Map(), near = (x, y) => { // (the furthest out close by: the strands have fewer corners than a collar)
    let r = null; const gx = Math.round(x / CELL), gy = Math.round(y / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -3; j <= 3; j++) { const o = out.get((gx + i) * 4096 + gy + j); if (o) r = r ? [Math.min(r[0], o[0]), Math.max(r[1], o[1])] : o; }
    return r;
  };
  for (const { w, pos, tri } of parts) if (w.slot >= SLOT.TOP && w.slot < SLOT.BOTTOM) for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [tri[i] * 3, tri[i + 1] * 3, tri[i + 2] * 3], ax = pos[a], ay = pos[a + 1], bx = pos[b] - ax, by = pos[b + 1] - ay, cx = pos[c] - ax, cy = pos[c + 1] - ay, area = bx * cy - by * cx;
    if (Math.abs(area) < 1e-9 || Math.min(ay, ay + by, ay + cy) > from) continue;
    for (let gx = Math.floor(Math.min(0, bx, cx) / CELL + ax / CELL); gx <= Math.ceil((ax + Math.max(0, bx, cx)) / CELL); gx++) for (let gy = Math.floor((ay + Math.min(0, by, cy)) / CELL); gy <= Math.ceil((ay + Math.max(0, by, cy)) / CELL); gy++) {
      const x = gx * CELL - ax, y = gy * CELL - ay, v = (x * cy - y * cx) / area, u = (bx * y - by * x) / area;
      if (v < -0.02 || u < -0.02 || v + u > 1.02) continue;
      const z = pos[a + 2] + v * (pos[b + 2] - pos[a + 2]) + u * (pos[c + 2] - pos[a + 2]), k = gx * 4096 + gy, o = out.get(k) || out.set(k, [middle, middle]).get(k);
      o[0] = Math.min(o[0], z); o[1] = Math.max(o[1], z);
    }
  }
  for (const { pos } of hair) for (let i = 0; i < pos.length; i += 3) {
    const low = ramp(from - pos[i + 1], 0, 0.035) * ramp(Math.abs(pos[i + 2] - middle), 0.01, 0.045), o = low && near(pos[i], pos[i + 1]); if (!o) continue;
    if (pos[i + 2] < middle) pos[i + 2] += Math.min(0, o[0] - LIFT - pos[i + 2]) * low; else pos[i + 2] += Math.max(0, o[1] + LIFT - pos[i + 2]) * low;
  }
}
/** Where the scalp is under the hair, so that the skin does not shine through at the parting and the hairline */
export function scalpAt(x, y, z) {
  const ax = Math.abs(x), line = 0.066 - 0.022 * ramp(ax, 0.014, 0.058) - 0.07 * ramp(-z, 0.008, 0.058) - 0.05 * ramp(-z, 0.09, 0.13);
  return ramp(y, line - 0.004, line + 0.014) * 0.95;
}

/**
 * The geometry of `spec` (js/character/spec.js person()) at a level (0 the player … 3 far away):
 * lean: the player's for a phone, about two thirds of the triangles: only the head is as fine as at level 0 (in the sun a coarser cheek
 * shows its edges).
 * { geometry, joints, scale (metres of the rig), female, face: what js/character/face.js moves, slots, triangles }
 */
export function buildPerson(lib, spec, level = 0, { lean = false } = {}) {
  const at = (p) => (lean && level === 0 && !FACE.includes(p.kind) ? 1 : level);
  const W = shapeWeights(lib, spec), joints = withRibs(mixed(lib.joints, W)), female = !!BODIES[spec.body].female, headScale = lib.headScale.reduce((s, h, i) => s + h * W[i], 0);
  const place = (p) => { // a piece's vertices on this person
    const n = p.verts[at(p)], out = new Float32Array(n * 3), k0 = 1 / lib.scale;
    for (let i = 0; i < n * 3; i++) out[i] = p.pos[i] * k0;
    p.bodies.forEach((b, s) => { if (b && W[s]) { const k = b.k * W[s]; for (let i = 0; i < n * 3; i++) out[i] += b.d[i] * k; } });
    const face = p.faces?.[spec.body]?.[spec.face];
    if (face) for (let i = 0; i < n * 3; i++) out[i] += face.d[i] * face.k;
    if (p.kind === 'arm') { // (its upper edge further up into the short sleeve: no gap at the hem when the arm hangs)
      const l = p.name.at(-1), S = B[`upperArm${l}`] * 3, E = B[`forearm${l}`] * 3, u = [0, 1, 2].map((k) => joints[E + k] - joints[S + k]), long = Math.hypot(...u);
      for (let v = 0; v < n; v++) {
        let d = 0; for (let k = 0; k < 3; k++) d += ((out[v * 3 + k] - joints[S + k]) * u[k]) / long;
        const f = 1 - ramp(d, 0.1, 0.16); if (f > 0) for (let k = 0; k < 3; k++) { const j = joints[S + k] + (u[k] / long) * d, o = v * 3 + k; out[o] = j + (out[o] - j) * (1 - 0.1 * f) - (u[k] / long) * 0.045 * f; }
      }
    }
    return out;
  };
  const parts = [], headPiece = lib.piece('head'), head = place(headPiece), eye = [joints[B.eyeL * 3], joints[B.eyeL * 3 + 1], joints[B.eyeL * 3 + 2]];
  const full = level === 0 ? head : null, H = measureHead(full || head, headPiece.verts[at(headPiece)], eye, headScale), on = spec.outfit.hat !== 'none' ? hat(spec.outfit.hat, H, lean && level === 0 ? 1 : level) : null; H.pos = null;
  const clear = level < 2 && on ? on.parts.filter((g) => g.glass) : [], visor = clear.length ? { ...clear[0], pos: clear.flatMap((g) => g.pos), idx: clear.flatMap((g, i) => { const n = clear.slice(0, i).reduce((s, q) => s + q.pos.length / 3, 0); return g.idx.map((k) => k + n); }) } : null; if (visor) on.parts = on.parts.filter((g) => !g.glass); // (clear glass is drawn by itself)
  const thick = ['skiJacket', 'downJacket', 'hoodie', 'fieldJacket', 'suitJacket', 'softshell'].includes(spec.outfit.top) ? 0.024 : 0.008;
  const { made, high = 0 } = SHOES[spec.outfit.shoes];
  for (const w of wearing(spec)) {
    const p = lib.piece(w.name), idx = p.index[at(p)], n = p.verts[at(p)];
    if (!idx.length) continue;
    const coarseHead = lean && level === 0 ? 1 : level, /* (as coarse as the hat on it) */ under = w.name === 'head' && coarseHead > 0 && on && on.most < 9, pos = w.name === 'head' ? (under ? head.slice() : head) : place(p), y = (v) => p.pos[v * 3 + 1] / lib.scale, tri = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      if (w.below && Math.min(y(a), y(b), y(c)) > w.below) continue; // (what another garment covers)
      if (w.above && Math.max(y(a), y(b), y(c)) < w.above) continue;
      if (on?.goggles && /^(eyes|lashes|brows)/.test(w.name)) continue;
      if (w.bun) { const tail = (v) => p.pos[v * 3 + 2] / lib.scale < -0.071 && Math.abs(p.pos[v * 3] / lib.scale) < 0.037; if (tail(a) && tail(b) && tail(c)) continue; } // (the pony tail)
      tri.push(a, b, c);
    }
    // how far a point is from the middle of a headband
    const offBand = (o) => Math.abs(Math.acos(Math.max(-1, Math.min(1, (pos[o + 1] - H.y) / Math.hypot(pos[o] / H.rx * H.ry, pos[o + 1] - H.y, (pos[o + 2] - H.z) / H.rz * H.ry)))) - on.banded(Math.atan2((pos[o + 2] - H.z) / H.rz, pos[o] / H.rx)));
    if (under) for (let v = 0; v < n; v++) if (!on.banded) press(pos, v * 3, H, [1, 0.95, 0.9, 0.84][coarseHead], on.rim); else { const d = offBand(v * 3); if (d < 0.5) press(pos, v * 3, H, [1, 0.98, 0.9, 0.84][coarseHead] + 0.25 * ramp(d, 0.3, 0.5), () => 9); } // (the few faces of a hat further off cut the corners of the skull)
    if (w.tuck) for (let v = 0; v < n; v++) { // (into the boots)
      const o = v * 3, k = 0.42 * ramp(w.tuck + 0.1 - y(v), 0, 0.07), b = pos[o] > 0 ? B.shinL : B.shinR, f = pos[o] > 0 ? B.footL : B.footR, t = Math.max(0, Math.min(1, (joints[b * 3 + 1] - pos[o + 1]) / (joints[b * 3 + 1] - joints[f * 3 + 1])));
      if (k) for (const c of [0, 2]) { const m = joints[b * 3 + c] + (joints[f * 3 + c] - joints[b * 3 + c]) * t; pos[o + c] += (m - pos[o + c]) * k; }
    }
    if (made && (w.waist || w.tuck || w.suit || w.slot === SLOT.UNDER || /^leg/.test(w.name))) for (let v = 0; v < n; v++) if (y(v) < 0.45) fitShaft(spec.outfit.shoes, joints, pos, v * 3, !w.waist || w.tuck > 0, high);
    if (w.hair) for (let v = 0; v < n; v++) {
      const o = v * 3;
      if (on && on.most < 9) { if (on.banded) { const d = offBand(o); if (d < 0.32) press(pos, o, H, on.most - 0.06 - 0.03 * level + 0.25 * ramp(d, 0.2, 0.32), () => 9); } else press(pos, o, H, on.most, on.rim); }
      // long hair lies on the shoulders' clothes, not in them
      const low = ramp(eye[1] - pos[o + 1], 0.12 * headScale, 0.2 * headScale);
      if (low) { pos[o + 2] += (pos[o + 2] < joints[B.neck * 3 + 2] ? -1 : 1) * thick * low; }
    }
    parts.push({ w, p, pos, tri, n });
  }
  if (spec.hair === 'long' && spec.outfit.top === 'hoodie') { // (worn inside the hood: it ends in there)
    const rim = eye[1] - 0.085 * headScale, end = rim - 0.07 * headScale, middle = joints[B.neck * 3 + 2];
    for (const q of parts) if (q.w.hair) {
      q.tri = q.tri.filter((_, i) => { const k = i - (i % 3); return [0, 1, 2].some((c) => q.pos[q.tri[k + c] * 3 + 1] > end); });
      for (let o = 0; o < q.pos.length; o += 3) { const t = ramp(rim - q.pos[o + 1], 0, 0.06); if (t) { q.pos[o] *= 1 - 0.5 * t; q.pos[o + 1] = Math.max(q.pos[o + 1], end); q.pos[o + 2] += (middle - 0.04 - q.pos[o + 2]) * 0.6 * t; } }
    }
  } else overClothes(parts, joints[B.neck * 3 + 2], eye[1] - 0.02 * headScale);
  if (on) for (const g of on.parts) {
    parts.push({ gear: g, pos: Float32Array.from(g.pos), tri: g.idx, n: g.pos.length / 3 });
  }
  if (made) for (const g of footwear(spec.outfit.shoes, joints, lean && level === 0 ? 1 : level, spec.outfit.bottom === 'skiPants', level === 0)) parts.push({ gear: { slot: 'shoe', shoe: g }, pos: Float32Array.from(g.pos), tri: g.idx, n: g.pos.length / 3 });
  if (HAIR[spec.hair].bun) { const g = bun(H, level, on && on.most < 9 && !on.banded); parts.push({ gear: { slot: 'hair' }, pos: Float32Array.from(g.pos), tri: g.idx, n: g.pos.length / 3 }); }
  if (HAIR[spec.hair].crest && !(on && on.most < 9)) { const g = crest(H, level); parts.push({ gear: { slot: 'hair' }, pos: Float32Array.from(g.pos), tri: g.idx, n: g.pos.length / 3 }); }
  const total = parts.reduce((s, q) => s + q.n, 0), count = parts.reduce((s, q) => s + q.tri.length, 0);
  const position = new Float32Array(total * 3), uv = new Uint16Array(total * 2), boneAt = new Uint8Array(total * 4), weight = new Uint8Array(total * 4), meta = new Uint8Array(total * 4), index = new (total > 65535 ? Uint32Array : Uint16Array)(count);
  const faceParts = [], old = spec.age, F = female ? 'Woman' : 'Man';
  let v0 = 0, i0 = 0, faceEnd = 0, faceIndex = 0;
  const twins = new Uint32Array(total), grown = new Float32Array(total);
  for (const q of parts) {
    const { w, p, pos, tri, n } = q;
    position.set(pos, v0 * 3);
    if (p) {
      const kind = p.kind, isSkin = p.tile === 'head' || p.tile === 'limb', cloth = w.glove ? 'raceSuit' : p.tile;
      const place2 = isSkin && !w.glove ? skinPlace(lib, lib.skinTiles[p.tile === 'limb' ? 'limb' : old > 0.5 ? `old${F}` : female ? 'woman' : 'man']) : p.tile === 'eyes' || p.tile === 'teeth' ? skinPlace(lib, lib.skinTiles[p.tile]) : greyPlace(lib.grey[cloth]);
      const outline = p.cls === 2, channel = place2.channel + (outline ? 8 : 0), ex = p.tile === 'eyes' ? (spec.eyes & 1) * 0.5 : 0, ey = p.tile === 'eyes' ? -(spec.eyes >> 1) * 0.5 : 0;
      for (let v = 0; v < n; v++) {
        const o = v0 + v, u = p.uv[v * 2] / 65535 + ex, t = p.uv[v * 2 + 1] / 65535 + ey, c = (x) => 0.004 + 0.992 * x;
        uv[o * 2] = ((place2.x + c(u)) / 2) * 65535; uv[o * 2 + 1] = ((place2.y + c(t)) / 2) * 65535;
        meta[o * 4] = place2.layer; meta[o * 4 + 1] = channel; meta[o * 4 + 2] = w.slot + (w.one || w.slot === SLOT.SKIN || w.slot === SLOT.GLOVES || w.slot === SLOT.HAIR || w.slot === SLOT.RAW || w.slot === SLOT.TEETH || w.slot === SLOT.LASH ? 0 : p.zone[v]);
        if (kind === 'head') { // (on the man's head: the same vertices on everybody's; with fewer of them the hair's shade would reach over the cheek)
          const hx = p.pos[v * 3] / lib.scale, hy = p.pos[v * 3 + 1] / lib.scale - lib.joints[0][B.eyeL * 3 + 1], hz = p.pos[v * 3 + 2] / lib.scale - lib.joints[0][B.eyeL * 3 + 2];
          const chin = spec.beard ? Math.min(1, spec.beard * 1.25) * beardAt(hx, hy, hz) : 0;
          if (chin > 0.02) grown[o] = chin;
          meta[o * 4 + 3] = 255 * Math.max(chin, spec.hair !== 'none' ? scalpAt(hx, hy, hz) * (at(p) > 0 && hz > -0.08 ? ramp(hy, 0.004, 0.03) : 1) * (HAIR[spec.hair].crest && Math.abs(hx) > 0.022 ? 0.42 : 1) : 0);
        }
        if (kind === 'teeth') meta[o * 4 + 3] = 255 * ramp(lib.joints[0][B.eyeL * 3 + 2] + 0.018 - p.pos[v * 3 + 2] / lib.scale, 0, 0.04); // (how far back in the mouth)
        twins[o] = v0 + p.twin[v];
      }
      boneAt.set(p.boneAt.subarray(0, n * 4), v0 * 4); weight.set(p.weight.subarray(0, n * 4), v0 * 4);
      if (FACE.includes(kind)) { faceParts.push({ p, from: v0, n }); faceEnd = v0 + n; }
    } else {
      const g = q.gear, shoe = g.shoe, s = shoe ? (shoe.slot === 2 ? SLOT.DARK : SLOT.SHOES + shoe.slot) : g.slot === 'hair' ? SLOT.HAIR : g.glass ? SLOT.GLASS : g.slot === 0 ? SLOT.HAT : g.slot === 1 ? (g.rough < 0.1 ? SLOT.HAT + 1 : SLOT.HAT + 1) : SLOT.DARK, flat = greyPlace(lib.grey.wetsuit);
      for (let v = 0; v < n; v++) { const o = v0 + v; uv[o * 2] = 0.25 * 65535; uv[o * 2 + 1] = 0.25 * 65535; meta[o * 4] = flat.layer; meta[o * 4 + 1] = 5; meta[o * 4 + 2] = s; if (shoe) for (let k = 0; k < 4; k++) { boneAt[o * 4 + k] = shoe.bones[v * 4 + k]; weight[o * 4 + k] = shoe.weights[v * 4 + k]; } else { boneAt[o * 4] = B.head; weight[o * 4] = 255; } twins[o] = o; }
    }
    for (let t = 0; t < tri.length; t++) index[i0 + t] = tri[t] + v0;
    if (p && FACE.includes(p.kind)) faceIndex = i0 + tri.length;
    q.from = v0; v0 += n; i0 += tri.length;
  }
  ribs(position, boneAt, weight);
  const normal = new Float32Array(total * 3);
  computeNormals(position, index, twins, normal, 0, count, 0, total);
  // gloves: thicker than the hand; the beard: off the skin; the trousers' waist: in under the top
  for (const q of parts) {
    const by = q.w?.glove ? 0.0042 : q.p?.kind === 'head' && spec.beard ? -1 : q.w?.waist ? -2 : q.w?.slim ? -3 : 0;
    if (!by) continue;
    for (let v = q.from; v < q.from + q.n; v++) { const y = q.p.pos[(v - q.from) * 3 + 1] / lib.scale, d = by === -1 ? grown[v] * 0.0055 * spec.beard : by === -2 ? -0.012 * ramp(y, q.w.below - 0.1, q.w.below - 0.045) : by === -3 ? -0.014 * ramp(y, q.w.slim - 0.02, q.w.slim + 0.04) : by; for (let k = 0; k < 3; k++) position[v * 3 + k] += normal[v * 3 + k] * d; }
  }
  const geometry = new THREE.BufferGeometry(), add = (n, a, size, norm = false) => geometry.setAttribute(n, new THREE.BufferAttribute(a, size, norm));
  add('position', position, 3); add('normal', normal, 3); add('uv', uv, 2, true); add('boneAt', boneAt, 4); add('weight', weight, 4, true); add('tag', meta, 4);
  // (a face that moves is written anew: not static, so that js/gpu-memory.js leaves this geometry as it is instead of drawing
  // a flat copy of it, and not DynamicDrawUsage, which three.js uploads whole in every frame)
  if (level < 2) for (const n of ['position', 'normal']) geometry.attributes[n].setUsage(THREE.StreamDrawUsage);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  let top = 0; for (let v = 0; v < headPiece.verts[at(headPiece)]; v++) top = Math.max(top, head[v * 3 + 1]);
  return { geometry, joints, female, scale: spec.height / top, triangles: count / 3, headScale, level, face: { parts: faceParts, end: faceEnd, indexEnd: faceIndex, twins, base: position.slice(0, faceEnd * 3), scale: headScale }, eye, head: H, visor };
}

/** What the library gives the chest below the shoulder blades goes to the ribs, softly, where a vertex has a bone to spare */
function ribs(pos, boneAt, weight) {
  for (let v = 0; v < pos.length / 3; v++) {
    const k = 1 - ramp(pos[v * 3 + 1], 1.2, 1.4); if (k <= 0) continue;
    let from = -1, to = -1; for (let i = 0; i < 4; i++) { const o = v * 4 + i; if (!weight[o]) to = o; else if (boneAt[o] === B.chest) from = o; }
    if (from < 0) continue;
    const w = Math.round(weight[from] * k); if (!w) continue;
    if (w === weight[from]) boneAt[from] = B.ribs; else if (to >= 0) { boneAt[to] = B.ribs; weight[to] = w; weight[from] -= w; } else if (k > 0.5) boneAt[from] = B.ribs;
  }
}

/** Smooth normals over the seams (twins: the vertex each one lies on), for a range of the mesh */
export function computeNormals(pos, idx, twins, out, i0, i1, v0, v1) {
  out.fill(0, v0 * 3, v1 * 3);
  for (let t = i0; t < i1; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    for (let k = 0; k < 3; k++) { const o = twins[idx[t + k]] * 3; out[o] += x; out[o + 1] += y; out[o + 2] += z; }
  }
  for (let v = v0; v < v1; v++) { const o = v * 3, q = twins[v] * 3; if (q !== o) continue; const l = Math.hypot(out[o], out[o + 1], out[o + 2]) || 1; out[o] /= l; out[o + 1] /= l; out[o + 2] /= l; }
  for (let v = v0; v < v1; v++) { const o = v * 3, q = twins[v] * 3; if (q !== o) { out[o] = out[q]; out[o + 1] = out[q + 1]; out[o + 2] = out[q + 2]; } }
}
export { BONES };
