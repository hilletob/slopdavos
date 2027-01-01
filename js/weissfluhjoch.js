import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, hash, mix, mx_noise_float, mx_worley_noise_vec2, smoothstep, step, uv, vec3 } from 'three/tsl';
import { addLevelArea, groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { funicularTrack } from './funicular-track.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { thinWall, tools } from './beiz-kit.js';
import { windowDepth } from './window-depth.js';
import {
  WEISSFLUHJOCH, footprints, skinOf, hallBoxes, onWall, outFrame, outwardRing, partAt, partById, roofAt, ropeCrossing, segmentInBox, wallFrame
} from './weissfluhjoch-data.js';
import { carveStation } from './parsenn-rooms.js';

export { WEISSFLUHJOCH };

// The Weissfluhjoch rebuilt by hand (js/weissfluhjoch-data.js: what stands where, how high, after which photographs),
// standing in for its swissBUILDINGS3D volumes. The walls' skins are drawn by one material from their uv (metres along the
// wall from its middle; metres over y 1100 plus a thousand per skin), the windows in their bays; the piers of field stones, the
// rails, the awning, the terrace with its tables and parasols, the Gipfelbahn's mouths and the masts are boxes in one
// vertex-coloured mesh, the lettering and the flags on one canvas atlas. Nothing stands in the funicular's hall
// underground (js/bergbahnen.js undergroundEnds): the walls over it start above its ceiling.

excludeBuildings(WEISSFLUHJOCH.exclude);
// (the player's walls on the surveyed volumes, not on OSM's outlines: js/landmarks.js; the parts on no footprint of
// OSM's bring their own colliders; on the terrace and the yards one walks)
for (const [osm, rings] of Object.entries(footprints())) SURVEYED_FOOTPRINTS.set(osm, rings);
for (const p of WEISSFLUHJOCH.parts) if (p.deck) addLevelArea(p.ring.flat(), p.top);
addLevelArea(WEISSFLUHJOCH.terrace.ring.flat(), WEISSFLUHJOCH.terrace.y);

const STYLES = { slf: 0, sheets: 1, parsenn: 2, panel: 3, plain: 4, yellow: 5, oxblood: 6, redblock: 7, stone: 8, larch: 9, boards: 10 };
const Y0 = 1100; // v's zero
const W = WEISSFLUHJOCH, RED = [0.56, 0.06, 0.018];
// Each skin's rows of windows: [the storey's foot, the sill over it] (a wall's lowest windows start over the highest
// ground along it, a closed plinth under them), in the skin's own heights (world + skinShift), and its bays
const BAYS = { slf: 2.9, sheets: 3, parsenn: 2.45, panel: 2.7, plain: 5.6, yellow: 2.6, oxblood: 3.0, redblock: 2.8, stone: 3.1, larch: 2.3, boards: 4.2 };
const up = (n, from, h, sill) => Array.from({ length: n }, (_, k) => [from + k * h, sill]);
const ROWS = {
  slf: [[W.slf.stone, 1.75], [W.slf.stone + W.slf.storey, 0.85], [W.slf.stone + 2 * W.slf.storey, 0.85], [W.slf.larch, 0.4]],
  sheets: [], parsenn: [[W.parsenn.terrace, 0.6], [W.parsenn.high[0], 0.1]], stone: [[W.parsenn.terrace, 0.6], [W.parsenn.high[0], 0.1]],
  panel: up(8, Y0, W.panel.storey, 0.95), plain: up(5, W.station.floor, W.station.storey, 0.85), yellow: up(5, Y0, W.yellow.storey, 0.9),
  oxblood: up(5, Y0, W.yellow.storey, 1.0), redblock: up(3, Y0, W.yellow.storey, 0.9), larch: [[W.larch.stone, W.larch.sill - W.larch.stone]], boards: [[W.larch.stone, 1.6]]
};
// The phone's plain skins: the mean colour, a row of windows per storey from `base`
const SIMPLE = {
  slf: { rgb: [0.3, 0.25, 0.19], base: W.slf.stone + W.slf.storey, h: W.slf.storey, lo: 0.85, hi: 2.1, bay: 2.9, half: 0.55 },
  parsenn: { rgb: [0.2, 0.1, 0.06], base: W.parsenn.terrace, h: 4.4, lo: 0.6, hi: 2.8, bay: 2.45, half: 1.0 },
  plain: { rgb: [0.42, 0.42, 0.4], base: Y0, h: W.panel.storey, lo: 0.95, hi: 2.25, bay: 2.7, half: 0.6 },
  yellow: { rgb: [0.5, 0.35, 0.07], base: Y0, h: W.yellow.storey, lo: 0.9, hi: 2.3, bay: 2.6, half: 0.55 },
  oxblood: { rgb: [0.17, 0.045, 0.032], base: Y0, h: W.yellow.storey, lo: 1.0, hi: 2.2, bay: 3.0, half: 0.5 }
};
// (on the phone some skins share a mesh)
const MOBILE_BUCKET = { slf: 'slf', stone: 'slf', larch: 'slf', boards: 'slf', parsenn: 'parsenn', sheets: 'plain', panel: 'plain', plain: 'plain', yellow: 'yellow', oxblood: 'oxblood', redblock: 'oxblood' };

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.24, 0.24, 0.235], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
  M.glass = SIMPLE_SKINS.glow([0.1, 0.13, 0.14], 0.1, 0.8, [1.0, 0.8, 0.58], 0.15);
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: a skin per mesh, the mean colours, a lit band per floor at night)
    for (const [k, s] of Object.entries(SIMPLE)) M[k] = SIMPLE_SKINS.windowed(s.rgb, s.h, s.lo / s.h, s.hi / s.h, 0.9, 0.35, { bay: s.bay, half: s.half });
  } else M.walls = wallMaterial();
  return M;
}

