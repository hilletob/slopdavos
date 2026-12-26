// The Kongress Hotel (Promenade 94, OpenStreetMap w117012158), rebuilt by hand after photographs of its street and its
// garden side: what stands on which wall. Pure data, no three.js (tests/kongress-hotel.test.mjs imports it).
//
// Its outline and its roofs are the surveyed ones of js/landmark-buildings-data.js KONGRESS (the kind 'hotel': the block
// and the two heads of its lifts), the heights checked against swissSURFACE3D (the block's roof at y 14.15). Five
// storeys of rooms stand over the level of the Promenade; towards the garden the ground lies five metres lower and two
// grey storeys come to light under them.
//
// Walls are named by the outline's corners (`wall` i: from corner i to the next, which has the corner i on the left for
// someone standing before it), s in metres along them. From the photographs: the walls 15, 0, 2, 3 (garden), 4–8, 9 and
// 11 (street). Guessed: 12 and 14 (north-west, towards the congress house), which no picture shows.
import { KONGRESS, ringPoints } from './landmark-buildings-data.js';
import { onWall, outwardRing, pointInRing, wallFrame } from './spital-data.js';

const parts = KONGRESS.parts.filter((p) => p.kind === 'hotel').map((p) => ({ h: p.h, ring: ringPoints(p.ring) }));
const block = parts.reduce((a, b) => (b.ring.length > a.ring.length ? b : a));

const FLOOR = 1.0, STOREY = 2.63, STOREYS = 5;
export const KONGRESS_HOTEL = {
  osm: 'w117012158',
  ring: block.ring,
  h: block.h, // over the complex's foot (js/landmark-buildings.js minGround of all its parts)
  heads: parts.filter((p) => p !== block), // the lifts' and the plant's heads on the roof
  floor: FLOOR, storey: STOREY, storeys: STOREYS, // the lowest storey of rooms, its floor (y), and those over it
  street: -2.6, // the floor of the ground floor on the Promenade
  grey: -2.0, // the white plaster ends here on the garden side, grey under it
  cellars: [-4.75, -7.4], // the floors of the grey storeys

  // Loggias: stacks of balconies let into a wall, a timber rail before each (`bays`: rooms side by side)
  loggias: [
    { wall: 15, from: 0.2, to: 5.0, bays: 2 },
    { wall: 15, from: 12.8, to: 17.6, bays: 2 },
    { wall: 2, from: 0.2, to: 9.0, bays: 4 },
    { wall: 3, from: 2.2, to: 7.6, bays: 2 }
  ],
  deep: 1.35,
  // Windows over each other in every storey of rooms: s of the middle, half their width; `strip`: timber between them from top
  // to bottom; `side`: a timber panel beside the pane; `sill`: a white sill standing out
  windows: [
    { wall: 15, at: 7.2, half: 0.5 }, { wall: 15, at: 11.2, half: 0.5 },
    { wall: 0, at: 8.4, half: 0.4, strip: true },
    { wall: 3, at: 1.1, half: 0.42 },
    { wall: 4, at: 8.3, half: 0.42, strip: true },
    { wall: 8, at: 2.0, half: 0.55, strip: true },
    { wall: 9, at: 2.9, half: 1.15, side: true, sill: true }, { wall: 9, at: 5.9, half: 1.15, side: true, sill: true },
    { wall: 10, at: 1.6, half: 0.55, strip: true }, { wall: 10, at: 4.6, half: 0.55, strip: true },
    ...[2.2, 5.4, 8.6, 11.8, 14.9].map((at) => ({ wall: 12, at, half: 0.85, side: true })),
    { wall: 14, at: 2.0, half: 0.6 }, { wall: 14, at: 5.2, half: 0.6 }
  ],
  // Windows of the storeys under the rooms: [wall, s, half, foot, head]
  low: [
    [0, 2.2, 0.75, -1.5, 0.3], [0, 4.1, 0.75, -1.5, 0.3], [15, 2.4, 1.6, -1.5, 0.3], [15, 7.2, 1.2, -1.5, 0.3], [15, 11.2, 1.2, -1.5, 0.3], [15, 15.2, 1.6, -1.5, 0.3],
    [3, 4.9, 1.6, -1.5, 0.3], [8, 2.0, 0.6, -1.7, 0.2],
    ...[1.4, 3.6, 5.8, 8.0].flatMap((s) => [[2, s, 0.6, -4.1, -2.9], [2, s, 0.6, -6.7, -5.4]]),
    [3, 3.0, 0.6, -4.1, -2.9], [3, 6.4, 0.6, -4.1, -2.9], [0, 8.2, 0.6, -4.1, -2.9], [0, 8.2, 0.6, -6.7, -5.4],
    ...[2.4, 7.2, 11.2, 15.2].flatMap((s) => [[15, s, 0.65, -4.1, -2.9], [15, s, 0.65, -6.7, -5.4]])
  ],
  // The restaurant's bow over the lawn, timber above and below its wide panes
  bow: { wall: 2, from: 0.1, to: 9.1, out: 1.5, y0: -2.3, y1: 0.95, panes: 4 },
  // The stairs: a half-round tower of blue-framed glass before the bump in the east wall, its white cap over the roof
  stair: { wall: 4, at: 9.75, r: 1.45, y0: -4.6, cap: [13.5, 15.1] },
  // The windowless wall on the Promenade with the name and the star; its end in grey stone
  name: { wall: 11, at: 6.0, w: 5.0, y0: 5.4, y1: 12.9, stone: 1.1 },
  // The name along the roof's edge on the garden side
  roofName: { wall: 15, from: 4.6, to: 17.2, h: 0.85 },
  // The timber band along the roof's edge (the walls without it: the name's and those behind it)
  band: { y0: 13.35, y1: 14.5, out: 0.55, not: [11, 12, 13, 14] },
  // The ground floor on the Promenade: one storey before the block, a parapet of cast concrete, plants on it. `front`: its
  // outer walls [from corner, kind] (glass: the entrance under the parapet)
  base: {
    ring: [[177.8, -628.2], [179.4, -629.2], [184.6, -630.5], [188.5, -629.9], [191.2, -628.9], [192.5, -629.4], [197.9, -627.7], [197.7, -624.3], [198.1, -621.2], [190.5, -623.8], [185.7, -619.2]],
    glass: [1, 2], walls: 8, top: 1.0, parapet: 1.15, out: 0.55
  },
  flags: [[176.5, -633.6], [172.8, -633.4], [169.1, -633.2]] // three poles by the entrance
};

/** The wall i of the block: its frame (js/spital-data.js wallFrame), the corner i on the left from outside */
export const hotelWall = (i) => wallFrame(KONGRESS_HOTEL.ring[i], KONGRESS_HOTEL.ring[(i + 1) % KONGRESS_HOTEL.ring.length]);
/** The rooms' floors (y), from below */
export const roomFloors = () => Array.from({ length: STOREYS }, (_, k) => FLOOR + k * STOREY);

export { onWall, outwardRing, pointInRing, wallFrame };
