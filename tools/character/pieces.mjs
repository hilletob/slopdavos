// tools/character/pieces.mjs
// The pieces people are put together from, each for every body of shapes.mjs: what of the skin shows (head and neck, hands,
// forearms, lower legs: nothing else of the body is ever taken along, there are always clothes over it), eyes, teeth,
// brows, lashes, hair, MakeHuman's clothes and the own ones of garments.mjs.
// A piece: { name, cls, tri: [[a, b, c]], zone per vertex, uv per vertex (in its tile), tile, weights, at(shape) -> positions }
import { CACHE, baseMesh, diffuse, fit, proxy, target } from './mh.mjs';
import { SHAPES, WEIGHTS, fitted } from './shapes.mjs';
import { GARMENTS, chartUv, garment, normalsOf } from './garments.mjs';
import { B, BONE_NAMES } from '../../js/character/skeleton.js';

export const CLS = { cloth: 0, skin: 1, hair: 2, raw: 3, leather: 4 };
export const bodies = Object.fromEntries(Object.keys(SHAPES).map((s) => [s, fitted(s)]));
const man = bodies.man, pos = (v) => [man.pos[v * 3], man.pos[v * 3 + 1], man.pos[v * 3 + 2]];
const bump = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Split corners into vertices where the uv or the zone differs: corners: [[{ v, u: [u, v], z }, …3] …] */
function weld(corners) {
  const ids = new Map(), src = [], uv = [], zone = [], tri = [];
  for (const t of corners) tri.push(t.map(({ v, u, z }) => { const k = `${v}|${u[0].toFixed(5)}|${u[1].toFixed(5)}|${z}`; if (!ids.has(k)) { ids.set(k, src.length); src.push(v); uv.push(u); zone.push(z); } return ids.get(k); }));
  return { src, uv, zone, tri: tri.filter(([a, b, c]) => a !== b && b !== c && a !== c) };
}
const four = (m) => { const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((t, x) => t + x[1], 0) || 1; return l.map(([b, w]) => [b, w / s]); };
const blend = (list) => { const m = new Map(); for (const [v, w] of list) if (w) for (const [b, k] of WEIGHTS[v]) m.set(b, (m.get(b) || 0) + k * w); for (const [b, w] of m) if (w <= 0) m.delete(b); return four(m); };

// --- from the body itself -------------------------------------------------------------------------------------------------
function skinPiece(name, keep, tile) {
  const b = baseMesh(), corners = [];
  for (const f of b.faces) {
    if (f.g !== 'body' || !f.v.every(keep)) continue;
    for (let i = 1; i < f.v.length - 1; i++) corners.push([0, i, i + 1].map((k) => ({ v: f.v[k], u: [b.uv[f.t[k] * 2], b.uv[f.t[k] * 2 + 1]], z: 0 })));
  }
  const w = weld(corners);
  return { name, cls: CLS.skin, tile, ...w, base: w.src, weights: w.src.map((v) => WEIGHTS[v]), at: (s, P = s.pos) => Float64Array.from(w.src.flatMap((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]])) };
}
const share = (v, re) => WEIGHTS[v].reduce((s, [b, w]) => s + (re.test(BONE_NAMES[b]) ? w : 0), 0);
const wristD = (v, i) => { const s = 'LR'[i], E = [0, 1, 2].map((k) => man.joints[B[`forearm${s}`] * 3 + k]), W = [0, 1, 2].map((k) => man.joints[B[`hand${s}`] * 3 + k]), d = W.map((x, k) => x - E[k]), l = Math.hypot(...d), p = pos(v); return (p[0] - E[0]) * d[0] / l + (p[1] - E[1]) * d[1] / l + (p[2] - E[2]) * d[2] / l - l; }; // (m past the wrist)
const shoulderD = (v, i) => { const s = 'LR'[i], S = [0, 1, 2].map((k) => man.joints[B[`upperArm${s}`] * 3 + k]), E = [0, 1, 2].map((k) => man.joints[B[`forearm${s}`] * 3 + k]), d = E.map((x, k) => x - S[k]), l = Math.hypot(...d), p = pos(v); return ((p[0] - S[0]) * d[0] + (p[1] - S[1]) * d[1] + (p[2] - S[2]) * d[2]) / l; };
export function skinPieces() {
  const out = [skinPiece('head', (v) => { const p = pos(v); return p[1] > 1.425 && Math.abs(p[0]) < 0.12 && share(v, /upperArm/) < 0.05; }, 'head')];
  for (const i of [0, 1]) {
    const s = 'LR'[i], arm = new RegExp(`^(upperArm|forearm|hand|finger).*${s}$`), hand = new RegExp(`^(forearm|hand|finger).*${s}$`);
    out.push(skinPiece(`hand${s}`, (v) => share(v, hand) > 0.9 && wristD(v, i) > -0.035, 'limb'));
    out.push(skinPiece(`arm${s}`, (v) => share(v, arm) > 0.6 && shoulderD(v, i) > 0.1 && wristD(v, i) < -0.012, 'limb'));
    out.push(skinPiece(`leg${s}`, (v) => share(v, new RegExp(`^(thigh|shin|foot)${s}$`)) > 0.9 && pos(v)[1] < 0.57 && pos(v)[1] > 0.075, 'limb'));
  }
  return out;
}

