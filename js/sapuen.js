import * as D from './sapuen-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './sapuen-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './sapuen-data.js';

// The Walser houses, the inn, the huts and the stables of Medergen and of Sapün below the Heimeli, in the side valleys of
// Langwies, rebuilt by hand (js/sapuen-data.js), grouped by hamlet: along the Medergerstrasse the houses of Medergen with the
// Restaurant Alpenrose and the Hirtenhütte, the stables in its fields on the Ober Boda, the Hopawis and the Rossboda; in Sapün
// the barn on the Matta, the houses, the stable and the barn of the Dörfji, the houses, the barn and the stable by the Hautweg
// and the barn on the Sapüner Wäg; in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as generic houses:
// each building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark sheet, a soffit and a
// fascia board along their edges), dark weathered logs over the Walser houses' whitewashed rubble ground floors, larch boards
// over the holiday houses' render, dark or grey boards over the barns' rubble feet, windows drawn by the walls' material from
// their uv with the shutters of their house (a single row on the barns and the stables, one or two on the huts), carved or
// timber balconies storey by storey on the valley side where the wall stands high enough over the slope (one panel each, no
// rods), doors, stable and hay doors, chimneys (js/house-group.js), and the names of the inn and of the herdsmen's hut in light
// letters on their logs. One merged mesh per material for all of them. The quarter keeps under 18,000 triangles; on the phone
// every material is one of SIMPLE_SKINS' and the names are left out. (No lift's rope end and no station lies in or by any
// outline here.)

const QUARTER = houseGroup(D, {
  name: 'Sapün',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the names in light letters on the dark logs: guessed, no photograph shows them)
      const name = (key, text) => cell(key, (w, h) => {
        g.fillStyle = '#efe6d2'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.62)}px Georgia, 'Times New Roman', serif`;
        g.fillText(text, w / 2, h * 0.55, w * 0.96);
      });
      name('alpenrose', 'Restaurant Alpenrose');
      name('hirtenhuette', 'Hirtenhütte');
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); every building here OpenStreetMap has, so no outline of its own. `options` pass through to
 * the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildSapuen(scene, options) {
  return QUARTER.build(scene, options);
}
