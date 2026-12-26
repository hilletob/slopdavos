// js/stats-data.js — what the statistics page (statistik.html, js/stats-page.js) and the front page's few numbers know
// besides the numbers: the ways of travel and the homes by their names, how far away cities lie from Davos. No DOM and no
// network (tests/stats-page.test.mjs).

/** The ways of travel as js/play-stats.js counts them */
export const TRAVEL = {
  de: {
    walk: 'Zu Fuss', car: 'Auto', bus: 'Bus', bike: 'Velo', cargobike: 'Cargovelo', helicopter: 'Helikopter',
    snowcat: 'Pistenfahrzeug', 'train-driver': 'Lokführer', 'train-passenger': 'Im Zug', ski: 'Ski', snowboard: 'Snowboard',
    'xc-ski': 'Langlauf', sledge: 'Schlitten', toboggan: 'Rodelbahn', skates: 'Schlittschuhe', skateboard: 'Skateboard',
    snowshoe: 'Schneeschuhe', paraglider: 'Gleitschirm', waterslide: 'Rutschbahn', climbing: 'Seilpark', crane: 'Kran',
    quad: 'Quad', 'snow-blower': 'Schneefräse', mower: 'Rasenmäher', 'garbage-truck': 'Kehrichtwagen', truck: 'Lastwagen',
    'fire-engine': 'Tanklöscher', lift: 'Seilbahnen und Lifte',
    windsurf: 'Windsurfbrett', sailboat: 'Segelboot', wakeboard: 'Wakeboard'
  },
  en: {
    walk: 'On foot', car: 'Car', bus: 'Bus', bike: 'Bike', cargobike: 'Cargo bike', helicopter: 'Helicopter',
    snowcat: 'Snowcat', 'train-driver': 'Train driver', 'train-passenger': 'By train', ski: 'Skis', snowboard: 'Snowboard',
    'xc-ski': 'Cross-country', sledge: 'Sledge', toboggan: 'Toboggan', skates: 'Skates', skateboard: 'Skateboard',
    snowshoe: 'Snowshoes', paraglider: 'Paraglider', waterslide: 'Water slide', climbing: 'Rope park', crane: 'Crane',
    quad: 'Quad', 'snow-blower': 'Snow blower', mower: 'Ride-on mower', 'garbage-truck': 'Garbage truck', truck: 'Truck',
    'fire-engine': 'Fire engine', lift: 'Cable cars and lifts',
    windsurf: 'Windsurf board', sailboat: 'Sailing boat', wakeboard: 'Wakeboard'
  }
};

/** What else happened (js/play-stats.js COUNTS), and the two sums of the ways of travel people ask for; `many` / `one` */
const DEEDS = {
  descent: { de: ['Höhenmeter hinunter auf Ski und Brett'], en: ['metres of height skied and boarded down'] },
  ascent: { de: ['Höhenmeter hinauf zu Fuss'], en: ['metres of height climbed on foot'] },
  camping: { de: ['Nächte im Camper', 'Nacht im Camper'], en: ['nights in the camper', 'night in the camper'] },
  'camping-fined': { de: ['Mal im Camper von der Polizei geweckt'], en: ['times woken by the police in the camper', 'time woken by the police in the camper'] },
  flight: { de: ['Flüge mit dem Gleitschirm', 'Flug mit dem Gleitschirm'], en: ['flights with the paraglider', 'flight with the paraglider'] },
  crash: { de: ['Unfälle', 'Unfall'], en: ['crashes', 'crash'] },
  rollover: { de: ['Fahrzeuge umgekippt', 'Fahrzeug umgekippt'], en: ['vehicles rolled over', 'vehicle rolled over'] },
  wreck: { de: ['Totalschäden', 'Totalschaden'], en: ['vehicles written off', 'vehicle written off'] },
  repairs: { de: ['Franken für Reparaturen und Abschleppen'], en: ['francs for repairs and towing'] },
  taken: { de: ['Fahrzeuge von der Strasse übernommen', 'Fahrzeug von der Strasse übernommen'], en: ['vehicles taken off the road', 'vehicle taken off the road'] },
  arrest: { de: ['Mal von der Polizei gestellt'], en: ['times stopped by the police', 'time stopped by the police'] },
  taxi: { de: ['Fahrgäste im Taxi', 'Fahrgast im Taxi'], en: ['taxi passengers', 'taxi passenger'] },
  crystal: { de: ['Kristalle gefunden', 'Kristall gefunden'], en: ['crystals found', 'crystal found'] },
  goal: { de: ['Tore beim Hockey', 'Tor beim Hockey'], en: ['goals at hockey', 'goal at hockey'] },
  drink: { de: ['Getränke an der Bar', 'Getränk an der Bar'], en: ['drinks at the bar', 'drink at the bar'] },
  casino: { de: ['Runden im Casino', 'Runde im Casino'], en: ['rounds at the casino', 'round at the casino'] }
};
export const DEED_KEYS = Object.keys(DEEDS);
/** The list of the statistics page: [{ key, value, text }], what has not happened yet left out */
export function deeds(s, lang) {
  const km = (...kinds) => (s.travel || []).filter((t) => kinds.includes(t.kind)).reduce((a, t) => a + t.km, 0);
  const rows = [
    { key: 'snow-km', value: Math.round(km('ski', 'snowboard')), text: { de: 'Kilometer auf Ski und Brett', en: 'kilometres on skis and boards' }[lang] },
    { key: 'lift-km', value: Math.round(km('lift')), text: { de: 'Kilometer mit Seilbahnen und Liften', en: 'kilometres on cable cars and lifts' }[lang] }
  ];
  for (const [key, words] of Object.entries(DEEDS)) { const value = Number(s.counts?.[key]) || 0, [many, one = many] = words[lang]; rows.push({ key, value, text: value === 1 ? one : many }); }
  return rows.filter((r) => r.value > 0);
}

