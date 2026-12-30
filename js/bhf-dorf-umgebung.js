import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, float, floor, fract, hash, mix, smoothstep, step, uv, vec3, vertexColor } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { SHOP_EXCLUSIONS } from './shops.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, windowGrid, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
import {
  DORF_UMGEBUNG, TINT, balconyDepth, building, coveredHeight, floorFeet, onList, onWall, outwardRing, pointInRing, ringArea2, wallFrame
} from './bhf-dorf-umgebung-data.js';

export { DORF_UMGEBUNG };

// The houses round the Bahnhof Davos Dorf rebuilt by hand (js/bhf-dorf-umgebung-data.js), standing in for their
// swissBUILDINGS3D volumes, which the streamed tiles drew as white boxes with the town houses' windows: the DacCapo in
// pale yellow render with its shops under the canopy, the Allianz at its south corner, the café's front to the level
// crossing and the balconies up its block; east of the tracks the long white house that took the goods hall's and the
// AVIA block's place (the user's photograph, December 2026): the glazed stair at its north end with DAVOS SOURCE up the
// wall beside it and the round emblem, the row of seven tall windows, the cantilevered canopy on its rods over the two
// loading doors and the D-star-o-S mark, the solar panels on its roof; the block of flats beside the platform with its
// windows scattered over the walls behind grey blinds and the corner of balconies at its south end, the garden wall along
// the platform; the Heineken hall with its beige west front, the depot's board over the band of blue-framed windows, and
// the green-grey mansard; north of the station the grey block of flats with the red reveals of its windows, offset from
// floor to floor, and the lower grey block at its end. Eight meshes: four walls (render with punched windows, the flats'
// render, the grey render, the halls' render), the glass, the roofs, the trim (one vertex-coloured mesh: fascias,
// canopies, balconies, the mansard, the dock, the panels) and the lettering (one canvas atlas).

excludeBuildings(DORF_UMGEBUNG.exclude);
// (the player's walls on the surveyed outlines, one union per house, not on OSM's: js/landmarks.js)
for (const b of DORF_UMGEBUNG.buildings) SURVEYED_FOOTPRINTS.set(b.osm, [b.outline]);
// (the DacCapo's own lettering on its fascias instead of js/shops.js' boards)
for (const s of building('daccapo').signs) if (s.shop) SHOP_EXCLUSIONS.add(s.shop);

