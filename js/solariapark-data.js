// The terraced and semi-detached houses of the Solariapark at Davos Dorf (js/solariapark.js), built 2024–2025 south of
// the Dischmastrasse: two storeys each under flat roofs. Pure data and frame maths, shared by the browser module and the
// tests.
//
// Sources: OpenStreetMap's footprints (swissBUILDINGS3D does not have them yet), the building register (Solariapark 1–11:
// "REFH Haus H1 A" … "EFH Haus H7", two storeys, 2025; the garage under them, Solariapark 1.1) and the user's photograph
// IMG_5222 of December 2026 from the meadow north of them: white render, on each house's narrow front a two-storey bay
// clad in fresh larch boards, a balcony of larch slats on the upper floor beside it, tall windows, flat roofs with a white
// edge and rows of solar panels. Their south fronts are taken in the same style.
import { outwardRing, wallFrame, onWall, pointInRing } from './spital-data.js';

export { outwardRing, wallFrame, onWall, pointInRing };

export const SOLARIA = {
  houses: [
  { id: 'w1527846247', ring: [[1023.9, -710.9], [1015.9, -711.6], [1017.4, -728.5], [1025.4, -727.8]] },
  { id: 'w1480652927', ring: [[1025.4, -727.8], [1033.5, -727.1], [1032, -710.2], [1023.9, -710.9]] },
  { id: 'w1527846248', ring: [[1046.3, -708.7], [1038.9, -709.1], [1040, -726.8], [1047.4, -726.4]] },
  { id: 'w1480652928', ring: [[1047.4, -726.4], [1054.6, -725.9], [1053.5, -708.4], [1046.3, -708.7]] },
  { id: 'w1480652932', ring: [[1071.6, -724.3], [1070.4, -706.6], [1060.1, -707.3], [1061.2, -725]] },
  { id: 'w1527846249', ring: [[1083.6, -706.5], [1076.5, -706.9], [1077.7, -724.2], [1085, -723.8]] },
  { id: 'w1480652929', ring: [[1085, -723.8], [1091.9, -723.3], [1090.8, -706], [1083.6, -706.5]] },
  { id: 'w1480652933', ring: [[1108.7, -722.2], [1107.3, -704.7], [1097.6, -705.5], [1099, -722.9]] },
  { id: 'w1528038075', ring: [[1065.1, -669.7], [1055.9, -668.6], [1055.2, -674.1], [1056.3, -674.2], [1054.7, -686.2], [1062.8, -687.2]] },
  { id: 'w1480652930', ring: [[1062.8, -687.2], [1070.8, -688.3], [1072.4, -676.2], [1073.1, -676.3], [1073.8, -670.8], [1065.1, -669.7]] },
  { id: 'w1480652934', ring: [[1090.2, -679], [1091.3, -679.1], [1092, -671.8], [1079.8, -670.7], [1079.2, -677.8], [1080.3, -678], [1079.2, -689.7], [1089.1, -690.6]] },
  { id: 'w1480652931', ring: [[1105.1, -692.8], [1113.3, -693.9], [1114.8, -681.8], [1115.6, -681.9], [1116.3, -676.5], [1107.3, -675.4]] },
  // the second stage, in the shell when SWISSIMAGE passed: as the first
  { id: 'w1527846252', ring: [[1128.6, -708.8], [1130.4, -708.7], [1129.9, -701.8], [1113.1, -702.8], [1113.5, -709.7], [1115.1, -709.6], [1115.8, -721], [1129.3, -720.2]] },
  { id: 'w1527846250', ring: [[1165.1, -706.6], [1166.4, -706.5], [1166.2, -701.1], [1149.4, -701.9], [1149.7, -707.3], [1151.2, -707.3], [1152, -718.6], [1165.9, -717.7]] },
  { id: 'w1527846251', ring: [[1136.4, -708.3], [1137.5, -719.6], [1144.8, -718.9], [1143.7, -707.8], [1145.1, -707.7], [1144.6, -702.1], [1134.4, -703.1], [1134.9, -708.5]] },
  { id: 'w1528038079', ring: [[1229.6, -686.9], [1230.9, -687], [1231.6, -681.1], [1219.6, -679.8], [1218.9, -685.6], [1220.3, -685.8], [1219, -697.2], [1228.3, -698.3]] },
  { id: 'w1528038080', ring: [[1210.3, -684.3], [1211.6, -684.4], [1212.3, -678.5], [1200.3, -677.2], [1199.6, -683.1], [1201, -683.2], [1199.7, -694.7], [1209, -695.7]] },
  { id: 'w1528038081', ring: [[1190.6, -681.5], [1191.8, -681.7], [1192.6, -676], [1175.9, -673.7], [1175.1, -679.3], [1176.6, -679.6], [1175.2, -691], [1189.1, -692.8]] },
  { id: 'w1528038082', ring: [[1163.9, -677.8], [1165.2, -678], [1166, -672.3], [1149.2, -670], [1148.4, -675.7], [1150, -675.9], [1148.5, -687.3], [1162.5, -689.1]] }
  ],
  storey: 3.0, storeys: 2,
  // the larch bay on each front: its width, how far out, the balcony's depth
  bay: { w: 3.6, out: 0.4 }, balcony: 1.2,
  // the fronts: walls at least this long facing north or south (|n.z| over this)
  front: { min: 5, facing: 0.75 }
};

/** A house's frame: its floor (just over its highest ground), the walls' foot, its eaves */
export function heights(h, groundHeight) {
  const gs = h.ring.map((p) => groundHeight(p[0], p[1]));
  const floor = Math.max(...gs) + 0.15;
  return { floor, base: Math.min(...gs) - 0.5, top: floor + SOLARIA.storeys * SOLARIA.storey + 0.3 };
}

/** A house's walls, turned outward: each { F, front, shared } (shared: another house of the park behind it) */
export function walls(h) {
  const R = outwardRing(h.ring), out = [];
  for (let i = 0; i < R.length; i++) {
    const F = wallFrame(R[i], R[(i + 1) % R.length]);
    if (F.len < 0.3) continue;
    const m = onWall(F, F.len / 2, 0.3);
    const shared = SOLARIA.houses.some((o) => o !== h && pointInRing(o.ring, m[0], m[1]));
    const front = !shared && F.len >= SOLARIA.front.min && Math.abs(F.n[1]) > SOLARIA.front.facing;
    out.push({ F, front, shared });
  }
  return out;
}

/** The camera spots: the photograph's (from the meadow north of the park) and one closer */
export const VIEWS = {
  photo: [1016.8, -4.4, -596, 1054.6, -2, -688.6],
  near: [1050, -4.0, -650, 1062, -2, -680]
};