// --- bound to the body by an .mhclo ---------------------------------------------------------------------------------------
/** pick(component, faces' box) → zone number or null (left out); a component is a connected part, the largest first */
function bound(name, file, { cls = CLS.cloth, tile = name, pick = () => 0, zoneAt = null } = {}) {
  const px = proxy(file), o = px.obj, par = px.verts.map((_, i) => i), root = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  for (const f of o.faces) for (const v of f.v) par[root(v)] = root(f.v[0]);
  const parts = new Map();
  for (const f of o.faces) { const r = root(f.v[0]); if (!parts.has(r)) parts.set(r, []); parts.get(r).push(f); }
  const corners = [];
  [...parts.values()].sort((a, b) => b.length - a.length).forEach((faces, i) => {
    const z = pick(i, faces);
    if (z === null) return;
    for (const f of faces) for (let k = 1; k < f.v.length - 1; k++) {
      const c = [0, k, k + 1].map((q) => ({ v: f.v[q], u: [o.uv[f.t[q] * 2], o.uv[f.t[q] * 2 + 1]], z }));
      if (zoneAt) { const zz = zoneAt(i, [0, 1].map((q) => (c[0].u[q] + c[1].u[q] + c[2].u[q]) / 3)); for (const x of c) x.z = zz; }
      corners.push(c);
    }
  });
  const w = weld(corners), mats = w.src.map((v) => px.verts[v]);
  // (a bound mesh's offsets are along the axes of MakeHuman's pose, in its measures: put on the raw body, carried to the
  // fitted one with the nearest base vertices' own shift and stretch)
  const at = (s, P = s.pos, RawP = s.raw) => {
    const raw = fit({ verts: mats, scale: px.scale }, RawP), out = new Float64Array(mats.length * 3);
    mats.forEach(({ v, w: k }, i) => {
      const a = [0, 1, 2].map((q) => RawP[v[0] * 3 + q] * k[0] + RawP[v[1] * 3 + q] * k[1] + RawP[v[2] * 3 + q] * k[2]);
      let off = [0, 1, 2].map((q) => (raw[i * 3 + q] - a[q]) * s.g);
      const l = legTurn(s, mats[i]); if (l) off = l(off);
      for (let q = 0; q < 3; q++) out[i * 3 + q] = P[v[0] * 3 + q] * k[0] + P[v[1] * 3 + q] * k[1] + P[v[2] * 3 + q] * k[2] + off[q];
    });
    return out;
  };
  return softCrotch(hangFree({ name, cls, tile, ...w, weights: mats.map(({ v, w: k }) => blend(v.map((x, i) => [x, k[i]]))), at, texture: px.material ? diffuse(px.material) : null }));
}
// (the feet are turned straight ahead: so are the shoes' offsets)
const turns = new WeakMap();
function legTurn(s, m) {
  const side = share(m.v[0], /^(foot|toe)L$/) > 0.5 ? 0 : share(m.v[0], /^(foot|toe)R$/) > 0.5 ? 1 : -1;
  if (side < 0) return null;
  if (!turns.has(s)) turns.set(s, [0, 1].map((i) => { // the turn the fitted foot got: from two points of the sole
    const L = [], R = []; for (let v = 0; v < 13380; v++) if (share(v, new RegExp(`^foot${'LR'[i]}$`)) > 0.98) L.push(v);
    L.sort((a, b) => s.pos[a * 3 + 2] - s.pos[b * 3 + 2]); R.push(L[0], L.at(-1));
    const an = (P) => Math.atan2(P[R[1] * 3] - P[R[0] * 3], P[R[1] * 3 + 2] - P[R[0] * 3 + 2]);
    return an(s.pos) - an(s.raw);
  }));
  const a = turns.get(s)[side], c = Math.cos(a), n = Math.sin(a);
  return (o) => [o[0] * c + o[2] * n, o[1], o[2] * c - o[0] * n];
}

