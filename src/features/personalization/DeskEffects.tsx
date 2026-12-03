'use client';
import Image from 'next/image';
import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { expressionPose, flockSpriteSizes, shouldAnimateMascot } from './motion';
import { usePersonalizationPreferences } from './Personalization';
import { chooseRoute, type Point, type Route } from './perimeter';
import { deskMascots, type MascotId } from './preferences';
import './personalization.css';

const flightMs = 3200;
const clingMs = 4300;
const mascotSize = 58;
const mascotSrc = (id: string) =>
  `/desk-assets/mascots/${deskMascots.find((item) => item.id === id)?.image || 'coffee.webp'}`;

function ease(value: number) {
  return value * value * (3 - 2 * value);
}

function paint(element: HTMLImageElement, point: Point) {
  const angle =
    point.side === 'left' ? 270 : point.side === 'right' ? 90 : point.side === 'bottom' ? 180 : 0;
  element.style.transform = `translate3d(${point.x - mascotSize / 2}px, ${point.y - mascotSize / 2}px, 0) rotate(${angle}deg)`;
}

function isReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function DeskEffects({ userId }: { userId: string }) {
  const { preferences } = usePersonalizationPreferences(userId);
  const walkerRef = useRef<HTMLImageElement>(null);
  const [expression, setExpression] = useState<MascotId | null>(null);
  const expressionIndex = useRef(0);
  const [reduced, setReduced] = useState(false);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [flocks, setFlocks] = useState<Array<{ id: number; mascot: MascotId; sizes: number[] }>>(
    [],
  );
  const visit = useRef(0);
  const flockSequence = useRef(0);
  const flockTimers = useRef(new Set<number>());
  const pose = expression || preferences.mascot;
  const spawnFlock = useCallback(
    (spriteCount: number) => {
      if (
        spriteCount < 2 ||
        !shouldAnimateMascot(
          preferences.companionEnabled,
          preferences.companionPaused,
          reduced || isReducedMotion(),
          !document.hidden,
        )
      )
        return;
      const id = ++flockSequence.current;
      const sizes = flockSpriteSizes(spriteCount - 1);
      setFlocks((currentFlocks) => [
        ...currentFlocks.slice(-1),
        { id, mascot: preferences.mascot, sizes },
      ]);
      const timer = window.setTimeout(() => {
        flockTimers.current.delete(timer);
        setFlocks((currentFlocks) => currentFlocks.filter((flock) => flock.id !== id));
      }, 5600);
      flockTimers.current.add(timer);
    },
    [preferences.companionEnabled, preferences.companionPaused, preferences.mascot, reduced],
  );

  useEffect(() => {
    const syncDialogLayer = () => setPortalTarget(document.querySelector('dialog[open]'));
    const observer = new MutationObserver(syncDialogLayer);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['open'],
      childList: true,
      subtree: true,
    });
    syncDialogLayer();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const preview = (event: Event) => {
      const detail = (event as CustomEvent<{ userId: string; notificationCount: number }>).detail;
      if (detail?.userId === userId) spawnFlock(flockSpriteSizes(detail.notificationCount).length);
    };
    document.addEventListener('haejwo:due-reminder', preview);
    return () => document.removeEventListener('haejwo:due-reminder', preview);
  }, [userId, spawnFlock]);

  useEffect(() => {
    const preview = (event: Event) => {
      const detail = (event as CustomEvent<{ userId: string; spriteCount: number }>).detail;
      if (detail?.userId === userId) spawnFlock(detail.spriteCount);
    };
    document.addEventListener('haejwo:reminder-flock-preview', preview);
    return () => document.removeEventListener('haejwo:reminder-flock-preview', preview);
  }, [userId, spawnFlock]);

  useEffect(
    () => () => {
      for (const timer of flockTimers.current) window.clearTimeout(timer);
      flockTimers.current.clear();
    },
    [],
  );

  useEffect(() => {
    if (!preferences.companionEnabled || preferences.companionPaused || reduced) setFlocks([]);
  }, [preferences.companionEnabled, preferences.companionPaused, reduced]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    setExpression(null);
    let interval = 0;
    let reset = 0;
    function stop() {
      window.clearInterval(interval);
      window.clearTimeout(reset);
      interval = 0;
      reset = 0;
      setExpression(null);
    }
    function showExpression() {
      if (document.hidden || isReducedMotion()) return;
      const next = expressionPose(preferences.mascot, expressionIndex.current);
      expressionIndex.current = next.nextIndex;
      setExpression(next.pose);
      window.clearTimeout(reset);
      reset = window.setTimeout(() => setExpression(null), 1900);
    }
    function start() {
      stop();
      if (
        !preferences.companionEnabled ||
        preferences.companionPaused ||
        reduced ||
        document.hidden
      )
        return;
      interval = window.setInterval(showExpression, 6500);
    }
    const visibility = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [preferences.companionEnabled, preferences.companionPaused, preferences.mascot, reduced]);

  useEffect(() => {
    const walker = walkerRef.current;
    if (
      !walker ||
      !shouldAnimateMascot(
        preferences.companionEnabled,
        preferences.companionPaused,
        reduced,
        !document.hidden,
      )
    )
      return;
    const activeWalker = walker;
    let frame = 0;
    let startAt = 0;
    let origin: Point = { x: mascotSize, y: innerHeight - mascotSize };
    let route: Route | null = null;
    let fromRect: DOMRect | null = null;
    let destination: Point = { x: innerWidth * 0.8, y: innerHeight * 0.24 };
    let cycle = 0;

    function plan(now: number) {
      route = chooseRoute(visit.current++);
      fromRect = route?.element.getBoundingClientRect() || null;
      origin = currentPosition();
      if (route) destination = route.points[0];
      else
        destination = {
          x: innerWidth * (cycle % 2 ? 0.82 : 0.18),
          y: innerHeight * (cycle % 3 ? 0.24 : 0.78),
        };
      cycle += 1;
      startAt = now;
    }

    function currentPosition(): Point {
      const transform = activeWalker.style.transform || '';
      const match = transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/);
      return match
        ? { x: Number(match[1]) + mascotSize / 2, y: Number(match[2]) + mascotSize / 2 }
        : origin;
    }

    function tick(now: number) {
      if (!startAt || (route && !route.element.isConnected)) plan(now);
      const elapsed = now - startAt;
      if (elapsed < flightMs) {
        const t = ease(elapsed / flightMs);
        const arc = Math.sin((elapsed / flightMs) * Math.PI) * Math.min(innerHeight * 0.12, 70);
        paint(activeWalker, {
          x: origin.x + (destination.x - origin.x) * t,
          y: origin.y + (destination.y - origin.y) * t - arc,
        });
      } else if (route && elapsed < flightMs + clingMs) {
        const currentRect = route.element.getBoundingClientRect();
        const dx = currentRect.left - (fromRect?.left || 0);
        const dy = currentRect.top - (fromRect?.top || 0);
        const t = ease((elapsed - flightMs) / clingMs);
        const segmentPosition = t * (route.points.length - 1);
        const segment = Math.min(route.points.length - 2, Math.floor(segmentPosition));
        const progress = ease(segmentPosition - segment);
        const from = route.points[segment];
        const to = route.points[segment + 1];
        paint(activeWalker, {
          x: from.x + (to.x - from.x) * progress + dx,
          y: from.y + (to.y - from.y) * progress + dy,
          side: progress < 0.5 ? from.side : to.side,
        });
      } else {
        startAt = 0;
      }
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      frame = requestAnimationFrame(tick);
    }
    const replan = () => {
      startAt = 0;
    };
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('scroll', replan, { capture: true, passive: true });
    window.addEventListener('resize', replan);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', sync);
      document.removeEventListener('scroll', replan, true);
      window.removeEventListener('resize', replan);
    };
  }, [preferences.companionEnabled, preferences.companionPaused, reduced]);

  if (!preferences.companionEnabled) return null;
  const effects = (
    <div className="desk-effects" aria-hidden="true">
      <Image
        ref={walkerRef}
        className={`desk-effects-walker${reduced || preferences.companionPaused ? ' is-still' : ''}`}
        src={mascotSrc(pose)}
        alt=""
        width={58}
        height={58}
        unoptimized
        style={reduced || preferences.companionPaused ? { transform: 'none' } : undefined}
      />
      {!reduced &&
        !preferences.companionPaused &&
        flocks.map((flock) => (
          <div className="desk-effects-flock" key={flock.id}>
            {flock.sizes.map((size) => (
              <Image
                key={`${flock.id}-${size}`}
                src={mascotSrc(flock.mascot)}
                style={
                  {
                    '--flock-size': `${size}px`,
                    '--flock-delay': `${((size - 44) / 9) * 100}ms`,
                  } as CSSProperties
                }
                alt=""
                width={size}
                height={size}
                unoptimized
              />
            ))}
          </div>
        ))}
    </div>
  );
  return portalTarget ? createPortal(effects, portalTarget) : effects;
}
