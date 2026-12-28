import * as THREE from 'three/webgpu';
import { attribute, positionLocal, texture, uniform, uv, vec2, vec3 } from 'three/tsl';
import { groundHeight } from './terrain.js';
import { EISSTADION, stadiumFacets, stadiumVerge } from './landmark-buildings-data.js';
import { RINK, rinkWorld, rinkLocal } from './missions-data-ice.js';
import { rinkShape, rinkTexture, buildStands, rinkIceY, rinkSound, edge, jumpHints, touchLabel } from './missions-ice.js';
import { buildZamboniModel } from './missions-rink.js';
import { createToast, particles } from './missions-kit.js';
import { missionPanel } from './hud-kit.js';
import { msg } from './messages.js';
import { t } from './i18n.js';
import { Cast, OUTFITS, POSES, bakeFigure } from './mission-people.js';
import { bodies, coarse } from './character/baked.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './missions-props.js';
import { QUALITY } from './quality.js';
import { atWheel } from './cockpit-body.js';
import {
  ZAMBONI, createZamboniIce, resetZamboniIce, createMachine, stepMachine, stepConditioner, stepFilm, iceShare, bandShare,
  puddleArea, machineWorld, inTunnel, knockText
} from './missions-data-zamboni.js';
import { rinkPlaces, sponsorBoards } from './sponsor-boards.js';

// js/missions-zamboni.js
// (hud-kit)
// The runtime of js/missions-data-zamboni.js (ZAMBONI_FEATURES, merged into js/missions.js FEATURES):
//   zamboni — the Eisstadion in the second intermission: the rink (js/missions-ice.js, as the penalty shoot-out's: the
//             ice with its markings, the boards and the glass, the stands up to the roof) with the resurfacer's gate in
//             the west end boards and its tunnel, the crowd in the stands (instanced figures in HCD yellow and blue, the
//             same as in the match: they cheer the ice as it gets done, a wave goes round), the video cube over centre ice
//             with the score and the intermission's clock. The ice's state is a small texture over the markings (a
//             texel a 0.5 m cell: rough and scratched, the warm film, puddles) that a node material blends with a
//             scratch pattern. The resurfacer is js/missions-rink.js's model in the Eisstadion's lettering; the
//             player is its driver: the controllers' personDriver drives it (js/missions-data-zamboni.js stepMachine,
//             the eased steer of cm.turnInput), the personPoser seats the skinned person at its wheel, Space (the
//             touch button "Conditioner") lowers and raises the conditioner, V shows the ice from above. Its own
//             chase camera inside the hall; the steam off the warm water, the knock on the boards.
// Everything is built for the run and goes with its group and its cleanups (the textures in the node material, which
// the group's disposal does not see, explicitly).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const live = (run) => run.phase === 'ready' || run.phase === 'running';
const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const HL = RINK.halfL, HW = RINK.halfW, G = ZAMBONI.gate;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const fmtClock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// --- The ice -----------------------------------------------------------------------------------------------------------
/** The rink's outline as a flat mesh in the root's frame (x along the rink, z across: the rink's y); `v(y)` its texture v */
function iceGeometry(v) {
  const geo = new THREE.ShapeGeometry(rinkShape(HL, HW, RINK.corner), 12);
  const uva = geo.attributes.uv, pa = geo.attributes.position;
  for (let i = 0; i < pa.count; i++) uva.setXY(i, (pa.getX(i) + HL) / (2 * HL), v(pa.getY(i)));
  return geo.rotateX(Math.PI / 2); // (shape x → local x, shape y → local z = the rink's y)
}

