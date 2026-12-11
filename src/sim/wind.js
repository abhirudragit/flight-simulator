import { degToRad, fromKnots } from './units.js';

/**
 * Wind is described the way pilots read it from a weather report: the direction it blows
 * FROM (degrees true) and its speed in knots, plus an optional gust amplitude.
 * `windAt` returns the air-mass velocity vector in world axes (x east, z south) in m/s.
 */
export function createWind({ fromDegrees = 0, knots = 0, gustKnots = 0 } = {}) {
  return Object.freeze({ fromDegrees, knots, gustKnots });
}

export const CALM = createWind();

/** Deterministic gust factor in roughly -1..1, built from incommensurate sine waves. */
export function gustFactor(time) {
  return (
    0.5 * Math.sin(time * 0.9) + 0.3 * Math.sin(time * 2.3 + 1.7) + 0.2 * Math.sin(time * 5.1 + 0.4)
  );
}

export function windAt(wind, time) {
  if (!wind || (wind.knots === 0 && wind.gustKnots === 0)) return { x: 0, z: 0 };
  const speed = fromKnots(wind.knots + wind.gustKnots * Math.max(0, gustFactor(time)));
  // Blowing FROM north (0°) means the air moves south, i.e. towards +z.
  const towards = degToRad(wind.fromDegrees) + Math.PI;
  return { x: Math.sin(towards) * speed, z: -Math.cos(towards) * speed };
}

/** Unit vector pointing along a heading (radians true) in world axes. */
export const headingVector = (heading) => ({ x: Math.sin(heading), z: -Math.cos(heading) });

/** Headwind (positive) and crosswind from the right (positive) components for a heading, m/s. */
export function windComponents(windVector, heading) {
  const forward = headingVector(heading);
  const right = { x: Math.cos(heading), z: Math.sin(heading) };
  return {
    headwind: -(windVector.x * forward.x + windVector.z * forward.z),
    crosswindFromRight: -(windVector.x * right.x + windVector.z * right.z),
  };
}
