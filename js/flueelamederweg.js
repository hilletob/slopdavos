import * as D from './flueelamederweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './flueelamederweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './flueelamederweg-data.js';

// The houses, farms and barns along the lower Flüelapassstrasse and on the Flüelameder, rebuilt by hand
// (js/flueelamederweg-data.js), grouped by hamlet: the barns and houses of Waldji at the foot of the Flüela valley; the
// farmhouses, barns, sheds, chalets and houses of today of Usser, Mittel and Inner Pedra along the pass road; the farms, barns
// and the alp hut of Dörfji by the Pischabahn's valley station (which stays as streamed); the Mäderbeiz with its two wings on
// the Flüelameder and the alp hut below it; and the alp stable, the barn and the house in the Dischma, standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as generic houses: each building's surveyed volumes and its pitched
// roofs as the survey has them (dark or grey slabs, a soffit and a fascia board along their edges), its render's colour,
// dark logs over the Walser houses' whitewashed ground floors, grey logs over the alp huts' rubble, the Mäderbeiz's honey
// logs from the ground up, larch on the chalets' top storeys and the houses of today, dark or grey boards over the barns'
// rubble feet, windows drawn by the walls' material with their house's shutters or the dark frames of today, a single row of
// them on the barns, stables, sheds and garages, balconies on the valley side where the wall stands high enough over the
// slope, doors, garage and hay doors, chimneys, and the Mäderbeiz's name on its wing (js/house-group.js). One merged mesh per
// material; the quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS' (the name, a
// decal, is drawn on the desktop only).

const QUARTER = houseGroup(D, {
  name: 'Flueelamederweg',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    // (the restaurant's name as its board shows it: white script on a dark blue board with a pale edge)
    paint: ({ g, cell }) => {
      cell('maederbeiz', (w, h) => {
        g.fillStyle = '#1d2a44'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#d8d8d2'; g.lineWidth = Math.max(2, h * 0.04); g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88);
        g.fillStyle = '#f2f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `italic 700 ${Math.round(h * 0.62)}px Georgia, 'Times New Roman', serif`;
        g.fillText('Mäderbeiz', w / 2, h * 0.54);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls). `options` is passed on (js/residential-buildings.js' streamer).
 */
export function buildFlueelamederweg(scene, options) {
  return QUARTER.build(scene, options);
}
