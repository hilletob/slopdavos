import * as THREE from 'three/webgpu';
import { float, fract, hash, mix, smoothstep, uv, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { excludeBuildings } from './swissbuildings3d.js';
import { QUALITY } from './quality.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { Builder, atlasCanvas, canvasTexture, decalMaterial, fade, flatRoof, worldNoise } from './building-kit.js';
import { FACING, KUENZLI, VIEWS, coveredAt, namedWall, onWall, outwardRing, pointInRing, topOf, wallsOf, windows } from './kuenzli-data.js';

export { KUENZLI, VIEWS };

// The timber works of Künzli Davos at Dischmastrasse 63–65 rebuilt by hand after the user's photographs
// (js/kuenzli-data.js), standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as white blocks
// of flats: the open timber store on the street (its roof falling towards the street, racks of timber behind posts
// under a band of slats), the white panelled works with green windows, the office in weathered slats with its two rows
// of windows and the firm's banner, the tower with the firm's name, the silo, the big hall towards the meadow (weathered
// slats, bands of windows, its ground floor open between concrete piers, its roof's green edge, a strip of glass where
// its north part stands over the rest). Seven meshes: the slats, the panels, the concrete, the roofs, the trim (vertex
// colours), the glass and the lettering (one canvas atlas). The player's walls are OpenStreetMap's (js/buildings.js).

excludeBuildings(KUENZLI.exclude);

const D = KUENZLI;
// --- Materials (linear colours) ----------------------------------------------------------------------------------------
const SLATS = [0.15, 0.105, 0.068], PANEL = [0.6, 0.61, 0.6], CONCRETE = [0.56, 0.56, 0.54], ROOF = [0.16, 0.16, 0.16];
const C = {
  green: [0.02, 0.12, 0.09], white: [0.7, 0.7, 0.68], dark: [0.05, 0.05, 0.05],
  greenEdge: [0.03, 0.14, 0.12], darkEdge: [0.1, 0.1, 0.1], brownEdge: [0.16, 0.1, 0.06],
  recess: [0.035, 0.03, 0.026], soffit: [0.14, 0.09, 0.05], post: [0.14, 0.14, 0.15], pier: [0.42, 0.42, 0.4],
  opening: [0.03, 0.032, 0.035], timber: [0.42, 0.28, 0.14], timberDark: [0.3, 0.19, 0.09], plinth: [0.36, 0.36, 0.34]
};
function materials() {
  const M = {};
  M.roof = SIMPLE_SKINS.snowRoof(ROOF, 0.85);
  M.trim = SIMPLE_SKINS.plain([1, 1, 1], 0.8, 0.02, { vertexColors: true });
  M.glass = SIMPLE_SKINS.glow([0.035, 0.042, 0.05], 0.12, 0.5, [1.0, 0.82, 0.58], 0.3);
  M.decal = decalMaterial(atlasTexture());
  if (QUALITY.simpleMaterials) {
    M.slats = SIMPLE_SKINS.plain(SLATS, 0.9);
    M.panel = SIMPLE_SKINS.plain(PANEL, 0.8);
    M.concrete = SIMPLE_SKINS.plain(CONCRETE, 0.9);
    return M;
  }
  const U = uv().x, V = uv().y;
  // the slats: vertical, 11 cm apart (uv in metres), each a shade of its own, weathered silver-grey in patches, the gaps
  // dark; fading out with distance (no moiré)
  {
    const fine = fade(10, 40);
    const k = U.div(0.11).floor(), f = fract(U.div(0.11));
    const gap = smoothstep(0.16, 0.08, f).mul(fine).mul(0.6);
    const shade = hash(k.mul(13.7)).mul(0.3).add(0.85);
    const grey = mix(vec3(...SLATS), vec3(0.21, 0.19, 0.16), worldNoise(0.08).mul(0.7));
    M.slats = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    M.slats.colorNode = grey.mul(mix(float(1), shade, fine)).mul(float(1).sub(gap)).mul(mix(float(0.9), float(1.08), worldNoise(0.6)));
  }
  // the panels: 2.5 m wide, 0.62 m high, their joints a little darker
  {
    const fine = fade(15, 60);
    const jx = smoothstep(0.012, 0.0, fract(U.div(2.5)).sub(0.5).abs().sub(0.5).abs());
    const jy = smoothstep(0.03, 0.0, fract(V.div(0.62)).sub(0.5).abs().sub(0.5).abs());
    M.panel = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, metalness: 0 });
    M.panel.colorNode = vec3(...PANEL).mul(float(1).sub(jx.max(jy).mul(0.25).mul(fine))).mul(mix(float(0.96), float(1.03), worldNoise(0.4)));
  }
  // the concrete: its formwork's lines a metre apart, faint
  {
    const fine = fade(10, 45);
    const line = smoothstep(0.02, 0.0, fract(V).sub(0.5).abs().sub(0.5).abs()).mul(fine).mul(0.12);
    M.concrete = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    M.concrete.colorNode = vec3(...CONCRETE).mul(float(1).sub(line)).mul(mix(float(0.92), float(1.05), worldNoise(0.5)));
  }
  return M;
}

