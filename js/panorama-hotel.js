import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import { PANORAMA_HOTEL, floorsFrom, groundOutlines, inner, loggiaOn, onWall, outwardRing, wallFrame, wallStretches } from './panorama-hotel-data.js';

export { PANORAMA_HOTEL };

// The Panorama Hotel on the Promenade rebuilt by hand (js/panorama-hotel-data.js), standing in for its
// swissBUILDINGS3D volume, which the streamed tiles drew as white blocks with the town houses' windows. The slab in
// pale ochre plaster with a window in a white frame per bay; its two fronts of loggias between cream cross walls, the
// balcony fronts red, those of the south-west front's staircase painted in abstract patches of colour; the deep red
// roof edge over them; "PANORAMA hotel" in red on the south-east end and over the entrance on the Promenade, the
// timber canopy there on its red Y-shaped post. Before the slab the café pavilion: red walls, rubble stone and the
// café's windows under a yellow fascia with its name, a hipped roof; the terrace under the striped awning with its glass
// rail over the garage's gate; south of it the garage's deck in concrete with red louvres and a railing, the low wing
// towards the valley. Windows are drawn by the walls' materials from their uv (metres along the wall from its middle,
// metres up the floors' grid). Seven meshes: the two walls, the glass, the two roofs, the trim (one vertex-coloured
// mesh), the decals (one canvas atlas).

excludeBuildings([PANORAMA_HOTEL.exclude]);
// (the player's walls on the surveyed volumes, not on OSM's outline: js/landmarks.js; the terrace and the deck, which
// stand outside OSM's footprint, bring their own colliders below)
SURVEYED_FOOTPRINTS.set(PANORAMA_HOTEL.osm, groundOutlines());

const P = PANORAMA_HOTEL;
const STOREY = P.storey, LINE = P.line;
const BAY = 2.9; // a window's bay along the ochre walls
const LBAY = 3.83; // a loggia's bay (the uv of the loggias' back walls is scaled to it)
// v of a wall: metres up the floors' grid, a floor's top at every multiple of STOREY (LINE at 40 of them); closed walls
// carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 300 * STOREY;
// A window in its storey (m up from the floor's foot) and its half width; the loggias' door and window
const WIN = { lo: 0.9, hi: 2.25, half: 0.6 };
const LOG = { lo: 0.05, hi: 2.3, half: 1.45, split: -0.4 };

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const OCHRE = [0.5, 0.37, 0.17], CREAM = [0.56, 0.53, 0.45];
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.26, 0.255, 0.245], 0.92);
  M.roofPavilion = SIMPLE_SKINS.snowRoof([0.17, 0.12, 0.09], 0.85);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the mean colours, a lit band per floor at night, js/landmark-buildings.js SIMPLE_SKINS)
    M.ochre = SIMPLE_SKINS.windowed([0.46, 0.35, 0.17], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: WIN.half });
    M.loggia = SIMPLE_SKINS.windowed([0.5, 0.48, 0.42], STOREY, LOG.lo / STOREY, LOG.hi / STOREY, 0.9, 0.4, { bay: LBAY, half: LOG.half });
    M.glass = SIMPLE_SKINS.glow([0.08, 0.1, 0.11], 0.1, 0.8, [1.0, 0.8, 0.55], 0.3);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(140, 420), fine = fade(25, 80);
  const glow = nightGlow();
  const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.07, 0.09, 0.105), worldNoise(0.07));
  // The ochre plaster: a window per bay and floor in a white frame with a post in its middle, a sill under it, a blind
  // drawn in some
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.07, lo: WIN.lo - 0.08, hi: WIN.lo } });
    const win = sunk.win;
    const bars = smoothstep(0.04, 0.025, abs(sunk.u));
    const pane = sunk.rect(WIN.half - 0.08, WIN.lo + 0.08, WIN.hi - 0.08).mul(float(1).sub(bars.mul(near))).mul(open);
    const sill = sunk.flat(rect(WIN.half + 0.07, WIN.lo - 0.08, WIN.lo).mul(open).mul(near));
    const wall = mix(vec3(...OCHRE).mul(0.92), vec3(...OCHRE).mul(1.06), worldNoise(0.3)).mul(float(1).sub(smoothstep(0.03, 0.012, fv).mul(fine).mul(0.05)));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.55, id).mul(mix(float(0.35), float(1), step(0.85, id)));
    const blind = step(float(WIN.hi - 0.08).sub(drawn.mul(WIN.hi - WIN.lo - 0.16)), sunk.v).mul(pane).mul(near);
    let c = mix(wall, vec3(0.5, 0.48, 0.44), sill);
    c = mix(c, vec3(0.6, 0.6, 0.57), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.44, 0.4, 0.33), blind);
    sunk.finish(m, c, vec3(0.5, 0.48, 0.44));
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.55);
    // (a hotel: rooms lit here and there in the evening, fewer towards midnight)
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.3)), 17, { share: 0.4, late: 0.1, tone: twoTones([1.0, 0.75, 0.46], [0.95, 0.88, 0.75], 0.75) }).mul(pane).mul(mix(float(1), float(0.45), blind)).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.ochre = m;
  }
  // The loggias' back walls: cream, per bay a balcony door and a window under one white frame, a curtain drawn in some
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { bay, bu, storey, fv, rect } = windowGrid({ bay: LBAY, storey: STOREY, closed: CLOSED, winHalf: LOG.half });
    const opening = rect(LOG.half, LOG.lo, LOG.hi);
    const bars = smoothstep(0.05, 0.03, abs(bu.sub(LOG.split))).max(smoothstep(0.04, 0.025, abs(bu.sub(0.55))).mul(step(LOG.split, bu)))
      .max(smoothstep(0.04, 0.025, abs(fv.sub(0.85))).mul(step(LOG.split, bu)));
    const pane = rect(LOG.half - 0.08, LOG.lo + 0.08, LOG.hi - 0.08).mul(float(1).sub(bars.mul(near)));
    const wall = mix(vec3(...CREAM).mul(0.92), vec3(...CREAM).mul(1.04), worldNoise(0.3));
    const id = hash(bay.mul(29.3).add(storey.mul(71.9)));
    const curtain = step(0.5, id).mul(step(LOG.split, bu)).mul(pane).mul(near).mul(0.8);
    let c = mix(wall, vec3(0.6, 0.6, 0.57), opening);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.55, 0.5, 0.42), curtain);
    m.colorNode = c;
    m.roughnessNode = mix(float(0.92), float(0.15), pane.mul(float(1).sub(curtain)));
    m.metalnessNode = pane.mul(float(1).sub(curtain)).mul(0.5);
    m.emissiveNode = litWindow(bay, storey, 29, { share: 0.45, late: 0.12, tone: twoTones([1.0, 0.74, 0.44], [1.0, 0.86, 0.66], 0.6) }).mul(pane).mul(glow.mul(1.1));
    M.loggia = m;
  }
  // The café's and the pavilion's glass: dark panes, a faint warm glow behind most at night (shut), a few lit
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.75 });
    const cell = hash(floor(U.div(1.5)).mul(13.1).add(floor(V.div(1.6)).mul(7.3)));
    const rail = smoothstep(0.47, 0.49, abs(fract(V.div(1.6)).sub(0.5))).mul(near);
    m.colorNode = mix(mix(vec3(0.04, 0.05, 0.055), vec3(0.11, 0.12, 0.12), cell), vec3(0.5, 0.5, 0.47), rail);
    m.roughnessNode = mix(float(0.1), float(0.6), rail);
    const lit = step(0.8, cell).mul(0.8).add(0.12);
    m.emissiveNode = vec3(1.0, 0.8, 0.56).mul(lit).mul(float(1).sub(rail)).mul(glow.mul(0.6));
    M.glass = m;
  }
  return M;
}

