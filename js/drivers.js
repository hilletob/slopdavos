// js/drivers.js
// Takes the pictures of everybody who may sit behind a pane (js/driver-glass.js): the figures of js/character/ at a wheel, a row
// each, from all sides round; one row a frame once the figures are there, the player's again whenever they look different.
import * as THREE from 'three/webgpu';
import { texture, uv } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { poseBuffer } from './pedestrians.js';
import { QUALITY } from './quality.js';
import { chosenFigure } from './player-figure.js';
import { seated, wheelHolds } from './cockpit-body.js';
import { CELL, COLUMNS, ROWS, SIZE, TRADES, UP, sheet, taken } from './driver-glass.js';
import { CharacterFigure } from './character/figure.js';
import { newFigures, people, playerSpec, tanned } from './character/in-game.js';
import { person, randomPerson } from './character/spec.js';
import { OUTFITS } from './character/wardrobe.js';

const SMALL = !!QUALITY.mobile;
const WEAR = {
  polizei: { ...OUTFITS.hemd, topColours: [0x27405f], bottomColours: [0x1b2230] },
  chauffeur: { ...OUTFITS.hemd, topColours: [0xdfe5ea], bottomColours: [0x20242c] },
  arbeit: OUTFITS.arbeit, rettung: OUTFITS.rettung, feuerwehr: OUTFITS.feuerwehr
};
const DAILY = ['alltag', 'hemd', 'herbst', 'pullover', 'hoodie', 'geschaeft', 'herbst'];
/** Who row `i` is (js/driver-glass.js), at the wheel and when they are out of the car (js/gta-takeover.js); `wear`: the player's outfit at work */
export function driverSpec(i, wear = null) {
  if (!i) { const p = playerSpec(chosenFigure()); return wear ? { ...p, outfit: OUTFITS[wear] } : p; }
  const p = randomPerson(410 + i * 7, { children: 0 }), trade = TRADES[i - 1], outfit = trade ? WEAR[trade] : OUTFITS[DAILY[(i - 1 - TRADES.length) % DAILY.length]];
  return { ...p, skin: tanned(p.skin), outfit: { ...outfit, hat: 'none' } };
}

/** Takes the pictures: { update(wear) }, `wear`: the outfit the player is at work in (js/character/wardrobe.js), if any */
export function createDrivers({ renderer }) {
  const scene = new THREE.Scene(), paper = new THREE.Scene(), row = new THREE.RenderTarget(COLUMNS * CELL, CELL, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  const half = (COLUMNS * SIZE) / 2, camera = new THREE.OrthographicCamera(-half, half, UP, UP - SIZE, 0.1, 6), flat = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  camera.position.z = 3;
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(0.4, 1.5, 1.2);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f98, 2.6), sun);
  const print = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.NoBlending, depthTest: false, depthWrite: false }), picture = texture(row.texture, uv().flipY());
  print.colorNode = picture.rgb; print.opacityNode = picture.a;
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1 / ROWS), print);
  strip.position.x = 0.5;
  strip.frustumCulled = false;
  paper.add(strip);
  const wheel = { at: [0, -0.4, 0.47], rake: 0.5, radius: 0.19, ratio: 0 }, black = new THREE.MeshStandardNodeMaterial({ color: 0x15161a, roughness: 0.7 });
  const rim = new THREE.TorusGeometry(wheel.radius, 0.0165, 6, 28).rotateX(-wheel.rake).translate(...wheel.at), holds = wheelHolds(wheel);

  // the seat they lean on, the head's rest over it: from behind one sees it, not their back
  const slab = (w, h, d, y, z) => { const g = new THREE.CapsuleGeometry(d / 2, h - d, 3, 14).rotateY(Math.PI / 2); g.scale(w / d, 1, 1); return g.translate(0, y, z); };
  const seat = mergeGeometries([slab(0.5, 0.68, 0.13, -0.5, -0.2), slab(0.27, 0.2, 0.1, -0.02, -0.225), slab(0.018, 0.16, 0.018, -0.15, -0.21).translate(0.06, 0, 0), slab(0.018, 0.16, 0.018, -0.15, -0.21).translate(-0.06, 0, 0)]);
  const cloth = new THREE.MeshStandardNodeMaterial({ color: 0x2a2c31, roughness: 0.9 });

  function take(i, wear) {
    const spec = driverSpec(i, wear), figure = new CharacterFigure(people(), person({ ...spec, outfit: { ...spec.outfit, hat: 'none' } }), { level: 1, lean: SMALL, poseBuffer });
    seated(figure).sit([0, 0, 0], -1.1, holds);
    const all = new THREE.Group();
    for (let c = 0; c < COLUMNS; c++) {
      const one = new THREE.Group(), body = c ? new THREE.Mesh(figure.mesh.geometry, figure.mesh.material) : figure.mesh;
      body.frustumCulled = false; body.visible = true;
      one.add(body, new THREE.Mesh(rim, black), new THREE.Mesh(seat, cloth));
      one.rotation.set(0.14, (-c / COLUMNS) * Math.PI * 2, 0); // (from a little above, as the camera behind a car sees it)
      one.position.x = (c + 0.5) * SIZE - half;
      all.add(one);
    }
    scene.add(all);
    strip.position.y = 1 - (i + 0.5) / ROWS;
    const had = { target: renderer.getRenderTarget(), clear: renderer.autoClear, alpha: renderer.getClearAlpha(), colour: renderer.getClearColor(new THREE.Color()).clone(), mrt: renderer.getMRT(), xr: renderer.xr.enabled };
    renderer.xr.enabled = false; renderer.setMRT(null); renderer.setClearColor(0x000000, 0);
    renderer.autoClear = true; renderer.setRenderTarget(row); renderer.render(scene, camera);
    renderer.autoClear = !drawn; renderer.setRenderTarget(sheet()); renderer.render(paper, flat);
    renderer.autoClear = had.clear; renderer.setRenderTarget(had.target); renderer.setMRT(had.mrt); renderer.setClearColor(had.colour, had.alpha); renderer.xr.enabled = had.xr;
    drawn++;
    all.removeFromParent();
    figure.mesh.geometry.dispose(); figure.mesh.material.dispose();
  }

  let drawn = 0, worn = null;
  return {
    get ready() { return taken.value > 0; },
    update(wear = null) {
      if (!newFigures() || !people()) return;
      const now = `${wear}|${JSON.stringify(chosenFigure())}`;
      if (drawn < ROWS) { // (one a frame)
        if (!drawn) worn = now;
        take(drawn, wear);
        if (drawn === ROWS) taken.value = 1;
      } else if (now !== worn) { worn = now; take(0, wear); }
    },
    texture: () => sheet().texture
  };
}
