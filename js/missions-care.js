import { t } from './i18n.js';
import {
  CAST, CAST_STAGES, createCastGame, castStep, castPickLeg, castPickLength, castConfirm, castInk, castGaps, castLumps, padShare, wrapSpeed, wetWindow,
  wrappedText, patientDoneText
} from './missions-data-care.js';
import { el } from './dom.js';

// js/missions-care.js
// The runtime of the gentle job (js/missions-data-care.js has their definitions and the pure logic): js/missions.js
// merges CARE_FEATURES into its features, a mission asks for one by def.features.
//  - castRoom: the plaster room on a canvas over the view, the walker waiting at the door (as js/missions-resort.js waxBench).
// Everything is built on demand and goes with the run's group or its cleanups; the games run on the mission's frame time.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const live = (run) => run.phase === 'running' || run.phase === 'ready';
const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };

const STYLE = `
.cr-hud{position:fixed;left:50%;bottom:var(--keybar-clear,54px);transform:translateX(-50%);z-index:40;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;font-family:Inter,system-ui,sans-serif;color:#fff;width:min(460px,calc(100vw - 20px))}
.cr-hud[hidden],.cr-game[hidden]{display:none!important}
.cr-card{background:rgba(10,12,20,.8);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:8px 12px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 6px 24px rgba(0,0,0,.35);font-size:13px;font-variant-numeric:tabular-nums;text-align:center}
.cr-card b{font-size:18px}
.cr-pop{font:900 22px Inter,system-ui,sans-serif;color:#ffe14f;text-shadow:0 2px 14px rgba(0,0,0,.6);min-height:28px;text-align:center}
.cr-pop.bad{color:#ff6b6b}
.cr-row{display:flex;align-items:center;gap:8px;width:100%;font-size:12px;font-weight:700;text-shadow:0 1px 4px rgba(0,0,0,.7)}
.cr-row>span:first-child{width:62px;text-align:right}
.cr-bar{position:relative;flex:1;height:14px;border-radius:7px;background:rgba(10,12,20,.75);border:1px solid rgba(255,255,255,.2);overflow:hidden}
.cr-bar i{position:absolute;top:0;bottom:0;display:block}
.cr-bar .fill{left:0;background:linear-gradient(90deg,#ff7a59,#ffd34f 45%,#6fe27d)}
.cr-bar .zone{background:rgba(120,235,120,.55)}
.cr-bar .needle{width:4px;margin-left:-2px;background:#fff;box-shadow:0 0 6px #fff}
body.touch-enabled .cr-hud{bottom:calc(max(12px,env(safe-area-inset-bottom)) + var(--touch-clear, 200px))}
.cr-game{position:fixed;inset:0;z-index:38;display:flex;align-items:flex-start;justify-content:center;padding-top:196px;box-sizing:border-box;background:rgba(12,18,20,.88);font-family:Inter,system-ui,sans-serif;color:#fff}
.cr-game-box{display:flex;flex-direction:column;gap:8px;align-items:center;max-width:calc(100vw - 16px)}
.cr-game canvas{border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.5);touch-action:none;max-width:calc(100vw - 16px);background:#222}
body.cr-busy .gta-prompt,body.cr-busy .touch-use,body.cr-busy .mission-prompt,body.cr-busy #touch-controls{display:none!important}
@media (max-width:640px){.cr-game{padding-top:calc(env(safe-area-inset-top,0px) + 168px)}}
@media (max-height:500px){.cr-game{padding-top:4px;z-index:46}.cr-game .cr-card{padding:2px 8px;font-size:11px}.cr-game-box{gap:3px}.cr-hud{bottom:4px;gap:3px}.cr-pop{font-size:16px;min-height:18px}}
`;
function addStyle(run) {
  const s = el('style');
  s.textContent = STYLE;
  document.head.append(s);
  run.cleanups.push(() => s.remove());
}

