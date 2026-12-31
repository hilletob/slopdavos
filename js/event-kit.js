import { finishedPicture } from './gpu-memory.js';
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attribute, float, mix, positionLocal, texture, uv, vec2, vec3 } from 'three/tsl';
import { nightGlow } from './building-kit.js';
import { flagOffset, flagShade } from './flag-wave.js';
import { crowdMeshes, somebody } from './event-crowd.js';
import { LivePeople } from './event-people.js';
import { QUALITY } from './quality.js';
import { liftColliders, trodHeight } from './terrain.js';

// js/event-kit.js
// What the sets of the events are made of (js/event-world.js): tents, stalls, containers, barriers, stages, stands, flags,
// arches, screens, tables, strings of lamps, people. An EventSet collects it all in world coordinates and turns it into
// a few merged meshes per 80 m cell: 'solid' and 'cloth' (vertex colours, one material each for all sets) and 'sign' (one
// drawn atlas a set). Everything is given in a frame: `set.at(x, z, yaw)`, +z the way it faces, +x to its left hand
// (looking out of it), y from the ground there. Lengths in metres, colours 0xRRGGBB. `glow`: how much of it shines at
// night (0–1), 2 and more: always (a screen).

const CELL = 80;
const FAR = QUALITY.mobile ? 520 : 1500, PEOPLE_FAR = QUALITY.mobile ? 120 : 230;
const _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color(), _v = new THREE.Vector3();
export const seeded = (seed) => { let s = seed | 0 || 1; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 1 | 0; s ^= s << 13; return (s >>> 0) / 4294967296; }; };

// --- The materials -----------------------------------------------------------------------------------------------------------
const shared = {};
function vertexMaterial(cloth) {
  const key = cloth ? 'cloth' : 'solid';
  if (shared[key]) return shared[key];
  const m = shared[key] = new THREE.MeshStandardNodeMaterial({ roughness: cloth ? 0.72 : 0.62, metalness: cloth ? 0 : 0.08, side: cloth ? THREE.DoubleSide : THREE.FrontSide });
  const colour = attribute('color', 'vec3'), fx = attribute('aFx', 'vec2'); // (glow, how far it waves)
  const always = fx.x.sub(1).clamp(0, 8), night = fx.x.clamp(0, 1).mul(nightGlow());
  m.colorNode = colour;
  m.emissiveNode = colour.mul(mix(vec3(1, 0.82, 0.6), vec3(1), always.clamp(0, 1))).mul(night.mul(1.5).add(always.mul(1.2)));
  if (cloth) {
    const fly = vec2(fx.y, fx.y.mul(fx.y));
    m.positionNode = positionLocal.add(flagOffset(fly)); m.colorNode = colour.mul(flagShade(fly));
  }
  return m;
}

// --- A frame -----------------------------------------------------------------------------------------------------------------
class Frame {
  constructor(set, x, z, yaw, y) { Object.assign(this, { set, x, z, yaw, y, sn: Math.sin(yaw), cs: Math.cos(yaw) }); }
  /** A point of the frame in the world */
  world(x, z) { return [this.x + x * this.cs + z * this.sn, this.z - x * this.sn + z * this.cs]; }
  /** A frame within it; on its own ground unless `level` */
  at(x, z, yaw = 0, { level = false, y = 0 } = {}) { const [wx, wz] = this.world(x, z); return this.set.at(wx, wz, this.yaw + yaw, level ? this.y + y : undefined); }
  put(geometry, hex, x, y, z, { yaw = 0, pitch = 0, roll = 0, glow = 0, wave = null, bucket = 'solid', gradient = null } = {}) {
    const [wx, wz] = this.world(x, z);
    _m.compose(_p.set(wx, this.y + y, wz), _q.setFromEuler(_e.set(pitch, this.yaw + yaw, roll, 'YXZ')), _s);
    this.set.add(geometry, hex, _m, { glow, wave, bucket, gradient }, wx, wz);
    return this;
  }
  /** A box standing on y: w along x, h, d along z */
  box(w, h, d, x, y, z, hex, o) { return this.put(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), hex, x, y, z, o); }
  /** An upright cylinder or cone standing on y */
  cyl(r0, r1, h, x, y, z, hex, o = {}) { return this.put(new THREE.CylinderGeometry(r1, r0, h, o.seg ?? 12, 1, !!o.open).translate(0, h / 2, 0), hex, x, y, z, o); }
  ball(r, x, y, z, hex, o = {}) { return this.put(new THREE.SphereGeometry(r, o.seg ?? 10, o.rings ?? 7), hex, x, y, z, o); }
  /** A bar from a to b ([x, y, z]) */
  rod(a, b, r, hex, o = {}) {
    const d = _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    const g = new THREE.CylinderGeometry(r, r, L, o.seg ?? 6, 1).translate(0, L / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L || 1)));
    return this.put(g, hex, a[0], a[1], a[2], o);
  }
  /** Flat triangles over points [x, y, z] in order (a fan): cloth by default */
  face(pts, hex, o = {}) {
    const pos = [];
    for (let i = 1; i + 1 < pts.length; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) pos.push(...p);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return this.put(g, hex, 0, 0, 0, { bucket: 'cloth', ...o });
  }
  /** A picture or lettering: a panel w × h, its middle at (x, y, z), facing +z. `art`: { key, draw(g, W, H) } or { text, bg, fg, font, border, sub } */
  sign(w, h, x, y, z, art, { yaw = 0, pitch = 0, glow = 0.7, both = false } = {}) {
    const cell = this.set.art(art, w, h);
    const g = new THREE.PlaneGeometry(w, h);
    g.userData.cell = cell;
    this.put(g, 0xffffff, x, y, z, { yaw, pitch, glow, bucket: 'sign' });
    if (both) { const b = new THREE.PlaneGeometry(w, h); b.userData.cell = cell; this.put(b, 0xffffff, x - Math.sin(yaw) * 0.02, y, z - Math.cos(yaw) * 0.02, { yaw: yaw + Math.PI, pitch: -pitch, glow, bucket: 'sign' }); }
    return this;
  }
  /** A clock that runs, a panel like a sign's: `read()` gives its seconds (one function: one clock, however many faces it has) */
  clock(w, h, x, y, z, read, { yaw = 0, glow = 2, bg = '#0c0d0e', fg = '#ffc62b', hours = false } = {}) {
    const [wx, wz] = this.world(x, z), g = new THREE.PlaneGeometry(w, h);
    let i = this.set.clocks.findIndex((c) => c.read === read);
    if (i < 0) i = this.set.clocks.push({ read, bg, fg, hours, faces: [], shown: null }) - 1;
    g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(8).map((_, k) => (k % 2 ? 0 : glow)), 2));
    this.set.clocks[i].faces.push(g.applyMatrix4(_m.compose(_p.set(wx, this.y + y, wz), _q.setFromEuler(_e.set(0, this.yaw + yaw, 0, 'YXZ')), _s)));
    return this;
  }
  /** A floor w × d laid over the ground as it lies there (nobody sinks in): `hex` or colour(i, k) of its `step` m tiles */
  carpet(w, d, hex, { step = 1.5, lift = 0.045, glow = 0, at: [ox, oz] = [0, 0] } = {}) {
    const n = Math.max(1, Math.round(w / step)), m = Math.max(1, Math.round(d / step)), pos = [], own = typeof hex === 'function';
    const p = (i, k) => { const x = ox - w / 2 + w * i / n, z = oz - d / 2 + d * k / m, [wx, wz] = this.world(x, z); return [x, this.set.ground(wx, wz) - this.y + lift, z]; };
    const lay = (list, colour) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); this.put(g, colour, 0, 0, 0, { glow }); };
    const by = new Map();
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
      const c = own ? hex(i, k) : hex, a = p(i, k), b = p(i + 1, k), e = p(i + 1, k + 1), f = p(i, k + 1);
      if (!by.has(c)) by.set(c, pos.concat());
      by.get(c).push(...a, ...f, ...e, ...a, ...e, ...b);
    }
    for (const [c, list] of by) lay(list, c);
    return this;
  }
  /** Something solid: a box w × d round (x, z), from y to y + h */
  solid(w, h, d, x, z, { y = 0, yaw = 0 } = {}) {
    const [cx, cz] = this.world(x, z), a = this.yaw + yaw, cs = Math.cos(a), sn = Math.sin(a), hx = w / 2, hz = d / 2;
    const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
    const c = { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY: this.y + y - (y ? 0 : 0.6), maxY: this.y + y + h, baseY: 0, obb: { cx, cz, hx, hz, cs, sn }, event: true };
    this.set.colliders.push(c);
    return this;
  }
  /** A recording that sounds there (js/soundscape.js): o: { level, ref: m at which it is that loud, range, hours } */
  sound(name, x, y, z, o) { const [wx, wz] = this.world(x, z); this.set.sounds.push({ id: `${name}@${this.set.sounds.length}`, name, x: wx, y: this.y + y, z: wz, ...o }); return this; }
  /** Somebody standing there (js/event-crowd.js): o: { kind, pose, jump, sway, beat, y, hours: [from, to], lit: under lamps, ...colours } */
  person(x, z, yaw = 0, o = {}) {
    const [wx, wz] = this.world(x, z), who = somebody(this.set.rand, o.kind || this.set.people);
    this.set.crowd.push({ pose: 'stand', jump: 0, sway: 0.03 + this.set.rand() * 0.03, beat: 1.2 + this.set.rand(), ...who, ...o, fixed: !!o.level || o.y !== undefined, x: wx, z: wz, y: (o.level || o.y !== undefined ? this.y + (o.y || 0) : this.set.ground(wx, wz)), yaw: this.yaw + yaw });
    return this;
  }
}

