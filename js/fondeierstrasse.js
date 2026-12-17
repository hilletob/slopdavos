import * as D from './fondeierstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './fondeierstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './fondeierstrasse-data.js';

// The farms, barns, stables, huts and holiday houses of the Schulhausweg, the lower Sapünerstrasse and the way into the
// Fondei above Langwies rebuilt by hand (js/fondeierstrasse-data.js), grouped by hamlet or alp: the barns of the Ober Wis and
// the Güggihora; the stable at Oberwis 6 behind the church; the farm at Schulhausweg 4 and the house at 5 by the school; the
// farm at Schulhausweg 12 in the Hitzen Schluocht; the houses at Arosastrasse 55 and 57 at the Tanzboda and the long shed at
// the Saga; the three log holiday houses of the Blockhaus on the Sapünerstrasse, the shed east of them and the house at
// Sapünerstrasse 7; the farms, stables and houses of Am Len and Len and the chalet on the Setameder; the farms at
// Sapünerstrasse 23 and 25 and the barns of the Egga in Sapün; the alp stable, the Hirtenhütte and the old hut on the First;
// the hut, the stables and the farms at the Stutz and the Wichel in the Fondei; and a shed on the Egga OpenStreetMap lacks,
// which stood as a blank box; in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as generic houses:
// each building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a
// fascia board along their edges), dark weathered logs over the Walser farmhouses' whitewashed ground floors, honey-brown
// logs over the Blockhaus's render, silver-grey logs over the alp huts' rubble feet, larch boards over the newer houses'
// white render, dark boards over the barns' and stables' rubble or concrete feet, windows drawn by the walls' material from
// their uv with the shutters of their house (a single row on the barns, the stables and the huts), carved or timber
// balconies storey by storey on the valley side where the wall stands high enough over the slope (one panel each, no rods),
// doors, stable and hay doors, chimneys (js/house-group.js). One merged mesh per material for all of them. The quarter keeps
// under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS'. (No lift's rope end, no station and no railway
// lies in or by any outline here.)

const QUARTER = houseGroup(D, { name: 'Fondeierstrasse' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the shed on the Egga, which OpenStreetMap does not have, returns its outline's walls.
 * `options` pass through to the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildFondeierstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