// --- The lettering, the painted balcony fronts, stone, stripes and rails: one canvas atlas ------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  ...Object.fromEntries([...Array(8)].map((_, i) => [`mosaic${i}`, [(i % 4) * 256, Math.floor(i / 4) * 72, 252, 68]])),
  band: [0, 148, 1024, 64], // "PANORAMA CAFE RESTAURANT" on the pavilion's fascia (10.4 × 0.65 m)
  hotel: [0, 216, 512, 168], // "PANORAMA hotel" (7.3 × 2.5 m on the end, 5.6 × 1.9 m over the entrance)
  stone: [512, 216, 256, 168], // rubble stone (a tile of ~2.4 × 1.6 m)
  awning: [768, 216, 128, 168], // the awning's stripes (a tile of 1.6 m)
  glassRail: [896, 216, 128, 84], // the terrace's glass rail (1.6 × 1.05 m)
  rail: [896, 302, 128, 84], // the deck's steel railing (1.6 × 1.1 m)
  louvre: [0, 388, 128, 98], // the garage's red louvres (2.6 × 2 m)
  gate: [132, 388, 200, 96], // the garage's gate under the terrace (5.6 × 2.7 m)
  entrance: [336, 388, 184, 120], // the hotel's doors (4.4 × 2.85 m)
  menu: [524, 388, 72, 100] // the café's menu case (1 × 1.4 m)
};

