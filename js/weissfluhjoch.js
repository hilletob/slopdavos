import * as THREE from 'three/webgpu';
import { settled } from './house-settle.js';
import { abs, attribute, float, floor, fract, hash, mix, mx_noise_float, mx_worley_noise_vec2, smoothstep, step, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { SURVEYED_FOOTPRINTS } from './landmarks.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { BERGBAHNEN } from './bergbahnen-data.js';
import { funicularTrack } from './funicular-track.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, litWindow, nightGlow, rectMask, twoTones, worldNoise } from './building-kit.js';
import { windowDepth } from './window-depth.js';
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

const STYLES = { slf: 0, tower: 1, parsenn: 2, band: 3, plain: 4, yellow: 5, oxblood: 6, redblock: 7, berghaus: 8 };
const Y0 = 1100; // v's zero
const W = WEISSFLUHJOCH;
// Each skin's rows of windows: [the storey's foot, the sill over it] (a wall's lowest windows start over the highest
// ground along it, a closed plinth under them)
const BAYS = { slf: 3.0, tower: 3.2, parsenn: 2.6, band: 2.8, plain: 5.6, yellow: 2.6, oxblood: 3.0, redblock: 2.8, berghaus: 2.6 };
const ROWS = {
  slf: [...Array.from({ length: 9 }, (_, k) => [W.slf.stone - (8 - k) * W.slf.storey, 0.9]), [W.slf.stone + W.slf.storey, 0.9], [W.slf.larch, 0.55],
    ...[0, 1, 2, 3].map((k) => [W.slf.white + k * W.slf.whiteStorey, 0.8])],
  tower: [0, 1, 2, 3].map((k) => [Y0 + k * W.tower.storey, 1.1]),
  parsenn: [[W.parsenn.terrace, 0.12], [W.parsenn.band, 0.35]],
  berghaus: [[W.parsenn.terrace, 0.12], [W.parsenn.band, 0.55]],
  yellow: Array.from({ length: 8 }, (_, k) => [Y0 + k * W.yellow.storey, 0.9]),
  oxblood: Array.from({ length: 8 }, (_, k) => [Y0 + k * W.yellow.storey, 1.0]),
  redblock: Array.from({ length: 8 }, (_, k) => [Y0 + k * W.yellow.storey, 0.9])
};
// The phone's plain skins: the mean colour, a row of windows per storey from `base`
const SIMPLE = {
  slf: { rgb: [0.34, 0.31, 0.27], base: W.slf.stone, h: W.slf.storey, lo: 0.9, hi: 2.3, bay: 3.0, half: 0.5 },
  parsenn: { rgb: [0.3, 0.1, 0.04], base: W.parsenn.terrace, h: 3.25, lo: 0.2, hi: 2.9, bay: 2.6, half: 1.0 },
  plain: { rgb: [0.5, 0.5, 0.48], base: W.station.floor, h: W.station.storey, lo: 0.85, hi: 2.45, bay: 5.6, half: 1.15 },
  yellow: { rgb: [0.54, 0.37, 0.06], base: Y0, h: W.yellow.storey, lo: 0.9, hi: 2.3, bay: 2.6, half: 0.55 },
  oxblood: { rgb: [0.2, 0.05, 0.035], base: Y0, h: W.yellow.storey, lo: 1.0, hi: 2.2, bay: 3.0, half: 0.5 }
};

// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const ORANGE = [0.62, 0.12, 0.02];
// (on the phone some skins share a mesh: the window band the plain one's, the tower the institute's, the gondola
// hall's the red-brown one's)
const MOBILE_BUCKET = { slf: 'slf', tower: 'slf', parsenn: 'parsenn', berghaus: 'parsenn', band: 'plain', plain: 'plain', yellow: 'yellow', oxblood: 'oxblood', redblock: 'oxblood' };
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

// The walls' material: the nine skins, chosen by v's thousands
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
  // The windows of all nine, sunk into the wall (js/window-depth.js): where they stand, chosen by the skin before the skins are drawn
  // ([mask, along the bay, up the storey, half width, foot, head, 1 where there is one, 1 for a band of them])
  const openings = () => {
    const S = W.slf, P = W.parsenn, St = W.station, Y = W.yellow.storey, all = [];
    const add = (k, zone, g, fv, hw, lo, hi, some = one, joined = 0) => all.push({ on: is(k).mul(zone), bu: g.bu, fv, hw, lo, hi, open: g.open.mul(some), joined });
    const g0 = grid(3.0, 0.62), larch = band(S.larch, S.solar2), white = step(S.white - Y0, y);
    add(0, one.sub(step(S.solar1 - Y0, y)), g0, rows(S.stone, S.storey).fv, 0.5, 0.9, 2.3);
    add(0, larch, g0, y.sub(S.larch - Y0), 0.62, 0.55, 2.45); add(0, white, g0, rows(S.white, S.whiteStorey).fv, 0.6, 0.8, 2.35);
    add(1, step(0, y).mul(one.sub(step(W.tower.head - Y0 - 0.4, y))), grid(3.2, 0.42), rows(Y0, W.tower.storey).fv, 0.42, 1.1, 2.2);
    const gP = grid(2.6, 1.05), glazed = band(P.terrace, P.glazed), upper = step(P.band - Y0, y), uf = rows(P.band, P.storey).fv;
    for (const k of [2, 8]) add(k, glazed, gP, y.sub(P.terrace - Y0), 1.12, 0.12, 3.3);
    add(2, upper, gP, uf, 1.0, 0.35, 2.75);
    add(8, upper, { bu: gP.bu, open: step(abs(U).add(0.7), half) }, uf, 1.3, 0.45, 2.65, one, 1);
    const sr = rows(St.floor, St.storey), s = grid(5.6, 1.15), yr = rows(Y0, Y), g6 = grid(3.0, 0.5);
    add(3, one, grid(2.8, 0.75), sr.fv, 0.75, 0.95, 2.45);
    add(4, one, s, sr.fv, 1.15, 0.85, 2.45, step(0.55, hash(s.bay.mul(13.7).add(sr.st.mul(7.1)))).mul(step(7.5, y)));
    add(5, one, grid(2.6, 0.55), yr.fv, 0.55, 0.9, 2.3);
    add(6, one, g6, yr.fv, 0.5, 1.0, 2.2, step(0.75, hash(g6.bay.mul(17.3).add(yr.st.mul(5.9)))));
    add(7, one, grid(2.8, 0.6), yr.fv, 0.6, 0.9, 2.2);
    const sum = (f) => all.reduce((a, o) => a.add(o.on.mul(f(o))), float(0)).toVar();
    // (where no window can be, one of a metre that is shut)
    return { bu: sum((o) => o.bu), fv: sum((o) => o.fv), open: sum((o) => o.open), half: sum((o) => o.hw).max(0.1), lo: sum((o) => o.lo), hi: sum((o) => o.hi).max(0.2), joined: sum((o) => o.joined) };
  };
  const sunk = windowDepth({ ...openings(), ribbon: 2.6 });
  // a window: its outline (with the frame) and its pane
  const win = (f = 0.07) => [sunk.win, sunk.shape(f)];
  const glassC = mix(vec3(0.02, 0.026, 0.032), vec3(0.075, 0.09, 0.1), worldNoise(0.08));
  const warm = twoTones([1.0, 0.74, 0.46], [0.86, 0.9, 1.0], 0.7);

  // Rubble stone: rounded field stones of 0.2–0.4 m (the cells, darker towards their rims, each its own tone) in
  // darker mortar (the cells' borders); the stones stay to ~40 m, then ease into the mottled mean
  const cells = mx_worley_noise_vec2(vec3(U.mul(3.3), y.mul(3.9), style.mul(5.1)));
  const joint = smoothstep(0.26, 0.08, cells.y.sub(cells.x));
  const rim = smoothstep(0.25, 0.8, cells.x);
  const tone = mx_noise_float(vec3(U.mul(3.3), y.mul(3.9), float(11.3))).mul(0.35).add(mx_noise_float(vec3(U.mul(0.9), y.mul(1.1), float(2.1))).mul(0.25)).add(0.5);
  // (the photographs: grey-brown field stones, some dark, set in a light lime mortar that shows between them)
  const stones = mix(vec3(0.09, 0.085, 0.075), vec3(0.34, 0.31, 0.25), tone.clamp(0, 1)).mul(one.sub(rim.mul(0.25)));
  const mottle = mix(vec3(0.19, 0.18, 0.155), vec3(0.25, 0.235, 0.2), worldNoise(0.4));
  const rubble = mix(mottle, mix(stones, vec3(0.3, 0.285, 0.255), joint.mul(fade(10, 60).mul(0.3).add(0.6))), fade(40, 110));

  // 0 the institute: storeys of rubble stone with brown shutters (down to the ground), the panels, the larch storey,
  // the panels, the white storeys
  let c0, r0, m0, e0;
  {
    const S = W.slf, g = grid(3.0, 0.62);
    const stone = one.sub(step(S.solar1 - Y0, y));
    const solar = band(S.solar1, S.larch).add(band(S.solar2, S.white)), larch = band(S.larch, S.solar2), white = step(S.white - Y0, y);
    const sr = rows(S.stone, S.storey), [so, sp] = win();
    const [lo, lp] = win();
    const [wo, wp] = win();
    const outer = so.mul(stone).add(lo.mul(larch)).add(wo.mul(white)).mul(g.open);
    const pane = sp.mul(stone).add(lp.mul(larch)).add(wp.mul(white)).mul(g.open);
    // (the shutters: two leaves of orange-brown boards, their slats across)
    const shutter = rectMask(abs(g.bu).sub(0.82), sr.fv, 0.3, 0.9, 2.3).mul(stone).mul(g.open);
    const slats = one.sub(smoothstep(0.38, 0.48, abs(fract(sr.fv.div(0.16)).sub(0.5))).mul(fine).mul(0.35));
    // (the solar bands: dark blue-black cells, the modules' silver frames every 1.05 m and along the band's edges)
    const sv = mix(abs(fract(y.sub(S.solar1 - Y0)).sub(0.5)), abs(fract(y.sub(S.solar2 - Y0)).sub(0.5)), step(S.larch - Y0, y));
    const frameLine = smoothstep(0.46, 0.485, abs(fract(U.div(1.05)).sub(0.5))).max(smoothstep(0.44, 0.47, sv)).mul(mid);
    const panels = mix(mix(vec3(0.02, 0.028, 0.05), vec3(0.06, 0.07, 0.1), worldNoise(0.6)), vec3(0.36, 0.37, 0.38), frameLine);
    // (the larch: vertical boards weathered to a pale silver-brown, darker in streaks)
    const boards = one.sub(smoothstep(0.4, 0.47, abs(fract(U.div(0.13)).sub(0.5))).mul(fine).mul(0.3));
    const streaks = mx_noise_float(vec3(U.mul(3.1), y.mul(0.25), float(4.7))).mul(0.5).add(0.5);
    const larchC = mix(vec3(0.22, 0.12, 0.055), vec3(0.36, 0.22, 0.12), streaks.mul(0.6).add(worldNoise(0.5).mul(0.4))).mul(boards);
    let c = mix(rubble, larchC, larch);
    c = mix(c, mix(vec3(0.6, 0.6, 0.58), vec3(0.68, 0.68, 0.66), worldNoise(0.3)), white);
    c = mix(c, panels, solar);
    c = mix(c, mix(vec3(0.36, 0.15, 0.05), vec3(0.46, 0.22, 0.09), worldNoise(0.9)).mul(slats), shutter);
    // (brown window frames in the stone and the larch, white ones in the white storey; the stone's light sills)
    c = mix(c, mix(vec3(0.14, 0.07, 0.035), vec3(0.62, 0.62, 0.6), white), outer);
    c = mix(c, vec3(0.5, 0.49, 0.46), rectMask(g.bu, sr.fv, 0.62, 0.78, 0.9).mul(stone).mul(g.open));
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
    const [o, p] = win();
    // (the head: a cube clad in light blue-grey sheet, tall panels with standing seams every 1.2 m and a joint every
    // 2.4 m up, as the photographs show it under the emblem)
    const seams = smoothstep(0.455, 0.49, abs(fract(U.div(1.2)).sub(0.5))).max(smoothstep(0.47, 0.495, abs(fract(y.div(2.4)).sub(0.5)))).mul(mid);
    const sheet = mx_noise_float(vec3(U.mul(0.7), y.mul(0.3), float(5.3))).mul(0.5).add(0.5);
    const concrete = mix(mix(vec3(0.46, 0.52, 0.56), vec3(0.56, 0.61, 0.64), sheet.mul(0.6).add(worldNoise(0.35).mul(0.4))), vec3(0.3, 0.33, 0.35), seams.mul(0.6));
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
    const plinth = one.sub(step(P.terrace - Y0, y)), glazed = band(P.terrace, P.glazed), upper = step(P.band - Y0, y);
    const [, gp] = win(0.1);
    const [uo, up] = win(0.06);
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
  // 3 and 4 the station's blocks and the walls no photograph shows: board-marked concrete, light grey (the formwork's
  // boards every 0.55 m, rows of tie holes, a slab line at each floor, rust and damp streaking down from the openings)
  // over a rubble-stone foot; 3 a band of windows (its quads' v put on the sixth storey), 4 few, large openings: a
  // window of 2.3 m with a mullion in some of the 5.6 m bays, a closed wall between
  let c3, r3, m3, e3, c4, r4, m4, e4;
  {
    const St = W.station, g = grid(2.8, 0.75), sr = rows(St.floor, St.storey);
    const streak = mx_noise_float(vec3(U.mul(2.6), y.mul(0.12), float(9.1))).mul(0.5).add(0.5);
    const formwork = one.sub(smoothstep(0.44, 0.49, abs(fract(y.div(0.55)).sub(0.5))).mul(fine).mul(0.12));
    const tie = smoothstep(0.05, 0.03, abs(fract(U.div(1.1)).sub(0.5)).mul(1.1).sub(0.55).abs())
      .mul(smoothstep(0.05, 0.03, abs(fract(y.div(0.55).add(0.5)).sub(0.5)).mul(0.55).sub(0.275).abs())).mul(fine);
    const slab = rectMask(float(0), sr.fv, 1e4, -0.01, 0.24).mul(mid);
    const concrete = mix(vec3(0.43, 0.43, 0.415), vec3(0.56, 0.555, 0.535), worldNoise(0.25).mul(0.55).add(streak.mul(0.45)))
      .mul(formwork).mul(one.sub(tie.mul(0.35))).mul(one.sub(slab.mul(0.1)));
    const wall = mix(concrete, rubble, one.sub(step(7.5, y)));
    const [o, p] = win(0.08);
    const bandOuter = o.mul(g.open), bandPane = p.mul(g.open);
    c3 = mix(mix(concrete, vec3(0.08, 0.08, 0.085), bandOuter), glassC, bandPane);
    r3 = mix(float(0.92), float(0.12), bandPane);
    m3 = bandPane.mul(0.5);
    e3 = litWindow(g.bay, sr.st, 59, { share: 0.22, late: 0.06, tone: warm }).mul(bandPane).mul(glow);
    const s = grid(5.6, 1.15), some = step(0.55, hash(s.bay.mul(13.7).add(sr.st.mul(7.1)))).mul(step(7.5, y)).mul(s.open);
    const [so, sp] = win(0.1);
    const mullion = smoothstep(0.06, 0.04, abs(sunk.u));
    const outer = so.mul(some), pane = sp.mul(some).mul(one.sub(mullion));
    // (the dirt running down under each opening)
    const drip = rectMask(s.bu, sr.fv, 1.1, 0.0, 0.85).mul(streak).mul(some).mul(0.18);
    c4 = mix(mix(wall.mul(one.sub(drip)), vec3(0.16, 0.165, 0.17), outer), glassC, pane);
    r4 = mix(float(0.93), float(0.12), pane);
    m4 = pane.mul(0.5).add(outer.sub(pane).mul(0.3));
    e4 = litWindow(s.bay, sr.st, 61, { share: 0.18, late: 0.05, tone: warm }).mul(pane).mul(glow);
  }
  // 5 the institute's north front: yellow plaster, a white-framed window in every bay of every storey
  let c5, r5, m5, e5;
  {
    const g = grid(2.6, 0.55), yr = rows(Y0, W.yellow.storey), [o, p] = win(0.08);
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
    const [o, p] = win(0.06);
    const pane6 = p.mul(few);
    c6 = mix(mix(oxblood, vec3(0.05, 0.05, 0.055), o.mul(few)), glassC, pane6);
    r6 = mix(float(0.55), float(0.12), pane6);
    m6 = mix(float(0.3), float(0.5), pane6);
    e6 = litWindow(g.bay, yr.st, 71, { share: 0.2, late: 0.05, tone: warm }).mul(pane6).mul(glow);
    const R = W.redblock, h = grid(2.8, 0.6), up = step(R.upper - Y0, y);
    const [o7, p7] = win();
    const pane7 = p7.mul(h.open);
    const light = mix(vec3(0.42, 0.42, 0.4), vec3(0.5, 0.5, 0.48), worldNoise(0.3));
    c7 = mix(mix(mix(light, oxblood, up), mix(vec3(0.58, 0.58, 0.56), vec3(0.06, 0.05, 0.05), up), o7.mul(h.open)), glassC, pane7);
    r7 = mix(mix(float(0.9), float(0.55), up), float(0.12), pane7);
    m7 = mix(up.mul(0.3), float(0.5), pane7);
    e7 = litWindow(h.bay, yr.st, 73, { share: 0.25, late: 0.06, tone: warm }).mul(pane7).mul(glow);
  }
  // 8 the Berghaus' other faces (the photographs from the west and at dusk): rubble stone up to the terrace, the
  // restaurant's glazing in red frames over it, a band of stone (BERGHAUS on it), then the timber storey of horizontal
  // brown boards with its red ribbon of windows
  let c8, r8, m8, e8;
  {
    const P = W.parsenn, g = grid(2.6, 1.05);
    const plinth = one.sub(step(P.terrace - Y0, y)), glazed = band(P.terrace, P.glazed), stoneBand = band(P.glazed, P.band), upper = step(P.band - Y0, y);
    const [, gp] = win(0.1);
    // (the ribbon: a red band the length of the wall, panes between red mullions every 1.3 m)
    const ribbon = sunk.win.mul(upper);
    const mull = smoothstep(0.05, 0.07, abs(fract(U.add(sunk.shift).div(1.3).add(0.5)).sub(0.5)).mul(1.3));
    const rp = sunk.shape(0.15).mul(mull).mul(upper);
    const boards = one.sub(smoothstep(0.4, 0.47, abs(fract(y.div(0.18)).sub(0.5))).mul(fine).mul(0.35));
    const timber = mix(vec3(0.12, 0.07, 0.035), vec3(0.2, 0.12, 0.06), worldNoise(0.6)).mul(boards);
    const pane = gp.mul(glazed).mul(g.open).add(rp);
    let c = mix(timber, rubble, plinth.add(stoneBand));
    c = mix(c, vec3(...ORANGE), glazed.add(ribbon).min(1));
    c8 = mix(c, glassC, pane);
    r8 = mix(float(0.88), float(0.1), pane);
    m8 = pane.mul(0.55);
    e8 = vec3(1.0, 0.72, 0.42).mul(0.05).add(litWindow(floor(U.div(1.3)), floor(y.div(3.3)), 49, { share: 0.15, late: 0.03, tone: warm })).mul(pane).mul(glow);
  }
  const pick = (...k) => k.slice(1).reduce((acc, n, i) => mix(acc, n, is(i + 1)), k[0]);
  sunk.finish(m, pick(c0, c1, c2, c3, c4, c5, c6, c7, c8));
  m.roughnessNode = pick(r0, r1, r2, r3, r4, r5, r6, r7, r8);
  m.metalnessNode = pick(m0, m1, m2, m3, m4, m5, m6, m7, m8);
  m.emissiveNode = pick(e0, e1, e2, e3, e4, e5, e6, e7, e8);
  // (the metal of a wall's sheets is no glass)
  sunk.mirror(m, sunk.shape(0.1), floor(U.div(2.6)).add(floor(y.div(3.1)).mul(7.3)));
  return m;
}

// --- The lettering: one canvas atlas ---------------------------------------------------------------------------------------
const ATLAS_SIZE = [1024, 512];
export const ATLAS = {
  parsenn: [0, 0, 1024, 256],
  slf: [0, 260, 512, 252],
  sign: [512, 260, 512, 160],
  berghaus: [512, 424, 512, 88]
};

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
  const { canvas: c, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // the restaurant's name: PARSENN in orange-red, WEISSFLUHJOCH in white under it
  cell('parsenn', (w) => {
    g.fillStyle = '#ff4a12'; g.font = 'bold italic 120px Helvetica, Arial, sans-serif';
    g.fillText('PARSENN', w / 2, 76, w - 24);
    g.fillStyle = '#f2f0ea'; g.font = 'bold 66px Helvetica, Arial, sans-serif';
    g.fillText('WEISSFLUHJOCH', w / 2, 196, w - 40);
  });
  // the institute's emblem and name on the light cubes (simplified: a plain flake, plain letters)
  cell('slf', (w, h) => {
    snowflake(g, h / 2, h / 2, h * 0.44, '#3fb4e6');
    g.fillStyle = '#26303a'; g.font = 'bold 150px Helvetica, Arial, sans-serif';
    g.fillText('SLF', h + (w - h) / 2 - 6, h / 2 + 6, w - h - 20);
  });
  // the station's name high on its tallest block
  cell('sign', (w) => {
    g.fillStyle = '#b8231a'; g.font = 'bold 84px Helvetica, Arial, sans-serif';
    g.fillText('WEISSFLUHJOCH', w / 2, 52, w - 24);
    g.fillStyle = '#2a2d30'; g.font = 'bold 60px Helvetica, Arial, sans-serif';
    g.fillText('2662 m', w / 2, 122, w - 60);
  });
  // BERGHAUS in light letters on the stone
  cell('berghaus', (w, h) => {
    g.fillStyle = '#efece4'; g.font = 'bold 76px Helvetica, Arial, sans-serif';
    g.fillText('BERGHAUS', w / 2, h / 2 + 4, w - 30);
  });
  return canvasTexture(c);
}

// --- Geometry ------------------------------------------------------------------------------------------------------------
// The colours of the trim (linear)
const C = {
  coping: [0.3, 0.3, 0.3], timber: [0.12, 0.07, 0.04], steel: [0.2, 0.21, 0.22], rail: ORANGE, galv: [0.42, 0.43, 0.44],
  slab: [0.32, 0.32, 0.31], dark: [0.015, 0.016, 0.02], frame: [0.18, 0.19, 0.2], mast: [0.5, 0.5, 0.52]
};
const COPING = { berghaus: C.timber, slf: C.coping, tower: [0.4, 0.4, 0.39], parsenn: C.timber, plain: [0.36, 0.36, 0.35], yellow: [0.4, 0.4, 0.39], oxblood: [0.14, 0.035, 0.025], redblock: [0.14, 0.035, 0.025] };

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
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], F = wallFrame(a, b);
    if (F.len < 0.05) continue;
    const style = skinOf(part, F), shift = skinShift(part, style);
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
      // (the restaurant is its undercroft, glazed floor, lettering band and one orange storey, the Berghaus' other faces
      // the same bands in stone and timber: the plain skin over them)
      const cap = style === 'parsenn' || style === 'berghaus' ? W.parsenn.band + W.parsenn.storey : Infinity, u0 = Math.min(t0, cap), u1 = Math.min(t1, cap);
      // (the skin's rows in the skin's heights: world + shift)
      // (a part's `sill`: no windows under it, the stone closed down to the slope)
      const cut = windows ? Math.max(firstRow(style, hi + 0.25 + shift) - shift, style === 'slf' && part.sill != null ? part.sill : -Infinity) : Infinity;
      const c0 = Math.min(Math.max(cut, y0), u0), c1 = Math.min(Math.max(cut, y0), u1);
      quad(style, s0, s1, y0, y0, c0, c1, false);
      quad(style, s0, s1, c0, c1, u0, u1, windows);
      if (t0 > cap || t1 > cap) quad('plain', s0, s1, u0, u1, t0, t1, windows);
    }
    if (style === 'parsenn' || style === 'berghaus') B.box('trim', F, -0.05, F.len + 0.05, 0, 0.18, W.parsenn.band + W.parsenn.storey - 0.12, W.parsenn.band + W.parsenn.storey + 0.1, ORANGE);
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
  if (part.weatherMast) weatherMast(B, part, ...part.weatherMast);
}

