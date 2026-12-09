import type { Point } from './perimeter';

export type ObstacleRect = { left: number; right: number; top: number; bottom: number };

export function mascotOverlapsInteractiveArea(
  point: Point,
  size: number,
  obstacles: ObstacleRect[],
) {
  const radius = size / 2;
  return obstacles.some(
    (obstacle) =>
      point.x + radius > obstacle.left &&
      point.x - radius < obstacle.right &&
      point.y + radius > obstacle.top &&
      point.y - radius < obstacle.bottom,
  );
}
