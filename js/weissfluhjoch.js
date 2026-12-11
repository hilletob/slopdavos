import * as THREE from 'three/webgpu';
import { abs, attribute, float, floor, fract, hash, mix, mx_noise_float, mx_worley_noise_vec2, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { funicularTrack } from './funicular-track.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import {
  WEISSFLUHJOCH, footprints, skinOf, hallBoxes, onWall, outFrame, outwardRing, partAt, partById, roofAt, ropeCrossing, segmentInBox, wallFrame
} from './weissfluhjoch-data.js';

export { WEISSFLUHJOCH };

// The Weissfluhjoch rebuilt by hand (js/weissfluhjoch-data.js), standing in for its swissBUILDINGS3D volumes, which the
// streamed tiles drew as white blocks with the town houses' windows. Each wall carries the look of the photograph its
// face is seen on (js/weissfluhjoch-data.js skinOf). Towards the Parsennbahn's track: the station's front over the
// track's end as the Parsenn restaurant (dark timber, an orange storey, its name, its terrace on steel posts over the
// dark undercroft, the glazed lookout on its roof), the stone tower beside it with the institute's name on its
// concrete head, the dark opening where the track runs into the gallery, and behind them the SLF's faces (rubble
// stone, solar panels, a larch storey, a white one). Towards the north: the institute's yellow block, the red-brown
// Gipfelbahn station, the gondola's hall red-brown over light plaster under a red roof. Every other wall is light
// plaster over a rubble-stone foot with some windows, a band of windows under the tallest roofs towards the valley.
// The skins are drawn by one material from the walls' uv (metres along the wall from its middle; metres over y 1100
// plus a thousand per skin), the windows in their bays. Five meshes: the walls, the roofs, the glass, the trim (one
// vertex-coloured mesh) and the lettering (one canvas atlas). Nothing stands in the funicular's hall underground
// (js/bergbahnen.js undergroundEnds): the walls over it start above its ceiling.

excludeBuildings(WEISSFLUHJOCH.exclude);
// (the player's walls on the surveyed volumes, not on OSM's outlines: js/landmarks.js; the parts on no footprint of
// OSM's bring their own colliders)
for (const [osm, rings] of Object.entries(footprints())) SURVEYED_FOOTPRINTS.set(osm, rings);

const STYLES = { slf: 0, tower: 1, parsenn: 2, band: 3, plain: 4, yellow: 5, oxblood: 6, redblock: 7 };
const Y0 = 1100; // v's zero
const W = WEISSFLUHJOCH;
// Each skin's rows of windows: [the storey's foot, the sill over it] (a wall's lowest windows start over the highest
// ground along it, a closed plinth under them)
const BAYS = { slf: 3.0, tower: 3.2, parsenn: 2.6, band: 2.8, plain: 2.8, yellow: 2.6, oxblood: 3.0, redblock: 2.8 };
const ROWS = {
  slf: [[W.slf.floor, 1.0], [W.slf.stone, 0.9], [W.slf.stone + W.slf.storey, 0.9], [W.slf.larch, 0.55],
    ...[0, 1, 2, 3].map((k) => [W.slf.white + k * W.slf.whiteStorey, 0.8])],
  tower: [0, 1, 2, 3].map((k) => [Y0 + k * W.tower.storey, 1.1]),
  parsenn: [[W.parsenn.terrace, 0.12], [W.parsenn.band, 0.35]],
  yellow: Array.from({ length: 8 }, (_, k) => [Y0 + k * W.yellow.storey, 0.9]),
  oxblood: Array.from({ length: 8 }, (_, k) => [Y0 + k * W.yellow.storey, 1.0]),
  redblock: Array.from({ length: 8 }, (_, k) => [Y0 + k * W.yellow.storey, 0.9])
};
// The phone's plain skins: the mean colour, a row of windows per storey from `base`
const SIMPLE = {
  slf: { rgb: [0.34, 0.31, 0.27], base: W.slf.stone, h: W.slf.storey, lo: 0.9, hi: 2.3, bay: 3.0, half: 0.5 },
  parsenn: { rgb: [0.3, 0.1, 0.04], base: W.parsenn.terrace, h: 3.25, lo: 0.2, hi: 2.9, bay: 2.6, half: 1.0 },
  plain: { rgb: [0.48, 0.48, 0.46], base: W.station.floor, h: W.station.storey, lo: 0.95, hi: 2.45, bay: 2.8, half: 0.75 },
  yellow: { rgb: [0.54, 0.37, 0.06], base: Y0, h: W.yellow.storey, lo: 0.9, hi: 2.3, bay: 2.6, half: 0.55 },
  oxblood: { rgb: [0.2, 0.05, 0.035], base: Y0, h: W.yellow.storey, lo: 1.0, hi: 2.2, bay: 3.0, half: 0.5 }
};

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const ORANGE = [0.62, 0.12, 0.02];
// (on the phone some skins share a mesh: the window band the plain one's, the tower the institute's, the gondola
// hall's the red-brown one's)
const MOBILE_BUCKET = { slf: 'slf', tower: 'slf', parsenn: 'parsenn', band: 'plain', plain: 'plain', yellow: 'yellow', oxblood: 'oxblood', redblock: 'oxblood' };
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof([0.24, 0.24, 0.235], 0.92);
  M.trim = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.15 });
  if (QUALITY.simpleMaterials) {
    // (the mobile profile: a skin per mesh, the mean colours, a lit band per floor at night)
    for (const [k, s] of Object.entries(SIMPLE)) M[k] = SIMPLE_SKINS.windowed(s.rgb, s.h, s.lo / s.h, s.hi / s.h, 0.9, 0.35, { bay: s.bay, half: s.half });
    M.glass = SIMPLE_SKINS.glow([0.12, 0.14, 0.15], 0.1, 0.8, [1.0, 0.8, 0.58], 0.35);
    return M;
  }
  M.walls = wallMaterial();
  // The pavilion's and the lookout's glazing: orange posts every 1.25 m, a rail at 1.1 m, a faint glow at night
  {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0.8 });
    const U = uv().x, V = uv().y;
    const frame = smoothstep(0.44, 0.465, abs(fract(U.div(1.25)).sub(0.5))).max(smoothstep(0.035, 0.02, abs(V.sub(1.1)))).max(smoothstep(0.08, 0.06, V));
    m.colorNode = mix(mix(vec3(0.05, 0.07, 0.08), vec3(0.12, 0.15, 0.17), worldNoise(0.2)), vec3(...ORANGE), frame);
    m.roughnessNode = mix(float(0.1), float(0.6), frame);
    m.metalnessNode = mix(float(0.8), float(0.1), frame);
    m.emissiveNode = vec3(1.0, 0.8, 0.56).mul(float(1).sub(frame)).mul(nightGlow().mul(0.12));
    M.glass = m;
  }
  return M;
}

