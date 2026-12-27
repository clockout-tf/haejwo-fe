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
import { useTheme } from '@/shared/theme/ThemeProvider';
import { MascotProfile, useMascotProfile } from './MascotProfile';
import { mascotOverlapsInteractiveArea } from './mascotCollision';
import {
  clampMascotPosition,
  decelerate,
  type GestureSample,
  type GestureVector,
  shouldThrow,
  velocityBetween,
} from './mascotGesture';
import {
  expressionPose,
  flockSpriteSizes,
  reminderFlockSizes,
  shouldAnimateMascot,
} from './motion';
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

/** held: 한 번 눌러서 그 자리에 멈춘 상태(끌어서 놓거나 Enter·Home을 누르면 다시 날아간다) */
type MascotMovement = 'auto' | 'dragging' | 'throwing' | 'attached' | 'keyboard' | 'held';
type FlockTarget = { left: number; top: number; width: number; height: number };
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

const interactionObstacleSelector =
  '.app-header, .app-sidebar.is-open, .workspace-heading, .panel-head, .desk-work-mascot, .mypage-workspace .settings-content, button, a, input, select, textarea, summary, [role="button"]';

function interactionObstacles() {
  return [...document.querySelectorAll<HTMLElement>(interactionObstacleSelector)]
    .filter((element) => {
      if (element.closest('.desk-effects-walker')) return false;
      const style = getComputedStyle(element);
      return style.display !== 'none' && style.visibility !== 'hidden' && element.offsetWidth > 0;
    })
    .map((element) => element.getBoundingClientRect())
    .filter((rect) => rect.width > 0 && rect.height > 0)
    .map((rect) => ({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }));
}

const controlSelector = 'button, a, input, select, textarea, summary, [role="button"]';

/** 누를 수 있는 단추·링크·입력칸 자리(마스코트가 지나갈 때 가리지 않게 쓰는 목록) */
function controlRects() {
  return [...document.querySelectorAll<HTMLElement>(controlSelector)]
    .filter((element) => !element.closest('.desk-effects'))
    .map((element) => element.getBoundingClientRect())
    .filter((rect) => rect.width > 0 && rect.height > 0)
    .map((rect) => ({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }));
}

function initialPosition(): Point {
  const candidates = [
    { x: innerWidth - mascotSize, y: innerHeight - mascotSize },
    { x: innerWidth / 2, y: innerHeight - mascotSize },
    { x: mascotSize, y: innerHeight / 2 },
    ...[0.2, 0.5, 0.8].flatMap((y) =>
      [0.2, 0.5, 0.8].map((x) => ({ x: innerWidth * x, y: innerHeight * y })),
    ),
  ];
  const obstacles = interactionObstacles();
  return (
    candidates.find((point) => !mascotOverlapsInteractiveArea(point, mascotSize, obstacles)) ??
    candidates[0]
  );
}

const stillSize = 52;
/** 화면 오른쪽 아래 모서리에서의 거리 */
type StillSpot = { right: number; bottom: number };
const defaultStillSpot: StillSpot = { right: 12, bottom: 12 };

/** 움직이지 않는 마스코트가 링크·단추를 가리지 않는, 원래 자리에서 가장 가까운 빈 곳 */
function freeStillSpot(): StillSpot | null {
  const obstacles = interactionObstacles();
  const spots: StillSpot[] = [];
  for (let right = 12; right + stillSize <= innerWidth; right += 20)
    for (let bottom = 12; bottom + stillSize <= innerHeight; bottom += 20)
      spots.push({ right, bottom });
  return (
    spots
      .sort((a, b) => a.right + a.bottom - (b.right + b.bottom))
      .find(
        ({ right, bottom }) =>
          !mascotOverlapsInteractiveArea(
            { x: innerWidth - right - stillSize / 2, y: innerHeight - bottom - stillSize / 2 },
            stillSize,
            obstacles,
          ),
      ) ?? null
  );
}

