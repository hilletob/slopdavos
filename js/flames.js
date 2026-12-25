// js/flames.js
// The fires of the fire brigade's missions (js/missions-feuerwehr.js, js/missions-drehleiter.js): the flames, the scorch and
// the glow on the walls. No light of its own: the glow is painted on.
import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2, vec4 } from 'three/tsl';

const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export const FRAMES = 4;
/** Four flames side by side: tongues of overlapping glows, white-yellow at the foot, orange, red at the tips */
function flameTexture() {
  const W = 128, H = 192, c = document.createElement('canvas');
  c.width = W * FRAMES; c.height = H;
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  let seed = 3;
  const rnd = () => hash(seed++);
  for (let f = 0; f < FRAMES; f++) {
    g.save(); g.beginPath(); g.rect(f * W, 0, W, H); g.clip();
    const lean = (rnd() - 0.5) * 26;
    for (let i = 0; i < 74; i++) {
      const k = rnd() ** 0.8, y = H - 14 - k * (H - 46), wide = (1 - k) ** 0.75 * 34 + 4, x = f * W + W / 2 + lean * k * k + Math.sin(k * 6 + f * 1.9) * 9 * k + (rnd() - 0.5) * wide * 1.5, r = (1 - k * 0.72) * (13 + rnd() * 13);
      const a = 0.2 * (1 - k * 0.55), col = k < 0.3 ? `255,${200 + rnd() * 40},${110 + rnd() * 50}` : k < 0.62 ? `255,${125 + rnd() * 45},${28 + rnd() * 24}` : `232,${58 + rnd() * 32},12`;
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.5, `rgba(${col},${a * 0.5})`); q.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = q; g.save(); g.translate(x, y); g.scale(1, 1.5); g.translate(-x, -y); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
    }
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
/** The flames of a fire: one instanced draw of billboards that turn to the camera; begin(camera), add() each, end() */
export class Flames {
  constructor(run, max) {
    this.max = max;
    const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.44, 0);
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)); // (the frame, brightness, how orange, opacity)
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), a = attribute('aTint', 'vec4');
    this.map = flameTexture();
    const px = texture(this.map, vec2(uv().x.mul(0.96).add(0.02).add(a.x).div(FRAMES), uv().y));
    m.colorNode = vec4(px.rgb.mul(a.y), px.a.mul(a.w));
    this.mesh = new THREE.InstancedMesh(geo, m, max);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 980; this.mesh.count = 0; this.mesh.name = 'Flames';
    run.group.add(run.storage(this.mesh));
    run.cleanups.push(() => this.map.dispose());
  }
  begin(camera) { this.n = 0; this.yaw = Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]); }
  add(x, y, z, w, h, frame, bright, alpha, tilt = 0) {
    if (this.n >= this.max) return;
    _q.setFromAxisAngle(UP, this.yaw);
    if (tilt) _q.multiply(_t.setFromAxisAngle(Z, tilt));
    this.mesh.setMatrixAt(this.n, _m.compose(_p.set(x, y, z), _q, _s.set(w, h, 1)));
    this.mesh.geometry.attributes.aTint.setXYZW(this.n++, frame, bright, 0, alpha);
  }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.geometry.attributes.aTint.needsUpdate = true; }
}
/** Soft round spots lying on a house's walls: the scorch (black), the glow (additive), one draw of `n` each */
export function spots(run, colour, additive, n) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  for (const [k, a] of (additive ? [[0, 1], [0.2, 0.72], [0.45, 0.32], [0.7, 0.09], [1, 0]] : [[0, 1], [0.45, 0.8], [0.75, 0.3], [1, 0]])) q.addColorStop(k, `rgba(255,255,255,${a})`);
  g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c), geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2 }), col = new THREE.Color(colour);
  m.colorNode = vec4(col.r, col.g, col.b, texture(map, uv()).a.mul(attribute('aAlpha', 'float')));
  const mesh = new THREE.InstancedMesh(geo, m, n);
  mesh.frustumCulled = false; mesh.renderOrder = additive ? 970 : 960;
  run.group.add(run.storage(mesh)); run.cleanups.push(() => map.dispose());
  return { mesh, set(i, x, y, z, quat, w, h, a) { mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), quat, _s.set(w, h, 1))); geo.attributes.aAlpha.setX(i, a); }, done() { mesh.instanceMatrix.needsUpdate = true; geo.attributes.aAlpha.needsUpdate = true; } };
}