// The walls' material: the eight skins, chosen by v's thousands
function wallMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  const U = uv().x, V = uv().y;
  const style = floor(V.add(500).div(1000));
  const y = V.sub(style.mul(1000)); // m over Y0
  const half = attribute('aHalf', 'float');
  const fine = fade(8, 28), mid = fade(20, 80);
  const glow = nightGlow();
  const one = float(1);
  const is = (k) => step(abs(style.sub(k)), float(0.5));
  const band = (lo, hi) => step(lo - Y0, y).mul(one.sub(step(hi - Y0, y)));
  // a bay grid W m wide: the bay, metres from its middle, 1 where a window hw m each side fits in the wall
  const grid = (w, hw) => { const bay = floor(U.div(w).add(0.5)); return { bay, bu: U.sub(bay.mul(w)), open: step(abs(bay.mul(w)).add(hw + 0.4), half) }; };
  // rows of storeys `h` m from `base`: the storey and metres up from its foot
  const rows = (base, h) => { const sv = y.sub(base - Y0), st = floor(sv.div(h)); return { st, fv: sv.sub(st.mul(h)) }; };
  // a window: its outline (with the frame) and its pane
  const win = (bu, fv, hw, lo, hi, f = 0.07) => [rectMask(bu, fv, hw, lo, hi), rectMask(bu, fv, hw - f, lo + f, hi - f)];
  const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.075, 0.09, 0.1), worldNoise(0.08));
  const warm = twoTones([1.0, 0.74, 0.46], [0.86, 0.9, 1.0], 0.7);

  // Rubble stone: rounded field stones of 0.2–0.4 m (the cells, darker towards their rims, each its own tone) in
  // darker mortar (the cells' borders); the stones stay to ~40 m, then ease into the mottled mean
  const cells = mx_worley_noise_vec2(vec3(U.mul(3.3), y.mul(3.9), style.mul(5.1)));
  const joint = smoothstep(0.26, 0.08, cells.y.sub(cells.x));
  const rim = smoothstep(0.25, 0.8, cells.x);
  const tone = mx_noise_float(vec3(U.mul(3.3), y.mul(3.9), float(11.3))).mul(0.35).add(mx_noise_float(vec3(U.mul(0.9), y.mul(1.1), float(2.1))).mul(0.25)).add(0.5);
  const stones = mix(vec3(0.17, 0.155, 0.13), vec3(0.46, 0.41, 0.33), tone.clamp(0, 1)).mul(one.sub(rim.mul(0.3)));
  const mottle = mix(vec3(0.27, 0.245, 0.2), vec3(0.33, 0.3, 0.245), worldNoise(0.4));
  const rubble = mix(mottle, mix(stones, vec3(0.13, 0.125, 0.115), joint.mul(fade(10, 60).mul(0.4).add(0.6))), fade(40, 110));

  // 0 the institute: the basement row, two storeys of stone with brown shutters, the panels, the larch storey, the
  // panels, the white storeys
  let c0, r0, m0, e0;
  {
    const S = W.slf, g = grid(3.0, 0.62);
    const basement = one.sub(step(S.stone - Y0, y)), stone = band(S.stone, S.solar1);
    const solar = band(S.solar1, S.larch).add(band(S.solar2, S.white)), larch = band(S.larch, S.solar2), white = step(S.white - Y0, y);
    const [bo, bp] = win(g.bu, y.sub(S.floor - Y0), 0.42, 1.0, 1.75);
    const sr = rows(S.stone, S.storey), [so, sp] = win(g.bu, sr.fv, 0.5, 0.9, 2.3);
    const [lo, lp] = win(g.bu, y.sub(S.larch - Y0), 0.62, 0.55, 2.45);
    const wr = rows(S.white, S.whiteStorey), [wo, wp] = win(g.bu, wr.fv, 0.6, 0.8, 2.35);
    const outer = bo.mul(basement).add(so.mul(stone)).add(lo.mul(larch)).add(wo.mul(white)).mul(g.open);
    const pane = bp.mul(basement).add(sp.mul(stone)).add(lp.mul(larch)).add(wp.mul(white)).mul(g.open);
    const shutter = rectMask(abs(g.bu).sub(0.82), sr.fv, 0.3, 0.9, 2.3).mul(stone).mul(g.open);
    const panels = mix(vec3(0.025, 0.035, 0.06), vec3(0.17, 0.18, 0.2), smoothstep(0.46, 0.485, abs(fract(U.div(1.05)).sub(0.5))).mul(mid));
    const boards = one.sub(smoothstep(0.4, 0.47, abs(fract(U.div(0.13)).sub(0.5))).mul(fine).mul(0.3));
    const larchC = mix(vec3(0.27, 0.15, 0.07), vec3(0.33, 0.19, 0.09), worldNoise(0.5)).mul(boards);
    let c = mix(rubble, larchC, larch);
    c = mix(c, mix(vec3(0.55, 0.55, 0.53), vec3(0.62, 0.62, 0.6), worldNoise(0.3)), white);
    c = mix(c, panels, solar);
    c = mix(c, vec3(0.3, 0.11, 0.035), shutter);
    c = mix(c, vec3(0.52, 0.52, 0.5), outer);
    c0 = mix(c, glassC, pane);
    r0 = mix(mix(float(0.9), float(0.3), solar), float(0.12), pane);
    m0 = solar.mul(0.35).add(pane.mul(0.5));
    // (a research station: a few rooms lit in the evening)
    e0 = litWindow(g.bay, floor(y.div(3.1)), 41, { share: 0.3, late: 0.08, tone: warm }).mul(pane).mul(glow);
  }
  // 1 the stone tower and the low wing: rubble stone with small windows, the light concrete head
  let c1, r1, m1, e1;
  {
    const T = W.tower, g = grid(3.2, 0.42), tr = rows(Y0, T.storey);
    const head = step(T.head - Y0, y), low = step(0, y).mul(one.sub(step(T.head - Y0 - 0.4, y)));
    const [o, p] = win(g.bu, tr.fv, 0.42, 1.1, 2.2);
    const lines = one.sub(smoothstep(0.46, 0.49, abs(fract(y.div(0.6)).sub(0.5))).mul(fine).mul(0.12));
    const concrete = mix(vec3(0.42, 0.42, 0.41), vec3(0.48, 0.48, 0.47), worldNoise(0.35)).mul(lines);
    const outer = o.mul(low).mul(g.open), pane = p.mul(low).mul(g.open);
    let c = mix(rubble, concrete, head);
    c = mix(c, vec3(0.28, 0.1, 0.035), outer);
    c1 = mix(c, glassC, pane);
    r1 = mix(float(0.9), float(0.12), pane);
    m1 = pane.mul(0.5);
    e1 = litWindow(g.bay, tr.st, 43, { share: 0.2, late: 0.05, tone: warm }).mul(pane).mul(glow);
  }
  // 2 the restaurant: the dark plinth under the terrace, the glazed floor in orange, the timber band, the orange storey
  // with its windows
  let c2, r2, m2, e2;
  {
    const P = W.parsenn, g = grid(2.6, 1.05);
    const plinth = one.sub(step(P.terrace - Y0, y)), glazed = band(P.terrace, P.glazed), upper = step(P.band - Y0, y), ur = rows(P.band, P.storey);
    const [, gp] = win(g.bu, y.sub(P.terrace - Y0), 1.12, 0.12, 3.3, 0.1);
    const [uo, up] = win(g.bu, ur.fv, 1.0, 0.35, 2.75, 0.06);
    const boards = one.sub(smoothstep(0.4, 0.47, abs(fract(y.div(0.18)).sub(0.5))).mul(fine).mul(0.35));
    const timber = mix(vec3(0.1, 0.06, 0.032), vec3(0.16, 0.095, 0.05), worldNoise(0.6)).mul(boards);
    const pane = gp.mul(glazed).add(up.mul(upper)).mul(g.open);
    let c = mix(timber, vec3(0.13, 0.125, 0.12), plinth);
    c = mix(c, vec3(...ORANGE), glazed.add(upper));
    c = mix(c, vec3(0.55, 0.53, 0.5), uo.mul(upper).mul(g.open));
    c2 = mix(c, glassC, pane);
    r2 = mix(float(0.85), float(0.1), pane);
    m2 = pane.mul(0.55);
    // (shut at night: a faint glow behind the panes, a few lit)
    e2 = vec3(1.0, 0.72, 0.42).mul(0.05).add(litWindow(g.bay, floor(y.div(3.3)), 47, { share: 0.12, late: 0.03, tone: warm })).mul(pane).mul(glow);
  }
  // 3 and 4 the walls no photograph shows: light grey plaster (streaks run down it) over a rubble-stone foot; 3 a band
  // of windows (its quads' v put on the sixth storey), 4 a window in some of the bays
  let c3, r3, m3, e3, c4, r4, m4, e4;
  {
    const St = W.station, g = grid(2.8, 0.75), sr = rows(St.floor, St.storey);
    const streak = mx_noise_float(vec3(U.mul(2.6), y.mul(0.12), float(9.1))).mul(0.5).add(0.5);
    const plaster = mix(vec3(0.4, 0.4, 0.385), vec3(0.54, 0.54, 0.52), worldNoise(0.25).mul(0.6).add(streak.mul(0.4)));
    const wall = mix(plaster, rubble, one.sub(step(7.5, y)));
    const [o, p] = win(g.bu, sr.fv, 0.75, 0.95, 2.45, 0.08);
    const bandOuter = o.mul(g.open), bandPane = p.mul(g.open);
    c3 = mix(mix(plaster, vec3(0.08, 0.08, 0.085), bandOuter), glassC, bandPane);
    r3 = mix(float(0.92), float(0.12), bandPane);
    m3 = bandPane.mul(0.5);
    e3 = litWindow(g.bay, sr.st, 59, { share: 0.22, late: 0.06, tone: warm }).mul(bandPane).mul(glow);
    const s = grid(2.8, 0.55), some = step(0.62, hash(s.bay.mul(13.7).add(sr.st.mul(7.1)))).mul(step(7.5, y)).mul(s.open);
    const [so, sp] = win(s.bu, sr.fv, 0.55, 1.0, 2.3, 0.08);
    const outer = so.mul(some), pane = sp.mul(some);
    c4 = mix(mix(wall, vec3(0.1, 0.1, 0.105), outer), glassC, pane);
    r4 = mix(float(0.93), float(0.12), pane);
    m4 = pane.mul(0.5);
    e4 = litWindow(s.bay, sr.st, 61, { share: 0.18, late: 0.05, tone: warm }).mul(pane).mul(glow);
  }
  // 5 the institute's north front: yellow plaster, a white-framed window in every bay of every storey
  let c5, r5, m5, e5;
  {
    const g = grid(2.6, 0.55), yr = rows(Y0, W.yellow.storey), [o, p] = win(g.bu, yr.fv, 0.55, 0.9, 2.3, 0.08);
    const yellow = mix(vec3(0.48, 0.32, 0.045), vec3(0.58, 0.41, 0.07), worldNoise(0.3));
    const outer = o.mul(g.open), pane = p.mul(g.open);
    c5 = mix(mix(yellow, vec3(0.6, 0.6, 0.58), outer), glassC, pane);
    r5 = mix(float(0.9), float(0.12), pane);
    m5 = pane.mul(0.5);
    e5 = litWindow(g.bay, yr.st, 67, { share: 0.3, late: 0.08, tone: warm }).mul(pane).mul(glow);
  }
  // 6 the Gipfelbahn's station: red-brown sheet with standing seams, a dark opening in few bays; 7 the gondola's hall:
  // light plaster with a window per bay under a red-brown storey with its row of windows
  let c6, r6, m6, e6, c7, r7, m7, e7;
  {
    const seams = one.sub(smoothstep(0.46, 0.49, abs(fract(U.div(0.9)).sub(0.5))).mul(mid).mul(0.35));
    const oxblood = mix(vec3(0.16, 0.038, 0.026), vec3(0.24, 0.06, 0.04), worldNoise(0.3)).mul(seams);
    const yr = rows(Y0, W.yellow.storey);
    const g = grid(3.0, 0.5), few = step(0.75, hash(g.bay.mul(17.3).add(yr.st.mul(5.9)))).mul(g.open);
    const [o, p] = win(g.bu, yr.fv, 0.5, 1.0, 2.2, 0.06);
    const pane6 = p.mul(few);
    c6 = mix(mix(oxblood, vec3(0.05, 0.05, 0.055), o.mul(few)), glassC, pane6);
    r6 = mix(float(0.55), float(0.12), pane6);
    m6 = mix(float(0.3), float(0.5), pane6);
    e6 = litWindow(g.bay, yr.st, 71, { share: 0.2, late: 0.05, tone: warm }).mul(pane6).mul(glow);
    const R = W.redblock, h = grid(2.8, 0.6), up = step(R.upper - Y0, y);
    const [o7, p7] = win(h.bu, yr.fv, 0.6, 0.9, 2.2, 0.07);
    const pane7 = p7.mul(h.open);
    const light = mix(vec3(0.42, 0.42, 0.4), vec3(0.5, 0.5, 0.48), worldNoise(0.3));
    c7 = mix(mix(mix(light, oxblood, up), mix(vec3(0.58, 0.58, 0.56), vec3(0.06, 0.05, 0.05), up), o7.mul(h.open)), glassC, pane7);
    r7 = mix(mix(float(0.9), float(0.55), up), float(0.12), pane7);
    m7 = mix(up.mul(0.3), float(0.5), pane7);
    e7 = litWindow(h.bay, yr.st, 73, { share: 0.25, late: 0.06, tone: warm }).mul(pane7).mul(glow);
  }
  const pick = (...k) => k.slice(1).reduce((acc, n, i) => mix(acc, n, is(i + 1)), k[0]);
  m.colorNode = pick(c0, c1, c2, c3, c4, c5, c6, c7);
  m.roughnessNode = pick(r0, r1, r2, r3, r4, r5, r6, r7);
  m.metalnessNode = pick(m0, m1, m2, m3, m4, m5, m6, m7);
  m.emissiveNode = pick(e0, e1, e2, e3, e4, e5, e6, e7);
  return m;
}

