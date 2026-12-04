import type { MascotId } from './preferences';

export type CrawlPoint = { x: number; y: number; side: 'top' | 'right' | 'bottom' | 'left' };
export type CrawlCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type CrawlRect = { left: number; right: number; top: number; bottom: number };

export function hasVisibleBorder(width: number, style: string, color: string) {
  return (
    width > 0 &&
    style !== 'none' &&
    style !== 'hidden' &&
    color !== 'transparent' &&
    color !== 'rgba(0, 0, 0, 0)'
  );
}

export function cornerCrawlPoints(rect: CrawlRect, corner: CrawlCorner, radius = 0): CrawlPoint[] {
  const left = corner.endsWith('left');
  const top = corner.startsWith('top');
  const sx = left ? 1 : -1;
  const sy = top ? 1 : -1;
  const x = left ? rect.left : rect.right;
  const y = top ? rect.top : rect.bottom;
  const r = Math.max(
    0,
    Math.min(radius, (rect.right - rect.left) / 3, (rect.bottom - rect.top) / 3),
  );
  const horizontalSide = top ? 'top' : 'bottom';
  const verticalSide = left ? 'left' : 'right';
  const arc = Array.from({ length: 5 }, (_, index) => {
    const angle = ((index / 4) * Math.PI) / 2;
    return {
      x: x + sx * r * (1 - Math.sin(angle)),
      y: y + sy * r * (1 - Math.cos(angle)),
      side: index < 2 ? horizontalSide : verticalSide,
    } as CrawlPoint;
  });
  return [
    { x: x + sx * Math.min(90, r + 35), y, side: horizontalSide },
    { x: x + sx * r, y, side: horizontalSide },
    ...arc,
    { x, y: y + sy * Math.min(100, r + 48), side: verticalSide },
  ];
}

const expressionPoses: MascotId[] = ['rest', 'coffee', 'hooray', 'working'];

export function expressionPose(basePose: MascotId, index: number) {
  let nextIndex = index % expressionPoses.length;
  let pose = expressionPoses[nextIndex];
  if (pose === basePose) {
    nextIndex = (nextIndex + 1) % expressionPoses.length;
    pose = expressionPoses[nextIndex];
  }
  return { pose, nextIndex: (nextIndex + 1) % expressionPoses.length };
}

export function flockSpriteSizes(alertCount: number) {
  const count = Math.min(5, Math.max(2, alertCount + 1));
  return Array.from({ length: count }, (_, index) => Math.round(44 * 1.32 ** index));
}

// The factor and cap follow the current design proposal and can change after review.
export function reminderFlockSizes(deadline: string | null, now: number) {
  const remaining = deadline ? Date.parse(deadline) - now : Number.POSITIVE_INFINITY;
  const thresholds = [300_000, 180_000, 60_000, 30_000];
  const stage = Number.isFinite(remaining)
    ? thresholds.filter((limit) => remaining <= limit).length
    : 0;
  return Array.from({ length: stage + 1 }, (_, index) => Math.round(44 * 1.32 ** index));
}

export function shouldAnimateMascot(
  enabled: boolean,
  paused: boolean,
  prefersReducedMotion: boolean,
  visible: boolean,
) {
  return enabled && !paused && !prefersReducedMotion && visible;
}
