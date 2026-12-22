import * as THREE from 'three/webgpu';
import { float, fract, mix, mx_noise_float, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { DAVOS_DATA } from './davos-geodata.js';
import { excludeBuildings, carveBuildings } from './swissbuildings3d.js';
import { groundHeight, funicularEnclosedAt, getFunicularTunnels, funicularTunnelParts, TUNNEL_ROOF } from './terrain.js';
import { funicularTrack } from './funicular-track.js';
import { at, boxes, canvasTexture, decalMaterial, linesSphere, polyline, rect, shuttle, sideDecals, vehicleMaterial } from './lift-track.js';
import { LIFT_CONTROLS, buildRopeways } from './lift-lines.js';
import { QUALITY } from './quality.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { inFlatRing as inRing } from './ring.js';

// The mountain railways of Davos (js/bergbahnen-data.js, tools/fetch-bergbahnen.mjs):
//  - the funiculars — Parsennbahn (Davos Dorf – Höhenweg – Weissfluhjoch: two trains of two coupled cars below, of one
//    long car above) and Schatzalpbahn (Davos Platz – Schatzalp, two cars): rails and sleepers up the slope, each car one
//    body sheared parallel to the track (ends plumb) like the real ones, the two trains of a line tied to one rope (one
//    climbs as the other descends) and passing each other on the loop half-way, dwelling at the stations;
//  - the aerial tramways (Jakobshornbahn's two sections, the Parsennhüttenbahn, the Gipfelbahn, the Pischabahn...): two
//    track ropes over the pylons, two cabins shuttling between the stations, swaying as they start and stop;
//  - the circulating lifts — gondolas, chair lifts, T-bars and drag lifts: the loop of rope over the pylons, the
//    vehicles going up on one side and down on the other.
// The funiculars are built here, with the plan of the lifts' ends and what the houses make room for; the ropeways, their
// ropes and what moves on them, in js/lift-lines.js, from the chairs, cabins, pylons and stations of js/lift-chairs.js,
// js/lift-cabins.js, js/lift-pylons.js, js/lift-stations.js, js/lift-terminals.js and js/lift-houses.js.
// Everything is in absolute heights (userData.terrain = 'absolute'); the vehicles move in update(dt).

const SAG = { cable_car: 0.035, gondola: 0.022, mixed_lift: 0.022, chair_lift: 0.02, 't-bar': 0.012, drag_lift: 0.012, platter: 0.012 };
const GAUGE = { cable_car: 10, gondola: 5.6, mixed_lift: 5.6, chair_lift: 5, 't-bar': 2.6, drag_lift: 2.6, platter: 2.6 }; // rope spacing

// --- Small helpers ----------------------------------------------------------------------------------------------------------
// A box tilted up the slope by `t` (about x), offset `d` across the slope (perpendicular) and `s` along it
const slopedBox = (w, h, l, x, d, s, colour, t) => [w, h, l, x, d * Math.cos(t) + s * Math.sin(t), -d * Math.sin(t) + s * Math.cos(t), colour, -t];

// --- Funiculars -------------------------------------------------------------------------------------------------------------
// The passing loop: half-way up, the two cars swing apart (±1.7 m from the centre line over ~60 m)
const loopOffset = (s, len) => {
  const d = Math.abs(s - len / 2), ease = (u) => u * u * (3 - 2 * u);
  return d > 95 ? 0 : d < 35 ? 1.7 : 1.7 * ease(1 - (d - 35) / 60);
};
// The track (js/funicular-track.js): the plan eased and a smooth grade line instead of the survey's bumps; `tunnel` on
// the stretches enclosed between portals (js/terrain.js funicularTunnelParts: bores and cut-and-cover galleries, drawn by
// js/tunnels.js), where no bed, rails or railing are laid
function carPath(f, side) {
  const raw = funicularTrack(f)[0];
  const line = polyline(raw);
  // Offset sideways through the loop (the OSM tracks rarely separate it)
  const pts = raw.map((p, i) => {
    const q = at(line, line.cum[i]), h = Math.hypot(q.dx, q.dz) || 1, o = loopOffset(line.cum[i], line.len) * side;
    return { x: p.x - (q.dz / h) * o, y: p.y, z: p.z + (q.dx / h) * o, tunnel: funicularEnclosedAt(p.x, p.z), bridge: p.bridge };
  });
  const out = polyline(pts);
  // The enclosed stretches [from, to] along the path (a mission's camera rides through them: js/missions-parsenn.js)
  out.bores = [];
  for (let i = 0; i < pts.length; i++) {
    if (!pts[i].tunnel || (i > 0 && pts[i - 1].tunnel)) continue;
    let e = i;
    while (e + 1 < pts.length && pts[e + 1].tunnel) e++;
    out.bores.push([out.cum[i], out.cum[e]]);
  }
  return out;
}

// Under the bed where it runs above the ground: on a bridge (OSM bridge=yes) a deck girder with piers every ~14 m, else
// an embankment falling away to the ground at 1:1.2. Vertex colours, one geometry for all the lines.
function substructure(line, halfWidth, out) {
  const DECK = 0.9, tmp = {};
  const side = (q, d, o) => ({ x: q.x - (d.dz / d.h) * o, z: q.z + (d.dx / d.h) * o });
  const push = (colour, ...P) => { for (const p of P) out.pos.push(p[0], p[1], p[2]); for (let i = 0; i < P.length; i++) out.col.push(...colour); };
  const GRAVEL = [0.42, 0.4, 0.37], CONCRETE = [0.62, 0.61, 0.58];
  let nextPier = 0;
  for (let i = 1; i < line.pts.length; i++) {
    const a = line.pts[i - 1], b = line.pts[i];
    if (a.tunnel || b.tunnel) continue;
    const d = at(line, (line.cum[i - 1] + line.cum[i]) / 2, tmp); d.h = Math.hypot(d.dx, d.dz) || 1;
    const bridge = a.bridge && b.bridge;
    for (const sgn of [-1, 1]) {
      const o = sgn * halfWidth;
      const ea = side(a, d, o), eb = side(b, d, o);
      const ga = groundHeight(ea.x, ea.z), gb = groundHeight(eb.x, eb.z);
      const ha = a.y - ga, hb = b.y - gb;
      if (ha < 0.2 && hb < 0.2) continue;
      if (bridge && Math.min(ha, hb) > DECK + 0.3) {
        // the girder's side face
        push(CONCRETE, [ea.x, a.y + 0.05, ea.z], [eb.x, b.y + 0.05, eb.z], [eb.x, b.y - DECK, eb.z], [ea.x, a.y + 0.05, ea.z], [eb.x, b.y - DECK, eb.z], [ea.x, a.y - DECK, ea.z]);
        continue;
      }
      // the embankment's flank: from the bed's edge out and down to the ground
      const fa = side(a, d, o + sgn * Math.max(0, ha) * 1.2), fb = side(b, d, o + sgn * Math.max(0, hb) * 1.2);
      const ya = groundHeight(fa.x, fa.z) - 0.25, yb = groundHeight(fb.x, fb.z) - 0.25;
      push(GRAVEL, [ea.x, a.y + 0.05, ea.z], [eb.x, b.y + 0.05, eb.z], [fb.x, yb, fb.z], [ea.x, a.y + 0.05, ea.z], [fb.x, yb, fb.z], [fa.x, ya, fa.z]);
    }
    if (bridge) {
      // the girder's underside, and a pier where the deck stands high enough
      const ea = side(a, d, -halfWidth), eb = side(b, d, -halfWidth), fa = side(a, d, halfWidth), fb = side(b, d, halfWidth);
      const g = groundHeight((a.x + b.x) / 2, (a.z + b.z) / 2);
      if ((a.y + b.y) / 2 - g > DECK + 0.3) push(CONCRETE, [ea.x, a.y - DECK, ea.z], [eb.x, b.y - DECK, eb.z], [fb.x, b.y - DECK, fb.z], [ea.x, a.y - DECK, ea.z], [fb.x, b.y - DECK, fb.z], [fa.x, a.y - DECK, fa.z]);
      if (line.cum[i] >= nextPier) {
        nextPier = line.cum[i] + 14;
        const top = b.y - DECK, foot = groundHeight(b.x, b.z) - 0.5;
        if (top - foot > 1.2) {
          const ux = d.dx / d.h, uz = d.dz / d.h, w = halfWidth * 0.8, t = 0.6;
          const c = (s, l, y) => [b.x - uz * s + ux * l, y, b.z + ux * s + uz * l];
          const quad = (p, q, r, v) => push(CONCRETE, p, q, r, p, r, v);
          quad(c(-w, -t, top), c(w, -t, top), c(w, -t, foot), c(-w, -t, foot));
          quad(c(w, t, top), c(-w, t, top), c(-w, t, foot), c(w, t, foot));
          quad(c(-w, t, top), c(-w, -t, top), c(-w, -t, foot), c(-w, t, foot));
          quad(c(w, -t, top), c(w, t, top), c(w, t, foot), c(w, -t, foot));
        }
      }
    } else nextPier = 0;
  }
}

// The bed: a concrete track slab with sleepers every 0.8 m, and the rails; strips along the path (uv.x across, uv.y
// along), left out in the tunnels
function trackStrip(line, width, lift) {
  const positions = [], uvs = [], tmp = {};
  for (let i = 1; i < line.pts.length; i++) {
    const a = line.pts[i - 1], b = line.pts[i];
    if (a.tunnel && b.tunnel) continue;
    const d = at(line, (line.cum[i - 1] + line.cum[i]) / 2, tmp), h = Math.hypot(d.dx, d.dz) || 1;
    const nx = -d.dz / h, nz = d.dx / h;
    const p = (q, side) => [q.x + nx * side * width / 2, q.y + lift, q.z + nz * side * width / 2];
    const t = (s, side) => [(side + 1) / 2, s];
    positions.push(...p(a, -1), ...p(b, 1), ...p(b, -1), ...p(a, -1), ...p(a, 1), ...p(b, 1)); // counter-clockwise from above
    uvs.push(...t(line.cum[i - 1], -1), ...t(line.cum[i], 1), ...t(line.cum[i], -1), ...t(line.cum[i - 1], -1), ...t(line.cum[i - 1], 1), ...t(line.cum[i], 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}
function bedMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  m.name = 'Funicular concrete track bed';
  const grit = QUALITY.simpleMaterials ? float(0.5) : mx_noise_float(positionWorld.mul(7)).mul(0.5).add(0.5);
  const phase = fract(uv().y.div(0.8));
  const sleeper = smoothstep(0.0, 0.04, phase).mul(smoothstep(0.42, 0.38, phase)).mul(smoothstep(0.92, 0.86, uv().x.sub(0.5).abs().mul(2)));
  m.colorNode = mix(mix(vec3(0.12, 0.115, 0.11), vec3(0.2, 0.19, 0.18), grit), vec3(0.32, 0.31, 0.3), sleeper);
  return m;
}
// The Schatzalpbahn's steel track: dark steel sleepers on a trestle (no concrete slab), and the galvanised grating walkway
function steelBedMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0.6 });
  m.name = 'Funicular steel sleepers';
  const phase = fract(uv().y.div(1.0));
  const sleeper = smoothstep(0.0, 0.05, phase).mul(smoothstep(0.3, 0.25, phase));
  m.colorNode = mix(vec3(0.05, 0.05, 0.05), vec3(0.16, 0.16, 0.17), sleeper);
  m.opacityNode = sleeper.max(smoothstep(0.42, 0.5, uv().x.sub(0.5).abs()));
  m.alphaTest = 0.5;
  return m;
}
function gratingMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.45, metalness: 0.8, side: THREE.DoubleSide });
  m.name = 'Funicular walkway grate';
  const gx = fract(uv().x.mul(12)), gy = fract(uv().y.div(0.06));
  const bar = step(0.75, gx).max(step(0.7, gy));
  m.colorNode = vec3(0.55, 0.57, 0.6);
  m.opacityNode = bar.max(smoothstep(0.46, 0.5, uv().x.sub(0.5).abs()));
  m.alphaTest = 0.5;
  return m;
}