/** The homes and houses one can own (js/homebase.js), as the front page names them */
export const HOMES = {
  talstrasse: { de: 'Studio an der Talstrasse', en: 'Studio on the Talstrasse' },
  monstein: { de: 'Bauernhaus in Monstein', en: 'Farmhouse in Monstein' },
  dorf: { de: 'Wohnung in Davos Dorf', en: 'Flat in Davos Dorf' },
  strelaalp: { de: 'Restaurant Strela-Alp', en: 'Restaurant Strela-Alp' },
  matta: { de: 'Wohnung bei der Jakobshornbahn', en: 'Flat by the Jakobshornbahn' },
  hotelpost: { de: 'Hotel Post in Frauenkirch', en: 'Hotel Post in Frauenkirch' },
  lydia: { de: 'Villa Lydia', en: 'Villa Lydia' },
  kongress: { de: 'Penthouse beim Kongresszentrum', en: 'Penthouse by the Kongresszentrum' },
  schatzalp: { de: 'Berghotel Schatzalp', en: 'Berghotel Schatzalp' }
};

const DAVOS = [46.8027, 9.836];
const at = (de, en, lat, lon) => ({ de, en, km: Math.round(crow(DAVOS, [lat, lon])) });
function crow([a, b], [c, d]) {
  const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/** Places by how far they lie from Davos as the crow flies, the nearest first */
export const PLACES = [
  at('Chur', 'Chur', 46.8508, 9.532), at('Zürich', 'Zurich', 47.3769, 8.5417), at('Mailand', 'Milan', 45.4642, 9.19), at('München', 'Munich', 48.1372, 11.5756),
  at('Paris', 'Paris', 48.8566, 2.3522), at('Rom', 'Rome', 41.9028, 12.4964), at('Berlin', 'Berlin', 52.52, 13.405), at('London', 'London', 51.5074, -0.1278),
  at('Kopenhagen', 'Copenhagen', 55.6761, 12.5683), at('Madrid', 'Madrid', 40.4168, -3.7038), at('Stockholm', 'Stockholm', 59.3293, 18.0686), at('Athen', 'Athens', 37.9838, 23.7275),
  at('Lissabon', 'Lisbon', 38.7223, -9.1393), at('Istanbul', 'Istanbul', 41.0082, 28.9784), at('Reykjavik', 'Reykjavik', 64.1466, -21.9426), at('Kairo', 'Cairo', 30.0444, 31.2357),
  at('Dubai', 'Dubai', 25.2048, 55.2708), at('New York', 'New York', 40.7128, -74.006), at('Tokio', 'Tokyo', 35.6762, 139.6503), at('Kapstadt', 'Cape Town', -33.9249, 18.4241), at('Sydney', 'Sydney', -33.8688, 151.2093)
].sort((a, b) => a.km - b.km);

/** How far `km` reach: { last (the farthest place reached, or null), next (the one after it, or null), end (where the
 *  line ends), marks (the last and those before it, thinned out so that each has `room` of the line for its name),
 *  tight (no room for the next one's name) } */
export function reach(km, room = 1 / 7, places = PLACES) {
  const past = places.filter((p) => p.km <= km), next = places[past.length] ?? null, end = next?.km ?? km, last = past.at(-1) ?? null, marks = last ? [last] : [];
  // (from the far end back, a mark wherever its name has room)
  for (const p of past.slice(0, -1).reverse()) if (marks[0].km - p.km >= end * room && p.km >= end * room * 0.6) marks.unshift(p);
  return { last, next, end, marks, tight: !!last && end - last.km < end * room };
}

/** The ways of travel by what is asked: 'km', 'hours' or 'speed' (km/h; too short a time says nothing about it) */
export function byTravel(travel, by) {
  const value = { km: (t) => t.km, hours: (t) => t.hours, speed: (t) => (t.hours >= 0.05 ? t.km / t.hours : 0) }[by];
  return travel.map((t) => ({ kind: t.kind, value: value(t) })).filter((t) => t.value >= (by === 'hours' ? 0.01 : 0.1)).sort((a, b) => b.value - a.value);
}

/** The last `n` days up to `today` ('2026-12-25'), those without a result with 0 */
export function dayLine(days, today, n = 30) {
  const by = new Map(days.map((d) => [d.day, d.results])), end = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) => { const day = new Date(end - (n - 1 - i) * 86400000).toISOString().slice(0, 10); return { day, n: by.get(day) || 0 }; });
}

/** A time as the game's lists write it (js/missions-data.js formatTime) */
export function clock(ms) {
  const t = Math.max(0, ms || 0), two = (n) => String(n).padStart(2, '0');
  return `${two(Math.floor(t / 60000))}:${two(Math.floor((t % 60000) / 1000))}.${Math.floor((t % 1000) / 100)}`;
}
/** A line's result: its score with the unit, or its time. `m`: the mission's entry of js/mission-names.js, if there is one */
export function resultText(m, { score, ms }, lang, fmt = String) {
  if (score === null || score === undefined) return clock(ms);
  if (m?.id === 'free-flight') return score >= 1000 ? `${(score / 1000).toFixed(1)} km` : `${Math.round(score)} m`;
  const unit = m?.unit?.[lang];
  return `${fmt(Math.round(score))} ${Array.isArray(unit) ? unit[Math.round(score) === 1 ? 0 : 1] : unit ?? (lang === 'de' ? 'Pkt.' : 'pts')}`;
}

/** The hint words of a search, small and without accents */
export const fold = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
