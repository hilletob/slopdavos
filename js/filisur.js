import * as D from './filisur-data.js';
import { houseGroup } from './house-group.js';

export { HOUSES, BURIED } from './filisur-data.js';

// The houses of Filisur but the station (js/filisur-station.js): the stone farmhouses of the village on both sides of its street with
// their small windows splayed out like funnels, sgraffito and round-arched portals, the white villas of the twentieth century with their
// brown balconies, the barns of logs and boards, sheds, garages and the nursery's greenhouses, standing in for their swissBUILDINGS3D
// volumes, which the streamed tiles drew as the town's generic houses up to four metres too high or too low. Volumes, heights, roofs,
// their colours and the chimneys are surveyed (tools/build-village-houses.mjs says from what); which house has which render, shutters,
// portal or sgraffito is read off photographs where there are any (tools/data/village-houses-by-hand.json), else drawn by the village's
// rule from its age and use. The engine is the quarters' (js/house-group.js).

const VILLAGE = houseGroup(D, {
  name: 'Filisur', barriers: () => D.troughColliders(D.HOUSES),
  atlas: {
    cells: { grischuna: [0, 0, 1024, 72] }, size: [1024, 72], lazy: true,
    // (the hotel's name as painted on its wall towards the tracks: thin dark capitals)
    paint: ({ g, cell }) => cell('grischuna', (w, h) => {
      g.fillStyle = '#3b3a38'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `500 ${Math.round(h * 0.7)}px 'Helvetica Neue', Arial, sans-serif`;
      g.fillText('HOTEL  RESTAURANT  GRISCHUNA', w / 2, h * 0.54, w * 0.98);
    })
  }
});
export const { doorSill, outlineColliders } = VILLAGE;

/** Builds the village's houses into `scene`; returns { group, colliders } (js/house-group.js) */
export const buildFilisur = (scene, options) => VILLAGE.build(scene, options);
