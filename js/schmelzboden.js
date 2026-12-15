import * as D from './schmelzboden-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './schmelzboden-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './schmelzboden-data.js';

// The houses below Monstein and up on the Alp Nova rebuilt by hand (js/schmelzboden-data.js), grouped by hamlet: the alp huts
// and stables of the Alp Nova above the Sertig; at the Schmelzboden by the Landwasser the Gasthaus Schmelzboden with the
// Bergbaumuseum Graubünden in its northern half, its timber veranda and its garages, and the house Schmelzboden; on the
// Landwasserstrasse the ARA Monstein, the Schützenhaus Jäger, the shooting range, the Wegerhaus and a stable; the barns of the
// Schluochtweg and the Eggawägli; the houses, barns and stables of the Hofweg, the Unterdorf and the Oberer Hof at
// Monstein's lower end; in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic
// houses: each building's surveyed volumes and its pitched roofs as the survey has them (grey slabs or dark sheet, a soffit
// and a fascia board along their edges), the walls the survey leaves open where a higher roof stands over a lower one, the
// Gasthaus' white render over its grey stone plinth with its brown-framed windows, dark weathered logs over the Walser
// houses' whitewashed ground floors, silver-grey logs over the alp huts' rubble feet, larch boards over the new houses' white
// render, dark, grey or larch boards over the barns' and stables' rubble or concrete feet, windows drawn by the walls'
// material from their uv with the shutters of their house (a single row on the barns, the stables and the huts), carved or
// timber balconies storey by storey on the valley side where the wall stands high enough over the slope (one panel each, no
// rods), doors, garage and hay doors, chimneys, and the two names on the Gasthaus' walls (js/house-group.js). One merged
// mesh per material for all of them. The quarter keeps under 18,000 triangles; on the phone every material is one of
// SIMPLE_SKINS' (the names, a decal, are drawn on the desktop only). (No lift and no station stands here: the RhB station
// Davos Monstein is js/rhb-stations.js's; the Silberberg mine and its missions lie up the slope, apart.)

const QUARTER = houseGroup(D, {
  name: 'Schmelzboden',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the inn's name as painted along its west front: grey sans-serif capitals)
      cell('gasthaus', (w, h) => {
        g.fillStyle = '#5d5c59'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `500 ${Math.round(h * 0.78)}px 'Helvetica Neue', Arial, sans-serif`;
        g.fillText('GASTHAUS SCHMELZBODEN', w / 2, h * 0.55, w * 0.98);
      });
      // (the museum's name on its gable beside the arched door: black blackletter in two lines, crossed hammers after it)
      cell('museum', (w, h) => {
        g.fillStyle = '#1d1b19'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.36)}px 'UnifrakturMaguntia', 'Old English Text MT', Georgia, serif`;
        g.fillText('Bergbaumuseum', w * 0.02, h * 0.28, w * 0.72);
        g.fillText('Graubünden', w * 0.02, h * 0.72, w * 0.72);
        g.strokeStyle = '#1d1b19'; g.lineWidth = Math.max(2, h * 0.05);
        const x = w * 0.86, y = h * 0.5, r = h * 0.3;
        g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke();
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the shed west of the Oberer Hof, which OpenStreetMap lacks, gets one along each of its walls.
 * `options` pass through to the shared engine (the streamer of js/residential-buildings.js).
 */
export function buildSchmelzboden(scene, options) {
  return QUARTER.build(scene, options);
}
