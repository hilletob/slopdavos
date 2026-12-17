import * as D from './underwis-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './underwis-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './underwis-data.js';

// The houses of Langwies's south-west rebuilt by hand (js/underwis-data.js), grouped by hamlet: below the village the
// farmhouses, chalets and barns of the lower Bahnhofstrasse and the Alte Gasse's foot with the Müllershaus, Müllershausen
// and Haus Brüggli, and the houses of the Underwis; up the slope over the Arosastrasse the farm at Arosastrasse 60 and the
// stable and sheds at 62.1 at Sonnenrüti, the house at Büel, the farms of Rongg and Discha Rongg, the barn of Rütland and
// the maiensäss houses and barns of Janettsch Boda; in place of their swissBUILDINGS3D volumes, which the streamed tiles
// drew as generic houses: each building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark
// sheet, a soffit and a fascia board along their edges), dark weathered logs over the Walser farmhouses' whitewashed ground
// floors, larch boards over the chalets' render, dark or silver-grey boards over the barns' rubble feet, larch over the
// sheds' concrete, windows drawn by the walls' material from their uv with the shutters of their house (a single row on the
// barns, sheds and stables), carved or timber balconies storey by storey on the valley side where the wall stands high
// enough over the slope (one panel each, no rods), doors, stable, hay and garage doors, chimneys (js/house-group.js). One
// merged mesh per material for all of them. The quarter keeps under 18,000 triangles; on the phone every material is one of
// SIMPLE_SKINS'. (No lift's rope end and no station lies in or by any outline here; the railway's tracks pass 4 m and more
// off the houses by the station.)

const QUARTER = houseGroup(D, { name: 'Underwis' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the shed west of Bahnhofstrasse 42, which OpenStreetMap lacks, gets one along each of its
 * walls. `options` pass through to the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildUnderwis(scene, options) {
  return QUARTER.build(scene, options);
}