// A small deterministic random sequence (the painted fronts look the same on every load)
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  const PAL = ['#f2c21b', '#d8261c', '#2c5fd6', '#f08a1c'];
  const ink = '#3a1a10';
  // The painted fronts: eight free compositions of patches in yellow, red, blue and orange with dark outlines, after
  // the kinds on the photos (ovals in rings, a checkerboard, blocks, a zigzag, linked circles, waves, triangles)
  const shapes = [
    (w, h) => { for (let i = 0; i < 4; i++) { const x = w * (0.13 + i * 0.25); for (let k = 3; k > 0; k--) { g.fillStyle = PAL[(i + k) % 4]; g.beginPath(); g.ellipse(x, h / 2, k * w * 0.045, k * h * 0.16, 0, 0, Math.PI * 2); g.fill(); g.stroke(); } } },
    (w, h) => { const n = 12, m = 4; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { g.fillStyle = PAL[(i * 3 + j * 2 + (i % 2)) % 4]; g.fillRect(i * w / n, j * h / m, w / n, h / m); g.strokeRect(i * w / n, j * h / m, w / n, h / m); } },
    (w, h, r) => { g.fillStyle = PAL[0]; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { g.fillStyle = PAL[1 + (i % 3)]; const x = r() * w * 0.85, ww = w * (0.12 + r() * 0.2); g.fillRect(x, h * (0.1 + r() * 0.3), ww, h * (0.3 + r() * 0.5)); g.strokeRect(x, h * 0.1, ww, h * 0.6); } },
    (w, h) => { g.fillStyle = PAL[2]; g.fillRect(0, 0, w, h); g.fillStyle = PAL[0]; g.beginPath(); g.moveTo(0, h * 0.7); for (let i = 0; i <= 16; i++) g.lineTo(i * w / 16, i % 2 ? h * 0.15 : h * 0.75); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.stroke(); g.fillStyle = PAL[1]; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 16; i++) g.lineTo(i * w / 16, i % 2 ? h * 0.55 : h * 0.95); g.lineTo(w, h); g.fill(); },
    (w, h) => { g.fillStyle = PAL[2]; g.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) { g.fillStyle = PAL[i % 2 ? 0 : 3]; g.beginPath(); g.arc(w * (0.08 + i * 0.14), h / 2, h * 0.42, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = PAL[1]; g.beginPath(); g.arc(w * (0.08 + i * 0.14), h / 2, h * 0.16, 0, Math.PI * 2); g.fill(); } },
    (w, h) => { g.fillStyle = PAL[0]; g.fillRect(0, 0, w, h); for (let k = 4; k > 0; k--) { g.fillStyle = PAL[k % 4]; g.beginPath(); g.ellipse(w / 2, h / 2, k * w * 0.11, k * h * 0.11, 0, 0, Math.PI * 2); g.fill(); g.stroke(); } g.fillStyle = PAL[2]; g.fillRect(0, 0, w * 0.08, h); g.fillRect(w * 0.92, 0, w * 0.08, h); },
    (w, h) => { for (let j = 0; j < 3; j++) { g.fillStyle = PAL[j]; g.beginPath(); g.moveTo(0, h * j / 3); for (let i = 0; i <= 24; i++) g.lineTo(i * w / 24, h * (j / 3 + 0.12 * Math.sin(i * 0.9 + j))); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.stroke(); } },
    (w, h) => { const n = 9; for (let i = 0; i < n; i++) { const x0 = i * w / n, x1 = (i + 1) * w / n; g.fillStyle = PAL[i % 4]; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x1, 0); g.lineTo(x0, h); g.fill(); g.stroke(); g.fillStyle = PAL[(i + 2) % 4]; g.beginPath(); g.moveTo(x1, 0); g.lineTo(x1, h); g.lineTo(x0, h); g.fill(); g.stroke(); } }
  ];
  shapes.forEach((draw, i) => cell(`mosaic${i}`, (w, h) => {
    g.fillStyle = PAL[1]; g.fillRect(0, 0, w, h);
    g.strokeStyle = ink; g.lineWidth = 2;
    draw(w, h, rng(7 + i * 31));
    g.lineWidth = 4; g.strokeRect(1, 1, w - 2, h - 2);
  }));
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // The pavilion's name: dark green capitals on the yellow fascia (the fascia itself is the trim's)
  cell('band', (w, h) => {
    g.font = `bold ${Math.round(h * 0.78)}px Helvetica, Arial, sans-serif`;
    g.lineWidth = 4; g.strokeStyle = 'rgba(240,232,190,0.9)'; g.fillStyle = '#17553a';
    for (const [t, x] of [['PANORAMA', 0.17], ['CAFE', 0.45], ['RESTAURANT', 0.77]]) { g.strokeText(t, w * x, h * 0.54, w * 0.34); g.fillText(t, w * x, h * 0.54, w * 0.34); }
  });
  // "PANORAMA hotel": slanted red serif capitals with a dark edge, "hotel" under them
  cell('hotel', (w, h) => {
    g.save(); g.translate(w / 2, h * 0.38); g.transform(1, 0, -0.22, 1, 0, 0);
    g.font = `bold ${Math.round(h * 0.56)}px Georgia, 'Times New Roman', serif`;
    g.lineWidth = 6; g.strokeStyle = '#4a0a08'; g.fillStyle = '#e3241e';
    g.strokeText('PANORAMA', 0, 0, w - 30); g.fillText('PANORAMA', 0, 0, w - 30);
    g.restore();
    g.font = `bold ${Math.round(h * 0.24)}px Helvetica, Arial, sans-serif`;
    g.lineWidth = 4; g.strokeStyle = '#4a0a08'; g.fillStyle = '#e3241e';
    g.strokeText('hotel', w * 0.62, h * 0.82); g.fillText('hotel', w * 0.62, h * 0.82);
  });
  // rubble stone: grey-brown stones in a light mortar
  cell('stone', (w, h) => {
    g.fillStyle = '#9a9384'; g.fillRect(0, 0, w, h);
    const r = rng(91);
    for (let y = 0; y < h; y += 19) {
      for (let x = -r() * 20; x < w; x += 26 + r() * 18) {
        const sw = 22 + r() * 18, sh = 14 + r() * 7, t = r();
        g.fillStyle = `rgb(${Math.round(110 + t * 70)},${Math.round(100 + t * 62)},${Math.round(84 + t * 50)})`;
        g.beginPath(); g.ellipse(x + sw / 2, y + sh / 2 + 2, sw / 2, sh / 2, (r() - 0.5) * 0.4, 0, Math.PI * 2); g.fill();
      }
    }
  });
  // the awning: orange, brown and cream stripes
  cell('awning', (w, h) => {
    const cols = ['#d97a1e', '#7a3f16', '#efe2bd', '#7a3f16'];
    for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.fillRect(i * w / 8, 0, w / 8 + 1, h); }
  });
  // the terrace's glass rail: a pale pane, its cap and its posts
  cell('glassRail', (w, h) => {
    g.fillStyle = 'rgba(190,210,215,0.3)'; g.fillRect(0, 6, w, h - 6);
    g.fillStyle = '#5c6266'; g.fillRect(0, 0, w, 7); g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
  });
  // the steel railing: a top and a foot rail, posts at its ends, bars between
  cell('rail', (w, h) => {
    g.fillStyle = '#4b5052';
    g.fillRect(0, 0, w, 6); g.fillRect(0, h - 10, w, 4); g.fillRect(0, 0, 5, h); g.fillRect(w - 5, 0, 5, h);
    for (let x = 12; x < w - 8; x += 13) g.fillRect(x, 6, 3, h - 12);
  });
  cell('louvre', (w, h) => {
    g.fillStyle = '#5a1810'; g.fillRect(0, 0, w, h);
    for (let y = 4; y < h - 4; y += 9) { g.fillStyle = '#a8331f'; g.fillRect(3, y, w - 6, 6); g.fillStyle = '#d0563a'; g.fillRect(3, y, w - 6, 2); }
  });
  // the garage's gate: a dark opening, the ceiling's lights, a car's back in it
  cell('gate', (w, h) => {
    g.fillStyle = '#5f5a50'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#121314'; g.fillRect(6, 6, w - 12, h - 6);
    g.fillStyle = '#d8d6c8'; for (let x = 30; x < w - 20; x += 50) g.fillRect(x, 12, 18, 3);
    g.fillStyle = '#c9c9c4'; g.fillRect(w * 0.18, h * 0.5, w * 0.3, h * 0.42);
    g.fillStyle = '#2d2f33'; g.fillRect(w * 0.2, h * 0.54, w * 0.26, h * 0.14);
  });
  // the hotel's doors: glass doors in a light frame with "HOTELEINGANG" over them, the red timber wall beside them
  cell('entrance', (w, h) => {
    g.fillStyle = '#7c1c18'; g.fillRect(0, 0, w, h);
    for (let x = w * 0.52; x < w; x += 7) { g.fillStyle = '#6a1613'; g.fillRect(x, 0, 2, h); }
    g.fillStyle = '#d9d6cc'; g.fillRect(0, h * 0.06, w * 0.5, h * 0.94);
    g.fillStyle = '#26323a'; g.fillRect(w * 0.03, h * 0.28, w * 0.2, h * 0.72); g.fillRect(w * 0.27, h * 0.28, w * 0.2, h * 0.72);
    g.fillStyle = '#3a3226'; g.font = `bold ${Math.round(h * 0.11)}px Helvetica, Arial, sans-serif`; g.fillText('HOTELEINGANG', w * 0.25, h * 0.17, w * 0.46);
    g.fillStyle = '#e9e2cf'; g.fillRect(w * 0.64, h * 0.3, w * 0.24, h * 0.34);
    g.fillStyle = '#3b3f42'; g.fillRect(w * 0.66, h * 0.32, w * 0.2, h * 0.3);
  });
  cell('menu', (w, h) => {
    g.fillStyle = '#3d2a1a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#efe6cf'; g.fillRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#6b5a44'; for (let y = 16; y < h - 12; y += 8) g.fillRect(10, y, w - 20 - (y % 3) * 6, 3);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  cream: CREAM, ochre: OCHRE, front: [0.45, 0.1, 0.055], edge: [0.36, 0.085, 0.05], slab: [0.55, 0.52, 0.46],
  pavilion: [0.3, 0.055, 0.06], fascia: [0.6, 0.5, 0.1], stone: [0.36, 0.33, 0.28], white: [0.62, 0.62, 0.6], yellow: [0.62, 0.48, 0.06],
  sill: [0.32, 0.07, 0.06], concrete: [0.27, 0.27, 0.26], band: [0.34, 0.33, 0.3], base: [0.45, 0.42, 0.35], paving: [0.3, 0.28, 0.25],
  timber: [0.22, 0.14, 0.08], post: [0.34, 0.05, 0.04], steel: [0.12, 0.125, 0.13], sign: [0.75, 0.75, 0.72], cap: [0.4, 0.39, 0.36]
};

/** A wall's point in the world: s along it, `o` out of it, y up */
const at = (F, s, y, o = 0) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };

