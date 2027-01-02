import * as THREE from 'three/webgpu';
import { attribute, texture, uniform, positionWorld, normalWorldGeometry, normalViewGeometry, cameraViewMatrix, normalize, property, dFdx, dFdy, vec2, vec3, float, mix, length, fwidth, mx_noise_float, smoothstep, dot, cameraPosition, vec4, Fn, If } from 'three/tsl';
import { snowyGround, isWinter, winter, woodsFloor, mountainGround } from './season.js';
import { orthoLevel, orthoScale, coversShown } from './ortho-levels.js';
import { QUALITY } from './quality.js';
import { releaseImageAfterUpload } from './gpu-memory.js';
import { groomedGround, groomedRoughness } from './groom-map.js';
import { groundCover } from './ground-kinds.js';
import { rockMap, ROCK_TILE } from './surface-textures.js';

// swisstopo SWISSIMAGE orthophotos (data/swissimage/, tools/fetch-swissimage.mjs): one WebP per terrain mesh chunk,
// reaching `margin` metres beyond it. The terrain chunks drape their own image; a swissBUILDINGS3D tile drapes its roofs
// with the image of the chunk under its centre. Images are mapped from above: u east, v north (the image's top row is
// its north edge, z0).

const INDEX_URL = new URL('../data/swissimage/index.json', import.meta.url);
// The finer images for Ultra (js/quality.js ULTRA): twice as sharp, 0.25 m low down to 1 m on the mountains, only where no ground cover
// is drawn in their place, so not in the town (tools/fine-ortho.mjs)
const HIRES_URL = new URL('../data/ortho-fine/index.json', import.meta.url);
let indexPromise = null, hiresPromise = null;

// The index ({ chunk, margin, tiles, byChunk }), or null when the orthophotos are missing
export function orthophotoIndex() {
  indexPromise ??= fetch(INDEX_URL)
    .then((res) => (res.ok ? res.json() : null))
    .then((index) => index && { ...index, byChunk: new Map(index.tiles.map((t) => [`${t.i0}/${t.j0}`, t])) })
    .catch(() => null);
  return indexPromise;
}

// The high-resolution index (same chunks and extents, sharper images), or null
export function hiresOrthophotoIndex() {
  if (!QUALITY.fineOrtho) return Promise.resolve(null);
  hiresPromise ??= fetch(HIRES_URL)
    .then((res) => (res.ok ? res.json() : null))
    .then((index) => index && { ...index, base: HIRES_URL, byChunk: new Map(index.tiles.map((t) => [`${t.i0}/${t.j0}`, t])) })
    .catch(() => null);
  return hiresPromise;
}

