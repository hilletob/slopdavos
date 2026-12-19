import * as D from './wiesen-hauptstrasse-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './wiesen-hauptstrasse-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './wiesen-hauptstrasse-data.js';

// The houses of Davos Wiesen along the Hauptstrasse, the Obergasse, the Oberer Schluochtweg, the Gässaliweg and the
// Schulhausweg, and down by the station along the Bahnhofstrasse, rebuilt by hand (js/wiesen-hauptstrasse-data.js), grouped
// by street: the farmhouses and chalets of the Oberer Schluochtweg with the Landgasthof Cavja and its guest house; the
// church with its tower, its clock and its slate spire, the house with the Volg and the post office, the farms, the barns and
// the workshop of the Hauptstrasse; the Walser houses, barns, sheds and the shop of the Obergasse and the Gässaliweg; the
// show house and two garages of the Schulhausweg; the joinery with its silo and the houses of the Bahnhofstrasse, standing in
// for their swissBUILDINGS3D volumes, which the streamed tiles drew as the town's generic houses: each building's surveyed
// volumes and its pitched roofs as the survey has them (dark, brown, red tiled or slate slabs, a soffit and a fascia board
// along their edges), its render's colour, dark logs over the Walser houses' whitewashed ground floors, larch on the chalets
// and the houses of today, dark boards over the barns' rubble feet, windows drawn by the walls' material with their house's
// shutters, a single row of them on the barns, sheds and garages, the church's walls closed but for its tall windows,
// balconies where the wall stands high enough over the slope, the shops' glazing, doors, garage, workshop and hay doors,
// chimneys (js/house-group.js). One merged mesh per material; the quarter keeps under 18,000 triangles; on the phone every
// material is one of SIMPLE_SKINS' and the atlas (the inn's name, the church's dials) is left out.
// (the station Davos Wiesen is left to the streamed tiles; the Wiesener Viadukt is js/wiesener-viadukt.js)

const QUARTER = houseGroup(D, {
  name: 'Wiesen Hauptstrasse',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      // (the inn's name in plain dark capitals on its white render: guessed, no photograph shows it)
      cell('cavja', (w, h) => {
        g.fillStyle = '#2a2420'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `600 ${Math.round(h * 0.62)}px Georgia, 'Times New Roman', serif`;
        g.fillText('LANDGASTHOF CAVJA', w / 2, h * 0.54);
      });
      // (the tower's clock as the photograph shows it: a white square dial, a dark ring of Roman hours, gilt hands)
      cell('clock', (w, h) => {
        const cx = w / 2, cy = h / 2, r = w * 0.42;
        g.fillStyle = '#eeeee8'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#3a3a3a'; g.lineWidth = w * 0.025;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(cx, cy, r * 0.72, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#2e2e2e';
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          g.fillRect(cx + Math.sin(a) * r * 0.86 - w * 0.02, cy - Math.cos(a) * r * 0.86 - w * 0.04, w * 0.04, w * 0.08);
        }
        g.strokeStyle = '#d9a520'; g.lineCap = 'round';
        g.lineWidth = w * 0.05; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - r * 0.45, cy + r * 0.2); g.stroke();
        g.lineWidth = w * 0.035; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 0.7, cy - r * 0.15); g.stroke();
      });
      // (the belfry's round-headed opening, dark, its sill pale)
      cell('belfry', (w, h) => {
        g.fillStyle = '#d8d8d2'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#141414';
        g.beginPath(); g.moveTo(w * 0.12, h * 0.92); g.lineTo(w * 0.12, h * 0.3); g.arc(w / 2, h * 0.3, w * 0.38, Math.PI, 0); g.lineTo(w * 0.88, h * 0.92); g.closePath(); g.fill();
        g.fillStyle = '#55524c'; g.fillRect(w * 0.1, h * 0.92, w * 0.8, h * 0.06);
      });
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
export function buildWiesenHauptstrasse(scene, options) {
  return QUARTER.build(scene, options);
}
