import { KEYS } from './storage-keys.js';
// js/frame-guard.js
// What keeps a fault from freezing the game without a word. An exception in a frame's update otherwise repeats every frame:
// the page's frame loop goes on, nothing is drawn and the picture stands still. The guard reports it, keeps it for the next
// start (localStorage), and the frame is drawn all the same. A GPU device the browser took away can't come back in the page,
// so the player is saved and the page reloads, once in a while: if it happens again at once, a message offers the reload.
// The DOM and the storage come in as arguments (tests/frame-guard.test.mjs).

export const FRAME_ERROR_KEY = KEYS.frameError;
export const LOST_KEY = KEYS.gpuLostAt;
export const SHOW_AFTER = 30; // failed frames in a row before the player is told
export const RELOAD_GAP = 120000; // ms: no second automatic reload within this

const describe = (err) => [err?.message || String(err), ...String(err?.stack || '').split('\n').slice(0, 4).map((l) => l.trim().replace(/https?:\/\/[^/]+\//, ''))]
  .filter((l, i, all) => l && all.indexOf(l) === i).join(' < ').slice(0, 600);

export function createFrameGuard({ storage = null, notify = () => {}, gone = () => {}, context = () => '' } = {}) {
  let inRow = 0, told = false, wentAway = false, last = null;
  return {
    get lastError() { return last; },
    get failing() { return inRow; },
    /** Runs one frame: `frame` the whole frame, `draw` the drawing alone, for when the frame failed before it */
    run(frame, draw, now) {
      try {
        frame(now);
        inRow = 0;
      } catch (err) {
        inRow++;
        const text = describe(err);
        if (text !== last) {
          last = text;
          console.error('[frame]', err);
          try { storage?.setItem(FRAME_ERROR_KEY, `${new Date().toISOString().slice(0, 19)} ${context()} ${text}`.replace(/\s+/g, ' ')); } catch { /* storage may be off */ }
        }
        if (meansDeviceGone(text)) {
          if (!wentAway) { wentAway = true; gone(`GPU process gone ${context()}: ${text}`.replace(/\s+/g, ' ')); }
          return; // (nothing can be drawn with it)
        }
        if (inRow >= SHOW_AFTER && !told) { told = true; notify(text); }
        try { draw(); } catch { /* the same fault in the drawing: the error above says it */ }
      }
    }
  };
}

/**
 * A device that is gone, however we learnt of it: `save` and `reload`, or `notify` when the last reload for this reason was just
 * now (a page that dies again at once shouldn't reload for ever).
 */
export function deviceGone(text, { storage = null, save = () => {}, reload = () => {}, notify = () => {}, now = () => Date.now() } = {}) {
  let before = 0;
  try { before = +storage?.getItem(LOST_KEY) || 0; storage?.setItem(FRAME_ERROR_KEY, `${new Date(now()).toISOString().slice(0, 19)} ${text}`); } catch { /* */ }
  if (now() - before < RELOAD_GAP) { notify(text); return 'notified'; }
  try { storage?.setItem(LOST_KEY, String(now())); } catch { /* */ }
  save();
  reload();
  return 'reloaded';
}

/** The browser saying the device is lost. Destroying it ourselves isn't a loss */
export function watchDeviceLost(device, options = {}) {
  return device?.lost?.then?.((info) => {
    if (info?.reason === 'destroyed') return 'destroyed';
    return deviceGone(`GPU device lost: ${info?.reason || ''} ${info?.message || ''}`.trim(), options);
  });
}

/** Safari, when its GPU process has died: every call on the device throws this, and `device.lost` needn't resolve (seen on an iPhone 13) */
export const meansDeviceGone = (text) => /Unable to make command encoder/i.test(String(text));

/** How long a device that lost its GPU gets one frame at a time again (framesAllowed) */
export const CAREFUL_FOR = 86400000; // ms
/**
 * How many frames may be on the GPU at once: `most`, but one while the game loads (`settled` false: whole frames of
 * uploads and shader compiles) and for a day after this device lost its GPU (each frame in flight is ~30 MB there).
 */
export function framesAllowed(most, { settled = true, storage = null, now = Date.now() } = {}) {
  if (!settled) return 1;
  let lost = 0;
  try { lost = +storage?.getItem(LOST_KEY) || 0; } catch { /* storage may be off */ }
  return lost && now - lost < CAREFUL_FOR ? 1 : Math.max(1, most);
}

/**
 * Submits a frame only while fewer than `most()` are still on the GPU. With one, the page and the GPU wait for each
 * other in turn (10 + 10 ms made 25 ms a frame); with two, the page prepares the next while the GPU draws the last.
 */
export function createGpuFrameLoop({ queue, draw, onFailure, most = () => 1, now = () => performance.now(), timeout = 60000 }) {
  let pending = 0, since = 0, failed = false; // (since: when the GPU last got or finished something)
  const fail = (text) => {
    if (failed) return;
    failed = true;
    onFailure(text);
  };
  return {
    run(time) {
      if (failed) return;
      if (pending >= most()) {
        if (now() - since >= timeout) fail('GPU did not finish the submitted frame');
        return;
      }
      pending++;
      draw(time);
      since = now();
      queue.onSubmittedWorkDone().then(
        () => { pending--; since = now(); },
        (error) => fail(`GPU queue failed: ${describe(error)}`)
      );
    },
    visible() {
      // A background tab may have been suspended. Give its existing frame time to complete after it returns.
      if (pending) since = now();
    }
  };
}

/** On phones, let the first view settle before background builders take turns.
 * Only rendered views advance the queue. No accumulated credits after a GPU stall or a hidden tab.
 * `tidy()` (a promise; js/tidy-memory.js) clears up what the builders left behind, after `every()` of their turns; they wait for it. */
export function createSceneryQueue({ tidy = null, every = () => 12 } = {}) {
  const waiting = [];
  let remaining = 12, turn = 0, turns = 0, tidying = false;
  const took = () => {
    if (!tidy || ++turns < every()) return;
    turns = 0; tidying = true;
    const on = () => { tidying = false; };
    tidy().then(on, on);
  };
  return {
    wait: () => new Promise((resolve) => waiting.push(resolve)),
    /** A frame's turn; gives back whether one of them took it */
    frame(deferred, updateNearby, updateLandmarks) {
      if (deferred) {
        remaining = Math.max(remaining, 2);
        return false;
      }
      if (tidying || --remaining > 0) return false;
      remaining = 2;
      // Rotate street details, individual models and the background queue
      // (including swissBUILDINGS3D). Skip empty turns without banking them.
      for (let i = 0; i < 3; i++) {
        const current = turn;
        turn = (turn + 1) % 3;
        if (current === 0 && updateNearby()) { took(); return true; }
        if (current === 1 && updateLandmarks?.()) { took(); return true; }
        if (current === 2 && waiting.length) { waiting.shift()(); took(); return true; }
      }
      return false;
    }
  };
}

/** The message on screen, with the text to pass on and a reload button (`reload`: what it does; js/main.js leaves the page first) */
export function showFault(text, reload = () => window.location.reload(), label = 'Neu laden') {
  if (document.getElementById('frame-fault')) return;
  const box = document.createElement('div');
  box.id = 'frame-fault';
  box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:100000;padding:10px 12px;border-radius:10px;background:rgba(120,20,20,.94);color:#fff;font:12px/1.35 ui-monospace,Menlo,monospace;overflow-wrap:anywhere;max-height:40vh;overflow:auto;';
  const message = document.createElement('div');
  message.textContent = text;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.style.cssText = 'margin-top:8px;padding:8px 14px;border:0;border-radius:8px;background:#fff;color:#111;font:600 14px system-ui,sans-serif;';
  button.addEventListener('click', () => reload());
  box.append(message, button);
  document.body.append(box);
}
