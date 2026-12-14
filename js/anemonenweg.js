import * as D from './anemonenweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES } from './anemonenweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './anemonenweg-data.js';

// The small houses along the Edenstrasse, the Oberwiesstrasse, the Edelweissweg, the Anemonenweg and the Obere Strasse in
// Davos Platz rebuilt by hand (js/anemonenweg-data.js), standing in for their swissBUILDINGS3D volumes, which the streamed
// tiles drew as the town's generic houses: each house's surveyed volumes (the chalets' gabled roofs as the survey has them,
// dark, brown or slate slabs with a soffit and a fascia board along their edges; the small blocks' flat roofs with an
// eaves slab), its render's colour, dark logs or larch boards on the chalets' top storeys and gables, windows drawn by the
// walls' material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid) with the
// shutters of their house or the dark frames of today, balconies storey by storey where the wall stands high enough over
// the slope (their parapets one panel of boards, bars or glass drawn by the walls' material, no rods), doors, garage doors
// on the garages and annexes, chimneys. One merged mesh per material for all of them: the walls (their colours as vertex
// colours), the dark, the brown and the slate roofs, the trim (vertex colours), the glass.
// The town has many such modules and the phone must cope: the quarter's small houses keep under 18,000 triangles, the
// bays of a wall whose windows start and end on the same storeys drawn as one piece, the plinth one quad where the ground
// runs straight, the trim's boxes only with the faces that are seen, balconies on one wall of a house.

const QUARTER = houseGroup(D, { name: 'Anemonenweg', nodeTrim: true });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the garages OpenStreetMap does not have return their outline's walls.
 */
export function buildAnemonenweg(scene, options) {
  return QUARTER.build(scene, options);
}