/** Skate marks: thin arcs and strokes on black, tiled over the rough ice (its red channel) */
function scratchTexture() {
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let i = 0; i < 180; i++) {
    const x = hash(i) * S, y = hash(i + 50) * S, r = 30 + hash(i + 90) * 160, a0 = hash(i + 130) * Math.PI * 2;
    g.strokeStyle = `rgba(255,255,255,${0.25 + hash(i + 170) * 0.55})`;
    g.lineWidth = 0.6 + hash(i + 210) * 1.6;
    g.beginPath(); g.arc(x, y, r, a0, a0 + 0.25 + hash(i + 250) * 0.6); g.stroke();
  }
  // snow dust from the stops
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${hash(i + 400) * 0.5})`; g.fillRect(hash(i + 700) * S, hash(i + 1300) * S, 1.5, 1.5); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The overlay's material: the map's texels (r: rough, g: the film, b: a puddle) over the scratch pattern */
function overlayMaterial(cov, scratch) {
  const c = texture(cov, uv());
  const s = texture(scratch, uv().mul(vec2(9, 4.5))).r;
  const haze = c.r.mul(s.mul(0.35).add(0.58)), wet = c.g.mul(0.55), pud = c.b.mul(0.78);
  const sum = haze.add(wet).add(pud);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.colorNode = vec3(0.6, 0.64, 0.68).mul(s.mul(0.45).add(0.75)).mul(haze).add(vec3(0.04, 0.12, 0.22).mul(wet)).add(vec3(0.06, 0.16, 0.3).mul(pud)).div(sum.max(0.001));
  m.opacityNode = sum.min(0.92);
  return m;
}

/** The map into the texture's bytes (only the changed range) */
function paintIce(z, d) {
  const g = z.grid, data = z.covData;
  for (let j = Math.max(0, d.j0); j <= Math.min(g.rows - 1, d.j1); j++) for (let i = Math.max(0, d.i0); i <= Math.min(g.cols - 1, d.i1); i++) {
    const k = j * g.cols + i, o = k * 4;
    data[o] = g.done[k] ? 0 : 255;
    data[o + 1] = Math.round(clamp(g.film[k], 0, 1) * 255);
    data[o + 2] = g.puddle[k] ? 255 : 0;
    data[o + 3] = 255;
  }
  z.covTex.needsUpdate = true;
}

// --- The hall ----------------------------------------------------------------------------------------------------------
/** The boards (a yellow kick strip, white, the glass) round the rink, open at the gate */
function buildBoards() {
  const ring = rinkShape(HL, HW, RINK.corner).getSpacedPoints(220);
  const open = (p) => p.x < -HL + 0.05 && Math.abs(p.y - G.y) < G.halfW;
  const wall = (h0, h1, colour, opts = {}) => {
    const pos = [];
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i], b = ring[i + 1];
      if (open(a) || open(b)) continue;
      pos.push(a.x, h0, a.y, b.x, h0, b.y, b.x, h1, b.y, a.x, h0, a.y, b.x, h1, b.y, a.x, h1, a.y);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6, side: THREE.DoubleSide, emissive: colour, emissiveIntensity: 0.25, ...opts }));
  };
  return [wall(0, 0.2, 0xf2c400), wall(0.2, 1.1, 0xf4f6f8), wall(1.1, 2.9, 0xcfe6ff, { transparent: true, opacity: 0.16, depthWrite: false, emissiveIntensity: 0 })];
}

/** The gate: its two leaves swung back against the tunnel's walls, the tunnel (a box seen from within: its walls and
 *  roof dark, its end towards the ice open, as its outer faces are not drawn), a concrete slab over it, the blue lintel,
 *  the rubber floor, a strip light under its roof */
function buildGate() {
  const g = new THREE.Group();
  g.name = 'ZamboniGate';
  const D = G.depth, W = G.halfW + 0.15, H = 3.0, x0 = -HL - D / 2;
  const lit = (color, k, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, emissive: color, emissiveIntensity: k, ...o });
  const hollow = new THREE.Mesh(new THREE.BoxGeometry(D, H, 2 * W).translate(x0, H / 2 + 0.005, G.y), lit(0x2c3036, 0.5, { side: THREE.BackSide }));
  const roof = new THREE.Mesh(new THREE.BoxGeometry(D, 0.3, 2 * W + 0.6).translate(x0 - 0.2, H + 0.15, G.y), lit(0x9a9da0, 0.18));
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, 2 * W + 0.6).translate(-HL - 0.15, H + 0.1, G.y), lit(0x1d3f8f, 0.35, { roughness: 0.5 }));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(D, 2 * W).rotateX(-Math.PI / 2).translate(x0, 0.012, G.y), lit(0x202226, 0.2, { roughness: 0.95 }));
  const strip = new THREE.Mesh(new THREE.BoxGeometry(D * 0.8, 0.05, 0.25).translate(x0, H - 0.04, G.y), new THREE.MeshBasicMaterial({ color: 0xfff2d0 }));
  g.add(hollow, roof, lintel, floor, strip);
  const leafMat = lit(0xf4f6f8, 0.25, { roughness: 0.6 });
  for (const sy of [1, -1]) g.add(new THREE.Mesh(new THREE.BoxGeometry(G.halfW * 1.9, 1.1, 0.08).translate(-HL - G.halfW * 0.95 - 0.05, 0.55, G.y + sy * (G.halfW - 0.06)), leafMat));
  return g;
}

/** The hall's inside above the stands: the stands' flat roof (the outline less the pitched roof's verge) at the eaves,
 *  the glazed gables under the verge, the pitched roof's facets from below (the landmark's roof is drawn from outside
 *  only), dark; the floodlights' bars over the ice in the rink's frame (added to the root) */
export function buildCeiling(floor) {
  const S = EISSTADION, T = S.thickness + 0.05, mat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.9, emissive: 0x1b1e24, emissiveIntensity: 0.5, side: THREE.DoubleSide });
  const verge = stadiumVerge();
  const shape = new THREE.Shape(S.outline.map((p) => new THREE.Vector2(p.x, -p.z)));
  shape.holes.push(new THREE.Path(verge.map((p) => new THREE.Vector2(p.x, -p.z))));
  const flat = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, floor + S.eaves - 0.3, 0); // (shape y = −z)
  const pos = [];
  const v = (p, h) => pos.push(p.x, floor + h, p.z);
  for (let i = 0; i < verge.length; i++) {
    const a = verge[i], b = verge[(i + 1) % verge.length];
    if (a.h - S.eaves > 0.01 || b.h - S.eaves > 0.01) { v(a, S.eaves - 0.3); v(b, S.eaves - 0.3); v(b, b.h - T); v(a, S.eaves - 0.3); v(b, b.h - T); v(a, a.h - T); }
  }
  for (const [a, b, c] of stadiumFacets()) { v(a, a.h - T); v(b, b.h - T); v(c, c.h - T); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const g = new THREE.Group();
  g.name = 'HallCeiling';
  g.add(new THREE.Mesh(flat, mat), new THREE.Mesh(geo, mat));
  return g;
}
function buildFloodlights() {
  const bar = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
  const g = new THREE.Group();
  for (const y of [-10, -3.5, 3.5, 10]) g.add(new THREE.Mesh(new THREE.BoxGeometry(44, 0.12, 0.3).translate(0, 23, y), bar));
  return g;
}

const HALL_LIGHT = 0.35; // (how much of their own colour the hall's lamps give back from the driver's clothes)

OUTFITS.seatFan ??= { top: 0xffffff, hem: 0.86, puff: 0.018, legs: 0x23262e, shoes: 0x121316 };
const WATCHING = { ...POSES.stand, hip: [0, 0.5, -0.02], hipR: [0.08, 0, 0], spine: [0.1, 0, 0], hands: [[0.09, 0.64, 0.33], [-0.09, 0.64, 0.33]], elbows: [[0.8, -0.5, -0.3], [-0.8, -0.5, -0.3]], feet: [[0.11, 0.08, 0.4], [-0.11, 0.08, 0.4]], knees: [[0.1, 0.5, 1], [-0.1, 0.5, 1]] };
/** The same of the new people (js/character/baked.js): a man in his cap or a woman without one, as few triangles */
function newSpectator(hat) {
  const f = coarse(bakeFigure(hat ? 'marshal' : 'seatFan', WATCHING, { low: true, far: true, woman: !hat }), QUALITY.mobile ? 0.13 : 0.12, (y) => (y > 1.08 ? 0.6 : 1)), colours = [0xffffff, 0x23262e, hat || 0x3a2820, 0xd7a684, hat ? 0x1d2026 : 0x3a2820].map((c) => new THREE.Color(c));
  return [[0], [1, 2, 3, 4, 5, 6]].map((roles) => {
    const pos = [], nor = [], col = [], up = [];
    for (let i = 0; i < f.count; i += 3) {
      const role = f.role[i];
      if (!roles.includes(role) || (QUALITY.mobile && role && f.position[i * 3 + 1] < 0.6)) continue; // (the row in front hides the legs)
      for (let v = i; v < i + 3; v++) {
        const x = f.position[v * 3], y = f.position[v * 3 + 1] - 0.5, z = f.position[v * 3 + 2], arm = role !== 1 && y > 0.02 && y < 0.47 && (Math.abs(x) > 0.19 || z > 0.17), c = role === 4 && y < 0 ? _c.set(0x121316) : colours[Math.min(role, 4)];
        pos.push(x, y, z); nor.push(f.normal[v * 3], f.normal[v * 3 + 1], f.normal[v * 3 + 2]); col.push(c.r, c.g, c.b);
        up.push(!arm ? 0 : z > 0.12 ? 0.5 + 0.45 * clamp((z - 0.12) / 0.2, 0, 1) : 0.5 * clamp((0.43 - y) / 0.26, 0, 1));
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aUp', up, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    return g;
  });
}
/** A spectator on a seat, the hips at the origin, facing +z: [the jacket (white, in the colour of the instance), the
 *  rest: head, hair or hat, trousers, shoes, hands]; ~150 triangles, for some thousands of them across the rink */
export function spectatorGeometry(hat) {
  if (bodies()) return newSpectator(hat);
  const limb = (a, b, r0, r1, hex, seg = 5) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, l, seg, 1, true).applyQuaternion(_q.setFromUnitVectors(UP, d.divideScalar(l)));
    return painted(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), hex);
  };
  const ball = (r, x, y, z, hex, sy = 1, w = 6, h = 4) => painted(new THREE.SphereGeometry(r, w, h).scale(1, sy, 1).translate(x, y, z), hex);
  // (`aUp`: how far a point rises when the arms go up: the elbows half as far as the hands)
  const up = (g, f = () => 0) => { const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = f(p.getY(i), p.getZ(i)); g.setAttribute('aUp', new THREE.BufferAttribute(a, 1)); return g; };
  const W = 0xffffff, SKIN = 0xd7a684, LEGS = 0x23262e, SHOE = 0x121316;
  const body = [limb([0, 0.02, -0.02], [0, 0.46, 0.02], 0.17, 0.2, W, 7), ball(0.2, 0, 0.45, 0.02, W, 0.55, 7, 4)];
  const rest = [limb([0, 0.5, 0.03], [0, 0.62, 0.05], 0.055, 0.05, SKIN), ball(0.105, 0, 0.7, 0.06, SKIN, 1.18, 7, 5)];
  rest.push(hat ? painted(new THREE.SphereGeometry(0.122, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(0, 0.72, 0.05), hat) : painted(new THREE.SphereGeometry(0.118, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.6).rotateX(-0.45).translate(0, 0.72, 0.045), 0x3a281c));
  for (const s of [1, -1]) {
    body.push(up(limb([0.21 * s, 0.43, 0.02], [0.25 * s, 0.17, 0.12], 0.06, 0.052, W), (y) => 0.5 * clamp((0.43 - y) / 0.26, 0, 1)), up(limb([0.25 * s, 0.17, 0.12], [0.1 * s, 0.12, 0.34], 0.052, 0.045, W), (_y, z) => 0.5 + 0.45 * clamp((z - 0.12) / 0.22, 0, 1)));
    if (QUALITY.mobile) continue; // (the row in front hides the rest)
    rest.push(up(ball(0.05, 0.09 * s, 0.12, 0.37, SKIN, 1, 5, 3), () => 0.95), limb([0.09 * s, 0.02, 0], [0.11 * s, 0.03, 0.42], 0.085, 0.07, LEGS), limb([0.11 * s, 0.05, 0.42], [0.11 * s, -0.4, 0.4], 0.06, 0.05, LEGS),
      painted(new THREE.BoxGeometry(0.09, 0.08, 0.24).translate(0.11 * s, -0.42, 0.45), SHOE));
  }
  for (const g of [...body, ...rest]) if (!g.attributes.aUp) up(g);
  return [mergeGeometries(body), mergeGeometries(rest)];
}

/** The crowd: seated spectators on the stands' bowl (js/missions-ice.js buildStands), facing the ice, the club's colours
 *  among them (`share`: of the seats taken). Two instanced meshes for those bareheaded and two for those in a hat.
 *  They live in the vertex shader: cheer(s) brings them to their feet with their arms up, each out of step with the next,
 *  wave() sends a wave once round the bowl; `light`: how much of their own colour the hall's lamps give back (by night);
 *  tick(dt) once a frame. Both missions in the Eisstadion have them */
export function buildCrowd(run, stands, share = QUALITY.mobile ? 0.22 : 0.62, light = 0.12) {
  const { inner, outer, y0, top } = stands.userData.bowl;
  const ROWS = 18, SUB = 3;
  const N = inner.length, seats = [];
  const centre = rinkWorld(0, 0);
  const palette = [0xf2c400, 0x1d3f8f, 0x1d3f8f, 0xf2c400, 0x2a2d33, 0x2a2d33, 0xe8e8e8, 0x55595e, 0xb3202a, 0x6b4f3a, 0x14305e];
  for (let r = 0; r < ROWS; r++) {
    const f = (r + 0.55) / ROWS;
    for (let i = 0; i < N; i++) for (let s = 0; s < SUB; s++) {
      const k = i * SUB + s + r * 1000;
      if (hash(k) > share) continue;
      const t = s / SUB, a = inner[i], b = inner[(i + 1) % N], c = outer[i], d = outer[(i + 1) % N];
      const ix = a.x + (b.x - a.x) * t, iz = a.z + (b.z - a.z) * t, ox = c.x + (d.x - c.x) * t, oz = c.z + (d.z - c.z) * t;
      const x = ix + (ox - ix) * f, z = iz + (oz - iz) * f;
      const l = rinkLocal(x, z);
      if (l.x < -HL + 1 && Math.abs(l.y - G.y) < G.halfW + 1.5 && f < 0.35) continue; // (over the tunnel's mouth)
      seats.push({ x, z, y: y0 + (top - y0) * f, k, turn: (Math.atan2(l.y / HW, l.x / HL) / (Math.PI * 2) + 1) % 1 });
    }
  }
  const crowd = new THREE.Group();
  crowd.name = 'ZamboniCrowd';
  // (a little light of their own: the hall's floodlights)
  const uTime = uniform(0), uCheer = uniform(0), uWave = uniform(-1);
  const material = () => {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, side: THREE.DoubleSide }), hue = attribute('color', 'vec3').mul(attribute('aHue', 'vec3'));
    m.colorNode = hue; m.emissiveNode = hue.mul(light).add(vec3(0.018, 0.02, 0.027));
    const seat = attribute('aSeat', 'vec2'), hop = uTime.mul(6.4).add(seat.y.mul(6.28)).sin().abs();
    const off = seat.x.sub(uWave).add(1.5).fract().sub(0.5).mul(13), wave = off.mul(off).negate().exp().mul(uWave.greaterThanEqual(0));
    // (not everyone gets up at once, a few stay seated)
    const cheer = uCheer.mul(1.35).sub(seat.y.mul(0.5)).clamp(0, 1).mul(hop.mul(0.4).add(0.6)), up = cheer.max(wave);
    m.positionNode = positionLocal.add(vec3(0, up.mul(0.34).add(attribute('aUp', 'float').mul(up)), 0));
    return m;
  };
  for (const hat of [null, 0x173f94]) {
    const mine = seats.filter((s) => (hash(s.k + 21) < 0.45) === !!hat), [body, rest] = spectatorGeometry(hat).map((g) => new THREE.InstancedMesh(g, material(), mine.length));
    const hue = new Float32Array(mine.length * 3), plain = new Float32Array(mine.length * 3).fill(1);
    mine.forEach((s, i) => {
      const yaw = Math.atan2(centre.x - s.x, centre.z - s.z) + (hash(s.k + 5) - 0.5) * 0.5;
      _q.setFromAxisAngle(UP, yaw);
      const h = 0.92 + hash(s.k + 9) * 0.16;
      _m.compose(_p.set(s.x, s.y + 0.46, s.z), _q, _s.set(h, h, h));
      body.setMatrixAt(i, _m); rest.setMatrixAt(i, _m);
      _c.setHex(palette[Math.floor(hash(s.k + 13) * palette.length)]).toArray(hue, i * 3);
    });
    const seat = new THREE.InstancedBufferAttribute(new Float32Array(mine.flatMap((s) => [s.turn, hash(s.k + 33)])), 2);
    body.geometry.setAttribute('aHue', new THREE.InstancedBufferAttribute(hue, 3)); rest.geometry.setAttribute('aHue', new THREE.InstancedBufferAttribute(plain, 3));
    for (const m of [body, rest]) { m.geometry.setAttribute('aSeat', seat); m.frustumCulled = false; crowd.add(run.storage(m)); }
  }
  let left = 0;
  crowd.cheer = (seconds) => { left = Math.max(left, seconds); };
  crowd.wave = () => { if (uWave.value < 0) uWave.value = 0; };
  crowd.tick = (dt) => {
    uTime.value += dt; left = Math.max(0, left - dt);
    uCheer.value += (Math.min(1, left * 1.5) - uCheer.value) * Math.min(1, dt * 7);
    if (uWave.value >= 0 && (uWave.value += dt / 5.5) > 1.15) uWave.value = -1; // (once round and a little over its start)
  };
  crowd.calm = () => { left = uCheer.value = 0; uWave.value = -1; };
  return crowd;
}

/** The video cube over centre ice: the score and the intermission's clock on its four faces (one canvas) */
export function buildCube() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.name = 'VideoCube';
  const frame = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.2, 6.4), new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.6 }));
  g.add(frame);
  const face = new THREE.MeshBasicMaterial({ map: tex });
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 3.75), face);
    const a = (i * Math.PI) / 2;
    p.position.set(Math.sin(a) * 3.22, 0, Math.cos(a) * 3.22);
    p.rotation.y = a;
    g.add(p);
  }
  // the cables up to the roof
  const cable = new THREE.MeshBasicMaterial({ color: 0x0b0c0e });
  for (const [x, z] of [[2.8, 2.8], [-2.8, 2.8], [2.8, -2.8], [-2.8, -2.8]]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 12, 4).translate(x, 8.1, z), cable));
  return { group: g, canvas: c, tex, shown: null };
}

function paintCube(cube, left) {
  const text = fmtClock(left);
  if (cube.shown === text) return;
  cube.shown = text;
  const g = cube.canvas.getContext('2d'), W = cube.canvas.width, H = cube.canvas.height;
  g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 64px Inter, sans-serif';
  g.fillStyle = '#ffd200'; g.fillText('HCD', W * 0.2, 62);
  g.fillStyle = '#ffffff'; g.fillText('ZSC', W * 0.8, 62);
  g.font = '800 84px Inter, sans-serif';
  g.fillStyle = '#ff5a2a'; g.fillText('2 : 1', W / 2, 66);
  g.font = '700 34px Inter, sans-serif';
  g.fillStyle = '#9fb4d8'; g.fillText('PAUSE', W / 2, 150);
  g.font = '800 104px ui-monospace, Menlo, monospace';
  g.fillStyle = left < 60000 ? '#ff4a3a' : '#ffd200';
  g.fillText(text, W / 2, 238);
  g.strokeStyle = '#1d3f8f'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
  cube.tex.needsUpdate = true;
}

// --- The feature -------------------------------------------------------------------------------------------------------
const zamboni = {
  setup(run) {
    const cm = run.hooks.controllerManager;
    const y = rinkIceY();
    const root = new THREE.Group();
    root.name = 'ZamboniRink';
    root.position.set(RINK.x, y, RINK.z);
    root.rotation.y = Math.atan2(RINK.ux, RINK.uz) - Math.PI / 2; // (local x along the rink, local z its y)
    run.group.add(root);
    const grid = createZamboniIce();
    const z = run.zam = { y, root, grid, m: createMachine(), view: 'chase', cam: null, filmT: 0, shareT: 0, paintT: 0, steamAcc: 0, knockT: 0, puddleT: 0, lowT: 0 };
    // the ice: the markings (the penalty shoot-out's texture), and over it the map's overlay
    const marks = rinkTexture();
    const ice = new THREE.Mesh(iceGeometry((ly) => 1 - (ly + HW) / (2 * HW)), new THREE.MeshStandardMaterial({ map: marks, emissiveMap: marks, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.12, side: THREE.DoubleSide }));
    ice.receiveShadow = true;
    z.covData = new Uint8Array(grid.cols * grid.rows * 4);
    z.covTex = new THREE.DataTexture(z.covData, grid.cols, grid.rows, THREE.RGBAFormat, THREE.UnsignedByteType);
    z.covTex.magFilter = z.covTex.minFilter = THREE.LinearFilter;
    z.covTex.generateMipmaps = false;
    z.scratch = scratchTexture();
    const overlay = new THREE.Mesh(iceGeometry((ly) => (ly + HW) / (2 * HW)), overlayMaterial(z.covTex, z.scratch));
    overlay.position.y = 0.008;
    overlay.renderOrder = 2;
    run.cleanups.push(() => { z.covTex.dispose(); z.scratch.dispose(); });
    root.add(ice, overlay, ...buildBoards(), buildGate(), sponsorBoards(rinkPlaces(RINK, { ends: [1] }), { stand: false, glow: 0.3 })); // (the gate is at the other end)
    // the stands, the crowd on them, the video cube
    const floor = Math.min(...EISSTADION.outline.map((p) => groundHeight(p.x, p.z)));
    const stands = buildStands(y + 1.15, floor + EISSTADION.eaves - 0.6);
    z.fans = buildCrowd(run, stands, undefined, 0.6);
    // (the seats and the steps in the same light)
    stands.material.dispose();
    stands.material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    stands.material.emissiveNode = attribute('color', 'vec3').mul(0.38);
    run.group.add(stands, z.fans, buildCeiling(floor));
    root.add(buildFloodlights());
    z.cube = buildCube();
    z.cube.group.position.set(0, 14.5, 0);
    root.add(z.cube.group);
    // the machine, in the Eisstadion's lettering (its materials lit a little from within: the arena's floodlights)
    const v = z.v = buildZamboniModel({ decal: ['HCD', 'Eisstadion Davos · Vaillant Arena'] });
    v.group.traverse((o) => {
      for (const mt of [].concat(o.material || [])) if (mt.isMeshStandardMaterial && mt.color && !mt.map && mt.emissive && mt.emissive.getHex() === 0) { mt.emissive.copy(mt.color); mt.emissiveIntensity = 0.22; }
    });
    run.group.add(v.group);
    // the driver, in the ice master's clothes (js/mission-people.js); the player's own figure stays out of sight
    z.cast = new Cast(run, 1);
    z.driver = z.cast.add({ model: 'm02', outfit: 'icemaster', seed: 0.6, female: false });
    z.driver.mesh.castShadow = false;
    cm.setEntityHidden?.('person', true);
    // the panel: the ice done, the conditioner, the water and the snow tank
    z.hud = missionPanel(run, { points: false, hidden: true, stats: [{ id: 'ice', label: msg('Ice', 'Eis') }, { id: 'cond', label: 'Conditioner' }], rows: [{ id: 'water', label: 'Water', tone: 'info' }, { id: 'snow', label: 'Snow tank' }] });
    z.toast = createToast(run);
    // the keys: the driving in the key bar, Space for the conditioner (the touch screens' jump button), C the view
    jumpHints(run, [[['W'], 'drive'], [['S'], 'brake · back up'], [['A', 'D'], 'steer'], [['Space'], 'conditioner on/off']]);
    run.actions([{ id: 'zamboni-view', role: 'look', label: 'Overview', icon: 'i-eye', keyboard: false, run: () => zamboni.toggleView(run) }]);
    // the cluster at the bottom right: the machine and its speed (the person's, js/main.js); the camera is the mission's
    run.vehiclePanel({ label: 'Ice resurfacer', topSpeedKmh: 15, camera: false });
    // the driver: the controllers' person drives the machine and sits at its wheel meanwhile
    cm.personDriver = (dt) => zamboni.drive(run, dt, cm);
    cm.personPoser = (dt, p) => zamboni.pose(run, dt, p);
    run.cleanups.push(() => {
      if (cm.personDriver) cm.personDriver = null;
      cm.personPoser = null;
      cm.setEntityHidden?.('person', cm.activeMode !== 'person');
      const p = cm.entities.person;
      p.rig.placed = false;
      p.speed = 0;
    });
  },
  reset(run) {
    run.audio.prepareApplause();
    const z = run.zam, cm = run.hooks.controllerManager, p = cm.entities.person;
    z.done = false;
    resetZamboniIce(z.grid);
    paintIce(z, { i0: 0, i1: z.grid.cols - 1, j0: 0, j1: z.grid.rows - 1 });
    z.grid.dirty = null;
    z.m = createMachine();
    z.view = 'chase';
    z.cam = null;
    z.toast.hide();
    z.fans.calm();
    z.mark = 0; z.idle = 25;
    z.cube.shown = null;
    paintCube(z.cube, ZAMBONI.timeLimitMs);
    run._edge_up = true; // (the Enter of the start: no toggle yet)
    touchLabel(run, 'Conditioner');
    run.hooks.cameraSystem.orbitYawOffset = 0;
    zamboni.place(run, p);
    p.rig.placed = false;
    run.lastPos.copy(p.position);
    run.hooks.cameraSystem.resetForTeleport?.();
  },
  teardown(run) { run.hooks.cameraSystem.orbitYawOffset = 0; },
  key(run, e) {
    if ((e.code !== 'KeyC' && e.code !== 'KeyV') || run.phase === 'intro') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) zamboni.toggleView(run);
  },
  toggleView(run) { if (run.zam) { run.zam.view = run.zam.view === 'chase' ? 'overview' : 'chase'; run.zam.cam = null; } },
  /** The person (and the machine's model) where the machine is */
  place(run, p) {
    const z = run.zam, w = machineWorld(z.m);
    p.position.set(w.x, z.y, w.z);
    p.heading = w.heading;
    p.speed = z.m.v;
    p.verticalVel = 0;
    const g = z.v.group;
    g.position.set(w.x, z.y, w.z);
    g.rotation.set(0, w.heading, 0);
    g.updateMatrixWorld(true);
  },
  /** The controllers' personDriver: the machine on the ice */
  drive(run, dt, cm) {
    const z = run.zam, k = cm.keys, m = z.m, p = cm.entities.person;
    const steer = cm.turnInput ? cm.turnInput(dt) : (+k.left || 0) - (+k.right || 0);
    const go = live(run) && !run.state?.finished;
    // (before the start and after the finish: the brake held, and no backing up out of the tunnel)
    if (!go) m.v = Math.sign(m.v) * Math.max(0, Math.abs(m.v) - ZAMBONI.machine.brake * dt);
    const r = stepMachine(m, go ? { forward: +k.forward || 0, back: +k.backward || 0, steer } : { forward: 0, back: 0, steer: 0 }, dt);
    if (r.impact >= ZAMBONI.bump && run.phase === 'running') z.knock = r.impact;
    else if (r.impact > 0.4) rinkSound(run, 'boards', clamp(r.impact / 2, 0.2, 0.5));
    zamboni.place(run, p);
    // the wheels: rolling, the rear pair steered (against the steer: the tail swings out)
    for (const w of z.v.wheels) {
      w.mesh.rotation.x += (m.v * dt) / w.r;
      w.mesh.rotation.y = w.front ? 0 : -m.steer;
    }
  },
  pose(run, _dt, p) {
    const v = run.zam.v;
    // (the wheel turns with the steering, the hands with it; the hall's floodlights on him)
    const { driver } = run.zam;
    driver.shown = true;
    driver.rig.ride(v.group, 0, { ...(run.zam.seat ??= atWheel(driver.rig, v.seat)), look: -run.zam.m.steer * 0.5 });
    driver.mesh.material.userData.lit.value = HALL_LIGHT;
    run.zam.cast.flush();
    // (where the figure is, for the figure's own placing: as the sledges do, js/missions-sledge.js)
    p.rig.placed = true;
    p.rig.x = p.position.x; p.rig.z = p.position.z; p.rig.yaw = p.heading;
  },
  update(run, ctx, dt, cm) {
    const z = run.zam, st = run.state, m = z.m, g = z.grid;
    const running = run.phase === 'running' && !st.finished;
    // Space: the conditioner down or up (not before the start, not after the finish)
    if (edge(run, cm, 'up') && live(run) && !st.finished) {
      m.on = !m.on;
      if (m.on && m.water <= 0) { m.on = false; z.toast.show('The water tank is empty', '#ff9e8a', 1.6); }
    }
    if (st.finished && m.on) m.on = false;
    const now = (ctx.t || 0) / 1000;
    if (running) {
      const out = stepConditioner(g, m, dt, now);
      if (out.puddles && performance.now() - z.puddleT > 1500) { z.puddleT = performance.now(); z.toast.show('Water on wet ice: a puddle!', '#7cc4ff', 1.6); }
      if (m.on && m.v > ZAMBONI.conditioner.minSpeed && m.water > 0) zamboni.steam(run, dt);
    }
    if (z.knock) {
      st.bumps = m.bumps;
      rinkSound(run, 'boards', 1); rinkSound(run, 'ooh'); z.fans.cheer(0.5);
      z.toast.show(knockText(), '#ff9e8a', 1.8);
      z.knock = 0;
    }
    stepFilm(g, dt);
    // the crowd: a cheer for every fifth of the ice, a wave at half time and now and then, all of them up at the end
    const mark = Math.floor((st.ice || 0) * 5 + 1e-6);
    if (running && mark > z.mark) { z.mark = mark; z.fans.cheer(1.6); rinkSound(run, 'cheer', 0.45); if (mark === 3) z.fans.wave(); }
    if (running && (z.idle -= dt) <= 0) { z.idle = 32; z.fans.wave(); }
    if (m.water <= 0 && !st.dry) { st.dry = true; m.on = false; }
    if (m.water > 0 && m.water < 0.12 && performance.now() - z.lowT > 12000 && running) { z.lowT = performance.now(); z.toast.show('Water tank almost empty', '#ffc83d', 1.8); }
    // the shares for the steps and the HUD, five times a second
    z.shareT -= dt;
    if (z.shareT <= 0) {
      z.shareT = 0.2;
      Object.assign(st, { ice: iceShare(g), band: bandShare(g), puddleM2: puddleArea(g), water: m.water, snow: m.snow, on: m.on, bumps: m.bumps });
      st.inTunnel = inTunnel(m.x, m.y);
      z.hud.root.hidden = !live(run);
      z.hud.update(dt, {
        stats: { ice: `${Math.floor(st.ice * 100)} %`, cond: m.on ? { text: t(msg('on', 'ein')), tone: 'ok' } : { text: t(msg('off', 'aus')), tone: 'gold' } },
        rows: { water: { f: m.water, low: m.water < 0.12, tone: m.water < 0.12 ? 'bad' : 'info' }, snow: { f: m.snow, tone: m.snow > 0.9 ? 'warn' : '' } }
      });
    }
    // the ice's texture: the changed cells, up to fifteen times a second
    z.paintT -= dt;
    if (g.dirty && z.paintT <= 0) { z.paintT = 1 / 15; paintIce(z, g.dirty); g.dirty = null; }
    paintCube(z.cube, ZAMBONI.timeLimitMs - (run.phase === 'running' ? ctx.t || 0 : 0));
    z.toast.update(dt);
    run.workParticles?.update(dt, ctx.camera);
  },
  /** A little steam off the warm water behind the conditioner */
  steam(run, dt) {
    const z = run.zam, m = z.m;
    z.steamAcc += dt * (QUALITY.mobile ? 8 : 16);
    if (z.steamAcc < 1) return;
    const pb = particles(run), w = machineWorld(m), fx = Math.sin(w.heading), fz = Math.cos(w.heading), lx = Math.cos(w.heading), lz = -Math.sin(w.heading);
    const C = ZAMBONI.conditioner;
    while (z.steamAcc >= 1) {
      z.steamAcc--;
      const s = (Math.random() - 0.5) * C.halfW * 2, back = C.back + 0.7;
      pb.spawn({ x: w.x - fx * back + lx * s, y: z.y + 0.05, z: w.z - fz * back + lz * s, vx: 0, vy: 0.45, vz: 0, gravity: 0, life: 1.2, size0: 0.14, size1: 0.6, alpha: 0.13, r: 0.92, g: 0.95, b: 1, kind: 'lump' });
    }
  },
  after(run, ctx, dt) {
    const z = run.zam, v = z.v;
    if (run.disposed) return;
    // (the ice is done: they go on under the end panel)
    if (run.state?.finished && !z.done) { z.fans.cheer(9); z.fans.wave(); rinkSound(run, 'applause'); rinkSound(run, 'horn'); }
    z.done = !!run.state?.finished;
    z.fans.tick(dt);
    if (v.beacon) v.beacon.material.emissiveIntensity = live(run) ? 0.6 + 0.6 * Math.max(0, Math.sin(performance.now() / 120)) : 0.3;
    zamboni.camera(run, ctx, dt);
  },
  /** The camera: behind and over the machine along its heading (and the drag's offset), kept inside the hall; in the
   *  tunnel it waits on the ice and looks into the gate; C: the whole ice from above the west end */
  camera(run, ctx, dt) {
    const z = run.zam, m = z.m, cam = ctx.camera, cs = run.hooks.cameraSystem, y = z.y;
    let want;
    if (z.view === 'overview') {
      const p = rinkWorld(-HL - 1, 0), l = rinkWorld(3, 0);
      want = { x: p.x, y: y + 21, z: p.z, lx: l.x, ly: y, lz: l.z };
    } else if (m.x < -HL + 1.5) {
      // (out of the tunnel's mouth: from the ice, the gate in view)
      const p = rinkWorld(-HL + 10.5, G.y - 5.5), l = rinkWorld(m.x - 0.5, m.y);
      want = { x: p.x, y: y + 3.8, z: p.z, lx: l.x, ly: y + 1.2, lz: l.z };
    } else {
      const off = clamp(cs.orbitYawOffset || 0, -Math.PI, Math.PI);
      const a = m.a - off; // (the drag turns the view round the machine; in the rink's frame a turn to the left is −a)
      let cx = m.x - Math.cos(a) * 9.5, cy = m.y - Math.sin(a) * 9.5;
      // (not into the stands: inside the boards and a little over them)
      cx = clamp(cx, -HL - 1.5, HL + 1.5); cy = clamp(cy, -HW - 1.5, HW + 1.5);
      const p = rinkWorld(cx, cy), l = rinkWorld(m.x + Math.cos(m.a) * 5, m.y + Math.sin(m.a) * 5);
      want = { x: p.x, y: y + 6.4, z: p.z, lx: l.x, ly: y + 0.4, lz: l.z };
    }
    const c = z.cam || (z.cam = { ...want });
    const k = Math.min(1, dt * 4);
    for (const key of Object.keys(want)) c[key] += (want[key] - c[key]) * k;
    cam.position.set(c.x, c.y, c.z);
    cam.lookAt(c.lx, c.ly, c.lz);
    cam.updateMatrixWorld();
  }
};

export const ZAMBONI_FEATURES = { zamboni };
