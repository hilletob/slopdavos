import { isWinter, onSeasonChange, winter } from './season.js';
import { buildLoipen, loipenSteps } from './loipen.js';
import { buildSkiPistes, skiPisteSteps } from './ski-pistes.js';
import { buildWinterHikes, winterHikeSteps } from './winter-hikes.js';
import { finish, inSlices } from './steps.js';

// js/winter-scenery.js
// The scenery only winter shows (the Loipen, the ski runs, the winter hiking trails), and when it is built. A start in winter
// builds it with the town. A start in summer does not wait for it (2 s of a desktop's loading): one trail and one run of each
// kind are built, so that their shaders compile behind the loading screen like the rest, and the whole of it follows once
// the town is on screen, a few milliseconds between two frames (`later`). Then its meshes go to the graphics card a few at
// a time, as the loading screen had them do: each is drawn for a moment in summer, when there is nothing to see of it (the
// snow clear, the posts scaled to nothing: season.js `winter`). If winter comes before all that is over, the rest is built
// there and then, behind the veil of js/main.js. On the mobile profile (js/quality.js lazyWinter) nothing is built before
// winter comes, which most visits never see.

const SLICE = 4; // ms of building between two frames
const UPLOAD = 60000; // corners going to the graphics card in one frame
const nextFrame = () => new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve)); });

/**
 * `streamed`: the surfaces come cell by cell (js/world-stream.js); `lazy`: not before winter; `snowing`: the snow of its first
 * night is falling already at the start; `begin()`: before the first of it is built; `built(group, posts, late)`: each group,
 * the hiking trails' solid signposts, and whether the town stood already; `frame()`: the renderer's count of frames
 */
export function createWinterScenery(scene, { streamed = false, lazy = false, snowing = false, begin = () => {}, built = () => {}, frame = () => 0 } = {}) {
  let steps = null, loipen = null, done = false, samples = [], late = false;
  const groups = [];
  const add = (group) => { groups.push(group); built(group, group.userData.posts || null, late); return group; };
  function* all() {
    begin();
    loipen = add(yield* loipenSteps(scene, { streamed }));
    add(yield* skiPisteSteps(scene, { streamed }));
    add(yield* winterHikeSteps(scene, { streamed }));
  }
  const now = () => {
    if (done) return;
    finish(steps ??= all());
    done = true;
    for (const group of samples) scene.remove(group); // (not disposed of: their pipelines would go with them)
    samples = [];
  };
  if (isWinter() || (snowing && !lazy)) now();
  else {
    late = true;
    if (!lazy) samples = [buildLoipen(scene, { sample: true }), buildSkiPistes(scene, { sample: true }), buildWinterHikes(scene, { sample: true })];
    const stop = onSeasonChange((on) => { if (on) { stop(); now(); } });
  }
  // A few meshes at a time, drawn for two frames with nothing of them to be seen (not the warning boards, which do not fade)
  const introduce = async (group) => {
    const meshes = [], lods = [], all = [];
    group.traverse((o) => { if (o.isLOD) lods.push(o); if (!o.isMesh) return; all.push([o, o.visible, o.frustumCulled]); if (o.parent.name !== 'Loipen warning') meshes.push(o); });
    lods.forEach((l) => { l.autoUpdate = false; });
    for (const [mesh] of all) mesh.visible = false;
    group.userData.introduced = true;
    while (meshes.length && !(winter.value > 0)) { // (winter is here: everything is drawn anyway)
      const few = [], from = frame();
      for (let corners = 0; meshes.length && few.length < 6 && corners < UPLOAD;) { const mesh = meshes.pop(); corners += mesh.geometry.attributes.position.count; few.push(mesh); }
      for (const mesh of few) { mesh.frustumCulled = false; mesh.visible = true; }
      do await nextFrame(); while (frame() < from + 2 && !(winter.value > 0));
      for (const mesh of few) mesh.visible = false;
    }
    group.userData.introduced = false;
    for (const [mesh, visible, culled] of all) { mesh.visible = visible; mesh.frustumCulled = culled; }
    lods.forEach((l) => { l.autoUpdate = true; });
  };
  return {
    get loipen() { return loipen; },
    pending: () => !done,
    /** After the first frame: the rest, in the background */
    async later() {
      if (done || lazy) return;
      await inSlices(steps ??= all(), { pause: nextFrame, budget: SLICE, running: () => !done });
      now();
      for (const group of groups) if (!(winter.value > 0)) await introduce(group);
    }
  };
}
