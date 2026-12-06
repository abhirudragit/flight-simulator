# Pilot Simulator

A browser-based flight simulator focused on one thing: **flying your first takeoff**, from
Melbourne Airport (Tullamarine, YMML). Pick a runway and the weather, line up, add power,
rotate at the right speed and climb out to 400 ft on runway heading.
It runs entirely in the browser (Three.js + Vite) and deploys as a static site to GitHub Pages
(or GitLab Pages).

## Play

- Hosted: https://abhirudragit.github.io/flight-simulator/
- Locally: `npm install && npm run dev`, then open the URL Vite prints.

### Controls

| Key                                        | Action                               |
| ------------------------------------------ | ------------------------------------ |
| <kbd>R</kbd> / <kbd>F</kbd> (or `=` / `-`) | Throttle up / down                   |
| <kbd>S</kbd> or <kbd>↓</kbd>               | Pull back (nose up)                  |
| <kbd>W</kbd> or <kbd>↑</kbd>               | Push forward (nose down)             |
| <kbd>A</kbd> <kbd>D</kbd> or arrows        | Steer on the ground, roll in air     |
| <kbd>Q</kbd> / <kbd>E</kbd>                | Rudder                               |
| <kbd>B</kbd> or <kbd>Space</kbd>           | Wheel brakes                         |
| <kbd>C</kbd>                               | Cycle camera (chase, cockpit, tower) |
| <kbd>P</kbd>                               | Pause                                |
| <kbd>Backspace</kbd>                       | Restart                              |
| <kbd>H</kbd>                               | Toggle help                          |

On phones and tablets, on-screen buttons appear automatically.

### The challenge

1. Full throttle. 2. Track the centreline. 3. Rotate at **55 kt** to about 8° nose-up.
2. Climb to **300 ft**. You fail on a tail strike (more than 12° pitch on the runway),
   a runway excursion or overrun, a hard landing, or a wing strike.

## Development

Requires Node.js 20 or later.

```bash
npm install
npm run dev          # local dev server with hot reload
npm test             # unit tests (Vitest)
npm run lint         # ESLint
npm run format       # Prettier
npm run check        # everything CI runs: lint, format check, tests, build
npm run build        # production build into dist/
npm run build:single # single self-contained HTML file in dist-single/ (for previews)
```

### Project structure

```
src/
  sim/          Pure simulation code, no DOM or Three.js (fully unit-tested)
    aircraft.js       Point-mass flight model: lift, drag, thrust, flaps, trim, wind, ground roll, stall, crashes
    aircraftConfig.js Performance numbers for the trainer aircraft
    airport.js        Melbourne Airport data, lat/lon projection, runway coordinate frames
    atmosphere.js     ISA air density by altitude
    wind.js           Wind and gusts, headwind/crosswind components
    scenarios.js      Runway and weather presets
    mission.js        Takeoff challenge state machine (ready, rolling, airborne, success, failed)
    units.js          SI/aviation unit conversions
  input/        Keyboard and touch input mapped to normalised controls
  render/       Three.js scene: sky, airport (runways, markings, lights, terminal), region, aircraft, cameras
  audio/        Synthesised engine and wind sound (Web Audio, no audio files)
  ui/           HUD (DOM overlay + attitude indicator) and its view model
  main.js       Wires everything together; fixed 120 Hz physics step, render on animation frame
tests/          Vitest unit tests for sim, input mapping and HUD formatting
```

Design choices:

- **Simulation is pure and deterministic.** `stepAircraft(state, controls, dt)` returns a new
  state and never touches the DOM, so the physics is easy to test and tune.
- **Fixed timestep.** Physics runs at 120 Hz regardless of frame rate, so the aircraft flies the
  same on a 30 Hz laptop and a 144 Hz monitor.
- **Original assets only.** The aircraft and airport are built from Three.js primitives in code.

### Flight model in short

The aircraft is a point mass with an attitude. Lift and drag come from the angle of attack
(pitch minus flight path angle) with a linear lift curve that drops past 15°; flaps add lift and
drag. Thrust fades with airspeed, and air density (and engine power) follows the standard
atmosphere at the airport's elevation. Wind moves the air mass: a headwind gives airspeed before
the wheels roll, a crosswind weathervanes the aircraft on the runway and drifts it in the air,
and gusts change airspeed suddenly. On the ground, rolling or braking friction acts on the weight not yet carried by the
wings, and the aircraft leaves the ground when lift exceeds weight. In the air it is stable
around a trimmed climb attitude, banking turns it, and touching down too hard or too banked is a
crash. Tune the numbers in `src/sim/aircraftConfig.js`.

## Deployment

### GitHub Pages

`.github/workflows/pages.yml` runs lint, tests and the build on every push and pull request, and
deploys `dist/` to GitHub Pages from `main`. One-time setup: in the repository's
**Settings → Pages**, set **Source** to **GitHub Actions**.

### GitLab Pages

`.gitlab-ci.yml` runs lint, tests and the build on every pipeline, and on the default branch
publishes `dist/` to GitLab Pages. The Vite `base` is `./`, so the site works under any Pages
sub-path without configuration.

To deploy: create a GitLab project, push this repository to it, and the `pages` job publishes the
site. Its URL is shown under **Deploy → Pages** in the GitLab project. Make the Pages site public
in **Settings → General → Visibility** if the project is private.

## Roadmap ideas

- Takeoff checklist and ATC-style clearances
- Landing challenge (with working PAPI lights) and free-flight mode
- Live weather from the current Melbourne METAR
- Leaderboard for shortest takeoff roll

## License

MIT, see [LICENSE](LICENSE).
