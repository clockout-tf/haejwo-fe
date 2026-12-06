import { type CrawlPoint, cornerCrawlPoints, hasVisibleBorder } from './motion';

export type Point = { x: number; y: number; side?: CrawlPoint['side'] };
export type Route = { element: Element; rect: DOMRect; points: CrawlPoint[]; isViewport?: boolean };
export const mascotEdgeClearance = 31;

const surfaceSelector =
  'dialog, .panel, .hero, .workdesk-hero, button, select, input, textarea, [role="button"], .card';

function edgeIsVisible(element: Element, point: CrawlPoint) {
  const painted = document.elementFromPoint(point.x, point.y);
  return Boolean(painted && (painted === element || element.contains(painted)));
}

export function offsetOutsideBorder(
  point: CrawlPoint,
  clearance = mascotEdgeClearance,
): CrawlPoint {
  switch (point.side) {
    case 'top':
      return { ...point, y: point.y - clearance };
    case 'right':
      return { ...point, x: point.x + clearance };
    case 'bottom':
      return { ...point, y: point.y + clearance };
    case 'left':
      return { ...point, x: point.x - clearance };
  }
}

function mascotFitsViewport(points: CrawlPoint[]) {
  const edge = mascotEdgeClearance;
  return points.every(
    (point) =>
      point.x >= edge &&
      point.x <= innerWidth - edge &&
      point.y >= edge &&
      point.y <= innerHeight - edge,
  );
}

function borderRoute(element: Element): Route | null {
  const rect = element.getBoundingClientRect();
  if (
    rect.width < 90 ||
    rect.height < 45 ||
    rect.right < 18 ||
    rect.bottom < 18 ||
    rect.left > innerWidth - 18 ||
    rect.top > innerHeight - 18
  )
    return null;
  const style = getComputedStyle(element);
  const hasBorder = (side: 'top' | 'right' | 'bottom' | 'left') => {
    const prefix = `border${side[0].toUpperCase()}${side.slice(1)}`;
    return hasVisibleBorder(
      Number.parseFloat(style[`${prefix}Width` as keyof CSSStyleDeclaration] as string),
      style[`${prefix}Style` as keyof CSSStyleDeclaration] as string,
      style[`${prefix}Color` as keyof CSSStyleDeclaration] as string,
    );
  };
  const corners = [
    { name: 'top-left', horizontal: 'top', vertical: 'left', radius: 'borderTopLeftRadius' },
    {
      name: 'bottom-right',
      horizontal: 'bottom',
      vertical: 'right',
      radius: 'borderBottomRightRadius',
    },
    { name: 'top-right', horizontal: 'top', vertical: 'right', radius: 'borderTopRightRadius' },
    {
      name: 'bottom-left',
      horizontal: 'bottom',
      vertical: 'left',
      radius: 'borderBottomLeftRadius',
    },
  ] as const;
  for (const corner of corners) {
    if (!hasBorder(corner.horizontal) || !hasBorder(corner.vertical)) continue;
    const borderPoints = cornerCrawlPoints(
      rect,
      corner.name,
      Number.parseFloat(style[corner.radius]),
    );
    const points = borderPoints.map((point) => offsetOutsideBorder(point));
    const finalPoint = borderPoints.at(-1);
    if (
      mascotFitsViewport(points) &&
      finalPoint &&
      [borderPoints[0], borderPoints[2], finalPoint].every((point) => edgeIsVisible(element, point))
    )
      return { element, rect, points };
  }
  for (const side of ['bottom', 'right', 'top', 'left'] as const) {
    if (!hasBorder(side)) continue;
    const horizontal = side === 'top' || side === 'bottom';
    const fixed = rect[side];
    if (fixed < 12 || fixed > (horizontal ? innerHeight : innerWidth) - 12) continue;
    const start = Math.max(18, (horizontal ? rect.left : rect.top) + 18);
    const end = Math.min(
      horizontal ? innerWidth - 18 : innerHeight - 18,
      (horizontal ? rect.right : rect.bottom) - 18,
      start + 170,
    );
    if (end - start < 42) continue;
    const borderPoints: CrawlPoint[] = horizontal
      ? [
          { x: start, y: fixed, side },
          { x: end, y: fixed, side },
        ]
      : [
          { x: fixed, y: start, side },
          { x: fixed, y: end, side },
        ];
    const points = borderPoints.map((point) => offsetOutsideBorder(point));
    if (mascotFitsViewport(points) && borderPoints.every((point) => edgeIsVisible(element, point)))
      return { element, rect, points };
  }
  return null;
}

