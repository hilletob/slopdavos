import * as D from './eggastrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './eggastrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './eggastrasse-data.js';

// The small houses on the west slope of Davos Dorf rebuilt by hand (js/eggastrasse-data.js): the chalets, the new houses
// and the annexes along the Börtjistrasse and the Hohe Promenade's foot, the chalets on the Horlaubenstrasse, and the small
// houses, blocks and huts along the Stockenstrasse, the Eggastrasse, the Salzgäbastrasse, the Palüdastrasse and the
// Tschuggenstrasse, standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic
// houses: each building's surveyed volumes and its pitched roofs as the survey has them (dark or brown slabs, a soffit and
// a fascia board along their edges), the walls the survey leaves open where a higher roof stands over a lower one, its
// render's colour, dark logs on the chalets' top storeys and gables, larch boards on the new houses, dark boards over the
// stable's rendered foot, windows drawn by the walls' material from their uv (metres along the wall from its middle, the
// house's storeys up a nominal grid) with the shutters of their house or the dark frames of today, balconies storey by
// storey where the wall stands high enough over the slope (their parapets one panel of upright boards, bars or glass drawn
// by the walls' material, no rods), doors, garage and hay doors, chimneys and eaves slabs. One merged mesh per material
// for all of them: the walls (their colours as vertex colours), the dark and the brown roofs, the trim (vertex colours),
// the glass. The town has many such modules and the phone must cope: the quarter keeps under 18,000 triangles, the bays
// of a wall whose windows start and end on the same storeys drawn as one piece, the plinth one quad where the ground runs
// straight, the trim's boxes only with the faces that are seen, balconies on one wall of a house.
// (the two buildings the survey has under today's ground: their batches out, no walls on their footprints, nothing drawn)

const QUARTER = houseGroup(D, { name: 'Eggastrasse', nodeTrim: true });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); a building OpenStreetMap does not have would return its outline's walls (none here).
 */
export function buildEggastrasse(scene, options) {
  return QUARTER.build(scene, options);
}