const BAY = DORF_UMGEBUNG.bay, STOREY = DORF_UMGEBUNG.storey;
// v of the punched walls: metres up the floors' grid scaled to STOREY, a floor's top at every multiple of it (the part's
// line at 40 of them); closed walls carry v − CLOSED
const UP = 40 * STOREY;
const CLOSED = 1000 * STOREY;
// v of the halls' walls: metres over the row of windows' foot plus HALL_UP, a row in every HALL_STOREY (one row: the
// windows a metre tall from HALL_UP on); u scaled to HALL_BAY
const HALL_UP = 50, HALL_STOREY = 100, HALL_BAY = 5.4;
// A window in its storey (the reference grid's metres up from the floor's foot), its half width: the render's and the
// grey blocks' (tall, a red reveal on one side)
const WIN = { lo: 0.95, hi: 2.4, half: 0.6 };
const GWIN = { lo: 0.35, hi: 2.55, half: 0.45 };
const HWIN = { half: 2.2, h: 4.0 };
// The flats' windows (in their storey, as WIN): a window, or a french window down to the floor in some bays
const FWIN = { lo: 0.85, hi: 2.35, half: 0.6 };

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.27, 0.265, 0.255], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: the walls' colours from their vertices, a lit band per floor at night, js/landmark-buildings.js
    // SIMPLE_SKINS)
    const tinted = (m) => { m.vertexColors = true; return m; };
    M.plaster = tinted(SIMPLE_SKINS.windowed([1, 1, 1], STOREY, WIN.lo / STOREY, WIN.hi / STOREY, 0.9, 0.4, { bay: BAY, half: WIN.half }));
    M.grey = tinted(SIMPLE_SKINS.windowed([1, 1, 1], STOREY, GWIN.lo / STOREY, GWIN.hi / STOREY, 0.9, 0.45, { bay: BAY, half: GWIN.half }));
    M.flats = tinted(SIMPLE_SKINS.windowed([1, 1, 1], STOREY, FWIN.lo / STOREY, FWIN.hi / STOREY, 0.9, 0.35, { bay: BAY, half: FWIN.half }));
    M.hall = tinted(SIMPLE_SKINS.windowed([1, 1, 1], HALL_STOREY, HALL_UP / HALL_STOREY, (HALL_UP + HWIN.h) / HALL_STOREY, 0.92, 0.15, { bay: HALL_BAY, half: HWIN.half }));
    M.glass = SIMPLE_SKINS.glow([0.1, 0.12, 0.13], 0.1, 0.7, [1.0, 0.82, 0.6], 0.3);
    return M;
  }
  const U = uv().x, V = uv().y;
  const near = fade(140, 420), fine = fade(25, 80);
  const glow = nightGlow();
  const tint = vertexColor().rgb;
  // The render with punched windows (the DacCapo, the white house, the Heineken hall): the wall's colour from its
  // vertices, a light frame round each window, a post in its middle, a sill, a blind drawn in some
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open, rect } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: WIN.half });
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: WIN.half, lo: WIN.lo, hi: WIN.hi, sill: { half: WIN.half + 0.07, lo: WIN.lo - 0.08, hi: WIN.lo } });
    const win = sunk.win;
    const post = smoothstep(0.04, 0.025, abs(sunk.u)).mul(near);
    const pane = sunk.rect(WIN.half - 0.08, WIN.lo + 0.08, WIN.hi - 0.08).mul(float(1).sub(post)).mul(open);
    const sill = sunk.flat(rect(WIN.half + 0.07, WIN.lo - 0.08, WIN.lo).mul(open).mul(near));
    const stain = rect(WIN.half, WIN.lo - 0.7, WIN.lo - 0.08, 0.2).mul(open).mul(0.05);
    const wall = tint.mul(mix(float(0.93), float(1.05), worldNoise(0.3))).mul(float(1).sub(stain)).mul(float(1).sub(smoothstep(0.03, 0.012, fv).mul(fine).mul(0.05)));
    const id = hash(bay.mul(37.7).add(storey.mul(91.3)).add(half.mul(13.1)));
    const drawn = step(0.62, id).mul(mix(float(0.35), float(1), step(0.9, id)));
    const blind = step(float(WIN.hi - 0.08).sub(drawn.mul(WIN.hi - WIN.lo - 0.16)), sunk.v).mul(pane).mul(near);
    const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.07, 0.09, 0.105), worldNoise(0.07));
    let c = mix(wall, tint.mul(1.12).min(vec3(0.75)), sill);
    c = mix(c, vec3(0.62, 0.62, 0.6), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.42, 0.42, 0.4), blind);
    sunk.finish(m, c, tint.mul(1.12).min(vec3(0.75)));
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(3.1)), 23, { share: 0.38, late: 0.1, tone: twoTones([1.0, 0.74, 0.45], [0.86, 0.9, 1.0], 0.85) })
      .mul(pane).mul(mix(float(1), float(0.4), blind)).mul(glow.mul(1.05));
    sunk.mirror(m, shiny, id);
    M.plaster = m;
  }
  // The grey blocks: grey render, tall windows each a little off the bay's middle (another way on every floor), a red
  // reveal on the left of each, a sliding grey shutter before some
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    const { half, bay, bu, storey, fv, open } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: GWIN.half + 0.3 });
    const id = hash(bay.mul(53.1).add(storey.mul(17.9)).add(half.mul(7.7)));
    const x = bu.sub(id.sub(0.5).mul(0.6)); // (the offset: ±0.3 m)
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu: x, fv: fv, open, half: GWIN.half, lo: GWIN.lo, hi: GWIN.hi });
    const win = sunk.win;
    const reveal = rectMask(x.add(GWIN.half - 0.07), fv, 0.07, GWIN.lo, GWIN.hi).mul(open);
    const pane = rectMask(sunk.u.add(0.04), sunk.v, GWIN.half - 0.1, GWIN.lo + 0.05, GWIN.hi - 0.06).mul(open);
    const rail = smoothstep(0.035, 0.02, abs(fv.sub(GWIN.lo + 0.95))).mul(pane).mul(near);
    const shutter = step(0.66, hash(id.mul(311.3))).mul(pane);
    const wall = tint.mul(mix(float(0.92), float(1.06), worldNoise(0.25))).mul(float(1).sub(smoothstep(0.03, 0.012, fv).mul(fine).mul(0.06)));
    const glassC = mix(vec3(0.018, 0.022, 0.028), vec3(0.06, 0.075, 0.09), worldNoise(0.09));
    let c = mix(wall, vec3(0.06, 0.062, 0.066), win);
    c = mix(c, vec3(0.42, 0.045, 0.035), reveal);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.3, 0.305, 0.31), shutter);
    c = mix(c, vec3(0.12, 0.13, 0.14), rail);
    sunk.finish(m, c);
    const shiny = pane.mul(float(1).sub(shutter));
    m.roughnessNode = mix(float(0.9), float(0.1), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(2.3)), 41, { share: 0.5, late: 0.14, tone: twoTones([1.0, 0.76, 0.48], [0.88, 0.92, 1.0], 0.75) })
      .mul(shiny).mul(glow.mul(1.1));
    sunk.mirror(m, shiny, id);
    M.grey = m;
  }
  // The flats' render: windows in dark frames, each a little off its bay's middle (another way on every floor), some
  // french windows down to the floor, some bays closed, grey blinds down before many, as the photograph has them
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const { half, bay, bu, storey, fv, open } = windowGrid({ bay: BAY, storey: STOREY, closed: CLOSED, winHalf: FWIN.half + 0.4 });
    const id = hash(bay.mul(29.3).add(storey.mul(71.9)).add(half.mul(5.3)));
    const tall = step(0.8, id), shut = float(1).sub(step(id, 0.14));
    const x = bu.sub(hash(bay.mul(11.1).add(storey.mul(3.7)).add(half.mul(2.9))).sub(0.5).mul(0.8)); // (the offset: ±0.4 m)
    const lo = mix(float(FWIN.lo), float(0.12), tall), hw = mix(float(FWIN.half), float(0.4), tall);
    // (rectMask takes numbers: the half width and the foot here are nodes)
    const nodeRect = (hwN, loN, hi) => smoothstep(hwN.add(0.012), hwN.sub(0.012), abs(x)).mul(smoothstep(loN.sub(0.012), loN.add(0.012), fv)).mul(smoothstep(hi + 0.012, hi - 0.012, fv));
    const win = nodeRect(hw, lo, FWIN.hi).mul(open).mul(shut);
    const pane = nodeRect(hw.sub(0.07), lo.add(0.07), FWIN.hi - 0.07).mul(open).mul(shut);
    const blindId = hash(id.mul(613.7));
    const drawn = step(0.45, blindId).mul(mix(float(0.5), float(1), step(0.7, blindId)));
    const blind = step(float(FWIN.hi - 0.07).sub(drawn.mul(FWIN.hi - 0.14).sub(lo.mul(drawn))), fv).mul(pane);
    const slats = smoothstep(0.3, 0.5, abs(fract(fv.div(0.08)).sub(0.5))).mul(fine);
    const wall = tint.mul(mix(float(0.94), float(1.04), worldNoise(0.25)));
    const glassC = mix(vec3(0.02, 0.025, 0.03), vec3(0.07, 0.085, 0.1), worldNoise(0.08));
    let c = mix(wall, vec3(0.03, 0.03, 0.033), win);
    c = mix(c, glassC, pane);
    c = mix(c, vec3(0.2, 0.205, 0.21).mul(float(1).sub(slats.mul(0.35))), blind);
    m.colorNode = c;
    const shiny = pane.mul(float(1).sub(blind));
    m.roughnessNode = mix(float(0.92), float(0.12), shiny);
    m.metalnessNode = shiny.mul(0.5);
    m.emissiveNode = litWindow(bay, storey.add(half.mul(1.7)), 47, { share: 0.45, late: 0.12, tone: twoTones([1.0, 0.76, 0.48], [0.88, 0.92, 1.0], 0.8) })
      .mul(pane).mul(mix(float(1), float(0.3), blind)).mul(glow.mul(1.05));
    M.flats = m;
  }
  // The long house's render: a row of tall windows in dark frames, four lights each with a transom, few lit at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.93, metalness: 0 });
    const half = windowGrid({ bay: HALL_BAY, storey: HALL_STOREY, closed: CLOSED, winHalf: HWIN.half }).half;
    const v = V.add(step(V, -1).mul(CLOSED));
    const bay = floor(U.div(HALL_BAY).add(0.5)), bu = U.sub(bay.mul(HALL_BAY));
    const fv = fract(v.div(HALL_STOREY)).mul(HALL_STOREY);
    const open = step(abs(bay.mul(HALL_BAY)).add(HWIN.half + 0.4), half);
    // sunk into the wall (js/window-depth.js)
    const sunk = windowDepth({ bu, fv, open, half: HWIN.half, lo: HALL_UP, hi: HALL_UP + HWIN.h });
    const win = sunk.win;
    const pane = sunk.rect(HWIN.half - 0.08, HALL_UP + 0.08, HALL_UP + HWIN.h - 0.08).mul(open);
    const lights = abs(fract(bu.div(HWIN.half / 2).add(0.5)).sub(0.5)).mul(HWIN.half / 2);
    const bar = smoothstep(0.045, 0.03, lights).max(smoothstep(0.045, 0.03, abs(sunk.v.sub(HALL_UP + 2.6)))).mul(pane).mul(near);
    const wall = tint.mul(mix(float(0.93), float(1.04), worldNoise(0.2)));
    let c = mix(wall, vec3(0.03, 0.032, 0.035), win);
    c = mix(c, mix(vec3(0.03, 0.035, 0.04), vec3(0.09, 0.1, 0.11), worldNoise(0.1)), pane);
    c = mix(c, vec3(0.03, 0.032, 0.035), bar);
    sunk.finish(m, c);
    m.roughnessNode = mix(float(0.93), float(0.15), pane);
    m.metalnessNode = pane.mul(0.4);
    m.emissiveNode = litWindow(bay, half, 61, { share: 0.12, late: 0.04, tone: twoTones([0.9, 0.95, 1.0], [1.0, 0.8, 0.55], 0.6) }).mul(pane).mul(glow.mul(0.8));
    sunk.mirror(m, pane, bay);
    M.hall = m;
  }
  // The shops' glazing: dark frames every 1.5 m and a transom at 2.6 m, shut at night but for a faint glow and a few lit
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.75 });
    const mu = abs(fract(U.div(1.5)).sub(0.5)), tv = abs(V.sub(2.6));
    const frame = smoothstep(0.455, 0.475, mu).max(smoothstep(0.05, 0.035, tv)).mul(near.mul(0.85).add(0.15));
    const paneId = hash(floor(U.div(1.5)).mul(13.1).add(23.7));
    m.colorNode = mix(mix(vec3(0.05, 0.06, 0.065), vec3(0.13, 0.15, 0.15), paneId), vec3(0.16, 0.08, 0.05), frame);
    m.roughnessNode = mix(float(0.1), float(0.6), frame);
    m.metalnessNode = mix(float(0.75), float(0.2), frame);
    m.emissiveNode = vec3(1.0, 0.82, 0.58).mul(float(1).sub(frame)).mul(step(0.88, paneId).mul(0.35).add(0.06)).mul(glow.mul(0.6));
    M.glass = m;
  }
  return M;
}

