// js/survey-walls-data.js — the file data/survey-walls.bin (tools/build-survey-walls.mjs): the walls and outdoor stairs of the cadastral
// survey, by cells of CELL m (pure: no three.js, for js/survey-walls.js, the tool and the tests).
// Little endian: 'SWL1', uint32 cells; per cell int16 i, int16 j, uint16 walls, uint16 stairs; then every cell's walls and stairs:
//   wall   uint16 ax, az, bx, bz (cm from the cell's corner − MARGIN), uint16 top at a, at b (4 cm steps over BASE), uint8 thickness (cm),
//          uint8 kind (js/street-walls-data.js KIND: 0 concrete, 1 rubble stone)
//   stairs uint16 x, z of the middle, int16 the way up (1e-4 rad, 0 = +x, π/2 = +z), uint16 length, width (cm), uint16 steps
// As read: walls [ax, az, bx, bz, thickness, top at a, top at b, kind], stairs [x, z, the way up, length, width, steps], in world metres.
export const CELL = 250;
const MARGIN = 100, BASE = -600, HEIGHT = 0.04, WALL = 14, STAIRS = 12, HEAD = 8;
const MAGIC = 0x314c5753; // 'SWL1'

/** `walls`, `stairs` as the file's bytes (a wall belongs to the cell of its middle) */
export function encodeSurveyWalls(walls, stairs) {
  const cells = new Map();
  const at = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), k = `${i},${j}`; if (!cells.has(k)) cells.set(k, { i, j, walls: [], stairs: [] }); return cells.get(k); };
  for (const w of walls) at((w[0] + w[2]) / 2, (w[1] + w[3]) / 2).walls.push(w);
  for (const s of stairs) at(s[0], s[1]).stairs.push(s);
  const list = [...cells.values()].sort((a, b) => a.j - b.j || a.i - b.i), v = new DataView(new ArrayBuffer(HEAD + list.length * 8 + walls.length * WALL + stairs.length * STAIRS));
  v.setUint32(0, MAGIC, true); v.setUint32(4, list.length, true);
  let o = HEAD;
  for (const c of list) { v.setInt16(o, c.i, true); v.setInt16(o + 2, c.j, true); v.setUint16(o + 4, c.walls.length, true); v.setUint16(o + 6, c.stairs.length, true); o += 8; }
  const put = (value) => { const n = Math.round(value); if (!(n >= 0 && n < 65536)) throw new RangeError(`survey wall: ${value}`); v.setUint16(o, n, true); o += 2; };
  for (const c of list) {
    const x0 = c.i * CELL - MARGIN, z0 = c.j * CELL - MARGIN;
    for (const [ax, az, bx, bz, t, ya, yb, kind] of c.walls) {
      put((ax - x0) * 100); put((az - z0) * 100); put((bx - x0) * 100); put((bz - z0) * 100); put((ya - BASE) / HEIGHT); put((yb - BASE) / HEIGHT);
      v.setUint8(o++, Math.min(255, Math.round(t * 100))); v.setUint8(o++, kind);
    }
    for (const [x, z, yaw, length, width, steps] of c.stairs) {
      put((x - x0) * 100); put((z - z0) * 100); v.setInt16(o, Math.round(yaw * 1e4), true); o += 2; put(length * 100); put(width * 100); put(steps);
    }
  }
  return new Uint8Array(v.buffer);
}

/** The file's cells: [{ i, j, count, read() → { walls, stairs } }] (read anew each time: only the bytes are kept) */
export function decodeSurveyWalls(buffer) {
  const v = new DataView(buffer), cells = [];
  if (v.getUint32(0, true) !== MAGIC) throw new Error('survey-walls.bin: not the file');
  const n = v.getUint32(4, true);
  let start = HEAD + n * 8;
  for (let c = 0; c < n; c++) {
    const o = HEAD + c * 8, i = v.getInt16(o, true), j = v.getInt16(o + 2, true), count = v.getUint16(o + 4, true), flights = v.getUint16(o + 6, true), from = start;
    start += count * WALL + flights * STAIRS;
    cells.push({ i, j, count, read() {
      const x0 = i * CELL - MARGIN, z0 = j * CELL - MARGIN, u = (p) => v.getUint16(p, true), walls = [], stairs = [];
      for (let k = 0, p = from; k < count; k++, p += WALL) walls.push([x0 + u(p) / 100, z0 + u(p + 2) / 100, x0 + u(p + 4) / 100, z0 + u(p + 6) / 100, v.getUint8(p + 12) / 100, BASE + u(p + 8) * HEIGHT, BASE + u(p + 10) * HEIGHT, v.getUint8(p + 13)]);
      for (let k = 0, p = from + count * WALL; k < flights; k++, p += STAIRS) stairs.push([x0 + u(p) / 100, z0 + u(p + 2) / 100, v.getInt16(p + 4, true) / 1e4, u(p + 6) / 100, u(p + 8) / 100, u(p + 10)]);
      return { walls, stairs };
    } });
  }
  return cells;
}
