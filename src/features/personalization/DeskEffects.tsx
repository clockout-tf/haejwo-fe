'use client';
import Image from 'next/image';
import {
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  clampMascotPosition,
  decelerate,
  type GestureSample,
  type GestureVector,
  shouldThrow,
  velocityBetween,
} from './mascotGesture';
import { expressionPose, flockSpriteSizes, shouldAnimateMascot } from './motion';
import { usePersonalizationPreferences } from './Personalization';
import { chooseRoute, nearestRoute, type Point, type Route } from './perimeter';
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

type MascotMovement = 'auto' | 'dragging' | 'throwing' | 'attached' | 'keyboard';
type MascotGesture = {
  movement: MascotMovement;
  pointerId: number | null;
  position: Point;
  sample: GestureSample | null;
  velocity: GestureVector;
  lastFrameAt: number;
  attachedRoute: Route | null;
  attachedAt: number;
};

export function DeskEffects({ userId }: { userId: string }) {
  const { preferences } = usePersonalizationPreferences(userId);
  const walkerRef = useRef<HTMLImageElement>(null);
  const accountId = useRef(userId);
  const gesture = useRef<MascotGesture>({
    movement: 'auto',
    pointerId: null,
    position: { x: mascotSize, y: 0 },
    sample: null,
    velocity: { x: 0, y: 0 },
    lastFrameAt: 0,
    attachedRoute: null,
    attachedAt: 0,
  });
  const [movement, setMovement] = useState<MascotMovement>('auto');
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
  const motionAllowed = shouldAnimateMascot(
    preferences.companionEnabled,
    preferences.companionPaused,
    reduced,
    typeof document === 'undefined' || !document.hidden,
  );
  const changeMovement = useCallback((next: MascotMovement) => {
    gesture.current.movement = next;
    setMovement(next);
  }, []);

  const returnToFlight = useCallback(() => {
    const state = gesture.current;
    const walker = walkerRef.current;
    if (state.pointerId !== null && walker?.hasPointerCapture(state.pointerId))
      walker.releasePointerCapture(state.pointerId);
    changeMovement('auto');
    state.pointerId = null;
    state.sample = null;
    state.velocity = { x: 0, y: 0 };
    state.attachedRoute = null;
    state.lastFrameAt = 0;
  }, [changeMovement]);

  useEffect(() => {
    if (accountId.current === userId) return;
    accountId.current = userId;
    returnToFlight();
    gesture.current.position = { x: mascotSize, y: innerHeight - mascotSize };
    const walker = walkerRef.current;
    if (walker) paint(walker, gesture.current.position);
  }, [returnToFlight, userId]);

  const attachOrResume = useCallback(
    (point: Point, now: number) => {
      const state = gesture.current;
      const nextRoute = nearestRoute(point);
      state.position = clampMascotPosition(point, mascotSize, innerWidth, innerHeight);
      state.pointerId = null;
      state.sample = null;
      state.velocity = { x: 0, y: 0 };
      state.lastFrameAt = now;
      if (nextRoute) {
        state.position = nextRoute.points[0];
        changeMovement('attached');
        state.attachedRoute = nextRoute;
        state.attachedAt = now;
      } else {
        changeMovement('auto');
        state.attachedRoute = null;
      }
      const walker = walkerRef.current;
      if (walker) paint(walker, state.position);
    },
    [changeMovement],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLImageElement>) => {
      if (!motionAllowed || event.button !== 0) return;
      event.preventDefault();
      const walker = event.currentTarget;
      walker.setPointerCapture(event.pointerId);
      const point = { x: event.clientX, y: event.clientY };
      const state = gesture.current;
      changeMovement('dragging');
      state.pointerId = event.pointerId;
      state.position = point;
      state.sample = { ...point, at: performance.now() };
      state.velocity = { x: 0, y: 0 };
      state.attachedRoute = null;
      paint(walker, point);
    },
    [changeMovement, motionAllowed],
  );

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLImageElement>) => {
    const state = gesture.current;
    if (state.movement !== 'dragging' || state.pointerId !== event.pointerId) return;
    event.preventDefault();
    const point = clampMascotPosition(
      { x: event.clientX, y: event.clientY },
      mascotSize,
      innerWidth,
      innerHeight,
    );
    const sample = { ...point, at: performance.now() };
    if (state.sample) state.velocity = velocityBetween(state.sample, sample);
    state.sample = sample;
    state.position = point;
    paint(event.currentTarget, point);
  }, []);

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLImageElement>) => {
      const state = gesture.current;
      if (state.movement !== 'dragging' || state.pointerId !== event.pointerId) return;
      const point = clampMascotPosition(
        { x: event.clientX, y: event.clientY },
        mascotSize,
        innerWidth,
        innerHeight,
      );
      state.position = point;
      state.pointerId = null;
      state.sample = null;
      if (shouldThrow(state.velocity)) {
        changeMovement('throwing');
        state.lastFrameAt = performance.now();
        return;
      }
      attachOrResume(point, performance.now());
    },
    [attachOrResume, changeMovement],
  );

  const onPointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLImageElement>) => {
      const state = gesture.current;
      if (state.pointerId !== event.pointerId) return;
      returnToFlight();
    },
    [returnToFlight],
  );

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLImageElement>) => {
      if (!motionAllowed) return;
      if (event.key === 'Home' || event.key === 'Enter') {
        event.preventDefault();
        returnToFlight();
        return;
      }
      const directions: Record<string, Point> = {
        ArrowUp: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 },
      };
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      const step = event.shiftKey ? 64 : 28;
      const state = gesture.current;
      const point = clampMascotPosition(
        { x: state.position.x + direction.x * step, y: state.position.y + direction.y * step },
        mascotSize,
        innerWidth,
        innerHeight,
      );
      if (nearestRoute(point)) {
        attachOrResume(point, performance.now());
      } else {
        state.position = point;
        state.attachedRoute = null;
        changeMovement('keyboard');
        paint(event.currentTarget, point);
      }
    },
    [attachOrResume, changeMovement, motionAllowed, returnToFlight],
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
    if (gesture.current.movement === 'auto') {
      gesture.current.position = { x: mascotSize, y: innerHeight - mascotSize };
      paint(activeWalker, gesture.current.position);
    }
    let frame = 0;
    let startAt = 0;
    let origin: Point = { x: mascotSize, y: innerHeight - mascotSize };
    let route: Route | null = null;
    let fromRect: DOMRect | null = null;
    let destination: Point = { x: innerWidth * 0.8, y: innerHeight * 0.24 };
    let cycle = 0;

    function draw(point: Point) {
      gesture.current.position = point;
      paint(activeWalker, point);
    }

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
      return gesture.current.position;
    }

    function tick(now: number) {
      const state = gesture.current;
      if (state.movement === 'dragging') {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (state.movement === 'keyboard') {
        draw(state.position);
        frame = requestAnimationFrame(tick);
        return;
      }
      if (state.movement === 'throwing') {
        const elapsed = Math.min(40, Math.max(0, now - state.lastFrameAt));
        state.position = clampMascotPosition(
          {
            x: state.position.x + state.velocity.x * (elapsed / 1000),
            y: state.position.y + state.velocity.y * (elapsed / 1000),
          },
          mascotSize,
          innerWidth,
          innerHeight,
        );
        state.velocity = decelerate(state.velocity, elapsed);
        state.lastFrameAt = now;
        draw(state.position);
        if (Math.hypot(state.velocity.x, state.velocity.y) < 72)
          attachOrResume(state.position, now);
        frame = requestAnimationFrame(tick);
        return;
      }
      if (state.movement === 'attached' && state.attachedRoute) {
        const attachedRoute = state.attachedRoute;
        const attachedRect = attachedRoute.isViewport
          ? attachedRoute.rect
          : attachedRoute.element.getBoundingClientRect();
        const dx = attachedRoute.isViewport ? 0 : attachedRect.left - attachedRoute.rect.left;
        const dy = attachedRoute.isViewport ? 0 : attachedRect.top - attachedRoute.rect.top;
        const progress = ease(Math.min(1, (now - state.attachedAt) / clingMs));
        const segmentPosition = progress * (attachedRoute.points.length - 1);
        const segment = Math.min(attachedRoute.points.length - 2, Math.floor(segmentPosition));
        const segmentProgress = ease(segmentPosition - segment);
        const from = attachedRoute.points[segment];
        const to = attachedRoute.points[segment + 1];
        draw({
          x: from.x + (to.x - from.x) * segmentProgress + dx,
          y: from.y + (to.y - from.y) * segmentProgress + dy,
          side: segmentProgress < 0.5 ? from.side : to.side,
        });
        if (progress >= 1) {
          changeMovement('auto');
          state.attachedRoute = null;
          startAt = 0;
        }
        frame = requestAnimationFrame(tick);
        return;
      }
      if (!startAt || (route && !route.isViewport && !route.element.isConnected)) plan(now);
      const elapsed = now - startAt;
      if (elapsed < flightMs) {
        const t = ease(elapsed / flightMs);
        const arc = Math.sin((elapsed / flightMs) * Math.PI) * Math.min(innerHeight * 0.12, 70);
        draw({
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
        draw({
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
      if (document.hidden) {
        startAt = 0;
        returnToFlight();
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    const replan = () => {
      startAt = 0;
      returnToFlight();
      draw(clampMascotPosition(gesture.current.position, mascotSize, innerWidth, innerHeight));
    };
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('scroll', replan, { capture: true, passive: true });
    window.addEventListener('resize', replan);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      returnToFlight();
      document.removeEventListener('visibilitychange', sync);
      document.removeEventListener('scroll', replan, true);
      window.removeEventListener('resize', replan);
    };
  }, [
    attachOrResume,
    changeMovement,
    preferences.companionEnabled,
    preferences.companionPaused,
    reduced,
    returnToFlight,
  ]);

  if (!preferences.companionEnabled) return null;
  const effects = (
    <div className="desk-effects">
      <Image
        ref={walkerRef}
        className={`desk-effects-walker${reduced || preferences.companionPaused ? ' is-still' : ''}`}
        src={mascotSrc(pose)}
        alt=""
        width={58}
        height={58}
        unoptimized
        role="button"
        data-movement={movement}
        aria-label="날아다니는 마스코트. 방향키로 옮기고 Home 또는 Enter로 자동 비행을 다시 시작합니다."
        aria-disabled={!motionAllowed}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home Enter"
        tabIndex={motionAllowed ? 0 : -1}
        draggable={false}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onKeyDown={onKeyDown}
        style={reduced || preferences.companionPaused ? { transform: 'none' } : undefined}
      />
      {!reduced &&
        !preferences.companionPaused &&
        flocks.map((flock) => (
          <div className="desk-effects-flock" key={flock.id} aria-hidden="true">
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
