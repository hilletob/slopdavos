// js/station-canopies-data.js — the platform roofs of Davos Dorf and Davos Platz: where they lie and how they are
// framed, without three.js (js/station-canopies.js builds them, tests/station-canopies.test.mjs reads this)
//
// Each roof in its own frame: u metres along the platform, w across it (`dir`: u's direction [x, z]; at). `parts`: stretches
// [u0, u1, inner edge at u0, inner edge at u1]; `outer` the edge over the track; `top` the roof's surface as [w, y]
// (world y). The outlines are swissBUILDINGS3D's, the heights swissSURFACE3D's of 2020: both of Davos Dorf's edges stand
// about 0.35 m over the valley between them, which the survey's body had falling to the track instead.
//
// The look from Mapillary's photographs of December 2013 on the platforms (501066607719099 and 136861418360182 in Davos
// Dorf; 186438056632105, 498782724584366 and 1356964781354549 in Davos Platz). Davos Dorf: anthracite steel columns with
// tapering beams either way, purlins along them, crossed ties, white boards on white rafters, a copper edge. Davos Platz
// (Rudolf Gaberel, 1949): cream concrete posts that run in a curve into their beams, a beam along near the edge, white
// boards between ribs, a thin copper edge; the roof over the island platform the same on one row of posts. The posts'
// spacing is read off the photographs (about 9 m), the island's far end was not seen.
export const DORF_ROOF = {
  id: 'dorf', dir: [0.549, -0.836], kind: 'steel', outer: 104.6, step: 9, post: 109,
  parts: [[1775.5, 1793.1, 113.5, 113.5], [1793.1, 1823.3, 109.6, 109.6], [1823.3, 1830.7, 110.6, 110.6], [1830.7, 1854.9, 109.3, 109.3], [1854.9, 1866.7, 113.4, 113.3], [1866.7, 1926.2, 108.1, 108.4]],
  top: [[104.6, 6.18], [109, 5.84], [113.5, 6.2]],
  name: 'dorf', signs: [1784, 1809, 1846, 1880, 1910], clocks: [1796, 1838, 1893], deck: 109.9
};
export const PLATZ_ROOF = {
  id: 'platz', dir: [-0.55, 0.835], kind: 'concrete', outer: -268.5, step: 9, post: -273.75,
  parts: [[641.9, 659.6, -274.6, -279.1], [659.6, 673, -279, -279], [673, 682, -285.4, -285.4], [682, 700.3, -279.3, -279.3], [700.3, 715.2, -273, -273.1], [715.2, 728.7, -272.2, -272.1], [728.7, 753.2, -273.2, -273.6], [753.2, 762.5, -279, -279.3], [762.5, 844.9, -279.3, -277.8]],
  top: [[-285.4, -13.6], [-279, -13.6], [-273.7, -13.68], [-268.5, -13.52]],
  name: 'platz', signs: [655, 691, 722, 758, 800, 832], clocks: [675, 706, 779, 818], deck: -273.7, walls: [[700.3, 715.2], [715.2, 728.7], [728.7, 753.2]]
};
// (the east edge follows the platform's: it widens over the first 30 m)
export const ISLAND_ROOF = {
  id: 'island', dir: [-0.55, 0.835], kind: 'concrete', outer: -261.2, step: 9, post: -258, clear: 0.95,
  parts: [[671, 700, -257.6, -254.7], [700, 819.6, -254.5, -254.2]],
  top: [[-261.2, -13.55], [-258.4, -13.7], [-254.2, -13.52]],
  name: 'platz', signs: [690, 726, 762, 798], clocks: [708, 744, 781],
  // the survey's body for it: drawn as a tiled roof lying low at the platform's south end, none over the rest
  exclude: [{ x: -626.8, z: 480.4, r: 1 }]
};
export const CANOPIES = [DORF_ROOF, PLATZ_ROOF, ISLAND_ROOF];
/** The light tubes: one every `every` m along the roof from `first` (its middle, from the roof's end), `off` m in from the track's edge */
export const TUBES = { first: 4.3, every: 4.5, off: 2.3, length: 1.4 };


/** The world's [x, z] of (u, w) in a roof's frame */
export function at(R, u, w) {
  const [a, b] = R.dir, d = a * a + b * b;
  return [(u * a + w * b) / d, (u * b - w * a) / d];
}
/** The roof's inner edge at u, null beyond its ends */
export function innerAt(R, u) {
  const p = R.parts.find(([u0, u1]) => u >= u0 - 1e-6 && u <= u1 + 1e-6);
  return p ? p[2] + ((p[3] - p[2]) * (u - p[0])) / (p[1] - p[0]) : null;
}
/** The height of the roof's surface across it, at w */
export function topAt(R, w) {
  const T = R.top;
  if (w <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (w <= T[i][0]) return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (w - T[i - 1][0])) / (T[i][0] - T[i - 1][0]);
  return T.at(-1)[1];
}
/** The posts: [u, w], one row, evenly over the roof's length, each under the roof and `clear` m within its inner edge */
export function posts(R, clear = R.clear ?? 0.45) {
  const u0 = R.parts[0][0], u1 = R.parts.at(-1)[1], n = Math.max(2, Math.round((u1 - u0 - 3) / R.step)), out = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + 1.5 + ((u1 - u0 - 3) * i) / n, wi = innerAt(R, u), s = Math.sign(wi - R.outer);
    out.push([u, s * (wi - R.post) < clear ? wi - s * clear : R.post]);
  }
  return out;
}
