// Drive the studio's real actors without a browser or GPU.
import test, { before, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three/webgpu';
import { Stage } from '../tools/character-studio/stage.mjs';
import { readPeople } from '../js/character/library.js';
import { person } from '../js/character/spec.js';
import { gaitCycles, loadPersonClips } from '../js/person-clips.js';
import { B, CONTROL as C } from '../js/character/skeleton.js';

const raw = zlib.gunzipSync(fs.readFileSync(new URL('../assets/models/character/people.bin.gz', import.meta.url)));
const lib = readPeople(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
lib.map = new THREE.DataArrayTexture();
let clips;
before(async () => {
  const read = mock.method(globalThis, 'fetch', async (url) => new Response(fs.readFileSync(new URL(url))));
  try { clips = await loadPersonClips(); } finally { read.mock.restore(); }
});

function preview(move, body = 'woman') {
  const stage = new Stage();
  stage.scene = new THREE.Scene();
  stage.floorMap = new THREE.Texture();
  stage.lib = lib;
  stage.clips = clips;
  return [stage, stage.add(person({ body }), { move })];
}

test('studio: captured strides loop smoothly, the shoulders turn and the hands pass clear of the hips', () => {
  assert.deepEqual(gaitCycles.map((group) => group.length), [3, 3]);
  for (const clip of gaitCycles.flat()) {
    // The rig calculates the gaze, foot roll and toe bend independently of the recording.
    for (const b of [C.PELVIS, C.CHEST, C.UPPER_ARM_L, C.UPPER_ARM_R, C.FOREARM_L, C.FOREARM_R, C.THIGH_L, C.THIGH_R, C.SHIN_L, C.SHIN_R]) {
      const q = (f) => new THREE.Quaternion().fromArray(clip.data, 63 * f + b * 4).normalize();
      for (let f = 0; f < clip.frames; f++) assert.ok(q(f).dot(q((f + 1) % clip.frames)) > 0.9, `${clip.name} frame ${f} bone ${b}`);
    }
  }
  for (const body of ['woman', 'man', 'girl', 'boy']) for (const move of ['walk', 'run']) {
    const [stage, actor] = preview(move, body), rig = actor.poser.rig, full = actor.figure.full;
    const at = (b) => full.at(b, full.j[b], rig.s);
    let min = Infinity, max = -Infinity, gap = Infinity;
    for (let i = 0; i < 210; i++) {
      stage.advance(1 / 60);
      if (i < 120) continue;
      const twist = (at(B.upperArmL)[2] - at(B.upperArmR)[2]) / rig.s;
      min = Math.min(min, twist); max = Math.max(max, twist);
      const hip = at(B.pelvis);
      for (const k of [0, 1]) {
        const hand = full.grip(k, rig.s).p;
        gap = Math.min(gap, Math.hypot(hand[0] - hip[0], hand[2] - hip[2]) / rig.s);
      }
    }
    assert.ok(rig.cycleW > 0.99);
    assert.ok(min < -0.02 && max > 0.02, `${body} ${move} shoulders ${min} to ${max}`);
    assert.ok(gap > 0.2, `${body} ${move} hip clearance ${gap}`);
    actor.dispose();
  }
});

test('studio: the floor follows the current stride through starts, stops and turns', () => {
  for (const move of ['halts', 'runTurns']) {
    const [stage, actor] = preview(move);
    for (let i = 0; i < 360; i++) {
      stage.advance(1 / 30);
      assert.ok(Math.abs(stage.run - actor.z) < 1e-8 && Math.abs(stage.aside - actor.x) < 1e-8);
      if (move === 'halts' && i < 20) assert.equal(stage.run, 0);
    }
    actor.dispose();
  }
});

test('studio: pausing holds every bone, and one step advances only one frame', () => {
  const [stage, actor] = preview('leap');
  for (let i = 0; i < 78; i++) stage.advance(1 / 60);
  assert.ok(actor.poser.rig.airNow > 0.8);
  const snapshot = () => [actor.t, stage.run, actor.poser.rig.time, ...actor.figure.data];
  const before = snapshot();
  for (let i = 0; i < 120; i++) stage.advance(0);
  assert.deepEqual(snapshot(), before);
  stage.advance(1 / 60);
  assert.ok(Math.abs(actor.t - before[0] - 1 / 60) < 1e-8);
  assert.notDeepEqual(snapshot().slice(3), before.slice(3));
  actor.dispose();
});
