import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, cameraViewMatrix, cross, dFdx, dFdy, dot, float, floor, fract, max, mix, mod, normalize, positionGeometry, positionLocal, positionWorld, sin, smoothstep, step, texture, time, varying, vec2, vec3, vec4 } from 'three/tsl';
import { QUALITY } from './quality.js';
import { snowAltitude, snowLies, winter } from './season.js';

// js/tree-impostors.js
// The trees from ~100 m on: pictures of the very models that stand near by (js/trees.js), on two crossed upright cards and
// a level one for the view from above. Six triangles a tree, whatever its species, and all species in one mesh a cell;
// before it was 36 to 800 triangles, of a shape and a green of their own, and a mesh a species.
// The pictures (assets/trees/impostors.webp, made by tools/bake-tree-impostors.sh) hold no colour but what the leaf atlas
// holds too: r brightness (the shade the limbs throw on each other included), g the hue's jitter, b wood, and apart from
// that the coverage. Each tree has its own green, the season its snow and the bare crowns, and the light is the scene's.

export const ATLAS = 1024, COLS = 8, CELL_W = ATLAS / COLS, CELL_H = CELL_W * 2; // px; the pictures from above are half a cell

const URL_IMAGE = new URL('../assets/trees/impostors.webp', import.meta.url), URL_LIST = new URL('../assets/trees/impostors.json', import.meta.url);

/** Which picture a tree shows ({ near } its near model): the last of its species that is no larger than asked for */
export function pickImpostor(trees, species, near) {
  const own = trees.filter((t) => t.species === species);
  return own.find((t) => t.near === near) ?? own[own.length - 1] ?? null;
}

/** A tree's pictures as two numbers an instance carries: its two sides, and its bare crown (or none) with the view from above */
export const packTiles = (t) => [t.sides[0] + 64 * (t.sides[1] ?? t.sides[0] + 32), (t.bare + 1) + 64 * t.top]; // (32 on: the same side, mirrored)

