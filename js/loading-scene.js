// js/loading-scene.js
// What there is to look at while the town is built (play.html #loading-overlay, css/style.css): five pictures out of the game,
// by the season it opens in, which push each other aside on the slant; to each a line about what it shows, true of the
// real Davos or of the game; and a small map of the valley (assets/loading/map.webp, tools/build-loading-map.mjs) on which
// appears what is being built (js/loading-screen.js built()), with a dot where the player stands.
// The main thread is busy for seconds on end meanwhile: everything here is set up once, and what moves are CSS animations
// of transform and opacity, which run on the compositor. The pictures are those of the welcome page (who comes from there
// has most of them already), the first one asked for at once, the others after the game's own files (fetchPriority low);
// one that has not come leaves the picture before it standing, and with it its line: each line stands in its picture's frame.
// js/start.js calls it before anything else is there: no imports, the German beside the English.

/** How long each picture stands (css/style.css --shot) and how many take turns (the keyframes' percentages go by it) */
export const SHOT_SECONDS = 7, SHOTS = 5;
const LIMIT = 700; // KB for all of a start's pictures
/** The map's picture shows this much of the world (js/davos-frame.js WORLD_BOUNDS: x0, z0, x1, z1) */
export const MAP_BOUNDS = [-12572, -8396, 11492, 14644];

