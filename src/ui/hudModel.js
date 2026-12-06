import { radToDeg, toFeet, toFeetPerMinute, toKnots, wrapAngle } from '../sim/units.js';

/** Runway heading in degrees, used to show a realistic compass heading (runway 36). */
export const RUNWAY_HEADING_DEG = 360;

/** Converts simulation state into the rounded, display-ready numbers the HUD shows. */
export function buildHudModel(state) {
  const verticalSpeed = state.speed * Math.sin(state.flightPath);
  const headingDeg = Math.round(radToDeg(wrapAngle(state.heading)) + RUNWAY_HEADING_DEG) % 360;
  return {
    airspeedKnots: Math.round(toKnots(state.speed)),
    altitudeFeet: Math.round(toFeet(state.altitude)),
    verticalSpeedFpm: Math.round(toFeetPerMinute(verticalSpeed) / 10) * 10,
    headingDeg: headingDeg === 0 ? 360 : headingDeg,
    throttlePercent: Math.round(state.throttle * 100),
    pitchDeg: Math.round(radToDeg(state.pitch) * 10) / 10,
    rollDeg: Math.round(radToDeg(state.roll)),
    onGround: state.onGround,
    stalling: state.stalling,
  };
}

/** Formats a heading as three digits, e.g. 7 → "007". */
export const formatHeading = (degrees) => String(degrees).padStart(3, '0');
