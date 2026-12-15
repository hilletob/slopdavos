import * as D from './kirchenstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './kirchenstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './kirchenstrasse-data.js';

// The houses of Monstein west rebuilt by hand (js/kirchenstrasse-data.js), grouped by quarter: the Walser houses Silesia,
// Heimeli and Hus am Bord of the Unterdorf with their neighbours and the apartment house at Unterdorf 4; the apartment house
// at Hauptstrasse 2 with its garage and stable; the church St. Peter on the Kirchenstrasse (its nave of pale render under a
// steep roof of diamond slates, its tower's shaft of pale render with its clock faces, the belfry of dark timber, the flared
// cap and the spire as the survey has it) and the houses above it; the school, the house west of it and the house Büel; the
// farmhouses, barns and houses along the Hauptstrasse up to the barns at Hauptstrasse 38.3, the Weisses Haus, the parsonage
// and the Gemeindestube; the house Muntanella, its barn, the new shed and the new house on the Guferstrasse; the barns in the
// meadows below the village and the barns, the stable and the farmhouse of Schmelzboden and Lücher by the Landwasser;
// standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's
// surveyed volumes and its pitched roofs as the survey has them, its render's colour, dark logs over the Walser houses'
// whitewashed ground floors, larch on the chalets and the new sheds, dark boards over the barns' rubble feet, windows drawn by
// the walls' material with their house's shutters, balconies on the valley side, doors, garage and hay doors, chimneys
// (js/house-group.js), and the church tower's clock faces from the quarter's atlas (a decal, on the desktop only). The
// quarter keeps under 18,000 triangles; on the phone every material is one of SIMPLE_SKINS'. (No lift's or railway's station
// stands here: the RhB's station Davos Monstein lies 700 m west of the Unterdorf, js/rhb-stations-data.js.)

const QUARTER = houseGroup(D, {
  name: 'Kirchenstrasse',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the church tower's clock face: a white dial in a dark ring, black strokes for the hours, the hands at ten past ten)
      cell('clock', (w, h) => {
        const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.47;
        g.fillStyle = '#2a2622'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#f1eee6'; g.beginPath(); g.arc(cx, cy, r * 0.88, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#1c1a18'; g.lineCap = 'round';
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI) / 6, r0 = r * (k % 3 === 0 ? 0.62 : 0.7);
          g.lineWidth = k % 3 === 0 ? 7 : 4;
          g.beginPath(); g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); g.lineTo(cx + Math.sin(a) * r * 0.8, cy - Math.cos(a) * r * 0.8); g.stroke();
        }
        const hand = (a, len, width) => { g.lineWidth = width; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len); g.stroke(); };
        g.strokeStyle = '#8a6a1e';
        hand((10.17 / 12) * Math.PI * 2, r * 0.45, 6);
        hand((2 / 12) * Math.PI * 2, r * 0.68, 4);
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls). `options` (the streamer of js/residential-buildings.js) passes through to the engine.
 */
export function buildKirchenstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
