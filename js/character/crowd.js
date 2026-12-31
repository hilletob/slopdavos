// js/character/crowd.js
// Many people at once, from a few prepared ones: each a mesh of its own per level (js/character/body.js), drawn for
// everybody who looks like them; on the desktop all of a level in one (Merged). Their bodies are baked into the 15 bones of a PersonRig, so that a passer-by needs
// nothing but the rig's pose: used like js/pedestrians.js PersonCrowd (begin, add, end). Everybody may wear colours of
// their own (rig.tint). A body once baked serves every crowd that has somebody of that shape (SHAPES).
import * as THREE from 'three/webgpu';
import { attribute, float, instanceIndex, int, max, mix, pow, step, varying, vec3 } from 'three/tsl';
import { manyDraws } from '../static-draws.js';
import { SLOT, SLOTS, buildPerson, palette } from './body.js';
import { personMaterial } from './material.js';
import { B, BONES, CONTROL, CONTROL_OF, FullPose, bindPose, qrot } from './skeleton.js';
import { person } from './spec.js';

const STRIDE = 31; // (js/pedestrians.js: vec4 a person; here the last holds their colours)

const S = Math.sin(0.14), C = Math.cos(0.14); // (the arms' bind pose, js/pedestrians.js)
const FIST = { curl: [0.9, 0.9], thumb: [0.8, 0.8] };
/** What the hands do, for good (a rig has no fingers): as if with the arms hanging (js/character/skeleton.js expand()) */
export const HOLD = {
  fists: FIST,
  // (a pole's tip away from the thumb: ahead of a hanging arm, below one held out)
  poles: { ...FIST, hand: [{ along: [0, 0, -1] }, { along: [0, 0, -1] }] },
  // (round a bar that runs outwards, the back of the hand ahead: PersonRig.holdGrip)
  bars: { curl: [0.82, 0.82], thumb: [0.7, 0.7], hand: [1, -1].map((side) => ({ along: [side * C, S, 0], palm: [0, 0, -1], bend: 0.9 })) },
  racket: { curl: [0.3, 0.9], thumb: [0.25, 0.8] }
};

// A jacket's laps with the 15 bones: mostly the thigh under them, some of the other one, the rest the hips
const { PELVIS, CHEST, THIGH_L, THIGH_R } = CONTROL, LAPS = { [B.lapL]: [[THIGH_L, 0.55], [THIGH_R, 0.2], [PELVIS, 0.25]], [B.lapR]: [[THIGH_R, 0.55], [THIGH_L, 0.2], [PELVIS, 0.25]],
  [B.spine]: [[PELVIS, 0.65], [CHEST, 0.35]], [B.ribs]: [[CHEST, 0.8], [PELVIS, 0.2]] }; // (and the back's bend over its length)
/** Weights as whole numbers that make 255 */
const whole = (list) => { const s = list.reduce((t, x) => t + x[1], 0) || 1; let left = 255; const out = list.map(([c, k]) => { const w = Math.min(left, Math.round((k / s) * 255)); left -= w; return [c, w]; }); if (out.length) out[0][1] += left; return out; };

/** body: buildPerson(). The same geometry standing in the rig's bind pose, `boneAt` the rig's own bones; hold: expand()'s extra */
export function bake(body, hold) {
  const g = body.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, at = g.attributes.boneAt.array, w = g.attributes.weight.array, n = P.length / 3;
  const m = new FullPose(body.joints, body.female).expand(bindPose(1), hold), q = Array.from({ length: BONES }, (_, b) => m.slice(b * 8, b * 8 + 4));
  for (let v = 0; v < n; v++) {
    const p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], o = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]], a = [0, 0, 0], b = [0, 0, 0], sum = new Map();
    for (let i = 0; i < 4; i++) {
      const k = w[v * 4 + i]; if (!k) continue;
      const bone = at[v * 4 + i], x = qrot(q[bone], p), y = qrot(q[bone], o), s = m[bone * 8 + 7];
      for (let j = 0; j < 3; j++) { a[j] += (x[j] * s + m[bone * 8 + 4 + j]) * k / 255; b[j] += y[j] * k; }
      for (const [c, h] of LAPS[bone] || [[CONTROL_OF[bone], 1]]) sum.set(c, (sum.get(c) || 0) + k * h);
    }
    const l = Math.hypot(...b) || 1, list = whole([...sum].sort((x, y) => y[1] - x[1]).slice(0, 4));
    for (let j = 0; j < 3; j++) { P[v * 3 + j] = a[j]; N[v * 3 + j] = b[j] / l; }
    for (let i = 0; i < 4; i++) { at[v * 4 + i] = list[i]?.[0] ?? 0; w[v * 4 + i] = list[i]?.[1] ?? 0; }
  }
  return g;
}

