import * as D from './riedweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './riedweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './riedweg-data.js';

// The houses, farms and barns of Glaris north of the village, by the river, rebuilt by hand (js/riedweg-data.js), grouped by
// street: the Blockhuus and a house on the Landwasserstrasse by the Rinerhorn's valley station, the Sporthotel Spinabad with
// its annexes, the farmhouse and the barns of the Riedweg, the Restaurant Mühle by the bridge with the house and shop beside
// it and the farm at Landwasserstrasse 44, the farmhouses, chalets, houses of today and barns of the Chummastrasse and the
// Bockwaldjiweg, the farmhouse and the barns of the Lärchenweg and the Lengmattastrasse, standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed volumes and
// its pitched roofs as the survey has them (dark, brown-tiled or grey slabs, a soffit and a fascia board along their edges),
// the walls the survey leaves open where a higher roof stands over a lower one, its render's colour, the Blockhuus' honey
// logs from its foot, dark logs over the Walser houses' whitewashed ground floors, larch or dark logs on the chalets' top
// storeys, dark or weathered grey boards over the barns' rubble feet and larch over the stables' concrete, windows drawn by
// the walls' material from their uv with the shutters of their house or the dark frames of today, a single row of them on
// the stables, barns and sheds, balconies storey by storey on the valley side where the wall stands high enough over the
// slope (their parapets one panel drawn by the walls' material, no rods), the flat roofs' eaves slabs, doors, garage, hay
// and stable doors, chimneys, and the Spinabad's painted name along its front to the road. One merged mesh per material for
// all of them: the walls (their colours as vertex colours), the dark, the brown-tiled and the slate roofs, the trim (vertex
// colours), the glass and the name. The town has many such modules and the phone must cope: the quarter keeps under 18,000
// triangles; on the phone every material is one of SIMPLE_SKINS' (the name, a decal, is drawn on the desktop only).
// (the low roofs and slabs the survey has at the ground without walls beside three of the houses: their batches out,
// nothing drawn)

const QUARTER = houseGroup(D, {
  name: 'Riedweg',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    // (the Spinabad's name as painted on its front: dark grey roman capitals between two stars)
    paint: ({ g, cell }) => {
      cell('spinabad', (w, h) => {
        g.fillStyle = '#3b3a38'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `600 ${Math.round(h * 0.6)}px 'Times New Roman', Georgia, serif`;
        g.fillText('★ Sporthotel · Spinabad ★', w / 2, h * 0.54);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls).
 */
export function buildRiedweg(scene, options) {
  return QUARTER.build(scene, options);
}