/** A small sound on the city's mix (silent when off) */
function blip(run, kind = 'pock') {
  const a = run.hooks.audio;
  if (!a || !a.enabled || !a.context || a.context.state !== 'running' || !a.mix) return;
  const ctx = a.context, now = ctx.currentTime, g = ctx.createGain();
  g.connect(a.mix);
  if (kind === 'crunch' || kind === 'flap') {
    const n = Math.floor(ctx.sampleRate * (kind === 'flap' ? 0.5 : 0.12)), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.5) * (kind === 'flap' ? 0.5 + 0.5 * Math.sign(Math.sin(i / 320)) : 1);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'flap' ? 1400 : 2400;
    g.gain.value = kind === 'flap' ? 0.5 : 0.16;
    src.connect(f).connect(g); src.start(now);
    return;
  }
  const o = ctx.createOscillator(); o.type = kind === 'good' ? 'triangle' : 'sine';
  o.frequency.setValueAtTime(kind === 'good' ? 880 : kind === 'bad' ? 180 : 520, now);
  if (kind === 'good') o.frequency.setValueAtTime(1320, now + 0.08);
  g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.3, now + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'good' ? 0.22 : 0.09));
  o.connect(g); o.start(now); o.stop(now + 0.25);
}


// =====================================================================================================================
// The plaster room
// =====================================================================================================================
const WW = 640, WH = 430;
const LEG_X0 = 66, LEG_X1 = 574, LEG_Y = 214, LEG_H = 60;
const BTN = [{ x: 80, y: 352, w: 220, h: 58 }, { x: 340, y: 352, w: 220, h: 58 }];
const DONE_BTN = { x: 430, y: 356, w: 180, h: 54 };
const BUCKET = { x: 220, y: 150, w: 200, h: 190 };
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const canvasPoint = (canvas, e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * WW, y: ((e.clientY - r.top) / r.height) * WH }; };
const legU = (x) => clamp((x - LEG_X0) / (LEG_X1 - LEG_X0), 0, 1);

/** The walker waits at the door: frozen and out of sight */
function holdPlayer(run, on) {
  const cm = run.hooks.controllerManager;
  if (on) {
    if (run._crHeld) return;
    run._crHeld = { had: 'personDriver' in cm, prev: cm.personDriver };
    cm.personDriver = (dt, m) => { m.entities.person.speed = 0; };
    document.body.classList.add('cr-busy');
    cm.setEntityHidden?.('person', true);
  } else if (run._crHeld) {
    const h = run._crHeld;
    run._crHeld = null;
    document.body.classList.remove('cr-busy');
    cm.setEntityHidden?.('person', false);
    if (h.had) cm.personDriver = h.prev ?? null; else delete cm.personDriver;
    run.hooks.cameraSystem?.resetForTeleport?.();
  }
}

