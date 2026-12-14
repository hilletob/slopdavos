import * as D from './spinerstrasse-data.js';
import { houseGroup } from './house-group.js';
import { SHOP_EXCLUSIONS } from './shops.js';

export { HOUSES, BURIED } from './spinerstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './spinerstrasse-data.js';

// The houses, farms and barns of Glaris east, Spina and the Rinerhorn valley station rebuilt by hand
// (js/spinerstrasse-data.js), grouped by street and hamlet: the house and the barn of the Gadenstättliweg by the gondola's
// valley station (the station's hall itself is js/bergbahnen.js's and stays the streamed volume); the farms, barns, stables
// and the house of the Bordstrasse and the upper Spinerstrasse east of Glaris; in the hamlet of Spina the Tomischhus, the
// houses Uf Nadisch, Chalet Guarda, Haus Minsch, the Restaurant Spina, the Walserhof and their barns along the Spinerstrasse
// and the Chännjeweg; the farms of the Rinerhornstrasse; the farms of the Wissigenbodenstrasse; the barns of the
// Rotschstrasse and the Spinerweg; in place of their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's
// generic houses: each building's surveyed volumes and its pitched roofs as the survey has them, its render's colour, dark
// logs over the Walser houses' whitewashed ground floors, larch boards or logs on the chalets, dark boards over the barns'
// and stables' rubble or concrete feet, a round silo of grey concrete, windows drawn by the walls' material from their uv
// with the shutters of their house or the dark frames of today, balconies storey by storey on the valley side (their
// parapets one panel drawn by the walls' material, no rods), the Restaurant Spina's glazed dining room and its board, doors,
// garage and hay doors, chimneys (js/house-group.js). The quarter keeps under 18,000 triangles; on the phone every material
// is one of SIMPLE_SKINS' (the inn's board, a decal, is drawn on the desktop only).

const QUARTER = houseGroup(D, {
  name: 'Spinerstrasse',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    // (the inn's board: pale carved capitals on a dark weathered plank, as the photographs show it)
    paint: ({ g, cell }) => {
      cell('spina', (w, h) => {
        g.fillStyle = '#2a1a10'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#4a3220'; g.lineWidth = Math.max(2, h * 0.04);
        for (const y of [0.34, 0.67]) { g.beginPath(); g.moveTo(0, h * y); g.lineTo(w, h * y); g.stroke(); }
        g.fillStyle = '#e8e2d2'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `600 ${Math.round(h * 0.36)}px 'DejaVu Sans', 'Helvetica Neue', Arial, sans-serif`;
        g.fillText('RESTAURANT', w / 2, h * 0.3);
        g.fillText('SPINA', w / 2, h * 0.72);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;
/** The Restaurant Spina's place in js/shops-data.js: its generic sign left out, the inn's own board drawn here */
export const SPINA_SHOP = 'n13956852214';
SHOP_EXCLUSIONS.add(SPINA_SHOP);

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the shed OpenStreetMap does not have returns its outline's walls. With the streamer of
 * js/residential-buildings.js (`options.streamer`) the houses are built near the camera.
 */
export function buildSpinerstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
