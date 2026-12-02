// The race itself, with no drawing and no browser in it: the countdown lights, the four
// cars, lap counting with a mid-lap checkpoint so cutting the start line cannot cheat a lap,
// positions by total progress, race and lap times, and the tyre marks, smoke and dust the
// renderer paints. step() advances one fixed step and returns what happened as bit flags.

import { CARS, COUNTDOWN, LAPS, STEP } from './config.js';
import { createCar, placeOnGrid, separateCars, stepCar } from './physics.js';
import { driveAutopilot, driveRival } from './ai.js';
import { SAMPLE_COUNT } from './track.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_BOOST = 4;
export const EVENT_GO = 8;

export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACE = 'race';
export const PHASE_DONE = 'done';

/** A skid mark or a puff: pooled, so the race allocates nothing while it runs. */
function makeParticles(capacity) {
  const pool = [];
  for (let i = 0; i < capacity; i += 1) pool.push({ active: false, kind: 0, x: 0, y: 0, angle: 0, life: 0, max: 1, size: 4 });
  let next = 0;
  return {
    pool,
    spawn(kind, x, y, angle, life, size) {
      const p = pool[next];
      next = (next + 1) % pool.length;
      p.active = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.angle = angle;
      p.life = life;
      p.max = life;
      p.size = size;
    },
    step(dt) {
      for (const p of pool) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) p.active = false;
      }
    },
  };
}

export function createRace(random) {
  const cars = CARS.map((def, i) => createCar(def, i));
  const particles = makeParticles(320);
  const state = {
    cars,
    particles,
    phase: PHASE_COUNTDOWN,
    countdown: 0,
    lights: 0,
    elapsedMs: 0,
    playerLap: 1,
    playerPosition: 4,
    playerBestLapMs: 0,
    lapStartMs: 0,
    lastLapMs: 0,
    results: null,
    goFlash: 0,
    finishDelay: 0,
  };

  function reset() {
    cars.forEach((car, i) => placeOnGrid(car, i));
    for (const p of particles.pool) p.active = false;
    state.phase = PHASE_COUNTDOWN;
    state.countdown = 0;
    state.lights = 0;
    state.elapsedMs = 0;
    state.playerLap = 1;
    state.playerPosition = 4;
    state.playerBestLapMs = 0;
    state.lapStartMs = 0;
    state.lastLapMs = 0;
    state.results = null;
    state.goFlash = 0;
    state.finishDelay = 0;
  }

  function positions() {
    // Finished cars rank by the time they crossed the line; the rest rank by how far
    // around the circuit they have come, so a car that finished first never drops
    // behind one that crossed later.
    return [...cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishMs - b.finishMs;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
  }

  function lapTimeMs(car) {
    return state.elapsedMs - state.lapStartMs;
  }

  function crossStartLine(car) {
    // A lap counts only after the car passed the mid-lap checkpoint, so spinning across
    // the line at the start cannot mint laps.
    if (!car.checkpoint) return false;
    car.checkpoint = false;
    car.lap += 1;
    return true;
  }

  function finishRace() {
    const order = positions();
    const playerPlace = order.indexOf(cars[0]) + 1;
    state.results = {
      place: playerPlace,
      totalMs: state.elapsedMs,
      bestLapMs: state.playerBestLapMs,
      order: order.map((c) => ({ name: c.def.name, color: c.def.color, totalMs: c.finished ? c.finishMs : state.elapsedMs, finished: c.finished })),
    };
    state.phase = PHASE_DONE;
  }

  /**
   * One fixed step. `playerDrive` is the player's input (ignored until GO); `autopilot`
   * drives the player too, for the staged screenshots. Returns EVENT_* flags.
   */
  function step(dt, playerDrive, autopilot) {
    let events = 0;
    if (state.phase === PHASE_COUNTDOWN) {
      state.countdown += dt;
      const lit = Math.min(COUNTDOWN.lights, Math.floor(state.countdown / COUNTDOWN.light) + 1);
      state.lights = lit;
      if (state.countdown >= COUNTDOWN.light * COUNTDOWN.lights) {
        state.phase = PHASE_RACE;
        state.lapStartMs = 0;
        state.goFlash = 1;
        events |= EVENT_GO;
      }
      return events;
    }
    if (state.phase === PHASE_DONE) {
      particles.step(dt);
      return events;
    }

    state.elapsedMs += dt * 1000;
    if (state.goFlash > 0) state.goFlash = Math.max(0, state.goFlash - dt * 2);

    const player = cars[0];
    for (let i = 0; i < cars.length; i += 1) {
      const car = cars[i];
      if (car.finished) continue;
      const drive = i === 0
        ? (autopilot ? driveAutopilot(car, dt) : playerDrive)
        : driveRival(car, player.totalProgress, dt);
      const prevSample = car.sample;
      const flags = stepCar(car, drive, dt);
      if (flags & 1) events |= EVENT_BOOST;

      // The start line is sample 0: crossing it means the sample index wrapped.
      if (prevSample > SAMPLE_COUNT * 0.75 && car.sample < SAMPLE_COUNT * 0.25) {
        if (crossStartLine(car)) {
          if (i === 0) {
            const ms = lapTimeMs(car);
            state.lastLapMs = ms;
            if (state.playerBestLapMs === 0 || ms < state.playerBestLapMs) state.playerBestLapMs = ms;
            state.lapStartMs = state.elapsedMs;
            state.playerLap = car.lap;
            events |= EVENT_LAP;
          }
          car.totalProgress = (car.lap - 1) + car.lapFraction;
          if (car.lap > LAPS) {
            car.finished = true;
            car.finishMs = state.elapsedMs;
            if (i === 0) events |= EVENT_FINISH;
          }
        }
      }

      // Tyre marks while drifting, puffs while sliding in the sand.
      if (car.drifting) {
        particles.spawn(0, car.x - Math.cos(car.angle) * 12, car.y - Math.sin(car.angle) * 12, car.angle, 2.2, 5);
      }
      if (car.offTrack && Math.abs(car.speed) > 120) {
        particles.spawn(1, car.x, car.y, 0, 0.6, 7 + random() * 6);
      }
    }

    // Cars lean on each other, then the order settles by total progress.
    for (let i = 0; i < cars.length; i += 1) {
      for (let j = i + 1; j < cars.length; j += 1) separateCars(cars[i], cars[j]);
    }
    const order = positions();
    state.playerPosition = order.indexOf(player) + 1;

    // The race ends a little after the player finishes, so the results land on a moment
    // the player can see; rivals still rolling get their time as it stands.
    if (player.finished && state.phase === PHASE_RACE) {
      state.finishDelay += dt;
      if (state.finishDelay > 1.5) finishRace();
    }
    particles.step(dt);
    return events;
  }

  reset();
  return { state, reset, step };
}
