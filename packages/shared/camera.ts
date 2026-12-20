import type { Frame } from "./Showcase";
import { bodyWidth, totalHeight } from "./imac";

// Sample a damped spring at its extrema. The shared easing joins each
// pair with zero velocity, so neither renderer needs a per-frame JS loop.
export function spring(
  time: number,
  from: number,
  to: number,
  halfPeriod = 0.26,
): Frame[] {
  return [1, -0.13, 0.13 ** 2, 0].map((amplitude, i) => [
    time + i * halfPeriod,
    0,
    1,
    to + (from - to) * amplitude,
  ]);
}

export function desktopCamera(
  width: number,
  height: number,
  stacked: boolean,
): Frame[] {
  // Reserve the projected bezel and foot shadow at maximum magnification.
  const fit = Math.min(
    (width * (stacked ? 0.91 : 0.89)) / bodyWidth,
    (height * (stacked ? 0.9 : 0.88)) / totalHeight,
  );
  const travel = fit * (stacked ? 11 : 23);
  const shot = (
    time: number,
    zoom: number,
    yaw: number,
    pan: number,
    lift: number,
  ): Frame => [
    time,
    height / 2 + lift * fit,
    1,
    fit * zoom,
    width / 2 + pan * travel,
    0,
    yaw,
  ];
  return [
    shot(0, 0.93, 11, -0.35, 0),
    shot(2.4, 0.97, 6, -0.1, 2),
    shot(5.55, 1, 1, 0.6, 6),
    shot(10, 0.986, -5, 0.2, 5),
    shot(14.4, 1, -9, -0.6, 7),
    shot(17.45, 0.98, -6, -0.4, 3),
    shot(21.5, 0.95, 3, 0.25, -2),
    shot(24, 0.93, 11, -0.35, 0),
  ];
}

// Orbit the phone, settling nearly face-on for answer selection and review.
export function assessmentCamera(width: number, height: number): Frame[] {
  const fit = Math.min((width * 0.8) / 392, (height * 0.89) / 780);
  const shot = (
    time: number,
    zoom: number,
    roll: number,
    yaw: number,
    x: number,
    y: number,
  ): Frame => [
    time,
    height * (0.5 + y),
    1,
    fit * zoom,
    width * (0.5 + x),
    roll,
    yaw,
  ];
  return [
    shot(0, 0.9, -7, -24, -0.055, -0.01),
    shot(5.8, 1, -1, -4, 0, 0),
    shot(8.5, 0.99, 1, 4, 0.01, -0.008),
    shot(12.6, 0.92, 5, 19, 0.055, -0.026),
    shot(17.5, 0.98, 1, 7, 0.02, 0.006),
    shot(20.4, 0.96, -2, -8, -0.01, 0),
    shot(24, 0.9, -7, -24, -0.055, -0.01),
  ];
}
