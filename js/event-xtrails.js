import * as THREE from 'three/webgpu';
import { craftBeerStand } from './event-craft-beer.js';
import { EventSet, PAINT, barTable, barriers, beerTable, flag, pagoda, screen, seeded, standing, tent, truss } from './event-kit.js';
import { linePoint, makeLine } from './missions-data-sport.js';
import { PersonRig } from './pedestrians.js';
import { peopleCrowd } from './character/street.js';
import { KIT } from './bike-riders.js';
import { trodHeight } from './terrain.js';
import { KRAFTWERK_BOARD, KRAFTWERK_FLAG, NETNODE_BOARD, NETNODE_FLAG, withSponsors } from './sponsor-boards.js';
import { QUALITY } from './quality.js';

// js/event-xtrails.js
// The Davos X-Trails (js/event-world.js puts them up on their day in July), after pictures of 2022 to 2025 on the pitch of the
// athletics ground: the white box gate with the blue peaks and the red clock, the lane of slanting boards, the inflated orange and
// white arch on the red track, the stage with the podium of spruce boards and straw bales, parasols, black tents, the children's
// corner with bouncy castles, a giraffe and the big white ibex with its red horns; the aid station at Clavadel.
// The runners run: the course of the Bronze Run (the organiser's GPX gives a point about every kilometre) laid over the game's
// streets and paths, out by the Talstrasse, the Dammweg, Islen and the Wildboden, up to Clavadel and home through the wood
// on the Gämpeweg. Sponsors are made up, but for NETNODE and Kraftwerk AI (js/sponsor-boards.js); which corner the stage and the castles stand in is an estimate from the pictures.

/** The gate (start and finish) on the pitch; the frame's +z: the way of the start, towards the ice stadium; +x: towards the sports hall */
export const GATE = { x: -273, z: -199, yaw: 2.478 };
const BLUE = '#2f55a4', YELLOW = '#f6c51b', ORANGE = '#ec6b1e', WHITE = '#f2f3f5';
const H = 'Helvetica, Arial, sans-serif';

// --- The course ----------------------------------------------------------------------------------------------------------------
// From the Talstrasse round to the Talstrasse: the ways of the game between the course's points (x, z)
const WAY = [
  -422, 121, -407, 126, -371, 131, -361, 134, -354, 137, -345, 143, -320, 164, -352, 208, -397, 287, -402, 293, -401, 297, -416, 331, -496, 498, -518, 543, -535, 571, -567, 623, -599, 664,
  -631, 701, -669, 737, -681, 750, -772, 820, -790, 838, -830, 892, -848, 919, -866, 939, -889, 955, -905, 958, -909, 963, -919, 966, -931, 975, -959, 984, -997, 1001, -1026, 1016, -1045, 1031,
  -1057, 1047, -1067, 1064, -1077, 1083, -1081, 1102, -1080, 1137, -1071, 1186, -1067, 1208, -1067, 1235, -1068, 1254, -1070, 1266, -1074, 1280, -1080, 1294, -1105, 1334, -1111, 1341,
  -1167, 1423, -1232, 1521, -1237, 1526, -1243, 1538, -1380, 1745, -1583, 2047, -1560, 2062, -1544, 2077, -1533, 2093, -1527, 2107, -1521, 2119, -1523, 2131, -1524, 2137, -1500, 2310,
  -1502, 2410, -1503, 2430, -1507, 2439, -1511, 2446, -1515, 2450, -1552, 2470, -1582, 2489, -1610, 2512, -1644, 2549, -1638, 2553, -1634, 2554, -1631, 2554, -1626, 2552, -1614, 2545,
  -1607, 2543, -1598, 2542, -1577, 2543, -1556, 2547, -1557, 2575, -1557, 2582, -1553, 2595, -1542, 2620, -1522, 2651, -1497, 2707, -1471, 2756, -1430, 2838, -1427, 2849, -1420, 2865,
  -1423, 2893, -1433, 2954, -1430, 2998, -1426, 3014, -1422, 3025, -1413, 3038, -1398, 3052, -1393, 3052, -1385, 3054, -1382, 3053, -1380, 3052, -1377, 3049, -1375, 3046, -1367, 3024,
  -1363, 3018, -1361, 3015, -1344, 3007, -1316, 2985, -1300, 2977, -1256, 2940, -1251, 2938, -1245, 2941, -1240, 2947, -1231, 2970, -1231, 2973, -1231, 2986, -1236, 3005, -1241, 3018,
  -1243, 3033, -1239, 3045, -1229, 3078, -1224, 3089, -1218, 3096, -1210, 3101, -1204, 3104, -1200, 3105, -1195, 3104, -1188, 3099, -1178, 3086, -1164, 3067, -1160, 3062, -1152, 3074,
  -1148, 3071, -1153, 3062, -1155, 3057, -1155, 3052, -1148, 3008, -1142, 2994, -1137, 2974, -1134, 2953, -1117, 2897, -1112, 2892, -1110, 2886, -1111, 2873, -1107, 2853, -1109, 2832,
  -1109, 2809, -1103, 2785, -1100, 2781, -1098, 2765, -1100, 2755, -1096, 2746, -1092, 2741, -1093, 2736, -1089, 2725, -1077, 2709, -1073, 2695, -1077, 2680, -1074, 2666, -1068, 2655,
  -1052, 2641, -1050, 2636, -1053, 2628, -1053, 2619, -1054, 2614, -1051, 2607, -1048, 2595, -1041, 2593, -1040, 2585, -1028, 2570, -1016, 2543, -1007, 2535, -1005, 2529, -997, 2525,
  -993, 2517, -987, 2497, -979, 2482, -977, 2471, -966, 2456, -957, 2453, -950, 2448, -941, 2431, -939, 2416, -935, 2405, -936, 2394, -928, 2372, -921, 2361, -918, 2340, -901, 2313, -895, 2307,
  -893, 2294, -886, 2281, -877, 2277, -832, 2224, -812, 2206, -802, 2202, -796, 2186, -772, 2157, -759, 2130, -728, 2104, -714, 2086, -709, 2063, -697, 2036, -676, 2009, -666, 1998, -656, 1958,
  -637, 1930, -620, 1902, -612, 1894, -592, 1855, -593, 1836, -584, 1810, -584, 1807, -579, 1800, -576, 1789, -567, 1778, -561, 1752, -557, 1746, -557, 1734, -556, 1728, -549, 1710, -548, 1703,
  -551, 1678, -551, 1672, -549, 1665, -544, 1658, -541, 1655, -528, 1648, -525, 1646, -521, 1639, -520, 1633, -523, 1627, -531, 1617, -542, 1602, -544, 1593, -543, 1587, -541, 1581, -537, 1574,
  -528, 1567, -521, 1564, -510, 1563, -503, 1561, -498, 1558, -495, 1552, -494, 1544, -496, 1536, -505, 1515, -514, 1496, -517, 1483, -517, 1472, -515, 1454, -517, 1442, -516, 1435, -513, 1430,
  -505, 1421, -494, 1409, -487, 1403, -477, 1398, -459, 1390, -450, 1385, -446, 1377, -442, 1362, -439, 1354, -434, 1349, -419, 1338, -417, 1335, -415, 1330, -413, 1316, -410, 1310, -404, 1304,
  -386, 1295, -379, 1290, -374, 1286, -373, 1282, -371, 1276, -365, 1243, -365, 1231, -365, 1225, -369, 1217, -374, 1209, -381, 1203, -390, 1197, -396, 1190, -400, 1182, -400, 1174, -399, 1170,
  -396, 1166, -390, 1160, -382, 1153, -375, 1151, -359, 1149, -348, 1144, -343, 1138, -337, 1130, -332, 1118, -331, 1104, -332, 1094, -337, 1082, -346, 1069, -348, 1063, -348, 1058, -347, 1055,
  -339, 1049, -333, 1043, -329, 1030, -326, 1022, -313, 1001, -310, 993, -309, 986, -309, 969, -312, 952, -314, 944, -315, 938, -315, 935, -309, 922, -302, 887, -294, 856, -286, 831, -279, 816,
  -273, 806, -246, 764, -208, 710, -206, 706, -200, 683, -197, 675, -183, 659, -180, 653, -175, 639, -173, 626, -177, 606, -176, 599, -170, 573, -164, 561, -158, 551, -150, 543, -140, 536,
  -123, 525, -117, 519, -98, 485, -96, 474, -95, 457, -92, 449, -55, 407, -34, 376, -7, 327, -5, 324, 19, 303, 22, 300, 36, 272, 23, 271, 8, 292, -61, 337, -77, 348, -81, 352, -90, 370,
  -93, 374, -96, 377, -102, 379, -105, 379, -110, 379, -114, 377, -116, 373, -119, 355, -119, 349, -140, 341, -153, 335, -169, 326, -184, 316, -203, 271, -226, 209, -269, 196, -291, 187,
  -303, 178, -345, 143, -358, 135, -371, 131, -407, 126, -422, 121
];
const local = (x, z) => { const c = Math.cos(GATE.yaw), s = Math.sin(GATE.yaw); return [GATE.x + x * c + z * s, GATE.z - x * s + z * c]; };
/** Out of the runners' tent, through the gate, round the bend of the track and out to the Talstrasse */
const OUT = [local(0, -33), local(0, 27), [-254, -222], [-247, -225.5], [-239, -226], [-230, -222.5], [-222, -216], [-206, -199], [-203, -187], [-239, -140], [-280, -93], [-298.7, -55.5], [-328.8, -22], [-353.6, 10], [-396, 77]];
export const COURSE = makeLine([...OUT, ...Array.from({ length: WAY.length / 2 }, (_, i) => [WAY[i * 2], WAY[i * 2 + 1]]), ...[...OUT].reverse()].flat());
const TOWN = (() => { let L = 0; for (let i = 1; i < OUT.length; i++) L += Math.hypot(OUT[i][0] - OUT[i - 1][0], OUT[i][1] - OUT[i - 1][1]); return L; })(); // m of it that are run both ways

