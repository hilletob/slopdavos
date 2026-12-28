import { FRAME } from './davos-frame.js';
import { NAMES } from './names-data.js';

// js/cow-pastures.js
// The alps whose cattle one hears in summer (js/audio-system.js ambience): places of swissNAMES3D, their hours the day's.
// Only the bells, somewhere on the meadow; no cows stand there yet.
const ALPS = new Set(['Clavadeleralp', 'Strelaalp', 'Stafelalp', 'Mönchalp', 'Büschalp', 'Erbalp', 'Grüenialp', 'Podestatenalp', 'Lochalp', 'Inner Ischalp', 'Chüealp', 'Bärgalp', 'Stillbärgalp',
  'Rüedisch Tällialp', 'Witialp', 'Schürlialp', 'Jenatschenalp', 'Leidbachalp', 'Rieberalp', 'Oberalp', 'Mittelalp', 'Alp Nova', 'Hauter Alp', 'Chüpfer Alp', 'Mederger Alp', 'Tiejer Alp', 'Grossalp']);
const HOURS = [6, 20.5];

export const PASTURES = (NAMES.names || NAMES).filter((n) => ALPS.has(n[0])).map(([name, x, z, height]) => ({ name, x, y: height - FRAME.H0 + 1, z }));
const NONE = [];
/** Where bells ring now: `minute` of the day */
export const grazing = (winter, minute) => (!winter && minute >= HOURS[0] * 60 && minute < HOURS[1] * 60 ? PASTURES : NONE);
