import { beizColliders, beizHand } from './bergbeizen.js';
import * as D from './clavadeleralp-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './clavadeleralp-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './clavadeleralp-data.js';

// The farms, huts and houses on the slopes south and west of Davos Platz rebuilt by hand (js/clavadeleralp-data.js), grouped
// by hamlet: the Lochalp, the Podestatenalp and the Grüenialp, the Villa Guarda, the Chalet Schatzalp and the stables of the
// Strelaalpstrasse by the Berghotel Schatzalp, Spinnelen, the Clavadelerstrasse and the Bolgen, the farms along the
// Clavadeleralpstrasse, the huts of the Ischalp, the Clavadeler Alp, the Restaurant Fuxägufer on the Ischmäder, the farm at
// Mattastrasse 64 and the stable at Dischmastrasse 46, standing in for their swissBUILDINGS3D volumes, which the streamed
// tiles drew as the town's generic houses or as the dark farmhouses of js/rural-houses.js: each building's surveyed volumes
// and its pitched roofs as the survey has them (a saddle roof laid over the few flat blocks that stand for one; dark, brown
// or grey slabs, a soffit and a fascia board along their edges), the walls the survey leaves open where a higher roof stands
// over a lower one, its render's colour, dark logs over the Walser houses' whitewashed ground floors, silver-grey logs on the
// alps' huts, honey-coloured logs all over the Chalet Schatzalp and the Fuxägufer, dark or grey boards over the stables' and
// barns' rubble feet, windows drawn by the walls' material from their uv (metres along the wall from its middle, the house's
// storeys up a nominal grid) with the shutters of their house or the dark frames of today, a single row of them on the
// stables, barns and garages, balconies storey by storey where the wall stands high enough over the slope (their parapets
// one panel of upright boards, carved boards or bars drawn by the walls' material, no rods), doors, garage and hay doors,
// chimneys, a parapet round the Fuxägufer's terrace. One merged mesh per material for all of them: the walls (their colours
// as vertex colours), the dark, the brown and the slate roofs, the trim (vertex colours), the glass. The town has many such
// modules and the phone must cope: the quarter keeps under 18,000 triangles, the bays of a wall whose windows start and end
// on the same storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the
// faces that are seen; on the phone every material is one of SIMPLE_SKINS'.
// (the buildings the survey has under today's ground: their batches out, no walls on their footprints, nothing drawn)

const QUARTER = houseGroup(D, { hand: beizHand('fux'), barriers: () => beizColliders('fux'), name: 'Clavadeleralp' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); a building OpenStreetMap does not have would return its outline's walls (none here).
 */
export function buildClavadeleralp(scene, options) {
  return QUARTER.build(scene, options);
}