const SHIRTS = [0xe4362f, 0x2f7fd6, 0xf2c21c, 0x35a35a, 0xf0f1ee, 0xf07a22, 0x23262b, 0xd14b8f, 0x35b7c4, 0xa8d62c];
/** The field: everybody at his own pace round the course, drawn while the camera is near, giving way to the player */
function runners(set) {
  const n = QUALITY.mobile ? 220 : 420, most = QUALITY.mobile ? 16 : 40, far = QUALITY.mobile ? 95 : 170, rand = seeded(77);
  const crowd = peopleCrowd(most, { role: 'runners', tint: (r) => [SHIRTS[r.kit - KIT.RACE - 1], -1, SHIRTS[r.kit - KIT.RACE - 1], -1], farDistance: 34, dress: { riders: true, team: SHIRTS } }), group = new THREE.Group(), p = {};
  for (const m of crowd.meshes) group.add(m);
  group.name = 'Runners'; set.group.add(group);
  const list = Array.from({ length: n }, (_, i) => {
    const female = rand() < 0.42, v = 2.5 + rand() * 1.5;
    return { i, at: (i + rand() * 0.8) / n * COURSE.length, v, off: rand() - 0.5, dodge: 0, wait: 0, rig: null, female, seed: i * 1.618 + 0.21, scale: (female ? 0.94 : 1) + rand() * 0.05, girth: 0.82 + rand() * 0.14, hair: rand(), kit: KIT.RACE + 1 + Math.floor(rand() * SHIRTS.length) };
  });
  group.userData.runners = list;
  const ground = (_o, x, z) => trodHeight(x, z);
  let clock = 0;
  const step = (dt, { camera, minute = 720, player = null, mode = 'person' }) => {
    clock += dt;
    const on = minute > 7.5 * 60 && minute < 19 * 60;
    group.visible = on;
    if (!on || !camera) return;
    const me = player?.position || player, wide = mode === 'person' ? 1.3 : 2.6;
    let shown = 0;
    crowd.begin();
    for (const r of list) {
      if ((r.wait -= dt) > 0) continue; // (far off: looked at again in a while)
      const s = (r.at + clock * r.v) % COURSE.length;
      linePoint(COURSE, s, p);
      const d = Math.hypot(p.x - camera.x, p.z - camera.z);
      if (d > far || shown >= most) { if (r.rig) r.rig.placed = false; if (d > far + 30) r.wait = 0.8; continue; }
      shown++;
      // (each keeps to the right where the way is wide and run both ways; on the paths one behind the other)
      const both = s < TOWN || s > COURSE.length - TOWN, ends = Math.min(s, COURSE.length - s), side = both ? -1 - r.off * 1.1 : -r.off * 0.7;
      // whoever stands in the way is run round, on the side where there is more room
      let want = 0;
      if (me) {
        const ax = me.x - p.x, az = me.z - p.z, along = ax * p.dx + az * p.dz, across = ax * p.dz - az * p.dx;
        if (along > -1.2 && along < 7 && Math.abs(across - side) < wide) want = across + (across > side ? -wide : wide) - side;
      }
      r.dodge += (want - r.dodge) * (1 - Math.exp(-dt * 3.2));
      const off = (side + r.dodge) * Math.min(1, ends / 3), x = p.x + p.dz * off, z = p.z - p.dx * off;
      // (round the corners of the line, not on the spot)
      const heading = Math.atan2(p.dx, p.dz);
      r.rig ||= new PersonRig({ seed: r.seed, female: r.female, scale: r.scale, girth: r.girth, hair: r.hair, kit: r.kit });
      if (r.rig.placed && r.x !== undefined) { const k = 1 - Math.exp(-dt * 5); r.x += p.dx * r.v * dt * (1 - k) + (x - r.x) * k; r.z += p.dz * r.v * dt * (1 - k) + (z - r.z) * k; r.h += Math.atan2(Math.sin(heading - r.h), Math.cos(heading - r.h)) * k; }
      if (!r.rig.placed || Math.hypot(r.x - x, r.z - z) > 3) { r.x = x; r.z = z; r.h = heading; r.rig.reset(x, z, heading, ground); }
      r.rig.update(dt, r.x, r.z, r.h, ground);
      crowd.add(r.rig, d);
    }
    crowd.end();
  };
  set.updates.push(step);
  set.disposals.push(() => crowd.dispose());
}

