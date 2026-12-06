import { AIR_DENSITY, GRAVITY, TRAINER } from './aircraftConfig.js';
import { clamp, wrapAngle } from './units.js';

/**
 * Point-mass flight model.
 *
 * Coordinates: x is right (east), z is backwards (south), so the runway heading
 * (heading = 0) points towards -z. Altitude is height of the wheels above ground.
 * Angles are radians: pitch positive nose-up, roll positive right-wing-down,
 * heading positive turning right. `flightPath` is the climb angle of the velocity.
 */

/** @returns {import('./types.js').AircraftState} */
export function createAircraftState(overrides = {}) {
  return {
    x: 0,
    z: 0,
    altitude: 0,
    speed: 0,
    flightPath: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    throttle: 0,
    onGround: true,
    crashed: false,
    crashReason: null,
    stalling: false,
    time: 0,
    ...overrides,
  };
}

/** Lift coefficient for an angle of attack, with a simple post-stall drop-off. */
export function liftCoefficient(alpha, config = TRAINER) {
  const { liftCoefficientZero, liftSlope, stallAngle } = config;
  const limited = clamp(alpha, -stallAngle, stallAngle);
  const linear = liftCoefficientZero + liftSlope * limited;
  if (Math.abs(alpha) <= stallAngle) return linear;
  const beyond = Math.abs(alpha) - stallAngle;
  return linear * Math.max(0.55, 1 - beyond * 3);
}

/** Aerodynamic and propulsive forces for the current state, in newtons. */
export function computeForces(state, config = TRAINER) {
  const alpha = state.pitch - state.flightPath;
  const dynamicPressure = 0.5 * AIR_DENSITY * state.speed * state.speed;
  const cl = liftCoefficient(alpha, config);
  const cd = config.zeroLiftDrag + config.inducedDragFactor * cl * cl;
  const thrustScale = Math.max(0, 1 - state.speed / config.thrustFalloffSpeed);
  return {
    alpha,
    lift: dynamicPressure * config.wingArea * cl,
    drag: dynamicPressure * config.wingArea * cd,
    thrust: state.throttle * config.maxThrust * thrustScale,
    weight: config.mass * GRAVITY,
  };
}

/** Fraction (0..1) of control-surface authority available at the current airspeed. */
export function controlAuthority(speed, config = TRAINER) {
  return clamp((speed / config.fullControlSpeed) ** 2, 0, 1);
}

const NEUTRAL_CONTROLS = Object.freeze({
  pitch: 0,
  roll: 0,
  yaw: 0,
  throttleDelta: 0,
  brake: false,
});

/**
 * Advances the simulation by `dt` seconds and returns a new state object.
 * `controls` values are in -1..1 (pitch: positive is nose-up, roll/yaw: positive is right).
 */
export function stepAircraft(previous, controls = NEUTRAL_CONTROLS, dt, config = TRAINER) {
  if (previous.crashed) return previous;
  const c = { ...NEUTRAL_CONTROLS, ...controls };
  const s = { ...previous, time: previous.time + dt };

  s.throttle = clamp(s.throttle + c.throttleDelta * config.throttleRate * dt, 0, 1);

  const authority = controlAuthority(s.speed, config);
  const f = computeForces(s, config);
  const { mass } = config;

  if (s.onGround) {
    stepOnGround(s, c, f, authority, dt, config);
  } else {
    stepInAir(s, c, f, authority, dt, config);
  }

  const horizontalSpeed = s.speed * Math.cos(s.flightPath);
  s.x += Math.sin(s.heading) * horizontalSpeed * dt;
  s.z -= Math.cos(s.heading) * horizontalSpeed * dt;

  if (!s.onGround) {
    s.altitude += s.speed * Math.sin(s.flightPath) * dt;
    if (s.altitude <= 0) {
      // Just after liftoff the flight path is still level; only a descent is a touchdown.
      if (s.flightPath < 0) touchDown(s, previous, config);
      else s.altitude = 0;
    }
  }

  s.stalling = !s.onGround && f.alpha > config.stallAngle;
  s.lastForces = { ...f, mass };
  return s;
}