const CAST_ROOM = {
  // (js/missions.js hides the game's own controls while this is true: at the plaster table; the walk to the Spital keeps them)
  ownControls: (run) => !!run.cx?.open,
  setup(run) {
    addStyle(run);
    const game = el('div', 'cr-game');
    game.hidden = true;
    const box_ = el('div', 'cr-game-box');
    const canvas = el('canvas');
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    canvas.width = Math.round(WW * dpr); canvas.height = Math.round(WH * dpr);
    const roomH = (globalThis.innerHeight || WH) - ((globalThis.innerHeight || WH) <= 500 ? 36 : 280); // (a phone on its side: the room takes the whole height)
    canvas.style.width = `${Math.max(240, Math.min(WW, (globalThis.innerWidth || WW) - 20, roomH * (WW / WH)))}px`;
    canvas.style.aspectRatio = `${WW} / ${WH}`;
    const c = canvas.getContext('2d');
    c.scale(dpr, dpr);
    const info = el('div', 'cr-card', '');
    box_.append(info, canvas);
    game.append(box_);
    document.body.append(game);
    run.cleanups.push(() => game.remove());
    const cx = run.cx = { game, canvas, c, info, open: false, finger: null, last: null, press: false, keys: { left: false, right: false, hold: false }, pop: null, strokes: [] };
    run.listen(canvas, 'pointerdown', (e) => {
      e.preventDefault();
      const g = run.state.room;
      if (!g || run.phase !== 'running' || g.done) return;
      const p = canvasPoint(canvas, e), stage = g.patient.stage;
      if (stage === 'xray') { BTN.forEach((r, i) => { if (inRect(p, r)) CAST_ROOM.pick(run, i); }); return; }
      if (stage === 'angle' && inRect(p, DONE_BTN)) { castConfirm(g); return; }
      if (stage === 'sign' && inRect(p, DONE_BTN)) { CAST_ROOM.finishSign(run); return; }
      if (stage === 'wet') { if (inRect(p, BUCKET)) { canvas.setPointerCapture?.(e.pointerId); cx.press = true; } return; }
      canvas.setPointerCapture?.(e.pointerId);
      if (stage === 'sign') { cx.strokes.push([p]); cx.last = p; return; }
      cx.finger = legU(p.x);
    });
    run.listen(canvas, 'pointermove', (e) => {
      const g = run.state.room;
      if (!g) return;
      const p = canvasPoint(canvas, e);
      if (g.patient.stage === 'sign' && cx.last) {
        castInk(g, Math.hypot(p.x - cx.last.x, p.y - cx.last.y));
        cx.strokes[cx.strokes.length - 1]?.push(p);
        cx.last = p;
      } else if (cx.finger != null) cx.finger = legU(p.x);
    });
    for (const ev of ['pointerup', 'pointercancel']) run.listen(canvas, ev, () => { cx.finger = null; cx.press = false; cx.last = null; });
    // the table's keys in the key bar (js/actions.js), by the step at hand; the keys themselves are key() below's
    const at = (...stages) => () => cx.open && run.phase === 'running' && stages.includes(run.state.room?.patient.stage);
    run.actions([
      { kind: 'hint', kbd: ['1', '2'], label: 'the leg, then the length', when: at('xray') },
      { kind: 'hint', kbd: ['Space'], label: 'held: the bandage in the water', when: at('wet') },
      { kind: 'hint', kbd: ['A', 'D'], label: 'the hand along the leg', when: at('pad', 'wrap', 'smooth') },
      { kind: 'hint', kbd: ['A', 'D'], label: 'the foot\'s angle', when: at('angle') },
      { kind: 'hint', kbd: ['Space'], label: 'done', when: at('angle', 'sign') }
    ]);
    run.listen(window, 'keyup', (e) => {
      if (e.code === 'ArrowRight' || e.code === 'KeyD') cx.keys.right = false;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') cx.keys.left = false;
      if (e.code === 'Space') cx.keys.hold = false;
    }, { capture: true });
  },
  reset(run) {
    const cx = run.cx;
    cx.open = false; cx.game.hidden = true; cx.finger = null; cx.press = false; cx.last = null; cx.pop = null; cx.strokes = [];
    cx.keys.left = cx.keys.right = cx.keys.hold = false;
    run.state.room = null;
    holdPlayer(run, false);
  },
  teardown(run) { run.cx.game.hidden = true; holdPlayer(run, false); },
  pick(run, i) {
    const g = run.state.room, p = g.patient;
    if (p.stage !== 'xray') return;
    if (!p.pickedLeg) castPickLeg(g, i === 0 ? 'left' : 'right');
    else castPickLength(g, i === 0 ? 'short' : 'long');
  },
  finishSign(run) {
    const g = run.state.room, p = g.patient;
    // (a keyboard: the hand signs by itself)
    if (p.ink <= 0) { castInk(g, 1); run.cx.strokes = [autoSignature()]; }
    castConfirm(g);
  },
  key(run, e) {
    const cx = run.cx;
    if (!cx.open || run.phase === 'intro') return;
    const g = run.state.room;
    if (e.code === 'Digit1' || e.code === 'Digit2') { swallow(e); if (!e.repeat && run.phase === 'running') CAST_ROOM.pick(run, e.code === 'Digit1' ? 0 : 1); return; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { swallow(e); cx.keys.right = true; return; }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { swallow(e); cx.keys.left = true; return; }
    if (e.code === 'Space') {
      swallow(e);
      if (e.repeat || !g || run.phase !== 'running') return;
      if (g.patient.stage === 'wet') cx.keys.hold = true;
      else if (g.patient.stage === 'sign') CAST_ROOM.finishSign(run);
      else castConfirm(g);
    }
  },
  update(run, ctx, dt) {
    const cx = run.cx;
    if (!cx.open && run.def.objectives[run.index]?.id === 'room' && live(run)) {
      cx.open = true; cx.game.hidden = false; run.state.room = createCastGame(7);
      holdPlayer(run, true);
    }
    const g = run.state.room;
    if (!cx.open || !g || run.phase !== 'running') return;
    const push = (cx.keys.right ? 1 : 0) - (cx.keys.left ? 1 : 0);
    castStep(g, { u: cx.finger, push, adjust: push, hold: cx.keys.hold || cx.press }, Math.min(dt, 0.05));
    for (const e of g.events) {
      if (e.kind === 'wrong-leg') { cx.pop = { text: 'That is the healthy leg!', good: false, t: 1.6 }; blip(run, 'bad'); }
      else if (e.kind === 'wrong-length') { cx.pop = { text: 'Wrong length: look where the break is', good: false, t: 1.6 }; blip(run, 'bad'); }
      else if (e.kind === 'right-leg') blip(run, 'good');
      else if (e.kind === 'wet') { cx.pop = e.err === 0 ? { text: 'Just right', good: true, t: 1.2 } : { text: e.soggy ? 'Too soggy' : 'Still dry', good: false, t: 1.2 }; blip(run, e.err === 0 ? 'good' : 'bad'); }
      else if (e.kind === 'wrapped') { cx.pop = { text: wrappedText(e.gaps, e.lumps), good: !e.gaps && !e.lumps, t: 1.6 }; blip(run, 'pock'); }
      else if (e.kind === 'hardened') { cx.pop = { text: 'The plaster has set', good: false, t: 1.2 }; blip(run, 'pock'); }
      else if (e.kind === 'smoothed') { cx.pop = { text: 'Smooth as a groomed piste', good: true, t: 1.2 }; blip(run, 'good'); }
      else if (e.kind === 'patient') { cx.pop = { text: patientDoneText(g.last.name, e.points), sub: g.last.quip, good: e.points >= 170, t: 3 }; blip(run, 'good'); cx.strokes = []; }
      else if (e.kind === 'stage' && e.stage !== 'sign') blip(run, 'pock');
    }
    g.events.length = 0;
    if (cx.pop) { cx.pop.t -= dt; if (cx.pop.t <= 0) cx.pop = null; }
  },
  after(run) {
    const cx = run.cx, g = run.state.room;
    if (run.phase === 'done' && cx.open) { cx.open = false; cx.game.hidden = true; holdPlayer(run, false); }
    if (!cx.open || !g) return;
    drawRoom(cx.c, cx, g);
    const stage = STAGE_HELP[g.patient.stage] || '';
    const html = `<b>${g.score}</b> ${t('pts')} · ${t('Patient')} ${Math.min(g.i + 1, 3)}/3 · ${t(stage)}`;
    if (cx.info._html !== html) { cx.info._html = html; cx.info.innerHTML = html; }
  }
};

const STAGE_HELP = {
  xray: 'read the X-ray: which leg, how long a cast (1, 2 or tap)',
  angle: 'set the angle: A/D or drag, then Space',
  pad: 'pad with cotton wool: drag, or hold D',
  wet: 'hold the bandage in the bucket: hold Space, let go in the green',
  wrap: 'wrap in even turns: up with D, back with A, or drag',
  smooth: 'smooth it before it sets: rub up and down, or hold D',
  sign: 'sign the cast: draw, or Space'
};
const STAGE_NAMES = { xray: 'X-ray', angle: 'Angle', pad: 'Padding', wet: 'Bucket', wrap: 'Wrap', smooth: 'Smooth', sign: 'Sign' };

/** A signature for those without a finger on the screen */
function autoSignature() {
  const pts = [];
  for (let i = 0; i <= 40; i++) pts.push({ x: 210 + i * 5.5, y: LEG_Y + Math.sin(i * 0.9) * 12 * (1 - i / 60) + Math.sin(i * 0.23) * 5 });
  return pts;
}

function button(c, r, text, hot = false) {
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.roundRect(r.x + 3, r.y + 4, r.w, r.h, 12); c.fill();
  c.fillStyle = hot ? '#2c8fe0' : '#37566f'; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 12); c.fill();
  c.fillStyle = '#fff'; c.font = '800 17px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, r.x + r.w / 2, r.y + r.h / 2 + 1, r.w - 12);
  c.textBaseline = 'alphabetic';
}