// --- What is drawn ---------------------------------------------------------------------------------------------------------------
const peaks = (g, x, y, s) => { g.fillStyle = YELLOW; g.beginPath(); g.moveTo(x - s * 1.2, y); g.lineTo(x - s * 0.75, y - s * 0.75); g.lineTo(x - s * 0.5, y - s * 0.32); g.lineTo(x - s * 0.7, y); g.fill(); g.fillStyle = BLUE; g.beginPath(); g.moveTo(x - s * 0.6, y); g.lineTo(x, y - s); g.lineTo(x + s * 0.3, y - s * 0.45); g.lineTo(x + s * 0.55, y - s * 0.75); g.lineTo(x + s * 1.2, y); g.lineTo(x + s * 0.8, y); g.lineTo(x + s * 0.5, y - s * 0.42); g.lineTo(x + s * 0.28, y - s * 0.12); g.lineTo(x, y - s * 0.62); g.lineTo(x - s * 0.35, y); g.fill(); };
const LOGO = { key: 'xt-logo', ppm: 60, draw(g, w, h) { g.fillStyle = WHITE; g.fillRect(0, 0, w, h); peaks(g, w * 0.55, h * 0.44, h * 0.36); g.fillStyle = BLUE; g.font = `900 ${h * 0.44}px ${H}`; g.fillText('XTRAILS', w / 2, h * 0.72, w * 0.9); } };
const word = (key, text, bg, fg, sub = '') => ({ key: `xt-${key}`, ppm: 60, draw(g, w, h) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `italic 900 ${h * (sub ? 0.46 : 0.56)}px ${H}`; g.fillText(text, w / 2, h * (sub ? 0.42 : 0.52), w * 0.9); if (sub) { g.font = `600 ${h * 0.2}px ${H}`; g.fillText(sub, w / 2, h * 0.79, w * 0.9); } } });
const SCHUEH = word('schueh', 'SCHÜEH', WHITE, '#15171a'), DARK = word('schueh-d', 'SCHÜEH', '#17181b', '#fff'), LADEN = word('dorfladen', 'DORFLADEN', WHITE, ORANGE), BLASE = word('blase', 'BLASENFREI', '#c3202b', '#fff', 'Pflaster & Mitleid'), BANANE = word('banane', 'BANANA AG', '#f6c51b', '#3b2a08');
const beam = { key: 'xt-beam', ppm: 80, draw(g, w, h) { g.fillStyle = WHITE; g.fillRect(0, 0, w, h); peaks(g, w * 0.53, h * 0.46, h * 0.38); g.fillStyle = BLUE; g.font = `900 ${h * 0.44}px ${H}`; g.fillText('XTRAILS', w * 0.5, h * 0.72); g.font = `800 ${h * 0.17}px ${H}`; g.fillText('DAVOS', w * 0.4, h * 0.36); for (const [x, t, c] of [[0.09, 'SCHÜEH', '#15171a'], [0.25, 'DORFLADEN', ORANGE], [0.76, 'SCHÜEH', '#15171a'], [0.91, 'DORFLADEN', ORANGE]]) { g.fillStyle = c; g.font = `italic 900 ${h * 0.19}px ${H}`; g.fillText(t, w * x, h * 0.55, w * 0.14); } } };
const leg = (left) => ({ key: `xt-leg${left}`, ppm: 70, draw(g, w, h) { g.fillStyle = WHITE; g.fillRect(0, 0, w, h); const L = left ? [['STROM\nSCHLAG', '#8fc7e8', '#17324a'], ['BERGBRÄU', '#7d1c24', '#fff'], ['DAVOS', WHITE, BLUE]] : [['3 × 7', '#c3202b', '#fff'], ['BANANA AG', '#f6c51b', '#3b2a08'], ['DAVOS', WHITE, BLUE]]; L.forEach(([t, bg, fg], i) => { const y = h * (0.1 + i * 0.3); g.fillStyle = bg; g.fillRect(w * 0.12, y, w * 0.76, h * 0.17); g.fillStyle = fg; t.split('\n').forEach((q, k, a) => { g.font = `900 ${h * 0.055}px ${H}`; g.fillText(q, w / 2, y + h * (0.09 + (k - (a.length - 1) / 2) * 0.06), w * 0.7); }); if (t === 'DAVOS') peaks(g, w / 2, y + h * 0.045, h * 0.06); }); } });
let raceTime = 2 * 3600 + 46 * 60 + 8; // (of the clock over the finish: it runs on)
const clock = () => raceTime;
const runFilm = { key: 'xt-film', ppm: 80, draw(g, w, h) { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#6fb0e0'); q.addColorStop(0.5, '#cfe4ee'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#7e8a92'; g.beginPath(); g.moveTo(0, h * 0.5); g.lineTo(w * 0.3, h * 0.18); g.lineTo(w * 0.52, h * 0.42); g.lineTo(w * 0.75, h * 0.12); g.lineTo(w, h * 0.45); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#5a8a3e'; g.fillRect(0, h * 0.55, w, h * 0.45); g.strokeStyle = '#d9c49a'; g.lineWidth = h * 0.07; g.beginPath(); g.moveTo(w * 0.1, h); g.quadraticCurveTo(w * 0.7, h * 0.85, w * 0.55, h * 0.56); g.stroke(); for (let i = 0; i < 4; i++) { const x = w * (0.32 + i * 0.09), y = h * (0.9 - i * 0.055), s = h * (0.13 - i * 0.02); g.fillStyle = ['#e4362f', '#f2c21c', '#2f7fd6', '#fff'][i]; g.fillRect(x, y - s, s * 0.4, s * 0.5); g.fillStyle = '#e5bd9f'; g.beginPath(); g.arc(x + s * 0.2, y - s * 1.15, s * 0.17, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(x, y - s * 0.5, s * 0.15, s * 0.5); } } };
const plate = { key: 'xt-plate', ppm: 60, draw(g, w, h) { g.fillStyle = '#c79a5c'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b4520'; g.font = `900 ${h * 0.4}px ${H}`; g.fillText('XTRAILS', w / 2, h * 0.66, w * 0.85); g.beginPath(); g.moveTo(w * 0.3, h * 0.42); g.lineTo(w * 0.5, h * 0.14); g.lineTo(w * 0.7, h * 0.42); g.fill(); } };

// --- The pieces ----------------------------------------------------------------------------------------------------------------------
function gate(f) {
  const a = 3.6, top = 5.5, half = 4.25;
  for (const s of [-1, 1]) {
    f.box(1.3, top, 0.8, s * a, 0, 0, 0xf2f3f5); f.box(1.5, 0.25, 1.6, s * a, 0, 0, 0x4a4e52); f.solid(1.35, top, 1.2, s * a, 0);
    for (const q of [0, Math.PI]) f.sign(1.26, 4, s * a, 2.1, q ? -0.41 : 0.41, leg((s > 0) !== !!q), { yaw: q, glow: 0.25 });
    truss(f, [s * (half + 0.2), 0, -0.6], [s * (half + 0.2), top, -0.6], { s: 0.3 });
  }
  f.box(2 * half, 1.4, 0.8, 0, top - 1.4, 0, 0xf2f3f5);
  for (const q of [0, Math.PI]) { f.sign(2 * half - 0.04, 1.36, 0, top - 0.7, q ? -0.41 : 0.41, beam, { yaw: q, glow: 0.35 }); f.clock(2.3, 0.55, 0, top - 1.72, q ? -0.13 : 0.13, clock, { yaw: q, glow: 2.2, bg: '#0c0c0d', fg: '#ff3a22', hours: true }); }
  f.set.updates.push((dt) => { raceTime += dt; });
  f.box(2.4, 0.62, 0.22, 0, top - 2.03, 0, 0x111214);
  f.carpet(5.2, 0.6, 0x3a3d41, { step: 1.3, at: [0, 2.2] }).carpet(5.2, 0.6, 0x3a3d41, { step: 1.3, at: [0, 8] });
}
/** The slanting boards of the lane, a metre high, on both sides */
function boards(s, side, z0, z1, x0, x1, arts) {
  const n = Math.round((z1 - z0) / 2.5);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = side * (x0 + (x1 - x0) * t), z = z0 + (z1 - z0) * t, f = s.at(x, z, -side * Math.PI / 2 + side * Math.atan2(x1 - x0, z1 - z0));
    f.box(2.46, 1.05, 0.04, 0, 0, -0.2, 0xe6e8ea, { pitch: -0.32 }); f.sign(2.44, 1.02, 0, 0.5, -0.12, arts[i % arts.length], { pitch: -0.32, glow: 0.12 }); f.rod([0, 0.95, -0.36], [0, 0, -0.75], 0.016, PAINT.ALU);
    f.solid(2.5, 1, 0.6, 0, -0.35);
  }
}
/** The arch of the grocer's: orange legs, a white top */
function softArch(f) {
  const a = 3.6, h = 4.3, C = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.3);
  for (const s of [-1, 1]) { f.put(new THREE.TubeGeometry(C([[s * a, 0], [s * a, h * 0.55], [s * a * 0.82, h * 0.93]]), 18, 0.55, 14, false), 0xf28a1c, 0, 0, 0); f.solid(1.1, h, 1.2, s * a, 0); }
  f.put(new THREE.TubeGeometry(C([[a * 0.84, h * 0.9], [a * 0.6, h], [-a * 0.6, h], [-a * 0.84, h * 0.9]]), 24, 0.57, 14, false), 0xf4f5f3, 0, 0, 0);
  for (const q of [0, Math.PI]) f.sign(4.2, 0.72, 0, h, q ? -0.585 : 0.585, LADEN, { yaw: q, glow: 0.3 });
  for (const q of [0, Math.PI]) [NETNODE_FLAG, KRAFTWERK_FLAG].forEach((art, i) => f.sign(0.72, 2.2, i ? a : -a, 1.3, q ? -0.6 : 0.6, art, { yaw: q, glow: 0.2 }));
}
/** The stage with the podium: a deck under a truss, the wall of spruce boards with old beams, steps, straw, flowers; its front to +z */
function stand(f, on) {
  const w = 10, d = 6, deck = 1, a = w / 2, b = d / 2;
  f.box(w, 0.12, d, 0, deck - 0.12, 0, 0x4b382b); for (let i = 0; i < 4; i++) f.box(w / 4 - 0.03, deck - 0.14, 0.05, -a + (i + 0.5) * w / 4, 0, b, 0x3d2e24);
  f.solid(w, deck, d, 0, 0);
  for (const s of [-1, 1]) { truss(f, [s * a, 0, -b + 0.2], [s * a, 6, -b + 0.2], { s: 0.4 }); truss(f, [s * a, 0, b - 0.2], [s * a, 6, b - 0.2], { s: 0.4 }); truss(f, [s * a, 6, -b], [s * a, 6, b], { s: 0.4 }); for (let i = 0; i < 5; i++) f.box(0.8, 0.36, 0.55, s * (a + 0.7), 5.3 - i * 0.38, b - 0.4 - i * 0.03, 0x17181a, { pitch: i * 0.06 }); f.solid(0.5, 6, 0.5, s * a, b - 0.2, { y: deck }); }
  truss(f, [-a, 6, -b + 0.2], [a, 6, -b + 0.2], { s: 0.4 }); truss(f, [-a, 6, b - 0.2], [a, 6, b - 0.2], { s: 0.4 });
  f.face([[-a - 0.4, 6.4, b + 0.4], [a + 0.4, 6.4, b + 0.4], [a + 0.4, 7.1, -b - 0.2], [-a - 0.4, 7.1, -b - 0.2]], 0x2a2d31);
  // the wall
  const z = -b + 0.7, old = 0x8d7a64;
  for (let i = 0; i < 12; i++) f.box(0.5, 2.75, 0.05, -2.75 + i * 0.5, deck, z, i % 2 ? 0xe2c592 : 0xdab983);
  for (const s of [-1, 0, 1]) f.box(0.18, 3, 0.18, s * 2.95, deck, z + (s ? 0 : -0.12), old); f.box(6.9, 0.2, 0.22, 0, deck + 2.95, z, old); for (const s of [-1, 1]) f.rod([s * 2.9, deck + 2.1, z + 0.08], [s * 2.05, deck + 2.95, z + 0.08], 0.08, old, { seg: 4 });
  for (const [x, y] of [[-2.3, 1.7], [-1.35, 2.35], [-0.65, 1.55], [0.65, 1.55], [1.35, 2.35], [2.3, 1.7]]) f.sign(0.75, 0.5, x, deck + y, z + 0.05, plate, { glow: 0.05 });
  for (const [x, h, n] of [[0, 0.8, '1'], [-1.4, 0.45, '2'], [1.4, 0.3, '3']]) { f.box(1.38, h, 1, x, deck, z + 1.1, 0xe0c08a); f.sign(0.3, 0.26, x, deck + h * 0.55, z + 1.62, { text: n, bg: '#e0c08a', fg: '#17181a' }, { glow: 0.05 }); }
  for (const s of [-1, 1]) { f.box(1.1, 0.45, 0.5, s * 2.75, deck, z + 0.6, 0xd2ab55).box(1.0, 0.42, 0.5, s * 2.8, deck + 0.45, z + 0.55, 0xc99f49).box(1, 0.4, 0.4, s * 2.8, deck, z + 1.3, 0x9a6b3c); for (let i = 0; i < 6; i++) f.ball(0.11, s * 2.8 + (i - 2.5) * 0.16, deck + 0.46, z + 1.3, [0x7a4fb0, 0xf2c21c, 0xd8416a][i % 3], { seg: 6, rings: 4 }); }
  for (let i = 0; i < 3; i++) f.box(1.4, 0.24, 0.3, a - 1.2, i * 0.27, b + 0.9 - i * 0.3, 0xb98a55);
  screen(f.at(-a - 4.2, -0.5, 0.25), runFilm, { w: 4, h: 3, y: 1.6 });
  if (!on) return;
  const prize = [10, 18];
  for (const [x, h, jacket, pose] of [[0, 0.8, 0x6b1f35, 'cheer'], [-1.4, 0.45, 0xb6e021, 'stand'], [1.4, 0.3, 0x7c1c33, 'clap']]) f.person(x, z + 1.1, 0, { pose, y: deck + h, jacket, pants: 0x15171a, keep: true, hours: prize });
  f.person(2.9, z + 2.3, -0.7, { pose: 'clap', y: deck, jacket: 0xa81e2b, pants: 0x15171a, keep: true, hours: prize }); f.person(-3.4, z + 2.8, 0.4, { pose: 'drink', y: deck, jacket: 0x2f55a4, keep: true, hours: prize });
}
function parasol(f, hex) { f.cyl(0.03, 0.03, 2.5, 0, 0, 0, PAINT.ALU, { seg: 6 }).box(0.6, 0.08, 0.6, 0, 0, 0, 0x55595d); f.put(new THREE.ConeGeometry(1.6, 0.55, 8, 1, true), hex, 0, 2.55, 0, { glow: 0.1 }); f.put(new THREE.CylinderGeometry(1.6, 1.6, 0.16, 8, 1, true), hex, 0, 2.2, 0, { glow: 0.1 }); }
function beach(f, art) { f.cyl(0.03, 0.02, 4.4, 0, 0, 0, 0x2b2e33, { seg: 6 }).box(0.5, 0.05, 0.5, 0, 0, 0, 0x2b2e33); f.sign(0.85, 3.4, 0.45, 2.6, 0, art, { both: true, glow: 0.1 }); }
const flagArt = (key, text, bg, fg) => ({ key: `xt-flag-${key}`, ppm: 60, draw(g, w, h) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.PI / 2); g.fillStyle = fg; g.font = `italic 900 ${w * 0.66}px ${H}`; g.fillText(text, 0, 0, h * 0.86); g.restore(); } });
const F_SCHUEH = flagArt('schueh', 'SCHÜEH', '#17181b', '#fff'), F_LADEN = flagArt('laden', 'DORFLADEN', '#f4f5f3', ORANGE);

