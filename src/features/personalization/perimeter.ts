import { type CrawlPoint, cornerCrawlPoints, hasVisibleBorder } from './motion';

export type Point = { x: number; y: number; side?: CrawlPoint['side'] };
export type Route = { element: Element; rect: DOMRect; points: CrawlPoint[] };

const surfaceSelector =
  'dialog, .panel, .hero, button, select, input, textarea, [role="button"], .card';

function edgeIsVisible(element: Element, point: CrawlPoint) {
  const painted = document.elementFromPoint(point.x, point.y);
  return Boolean(painted && (painted === element || element.contains(painted)));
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
    const points = cornerCrawlPoints(rect, corner.name, Number.parseFloat(style[corner.radius]));
    const inViewport = points.every(
      (point) =>
        point.x >= 12 && point.x <= innerWidth - 12 && point.y >= 12 && point.y <= innerHeight - 12,
    );
    const finalPoint = points.at(-1);
    if (
      inViewport &&
      finalPoint &&
      [points[0], points[2], finalPoint].every((point) => edgeIsVisible(element, point))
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
    const edge: CrawlPoint[] = horizontal
      ? [
          { x: start, y: fixed, side },
          { x: end, y: fixed, side },
        ]
      : [
          { x: fixed, y: start, side },
          { x: fixed, y: end, side },
        ];
    if ([edge[0], edge[1]].every((point) => edgeIsVisible(element, point)))
      return { element, rect, points: edge };
  }
  return null;
}

export function chooseRoute(visit: number): Route | null {
  const elements = [...document.querySelectorAll(surfaceSelector)];
  if (!elements.length) return null;
  for (let offset = 0; offset < elements.length; offset += 1) {
    const element = elements[(visit + offset) % elements.length];
    const route = borderRoute(element);
    const start = route?.points[0];
    const end = route?.points.at(-1);
    if (route && start && end && Math.hypot(end.x - start.x, end.y - start.y) >= 54) return route;
  }
  return null;
}
