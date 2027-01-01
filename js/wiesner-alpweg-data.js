// The huts on the Wiesner Alp and the houses, farms and barns along the Riedweg, the Oberer and the Unterer Riedweg, the
// Eggaltiweg and the Hauptstrasse's west end in Wiesen (js/wiesner-alpweg.js), grouped by hamlet: the log huts and stables of the
// Wiesner Alp along its upper lane; a stable on the Rüggmadweg and a barn in the Chäscherliwald alone on the slopes; the
// farmhouse, the chalet and the barns of the Oberer Riedweg and the Eggaltiweg; the chalets and barns of Riedweg 35 to 45; the
// chalets and the cattle stable of the Unterer Riedweg; and the houses at Hauptstrasse 8 and 10: the round's buildings (wa-a …
// wa-zq) by hand in one module, with the huts, sheds and garages in no list that stood as blank boxes among them and a terrace
// slab the survey has at the ground taken out. Each its surveyed volumes, its roofs and its look.
// Pure data and frame maths, shared by the browser module and the tests.
//
// Sources: swissBUILDINGS3D (the tiles and batches named at each house): the outlines below are its walls at the ground
// (or its flat roofs' outlines, the walls under them), the pitched roofs its own triangles as the survey has them, heights
// in the world frame (y = m a.s.l. − 1558, js/davos-frame.js; x east, z south). Names, years and storeys from the Swiss
// building register.
// Photographs: Mapillary has no street view of any of these buildings. Web searches (one per named place): for the Wiesner Alp
// pictures of its huts (sure it is the alp: dark weathered log huts and a few new ones of honey-coloured logs on low rubble
// feet under grey metal roofs; which hut each shows cannot be told), taken for the alp's look; for Haus Manuela, Chalet Bär,
// Haus Claudio, Unterer Riedweg 6 and Oberer Riedweg 9 holiday flats' pictures of other houses round Wiesen, left out, but for
// a new chalet of larch on a white foot with garage doors, found again and again, taken for Riedweg 38 (the only new house
// here; not sure). The rest is built in the style of its hamlet: Walser farmhouses (a whitewashed ground floor under dark
// logs), chalets with a timber top storey, barns of dark boards on rubble feet, sheds of larch on concrete; each one's note
// says what is guessed.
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
    // A hut with a stable of 1999 at Wiesner Alpweg 32 (Hütte mit Stall, one storey in the register; Wiesner Alpweg 30
    // beside it) under a saddle roof (ridge 378.9; batch 5 of 11/1690/924, 49 m²). A web search for the Wiesner Alp found
    // pictures of its huts (which one each shows cannot be told), taken for the alp's look: a whitewashed rubble ground
    // floor under weathered logs, green shutters and a grey roof are guessed after the huts of the Wiesner Alp (about
    // 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small windows with shutters,
    // grey roofs of sheet metal.
    id: 'w215646894', name: 'the hut with stable at Wiesner Alpweg 32',
    exclude: [{ x: -9505.2, z: 9417.9, r: 3 }],
    floor: 370.8, storey: 3.23, base: 369.75, colour: C.stone, shutters: SHUTTERS.green, bay: 0.85, plinth: 0.35,
    timber: { from: 370.8, colour: C.greyLogs },
    winUpTo: 374.03,
    parts: [
      { ring: [[-9506.75, 9422.71], [-9500.96, 9420.49], [-9503.77, 9413.15], [-9509.56, 9415.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9508.22, 378.95, 9418.87, -9502.43, 378.95, 9416.65, -9503.2, 377.28, 9411.86],
        [-9503.2, 377.28, 9411.86, -9502.43, 378.95, 9416.65, -9501.5, 378.95, 9416.3],
        [-9501.5, 378.95, 9416.3, -9502.43, 378.95, 9416.65, -9499.67, 377.3, 9421.07],
        [-9502.43, 378.95, 9416.65, -9508.22, 378.95, 9418.87, -9499.67, 377.3, 9421.07],
        [-9499.67, 377.3, 9421.07, -9508.22, 378.95, 9418.87, -9507.33, 377.3, 9424],
        [-9507.33, 377.3, 9424, -9508.22, 378.95, 9418.87, -9509.16, 378.95, 9419.23],
        [-9509.16, 378.95, 9419.23, -9508.22, 378.95, 9418.87, -9510.86, 377.28, 9414.79],
        [-9508.22, 378.95, 9418.87, -9503.2, 377.28, 9411.86, -9510.86, 377.28, 9414.79]
      ]
    }],
    outline: [[-9506.75, 9422.71], [-9500.96, 9420.49], [-9503.77, 9413.15], [-9509.56, 9415.36]],
    doors: [
      { on: [[-9509.56, 9415.36], [-9506.75, 9422.71]], s: 3.93, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9504.5, 9416.48, 379.85]]
  },
  {
    // A hut of about 1900 at Wiesner Alpweg 30 (one storey; Wiesner Alpweg 28 beside it) under a saddle roof (ridge 379.9;
    // batch 4 of 11/1690/924, 47 m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows
    // cannot be told), taken for the alp's look: dark weathered logs on a low rubble foot after the huts of the Wiesner
    // Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small windows
    // with shutters, grey roofs of sheet metal, all guessed.
    id: 'w215646912', name: 'the hut at Wiesner Alpweg 30',
    exclude: [{ x: -9500.9, z: 9427.9, r: 3 }],
    floor: 371.82, storey: 3.12, base: 370.77, colour: C.stone, shutters: SHUTTERS.none, bay: 0.85, plinth: 0.35,
    timber: { from: 371.82, colour: C.logs },
    winUpTo: 374.94,
    parts: [
      { ring: [[-9503.34, 9432.13], [-9497, 9430.81], [-9498.47, 9423.75], [-9504.81, 9425.07]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9496.74, 379.87, 9427.16, -9497.72, 379.87, 9427.36, -9495.82, 378.02, 9431.59],
        [-9495.82, 378.02, 9431.59, -9497.72, 379.87, 9427.36, -9504.12, 378.02, 9433.31],
        [-9497.72, 379.87, 9427.36, -9504.06, 379.87, 9428.68, -9504.12, 378.02, 9433.31],
        [-9504.12, 378.02, 9433.31, -9504.06, 379.87, 9428.68, -9505.04, 379.87, 9428.89],
        [-9505.04, 379.87, 9428.89, -9504.06, 379.87, 9428.68, -9505.99, 378.02, 9424.3],
        [-9505.99, 378.02, 9424.3, -9504.06, 379.87, 9428.68, -9497.69, 378.02, 9422.57],
        [-9504.06, 379.87, 9428.68, -9497.72, 379.87, 9427.36, -9497.69, 378.02, 9422.57],
        [-9497.72, 379.87, 9427.36, -9496.74, 379.87, 9427.16, -9497.69, 378.02, 9422.57]
      ]
    }],
    outline: [[-9503.34, 9432.13], [-9497, 9430.81], [-9498.47, 9423.75], [-9504.81, 9425.07]],
    doors: [
      { on: [[-9504.81, 9425.07], [-9503.34, 9432.13]], s: 3.61, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9499.83, 9426.88, 380.77]]
  },
  {
    // A hut rebuilt in 2011 at Wiesner Alpweg 21 (one storey) under a saddle roof (ridge 382.1; batch 21 of 11/1690/924,
    // 57 m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows cannot be told), taken for
    // the alp's look: honey logs and brown shutters are guessed after the huts of the Wiesner Alp rebuilt of late in the
    // web's pictures (fresh honey-coloured logs on low rubble feet, small windows, grey roofs).
    id: 'w215646995', name: 'the hut at Wiesner Alpweg 21',
    exclude: [{ x: -9498.8, z: 9479.2, r: 3 }],
    floor: 371.95, storey: 2.65, base: 370.9, colour: C.stone, shutters: SHUTTERS.brown, bay: 0.85, plinth: 0.35,
    timber: { from: 371.95, colour: C.honeyLogs },
    winUpTo: 374.6,
    parts: [
      { ring: [[-9494.07, 9476.69], [-9500.35, 9474.12], [-9503.52, 9481.84], [-9497.23, 9484.41]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9504.82, 379.96, 9482.38, -9501.88, 382.11, 9477.84, -9502.8, 382.11, 9477.46],
        [-9502.8, 382.11, 9477.46, -9501.88, 382.11, 9477.84, -9500.89, 379.71, 9472.81],
        [-9500.89, 379.71, 9472.81, -9501.88, 382.11, 9477.84, -9492.76, 379.71, 9476.15],
        [-9501.88, 382.11, 9477.84, -9495.59, 382.11, 9480.42, -9492.76, 379.71, 9476.15],
        [-9492.76, 379.71, 9476.15, -9495.59, 382.11, 9480.42, -9494.67, 382.11, 9480.8],
        [-9494.67, 382.11, 9480.8, -9495.59, 382.11, 9480.42, -9496.69, 379.96, 9485.72],
        [-9495.59, 382.11, 9480.42, -9501.88, 382.11, 9477.84, -9496.69, 379.96, 9485.72],
        [-9501.88, 382.11, 9477.84, -9504.82, 379.96, 9482.38, -9496.69, 379.96, 9485.72]
      ]
    }],
    outline: [[-9494.07, 9476.69], [-9500.35, 9474.12], [-9503.52, 9481.84], [-9497.23, 9484.41]],
    doors: [
      { on: [[-9494.07, 9476.69], [-9500.35, 9474.12]], s: 3.39, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9500.3, 9479.46, 383.01]]
  },
  {
    // A hut rebuilt in 2011 at Wiesner Alpweg 20 (one storey) under a saddle roof (ridge 379.9; batch 18 of 11/1690/924,
    // 68 m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows cannot be told), taken for
    // the alp's look: honey logs and green shutters are guessed after the huts of the Wiesner Alp rebuilt of late in the
    // web's pictures (fresh honey-coloured logs on low rubble feet, small windows, grey roofs).
    id: 'w215646911', name: 'the hut at Wiesner Alpweg 20',
    exclude: [{ x: -9497.9, z: 9455.3, r: 3 }],
    floor: 371.79, storey: 2.92, base: 370.74, colour: C.stone, shutters: SHUTTERS.green, bay: 0.85, plinth: 0.35,
    timber: { from: 371.79, colour: C.honeyLogs },
    winUpTo: 374.71,
    parts: [
      { ring: [[-9494.36, 9449.82], [-9500.19, 9449.19], [-9501.44, 9460.78], [-9495.6, 9461.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9500.81, 379.91, 9454.99, -9494.98, 379.91, 9455.61, -9493.25, 377.81, 9448.93],
        [-9493.25, 377.81, 9448.93, -9494.98, 379.91, 9455.61, -9493.98, 379.91, 9455.72],
        [-9493.98, 379.91, 9455.72, -9494.98, 379.91, 9455.61, -9494.71, 377.67, 9462.5],
        [-9494.98, 379.91, 9455.61, -9500.81, 379.91, 9454.99, -9494.71, 377.67, 9462.5],
        [-9494.71, 377.67, 9462.5, -9500.81, 379.91, 9454.99, -9502.54, 377.67, 9461.66],
        [-9502.54, 377.67, 9461.66, -9500.81, 379.91, 9454.99, -9501.81, 379.91, 9454.88],
        [-9501.81, 379.91, 9454.88, -9500.81, 379.91, 9454.99, -9501.08, 377.81, 9448.09],
        [-9500.81, 379.91, 9454.99, -9493.25, 377.81, 9448.93, -9501.08, 377.81, 9448.09]
      ]
    }],
    outline: [[-9494.36, 9449.82], [-9500.19, 9449.19], [-9501.44, 9460.78], [-9495.6, 9461.4]],
    doors: [
      { on: [[-9501.44, 9460.78], [-9495.6, 9461.4]], s: 2.94, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9496.62, 9454.53, 380.81]]
  },
  {
    // A hut with a shed of 1999 at Wiesner Alpweg 22 (Hütte & Remise Alp, one storey) under a saddle roof (ridge 377.0;
    // batch 3 of 11/1690/924, 54 m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows
    // cannot be told), taken for the alp's look: grey weathered boards over a rubble foot and a wide door are guessed
    // after the huts of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low
    // rubble feet, small windows with shutters, grey roofs of sheet metal.
    id: 'w215646965', name: 'the hut and shed at Wiesner Alpweg 22',
    exclude: [{ x: -9487.5, z: 9436.8, r: 3 }],
    floor: 369.01, storey: 3.1, base: 367.96, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 372.11, colour: C.greyLogs },
    winUpTo: 372.11,
    parts: [
      { ring: [[-9489.61, 9441.58], [-9483.02, 9439.38], [-9485.47, 9432.03], [-9492.06, 9434.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9484.84, 375.21, 9430.77, -9484.2, 377.01, 9435.85, -9483.25, 377.01, 9435.53],
        [-9483.25, 377.01, 9435.53, -9484.2, 377.01, 9435.85, -9481.75, 375.19, 9440.01],
        [-9484.2, 377.01, 9435.85, -9490.79, 377.01, 9438.06, -9481.75, 375.19, 9440.01],
        [-9481.75, 375.19, 9440.01, -9490.79, 377.01, 9438.06, -9490.24, 375.19, 9442.85],
        [-9490.24, 375.19, 9442.85, -9490.79, 377.01, 9438.06, -9491.73, 377.01, 9438.37],
        [-9491.73, 377.01, 9438.37, -9490.79, 377.01, 9438.06, -9493.33, 375.21, 9433.61],
        [-9490.79, 377.01, 9438.06, -9484.2, 377.01, 9435.85, -9493.33, 375.21, 9433.61],
        [-9484.2, 377.01, 9435.85, -9484.84, 375.21, 9430.77, -9493.33, 375.21, 9433.61]
      ]
    }],
    outline: [[-9489.61, 9441.58], [-9483.02, 9439.38], [-9485.47, 9432.03], [-9492.06, 9434.24]],
    doors: [
      { on: [[-9492.06, 9434.24], [-9489.61, 9441.58]], s: 3.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9483.02, 9439.38], [-9485.47, 9432.03]], s: 3.87, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut rebuilt in 2011 at Wiesner Alpweg 14 (one storey) under a saddle roof (ridge 379.9; batch 26 of 11/1690/924,
    // 57 m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows cannot be told), taken for
    // the alp's look: honey logs and red shutters are guessed after the huts of the Wiesner Alp rebuilt of late in the
    // web's pictures (fresh honey-coloured logs on low rubble feet, small windows, grey roofs).
    id: 'w215646903', name: 'the hut at Wiesner Alpweg 14',
    exclude: [{ x: -9484.9, z: 9466.4, r: 3 }],
    floor: 370.18, storey: 2.65, base: 369.13, colour: C.stone, shutters: SHUTTERS.red, bay: 0.85, plinth: 0.35,
    timber: { from: 370.18, colour: C.honeyLogs },
    winUpTo: 372.83,
    parts: [
      { ring: [[-9481.24, 9462.59], [-9488.68, 9462.57], [-9488.69, 9470.27], [-9481.26, 9470.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9480.25, 379.87, 9466.5, -9481.25, 379.87, 9466.5, -9480.26, 377.69, 9471.29],
        [-9480.26, 377.69, 9471.29, -9481.25, 379.87, 9466.5, -9489.7, 377.69, 9471.27],
        [-9481.25, 379.87, 9466.5, -9488.68, 379.87, 9466.48, -9489.7, 377.69, 9471.27],
        [-9489.7, 377.69, 9471.27, -9488.68, 379.87, 9466.48, -9489.68, 379.87, 9466.48],
        [-9489.68, 379.87, 9466.48, -9488.68, 379.87, 9466.48, -9489.67, 377.69, 9461.57],
        [-9489.67, 377.69, 9461.57, -9488.68, 379.87, 9466.48, -9480.24, 377.69, 9461.59],
        [-9488.68, 379.87, 9466.48, -9481.25, 379.87, 9466.5, -9480.24, 377.69, 9461.59],
        [-9481.25, 379.87, 9466.5, -9480.25, 379.87, 9466.5, -9480.24, 377.69, 9461.59]
      ]
    }],
    outline: [[-9481.24, 9462.59], [-9488.68, 9462.57], [-9488.69, 9470.27], [-9481.26, 9470.28]],
    doors: [
      { on: [[-9488.69, 9470.27], [-9481.26, 9470.28]], s: 3.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9483.55, 9465.59, 380.77]]
  },
  {
    // A hut rebuilt in 2011 at Wiesner Alpweg 19 (one storey) under a saddle roof (ridge 380.3; batch 25 of 11/1690/924,
    // 52 m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows cannot be told), taken for
    // the alp's look: honey logs and green shutters are guessed after the huts of the Wiesner Alp rebuilt of late in the
    // web's pictures (fresh honey-coloured logs on low rubble feet, small windows, grey roofs).
    id: 'w215646917', name: 'the hut at Wiesner Alpweg 19',
    exclude: [{ x: -9486.3, z: 9492.4, r: 3 }],
    floor: 370.86, storey: 3.3, base: 369.81, colour: C.stone, shutters: SHUTTERS.green, bay: 0.85, plinth: 0.35,
    timber: { from: 370.86, colour: C.honeyLogs },
    winUpTo: 374.16,
    parts: [
      { ring: [[-9481.69, 9490.35], [-9487.99, 9487.6], [-9491, 9494.5], [-9484.7, 9497.25]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9490.42, 380.28, 9490.67, -9489.5, 380.28, 9491.07, -9488.5, 377.98, 9486.28],
        [-9489.5, 380.28, 9491.07, -9483.21, 380.28, 9493.82, -9488.5, 377.98, 9486.28],
        [-9488.5, 377.98, 9486.28, -9483.21, 380.28, 9493.82, -9480.37, 377.98, 9489.83],
        [-9480.37, 377.98, 9489.83, -9483.21, 380.28, 9493.82, -9482.29, 380.28, 9494.22],
        [-9482.29, 380.28, 9494.22, -9483.21, 380.28, 9493.82, -9484.19, 378.03, 9498.56],
        [-9484.19, 378.03, 9498.56, -9483.21, 380.28, 9493.82, -9492.31, 378.03, 9495.01],
        [-9483.21, 380.28, 9493.82, -9489.5, 380.28, 9491.07, -9492.31, 378.03, 9495.01],
        [-9489.5, 380.28, 9491.07, -9490.42, 380.28, 9490.67, -9492.31, 378.03, 9495.01]
      ]
    }],
    outline: [[-9481.69, 9490.35], [-9487.99, 9487.6], [-9491, 9494.5], [-9484.7, 9497.25]],
    doors: [
      { on: [[-9481.69, 9490.35], [-9487.99, 9487.6]], s: 3.44, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9487.93, 9492.74, 381.18]]
  },
  {
    // A hut of 1999 at Wiesner Alpweg 18 (Hütte, one storey) under a saddle roof (ridge 376.2; batch 17 of 11/1690/924, 55
    // m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows cannot be told), taken for
    // the alp's look: dark weathered logs on a low rubble foot after the huts of the Wiesner Alp (about 1925–1940 m) in
    // the web's pictures: log huts of dark weathered logs on low rubble feet, small windows with shutters, grey roofs of
    // sheet metal, all guessed.
    id: 'w215646945', name: 'the hut at Wiesner Alpweg 18',
    exclude: [{ x: -9476.7, z: 9447.9, r: 3 }],
    floor: 368.13, storey: 3.17, base: 367.08, colour: C.stone, shutters: SHUTTERS.none, bay: 0.85, plinth: 0.35,
    timber: { from: 368.13, colour: C.logs },
    winUpTo: 371.3,
    parts: [
      { ring: [[-9479.63, 9452.31], [-9472.04, 9450.23], [-9473.88, 9443.53], [-9481.47, 9445.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9480.33, 374.47, 9453.54, -9480.61, 376.21, 9448.74, -9481.57, 376.21, 9449],
        [-9481.57, 376.21, 9449, -9480.61, 376.21, 9448.74, -9482.7, 374.49, 9444.92],
        [-9480.61, 376.21, 9448.74, -9473.03, 376.21, 9446.66, -9482.7, 374.49, 9444.92],
        [-9482.7, 374.49, 9444.92, -9473.03, 376.21, 9446.66, -9473.18, 374.49, 9442.3],
        [-9473.18, 374.49, 9442.3, -9473.03, 376.21, 9446.66, -9472.06, 376.21, 9446.39],
        [-9472.06, 376.21, 9446.39, -9473.03, 376.21, 9446.66, -9470.81, 374.47, 9450.93],
        [-9473.03, 376.21, 9446.66, -9480.61, 376.21, 9448.74, -9470.81, 374.47, 9450.93],
        [-9480.61, 376.21, 9448.74, -9480.33, 374.47, 9453.54, -9470.81, 374.47, 9450.93]
      ]
    }],
    outline: [[-9479.63, 9452.31], [-9472.04, 9450.23], [-9473.88, 9443.53], [-9481.47, 9445.62]],
    doors: [
      { on: [[-9481.47, 9445.62], [-9479.63, 9452.31]], s: 3.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9478, 9448.95, 377.11]]
  },
  {
    // A hut rebuilt in 2011 at Wiesner Alpweg 12 (one storey) under a saddle roof (ridge 377.3; batch 22 of 11/1690/924,
    // 66 m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows cannot be told), taken for
    // the alp's look: honey logs and brown shutters are guessed after the huts of the Wiesner Alp rebuilt of late in the
    // web's pictures (fresh honey-coloured logs on low rubble feet, small windows, grey roofs).
    id: 'w215646973', name: 'the hut at Wiesner Alpweg 12',
    exclude: [{ x: -9470.4, z: 9471, r: 3 }],
    floor: 367.81, storey: 3.3, base: 366.76, colour: C.stone, shutters: SHUTTERS.brown, bay: 0.85, plinth: 0.35,
    timber: { from: 367.81, colour: C.honeyLogs },
    winUpTo: 371.11,
    parts: [
      { ring: [[-9474.53, 9475.1], [-9466.42, 9475.1], [-9466.42, 9466.95], [-9474.53, 9466.95]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9475.28, 374.92, 9475.85, -9474.53, 377.31, 9471.29, -9475.28, 377.31, 9471.3],
        [-9475.28, 377.31, 9471.3, -9474.53, 377.31, 9471.29, -9475.28, 374.92, 9466.2],
        [-9474.53, 377.31, 9471.29, -9466.42, 377.31, 9471.29, -9475.28, 374.92, 9466.2],
        [-9475.28, 374.92, 9466.2, -9466.42, 377.31, 9471.29, -9465.67, 374.92, 9466.2],
        [-9465.67, 374.92, 9466.2, -9466.42, 377.31, 9471.29, -9465.67, 377.31, 9471.29],
        [-9465.67, 377.31, 9471.29, -9466.42, 377.31, 9471.29, -9465.67, 374.92, 9475.85],
        [-9466.42, 377.31, 9471.29, -9474.53, 377.31, 9471.29, -9465.67, 374.92, 9475.85],
        [-9474.53, 377.31, 9471.29, -9475.28, 374.92, 9475.85, -9465.67, 374.92, 9475.85]
      ]
    }],
    outline: [[-9474.53, 9475.1], [-9466.42, 9475.1], [-9466.42, 9466.95], [-9474.53, 9466.95]],
    doors: [
      { on: [[-9474.53, 9475.1], [-9466.42, 9475.1]], s: 4.06, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9471.92, 9472.2, 378.21]]
  },
  {
    // A hut of about 1900 at Wiesner Alpweg 15 (one storey; Wiesner Alpweg 11.1 beside it) under a saddle roof (ridge
    // 377.3; batch 9 of 11/1690/924, 58 m²). A web search for the Wiesner Alp found pictures of its huts (which one each
    // shows cannot be told), taken for the alp's look: dark weathered logs on a low rubble foot after the huts of the
    // Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small
    // windows with shutters, grey roofs of sheet metal, all guessed.
    id: 'w215646962', name: 'the hut at Wiesner Alpweg 15',
    exclude: [{ x: -9468.4, z: 9497.4, r: 3 }],
    floor: 368.56, storey: 3.3, base: 367.51, colour: C.stone, shutters: SHUTTERS.green, bay: 0.85, plinth: 0.35,
    timber: { from: 368.56, colour: C.logs },
    winUpTo: 371.86,
    parts: [
      { ring: [[-9471.06, 9502.25], [-9464.54, 9501.24], [-9465.87, 9492.62], [-9472.4, 9493.63]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9465.45, 375.77, 9492.05, -9465.19, 377.26, 9497.02, -9464.7, 377.26, 9496.95],
        [-9464.7, 377.26, 9496.95, -9465.19, 377.26, 9497.02, -9463.97, 375.43, 9501.66],
        [-9463.97, 375.43, 9501.66, -9465.19, 377.26, 9497.02, -9471.48, 375.43, 9502.82],
        [-9465.19, 377.26, 9497.02, -9471.72, 377.26, 9498.03, -9471.48, 375.43, 9502.82],
        [-9471.48, 375.43, 9502.82, -9471.72, 377.26, 9498.03, -9472.21, 377.26, 9498.11],
        [-9472.21, 377.26, 9498.11, -9471.72, 377.26, 9498.03, -9472.97, 375.77, 9493.21],
        [-9471.72, 377.26, 9498.03, -9465.19, 377.26, 9497.02, -9472.97, 375.77, 9493.21],
        [-9465.19, 377.26, 9497.02, -9465.45, 375.77, 9492.05, -9472.97, 375.77, 9493.21]
      ]
    }],
    outline: [[-9471.06, 9502.25], [-9464.54, 9501.24], [-9465.87, 9492.62], [-9472.4, 9493.63]],
    doors: [
      { on: [[-9465.87, 9492.62], [-9472.4, 9493.63]], s: 3.3, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9467.47, 9496.47, 378.16]]
  },
  {
    // A hut of about 1900 at Wiesner Alpweg 16 (one storey) under a saddle roof (ridge 375.3; batch 10 of 11/1690/924, 59
    // m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows cannot be told), taken for
    // the alp's look: grey weathered boards over a rubble foot and a hay door are guessed after the huts of the Wiesner
    // Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small windows
    // with shutters, grey roofs of sheet metal.
    id: 'w215646955', name: 'the hut at Wiesner Alpweg 16',
    exclude: [{ x: -9463.5, z: 9454.5, r: 3 }],
    floor: 366.57, storey: 3.2, base: 365.52, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 369.77, colour: C.greyLogs },
    winUpTo: 369.77,
    parts: [
      { ring: [[-9465.7, 9459.52], [-9458.87, 9457.34], [-9461.37, 9449.52], [-9468.2, 9451.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9466.86, 375.27, 9455.9, -9460.03, 375.27, 9453.71, -9461.05, 373.11, 9448.89],
        [-9461.05, 373.11, 9448.89, -9460.03, 375.27, 9453.71, -9459.55, 375.27, 9453.56],
        [-9459.55, 375.27, 9453.56, -9460.03, 375.27, 9453.71, -9458.24, 373.11, 9457.66],
        [-9460.03, 375.27, 9453.71, -9466.86, 375.27, 9455.9, -9458.24, 373.11, 9457.66],
        [-9458.24, 373.11, 9457.66, -9466.86, 375.27, 9455.9, -9466.03, 373.11, 9460.15],
        [-9466.03, 373.11, 9460.15, -9466.86, 375.27, 9455.9, -9467.34, 375.27, 9456.05],
        [-9467.34, 375.27, 9456.05, -9466.86, 375.27, 9455.9, -9468.83, 373.11, 9451.38],
        [-9466.86, 375.27, 9455.9, -9461.05, 373.11, 9448.89, -9468.83, 373.11, 9451.38]
      ]
    }],
    outline: [[-9465.7, 9459.52], [-9458.87, 9457.34], [-9461.37, 9449.52], [-9468.2, 9451.7]],
    doors: [
      { on: [[-9468.2, 9451.7], [-9465.7, 9459.52]], s: 4.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9458.87, 9457.34], [-9461.37, 9449.52]], s: 4.1, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut with a stable at Wiesner Alpweg 10 (Hütte und Stall) under a saddle roof (ridge 375.7; batch 16 of
    // 11/1690/924, 55 m²). A web search for the Wiesner Alp found pictures of its huts (which one each shows cannot be
    // told), taken for the alp's look: grey weathered boards over a rubble foot and a hay door are guessed after the huts
    // of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet,
    // small windows with shutters, grey roofs of sheet metal.
    id: 'w215646992', name: 'the hut and stable at Wiesner Alpweg 10',
    exclude: [{ x: -9456, z: 9465.2, r: 3 }],
    floor: 365.7, storey: 2.65, base: 364.65, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 368.35, colour: C.greyLogs },
    winUpTo: 368.35,
    parts: [
      { ring: [[-9458.1, 9470.16], [-9451.61, 9468.16], [-9454.01, 9460.4], [-9460.49, 9462.4]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9458.43, 373.19, 9470.78, -9459.36, 375.66, 9466.09, -9459.83, 375.66, 9466.23],
        [-9459.83, 375.66, 9466.23, -9459.36, 375.66, 9466.09, -9461.12, 373.71, 9462.07],
        [-9459.36, 375.66, 9466.09, -9452.87, 375.66, 9464.08, -9461.12, 373.71, 9462.07],
        [-9461.12, 373.71, 9462.07, -9452.87, 375.66, 9464.08, -9453.68, 373.71, 9459.77],
        [-9453.68, 373.71, 9459.77, -9452.87, 375.66, 9464.08, -9452.39, 375.66, 9463.94],
        [-9452.39, 375.66, 9463.94, -9452.87, 375.66, 9464.08, -9450.98, 373.19, 9468.49],
        [-9452.87, 375.66, 9464.08, -9459.36, 375.66, 9466.09, -9450.98, 373.19, 9468.49],
        [-9459.36, 375.66, 9466.09, -9458.43, 373.19, 9470.78, -9450.98, 373.19, 9468.49]
      ]
    }],
    outline: [[-9458.1, 9470.16], [-9451.61, 9468.16], [-9454.01, 9460.4], [-9460.49, 9462.4]],
    doors: [
      { on: [[-9460.49, 9462.4], [-9458.1, 9470.16]], s: 4.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9451.61, 9468.16], [-9454.01, 9460.4]], s: 4.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A stable at Rüggmadweg 10 on the alp's lower meadows (one storey) under a low saddle roof (ridge 384.4; batch 0 of
    // 11/1691/921, 71 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // grey weathered boards over a rubble foot and a hay door are guessed after the huts of the Wiesner Alp (about
    // 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small windows with shutters,
    // grey roofs of sheet metal.
    id: 'w422917302', name: 'the stable at Rüggmadweg 10',
    exclude: [{ x: -9404.9, z: 9802.5, r: 3 }],
    floor: 377.15, storey: 3.05, base: 376.1, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 380.2, colour: C.greyLogs },
    winUpTo: 380.2,
    parts: [
      { ring: [[-9401.6, 9796.98], [-9402.14, 9808.44], [-9408.35, 9808.15], [-9407.81, 9796.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9402.14, 384.44, 9808.44, -9401.6, 383.61, 9796.98, -9408.35, 384.44, 9808.15],
        [-9408.35, 384.44, 9808.15, -9401.6, 383.61, 9796.98, -9407.81, 383.61, 9796.69]
      ]
    }],
    outline: [[-9401.6, 9796.98], [-9402.14, 9808.44], [-9408.35, 9808.15], [-9407.81, 9796.69]],
    doors: [
      { on: [[-9407.81, 9796.69], [-9408.35, 9808.15]], s: 5.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9402.14, 9808.44], [-9401.6, 9796.98]], s: 5.74, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of about 1900 at Chäscherliwaldweg 9 in the forest's clearing (one storey) under a saddle roof (ridge 52.1;
    // batch 1 of 11/1694/926, 52 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): dark boards over a rubble foot and a hay door are guessed after the barns on the meadows round Wiesen.
    id: 'w944370015', name: 'the barn at Chäscherliwaldweg 9',
    exclude: [{ x: -8922.4, z: 9160.6, r: 3 }],
    floor: 43.32, storey: 3.14, base: 42.27, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 46.46, colour: C.barn },
    winUpTo: 46.46,
    parts: [
      { ring: [[-8920.62, 9165.49], [-8918.11, 9157.73], [-8924.23, 9155.76], [-8926.73, 9163.52]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8921.23, 52.09, 9156.73, -8923.73, 52.09, 9164.49, -8917.49, 49.68, 9157.41],
        [-8917.49, 49.68, 9157.41, -8923.73, 52.09, 9164.49, -8920.3, 49.68, 9166.12],
        [-8920.3, 49.68, 9166.12, -8923.73, 52.09, 9164.49, -8923.88, 52.09, 9164.96],
        [-8923.88, 52.09, 9164.96, -8923.73, 52.09, 9164.49, -8927.36, 49.63, 9163.84],
        [-8927.36, 49.63, 9163.84, -8923.73, 52.09, 9164.49, -8924.55, 49.63, 9155.13],
        [-8923.73, 52.09, 9164.49, -8921.23, 52.09, 9156.73, -8924.55, 49.63, 9155.13],
        [-8924.55, 49.63, 9155.13, -8921.23, 52.09, 9156.73, -8921.07, 52.09, 9156.25],
        [-8921.23, 52.09, 9156.73, -8917.49, 49.68, 9157.41, -8921.07, 52.09, 9156.25]
      ]
    }],
    outline: [[-8920.62, 9165.49], [-8918.11, 9157.73], [-8924.23, 9155.76], [-8926.73, 9163.52]],
    doors: [
      { on: [[-8920.62, 9165.49], [-8918.11, 9157.73]], s: 4.08, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A farmhouse of about 1900 at Oberer Riedweg 9 (Einfamilienhaus in the register, two storeys; batch 0 of 11/1694/916,
    // 91 m²), the survey's block (eaves 14.0, a low roof to 16.7 over it) under a saddle roof of its height. No photograph
    // shows it for sure (Mapillary has no views here; the web search for its name or address found other houses): a
    // whitewashed ground floor under dark logs, green shutters and a carved balcony are guessed after the old farmhouses
    // and barns of the Oberer Riedweg and the Eggaltiweg above the village (Walser houses of whitewashed stone and dark
    // logs, barns of dark boards on rubble feet).
    id: 'w317335998', name: 'the farmhouse at Oberer Riedweg 9',
    exclude: [{ x: -8831.9, z: 10277.8, r: 3 }],
    floor: 5.97, storey: 2.66, base: 4.92, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 8.63, colour: C.logs },
    parts: [
      { ring: [[-8832.93, 10271.1], [-8838.72, 10277.09], [-8830.9, 10284.65], [-8825.11, 10278.66]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8832.94, 14.08, 10270.53, -8824.54, 14.08, 10278.65, -8827.72, 16.6, 10281.93],
        [-8832.94, 14.08, 10270.53, -8827.72, 16.6, 10281.93, -8836.11, 16.6, 10273.82],
        [-8830.89, 14.08, 10285.22, -8839.29, 14.08, 10277.1, -8836.11, 16.6, 10273.82],
        [-8830.89, 14.08, 10285.22, -8836.11, 16.6, 10273.82, -8827.72, 16.6, 10281.93]
      ]
    }],
    outline: [[-8832.93, 10271.1], [-8838.72, 10277.09], [-8830.9, 10284.65], [-8825.11, 10278.66]],
    balconies: [
      { on: [[-8830.9, 10284.65], [-8825.11, 10278.66]], s0: 0.5, s1: 7.75, floors: [8.63, 11.29], depth: 1.1, rail: 'carved' }
    ],
    doors: [
      { on: [[-8832.93, 10271.1], [-8838.72, 10277.09]], s: 4.17, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8830.03, 10278.44, 17.5]]
  },
  {
    // A barn of about 1900 at Oberer Riedweg 5.1 under a saddle roof (ridge 0.3; batch 0 of 11/1694/915, 38 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the old farmhouses and barns of the Oberer Riedweg and the Eggaltiweg above
    // the village (Walser houses of whitewashed stone and dark logs, barns of dark boards on rubble feet).
    id: 'w317335997', name: 'the barn at Oberer Riedweg 5.1',
    exclude: [{ x: -8829.6, z: 10351.8, r: 3 }],
    floor: -10.28, storey: 2.98, base: -11.33, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -7.3, colour: C.barn },
    winUpTo: -7.3,
    parts: [
      { ring: [[-8834.65, 10351.4], [-8830.95, 10355.35], [-8825.9, 10350.6], [-8829.65, 10346.65]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8826.25, 0.25, 10355.01, -8828.32, 0.25, 10352.87, -8829.36, -1.23, 10358.39],
        [-8829.36, -1.23, 10358.39, -8828.32, 0.25, 10352.87, -8836.01, -1.22, 10351.49],
        [-8828.32, 0.25, 10352.87, -8832.08, 0.25, 10348.96, -8836.01, -1.22, 10351.49],
        [-8836.01, -1.22, 10351.49, -8832.08, 0.25, 10348.96, -8832.71, 0.25, 10348.31],
        [-8832.71, 0.25, 10348.31, -8832.08, 0.25, 10348.96, -8829.5, -1.37, 10345.22],
        [-8832.08, 0.25, 10348.96, -8828.32, 0.25, 10352.87, -8829.5, -1.37, 10345.22],
        [-8829.5, -1.37, 10345.22, -8828.32, 0.25, 10352.87, -8823.23, -1.37, 10351.73],
        [-8828.32, 0.25, 10352.87, -8826.25, 0.25, 10355.01, -8823.23, -1.37, 10351.73]
      ]
    }],
    outline: [[-8834.65, 10351.4], [-8830.95, 10355.35], [-8825.9, 10350.6], [-8829.65, 10346.65]],
    doors: [
      { on: [[-8829.65, 10346.65], [-8834.65, 10351.4]], s: 3.45, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8830.95, 10355.35], [-8825.9, 10350.6]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Oberer Riedweg 7 (two storeys) under a saddle roof (ridge 7.2; batch 1 of 11/1694/916, 86 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under a
    // storey of dark logs, green shutters and a timber balcony to the valley are guessed after the old farmhouses and
    // barns of the Oberer Riedweg and the Eggaltiweg above the village (Walser houses of whitewashed stone and dark logs,
    // barns of dark boards on rubble feet).
    id: 'w317335999', name: 'the house at Oberer Riedweg 7',
    exclude: [{ x: -8797.2, z: 10265.5, r: 3 }],
    floor: -3.44, storey: 3.03, base: -4.49, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: 2.62, colour: C.logs },
    parts: [
      { ring: [[-8795.9, 10272.07], [-8790.52, 10266.29], [-8798.16, 10258.9], [-8803.83, 10264.68]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8801.56, 7.24, 10267.48, -8801.22, 7.24, 10267.11, -8804.55, 6.24, 10264.7],
        [-8804.55, 6.24, 10264.7, -8801.22, 7.24, 10267.11, -8798.17, 6.3, 10258.2],
        [-8801.22, 7.24, 10267.11, -8795.75, 7.24, 10261.24, -8798.17, 6.3, 10258.2],
        [-8798.17, 6.3, 10258.2, -8795.75, 7.24, 10261.24, -8795.4, 7.24, 10260.87],
        [-8795.4, 7.24, 10260.87, -8795.75, 7.24, 10261.24, -8789.82, 5.91, 10266.28],
        [-8795.75, 7.24, 10261.24, -8801.22, 7.24, 10267.11, -8789.82, 5.91, 10266.28],
        [-8789.82, 5.91, 10266.28, -8801.22, 7.24, 10267.11, -8795.88, 5.91, 10272.78],
        [-8801.22, 7.24, 10267.11, -8801.56, 7.24, 10267.48, -8795.88, 5.91, 10272.78]
      ]
    }],
    outline: [[-8795.9, 10272.07], [-8790.52, 10266.29], [-8798.16, 10258.9], [-8803.83, 10264.68]],
    balconies: [
      { on: [[-8795.9, 10272.07], [-8790.52, 10266.29]], s0: 0.5, s1: 7.25, floors: [-0.41, 2.62], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8798.16, 10258.9], [-8803.83, 10264.68]], s: 4.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8798.75, 10265.78, 8.14]]
  },
  {
    // A flat-roofed garage below the house of flats at Riedweg 35 (OpenStreetMap's w1531561370, no address in the
    // register; batch 18 of 11/1695/914, 64 m², roof −71.4), dug into the slope. No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): white render and two garage doors are guessed.
    id: 'w1531561370', name: 'the garage below Riedweg 35',
    exclude: [{ x: -8725.4, z: 10475.9, r: 3 }],
    floor: -76.82, storey: 2.65, base: -77.87, colour: C.white, shutters: SHUTTERS.dark, bay: 1.6, plinth: 0.35,
    winUpTo: -74.17,
    parts: [
      { ring: [[-8728.82, 10481.23], [-8731.71, 10476.18], [-8722.16, 10470.7], [-8719.15, 10475.68]], top: -71.38 }
    ],
    roofs: [],
    outline: [[-8728.82, 10481.23], [-8731.71, 10476.18], [-8722.16, 10470.7], [-8719.15, 10475.68]],
    doors: [
      { on: [[-8728.82, 10481.23], [-8719.15, 10475.68]], s: 2.79, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true },
      { on: [[-8728.82, 10481.23], [-8719.15, 10475.68]], s: 8.36, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house of flats at Riedweg 35 (four storeys in the register) under a saddle roof (ridge −61.7; batch 17 of
    // 11/1695/914, 140 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // white render under a storey of larch boards, brown shutters and timber balconies to the valley are guessed after the
    // chalets of the 1960s to today along the Riedweg and the Unterer Riedweg above the village (render under larch boards
    // or dark logs, timber balconies to the valley).
    id: 'w317335995', name: 'the house of flats at Riedweg 35',
    exclude: [{ x: -8715.1, z: 10469.3, r: 3 }],
    floor: -76.64, storey: 3.07, base: -77.69, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -67.43, colour: C.larch },
    parts: [
      { ring: [[-8718.21, 10477.24], [-8706.61, 10470.24], [-8711.96, 10461.37], [-8723.56, 10468.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8705.24, -64.33, 10470.58, -8712.33, -61.68, 10473.69, -8711.82, -61.68, 10474.54],
        [-8711.82, -61.68, 10474.54, -8712.33, -61.68, 10473.69, -8718.55, -64.33, 10478.61],
        [-8712.33, -61.68, 10473.69, -8717.68, -61.68, 10464.82, -8718.55, -64.33, 10478.61],
        [-8718.55, -64.33, 10478.61, -8717.68, -61.68, 10464.82, -8724.93, -64.33, 10468.03],
        [-8724.93, -64.33, 10468.03, -8717.68, -61.68, 10464.82, -8718.2, -61.68, 10463.97],
        [-8718.2, -61.68, 10463.97, -8717.68, -61.68, 10464.82, -8711.62, -64.33, 10460],
        [-8717.68, -61.68, 10464.82, -8712.33, -61.68, 10473.69, -8711.62, -64.33, 10460],
        [-8712.33, -61.68, 10473.69, -8705.24, -64.33, 10470.58, -8711.62, -64.33, 10460]
      ]
    }],
    outline: [[-8718.21, 10477.24], [-8706.61, 10470.24], [-8711.96, 10461.37], [-8723.56, 10468.37]],
    balconies: [
      { on: [[-8718.21, 10477.24], [-8706.61, 10470.24]], s0: 0.5, s1: 13, floors: [-73.57, -70.5, -67.43], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8718.21, 10477.24], [-8706.61, 10470.24]], s: 6.77, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8713.28, 10470.38, -60.78]]
  },
  {
    // A barn of about 1900 at Oberer Riedweg 6.1 under a saddle roof (ridge −23.5; batch 1 of 11/1695/916, 51 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the old farmhouses and barns of the Oberer Riedweg and the Eggaltiweg above
    // the village (Walser houses of whitewashed stone and dark logs, barns of dark boards on rubble feet).
    id: 'w317335996', name: 'the barn at Oberer Riedweg 6.1',
    exclude: [{ x: -8712.7, z: 10286.4, r: 3 }],
    floor: -33.75, storey: 2.8, base: -34.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -30.95, colour: C.barn },
    winUpTo: -30.95,
    parts: [
      { ring: [[-8718.95, 10286.4], [-8713.05, 10290.5], [-8709, 10284.65], [-8714.85, 10280.55]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8711.06, -23.75, 10287.62, -8710.23, -24.23, 10286.43, -8716.99, -23.52, 10283.61],
        [-8716.99, -23.52, 10283.61, -8710.23, -24.23, 10286.43, -8713.77, -24.8, 10281.3],
        [-8713.77, -24.8, 10281.3, -8710.23, -24.23, 10286.43, -8705.44, -25.49, 10285.92],
        [-8705.44, -25.49, 10285.92, -8710.23, -24.23, 10286.43, -8707.95, -23.86, 10289.72],
        [-8710.23, -24.23, 10286.43, -8711.06, -23.75, 10287.62, -8707.95, -23.86, 10289.72],
        [-8707.95, -23.86, 10289.72, -8711.06, -23.75, 10287.62, -8710.68, -25.41, 10293.21],
        [-8711.06, -23.75, 10287.62, -8716.99, -23.52, 10283.61, -8710.68, -25.41, 10293.21],
        [-8720.11, -24.95, 10286.42, -8710.68, -25.41, 10293.21, -8717.67, -23.5, 10283.15],
        [-8710.68, -25.41, 10293.21, -8716.99, -23.52, 10283.61, -8717.67, -23.5, 10283.15],
        [-8717.67, -23.5, 10283.15, -8716.99, -23.52, 10283.61, -8714.85, -24.97, 10279.74],
        [-8716.99, -23.52, 10283.61, -8713.77, -24.8, 10281.3, -8714.85, -24.97, 10279.74],
        [-8713.77, -24.8, 10281.3, -8705.44, -25.49, 10285.92, -8714.85, -24.97, 10279.74]
      ]
    }],
    outline: [[-8718.95, 10286.4], [-8713.05, 10290.5], [-8709, 10284.65], [-8714.85, 10280.55]],
    doors: [
      { on: [[-8714.85, 10280.55], [-8718.95, 10286.4]], s: 3.57, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8718.95, 10286.4], [-8713.05, 10290.5]], s: 3.59, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of about 1900 at Riedweg 37.1 under a saddle roof (ridge −58.8; batch 9 of 11/1695/915, 33 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the old farmhouses and barns of the Oberer Riedweg and the Eggaltiweg above the village
    // (Walser houses of whitewashed stone and dark logs, barns of dark boards on rubble feet).
    id: 'w317335994', name: 'the barn at Riedweg 37.1',
    exclude: [{ x: -8707.9, z: 10441.7, r: 3 }],
    floor: -68.65, storey: 2.78, base: -69.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -65.87, colour: C.barn },
    winUpTo: -65.87,
    parts: [
      { ring: [[-8707.97, 10445.75], [-8703.89, 10441.88], [-8707.9, 10437.65], [-8711.98, 10441.51]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8710.64, -58.83, 10444.38, -8709.91, -58.83, 10443.7, -8713.39, -60.3, 10441.47],
        [-8713.39, -60.3, 10441.47, -8709.91, -58.83, 10443.7, -8707.86, -60.3, 10436.23],
        [-8709.91, -58.83, 10443.7, -8705.83, -58.83, 10439.83, -8707.86, -60.3, 10436.23],
        [-8707.86, -60.3, 10436.23, -8705.83, -58.83, 10439.83, -8705.1, -58.83, 10439.14],
        [-8705.1, -58.83, 10439.14, -8705.83, -58.83, 10439.83, -8702.47, -60.35, 10441.92],
        [-8705.83, -58.83, 10439.83, -8709.91, -58.83, 10443.7, -8702.47, -60.35, 10441.92],
        [-8702.47, -60.35, 10441.92, -8709.91, -58.83, 10443.7, -8708.01, -60.35, 10447.16],
        [-8709.91, -58.83, 10443.7, -8710.64, -58.83, 10444.38, -8708.01, -60.35, 10447.16]
      ]
    }],
    outline: [[-8707.97, 10445.75], [-8703.89, 10441.88], [-8707.9, 10437.65], [-8711.98, 10441.51]],
    doors: [
      { on: [[-8707.97, 10445.75], [-8703.89, 10441.88]], s: 2.81, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of about 1900 at Riedweg 39.1 under a saddle roof (ridge −54.1; batch 10 of 11/1695/915, 39 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the old farmhouses and barns of the Oberer Riedweg and the Eggaltiweg above
    // the village (Walser houses of whitewashed stone and dark logs, barns of dark boards on rubble feet).
    id: 'w317335987', name: 'the barn at Riedweg 39.1',
    exclude: [{ x: -8690.7, z: 10403.2, r: 3 }],
    floor: -63.73, storey: 2.7, base: -64.78, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -61.03, colour: C.barn },
    winUpTo: -61.03,
    parts: [
      { ring: [[-8686.32, 10403.12], [-8690.71, 10398.83], [-8695.11, 10403.5], [-8690.64, 10407.71]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8690.71, -55.62, 10397.43, -8692.78, -54.07, 10401.02, -8684.91, -55.56, 10403.09],
        [-8692.78, -54.07, 10401.02, -8688.31, -54.07, 10405.24, -8684.91, -55.56, 10403.09],
        [-8684.91, -55.56, 10403.09, -8688.31, -54.07, 10405.24, -8687.58, -54.07, 10405.92],
        [-8687.58, -54.07, 10405.92, -8688.31, -54.07, 10405.24, -8690.6, -55.62, 10409.12],
        [-8688.31, -54.07, 10405.24, -8692.78, -54.07, 10401.02, -8690.6, -55.62, 10409.12],
        [-8690.6, -55.62, 10409.12, -8692.78, -54.07, 10401.02, -8696.52, -55.62, 10403.54],
        [-8696.52, -55.62, 10403.54, -8692.78, -54.07, 10401.02, -8693.51, -54.07, 10400.34],
        [-8692.78, -54.07, 10401.02, -8690.71, -55.62, 10397.43, -8693.51, -54.07, 10400.34],
        [-8693.51, -54.07, 10400.34, -8690.71, -55.62, 10397.43, -8690.74, -55.62, 10397.4]
      ]
    }],
    outline: [[-8686.32, 10403.12], [-8690.71, 10398.83], [-8695.11, 10403.5], [-8690.64, 10407.71]],
    doors: [
      { on: [[-8690.71, 10398.83], [-8695.11, 10403.5]], s: 3.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1964 at Riedweg 37 (two storeys) under a saddle roof (ridge −65.8; batch 16 of 11/1695/914, 107 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): cream render under a
    // storey of dark logs, brown shutters and timber balconies to the valley are guessed after the chalets of the 1960s to
    // today along the Riedweg and the Unterer Riedweg above the village (render under larch boards or dark logs, timber
    // balconies to the valley).
    id: 'w317335993', name: 'the house at Riedweg 37',
    exclude: [{ x: -8686.9, z: 10445, r: 3 }],
    floor: -76.5, storey: 2.7, base: -77.55, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -71.1, colour: C.logs },
    parts: [
      { ring: [[-8679.63, 10445.78], [-8686.73, 10437.72], [-8694.27, 10444.15], [-8687.24, 10452.28]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8687.35, -68.34, 10453.69, -8690.75, -65.76, 10448.22, -8691.51, -65.76, 10448.87],
        [-8691.51, -65.76, 10448.87, -8690.75, -65.76, 10448.22, -8695.68, -68.48, 10444.04],
        [-8695.68, -68.48, 10444.04, -8690.75, -65.76, 10448.22, -8686.63, -68.48, 10436.32],
        [-8690.75, -65.76, 10448.22, -8683.17, -65.76, 10441.76, -8686.63, -68.48, 10436.32],
        [-8686.63, -68.48, 10436.32, -8683.17, -65.76, 10441.76, -8682.41, -65.76, 10441.11],
        [-8678.21, -68.33, 10445.87, -8682.41, -65.76, 10441.11, -8679.63, -67.93, 10445.78],
        [-8682.41, -65.76, 10441.11, -8683.17, -65.76, 10441.76, -8679.63, -67.93, 10445.78],
        [-8683.17, -65.76, 10441.76, -8690.75, -65.76, 10448.22, -8679.63, -67.93, 10445.78],
        [-8690.75, -65.76, 10448.22, -8687.35, -68.34, 10453.69, -8679.63, -67.93, 10445.78],
        [-8679.63, -67.93, 10445.78, -8687.35, -68.34, 10453.69, -8678.22, -68.33, 10445.87],
        [-8678.22, -68.33, 10445.87, -8687.35, -68.34, 10453.69, -8678.2, -68.34, 10445.88]
      ]
    }],
    outline: [[-8679.63, 10445.78], [-8686.73, 10437.72], [-8694.27, 10444.15], [-8687.24, 10452.28]],
    balconies: [
      { on: [[-8687.24, 10452.28], [-8679.63, 10445.78]], s0: 0.5, s1: 9.5, floors: [-73.8, -71.1], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8687.24, 10452.28], [-8679.63, 10445.78]], s: 5, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8687.74, 10446.84, -64.86]]
  },
  {
    // A barn of about 1900 at Eggaltiweg 2.2 under a saddle roof (ridge 7.4; batch 0 of 11/1695/918, 38 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the old farmhouses and barns of the Oberer Riedweg and the Eggaltiweg above the village
    // (Walser houses of whitewashed stone and dark logs, barns of dark boards on rubble feet).
    id: 'w314831966', name: 'the barn at Eggaltiweg 2.2',
    exclude: [{ x: -8684.9, z: 10091.8, r: 3 }],
    floor: -2.75, storey: 2.84, base: -3.8, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 0.09, colour: C.barn },
    winUpTo: 0.09,
    parts: [
      { ring: [[-8689.75, 10089.95], [-8686.3, 10094.9], [-8681.15, 10091.3], [-8684.6, 10086.35]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8683.77, 7.36, 10093.13, -8687.29, 7.36, 10088.23, -8691.47, 5.88, 10089.91],
        [-8691.47, 5.88, 10089.91, -8687.29, 7.36, 10088.23, -8687.91, 7.36, 10087.36],
        [-8687.91, 7.36, 10087.36, -8687.29, 7.36, 10088.23, -8684.7, 5.88, 10085.06],
        [-8687.29, 7.36, 10088.23, -8683.77, 7.36, 10093.13, -8684.7, 5.88, 10085.06],
        [-8684.7, 5.88, 10085.06, -8683.77, 7.36, 10093.13, -8678.47, 5.88, 10093.75],
        [-8678.47, 5.88, 10093.75, -8683.77, 7.36, 10093.13, -8681.68, 7.36, 10096.05],
        [-8681.68, 7.36, 10096.05, -8683.77, 7.36, 10093.13, -8685.24, 5.88, 10098.61],
        [-8683.77, 7.36, 10093.13, -8691.47, 5.88, 10089.91, -8685.24, 5.88, 10098.61]
      ]
    }],
    outline: [[-8689.75, 10089.95], [-8686.3, 10094.9], [-8681.15, 10091.3], [-8684.6, 10086.35]],
    doors: [
      { on: [[-8686.3, 10094.9], [-8681.15, 10091.3]], s: 3.14, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house of 1993 at Riedweg 39.2 under two saddle roofs (ridges −49.0 and −53.8; batches 1 and 12 of 11/1695/915, 246
    // m² together). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): off-white
    // render under a storey of honey-coloured logs, green shutters and timber balconies to the valley are guessed after
    // the chalets of the 1960s to today along the Riedweg and the Unterer Riedweg above the village (render under larch
    // boards or dark logs, timber balconies to the valley).
    id: 'w317335986', name: 'the house at Riedweg 39.2',
    exclude: [{ x: -8666.2, z: 10358.5, r: 3 }, { x: -8672.3, z: 10367, r: 3 }],
    floor: -64.68, storey: 2.65, base: -65.73, colour: C.offWhite, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -54.08, colour: C.honeyLogs },
    parts: [
      { ring: [[-8666.16, 10364.6], [-8660.75, 10358.04], [-8667.05, 10353.35], [-8672.43, 10359.99]], roof: 0 },
      { ring: [[-8675.44, 10357.79], [-8682.06, 10366.8], [-8668.76, 10376.23], [-8662.47, 10367.31]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8666.71, -54.94, 10364.19, -8664.05, -53.77, 10355.79, -8666.76, -54.92, 10364.15],
        [-8664.05, -53.77, 10355.79, -8668.86, -53.77, 10361.71, -8666.76, -54.92, 10364.15],
        [-8666.76, -54.92, 10364.15, -8668.86, -53.77, 10361.71, -8669.32, -53.77, 10362.28],
        [-8669.32, -53.77, 10362.28, -8668.86, -53.77, 10361.71, -8672.43, -55.22, 10359.99],
        [-8668.86, -53.77, 10361.71, -8664.05, -53.77, 10355.79, -8672.43, -55.22, 10359.99],
        [-8673.24, -55.59, 10359.4, -8672.43, -55.22, 10359.99, -8667.19, -55.59, 10351.95],
        [-8672.43, -55.22, 10359.99, -8664.05, -53.77, 10355.79, -8667.19, -55.59, 10351.95],
        [-8667.19, -55.59, 10351.95, -8664.05, -53.77, 10355.79, -8663.42, -53.77, 10355.01],
        [-8664.05, -53.77, 10355.79, -8666.71, -54.94, 10364.19, -8663.42, -53.77, 10355.01],
        [-8663.42, -53.77, 10355.01, -8666.71, -54.94, 10364.19, -8659.29, -55.65, 10357.83],
        [-8666.71, -54.94, 10364.19, -8665.64, -55.44, 10364.98, -8659.29, -55.65, 10357.83],
        [-8665.64, -55.44, 10364.98, -8665.35, -55.58, 10365.19, -8659.29, -55.65, 10357.83]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8664.87, -48.96, 10372.45, -8665.68, -48.96, 10371.86, -8668.52, -51.49, 10377.62],
        [-8668.52, -51.49, 10377.62, -8665.68, -48.96, 10371.86, -8682.77, -51.61, 10367.52],
        [-8665.68, -48.96, 10371.86, -8678.73, -48.96, 10362.27, -8682.77, -51.61, 10367.52],
        [-8683.46, -51.61, 10367.02, -8682.77, -51.61, 10367.52, -8679.54, -48.96, 10361.68],
        [-8682.77, -51.61, 10367.52, -8678.73, -48.96, 10362.27, -8679.54, -48.96, 10361.68],
        [-8679.54, -48.96, 10361.68, -8678.73, -48.96, 10362.27, -8675.66, -51.61, 10356.39],
        [-8675.66, -51.61, 10356.39, -8678.73, -48.96, 10362.27, -8668.93, -51.61, 10361.33],
        [-8668.93, -51.61, 10361.33, -8678.73, -48.96, 10362.27, -8668.86, -51.5, 10361.71],
        [-8678.73, -48.96, 10362.27, -8665.68, -48.96, 10371.86, -8668.86, -51.5, 10361.71],
        [-8668.86, -51.5, 10361.71, -8665.68, -48.96, 10371.86, -8668.44, -51.61, 10361.68],
        [-8668.44, -51.61, 10361.68, -8665.68, -48.96, 10371.86, -8661.09, -51.61, 10367.08],
        [-8665.68, -48.96, 10371.86, -8664.87, -48.96, 10372.45, -8661.09, -51.61, 10367.08],
        [-8666.71, -52.67, 10364.19, -8666.76, -52.65, 10364.16, -8662.47, -51.21, 10367.31]
      ]
    }],
    outline: [[-8675.44, 10357.79], [-8682.06, 10366.8], [-8668.76, 10376.23], [-8662.47, 10367.31], [-8666.16, 10364.6], [-8660.75, 10358.04], [-8667.05, 10353.35], [-8672.43, 10359.99]],
    balconies: [
      { on: [[-8666.16, 10364.6], [-8660.75, 10358.04]], s0: 3.5, s1: 8, floors: [-62.03], depth: 1.3, rail: 'timber' },
      { on: [[-8666.16, 10364.6], [-8660.75, 10358.04]], s0: 0.5, s1: 8, floors: [-59.38], depth: 1.3, rail: 'timber' },
      { on: [[-8668.76, 10376.23], [-8662.47, 10367.31]], s0: 2.25, s1: 4.25, floors: [-62.03], depth: 1.3, rail: 'timber' },
      { on: [[-8668.76, 10376.23], [-8662.47, 10367.31]], s0: 0.5, s1: 10.25, floors: [-59.38, -56.73, -54.08], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8667.05, 10353.35], [-8672.43, 10359.99]], s: 4.27, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8669.47, 10367.96, -48.06]]
  },
  {
    // A one-family house built in 2013 at Riedweg 38 (two storeys) under a saddle roof (ridge −67.7; batch 3 of
    // 11/1695/914, 86 m²). The web searches along the Riedweg kept finding a new chalet of fresh larch boards on a white
    // concrete foot with garage doors on a slope above Wiesen (a holiday house; not sure it is this one, the only new
    // house here), taken for the look: larch over a white foot, dark frames, a larch balcony to the valley, a garage door.
    id: 'w1071415633', name: 'the house at Riedweg 38',
    exclude: [{ x: -8670.8, z: 10460.8, r: 3 }],
    floor: -80.09, storey: 2.65, base: -81.14, colour: C.white, shutters: SHUTTERS.dark, bay: 1, plinth: 0.35,
    timber: { from: -77.44, colour: C.freshLarch },
    modern: true,
    parts: [
      { ring: [[-8664.37, 10460.53], [-8671.04, 10467.49], [-8677.33, 10461.36], [-8670.77, 10454.26]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8670.79, -69.7, 10452.81, -8667.47, -67.71, 10457.68, -8666.77, -67.71, 10456.97],
        [-8662.94, -69.59, 10460.49, -8666.77, -67.71, 10456.97, -8671.02, -69.7, 10468.92],
        [-8666.77, -67.71, 10456.97, -8667.47, -67.71, 10457.68, -8671.02, -69.7, 10468.92],
        [-8667.47, -67.71, 10457.68, -8674.12, -67.71, 10464.49, -8671.02, -69.7, 10468.92],
        [-8671.02, -69.7, 10468.92, -8674.12, -67.71, 10464.49, -8674.81, -67.71, 10465.21],
        [-8674.81, -67.71, 10465.21, -8674.12, -67.71, 10464.49, -8678.72, -69.59, 10461.4],
        [-8674.12, -67.71, 10464.49, -8667.47, -67.71, 10457.68, -8678.72, -69.59, 10461.4],
        [-8667.47, -67.71, 10457.68, -8670.79, -69.7, 10452.81, -8678.72, -69.59, 10461.4]
      ]
    }],
    steps: [
      [-8667.46, -67.71, 10457.69, -8664.37, -69.23, 10460.53, -8665.32, -70, 10459.66],
      [-8670.77, -69.35, 10454.26, -8667.47, -67.71, 10457.68, -8669.48, -69.3, 10455.61],
      [-8669.48, -69.3, 10455.61, -8667.47, -67.71, 10457.68, -8667.86, -68.37, 10457.28],
      [-8667.86, -68.37, 10457.28, -8667.47, -67.71, 10457.68, -8667.47, -68.64, 10457.68],
      [-8667.46, -67.71, 10457.69, -8665.32, -70, 10459.66, -8667.46, -68.64, 10457.69]
    ],
    outline: [[-8664.37, 10460.53], [-8671.04, 10467.49], [-8677.33, 10461.36], [-8670.77, 10454.26]],
    balconies: [
      { on: [[-8671.04, 10467.49], [-8664.37, 10460.53]], s0: 0.5, s1: 6.75, floors: [-77.44], depth: 1.6, rail: 'timberLight' },
      { on: [[-8671.04, 10467.49], [-8664.37, 10460.53]], s0: 0.5, s1: 9, floors: [-74.79, -72.14], depth: 1.6, rail: 'timberLight' }
    ],
    doors: [
      { on: [[-8670.77, 10454.26], [-8677.33, 10461.36]], s: 4.83, w: 1.4, colour: [0.08, 0.085, 0.09] },
      { on: [[-8670.77, 10454.26], [-8677.33, 10461.36]], s: 2.42, w: 2.6, colour: [0.3, 0.31, 0.32], garage: true }
    ]
  },
  {
    // A house of 1981 at Riedweg 39 (three storeys) under a saddle roof (ridge −65.3; batch 7 of 11/1695/915, 95 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under a
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the chalets of the 1960s
    // to today along the Riedweg and the Unterer Riedweg above the village (render under larch boards or dark logs, timber
    // balconies to the valley).
    id: 'w317335988', name: 'the house at Riedweg 39',
    exclude: [{ x: -8669, z: 10410.9, r: 3 }],
    floor: -76.77, storey: 2.75, base: -77.82, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -71.27, colour: C.larch },
    parts: [
      { ring: [[-8662.47, 10410.96], [-8665.42, 10408.14], [-8663.86, 10406.35], [-8666.86, 10403.49], [-8675.52, 10412.55], [-8669.5, 10418.3]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8665.27, -65.25, 10415.33, -8665.99, -65.25, 10414.64, -8669.46, -67.61, 10419.72],
        [-8665.99, -65.25, 10414.64, -8672.01, -65.25, 10408.89, -8669.46, -67.61, 10419.72],
        [-8669.46, -67.61, 10419.72, -8672.01, -65.25, 10408.89, -8676.93, -67.61, 10412.58],
        [-8676.93, -67.61, 10412.58, -8672.01, -65.25, 10408.89, -8672.74, -65.25, 10408.19],
        [-8672.74, -65.25, 10408.19, -8672.01, -65.25, 10408.89, -8666.89, -68.56, 10402.08],
        [-8662.48, -68.56, 10406.29, -8666.89, -68.56, 10402.08, -8664.04, -67.64, 10408.07],
        [-8666.89, -68.56, 10402.08, -8672.01, -65.25, 10408.89, -8664.04, -67.64, 10408.07],
        [-8672.01, -65.25, 10408.89, -8665.99, -65.25, 10414.64, -8664.04, -67.64, 10408.07],
        [-8664.04, -67.64, 10408.07, -8665.99, -65.25, 10414.64, -8661.06, -67.64, 10410.92],
        [-8665.99, -65.25, 10414.64, -8665.27, -65.25, 10415.33, -8661.06, -67.64, 10410.92]
      ]
    }],
    outline: [[-8662.47, 10410.96], [-8665.42, 10408.14], [-8663.86, 10406.35], [-8666.86, 10403.49], [-8675.52, 10412.55], [-8669.5, 10418.3]],
    balconies: [
      { on: [[-8669.5, 10418.3], [-8662.47, 10410.96]], s0: 0.5, s1: 9.5, floors: [-74.02, -71.27], depth: 1.3, rail: 'timber' },
      { on: [[-8669.5, 10418.3], [-8662.47, 10410.96]], s0: 3, s1: 7, floors: [-68.52], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8669.5, 10418.3], [-8662.47, 10410.96]], s: 5.08, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8667.26, 10412.18, -64.35]]
  },
  {
    // A house of 1960 at Eggaltiweg 2 (one storey in the register over a garden floor) under a saddle roof (ridge −3.4;
    // batch 1 of 11/1695/918, 72 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): cream render under a storey of dark logs, brown shutters and a timber balcony to the valley are guessed
    // after the chalets of the 1960s round Wiesen.
    id: 'w314831967', name: 'the house at Eggaltiweg 2',
    exclude: [{ x: -8655.6, z: 10100.8, r: 3 }],
    floor: -14.05, storey: 2.65, base: -15.1, colour: C.cream, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -8.75, colour: C.logs },
    parts: [
      { ring: [[-8648.94, 10102.32], [-8655.46, 10095.32], [-8662.32, 10101.71], [-8659.07, 10105.2], [-8656.41, 10102.72], [-8653.14, 10106.24]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8663.38, -6.27, 10101.67, -8657.59, -3.43, 10097.3, -8658.1, -3.43, 10096.75],
        [-8658.1, -3.43, 10096.75, -8657.59, -3.43, 10097.3, -8655.42, -4.72, 10094.26],
        [-8655.42, -4.72, 10094.26, -8657.59, -3.43, 10097.3, -8647.88, -4.72, 10102.36],
        [-8657.59, -3.43, 10097.3, -8651.07, -3.43, 10104.31, -8647.88, -4.72, 10102.36],
        [-8647.88, -4.72, 10102.36, -8651.07, -3.43, 10104.31, -8650.56, -3.43, 10104.86],
        [-8650.56, -3.43, 10104.86, -8651.07, -3.43, 10104.31, -8653.18, -4.84, 10107.3],
        [-8653.18, -4.84, 10107.3, -8651.07, -3.43, 10104.31, -8656.45, -4.84, 10103.78],
        [-8651.07, -3.43, 10104.31, -8657.59, -3.43, 10097.3, -8656.45, -4.84, 10103.78],
        [-8657.59, -3.43, 10097.3, -8663.38, -6.27, 10101.67, -8656.45, -4.84, 10103.78],
        [-8656.45, -4.84, 10103.78, -8663.38, -6.27, 10101.67, -8659.11, -6.27, 10106.26]
      ]
    }],
    outline: [[-8648.94, 10102.32], [-8655.46, 10095.32], [-8662.32, 10101.71], [-8659.07, 10105.2], [-8656.41, 10102.72], [-8653.14, 10106.24]],
    balconies: [
      { on: [[-8653.14, 10106.24], [-8648.94, 10102.32]], s0: 0.5, s1: 5, floors: [-11.4, -8.75], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8659.07, 10105.2], [-8656.41, 10102.72]], s: 1.82, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8656.12, 10100.2, -2.53]]
  },
  {
    // A house at Riedweg 40 (three storeys) under a saddle roof (ridge −68.3; batches 6 and 13 of 11/1695/915, 114 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under a
    // storey of dark logs, green shutters and timber balconies to the valley are guessed after the chalets of the 1960s to
    // today along the Riedweg and the Unterer Riedweg above the village (render under larch boards or dark logs, timber
    // balconies to the valley).
    id: 'w317335992', name: 'the house at Riedweg 40',
    exclude: [{ x: -8654.7, z: 10438.6, r: 3 }, { x: -8646.4, z: 10437.1, r: 3 }],
    floor: -80.89, storey: 3.25, base: -81.94, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -74.39, colour: C.logs },
    parts: [
      { ring: [[-8651.09, 10439.7], [-8653.76, 10442.48], [-8657.84, 10438.56], [-8654.08, 10434.64], [-8651.98, 10436.66]], roof: 0 },
      { ring: [[-8647.01, 10443.66], [-8639.98, 10436.41], [-8646.04, 10430.53], [-8653.07, 10437.78]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8654.94, -68.5, 10437.56, -8654.68, -68.5, 10437.81, -8653.07, -68.85, 10437.78],
        [-8654.68, -68.5, 10437.81, -8654.66, -68.5, 10437.83, -8653.07, -68.85, 10437.78],
        [-8654.66, -68.5, 10437.83, -8651.87, -68.5, 10440.51, -8653.07, -68.85, 10437.78],
        [-8653.07, -68.85, 10437.78, -8651.87, -68.5, 10440.51, -8651.09, -68.84, 10439.7],
        [-8651.09, -68.84, 10439.7, -8651.87, -68.5, 10440.51, -8650.56, -68.84, 10440.22],
        [-8650.56, -68.84, 10440.22, -8651.87, -68.5, 10440.51, -8651.33, -68.5, 10441.03],
        [-8651.33, -68.5, 10441.03, -8651.87, -68.5, 10440.51, -8653.74, -70.07, 10443.54],
        [-8651.87, -68.5, 10440.51, -8654.66, -68.5, 10437.83, -8653.74, -70.07, 10443.54],
        [-8653.74, -70.07, 10443.54, -8654.66, -68.5, 10437.83, -8658.91, -70.07, 10438.58],
        [-8654.66, -68.5, 10437.83, -8654.68, -68.5, 10437.81, -8658.91, -70.07, 10438.58],
        [-8654.68, -68.5, 10437.81, -8654.94, -68.5, 10437.56, -8658.91, -70.07, 10438.58],
        [-8654.94, -68.5, 10437.56, -8655.95, -68.5, 10436.59, -8658.91, -70.07, 10438.58],
        [-8658.91, -70.07, 10438.58, -8655.95, -68.5, 10436.59, -8656.49, -68.5, 10436.07],
        [-8656.49, -68.5, 10436.07, -8655.95, -68.5, 10436.59, -8654.1, -69.55, 10433.58],
        [-8655.95, -68.5, 10436.59, -8654.94, -68.5, 10437.56, -8654.1, -69.55, 10433.58],
        [-8651.46, -69.55, 10436.12, -8654.1, -69.55, 10433.58, -8651.98, -69.32, 10436.66],
        [-8654.1, -69.55, 10433.58, -8654.94, -68.5, 10437.56, -8651.98, -69.32, 10436.66],
        [-8654.94, -68.5, 10437.56, -8653.07, -68.85, 10437.78, -8651.98, -69.32, 10436.66]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8650.67, -68.29, 10433.15, -8649.59, -68.29, 10434.2, -8646.08, -71.49, 10428.41],
        [-8649.59, -68.29, 10434.2, -8643.53, -68.29, 10440.07, -8646.08, -71.49, 10428.41],
        [-8646.08, -71.49, 10428.41, -8643.53, -68.29, 10440.07, -8637.86, -71.49, 10436.38],
        [-8637.86, -71.49, 10436.38, -8643.53, -68.29, 10440.07, -8642.46, -68.29, 10441.12],
        [-8642.46, -68.29, 10441.12, -8643.53, -68.29, 10440.07, -8646.98, -71.49, 10445.78],
        [-8652.13, -71.49, 10440.78, -8646.98, -71.49, 10445.78, -8652.01, -71.41, 10440.66],
        [-8646.98, -71.49, 10445.78, -8643.53, -68.29, 10440.07, -8652.01, -71.41, 10440.66],
        [-8643.53, -68.29, 10440.07, -8649.59, -68.29, 10434.2, -8652.01, -71.41, 10440.66],
        [-8652.01, -71.41, 10440.66, -8649.59, -68.29, 10434.2, -8654.66, -71.32, 10437.83],
        [-8649.59, -68.29, 10434.2, -8650.67, -68.29, 10433.15, -8654.66, -71.32, 10437.83],
        [-8654.66, -71.32, 10437.83, -8650.67, -68.29, 10433.15, -8654.68, -71.32, 10437.81],
        [-8654.68, -71.32, 10437.81, -8650.67, -68.29, 10433.15, -8654.94, -71.32, 10437.56]
      ]
    }],
    outline: [[-8647.01, 10443.66], [-8639.98, 10436.41], [-8646.04, 10430.53], [-8651.98, 10436.66], [-8654.08, 10434.64], [-8657.84, 10438.56], [-8653.76, 10442.48], [-8651.09, 10439.7]],
    balconies: [
      { on: [[-8647.01, 10443.66], [-8639.98, 10436.41]], s0: 0.5, s1: 7, floors: [-77.64], depth: 1.3, rail: 'timber' },
      { on: [[-8647.01, 10443.66], [-8639.98, 10436.41]], s0: 0.5, s1: 9.5, floors: [-74.39], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8646.04, 10430.53], [-8653.07, 10437.78]], s: 5.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8652.51, 10438.65, -67.6]]
  },
  {
    // A house at Unterer Riedweg 9 (three storeys) under a saddle roof (ridge −85.8; batch 23 of 11/1695/914, 92 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): off-white render under a
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the chalets of the 1960s
    // to today along the Riedweg and the Unterer Riedweg above the village (render under larch boards or dark logs, timber
    // balconies to the valley).
    id: 'w314824298', name: 'the house at Unterer Riedweg 9',
    exclude: [{ x: -8644.7, z: 10480.6, r: 3 }],
    floor: -97.38, storey: 3.27, base: -98.43, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -90.84, colour: C.larch },
    parts: [
      { ring: [[-8637.87, 10482.44], [-8644.52, 10474.02], [-8651.53, 10479.55], [-8645.35, 10487.37]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8641.93, -85.75, 10485.12, -8648.32, -85.75, 10477.02, -8645.57, -87.52, 10488.71],
        [-8645.57, -87.52, 10488.71, -8648.32, -85.75, 10477.02, -8652.93, -87.52, 10479.39],
        [-8652.93, -87.52, 10479.39, -8648.32, -85.75, 10477.02, -8648.94, -85.75, 10476.24],
        [-8648.94, -85.75, 10476.24, -8648.32, -85.75, 10477.02, -8644.36, -87.52, 10472.61],
        [-8648.32, -85.75, 10477.02, -8641.93, -85.75, 10485.12, -8644.36, -87.52, 10472.61],
        [-8644.36, -87.52, 10472.61, -8641.93, -85.75, 10485.12, -8636.41, -87.52, 10482.68],
        [-8636.41, -87.52, 10482.68, -8641.93, -85.75, 10485.12, -8641.31, -85.75, 10485.9],
        [-8641.93, -85.75, 10485.12, -8645.57, -87.52, 10488.71, -8641.31, -85.75, 10485.9]
      ]
    }],
    outline: [[-8637.87, 10482.44], [-8644.52, 10474.02], [-8651.53, 10479.55], [-8645.35, 10487.37]],
    balconies: [
      { on: [[-8637.87, 10482.44], [-8644.52, 10474.02]], s0: 0.5, s1: 9.5, floors: [-94.11], depth: 1.3, rail: 'timber' },
      { on: [[-8637.87, 10482.44], [-8644.52, 10474.02]], s0: 0.5, s1: 10, floors: [-90.84], depth: 1.3, rail: 'timber' },
      { on: [[-8645.35, 10487.37], [-8637.87, 10482.44]], s0: 0.5, s1: 8.25, floors: [-94.11, -90.84], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8645.35, 10487.37], [-8637.87, 10482.44]], s: 4.48, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8646.98, 10480.18, -84.85]]
  },
  {
    // A house at Riedweg 43 (two storeys) under a saddle roof (ridge −69.0; batch 11 of 11/1695/915, 102 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): beige render under a
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the chalets of the 1960s
    // to today along the Riedweg and the Unterer Riedweg above the village (render under larch boards or dark logs, timber
    // balconies to the valley).
    id: 'w317335989', name: 'the house at Riedweg 43',
    exclude: [{ x: -8638.1, z: 10393.2, r: 3 }],
    floor: -78.98, storey: 2.69, base: -80.03, colour: C.beige, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -73.6, colour: C.larch },
    parts: [
      { ring: [[-8630.89, 10392.37], [-8638.96, 10400.43], [-8645.29, 10394.09], [-8637.27, 10386.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8633.37, -69.05, 10388.53, -8637.28, -70.88, 10384.67, -8634.07, -69.05, 10389.23],
        [-8634.07, -69.05, 10389.23, -8637.28, -70.88, 10384.67, -8642.11, -69.05, 10397.27],
        [-8637.28, -70.88, 10384.67, -8646.7, -70.88, 10394.09, -8642.11, -69.05, 10397.27],
        [-8646.7, -70.88, 10394.09, -8642.82, -69.05, 10397.98, -8642.11, -69.05, 10397.27],
        [-8633.36, -69.05, 10388.53, -8633.37, -69.05, 10388.53, -8629.48, -70.88, 10392.36],
        [-8633.37, -69.05, 10388.53, -8634.07, -69.05, 10389.23, -8629.48, -70.88, 10392.36],
        [-8629.48, -70.88, 10392.36, -8634.07, -69.05, 10389.23, -8638.96, -70.88, 10401.84],
        [-8634.07, -69.05, 10389.23, -8642.11, -69.05, 10397.27, -8638.96, -70.88, 10401.84],
        [-8642.11, -69.05, 10397.27, -8642.82, -69.05, 10397.98, -8638.96, -70.88, 10401.84]
      ]
    }],
    outline: [[-8630.89, 10392.37], [-8638.96, 10400.43], [-8645.29, 10394.09], [-8637.27, 10386.08]],
    balconies: [
      { on: [[-8638.96, 10400.43], [-8630.89, 10392.37]], s0: 0.5, s1: 10.75, floors: [-76.29, -73.6], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8637.27, 10386.08], [-8645.29, 10394.09]], s: 5.67, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8638.87, 10395.31, -68.15]]
  },
  {
    // Haus Manuela at Unterer Riedweg 11 (four storeys) under two saddle roofs (ridges −83.8 and −86.3; batches 12 and 11
    // of 11/1695/914, 216 m²). No photograph shows it for sure (Mapillary has no views here; the web search for its name
    // or address found other houses): white render under a storey of dark logs, brown shutters and timber balconies to the
    // valley are guessed after the chalets of the 1960s to today along the Riedweg and the Unterer Riedweg above the
    // village (render under larch boards or dark logs, timber balconies to the valley).
    id: 'w314824299', name: 'Haus Manuela',
    exclude: [{ x: -8632.7, z: 10461.8, r: 3 }, { x: -8623.7, z: 10458.6, r: 3 }],
    floor: -96.39, storey: 2.65, base: -97.44, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -88.44, colour: C.logs },
    parts: [
      { ring: [[-8630.24, 10468.17], [-8631.38, 10466.55], [-8634.62, 10469.23], [-8640.71, 10461.87], [-8631.71, 10454.42], [-8628.62, 10458.17], [-8629.03, 10458.51], [-8624.7, 10463.58]], roof: 0 },
      { ring: [[-8630.44, 10455.96], [-8625.37, 10451.88], [-8617.82, 10461.27], [-8622.63, 10465.13], [-8623.47, 10464.12], [-8624.36, 10464.6], [-8627, 10465.48]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8642.12, -85.88, 10461.74, -8636.19, -83.78, 10458.13, -8636.83, -83.78, 10457.36],
        [-8636.83, -83.78, 10457.36, -8636.19, -83.78, 10458.13, -8631.58, -85.88, 10453.01],
        [-8627.2, -85.88, 10458.29, -8631.58, -85.88, 10453.01, -8627.61, -85.72, 10458.63],
        [-8631.58, -85.88, 10453.01, -8636.19, -83.78, 10458.13, -8627.61, -85.72, 10458.63],
        [-8636.19, -83.78, 10458.13, -8628.84, -83.78, 10467.01, -8627.61, -85.72, 10458.63],
        [-8627.61, -85.72, 10458.63, -8628.84, -83.78, 10467.01, -8623.28, -85.75, 10463.7],
        [-8623.28, -85.75, 10463.7, -8628.84, -83.78, 10467.01, -8628.2, -83.78, 10467.78],
        [-8628.2, -83.78, 10467.78, -8628.84, -83.78, 10467.01, -8630.43, -84.66, 10469.63],
        [-8630.43, -84.66, 10469.63, -8628.84, -83.78, 10467.01, -8631.57, -84.62, 10468.01],
        [-8628.84, -83.78, 10467.01, -8636.19, -83.78, 10458.13, -8631.57, -84.62, 10468.01],
        [-8636.19, -83.78, 10458.13, -8642.12, -85.88, 10461.74, -8631.57, -84.62, 10468.01],
        [-8631.57, -84.62, 10468.01, -8642.12, -85.88, 10461.74, -8634.75, -85.88, 10470.64]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8627.77, -87.71, 10466.12, -8627.14, -87.71, 10466.9, -8627, -87.49, 10465.48],
        [-8627.14, -87.71, 10466.9, -8624.36, -86.93, 10464.6, -8627, -87.49, 10465.48],
        [-8627, -87.49, 10465.48, -8624.36, -86.93, 10464.6, -8624.7, -86.85, 10463.58],
        [-8624.36, -86.93, 10464.6, -8621.02, -86.27, 10463.84, -8624.7, -86.85, 10463.58],
        [-8629.03, -86.89, 10458.51, -8624.7, -86.85, 10463.58, -8628.62, -86.78, 10458.17],
        [-8624.7, -86.85, 10463.58, -8621.02, -86.27, 10463.84, -8628.62, -86.78, 10458.17],
        [-8621.02, -86.27, 10463.84, -8628.57, -86.27, 10454.45, -8628.62, -86.78, 10458.17],
        [-8628.62, -86.78, 10458.17, -8628.57, -86.27, 10454.45, -8630.44, -86.79, 10455.96],
        [-8631.08, -86.79, 10455.18, -8630.44, -86.79, 10455.96, -8629.19, -86.27, 10453.67],
        [-8630.44, -86.79, 10455.96, -8628.57, -86.27, 10454.45, -8629.19, -86.27, 10453.67],
        [-8629.19, -86.27, 10453.67, -8628.57, -86.27, 10454.45, -8625.22, -87.71, 10450.47],
        [-8625.22, -87.71, 10450.47, -8628.57, -86.27, 10454.45, -8616.42, -87.71, 10461.42],
        [-8628.57, -86.27, 10454.45, -8621.02, -86.27, 10463.84, -8616.42, -87.71, 10461.42],
        [-8616.42, -87.71, 10461.42, -8621.02, -86.27, 10463.84, -8620.39, -86.27, 10464.61],
        [-8621.02, -86.27, 10463.84, -8624.36, -86.93, 10464.6, -8620.39, -86.27, 10464.61],
        [-8620.39, -86.27, 10464.61, -8624.27, -86.93, 10464.73, -8622.77, -86.93, 10466.53],
        [-8624.36, -86.93, 10464.6, -8624.27, -86.93, 10464.73, -8620.39, -86.27, 10464.61]
      ]
    }],
    outline: [[-8630.44, 10455.96], [-8631.71, 10454.42], [-8640.71, 10461.87], [-8634.62, 10469.23], [-8631.38, 10466.55], [-8630.24, 10468.17], [-8626.99, 10465.48], [-8624.36, 10464.6], [-8623.47, 10464.12], [-8622.63, 10465.13], [-8617.82, 10461.27], [-8625.37, 10451.88]],
    balconies: [
      { on: [[-8634.62, 10469.23], [-8631.38, 10466.55]], s0: 0.5, s1: 3.5, floors: [-93.74, -91.09, -88.44], depth: 1.3, rail: 'timber' },
      { on: [[-8630.24, 10468.17], [-8624.7, 10463.58]], s0: 0.5, s1: 5.25, floors: [-93.74, -91.09, -88.44], depth: 1.3, rail: 'timber' },
      { on: [[-8622.63, 10465.13], [-8617.82, 10461.27]], s0: 0.5, s1: 5.5, floors: [-93.74, -91.09], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8630.24, 10468.17], [-8624.7, 10463.58]], s: 3.6, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8626.81, 10458.06, -85.37]]
  },
  {
    // A house at Riedweg 42 (two storeys) under a saddle roof (ridge −70.8; batch 5 of 11/1695/915, 173 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): white render under a storey of
    // honey-coloured logs, brown shutters and timber balconies to the valley are guessed after the chalets of the 1960s to
    // today along the Riedweg and the Unterer Riedweg above the village (render under larch boards or dark logs, timber
    // balconies to the valley).
    id: 'w317335991', name: 'the house at Riedweg 42',
    exclude: [{ x: -8629.5, z: 10420.7, r: 3 }],
    floor: -83.35, storey: 2.85, base: -84.4, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -77.65, colour: C.honeyLogs },
    parts: [
      { ring: [[-8620.83, 10418.9], [-8624.7, 10422.16], [-8623.72, 10423.35], [-8632.13, 10430.29], [-8638.33, 10422.79], [-8635.5, 10418], [-8627.22, 10411.16]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8627.6, -70.79, 10427.85, -8622.31, -73.08, 10423.48, -8628.23, -70.79, 10427.08],
        [-8622.31, -73.08, 10423.48, -8623.3, -73.08, 10422.29, -8628.23, -70.79, 10427.08],
        [-8628.23, -70.79, 10427.08, -8623.3, -73.08, 10422.29, -8635.6, -70.79, 10418.16],
        [-8627.6, -70.79, 10427.85, -8628.23, -70.79, 10427.08, -8632.27, -72.95, 10431.7],
        [-8632.27, -72.95, 10431.7, -8628.23, -70.79, 10427.08, -8639.54, -72.95, 10422.89],
        [-8628.23, -70.79, 10427.08, -8635.6, -70.79, 10418.16, -8639.54, -72.95, 10422.89],
        [-8639.54, -72.95, 10422.89, -8635.6, -70.79, 10418.16, -8636.27, -70.79, 10417.34],
        [-8625.6, -74.77, 10411.55, -8627.08, -74.77, 10409.75, -8626.21, -74.52, 10411.97],
        [-8626.21, -74.52, 10411.97, -8627.08, -74.77, 10409.75, -8626.2, -74.44, 10412.39],
        [-8627.08, -74.77, 10409.75, -8636.27, -70.79, 10417.34, -8626.2, -74.44, 10412.39],
        [-8626.2, -74.44, 10412.39, -8636.27, -70.79, 10417.34, -8626.14, -73.89, 10415.05],
        [-8636.27, -70.79, 10417.34, -8635.6, -70.79, 10418.16, -8626.14, -73.89, 10415.05],
        [-8635.6, -70.79, 10418.16, -8623.3, -73.08, 10422.29, -8626.14, -73.89, 10415.05],
        [-8626.14, -73.89, 10415.05, -8623.3, -73.08, 10422.29, -8623.23, -74.44, 10415.99],
        [-8623.23, -74.44, 10415.99, -8623.3, -73.08, 10422.29, -8622.66, -74.54, 10416.17],
        [-8623.3, -73.08, 10422.29, -8619.43, -74.77, 10419.02, -8622.66, -74.54, 10416.17],
        [-8619.43, -74.77, 10419.02, -8622.1, -74.77, 10415.79, -8622.66, -74.54, 10416.17]
      ]
    }],
    outline: [[-8620.83, 10418.9], [-8624.7, 10422.16], [-8623.72, 10423.35], [-8632.13, 10430.29], [-8638.33, 10422.79], [-8635.5, 10418], [-8627.22, 10411.16]],
    balconies: [
      { on: [[-8632.13, 10430.29], [-8623.72, 10423.35]], s0: 2, s1: 10.25, floors: [-80.5], depth: 1.3, rail: 'timber' },
      { on: [[-8632.13, 10430.29], [-8623.72, 10423.35]], s0: 0.5, s1: 10.25, floors: [-77.65], depth: 1.3, rail: 'timber' },
      { on: [[-8632.13, 10430.29], [-8623.72, 10423.35]], s0: 0.75, s1: 9.5, floors: [-74.8], depth: 1.3, rail: 'timber' },
      { on: [[-8624.7, 10422.16], [-8620.83, 10418.9]], s0: 0.5, s1: 4.5, floors: [-80.5, -77.65], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8627.22, 10411.16], [-8635.5, 10418]], s: 5.37, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8629.94, 10423.6, -69.89]]
  },
  {
    // Chalet Bär at Riedweg 45 (three storeys) under a saddle roof (ridge −67.1; batch 4 of 11/1695/915, 91 m²). No
    // photograph shows it for sure (Mapillary has no views here; the web search for its name or address found other
    // houses): white render under a storey of dark logs, green shutters and timber balconies to the valley are guessed
    // after the chalets of the 1960s to today along the Riedweg and the Unterer Riedweg above the village (render under
    // larch boards or dark logs, timber balconies to the valley).
    id: 'w317335990', name: 'Chalet Bär',
    exclude: [{ x: -8616.7, z: 10380.2, r: 3 }],
    floor: -79.69, storey: 3.03, base: -80.74, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -73.63, colour: C.logs },
    parts: [
      { ring: [[-8616.58, 10387.15], [-8610.08, 10378.72], [-8616.71, 10373.38], [-8623.33, 10381.94]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8612.14, -67.11, 10383.84, -8613.33, -67.11, 10382.93, -8616.31, -71.09, 10389.25],
        [-8613.33, -67.11, 10382.93, -8620.07, -67.11, 10377.73, -8616.31, -71.09, 10389.25],
        [-8616.31, -71.09, 10389.25, -8620.07, -67.11, 10377.73, -8625.44, -71.09, 10382.21],
        [-8625.44, -71.09, 10382.21, -8620.07, -67.11, 10377.73, -8621.26, -67.11, 10376.81],
        [-8621.26, -67.11, 10376.81, -8620.07, -67.11, 10377.73, -8616.96, -71.09, 10371.26],
        [-8616.96, -71.09, 10371.26, -8620.07, -67.11, 10377.73, -8608, -70.95, 10378.48],
        [-8620.07, -67.11, 10377.73, -8613.33, -67.11, 10382.93, -8608, -70.95, 10378.48],
        [-8613.33, -67.11, 10382.93, -8612.14, -67.11, 10383.84, -8608, -70.95, 10378.48]
      ]
    }],
    outline: [[-8616.58, 10387.15], [-8610.08, 10378.72], [-8616.71, 10373.38], [-8623.33, 10381.94]],
    balconies: [
      { on: [[-8616.58, 10387.15], [-8610.08, 10378.72]], s0: 0.5, s1: 8.25, floors: [-76.66], depth: 1.3, rail: 'timber' },
      { on: [[-8616.58, 10387.15], [-8610.08, 10378.72]], s0: 0.5, s1: 10, floors: [-73.63], depth: 1.3, rail: 'timber' },
      { on: [[-8616.58, 10387.15], [-8610.08, 10378.72]], s0: 3.75, s1: 7, floors: [-70.6], depth: 1.3, rail: 'timber' },
      { on: [[-8623.33, 10381.94], [-8616.58, 10387.15]], s0: 1.75, s1: 8, floors: [-76.66], depth: 1.3, rail: 'timber' },
      { on: [[-8623.33, 10381.94], [-8616.58, 10387.15]], s0: 0.5, s1: 8, floors: [-73.63], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8616.58, 10387.15], [-8610.08, 10378.72]], s: 5.32, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8614.78, 10380.67, -66.21]]
  },
  {
    // Haus Claudio at Unterer Riedweg 13 (four storeys) under two saddle roofs (ridges −81.9 and −84.5; batch 15 of
    // 11/1695/914 and batch 2 of 11/1695/915, 247 m²). No photograph shows it for sure (Mapillary has no views here; the
    // web search for its name or address found other houses): cream render under a storey of larch boards, green shutters
    // and timber balconies to the valley are guessed after the chalets of the 1960s to today along the Riedweg and the
    // Unterer Riedweg above the village (render under larch boards or dark logs, timber balconies to the valley).
    id: 'w314824300', name: 'Haus Claudio',
    exclude: [{ x: -8609.1, z: 10444.7, r: 3 }, { x: -8600.7, z: 10441.4, r: 3 }],
    floor: -95.35, storey: 2.96, base: -96.4, colour: C.cream, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -89.43, colour: C.larch },
    parts: [
      { ring: [[-8604.87, 10449.93], [-8609.19, 10452.21], [-8616.75, 10442.97], [-8609.81, 10437.29], [-8606.45, 10441.39], [-8605.33, 10440.52], [-8603.42, 10442.85], [-8604.28, 10443.56], [-8601.4, 10447.09]], roof: 0 },
      { ring: [[-8603.82, 10449.07], [-8601.38, 10448.37], [-8600.06, 10448.52], [-8593.51, 10442.99], [-8601.21, 10433.86], [-8603.22, 10435.44], [-8605.72, 10436.15], [-8608.79, 10438.54]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8605.03, -81.9, 10449.98, -8613.17, -81.9, 10440.04, -8606.83, -82.75, 10451.57],
        [-8609.33, -83.89, 10453.61, -8606.83, -82.75, 10451.57, -8618.16, -83.89, 10442.83],
        [-8606.83, -82.75, 10451.57, -8613.17, -81.9, 10440.04, -8618.16, -83.89, 10442.83],
        [-8618.16, -83.89, 10442.83, -8613.17, -81.9, 10440.04, -8613.8, -81.9, 10439.26],
        [-8613.8, -81.9, 10439.26, -8613.17, -81.9, 10440.04, -8609.67, -83.82, 10435.88],
        [-8609.67, -83.82, 10435.88, -8613.17, -81.9, 10440.04, -8606.3, -83.82, 10440],
        [-8613.17, -81.9, 10440.04, -8605.03, -81.9, 10449.98, -8606.3, -83.82, 10440],
        [-8602.01, -84.33, 10442.99, -8605.17, -84.33, 10439.12, -8602.87, -83.93, 10443.7],
        [-8605.17, -84.33, 10439.12, -8606.3, -83.82, 10440, -8602.87, -83.93, 10443.7],
        [-8606.3, -83.82, 10440, -8605.03, -81.9, 10449.98, -8602.87, -83.93, 10443.7],
        [-8602.87, -83.93, 10443.7, -8605.03, -81.9, 10449.98, -8600, -83.92, 10447.24],
        [-8600, -83.92, 10447.24, -8605.03, -81.9, 10449.98, -8604.35, -81.9, 10450.8],
        [-8605.03, -81.9, 10449.98, -8606.83, -82.75, 10451.57, -8604.35, -81.9, 10450.8],
        [-8606.83, -82.75, 10451.57, -8604.39, -81.91, 10450.83, -8604.35, -81.9, 10450.8]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8592.1, -86.33, 10443.11, -8597.09, -84.45, 10446.01, -8596.45, -84.45, 10446.78],
        [-8596.45, -84.45, 10446.78, -8597.09, -84.45, 10446.01, -8600.25, -85.61, 10449.99],
        [-8600.25, -85.61, 10449.99, -8597.09, -84.45, 10446.01, -8601.38, -85.56, 10448.37],
        [-8604.59, -86.33, 10449.7, -8603.94, -86.33, 10450.47, -8603.82, -86.1, 10449.07],
        [-8603.94, -86.33, 10450.47, -8601.38, -85.56, 10448.37, -8603.82, -86.1, 10449.07],
        [-8603.82, -86.1, 10449.07, -8601.38, -85.56, 10448.37, -8601.4, -85.38, 10447.09],
        [-8601.38, -85.56, 10448.37, -8597.09, -84.45, 10446.01, -8601.4, -85.38, 10447.09],
        [-8604.28, -85.36, 10443.55, -8601.4, -85.38, 10447.09, -8603.42, -85.1, 10442.85],
        [-8601.4, -85.38, 10447.09, -8597.09, -84.45, 10446.01, -8603.42, -85.1, 10442.85],
        [-8597.09, -84.45, 10446.01, -8605.47, -84.45, 10436.08, -8603.42, -85.1, 10442.85],
        [-8603.42, -85.1, 10442.85, -8605.47, -84.45, 10436.08, -8605.33, -85.09, 10440.52],
        [-8606.45, -85.42, 10441.39, -8605.33, -85.09, 10440.52, -8606.99, -85.42, 10440.73],
        [-8606.99, -85.42, 10440.73, -8605.33, -85.09, 10440.52, -8608.79, -85.41, 10438.54],
        [-8605.33, -85.09, 10440.52, -8605.47, -84.45, 10436.08, -8608.79, -85.41, 10438.54],
        [-8606.18, -84.45, 10435.23, -8609.42, -85.4, 10437.76, -8606.17, -84.45, 10435.25],
        [-8609.42, -85.4, 10437.76, -8608.79, -85.41, 10438.54, -8606.17, -84.45, 10435.25],
        [-8608.79, -85.41, 10438.54, -8605.47, -84.45, 10436.08, -8606.17, -84.45, 10435.25],
        [-8606.17, -84.45, 10435.25, -8605.47, -84.45, 10436.08, -8603.62, -85.25, 10434.53],
        [-8605.47, -84.45, 10436.08, -8597.09, -84.45, 10446.01, -8603.62, -85.25, 10434.53],
        [-8597.09, -84.45, 10446.01, -8592.1, -86.33, 10443.11, -8603.62, -85.25, 10434.53],
        [-8592.1, -86.33, 10443.11, -8601.08, -86.33, 10432.47, -8603.62, -85.25, 10434.53],
        [-8601.08, -86.33, 10432.47, -8603.62, -85.25, 10434.51, -8603.62, -85.25, 10434.53]
      ]
    }],
    steps: [
      [-8605.03, -81.9, 10449.98, -8607.24, -82.66, 10450.66, -8604.87, -81.95, 10449.93]
    ],
    outline: [[-8603.82, 10449.07], [-8601.38, 10448.37], [-8600.06, 10448.52], [-8593.51, 10442.99], [-8601.21, 10433.86], [-8603.22, 10435.44], [-8605.72, 10436.15], [-8608.79, 10438.54], [-8609.81, 10437.29], [-8616.75, 10442.97], [-8609.19, 10452.21], [-8604.87, 10449.93]],
    balconies: [
      { on: [[-8609.19, 10452.21], [-8604.87, 10449.93]], s0: 0.5, s1: 4.25, floors: [-92.39, -89.43, -86.47], depth: 1.3, rail: 'timber' },
      { on: [[-8600.06, 10448.52], [-8593.51, 10442.99]], s0: 0.5, s1: 8, floors: [-92.39, -89.43], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8600.06, 10448.52], [-8593.51, 10442.99]], s: 4.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8599.17, 10442.16, -83.55]]
  },
  {
    // A house at Unterer Riedweg 10 (two storeys; Unterer Riedweg 10.1 beside it) under a saddle roof (ridge −91.8; batch
    // 21 of 11/1695/914, 62 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed
    // building): white render under a storey of dark logs, brown shutters and a timber balcony to the valley are guessed
    // after the chalets of the 1960s to today along the Riedweg and the Unterer Riedweg above the village (render under
    // larch boards or dark logs, timber balconies to the valley).
    id: 'w314822146', name: 'the house at Unterer Riedweg 10',
    exclude: [{ x: -8597.7, z: 10471.5, r: 3 }],
    floor: -102.27, storey: 2.85, base: -103.32, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -96.57, colour: C.logs },
    parts: [
      { ring: [[-8592.1, 10471.97], [-8596.39, 10466.06], [-8603.28, 10471.05], [-8599, 10476.96]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8600.24, -91.83, 10467.62, -8599.66, -91.83, 10468.43, -8596.16, -93.71, 10464.66],
        [-8596.16, -93.71, 10464.66, -8599.66, -91.83, 10468.43, -8590.71, -93.71, 10472.2],
        [-8599.66, -91.83, 10468.43, -8595.37, -91.83, 10474.34, -8590.71, -93.71, 10472.2],
        [-8590.71, -93.71, 10472.2, -8595.37, -91.83, 10474.34, -8594.79, -91.83, 10475.15],
        [-8594.79, -91.83, 10475.15, -8595.37, -91.83, 10474.34, -8599.22, -93.71, 10478.36],
        [-8595.37, -91.83, 10474.34, -8599.66, -91.83, 10468.43, -8599.22, -93.71, 10478.36],
        [-8599.22, -93.71, 10478.36, -8599.66, -91.83, 10468.43, -8604.68, -93.71, 10470.83],
        [-8599.66, -91.83, 10468.43, -8600.24, -91.83, 10467.62, -8604.68, -93.71, 10470.83]
      ]
    }],
    outline: [[-8592.1, 10471.97], [-8596.39, 10466.06], [-8603.28, 10471.05], [-8599, 10476.96]],
    balconies: [
      { on: [[-8599, 10476.96], [-8592.1, 10471.97]], s0: 0.5, s1: 8, floors: [-99.42, -96.57], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8596.39, 10466.06], [-8603.28, 10471.05]], s: 4.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8599.06, 10470.78, -90.93]]
  },
  {
    // A barn of about 1900 at Riedweg 41.1 under a saddle roof (ridge −47.4; batch 0 of 11/1695/916, 40 m²). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // hay door are guessed after the old farmhouses and barns of the Oberer Riedweg and the Eggaltiweg above the village
    // (Walser houses of whitewashed stone and dark logs, barns of dark boards on rubble feet).
    id: 'w317335985', name: 'the barn at Riedweg 41.1',
    exclude: [{ x: -8585.2, z: 10255.9, r: 3 }],
    floor: -56.74, storey: 2.65, base: -57.79, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -54.09, colour: C.barn },
    winUpTo: -54.09,
    parts: [
      { ring: [[-8585.29, 10260.4], [-8580.83, 10255.09], [-8585.22, 10251.4], [-8587.47, 10253.79], [-8589.68, 10256.7]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8584.77, -48.87, 10251.78, -8587.48, -47.85, 10253.8, -8582.74, -47.6, 10257.37],
        [-8582.74, -47.6, 10257.37, -8587.48, -47.85, 10253.8, -8583.01, -47.46, 10257.69],
        [-8583.01, -47.46, 10257.69, -8587.48, -47.85, 10253.8, -8583.31, -47.58, 10258.04],
        [-8587.48, -47.85, 10253.8, -8589.26, -48.69, 10257.06, -8583.31, -47.58, 10258.04],
        [-8583.31, -47.58, 10258.04, -8589.26, -48.69, 10257.06, -8585.2, -48.96, 10261.45],
        [-8585.2, -48.96, 10261.45, -8589.26, -48.69, 10257.06, -8590.71, -48.96, 10256.82],
        [-8590.71, -48.96, 10256.82, -8589.26, -48.69, 10257.06, -8588.05, -47.9, 10253.31],
        [-8589.26, -48.69, 10257.06, -8587.48, -47.85, 10253.8, -8588.05, -47.9, 10253.31],
        [-8587.48, -47.85, 10253.8, -8584.77, -48.87, 10251.78, -8588.05, -47.9, 10253.31],
        [-8588.05, -47.9, 10253.31, -8584.77, -48.87, 10251.78, -8585.28, -49.19, 10250.37],
        [-8585.28, -49.19, 10250.37, -8584.77, -48.87, 10251.78, -8579.77, -49.19, 10255],
        [-8584.77, -48.87, 10251.78, -8582.74, -47.6, 10257.37, -8579.77, -49.19, 10255],
        [-8579.77, -49.19, 10255, -8582.74, -47.6, 10257.37, -8582.45, -47.42, 10258.18],
        [-8582.74, -47.6, 10257.37, -8583.01, -47.46, 10257.69, -8582.45, -47.42, 10258.18],
        [-8583.01, -47.46, 10257.69, -8583.31, -47.58, 10258.04, -8582.45, -47.42, 10258.18],
        [-8583.31, -47.58, 10258.04, -8585.2, -48.96, 10261.45, -8582.45, -47.42, 10258.18]
      ]
    }],
    outline: [[-8585.29, 10260.4], [-8580.83, 10255.09], [-8585.22, 10251.4], [-8587.47, 10253.79], [-8589.68, 10256.7]],
    doors: [
      { on: [[-8585.29, 10260.4], [-8580.83, 10255.09]], s: 3.47, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Unterer Riedweg 8 (three storeys; Unterer Riedweg 8.1 beside it) under three saddle roofs stepping down
    // the slope (ridges −88.9, −93.7 and −96.5; batches 10, 14 and 2 of 11/1695/914, 97 m²). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): pale yellow render under a storey of dark
    // logs, brown shutters and timber balconies to the valley are guessed after the chalets of the 1960s to today along
    // the Riedweg and the Unterer Riedweg above the village (render under larch boards or dark logs, timber balconies to
    // the valley).
    id: 'w314822147', name: 'the house at Unterer Riedweg 8',
    exclude: [{ x: -8581.7, z: 10461.8, r: 3 }, { x: -8586.4, z: 10458.2, r: 3 }, { x: -8577.3, z: 10462.1, r: 3 }],
    floor: -103.25, storey: 3.02, base: -104.3, colour: C.paleYellow, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -94.19, colour: C.logs },
    parts: [
      { ring: [[-8586.08, 10461.09], [-8582.85, 10465.95], [-8578, 10462.68], [-8580.78, 10458.56], [-8580.94, 10458.67], [-8581.53, 10457.83]], roof: 0 },
      { ring: [[-8588.4, 10462.75], [-8591.29, 10458.71], [-8584.43, 10453.79], [-8581.53, 10457.84]], roof: 1 },
      { ring: [[-8580.06, 10464.06], [-8579.02, 10465.63], [-8574.86, 10462.8], [-8578.07, 10458.73], [-8579.86, 10459.92]], roof: 2 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8586.08, -95.05, 10461.09, -8580.33, -93.71, 10464.24, -8583.6, -93.71, 10459.32],
        [-8583.6, -93.71, 10459.32, -8580.33, -93.71, 10464.24, -8581.53, -94.87, 10457.83],
        [-8582.22, -94.85, 10456.88, -8581.63, -94.87, 10457.69, -8581.38, -95.31, 10456.33],
        [-8581.38, -95.31, 10456.33, -8581.63, -94.87, 10457.69, -8580.69, -95.32, 10457.3],
        [-8581.63, -94.87, 10457.69, -8581.53, -94.87, 10457.83, -8580.69, -95.32, 10457.3],
        [-8580.51, -95.42, 10457.17, -8580.69, -95.32, 10457.3, -8576.62, -95.44, 10462.95],
        [-8580.69, -95.32, 10457.3, -8581.53, -94.87, 10457.83, -8576.62, -95.44, 10462.95],
        [-8581.53, -94.87, 10457.83, -8580.33, -93.71, 10464.24, -8576.62, -95.44, 10462.95],
        [-8576.62, -95.44, 10462.95, -8580.33, -93.71, 10464.24, -8579.78, -93.71, 10465.07],
        [-8579.78, -93.71, 10465.07, -8580.33, -93.71, 10464.24, -8583.13, -95.48, 10467.34],
        [-8580.33, -93.71, 10464.24, -8586.08, -95.05, 10461.09, -8583.13, -95.48, 10467.34],
        [-8586.08, -95.05, 10461.09, -8586.89, -95.48, 10461.67, -8583.13, -95.48, 10467.34]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8592.69, -91.26, 10458.48, -8587.79, -88.9, 10456.2, -8588.37, -88.9, 10455.39],
        [-8588.37, -88.9, 10455.39, -8587.79, -88.9, 10456.2, -8584.19, -91.12, 10452.4],
        [-8584.19, -91.12, 10452.4, -8587.79, -88.9, 10456.2, -8580.14, -91.12, 10458.07],
        [-8587.79, -88.9, 10456.2, -8584.9, -88.9, 10460.24, -8580.14, -91.12, 10458.07],
        [-8580.14, -91.12, 10458.07, -8584.9, -88.9, 10460.24, -8584.32, -88.9, 10461.06],
        [-8584.32, -88.9, 10461.06, -8584.9, -88.9, 10460.24, -8588.63, -91.26, 10464.14],
        [-8584.9, -88.9, 10460.24, -8587.79, -88.9, 10456.2, -8588.63, -91.26, 10464.14],
        [-8587.79, -88.9, 10456.2, -8592.69, -91.26, 10458.48, -8588.63, -91.26, 10464.14]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8576.88, -96.47, 10464.21, -8576.71, -96.56, 10464.09, -8579.77, -96.47, 10459.86],
        [-8579.77, -96.47, 10459.86, -8576.71, -96.56, 10464.09, -8577.73, -97.33, 10459.16],
        [-8577.73, -97.33, 10459.16, -8576.71, -96.56, 10464.09, -8574.13, -97.42, 10462.91],
        [-8574.13, -97.42, 10462.91, -8576.71, -96.56, 10464.09, -8576.6, -96.47, 10464.62],
        [-8576.71, -96.56, 10464.09, -8576.88, -96.47, 10464.21, -8576.6, -96.47, 10464.62],
        [-8576.6, -96.47, 10464.62, -8576.88, -96.47, 10464.21, -8579.16, -97.58, 10466.32],
        [-8580.48, -97.58, 10464.34, -8579.16, -97.58, 10466.32, -8580.06, -97.4, 10464.06],
        [-8579.16, -97.58, 10466.32, -8576.88, -96.47, 10464.21, -8580.06, -97.4, 10464.06],
        [-8580.06, -97.4, 10464.06, -8576.88, -96.47, 10464.21, -8578, -96.51, 10462.68],
        [-8576.88, -96.47, 10464.21, -8579.77, -96.47, 10459.86, -8578, -96.51, 10462.68],
        [-8578, -96.51, 10462.68, -8579.77, -96.47, 10459.86, -8579.86, -96.51, 10459.92],
        [-8580.14, -96.52, 10459.51, -8579.86, -96.51, 10459.92, -8580.04, -96.47, 10459.44],
        [-8579.86, -96.51, 10459.92, -8579.77, -96.47, 10459.86, -8580.04, -96.47, 10459.44],
        [-8579.77, -96.47, 10459.86, -8577.73, -97.33, 10459.16, -8580.04, -96.47, 10459.44],
        [-8580.04, -96.47, 10459.44, -8577.73, -97.33, 10459.16, -8577.96, -97.5, 10458.06],
        [-8577.73, -97.33, 10459.16, -8574.13, -97.42, 10462.91, -8577.96, -97.5, 10458.06]
      ]
    }],
    outline: [[-8584.43, 10453.79], [-8591.29, 10458.71], [-8588.4, 10462.75], [-8586.08, 10461.09], [-8582.85, 10465.95], [-8580.06, 10464.07], [-8579.02, 10465.63], [-8574.86, 10462.8], [-8578.07, 10458.73], [-8579.86, 10459.92], [-8580.78, 10458.56], [-8580.94, 10458.67]],
    balconies: [
      { on: [[-8582.85, 10465.95], [-8578, 10462.68]], s0: 0.5, s1: 3.25, floors: [-100.23], depth: 1.3, rail: 'timber' },
      { on: [[-8582.85, 10465.95], [-8578, 10462.68]], s0: 0.75, s1: 3.25, floors: [-97.21], depth: 1.3, rail: 'timber' },
      { on: [[-8579.02, 10465.63], [-8574.86, 10462.8]], s0: 0.5, s1: 4.5, floors: [-100.23], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8579.02, 10465.63], [-8574.86, 10462.8]], s: 2.52, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8577.05, 10462.31, -95.57]]
  },
  {
    // A house of flats of 1980 at Unterer Riedweg 6 (Mehrfamilienhaus, three storeys) under a saddle roof (ridge −92.1;
    // batch 9 of 11/1696/914, 88 m²) with a low annex on its west (batch 20 of 11/1695/914). No photograph shows it for
    // sure (Mapillary has no views here; the web search for its name or address found other houses): white render under a
    // storey of larch boards, brown shutters and timber balconies to the valley are guessed after the chalets of the 1960s
    // to today along the Riedweg and the Unterer Riedweg above the village (render under larch boards or dark logs, timber
    // balconies to the valley).
    id: 'w314822145', name: 'the house of flats at Unterer Riedweg 6',
    exclude: [{ x: -8577.5, z: 10447.3, r: 3 }, { x: -8569.8, z: 10448.8, r: 3 }],
    floor: -103.29, storey: 2.93, base: -104.34, colour: C.white, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -97.43, colour: C.larch },
    parts: [
      { ring: [[-8575.81, 10449.05], [-8576, 10449.2], [-8576.71, 10448.4], [-8578.24, 10449.54], [-8579.76, 10447.74], [-8576.65, 10445.11], [-8574.87, 10447.22]], roof: 0 },
      { ring: [[-8570.03, 10455.6], [-8563.24, 10449.62], [-8567.26, 10445.06], [-8566.76, 10444.57], [-8568.99, 10442.04], [-8576.31, 10448.49]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8574.3, -89.68, 10446.72, -8576.56, -90.44, 10444.05, -8574.87, -89.68, 10447.22],
        [-8574.87, -89.68, 10447.22, -8576.56, -90.44, 10444.05, -8576.31, -89.67, 10448.49],
        [-8576.56, -90.44, 10444.05, -8580.82, -90.44, 10447.65, -8576.31, -89.67, 10448.49],
        [-8575.32, -89.34, 10449.61, -8575.81, -89.5, 10449.04, -8576.08, -89.34, 10450.25],
        [-8576.08, -89.34, 10450.25, -8575.81, -89.5, 10449.04, -8576.82, -89.58, 10449.42],
        [-8575.81, -89.5, 10449.04, -8576.31, -89.67, 10448.49, -8576.82, -89.58, 10449.42],
        [-8576.31, -89.67, 10448.49, -8580.82, -90.44, 10447.65, -8576.82, -89.58, 10449.42],
        [-8576.82, -89.58, 10449.42, -8580.82, -90.44, 10447.65, -8578.36, -89.61, 10450.56]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8572.84, -92.1, 10445.43, -8566.56, -92.1, 10452.54, -8565.88, -94.26, 10445.11],
        [-8561.83, -94.26, 10449.71, -8565.88, -94.26, 10445.11, -8565.9, -92.1, 10453.29],
        [-8565.88, -94.26, 10445.11, -8566.56, -92.1, 10452.54, -8565.9, -92.1, 10453.29],
        [-8565.9, -92.1, 10453.29, -8566.56, -92.1, 10452.54, -8570.12, -94.32, 10457.02],
        [-8566.56, -92.1, 10452.54, -8572.84, -92.1, 10445.43, -8570.12, -94.32, 10457.02],
        [-8570.12, -94.32, 10457.02, -8572.84, -92.1, 10445.43, -8577.72, -94.32, 10448.4],
        [-8577.72, -94.32, 10448.4, -8572.84, -92.1, 10445.43, -8573.5, -92.1, 10444.68],
        [-8573.5, -92.1, 10444.68, -8572.84, -92.1, 10445.43, -8568.9, -94.54, 10440.63],
        [-8572.84, -92.1, 10445.43, -8565.88, -94.26, 10445.11, -8568.9, -94.54, 10440.63],
        [-8568.9, -94.54, 10440.63, -8565.88, -94.26, 10445.11, -8565.38, -94.54, 10444.62]
      ]
    }],
    outline: [[-8570.03, 10455.6], [-8563.24, 10449.62], [-8567.26, 10445.06], [-8566.76, 10444.57], [-8568.99, 10442.04], [-8574.87, 10447.22], [-8576.65, 10445.11], [-8579.76, 10447.74], [-8578.24, 10449.54], [-8576.71, 10448.4], [-8576, 10449.2], [-8575.81, 10449.05]],
    balconies: [
      { on: [[-8570.03, 10455.6], [-8563.24, 10449.62]], s0: 0.5, s1: 8.5, floors: [-100.36, -97.43], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8576.31, 10448.49], [-8570.03, 10455.6]], s: 4.74, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8567.89, 10449.68, -91.2]]
  },
  {
    // A cattle stable of 1972 at Unterer Riedweg 4.1 (Viehstall mit Silo in the register) under a wide saddle roof (ridge
    // −90.8; batch 3 of 11/1696/915, 654 m²); its silo is not in the survey, not drawn. No photograph shows it (Mapillary
    // has no views here; no web search for an unnamed building): larch boards over a concrete foot and wide doors are
    // guessed after the stables of the 1970s round Wiesen.
    id: 'w314822144', name: 'the cattle stable at Unterer Riedweg 4.1',
    exclude: [{ x: -8530.6, z: 10436.8, r: 3 }],
    floor: -104.61, storey: 3.05, base: -105.66, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -101.56, colour: C.larch },
    winUpTo: -101.56,
    parts: [
      { ring: [[-8526.04, 10444.29], [-8511.14, 10427.43], [-8522.71, 10417.21], [-8532.19, 10427.94], [-8534.53, 10425.88], [-8549.31, 10442.61], [-8546.98, 10444.67], [-8549.98, 10448.07], [-8540.46, 10456.48], [-8528.09, 10442.47]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8515.75, -90.8, 10422.02, -8516.42, -90.8, 10422.77, -8509.73, -93.96, 10427.34],
        [-8525.95, -93.96, 10445.7, -8509.73, -93.96, 10427.34, -8528, -92.89, 10443.89],
        [-8509.73, -93.96, 10427.34, -8516.42, -90.8, 10422.77, -8528, -92.89, 10443.89],
        [-8516.42, -90.8, 10422.77, -8543.68, -90.8, 10453.63, -8528, -92.89, 10443.89],
        [-8528, -92.89, 10443.89, -8543.68, -90.8, 10453.63, -8540.37, -92.89, 10457.89],
        [-8540.37, -92.89, 10457.89, -8543.68, -90.8, 10453.63, -8544.34, -90.8, 10454.38],
        [-8544.34, -90.8, 10454.38, -8543.68, -90.8, 10453.63, -8551.4, -94.32, 10448.15],
        [-8551.4, -94.32, 10448.15, -8543.68, -90.8, 10453.63, -8548.39, -94.32, 10444.75],
        [-8550.72, -95.48, 10442.7, -8548.39, -94.32, 10444.75, -8534.62, -95.48, 10424.47],
        [-8534.62, -95.48, 10424.47, -8548.39, -94.32, 10444.75, -8532.28, -94.31, 10426.53],
        [-8548.39, -94.32, 10444.75, -8543.68, -90.8, 10453.63, -8532.28, -94.31, 10426.53],
        [-8543.68, -90.8, 10453.63, -8516.42, -90.8, 10422.77, -8532.28, -94.31, 10426.53],
        [-8532.28, -94.31, 10426.53, -8516.42, -90.8, 10422.77, -8522.8, -94.31, 10415.8],
        [-8516.42, -90.8, 10422.77, -8515.75, -90.8, 10422.02, -8522.8, -94.31, 10415.8]
      ]
    }],
    outline: [[-8526.04, 10444.29], [-8511.14, 10427.43], [-8522.71, 10417.21], [-8532.19, 10427.94], [-8534.53, 10425.88], [-8549.31, 10442.61], [-8546.98, 10444.67], [-8549.98, 10448.07], [-8540.46, 10456.48], [-8528.09, 10442.47]],
    doors: [
      { on: [[-8546.98, 10444.67], [-8549.98, 10448.07]], s: 2.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8526.04, 10444.29], [-8511.14, 10427.43]], s: 11.25, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A barn of about 1800 at Eggaltiweg 2.1 under a saddle roof (ridge −19.7; batch 0 of 11/1696/918, 30 m²). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble
    // foot and a hay door are guessed after the old farmhouses and barns of the Oberer Riedweg and the Eggaltiweg above
    // the village (Walser houses of whitewashed stone and dark logs, barns of dark boards on rubble feet).
    id: 'w314831969', name: 'the barn at Eggaltiweg 2.1',
    exclude: [{ x: -8511.2, z: 10084, r: 3 }],
    floor: -29.41, storey: 2.66, base: -30.46, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -26.75, colour: C.barn },
    winUpTo: -26.75,
    parts: [
      { ring: [[-8511.78, 10087.9], [-8507.42, 10084.81], [-8510.66, 10080.23], [-8515.02, 10083.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8509.78, -19.74, 10086.49, -8513.02, -19.74, 10081.91, -8516.41, -21.14, 10083.08],
        [-8516.41, -21.14, 10083.08, -8513.02, -19.74, 10081.91, -8513.6, -19.74, 10081.09],
        [-8513.6, -19.74, 10081.09, -8513.02, -19.74, 10081.91, -8510.42, -21.51, 10078.84],
        [-8510.42, -21.51, 10078.84, -8513.02, -19.74, 10081.91, -8506.02, -21.51, 10085.05],
        [-8513.02, -19.74, 10081.91, -8509.78, -19.74, 10086.49, -8506.02, -21.51, 10085.05],
        [-8506.02, -21.51, 10085.05, -8509.78, -19.74, 10086.49, -8509.21, -19.74, 10087.3],
        [-8509.21, -19.74, 10087.3, -8509.78, -19.74, 10086.49, -8512.02, -21.14, 10089.29],
        [-8509.78, -19.74, 10086.49, -8516.41, -21.14, 10083.08, -8512.02, -21.14, 10089.29]
      ]
    }],
    outline: [[-8511.78, 10087.9], [-8507.42, 10084.81], [-8510.66, 10080.23], [-8515.02, 10083.32]],
    doors: [
      { on: [[-8511.78, 10087.9], [-8507.42, 10084.81]], s: 2.67, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A house at Hauptstrasse 10 (two storeys; Hauptstrasse 12 beside it) under a saddle roof (ridge −106.8; batch 30 of
    // 11/1696/914, 183 m²) with a flat-roofed annex on its west (batch 13, roof −110.4) and a low one on its south (batch
    // 2). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): white render under
    // a storey of dark logs, green shutters and timber balconies to the valley are guessed after the houses along the
    // Hauptstrasse at the village's west end (houses of flats of the 1960s to 1990s, village houses with shutters).
    id: 'w314822140', name: 'the house at Hauptstrasse 10',
    exclude: [{ x: -8504.4, z: 10473.5, r: 3 }, { x: -8514.6, z: 10477.2, r: 3 }, { x: -8504.8, z: 10481.6, r: 3 }],
    floor: -122.83, storey: 2.99, base: -123.88, colour: C.white, shutters: SHUTTERS.green, bay: 1, plinth: 0.35,
    timber: { from: -113.86, colour: C.logs },
    parts: [
      { ring: [[-8494.94, 10475.1], [-8501.04, 10464.45], [-8513.95, 10471.95], [-8507.89, 10482.53]], roof: 0 },
      { ring: [[-8518.44, 10476.35], [-8518.62, 10476.47], [-8519.07, 10475.69], [-8513.62, 10472.53], [-8510.21, 10478.48], [-8516.51, 10482.01], [-8517.12, 10480.97], [-8516.1, 10480.34]], top: -110.43 },
      { ring: [[-8505.96, 10483.96], [-8500.9, 10481.11], [-8502, 10479.15]], roof: 1 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8511.62, -106.75, 10477.54, -8510.96, -106.75, 10477.16, -8514.98, -110.82, 10471.67],
        [-8510.96, -106.75, 10477.16, -8498.01, -106.75, 10469.74, -8514.98, -110.82, 10471.67],
        [-8514.98, -110.82, 10471.67, -8498.01, -106.75, 10469.74, -8500.76, -110.88, 10463.42],
        [-8500.76, -110.88, 10463.42, -8498.01, -106.75, 10469.74, -8497.36, -106.75, 10469.37],
        [-8497.36, -106.75, 10469.37, -8498.01, -106.75, 10469.74, -8493.91, -110.95, 10475.38],
        [-8498.01, -106.75, 10469.74, -8510.96, -106.75, 10477.16, -8493.91, -110.95, 10475.38],
        [-8493.91, -110.95, 10475.38, -8510.96, -106.75, 10477.16, -8508.17, -110.95, 10483.55],
        [-8510.96, -106.75, 10477.16, -8511.62, -106.75, 10477.54, -8508.17, -110.95, 10483.55]
      ]
    }, {
      skin: 'roof',
      tris: [
        [-8501.57, -112.27, 10478.9, -8502, -112.27, 10479.15, -8500.22, -114.1, 10481.29],
        [-8505.72, -114.1, 10484.39, -8500.22, -114.1, 10481.29, -8505.96, -113.76, 10483.96],
        [-8500.22, -114.1, 10481.29, -8502, -112.27, 10479.15, -8505.96, -113.76, 10483.96],
        [-8505.96, -113.76, 10483.96, -8502, -112.27, 10479.15, -8506.64, -112.82, 10482.72],
        [-8502, -112.27, 10479.15, -8507.89, -112.3, 10482.53, -8506.64, -112.82, 10482.72],
        [-8506.64, -112.82, 10482.72, -8507.89, -112.3, 10482.53, -8508.05, -112.4, 10482.78],
        [-8508.05, -112.4, 10482.78, -8507.89, -112.3, 10482.53, -8508.61, -112.23, 10482.81],
        [-8508.7, -111.22, 10481.11, -8509.36, -111.22, 10481.48, -8508.45, -111.56, 10481.55],
        [-8509.36, -111.22, 10481.48, -8508.61, -112.23, 10482.81, -8508.45, -111.56, 10481.55],
        [-8508.61, -112.23, 10482.81, -8507.89, -112.3, 10482.53, -8508.45, -111.56, 10481.55]
      ]
    }],
    steps: [
      [-8508.05, -112.4, 10482.78, -8508.68, -111.55, 10481.67, -8508.68, -112.39, 10481.67],
      [-8508.68, -111.55, 10481.67, -8508.45, -111.55, 10481.55, -8508.68, -112.39, 10481.67],
      [-8508.68, -112.39, 10481.67, -8508.45, -111.55, 10481.55, -8508.45, -112.48, 10481.55]
    ],
    outline: [[-8494.94, 10475.1], [-8501.04, 10464.45], [-8513.95, 10471.95], [-8513.62, 10472.53], [-8519.07, 10475.69], [-8518.62, 10476.47], [-8518.44, 10476.35], [-8516.1, 10480.34], [-8517.12, 10480.97], [-8516.51, 10482.01], [-8510.21, 10478.48], [-8507.89, 10482.53], [-8502, 10479.15], [-8505.96, 10483.96], [-8500.9, 10481.11], [-8502, 10479.15]],
    balconies: [
      { on: [[-8507.89, 10482.53], [-8494.94, 10475.1]], s0: 7, s1: 14.25, floors: [-119.84, -116.85, -113.86], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8507.89, 10482.53], [-8494.94, 10475.1]], s: 7.47, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8509.37, 10480.45, -110.32]]
  },
  {
    // A house of flats of 1990 at Hauptstrasse 8 (three storeys) under a saddle roof (ridge −106.7; batch 21 of
    // 11/1696/914, 145 m²). No photograph shows it (Mapillary has no views here; no web search for an unnamed building):
    // off-white render under a storey of larch boards, brown shutters and timber balconies to the valley are guessed after
    // the houses along the Hauptstrasse at the village's west end (houses of flats of the 1960s to 1990s, village houses
    // with shutters).
    id: 'w1531560673', name: 'the house of flats at Hauptstrasse 8',
    exclude: [{ x: -8488.4, z: 10461.7, r: 3 }],
    floor: -123.49, storey: 2.65, base: -124.54, colour: C.offWhite, shutters: SHUTTERS.brown, bay: 1, plinth: 0.35,
    timber: { from: -112.89, colour: C.larch },
    parts: [
      { ring: [[-8480.98, 10462.71], [-8489.76, 10470.47], [-8494.42, 10465.2], [-8495.79, 10460.53], [-8487.37, 10453.09], [-8480.84, 10460.9]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8494.42, -106.65, 10465.2, -8484.54, -106.66, 10456.47, -8496.07, -108.76, 10460.45],
        [-8496.07, -108.76, 10460.45, -8484.54, -106.66, 10456.47, -8487.35, -108.76, 10452.74],
        [-8487.35, -108.76, 10452.74, -8484.54, -106.66, 10456.47, -8484.36, -106.66, 10456.31],
        [-8484.36, -106.66, 10456.31, -8484.54, -106.66, 10456.47, -8480.82, -109.25, 10460.54],
        [-8480.82, -109.25, 10460.54, -8484.54, -106.66, 10456.47, -8480.84, -109.37, 10460.9],
        [-8480.84, -109.37, 10460.9, -8484.54, -106.66, 10456.47, -8480.98, -109.97, 10462.71],
        [-8484.54, -106.66, 10456.47, -8494.42, -106.65, 10465.2, -8480.98, -109.97, 10462.71],
        [-8480.98, -109.97, 10462.71, -8494.42, -106.65, 10465.2, -8481, -110.07, 10463.02],
        [-8481, -110.07, 10463.02, -8494.42, -106.65, 10465.2, -8481.01, -110.08, 10463.07],
        [-8481.01, -110.08, 10463.07, -8494.42, -106.65, 10465.2, -8489.78, -110.09, 10470.82],
        [-8489.78, -110.09, 10470.82, -8494.42, -106.65, 10465.2, -8494.61, -106.65, 10465.37],
        [-8494.42, -106.65, 10465.2, -8496.07, -108.76, 10460.45, -8494.61, -106.65, 10465.37],
        [-8496.07, -108.76, 10460.45, -8494.63, -106.67, 10465.34, -8494.61, -106.65, 10465.37]
      ]
    }],
    outline: [[-8480.98, 10462.71], [-8489.76, 10470.47], [-8494.42, 10465.2], [-8495.79, 10460.53], [-8487.37, 10453.09], [-8480.84, 10460.9]],
    balconies: [
      { on: [[-8489.76, 10470.47], [-8480.98, 10462.71]], s0: 0.5, s1: 11, floors: [-120.84, -118.19, -115.54, -112.89], depth: 1.3, rail: 'timber' }
    ],
    doors: [
      { on: [[-8495.79, 10460.53], [-8494.42, 10465.2]], s: 2.43, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-8488.54, 10458.81, -105.75]]
  },
  {
    // A small hut east of Wiesner Alpweg 15 (OpenStreetMap's w215646949, in no list of the round (under 50 m² there), its
    // streamed volume would stand as a blank box: batch 0 of 11/1690/923, 26 m², ridge 373.7). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): dark weathered logs on a low rubble foot after
    // the huts of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble
    // feet, small windows with shutters, grey roofs of sheet metal, all guessed.
    id: 'w215646949', name: 'the small hut east of Wiesner Alpweg 15',
    exclude: [{ x: -9456.5, z: 9506.2, r: 3 }],
    floor: 367.24, storey: 2.65, base: 366.19, colour: C.stone, shutters: SHUTTERS.none, bay: 0.85, plinth: 0.35,
    timber: { from: 367.24, colour: C.logs },
    winUpTo: 369.89,
    parts: [
      { ring: [[-9453.86, 9508.92], [-9455.23, 9502.65], [-9459.12, 9503.5], [-9457.74, 9509.77]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9457.1, 373.69, 9502.55, -9456.99, 373.69, 9503.04, -9454.85, 372.53, 9502.05],
        [-9454.85, 372.53, 9502.05, -9456.99, 373.69, 9503.04, -9453.26, 372.53, 9509.3],
        [-9456.99, 373.69, 9503.04, -9455.62, 373.69, 9509.31, -9453.26, 372.53, 9509.3],
        [-9453.26, 372.53, 9509.3, -9455.62, 373.69, 9509.31, -9455.51, 373.69, 9509.8],
        [-9455.51, 373.69, 9509.8, -9455.62, 373.69, 9509.31, -9458.13, 372.53, 9510.37],
        [-9455.62, 373.69, 9509.31, -9456.99, 373.69, 9503.04, -9458.13, 372.53, 9510.37],
        [-9458.13, 372.53, 9510.37, -9456.99, 373.69, 9503.04, -9459.71, 372.53, 9503.12],
        [-9456.99, 373.69, 9503.04, -9457.1, 373.69, 9502.55, -9459.71, 372.53, 9503.12]
      ]
    }],
    outline: [[-9453.86, 9508.92], [-9455.23, 9502.65], [-9459.12, 9503.5], [-9457.74, 9509.77]],
    doors: [
      { on: [[-9455.23, 9502.65], [-9459.12, 9503.5]], s: 1.99, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9457.42, 9505.28, 374.59]]
  },
  {
    // A shed between the huts at Wiesner Alpweg 12 and 15 (OpenStreetMap's w215646950, in no list of the round (under 50
    // m² there), its streamed volume would stand as a blank box: batch 19 of 11/1690/924, 16 m², ridge 374.1). No
    // photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over
    // a rubble foot and a door are guessed after the huts of the Wiesner Alp (about 1925–1940 m) in the web's pictures:
    // log huts of dark weathered logs on low rubble feet, small windows with shutters, grey roofs of sheet metal.
    id: 'w215646950', name: 'the shed between Wiesner Alpweg 12 and 15',
    exclude: [{ x: -9469.2, z: 9486.9, r: 3 }],
    floor: 368.44, storey: 2.65, base: 367.39, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 371.09, colour: C.greyLogs },
    winUpTo: 371.09,
    parts: [
      { ring: [[-9471.15, 9489.01], [-9467.35, 9488.98], [-9467.38, 9484.79], [-9471.18, 9484.82]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9466.39, 373.13, 9483.79, -9467.37, 374.11, 9486.88, -9466.37, 374.11, 9486.87],
        [-9466.37, 374.11, 9486.87, -9467.37, 374.11, 9486.88, -9466.35, 373.13, 9489.98],
        [-9467.37, 374.11, 9486.88, -9471.16, 374.11, 9486.9, -9466.35, 373.13, 9489.98],
        [-9466.35, 373.13, 9489.98, -9471.16, 374.11, 9486.9, -9472.14, 373.13, 9490.02],
        [-9472.14, 373.13, 9490.02, -9471.16, 374.11, 9486.9, -9472.16, 374.11, 9486.91],
        [-9472.16, 374.11, 9486.91, -9471.16, 374.11, 9486.9, -9472.19, 373.13, 9483.83],
        [-9471.16, 374.11, 9486.9, -9467.37, 374.11, 9486.88, -9472.19, 373.13, 9483.83],
        [-9467.37, 374.11, 9486.88, -9466.39, 373.13, 9483.79, -9472.19, 373.13, 9483.83]
      ]
    }],
    outline: [[-9471.15, 9489.01], [-9467.35, 9488.98], [-9467.38, 9484.79], [-9471.18, 9484.82]],
    doors: [
      { on: [[-9467.38, 9484.79], [-9471.18, 9484.82]], s: 1.9, w: 2.9, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small hut further east of Wiesner Alpweg 15 (OpenStreetMap's w215646935, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 0 of 11/1691/924, 27 m², ridge 372.5). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): the huts of the Wiesner Alp (about
    // 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small windows with shutters,
    // grey roofs of sheet metal, all guessed.
    id: 'w215646935', name: 'the small hut east of Wiesner Alpweg 15',
    exclude: [{ x: -9451, z: 9496.1, r: 3 }],
    floor: 365.51, storey: 2.85, base: 364.46, colour: C.stone, shutters: SHUTTERS.green, bay: 0.85, plinth: 0.35,
    timber: { from: 365.51, colour: C.greyLogs },
    winUpTo: 368.36,
    parts: [
      { ring: [[-9447.86, 9498.03], [-9449.12, 9493], [-9454.2, 9494.26], [-9452.95, 9499.29]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9451.83, 372.54, 9493.16, -9451.71, 372.54, 9493.64, -9448.75, 371.38, 9492.39],
        [-9448.75, 371.38, 9492.39, -9451.71, 372.54, 9493.64, -9447.26, 371.38, 9498.39],
        [-9451.71, 372.54, 9493.64, -9450.46, 372.54, 9498.67, -9447.26, 371.38, 9498.39],
        [-9447.26, 371.38, 9498.39, -9450.46, 372.54, 9498.67, -9450.34, 372.54, 9499.16],
        [-9450.34, 372.54, 9499.16, -9450.46, 372.54, 9498.67, -9453.31, 371.38, 9499.9],
        [-9450.46, 372.54, 9498.67, -9451.71, 372.54, 9493.64, -9453.31, 371.38, 9499.9],
        [-9453.31, 371.38, 9499.9, -9451.71, 372.54, 9493.64, -9454.81, 371.38, 9493.89],
        [-9451.71, 372.54, 9493.64, -9451.83, 372.54, 9493.16, -9454.81, 371.38, 9493.89]
      ]
    }],
    outline: [[-9447.86, 9498.03], [-9449.12, 9493], [-9454.2, 9494.26], [-9452.95, 9499.29]],
    doors: [
      { on: [[-9449.12, 9493], [-9454.2, 9494.26]], s: 2.62, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9452.18, 9495.48, 373.44]]
  },
  {
    // A stable at the east end of the alp's huts (OpenStreetMap's w215646937, in no list of the round (under 50 m² there),
    // its streamed volume would stand as a blank box: batch 1 of 11/1691/924, 22 m² of walls under a longer roof, ridge
    // 370.0). No photograph shows it (Mapillary has no views here; no web search for an unnamed building): grey weathered
    // boards over a rubble foot and a door are guessed after the huts of the Wiesner Alp (about 1925–1940 m) in the web's
    // pictures: log huts of dark weathered logs on low rubble feet, small windows with shutters, grey roofs of sheet
    // metal.
    id: 'w215646937', name: 'the stable at the alp\'s east end',
    exclude: [{ x: -9438.6, z: 9482.2, r: 3 }],
    floor: 362.92, storey: 2.65, base: 361.87, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 365.57, colour: C.greyLogs },
    winUpTo: 365.57,
    parts: [
      { ring: [[-9435.8, 9484.02], [-9437.4, 9479.14], [-9440.86, 9480.27], [-9440.51, 9481.34], [-9441.34, 9481.71], [-9440.12, 9485.44]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9441.49, 369.12, 9479.95, -9439.66, 369.97, 9479.88, -9439.81, 369.97, 9479.4],
        [-9439.81, 369.97, 9479.4, -9439.66, 369.97, 9479.88, -9437.08, 368.3, 9478.51],
        [-9437.08, 368.3, 9478.51, -9439.66, 369.97, 9479.88, -9435.17, 368.3, 9484.34],
        [-9439.66, 369.97, 9479.88, -9438.06, 369.97, 9484.76, -9435.17, 368.3, 9484.34],
        [-9435.17, 368.3, 9484.34, -9438.06, 369.97, 9484.76, -9437.9, 369.97, 9485.24],
        [-9437.9, 369.97, 9485.24, -9438.06, 369.97, 9484.76, -9440.44, 368.68, 9486.07],
        [-9441.96, 368.68, 9481.43, -9440.44, 368.68, 9486.07, -9441.12, 369.12, 9481.07],
        [-9440.44, 368.68, 9486.07, -9438.06, 369.97, 9484.76, -9441.12, 369.12, 9481.07],
        [-9438.06, 369.97, 9484.76, -9439.66, 369.97, 9479.88, -9441.12, 369.12, 9481.07],
        [-9439.66, 369.97, 9479.88, -9441.49, 369.12, 9479.95, -9441.12, 369.12, 9481.07]
      ]
    }],
    outline: [[-9435.8, 9484.02], [-9437.4, 9479.14], [-9440.86, 9480.27], [-9440.51, 9481.34], [-9441.34, 9481.71], [-9440.12, 9485.44]],
    doors: [
      { on: [[-9440.12, 9485.44], [-9435.8, 9484.02]], s: 2.27, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A small hut east of Wiesner Alpweg 10 (OpenStreetMap's w215646925, in no list of the round (under 50 m² there), its
    // streamed volume would stand as a blank box: batch 2 of 11/1691/924, 23 m², ridge 371.2). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): the huts of the Wiesner Alp (about 1925–1940
    // m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small windows with shutters, grey
    // roofs of sheet metal, all guessed.
    id: 'w215646925', name: 'the small hut east of Wiesner Alpweg 10',
    exclude: [{ x: -9446.3, z: 9474.5, r: 3 }],
    floor: 364.24, storey: 2.65, base: 363.19, colour: C.stone, shutters: SHUTTERS.none, bay: 0.85, plinth: 0.35,
    timber: { from: 364.24, colour: C.greyLogs },
    winUpTo: 366.89,
    parts: [
      { ring: [[-9443.67, 9476.64], [-9444.94, 9471.37], [-9448.98, 9472.35], [-9447.71, 9477.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9448.08, 369.43, 9478.22, -9448.34, 371.2, 9475, -9448.83, 371.2, 9475.12],
        [-9448.83, 371.2, 9475.12, -9448.34, 371.2, 9475, -9449.58, 369.76, 9471.98],
        [-9448.34, 371.2, 9475, -9444.3, 371.2, 9474.02, -9449.58, 369.76, 9471.98],
        [-9449.58, 369.76, 9471.98, -9444.3, 371.2, 9474.02, -9444.57, 369.76, 9470.77],
        [-9444.57, 369.76, 9470.77, -9444.3, 371.2, 9474.02, -9443.81, 371.2, 9473.91],
        [-9443.81, 371.2, 9473.91, -9444.3, 371.2, 9474.02, -9443.06, 369.43, 9477.01],
        [-9444.3, 371.2, 9474.02, -9448.34, 371.2, 9475, -9443.06, 369.43, 9477.01],
        [-9448.34, 371.2, 9475, -9448.08, 369.43, 9478.22, -9443.06, 369.43, 9477.01]
      ]
    }],
    outline: [[-9443.67, 9476.64], [-9444.94, 9471.37], [-9448.98, 9472.35], [-9447.71, 9477.62]],
    doors: [
      { on: [[-9448.98, 9472.35], [-9447.71, 9477.62]], s: 2.71, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9446.86, 9475.57, 372.1]]
  },
  {
    // A hut west of Wiesner Alpweg 21 (no OpenStreetMap building; its streamed volume would stand as a blank box among the
    // huts: batch 1 of 11/1690/924, 36 m², ridge 379.8). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): the huts of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of
    // dark weathered logs on low rubble feet, small windows with shutters, grey roofs of sheet metal, all guessed.
    id: 'w215646924', name: 'the hut west of Wiesner Alpweg 21',
    exclude: [{ x: -9521.6, z: 9464.8, r: 3 }],
    floor: 372.66, storey: 2.76, base: 371.61, colour: C.stone, shutters: SHUTTERS.green, bay: 0.85, plinth: 0.35,
    timber: { from: 372.66, colour: C.greyLogs },
    winUpTo: 375.42,
    parts: [
      { ring: [[-9517.63, 9463.33], [-9522.27, 9460.62], [-9525.6, 9466.34], [-9520.96, 9469.04]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9519.36, 379.75, 9466.3, -9524, 379.75, 9463.6, -9520.6, 378.18, 9470.41],
        [-9520.6, 378.18, 9470.41, -9524, 379.75, 9463.6, -9526.97, 378.18, 9466.7],
        [-9526.97, 378.18, 9466.7, -9524, 379.75, 9463.6, -9524.87, 379.75, 9463.09],
        [-9524.87, 379.75, 9463.09, -9524, 379.75, 9463.6, -9522.63, 378.2, 9459.25],
        [-9522.63, 378.2, 9459.25, -9524, 379.75, 9463.6, -9516.26, 378.2, 9462.97],
        [-9524, 379.75, 9463.6, -9519.36, 379.75, 9466.3, -9516.26, 378.2, 9462.97],
        [-9516.26, 378.2, 9462.97, -9519.36, 379.75, 9466.3, -9518.5, 379.75, 9466.81],
        [-9519.36, 379.75, 9466.3, -9520.6, 378.18, 9470.41, -9518.5, 379.75, 9466.81]
      ]
    }],
    outline: [[-9517.63, 9463.33], [-9522.27, 9460.62], [-9525.6, 9466.34], [-9520.96, 9469.04]],
    doors: [
      { on: [[-9517.63, 9463.33], [-9522.27, 9460.62]], s: 2.69, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9523.09, 9465.17, 380.65]]
  },
  {
    // A stable at the west end of the alp's huts (no OpenStreetMap building; its streamed volume would stand as a blank
    // box among the huts: batch 7 of 11/1690/924, 46 m², ridge 378.6). No photograph shows it (Mapillary has no views
    // here; no web search for an unnamed building): grey weathered boards over a rubble foot and a hay door are guessed
    // after the huts of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low
    // rubble feet, small windows with shutters, grey roofs of sheet metal.
    id: 'w215646940', name: 'the stable at the alp\'s west end',
    exclude: [{ x: -9534.2, z: 9418.7, r: 3 }],
    floor: 371.19, storey: 2.98, base: 370.14, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 374.17, colour: C.greyLogs },
    winUpTo: 374.17,
    parts: [
      { ring: [[-9530.79, 9415.4], [-9537.77, 9415.4], [-9537.77, 9421.99], [-9530.79, 9421.99]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9529.79, 378.6, 9418.79, -9530.79, 378.6, 9418.79, -9529.79, 377.2, 9422.99],
        [-9529.79, 377.2, 9422.99, -9530.79, 378.6, 9418.79, -9538.77, 377.2, 9422.99],
        [-9530.79, 378.6, 9418.79, -9537.77, 378.6, 9418.79, -9538.77, 377.2, 9422.99],
        [-9538.77, 377.2, 9422.99, -9537.77, 378.6, 9418.79, -9538.77, 378.6, 9418.79],
        [-9538.77, 378.6, 9418.79, -9537.77, 378.6, 9418.79, -9538.77, 377.19, 9414.4],
        [-9538.77, 377.19, 9414.4, -9537.77, 378.6, 9418.79, -9529.79, 377.19, 9414.4],
        [-9537.77, 378.6, 9418.79, -9530.79, 378.6, 9418.79, -9529.79, 377.19, 9414.4],
        [-9530.79, 378.6, 9418.79, -9529.79, 378.6, 9418.79, -9529.79, 377.19, 9414.4]
      ]
    }],
    outline: [[-9530.79, 9415.4], [-9537.77, 9415.4], [-9537.77, 9421.99], [-9530.79, 9421.99]],
    doors: [
      { on: [[-9530.79, 9421.99], [-9530.79, 9415.4]], s: 3.3, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9530.79, 9415.4], [-9537.77, 9415.4]], s: 3.49, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut west of Wiesner Alpweg 20 (no OpenStreetMap building; its streamed volume would stand as a blank box among the
    // huts: batch 8 of 11/1690/924, 33 m², ridge 380.7). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): dark weathered logs on a low rubble foot after the huts of the Wiesner Alp (about
    // 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small windows with shutters,
    // grey roofs of sheet metal, all guessed.
    id: 'w215646892', name: 'the hut north of Wiesner Alpweg 20',
    exclude: [{ x: -9515.1, z: 9447.1, r: 3 }],
    floor: 373.06, storey: 3.03, base: 372.01, colour: C.stone, shutters: SHUTTERS.none, bay: 0.85, plinth: 0.35,
    timber: { from: 373.06, colour: C.logs },
    winUpTo: 376.09,
    parts: [
      { ring: [[-9514.1, 9450.55], [-9518.57, 9450.07], [-9517.92, 9444.03], [-9511.73, 9444.69]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9518.2, 380.67, 9446.65, -9514.73, 380.67, 9447.02, -9518.81, 379.39, 9442.93],
        [-9510.73, 379.74, 9444.8, -9510.62, 379.39, 9443.8, -9511.73, 379.74, 9444.69],
        [-9510.62, 379.39, 9443.8, -9518.81, 379.39, 9442.93, -9511.73, 379.74, 9444.69],
        [-9518.81, 379.39, 9442.93, -9514.73, 380.67, 9447.02, -9511.73, 379.74, 9444.69],
        [-9512.01, 380.67, 9447.32, -9511.73, 379.74, 9444.69, -9513.73, 380.67, 9447.13],
        [-9511.73, 379.74, 9444.69, -9514.73, 380.67, 9447.02, -9513.73, 380.67, 9447.13],
        [-9513.73, 380.67, 9447.13, -9514.73, 380.67, 9447.02, -9514.1, 379.48, 9450.55],
        [-9514.73, 380.67, 9447.02, -9518.2, 380.67, 9446.65, -9514.1, 379.48, 9450.55],
        [-9514.21, 379.14, 9451.54, -9514.1, 379.48, 9450.55, -9519.67, 379.14, 9450.95],
        [-9514.1, 379.48, 9450.55, -9518.2, 380.67, 9446.65, -9519.67, 379.14, 9450.95],
        [-9519.67, 379.14, 9450.95, -9518.2, 380.67, 9446.65, -9519.19, 380.67, 9446.55],
        [-9518.2, 380.67, 9446.65, -9518.81, 379.39, 9442.93, -9519.19, 380.67, 9446.55]
      ]
    }],
    outline: [[-9514.1, 9450.55], [-9518.57, 9450.07], [-9517.92, 9444.03], [-9511.73, 9444.69]],
    doors: [
      { on: [[-9518.57, 9450.07], [-9514.1, 9450.55]], s: 2.25, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9514.43, 9446.16, 381.57]]
  },
  {
    // A hut west of Wiesner Alpweg 30 (no OpenStreetMap building; its streamed volume would stand as a blank box among the
    // huts: batch 12 of 11/1690/924, 51 m², ridge 380.8). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): the huts of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of
    // dark weathered logs on low rubble feet, small windows with shutters, grey roofs of sheet metal, all guessed.
    id: 'w215646919', name: 'the hut west of Wiesner Alpweg 30',
    exclude: [{ x: -9512.5, z: 9432.4, r: 3 }],
    floor: 372.25, storey: 3.29, base: 371.2, colour: C.stone, shutters: SHUTTERS.brown, bay: 0.85, plinth: 0.35,
    timber: { from: 372.25, colour: C.greyLogs },
    winUpTo: 375.54,
    parts: [
      { ring: [[-9508.82, 9429.02], [-9515.62, 9428.49], [-9516.2, 9435.91], [-9509.4, 9436.43]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9515.93, 380.8, 9432.48, -9509.13, 380.8, 9433.01, -9507.75, 378.8, 9428.09],
        [-9507.75, 378.8, 9428.09, -9509.13, 380.8, 9433.01, -9508.14, 380.8, 9433.09],
        [-9508.14, 380.8, 9433.09, -9509.13, 380.8, 9433.01, -9508.48, 378.82, 9437.51],
        [-9509.13, 380.8, 9433.01, -9515.93, 380.8, 9432.48, -9508.48, 378.82, 9437.51],
        [-9508.48, 378.82, 9437.51, -9515.93, 380.8, 9432.48, -9517.27, 378.82, 9436.83],
        [-9517.27, 378.82, 9436.83, -9515.93, 380.8, 9432.48, -9516.93, 380.8, 9432.41],
        [-9516.93, 380.8, 9432.41, -9515.93, 380.8, 9432.48, -9516.54, 378.8, 9427.42],
        [-9515.93, 380.8, 9432.48, -9507.75, 378.8, 9428.09, -9516.54, 378.8, 9427.42]
      ]
    }],
    outline: [[-9508.82, 9429.02], [-9515.62, 9428.49], [-9516.2, 9435.91], [-9509.4, 9436.43]],
    doors: [
      { on: [[-9509.4, 9436.43], [-9508.82, 9429.02]], s: 3.72, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9511.15, 9431.95, 381.7]]
  },
  {
    // A stable at the alp's west end (no OpenStreetMap building; its streamed volume would stand as a blank box among the
    // huts: batch 13 of 11/1690/924, 52 m², ridge 380.1). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): grey weathered boards over a rubble foot and a hay door are guessed after the huts
    // of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet,
    // small windows with shutters, grey roofs of sheet metal.
    id: 'w215646978', name: 'the stable west of Wiesner Alpweg 30',
    exclude: [{ x: -9525.7, z: 9433.2, r: 3 }],
    floor: 372.25, storey: 3.04, base: 371.2, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 375.29, colour: C.greyLogs },
    winUpTo: 375.29,
    parts: [
      { ring: [[-9520.69, 9432.74], [-9525.77, 9428.13], [-9530.83, 9433.71], [-9525.75, 9438.32]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9528.48, 380.09, 9431.12, -9523.4, 380.09, 9435.73, -9519.28, 378.34, 9432.67],
        [-9519.28, 378.34, 9432.67, -9523.4, 380.09, 9435.73, -9522.66, 380.09, 9436.4],
        [-9522.66, 380.09, 9436.4, -9523.4, 380.09, 9435.73, -9525.68, 378.32, 9439.73],
        [-9523.4, 380.09, 9435.73, -9528.48, 380.09, 9431.12, -9525.68, 378.32, 9439.73],
        [-9525.68, 378.32, 9439.73, -9528.48, 380.09, 9431.12, -9532.24, 378.32, 9433.78],
        [-9532.24, 378.32, 9433.78, -9528.48, 380.09, 9431.12, -9529.22, 380.09, 9430.45],
        [-9529.22, 380.09, 9430.45, -9528.48, 380.09, 9431.12, -9525.84, 378.34, 9426.72],
        [-9528.48, 380.09, 9431.12, -9519.28, 378.34, 9432.67, -9525.84, 378.34, 9426.72]
      ]
    }],
    outline: [[-9520.69, 9432.74], [-9525.77, 9428.13], [-9530.83, 9433.71], [-9525.75, 9438.32]],
    doors: [
      { on: [[-9520.69, 9432.74], [-9525.77, 9428.13]], s: 3.43, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9525.77, 9428.13], [-9530.83, 9433.71]], s: 3.77, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut west of Wiesner Alpweg 32 (no OpenStreetMap building; its streamed volume would stand as a blank box among the
    // huts: batch 14 of 11/1690/924, 46 m², ridge 377.8). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): the huts of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of
    // dark weathered logs on low rubble feet, small windows with shutters, grey roofs of sheet metal, all guessed.
    id: 'w215646967', name: 'the hut west of Wiesner Alpweg 32',
    exclude: [{ x: -9515.2, z: 9405.2, r: 3 }],
    floor: 370.05, storey: 3.11, base: 369, colour: C.stone, shutters: SHUTTERS.green, bay: 0.85, plinth: 0.35,
    timber: { from: 370.05, colour: C.greyLogs },
    winUpTo: 373.16,
    parts: [
      { ring: [[-9517.23, 9409.7], [-9511.21, 9407.95], [-9513.27, 9400.85], [-9519.29, 9402.6]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9511.29, 377.79, 9404.07, -9512.25, 377.79, 9404.35, -9509.97, 376.32, 9408.63],
        [-9509.97, 376.32, 9408.63, -9512.25, 377.79, 9404.35, -9517.91, 376.32, 9410.94],
        [-9512.25, 377.79, 9404.35, -9518.27, 377.79, 9406.1, -9517.91, 376.32, 9410.94],
        [-9517.91, 376.32, 9410.94, -9518.27, 377.79, 9406.1, -9519.23, 377.79, 9406.38],
        [-9519.23, 377.79, 9406.38, -9518.27, 377.79, 9406.1, -9520.53, 376.32, 9401.92],
        [-9520.53, 376.32, 9401.92, -9518.27, 377.79, 9406.1, -9512.59, 376.32, 9399.61],
        [-9518.27, 377.79, 9406.1, -9512.25, 377.79, 9404.35, -9512.59, 376.32, 9399.61],
        [-9512.25, 377.79, 9404.35, -9511.29, 377.79, 9404.07, -9512.59, 376.32, 9399.61]
      ]
    }],
    outline: [[-9517.23, 9409.7], [-9511.21, 9407.95], [-9513.27, 9400.85], [-9519.29, 9402.6]],
    doors: [
      { on: [[-9519.29, 9402.6], [-9517.23, 9409.7]], s: 3.7, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9514.32, 9404.01, 378.69]]
  },
  {
    // A stable at the south-west corner of the alp's huts (no OpenStreetMap building; its streamed volume would stand as a
    // blank box among the huts: batch 15 of 11/1690/924, 65 m², ridge 377.7). No photograph shows it (Mapillary has no
    // views here; no web search for an unnamed building): grey weathered boards over a rubble foot and a hay door are
    // guessed after the huts of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs
    // on low rubble feet, small windows with shutters, grey roofs of sheet metal.
    id: 'w215646930', name: 'the stable at the alp\'s south-west corner',
    exclude: [{ x: -9520.7, z: 9393.5, r: 3 }],
    floor: 369.46, storey: 3.27, base: 368.41, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 372.73, colour: C.greyLogs },
    winUpTo: 372.73,
    parts: [
      { ring: [[-9523.47, 9398.55], [-9515.74, 9396.26], [-9518.05, 9388.48], [-9525.78, 9390.78]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9524.64, 377.74, 9394.62, -9516.91, 377.74, 9392.32, -9517.55, 376.1, 9387.55],
        [-9517.55, 376.1, 9387.55, -9516.91, 377.74, 9392.32, -9516.19, 377.74, 9392.11],
        [-9516.19, 377.74, 9392.11, -9516.91, 377.74, 9392.32, -9514.81, 376.16, 9396.76],
        [-9516.91, 377.74, 9392.32, -9524.64, 377.74, 9394.62, -9514.81, 376.16, 9396.76],
        [-9514.81, 376.16, 9396.76, -9524.64, 377.74, 9394.62, -9523.98, 376.16, 9399.49],
        [-9523.98, 376.16, 9399.49, -9524.64, 377.74, 9394.62, -9525.36, 377.74, 9394.83],
        [-9525.36, 377.74, 9394.83, -9524.64, 377.74, 9394.62, -9526.72, 376.1, 9390.27],
        [-9524.64, 377.74, 9394.62, -9517.55, 376.1, 9387.55, -9526.72, 376.1, 9390.27]
      ]
    }],
    outline: [[-9523.47, 9398.55], [-9515.74, 9396.26], [-9518.05, 9388.48], [-9525.78, 9390.78]],
    doors: [
      { on: [[-9525.78, 9390.78], [-9523.47, 9398.55]], s: 4.05, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-9515.74, 9396.26], [-9518.05, 9388.48]], s: 4.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A hut north-west of Wiesner Alpweg 20 (no OpenStreetMap building; its streamed volume would stand as a blank box
    // among the huts: batch 20 of 11/1690/924, 52 m², ridge 381.1). No photograph shows it (Mapillary has no views here;
    // no web search for an unnamed building): the huts of the Wiesner Alp (about 1925–1940 m) in the web's pictures: log
    // huts of dark weathered logs on low rubble feet, small windows with shutters, grey roofs of sheet metal, all guessed.
    id: null, name: 'the hut north-west of Wiesner Alpweg 20',
    exclude: [{ x: -9510.6, z: 9449.1, r: 3 }],
    floor: 373.09, storey: 2.94, base: 372.04, colour: C.stone, shutters: SHUTTERS.red, bay: 0.85, plinth: 0.35,
    timber: { from: 373.09, colour: C.greyLogs },
    winUpTo: 376.03,
    parts: [
      { ring: [[-9511.73, 9444.69], [-9506.9, 9445.21], [-9507.77, 9453.34], [-9514.32, 9452.64], [-9513.73, 9447.13]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9507.31, 381.13, 9449.07, -9513.86, 381.13, 9448.37, -9506.88, 378.92, 9454.44],
        [-9506.88, 378.92, 9454.44, -9513.86, 381.13, 9448.37, -9515.42, 378.92, 9453.53],
        [-9515.42, 378.92, 9453.53, -9513.86, 381.13, 9448.37, -9514.86, 381.13, 9448.26],
        [-9514.86, 381.13, 9448.26, -9513.86, 381.13, 9448.37, -9514.73, 380.69, 9447.02],
        [-9514.73, 380.69, 9447.02, -9513.86, 381.13, 9448.37, -9513.73, 380.69, 9447.13],
        [-9513.73, 380.69, 9447.13, -9513.86, 381.13, 9448.37, -9512.01, 380.69, 9447.32],
        [-9513.86, 381.13, 9448.37, -9507.31, 381.13, 9449.07, -9512.01, 380.69, 9447.32],
        [-9511.73, 379.76, 9444.69, -9512.01, 380.69, 9447.32, -9510.73, 379.76, 9444.8],
        [-9512.01, 380.69, 9447.32, -9507.31, 381.13, 9449.07, -9510.73, 379.76, 9444.8],
        [-9510.62, 379.41, 9443.8, -9510.73, 379.76, 9444.8, -9505.8, 379.41, 9444.32],
        [-9510.73, 379.76, 9444.8, -9507.31, 381.13, 9449.07, -9505.8, 379.41, 9444.32],
        [-9505.8, 379.41, 9444.32, -9507.31, 381.13, 9449.07, -9506.32, 381.13, 9449.18],
        [-9507.31, 381.13, 9449.07, -9506.88, 378.92, 9454.44, -9506.32, 381.13, 9449.18]
      ]
    }],
    outline: [[-9511.73, 9444.69], [-9506.9, 9445.21], [-9507.77, 9453.34], [-9514.32, 9452.64], [-9513.73, 9447.13]],
    doors: [
      { on: [[-9514.32, 9452.64], [-9507.77, 9453.34]], s: 3.29, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9511.97, 9449.48, 382.03]]
  },
  {
    // A hut between Wiesner Alpweg 32 and the alp's west end (no OpenStreetMap building; its streamed volume would stand
    // as a blank box among the huts: batch 23 of 11/1690/924, 57 m², ridge 379.7). No photograph shows it (Mapillary has
    // no views here; no web search for an unnamed building): dark weathered logs on a low rubble foot after the huts of
    // the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small
    // windows with shutters, grey roofs of sheet metal, all guessed.
    id: 'w215646987', name: 'the hut west of Wiesner Alpweg 32',
    exclude: [{ x: -9519.7, z: 9421, r: 3 }],
    floor: 371.45, storey: 3.28, base: 370.4, colour: C.stone, shutters: SHUTTERS.none, bay: 0.85, plinth: 0.35,
    timber: { from: 371.45, colour: C.logs },
    winUpTo: 374.73,
    parts: [
      { ring: [[-9516.09, 9417.04], [-9523.11, 9416.89], [-9523.28, 9425], [-9516.26, 9425.14]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9515.18, 379.73, 9421.48, -9516.18, 379.73, 9421.46, -9515.28, 378.24, 9426.16],
        [-9515.28, 378.24, 9426.16, -9516.18, 379.73, 9421.46, -9524.3, 378.24, 9425.98],
        [-9516.18, 379.73, 9421.46, -9523.2, 379.73, 9421.31, -9524.3, 378.24, 9425.98],
        [-9524.3, 378.24, 9425.98, -9523.2, 379.73, 9421.31, -9524.2, 379.73, 9421.3],
        [-9524.2, 379.73, 9421.3, -9523.2, 379.73, 9421.31, -9524.09, 378.06, 9415.87],
        [-9523.2, 379.73, 9421.31, -9516.18, 379.73, 9421.46, -9524.09, 378.06, 9415.87],
        [-9524.09, 378.06, 9415.87, -9516.18, 379.73, 9421.46, -9515.07, 378.06, 9416.05],
        [-9516.18, 379.73, 9421.46, -9515.18, 379.73, 9421.48, -9515.07, 378.06, 9416.05]
      ]
    }],
    outline: [[-9516.09, 9417.04], [-9523.11, 9416.89], [-9523.28, 9425], [-9516.26, 9425.14]],
    doors: [
      { on: [[-9516.26, 9425.14], [-9516.09, 9417.04]], s: 4.05, w: 1.1, colour: [0.22, 0.11, 0.05] }
    ],
    chimneys: [[-9518.32, 9420.52, 380.63]]
  },
  {
    // A shed west of Wiesner Alpweg 21 (no OpenStreetMap building; its streamed volume would stand as a blank box among
    // the huts: batch 27 of 11/1690/924, 23 m², ridge 378.6). No photograph shows it (Mapillary has no views here; no web
    // search for an unnamed building): grey weathered boards over a rubble foot and a door are guessed after the huts of
    // the Wiesner Alp (about 1925–1940 m) in the web's pictures: log huts of dark weathered logs on low rubble feet, small
    // windows with shutters, grey roofs of sheet metal.
    id: 'w215646957', name: 'the shed west of Wiesner Alpweg 21',
    exclude: [{ x: -9509.9, z: 9470.1, r: 3 }],
    floor: 372.65, storey: 2.65, base: 371.6, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: 375.3, colour: C.greyLogs },
    winUpTo: 375.3,
    parts: [
      { ring: [[-9509.22, 9473.45], [-9506.65, 9469.25], [-9510.69, 9466.77], [-9513.26, 9470.97]], roof: 0 }
    ],
    roofs: [{
      skin: 'slate',
      tris: [
        [-9508.01, 378.6, 9471.47, -9512.06, 378.6, 9469, -9508.89, 377.48, 9474.82],
        [-9508.89, 377.48, 9474.82, -9512.06, 378.6, 9469, -9514.64, 377.48, 9471.3],
        [-9514.64, 377.48, 9471.3, -9512.06, 378.6, 9469, -9512.91, 378.6, 9468.48],
        [-9512.91, 378.6, 9468.48, -9512.06, 378.6, 9469, -9511.02, 377.48, 9465.4],
        [-9512.06, 378.6, 9469, -9508.01, 378.6, 9471.47, -9511.02, 377.48, 9465.4],
        [-9511.02, 377.48, 9465.4, -9508.01, 378.6, 9471.47, -9505.27, 377.48, 9468.91],
        [-9505.27, 377.48, 9468.91, -9508.01, 378.6, 9471.47, -9507.16, 378.6, 9471.99],
        [-9508.01, 378.6, 9471.47, -9508.89, 377.48, 9474.82, -9507.16, 378.6, 9471.99]
      ]
    }],
    outline: [[-9509.22, 9473.45], [-9506.65, 9469.25], [-9510.69, 9466.77], [-9513.26, 9470.97]],
    doors: [
      { on: [[-9506.65, 9469.25], [-9510.69, 9466.77]], s: 2.37, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed north-east of the barn at Oberer Riedweg 5.1 (OpenStreetMap's w944416923, in no list of the round (under 50
    // m² there), its streamed volume would stand as a blank box: batch 2 of 11/1694/916, 13 m², ridge −1.0). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): grey boards over a stone foot and a
    // door are guessed.
    id: 'w944416923', name: 'the shed by Oberer Riedweg 5.1',
    exclude: [{ x: -8820.2, z: 10334.7, r: 3 }],
    floor: -8.47, storey: 3.21, base: -9.52, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -5.26, colour: C.greyLogs },
    winUpTo: -5.26,
    parts: [
      { ring: [[-8817.88, 10333.8], [-8820.88, 10332.27], [-8822.57, 10335.58], [-8819.57, 10337.11]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8818.07, -0.96, 10335.83, -8818.74, -0.96, 10335.49, -8819.24, -2, 10338.12],
        [-8818.74, -0.96, 10335.49, -8821.74, -0.96, 10333.95, -8819.24, -2, 10338.12],
        [-8819.24, -2, 10338.12, -8821.74, -0.96, 10333.95, -8823.58, -2, 10335.91],
        [-8823.58, -2, 10335.91, -8821.74, -0.96, 10333.95, -8822.41, -0.96, 10333.61],
        [-8822.41, -0.96, 10333.61, -8821.74, -0.96, 10333.95, -8821.2, -1.96, 10331.26],
        [-8821.2, -1.96, 10331.26, -8821.74, -0.96, 10333.95, -8816.87, -1.96, 10333.47],
        [-8821.74, -0.96, 10333.95, -8818.74, -0.96, 10335.49, -8816.87, -1.96, 10333.47],
        [-8818.74, -0.96, 10335.49, -8818.07, -0.96, 10335.83, -8816.87, -1.96, 10333.47]
      ]
    }],
    outline: [[-8817.88, 10333.8], [-8820.88, 10332.27], [-8822.57, 10335.58], [-8819.57, 10337.11]],
    doors: [
      { on: [[-8820.88, 10332.27], [-8822.57, 10335.58]], s: 1.86, w: 2.82, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage beside the house at Riedweg 38 (OpenStreetMap's w1531561372, in no list of the round (under 50 m² there),
    // its streamed volume would stand as a blank box: batch 13 of 11/1695/914, 35 m², ridge −67.7). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): larch boards over a concrete foot and a wide
    // door are guessed.
    id: 'w1531561372', name: 'the garage west of Riedweg 38',
    exclude: [{ x: -8664.9, z: 10455.1, r: 3 }],
    floor: -79.51, storey: 3.28, base: -80.56, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -76.23, colour: C.larch },
    winUpTo: -76.23,
    parts: [
      { ring: [[-8665.32, 10459.66], [-8661.11, 10455.36], [-8665.27, 10451.3], [-8669.48, 10455.61]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8665.32, -69.32, 10459.66, -8663.61, -67.69, 10452.92, -8667.46, -67.96, 10457.69],
        [-8667.47, -67.96, 10457.68, -8663.61, -67.69, 10452.92, -8667.86, -67.69, 10457.28],
        [-8667.86, -67.69, 10457.28, -8663.61, -67.69, 10452.92, -8669.48, -68.62, 10455.61],
        [-8670.17, -69.02, 10454.89, -8669.48, -68.62, 10455.61, -8665.29, -69.02, 10449.89],
        [-8669.48, -68.62, 10455.61, -8663.61, -67.69, 10452.92, -8665.29, -69.02, 10449.89],
        [-8665.29, -69.02, 10449.89, -8663.61, -67.69, 10452.92, -8662.91, -67.69, 10452.21],
        [-8662.91, -67.69, 10452.21, -8663.61, -67.69, 10452.92, -8659.7, -69.79, 10455.34],
        [-8663.61, -67.69, 10452.92, -8665.32, -69.32, 10459.66, -8659.7, -69.79, 10455.34],
        [-8665.32, -69.32, 10459.66, -8664.58, -69.79, 10460.34, -8659.7, -69.79, 10455.34],
        [-8667.46, -67.96, 10457.69, -8663.61, -67.69, 10452.92, -8667.47, -67.96, 10457.68]
      ]
    }],
    outline: [[-8665.32, 10459.66], [-8661.11, 10455.36], [-8665.27, 10451.3], [-8669.48, 10455.61]],
    doors: [
      { on: [[-8665.27, 10451.3], [-8669.48, 10455.61]], s: 3.01, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A garage beside the house at Riedweg 42 (OpenStreetMap's w1531561373, in no list of the round (under 50 m² there),
    // its streamed volume would stand as a blank box: batch 8 of 11/1695/915, 34 m², ridge −70.9). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): larch boards over a concrete foot and a wide
    // door are guessed.
    id: 'w1531561373', name: 'the garage north of Riedweg 42',
    exclude: [{ x: -8623.6, z: 10412.1, r: 3 }],
    floor: -80.27, storey: 2.78, base: -81.32, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -77.49, colour: C.larch },
    winUpTo: -77.49,
    parts: [
      { ring: [[-8626.42, 10412.12], [-8621.17, 10408.44], [-8618.02, 10412.93], [-8622.92, 10416.36]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8630.61, -71.8, 10413.83, -8630.55, -71.77, 10413.91, -8629.6, -71.8, 10413.13],
        [-8618.88, -70.91, 10409.96, -8619.7, -70.91, 10410.53, -8616.63, -71.8, 10413.17],
        [-8622.28, -71.8, 10417.13, -8616.63, -71.8, 10413.17, -8622.92, -71.57, 10416.36],
        [-8616.63, -71.8, 10413.17, -8619.7, -70.91, 10410.53, -8622.92, -71.57, 10416.36],
        [-8622.92, -71.57, 10416.36, -8619.7, -70.91, 10410.53, -8623.23, -71.46, 10415.99],
        [-8623.23, -71.46, 10415.99, -8619.7, -70.91, 10410.53, -8626.14, -70.91, 10415.05],
        [-8626.14, -70.91, 10415.05, -8619.7, -70.91, 10410.53, -8626.2, -71.46, 10412.39],
        [-8627.06, -71.8, 10411.35, -8626.42, -71.55, 10412.12, -8620.92, -71.8, 10407.04],
        [-8626.42, -71.55, 10412.12, -8626.2, -71.46, 10412.39, -8620.92, -71.8, 10407.04],
        [-8626.2, -71.46, 10412.39, -8619.7, -70.91, 10410.53, -8620.92, -71.8, 10407.04],
        [-8619.7, -70.91, 10410.53, -8618.88, -70.91, 10409.96, -8620.92, -71.8, 10407.04]
      ]
    }],
    outline: [[-8626.42, 10412.12], [-8621.17, 10408.44], [-8618.02, 10412.93], [-8622.92, 10416.36]],
    doors: [
      { on: [[-8621.17, 10408.44], [-8626.42, 10412.12]], s: 3.21, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed north-west of the house at Hauptstrasse 10 (OpenStreetMap's w314822143, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 18 of 11/1696/914, 23 m², ridge −100.6). No photograph
    // shows it (Mapillary has no views here; no web search for an unnamed building): dark boards over a rubble foot and a
    // door are guessed.
    id: 'w314822143', name: 'the shed north of Hauptstrasse 10',
    exclude: [{ x: -8542.2, z: 10470.7, r: 3 }],
    floor: -109.65, storey: 2.65, base: -110.7, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -107, colour: C.barn },
    winUpTo: -107,
    parts: [
      { ring: [[-8538.58, 10470.31], [-8540.66, 10467.44], [-8545.89, 10471.21], [-8543.81, 10474.08]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8543.75, -100.61, 10468.43, -8543.16, -100.61, 10469.24, -8540.43, -102.08, 10466.04],
        [-8540.43, -102.08, 10466.04, -8543.16, -100.61, 10469.24, -8537.19, -102.08, 10470.54],
        [-8543.16, -100.61, 10469.24, -8541.08, -100.61, 10472.12, -8537.19, -102.08, 10470.54],
        [-8537.19, -102.08, 10470.54, -8541.08, -100.61, 10472.12, -8540.5, -100.61, 10472.93],
        [-8540.5, -100.61, 10472.93, -8541.08, -100.61, 10472.12, -8544.04, -102.05, 10475.48],
        [-8541.08, -100.61, 10472.12, -8543.16, -100.61, 10469.24, -8544.04, -102.05, 10475.48],
        [-8544.04, -102.05, 10475.48, -8543.16, -100.61, 10469.24, -8547.28, -102.05, 10470.98],
        [-8543.16, -100.61, 10469.24, -8543.75, -100.61, 10468.43, -8547.28, -102.05, 10470.98]
      ]
    }],
    outline: [[-8538.58, 10470.31], [-8540.66, 10467.44], [-8545.89, 10471.21], [-8543.81, 10474.08]],
    doors: [
      { on: [[-8540.66, 10467.44], [-8545.89, 10471.21]], s: 3.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true },
      { on: [[-8543.81, 10474.08], [-8538.58, 10470.31]], s: 3.22, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed west of the house at Hauptstrasse 10 (OpenStreetMap's w1071415625, in no list of the round (under 50 m²
    // there), its streamed volume would stand as a blank box: batch 29 of 11/1696/914, ridge −106.9). No photograph shows
    // it (Mapillary has no views here; no web search for an unnamed building): larch boards over a concrete foot and a
    // door are guessed.
    id: 'w1071415625', name: 'the shed west of Hauptstrasse 10',
    exclude: [{ x: -8518.7, z: 10479.2, r: 3 }],
    floor: -120.18, storey: 2.92, base: -121.23, colour: C.concrete, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -117.26, colour: C.larch },
    winUpTo: -117.26,
    parts: [
      { ring: [[-8519.04, 10482.15], [-8521.31, 10478.46], [-8519.32, 10477.24], [-8519.47, 10476.99], [-8518.44, 10476.35], [-8516.1, 10480.34]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8521.31, -106.91, 10480.37, -8520.45, -106.91, 10479.84, -8522.68, -107.9, 10478.13],
        [-8522.68, -107.9, 10478.13, -8520.45, -106.91, 10479.84, -8520.69, -107.9, 10476.91],
        [-8520.45, -106.91, 10479.84, -8517.47, -106.91, 10478.01, -8520.69, -107.9, 10476.91],
        [-8520.85, -108.01, 10476.66, -8520.69, -107.9, 10476.91, -8518.1, -108.01, 10474.97],
        [-8520.69, -107.9, 10476.91, -8517.47, -106.91, 10478.01, -8518.1, -108.01, 10474.97],
        [-8518.1, -108.01, 10474.97, -8517.47, -106.91, 10478.01, -8516.61, -106.91, 10477.49],
        [-8516.61, -106.91, 10477.49, -8517.47, -106.91, 10478.01, -8514.74, -108.57, 10480.68],
        [-8517.47, -106.91, 10478.01, -8520.45, -106.91, 10479.84, -8514.74, -108.57, 10480.68],
        [-8514.74, -108.57, 10480.68, -8520.45, -106.91, 10479.84, -8519.37, -108.57, 10483.52],
        [-8520.45, -106.91, 10479.84, -8521.31, -106.91, 10480.37, -8519.37, -108.57, 10483.52]
      ]
    }],
    outline: [[-8519.04, 10482.15], [-8521.31, 10478.46], [-8519.32, 10477.24], [-8519.47, 10476.99], [-8518.44, 10476.35], [-8516.1, 10480.34]],
    doors: [
      { on: [[-8519.04, 10482.15], [-8516.1, 10480.34]], s: 1.73, w: 2.55, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  },
  {
    // A shed west of the barn at Eggaltiweg 2.1 (OpenStreetMap's w314831968, in no list of the round (under 50 m² there),
    // its streamed volume would stand as a blank box: batch 1 of 11/1696/918, 17 m², ridge −17.6). No photograph shows it
    // (Mapillary has no views here; no web search for an unnamed building): grey weathered boards over a rubble foot and a
    // door are guessed after the old farmhouses and barns of the Oberer Riedweg and the Eggaltiweg above the village
    // (Walser houses of whitewashed stone and dark logs, barns of dark boards on rubble feet).
    id: 'w314831968', name: 'the shed west of Eggaltiweg 2.1',
    exclude: [{ x: -8530.5, z: 10092.8, r: 3 }],
    floor: -28.41, storey: 3.2, base: -29.46, colour: C.stone, shutters: SHUTTERS.none, bay: 1.6, plinth: 0.35,
    timber: { from: -25.21, colour: C.greyLogs },
    winUpTo: -25.21,
    parts: [
      { ring: [[-8531.77, 10090.24], [-8533.14, 10094.12], [-8529.25, 10095.49], [-8527.88, 10091.62]], roof: 0 }
    ],
    roofs: [{
      skin: 'roof',
      tris: [
        [-8529.65, -17.57, 10090.46, -8529.82, -17.57, 10090.93, -8527.24, -18.6, 10091.31],
        [-8527.24, -18.6, 10091.31, -8529.82, -17.57, 10090.93, -8528.95, -18.6, 10096.13],
        [-8529.82, -17.57, 10090.93, -8531.19, -17.57, 10094.81, -8528.95, -18.6, 10096.13],
        [-8528.95, -18.6, 10096.13, -8531.19, -17.57, 10094.81, -8531.35, -17.57, 10095.28],
        [-8531.35, -17.57, 10095.28, -8531.19, -17.57, 10094.81, -8533.78, -18.67, 10094.43],
        [-8531.19, -17.57, 10094.81, -8529.82, -17.57, 10090.93, -8533.78, -18.67, 10094.43],
        [-8533.78, -18.67, 10094.43, -8529.82, -17.57, 10090.93, -8532.07, -18.67, 10089.61],
        [-8529.82, -17.57, 10090.93, -8529.65, -17.57, 10090.46, -8532.07, -18.67, 10089.61]
      ]
    }],
    outline: [[-8531.77, 10090.24], [-8533.14, 10094.12], [-8529.25, 10095.49], [-8527.88, 10091.62]],
    doors: [
      { on: [[-8533.14, 10094.12], [-8529.25, 10095.49]], s: 2.06, w: 3, colour: [0.16, 0.085, 0.045], garage: true, barn: true }
    ]
  }
];
lowerHouses('wiesner-alpweg', HOUSES, STOREY); // (to their measured heights: js/house-heights.js)
// (the alp's western huts stand past the map's edge, where the ground was once read as level with the edge: their floors lay
// up to five metres under the slope. On the survey's ground now, by the place of their first corner; the roofs are as measured)
const ON_THE_SLOPE = [[-9518, 9463, 374.6], [-9514, 9451, 374.5], [-9509, 9429, 374], [-9521, 9433, 377], [-9517, 9410, 373.5], [-9523, 9399, 374.5], [-9516, 9417, 375.5]];
for (const h of HOUSES) {
  const at = ON_THE_SLOPE.find(([x, z]) => Math.hypot(h.outline[0][0] - x, h.outline[0][1] - z) < 1);
  if (!at) continue;
  const eaves = Math.min(...h.roofs.flatMap((r) => (r.tris || []).flatMap((t) => [t[1], t[4], t[7]]))), up = at[2] - h.floor;
  h.storey = Math.max(2.6, Math.min(h.storey, eaves - at[2]));
  h.floor = at[2]; h.base += up; h.winUpTo = h.floor + h.storey;
  if (h.timber) h.timber.from += up;
}


/**
 * The buildings the survey has under today's ground (the terrain model runs over them): their batches taken out, their
 * OpenStreetMap footprints given no walls (js/landmarks.js), nothing drawn
 */
export const BURIED = [
  { id: 'w1531561371', name: 'the terrace slab east of Chalet Bär', exclude: [{ x: -8610.8, z: 10374.9, r: 3 }] }
];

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
  wiesnerAlp: [-9440, 395, 9390, -9495, 372, 9450],
  riedweg: [-8600, -40, 10320, -8660, -70, 10420],
  untererRiedweg: [-8560, -75, 10520, -8610, -92, 10455],
  oberesRiedweg: [-8760, 30, 10220, -8810, 5, 10275]
};

export { outwardRing, ringArea2, wallFrame, onWall, pointInRing };