// --- The lettering: one canvas atlas ---------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  parsenn: [0, 0, 1024, 312],
  slf: [0, 316, 512, 196]
};

function atlasTexture() {
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the restaurant's name: PARSENN in orange, WEISSFLUHJOCH in white under it
  cell('parsenn', (w) => {
    g.fillStyle = '#ff5a14'; g.font = 'bold 128px Helvetica, Arial, sans-serif';
    g.fillText('PARSENN', w / 2, 90, w - 24);
    g.fillStyle = '#f2f0ea'; g.font = 'bold 74px Helvetica, Arial, sans-serif';
    g.fillText('WEISSFLUHJOCH', w / 2, 236, w - 40);
  });
  // the institute's name on the tower's head (plain letters, no logo)
  cell('slf', (w, h) => {
    g.fillStyle = '#2f9fd8'; g.font = 'bold 150px Helvetica, Arial, sans-serif';
    g.fillText('SLF', w / 2, h / 2 + 6, w - 30);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  coping: [0.3, 0.3, 0.3], timber: [0.12, 0.07, 0.04], steel: [0.2, 0.21, 0.22], rail: ORANGE, galv: [0.42, 0.43, 0.44],
  slab: [0.32, 0.32, 0.31], dark: [0.015, 0.016, 0.02], frame: [0.18, 0.19, 0.2], mast: [0.5, 0.5, 0.52]
};
const COPING = { slf: C.coping, tower: [0.4, 0.4, 0.39], parsenn: C.timber, plain: [0.36, 0.36, 0.35], yellow: [0.4, 0.4, 0.39], oxblood: [0.14, 0.035, 0.025], redblock: [0.14, 0.035, 0.025] };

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

// v of a wall at height y in a skin (`shift` moves the skin's bands: the tower's head, the window band's storey)
const vOf = (style, y, windows, shift = 0) => {
  if (!QUALITY.simpleMaterials) return y + shift - Y0 + STYLES[style] * 1000;
  return windows ? y + shift - SIMPLE[MOBILE_BUCKET[style]].base : y - 3000; // (the phone's skins: no windows under v 0)
};
const bucketOf = (style) => (QUALITY.simpleMaterials ? MOBILE_BUCKET[style] : 'walls');
// (the valley lies to the south-east)
const towardsValley = (F) => F.n[0] * 0.6 + F.n[1] * 0.8 > 0.2;

// A volume: its walls from the base (over the hall) up to its roof, a closed plinth under the lowest windows (bay by
// bay over the ground before it), the parapet or coping, the roof. The walls facing the photograph's spot carry the
// part's skin, the others the plain one
function buildPart(B, part) {
  const ring = outwardRing(part.ring);
  const shift = part.head ? W.tower.head - part.head : 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const style = skinOf(part, F);
    const mid = F.len / 2, P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
    const topAt = (s) => roofAt(part, ...onWall(F, s));
    const windows = part.windows !== false && F.len >= 2.4;
    const quad = (st, s0, s1, y0a, y0b, y1a, y1b, open, sh = shift) => {
      if (y1a - y0a < 0.01 && y1b - y0b < 0.01) return;
      const v = (y) => vOf(st, y, open, sh);
      B.quad(bucketOf(st), P(s0, y0a), P(s1, y0b), P(s1, y1b), P(s0, y1a),
        [[s0 - mid, v(y0a)], [s1 - mid, v(y0b)], [s1 - mid, v(y1b)], [s0 - mid, v(y1a)]], { half: open ? mid : 0 });
    };
    // (the plinth bay by bay: each bay's windows start over the highest ground before it)
    const bay = BAYS[style], bays = [];
    for (let k = Math.ceil(-mid / bay - 0.5); mid + (k + 0.5) * bay < F.len; k++) if (mid + (k + 0.5) * bay > 0) bays.push(mid + (k + 0.5) * bay);
    const pieces = [];
    for (const h of hallPieces(F, W.base)) {
      let at = h.s0;
      for (const e of bays) if (e > h.s0 + 0.01 && e < h.s1 - 0.01) { pieces.push({ s0: at, s1: e, y0: h.y0 }); at = e; }
      pieces.push({ s0: at, s1: h.s1, y0: h.y0 });
    }
    // the mountain station's band of windows under the roof towards the valley
    const St = W.station, band = style === 'plain' && part.band && part.top != null && windows && F.len >= 4 && towardsValley(F) && exposed(F, mid)
      ? part.top - 0.6 - St.storey : null;
    for (const { s0, s1, y0 } of pieces) {
      const t0 = topAt(s0), t1 = topAt(s1), hi = groundAlong(F, Math.max(0, s0 - 0.2), Math.min(F.len, s1 + 0.2)).hi;
      if (style === 'plain') {
        const c = Math.max(y0, hi + 0.6);
        const c0 = Math.min(c, t0), c1 = Math.min(c, t1);
        quad('plain', s0, s1, y0, y0, c0, c1, false);
        if (band !== null && band > c) {
          quad('plain', s0, s1, c, c, band, band, windows);
          quad('band', s0, s1, band, band, band + St.storey, band + St.storey, true, St.floor + 6 * St.storey - band);
          quad('plain', s0, s1, band + St.storey, band + St.storey, t0, t1, false);
        } else quad('plain', s0, s1, c0, c1, t0, t1, windows);
        continue;
      }
      // (the restaurant is its undercroft, glazed floor, lettering band and one orange storey: the plain skin over it)
      const cap = style === 'parsenn' ? W.parsenn.band + W.parsenn.storey : Infinity, u0 = Math.min(t0, cap), u1 = Math.min(t1, cap);
      const cut = windows ? firstRow(style, hi + 0.25 - shift) + shift : Infinity;
      const c0 = Math.min(Math.max(cut, y0), u0), c1 = Math.min(Math.max(cut, y0), u1);
      quad(style, s0, s1, y0, y0, c0, c1, false);
      quad(style, s0, s1, c0, c1, u0, u1, windows);
      if (t0 > cap || t1 > cap) quad('plain', s0, s1, u0, u1, t0, t1, windows);
    }
    if (style === 'parsenn') B.box('trim', F, -0.05, F.len + 0.05, 0, 0.18, W.parsenn.band + W.parsenn.storey - 0.12, W.parsenn.band + W.parsenn.storey + 0.1, ORANGE);
    // the parapet's flashing or the coping along a flat roof's edge
    if (part.top != null) {
      if (style === 'plain') B.box('trim', F, -0.05, F.len + 0.05, -0.3, 0.1, part.top - 0.2, part.top + 0.4, COPING.plain);
      else B.box('trim', F, -0.05, F.len + 0.05, -0.25, 0.07, part.top - 0.12, part.top + 0.1, COPING[style]);
    }
  }
  // (the gondola hall's roof red, as on the summer photograph)
  if (part.redRoof) flatRoof(B, ring, (q) => roofAt(part, q[0], q[1]) + 0.02, { bucket: 'trim', colour: [0.3, 0.045, 0.03] });
  else flatRoof(B, ring, (q) => roofAt(part, q[0], q[1]));
  for (const [fx, fz, h] of part.antennas || []) mast(B, part, fx, fz, h);
}

// An antenna mast on a roof: at fx, fz of the outline's bounds, h m high, a crossbar near its head
function mast(B, part, fx, fz, h) {
  const xs = part.ring.map((p) => p[0]), zs = part.ring.map((p) => p[1]);
  const x = Math.min(...xs) + fx * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + fz * (Math.max(...zs) - Math.min(...zs));
  const F = wallFrame([x, z], [x + 1, z]), y = roofAt(part, x, z);
  B.box('trim', F, -0.08, 0.08, -0.08, 0.08, y - 0.1, y + h, C.mast);
  B.box('trim', F, -0.7, 0.7, -0.05, 0.05, y + h - 1.0, y + h - 0.9, C.mast);
  B.box('trim', F, -0.35, 0.35, -0.35, 0.35, y, y + 0.25, C.slab);
}

// Is the stretch before a wall free of the other volumes (an edge of the complex)?
const exposed = (F, s) => { const [x, z] = onWall(F, s, 0.4); return !partAt(x, z); };

// A railing along a wall's frame from s0 to s1, `o` m out, its foot at y: posts, a top rail and a middle one
function railing(B, F, s0, s1, o, y, colour, { h = 1.05, every = 2.0 } = {}) {
  if (s1 - s0 < 0.3) return;
  B.box('trim', F, s0, s1, o - 0.04, o + 0.04, y + h - 0.06, y + h, colour);
  B.box('trim', F, s0, s1, o - 0.02, o + 0.02, y + h * 0.5 - 0.025, y + h * 0.5 + 0.025, colour);
  const n = Math.max(1, Math.round((s1 - s0) / every));
  for (let k = 0; k <= n; k++) { const s = s0 + ((s1 - s0) * k) / n; B.box('trim', F, s - 0.03, s + 0.03, o - 0.03, o + 0.03, y, y + h, colour); }
}

// The railing round the restaurant's roof (its open edges towards the track)
function buildRailings(B) {
  for (const [id, colour] of [['station-east', C.rail]]) {
    const part = partById(id), ring = outwardRing(part.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 1 || !exposed(F, F.len / 2) || skinOf(part, F) !== 'parsenn') continue;
      railing(B, F, 0.15, F.len - 0.15, -0.25, part.top + 0.1, colour);
    }
  }
}

