import { describe, expect, it } from 'vitest';
import { createAircraftState } from '../src/sim/aircraft.js';
import { buildHudModel, formatHeading } from '../src/ui/hudModel.js';
import { degToRad, fromFeet, fromKnots, wrapAngle } from '../src/sim/units.js';

describe('buildHudModel', () => {
  it('converts SI units to aviation units', () => {
    const m = buildHudModel(
      createAircraftState({
        speed: fromKnots(60),
        altitude: fromFeet(250),
        throttle: 0.756,
        pitch: degToRad(8.04),
      }),
    );
    expect(m.airspeedKnots).toBe(60);
    expect(m.altitudeFeet).toBe(250);
    expect(m.throttlePercent).toBe(76);
    expect(m.pitchDeg).toBe(8);
  });

  it('shows runway heading as 360 and wraps turns', () => {
    expect(buildHudModel(createAircraftState()).headingDeg).toBe(360);
    expect(buildHudModel(createAircraftState({ heading: degToRad(90) })).headingDeg).toBe(90);
    expect(
      buildHudModel(createAircraftState({ heading: wrapAngle(degToRad(-10)) })).headingDeg,
    ).toBe(350);
  });

  it('reports climb rate in feet per minute', () => {
    const m = buildHudModel(createAircraftState({ speed: 10, flightPath: Math.PI / 2 }));
    expect(m.verticalSpeedFpm).toBe(1970);
  });
});

describe('buildHudModel with Melbourne settings', () => {
  it('shows magnetic heading, flaps and wind', () => {
    const m = buildHudModel(
      createAircraftState({
        heading: degToRad(171.6),
        flapIndex: 1,
        wind: { x: 0, z: -5 }, // air moving north: a southerly
      }),
      { magneticVariation: degToRad(11.6), flaps: [{ degrees: 0 }, { degrees: 10 }] },
    );
    expect(m.headingDeg).toBe(160);
    expect(m.flapsDeg).toBe(10);
    expect(m.windFromDeg).toBe(168); // 180 true minus 11.6 variation, rounded
    expect(m.windKnots).toBe(10);
  });

  it('reports calm wind', () => {
    expect(buildHudModel(createAircraftState()).windFromDeg).toBeNull();
  });
});

describe('formatHeading', () => {
  it('pads to three digits', () => {
    expect(formatHeading(7)).toBe('007');
    expect(formatHeading(270)).toBe('270');
  });
});
