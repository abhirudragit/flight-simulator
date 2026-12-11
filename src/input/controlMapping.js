/**
 * Maps the set of currently held keys (KeyboardEvent.code values) and on-screen
 * buttons to normalised flight controls. Kept free of DOM access so it is unit-testable.
 */
export const KEY_BINDINGS = Object.freeze({
  throttleUp: ['KeyR', 'Equal', 'NumpadAdd'],
  throttleDown: ['KeyF', 'Minus', 'NumpadSubtract'],
  noseUp: ['KeyS', 'ArrowDown'],
  noseDown: ['KeyW', 'ArrowUp'],
  rollLeft: ['KeyA', 'ArrowLeft'],
  rollRight: ['KeyD', 'ArrowRight'],
  yawLeft: ['KeyQ'],
  yawRight: ['KeyE'],
  trimNoseDown: ['Comma', 'Home'],
  trimNoseUp: ['Period', 'End'],
  brake: ['KeyB', 'Space'],
});

/** Every key code the simulator listens to (so the page can suppress scrolling). */
export const BOUND_KEYS = new Set([
  ...Object.values(KEY_BINDINGS).flat(),
  'BracketLeft',
  'BracketRight',
]);

const held = (pressed, action) => KEY_BINDINGS[action].some((code) => pressed.has(code));
const axis = (pressed, negative, positive) =>
  (held(pressed, positive) ? 1 : 0) - (held(pressed, negative) ? 1 : 0);

/**
 * @param {Set<string>} pressed Key codes or action names currently held.
 * @returns {import('../sim/types.js').Controls}
 */
export function mapControls(pressed) {
  return {
    pitch: axis(pressed, 'noseDown', 'noseUp'),
    roll: axis(pressed, 'rollLeft', 'rollRight'),
    yaw: axis(pressed, 'yawLeft', 'yawRight'),
    throttleDelta: axis(pressed, 'throttleDown', 'throttleUp'),
    trim: axis(pressed, 'trimNoseDown', 'trimNoseUp'),
    brake: held(pressed, 'brake'),
  };
}
