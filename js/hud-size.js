// js/hud-size.js
// The two sizes the displays know besides the desktop's, as classes of the body, so that every style sheet asks the same
// question: `is-compact` (a narrow window or a touch screen) and `is-short` (a phone held across). docs/hud-styleguide.md
export const COMPACT = 820, SHORT = 500; // px

export function sizeHud() {
  const body = globalThis.document?.body, w = globalThis.innerWidth, h = globalThis.innerHeight;
  if (!body?.classList || !w) return;
  body.classList.toggle('is-compact', w <= COMPACT || body.classList.contains('touch-enabled'));
  body.classList.toggle('is-short', h <= SHORT);
}
/** Kept current from now on (js/touch-controls.js calls sizeHud() too, when a touch screen shows itself) */
export function bindHudSize() {
  sizeHud();
  globalThis.addEventListener?.('resize', sizeHud);
}
export const isCompact = () => !!globalThis.document?.body?.classList.contains('is-compact');
