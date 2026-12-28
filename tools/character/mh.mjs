// tools/character/mh.mjs
// Reading MakeHuman's graphical assets (CC0, https://github.com/makehumancommunity/makehuman, LICENSE.md section C) from
// tools/data/cache/makehuman: the base mesh, its targets (sparse offsets), the rig with its weights, and whatever is
// bound to the base mesh by an .mhclo file (clothes, hair, eyes, teeth, lashes).
// Lengths are MakeHuman's own (1 unit = 0.1 m), y up, the figure faces +z, its left at +x.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../data/cache/makehuman');
const read = (p) => fs.readFileSync(path.join(CACHE, p), 'utf8');

/** An .obj: { pos (flat), uv (flat), faces: [{ v: [...], t: [...], g: group }] } */
export function readObj(text) {
  const pos = [], uv = [], faces = [];
  let g = '';
  for (const line of text.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') pos.push(+p[1], +p[2], +p[3]);
    else if (p[0] === 'vt') uv.push(+p[1], +p[2]);
    else if (p[0] === 'g') g = p[1];
    else if (p[0] === 'f') {
      const v = [], t = [];
      for (const c of p.slice(1)) { const [a, b] = c.split('/'); v.push(+a - 1); t.push(b ? +b - 1 : -1); }
      faces.push({ v, t, g });
    }
  }
  return { pos: Float64Array.from(pos), uv: Float64Array.from(uv), faces };
}

let base = null;
export const baseMesh = () => (base ??= readObj(read('3dobjs/base.obj')));

const targets = new Map();
/** A target's sparse offsets: { index: [...], delta: flat }; '' lines and comments skipped */
export function target(file) {
  if (!targets.has(file)) {
    const index = [], delta = [];
    for (const line of read(file).split('\n')) {
      if (!line || line[0] === '#') continue;
      const p = line.trim().split(/\s+/);
      if (p.length < 4) continue;
      index.push(+p[0]); delta.push(+p[1], +p[2], +p[3]);
    }
    targets.set(file, { index, delta });
  }
  return targets.get(file);
}

/** The base mesh with targets added: { 'macrodetails/caucasian-male-young': 1, ... } (paths under targets/) */
export function shaped(weights, from = baseMesh().pos) {
  const p = Float64Array.from(from);
  for (const [name, w] of Object.entries(weights)) {
    if (!w) continue;
    const t = target(`targets/${name}.target`);
    for (let i = 0; i < t.index.length; i++) for (let k = 0; k < 3; k++) p[t.index[i] * 3 + k] += t.delta[i * 3 + k] * w;
  }
  return p;
}

/** The rig: { bones: Map name -> { parent, head: [vertices], tail: [vertices] }, weights: Map name -> [[vertex, w]] } */
export function rig() {
  const s = JSON.parse(read('rigs/default.mhskel')), w = JSON.parse(read('rigs/default_weights.mhw'));
  const bones = new Map();
  for (const [name, b] of Object.entries(s.bones)) bones.set(name, { parent: b.parent, head: s.joints[b.head], tail: s.joints[b.tail] });
  return { bones, weights: new Map(Object.entries(w.weights)) };
}
export function centre(p, verts) {
  const c = [0, 0, 0];
  for (const v of verts) for (let k = 0; k < 3; k++) c[k] += p[v * 3 + k] / verts.length;
  return c;
}

/** An .mhclo with its .obj: { name, obj, verts: [{ v: [a, b, c], w: [..], d: [..] }], scale, remove: Set(base vertices) } */
export function proxy(file) {
  const text = read(file), dir = path.dirname(file);
  const out = { name: path.basename(dir), verts: [], remove: new Set(), scale: [null, null, null], z: 0 };
  let mode = '';
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line[0] === '#') continue;
    const p = line.split(/\s+/);
    if (mode === 'verts' && /^-?\d/.test(p[0])) {
      if (p.length === 1) out.verts.push({ v: [+p[0], +p[0], +p[0]], w: [1, 0, 0], d: [0, 0, 0] });
      else out.verts.push({ v: p.slice(0, 3).map(Number), w: p.slice(3, 6).map(Number), d: p.slice(6, 9).map(Number) });
    } else if (p[0] === 'obj_file') out.obj = readObj(read(path.join(dir, p[1])));
    else if (/^[xyz]_scale$/.test(p[0])) out.scale['xyz'.indexOf(p[0][0])] = [+p[1], +p[2], +p[3]];
    else if (p[0] === 'z_depth') out.z = +p[1];
    else if (p[0] === 'material') out.material = path.join(dir, p[1]);
    else if (p[0] === 'verts') mode = 'verts';
    else if (p[0] === 'delete_verts') mode = 'delete';
    else if (mode === 'delete') {
      for (let i = 0; i < p.length; i++) {
        if (p[i + 1] === '-') { for (let v = +p[i]; v <= +p[i + 2]; v++) out.remove.add(v); i += 2; } else if (/^\d+$/.test(p[i])) out.remove.add(+p[i]);
      }
    }
  }
  return out;
}
/** Where a bound mesh's vertices lie on a shaped base mesh */
export function fit(px, p) {
  const s = px.scale.map((d, k) => (d ? Math.abs(p[d[0] * 3 + k] - p[d[1] * 3 + k]) / d[2] : 1));
  const out = new Float64Array(px.verts.length * 3);
  px.verts.forEach(({ v, w, d }, i) => { for (let k = 0; k < 3; k++) out[i * 3 + k] = p[v[0] * 3 + k] * w[0] + p[v[1] * 3 + k] * w[1] + p[v[2] * 3 + k] * w[2] + d[k] * s[k]; });
  return out;
}
/** ... and a base-vertex field (weights) carried over to them */
export function carry(px, get) { return px.verts.map(({ v, w }) => v.map((x, k) => [get(x), w[k]])); }

/** A diffuse texture's path from an .mhmat */
export function diffuse(material) {
  const m = /^\s*diffuseTexture\s+(\S+)/m.exec(read(material));
  return m ? path.join(CACHE, path.dirname(material), m[1]) : null;
}
