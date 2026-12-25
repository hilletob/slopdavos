import { msg } from './messages.js';
import { CHAMBERS, FLEE_WAY, ORE, chamberOf, inCover, orePoints } from './missions-data-mine-ore.js';
import { ESCAPE, TOUR, answerTour, tourPoints } from './missions-data-mine-tour.js';

// js/missions-data-mine.js
// The Silberberg mine (js/missions-data.js lists its missions; js/missions-mine.js runs them): the portals in the world and
// the two missions. The Bergwerk Silberberg above Schmelzboden (Davos Monstein) was the biggest lead and zinc mine of
// Switzerland: galena (Bleiglanz, lead with a little silver) and sphalerite (Zinkblende), dug from the 1800s to 1848.
//
// What lies behind the portals is a mine of our own (js/mine-cave.js): halls, shafts, water, rails and lanterns, for the
// mood and the adventure rather than for the survey; the real galleries are a metre wide and black (until December 2026
// they were played in, from the laser scans of the FHNW: js/silberberg-asset.js, assets/silberberg).
//
//   silberberg-mine  three blasts, the ore gathered under falling stones, the flight, the ride out on the cart
//                    (js/missions-data-mine-ore.js, js/missions-data-mine-ride.js)
//   silberberg-tour  the walk with Jöri that ends under the ground: the bridge, the knocking in the dark, the water
//                    (js/missions-data-mine-tour.js)
// No three.js and no DOM here (tests/missions-mine.test.mjs plays both with bots).

// --- The adits in the world ----------------------------------------------------------------------------------------------
// (origin: the portal in the world frame; out: the way out of the mountain, x/z)
const adit = (id, origin, out, label) => {
  const door = { x: origin[0] + out[0] * 3.4, z: origin[2] + out[1] * 3.4, r: 1.8 }; // (a small ring, out in front: on the steep slope a big one would hide the portal)
  return { id, label, x: origin[0], z: origin[2], out, heading: Math.atan2(-out[0], -out[1]), door };
};
export const ADITS = {
  dalvazzer: adit('dalvazzer', [-5917.57, -51.58, 11163.33], [-0.783, 0.622], 'the Dalvazzerstollen'),
  hilfsstollen: adit('hilfsstollen', [-5861.42, 1.54, 11081.73], [-0.6, 0.8], 'the Hilfsstollen')
};

/** The played mine hangs this far above its adit (m): the ride runs half a kilometre under the slope and down, and must
 *  not come out among the trees (tests/missions-mine.test.mjs) */
export const MINE_LIFT = 560;
/** The mine of the day: the ore and the stones fall another way every day (the same all day: a best score to beat) */
export const mineSeedOfDay = (date = new Date()) => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();

const walkTo = (spot, title, label, to, id) => ({
  id,
  title,
  check(ctx) {
    const d = Math.hypot(ctx.x - spot.x, ctx.z - spot.z);
    return { done: d < spot.r, progress: null, text: msg('{d} m to {where}', '{d} m bis {to}', { d: Math.max(0, Math.round(d)), where: label, to }), target: { ...spot, style: 'plain' }, hint: null };
  }
});
const view = (o) => ({ done: false, progress: null, text: '', target: null, hint: null, ...o });
const LIGHTING = 'Lighting the lamp …';

