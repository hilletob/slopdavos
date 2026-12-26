import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { float, mix, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, worldNoise } from './building-kit.js';
import {
  HERZ_JESU, apseWalls, decals, footprints, forecourtWalls, groundAlong, onForecourt, onWall, rectWalls, roofHeight, toWorld,
  wallFrame, wallSegments, wallTop, wingRoofY, wingWalls
} from './herz-jesu-data.js';

export { HERZ_JESU };

// The Herz-Jesu-Kirche rebuilt by hand (js/herz-jesu-data.js), standing in for its five swissBUILDINGS3D volumes, which
// the streamed tiles drew as white blocks with the town houses' windows: the nave in cream-sand roughcast under its big
// slate roof with deep timber eaves on purlin ends, the east gable with the white sgraffito frieze under its rakes, the
// line and the monograms over its foot and the round window in its dotted ring; before it the porch with its own little
// roof, its front white diamonds on grey round the round-arched timber door and its fanlight, granite steps up to it;
// the polygonal apse at the west end; the tall square tower of grey rubble with a round-arched sound opening on each
// side under its saddle roof and the cross; the low wing round the tower's foot under a lean-to. Five meshes: the
// walls (roughcast), the roofs (white in winter where they face up), the trim (one vertex-coloured mesh: plinths, eaves,
// purlins, steps, the cross), the glass (lit faintly at night) and the decals (one canvas atlas).

excludeBuildings(HERZ_JESU.exclude);
// (the player's walls on the surveyed volumes, the apse included, not on OSM's outline: js/landmarks.js)
SURVEYED_FOOTPRINTS.set(HERZ_JESU.osm, footprints());

// --- Colours (linear) ----------------------------------------------------------------------------------------------------
const C = {
  cream: [0.45, 0.39, 0.3], wing: [0.5, 0.47, 0.4], stone: [0.24, 0.225, 0.2], granite: [0.17, 0.165, 0.155],
  step: [0.3, 0.29, 0.27], wood: [0.055, 0.033, 0.02], iron: [0.03, 0.03, 0.032]
};
const ROOF = [0.085, 0.085, 0.09];
const THICK = 0.22; // the roofs' slabs: the covering over a timber soffit

function materials() {
  const M = {};
  M.trim = SIMPLE_SKINS.plain([1, 1, 1], 0.88, 0, { vertexColors: true });
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
  M.glass = SIMPLE_SKINS.glow([0.035, 0.04, 0.05], 0.2, 0.4, [1.0, 0.76, 0.48], 0.3);
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the walls' vertex colours without the roughcast's grain, js/landmark-buildings.js SIMPLE_SKINS)
    M.wall = M.trim;
    return M;
  }
  // The roughcast: the vertex colour, a little weathering over the walls, a fine grain near the camera (gone by ~26 m)
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const grain = worldNoise(11).sub(0.5).mul(0.14).mul(fade(6, 26));
  m.colorNode = vec3(1, 1, 1).mul(mix(float(0.9), float(1.05), worldNoise(0.3)).add(grain));
  M.wall = m;
  return M;
}

