import * as THREE from 'three/webgpu';
import { attribute, color, float, fract, mix, smoothstep, step, texture, time, uniform, uv } from 'three/tsl';
import { surfaceHeight } from './terrain.js';
import { RING_DEPTH } from './missions-props.js';
import { QUALITY } from './quality.js';

// js/spot-markers.js
// Where something can be taken: the lifts' stations, the surf centre's rack, the sailing school's boats, the wakeboard dock, the
// jetties one gets off at. At each a zone on the ground and a square blue sign over it with a pictogram, as the signs at a
// station have (the missions' places are round discs on columns of light). The zone is as wide as the place reaches: whoever
// stands in it can press F, and it lights up green. Closed at this hour: grey, the sign struck through. On the maps the same signs.
//
// A spot: { id, icon, x, z, r (m: how far it reaches), state() → 'open' | 'closed' | null (nothing there now), name(), y? (a fixed
// height: on the water), active? (d) → boolean, far? (m) }.

const NEAR = QUALITY.mobile ? 90 : 160, MAX = QUALITY.mobile ? 3 : 6, GAP = 0.35;
export const ICONS = ['chair', 'gondola', 'tram', 'funicular', 'tow', 'surf', 'sail', 'wake', 'off', 'buoy'];
const CELL = 128, BLUE = '#0b4da2', GREY = '#59636e', WHITE = '#f6f7f4';

/** A pictogram in a square of side `s` round (0, 0) (also on the maps) */
export function drawSpotIcon(g, icon, s, closed = false) {
  const h = s / 2, k = s / 100, line = (w, ...pts) => { g.lineWidth = w * k; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.stroke(); };
  const area = (...pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.closePath(); g.fill(); };
  const dot = (x, y, r) => { g.beginPath(); g.arc(x * k, y * k, r * k, 0, Math.PI * 2); g.fill(); };
  const wave = (y) => { g.lineWidth = 6 * k; g.beginPath(); for (let i = 0; i <= 16; i++) { const x = -36 + i * 4.5; g[i ? 'lineTo' : 'moveTo'](x * k, (y + Math.sin(i * 0.785) * 4) * k); } g.stroke(); };
  g.fillStyle = WHITE; g.fillRect(-h, -h, s, s);
  g.fillStyle = closed ? GREY : BLUE; g.fillRect(-h * 0.9, -h * 0.9, s * 0.9, s * 0.9);
  g.fillStyle = g.strokeStyle = WHITE; g.lineCap = g.lineJoin = 'round';
  if (['chair', 'gondola', 'tram', 'tow'].includes(icon)) line(5, [-38, -24], [38, -36]);
  if (icon === 'chair') { line(6, [2, -30], [2, -4], [-18, 0], [-18, 24]); line(7, [-18, 24], [18, 24], [26, 36]); dot(0, 2, 8); line(11, [0, 12], [0, 20], [18, 20]); }
  else if (icon === 'gondola' || icon === 'tram') {
    const w = icon === 'tram' ? 32 : 21; line(6, [0, -30], [0, -8]); area([-w + 5, -8], [w - 5, -8], [w, 4], [w, 30], [w - 5, 36], [-w + 5, 36], [-w, 30], [-w, 4]);
    g.fillStyle = closed ? GREY : BLUE; for (const x of icon === 'tram' ? [-20, 0, 20] : [-9, 9]) area([x - 7, 0], [x + 7, 0], [x + 7, 15], [x - 7, 15]);
  } else if (icon === 'funicular') {
    line(6, [-38, 34], [38, 4]); area([-28, 4], [22, -16], [22, -34], [-28, -34]);
    g.fillStyle = closed ? GREY : BLUE; for (const x of [-20, -4, 11]) area([x - 6, -27], [x + 6, -27], [x + 6, -15], [x - 6, -12]);
  } else if (icon === 'tow') { line(5, [0, -30], [10, 14]); line(6, [-4, 16], [22, 12]); dot(-10, -10, 8); line(9, [-10, 2], [-6, 18], [-12, 32]); line(5, [-32, 38], [16, 30]); }
  else if (icon === 'surf') { area([-6, -38], [30, 6], [-2, 14]); line(5, [-6, -38], [-2, 22]); dot(-20, -14, 7); line(8, [-20, -4], [-16, 10], [-22, 22]); line(4, [-18, -2], [6, -2]); line(7, [-32, 25], [24, 25]); wave(37); }
  else if (icon === 'sail') { line(5, [0, -40], [0, 16]); area([5, -36], [32, 10], [5, 10]); area([-5, -28], [-26, 10], [-5, 10]); area([-34, 16], [34, 16], [22, 28], [-24, 28]); wave(38); }
  else if (icon === 'wake') { dot(-4, -26, 8); line(9, [-4, -15], [-14, 4], [2, 12], [-6, 24]); line(4, [-6, -10], [18, -14], [40, -30]); line(7, [-28, 20], [14, 30], [22, 26]); wave(39); }
  else if (icon === 'off') { line(9, [0, -34], [0, 8]); area([-20, 0], [20, 0], [0, 22]); line(8, [-34, 34], [34, 34]); }
  else if (icon === 'buoy') { area([-15, 18], [15, 18], [6, -22], [-6, -22]); dot(0, -29, 7); wave(28); }
  if (closed) { g.strokeStyle = '#e5484d'; line(9, [-38, 38], [38, -38]); }
}

