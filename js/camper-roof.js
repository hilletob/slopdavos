import * as THREE from 'three/webgpu';
import { painted } from './missions-props.js';

// js/camper-roof.js
// The pop-up roof raised, over the closed one of the VW T3 (js/vw-t3-body.js popTop) and the Kia PV5 camper (js/kia-pv5.js):
// a shell hinged behind, open ahead, and the cloth between, its height growing evenly from the hinge to the front. So one
// number opens it: the cloth is scaled up, the shell turned about its hinge. The closed roof's rim stays below as its tray.
// Space: the van's (z ahead, y up). Made with the first night, one per kind.

/** The cloth's foot (y), its hinge and front (z), half its width; how far it opens ahead (m) */
export const ROOFS = {
  t3: { foot: 1.965, rear: -1.86, front: 0.78, half: 0.67, lift: 0.86, cloth: 0xc3a873, shell: 0xe9e7dc },
  pv5camper: { foot: 2.015, rear: -1.96, front: 0.2, half: 0.69, lift: 0.8, cloth: 0x868d92, shell: 0xeeefed, panel: true }
};

/** The cloth, 1 high ahead: pinched between its rails, a gauze window in front and one to each side */
function clothGeometry({ rear, front, half, cloth }) {
  const pos = [], col = [], c = new THREE.Color(), len = front - rear, rows = [0, 0.25, 0.5, 0.75, 1];
  const quad = (a, b, d, e, hex) => { c.set(hex); for (const p of [a, b, d, a, d, e]) { pos.push(...p); col.push(c.r, c.g, c.b); } };
  const rise = (z) => 0.02 + (0.98 * (z - rear)) / len;
  // (round the plan: along the left, across the front, back along the right; `out` 1 cm before the cloth for the windows)
  const side = (s, z, v, out = 0) => [s * (half - 0.07 * Math.sin(Math.PI * v) * rise(z) + out), rise(z) * v, z];
  const ahead = (x, v, out = 0) => [x, v, front - 0.09 * Math.sin(Math.PI * v) + out];
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const z0 = rear + (len * i) / 6, z1 = rear + (len * (i + 1)) / 6;
    quad(side(s, z0, rows[j]), side(s, z1, rows[j]), side(s, z1, rows[j + 1]), side(s, z0, rows[j + 1]), cloth);
    if (i > 2 && i < 5 && j > 0 && j < 3) quad(side(s, z0, rows[j], 0.012), side(s, z1, rows[j], 0.012), side(s, z1, rows[j + 1], 0.012), side(s, z0, rows[j + 1], 0.012), 0x23282b);
  }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const x0 = half * (-1 + i / 3), x1 = half * (-1 + (i + 1) / 3);
    quad(ahead(x0, rows[j]), ahead(x1, rows[j]), ahead(x1, rows[j + 1]), ahead(x0, rows[j + 1]), cloth);
    if (i > 0 && i < 5 && j > 0 && j < 3) quad(ahead(x0, rows[j], 0.012), ahead(x1, rows[j], 0.012), ahead(x1, rows[j + 1], 0.012), ahead(x0, rows[j + 1], 0.012), 0x23282b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** The shell, its hinge at the origin */
function shellGeometry({ rear, front, half, shell }) {
  const w = half + 0.04, l0 = -0.05, l1 = front - rear + 0.07, r = 0.16, s = new THREE.Shape();
  s.moveTo(-w + r, l0).lineTo(w - r, l0).quadraticCurveTo(w, l0, w, l0 + r).lineTo(w, l1 - r).quadraticCurveTo(w, l1, w - r, l1)
    .lineTo(-w + r, l1).quadraticCurveTo(-w, l1, -w, l1 - r).lineTo(-w, l0 + r).quadraticCurveTo(-w, l0, -w + r, l0);
  // (drawn flat, x across and y along; laid down, its depth upwards)
  return painted(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 5 }).rotateX(-Math.PI / 2).scale(1, 1, -1), shell);
}
/** Turned inside out by the mirroring: every triangle the other way round */
function flip(g) {
  for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) {
    const v = a.array[(i + 1) * a.itemSize + k];
    a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k];
    a.array[(i + 2) * a.itemSize + k] = v;
  }
  g.computeVertexNormals();
  return g;
}

/** The raised roof of `kind` (ROOFS): { root, open(k: 0 closed .. 1 up), glow(0..1: the lamp inside) } */
export function buildCamperRoof(kind) {
  const spec = ROOFS[kind], root = new THREE.Group(), lid = new THREE.Group();
  const clothMat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, emissive: 0xffa448, emissiveIntensity: 0 });
  const shellMat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.02 });
  const cloth = new THREE.Mesh(clothGeometry(spec), clothMat), shell = new THREE.Mesh(flip(shellGeometry(spec)), shellMat);
  root.name = `CamperRoof_${kind}`;
  cloth.position.y = spec.foot;
  lid.position.set(0, spec.foot + 0.03, spec.rear);
  lid.add(shell);
  if (spec.panel) lid.add(new THREE.Mesh(painted(new THREE.BoxGeometry(0.9, 0.02, 1.15).translate(0, 0.08, 1.0), 0x12161c), shellMat));
  root.add(cloth, lid);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  root.visible = false;
  return {
    root,
    open(k) {
      const h = Math.max(0.001, spec.lift * k);
      root.visible = k > 0.001;
      cloth.scale.y = h;
      lid.rotation.x = -Math.atan2(h, spec.front - spec.rear);
    },
    glow(k) { clothMat.emissiveIntensity = k; }
  };
}