// --- The decoration: one canvas atlas ------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  rubble: [0, 0, 256, 256], // 2.5 m square of the tower's rubble
  porchFront: [264, 0, 256, 348], // the porch's front, 5.65 m wide from its sill to its apex
  gable: [528, 0, 496, 160], // the east gable's triangle, 15.6 m wide, 5 m high
  rose: [528, 168, 160, 160],
  oculus: [696, 168, 96, 96],
  archWin: [800, 168, 64, 200],
  sound: [872, 168, 72, 144],
  wingDoor: [952, 168, 64, 128],
  grilleWin: [696, 272, 80, 88],
  apseWin: [528, 336, 40, 92],
  slit: [576, 336, 24, 72],
  smallWin: [608, 336, 48, 56],
  cellarWin: [664, 368, 64, 40],
  wallStone: [0, 264, 256, 96], // 3 m by 1.125 m of the forecourt's walls' field stone
  fence: [264, 356, 256, 64] // 3 m by 1.05 m of the old board fence (the gaps clear)
};
// The share of an arched window's width its white surround takes each side, the share of a round window's radius its
// hole takes (the glass behind a little bigger than the hole, hidden by the surround)
export const SURROUND = { arch: 0.12, oculus: 0.71, rose: 0.33 };
// (a small generator with a seed: the same stones on every load)
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  const CREAM = '#b3a793', WHITE = '#ece7dc', GREY = '#9c9282', GLASS = '#151820', LEAD = '#3a3630', WOOD = '#6b4123', WOOD_D = '#4a2b16';
  const clear = (w, h) => g.clearRect(0, 0, w, h);
  // a round-arched shape: a rectangle under a half circle (x, y its top left, w wide, h high)
  const arched = (x, y, w, h) => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); };
  const disc = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); };
  // rubble: grey and sand stones in rough courses, pale mortar between
  const rubble = (w, h, seed) => {
    const r = rng(seed), STONES = ['#9b9488', '#8a857c', '#a9a294', '#7d786f', '#b3ab9b', '#918777'];
    g.fillStyle = '#bdb6a8'; g.fillRect(0, 0, w, h);
    for (let y = -4; y < h;) {
      const rowH = 18 + r() * 16;
      for (let x = -r() * 30; x < w;) {
        const sw = 24 + r() * 40, d = r() * 6 - 3;
        g.fillStyle = STONES[Math.floor(r() * STONES.length)];
        g.beginPath();
        g.moveTo(x + 2 + r() * 4, y + 2 + d + r() * 3); g.lineTo(x + sw - 2 - r() * 4, y + 2 + d + r() * 3);
        g.lineTo(x + sw - 1 - r() * 3, y + rowH * 0.5 + d); g.lineTo(x + sw - 2 - r() * 4, y + rowH - 2 + d - r() * 3);
        g.lineTo(x + 2 + r() * 4, y + rowH - 2 + d - r() * 3); g.lineTo(x + 1 + r() * 3, y + rowH * 0.5 + d);
        g.closePath(); g.fill();
        x += sw;
      }
      y += rowH;
    }
  };
  cell('rubble', (w, h) => rubble(w, h, 5));

  // The porch's front: white diamonds on grey round the arched opening; the timber door, the fanlight (a hole: the glass
  // behind it), the arch's band of white and grey voussoirs. Metres: 5.65 wide, 7.7 high from the sill
  cell('porchFront', (w, h) => {
    clear(w, h);
    const sx = w / 5.65, sy = h / 7.7, X = (m) => m * sx, Y = (m) => h - m * sy; // (m from the left, m up from the sill)
    const eave = 12.88 - 6.7, apex = 7.7, mid = 5.65 / 2;
    // the front's outline: the wall up to the eaves, the gable over it
    const outline = () => { g.beginPath(); g.moveTo(0, h); g.lineTo(0, Y(eave)); g.lineTo(X(mid), Y(apex)); g.lineTo(w, Y(eave)); g.lineTo(w, h); g.closePath(); };
    g.save(); outline(); g.clip();
    g.fillStyle = GREY; g.fillRect(0, 0, w, h);
    // the diamonds: a lattice of white lozenges with a grey one inside each
    const dw = 0.36, dh = 0.46;
    for (let row = 0; row * dh * 0.5 < apex + dh; row++) {
      for (let col = -1; col * dw < 5.65 + dw; col++) {
        const cx = col * dw + (row % 2 ? dw / 2 : 0), cy = row * dh * 0.5;
        g.fillStyle = WHITE; g.beginPath(); g.moveTo(X(cx), Y(cy + dh * 0.46)); g.lineTo(X(cx + dw * 0.46), Y(cy)); g.lineTo(X(cx), Y(cy - dh * 0.46)); g.lineTo(X(cx - dw * 0.46), Y(cy)); g.closePath(); g.fill();
        g.fillStyle = GREY; g.beginPath(); g.moveTo(X(cx), Y(cy + dh * 0.2)); g.lineTo(X(cx + dw * 0.2), Y(cy)); g.lineTo(X(cx), Y(cy - dh * 0.2)); g.lineTo(X(cx - dw * 0.2), Y(cy)); g.closePath(); g.fill();
      }
    }
    // a white border round the front and along the rakes
    g.strokeStyle = WHITE; g.lineWidth = X(0.14); outline(); g.stroke();
    // the arch's band: voussoirs white and grey by turns, the jambs' bands down to the sill
    const D = HERZ_JESU.door, R = D.arch, cy = D.h, band = 0.42;
    g.fillStyle = WHITE; g.fillRect(X(mid - R - band), Y(cy), X(band), cy * sy); g.fillRect(X(mid + R), Y(cy), X(band), cy * sy);
    for (let i = 0; i < 13; i++) {
      const t0 = Math.PI + (i / 13) * Math.PI, t1 = Math.PI + ((i + 1) / 13) * Math.PI;
      g.fillStyle = i % 2 ? GREY : WHITE;
      g.beginPath(); g.arc(X(mid), Y(cy), X(R + band), t0, t1); g.arc(X(mid), Y(cy), X(R), t1, t0, true); g.closePath(); g.fill();
    }
    g.fillStyle = GREY; for (let y = 0.4; y < cy; y += 0.55) { g.fillRect(X(mid - R - band), Y(y + 0.06), X(band), 0.06 * sy); g.fillRect(X(mid + R), Y(y + 0.06), X(band), 0.06 * sy); }
    // the opening's white reveal, the door in it, the fanlight over the door
    g.fillStyle = '#ddd8cc'; g.beginPath(); g.moveTo(X(mid - R), h); g.lineTo(X(mid - R), Y(cy)); g.arc(X(mid), Y(cy), X(R), Math.PI, 0); g.lineTo(X(mid + R), h); g.closePath(); g.fill();
    const dx0 = mid - D.w / 2;
    g.fillStyle = WOOD; g.fillRect(X(dx0), Y(D.h), X(D.w), D.h * sy);
    // (the door's carved squares, two leaves)
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) {
      g.fillStyle = (i + k) % 2 ? WOOD_D : '#7a4c2a';
      g.fillRect(X(dx0 + 0.1 + i * 0.38), Y(0.25 + (k + 1) * 0.36), X(0.3), 0.3 * sy);
    }
    g.fillStyle = WOOD_D; g.fillRect(X(mid - 0.02), Y(D.h), X(0.04), D.h * sy);
    const fr = D.w / 2;
    g.fillStyle = WOOD_D; g.beginPath(); g.arc(X(mid), Y(cy), X(fr), Math.PI, 0); g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(X(mid), Y(cy + 0.06), X(fr - 0.1), Math.PI, 0); g.closePath(); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = WOOD_D; g.lineWidth = X(0.045);
    for (let i = 1; i < 4; i++) { const t = Math.PI + (i / 4) * Math.PI; g.beginPath(); g.moveTo(X(mid), Y(cy)); g.lineTo(X(mid + Math.cos(t) * fr), Y(cy - Math.sin(t) * fr)); g.stroke(); }
    g.restore();
  });

  // The east gable: the sgraffito frieze under the rakes, the white line across its foot, the monograms over it, the vent
  // under the apex. Metres: 15.57 wide, 5 high from y 18.75
  cell('gable', (w, h) => {
    clear(w, h);
    const sx = w / 15.57, sy = h / 5, X = (m) => m * sx, Y = (m) => h - m * sy, mid = 15.57 / 2;
    const foot = 19.47 - 18.75, apex = 23.7 - 18.75;
    g.save(); g.beginPath(); g.moveTo(0, h); g.lineTo(0, Y(foot)); g.lineTo(X(mid), Y(apex)); g.lineTo(w, Y(foot)); g.lineTo(w, h); g.closePath(); g.clip();
    // the frieze: a band under each rake, a running chain of small white lozenges between two white lines
    const rake = (side) => {
      const x0 = side < 0 ? 0 : 15.57, len = Math.hypot(mid, apex - foot), ux = (mid - x0) / len, uy = (apex - foot) / len;
      const nx = side < 0 ? uy : -uy, ny = side < 0 ? -ux : ux; // (down and in from the rake)
      const P = (t, o) => [X(x0 + ux * t + nx * o), Y(foot + uy * t + ny * o)];
      g.strokeStyle = WHITE; g.lineWidth = X(0.06);
      for (const o of [0.12, 0.62]) { g.beginPath(); g.moveTo(...P(0, o)); g.lineTo(...P(len, o)); g.stroke(); }
      g.fillStyle = WHITE;
      for (let t = 0.2; t < len; t += 0.38) {
        g.beginPath(); g.moveTo(...P(t, 0.2)); g.lineTo(...P(t + 0.14, 0.37)); g.lineTo(...P(t, 0.54)); g.lineTo(...P(t - 0.14, 0.37)); g.closePath(); g.fill();
      }
    };
    rake(-1); rake(1);
    g.fillStyle = WHITE; g.fillRect(0, Y(HERZ_JESU.gable.line - 18.75 + 0.06), w, 0.12 * sy);
    // the monograms: Mary's, the name of Jesus with the cross over its H, Joseph's
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `bold ${Math.round(0.62 * sy)}px Georgia, 'Times New Roman', serif`;
    const base = Y(HERZ_JESU.gable.line - 18.75 + 0.35);
    g.fillText('M', X(mid - 3.6), base);
    g.fillText('IHS', X(mid), base);
    g.fillText('J', X(mid + 3.6), base);
    g.fillRect(X(mid - 0.03), base - 1.0 * sy, X(0.06), 0.42 * sy); g.fillRect(X(mid - 0.14), base - 0.86 * sy, X(0.28), 0.06 * sy);
    // the vent under the apex
    g.fillStyle = '#e8e3d8'; g.fillRect(X(mid - 0.26), Y(apex - 1.0), X(0.52), 0.52 * sy);
    g.fillStyle = '#1b1916'; g.fillRect(X(mid - 0.18), Y(apex - 1.08), X(0.36), 0.36 * sy);
    g.restore();
  });

  // The rose over the porch: a ring of white dots in rows on the sand plaster round a white frame; its glass a hole
  cell('rose', (w, h) => {
    clear(w, h);
    const r = w / 2, hole = r * SURROUND.rose;
    g.fillStyle = CREAM; disc(r, r, r - 1); g.fill();
    g.fillStyle = WHITE;
    for (let k = 0; k < 4; k++) {
      const rr = hole + 10 + k * ((r - hole - 16) / 3), n = Math.round((2 * Math.PI * rr) / 9);
      for (let i = 0; i < n; i++) { const t = ((i + (k % 2) * 0.5) / n) * Math.PI * 2; disc(r + Math.cos(t) * rr, r + Math.sin(t) * rr, 2.6); g.fill(); }
    }
    g.strokeStyle = WHITE; g.lineWidth = 3; disc(r, r, r - 2); g.stroke();
    g.fillStyle = WHITE; disc(r, r, hole + 6); g.fill();
    g.globalCompositeOperation = 'destination-out'; disc(r, r, hole); g.fill(); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = LEAD; g.lineWidth = 3;
    g.beginPath(); g.moveTo(r - hole, r); g.lineTo(r + hole, r); g.moveTo(r, r - hole); g.lineTo(r, r + hole); g.stroke();
  });
  // A round window in the nave's side: a white frame, a cross of lead
  cell('oculus', (w, h) => {
    clear(w, h);
    const r = w / 2, hole = r * SURROUND.oculus;
    g.fillStyle = WHITE; disc(r, r, r - 1); g.fill();
    g.globalCompositeOperation = 'destination-out'; disc(r, r, hole); g.fill(); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = LEAD; g.lineWidth = 3; g.beginPath(); g.moveTo(r - hole, r); g.lineTo(r + hole, r); g.moveTo(r, r - hole); g.lineTo(r, r + hole); g.stroke();
  });
  // A round-headed window: a white surround, the glass a hole, its lead in rows
  const archWindow = (w, h, rails) => {
    clear(w, h);
    const b = w * SURROUND.arch;
    g.fillStyle = WHITE; arched(0, 0, w, h); g.fill();
    g.globalCompositeOperation = 'destination-out'; arched(b, b, w - 2 * b, h - 2 * b); g.fill(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = LEAD; g.fillRect(w / 2 - 1, b + (w - 2 * b) / 2, 2, h - 2 * b - (w - 2 * b) / 2);
    for (let i = 1; i <= rails; i++) g.fillRect(b, b + (w - 2 * b) / 2 + ((h - 2 * b - (w - 2 * b) / 2) * i) / (rails + 1), w - 2 * b, 2);
    g.fillStyle = '#cfc9bc'; g.fillRect(0, h - b * 0.6, w, b * 0.6);
  };
  cell('archWin', (w, h) => archWindow(w, h, 5));
  cell('apseWin', (w, h) => archWindow(w, h, 2));
  // The tower's sound opening: a round arch of lighter dressed stones round the dark, louvres in it
  cell('sound', (w, h) => {
    rubble(w, h, 9);
    const b = 11;
    g.fillStyle = '#c4bcac'; arched(0, 0, w, h); g.fill();
    g.fillStyle = '#857e72';
    for (let i = 1; i < 7; i++) { const t = Math.PI + (i / 7) * Math.PI; g.fillRect(w / 2 + Math.cos(t) * (w / 2 - b / 2) - 1, w / 2 + Math.sin(t) * (w / 2 - b / 2) - 4, 2, 8); }
    g.fillStyle = '#0d0c0b'; arched(b, b, w - 2 * b, h - b); g.fill();
    g.fillStyle = '#2a2520'; for (let y = w / 2 + 4; y < h - 4; y += 10) g.fillRect(b, y, w - 2 * b, 4);
  });
  // The wing's door: timber boards under a small glazed arch, in a grey-green frame
  cell('wingDoor', (w, h) => {
    clear(w, h);
    g.fillStyle = '#5d6a62'; arched(0, 0, w, h); g.fill();
    g.fillStyle = WOOD; arched(7, 7, w - 14, h - 7); g.fill();
    g.fillStyle = WOOD_D; for (let x = 7 + 8; x < w - 7; x += 8) g.fillRect(x, 7 + (w - 14) / 2, 1.5, h - 7 - (w - 14) / 2);
    g.fillStyle = GLASS; g.beginPath(); g.arc(w / 2, 7 + (w - 14) / 2, (w - 14) / 2 - 4, Math.PI, 0); g.closePath(); g.fill();
    g.fillStyle = '#c9a44a'; g.fillRect(w - 16, h * 0.55, 4, 6);
  });
  // A barred window: a white frame, the glass a hole, the iron bars before it
  cell('grilleWin', (w, h) => {
    clear(w, h);
    g.fillStyle = WHITE; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out'; g.fillRect(9, 9, w - 18, h - 20); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#d8d2c6'; g.fillRect(9, h / 2 - 1, w - 18, 3); g.fillRect(w / 2 - 1.5, 9, 3, h - 20);
    g.fillStyle = '#1c1c1d'; for (let x = 15; x < w - 12; x += 10) g.fillRect(x, 9, 2.5, h - 20);
    g.fillRect(9, 16, w - 18, 2.5); g.fillRect(9, h - 20, w - 18, 2.5);
    g.fillStyle = '#c6bfb2'; g.fillRect(0, h - 9, w, 9);
  });
  cell('cellarWin', (w, h) => {
    g.fillStyle = WHITE; g.fillRect(0, 0, w, h);
    g.fillStyle = GLASS; g.fillRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#1c1c1d'; for (let x = 12; x < w - 8; x += 9) g.fillRect(x, 6, 2, h - 12);
  });
  cell('slit', (w, h) => {
    g.fillStyle = '#c4bcac'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0f0e0d'; arched(5, 5, w - 10, h - 10); g.fill();
  });
  cell('smallWin', (w, h) => {
    g.fillStyle = WHITE; g.fillRect(0, 0, w, h);
    g.fillStyle = GLASS; g.fillRect(7, 7, w - 14, h - 14);
    g.fillStyle = '#d8d2c6'; g.fillRect(w / 2 - 1.5, 7, 3, h - 14);
  });
  // The forecourt's walls: grey field stones in dark mortar, the same scale as drawn (85 px a metre)
  cell('wallStone', (w, h) => rubble(w, h, 13));
  // The board fence: weathered silver-grey boards side by side, their tops uneven, the gaps between them clear
  cell('fence', (w, h) => {
    clear(w, h);
    const r = rng(21), BOARDS = ['#8e8b84', '#7d7a73', '#9a968d', '#6f6c66', '#86817a'];
    for (let x = 0; x < w;) {
      const bw = 7 + r() * 4, top = 2 + r() * 9;
      g.fillStyle = BOARDS[Math.floor(r() * BOARDS.length)];
      g.beginPath(); g.moveTo(x, h); g.lineTo(x, top + r() * 3); g.lineTo(x + bw / 2, top - 1); g.lineTo(x + bw, top + r() * 3); g.lineTo(x + bw, h); g.closePath(); g.fill();
      g.fillStyle = 'rgba(40, 38, 34, 0.35)'; g.fillRect(x + bw * (0.3 + r() * 0.4), top + 4, 1, h - top - 6);
      x += bw + 2 + r() * 1.5;
    }
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
/** A point of the church's frame at height y: world [x, y, z] */
const W = (a, b, y) => { const [x, z] = toWorld(a, b); return [x, y, z]; };
/** The world direction of (a, b) in the church's frame, `y` up */
const dirW = (a, b, y = 0) => { const [x, z] = toWorld(a, b), [x0, z0] = toWorld(0, 0); return [x - x0, y, z - z0]; };
const UP = [0, 1, 0], DOWN = [0, -1, 0];

/** Builds everything of the church into the Builder `B` */
function buildChurch(B) {
  const K = HERZ_JESU;
  // a flat polygon (three or four points) facing `towards`, whatever way round it was given; uv in metres
  const face = (bucket, pts, towards, colour) => {
    const n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
    const p = dot(n, towards) >= 0 ? pts : [...pts].reverse();
    const opt = colour ? { colour } : {};
    const e = sub(p[1], p[0]), el = Math.hypot(...e) || 1, u = e.map((v) => v / el);
    const uvs = p.map((q) => { const d = sub(q, p[0]), s = dot(d, u); return [s, Math.hypot(...sub(d, u.map((v) => v * s)))]; });
    if (p.length === 3) B.tri(bucket, p[0], p[1], p[2], uvs, opt);
    else B.quad(bucket, p[0], p[1], p[2], p[3], uvs, opt);
  };
  // a roof's plane as a slab: the covering on top, the timber soffit under it and round its edges
  const slab = (pts, thick = THICK) => {
    const low = pts.map((p) => [p[0], p[1] - thick, p[2]]);
    const mid = pts.reduce((m, p) => m.map((v, i) => v + p[i] / pts.length), [0, 0, 0]);
    face('roof', pts, UP);
    face('trim', low, DOWN, C.wood);
    pts.forEach((p, i) => {
      const j = (i + 1) % pts.length, m = [(p[0] + pts[j][0]) / 2, 0, (p[2] + pts[j][2]) / 2];
      face('trim', [p, pts[j], low[j], low[i]], [m[0] - mid[0], 0, m[2] - mid[2]], C.wood);
    });
  };
  // a wall's face from s0 to s1 along it, y0 to y1, in the walls' bucket
  const wall = (F, s0, s1, y0, y1, colour) => {
    const P = (s, y) => { const [x, z] = onWall(F, s, 0); return [x, y, z]; };
    B.quad('wall', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], { colour });
  };
  // the granite plinth along a wall, following the ground (0.45 m over it), a little proud of the wall
  const plinth = (F) => {
    const n = Math.max(1, Math.ceil(F.len / 1.5));
    const top = (s) => groundHeight(...onWall(F, s, 0.4)) + 0.45;
    for (let i = 0; i < n; i++) {
      const s0 = (F.len * i) / n, s1 = (F.len * (i + 1)) / n, P = (s, y) => { const [x, z] = onWall(F, s, 0.05); return [x, y, z]; };
      B.quad('trim', P(s0, K.base), P(s1, K.base), P(s1, top(s1)), P(s0, top(s0)), undefined, { colour: C.granite });
    }
  };
  // a gabled part's two slopes: from the eaves (`over` out) to the ridge, `front` out over the gables (a0 against a wall:
  // `from` instead)
  const gabledRoof = (P, from = P.rect[0] - P.front) => {
    const [, a1, b0, b1] = P.rect, half = (b1 - b0) / 2, ax = P.axis, to = a1 + P.front;
    const n = ax - half - P.over, s = ax + half + P.over;
    slab([W(from, n, P.eaves), W(to, n, P.eaves), W(to, ax, P.ridge), W(from, ax, P.ridge)]);
    slab([W(to, s, P.eaves), W(from, s, P.eaves), W(from, ax, P.ridge), W(to, ax, P.ridge)]);
  };
  // a gable's triangle over the wall at a = `a`, facing `out` (±1 along a)
  const gableTri = (P, a, out, colour) => {
    const top = wallTop(P), [, , b0, b1] = P.rect;
    face('wall', [W(a, b0, top), W(a, b1, top), W(a, P.axis, P.ridge - THICK + 0.02)], dirW(out, 0), colour);
  };
  // purlins out under a gable's overhang: beams along a from the wall to the roof's edge, under the soffit
  const purlins = (P, a, out, bs) => {
    const F = wallFrame(toWorld(a, 0), toWorld(a, 1)); // (s = b, o along −a: turned by `out`)
    for (const b of bs) {
      const y = roofHeight(P, b - P.axis) - THICK;
      const [o0, o1] = out > 0 ? [-P.front + 0.05, 0] : [0, P.front - 0.05];
      B.box('trim', F, b - 0.09, b + 0.09, o0, o1, y - 0.26, y, C.wood);
    }
  };

  // --- The nave ---
  const N = K.nave, nv = rectWalls(N.rect), nTop = wallTop(N);
  for (const F of Object.values(nv)) { wall(F, 0, F.len, K.base, nTop, C.cream); plinth(F); }
  gableTri(N, N.rect[0], -1, C.cream);
  gableTri(N, N.rect[1], 1, C.cream);
  gabledRoof(N);
  const nb = [-7.0, -4.6, -2.3, 0, 2.3, 4.6, 7.0];
  purlins(N, N.rect[1], 1, nb);
  purlins(N, N.rect[0], -1, nb);

  // --- The porch: its walls, the front's gable, its roof from the nave's wall, the steps before the door ---
  const P = K.porch, pc = rectWalls(P.rect), pTop = wallTop(P);
  for (const side of ['north', 'south', 'east']) { wall(pc[side], 0, pc[side].len, K.base, pTop, C.cream); plinth(pc[side]); }
  gableTri(P, P.rect[1], 1, C.cream);
  gabledRoof(P, P.rect[0]);
  purlins(P, P.rect[1], 1, [P.axis - 1.9, P.axis, P.axis + 1.9]);
  {
    const F = pc.east, mid = F.len / 2, g = groundHeight(...onWall(F, mid, 1.0));
    const rise = (P.sill - g) / 3;
    [[3.2, 1.35], [2.8, 0.95], [2.4, 0.55]].forEach(([w, d], i) => B.box('trim', F, mid - w / 2, mid + w / 2, 0, d, g - 0.6, g + rise * (i + 1), C.step));
    // (the fanlight's glass behind the front's hole)
    const D = K.door;
    fan(B, F, mid, P.sill + D.h, D.w / 2 - 0.01, 0.015, true);
  }

  // --- The apse: its walls, the hipped roof from its eaves to a short ridge against the nave's gable ---
  {
    const A = K.apse, aw = apseWalls();
    for (const F of aw) { wall(F, 0, F.len, K.base, A.wallTop, C.cream); plinth(F); }
    // the eaves: the outline pushed out by `over` (the ends along the nave's wall stay on it)
    const r = A.ring, n = r.length, E = [];
    const norm = (p, q) => { const da = q[0] - p[0], db = q[1] - p[1], l = Math.hypot(da, db); return [db / l, -da / l]; };
    const c = r.reduce((m, p) => [m[0] + p[0] / n, m[1] + p[1] / n], [0, 0]);
    const outward = (v, p) => ((p[0] - c[0]) * v[0] + (p[1] - c[1]) * v[1] < 0 ? [-v[0], -v[1]] : v);
    for (let i = 0; i < n; i++) {
      if (i === 0 || i === n - 1) { const v = outward(norm(r[i === 0 ? 0 : n - 2], r[i === 0 ? 1 : n - 1]), r[i]); E.push([r[i][0], r[i][1] + Math.sign(v[1]) * A.over]); continue; }
      const v1 = outward(norm(r[i - 1], r[i]), r[i]), v2 = outward(norm(r[i], r[i + 1]), r[i]);
      const k = A.over / (1 + v1[0] * v2[0] + v1[1] * v2[1]);
      E.push([r[i][0] + (v1[0] + v2[0]) * k, r[i][1] + (v1[1] + v2[1]) * k]);
    }
    const e = E.map(([a, b]) => W(a, b, A.eaves)), R0 = W(K.nave.rect[0], A.ridgeB, A.ridge), R1 = W(A.ridgeTo, A.ridgeB, A.ridge);
    slab([e[0], e[1], R1, R0]);
    for (let i = 1; i < n - 2; i++) slab([e[i], e[i + 1], R1]);
    slab([e[n - 2], e[n - 1], R0, R1]);
  }

  // --- The tower: rubble walls up to the saddle roof, the gables east and west, the cross over the east one ---
  {
    const T = K.tower, tw = rectWalls(T.rect), tTop = wallTop(T);
    for (const F of Object.values(tw)) {
      wall(F, 0, F.len, K.base, tTop, C.stone);
      plinth(F);
      // the rubble over the face, from under the ground to the roof, in cells of ~2.5 m
      const y0 = groundAlong(F).lo - 0.6, cols = Math.max(1, Math.round(F.len / 2.5)), rows = Math.max(1, Math.round((tTop - y0) / 2.5));
      for (let i = 0; i < cols; i++) {
        for (let k = 0; k < rows; k++) {
          B.decal(F, (F.len * i) / cols, (F.len * (i + 1)) / cols, 0.03, y0 + ((tTop - y0) * k) / rows, y0 + ((tTop - y0) * (k + 1)) / rows, 'rubble', { mirror: (i + k) % 2 === 1 });
        }
      }
    }
    gableTri(T, T.rect[0], -1, C.stone);
    gableTri(T, T.rect[1], 1, C.stone);
    gabledRoof(T);
    const F0 = wallFrame(toWorld(0, 0), toWorld(1, 0)); // (s = a, o = b)
    const s = T.rect[1] - 0.05, o = T.axis;
    B.box('trim', F0, s - 0.04, s + 0.04, o - 0.04, o + 0.04, T.ridge - 0.1, T.ridge + 1.3, C.iron);
    B.box('trim', F0, s - 0.04, s + 0.04, o - 0.36, o + 0.36, T.ridge + 0.8, T.ridge + 0.88, C.iron);
  }

  // --- The wing: walls round the tower's foot, the lean-to hipped at both ends ---
  {
    const G = K.wing, ww = wingWalls();
    for (const F of Object.values(ww)) { wall(F, 0, F.len, K.base, G.wallTop, C.wing); plinth(F); }
    const Y = (a, b) => W(a, b, wingRoofY(b));
    const bn = K.nave.rect[3], [aT, bT] = G.ring[5], s = G.eaveB; // (the nave's wall, the tower's south-east corner, the eaves)
    // the main slope in two pieces round the tower's south-east corner
    slab([Y(aT, bn), Y(G.hipA, bn), Y(G.east, s), Y(aT, s)]);
    slab([Y(G.towerHip, bT), Y(aT, bT), Y(aT, s), Y(G.west, s)]);
    // the hips: east, down to the eaves at the wing's east end; west, against the tower's south face
    slab([W(G.east, s, G.eaves), W(G.east, bn, G.eaves), W(G.hipA, bn, G.top)]);
    slab([W(G.west, s, G.eaves), Y(G.towerHip, bT), W(G.west, bT, G.eaves)]);
  }

  // --- The windows, the gable's and the porch's decoration ---
  const walls = {
    nave: nv, porch: pc, tower: rectWalls(K.tower.rect), wing: wingWalls(), apse: Object.fromEntries(apseWalls().map((F, i) => [i, F]))
  };
  for (const d of decals()) {
    const [part, side] = d.wall.split('.'), F = walls[part][side];
    const o = part === 'tower' ? 0.07 : 0.04;
    // (the gables' decoration cut to the wall's outline: no clear quad standing out through the roof's overhang)
    if (d.key === 'gable') gableDecal(B, F, d, wallTop(K.nave), K.nave.ridge - THICK + 0.02, o);
    else if (d.key === 'porchFront') gableDecal(B, F, d, wallTop(K.porch), d.y1, o);
    else B.decal(F, d.s0, d.s1, o, d.y0, d.y1, d.key);
    const w = d.s1 - d.s0, mid = (d.s0 + d.s1) / 2;
    if (d.glass === 'arch') {
      const inset = Math.max(0.02, w * SURROUND.arch - 0.03), gw = w - 2 * inset;
      archedPane(B, F, mid, gw, d.y0 + inset, d.y1 - inset, 0.015);
    } else if (d.glass === 'round') {
      const r = (w / 2) * (d.key === 'rose' ? SURROUND.rose : SURROUND.oculus) + 0.03;
      fan(B, F, mid, (d.y0 + d.y1) / 2, r, 0.015, false);
    } else if (d.key === 'grilleWin') {
      B.quad('glass', ...[[d.s0 + 0.05, d.y0 + 0.05], [d.s1 - 0.05, d.y0 + 0.05], [d.s1 - 0.05, d.y1 - 0.05], [d.s0 + 0.05, d.y1 - 0.05]].map(([s, y]) => { const [x, z] = onWall(F, s, 0.015); return [x, y, z]; }));
    }
  }
}

/** A decal over a gable end (a decal `d` from js/herz-jesu-data.js decals): the wall up to `foot`, the triangle to `apex`
 *  over the middle; the atlas' cell spread over d's rectangle */
function gableDecal(B, F, d, foot, apex, o) {
  const [ax, ay, aw, ah] = ATLAS[d.key], [AW, AH] = ATLAS_SIZE;
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const UV = (s, y) => [(ax + (aw * (s - d.s0)) / (d.s1 - d.s0)) / AW, 1 - (ay + ah * (1 - (y - d.y0) / (d.y1 - d.y0))) / AH];
  const mid = (d.s0 + d.s1) / 2;
  B.quad('decal', P(d.s0, d.y0), P(d.s1, d.y0), P(d.s1, foot), P(d.s0, foot), [UV(d.s0, d.y0), UV(d.s1, d.y0), UV(d.s1, foot), UV(d.s0, foot)]);
  B.tri('decal', P(d.s0, foot), P(d.s1, foot), P(mid, apex), [UV(d.s0, foot), UV(d.s1, foot), UV(mid, apex)]);
}

/** A disc (or its upper half) of glass on a wall: its middle `s` along it at height y, radius r, `o` before the wall */
function fan(B, F, s, y, r, o, half) {
  const n = half ? 8 : 16, P = (t) => { const [x, z] = onWall(F, s + Math.cos(t) * r, o); return [x, y + Math.sin(t) * r, z]; };
  const [cx, cz] = onWall(F, s, o), c = [cx, y, cz];
  for (let i = 0; i < n; i++) {
    const t0 = (i / n) * Math.PI * (half ? 1 : 2), t1 = ((i + 1) / n) * Math.PI * (half ? 1 : 2);
    // (counter-clockwise seen from outside: s grows to the viewer's right)
    B.tri('glass', c, P(t0), P(t1));
  }
}
/** A round-headed pane on a wall: `w` wide, from y0 to y1 (the arch's top) */
function archedPane(B, F, s, w, y0, y1, o) {
  const yc = y1 - w / 2, Q = (ss, y) => { const [x, z] = onWall(F, ss, o); return [x, y, z]; };
  B.quad('glass', Q(s - w / 2, y0), Q(s + w / 2, y0), Q(s + w / 2, yc), Q(s - w / 2, yc));
  fan(B, F, s, yc, w / 2, o, true);
}

// --- The forecourt ---------------------------------------------------------------------------------------------------------
const FC = { asphalt: [0.165, 0.165, 0.16], worn: [0.24, 0.235, 0.225], bay: [0.42, 0.42, 0.4], coping: [0.3, 0.29, 0.27], fieldStone: [0.21, 0.2, 0.185],
  board: [0.22, 0.215, 0.2], lamp: [0.02, 0.035, 0.026], lantern: [0.72, 0.71, 0.67] };

/** A triangle into a vertex-coloured bucket with a colour at each corner, turned to face up */
function upTri(B, name, p, c) {
  const [q, k] = cross(sub(p[1], p[0]), sub(p[2], p[0]))[1] >= 0 ? [p, c] : [[p[0], p[2], p[1]], [c[0], c[2], c[1]]];
  const n = cross(sub(q[1], q[0]), sub(q[2], q[0])), l = Math.hypot(...n) || 1, b = B.bucket(name);
  for (let i = 0; i < 3; i++) {
    b.pos.push(...q[i]); b.nrm.push(n[0] / l, n[1] / l, n[2] / l); b.uv.push(q[i][0], q[i][2]); b.half.push(0); b.col.push(...k[i]);
  }
}

/** A frame running the other way along the same line: its front is the back of F (s' = F.len − s, o' = −o) */
const reversed = (F) => ({ a: onWall(F, F.len, 0), u: [-F.u[0], -F.u[1]], n: [-F.n[0], -F.n[1]], len: F.len });

/** The forecourt: the asphalt draped over the ground, the walls with their coping, the fence, the kerb, the lamp, the
 *  bays. Returns the colliders of the walls and the lamp's post */
function buildForecourt(B) {
  const K = HERZ_JESU, Q = K.forecourt, colliders = [];
  // the asphalt: a grid draped over the ground, its lines on the porch's corners; a worn lighter patch in the middle
  {
    const as = [Q.a0, 13, 14, 15, K.porch.rect[1]];
    for (let a = 17.5; a < Q.a1 - 0.3; a += 1) as.push(a);
    as.push(Q.a1);
    const bs = [-Q.half, -5, -4, K.porch.rect[2], -1.5, 0, 1.5, K.porch.rect[3], 4, 5, Q.half];
    const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const vert = (a, b) => {
      const [x, z] = toWorld(a, b), w = Math.max(0, 1 - Math.hypot(a - Q.worn.a, (b - Q.worn.b) * 1.6) / Q.worn.r) ** 1.5;
      const t = (hash(a, b) - 0.5) * 0.04;
      return { p: [x, groundHeight(x, z) + Q.lift, z], c: FC.asphalt.map((v, i) => v + (FC.worn[i] - v) * w + t) };
    };
    for (let i = 0; i + 1 < as.length; i++) {
      for (let k = 0; k + 1 < bs.length; k++) {
        if (!onForecourt((as[i] + as[i + 1]) / 2, (bs[k] + bs[k + 1]) / 2)) continue;
        const v = [vert(as[i], bs[k]), vert(as[i + 1], bs[k]), vert(as[i + 1], bs[k + 1]), vert(as[i], bs[k + 1])];
        upTri(B, 'trim', [v[0].p, v[1].p, v[2].p], [v[0].c, v[1].c, v[2].c]);
        upTri(B, 'trim', [v[0].p, v[2].p, v[3].p], [v[0].c, v[2].c, v[3].c]);
      }
    }
    // the faint bays' lines out from the south wall
    for (const a of Q.bays) {
      const P = (aa, bb) => { const [x, z] = toWorld(aa, bb); return [x, groundHeight(x, z) + Q.lift + 0.02, z]; };
      const c = [FC.bay, FC.bay, FC.bay];
      upTri(B, 'trim', [P(a - 0.05, Q.half - Q.bay), P(a + 0.05, Q.half - Q.bay), P(a + 0.05, Q.half - 0.05)], c);
      upTri(B, 'trim', [P(a - 0.05, Q.half - Q.bay), P(a + 0.05, Q.half - 0.05), P(a - 0.05, Q.half - 0.05)], c);
    }
  }
  // the walls: field stone, segment by segment stepping down with the ground, the coping on each; the fence on the
  // south one
  const W = Q.wall, walls = forecourtWalls();
  for (const [side, F] of Object.entries(walls)) {
    const R = reversed(F), fence = side === 'south';
    for (const g of wallSegments(F)) {
      B.box('wall', F, g.s0, g.s1, 0, W.thick, g.low - 0.6, g.top - W.coping, FC.fieldStone);
      B.box('trim', F, g.s0 - 0.01, g.s1 + 0.01, -0.04, W.thick + 0.04, g.top - W.coping, g.top, FC.coping);
      // the stones' faces on both sides, in rows of at most 1.125 m
      const y0 = g.low - 0.1, y1 = g.top - W.coping, rows = Math.max(1, Math.ceil((y1 - y0) / 1.125));
      for (let k = 0; k < rows; k++) {
        const a = y0 + ((y1 - y0) * k) / rows, b = y0 + ((y1 - y0) * (k + 1)) / rows;
        B.decal(F, g.s0, g.s1, W.thick + 0.02, a, b, 'wallStone', { mirror: k % 2 === 1 });
        B.decal(R, F.len - g.s1, F.len - g.s0, 0.02, a, b, 'wallStone', { mirror: k % 2 === 0 });
      }
      let top = g.top;
      if (fence) {
        const H = Q.fence.h, o = W.thick / 2;
        B.decal(F, g.s0, g.s1, o, g.top, g.top + H, 'fence');
        B.decal(R, F.len - g.s1, F.len - g.s0, -o, g.top, g.top + H, 'fence', { mirror: true });
        // two rails behind the boards (on the court's side), a post at the segment's start
        for (const y of [0.22, 0.78]) B.box('trim', F, g.s0, g.s1, o - 0.07, o - 0.01, g.top + y, g.top + y + 0.08, FC.board);
        B.box('trim', F, g.s0 + 0.02, g.s0 + 0.12, o - 0.06, o + 0.04, g.top, g.top + H - 0.05, FC.board);
        top += H;
      }
      // (the wall's collider: a thin box along it at world heights, js/buildings.js)
      const [cx, cz] = onWall(F, (g.s0 + g.s1) / 2, W.thick / 2), hx = (g.s1 - g.s0) / 2, hz = W.thick / 2 + 0.05;
      colliders.push(obb(cx, cz, hx, hz, F.u[0], -F.u[1], g.low - 0.6, top));
    }
  }
  // the granite kerb at the foot of the porch's steps
  {
    const F = rectWalls(K.porch.rect).east, mid = F.len / 2, g = groundHeight(...onWall(F, mid, 1.5));
    B.box('trim', F, mid - Q.kerb.half, mid + Q.kerb.half, Q.kerb.a - K.porch.rect[1], Q.kerb.a - K.porch.rect[1] + Q.kerb.w, g - 0.3, g + Q.lift + 0.06, FC.coping);
  }
  // the street lamp by the steps: a dark green post on a foot, the lantern with its cap
  {
    const L = Q.lamp, F0 = wallFrame(toWorld(0, 0), toWorld(1, 0)), [x, z] = toWorld(L.a, L.b), g = groundHeight(x, z);
    const box = (hw, y0, y1, c) => B.box('trim', F0, L.a - hw, L.a + hw, L.b - hw, L.b + hw, y0, y1, c);
    box(0.11, g - 0.2, g + 0.45, FC.lamp);
    box(0.05, g + 0.45, g + L.h, FC.lamp);
    box(0.12, g + L.h - 0.04, g + L.h + 0.02, FC.lamp);
    box(0.17, g + L.h + 0.02, g + L.h + 0.46, FC.lantern);
    box(0.23, g + L.h + 0.46, g + L.h + 0.53, FC.lamp);
    box(0.12, g + L.h + 0.53, g + L.h + 0.6, FC.lamp);
    colliders.push(obb(x, z, 0.12, 0.12, F0.u[0], -F0.u[1], g - 0.2, g + L.h + 0.6));
  }
  return colliders;
}

/** A thin oriented box collider at world heights (js/buildings.js): its middle, half sizes, the long axis (cs, −sn) */
function obb(cx, cz, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}

/**
 * Builds the church into `scene`. Returns { group, colliders }: the church's own walls are the surveyed outlines registered
 * above (js/buildings.js; the porch's steps are low enough to walk up), the colliders the forecourt's walls and lamp.
 */
export function buildHerzJesu(scene) {
  const root = new THREE.Group();
  root.name = 'Herz-Jesu-Kirche';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: 'none', name: 'Herz-Jesu-Kirche' });
  buildChurch(B);
  const colliders = buildForecourt(B);
  const M = materials();
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('herz-jesu', { group: root, colliders });
}
