import { EX_BAR, ROT_LIECHTLI } from './missions-data-gastro.js';
import { KAFI, TIJUANA } from './missions-data-bars.js';
import { BOLGEN_DOOR, BOX_DOOR } from './missions-data-fun.js';
import { BEER_STOPS } from './missions-data-local.js';
import { WILDMAN_DOOR } from './missions-data-sport.js';
import { francsText } from './economy.js';
import { formatClock } from './game-clock.js';
import { msg } from './messages.js';

// js/nightlife.js
// Going out in Davos, for the fun of it: a drink at the doors of the bars and cafés the missions already know, dancing in
// the BOX and the Bolgenschanze. No mission: no clock, no points, nothing earned, nothing to fail. The rules and the
// words: the houses with their opening hours and their cards, what a few drinks do to the head and how it wears off, the
// dance floor (a move on the beat brings the crowd along; one off it costs nothing), the DJ's endless song. The cards and
// the opening hours are made up, only the houses are real. No three.js and no DOM (tests/nightlife.test.mjs);
// js/nightlife-world.js is the runtime, js/nightlife-dance.js the club.

// --- The houses -----------------------------------------------------------------------------------------------------------------
/** What is on the cards. `units`: alcohol (a beer is 1; coffee, water and food take some away again); `glass`: how it is served */
const drink = (en, de, price, glass, units = 0) => ({ name: () => msg(en, de), price, glass, units });
const WATER = -0.8, COFFEE = -1, FOOD = -1.3;
export const DRINKS = {
  stange: drink('Small draught beer', 'Stange', 6, 'beer', 1),
  craft: drink('Davoser Craft Beer', 'Davoser Craft Beer', 8, 'beer', 1.1),
  stout: drink('Pint of stout', 'Pint Stout', 9, 'stout', 1.2),
  cider: drink('Cider', 'Cider', 8, 'beer', 1),
  cerveza: drink('Cerveza with lime', 'Cerveza mit Limette', 7, 'beer', 1),
  veltliner: drink('Glass of Veltliner', 'Glas Veltliner', 8, 'red', 1),
  spritz: drink('Spritz', 'Spritz', 12, 'orange', 1),
  gintonic: drink('Gin and tonic', 'Gin Tonic', 13, 'tonic', 1.3),
  margarita: drink('Margarita', 'Margarita', 14, 'lime', 1.4),
  tequila: drink('Tequila', 'Tequila', 8, 'shot', 1.2),
  roeteli: drink('Röteli', 'Röteli', 7, 'redshot', 1),
  flaemmli: drink('Flämmli', 'Flämmli', 9, 'shot', 1.2),
  flaming: drink('Flaming shot', 'Flaming Shot', 9, 'shot', 1.2),
  gluehwein: drink('Mulled wine', 'Glühwein', 7, 'redcup', 1),
  luz: drink('Kafi Luz', 'Kafi Luz', 8, 'cup', 0.8),
  punsch: drink('Punch, alcohol-free', 'Punsch ohne Alkohol', 5, 'redcup', WATER),
  water: drink('Mineral water', 'Mineral', 5, 'water', WATER),
  rivella: drink('Rivella', 'Rivella', 5, 'cider', WATER),
  schorle: drink('Apple spritzer', 'Apfelschorle', 5, 'cider', WATER),
  ginger: drink('Ginger lemonade', 'Ingwerlimonade', 6, 'cider', WATER),
  mocktail: drink('Mojito, alcohol-free', 'Mojito ohne Alkohol', 10, 'lime', WATER),
  creme: drink('Café crème', 'Café crème', 5, 'cup', COFFEE),
  espresso: drink('Espresso', 'Espresso', 5, 'cup', COFFEE),
  schale: drink('Schale', 'Schale', 6, 'cup', COFFEE),
  schoggi: drink('Hot chocolate', 'Heisse Schoggi', 6, 'cup', WATER),
  gipfeli: drink('Fresh gipfeli', 'Frisches Gipfeli', 3, 'gipfeli', FOOD),
  nusstorte: drink('Engadin nut tart', 'Engadiner Nusstorte', 7, 'gipfeli', FOOD),
  soup: drink('Barley soup', 'Bündner Gerstensuppe', 12, 'soup', FOOD),
  toast: drink('Ham and cheese toast', 'Schinken-Käse-Toast', 9, 'gipfeli', FOOD),
  nachos: drink('Nachos', 'Nachos', 11, 'gipfeli', FOOD),
  chips: drink('Chips with vinegar', 'Pommes mit Essig', 9, 'gipfeli', FOOD),
  hotdog: drink('Hot dog', 'Hotdog', 9, 'gipfeli', FOOD)
};
for (const [id, d] of Object.entries(DRINKS)) d.id = id;

