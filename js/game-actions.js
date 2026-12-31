import { keyText } from './actions.js';
import { radioLogo } from './hud-radio.js';

// js/game-actions.js
// The game's own two layers of the register of actions (js/actions.js): each travel mode's movement, as hints for the key
// bar, and the vehicles' extras (the pedals, the horn, the indicators, the lights, the radio, the groomer's tools).
// js/main.js adds them; the HUD lab (tools/hud-lab) shows the same ones without the town.

const hint = (kbd, label, when) => ({ kind: 'hint', kbd, label, when });

/** What the keys move, a mode at a time */
export function movementActions(controllerManager) {
  const is = (...modes) => () => modes.includes(controllerManager.activeMode);
  const driving = () => controllerManager.activeMode === 'rhb' && !controllerManager.rhbPassenger;
  return [
    hint(['W', 'S'], 'Walk', is('person')), hint(['A', 'D'], 'Turn', is('person')),
    { id: 'up', kind: 'hold', input: 'up', label: 'Jump', keys: ['Space'], keyboard: false, when: is('person') },
    hint(['W', 'S'], 'Drive', is('car')), hint(['A', 'D'], 'Steer', is('car')),
    hint(['W', 'S'], 'Pedal', is('cyclist')), hint(['A', 'D'], 'Lean', is('cyclist')),
    hint(['W'], 'Throttle', driving), hint(['S'], 'Brake', driving),
    hint(['W', 'S'], 'Pitch', is('helicopter')), hint(['A', 'D'], 'Yaw', is('helicopter')),
    { id: 'up', kind: 'hold', input: 'up', label: 'Ascend', keys: ['Space', 'KeyE'], keyboard: false, when: is('helicopter') },
    { id: 'down', kind: 'hold', input: 'down', label: 'Descend', keys: ['KeyQ', 'KeyC'], keyboard: false, when: is('helicopter') },
    hint(['W', 'S'], 'Drive', is('snowcat')), hint(['A', 'D'], 'Turn', is('snowcat'))
  ];
}

/** The vehicles' extras. `honk(on)`: the horn (false: not now); `radio`: js/car-radio.js
 *  (`fold`: on a touch screen these small buttons are folded away behind the "more" button, js/touch-controls.js) */
