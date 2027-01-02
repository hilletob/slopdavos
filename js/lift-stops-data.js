// js/lift-stops-data.js
// The lifts the player can ride (js/lift-rides.js) and where one gets on and off them: by the id of js/bergbahnen-data.js, per
// end a spot in the open { x, z, heading } on level ground outside every wall. The drawn platforms and halls are no ground to
// stand on (js/controllers.js getGroundHeight knows the terrain and the bridges), the Schatzalp's top platform lies in a
// building 2.2 m over the terrain, the Parsennbahn's in Davos Dorf and on the Weissfluhjoch 7 m under it: so nobody is ever
// set down on one. The spots were searched in the game against the terrain, the footprints and all colliders and looked at
// from above; tests/lift-rides.test.mjs checks them again. At the top the heading is the way down the piste that begins
// there (js/ski-pistes-data.js). `r`: from how far off one gets on (else STOP_REACH), `name`: the place, where it has one.
// `inside` (js/parsenn-rooms-data.js): on foot one boards and is set down in the station, the spot outside is for those on skis.
//
// Not here: the T-bars.

import { INSIDE } from './parsenn-rooms-data.js';

const at = (x, z, heading, name = null, r = undefined) => ({ x, z, heading, name, r });

export const LIFT_STOPS = {
  // The chair lifts
  w29256538: { valley: at(-571.6, -2636.1, 2.1), top: at(-1981.2, -3971.1, 1.06) }, // Parsenn Rapid
  w29262312: { valley: at(-188.8, 2674.6, -1.68), top: at(1659.7, 2884.4, -2.27) }, // Clavadeler Bubble
  w29262320: { valley: at(528.3, 3227.3, -1.53), top: at(1764.2, 3182.1, 2.1) }, // Jatz Quattro
  w29262641: { valley: at(261.2, 1937.5, 2.1), top: at(1086.4, 2340.3, -0.37) }, // Usser Isch-Express
  w29263247: { valley: at(300.1, 968.5, 0.5), top: at(1548.7, 1633.9, -1.3) }, // Bräma Jet
  w30092545: { valley: at(-746.4, 839.7, -2.68, 'Carjöl'), top: at(-508.9, 1288.7, 2.14, 'Carjöler Rank', 14) },
  w30092547: { valley: at(-508.9, 1288.7, 2.14, 'Carjöler Rank'), top: at(498.4, 2238.4, -0.95, 'Fuxägufer') },
  w260996481: { valley: at(-960.1, -669.1, 2.1, 'Schatzalp'), top: at(-1367.6, -1241.2, -0.4, 'Strelaalp') }, // Schatzalp-Strelaberg
  w20011874: { valley: at(-512.8, -5949.5, -0.66, 'Totalp'), top: at(-1891.3, -4175.8, -2.88, 'Weissfluhjoch') }, // Totalp
  w30718127: { valley: at(-320.4, -4075.1, -1.74, 'Meierhofertäli'), top: at(-1882.1, -4374.8, 1.63) }, // Meierhofertäli
  // The gondolas and the aerial tramways
  w20011878: { valley: at(-1786.7, -7662.8, 1.6, 'Obersäss', 14), top: at(-1958, -4124, -1.6, 'Weissfluhjoch', 12) }, // Schiferbahn
  w29258980: { valley: at(-518.4, -6104.3, 2.5, 'Parsennhütte'), top: at(-1903, -4171, -2.5, 'Weissfluhjoch') }, // Parsennhüttenbahn
  w37088200: { valley: at(-3573, 5706, -1.31, 'Davos Glaris', 12), top: at(-1857, 5803, -1.3, 'Jatzmeder', 12) }, // Rinerhornbahn
  w29262311: { valley: at(-561.9, 445.4, 1.01, 'Davos Platz', 12), top: at(281, 978, 2.62, 'Jschalp', 12) }, // Jakobshornbahn Sektion 1
  w31064394: { valley: at(262, 1012, 1.83, 'Jschalp', 12), top: at(1559, 2562, 0.8, 'Jakobshorn', 12) }, // Jakobshornbahn Sektion 2
  w20011876: { valley: at(-1974, -4124, 1.31, 'Weissfluhjoch', 12), top: at(-2686, -4228, 0, 'Weissfluhgipfel', 14) }, // Gipfelbahn
  w31065221: { valley: at(1591.5, 2842.5, 0.3, null, 14), top: at(1596, 2590, 1.05, 'Jakobshorn', 12) }, // Güggel
  w32208734: { valley: at(5050, -924, 0.26, null, 12), top: at(6798, -1748, -2.36, 'Pischa', 12) }, // Pischabahn
  // The funiculars
  'Schatzalp-Bahn|750': { valley: at(-620, -138, 0, 'Davos Platz', 12), top: at(-1103, -582, -1.05, 'Schatzalp', 14) },
  'Parsennbahn|2200': { valley: at(675, -1444.5, 0.94, 'Davos Dorf', 5), top: at(-516, -2654, 2.1, 'Höhenweg', 10) },
  'Parsennbahn|1160': { valley: at(-522, -2654, 2.1, 'Höhenweg', 10), top: at(-1938, -4112, -1.6, 'Weissfluhjoch', 12) }
};
for (const id of ['Parsennbahn|2200', 'Parsennbahn|1160']) for (const end of ['valley', 'top']) LIFT_STOPS[id][end].inside = INSIDE[id][end];
LIFT_STOPS.w20011878.top.inside = INSIDE.schifer;
LIFT_STOPS.w20011876.valley.inside = INSIDE.gipfel;

/** What the lines are called where the map's name is not what is on the station */
export const LIFT_NAMES = {
  w29262311: 'Jakobshornbahn 1', w31064394: 'Jakobshornbahn 2', w20011878: 'Schiferbahn', w30092545: 'Carjöl', w30092547: 'Fuxägufer', w29262641: 'Usser Isch',
  'Schatzalp-Bahn|750': 'Schatzalpbahn', 'Parsennbahn|2200': 'Parsennbahn', 'Parsennbahn|1160': 'Parsennbahn'
};
