import * as D from './stafelalp-data.js';
import { houseGroup } from './house-group.js';
import { drawGueggel, drawStation, gueggelColliders } from './gueggel.js';
import { SHOP_EXCLUSIONS } from './shops.js';

SHOP_EXCLUSIONS.add('n321799738'); // (the Châlet Güggel has no board on its walls: in the pictures it stands on none)

export { HOUSES, BURIED } from './stafelalp-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './stafelalp-data.js';

// The alp buildings and the hamlets' houses round the Stafelalp above Frauenkirch and Clavadel rebuilt by hand
// (js/stafelalp-data.js), grouped by hamlet: the shepherd's hut, the huts and stables of Chüpfen in Sapün (the Langwies side
// of the Strela) with the two small sheds between them that no map has; the barns and the pumping station of Stadel on the
// Sertigerstrasse; the farmhouse, the houses and the barns of Teufi; the chalets, the house and the stable of Eggali and the
// farmhouse of Wyti; the old and the new farm of Boden and its shed; the barns and the alp huts up the Stadleralpaweg with the
// hunting hut at Gämpemeder; the hall, the stable and the alp huts of the Eggameder; the Restaurant Güggel below the
// Jakobshorn's top; in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses:
// each building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a
// fascia board along their edges), dark weathered logs over the Walser houses' whitewashed ground floors, silver-grey logs over the alp huts' rubble feet, larch over the chalets' render, dark or grey
// boards over the barns' and stables' rubble feet, windows drawn by the walls' material from their uv with the shutters of
// their house (a single row on the barns, the sheds and the huts), carved or timber balconies storey by storey on the
// valley side where the wall stands high enough over the slope (one panel each, no rods), doors, garage and hay doors,
// chimneys (js/house-group.js). One merged mesh per material for all of them. The group keeps under 18,000 triangles; on the
// phone every material is one of SIMPLE_SKINS'. The Châlet Güggel and the Güggelbahn's valley station are drawn
// piece by piece (js/gueggel.js). Left as they are: the Clavadeler Bubble's top station (Jakobshorn 6.1, w328492009), which
// holds the lift's rope end (js/bergbahnen.js), and the sawmill at Dischmastrasse 65 (the Dunkle Säge, with 65.1 and its neighbours), which the
// survey has as one batch of some 5,000 m² over the whole works. The vault at Eggamederweg 6.1 lies under the ground (BURIED).

const QUARTER = houseGroup(D, {
  name: 'Stafelalp',
  hand: { gueggel: (B, house, skin) => drawGueggel(B, house, skin, D.wallOut), station: (B, house, skin) => drawStation(B, house, skin, D.wallOut) },
  barriers: gueggelColliders
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own; the two sheds at Chüpfen that OpenStreetMap does not have get
 * colliders of their outlines from the shared engine. `options` pass through to it (the streamer of
 * js/residential-buildings.js).
 */
export function buildStafelalp(scene, options) {
  return QUARTER.build(scene, options);
}
