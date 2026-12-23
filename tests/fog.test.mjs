import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { winter } from '../js/season.js';

const lighting = readFileSync(new URL('../js/lighting.js', import.meta.url), 'utf8');

// three.js refreshes an object's own uniforms only when its material or a light on it changes: an unlit line without nodes
// (the railway's overhead wires) would keep the haze of the weather it was first drawn in (js/lighting.js)
test('the haze reads only uniforms a whole render shares', () => {
  const fog = lighting.slice(lighting.indexOf('createAerialFogNode() {'), lighting.indexOf('bakeEnvironmentMap() {'));
  const used = new Set([...fog.matchAll(/this\.(u[A-Z]\w+)/g)].map((m) => m[1]));
  assert.ok(used.size >= 4, [...used].join());
  for (const name of used) assert.match(lighting, new RegExp(`this\\.${name} = uniform\\([^;]*\\)\\.setGroup\\(renderGroup\\)`), name);
  assert.equal(winter.groupNode.name, 'render');
});

test('the shadows under the cars and the bores of the tunnels take the haze', () => {
  const materials = readFileSync(new URL('../js/tsl-materials.js', import.meta.url), 'utf8');
  const shadow = materials.slice(materials.indexOf('function createContactShadowMaterial'), materials.indexOf('mat.opacityNode = shadowOpacity'));
  assert.doesNotMatch(shadow, /fog: false/);
  const tunnels = readFileSync(new URL('../js/tunnels.js', import.meta.url), 'utf8');
  assert.doesNotMatch(tunnels, /fog: false/);
  assert.match(tunnels, /hazeNode = cityUniforms\.uOpenAir/);
});