// { file (assets/welcome/<file>-1600.webp), kb, season ('s', 'w'; none: both), night, at (what must stay in the picture on an
//   upright phone: across, in %), head, text, each [English, German] }
// The facts and where they are from: the viaducts (Structurae; RhB), the T-bar at the Bolgen, 24 December 1934 (Swiss
// National Museum, DPMA), the Schatzalpbahn (in service since 25 December 1899) and the sanatorium (Schatzalp's own
// history), the Spengler Cup of 1923 (Oxford University's Canadians), Kirchner in Frauenkirch (Kirchner Museum), the snow
// measured on the Weissfluhjoch since 1936 (SLF), the European Management Symposium of 1971 (WEF).
const TRAIN = { head: ['Rhaetian Railway', 'Rhätische Bahn'], text: ['You can board every train at the platform. At the end of the line you may drive it yourself.', 'Am Perron kannst du in jeden Zug einsteigen. An der Endstation darfst du ihn selbst fahren.'] };
const VAN = { head: ['VW T3', 'VW T3'], text: ['Those with a pop-up roof are good for a night’s sleep, as long as no patrol drives past.', 'In denen mit Aufstelldach schläft es sich gut, solange keine Patrouille vorbeifährt.'] };
const RADIO = { head: ['On the road', 'Unterwegs'], text: ['The car radio plays real stations.', 'Im Autoradio laufen echte Sender.'] };
export const PICTURES = [
  { file: 'c-tal-s', kb: 211, season: 's', at: 50, head: ['Davos', 'Davos'], text: ['The whole valley is open, from Laret to Filisur: on foot, by car, by bike, in the air.', 'Das ganze Tal steht offen, von Laret bis Filisur: zu Fuss, mit dem Auto, dem Velo, in der Luft.'] },
  { file: 'c-ende-s', kb: 205, season: 's', at: 40, head: ['Wiesen Viaduct', 'Wiesener Viadukt'], text: ['Almost 90 m above the Landwasser, in use since 1909: the highest bridge of the Rhaetian Railway.', 'Fast 90 m über dem Landwasser und seit 1909 in Betrieb: die höchste Brücke der Rhätischen Bahn.'] },
  { file: 'c-ankunft-s', kb: 81, season: 's', at: 40, ...TRAIN },
  { file: 'c-bus-s', kb: 127, season: 's', at: 50, ...VAN },
  { file: 'c-gt-s', kb: 108, season: 's', at: 45, ...RADIO },
  { file: 'c-berg-a-s', kb: 248, season: 's', at: 50, head: ['Paragliding', 'Gleitschirm'], text: ['Warm slopes make the air rise. Whoever finds the thermals stays up.', 'Über warmen Hängen steigt die Luft. Wer die Thermik findet, bleibt oben.'] },
  { file: 'c-job-b-s', kb: 88, season: 's', at: 55, head: ['Work', 'Arbeit'], text: ['Ambulance, bus, fire brigade, mountain rescue: the star in the toolbar opens the missions.', 'Ambulanz, Bus, Feuerwehr, Bergrettung: Der Stern in der Leiste öffnet die Missionen.'] },
  { file: 'e-tour', kb: 148, season: 's', at: 55, head: ['The year in Davos', 'Das Davoser Jahr'], text: ['A year in the game has 16 days, eight in summer and eight in winter. On some of them there is a lot going on.', 'Ein Spieljahr hat 16 Tage, acht im Sommer und acht im Winter. An manchen davon ist viel los.'] },
  { file: 'c-tal-w', kb: 235, season: 'w', at: 50, head: ['Winter', 'Winter'], text: ['On the Weissfluhjoch above Davos the snow has been measured every winter since 1936.', 'Auf dem Weissfluhjoch über Davos wird seit 1936 jeden Winter der Schnee vermessen.'] },
  { file: 'c-oben', kb: 198, season: 'w', night: true, at: 50, head: ['Night', 'Nacht'], text: ['A day in the game takes 24 minutes. The clock in the toolbar winds it on.', 'Ein Tag im Spiel dauert 24 Minuten. Mit der Uhr in der Leiste spulst du vor.'] },
  { file: 'c-berg-b-w', kb: 64, season: 'w', at: 48, head: ['The first T-bar', 'Der erste Bügellift'], text: ['The world’s first T-bar lift started at the Bolgen in Davos in December 1934.', 'Der erste Bügellift der Welt ging im Dezember 1934 am Bolgen in Davos in Betrieb.'] },
  { file: 'c-ankunft-w', kb: 89, season: 'w', at: 40, ...TRAIN },
  { file: 'c-bus-w', kb: 141, season: 'w', at: 50, ...VAN },
  { file: 'c-gt-w', kb: 130, season: 'w', at: 45, ...RADIO },
  { file: 'c-job-b-w', kb: 103, season: 'w', at: 45, head: ['Work', 'Arbeit'], text: ['Snow plough, ambulance, piste groomer, mountain rescue: the star in the toolbar opens the missions.', 'Schneepflug, Ambulanz, Pistenfahrzeug, Bergrettung: Der Stern in der Leiste öffnet die Missionen.'] },
  { file: 'e-spengler', kb: 129, season: 'w', at: 62, head: ['Spengler Cup', 'Spengler Cup'], text: ['The first tournament in 1923 was won by Canadian students from Oxford.', 'Das erste Turnier gewannen 1923 kanadische Studenten aus Oxford.'] },
  { file: 'h-schatzalp', kb: 133, season: 'w', at: 45, head: ['Schatzalp', 'Schatzalp'], text: ['The railway up there has run since December 1899. The old sanatorium appears in Thomas Mann’s “The Magic Mountain”.', 'Seit Dezember 1899 fährt die Bahn hinauf. Das alte Sanatorium kommt in Thomas Manns «Zauberberg» vor.'] },
  { file: 'h-frauenkirch', kb: 109, season: 'w', at: 45, head: ['Frauenkirch', 'Frauenkirch'], text: ['The painter Ernst Ludwig Kirchner lived here until 1938 and painted the mountains all around.', 'Hier lebte bis 1938 der Maler Ernst Ludwig Kirchner und malte die Berge ringsum.'] },
  { file: 'e-wef', kb: 72, season: 'w', at: 45, head: ['WEF', 'WEF'], text: ['In 1971 managers met in Davos for a symposium. It became the World Economic Forum.', '1971 trafen sich in Davos Manager zu einem Symposium. Daraus wurde das World Economic Forum.'] }
];

