import * as D from './dischma-oben-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './dischma-oben-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './dischma-oben-data.js';

// The houses of the upper Dischma and the alps north and east of Davos Dorf rebuilt by hand (js/dischma-oben-data.js),
// grouped by hamlet or alp: below the Teufi the farm at Dischmastrasse 103 with its stable and the house at 105; the Lucksch
// Alp; the Teufi with its chalets, the Restaurant Teufi and its barns, the Ferienhaus and the Wohnhaus Teufi; the Rüedisch
// Tälli; the houses, barns and sheds round the Gulrigenhaus and the Gulerigenhus; Dürrboden with the Jagdhütte, the
// Ferienhaus Dischma and the alp's stables; the Pedrabärg, the Pedrameder and the Flüelameder on the Flüela side; the
// Mönchalp; the Pischa; the Alp Vereina; in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as the
// town's generic houses: each building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark
// sheet, a soffit and a fascia board along their edges), dark weathered logs over the Walser farmhouses' whitewashed ground
// floors, silver-grey logs over the alp huts' rubble feet, larch or dark logs over the chalets' render, dark, grey or larch
// boards over the barns' and stables' rubble or concrete feet, windows drawn by the walls' material from their uv with the
// shutters of their house (a single row on the barns, the stables and the huts), carved or timber balconies storey by
// storey on the valley side where the wall stands high enough over the slope (one panel each, no rods), doors, garage,
// stable and hay doors, chimneys (js/house-group.js). One merged mesh per material for all of them; the streamer of
// js/residential-buildings.js builds them house by house as the player nears. The quarter keeps under 18,000 triangles;
// on the phone every material is one of SIMPLE_SKINS'. (The Pischabahn's top station, the Bergrestaurant Flüelaberg,
// holds the rope's end, js/bergbahnen.js LIFT_PORTALS: it stays the streamed tiles' volume. No photograph showed any of
// these buildings: their looks are guessed, each house's note says after what.)

const QUARTER = houseGroup(D, { name: 'Dischma oben' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own. `options` pass through to
 * the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildDischmaOben(scene, options) {
  return QUARTER.build(scene, options);
}