/** Is it `h` o'clock within [from, to] (over midnight too)? */
export const during = (hours, h) => !hours || (hours[0] <= hours[1] ? h >= hours[0] && h < hours[1] : h >= hours[0] || h < hours[1]);

// --- The set -----------------------------------------------------------------------------------------------------------------
/** Seconds as a clock shows them: 3:42, with the hours 3:12:47 */
export function clockTime(seconds, hours = false) {
  const s = Math.max(0, Math.floor(seconds)), two = (n) => String(n).padStart(2, '0');
  return hours ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}
/** What is drawn on a canvas, lit like a sign (aFx.x: how much it shines by itself) */
function drawnMaterial(canvas) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0 }), t = texture(map, uv()), fx = attribute('aFx', 'vec2');
  material.colorNode = t.rgb;
  material.emissiveNode = t.rgb.mul(fx.x.clamp(0, 1).mul(nightGlow()).mul(1.2).add(fx.x.sub(1).clamp(0, 8).mul(1.1)).add(float(0.02)));
  material.polygonOffset = true; material.polygonOffsetFactor = -1; material.polygonOffsetUnits = -1;
  material.userData.drawn = map; // (off the GPU while the place is far away: js/gpu-memory.js dropFarGeometry)
  return { map, material };
}

export class EventSet {
  constructor(name, { winter = false, seed = 7, ground = trodHeight, atlas = 1024, crowdCell = CELL } = {}) {
    this.name = name; this.crowdCell = crowdCell; this.winter = winter; this.ground = ground; this.people = winter ? 'winter' : 'summer';
    this.rand = seeded(seed);
    this.murmur = null; // (which recording its people are: js/soundscape.js)
    this.hours = [7, 0.5]; // when its people are about (a person's own: o.hours)
    this.cells = new Map(); this.crowd = []; this.colliders = []; this.arts = new Map(); this.clocks = []; this.updates = []; this.sounds = []; this.disposals = [];
    this.atlas = { size: atlas, x: 4, y: 4, row: 0, draws: [] };
    this.group = new THREE.Group();
    this.group.name = name;
    this.group.userData.terrain = 'absolute';
  }
  at(x, z, yaw = 0, y = this.ground(x, z)) { return new Frame(this, x, z, yaw, y); }