// The walls' material: the skins, chosen by v's thousands
function wallMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  const U = uv().x, V = uv().y, style = floor(V.add(500).div(1000)), y = V.sub(style.mul(1000)); // m over Y0
  const half = attribute('aHalf', 'float'), fine = fade(8, 28), mid = fade(20, 80), glow = nightGlow(), one = float(1);
  const is = (k) => step(abs(style.sub(k)), float(0.5)), over = (h) => step(h - Y0, y), band = (lo, hi) => over(lo).mul(one.sub(over(hi)));
  // a bay grid w m wide: the bay, metres from its middle, 1 where a window hw m each side fits in the wall
  const grid = (w, hw) => { const bay = floor(U.div(w).add(0.5)); return { bay, bu: U.sub(bay.mul(w)), open: step(abs(bay.mul(w)).add(hw + 0.3), half) }; };
  // rows of storeys `h` m from `base`: the storey and metres up from its foot
  const rows = (base, h) => { const sv = y.sub(base - Y0), st = floor(sv.div(h)); return { st, fv: sv.sub(st.mul(h)) }; };
  const S = W.slf, P = W.parsenn, L = W.larch, Y = W.yellow.storey, some = (g, st, seed, share) => step(1 - share, hash(g.bay.mul(13.7).add(st.mul(7.1)).add(seed)));
  // The windows of all skins, sunk into the wall (js/window-depth.js): where they stand, chosen by the skin before the skins are drawn
  const openings = () => {
    const all = [], add = (k, zone, g, fv, hw, lo, hi, there = one) => all.push({ on: is(k).mul(zone), bu: g.bu, fv, hw, lo, hi, open: g.open.mul(there) });
    const g0 = grid(BAYS.slf, 0.6), sr = rows(S.stone, S.storey).fv, above = over(S.stone + S.storey);
    add(0, one.sub(above), g0, sr, 0.5, 1.75, 2.3); add(0, above.mul(one.sub(over(S.solar1))), g0, sr, 0.58, 0.85, 2.1);
    add(0, band(S.larch, S.solar2), g0, y.sub(S.larch - Y0), 1.05, 0.4, 1.62);
    for (const [k, w, hw] of [[2, BAYS.parsenn, 0.98], [8, BAYS.stone, 1.0]]) {
      const g = grid(w, hw), high = over(P.high[0] - 0.8);
      add(k, one.sub(high), g, y.sub(P.terrace - Y0), hw, P.low[0] - P.terrace + 0.1, P.low[1] - P.terrace - 0.1); add(k, high, g, y.sub(P.high[0] - Y0), hw, 0.1, P.high[1] - P.high[0] - 0.1);
    }
    const pr = rows(Y0, W.panel.storey), g3 = grid(BAYS.panel, 0.6), yr = rows(Y0, Y), g6 = grid(BAYS.oxblood, 0.5), t = rows(W.station.floor, W.station.storey), g4 = grid(BAYS.plain, 1.15);
    add(3, one, g3, pr.fv, 0.6, 0.95, 2.25); add(4, one, g4, t.fv, 1.15, 0.85, 2.45, some(g4, t.st, 0, 0.45));
    add(5, one, grid(BAYS.yellow, 0.55), yr.fv, 0.55, 0.9, 2.3); add(6, one, g6, yr.fv, 0.5, 1.0, 2.2, some(g6, yr.st, 3, 0.35));
    add(7, one.sub(over(Y0 + 3 * Y)), grid(BAYS.redblock, 0.75), yr.fv, 0.75, 0.9, 2.2);
    add(9, one, grid(BAYS.larch, 0.95), y.sub(L.stone - Y0), 0.95, L.sill - L.stone, L.head - L.stone); add(10, one, grid(BAYS.boards, 0.75), y.sub(L.stone - Y0), 0.75, 1.6, 2.9);
    const sum = (f) => all.reduce((a, o) => a.add(o.on.mul(f(o))), float(0)).toVar();
    // (where no window can be, one of a metre that is shut)
    return { bu: sum((o) => o.bu), fv: sum((o) => o.fv), open: sum((o) => o.open), half: sum((o) => o.hw).max(0.1), lo: sum((o) => o.lo), hi: sum((o) => o.hi).max(0.2) };
  };
  const sunk = windowDepth(openings()), frame = sunk.win, pane = sunk.shape(0.07);
  const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.075, 0.09, 0.1), worldNoise(0.08));
  const warm = twoTones([1.0, 0.74, 0.46], [0.86, 0.9, 1.0], 0.7);

  // Rubble stone: rounded field stones of 0.2–0.4 m (the cells, darker towards their rims, each its own tone) in lime
  // mortar (the cells' borders); the stones stay to ~40 m, then ease into the mottled mean
  const cells = mx_worley_noise_vec2(vec3(U.mul(3.3), y.mul(3.9), style.mul(5.1)));
  const joint = smoothstep(0.26, 0.08, cells.y.sub(cells.x)), rim = smoothstep(0.25, 0.8, cells.x);
  const tone = mx_noise_float(vec3(U.mul(3.3), y.mul(3.9), float(11.3))).mul(0.45).add(mx_noise_float(vec3(U.mul(0.9), y.mul(1.1), float(2.1))).mul(0.25)).add(0.5).clamp(0, 1);
  const rubble = (dark, light, mortar, mean) => mix(vec3(...mean).mul(worldNoise(0.4).mul(0.3).add(0.85)), mix(mix(vec3(...dark), vec3(...light), tone).mul(one.sub(rim.mul(0.25))), vec3(...mortar), joint.mul(fade(10, 60).mul(0.3).add(0.6))), fade(40, 110));
  // (the institute's: ochre-grey with the darker stones at its corners; the restaurant's: green-grey serpentine in light mortar)
  const warmStone = rubble([0.1, 0.085, 0.06], [0.4, 0.33, 0.22], [0.4, 0.34, 0.25], [0.28, 0.23, 0.155]), greyStone = rubble([0.045, 0.05, 0.048], [0.2, 0.205, 0.185], [0.25, 0.24, 0.215], [0.135, 0.135, 0.125]);
  // Boards: upright or lying ones w m wide, streaked along their length
  const boards = (across, along, w, a, b) => mix(vec3(...a), vec3(...b), mx_noise_float(vec3(floor(across.div(w)).mul(3.7), along.mul(0.5), float(4.7))).mul(0.35).add(worldNoise(0.5).mul(0.35)).add(0.35).clamp(0, 1))
    .mul(one.sub(smoothstep(0.38, 0.47, abs(fract(across.div(w)).sub(0.5))).mul(fade(14, 50)).mul(0.5)));
  // Solar panels: blue-black cells in silver frames every 1.05 m and along the strip's edges (`from` its foot, h its height)
  const solar = (from, h) => { const v = y.sub(from - Y0).div(h), line = smoothstep(0.455, 0.48, abs(fract(U.div(1.05)).sub(0.5))).max(smoothstep(0.44, 0.47, abs(v.sub(0.5)))).mul(mid); return mix(mix(vec3(0.016, 0.022, 0.036), vec3(0.045, 0.055, 0.08), worldNoise(0.6)), vec3(0.3, 0.31, 0.32), line); };
  const oxblood = mix(vec3(0.13, 0.032, 0.024), vec3(0.2, 0.052, 0.038), worldNoise(0.3)).mul(one.sub(smoothstep(0.46, 0.49, abs(fract(U.div(0.9)).sub(0.5))).mul(mid).mul(0.35)));
  const light = mix(vec3(0.42, 0.415, 0.39), vec3(0.5, 0.495, 0.47), worldNoise(0.3));
  const skins = []; // [the wall's colour, its frames', roughness, metalness, the share of lit windows, their bay, storey]
  const skin = (c, f, { rough = float(0.9), metal = float(0), share = 0.2, bay = 2.8, storey = 3 } = {}) => skins.push({ c: mix(c, f, frame), rough, metal, lit: litWindow(floor(U.div(bay).add(0.5)), floor(y.div(storey)), 41 + skins.length * 2, { share, late: share / 4, tone: warm }) });
  {
    // 0 the institute's long block: field stones with brown shutters, panels, the larch storey, panels
    const g = grid(BAYS.slf, 0.6), sr = rows(S.stone, S.storey), stone = one.sub(over(S.solar1)), strip = band(S.solar1, S.larch).add(over(S.solar2));
    // (the shutters: two leaves of orange-brown boards, their slats across, none in the basement)
    const shutter = rectMask(abs(g.bu).sub(0.9), sr.fv, 0.27, 0.8, 2.15).mul(stone).mul(over(S.stone + S.storey)).mul(g.open);
    let c = mix(warmStone, boards(U, y, 0.14, [0.15, 0.065, 0.03], [0.34, 0.17, 0.085]), over(S.larch));
    c = mix(c, mix(vec3(0.3, 0.095, 0.03), vec3(0.38, 0.14, 0.05), worldNoise(0.9)).mul(one.sub(smoothstep(0.38, 0.48, abs(fract(sr.fv.div(0.16)).sub(0.5))).mul(fine).mul(0.35))), shutter);
    c = mix(c, vec3(0.42, 0.4, 0.35), rectMask(g.bu, sr.fv, 0.68, 0.73, 0.85).mul(stone).mul(over(S.stone + S.storey)).mul(g.open));
    c = mix(mix(c, solar(S.solar1, 1), band(S.solar1, S.larch)), solar(S.solar2, S.top - S.solar2), over(S.solar2));
    skin(c, vec3(0.24, 0.1, 0.045), { rough: mix(float(0.9), float(0.3), strip), metal: strip.mul(0.35), share: 0.3, bay: BAYS.slf });
  }
  {
    // 1 tall grey sheets (the emblem's tower, the box on the yellow house): a seam every 1.2 m, a joint every 2.6 m up
    const seam = smoothstep(0.46, 0.49, abs(fract(U.div(1.2)).sub(0.5))).max(smoothstep(0.475, 0.495, abs(fract(y.div(2.6)).sub(0.5)))).mul(mid);
    skin(mix(vec3(0.27, 0.285, 0.29), vec3(0.36, 0.375, 0.38), worldNoise(0.45)).mul(one.sub(seam.mul(0.35))), vec3(0.2), { rough: float(0.55), metal: float(0.25) });
  }
  {
    // 2 the restaurant's boards, lying, dark brown, with the two ribbons of windows in red; 8 its other walls, field stones
    // with single windows in red frames
    const red = mix(vec3(0.5, 0.05, 0.015), vec3(0.6, 0.075, 0.022), worldNoise(0.5)), ribbon = band(...P.low).add(band(...P.high)).mul(step(0.1, half));
    const timber = boards(y, U, 0.19, [0.045, 0.026, 0.016], [0.13, 0.078, 0.046]);
    skin(mix(timber, red, ribbon), red, { rough: mix(float(0.88), float(0.55), ribbon), share: 0.25, bay: BAYS.parsenn });
    // 3 light panels (the white house, the institute's top storey): joints every 1.35 m, dark frames
    const joints = smoothstep(0.47, 0.492, abs(fract(U.div(1.35)).sub(0.5))).mul(mid);
    skin(light.mul(one.sub(joints.mul(0.3))), vec3(0.12, 0.12, 0.12), { share: 0.2, bay: BAYS.panel });
    // 4 board-marked concrete: the formwork's boards every 0.55 m, damp streaking down it
    const streak = mx_noise_float(vec3(U.mul(2.6), y.mul(0.12), float(9.1))).mul(0.5).add(0.5), form = one.sub(smoothstep(0.44, 0.49, abs(fract(y.div(0.55)).sub(0.5))).mul(fine).mul(0.15));
    skin(mix(vec3(0.27, 0.265, 0.25), vec3(0.38, 0.375, 0.355), worldNoise(0.25).mul(0.5).add(streak.mul(0.5))).mul(form), vec3(0.14), { rough: float(0.93), bay: BAYS.plain });
    // 5 the yellow house: plaster, white frames; 6 red-brown sheets with standing seams
    skin(mix(vec3(0.46, 0.31, 0.06), vec3(0.55, 0.39, 0.085), worldNoise(0.3)), vec3(0.6, 0.6, 0.58), { share: 0.3, bay: BAYS.yellow });
    skin(oxblood, vec3(0.05), { rough: float(0.55), metal: float(0.25), bay: BAYS.oxblood });
    // 7 the lifts' halls: light plaster under a red-brown upper storey with its row of windows
    const upper = over(W.redblock.upper);
    skin(mix(light, oxblood, upper), mix(vec3(0.3), vec3(0.06, 0.05, 0.05), upper), { rough: mix(float(0.9), float(0.55), upper), metal: upper.mul(0.25), bay: BAYS.redblock });
    skin(greyStone, red, { rough: float(0.92), share: 0.25, bay: BAYS.stone });
  }
  {
    // 9 the house behind the institute's block towards the sun: boards, a long row of windows, panels up to the roof; 10 its
    // other sides: silver-grey boards over a foot of stones
    const grey = mix(greyStone, boards(U, y, 0.16, [0.12, 0.1, 0.08], [0.27, 0.235, 0.19]), over(L.stone)), strip = over(L.solar);
    skin(mix(mix(warmStone, boards(U, y, 0.14, [0.11, 0.05, 0.026], [0.25, 0.125, 0.065]), over(L.stone)), solar(L.solar, L.top - L.solar), strip), vec3(0.2, 0.09, 0.04), { rough: mix(float(0.9), float(0.3), strip), metal: strip.mul(0.35), share: 0.3, bay: BAYS.larch });
    skin(grey, vec3(0.16, 0.08, 0.04), { bay: BAYS.boards });
  }
  const pick = (f) => skins.slice(1).reduce((acc, k, i) => mix(acc, f(k), is(i + 1)), f(skins[0]));
  sunk.finish(m, mix(pick((k) => k.c), glassC, pane));
  m.roughnessNode = mix(pick((k) => k.rough), float(0.12), pane);
  m.metalnessNode = mix(pick((k) => k.metal), float(0.5), pane);
  m.emissiveNode = pick((k) => k.lit).mul(pane).mul(glow);
  // (the metal of a wall's sheets is no glass)
  sunk.mirror(m, sunk.shape(0.1), floor(U.div(2.6)).add(floor(y.div(3.1)).mul(7.3)));
  return m;
}

