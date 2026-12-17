import * as D from './schluochtstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './schluochtstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './schluochtstrasse-data.js';

// The houses, barns and huts of Langwies west rebuilt by hand (js/schluochtstrasse-data.js), grouped by hamlet: at the
// Wiselti, the village's west end, the 50 m shooting range's hut, the Walser farmhouses, the stable and the chalets of the
// Wiseltistrasse and a barn below it; on the Arosastrasse the row of the Bambi and its neighbour and the Schneggahüsli; in
// the Schluocht above the village the chalets, holiday houses and houses of today of the Schluochtstrasse and the
// Schluochtweg, a carport, garages and two outbuildings OpenStreetMap does not have, and the barn Neben der Schluocht;
// higher up the Walser farms of the Pirigenstrasse at Uf brochna Gada, the barns above them, the holiday house and its
// stable at Pirigenstrasse 46 by the Schluocht and the barn on the Dürrmatta; in place of their swissBUILDINGS3D volumes,
// which the streamed tiles drew as generic houses: each building's surveyed volumes and its pitched roofs as the survey has
// them (grey slabs or dark sheet, a soffit and a fascia board along their edges), dark weathered logs over the Walser
// farmhouses' whitewashed ground floors, larch boards or dark logs over the chalets' render, the houses of today white under
// a top storey of fresh larch, dark or grey boards over the barns' rubble feet, windows drawn by the walls' material from
// their uv with the shutters of their house (a single row on the barns, the garages and the hut), carved or timber
// balconies storey by storey on the valley side where the wall stands high enough over the slope (one panel each, no
// rods), doors, garage, stable and hay doors, the carport's dark open bays, chimneys (js/house-group.js). One merged mesh
// per material for all of them, no names on the walls. The quarter keeps under 18,000 triangles; on the phone every
// material is one of SIMPLE_SKINS'. (No lift's rope end, no station and no mission's place lies in or by any outline here.)

const QUARTER = houseGroup(D, { name: 'Schluochtstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the two outbuildings OpenStreetMap does not have get colliders along their outlines.
 * `options` pass through to the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildSchluochtstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
