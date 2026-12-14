import * as D from './bordweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './bordweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './bordweg-data.js';

// The farms, barns and houses of Frauenkirch's south end towards Glaris, rebuilt by hand (js/bordweg-data.js), grouped by
// street: the Hotel Lengmatta and the upper Lengmattastrasse, the Bordweg, the foot of the Staflerstrasse, the
// Landwasserstrasse 37–40 and the Sutziweg by the river, and the hay barns standing apart, in place of their swissBUILDINGS3D
// volumes, which the streamed tiles drew as the town's generic houses or as the dark farmhouses of js/rural-houses.js: each
// building's surveyed volumes and its pitched roofs as the survey has them (dark or grey slabs, a soffit and a fascia board
// along their edges), the walls the survey leaves open where a higher roof stands over a lower one, its render's colour,
// dark weathered logs over the Walser houses' whitewashed ground floors, larch boards on the chalets, the hotel and the
// houses of today, dark boards over the stables' and barns' rubble or concrete feet, two round silos of grey concrete,
// windows drawn by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a
// nominal grid) with the shutters of their house or the dark frames of today, a single row of them on the stables, barns,
// sheds and the workshop, balconies storey by storey on the valley side where the wall stands high enough over the slope
// (their parapets one panel of upright boards, carved boards, bars or glass drawn by the walls' material, no rods), the
// railing round the hotel's terraces, doors, garage and hay doors, chimneys. One merged mesh per material for all of them:
// the walls (their colours as vertex colours), the dark and the slate roofs, the trim (vertex colours), the glass. The town
// has many such modules and the phone must cope: the quarter keeps under 18,000 triangles, the bays of a wall whose windows
// start and end on the same storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes
// only with the faces that are seen; on the phone every material is one of SIMPLE_SKINS'.
// (the buildings the survey has under today's ground: their batches out, no walls on their footprints, nothing drawn)

const QUARTER = houseGroup(D, { name: 'Bordweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); a building OpenStreetMap does not have would return its outline's walls (none here).
 */
export function buildBordweg(scene, options) {
  return QUARTER.build(scene, options);
}
