import * as D from './inneralpstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './inneralpstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './inneralpstrasse-data.js';

// The houses of the Inneralp, the Wytiweg and the alps round Davos rebuilt by hand (js/inneralpstrasse-data.js), grouped by
// hamlet or alp: above Wiesen the hut on the Alteinweg, the house at Bahnhofstrasse 12 by the station and the huts and the
// stable of the Alp Nova; above Monstein the alp huts, barns and stables of the Inneralp with the stable and dairy at
// Inneralpstrasse 15a; the hut on the Nüllischgrat; the alp on the Sältenüebweg; in Clavadel the farms, barns, stables,
// chalets and the garage along the Sertigerstrasse and the Wytiweg (the Haus zum Hof); in place of their swissBUILDINGS3D
// volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed volumes and its pitched
// roofs as the survey has them (grey slabs or dark sheet, a soffit and a fascia board along their edges), silver-grey logs
// over the alp huts' rubble feet, dark weathered logs over the Walser farmhouses' whitewashed ground floors, larch boards
// over the chalets' render, dark, grey or larch boards over the barns' and stables' rubble or concrete feet, windows drawn
// by the walls' material from their uv with the shutters of their house (a single row on the barns, the stables and the
// huts), carved or timber balconies storey by storey on the valley side where the wall stands high enough over the slope
// (one panel each, no rods), doors, garage, stable and hay doors, chimneys (js/house-group.js). One merged mesh per
// material for all of them; the streamer of js/residential-buildings.js builds them house by house as the player nears.
// The quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS'. (The Rinerhornbahn's
// valley and top stations and the valley stations of the Juonli, Juonlimeder and Nüllisch drag lifts hold the ropes'
// ends, js/bergbahnen.js LIFT_PORTALS: they stay the streamed tiles' volumes.)

const QUARTER = houseGroup(D, { name: 'Inneralpstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own. `options` pass through to
 * the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildInneralpstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
