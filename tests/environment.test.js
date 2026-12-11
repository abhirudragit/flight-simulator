import { describe, expect, it } from 'vitest';
import { airDensity, SEA_LEVEL_DENSITY } from '../src/sim/atmosphere.js';
import { createScenario, DEPARTURE_RUNWAYS, WEATHER } from '../src/sim/scenarios.js';
import { fromKnots } from '../src/sim/units.js';
import { CALM, createWind, windAt, windComponents } from '../src/sim/wind.js';
import { endMarkings, lengthMarkings } from '../src/render/runwayMarkings.js';

describe('airDensity', () => {
  it('is the ISA value at sea level and falls with height', () => {
    expect(airDensity(0)).toBeCloseTo(SEA_LEVEL_DENSITY);
    expect(airDensity(1000)).toBeCloseTo(1.112, 2);
    expect(airDensity(132)).toBeLessThan(SEA_LEVEL_DENSITY);
  });
});

describe('wind', () => {
  it('is zero when calm', () => {
    expect(windAt(CALM, 10)).toEqual({ x: 0, z: 0 });
  });

  it('blows from the reported direction', () => {
    const northerly = windAt(createWind({ fromDegrees: 0, knots: 10 }), 0);
    expect(northerly.z).toBeCloseTo(fromKnots(10)); // air moves south (+z)
    expect(northerly.x).toBeCloseTo(0);
    const westerly = windAt(createWind({ fromDegrees: 270, knots: 10 }), 0);
    expect(westerly.x).toBeCloseTo(fromKnots(10)); // air moves east (+x)
  });

  it('only ever gusts above the steady speed', () => {
    const wind = createWind({ fromDegrees: 0, knots: 10, gustKnots: 8 });
    for (let t = 0; t < 60; t += 0.7) {
      const speed = Math.hypot(windAt(wind, t).x, windAt(wind, t).z);
      expect(speed).toBeGreaterThanOrEqual(fromKnots(10) - 1e-9);
      expect(speed).toBeLessThanOrEqual(fromKnots(18) + 1e-9);
    }
  });

  it('splits into headwind and crosswind components', () => {
    const northerly = windAt(createWind({ fromDegrees: 0, knots: 10 }), 0);
    const northbound = windComponents(northerly, 0);
    expect(northbound.headwind).toBeCloseTo(fromKnots(10));
    expect(northbound.crosswindFromRight).toBeCloseTo(0);
    const eastbound = windComponents(northerly, Math.PI / 2);
    expect(eastbound.headwind).toBeCloseTo(0);
    expect(eastbound.crosswindFromRight).toBeCloseTo(-fromKnots(10)); // wind from the left
  });
});

describe('scenarios', () => {
  it('creates a lined-up aircraft for every runway and weather preset', () => {
    for (const designator of DEPARTURE_RUNWAYS) {
      for (const weather of Object.keys(WEATHER)) {
        const scenario = createScenario(designator, weather);
        expect(scenario.runway.designator).toBe(designator);
        expect(scenario.aircraft.heading).toBe(scenario.runway.heading);
        expect(scenario.aircraft.flapIndex).toBe(1);
        expect(scenario.env.elevation).toBeGreaterThan(100);
      }
    }
  });

  it('falls back to runway 16 in a summer breeze', () => {
    const scenario = createScenario('99', 'nope');
    expect(scenario.runway.designator).toBe('16');
    expect(scenario.weather).toBe(WEATHER.summer);
  });
});

describe('runway markings', () => {
  it('has 16 threshold stripes on a 60 m runway and 12 on a 45 m one', () => {
    const count = (rects) => rects.filter((r) => r.length === 30 && r.along === 21).length;
    expect(count(endMarkings(3657, 60))).toBe(16);
    expect(count(endMarkings(2286, 45))).toBe(12);
  });

  it('keeps all markings on the runway', () => {
    for (const [length, width] of [
      [3657, 60],
      [2286, 45],
    ]) {
      for (const r of [...endMarkings(length, width), ...lengthMarkings(length, width)]) {
        expect(Math.abs(r.across) + r.width / 2).toBeLessThanOrEqual(width / 2);
        expect(r.along - r.length / 2).toBeGreaterThanOrEqual(0);
        expect(r.along + r.length / 2).toBeLessThanOrEqual(length);
      }
    }
  });
});
