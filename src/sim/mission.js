import { RUNWAY, isOnRunway } from './airport.js';
import { fromFeet, toFeet, toKnots } from './units.js';

/** Altitude above the runway that counts as a completed takeoff. */
export const TARGET_ALTITUDE = fromFeet(300);

export const PHASE = Object.freeze({
  READY: 'ready',
  ROLLING: 'rolling',
  AIRBORNE: 'airborne',
  SUCCESS: 'success',
  FAILED: 'failed',
});

export function createMission() {
  return {
    phase: PHASE.READY,
    message: 'Hold R (or =) to add full throttle.',
    liftoff: null,
    result: null,
  };
}

/**
 * Pure state machine for the takeoff challenge. Takes the previous mission state
 * and the latest aircraft state, returns the next mission state.
 */
export function updateMission(mission, aircraft, config, runway = RUNWAY) {
  if (mission.phase === PHASE.SUCCESS || mission.phase === PHASE.FAILED) return mission;

  if (aircraft.crashed) {
    return fail(mission, aircraft.crashReason ?? 'The aircraft crashed.');
  }

  if (aircraft.onGround) {
    if (!isOnRunway(aircraft.x, aircraft.z, runway)) {
      const overran = aircraft.z < runway.startZ - runway.length;
      return fail(
        mission,
        overran
          ? 'Runway overrun: ran out of runway before lifting off.'
          : 'Runway excursion: left the paved surface.',
      );
    }
    if (mission.phase === PHASE.AIRBORNE) {
      return { ...mission, phase: PHASE.ROLLING, message: 'Back on the runway. Try again!' };
    }
    if (aircraft.speed < 1 && aircraft.throttle < 0.05) {
      return { ...mission, phase: PHASE.READY, message: 'Hold R (or =) to add full throttle.' };
    }
    const knots = toKnots(aircraft.speed);
    const rotate = toKnots(config.rotateSpeed);
    const message =
      knots >= rotate
        ? 'ROTATE: hold S or ↓ to raise the nose gently.'
        : `Accelerating… rotate at ${Math.round(rotate)} kt.`;
    return { ...mission, phase: PHASE.ROLLING, message };
  }

  const liftoff = mission.liftoff ?? {
    time: aircraft.time,
    distance: Math.abs(aircraft.z - runway.lineUpZ),
    speedKnots: toKnots(aircraft.speed),
  };

  if (aircraft.altitude >= TARGET_ALTITUDE) {
    return {
      ...mission,
      phase: PHASE.SUCCESS,
      liftoff,
      message: 'Takeoff complete!',
      result: {
        liftoffTime: liftoff.time,
        liftoffDistance: liftoff.distance,
        liftoffSpeedKnots: liftoff.speedKnots,
        totalTime: aircraft.time,
      },
    };
  }

  const message = aircraft.stalling
    ? 'STALL! Lower the nose (W or ↑).'
    : `Positive climb. Climb to ${Math.round(toFeet(TARGET_ALTITUDE))} ft.`;
  return { ...mission, phase: PHASE.AIRBORNE, liftoff, message };
}

function fail(mission, reason) {
  return { ...mission, phase: PHASE.FAILED, message: reason, result: { reason } };
}