function signTexture() {
  const c = document.createElement('canvas'); c.width = CELL * ICONS.length; c.height = CELL * 2;
  const g = c.getContext('2d');
  for (let row = 0; row < 2; row++) ICONS.forEach((icon, i) => { g.save(); g.translate((i + 0.5) * CELL, (row + 0.5) * CELL); drawSpotIcon(g, icon, CELL - 4, !!row); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** The square for one pictogram, open or closed, and its pointer */
function signGeometry(icon, closed) {
  const g = new THREE.PlaneGeometry(1, 1), a = g.attributes.uv, i = Math.max(0, ICONS.indexOf(icon));
  for (let v = 0; v < a.count; v++) a.setXY(v, (i + 0.02 + a.getX(v) * 0.96) / ICONS.length, (closed ? 0 : 0.5) + 0.01 + a.getY(v) * 0.48);
  return g;
}
const own = (key) => uniform(0).onObjectUpdate(({ object }, self) => { self.value = object.userData[key] || 0; });

const RINGS = [0, 0.3, 0.55, 0.75, 0.9, 1], SEG = 44;
/** The zone's disc of radius `r` round a place, on the ground (or level at `y`); aR: 0 in the middle … 1 at the rim, aA: round it 0 … 1 */
export function zoneGeometry(x, z, r, y = null) {
  const pos = [], aR = [], aA = [], index = [], base = y ?? surfaceHeight(x, z);
  for (const q of RINGS) for (let i = 0; i <= SEG; i++) {
    const a = (i / SEG) * Math.PI * 2, px = Math.cos(a) * q * r, pz = Math.sin(a) * q * r, h = y ?? surfaceHeight(x + px, z + pz, base + 1);
    pos.push(px, (Math.abs(h - base) > 2.5 ? base : h) - base + 0.07, pz); aR.push(q); aA.push(i / SEG); // (not up a wall, not down one)
  }
  for (let j = 0; j + 1 < RINGS.length; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, b = a + SEG + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(aR, 1)); g.setAttribute('aA', new THREE.Float32BufferAttribute(aA, 1));
  g.setIndex(index); g.computeBoundingSphere(); g.userData.base = base;
  return g;
}
function zoneMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...RING_DEPTH });
  const r = attribute('aR', 'float'), a = attribute('aA', 'float'), on = own('on'), shut = own('shut');
  const rim = smoothstep(0.9, 0.915, r).mul(smoothstep(1, 0.985, r)), dash = mix(float(1), step(0.42, fract(a.mul(20).add(time.mul(0.22)))), on);
  const wave = fract(r.sub(time.mul(0.45))).pow(4).mul(on).mul(0.3); // (inside: light running outwards)
  m.colorNode = mix(mix(color(0x3f9bff), color(0x4fe08a), on), color(0xa4adb6), shut);
  m.opacityNode = rim.mul(mix(float(0.75), float(1), on)).mul(dash).add(float(0.07).add(r.mul(r).mul(0.12)).add(on.mul(0.1)).add(wave).mul(step(r, 0.9))).mul(shut.mul(-0.45).add(1));
  return m;
}

/**
 * `spots`: the list (it may grow); `quiet()`: nothing shown now (a mission has the ground, a ride, a wing).
 * → { update(dt, camera), spots, shown }
 */
