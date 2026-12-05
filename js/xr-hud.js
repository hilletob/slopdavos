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
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, toneMapped: false, side: THREE.DoubleSide }); // (both sides: the right hand's ray comes from wherever the hand is)
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.1), material);
  mesh.name = 'XR wrist HUD';
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  // over the back of the left hand, tilted toward the eyes
  mesh.position.set(0, 0.05, 0.06);
  mesh.rotation.set(-Math.PI / 3, 0, 0);

  let last = '';
  function draw({ place = '', kmh = 0, altitude = 0, time = '', mode = '', hints = [], menu = '', help = '' }) {
    const key = [place, kmh, altitude, time, mode, hints.join('|'), menu, help].join('/');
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
    // (two buttons for the right hand's ray, each a half of the panel: js/xr.js wristPress)
    const pill = (text, x, w, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, H - 66, w, 46, 23);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '600 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(text, x + w / 2, H - 34);
      ctx.textAlign = 'left';
    };
    if (help) pill(help, 26, 184, 'rgba(70,80,96,0.95)');
    if (menu) pill(menu, W - 210, 184, 'rgba(11,108,255,0.9)');
    texture.needsUpdate = true;
  }

  function dispose() {
    texture.dispose();
    material.dispose();
    mesh.geometry.dispose();
  }

  return { mesh, draw, dispose };
}

// --- the controls card: what each button does, at the start of a session and from the wrist's "?" -----------------
const HELP = {
  de: {
    title: 'Steuerung in VR',
    left: ['Linker Controller', [['Stick', 'Gehen (in Blickrichtung) · Lenken'], ['Trigger', 'Bremsen · Rückwärts · Sinken'], ['X', 'Einsteigen · Aussteigen'], ['Y', 'Gleitschirm'], ['Griff', 'Extra in Missionen'], ['Stick drücken', 'Hupe']]],
    right: ['Rechter Controller', [['Trigger', 'Gas · Steigen · auf Tafeln: klicken'], ['A', 'Springen'], ['B', 'Licht · Scheinwerfer'], ['Stick ← →', 'Drehen (30°)'], ['Stick ↑ ↓', 'Hebel · Auswahl · Liste scrollen'], ['Stick drücken', 'Blick zentrieren']]],
    more: [['Handgelenk links', 'mit dem rechten Strahl anzielen: ☰ Menü (Missionen, Teleport, Karte) · ? diese Hilfe'],
      ['Missionen', 'Pin besuchen oder im Menü wählen; Knöpfe und die Tasten der Tastenleiste anzielen, Trigger drückt sie'],
      ['Zielen', 'in einer Mission: am Panel vorbei in die Welt zeigen, Trigger ist der Mausklick']],
    close: 'Trigger: schliessen'
  },
  en: {
    title: 'Controls in VR',
    left: ['Left controller', [['Stick', 'Walk (where you look) · Steer'], ['Trigger', 'Brake · Reverse · Descend'], ['X', 'Get in · Get out'], ['Y', 'Paraglider'], ['Grip', 'Extra in missions'], ['Stick press', 'Horn']]],
    right: ['Right controller', [['Trigger', 'Gas · Climb · on panels: click'], ['A', 'Jump'], ['B', 'Lights · Searchlight'], ['Stick ← →', 'Turn (30°)'], ['Stick ↑ ↓', 'Lever · Choice · Scroll a list'], ['Stick press', 'Recenter the view']]],
    more: [['Left wrist', 'aim the right ray at it: ☰ Menu (missions, teleport, map) · ? this help'],
      ['Missions', 'visit a pin or pick one in the menu; aim at buttons and at the key bar\'s keys, the trigger presses them'],
      ['Aiming', 'in a mission: point past the panel into the world, the trigger is the mouse click']],
    close: 'Trigger: close'
  }
};

export function createHelpCard() {
  const CW = 1280, CH = 860;
  const canvas = document.createElement('canvas');
  canvas.width = CW; canvas.height = CH;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2 * CH / CW),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  mesh.name = 'XR controls card';
  mesh.renderOrder = 40;
  mesh.frustumCulled = false;
  mesh.visible = false;

  function draw(language = 'de') {
    const h = HELP[language] || HELP.de;
    ctx.clearRect(0, 0, CW, CH);
    ctx.fillStyle = 'rgba(12, 18, 28, 0.92)';
    ctx.beginPath();
    ctx.roundRect(6, 6, CW - 12, CH - 12, 36);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 52px system-ui, sans-serif';
    ctx.fillText(h.title, 50, 90);
    const column = ([head, rows], x) => {
      ctx.fillStyle = '#9fe0ff';
      ctx.font = '600 34px system-ui, sans-serif';
      ctx.fillText(head, x, 160);
      rows.forEach(([k, v], i) => {
        const y = 215 + i * 54;
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.roundRect(x, y - 34, 190, 44, 12);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '600 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(fit(ctx, k, 180), x + 95, y - 3);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#dde6f2';
        ctx.font = '27px system-ui, sans-serif';
        ctx.fillText(fit(ctx, v, 370), x + 205, y - 3);
      });
    };
    column(h.left, 50);
    column(h.right, 650);
    ctx.font = '26px system-ui, sans-serif';
    h.more.forEach(([k, v], i) => {
      const y = 600 + i * 62;
      ctx.fillStyle = '#ffd24a';
      ctx.font = '600 27px system-ui, sans-serif';
      ctx.fillText(k, 50, y);
      ctx.fillStyle = '#dde6f2';
      ctx.font = '26px system-ui, sans-serif';
      ctx.fillText(fit(ctx, v, CW - 340), 290, y);
    });
    ctx.fillStyle = 'rgba(11,108,255,0.95)';
    ctx.beginPath();
    ctx.roundRect(CW / 2 - 170, CH - 82, 340, 54, 27);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '600 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(h.close, CW / 2, CH - 45);
    ctx.textAlign = 'left';
    texture.needsUpdate = true;
  }

  return { mesh, draw };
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
