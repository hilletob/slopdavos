import * as D from './gadenstattweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './gadenstattweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './gadenstattweg-data.js';

// The buildings of Frauenkirch's north, Gadenstatt and Islen rebuilt by hand (js/gadenstattweg-data.js), grouped by
// hamlet: at Frauenkirch the church with its avalanche wedge and its tower, the Hotel Post and its garages, the farmhouses,
// barns and houses of flats along the Landwasserstrasse, the Chilchweg and the Schlössliweg, the store for hazardous goods,
// a silo and the Forstwerkhof by the Landwasser; the chalets of the Gadenstattweg; the works along the Sertigerstrasse's
// foot (the concrete works with its silos, the gravel works' plant, the halls, a stable with its silo, the barns); at Islen
// the Walser houses, the stables and barns, the houses of flats and the garages of the Alte Sertigerstrasse, the
// Friedhofstrasse and the Wildbodenstrasse; standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as
// the town's generic houses or the dark farmhouses of js/rural-houses.js: each building's surveyed volumes and its pitched
// roofs as the survey has them (dark, brown or grey slabs, a soffit and a fascia board along their edges), the walls the
// survey leaves open where a higher roof stands over a lower one, its render's colour, dark logs over the Walser houses'
// whitewashed ground floors, larch on the chalets, the houses of today and the church's belfry, dark or larch boards over
// the stables' and barns' rubble or concrete feet, windows drawn by the walls' material from their uv (metres along the wall
// from its middle, the house's storeys up a nominal grid) with the shutters of their house or the dark frames of today, a
// single row of them on the stables, barns, halls and garages, none on the silos, balconies storey by storey where the wall
// stands high enough over the slope (their parapets one panel of upright boards, carved boards or glass drawn by the walls'
// material, no rods), the flat roofs' eaves slabs, doors, garage and hay doors, chimneys. One merged mesh per material for
// all of them: the walls (their colours as vertex colours), the dark, the brown, the tiled and the slate roofs, the trim
// (vertex colours), the glass. The town has many such modules and the phone must cope: the quarter keeps under 18,000
// triangles, the bays of a wall whose windows start and end on the same storeys drawn as one piece, the plinth one quad
// where the ground runs straight, the trim's boxes only with the faces that are seen; on the phone every material is one of
// SIMPLE_SKINS'.
// (the buildings the survey has at the ground without walls: their batches out, no walls on their footprints, nothing drawn:
// an underground building by the Landwasserstrasse, the underground garage at Sertigerstrasse 1b, the reservoir west of Islen)

const QUARTER = houseGroup(D, { name: 'Gadenstattweg' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the garage, the silo and the shed OpenStreetMap does not have return their outlines' walls.
 */
export function buildGadenstattweg(scene, options) {
  return QUARTER.build(scene, options);
}