// --- The lettering and the flags: one canvas atlas -------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = { parsenn: [0, 0, 1024, 190], slf: [0, 196, 512, 252], sign: [516, 196, 300, 94], swiss: [820, 196, 64, 300], gr: [888, 196, 64, 300], house: [956, 196, 64, 300] };

/** The institute's emblem, simplified: a six-armed snowflake (each arm with two pairs of twigs) round a plain cross */
function snowflake(g, cx, cy, r, colour) {
  g.save(); g.translate(cx, cy);
  g.strokeStyle = colour; g.lineCap = 'round'; g.lineWidth = r * 0.11;
  for (let k = 0; k < 6; k++) {
    g.save(); g.rotate((k * Math.PI) / 3);
    g.beginPath(); g.moveTo(0, -r * 0.42); g.lineTo(0, -r);
    for (const [at, len] of [[0.62, 0.22], [0.82, 0.15]]) {
      g.moveTo(0, -r * at); g.lineTo(-r * len, -r * (at + len));
      g.moveTo(0, -r * at); g.lineTo(r * len, -r * (at + len));
    }
    g.stroke(); g.restore();
  }
  g.fillStyle = '#26303a'; const a = r * 0.1, b = r * 0.3;
  g.fillRect(-a, -b, 2 * a, 2 * b); g.fillRect(-b, -a, 2 * b, 2 * a);
  g.restore();
}

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS), font = (px, style = 'bold') => { g.font = `${style} ${px}px Helvetica, Arial, sans-serif`; };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the restaurant's lettering on the boards: BERGRESTAURANT in white, a blue triangle and a yellow disc, PARSENN in red
  // and WEISSFLUHJOCH in white under it
  cell('parsenn', () => {
    g.fillStyle = '#f2f0ea'; font(62); g.fillText('BERGRESTAURANT', 245, 142, 440); font(44); g.fillText('WEISSFLUHJOCH', 850, 150, 330);
    g.fillStyle = '#2f6fd0'; g.beginPath(); g.moveTo(420, 92); g.lineTo(458, 14); g.lineTo(496, 92); g.fill();
    g.fillStyle = '#f4b81c'; g.beginPath(); g.ellipse(552, 54, 31, 40, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff3a17'; font(112); g.fillText('PARSENN', 812, 62, 400);
  });
  // the institute's emblem and name on the grey sheets (simplified: a plain flake, plain letters)
  cell('slf', (w, h) => { snowflake(g, h / 2, h / 2, h * 0.44, '#3fb4e6'); g.fillStyle = '#1d242b'; font(104); g.fillText('SLF', h + (w - h) / 2 - 20, h / 2 + 26, w - h - 40); });
  // the board between the Gipfelbahn's two mouths
  cell('sign', (w, h) => { g.fillStyle = '#eceae4'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b4fa0'; font(40); g.fillText('GIPFELBAHN', w / 2, 32, w - 24); font(28); g.fillText('Weissfluh 2844 m', w / 2, 70, w - 24); });
  // the long flags before the terrace
  cell('swiss', (w, h) => { g.fillStyle = '#d3121f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f5f3ee'; g.fillRect(w / 2 - 6, 24, 12, 40); g.fillRect(w / 2 - 20, 38, 40, 12); });
  cell('gr', (w, h) => { g.fillStyle = '#eceae4'; g.fillRect(0, 0, w, h); g.fillStyle = '#17181a'; g.fillRect(w / 2, 0, w / 2, h); g.fillStyle = '#1d5fb0'; g.fillRect(0, 0, w, 70); g.fillStyle = '#f2c230'; g.fillRect(w / 2, 0, w / 2, 35); g.fillRect(0, 35, w / 2, 35); });
  cell('house', (w, h) => { g.fillStyle = '#eceae4'; g.fillRect(0, 0, w, h); g.fillStyle = '#d3121f'; g.fillRect(0, 90, w, h); g.fillStyle = '#2f6fd0'; g.beginPath(); g.moveTo(14, 66); g.lineTo(32, 24); g.lineTo(50, 66); g.fill(); });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  coping: [0.13, 0.12, 0.11], timber: [0.085, 0.05, 0.03], steel: [0.2, 0.21, 0.22], rail: RED, galv: [0.42, 0.43, 0.44], slab: [0.2, 0.198, 0.19], board: [0.3, 0.21, 0.15], board2: [0.25, 0.175, 0.125],
  dark: [0.015, 0.016, 0.02], mast: [0.5, 0.5, 0.52], oxblood: [0.12, 0.03, 0.022], ochre: [0.42, 0.25, 0.05], inside: [0.1, 0.1, 0.1], yellow: [0.5, 0.35, 0.06]
};
const COPING = { slf: C.coping, stone: C.timber, parsenn: C.timber, larch: C.coping, boards: C.coping, sheets: C.steel, panel: C.coping, plain: C.slab, yellow: C.coping, oxblood: C.oxblood, redblock: C.oxblood };

/** The funicular's hall underground, as js/bergbahnen.js carves it */
export const HALL_BOXES = hallBoxes(funicularTrack(BERGBAHNEN.funiculars.find((f) => f.id === W.hall.line))[0]);

/** The highest and the lowest ground before a wall from s0 to s1 (the whole wall by default), half a metre out */
function groundAlong(F, s0 = 0, s1 = F.len) {
  let hi = -Infinity, lo = Infinity;
  const n = Math.max(1, Math.ceil((s1 - s0) / 0.75));
  for (let k = 0; k <= n; k++) { const g = groundHeight(...onWall(F, s0 + ((s1 - s0) * k) / n, 0.5)); if (Number.isFinite(g)) { hi = Math.max(hi, g); lo = Math.min(lo, g); } }
  return { hi: Number.isFinite(hi) ? hi : Y0, lo: Number.isFinite(lo) ? lo : Y0 };
}
/** Where a wall's windows may start: the foot of the first row whose sill lies over `hi` (Infinity: none) */
function firstRow(style, hi) {
  for (const [foot, sill] of ROWS[style]) if (foot + sill >= hi) return foot;
  return Infinity;
}
/** A wall cut where it crosses the funicular's hall: [{ s0, s1, y0 }], its foot over the hall's ceiling there */
function hallPieces(F, base) {
  const [ax, az] = F.a, [bx, bz] = onWall(F, F.len);
  if (!HALL_BOXES.some((b) => segmentInBox(b, ax, az, bx, bz, 0.6))) return [{ s0: 0, s1: F.len, y0: base }];
  const n = Math.ceil(F.len / 0.5), out = [];
  for (let k = 0; k < n; k++) {
    const s0 = (F.len * k) / n, s1 = (F.len * (k + 1)) / n, [x0, z0] = onWall(F, s0), [x1, z1] = onWall(F, s1);
    let y0 = base;
    for (const b of HALL_BOXES) if (segmentInBox(b, x0, z0, x1, z1, 0.15)) y0 = Math.max(y0, b.y1 + 0.03);
    const last = out[out.length - 1];
    if (last && last.y0 === y0) last.s1 = s1; else out.push({ s0, s1, y0 });
  }
  return out;
}

// v of a wall at height y in a skin (`shift` moves the skin's rows)
const vOf = (style, y, windows, shift = 0) => {
  if (!QUALITY.simpleMaterials) return y + shift - Y0 + STYLES[style] * 1000;
  return windows ? y + shift - SIMPLE[MOBILE_BUCKET[style]].base : y - 3000; // (the phone's skins: no windows under v 0)
};
const bucketOf = (style) => (QUALITY.simpleMaterials ? MOBILE_BUCKET[style] : 'walls');

/** How far a wall's skin is moved up (v = world height + shift): the panels' rows end 0.3 m under the roof, the yellow
 *  house's storeys begin at its floor */
export function skinShift(part, style) {
  if (style === 'panel' && part.top != null) return Y0 + 6 * W.panel.storey - (part.top - 0.3);
  return style === 'yellow' ? Y0 - W.yellow.from : 0;
}

// A volume: its walls from the base (over the hall) up to its roof, a closed plinth under the lowest windows (bay by
// bay over the ground before it), a mouth left open in it, the coping, the roof
function buildPart(B, part) {
  const ring = outwardRing(part.ring), mouth = W.mouths.find((m) => m.part === part.id);
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const style = skinOf(part, F), shift = skinShift(part, style), mid = F.len / 2, windows = part.windows !== false && F.len >= 2.2;
    const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; }, topAt = (s) => roofAt(part, ...onWall(F, s));
    const quad = (s0, s1, y0, y1a, y1b, open) => {
      if (y1a - y0 < 0.01 && y1b - y0 < 0.01) return;
      const v = (y) => vOf(style, y, open, shift);
      B.quad(bucketOf(style), P(s0, y0), P(s1, y0), P(s1, y1b), P(s0, y1a), [[s0 - mid, v(y0)], [s1 - mid, v(y0)], [s1 - mid, v(y1b)], [s0 - mid, v(y1a)]], { half: open ? mid : 0 });
    };
    if (mouth && Math.hypot(a[0] - mouth.a[0], a[1] - mouth.a[1]) < 0.06 && Math.hypot(b[0] - mouth.b[0], b[1] - mouth.b[1]) < 0.06) buildMouth(B, F, mouth, (s0, s1, y0, y1) => quad(s0, s1, y0, y1 ?? topAt(s0), y1 ?? topAt(s1), false));
    else {
      // (the plinth bay by bay: each bay's windows start over the highest ground before it)
      const bay = BAYS[style], bays = [], pieces = [];
      for (let k = Math.ceil(-mid / bay - 0.5); mid + (k + 0.5) * bay < F.len; k++) if (mid + (k + 0.5) * bay > 0) bays.push(mid + (k + 0.5) * bay);
      for (const h of hallPieces(F, W.base)) {
        let at = h.s0;
        for (const e of bays) if (e > h.s0 + 0.01 && e < h.s1 - 0.01) { pieces.push({ s0: at, s1: e, y0: h.y0 }); at = e; }
        pieces.push({ s0: at, s1: h.s1, y0: h.y0 });
      }
      for (const { s0, s1, y0 } of pieces) {
        const t0 = topAt(s0), t1 = topAt(s1), hi = groundAlong(F, Math.max(0, s0 - 0.2), Math.min(F.len, s1 + 0.2)).hi;
        const cut = windows ? Math.max(firstRow(style, hi + 0.25 + shift) - shift, y0) : Infinity, low = Math.min(t0, t1);
        if (cut >= low - 0.5) quad(s0, s1, y0, t0, t1, false);
        else { quad(s0, s1, y0, cut, cut, false); quad(s0, s1, cut, t0, t1, true); }
      }
    }
    // the coping along the roof's edge (the decks' have none: one walks over it)
    if (!part.deck) {
      const out = style === 'parsenn' || part.id === 'restaurant' ? 0.32 : style === 'redblock' ? 0.4 : 0.1, tall = style === 'redblock' ? 0.5 : 0.28;
      if (part.top != null) B.box('trim', F, -0.05, F.len + 0.05, -0.25, out, part.top - tall, part.top + 0.1, COPING[style]);
      else if (part.id.startsWith('gipfel')) {
        // (along a falling edge)
        const R = (s, o, d) => { const [x, z] = onWall(F, s, o); return [x, topAt(s) + d, z]; }, q = (...c) => B.quad('trim', ...c, undefined, { colour: COPING[style] }), L = F.len;
        q(R(0, out, -tall), R(L, out, -tall), R(L, out, 0.1), R(0, out, 0.1)); q(R(0, out, 0.1), R(L, out, 0.1), R(L, -0.25, 0.1), R(0, -0.25, 0.1)); q(R(L, -0.25, 0), R(0, -0.25, 0), R(0, -0.25, 0.1), R(L, -0.25, 0.1));
      }
    }
  }
  const lid = (q) => roofAt(part, q[0], q[1]) + 0.02;
  if (part.deck) flatRoof(B, ring, part.top, { bucket: 'trim', colour: C.slab });
  else if (part.redRoof) flatRoof(B, ring, lid, { bucket: 'trim', colour: [0.2, 0.105, 0.085] });
  else flatRoof(B, ring, lid);
  for (const [fx, fz, h] of part.antennas || []) mast(B, part, fx, fz, h);
  if (part.weatherMast) weatherMast(B, part, ...part.weatherMast);
}

