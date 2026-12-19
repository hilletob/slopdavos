import * as D from './schwarzhornweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './schwarzhornweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './schwarzhornweg-data.js';

// The small buildings along the Dischmastrasse, the Schwarzhornweg, the Schiaweg and the Spinnelenweg in Davos Dorf rebuilt
// by hand (js/schwarzhornweg-data.js): the garages and carports below the Promenade at the Aelastrasse with the two houses
// above them, the houses on the Alteinring, the Horlaubenstrasse, the Talstrasse and the Promenade, the farms, stables,
// garages and annexes along the Dischmastrasse, the double house on the Spinnelenweg and the terraced rows of the Solaria
// and the Büelweg, standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses
// or as blank boxes: each building's surveyed volumes and its pitched roofs as the survey has them (dark or brown slabs, a
// soffit and a fascia board along their edges), the walls the survey leaves open where a higher roof stands over a lower
// one, its render's colour, dark logs or larch on the chalets' top storeys and gables, dark boards over the stables'
// rendered feet, windows drawn by the walls' material from their uv (metres along the wall from its middle, the house's
// storeys up a nominal grid) with the shutters of their house or the dark frames of today, a single row of them on the
// garages and sheds, balconies storey by storey where the wall stands high enough over the slope (their parapets one panel
// of upright boards, bars or glass drawn by the walls' material, no rods), doors, garage and hay doors, chimneys and eaves
// slabs. One merged mesh per material for all of them: the walls (their colours as vertex colours), the dark and the brown
// roofs, the trim (vertex colours), the glass (the house Felina north of the Brigitta, new in 2026: js/felina.js). The town has many such modules
// and the phone must cope: the quarter keeps under 18,000 triangles, the bays of a wall whose windows start and end on the
// same storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the faces that are seen, balconies on one wall of a
// house; on the phone every material is one of SIMPLE_SKINS'.
// (the building the survey has under today's ground: its batches out, no walls on its footprint, nothing drawn)

const QUARTER = houseGroup(D, { name: 'Schwarzhornweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls).
 */
export function buildSchwarzhornweg(scene, options) {
  return QUARTER.build(scene, options);
}