// --- The lettering: one canvas atlas ---------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  heineken: [0, 0, 352, 312],
  letters: [368, 0, 120, 312],
  mark: [504, 0, 120, 200],
  emblem: [640, 0, 200, 200],
  daccapo: [0, 328, 704, 100],
  allianz: [720, 328, 300, 60],
  simons: [0, 440, 260, 62],
  brocki: [276, 440, 440, 62]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const board = (w, h, bg) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); };
  // The depot's front, opaque (7 × 6.2 m): the band of windows in blue frames in their yellow surround, the yellow band
  // over it, the white board with rounded upper corners and the green lettering
  cell('heineken', (w, h) => {
    const k = h / 6.2, wall = '#c9b48a';
    board(w, h, wall);
    const gy0 = h - 0.05 * k, gy1 = h - 2.85 * k; // (the window band from 0.05 to 2.85 m)
    g.fillStyle = '#f2c500'; g.fillRect(0.25 * k, gy1 - 0.75 * k, w - 0.5 * k, gy0 - gy1 + 0.75 * k);
    g.fillStyle = '#1d4fa8';
    const cols = 11, rows = 3, x0 = 0.45 * k, x1 = w - 0.45 * k, y0 = gy1 + 0.12 * k, y1 = gy0 - 0.15 * k;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const cw = (x1 - x0) / cols, ch = (y1 - y0) / rows;
      g.fillStyle = '#1d4fa8'; g.fillRect(x0 + i * cw + 1, y0 + j * ch + 1, cw - 2, ch - 2);
      g.fillStyle = (i * 7 + j * 3) % 5 ? '#26323f' : '#3d4c5c'; g.fillRect(x0 + i * cw + 5, y0 + j * ch + 5, cw - 10, ch - 10);
    }
    // the board: 2.55 m high from 3.6 m up, its upper corners rounded
    const by1 = h - 3.6 * k, by0 = h - 6.15 * k, bx0 = 0.2 * k, bx1 = w - 0.2 * k, r = 0.9 * k;
    g.fillStyle = '#f4f3ee'; g.beginPath();
    g.moveTo(bx0, by1); g.lineTo(bx0, by0 + r); g.quadraticCurveTo(bx0, by0, bx0 + r, by0);
    g.lineTo(bx1 - r, by0); g.quadraticCurveTo(bx1, by0, bx1, by0 + r); g.lineTo(bx1, by1); g.closePath(); g.fill();
    g.strokeStyle = '#1b1b1b'; g.lineWidth = 3; g.font = 'bold 66px Georgia, "Times New Roman", serif';
    g.strokeText('Heineken', w / 2, (by0 + by1) / 2 + 6, w - 40);
    g.fillStyle = '#1f6b34'; g.fillText('Heineken', w / 2, (by0 + by1) / 2 + 6, w - 40);
  });
  // DAVOS SOURCE in grey capitals up the white wall beside the glazed stair, two lines turned on their side
  cell('letters', (w, h) => {
    g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2);
    g.fillStyle = '#3a3d42'; g.font = 'bold 50px Helvetica, Arial, sans-serif';
    g.fillText('D A V O S', 0, -28, h - 16); g.fillText('S O U R C E', 0, 30, h - 16);
    g.restore();
  });
  // the mark between the loading doors: D and a star over a double arrow, o and S under it
  cell('mark', (w, h) => {
    g.fillStyle = '#26282c'; g.strokeStyle = '#26282c';
    g.font = 'bold 72px Helvetica, Arial, sans-serif'; g.fillText('D', w * 0.36, h * 0.2);
    g.font = 'bold 40px Helvetica, Arial, sans-serif'; g.fillText('\u2605', w * 0.72, h * 0.12);
    g.font = 'bold 40px Helvetica, Arial, sans-serif'; g.fillText('o', w * 0.33, h * 0.7);
    g.font = 'bold 72px Helvetica, Arial, sans-serif'; g.fillText('S', w * 0.64, h * 0.8);
    g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.5, h * 0.34); g.lineTo(w * 0.5, h * 0.62); g.stroke();
    for (const [y, d] of [[h * 0.34, 1], [h * 0.62, -1]]) { g.beginPath(); g.moveTo(w * 0.4, y + d * 14); g.lineTo(w * 0.5, y); g.lineTo(w * 0.6, y + d * 14); g.stroke(); }
  });
  // the round emblem: a dark disc, a simplified pattern of small white figures in rows
  cell('emblem', (w, h) => {
    g.fillStyle = '#2b2e33'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d8d8d4'; g.fillStyle = '#d8d8d4'; g.lineWidth = 3;
    for (const [dy, n] of [[-52, 3], [-22, 4], [8, 1], [36, 4], [64, 3]]) for (let i = 0; i < n; i++) {
      const x = w / 2 + (i - (n - 1) / 2) * 22, y = h / 2 + dy;
      g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x, y + 9); g.moveTo(x - 7, y - 4); g.lineTo(x, y); g.lineTo(x + 7, y - 4); g.stroke();
    }
    g.fillRect(w / 2 - 46, h / 2 - 1, 92, 4);
  });
  // the café's fascia: its name between its kinds
  cell('daccapo', (w, h) => {
    board(w, h, '#f2efe6');
    g.fillStyle = '#7a1d16'; g.font = 'bold 64px Georgia, "Times New Roman", serif';
    g.fillText('DacCapo', w / 2, h / 2 + 2, 300);
    g.fillStyle = '#2d5a2b'; g.font = 'bold 30px Helvetica, Arial, sans-serif';
    g.fillText('Ristorante', 110, h / 2 + 2, 190); g.fillText('Pizzeria · Café', w - 128, h / 2 + 2, 230);
  });
  cell('allianz', (w, h) => {
    board(w, h, '#f6f6f4');
    g.fillStyle = '#003781'; g.font = 'bold 46px Helvetica, Arial, sans-serif';
    g.fillText('Allianz', w / 2, h / 2 + 2, w - 20);
  });
  cell('simons', (w, h) => {
    board(w, h, '#b8291f');
    g.fillStyle = '#ffffff'; g.font = 'bold 44px Helvetica, Arial, sans-serif';
    g.fillText('Simon\'s', w / 2, h / 2 + 2, w - 20);
  });
  cell('brocki', (w, h) => {
    board(w, h, '#33393f');
    g.fillStyle = '#ffffff'; g.font = 'bold 40px Helvetica, Arial, sans-serif';
    g.fillText('BrockiGrischun', w / 2, h / 2 + 2, w - 24);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  fascia: [0.045, 0.032, 0.024], cornice: [0.62, 0.6, 0.55], coping: [0.34, 0.345, 0.35], canopy: [0.62, 0.6, 0.55], soffit: [0.4, 0.38, 0.33],
  plinth: [0.16, 0.15, 0.14], slab: [0.55, 0.53, 0.48], timber: [0.16, 0.08, 0.035], rail: [0.2, 0.2, 0.2], pane: [0.03, 0.035, 0.042],
  door: [0.17, 0.18, 0.19], louvre: [0.45, 0.46, 0.46], concrete: [0.27, 0.27, 0.26], post: [0.3, 0.31, 0.32], white: [0.6, 0.6, 0.58],
  slate: [0.085, 0.105, 0.095], dormer: [0.2, 0.11, 0.05], recess: [0.03, 0.03, 0.034], pillar: [0.27, 0.275, 0.28],
  frame: [0.035, 0.036, 0.04], sill: [0.5, 0.5, 0.49], rod: [0.45, 0.46, 0.47], doorRib: [0.06, 0.065, 0.07], metal: [0.4, 0.41, 0.42],
  panel: [0.025, 0.03, 0.045], loading: [0.065, 0.07, 0.075], soffitWhite: [0.5, 0.5, 0.48]
};

/** The highest and the lowest ground half a metre before a wall */
function groundAlong(F) {
  let hi = -Infinity, lo = Infinity;
  const n = Math.max(2, Math.ceil(F.len / 2));
  for (let i = 0; i <= n; i++) { const y = groundHeight(...onWall(F, (F.len * i) / n, 0.5)); hi = Math.max(hi, y); lo = Math.min(lo, y); }
  return { hi, lo };
}
/** How far the walls of an outline reach down: a metre under the lowest ground round it */
function baseOf(ring) {
  let lo = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    for (const t of [0, 0.5]) lo = Math.min(lo, groundHeight(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
  }
  return lo - 1;
}

// A stretch of wall from y0 to y1, s0 to s1 along F: its uv on the part's grid (u metres from the wall's middle, v up the
// floors) scaled to the material's reference grid
function wallQuad(B, part, F, s0, s1, y0, y1, windows, tint) {
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  const mid = F.len / 2;
  let kx, v;
  if (part.skin === 'hall') {
    kx = HALL_BAY / (part.bay || HALL_BAY);
    v = (y) => (part.row !== undefined ? y - part.row : 0) + HALL_UP - (windows ? 0 : CLOSED);
  } else {
    kx = BAY / part.bay;
    const ky = STOREY / part.storey;
    v = (y) => (y - part.line) * ky + UP - (windows ? 0 : CLOSED);
  }
  B.quad(part.skin, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1),
    [[(s0 - mid) * kx, v(y0)], [(s1 - mid) * kx, v(y0)], [(s1 - mid) * kx, v(y1)], [(s0 - mid) * kx, v(y1)]],
    { half: windows ? mid * kx : 0, colour: tint });
}

// A volume: its walls from under the ground (or the top of what stands before them) up to its roof: the shops' glass
// and fascia, a closed plinth up to the first floor whose windows clear the ground, the floors, the parapet; the fascia
// or coping round its roof, the roof. Returns the shop walls (their frames) for the canopies' signs
function buildPart(B, part) {
  const ring = outwardRing(part.ring), base = baseOf(ring), top = part.top;
  const shops = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const foot = Math.max(base, coveredHeight(part, F));
    if (foot >= top - 0.02) continue;
    const tint = TINT[onList(part.tints, a, b)?.tint || part.tint];
    const closed = part.closed || F.len < 2.2 || !!onList(part.blank, a, b);
    if (part.skin === 'hall') wallQuad(B, part, F, 0, F.len, foot, top, !closed, tint);
    else {
      const g = groundAlong(F);
      let y = foot;
      const S = part.shop;
      if (S && !closed && foot < S.from - 0.5) {
        // the shop: its glass from the ground, the fascia over it, the canopy before it
        const P = (s, yy) => { const [x, z] = onWall(F, s, 0.02); return [x, yy, z]; };
        const gy0 = foot, gy1 = S.glass;
        B.quad('glass', P(0, gy0), P(F.len, gy0), P(F.len, gy1), P(0, gy1), [[0, gy0 - g.lo], [F.len, gy0 - g.lo], [F.len, gy1 - g.lo], [0, gy1 - g.lo]]);
        B.box('trim', F, 0, F.len, 0, 0.06, foot, g.hi + 0.1, C.plinth);
        wallQuad(B, part, F, 0, F.len, gy1, S.from, false, tint);
        const c0 = S.glass + 0.15, c1 = S.from - 0.15;
        B.box('trim', F, -0.02, F.len + 0.02, 0, S.canopy, c0, c1, C.canopy);
        B.box('trim', F, 0, F.len, 0.02, S.canopy - 0.02, c0 - 0.02, c0, C.soffit);
        // (the long canopy towards the Bahnhofstrasse carries a rail: a terrace over the shops)
        if (F.n[0] < -0.45 && F.n[1] < -0.55 && F.len > 6) {
          B.box('trim', F, 0, F.len, S.canopy - 0.06, S.canopy - 0.02, c1 + 0.88, c1 + 0.93, C.rail);
          for (let s = 0.05; s <= F.len; s += F.len / Math.max(1, Math.round(F.len / 1.6))) B.box('trim', F, s - 0.025, s + 0.025, S.canopy - 0.06, S.canopy - 0.02, c1, c1 + 0.9, C.rail);
        }
        shops.push({ F, part });
        y = S.from;
      }
      if (closed) wallQuad(B, part, F, 0, F.len, y, top, false, tint);
      else {
        // the first floor whose windows clear the ground and the wall's foot
        const ky = STOREY / part.storey;
        const feet = floorFeet(part, y - part.storey);
        const first = feet.find((f) => f + WIN.lo / ky >= Math.max(g.hi + 0.3, y + 0.05)) ?? part.line;
        if (first > y) wallQuad(B, part, F, 0, F.len, y, Math.min(first, top), false, tint);
        if (part.line > Math.max(first, y)) wallQuad(B, part, F, 0, F.len, Math.max(first, y), part.line, true, tint);
        wallQuad(B, part, F, 0, F.len, Math.max(part.line, y), top, false, tint);
      }
    }
    // the fascia (or cornice, coping) round the roof
    const K = part.cornice;
    if (K && foot < top - K.h) B.box('trim', F, -K.out, F.len + K.out, 0, K.out, top - K.h, top + 0.04, C[K.colour]);
  }
  if (part.roof !== false) flatRoof(B, ring, top);
  return shops;
}

