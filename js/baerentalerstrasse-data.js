// The alp huts, farms, barns and houses of Glaris west (js/baerentalerstrasse.js), grouped by hamlet: the alp huts, the
// hunters' huts and the stable of the Bärentaler Alp (about 1850 m) and the old hut on the Chummeralp; the barns and the big
// stable along the Bärentalerstrasse above Glaris; the farmhouses, chalets, barns and sheds of Hitzenboden on the
// Hitzenbodenstrasse; the chalets, Haus Schlucht and the barn of the Aegertaweg: the forty-two buildings of the round's list
// (ga-a … ga-zp) by hand in one module, with the four small sheds in no list that their batches hold. Each its surveyed
// volumes, its roofs and its look. Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named place): for the Bärentaler
// Alp photographs of alp huts of weathered logs under grey slab roofs on a meadow (perhaps this alp, but no hut can be matched
// to a footprint); for Haus Schlucht holiday-flat listings of chalets that cannot be matched to it. The rest is built in the
// style of its hamlet: alp huts of weathered grey logs on rubble feet, Walser houses (a whitewashed stone ground floor under
// dark logs), chalets of white or cream render under a timber top storey, barns and stables of dark boards on rubble or
// concrete feet; each one's note says what is guessed.
import { lowerHouses } from './house-heights.js';
import { outwardRing, ringArea2, wallFrame, onWall, pointInRing } from './spital-data.js';

// the nominal storey the walls' material draws its window grid on (a house's own storey scales it)
export const STOREY = 2.9;
// a window (nominal m over its storey's foot), its half width; the bays' spacing along a wall (scaled by a house's `bay`)
export const WIN = { lo: 0.9, hi: 2.2, half: 0.58 };
export const BAY = 2.7;
// --- Colours (linear) ----------------------------------------------------------------------------------------------------
export const COLOURS = {
  white: [0.6, 0.6, 0.575], offWhite: [0.57, 0.55, 0.5], cream: [0.57, 0.51, 0.37], ochre: [0.55, 0.42, 0.22],
  palePink: [0.58, 0.45, 0.41], lightGrey: [0.45, 0.45, 0.43], beige: [0.52, 0.46, 0.35], oxblood: [0.3, 0.075, 0.06],
  logs: [0.13, 0.068, 0.036], larch: [0.27, 0.13, 0.06],
  honeyLogs: [0.3, 0.15, 0.06], freshLarch: [0.44, 0.3, 0.16], barn: [0.12, 0.075, 0.045], stone: [0.42, 0.41, 0.38],
  paleYellow: [0.6, 0.52, 0.27], greige: [0.47, 0.45, 0.4], stoneGrey: [0.4, 0.4, 0.38],
  anthracite: [0.075, 0.08, 0.09], sage: [0.4, 0.43, 0.36],
  concrete: [0.3, 0.29, 0.27],
  // (the weathered silver-grey logs and boards of the alps' huts and barns)
  greyLogs: [0.15, 0.135, 0.12]
};
// The shutters' kinds (the walls' material draws them beside every window): none, green, white, brown, red; 5: none and
// the frames anthracite (the houses of today)
export const SHUTTERS = { none: 0, green: 1, white: 2, brown: 3, red: 4, dark: 5 };

/**
 * Each house: `id` (OpenStreetMap), `name`, `exclude` (swissBUILDINGS3D's
 * batches' centres, r 3), `floor` (its storeys' grid: the ground floor's foot), `storey` (its storeys' height, the window
 * grid scaled to it), `base` (how far down its walls reach), `colour` (its render), `bands` ([yTop, colour]: a colour
 * under yTop), `shutters`, `bay` (its bays' spacing as a share of BAY), `plinth` (the grey render along its foot, m over
 * the ground), `timber` ({ from, colour }: boards over `from`), `parts` ({ ring, top } flat-roofed; { ring, roof: i }
 * under its pitched roof `roofs[i]`; `stack`: a stack of balconies on the storeys' feet up to `top`, no walls; `deck`: a
 * terrace at the ground, its slab only; `railing` round a flat roof), `roofs` ({ tris: [x, y, z] × 3 each, the survey's
 * own, skin: 'roof' (dark) or 'brown' }), `steps` (walls standing between roofs, as surveyed), `outline` (the
 * parts' union at the ground: the player's walls, js/landmarks.js), `cornice` (an eaves slab round flat roofs: { out,
 * thick, colour }), `balconies` ({ on: a stretch of a wall, s0, s1, floors, depth, rail }), `doors` ({ on, s, w, colour,
 * garage? }), `chimneys` ([x, z, y top]).
 */
