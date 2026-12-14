import * as D from './bedraweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './bedraweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './bedraweg-data.js';

// The small buildings along the Bündastrasse, the Bedraweg, the Stillistrasse and the Dischmastrasse in the east of Davos
// Dorf rebuilt by hand (js/bedraweg-data.js): Sunne Egg and Viglino on the Dischmastrasse, the row houses at Bündastrasse
// 3a–3f, the chalets and houses of flats along the Bündastrasse, the playgroup Chinderchrattä, the Bünda ski lift's station
// and its hut, the stables by the Museumstrasse, the garages by the Seehornstrasse, the new Haus 1B on the Flüelastrasse and
// the old houses and stables of the Stilli, standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as
// the town's generic houses or as blank boxes (or, where the survey has only a footprint or nothing, as nothing): each
// building's surveyed volumes and its pitched roofs as the survey has them (dark, brown or grey slabs, a soffit and a fascia
// board along their edges), the walls the survey leaves open where a higher roof stands over a lower one, its render's
// colour, dark logs or larch on the chalets' upper storeys and gables, dark boards over the stables' rendered feet, windows
// drawn by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid)
// with the shutters of their house or the dark frames of today, a single row of them on the stables and garages, balconies
// storey by storey where the wall stands high enough over the slope (their parapets one panel of upright boards, bars or
// glass drawn by the walls' material, no rods), eaves slabs round the flat roofs, doors, garage and hay doors, chimneys. One
// merged mesh per material for all of them: the walls (their colours as vertex colours), the dark, the brown and the slate
// roofs, the trim (vertex colours), the glass. The town has many such modules and the phone must cope: the quarter keeps
// under 18,000 triangles, the bays of a wall whose windows start and end on the same storeys drawn as one piece, the plinth
// one quad where the ground runs straight, the trim's boxes only with the faces that are seen; on the phone every material
// is one of SIMPLE_SKINS'.

const QUARTER = houseGroup(D, { name: 'Bedraweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the house OpenStreetMap does not have returns its outline's walls.
 */
export function buildBedraweg(scene, options) {
  return QUARTER.build(scene, options);
}