// The restaurant's terrace before its fronts towards the track: a deck on steel posts where the ground lies a storey
// under it, its railing; the colliders of the posts (none in the funicular's hall)
function buildDeck(B, colliders, D) {
  const has = (r, q) => r.some((v) => Math.hypot(v[0] - q[0], v[1] - q[1]) < 0.06);
  const part = W.parts.find((p) => has(p.ring, D.a) && has(p.ring, D.b)), F = outFrame(D.a, D.b, part.ring), y = W.parsenn.terrace;
  // (the stretch of the front where the ground before it lies at least 1.2 m under the deck)
  let s0 = null, s1 = null;
  for (let s = D.from; s <= D.to + 1e-6; s += 0.5) {
    if (groundHeight(...onWall(F, s, D.out)) < y - 1.2 && groundHeight(...onWall(F, s, 0.5)) < y - 0.6) { if (s0 === null) s0 = s; s1 = s; }
  }
  if (s0 === null || s1 - s0 < 3) return null;
  B.box('trim', F, s0, s1, 0, D.out, y - 0.28, y, C.slab, { top: 'trim' });
  railing(B, F, s0 + 0.1, s1 - 0.1, D.out - 0.1, y, C.rail);
  railing(B, wallFrame(onWall(F, s0, D.out), onWall(F, s0, 0)), 0.1, D.out - 0.1, 0.1, y, C.rail, { every: 1.6 });
  railing(B, wallFrame(onWall(F, s1, 0), onWall(F, s1, D.out)), 0.1, D.out - 0.1, 0.1, y, C.rail, { every: 1.6 });
  const n = Math.max(1, Math.round((s1 - s0) / D.posts));
  for (let k = 0; k <= n; k++) {
    const s = s0 + 0.15 + ((s1 - s0 - 0.3) * k) / n, [x, z] = onWall(F, s, D.out - 0.3), g = groundHeight(x, z);
    if (HALL_BOXES.some((b) => segmentInBox(b, x - 0.2, z, x + 0.2, z, 0.3) && b.y1 > g - 0.5)) continue;
    B.box('trim', F, s - 0.1, s + 0.1, D.out - 0.4, D.out - 0.2, g - 0.4, y - 0.28, C.steel);
    colliders.push(box(x, z, 0.16, 0.16, 1, 0, g - 0.4, y));
  }
  return { s0, s1 };
}