  add(geometry, hex, matrix, { glow, wave, bucket, gradient }, wx, wz) {
    const key = `${bucket}|${this.oneCell ?? `${Math.floor(wx / CELL)}|${Math.floor(wz / CELL)}`}`;
    let list = this.cells.get(key);
    if (!list) this.cells.set(key, (list = []));
    const g = geometry.index ? geometry.toNonIndexed() : geometry, n = g.attributes.position.count;
    if (g !== geometry) { g.userData = geometry.userData; geometry.dispose(); }
    if (bucket === 'sign') list.signs = true;
    else { g.deleteAttribute('uv'); }
    const colour = new Float32Array(n * 3), fx = new Float32Array(n * 2), pos = g.attributes.position;
    for (let i = 0; i < n; i++) {
      _c.setHex(gradient ? gradient(pos.getX(i), pos.getY(i), pos.getZ(i)) : hex);
      colour[i * 3] = _c.r; colour[i * 3 + 1] = _c.g; colour[i * 3 + 2] = _c.b;
      fx[i * 2] = glow; fx[i * 2 + 1] = wave ? wave(pos.getX(i), pos.getY(i), pos.getZ(i)) : 0;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    g.setAttribute('aFx', new THREE.BufferAttribute(fx, 2));
    list.push(g.applyMatrix4(matrix));
  }

  /** A cell of the atlas for a drawing w × h m (the same key: the same cell) */
  art(art, w, h) {
    const key = art.key || `${art.text}|${art.sub || ''}|${art.bg}|${art.fg}|${(w / h).toFixed(1)}`;
    if (this.arts.has(key)) return this.arts.get(key);
    const A = this.atlas, ppm = art.ppm ?? Math.min(96, 420 / Math.max(w, h));
    const W = Math.max(24, Math.min(A.size - 8, Math.round(w * ppm))), H = Math.max(16, Math.min(A.size - 8, Math.round(h * ppm)));
    if (A.x + W + 4 > A.size) { A.x = 4; A.y += A.row + 4; A.row = 0; }
    if (A.y + H + 4 > A.size) console.warn(`[${this.name}] the atlas is full at ${key}`);
    const cell = { x: A.x, y: A.y, w: W, h: H };
    A.x += W + 4; A.row = Math.max(A.row, H);
    A.draws.push({ cell, art });
    this.arts.set(key, cell);
    return cell;
  }

  _atlasMaterial() {
    const A = this.atlas, scale = QUALITY.mobile ? 0.5 : 1, canvas = document.createElement('canvas');
    canvas.width = canvas.height = A.size * scale;
    const g = canvas.getContext('2d');
    g.scale(scale, scale);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const paint = ({ cell, art }) => {
      g.save(); g.beginPath(); g.rect(cell.x, cell.y, cell.w, cell.h); g.clip(); g.translate(cell.x, cell.y);
      if (art.draw) art.draw(g, cell.w, cell.h); else lettering(g, cell.w, cell.h, art);
      g.restore();
    };
    A.draws.forEach(paint);
    const { map, material: m } = drawnMaterial(canvas);
    // (the flags among them wave, js/flag-wave.js: aFx.y m from the pole; a sign's is 0)
    const out = attribute('aFx', 'vec2').y, fly = vec2(out, out.mul(out));
    m.positionNode = positionLocal.add(flagOffset(fly)); m.colorNode = m.colorNode.mul(flagShade(fly));
    // (a picture out of a file, `art.when()`: drawn again once it has come)
    let gone = false;
    const late = A.draws.filter((d) => d.art.when);
    if (late.length) Promise.all(late.map((d) => d.art.when())).then(() => { if (!gone) { late.forEach(paint); map.needsUpdate = true; finishedPicture(map); } }).catch(() => {});
    else finishedPicture(map);
    this.disposals.push(() => { gone = true; map.dispose(); m.dispose(); });
    return m;
  }

  /** The clocks that run have a small canvas of their own, a row each: the atlas would be far too large to send to the GPU every second */
  _runningClocks() {
    if (!this.clocks.length || typeof document === 'undefined') return;
    const W = 256, H = 64, rows = this.clocks.length, canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    canvas.width = W; canvas.height = H * rows;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const { map, material } = drawnMaterial(canvas);
    const paint = (c, i) => {
      const text = clockTime(c.read(), c.hours);
      if (text === c.shown) return false;
      c.shown = text;
      g.fillStyle = c.bg; g.fillRect(0, i * H, W, H);
      g.fillStyle = c.fg; g.font = `800 ${H * 0.86}px "Courier New", monospace`; g.fillText(text, W / 2, (i + 0.55) * H, W * 0.94);
      return true;
    };
    this.clocks.forEach((c, i) => { paint(c, i); for (const f of c.faces) { const a = f.attributes.uv; for (let k = 0; k < a.count; k++) a.setY(k, 1 - (i + 1 - a.getY(k)) / rows); } });
    const faces = this.clocks.flatMap((c) => c.faces), mesh = new THREE.Mesh(mergeGeometries(faces), material);
    for (const f of faces) f.dispose();
    mesh.geometry.computeBoundingSphere();
    mesh.name = `${this.name} clocks`;
    this.group.add(mesh);
    this.updates.push(() => { if (mesh.visible && this.clocks.map(paint).some(Boolean)) map.needsUpdate = true; });
    this.disposals.push(() => { map.dispose(); material.dispose(); });
  }

  /** The meshes of all that was put in; once */
  build() {
    const A = this.atlas.size;
    let signs = null;
    for (const [key, list] of this.cells) {
      const bucket = key.slice(0, key.indexOf('|'));
      if (bucket === 'sign') for (const g of list) {
        const { x, y, w, h } = g.userData.cell, a = g.attributes.uv;
        for (let i = 0; i < a.count; i++) a.setXY(i, (x + a.getX(i) * w) / A, 1 - (y + (1 - a.getY(i)) * h) / A);
      }
      const geometry = mergeGeometries(list.map((g) => { g.morphAttributes = {}; return g; }));
      for (const g of list) g.dispose();
      const mesh = new THREE.Mesh(geometry, bucket === 'sign' ? (signs ??= this._atlasMaterial()) : this.panes?.[bucket] || vertexMaterial(bucket === 'cloth')); // (panes: a set's own materials by the bucket's name, heliGlass)
      geometry.computeBoundingSphere();
      mesh.name = `${this.name} ${key}`;
      mesh.castShadow = bucket !== 'sign' && !this.panes?.[bucket]?.transparent; mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    this.cells.clear();
    this._runningClocks();
    // (the people by the cell too, fewer of them on a phone)
    const cells = new Map();
    this.crowd.forEach((p, i) => {
      if (QUALITY.mobile && !p.keep && i % 3) return;
      const hours = p.hours || this.hours, k = `${Math.floor(p.x / this.crowdCell)}|${Math.floor(p.z / this.crowdCell)}|${hours}`;
      if (!cells.has(k)) cells.set(k, { hours, list: [] });
      cells.get(k).list.push(p);
    });
    this.crowds = [...cells.values()].flatMap(({ hours, list }) => crowdMeshes(list, `${this.name} people`).map((m) => { m.userData.hours = hours; return m; }));
    for (const m of this.crowds) this.group.add(m);
    if (this.crowds.length) { this.live = new LivePeople(this); this.group.add(this.live.group); }
    return this;
  }

  /** What an event's module hands to js/event-world.js */
  part(extra = {}) {
    this.build();
    liftColliders(this.colliders);
    return { group: this.group, colliders: this.colliders, live: this.live, update: (dt, ctx) => this.update(dt, ctx), release: () => this.live?.release(), dispose: () => this.dispose(), ...extra };
  }

  update(dt, ctx) {
    const c = ctx.camera;
    if (c && (this.lookIn = (this.lookIn || 0) - dt) <= 0) {
      this.lookIn = 0.3;
      for (const m of this.group.children) {
        const s = m.isInstancedMesh ? m.boundingSphere : m.geometry?.boundingSphere;
        if (s && m.isMesh) m.visible = during(m.userData.hours, (ctx.minute ?? 720) / 60) && Math.hypot(s.center.x - c.x, s.center.y - c.y, s.center.z - c.z) - s.radius < (m.isInstancedMesh ? PEOPLE_FAR : FAR);
      }
    }
    this.live?.update(dt, ctx, (p) => during(p.hours || this.hours, (ctx.minute ?? 720) / 60));
    for (const f of this.updates) f(dt, ctx);
  }

  dispose() { for (const f of this.disposals) f(); this.disposals.length = this.updates.length = 0; }
}

/** Lettering for a sign: { text, sub, bg, fg, font, border, weight } */
export function lettering(g, W, H, { text = '', sub = '', bg = '#fff', fg = '#111', font = 'Helvetica, Arial, sans-serif', border = null, weight = 800, align = 'center', pad = 0.08 }) {
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
  if (border) { g.strokeStyle = border; g.lineWidth = Math.max(2, H * 0.04); g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth); }
  const lines = String(text).split('\n'), all = sub ? lines.length + 0.62 : lines.length, room = H * (1 - 2 * pad) / all;
  let size = room * 0.92;
  g.font = `${weight} ${size}px ${font}`;
  const wide = Math.max(...lines.map((l) => g.measureText(l).width));
  if (wide > W * (1 - 2 * pad)) size *= W * (1 - 2 * pad) / wide;
  g.fillStyle = fg; g.textAlign = align; g.textBaseline = 'middle';
  const x = align === 'left' ? W * pad : W / 2;
  let y = H / 2 - (all - 1) * room / 2;
  g.font = `${weight} ${size}px ${font}`;
  for (const l of lines) { g.fillText(l, x, y); y += room; }
  if (sub) { let s = room * 0.42; g.font = `600 ${s}px ${font}`; const w = g.measureText(sub).width; if (w > W * (1 - 2 * pad)) { s *= W * (1 - 2 * pad) / w; g.font = `600 ${s}px ${font}`; } g.fillText(sub, x, y - room * 0.2); }
}

// --- What stands about -----------------------------------------------------------------------------------------------------
const WHITE = 0xeef0ef, ALU = 0xaeb4b8, STEEL = 0x8b9196, WOOD = 0xb28a5a, DARKWOOD = 0x6b4c31, BLACK = 0x191b1e;
export const PAINT = { WHITE, ALU, STEEL, WOOD, DARKWOOD, BLACK };

/** The pieces [from, to] of a wall from -h to h that its doors [{ at, w }] leave standing */
export function betweenDoors(h, doors) {
  const out = [];
  let z = -h;
  for (const d of [...doors].sort((p, q) => p.at - q.at)) { const a = Math.max(-h, d.at - d.w / 2); if (a > z + 0.01) out.push([z, a]); z = Math.max(z, Math.min(h, d.at + d.w / 2)); }
  if (z < h - 0.01) out.push([z, h]);
  return out;
}
/** A frame tent w × l (gable at ±l/2): walls `eave` high, the ridge `ridge`; `open`: the sides without walls ('front' +z, 'back', 'left' +x, 'right'); `doors`
 *  [{ side, at, w, h }]: holes in them (`at` along x or z); `bay` m between its frames; `windows` clear panels in the long walls */
export function tent(f, { w = 10, l = 15, eave = 3, ridge = 5, hex = WHITE, wall = hex, glow = 0.35, open = [], doors = [], bay = 5, windows = false, solid = true, floor = null, floorGlow = 0 } = {}) {
  const a = w / 2, b = l / 2, n = Math.max(1, Math.round(l / bay)), E = 0.25;
  for (const s of [-1, 1]) f.face([[s * (a + E), eave - 0.1, -b], [s * (a + E), eave - 0.1, b], [0, ridge, b], [0, ridge, -b]], hex, { glow });
  for (const [name, half, at, step] of [['left', b, (q, y) => [a, y, q], l / n], ['right', b, (q, y) => [-a, y, q], l / n], ['front', a, (q, y) => [q, y, b], w], ['back', a, (q, y) => [q, y, -b], w]]) {
    const long = name === 'left' || name === 'right', mine = doors.filter((d) => d.side === name);
    if (!long) f.face([[-a, eave, name === 'front' ? b : -b], [a, eave, name === 'front' ? b : -b], [0, ridge, name === 'front' ? b : -b]], wall, { glow });
    if (open.includes(name)) continue;
    const panel = (q0, q1, y0, y1, colour = wall, g = glow) => f.face([at(q0, y0), at(q1, y0), at(q1, y1), at(q0, y1)], colour, { glow: g });
    for (const [q0, q1] of betweenDoors(half, mine)) {
      if (!windows || !long) panel(q0, q1, -0.6, eave);
      else {
        panel(q0, q1, -0.6, 0.9); panel(q0, q1, eave - 0.5, eave);
        const m = Math.max(1, Math.round((q1 - q0) / step)), u = (q1 - q0) / m;
        for (let i = 0; i < m; i++) { const z = q0 + i * u; panel(z, z + 0.3, 0.9, eave - 0.5); panel(z + u - 0.3, z + u, 0.9, eave - 0.5); panel(z + 0.3, z + u - 0.3, 0.9, eave - 0.5, 0x9fb4bd, Math.min(1, glow * 2.4)); }
      }
      if (solid) { const mid = (q0 + q1) / 2, [x, , z] = at(mid, 0); f.solid(long ? 0.25 : q1 - q0, eave, long ? q1 - q0 : 0.25, x, z); }
    }
    for (const d of mine) if ((d.h ?? 2.3) < eave) panel(d.at - d.w / 2, d.at + d.w / 2, d.h ?? 2.3, eave);
  }
  for (let i = 0; i <= n; i++) {
    const z = -b + l * i / n;
    for (const s of [-1, 1]) { f.box(0.12, eave, 0.12, s * (a - 0.08), 0, z, ALU, { glow: glow * 0.6 }); f.rod([s * (a - 0.08), eave, z], [0, ridge - 0.08, z], 0.05, ALU, { glow: glow * 0.6 }); }
  }
  if (floor !== null) f.carpet(w, l, floor, { glow: floorGlow, lift: 0.12 });
  return f;
}

/** A pagoda tent s × s: a tall concave point on four posts */
export function pagoda(f, { s = 5, eave = 2.4, peak = 4.6, hex = WHITE, wall = null, open = ['front'], glow = 0.35, solid = !!wall } = {}) {
  const a = s / 2, k = 0.42, mid = eave + (peak - eave) * 0.3;
  const ring = [[-a, a], [a, a], [a, -a], [-a, -a]];
  ring.forEach(([x0, z0], i) => {
    const [x1, z1] = ring[(i + 1) % 4], side = ['front', 'left', 'back', 'right'][i];
    f.face([[x0, eave, z0], [x1, eave, z1], [x1 * k, mid, z1 * k], [x0 * k, mid, z0 * k]], hex, { glow });
    f.face([[x0 * k, mid, z0 * k], [x1 * k, mid, z1 * k], [0, peak, 0]], hex, { glow });
    f.face([[x0, eave - 0.28, z0], [x1, eave - 0.28, z1], [x1, eave, z1], [x0, eave, z0]], hex, { glow });
    f.box(0.08, eave, 0.08, x0 * 0.98, 0, z0 * 0.98, ALU);
    if (wall !== null && !open.includes(side)) f.face([[x0, 0, z0], [x1, 0, z1], [x1, eave, z1], [x0, eave, z0]], wall, { glow });
  });
  f.rod([0, peak - 0.1, 0], [0, peak + 0.35, 0], 0.03, ALU);
  if (solid) { if (!open.includes('back')) f.solid(s, eave, 0.2, 0, -a); if (!open.includes('left')) f.solid(0.2, eave, s, a, 0); if (!open.includes('right')) f.solid(0.2, eave, s, -a, 0); }
  return f;
}

/** A timber market stall w wide, its counter to +z, a sign over it */
export function stall(f, { w = 3.2, d = 2.2, hex = WOOD, roof = DARKWOOD, sign = null, snow = f.set.winter, lamps = true, keeper = true } = {}) {
  const a = w / 2, b = d / 2, H = 2.25;
  f.box(w, 0.08, d, 0, 0, 0, DARKWOOD);
  f.box(w, H, 0.06, 0, 0, -b, hex);
  for (const s of [-1, 1]) { f.box(0.06, H, d, s * a, 0, 0, hex); f.box(0.09, H, 0.09, s * a, 0, b, DARKWOOD); }
  f.box(w, 1, 0.07, 0, 0, b, hex); f.box(w + 0.1, 0.05, 0.5, 0, 1, b + 0.1, DARKWOOD);
  f.box(w - 0.1, 0.28, 0.05, 0, H - 0.28, b, hex);
  const R = 0.35, top = H + 0.75;
  for (const s of [-1, 1]) {
    const o = [[s * (a + R), H - 0.12, -b - R], [s * (a + R), H - 0.12, b + R + 0.2], [0, top, b + R + 0.2], [0, top, -b - R]];
    f.face(o, roof);
    if (snow) f.face(o.map(([x, y, z]) => [x * 0.97, y + 0.14, z * 0.98]), 0xf4f7fa);
  }
  for (const z of [b, -b]) f.face([[-a, H, z], [a, H, z], [0, top, z]], hex);
  if (snow) f.box(w + 0.6, 0.1, 0.03, 0, H - 0.05, b + R + 0.18, 0xf4f7fa);
  if (sign) f.sign(w * 0.86, 0.42, 0, H + 0.12, b + 0.06, sign, { glow: 0.9 });
  if (lamps) for (let i = 0; i <= 6; i++) f.ball(0.045, -a + w * i / 6, H - 0.2, b + 0.22, 0xffd9a0, { glow: 1, seg: 6, rings: 4 });
  f.box(w - 0.3, 0.03, 0.02, 0, H - 0.4, b - 0.3, 0xffe2b5, { glow: 1 });
  for (let i = 0; i < 4; i++) f.box(0.26, 0.2, 0.22, -a + 0.45 + i * (w - 0.9) / 3, 1.05, b - 0.12, [0xb4482f, 0xd8c9a3, 0x7d8a4c, 0x8c5a2f][i]);
  if (keeper) f.person(0.2, -0.2, 0, { kind: f.set.people, y: 0.08, keep: true });
  f.solid(w, 2.4, d, 0, 0);
  return f;
}

/** A 20-foot container (or `l`), its long side to ±x */
export function container(f, { l = 6.06, h = 2.6, w = 2.44, hex = 0xd9dcde, y = 0, windows = 0, door = false, solid = true, glow = 0.9 } = {}) {
  f.box(l, h, w, 0, y, 0, hex);
  for (const s of [-1, 1]) for (let i = 0; i < Math.round(l / 0.45); i++) f.box(0.12, h - 0.35, 0.05, -l / 2 + 0.3 + i * 0.45, y + 0.17, s * w / 2, hex);
  for (const x of [-1, 1]) for (const z of [-1, 1]) f.box(0.17, h, 0.17, x * (l / 2 - 0.07), y, z * (w / 2 - 0.07), STEEL);
  for (let i = 0; i < windows; i++) { const x = -l / 2 + l * (i + 1) / (windows + 1); f.box(1.3, 1.05, 0.06, x, y + 1.05, w / 2 + 0.03, WHITE); f.box(1.14, 0.89, 0.04, x, y + 1.13, w / 2 + 0.06, 0xffe7bd, { glow }); }
  if (door) { f.box(0.95, 2.05, 0.06, l / 2 - 0.8, y + 0.08, w / 2 + 0.04, 0x8f969b); f.box(0.06, 0.14, 0.08, l / 2 - 1.18, y + 1.02, w / 2 + 0.08, BLACK); }
  if (solid) f.solid(l, h, w, 0, 0, { y });
  return f;
}

/** Crowd barriers along a line of points [[x, z] …] in the world: 2.5 m lengths of galvanised steel, a banner on them if given */
export function barriers(set, line, { banner = null, both = false, solid = true, gap = null, hex = ALU } = {}) {
  walk(line, 2.5, (x, z, yaw, k) => {
    if (gap?.(k, x, z)) return;
    const f = set.at(x, z, yaw + Math.PI / 2);
    f.rod([-1.2, 1.08, 0], [1.2, 1.08, 0], 0.02, hex); f.rod([-1.2, 0.18, 0], [1.2, 0.18, 0], 0.02, hex);
    for (const s of [-1, 1]) { f.rod([s * 1.2, 0.02, 0], [s * 1.2, 1.08, 0], 0.02, hex); f.box(0.05, 0.03, 0.6, s * 0.85, 0, 0, hex); }
    if (!banner) for (let i = 1; i < 12; i++) f.rod([-1.2 + i * 0.2, 0.18, 0], [-1.2 + i * 0.2, 1.08, 0], 0.008, hex, { seg: 4 });
    else { const art = Array.isArray(banner) ? banner[k % banner.length] : banner; f.sign(2.4, 0.84, 0, 0.63, 0.035, art, { glow: 0.15, both }); if (!both) f.box(2.4, 0.84, 0.01, 0, 0.21, 0.015, 0xdfe3e5); }
    if (solid) f.solid(2.5, 1.1, 0.16, 0, 0);
  });
}

/** A mesh fence 2 m high on concrete feet along a line of the world; `screen`: covered with cloth of that colour */
export function fence(set, line, { h = 2, screen = null, solid = true, gap = null, feet = 0x9a9c98 } = {}) {
  walk(line, 3.5, (x, z, yaw, k) => {
    if (gap?.(k, x, z)) return;
    const f = set.at(x, z, yaw + Math.PI / 2);
    for (const s of [-1, 1]) { f.rod([s * 1.7, 0.05, 0], [s * 1.7, h, 0], 0.024, ALU); f.box(0.24, 0.14, 0.7, s * 1.74, 0, 0, feet); }
    for (const y of [0.15, h / 2, h]) f.rod([-1.7, y, 0], [1.7, y, 0], 0.016, ALU);
    if (screen !== null) f.face([[-1.7, 0.15, 0.02], [1.7, 0.15, 0.02], [1.7, h, 0.02], [-1.7, h, 0.02]], screen);
    else for (let i = 1; i < 14; i++) f.rod([-1.7 + i * 0.243, 0.15, 0], [-1.7 + i * 0.243, h, 0], 0.006, ALU, { seg: 3 });
    if (solid) f.solid(3.5, h, 0.16, 0, 0);
  });
}

/** Steps along a line [[x, z] …]: fn(x, z, yaw of the way, index) at the middle of every piece `step` long */
export function walk(line, step, fn) {
  let k = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / step)), yaw = Math.atan2(bx - ax, bz - az);
    for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; fn(ax + (bx - ax) * t, az + (bz - az) * t, yaw, k++); }
  }
}