/** The leg from above: toes at the left, in the patient's skin colour, tapering */
function legPath(c, inset = 0) {
  const x0 = LEG_X0 - 34, x1 = LEG_X1 + 30, top = LEG_Y - LEG_H / 2 + inset, bot = LEG_Y + LEG_H / 2 - inset;
  c.beginPath();
  c.moveTo(x0, LEG_Y + 8);
  c.quadraticCurveTo(x0, top + 8, x0 + 42, top + 10);
  c.lineTo(x0 + 130, top + 14);
  c.quadraticCurveTo(x0 + 330, top + 2, x1, top - 6);
  c.lineTo(x1, bot + 6);
  c.quadraticCurveTo(x0 + 330, bot - 2, x0 + 130, bot - 12);
  c.lineTo(x0 + 42, bot - 8);
  c.quadraticCurveTo(x0, bot, x0, LEG_Y + 8);
  c.closePath();
}

function drawCells(c, p, stage) {
  const n = p.cells.length, w = (LEG_X1 - LEG_X0) / n;
  c.save();
  legPath(c);
  c.clip();
  p.cells.forEach((cell, i) => {
    const x = LEG_X0 + i * w, top = LEG_Y - LEG_H / 2 - 8, h = LEG_H + 16;
    if (stage === 'pad' || cell.layers < 0.25) {
      if (cell.pad > 0) {
        c.fillStyle = `rgba(250,248,240,${clamp(cell.pad, 0, 1) * 0.9})`;
        c.fillRect(x, top, w + 0.5, h);
        c.fillStyle = 'rgba(205,200,190,.8)';
        for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(x + ((k * 7 + i * 3) % w), top + ((k * 17 + i * 11) % h), 1.8, 0, 6.3); c.fill(); }
      }
    }
    if (cell.layers > 0.05) {
      const thin = cell.layers < CAST.wrap.gap, fat = cell.layers > CAST.wrap.lump;
      c.fillStyle = thin ? `rgba(244,240,228,${0.25 + cell.layers * 0.45})` : fat ? '#fffdf4' : '#f4f0e4';
      c.fillRect(x, top, w + 0.5, h);
      // the bandage's turns, slanted
      c.strokeStyle = thin ? 'rgba(160,150,130,.35)' : 'rgba(150,142,125,.55)'; c.lineWidth = 1;
      for (let k = -1; k < 2; k++) { c.beginPath(); c.moveTo(x + k * w, top); c.lineTo(x + (k + 1) * w, top + h); c.stroke(); }
      if (cell.smooth < 0.7 && stage !== 'wrap') {
        c.fillStyle = `rgba(150,142,125,${0.55 * (1 - cell.smooth)})`;
        for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + ((k * 5 + i * 7) % w), top + ((k * 23 + i * 13) % h), 2.4, 0, 6.3); c.fill(); }
      }
    }
  });
  c.restore();
  // what shows: a gap or a lump
  if (stage !== 'pad') p.cells.forEach((cell, i) => {
    if (cell.layers <= 0.05 && stage === 'wrap') return;
    const x = LEG_X0 + (i + 0.5) * w;
    if (cell.layers > CAST.wrap.lump) { c.fillStyle = '#fffdf4'; c.strokeStyle = 'rgba(190,120,60,.9)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, LEG_Y - LEG_H / 2 + 2, w * 0.6, 8, 0, 0, 6.3); c.fill(); c.stroke(); }
    else if (cell.layers < CAST.wrap.gap && (stage !== 'wrap' || p.pass === 1 ? (i + 0.5) / p.cells.length > p.u : false)) { c.strokeStyle = '#e8503a'; c.lineWidth = 2; c.strokeRect(x - w / 2 + 1, LEG_Y - 10, w - 2, 20); }
  });
}