export function createSpotMarkers({ scene, controllerManager: cm, spots, quiet = () => false, mapSystem = null }) {
  const group = new THREE.Group(); group.name = 'Spot markers'; scene.add(group);
  const shown = new Map(), signs = new Map();
  let zoneMat = null, signMat = null, t = 0, look = 0;
  const signOf = (icon, closed) => { const k = icon + (closed ? '-' : ''); if (!signs.has(k)) signs.set(k, signGeometry(icon, closed)); return signs.get(k); };
  function put(s) {
    if (!zoneMat) { zoneMat = zoneMaterial(); signMat = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide, fog: false }); const c = texture(signTexture(), uv()); signMat.colorNode = c.rgb.mul(own('on').mul(0.25).add(0.92)); signMat.opacityNode = c.a; }
    const g = zoneGeometry(s.x, s.z, s.r, s.y ?? null), zone = new THREE.Mesh(g, zoneMat), sign = new THREE.Mesh(signOf(s.icon, false), signMat);
    zone.name = `Zone ${s.id}`; sign.name = `Sign ${s.id}`; zone.renderOrder = 978; sign.renderOrder = 981;
    zone.position.set(s.x, g.userData.base, s.z); group.add(zone, sign);
    const m = { s, zone, sign, on: 0, at: [s.x, s.z] }; shown.set(s.id, m); return m;
  }
  function take(id) { const m = shown.get(id); if (!m) return; m.zone.removeFromParent(); m.sign.removeFromParent(); m.zone.geometry.dispose(); shown.delete(id); }
  function update(dt, camera) {
    t += dt; look -= dt;
    const e = cm.getActiveEntity?.()?.position, c = camera.position;
    if (!e || quiet()) { if (group.visible) group.visible = false; return; }
    group.visible = true;
    // (which are near: a few times a second)
    if (look <= 0) {
      look = GAP;
      const near = [];
      for (const s of spots) { const d = Math.hypot(s.x - e.x, s.z - e.z); if (d > (s.far || NEAR) + (shown.has(s.id) ? 15 : 0)) continue; const state = s.state(); if (state) near.push({ s, d, state }); }
      near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, MAX);
      for (const [id, m] of [...shown]) if (!near.some((n) => n.s === m.s) || m.at[0] !== m.s.x || m.at[1] !== m.s.z) take(id);
      for (const n of near) { const m = shown.get(n.s.id) || put(n.s); m.state = n.state; const g = signOf(n.s.icon, n.state === 'closed'); if (m.sign.geometry !== g) m.sign.geometry = g; }
    }
    for (const m of shown.values()) {
      const { s } = m, d = Math.hypot(s.x - e.x, s.z - e.z), closed = m.state === 'closed', level = Math.abs(e.y - m.zone.position.y) < 8;
      const on = !closed && level && (s.active ? s.active(d) : d < s.r && cm.activeMode === 'person');
      m.on += ((on ? 1 : 0) - m.on) * Math.min(1, dt * 7);
      m.active = on; m.zone.userData.on = m.sign.userData.on = m.on; m.zone.userData.shut = closed ? 1 : 0;
      // (the sign over the zone: as large from afar as it can be read, up out of the way once one stands under it)
      const far = Math.hypot(c.x - s.x, c.z - s.z), size = Math.min(3.4, 0.85 + far * 0.022) * Math.min(1, 0.4 + far / 16) * (1 + 0.1 * m.on);
      m.sign.position.set(s.x, m.zone.position.y + 2.9 + size * 0.5 + Math.sin(t * 1.8) * 0.06, s.z);
      m.sign.rotation.y = Math.atan2(c.x - s.x, c.z - s.z); m.sign.scale.setScalar(size);
    }
    group.updateMatrixWorld(true); // (the scene does not do it by itself)
  }
  if (mapSystem) (mapSystem.overlays ||= []).push({
    draw(ctx, v, isMinimap) {
      if (quiet()) return;
      const r = isMinimap ? 11 : 15, wide = Math.abs(v.toX(100) - v.toX(0)); // (px to 100 m: the whole valley on the map would be all signs)
      if (!isMinimap && wide < 5) return;
      for (const s of spots) {
        if (s.hidden) continue;
        const x = v.toX(s.x), y = v.toY(s.z);
        if (Math.abs(x) > v.w * 0.5 - r || Math.abs(y) > v.h * 0.5 - r) continue;
        const state = s.state(); if (!state) continue;
        ctx.save(); ctx.translate(x, y); drawSpotIcon(ctx, s.icon, r, state === 'closed'); ctx.restore();
      }
    },
    hover(mx, my, v) {
      if (quiet() || Math.abs(v.toX(100) - v.toX(0)) < 5) return null;
      const s = spots.find((q) => !q.hidden && Math.hypot(v.toX(q.x) + v.w / 2 - mx, v.toY(q.z) + v.h / 2 - my) < 9 && q.state());
      return s ? s.name() : null;
    }
  });
  return { update, spots, shown, group };
}

/** The lifts' stations as spots: `lifts` of js/lift-rides.js; `gear()`: on skis (which go up only, and by the T-bars too);
 *  `boarding()`: { line, end } what F would take one onto now */
export function liftSpots(lifts, { gear = () => false, boarding = () => null } = {}) {
  return lifts.lines.flatMap((line) => ['valley', 'top'].filter((end) => line.stops[end] && !(line.gearOnly && end === 'top')).map((end) => {
    const stop = line.stops[end];
    return {
      id: `${line.id}-${end}`, icon: line.kind, x: stop.x, z: stop.z, r: Math.min(4.5, stop.r ?? 4.5), name: () => line.name,
      // (standing still by day is a mission's or the season's doing: no sign then)
      state: () => (end === 'top' && gear() ? null : !(line.open?.(end) ?? true) ? 'closed' : line.running() ? 'open' : null),
      active: () => { const b = boarding(); return b?.line === line && b.end === end; }
    };
  }));
}
