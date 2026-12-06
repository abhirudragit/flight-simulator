/**
 * Shared JSDoc type definitions.
 *
 * @typedef {object} AircraftState
 * @property {number} x Lateral position in metres (positive right of the runway centreline).
 * @property {number} z Longitudinal position in metres (runway runs towards negative z).
 * @property {number} altitude Wheel height above ground in metres.
 * @property {number} speed True airspeed in m/s (no wind).
 * @property {number} flightPath Climb angle of the velocity vector, radians.
 * @property {number} heading Radians, 0 is runway heading, positive turns right.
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
 * @property {boolean} brake
 */
export {};