/** A flag on a pole; art: { key, draw } or a colour; `w` × `h` */
export function flag(f, art, { pole = 6, w = 1.8, h = 1.2, banner = false } = {}) {
  f.cyl(0.05, 0.03, pole, 0, 0, 0, 0xdfe3e5, { seg: 8 });
  f.ball(0.06, 0, pole, 0, 0xd8b13c, { seg: 6, rings: 4 });
  if (typeof art === 'number') f.put(new THREE.PlaneGeometry(w, h, 6, 2).translate(w / 2, 0, 0), art, 0.04, pole - h / 2 - 0.1, 0, { bucket: 'cloth', wave: (x) => x });
  else { const cell = f.set.art(art, w, h); for (const s of [0, Math.PI]) { const g = new THREE.PlaneGeometry(w, h, 6, 1); g.userData.cell = cell; f.put(g, 0xffffff, 0.04 + w / 2, pole - h / 2 - 0.1, s ? -0.01 : 0.01, { yaw: s, bucket: 'sign', glow: 0.1, wave: (x) => (s ? x - w / 2 : x + w / 2) }); } if (banner) f.rod([0, pole - 0.08, 0], [w, pole - 0.08, 0], 0.02, ALU); }
  return f;
}

/** A stage w × d, its front to +z: deck, roof on trusses, back wall, loudspeakers, a row of lamps */
export function stage(f, { w = 10, d = 7, deck = 1.1, h = 5.5, roof = 0x22262b, back = 0x14171b, screen = null, wide = 0.7 } = {}) {
  const a = w / 2, b = d / 2;
  f.box(w, 0.12, d, 0, deck - 0.12, 0, 0x3a3532); f.box(w, deck - 0.12, 0.05, 0, 0, b, BLACK);
  for (const s of [-1, 1]) f.box(0.05, deck - 0.12, d, s * a, 0, 0, BLACK);
  for (const x of [-1, 1]) for (const z of [-1, 1]) truss(f, [x * a, 0, z * b], [x * a, h, z * b]);
  for (const z of [-1, 1]) truss(f, [-a, h, z * b], [a, h, z * b]);
  for (const x of [-1, 1]) truss(f, [x * a, h, -b], [x * a, h, b]);
  f.face([[-a - 0.4, h + 0.25, b + 0.6], [a + 0.4, h + 0.25, b + 0.6], [a + 0.4, h + 0.9, -b - 0.3], [-a - 0.4, h + 0.9, -b - 0.3]], roof);
  f.face([[-a, deck, -b], [a, deck, -b], [a, h, -b], [-a, h, -b]], back);
  if (screen) f.sign(w * wide, w * wide * 0.42, 0, h - 0.35 - w * wide * 0.21, -b + 0.08, screen, { glow: 2 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) f.box(0.85, 0.4, 0.6, s * (a + 0.75), h - 0.8 - i * 0.43, b - 0.1, BLACK, { pitch: i * 0.07 });
  for (const s of [-1, 1]) f.box(0.8, 0.95, 0.8, s * (a + 0.75), 0, b - 0.1, BLACK);
  for (let i = 0; i < Math.round(w); i++) f.cyl(0.11, 0.13, 0.26, -a + 0.5 + i * (w - 1) / Math.max(1, Math.round(w) - 1), h - 0.35, b - 0.1, [0xff5a3c, 0x3fa7ff, 0xffd24a, 0xb46bff][i % 4], { glow: 1.6, seg: 8, pitch: 0.5 });
  f.solid(w, deck, d, 0, 0); f.solid(w, h - deck, 0.3, 0, -b, { y: deck });
  return f;
}
/** A lattice girder of aluminium from a to b */
export function truss(f, a, b, { s = 0.3, r = 0.022 } = {}) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), up = Math.abs(d[1]) > L * 0.7, k = s / 2, flat = Math.hypot(d[0], d[2]) || 1;
  const u = up ? [k, 0, 0] : [0, k, 0], v = up ? [0, 0, k] : [-d[2] / flat * k, 0, d[0] / flat * k];
  const at = (t, i, j) => [a[0] + d[0] * t + u[0] * i + v[0] * j, a[1] + d[1] * t + u[1] * i + v[1] * j, a[2] + d[2] * t + u[2] * i + v[2] * j];
  const n = Math.max(1, Math.round(L / 0.75));
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) f.rod(at(0, i, j), at(1, i, j), r, 0xc6ccd0, { seg: 4 });
  for (let q = 0; q < n; q++) { const o = q % 2 ? 1 : -1; for (const j of [-1, 1]) f.rod(at(q / n, -o, j), at((q + 1) / n, o, j), r * 0.6, 0xc6ccd0, { seg: 3 }); }
}