/** How far a wall's skin is moved up (v = world height + shift): the tower's head to its height; the institute's bands
 *  so that its second band of panels ends under the roof (its stone storeys over the ground they stand on), or its
 *  white storeys from the part's `white` up */
export function skinShift(part, style) {
  if (style === 'tower') return part.head ? W.tower.head - part.head : 0;
  if (style === 'slf' && part.white != null) return W.slf.white - part.white;
  if (style === 'slf' && part.top != null) return W.slf.white - part.top;
  return 0;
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
function railing(B, F, s0, s1, o, y, colour, { h = 1.05, every = 2.0 } = {}) {
  if (s1 - s0 < 0.3) return;
  B.box('trim', F, s0, s1, o - 0.04, o + 0.04, y + h - 0.06, y + h, colour);
  B.box('trim', F, s0, s1, o - 0.02, o + 0.02, y + h * 0.5 - 0.025, y + h * 0.5 + 0.025, colour);
  const n = Math.max(1, Math.round((s1 - s0) / every));
  for (let k = 0; k <= n; k++) { const s = s0 + ((s1 - s0) * k) / n; B.box('trim', F, s - 0.03, s + 0.03, o - 0.03, o + 0.03, y, y + h, colour); }
}

// The railing round the restaurant's roof (its open edges towards the track), and the galvanised ones round the flat
// roofs marked `roofRail` (along every edge over a drop)
function buildRailings(B) {
  for (const [id, colour] of [['station-east', C.rail]]) {
    const part = partById(id), ring = outwardRing(part.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 1 || !exposed(F, F.len / 2) || skinOf(part, F) !== 'parsenn') continue;
      railing(B, F, 0.15, F.len - 0.15, -0.25, part.top + 0.1, colour);
    }
  }
  for (const part of W.parts.filter((p) => p.roofRail)) {
    const ring = outwardRing(part.ring);
    for (let i = 0; i < ring.length; i++) {
      const F = wallFrame(ring[i], ring[(i + 1) % ring.length]);
      if (F.len < 1 || !dropsAt(part, F, F.len / 2)) continue;
      railing(B, F, 0.15, F.len - 0.15, -0.3, part.top + 0.1, C.galv, { every: 2.4 });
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
  for (const d of W.decals) B.decal(outFrame(d.a, d.b, partById(d.part).ring), d.from, d.to, 0.06, d.y0, d.y1, d.cell);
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
  return settled('weissfluhjoch', { group: root, colliders });
}
