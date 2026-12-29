// js/character/figure.js
// One person to be drawn: their body (js/character/body.js), its bones from a PersonRig's 15 (js/character/skeleton.js), the
// face. The rig is whoever's: posed by a gait, a mission, a ride. After posing it: figure.pose(rig, extra, dt).
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { buildPerson, palette } from './body.js';
import { personMaterial, visorMaterial } from './material.js';
import { Face } from './face.js';
import { B, BONES, FullPose, qrot } from './skeleton.js';
import { person } from './spec.js';

export class CharacterFigure {
  /**
   * lib: await loadPeople(); buffer: poseBuffer (js/pedestrians.js), handed in. For the game (js/character/in-game.js): mesh, one
   * to use instead of a new one; paint, personMaterial()'s; onBody(body, full) and onMaterial(material) after each is made
   */
  constructor(lib, spec, { level = 0, lean = false, poseBuffer, seed = 0.3, mesh = null, paint = null, onBody = null, onMaterial = null }) { // (lean: buildPerson()'s, a phone's)
    this.paint = paint; this.onBody = onBody; this.onMaterial = onMaterial;
    this.lib = lib; this.level = level; this.lean = lean; this.seed = seed;
    this.bones = poseBuffer(BONES * 2);
    this.data = new Float32Array(BONES * 8);
    this.veil = level === 0 ? uniform(new THREE.Vector4()) : null;
    this.mesh = mesh || new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    if (!mesh) { this.mesh.name = 'Person'; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; }
    this.dress(spec);
  }

  /** Wear or be something else: the mesh stays, its geometry is new; colours alone only change the palette */
  dress(spec) {
    const next = person(spec), shape = (s) => JSON.stringify({ ...s, skin: 0, hairColour: 0, outfit: { ...s.outfit, topColours: 0, bottomColours: 0, shoeColours: 0, hatColours: 0, under: 0, gloves: s.outfit.gloves === null } }), key = shape(next);
    this.spec = next;
    if (key !== this.key) {
      this.key = key;
      const body = buildPerson(this.lib, next, this.level, { lean: this.lean });
      this.mesh.geometry.dispose(); this.mesh.geometry = body.geometry; this.body = body;
      this.full = new FullPose(body.joints, body.female); this.onBody?.(body, this.full); this.glaze(body.visor);
      if (this.level < 2) { if (this.face) this.face.move(body); else this.face = new Face(body, this.seed); }
    }
    const colours = palette(next);
    if (!this.mesh.material.userData.tones) { this.mesh.material.dispose(); this.mesh.material = personMaterial(this.lib.map, this.bones, { colours, near: this.level === 0, paint: this.paint, veil: this.veil }); this.onMaterial?.(this.mesh.material); } else this.mesh.material.userData.tones.forEach((v, i) => v.fromArray(colours, i * 4));
    return this;
  }

  // A clear visor: a mesh of its own that goes with the head
  glaze(g) {
    if (this.visor) { this.visor.removeFromParent(); this.visor.geometry.dispose(); this.visor = null; }
    if (!g) return;
    const n = g.pos.length / 3, geometry = new THREE.BufferGeometry(), at = new Float32Array(n * 2), X = g.pos.filter((_, i) => i % 3 === 0), Y = g.pos.filter((_, i) => i % 3 === 1), wide = Math.max(...X), top = Math.max(...Y), tall = top - Math.min(...Y);
    for (let i = 0; i < n; i++) { at[i * 2] = 0.5 + (X[i] / wide) * 0.5; at[i * 2 + 1] = (top - Y[i]) / tall; }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); geometry.setAttribute('uv', new THREE.BufferAttribute(at, 2)); geometry.setIndex(g.idx); geometry.computeVertexNormals();
    this.visor = new THREE.Mesh(geometry, visorMaterial()); this.visor.name = 'Visor'; this.visor.frustumCulled = false; this.visor.renderOrder = 3; this.visor.layers.mask = this.mesh.layers.mask; this.mesh.add(this.visor);
  }

  /** One looks out of their eyes (js/cockpit.js): the head is not drawn round the camera */
  headless(on) { if (this.veil) this.veil.value.w = on ? 1 : 0; }

  get scale() { return this.body.scale; }
  get female() { return this.body.female; }

  /** Look at a point where the bones are (the world, in the game), as far as eyes go; null: about */
  watch(point) {
    if (!this.face) return;
    const m = this.full.m?.[B.head]; if (!point || !m) { this.face.lookAt(null); return; }
    const h = this.full.at(B.head, this.body.eye, this.scale), v = qrot([-m.q[0], -m.q[1], -m.q[2], m.q[3]], [point[0] - h[0], point[1] - h[1], point[2] - h[2]]), yaw = Math.atan2(v[0], v[2]);
    this.face.lookAt(Math.abs(yaw) < 0.8 ? [yaw, -Math.atan2(v[1], Math.hypot(v[0], v[2]))] : null);
  }
  /** Where the eyes are, after pose() */
  eyes() { return this.full.m?.[B.head] ? this.full.at(B.head, this.body.eye, this.scale) : null; }

  /** The rig's pose on the body; extra: FullPose.expand()'s; dt: the face lives on (< 0: too far off to be seen, it rests) */
  pose(rig, extra = null, dt = 0) {
    let e = extra;
    if (this.face && dt >= 0) { const eyes = this.face.step(dt); if (!this.lean || !(dt > 0) || (this.odd = !this.odd)) this.face.apply(); /* (three times the work of all the bones: on a phone every other frame) */ e = { eyes, ...(extra || {}) }; }
    this.full.expand(rig.pose, e, this.data);
    if (this.veil?.value.w) { const h = this.full.at(B.neck, this.full.j[B.neck], this.scale); this.veil.value.set(h[0], h[1], h[2], 1); }
    if (this.visor) { this.visor.visible = !this.veil?.value.w; const m = this.full.m[B.head]; this.visor.quaternion.set(...m.q); this.visor.position.set(...m.t); this.visor.scale.setScalar(this.scale); }
    const v = this.bones.value;
    v.array.set(this.data); v.clearUpdateRanges(); v.addUpdateRange(0, this.data.length); v.needsUpdate = true;
  }

  dispose() { this.glaze(null); this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.release(); }
  /** Its bones off the GPU (three.js keeps a storage buffer until told so); whoever puts the mesh away itself calls it */
  release() { this.bones.value.dispose(); }
}