/** The highest and lowest ground along a wall, a step before it */
function groundAlong(F) {
  let hi = -Infinity, lo = Infinity;
  for (let s = 0; s <= F.len + 0.01; s += Math.max(0.5, F.len / Math.ceil(F.len / 2))) {
    const y = groundHeight(...onWall(F, Math.min(s, F.len), 0.5));
    hi = Math.max(hi, y); lo = Math.min(lo, y);
  }
  return { hi, lo };
}

/** The foot of the lowest floor whose window clears `y` (the floors' grid from LINE) */
const firstFloorOver = (y) => LINE - STOREY * Math.floor((LINE - y + WIN.lo) / STOREY);

/** A plastered stretch s0–s1 of a wall from y0 to y1, with windows or closed, on the floors' grid */
function plaster(B, F, s0, s1, y0, y1, windows, bucket = 'ochre') {
  if (y1 - y0 < 0.01 || s1 - s0 < 0.01) return;
  const mid = (s0 + s1) / 2, v = (y) => y - LINE + UP - (windows ? 0 : CLOSED);
  B.quad(bucket, at(F, s0, y0), at(F, s1, y0), at(F, s1, y1), at(F, s0, y1),
    [[s0 - mid, v(y0)], [s1 - mid, v(y0)], [s1 - mid, v(y1)], [s0 - mid, v(y1)]], { half: windows ? (s1 - s0) / 2 : 0 });
}

/** An ochre wall from the base up to `top`, its windows from the first floor over the ground (or `foot`) up to the
 *  last floor whose window stays `under` m below `top`; `stretches` cut it into parts with and without windows */
function ochreWall(B, F, top, { foot = -Infinity, stretches = [{ from: 0, to: F.len, windows: true }], base = P.base } = {}) {
  const from = firstFloorOver(Math.max(groundAlong(F).hi + 0.25, foot + 0.25));
  // (the floor whose window still fits under the roof edge)
  let to = from;
  while (to + STOREY <= Math.min(LINE, top - 0.3) + 0.01 && to + WIN.hi < top - 0.3) to += STOREY;
  for (const st of stretches) {
    const windows = st.windows && st.to - st.from >= 1.8 && to > from;
    if (!windows) { plaster(B, F, st.from, st.to, base, top, false); continue; }
    plaster(B, F, st.from, st.to, base, from, false);
    plaster(B, F, st.from, st.to, from, to, true);
    plaster(B, F, st.from, st.to, to, top, false);
  }
}

