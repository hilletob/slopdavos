import * as D from './crestannes-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './crestannes-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './crestannes-data.js';

// The small buildings at the south-west end of Davos Platz rebuilt by hand (js/crestannes-data.js): the chalets on the
// Crestannes, the stables and barns along the Landwasserstrasse, the Brüchweg and the Clavadelerstrasse, the garages and
// sheds between them, a few houses of flats and the old house Alteinblick, standing in for their swissBUILDINGS3D volumes,
// which the streamed tiles drew as the town's generic houses or as blank boxes: each building's surveyed volumes and its
// pitched roofs as the survey has them (dark, brown or grey slabs, a soffit and a fascia board along their edges), the
// walls the survey leaves open where a higher roof stands over a lower one, its render's colour, dark logs on the chalets'
// upper storeys and gables, dark boards over the stables' rendered feet, larch on the shed and the new house, windows drawn
// by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid) with
// the shutters of their house or the dark frames of today, a single row of them on the stables and garages, balconies
// storey by storey where the wall stands high enough over the slope (their parapets one panel of upright boards, bars or
// glass drawn by the walls' material, no rods), doors, garage and hay doors, chimneys and eaves slabs. One merged mesh per
// material for all of them: the walls (their colours as vertex colours), the dark, the brown and the slate roofs, the trim
// (vertex colours), the glass. The town has many such modules and the phone must cope: the bays of a wall whose windows
// start and end on the same storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's
// boxes only with the faces that are seen.
// (the underground garages the survey has as slabs at the ground: their batches out, no walls on their footprints,
// nothing drawn)

const QUARTER = houseGroup(D, { name: 'Crestannes', nodeTrim: true });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the three small buildings OpenStreetMap does not have return their outlines' walls.
 */
export function buildCrestannes(scene, options) {
  return QUARTER.build(scene, options);
}
