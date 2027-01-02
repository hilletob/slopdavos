// js/tlm-trees-data.js: the trees of the national map (data/tlm-trees.bin, written by tools/fetch-tlm-trees.mjs).
// © swisstopo (swissTLM3D), © BAFU/WSL (Lebensraumkarte der Schweiz). trees/shrubs: [x, z, height m (0 unknown), evergreen 1/0/-1] each;
// areas: { kind, rings: [[x, z, …], …] } (the outline, then its clearings)
import { loadBinary } from './load-binary.js';
import { unpackTrees } from './tree-list.js';

export const TLM_TREES = unpackTrees(await loadBinary(new URL('../data/tlm-trees.bin', import.meta.url)));
/** Its trees and its shrubs, one after the other */
export const allTrees = { *[Symbol.iterator]() { yield* TLM_TREES.trees; yield* TLM_TREES.shrubs; } };