/** The upper teeth (what an opening jaw leaves where it is) a little further down: they show under a laughing lip */
function lowered(p) {
  const a = p.at(man), b = p.at(man, headShift(man, moved(man.raw, [['targets/faceunits/jawOpen.target', 1]])), moved(man.raw, [['targets/faceunits/jawOpen.target', 1]])), up = Float64Array.from({ length: a.length / 3 }, (_, v) => 1 - bump(a[v * 3 + 1] - b[v * 3 + 1], 0.001, 0.005));
  return { ...p, at: (s, ...more) => { const P = p.at(s, ...more); for (let v = 0; v < up.length; v++) P[v * 3 + 1] -= 0.0026 * up[v] * (s.g / man.g); return P; } };
}
const C = 'clothes/', cl = (n) => `${C}${n}/${n}.mhclo`;
export function boundPieces(sampleSuit) {
  const box = (faces, uvs) => faces; void box; void baseMesh;
  return [
    bound('eyes', 'eyes/low-poly/low-poly.mhclo', { cls: CLS.raw, tile: 'eyes' }),
    lowered(bound('teeth', 'teeth/teeth_base/teeth_base.mhclo', { cls: CLS.raw, tile: 'teeth' })),
    bound('lashes', 'eyelashes/eyelashes01/eyelashes01.mhclo', { cls: CLS.hair, tile: 'lashes' }),
    ...[1, 6, 8, 9].map((n, i) => bound(`brows${i + 1}`, `eyebrows/eyebrow00${n}/eyebrow00${n}.mhclo`, { cls: CLS.hair, tile: `brows${i + 1}` })),
    ...[['curly', 'afro01'], ['short', 'short01'], ['messy', 'short02'], ['fringe', 'short03'], ['slick', 'short04'], ['bobSide', 'bob01'], ['bob', 'bob02'], ['braid', 'braid01'], ['long', 'long01'], ['ponytail', 'ponytail01']].map(([n, f]) => bound(n, `hair/${f}/${f}.mhclo`, { cls: CLS.hair })),
    bound('tee', cl('male_casualsuit04'), { pick: (i) => (i === 1 ? 0 : null) }),
    bound('longsleeve', cl('male_casualsuit02'), { pick: (i) => (i === 0 ? 0 : null) }),
    bound('shirt', cl('male_casualsuit03'), { pick: (i) => (i === 0 ? 0 : null) }),
    bound('fieldJacket', cl('male_casualsuit05'), { pick: (i) => [0, null, 1, 1][i] ?? null }),
    bound('jeans', cl('male_casualsuit04'), { pick: (i) => (i === 0 ? 0 : null) }),
    bound('sportPants', cl('female_sportsuit01'), { tile: 'sportPants', pick: (i) => (i === 1 ? 0 : null), zoneAt: null }),
    bound('suitJacket', cl('male_elegantsuit01'), { tile: 'suit', pick: (i) => (i === 0 ? 0 : null), zoneAt: (i, u) => sampleSuit(u) }),
    bound('suitTrousers', cl('male_elegantsuit01'), { tile: 'suit', pick: (i) => (i === 1 ? 0 : null) }),
    bound('dungarees', cl('male_worksuit01'), { tile: 'work', pick: (i) => (i === 1 ? 1 : 0) }),
    bound('blouse', cl('female_elegantsuit01'), { tile: 'blouse', pick: (i) => (i === 0 ? 0 : null) }),
    bound('skirt', cl('female_elegantsuit01'), { tile: 'blouse', pick: (i) => (i === 1 ? 0 : null) }),
    bound('leatherShoes', cl('shoes01'), { cls: CLS.leather, pick: (i) => (i < 2 ? 0 : 1) }),
    bound('sneakers', cl('shoes02'), { pick: (i) => (i < 2 ? 0 : 1) }),
    bound('hikingShoes', cl('shoes03'), { cls: CLS.leather, pick: (i) => (i < 2 ? 0 : i < 4 ? 1 : 0) })
  ];
}