/** A quad turned to face away from `centre` ([x, y, z]) */
function outQuad(B, bucket, a, b, c, d, centre, uvs, opt) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const m = [(a[0] + c[0]) / 2 - centre[0], (a[1] + c[1]) / 2 - centre[1], (a[2] + c[2]) / 2 - centre[2]];
  if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0) B.quad(bucket, a, b, c, d, uvs, opt);
  else B.quad(bucket, a, d, c, b, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], opt);
}
/** A triangle turned to face up (a roof's) */
function upTri(B, bucket, a, b, c) {
  const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
  const t = up ? [a, b, c] : [a, c, b];
  B.tri(bucket, t[0], t[1], t[2], t.map((p) => [p[0], p[2]]));
}

/** The uv of a part of an atlas cell (u0–u1, v0–v1 of it, v from its foot) */
function cellUV(B, key, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
  const [ax, ay, aw, ah] = B.atlas[key], [W, H] = B.atlasSize;
  const U = (f) => (ax + aw * f) / W, V = (f) => 1 - (ay + ah * (1 - f)) / H;
  return [[U(u0), V(v0)], [U(u1), V(v0)], [U(u1), V(v1)], [U(u0), V(v1)]];
}
/** A decal on a wall (s0–s1, y0–y1, `o` before it) from a part of its cell; `back`: also facing into the wall */
function decal(B, F, s0, s1, o, y0, y1, key, { u = [0, 1], v = [0, 1], back = false } = {}) {
  const uvs = cellUV(B, key, u[0], u[1], v[0], v[1]);
  B.quad('decal', at(F, s0, y0, o), at(F, s1, y0, o), at(F, s1, y1, o), at(F, s0, y1, o), uvs);
  if (back) B.quad('decal', at(F, s1, y0, o), at(F, s0, y0, o), at(F, s0, y1, o), at(F, s1, y1, o), [uvs[1], uvs[0], uvs[3], uvs[2]]);
}
/** A cell tiled along a wall in tiles of about `tile` m (whole tiles fitted to the stretch) */
function tiled(B, F, s0, s1, o, y0, y1, key, tile, opt) {
  const n = Math.max(1, Math.round((s1 - s0) / tile)), w = (s1 - s0) / n;
  for (let i = 0; i < n; i++) decal(B, F, s0 + i * w, s0 + (i + 1) * w, o, y0, y1, key, opt);
}

// The slab: its walls (the ochre ones with their windows, the loggias' fronts), the roof edge, the roof and what
// stands on it
function buildSlab(B) {
  const ring = outwardRing(P.slab.ring), top = P.slab.top;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const L = loggiaOn(a, b);
    if (L) { buildLoggias(B, F, L); continue; }
    ochreWall(B, F, top, { stretches: wallStretches(a, b) });
    B.box('trim', F, -0.05, F.len + 0.05, -0.3, 0.06, top - 0.1, top + 0.12, C.cap);
  }
  flatRoof(B, ring, top);
  // the chimneys and the lift's housing (on the photos over the loggias' front)
  const F = wallFrame(P.loggias[0].a, P.loggias[0].b);
  for (const s of [9.3, 15.6]) B.box('trim', F, s - 0.45, s + 0.45, -4.6, -3.8, top, top + 1.4, C.ochre, { top: 'roof' });
  B.box('trim', F, 3.0, 6.2, -9.0, -6.2, top, top + 2.2, C.ochre, { top: 'roof' });
}

// A front of loggias: the cream back walls with their doors and windows `depth` m in, the cross walls, the floors'
// slabs, the red balcony fronts (painted ones with a panel from the atlas), the deep red roof edge over them; under the
// lowest floor the plain wall
function buildLoggias(B, F, L) {
  const D = P.depth, top = P.slab.top, floors = floorsFrom(L.from), y0 = floors[0];
  const w = F.len / L.bays, k = LBAY / w;
  // under the loggias: the ochre wall (behind the pavilion on the south-west, over the wing on the south-east)
  ochreWall(B, F, y0, { foot: y0 - STOREY * 2 });
  // the back wall: its uv scaled so that the material's bays lie between the cross walls
  const mid = F.len / 2, shift = L.bays % 2 ? 0 : LBAY / 2;
  const v = (y) => y - LINE + UP;
  B.quad('loggia', at(F, 0, y0, -D), at(F, F.len, y0, -D), at(F, F.len, LINE, -D), at(F, 0, LINE, -D),
    [[-mid * k + shift, v(y0)], [mid * k + shift, v(y0)], [mid * k + shift, v(LINE)], [-mid * k + shift, v(LINE)]], { half: 99 });
  // the roof edge over the loggias (its underside the top floor's ceiling)
  B.box('trim', F, 0, F.len, -D - 0.02, 0.05, LINE, top - 0.1, C.edge);
  B.box('trim', F, -0.05, F.len + 0.05, -0.3, 0.08, top - 0.1, top + 0.12, C.cap);
  // the cross walls
  for (let j = 0; j <= L.bays; j++) {
    const s = j * w, h = j === 0 || j === L.bays ? 0.3 : 0.13;
    B.box('trim', F, Math.max(0, s - h), Math.min(F.len, s + h), -D, 0.02, y0 - 0.2, LINE, C.cream);
  }
  floors.forEach((y, fi) => {
    B.box('trim', F, 0, F.len, -D, 0, y - 0.22, y, C.slab);
    for (let j = 0; j < L.bays; j++) {
      const s0 = j * w + 0.13, s1 = (j + 1) * w - 0.13;
      B.box('trim', F, s0, s1, -0.14, 0, y, y + 1.05, C.front);
      B.box('trim', F, s0, s1, -0.12, -0.06, y + 1.05, y + 1.1, C.steel);
      if (j < (L.painted[fi] || 0)) decal(B, F, s0 + 0.04, s1 - 0.04, 0.02, y + 0.06, y + 1.0, `mosaic${(fi * 3 + j * 5) % 8}`);
    }
  });
}

