import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, exp, float, floor, fract, hash, mix, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, nightGlow, worldNoise } from './building-kit.js';
import { buildFilisurPlatforms, TUBE_EVERY, TUBE_OFF } from './filisur-station.js';
import { buildLaret } from './laret-station.js';
import { STATIONS, frameOf, onWall, outwardRing, pointInRing, wallFrame, wallTop, topAt, roofY } from './rhb-stations-data.js';

export { STATIONS };

// Four small RhB stations rebuilt by hand (js/rhb-stations-data.js), standing in for their swissBUILDINGS3D volumes,
// which the streamed tiles drew as white blocks with the town houses' windows: Davos Wolfgang (a two-storey block in
// small dark shingles, a near-flat hipped roof on rafter ends, red shutters, the canopy along the platform, the name
// painted white), Davos Frauenkirch (the log chalet with its balcony gable, eave brackets, green shutters), Davos Glaris
// (the chalet with its balcony of geraniums on the south gable and the canopy along the track) and Davos Monstein (the
// small log chalet with its name board on the track's gable and the low annex). Their walls from the ground up to the
// survey's roofs (the gables follow the roof), the windows modelled (white frames, muntins, shutters, sills), doors,
// the roofs with their fascias and soffits, the plinths, the logs' ends at the corners; benches, red ticket machines,
// clocks, timetables and the blue station signs. All four in one set of meshes: the walls, the roofs, the glass, the
// trim (one vertex-coloured mesh) and the lettering (one canvas atlas).

for (const st of STATIONS) {
  excludeBuildings(st.exclude);
  // (the player's walls on the surveyed outline, not on OSM's: js/landmarks.js)
  SURVEYED_FOOTPRINTS.set(st.osm, st.ground);
}

// v of the walls: the height (world y), shingled walls 1000 up (the material's two skins)
const SHINGLE_V = 1000;
const ROOF_T = 0.22; // the roof slab's thickness (fascia, soffit)

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const LOG = [0.1, 0.056, 0.032], SHINGLE = [0.085, 0.042, 0.026];
const TUBE_LIGHT = [1.0, 0.95, 0.84];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.13, 0.11, 0.095], 0.88);
  M.tiles = SIMPLE_SKINS.snowRoof([0.2, 0.095, 0.055], 0.9); // (Filisur's old tiles; its platform roofs' grey sheet)
  M.sheet = SIMPLE_SKINS.snowRoof([0.17, 0.175, 0.18], 0.6);
  M.soffit = SIMPLE_SKINS.glow([0.36, 0.215, 0.1], 0.8, 0, TUBE_LIGHT, 0.14); // (the boards under them, in the tubes' light)
  M.light = SIMPLE_SKINS.glow([0.75, 0.76, 0.74], 0.4, 0, TUBE_LIGHT, 1.6);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.02 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the timber's mean colour; the windows are modelled, their panes glow from dusk on)
    M.wall = SIMPLE_SKINS.plain([0.092, 0.05, 0.03], 0.88);
    M.glass = SIMPLE_SKINS.glow([0.035, 0.045, 0.05], 0.15, 0.5, [1.0, 0.76, 0.48], 0.3);
    return M;
  }
  // the tubes' light on the platform, added to what lies there (as under js/station-canopies.js's roofs)
  M.pool = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  {
    const along = abs(fract(uv().x.div(TUBE_EVERY).add(0.5)).sub(0.5)).mul(TUBE_EVERY).sub(0.9).max(0), across = abs(uv().y).sub(TUBE_OFF);
    M.pool.colorNode = vec3(...TUBE_LIGHT).mul(exp(along.mul(along).add(across.mul(across)).div(-5))).mul(nightGlow()).mul(0.07);
  }
  const U = uv().x, V = uv().y;
  const fine = fade(8, 28), mid = fade(20, 70);
  // The timber: the chalets' logs (a course every 0.19 m, each a shade of its own, a dark joint under it, the grain
  // along it), Wolfgang's shingles (courses of 0.11 m, staggered tiles 0.09 m wide, a shadow under each course); the
  // detail fading out with distance to the mean colour
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, metalness: 0 });
    const sh = step(SHINGLE_V / 2, V), v = V.sub(sh.mul(SHINGLE_V));
    // logs
    const course = floor(v.div(0.19)), fv = fract(v.div(0.19));
    const logShade = hash(course.mul(13.7).add(floor(U.div(5.3)).mul(3.1)));
    const joint = smoothstep(0.16, 0.0, fv).mul(0.55).add(smoothstep(0.86, 1.0, fv).mul(0.25));
    const grain = worldNoise(2.3).mul(0.12);
    const logC = mix(vec3(...LOG).mul(0.8), vec3(...LOG).mul(1.25), logShade).mul(float(1).sub(joint.mul(fine))).mul(float(0.94).add(grain.mul(mid)));
    // shingles
    const row = floor(v.div(0.11)), fr = fract(v.div(0.11));
    const tu = U.div(0.09).add(row.mul(0.5)), tile = floor(tu), ft = abs(fract(tu).sub(0.5));
    const tileShade = hash(tile.mul(7.3).add(row.mul(19.1)));
    const edge = smoothstep(0.42, 0.5, ft).mul(0.35).add(smoothstep(0.22, 0.0, fr).mul(0.45));
    const shC = mix(vec3(...SHINGLE).mul(0.8), vec3(...SHINGLE).mul(1.3), tileShade).mul(float(1).sub(edge.mul(fine)));
    const far = mix(vec3(...LOG), vec3(...SHINGLE), sh);
    const near = mix(logC, shC, sh);
    // (weathering: lighter and greyer low on the walls, a little darker under the eaves)
    m.colorNode = mix(far, near, mid).mul(worldNoise(0.25).mul(0.2).add(0.9));
    M.wall = m;
  }
  // The panes: dark glass, a faint warm glow behind them at night and a few rooms lit (the waiting rooms, the flat
  // upstairs), changing with the window (cells of 1.4 m)
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.6 });
    const cell = floor(positionWorld.x.div(1.4)).mul(17.1).add(floor(positionWorld.z.div(1.4)).mul(31.7)).add(floor(positionWorld.y.div(2.6)).mul(5.3));
    const lit = step(0.72, hash(cell));
    m.colorNode = mix(vec3(0.02, 0.026, 0.03), vec3(0.07, 0.08, 0.085), worldNoise(0.4));
    m.emissiveNode = vec3(1.0, 0.76, 0.48).mul(lit.mul(0.85).add(0.1)).mul(nightGlow());
    M.glass = m;
  }
  return M;
}