/** A thin oriented box collider at world heights (js/buildings.js): its middle, half sizes, the long axis (cs, −sn) */
function obb(cx, cz, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}
/** The collider of a four-cornered outline (a rectangle near enough): along its first wall */
function quadCollider(ring, y0, y1) {
  const F = wallFrame(ring[0], ring[1]);
  let s0 = Infinity, s1 = -Infinity, o0 = Infinity, o1 = -Infinity;
  for (const [x, z] of ring) {
    const s = (x - ring[0][0]) * F.u[0] + (z - ring[0][1]) * F.u[1], o = (x - ring[0][0]) * F.n[0] + (z - ring[0][1]) * F.n[1];
    s0 = Math.min(s0, s); s1 = Math.max(s1, s); o0 = Math.min(o0, o); o1 = Math.max(o1, o);
  }
  const [cx, cz] = onWall(F, (s0 + s1) / 2, (o0 + o1) / 2);
  return obb(cx, cz, (s1 - s0) / 2, (o1 - o0) / 2, F.u[0], -F.u[1], y0, y1);
}

// The DacCapo: its volumes, the balconies over the wing, the signs on the canopies
function buildDacCapo(B) {
  const D = building('daccapo');
  const shops = D.parts.flatMap((p) => buildPart(B, p));
  const Bc = D.balconies, block = D.parts.find((p) => p.id === 'block'), ring = outwardRing(block.ring);
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    if (F.len < 1.2) continue;
    const depth = balconyDepth(Bc.zone, F, Bc.maxDepth);
    if (depth < 0.6) continue;
    for (const y of Bc.floors) {
      B.box('trim', F, 0, F.len, 0, depth, y - 0.2, y, C.slab, { top: 'trim' });
      B.box('trim', F, 0, F.len, depth - 0.07, depth, y, y + Bc.rail, C.timber);
    }
  }
  // the signs: on the canopy's front of the shop wall nearest to each business
  for (const S of D.signs) {
    let best = null;
    for (const { F, part } of shops) {
      if (F.len < S.w + 0.4) continue;
      const s = Math.max(S.w / 2 + 0.2, Math.min(F.len - S.w / 2 - 0.2, (S.at[0] - F.a[0]) * F.u[0] + (S.at[1] - F.a[1]) * F.u[1]));
      const [x, z] = onWall(F, s), d = Math.hypot(x - S.at[0], z - S.at[1]);
      if (!best || d < best.d) best = { F, part, s, d };
    }
    if (!best) continue;
    const { F, part, s } = best, sh = part.shop, mid = (sh.glass + sh.from) / 2;
    B.decal(F, s - S.w / 2, s + S.w / 2, sh.canopy + 0.025, mid - S.h / 2, mid + S.h / 2, S.key);
  }
}