/** Rows of benches on steps, looking to +z: w wide, `rows` deep, people on them at `full` (0–1) */
export function grandstand(f, { w = 15, rows = 6, rise = 0.4, depth = 0.8, hex = 0x9aa0a4, full = 0.8, roof = false, kind = undefined, poses = ['bench', 'clap', 'cheer'] } = {}) {
  for (let i = 0; i < rows; i++) {
    const y = 0.35 + i * rise, z = -i * depth;
    f.box(w, 0.06, depth, 0, y - 0.06, z, hex); f.box(w, rise - 0.06, 0.03, 0, y - rise, z + depth / 2, 0x6d7377); f.box(w, 0.05, 0.28, 0, y + 0.41, z - 0.12, WOOD);
    for (let x = -w / 2 + 0.4; x < w / 2 - 0.3; x += 0.62) if (f.set.rand() < full) {
      const pose = f.set.rand() < 0.6 ? poses[0] : poses[1 + Math.floor(f.set.rand() * (poses.length - 1))], up = pose !== 'bench';
      f.person(x, z + (up ? 0.2 : -0.08), (f.set.rand() - 0.5) * 0.3, { kind, pose, y, jump: up ? 0.05 : 0, beat: 5 + f.set.rand() * 2 });
    }
  }
  const H = 0.35 + rows * rise, B = -(rows - 0.5) * depth;
  f.rod([-w / 2, H + 0.7, B], [w / 2, H + 0.7, B], 0.025, ALU);
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / Math.ceil(w / 2.5)) { f.rod([x, 0, B], [x, H + 0.7, B], 0.03, ALU); f.rod([x, 0, B], [x, 0.35, depth / 2], 0.025, ALU); if (roof) { f.rod([x, H, B], [x, H + 2.6, B], 0.04, ALU); f.rod([x, H + 2.6, B], [x, H + 3, 0.8], 0.04, ALU); } }
  if (roof) f.face([[-w / 2, H + 3.05, 0.9], [w / 2, H + 3.05, 0.9], [w / 2, H + 2.65, B - 0.3], [-w / 2, H + 2.65, B - 0.3]], WHITE, { glow: 0.2 });
  f.solid(w, H, rows * depth, 0, -(rows - 1) * depth / 2);
  return f;
}