// --- The lettering, signs, clock and posters: one canvas atlas -------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  wolfgang: [0, 0, 512, 64], frauenkirch: [512, 0, 512, 64], glaris: [0, 64, 512, 64], monstein: [512, 64, 512, 64],
  blueWolfgang: [0, 128, 512, 64], blueFrauenkirch: [512, 128, 512, 64], blueGlaris: [0, 192, 512, 64], blueMonstein: [512, 192, 512, 64],
  clock: [0, 256, 128, 128], timetable: [128, 256, 96, 128], poster: [224, 256, 96, 128], machine: [320, 256, 96, 160], post: [416, 256, 64, 80],
  flowers: [480, 256, 256, 48], fretwork: [480, 320, 256, 48], rhbFilisur: [0, 424, 480, 88], rhbLaret: [488, 424, 536, 88]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the names: Wolfgang's painted white on its shingles, Frauenkirch's and Glaris' in cream letters on the logs,
  // Monstein's on a cream board with a dark edge
  const painted = (key, text, colour) => cell(key, (w, h) => {
    g.fillStyle = colour; g.font = 'bold 44px Helvetica, Arial, sans-serif';
    g.fillText(text, w / 2, h / 2 + 2, w - 12);
  });
  painted('wolfgang', 'DAVOS WOLFGANG', '#f2f0ea');
  painted('frauenkirch', 'DAVOS-FRAUENKIRCH', '#e9dfc4');
  painted('glaris', 'DAVOS-GLARIS', '#efe8d6');
  cell('monstein', (w, h) => {
    g.fillStyle = '#d9cfb4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3a2a1c'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#20180f'; g.font = 'bold 40px Helvetica, Arial, sans-serif';
    g.fillText('DAVOS-MONSTEIN', w / 2, h / 2 + 2, w - 30);
  });
  // the blue station signs of today: white name on blue, a white rule round it
  for (const [key, text] of [['blueWolfgang', 'Davos Wolfgang'], ['blueFrauenkirch', 'Davos Frauenkirch'], ['blueGlaris', 'Davos Glaris'], ['blueMonstein', 'Davos Monstein']]) {
    cell(key, (w, h) => {
      g.fillStyle = '#1f3d8c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#ffffff'; g.font = 'bold 38px Helvetica, Arial, sans-serif';
      g.fillText(text, w / 2, h / 2 + 2, w - 30);
    });
  }
  // Filisur's and Laret's: the railway's name on red, the station's on blue
  for (const [key, name] of [['rhbFilisur', 'Filisur'], ['rhbLaret', 'Davos Laret']]) cell(key, (w, h) => {
    g.fillStyle = '#d3121b'; g.fillRect(0, 0, w * 0.47, h); g.fillStyle = '#1f3d9c'; g.fillRect(w * 0.47, 0, w * 0.53, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(w * 0.47 + 5, 5, w * 0.53 - 10, h - 10); g.lineWidth = 5; g.beginPath(); g.moveTo(18, h * 0.72); g.lineTo(w * 0.43, h * 0.72); g.stroke();
    g.fillStyle = '#ffffff'; g.font = 'bold italic 44px Helvetica, Arial, sans-serif'; g.fillText('RhB', w * 0.24, h * 0.42); g.font = 'bold 56px Helvetica, Arial, sans-serif'; g.fillText(name, w * 0.735, h / 2 + 3, w * 0.48);
  });
  // the station clock: a white dial, black strokes, the hands at ten past ten
  cell('clock', (w, h) => {
    const r = w / 2 - 3;
    g.fillStyle = '#20242a'; g.beginPath(); g.arc(w / 2, h / 2, r + 2, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f6f6f2'; g.beginPath(); g.arc(w / 2, h / 2, r - 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#111'; g.lineCap = 'butt';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, l = i % 3 ? 0.14 : 0.22;
      g.lineWidth = i % 3 ? 4 : 7;
      g.beginPath(); g.moveTo(w / 2 + Math.sin(a) * r * (0.86 - l), h / 2 - Math.cos(a) * r * (0.86 - l)); g.lineTo(w / 2 + Math.sin(a) * r * 0.86, h / 2 - Math.cos(a) * r * 0.86); g.stroke();
    }
    const hand = (a, l, wd, col) => { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.sin(a) * r * l, h / 2 - Math.cos(a) * r * l); g.stroke(); };
    hand((10 + 10 / 60) / 12 * Math.PI * 2, 0.5, 8, '#111'); hand((10 / 60) * Math.PI * 2, 0.78, 6, '#111'); hand((40 / 60) * Math.PI * 2, 0.7, 2.5, '#c8141c');
  });
  // a timetable (white, yellow head, lines) and a poster
  cell('timetable', (w, h) => {
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2c21b'; g.fillRect(0, 0, w, 18);
    g.fillStyle = '#5a5a5a';
    for (let y = 28; y < h - 8; y += 9) g.fillRect(8, y, w - 16 - ((y * 7) % 23), 3);
  });
  cell('poster', (w, h) => {
    const gr = g.createLinearGradient?.(0, 0, 0, h);
    if (gr?.addColorStop) { gr.addColorStop(0, '#5c88b8'); gr.addColorStop(0.6, '#e8eef2'); gr.addColorStop(1, '#3c6e3a'); g.fillStyle = gr; } else g.fillStyle = '#7d9bb8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8141c'; g.fillRect(0, h - 26, w, 26);
    g.fillStyle = '#ffffff'; g.font = 'bold 14px Helvetica, Arial, sans-serif'; g.fillText('RhB', w / 2, h - 13);
  });
  // the ticket machine's face: red, its screen, the slots
  cell('machine', (w, h) => {
    g.fillStyle = '#c3161c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f2f2'; g.fillRect(8, 10, w - 16, 14);
    g.fillStyle = '#1b2430'; g.fillRect(14, 32, w - 28, 48);
    g.fillStyle = '#5f8fc0'; g.fillRect(18, 36, w - 36, 40);
    g.fillStyle = '#2a2a2a'; g.fillRect(16, 96, 26, 8); g.fillRect(w - 40, 96, 24, 24); g.fillRect(14, 130, w - 28, 12);
  });
  // the post box: yellow, its slot
  cell('post', (w, h) => {
    g.fillStyle = '#f0b912'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a3020'; g.fillRect(10, 16, w - 20, 5);
    g.fillStyle = '#1d1d1d'; g.font = 'bold 12px Helvetica, Arial, sans-serif'; g.fillText('POST', w / 2, h - 18);
  });
  // geraniums in a box: leaves and red and pink blooms (transparent between them)
  cell('flowers', (w, h) => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) { g.fillStyle = ['#2f5a1e', '#3d6c24', '#264b18'][i % 3]; g.beginPath(); g.arc(rnd() * w, h * 0.45 + rnd() * h * 0.55, 6 + rnd() * 6, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 70; i++) { g.fillStyle = ['#d0182c', '#e0406a', '#c8102e', '#f06e9a'][i % 4]; g.beginPath(); g.arc(rnd() * w, 6 + rnd() * h * 0.6, 4 + rnd() * 5, 0, Math.PI * 2); g.fill(); }
  });
  // the balcony's cut-work band: light boards with a row of dark cut-outs
  cell('fretwork', (w, h) => {
    g.fillStyle = '#b89a76'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3b2616'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
    for (let x = 8; x < w; x += 21) { g.beginPath(); g.moveTo(x, h / 2); g.lineTo(x + 7, 10); g.lineTo(x + 14, h / 2); g.lineTo(x + 7, h - 10); g.closePath(); g.fill(); }
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  frame: [0.6, 0.6, 0.58], sill: [0.5, 0.5, 0.48], plinth: [0.3, 0.29, 0.27], corner: [0.075, 0.042, 0.024],
  fascia: [0.07, 0.04, 0.024], soffit: [0.1, 0.06, 0.035], rafter: [0.08, 0.045, 0.026], door: [0.16, 0.085, 0.04],
  doorDark: [0.05, 0.04, 0.035], boards: [0.11, 0.065, 0.035], step: [0.33, 0.32, 0.3], bench: [0.45, 0.03, 0.025],
  metal: [0.12, 0.12, 0.125], machine: [0.48, 0.03, 0.03], canopy: [0.1, 0.1, 0.1], rail: [0.08, 0.046, 0.026],
  box: [0.1, 0.06, 0.03], white: [0.62, 0.62, 0.6]
};

/** A box spanned by P(s, o, y) over s0–s1, o0–o1, y0–y1 (faces as Builder.box: P must keep its handedness) */
function obox(B, bucket, P, s0, s1, o0, o1, y0, y1, colour) {
  const opt = { colour };
  const face = (a, b, c, d) => B.quad(bucket, a, b, c, d, undefined, opt);
  face(P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1));
  face(P(s1, o0, y0), P(s0, o0, y0), P(s0, o0, y1), P(s1, o0, y1));
  face(P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1));
  face(P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1));
  face(P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1));
  face(P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0));
}
/** A box against a wall (s0–s1 along it, o0–o1 out, y0–y1 up): its faces but the back on the wall */
function plate(B, F, s0, s1, o0, o1, y0, y1, colour) {
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const opt = { colour };
  const face = (a, b, c, d) => B.quad('trim', a, b, c, d, undefined, opt);
  face(P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1));
  face(P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1));
  face(P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1));
  face(P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1));
  face(P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0));
}
/** A beam in a wall's frame from (o0, y0) to (o1, y1) (out of the wall, world heights), s0–s1 wide, `t` thick */
function beam(B, F, s0, s1, [o0, y0], [o1, y1], t, colour) {
  const L = Math.hypot(o1 - o0, y1 - y0), d = [(o1 - o0) / L, (y1 - y0) / L], q = [-d[1], d[0]];
  const P = (s, a, b) => { const o = o0 + d[0] * a + q[0] * b, [x, z] = onWall(F, s, o); return [x, y0 + d[1] * a + q[1] * b, z]; };
  obox(B, 'trim', P, s0, s1, 0, L, -t / 2, t / 2, colour);
}