/** A thin oriented box collider along a stretch a → b (plan), `thick` m across, at world heights */
function segCollider(a, b, thick, y0, y1) {
  const F = wallFrame(a, b), [cx, cz] = onWall(F, F.len / 2, 0);
  return obb(cx, cz, F.len / 2, thick / 2, F.u[0], -F.u[1], y0, y1);
}
/** Rows of solar panels on a roof: a row across the line F at every `step` from s0 to s1, its middle `in` m in from the
 * line (F.n points out of the house), each row panels of `w` × `depth` m with a gap, raised `rise` at its back edge */
function solarRows(B, F, S, roofY) {
  const P = (ss, o, y) => { const [x, z] = onWall(F, ss, o); return [x, y, z]; };
  const n = Math.max(1, Math.floor(S.across / (S.w + 0.1)));
  for (let s = S.s0; s <= S.s1 + 1e-6; s += S.step) {
    for (let k = 0; k < n; k++) {
      const o0 = -S.in - S.across / 2 + k * (S.w + 0.1), o1 = o0 + S.w, y0 = roofY + 0.15, y1 = y0 + S.rise;
      // (the panel faces up, tilted towards larger s; its back and the frame under it dark)
      B.quad('trim', P(s, o1, y1), P(s, o0, y1), P(s + S.depth, o0, y0), P(s + S.depth, o1, y0), undefined, { colour: C.panel });
      B.quad('trim', P(s, o0, roofY), P(s, o1, roofY), P(s, o1, y1), P(s, o0, y1), undefined, { colour: C.post });
    }
  }
}