// Coarse heads poke through coarse hats (both cut corners, each its own): what a hat covers of skin and hair goes in a little
const AROUND = 12;
function tuckUnderHat(g, level) {
  const P = g.attributes.position.array, T = g.attributes.tag.array, n = P.length / 3, hat = [], isHat = (v) => T[v * 4 + 2] === SLOT.HAT || T[v * 4 + 2] === SLOT.HAT + 1, low = new Float32Array(AROUND).fill(9), high = new Float32Array(AROUND).fill(-9);
  for (let v = 0; v < n; v++) if (isHat(v)) hat.push(v);
  if (!hat.length) return;
  const z0 = (Math.min(...hat.map((v) => P[v * 3 + 2])) + Math.max(...hat.map((v) => P[v * 3 + 2]))) / 2, turn = (v) => (Math.atan2(P[v * 3 + 2] - z0, P[v * 3]) / (Math.PI * 2) + 1) * AROUND, base = Math.min(...hat.map((v) => P[v * 3 + 1]));
  for (const v of hat) { const i = Math.round(turn(v)) % AROUND; low[i] = Math.min(low[i], P[v * 3 + 1]); high[i] = Math.max(high[i], P[v * 3 + 1]); }
  for (let i = 0; i < AROUND; i++) if (low[i] > 8) { const j = [1, -1, 2, -2].map((k) => (i + k + AROUND) % AROUND).find((k) => low[k] < 8); if (j !== undefined) { low[i] = low[j]; high[i] = high[j]; } }
  const k = level > 2 ? 0.8 : 0.92;
  for (let v = 0; v < n; v++) {
    if (T[v * 4 + 2] !== SLOT.SKIN && T[v * 4 + 2] !== SLOT.HAIR) continue;
    const i = Math.round(turn(v)) % AROUND, y = P[v * 3 + 1];
    if (y < low[i] + 0.012 || y > high[i]) continue;
    P[v * 3] *= k; P[v * 3 + 2] = z0 + (P[v * 3 + 2] - z0) * k; P[v * 3 + 1] = base + (y - base) * k;
  }
}

// Baked bodies by their shape, for as long as a crowd has them. (A mission's end disposes of its meshes' geometries: one
// that is also somebody else's goes to the graphics card again with their next frame)
const SHAPES = new Map();
const shapeKey = (s, level, hold) => JSON.stringify([level, hold, { ...s, skin: 0, hairColour: 0, outfit: { ...s.outfit, topColours: 0, bottomColours: 0, shoeColours: 0, hatColours: 0, under: 0, gloves: s.outfit.gloves === null } }]);
/** { geometry, scale, female, triangles } of a person at a level, baked */
export function shapeOf(lib, spec, level, how = null) {
  const hold = HOLD[how] ? how : null, key = shapeKey(spec, level, hold), had = SHAPES.get(key)?.deref();
  if (had) return had;
  const body = buildPerson(lib, spec, level), shape = { geometry: bake(body, HOLD[hold]), scale: body.scale, female: body.female, triangles: body.triangles };
  if (level > 1 && !['none', 'sunglasses'].includes(spec.outfit.hat)) tuckUnderHat(shape.geometry, level);
  shape.geometry.userData.shape = shape; // (kept as long as the geometry is)
  SHAPES.set(key, new WeakRef(shape));
  return shape;
}

// The colours of one of them: 0xRRGGBB each for the top, the legs, the hat and the top's second colour; below 0: the person's own
function tinting(pose) {
  const box = { first: null };
  box.paint = (rgb, slot) => {
    const info = varying(pose.element(box.first.add(int(instanceIndex).mul(STRIDE)).add(STRIDE - 1))).setInterpolation('flat'), is = (s) => step(slot.sub(s).abs(), 0.5);
    const colour = (h) => { const v = max(h, 0).add(0.5).floor(); return pow(vec3(v.div(65536).floor(), v.div(256).floor().mod(256), v.mod(256)).div(255), vec3(2.2)); };
    const put = (c, h, on) => mix(c, colour(h), on.mul(step(-0.5, h)));
    let c = put(rgb, info.x, is(SLOT.TOP));
    c = put(c, info.w, is(SLOT.TOP + 1));
    c = put(c, info.y, is(SLOT.BOTTOM));
    c = mix(c, colour(info.y).mul(0.4), is(SLOT.BOTTOM + 1).mul(step(-0.5, info.y)));
    return put(c, info.z, is(SLOT.HAT));
  };
  return box;
}

