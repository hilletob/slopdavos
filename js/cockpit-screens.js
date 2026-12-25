import * as THREE from 'three/webgpu';
import { texture, uniform, uv } from 'three/tsl';
import { QUALITY } from './quality.js';
import { msg } from './messages.js';
import { radioLogo } from './hud-radio.js';

// js/cockpit-screens.js
// The two living things on a dashboard (js/cockpit-dashes.js puts them there): the navigation with the real map round the
// vehicle, ahead at the top, the way to the mission's place and the street one is on (js/town-map.js renderNavi), and the
// radio with the station it plays (js/car-radio.js). A car of today has the radio in the foot of its navigation; the VW T3
// and the lorries have it in its slot, and the T3 a small navigation on a sucker at the windscreen.
//
// Only one cockpit shows at a time, so there is one picture of each kind for all of them: a canvas each, a texture, a
// material. A screen shows the part of the picture that has its own proportions (partOf). The navigation is drawn ten
// times a second (three on a phone: every drawn canvas is a surface in the browser's GPU process) and only while a
// cockpit with one is looked out of; the radio when something about it changes.

const SIZE = { navi: QUALITY.mobile ? 320 : 512, radio: 256 }; // px, a side of the canvas
const EVERY = QUALITY.mobile ? 0.33 : 0.1; // s
const STRIP = 0.2; // the radio's share of the navigation's height
const INK = '#dfe7ee', DIM = '#8c9aa6', ACCENT = '#ffc21a';
const FONT = "Inter, -apple-system, 'Helvetica Neue', Arial, sans-serif";

const pictures = new Map(); // 'navi' | 'radio' -> { canvas, ctx, map, material, gain }
function pictureOf(kind) {
  let p = pictures.get(kind);
  if (p) return p;
  const gain = uniform(1), material = new THREE.MeshBasicNodeMaterial();
  material.name = `Cockpit_${kind}`;
  // (the tests build the cockpits without a page)
  if (!globalThis.document?.createElement) { pictures.set(kind, p = { material, gain }); return p; }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE[kind];
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  material.colorNode = texture(map, uv()).rgb.mul(gain);
  pictures.set(kind, p = { canvas, ctx: canvas.getContext('2d'), map, material, gain });
  return p;
}
/** The part of a picture a screen of these proportions shows, from its top left corner, px */
export function partOf(kind, aspect) {
  const side = SIZE[kind];
  return aspect >= 1 ? { w: side, h: Math.round(side / aspect) } : { w: Math.round(side * aspect), h: side };
}
/** A screen w by h metres, as a part of a cockpit; it faces its own z */
export function screenMesh(kind, w, h) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), at = g.attributes.uv, part = partOf(kind, w / h), side = SIZE[kind];
  for (let i = 0; i < at.count; i++) at.setXY(i, at.getX(i) * (part.w / side), 1 - (1 - at.getY(i)) * (part.h / side));
  const mesh = new THREE.Mesh(g, pictureOf(kind).material);
  mesh.name = `Screen_${kind}`;
  mesh.userData.screen = { kind, aspect: w / h };
  return mesh;
}

/** The station's line, for both: what it plays, or what keeps it from playing */
export function stationLine(radio, t = String) {
  const s = radio?.station;
  if (!s) return { name: t('Radio off'), note: '' };
  return { name: s.name, note: radio.status === 'tuning' ? t(msg('Tuning …', 'Suche Sender …')) : radio.status === 'error' ? t('No signal') : '' };
}
const logos = new Map(); // station id -> Image (drawn once it is there)
function logoOf(station, onLoad) {
  const src = radioLogo(station);
  if (!src) return null;
  let img = logos.get(station.id);
  if (!img) { img = new Image(); img.onload = onLoad; img.src = src; logos.set(station.id, img); }
  return img.complete && img.naturalWidth ? img : null;
}
function fitText(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  while (text.length > 1 && ctx.measureText(`${text}…`).width > width) text = text.slice(0, -1);
  return `${text}…`;
}

