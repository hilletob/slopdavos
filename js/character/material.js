// js/character/material.js
// The one material of all people: a palette's colour times the grey relief of its cloth (skin, eyes and teeth: their own
// colours), a relief in the light for those near by, hair cut out along its strands, a beard mixed into the skin.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, clamp, cross, dFdx, dFdy, dot, faceDirection, float, instanceIndex, int, length, max, min, mix, modelWorldMatrix, normalLocal, normalView, normalize, positionView, positionViewDirection, pow, select, smoothstep, step, texture, uniform, uniformArray, uv, varying, vec3, vec4 } from 'three/tsl';
import { SLOT, SLOTS } from './body.js';
import { B } from './skeleton.js';

const HEAD = B.head;
const qrot = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2.0));
/** The channel `c` (0 … 3) of a texel */
const pick = (t, c) => dot(t, vec4(step(abs(c), 0.5), step(abs(c.sub(1)), 0.5), step(abs(c.sub(2)), 0.5), step(abs(c.sub(3)), 0.5)));

/**
 * `pose`: a buffer of bones (js/pedestrians.js poseBuffer), two vec4 each, those of this person from `first`; `colours`:
 * palette() (js/character/body.js). near: with the relief in the light.
 */
let glass = null;
/** A visor of clear plastic with the hall's lights on it (as js/missions-hockey.js draws them) */
export function visorMaterial() {
  if (glass) return glass;
  const m = glass = new THREE.MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const at = uv(), rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2.2), line = (d, w) => smoothstep(w, 0, d.abs());
  const streak = line(at.x.sub(0.3).add(at.y.mul(0.1)), 0.05).add(line(at.x.sub(0.4).add(at.y.mul(0.1)), 0.018).mul(0.7)), edge = smoothstep(0.93, 0.98, at.y);
  m.colorNode = vec3(0.62, 0.76, 0.88); m.emissiveNode = vec3(0.75, 0.88, 1).mul(streak.mul(0.4).add(rim.mul(0.18)).add(edge.mul(0.25)));
  m.opacityNode = float(0.13).add(rim.mul(0.42)).add(streak.mul(0.3)).add(edge.mul(0.4)).min(0.85);
  return m;
}

/** veil: vec4 uniform, for somebody one looks out of (js/character/figure.js headless()): the joint of the neck, and 1: a camera within an arm's
 *  length of it does not see the head (the sun does: their shadow has one).
 *  toneAt: (slot) → its colour, for bodies of several people in one mesh (js/character/crowd.js Merged); else `colours`.
 *  paint: (a slot's colour, the slot) → the colour here, for clothes with marks of their own (js/character/in-game.js) */
