import { createAircraftState } from './aircraft.js';
import { TRAINER } from './aircraftConfig.js';
import { MELBOURNE, RUNWAYS, lineUpPosition } from './airport.js';
import { createWind, windAt } from './wind.js';

/** Departure runways the player can choose. */
export const DEPARTURE_RUNWAYS = Object.freeze(['16', '34', '27', '09']);

/**
 * Weather presets. Melbourne's summer winds tend to be southerly (runway 16 in use) and
 * its winter winds northerly (runway 34), with gusty westerlies behind cold fronts.
 */
export const WEATHER = Object.freeze({
  calm: { label: 'Calm', wind: createWind() },
  summer: {
    label: 'Summer sea breeze: 190° at 10 kt',
    wind: createWind({ fromDegrees: 190, knots: 10, gustKnots: 3 }),
  },
  winter: {
    label: 'Winter northerly: 350° at 14 kt, gusting 22',
    wind: createWind({ fromDegrees: 350, knots: 14, gustKnots: 8 }),
  },
  front: {
    label: 'Cold front: 260° at 18 kt, gusting 28',
    wind: createWind({ fromDegrees: 260, knots: 18, gustKnots: 10 }),
  },
});

/** Builds everything needed to start an attempt from a runway with a weather preset. */
export function createScenario(runwayDesignator = '16', weatherKey = 'summer') {
  const runway = RUNWAYS[runwayDesignator] ?? RUNWAYS['16'];
  const weather = WEATHER[weatherKey] ?? WEATHER.summer;
  const { x, z, heading } = lineUpPosition(runway);
  return {
    runway,
    weather,
    env: { elevation: MELBOURNE.elevation, wind: weather.wind },
    aircraft: createAircraftState({
      x,
      z,
      heading,
      flapIndex: TRAINER.takeoffFlapIndex,
      wind: windAt(weather.wind, 0),
    }),
  };
}
