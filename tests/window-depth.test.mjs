import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three/webgpu';
import { attribute, float, uv, vec3 } from 'three/tsl';
import { QUALITY } from '../js/quality.js';
import { windowDepth } from '../js/window-depth.js';

// A shader's node takes nodes: a number got by adding to a node (`node + 0.01`) is a string, and the wall it colours black
function check(root) {
  const seen = new Set(), todo = [root];
  let n = 0;
  while (todo.length) {
    const node = todo.pop();
    if (!node || seen.has(node)) continue;
    seen.add(node); n++;
    for (const k of ['aNode', 'bNode', 'cNode']) if (node[k] !== undefined && node[k] !== null) assert.ok(node[k].isNode, `${node.type} ${node.method || node.op || ''} ${k}: ${String(node[k]).slice(0, 60)}`);
    for (const child of node.getChildren()) todo.push(child);
  }
  return n;
}

const build = (bounds) => {
  const m = new THREE.MeshStandardNodeMaterial();
  const sunk = windowDepth({ bu: uv().x, fv: uv().y, open: float(1), ...bounds });
  const pane = sunk.rect(0.5, 1, 2).max(sunk.shape(0.07)).mul(sunk.over.add(1));
  sunk.finish(m, vec3(sunk.win), vec3(0.3), float(1));
  sunk.mirror(m, pane, float(3));
  return { m, sunk, pane };
};
const NUMBERS = { half: 0.58, lo: 0.9, hi: 2.2, sill: { half: 0.65, lo: 0.81, hi: 0.9 }, shutters: float(1) };
const a = attribute('a', 'float'), NODES = { half: a, lo: a.add(1), hi: a.add(2), sill: { half: a.add(0.07), lo: a.add(0.9), hi: a.add(1) } };

test('a window in its wall: every input of its nodes is a node, with bounds in numbers or in nodes', () => {
  const was = [QUALITY.windowDepth, QUALITY.surfaceTextures];
  try {
    for (const on of [true, false]) {
      QUALITY.windowDepth = QUALITY.surfaceTextures = on;
      for (const bounds of [NUMBERS, NODES, { ...NUMBERS, arch: 1 }, { ...NODES, arch: a }, { ...NUMBERS, ribbon: 3 }]) {
        const { m, sunk, pane } = build(bounds);
        assert.equal(sunk.on, on);
        check(m.colorNode); check(sunk.win); check(pane);
        assert.equal(!!m.receivedShadowNode, on);
        if (on) { check(m.emissiveNode); check(m.receivedShadowNode(float(1))); check(m.userData.reveal.normal); check(m.userData.reveal.mask); }
      }
    }
  } finally { [QUALITY.windowDepth, QUALITY.surfaceTextures] = was; }
});

test('every house that sinks its windows hands the shadows and the colour to its material', () => {
  let houses = 0;
  for (const f of readdirSync('js')) {
    if (!f.endsWith('.js') || f === 'window-depth.js') continue;
    const s = readFileSync(`js/${f}`, 'utf8'), made = s.split('windowDepth({').length - 1;
    if (!made) continue;
    houses++;
    assert.ok(s.split('sunk.finish(').length - 1 >= made, `${f}: a window without its finish()`);
    assert.ok(s.split('sunk.mirror(').length - 1 >= made, `${f}: a window without its mirror()`);
  }
  assert.ok(houses > 90, `${houses} modules`);
});
