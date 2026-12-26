import * as THREE from 'three/webgpu';
import { groundHeight } from './terrain.js';
import { ZONE } from './wef-airspace.js';

// js/wef-airspace-view.js
// The closed airspace of the WEF as one sees it: a red striped wall round the Kongresszentrum and a red ring on the map. For the
// VIP shuttle (js/missions-shuttle.js) and for whoever flies about freely (js/wef-airspace-world.js).

const WALL = 700;
/** The wall of the closed airspace: stripes going up, both sides */
export function zoneWall() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,60,50,.16)'; g.fillRect(0, 0, 64, 128); g.fillStyle = 'rgba(255,70,55,.5)';
  for (let i = -2; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 64 + 64); g.lineTo(64, i * 64); g.lineTo(64, i * 64 + 14); g.lineTo(0, i * 64 + 78); g.fill(); }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(96, 22); map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(ZONE.r, ZONE.r, WALL, 96, 1, true), new THREE.MeshBasicNodeMaterial({ map, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.set(ZONE.x, groundHeight(ZONE.x, ZONE.z) + WALL / 2 - 60, ZONE.z); m.renderOrder = 5; m.name = 'ClosedAirspace';
  return m;
}
/** How much of it one sees `gap` m from it (< 0: inside): plain at its edge, from afar and from within only a hint, the town stays in sight */
export const wallOpacity = (gap) => (gap < 0 ? Math.max(0.12, 0.4 + gap / 300) : Math.max(0.2, 0.5 - gap / 1200));
/** The ring for js/town-map.js overlays; `when`: only while it holds */
export const zoneLayer = (when = null) => ({
  draw(ctx, v) {
    if (when && !when()) return;
    const r = Math.abs(v.toX(ZONE.x + ZONE.r) - v.toX(ZONE.x));
    ctx.beginPath(); ctx.arc(v.toX(ZONE.x), v.toY(ZONE.z), r, 0, 7); ctx.fillStyle = 'rgba(255,60,50,.18)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ff4a3c'; ctx.stroke();
  }
});
