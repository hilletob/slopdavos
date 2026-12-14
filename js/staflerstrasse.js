import * as D from './staflerstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './staflerstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './staflerstrasse-data.js';

// The farms, alpine huts and houses on the Stafelalp side of Frauenkirch, west of the Landwasser, rebuilt by hand
// (js/staflerstrasse-data.js), grouped by hamlet: the Chummeralp, the Stafelalp with the Berghaus Stafelalp, the Erbalp and
// the Frauentobel, the lower Staflerstrasse with the Lärchenweg and the Lusiweg, and the Mattaweg, standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses or as the dark farmhouses of
// js/rural-houses.js: each building's surveyed volumes and its pitched roofs as the survey has them (dark, brown or grey
// slabs, a soffit and a fascia board along their edges), the walls the survey leaves open where a higher roof stands over a
// lower one, its render's colour, dark (or silver-grey) weathered logs over the huts' and Walser houses' whitewashed stone
// feet, larch boards on the newer chalets, dark or larch boards over the stables' and barns' rubble or concrete feet,
// windows drawn by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a
// nominal grid) with the shutters of their house or the dark frames of today, a single row of them on the stables, barns
// and sheds, balconies storey by storey on the valley side where the wall stands high enough over the slope (their
// parapets one panel of upright boards, carved boards or bars drawn by the walls' material, no rods), doors, garage and hay
// doors, chimneys, the Berghaus Stafelalp's name on its gable. One merged mesh per material for all of them: the walls
// (their colours as vertex colours), the dark, the brown and the slate roofs, the trim (vertex colours), the glass, the
// name's decal (not on the phone). The town has many such modules and the phone must cope: the quarter keeps under 18,000
// triangles, the bays of a wall whose windows start and end on the same storeys drawn as one piece, the plinth one quad
// where the ground runs straight, the trim's boxes only with the faces that are seen; on the phone every material is one
// of SIMPLE_SKINS'.
// (the buildings the survey has under today's ground: their batches out, no walls on their footprints, nothing drawn)

// BERGHAUS over STAFELALP in white capitals on the Berghaus' gable logs, a small diamond between BERG and HAUS
const QUARTER = houseGroup(D, {
  name: 'Staflerstrasse',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      cell('stafelalp', (w, h) => {
        g.fillStyle = '#ece6d8'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.4)}px sans-serif`;
        g.fillText('BERG', w * 0.3, h * 0.27);
        g.fillText('HAUS', w * 0.7, h * 0.27);
        g.beginPath(); g.moveTo(w * 0.5, h * 0.15); g.lineTo(w * 0.53, h * 0.27); g.lineTo(w * 0.5, h * 0.39); g.lineTo(w * 0.47, h * 0.27); g.closePath(); g.fill();
        g.font = `700 ${Math.round(h * 0.42)}px sans-serif`;
        g.fillText('STAFELALP', w / 2, h * 0.75);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); a building OpenStreetMap does not have would return its outline's walls (none here).
 */
export function buildStaflerstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
