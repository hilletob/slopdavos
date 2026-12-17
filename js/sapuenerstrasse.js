import * as D from './sapuenerstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './sapuenerstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './sapuenerstrasse-data.js';

// The farmhouses, barns and holiday houses along the Sapünerstrasse in the Sapün above Langwies rebuilt by hand
// (js/sapuenerstrasse-data.js), grouped by hamlet: the hay barns in the meadows of the lower Sapün (Im Boda, Salastugg,
// Under Strassbärg, Matta, below the Mura) and the farm at Sapünerstrasse 31 at Bin da Stadla; the Walser hamlet of Dörfji
// with the Walser museum at Firstweg 10, its farmhouses, barns, the double houses at Firstweg 2 and at Haus Georg, and the
// holiday houses of the 1960s to the 1990s; the barn on the Schafamatta and the farms of Schmitta; in place of their
// swissBUILDINGS3D volumes, which the streamed tiles drew as generic houses: each building's surveyed volumes and its
// pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a fascia board along their edges), dark
// weathered logs over the Walser farmhouses' whitewashed ground floors, larch boards over the holiday houses' render and the
// stable's concrete, dark boards over the barns' rubble feet, windows drawn by the walls' material from their uv with the
// shutters of their house (a single row on the barns, the stable and the hut), carved or timber balconies storey by storey
// on the valley side where the wall stands high enough over the slope (one panel each, no rods), doors, stable and hay
// doors, chimneys (js/house-group.js). One merged mesh per material for all of them. The quarter keeps under 18,000
// triangles; on the phone every material is one of SIMPLE_SKINS'. (No lift's rope end, no station and no mission's place
// lies in or by any outline here.)

const QUARTER = houseGroup(D, { name: 'Sapuenerstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own. `options` pass through to
 * the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildSapuenerstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