/** `mapSystem` (js/town-map.js), `radio` (js/car-radio.js), `target()`: where the mission wants one, { x, z } or null; `t`: js/i18n.js */
export function createCockpitScreens({ mapSystem, radio, target = () => null, t = String }) {
  let wait = 0, radioKey = '', shown = null;
  const redraw = () => { radioKey = ''; wait = 0; };

  function drawStrip(ctx, x, y, w, h) {
    const { name, note } = stationLine(radio, t), logo = radio?.station ? logoOf(radio.station, redraw) : null, pad = h * 0.2;
    ctx.fillStyle = '#0b0e12'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x, y, w, Math.max(1, h * 0.03));
    let left = x + pad;
    if (logo) {
      const lh = h - 2 * pad, lw = Math.min(w * 0.3, (lh * logo.naturalWidth) / logo.naturalHeight), hh = (lw * logo.naturalHeight) / logo.naturalWidth;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(left, y + (h - hh) / 2 - 2, lw + 4, hh + 4);
      ctx.drawImage(logo, left + 2, y + (h - hh) / 2, lw, hh);
      left += lw + pad + 4;
    }
    ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
    ctx.font = `600 ${h * 0.5}px ${FONT}`; ctx.fillStyle = ACCENT;
    ctx.fillText('›', x + w - pad, y + h * 0.47);
    ctx.textAlign = 'left'; ctx.fillStyle = radio?.station ? INK : DIM;
    ctx.font = `600 ${h * 0.4}px ${FONT}`;
    ctx.fillText(fitText(ctx, note || name, x + w - pad * 3 - left), left, y + h * 0.53);
  }
  function drawNavi(aspect) {
    const p = pictureOf('navi'), { w, h } = partOf('navi', aspect), on = !!radio?.available?.(), strip = on ? Math.round(h * STRIP) : 0;
    p.ctx.setTransform(1, 0, 0, 1, 0, 0);
    mapSystem.renderNavi(p.ctx, w, h - strip, { target: target() });
    if (on) drawStrip(p.ctx, 0, h - strip, w, strip);
    p.map.needsUpdate = true;
  }
  /** The slot's display: dark letters on its own light, as the radios of the time had them */
  function drawRadio(aspect) {
    const { name, note } = stationLine(radio, t), key = `${aspect}|${name}|${note}|${radio?.on}`;
    if (key === radioKey) return;
    radioKey = key;
    const p = pictureOf('radio'), { w, h } = partOf('radio', aspect), { ctx } = p;
    ctx.fillStyle = radio?.on ? '#4fb9b4' : '#1c3534'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = radio?.on ? '#06201f' : '#4a7371';
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.font = `700 ${h * 0.56}px ${FONT}`;
    ctx.fillText(fitText(ctx, note || (radio?.station?.short ?? name), w * 0.94), w / 2, h * 0.54);
    p.map.needsUpdate = true;
  }

  return {
    /** Each frame with the cockpit's screens (none: null); `night` 0..1, `aspect`: the picture's (held upright: js/cockpit-dashes.js uprightNavi) */
    update(dt, screens, night = 0, aspect = 1.6) {
      if (screens !== shown) {
        shown = screens; redraw();
        // (what the cockpit shows the HUD need not: the radar and the station's logo step aside, css/style.css)
        const kinds = new Set((screens || []).map((o) => o.userData.screen.kind)), body = globalThis.document?.body;
        body?.classList.toggle('cockpit-navi', kinds.has('navi')); body?.classList.toggle('cockpit-radio', kinds.size > 0);
      }
      if (!screens?.length) return;
      wait -= dt;
      const due = wait <= 0;
      if (due) wait = EVERY;
      for (const { userData: { screen } } of screens) {
        if (screen.kind === 'navi' && !!screen.upright !== aspect < 0.8 && screens.some((o) => o.userData.screen.upright)) continue;
        pictureOf(screen.kind).gain.value = screen.kind === 'navi' ? 1.5 - 0.95 * night : 1 - 0.45 * night;
        if (screen.kind === 'radio') drawRadio(screen.aspect); else if (due) drawNavi(screen.aspect);
      }
    },
    /** What lies under a ray into the cockpit: 'radio' | 'map' | null (the strip at the navigation's foot is the radio) */
    hit(raycaster) {
      const h = shown?.length ? raycaster.intersectObjects(shown, false)[0] : null;
      if (!h) return null;
      const { kind, aspect } = h.object.userData.screen;
      if (kind === 'radio') return 'radio';
      const part = partOf('navi', aspect).h / SIZE.navi, down = (1 - h.uv.y) / part;
      return radio?.available?.() && down > 1 - STRIP * 1.35 ? 'radio' : 'map';
    },
    redraw
  };
}

/** A click or a tap (no drag: that turns the head) on the radio goes on to the next station, on the map opens the big one */
export function bindCockpitTaps({ surface, cameraSystem, screens, onRadio, onMap }) {
  const ray = new THREE.Raycaster(), at = new THREE.Vector2();
  let down = null;
  surface.addEventListener('pointerdown', (e) => { down = e.button ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
  surface.addEventListener('pointerup', (e) => {
    const d = down;
    down = null;
    if (!d || d.id !== e.pointerId || performance.now() - d.t > 400 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
    const r = surface.getBoundingClientRect();
    ray.setFromCamera(at.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cameraSystem.camera);
    const what = screens.hit(ray);
    if (what === 'radio') onRadio(); else if (what === 'map') onMap();
  });
}
