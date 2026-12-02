// The screenshot scenes behind ?shot=start|corner|finish|results. Each one plays the real
// race forward from a fresh start with the autopilot driving every car, so the frame is what
// a real race looks like at that moment and the same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_FINISH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const MAX_STEPS = 60 * 300;

/** Step the race until `until(state)` is true, or the cap runs out. */
function runUntil(race, until) {
  const idle = { throttle: 0, brake: 0, steer: 0, drift: false };
  for (let i = 0; i < MAX_STEPS; i += 1) {
    race.step(STEP, idle, true);
    if (until(race.state)) return true;
  }
  return false;
}

/**
 * Set `race` to the named scene and return the screen to draw over it. Any other name is
 * the start: four cars on the grid under the three red lights.
 */
export function stageShot(name, race) {
  race.reset();
  const idle = { throttle: 0, brake: 0, steer: 0, drift: false };
  if (name === 'corner') {
    // Lap 2, deep in the left hairpin: the field bunched, the player mid-drift.
    runUntil(race, (s) => s.playerLap === 2 && s.cars[0].lapFraction > 0.78 && s.cars[0].lapFraction < 0.86);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'finish') {
    // Final lap, metres from the checkered line, flat out down the home straight.
    runUntil(race, (s) => s.playerLap === 3 && s.cars[0].lapFraction > 0.965);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'results') {
    runUntil(race, (s) => s.phase === 'done');
    return { screen: SCREEN_OVER };
  }
  // Start: hold the countdown until all three lights are lit, just before GO.
  runUntil(race, (s) => s.lights === 3);
  return { screen: SCREEN_PLAY };
}
