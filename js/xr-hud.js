import * as THREE from 'three/webgpu';

// js/xr-hud.js
// In VR the page's HUD (DOM) is not seen: a small panel on the left controller, like a watch, shows what the HUD's
// corners do (the place, the speed and the altitude, the game's time) and the buttons the moment offers (the register
// of actions' hints, js/actions.js, with the controllers' names for the pad slots). js/xr.js redraws it with the HUD's
// own beat (every 250 ms, js/main.js).

const W = 512, H = 320;
// the standard pad's slots as the Quest's controllers name them (js/xr-controls.js standardPad)
const PAD_NAMES = { a: 'A', b: 'B', x: 'X', y: 'R-Grip', l3: 'L-Stick', left: 'Y', right: 'L-Grip', up: 'R-Stick ↑', down: 'R-Stick ↓' };

export function createWristHud() {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), material);
  mesh.name = 'XR wrist HUD';
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  // over the back of the left hand, tilted toward the eyes
  mesh.position.set(0, 0.05, 0.06);
  mesh.rotation.set(-Math.PI / 3, 0, 0);

  let last = '';
  function draw({ place = '', kmh = 0, altitude = 0, time = '', mode = '', hints = [], menu = '' }) {
    const key = [place, kmh, altitude, time, mode, hints.join('|'), menu].join('/');
    if (key === last) return;
    last = key;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(12, 18, 28, 0.82)';
    ctx.beginPath();
    ctx.roundRect(4, 4, W - 8, H - 8, 26);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 40px system-ui, sans-serif';
    ctx.fillText(time, 26, 58);
    ctx.textAlign = 'right';
    ctx.fillText(`${kmh} km/h`, W - 26, 58);
    ctx.textAlign = 'left';
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillStyle = '#cfd8e6';
    ctx.fillText(fit(ctx, place, W - 52), 26, 104);
    ctx.fillText(fit(ctx, `${mode}${mode ? ' · ' : ''}${altitude.toLocaleString('de-CH')} m ü. M.`, W - 52), 26, 144);
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillStyle = '#9fe0ff';
    hints.slice(0, 3).forEach((line, i) => ctx.fillText(fit(ctx, line, W - 52), 26, 190 + i * 32));
    // (the whole panel is a button for the right hand's ray: js/xr-dom.js extraTargets)
    if (menu) {
      ctx.fillStyle = 'rgba(11,108,255,0.9)';
      ctx.beginPath();
      ctx.roundRect(W - 210, H - 66, 184, 46, 23);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '600 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(menu, W - 118, H - 34);
      ctx.textAlign = 'left';
    }
    texture.needsUpdate = true;
  }

  function dispose() {
    texture.dispose();
    material.dispose();
    mesh.geometry.dispose();
  }

  return { mesh, draw, dispose };
}

/** The register's actions with a pad slot, as "X  Get in" lines (what the moment offers on the controllers) */
export function padHints(actions, translate = (s) => s) {
  const lines = [];
  for (const a of actions?.list?.() || []) {
    if (a.kind === 'hint' || !a.pad || actions.hidden?.(a.id)) continue;
    const name = PAD_NAMES[a.pad];
    if (!name) continue;
    const label = actions.label ? actions.label(a) : typeof a.label === 'function' ? a.label() : a.label; // (a text, or a function of the moment)
    if (label) lines.push(`${name}  ${translate(label)}`);
  }
  return lines;
}

function fit(ctx, text, width) {
  text = String(text || '');
  if (ctx.measureText(text).width <= width) return text;
  while (text.length > 1 && ctx.measureText(text + '…').width > width) text = text.slice(0, -1);
  return text + '…';
}
