// js/int-map.js
// A map from whole numbers to whole numbers (both within 32 bits) in two typed arrays: 16 to 32 bytes an entry against the
// ~55 of a Map in Safari, whose every live byte counts twice on a phone (js/tidy-memory.js). For the big cell indexes.
const EMPTY = -2147483648; // (no key)
const spread = (k) => { k = Math.imul(k ^ (k >>> 15), 0x9e3779b1); return k ^ (k >>> 13); };

export class IntMap {
  constructor(expected = 8) {
    let n = 16;
    while (n < expected * 1.5) n *= 2;
    this.size = 0;
    this._make(n);
  }

  _make(n) { this._keys = new Int32Array(n).fill(EMPTY); this._values = new Int32Array(n); this._mask = n - 1; }

  /** Where `k` lies, or the free place it would take */
  _at(k) {
    let i = spread(k) & this._mask;
    while (this._keys[i] !== k && this._keys[i] !== EMPTY) i = (i + 1) & this._mask;
    return i;
  }

  has(k) { return this._keys[this._at(k)] === k; }
  get(k) { const i = this._at(k); return this._keys[i] === k ? this._values[i] : undefined; }

  set(k, v) {
    let i = this._at(k);
    if (this._keys[i] !== k) {
      if ((this.size + 1) * 4 > this._keys.length * 3) {
        const keys = this._keys, values = this._values;
        this._make(keys.length * 2);
        for (let j = 0; j < keys.length; j++) if (keys[j] !== EMPTY) { const to = this._at(keys[j]); this._keys[to] = keys[j]; this._values[to] = values[j]; }
        i = this._at(k);
      }
      this._keys[i] = k;
      this.size++;
    }
    this._values[i] = v;
    return this;
  }

  /** Ascending (the terrain's cells: as its file has them) */
  keys() { return this._keys.filter((k) => k !== EMPTY).sort().values(); }

  delete(k) {
    let i = this._at(k);
    if (this._keys[i] !== k) return false;
    this.size--;
    // (what follows in the row moves up, or a search would end at the gap)
    for (let j = (i + 1) & this._mask; this._keys[j] !== EMPTY; j = (j + 1) & this._mask) {
      const home = spread(this._keys[j]) & this._mask;
      if (((j - home) & this._mask) < ((j - i) & this._mask)) continue;
      this._keys[i] = this._keys[j]; this._values[i] = this._values[j]; i = j;
    }
    this._keys[i] = EMPTY;
    return true;
  }
}