export function vehicleActions({ controllerManager, actions, radio, honk }) {
  const modeNow = () => controllerManager.activeMode;
  const is = (...modes) => () => modes.includes(modeNow());
  const car = () => controllerManager.entities.car;
  const cat = () => controllerManager.entities.snowcat;
  return [
    // (a touch screen's pedals: in a wheeled vehicle the stick only steers, js/touch-controls.js. The gas drives; the
    // brake brakes to a stand and, held on or pressed while standing, backs up, js/controllers.js setBrake. The keyboard and
    // the gamepad have their own: W and S, the triggers)
    { id: 'gas', kind: 'hold', primary: true, label: 'Gas', icon: 'i-gas', className: 'touch-gas', hint: false, when: is('car', 'cyclist', 'cargobike', 'snowcat'), run: (on) => controllerManager.setGas(on) },
    { id: 'brake', kind: 'hold', primary: true, label: () => (controllerManager.brakeReverses() ? 'Reverse' : 'Brake'), icon: 'i-brake', className: 'touch-brake', hint: false, when: is('car', 'cyclist', 'cargobike', 'snowcat'), run: (on) => controllerManager.setBrake(on) },
    // (it locks the rear wheels: a pull in a bend and the tail comes round, js/vehicle-dynamics.js stepAxles; a mission with Space or A of its own goes first)
    { id: 'handbrake', kind: 'hold', primary: true, label: 'Handbrake', touchLabel: 'Handbrake', icon: 'i-handbrake', className: 'touch-handbrake', keys: ['Space'], pad: 'a', when: () => is('car')() && controllerManager.hasHandbrake() && !actions.taken('handbrake', 'Space', 'a'), run: (on) => controllerManager.setHandbrake(on) },
    { id: 'horn', fold: true, kind: 'hold', label: 'Horn', keys: ['KeyB'], icon: 'i-horn', pad: 'l3', when: is('car', 'snowcat', 'rhb'), run: (on) => honk(on) },
    { id: 'indicatorLeft', fold: true, kind: 'toggle', label: 'Left', keys: ['KeyQ'], icon: 'i-ind-left', hint: false, when: is('car'), state: () => car()?.indicator === 'left', run: () => controllerManager.toggleIndicator('left') },
    { id: 'indicatorRight', fold: true, kind: 'toggle', label: 'Right', keys: ['KeyE'], icon: 'i-ind-right', hint: false, when: is('car'), state: () => car()?.indicator === 'right', run: () => controllerManager.toggleIndicator('right') },
    hint(['Q', 'E'], 'Indicators', is('car')),
    { id: 'hazard', fold: true, kind: 'toggle', label: 'Hazard lights', touchLabel: 'Hazard', keys: ['KeyX'], icon: 'i-hazard', when: is('car'), state: () => car()?.indicator === 'hazard', run: () => controllerManager.toggleIndicator('hazard') },
    { id: 'highBeam', fold: true, kind: 'toggle', label: () => (modeNow() === 'helicopter' ? 'Searchlight' : 'High beam'), touchLabel: () => (modeNow() === 'helicopter' ? 'Spotlight' : 'High beam'), keys: ['KeyL'], icon: 'i-beam', pad: 'b', when: is('car', 'rhb', 'snowcat', 'helicopter'), state: () => !!controllerManager.highBeam, run: () => controllerManager.toggleHighBeam() },
    // (a touch screen has no speed cluster: the radio's button there, with the station's logo as its face and the
    // same click as the logo's in the cluster; no key)
    { id: 'radio', fold: true, kind: 'toggle', label: () => radio.station?.short || 'Radio off', icon: 'i-car-radio', image: () => radioLogo(radio.station), hint: false, when: () => radio.available(), state: () => radio.on, run: () => radio.cycle() },
    { id: 'beacon', fold: true, kind: 'toggle', label: 'Beacon', keys: ['KeyK'], icon: 'i-beacon', when: is('snowcat'), state: () => !!cat()?.beaconOn, run: () => controllerManager.toggleBeacon() },
    { id: 'tiller', fold: true, kind: 'toggle', label: 'Tiller', keys: ['KeyF'], icon: 'i-tiller', pad: 'right', when: is('snowcat'), state: () => !!cat() && !cat().tillerRaised, run: () => controllerManager.toggleTiller() },
    // (the classic track setter, js/track-setter.js: lowering it lowers the tiller too, raising the tiller folds it up)
    { id: 'setter', fold: true, kind: 'toggle', label: () => (cat()?.setterDown ? 'Raise the track setter' : 'Lower the track setter'), touchLabel: 'Track setter', keys: ['KeyT'], icon: 'i-setter', pad: 'left', when: is('snowcat'), state: () => !!cat()?.setterDown, run: () => controllerManager.toggleSetter() }
  ];
}

/** The groomer's tiller and track setter for a mission that needs them again and again: the game's own, but on the screen instead of
 *  folded away behind "more" (`run.actions`; the keys and the gamepad stay with the game's layer) */
export function groomerTools(controllerManager, when = () => true) {
  const cat = () => controllerManager.entities.snowcat, on = () => controllerManager.activeMode === 'snowcat' && !!when(), own = { kind: 'toggle', keyboard: false, hint: false, when: on };
  return [
    { ...own, id: 'tiller', label: 'Tiller', icon: 'i-tiller', state: () => !!cat() && !cat().tillerRaised, run: () => controllerManager.toggleTiller() },
    { ...own, id: 'setter', label: 'Track setter', touchLabel: 'Track setter', icon: 'i-setter', state: () => !!cat()?.setterDown, run: () => controllerManager.toggleSetter() }
  ];
}

/** On a touch screen the texts name the buttons, not the keys (js/i18n.js setTextDress) */
export function dressTexts({ actions, controllerManager, setTextDress, getLanguage, translate }) {
  const PEDALS = new Set(['car', 'cyclist', 'cargobike', 'snowcat']);
  const dress = () => setTextDress(!document.body.classList.contains('touch-enabled') ? null : (text) => keyText(text, { registry: actions, german: getLanguage() === 'de', translate, pedals: PEDALS.has(controllerManager.activeMode) }));
  dress();
  return dress;
}
