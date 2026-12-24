import { msg } from './messages.js';
import { mulberry32 } from './missions-data-work.js';
import { createStreak, lose, multiplier, raise } from './missions-data-snowwork.js';

// js/missions-data-mushrooms.js
// Mushrooms in the forest at the mouth of the Dischmatal: the rules, three.js-free (js/missions-mushrooms.js is the runtime,
// js/mushroom-models.js the mushrooms, tests/missions-mushrooms.test.mjs plays them with bots).
//
// Real: in Graubünden nobody may gather more than two kilos a day, and nothing from the 1st to the 10th of a month (Südostschweiz,
// Kanton Graubünden); the control looks through the basket for nothing, and nobody should eat what it has not seen (BLV). The
// four pairs are the ones it warns of in a mountain spruce forest: porcini and bitter bolete (the net on the stem, the colour of
// the pores), chanterelle and false chanterelle (ridges or gills), saffron milkcap and woolly milkcap (orange or white milk), the
// gypsy mushroom with its ring and the deadly webcap without one.
//
//   seeking    one sees them between the trees, or does not
//   looking    on one's knees: turn it over, cut it open. Each look costs time, each leaves less to chance; what one took is only
//              told at the control. Old ones are heavy and soft, worms are seen in the cut alone
//   two kilos  a full basket takes a better one for the poorest in it
//   control    it shuts. On the table one after the other: every good one in a row counts more, one bad one breaks the row
//
// The game's: the table at the forest's edge (the control of Davos sat in the Villa Vecchia in Davos Dorf), where what grows.
// World frame: js/davos-frame.js.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m))} m`);
const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

export const SHROOM = {
  start: { x: 1590, z: -84, heading: 0.15 },
  table: { x: 1592, z: -77, r: 4.2 }, // the control at the forest's edge, by the Dischmastrasse
  field: { x0: 1560, x1: 1720, z0: -58, z1: 100 },
  limitG: 2000, shutS: 300, // g, s
  reach: 1.8, notice: 6, // m: to kneel at one; the badge
  look: 1.0, cut: 1.3, // s
  lay: 0.62, // s a mushroom on the table
  perGood: 0.34, // of a step on the multiplier
  points: { left: 15, inedible: 40, worms: 25, poison: 160, deadly: 400 }
};
/**
 * The kinds: `worth` points per 100 g (null: not for the pan), `harm` which penalty; what one sees of them from above, turned
 * over and cut, in both languages
 */
