/**
 * Shared JSDoc type definitions.
 *
 * @typedef {object} AircraftState
 * @property {number} x Metres east of the aerodrome reference point.
 * @property {number} z Metres south of the aerodrome reference point.
 * @property {number} altitude Wheel height above ground in metres.
 * @property {number} speed True airspeed in m/s.
 * @property {number} groundSpeed Speed over the ground in m/s.
 * @property {number} flapIndex Index into the aircraft's flap settings.
 * @property {number} trim Elevator trim, radians of angle of attack.
 * @property {{x: number, z: number}} wind Air-mass velocity at the aircraft, m/s.
 * @property {number} flightPath Climb angle of the velocity vector, radians.
 * @property {number} heading True heading in radians, 0 is north, positive turns right.
 * @property {number} pitch Radians, positive nose-up.
 * @property {number} roll Radians, positive right wing down.
 * @property {number} throttle 0..1.
 * @property {boolean} onGround
 * @property {boolean} crashed
 * @property {string|null} crashReason
 * @property {boolean} stalling
 * @property {number} time Seconds since start.
 *
 * @typedef {object} Controls
 * @property {number} pitch -1..1, positive is nose-up.
 * @property {number} roll -1..1, positive rolls right.
 * @property {number} yaw -1..1, positive yaws right.
 * @property {number} throttleDelta -1..1, rate of throttle change.
 * @property {number} trim -1..1, positive trims nose-up.
 * @property {boolean} brake
 */
export {};