const C = COLOURS;
export const HOUSES = [
  {
    // An alp hut of 1937 at Rüggjistrasse 2 (one storey) under a saddle roof (batch 0 of 11/1712/959, 49 m²), the
    // westernmost of the alp. A web search for the Bärentaler Alp found photographs of alp huts of weathered logs under
    // grey slab roofs on a meadow (one of them perhaps this alp, not sure: no hut can be matched to a footprint); its
    // weathered grey logs on a rubble foot are guessed after the alp huts of the Bärentaler Alp (logs on a stone foot,
    // grey slab roofs).
    id: 'w326841246', name: 'the alp hut at Rüggjistrasse 2',
    exclude: [{ x: -5962.9, z: 5555.8, r: 3 }],
    floor: 320.48, storey: 2.65, base: 319.43, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 323.13, colour: C.greyLogs },
    parts: [
      { ring: [[-5958.15, 5557.23], [-5962.33, 5550.9], [-5967.73, 5554.47], [-5963.55, 5560.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5960.3, 327.52, 5559.25, -5960.58, 327.52, 5558.84, -5963.69, 325.8, 5561.49],
        [-5960.58, 327.52, 5558.84, -5964.76, 327.53, 5552.51, -5963.69, 325.8, 5561.49],
        [-5963.69, 325.8, 5561.49, -5964.76, 327.53, 5552.51, -5968.42, 325.8, 5554.33],
        [-5968.42, 325.8, 5554.33, -5964.76, 327.53, 5552.51, -5965.03, 327.53, 5552.09],
        [-5965.03, 327.53, 5552.09, -5964.76, 327.53, 5552.51, -5962.19, 325.83, 5550.21],
        [-5962.19, 325.83, 5550.21, -5964.76, 327.53, 5552.51, -5957.46, 325.83, 5557.37],
        [-5964.76, 327.53, 5552.51, -5960.58, 327.52, 5558.84, -5957.46, 325.83, 5557.37],
        [-5960.58, 327.52, 5558.84, -5960.3, 327.52, 5559.25, -5957.46, 325.83, 5557.37]
      ]
    }],
    outline: [[-5958.15, 5557.23], [-5962.33, 5550.9], [-5967.73, 5554.47], [-5963.55, 5560.8]],
    doors: [
      { on: [[-5962.33, 5550.9], [-5967.73, 5554.47]], s: 3.24, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5961.2, 5556.25, 328.43]]
  },
  {
    // An alp hut of 1969 at Bärentalerstrasse 13 (one storey) under a saddle roof (batch 0 of 11/1713/960, 54 m²). A web
    // search for the Bärentaler Alp found photographs of alp huts of weathered logs under grey slab roofs on a meadow (one
    // of them perhaps this alp, not sure: no hut can be matched to a footprint); the logs on a rubble foot are guessed.
    id: 'w326841245', name: 'the alp hut at Bärentalerstrasse 13',
    exclude: [{ x: -5820.1, z: 5504.5, r: 3 }],
    floor: 319.82, storey: 2.65, base: 318.77, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 322.47, colour: C.greyLogs },
    parts: [
      { ring: [[-5815.76, 5507.39], [-5817.71, 5499.93], [-5824.51, 5501.7], [-5822.56, 5509.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5818.8, 326.01, 5508.18, -5820.75, 326.01, 5500.72, -5825.12, 324.72, 5501.34],
        [-5825.12, 324.72, 5501.34, -5820.75, 326.01, 5500.72, -5820.87, 326.01, 5500.23],
        [-5820.87, 326.01, 5500.23, -5820.75, 326.01, 5500.72, -5817.35, 324.71, 5499.32],
        [-5820.75, 326.01, 5500.72, -5818.8, 326.01, 5508.18, -5817.35, 324.71, 5499.32],
        [-5817.35, 324.71, 5499.32, -5818.8, 326.01, 5508.18, -5815.15, 324.71, 5507.75],
        [-5815.15, 324.71, 5507.75, -5818.8, 326.01, 5508.18, -5818.68, 326.01, 5508.66],
        [-5818.68, 326.01, 5508.66, -5818.8, 326.01, 5508.18, -5822.92, 324.72, 5509.77],
        [-5818.8, 326.01, 5508.18, -5825.12, 324.72, 5501.34, -5822.92, 324.72, 5509.77]
      ]
    }],
    outline: [[-5815.76, 5507.39], [-5817.71, 5499.93], [-5824.51, 5501.7], [-5822.56, 5509.16]],
    doors: [
      { on: [[-5817.71, 5499.93], [-5824.51, 5501.7]], s: 3.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5820.97, 5503.41, 326.91]]
  },
  {
    // The Jägerhütte, a hunters' hut of 1967 at Bärentalerstrasse 11 (one storey), under a saddle roof (batch 2 of
    // 11/1713/959, 28 m²). A web search for the Bärentaler Alp found photographs of alp huts of weathered logs under grey
    // slab roofs on a meadow (one of them perhaps this alp, not sure: no hut can be matched to a footprint); the logs on a
    // rubble foot are guessed.
    id: 'w326841243', name: 'the Jägerhütte at Bärentalerstrasse 11',
    exclude: [{ x: -5809.6, z: 5576.8, r: 3 }],
    floor: 302.71, storey: 2.65, base: 301.66, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 305.36, colour: C.greyLogs },
    parts: [
      { ring: [[-5806.89, 5579.39], [-5807.34, 5573.91], [-5812.34, 5574.32], [-5811.89, 5579.8]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5809.62, 308.77, 5573.1, -5809.54, 308.77, 5574.09, -5806.42, 307.39, 5572.84],
        [-5806.42, 307.39, 5572.84, -5809.54, 308.77, 5574.09, -5805.81, 307.39, 5580.31],
        [-5809.54, 308.77, 5574.09, -5809.1, 308.77, 5579.57, -5805.81, 307.39, 5580.31],
        [-5805.81, 307.39, 5580.31, -5809.1, 308.77, 5579.57, -5809.01, 308.77, 5580.57],
        [-5809.01, 308.77, 5580.57, -5809.1, 308.77, 5579.57, -5812.81, 307.39, 5580.88],
        [-5809.1, 308.77, 5579.57, -5809.54, 308.77, 5574.09, -5812.81, 307.39, 5580.88],
        [-5812.81, 307.39, 5580.88, -5809.54, 308.77, 5574.09, -5813.41, 307.39, 5573.4],
        [-5809.54, 308.77, 5574.09, -5809.62, 308.77, 5573.1, -5813.41, 307.39, 5573.4]
      ]
    }],
    outline: [[-5806.89, 5579.39], [-5807.34, 5573.91], [-5812.34, 5574.32], [-5811.89, 5579.8]],
    doors: [
      { on: [[-5811.89, 5579.8], [-5806.89, 5579.39]], s: 2.51, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ]
  },
  {
    // A shed of 2009 at Bärentalerstrasse 15.1 under a roof of one gentle pitch (batch 8 of 11/1713/959, 63 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under
    // larch boards and a wide door are guessed.
    id: 'w1531327350', name: 'the shed at Bärentalerstrasse 15.1',
    exclude: [{ x: -5751.1, z: 5584.6, r: 3 }],
    floor: 292.15, storey: 2.74, base: 291.1, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 294.89, colour: C.freshLarch },
    winUpTo: 294.89,
    parts: [
      { ring: [[-5754.35, 5585.47], [-5756.08, 5585.62], [-5756.43, 5581.63], [-5746.34, 5580.75], [-5745.99, 5584.74], [-5746.79, 5584.81], [-5746.53, 5587.81], [-5754.09, 5588.46]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5756.08, 298.44, 5585.62, -5754.35, 298.44, 5585.47, -5756.43, 297.98, 5581.63],
        [-5754.35, 298.44, 5585.47, -5753.85, 298.44, 5585.43, -5756.43, 297.98, 5581.63],
        [-5756.43, 297.98, 5581.63, -5753.85, 298.44, 5585.43, -5746.34, 297.98, 5580.75],
        [-5753.85, 298.44, 5585.43, -5747.29, 298.44, 5584.85, -5746.34, 297.98, 5580.75],
        [-5745.99, 298.44, 5584.74, -5746.34, 297.98, 5580.75, -5746.79, 298.44, 5584.81],
        [-5746.34, 297.98, 5580.75, -5747.29, 298.44, 5584.85, -5746.79, 298.44, 5584.81],
        [-5746.79, 298.44, 5584.81, -5747.29, 298.44, 5584.85, -5746.53, 297.98, 5587.81],
        [-5747.29, 298.44, 5584.85, -5753.85, 298.44, 5585.43, -5746.53, 297.98, 5587.81],
        [-5746.53, 297.98, 5587.81, -5753.85, 298.44, 5585.43, -5754.09, 297.98, 5588.46],
        [-5753.85, 298.44, 5585.43, -5754.35, 298.44, 5585.47, -5754.09, 297.98, 5588.46]
      ]
    }],
    outline: [[-5754.35, 5585.47], [-5756.08, 5585.62], [-5756.43, 5581.63], [-5746.34, 5580.75], [-5745.99, 5584.74], [-5746.79, 5584.81], [-5746.53, 5587.81], [-5754.09, 5588.46]],
    doors: [
      { on: [[-5754.09, 5588.46], [-5746.53, 5587.81]], s: 3.79, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5746.34, 5580.75], [-5756.43, 5581.63]], s: 5.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of 1900 at Bärentalerstrasse 17 (one storey) under a saddle roof (batch 3 of 11/1713/959, 63 m²). A web
    // search for the Bärentaler Alp found photographs of alp huts of weathered logs under grey slab roofs on a meadow (one
    // of them perhaps this alp, not sure: no hut can be matched to a footprint); the logs on a rubble foot are guessed.
    id: 'w326841242', name: 'the Alphütte at Bärentalerstrasse 17',
    exclude: [{ x: -5709.8, z: 5579.6, r: 3 }],
    floor: 293.26, storey: 2.8, base: 292.21, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 296.06, colour: C.greyLogs },
    parts: [
      { ring: [[-5706.62, 5584.3], [-5705.81, 5575.63], [-5712.97, 5574.96], [-5713.78, 5583.64]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5705.95, 298.78, 5585.12, -5710.23, 301.36, 5583.97, -5710.3, 301.36, 5584.71],
        [-5710.3, 301.36, 5584.71, -5710.23, 301.36, 5583.97, -5714.59, 298.78, 5584.31],
        [-5714.59, 298.78, 5584.31, -5710.23, 301.36, 5583.97, -5713.64, 298.78, 5574.15],
        [-5710.23, 301.36, 5583.97, -5709.42, 301.36, 5575.29, -5713.64, 298.78, 5574.15],
        [-5713.64, 298.78, 5574.15, -5709.42, 301.36, 5575.29, -5709.35, 301.36, 5574.55],
        [-5709.35, 301.36, 5574.55, -5709.42, 301.36, 5575.29, -5705, 298.78, 5574.95],
        [-5709.42, 301.36, 5575.29, -5710.23, 301.36, 5583.97, -5705, 298.78, 5574.95],
        [-5710.23, 301.36, 5583.97, -5705.95, 298.78, 5585.12, -5705, 298.78, 5574.95]
      ]
    }],
    outline: [[-5706.62, 5584.3], [-5705.81, 5575.63], [-5712.97, 5574.96], [-5713.78, 5583.64]],
    doors: [
      { on: [[-5713.78, 5583.64], [-5706.62, 5584.3]], s: 3.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5709.07, 5581.24, 302.26]]
  },
  {
    // An alp hut at Bärentalerstrasse 18 (one storey over the slope) under a saddle roof (batch 4 of 11/1713/959, 96 m²).
    // A web search for the Bärentaler Alp found photographs of alp huts of weathered logs under grey slab roofs on a
    // meadow (one of them perhaps this alp, not sure: no hut can be matched to a footprint); the logs on a rubble foot are
    // guessed.
    id: 'w326841235', name: 'the Alphütte at Bärentalerstrasse 18',
    exclude: [{ x: -5697.6, z: 5603.6, r: 3 }],
    floor: 286.07, storey: 2.65, base: 285.02, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 288.72, colour: C.greyLogs },
    parts: [
      { ring: [[-5702.18, 5599.56], [-5701.88, 5595.67], [-5693.33, 5596.33], [-5694.2, 5607.68], [-5694.99, 5607.62], [-5695.07, 5611.65], [-5699.62, 5611.57], [-5699.54, 5607.26], [-5700.07, 5607.22], [-5699.49, 5599.76]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5700.07, 293.46, 5607.15, -5700.54, 293.46, 5607.14, -5700.07, 293.43, 5607.22],
        [-5699.54, 293.42, 5607.26, -5700.07, 293.43, 5607.22, -5699.56, 293.03, 5608.27],
        [-5700.07, 293.43, 5607.22, -5700.54, 293.46, 5607.14, -5699.56, 293.03, 5608.27],
        [-5700.54, 293.46, 5607.14, -5700.64, 291.34, 5612.55, -5699.56, 293.03, 5608.27],
        [-5699.56, 293.03, 5608.27, -5700.64, 291.34, 5612.55, -5695.01, 292.92, 5608.62],
        [-5700.64, 291.34, 5612.55, -5694.09, 291.34, 5612.67, -5695.01, 292.92, 5608.62],
        [-5694.99, 293.32, 5607.61, -5695.01, 292.92, 5608.62, -5694.2, 293.3, 5607.68],
        [-5695.01, 292.92, 5608.62, -5694.09, 291.34, 5612.67, -5694.2, 293.3, 5607.68],
        [-5694.09, 291.34, 5612.67, -5693.99, 293.46, 5607.26, -5694.2, 293.3, 5607.68],
        [-5693.99, 293.46, 5607.26, -5694.17, 293.46, 5607.26, -5694.2, 293.3, 5607.68],
        [-5700.19, 294.15, 5595.8, -5700.49, 294.15, 5599.69, -5696.25, 295.85, 5596.1],
        [-5693.28, 294.15, 5608.75, -5696.25, 295.85, 5596.1, -5695.01, 294.9, 5608.62],
        [-5695.01, 294.9, 5608.62, -5696.25, 295.85, 5596.1, -5697.2, 295.85, 5608.45],
        [-5701.14, 294.15, 5608.14, -5699.56, 294.83, 5608.27, -5700.57, 294.15, 5600.68],
        [-5699.56, 294.83, 5608.27, -5697.2, 295.85, 5608.45, -5700.57, 294.15, 5600.68],
        [-5697.2, 295.85, 5608.45, -5696.25, 295.85, 5596.1, -5700.57, 294.15, 5600.68],
        [-5696.25, 295.85, 5596.1, -5700.49, 294.15, 5599.69, -5700.57, 294.15, 5600.68],
        [-5700.57, 294.15, 5600.68, -5700.49, 294.15, 5599.69, -5703.26, 293.49, 5600.47],
        [-5700.49, 294.15, 5599.69, -5700.19, 294.15, 5595.8, -5703.26, 293.49, 5600.47],
        [-5703.26, 293.49, 5600.47, -5700.19, 294.15, 5595.8, -5702.8, 293.49, 5594.6],
        [-5702.8, 293.49, 5594.6, -5700.19, 294.15, 5595.8, -5700.12, 294.15, 5594.8],
        [-5700.19, 294.15, 5595.8, -5696.25, 295.85, 5596.1, -5700.12, 294.15, 5594.8],
        [-5700.12, 294.15, 5594.8, -5696.25, 295.85, 5596.1, -5696.17, 295.85, 5595.11],
        [-5696.17, 295.85, 5595.11, -5696.25, 295.85, 5596.1, -5692.26, 294.15, 5595.41],
        [-5696.25, 295.85, 5596.1, -5693.28, 294.15, 5608.75, -5692.26, 294.15, 5595.41]
      ]
    }],
    steps: [
      [-5699.56, 293.03, 5608.27, -5695.01, 292.92, 5608.62, -5697.2, 295.85, 5608.45],
      [-5697.2, 295.85, 5608.45, -5695.01, 292.92, 5608.62, -5695.01, 294.9, 5608.62],
      [-5699.56, 293.03, 5608.27, -5697.2, 295.85, 5608.45, -5699.56, 294.83, 5608.27]
    ],
    outline: [[-5702.18, 5599.56], [-5701.88, 5595.67], [-5693.33, 5596.33], [-5694.2, 5607.68], [-5694.99, 5607.62], [-5695.07, 5611.65], [-5699.62, 5611.57], [-5699.54, 5607.26], [-5700.07, 5607.22], [-5699.49, 5599.76]],
    doors: [
      { on: [[-5693.33, 5596.33], [-5701.88, 5595.67]], s: 4.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5695.94, 5603.85, 296.75]]
  },
  {
    // An alp hut of 1943 at Bärentalerstrasse 19 (one storey) under a saddle roof (batch 1 of 11/1713/959, 106 m²) with a
    // lower part on its east (batch 9). A web search for the Bärentaler Alp found photographs of alp huts of weathered
    // logs under grey slab roofs on a meadow (one of them perhaps this alp, not sure: no hut can be matched to a
    // footprint); the logs on a rubble foot are guessed.
    id: 'w326841240', name: 'the Alphütte at Bärentalerstrasse 19',
    exclude: [{ x: -5695.6, z: 5580.8, r: 3 }, { x: -5695.3, z: 5573.3, r: 3 }],
    floor: 294.7, storey: 3.22, base: 293.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 301.14, colour: C.greyLogs },
    parts: [
      { ring: [[-5699.55, 5577.7], [-5700.21, 5577.68], [-5700.4, 5583.75], [-5691.02, 5584.04], [-5690.84, 5577.97], [-5691.47, 5577.95], [-5691.55, 5580.06], [-5699.62, 5579.79]], roof: 0 },
      { ring: [[-5691.11, 5566.96], [-5691.55, 5580.06], [-5699.62, 5579.79], [-5699.18, 5566.69]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5699.55, 302.49, 5577.7, -5700.21, 302.49, 5577.68, -5699.62, 302.16, 5579.79],
        [-5691.47, 302.49, 5577.95, -5691.55, 302.16, 5580.06, -5690.84, 302.49, 5577.97],
        [-5690.84, 302.49, 5577.97, -5691.55, 302.16, 5580.06, -5691.02, 301.54, 5584.04],
        [-5691.55, 302.16, 5580.06, -5691.9, 302.16, 5580.05, -5691.02, 301.54, 5584.04],
        [-5691.02, 301.54, 5584.04, -5691.9, 302.16, 5580.05, -5700.4, 301.54, 5583.75],
        [-5691.9, 302.16, 5580.05, -5699.27, 302.16, 5579.81, -5700.4, 301.54, 5583.75],
        [-5699.27, 302.16, 5579.81, -5699.62, 302.16, 5579.79, -5700.4, 301.54, 5583.75],
        [-5699.62, 302.16, 5579.79, -5700.21, 302.49, 5577.68, -5700.4, 301.54, 5583.75]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-5694.99, 306.36, 5566.08, -5695.01, 306.36, 5566.83, -5690.33, 304.42, 5566.24],
        [-5695.01, 306.36, 5566.83, -5695.45, 306.36, 5579.93, -5690.33, 304.42, 5566.24],
        [-5690.33, 304.42, 5566.24, -5695.45, 306.36, 5579.93, -5690.82, 304.42, 5580.84],
        [-5690.82, 304.42, 5580.84, -5695.45, 306.36, 5579.93, -5695.48, 306.36, 5580.68],
        [-5695.48, 306.36, 5580.68, -5695.45, 306.36, 5579.93, -5700.39, 304.42, 5580.52],
        [-5700.39, 304.42, 5580.52, -5695.45, 306.36, 5579.93, -5699.9, 304.42, 5565.92],
        [-5695.45, 306.36, 5579.93, -5695.01, 306.36, 5566.83, -5699.9, 304.42, 5565.92],
        [-5695.01, 306.36, 5566.83, -5694.99, 306.36, 5566.08, -5699.9, 304.42, 5565.92]
      ]
    }],
    outline: [[-5699.18, 5566.69], [-5699.55, 5577.7], [-5700.21, 5577.68], [-5700.4, 5583.75], [-5691.02, 5584.04], [-5690.84, 5577.97], [-5691.47, 5577.95], [-5691.11, 5566.96]],
    doors: [
      { on: [[-5700.4, 5583.75], [-5691.02, 5584.04]], s: 4.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5696.96, 5578.68, 303.39]]
  },
  {
    // An alp building (Alpgebäude in the register: the alp's stable) at Bärentalerstrasse 20 under a saddle roof (batch 0
    // of 11/1713/959, 76 m²). A web search for the Bärentaler Alp found photographs of alp huts of weathered logs under
    // grey slab roofs on a meadow (one of them perhaps this alp, not sure: no hut can be matched to a footprint);
    // weathered grey boards over a rubble foot, a stable door are guessed.
    id: 'w326841236', name: 'the alp building at Bärentalerstrasse 20',
    exclude: [{ x: -5685, z: 5602.1, r: 3 }],
    floor: 286.55, storey: 2.78, base: 285.5, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 289.33, colour: C.greyLogs },
    winUpTo: 289.33,
    parts: [
      { ring: [[-5688.11, 5594.81], [-5682.31, 5594.64], [-5681.99, 5605.61], [-5684.25, 5605.68], [-5684.02, 5609.3], [-5687.36, 5609.51], [-5687.6, 5605.77], [-5687.79, 5605.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5687.58, 293.39, 5606.1, -5688.58, 293.39, 5606.16, -5687.54, 293.21, 5606.77],
        [-5688.58, 293.39, 5606.16, -5688.3, 292.19, 5610.58, -5687.54, 293.21, 5606.77],
        [-5687.54, 293.21, 5606.77, -5688.3, 292.19, 5610.58, -5684.19, 293.18, 5606.67],
        [-5688.3, 292.19, 5610.58, -5682.96, 292.19, 5610.24, -5684.19, 293.18, 5606.67],
        [-5684.24, 293.39, 5605.89, -5684.19, 293.18, 5606.67, -5683.24, 293.39, 5605.83],
        [-5684.19, 293.18, 5606.67, -5682.96, 292.19, 5610.24, -5683.24, 293.39, 5605.83],
        [-5680.96, 294.49, 5606.58, -5685.01, 296.36, 5594.72, -5684.19, 296.12, 5606.67],
        [-5684.19, 296.12, 5606.67, -5685.01, 296.36, 5594.72, -5684.66, 296.36, 5606.69],
        [-5684.66, 296.36, 5606.69, -5685.01, 296.36, 5594.72, -5687.54, 295.05, 5606.77],
        [-5688.76, 294.49, 5606.81, -5687.54, 295.05, 5606.77, -5689.14, 294.49, 5593.84],
        [-5687.54, 295.05, 5606.77, -5685.01, 296.36, 5594.72, -5689.14, 294.49, 5593.84],
        [-5689.14, 294.49, 5593.84, -5685.01, 296.36, 5594.72, -5685.04, 296.36, 5593.72],
        [-5685.04, 296.36, 5593.72, -5685.01, 296.36, 5594.72, -5681.34, 294.49, 5593.61],
        [-5685.01, 296.36, 5594.72, -5680.96, 294.49, 5606.58, -5681.34, 294.49, 5593.61]
      ]
    }],
    steps: [
      [-5684.19, 296.12, 5606.67, -5684.66, 296.36, 5606.69, -5684.19, 293.18, 5606.67],
      [-5684.66, 296.36, 5606.69, -5687.54, 295.05, 5606.77, -5684.19, 293.18, 5606.67]
    ],
    outline: [[-5688.11, 5594.81], [-5682.31, 5594.64], [-5681.99, 5605.61], [-5684.25, 5605.68], [-5684.02, 5609.3], [-5687.36, 5609.51], [-5687.6, 5605.77], [-5687.79, 5605.78]],
    doors: [
      { on: [[-5682.31, 5594.64], [-5688.11, 5594.81]], s: 2.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-5681.99, 5605.61], [-5682.31, 5594.64]], s: 5.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hunting lodge (Jagdhütte, two storeys in the register) at Bärentalerstrasse 21 under a saddle roof (batch 5 of
    // 11/1713/959, 103 m²). A web search for the Bärentaler Alp found photographs of alp huts of weathered logs under grey
    // slab roofs on a meadow (one of them perhaps this alp, not sure: no hut can be matched to a footprint); the logs on a
    // rubble foot, small shuttered windows are guessed.
    id: 'w326841241', name: 'the Jagdhütte at Bärentalerstrasse 21',
    exclude: [{ x: -5684.1, z: 5577.2, r: 3 }],
    floor: 294.5, storey: 3.3, base: 293.1, colour: C.stone, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 297.8, colour: C.greyLogs },
    parts: [
      { ring: [[-5687.79, 5568.82], [-5681.51, 5568.86], [-5680.81, 5582.07], [-5680.57, 5582.07], [-5680.58, 5585.59], [-5686.2, 5585.56], [-5686.18, 5581.83], [-5687.11, 5581.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5686.18, 303.18, 5581.83, -5686.93, 303.19, 5581.79, -5686.18, 302.94, 5582.59],
        [-5686.93, 303.19, 5581.79, -5686.95, 301.74, 5586.31, -5686.18, 302.94, 5582.59],
        [-5686.18, 302.94, 5582.59, -5686.95, 301.74, 5586.31, -5680.57, 302.84, 5582.91],
        [-5686.95, 301.74, 5586.31, -5679.84, 301.74, 5586.34, -5680.57, 302.84, 5582.91],
        [-5679.84, 301.74, 5586.34, -5679.82, 303.35, 5581.32, -5680.57, 302.84, 5582.91],
        [-5680.57, 302.84, 5582.91, -5679.82, 303.35, 5581.32, -5680.57, 303.11, 5582.07],
        [-5680.81, 303.11, 5582.07, -5680.57, 303.11, 5582.07, -5680.85, 303.35, 5581.32],
        [-5680.57, 303.11, 5582.07, -5679.82, 303.35, 5581.32, -5680.85, 303.35, 5581.32],
        [-5684.3, 304.83, 5568.09, -5684.26, 304.83, 5568.84, -5680.79, 303.19, 5568.11],
        [-5680.01, 303.19, 5582.94, -5680.79, 303.19, 5568.11, -5680.57, 303.46, 5582.91],
        [-5680.79, 303.19, 5568.11, -5684.26, 304.83, 5568.84, -5680.57, 303.46, 5582.91],
        [-5680.57, 303.46, 5582.91, -5684.26, 304.83, 5568.84, -5683.52, 304.83, 5582.74],
        [-5683.52, 304.83, 5582.74, -5684.26, 304.83, 5568.84, -5686.18, 303.82, 5582.59],
        [-5686.18, 303.82, 5582.59, -5684.26, 304.83, 5568.84, -5687.82, 303.19, 5582.49],
        [-5687.82, 303.19, 5582.49, -5684.26, 304.83, 5568.84, -5688.58, 303.19, 5568.06],
        [-5684.26, 304.83, 5568.84, -5684.3, 304.83, 5568.09, -5688.58, 303.19, 5568.06]
      ]
    }],
    steps: [
      [-5680.57, 303.46, 5582.91, -5683.52, 304.83, 5582.74, -5680.57, 302.84, 5582.91],
      [-5680.57, 302.84, 5582.91, -5683.52, 304.83, 5582.74, -5686.18, 302.94, 5582.59],
      [-5683.52, 304.83, 5582.74, -5686.18, 303.82, 5582.59, -5686.18, 302.94, 5582.59]
    ],
    outline: [[-5687.79, 5568.82], [-5681.51, 5568.86], [-5680.81, 5582.07], [-5680.57, 5582.07], [-5680.58, 5585.59], [-5686.2, 5585.56], [-5686.18, 5581.83], [-5687.11, 5581.78]],
    doors: [
      { on: [[-5686.2, 5585.56], [-5680.58, 5585.59]], s: 2.81, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5684.93, 5573.27, 305.73]]
  },
  {
    // An alp hut of 1900 at Bärentalerstrasse 23 and 23.1 (one storey) under a saddle roof (batch 0 of 11/1714/959, 52
    // m²). A web search for the Bärentaler Alp found photographs of alp huts of weathered logs under grey slab roofs on a
    // meadow (one of them perhaps this alp, not sure: no hut can be matched to a footprint); the logs on a rubble foot are
    // guessed.
    id: 'w326841239', name: 'the alp hut at Bärentalerstrasse 23',
    exclude: [{ x: -5618.2, z: 5588.9, r: 3 }],
    floor: 290.4, storey: 3, base: 289.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 293.4, colour: C.greyLogs },
    parts: [
      { ring: [[-5617.29, 5592.71], [-5614.32, 5592.67], [-5614.39, 5585.98], [-5621.75, 5585.36], [-5622.08, 5592.23]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5618.29, 297.7, 5585.65, -5618.22, 297.7, 5592.61, -5617.4, 298.24, 5585.73],
        [-5617.4, 298.24, 5585.73, -5618.22, 297.7, 5592.61, -5617.33, 298.24, 5592.7],
        [-5617.33, 298.24, 5592.7, -5618.22, 297.7, 5592.61, -5618.21, 297.7, 5593.37],
        [-5618.21, 297.7, 5593.37, -5618.22, 297.7, 5592.61, -5622.87, 296.35, 5592.91],
        [-5618.22, 297.7, 5592.61, -5618.29, 297.7, 5585.65, -5622.87, 296.35, 5592.91],
        [-5622.87, 296.35, 5592.91, -5618.29, 297.7, 5585.65, -5622.47, 296.49, 5584.55],
        [-5622.47, 296.49, 5584.55, -5618.29, 297.7, 5585.65, -5618.3, 297.7, 5584.9],
        [-5618.3, 297.7, 5584.9, -5618.29, 297.7, 5585.65, -5617.41, 298.24, 5584.97],
        [-5618.29, 297.7, 5585.65, -5617.4, 298.24, 5585.73, -5617.41, 298.24, 5584.97],
        [-5617.41, 298.24, 5584.97, -5617.4, 298.24, 5585.73, -5613.65, 296.55, 5585.29],
        [-5617.4, 298.24, 5585.73, -5617.33, 298.24, 5592.7, -5613.65, 296.55, 5585.29],
        [-5613.65, 296.55, 5585.29, -5617.33, 298.24, 5592.7, -5613.56, 296.55, 5593.42],
        [-5613.56, 296.55, 5593.42, -5617.33, 298.24, 5592.7, -5617.32, 298.24, 5593.46],
        [-5617.33, 298.24, 5592.7, -5618.21, 297.7, 5593.37, -5617.32, 298.24, 5593.46]
      ]
    }],
    outline: [[-5617.29, 5592.71], [-5614.32, 5592.67], [-5614.39, 5585.98], [-5621.75, 5585.36], [-5622.08, 5592.23]],
    doors: [
      { on: [[-5622.08, 5592.23], [-5617.29, 5592.71]], s: 2.41, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5618.28, 5587.95, 299.14]]
  },
  {
    // An alp hut of 1922 at Bärentalerstrasse 22 (one storey over the slope) under a saddle roof (batch 1 of 11/1714/959,
    // 80 m²), the easternmost of the alp. A web search for the Bärentaler Alp found photographs of alp huts of weathered
    // logs under grey slab roofs on a meadow (one of them perhaps this alp, not sure: no hut can be matched to a
    // footprint); the logs on a rubble foot are guessed.
    id: 'w326841238', name: 'the alp hut at Bärentalerstrasse 22',
    exclude: [{ x: -5615.4, z: 5605.5, r: 3 }],
    floor: 281.66, storey: 2.89, base: 280.61, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 284.55, colour: C.greyLogs },
    parts: [
      { ring: [[-5620.07, 5601.36], [-5612.09, 5600.01], [-5610.86, 5607.26], [-5611.11, 5607.3], [-5610.7, 5609.72], [-5619.26, 5611.17], [-5619.55, 5609.45], [-5618.72, 5609.31]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-5610.87, 288.58, 5607.22, -5610.86, 288.57, 5607.26, -5610.38, 288.58, 5607.13],
        [-5618.72, 288.35, 5609.31, -5618.84, 288.58, 5608.57, -5619.46, 288.35, 5609.43],
        [-5618.84, 288.58, 5608.57, -5620.41, 288.58, 5608.83, -5619.46, 288.35, 5609.43],
        [-5619.46, 288.35, 5609.43, -5620.41, 288.58, 5608.83, -5619.45, 288.33, 5609.47],
        [-5620.41, 288.58, 5608.83, -5619.87, 287.57, 5612.04, -5619.45, 288.33, 5609.47],
        [-5619.87, 287.57, 5612.04, -5609.83, 287.57, 5610.34, -5619.45, 288.33, 5609.47],
        [-5619.45, 288.33, 5609.47, -5609.83, 287.57, 5610.34, -5610.98, 288.33, 5608.04],
        [-5609.83, 287.57, 5610.34, -5610.38, 288.58, 5607.13, -5610.98, 288.33, 5608.04],
        [-5610.38, 288.58, 5607.13, -5610.86, 288.57, 5607.26, -5610.98, 288.33, 5608.04],
        [-5610.86, 288.57, 5607.26, -5611.11, 288.57, 5607.3, -5610.98, 288.33, 5608.04],
        [-5620.93, 290.07, 5600.74, -5615.85, 292.26, 5600.64, -5615.97, 292.26, 5599.9],
        [-5615.97, 292.26, 5599.9, -5615.85, 292.26, 5600.64, -5611.48, 290.07, 5599.14],
        [-5610, 290.07, 5607.87, -5611.48, 290.07, 5599.14, -5610.98, 290.55, 5608.04],
        [-5611.48, 290.07, 5599.14, -5615.85, 292.26, 5600.64, -5610.98, 290.55, 5608.04],
        [-5610.98, 290.55, 5608.04, -5615.85, 292.26, 5600.64, -5614.49, 292.26, 5608.63],
        [-5614.49, 292.26, 5608.63, -5615.85, 292.26, 5600.64, -5618.71, 290.4, 5609.35],
        [-5615.85, 292.26, 5600.64, -5620.93, 290.07, 5600.74, -5618.71, 290.4, 5609.35],
        [-5619.45, 290.07, 5609.47, -5618.71, 290.4, 5609.35, -5619.46, 290.07, 5609.43],
        [-5618.71, 290.4, 5609.35, -5620.93, 290.07, 5600.74, -5619.46, 290.07, 5609.43]
      ]
    }],
    steps: [
      [-5610.98, 290.55, 5608.04, -5614.49, 292.26, 5608.63, -5610.98, 288.33, 5608.04],
      [-5614.49, 292.26, 5608.63, -5618.71, 290.4, 5609.35, -5610.98, 288.33, 5608.04]
    ],
    outline: [[-5620.07, 5601.36], [-5612.09, 5600.01], [-5610.86, 5607.26], [-5611.11, 5607.3], [-5610.7, 5609.72], [-5619.26, 5611.17], [-5619.55, 5609.45], [-5618.72, 5609.31]],
    doors: [
      { on: [[-5620.07, 5601.36], [-5618.72, 5609.31]], s: 4.03, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-5616.34, 5603.11, 293.16]]
  },
  {
    // A barn of 1900 at Bärentalerstrasse 1.1 under a saddle roof (batch 0 of 11/1722/957, 96 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot, a hay door are
    // guessed after the farms of the Bärentalerstrasse above Glaris.
    id: 'w326970895', name: 'the barn at Bärentalerstrasse 1.1',
    exclude: [{ x: -4230.5, z: 5780.2, r: 3 }],
    floor: 2.14, storey: 2.7, base: 1.09, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 4.84, colour: C.barn },
    winUpTo: 4.84,
    parts: [
      { ring: [[-4230.49, 5787.24], [-4223.69, 5779.09], [-4230.66, 5773.27], [-4237.46, 5781.42]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4227.4, 15.12, 5775.99, -4234.2, 15.12, 5784.14, -4230.36, 12.9, 5788.65],
        [-4230.36, 12.9, 5788.65, -4234.2, 15.12, 5784.14, -4234.84, 15.12, 5784.91],
        [-4234.84, 15.12, 5784.91, -4234.2, 15.12, 5784.14, -4238.87, 12.99, 5781.55],
        [-4238.87, 12.99, 5781.55, -4234.2, 15.12, 5784.14, -4230.79, 12.99, 5771.86],
        [-4234.2, 15.12, 5784.14, -4227.4, 15.12, 5775.99, -4230.79, 12.99, 5771.86],
        [-4230.79, 12.99, 5771.86, -4227.4, 15.12, 5775.99, -4226.76, 15.12, 5775.22],
        [-4226.76, 15.12, 5775.22, -4227.4, 15.12, 5775.99, -4222.28, 12.9, 5778.96],
        [-4227.4, 15.12, 5775.99, -4230.36, 12.9, 5788.65, -4222.28, 12.9, 5778.96]
      ]
    }],
    outline: [[-4230.49, 5787.24], [-4223.69, 5779.09], [-4230.66, 5773.27], [-4237.46, 5781.42]],
    doors: [
      { on: [[-4230.49, 5787.24], [-4223.69, 5779.09]], s: 5.31, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1850 at Bärentalerstrasse 6.6 under a saddle roof (batch 0 of 11/1722/956, 46 m²), one of a pair with
    // Bärentalerstrasse 6.5 beside it. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot are guessed.
    id: 'w326970893', name: 'the barn at Bärentalerstrasse 6.6',
    exclude: [{ x: -4211, z: 5852.5, r: 3 }],
    floor: -19.57, storey: 2.65, base: -20.62, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -16.92, colour: C.barn },
    winUpTo: -16.92,
    parts: [
      { ring: [[-4207.07, 5855.18], [-4208.44, 5848.49], [-4215.01, 5849.83], [-4213.64, 5856.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4207.85, -11.73, 5847.6, -4211.64, -10.33, 5849.14, -4206.18, -11.73, 5855.77],
        [-4211.64, -10.33, 5849.14, -4210.27, -10.33, 5855.83, -4206.18, -11.73, 5855.77],
        [-4206.18, -11.73, 5855.77, -4210.27, -10.33, 5855.83, -4210.12, -10.33, 5856.57],
        [-4210.12, -10.33, 5856.57, -4210.27, -10.33, 5855.83, -4214.22, -11.29, 5857.41],
        [-4214.22, -11.29, 5857.41, -4210.27, -10.33, 5855.83, -4215.89, -11.29, 5849.24],
        [-4210.27, -10.33, 5855.83, -4211.64, -10.33, 5849.14, -4215.89, -11.29, 5849.24],
        [-4215.89, -11.29, 5849.24, -4211.64, -10.33, 5849.14, -4211.79, -10.33, 5848.4],
        [-4211.64, -10.33, 5849.14, -4207.85, -11.73, 5847.6, -4211.79, -10.33, 5848.4]
      ]
    }],
    outline: [[-4207.07, 5855.18], [-4208.44, 5848.49], [-4215.01, 5849.83], [-4213.64, 5856.52]],
    doors: [
      { on: [[-4208.44, 5848.49], [-4215.01, 5849.83]], s: 3.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4207.07, 5855.18], [-4208.44, 5848.49]], s: 3.41, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1850 at Bärentalerstrasse 6.5 under a saddle roof (batch 1 of 11/1722/956, 54 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970894', name: 'the barn at Bärentalerstrasse 6.5',
    exclude: [{ x: -4201.8, z: 5853.4, r: 3 }],
    floor: -19.75, storey: 2.81, base: -20.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -16.94, colour: C.barn },
    winUpTo: -16.94,
    parts: [
      { ring: [[-4198.18, 5857.29], [-4199.26, 5848.71], [-4205.4, 5849.48], [-4204.32, 5858.06]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4201.31, -9.63, 5857.69, -4202.39, -9.63, 5849.1, -4206.24, -11.28, 5848.83],
        [-4206.24, -11.28, 5848.83, -4202.39, -9.63, 5849.1, -4202.48, -9.63, 5848.36],
        [-4202.48, -9.63, 5848.36, -4202.39, -9.63, 5849.1, -4198.61, -11.28, 5847.87],
        [-4202.39, -9.63, 5849.1, -4201.31, -9.63, 5857.69, -4198.61, -11.28, 5847.87],
        [-4198.61, -11.28, 5847.87, -4201.31, -9.63, 5857.69, -4197.35, -11.28, 5857.94],
        [-4197.35, -11.28, 5857.94, -4201.31, -9.63, 5857.69, -4201.22, -9.63, 5858.43],
        [-4201.22, -9.63, 5858.43, -4201.31, -9.63, 5857.69, -4204.98, -11.28, 5858.9],
        [-4201.31, -9.63, 5857.69, -4206.24, -11.28, 5848.83, -4204.98, -11.28, 5858.9]
      ]
    }],
    outline: [[-4198.18, 5857.29], [-4199.26, 5848.71], [-4205.4, 5849.48], [-4204.32, 5858.06]],
    doors: [
      { on: [[-4204.32, 5858.06], [-4198.18, 5857.29]], s: 3.09, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4205.4, 5849.48], [-4204.32, 5858.06]], s: 4.32, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1937 at Hitzenbodenstrasse 10.3 under two saddle roofs (batches 0 and 1 of 11/1722/961, 60 m²; batch 0
    // without an OpenStreetMap footprint of its own). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): dark boards over a rubble foot are guessed after the farms and houses of Hitzenboden.
    id: 'w326970889', name: 'the barn at Hitzenbodenstrasse 10.3',
    exclude: [{ x: -4198.3, z: 5353.4, r: 3 }, { x: -4201.3, z: 5350.6, r: 3 }],
    floor: 82.47, storey: 3.11, base: 81.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 85.58, colour: C.barn },
    winUpTo: 85.58,
    parts: [
      { ring: [[-4201.75, 5354.22], [-4198.21, 5356.56], [-4194.9, 5351.57], [-4197.32, 5349.97]], roof: 0 },
      { ring: [[-4205.67, 5351.71], [-4202.05, 5346.33], [-4196.97, 5349.44], [-4200.55, 5354.85]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4202.12, 90.98, 5353.88, -4202.44, 90.98, 5354.36, -4201.7, 90.82, 5354.14],
        [-4201.7, 90.82, 5354.14, -4202.44, 90.98, 5354.36, -4200.55, 90.39, 5354.85],
        [-4197.04, 90.39, 5349.55, -4197.32, 90.39, 5349.97, -4194.21, 89.32, 5351.42],
        [-4197.32, 90.39, 5349.97, -4198.87, 90.39, 5352.31, -4194.21, 89.32, 5351.42],
        [-4194.21, 89.32, 5351.42, -4198.87, 90.39, 5352.31, -4198.06, 89.32, 5357.25],
        [-4198.87, 90.39, 5352.31, -4200.55, 90.39, 5354.85, -4198.06, 89.32, 5357.25],
        [-4200.55, 90.39, 5354.85, -4202.44, 90.98, 5354.36, -4198.06, 89.32, 5357.25]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4198.15, 93.41, 5352.59, -4198.79, 93.41, 5352.2, -4200.32, 91.98, 5355.87],
        [-4198.79, 93.41, 5352.2, -4203.89, 93.41, 5349.07, -4200.32, 91.98, 5355.87],
        [-4200.32, 91.98, 5355.87, -4203.89, 93.41, 5349.07, -4206.73, 91.98, 5351.94],
        [-4206.73, 91.98, 5351.94, -4203.89, 93.41, 5349.07, -4204.53, 93.41, 5348.67],
        [-4204.53, 93.41, 5348.67, -4203.89, 93.41, 5349.07, -4202.27, 91.89, 5345.31],
        [-4203.89, 93.41, 5349.07, -4198.79, 93.41, 5352.2, -4202.27, 91.89, 5345.31],
        [-4202.27, 91.89, 5345.31, -4198.79, 93.41, 5352.2, -4195.92, 91.89, 5349.21],
        [-4198.79, 93.41, 5352.2, -4198.15, 93.41, 5352.59, -4195.92, 91.89, 5349.21]
      ]
    }],
    outline: [[-4197.32, 5349.97], [-4196.97, 5349.44], [-4202.05, 5346.33], [-4205.67, 5351.71], [-4201.68, 5354.16], [-4201.75, 5354.22], [-4198.21, 5356.56], [-4194.9, 5351.57]],
    doors: [
      { on: [[-4198.21, 5356.56], [-4194.9, 5351.57]], s: 2.99, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4202.05, 5346.33], [-4205.67, 5351.71]], s: 3.24, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // An alp hut of 1802 at Chummeralpstrasse 43 on the Chummeralp (one storey) under a saddle roof (batch 2 of
    // 11/1723/974, 73 m²) with two lower parts on its south (batches 1 and 0). No photograph shows it for sure (Mapillary
    // has no views here; the web search for its name found holiday flats and alps that cannot be matched to it): the
    // weathered logs on a rubble foot are guessed after the alp huts of the Bärentaler Alp (logs on a stone foot, grey
    // slab roofs).
    id: 'w326970934', name: 'the Alphütte at Chummeralpstrasse 43',
    exclude: [{ x: -4167.8, z: 3879.8, r: 3 }, { x: -4167.4, z: 3886.9, r: 3 }, { x: -4163.6, z: 3884.3, r: 3 }],
    floor: 392.81, storey: 3.05, base: 391.76, colour: C.stone, shutters: SHUTTERS.none, bay: 1, plinth: 0.35,
    timber: { from: 398.91, colour: C.greyLogs },
    parts: [
      { ring: [[-4174.14, 3881.82], [-4171.13, 3879.7], [-4172.27, 3877.81], [-4166.35, 3874.25], [-4164.37, 3877.54], [-4163.88, 3877.18], [-4161.39, 3880.71], [-4167.89, 3885.3], [-4169.8, 3882.59], [-4172.33, 3884.38]], roof: 0 },
      { ring: [[-4165.65, 3888.02], [-4167.77, 3889.52], [-4170.76, 3885.28], [-4168.85, 3883.93]], roof: 1 },
      { ring: [[-4167.68, 3885.15], [-4165.51, 3888.22], [-4159.43, 3883.93], [-4161.6, 3880.85]], roof: 2 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4166.81, 403.37, 3884.84, -4166.95, 403.37, 3884.64, -4167.95, 403.02, 3885.65],
        [-4167.95, 403.02, 3885.65, -4166.95, 403.37, 3884.64, -4169.86, 403.02, 3882.94],
        [-4171.13, 403.23, 3879.7, -4171.26, 403.23, 3879.48, -4171.34, 403.17, 3879.84],
        [-4171.26, 403.23, 3879.48, -4174.48, 402.26, 3881.75, -4171.34, 403.17, 3879.84],
        [-4171.34, 403.17, 3879.84, -4174.48, 402.26, 3881.75, -4170.06, 403.12, 3881.97],
        [-4174.48, 402.26, 3881.75, -4172.39, 402.26, 3884.73, -4170.06, 403.12, 3881.97],
        [-4172.39, 402.26, 3884.73, -4169.86, 403.02, 3882.94, -4170.06, 403.12, 3881.97],
        [-4170.06, 403.12, 3881.97, -4169.86, 403.02, 3882.94, -4169.2, 403.37, 3881.45],
        [-4169.86, 403.02, 3882.94, -4166.95, 403.37, 3884.64, -4169.2, 403.37, 3881.45],
        [-4169.2, 403.37, 3881.45, -4166.95, 403.37, 3884.64, -4166.83, 404.47, 3880.03],
        [-4166.95, 403.37, 3884.64, -4164.7, 404.47, 3883.04, -4166.83, 404.47, 3880.03],
        [-4166.83, 404.47, 3880.03, -4164.7, 404.47, 3883.04, -4163.71, 402.73, 3878.15],
        [-4164.37, 402.82, 3877.54, -4164.17, 402.7, 3877.39, -4164.46, 402.81, 3877.37],
        [-4164.5, 402.8, 3877.32, -4164.17, 402.7, 3877.39, -4163.82, 402.41, 3876.84],
        [-4164.17, 402.7, 3877.39, -4163.71, 402.73, 3878.15, -4163.82, 402.41, 3876.84],
        [-4163.82, 402.41, 3876.84, -4163.71, 402.73, 3878.15, -4161.69, 402.41, 3879.86],
        [-4163.71, 402.73, 3878.15, -4164.7, 404.47, 3883.04, -4161.69, 402.41, 3879.86],
        [-4161.69, 402.41, 3879.86, -4164.7, 404.47, 3883.04, -4161.04, 402.41, 3880.77],
        [-4161.04, 402.41, 3880.77, -4164.7, 404.47, 3883.04, -4164.55, 404.47, 3883.25],
        [-4164.7, 404.47, 3883.04, -4166.95, 403.37, 3884.64, -4164.55, 404.47, 3883.25],
        [-4166.95, 403.37, 3884.64, -4166.81, 403.37, 3884.84, -4164.55, 404.47, 3883.25],
        [-4171.34, 404.03, 3879.84, -4169.18, 405.58, 3875.95, -4172.61, 404.03, 3877.72],
        [-4172.61, 404.03, 3877.72, -4169.18, 405.58, 3875.95, -4169.31, 405.58, 3875.74],
        [-4169.31, 405.58, 3875.74, -4169.18, 405.58, 3875.95, -4166.26, 403.92, 3873.9],
        [-4166.26, 403.92, 3873.9, -4169.18, 405.58, 3875.95, -4164.17, 403.92, 3877.39],
        [-4163.71, 403.92, 3878.15, -4164.17, 403.92, 3877.39, -4166.76, 405.58, 3879.98],
        [-4164.17, 403.92, 3877.39, -4169.18, 405.58, 3875.95, -4166.76, 405.58, 3879.98],
        [-4169.18, 405.58, 3875.95, -4171.34, 404.03, 3879.84, -4166.76, 405.58, 3879.98],
        [-4166.76, 405.58, 3879.98, -4171.34, 404.03, 3879.84, -4170.06, 404.03, 3881.97]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4169.28, 400.19, 3883.32, -4171.81, 399.45, 3885.1, -4168.85, 400.19, 3883.93],
        [-4168.85, 400.19, 3883.93, -4171.81, 399.45, 3885.1, -4167.89, 400.19, 3885.3],
        [-4167.68, 400.25, 3885.15, -4167.89, 400.19, 3885.3, -4165.65, 400.25, 3888.02],
        [-4163.42, 400.86, 3886.74, -4165.51, 400.25, 3888.22, -4163.13, 400.86, 3887.16],
        [-4163.13, 400.86, 3887.16, -4165.51, 400.25, 3888.22, -4167.95, 399.45, 3890.57],
        [-4165.51, 400.25, 3888.22, -4165.65, 400.25, 3888.02, -4167.95, 399.45, 3890.57],
        [-4165.65, 400.25, 3888.02, -4167.89, 400.19, 3885.3, -4167.95, 399.45, 3890.57],
        [-4167.89, 400.19, 3885.3, -4171.81, 399.45, 3885.1, -4167.95, 399.45, 3890.57]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-4167.68, 401.56, 3885.15, -4164.78, 401.85, 3887.71, -4166.95, 401.85, 3884.64],
        [-4164.78, 401.85, 3887.71, -4162.53, 403.1, 3886.12, -4166.95, 401.85, 3884.64],
        [-4166.95, 401.85, 3884.64, -4162.53, 403.1, 3886.12, -4164.7, 403.1, 3883.04],
        [-4164.7, 403.1, 3883.04, -4162.53, 403.1, 3886.12, -4161.6, 401.3, 3880.85],
        [-4161.89, 401.19, 3880, -4161.39, 401.19, 3880.71, -4161.69, 401.07, 3879.86],
        [-4161.69, 401.07, 3879.86, -4161.39, 401.19, 3880.71, -4161.04, 401.07, 3880.77],
        [-4161.39, 401.19, 3880.71, -4161.6, 401.3, 3880.85, -4161.04, 401.07, 3880.77],
        [-4161.04, 401.07, 3880.77, -4161.6, 401.3, 3880.85, -4158.73, 401.07, 3884.05],
        [-4161.6, 401.3, 3880.85, -4162.53, 403.1, 3886.12, -4158.73, 401.07, 3884.05],
        [-4158.73, 401.07, 3884.05, -4162.53, 403.1, 3886.12, -4162.24, 403.1, 3886.52],
        [-4162.53, 403.1, 3886.12, -4164.78, 401.85, 3887.71, -4162.24, 403.1, 3886.52],
        [-4162.24, 403.1, 3886.52, -4164.78, 401.85, 3887.71, -4164.5, 401.85, 3888.11],
        [-4164.5, 401.85, 3888.11, -4164.78, 401.85, 3887.71, -4165.63, 401.4, 3888.92],
        [-4168.39, 401.48, 3884.59, -4168.59, 401.4, 3884.73, -4167.89, 401.48, 3885.3],
        [-4168.59, 401.4, 3884.73, -4165.63, 401.4, 3888.92, -4167.89, 401.48, 3885.3],
        [-4165.63, 401.4, 3888.92, -4164.78, 401.85, 3887.71, -4167.89, 401.48, 3885.3],
        [-4164.78, 401.85, 3887.71, -4167.68, 401.56, 3885.15, -4167.89, 401.48, 3885.3]
      ]
    }],
    steps: [
      [-4171.34, 403.17, 3879.84, -4170.06, 403.12, 3881.97, -4170.06, 404.03, 3881.97],
      [-4170.06, 403.12, 3881.97, -4169.2, 403.37, 3881.45, -4170.06, 404.03, 3881.97],
      [-4170.06, 404.03, 3881.97, -4169.2, 403.37, 3881.45, -4166.76, 405.58, 3879.98],
      [-4169.2, 403.37, 3881.45, -4166.83, 404.47, 3880.03, -4166.76, 405.58, 3879.98],
      [-4166.76, 405.58, 3879.98, -4166.83, 404.47, 3880.03, -4163.71, 403.92, 3878.15],
      [-4166.83, 404.47, 3880.03, -4163.71, 402.73, 3878.15, -4163.71, 403.92, 3878.15],
      [-4163.71, 403.92, 3878.15, -4163.71, 402.73, 3878.15, -4164.17, 403.92, 3877.39],
      [-4163.71, 402.73, 3878.15, -4164.17, 402.7, 3877.39, -4164.17, 403.92, 3877.39],
      [-4171.34, 403.17, 3879.84, -4170.06, 404.03, 3881.97, -4171.34, 404.03, 3879.84]
    ],
    outline: [[-4172.33, 3884.38], [-4169.8, 3882.59], [-4168.85, 3883.93], [-4170.76, 3885.28], [-4167.77, 3889.52], [-4165.65, 3888.02], [-4165.51, 3888.22], [-4159.43, 3883.93], [-4161.6, 3880.86], [-4161.39, 3880.71], [-4163.88, 3877.18], [-4164.37, 3877.54], [-4166.35, 3874.25], [-4172.27, 3877.81], [-4171.13, 3879.7], [-4174.14, 3881.82]],
    doors: [
      { on: [[-4172.33, 3884.38], [-4169.8, 3882.59]], s: 1.55, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4169.19, 3877.69, 406.48]]
  },
  {
    // A stable of 1990 at Hitzenbodenstrasse 12.1 under a saddle roof (batch 0 of 11/1723/959, 78 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards are
    // guessed.
    id: 'w326970878', name: 'the stable at Hitzenbodenstrasse 12.1',
    exclude: [{ x: -4116.2, z: 5504.7, r: 3 }],
    floor: 38.12, storey: 3.3, base: 37.07, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 41.42, colour: C.larch },
    winUpTo: 41.42,
    parts: [
      { ring: [[-4113.71, 5498.85], [-4121.02, 5500.49], [-4118.74, 5510.67], [-4111.44, 5509.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4117.47, 50.15, 5499.69, -4115.19, 50.15, 5509.88, -4110.54, 48.09, 5509.61],
        [-4110.54, 48.09, 5509.61, -4115.19, 50.15, 5509.88, -4115.03, 50.15, 5510.61],
        [-4115.03, 50.15, 5510.61, -4115.19, 50.15, 5509.88, -4119.31, 48.09, 5511.57],
        [-4115.19, 50.15, 5509.88, -4117.47, 50.15, 5499.69, -4119.31, 48.09, 5511.57],
        [-4119.31, 48.09, 5511.57, -4117.47, 50.15, 5499.69, -4121.91, 48.09, 5499.92],
        [-4121.91, 48.09, 5499.92, -4117.47, 50.15, 5499.69, -4117.63, 50.15, 5498.96],
        [-4117.63, 50.15, 5498.96, -4117.47, 50.15, 5499.69, -4113.14, 48.09, 5497.96],
        [-4117.47, 50.15, 5499.69, -4110.54, 48.09, 5509.61, -4113.14, 48.09, 5497.96]
      ]
    }],
    outline: [[-4113.71, 5498.85], [-4121.02, 5500.49], [-4118.74, 5510.67], [-4111.44, 5509.04]],
    doors: [
      { on: [[-4118.74, 5510.67], [-4111.44, 5509.04]], s: 3.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4111.44, 5509.04], [-4113.71, 5498.85]], s: 5.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1975 at Hitzenbodenstrasse 8 (two storeys) under a saddle roof (batch 2 of 11/1723/960, 93 m²) and its
    // flat-roofed garage on the south-east (batch 1, without an OpenStreetMap footprint of its own). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): cream render under a top storey of larch
    // boards, brown shutters and timber balconies to the valley are guessed after the farms and houses of Hitzenboden; the
    // garage of white render with a grey door.
    id: 'w326970888', name: 'the house at Hitzenbodenstrasse 8',
    exclude: [{ x: -4076.3, z: 5392.2, r: 3 }, { x: -4069.6, z: 5396.4, r: 3 }],
    floor: 45.72, storey: 3.3, base: 44.67, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: 52.32, colour: C.larch },
    parts: [
      { ring: [[-4081.15, 5385.8], [-4084.08, 5391], [-4077.55, 5394.67], [-4077.95, 5395.37], [-4072.2, 5398.61], [-4068.59, 5392.19], [-4074.26, 5389], [-4074.55, 5389.52]], roof: 0 },
      { ring: [[-4073.07, 5398.12], [-4073.1, 5398.17], [-4069.51, 5400.19], [-4066.1, 5394.13], [-4068.82, 5392.6], [-4072.2, 5398.61]], top: 51.22, colour: C.white }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4083.28, 57.51, 5388.05, -4082.63, 57.51, 5388.42, -4081.44, 56.27, 5384.78],
        [-4081.44, 56.27, 5384.78, -4082.63, 57.51, 5388.42, -4074.84, 56.27, 5388.5],
        [-4082.63, 57.51, 5388.42, -4070.35, 57.51, 5395.33, -4074.84, 56.27, 5388.5],
        [-4074.54, 56.07, 5387.98, -4074.84, 56.27, 5388.5, -4067.56, 56.07, 5391.91],
        [-4074.84, 56.27, 5388.5, -4070.35, 57.51, 5395.33, -4067.56, 56.07, 5391.91],
        [-4067.56, 56.07, 5391.91, -4070.35, 57.51, 5395.33, -4069.7, 57.51, 5395.7],
        [-4069.7, 57.51, 5395.7, -4070.35, 57.51, 5395.33, -4071.91, 55.74, 5399.63],
        [-4078.97, 55.74, 5395.66, -4071.91, 55.74, 5399.63, -4078.57, 56.05, 5394.96],
        [-4071.91, 55.74, 5399.63, -4070.35, 57.51, 5395.33, -4078.57, 56.05, 5394.96],
        [-4070.35, 57.51, 5395.33, -4082.63, 57.51, 5388.42, -4078.57, 56.05, 5394.96],
        [-4078.57, 56.05, 5394.96, -4082.63, 57.51, 5388.42, -4085.1, 56.05, 5391.28],
        [-4082.63, 57.51, 5388.42, -4083.28, 57.51, 5388.05, -4085.1, 56.05, 5391.28]
      ]
    }],
    outline: [[-4081.15, 5385.8], [-4084.08, 5391], [-4077.55, 5394.67], [-4077.95, 5395.37], [-4073.07, 5398.12], [-4073.1, 5398.17], [-4069.51, 5400.19], [-4066.1, 5394.13], [-4068.82, 5392.6], [-4068.59, 5392.19], [-4074.26, 5389], [-4074.55, 5389.52]],
    doors: [
      { on: [[-4084.08, 5391], [-4077.55, 5394.67]], s: 3.75, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-4073.1, 5398.17], [-4069.51, 5400.19]], s: 2.06, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-4078.97, 5391.51, 58.41]]
  },
  {
    // A barn of 1850 at Bärentalerstrasse 8.1 under a saddle roof (batch 0 of 11/1723/958, 101 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970874', name: 'the barn at Bärentalerstrasse 8.1',
    exclude: [{ x: -4078.5, z: 5659.8, r: 3 }],
    floor: 14.12, storey: 2.97, base: 13.07, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 17.09, colour: C.barn },
    winUpTo: 17.09,
    parts: [
      { ring: [[-4077.72, 5666.95], [-4071.57, 5658.2], [-4079.27, 5652.77], [-4085.43, 5661.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4082.06, 24.97, 5664.81, -4081.63, 24.97, 5664.2, -4086.47, 23.16, 5661.7],
        [-4086.47, 23.16, 5661.7, -4081.63, 24.97, 5664.2, -4079.45, 23.16, 5651.73],
        [-4081.63, 24.97, 5664.2, -4075.47, 24.97, 5655.45, -4079.45, 23.16, 5651.73],
        [-4079.45, 23.16, 5651.73, -4075.47, 24.97, 5655.45, -4075.04, 24.97, 5654.84],
        [-4075.04, 24.97, 5654.84, -4075.47, 24.97, 5655.45, -4070.52, 23.13, 5658.02],
        [-4075.47, 24.97, 5655.45, -4081.63, 24.97, 5664.2, -4070.52, 23.13, 5658.02],
        [-4070.52, 23.13, 5658.02, -4081.63, 24.97, 5664.2, -4077.54, 23.13, 5667.99],
        [-4081.63, 24.97, 5664.2, -4082.06, 24.97, 5664.81, -4077.54, 23.13, 5667.99]
      ]
    }],
    outline: [[-4077.72, 5666.95], [-4071.57, 5658.2], [-4079.27, 5652.77], [-4085.43, 5661.52]],
    doors: [
      { on: [[-4079.27, 5652.77], [-4085.43, 5661.52]], s: 5.35, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed (Remise) of 2020 at Bärentalerstrasse 6.2 that the survey has as a flat block (to −41.0; batch 0 of
    // 11/1723/955, 145 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): a
    // concrete foot under fresh larch boards and wide doors are guessed.
    id: 'w1531331631', name: 'the shed at Bärentalerstrasse 6.2',
    exclude: [{ x: -4076.3, z: 5949.4, r: 3 }],
    floor: -47.67, storey: 3.17, base: -48.72, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -44.5, colour: C.freshLarch },
    winUpTo: -44.5,
    parts: [
      { ring: [[-4066.52, 5948.05], [-4081.88, 5957.67], [-4086.14, 5950.88], [-4070.78, 5941.26]], top: -41.03 }
    ],
    roofs: [],
    outline: [[-4066.52, 5948.05], [-4081.88, 5957.67], [-4086.14, 5950.88], [-4070.78, 5941.26]],
    doors: [
      { on: [[-4086.14, 5950.88], [-4081.88, 5957.67]], s: 4.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4081.88, 5957.67], [-4066.52, 5948.05]], s: 9.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1850 at Bärentalerstrasse 6.4 under a saddle roof (batch 1 of 11/1723/956, 40 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970872', name: 'the barn at Bärentalerstrasse 6.4',
    exclude: [{ x: -4040.6, z: 5853.6, r: 3 }],
    floor: -23.43, storey: 2.67, base: -24.48, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -20.76, colour: C.barn },
    winUpTo: -20.76,
    parts: [
      { ring: [[-4036.22, 5854.23], [-4040.1, 5849.2], [-4045.1, 5853.06], [-4041.23, 5858.09]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4043.02, -13.86, 5850.2, -4042.41, -13.86, 5850.99, -4039.91, -15.34, 5847.8],
        [-4039.91, -15.34, 5847.8, -4042.41, -13.86, 5850.99, -4034.82, -15.34, 5854.41],
        [-4042.41, -13.86, 5850.99, -4038.54, -13.86, 5856.02, -4034.82, -15.34, 5854.41],
        [-4034.82, -15.34, 5854.41, -4038.54, -13.86, 5856.02, -4037.93, -13.86, 5856.81],
        [-4037.93, -13.86, 5856.81, -4038.54, -13.86, 5856.02, -4041.41, -15.41, 5859.49],
        [-4041.41, -15.41, 5859.49, -4038.54, -13.86, 5856.02, -4046.5, -15.41, 5852.88],
        [-4038.54, -13.86, 5856.02, -4042.41, -13.86, 5850.99, -4046.5, -15.41, 5852.88],
        [-4042.41, -13.86, 5850.99, -4043.02, -13.86, 5850.2, -4046.5, -15.41, 5852.88]
      ]
    }],
    outline: [[-4036.22, 5854.23], [-4040.1, 5849.2], [-4045.1, 5853.06], [-4041.23, 5858.09]],
    doors: [
      { on: [[-4040.1, 5849.2], [-4045.1, 5853.06]], s: 3.16, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4036.22, 5854.23], [-4040.1, 5849.2]], s: 3.18, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A big stable without an address in the register (so no dwelling) under one wide saddle roof (ridge −35.0; batch 1 of
    // 11/1723/955, 323 m²), its valley end standing high over the slope. No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): a concrete foot under dark boards, hay and stable doors are guessed.
    id: 'w221131321', name: 'the big stable below the Bärentalerstrasse',
    exclude: [{ x: -4045.6, z: 5965.4, r: 3 }],
    floor: -53.02, storey: 3.13, base: -54.07, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -49.89, colour: C.barn },
    winUpTo: -49.89,
    parts: [
      { ring: [[-4031.91, 5968.89], [-4034.68, 5956.44], [-4059.41, 5961.93], [-4056.65, 5974.39]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4034.3, -36.98, 5955.84, -4033.27, -34.99, 5962.78, -4032.78, -34.99, 5962.67],
        [-4032.78, -34.99, 5962.67, -4033.27, -34.99, 5962.78, -4031.32, -37.15, 5969.27],
        [-4033.27, -34.99, 5962.78, -4058, -34.99, 5968.28, -4031.32, -37.15, 5969.27],
        [-4031.32, -37.15, 5969.27, -4058, -34.99, 5968.28, -4057.03, -37.15, 5974.98],
        [-4057.03, -37.15, 5974.98, -4058, -34.99, 5968.28, -4058.49, -34.99, 5968.39],
        [-4058.49, -34.99, 5968.39, -4058, -34.99, 5968.28, -4060.01, -36.98, 5961.56],
        [-4058, -34.99, 5968.28, -4033.27, -34.99, 5962.78, -4060.01, -36.98, 5961.56],
        [-4033.27, -34.99, 5962.78, -4034.3, -36.98, 5955.84, -4060.01, -36.98, 5961.56]
      ]
    }],
    outline: [[-4031.91, 5968.89], [-4034.68, 5956.44], [-4059.41, 5961.93], [-4056.65, 5974.39]],
    doors: [
      { on: [[-4056.65, 5974.39], [-4031.91, 5968.89]], s: 12.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1940 at Hitzenbodenstrasse 10.1 (the register names Hitzenbodenstrasse 5.3 too) under a saddle roof (batch
    // 1 of 11/1723/959, 128 m², which holds OpenStreetMap's small w1531331637, in no list). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970881', name: 'the barn at Hitzenbodenstrasse 10.1',
    exclude: [{ x: -4039.2, z: 5461.3, r: 3 }],
    floor: 29.75, storey: 2.65, base: 28.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531331637'],
    timber: { from: 32.4, colour: C.barn },
    winUpTo: 32.4,
    parts: [
      { ring: [[-4036.26, 5454.04], [-4042.74, 5459.6], [-4044.45, 5457.61], [-4048.08, 5460.73], [-4042.53, 5467.2], [-4041.27, 5466.12], [-4039.21, 5468.53], [-4030.35, 5460.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4036.15, 38.85, 5452.63, -4034.14, 40.49, 5456.52, -4033.38, 40.49, 5455.87],
        [-4033.38, 40.49, 5455.87, -4034.14, 40.49, 5456.52, -4028.94, 37.62, 5461.05],
        [-4039.32, 37.62, 5469.94, -4028.94, 37.62, 5461.05, -4041.38, 38.95, 5467.53],
        [-4028.94, 37.62, 5461.05, -4034.14, 40.49, 5456.52, -4041.38, 38.95, 5467.53],
        [-4034.14, 40.49, 5456.52, -4044.26, 40.49, 5465.19, -4041.38, 38.95, 5467.53],
        [-4041.38, 38.95, 5467.53, -4044.26, 40.49, 5465.19, -4042.64, 38.95, 5468.61],
        [-4042.64, 38.95, 5468.61, -4044.26, 40.49, 5465.19, -4045.02, 40.49, 5465.84],
        [-4045.02, 40.49, 5465.84, -4044.26, 40.49, 5465.19, -4049.49, 37.84, 5460.62],
        [-4044.34, 37.84, 5456.2, -4049.49, 37.84, 5460.62, -4042.63, 38.85, 5458.19],
        [-4049.49, 37.84, 5460.62, -4044.26, 40.49, 5465.19, -4042.63, 38.85, 5458.19],
        [-4044.26, 40.49, 5465.19, -4034.14, 40.49, 5456.52, -4042.63, 38.85, 5458.19],
        [-4034.14, 40.49, 5456.52, -4036.15, 38.85, 5452.63, -4042.63, 38.85, 5458.19]
      ]
    }],
    outline: [[-4036.26, 5454.04], [-4042.74, 5459.6], [-4044.45, 5457.61], [-4048.08, 5460.73], [-4042.53, 5467.2], [-4041.27, 5466.12], [-4039.21, 5468.53], [-4030.35, 5460.94]],
    doors: [
      { on: [[-4039.21, 5468.53], [-4030.35, 5460.94]], s: 5.83, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Bärentalerstrasse 6.3 under a saddle roof (batch 0 of 11/1723/956, 66 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970873', name: 'the barn at Bärentalerstrasse 6.3',
    exclude: [{ x: -4030.2, z: 5850.8, r: 3 }],
    floor: -24.35, storey: 3.3, base: -25.4, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -21.05, colour: C.barn },
    winUpTo: -21.05,
    parts: [
      { ring: [[-4024.53, 5852.61], [-4030.5, 5844.88], [-4035.83, 5849], [-4029.87, 5856.73]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-4032.96, -12.64, 5846.78, -4026.99, -12.64, 5854.51, -4023.48, -14.34, 5852.74],
        [-4023.48, -14.34, 5852.74, -4026.99, -12.64, 5854.51, -4026.54, -12.64, 5855.1],
        [-4026.54, -12.64, 5855.1, -4026.99, -12.64, 5854.51, -4030, -14.26, 5857.78],
        [-4026.99, -12.64, 5854.51, -4032.96, -12.64, 5846.78, -4030, -14.26, 5857.78],
        [-4030, -14.26, 5857.78, -4032.96, -12.64, 5846.78, -4036.89, -14.26, 5848.86],
        [-4036.89, -14.26, 5848.86, -4032.96, -12.64, 5846.78, -4033.42, -12.64, 5846.18],
        [-4033.42, -12.64, 5846.18, -4032.96, -12.64, 5846.78, -4030.36, -14.34, 5843.82],
        [-4032.96, -12.64, 5846.78, -4023.48, -14.34, 5852.74, -4030.36, -14.34, 5843.82]
      ]
    }],
    outline: [[-4024.53, 5852.61], [-4030.5, 5844.88], [-4035.83, 5849], [-4029.87, 5856.73]],
    doors: [
      { on: [[-4030.5, 5844.88], [-4035.83, 5849]], s: 3.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-4024.53, 5852.61], [-4030.5, 5844.88]], s: 4.88, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Hitzenbodenstrasse 6 (two storeys) under a saddle roof (batch 3 of 11/1723/960, 181 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): white render under a top storey of
    // dark logs, green shutters and timber balconies to the valley are guessed after the farms and houses of Hitzenboden.
    id: 'w326970885', name: 'the house at Hitzenbodenstrasse 6',
    exclude: [{ x: -4018.1, z: 5401, r: 3 }],
    floor: 25.96, storey: 2.76, base: 24.91, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 31.48, colour: C.logs },
    parts: [
      { ring: [[-4019.68, 5404.84], [-4019.51, 5404.29], [-4030.17, 5401.03], [-4028.34, 5395.08], [-4026.23, 5395.72], [-4025.63, 5393.76], [-4017.09, 5396.38], [-4017.26, 5396.94], [-4012.7, 5398.33], [-4012.92, 5399.03], [-4006.07, 5401.12], [-4008.28, 5408.33]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4025.63, 34.6, 5393.77, -4026.23, 35.44, 5395.72, -4017.09, 34.6, 5396.38],
        [-4017.09, 34.6, 5396.38, -4026.23, 35.44, 5395.72, -4018.51, 36.58, 5401],
        [-4030.17, 35.74, 5401.03, -4019.51, 35.74, 5404.29, -4029.16, 36.58, 5397.74],
        [-4019.51, 35.74, 5404.29, -4018.51, 36.58, 5401, -4029.16, 36.58, 5397.74],
        [-4018.51, 36.58, 5401, -4026.23, 35.44, 5395.72, -4029.16, 36.58, 5397.74],
        [-4026.23, 35.44, 5395.72, -4028.34, 35.44, 5395.08, -4029.16, 36.58, 5397.74],
        [-4012.7, 34.73, 5398.33, -4017.26, 34.73, 5396.93, -4012.91, 35.04, 5399.03],
        [-4006.07, 35.04, 5401.13, -4012.91, 35.04, 5399.03, -4007.1, 36.53, 5404.49],
        [-4019.68, 34.73, 5404.84, -4008.28, 34.73, 5408.33, -4019.51, 34.99, 5404.29],
        [-4008.28, 34.73, 5408.33, -4007.1, 36.53, 5404.49, -4019.51, 34.99, 5404.29],
        [-4019.51, 34.99, 5404.29, -4007.1, 36.53, 5404.49, -4018.51, 36.53, 5401],
        [-4007.1, 36.53, 5404.49, -4012.91, 35.04, 5399.03, -4018.51, 36.53, 5401],
        [-4012.91, 35.04, 5399.03, -4017.26, 34.73, 5396.93, -4018.51, 36.53, 5401]
      ]
    }],
    steps: [
      [-4017.09, 34.6, 5396.38, -4018.51, 36.58, 5401, -4017.26, 34.73, 5396.93],
      [-4017.26, 34.73, 5396.93, -4018.51, 36.58, 5401, -4018.51, 36.53, 5401],
      [-4018.51, 36.58, 5401, -4019.51, 35.74, 5404.29, -4018.51, 36.53, 5401],
      [-4018.51, 36.53, 5401, -4019.51, 35.74, 5404.29, -4019.51, 34.99, 5404.29]
    ],
    outline: [[-4019.68, 5404.84], [-4019.51, 5404.29], [-4030.17, 5401.03], [-4028.34, 5395.08], [-4026.23, 5395.72], [-4025.63, 5393.76], [-4017.09, 5396.38], [-4017.26, 5396.94], [-4012.7, 5398.33], [-4012.92, 5399.03], [-4006.07, 5401.12], [-4008.28, 5408.33]],
    balconies: [
      { on: [[-4008.28, 5408.33], [-4006.07, 5401.12]], s0: 0.5, s1: 7, floors: [28.72, 31.48], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-4008.28, 5408.33], [-4006.07, 5401.12]], s: 3.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4021.97, 5399, 37.48]]
  },
  {
    // A house of 1900 at Hitzenbodenstrasse 5 (three storeys) under a saddle roof (batch 5 of 11/1723/960, 138 m²) and the
    // flat-roofed annex on its north-west (batch 3 of 11/1723/959). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): a Walser house is guessed: a whitewashed ground floor under dark logs, green
    // shutters, a carved balcony to the valley; the annex of white render.
    id: 'w326970883', name: 'the farmhouse at Hitzenbodenstrasse 5',
    exclude: [{ x: -4003, z: 5465.2, r: 3 }, { x: -4007.7, z: 5458.8, r: 3 }],
    floor: 24.86, storey: 2.65, base: 23.81, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 32.81, colour: C.logs },
    parts: [
      { ring: [[-4009.32, 5463.63], [-4010.4, 5465.09], [-4002.5, 5470.85], [-3995.71, 5462.19], [-3999.38, 5459.5], [-4002.21, 5463.12], [-4005.05, 5466.99]], roof: 0, colour: C.white },
      { ring: [[-4016.33, 5458.12], [-4010.41, 5450.66], [-3999.13, 5459.19], [-4005.05, 5466.99]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-4009.32, 30.37, 5463.63, -4010.4, 30.34, 5465.09, -4009.13, 30.37, 5463.78],
        [-4009.13, 30.37, 5463.78, -4010.4, 30.34, 5465.09, -4005.05, 30.37, 5466.99],
        [-4010.4, 30.34, 5465.09, -4002.5, 30.34, 5470.85, -4005.05, 30.37, 5466.99],
        [-4005.05, 30.37, 5466.99, -4002.5, 30.34, 5470.85, -4002.21, 30.47, 5463.12],
        [-3999.38, 30.56, 5459.5, -3999.53, 30.55, 5459.7, -3995.71, 30.56, 5462.19],
        [-3999.53, 30.55, 5459.7, -4002.21, 30.47, 5463.12, -3995.71, 30.56, 5462.19],
        [-4002.21, 30.47, 5463.12, -4002.5, 30.34, 5470.85, -3995.71, 30.56, 5462.19]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-4006.22, 35.66, 5466.07, -4002.13, 38.5, 5463.02, -4013.67, 38.38, 5454.78],
        [-4002.13, 38.5, 5463.02, -4013.55, 38.5, 5454.62, -4013.67, 38.38, 5454.78],
        [-4013.67, 38.38, 5454.78, -4013.55, 38.5, 5454.62, -4013.98, 38.5, 5454.31],
        [-4013.98, 38.5, 5454.31, -4013.55, 38.5, 5454.62, -4009.33, 35.53, 5451.47],
        [-4009.33, 35.53, 5451.47, -4013.55, 38.5, 5454.62, -4001.96, 38.33, 5462.8],
        [-4013.55, 38.5, 5454.62, -4002.13, 38.5, 5463.02, -4001.96, 38.33, 5462.8],
        [-4001.96, 38.33, 5462.8, -4002.13, 38.5, 5463.02, -4001.53, 38.5, 5463.46],
        [-4002.13, 38.5, 5463.02, -4006.22, 35.66, 5466.07, -4001.53, 38.5, 5463.46],
        [-4001.53, 38.5, 5463.46, -4006.22, 35.66, 5466.07, -4004.91, 35.18, 5468.06],
        [-4004.91, 35.18, 5468.06, -4006.22, 35.66, 5466.07, -4017.38, 35.18, 5458.24],
        [-4006.22, 35.66, 5466.07, -4013.67, 38.38, 5454.78, -4017.38, 35.18, 5458.24],
        [-4013.67, 38.38, 5454.78, -4013.98, 38.5, 5454.31, -4017.38, 35.18, 5458.24],
        [-4013.98, 38.5, 5454.31, -4009.33, 35.53, 5451.47, -4010.54, 35.07, 5449.62],
        [-4010.54, 35.07, 5449.62, -4009.33, 35.53, 5451.47, -3998.07, 35.07, 5459.05],
        [-4009.33, 35.53, 5451.47, -4001.96, 38.33, 5462.8, -3998.07, 35.07, 5459.05],
        [-4001.96, 38.33, 5462.8, -4001.53, 38.5, 5463.46, -3998.07, 35.07, 5459.05]
      ]
    }],
    steps: [
      [-4017.38, 35.18, 5458.24, -4013.98, 38.5, 5454.31, -4010.54, 35.07, 5449.62]
    ],
    outline: [[-3999.37, 5459.51], [-3999.13, 5459.19], [-4010.41, 5450.66], [-4016.33, 5458.12], [-4009.32, 5463.63], [-4010.4, 5465.09], [-4002.5, 5470.85], [-3995.71, 5462.19]],
    doors: [
      { on: [[-4010.41, 5450.66], [-4016.33, 5458.12]], s: 4.76, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-4010.16, 5458.24, 39.4]]
  },
  {
    // A house at Hitzenbodenstrasse 4 (three storeys) under a saddle roof (batch 2 of 11/1724/961, 125 m², which holds
    // OpenStreetMap's small w1531331642, in no list). No photograph shows it (Mapillary has no views here; no web search
    // for an unnamed building): off-white render under a top storey of dark logs, green shutters and timber balconies are
    // guessed.
    id: 'w326970899', name: 'the house at Hitzenbodenstrasse 4',
    exclude: [{ x: -3952.8, z: 5273.8, r: 3 }],
    floor: 25.15, storey: 2.65, base: 24.1, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    also: ['w1531331642'],
    timber: { from: 30.45, colour: C.logs },
    parts: [
      { ring: [[-3960.98, 5272.81], [-3955.93, 5266.18], [-3952.55, 5268.98], [-3951.95, 5268.26], [-3944.71, 5274.26], [-3950.83, 5281.63], [-3958.06, 5275.63], [-3957.82, 5275.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3952.65, 34.39, 5267.93, -3956.05, 32.65, 5265.11, -3953.12, 34.39, 5268.5],
        [-3953.12, 34.39, 5268.5, -3956.05, 32.65, 5265.11, -3953.13, 34.39, 5268.51],
        [-3956.05, 32.65, 5265.11, -3962.02, 32.81, 5272.94, -3953.13, 34.39, 5268.51],
        [-3953.13, 34.39, 5268.51, -3962.02, 32.81, 5272.94, -3958.41, 34.39, 5274.87],
        [-3958.41, 34.39, 5274.87, -3962.02, 32.81, 5272.94, -3958.89, 34.39, 5275.45],
        [-3958.41, 34.57, 5274.87, -3947.73, 37.13, 5277.91, -3955.55, 37.13, 5271.42],
        [-3955.55, 37.13, 5271.42, -3947.73, 37.13, 5277.91, -3953.12, 34.91, 5268.5],
        [-3952.04, 33.93, 5267.2, -3953.12, 34.91, 5268.5, -3943.65, 33.93, 5274.16],
        [-3953.12, 34.91, 5268.5, -3947.73, 37.13, 5277.91, -3943.65, 33.93, 5274.16],
        [-3943.65, 33.93, 5274.16, -3947.73, 37.13, 5277.91, -3947.16, 37.13, 5278.39],
        [-3947.16, 37.13, 5278.39, -3947.73, 37.13, 5277.91, -3950.73, 33.93, 5282.69],
        [-3947.73, 37.13, 5277.91, -3958.41, 34.57, 5274.87, -3950.73, 33.93, 5282.69],
        [-3958.41, 34.57, 5274.87, -3959.12, 33.93, 5275.73, -3950.73, 33.93, 5282.69]
      ]
    }],
    steps: [
      [-3958.41, 34.57, 5274.87, -3955.55, 37.13, 5271.42, -3958.41, 34.39, 5274.87],
      [-3958.41, 34.39, 5274.87, -3955.55, 37.13, 5271.42, -3953.13, 34.39, 5268.51],
      [-3955.55, 37.13, 5271.42, -3953.12, 34.91, 5268.5, -3953.13, 34.39, 5268.51]
    ],
    outline: [[-3960.98, 5272.81], [-3955.93, 5266.18], [-3952.55, 5268.98], [-3951.95, 5268.26], [-3944.71, 5274.26], [-3950.83, 5281.63], [-3958.06, 5275.63], [-3957.82, 5275.34]],
    balconies: [
      { on: [[-3950.83, 5281.63], [-3944.71, 5274.26]], s0: 0.5, s1: 9, floors: [27.8, 30.45], depth: 1.3, rail: 'timber' },
      { on: [[-3950.83, 5281.63], [-3944.71, 5274.26]], s0: 2.25, s1: 7.5, floors: [33.1], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3950.83, 5281.63], [-3944.71, 5274.26]], s: 4.79, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3953.19, 5274.55, 38.03]]
  },
  {
    // A barn of 1935 at Hitzenbodenstrasse 5.1 under a saddle roof (batch 0 of 11/1724/959, 149 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970886', name: 'the barn at Hitzenbodenstrasse 5.1',
    exclude: [{ x: -3951.6, z: 5470.5, r: 3 }],
    floor: 13.71, storey: 2.65, base: 12.66, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 16.36, colour: C.barn },
    winUpTo: 16.36,
    parts: [
      { ring: [[-3950.69, 5479.18], [-3943.44, 5467.6], [-3952.65, 5461.82], [-3959.91, 5473.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3948.2, 26.98, 5463.73, -3948.59, 26.98, 5464.37, -3942.4, 24.31, 5467.36],
        [-3942.4, 24.31, 5467.36, -3948.59, 26.98, 5464.37, -3950.45, 24.31, 5480.21],
        [-3948.59, 26.98, 5464.37, -3955.85, 26.98, 5475.95, -3950.45, 24.31, 5480.21],
        [-3950.45, 24.31, 5480.21, -3955.85, 26.98, 5475.95, -3956.24, 26.98, 5476.59],
        [-3956.24, 26.98, 5476.59, -3955.85, 26.98, 5475.95, -3960.94, 24.31, 5473.64],
        [-3955.85, 26.98, 5475.95, -3948.59, 26.98, 5464.37, -3960.94, 24.31, 5473.64],
        [-3960.94, 24.31, 5473.64, -3948.59, 26.98, 5464.37, -3952.89, 24.31, 5460.79],
        [-3948.59, 26.98, 5464.37, -3948.2, 26.98, 5463.73, -3952.89, 24.31, 5460.79]
      ]
    }],
    outline: [[-3950.69, 5479.18], [-3943.44, 5467.6], [-3952.65, 5461.82], [-3959.91, 5473.4]],
    doors: [
      { on: [[-3952.65, 5461.82], [-3959.91, 5473.4]], s: 6.83, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Aegertaweg 1 (three storeys) under a saddle roof (batch 0 of 11/1724/955, 143 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): white render under a top storey of dark logs,
    // green shutters and timber balconies to the valley are guessed after the houses of the Aegertaweg above Glaris.
    id: 'w221131317', name: 'the house at Aegertaweg 1',
    exclude: [{ x: -3950, z: 5944.6, r: 3 }],
    floor: -69.85, storey: 2.65, base: -70.9, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -61.9, colour: C.logs },
    parts: [
      { ring: [[-3941.88, 5942.12], [-3950.72, 5936.1], [-3958.23, 5947.14], [-3949.39, 5953.15]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3943.61, -58.24, 5944.66, -3952.45, -58.24, 5938.64, -3945.64, -56.91, 5947.64],
        [-3952.45, -58.24, 5938.64, -3954.47, -56.91, 5941.62, -3945.64, -56.91, 5947.64],
        [-3945.64, -56.91, 5947.64, -3954.47, -56.91, 5941.62, -3947.66, -58.24, 5950.61],
        [-3947.66, -58.24, 5950.61, -3954.47, -56.91, 5941.62, -3956.5, -58.24, 5944.6],
        [-3957.74, -58.24, 5943.75, -3956.5, -58.24, 5944.6, -3955.71, -56.91, 5940.78],
        [-3956.5, -58.24, 5944.6, -3954.47, -56.91, 5941.62, -3955.71, -56.91, 5940.78],
        [-3954.47, -56.91, 5941.62, -3952.45, -58.24, 5938.64, -3955.71, -56.91, 5940.78],
        [-3955.71, -56.91, 5940.78, -3952.45, -58.24, 5938.64, -3953.69, -58.24, 5937.8],
        [-3953.69, -58.24, 5937.8, -3952.45, -58.24, 5938.64, -3951.11, -59.73, 5934.02],
        [-3951.11, -59.73, 5934.02, -3952.45, -58.24, 5938.64, -3939.8, -59.73, 5941.72],
        [-3952.45, -58.24, 5938.64, -3943.61, -58.24, 5944.66, -3939.8, -59.73, 5941.72],
        [-3939.8, -59.73, 5941.72, -3943.61, -58.24, 5944.66, -3942.37, -58.24, 5945.5],
        [-3943.61, -58.24, 5944.66, -3945.64, -56.91, 5947.64, -3942.37, -58.24, 5945.5],
        [-3942.37, -58.24, 5945.5, -3945.64, -56.91, 5947.64, -3944.4, -56.91, 5948.48],
        [-3945.64, -56.91, 5947.64, -3947.66, -58.24, 5950.61, -3944.4, -56.91, 5948.48],
        [-3944.4, -56.91, 5948.48, -3947.66, -58.24, 5950.61, -3946.43, -58.24, 5951.46],
        [-3946.43, -58.24, 5951.46, -3947.66, -58.24, 5950.61, -3949, -59.73, 5955.24],
        [-3947.66, -58.24, 5950.61, -3956.5, -58.24, 5944.6, -3949, -59.73, 5955.24],
        [-3949, -59.73, 5955.24, -3956.5, -58.24, 5944.6, -3960.31, -59.73, 5947.53],
        [-3956.5, -58.24, 5944.6, -3957.74, -58.24, 5943.75, -3960.31, -59.73, 5947.53]
      ]
    }],
    outline: [[-3941.88, 5942.12], [-3950.72, 5936.1], [-3958.23, 5947.14], [-3949.39, 5953.15]],
    balconies: [
      { on: [[-3949.39, 5953.15], [-3941.88, 5942.12]], s0: 0.5, s1: 12.75, floors: [-67.2, -64.55, -61.9], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3949.39, 5953.15], [-3941.88, 5942.12]], s: 6.67, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3952.26, 5944.22, -56.01]]
  },
  {
    // A barn of 1900 at Hitzenbodenstrasse 3.4 under a saddle roof (batch 1 of 11/1724/961, 194 m²). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970898', name: 'the barn at Hitzenbodenstrasse 3.4',
    exclude: [{ x: -3945.2, z: 5309.4, r: 3 }],
    floor: 20.5, storey: 2.84, base: 19.45, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 23.34, colour: C.barn },
    winUpTo: 23.34,
    parts: [
      { ring: [[-3943.9, 5319.35], [-3935.83, 5306.13], [-3946.51, 5299.61], [-3954.57, 5312.83]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3943.65, 31.86, 5320.38, -3949.26, 35.06, 5316.08, -3949.65, 35.06, 5316.72],
        [-3949.65, 35.06, 5316.72, -3949.26, 35.06, 5316.08, -3955.61, 31.86, 5313.09],
        [-3949.26, 35.06, 5316.08, -3941.2, 35.06, 5302.86, -3955.61, 31.86, 5313.09],
        [-3955.61, 31.86, 5313.09, -3941.2, 35.06, 5302.86, -3946.76, 31.86, 5298.58],
        [-3946.76, 31.86, 5298.58, -3941.2, 35.06, 5302.86, -3940.81, 35.06, 5302.21],
        [-3940.81, 35.06, 5302.21, -3941.2, 35.06, 5302.86, -3934.8, 31.86, 5305.88],
        [-3941.2, 35.06, 5302.86, -3949.26, 35.06, 5316.08, -3934.8, 31.86, 5305.88],
        [-3949.26, 35.06, 5316.08, -3943.65, 31.86, 5320.38, -3934.8, 31.86, 5305.88]
      ]
    }],
    outline: [[-3943.9, 5319.35], [-3935.83, 5306.13], [-3946.51, 5299.61], [-3954.57, 5312.83]],
    doors: [
      { on: [[-3946.51, 5299.61], [-3954.57, 5312.83]], s: 7.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3943.9, 5319.35], [-3935.83, 5306.13]], s: 7.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Hitzenbodenstrasse 2.10 under a saddle roof (batch 1 of 11/1724/962, 82 m²) and the lower stable
    // on its east (batch 0, which holds OpenStreetMap's small w1531331641, in no list). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970901', name: 'the barn at Hitzenbodenstrasse 2.10',
    exclude: [{ x: -3929.6, z: 5203.8, r: 3 }, { x: -3925.8, z: 5199.8, r: 3 }],
    floor: 25.47, storey: 2.65, base: 24.42, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    also: ['w1531331641'],
    timber: { from: 28.12, colour: C.barn },
    winUpTo: 28.12,
    parts: [
      { ring: [[-3925.23, 5208.81], [-3935.95, 5206.08], [-3934.11, 5198.86], [-3923.39, 5201.6]], roof: 0 },
      { ring: [[-3923.86, 5203.43], [-3923.62, 5203.49], [-3922.18, 5197.85], [-3928.6, 5196.21], [-3929.57, 5200.02]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3923.8, 37.76, 5205.22, -3924.28, 37.76, 5205.09, -3924.87, 36.05, 5209.42],
        [-3924.87, 36.05, 5209.42, -3924.28, 37.76, 5205.09, -3936.56, 36.05, 5206.44],
        [-3924.28, 37.76, 5205.09, -3935.01, 37.76, 5202.36, -3936.56, 36.05, 5206.44],
        [-3936.56, 36.05, 5206.44, -3935.01, 37.76, 5202.36, -3935.49, 37.76, 5202.24],
        [-3935.49, 37.76, 5202.24, -3935.01, 37.76, 5202.36, -3934.48, 36.1, 5198.26],
        [-3934.48, 36.1, 5198.26, -3935.01, 37.76, 5202.36, -3922.79, 36.1, 5201.24],
        [-3935.01, 37.76, 5202.36, -3924.28, 37.76, 5205.09, -3922.79, 36.1, 5201.24],
        [-3924.28, 37.76, 5205.09, -3923.8, 37.76, 5205.22, -3922.79, 36.1, 5201.24]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3929.82, 33, 5199.96, -3929.57, 33, 5200.02, -3928.78, 31.9, 5195.91],
        [-3929.57, 33, 5200.02, -3923.39, 33, 5201.6, -3928.78, 31.9, 5195.91],
        [-3928.78, 31.9, 5195.91, -3923.39, 33, 5201.6, -3921.88, 31.9, 5197.67],
        [-3921.88, 31.9, 5197.67, -3923.39, 33, 5201.6, -3923.44, 33.56, 5203.79],
        [-3923.39, 33, 5201.6, -3923.86, 33.49, 5203.43, -3923.44, 33.56, 5203.79],
        [-3923.86, 33.49, 5203.43, -3923.92, 33.55, 5203.65, -3923.44, 33.56, 5203.79]
      ]
    }],
    outline: [[-3929.57, 5200.02], [-3934.11, 5198.86], [-3935.95, 5206.08], [-3925.23, 5208.81], [-3923.86, 5203.43], [-3923.62, 5203.49], [-3922.18, 5197.85], [-3928.6, 5196.21]],
    doors: [
      { on: [[-3923.62, 5203.49], [-3922.18, 5197.85]], s: 2.91, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3935.95, 5206.08], [-3925.23, 5208.81]], s: 5.53, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Hitzenbodenstrasse 2.5 under a saddle roof (batch 1 of 11/1724/964, 36 m²) and the lower stable on
    // its east (batch 5, without an OpenStreetMap footprint of its own). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970914', name: 'the barn at Hitzenbodenstrasse 2.5',
    exclude: [{ x: -3911.9, z: 4959.3, r: 3 }, { x: -3915.1, z: 4956.5, r: 3 }],
    floor: 44.39, storey: 2.67, base: 43.34, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 47.06, colour: C.barn },
    winUpTo: 47.06,
    parts: [
      { ring: [[-3911.07, 4955.29], [-3907.85, 4958.48], [-3912.74, 4963.41], [-3915.96, 4960.23]], roof: 0 },
      { ring: [[-3919.31, 4956.7], [-3915.08, 4952.26], [-3910.87, 4956.31], [-3915.3, 4960.79]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3915.91, 53.39, 4960.18, -3915.96, 53.39, 4960.23, -3915.3, 53.04, 4960.79],
        [-3915.96, 53.39, 4960.23, -3912.74, 51.55, 4963.41, -3915.3, 53.04, 4960.79],
        [-3915.3, 53.04, 4960.79, -3912.74, 51.55, 4963.41, -3910.87, 53.04, 4956.31],
        [-3911.49, 53.39, 4955.71, -3910.87, 53.04, 4956.31, -3911.07, 53.39, 4955.29],
        [-3911.07, 53.39, 4955.29, -3910.87, 53.04, 4956.31, -3907.85, 51.55, 4958.48],
        [-3910.87, 53.04, 4956.31, -3912.74, 51.55, 4963.41, -3907.85, 51.55, 4958.48]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3912.11, 56.65, 4958.98, -3912.82, 56.65, 4958.28, -3915.31, 55.1, 4962.22],
        [-3915.31, 55.1, 4962.22, -3912.82, 56.65, 4958.28, -3920.71, 55.14, 4956.71],
        [-3912.82, 56.65, 4958.28, -3916.94, 56.65, 4954.21, -3920.71, 55.14, 4956.71],
        [-3920.71, 55.14, 4956.71, -3916.94, 56.65, 4954.21, -3917.65, 56.65, 4953.5],
        [-3917.65, 56.65, 4953.5, -3916.94, 56.65, 4954.21, -3915.11, 55.15, 4950.84],
        [-3915.11, 55.15, 4950.84, -3916.94, 56.65, 4954.21, -3909.45, 55.1, 4956.29],
        [-3916.94, 56.65, 4954.21, -3912.82, 56.65, 4958.28, -3909.45, 55.1, 4956.29],
        [-3912.82, 56.65, 4958.28, -3912.11, 56.65, 4958.98, -3909.45, 55.1, 4956.29]
      ]
    }],
    outline: [[-3911.49, 4955.71], [-3915.08, 4952.26], [-3919.31, 4956.7], [-3915.9, 4960.17], [-3915.96, 4960.23], [-3912.74, 4963.41], [-3907.85, 4958.48], [-3911.07, 4955.29]],
    doors: [
      { on: [[-3912.74, 4963.41], [-3907.85, 4958.48]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1860 at Hitzenbodenstrasse 2.9 under a saddle roof (batch 6 of 11/1724/963, 38 m²) and the lean-to on its
    // north-east (batch 1, without an OpenStreetMap footprint of its own). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970902', name: 'the barn at Hitzenbodenstrasse 2.9',
    exclude: [{ x: -3915.7, z: 5079.2, r: 3 }, { x: -3912.1, z: 5081.8, r: 3 }],
    floor: 35.06, storey: 3.06, base: 34.01, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 38.12, colour: C.barn },
    winUpTo: 38.12,
    parts: [
      { ring: [[-3915.63, 5083.66], [-3920.06, 5079.86], [-3915.78, 5074.87], [-3911.35, 5078.68]], roof: 0 },
      { ring: [[-3915.25, 5083.23], [-3913.18, 5085.01], [-3909.4, 5080.6], [-3911.47, 5078.82]], roof: 1 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3920.76, 44.51, 5079.91, -3917.92, 45.55, 5077.37, -3918.3, 45.55, 5077.04],
        [-3918.3, 45.55, 5077.04, -3917.92, 45.55, 5077.37, -3915.83, 44.44, 5074.17],
        [-3917.92, 45.55, 5077.37, -3913.49, 45.55, 5081.18, -3915.83, 44.44, 5074.17],
        [-3915.83, 44.44, 5074.17, -3913.49, 45.55, 5081.18, -3910.64, 44.44, 5078.63],
        [-3910.64, 44.44, 5078.63, -3913.49, 45.55, 5081.18, -3913.11, 45.55, 5081.5],
        [-3913.11, 45.55, 5081.5, -3913.49, 45.55, 5081.18, -3915.57, 44.51, 5084.37],
        [-3913.49, 45.55, 5081.18, -3917.92, 45.55, 5077.37, -3915.57, 44.51, 5084.37],
        [-3917.92, 45.55, 5077.37, -3920.76, 44.51, 5079.91, -3915.57, 44.51, 5084.37]
      ]
    }, {
      skin: 'slate',
      tris: [
        [-3911.87, 42.97, 5078.23, -3911.35, 42.61, 5078.68, -3911.67, 42.97, 5077.99],
        [-3911.67, 42.97, 5077.99, -3911.35, 42.61, 5078.68, -3908.69, 40.91, 5080.55],
        [-3911.35, 42.61, 5078.68, -3911.47, 42.61, 5078.82, -3908.69, 40.91, 5080.55],
        [-3908.69, 40.91, 5080.55, -3911.47, 42.61, 5078.82, -3913.13, 40.91, 5085.71],
        [-3911.47, 42.61, 5078.82, -3915.25, 42.61, 5083.23, -3913.13, 40.91, 5085.71],
        [-3915.25, 42.61, 5083.23, -3915.58, 42.61, 5083.61, -3913.13, 40.91, 5085.71]
      ]
    }],
    outline: [[-3911.35, 5078.68], [-3915.78, 5074.87], [-3920.06, 5079.86], [-3915.63, 5083.66], [-3915.26, 5083.22], [-3913.18, 5085.01], [-3909.4, 5080.6], [-3911.47, 5078.82]],
    doors: [
      { on: [[-3913.18, 5085.01], [-3909.4, 5080.6]], s: 2.9, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3915.78, 5074.87], [-3920.06, 5079.86]], s: 3.29, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Aegertaweg 3 (three storeys) under saddle roofs (batches 4, 0 and 3 of 11/1724/956, 181 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under a top
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the houses of the
    // Aegertaweg above Glaris.
    id: 'w221131318', name: 'the house at Aegertaweg 3',
    exclude: [{ x: -3906.3, z: 5863, r: 3 }, { x: -3921.8, z: 5868.1, r: 3 }, { x: -3916, z: 5867.4, r: 3 }],
    floor: -66.49, storey: 2.75, base: -67.54, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -58.24, colour: C.larch },
    parts: [
      { ring: [[-3908.96, 5867.52], [-3908.8, 5867.36], [-3907.7, 5869.09], [-3899.14, 5863.59], [-3904.64, 5856.42], [-3914, 5862.43]], roof: 0 },
      { ring: [[-3921.73, 5865.95], [-3924.43, 5868.64], [-3921.33, 5871.77], [-3918.71, 5869.16]], roof: 1 },
      { ring: [[-3911.41, 5865.04], [-3916.08, 5860.34], [-3923.04, 5867.25]], roof: 2 },
      { ring: [[-3910.3, 5866.17], [-3908.96, 5867.52], [-3915.91, 5874.42], [-3919.93, 5870.38]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3911.11, -54.94, 5870.71, -3908.94, -54.69, 5868.55, -3911.52, -54.65, 5870.07],
        [-3911.52, -54.65, 5870.07, -3908.94, -54.69, 5868.55, -3908.96, -54.35, 5867.52],
        [-3908.96, -54.35, 5867.52, -3901.98, -53.32, 5859.88, -3910.3, -53.63, 5866.17],
        [-3910.3, -53.63, 5866.17, -3901.98, -53.32, 5859.88, -3911.7, -53.32, 5866.12],
        [-3911.7, -53.32, 5866.12, -3901.98, -53.32, 5859.88, -3911.41, -53.63, 5865.04],
        [-3914.54, -55.42, 5861.89, -3914, -55.11, 5862.43, -3904.47, -55.42, 5855.42],
        [-3914, -55.11, 5862.43, -3911.41, -53.63, 5865.04, -3904.47, -55.42, 5855.42],
        [-3911.41, -53.63, 5865.04, -3901.98, -53.32, 5859.88, -3904.47, -55.42, 5855.42],
        [-3904.47, -55.42, 5855.42, -3901.98, -53.32, 5859.88, -3901.35, -53.32, 5859.48],
        [-3901.35, -53.32, 5859.48, -3901.98, -53.32, 5859.88, -3898.04, -55.42, 5863.78],
        [-3901.98, -53.32, 5859.88, -3908.96, -54.35, 5867.52, -3898.04, -55.42, 5863.78],
        [-3898.04, -55.42, 5863.78, -3908.96, -54.35, 5867.52, -3907.93, -55.42, 5870.13],
        [-3908.96, -54.35, 5867.52, -3908.94, -54.69, 5868.55, -3907.93, -55.42, 5870.13]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3923.54, -45.78, 5870.61, -3923.01, -45.78, 5870.08, -3925.5, -47.22, 5868.64],
        [-3919.67, -46.83, 5863.91, -3920.2, -47.22, 5863.38, -3921.73, -46.83, 5865.95],
        [-3920.2, -47.22, 5863.38, -3925.5, -47.22, 5868.64, -3921.73, -46.83, 5865.95],
        [-3925.5, -47.22, 5868.64, -3923.01, -45.78, 5870.08, -3921.73, -46.83, 5865.95],
        [-3923.01, -45.78, 5870.08, -3918.77, -45.78, 5865.88, -3921.73, -46.83, 5865.95],
        [-3921.73, -46.83, 5865.95, -3918.77, -45.78, 5865.88, -3919.14, -46.05, 5865.5],
        [-3919.14, -46.05, 5865.5, -3918.77, -45.78, 5865.88, -3918.24, -45.78, 5865.35],
        [-3918.24, -45.78, 5865.35, -3918.77, -45.78, 5865.88, -3918.36, -46.05, 5866.29],
        [-3918.36, -46.05, 5866.29, -3918.77, -45.78, 5865.88, -3918.71, -46.87, 5869.16],
        [-3918.77, -45.78, 5865.88, -3923.01, -45.78, 5870.08, -3918.71, -46.87, 5869.16],
        [-3918.71, -46.87, 5869.16, -3923.01, -45.78, 5870.08, -3918.86, -47.22, 5870.36],
        [-3918.86, -47.22, 5870.36, -3923.01, -45.78, 5870.08, -3921.34, -47.22, 5872.83],
        [-3923.01, -45.78, 5870.08, -3923.54, -45.78, 5870.61, -3921.34, -47.22, 5872.83]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3920.2, -51.21, 5863.38, -3919.67, -51.21, 5863.91, -3916.07, -53.09, 5859.28],
        [-3919.67, -51.21, 5863.91, -3918.24, -51.21, 5865.35, -3916.07, -53.09, 5859.28],
        [-3916.07, -53.09, 5859.28, -3918.24, -51.21, 5865.35, -3911.19, -53.09, 5864.2],
        [-3911.19, -53.09, 5864.2, -3918.24, -51.21, 5865.35, -3911.41, -52.85, 5865.04],
        [-3911.41, -52.85, 5865.04, -3918.24, -51.21, 5865.35, -3911.7, -52.54, 5866.12],
        [-3918.24, -51.21, 5865.35, -3912.55, -51.21, 5871.08, -3911.7, -52.54, 5866.12],
        [-3911.7, -52.54, 5866.12, -3912.55, -51.21, 5871.08, -3910.3, -52.85, 5866.17],
        [-3909.2, -53.09, 5866.21, -3910.3, -52.85, 5866.17, -3907.9, -53.09, 5867.52],
        [-3910.3, -52.85, 5866.17, -3912.55, -51.21, 5871.08, -3907.9, -53.09, 5867.52],
        [-3907.9, -53.09, 5867.52, -3912.55, -51.21, 5871.08, -3912.02, -51.21, 5871.61],
        [-3912.02, -51.21, 5871.61, -3912.55, -51.21, 5871.08, -3915.92, -53.2, 5875.48],
        [-3920.47, -53.2, 5870.9, -3915.92, -53.2, 5875.48, -3919.93, -52.93, 5870.38],
        [-3919.93, -52.93, 5870.38, -3915.92, -53.2, 5875.48, -3918.71, -52.3, 5869.16],
        [-3915.92, -53.2, 5875.48, -3912.55, -51.21, 5871.08, -3918.71, -52.3, 5869.16],
        [-3918.71, -52.3, 5869.16, -3912.55, -51.21, 5871.08, -3918.36, -51.48, 5866.29],
        [-3912.55, -51.21, 5871.08, -3918.24, -51.21, 5865.35, -3918.36, -51.48, 5866.29],
        [-3918.36, -51.48, 5866.29, -3918.24, -51.21, 5865.35, -3919.14, -51.48, 5865.5],
        [-3918.24, -51.21, 5865.35, -3919.67, -51.21, 5863.91, -3919.14, -51.48, 5865.5],
        [-3919.14, -51.48, 5865.5, -3919.67, -51.21, 5863.91, -3921.73, -52.26, 5865.95],
        [-3919.67, -51.21, 5863.91, -3920.2, -51.21, 5863.38, -3921.73, -52.26, 5865.95],
        [-3920.2, -51.21, 5863.38, -3924.1, -53.2, 5867.25, -3921.73, -52.26, 5865.95],
        [-3921.73, -52.26, 5865.95, -3924.1, -53.2, 5867.25, -3923.04, -52.93, 5867.25],
        [-3923.04, -52.93, 5867.25, -3924.1, -53.2, 5867.25, -3923.57, -53.2, 5867.78]
      ]
    }],
    steps: [
      [-3918.77, -45.78, 5865.88, -3918.36, -46.05, 5866.3, -3919.14, -46.05, 5865.5]
    ],
    outline: [[-3908.8, 5867.36], [-3907.7, 5869.09], [-3899.14, 5863.59], [-3904.64, 5856.42], [-3914, 5862.43], [-3916.08, 5860.34], [-3924.43, 5868.64], [-3921.33, 5871.77], [-3918.71, 5869.16], [-3920.89, 5866.84], [-3911.41, 5865.04], [-3910.3, 5866.17], [-3919.93, 5870.38], [-3915.91, 5874.42]],
    balconies: [
      { on: [[-3907.7, 5869.09], [-3899.14, 5863.59]], s0: 0.5, s1: 9.5, floors: [-63.74, -60.99, -58.24], depth: 1.3, rail: 'timber' },
      { on: [[-3923.04, 5867.25], [-3911.41, 5865.04]], s0: 8.5, s1: 11.25, floors: [-60.99], depth: 1.3, rail: 'timber' },
      { on: [[-3923.04, 5867.25], [-3911.41, 5865.04]], s0: 3.75, s1: 11.25, floors: [-58.24], depth: 1.3, rail: 'timber' },
      { on: [[-3923.04, 5867.25], [-3911.41, 5865.04]], s0: 2.5, s1: 11.25, floors: [-55.49], depth: 1.3, rail: 'timber' },
      { on: [[-3915.91, 5874.42], [-3908.96, 5867.52]], s0: 3.25, s1: 9.25, floors: [-63.74], depth: 1.3, rail: 'timber' },
      { on: [[-3915.91, 5874.42], [-3908.96, 5867.52]], s0: 0.5, s1: 9.25, floors: [-60.99, -58.24, -55.49], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3921.33, 5871.77], [-3918.71, 5869.16]], s: 1.85, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3917.98, 5866.89, -50.31]]
  },
  {
    // A barn of 1809 at Aegertaweg 6.1 (the register names Aegertaweg 4 too) under a saddle roof (batch 1 of 11/1724/957,
    // 87 m²), beside Haus Schlucht. No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot are guessed.
    id: 'w1531331634', name: 'the barn at Aegertaweg 6.1',
    exclude: [{ x: -3897.9, z: 5743.8, r: 3 }],
    floor: -48.46, storey: 2.92, base: -49.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -45.54, colour: C.barn },
    winUpTo: -45.54,
    parts: [
      { ring: [[-3899.35, 5750.59], [-3894.12, 5747.95], [-3895.55, 5745.1], [-3892.05, 5743.33], [-3895.17, 5737.12], [-3903.91, 5741.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3905.26, -36.82, 5741.08, -3901.64, -34.5, 5746.04, -3894.73, -36.82, 5735.78],
        [-3901.64, -34.5, 5746.04, -3892.9, -34.5, 5741.64, -3894.73, -36.82, 5735.78],
        [-3894.73, -36.82, 5735.78, -3892.9, -34.5, 5741.64, -3892, -34.5, 5741.19],
        [-3892, -34.5, 5741.19, -3892.9, -34.5, 5741.64, -3890.7, -35.44, 5743.78],
        [-3890.7, -35.44, 5743.78, -3892.9, -34.5, 5741.64, -3894.21, -35.44, 5745.54],
        [-3892.9, -34.5, 5741.64, -3901.64, -34.5, 5746.04, -3894.21, -35.44, 5745.54],
        [-3892.77, -36.49, 5748.4, -3894.21, -35.44, 5745.54, -3899.79, -36.49, 5751.93],
        [-3894.21, -35.44, 5745.54, -3901.64, -34.5, 5746.04, -3899.79, -36.49, 5751.93],
        [-3899.79, -36.49, 5751.93, -3901.64, -34.5, 5746.04, -3902.53, -34.5, 5746.49],
        [-3901.64, -34.5, 5746.04, -3905.26, -36.82, 5741.08, -3902.53, -34.5, 5746.49]
      ]
    }],
    outline: [[-3899.35, 5750.59], [-3894.12, 5747.95], [-3895.55, 5745.1], [-3892.05, 5743.33], [-3895.17, 5737.12], [-3903.91, 5741.52]],
    doors: [
      { on: [[-3903.91, 5741.52], [-3899.35, 5750.59]], s: 5.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of 1900 at Hitzenbodenstrasse 2.3 under a saddle roof (batch 3 of 11/1724/964, 49 m²); the low lean-to the
    // survey has against its east wall (batches 0 and 2, under 2 m) is taken out. No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): dark boards over a rubble foot are guessed.
    id: 'w326970910', name: 'the barn at Hitzenbodenstrasse 2.3',
    exclude: [{ x: -3886.7, z: 4955.4, r: 3 }, { x: -3882.7, z: 4958.3, r: 3 }],
    floor: 41.15, storey: 2.84, base: 40.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 43.99, colour: C.barn },
    winUpTo: 43.99,
    parts: [
      { ring: [[-3887.54, 4950.53], [-3891.57, 4956.24], [-3885.81, 4960.3], [-3881.79, 4954.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3889.41, 51.47, 4953.17, -3883.65, 51.47, 4957.24, -3880.74, 49.7, 4954.42],
        [-3880.74, 49.7, 4954.42, -3883.65, 51.47, 4957.24, -3883.04, 51.47, 4957.67],
        [-3883.04, 51.47, 4957.67, -3883.65, 51.47, 4957.24, -3885.63, 49.85, 4961.35],
        [-3883.65, 51.47, 4957.24, -3889.41, 51.47, 4953.17, -3885.63, 49.85, 4961.35],
        [-3885.63, 49.85, 4961.35, -3889.41, 51.47, 4953.17, -3892.62, 49.85, 4956.42],
        [-3892.62, 49.85, 4956.42, -3889.41, 51.47, 4953.17, -3890.02, 51.47, 4952.74],
        [-3890.02, 51.47, 4952.74, -3889.41, 51.47, 4953.17, -3887.72, 49.7, 4949.49],
        [-3889.41, 51.47, 4953.17, -3880.74, 49.7, 4954.42, -3887.72, 49.7, 4949.49]
      ]
    }],
    outline: [[-3887.54, 4950.53], [-3891.57, 4956.24], [-3885.81, 4960.3], [-3881.79, 4954.6]],
    doors: [
      { on: [[-3885.81, 4960.3], [-3881.79, 4954.6]], s: 3.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3891.57, 4956.24], [-3885.81, 4960.3]], s: 3.52, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // Haus Schlucht at Aegertaweg 4 (two storeys) under a saddle roof (batch 0 of 11/1724/957, 99 m²). No photograph shows
    // it for sure (Mapillary has no views here; the web search for its name found holiday flats and alps that cannot be
    // matched to it): white render under a top storey of dark logs, brown shutters and timber balconies to the valley are
    // guessed after the houses of the Aegertaweg above Glaris.
    id: 'w221131537', name: 'Haus Schlucht',
    exclude: [{ x: -3887.2, z: 5750.2, r: 3 }],
    floor: -49.37, storey: 2.65, base: -50.42, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -44.07, colour: C.logs },
    parts: [
      { ring: [[-3892.95, 5746.31], [-3892.55, 5755.47], [-3881.5, 5754.99], [-3881.74, 5749.61], [-3882.44, 5749.67], [-3882.61, 5745.85]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3887.09, -38.78, 5755.23, -3887.49, -38.78, 5746.07, -3893.73, -41.55, 5745.59],
        [-3893.73, -41.55, 5745.59, -3887.49, -38.78, 5746.07, -3887.53, -38.78, 5745.32],
        [-3887.53, -38.78, 5745.32, -3887.49, -38.78, 5746.07, -3882.6, -40.7, 5745.1],
        [-3882.64, -40.7, 5744.3, -3882.6, -40.7, 5745.1, -3881.92, -40.98, 5744.27],
        [-3881.92, -40.98, 5744.27, -3882.6, -40.7, 5745.1, -3881.72, -40.98, 5748.86],
        [-3882.6, -40.7, 5745.1, -3887.49, -38.78, 5746.07, -3881.72, -40.98, 5748.86],
        [-3887.49, -38.78, 5746.07, -3887.09, -38.78, 5755.23, -3881.72, -40.98, 5748.86],
        [-3881.02, -41.25, 5748.8, -3881.72, -40.98, 5748.86, -3880.72, -41.25, 5755.7],
        [-3881.72, -40.98, 5748.86, -3887.09, -38.78, 5755.23, -3880.72, -41.25, 5755.7],
        [-3880.72, -41.25, 5755.7, -3887.09, -38.78, 5755.23, -3887.06, -38.78, 5755.98],
        [-3887.06, -38.78, 5755.98, -3887.09, -38.78, 5755.23, -3893.26, -41.55, 5756.25],
        [-3887.09, -38.78, 5755.23, -3893.73, -41.55, 5745.59, -3893.26, -41.55, 5756.25]
      ]
    }],
    outline: [[-3892.95, 5746.31], [-3892.55, 5755.47], [-3881.5, 5754.99], [-3881.74, 5749.61], [-3882.44, 5749.67], [-3882.61, 5745.85]],
    balconies: [
      { on: [[-3892.55, 5755.47], [-3881.5, 5754.99]], s0: 0.5, s1: 8, floors: [-46.72], depth: 1.3, rail: 'timber' },
      { on: [[-3892.55, 5755.47], [-3881.5, 5754.99]], s0: 0.5, s1: 10.5, floors: [-44.07], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3892.95, 5746.31], [-3892.55, 5755.47]], s: 4.58, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3888.26, 5749.09, -37.88]]
  },
  {
    // A farmhouse of 1736 at Hitzenbodenstrasse 2 (two storeys; Einfamilienhaus in the register) under a saddle roof
    // (batch 5 of 11/1724/963, 99 m²) and the shed on its west (batch 7, which holds OpenStreetMap's small w1531331643, in
    // no list); the low lean-to the survey has between them (batches 0 and 3, about 2 m) is taken out. No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): a Walser house is guessed: a whitewashed
    // ground floor under dark logs, brown shutters, a carved balcony; the shed of dark boards.
    id: 'w326970904', name: 'the farmhouse at Hitzenbodenstrasse 2',
    exclude: [{ x: -3862.6, z: 5045.6, r: 3 }, { x: -3854.7, z: 5045.5, r: 3 }, { x: -3860.3, z: 5047.5, r: 3 }],
    floor: 28.45, storey: 2.8, base: 27.4, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    also: ['w1531331643'],
    timber: { from: 34.05, colour: C.logs },
    parts: [
      { ring: [[-3861.35, 5047.39], [-3862.16, 5048.86], [-3865.12, 5047.21], [-3862.42, 5042.36], [-3859.65, 5043.91]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-3856.78, 5038.75], [-3847.89, 5043.7], [-3852.65, 5052.24], [-3861.52, 5047.27]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3859.41, 36.79, 5043.47, -3862.62, 35.42, 5041.68, -3859.65, 36.79, 5043.91],
        [-3859.65, 36.79, 5043.91, -3862.62, 35.42, 5041.68, -3861.54, 36.79, 5047.29],
        [-3862.62, 35.42, 5041.68, -3865.8, 35.42, 5047.4, -3861.54, 36.79, 5047.29],
        [-3860.91, 37.06, 5047.64, -3861.35, 36.87, 5047.39, -3861.97, 37.06, 5049.54],
        [-3861.35, 36.87, 5047.39, -3861.54, 36.79, 5047.29, -3861.97, 37.06, 5049.54],
        [-3861.54, 36.79, 5047.29, -3865.8, 35.42, 5047.4, -3861.97, 37.06, 5049.54]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3857.66, 38.9, 5045.18, -3859.75, 38.19, 5046.28, -3857.65, 37.94, 5048.27],
        [-3859.75, 38.19, 5046.28, -3861.52, 37.58, 5047.27, -3857.65, 37.94, 5048.27],
        [-3857.65, 37.94, 5048.27, -3861.52, 37.58, 5047.27, -3857.54, 37.57, 5049.52],
        [-3861.52, 37.58, 5047.27, -3862.32, 37.3, 5047.71, -3857.54, 37.57, 5049.52],
        [-3857.54, 37.57, 5049.52, -3862.32, 37.3, 5047.71, -3857.45, 37.3, 5050.43],
        [-3859.74, 39.37, 5042.52, -3859.08, 39.37, 5042.88, -3857.07, 36.86, 5037.73],
        [-3857.07, 36.86, 5037.73, -3859.08, 39.37, 5042.88, -3846.87, 36.86, 5043.41],
        [-3859.08, 39.37, 5042.88, -3850.19, 39.37, 5047.84, -3846.87, 36.86, 5043.41],
        [-3846.87, 36.86, 5043.41, -3850.19, 39.37, 5047.84, -3849.54, 39.37, 5048.2],
        [-3849.54, 39.37, 5048.2, -3850.19, 39.37, 5047.84, -3852.36, 37.3, 5053.26],
        [-3857.28, 37.3, 5050.52, -3852.36, 37.3, 5053.26, -3857.31, 37.57, 5049.64],
        [-3852.36, 37.3, 5053.26, -3850.19, 39.37, 5047.84, -3857.31, 37.57, 5049.64],
        [-3857.31, 37.57, 5049.64, -3850.19, 39.37, 5047.84, -3857.41, 38.43, 5046.83],
        [-3857.41, 38.43, 5046.83, -3850.19, 39.37, 5047.84, -3857.52, 39, 5044.94],
        [-3850.19, 39.37, 5047.84, -3859.08, 39.37, 5042.88, -3857.52, 39, 5044.94],
        [-3857.52, 39, 5044.94, -3859.08, 39.37, 5042.88, -3859.21, 38.43, 5045.83],
        [-3859.08, 39.37, 5042.88, -3859.74, 39.37, 5042.52, -3859.21, 38.43, 5045.83],
        [-3859.21, 38.43, 5045.83, -3859.74, 39.37, 5042.52, -3861.4, 37.67, 5047.04],
        [-3862.46, 37.3, 5047.63, -3861.4, 37.67, 5047.04, -3862.56, 37.3, 5047.58],
        [-3861.4, 37.67, 5047.04, -3859.74, 39.37, 5042.52, -3862.56, 37.3, 5047.58]
      ]
    }],
    outline: [[-3861.34, 5047.37], [-3852.65, 5052.24], [-3847.89, 5043.7], [-3856.78, 5038.75], [-3859.65, 5043.91], [-3862.42, 5042.36], [-3865.12, 5047.21], [-3862.16, 5048.86]],
    balconies: [
      { on: [[-3852.65, 5052.24], [-3847.89, 5043.7]], s0: 0.5, s1: 9.25, floors: [31.25, 34.05], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-3852.65, 5052.24], [-3847.89, 5043.7]], s: 4.89, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3856.61, 5045.29, 40.27]]
  },
  {
    // A barn of 1900 at Hitzenbodenstrasse 2.8 (the register names 2.7 too) under a saddle roof (batch 2 of 11/1724/963,
    // 34 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards
    // over a rubble foot are guessed.
    id: 'w326970905', name: 'the barn at Hitzenbodenstrasse 2.8',
    exclude: [{ x: -3853.2, z: 5033.8, r: 3 }],
    floor: 28.56, storey: 2.75, base: 27.51, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 31.31, colour: C.barn },
    winUpTo: 31.31,
    parts: [
      { ring: [[-3849.29, 5032.64], [-3854.18, 5029.83], [-3857.2, 5035.09], [-3852.31, 5037.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3858.22, 37.05, 5035.37, -3855.62, 38.13, 5032.34, -3856.27, 38.13, 5031.97],
        [-3856.27, 38.13, 5031.97, -3855.62, 38.13, 5032.34, -3854.46, 36.91, 5028.81],
        [-3854.46, 36.91, 5028.81, -3855.62, 38.13, 5032.34, -3848.27, 36.91, 5032.36],
        [-3855.62, 38.13, 5032.34, -3850.73, 38.13, 5035.15, -3848.27, 36.91, 5032.36],
        [-3848.27, 36.91, 5032.36, -3850.73, 38.13, 5035.15, -3850.08, 38.13, 5035.52],
        [-3850.08, 38.13, 5035.52, -3850.73, 38.13, 5035.15, -3852.04, 37.05, 5038.92],
        [-3850.73, 38.13, 5035.15, -3855.62, 38.13, 5032.34, -3852.04, 37.05, 5038.92],
        [-3855.62, 38.13, 5032.34, -3858.22, 37.05, 5035.37, -3852.04, 37.05, 5038.92]
      ]
    }],
    outline: [[-3849.29, 5032.64], [-3854.18, 5029.83], [-3857.2, 5035.09], [-3852.31, 5037.9]],
    doors: [
      { on: [[-3852.31, 5037.9], [-3849.29, 5032.64]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3854.18, 5029.83], [-3857.2, 5035.09]], s: 3.03, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Aegertaweg 2 (two storeys) under a saddle roof (batch 1 of 11/1724/956, 79 m²) and the shed on its west
    // (batch 2, without an OpenStreetMap footprint of its own). No photograph shows it (Mapillary has no views here; no
    // web search for an unnamed building): off-white render under a top storey of dark logs, green shutters and timber
    // balconies are guessed; the shed of dark boards.
    id: 'w221131323', name: 'the house at Aegertaweg 2',
    exclude: [{ x: -3858.3, z: 5850.6, r: 3 }, { x: -3853.7, z: 5854.7, r: 3 }],
    floor: -70.95, storey: 2.65, base: -72, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -65.65, colour: C.logs },
    parts: [
      { ring: [[-3859.32, 5853.3], [-3860.75, 5851.23], [-3857, 5848.65], [-3855.57, 5850.72]], roof: 0, colour: C.barn, timber: 'all' },
      { ring: [[-3859.97, 5853.75], [-3855.04, 5860.92], [-3847.57, 5855.79], [-3852.5, 5848.61]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3859.94, -61.73, 5853.73, -3859.32, -61.73, 5853.3, -3861.79, -62.72, 5851.04],
        [-3861.79, -62.72, 5851.04, -3859.32, -61.73, 5853.3, -3856.81, -62.72, 5847.61],
        [-3859.32, -61.73, 5853.3, -3855.57, -61.73, 5850.72, -3856.81, -62.72, 5847.61],
        [-3855.57, -61.73, 5850.72, -3854.95, -61.73, 5850.3, -3856.81, -62.72, 5847.61]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-3852.25, -62.25, 5847.22, -3855.69, -60.24, 5850.8, -3846.18, -62.25, 5856.04],
        [-3855.69, -60.24, 5850.8, -3850.76, -60.24, 5857.98, -3846.18, -62.25, 5856.04],
        [-3846.18, -62.25, 5856.04, -3850.76, -60.24, 5857.98, -3850.19, -60.24, 5858.8],
        [-3850.19, -60.24, 5858.8, -3850.76, -60.24, 5857.98, -3855.29, -63.33, 5862.31],
        [-3850.76, -60.24, 5857.98, -3855.69, -60.24, 5850.8, -3855.29, -63.33, 5862.31],
        [-3855.29, -63.33, 5862.31, -3855.69, -60.24, 5850.8, -3861.36, -63.33, 5853.49],
        [-3861.36, -63.33, 5853.49, -3855.69, -60.24, 5850.8, -3856.26, -60.24, 5849.98],
        [-3855.69, -60.24, 5850.8, -3852.25, -62.25, 5847.22, -3856.26, -60.24, 5849.98]
      ]
    }],
    outline: [[-3859.97, 5853.75], [-3855.04, 5860.92], [-3847.57, 5855.79], [-3852.5, 5848.61], [-3855.57, 5850.72], [-3857, 5848.65], [-3860.75, 5851.23], [-3859.32, 5853.3]],
    balconies: [
      { on: [[-3855.04, 5860.92], [-3847.57, 5855.79]], s0: 0.5, s1: 8.5, floors: [-68.3, -65.65], depth: 1.3, rail: 'timber' },
      { on: [[-3847.57, 5855.79], [-3852.5, 5848.61]], s0: 0.5, s1: 7.25, floors: [-68.3], depth: 1.3, rail: 'timber' },
      { on: [[-3847.57, 5855.79], [-3852.5, 5848.61]], s0: 0.5, s1: 8, floors: [-65.65], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3859.97, 5853.75], [-3855.04, 5860.92]], s: 4.35, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-3851.57, 5855.2, -59.34]]
  },
  {
    // A shed of 1966 at Hitzenbodenstrasse 2.6 under a saddle roof (batch 4 of 11/1724/964, 53 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): a concrete foot under larch boards are
    // guessed.
    id: 'w326970907', name: 'the shed at Hitzenbodenstrasse 2.6',
    exclude: [{ x: -3842.2, z: 5021.2, r: 3 }],
    floor: 28.65, storey: 3.04, base: 27.6, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 31.69, colour: C.larch },
    winUpTo: 31.69,
    parts: [
      { ring: [[-3837.18, 5019.9], [-3843.95, 5016.37], [-3847.23, 5022.5], [-3840.39, 5026.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-3838.35, 36.51, 5023.24, -3838.8, 36.51, 5023.01, -3840.18, 34.91, 5026.74],
        [-3838.8, 36.51, 5023.01, -3845.61, 36.51, 5019.46, -3840.18, 34.91, 5026.74],
        [-3840.18, 34.91, 5026.74, -3845.61, 36.51, 5019.46, -3847.91, 34.91, 5022.71],
        [-3847.91, 34.91, 5022.71, -3845.61, 36.51, 5019.46, -3846.05, 36.51, 5019.23],
        [-3846.05, 36.51, 5019.23, -3845.61, 36.51, 5019.46, -3844.16, 34.88, 5015.7],
        [-3845.61, 36.51, 5019.46, -3838.8, 36.51, 5023.01, -3844.16, 34.88, 5015.7],
        [-3844.16, 34.88, 5015.7, -3838.8, 36.51, 5023.01, -3836.51, 34.88, 5019.69],
        [-3838.8, 36.51, 5023.01, -3838.35, 36.51, 5023.24, -3836.51, 34.88, 5019.69]
      ]
    }],
    outline: [[-3837.18, 5019.9], [-3843.95, 5016.37], [-3847.23, 5022.5], [-3840.39, 5026.07]],
    doors: [
      { on: [[-3840.39, 5026.07], [-3837.18, 5019.9]], s: 3.48, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-3847.23, 5022.5], [-3840.39, 5026.07]], s: 3.86, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Hitzenbodenstrasse 3 (three storeys) under a saddle roof (batch 3 of 11/1725/963, 181 m²) and the garage
    // against its east end (batches 8 and 0, the roof at the ground on the uphill side). No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): white render under a top storey of larch boards, green
    // shutters, timber balconies to the valley are guessed after the farms and houses of Hitzenboden; the garage of white
    // render with a grey door.
    id: 'w326970908', name: 'the house at Hitzenbodenstrasse 3',
    exclude: [{ x: -3825.1, z: 5031.8, r: 3 }, { x: -3816.6, z: 5031.9, r: 3 }],
    floor: 26.32, storey: 3.18, base: 25.27, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 32.68, colour: C.larch },
    parts: [
      { ring: [[-3828.89, 5024.17], [-3834.89, 5031.39], [-3823.4, 5040.94], [-3815.47, 5031.4], [-3825.85, 5022.77], [-3827.78, 5025.09]], roof: 0 },
      { ring: [[-3818.59, 5028.81], [-3817.73, 5027.78], [-3814.04, 5030.85], [-3818.53, 5036.25], [-3819.1, 5035.77]], top: 29.4, colour: C.white }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-3814.63, 36.01, 5031.57, -3814.41, 35.84, 5031.31, -3818.33, 36.01, 5028.5],
        [-3814.41, 35.84, 5031.31, -3825.95, 35.84, 5021.72, -3818.33, 36.01, 5028.5],
        [-3818.33, 36.01, 5028.5, -3825.95, 35.84, 5021.72, -3818.59, 36.23, 5028.81],
        [-3818.59, 36.23, 5028.81, -3825.95, 35.84, 5021.72, -3819.13, 36.67, 5029.47],
        [-3831.76, 40.13, 5027.62, -3820.27, 40.13, 5037.17, -3819.13, 36.67, 5029.47],
        [-3819.13, 36.67, 5029.47, -3820.27, 40.13, 5037.17, -3817.98, 36.67, 5030.43],
        [-3817.98, 36.67, 5030.43, -3820.27, 40.13, 5037.17, -3816.01, 36.67, 5032.06],
        [-3815.44, 36.67, 5032.54, -3816.01, 36.67, 5032.06, -3819.69, 40.13, 5037.65],
        [-3816.01, 36.67, 5032.06, -3820.27, 40.13, 5037.17, -3819.69, 40.13, 5037.65],
        [-3819.69, 40.13, 5037.65, -3820.27, 40.13, 5037.17, -3823.3, 37.47, 5042],
        [-3823.3, 37.47, 5042, -3820.27, 40.13, 5037.17, -3835.95, 37.47, 5031.49],
        [-3820.27, 40.13, 5037.17, -3831.76, 40.13, 5027.62, -3835.95, 37.47, 5031.49],
        [-3835.95, 37.47, 5031.49, -3831.76, 40.13, 5027.62, -3832.33, 40.13, 5027.14],
        [-3832.33, 40.13, 5027.14, -3831.76, 40.13, 5027.62, -3828.99, 37.4, 5023.12],
        [-3828.99, 37.4, 5023.12, -3831.76, 40.13, 5027.62, -3827.88, 37.4, 5024.04],
        [-3831.76, 40.13, 5027.62, -3819.13, 36.67, 5029.47, -3827.88, 37.4, 5024.04],
        [-3819.13, 36.67, 5029.47, -3825.95, 35.84, 5021.72, -3827.88, 37.4, 5024.04]
      ]
    }],
    outline: [[-3828.89, 5024.17], [-3834.89, 5031.39], [-3823.4, 5040.94], [-3819.1, 5035.77], [-3818.53, 5036.25], [-3814.04, 5030.85], [-3817.73, 5027.78], [-3818.59, 5028.81], [-3825.85, 5022.77], [-3827.78, 5025.09]],
    balconies: [
      { on: [[-3823.4, 5040.94], [-3815.47, 5031.4]], s0: 0.5, s1: 6.5, floors: [29.5], depth: 1.3, rail: 'timber' },
      { on: [[-3823.4, 5040.94], [-3815.47, 5031.4]], s0: 0.5, s1: 11.75, floors: [32.68], depth: 1.3, rail: 'timber' },
      { on: [[-3823.4, 5040.94], [-3815.47, 5031.4]], s0: 1.25, s1: 8.25, floors: [35.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-3828.89, 5024.17], [-3834.89, 5031.39]], s: 4.69, w: 1.1, colour: [0.22, 0.11, 0.05] },
      { on: [[-3814.04, 5030.85], [-3817.73, 5027.78]], s: 2.4, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ],
    chimneys: [[-3823.54, 5033.28, 41.03]]
  }
];
lowerHouses('baerentalerstrasse', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)