export const KINDS = {
  porcini: { name: ['Porcino', 'Steinpilz'], worth: 40, grams: [140, 330], like: 'bitter',
    above: ['Brown cap, a thick pale stem', 'Brauner Hut, dicker heller Stiel'], under: ['Pores, white to yellowish. On the stem a fine white net', 'Röhren, weiss bis gelblich. Am Stiel ein feines weisses Netz'], cut: ['White flesh that stays white, a nutty smell', 'Weisses Fleisch, das weiss bleibt, riecht nussig'] },
  bitter: { name: ['Bitter bolete', 'Gallenröhrling'], worth: null, harm: 'inedible', grams: [120, 260], like: 'porcini',
    above: ['Brown cap, a thick brownish stem', 'Brauner Hut, dicker bräunlicher Stiel'], under: ['Pores with a touch of pink. On the stem a coarse dark net', 'Röhren mit einem Stich Rosa. Am Stiel ein grobes dunkles Netz'], cut: ['White flesh, a trace of pink at the edge', 'Weisses Fleisch, am Rand eine Spur Rosa'] },
  chanterelle: { name: ['Chanterelle', 'Eierschwamm'], worth: 52, grams: [50, 130], like: 'falseChanterelle',
    above: ['Egg-yellow, wavy rim, several together', 'Eigelb, welliger Rand, mehrere beisammen'], under: ['Blunt ridges, forked, running down the stem', 'Stumpfe Leisten, gegabelt, am Stiel herablaufend'], cut: ['Firm, whitish flesh, smells of apricots', 'Festes, weissliches Fleisch, riecht nach Aprikosen'] },
  falseChanterelle: { name: ['False chanterelle', 'Falscher Eierschwamm'], worth: null, harm: 'inedible', grams: [40, 100], like: 'chanterelle',
    above: ['Orange-yellow, rolled rim, several together', 'Orangegelb, eingerollter Rand, mehrere beisammen'], under: ['Thin gills, crowded, easily bent', 'Dünne Lamellen, dicht gedrängt, leicht zu biegen'], cut: ['Soft orange flesh, hardly any smell', 'Weiches, oranges Fleisch, riecht kaum'] },
  saffron: { name: ['Saffron milkcap', 'Reizker'], worth: 28, grams: [60, 130], like: 'woolly',
    above: ['Orange cap with rings, a bare rim', 'Oranger Hut mit Ringen, kahler Rand'], under: ['Orange gills, green spots here and there', 'Orange Lamellen, da und dort grüne Flecken'], cut: ['Milk as orange as carrots', 'Milch, orange wie Rüebli'] },
  woolly: { name: ['Woolly milkcap', 'Birkenreizker'], worth: null, harm: 'poison', grams: [60, 130], like: 'saffron',
    above: ['Pinkish cap with rings, a woolly rim', 'Rosa Hut mit Ringen, wolliger Rand'], under: ['Pale gills, flesh-coloured', 'Blasse, fleischfarbene Lamellen'], cut: ['White milk', 'Weisse Milch'] },
  gypsy: { name: ['Gypsy mushroom', 'Reifpilz'], worth: 26, grams: [50, 110], like: 'webcap',
    above: ['Straw-yellow cap, as if hoar frost lay on it', 'Strohgelber Hut, wie mit Reif überzogen'], under: ['Clay-brown gills, a white ring round the stem', 'Lehmbraune Lamellen, ein weisser Ring am Stiel'], cut: ['Pale flesh, a mild smell', 'Blasses Fleisch, riecht mild'] },
  webcap: { name: ['Deadly webcap', 'Spitzgebuckelter Raukopf'], worth: null, harm: 'deadly', grams: [40, 90], like: 'gypsy',
    above: ['Fox-brown cap with a pointed hump', 'Fuchsbrauner Hut mit spitzem Buckel'], under: ['Rust-brown gills far apart, no ring, yellow bands on the stem', 'Rostbraune, weit stehende Lamellen, kein Ring, gelbe Bänder am Stiel'], cut: ['Yellow-brown flesh, smells of radish', 'Gelbbraunes Fleisch, riecht nach Rettich'] },
  flyAgaric: { name: ['Fly agaric', 'Fliegenpilz'], worth: null, harm: 'poison', grams: [80, 180], like: null,
    above: ['Red cap with white flakes', 'Roter Hut mit weissen Flocken'], under: ['White gills, a ring, a bulb at the foot', 'Weisse Lamellen, ein Ring, unten eine Knolle'], cut: ['White flesh, yellow under the skin', 'Weisses Fleisch, gelb unter der Haut'] }
};
export const kindName = (k) => msg(...KINDS[k].name);
// How many places of each; the share of the good ones that are old (heavy, soft) or have worms in them
const GROWS = { porcini: 11, bitter: 7, chanterelle: 9, falseChanterelle: 7, saffron: 7, woolly: 5, gypsy: 7, webcap: 5, flyAgaric: 7 }, OLD = 0.26, WORMS = 0.2;

/** What grows where this time: [{ i, kind, x, z, grams, old, worms, size, yaw }]; inForest(x, z): the caller's test, null: anywhere;
 *  lit(x, z): does the sun reach the ground there? where it does they stand, as long as there is such a place */
export function growMushrooms(seed, inForest = null, lit = null, F = SHROOM.field) {
  const rnd = mulberry32(seed), out = [], spots = [];
  // (they come in places: a clump of three to five of different kinds not far from each other, and some alone)
  for (let k = 0; k < 400 && spots.length < 17; k++) { const x = F.x0 + rnd() * (F.x1 - F.x0), z = F.z0 + rnd() * (F.z1 - F.z0); if ((!inForest || inForest(x, z)) && (!lit || k > 300 || lit(x, z)) && !spots.some((s) => Math.hypot(s.x - x, s.z - z) < 17)) spots.push({ x, z }); }
  for (const [kind, n] of Object.entries(GROWS)) for (let i = 0, tries = 0; i < n && tries < 260; tries++) {
    const s = spots[Math.floor(rnd() * spots.length)], loose = rnd() < 0.3, r = loose ? 3 + 11 * rnd() : 1.6 + 5.4 * Math.sqrt(rnd()), w = rnd() * 6.283, x = s.x + Math.cos(w) * r, z = s.z + Math.sin(w) * r;
    if ((inForest && !inForest(x, z)) || (lit && tries < 200 && !lit(x, z)) || out.some((m) => Math.hypot(m.x - x, m.z - z) < 1.9)) continue;
    const good = KINDS[kind].worth !== null, old = good && rnd() < OLD, worms = good && !old && rnd() < WORMS, [a, b] = KINDS[kind].grams, f = rnd();
    out.push({ i: out.length, kind, x: +x.toFixed(2), z: +z.toFixed(2), grams: Math.round((a + (b - a) * f) * (old ? 1.35 : 1) / 5) * 5, old, worms, size: 0.86 + 0.34 * f + (old ? 0.14 : 0), yaw: rnd() * 6.283, gone: false, under: false, cut: false });
    i++;
  }
  return out;
}