/** The sphere round those of `list` (their places in `stage`): only the passes that see it draw the mesh, the view and each of the two shadow maps
 *  (13 kinds of people far off were 39 draws a frame in Davos Dorf). A person's first bone, the hips, gives its place to within a metre */
const AFAR = 60; // m: from here on a shared body casts their shadows (standIn)
const REACH = 3.5; // m: from there to the farthest hand, foot or hat, lying or leaping too
export function around(stage, list, sphere) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (const at of list) {
    const o = at * STRIDE * 4 + 4, x = stage[o], y = stage[o + 1], z = stage[o + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + REACH;
  sphere.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); sphere.radius = r;
  if (!Number.isFinite(r + sphere.center.x)) { sphere.center.set(0, 0, 0); sphere.radius = Infinity; } // (nobody knows where: always drawn)
  return sphere;
}

/**
 * The bodies of all kinds of people at one level behind one another in one geometry, drawn as one mesh (js/static-draws.js
 * allowManyDraws): `who` tells the shader whose colours a corner has. Each has some room to spare, for other clothes (put())
 */
class Merged {
  constructor(crowd, level, { near, glow, castShadow, receiveShadow }) {
    const { people } = crowd;
    this.level = level; this.slots = []; this.tones = crowd.tones;
    const tint = tinting(crowd.pose), whose = varying(float(attribute('who', 'uint'))).setInterpolation('flat');
    const material = personMaterial(crowd.lib.map, crowd.pose, { colours: palette(people[0].spec), near, stride: STRIDE, paint: tint.paint, toneAt: (slot) => crowd.tones.element(int(whose.add(0.5)).mul(SLOTS).add(slot)) });
    this.first = tint.first = material.userData.first;
    if (glow) material.emissiveNode = material.emissiveNode.add(glow(material.colorNode));
    const mesh = this.mesh = new THREE.Mesh(this.build(people.map((p) => p.lods[level].shape.geometry)), material);
    mesh.name = level ? 'CharactersFar' : 'Characters'; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow;
    mesh.drawList = [0, this.slots[0].indices, 1]; mesh.count = 1; // (one, degenerate, until the first frame)
  }
  build(shapes) {
    this.shapes = shapes;
    const size = (g) => [g.attributes.position.count, g.index.count], all = shapes.map(size), mean = [0, 1].map((i) => all.reduce((t, s) => t + s[i], 0) / all.length);
    let v = 0, n = 0;
    this.slots = all.map((s) => { const room = s.map((k, i) => Math.ceil(Math.max(k, mean[i]) * 1.2 / 12) * 12), slot = { v, n, room, indices: s[1] }; v += room[0]; n += room[1]; return slot; });
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(shapes[0].attributes)) g.setAttribute(name, new THREE.BufferAttribute(new a.array.constructor(v * a.itemSize), a.itemSize, a.normalized));
    g.setAttribute('who', new THREE.BufferAttribute(new Uint32Array(v), 1)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(n), 1));
    this.slots.forEach((s, i) => { g.attributes.who.array.fill(i, s.v, s.v + s.room[0]); this.copy(g, i); });
    return g;
  }
  copy(g, i) {
    const s = this.slots[i], from = this.shapes[i];
    for (const [name, a] of Object.entries(from.attributes)) g.attributes[name].array.set(a.array, s.v * a.itemSize);
    for (let k = 0, to = g.index.array, at = from.index.array; k < at.length; k++) to[s.n + k] = at[k] + s.v;
    s.indices = from.index.count;
  }
  /** Another body for the i-th */
  put(i, shape) {
    const g = this.mesh.geometry, s = this.slots[i], next = shape.geometry;
    if (this.shapes[i] === next) return;
    this.shapes[i] = next;
    if (next.attributes.position.count > s.room[0] || next.index.count > s.room[1]) { this.mesh.geometry = this.build(this.shapes); g.dispose(); return; }
    this.copy(g, i);
    for (const [name, a] of Object.entries(next.attributes)) { g.attributes[name].addUpdateRange(s.v * a.itemSize, a.array.length); g.attributes[name].needsUpdate = true; }
    g.index.addUpdateRange(s.n, next.index.count); g.index.needsUpdate = true;
  }
}

