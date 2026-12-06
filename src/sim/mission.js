import { isOnAnyRunway, isOnRunway, LINE_UP_DISTANCE } from './airport.js';
import { degToRad, fromFeet, toFeet, toKnots } from './units.js';

/** Height above the runway that counts as a completed takeoff. */
export const TARGET_ALTITUDE = fromFeet(400);

/** Leaving the runway heading by more than this (before the target height) fails the attempt. */
export const MAX_HEADING_DEVIATION = degToRad(45);

export const PHASE = Object.freeze({
  READY: 'ready',
  ROLLING: 'rolling',
  AIRBORNE: 'airborne',
  SUCCESS: 'success',
  FAILED: 'failed',
});

const READY_MESSAGE = 'Flaps 10 set. Hold R (or =) for full throttle.';

export function createMission(runway) {
  return {
    runway,
    phase: PHASE.READY,
    message: READY_MESSAGE,
    liftoff: null,
    result: null,
  };
}

const angleDifference = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/**
 * Pure state machine for the takeoff challenge. Takes the previous mission state
 * and the latest aircraft state, returns the next mission state.
 */
export function updateMission(mission, aircraft, config) {
  if (mission.phase === PHASE.SUCCESS || mission.phase === PHASE.FAILED) return mission;
  const { runway } = mission;

  if (aircraft.crashed) {
    return fail(mission, aircraft.crashReason ?? 'The aircraft crashed.');
  }

  if (aircraft.onGround) {
    if (!isOnRunway(runway, aircraft.x, aircraft.z) && !isOnAnyRunway(aircraft.x, aircraft.z)) {
      const { along } = runway.toRunway(aircraft.x, aircraft.z);
      return fail(
        mission,
        along > runway.length
          ? `Runway overrun: ran out of runway ${runway.designator} before lifting off.`
          : 'Runway excursion: left the paved surface.',
      );
    }
    if (mission.phase === PHASE.AIRBORNE) {
      return { ...mission, phase: PHASE.ROLLING, message: 'Back on the runway. Keep going!' };
    }
    if (aircraft.groundSpeed < 1 && aircraft.throttle < 0.05) {
      return { ...mission, phase: PHASE.READY, message: READY_MESSAGE };
    }
    const knots = toKnots(aircraft.speed);
    const rotate = Math.round(toKnots(config.rotateSpeed));
    let message = `Accelerating… rotate at ${rotate} kt.`;
    if (aircraft.flapIndex === 0)
      message = `No flaps: rotate a little later, about ${rotate + 7} kt.`;
    if (knots >= rotate) message = 'ROTATE: hold S or ↓ to raise the nose to about 8°.';
    return { ...mission, phase: PHASE.ROLLING, message };
  }

  const liftoff = mission.liftoff ?? {
    time: aircraft.time,
    distance: Math.max(0, runway.toRunway(aircraft.x, aircraft.z).along - LINE_UP_DISTANCE),
    speedKnots: toKnots(aircraft.speed),
  };

  if (angleDifference(aircraft.heading, runway.heading) > MAX_HEADING_DEVIATION) {
    return fail(mission, 'Turned too far off the runway heading during the initial climb.');
  }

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
    : `Positive climb. Hold runway heading to ${Math.round(toFeet(TARGET_ALTITUDE))} ft.`;
  return { ...mission, phase: PHASE.AIRBORNE, liftoff, message };
}

function fail(mission, reason) {
  return { ...mission, phase: PHASE.FAILED, message: reason, result: { reason } };
}