/** The lowest and highest ground along a stretch of a wall (s0–s1, `o` m out of it) */
function groundAlong(F, s0, s1, o = 0) {
  let lo = Infinity, hi = -Infinity;
  const n = Math.max(2, Math.ceil((s1 - s0) / 1.5));
  for (let i = 0; i <= n; i++) { const [x, z] = onWall(F, s0 + ((s1 - s0) * i) / n, o); const y = groundHeight(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  return { lo, hi };
}

/** A part's walls: the plinth, the timber up under the roof (its gables), the logs' ends at the corners */
function buildWalls(B, st, part) {
  const ring = outwardRing(part.ring);
  const skinV = st.skin === 'shingle' ? SHINGLE_V : 0;
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    // (the annex's wall on the house: inside)
    if (part.against && ((near(a, part.against[0]) && near(b, part.against[1])) || (near(a, part.against[1]) && near(b, part.against[0])))) continue;
    const F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const g = groundAlong(F, 0, F.len, 0.3);
    const base = g.lo - 0.6;
    const plinth = Math.max(st.floor + st.plinth, g.hi + 0.25);
    const top = wallTop(part.roof, a, b, 0.12);
    const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
    B.quad('trim', P(0, base), P(F.len, base), P(F.len, plinth), P(0, plinth), undefined, { colour: C.plinth });
    for (let k = 0; k < top.length - 1; k++) {
      const [s0, y0] = top[k], [s1, y1] = top[k + 1];
      B.quad('wall', P(s0, plinth), P(s1, plinth), P(s1, y1), P(s0, y0), [[s0, plinth + skinV], [s1, plinth + skinV], [s1, y1 + skinV], [s0, y0 + skinV]]);
    }
    // (a little ledge where the timber meets the plinth)
    B.box('trim', F, 0, F.len, 0, 0.05, plinth - 0.04, plinth + 0.04, C.plinth);
    // the logs' ends: at each corner turning outwards, a post of their ends
    if (st.corners) {
      const [cx, cz] = onWall(F, -0.1, 0.1);
      if (!st.ground.some((r) => pointInRing(r, cx, cz))) plate(B, F, -0.16, 0.12, -0.02, 0.16, plinth, Math.min(top[0][1], topAt(top, 0.12)) - 0.05, C.corner);
    }
  }
}

/** A roof from its triangles: the surface (snowy in winter), its soffit under it, the fascia round its edges */
function buildRoof(B, roof, bucket = 'roof') {
  for (const [a, b, c] of roof) {
    B.tri(bucket, a, b, c, [[a[0], a[2]], [b[0], b[2]], [c[0], c[2]]]);
    const d = (p) => [p[0], p[1] - ROOF_T, p[2]];
    B.tri('trim', d(a), d(c), d(b), undefined, { colour: C.soffit });
  }
  // the edges: where a step out of an edge leaves the roof
  for (const t of roof) {
    for (let i = 0; i < 3; i++) {
      const p = t[i], q = t[(i + 1) % 3], r = t[(i + 2) % 3];
      const mx = (p[0] + q[0]) / 2, mz = (p[2] + q[2]) / 2;
      let nx = q[2] - p[2], nz = -(q[0] - p[0]);
      const l = Math.hypot(nx, nz);
      if (l < 1e-6) continue;
      nx /= l; nz /= l;
      if ((r[0] - mx) * nx + (r[2] - mz) * nz > 0) { nx = -nx; nz = -nz; }
      if (roofY(roof, mx + nx * 0.05, mz + nz * 0.05) !== null) continue;
      // (facing out: p → q runs with the outside on its right seen from above)
      const [u, v] = nx * (q[2] - p[2]) - nz * (q[0] - p[0]) < 0 ? [p, q] : [q, p];
      B.quad('trim', [u[0], u[1] - ROOF_T - 0.02, u[2]], [v[0], v[1] - ROOF_T - 0.02, v[2]], [v[0], v[1] + 0.01, v[2]], [u[0], u[1] + 0.01, u[2]], undefined, { colour: C.fascia });
    }
  }
}

/** A window: its white frame, the pane, a post and a rail, the sill; shutters open beside it or shut over it */
function buildWindow(B, st, F, o, y0, y1) {
  const s0 = o.s - o.w / 2, s1 = o.s + o.w / 2, f = 0.07;
  if (o.sh === 'shut') {
    plate(B, F, s0 - 0.02, s1 + 0.02, 0, 0.06, y0 - 0.03, y1 + 0.03, st.shutter);
    plate(B, F, o.s - 0.012, o.s + 0.012, 0.06, 0.07, y0, y1, st.shutter.map((c) => c * 0.5));
  } else {
    plate(B, F, s0 - f, s1 + f, 0, 0.04, y0 - f, y1 + f, C.frame);
    const P = (s, y) => { const [x, z] = onWall(F, s, 0.045); return [x, y, z]; };
    B.quad('glass', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
    if (o.bars) {
      for (let s = s0 + 0.12; s < s1 - 0.05; s += 0.12) plate(B, F, s - 0.01, s + 0.01, 0.05, 0.07, y0, y1, C.metal);
    } else {
      plate(B, F, o.s - 0.025, o.s + 0.025, 0.04, 0.065, y0, y1, C.frame);
      const yr = y0 + (y1 - y0) * 0.66;
      plate(B, F, s0, s1, 0.04, 0.065, yr - 0.025, yr + 0.025, C.frame);
    }
    if (o.sh === 'open') {
      const sw = o.w / 2;
      for (const [a, b] of [[s0 - f - sw, s0 - f], [s1 + f, s1 + f + sw]]) {
        plate(B, F, a, b, 0, 0.045, y0 - 0.04, y1 + 0.04, st.shutter);
      }
    }
  }
  plate(B, F, s0 - f - 0.04, s1 + f + 0.04, 0, 0.12, y0 - f - 0.06, y0 - f, C.sill);
}

/** A door: its frame, the leaf (planks, a glazed top for the waiting rooms), a step before it */
function buildDoor(B, st, F, o, y0, y1, ground) {
  const s0 = o.s - o.w / 2, s1 = o.s + o.w / 2;
  const leaf = o.door === 'dark' ? C.doorDark : o.door === 'boards' ? C.boards : C.door;
  plate(B, F, s0 - 0.08, s1 + 0.08, 0, 0.04, y0, y1 + 0.08, C.rail);
  plate(B, F, s0, s1, 0.02, 0.055, y0, y1, leaf);
  if (o.door === 'boards') {
    for (let s = s0 + 0.16; s < s1 - 0.08; s += 0.16) plate(B, F, s - 0.01, s + 0.01, 0.055, 0.065, y0 + 0.05, y1 - 0.05, leaf.map((c) => c * 0.6));
    plate(B, F, s0, s1, 0.055, 0.07, (y0 + y1) / 2 - 0.05, (y0 + y1) / 2 + 0.05, leaf.map((c) => c * 0.8));
  } else {
    const P = (s, y) => { const [x, z] = onWall(F, s, 0.058); return [x, y, z]; };
    const g0 = y1 - 0.85, g1 = y1 - 0.15;
    if (o.w <= 1.4) B.quad('glass', P(s0 + 0.12, g0), P(s1 - 0.12, g0), P(s1 - 0.12, g1), P(s0 + 0.12, g1), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    plate(B, F, s0 + 0.1, s1 - 0.1, 0.055, 0.07, y0 + 0.25, g0 - 0.15, leaf.map((c) => c * 0.75));
  }
  // the steps from the ground up to the door's sill (two where it is high)
  const rise = y0 - ground;
  if (rise > 0.05) plate(B, F, s0 - 0.15, s1 + 0.15, 0, 0.4, ground - 0.3, y0, C.step);
  if (rise > 0.3) plate(B, F, s0 - 0.25, s1 + 0.25, 0.4, 0.75, ground - 0.3, y0 - rise / 2, C.step);
}

/** A bench: a red seat of three boards and a back, on dark iron legs */
function buildBench(B, F, s0, s1, out, y) {
  const o = out;
  B.box('trim', F, s0, s1, o, o + 0.42, y + 0.42, y + 0.46, C.bench);
  B.box('trim', F, s0, s1, o + 0.02, o + 0.06, y + 0.55, y + 0.9, C.bench);
  for (const s of [s0 + 0.12, s1 - 0.16]) {
    B.box('trim', F, s, s + 0.04, o + 0.03, o + 0.4, y, y + 0.42, C.metal);
    B.box('trim', F, s, s + 0.04, o + 0.03, o + 0.07, y + 0.42, y + 0.9, C.metal);
  }
}

/** A red ticket machine against a wall, its face from the atlas */
function buildMachine(B, F, s, out, y) {
  B.box('trim', F, s - 0.32, s + 0.32, out, out + 0.4, y, y + 1.75, C.machine);
  B.box('trim', F, s - 0.36, s + 0.36, out - 0.02, out + 0.46, y + 1.75, y + 1.82, C.metal);
  B.decal(F, s - 0.28, s + 0.28, out + 0.41, y + 0.55, y + 1.65, 'machine');
}

/** One station: its parts' walls and roofs, the openings, canopies, balconies, brackets, signs and props */
function buildStation(B, st) {
  for (const part of st.parts) { buildWalls(B, st, part); buildRoof(B, part.roof, st.roofOf); }
  const ground = (F, s, o = 0.5) => { const [x, z] = onWall(F, s, o); return groundHeight(x, z); };
  for (const o of st.openings) {
    const F = frameOf(st, o.wall), y0 = st.floor + o.y0, y1 = st.floor + o.y1;
    if (o.door) buildDoor(B, st, F, o, y0, y1, ground(F, o.s, 0.3)); else buildWindow(B, st, F, o, y0, y1);
  }
  // the rafters' ends under Wolfgang's eave (all round)
  if (st.rafters) {
    const part = st.parts[0], ring = outwardRing(part.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      const n = Math.floor(F.len / st.rafters);
      for (let k = 0; k <= n; k++) {
        const s = (F.len - n * st.rafters) / 2 + k * st.rafters, [x, z] = onWall(F, s, 0.4);
        const y = roofY(part.roof, x, z) - ROOF_T;
        plate(B, F, s - 0.07, s + 0.07, 0, 0.82, y - 0.2, y + 0.02, C.rafter);
      }
      // the eave's board along the wall under the rafters
      const [x, z] = onWall(F, F.len / 2, 0.02), y = roofY(part.roof, x, z) - ROOF_T;
      B.box('trim', F, -0.1, F.len + 0.1, 0, 0.08, y - 0.38, y - 0.18, C.rafter);
    }
  }
  // canopies: a thin slab on brackets, its edge
  for (const c of st.canopies || []) {
    const F = frameOf(st, c.wall), y = st.floor + c.y;
    B.box('trim', F, c.s0, c.s1, 0, c.out, y - 0.08, y + 0.04, C.canopy, { top: 'roof' });
    B.box('trim', F, c.s0, c.s1, c.out - 0.04, c.out, y - 0.22, y + 0.06, C.fascia);
    for (let s = c.s0 + 0.4; s <= c.s1 - 0.3; s += Math.max(1.8, (c.s1 - c.s0 - 0.7) / Math.round((c.s1 - c.s0 - 0.7) / 2.6))) {
      beam(B, F, s - 0.05, s + 0.05, [0.02, y - 0.9], [c.out * 0.85, y - 0.1], 0.1, C.rail);
    }
  }
  // balconies: the floor's slab on brackets, the closed rail, its band or the geraniums' boxes
  for (const bc of st.balconies || []) {
    const F = frameOf(st, bc.wall), y = st.floor + bc.y, r = y + bc.rail;
    B.box('trim', F, bc.s0, bc.s1, 0, bc.out, y - 0.18, y, C.rail);
    B.box('trim', F, bc.s0, bc.s1, bc.out - 0.07, bc.out, y, r, C.box);
    for (const s of [bc.s0, bc.s1 - 0.07]) B.box('trim', F, s, s + 0.07, 0, bc.out, y, r, C.box);
    B.box('trim', F, bc.s0 - 0.03, bc.s1 + 0.03, bc.out - 0.1, bc.out + 0.03, r, r + 0.06, C.rail);
    for (const s of [Math.max(bc.s0 + 0.35, 0.25), Math.min(bc.s1 - 0.35, F.len - 0.25)]) beam(B, F, s - 0.06, s + 0.06, [0.02, y - 1.3], [bc.out * 0.85, y - 0.2], 0.13, C.rail);
    if (bc.band) for (let s = bc.s0 + 0.1; s < bc.s1 - 0.2; s += 1.15) B.decal(F, s, Math.min(s + 1.1, bc.s1 - 0.1), bc.out + 0.01, r - 0.45, r - 0.12, bc.band);
    if (bc.flowers) {
      B.box('trim', F, bc.s0 + 0.05, bc.s1 - 0.05, bc.out - 0.05, bc.out + 0.2, r + 0.06, r + 0.26, C.box);
      for (let s = bc.s0 + 0.05; s < bc.s1 - 0.1; s += 1.2) {
        const s1 = Math.min(s + 1.2, bc.s1 - 0.05);
        B.decal(F, s, s1, bc.out + 0.21, r + 0.12, r + 0.55, 'flowers');
        B.decal(F, s, s1, bc.out - 0.06, r + 0.2, r + 0.6, 'flowers');
      }
    }
  }
  // the brackets under the eaves: a post along the wall, a strut up to the roof's underside
  for (const br of st.brackets || []) {
    const F = frameOf(st, br.wall), part = st.parts[0];
    const [x, z] = onWall(F, br.s, br.out), yr = roofY(part.roof, x, z) - ROOF_T;
    const [xw, zw] = onWall(F, br.s, 0.05), yw = roofY(part.roof, xw, zw) - ROOF_T;
    const y0 = st.floor + br.y0;
    B.box('trim', F, br.s - 0.07, br.s + 0.07, 0, 0.12, y0, yw, st.timber || C.rail);
    beam(B, F, br.s - 0.06, br.s + 0.06, [0.1, y0 + 0.2], [br.out, yr - 0.02], 0.13, st.timber || C.rail);
  }
  for (const sg of st.signs || []) {
    const F = frameOf(st, sg.wall);
    // (the blue signs: on a thin white-edged board)
    if (sg.key.startsWith('blue')) B.box('trim', F, sg.s0 - 0.03, sg.s1 + 0.03, (sg.out ?? 0) + 0.0, (sg.out ?? 0) + 0.03, st.floor + sg.y0 - 0.03, st.floor + sg.y1 + 0.03, C.white);
    if (sg.key === 'clock') B.box('trim', F, (sg.s0 + sg.s1) / 2 - 0.03, (sg.s0 + sg.s1) / 2 + 0.03, 0, (sg.out ?? 0.1), st.floor + sg.y1 - 0.05, st.floor + sg.y1 + 0.02, C.metal);
    B.decal(F, sg.s0, sg.s1, (sg.out ?? 0) + (sg.key.startsWith('blue') ? 0.035 : sg.key === 'clock' ? 0.1 : 0.02), st.floor + sg.y0, st.floor + sg.y1, sg.key);
  }
  for (const bn of st.benches || []) { const F = frameOf(st, bn.wall); buildBench(B, F, bn.s0, bn.s1, bn.out, ground(F, (bn.s0 + bn.s1) / 2, bn.out + 0.2)); }
  for (const m of st.machines || []) { const F = frameOf(st, m.wall); buildMachine(B, F, m.s, m.out, ground(F, m.s, m.out + 0.2)); }
}

/** Is (x, z) inside a station's outline (its parts on the ground)? */
export const insideStation = (st, x, z) => st.ground.some((r) => pointInRing(r, x, z));

/**
 * Builds the four stations into `scene`. Returns { group, colliders } (no colliders of their own: the walls stand on
 * the registered outlines, js/buildings.js; the benches and machines stand against the walls).
 */
export function buildRhbStations(scene) {
  const root = new THREE.Group();
  root.name = 'RhB stations';
  root.userData.terrain = 'absolute'; // (heights surveyed: main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'none', name: 'RhB stations' }), M = materials();
  for (const st of STATIONS) if (!st.own) buildStation(B, st);
  // (Filisur, far down the valley with its platform roofs: meshes of its own)
  const f = STATIONS.find((st) => st.own), BF = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'none', name: 'RhB station Filisur' });
  buildStation(BF, f);
  const colliders = buildFilisurPlatforms(BF, f, { C, beam: (...a) => beam(BF, ...a), bench: (...a) => buildBench(BF, ...a), machine: (...a) => buildMachine(BF, ...a) });
  // (and Davos Laret, at the other end, as it is being rebuilt: js/laret-station.js)
  const BL = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'none', name: 'RhB station Laret' }), laret = buildLaret(BL, { bench: (...a) => buildBench(BL, ...a), machine: (...a) => buildMachine(BL, ...a) });
  colliders.push(...laret.colliders);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M), ...BF.meshes(M), ...BL.meshes(M));
  for (const m of root.children) if (/ (pool|light)$/.test(m.name)) m.castShadow = false;
  scene.add(root);
  return settled('rhb-stations', { group: root, colliders });
}
