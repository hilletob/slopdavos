import * as D from './mattawaldstrasse-data.js';
import { houseGroup } from './house-group.js';
import { buildPhoto, shedColliders } from './oberhoefji-photo.js';
import { groundHeight } from './terrain.js';

export { HOUSES, BURIED } from './mattawaldstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './mattawaldstrasse-data.js';

// The buildings round Davos Dorf's north-east rebuilt by hand (js/mattawaldstrasse-data.js), grouped by hamlet: the
// chalets and houses of flats on the slope of the Mattawaldstrasse, the old houses, stables and the flat-roofed house of the
// Stilli and the Baslerstrasse with Guardamunt, the stables and the hall by the Flüelastrasse, the Strandbad's three
// buildings on the lake's east shore, the houses and stables of Ob dem Seeweg north of the lake, the barn by the
// Prättigauerstrasse's tunnel, the sheds, Haus Campanula and the petrol station's shop at Wolfgang, standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses or the dark farmhouses of
// js/rural-houses.js: each building's surveyed volumes and its pitched roofs as the survey has them (dark, brown, red-tiled
// or grey slabs, a soffit and a fascia board along their edges), the walls the survey leaves open where a higher roof
// stands over a lower one, its render's colour, the Walser houses' rendered stone ground floor under storeys of dark logs,
// larch on the newer chalets' upper storeys and gables, the stables' and barns' dark boards over their rubble feet with a
// single row of small windows and their hay doors, the Strandbad's timber walls, windows drawn by the walls' material from
// their uv (metres along the wall from its middle, the house's storeys up a nominal grid) with the shutters of their house
// or the dark frames of today, balconies storey by storey where the wall stands high enough over the slope (their parapets
// one panel of upright boards, bars or glass drawn by the walls' material, no rods), eaves slabs round the flat roofs,
// doors, garage and barn doors, chimneys. One merged mesh per material for all of them: the walls (their colours as vertex
// colours), the dark, the brown, the tiled and the slate roofs, the trim (vertex colours), the glass. The town has many such
// modules and the phone must cope: the quarter keeps under 18,000 triangles, the bays of a wall whose windows start and end
// on the same storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with the
// faces that are seen; on the phone every material is one of SIMPLE_SKINS'.

const QUARTER = houseGroup(D, {
  name: 'Mattawaldstrasse',
  hand: { photo: (B, house, skin) => buildPhoto(B, house, skin, D.wallOut) }, // (the cowshed before Oberhöfji)
  barriers: () => shedColliders(groundHeight)
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the house OpenStreetMap does not have returns its outline's walls.
 */
export function buildMattawaldstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
