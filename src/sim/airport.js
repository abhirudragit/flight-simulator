import { degToRad, fromFeet, radToDeg, wrapAngle } from './units.js';

/**
 * Melbourne Airport (Tullamarine, YMML), modelled from public aeronautical data:
 * runway end coordinates, dimensions and elevations as published for pilots
 * (see README for sources). Layout of buildings and taxiways is approximate.
 */
export const MELBOURNE = Object.freeze({
  icao: 'YMML',
  name: 'Melbourne Airport',
  reference: { lat: -37.673333, lon: 144.843333 }, // aerodrome reference point
  elevation: fromFeet(434),
  magneticVariation: degToRad(11.6), // east, approximate for 2026
  runways: [
    {
      id: '16/34',
      width: 60,
      approachLights: ['16'],
      ends: [
        { designator: '16', lat: -37.653167, lon: 144.834833, elevation: fromFeet(432) },
        { designator: '34', lat: -37.685833, lon: 144.841, elevation: fromFeet(330) },
      ],
    },
    {
      id: '09/27',
      width: 45,
      approachLights: ['27'],
      ends: [
        { designator: '09', lat: -37.660833, lon: 144.822333, elevation: fromFeet(395) },
        { designator: '27', lat: -37.662333, lon: 144.848167, elevation: fromFeet(407) },
      ],
    },
  ],
});

const METRES_PER_DEGREE_LAT = 111132;

/**
 * Projects latitude/longitude to local metres around a reference point.
 * World axes: x east, z south (so north is -z), matching the renderer.
 */
export function project(lat, lon, reference = MELBOURNE.reference) {
  const metresPerDegreeLon = 111320 * Math.cos(degToRad(reference.lat));
  return {
    x: (lon - reference.lon) * metresPerDegreeLon,
    z: -(lat - reference.lat) * METRES_PER_DEGREE_LAT,
  };
}

/** True heading (radians) from point a to point b in world axes. */
export const bearing = (a, b) => wrapAngle(Math.atan2(b.x - a.x, -(b.z - a.z)));

/**
 * Builds a departure runway: threshold position, heading and helpers for converting
 * world positions into along-track/cross-track runway coordinates.
 */
function buildRunwayEnd(runway, endIndex, airport) {
  const start = project(runway.ends[endIndex].lat, runway.ends[endIndex].lon, airport.reference);
  const far = project(
    runway.ends[1 - endIndex].lat,
    runway.ends[1 - endIndex].lon,
    airport.reference,
  );
  const heading = bearing(start, far);
  const length = Math.hypot(far.x - start.x, far.z - start.z);
  const forward = { x: Math.sin(heading), z: -Math.cos(heading) };
  const right = { x: Math.cos(heading), z: Math.sin(heading) };
  return Object.freeze({
    designator: runway.ends[endIndex].designator,
    oppositeDesignator: runway.ends[1 - endIndex].designator,
    runwayId: runway.id,
    width: runway.width,
    length,
    heading,
    magneticHeadingDegrees: Math.round(radToDeg(wrapAngle(heading - airport.magneticVariation))),
    threshold: start,
    end: far,
    forward,
    right,
    hasApproachLights: runway.approachLights.includes(runway.ends[endIndex].designator),
    /** Converts a world position to distance along the runway and offset to the right. */
    toRunway(x, z) {
      const dx = x - start.x;
      const dz = z - start.z;
      return { along: dx * forward.x + dz * forward.z, across: dx * right.x + dz * right.z };
    },
    /** Converts runway coordinates back to a world position. */
    toWorld(along, across = 0) {
      return {
        x: start.x + forward.x * along + right.x * across,
        z: start.z + forward.z * along + right.z * across,
      };
    },
  });
}

/** All runway ends of an airport keyed by designator, e.g. RUNWAYS['16']. */
export function buildRunways(airport = MELBOURNE) {
  const ends = {};
  for (const runway of airport.runways) {
    ends[runway.ends[0].designator] = buildRunwayEnd(runway, 0, airport);
    ends[runway.ends[1].designator] = buildRunwayEnd(runway, 1, airport);
  }
  return Object.freeze(ends);
}

export const RUNWAYS = buildRunways();

/** One runway end per physical runway, for drawing and surface checks. */
export const PHYSICAL_RUNWAYS = Object.freeze(
  MELBOURNE.runways.map((runway) => RUNWAYS[runway.ends[0].designator]),
);

/** Is a ground position on this runway's paved surface? */
export function isOnRunway(runwayEnd, x, z, margin = 0) {
  const { along, across } = runwayEnd.toRunway(x, z);
  return (
    along >= -margin &&
    along <= runwayEnd.length + margin &&
    Math.abs(across) <= runwayEnd.width / 2 + margin
  );
}

/** Is a ground position on any runway? */
export const isOnAnyRunway = (x, z) => PHYSICAL_RUNWAYS.some((rwy) => isOnRunway(rwy, x, z));

/** Distance from the threshold where departures line up, metres. */
export const LINE_UP_DISTANCE = 40;

/** Initial aircraft position and heading for a takeoff from a runway end. */
export function lineUpPosition(runwayEnd) {
  const { x, z } = runwayEnd.toWorld(LINE_UP_DISTANCE);
  return { x, z, heading: runwayEnd.heading };
}
