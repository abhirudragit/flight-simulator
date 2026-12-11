import { GRAVITY, TRAINER } from './aircraftConfig.js';
import { airDensity } from './atmosphere.js';
import { clamp, wrapAngle } from './units.js';
import { CALM, headingVector, windAt, windComponents } from './wind.js';

/**
 * Point-mass flight model with a simple attitude model.
 *
 * World axes: x east, z south (north is -z); altitude is wheel height above the runway.
 * Angles are radians: heading is true (0 north, positive turning right), pitch positive
 * nose-up, roll positive right-wing-down, `flightPath` is the climb angle of the velocity
 * through the air. `speed` is true airspeed; `groundSpeed` is speed over the runway while
 * rolling. Wind moves the air mass, so in flight the aircraft drifts with it.
 */

/** @returns {import('./types.js').AircraftState} */
export function createAircraftState(overrides = {}) {
  return {
    x: 0,
    z: 0,
    altitude: 0,
    speed: 0,
    groundSpeed: 0,
    flightPath: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    throttle: 0,
    flapIndex: 0,
    trim: 0,
    onGround: true,
    crashed: false,
    crashReason: null,
    stalling: false,
    time: 0,
    wind: { x: 0, z: 0 },
    ...overrides,
  };
}

/** Default environment: calm air at sea level. */
export const SEA_LEVEL_CALM = Object.freeze({ wind: CALM, elevation: 0 });

/** Lift coefficient for an angle of attack, with a simple post-stall drop-off. */
export function liftCoefficient(alpha, config = TRAINER, flapIndex = 0) {
  const { liftCoefficientZero, liftSlope, stallAngle } = config;
  const flapLift = config.flaps[flapIndex]?.lift ?? 0;
  const limited = clamp(alpha, -stallAngle, stallAngle);
  const linear = liftCoefficientZero + flapLift + liftSlope * limited;
  if (Math.abs(alpha) <= stallAngle) return linear;
  const beyond = Math.abs(alpha) - stallAngle;
  return linear * Math.max(0.55, 1 - beyond * 3);
}

/** Aerodynamic and propulsive forces for the current state, in newtons. */
export function computeForces(state, config = TRAINER, env = SEA_LEVEL_CALM) {
  const alpha = state.pitch - state.flightPath;
  const density = airDensity(env.elevation + state.altitude);
  const dynamicPressure = 0.5 * density * state.speed * state.speed;
  const cl = liftCoefficient(alpha, config, state.flapIndex);
  const flapDrag = config.flaps[state.flapIndex]?.drag ?? 0;
  const cd = config.zeroLiftDrag + flapDrag + config.inducedDragFactor * cl * cl;
  const thrustScale = Math.max(0, 1 - state.speed / config.thrustFalloffSpeed);
  // Engine power falls off with air density, like a normally aspirated piston engine.
  const powerScale = density / 1.225;
  return {
    alpha,
    lift: dynamicPressure * config.wingArea * cl,
    drag: dynamicPressure * config.wingArea * cd,
    thrust: state.throttle * config.maxThrust * thrustScale * powerScale,
    weight: config.mass * GRAVITY,
  };
}

/** Fraction (0..1) of control-surface authority available at the current airspeed. */
export function controlAuthority(speed, config = TRAINER) {
  return clamp((speed / config.fullControlSpeed) ** 2, 0, 1);
}

/** Returns a new state with the flaps moved to `index` (clamped to the available range). */
export function setFlaps(state, index, config = TRAINER) {
  return { ...state, flapIndex: clamp(Math.round(index), 0, config.flaps.length - 1) };
}

const NEUTRAL_CONTROLS = Object.freeze({
  pitch: 0,
  roll: 0,
  yaw: 0,
  throttleDelta: 0,
  trim: 0,
  brake: false,
});

/**
 * Advances the simulation by `dt` seconds and returns a new state object.
 * `controls` values are in -1..1 (pitch: positive is nose-up, roll/yaw/trim: positive is
 * right / nose-up). `env` holds the wind and the airport elevation.
 */
