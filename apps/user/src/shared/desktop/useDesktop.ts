'use client';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

/**
 * 바탕화면 테마(시안 10 · Win98)의 창 배치. 왼쪽 메뉴는 늘 그 자리에 있고 옮기거나 지우지 않는다.
 * 서버에 저장할 API가 없어 테마 설정처럼 이 브라우저(localStorage)에만 사용자별로 남긴다.
 * 넓은 화면(1100px 이상)에서만 창 옮기기·크기 조절을 쓰고, 좁은 화면은 보통 메뉴로 돌아간다.
 */
/** menu: win98v의 왼쪽 트리 메뉴 창(옮기기만 한다) */
/** theme·guide: 남보라 바탕화면의 '화면 테마'·'가이드 보기' 아이콘(옮긴 자리만 쓴다) */
export type DesktopWindowId = 'main' | 'help' | 'menu' | 'theme' | 'guide';
export type DesktopRect = { x: number; y: number; w: number; h: number };
export type DesktopWindowMode = 'normal' | 'min' | 'max' | 'closed';
export type DesktopWindow = { rect: DesktopRect | null; mode: DesktopWindowMode };
/** 왼쪽 메뉴: full(트리 전체) · mini(아이콘만 남은 간단한 메뉴, win98v) */
export type DesktopSide = 'full' | 'mini';
export type DesktopLayout = {
  windows: Record<DesktopWindowId, DesktopWindow>;
  side: DesktopSide;
};

const emptyLayout: DesktopLayout = {
  windows: {
    main: { rect: null, mode: 'normal' },
    help: { rect: null, mode: 'normal' },
    menu: { rect: null, mode: 'normal' },
    theme: { rect: null, mode: 'normal' },
    guide: { rect: null, mode: 'normal' },
  },
  side: 'full',
};
const WIDE_QUERY = '(min-width: 1100px)';
/** 창이 이보다 작아지면 내용이 깨지므로 크기 조절의 최솟값으로 쓴다 */
export const MIN_WINDOW = {
  main: { w: 560, h: 360 },
  help: { w: 150, h: 170 },
  menu: { w: 60, h: 120 },
  theme: { w: 40, h: 40 },
  guide: { w: 40, h: 40 },
} as const;
const storageKey = (userId: string) => `haejwo.desktop:${userId}`;

function isRect(value: unknown): value is DesktopRect {
  if (!value || typeof value !== 'object') return false;
  const rect = value as Record<string, unknown>;
  return ['x', 'y', 'w', 'h'].every((key) => Number.isFinite(rect[key]));
}

function readWindow(value: unknown): DesktopWindow {
  const saved = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const mode = saved.mode;
  return {
    rect: isRect(saved.rect) ? saved.rect : null,
    mode: mode === 'min' || mode === 'max' || mode === 'closed' ? mode : 'normal',
  };
}

export function readDesktopLayout(userId: string): DesktopLayout {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(userId)) || 'null') as {
      windows?: Record<string, unknown>;
      side?: unknown;
    } | null;
    if (!saved || typeof saved !== 'object') return emptyLayout;
    return {
      windows: {
        main: readWindow(saved.windows?.main),
        help: readWindow(saved.windows?.help),
        menu: readWindow(saved.windows?.menu),
        theme: readWindow(saved.windows?.theme),
        guide: readWindow(saved.windows?.guide),
      },
      side: saved.side === 'mini' ? 'mini' : 'full',
    };
  } catch {
    return emptyLayout;
  }
}

function subscribeWide(notify: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

export function useDesktop(userId: string, themeOn: boolean) {
  const wide = useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
  const enabled = themeOn && wide;
  const [layout, setLayout] = useState<DesktopLayout>(emptyLayout);
  useEffect(() => {
    if (userId) setLayout(readDesktopLayout(userId));
  }, [userId]);
  const save = useCallback(
    (update: (current: DesktopLayout) => DesktopLayout) => {
      setLayout((current) => {
        const next = update(current);
        try {
          localStorage.setItem(storageKey(userId), JSON.stringify(next));
        } catch {
          // 저장이 막힌 브라우저에서도 이번 화면에서는 그대로 쓴다.
        }
        return next;
      });
    },
    [userId],
  );
  const setWindow = useCallback(
    (id: DesktopWindowId, patch: Partial<DesktopWindow>) =>
      save((current) => ({
        ...current,
        windows: { ...current.windows, [id]: { ...current.windows[id], ...patch } },
      })),
    [save],
  );
  const setSide = useCallback(
    (side: DesktopSide) => save((current) => ({ ...current, side })),
    [save],
  );
  const reset = useCallback(() => save(() => emptyLayout), [save]);
  const changed =
    layout.side !== 'full' ||
    (Object.keys(layout.windows) as DesktopWindowId[]).some(
      (id) => layout.windows[id].rect !== null || layout.windows[id].mode !== 'normal',
    );
  return { enabled, layout, setWindow, setSide, reset, changed };
}

/**
 * 누른 채 4px 넘게 움직이면 끌기로 본다. 끄는 동안에는 onMove로 화면만 바꾸고,
 * 손을 떼면 onEnd(moved)로 한 번만 저장한다. 4px 안이면 보통 누르기(링크 열기)로 둔다.
 */
export function beginPointerDrag(
  start: { clientX: number; clientY: number; button: number },
  onMove: (dx: number, dy: number) => void,
  onEnd: (moved: boolean, dx: number, dy: number) => void,
) {
  if (start.button !== 0) return;
  let moved = false;
  let last = { dx: 0, dy: 0 };
  const move = (event: PointerEvent) => {
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    last = { dx, dy };
    event.preventDefault();
    onMove(dx, dy);
  };
  const end = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    document.documentElement.removeAttribute('data-desktop-dragging');
    onEnd(moved, last.dx, last.dy);
  };
  document.documentElement.setAttribute('data-desktop-dragging', '');
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
}

/** 바탕화면 안쪽(위 메뉴줄 32px · 아래 작업표시줄 40px 제외)에 머물게 자른다 */
export function clampToDesktop(x: number, y: number, w: number, h: number) {
  const maxX = Math.max(0, window.innerWidth - Math.min(w, 120));
  const maxY = Math.max(32, window.innerHeight - 40 - Math.min(h, 30));
  return {
    x: Math.min(Math.max(x, Math.min(0, -w + 120)), maxX),
    y: Math.min(Math.max(y, 32), maxY),
  };
}
