import { BOUND_KEYS, KEY_BINDINGS, mapControls } from './controlMapping.js';

/**
 * Tracks keyboard and touch-button state and exposes the current controls.
 * Touch buttons use `data-action="<binding name>"` and inject the first key of that binding.
 */
export class InputController {
  constructor(target = window) {
    this.pressed = new Set();
    this.listeners = new Map();
    this.target = target;
    this.onKeyDown = (event) => {
      // Leave keys alone while a form control (e.g. the runway picker) has focus.
      if (event.target?.closest?.('select, input, textarea')) return;
      if (BOUND_KEYS.has(event.code)) event.preventDefault();
      this.pressed.add(event.code);
      this.emit(event.code);
    };
    this.onKeyUp = (event) => this.pressed.delete(event.code);
    this.onBlur = () => this.pressed.clear();
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  /** Registers a callback for a single key press (e.g. camera toggle). */
  onPress(code, callback) {
    this.listeners.set(code, callback);
  }

  emit(code) {
    this.listeners.get(code)?.();
  }

  /** Wires on-screen buttons so touch devices can fly too. */
  bindTouchButtons(root) {
    root.querySelectorAll('[data-action]').forEach((button) => {
      const code = KEY_BINDINGS[button.dataset.action]?.[0];
      if (!code) return;
      const press = (event) => {
        event.preventDefault();
        this.pressed.add(code);
        button.classList.add('active');
      };
      const release = () => {
        this.pressed.delete(code);
        button.classList.remove('active');
      };
      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointerleave', release);
      button.addEventListener('pointercancel', release);
    });
  }

  get controls() {
    return mapControls(this.pressed);
  }

  dispose() {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
  }
}
