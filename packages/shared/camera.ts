import type { Frame } from "./Showcase";
import { bodyWidth, totalHeight } from "./imac";

export const showcaseEnd = { desktop: 21.5, phone: 20.8 } as const;

// Sample a damped spring at its extrema. The shared easing joins each
// pair with zero velocity, so neither renderer needs a per-frame JS loop.
export function spring(
  time: number,
  from: number,
  to: number,
  halfPeriod = 0.26,
): Frame[] {
  return [1, -0.055, 0.055 ** 2, 0].map((amplitude, i) => [
    time + i * halfPeriod,
    0,
    1,
    to + (from - to) * amplitude,
  ]);
}

// Sample one continuous arc. Linear playback between samples avoids easing
// to a stop at each camera keyframe. The unused loop tail is kept for previews.
function orbit(end: number, pose: (t: number) => Frame) {
  const frames = Array.from({ length: 33 }, (_, i) => {
    const t = i / 32;
    const frame = pose((1 - Math.cos(Math.PI * t)) / 2);
    frame[0] = end * t;
    return frame;
  });
  return [...frames, [24, ...frames[0].slice(1)] as Frame];
}

export function desktopCamera(
  width: number,
  height: number,
  stacked: boolean,
): Frame[] {
  const fit = Math.max(
    0,
    Math.min(
      (width * (stacked ? 0.92 : 0.89)) / bodyWidth,
      (height * 0.88) / totalHeight,
    ),
  );
  return orbit(showcaseEnd.desktop, (t) => {
    const angle = 7 - 10 * t;
    const scale = fit * (0.961 + 0.039 * Math.sin(Math.PI * t * 0.7));
    // Keep the foot planted while the camera approaches the screen.
    return [
      0,
      (height + (fit - scale) * totalHeight) / 2,
      1,
      scale,
      width / 2 - fit * bodyWidth * 0.075 * Math.sin((angle * Math.PI) / 180),
      0,
      angle,
    ];
  });
}

export function assessmentCamera(width: number, height: number): Frame[] {
  const fit = Math.min((width * 0.84) / 392, (height * 0.9) / 780);
  return orbit(showcaseEnd.phone, (t) => {
    const arc = Math.sin(Math.PI * t);
    const yaw = -12 + 15 * t + 3 * arc;
    return [
      0,
      height / 2 - 6 * fit * arc,
      1,
      fit * (0.967 + 0.033 * arc),
      width / 2 + fit * yaw * 0.8,
      yaw * 0.16,
      yaw,
    ];
  });
}
