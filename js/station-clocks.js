import * as THREE from 'three/webgpu';
import { attribute, cos, float, select, sin, texture, uniform, uv, vec3 } from 'three/tsl';
import { atlasCanvas, canvasTexture, nightGlow } from './building-kit.js';

// js/station-clocks.js — the platforms' clocks, the Swiss railways' (Hans Hilfiker, 1944): a round case with a dial on
// either side, bars for the hours and minutes, black hands, the red second hand with its disc, which runs round in 58.5
// seconds and waits at the top for the full minute. The hour and minute hands show the game's time, the red one the
// player's own seconds (the game's run too fast for it). Lit from behind at night. All dials are one mesh, all hands
// another, turned in the vertex shader by three uniforms, as the church tower's (js/st-johann.js).

export const CLOCK = { r: 0.42, case: 0.47, depth: 0.2, hang: 0.05 };
const angles = [uniform(0), uniform(0), uniform(0)];

/** The hands' angles (rad, clockwise from twelve) at `minute` of the day and `seconds` of the player's clock */
export function clockAngles(minute, seconds) {
  const s = ((seconds % 60) + 60) % 60;
  return [((minute / 720) % 1) * Math.PI * 2, ((Math.floor(minute) / 60) % 1) * Math.PI * 2, Math.min(1, s / 58.5) * Math.PI * 2];
}
/** The hands as pieces: [which, colour, outline of [across, along] as shares of the dial's radius] */
const bar = (w0, w1, a, b) => [[-w0 / 2, a], [w0 / 2, a], [w1 / 2, b], [-w1 / 2, b]];
const disc = (y, r) => Array.from({ length: 12 }, (_, i) => [Math.cos((i / 6) * Math.PI) * r, y + Math.sin((i / 6) * Math.PI) * r]);
const BLACK = [0.008, 0.008, 0.009], RED = [0.62, 0.012, 0.016];
export const HANDS = [[0, BLACK, bar(0.128, 0.104, -0.24, 0.64)], [1, BLACK, bar(0.104, 0.072, -0.24, 0.92)], [2, RED, bar(0.028, 0.028, -0.33, 0.62)], [2, RED, disc(0.62, 0.105)]];

function dialTexture() {
  const SIZE = [256, 256], { canvas, g, cell } = atlasCanvas(SIZE, { dial: [0, 0, 256, 256] });
  cell('dial', (w) => {
    const c = w / 2;
    g.fillStyle = '#f7f7f3'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#0c0c0d';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, hour = i % 5 === 0, p = (l) => [c + Math.sin(a) * c * l, c - Math.cos(a) * c * l];
      g.lineWidth = hour ? 9 : 3.6; g.beginPath(); g.moveTo(...p(hour ? 0.71 : 0.88)); g.lineTo(...p(0.95)); g.stroke();
    }
  });
  return canvasTexture(canvas);
}

/**
 * Builds the clocks into `root`. `spots`: [{ at: [x, y, z] the dial's middle, along: [x, z] the way it is read from,
 * top: the height of what it hangs from }]. Returns { setTime(minute, seconds) }.
 */