// The children's corner: everything blown up
const tube = (f, pts, r, hex, seg = 24) => f.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 12, false), hex, 0, 0, 0);
function castle(f) { // 6 x 6 m, blue and yellow, four towers, the front open (+z)
  const B = 0x2560b8, Y = 0xf6c51b;
  f.box(6, 0.6, 6.4, 0, 0, 0, B).box(5, 0.05, 5, 0, 0.6, 0, Y).box(5, 0.35, 1.5, 0, 0, 3.7, Y);
  for (const x of [-1, 1]) { for (const z of [-1, 1]) { f.cyl(0.6, 0.6, 3.2, x * 2.7, 0.5, z * 2.7, Y, { seg: 16 }); f.put(new THREE.ConeGeometry(0.75, 1.2, 16), 0xd8302b, x * 2.7, 4.3, z * 2.7); } for (let i = 0; i < 3; i++) tube(f, [[x * 2.7, 0.9 + i * 0.5, -2.2], [x * 2.8, 0.9 + i * 0.5, 0], [x * 2.7, 0.9 + i * 0.5, 2.2]], 0.28, i % 2 ? Y : B, 8); }
  for (let i = 0; i < 4; i++) tube(f, [[-2.2, 0.9 + i * 0.5, -2.7], [0, 0.9 + i * 0.5, -2.8], [2.2, 0.9 + i * 0.5, -2.7]], 0.28, i % 2 ? B : Y, 8);
  f.solid(6.2, 3, 0.8, 0, -2.8); for (const x of [-1, 1]) f.solid(0.9, 3, 6, x * 2.8, 0); f.solid(6, 0.6, 6.4, 0, 0);
}
function slide(f) { // 9 m long, the way down to +z
  const O = 0xf07a22, B = 0x2560b8;
  f.put(new THREE.ExtrudeGeometry(new THREE.Shape([[-4.5, 0], [4.5, 0], [4.5, 0.4], [-1.6, 4], [-4.5, 4]].map(([x, y]) => new THREE.Vector2(-x, y))), { depth: 3.4, bevelEnabled: false }).translate(0, 0, -1.7).rotateY(Math.PI / 2), O, 0, 0, 0);
  for (const s of [-1, 1]) { tube(f, [[s * 1.8, 0.6, 4.5], [s * 1.8, 2.4, 1.4], [s * 1.8, 4.3, -1.8], [s * 1.8, 4.4, -4.4]], 0.32, B); f.cyl(0.3, 0.3, 2.2, s * 1.8, 4, -4.3, 0xf6c51b, { seg: 12 }); } tube(f, [[-1.8, 6.1, -4.3], [0, 6.7, -4.3], [1.8, 6.1, -4.3]], 0.3, 0xd8302b);
  f.solid(4.2, 4.2, 9, 0, 0);
}
function pirates(f) { // the ship, 8 m
  const W = 0x9a5a2c, R = 0xb3202c;
  f.put(new THREE.ExtrudeGeometry(new THREE.Shape([[-3.4, 0], [3.2, 0], [4.4, 2.2], [3, 1.6], [-2.4, 1.6], [-3, 2.8], [-4.2, 2.8]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 2.4, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.25, bevelSegments: 3 }).translate(0, 0, -1.2), W, 0, 0.25, 0);
  for (const s of [-1, 1]) { tube(f, [[-4, 2.9, s * 1.5], [-2.6, 2, s * 1.6], [2.8, 1.9, s * 1.6], [4.5, 2.5, s * 0.6]], 0.24, 0xf6c51b); for (let i = 0; i < 3; i++) f.ball(0.3, -1.8 + i * 1.7, 1.1, s * 1.6, 0x17181a, { seg: 10, rings: 7 }); }
  f.cyl(0.24, 0.28, 5.2, 0, 1.2, 0, W, { seg: 12 }); f.face([[-1.9, 2.8, 0.35], [1.9, 2.8, 0.35], [1.6, 5.4, 0.35], [-1.6, 5.4, 0.35]], R); f.sign(1.4, 1, 0, 6.1, 0, { key: 'xt-skull', ppm: 60, draw(g, w, h) { g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h * 0.42, h * 0.24, 0, 7); g.fill(); g.fillRect(w * 0.42, h * 0.58, w * 0.16, h * 0.18); g.fillStyle = '#17181a'; for (const k of [-1, 1]) { g.beginPath(); g.arc(w / 2 + k * h * 0.09, h * 0.42, h * 0.06, 0, 7); g.fill(); } } }, { both: true });
  f.solid(8.4, 3, 3.4, 0, 0);
}
function giraffe(f) { // 7 m
  const Y = 0xf0a81c, D = 0x8a4a16;
  for (const x of [-0.8, 0.8]) for (const z of [-0.6, 0.6]) f.cyl(0.36, 0.42, 2.2, x, 0, z, Y, { seg: 12 }); f.put(new THREE.SphereGeometry(1, 20, 14).scale(1.5, 0.95, 1), Y, 0, 2.7, 0);
  tube(f, [[0.9, 2.9, 0], [1.5, 4.4, 0], [1.7, 6.2, 0]], 0.48, Y); f.put(new THREE.SphereGeometry(0.55, 16, 12).scale(1.35, 0.85, 0.85), Y, 2.05, 6.5, 0); for (const s of [-1, 1]) { f.cyl(0.07, 0.07, 0.5, 1.75, 6.85, s * 0.22, Y, { seg: 8 }).ball(0.13, 1.75, 7.4, s * 0.22, D).ball(0.09, 2.35, 6.68, s * 0.36, 0x17181a); }
  for (let i = 0; i < 16; i++) { const t = i / 16 * 6.28 * 1.62, y = 2.3 + (i % 5) * 0.2, c = Math.cos(t) * 1.42, s = Math.sin(t) * 0.95; f.ball(0.2, c * 0.97, y, s * 0.95, D, { seg: 7, rings: 5 }); } for (let i = 0; i < 8; i++) f.ball(0.17, 1.2 + i * 0.07, 3.4 + i * 0.36, (i % 2 ? 1 : -1) * 0.42, D, { seg: 7, rings: 5 });
  f.solid(2.4, 6, 1.8, 0, 0);
}
/** The ibex of the canton's advertising: white, 6 m high, its horns red and ringed, the head to +x */
function ibex(f) {
  const W = 0xf4f5f3, R = 0xd8302b;
  for (const x of [-1.3, 1.1]) for (const z of [-0.65, 0.65]) f.cyl(0.42, 0.34, 2.3, x, 0, z, W, { seg: 12 }).cyl(0.36, 0.38, 0.35, x, 0, z, 0x3a3d41, { seg: 12 });
  f.put(new THREE.SphereGeometry(1, 24, 16).scale(2.1, 1.05, 1.1), W, 0, 2.9, 0); tube(f, [[1.4, 3.1, 0], [2, 3.9, 0], [2.3, 4.5, 0]], 0.62, W, 12); f.put(new THREE.SphereGeometry(0.62, 18, 12).scale(1.4, 0.85, 0.85).rotateZ(-0.35), W, 2.75, 4.6, 0); f.put(new THREE.ConeGeometry(0.2, 0.7, 10).rotateZ(Math.PI), W, 2.9, 3.8, 0);
  for (const s of [-1, 1]) { const pts = [[2.4, 5, s * 0.3], [2.1, 5.9, s * 0.45], [1.3, 6.4, s * 0.6], [0.4, 6.1, s * 0.7]]; tube(f, pts, 0.24, R); const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); for (let i = 1; i < 8; i++) { const p = c.getPoint(i / 8.5); f.ball(0.29, p.x, p.y, p.z, R, { seg: 9, rings: 6 }); } f.ball(0.1, 3.05, 4.85, s * 0.42, 0x17181a).put(new THREE.SphereGeometry(0.3, 10, 8).scale(0.5, 0.35, 1.2), W, 2.2, 4.85, s * 0.7); f.sign(2.4, 0.6, 0, 2.95, s * 1.12, word('ibex', 'graubünzli', WHITE, '#c3202b'), { yaw: s > 0 ? 0 : Math.PI, glow: 0.1 }); }
  f.solid(4.2, 4, 2.2, 0, 0);
}

