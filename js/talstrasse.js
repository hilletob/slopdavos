import * as D from './talstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './talstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './talstrasse-data.js';

// The small buildings along the Talstrasse, the Hofstrasse, the Bolgenstrasse and the Skistrasse in Davos Platz rebuilt by
// hand (js/talstrasse-data.js): the flat-roofed houses of the 1920s–1970s and the chalets on the Tanzbühlstrasse, the
// Grischunaweg and the Ducanstrasse, the houses down the Hofstrasse with the RhB keeper's house, the houses, garages and
// the stable up the Bolgenstrasse's bends, the houses on the Talstrasse's bank at the Berglistutz and along the
// Brämabüelstrasse, the sports shop under the station canopy, and the chalets, huts and flats on the Skistrasse by the
// Landwasser, standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses or
// as blank boxes: each building's surveyed volumes and its pitched roofs as the survey has them (dark or brown slabs, a
// soffit and a fascia board along their edges), the walls the survey leaves open where a higher roof stands over a lower
// one, its render's colour, dark logs or larch on the chalets' top storeys and gables, dark boards over the stables'
// rendered feet, windows drawn by the walls' material from their uv (metres along the wall from its middle, the house's
// storeys up a nominal grid) with the shutters of their house or the dark frames of today, a single row of them on the
// garages and sheds, balconies storey by storey where the wall stands high enough over the slope (their parapets one panel
// of upright boards, bars or glass drawn by the walls' material, no rods), doors, garage and hay doors, a shop window,
// chimneys and eaves slabs. One merged mesh per material for all of them: the walls (their colours as vertex colours), the
// dark and the brown roofs, the trim (vertex colours), the glass. The town has many such modules and the phone must cope:
// the quarter keeps under 18,000 triangles, the bays of a wall whose windows start and end on the same storeys drawn as one
// piece, the plinth one quad where the ground runs straight, the trim's boxes only with the faces that are seen, balconies
// on one wall of a house; on the phone every material is one of SIMPLE_SKINS'.
// (the building the survey has under today's ground: its batches out, no walls on its footprint, nothing drawn)

const QUARTER = houseGroup(D, { name: 'Talstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the two small buildings OpenStreetMap does not have return their outlines' walls.
 */
export function buildTalstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