// The glazed lookout on the restaurant's roof, its flat lid and corner posts
function buildLookout(B) {
  const L = W.lookout, ring = outwardRing(L.ring), y0 = partById('station-east').top, y1 = y0 + L.height;
  for (let i = 0; i < ring.length; i++) {
    const F = wallFrame(ring[i], ring[(i + 1) % ring.length]), Q = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
    B.quad('glass', Q(0, y0 + 0.1), Q(F.len, y0 + 0.1), Q(F.len, y1), Q(0, y1), [[0, 0], [F.len, 0], [F.len, y1 - y0 - 0.1], [0, y1 - y0 - 0.1]]);
    B.box('trim', F, -0.08, 0.08, -0.08, 0.08, y0, y1, C.rail);
    B.box('trim', F, -0.15, F.len + 0.15, -0.15, 0.3, y1, y1 + 0.22, C.frame, { top: 'roof' });
  }
  flatRoof(B, ring, y1 + 0.2);
}

// The ropes' openings (dark, under a steel lintel), the track's way into the gallery (a dark opening in a concrete
// frame, centred on the track) and the names on the restaurant's front and the tower's head
function buildFronts(B) {
  for (const o of W.openings) {
    const { s, F } = ropeCrossing(o), s0 = Math.max(0.25, s - o.half), s1 = Math.min(F.len - 0.25, s + o.half);
    B.box('trim', F, s0, s1, 0, 0.04, o.y0, o.y1, C.dark);
    B.box('trim', F, s0 - 0.2, s1 + 0.2, 0, 0.18, o.y1, o.y1 + 0.3, C.steel);
    for (const e of [s0, s1]) B.box('trim', F, e - 0.12, e + 0.12, 0, 0.12, o.y0, o.y1, C.steel);
  }
  {
    const o = W.portal, { s, F } = trackCrossing(o), s0 = s - o.half, s1 = s + o.half;
    B.box('trim', F, s0, s1, 0, 0.04, o.y0, o.y1, C.dark);
    B.box('trim', F, s0 - 0.45, s1 + 0.45, 0, 0.35, o.y1, o.y1 + 0.55, C.slab);
    for (const e of [s0 - 0.2, s1 + 0.2]) B.box('trim', F, e - 0.25, e + 0.25, 0, 0.35, o.y0, o.y1, C.slab);
  }
  const P = partById('station'), Fp = outFrame(W.front.a, W.front.b, P.ring), n = W.front.name;
  B.decal(Fp, n.from, n.to, 0.06, n.y0, n.y1, 'parsenn');
  const T = partById('station-annex'), Ft = outFrame(W.towerFront.a, W.towerFront.b, T.ring), m = W.towerFront.name;
  B.decal(Ft, m.from, m.to, 0.05, m.y0, m.y1, 'slf');
}

