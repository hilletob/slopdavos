import * as D from './oberalpstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './oberalpstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './oberalpstrasse-data.js';

// The houses of Monstein village east and up the Oberalpstrasse rebuilt by hand (js/oberalpstrasse-data.js), grouped by
// hamlet: the houses, stables, sheds and the joinery of the lower Hauptstrasse (44–50) with the new house at 50 and the
// studios at 25a; the farmhouse at Hauptstrasse 19, the double house at 21 and 21a, the Mengahus and the Restaurant
// Veltlinerstübli; the stable and the houses of Chäscher; the houses and barns of Furra and the upper Hauptstrasse (the
// Furrahüttli, the Dreibündehaus); the Roggawägli; the sawmill on the Sagastrasse below the village and its barn; the old
// hut at Oberalpstrasse 7 and the alp huts, barns and stables of the Oberalp; in place of their swissBUILDINGS3D volumes,
// which the streamed tiles drew as the town's generic houses: each building's surveyed volumes and its pitched roofs as the
// survey has them (grey slabs or dark sheet, a soffit and a fascia board along their edges), the walls the survey leaves
// open where a higher roof stands over a lower one, dark weathered logs over the Walser houses' whitewashed ground floors,
// silver-grey logs over the alp huts' rubble feet, larch boards over the new houses' white render, dark, grey or larch boards
// over the barns' and stables' rubble or concrete feet, windows drawn by the walls' material from their uv with the
// shutters of their house (a single row on the barns, the stables and the huts), carved or timber balconies storey by
// storey on the valley side where the wall stands high enough over the slope (one panel each, no rods), doors, garage and
// hay doors, chimneys (js/house-group.js). One merged mesh per material for all of them. The quarter keeps under 18,000
// triangles; on the phone every material is one of SIMPLE_SKINS'. (No lift and no railway station stands here: the RhB
// station Davos Monstein is js/rhb-stations.js's, down in the valley.)

const QUARTER = houseGroup(D, { name: 'Oberalpstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own. `options` pass through to
 * the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildOberalpstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