// The pavilion: its fronts on the Promenade, the garden and the terrace (red walls, stone, the café's windows, the
// entrance) under the yellow fascia, the bulge towards the valley in ochre; the hipped roof
function buildPavilion(B) {
  const V = P.pavilion, ring = outwardRing(V.ring), [f0, f1] = V.fascia;
  const fronts = [V.street, V.west, V.south];
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05 || inner('pavilion', a, b)) continue;
    const front = fronts.find((f) => (near(f.a, a) && near(f.b, b)) || (near(f.a, b) && near(f.b, a)));
    if (front) buildFront(B, wallFrame(front.a, front.b), front, front === V.street);
    else {
      // the bulge: two floors under the café's level towards the valley, ochre with windows
      ochreWall(B, F, f0);
      B.box('trim', F, 0, F.len, 0, 0.12, f0 - 0.5, f0, C.edge);
    }
    // the fascia round the pavilion, deep and yellow
    B.box('trim', F, -0.02, F.len + 0.02, 0, V.overhang, f0, f1, C.fascia, { top: 'roofPavilion' });
  }
  // The name on the fascia over the Promenade
  const S = wallFrame(V.street.a, V.street.b);
  decal(B, S, V.street.name[0], V.street.name[1], V.overhang + 0.02, f0 + 0.12, f1 - 0.12, 'band');
  // The hipped roof over the café's rectangle (H, P1 on the Promenade, P2 at the terrace, R on the slab's front): its
  // eaves out by the overhang but on the slab's side, its ridge along the middle
  const [H, P1] = V.hip.nw, P2 = V.hip.se;
  const ue = [H[0] - P1[0], H[1] - P1[1]], us = [P2[0] - P1[0], P2[1] - P1[1]];
  const le = Math.hypot(...ue), ls = Math.hypot(...us);
  const e = [ue[0] / le, ue[1] / le], s = [us[0] / ls, us[1] / ls];
  const pt = (pe, ps, y) => [P1[0] + e[0] * pe + s[0] * ps, y, P1[1] + e[1] * pe + s[1] * ps];
  const o = V.overhang, eave = V.eave, half = ls / 2;
  const c00 = pt(-o, -o, eave), c10 = pt(le, -o, eave), c11 = pt(le, ls + o, eave), c01 = pt(-o, ls + o, eave);
  const r0 = pt(half, half, V.top), r1 = pt(le - half, half, V.top);
  upTri(B, 'roofPavilion', c00, c10, r1); upTri(B, 'roofPavilion', c00, r1, r0); // the north-west slope
  upTri(B, 'roofPavilion', c01, r0, r1); upTri(B, 'roofPavilion', c01, r1, c11); // the south-east slope
  upTri(B, 'roofPavilion', c00, r0, c01); // the hip on the garden's side
  upTri(B, 'roofPavilion', c10, c11, r1); // the hip towards the slab
  // the bulge's flat roof at the eaves
  const R = pt(le, ls, eave), P3 = V.ring[3], P4 = V.ring[4], P5 = V.ring[5], I = V.ring[6];
  flatRoof(B, [P3, P4, P5, I, [R[0], R[2]]], eave, { bucket: 'roofPavilion' });
}