// The Parsennbahn's cars (Garaventa / Gangloff): one continuous body per car, a parallelogram up the slope like every
// funicular car — the floor stepped inside, but outside the roof and the sills run parallel to the track and the ends
// stand plumb. Parsenn red with a white roof and a white band over the long window strip (thin red pillars between
// the compartments, a dark door to each), a dark-grey underframe with the running gear. A driving end has the big
// windscreen in its black frame and the headlights; a coupled end (the lower section's two-car trains) the grey
// gangway bellows and the coupler. Built level (z along the car, +z uphill, origin on the rails at its centre): the
// instance matrix shears it to the track's local grade (see buildFuniculars). `cabs` = [the -z end, the +z end].
const PARSENN_RED = 0xd3202a;
const parsennWidth = (gauge) => (gauge >= 1.1 ? 2.7 : 2.45);
function parsennCarGeometry(length, gauge, cabs, glassRoof) {
  const w = parsennWidth(gauge), L = length, list = [];
  const glass = 0x1b242c, frame = 0x17181a, white = 0xeeefef, dark = 0x2a2c30, grey = 0x5d6166;
  // The body, the white band and the roof, the underframe and its skirts
  list.push([w, 2.7, L, 0, 1.9, 0, PARSENN_RED]);
  list.push([w + 0.04, 0.2, L - 0.1, 0, 3.0, 0, white]);
  list.push([w - 0.08, 0.16, L - 0.06, 0, 3.33, 0, white]);
  list.push([w - 0.5, 0.22, L - 1.2, 0, 3.5, 0, 0xd6d8da]); // the roof equipment cover
  if (glassRoof) list.push([w - 0.7, 0.04, L - 2.4, 0, 3.62, 0, glass]);
  list.push([w - 0.3, 0.36, L - 0.3, 0, 0.42, 0, dark]);
  list.push([w - 0.05, 0.08, L, 0, 0.6, 0, 0x8f1219]); // the sill line
  for (const e of [-1, 1]) list.push([2.0, 0.42, 2.4, 0, 0.13, e * (L / 2 - 2.2), 0x1b1c1e]); // the running gear
  // The compartments (~2.6 m): a door (dark, glazed above) and a window each, on both sides
  const usable = L - 1.6, n = Math.max(2, Math.round(usable / 2.6)), seg = usable / n;
  for (let i = 0; i < n; i++) {
    const z0 = -usable / 2 + seg * i;
    const dz = z0 + 0.12 + 0.45, wz0 = z0 + 1.08, wz1 = z0 + seg - 0.1;
    list.push([w + 0.03, 2.35, 0.9, 0, 1.78, dz, dark]);
    list.push([w + 0.04, 1.15, 0.7, 0, 2.2, dz, glass]);
    list.push([w + 0.02, 1.36, wz1 - wz0 + 0.08, 0, 2.18, (wz0 + wz1) / 2, frame]);
    list.push([w + 0.035, 1.24, wz1 - wz0, 0, 2.18, (wz0 + wz1) / 2, glass]);
  }
  for (const [k, e] of [[0, -1], [1, 1]]) {
    const z = e * L / 2;
    if (cabs[k]) {
      // The driving end: the windscreen raked a little in its black frame, the chin, the headlights, the wiper
      list.push([w - 0.1, 1.75, 0.1, 0, 2.25, z + e * 0.03, frame, -e * 0.12]);
      list.push([w - 0.36, 1.5, 0.12, 0, 2.28, z + e * 0.06, glass, -e * 0.12]);
      list.push([w - 0.16, 0.85, 0.24, 0, 0.98, z + e * 0.1, PARSENN_RED]);
      list.push([w - 0.6, 0.12, 0.26, 0, 1.25, z + e * 0.1, white]);
      for (const x of [-0.85, 0.85]) list.push([0.3, 0.14, 0.08, x, 0.95, z + e * 0.24, 0xfff4d8]);
      list.push([0.9, 0.05, 0.05, -0.3, 1.62, z + e * 0.13, frame, 0, 0.5]);
      // The side window beside the driver
      list.push([w + 0.02, 1.36, 0.6, 0, 2.18, z - e * 0.45, frame]);
      list.push([w + 0.035, 1.24, 0.5, 0, 2.18, z - e * 0.45, glass]);
    } else {
      // The coupled end: the end door, the gangway bellows and the coupler
      list.push([0.9, 2.1, 0.06, 0, 1.75, z + e * 0.02, dark]);
      list.push([1.7, 2.5, 0.3, 0, 1.85, z + e * 0.15, grey]);
      list.push([0.25, 0.22, 0.4, 0, 0.62, z + e * 0.2, 0x111111]);
    }
  }
  return boxes(list);
}
// Its lettering: the yellow-dot "PARSENN" mark mid-side under the windows, "PARSENN" upright beside the driving ends'
// side window, the train's number high near the ends (drawn, not the original marks)
function parsennDecals(length, gauge, cabs, number, atlas) {
  const L = length, half = parsennWidth(gauge) / 2 + 0.045, parts = [];
  const usable = L - 1.6, n = Math.max(2, Math.round(usable / 2.6)), seg = usable / n, i = Math.floor((n - 1) / 2);
  const zl = -usable / 2 + seg * i + (1.08 + seg - 0.1) / 2, wl = Math.min(1.5, seg - 1.2);
  parts.push(sideDecals(half, zl - wl / 2, zl + wl / 2, 1.05, 1.05 + wl / 5.5, atlas.logo));
  for (const [k, e] of [[0, -1], [1, 1]]) {
    if (!cabs[k]) continue;
    const z = e * L / 2 - e * 0.45;
    parts.push(sideDecals(half, z - 0.22, z + 0.22, 0.75, 1.45, atlas.vertical));
    const zn = e * L / 2 - e * 0.9;
    parts.push(sideDecals(half, zn - 0.2, zn + 0.2, 2.9, 3.1, atlas.numbers[number]));
  }
  return mergeGeometries(parts, false);
}
function parsennAtlas() {
  const W = 1024, H = 512;
  const map = canvasTexture(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    // "PARSENN" upright (reading from the bottom), dark grey
    g.save(); g.translate(128, 256); g.rotate(-Math.PI / 2);
    g.fillStyle = '#3a3d42'; g.font = '700 120px "DIN Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('PARSENN', 0, 0); g.restore();
    // The mark: a yellow dot and the name
    g.fillStyle = '#f2c200'; g.beginPath(); g.arc(320, 64, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.font = '700 70px "DIN Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('PARSENN', 380, 66);
    // The numbers
    g.fillStyle = '#8a8d92'; g.font = '700 110px "DIN Condensed", "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center';
    g.fillText('1', 320, 192); g.fillText('2', 448, 192);
  });
  return { map, vertical: rect(16, 0, 224, 512, W, H), logo: rect(260, 0, 700, 128, W, H), numbers: { 1: rect(256, 128, 128, 128, W, H), 2: rect(384, 128, 128, 128, W, H) } };
}

