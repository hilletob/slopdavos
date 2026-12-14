import * as D from './aussergasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './aussergasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './aussergasse-data.js';

// The houses of Wiesen's village centre west rebuilt by hand (js/aussergasse-data.js), grouped by street: the Walser houses,
// barns and the stable of the Aussergasse, the old lane above the Hauptstrasse, and the chalets of today on the Riedweg above
// it; the village houses of about 1900, the chalets and houses of flats of the 1960s–80s and the garages dug into the slope
// along the Hauptstrasse; the farmhouses and chalets along the Oberer and the Unterer Schluochtweg at the village's east end;
// the barns in the meadows below the village along the Rütiweg and the Büdemjiweg, standing in for their swissBUILDINGS3D
// volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed volumes and its pitched roofs
// as the survey has them (dark slabs, a soffit and a fascia board along their edges), its render's colour, dark logs over the
// Walser houses' whitewashed ground floors, larch on the chalets, dark or grey boards over the barns' rubble feet, windows
// drawn by the walls' material with their house's shutters, a single row of them on the barns, sheds and garages, balconies
// on the valley side where the wall stands high enough over the slope, doors, garage and hay doors, chimneys
// (js/house-group.js). One merged mesh per material; the quarter keeps under 18,000 triangles; on the phone every material is
// one of SIMPLE_SKINS'.

const QUARTER = houseGroup(D, { name: 'Aussergasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the shed east of the barn at Büdemjiweg 4.1, which OpenStreetMap does not have, returns its
 * outline's walls.
 */
export function buildAussergasse(scene, options) {
  return QUARTER.build(scene, options);
}