// A front of the pavilion cut into its stretches between the café's floor and the fascia; under the floor its plinth
function buildFront(B, F, front, street) {
  const y0 = P.promenade, y1 = P.pavilion.fascia[0], h = y1 - y0;
  for (const [s0, s1, kind] of front.parts) {
    const t1 = Math.min(s1, F.len);
    // the plinth under the café's floor (on the garden's side the ground falls)
    B.quad('trim', at(F, s0, P.base), at(F, t1, P.base), at(F, t1, y0), at(F, s0, y0), undefined, { colour: C.base });
    if (kind === 'red' || kind === 'pier') {
      B.quad('trim', at(F, s0, y0), at(F, t1, y0), at(F, t1, y1), at(F, s0, y1), undefined, { colour: C.pavilion });
      if (kind === 'pier') { B.box('trim', F, s0 + 0.35, t1 - 0.35, 0, 0.22, y0 + 2.0, y0 + 2.9, C.sign); continue; }
      const n = Math.max(1, Math.round((t1 - s0) / 2.2)), step = (t1 - s0) / n;
      for (let j = 0; j < n; j++) {
        const m = s0 + step * (j + 0.5);
        B.box('trim', F, m - 0.62, m + 0.62, 0, 0.05, y0 + 0.75, y0 + 2.75, C.white);
        B.quad('glass', at(F, m - 0.52, y0 + 0.85, 0.06), at(F, m + 0.52, y0 + 0.85, 0.06), at(F, m + 0.52, y0 + 2.65, 0.06), at(F, m - 0.52, y0 + 2.65, 0.06),
          [[0, 0], [1.04, 0], [1.04, 1.8], [0, 1.8]]);
      }
    } else if (kind === 'stone') {
      B.quad('trim', at(F, s0, y0), at(F, t1, y0), at(F, t1, y1), at(F, s0, y1), undefined, { colour: C.stone });
      // whole tiles fitted along the stretch, rows from the floor up (the top row cut)
      const n = Math.max(1, Math.round((t1 - s0) / 2.4)), tw = (t1 - s0) / n, th = tw * ATLAS.stone[3] / ATLAS.stone[2];
      for (let y = y0; y < y1 - 0.01; y += th) {
        const yt = Math.min(y1, y + th);
        tiled(B, F, s0, t1, 0.02, y, yt, 'stone', tw, { v: [0, (yt - y) / th] });
      }
      if (street && t1 - s0 > 3) decal(B, F, s0 + 1.4, s0 + 2.4, 0.04, y0 + 1.0, y0 + 2.4, 'menu');
      if (!street) {
        // (a small window in the stone on the garden's side)
        const m = (s0 + t1) / 2;
        B.box('trim', F, m - 0.5, m + 0.5, 0, 0.06, y0 + 1.1, y0 + 2.4, C.white);
        B.quad('glass', at(F, m - 0.4, y0 + 1.2, 0.07), at(F, m + 0.4, y0 + 1.2, 0.07), at(F, m + 0.4, y0 + 2.3, 0.07), at(F, m - 0.4, y0 + 2.3, 0.07), [[0, 0], [0.8, 0], [0.8, 1.1], [0, 1.1]]);
      }
    } else {
      // the café's windows or the entrance: glass from a low sill up to the fascia, posts between the panes
      const entrance = kind === 'entrance', sill = entrance ? 0.05 : 0.45;
      B.box('trim', F, s0, t1, 0, 0.08, y0, y0 + sill, entrance ? C.yellow : C.sill);
      B.quad('glass', at(F, s0, y0 + sill), at(F, t1, y0 + sill), at(F, t1, y1), at(F, s0, y1), [[s0, sill], [t1, sill], [t1, h], [s0, h]]);
      const gap = entrance ? 0.95 : street ? 1.55 : 2.4, wide = entrance ? 0.06 : street ? 0.06 : 0.16;
      const colour = entrance ? C.yellow : street ? C.white : C.cream;
      const n = Math.max(1, Math.round((t1 - s0) / gap));
      for (let j = 0; j <= n; j++) {
        const s = s0 + (t1 - s0) * j / n;
        B.box('trim', F, Math.max(s0, s - wide), Math.min(t1, s + wide), 0, entrance ? 0.1 : street ? 0.08 : 0.3, y0 + sill, y1, colour);
      }
      if (entrance) B.box('trim', F, s0, t1, 0, 0.1, y0 + 2.45, y0 + 2.55, C.yellow);
      else B.box('trim', F, s0, t1, 0, 0.06, y1 - 0.08, y1, colour);
    }
  }
}

// The terrace: its concrete walls over the garage's gate, the deck on the café's floor, the glass rail, the awning
function buildTerrace(B) {
  const T = P.terrace, ring = outwardRing(T.ring), y = T.deck;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05 || inner('terrace', a, b)) continue;
    B.quad('trim', at(F, 0, P.base), at(F, F.len, P.base), at(F, F.len, y), at(F, 0, y), undefined, { colour: C.base });
    B.box('trim', F, -0.05, F.len + 0.05, -0.1, 0.06, y - 0.25, y + 0.05, C.cap);
    tiled(B, F, 0, F.len, -0.05, y, y + T.rail, 'glassRail', 1.6, { back: true });
  }
  flatRoof(B, ring, y + 0.04, { bucket: 'trim', colour: C.paving });
  // the gate in the south-east wall, where the drive under the terrace lies lowest
  const Gt = T.gate, G = wallFrame(Gt.a, Gt.b), foot = groundHeight(...onWall(G, Gt.at, 0.8)) - 0.05;
  decal(B, G, Gt.at - Gt.w / 2, Gt.at + Gt.w / 2, 0.03, foot, Math.min(y - 0.4, foot + Gt.h), 'gate');
  // The awning: from under the fascia out over the terrace, its front edge on the survey's roof; along the garden's
  // front over the terrace's strip (and its corner), along the café's south-east front over the deck
  const [hi, lo] = T.awning, V = P.pavilion;
  const W = wallFrame(V.west.a, V.west.b), Sf = wallFrame(V.south.a, V.south.b);
  const strip = Math.hypot(T.ring[2][0] - V.west.a[0], T.ring[2][1] - V.west.a[1]);
  awning(B, W, strip, W.len + 3.9, 2.6, hi, lo);
  awning(B, Sf, 0, Sf.len - 0.15, 3.85, hi, lo);
}

/** A striped awning along a wall: s0–s1, `out` m deep, from `hi` at the wall to `lo` at its front, a valance under it */
function awning(B, F, s0, s1, out, hi, lo) {
  const n = Math.max(1, Math.round((s1 - s0) / 1.6)), w = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    const a = s0 + i * w, b = a + w;
    const uvs = cellUV(B, 'awning');
    B.quad('decal', at(F, a, lo, out), at(F, b, lo, out), at(F, b, hi, 0.05), at(F, a, hi, 0.05), uvs);
    B.quad('decal', at(F, b, lo, out), at(F, a, lo, out), at(F, a, hi, 0.05), at(F, b, hi, 0.05), [uvs[1], uvs[0], uvs[3], uvs[2]]);
    decal(B, F, a, b, out + 0.01, lo - 0.28, lo, 'awning', { v: [0.8, 1], back: true });
  }
}

// The garage's deck and the wing's terrace: concrete walls (a lighter band on top), red louvres, the railing; the deck
// a car park
function buildDeck(B, id, ringIn, top, rail, louvres = null) {
  const ring = outwardRing(ringIn);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05 || inner(id, a, b)) continue;
    B.quad('trim', at(F, 0, P.base), at(F, F.len, P.base), at(F, F.len, top - 1.7), at(F, 0, top - 1.7), undefined, { colour: C.concrete });
    B.box('trim', F, -0.02, F.len + 0.02, 0, 0.18, top - 1.7, top, C.band, { top: 'trim' });
    tiled(B, F, 0, F.len, 0.1, top, top + rail, 'rail', 1.6, { back: true });
  }
  flatRoof(B, ring, top, { bucket: 'roof' });
  if (louvres) {
    const F = wallFrame(louvres.a, louvres.b);
    for (const s of louvres.at) decal(B, F, s - louvres.w / 2, s + louvres.w / 2, 0.03, louvres.y0, louvres.y1, 'louvre');
  }
}