export class CharacterCrowd {
  /**
   * specs: who there is, each with `hold` (HOLD) if their hands are closed; count: most of them at once (or max: most of
   * one); far: metres from where the coarser of the `levels` does; close: the finer one has the cloth's relief (in a small
   * room); glow: (the colour here) → what they shine by themselves
   */
  constructor(lib, specs, { max = 24, count = max * specs.length, far = 34, levels = [2, 3], poseBuffer, castShadow = true, receiveShadow = true, close = false, glow = null }) {
    this.lib = lib; this.levels = levels; this.far = far; this.max = count; this.count = 0;
    this.pose = poseBuffer(count * STRIDE);
    this.stage = new Float32Array(count * STRIDE * 4);
    this.merged = null;
    const many = manyDraws.on && specs.length > 2; // (all kinds of people as one mesh a level)
    this.people = specs.map((s) => {
      const spec = person(s), colours = palette(spec), shapes = levels.map((level) => shapeOf(lib, spec, level, s.hold));
      if (many) return { spec, hold: s.hold, scale: shapes[0].scale, female: shapes[0].female, lods: shapes.map((shape) => ({ shape, list: [], triangles: shape.triangles })) };
      const lods = shapes.map((shape, i) => {
        const tint = tinting(this.pose), material = personMaterial(lib.map, this.pose, { colours, near: close && !i, stride: STRIDE, paint: tint.paint }), mesh = new THREE.Mesh(shape.geometry, material);
        tint.first = material.userData.first;
        if (glow) material.emissiveNode = material.emissiveNode.add(glow(material.colorNode));
        mesh.name = i ? 'CharactersFar' : 'Characters'; mesh.count = 1; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); mesh.castShadow = castShadow; mesh.receiveShadow = receiveShadow; // (one, degenerate, until the first frame: the pipelines compile up front)
        return { mesh, first: tint.first, tones: material.userData.tones, list: [], triangles: shape.triangles };
      });
      return { spec, hold: s.hold, scale: shapes[0].scale, female: shapes[0].female, lods };
    });
    if (many) {
      this.tones = poseBuffer(specs.length * SLOTS);
      this.people.forEach((p, i) => this.tones.value.array.set(palette(p.spec), i * SLOTS * 4));
      this.merged = levels.map((_, i) => new Merged(this, i, { near: close && !i, glow, castShadow, receiveShadow }));
      this.stands = []; this.meshes = this.merged.map((m) => m.mesh);
      return;
    }
    this.meshes = this.people.flatMap((p) => p.lods.map((l) => l.mesh));
    this.stands = castShadow && levels.length > 1 && specs.length > 6 ? [0, 1].map((sex) => this.standIn(sex)).filter(Boolean) : [];
    this.meshes.push(...this.stands.map((s) => s.mesh));
  }

  // One body per sex that casts the shadow of all who are farther off than AFAR, each in their own pose: there a coat or a cap is
  // no longer to be told in a shadow, and every kind of people was a draw of its own in each of the two shadow maps
  standIn(sex) {
    const grown = this.people.filter((p) => +!!p.female === sex && !/girl|boy/.test(p.spec.body)), one = grown.find((p) => p.spec.outfit.hat === 'none') || grown[0];
    if (!one) return null;
    const material = personMaterial(this.lib.map, this.pose, { colours: palette(one.spec), near: false, stride: STRIDE }), mesh = new THREE.Mesh(shapeOf(this.lib, one.spec, this.levels.at(-1), one.hold).geometry, material);
    mesh.name = 'CharactersShadow'; mesh.count = 1; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); mesh.castShadow = true; mesh.shadowOnly = true; // (the view leaves it out: js/static-draws.js leanWalk)
    return { sex, mesh, first: material.userData.first, list: [] };
  }

  /** The who-th of them in other clothes, on the meshes and materials they have (nothing compiles) */
  wear(who, spec, hold) {
    const p = this.people[who];
    p.spec = person(spec);
    const colours = palette(p.spec);
    if (this.merged) {
      const t = this.tones.value;
      t.array.set(colours, who * SLOTS * 4); t.addUpdateRange(who * SLOTS * 4, SLOTS * 4); t.needsUpdate = true;
      p.lods.forEach((l, i) => { l.shape = shapeOf(this.lib, p.spec, this.levels[i], hold); l.triangles = l.shape.triangles; this.merged[i].put(who, l.shape); });
      return;
    }
    p.lods.forEach((l, i) => {
      const shape = shapeOf(this.lib, p.spec, this.levels[i], hold), old = l.mesh.geometry;
      for (let k = 0; k < l.tones.length; k++) l.tones[k].fromArray(colours, k * 4);
      l.triangles = shape.triangles;
      if (shape.geometry === old) return;
      l.mesh.geometry = shape.geometry; old.dispose(); // (the graphics card's copy; somebody else's comes back with their next frame)
    });
  }

  begin() { this.count = 0; for (const p of this.people) for (const l of p.lods) { l.list.length = 0; l.nearest = Infinity; } }

  /** who: 0 … people.length - 1; their rig has that one's sex. rig.tint: [top, legs, hat, second] (tinting()) */
  add(rig, who, distance = 0) {
    if (this.count >= this.max) return;
    const { lods } = this.people[who], l = lods[distance > this.far ? lods.length - 1 : 0], at = this.count++, o = at * STRIDE * 4, t = rig.tint, k = o + (STRIDE - 1) * 4;
    this.stage.set(rig.pose, o);
    for (let i = 0; i < 4; i++) this.stage[k + i] = t?.[i] ?? -1;
    l.list.push(at); if (distance < l.nearest) l.nearest = distance;
  }

  // (everybody's pose behind one another in one buffer, those of a mesh together)
  end() {
    const v = this.pose.value, L = STRIDE * 4;
    let n = 0;
    if (this.merged) n = this.endMerged(v, L);
    const later = [];
    for (const s of this.stands) s.list.length = 0;
    if (!this.merged) for (const p of this.people) for (const l of p.lods) {
      const { mesh, first, list } = l, stand = this.stands.length && l.nearest > AFAR && list.length && !/girl|boy/.test(p.spec.body) ? this.stands.find((s) => s.sex === +!!p.female) : null;
      if (this.stands.length) mesh.castShadow = !stand;
      if (stand) { l.stand = stand; later.push(l); stand.list.push(...list); continue; } // (behind the others, those of a sex together)
      mesh.count = list.length; mesh.visible = list.length > 0;
      if (!list.length) continue;
      first.value = n * STRIDE;
      around(this.stage, list, mesh.boundingSphere);
      for (const at of list) v.array.set(this.stage.subarray(at * L, (at + 1) * L), n++ * L);
    }
    for (const s of this.stands) {
      s.mesh.count = s.list.length; s.mesh.visible = s.list.length > 0;
      if (!s.list.length) continue;
      s.first.value = n * STRIDE; around(this.stage, s.list, s.mesh.boundingSphere);
      for (const l of later) {
        if (l.stand !== s) continue;
        l.mesh.count = l.list.length; l.mesh.visible = true; l.first.value = n * STRIDE; around(this.stage, l.list, l.mesh.boundingSphere);
        for (const at of l.list) v.array.set(this.stage.subarray(at * L, (at + 1) * L), n++ * L);
      }
    }
    if (!n) return;
    v.clearUpdateRanges(); v.addUpdateRange(0, n * L); v.needsUpdate = true;
  }

  endMerged(v, L) {
    let n = 0;
    this.merged.forEach(({ mesh, first, slots }, level) => {
      const draws = mesh.drawList, all = [];
      draws.length = 0;
      first.value = n * STRIDE;
      this.people.forEach((p, i) => {
        const { list } = p.lods[level];
        if (!list.length) return;
        draws.push(slots[i].n, slots[i].indices, list.length);
        for (const at of list) { v.array.set(this.stage.subarray(at * L, (at + 1) * L), n++ * L); all.push(at); }
      });
      mesh.count = all.length; mesh.visible = all.length > 0;
      if (all.length) around(this.stage, all, mesh.boundingSphere);
    });
    return n;
  }

  dispose() { this.tones?.value.dispose?.(); for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } this.pose.value.dispose(); }
}