/** An arch over a road w wide, facing ±z: `inflated` (a tube) or a truss with a banner; art on the beam */
export function arch(f, art, { w = 9, h = 5.2, inflated = false, hex = 0xd22b2b, beam = 1.3, glow = 0.6 } = {}) {
  const a = w / 2;
  if (inflated) {
    const curve = new THREE.CatmullRomCurve3([[-a, 0], [-a, h * 0.62], [-a * 0.72, h], [a * 0.72, h], [a, h * 0.62], [a, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.25);
    f.put(new THREE.TubeGeometry(curve, 40, 0.55, 12, false), hex, 0, 0, 0);
    if (art) f.sign(w * 0.66, 0.85, 0, h, 0.57, art, { glow }).sign(w * 0.66, 0.85, 0, h, -0.57, art, { glow, yaw: Math.PI });
  } else {
    for (const s of [-1, 1]) { truss(f, [s * a, 0, -0.45], [s * a, h, -0.45], { s: 0.4 }); truss(f, [s * a, 0, 0.45], [s * a, h, 0.45], { s: 0.4 }); f.box(1.1, 0.35, 1.7, s * a, 0, 0, 0x4a4e52); }
    f.box(w + 0.9, beam, 1, 0, h - beam, 0, hex);
    if (art) f.sign(w + 0.8, beam * 0.94, 0, h - beam / 2, 0.515, art, { glow }).sign(w + 0.8, beam * 0.94, 0, h - beam / 2, -0.515, art, { glow, yaw: Math.PI });
  }
  for (const s of [-1, 1]) f.solid(1, h, 1.4, s * a, 0);
  return f;
}

/** A beer table with its two benches, along x; `n` people at it */
export function beerTable(f, { n = 4, l = 2.2, top = 0xd29a45, kind = undefined, mugs = true, solid = true, glow = 0 } = {}) {
  f.box(l, 0.04, 0.55, 0, 0.74, 0, top, { glow });
  for (const s of [-1, 1]) { f.box(l, 0.04, 0.26, 0, 0.44, s * 0.62, top, { glow }); for (const x of [-0.8, 0.8]) f.box(0.04, 0.44, 0.24, x, 0, s * 0.62, 0x2f5a3c); }
  for (const x of [-0.8, 0.8]) f.box(0.05, 0.74, 0.5, x, 0, 0, 0x2f5a3c);
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, x = -l / 2 + 0.38 + Math.floor(i / 2) * 0.62 + (f.set.rand() - 0.5) * 0.12;
    if (x > l / 2 - 0.2) break;
    f.person(x, s * 0.62, s > 0 ? Math.PI : 0, { pose: 'bench', y: 0, kind });
    if (mugs) { f.cyl(0.04, 0.045, 0.13, x + 0.12, 0.78, s * 0.15, 0xe3a62c, { seg: 7 }); f.cyl(0.046, 0.046, 0.03, x + 0.12, 0.91, s * 0.15, 0xf8f4e6, { seg: 7 }); }
  }
  if (solid) f.solid(l, 0.8, 1.5, 0, 0);
  return f;
}

/** A bar table with people round it */
export function barTable(f, { n = 3, kind = undefined, cloth = null, pose = 'drink' } = {}) {
  f.cyl(0.3, 0.26, 0.04, 0, 0, 0, STEEL); f.cyl(0.035, 0.035, 1.08, 0, 0, 0, STEEL, { seg: 6 }); f.cyl(0.38, 0.38, 0.04, 0, 1.08, 0, cloth ?? WOOD, { seg: 16 });
  if (cloth !== null) f.cyl(0.2, 0.37, 1.06, 0, 0.02, 0, cloth, { seg: 12, open: true, bucket: 'cloth' });
  const turn = f.set.rand() * 6.28;
  for (let i = 0; i < n; i++) { const a = turn + i * 6.28 / n, r = 0.72; f.person(Math.sin(a) * r, Math.cos(a) * r, a + Math.PI, { pose: f.set.rand() < 0.6 ? pose : 'stand', kind }); f.cyl(0.035, 0.04, 0.12, Math.sin(a) * 0.24, 1.12, Math.cos(a) * 0.24, 0xe3a62c, { seg: 6 }); }
  f.solid(0.6, 1.1, 0.6, 0, 0);
  return f;
}

/** A gas heater with its hood glowing */
export function heater(f) {
  f.cyl(0.24, 0.24, 0.8, 0, 0, 0, 0xb9bfc3); f.cyl(0.035, 0.035, 1.3, 0, 0.8, 0, 0xb9bfc3, { seg: 6 }); f.cyl(0.1, 0.12, 0.26, 0, 1.95, 0, 0xff7a33, { glow: 1.5 }); f.cyl(0.45, 0.06, 0.16, 0, 2.22, 0, 0xc7ccd0);
  return f;
}

/** A string of lamps between two points of the world a, b ([x, y, z], y over the sea of the world), `sag` m deep */
export function lampString(set, a, b, { sag = 0.8, step = 0.8, colours = [0xffdfa8], r = 0.045, lantern = false } = {}) {
  const f = set.at(a[0], a[2], 0, 0), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(L / step));
  const p = (t) => [(b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), (b[2] - a[2]) * t];
  for (let i = 0; i < n; i++) {
    f.rod(p(i / n), p((i + 1) / n), 0.008, 0x23262a, { seg: 3 });
    const q = p((i + 0.5) / n), hex = colours[i % colours.length];
    if (lantern) f.ball(r, q[0], q[1] - r - 0.04, q[2], hex, { glow: 0.9, seg: 9, rings: 6 }); else f.ball(r, q[0], q[1] - 0.06, q[2], hex, { glow: 1, seg: 6, rings: 4 });
  }
}