/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [];

// --- Storeys ---------------------------------------------------------------------------------------------------------------
/** A house's storey height */
export const storeyOf = (house) => house.storey || STOREY;
/** A house's windows in metres: { lo, hi } over a storey's foot */
export const winOf = (house) => { const k = storeyOf(house) / STOREY; return { lo: WIN.lo * k, hi: WIN.hi * k }; };

// --- Roofs ------------------------------------------------------------------------------------------------------------------
// (a triangle's height over a plan point by its plane, and whether the point lies in it)
function triAt(t, x, z) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = t;
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return null;
  const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
  return { y: l1 * ay + l2 * by + l3 * cy, inside: Math.min(l1, l2, l3) > -1e-6, worst: Math.min(l1, l2, l3) };
}
/** A pitched roof's height over a world point (its highest triangle there), or null outside it */
export function roofY(R, x, z) {
  let y = null;
  for (const t of R.tris) { const r = triAt(t, x, z); if (r && r.inside && (y === null || r.y > y)) y = r.y; }
  return y;
}
/** A pitched roof's height over a point by the nearest of its triangles' planes (inside it or just off its edge) */
export function roofNear(R, x, z) {
  let best = null;
  for (const t of R.tris) { const r = triAt(t, x, z); if (r && (!best || r.worst > best.worst + 1e-6 || (Math.abs(r.worst - best.worst) < 1e-6 && r.y > best.y))) best = r; }
  return best ? best.y : null;
}
/** A roof's triangles' outline edges (the edges no other of its triangles shares), [[x, y, z], [x, y, z]] each */
export function roofEdges(R) {
  const key = (x, z) => `${Math.round(x * 20)} ${Math.round(z * 20)}`;
  const count = new Map(), list = [];
  for (const t of R.tris) for (let i = 0; i < 3; i++) {
    const a = t.slice(i * 3, i * 3 + 3), b = t.slice(((i + 1) % 3) * 3, ((i + 1) % 3) * 3 + 3);
    const ka = key(a[0], a[2]), kb = key(b[0], b[2]), k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    count.set(k, (count.get(k) || 0) + 1);
    list.push([k, a, b]);
  }
  return list.filter(([k]) => count.get(k) === 1).map(([, a, b]) => [a, b]);
}

