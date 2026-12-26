import { MARCH_SLOGANS } from './missions-data-wef.js';

// js/voice-lines.js
// What is said in the valley's loudspeakers: the train's announcement on the platform before it comes in, the welcome in the
// cabins and the funiculars, the slogans of the WEF march (the call through the megaphone, the crowd's answer) and at the
// Postplatz. Texts in German and English; tools/build-voices.mjs has them spoken (assets/sounds/voices), js/voices.js plays them,
// js/announcements.js knows when. (The hockey arena's speaker: js/rink-lines.js.) No three.js and no DOM here.

const SLOGANS_DE = {
  'What do we want?': 'Was wollen wir?', 'Clean air!': 'Saubere Luft!', 'When do we want it?': 'Wann wollen wir sie?', 'Before the next ski season!': 'Vor der nächsten Skisaison!',
  'Whose town is this?': 'Wem gehört die Stadt?', 'Davos for the Davosers!': 'Davos den Davosern!', 'Fair taxes!': 'Gerechte Steuern!', 'For everyone, even the fondue!': 'Für alle, sogar fürs Fondue!',
  'Snow for all!': 'Schnee für alle!', 'Not just for helicopters!': 'Nicht nur für Helikopter!'
};
/** The ends of the lifts with a cabin, as js/lift-stops-data.js names them -> how the announcement's clip is called */
export const LIFT_PLACES = {
  'Davos Platz': 'platz', 'Davos Dorf': 'dorf', 'Davos Glaris': 'glaris', Jschalp: 'jschalp', Jakobshorn: 'jakobshorn', Schatzalp: 'schatzalp',
  'Höhenweg': 'hoehenweg', Weissfluhjoch: 'weissfluhjoch', Weissfluhgipfel: 'weissfluhgipfel', Jatzmeder: 'jatzmeder'
};
/** Every clip: { id, de, en, cast }; `cast`: who speaks and how (CASTS in tools/build-voices.mjs) */
export function voiceClips() {
  const list = [
    { id: 'train-south-0', cast: 'train', de: 'Achtung, Zugeinfahrt: Regio nach Filisur. Bitte treten Sie vom Perronrand zurück.', en: 'Attention please, train arriving: regional service to Filisur. Please stand back from the platform edge.' },
    { id: 'train-south-1', cast: 'train', de: 'Der Regio nach Filisur fährt in Kürze ein. Bitte lassen Sie zuerst aussteigen.', en: 'The regional train to Filisur is about to arrive. Please let passengers off first.' },
    { id: 'train-north-0', cast: 'train', de: 'Achtung, Zugeinfahrt: Regio Express nach Landquart. Bitte treten Sie vom Perronrand zurück.', en: 'Attention please, train arriving: Regio Express to Landquart. Please stand back from the platform edge.' },
    { id: 'train-north-1', cast: 'train', de: 'Der Regio Express nach Landquart fährt in Kürze ein. Bitte lassen Sie zuerst aussteigen.', en: 'The Regio Express to Landquart is about to arrive. Please let passengers off first.' },
    { id: 'lift-welcome', cast: 'lift', de: 'Herzlich willkommen bei den Davos Klosters Mountains. Wir wünschen Ihnen einen schönen Tag.', en: 'Welcome to the Davos Klosters Mountains. We wish you a wonderful day.' },
    { id: 'lift-welcome-schatzalp', cast: 'lift', de: 'Herzlich willkommen in der Schatzalpbahn. Wir wünschen Ihnen einen schönen Aufenthalt auf der Schatzalp.', en: 'Welcome aboard the Schatzalpbahn. We wish you a pleasant stay on the Schatzalp.' },
    { id: 'lift-tip-winter', cast: 'lift', de: 'Bitte fahren Sie auf den Pisten rücksichtsvoll, und denken Sie an die letzte Talfahrt.', en: 'Please ski with care, and remember the time of the last ride down.' },
    { id: 'lift-tip-summer', cast: 'lift', de: 'Bitte bleiben Sie auf den markierten Wegen, und denken Sie an die letzte Talfahrt.', en: 'Please keep to the marked trails, and remember the time of the last ride down.' }
  ];
  for (const [name, id] of Object.entries(LIFT_PLACES)) {
    const said = name.replace('Jschalp', 'Ischalp');
    list.push({ id: `lift-next-${id}`, cast: 'lift', de: `Nächste Station: ${said}. Bitte vergessen Sie nichts in der Bahn.`, en: `Next stop: ${said}. Please take all your belongings with you.` });
  }
  MARCH_SLOGANS.forEach(([call, answer], i) => {
    list.push({ id: `demo-${i}-call`, cast: 'call', de: SLOGANS_DE[call], en: call }, { id: `demo-${i}-answer`, cast: 'crowd', de: SLOGANS_DE[answer], en: answer });
  });
  return list;
}
