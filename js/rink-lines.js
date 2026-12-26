import { SQUADS } from './missions-data-hockey.js';

// js/rink-lines.js
// What the arena's speaker says as recordings: every line of js/rink-atmosphere.js speakerLine in pieces that are put together
// (the goal and who, the assist, the score a team at a time), so that some seventy short clips do for every match. The texts
// here are what tools/build-rink-speaker.mjs has spoken (assets/sounds/speaker/<language>/<id>.mp3 and clips.json beside them);
// js/rink-clips.js plays them. A piece that has not been recorded: the browser's own voice says the whole line.

export const TOP_SCORE = 12; // (more goals than that: the browser's voice)
const TEAMS = [{ id: 'hcd', de: 'den HC Davos', en: 'HC Davos', name: 'HC Davos' }, { id: 'zsc', de: 'die ZSC Lions', en: 'the ZSC Lions', name: 'ZSC Lions' }];

/** Every clip: { id, de, en, mood: 'glad' | 'sad' | '' } */
export function speakerClips() {
  const list = [
    { id: 'welcome', de: 'Herzlich willkommen im Eisstadion Davos! HC Davos gegen die ZSC Lions.', en: 'Welcome to the Eisstadion Davos! HC Davos against the ZSC Lions.' },
    { id: 'last', de: 'Das letzte Drittel: noch eine Spielminute.', en: 'The last period: one minute to play.' },
    { id: 'draw', de: 'Unentschieden nach drei Dritteln: Das Penaltyschiessen entscheidet.', en: 'A draw after three periods: penalties decide.' },
    { id: 'end-1', de: 'Ende des ersten Drittels.', en: 'End of the first period.' }, { id: 'end-2', de: 'Ende des zweiten Drittels.', en: 'End of the second period.' },
    { id: 'final', de: 'Das Schlussresultat.', en: 'The final score.' }, { id: 'won', de: 'Davos gewinnt!', en: 'Davos wins!', mood: 'glad' }
  ];
  TEAMS.forEach((T, team) => {
    const mood = team ? 'sad' : 'glad', mark = team ? '.' : '!';
    for (const [n, name] of SQUADS[T.id]) {
      list.push(
        { id: `goal-${n}`, de: `Tor für ${T.de}${mark} Nummer ${n}, ${name}${mark}`, en: `Goal for ${T.en}${mark} Number ${n}, ${name}${mark}`, mood },
        { id: `assist-${n}`, de: `Assist: Nummer ${n}, ${name}.`, en: `Assist: number ${n}, ${name}.` },
        { id: `so-${n}`, de: `Tor, Nummer ${n}, ${name}!`, en: `Goal, number ${n}, ${name}!`, mood },
        { id: `penalty-${n}`, de: `Penalty für ${T.de}: Nummer ${n}, ${name}.`, en: `Penalty for ${T.en}: number ${n}, ${name}.` }
      );
    }
    for (let k = 0; k <= TOP_SCORE; k++) list.push({ id: `${T.id}-${k}`, de: `${T.name}: ${k}.`, en: `${T.name}: ${k}.` });
  });
  return list.map((c) => ({ mood: '', ...c }));
}

/** The clips of an event's line, in their order, or null (nothing is said, or no clips for it). number(i): a player's number */
export function clipsFor(e, g, number) {
  const score = () => [`hcd-${g.us}`, `zsc-${g.them}`];
  switch (e.kind) {
    case 'welcome': return ['welcome'];
    case 'faceoff': return ['last'];
    case 'goal': return e.so ? [`so-${number(e.scorer)}`] : [`goal-${number(e.scorer)}`, ...(e.assist >= 0 ? [`assist-${number(e.assist)}`] : [])];
    case 'periodEnd': return [`end-${e.period}`, ...score()];
    case 'shootout': return ['draw'];
    case 'next': return [`penalty-${number(g.so.by)}`];
    case 'over': return ['final', ...score(), ...(g.us > g.them ? ['won'] : [])];
    default: return null;
  }
}