/** The two crossed cards and the level one, 1 m wide and high, standing on the ground. card: 0, 1 upright, 2 level */
export function impostorGeometry() {
  const position = [], uv = [], card = [], index = [];
  const quad = (k, at) => {
    const o = position.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { position.push(...at(u - 0.5, v)); uv.push(u, 1 - v); card.push(k); }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  quad(0, (x, y) => [x, y, 0]);
  quad(1, (x, y) => [0, y, -x]);
  quad(2, (x, y) => [x, 0.42, 0.5 - y]); // (at the crown's broadest, seen only from above)
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('card', new THREE.Float32BufferAttribute(card, 1));
  g.setIndex(index);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
}

/** The atlas, empty until the picture is there: { texture, load(mips) -> the list of trees } */
export function impostorAtlas() {
  const size = QUALITY.mobile ? ATLAS / 2 : ATLAS;
  const tex = new THREE.DataTexture(new Uint8Array(size * size * 4), size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = QUALITY.mobile ? 1 : 4;
  tex.colorSpace = THREE.NoColorSpace;
  tex.name = 'TreeImpostors';
  return {
    texture: tex,
    /** `coverageMips`: js/trees.js; the mip chain of which keeps each picture's coverage */
    async load(coverageMips) {
      const [list, bitmap] = await Promise.all([
        fetch(URL_LIST).then((r) => { if (!r.ok) throw new Error(`${URL_LIST}: ${r.status}`); return r.json(); }),
        fetch(URL_IMAGE).then((r) => { if (!r.ok) throw new Error(`${URL_IMAGE}: ${r.status}`); return r.blob(); }).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' }))
      ]);
      const ctx = new OffscreenCanvas(ATLAS, ATLAS * 2).getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      const colours = ctx.getImageData(0, 0, ATLAS, ATLAS).data, cover = ctx.getImageData(0, ATLAS, ATLAS, ATLAS).data;
      const data = new Uint8Array(ATLAS * ATLAS * 4);
      for (let i = 0; i < data.length; i += 4) { data[i] = colours[i]; data[i + 1] = colours[i + 1]; data[i + 2] = colours[i + 2]; data[i + 3] = cover[i]; }
      const mips = coverageMips(data, ATLAS, COLS);
      if (QUALITY.mobile) mips.shift(); // (a quarter of the memory: the phone's screen shows no more)
      tex.image = { data: mips[0].data, width: mips[0].width, height: mips[0].height };
      tex.mipmaps = mips;
      tex.needsUpdate = true;
      return list.trees;
    }
  };
}

const WIND = vec2(0.86, 0.51); // (js/tsl-materials.js TREE_WIND)

/**
 * The cards' material. Instances: the matrix (position, turn, the picture's size), aTreeData as the near trees have it
 * (tint, species + variant), aTiles (packTiles, then the trunk's place x, z).
 */
export function impostorMaterial(atlas) {
  const mat = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, alphaToCoverage: QUALITY.antialias, metalness: 0, roughness: 0.85 });
  const card = attribute('card', 'float'), corner = attribute('uv', 'vec2'), aData = attribute('aTreeData', 'vec4'), aTiles = attribute('aTiles', 'vec4');
  const level = step(1.5, card), second = step(0.5, card).mul(float(1).sub(level));

  // Where in the atlas: the card's own picture, and the bare crown's
  const cellUV = (cell, u, v) => vec2(mod(cell, COLS).add(u).div(COLS), floor(cell.div(COLS)).mul(2).add(v.mul(2)).div(COLS));
  const sideA = mod(aTiles.x, 64), sideB = floor(aTiles.x.div(64)), mirrored = step(31.5, sideB);
  const side = mix(sideA, sideB.sub(mirrored.mul(32)), second), u = mix(corner.x, float(1).sub(corner.x), second.mul(mirrored));
  const above = floor(aTiles.y.div(64)), aboveUV = vec2(cellUV(floor(above.div(2)), corner.x, float(0)).x, floor(floor(above.div(2)).div(COLS)).mul(2).add(mod(above, 2)).add(corner.y).div(COLS));
  const at = varying(mix(cellUV(side, u, corner.y), aboveUV, level));
  const bareCell = mod(aTiles.y, 64).sub(1), bareAt = varying(cellUV(max(bareCell, 0), u, corner.y));
  const sheds = varying(step(-0.5, bareCell)), isLevel = varying(level), across = varying(corner.x.sub(0.5).mul(2)), up = varying(float(1).sub(corner.y));
  const tint = varying(aData.xyz), kind = varying(aData.w), trunk = varying(aTiles.zw);

  const leafy = texture(atlas, at), bare = texture(atlas, bareAt);
  const shed = winter.mul(sheds);
  const texel = mix(leafy, bare, shed.mul(float(1).sub(isLevel)));

  // A card seen edge on is a line down the tree's middle: it goes before it gets that thin
  const flat = normalize(cross(dFdx(positionWorld), dFdy(positionWorld))), view = normalize(cameraPosition.sub(positionWorld));
  const facing = abs(dot(flat, view)), shown = mix(smoothstep(0.08, 0.3, facing), smoothstep(0.3, 0.6, facing).mul(float(1).sub(shed)), isLevel);
  const alpha = texel.a.mul(shown);
  mat.alphaTestNode = float(0.5);
  mat.maskShadowNode = mix(texel.a, float(0), isLevel).greaterThan(0.5); // (the sun's own view: no edge to hide, and no lid)

  // The near trees' greens (js/tsl-materials.js createTreeMaterial, js/trees.js), and the birch's white wood
  const base = tint.mul(texel.r.mul(1.4));
  const warm = smoothstep(0.62, 1.0, texel.g).mul(0.55), cool = smoothstep(0.38, 0.0, texel.g).mul(0.45);
  const leaves = mix(mix(base, base.mul(vec3(1.25, 1.08, 0.5)), warm), base.mul(vec3(0.8, 0.92, 1.05)), cool);
  const birch = step(5.5, kind).mul(step(kind, 6.999));
  const wood = mix(vec3(0.075, 0.055, 0.04), vec3(0.5, 0.49, 0.46), birch).mul(texel.r.mul(1.3).add(0.35));
  // Snow on the boughs: where the light falls from above, more of it higher up
  const deep = QUALITY.simpleMaterials ? float(0.4) : snowAltitude();
  const laden = smoothstep(mix(float(0.24), float(0.16), deep), mix(float(0.5), float(0.38), deep), texel.r.add(isLevel.mul(0.12))).mul(mix(float(0.78), float(0.94), deep));
  const snowy = mix(mix(leaves, wood, texel.b), vec3(0.8, 0.83, 0.89), laden.mul(snowLies()).mul(mix(float(1), float(0.45), shed)));
  mat.colorNode = vec4(snowy, alpha);

  // A round crown, not three sheets: the light turns with the way out from the trunk and towards the eye
  const out = positionWorld.xz.sub(trunk), away = out.div(max(out.length(), 0.01)).mul(abs(across));
  mat.normalNode = cameraViewMatrix.transformDirection(normalize(vec3(away.x.mul(0.9).add(view.x.mul(0.55)), float(0.35).add(up.mul(0.25)), away.y.mul(0.9).add(view.z.mul(0.55)))));
  mat.aoNode = up.mul(0.3).add(0.7);

  // The whole tree leaning in the gusts, as the near ones do
  const phase = fract(aData.w).mul(6.2832), gust = sin(time.mul(0.5).sub(dot(positionLocal.xz, WIND).mul(0.045))).mul(0.5).add(0.5);
  const strength = gust.mul(gust).mul(0.7).add(0.3), h = positionGeometry.y;
  const lean = sin(time.mul(0.85).add(phase)).mul(0.45).add(0.55).mul(strength).mul(0.5).mul(h.mul(h));
  mat.positionNode = positionLocal.add(vec3(WIND.x.mul(lean), 0, WIND.y.mul(lean)));
  return mat;
}