// --- the own cuts ---------------------------------------------------------------------------------------------------------
export function ownPieces() {
  return Object.entries(GARMENTS).map(([name, G]) => {
    const g = garment({ name, ...G }), uv = chartUv(g, G.layout), w = weld(g.tri.map((t, i) => [0, 1, 2].map((k) => ({ v: t[k], u: uv[i][k], z: t[3] }))));
    const weights = w.src.map((v) => blend([...g.mix[v]])), cache = new Map();
    const at = (s, P = s.pos) => { if (P !== s.pos) return null; if (!cache.has(s)) cache.set(s, g.build(s)); const R = cache.get(s); return Float64Array.from(w.src.flatMap((v) => [R[v * 3], R[v * 3 + 1], R[v * 3 + 2]])); };
    return softCrotch(hangFree({ name, cls: name === 'bootLegs' ? CLS.leather : CLS.cloth, tile: name, own: G, ...w, weights, at }));
  });
}

/**
 * The crotch of trousers and suits: where the thighs meet, neighbours went with different bones and stood out as a crumpled fold once the
 * hips are bent deep (tuck, sitting). Their weights flow into each other there, over the seams of the picture too, alike on both sides
 */
const TROUSERS = /^(jeans|suitTrousers|sportPants|skiPants|tights|shorts|hockeyPants|raceSuit|wetsuit|dungarees)$/;
function softCrotch(p) {
  if (!TROUSERS.test(p.name)) return p;
  const P = p.at(man), n = P.length / 3, ids = new Map(), id = new Int32Array(n), key = (v) => `${Math.round(P[v * 3] * 5e3)},${Math.round(P[v * 3 + 1] * 5e3)},${Math.round(P[v * 3 + 2] * 5e3)}`;
  for (let v = 0; v < n; v++) { const k = key(v); if (!ids.has(k)) ids.set(k, ids.size); id[v] = ids.get(k); }
  const N = ids.size, near = Array.from({ length: N }, () => new Set()), at = [], soft = new Float64Array(N); let W = Array.from({ length: N }, () => new Float64Array(BONE_NAMES.length));
  for (let v = 0; v < n; v++) { at[id[v]] = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; W[id[v]].fill(0); for (const [b, w] of p.weights[v]) W[id[v]][b] = w; }
  for (const t of p.tri) for (let i = 0; i < 3; i++) { const a = id[t[i]], b = id[t[(i + 1) % 3]]; if (a !== b) { near[a].add(b); near[b].add(a); } }
  for (let v = 0; v < N; v++) { const [x, y, z] = at[v]; soft[v] = 1 - bump(Math.hypot(x / 0.11, (y - 0.84) / 0.12, (z - 0.02) / 0.22), 0.6, 1); }
  for (let k = 0; k < 60; k++) W = W.map((w, v) => { if (!soft[v] || !near[v].size) return w; const out = new Float64Array(w.length); for (const u of near[v]) for (let b = 0; b < out.length; b++) out[b] += W[u][b] / near[v].size; for (let b = 0; b < out.length; b++) out[b] = w[b] + (out[b] - w[b]) * 0.6 * soft[v]; return out; });
  p.weights = p.weights.map((list, v) => (soft[id[v]] ? four(new Map([...W[id[v]]].map((w, b) => [b, w]).filter(([, w]) => w > 0.002))) : list));
  return p;
}

/**
 * A top's skirt hangs from the hips, it is not bound to each leg like trousers: its back goes with the pelvis, its front with the laps
 * (js/character/skeleton.js), one going over into the other across the middle
 */
const HANGING = new Set(['tee', 'shirt', 'fieldJacket', 'suitJacket', 'blouse']), TIGHT = new Set(['raceSuit', 'wetsuit']);
const LEGS = BONE_NAMES.map((n, i) => (/^(pelvis|thigh|shin)/.test(n) ? i : -1)).filter((i) => i >= 0);
function hangFree(p) {
  if (!HANGING.has(p.name) && (p.own?.layout !== 'top' || TIGHT.has(p.name))) return p;
  const at = p.at(man);
  p.weights = p.weights.map((list, v) => {
    const own = list.reduce((s, [b, w]) => s + (LEGS.includes(b) ? w : 0), 0), [x, y, z] = [at[v * 3], at[v * 3 + 1], at[v * 3 + 2]];
    if (y > 1.08 || (own < 0.02 && y > 1)) return list;
    const inner = p.name === 'fieldJacket' && p.zone[v] === 1 ? 0.8 : 1; // (the shirt under the open jacket stays behind it)
    const lap = own * (1 - bump(y, 0.84, 1.06)) * bump(z, -0.08, 0.05) * inner, left = bump(x, -0.09, 0.09), m = new Map(list.filter(([b]) => !LEGS.includes(b)));
    m.set(B.pelvis, own - lap); m.set(B.lapL, lap * left); m.set(B.lapR, lap * (1 - left)); for (const [b, w] of m) if (w < 0.002) m.delete(b);
    return four(m);
  });
  return p;
}