// --- Ore --------------------------------------------------------------------------------------------------------------------
const chamber = (k) => ({
  id: `blast${k + 1}`,
  title: `Blast ${k + 1} of 3`,
  titleText: () => msg('Blast {n} of 3', 'Sprengung {n} von 3', { n: k + 1 }),
  inside: true,
  check(ctx, state) {
    const g = state.game;
    if (!g) return view({ text: LIGHTING });
    if (g.phase === 'flee' || g.phase === 'board' || g.phase === 'ride' || g.phase === 'done' || g.blast > k) return view({ done: true });
    if (g.phase === 'charge') {
      const left = g.holes[g.blast].filter((h) => !h.done).length;
      return view({ text: left ? msg('Powder into the holes: {n} left', 'Pulver in die Löcher: noch {n}', { n: left }) : 'Light the fuse',
        hint: g.holding ? 'Let go in the green' : left ? (g.at !== null ? 'Hold Space: pour the powder' : 'Follow the marks to the vein') : g.at ? 'Space: light the fuse' : 'To the end of the fuse' });
    }
    if (g.phase === 'fuse') return view({ progress: Math.max(0, g.burn / g.burnOf), text: msg('{s} s to the blast', 'noch {s} s bis zum Knall', { s: Math.max(0, Math.ceil(g.burn)) }), hint: inCover(g) ? 'Stay in cover' : 'Into cover, behind the timber!' });
    const T = ORE.gather[g.blast], left = Math.max(0, T - g.pt);
    return view({ progress: left / T, text: msg('Basket {n}/{of} · {s} s left', 'Korb {n}/{of} · noch {s} s', { n: g.basket.length, of: ORE.basket, s: Math.ceil(left) }),
      hint: left < ORE.warn ? 'Out, the chamber is coming down!' : g.basket.length >= ORE.basket ? 'The basket is full: to the cart' : g.at === 'on' ? 'Space: on to the next chamber' : 'Gather the ore, mind the shadows' });
  }
});
export const MINE_MISSION = {
  id: 'silberberg-mine',
  title: 'Ore in the Silberberg mine',
  intro: 'The Silberberg above Schmelzboden was the richest lead and zinc mine of Switzerland, and there is ore left in it. Three chambers, three blasts: pour the powder into the holes (hold, and let go in the green), light the fuse and run into cover. Then gather what the blast has loosened: silver-blue galena, honey-brown sphalerite and now and then a piece of silver. One piece quickly after the other counts more. Watch the ground: where a shadow grows, a stone comes down. Tip the basket into the cart before the chamber goes. After the third blast the mountain has had enough of you …',
  mode: 'person',
  season: null, // all year round
  time: 'golden',
  features: ['mine'],
  mine: { kind: 'ore', adit: 'hilfsstollen' },
  scoreMode: true,
  board: 'silberberg-mine-3', // (blasts and the ride, 2026-12-25: a new game, supabase/migrations/20261225100000_silberberg_3.sql)
  rules: 2,
  score: (state) => (state.game ? orePoints(state.game) : 0),
  medals: { gold: 2150, silver: 1400, bronze: 750 }, // (js/missions-data-mine-ore.js oreBot)
  bonusMs: 5 * 60 * 1000,
  colour: '#8f7a5a',
  icon: 'mine',
  finish: 'Back in daylight, black with dust. Behind you the mountain breathes out one last cloud: nobody will dig in there for a while.',
  interior: { door: ADITS.hilfsstollen.door },
  start: { x: ADITS.hilfsstollen.door.x - 6, z: ADITS.hilfsstollen.door.z + 12, heading: Math.PI * 0.8 },
  props: [],
  createState() { return { game: null }; },
  summary(state) {
    const g = state.game;
    if (!g) return [];
    const list = [msg('Ore in the cart: {a} galena · {b} sphalerite · {c} silver', 'Erz im Wagen: {a} Bleiglanz · {b} Zinkblende · {c} Silber', { a: g.pieces.galena, b: g.pieces.sphalerite, c: g.pieces.silver }),
      msg('Holes filled just right: {n} of 9 · best multiplier ×{m} · knocked down {k} times', 'Löcher genau richtig gefüllt: {n} von 9 · höchster Faktor ×{m} · {k}-mal umgeworfen', { n: g.marks, m: g.best, k: g.hits })];
    if (g.ride) list.push(msg('The ride: {d} beams ducked, {t} times tipped over, {n} pts', 'Die Fahrt: {d} Balken geduckt, {t}-mal gekippt, {n} Pkt.', { d: g.ride.count.ducked, t: g.ride.count.tipped, n: g.ride.points }));
    return list;
  },
  objectives: [
    walkTo(ADITS.hilfsstollen.door, 'Go to the Hilfsstollen of the Silberberg', 'the adit', 'zum Stollen', 'enter'),
    ...CHAMBERS.map((_, k) => chamber(k)),
    { id: 'flee', title: 'The mountain is coming down: to the cart!', inside: true, check(ctx, { game: g }) { return !g ? view({ text: LIGHTING }) : view({ done: g.phase === 'ride' || g.phase === 'done', text: msg('{d} m to the cart', '{d} m bis zum Wagen', { d: Math.max(0, Math.round(FLEE_WAY.length - g.fleeS)) }), hint: 'Run! Round the fallen timbers' }); } },
    { id: 'ride', title: 'Out on the cart', inside: true, check(ctx, { game: g }) { const r = g?.ride; return r ? view({ done: g.phase === 'done', progress: r.s / r.T.length, text: msg('{v} km/h · {d} m to the daylight', '{v} km/h · {d} m bis ans Tageslicht', { v: Math.round(r.v * 3.6), d: Math.max(0, Math.round(r.T.length - r.s)) }) }) : view({ text: LIGHTING }); } }
  ]
};
export { chamberOf };