// --- The ground ------------------------------------------------------------------------------------------------------------------------
function ground(set, on) {
  const s = set.at(GATE.x, GATE.z, GATE.yaw), at = (x, z) => s.world(x, z);
  gate(s);
  const arts = withSponsors([LADEN, LOGO, SCHUEH, BLASE, LOGO, BANANE]);
  boards(s, 1, 1.2, 23.7, 3.1, 4.1, arts); boards(s, -1, 1.2, 23.7, 3.1, 4.1, arts); boards(s, 1, -16.3, -1.3, 3.6, 3.1, arts); boards(s, -1, -16.3, -1.3, 3.6, 3.1, arts);
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) beach(s.at(side * 5.3, -2.4 - i * 1.7), side > 0 ? [F_SCHUEH, NETNODE_FLAG, F_LADEN, KRAFTWERK_FLAG][i] : [KRAFTWERK_FLAG, F_LADEN, NETNODE_FLAG, F_SCHUEH][i]);
  { const [x, z] = [-247, -225.5]; softArch(set.at(x, z, Math.atan2(15, -4))); }
  // the runners' tent behind the gate: out they come, in they go; medals, water and benches before it
  tent(s.at(0, -36.5), { w: 8, l: 9, eave: 2.8, ridge: 4.4, open: ['front'], hex: 0xf4f5f3, solid: true });
  s.at(0, -32).sign(5.5, 0.8, 0, 3.4, 0.05, { text: 'GARDEROBE · START · ZIEL', bg: BLUE, fg: '#fff' }, { glow: 0.3 });
  for (const [x, hex, text] of [[9.5, 0xf39a3e, 'Medaillen'], [-9.5, 0xf39a3e, 'Bouillon & Bananen']]) { const f = s.at(x, -23, x > 0 ? -Math.PI / 2 : Math.PI / 2); pagoda(f, { s: 4, hex, wall: 0xf4f5f3 }); f.box(3, 0.9, 0.6, 0, 0, 1.4, 0xf4f5f3); f.solid(3, 1, 0.6, 0, 1.4); f.sign(2.9, 0.5, 0, 0.6, 1.72, { text, bg: '#f4f5f3', fg: ORANGE }, { glow: 0.2 }); if (on) { f.person(-0.6, 0.4, 0, { jacket: 0x2f6fc0, keep: true }); f.person(0.7, 0.5, 0.2, { jacket: 0x2f6fc0 }); } }
  // the stage in the corner by the sports hall, before it room for the crowd on the red track
  stand(s.at(STAGE.x, STAGE.z, STAGE.yaw), on);
  barriers(set, [at(2.2, 28), at(2.2, 40)], { banner: withSponsors([LOGO, LADEN]), both: true });
  // the festival: black tents beside the track, parasols and tables on the grass, the kids' corner across the lane
  for (let i = 0; i < 3; i++) { const f = s.at(15.5, -26 + i * 6.5, -Math.PI / 2); pagoda(f, { s: 5, hex: 0x1b1d20, wall: i === 1 ? 0x24272b : null, solid: i === 1, glow: 0.05 }); f.sign(4.4, 0.4, 0, 2.2, 2.53, DARK, { glow: 0.3 }); f.box(3.4, 0.9, 0.7, 0, 0, 0.9, 0x2a2d31); f.solid(3.4, 0.95, 0.7, 0, 0.9); for (let k = 0; k < 6; k++) f.box(0.12, 0.1, 0.28, -1.3 + k * 0.52, 0.9, 0.9, SHIRTS[k]); if (on) f.person(0, 0, 0, { jacket: 0x17181b, keep: true }); }
  for (let i = 0; i < 9; i++) { const x = 9.2 + (i % 2) * 3.6, z = -13.5 + (i >> 1) * 4.6; parasol(s.at(x, z), [0xf4f5f3, 0xbcdcec, 0xf39a3e][i % 3]); if (i % 3 === 2) barTable(s.at(x + 0.9, z + 0.6), { n: on ? 3 : 0 }); else beerTable(s.at(x, z + 0.75, 0.1), { n: on ? 2 + Math.floor(set.rand() * 4) : 0 }); }
  craftBeerStand(s.at(15.5, 7.5, -Math.PI / 2), { on });
  castle(s.at(-24, 10, Math.PI + 0.2)); slide(s.at(-34, 6, Math.PI)); pirates(s.at(-26, -9, 0.3)); giraffe(s.at(-15.5, 14, 0.6)); ibex(s.at(-15, -3, 0.9));
  barriers(set, [at(-12, -16), at(-41, -16)], { banner: withSponsors(), both: true, gap: (k) => k === 3 || k === 4 });
  flag(s.at(-42, 14), LOGO, { pole: 7, w: 2.4, h: 1.5 });
  if (!on) return;
  // both sides of the lane, the crowd before the stage, families between the castles
  for (const side of [-1, 1]) for (let r = 0; r < 3; r++) for (let z = -15 + r; z < 22.5; z += 0.8 + r * 0.45 + set.rand() * 0.4) {
    if (Math.abs(z) < 1.4 || (z < -1 && z > -9.5 && r < 2)) continue;
    const t = (z - 1.2) / 22.5, x = (z > 0 ? 3.1 + t : 3.6) + 1.35 + r * 0.75 + set.rand() * 0.2, q = set.rand();
    s.person(side * x, z, -side * Math.PI / 2 + (set.rand() - 0.5) * 0.7, { pose: q < 0.45 ? 'clap' : q < 0.65 ? 'cheer' : q < 0.8 ? 'wave' : 'stand', jump: q > 0.45 && q < 0.65 ? 0.08 : 0, beat: 6 + set.rand() * 2, keep: r === 0 && set.rand() < 0.5 });
  }
  const c = s.at(STAGE.x, STAGE.z, STAGE.yaw);
  standing(c.at(0, 9.5), 72, 13, 9, { poses: ['stand', 'clap', 'cheer', 'wave'], jump: 0.05, beat: 5, yaw: Math.PI });
  standing(s.at(-20, -1), 26, 20, 26, { poses: ['stand', 'wave', 'drink'], turn: 3, clear: (x, z) => { const [X, Z] = [x - 20, z - 1]; return [[-24, 10, 4.8], [-34, 6, 5.4], [-26, -9, 5.2], [-15.5, 14, 2.4], [-15, -3, 3.2]].some(([a, b, r]) => Math.hypot(X - a, Z - b) < r); } });
  // the children: jumping in the castle, round the giraffe and the ibex, in line at the slide
  const child = (f, x, z, yaw, o) => f.person(x, z, yaw, { scale: 0.6 + set.rand() * 0.16, jacket: SHIRTS[Math.floor(set.rand() * 10)], hours: [8, 19], ...o });
  { const f = s.at(-24, 10, Math.PI + 0.2); for (let i = 0; i < 7; i++) child(f, (i % 3 - 1) * 1.4, -1.6 + Math.floor(i / 3) * 1.5, set.rand() * 6, { pose: 'cheer', y: 0.65, jump: 0.35, beat: 5 + set.rand() * 2 }); }
  { const f = s.at(-34, 6, Math.PI); for (let i = 0; i < 5; i++) child(f, 2.9, -4.4 + i * 0.8, Math.PI, { pose: i % 2 ? 'wave' : 'stand' }); child(f, 0.5, -3, 0, { pose: 'cheer', y: 4.02 }); }
  for (let i = 0; i < 5; i++) child(s, -15.5 + Math.cos(i * 1.2) * 2.6, 14 + Math.sin(i * 1.2) * 2.6, -Math.PI / 2 - i * 1.2, { pose: ['cheer', 'wave', 'clap'][i % 3] });
  for (let i = 0; i < 4; i++) child(s, -15 + Math.cos(i * 1.5) * 3.3, -3 + Math.sin(i * 1.5) * 3.3, -Math.PI / 2 - i * 1.5, { pose: ['wave', 'cheer'][i % 2] });
  // those who have it behind them: flat out on the grass is not among the poses, so they stand, drink and are proud
  for (let i = 0; i < 14; i++) s.person((i % 2 ? 1 : -1) * (5 + set.rand() * 2.6), -19 - set.rand() * 9, set.rand() * 6.28, { pose: i % 4 === 0 ? 'cheer' : 'drink', jacket: SHIRTS[i % SHIRTS.length], pants: 0x15171a, hours: [9.5, 18] });
  for (const [x, z, yaw] of [[3.2, 26, 2.6], [-6, 29, 1.2]]) s.person(x, z, yaw, { pose: 'stand', jacket: 0xe7ee2b, keep: true });
}
const STAGE = { x: 15, z: 46, yaw: Math.PI + 0.12 };