export function chooseRoute(
  visit: number,
  isUsable: (route: Route) => boolean = () => true,
): Route | null {
  const elements = [...document.querySelectorAll(surfaceSelector)];
  if (!elements.length) return null;
  for (let offset = 0; offset < elements.length; offset += 1) {
    const element = elements[(visit + offset) % elements.length];
    const route = borderRoute(element);
    const start = route?.points[0];
    const end = route?.points.at(-1);
    if (
      route &&
      start &&
      end &&
      Math.hypot(end.x - start.x, end.y - start.y) >= 54 &&
      isUsable(route)
    )
      return route;
  }
  return null;
}

function projectOntoSegment(point: Point, start: CrawlPoint, end: CrawlPoint) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const progress = lengthSquared
    ? Math.max(
        0,
        Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared),
      )
    : 0;
  const projected = { x: start.x + dx * progress, y: start.y + dy * progress };
  return { projected, distance: Math.hypot(point.x - projected.x, point.y - projected.y) };
}

function nearestPointOnRoute(point: Point, route: Route) {
  let nearest: { index: number; point: Point; distance: number } | null = null;
  for (let index = 0; index < route.points.length - 1; index += 1) {
    const segment = projectOntoSegment(point, route.points[index], route.points[index + 1]);
    if (!nearest || segment.distance < nearest.distance)
      nearest = { index, point: segment.projected, distance: segment.distance };
  }
  return nearest;
}

function viewportRoutes(): Route[] {
  const inset = 30;
  const right = innerWidth - inset;
  const bottom = innerHeight - inset;
  const element = document.documentElement;
  const rect = new DOMRect(0, 0, innerWidth, innerHeight);
  return [
    [
      { x: inset, y: inset, side: 'top' },
      { x: right, y: inset, side: 'top' },
    ],
    [
      { x: right, y: inset, side: 'right' },
      { x: right, y: bottom, side: 'right' },
    ],
    [
      { x: right, y: bottom, side: 'bottom' },
      { x: inset, y: bottom, side: 'bottom' },
    ],
    [
      { x: inset, y: bottom, side: 'left' },
      { x: inset, y: inset, side: 'left' },
    ],
  ].map((points) => ({ element, rect, points: points as CrawlPoint[], isViewport: true }));
}

export function nearestRoute(point: Point, maxDistance = 96): Route | null {
  const routes = [...document.querySelectorAll(surfaceSelector)]
    .map((element) => borderRoute(element))
    .filter((route): route is Route => Boolean(route));
  routes.push(...viewportRoutes());

  let nearestRoute: Route | null = null;
  let nearestPoint: { index: number; point: Point; distance: number } | null = null;
  for (const route of routes) {
    const candidate = nearestPointOnRoute(point, route);
    if (candidate && (!nearestPoint || candidate.distance < nearestPoint.distance)) {
      nearestRoute = route;
      nearestPoint = candidate;
    }
  }
  if (!nearestRoute || !nearestPoint || nearestPoint.distance > maxDistance) return null;

  return {
    ...nearestRoute,
    points: [
      { ...nearestPoint.point, side: nearestRoute.points[nearestPoint.index].side },
      ...nearestRoute.points.slice(nearestPoint.index + 1),
    ],
  };
}
