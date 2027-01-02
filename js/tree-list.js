// The trees of the national map (data/tlm-trees.bin, tools/fetch-tlm-trees.mjs) as they lie in memory: a list of their own for
// each of the hundred thousand was 20 MB, on a phone whose page iOS ends at its limit; in rows of numbers it is 3. No three.js.
//
// The file: 'TRE1', the numbers of trees, shrubs, areas (u32 each), then whole numbers as steps from the one before, seven bits a
// byte: each tree's and shrub's x and z (tenths of a metre), its height (tenths) and evergreen + 1; each area's kind and its rings:
// how many, and each ring's count of numbers and its x and z.

export const AREA_KINDS = ['forest', 'open', 'woody', 'scrub'];

/** Trees as [x, z, height m (0 unknown), evergreen 1/0/-1], each made when it is asked for */
export class TreeList {
  constructor(n) { this.length = n; this.at = new Int32Array(n * 2); this.height = new Uint16Array(n); this.leaf = new Int8Array(n); }
  tree(i) { return [this.at[i * 2] / 10, this.at[i * 2 + 1] / 10, this.height[i] / 10, this.leaf[i]]; }
  [Symbol.iterator]() {
    let i = 0;
    return { next: () => (i < this.length ? { value: this.tree(i++), done: false } : { value: undefined, done: true }), [Symbol.iterator]() { return this; } };
  }
  some(f) { for (let i = 0; i < this.length; i++) if (f(this.tree(i), i)) return true; return false; }
  every(f) { return !this.some((t, i) => !f(t, i)); }
  filter(f) { const out = []; for (let i = 0; i < this.length; i++) { const t = this.tree(i); if (f(t, i)) out.push(t); } return out; }
}

/** The file of { trees, shrubs (rows as TreeList gives them), areas: [{ kind, rings: [[x, z, …], …] }] } */
export function packTrees({ trees, shrubs, areas }) {
  const out = [...'TRE1'].map((c) => c.charCodeAt(0)), tenths = (v) => Math.round(v * 10);
  for (const n of [trees.length, shrubs.length, areas.length]) out.push(n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24);
  const put = (v) => { while (v > 127) { out.push((v & 127) | 128); v = Math.floor(v / 128); } out.push(v); }, step = (v) => put(v < 0 ? -v * 2 - 1 : v * 2);
  let px = 0, pz = 0;
  const place = (x, z) => { step(tenths(x) - px); step(tenths(z) - pz); px = tenths(x); pz = tenths(z); };
  for (const list of [trees, shrubs]) for (const [x, z, h, leaf] of list) { place(x, z); put(tenths(h)); put(leaf + 1); }
  for (const { kind, rings } of areas) {
    const k = AREA_KINDS.indexOf(kind);
    if (k < 0) throw new Error(`no such wood: ${kind}`);
    put(k); put(rings.length);
    for (const r of rings) { put(r.length); for (let i = 0; i < r.length; i += 2) place(r[i], r[i + 1]); }
  }
  return Uint8Array.from(out);
}

/** What packTrees was given: trees and shrubs as TreeLists, the areas' rings as Float64Arrays */
export function unpackTrees(buffer) {
  const b = new Uint8Array(buffer), v = new DataView(buffer);
  if (String.fromCharCode(...b.subarray(0, 4)) !== 'TRE1') throw new Error('not a file of trees');
  let at = 16, px = 0, pz = 0;
  const get = () => { let n = 0, f = 1, c; do { c = b[at++]; n += (c & 127) * f; f *= 128; } while (c > 127); return n; }, step = () => { const n = get(); return n % 2 ? -(n + 1) / 2 : n / 2; };
  const list = (n) => {
    const L = new TreeList(n);
    for (let i = 0; i < n; i++) { L.at[i * 2] = px += step(); L.at[i * 2 + 1] = pz += step(); L.height[i] = get(); L.leaf[i] = get() - 1; }
    return L;
  };
  const trees = list(v.getUint32(4, true)), shrubs = list(v.getUint32(8, true)), areas = [];
  for (let n = v.getUint32(12, true); n > 0; n--) {
    const kind = AREA_KINDS[get()], rings = Array.from({ length: get() }, () => {
      const r = new Float64Array(get());
      for (let i = 0; i < r.length; i += 2) { r[i] = (px += step()) / 10; r[i + 1] = (pz += step()) / 10; }
      return r;
    });
    areas.push({ kind, rings });
  }
  if (at !== b.length) throw new Error(`trees: ${at} of ${b.length} bytes`);
  return { trees, shrubs, areas };
}
