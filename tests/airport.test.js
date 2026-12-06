import { describe, expect, it } from 'vitest';
import {
  MELBOURNE,
  PHYSICAL_RUNWAYS,
  RUNWAYS,
  bearing,
  isOnAnyRunway,
  isOnRunway,
  lineUpPosition,
  project,
} from '../src/sim/airport.js';
import { radToDeg } from '../src/sim/units.js';

describe('project', () => {
  it('puts the reference point at the origin, north at -z and east at +x', () => {
    const { lat, lon } = MELBOURNE.reference;
    const origin = project(lat, lon);
    expect(origin.x).toBeCloseTo(0);
    expect(origin.z).toBeCloseTo(0);
    expect(project(lat + 0.01, lon).z).toBeCloseTo(-1111.3, 0);
    expect(project(lat, lon + 0.01).x).toBeGreaterThan(800);
  });

  it('measures bearings clockwise from north', () => {
    expect(radToDeg(bearing({ x: 0, z: 0 }, { x: 0, z: -1 }))).toBeCloseTo(0);
    expect(radToDeg(bearing({ x: 0, z: 0 }, { x: 1, z: 0 }))).toBeCloseTo(90);
  });
});

describe('Melbourne runways', () => {
  it('match the published lengths (3,657 m and 2,286 m) within survey rounding', () => {
    expect(RUNWAYS['16'].length).toBeGreaterThan(3657 - 40);
    expect(RUNWAYS['16'].length).toBeLessThan(3657 + 40);
    expect(RUNWAYS['09'].length).toBeGreaterThan(2286 - 40);
    expect(RUNWAYS['09'].length).toBeLessThan(2286 + 40);
  });

  it('have magnetic headings matching their numbers', () => {
    expect(RUNWAYS['16'].magneticHeadingDegrees).toBe(160);
    expect(RUNWAYS['34'].magneticHeadingDegrees).toBe(340);
    expect(Math.round(RUNWAYS['09'].magneticHeadingDegrees / 10)).toBe(8);
    expect(Math.round(RUNWAYS['27'].magneticHeadingDegrees / 10)).toBe(26);
  });

  it('pair opposite ends', () => {
    expect(RUNWAYS['16'].oppositeDesignator).toBe('34');
    expect(RUNWAYS['16'].threshold.x).toBeCloseTo(RUNWAYS['34'].end.x);
    expect(PHYSICAL_RUNWAYS).toHaveLength(2);
  });

  it('intersect each other', () => {
    const main = RUNWAYS['16'];
    const cross = RUNWAYS['09'];
    let intersects = false;
    for (let along = 0; along <= cross.length; along += 10) {
      const p = cross.toWorld(along);
      if (isOnRunway(main, p.x, p.z)) intersects = true;
    }
    expect(intersects).toBe(true);
  });

  it('round-trip between world and runway coordinates', () => {
    const rwy = RUNWAYS['27'];
    const p = rwy.toWorld(500, -10);
    const back = rwy.toRunway(p.x, p.z);
    expect(back.along).toBeCloseTo(500);
    expect(back.across).toBeCloseTo(-10);
  });

  it('lines up on the centreline facing down the runway', () => {
    const rwy = RUNWAYS['34'];
    const start = lineUpPosition(rwy);
    expect(start.heading).toBe(rwy.heading);
    expect(isOnRunway(rwy, start.x, start.z)).toBe(true);
    expect(rwy.toRunway(start.x, start.z).across).toBeCloseTo(0);
  });

  it('detects the grass beside a runway', () => {
    const rwy = RUNWAYS['16'];
    const grass = rwy.toWorld(1000, rwy.width);
    expect(isOnAnyRunway(grass.x, grass.z)).toBe(false);
  });
});
