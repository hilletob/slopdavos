import * as D from './obere-hofstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './obere-hofstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './obere-hofstrasse-data.js';

// The small buildings along the Hofstrasse, the Obere Hofstrasse, the Färbistrasse and the Landwasserstrasse at the
// south-west end of Davos Platz rebuilt by hand (js/obere-hofstrasse-data.js): the chalets of the Hofstrasse, the Gämpi
// chalets of 1967, the double houses of the Färbistrasse and the old Färbihaus, the Haus and the Villa Lydia, the new house
// at Landwasserstrasse 4a, the keeper's house by the Clavadelerstrasse, the barns, stables and garages between them, standing
// in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses or as blank boxes: each
// building's surveyed volumes and its pitched roofs as the survey has them (dark, brown, grey or red slabs, a soffit and a
// fascia board along their edges), the walls the survey leaves open where a higher roof stands over a lower one, its render's
// colour, dark logs or larch on the chalets' upper storeys and gables, dark boards over the stables' rendered feet, windows
// drawn by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid)
// with the shutters of their house or the dark frames of today, a single row of them on the stables and garages, balconies
// storey by storey where the wall stands high enough over the slope (their parapets one panel of upright boards, bars or
// glass drawn by the walls' material, no rods), eaves slabs round the flat roofs, doors, garage and hay doors, chimneys. One
// merged mesh per material for all of them: the walls (their colours as vertex colours), the dark, the brown, the red and the
// slate roofs, the trim (vertex colours), the glass. The town has many such modules and the phone must cope: the quarter
// keeps under 18,000 triangles, the bays of a wall whose windows start and end on the same storeys drawn as one piece, the
// plinth one quad where the ground runs straight, the trim's boxes only with the faces that are seen.

const QUARTER = houseGroup(D, { name: 'ObereHofstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); a building OpenStreetMap does not have would return its outline's walls (none here).
 */
export function buildObereHofstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