/** Before Clavadel on the Alte Sertigerstrasse, level with it: the one aid station of the course */
export const AID = { x: -1401.5, z: 3043, yaw: 0.82 + Math.PI };
function aid(set, on) {
  const s = set.at(AID.x, AID.z, AID.yaw);
  tent(s, { w: 3, l: 6, eave: 2.2, ridge: 3.1, hex: 0xf39a3e, wall: 0xf4f5f3, open: ['left', 'right'], solid: false });
  s.sign(5.6, 0.5, 1.6, 2.35, 0, word('aid', 'DORFLADEN · Verpflegung Clavadel', WHITE, ORANGE), { yaw: Math.PI / 2, glow: 0.2 });
  for (const z of [-1.5, 1.5]) { s.box(0.75, 0.05, 2.6, 0.9, 0.78, z, 0xf4f5f3).box(0.72, 0.78, 2.5, 0.9, 0, z, 0xe9ebea); s.solid(0.8, 0.9, 2.6, 0.9, z); for (let i = 0; i < 14; i++) s.cyl(0.036, 0.028, 0.1, 0.72 + (i % 3) * 0.16, 0.83, z - 1.1 + (i / 14) * 2.2, i % 2 ? 0xf4f5f3 : 0xf39a3e, { seg: 8 }); }
  for (let i = 0; i < 6; i++) tube(s, [[0.65, 0.88, -2.5 + i * 0.12], [0.8, 0.94, -2.5 + i * 0.12], [0.95, 0.88, -2.5 + i * 0.12]], 0.022, 0xf6d32b, 6);
  [NETNODE_BOARD, KRAFTWERK_BOARD].forEach((art, i) => s.sign(2.2, 0.72, 1.29, 0.4, i ? -1.5 : 1.5, art, { yaw: Math.PI / 2, glow: 0.1 }));
  for (const z of [-3.7, 3.7]) s.at(1.4, z).cyl(0.26, 0.24, 0.85, 0, -0.05, 0, 0x1b1d20, { seg: 12 }); beach(s.at(1.8, 4.6), F_LADEN); beach(s.at(1.8, -4.6), F_SCHUEH);
  s.box(3.1, 0.8, 6.1, 0, -0.76, 0, 0x8a7a62); // (a level floor over what is left of the slope)
  for (const z of [-3, 3]) s.solid(3, 2.3, 0.25, 0, z);
  if (on) { for (const [z, pose] of [[-1.6, 'wave'], [0.1, 'clap'], [1.7, 'stand']]) s.person(0, z, Math.PI / 2, { pose, jacket: 0x2f6fc0, keep: true, hours: [7.5, 19] }); for (let i = 0; i < 3; i++) s.person(2, -2.4 + i * 1.9, -Math.PI / 2, { pose: 'drink', jacket: SHIRTS[(i * 3) % 10], pants: 0x15171a, hours: [8, 18.5] }); }
}

export const xtrails = {
  id: 'xtrails',
  places: [{ x: GATE.x, z: GATE.z }, { x: AID.x, z: AID.z }],
  build({ phase, winter = false }) {
    const set = new EventSet('Davos X-Trails', { winter, seed: 11, atlas: 2048 }), on = phase === 'on';
    set.hours = [7, 20]; set.murmur = 'festival-crowd';
    ground(set, on); aid(set, on);
    if (on) runners(set);
    return set.part();
  },
  // (the buses drove on to their timetable, as the police notice of 2023 says)
  closures: (phase) => (phase === 'on' ? [{ street: 'Talstrasse', from: [-427, 128], to: [-310, -43], buses: true }] : []),
  clear: () => []
};
