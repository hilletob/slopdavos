import * as D from './arbaweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './arbaweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './arbaweg-data.js';

// The small buildings on the Tschuggenstrasse, the Dorfbachweg, the Arbaweg and the Seewerstrasse in Davos Dorf rebuilt
// by hand (js/arbaweg-data.js): the flat-roofed houses of the 1960s along the Tschuggenstrasse, the chalets, garages, huts
// and stables on the slope above the lake, the Seeturm and the block at Dorfstrasse 16, standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed volumes
// and its pitched roofs as the survey has them (dark, brown or grey slabs, a soffit and a fascia board along their edges),
// the walls the survey leaves open where a higher roof stands over a lower one, its render's colour, dark logs on the
// chalets' top storeys, dark boards over the stables' rendered feet, windows drawn by the walls' material from their uv
// (metres along the wall from its middle, the house's storeys up a nominal grid) with the shutters of their house or the
// dark frames of today, a single row of them on the stables, balconies storey by storey where the wall stands high enough
// over the slope (their parapets one panel of upright boards, bars or glass drawn by the walls' material, no rods), eaves
// slabs round the flat roofs, doors, garage and hay doors, chimneys. One merged mesh per material for all of them: the
// walls (their colours as vertex colours), the dark, the brown and the slate roofs, the trim (vertex colours), the glass.
// The town has many such modules and the phone must cope: the bays of a wall whose windows start and end on the same
// storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the faces
// that are seen.

const QUARTER = houseGroup(D, { name: 'Arbaweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); a building OpenStreetMap does not have would return its outline's walls (none here).
 */
export function buildArbaweg(scene, options) {
  return QUARTER.build(scene, options);
}