// A mouth the Gipfelbahn's cabins enter: the wall round the hole, the dark room behind it with its floor, a steel frame, the
// floor's edge towards the valley with the yellow bumpers
function buildMouth(B, F, m, wall) {
  const s0 = m.s - m.half, s1 = m.s + m.half, P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, D = -m.deep;
  wall(0, s0, W.base); wall(s1, F.len, W.base); wall(s0, s1, W.base, m.y0); wall(s0, s1, m.y1);
  const q = (c, ...p) => B.quad('trim', ...p, undefined, { colour: c });
  q(C.inside, P(s0, D, m.y0), P(s1, D, m.y0), P(s1, D, m.y1), P(s0, D, m.y1));
  q(C.inside, P(s0, 0, m.y0), P(s0, D, m.y0), P(s0, D, m.y1), P(s0, 0, m.y1));
  q(C.inside, P(s1, D, m.y0), P(s1, 0, m.y0), P(s1, 0, m.y1), P(s1, D, m.y1));
  q(C.slab, P(s0, 0, m.y0), P(s1, 0, m.y0), P(s1, D, m.y0), P(s0, D, m.y0));
  q(C.dark, P(s0, D, m.y1), P(s1, D, m.y1), P(s1, 0, m.y1), P(s0, 0, m.y1));
  for (const e of [s0, s1]) B.box('trim', F, e - 0.1, e + 0.1, -0.1, 0.1, m.y0, m.y1, C.steel);
  B.box('trim', F, s0 - 0.1, s1 + 0.1, -0.1, 0.1, m.y1 - 0.1, m.y1 + 0.12, C.steel);
  for (const e of [s0 + 0.25, s1 - 0.25]) B.box('trim', F, e - 0.12, e + 0.12, D + 0.1, -0.2, m.y0, m.y0 + 0.3, C.yellow);
}