function drawXray(c, p) {
  c.fillStyle = '#0f1518'; c.beginPath(); c.roundRect(150, 74, 340, 262, 10); c.fill();
  c.strokeStyle = '#9ec4d6'; c.lineWidth = 3; c.stroke();
  // as X-rays hang: the patient's right leg on the viewer's left, each with its lead marker
  const legs = [{ x: 240, side: 'right', mark: 'R' }, { x: 400, side: 'left', mark: 'L' }];
  for (const l of legs) {
    c.fillStyle = 'rgba(190,215,225,.16)'; c.beginPath(); c.roundRect(l.x - 40, 92, 80, 226, 30); c.fill();
    c.strokeStyle = '#eaf4f8'; c.lineCap = 'round';
    // thigh's end, knee at the top; the shin bone; the fibula; the ankle at the bottom
    c.lineWidth = 15; c.beginPath(); c.moveTo(l.x - 2, 94); c.lineTo(l.x - 2, 122); c.stroke();
    c.beginPath(); c.arc(l.x - 2, 130, 12, 0, 6.3); c.fillStyle = '#eaf4f8'; c.fill();
    c.lineWidth = 11; c.beginPath(); c.moveTo(l.x - 5, 146); c.lineTo(l.x - 5, 288); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(l.x + 13, 150); c.lineTo(l.x + 11, 290); c.stroke();
    c.beginPath(); c.arc(l.x + 1, 298, 11, 0, 6.3); c.fill();
    c.fillStyle = '#ffe14f'; c.font = '900 22px Inter, sans-serif'; c.textAlign = 'center'; c.fillText(l.mark, l.x - 54, 110);
    if (p.leg === l.side) {
      // the crack: a dark zig-zag across the shin (nothing else to see)
      const y = 146 + p.at * 142;
      c.strokeStyle = '#0f1518'; c.lineWidth = 3.5; c.lineCap = 'butt';
      c.beginPath(); c.moveTo(l.x - 13, y - 4); c.lineTo(l.x - 7, y + 4); c.lineTo(l.x - 2, y - 3); c.lineTo(l.x + 3, y + 4); c.stroke();
      c.beginPath(); c.moveTo(l.x + 7, y - 2); c.lineTo(l.x + 16, y + 3); c.stroke();
    }
  }
  c.fillStyle = '#d8e6ec'; c.font = '700 13px Inter, sans-serif'; c.textAlign = 'center';
  c.fillText(t('By the ankle: short cast. Up by the knee: long cast.'), 320, 331, 330);
  button(c, BTN[0], p.pickedLeg ? `1  ${t('Short cast')}` : `1  ${t('Left leg')}`, true);
  button(c, BTN[1], p.pickedLeg ? `2  ${t('Long cast')}` : `2  ${t('Right leg')}`, true);
}

