import * as THREE from 'three/webgpu';
import * as D from './bedraweg-data.js';
import { houseGroup } from './house-group.js';
import { Builder } from './building-kit.js';
import { SIMPLE_SKINS } from './landmark-buildings.js';
import { groundHeight } from './terrain.js';

export { HOUSES, BURIED } from './bedraweg-data.js';
/** The camera spots for a look at the houses */
export { VIEWS } from './bedraweg-data.js';

// The small buildings along the Bündastrasse, the Bedraweg, the Stillistrasse and the Dischmastrasse in the east of Davos
// Dorf rebuilt by hand (js/bedraweg-data.js): Sunne Egg and Viglino on the Dischmastrasse, the row houses at Bündastrasse
// 3a–3f, the chalets and houses of flats along the Bündastrasse, the playgroup Chinderchrattä, the Bünda ski lift's station
// and its hut, the stables by the Museumstrasse, the garages by the Seehornstrasse, the new Haus 1B on the Flüelastrasse and
// the old houses and stables of the Stilli, standing in for their swissBUILDINGS3D volumes, which the streamed tiles drew as
// the town's generic houses or as blank boxes (or, where the survey has only a footprint or nothing, as nothing): each
// building's surveyed volumes and its pitched roofs as the survey has them (dark, brown or grey slabs, a soffit and a fascia
// board along their edges), the walls the survey leaves open where a higher roof stands over a lower one, its render's
// colour, dark logs or larch on the chalets' upper storeys and gables, dark boards over the stables' rendered feet, windows
// drawn by the walls' material from their uv (metres along the wall from its middle, the house's storeys up a nominal grid)
// with the shutters of their house or the dark frames of today, a single row of them on the stables and garages, balconies
// storey by storey where the wall stands high enough over the slope (their parapets one panel of upright boards, bars or
// glass drawn by the walls' material, no rods), eaves slabs round the flat roofs, doors, garage and hay doors, chimneys. One
// merged mesh per material for all of them: the walls (their colours as vertex colours), the dark, the brown and the slate
// roofs, the trim (vertex colours), the glass, the lettering's decal (the ski school's banner and poster, the lift's sign;
// not on the phone). The town has many such modules and the phone must cope: the quarter keeps
// under 18,000 triangles, the bays of a wall whose windows start and end on the same storeys drawn as one piece, the plinth
// one quad where the ground runs straight, the trim's boxes only with the faces that are seen; on the phone every material
// is one of SIMPLE_SKINS'.

// The lettering (desktop only): the ski school's printed banner along the fence before the Bünda lift's station (white
// mountains on blue under the school's name, simplified, no logo traced), the station's BÜNDA sign and the poster on the
// ski school's hut
const QUARTER = houseGroup(D, {
  name: 'Bedraweg',
  atlas: {
    cells: D.ATLAS, size: D.ATLAS_SIZE,
    paint: ({ g, cell }) => {
      cell('banner', (w, h) => {
        g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, w, h);
        // the mountains along its foot: two ranges of blue, snow on the nearer one's peaks
        g.fillStyle = '#7fa6d6';
        g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 32) g.lineTo(x, h * (0.58 + 0.16 * Math.sin(x * 0.019) + 0.08 * Math.sin(x * 0.053)));
        g.lineTo(w, h); g.closePath(); g.fill();
        g.fillStyle = '#1f4e9c';
        g.beginPath(); g.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) g.lineTo(x, h * (0.8 + 0.1 * Math.sin(x * 0.031 + 1.3) + 0.05 * Math.sin(x * 0.09)));
        g.lineTo(w, h); g.closePath(); g.fill();
        // the school's name twice along it, a small blue triangle before each
        for (const cx of [w * 0.25, w * 0.75]) {
          g.fillStyle = '#1f4e9c';
          g.beginPath(); g.moveTo(cx - 150, h * 0.52); g.lineTo(cx - 128, h * 0.14); g.lineTo(cx - 106, h * 0.52); g.closePath(); g.fill();
          g.textAlign = 'left'; g.textBaseline = 'middle';
          g.font = `800 ${Math.round(h * 0.26)}px sans-serif`; g.fillText('DAVOS', cx - 96, h * 0.22);
          g.font = `600 ${Math.round(h * 0.2)}px sans-serif`; g.fillText('SKISCHOOL', cx - 96, h * 0.45);
        }
      });
      cell('buenda', (w, h) => {
        g.fillStyle = '#2a2826'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#eceae4'; g.fillRect(8, 8, w - 16, h - 16);
        g.fillStyle = '#2a2826'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.44)}px sans-serif`; g.fillText('BÜNDA', w / 2, h / 2 + 2);
      });
      cell('poster', (w, h) => {
        g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#2b5fae'; g.fillRect(0, 0, w, h * 0.16);
        g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.08)}px sans-serif`; g.fillText('SKI SCHOOL', w / 2, h * 0.08);
        // the lessons' pictures in a grid: little skiers as a few strokes
        g.strokeStyle = '#33373c'; g.lineWidth = 2;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
          const x = 16 + c * 52, y = h * 0.24 + r * h * 0.24;
          g.fillStyle = ['#e8c34a', '#e46b4a', '#64a35a'][r]; g.fillRect(x, y, 40, h * 0.18);
          g.beginPath(); g.moveTo(x + 8, y + h * 0.15); g.lineTo(x + 32, y + h * 0.12); g.moveTo(x + 20, y + h * 0.13); g.lineTo(x + 22, y + h * 0.04); g.stroke();
        }
      });
    }
  }
});
export const { doorSill, outlineColliders } = QUARTER;

