/** International Standard Atmosphere (troposphere) helpers. */

export const SEA_LEVEL_DENSITY = 1.225; // kg/m³
const LAPSE_FACTOR = 2.25577e-5; // per metre
const DENSITY_EXPONENT = 4.2559;

/** Air density in kg/m³ at a geometric altitude above mean sea level, in metres. */
export function airDensity(altitudeMsl) {
  const ratio = Math.max(0.2, 1 - LAPSE_FACTOR * Math.max(-500, altitudeMsl));
  return SEA_LEVEL_DENSITY * ratio ** DENSITY_EXPONENT;
}