/** A big screen on a truss, facing +z */
export function screen(f, art, { w = 6, h = 3.4, y = 2.2 } = {}) {
  for (const s of [-1, 1]) truss(f, [s * (w / 2 + 0.25), 0, -0.2], [s * (w / 2 + 0.25), y + h + 0.3, -0.2]);
  f.box(w + 0.2, h + 0.2, 0.18, 0, y - 0.1, -0.15, BLACK);
  f.sign(w, h, 0, y + h / 2, -0.05, art, { glow: 2.1 });
  f.solid(w + 0.8, y + h, 0.5, 0, -0.2);
  return f;
}

/** A loose crowd over a patch w × d looking to +z: n people */
export function standing(f, n, w, d, { kind = undefined, poses = ['stand', 'drink', 'clap'], jump = 0, beat = 2, yaw = 0, turn = 0.5, clear = null } = {}) {
  const spots = [];
  for (let tries = 0; spots.length < n && tries < n * 12; tries++) {
    const x = (f.set.rand() - 0.5) * w, z = (f.set.rand() - 0.5) * d;
    if (spots.some((s) => Math.hypot(s[0] - x, s[1] - z) < 0.55) || clear?.(x, z)) continue;
    spots.push([x, z]);
    f.person(x, z, yaw + (f.set.rand() - 0.5) * 2 * turn, { kind, pose: poses[Math.floor(f.set.rand() * poses.length)], jump: jump * (0.4 + f.set.rand() * 0.6), beat: beat * (0.9 + f.set.rand() * 0.2) });
  }
  return f;
}