function drawAngle(c, p) {
  const A = CAST.angle[p.length], long = p.length === 'long';
  const px = 300, py = 240, skin = '#e8bb96';
  const limb = (x, y, a, len, w, col) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.roundRect(0, -w / 2, len, w, w / 2); c.fill(); c.restore(); };
  const rad = (d) => (d * Math.PI) / 180;
  if (long) {
    // the knee, bent: the thigh lies flat, the shin hangs from it by the angle
    limb(px - 190, py, 0, 200, 50, skin);
    limb(px, py, rad(A.target), 200, 40, 'rgba(120,235,120,.45)');
    limb(px, py, rad(p.angle), 200, 40, skin);
    c.fillStyle = '#d9a981'; c.beginPath(); c.arc(px, py, 27, 0, 6.3); c.fill();
  } else {
    // the ankle: the shin lies flat, the foot stands off it by the angle
    limb(px - 230, py, 0, 240, 42, skin);
    limb(px, py, rad(-A.target), 96, 32, 'rgba(120,235,120,.45)');
    limb(px, py, rad(-p.angle), 96, 32, skin);
    c.fillStyle = '#d9a981'; c.beginPath(); c.arc(px, py, 22, 0, 6.3); c.fill();
  }
  c.fillStyle = '#fff'; c.font = '900 34px Inter, sans-serif'; c.textAlign = 'left';
  c.fillText(`${Math.round(p.angle)}°`, 440, 150);
  c.font = '700 14px Inter, sans-serif';
  c.fillStyle = '#c9f5cd'; c.fillText(`${t(long ? 'Knee' : 'Ankle')}: ${t('green is right')} (${A.target}°)`, 400, 176, 228);
  button(c, DONE_BTN, t('Hold it here'), true);
}