// --- The lettering: one small canvas atlas -----------------------------------------------------------------------------
const ATLAS_SIZE = [512, 512];
export const ATLAS = {
  name: [0, 0, 512, 256], banner: [0, 256, 140, 256], board: [140, 256, 120, 256], poster: [260, 256, 252, 120], sign: [260, 384, 252, 80]
};
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
function wordmark(g, x, y, size, colour) {
  g.fillStyle = colour; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = `600 ${size}px ${SANS}`; g.fillText('Künzli', x, y);
  const w = g.measureText('Künzli').width;
  // the thin coloured rule and DAVOS under it, spaced
  const cols = ['#c8a040', '#b06a3a', '#6f8a4a'];
  cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(x + (w * i) / 3, y + size * 0.12, w / 3 - 1, Math.max(1, size * 0.04)); });
  g.fillStyle = colour; g.font = `500 ${Math.round(size * 0.3)}px ${SANS}`;
  if ('letterSpacing' in g) g.letterSpacing = `${Math.round(size * 0.08)}px`;
  g.fillText('DAVOS', x + w * 0.42, y + size * 0.45);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return w;
}
function atlasTexture() {
  const { canvas, g, cell } = atlasCanvas(ATLAS_SIZE, ATLAS);
  // the tower's name: dark on its white concrete
  cell('name', (w, h) => {
    wordmark(g, w * 0.12, h * 0.5, Math.round(h * 0.4), '#2b2c2e');
    g.fillStyle = '#2b2c2e'; g.font = `500 ${Math.round(h * 0.09)}px ${SANS}`; g.textAlign = 'center';
    g.fillText('KULTUR IN HOLZ', w * 0.5, h * 0.9);
  });
  // the office's banner: the name, a picture of a timber room, a welcome
  cell('banner', (w, h) => {
    g.fillStyle = '#f2f1ee'; g.fillRect(0, 0, w, h);
    wordmark(g, w * 0.16, h * 0.15, Math.round(h * 0.1), '#2b2c2e');
    const top = h * 0.27, bot = h * 0.72;
    const grad = g.createLinearGradient(0, top, 0, bot); grad.addColorStop(0, '#d9b98a'); grad.addColorStop(1, '#8a5a2c');
    g.fillStyle = grad; g.fillRect(w * 0.08, top, w * 0.84, bot - top);
    g.fillStyle = 'rgba(255,240,215,0.55)';
    for (let i = 0; i < 6; i++) g.fillRect(w * (0.12 + i * 0.13), top, w * 0.035, bot - top);
    g.fillStyle = 'rgba(70,40,15,0.5)'; g.fillRect(w * 0.08, bot - (bot - top) * 0.22, w * 0.84, (bot - top) * 0.22);
    g.fillStyle = '#7a6a4a'; g.font = `400 ${Math.round(h * 0.055)}px ${SANS}`; g.textAlign = 'center';
    g.fillText('Herzlich', w / 2, h * 0.82); g.fillText('willkommen', w / 2, h * 0.89);
  });
  // the firm's board at the store: dark, the name, the list of its trades
  cell('board', (w, h) => {
    g.fillStyle = '#3b3f44'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f1ee'; g.fillRect(w * 0.06, h * 0.04, w * 0.88, h * 0.16);
    wordmark(g, w * 0.16, h * 0.14, Math.round(h * 0.07), '#2b2c2e');
    g.fillStyle = 'rgba(235,235,230,0.8)';
    for (let i = 0; i < 9; i++) g.fillRect(w * 0.12, h * (0.27 + i * 0.045), w * (0.45 + ((i * 37) % 30) / 100), h * 0.016);
    g.fillStyle = '#e8e6e0';
    for (let i = 0; i < 4; i++) g.fillRect(w * 0.12, h * (0.7 + i * 0.07), w * 0.5, h * 0.04);
  });
  // the poster on the store's back wall
  cell('poster', (w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, '#5d6a5e'); grad.addColorStop(0.5, '#8d9c86'); grad.addColorStop(1, '#c7cbbf');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.font = `700 ${Math.round(h * 0.2)}px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText('NACHHALTIG', w * 0.05, h * 0.45); g.fillText('BAUEN', w * 0.05, h * 0.7);
    g.fillStyle = '#2f3a30'; g.font = `700 ${Math.round(h * 0.13)}px ${SANS}`;
    g.fillText('FÜR NACHHALTIGES', w * 0.55, h * 0.4); g.fillText('BAUEN', w * 0.55, h * 0.56);
  });
  // the name on the hall: dark on a white board
  cell('sign', (w, h) => {
    g.fillStyle = '#f4f3f0'; g.fillRect(0, 0, w, h);
    wordmark(g, w * 0.22, h * 0.62, Math.round(h * 0.55), '#2b2c2e');
  });
  return canvasTexture(canvas);
}

// --- Geometry helpers --------------------------------------------------------------------------------------------------
/** A box in a wall's frame with only the faces that are seen: f front, e ends, t top, u underside, k back */
function pbox(B, F, s0, s1, o0, o1, y0, y1, colour, faces = 'fetu') {
  const P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; }, opt = { colour };
  if (faces.includes('f')) B.quad('trim', P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1), undefined, opt);
  if (faces.includes('k')) B.quad('trim', P(s1, o0, y0), P(s0, o0, y0), P(s0, o0, y1), P(s1, o0, y1), undefined, opt);
  if (faces.includes('e')) {
    B.quad('trim', P(s0, o0, y0), P(s0, o1, y0), P(s0, o1, y1), P(s0, o0, y1), undefined, opt);
    B.quad('trim', P(s1, o1, y0), P(s1, o0, y0), P(s1, o0, y1), P(s1, o1, y1), undefined, opt);
  }
  if (faces.includes('t')) B.quad('trim', P(s0, o1, y1), P(s1, o1, y1), P(s1, o0, y1), P(s0, o0, y1), undefined, opt);
  if (faces.includes('u')) B.quad('trim', P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0), undefined, opt);
}
/** A flat quad before a wall (s0–s1, y0–y1, `o` out) into `bucket`, uv in metres */
function sheet(B, bucket, F, s0, s1, o, y0, y1, colour = null) {
  const P = (s, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, y1), P(s0, y1), [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], colour ? { colour } : {});
}
/** A stretch of wall from s0 to s1, from y0 (at both ends) up to ya (at s0) and yb (at s1), into `bucket` */
function wallPiece(B, bucket, F, s0, s1, y0, ya, yb) {
  const P = (s, y) => { const [x, z] = onWall(F, s); return [x, y, z]; };
  if (ya - y0 < 0.01 && yb - y0 < 0.01) return;
  B.quad(bucket, P(s0, y0), P(s1, y0), P(s1, yb), P(s0, ya), [[s0, y0], [s1, y0], [s1, yb], [s0, ya]]);
}
const ground = (F, s) => groundHeight(...onWall(F, s, 0.8));

// --- The volumes -------------------------------------------------------------------------------------------------------
function buildVolume(B, v) {
  const y0 = v.from ?? v.base;
  for (const F of wallsOf(v)) {
    const ya = topOf(v, ...F.a), yb = topOf(v, ...onWall(F, F.len));
    const open = v.open && FACING[v.open.walls](F.n) && !coveredAt(v, ...onWall(F, F.len / 2, 0.6), y0 + 1);
    if (open && v.open.depth) storeFront(B, v, F, ya, yb);
    else {
      wallPiece(B, v.skin, F, 0, F.len, y0, ya, yb);
      if (open) piers(B, v, F);
    }
    // the plinth
    if (v.plinth && !v.from && !(open && v.open.depth)) {
      const g = Math.max(ground(F, 0), ground(F, F.len));
      if (!coveredAt(v, ...onWall(F, F.len / 2, 0.6), g)) pbox(B, F, 0, F.len, 0, 0.04, v.base, g + v.plinth, C.plinth, 'ft');
    }
    // the roof's edge along the top
    const e = C[v.edge], P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
    B.quad('trim', P(0, 0.12, ya - 0.55), P(F.len, 0.12, yb - 0.55), P(F.len, 0.12, yb + 0.12), P(0, 0.12, ya + 0.12), undefined, { colour: e });
    B.quad('trim', P(0, 0.12, ya + 0.12), P(F.len, 0.12, yb + 0.12), P(F.len, -0.1, yb + 0.12), P(0, -0.1, ya + 0.12), undefined, { colour: e });
    B.quad('trim', P(0, -0.02, ya - 0.55), P(F.len, -0.02, yb - 0.55), P(F.len, 0.12, yb - 0.55), P(0, 0.12, ya - 0.55), undefined, { colour: e });
    // the dark band between the office's rows, the strip of glass over the lower roof
    if (v.band && v.rows.some((r) => FACING[r.walls](F.n)) && F.len > 3 && !coveredAt(v, ...onWall(F, F.len / 2, 0.6), v.band.y0)) {
      const stretches = closedOf(v, F);
      let s = 0.6;
      for (const [a, b] of [...stretches, [F.len - 0.6, Infinity]]) {
        if (a - s > 1) sheet(B, 'glass', F, s, a, 0.03, v.band.y0, v.band.y1);
        s = b;
      }
    }
    if (v.clerestory) {
      const [x, z] = onWall(F, F.len / 2, 0.6);
      if (D.volumes.some((q) => q !== v && pointInRing(q.ring, x, z) && topOf(q, x, z) < v.clerestory.y0)) {
        sheet(B, 'glass', F, 0.4, F.len - 0.4, 0.03, v.clerestory.y0, v.clerestory.y1);
        for (let s = 0.4; s <= F.len - 0.4 + 1e-6; s += Math.max(1, (F.len - 0.8) / Math.round((F.len - 0.8) / 2.4)))
          pbox(B, F, s - 0.06, s + 0.06, 0, 0.1, v.clerestory.y0, v.clerestory.y1, C.dark, 'fe');
      }
    }
  }
  flatRoof(B, outwardRing(v.ring), (q) => topOf(v, q[0], q[1]) + 0.02);
}
// the stretches of a wall kept closed (the office's banner)
function closedOf(v, F) {
  if (!v.banner) return [];
  const G = namedWall(v, v.banner.wall);
  return Math.hypot(G.a[0] - F.a[0], G.a[1] - F.a[1]) < 0.05 ? [[v.banner.s0 - 0.4, v.banner.s1 + 0.4]] : [];
}

// The store's open side: the slats over the opening, the dark back wall behind it, the soffit, the posts, the racks of
// timber
function storeFront(B, v, F, ya, yb) {
  const O = v.open, d = O.depth, P = (s, o, y) => { const [x, z] = onWall(F, s, o); return [x, y, z]; };
  wallPiece(B, v.skin, F, 0, F.len, O.y1, ya, yb);
  sheet(B, 'trim', F, 0, F.len, -d, v.base, O.y1, C.recess);
  B.quad('trim', P(0, -d, O.y1), P(F.len, -d, O.y1), P(F.len, 0, O.y1), P(0, 0, O.y1), undefined, { colour: C.soffit });
  // (its ends closed, so that one does not look into the building)
  B.quad('trim', P(0, -d, v.base), P(0, 0, v.base), P(0, 0, O.y1), P(0, -d, O.y1), undefined, { colour: C.recess });
  B.quad('trim', P(F.len, 0, v.base), P(F.len, -d, v.base), P(F.len, -d, O.y1), P(F.len, 0, O.y1), undefined, { colour: C.recess });
  const n = Math.max(1, Math.round(F.len / O.post)), step = F.len / n;
  for (let i = 0; i <= n; i++) {
    const s = Math.min(Math.max(i * step, 0.2), F.len - 0.2);
    pbox(B, F, s - 0.15, s + 0.15, -0.3, 0, v.base, O.y1, C.post, 'fek');
  }
  // the racks: shelves of boards between the posts, against the back wall
  for (let i = 0; i < n; i++) {
    const s0 = i * step + 0.6, s1 = (i + 1) * step - 0.6, g = ground(F, (s0 + s1) / 2);
    if (s1 - s0 < 1.5) continue;
    for (let k = 0; k < 4; k++) {
      const y = g + 0.3 + k * 0.95, h = 0.25 + ((i * 7 + k * 3) % 5) * 0.06;
      pbox(B, F, s0, s1, -d + 0.1, -d + 1.1, y, y + h, (i + k) % 2 ? C.timber : C.timberDark, 'ftu');
      pbox(B, F, s0 + 0.1, s0 + 0.18, -d + 0.1, -d + 1.15, g, g + 3.9, C.post, 'fe');
    }
  }
}

// The hall's open ground floor: dark openings between concrete piers under a lintel
function piers(B, v, F) {
  const O = v.open, n = Math.max(1, Math.round(F.len / O.piers)), step = F.len / n;
  for (let i = 0; i < n; i++) {
    const s0 = i * step, s1 = s0 + step, g = ground(F, (s0 + s1) / 2), lo = Math.max(v.base, g - 0.3);
    if (g + O.y1 > topOf(v, ...onWall(F, (s0 + s1) / 2, -0.3)) - 3) continue;
    sheet(B, 'trim', F, s0 + 0.35, s1 - 0.35, 0.03, lo, g + O.y1, C.opening);
    pbox(B, F, s0 - 0.35, s0 + 0.35, 0, 0.35, lo, g + O.y1 + 0.6, C.pier, 'fet');
    pbox(B, F, s0 + 0.35, s1 - 0.35, 0, 0.3, g + O.y1, g + O.y1 + 0.6, C.pier, 'fu');
  }
  const gl = ground(F, F.len);
  pbox(B, F, F.len - 0.35, F.len + 0.0, 0, 0.35, Math.max(v.base, gl - 0.3), gl + O.y1 + 0.6, C.pier, 'fet');
}

// A window: the glass a little before the wall, its frame round it, mullions in a band
function windowAt(B, W) {
  const { F, s, w, y0, y1 } = W, f = C[W.frame], s0 = s - w / 2, s1 = s + w / 2;
  sheet(B, 'glass', F, s0, s1, 0.04, y0, y1);
  pbox(B, F, s0 - 0.07, s0 + 0.02, 0, 0.1, y0, y1, f, 'fe');
  pbox(B, F, s1 - 0.02, s1 + 0.07, 0, 0.1, y0, y1, f, 'fe');
  pbox(B, F, s0 - 0.07, s1 + 0.07, 0, 0.1, y1 - 0.02, y1 + 0.07, f, 'ftu');
  pbox(B, F, s0 - 0.1, s1 + 0.1, 0, 0.16, y0 - 0.06, y0 + 0.02, W.frame === 'white' ? C.white : C.plinth, 'ft');
  const k = Math.round(w / 1.4);
  for (let i = 1; i < k; i++) { const m = s0 + (w * i) / k; pbox(B, F, m - 0.04, m + 0.04, 0, 0.09, y0, y1, f, 'fe'); }
  if (!W.band) pbox(B, F, s0, s1, 0, 0.08, y0 + (y1 - y0) * 0.62, y0 + (y1 - y0) * 0.62 + 0.06, f, 'ft');
}

// The silo: a white drum with a domed top
function silo(B) {
  const S = D.silo, n = 20, P = (a, r, y) => [S.c[0] + Math.cos(a) * r, y, S.c[1] + Math.sin(a) * r];
  const top = S.y1 - S.dome;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, u0 = a0 * S.r, u1 = a1 * S.r;
    B.quad('concrete', P(a1, S.r, S.y0), P(a0, S.r, S.y0), P(a0, S.r, top), P(a1, S.r, top), [[u1, S.y0], [u0, S.y0], [u0, top], [u1, top]]);
    let r0 = S.r, h0 = top;
    for (let k = 1; k <= 3; k++) {
      const t = (k / 3) * (Math.PI / 2), r1 = S.r * Math.cos(t), h1 = top + S.dome * Math.sin(t);
      if (k < 3) B.quad('concrete', P(a1, r0, h0), P(a0, r0, h0), P(a0, r1, h1), P(a1, r1, h1), [[u1, h0], [u0, h0], [u0, h1], [u1, h1]]);
      else B.tri('concrete', P(a1, r0, h0), P(a0, r0, h0), [S.c[0], h1, S.c[1]]);
      r0 = r1; h0 = h1;
    }
  }
}

// The lettering: the tower's name on its broad sides, the banner, the board at the store, the sign on the hall
function lettering(B) {
  const tower = D.volumes.find((v) => v.key === 'tower');
  for (const N of tower.names) {
    const F = namedWall(tower, N.wall), w = Math.min(F.len - 0.8, 7.4);
    B.decal(F, (F.len - w) / 2, (F.len + w) / 2, 0.04, tower.top - 1.0 - w / 2, tower.top - 1.0, 'name');
  }
  const office = D.volumes.find((v) => v.key === 'office'), Bn = office.banner;
  const Fb = namedWall(office, Bn.wall);
  B.decal(Fb, Bn.s0, Bn.s1, 0.06, Bn.y0, Bn.y1, 'banner');
  pbox(B, Fb, Bn.s0 - 0.05, Bn.s1 + 0.05, 0, 0.05, Bn.y0 - 0.05, Bn.y1 + 0.05, C.white, 'fetu');
  // the board on its two posts before the store's south-west corner
  const store = D.volumes.find((v) => v.key === 'store'), Bd = D.board, Fd = namedWall(store, Bd.wall);
  const g = ground(Fd, (Bd.s0 + Bd.s1) / 2);
  pbox(B, Fd, Bd.s0, Bd.s1, Bd.out, Bd.out + 0.12, g + 0.3, g + Bd.h, [0.2, 0.21, 0.22], 'fektu');
  B.decal(Fd, Bd.s0 + 0.04, Bd.s1 - 0.04, Bd.out + 0.14, g + 0.34, g + Bd.h - 0.04, 'board');
  for (const s of [Bd.s0 + 0.2, Bd.s1 - 0.2]) pbox(B, Fd, s - 0.06, s + 0.06, Bd.out + 0.02, Bd.out + 0.1, g - 0.2, g + 0.3, C.post, 'fek');
  // the poster on the store's back wall, behind the racks' west end
  const Fs = wallsOf(store).filter((F) => F.n[1] > 0.6).sort((a, b) => b.len - a.len)[0];
  const gs = ground(Fs, 10);
  B.decal(Fs, Fs.len - 21, Fs.len - 13, -store.open.depth + 0.03, gs + 4.4 - 3.6, gs + 4.4, 'poster');
  // the sign on the hall's north side, near its west end
  const hall = D.volumes.find((v) => v.key === 'hallNorth');
  const Fh = wallsOf(hall).filter((F) => F.n[1] < -0.5).sort((a, b) => b.len - a.len)[0];
  const west = onWall(Fh, 0)[0] < onWall(Fh, Fh.len)[0] ? 0 : Fh.len, sm = west ? Fh.len - 9 : 9;
  B.decal(Fh, sm - 2.75, sm + 2.75, 0.05, 11.6, 13.35, 'sign');
}

export function buildKuenzli(scene) {
  const root = new THREE.Group();
  root.name = 'Kuenzli';
  root.userData.terrain = 'absolute'; // its heights are the world's (main.js placeOnTerrain leaves it be)
  const B = new Builder({ atlas: ATLAS, atlasSize: ATLAS_SIZE, name: 'Kuenzli' }), M = materials();
  for (const v of D.volumes) buildVolume(B, v);
  for (const W of windows()) {
    const g = ground(W.F, W.s);
    if (W.y0 < g + 0.4) continue;
    windowAt(B, W);
  }
  silo(B);
  lettering(B);
  root.add(...B.meshes(M));
  scene.add(root);
  return { group: root, colliders: [] };
}
