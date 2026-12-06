import { describe, expect, it } from 'vitest';
import { createAircraftState } from '../src/sim/aircraft.js';
import { TRAINER } from '../src/sim/aircraftConfig.js';
import { LINE_UP_DISTANCE, RUNWAYS, lineUpPosition } from '../src/sim/airport.js';
import { PHASE, TARGET_ALTITUDE, createMission, updateMission } from '../src/sim/mission.js';
import { degToRad, fromKnots } from '../src/sim/units.js';

const runway = RUNWAYS['16'];
const start = lineUpPosition(runway);
const at = (along, across = 0) => runway.toWorld(along, across);

const update = (mission, overrides) =>
  updateMission(mission, createAircraftState({ ...start, flapIndex: 1, ...overrides }), TRAINER);

describe('updateMission', () => {
  it('starts ready', () => {
    expect(createMission(runway).phase).toBe(PHASE.READY);
    expect(update(createMission(runway), {}).phase).toBe(PHASE.READY);
  });

  it('moves to rolling once the aircraft is moving', () => {
    const m = update(createMission(runway), { groundSpeed: 10, speed: 10, throttle: 1 });
    expect(m.phase).toBe(PHASE.ROLLING);
    expect(m.message).toMatch(/rotate at 55 kt/i);
  });

  it('advises a later rotation without flaps', () => {
    const m = update(createMission(runway), {
      groundSpeed: 10,
      speed: 10,
      throttle: 1,
      flapIndex: 0,
    });
    expect(m.message).toMatch(/no flaps/i);
  });

  it('calls rotate at rotation speed', () => {
    const m = update(createMission(runway), { speed: fromKnots(56), groundSpeed: 25, throttle: 1 });
    expect(m.message).toMatch(/^ROTATE/);
  });

  it('records liftoff distance along the runway, once', () => {
    const lift = at(LINE_UP_DISTANCE + 300);
    const airborne = update(createMission(runway), {
      ...lift,
      onGround: false,
      altitude: 2,
      time: 15,
    });
    expect(airborne.phase).toBe(PHASE.AIRBORNE);
    expect(airborne.liftoff.time).toBe(15);
    expect(airborne.liftoff.distance).toBeCloseTo(300);
    const later = update(airborne, { ...at(900), onGround: false, altitude: 20, time: 20 });
    expect(later.liftoff).toBe(airborne.liftoff);
  });

  it('succeeds at the target altitude', () => {
    const m = update(createMission(runway), {
      ...at(1500),
      onGround: false,
      altitude: TARGET_ALTITUDE + 1,
      time: 40,
    });
    expect(m.phase).toBe(PHASE.SUCCESS);
    expect(m.result.totalTime).toBe(40);
  });

  it('fails when turning far off runway heading in the climb', () => {
    const m = update(createMission(runway), {
      ...at(1500),
      onGround: false,
      altitude: 50,
      heading: runway.heading + degToRad(60),
    });
    expect(m.phase).toBe(PHASE.FAILED);
    expect(m.message).toMatch(/runway heading/i);
  });

  it('fails on a crash', () => {
    const m = update(createMission(runway), { crashed: true, crashReason: 'Tail strike' });
    expect(m.phase).toBe(PHASE.FAILED);
    expect(m.message).toBe('Tail strike');
  });

  it('fails on a runway excursion or overrun', () => {
    expect(update(createMission(runway), { ...at(500, 40), groundSpeed: 20 }).message).toMatch(
      /excursion/i,
    );
    expect(
      update(createMission(runway), { ...at(runway.length + 20), groundSpeed: 20 }).message,
    ).toMatch(/overrun/i);
  });

  it('allows rolling across the intersecting runway', () => {
    const cross = RUNWAYS['09'];
    const onCross = cross.toWorld(200);
    const m = update(createMission(cross), { ...onCross, heading: cross.heading, groundSpeed: 20 });
    expect(m.phase).toBe(PHASE.ROLLING);
  });

  it('warns about a stall', () => {
    const m = update(createMission(runway), {
      ...at(900),
      onGround: false,
      altitude: 30,
      stalling: true,
    });
    expect(m.message).toMatch(/stall/i);
  });

  it('is terminal once finished', () => {
    const done = update(createMission(runway), { crashed: true });
    expect(update(done, { onGround: false, altitude: 999 })).toBe(done);
  });
});