// The long house where the goods hall and the AVIA block stood: their volumes, the track side (the glazed stair, the
// lettering and the emblem, the tall windows, the canopy on its rods over the loading doors, the mark, the kerb), the
// louvre on the south end, the hood and the solar panels on the roof, the loading dock on the east side and the entrance
// canopy on its posts
function buildGoodsHall(B, colliders) {
  const H = building('goods-hall');
  for (const p of H.parts) buildPart(B, p);
  const T = H.front, F = wallFrame(T.a, T.b), o = T.off;
  const gAt = (s0, s1) => { let lo = Infinity; for (let s = s0; s <= s1 + 1e-6; s += Math.max(0.5, (s1 - s0) / 6)) lo = Math.min(lo, groundHeight(...onWall(F, s, 0.6))); return lo; };
  // the glazed stair: glass on the track side and round the corner on the north end, dark mullions and transoms
  {
    const G = T.glazing, g = gAt(G.s0, G.s1), y0 = g + G.g0, y1 = g + G.g1;
    const pane = (W, s0, s1, off) => {
      const P = (ss, y) => { const [x, z] = onWall(W, ss, off); return [x, y, z]; };
      B.quad('glass', P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, 0], [s1, 0], [s1, y1 - y0], [s0, y1 - y0]]);
      B.box('trim', W, s0 - 0.06, s1 + 0.06, off - 0.02, off + 0.05, y0 - 0.12, y0, C.frame);
      B.box('trim', W, s0 - 0.06, s1 + 0.06, off - 0.02, off + 0.05, y1, y1 + 0.12, C.frame);
      for (let s = s0; s <= s1 + 1e-6; s += (s1 - s0) / Math.max(1, Math.round((s1 - s0) / G.mullion))) B.box('trim', W, s - 0.04, s + 0.04, off, off + 0.06, y0, y1, C.frame);
      for (let y = y0 + G.transom; y < y1 - 0.5; y += G.transom) B.box('trim', W, s0, s1, off, off + 0.06, y - 0.04, y + 0.04, C.frame);
    };
    pane(F, G.s0, G.s1, o);
    const N = building('goods-hall').parts.find((p) => p.id === 'avia').blank[1], NF = wallFrame(N.a, N.b);
    pane(NF, 0.15, NF.len - 0.15, 0.04);
  }
  // the lettering and the emblem
  {
    const L = T.letters, g = gAt(L.s0, L.s1);
    B.decal(F, L.s0, L.s1, o, g + L.g0, g + L.g1, 'letters');
    const E = T.emblem, ge = gAt(E.s - E.d / 2, E.s + E.d / 2);
    B.decal(F, E.s - E.d / 2, E.s + E.d / 2, o, ge + E.g - E.d / 2, ge + E.g + E.d / 2, 'emblem');
    const M = T.mark, gm = gAt(M.s - M.w / 2, M.s + M.w / 2);
    B.decal(F, M.s - M.w / 2, M.s + M.w / 2, o, gm + M.g0, gm + M.g1, 'mark');
  }
  // the tall windows: the glass a little in from the wall's face, a dark frame round it, the lights' mullions, a transom
  {
    const W = T.windows;
    for (let k = 0; k < W.n; k++) {
      const s0 = W.s0 + k * W.pitch, s1 = s0 + W.w;
      const P = (ss, y) => { const [x, z] = onWall(F, ss, o - 0.08); return [x, y, z]; };
      B.quad('glass', P(s0, W.y0), P(s1, W.y0), P(s1, W.y1), P(s0, W.y1), [[s0, 0], [s1, 0], [s1, W.y1 - W.y0], [s0, W.y1 - W.y0]]);
      // (the frames reach back 0.45 m: the hall's wall lies up to 0.25 m behind the front's line)
      B.box('trim', F, s0 - 0.1, s1 + 0.1, o - 0.45, o + 0.02, W.y0 - 0.1, W.y0, C.frame);
      B.box('trim', F, s0 - 0.1, s1 + 0.1, o - 0.45, o + 0.02, W.y1, W.y1 + 0.1, C.frame);
      for (let i = 0; i <= W.lights; i++) { const s = s0 + (i * W.w) / W.lights; B.box('trim', F, s - 0.05, s + 0.05, o - (i % W.lights ? 0.1 : 0.45), o, W.y0, W.y1, C.frame); }
      B.box('trim', F, s0, s1, o - 0.1, o - 0.02, W.y0 + 2.6 - 0.04, W.y0 + 2.6 + 0.04, C.frame);
      B.box('trim', F, s0 - 0.12, s1 + 0.12, o, o + 0.12, W.y0 - 0.16, W.y0 - 0.1, C.sill);
    }
  }
  // the canopy: a white slab out from the wall, a fascia round it, the raking rods from its front edge to the wall
  {
    const K = T.canopy, g = gAt(K.s0, K.s1), y0 = g + K.g, y1 = y0 + K.thick;
    B.box('trim', F, K.s0, K.s1, o - 0.45, o + K.depth, y0, y1, C.white, { top: 'roof' });
    for (let i = 0; i < K.rods; i++) {
      const s = K.s0 + 0.6 + (i * (K.s1 - K.s0 - 1.2)) / (K.rods - 1);
      const [x0, z0] = onWall(F, s, o + K.depth - 0.1), [x1, z1] = onWall(F, s, o);
      const a = [x0, y1 + 0.05, z0], b = [x1, y1 + K.rodUp, z1];
      const d = 0.025, side = [F.u[0] * d, 0, F.u[1] * d];
      B.quad('trim', [a[0] - side[0], a[1], a[2] - side[2]], [a[0] + side[0], a[1], a[2] + side[2]], [b[0] + side[0], b[1], b[2] + side[2]], [b[0] - side[0], b[1], b[2] - side[2]], undefined, { colour: C.rod });
      B.quad('trim', [a[0] + side[0], a[1], a[2] + side[2]], [a[0] - side[0], a[1], a[2] - side[2]], [b[0] - side[0], b[1], b[2] - side[2]], [b[0] + side[0], b[1], b[2] + side[2]], undefined, { colour: C.rod });
    }
    // the loading doors: dark grey, ribbed, from the kerb up
    for (const D of T.doors) {
      const gd = gAt(D.s - D.w / 2, D.s + D.w / 2);
      B.box('trim', F, D.s - D.w / 2, D.s + D.w / 2, o - 0.45, o - 0.04, gd - 0.3, gd + D.g, C.loading);
      for (let y = gd + 0.5; y < gd + D.g; y += 0.5) B.box('trim', F, D.s - D.w / 2, D.s + D.w / 2, o - 0.04, o - 0.02, y - 0.02, y + 0.02, C.doorRib);
      B.box('trim', F, D.s - D.w / 2 - 0.08, D.s + D.w / 2 + 0.08, o - 0.45, o + 0.02, gd + D.g, gd + D.g + 0.08, C.frame);
    }
    const R = T.kerb, gk = gAt(R.s0, R.s1);
    B.box('trim', F, R.s0, R.s1, o - 0.45, o + R.depth, gk - 0.4, gk + R.g, C.concrete, { top: 'trim' });
  }
  // the louvre high on the south end
  { const Lv = H.louvre, LF = wallFrame(Lv.a, Lv.b); B.box('trim', LF, Lv.s - Lv.w / 2, Lv.s + Lv.w / 2, 0, 0.06, Lv.y0, Lv.y1, C.louvre); }
  // the roof: the hood at the south end, the solar panels across it
  {
    const top = H.parts[0].top, R = H.roofKit, Hd = R.hood;
    B.box('trim', F, Hd.s - Hd.w / 2, Hd.s + Hd.w / 2, -Hd.in - Hd.w / 2, -Hd.in + Hd.w / 2, top - 0.1, top + Hd.h, C.metal);
    B.box('trim', F, Hd.s - Hd.w / 2 - 0.15, Hd.s + Hd.w / 2 + 0.15, -Hd.in - Hd.w / 2 - 0.15, -Hd.in + Hd.w / 2 + 0.15, top + Hd.h, top + Hd.h + 0.18, C.metal);
    solarRows(B, F, R.solar, top);
  }
  // the dock: a concrete prism from under the ground to its top
  const dock = outwardRing(H.dock.ring), dLow = baseOf(dock);
  for (let i = 0; i < dock.length; i++) {
    const D = wallFrame(dock[i], dock[(i + 1) % dock.length]);
    B.box('trim', D, 0, D.len, -0.05, 0, dLow, H.dock.top, C.concrete);
  }
  flatRoof(B, dock, H.dock.top, { bucket: 'trim', colour: C.concrete });
  colliders.push(quadCollider(H.dock.ring, dLow, H.dock.top));
  // the canopy: a slab along its long side, two posts at its free end
  const K = H.canopy, R = K.ring, KF = wallFrame(R[3], R[0]);
  const width = Math.abs((R[2][0] - R[3][0]) * KF.n[0] + (R[2][1] - R[3][1]) * KF.n[1]);
  B.box('trim', KF, 0, KF.len, 0, width, K.top - K.depth, K.top, C.white, { top: 'roof' });
  B.box('trim', KF, -0.02, KF.len + 0.02, -0.02, width + 0.02, K.top - K.depth - 0.02, K.top - K.depth + 0.12, C.fascia);
  for (const [x, z] of K.posts) {
    const g = groundHeight(x, z), P = { a: [x, z], u: KF.u, n: KF.n };
    B.box('trim', P, -0.1, 0.1, -0.1, 0.1, g - 0.3, K.top - K.depth, C.post);
    colliders.push(obb(x, z, 0.12, 0.12, KF.u[0], -KF.u[1], g - 0.3, K.top - K.depth));
  }
}

