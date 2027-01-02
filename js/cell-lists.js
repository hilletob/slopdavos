// Lists of whole numbers by cell, for the whole map: one row of numbers, cell after cell, and where each cell's begin. An array
// for each of the cells took ten times the memory, on a phone whose page iOS ends at its limit. Made once, then only read.
import { IntMap } from './int-map.js';

export class CellLists {
  /** `each(put)` calls put(key, value) for all there is, and is called twice: to count, then to fill in (in the same order) */
  constructor(each) {
    const slots = new IntMap(), counts = [];
    each((key) => { const s = slots.get(key); if (s === undefined) { slots.set(key, counts.length); counts.push(1); } else counts[s]++; });
    this.slots = slots;
    this.start = new Int32Array(counts.length + 1); // (list `s`: values[start[s]] … before start[s + 1])
    for (let s = 0; s < counts.length; s++) this.start[s + 1] = this.start[s] + counts[s];
    this.values = new Int32Array(this.start[counts.length]);
    const next = this.start.slice();
    each((key, value) => { this.values[next[slots.get(key)]++] = value; });
  }
  get size() { return this.start.length - 1; }
  /** The number of `key`'s list, or -1 */
  slot(key) { return this.slots.get(key) ?? -1; }
  has(key) { return this.slots.has(key); }
  /** `key`'s list, or undefined (a view: where it is asked for all the time, go by `slot`) */
  get(key) { const s = this.slot(key); return s < 0 ? undefined : this.values.subarray(this.start[s], this.start[s + 1]); }
  keys() { return this.slots.keys(); }
}
