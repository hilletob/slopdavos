import * as D from './sertig-doerfli-data.js';
import { houseGroup } from './house-group.js';
import { WALSER_ATLAS, buildBergfuehrer, buildWalserhuus } from './sertig-details.js';

export { HOUSES, BURIED } from './sertig-doerfli-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './sertig-doerfli-data.js';

// The houses of the upper Sertig valley rebuilt by hand (js/sertig-doerfli-data.js), grouped by hamlet or alp from Sertig
// Dörfli up to the valley's head: the houses, the Restaurant Bergführer, the alp buildings and the barns of Sertig Dörfli;
// the house on the Egga and the barn on the Fuggslücher above it; in Sand the Walserhuus Sertig with the farms, stables,
// barns and chalets round it; the houses and stables below Hinter den Eggen; the houses, huts and barns by the Sutzi and the
// Chlein Alpa; the alp stable on the Witibärgmeder and the alp hut above the Gaschurnawald; in place of their
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed volumes and
// its pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a fascia board along their edges), dark
// weathered logs over the Walser houses' whitewashed ground floors, larch boards or logs over the chalets' render,
// silver-grey logs over the alp huts' rubble feet, dark, grey or larch boards over the barns' and stables' rubble or
// concrete feet, windows drawn by the walls' material from their uv with the shutters of their house (a single row on the
// barns, the stables and the huts), carved or timber balconies storey by storey on the valley side where the wall stands
// high enough over the slope (one panel each, no rods), doors, stable and hay doors, chimneys (js/house-group.js). One
// merged mesh per material for all of them; the streamer of js/residential-buildings.js builds them house by house as the
// player nears. The quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS'. The inns'
// signs stay js/shops.js's. Sertig Dörfli and Sand are built after photographs, the Walserhuus and the Bergführer's dining room
// piece by piece (js/sertig-details.js); the houses further up the valley are guessed (each house's note).

const QUARTER = houseGroup(D, { name: 'Sertig Dörfli', atlas: WALSER_ATLAS, hand: { walserhuus: buildWalserhuus, bergfuehrer: buildBergfuehrer } });
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own. `options` pass through to
 * the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildSertigDoerfli(scene, options) {
  return QUARTER.build(scene, options);
}