// --- what a face can do and how faces differ ------------------------------------------------------------------------------
const U = (...n) => Object.fromEntries(n.flatMap((x) => { const [k, w = 1] = Array.isArray(x) ? x : [x]; return /^(eyeBlink|browInnerUp|jaw|mouthPucker|mouthFunnel|cheekPuff|mouthClose|mouthShrug|mouthRoll)/.test(k) ? [[k, w]] : [[`${k}Left`, w], [`${k}Right`, w]]; }));
export const EXPRESSIONS = {
  blinkL: U('eyeBlinkLeft'), blinkR: U('eyeBlinkRight'), squint: U('eyeSquint', ['cheekSquint', 0.25]), wide: U('eyeWide'), lidsDown: U('eyeLookDown'),
  browUp: U('browOuterUp', ['browInnerUp', 0.7]), browWorry: U('browInnerUp'), browDown: U('browDown'),
  jaw: U('jawOpen'), smile: U('mouthSmile', ['cheekSquint', 0.2], ['mouthDimple', 0.3]), frown: U('mouthFrown', ['mouthShrugLower', 0.4]), pucker: U('mouthPucker'), funnel: U('mouthFunnel'),
  stretch: U('mouthStretch'), press: U('mouthPress', ['mouthRollLower', 0.35], ['mouthRollUpper', 0.35]), upper: U('mouthUpperUp'), lower: U('mouthLowerDown'), sneer: U('noseSneer'), puff: U('cheekPuff')
};
/** The raw body with target files added, [path, weight] each */
function moved(raw, list, mask = null) {
  const P = Float64Array.from(raw);
  for (const [file, w] of list) { const t = target(file); t.index.forEach((v, i) => { const k = w * (mask ? mask[v] : 1); if (k) for (let q = 0; q < 3; q++) P[v * 3 + q] += t.delta[i * 3 + q] * k; }); }
  return P;
}
const headShift = (s, P) => { const out = Float64Array.from(s.pos); for (let v = 0; v < P.length / 3; v++) for (let q = 0; q < 3; q++) out[v * 3 + q] += (P[v * 3 + q] - s.raw[v * 3 + q]) * s.g; return out; };
/** A face piece's offsets under an expression, on the man (m) */
export function expressionOffsets(piece, units) {
  const P = moved(man.raw, Object.entries(units).map(([k, w]) => [`targets/faceunits/${k}.target`, w])), a = piece.at(man), b = piece.at(man, headShift(man, P), P);
  return b.map((x, i) => x - a[i]);
}

