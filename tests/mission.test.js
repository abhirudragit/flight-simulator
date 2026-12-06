import { describe, expect, it } from 'vitest';
import { createAircraftState } from '../src/sim/aircraft.js';
import { TRAINER } from '../src/sim/aircraftConfig.js';
import { RUNWAY, isOnRunway } from '../src/sim/airport.js';
import { PHASE, TARGET_ALTITUDE, createMission, updateMission } from '../src/sim/mission.js';
import { fromKnots } from '../src/sim/units.js';

const update = (mission, overrides) =>
  updateMission(mission, createAircraftState({ z: RUNWAY.lineUpZ, ...overrides }), TRAINER);

describe('isOnRunway', () => {
  it('accepts the centreline and rejects the grass', () => {
    expect(isOnRunway(0, -100)).toBe(true);
    expect(isOnRunway(RUNWAY.width, -100)).toBe(false);
    expect(isOnRunway(0, 10)).toBe(false);
    expect(isOnRunway(0, -RUNWAY.length - 1)).toBe(false);
  });
});

describe('updateMission', () => {
  it('starts ready', () => {
    expect(createMission().phase).toBe(PHASE.READY);
    expect(update(createMission(), {}).phase).toBe(PHASE.READY);
  });

  it('moves to rolling once the aircraft is moving', () => {
    const m = update(createMission(), { speed: 10, throttle: 1 });
    expect(m.phase).toBe(PHASE.ROLLING);
    expect(m.message).toMatch(/rotate at 55 kt/i);
  });

  it('calls rotate at rotation speed', () => {
    const m = update(createMission(), { speed: fromKnots(56), throttle: 1 });
    expect(m.message).toMatch(/^ROTATE/);
  });

  it('records liftoff once and keeps it', () => {
    const airborne = update(createMission(), { onGround: false, altitude: 2, time: 15, z: -300 });
    expect(airborne.phase).toBe(PHASE.AIRBORNE);
    expect(airborne.liftoff.time).toBe(15);
    expect(airborne.liftoff.distance).toBeCloseTo(260);
    const later = update(airborne, { onGround: false, altitude: 20, time: 20, z: -500 });
    expect(later.liftoff).toBe(airborne.liftoff);
  });

  it('succeeds at the target altitude', () => {
    const m = update(createMission(), { onGround: false, altitude: TARGET_ALTITUDE + 1, time: 40 });
    expect(m.phase).toBe(PHASE.SUCCESS);
    expect(m.result.totalTime).toBe(40);
  });

  it('fails on a crash', () => {
    const m = update(createMission(), { crashed: true, crashReason: 'Tail strike' });
    expect(m.phase).toBe(PHASE.FAILED);
    expect(m.message).toBe('Tail strike');
  });

  it('fails on a runway excursion or overrun', () => {
    expect(update(createMission(), { x: 40, speed: 20 }).message).toMatch(/excursion/i);
    expect(update(createMission(), { z: -RUNWAY.length - 5, speed: 20 }).message).toMatch(
      /overrun/i,
    );
  });

  it('warns about a stall', () => {
    const m = update(createMission(), { onGround: false, altitude: 30, stalling: true });
    expect(m.message).toMatch(/stall/i);
  });

  it('is terminal once finished', () => {
    const done = update(createMission(), { crashed: true });
    expect(update(done, { onGround: false, altitude: 999 })).toBe(done);
  });
});
