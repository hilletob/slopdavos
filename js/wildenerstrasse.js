import * as D from './wildenerstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES } from './wildenerstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './wildenerstrasse-data.js';

// The houses along the Wildenerstrasse, the Färbistrasse, the Maienstrasse and the Dammweg in Davos Platz rebuilt by hand
// (js/wildenerstrasse-data.js), standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's
// generic houses: each house's surveyed volumes (the blocks of the 1960s–2010s under flat roofs, a stair head over them)
// and its pitched roofs as the survey has them (dark, brown or grey slabs, a soffit and a fascia board along their
// edges), the walls the survey leaves open where a higher roof stands over a lower one, its render's colour (a grey ground
// storey under some), dark logs on the old houses' top storeys, larch or weathered grey boards on the blocks clad anew,
// windows drawn by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a
// nominal grid) with the shutters of their house or the dark frames of today, balconies storey by storey where the wall
// stands high enough over the ground (their parapets one panel of upright boards, bars or glass drawn by the walls'
// material, no rods; a stack of them between two fins of render), doors, garage and hay doors, chimneys and eaves slabs.
// One merged mesh per material for all of them: the walls (their colours as vertex colours), the dark, the brown and the
// slate roofs, the trim (vertex colours), the glass.
// The town has many such modules and the phone must cope: the bays of a wall whose windows start and end on the same
// storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the faces that
// are seen.

const QUARTER = houseGroup(D, { name: 'Wildenerstrasse', nodeTrim: true });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the two small buildings OpenStreetMap does not have return their outlines' walls.
 */
export function buildWildenerstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