const beerStop = (id) => { const { x, z } = BEER_STOPS.find((s) => s.id === id).door; return { x, z }; };
const spot = ({ x, z }) => ({ x, z });
const h = (n) => n * 60;
/** `hours`: [opens, closes] in minutes of the day (over midnight: closes < opens); `club`: which room of js/nightlife-dance.js; `lines`: what the landlord says */
export const PLACES = [
  { id: 'rotliechtli', name: 'Rot Liechtli', door: spot(ROT_LIECHTLI.door), hours: [h(11), h(2)], card: ['stange', 'flaemmli', 'veltliner', 'punsch', 'soup'], lines: [
    () => msg('Boots stay on, but the bad mood stays outside.', 'Die Schuhe dürfen rein, die schlechte Laune bleibt draussen.'),
    () => msg('First round, best round. So is the second.', 'Die erste Runde ist die beste. Die zweite auch.')] },
  { id: 'exbar', name: 'Ex Bar', door: spot(EX_BAR.door), hours: [h(16), h(3)], card: ['gintonic', 'flaming', 'stange', 'ginger', 'toast'], lines: [
    () => msg('It is called Ex Bar. But take your time.', 'Heisst zwar Ex Bar. Aber lass dir ruhig Zeit.'),
    () => msg('Cheers! Your ex says hello.', 'Prost! Deine Ex lässt grüssen.')] },
  { id: 'tijuana', name: 'Tijuana Bar', door: spot(TIJUANA.door), hours: [h(16), h(2)], card: ['margarita', 'cerveza', 'tequila', 'mocktail', 'nachos'], lines: [
    () => msg('Salud! Mexico is just behind the Jakobshorn.', 'Salud! Mexiko liegt gleich hinter dem Jakobshorn.'),
    () => msg('Salt, lime, and mind the tree stump.', 'Salz, Limette, und Achtung vor dem Nagelstock.')] },
  { id: 'wildman', name: 'The Green Wildman', door: spot(WILDMAN_DOOR), hours: [h(14), h(2)], card: ['stout', 'cider', 'craft', 'schorle', 'chips'], lines: [
    () => msg('Sláinte! A good stout needs two minutes. So do you.', 'Sláinte! Ein gutes Stout braucht zwei Minuten. Du auch.'),
    () => msg('It never rains in here.', 'Hier drin regnet es nie.')] },
  { id: 'laonda', name: 'Bar La Onda', door: beerStop('laonda'), hours: [h(11), h(1)], card: ['spritz', 'veltliner', 'espresso', 'mocktail', 'toast'], lines: [
    () => msg('Salute! The sea is only four hours away.', 'Salute! Bis ans Meer sind es nur vier Stunden.'),
    () => msg('An aperitif counts as a starter.', 'Ein Apéro gilt als Vorspeise.')] },
  { id: 'dorfkeller', name: 'Dorfkeller', door: beerStop('dorfkeller'), hours: [h(15), h(1)], card: ['craft', 'roeteli', 'luz', 'rivella', 'soup'], lines: [
    () => msg('Viva! Grandma’s Röteli recipe stays secret.', 'Viva! Das Röteli-Rezept vom Nani bleibt geheim.'),
    () => msg('Down here nobody has reception. Lovely, isn’t it?', 'Hier unten hat niemand Empfang. Schön, oder?')] },
  { id: 'kafi', name: 'Kafi Klatsch', door: spot(KAFI.door), hours: [h(7), h(18.5)], cafe: true, card: ['creme', 'schale', 'schoggi', 'schorle', 'gipfeli', 'nusstorte'], lines: [
    () => msg('Coffee is ready. The gossip is even hotter.', 'Der Kafi ist heiss. Der Klatsch noch heisser.'),
    () => msg('You look like someone with time for a second one.', 'Du siehst aus, als hättest du Zeit für einen zweiten.')] },
  { id: 'box', name: 'BOX Davos', door: spot(BOX_DOOR), hours: [h(20), h(4)], club: 'box', card: ['craft', 'gintonic', 'ginger', 'water', 'hotdog'], lines: [
    () => msg('Cheers! Earplugs are free.', 'Prost! Ohrstöpsel gibt es gratis.'),
    () => msg('Quieter? We only have louder.', 'Leiser? Wir haben nur lauter.')] },
  { id: 'bolgen', name: 'Bolgenschanze', door: spot(BOLGEN_DOOR), hours: [h(17), h(3)], club: 'bolgen', card: ['stange', 'gluehwein', 'luz', 'punsch', 'toast'], lines: [
    () => msg('Cheers! The best landing of the day.', 'Prost! Die beste Landung des Tages.'),
    () => msg('Ski boots dance too. Just not as well.', 'Skischuhe tanzen auch. Einfach nicht so schön.')] }
];
export const DOOR_REACH = 2.6; // m

