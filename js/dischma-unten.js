import { beizColliders, beizHand } from './bergbeizen.js';
import * as D from './dischma-unten-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './dischma-unten-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './dischma-unten-data.js';

// The houses of the lower Dischma above Davos Dorf and of the alps round it rebuilt by hand (js/dischma-unten-data.js),
// grouped by hamlet: the barns of the Dischmaweg; the house at Dischmastrasse 81 and its horse stable; the farm at
// Dischmastrasse 68; the farmhouses, the old schoolhouse and the barns of the Dischmastrasse 68–83a; the farm building at
// 70.1, the Berghof, the log cabin and the goods ropeway's valley station at 70–72a; the Hof Dischma; Büdemji and the
// farmhouse at 78; the Hof at 87 and the houses at 87a–91; Lärchenegg and the holiday houses up to 101; the barns of the
// Bärgalpweg; the huts of Ischlag, the Bärgalp and the Stillbergalp; on the Jakobshorn the Bergrestaurant Jatzhütte and its
// hut; in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as generic houses:
// each building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a
// fascia board along their edges), dark weathered logs over the Walser farmhouses' whitewashed ground floors, dark timber over
// the holiday chalets' render, silver-grey logs over the alp huts' rubble feet, larch boards over the new houses' and stables'
// white render or concrete, dark boards over the barns' rubble feet, windows drawn by the walls' material from their uv with
// the shutters of their house (a single row on the barns, the stables and the huts), carved or timber balconies storey by
// storey on the valley side where the wall stands high enough over the slope (one panel each, no rods), doors, garage and hay
// doors, chimneys (js/house-group.js). One merged mesh per material for all of them. The quarter keeps under 18,000
// triangles; on the phone every material is one of SIMPLE_SKINS'. (The lifts' stations stay as they are: the half-sunk store
// south of the Jatzhütte, Jakobshorn 5.5, holds the Jatz Quattro's top rope end and is left streamed; no rope end and no
// terminal lies in any outline here.)

const QUARTER = houseGroup(D, { hand: beizHand('jatz'), barriers: () => beizColliders('jatz'), name: 'Dischma unten' });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the shed south of the Hof at Dischmastrasse 87, which OpenStreetMap lacks, returns its
 * outline's walls. `options` pass through to the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildDischmaUnten(scene, options) {
  return QUARTER.build(scene, options);
}
