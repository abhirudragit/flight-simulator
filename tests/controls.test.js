import { describe, expect, it } from 'vitest';
import { BOUND_KEYS, mapControls } from '../src/input/controlMapping.js';

describe('mapControls', () => {
  it('is neutral with nothing pressed', () => {
    expect(mapControls(new Set())).toEqual({
      pitch: 0,
      roll: 0,
      yaw: 0,
      throttleDelta: 0,
      trim: 0,
      brake: false,
    });
  });

  it('maps yoke-style pitch: S/Down is nose up, W/Up is nose down', () => {
    expect(mapControls(new Set(['KeyS'])).pitch).toBe(1);
    expect(mapControls(new Set(['ArrowDown'])).pitch).toBe(1);
    expect(mapControls(new Set(['KeyW'])).pitch).toBe(-1);
  });

  it('cancels opposing inputs', () => {
    expect(mapControls(new Set(['KeyA', 'KeyD'])).roll).toBe(0);
  });

  it('maps throttle, rudder and brakes', () => {
    const c = mapControls(new Set(['KeyR', 'KeyE', 'Space']));
    expect(c.throttleDelta).toBe(1);
    expect(c.yaw).toBe(1);
    expect(c.brake).toBe(true);
    expect(mapControls(new Set(['Minus'])).throttleDelta).toBe(-1);
    expect(mapControls(new Set(['Period'])).trim).toBe(1);
    expect(mapControls(new Set(['Comma'])).trim).toBe(-1);
  });

  it('lists every bound key', () => {
    expect(BOUND_KEYS.has('ArrowUp')).toBe(true);
    expect(BOUND_KEYS.has('KeyZ')).toBe(false);
  });
});
