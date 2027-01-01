import { MARCH_SLOGANS } from './missions-data-wef.js';
import { VBD_DATA } from './vbd-data.js';
import { stopName } from './side-income.js';
import { msg } from './messages.js';

// js/voice-lines.js
// What is said in the valley's loudspeakers: the train's announcement on the platform before it comes in, the welcome in the
// cabins and the funiculars, the next stop in the train and the bus, the radio of the Rega, the police and the heliport's tower, the
// patrol car's loudspeaker, the slogans of the WEF march (the call through the megaphone, the crowd's answer) and at the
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
/** The RhB's stations here -> their clips; `ask`: it stops there on demand only */
export const TRAIN_STOPS = {
  'Davos Laret': { id: 'laret', ask: true }, 'Davos Wolfgang': { id: 'wolfgang', ask: true }, 'Davos Dorf': { id: 'dorf' }, 'Davos Kongress/Eisstadion': { id: 'kongress', de: 'Davos Kongress', en: 'Davos Kongress' }, 'Davos Platz': { id: 'platz' },
  'Davos Frauenkirch': { id: 'frauenkirch', ask: true }, 'Davos Glaris': { id: 'glaris', ask: true }, 'Davos Monstein': { id: 'monstein', ask: true }, 'Davos Wiesen': { id: 'wiesen', ask: true }, Filisur: { id: 'filisur' }
};
/** A bus stop's clip: its name on the screen in the bus (js/side-income.js stopName) as an id */
export const busClip = (name) => `bus-${stopName(name).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
export const busStops = () => [...new Set(VBD_DATA.variants.flatMap((v) => v.stops.map((s) => s.name)))];

const RADIO_TEXTS = {
  // the tower at the Lago heliport (js/missions-shuttle.js)
  'tower-hello': ['Lago Tower an VIP-Shuttle: Guten Tag. Zwei Gäste für die Schatzalp. Warten Sie auf die Startfreigabe.', 'Lago Tower to VIP shuttle: good day. Two guests for the Schatzalp. Stand by for take-off clearance.'],
  'tower-takeoff': ['VIP-Shuttle, Start frei. Meiden Sie die Sperrzone über dem Kongresszentrum.', 'VIP shuttle, cleared for take-off. Keep clear of the restricted area over the Kongresszentrum.'],
  'tower-early': ['VIP-Shuttle, negativ! Sie hatten noch keine Startfreigabe!', 'VIP shuttle, negative! You were not cleared for take-off!'],
  'tower-zone': ['Achtung, VIP-Shuttle! Sie fliegen in die Sperrzone ein. Drehen Sie sofort ab!', 'Attention, VIP shuttle! You are entering restricted airspace. Turn away immediately!'],
  'tower-zone-last': ['Letzte Warnung, VIP-Shuttle! Die Luftwaffe ist alarmiert!', 'Last warning, VIP shuttle! The air force has been alerted!'],
  'tower-next-lydia': ['VIP-Shuttle, verstanden. Nächster Flug: zwei Gäste zur Villa Lydia. Start nach eigenem Ermessen.', 'VIP shuttle, roger. Next flight: two guests to the Villa Lydia. Take off at your discretion.'],
  'tower-next-lago': ['VIP-Shuttle, zurück zum Heliport Lago, mit zwei Gästen. Umfliegen Sie die Sperrzone.', 'VIP shuttle, back to the Lago heliport with two guests. Fly around the restricted area.'],
  'tower-hold': ['VIP-Shuttle, alle Plätze besetzt. Warten Sie über dem See.', 'VIP shuttle, all pads are taken. Hold over the lake.'],
  'tower-land': ['VIP-Shuttle, Platz fünf ist frei. Landung frei.', 'VIP shuttle, pad five is free. Cleared to land.'],
  'tower-uncleared': ['VIP-Shuttle! Sie hatten keine Landefreigabe!', 'VIP shuttle! You were not cleared to land!'],
  'tower-end': ['Saubere Arbeit, VIP-Shuttle. Schönen Feierabend.', 'Nice work, VIP shuttle. Have a good evening.'],
  // the Rega's and the Kantonspolizei's dispatchers (js/radio.js RADIO)
  'rega-lawine-start': ['Rega Einsatzzentrale: Lawine am Hanengretji, vier Personen verschüttet. Bitte sofort starten.', 'Rega operations: avalanche on the Hanengretji, four people buried. Please take off immediately.'],
  'rega-lawine-winch': ['Verstanden, alle vier gefunden. Das Spital Davos ist informiert.', 'Roger, all four found. The hospital in Davos has been informed.'],
  'rega-rettung-start': ['Rega Einsatzzentrale: Verletzter Snowboarder in der Ostflanke des Jakobshorns. Achtung, starker Südwestwind.', 'Rega operations: injured snowboarder on the east flank of the Jakobshorn. Caution, strong south-westerly wind.'],
  'rega-rettung-in': ['Der Arzt meldet: Der Patient ist bereit zum Einladen.', 'The doctor reports: the patient is ready to be taken aboard.'],
  'rega-toeff-start': ['Rega Einsatzzentrale: Motorradunfall mit einer verletzten Person. Die Polizei sichert die Strasse.', 'Rega operations: motorbike accident, one person injured. The police are securing the road.'],
  'rega-spital': ['Das Spital Davos erwartet Sie. Der Landeplatz auf dem Dach ist frei.', 'The hospital in Davos is expecting you. The pad on the roof is clear.'],
  'rega-done': ['Danke für den Einsatz. Rega Einsatzzentrale, Ende.', 'Thank you for your work. Rega operations, out.'],
  'kapo-chase': ['Einsatzzentrale Kantonspolizei: Flüchtiges Fahrzeug in Davos. Nehmen Sie die Verfolgung auf.', 'Police control: vehicle on the run in Davos. Begin pursuit.'],
  'kapo-stop': ['Verstärkung ist unterwegs. Bremsen Sie ihn aus, aber vorsichtig.', 'Backup is on its way. Bring him to a stop, but carefully.'],
  'kapo-arrest': ['Verstanden, das Fahrzeug steht. Sichern Sie den Lenker.', 'Roger, the vehicle has stopped. Secure the driver.'],
  'kapo-toeff': ['Einsatzzentrale Kantonspolizei: Motorradunfall mit Verletzten. Bitte Unfallstelle absichern.', 'Police control: motorbike accident with injuries. Please secure the scene.'],
  'kapo-done': ['Gut gemacht. Zentrale, Ende.', 'Well done. Control, out.'],
  // the patrol car behind one (js/radio.js createPatrolVoice)
  'police-halt': ['Polizei! Fahren Sie rechts ran, und halten Sie an!', 'Police! Pull over and stop!'],
  'police-gate': ['Halt, Polizei! Sie sind in der Sperrzone! Halten Sie sofort an!', 'Stop, police! You are in the restricted zone! Stop immediately!'],
  'police-again-0': ['Halten Sie an! Das ist die letzte Aufforderung!', 'Stop the vehicle! This is your last warning!'],
  'police-again-1': ['Das bringt doch nichts! Halten Sie an!', 'There is no point! Stop the vehicle!'],
  'police-foot': ['Halt! Polizei! Bleiben Sie stehen!', 'Stop! Police! Stay where you are!'],
  'police-held': ['Motor abstellen, und aussteigen!', 'Turn off the engine and get out!']
};
/** What a radio line says, for the page (a msg) */
export const radioText = (id) => { const [de, en] = RADIO_TEXTS[id]; return msg(en, de); };
const CAST_OF = { tower: 'tower', rega: 'rega', kapo: 'kapo', police: 'police' };

/** Every clip: { id, de, en (null: only in German), cast }; `cast`: who speaks and how (CASTS in tools/build-voices.mjs) */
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
  for (const [name, { id, ask, de = name, en = name }] of Object.entries(TRAIN_STOPS)) {
    list.push({ id: `train-next-${id}`, cast: 'train', de: `Nächster Halt: ${de}.${ask ? ' Halt auf Verlangen.' : ''}`, en: `Next stop: ${en}.${ask ? ' This train stops on request only.' : ''}` });
  }
  for (const name of busStops()) list.push({ id: busClip(name), cast: 'bus', de: `Nächster Halt: ${name.replace(/Abzw\./, 'Abzweigung').replace(/,(\S)/, ', $1').replace(/ \(.*?\)/, '').replace('/', ', ')}.`, en: null });
  for (const [id, [de, en]] of Object.entries(RADIO_TEXTS)) list.push({ id, cast: CAST_OF[id.split('-')[0]], de, en });
  MARCH_SLOGANS.forEach(([call, answer], i) => {
    list.push({ id: `demo-${i}-call`, cast: 'call', de: SLOGANS_DE[call], en: call }, { id: `demo-${i}-answer`, cast: 'crowd', de: SLOGANS_DE[answer], en: answer });
  });
  return list;
}