export function createShrooms(seed = Math.floor(Math.random() * 1e9), inForest = null, lit = null) {
  return { seed, t: 0, items: growMushrooms(seed, inForest, lit), at: null, act: null, basket: [], grams: 0, seen: 0, left: 0, missed: 0, streak: createStreak(3, 1e9), points: 0, laying: null, shut: false, done: false, verdict: [], events: [] };
}
const ev = (g, kind, o = {}) => g.events.push({ kind, ...o });
/** Points of a mushroom on the table before the multiplier: below zero for what must not be there */
export function valueOf(m, S = SHROOM) {
  const K = KINDS[m.kind];
  if (K.worth === null) return -S.points[K.harm];
  if (m.worms) return -S.points.worms;
  return Math.round((K.worth * m.grams / 100) * (m.old ? 0.3 : 1));
}
export function nearShroom(g, x, z, reach = SHROOM.reach) {
  let best = null, d = reach;
  for (const m of g.items) { if (m.gone) continue; const q = Math.hypot(m.x - x, m.z - z); if (q < d) { d = q; best = m; } }
  return best;
}
export function kneelAt(g, m) { if (!m || g.at || g.laying) return false; g.at = m; g.act = null; g.seen++; ev(g, 'kneel', { m }); return true; }
/** Turn it over or cut it: 'under' | 'cut' */
export function examine(g, what) {
  if (!g.at || g.act || g.at[what]) return false;
  g.act = { what, t: 0, of: what === 'cut' ? SHROOM.cut : SHROOM.look }; ev(g, what); return true;
}
/** Into the basket: over two kilos the poorest ones in it go for it, if it is worth more than they are by looks (nobody knows better) */
const looks = (m) => (KINDS[m.kind].worth ?? KINDS[KINDS[m.kind].like || 'gypsy']?.worth ?? 0) * (m.old && (m.under || m.cut) ? 0.3 : 1); // (per 100 g, as it looks)
export function take(g, S = SHROOM) {
  const m = g.at;
  if (!m || g.act) return null;
  const out = [];
  let free = S.limitG - g.grams;
  for (const o of [...g.basket].sort((a, b) => looks(a) - looks(b))) { if (free >= m.grams) break; if (looks(o) >= looks(m)) break; out.push(o); free += o.grams; }
  if (free < m.grams) { ev(g, 'full', { m }); return 'full'; }
  for (const o of out) { g.basket.splice(g.basket.indexOf(o), 1); g.grams -= o.grams; }
  g.basket.push(m); g.grams += m.grams; m.gone = true; g.at = null; ev(g, out.length ? 'swapped' : 'taken', { m, out: out.length });
  return 'taken';
}
export function leave(g) {
  const m = g.at;
  if (!m || g.act) return false;
  m.gone = true; g.at = null;
  if (valueOf(m) < 0) g.left++; else if (!m.old) g.missed++;
  ev(g, 'left', { m }); return true;
}
/** At the table: the basket goes onto it, once */
export function layOut(g) { if (g.laying || g.at || g.shut) return false; g.laying = { i: 0, t: 0.8 }; ev(g, 'control', { n: g.basket.length }); return true; }

export function stepShrooms(g, dt, S = SHROOM) {
  if (g.done) return;
  if (g.laying) {
    const L = g.laying;
    if ((L.t -= dt) > 0) return;
    if (L.i < g.basket.length) {
      const m = g.basket[L.i++], v = valueOf(m), mult = v > 0 ? multiplier(g.streak) : 1, got = v * mult;
      g.points = Math.max(0, g.points + got); L.t = v < 0 ? S.lay * 2 : S.lay;
      if (v > 0) raise(g.streak, S.perGood); else lose(g.streak);
      g.verdict.push({ m, got, mult }); ev(g, 'verdict', { m, got, mult, harm: v < 0 ? KINDS[m.kind].harm || 'worms' : null });
      return;
    }
    if (!L.last) { L.last = true; L.t = 1.3; g.leftPoints = g.left * S.points.left; g.points += g.leftPoints; if (g.leftPoints) ev(g, 'wellLeft', { n: g.left, got: g.leftPoints }); return; }
    g.done = true; ev(g, 'done');
    return;
  }
  g.t += dt;
  if (g.act && (g.act.t += dt) >= g.act.of) { g.at[g.act.what] = true; g.act = null; ev(g, 'saw', { m: g.at }); }
  if (g.t > S.shutS && !g.shut) { g.shut = true; g.at = null; g.act = null; ev(g, 'shut'); }
}
/** What one knows of the one in hand: the lines to show */
export function sightings(m) {
  const K = KINDS[m.kind], out = [msg(...K.above)];
  if (m.under) { out.push(msg(...K.under)); if (m.old) out.push(msg('Soft and soggy: past its best', 'Weich und schwammig: über den Zenit')); }
  if (m.cut) { out.push(msg(...K.cut)); if (m.worms) out.push(msg('Worm holes all through the stem', 'Der Stiel ist voller Wurmgänge')); }
  return out;
}

