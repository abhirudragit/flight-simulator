/** Unit conversion helpers. The simulation runs in SI units (m, s, kg, rad). */

export const MS_TO_KNOTS = 1.943844;
export const M_TO_FEET = 3.28084;

export const toKnots = (metersPerSecond) => metersPerSecond * MS_TO_KNOTS;
export const fromKnots = (knots) => knots / MS_TO_KNOTS;
export const toFeet = (meters) => meters * M_TO_FEET;
export const fromFeet = (feet) => feet / M_TO_FEET;
export const toFeetPerMinute = (metersPerSecond) => metersPerSecond * M_TO_FEET * 60;
export const degToRad = (degrees) => (degrees * Math.PI) / 180;
export const radToDeg = (radians) => (radians * 180) / Math.PI;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Wraps an angle in radians to the range [0, 2π). */
export const wrapAngle = (radians) => {
  const full = Math.PI * 2;
  return ((radians % full) + full) % full;
};