function drawWet(c, p) {
  const [lo, hi] = wetWindow(p), max = hi + CAST.wet.overflow, S = (v) => 150 + clamp(v / max, 0, 1) * 340;
  // the bucket
  c.fillStyle = '#7f96a6'; c.beginPath(); c.moveTo(BUCKET.x, BUCKET.y + 30); c.lineTo(BUCKET.x + BUCKET.w, BUCKET.y + 30); c.lineTo(BUCKET.x + BUCKET.w - 22, BUCKET.y + BUCKET.h); c.lineTo(BUCKET.x + 22, BUCKET.y + BUCKET.h); c.closePath(); c.fill();
  c.fillStyle = '#b8e0f2'; c.beginPath(); c.ellipse(BUCKET.x + BUCKET.w / 2, BUCKET.y + 30, BUCKET.w / 2, 14, 0, 0, 6.3); c.fill();
  const on = p.wetting;
  // the bandage roll, over the water or in it
  c.fillStyle = '#f7f3e8'; c.beginPath(); c.roundRect(BUCKET.x + 60, BUCKET.y + (on ? 16 : -44), 80, 42, 8); c.fill();
  c.strokeStyle = 'rgba(150,142,125,.6)'; c.lineWidth = 2; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(BUCKET.x + 60 + k * 20, BUCKET.y + (on ? 16 : -44)); c.lineTo(BUCKET.x + 60 + k * 20, BUCKET.y + (on ? 58 : -2)); c.stroke(); }
  if (on) { c.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 5; k++) { const y = BUCKET.y + 10 - ((p.wet * 40 + k * 17) % 30); c.beginPath(); c.arc(BUCKET.x + 70 + k * 15, y, 3, 0, 6.3); c.fill(); } }
  // the gauge
  c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.roundRect(140, 362, 360, 26, 8); c.fill();
  c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(150, 368, 340, 14);
  c.fillStyle = 'rgba(120,235,120,.9)'; c.fillRect(S(lo), 368, S(hi) - S(lo), 14);
  c.fillStyle = '#fff'; c.fillRect(S(p.wet) - 2, 364, 4, 22);
  c.font = '700 12px Inter, sans-serif'; c.textAlign = 'center';
  c.fillText(t('dry'), 170, 404); c.fillText(t('just right'), (S(lo) + S(hi)) / 2, 404); c.fillText(t('soggy'), 470, 404);
}

function drawLeg(c, p) {
  const stage = p.stage;
  c.fillStyle = '#e8bb96'; legPath(c); c.fill();
  c.strokeStyle = 'rgba(120,80,50,.4)'; c.lineWidth = 2; c.stroke();
  // toes
  c.fillStyle = '#e8bb96'; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(LEG_X0 - 36, LEG_Y - 8 + k * 7, 4, 0, 6.3); c.fill(); }
  drawCells(c, p, stage);
  const x = LEG_X0 + p.u * (LEG_X1 - LEG_X0);
  if (stage === 'pad') {
    c.fillStyle = '#fbf9f2'; c.beginPath(); c.arc(x, LEG_Y - LEG_H / 2 - 18, 22, 0, 6.3); c.fill(); c.strokeStyle = '#d3cdbd'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff'; c.font = '700 14px Inter, sans-serif'; c.textAlign = 'center';
    c.fillText(`${t('cotton wool')} ${Math.round(padShare(p) * 100)} %`, WW / 2, 330);
  } else if (stage === 'wrap') {
    c.fillStyle = '#f7f3e8'; c.beginPath(); c.roundRect(x - 14, LEG_Y - LEG_H / 2 - 26, 28, LEG_H + 52, 8); c.fill(); c.strokeStyle = '#cfc8b6'; c.lineWidth = 2; c.stroke();
    // the pace: one layer a pass at the middle of the green
    const v0 = wrapSpeed(p), S = (v) => 150 + clamp(v / (v0 * 2), 0, 1) * 340;
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.roundRect(140, 352, 360, 26, 8); c.fill();
    c.fillStyle = 'rgba(255,170,70,.75)'; c.fillRect(150, 358, S(v0 * 0.8) - 150, 14);
    c.fillStyle = 'rgba(120,235,120,.9)'; c.fillRect(S(v0 * 0.8), 358, S(v0 * 1.25) - S(v0 * 0.8), 14);
    c.fillStyle = 'rgba(255,90,60,.7)'; c.fillRect(S(v0 * 1.25), 358, 490 - S(v0 * 1.25), 14);
    c.fillStyle = '#fff'; c.fillRect(S(Math.abs(p.v)) - 2, 354, 4, 22);
    c.font = '700 12px Inter, sans-serif'; c.textAlign = 'center';
    c.fillText(t('too slow: lumps'), 210, 394); c.fillText(t('even'), (S(v0 * 0.8) + S(v0 * 1.25)) / 2, 394); c.fillText(t('too fast: gaps'), 440, 394);
    c.font = '800 15px Inter, sans-serif';
    c.fillText(p.pass === 0 ? `${t('Up the leg')} →` : `← ${t('Back down')}`, WW / 2, 330);
  } else if (stage === 'smooth') {
    c.fillStyle = '#e8bb96'; c.beginPath(); c.roundRect(x - 24, LEG_Y - 20, 48, 40, 16); c.fill(); c.strokeStyle = 'rgba(120,80,50,.5)'; c.lineWidth = 2; c.stroke();
    c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.roundRect(140, 352, 360, 26, 8); c.fill();
    c.fillStyle = `rgb(${Math.round(120 + 135 * p.set)},${Math.round(235 - 120 * p.set)},90)`; c.fillRect(150, 358, 340 * p.set, 14);
    c.fillStyle = '#fff'; c.font = '700 13px Inter, sans-serif'; c.textAlign = 'center';
    c.fillText(`${t('the plaster sets')} ${Math.round(p.set * 100)} %`, WW / 2, 396);
    c.font = '800 15px Inter, sans-serif';
    c.fillText(`${t('Smooth')} ${Math.round((p.cells.reduce((a, cell) => a + cell.smooth, 0) / p.cells.length) * 100)} %`, WW / 2, 330);
  } else if (stage === 'sign') {
    button(c, DONE_BTN, t('Signed'), true);
    c.fillStyle = '#fff'; c.font = '800 15px Inter, sans-serif'; c.textAlign = 'left';
    c.fillText(`${castGaps(p)} ${t('gaps')} · ${castLumps(p)} ${t('lumps')}`, 40, 386);
  }
}

