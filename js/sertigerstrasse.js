import * as D from './sertigerstrasse-data.js';
import { houseGroup } from './house-group.js';
import { buildChurch, churchBarriers } from './sertig-details.js';

export { HOUSES, BURIED } from './sertigerstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './sertigerstrasse-data.js';

// The houses along the Sertigerstrasse and the Gaschurnaweg in the lower Sertig valley rebuilt by hand
// (js/sertigerstrasse-data.js), grouped by hamlet or alp from Clavadel up to Sertig Dörfli: the farms and barns of Litzi,
// Wyti, Rüti and Büel; the houses, the farm and the barns of Gaschurna; the houses, stables and barns of Gspan and below the
// Bäbimeder with the hunting lodge; the alp huts and barns of Bäbi; the alp huts and stables of the Witialp and of the alp
// above the Gaschurnawald; in Sertig Dörfli the houses at Sertigerstrasse 22 to 24 and the little church
// (js/sertig-details.js); in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each
// building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a fascia
// board along their edges), dark weathered logs over the Walser farmhouses' whitewashed ground floors, larch boards over the
// chalets' render, silver-grey logs over the alp huts' rubble feet, dark, grey or larch boards over the barns' and stables'
// rubble or concrete feet, windows drawn by the walls' material from their uv with the shutters of their house (a single row
// on the barns, the stables, the huts and the church), carved or timber balconies storey by storey on the valley side where
// the wall stands high enough over the slope (one panel each, no rods), doors, stable, garage and hay doors, chimneys
// (js/house-group.js). One merged mesh per material for all of them; the streamer of js/residential-buildings.js builds them
// house by house as the player nears. The quarter keeps under 18,000 triangles; on the phone every material is one of
// SIMPLE_SKINS'. The four in Sertig Dörfli are built after photographs, the others' looks guessed after the valley's own (each
// house's note).

const QUARTER = houseGroup(D, { name: 'Sertigerstrasse', hand: { church: buildChurch }, barriers: () => D.HOUSES.flatMap((h) => (h.church ? churchBarriers(h.church) : [])) });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls), only the churchyard's wall has some; every building here OpenStreetMap has, so no outline of its own. `options` pass through to
 * the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildSertigerstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