// The weather mast on the institute's roof: a lattice of three posts, arms with the anemometers at two heights, the
// instruments' box on it, a lightning rod
function weatherMast(B, part, fx, fz, h) {
  const xs = part.ring.map((p) => p[0]), zs = part.ring.map((p) => p[1]);
  const x = Math.min(...xs) + fx * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + fz * (Math.max(...zs) - Math.min(...zs));
  const F = wallFrame([x, z], [x + 1, z]), y = roofAt(part, x, z);
  B.box('trim', F, -0.6, 0.6, -0.6, 0.6, y, y + 0.3, C.slab);
  for (const [s, o] of [[-0.25, -0.2], [0.25, -0.2], [0, 0.25]]) B.box('trim', F, s - 0.035, s + 0.035, o - 0.035, o + 0.035, y + 0.3, y + h, C.galv);
  for (let k = 1; k * 1.2 < h - 0.3; k++) {
    const yy = y + 0.3 + k * 1.2;
    B.box('trim', F, -0.27, 0.27, -0.23, -0.17, yy - 0.025, yy + 0.025, C.galv);
  }
  // (one arm across the roof, one along it: a single arm under the rod read as a summit cross)
  for (const [yy, along] of [[y + h - 1.4, true], [y + h - 3.4, false]]) {
    const G = along ? F : wallFrame([x, z], [x, z + 1]);
    B.box('trim', G, -1.0, 1.0, -0.03, 0.03, yy - 0.03, yy + 0.03, C.galv);
    for (const e of [-1.0, 1.0]) { B.box('trim', G, e - 0.02, e + 0.02, -0.02, 0.02, yy, yy + 0.3, C.galv); B.box('trim', G, e - 0.12, e + 0.12, -0.12, 0.12, yy + 0.3, yy + 0.36, C.dark); }
  }
  B.box('trim', F, 0.3, 0.75, -0.25, 0.15, y + h - 2.3, y + h - 1.7, [0.62, 0.62, 0.6]);
  B.box('trim', F, -0.015, 0.015, -0.015, 0.015, y + h, y + h + 1.6, C.galv);
}