/** A lorry or trailer (television, kitchen, team bus): `l` m, its long side to ±x */
export function truck(f, { l = 9, h = 3.4, w = 2.5, hex = WHITE, stripe = null, cab = true, art = null } = {}) {
  const y = 0.55, box = cab ? l - 2.2 : l;
  f.box(box, h - y, w, cab ? -1.1 : 0, y, 0, hex);
  if (stripe !== null) f.box(box + 0.01, 0.35, w + 0.02, cab ? -1.1 : 0, y + 0.5, 0, stripe);
  if (cab) { f.box(1.9, h - y - 0.7, w - 0.1, l / 2 - 0.95, y, 0, hex); f.box(0.08, 0.9, w - 0.4, l / 2, y + 0.95, 0, 0x20262c); for (const s of [-1, 1]) f.box(0.9, 0.7, 0.04, l / 2 - 0.9, y + 1.05, s * (w / 2 - 0.05), 0x20262c); }
  for (const x of [-l / 2 + 1.4, -l / 2 + 2.5, l / 2 - 1.1]) for (const s of [-1, 1]) f.put(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 14).rotateX(Math.PI / 2), 0x17181a, x, 0.48, s * (w / 2 - 0.16));
  if (art) for (const s of [0, Math.PI]) f.sign(box * 0.8, (h - y) * 0.42, cab ? -1.1 : 0, y + (h - y) * 0.62, (s ? -1 : 1) * (w / 2 + 0.03), art, { yaw: s, glow: 0.2 });
  f.solid(l, h, w, 0, 0);
  return f;
}

// --- Two-way traffic on a one-way street ------------------------------------------------------------------------------------------
const edgeOf = (g, W, H, pts, r) => { g.beginPath(); g.lineJoin = 'round'; pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * W, y * H)); g.closePath(); g.lineWidth = r * W; g.stroke(); g.fill(); };
/** Gegenverkehr (1.26 of the Signalisationsverordnung) on the white board of a temporary signal */
const TWO_WAY = { key: 'two-way', ppm: 150, draw(g, W, H) {
  g.fillStyle = '#f5f6f4'; g.fillRect(0, 0, W, H);
  const T = [[0.5, 0.1], [0.92, 0.66], [0.08, 0.66]];
  g.fillStyle = g.strokeStyle = '#c4161c'; edgeOf(g, W, H, T, 0.07);
  g.fillStyle = g.strokeStyle = '#f5f6f4'; edgeOf(g, W, H, [[0.5, 0.235], [0.79, 0.615], [0.21, 0.615]], 0.01);
  g.fillStyle = '#15171a';
  for (const [x, up] of [[0.42, false], [0.58, true]]) { // (they come down on the left, one goes up on the right)
    const y0 = 0.36, y1 = 0.59, tip = up ? y0 : y1, d = up ? 1 : -1;
    g.fillRect((x - 0.018) * W, (up ? y0 + 0.06 : y0 + 0.02) * H, 0.036 * W, (y1 - y0 - 0.08) * H);
    g.beginPath(); g.moveTo(x * W, tip * H); g.lineTo((x - 0.055) * W, (tip + d * 0.08) * H); g.lineTo((x + 0.055) * W, (tip + d * 0.08) * H); g.closePath(); g.fill();
  }
  g.font = `800 ${H * 0.115}px Helvetica, Arial, sans-serif`; g.fillText('Gegenverkehr', W / 2, H * 0.86, W * 0.9);
} };
/** Einfahrt verboten (2.02), buses excepted, as a temporary signal */
const NO_ENTRY = { key: 'no-entry-bus', ppm: 150, draw(g, W, H) {
  g.fillStyle = '#f5f6f4'; g.fillRect(0, 0, W, H); g.fillStyle = '#c4161c'; g.beginPath(); g.arc(W / 2, H * 0.38, W * 0.38, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.fillRect(W * 0.22, H * 0.325, W * 0.56, H * 0.11);
  g.fillStyle = '#15171a'; g.font = `800 ${H * 0.1}px Helvetica, Arial, sans-serif`; g.fillText('ausgenommen Bus', W / 2, H * 0.86, W * 0.9);
} };
/** Temporary signals beside a street 6.5 m wide: `at` [[x, z on its centreline, yaw of whoever is to read it] …] */
export function streetSignals(set, at, { noEntry = false } = {}) {
  // (they stand far apart: into the draws of a cell that is there already, rather than two draws for each of them)
  set.oneCell = [...set.cells.keys()].find((k) => k.startsWith('sign|') && set.cells.has(k.replace('sign', 'solid')))?.slice(5) ?? null;
  for (const [x, z, yaw] of at) {
    const f = set.at(x, z, yaw).at(-4.1, 0);
    for (const s of [-0.3, 0.3]) f.box(0.045, 2.35, 0.045, s, 0, 0, STEEL).box(0.28, 0.12, 0.7, s, 0, 0, 0x2b2d30);
    f.box(0.9, 1.05, 0.02, 0, 1.3, -0.03, 0xb9bec2).sign(0.88, 1.03, 0, 1.825, -0.05, noEntry ? NO_ENTRY : TWO_WAY, { yaw: Math.PI, glow: 0.5 });
    f.solid(0.8, 2.3, 0.4, 0, 0);
  }
  set.oneCell = null;
}
