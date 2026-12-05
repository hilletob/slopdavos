import * as THREE from 'three/webgpu';

// js/xr-dom.js
// The page's own interface in a VR headset. The missions (82 of them, js/missions*.js), their dialogs, lists, prompts,
// HUD panels, little 2D games and the key bar are DOM, which a headset does not show; and they are worked by clicks,
// pointer drags and keys. Rather than a second interface for each, the DOM stays as it is and is mirrored:
//
// - The page is laid out as ever (at the browser window's size, behind the headset). Every frame or few the visible
//   overlays are drawn into a canvas, by their own boxes (getBoundingClientRect: backgrounds, borders, text, inputs,
//   images and the games' canvases), and shown on a panel floating before the player, the screen's size in the
//   window's proportions. The game's own HUD corners are left out (the wrist panel, js/xr-hud.js, has them).
// - The right controller's ray is the mouse: where it meets the panel, the element there (elementFromPoint) gets the
//   pointer events and the trigger's click; a key cap (<kbd>, as the key bar shows "Space" or "1") is pressed as that
//   key (held as long as the trigger), the right stick scrolls what it points at. A text field focused brings up a
//   keyboard under the panel.
// - Pointed past the panel into the world, the ray goes to the game's canvas as a pointer there: the point it aims at,
//   projected with the flat camera, so a mission's aim by the mouse (golf, darts, the shooter, the scope) is an aim by
//   the hand.
// The panel shows only when there is something to see besides the key bar and the toolbar (a dialog, a mission's HUD,
// a prompt); the wrist panel's "Menu" brings it up with the toolbar (the missions, the map).

const AMBIENT = '.hud-top-right, .hud-bottom-center';
const TOOLBAR = '.hud-top-right', KEY_BAR = '.hud-bottom-center';
const LEFT_OUT = '.hud-top-left, .hud-bottom-left, .hud-bottom-right, .hud-attribution, #touch-controls, .xr-enter, #loading-overlay, '
  + 'script, style, svg, noscript, template, link, meta, head, [data-xr-skip]';
const CLICKABLE = 'button, a, input, select, textarea, label, summary, kbd, [role="button"], [tabindex], [onclick]';
// the panel shows the part of the page where there is something (a dialog, the list), this big: 2.4 mm a CSS pixel at
// 1.35 m, a 12 px text some 29 mm high; at most 2.2 by 1.4 m (a part larger than that is shown smaller)
const PX_M = 0.0024, MAX_W = 2.2, MAX_H = 1.4, MARGIN = 14; // (m a px, m, m, px)
const PANEL_DISTANCE = 1.35;
const MAX_CANVAS = 1600; // px across

const KEYBOARD_ROWS = [['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'], ['Q', 'W', 'E', 'R', 'T', 'Z', 'U', 'I', 'O', 'P', '↵'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '-', '✕'], ['Y', 'X', 'C', 'V', 'B', 'N', 'M', '.', '@', '␣']];

/** The KeyboardEvent key and code for a key cap's text ("Space", "Enter", "Q", "1", "↑"); null for none */
export function keyOfCap(text) {
  const t = String(text || '').trim();
  const named = {
    Space: [' ', 'Space'], Leertaste: [' ', 'Space'], Enter: ['Enter', 'Enter'], '↵': ['Enter', 'Enter'], Esc: ['Escape', 'Escape'],
    Tab: ['Tab', 'Tab'], Shift: ['Shift', 'ShiftLeft'], '↑': ['ArrowUp', 'ArrowUp'], '↓': ['ArrowDown', 'ArrowDown'],
    '←': ['ArrowLeft', 'ArrowLeft'], '→': ['ArrowRight', 'ArrowRight']
  };
  if (named[t]) return { key: named[t][0], code: named[t][1] };
  if (/^[A-Za-z]$/.test(t)) return { key: t.toLowerCase(), code: `Key${t.toUpperCase()}` };
  if (/^[0-9]$/.test(t)) return { key: t, code: `Digit${t}` };
  return null;
}