/** Where the funicular's track crosses the wall of the gallery's opening: { s (m along it), F } */
export function trackCrossing(o) {
  const F = wallFrame(o.a, o.b), track = funicularTrack(BERGBAHNEN.funiculars.find((f) => f.id === W.hall.line))[0];
  for (let i = 1; i < track.length; i++) {
    const A = track[i - 1], Q = track[i], da = (A.x - F.a[0]) * F.n[0] + (A.z - F.a[1]) * F.n[1], dq = (Q.x - F.a[0]) * F.n[0] + (Q.z - F.a[1]) * F.n[1];
    if ((da > 0) === (dq > 0)) continue;
    const t = da / (da - dq), x = A.x + (Q.x - A.x) * t, z = A.z + (Q.z - A.z) * t, s = (x - F.a[0]) * F.u[0] + (z - F.a[1]) * F.u[1];
    if (s > -3 && s < F.len + 3) return { s, F };
  }
  return { s: F.len / 2, F };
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
      const [cx, cz] = onWall(F, F.len / 2, -0.2), top = Math.min(roofAt(part, ...F.a), roofAt(part, ...onWall(F, F.len)));
      out.push(box(cx, cz, F.len / 2, 0.2, F.u[0], -F.u[1], groundAlong(F).lo - 0.5, top));
    }
  }
  return out;
}

/**
 * Builds the Weissfluhjoch into `scene`. Returns { group, colliders }: the walls of the parts on no footprint of OSM's
 * (the others are js/buildings.js' on the registered outlines) and the terrace's posts, at world heights (baseY set,
 * so liftColliders leaves them be).
 */
export function buildWeissfluhjoch(scene) {
  const root = new THREE.Group();
  root.name = 'Weissfluhjoch';
  root.userData.terrain = 'absolute'; // its heights are surveyed (main.js placeOnTerrain leaves it be)
  const walls = QUALITY.simpleMaterials ? Object.keys(SIMPLE) : 'walls';
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, walls, name: 'Weissfluhjoch' }), M = materials();
  const colliders = ownColliders();
  for (const part of W.parts) buildPart(B, part);
  buildRailings(B);
  for (const D of W.decks) buildDeck(B, colliders, D);
  buildLookout(B);
  buildFronts(B);
  M.decal = decalMaterial(atlasTexture());
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders };
}