// Faces: MakeHuman's own sliders, mixed by hand, held off the skull (hair and caps fit everybody) and the ears
const pair = (n) => [`targets/eyes/l-${n}.target`, `targets/eyes/r-${n}.target`], cheeks = (n) => [`targets/cheek/l-${n}.target`, `targets/cheek/r-${n}.target`];
const F = (o) => Object.entries(o).flatMap(([k, w]) => (k.startsWith('eye-') ? pair(k) : k.startsWith('cheek-') ? cheeks(k) : k.startsWith('race-') ? [`targets/macrodetails/${k.slice(5)}.target`] : [`targets/${k.split('-')[0]}/${k}.target`]).map((f) => [f, w]));
export const FACES = {
  man: [
    {}, { 'nose-scale-horiz-incr': 0.5, 'chin-width-incr': 0.6, 'head-square': 0.5, 'nose-hump-incr': 0.4 }, { 'nose-scale-vert-incr': 0.5, 'chin-height-incr': 0.5, 'head-rectangular': 0.4, 'cheek-bones-incr': 0.5 },
    { 'head-round': 0.6, 'cheek-volume-incr': 0.6, 'nose-point-up': 0.4, 'chin-prominent-decr': 0.4 }, { 'nose-greek-incr': 0.5, 'chin-cleft-incr': 0.7, 'eye-height2-decr': 0.4, 'mouth-scale-horiz-incr': 0.4 }, { 'nose-curve-concave': 0.5, 'nose-scale-depth-decr': 0.4, 'head-triangular': 0.4, 'mouth-lowerlip-volume-incr': 0.5 },
    { 'race-asian-male-young': 0.75, 'race-caucasian-male-young': -0.75 }, { 'race-african-male-young': 0.75, 'race-caucasian-male-young': -0.75 }
  ],
  woman: [
    {}, { 'nose-point-up': 0.5, 'head-oval': 0.6, 'mouth-lowerlip-volume-incr': 0.4 }, { 'head-round': 0.6, 'cheek-volume-incr': 0.5, 'nose-scale-horiz-incr': 0.3 }, { 'nose-scale-vert-incr': 0.4, 'cheek-bones-incr': 0.7, 'chin-height-incr': 0.3, 'head-rectangular': 0.3 },
    { 'head-invertedtriangular': 0.5, 'eye-scale-incr': 0.4, 'nose-scale-depth-decr': 0.4, 'mouth-scale-horiz-incr': 0.3 }, { 'nose-hump-incr': 0.5, 'nose-scale-depth-incr': 0.3, 'chin-width-incr': 0.4, 'mouth-scale-horiz-incr': 0.4 },
    { 'race-asian-female-young': 0.75, 'race-caucasian-female-young': -0.75 }, { 'race-african-female-young': 0.75, 'race-caucasian-female-young': -0.75 }
  ],
  boy: [{}, { 'head-round': 0.5, 'nose-point-up': 0.5, 'cheek-volume-incr': 0.4 }, { 'race-asian-male-child': 0.7, 'race-caucasian-male-child': -0.7 }, { 'race-african-male-child': 0.7, 'race-caucasian-male-child': -0.7 }],
  girl: [{}, { 'head-oval': 0.5, 'nose-point-up': 0.4, 'eye-scale-incr': 0.3 }, { 'race-asian-female-child': 0.7, 'race-caucasian-female-child': -0.7 }, { 'race-african-female-child': 0.7, 'race-caucasian-female-child': -0.7 }]
};
const MASK = {};
function faceMask(shape) { // 1 on the face, 0 on the skull, the ears and down the neck
  return (MASK[shape] ??= (() => {
    const s = bodies[shape], n = s.pos.length / 3, eye = [0, 1, 2].map((k) => s.joints[B.eyeL * 3 + k]), h = s.g / man.g, m = new Float64Array(n);
    for (let v = 0; v < n; v++) { const x = Math.abs(s.pos[v * 3]) / h, y = (s.pos[v * 3 + 1] - eye[1]) / h, z = (s.pos[v * 3 + 2] - eye[2]) / h; m[v] = share(v, /^(head|eye|neck)/) * bump(z, -0.075, -0.035) * (1 - bump(y, 0.03, 0.062)) * bump(y, -0.135, -0.1) * (1 - bump(x, 0.066, 0.078)); }
    return m;
  })());
}
const EVERY = { woman: { 'chin-width-decr': 0.45, 'chin-jaw-drop-decr': 0.25, 'eye-scale-incr': 0.35, 'mouth-upperlip-volume-incr': 0.35, 'mouth-lowerlip-volume-incr': 0.3, 'nose-scale-horiz-decr': 0.35, 'nose-scale-depth-decr': 0.2 }, girl: { 'eye-scale-incr': 0.3 } }; // (in all their faces)
export function faceOffsets(piece, shape, recipe) {
  const s = bodies[shape], list = [...F(EVERY[shape] || {}), ...F(recipe)];
  if (!list.length) return null;
  const P = moved(s.raw, list, faceMask(shape));
  // (a race's targets carry the whole body along: what the mask leaves is taken about the eyes, which stay where they are)
  const shift = [0, 1, 2].map((q) => { let d = 0, k = 0; for (const v of [...Array(72).keys()].flatMap((i) => [14598 + i, 14670 + i])) { d += P[v * 3 + q] - s.raw[v * 3 + q]; k++; } return q ? d / k : 0; }), m = faceMask(shape);
  for (let v = 0; v < P.length / 3; v++) for (let q = 1; q < 3; q++) P[v * 3 + q] -= shift[q] * m[v];
  const a = piece.at(s), b = piece.at(s, headShift(s, P), P);
  return b.map((x, i) => x - a[i]);
}
export { normalsOf, CACHE };
