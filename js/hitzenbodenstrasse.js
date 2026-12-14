import * as D from './hitzenbodenstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './hitzenbodenstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './hitzenbodenstrasse-data.js';

// The farms, barns and houses of Glaris and of the slope above it rebuilt by hand (js/hitzenbodenstrasse-data.js), grouped
// by street: the barns and Walser farmhouses of the Eggastutz and the Chegelplatz with the joinery, the Rinerlodge, the hall
// by the camping, the Rütihus and the houses and stables of the Landwasserstrasse, the farmhouses, houses and barns of the
// Riedweg with the railway's lineman's house, the farms of the Hitzenboden, the barns and stables of the Chummastrasse and
// the Chummeralpstrasse with the herdsman's hut, standing in for their swissBUILDINGS3D volumes, which the streamed tiles
// drew as the town's generic houses: each building's surveyed volumes and its pitched roofs as the survey has them (dark or
// grey slabs, a soffit and a fascia board along their edges), the walls the survey leaves open where a higher roof stands
// over a lower one, its render's colour, dark logs over the Walser houses' whitewashed ground floors, larch or dark logs on
// the chalets' top storeys, the Rinerlodge's silver-grey boards, dark or weathered grey boards over the barns' rubble feet
// and larch over the stables' concrete, two round silos and a fodder tower of grey concrete, windows drawn by the walls'
// material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid) with the shutters of
// their house or the dark frames of today, a single row of them on the stables, barns, sheds, the hall and the joinery,
// balconies storey by storey on the valley side where the wall stands high enough over the slope (their parapets one panel
// of upright or carved boards or glass drawn by the walls' material, no rods), the flat roofs' eaves slabs, doors, garage,
// workshop and hay doors, chimneys. One merged mesh per material for all of them: the walls (their colours as vertex
// colours), the dark and the slate roofs, the trim (vertex colours), the glass. The town has many such modules and the phone
// must cope: the quarter keeps under 18,000 triangles, the bays of a wall whose windows start and end on the same storeys
// drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the faces that are
// seen; on the phone every material is one of SIMPLE_SKINS'.
// (the low roofs the survey has at the ground without walls beside two of the farms and the Rütihus: their batches out,
// nothing drawn)

const QUARTER = houseGroup(D, { name: 'Hitzenbodenstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the shed OpenStreetMap does not have returns its outline's walls.
 */
export function buildHitzenbodenstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