// The ground cover (data/ground-classes/, tools/classes-layer.mjs): where a chunk has it and QUALITY.groundClasses is on,
// the chunk near the camera is drawn from it (js/ground-kinds.js groundCover) instead of the photograph, whose small
// image stays for the distance. One picture holds a tile's three (loadCover below): one request and one decode, in the
// place of the photograph's.
const CLASSES_URL = new URL('../data/ground-classes/index.json', import.meta.url);
let classesPromise = null;
export function groundClassIndex() {
  if (!QUALITY.groundClasses) return Promise.resolve(null);
  classesPromise ??= fetch(CLASSES_URL)
    .then((res) => (res.ok ? res.json() : null))
    .then((index) => index && { ...index, byChunk: new Map(index.tiles.map((t) => [`${t.i0}/${t.j0}`, t])) })
    .catch(() => null);
  return classesPromise;
}
// The shader's stand-in where a chunk has none (filtered as the real ones are, see PLACEHOLDER below)
const CLASS_NONE = (() => {
  const t = new THREE.DataTexture(new Uint8Array([0, 128]), 1, 1, THREE.RGFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
})();

// The image whose chunk holds (x, z), or null
export function orthophotoAt(index, x, z) {
  const m = index.margin || 0;
  return index.tiles.find((t) => x >= t.x0 + m && x < t.x1 - m && z >= t.z0 + m && z < t.z1 - m) || null;
}

// Whether a box ({ min, max } in world coordinates) lies within an image, margin included
export const orthophotoCovers = (tile, box) => box.min.x >= tile.x0 && box.max.x <= tile.x1 && box.min.z >= tile.z0 && box.max.z <= tile.z1;

// --- Decoding ----------------------------------------------------------------------------------------------------------
// Images are fetched as blobs and decoded to ImageBitmaps, downscaled on decode where a smaller level will do (the
// image's extent stays: only its pixel count changes, so the uv holds for every level). A Texture owns its bitmap:
// dropping it disposes both.
async function fetchBlob(url) {
  // (a few retries: simple static servers drop a request now and then while the buildings stream in too)
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      return await res.blob();
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
}
const pixels = (tile) => [Math.round((tile.x1 - tile.x0) / tile.res), Math.round((tile.z1 - tile.z0) / tile.res)];
async function loadBitmap(url, size = null) {
  const blob = await fetchBlob(url);
  return createImageBitmap(blob, size ? { resizeWidth: size[0], resizeHeight: size[1], resizeQuality: 'medium' } : undefined);
}
// The same images at an eighth of their size, many on a sheet (data/swissimage-small/, tools/small-ortho.mjs): what the chunks
// far off show. The whole map's lie on some 30 sheets of 2 MB in all; fetched one by one in full they were 55 MB, which kept the
// houses round the start waiting. The last few sheets stay decoded, for their other chunks.
const SMALL_URL = new URL('../data/swissimage-small/index.json', import.meta.url), SHEETS_KEPT = QUALITY.mobile ? 2 : 12;
let smallPromise = null;
const smallIndex = () => (smallPromise ??= fetch(SMALL_URL).then((res) => (res.ok ? res.json() : null)).catch(() => null));
const sheets = new Map(); // file -> { bitmap (a promise), users }
async function fromSheet(file, x, y, w, h) {
  const sheet = sheets.get(file) || { bitmap: loadBitmap(new URL(file, SMALL_URL).href), users: 0 };
  sheets.delete(file); sheets.set(file, sheet); // (the last used at the end)
  sheet.users++;
  try {
    return await createImageBitmap(await sheet.bitmap, x, y, w, h);
  } catch (error) {
    if (sheets.get(file) === sheet) sheets.delete(file); // (asked for again the next time)
    throw error;
  } finally {
    sheet.users--;
    for (const [f, s] of sheets) {
      if (sheets.size <= SHEETS_KEPT) break;
      if (!s.users) { sheets.delete(f); s.bitmap.then((b) => b.close()).catch(() => { /* never came */ }); }
    }
  }
}
// The image of `tile` at `scale` of its size
async function tileBitmap(tile, base, scale) {
  const small = base === INDEX_URL && scale < 1 ? await smallIndex() : null, at = small?.scale === scale ? small.tiles[`${tile.i0}-${tile.j0}`] : null;
  if (at) {
    try { return await fromSheet(small.sheets[at[0]], ...at.slice(1)); } catch (error) { console.warn('[swissimage] sheet', small.sheets[at[0]], error); }
  }
  const [w, h] = pixels(tile);
  return loadBitmap(new URL(tile.f, base).href, scale < 1 ? [Math.max(16, Math.round(w * scale)), Math.max(16, Math.round(h * scale))] : null);
}
async function loadTexture(url, size = null) {
  const bitmap = await loadBitmap(url, size);
  if (!size || typeof OffscreenCanvas !== 'function') return bitmapTexture(bitmap);
  // (Safari keeps the whole decoded photograph behind a bitmap made smaller, until that is closed: 4 MB each, and these wait for
  // their first draw, the land behind the player for good. A copy has only its own pixels.)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  bitmap.close();
  return bitmapTexture(canvas.transferToImageBitmap());
}
// One image of several tiles (a chunk of more than one tile's size, js/quality.js terrainChunk): each tile drawn at its
// place over `rect` ({ x0, z0, x1, z1 }), `scale` of its full pixel size, the tiles' margins overdrawn by their
// neighbours (the same photo); the canvas gives its pixels up as the bitmap
async function loadComposed(tiles, rect, base, scale) {
  const res = Math.min(...tiles.map((t) => t.res)) / scale;
  const W = Math.max(16, Math.round((rect.x1 - rect.x0) / res)), H = Math.max(16, Math.round((rect.z1 - rect.z0) / res));
  const bitmaps = await Promise.all(tiles.map((t) => tileBitmap(t, base, scale)));
  const canvas = new OffscreenCanvas(W, H), ctx = canvas.getContext('2d');
  tiles.forEach((t, i) => {
    const x = (t.x0 - rect.x0) / res, y = (t.z0 - rect.z0) / res, w = (t.x1 - t.x0) / res, h = (t.z1 - t.z0) / res;
    ctx.drawImage(bitmaps[i], x, y, w, h);
    bitmaps[i].close();
  });
  return bitmapTexture(canvas.transferToImageBitmap());
}
// The ground cover of a chunk (its tiles' pictures `tiles`, over `rect`) at `scale` of its full size: { map, fields }.
// `map`: the natural ground's colour, as a chunk's photograph; `fields`: two bytes a pixel (how hard the ground is, and
// of what kind: js/ground-kinds.js groundCover), half a photograph's memory at the same size. A picture holds them one
// above the other, the first two in grey. Tile after tile, so that a phone holds one decoded picture at a time.
let scratch = null; // (the canvas a tile's two fields are read out of, one after the other; kept: every tile's is of one size)
async function loadCover(tiles, rect, base, tintRes, scale) {
  const res = Math.min(...tiles.map((t) => t.res)) / scale, tint = 2 / Math.max(scale, 0.5); // (m a pixel: 2, 4 on the phone)
  const W = Math.round((rect.x1 - rect.x0) / res), H = Math.round((rect.z1 - rect.z0) / res), data = new Uint8Array(W * H * 2);
  const colour = new OffscreenCanvas(Math.round((rect.x1 - rect.x0) / tint), Math.round((rect.z1 - rect.z0) / tint)), cc = colour.getContext('2d');
  for (const t of tiles) {
    const s = Math.round((t.x1 - t.x0) / t.res * scale), full = Math.round((t.x1 - t.x0) / t.res), tall = full * 2 + Math.round((t.x1 - t.x0) / tintRes);
    const bitmap = await loadBitmap(new URL(t.f, base).href, scale < 1 ? [s, Math.round(tall * scale)] : null);
    const x = Math.round((t.x0 - rect.x0) / res), y = Math.round((t.z0 - rect.z0) / res), w = Math.round((t.x1 - t.x0) / res), h = Math.round((t.z1 - t.z0) / res);
    // (towards a neighbour without its last 8 m, where the picture's three run into one another at their edges)
    const [west, east, north, south] = [t.x0 > rect.x0, t.x1 < rect.x1, t.z0 > rect.z0, t.z1 < rect.z1].map((inner) => (inner ? 8 : 0));
    if (!scratch || scratch.canvas.width !== w || scratch.canvas.height !== h) scratch = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
    for (const n of [0, 1]) {
      scratch.drawImage(bitmap, 0, n * s, s, s, 0, 0, w, h);
      const rgba = scratch.getImageData(0, 0, w, h).data;
      // (rows turned: the north edge lies at v = 1, as the photographs' does)
      const a = Math.round(west / res), b = w - Math.round(east / res);
      for (let j = Math.round(north / res); j < h - Math.round(south / res); j++) for (let i = (j * w + a) * 4, o = ((H - 1 - y - j) * W + x + a) * 2 + n, e = (j * w + b) * 4; i < e; i += 4, o += 2) data[o] = rgba[i];
    }
    const k = scale / tintRes, dw = t.x1 - t.x0 - west - east, dh = t.z1 - t.z0 - north - south;
    cc.drawImage(bitmap, west * k, 2 * s + north * k, dw * k, dh * k, (t.x0 + west - rect.x0) / tint, (t.z0 + north - rect.z0) / tint, dw / tint, dh / tint);
    bitmap.close();
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGFormat, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = 8; t.unpackAlignment = 1;
  t.needsUpdate = true;
  return { map: await bitmapTexture(colour.transferToImageBitmap()), fields: releaseImageAfterUpload(t) };
}
// (WebGL never turns an ImageBitmap over as it uploads it, WebGPU does: on the fallback the photographs lay mirrored,
// north for south, within their chunks; it gets them turned over already)
async function bitmapTexture(bitmap) {
  if (QUALITY.backend !== 'WebGPU') {
    const turned = await createImageBitmap(bitmap, { imageOrientation: 'flipY' });
    bitmap.close();
    bitmap = turned;
  }
  const texture = new THREE.Texture(bitmap);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return releaseImageAfterUpload(texture); // (the decoded bitmap is closed once on the GPU)
}
// (a second later: the frames already queued may still sample the old texture)
const drop = (texture) => { if (texture) setTimeout(() => { texture.dispose(); texture.image?.close?.(); }, 1000); };
// GPU bytes of a texture with its mipmaps (RGBA8, or the ground cover's two bytes a pixel)
const gpuBytes = (texture) => (texture?.image ? texture.image.width * texture.image.height * (texture.format === THREE.RGFormat ? 2 : 4) * 4 / 3 : 0);

// The roofs' copy of a chunk's image (js/swissbuildings3d.js): a quarter of its linear size, kept for good — up close
// the sharp roof atlases take over. `base`: the light index (the default) or another one.
const roofTextures = new Map();
export function orthophotoTexture(tile, base = INDEX_URL) {
  const key = `${base}|${tile.f}`;
  if (!roofTextures.has(key)) {
    const [w, h] = pixels(tile);
    roofTextures.set(key, loadTexture(new URL(tile.f, base).href, [Math.max(16, Math.round(w / 4)), Math.max(16, Math.round(h / 4))]));
  }
  return roofTextures.get(key);
}

// Sets `geometry`'s uv from its world x, z over `tile`'s image
export function setOrthophotoUV(geometry, tile) {
  const pos = geometry.attributes.position, uv = new Float32Array(pos.count * 2);
  const w = tile.x1 - tile.x0, d = tile.z1 - tile.z0;
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - tile.x0) / w;
    uv[i * 2 + 1] = 1 - (pos.getZ(i) - tile.z0) / d;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// One material for every terrain chunk, each drawing its own image: a reference node reads the chunk's
// mesh.userData.orthoMap per object (and a swapped image is picked up by the next frame, without recompiling). A
// material per chunk built its node graph and shader state once per chunk, ~0.6 MB of JavaScript each: ~350 MB over
// the 572 chunks.
// The image is mapped from above, from the chunk's userData.orthoRect ([x0, z0, 1 / width, 1 / depth] of its image):
// no uv attribute (a sixth of the terrain's vertex data).
// The stand-in is filtered as the images are: three.js builds the shader from the texture the node holds at that moment,
// and a DataTexture's default nearest filter made it fetch texels (WGSLNodeBuilder.isUnfilterable: textureLoad, level 0,
// no sampler) — every image read unfiltered and without its mipmaps, blocky up close (as the roofs, js/swissbuildings3d.js)
const PLACEHOLDER = (() => {
  const t = new THREE.DataTexture(new Uint8Array([98, 118, 74, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace; // (the shader decodes the colour as the texture it was built with says)
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
})();
let ground = null, groundAround = null;
// The ground in winter (season.js snowyGround), and the streams' banks (js/terrain.js BANK_NORMAL: their vertices' normals
// are shorter): steeper than the snow lies elsewhere, they stayed the summer's green; here the snow holds on them too, dead
// brown grass and dark stone showing through where it has slid off
function bankInWinter(base, ledges) {
  const bank = bankMark().mul(winter);
  const patch = mx_noise_float(positionWorld.mul(vec3(0.9, 1.6, 0.9))).mul(0.5).add(0.5), grit = mx_noise_float(positionWorld.mul(vec3(4.5, 7, 4.5))).mul(0.5).add(0.5);
  const dead = mix(vec3(0.085, 0.07, 0.048), vec3(0.19, 0.155, 0.1), grit);
  const slope = normalWorldGeometry.y.max(mix(float(0.42), float(0.86), smoothstep(0.24, 0.5, patch.mul(0.7).add(grit.mul(0.3)))));
  // (on a rock face the snow lies on the ledges)
  const face = normalWorldGeometry.y.add(ledges);
  return snowyGround(mix(base, dead, bank), { slope: mix(face, slope, bank) });
}
const bankMark = () => smoothstep(0.74, 0.62, length(attribute('normal', 'vec3')));
// Ground steeper than ~52 degrees, near the camera: the photograph, taken from above, is drawn out into long smears there
// (the gorge under the Wiesen viaduct). Rock in its place, a photographed cliff laid on from the side (js/surface-textures.js rockMap), a
// little in the aerial photo's brightness; the streams' banks, what is clearly green in the photo (in summer) and the cuts behind the
// houses of Davos stay as they are, and from 900 m on the photo does. Worked out on the steep pixels only. → the colour, and how much
// better (or worse) than its steepness the snow holds there: on the ledges. `rockTilt`: how the relief turns the ground's normal, in the
// world (read by the material's normalNode, so nothing before it may ask for normalWorld: the ground's own is normalWorldGeometry)
const rockTilt = property('vec3', 'rockTilt');
const rockFace = Fn(([base]) => {
  const out = vec4(base, 0).toVar(), p = positionWorld, n = normalWorldGeometry, up = n.y;
  rockTilt.assign(vec3(0));
  const town = smoothstep(2300, 1900, p.x.sub(300).abs()).mul(smoothstep(3000, 2600, p.z.add(900).abs())).mul(smoothstep(190, 130, p.y));
  const away = p.sub(cameraPosition).length().toVar(), there = smoothstep(900, 350, away).mul(float(1).sub(town)).toVar();
  // (the derivatives outside the branch: there the picture may only be read with them given)
  const at = p.div(ROCK_TILE).toVar(), dx = dFdx(at).toVar(), dy = dFdy(at).toVar();
  If(up.lessThan(0.72).and(there.greaterThan(0.01)), () => {
    const lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
    // (a bank is left alone but where the photo is black with shade)
    const bank = bankMark().mul(smoothstep(0.02, 0.06, lum).max(winter));
    const green = smoothstep(1.1, 1.35, base.g.div(base.r.max(0.002))).mul(smoothstep(0.06, 0.12, lum)).mul(float(1).sub(winter));
    // seen from the south (x, y) or from the east (z, y), the picture's rows running down
    const south = (v) => vec2(v.x, v.y.negate()), east = (v) => vec2(v.z, v.y.negate());
    // (the second size turned a little and shifted: blocks of a house's height, which alone are to be seen from afar)
    const large = (v) => vec2(v.x.mul(0.97).sub(v.y.mul(0.24)), v.x.mul(0.24).add(v.y.mul(0.97))).mul(0.29);
    const simple = QUALITY.simpleMaterials, far = smoothstep(20, 170, away), side = smoothstep(-0.14, 0.14, n.x.abs().sub(n.z.abs()));
    const read = (plane) => {
      const a = texture(rockMap, plane(at)).grad(plane(dx), plane(dy)).rgb.sub(0.5), b = texture(rockMap, large(plane(at)).add(0.37)).grad(large(plane(dx)), large(plane(dy))).rgb.sub(0.5);
      return a.mul(mix(float(0.85), float(0.35), far)).add(b.mul(mix(float(0.45), float(0.95), far)));
    };
    const s = mix(read(south), read(east), side).toVar(), along = mix(vec3(1, 0, 0), vec3(0, 0, 1), side);
    const tilt = along.mul(s.g).add(vec3(0, s.b, 0)).mul(2);
    // (the phone: no noise and no normal, the relief lit from above)
    const r = simple ? s.r.add(s.b.mul(0.5)) : s.r, broad = simple ? float(0.5) : mx_noise_float(p.mul(vec3(0.05, 0.09, 0.05))).mul(0.5).add(0.5);
    // (lighter and darker parts of a large wall, on which the picture would show repeating; drawn out downwards, as the water runs)
    const wide = simple ? float(1) : mx_noise_float(p.mul(vec3(0.021, 0.008, 0.021)).add(3.1)).mul(0.62).add(1);
    const ledge = tilt.y.mul(0.55).add(0.42).clamp(0, 1);
    let face = mix(vec3(0.125, 0.121, 0.112), vec3(0.158, 0.143, 0.117), broad).mul(r.mul(2).add(1).clamp(0.12, 1.9));
    face = face.mul(mix(float(0.8), float(1.2), smoothstep(0.02, 0.25, lum))).mul(wide);
    // (grass and moss hold on the ledges, the more the less steep)
    const grown = smoothstep(0.5, 0.7, ledge.add(broad.sub(0.5).mul(0.35))).mul(smoothstep(0.25, 0.55, up)).mul(0.75).mul(float(1).sub(winter));
    face = mix(face, mix(vec3(0.048, 0.058, 0.026), vec3(0.09, 0.106, 0.043), r.add(0.5)), grown);
    const rock = smoothstep(0.64, 0.5, up.add(r.mul(0.2))).mul(there).mul(float(1).sub(green)).mul(float(1).sub(bank)).toVar();
    out.assign(vec4(mix(base, face, rock), ledge.sub(0.42).mul(0.95).mul(rock)));
    if (!simple) rockTilt.assign(tilt.mul(rock).mul(float(1).sub(grown.mul(0.6))));
  });
  return out;
});
// `around`: the land round the map, which has no ground cover to work out (a shader of its own; the phone takes the terrain's for
// both, a shader costs it more than it saves)
const groundMaterial = (around = false) => {
  around &&= QUALITY.groundClasses && !QUALITY.simpleMaterials;
  const built = around ? groundAround : ground;
  if (built) return built;
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.96, metalness: 0 });
  const rect = uniform(new THREE.Vector4()).onObjectUpdate(({ object }, self) => object.userData.orthoRect && self.value.copy(object.userData.orthoRect));
  const mapUV = vec2(positionWorld.x.sub(rect.x).mul(rect.z), float(1).sub(positionWorld.z.sub(rect.y).mul(rect.w)));
  const node = texture(PLACEHOLDER, mapUV).onObjectUpdate(({ object }) => object.userData.orthoMap || PLACEHOLDER);
  // summer as photographed; snow in winter (season.js), with the player groomer's tracks in it (groom-map.js)
  let base = mountainGround(woodsFloor(node.rgb));
  if (QUALITY.groundClasses && !around) {
    // the ground cover, where the chunk shows it (its orthoMap is then the natural ground's colour): one more texture read
    const covered = uniform(0).onObjectUpdate(({ object }, self) => { self.value = object.userData.classMap ? 1 : 0; });
    const cover = texture(CLASS_NONE, mapUV).onObjectUpdate(({ object }) => object.userData.classMap || CLASS_NONE);
    const { colour, under } = groundCover({ hard: cover.r, detail: cover.g, natural: base, p: positionWorld.xz, px: length(fwidth(positionWorld.xz)), simple: QUALITY.simpleMaterials });
    base = mix(base, mix(colour, under, winter), covered);
  }
  const face = rockFace(base).toVar();
  material.colorNode = groomedGround(bankInWinter(face.rgb, face.a));
  material.roughnessNode = groomedRoughness(0.96);
  if (!QUALITY.simpleMaterials) material.normalNode = normalize(normalViewGeometry.add(cameraViewMatrix.mul(vec4(rockTilt, 0)).xyz));
  material.name = around ? 'TerrainOrthophotoAround' : 'TerrainOrthophoto';
  return around ? (groundAround = material) : (ground = material);
};

// --- Streaming the terrain's images by distance ----------------------------------------------------------------------
// All 1344 light images at full size would take ~2 GB of GPU memory. Each chunk shows one level at a time, by its
// distance from the camera (with hysteresis, so that a chunk on the boundary doesn't flip back and forth; js/ortho-levels.js):
//   0: the light image decoded at 1/8 of its linear size (~0.1 MB on the GPU)        beyond orthoFullFar (1600 m)
//   1: the light image (0.5-2 m, up to 1152 px square: ~7 MB)                         within orthoFullNear (1200 m)
//   2: the finer image (Ultra: 0.25-1 m, up to ~28 MB), outside the town within HIRES_NEAR
// Loads go nearest first, a few at a time; the replaced texture is disposed once the new one is in.
// A chunk with a ground cover shows that at level 1, whatever finer photograph there is (a covered chunk: `cover`).
// (the distances and sizes come from the device profile, js/quality.js: the mobile one shows level 1 at half its linear
// size, a quarter of the memory, within a shorter radius, and never level 2)
const chunks = [];
let lastTick = 0, loads = 0, hiresIndex, classIndex, coverageOf = null;
let focus = null; // where the camera is: { x, z } (the first pass goes by it too, wherever the player has gone meanwhile)
hiresOrthophotoIndex().then((index) => { hiresIndex = index; });
groundClassIndex().then((index) => { classIndex = index; });

/** The vector ground's coverage of a rectangle (js/vector-ground.js groundCoverage), for js/ortho-levels.js */
export function setGroundCoverage(fn) { coverageOf = fn; for (const c of chunks) c.coverage = undefined; }

function wanted(c, camera) {
  if (c.cover && QUALITY.coverReach) return coversNear.has(c) ? 1 : 0;
  if (c.coverage === undefined) c.coverage = coverageOf ? coverageOf([c.rect.x0, c.rect.z0, c.rect.x1, c.rect.z1]) : 0;
  return orthoLevel({ d: Math.hypot(c.x - camera.x, c.z - camera.z), level: c.level, hires: !!(hiresIndex && c.hires && !c.cover), winter: isWinter(), coverage: c.coverage }, QUALITY);
}
// The chunk's new image, and its ground cover's fields or none: both change in the same frame
function show(c, level, scale, map, fields = null) {
  c.mesh.userData.orthoMap = map;
  c.mesh.userData.classMap = fields;
  if (!c.material) { c.material = groundMaterial(); c.mesh.material = c.material; }
  drop(c.texture); drop(c.fields);
  c.texture = map; c.fields = fields; c.level = level; c.scale = scale;
}
// The ground cover of a chunk: the pictures of its tiles, all of them there and of the photographs' very extents, or null
function coverOf(c) {
  if (!classIndex || c.mesh.userData.block) return null;
  const found = c.tiles.map((t) => { const k = classIndex.byChunk.get(`${t.i0}/${t.j0}`); return fits(k, t) ? k : null; });
  return found.every(Boolean) ? found : null;
}
// (an image of another index only where it covers the chunk's own rectangle: one generated before the terrain's grid
// moved, as when the map grew, would put another place's photograph on the chunk)
const fits = (h, t) => h && Math.abs(h.x0 - t.x0) < 0.5 && Math.abs(h.z0 - t.z0) < 0.5 && Math.abs(h.x1 - t.x1) < 0.5 && Math.abs(h.z1 - t.z1) < 0.5;
// The phone's chunks near enough for their ground cover (js/ortho-levels.js coversShown)
let coversNear = new Set();
function findCovers(camera) {
  const near = [];
  for (const c of chunks) if (c.cover) {
    const edge = Math.hypot(Math.max(c.rect.x0 + 32 - camera.x, 0, camera.x - c.rect.x1 + 32), Math.max(c.rect.z0 + 32 - camera.z, 0, camera.z - c.rect.z1 + 32));
    if (edge < QUALITY.coverReachFar) near.push({ c, edge, on: c.level === 1 });
  }
  coversNear = new Set([...coversShown(near, QUALITY)].map((n) => n.c));
}
function load(c, level) {
  const tile = level === 2 ? c.hires : c.tile, base = level === 2 ? HIRES_URL : INDEX_URL;
  c.loading = level; loads++;
  const scale = orthoScale(level, isWinter(), QUALITY);
  if (level === 1 && c.cover) {
    return loadCover(c.cover, c.rect, CLASSES_URL, classIndex.tint, scale)
      .then(({ map, fields }) => show(c, level, scale, map, fields))
      .catch((error) => { console.warn('[swissimage] ground cover', c.cover[0].f, error); c.cover = null; }) // (its photograph next)
      .finally(() => { c.loading = -1; loads--; });
  }
  const loading = c.tiles.length > 1 && level < 2 ? loadComposed(c.tiles, c.rect, base, scale)
    : tileBitmap(tile, base, scale).then(bitmapTexture);
  return loading
    .then((map) => show(c, level, scale, map))
    .catch((error) => { console.warn('[swissimage]', tile.f, error); if (level === 2) c.hires = null; })
    .finally(() => { c.loading = -1; loads--; });
}

// The land round the mapped area (js/surroundings.js, its tiles' userData.ring): its own aerial picture (data/swissimage-around/,
// tools/fetch-swissimage-around.mjs, 5 m a pixel, kept for good), in the terrain's material: the same colours, woods and snow on both
// sides of the map's edge. Without it a tile keeps the painted meadows and woods it was built with.
const AROUND_URL = new URL('../data/swissimage-around/index.json', import.meta.url);
export async function drapeSurroundings(meshes) {
  const scale = QUALITY.orthoAround;
  if (!scale) return;
  const tiles = meshes.filter((m) => m.userData.ring), painted = new Map(tiles.map((m) => [m, m.material]));
  for (const m of tiles) { m.userData.orthoRect = new THREE.Vector4(); m.material = groundMaterial(true); } // (now, for the shaders' precompile pass)
  const index = await fetch(AROUND_URL).then((res) => (res.ok ? res.json() : null)).catch(() => null);
  const byRing = new Map(index?.tiles.map((t) => [`${t.i0}/${t.j0}`, t]));
  for (const m of tiles) { // (one after the other: nothing here is in a hurry)
    const t = byRing.get(m.userData.ring);
    try {
      if (!t) throw new Error('none');
      const [w, h] = pixels(t), map = await loadTexture(new URL(t.f, AROUND_URL).href, scale < 1 ? [Math.max(16, Math.round(w * scale)), Math.max(16, Math.round(h * scale))] : null);
      m.userData.orthoRect.set(t.x0, t.z0, 1 / (t.x1 - t.x0), 1 / (t.z1 - t.z0));
      m.userData.orthoMap = map;
    } catch (error) {
      console.warn('[swissimage] around', m.userData.ring, error.message);
      m.material = painted.get(m);
    }
  }
}

const SEEN_FOR = 2000; // ms since a chunk was last drawn, for it to count as in sight (js/quality.js orthoWhenSeen)
function unload(c) {
  drop(c.texture); drop(c.fields);
  c.texture = c.fields = null; c.level = -1;
  c.mesh.userData.classMap = null;
  c.mesh.userData.orthoMap = null; // (the node's placeholder until it is seen again)
}

/** Streams the terrain chunks' images by distance from `camera` (nearest first, a few at a time); call every frame. */
// Meshes that lie on the ground as the terrain does and should look like it (the Seegalerie's earth-covered roof,
// js/tunnels.js): the terrain's material, and the image, rectangle and class map of the terrain chunk under each one's
// centre, read through from that chunk's userData (so they stream and turn to snow with it). A mesh must stay within
// its chunk's image (the chunk and the index's margin round it).
const terrainFollowers = [];
export function drapeLikeTerrain(mesh) {
  mesh.material = groundMaterial();
  terrainFollowers.push(mesh);
  bindTerrainFollowers();
}
function bindTerrainFollowers() {
  for (let i = terrainFollowers.length - 1; i >= 0; i--) {
    const m = terrainFollowers[i];
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const { x, z } = m.geometry.boundingSphere.center;
    let best = null, bestD = Infinity;
    for (const c of chunks) {
      if (c.mesh.userData.block) continue;
      if (x < c.rect.x0 || x >= c.rect.x1 || z < c.rect.z0 || z >= c.rect.z1) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) { best = c; bestD = d; }
    }
    if (!best) continue;
    const from = best.mesh.userData;
    Object.defineProperties(m.userData, {
      orthoMap: { get: () => from.orthoMap }, orthoRect: { get: () => from.orthoRect }, classMap: { get: () => from.classMap }
    });
    terrainFollowers.splice(i, 1);
  }
}

export function updateTerrainDetail(camera) {
  const now = performance.now();
  (focus ??= { x: 0, z: 0 }).x = camera.x; focus.z = camera.z;
  if (now - lastTick < 250 || !chunks.length) return;
  lastTick = now;
  loadNext(focus, now);
}
// Loads beyond orthoLoads for the ground round the player (after a teleport the far chunks' small images held every
// slot for many seconds); none on the phone, which decodes one image at a time
const URGENT = 700, URGENT_LOADS = QUALITY.mobile ? 0 : 2;
function loadNext(camera, now = performance.now()) {
  if (hiresIndex) for (const c of chunks) if (c.hires === undefined) { const h = hiresIndex.byChunk.get(c.key); c.hires = fits(h, c.tile) ? h : null; }
  if (QUALITY.coverReach) findCovers(camera);
  const todo = [];
  for (const c of chunks) {
    if (c.loading >= 0) continue;
    // (a chunk far behind its block, js/terrain.js placeTerrainBlocks: no photograph of its own)
    if (c.mesh.userData.hidden) { if (c.level >= 0) unload(c); continue; }
    const want = wanted(c, camera);
    if (QUALITY.orthoWhenSeen && now - c.seenAt > SEEN_FOR) {
      // out of sight: nothing new is decoded for it, and a sharp image it no longer needs goes without a small one in its place
      if (c.level > want) unload(c);
      continue;
    }
    // (a new level, or the same at another size: the season changed)
    if (want !== c.level || (c.level >= 0 && orthoScale(want, isWinter(), QUALITY) !== c.scale)) todo.push({ c, want, d: Math.hypot(c.x - camera.x, c.z - camera.z) });
  }
  // Upgrades nearest first; downgrades (freeing memory) whenever a slot is free
  todo.sort((p, q) => (q.want > q.c.level) - (p.want > p.c.level) || p.d - q.d);
  let urgent = chunks.reduce((n, c) => n + (c.urgent ? 1 : 0), 0);
  for (const { c, want, d } of todo) {
    if (loads < QUALITY.orthoLoads) { start(c, want); continue; }
    if (urgent >= URGENT_LOADS || d > URGENT || want < 1 || want <= c.level) break;
    urgent++; c.urgent = true;
    start(c, want);
  }
}
// (one done, the next begins without waiting for the next tick: on the phone only after a small one, cut from its sheet)
function start(c, want) {
  load(c, want).finally(() => { c.urgent = false; if (!QUALITY.mobile || want === 0) loadNext(focus); });
}
/** Whether the ground at (x, z) shows its sharp image (its ground cover, where it has one): for the tests and a teleport */
export function groundReadyAt(x, z) {
  const c = chunks.find((k) => !k.mesh.userData.block && x >= k.rect.x0 + 32 && x < k.rect.x1 - 32 && z >= k.rect.z0 + 32 && z < k.rect.z1 - 32);
  return !c || (c.level >= 1 && (!c.cover || !!c.fields));
}

/** The number of terrain chunks showing their high-resolution image (for the HUD and tests) */
export const hiresTerrainCount = () => chunks.filter((c) => c.level === 2).length;
/** Rough GPU memory held by the terrain's and the roofs' orthophotos, in MB, and the chunks per level */
export async function orthophotoMemory() {
  const roofs = await Promise.all([...roofTextures.values()].map((p) => p.catch(() => null)));
  const levels = [0, 0, 0];
  for (const c of chunks) if (c.level >= 0) levels[c.level]++;
  return {
    terrainMB: Math.round(chunks.reduce((a, c) => a + gpuBytes(c.texture) + gpuBytes(c.fields), 0) / 1048576),
    roofsMB: Math.round(roofs.reduce((a, t) => a + gpuBytes(t), 0) / 1048576),
    levels,
    covered: chunks.filter((c) => c.fields).length // (drawn from their ground cover)
  };
}

/**
 * Drapes the terrain chunks (buildTerrainMeshes, userData.chunk) with their orthophotos, nearest to `center` first, at
 * the level their distance from `center` calls for (updateTerrainDetail then follows the camera). The meshes keep
 * their material until their image is in. Resolves when every chunk has an image.
 */
export async function drapeTerrainOrthophotos(meshes, { center = { x: 0, z: 0 } } = {}) {
  // (the ground cover's index with it, both asked for as the module loads: the first images are the right ones)
  const [index, classes] = await Promise.all([orthophotoIndex(), groundClassIndex()]);
  if (!index) return 0;
  classIndex = classes;
  const added = [];
  for (const mesh of meshes) {
    const at = mesh.userData.chunk;
    if (!at) continue;
    // The chunk's tiles: one of its size (the index's chunk, 64 nodes), or those of a bigger chunk (terrainChunk)
    const tiles = [];
    for (let dj = 0; dj < (at.n || index.chunk); dj += index.chunk) for (let di = 0; di < (at.n || index.chunk); di += index.chunk) {
      const t = index.byChunk.get(`${at.i0 + di}/${at.j0 + dj}`);
      if (t) tiles.push(t);
    }
    if (!tiles.length) continue;
    const tile = tiles[0], key = `${at.i0}/${at.j0}`;
    const rect = tiles.length === 1 ? tile : { x0: Math.min(...tiles.map((t) => t.x0)), z0: Math.min(...tiles.map((t) => t.z0)),
      x1: Math.max(...tiles.map((t) => t.x1)), z1: Math.max(...tiles.map((t) => t.z1)) };
    mesh.userData.orthoRect = new THREE.Vector4(rect.x0, rect.z0, 1 / (rect.x1 - rect.x0), 1 / (rect.z1 - rect.z0));
    const s = mesh.geometry.boundingSphere;
    // (a composed chunk never takes the high-resolution image: those are per tile)
    const chunk = { mesh, tile, tiles, rect, key, x: s.center.x, z: s.center.z, level: -1, loading: -1, texture: null, material: null,
      hires: tiles.length > 1 ? null : undefined, seenAt: -Infinity, fields: null };
    chunk.cover = coverOf(chunk);
    // (until its first image is in, the chunk is plain meadow, PLACEHOLDER: not the pavements' slabs the terrain is built with)
    chunk.material = mesh.material = groundMaterial();
    if (QUALITY.orthoWhenSeen) { // (on top of the terrain's own hook, its levels of detail)
      const before = mesh.onBeforeRender;
      mesh.onBeforeRender = function (...args) { chunk.seenAt = performance.now(); return before?.apply(this, args); };
    }
    added.push(chunk);
  }
  chunks.push(...added);
  bindTerrainFollowers();
  if (QUALITY.orthoWhenSeen) return added.length; // (updateTerrainDetail loads them as they come into sight)
  // First pass: every chunk gets its light image (or the small one) — six at a time, the nearest to where the player is
  // by now first; hi-res comes with the streaming
  const left = new Set(added), nearestLeft = () => {
    const at = focus || center;
    let best = null, bestD = Infinity;
    for (const c of left) {
      if (c.level >= 0 || c.loading >= 0) { left.delete(c); continue; }
      const d = Math.hypot(c.x - at.x, c.z - at.z);
      if (d < bestD && !c.mesh.userData.hidden) { best = c; bestD = d; }
    }
    left.delete(best);
    return best;
  };
  // (the mobile profile: one at a time, js/quality.js orthoLoads, so that decoded images never pile up at the start)
  await Promise.all(Array.from({ length: QUALITY.mobile ? QUALITY.orthoLoads : 6 }, async () => {
    for (let c = nearestLeft(); c; c = nearestLeft()) await load(c, Math.min(1, wanted(c, focus || center)));
  }));
  return added.filter((c) => c.level >= 0).length;
}