// --- The tour ----------------------------------------------------------------------------------------------------------------
const PHASES = ['walk', 'bridge', 'fall', 'search', 'free', 'escape', 'done'];
const past = (g, phase) => PHASES.indexOf(g.phase) > PHASES.indexOf(phase);
const step = (id, title, phase, look) => ({ id, title, inside: true, check(ctx, { game: g }) { return !g ? view({ text: LIGHTING }) : past(g, phase) ? view({ done: true }) : view(look(g)); } });

export const TOUR_MISSION = {
  id: 'silberberg-tour',
  title: 'Through the Silberberg mine',
  intro: 'A walk through the Silberberg mine with Jöri, a miner of the old days: past St Barbara, the great water wheel and the vein, and over the footbridge across the shaft. Follow his lantern; he will ask you two questions. That is the plan. Mines keep to no plan: should the light ever go out down there, listen. Miners knock when they need help, and whoever knocks back gets an answer.',
  mode: 'person',
  season: null,
  time: 'golden',
  features: ['mine'],
  mine: { kind: 'tour', adit: 'dalvazzer' },
  scoreMode: true,
  board: 'silberberg-tour-2', // (judged by points since 2026-12-25)
  rules: 2,
  score: (state) => (state.game ? tourPoints(state.game) : 0),
  medals: { gold: 1280, silver: 1030, bronze: 700 }, // (js/missions-data-mine-tour.js tourBot)
  bonusMs: 5 * 60000,
  colour: '#a08a62',
  icon: 'mine',
  finish: 'Daylight! Jöri sits down in the grass and laughs until he has to cough. The guided tours of the real mine at Schmelzboden are much quieter.',
  interior: { door: ADITS.dalvazzer.door },
  start: { x: ADITS.dalvazzer.door.x - 10, z: ADITS.dalvazzer.door.z + 6, heading: Math.PI * 0.6 },
  props: [],
  createState() { return { game: null }; },
  summary(state) {
    const g = state.game;
    if (!g) return [];
    const right = Object.values(g.answers).filter(Boolean).length;
    return [msg("Jöri's questions: {r} of 2 right · {s}", (p) => `Jöris Fragen: ${p.r} von 2 richtig · ${p.saved ? 'am Steg festgehalten' : 'vom Steg gefallen'}`, { r: right, s: g.saved ? 'held on at the bridge' : 'fell off the bridge', saved: g.saved }),
      msg('Found after {a} s, with {b} knocks · freed after {c} s · {n} finds in the dead ends', 'Gefunden nach {a} s, mit {b} Klopfzeichen · befreit nach {c} s · {n} Funde in den Sackgassen', { a: Math.round(g.searchT || 0), b: g.pings, c: Math.round(g.freeT || 0), n: g.finds.filter((f) => f.got).length })];
  },
  objectives: [
    walkTo(ADITS.dalvazzer.door, 'Go to the Dalvazzerstollen', 'the Dalvazzerstollen', 'zum Dalvazzerstollen', 'dalvazzer'),
    step('walk', 'Follow Jöri through the mine', 'walk', (g) => ({ text: 'Stay close to his lantern', hint: g.quiz ? "Answer Jöri's question" : g.striking ? 'Space: strike the vein' : null })),
    step('bridge', 'Over the bridge!', 'fall', (g) => ({ text: 'The planks are breaking', hint: g.grab !== null && g.phase === 'bridge' ? 'Space: hold on!' : 'Run!' })),
    step('search', 'Find Jöri in the dark', 'search', (g) => ({ text: msg('Your lamp is out · water {d} cm', 'Deine Lampe ist aus · Wasser {d} cm', { d: Math.round(Math.max(0, g.water + 0.5) * 100) }), hint: 'Space: knock and listen' })),
    step('free', 'Get Jöri out from under the rocks', 'free', (g) => ({ progress: (g.rock + (g.rocks[g.rock] || 0)) / 4, text: msg('Rock {n} of 4', 'Stein {n} von 4', { n: Math.min(4, g.rock + 1) }), hint: g.at !== 'rock' ? 'Up to the rocks' : g.creak.mode === 'calm' ? 'Hold Space: pull' : 'It creaks: let go!' })),
    step('escape', 'Out, before the water comes!', 'escape', (g) => ({ progress: Math.min(1, g.escS / ESCAPE.length), text: msg('The water is {d} m behind you', 'Das Wasser ist {d} m hinter dir', { d: Math.max(0, Math.round(g.escS - g.flood)) }), hint: g.at === 'gate' ? 'Hold Space: crank the gate open' : g.gateOpen ? 'Up to the daylight!' : 'To the gate!' }))
  ]
};
export { TOUR, answerTour };

export const MINE_MISSIONS = [MINE_MISSION, TOUR_MISSION];