/** A point on the panel (u, v from the bottom left, as three.js's uv) as the window's client coordinates; `view` the
 *  part of the window the panel shows ({ x, y, w, h }, client px) */
export function panelToClient(u, v, view) {
  return { x: view.x + u * view.w, y: view.y + (1 - v) * view.h };
}

/** The part of the window ({ w, h }) to show: the boxes drawn with something in them (`content`), and those of the
 *  HUD's key bar and toolbar (`ambient`) when `withAmbient`, a margin round them; the whole window when there is none */
export function viewOf(content, ambient, withAmbient, w, h, margin = MARGIN) {
  let b = content ? { ...content } : null;
  if (withAmbient && ambient) b = b ? union(b, ambient) : { ...ambient };
  if (!b) return { x: 0, y: 0, w, h };
  const x0 = Math.max(0, b.x0 - margin), y0 = Math.max(0, b.y0 - margin);
  const x1 = Math.min(w, b.x1 + margin), y1 = Math.min(h, b.y1 + margin);
  if (x1 - x0 < 8 || y1 - y0 < 8) return { x: 0, y: 0, w, h };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function union(a, b) {
  return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
}

export function createXRDom({ renderer, rig, camera, glCanvas, headPose, missionActive = () => false, extraTargets = [] }) {
  const xr = renderer.xr;
  let canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d');
  let drawn = []; // (the images and canvases drawn in this pass: one of them may have tainted the canvas)
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  const panelMat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), panelMat);
  panel.name = 'XR page panel';
  panel.renderOrder = 30;
  panel.frustumCulled = false;
  panel.visible = false;
  rig.add(panel);

  // the keyboard under the panel, while a text field has the focus
  const kbCanvas = document.createElement('canvas');
  kbCanvas.width = 1100; kbCanvas.height = 400;
  const kbTexture = new THREE.CanvasTexture(kbCanvas);
  kbTexture.colorSpace = THREE.SRGBColorSpace;
  const keyboard = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.32), new THREE.MeshBasicMaterial({ map: kbTexture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  keyboard.name = 'XR keyboard';
  keyboard.renderOrder = 31;
  keyboard.frustumCulled = false;
  keyboard.visible = false;
  panel.add(keyboard);

  // the ray and the point it meets
  const rayMat = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 1, 6).translate(0, 0.5, 0).rotateX(-Math.PI / 2), rayMat);
  ray.name = 'XR pointer ray';
  ray.renderOrder = 32;
  ray.frustumCulled = false;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false }));
  dot.renderOrder = 33;
  dot.visible = false;
  rig.add(dot);
  const pointers = [0, 1].map((i) => {
    const c = xr.getController(i);
    c.userData.handedness = null;
    c.addEventListener('connected', (e) => { c.userData.handedness = e.data?.handedness || null; });
    c.addEventListener('disconnected', () => { c.userData.handedness = null; });
    rig.add(c);
    return c;
  });

  const state = {
    forced: false, content: false, size: { w: 1, h: 1 }, view: { x: 0, y: 0, w: 1, h: 1 }, bounds: null, ambientBounds: null, typing: null, scale: 1, drawT: 0, placed: false,
    hover: null, mode: null, caps: [], x: 0, y: 0, down: null, downKey: null, capture: null, kbHover: null, tainted: new WeakSet(),
    lastTrigger: false, scrollAcc: 0, uiHit: false
  };
  const raycaster = new THREE.Raycaster();
  const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
  const headLocal = new THREE.Vector3(), headQ = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ');

  // (a mission that captures the pointer: the synthetic pointer has no browser pointer behind it, which
  // setPointerCapture refuses; the capture is kept here instead, and the moves and the release go to its element)
  const realSet = Element.prototype.setPointerCapture, realRelease = Element.prototype.releasePointerCapture, realHas = Element.prototype.hasPointerCapture;
  Element.prototype.setPointerCapture = function (id) {
    if (id === XR_POINTER_ID) { state.capture = this; return; }
    return realSet.call(this, id);
  };
  Element.prototype.releasePointerCapture = function (id) {
    if (id === XR_POINTER_ID) { if (state.capture === this) state.capture = null; return; }
    return realRelease.call(this, id);
  };
  Element.prototype.hasPointerCapture = function (id) {
    if (id === XR_POINTER_ID) return state.capture === this;
    return realHas.call(this, id);
  };

  // --- drawing the page ---------------------------------------------------------------------------------------------
  const range = document.createRange();
  function draw() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    const s = Math.min(1, MAX_CANVAS / w);
    const cw = Math.round(w * s), ch = Math.round(h * s);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw; canvas.height = ch;
      texture.dispose(); // (a new size: a new texture on the GPU)
    }
    state.size = { w, h };
    state.scale = s;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    state.content = false;
    state.bounds = null; state.ambientBounds = null;
    drawn = [];
    state.caps = [];
    // (the key bar and the toolbar with the rest, but not round a dialog over the game: there they'd make it small)
    const dialog = [...document.querySelectorAll('.mission-overlay, #mission-overlay')].some((o) => !o.hidden && o.getClientRects().length);
    state.menuOnly = state.forced && !dialog;
    walk(document.body, 1, null, false);
    state.view = viewOf(state.bounds, state.ambientBounds, !dialog, w, h);
    // (the menu opened from the wrist closes once a dialog it led to is done: a mission picked and started)
    if (state.forced && state.hadDialog && !dialog) state.forced = false;
    state.hadDialog = dialog;
    const v = state.view;
    texture.repeat.set(v.w / w, v.h / h);
    texture.offset.set(v.x / w, 1 - (v.y + v.h) / h);
    // what the ray points at, outlined
    const hov = state.mode === 'ui' && state.hover ? state.hover.closest(CLICKABLE) : null;
    if (hov) {
      const r = hov.getBoundingClientRect();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#9fe0ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(r.left - 2, r.top - 2, r.width + 4, r.height + 4, 8);
      ctx.stroke();
    }
    // (a cross-origin image or canvas taints the canvas for good, and the texture's upload would throw: a fresh canvas,
    // without what was drawn of images this time, from the next pass on)
    try { ctx.getImageData(0, 0, 1, 1); } catch {
      for (const el of drawn) state.tainted.add(el);
      canvas = document.createElement('canvas');
      ctx = canvas.getContext('2d');
      texture.image = canvas;
      texture.dispose();
      state.drawT = 0;
      return;
    }
    texture.needsUpdate = true;
  }

  function walk(el, alpha, clip, ambient) {
    if (el === glCanvas || el.matches(LEFT_OUT)) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' && !el.children.length) return;
    const op = alpha * (parseFloat(cs.opacity) || (cs.opacity === '0' ? 0 : 1));
    if (op < 0.02) return;
    // (the toolbar only with the wrist's menu: by itself it would spread the panel over the whole window)
    if (!state.forced && el.matches(TOOLBAR)) return;
    if (state.menuOnly && el.matches(KEY_BAR)) return; // (and with it, the toolbar alone: big enough to read)
    const amb = ambient || el.matches(AMBIENT);
    const r = el.getBoundingClientRect();
    const wrapper = glCanvas && el.contains(glCanvas) || el.id === 'canvas-container';
    // (the key caps as drawn: the key bar lets the mouse through, pointer-events none, so the page can't name them)
    if (el.tagName === 'KBD' && r.width > 0 && !el.closest('button, a')) state.caps.push({ el, r }); // (the page's full-screen parents: their backgrounds are the 3D view's)
    // (a dialog's backdrop over the whole window, dimming the game: not in VR, where it would hide the world and make the
    // panel as big as the window)
    const backdrop = r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.9 && !/^(CANVAS|IMG|VIDEO)$/.test(el.tagName);
    if (r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !wrapper && !backdrop && el !== document.body) {
      if (drawBox(el, cs, r, op, clip)) grow(amb, r, clip);
    }
    let inner = clip;
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') inner = intersect(clip, r);
    if (inner && (inner.w <= 0 || inner.h <= 0)) return;
    for (const child of el.childNodes) {
      if (child.nodeType === 3) {
        if (cs.visibility !== 'hidden' && drawText(child, cs, op, inner)) grow(amb, r, inner);
      } else if (child.nodeType === 1) walk(child, op, inner, amb);
    }
  }

  // what was drawn, as two boxes: the content's and the key bar's and toolbar's
  function grow(amb, r, clip) {
    let b = { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom };
    if (clip) b = { x0: Math.max(b.x0, clip.x), y0: Math.max(b.y0, clip.y), x1: Math.min(b.x1, clip.x + clip.w), y1: Math.min(b.y1, clip.y + clip.h) };
    if (b.x1 <= b.x0 || b.y1 <= b.y0) return;
    if (amb) state.ambientBounds = state.ambientBounds ? union(state.ambientBounds, b) : b;
    else { state.content = true; state.bounds = state.bounds ? union(state.bounds, b) : b; }
  }

  function clipTo(clip) {
    if (!clip) return;
    ctx.beginPath();
    ctx.rect(clip.x, clip.y, clip.w, clip.h);
    ctx.clip();
  }

  function drawBox(el, cs, r, op, clip) {
    let drew = false;
    ctx.save();
    clipTo(clip);
    ctx.globalAlpha = op;
    const radius = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, r.width / 2, r.height / 2);
    const bg = cs.backgroundColor;
    if (bg && bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg)) {
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(r.left, r.top, r.width, r.height, radius);
      ctx.fill();
      drew = true;
    } else if (cs.backgroundImage && cs.backgroundImage.startsWith('linear-gradient')) {
      // (a gradient: its first colour, enough to see the button)
      const m = /rgba?\([^)]*\)|#[0-9a-f]{3,8}/i.exec(cs.backgroundImage);
      if (m) { ctx.fillStyle = m[0]; ctx.beginPath(); ctx.roundRect(r.left, r.top, r.width, r.height, radius); ctx.fill(); drew = true; }
    }
    const bw = parseFloat(cs.borderTopWidth) || 0;
    if (bw > 0 && cs.borderTopStyle !== 'none' && !/rgba\([^)]*,\s*0\)$/.test(cs.borderTopColor)) {
      ctx.strokeStyle = cs.borderTopColor;
      ctx.lineWidth = bw;
      ctx.beginPath();
      ctx.roundRect(r.left + bw / 2, r.top + bw / 2, r.width - bw, r.height - bw, radius);
      ctx.stroke();
      drew = true;
    }
    const tag = el.tagName;
    if ((tag === 'CANVAS' || tag === 'IMG' || tag === 'VIDEO') && !state.tainted.has(el)) {
      try {
        if (tag !== 'IMG' || el.complete && el.naturalWidth && sameOrigin(el.currentSrc || el.src)) {
          drawn.push(el);
          ctx.drawImage(el, r.left, r.top, r.width, r.height);
          drew = true;
        }
      } catch { state.tainted.add(el); }
    }
    if (tag === 'INPUT' && !['checkbox', 'radio', 'range', 'hidden', 'button', 'submit'].includes(el.type) || tag === 'TEXTAREA' || tag === 'SELECT') {
      const text = tag === 'SELECT' ? el.selectedOptions?.[0]?.textContent || '' : el.value || el.placeholder || '';
      ctx.font = font(cs);
      ctx.fillStyle = el.value || tag === 'SELECT' ? cs.color : 'rgba(160,170,185,0.9)';
      ctx.textBaseline = 'middle';
      const pad = parseFloat(cs.paddingLeft) || 6;
      ctx.fillText(text + (document.activeElement === el && tag !== 'SELECT' ? '|' : ''), r.left + pad, r.top + r.height / 2, r.width - pad * 2);
      drew = true;
    } else if (tag === 'INPUT' && (el.type === 'button' || el.type === 'submit') && el.value) {
      ctx.font = font(cs);
      ctx.fillStyle = cs.color;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillText(el.value, r.left + r.width / 2, r.top + r.height / 2, r.width);
      ctx.textAlign = 'left';
    }
    ctx.restore();
    return drew;
  }

  function drawText(node, cs, op, clip) {
    const raw = node.nodeValue;
    if (!raw || !raw.trim()) return false;
    range.selectNodeContents(node);
    const rects = range.getClientRects();
    if (!rects.length) return false;
    ctx.save();
    clipTo(clip);
    ctx.globalAlpha = op;
    ctx.font = font(cs);
    ctx.fillStyle = cs.color;
    ctx.textBaseline = 'middle';
    const tt = cs.textTransform;
    const shape = (t) => (tt === 'uppercase' ? t.toUpperCase() : tt === 'lowercase' ? t.toLowerCase() : t);
    if (rects.length === 1) {
      const r = rects[0];
      ctx.fillText(shape(raw.replace(/\s+/g, ' ').trim()), r.left, r.top + r.height / 2);
    } else {
      // wrapped over lines: word by word where the page put each
      const re = /\S+/g;
      let m;
      while ((m = re.exec(raw))) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const r = range.getBoundingClientRect();
        if (r.width) ctx.fillText(shape(m[0]), r.left, r.top + r.height / 2);
      }
    }
    ctx.restore();
    return true;
  }

  // --- the keyboard ---------------------------------------------------------------------------------------------------
  function drawKeyboard() {
    const k = kbCanvas.getContext('2d');
    k.clearRect(0, 0, kbCanvas.width, kbCanvas.height);
    k.fillStyle = 'rgba(12,18,28,0.9)';
    k.beginPath(); k.roundRect(0, 0, kbCanvas.width, kbCanvas.height, 24); k.fill();
    k.font = '600 40px system-ui, sans-serif';
    k.textAlign = 'center';
    k.textBaseline = 'middle';
    KEYBOARD_ROWS.forEach((row, ri) => row.forEach((cap, ci) => {
      const { x, y, w, h } = keyRect(ri, ci);
      k.fillStyle = state.kbHover === cap ? '#0b6cff' : 'rgba(255,255,255,0.12)';
      k.beginPath(); k.roundRect(x, y, w, h, 12); k.fill();
      k.fillStyle = '#fff';
      k.fillText(cap, x + w / 2, y + h / 2);
    }));
    kbTexture.needsUpdate = true;
  }
  const keyRect = (ri, ci) => ({ x: 20 + ci * 96 + (ri % 2) * 10, y: 20 + ri * 92, w: 86, h: 82 });
  function keyAt(u, v) {
    const px = u * kbCanvas.width, py = (1 - v) * kbCanvas.height;
    for (let ri = 0; ri < KEYBOARD_ROWS.length; ri++) {
      for (let ci = 0; ci < KEYBOARD_ROWS[ri].length; ci++) {
        const r = keyRect(ri, ci);
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return KEYBOARD_ROWS[ri][ci];
      }
    }
    return null;
  }
  function typeKey(cap) {
    const field = document.activeElement;
    if (!isTextField(field)) return;
    if (cap === '✕') { field.blur(); return; }
    if (cap === '↵') {
      key(field, 'keydown', 'Enter', 'Enter');
      key(field, 'keyup', 'Enter', 'Enter');
      if (field.form && document.activeElement === field) field.form.requestSubmit?.();
      return;
    }
    let value = field.value;
    if (cap === '⌫') value = value.slice(0, -1);
    else {
      const ch = cap === '␣' ? ' ' : cap.toLowerCase();
      if (field.type === 'number' && !/[0-9.-]/.test(ch)) return;
      value += ch;
    }
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const isTextField = (el) => !!el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button', 'submit', 'hidden'].includes(el.type));

  // --- the pointer --------------------------------------------------------------------------------------------------
  function pointerController() {
    return pointers.find((c) => c.userData.handedness === 'right') || pointers.find((c) => c.userData.handedness) || null;
  }

  /** Each frame, before the controllers drive: `right` the right controller's gamepad (trigger, stick); `head` the
   *  camera (its pose in the world, the flat projection) */
  function update(dt, right) {
    if (!xr.isPresenting) return;
    rig.updateMatrixWorld(true);
    // the page, a few times a second (a dialog's text, a game's canvas)
    state.drawT -= dt;
    if (state.drawT <= 0) {
      state.drawT = state.content || state.forced ? 0.1 : 0.25;
      draw();
    }
    const show = state.content || state.forced;
    if (show && !panel.visible) state.placed = false;
    panel.visible = show;
    // (the keyboard for a field the ray clicked into, not one a dialog focuses by itself, the list's search)
    keyboard.visible = show && isTextField(document.activeElement) && document.activeElement === state.typing;
    if (keyboard.visible) drawKeyboard();
    if (show) placePanel(dt);

    const c = pointerController();
    const trigger = !!right && ((right.buttons?.[0]?.value ?? 0) > 0.5 || !!right.buttons?.[0]?.pressed);
    const pressed = trigger && !state.lastTrigger, released = !trigger && state.lastTrigger;
    state.lastTrigger = trigger;
    state.uiHit = false;
    if (!c) { ray.visible = false; dot.visible = false; return; }
    if (ray.parent !== c) c.add(ray);
    c.updateMatrixWorld(true);
    tmpM.extractRotation(c.matrixWorld);
    raycaster.ray.origin.setFromMatrixPosition(c.matrixWorld);
    raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tmpM).normalize();
    const targets = [];
    if (keyboard.visible) targets.push(keyboard);
    if (panel.visible) targets.push(panel);
    // (other things to press with the ray: the wrist panel's menu, js/xr.js)
    for (const t of extraTargets) if (t.mesh.parent && t.mesh.visible) targets.push(t.mesh);
    const hit = targets.length ? raycaster.intersectObjects(targets, false)[0] : null;
    state.last = hit; // (for the debug read-out only)
    ray.visible = panel.visible || missionActive() || !!hit;
    ray.scale.set(1, 1, hit ? hit.distance : 3);
    dot.visible = !!hit;
    if (hit) dot.position.copy(rig.worldToLocal(tmpV.copy(hit.point)));

    const extra = hit && extraTargets.find((t) => t.mesh === hit.object);
    if (extra) {
      state.uiHit = true;
      if (pressed) extra.onPress(hit.uv);
      return;
    }
    // the keyboard
    if (hit?.object === keyboard) {
      state.uiHit = true;
      const cap = keyAt(hit.uv.x, hit.uv.y);
      if (cap !== state.kbHover) { state.kbHover = cap; }
      if (pressed && cap) typeKey(cap);
      return;
    }
    state.kbHover = null;

    // the panel: the element under the ray
    let target = null, x = 0, y = 0;
    if (hit) {
      ({ x, y } = panelToClient(hit.uv.x, hit.uv.y, state.view));
      // (the topmost of the page's own elements there: not the 3D view, nor what wraps it full-screen, nor a left-out
      // HUD corner; a browser's or an emulator's layer over the page is passed through)
      for (const el of document.elementsFromPoint(x, y)) {
        if (el === glCanvas || glCanvas && el.contains(glCanvas) || el.id === 'canvas-container' || el === document.documentElement) continue;
        if (!el.closest(LEFT_OUT)) target = el;
        break;
      }
      for (let i = state.caps.length - 1; i >= 0; i--) {
        const { el, r } = state.caps[i];
        if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3 && el.isConnected) { target = el; break; }
      }
    }
    if (target || state.down?.mode === 'ui') {
      state.uiHit = true;
      state.mode = 'ui';
      if (!target) target = state.down.target;
      pointerAt(target, x, y, pressed, released);
      // the right stick: scrolls what is pointed at
      const sy = right?.axes?.[3] ?? 0;
      if (Math.abs(sy) > 0.2) scrollUnder(target, sy * 900 * dt);
      return;
    }
    // the world: where the ray aims, as the flat camera sees it, to the game's canvas (a mission's aim and shot)
    state.mode = 'world';
    if (!glCanvas || !(missionActive() || state.down)) { if (state.down) release(); return; }
    tmpV.copy(raycaster.ray.direction).multiplyScalar(40).add(raycaster.ray.origin);
    const local = tmpV.clone().applyMatrix4(camera.matrixWorldInverse);
    if (local.z >= 0) return; // (behind the camera)
    tmpV.project(camera);
    if (Math.abs(tmpV.x) > 1.2 || Math.abs(tmpV.y) > 1.2) return;
    const wx = (tmpV.x + 1) / 2 * state.size.w, wy = (1 - tmpV.y) / 2 * state.size.h;
    pointerAt(state.capture || glCanvas, wx, wy, pressed, released);
  }

  function pointerAt(target, x, y, pressed, released) {
    const moved = Math.abs(x - state.x) > 0.5 || Math.abs(y - state.y) > 0.5 || target !== state.hover;
    const to = state.capture || target;
    if (moved) {
      if (target !== state.hover) {
        if (state.hover) fire(state.hover, 'pointerout', x, y, state.down ? 1 : 0);
        fire(target, 'pointerover', x, y, state.down ? 1 : 0);
      }
      fire(to, 'pointermove', x, y, state.down ? 1 : 0);
      fire(to, 'mousemove', x, y, state.down ? 1 : 0);
    }
    state.hover = target; state.x = x; state.y = y;
    if (pressed) {
      state.down = { target: to, mode: state.mode };
      fire(to, 'pointerdown', x, y, 1);
      fire(to, 'mousedown', x, y, 1);
      const focusable = target.closest?.('input, textarea, select, button, a, [tabindex]');
      if (focusable) { focusable.focus?.(); if (state.mode === 'ui' && isTextField(focusable)) state.typing = focusable; }
      else if (isTextField(document.activeElement) && state.mode === 'ui') document.activeElement.blur();
      // a key cap pressed: the key (not one in a button, whose click is the button's)
      const cap = state.mode === 'ui' ? target.closest?.('kbd') : null;
      if (cap && !cap.closest('button, a')) {
        const k = keyOfCap(cap.textContent);
        if (k) { state.downKey = k; key(document.body, 'keydown', k.key, k.code); }
      }
    }
    if (released && state.down) release(x, y);
  }

  function release(x = state.x, y = state.y) {
    const { target } = state.down;
    const up = state.capture || target;
    fire(up, 'pointerup', x, y, 0);
    fire(up, 'mouseup', x, y, 0);
    const under = state.mode === 'ui' ? state.hover : up;
    if (under && (under === target || target.contains?.(under) || under.contains?.(target))) fire(target, 'click', x, y, 0);
    if (state.downKey) { key(document.body, 'keyup', state.downKey.key, state.downKey.code); state.downKey = null; }
    state.capture = null;
    state.down = null;
  }

  function scrollUnder(el, dy) {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1) { e.scrollTop += dy; return; }
    }
  }

  // the panel before the head, where it looks when the panel comes up, and again once the head has turned well away
  function placePanel(dt) {
    const { w, h } = state.view;
    const k = Math.min(PX_M, MAX_W / w, MAX_H / h);
    const pw = w * k, ph = h * k;
    panel.scale.set(pw, ph, 1);
    keyboard.position.set(0, -0.5 - 0.2 / ph, 0.02);
    keyboard.scale.set(1 / pw, 1 / ph, 1);
    // (the head in the rig, as the headset last reported it: js/xr.js; none yet in the session's first frames)
    const head = headPose();
    if (!head) return;
    head.decompose(headLocal, headQ, tmpS);
    euler.setFromQuaternion(headQ);
    const yaw = euler.y;
    const off = Math.atan2(Math.sin(yaw - panel.rotation.y), Math.cos(yaw - panel.rotation.y));
    if (!state.placed || Math.abs(off) > 0.9) {
      state.placed = true;
      state.targetYaw = yaw;
    }
    const ease = Math.min(1, dt * 4);
    const target = state.targetYaw ?? yaw;
    const cur = panel.rotation.y + Math.atan2(Math.sin(target - panel.rotation.y), Math.cos(target - panel.rotation.y)) * (panel.userData.init ? ease : 1);
    panel.userData.init = true;
    panel.rotation.set(0, cur, 0);
    panel.position.set(headLocal.x - Math.sin(cur) * PANEL_DISTANCE, headLocal.y - 0.12, headLocal.z - Math.cos(cur) * PANEL_DISTANCE);
  }

  return {
    update,
    /** Whether the ray is on the page (the trigger and the right stick are then the page's, not the vehicle's) */
    get capturing() { return xr.isPresenting && (state.uiHit || state.down?.mode === 'ui'); },
    get shown() { return panel.visible; },
    get menuOpen() { return state.forced; },
    get debug() {
      const h = state.last;
      return { hit: h ? h.object.name : null, uv: h?.uv ? [+h.uv.x.toFixed(3), +h.uv.y.toFixed(3)] : null, mode: state.mode, hover: state.hover ? `${state.hover.tagName}.${state.hover.className || ''}` : null };
    },
    toggleMenu() { state.forced = !state.forced; state.hadDialog = false; state.drawT = 0; },
    end() {
      if (state.down) release();
      panel.visible = false; keyboard.visible = false; ray.visible = false; dot.visible = false;
      state.forced = false; state.placed = false; panel.userData.init = false;
    },
    /** (tests) where the client point (x, y) lies on the panel, in the rig's frame */
    panelPoint(x, y) {
      const u = (x - state.view.x) / state.view.w, v = 1 - (y - state.view.y) / state.view.h;
      return new THREE.Vector3(u - 0.5, v - 0.5, 0).applyMatrix4(panel.matrix);
    },
    panel
  };
}

const XR_POINTER_ID = 41;

function fire(target, type, x, y, buttons) {
  if (!target) return;
  const init = {
    bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons,
    pointerId: XR_POINTER_ID, pointerType: 'mouse', isPrimary: true, width: 1, height: 1, pressure: buttons ? 0.5 : 0, view: window
  };
  const Ctor = type.startsWith('pointer') ? PointerEvent : MouseEvent;
  target.dispatchEvent(new Ctor(type, init));
}

function key(target, type, k, code) {
  target.dispatchEvent(new KeyboardEvent(type, { key: k, code, bubbles: true, cancelable: true, composed: true }));
}

function font(cs) {
  return `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
}

function sameOrigin(url) {
  try { const u = new URL(url, location.href); return u.origin === location.origin || u.protocol === 'data:' || u.protocol === 'blob:'; } catch { return false; }
}

function intersect(clip, r) {
  const box = { x: r.left, y: r.top, w: r.width, h: r.height };
  if (!clip) return box;
  const x = Math.max(clip.x, box.x), y = Math.max(clip.y, box.y);
  return { x, y, w: Math.min(clip.x + clip.w, box.x + box.w) - x, h: Math.min(clip.y + clip.h, box.y + box.h) - y };
}
