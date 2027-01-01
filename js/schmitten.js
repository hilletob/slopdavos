import * as D from './schmitten-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './schmitten-data.js';

// The houses of Schmitten in the Albula valley: the rendered farmhouses wall to wall along the main street with their shutters, many with a
// top storey or a gable of dark boards, the barns beside them, the houses of the twentieth century round the old village, standing in for
// their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses. Surveyed and drawn as js/filisur.js says.

const VILLAGE = houseGroup(D, { name: 'Schmitten', barriers: () => D.troughColliders(D.HOUSES) });
export const { doorSill, outlineColliders } = VILLAGE;

/** Builds the village's houses into `scene`; returns { group, colliders } (js/house-group.js) */
export const buildSchmitten = (scene, options) => VILLAGE.build(scene, options);
