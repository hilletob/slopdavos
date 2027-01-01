// tools/cliff-mouths.mjs — where a railway bridge runs straight into a tunnel in a cliff: OpenStreetMap puts the change a few
// metres inside the rock, and the ground there is the cliff's, far over the track (elsewhere a tunnel's mouth takes the
// ground's height: js/tunnel-profile.js). The change moves out onto the rock's face, and both ways get the track's own height.
//   node tools/cliff-mouths.mjs        on js/davos-geodata.js as it is (tools/build-davos-geodata.mjs does it by itself)
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// `out`: m from the mapped mouth out along the bridge to where swissALTI3D's rock face crosses the track; `y`: the track there,
// the bridge's surveyed deck carried on; `far`: the height at the bridge's other end, where the survey of the deck was not to be had
const MOUTHS = [
  { bridge: 'w22986000', tunnel: 'w22985999', out: 4.5, y: -504.58 }, // the Landwasserviadukt
  { bridge: 'w599665284', tunnel: 'w24456296', out: 11.5, y: -408.85 }, // above Filisur, from Wiesen: into the second of the four short tunnels
  { bridge: 'w599665285', tunnel: 'w24456292', out: 5, y: -417.85, far: -419.2 } // and out of the last
];

// A path over such a tunnel that OpenStreetMap draws across the track right before its mouth: over the rock behind it
// (`drop`: the points it replaces)
const OVER = [{ path: 'w232274527', drop: [[-9816.3, 12662.6], [-9826.8, 12683.8], [-9844.2, 12685.8]], pts: [[-9808.5, 12668], [-9811, 12680], [-9820, 12689.5], [-9838, 12692]] }];
/** Lays those paths over the mouths (once). Returns their ids */
export function overMouths(roads) {
  const done = [];
  for (const o of OVER) {
    const r = roads.find((q) => q.id === o.path), at = ([x, z]) => { for (let i = 0; r && i < r.pts.length; i += 2) if (Math.hypot(r.pts[i] - x, r.pts[i + 1] - z) < 0.5) return i; return -1; }, a = at(o.drop[0]), b = at(o.drop.at(-1));
    if (a < 0 || b < 0) continue;
    if (a < b) r.pts.splice(a, b - a + 2, ...o.pts.flat()); else r.pts.splice(b, a - b + 2, ...o.pts.slice().reverse().flat());
    done.push(r.id);
  }
  return done;
}

/** Moves the mouths in `railways` (once: a way that has its `mouthYs` is done). Returns the tunnels' ids */
export function cliffMouths(railways) {
  const done = [];
  for (const m of MOUTHS) {
    const b = railways.find((r) => r.id === m.bridge), t = railways.find((r) => r.id === m.tunnel);
    if (!b?.ys || !t || t.mouthYs) continue;
    const ends = (r) => [0, r.pts.length - 2], near = (i, j) => Math.hypot(b.pts[i] - t.pts[j], b.pts[i + 1] - t.pts[j + 1]) < 0.5;
    const i = ends(b).find((k) => ends(t).some((j) => near(k, j))), j = ends(t).find((k) => near(i, k));
    if (i === undefined || j === undefined) continue;
    const n = i ? i - 2 : 2, dx = b.pts[n] - b.pts[i], dz = b.pts[n + 1] - b.pts[i + 1], L = Math.hypot(dx, dz);
    const x = Math.round((b.pts[i] + (dx / L) * m.out) * 100) / 100, z = Math.round((b.pts[i + 1] + (dz / L) * m.out) * 100) / 100;
    if (j) t.pts.push(x, z); else t.pts.unshift(x, z); // (the old mouth stays a point of the tunnel)
    b.pts[i] = x; b.pts[i + 1] = z; b.ys[i / 2] = m.y;
    if (m.far !== undefined) b.ys[i ? 0 : b.ys.length - 1] = m.far;
    t.mouthYs = j ? [null, m.y] : [m.y, null];
    done.push(t.id);
  }
  return done;
}

if (path.resolve(process.argv[1] || '') === path.resolve(import.meta.filename)) {
  const file = path.resolve(import.meta.dirname, '../js/davos-geodata.js'), text = readFileSync(file, 'utf8'), at = text.indexOf('{'), end = text.lastIndexOf('}');
  const data = JSON.parse(text.slice(at, end + 1)), done = [...cliffMouths(data.railways), ...overMouths(data.roads)];
  if (done.length) writeFileSync(file, text.slice(0, at) + JSON.stringify(data) + text.slice(end + 1));
  console.log('moved:', done.join(', ') || 'none');
}
