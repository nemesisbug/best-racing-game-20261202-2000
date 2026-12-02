// The circuit: a closed Catmull-Rom loop through the config's control points, sampled into
// evenly spaced points with a tangent each. Cars, laps and the AI all read the same table:
// nearestSample tells where a car is, progress is its lap fraction, and curvatureAhead tells
// the AI how hard the road bends up ahead.

import { TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = TRACK.points;
  const count = pts.length;
  const raw = [];
  const per = 24;
  for (let i = 0; i < count; i += 1) {
    const p0 = pts[(i - 1 + count) % count];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % count];
    const p3 = pts[(i + 2) % count];
    for (let k = 0; k < per; k += 1) raw.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  // Resample to even spacing so a sample index is a fair measure of distance.
  const lengths = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths[raw.length];
  const step = total / TRACK.samples;
  const samples = [];
  let j = 0;
  for (let s = 0; s < TRACK.samples; s += 1) {
    const target = s * step;
    while (j < raw.length - 1 && lengths[j + 1] < target) j += 1;
    const a = raw[j];
    const b = raw[(j + 1) % raw.length];
    const seg = lengths[j + 1] - lengths[j] || 1;
    const f = Math.min(1, Math.max(0, (target - lengths[j]) / seg));
    samples.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  // Tangents, from neighbours, normalised.
  const tangents = samples.map((_, i) => {
    const a = samples[(i - 1 + samples.length) % samples.length];
    const b = samples[(i + 1) % samples.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  });
  return { points: samples, tangents, length: total };
}

const track = buildSamples();

export const SAMPLE_COUNT = track.points.length;
export const TRACK_LENGTH = track.length;

/** A sample's centre and heading. */
export function sampleAt(index) {
  const i = ((Math.round(index) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
  return { x: track.points[i][0], y: track.points[i][1], tx: track.tangents[i][0], ty: track.tangents[i][1], angle: Math.atan2(track.tangents[i][1], track.tangents[i][0]) };
}

/**
 * The nearest sample to (x, y), searched in a window around `hint` so a car moving forward
 * never jumps across the loop; the window wraps, so the start line is no special case.
 */
export function nearestSample(x, y, hint) {
  const window = 48;
  let best = hint;
  let bestD = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = ((hint + k) % SAMPLE_COUNT + SAMPLE_COUNT) % SAMPLE_COUNT;
    const dx = track.points[i][0] - x;
    const dy = track.points[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

/**
 * How sharply the road turns ahead of sample `index`: the signed angle between the tangent
 * now and the tangent `ahead` samples on, in radians. Positive bends left.
 */
export function curvatureAhead(index, ahead) {
  const a = sampleAt(index);
  const b = sampleAt(index + ahead);
  let d = b.angle - a.angle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Distance along the loop, in samples, from sample `from` to sample `to` (forward). */
export function samplesAhead(from, to) {
  return (((to - from) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
}
