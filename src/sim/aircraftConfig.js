import { degToRad, fromKnots } from './units.js';

/**
 * Performance parameters for the simulator's generic single-engine trainer.
 * Values are loosely based on a light four-seat aircraft and tuned for a fun,
 * forgiving takeoff rather than certified accuracy.
 */
export const TRAINER = Object.freeze({
  name: 'Trainer',
  mass: 1100, // kg
  wingArea: 16.2, // m²
  maxThrust: 3000, // N, static thrust at full throttle
  thrustFalloffSpeed: 95, // m/s, thrust reaches zero at this airspeed
  liftCoefficientZero: 0.25, // CL at zero angle of attack
  liftSlope: 5.0, // per radian
  stallAngle: degToRad(15),
  zeroLiftDrag: 0.032,
  inducedDragFactor: 0.055,
  rollingFriction: 0.02,
  brakeFriction: 0.45,
  throttleRate: 0.6, // fraction per second when holding the throttle key
  maxPitchRate: degToRad(10),
  maxRollRate: degToRad(45),
  maxYawRate: degToRad(6),
  maxGroundSteerRate: degToRad(20),
  fullControlSpeed: 30, // m/s, elevator/aileron authority is full above this
  trimAngleOfAttack: degToRad(6), // hands-off the aircraft settles at this angle of attack
  pitchStability: 0.8, // per second, how quickly it returns to the trimmed angle of attack
  flightPathFollow: 0.3, // 0..1, lower values damp pitch oscillations more
  noseDropRate: degToRad(5), // nose wheel settles at this rate when not pulling up
  maxPitch: degToRad(30),
  maxRoll: degToRad(60),
  tailStrikePitch: degToRad(12),
  rotateSpeed: fromKnots(55),
  maxTouchdownSinkRate: 3, // m/s
  maxTouchdownRoll: degToRad(15),
});

/** Earth constants used by the simulation. */
export const GRAVITY = 9.81; // m/s²
export const AIR_DENSITY = 1.225; // kg/m³ at sea level