/**
 * A start's pictures: of the season, each once, none that stands for the same as another, within LIMIT; the whole valley
 * first on a first visit, by night the valley by night, otherwise any. `random()`: 0..1
 */
export function pickPictures({ winter = false, night = false, first = false, random = Math.random } = {}) {
  const pool = PICTURES.filter((p) => p.season === (winter ? 'w' : 's') && (!p.night || night));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const lead = pool.findIndex((p) => (night && winter ? p.night : first && p.file.startsWith('c-tal')));
  if (lead > 0) pool.unshift(...pool.splice(lead, 1));
  const out = [];
  let kb = 0;
  for (const p of pool) {
    if (out.length === SHOTS) break;
    // (a large one only while the rest can still be had with the smallest there are)
    const rest = pool.filter((q) => q !== p && !out.includes(q)).map((q) => q.kb).sort((x, y) => x - y).slice(0, SHOTS - 1 - out.length).reduce((n, q) => n + q, 0);
    if (kb + p.kb + rest <= LIMIT) { out.push(p); kb += p.kb; }
  }
  return out;
}

/** The player's place on the map's picture, in % from its left and top edge; null off the map */
export function mapPlace(p) {
  const [x0, z0, x1, z1] = MAP_BOUNDS, u = (p?.x - x0) / (x1 - x0), v = (p?.z - z0) / (z1 - z0);
  return u > 0 && u < 1 && v > 0 && v < 1 ? { left: Math.round(u * 1000) / 10, top: Math.round(v * 1000) / 10 } : null;
}

/**
 * Sets the pictures and the map up in the loading screen; `player`: { x, z } of the saved game. What it returns writes the
 * lines, in German or English (on a first visit the language is asked for first, js/start-choice.js)
 */
export function dressLoadingScreen({ winter = false, night = false, first = false, player = null } = {}) {
  const scene = document.querySelector('.loader-scene'), tips = document.querySelector('.loader-tips'), map = document.querySelector('.loader-map');
  if (!scene || !tips) return () => {};
  const pictures = pickPictures({ winter, night, first });
  const lines = [];
  const el = (tag, css, text) => Object.assign(document.createElement(tag), { className: css || '', textContent: text || '' });
  // (a browser that is to save data gets the first picture only)
  const few = !!navigator.connection?.saveData;
  pictures.forEach((p, i) => {
    const shot = el('div', `loader-shot loader-shot-${i}`), frame = el('div', 'loader-frame'), img = el('img');
    shot.style.setProperty('--i', i);
    img.alt = '';
    img.decoding = 'async';
    img.fetchPriority = i ? 'low' : 'high';
    img.style.objectPosition = `${p.at}% 50%`;
    img.onload = () => shot.classList.add('is-loaded');
    const line = el('div', 'loader-tip');
    lines.push(line);
    frame.append(img, line);
    shot.append(frame);
    scene.append(shot);
    if (!i || !few) img.src = `./assets/welcome/${p.file}-1600.webp`;
  });
  const place = mapPlace(player), dot = map?.querySelector('.loader-here');
  if (place && dot) { dot.style.left = `${place.left}%`; dot.style.top = `${place.top}%`; dot.hidden = false; }
  // (the lines over the place the column keeps for them, also once it moves: a note under the bar, the phone turned)
  const settle = () => {
    if (!tips.offsetWidth) return; // (not shown during the first visit's question)
    const box = tips.offsetParent;
    for (const [name, px] of [['left', box.offsetLeft + tips.offsetLeft], ['top', box.offsetTop + tips.offsetTop - box.scrollTop], ['width', tips.offsetWidth]]) scene.style.setProperty(`--tip-${name}`, `${px}px`);
  };
  const watch = new ResizeObserver(settle);
  for (const o of [scene, tips, tips.parentElement]) watch.observe(o);
  settle();
  return (german) => lines.forEach((line, i) => line.replaceChildren(el('b', '', pictures[i].head[german ? 1 : 0]), pictures[i].text[german ? 1 : 0]));
}