export function DeskEffects({ userId }: { userId: string }) {
  const { preferences, update } = usePersonalizationPreferences(userId);
  const [stillTapped, setStillTapped] = useState(false);
  const [stillSpot, setStillSpot] = useState(defaultStillSpot);
  const { setTheme } = useTheme();
  useEffect(() => setTheme(preferences.theme), [preferences.theme, setTheme]);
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
  /** 멈춘(held) 상태에서 끌기 시작했는지: 그렇다면 놓은 자리에 계속 서 있는다. */
  const draggedFromHold = useRef(false);
  const [expression, setExpression] = useState<MascotId | null>(null);
  const expressionIndex = useRef(0);
  const [reduced, setReduced] = useState(false);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [flocks, setFlocks] = useState<
    Array<{ id: number; mascot: MascotId; sizes: number[]; target: FlockTarget | null }>
  >([]);
  const visit = useRef(0);
  const flockSequence = useRef(0);
  const flockTimers = useRef(new Set<number>());
  const pose = expression || preferences.mascot;
  const spawnFlock = useCallback(
    (sizes: number[], requestId?: string) => {
      if (
        !sizes.length ||
        !shouldAnimateMascot(
          preferences.companionEnabled,
          preferences.companionPaused,
          reduced || isReducedMotion(),
          !document.hidden,
        )
      )
        return;
      const id = ++flockSequence.current;
      const item = [...document.querySelectorAll<HTMLElement>('[data-request-id]')].find(
        (element) => element.dataset.requestId === requestId,
      );
      const bounds = item?.closest<HTMLElement>('.desk-card, .panel')?.getBoundingClientRect();
      const target =
        bounds &&
        bounds.top >= 0 &&
        bounds.left >= 0 &&
        bounds.bottom <= innerHeight &&
        bounds.right <= innerWidth
          ? { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height }
          : null;
      setFlocks((currentFlocks) => [
        ...currentFlocks.slice(-1),
        { id, mascot: preferences.mascot, sizes, target },
      ]);
      const timer = window.setTimeout(() => {
        flockTimers.current.delete(timer);
        setFlocks((currentFlocks) => currentFlocks.filter((flock) => flock.id !== id));
      }, 5600);
      flockTimers.current.add(timer);
    },
    [preferences.companionEnabled, preferences.companionPaused, preferences.mascot, reduced],
  );
  const {
    open: profileOpen,
    close: closeProfile,
    handlers,
    sequence,
  } = useMascotProfile(userId, preferences.companionEnabled);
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
    gesture.current.position = initialPosition();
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
      draggedFromHold.current = state.movement === 'held';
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
      // 움직이지 않는 설정(동작 줄이기·일시 정지)에서도 누르면 숨기기 단추를 보여 준다.
      if (!motionAllowed) {
        if (sequence.current.count > 0) setStillTapped(true);
        return;
      }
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
      // 한 번 누르기(끌지 않음): 그 자리에 멈추고 숨기기(X) 단추를 보여 준다.
      // 멈춘 고양이를 끌어다 놓으면 날아가지 않고 놓은 자리에 서 있는다.
      const wasHeld = draggedFromHold.current;
      draggedFromHold.current = false;
      if (wasHeld || sequence.current.count > 0) {
        if (state.pointerId !== null && event.currentTarget.hasPointerCapture(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId);
        state.velocity = { x: 0, y: 0 };
        state.attachedRoute = null;
        changeMovement('held');
        paint(event.currentTarget, point);
        return;
      }
      if (shouldThrow(state.velocity)) {
        changeMovement('throwing');
        state.lastFrameAt = performance.now();
        return;
      }
      attachOrResume(point, performance.now());
    },
    [attachOrResume, changeMovement, motionAllowed, sequence],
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
    const syncDialogLayer = () =>
      setPortalTarget(document.querySelector('dialog[open]:not(:has(.bigo-profile))'));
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
    if (!preferences.companionEnabled) return;
    const walker =
      portalTarget?.querySelector<HTMLImageElement>('.desk-effects-walker') ?? walkerRef.current;
    if (!walker) return;
    const still = reduced || preferences.companionPaused;
    // 스크롤하는 동안에는 자리를 옮기지 않고, 멈춘 뒤에도 링크·단추와 겹쳐 있으면 옮긴다.
    let scrolling = false;
    const syncPointerAccess = () => {
      if (gesture.current.movement === 'dragging') return;
      const rect = walker.getBoundingClientRect();
      const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      const settings = document
        .querySelector('.mypage-workspace .settings-content')
        ?.getBoundingClientRect();
      const overlapsSettings =
        settings &&
        rect.left < settings.right &&
        rect.right > settings.left &&
        rect.top < settings.bottom &&
        rect.bottom > settings.top;
      walker.style.opacity = overlapsSettings && !walker.matches(':focus-visible') ? '0' : '';
      // 멈춘(held) 고양이는 단추 위에 있어도 다시 잡아 옮길 수 있어야 한다.
      const blocking =
        gesture.current.movement !== 'held' &&
        mascotOverlapsInteractiveArea(
          center,
          Math.max(rect.width, rect.height),
          interactionObstacles(),
        );
      walker.style.pointerEvents = blocking ? 'none' : '';
      if (!still || !blocking || scrolling) return;
      const spot = freeStillSpot();
      if (spot) setStillSpot(spot);
    };
    const onScroll = () => {
      scrolling = true;
      syncPointerAccess();
    };
    const onTick = () => {
      if (scrolling) {
        scrolling = false;
        return;
      }
      syncPointerAccess();
    };
    const onResize = () => {
      setStillSpot(defaultStillSpot);
      syncPointerAccess();
    };
    const interval = window.setInterval(onTick, 250);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onResize);
    syncPointerAccess();
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      walker.style.removeProperty('pointer-events');
    };
  }, [portalTarget, preferences.companionEnabled, preferences.companionPaused, reduced]);

  useEffect(() => {
    const preview = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          userId: string;
          requestId?: string;
          deadline?: string | null;
          now?: number;
        }>
      ).detail;
      if (detail?.userId === userId)
        spawnFlock(
          reminderFlockSizes(detail.deadline ?? null, detail.now ?? Date.now()),
          detail.requestId,
        );
    };
    document.addEventListener('haejwo:due-reminder', preview);
    return () => document.removeEventListener('haejwo:due-reminder', preview);
  }, [userId, spawnFlock]);

  useEffect(() => {
    const preview = (event: Event) => {
      const detail = (event as CustomEvent<{ userId: string; spriteCount: number }>).detail;
      if (detail?.userId === userId) spawnFlock(flockSpriteSizes(detail.spriteCount - 1));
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
    const walker =
      portalTarget?.querySelector<HTMLImageElement>('.desk-effects-walker') ?? walkerRef.current;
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
      gesture.current.position = initialPosition();
      paint(activeWalker, gesture.current.position);
    }
    let frame = 0;
    let startAt = 0;
    let origin: Point = { x: mascotSize, y: innerHeight - mascotSize };
    let route: Route | null = null;
    let fromRect: DOMRect | null = null;
    let destination: Point = { x: innerWidth * 0.8, y: innerHeight * 0.24 };
    let cycle = 0;
    let controls: ReturnType<typeof controlRects> = [];
    let controlsAt = 0;

    // 화면이 늦게 그려지거나 바뀌어도 맞도록 단추 자리를 0.3초마다 다시 읽는다.
    function overControl(point: Point) {
      const now = performance.now();
      if (now - controlsAt > 300) {
        controls = controlRects();
        controlsAt = now;
      }
      return mascotOverlapsInteractiveArea(point, mascotSize, controls);
    }

    // passing: 스스로 날아가다 단추·링크 위를 지나는 중이면 반투명하게 하고 누름을 아래로 흘려보낸다.
    function draw(point: Point, passing = false) {
      gesture.current.position = point;
      paint(activeWalker, point);
      activeWalker.classList.toggle('is-passing', passing);
    }

    function plan(now: number) {
      controlsAt = 0;
      const obstacles = interactionObstacles();
      const safe = (point: Point) => !mascotOverlapsInteractiveArea(point, mascotSize, obstacles);
      route = chooseRoute(visit.current++, (candidate) => candidate.points.every(safe));
      fromRect = route?.element.getBoundingClientRect() || null;
      origin = currentPosition();
      if (route) destination = route.points[0];
      else {
        const candidates = [0.2, 0.5, 0.8].flatMap((y) =>
          [0.2, 0.5, 0.8].map((x) => ({ x: innerWidth * x, y: innerHeight * y })),
        );
        const available = candidates.filter(safe);
        destination = available.length ? available[cycle % available.length] : origin;
      }
      cycle += 1;
      startAt = now;
    }

    function currentPosition(): Point {
      return gesture.current.position;
    }

    function tick(now: number) {
      const state = gesture.current;
      if (now < sequence.current.until) {
        startAt = 0;
        frame = requestAnimationFrame(tick);
        return;
      }
      if (state.movement === 'dragging') {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (state.movement === 'held') {
        draw(state.position);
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
        const point = {
          x: from.x + (to.x - from.x) * segmentProgress + dx,
          y: from.y + (to.y - from.y) * segmentProgress + dy,
          side: segmentProgress < 0.5 ? from.side : to.side,
        };
        draw(point, overControl(point));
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
        const point = {
          x: origin.x + (destination.x - origin.x) * t,
          y: origin.y + (destination.y - origin.y) * t - arc,
        };
        draw(point, overControl(point));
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
        const point = {
          x: from.x + (to.x - from.x) * progress + dx,
          y: from.y + (to.y - from.y) * progress + dy,
          side: progress < 0.5 ? from.side : to.side,
        };
        draw(point, overControl(point));
      } else {
        startAt = 0;
      }
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (document.hidden) {
        startAt = 0;
        if (gesture.current.movement !== 'held') returnToFlight();
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    const replan = () => {
      startAt = 0;
      if (gesture.current.movement !== 'held') returnToFlight();
      draw(clampMascotPosition(gesture.current.position, mascotSize, innerWidth, innerHeight));
    };
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('scroll', replan, { capture: true, passive: true });
    window.addEventListener('resize', replan);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      activeWalker.classList.remove('is-passing');
      returnToFlight();
      document.removeEventListener('visibilitychange', sync);
      document.removeEventListener('scroll', replan, true);
      window.removeEventListener('resize', replan);
    };
  }, [
    attachOrResume,
    changeMovement,
    sequence,
    portalTarget,
    preferences.companionEnabled,
    preferences.companionPaused,
    reduced,
    returnToFlight,
  ]);

  if (!preferences.companionEnabled) return null;
  const still = reduced || preferences.companionPaused;
  const showClose = still ? stillTapped : movement === 'held';
  const held = gesture.current.position;
  const closeStyle: CSSProperties | undefined = !showClose
    ? undefined
    : still
      ? { right: `${stillSpot.right - 6}px`, bottom: `${stillSpot.bottom + 40}px` }
      : {
          left: `${Math.min(innerWidth - 20, held.x + mascotSize / 2 - 12)}px`,
          top: `${Math.max(2, held.y - mascotSize / 2 - 4)}px`,
        };
  // 멈춘 고양이(눌러서 멈춤 · 화면 설정의 멈춤)를 다시 돌아다니게 하는 단추. 동작 줄이기 설정이면 없다.
  const showResume = showClose && !reduced;
  const resumeStyle: CSSProperties | undefined =
    closeStyle &&
    (still
      ? { right: `${stillSpot.right + 16}px`, bottom: closeStyle.bottom }
      : {
          left: `${Math.max(2, Math.min(innerWidth - 20, held.x + mascotSize / 2 - 12) - 22)}px`,
          top: closeStyle.top,
        });
  const effects = (
    <div className="desk-effects">
      <Image
        {...handlers}
        ref={walkerRef}
        className={`desk-effects-walker${reduced || preferences.companionPaused ? ' is-still' : ''}`}
        src={mascotSrc(pose)}
        alt="화면을 날아다니는 고양이"
        title="화면을 날아다니는 고양이. 끌어서 옮길 수 있어요."
        width={58}
        height={58}
        unoptimized
        role="button"
        data-movement={movement}
        aria-label="날아다니는 마스코트. 방향키로 옮기고 Home 또는 Enter로 자동 비행을 다시 시작합니다."
        aria-disabled={false}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Home Enter Space"
        tabIndex={0}
        draggable={false}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onKeyDown={onKeyDown}
        style={
          still
            ? {
                transform: 'none',
                right: `${stillSpot.right}px`,
                bottom: `${stillSpot.bottom}px`,
              }
            : undefined
        }
      />
      {showResume && (
        <button
          type="button"
          className={`desk-effects-close desk-effects-resume${still ? ' is-still' : ''}`}
          style={resumeStyle}
          aria-label="날아다니는 마스코트 다시 움직이기"
          title="다시 움직이기"
          onClick={() => {
            setStillTapped(false);
            returnToFlight();
            if (preferences.companionPaused) update({ companionPaused: false });
          }}
        >
          <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15l13-7.5z" />
          </svg>
        </button>
      )}
      {showClose && (
        <button
          type="button"
          className={`desk-effects-close${still ? ' is-still' : ''}`}
          style={closeStyle}
          aria-label="날아다니는 마스코트 숨기기"
          title="숨기기(화면 설정에서 다시 켤 수 있어요)"
          onClick={() => {
            setStillTapped(false);
            returnToFlight();
            update({ companionEnabled: false });
          }}
        >
          <svg
            width="8"
            height="8"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      )}
      {!reduced &&
        !preferences.companionPaused &&
        flocks.map((flock) => (
          <div
            className={`desk-effects-flock${flock.target ? ' is-targeted' : ''}`}
            key={flock.id}
            aria-hidden="true"
            style={
              flock.target
                ? ({
                    '--flock-left': `${flock.target.left}px`,
                    '--flock-top': `${flock.target.top}px`,
                    '--flock-width': `${flock.target.width}px`,
                    '--flock-height': `${flock.target.height}px`,
                  } as CSSProperties)
                : undefined
            }
          >
            {flock.sizes.map((size, index) => (
              <Image
                key={`${flock.id}-${size}`}
                src={mascotSrc(flock.mascot)}
                style={
                  {
                    '--flock-size': `${size}px`,
                    '--flock-delay': `${index * 100}ms`,
                  } as CSSProperties
                }
                alt="함께 날아다니는 고양이"
                title="함께 날아다니는 고양이"
                width={size}
                height={size}
                unoptimized
              />
            ))}
          </div>
        ))}
    </div>
  );
  return (
    <>
      {portalTarget ? createPortal(effects, portalTarget) : effects}
      {profileOpen && <MascotProfile open close={closeProfile} />}
    </>
  );
}