export function buildStationClocks(root, spots) {
  const { r, case: R, depth } = CLOCK, N = 28;
  const body = { pos: [], nrm: [] }, dials = { pos: [], nrm: [], uv: [] }, hands = { pos: [], nrm: [], axis: [], right: [], hand: [], col: [] };
  for (const { at: [x, y, z], along, top } of spots) {
    const l = Math.hypot(...along), n0 = [along[0] / l, along[1] / l];
    // (o along the way it is read from, s across, h up from its middle)
    const P = (o, s, h) => [x + n0[0] * o + n0[1] * s, y + h, z + n0[1] * o - n0[0] * s], V = (o, s, h) => [n0[0] * o + n0[1] * s, h, n0[1] * o - n0[0] * s];
    const quad = (T, p, n) => { for (const i of [0, 1, 2, 0, 2, 3]) { T.pos.push(...p[i]); T.nrm.push(...n[i]); } };
    const d = depth / 2, c = (i) => [Math.cos((i / N) * Math.PI * 2), Math.sin((i / N) * Math.PI * 2)];
    for (let i = 0; i < N; i++) {
      const [c0, s0] = c(i), [c1, s1] = c(i + 1);
      quad(body, [P(d, c0 * R, s0 * R), P(-d, c0 * R, s0 * R), P(-d, c1 * R, s1 * R), P(d, c1 * R, s1 * R)], [V(0, c0, s0), V(0, c0, s0), V(0, c1, s1), V(0, c1, s1)]);
      for (const e of [1, -1]) {
        // the rim before the dial, then the dial itself, a finger behind it
        const rim = [P(e * d, c0 * R, s0 * R), P(e * d, c1 * R, s1 * R), P(e * d, c1 * r, s1 * r), P(e * d, c0 * r, s0 * r)], face = [V(e, 0, 0), V(e, 0, 0), V(e, 0, 0), V(e, 0, 0)];
        quad(body, e > 0 ? rim : rim.reverse(), face);
        const o = e * (d - 0.025), t = [[0, 0], [c0, s0], [c1, s1]];
        for (const [a, b] of e > 0 ? t : [t[0], t[2], t[1]]) { dials.pos.push(...P(o, a * r, b * r)); dials.nrm.push(...V(e, 0, 0)); dials.uv.push(0.5 + (e > 0 ? -a : a) * 0.5, 0.5 + b * 0.5); }
      }
    }
    // the two rods it hangs by
    for (const s of [-0.16, 0.16]) for (const [a, b] of [[[0.018, 0], [0, 1]], [[-0.018, 0], [0, -1]], [[0, 0.018], [1, 0]], [[0, -0.018], [-1, 0]]]) {
      const [o, q] = a, [so, sq] = [q ? 0.018 : 0, o ? 0.018 : 0], h0 = R * 0.9, h1 = top - y, n = V(b[1] ? Math.sign(o) : 0, b[0] ? Math.sign(q) : 0, 0);
      const pts = [P(o - so, s + q - sq, h0), P(o + so, s + q + sq, h0), P(o + so, s + q + sq, h1), P(o - so, s + q - sq, h1)];
      const [e0, e1] = [0, 2].map((k) => pts[1][k] - pts[0][k]), out = n[0] * -e1 + n[2] * e0; // (the way round that looks out)
      quad(body, out > 0 ? pts : pts.reverse(), [n, n, n, n]);
    }
    for (const e of [1, -1]) {
      const right = [e * n0[1], 0, -e * n0[0]], o = e * (d - 0.02);
      HANDS.forEach(([k, colour, ring], j) => {
        const out = 0.003 + j * 0.003;
        for (let i = 1; i + 1 < ring.length; i++) for (const q of [ring[0], ring[i], ring[i + 1]]) {
          hands.pos.push(q[0] * r, q[1] * r, out); hands.axis.push(...P(o, 0, 0)); hands.right.push(...right); hands.nrm.push(...V(e, 0, 0)); hands.hand.push(k); hands.col.push(...colour);
        }
      });
    }
  }
  const mesh = (T, sizes, material, name) => {
    const g = new THREE.BufferGeometry();
    for (const [key, from, n] of sizes) g.setAttribute(key, new THREE.Float32BufferAttribute(T[from], n));
    const m = new THREE.Mesh(g, material);
    m.name = `Station clocks ${name}`; m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const metal = new THREE.MeshStandardNodeMaterial({ color: 0x1b1d20, roughness: 0.45, metalness: 0.4 });
  mesh(body, [['position', 'pos', 3], ['normal', 'nrm', 3]], metal, 'cases').castShadow = true;
  const white = new THREE.MeshStandardNodeMaterial({ roughness: 0.25, metalness: 0 }), map = texture(dialTexture(), uv());
  white.colorNode = map.rgb;
  white.emissiveNode = map.rgb.mul(vec3(1, 0.97, 0.9)).mul(nightGlow().mul(0.75));
  const dial = mesh(dials, [['position', 'pos', 3], ['normal', 'nrm', 3], ['uv', 'uv', 2]], white, 'dials');
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
  const p = attribute('position', 'vec3'), rt = attribute('aRight', 'vec3'), h = attribute('aHand', 'float');
  const a = select(h.lessThan(0.5), angles[0], select(h.lessThan(1.5), angles[1], angles[2]));
  const u = p.x.mul(cos(a)).add(p.y.mul(sin(a))), v = p.y.mul(cos(a)).sub(p.x.mul(sin(a)));
  m.positionNode = attribute('aAxis', 'vec3').add(rt.mul(u)).add(vec3(0, 1, 0).mul(v)).add(vec3(rt.z.negate(), 0, rt.x).mul(p.z));
  m.colorNode = attribute('color', 'vec3');
  m.emissiveNode = attribute('color', 'vec3').mul(nightGlow().mul(float(0.5)));
  const hand = mesh(hands, [['position', 'pos', 3], ['normal', 'nrm', 3], ['aAxis', 'axis', 3], ['aRight', 'right', 3], ['aHand', 'hand', 1], ['color', 'col', 3]], m, 'hands');
  // (the hands' vertices lie round the origin until the shader places them: the bounds are the dials')
  dial.geometry.computeBoundingSphere(); dial.geometry.computeBoundingBox();
  hand.geometry.boundingSphere = dial.geometry.boundingSphere.clone(); hand.geometry.boundingBox = dial.geometry.boundingBox.clone();
  const setTime = (minute, seconds = 0) => clockAngles(minute, seconds).forEach((t, i) => { angles[i].value = t; });
  setTime(610, 40);
  return { setTime };
}