// A volume's flat roof edge drops to a lower roof or the ground: the stretch before it at s isn't under a roof as high
const dropsAt = (part, F, s) => { const [x, z] = onWall(F, s, 0.4), q = partAt(x, z); return !q || roofAt(q, x, z) < part.top - 1.5; };

// An antenna mast on a roof: at fx, fz of the outline's bounds, h m high, a crossbar near its head
function mast(B, part, fx, fz, h) {
  const xs = part.ring.map((p) => p[0]), zs = part.ring.map((p) => p[1]);
  const x = Math.min(...xs) + fx * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + fz * (Math.max(...zs) - Math.min(...zs));
  const F = wallFrame([x, z], [x + 1, z]), y = roofAt(part, x, z);
  B.box('trim', F, -0.08, 0.08, -0.08, 0.08, y - 0.1, y + h, C.mast);
  // (panel antennas round its head, not a crossbar: from afar a crossbar read as a summit cross)
  for (const [s0, o0] of [[0.1, -0.1], [-0.4, -0.1], [-0.15, 0.1], [-0.15, -0.4]]) B.box('trim', F, s0, s0 + 0.3, o0, o0 + 0.3, y + h - 1.6, y + h - 0.5, [0.62, 0.62, 0.6]);
  B.box('trim', F, -0.35, 0.35, -0.35, 0.35, y, y + 0.25, C.slab);
}

// Is the stretch before a wall free of the other volumes (an edge of the complex)?
const exposed = (F, s) => { const [x, z] = onWall(F, s, 0.4); return !partAt(x, z); };

// A railing along a wall's frame from s0 to s1, `o` m out, its foot at y: posts, a top rail and a middle one
function railing(B, F, s0, s1, o, y, colour, { h = 1.05, every = 2.0, bars = 1 } = {}) {
  if (s1 - s0 < 0.3) return;
  B.box('trim', F, s0, s1, o - 0.04, o + 0.04, y + h - 0.06, y + h, colour);
  for (let k = 1; k <= bars; k++) { const v = y + (h * k) / (bars + 1); B.box('trim', F, s0, s1, o - 0.02, o + 0.02, v - 0.02, v + 0.02, colour); }
  const n = Math.max(1, Math.round((s1 - s0) / every));
  for (let k = 0; k <= n; k++) { const s = s0 + ((s1 - s0) * k) / n; B.box('trim', F, s - 0.03, s + 0.03, o - 0.03, o + 0.03, y, y + h, colour); }
}

// The rails round the roofs (`roofRail`): along every edge over a drop, red ones on the restaurant and the stone tower
function buildRailings(B) {
  for (const part of W.parts.filter((p) => p.roofRail)) {
    const ring = outwardRing(part.ring), red = part.roofRail === 'red';
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 1 || !dropsAt(part, F, F.len / 2)) continue;
      railing(B, F, 0.1, F.len - 0.1, red ? 0.12 : -0.3, part.top + 0.1, red ? C.rail : C.galv, red ? { h: 1.1, every: 1.9, bars: 4 } : { every: 2.4 });
    }
  }
}

