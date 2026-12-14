import * as D from './baerentalerstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './baerentalerstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './baerentalerstrasse-data.js';

// The alp huts, farms, barns and houses of Glaris west rebuilt by hand (js/baerentalerstrasse-data.js), grouped by hamlet:
// the alp huts, the hunters' huts and the stable of the Bärentaler Alp and the old hut on the Chummeralp; the barns and the
// big stable along the Bärentalerstrasse above Glaris; the farmhouses, chalets, barns and sheds of Hitzenboden on the
// Hitzenbodenstrasse; the chalets, Haus Schlucht and the barn of the Aegertaweg; in place of their swissBUILDINGS3D volumes,
// which the streamed tiles drew as the town's generic houses: each building's surveyed volumes and its pitched roofs as the
// survey has them (dark or grey slabs, a soffit and a fascia board along their edges), the walls the survey leaves open where
// a higher roof stands over a lower one, its render's colour, weathered grey logs over the alp huts' rubble feet, dark logs
// over the Walser houses' whitewashed ground floors, larch boards on the chalets, dark or larch boards over the barns' and
// stables' rubble or concrete feet, windows drawn by the walls' material from their uv (metres along the wall from its
// middle, the house's storeys up a nominal grid) with the shutters of their house, a single row of them on the barns, sheds
// and stables, balconies storey by storey on the valley side where the wall stands high enough over the slope (their
// parapets one panel of upright or carved boards drawn by the walls' material, no rods), doors, garage and hay doors,
// chimneys. One merged mesh per material for all of them: the walls (their colours as vertex colours), the dark and the
// slate roofs, the trim (vertex colours), the glass. The quarter keeps under 18,000 triangles; on the phone every material
// is one of SIMPLE_SKINS'.

const QUARTER = houseGroup(D, { name: 'Baerentalerstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); a building OpenStreetMap does not have would return its outline's walls (none here).
 */
export function buildBaerentalerstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