function drawRoom(c, cx, g) {
  const p = g.patient;
  // the room: pale green tiles, the couch
  c.fillStyle = '#b9d4cc'; c.fillRect(0, 0, WW, WH);
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1;
  for (let x = 0; x < WW; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 150); c.stroke(); }
  for (let y = 0; y < 150; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(WW, y); c.stroke(); }
  c.fillStyle = '#5c7d88'; c.fillRect(0, 150, WW, WH - 150);
  c.fillStyle = '#8fb0ba'; c.beginPath(); c.roundRect(14, 164, WW - 28, 116, 14); c.fill();
  // the patient
  c.fillStyle = '#1d3a44'; c.textAlign = 'left'; c.font = '800 16px Inter, sans-serif'; c.fillText(p.name, 16, 26);
  c.font = '600 12px Inter, sans-serif'; c.fillText(`${t('by Rega from')} ${t(p.from)}`, 16, 44);
  c.fillText(`${t('in the room')} ${Math.floor(p.t)} s / ${CAST.limit[p.i]} s`, 16, 60);
  // the steps
  c.textAlign = 'right'; c.font = '700 12px Inter, sans-serif';
  CAST_STAGES.forEach((s, i) => {
    const at = CAST_STAGES.indexOf(p.stage);
    c.fillStyle = i === at ? '#b5360d' : i < at ? '#1d7a48' : 'rgba(29,58,68,.55)';
    c.fillText(t(STAGE_NAMES[s]), WW - 14, 20 + i * 15);
  });
  if (p.stage === 'xray') drawXray(c, p);
  else if (p.stage === 'angle') drawAngle(c, p);
  else if (p.stage === 'wet') drawWet(c, p);
  else if (p.stage !== 'done') drawLeg(c, p);
  if (p.stage === 'sign' && cx.strokes.length) {
    c.strokeStyle = '#1a3a8a'; c.lineWidth = 2.5; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const s of cx.strokes) { c.beginPath(); s.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y))); c.stroke(); }
  }
  if (cx.pop) {
    c.textAlign = 'center';
    c.font = '900 24px Inter, sans-serif'; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.65)';
    const text = t(cx.pop.text);
    c.strokeText(text, WW / 2, 92, WW - 30);
    c.fillStyle = cx.pop.good ? '#ffe14f' : '#ff8a7a'; c.fillText(text, WW / 2, 92, WW - 30);
    if (cx.pop.sub) {
      c.font = '700 14px Inter, sans-serif'; c.lineWidth = 4;
      const sub = t(cx.pop.sub);
      c.strokeText(sub, WW / 2, 116, WW - 30); c.fillStyle = '#fff'; c.fillText(sub, WW / 2, 116, WW - 30);
    }
  }
}

export const CARE_FEATURES = { castRoom: CAST_ROOM };