// The restaurant's front: the pier of field stones at its corner, the awning, the glass against the wind on its roof, the
// ochre edge of its top storey
function buildRestaurant(B) {
  const R = partById('restaurant'), F = outFrame(W.front.a, W.front.b, R.ring), n = W.front.name, [s0, s1] = W.front.awning, y = W.parsenn.low[1];
  stonePier(B, F, -0.25, W.front.pier, -0.3, 0.5, W.base + 14, R.top + 0.12);
  B.decal(F, n.from, n.to, 0.05, n.y0, n.y1, 'parsenn');
  const P = (s, o, h) => { const [x, z] = onWall(F, s, o); return [x, h, z]; }, q = (c, ...p) => B.quad('trim', ...p, undefined, { colour: c });
  q(RED, P(s0, 1.7, y - 0.55), P(s1, 1.7, y - 0.55), P(s1, 0.05, y + 0.15), P(s0, 0.05, y + 0.15)); q(C.timber, P(s0, 0.05, y + 0.1), P(s1, 0.05, y + 0.1), P(s1, 1.7, y - 0.6), P(s0, 1.7, y - 0.6));
  B.box('trim', F, s0, s1, 1.66, 1.72, y - 0.8, y - 0.5, RED);
  for (const e of [s0, s1]) B.tri('trim', ...(e === s0 ? [P(e, 0.05, y - 0.55), P(e, 1.7, y - 0.55), P(e, 0.05, y + 0.15)] : [P(e, 1.7, y - 0.55), P(e, 0.05, y - 0.55), P(e, 0.05, y + 0.15)]), undefined, { colour: RED });
  B.box('trim', F, s0 + 0.5, s1 - 0.5, 0.02, 0.07, W.parsenn.terrace, y - 0.75, C.dark);
  // (the glass on the roof's east corner, in red frames)
  const G = wallFrame(onWall(F, F.len - 0.15, -0.3), onWall(F, F.len - 0.15, -5.3)), h = R.top + 0.1, Q = (s, v) => { const [x, z] = onWall(G, s); return [x, v, z]; };
  B.quad('glass', Q(0, h), Q(G.len, h), Q(G.len, h + 2), Q(0, h + 2)); B.quad('glass', Q(G.len, h), Q(0, h), Q(0, h + 2), Q(G.len, h + 2));
  for (let k = 0; k <= 3; k++) B.box('trim', G, (G.len * k) / 3 - 0.04, (G.len * k) / 3 + 0.04, -0.05, 0.05, h, h + 2.05, RED);
  B.box('trim', G, 0, G.len, -0.05, 0.05, h + 1.98, h + 2.06, RED);
  const T = outwardRing(partById('restaurant-top').ring);
  for (let i = 0; i < T.length; i++) { const E = wallFrame(T[i], T[(i + 1) % T.length]); if (E.n[1] > 0.7 || E.n[0] > 0.7) B.box('trim', E, -0.3, E.len + 0.3, 0.02, 0.4, 1115.35, 1115.85, C.ochre); }
}
// A pier or wall of field stones (the stone skin, closed)
function stonePier(B, F, s0, s1, o0, o1, y0, y1) {
  const st = QUALITY.simpleMaterials ? -3000 : STYLES.stone * 1000 - Y0, P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  const face = (a, b) => { const u = a[0] + a[1], w = u + Math.hypot(b[0] - a[0], b[1] - a[1]); B.quad(bucketOf('stone'), P(...a, y0), P(...b, y0), P(...b, y1), P(...a, y1), [[u, y0 + st], [w, y0 + st], [w, y1 + st], [u, y1 + st]], { half: 0 }); };
  face([s0, o1], [s1, o1]); face([s0, o0], [s0, o1]); face([s1, o1], [s1, o0]);
  B.box('trim', F, s0 - 0.03, s1 + 0.03, o0, o1 + 0.03, y1, y1 + 0.1, C.slab);
}
// The stone tower's piers down the slope, the dark space between them
function buildPiers(B, colliders) {
  const K = W.piers, T = partById('tower'), F = outFrame(K.a, K.b, T.ring), low = groundAlong(F).lo - 0.5;
const over = (p, q) => Math.max(low, ...HALL_BOXES.filter((b) => segmentInBox(b, ...onWall(F, p, 0.03), ...onWall(F, q, 0.03), 0.4)).map((b) => b.y1 + 0.05));
  for (let i = 1; i < K.at.length; i++) B.box('trim', F, K.at[i - 1] + K.half, K.at[i] - K.half, 0.02, 0.05, over(K.at[i - 1], K.at[i]), K.foot, C.dark);
  for (const s of K.at) {
    const [x, z] = onWall(F, s, K.out / 2), hall = HALL_BOXES.filter((b) => segmentInBox(b, ...onWall(F, s - K.half, K.out / 2), ...onWall(F, s + K.half, K.out / 2), 0.5)).map((b) => b.y1 + 0.05);
    const g = Math.max(groundHeight(...onWall(F, s, K.out)) - 0.6, ...hall);
    stonePier(B, F, s - K.half, s + K.half, 0, K.out, g, T.top + 0.1); colliders.push(box(x, z, K.half, K.out / 2, F.u[0], -F.u[1], g, T.top));
  }
}

