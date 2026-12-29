export function dismissSwipe(distance: number, velocity: number) {
  return distance > 80 || (distance > 24 && velocity > 0.8);
}

// Both measurements use window coordinates so the same calculation works
// for a short sheet, a keyboard resize and a rotated device.
export function fieldOffset(
  offset: number,
  top: number,
  height: number,
  y: number,
  size: number,
) {
  const margin = 12;
  const above = y - top - margin;
  const below = y + size - (top + height) + margin;
  if (size > height - 2 * margin && above <= 0 && below >= 0) return offset;
  if (above < 0 || size > height - 2 * margin)
    return Math.max(0, offset + above);
  return offset + Math.max(0, below);
}
