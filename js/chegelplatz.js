import * as D from './chegelplatz-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './chegelplatz-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './chegelplatz-data.js';

// The houses of Glaris' village centre rebuilt by hand (js/chegelplatz-data.js), grouped by street: the farmhouses, stables,
// barns and houses of the Bärentalerstrasse on the slope west of the village, the old village on the Ortolfistrasse (its
// school, its multi-purpose hall, the parsonage and the Pfruendhus, the Schmittastück, the houses of flats, the old sawmill),
// the new houses and garages of the Chegelplatz and the joinery's hall, the Hotel Zur Alten Post and the houses and stables
// of the Landwasserstrasse 66, the farm of the Rotschstrasse with its barn and two round silos, standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed volumes and
// its pitched roofs as the survey has them (dark or grey slabs, a soffit and a fascia board along their edges), the walls the
// survey leaves open where a higher roof stands over a lower one, its render's colour (the hotel's terracotta), dark logs
// over the Walser houses' whitewashed ground floors, larch on the chalets and the houses of today, dark boards over the
// stables' and barns' rubble feet and larch on the joinery's hall, windows drawn by the walls' material from their uv
// (metres along the wall from its middle, the house's storeys up a nominal grid) with the shutters of their house or the
// dark frames of today, a single row of them on the stables, barns, garages and the hall, balconies storey by storey where
// the wall stands high enough over the ground (their parapets one panel of upright boards, carved boards or glass drawn by
// the walls' material, no rods), the flat roofs' eaves slabs, doors, garage and hay doors, chimneys. One merged mesh per
// material for all of them: the walls (their colours as vertex colours), the dark and the slate roofs, the trim (vertex
// colours), the glass. The town has many such modules and the phone must cope: the quarter keeps under 18,000 triangles,
// the bays of a wall whose windows start and end on the same storeys drawn as one piece, the plinth one quad where the
// ground runs straight, the trim's boxes only with the faces that are seen; on the phone every material is one of
// SIMPLE_SKINS'.
// (a building the survey has under today's ground: its batch out, no walls on its footprint, nothing drawn: the slab west of
// Ortolfistrasse 12)

const QUARTER = houseGroup(D, { name: 'Chegelplatz' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own.
 */
export function buildChegelplatz(scene, options) {
  return QUARTER.build(scene, options);
}