/** Is the house open at this minute of the day? */
export function isOpen({ hours: [from, to] }, minute) { return from < to ? minute >= from && minute < to : minute >= from || minute < to; }
/** The house whose door is at hand, or null */
export function placeAt(x, z, reach = DOOR_REACH) {
  let best = null, bestD = reach;
  for (const p of PLACES) { const d = Math.hypot(p.door.x - x, p.door.z - z); if (d <= bestD) { best = p; bestD = d; } }
  return best;
}
export const cardOf = (place) => place.card.map((id) => DRINKS[id]);

// --- What a few drinks do ---------------------------------------------------------------------------------------------------------
export const TIPSY = {
  minutes: 80, // game minutes a unit takes to wear off
  feels: 1.2, full: 4.6, // units: from here one feels it; the most there is to feel
  most: 5, // units: from here the landlord pours water
  wheel: 0.8, // units: a friendly word at the wheel
  seen: 1.6 // units: a patrol car sees it by the driving
};
/** The head: units of alcohol, worn off by game time */
export function createTipsy() {
  let units = 0, last = null;
  return {
    get units() { return units; },
    /** 0..1: how much of it one feels */
    get strength() { return Math.max(0, Math.min(1, (units - TIPSY.feels) / (TIPSY.full - TIPSY.feels))); },
    get enough() { return units >= TIPSY.most; },
    take(item) { units = Math.max(0, Math.min(TIPSY.most + 1, units + item.units)); },
    /** `total` the game's time; a clock that stands or was set back (a mission, a test): the real seconds as minutes */
    step(total, dt) {
      const d = last === null ? 0 : total - last;
      last = total;
      if (units > 0) units = Math.max(0, units - (d > 0 ? d : dt) / TIPSY.minutes);
    }
  };
}
/**
 * An order at the bar: { item, paid, free }. Who cannot pay gets it on the house; who has had enough gets water instead, on the house too
 */
export function order(item, wallet, tipsy) {
  const water = item.units > 0 && tipsy.enough, served = water ? DRINKS.water : item;
  const paid = !water && wallet.spend(item.price) ? item.price : 0;
  tipsy.take(served);
  return { item: served, paid, free: !paid, water };
}
/** How the tipsy walk: the heading's drift (rad/s) and the camera's roll (rad), slow and small */
export const sway = (t, strength) => ({
  turn: strength * (0.34 * Math.cos(t * 1.15) + 0.1 * Math.cos(t * 0.47)),
  roll: strength * (0.02 * Math.sin(t * 0.8) + 0.008 * Math.sin(t * 0.37 + 2))
});

// --- The dance floor --------------------------------------------------------------------------------------------------------------
const move = (id, en, de, touch, key, glyph) => ({ id, label: () => msg(en, de), touch: () => msg(touch[0], touch[1]), key, glyph });
const MOVES = {
  step: move('step', 'Side step', 'Side-Step', ['Step', 'Step'], 'KeyA', '⇄'),
  hands: move('hands', 'Hands up', 'Hände hoch', ['Hands', 'Hände'], 'KeyW', '⇈'),
  twist: move('twist', 'Twist', 'Twist', ['Twist', 'Twist'], 'KeyS', '≋'),
  disco: move('disco', 'Disco', 'Disco', ['Disco', 'Disco'], 'KeyD', '⇗'),
  robot: move('robot', 'Robot', 'Roboter', ['Robot', 'Roboter'], 'KeyE', '▣'),
  spin: move('spin', 'Spin', 'Drehung', ['Spin', 'Drehung'], 'Space', '↻'),
  bang: move('bang', 'Headbang', 'Headbangen', ['Bang', 'Bangen'], 'KeyA', '⤓'),
  guitar: move('guitar', 'Air guitar', 'Luftgitarre', ['Guitar', 'Gitarre'], 'KeyD', '♯'),
  pogo: move('pogo', 'Pogo', 'Pogo', ['Pogo', 'Pogo'], 'KeyE', '⤒')
};
// The songs, round and round: whole numbers of four bars, so that the DJ's chords come round with them
const HOUSE = { bpm: 126, song: [['Groove', 8], ['Off-beats', 8], ['Breakdown', 6], ['Build-up', 2], ['Drop', 16], ['Groove', 8]] };
const METAL = { bpm: 140, song: [['Verse', 8], ['Chorus', 8], ['Break', 4], ['Breakdown', 4], ['Finale', 8]] };
export const CLUBS = {
  bolgen: { ...HOUSE, moves: ['step', 'hands', 'twist', 'disco', 'robot', 'spin'].map((id) => MOVES[id]) },
  box: { ...METAL, moves: ['bang', 'hands', 'twist', 'guitar', 'pogo', 'spin'].map((id) => MOVES[id]) }
};
/** The song in the shape js/missions-fun.js's bands play: it never ends */
export function endlessSong({ bpm, song }) {
  return { bpm, beat: 60 / bpm, countIn: 0, tail: 0, length: Infinity, chart: [], song: song.map(([name, bars]) => ({ name, bars })) };
}
/** The section at a beat, round and round */
export function sectionAt(rhythm, beat) {
  const beats = rhythm.song.reduce((n, p) => n + p.bars * 4, 0);
  let b = ((beat % beats) + beats) % beats;
  for (const p of rhythm.song) { if (b < p.bars * 4) return p.name; b -= p.bars * 4; }
  return rhythm.song[0].name;
}

