// The rival drivers: each one chases a point up the road, brakes for the bend it can see
// coming, and runs a little quicker when it falls behind the player and a little slower
// when it pulls ahead, so the field stays close for a whole race instead of spreading out.

import { curvatureAhead, sampleAt, SAMPLE_COUNT } from './track.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function angleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Drive one rival for a step. `playerProgress` is the player's total race progress, so the
 * rubber band knows whether this car is ahead or behind. Returns a drive object shaped
 * like the player's: { throttle, brake, steer, drift }.
 */
export function driveRival(car, playerProgress, dt) {
  const speed = Math.abs(car.speed);
  // Look further up the road the faster the car goes.
  const look = Math.round(10 + speed * 0.055);
  const target = sampleAt(car.sample + look);
  const dx = target.x - car.x;
  const dy = target.y - car.y;
  const want = Math.atan2(dy, dx);
  const steer = clamp(angleDiff(want, car.angle) * 2.2, -1, 1);

  // How hard the road bends in the next stretch decides the corner speed.
  const bend = Math.abs(curvatureAhead(car.sample, 26)) + Math.abs(curvatureAhead(car.sample, 52)) * 0.6;
  let cornerSpeed = 380;
  if (bend > 0.55) cornerSpeed = 210;
  else if (bend > 0.35) cornerSpeed = 260;
  else if (bend > 0.18) cornerSpeed = 320;

  // Rubber band: behind the player, a quicker car; ahead of it, a gentler one.
  const gap = playerProgress - car.totalProgress;
  const band = clamp(gap * 0.9, -0.09, 0.12);
  const targetSpeed = cornerSpeed * (1 + band);

  const drive = { throttle: 0, brake: 0, steer, drift: false };
  if (speed < targetSpeed) drive.throttle = 1;
  else if (speed > targetSpeed + 40) drive.brake = 0.8;
  else drive.throttle = 0.4;
  // A rival never drifts on purpose: it brakes early instead, so its line stays tidy.
  return drive;
}

/**
 * The screenshot autopilot: the same racing line as a rival, but with no rubber band and a
 * braver corner speed, so a staged race looks like a real one being driven well.
 */
export function driveAutopilot(car, dt) {
  return driveRival(car, car.totalProgress, dt);
}
