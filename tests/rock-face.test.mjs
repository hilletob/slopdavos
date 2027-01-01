// The rock of the steep faces (js/swissimage.js rockFace): a photographed cliff, its picture small enough for the phone, its source named
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { rockMap, ROCK_TILE } from '../js/surface-textures.js';
import { RepeatWrapping } from 'three/webgpu';

const at = (path) => new URL(`../${path}`, import.meta.url);

test('the cliff repeats in both directions and is there on the desktop and on the phone, at a size of its own', () => {
  assert.equal(rockMap.wrapS, RepeatWrapping); assert.equal(rockMap.wrapT, RepeatWrapping);
  assert.ok(ROCK_TILE > 4 && ROCK_TILE < 12);
  const large = statSync(at('assets/textures/rock.webp')).size, small = statSync(at('assets/textures/rock-small.webp')).size;
  assert.ok(large < 400e3, `${large}`); assert.ok(small < 120e3 && small < large, `${small}`);
});

test('the photograph is credited', () => assert.match(readFileSync(at('play.html'), 'utf8'), /polyhaven\.com\/a\/marble_cliff_06/));