const MUSHROOM_ID = 'mushroom-hunt';
export const MUSHROOM_MISSION = {
  id: MUSHROOM_ID,
  rules: 2,
  board: `${MUSHROOM_ID}-2`,
  title: 'Mushrooms in the Dischma forest',
  intro: 'Rain in the night, sun since noon: at the mouth of the Dischmatal the mushrooms are up. Two kilos a day are allowed, and nearly every good one has a double. Kneel at a mushroom with Space, then make sure: 1 turns it over, 2 cuts it open. Space puts it into the basket, S leaves it. Nobody tells you whether you were right until the control at the forest\'s edge lays out your basket: every good one in a row counts more, a bad one breaks the row, a deadly one costs dear. The control shuts after five minutes.',
  mode: 'person',
  season: 'summer',
  time: 'midday',
  features: ['mushrooms'],
  colour: '#a0522d',
  icon: 'mushroom',
  scoreMode: true,
  medals: { gold: 1050, silver: 680, bronze: 330 },
  finish: 'What the control has passed goes into the pan, with butter and parsley.',
  start: { ...SHROOM.start },
  pin: { x: SHROOM.table.x, z: SHROOM.table.z },
  props: [],
  createState() { return { game: createShrooms() }; },
  score: (state) => Math.max(0, Math.round(state.game.points)),
  objectives: [
    {
      id: 'collect', title: 'Fill the basket, two kilos at most',
      check(ctx, state) {
        const g = state.game, F = SHROOM.field, far = ctx.x < F.x0 - 12 || ctx.x > F.x1 + 12 || ctx.z < F.z0 - 12 || ctx.z > F.z1 + 12;
        if (g.shut) return { fail: 'The control has shut. What nobody has looked through stays out of the pan.', done: false, progress: null, text: '', target: null, hint: null };
        const home = Math.hypot(ctx.x - SHROOM.table.x, ctx.z - SHROOM.table.z), left = SHROOM.shutS - g.t, late = left < 25 + home / 4;
        return {
          done: !!g.laying, progress: g.grams / SHROOM.limitG,
          text: msg('{n} in the basket, {g} g · the control shuts in {c}', '{n} im Korb, {g} g · die Kontrolle schliesst in {c}', { n: g.basket.length, g: g.grams, c: clock(left) }),
          target: far ? { x: (F.x0 + F.x1) / 2, z: (F.z0 + F.z1) / 2, r: 12, style: 'plain' } : late || g.grams > SHROOM.limitG * 0.85 ? { x: SHROOM.table.x, z: SHROOM.table.z, r: SHROOM.table.r } : null,
          hint: g.at ? null : late ? msg('Back to the control: {d}', 'Zurück zur Kontrolle: {d}', { d: fmtDist(home) }) : far ? 'Into the forest: they grow between the trees' : null
        };
      }
    },
    {
      id: 'control', title: 'At the mushroom control',
      check(_ctx, state) {
        const g = state.game;
        return { done: g.done, progress: g.basket.length ? clamp(g.verdict.length / g.basket.length, 0, 1) : 1, text: msg('{a} of {b} looked through', '{a} von {b} durchgesehen', { a: g.verdict.length, b: g.basket.length }), target: null, hint: null };
      }
    }
  ],
  summary(state) {
    const g = state.game, good = g.verdict.filter((v) => v.got > 0), bad = g.verdict.filter((v) => v.got <= 0), kg = (good.reduce((s, v) => s + v.m.grams, 0) / 1000).toFixed(2), names = [...new Set(bad.map((v) => v.m.kind))].map(kindName);
    const lines = [msg('{n} good ones, {kg} kg for the pan', '{n} gute, {kg} kg für die Pfanne', { n: good.length, kg })];
    lines.push(bad.length ? msg('Thrown out: {n} ({names})', (p, tr) => `Aussortiert: ${p.n} (${p.list.map(tr).join(', ')})`, { n: bad.length, names: names.join(', '), list: names }) : 'Not one had to be thrown out');
    if (g.left || g.missed) lines.push(msg('{a} doubles left standing · {b} good ones overlooked', '{a} Doppelgänger stehen gelassen · {b} gute verkannt', { a: g.left, b: g.missed }));
    return lines;
  }
};
export const MUSHROOM_MISSIONS = [MUSHROOM_MISSION];
