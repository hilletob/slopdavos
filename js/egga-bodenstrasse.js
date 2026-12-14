import * as D from './egga-bodenstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './egga-bodenstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './egga-bodenstrasse-data.js';

// The buildings along the Clavadelerstrasse, the Egga-Bodenstrasse and the Sertigerstrasse above Clavadel rebuilt by hand
// (js/egga-bodenstrasse-data.js), grouped by street: below Clavadel the Walser houses Ufm Heimet, Haus zum Hof, Muos-Chin
// and Uf Chlaasisch, Chalet Margrith and Eggali, the big barns and the stable at Clavadelerstrasse 33 and the barns and
// sheds round them; the houses, barns and stables of the Egga-Bodenstrasse and the Clavadelerstrasse's upper farms, a silo
// by a stable, a flat-roofed house high on the slope; along the Sertigerstrasse the Schulhaus Sertig, the restaurant at
// Sertigerstrasse 8, Haus zum Hof and the farms, stables and garages round them; standing in for their swissBUILDINGS3D
// volumes, which the streamed tiles drew as the town's generic houses or the dark farmhouses of js/rural-houses.js: each
// building's surveyed volumes and its pitched roofs as the survey has them (dark or slate slabs, a soffit and a fascia
// board along their edges), the walls the survey leaves open where a higher roof stands over a lower one, its render's
// colour, dark logs over the Walser houses' whitewashed ground floors, larch on the chalets, the school and the house of
// today, dark or larch boards over the stables' and barns' rubble or concrete feet, windows drawn by the walls' material from their uv (metres along the wall
// from its middle, the house's storeys up a nominal grid) with the shutters of their house or the dark frames of today, a
// single row of them on the stables, barns, halls and garages, none on the silos, balconies storey by storey where the wall
// stands high enough over the slope (their parapets one panel of upright boards, carved boards or glass drawn by the walls'
// material, no rods), the flat roofs' eaves slabs, doors, garage and hay doors, chimneys. One merged mesh per material for
// all of them: the walls (their colours as vertex colours), the dark and the slate roofs, the trim
// (vertex colours), the glass. The town has many such modules and the phone must cope: the quarter keeps under 18,000
// triangles, the bays of a wall whose windows start and end on the same storeys drawn as one piece, the plinth one quad
// where the ground runs straight, the trim's boxes only with the faces that are seen; on the phone every material is one of
// SIMPLE_SKINS'.
// (the buildings the survey has at the ground without walls over it: their batches out, no walls on their footprints,
// nothing drawn: a building dug into the slope at Sertigerstrasse 3.18, three cellars by the Egga-Bodenstrasse and the
// Sertigerstrasse)

const QUARTER = houseGroup(D, { name: 'Egga-Bodenstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the silo and the shed OpenStreetMap does not have return their outlines' walls.
 */
export function buildEggaBodenstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