// The low wing towards the valley: concrete up to the deck, ochre with windows over it, the roof
function buildWing(B, w) {
  const ring = outwardRing(w.ring), deck = P.deck.top;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05 || inner(w.id, a, b)) continue;
    B.quad('trim', at(F, 0, P.base), at(F, F.len, P.base), at(F, F.len, deck), at(F, 0, deck), undefined, { colour: C.concrete });
    ochreWall(B, F, w.top, { foot: deck, base: deck });
    B.box('trim', F, -0.05, F.len + 0.05, -0.25, 0.06, w.top - 0.12, w.top + 0.1, C.cap);
  }
  flatRoof(B, ring, w.top);
}

// The signs and the entrance on the Promenade: the doors, the timber canopy, the red Y-shaped post
function buildEntrance(B) {
  for (const s of P.signs) decal(B, wallFrame(s.a, s.b), s.at, s.at + s.w, 0.05, s.y0, s.y1, 'hotel');
  const E = P.entrance, F = wallFrame(E.a, E.b), y0 = P.promenade, K = E.canopy, Q = E.post;
  decal(B, F, E.doors[0], E.doors[1], 0.03, y0, y0 + 2.85, 'entrance');
  B.box('trim', F, K.from, K.to, 0, K.out, K.y0, K.y1, C.timber);
  B.box('trim', F, K.from - 0.05, K.to + 0.05, -0.05, K.out + 0.05, K.y1, K.y1 + 0.08, C.cap, { top: 'roof' });
  // the post: a stem from the pavement to the fork, two arms out to the canopy's front corners of its middle
  B.box('trim', F, Q.s - 0.16, Q.s + 0.16, Q.o - 0.16, Q.o + 0.16, y0 - 0.3, Q.fork, C.post);
  for (const d of [-1, 1]) beam(B, F, [Q.s, Q.o, Q.fork - 0.1], [Q.s + d * Q.spread, Q.o, K.y0 + 0.02], 0.13, C.post);
}

/** A square beam between two points of a wall's frame ([s, o, y]), `r` m each side of its axis */
function beam(B, F, p0, p1, r, colour) {
  const W = (p) => at(F, p[0], p[2], p[1]);
  const a = W(p0), b = W(p1), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  const t = d.map((x) => x / l), n = [F.n[0], 0, F.n[1]];
  const q = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]];
  const ql = Math.hypot(...q), side = q.map((x) => x / ql);
  const c = (p, i, j) => [p[0] + n[0] * r * i + side[0] * r * j, p[1] + n[1] * r * i + side[1] * r * j, p[2] + n[2] * r * i + side[2] * r * j];
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (const [i0, j0, i1, j1] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]) {
    outQuad(B, 'trim', c(a, i0, j0), c(a, i1, j1), c(b, i1, j1), c(b, i0, j0), mid, undefined, { colour });
  }
}

/** The colliders the module brings: the walls of the terrace and the deck that stand free (outside OpenStreetMap's
 *  footprint, whose walls are js/buildings.js') and the canopy's post, at world heights (baseY set, so liftColliders
 *  leaves them be) */
export function colliderBoxes() {
  const out = [];
  const walls = (id, ring, top) => {
    const R = outwardRing(ring);
    for (let i = 0; i < R.length; i++) {
      const a = R[i], b = R[(i + 1) % R.length], F = wallFrame(a, b);
      if (F.len < 0.3 || inner(id, a, b)) continue;
      out.push({ a, b, y0: groundAlong(F).lo - 0.5, y1: top });
    }
  };
  walls('terrace', P.terrace.ring, P.terrace.deck + P.terrace.rail);
  walls('deck', P.deck.ring, P.deck.top + P.deck.rail);
  const E = P.entrance, F = wallFrame(E.a, E.b), Q = E.post;
  out.push({ a: onWall(F, Q.s - 0.2, Q.o), b: onWall(F, Q.s + 0.2, Q.o), y0: P.promenade - 0.5, y1: E.canopy.y0 });
  return out;
}

/**
 * Builds the Panorama Hotel into `scene`. Returns { group, colliders }: the terrace's and the deck's walls and the
 * canopy's post (the slab, the pavilion and the wings stand on their registered outlines, js/buildings.js).
 */
export function buildPanoramaHotel(scene) {
  const root = new THREE.Group();
  root.name = 'Panorama Hotel';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['ochre', 'loggia'], name: 'Panorama Hotel' }), M = materials();
  buildSlab(B);
  buildPavilion(B);
  buildTerrace(B);
  buildDeck(B, 'deck', P.deck.ring, P.deck.top, P.deck.rail, P.deck.louvres);
  for (const w of P.wings) {
    if (w.terrace) buildDeck(B, w.id, w.ring, w.top, P.deck.rail);
    else buildWing(B, w);
  }
  buildEntrance(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);

  const colliders = [];
  for (const { a, b, y0, y1 } of colliderBoxes()) {
    const F = wallFrame(a, b), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, hx = F.len / 2, hz = 0.2;
    const cs = F.u[0], sn = -F.u[1]; // (the box's long axis in the world: (cs, −sn), js/buildings.js)
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } });
  }
  return settled('panorama-hotel', { group: root, colliders });
}
