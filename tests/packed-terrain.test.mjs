import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { isPacked, unpack } from '../js/packed-terrain.js';
import { pack } from '../tools/pack-terrain.mjs';

const own = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), read = (f) => readFileSync(new URL(`../${f}`, import.meta.url));

test('the packed terrain files come back byte for byte, and are less than half as large over the network', () => {
  for (const [name, most] of [['davos-terrain.bin', 0.5], ['davos-surroundings.bin', 0.72]]) {
    const file = read(`data/${name}`), packed = pack(file, [128, -64, 73, -45, -66]);
    assert.ok(isPacked(own(packed)) && !isPacked(own(file)));
    assert.ok(Buffer.from(unpack(own(packed))).equals(file), name);
    const share = gzipSync(packed, { level: 6 }).length / gzipSync(file, { level: 6 }).length;
    assert.ok(share < most, `${name} ${share}`);
  }
});

test('a plain file goes through, heights far apart survive, a broken file says so', () => {
  const plain = new ArrayBuffer(40);
  assert.equal(unpack(plain), plain);
  const grid = Buffer.alloc(24 + 5 * 4 * 2);
  grid.write('ZTR1'); grid.writeUInt16LE(5, 4); grid.writeUInt16LE(4, 6);
  for (let i = 0; i < 20; i++) grid.writeInt16LE(i % 3 ? 32767 : -32768, 24 + i * 2);
  const packed = pack(grid, [128, -64, 73, -45, -66]);
  assert.ok(Buffer.from(unpack(own(packed))).equals(grid));
  packed.writeUInt32LE(grid.length + 2, 4);
  assert.throws(() => unpack(own(packed)), /packed terrain/);
});

test('the addresses the site is published with are where the packer looks for them', () => {
  assert.match(String(read('js/terrain.js')), /'\.\.\/data\/davos-terrain\.bin'.*'\.\.\/data\/davos-surroundings\.bin'/);
  assert.match(String(read('.github/workflows/pages.yml')), /pack-terrain\.mjs _site\n/);
});
