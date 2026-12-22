import * as THREE from 'three/webgpu';
import { fract, mix, mx_noise_float, positionGeometry, smoothstep, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nightGlow } from './building-kit.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { boxes, tinted, vehicleMaterial } from './lift-track.js';

// js/jakobshornbahn.js
// The Jakobshornbahn's valley station in Davos Platz. (Its cabins: js/lift-cabins.js; Jschalp's halls: js/jschalp.js; the
// top: js/jakobshorn-berg.js.)

// --- The Jakobshornbahn's valley station ---------------------------------------------------------------------------------
// (photo) An angular, almost windowless volume clad in silver-grey vertical metal panels, its roof falling away from the
// ropes; on the rope side a huge open portal in a thick, glossy red rounded-square frame with red reveals, through
// which the machinery shows (steel framework, platforms, the big sheaves the ropes end on), lit warm at night; a light
// plinth with the glazed entrance, flags. Sized to swissBUILDINGS3D's building (hidden: its batches near the node).
excludeBuildings([{ x: -540.4, z: 458.7, r: 3 }, { x: -553.4, z: 450.4, r: 3 }, { x: -557.4, z: 458.1, r: 3 }]);

function roundedRect(path, x, y, w, h, r) {
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
  return path;
}
// Local frame: the origin at the rope node on the ground, +z along the ropes (out of the portal), +x to the left of them
export function buildValleyStation(group, node, next, gauge) {
  const yaw = Math.atan2(next.x - node.x, next.z - node.z), ropeY = node.y - node.ground;
  const station = new THREE.Group();
  station.name = 'Jakobshornbahn Talstation';
  station.position.set(node.x, node.ground, node.z);
  station.rotation.y = yaw;
  const hole = { x: -6.5, y: 2.6, w: 13, h: Math.min(13, ropeY + 1.6), r: 2.8 };
  const holePath = (inset = 0) => roundedRect(new THREE.Path(), hole.x + inset, hole.y + inset, hole.w - 2 * inset, hole.h - 2 * inset, hole.r - inset);
  const top = hole.y + hole.h + 1.6;
  const extrude = (shape, depth) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 }); g.deleteAttribute('uv'); return g; };
  // The cladding: the back block (roof falling away) and the front wall round the portal
  const back = new THREE.Shape([new THREE.Vector2(-24, 0), new THREE.Vector2(-6, 0), new THREE.Vector2(-6, top), new THREE.Vector2(-24, top - 6.5)]);
  const backGeometry = extrude(back, 18);
  backGeometry.rotateY(-Math.PI / 2);
  backGeometry.translate(9, 0, 0);
  const front = roundedRect(new THREE.Shape(), -9, 0, 18, top, 0.01);
  front.holes.push(holePath());
  const frontGeometry = extrude(front, 8.5);
  frontGeometry.translate(0, 0, -6);
  const clad = new THREE.MeshStandardNodeMaterial({ roughness: 0.38, metalness: 0.7 });
  const seam = smoothstep(0.0, 0.04, fract(positionGeometry.x.add(positionGeometry.z).div(0.6))).mul(smoothstep(0.5, 0.46, fract(positionGeometry.x.add(positionGeometry.z).div(0.6)).sub(0.5).abs()));
  clad.colorNode = mix(vec3(0.38, 0.4, 0.42), vec3(0.6, 0.62, 0.64), seam.mul(0.7).add(mx_noise_float(positionGeometry.mul(vec3(0.6, 0.05, 0.6))).mul(0.15)));
  station.add(new THREE.Mesh(mergeGeometries([backGeometry, frontGeometry], false), clad));
  // The red frame and the reveals
  const frame = roundedRect(new THREE.Shape(), hole.x - 1.5, hole.y - 1.0, hole.w + 3, hole.h + 2.0, hole.r + 1.2);
  frame.holes.push(holePath());
  const frameGeometry = extrude(frame, 1.6);
  frameGeometry.translate(0, 0, 2.2);
  const reveal = roundedRect(new THREE.Shape(), hole.x, hole.y, hole.w, hole.h, hole.r);
  reveal.holes.push(holePath(0.12));
  const revealGeometry = extrude(reveal, 8.3);
  revealGeometry.translate(0, 0, -5.8);
  const red = new THREE.MeshStandardNodeMaterial({ color: 0xc8102e, roughness: 0.18, metalness: 0.1 });
  station.add(new THREE.Mesh(mergeGeometries([frameGeometry, revealGeometry], false), red));
  // Inside: the back wall, the platform, the framework, the platforms, the sheaves on the ropes' ends
  const steel = 0x3c4045, deck = 0x6f7378, list = [
    [hole.w, hole.h, 0.2, 0, hole.y + hole.h / 2, -5.85, 0x2d2b28],
    [hole.w - 0.4, 0.3, 8, 0, hole.y - 1.1, -1.6, 0x8b8a86],
    [hole.w - 0.6, 0.15, 3.2, 0, ropeY - 5.2, -3.8, deck],
    [hole.w - 0.6, 0.15, 2.4, 0, ropeY - 0.7, -4.3, deck]
  ];
  for (const x of [-5.6, -2, 2, 5.6]) list.push([0.35, hole.h, 0.35, x, hole.y + hole.h / 2, -5.3, steel]);
  for (const y of [ropeY - 5.2, ropeY - 0.7]) list.push([hole.w - 0.4, 0.3, 0.3, 0, y + 1.0, -2.25, 0x8d9297]); // handrails
  list.push([hole.w - 0.4, 0.6, 0.6, 0, ropeY + 1.2, -3.6, steel]); // the beam the sheaves hang from
  const machinery = [boxes(list)];
  for (const x of [-gauge / 2, gauge / 2]) {
    const sheave = new THREE.CylinderGeometry(2.0, 2.0, 0.35, 28, 1, true);
    sheave.rotateZ(Math.PI / 2);
    machinery.push(tinted(sheave, 0x9da2a7, x, ropeY - 2.0, -3.4));
    const hub = new THREE.CylinderGeometry(0.4, 0.4, 0.5, 12);
    hub.rotateZ(Math.PI / 2);
    machinery.push(tinted(hub, 0x2b2d30, x, ropeY - 2.0, -3.4));
    for (let k = 0; k < 6; k++) machinery.push(boxes([[0.12, 3.9, 0.12, x, ropeY - 2.0, -3.4, 0x2b2d30, k * Math.PI / 6]]));
  }
  // The plinth with the glazed entrance on the south-west (-x) side, and two flagpoles
  machinery.push(boxes([
    [18.6, 3.0, 17.6, 0, 1.5, -15.2, 0xe6e4df],
    [0.12, 2.4, 6.0, -9.32, 1.35, -13.5, 0x22303a],
    [0.16, 0.2, 6.2, -9.36, 2.6, -13.5, 0x9a9ea2],
    [0.12, 9, 0.12, -11, 4.5, -3.5, 0xd5d8db], [0.12, 9, 0.12, -11, 4.5, -0.5, 0xd5d8db],
    [0.04, 1.2, 1.8, -11, 8.2, -2.6, 0x1f4fa8], [0.04, 1.2, 1.8, -11, 8.2, 0.4, 0xc8102e]
  ]));
  const inside = new THREE.Mesh(mergeGeometries(machinery, false), vehicleMaterial());
  station.add(inside);
  // Warm light inside at night: lamps under the beam and on the back wall
  const lamps = boxes([[hole.w - 1.4, 0.12, 0.5, 0, hole.y + hole.h - 0.4, -2.0, 0xfff1d0], [0.6, 0.3, 0.1, -4, ropeY - 3.5, -5.7, 0xfff1d0], [0.6, 0.3, 0.1, 4, ropeY - 3.5, -5.7, 0xfff1d0]]);
  const lampMaterial = new THREE.MeshStandardNodeMaterial({ color: 0xfff1d0, roughness: 0.5 });
  lampMaterial.emissiveNode = vec3(1.0, 0.72, 0.4).mul(nightGlow().mul(6));
  station.add(new THREE.Mesh(lamps, lampMaterial));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(hole.w - 0.3, hole.h - 0.3), new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }));
  glow.material.colorNode = vec3(1.0, 0.68, 0.35);
  glow.material.opacityNode = nightGlow().mul(0.18);
  glow.position.set(0, hole.y + hole.h / 2, -5.6);
  station.add(glow);
  station.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = o !== glow; });
  group.add(station);
}

