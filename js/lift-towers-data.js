// js/lift-towers-data.js
// Where the towers of Davos's T-bars really stand: metres from the valley wheel along the line to the top one, read off swisstopo's
// aerial picture (SWISSIMAGE, 10 cm; the foot of each mast and its shadow, December 2026). OpenStreetMap maps hardly any of them, and
// at the Hauptertäli others than there are. The gaps are real: long spans over hollows. Of the twins only the first line: they share
// their portals. Where the chair lifts and cabins were checked the same way OpenStreetMap was right to a few metres, but for the two
// at the end.
export const LIFT_TOWERS = {
  w213404322: [20.6, 79, 148.7, 200.9, 277.2, 331.2, 428, 515], // Bünda
  w31065226: [8, 76, 95.9, 171.2, 244.4, 338.7], // Jatz Junior
  w31065232: [76, 218.7, 245.6, 275], // Bolgen
  w31065235: [58.1, 190, 256.2], // Geissloch
  w51510598: [94.4, 193.7, 423.7, 538.7, 815, 905, 970], // Hauptertäli (the last two from OpenStreetMap: fresh snow hides them in the picture)
  w51564631: [16.5, 111.6, 180.6, 238.7, 308.7, 487.5, 550.6, 647.9, 782.7, 981, 1045.6, 1144, 1193, 1250], // Juonli I and II
  w51564634: [11, 129.4, 221, 310.9, 406.9, 496.7, 646.2, 750.1, 835.8, 914.6, 1075.6, 1192.7, 1300.2, 1518, 1553.6, 1615.9, 1697.3, 1836.3, 1849.5], // Nüllisch I and II
  w51564638: [73, 255.4, 440, 767, 858.5, 900], // Hubel
  w51779909: [78, 206, 332.7], // Juonlimeder
  w260996482: [15, 129.7, 276, 472, 552.6, 736.2, 917.6, 1087.9, 1169.7] // Strelaberg-Strelapass
};
// Two lines whose towers OpenStreetMap has wrong: those between `from` and `to` metres stand at `at`
export const TOWER_FIXES = {
  w30092547: { from: 10, to: 180, at: [32.5, 87, 168.5] }, // Carjöler Rank – Fuxägufer
  w32208734: { from: 600, to: 700, at: [] } // Pischabahn: nothing stands there
};
