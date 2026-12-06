import { describe, expect, it } from 'vitest';
import {
  computeForces,
  controlAuthority,
  createAircraftState,
  liftCoefficient,
  stepAircraft,
} from '../src/sim/aircraft.js';
import { GRAVITY, TRAINER } from '../src/sim/aircraftConfig.js';
import { degToRad, fromKnots, toKnots } from '../src/sim/units.js';

const DT = 1 / 120;

/** Runs the simulation with a control function until `until` returns true or time runs out. */
function simulate(state, controlFn, { seconds = 120, until = () => false } = {}) {
  let s = state;
  for (let i = 0; i < seconds / DT; i++) {
    s = stepAircraft(s, controlFn(s), DT);
    if (until(s)) break;
  }
  return s;
}

/** A competent pilot: full power, rotate at 55 kt to ~9° pitch, then hold attitude. */
const goodPilot = (s) => {
  const pitchDeg = (s.pitch * 180) / Math.PI;
  let pitch = 0;
  if (toKnots(s.speed) >= 55 && pitchDeg < 9) pitch = 1;
  else if (!s.onGround && pitchDeg > 10) pitch = -0.3;
  return { throttleDelta: 1, pitch };
};

describe('liftCoefficient', () => {
  it('grows linearly with angle of attack below the stall', () => {
    const a = liftCoefficient(degToRad(2));
    const b = liftCoefficient(degToRad(4));
    const c = liftCoefficient(degToRad(6));
    expect(b - a).toBeCloseTo(c - b, 6);
    expect(b).toBeGreaterThan(a);
  });

  it('drops past the stall angle', () => {
    const atStall = liftCoefficient(TRAINER.stallAngle);
    expect(liftCoefficient(TRAINER.stallAngle + degToRad(5))).toBeLessThan(atStall);
  });
});

describe('computeForces', () => {
  it('produces no lift or drag when stationary', () => {
    const f = computeForces(createAircraftState({ throttle: 1 }));
    expect(f.lift).toBe(0);
    expect(f.drag).toBe(0);
    expect(f.thrust).toBeCloseTo(TRAINER.maxThrust);
    expect(f.weight).toBeCloseTo(TRAINER.mass * GRAVITY);
  });

  it('reduces thrust as airspeed increases', () => {
    const slow = computeForces(createAircraftState({ throttle: 1, speed: 10 }));
    const fast = computeForces(createAircraftState({ throttle: 1, speed: 50 }));
    expect(fast.thrust).toBeLessThan(slow.thrust);
  });
});

describe('controlAuthority', () => {
  it('is zero at rest and full at speed', () => {
    expect(controlAuthority(0)).toBe(0);
    expect(controlAuthority(TRAINER.fullControlSpeed * 2)).toBe(1);
  });
});

describe('stepAircraft on the ground', () => {
  it('stays put with the throttle closed', () => {
    const s = simulate(createAircraftState(), () => ({}), { seconds: 5 });
    expect(s.speed).toBe(0);
    expect(s.z).toBe(0);
    expect(s.onGround).toBe(true);
  });

  it('accelerates down the runway (towards -z) under full power', () => {
    const s = simulate(createAircraftState(), () => ({ throttleDelta: 1 }), { seconds: 10 });
    expect(s.throttle).toBe(1);
    expect(s.speed).toBeGreaterThan(fromKnots(30));
    expect(s.z).toBeLessThan(-50);
    expect(Math.abs(s.x)).toBeLessThan(1e-9);
  });

  it('cannot raise the nose at very low speed', () => {
    const s = simulate(createAircraftState(), () => ({ pitch: 1 }), { seconds: 3 });
    expect(s.pitch).toBe(0);
  });

  it('decelerates faster with the brakes on', () => {
    const rolling = createAircraftState({ speed: 20 });
    const coast = simulate(rolling, () => ({}), { seconds: 3 });
    const braked = simulate(rolling, () => ({ brake: true }), { seconds: 3 });
    expect(braked.speed).toBeLessThan(coast.speed);
  });

  it('steers right with positive roll input', () => {
    const s = simulate(createAircraftState({ speed: 15 }), () => ({ roll: 1 }), { seconds: 1 });
    expect(s.heading).toBeGreaterThan(0);
    expect(s.heading).toBeLessThan(Math.PI);
  });

  it('crashes with a tail strike when over-rotating', () => {
    const s = simulate(createAircraftState({ speed: 30 }), () => ({ pitch: 1 }), {
      seconds: 3,
      until: (st) => st.crashed,
    });
    expect(s.crashed).toBe(true);
    expect(s.crashReason).toMatch(/tail strike/i);
  });
});

describe('stepAircraft takeoff', () => {
  it('lifts off at a realistic speed and distance and climbs', () => {
    const liftoff = simulate(createAircraftState(), goodPilot, { until: (s) => !s.onGround });
    expect(liftoff.onGround).toBe(false);
    const knots = toKnots(liftoff.speed);
    expect(knots).toBeGreaterThan(50);
    expect(knots).toBeLessThan(75);
    expect(-liftoff.z).toBeLessThan(600);

    const climbing = simulate(liftoff, goodPilot, { seconds: 20 });
    expect(climbing.crashed).toBe(false);
    expect(climbing.altitude).toBeGreaterThan(30);
    expect(climbing.flightPath).toBeGreaterThan(0);
  });

  it('stays on the ground if the pilot never rotates before the runway ends', () => {
    const s = simulate(createAircraftState(), () => ({ throttleDelta: 1 }), { seconds: 20 });
    expect(s.onGround).toBe(true);
  });

  it('stalls when the nose is held far too high', () => {
    const airborne = createAircraftState({
      onGround: false,
      altitude: 300,
      speed: 35,
      throttle: 0.5,
    });
    const s = simulate(airborne, () => ({ pitch: 1 }), { seconds: 6, until: (st) => st.stalling });
    expect(s.stalling).toBe(true);
  });

  it('banks and turns in the air', () => {
    const airborne = createAircraftState({
      onGround: false,
      altitude: 300,
      speed: 40,
      throttle: 0.8,
      pitch: degToRad(3),
    });
    const s = simulate(airborne, (st) => ({ roll: st.roll < degToRad(20) ? 1 : 0 }), {
      seconds: 5,
    });
    expect(s.roll).toBeGreaterThan(degToRad(10));
    expect(s.heading).toBeGreaterThan(0);
  });

  it('crashes on a hard impact with the ground', () => {
    const diving = createAircraftState({
      onGround: false,
      altitude: 5,
      speed: 40,
      flightPath: degToRad(-20),
      pitch: degToRad(-20),
    });
    const s = simulate(diving, () => ({}), {
      seconds: 3,
      until: (st) => st.crashed || st.onGround,
    });
    expect(s.crashed).toBe(true);
    expect(s.crashReason).toMatch(/hard landing/i);
  });

  it('does not change a crashed aircraft', () => {
    const crashed = createAircraftState({ crashed: true });
    expect(stepAircraft(crashed, { throttleDelta: 1 }, DT)).toBe(crashed);
  });

  it('is deterministic for the same inputs', () => {
    const a = simulate(createAircraftState(), goodPilot, { seconds: 30 });
    const b = simulate(createAircraftState(), goodPilot, { seconds: 30 });
    expect(a).toEqual(b);
  });
});