/** How high a part stands at a world point (the walls' top there): its flat roof, or its roof a step under it */
export function partTop(house, part, x, z) {
  if (part.top !== undefined) return part.top;
  const R = house.roofs[part.roof];
  const y = roofY(R, x, z) ?? roofNear(R, x, z);
  return y - 0.06;
}
/** Parts that stand as volumes (walls and a roof): not the balcony stacks and the decks */
export const solid = (part) => !part.stack && !part.deck;
/**
 * The outlines the player's walls stand on (js/landmarks.js SURVEYED_FOOTPRINTS), by OpenStreetMap id: the parts' union at
 * the ground, its loops apart (a house's annex, a neighbour the batch holds) under their own id; none for a house
 * OpenStreetMap does not have (js/bordweg.js gives it colliders of its own)
 */
export function groundOutlines(house) {
  if (!house.id) return new Map();
  const out = new Map([[house.id, [house.outline]]]);
  for (const id of house.also || []) out.set(id, []);
  for (const m of house.more || []) out.get(m.id).push(m.ring);
  return out;
}
/** All the rings of a house's outline */
export const outlineRings = (house) => [house.outline, ...(house.more || []).map((m) => m.ring)];
/** Is a point inside one of the street's houses? */
export const insideQuarter = (x, z) => HOUSES.some((h) => outlineRings(h).some((r) => pointInRing(r, x, z)) || h.parts.some((p) => solid(p) && pointInRing(p.ring, x, z)));

