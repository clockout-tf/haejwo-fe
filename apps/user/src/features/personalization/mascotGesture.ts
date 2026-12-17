import type { Point } from './perimeter';

export type GestureVector = { x: number; y: number };
export type GestureSample = Point & { at: number };

export function clampMascotPosition(
  point: Point,
  size: number,
  width: number,
  height: number,
): Point {
  const halfSize = size / 2;
  return {
    x: Math.max(halfSize, Math.min(width - halfSize, point.x)),
    y: Math.max(halfSize, Math.min(height - halfSize, point.y)),
  };
}

export function velocityBetween(previous: GestureSample, current: GestureSample): GestureVector {
  const elapsed = Math.max(1, current.at - previous.at);
  return {
    x: ((current.x - previous.x) / elapsed) * 1000,
    y: ((current.y - previous.y) / elapsed) * 1000,
  };
}

export function shouldThrow(velocity: GestureVector) {
  return Math.hypot(velocity.x, velocity.y) >= 620;
}

export function decelerate(velocity: GestureVector, elapsedMs: number): GestureVector {
  const remainingSpeed = 0.0015 ** (elapsedMs / 1000);
  return { x: velocity.x * remainingSpeed, y: velocity.y * remainingSpeed };
}