// The block of flats beside the platform: its volume, the balconies in its south-east corner (slabs, black rails, the
// roof slab over them), the solar panels, the garden wall along the platform
function buildPlatformHouse(B, colliders) {
  const P = building('platform-house'), house = P.parts[0];
  buildPart(B, house);
  const Lg = P.loggia, lr = outwardRing(Lg.ring);
  const slab = (y0, y1) => {
    for (let i = 0; i < lr.length; i++) {
      const W = wallFrame(lr[i], lr[(i + 1) % lr.length]);
      if (onList(Lg.open, lr[i], lr[(i + 1) % lr.length])) B.box('trim', W, 0, W.len, -0.02, 0.02, y0, y1, C.white);
    }
    flatRoof(B, lr, y1, { bucket: 'trim', colour: C.white });
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(lr.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const p = [lr[i], lr[j], lr[k]].map((q) => [q[0], y0, q[1]]);
      // (facing down whichever way the triangulation turned)
      const down = (p[1][2] - p[0][2]) * (p[2][0] - p[0][0]) - (p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) < 0;
      const t = down ? p : [p[0], p[2], p[1]];
      B.tri('trim', t[0], t[1], t[2], undefined, { colour: C.soffitWhite });
    }
  };
  for (const y of Lg.floors) {
    slab(y - Lg.slab, y);
    for (const e of Lg.open) {
      const W = wallFrame(e.a, e.b);
      // (the rail's frame: the open side seen from outside, its posts every 0.12 m drawn as a dark band of bars)
      const Wf = pointInRing(Lg.ring, ...onWall(W, W.len / 2, 0.2)) ? wallFrame(e.b, e.a) : W;
      B.box('trim', Wf, 0.05, Wf.len - 0.05, -0.1, -0.05, y + Lg.rail - 0.05, y + Lg.rail, C.rail);
      for (let s = 0.1; s < Wf.len - 0.05; s += 0.12) B.box('trim', Wf, s - 0.012, s + 0.012, -0.09, -0.065, y, y + Lg.rail - 0.05, C.rail);
    }
  }
  slab(house.top - Lg.roof, house.top);
  // the solar panels on the roof
  const S = P.solar;
  solarRows(B, wallFrame(S.a, S.b), S, house.top);
  // the garden wall: white, its coping, a collider along each stretch
  const Gw = P.gardenWall;
  for (let i = 0; i + 1 < Gw.pts.length; i++) {
    const W = wallFrame(Gw.pts[i], Gw.pts[i + 1]);
    let lo = Infinity;
    for (let s = 0; s <= W.len; s += 1) lo = Math.min(lo, groundHeight(...onWall(W, s, 0)));
    B.box('trim', W, -0.02, W.len + 0.02, -Gw.thick / 2, Gw.thick / 2, lo - 0.4, Gw.top, C.white);
    B.box('trim', W, -0.04, W.len + 0.04, -Gw.thick / 2 - 0.03, Gw.thick / 2 + 0.03, Gw.top, Gw.top + 0.06, C.coping);
    colliders.push(segCollider(Gw.pts[i], Gw.pts[i + 1], Gw.thick, lo - 0.4, Gw.top + 0.06));
  }
}

