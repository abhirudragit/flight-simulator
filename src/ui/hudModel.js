import { radToDeg, toFeet, toFeetPerMinute, toKnots, wrapAngle } from '../sim/units.js';

const toCompassDegrees = (radians) => {
  const degrees = Math.round(radToDeg(wrapAngle(radians))) % 360;
  return degrees === 0 ? 360 : degrees;
};

/**
 * Converts simulation state into the rounded, display-ready numbers the HUD shows.
 * Headings are magnetic, like the aircraft's compass and the runway numbers.
 */
export function buildHudModel(state, { magneticVariation = 0, flaps = [] } = {}) {
  const verticalSpeed = state.speed * Math.sin(state.flightPath);
  const windSpeed = Math.hypot(state.wind?.x ?? 0, state.wind?.z ?? 0);
  // Wind is reported by the direction it blows FROM.
  const windFrom = Math.atan2(-(state.wind?.x ?? 0), state.wind?.z ?? 0);
  return {
    airspeedKnots: Math.round(toKnots(state.speed)),
    groundSpeedKnots: Math.round(toKnots(state.groundSpeed ?? state.speed)),
    altitudeFeet: Math.round(toFeet(state.altitude)),
    verticalSpeedFpm: Math.round(toFeetPerMinute(verticalSpeed) / 10) * 10,
    headingDeg: toCompassDegrees(state.heading - magneticVariation),
    throttlePercent: Math.round(state.throttle * 100),
    pitchDeg: Math.round(radToDeg(state.pitch) * 10) / 10,
    rollDeg: Math.round(radToDeg(state.roll)),
    flapsDeg: flaps[state.flapIndex ?? 0]?.degrees ?? 0,
    trimDeg: Math.round(radToDeg(state.trim ?? 0) * 10) / 10,
    windKnots: Math.round(toKnots(windSpeed)),
    windFromDeg: windSpeed < 0.3 ? null : toCompassDegrees(windFrom - magneticVariation),
    onGround: state.onGround,
    stalling: state.stalling,
  };
}

/** Formats a heading as three digits, e.g. 7 → "007". */
export const formatHeading = (degrees) => String(degrees).padStart(3, '0');