/**
 * A wall's frame from a segment (a, b) on a part's outline, turned so that it faces out of that part (its n leaving it:
 * over a lower part before it too)
 */
export function wallOut(house, a, b) {
  const F = wallFrame(a, b), o = onWall(F, F.len / 2, 0.4), i = onWall(F, F.len / 2, -0.4);
  const near = (r, p) => r.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 0.05);
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const own = house.parts.filter((p) => solid(p) && near(p.ring, a) && near(p.ring, b)).sort((p, q) => partTop(house, q, ...m) - partTop(house, p, ...m));
  // (it faces out of the highest part it belongs to: that part not before it, a solid part behind it)
  const all = house.parts.filter(solid), top = own.length ? own[0] : null;
  const ahead = top ? pointInRing(top.ring, ...o) : false, behind = all.some((p) => pointInRing(p.ring, ...i));
  if (top && pointInRing(top.ring, ...i) && !ahead) return F;
  if (top && ahead && !pointInRing(top.ring, ...i)) return wallFrame(b, a);
  return behind && !ahead && !all.some((p) => p !== top && pointInRing(p.ring, ...o) && !pointInRing(p.ring, ...i) && partTop(house, p, ...o) > partTop(house, top || p, ...m)) ? F : wallFrame(b, a);
}

/** The camera spots for a look at the houses (world [px, py, pz, tx, ty, tz]) */
export const VIEWS = {
  alp: [-5655, 285.7, 5640, -5695, 296.8, 5590],
  baerentalerstrasse: [-4005, -23.3, 5885, -4036, -19.1, 5852],
  hitzenboden: [-3975, 33.6, 5365, -4012, 31.1, 5420],
  hitzenbodenstrasse2: [-3800, 36.7, 5085, -3848, 32.5, 5038],
  aegertaweg: [-3860, -52.3, 5790, -3895, -44.5, 5750]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