// The Schatzalpbahn's car (photo): a short car, a parallelogram up the slope; Schatzalp yellow below with a jagged
// mountain-crest edge into the blue upper body, large windows in thin blue frames along the whole side, a blue roof with
// a light-grey box at the upper end, the dark underframe; lettering "DAVOS SCHATZALP" with the "S" disc twice, and the
// car's name on the blue frieze over the windows.
const SCHATZALP_BLUE = 0x1d4fa3, SCHATZALP_YELLOW = 0xf4d10a;
// (built level; the instance matrix shears it up the slope: the ends stay plumb, the profile a parallelogram)
function schatzalpCarGeometry(length) {
  const t = 0, w = 2.4, glass = 0x1d2a33, list = [];
  list.push(slopedBox(w, 1.25, length, 0, 0.98, 0, SCHATZALP_YELLOW, t));
  list.push(slopedBox(w, 1.7, length, 0, 2.45, 0, SCHATZALP_BLUE, t));
  const k = 6, seg = length / k;
  for (let i = 0; i < k; i++) list.push(slopedBox(w + 0.03, 1.15, seg - 0.22, 0, 2.2, -length / 2 + seg * (i + 0.5), glass, t));
  for (const e of [-1, 1]) list.push(slopedBox(w - 0.25, 1.15, 0.08, 0, 2.2, e * (length / 2 + 0.02), glass, t));
  list.push(slopedBox(w - 0.1, 0.12, length - 0.1, 0, 3.36, 0, 0x163f85, t));
  list.push(slopedBox(1.6, 0.4, 2.4, 0, 3.6, length / 2 - 1.5, 0xc9ccd0, t));
  list.push(slopedBox(2.0, 0.35, length - 0.6, 0, 0.2, 0, 0x26282b, t));
  for (const e of [-1, 1]) list.push(slopedBox(2.1, 0.45, 1.6, 0, 0.05, e * (length / 2 - 1.6), 0x1b1c1e, t));
  return boxes(list);
}
function schatzalpDecals(length, name, atlas) {
  const half = 2.4 / 2 + 0.045;
  return mergeGeometries([
    sideDecals(half, -length / 2 + 0.05, length / 2 - 0.05, 0.36, 1.62, atlas.band),
    sideDecals(half, -length / 2 + 0.3, length / 2 - 0.3, 2.9, 3.28, atlas.names[name])
  ], false);
}
function schatzalpAtlas(names) {
  const W = 2048, H = 512;
  const map = canvasTexture(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    // The band (0..256): yellow with the blue crest above a zigzag of peaks, "DAVOS SCHATZALP" and the "S" disc twice
    g.fillStyle = '#1d4fa3'; g.fillRect(0, 0, W, 256);
    g.fillStyle = '#f4d10a'; g.beginPath(); g.moveTo(0, 256); g.lineTo(0, 70);
    const peaks = 22;
    for (let i = 0; i < peaks; i++) {
      const x0 = (i / peaks) * W, x1 = ((i + 0.5) / peaks) * W, x2 = ((i + 1) / peaks) * W;
      g.lineTo(x0, 70 + ((i * 37) % 3) * 6); g.lineTo(x1, 26 + ((i * 53) % 4) * 9); g.lineTo(x2, 70 + ((i * 29) % 3) * 6);
    }
    g.lineTo(W, 256); g.closePath(); g.fill();
    for (const cx of [210, W - 210]) {
      g.fillStyle = '#1d4fa3'; g.beginPath(); g.arc(cx, 158, 86, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.font = '800 150px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('S', cx, 166);
    }
    g.fillStyle = '#1d4fa3'; g.textBaseline = 'middle';
    g.font = '600 46px Arial, sans-serif'; g.textAlign = 'right'; g.fillText('DAVOS', 610, 196);
    g.font = '900 150px "Arial Black", Impact, sans-serif'; g.textAlign = 'left'; g.fillText('SCHATZALP', 630, 170);
    // The names on the blue frieze (256..512, one row each)
    names.forEach((n, i) => {
      const y = 256 + i * 128;
      g.fillStyle = '#1d4fa3'; g.fillRect(0, y, W, 128);
      g.fillStyle = '#ffffff'; g.font = '700 80px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`«${n}»`, W / 2, y + 66);
    });
  });
  return { map, band: rect(0, 0, W, 256, W, H), names: Object.fromEntries(names.map((n, i) => [n, rect(0, 256 + i * 128, W, 128, W, H)])) };
}
// The cars' names: «Zauberberg» is on the photo; the other car's name could not be found (it carries the same here)
const SCHATZALP_NAMES = ['ZAUBERBERG'];

