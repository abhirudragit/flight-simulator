/** Geometry of the departure runway, shared by the simulation and the renderer. */
export const RUNWAY = Object.freeze({
  length: 1500, // m
  width: 30, // m
  startZ: 0, // threshold at z = 0, runway extends towards negative z
  lineUpZ: -40, // where the aircraft starts its takeoff roll
});

/** Is a ground position within the paved runway surface? */
export function isOnRunway(x, z, runway = RUNWAY) {
  const halfWidth = runway.width / 2;
  return Math.abs(x) <= halfWidth && z <= runway.startZ && z >= runway.startZ - runway.length;
}
