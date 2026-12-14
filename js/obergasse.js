import * as D from './obergasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './obergasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './obergasse-data.js';

// The houses, farms and barns along the Obergasse in Wiesen rebuilt by hand (js/obergasse-data.js), from west to east: the
// farmhouses, stables and chalets of Obergasse 7 to 12 at the lane's west end; the houses, barns and sheds of Obergasse 13 to
// 22; the farmhouses with their barns, the houses of today and the carport of Obergasse 19 to 30; the Hotel Sonnenhalde with
// its Dependance, the farmhouses, the houses, the garages and the stables of Obergasse 39 to 45 at the east end, standing in
// for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed
// volumes and its pitched roofs as the survey has them (dark or brown slabs, a soffit and a fascia board along their edges),
// its render's colour (the hotel's pale pink), dark logs over the Walser houses' whitewashed ground floors, dark logs, honey
// logs or larch on the chalets' top storeys, larch on the houses of today, dark boards over the barns' rubble feet and larch
// over the new stables' concrete, windows drawn by the walls' material with their house's shutters or the dark frames of
// today, a single row of them on the stables, barns, sheds and garages, balconies on the valley side where the wall stands
// high enough over the slope, the hotel's timber balconies storey over storey along its front and the Dependance's under its
// gable, doors, garage and hay doors, chimneys, and the hotel's red letters on its roof (js/house-group.js). One merged mesh
// per material; the quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS' (the letters,
// a decal, are drawn on the desktop only).
// (the carport at Obergasse 42.1, whose roof the survey has at the ground, and a ramp and a slab at the ground beside two of
// the houses: their batches out, nothing drawn)

const QUARTER = houseGroup(D, {
  name: 'Obergasse',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    // (the hotel's sign on its roof: red block capitals)
    paint: ({ g, cell }) => {
      cell('hotel', (w, h) => {
        g.fillStyle = '#c8211b'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.82)}px 'Arial Black', 'Helvetica Neue', Arial, sans-serif`;
        g.fillText('HOTEL', w / 2, h * 0.55);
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
export function buildObergasse(scene, options) {
  return QUARTER.build(scene, options);
}