export const FLOOR = { window: 0.13, step: 0.11, fade: 0.022, party: 8, after: 0.5 }; // s round the beat; what a move on it adds; lost a second; beats the party lasts; what is left then
/** The mood on the floor, 0..1: moves on the beat raise it, at the top the party breaks loose for two bars. Nothing lowers it but time */
export function createFloor(beat) {
  let hype = 0.12, lastBeat = -1, until = -1;
  return {
    get hype() { return hype; },
    party: (t) => t < until,
    /** A move `t` s into the song: { on (the beat), party (it breaks loose now) } */
    press(t) {
      const n = Math.round(t / beat), on = Math.abs(t - n * beat) <= FLOOR.window;
      if (!on || n === lastBeat) return { on, party: false };
      lastBeat = n;
      hype = Math.min(1, hype + FLOOR.step);
      if (hype < 1 || t < until) return { on, party: false };
      until = (n + FLOOR.party) * beat;
      return { on, party: true };
    },
    step(t, dt) {
      if (until > 0 && t >= until) { until = -1; hype = FLOOR.after; }
      if (t >= until) hype = Math.max(0.12, hype - FLOOR.fade * dt);
    }
  };
}

// --- The words --------------------------------------------------------------------------------------------------------------------
export const outText = () => msg('Going out', 'Ausgang');
export const cafeText = () => msg('Café', 'Kafi');
export const orderText = () => msg('Order', 'Bestellen');
export const doorText = (place) => (place.club ? msg('Go out: {name}', 'In den Ausgang: {name}', { name: place.name }) : msg('Have a drink: {name}', 'Etwas trinken: {name}', { name: place.name }));
export const openText = (place) => msg('Open until {time}', 'Offen bis {time}', { time: formatClock(place.hours[1]) });
export const closedText = (place) => msg('Closed · opens at {time}', 'Zu · öffnet um {time}', { time: formatClock(place.hours[0]) });
export const insideText = () => msg('Go in', 'Rein');
export const danceText = () => msg('Onto the dance floor', 'Auf die Tanzfläche');
export const priceText = (item) => francsText(item.price);
export const brokeText = () => msg('No money on you? Then it is on the house.', 'Kein Geld dabei? Dann geht es aufs Haus.');
export const enoughText = () => msg('For you it is water now. On the house.', 'Für dich gibt es jetzt Wasser. Geht aufs Haus.');
export const servedText = (o) => (o.free ? msg('{what|t} · on the house', '{what|t} · geht aufs Haus', { what: o.item.name() }) : msg('{what|t} · {fr}', '{what|t} · {fr}', { what: o.item.name(), fr: francsText(o.paid) }));
export const feelText = () => msg('You are feeling it', 'Du spürst es');
export const feelSubText = () => msg('Water, coffee or food helps', 'Wasser, Kafi oder etwas zu essen hilft');
export const soberText = () => msg('Clear head again', 'Wieder ein klarer Kopf');
export const hicText = () => msg('Hic!', 'Hicks!');
export const wheelText = () => msg('You have been drinking', 'Du hast getrunken');
export const wheelSubText = () => msg('Better take the bus or a taxi', 'Nimm lieber den Bus oder ein Taxi');
export const danceHintText = () => msg('Dance on the beat and they all join in', 'Tanz im Takt, dann machen alle mit');
export const partyText = () => msg('The place goes wild!', 'Die Hütte bebt!');
export const leaveText = () => msg('Go outside', 'Raus');
export const outsideText = () => msg('Phew. Fresh air.', 'Puh. Frische Luft.');