// The terrace: larch boards on a slab, posts where it stands over the slope, its rail, the tables and parasols, the flags
function buildTerrace(B, colliders) {
  const T = W.terrace, y = T.y, ring = outwardRing(T.ring), K = tools(B, null), F = outFrame(W.front.a, W.front.b, partById('restaurant').ring);
  flatRoof(B, ring, y - 0.03, { bucket: 'trim', colour: C.slab });
  for (let i = 0; i < ring.length; i++) { const E = wallFrame(ring[i], ring[(i + 1) % ring.length]), g = groundAlong(E).lo; if (g < y - 0.1) B.box('trim', E, 0, E.len, -0.2, 0, Math.max(g - 0.1, y - 0.42), y - 0.03, C.slab); }
  // (the boards: strips along the front, each cut at the terrace's east edge)
  for (let o = 0.6, k = 0; o < 11.1; o += 0.32, k++) B.box('trim', F, 7.2 - o * 0.05, F.len - 0.2 - o * 0.02, o, o + 0.29, y - 0.03, y + 0.012, k % 3 ? C.board : C.board2, { back: false, under: false });
  for (const [a, b] of T.rail) {
    const E = wallFrame(a, b); railing(B, E, 0.05, E.len - 0.05, 0, y, C.galv, { every: 1.5, bars: 3 }); colliders.push(thinWall(a, b, y - 0.4, y + 1.1));
    for (let s = 0.4; s < E.len; s += 4.2) { const [x, z] = onWall(E, s, 0), g = groundHeight(x, z); if (g < y - 1 && !HALL_BOXES.some((b2) => segmentInBox(b2, x - 0.2, z, x + 0.2, z, 0.3) && b2.y1 > g - 0.5)) { B.box('trim', E, s - 0.12, s + 0.12, -0.12, 0.12, g - 0.4, y - 0.4, C.steel); colliders.push(box(x, z, 0.16, 0.16, 1, 0, g - 0.4, y - 0.4)); } }
  }
  const turn = Math.atan2(F.u[1], F.u[0]);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) {
    const s = 9 + k * 3.1 + (r % 2) * 0.5, o = 2.9 + r * 2.9; if (s > F.len - 1.6 || (r === 0 && s > W.front.awning[0] - 1.2 && s < W.front.awning[1] + 1.2)) continue;
    const [x, z] = onWall(F, s, o); K.table(x, z, y, turn, (k + r) % 3 ? null : RED, 0.95); colliders.push(box(x, z, 1, 0.8, F.u[0], -F.u[1], y, y + 0.8));
    if ((k + r) % 2) { const [px, pz] = onWall(F, s + 1.35, o); K.parasol(px, pz, y, 1.5, [0.55, 0.03, 0.03], [0.5, 0.024, 0.026]); }
  }
  T.flags.forEach(([x, z], i) => {
    const E = wallFrame([x, z], [x + 0.95, z + 0.1]), g = Math.min(y, groundHeight(x, z)), key = ['house', 'gr', 'swiss'][i];
    B.box('trim', E, -0.05, 0.05, -0.05, 0.05, g - 0.3, y + 8.2, C.galv); B.box('trim', E, 0, 1.0, -0.025, 0.025, y + 8.05, y + 8.1, C.galv);
    B.decal(E, 0.08, 0.98, 0.01, y + 3.9, y + 8.05, key, { fly: 1, hang: true }); const back = wallFrame(onWall(E, 1.06), onWall(E, 0)); B.decal(back, 0.08, 0.98, 0.01, y + 3.9, y + 8.05, key, { fly: -1, hang: true, mirror: true });
    colliders.push(box(x, z, 0.1, 0.1, 1, 0, g, y + 3));
  });
}

// The way in under the yard (the dark space the containers stand in), its rail; the glazed corridor at the institute
function buildYard(B, colliders) {
  for (const id of ['yard-west', 'yard-east']) {
    const part = partById(id), ring = outwardRing(part.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]); if (F.len < 0.5 || !exposed(F, F.len / 2)) continue;
      const g = groundAlong(F); if (g.hi > part.top - 1) continue;
      railing(B, F, 0.05, F.len - 0.05, -0.12, part.top, C.galv, { bars: 3 }); colliders.push(thinWall(onWall(F, 0, -0.12), onWall(F, F.len, -0.12), part.top - 0.3, part.top + 1.1));
      if (F.n[1] > 0.7 && F.len > 4) B.box('trim', F, 0.5, F.len - 0.5, 0.01, 0.05, g.lo, part.top - 0.85, C.dark);
    }
  }
  const S = outwardRing(partById('slf-back').ring).map((p, i, r) => wallFrame(p, r[(i + 1) % r.length])).find((F) => F.n[1] > 0.7), y = partById('slf-block').top, q = (s, o, h) => { const [x, z] = onWall(S, s, o); return [x, h, z]; };
  B.quad('glass', q(0, 2, y), q(S.len - 7, 2, y), q(S.len - 7, 2, y + 1.9), q(0, 2, y + 1.9)); B.quad('glass', q(0, 0, y), q(0, 2, y), q(0, 2, y + 1.9), q(0, 0, y + 1.9));
  for (let s = 0; s <= S.len - 7; s += 1.6) B.box('trim', S, s - 0.03, s + 0.03, 1.97, 2.05, y, y + 1.9, C.galv);
  B.box('trim', S, -0.1, S.len - 7, 0, 2.15, y + 1.9, y + 2.05, C.coping, { top: 'roof' });
}

// The gondola's opening (dark, under a steel lintel) and the lettering
function buildFronts(B) {
  for (const o of W.openings) {
    const { s, F } = ropeCrossing(o), s0 = Math.max(0.25, s - o.half), s1 = Math.min(F.len - 0.25, s + o.half);
    B.box('trim', F, s0, s1, 0, 0.04, o.y0, o.y1, C.dark);
    B.box('trim', F, s0 - 0.2, s1 + 0.2, 0, 0.18, o.y1, o.y1 + 0.3, C.steel);
    for (const e of [s0, s1]) B.box('trim', F, e - 0.12, e + 0.12, 0, 0.12, o.y0, o.y1, C.steel);
  }
  for (const d of W.decals) B.decal(outFrame(d.a, d.b, partById(d.part).ring), d.from, d.to, 0.06, d.y0, d.y1, d.cell);
}

// A collider: an oriented box centred at (x, z), hx × hz half sizes along (cs, −sn) and across, from y0 to y1
function box(x, z, hx, hz, cs, sn, y0, y1) {
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx: x, cz: z, hx, hz, cs, sn } };
}

/** The colliders of the parts on no footprint of OSM's: thin boxes along their open walls, 0.4 m behind their line */
export function ownColliders() {
  const out = [];
  for (const part of W.parts) {
    if (part.osm) continue;
    const ring = outwardRing(part.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 0.3 || !exposed(F, F.len / 2)) continue;
      const [cx, cz] = onWall(F, F.len / 2, -0.2), top = Math.min(roofAt(part, ...F.a), roofAt(part, ...onWall(F, F.len))) - (part.deck ? 0.3 : 0), low = groundAlong(F);
      if (top > low.hi + 0.4) out.push(box(cx, cz, F.len / 2, 0.2, F.u[0], -F.u[1], low.lo - 0.5, top));
    }
  }
  return out;
}

/**
 * Builds the Weissfluhjoch into `scene`. Returns { group, colliders }: the walls of the parts on no footprint of OSM's
 * (the others are js/buildings.js' on the registered outlines), the piers, the rails and the terrace's tables, at world
 * heights (baseY set, so liftColliders leaves them be).
 */
export function buildWeissfluhjoch(scene) {
  const root = new THREE.Group();
  root.name = 'Weissfluhjoch';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const walls = QUALITY.simpleMaterials ? Object.keys(SIMPLE) : 'walls';
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls, name: 'Weissfluhjoch' }), M = materials(), colliders = ownColliders();
  for (const part of W.parts) buildPart(B, part);
  buildRailings(B); buildRestaurant(B); buildPiers(B, colliders); buildTerrace(B, colliders); buildYard(B, colliders); buildFronts(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  carveStation(root, 'weissfluhjoch'); // (the rooms one walks through: js/parsenn-rooms.js)
  scene.add(root);
  return settled('weissfluhjoch', { group: root, colliders });
}