function stepOnGround(s, c, f, authority, dt, config) {
  s.flightPath = 0;
  s.roll = 0;
  s.altitude = 0;

  // Elevator raises the nose once there is enough airflow; otherwise the nose wheel settles.
  if (c.pitch > 0) {
    s.pitch += c.pitch * config.maxPitchRate * authority * dt;
  } else {
    s.pitch -= config.noseDropRate * dt * (1 - c.pitch);
  }
  s.pitch = Math.max(0, s.pitch);
  if (s.pitch > config.tailStrikePitch) {
    crash(s, 'Tail strike: the nose was raised too far on the runway.');
    return;
  }

  const verticalLift = f.lift + f.thrust * Math.sin(f.alpha);
  const normalForce = Math.max(0, f.weight - verticalLift);
  const frictionCoefficient = c.brake ? config.brakeFriction : config.rollingFriction;
  const friction = s.speed > 0.01 ? frictionCoefficient * normalForce : 0;
  const acceleration = (f.thrust * Math.cos(f.alpha) - f.drag - friction) / config.mass;
  s.speed = Math.max(0, s.speed + acceleration * dt);

  // Nose-wheel steering, effective even at low speed, fading in from standstill.
  const steer = clamp(c.yaw + c.roll, -1, 1);
  s.heading = wrapAngle(
    s.heading + steer * config.maxGroundSteerRate * clamp(s.speed / 8, 0, 1) * dt,
  );

  if (verticalLift > f.weight && s.speed > 0) {
    s.onGround = false;
  }
}

function stepInAir(s, c, f, authority, dt, config) {
  const speed = Math.max(s.speed, 1);
  const cosRoll = Math.cos(s.roll);
  const verticalForce =
    f.lift * cosRoll + f.thrust * Math.sin(f.alpha) - f.weight * Math.cos(s.flightPath);
  const flightPathRate = verticalForce / (config.mass * speed);
  const turnRate =
    (f.lift * Math.sin(s.roll)) / (config.mass * speed * Math.max(Math.cos(s.flightPath), 0.2));

  const acceleration =
    (f.thrust * Math.cos(f.alpha) - f.drag) / config.mass - GRAVITY * Math.sin(s.flightPath);

  s.speed = Math.max(0, s.speed + acceleration * dt);
  s.flightPath = clamp(s.flightPath + flightPathRate * dt, -Math.PI / 2, Math.PI / 2);

  // The airframe is weathervane-stable: attitude follows the flight path, and with no
  // elevator input it drifts back to its trimmed angle of attack (as if trimmed for climb).
  const stability =
    c.pitch === 0 ? (config.trimAngleOfAttack - f.alpha) * config.pitchStability : 0;
  // Following the flight path only partially damps the phugoid (slow pitch/speed oscillation).
  s.pitch +=
    (flightPathRate * config.flightPathFollow +
      stability +
      c.pitch * config.maxPitchRate * authority) *
    dt;
  s.pitch = clamp(s.pitch, -config.maxPitch, config.maxPitch);

  if (c.roll !== 0) {
    s.roll += c.roll * config.maxRollRate * authority * dt;
  } else {
    s.roll -= s.roll * 0.4 * dt; // gentle roll stability
  }
  s.roll = clamp(s.roll, -config.maxRoll, config.maxRoll);

  s.heading = wrapAngle(s.heading + (turnRate + c.yaw * config.maxYawRate) * dt);
}

function touchDown(s, previous, config) {
  const sinkRate = -previous.speed * Math.sin(previous.flightPath);
  s.altitude = 0;
  if (sinkRate > config.maxTouchdownSinkRate) {
    crash(s, `Hard landing: hit the ground at ${Math.round(sinkRate * 196.85)} ft/min.`);
    return;
  }
  if (Math.abs(s.roll) > config.maxTouchdownRoll) {
    crash(s, 'Wing strike: touched down while banked too steeply.');
    return;
  }
  s.onGround = true;
  s.flightPath = 0;
  s.roll = 0;
}

function crash(s, reason) {
  s.crashed = true;
  s.crashReason = reason;
  s.speed = 0;
}