// Where a line runs into a station building (an OSM footprint over the track near the path's end, outside the tunnels:
// the Höhenweg's for both sections, the Schatzalp's): a hall through the building. Its box is carved out of the
// swissBUILDINGS3D tiles (js/swissbuildings3d.js carveBuildings) and lined: the walls (2.7 m left of the track, 5.4 m right,
// over the platform), the ceiling parallel to the track, the floor, the platform, a wall behind the track's end, and at
// the open end a concrete portal frame. The hall reaches HALL.out samples (~6 m) out of the footprint (swissBUILDINGS3D's
// facade may stand off it) and HALL.beyond m past the track's end.
const HALL = { left: 2.7, right: 5.4, height: 6.2, out: 3, beyond: 6 };
function stationHalls() {
  const halls = [];
  for (const f of BERGBAHNEN.funiculars || []) {
    const p = funicularTrack(f)[0], n = p.length, cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z));
    const near = (DAVOS_DATA.buildings || []).filter((b) => b.ring && [p[0], p[n - 1]].some((e) => Math.hypot(b.ring[0] - e.x, b.ring[1] - e.z) < 250));
    const inside = p.map((q, i) => (cum[i] < 80 || cum[n - 1] - cum[i] < 80) && !funicularEnclosedAt(q.x, q.z) && near.some((b) => inRing(b.ring, q.x, q.z)));
    for (let a = 0; a < n; a++) {
      if (!inside[a] || (a > 0 && inside[a - 1])) continue;
      let b = a;
      while (b + 1 < n && inside[b + 1]) b++;
      const i0 = a === 0 ? 0 : Math.max(0, a - HALL.out), i1 = b === n - 1 ? n - 1 : Math.min(n - 1, b + HALL.out);
      const pts = p.slice(i0, i1 + 1).map((q) => ({ x: q.x, y: q.y, z: q.z }));
      // past the track's end(s): on in its direction and grade
      const extend = (A, B, list, push) => {
        const h = Math.hypot(B.x - A.x, B.z - A.z) || 1, g = (B.y - A.y) / h;
        for (let d = 2; d <= HALL.beyond; d += 2) push.call(list, { x: B.x + (B.x - A.x) / h * d, y: B.y + g * d, z: B.z + (B.z - A.z) / h * d });
      };
      if (b === n - 1) extend(pts[pts.length - 2], pts[pts.length - 1], pts, pts.push);
      if (a === 0) { const pre = []; extend(pts[1], pts[0], pre, pre.push); pts.unshift(...pre.reverse()); }
      halls.push({ line: f.id, pts, open0: a !== 0, open1: b !== n - 1 });
    }
  }
  return halls;
}
const hallDir = (pts, i) => { const A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i + 1)], h = Math.hypot(B.x - A.x, B.z - A.z) || 1; return { dx: (B.x - A.x) / h, dz: (B.z - A.z) / h }; };
const STATION_HALLS = stationHalls();
// The stations underground (Davos Dorf, the Weissfluhjoch: js/missions-parsenn.js lines their halls) are carved too, the
// last 45 m and 8 m past the track's end: a station building's floor stands over them and would poke into the hall
function undergroundEnds() {
  const out = [];
  for (const f of BERGBAHNEN.funiculars || []) {
    const p = funicularTrack(f)[0];
    for (const list of [p, [...p].reverse()]) {
      if (!funicularEnclosedAt(list[0].x, list[0].z)) continue;
      const pts = [];
      let L = 0;
      for (let i = 0; i < list.length && L < 45; i++) { if (i) L += Math.hypot(list[i].x - list[i - 1].x, list[i].z - list[i - 1].z); pts.push(list[i]); }
      const A = list[1], B = list[0], h = Math.hypot(B.x - A.x, B.z - A.z) || 1, g = (B.y - A.y) / h;
      for (let d = 2; d <= 8; d += 2) pts.unshift({ x: B.x + (B.x - A.x) / h * d, y: B.y + g * d, z: B.z + (B.z - A.z) / h * d });
      // (in the uphill order, so that `right` stays the platform's side)
      out.push({ pts: list === p ? pts : pts.reverse(), height: 7.5 }); // (over the mission's hall and its lamps)
    }
  }
  return out;
}
// The bores' last metres at the portals (js/tunnels.js): a house standing on a portal (the Parsennbahn's at the
// Palüdastrasse, js/terrain.js FUNICULAR_HOUSE_PORTALS) would close the opening; its walls and floors are cut away round
// the bore, the gallery's concrete box and the portal's face (js/tunnels.js) take their place
function portalEnds() {
  const out = [];
  for (const t of getFunicularTunnels()) {
    const parts = funicularTunnelParts(t);
    if (!parts) continue;
    for (const [m, dir] of [...(t.stationStart ? [] : [[parts.from, 1]]), ...(t.stationEnd ? [] : [[parts.to, -1]])]) {
      const pts = [];
      for (let d = -1; d <= 16; d += 1.5) pts.push(t.at(m + dir * d));
      out.push({ pts: dir < 0 ? pts.reverse() : pts, height: TUNNEL_ROOF.rail + 0.3, half: t.width / 2 + 0.4 });
    }
  }
  return out;
}
// (carved now, before the first tile is baked)
carveBuildings(portalEnds().flatMap(({ pts, height, half }) => pts.slice(1).map((B, k) => {
  const A = pts[k], L = Math.hypot(B.x - A.x, B.z - A.z) || 1;
  return { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, ux: (B.x - A.x) / L, uz: (B.z - A.z) / L, hl: L / 2 + 0.05, hw: half, y0: Math.min(A.y, B.y) - 1, y1: Math.max(A.y, B.y) + height };
})));
carveBuildings([...STATION_HALLS, ...undergroundEnds()].flatMap(({ pts, height = HALL.height }) => pts.slice(1).map((B, k) => {
  const A = pts[k], L = Math.hypot(B.x - A.x, B.z - A.z) || 1, ux = (B.x - A.x) / L, uz = (B.z - A.z) / L, o = (HALL.right - HALL.left) / 2;
  return { x: (A.x + B.x) / 2 - uz * o, z: (A.z + B.z) / 2 + ux * o, ux, uz, hl: L / 2 + 0.05, hw: (HALL.left + HALL.right) / 2 + 0.05, y0: Math.min(A.y, B.y) - 1, y1: Math.max(A.y, B.y) + height + 0.05 };
})));
function hallGeometry({ pts, open0, open1 }) {
  const pos = [], col = [];
  const WALL = [0.5, 0.49, 0.47], CEIL = [0.42, 0.42, 0.41], FLOOR = [0.33, 0.32, 0.31], PLAT = [0.6, 0.59, 0.56], EDGE = [0.85, 0.66, 0.05], FRAME = [0.66, 0.65, 0.62];
  const P = (i, side, up) => { const q = pts[i], d = hallDir(pts, i); return [q.x - d.dz * side, q.y + up, q.z + d.dx * side]; };
  const quad = (c, a, b, d, e) => { pos.push(...a, ...b, ...d, ...a, ...d, ...e); for (let k = 0; k < 6; k++) col.push(...c); };
  const L = -HALL.left, R = HALL.right, H = HALL.height;
  for (let i = 1; i < pts.length; i++) {
    const a = i - 1, b = i;
    quad(WALL, P(a, L, -0.3), P(b, L, -0.3), P(b, L, H), P(a, L, H));
    quad(WALL, P(a, R, -0.3), P(b, R, -0.3), P(b, R, H), P(a, R, H));
    quad(CEIL, P(a, L, H), P(b, L, H), P(b, R, H), P(a, R, H));
    quad(FLOOR, P(a, L, -0.02), P(a, R, -0.02), P(b, R, -0.02), P(b, L, -0.02));
    // the platform: its edge, its top with the yellow line
    quad(PLAT, P(a, 2.15, -0.02), P(b, 2.15, -0.02), P(b, 2.15, 0.9), P(a, 2.15, 0.9));
    quad(EDGE, P(a, 2.15, 0.9), P(b, 2.15, 0.9), P(b, 2.45, 0.9), P(a, 2.45, 0.9));
    quad(PLAT, P(a, 2.45, 0.9), P(b, 2.45, 0.9), P(b, R, 0.9), P(a, R, 0.9));
  }
  const n = pts.length - 1;
  for (const [i, open] of [[0, open0], [n, open1]]) {
    if (!open) { quad(WALL, P(i, L, -0.3), P(i, R, -0.3), P(i, R, H), P(i, L, H)); continue; }
    // the portal frame: posts beside the walls, the lintel over the opening (plumb, 0.8 m deep, out from the hall's end)
    const d = hallDir(pts, i), sgn = i === 0 ? -1 : 1, q = pts[i];
    const at = (side, up, along) => [q.x - d.dz * side + d.dx * along * sgn, q.y + up, q.z + d.dx * side + d.dz * along * sgn];
    const box = (s0, s1, u0, u1, l0, l1) => {
      const c = (s, u, l) => at(s, u, l);
      quad(FRAME, c(s0, u0, l1), c(s1, u0, l1), c(s1, u1, l1), c(s0, u1, l1));
      quad(FRAME, c(s0, u0, l0), c(s0, u1, l0), c(s1, u1, l0), c(s1, u0, l0));
      quad(FRAME, c(s0, u0, l0), c(s0, u0, l1), c(s0, u1, l1), c(s0, u1, l0));
      quad(FRAME, c(s1, u0, l0), c(s1, u1, l0), c(s1, u1, l1), c(s1, u0, l1));
      quad(FRAME, c(s0, u1, l0), c(s0, u1, l1), c(s1, u1, l1), c(s1, u1, l0));
      quad(FRAME, c(s0, u0, l0), c(s1, u0, l0), c(s1, u0, l1), c(s0, u0, l1));
    };
    box(L - 0.7, L, -1.5, H + 1.2, -0.4, 0.6);
    box(R, R + 0.7, -1.5, H + 1.2, -0.4, 0.6);
    box(L - 0.7, R + 0.7, H, H + 1.2, -0.4, 0.6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Safety railing along the track (posts every 2.5 m and a handrail), left out in the tunnels
function railing(line, offset, posts, rails) {
  const tmp = {};
  for (let s = 0; s < line.len; s += 2.5) {
    const q = at(line, s, tmp), h = Math.hypot(q.dx, q.dz) || 1;
    const i = line.cum.findIndex((c) => c >= s);
    if (line.pts[Math.max(0, i)]?.tunnel) continue;
    const x = q.x - (q.dz / h) * offset, z = q.z + (q.dx / h) * offset;
    posts.push({ x, y: q.y, z });
  }
  for (let k = 1; k < posts.length; k++) {
    const a = posts[k - 1], b = posts[k];
    if (Math.hypot(a.x - b.x, a.z - b.z) > 3.5) continue;
    rails.push(a.x, a.y + 1.05, a.z, b.x, b.y + 1.05, b.z);
  }
}

/** The funicular lines a mission can drive, by their id in js/bergbahnen-data.js (filled by buildBergbahnen) */
export const FUNICULAR_CONTROLS = new Map();

function buildFuniculars(group) {
  const lines = [];
  const bed = bedMaterial(), steelBed = steelBedMaterial(), grating = gratingMaterial();
  const steel = new THREE.MeshStandardNodeMaterial({ color: 0xa8acb0, roughness: 0.3, metalness: 0.85 });
  const posts = [], handrails = [], under = { pos: [], col: [] };
  const trackParts = new Map(); // material -> geometries
  const parsennMap = parsennAtlas(), schatzalpMap = schatzalpAtlas(SCHATZALP_NAMES);
  const parsennDecalMaterial = decalMaterial(parsennMap.map), schatzalpDecalMaterial = decalMaterial(schatzalpMap.map);
  for (const f of BERGBAHNEN.funiculars) {
    const parsenn = /Parsenn/.test(f.name), schatz = /Schatzalp/.test(f.name);
    // The trains (js/bergbahnen-data.js): Parsenn's lower section two coupled cars, its upper section one long car,
    // the Schatzalpbahn one car; `gap` between coupled cars (the bellows)
    const cars = f.cars || 1, carLength = f.carLength, gap = 0.5, trainLength = cars * carLength + (cars - 1) * gap;
    const paths = [carPath(f, 1), carPath(f, -1)];
    // Track: the bed and the two rails, along both cars' paths (they coincide outside the loop)
    const beds = [], rails = [], walks = [];
    for (const p of paths) {
      beds.push(trackStrip(p, f.gauge + (schatz ? 0.5 : 1.1), schatz ? 0.12 : 0.06));
      for (const o of [-f.gauge / 2, f.gauge / 2]) {
        const off = polyline(p.pts.map((q, i) => { const d = at(p, p.cum[i]), h = Math.hypot(d.dx, d.dz) || 1; return { x: q.x - (d.dz / h) * o, y: q.y, z: q.z + (d.dx / h) * o, tunnel: q.tunnel }; }));
        rails.push(trackStrip(off, 0.07, 0.2));
      }
      substructure(p, (f.gauge + (schatz ? 0.5 : 1.1)) / 2, under);
    }
    // The walkway (Schatzalp: steel grating) and the railing, on the outside of the uphill-right track
    const outer = polyline(paths[0].pts.map((q, i) => { const d = at(paths[0], paths[0].cum[i]), h = Math.hypot(d.dx, d.dz) || 1, o = f.gauge / 2 + 1.0; return { x: q.x - (d.dz / h) * o, y: q.y, z: q.z + (d.dx / h) * o, tunnel: q.tunnel }; }));
    if (schatz) walks.push(trackStrip(outer, 0.8, 0.25));
    railing(paths[0], f.gauge / 2 + (schatz ? 1.45 : 1.0), posts, handrails);
    // (merged per material over all the lines below: one draw each)
    for (const [list, material] of [[beds, schatz ? steelBed : bed], [rails, steel], [walks, grating]]) {
      if (!trackParts.has(material)) trackParts.set(material, []);
      trackParts.get(material).push(...list);
    }
    // Cars: two trains on one rope, all their cars in one instanced mesh (built level, sheared to the track per
    // instance); the lettering on one decal mesh per train (its number / name), one instance per car. The lower
    // Parsenn train's cars share one geometry: a driving end at +z and a coupled end at -z, the valley car turned round.
    const geometry = parsenn ? parsennCarGeometry(carLength, f.gauge, cars > 1 ? [false, true] : [true, true], cars === 1)
      : schatzalpCarGeometry(carLength);
    const body = new THREE.InstancedMesh(geometry, vehicleMaterial(), 2 * cars);
    const decals = [0, 1].map((t) => {
      const g = parsenn ? parsennDecals(carLength, f.gauge, cars > 1 ? [false, true] : [true, true], t + 1, parsennMap)
        : schatzalpDecals(carLength, SCHATZALP_NAMES[t % SCHATZALP_NAMES.length], schatzalpMap);
      return new THREE.InstancedMesh(g, parsenn ? parsennDecalMaterial : schatzalpDecalMaterial, cars);
    });
    const sphere = linesSphere(paths, carLength / 2 + 6);
    for (const mesh of [body, ...decals]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = mesh.receiveShadow = mesh === body;
      mesh.boundingSphere = sphere;
      mesh.name = f.label;
      group.add(mesh);
    }
    lines.push({ f, paths, body, decals, cars, carLength, gap, trainLength, run: shuttle(paths[0].len - trainLength - 0.6, f.speed, 0.7, 45) });
  }
  // Railing posts (instanced) and handrails (lines)
  for (const [material, list] of trackParts) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (posts.length) {
    const post = new THREE.InstancedMesh(boxes([[0.06, 1.1, 0.06, 0, 0.55, 0, 0x8d9297]]), vehicleMaterial(), posts.length);
    const pm = new THREE.Matrix4();
    posts.forEach((p, i) => post.setMatrixAt(i, pm.makeTranslation(p.x, p.y, p.z)));
    group.add(post);
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(handrails, 3));
    group.add(new THREE.LineSegments(hg, new THREE.LineBasicNodeMaterial({ color: 0x8d9297 })));
  }
  // The station halls through the buildings (one draw, both sides lit)
  if (STATION_HALLS.length) {
    const mesh = new THREE.Mesh(mergeGeometries(STATION_HALLS.map(hallGeometry), false), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
    mesh.name = 'Funicular station halls';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // The embankments, girders and piers under the beds (one draw)
  if (under.pos.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(under.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(under.col, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide }));
    mesh.name = 'Funicular substructure';
    mesh.receiveShadow = mesh.castShadow = true;
    group.add(mesh);
  }
  // A car on the track: its ends on the rails at s ∓ length/2 along the path; the matrix turns it to the chord between
  // them and shears it to the chord's grade (y += grade·z: sills and roof parallel to the track, the ends plumb), the
  // car's level length foreshortened to the chord's run so that it spans the slope length; `flip` turns it round.
  const m = new THREE.Matrix4(), sh = new THREE.Matrix4(), turn = new THREE.Matrix4().makeRotationY(Math.PI), A = {}, B = {};
  const placeCar = (p, s, length, flip, out) => {
    at(p, s - length / 2, A); at(p, s + length / 2, B);
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, run = Math.hypot(dx, dz) || 1e-6;
    const hidden = (point(p, s - length / 2 - 12).tunnel && point(p, s + length / 2 + 12).tunnel);
    if (hidden) return out.makeScale(0, 0, 0);
    const k = run / length;
    // columns: x across, y up, z along the chord (rise dy over the car's length)
    sh.set(1, 0, 0, 0, 0, 1, dy / length, 0, 0, 0, k, 0, 0, 0, 0, 1);
    out.makeRotationY(Math.atan2(dx, dz)).multiply(sh);
    if (flip) out.multiply(turn);
    return out.setPosition((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  };
  const point = (p, v) => { const k = p.cum.findIndex((c) => c >= v); return p.pts[k < 0 ? p.pts.length - 1 : k]; };
  const placeLine = (l) => {
    const { paths, body, decals, cars, carLength, gap, trainLength, run } = l;
    // Train 0 climbs on path 0 from the valley; train 1 descends on path 1 (its distance from the valley is the rest).
    // sTrain: the train's valley end; car c (0 = the valley car) centred above it; with two cars the valley car is
    // turned round (its driving end downhill)
    [[paths[0], run.s + 0.3], [paths[1], paths[1].len - 0.3 - run.s - trainLength]].forEach(([p, sTrain], t) => {
      for (let c = 0; c < cars; c++) {
        placeCar(p, sTrain + c * (carLength + gap) + carLength / 2, carLength, cars > 1 && c === 0, m);
        if (t === 0 && l.hideClimbing) m.makeScale(0, 0, 0); // (the camera rides in it: js/missions-parsenn.js)
        body.setMatrixAt(t * cars + c, m);
        decals[t].setMatrixAt(c, m);
      }
    });
    body.instanceMatrix.needsUpdate = true;
    for (const d of decals) d.instanceMatrix.needsUpdate = true;
  };
  const update = (dt) => {
    for (const l of lines) { l.run.update(dt); placeLine(l); }
  };
  // A mission may take a line over (js/missions-parsenn.js, the machinist's cab): hold(true) stops its own shuttle,
  // the mission sets run.s (train 0's valley end from the bottom of its run) and place() puts the cars there at once;
  // at(k, s) is a point of path k (0 the climbing train's, 1 the other's) with its direction; hideClimbing(true) leaves
  // train 0 out (a camera inside a car sees its boxes' backs)
  for (const l of lines) {
    const runLen = l.paths[0].len - l.trainLength - 0.6;
    FUNICULAR_CONTROLS.set(l.f.id, {
      f: l.f, run: l.run, paths: l.paths, runLen, trainLength: l.trainLength, carLength: l.carLength, cars: l.cars,
      hold(on) { l.run.held = !!on; if (on) { l.run.wait = 0; l.run.v = 0; l.run.a = 0; } },
      place() { placeLine(l); },
      hideClimbing(on) { l.hideClimbing = !!on; placeLine(l); },
      portalHoles() {}, // (the portals are js/tunnels.js' now, lit inside: nothing to hide for a camera in the tunnel)
      bores: l.paths[0].bores, // [[from, to]] along path 0: the stretches enclosed between portals
      at: (k, s, out = {}) => at(l.paths[k], s, out)
    });
  }
  update.lines = lines; // (test hooks: the shuttles' state, see group.userData.funiculars)
  return update;
}

// --- Ropeways ---------------------------------------------------------------------------------------------------------------
// The Bünda T-bar in Davos Dorf (OSM w213404322), after the user's photographs of December 2026: its bullwheel and drive
// hang in the open bay of the valley station's east gable (js/bedraweg-data.js BUENDA_BAY: keep the two together), the
// rope 3.1 m over the ground there, not 4.5 m over a node on the wall; the line's first tower 18 m out, its foot padded
// with an orange mattress, and two more towers up the slope where OpenStreetMap maps none for 215 m (the rope stays 4–7 m
// over the ground: a T-bar's bars hang 3 m under it). Heights absolute (y = m a.s.l. − 1558), the ground under each from
// the terrain model. The other lifts keep their supports as the data has them.
const BUENDA_ID = 'w213404322';
export const BUENDA_WHEEL = { x: 1120.98, z: -1354.92, ground: -2.01, y: 1.1 };
const BUENDA_TOWERS = [
  { x: 1138.4, z: -1346.2, ground: -1.49, y: 4.21, kind: 'pylon', padded: true },
  { x: 1191.3, z: -1324.9, ground: 13.47, y: 20.47, kind: 'pylon' },
  { x: 1251.5, z: -1300.6, ground: 35.45, y: 42.45, kind: 'pylon' }
];
// A ropeway's supports as built: the data's, the Bünda T-bar's valley end and first towers replaced
function ropeSupports(r) {
  if (r.id !== BUENDA_ID) return r.supports;
  return [{ ...r.supports[0], ...BUENDA_WHEEL, kind: 'station' }, ...BUENDA_TOWERS, ...r.supports.slice(1)];
}
// The terminals' own buildings: where OSM maps a small building round a chair lift's end (the terminal's canopy), its
// swissBUILDINGS3D volume is left out (js/swissbuildings3d.js) and the terminal below stands in its place (as at the
// Jakobshornbahn's valley station); the OSM footprint still gives the walker's collider
function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length / 2 - 1; i < ring.length / 2; j = i++) a += ring[2 * j] * ring[2 * i + 1] - ring[2 * i] * ring[2 * j + 1];
  return Math.abs(a / 2);
}
// (and the attendants' huts, the tiny ones beside it: the terminal brings its own)
function ringCentre(ring) {
  let x = 0, z = 0;
  for (let i = 0; i < ring.length; i += 2) { x += ring[i]; z += ring[i + 1]; }
  return { x: (x * 2) / ring.length, z: (z * 2) / ring.length };
}
const CHAIRLIFT_TERMINAL_BUILDINGS = BERGBAHNEN.ropeways.filter((r) => r.kind === 'chair_lift').flatMap((r) => [r.supports[0], r.supports.at(-1)])
  .flatMap((s) => (DAVOS_DATA.buildings || []).filter((b) => {
    const a = ringArea(b.ring), c = ringCentre(b.ring);
    return (a < 250 && inRing(b.ring, s.x, s.z)) || (a < 40 && Math.hypot(c.x - s.x, c.z - s.z) < 10);
  }).map((b) => ({ id: b.id, ...ringCentre(b.ring), r: 5, node: s })));
excludeBuildings(CHAIRLIFT_TERMINAL_BUILDINGS);
// (and the covers swissBUILDINGS3D has where OpenStreetMap maps none, by their centres along the first metres of the line)
excludeBuildings(BERGBAHNEN.ropeways.filter((r) => r.kind === 'chair_lift').flatMap(({ supports: S }) => [[S[0], S[1]], [S.at(-1), S.at(-2)]])
  .flatMap(([a, b]) => { const l = Math.hypot(b.x - a.x, b.z - a.z); return [1, 5, 9].map((d) => ({ x: a.x + ((b.x - a.x) / l) * d, z: a.z + ((b.z - a.z) / l) * d, r: 3 })); }));
// (and a hut on the Parsenn Rapid's top station, which the tiles draw as a chalet of four storeys)
excludeBuildings([[-6, 9], [-1, 10], [4, 10]].map(([d, o]) => { const S = BERGBAHNEN.ropeways.find((r) => r.name === 'Parsenn Rapid').supports, a = S.at(-1), b = S.at(-2), l = Math.hypot(b.x - a.x, b.z - a.z), x = (b.x - a.x) / l, z = (b.z - a.z) / l; return { x: a.x + x * d - z * o, z: a.z + z * d + x * o, r: 4 }; }));

// --- The other lifts' terminals: T-bars, drag lifts, gondolas and aerial tramways -----------------------------------------------
// Each end of a lift gets one of (LIFT_TERMINALS, planned once from the data):
//  - 'frame' (T-bars and drag lifts in the open): the bullwheel in its frame, the drive or the counterweight, the rack
//    the bars are stored on and the operator's hut by the boarding lane (each unless a building stands there: a small one
//    close by is the real hut);
//  - 'housed' (the end lies inside a mapped building): the wheel on its arm outside the wall, or the mouth the ropes
//    leave through; six of these stations stand as whole buildings in js/lift-houses.js;
//  - 'station' (a gondola or tramway end with no building mapped): a hall of its own;
//  - 'shared' (where one drag lift ends the next begins: one terminal) and 'custom' (the Jakobshornbahn's valley
//    station, js/jakobshornbahn.js, and Jschalp's halls, js/jschalp.js): nothing more.
// (js/lift-terminals.js builds them.)
// (The data maps no middle stations on these lifts: only their two ends are stations.)
// Where the housed ends' ropes really leave their station building (the OSM footprint's wall lies up to a few metres off
// the swissBUILDINGS3D volume drawn), per end ("<lift>|valley" or "<lift>|top"), in the end's local frame (metres; origin
// the rope's end node on the ground, +z along the rope, +x across it): d the facade along the rope axis, left / right
// its run across the rope (+x / -x) in that plane, foot0 / footL / footR its lowest point under the axis and the posts,
// top its highest over the axis (heights over the node's ground); osm the footprint's exit it replaces. Measured in the
// game against the loaded tiles and written here by tools/measure-lift-portals.mjs (re-run it after a new buildings
// release or new lift data); an end missing from it keeps the footprint's exit.
// <lift-portals> (generated)
export const LIFT_PORTALS = {
  'Gipfelbahn|valley': { d: 13.24, left: 14, right: 1, top: 11.5, foot0: -5, footL: -4.75, footR: -5, osm: 7.5 },
  'Gipfelbahn|top': { d: 5.5, left: 5, right: 4.75, top: 16.25, foot0: -4.5, footL: -4.5, footR: -4.5, osm: 7 },
  'Schiferbahn 2|top': { d: 15.89, left: 5, right: 4.75, top: 12, foot0: -6.25, footL: -6.25, footR: -6.25, osm: 13.25 },
  'Parsennhüttenbahn|top': { d: 14.71, left: 6.75, right: 3.5, top: 13, foot0: -6, footL: -6, footR: -6, osm: 12.5 },
  'Jakobshornbahn Sektion 2|top': { d: 7.09, left: 5.75, right: 6.5, top: 16.75, foot0: -3.75, footL: -3.75, footR: -3.75, osm: 5.5 },
  'Güggel|valley': { d: 8.72, left: 1.75, right: 3.75, top: 13, foot0: -1, footL: -1, footR: -1, osm: 10.5 },
  'Bolgen|valley': { d: 5.31, left: 3, right: 4.25, top: 8, foot0: -0.75, footL: -0.75, footR: -0.75, osm: 7.25 },
  'Pischabahn|valley': { d: 6.27, left: 7.75, right: 5.5, top: 17.25, foot0: -0.5, footL: -0.5, footR: -0.5, osm: 6.25 },
  'Pischabahn|top': { d: 7.27, left: 6.25, right: 7, top: 16.5, foot0: -4.5, footL: -4.5, footR: -4.5, osm: 7.5 },
  'Rinerhornbahn|valley': { d: 10.22, left: 14, right: 11, top: 17.25, foot0: -1.75, footL: -1.75, footR: -1.75, osm: 12.5 },
  'Rinerhornbahn|top': { d: 22.01, left: 7, right: 6.75, top: 10.75, foot0: -4.25, footL: -4.25, footR: -4.25, osm: 23.5 },
  'Juonli I|valley': { d: 5.66, left: 1.25, right: 10.75, top: 11, foot0: -2.75, footL: -2.75, footR: -2.75, osm: 6.75 },
  'Juonli II|valley': { d: 5.59, left: 10.75, right: 1.25, top: 11, foot0: -2.75, footL: -2.75, footR: -2.75, osm: 6.75 },
  'Nüllisch I|valley': { d: 7, left: 4, right: 11.75, top: 12.75, foot0: -3, footL: -3, footR: -3, osm: 7.25 },
  'Nüllisch II|valley': { d: 7.05, left: 12.25, right: 3.5, top: 12.75, foot0: -3.25, footL: -3.25, footR: -3.25, osm: 6.75 },
  'Juonlimeder|valley': { d: 4.54, left: 3.75, right: 2, top: 9.75, foot0: -1, footL: -1, footR: -1, osm: 5 },
  'Bünda|valley': { d: 0.2, left: 9, right: 0.5, top: 8, foot0: -0.5, footL: -0.5, footR: -0.5, osm: 2 },
  'Strelaberg-Strelapass|valley': { d: 6.37, left: 3.5, right: 2.5, top: 11.5, foot0: -0.75, footL: -0.75, footR: -0.75, osm: 6.5 }
};
// </lift-portals>
const LIFT_TYPE = { 't-bar': 'tbar', drag_lift: 'tbar', platter: 'tbar', gondola: 'aerial', mixed_lift: 'aerial', cable_car: 'aerial' };
function ringDistance(ring, x, z) {
  let d = Infinity;
  for (let i = 0; i < ring.length; i += 2) d = Math.min(d, Math.hypot(ring[i] - x, ring[i + 1] - z));
  return inRing(ring, x, z) ? 0 : d;
}
// How far along the rope (towards `next`) it leaves the footprint `ring`
function exitDistance(ring, node, next) {
  const span = Math.hypot(next.x - node.x, next.z - node.z) || 1, dx = (next.x - node.x) / span, dz = (next.z - node.z) / span;
  for (let d = 0; d <= Math.min(60, span * 0.8); d += 0.25) if (!inRing(ring, node.x + dx * d, node.z + dz * d)) return d;
  return null;
}
export const LIFT_TERMINALS = (() => {
  const out = [], seen = [], buildings = DAVOS_DATA.buildings || [];
  for (const r of BERGBAHNEN.ropeways) {
    const type = LIFT_TYPE[r.kind], supports = ropeSupports(r), n = supports.length;
    if (!type) continue;
    for (const [node, next, valley] of [[supports[0], supports[1], true], [supports[n - 1], supports[n - 2], false]]) {
      const t = { r, lift: r.name || r.id, kind: r.kind, type, node, next, valley, gauge: GAUGE[r.kind] || 4, sag: SAG[r.kind] || 0.02, occupancy: r.occupancy || 0 };
      out.push(t);
      if (seen.some((o) => Math.hypot(o.x - node.x, o.z - node.z) < 3)) { t.mode = 'shared'; continue; }
      seen.push(node);
      if (valley && /^Jakobshornbahn Sektion 1/.test(r.name)) { t.mode = 'custom'; continue; }
      // (Jschalp's two halls are js/jschalp.js's: the red portal of Sektion 1's top, Sektion 2's valley station)
      if ((!valley && /^Jakobshornbahn Sektion 1/.test(r.name)) || (valley && /^Jakobshornbahn Sektion 2/.test(r.name))) { t.mode = 'custom'; continue; }
      const home = buildings.find((b) => inRing(b.ring, node.x, node.z));
      t.exit = home ? exitDistance(home.ring, node, next) : null;
      t.mode = t.exit != null ? 'housed' : type === 'aerial' ? 'station' : 'frame';
      // (housed: the drawn wall, measured against swissBUILDINGS3D, where the footprint's lies off it)
      t.facade = t.mode === 'housed' ? LIFT_PORTALS[`${t.lift}|${valley ? 'valley' : 'top'}`] || null : null;
      t.osmExit = t.exit;
      if (t.facade) t.exit = t.facade.d;
      // (no hut of its own where a small building stands close by, nor where another lift ends: one hut per lift chain)
      const junction = BERGBAHNEN.ropeways.some((o) => o !== r && [o.supports[0], o.supports.at(-1)].some((s) => Math.hypot(s.x - node.x, s.z - node.z) < 3));
      t.hut = type === 'tbar' && valley && t.mode === 'frame' && !junction && !buildings.some((b) => ringArea(b.ring) < 80 && ringDistance(b.ring, node.x, node.z) < 14);
      // (the bars' rack beside the down rope, unless a building stands there)
      const span = Math.hypot(next.x - node.x, next.z - node.z) || 1, sin = (next.x - node.x) / span, cos = (next.z - node.z) / span, rx = t.gauge / 2 + 1.9;
      t.rack = type === 'tbar' && valley && t.mode === 'frame' && !buildings.some((b) => ringDistance(b.ring, node.x + rx * cos + sin, node.z - rx * sin + cos) < 3.5);
    }
  }
  return out;
})();

export { LIFT_CONTROLS };

export function buildBergbahnen(scene) {
  const group = new THREE.Group();
  group.name = 'Bergbahnen';
  group.userData.terrain = 'absolute';
  const updateFuniculars = buildFuniculars(group);
  const ropeways = buildRopeways(group, { supportsOf: ropeSupports, gauges: GAUGE, sags: SAG, terminals: LIFT_TERMINALS, covers: CHAIRLIFT_TERMINAL_BUILDINGS.map((b) => b.id) });
  // (under a station's cover one walks: the player's walls stand on its column, js/buildings.js, not on the footprint)
  for (const { id, node } of CHAIRLIFT_TERMINAL_BUILDINGS) SURVEYED_FOOTPRINTS.set(id, [[[node.x - 0.6, node.z - 0.6], [node.x + 0.6, node.z - 0.6], [node.x + 0.6, node.z + 0.6], [node.x - 0.6, node.z + 0.6]]]);
  scene.add(group);
  group.userData.colliders = ropeways.colliders;
  group.userData.stats = { funiculars: BERGBAHNEN.funiculars.length, ropeways: BERGBAHNEN.ropeways.length };
  group.userData.funiculars = updateFuniculars.lines.map((l) => ({ label: l.f.label, run: l.run, length: l.paths[0].len - l.trainLength - 0.6 }));
  return { group, colliders: ropeways.colliders, update(dt, focus = null) { dt = Math.min(dt, 0.1); updateFuniculars(dt); ropeways.update(dt, focus); } };
}
