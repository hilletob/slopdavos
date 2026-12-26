import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAINTS, heliGlass, heliParts, letterColour } from './heli-shapes.js';
import { groundHeight } from './terrain.js';
import { painted } from './missions-props.js';

// js/own-heli.js
// The helicopters one owns: three of the WEF's (js/heli-shapes.js) that come with the dearest homes (js/homebase.js `heli`), each on a pad of its
// own near the door. js/gta.js stands them there and lets the player get in; flown is the game's one helicopter (js/controllers.js), which
// wears the look meanwhile (wearHeli): its own fuselage and rotors in place of the Rega's, the lamp, the cockpit and the flying as they are.

const merged = (list) => mergeGeometries(list.map(({ geometry, hex }) => { const g = painted(geometry.index ? geometry.toNonIndexed() : geometry, hex); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
const looks = new Map();
let body = null, rotor = null;

function letters({ text, spots }, hull) {
  const c = document.createElement('canvas'); c.width = 336; c.height = 80;
  const x = c.getContext('2d'); x.fillStyle = letterColour(hull); x.font = '700 72px Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 168, 43, 330);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { geometry: mergeGeometries(spots.map((q) => new THREE.PlaneGeometry(q.w, q.h).rotateY(q.yaw).translate(q.x, q.y, q.z))), material: new THREE.MeshStandardNodeMaterial({ map, transparent: true, alphaTest: 0.3, roughness: 0.6 }) };
}
/** The registration of a look of js/heli-shapes.js PAINTS */
export const regOf = (look) => PAINTS[look][1].reg;
/** One of them, at rest or to be flown: { group (its wheels or skids at y 0), blades, tail } */
export function heliModel(look) {
  if (!looks.has(look)) {
    const [kind, paint] = PAINTS[look], P = heliParts(kind, paint, { crew: false });
    looks.set(look, { hull: merged(P.body), blades: merged(P.blades), tail: merged(P.tail), glass: P.glass.length ? mergeGeometries(P.glass) : null, letters: P.reg ? letters(P.reg, paint.hull) : null, hub: P.hub, tailHub: P.tailHub });
  }
  body ??= new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide });
  rotor ??= new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  const L = looks.get(look), group = new THREE.Group(), hull = new THREE.Mesh(L.hull, body), blades = new THREE.Mesh(L.blades, rotor), tail = new THREE.Mesh(L.tail, rotor);
  group.name = `OwnHeli_${look}`;
  blades.position.set(...L.hub); tail.position.set(...L.tailHub);
  group.add(hull, blades, tail);
  if (L.glass) group.add(new THREE.Mesh(L.glass, heliGlass()));
  if (L.letters) group.add(new THREE.Mesh(L.letters.geometry, L.letters.material));
  hull.castShadow = blades.castShadow = hull.receiveShadow = true;
  return { group, blades, tail };
}
const REST = 0.25; // (m the flown helicopter's origin stands over the ground: js/gta.js restY)
/** The flown helicopter `ent` in the look of `own` ({ id, look } | null: the Rega's own) */
export function wearHeli(ent, own) {
  if ((ent.own?.id ?? null) === (own?.id ?? null)) return;
  if (ent.worn) { ent.worn.group.removeFromParent(); for (const o of ent.worn.hidden) o.visible = true; ent.worn = null; }
  ent.own = own || null;
  ent.label = own ? regOf(own.look) : 'Rega';
  if (!own) return;
  const m = heliModel(own.look), hidden = ent.tiltPivot.children.filter((o) => !o.isLight && o !== ent.landingLight?.target);
  for (const o of hidden) o.visible = false;
  m.group.position.y = -REST;
  ent.tiltPivot.add(m.group);
  ent.worn = { ...m, hidden };
}
/** Every frame it is flown or stands (js/controllers.js): the rotors, and the Rega's parts kept out of the picture; `inside`: seen from the seat */
export function turnHeli(ent, dt, running, inside) {
  const w = ent.worn;
  if (!w) return;
  if (running) { w.blades.rotation.y += dt * 24; w.tail.rotation.x += dt * 32; }
  for (const o of w.hidden) o.visible = false;
  w.group.children[0].visible = !inside;
  for (const o of w.group.children.slice(3)) o.visible = !inside;
}

/** The pad: a round of tarmac draped over the ground, its ring and its H, lamps round the edge */
export function buildPad({ x, z, heading }) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#4a4d50'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#f2f2ee'; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke();
  g.fillStyle = '#f2f2ee'; for (const [a, b, w, h] of [[84, 74, 20, 108], [152, 74, 20, 108], [84, 118, 88, 20]]) g.fillRect(a, b, w, h);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const R = 6.2, rings = 7, turns = 36, pos = [], uv = [], idx = [], cos = Math.cos(heading), sin = Math.sin(heading);
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= turns; j++) {
    const r = (R * i) / rings, a = (j / turns) * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r, X = x + u * cos + v * sin, Z = z - u * sin + v * cos;
    pos.push(X, groundHeight(X, Z) + 0.07, Z); uv.push(0.5 + u / R / 2, 0.5 + v / R / 2);
    if (i && j) { const q = i * (turns + 1) + j, p = q - turns - 1; idx.push(p - 1, p, q - 1, p, q, q - 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geometry.setIndex(idx); geometry.computeVertexNormals();
  const group = new THREE.Group(), pad = new THREE.Mesh(geometry, new THREE.MeshStandardNodeMaterial({ map, roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  pad.receiveShadow = true;
  const lamps = [];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, X = x + Math.cos(a) * (R + 0.3), Z = z + Math.sin(a) * (R + 0.3); lamps.push(new THREE.CylinderGeometry(0.09, 0.12, 0.16, 8).translate(X, groundHeight(X, Z) + 0.1, Z)); }
  group.name = 'OwnHeliPad';
  group.add(pad, new THREE.Mesh(mergeGeometries(lamps), new THREE.MeshBasicNodeMaterial({ color: 0x9fe8b4 })));
  group.userData.terrain = 'absolute';
  return group;
}
