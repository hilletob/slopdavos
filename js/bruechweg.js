import { beizColliders, beizHand } from './bergbeizen.js';
import * as D from './bruechweg-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './bruechweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './bruechweg-data.js';

// The buildings of Clavadel and of the farms below it rebuilt by hand (js/bruechweg-data.js), grouped by hamlet: the farms
// of the Wildboden and the Brüchweg on the valley floor (farmhouses, stables, barns and the farm buildings of today), the
// Clavadelerstrasse's workshop, the Zürcher Höhenklinik's hamlet at Clavadel (the clinic's yellow block, its staff block of
// brown boards, the staff houses and houses of the Klinikstrasse), the Braunschweg with the Chalet Waldruh, the huts, houses
// and the Naturfreundehaus up the Clavadeleralpstrasse, the Clavadeleralp's restaurant pavilion and stables, the holiday
// houses of the Eggamederweg, standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's
// generic houses or as the dark farmhouses of js/rural-houses.js: each building's surveyed volumes and its pitched roofs as
// the survey has them (dark, brown or grey slabs, a soffit and a fascia board along their edges), the walls the survey
// leaves open where a higher roof stands over a lower one, its render's colour, dark logs over the Walser houses'
// whitewashed ground floors and on the alp huts' stone feet, larch on the chalets, the restaurant and the farm buildings of
// today, dark boards over the stables' and barns' rubble feet, windows drawn by the walls' material from their uv (metres
// along the wall from its middle, the house's storeys up a nominal grid) with the shutters of their house or the dark
// frames of today, a single row of them on the stables, barns and sheds, balconies storey by storey where the wall stands
// high enough over the slope (their parapets one panel of upright boards, carved boards or bars drawn by the walls'
// material, no rods), the flat roofs' eaves slabs, doors, garage and hay doors, chimneys, the Chalet Waldruh's name on its
// wall. One merged mesh per material for all of them: the walls (their colours as vertex colours), the dark, the brown, the
// tiled and the slate roofs, the trim (vertex colours), the glass, the name's decal (not on the phone). The town has many
// such modules and the phone must cope: the quarter keeps under 18,000 triangles, the bays of a wall whose windows start and
// end on the same storeys drawn as one piece, the plinth one quad where the ground runs straight, the trim's boxes only with
// the faces that are seen; on the phone every material is one of SIMPLE_SKINS'.
// (the buildings the survey has at the ground without walls: their batches out, no walls on their footprints, nothing drawn:
// a slab south of the stables at Brüchweg 7)

// Chalet Waldruh in pale broken letters on the chalet's dark logs, under its first storey's windows
const QUARTER = houseGroup(D, { hand: beizHand('clavadel'), barriers: () => beizColliders('clavadel'),
  name: 'Bruechweg',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      cell('waldruh', (w, h) => {
        g.fillStyle = '#efe9dc'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.62)}px 'UnifrakturMaguntia', 'Old English Text MT', 'Fraktur', serif`;
        g.fillText('Chalet Waldruh', w / 2, h * 0.54);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the sheds and garages OpenStreetMap does not have return their outlines' walls.
 */
export function buildBruechweg(scene, options) {
  return QUARTER.build(scene, options);
}
