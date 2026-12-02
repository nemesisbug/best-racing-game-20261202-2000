// Arcade car physics, one car at a time, no drawing and no browser in it: engine force along
// the nose, steering that bites harder the faster the car goes, and lateral grip that bleeds
// away while the handbrake is held, so a drift slides the tail out and leaves tyre marks.
// Off the asphalt the car bogs down in sand; a boost pad shoves it forward.

import { BOOST_PADS, CAR, TRACK } from './config.js';
import { nearestSample, sampleAt, SAMPLE_COUNT } from './track.js';

/** km/h shown for a speed in px/s: the cars top out near 190 km/h. */
export function kmh(speed) {
  return Math.round(Math.abs(speed) * 0.5);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function createCar(def, index) {
  return {
    def,
    index,
    x: 0,
    y: 0,
    angle: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    sample: 0,
    offTrack: false,
    drifting: false,
    lap: 1,
    lapFraction: 0,
    totalProgress: 0,
    finished: false,
    finishMs: 0,
    checkpoint: false,
    padCooldown: 0,
  };
}

/** Park a car on the grid, staggered two by two behind the start line. */
export function placeOnGrid(car, slot) {
  const start = sampleAt(0);
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const back = 34 + row * 44;
  const side = (col === 0 ? -1 : 1) * 22;
  const nx = -start.ty;
  const ny = start.tx;
  car.x = start.x - start.tx * back + nx * side;
  car.y = start.y - start.ty * back + ny * side;
  car.angle = start.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  // The grid sits behind the line, so seed the sample and lap fraction from the road
  // itself: a fraction near 1.0, never a jump from 0 that would mint a phantom lap.
  const near = nearestSample(car.x, car.y, 0);
  car.sample = near.index;
  car.lapFraction = near.index / SAMPLE_COUNT;
  car.lap = 1;
  car.totalProgress = car.lapFraction;
  car.finished = false;
  car.finishMs = 0;
  car.checkpoint = false;
  car.padCooldown = 0;
}

/**
 * One fixed step. `drive` is { throttle: 0..1, brake: 0..1, steer: -1..1, drift: boolean }.
 * Returns flags: 1 when the car just crossed a boost pad, 2 while it slides on sand.
 */
export function stepCar(car, drive, dt) {
  let events = 0;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);

  // Engine and brakes work along the nose.
  const forwardSpeed = car.vx * fx + car.vy * fy;
  if (drive.throttle > 0) {
    const top = car.def.top * (car.offTrack ? 0.55 : 1);
    if (forwardSpeed < top) {
      const push = car.def.accel * drive.throttle * dt;
      car.vx += fx * push;
      car.vy += fy * push;
    }
  }
  if (drive.brake > 0) {
    const push = 720 * drive.brake * dt;
    if (forwardSpeed > 0.5) {
      car.vx -= fx * Math.min(push, forwardSpeed);
      car.vy -= fy * Math.min(push, forwardSpeed);
    } else if (forwardSpeed > -190) {
      car.vx -= fx * push * 0.45;
      car.vy -= fy * push * 0.45;
    }
  }

  // Steering: no bite standing still, full bite once rolling.
  const steerAuthority = clamp(Math.abs(forwardSpeed) / 200, 0, 1);
  const turn = 2.9 * steerAuthority * (forwardSpeed >= 0 ? 1 : -1);
  car.angle += drive.steer * turn * dt * (drive.drift ? 1.45 : 1);

  // Grip: split the velocity into along and across the nose, then bleed the across part
  // away fast on asphalt, slowly while drifting, and slowest of all in the sand.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const fwd = car.vx * nfx + car.vy * nfy;
  let latX = car.vx - nfx * fwd;
  let latY = car.vy - nfy * fwd;
  const grip = drive.drift ? 2.2 : car.offTrack ? 4.5 : car.def.grip;
  const keep = Math.max(0, 1 - grip * dt);
  latX *= keep;
  latY *= keep;
  car.vx = nfx * fwd + latX;
  car.vy = nfy * fwd + latY;
  car.speed = fwd;
  car.drifting = drive.drift && Math.abs(forwardSpeed) > 140 && Math.hypot(latX, latY) > 40;

  // Rolling drag, so lifting off bleeds speed gently.
  const drag = Math.max(0, 1 - 0.35 * dt);
  car.vx *= drag;
  car.vy *= drag;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where the car sits on the loop, and whether it is still on the asphalt.
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.offTrack = near.distance > TRACK.halfWidth - 4;
  if (car.offTrack) events |= 2;

  // Lap fraction from the sample index, wrapped so the start line is continuous.
  // The mid-lap checkpoint counts only when the car crosses halfway forward: a car
  // parked behind the line starts near fraction 1.0, so a plain "past halfway" test
  // would mint a phantom lap the moment it rolls over the line.
  const frac = car.sample / SAMPLE_COUNT;
  if (car.lapFraction < 0.5 && frac >= 0.5) car.checkpoint = true;
  car.lapFraction = frac;
  car.totalProgress = (car.lap - 1) + frac;

  // Boost pads: a chevron strip across the road at a fixed lap fraction.
  if (car.padCooldown > 0) car.padCooldown -= dt;
  else {
    for (let i = 0; i < BOOST_PADS.length; i += 1) {
      const pad = BOOST_PADS[i];
      const diff = Math.abs(frac - pad.at);
      if (diff < 0.012 && !car.offTrack) {
        car.vx += nfx * pad.boost;
        car.vy += nfy * pad.boost;
        car.padCooldown = 1.5;
        events |= 1;
        break;
      }
    }
  }
  return events;
}

/** Push two overlapping cars apart and trade a little speed, so the field can lean on each other. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR.radius * 2 - 4;
  if (dist === 0 || dist >= min) return;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const av = a.vx * nx + a.vy * ny;
  const bv = b.vx * nx + b.vy * ny;
  const swap = (av - bv) * 0.4;
  a.vx -= nx * swap;
  a.vy -= ny * swap;
  b.vx += nx * swap;
  b.vy += ny * swap;
}