// --- The Bünda ski lift's valley end: what the house engine does not draw -------------------------------------------------
// The station's open bay (D.BUENDA_BAY): the lintel over it on the gable up to the roof, its ceiling, the two leaves of
// timber shutters; the rough rail fences before the station and the hut (D.FENCES), the clock on its pole by the hut
// (D.SKI_CLOCK). One mesh of vertex colours (SIMPLE_SKINS.plain, on the phone too), a few hundred triangles; it stands
// whether the houses are streamed or not. No colliders: the fences stand low on the nursery slope, the bay is open.
const PROP = {
  render: D.COLOURS.white, ceiling: [0.2, 0.2, 0.2], leaf: [0.16, 0.085, 0.045], ledge: [0.1, 0.055, 0.03],
  board: [0.2, 0.17, 0.135], post: [0.15, 0.125, 0.1], orange: [0.75, 0.2, 0.03], white: [0.75, 0.75, 0.72], dial: [0.8, 0.8, 0.77], ink: [0.03, 0.03, 0.03]
};
const STATION = D.HOUSES.find((h) => h.id === 'w127034496');
/** The props' geometry in a Builder's 'props' bucket (exported for the tests) */
export function buendaProps(B = new Builder({ name: 'Bünda lift' })) {
  const Y = D.BUENDA_BAY, F = D.wallFrame(Y.wall[0], Y.wall[1]);
  const P = (s, y, o = 0) => { const [x, z] = D.onWall(F, s, o); return [x, y, z]; };
  // the lintel: the gable's render from the bay's top up to the roof, in strips under the roof's two slopes
  const roofAt = (s) => D.partTop(STATION, STATION.parts[0], ...D.onWall(F, s, -0.05));
  const n = Math.ceil((Y.s1 - Y.s0) / 0.25);
  for (let k = 0; k < n; k++) {
    const s0 = Y.s0 + ((Y.s1 - Y.s0) * k) / n, s1 = Y.s0 + ((Y.s1 - Y.s0) * (k + 1)) / n;
    B.quad('props', P(s0, Y.top), P(s1, Y.top), P(s1, roofAt(s1)), P(s0, roofAt(s0)), undefined, { colour: PROP.render });
  }
  // the ceiling over the bay (facing down), from the gable to its back
  B.box('props', F, Y.s0, Y.s1, -Y.depth, 0, Y.top, Y.top + 0.05, PROP.ceiling);
  // the shutters: a leaf folded open flat on the gable north of the bay, the other folded back inside along its south wall
  const g = Math.max(groundHeight(...D.onWall(F, (Y.s0 + Y.s1) / 2, 0.5)), STATION.floor - 0.1), top = g + Y.leafHeight;
  const leaf = (G, s0, s1, o0, o1) => {
    B.box('props', G, s0, s1, o0, o1, g + 0.05, top, PROP.leaf);
    for (const f of [0.2, 0.55, 0.88]) B.box('props', G, s0 + 0.04, s1 - 0.04, o1, o1 + 0.03, g + (top - g) * f - 0.06, g + (top - g) * f + 0.06, PROP.ledge);
  };
  leaf(F, Y.leaves.open[0], Y.leaves.open[1], 0.02, 0.07);
  const S = D.wallFrame(D.onWall(F, Y.s0, 0), D.onWall(F, Y.s0, -Y.depth)); // (the bay's south wall, facing into it)
  leaf(S, Y.leaves.inside[0], Y.leaves.inside[1], 0.02, 0.07);
  // the fences: a post every ~2.2 m, three weathered boards between each two at the ground's mean height
  for (const line of D.FENCES) for (let i = 0; i + 1 < line.length; i++) {
    const G = D.wallFrame(line[i], line[i + 1]), m = Math.max(1, Math.round(G.len / 2.2));
    for (let k = 0; k <= m; k++) {
      if (k === 0 && i > 0) continue;
      const s = (G.len * k) / m, y = groundHeight(...D.onWall(G, s, 0));
      B.box('props', G, s - 0.06, s + 0.06, -0.06, 0.06, y - 0.2, y + 1.1, PROP.post);
    }
    for (let k = 0; k < m; k++) {
      const s0 = (G.len * k) / m, s1 = (G.len * (k + 1)) / m;
      const y = (groundHeight(...D.onWall(G, s0, 0)) + groundHeight(...D.onWall(G, s1, 0))) / 2;
      for (const h of [0.35, 0.65, 0.95]) B.box('props', G, s0 - 0.1, s1 + 0.1, 0.06, 0.1, y + h - 0.08, y + h + 0.08, PROP.board);
    }
  }
  // the clock: its pole in orange and white bands, the dial both ways (white, a dark rim, the hands at ten past ten)
  const [cx, cz, ch] = D.SKI_CLOCK, cg = groundHeight(cx, cz), C = D.wallFrame([cx, cz], [cx + 0.921, cz + 0.389]);
  for (let y = 0, k = 0; y < ch - 0.25; y += 0.5, k++) {
    B.box('props', C, -0.04, 0.04, -0.04, 0.04, cg + (k ? y : -0.3), cg + Math.min(y + 0.5, ch - 0.25), k % 2 ? PROP.white : PROP.orange);
  }
  const r = 0.24, seg = 14;
  for (const side of [1, -1]) {
    const at = (u, v, o) => { const [x, z] = D.onWall(C, side * u, side * o); return [x, cg + ch + v, z]; };
    const Q = (a, rr) => at(Math.cos(a) * rr, Math.sin(a) * rr, 0.05);
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      B.tri('props', Q(0, 0), Q(a0, r), Q(a1, r), undefined, { colour: PROP.dial });
      B.quad('props', Q(a0, r), Q(a0, r + 0.04), Q(a1, r + 0.04), Q(a1, r), undefined, { colour: PROP.ink });
    }
    // (the hands at ten past ten)
    const hand = (a, len, w) => {
      const e = [Math.cos(a), Math.sin(a)], q = [-e[1] * w, e[0] * w];
      B.quad('props', at(q[0], q[1], 0.06), at(-q[0], -q[1], 0.06), at(e[0] * len - q[0], e[1] * len - q[1], 0.06), at(e[0] * len + q[0], e[1] * len + q[1], 0.06), undefined, { colour: PROP.ink });
    };
    hand(Math.PI / 2 - (10 / 12 + 10 / 720) * Math.PI * 2, 0.13, 0.018);
    hand(Math.PI / 2 - (10 / 60) * Math.PI * 2, 0.2, 0.012);
  }
  return B;
}
function buildBuendaProps(scene) {
  const B = buendaProps();
  const material = SIMPLE_SKINS.plain([1, 1, 1], 0.85, 0, { vertexColors: true });
  const group = new THREE.Group();
  group.name = 'Bünda lift station props';
  group.userData.terrain = 'absolute';
  group.add(...B.meshes({ props: material }));
  scene.add(group);
  return group;
}

/**
 * Builds the houses into `scene`. Returns { group, colliders }: the houses' walls stand on their surveyed outlines
 * (js/landmarks.js), so they need no collider of their own (the balconies hang over the ground, the doors' steps stand
 * within 0.4 m of the walls); the house OpenStreetMap does not have returns its outline's walls. The Bünda lift's props
 * stand beside them (group.userData.props: their own group in the scene).
 */
export function buildBedraweg(scene, options) {
  const out = QUARTER.build(scene, options);
  const props = buildBuendaProps(scene);
  if (out.group) out.group.userData.props = props;
  return out;
}