export function personMaterial(map, pose, { first = 0, colours, near = true, stride = 0, paint = null, veil = null, toneAt = null } = {}) {
  const mat = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  mat.name = near ? 'PersonNear' : 'Person';
  const values = Array.from({ length: SLOTS }, (_, i) => new THREE.Vector4(...colours.subarray(i * 4, i * 4 + 4))), tones = uniformArray(values, 'vec4'), from = uniform(first, 'int');
  mat.userData.tones = values; mat.userData.first = from;
  mat.positionNode = Fn(() => {
    const p = attribute('position', 'vec3'), n = attribute('normal', 'vec3'), at = attribute('boneAt', 'uvec4'), w = attribute('weight', 'vec4'), base = stride ? from.add(int(instanceIndex).mul(stride)) : from;
    const P = vec3(0).toVar(), N = vec3(0).toVar();
    for (const c of ['x', 'y', 'z', 'w']) {
      const i = base.add(int(at[c]).mul(2)), q = pose.element(i), t = pose.element(i.add(1));
      P.addAssign(qrot(q, p).mul(t.w).add(t.xyz).mul(w[c])); N.addAssign(qrot(q, n).mul(w[c]));
    }
    normalLocal.assign(normalize(N));
    if (veil) { // (the head, the neck and the collar round it into the neck's joint)
      let head = float(0);
      for (const c of ['x', 'y', 'z', 'w']) head = head.add(w[c].mul(step(abs(float(at[c]).sub(HEAD + 0.5)), 1.75))); // (the bones of the neck, the head and the eyes)
      P.assign(mix(P, veil.xyz, smoothstep(0.2, 0.5, head).mul(veil.w).mul(step(length(cameraPosition.sub(modelWorldMatrix.mul(vec4(veil.xyz, 1)).xyz)), 0.8))));
    }
    return P;
  })();
  const meta = attribute('tag', 'uvec4'), layer = varying(float(meta.x)).setInterpolation('flat'), code = varying(float(meta.y)).setInterpolation('flat'), slot = varying(float(meta.z)).setInterpolation('flat'), beard = varying(float(meta.w).div(255));
  const tex = texture(map, uv()).depth(int(layer.add(0.5))), cut = step(7.5, code), ch = code.sub(cut.mul(8)), coloured = step(abs(ch.sub(4)), 0.5), plain = step(4.5, ch);
  const grey = mix(near ? pick(tex, ch) : max(pick(tex, ch), 0.34), float(0.62), plain), at = toneAt || ((i) => tones.element(i)), tone = at(int(slot.add(0.5)));
  const is = (s) => step(abs(slot.sub(s)), 0.5), skin = is(SLOT.SKIN);
  // teeth: enamel, evenly bright (their picture has black gaps), gums and tongue darker, everything dark towards the throat
  const enamel = smoothstep(0.4, 0.62, tex.g.div(max(tex.r, 0.02))), mouth = mix(vec3(0.2, 0.05, 0.045), vec3(0.76, 0.71, 0.62).mul(mix(float(0.72), float(1), smoothstep(0.2, 0.75, tex.g))), enamel).mul(beard.oneMinus().mul(0.94).add(0.06));
  mat.colorNode = Fn(() => {
    const c = tex.rgb, own = pow(c, vec3(2.2)), ratio = pow(c.mul(255 / 178), vec3(2.2));
    const cloth = min((paint ? paint(tone.rgb, slot) : tone.rgb).mul(pow(grey.div(mix(float(0.62), float(0.47), cut)), mix(float(1.7), float(1.0), cut))), 0.82); // (no cloth is brighter in the sun: bright vests with a light relief glowed)
    const bare = tone.rgb.mul(ratio), dull = dot(own, vec3(0.3, 0.6, 0.1)), raw = mix(bare, mix(vec3(dull), own, 0.6), is(SLOT.RAW));
    const strand = fractNoise(uv().mul(vec3(1900, 700, 0).xy)), hairs = at(int(SLOT.HAIR)).rgb.mul(strand.mul(0.8).add(0.5));
    const grown = mix(raw, hairs, smoothstep(0.12, 0.75, beard.mul(strand.mul(0.36).add(0.82))).mul(0.94).mul(skin));
    return mix(mix(cloth, grown, coloured), mouth.mul(0.5), is(SLOT.TEETH));
  })();
  mat.opacityNode = mix(float(1), pick(tex, ch.add(1)), cut);
  mat.alphaTestNode = mix(float(0), float(near ? 0.22 : 0.34), cut);
  mat.alphaToCoverage = near; // (strands end softly where the picture is multisampled)
  mat.side = THREE.DoubleSide; mat.shadowSide = THREE.DoubleSide;
  const oily = skin.mul(coloured).mul(smoothstep(0.75, 0.3, tex.g).mul(0.12));
  mat.roughnessNode = clamp(tone.w.add(oily).add(beard.mul(0.3)), 0.05, 1);
  // light through the skin: warm where it turns away
  const facing = max(0, dot(normalView, normalize(positionView.negate())));
  mat.emissiveNode = tone.rgb.mul(vec3(1, 0.32, 0.2)).mul(pow(facing.oneMinus(), 3)).mul(skin).mul(coloured).mul(0.05).add(pow(tex.rgb, vec3(2.2)).mul(is(SLOT.RAW)).mul(coloured).mul(0.16)).add(mouth.mul(is(SLOT.TEETH)).mul(0.28)); // (teeth and eyes: the light that comes round into them)
  if (near) mat.normalNode = Fn(() => { // the cloth's relief
    const ux = dFdx(uv()), uy = dFdy(uv()), kx = max(1, float(1.5 / 1024).div(max(length(ux), 1e-6))), ky = max(1, float(1.5 / 1024).div(max(length(uy), 1e-6))), dx = ux.mul(kx), dy = uy.mul(ky), h = (o) => pick(texture(map, uv().add(o)).depth(int(layer.add(0.5))), ch), on = coloured.oneMinus().mul(plain.oneMinus()).mul(mix(float(1), float(0.35), cut));
    const a = h(dx).sub(h(dx.negate())).mul(on).div(kx.mul(2)), b = h(dy).sub(h(dy.negate())).mul(on).div(ky.mul(2)), sx = dFdx(positionView), sy = dFdy(positionView), n = normalView, r1 = cross(sy, n), r2 = cross(n, sx), det = dot(sx, r1).mul(faceDirection);
    const g = r1.mul(a).add(r2.mul(b)).mul(0.012).mul(select(det.lessThan(0), float(-1), float(1)));
    return normalize(n.mul(abs(det)).sub(g));
  })();
  return mat;
}
const fractNoise = (p) => { const s = p.x.floor().mul(12.9898).add(p.y.floor().mul(78.233)).sin().mul(43758.5453); return s.fract(); };

/** Where an outfit's print goes on the chest unless it says otherwise: a badge on the left (js/mission-people.js `chest`) */
export const CHEST = [0.095, 1.29, 0.085, 0.085];
/** The white cross on the outside of either upper arm, `p` in the resting pose (the arms hanging), `arm` 0 … 1 */
export const crossOn = (p, arm) => {
  const y = abs(p.y.sub(1.33)), z = abs(p.z.add(0.022)), within = (v, w) => smoothstep(w - 0.0015, w + 0.0015, v).oneMinus();
  return max(within(y, 0.046).mul(within(z, 0.0145)), within(y, 0.0145).mul(within(z, 0.042))).mul(smoothstep(0.2, 0.215, abs(p.x))).mul(arm);
};