export function stepAircraft(
  previous,
  controls = NEUTRAL_CONTROLS,
  dt,
  config = TRAINER,
  env = SEA_LEVEL_CALM,
) {
  if (previous.crashed) return previous;
  const c = { ...NEUTRAL_CONTROLS, ...controls };
  const s = { ...previous, time: previous.time + dt };

  s.throttle = clamp(s.throttle + c.throttleDelta * config.throttleRate * dt, 0, 1);
  s.trim = clamp(s.trim + c.trim * config.trimRate * dt, ...config.trimRange);
  s.wind = windAt(env.wind, s.time);

  if (s.onGround) {
    stepOnGround(s, c, dt, config, env);
  } else {
    stepInAir(s, previous, c, dt, config, env);
  }

  if (!s.onGround && s.altitude <= 0) {
    // Just after liftoff the flight path is still level; only a descent is a touchdown.
    if (s.flightPath < 0) touchDown(s, previous, config);
    else s.altitude = 0;
  }

  s.stalling = !s.onGround && s.pitch - s.flightPath > config.stallAngle;
  return s;
}

function stepOnGround(s, c, dt, config, env) {
  s.flightPath = 0;
  s.roll = 0;
  s.altitude = 0;

  const { headwind, crosswindFromRight } = windComponents(s.wind, s.heading);
  s.speed = Math.max(0, s.groundSpeed + headwind);
  const f = computeForces(s, config, env);
  const authority = controlAuthority(s.speed, config);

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
  const friction = s.groundSpeed > 0.01 ? frictionCoefficient * normalForce : 0;
  const acceleration = (f.thrust * Math.cos(f.alpha) - f.drag - friction) / config.mass;
  s.groundSpeed = Math.max(0, s.groundSpeed + acceleration * dt);
  s.speed = Math.max(0, s.groundSpeed + headwind);

  // Nose-wheel steering, plus the crosswind trying to weathervane the aircraft into wind.
  const steer = clamp(c.yaw + c.roll, -1, 1);
  const rolling = clamp(s.groundSpeed / 8, 0, 1);
  const weathervane = crosswindFromRight * config.weathervaneFactor * authority;
  s.heading = wrapAngle(
    s.heading + (steer * config.maxGroundSteerRate * rolling + weathervane) * dt,
  );

  const direction = headingVector(s.heading);
  s.x += direction.x * s.groundSpeed * dt;
  s.z += direction.z * s.groundSpeed * dt;

  if (verticalLift > f.weight && s.speed > 0) {
    s.onGround = false;
  }
}

function stepInAir(s, previous, c, dt, config, env) {
  // A change in wind (a gust) changes airspeed instantly, before the aircraft can react.
  const gust = {
    x: s.wind.x - previous.wind.x,
    z: s.wind.z - previous.wind.z,
  };
  const gustHeadwind = windComponents(gust, s.heading).headwind;
  s.speed = Math.max(0, s.speed + gustHeadwind);

  const f = computeForces(s, config, env);
  const authority = controlAuthority(s.speed, config);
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

  // The airframe is weathervane-stable: attitude partly follows the flight path, and with no
  // elevator input it drifts back to its trimmed angle of attack.
  const trimmedAlpha = config.trimAngleOfAttack + s.trim;
  const stability = c.pitch === 0 ? (trimmedAlpha - f.alpha) * config.pitchStability : 0;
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

  // Ground track = velocity through the air + the air mass's own motion.
  const horizontalSpeed = s.speed * Math.cos(s.flightPath);
  const direction = headingVector(s.heading);
  s.x += (direction.x * horizontalSpeed + s.wind.x) * dt;
  s.z += (direction.z * horizontalSpeed + s.wind.z) * dt;
  s.altitude += s.speed * Math.sin(s.flightPath) * dt;
  s.groundSpeed = Math.hypot(
    direction.x * horizontalSpeed + s.wind.x,
    direction.z * horizontalSpeed + s.wind.z,
  );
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
  s.groundSpeed = Math.max(0, s.speed - windComponents(s.wind, s.heading).headwind);
}

function crash(s, reason) {
  s.crashed = true;
  s.crashReason = reason;
  s.speed = 0;
  s.groundSpeed = 0;
}
