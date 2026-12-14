import * as D from './spinnelenweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES } from './spinnelenweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './spinnelenweg-data.js';

// The houses along the Spinnelenweg, the Dischmastrasse and the Bündastrasse in Davos Dorf rebuilt by hand
// (js/spinnelenweg-data.js), standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's
// generic houses: each house's surveyed volumes (the blocks of the 1960s–2010s under flat roofs, their top storeys set
// back) and its pitched roofs as the survey has them (dark, brown or grey slabs, a soffit and a fascia board along their
// edges), the walls the survey leaves open where a higher roof stands over a lower one, its render's colour, dark logs on
// the old houses' top storeys, larch boards on the new houses', boards on the barns, windows drawn by the walls' material
// from their uv (metres along the wall from its middle, the house's storeys up a nominal grid) with the shutters of their
// house or the dark frames of today, balconies storey by storey where the wall stands high enough over the ground (their
// parapets one panel of upright boards, bars or glass drawn by the walls' material, no rods; a stack of them between two
// fins of render), doors, garage and hay doors, chimneys and eaves slabs. One merged mesh per material for all of them:
// the walls (their colours as vertex colours), the dark, the brown and the slate roofs, the trim (vertex colours), the
// glass.
// The town has many such modules and the phone must cope: the bays of a wall whose windows start and end on the same
// storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the faces that
// are seen.

const QUARTER = houseGroup(D, { name: 'Spinnelenweg', nodeTrim: true });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the two small buildings OpenStreetMap does not have return their outlines' walls.
 */
export function buildSpinnelenweg(scene, options) {
  return QUARTER.build(scene, options);
}
