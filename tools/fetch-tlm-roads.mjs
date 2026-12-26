// tools/fetch-tlm-roads.mjs — swissTLM3D's roads and ways in the frame, from the geo.admin identify service
// (ch.swisstopo.swisstlm3d-strassen), into tools/data/cache/geoadmin_tlm_strassen.json (not committed). Their
// `objektart` is the width class tools/tlm-road-widths.mjs gives the forest and farm roads of the geodata.
// © swisstopo (swissTLM3D, OGD).
// usage: node tools/fetch-tlm-roads.mjs [--refresh]
import { FRAME } from '../js/davos-frame.js';
import { layerFeatures } from './geoadmin.mjs';

const log = (...a) => console.log('[tlm-roads]', ...a);
const roads = await layerFeatures('ch.swisstopo.swisstlm3d-strassen', FRAME.lv95, { cache: 'geoadmin_tlm_strassen', refresh: process.argv.includes('--refresh'), log });
log(`${roads.length} roads and ways`);