// The Heineken hall: its walls, the mansard with its windows, the flat top, the sign
function buildHeineken(B) {
  const H = building('heineken');
  for (const p of H.parts) buildPart(B, p);
  const M = H.mansard, eave = H.parts[0].ring, topRing = M.ring;
  // (both rings turned as wallFrame wants them, point by point)
  const flip = ringArea2(eave) > 0;
  const E = flip ? [...eave].reverse() : eave, T = flip ? [...topRing].reverse() : topRing;
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  for (let i = 0; i < E.length; i++) {
    const j = (i + 1) % E.length;
    const a = [E[i][0], M.eave, E[i][1]], b = [E[j][0], M.eave, E[j][1]], c = [T[j][0], M.top, T[j][1]], d = [T[i][0], M.top, T[i][1]];
    B.quad('trim', a, b, c, d, [[0, 0], [1, 0], [1, 1], [0, 1]], { colour: C.slate });
    // the roof windows: dark panes a few centimetres over the slope, in timber frames
    const len = Math.hypot(E[j][0] - E[i][0], E[j][1] - E[i][1]);
    const n = Math.floor(len / M.windows);
    if (n < 1) continue;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
    const at = (t, h, off) => {
      // (t along the slope's eave, h from 0 at the eave to 1 at the top)
      const lo = lerp(E[i], E[j], t), hi = lerp(T[i], T[j], t), p = lerp(lo, hi, h);
      return [p[0] + nx * off, M.eave + (M.top - M.eave) * h + ny * off, p[1] + nz * off];
    };
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, w = 0.6 / len;
      const q = (t0, t1, h0, h1, off, colour) => B.quad('trim', at(t0, h0, off), at(t1, h0, off), at(t1, h1, off), at(t0, h1, off), [[0, 0], [1, 0], [1, 1], [0, 1]], { colour });
      q(t - w - 0.08 / len, t + w + 0.08 / len, 0.2, 0.68, 0.03, C.dormer);
      q(t - w, t + w, 0.24, 0.64, 0.05, C.pane);
    }
  }
  flatRoof(B, T, M.top);
  const S = H.sign, F = wallFrame(S.a, S.b), mid = F.len * S.at;
  B.decal(F, mid - S.w / 2, mid + S.w / 2, 0.04, S.y0, S.y1, 'heineken');
  // (a lamp arm over the board's ends, as on the photograph)
  for (const t of [-0.32, 0.32]) B.box('trim', F, mid + t * S.w - 0.04, mid + t * S.w + 0.04, 0.04, 0.6, S.y1 + 0.25, S.y1 + 0.31, C.rail);
}

// The grey blocks: their volumes, the recessed ground floor at the flats' south-west corner with its pillars
function buildGreyBlocks(B) {
  for (const id of ['grey-flats', 'grey-end']) for (const p of building(id).parts) buildPart(B, p);
  const U = building('grey-flats').undercroft, ring = outwardRing(building('grey-flats').parts[0].ring);
  const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
  for (const [to, L] of [U.along, U.end]) {
    const i = ring.findIndex((q, k) => { const r = ring[(k + 1) % ring.length]; return (near(q, U.corner) && near(r, to)) || (near(q, to) && near(r, U.corner)); });
    if (i < 0) continue;
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
    const [s0, s1] = near(ring[i], U.corner) ? [0, L] : [F.len - L, F.len];
    const g = groundAlong(F);
    B.box('trim', F, s0, s1, 0, 0.03, g.lo - 0.3, U.y1, C.recess);
    for (let s = s0 + 0.25; s <= s1 - 0.2; s += (s1 - s0 - 0.5) / Math.max(1, Math.round((s1 - s0) / 3.2))) B.box('trim', F, s - 0.18, s + 0.18, 0.03, 0.32, g.lo - 0.3, U.y1, C.pillar);
    B.box('trim', F, s0, s1, 0.03, 0.34, U.y1 - 0.3, U.y1, C.pillar);
  }
}

/**
 * Builds the houses round the Bahnhof Davos Dorf into `scene`. Returns { group, colliders }: the walls' colliders are
 * js/buildings.js' on the registered outlines; these are the loading dock and the canopy's posts, which stand free of
 * them.
 */
export function buildBhfDorfUmgebung(scene) {
  const root = new THREE.Group();
  root.name = 'Bahnhof Davos Dorf, its neighbours';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls: ['plaster', 'flats', 'grey', 'hall'], name: 'Bhf Dorf' }), M = materials();
  const colliders = [];
  buildDacCapo(B);
  buildGoodsHall(B, colliders);
  buildPlatformHouse(B, colliders);
  buildHeineken(B);
  buildGreyBlocks(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return settled('bhf-dorf-umgebung', { group: root, colliders });
}
