// js/lift-sites.js
// Where the chair lifts' stations stand (js/lift-stations.js) OpenStreetMap maps their covers as buildings, and the rounds
// of hand-built houses took two of them for stables: left out there (js/house-group.js), the station stands in their place.
export const LIFT_COVERS = new Set([
  'w724269444', // the Clavadeler Bubble's valley station
  'w327001748', // the Meierhofertäli's
  // the T-bar's drive hall below the Strelaberg and its ticket house: whole buildings of the lift's (js/lift-houses.js)
  'w1528449963', 'w26127045'
]);

/** The hall's and the ticket house's walls in the frame of the T-bar's valley end ([x, z]; js/bergbahnen.js stands the player's walls on them) */
export const STRELABERG = {
  hall: [[-2.9, -2.95], [3.95, -2.95], [3.75, 6.65], [-2.95, 6.65]],
  tickets: [[6.46, 0.45], [6.1, 7.07], [16.27, 12.01], [19, 6.54]],
  shed: [[17.93, 42.42], [13.71, 45.81], [17.23, 50.2], [21.45, 46.81]] // (of boards, by the chair lift's top: w1528449962)
};
