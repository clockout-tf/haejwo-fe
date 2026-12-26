'use client';
/**
 * 바탕화면 테마(회원 메인 · 시안 10 · Win98) 전용 조각.
 * - 왼쪽 메뉴는 늘 그 자리에 두고(옮기기·지우기 없음), 메뉴를 누를 때마다 본문 창이 뜬다.
 * - 창(본문 창 · 도움말 창): 제목 줄을 끌어 옮기고, 왼쪽 아래·오른쪽 아래 모서리로 크기를 바꾸고,
 *   _ □ × 단추로 접기·크게·닫기를 한다. 접거나 닫은 창은 아래 작업표시줄 단추로 다시 연다.
 * - 옮기거나 크기를 바꾼 창은 작업표시줄의 '원래대로'로 한 번에 되돌린다.
 * 배치는 백엔드에 저장할 곳이 없어 이 브라우저에만 남는다(useDesktop).
 */
import {
  type CSSProperties,
  type Dispatch,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  type SetStateAction,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  beginPointerDrag,
  clampToDesktop,
  type DesktopWindowId,
  MIN_WINDOW,
  type useDesktop,
} from '@/shared/desktop/useDesktop';
import { GuideBuddyArt, PawIcon } from '@/shared/ui/GuideBuddy';

type Desktop = ReturnType<typeof useDesktop>;
const INTERACTIVE = 'a, button, input, select, textarea, label, summary, [role="button"]';

/** 창 하나를 옮기기·크기 조절·접기·크게·닫기 할 수 있게 하는 손잡이 묶음 */
export function useDesktopWindow(
  desktop: Desktop,
  id: DesktopWindowId,
  ref: RefObject<HTMLElement | null>,
  handle: string,
  /** false면 제목줄을 두 번 눌러도 크게 하지 않는다(트리 메뉴 창) */
  canMax = true,
) {
  const { rect, mode } = desktop.layout.windows[id];
  const style: CSSProperties | undefined =
    desktop.enabled && rect && mode !== 'max'
      ? { left: rect.x, top: rect.y, width: rect.w, height: rect.h }
      : undefined;
  /** 창 아래 끝이 작업표시줄에 가려 크기 손잡이를 놓치지 않게, 위 메뉴줄과 작업표시줄 사이에 둔다 */
  function save(x: number, y: number, w: number, h: number) {
    const height = Math.min(h, window.innerHeight - 40 - 32);
    const place = clampToDesktop(x, Math.min(y, window.innerHeight - 40 - height), w, height);
    desktop.setWindow(id, { rect: { x: place.x, y: place.y, w, h: height } });
  }
  function startMove(event: PointerEvent) {
    const element = ref.current;
    const target = event.target as Element;
    if (!element || mode === 'max' || !target.closest(handle)) return;
    if (target.closest(INTERACTIVE) && !target.closest('.hz-win-drag')) return;
    event.preventDefault();
    const start = element.getBoundingClientRect();
    beginPointerDrag(
      event,
      (dx, dy) => {
        element.style.left = `${start.left + dx}px`;
        element.style.top = `${start.top + dy}px`;
        element.style.width = `${start.width}px`;
        element.style.height = `${start.height}px`;
      },
      (moved, dx, dy) => {
        if (moved) save(start.left + dx, start.top + dy, start.width, start.height);
      },
    );
  }
  function startResize(event: ReactPointerEvent<HTMLElement>, corner: 'sw' | 'se') {
    const element = ref.current;
    if (!element || mode === 'max') return;
    event.stopPropagation();
    // 글자 선택·브라우저 끌기가 시작되면 끌기가 중간에 끊기므로 막는다
    event.preventDefault();
    const start = element.getBoundingClientRect();
    const min = MIN_WINDOW[id];
    const size = (dx: number, dy: number) => {
      const w = Math.max(min.w, corner === 'se' ? start.width + dx : start.width - dx);
      const h = Math.max(min.h, Math.min(start.height + dy, window.innerHeight - 40 - start.top));
      return { x: corner === 'sw' ? start.right - w : start.left, w, h };
    };
    beginPointerDrag(
      event,
      (dx, dy) => {
        const next = size(dx, dy);
        element.style.left = `${next.x}px`;
        element.style.top = `${start.top}px`;
        element.style.width = `${next.w}px`;
        element.style.height = `${next.h}px`;
      },
      (moved, dx, dy) => {
        if (!moved) return;
        const next = size(dx, dy);
        save(next.x, start.top, next.w, next.h);
      },
    );
  }
  const toggleMax = () => desktop.setWindow(id, { mode: mode === 'max' ? 'normal' : 'max' });
  // 제목 줄(handle)을 끌면 옮기고, 두 번 누르면 크게/원래 크기. 창 틀은 누를 수 있는 요소가 아니라 직접 듣는다.
  const latest = useRef({ startMove, toggleMax });
  latest.current = { startMove, toggleMax };
  useEffect(() => {
    const element = ref.current;
    if (!desktop.enabled || !element || mode === 'min' || mode === 'closed') return;
    const down = (event: PointerEvent) => latest.current.startMove(event);
    const double = (event: MouseEvent) => {
      const target = event.target as Element;
      if (canMax && target.closest(handle) && !target.closest(INTERACTIVE))
        latest.current.toggleMax();
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('dblclick', double);
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('dblclick', double);
    };
  }, [desktop.enabled, mode, ref, handle, canMax]);
  return {
    mode,
    style,
    startResize,
    toggleMax,
    minimize: () => desktop.setWindow(id, { mode: 'min' }),
    close: () => desktop.setWindow(id, { mode: 'closed' }),
    open: () => desktop.setWindow(id, { mode: mode === 'max' ? 'max' : 'normal' }),
    /** 메뉴를 누를 때: 접혔거나 닫힌 창도 다시 띄운다(작아졌다 커지는 움직임 없이 그대로) */
    show: () => desktop.setWindow(id, { mode: mode === 'max' ? 'max' : 'normal' }),
  };
}

type WindowHandles = ReturnType<typeof useDesktopWindow>;

/** 창 오른쪽 위 _ □ × 단추와 아래 두 모서리의 크기 조절 손잡이 */
export function DesktopWindowControls({
  title,
  handles,
  closeOnly = false,
}: {
  title: string;
  handles: WindowHandles;
  closeOnly?: boolean;
}) {
  return (
    <>
      <div className="hz-win-btns">
        {!closeOnly && (
          <>
            <button type="button" onClick={handles.minimize} title="접기">
              <span aria-hidden="true">_</span>
              <span className="visually-hidden">{title} 창 접기</span>
            </button>
            <button
              type="button"
              onClick={handles.toggleMax}
              title={handles.mode === 'max' ? '원래 크기' : '크게'}
            >
              <span aria-hidden="true">{handles.mode === 'max' ? '❐' : '□'}</span>
              <span className="visually-hidden">
                {title} 창 {handles.mode === 'max' ? '원래 크기로' : '크게'}
              </span>
            </button>
          </>
        )}
        <button type="button" onClick={handles.close} title="닫기">
          <span aria-hidden="true">×</span>
          <span className="visually-hidden">{title} 창 닫기</span>
        </button>
      </div>
      {handles.mode !== 'max' && (
        <>
          <span
            className="hz-win-grip is-sw"
            aria-hidden="true"
            onPointerDown={(event) => handles.startResize(event, 'sw')}
          />
          <span
            className="hz-win-grip is-se"
            aria-hidden="true"
            onPointerDown={(event) => handles.startResize(event, 'se')}
          />
        </>
      )}
    </>
  );
}

/** 왼쪽 아래 도움말 창: 가이드로 가는 길. 닫아도 작업표시줄에서 다시 연다 */
export function DesktopHelpWindow({ desktop }: { desktop: Desktop }) {
  const ref = useRef<HTMLElement>(null);
  const handles = useDesktopWindow(desktop, 'help', ref, '.hz-win-title');
  if (handles.mode === 'closed' || handles.mode === 'min') return null;
  return (
    <section
      ref={ref}
      className="hz-win hz-help-win"
      data-win-mode={handles.mode}
      style={handles.style}
      aria-labelledby="hz-help-win-title"
    >
      <div className="hz-win-title">
        <h2 id="hz-help-win-title">도움말</h2>
      </div>
      <DesktopWindowControls title="도움말" handles={handles} closeOnly />
      <div className="hz-help-body">
        <GuideBuddyArt size={92} />
        <strong>처음이라면 가이드부터!</strong>
        <small>업무 데스크를 차례로 둘러봐요</small>
        <a className="hz-w98-button hz-guide-go" href="/guide">
          <PawIcon />
          가이드 보기
        </a>
      </div>
    </section>
  );
}

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** 아래 작업표시줄: 창 단추(누르면 접기/열기), 원래대로, 시계 */
export function DesktopTaskbar({
  desktop,
  mainTitle,
  main,
  showHelp = true,
  stacked = [],
  onOpenStacked,
  onCloseStacked,
  onCloseMain,
}: {
  desktop: Desktop;
  mainTitle: string;
  main: WindowHandles;
  /** Win98 청록: 뒤에 쌓인 창들(작업표시줄 단추로도 다시 연다) */
  stacked?: StackedWindow[];
  onOpenStacked?: (item: StackedWindow) => void;
  /** 작업표시줄 단추의 ×: 그 창만 닫는다 */
  onCloseStacked?: (item: StackedWindow) => void;
  onCloseMain?: () => void;
  /** win98v는 도움말 창 대신 바탕화면의 '가이드 보기' 아이콘을 쓰므로 작업표시줄에 도움말 단추가 없다 */
  showHelp?: boolean;
}) {
  const now = useClock();
  const help = desktop.layout.windows.help.mode;
  const items = [
    {
      id: 'main' as const,
      title: mainTitle,
      shown: main.mode === 'normal' || main.mode === 'max',
      toggle: () => (main.mode === 'normal' || main.mode === 'max' ? main.minimize() : main.open()),
      close: onCloseMain ?? main.close,
    },
    {
      id: 'help' as const,
      title: '도움말',
      shown: help === 'normal' || help === 'max',
      toggle: () =>
        desktop.setWindow('help', { mode: help === 'normal' || help === 'max' ? 'min' : 'normal' }),
      close: () => desktop.setWindow('help', { mode: 'closed' }),
    },
  ]
    .filter((item) => showHelp || item.id !== 'help')
    // ×로 닫은 본문 창은 작업표시줄에서도 뺀다(메뉴를 누르면 다시 열리며 돌아온다)
    .filter((item) => item.id !== 'main' || main.mode !== 'closed');
  return (
    <fieldset className="hz-taskbar">
      <legend className="visually-hidden">작업 표시줄</legend>
      <span className="hz-task-sep" aria-hidden="true" />
      {stacked.map((item) => (
        <span key={item.href} className="hz-task-item">
          <button
            type="button"
            className="hz-task"
            aria-pressed={false}
            onClick={() => onOpenStacked?.(item)}
          >
            {item.title}
          </button>
          {onCloseStacked && (
            <button
              type="button"
              className="hz-task-x"
              aria-label={`${item.title} 창 닫기`}
              title="이 창만 닫기"
              onClick={() => onCloseStacked(item)}
            >
              ×
            </button>
          )}
        </span>
      ))}
      {items.map((item) => (
        <span key={item.id} className="hz-task-item">
          <button type="button" className="hz-task" aria-pressed={item.shown} onClick={item.toggle}>
            {item.title}
          </button>
          <button
            type="button"
            className="hz-task-x"
            aria-label={`${item.title} 창 닫기`}
            title="이 창만 닫기"
            onClick={item.close}
          >
            ×
          </button>
        </span>
      ))}
      <button
        type="button"
        className="hz-task hz-task-reset"
        disabled={!desktop.changed}
        onClick={desktop.reset}
        title="옮기거나 크기를 바꾼 창과 접은 메뉴를 처음대로 되돌려요"
      >
        원래대로
      </button>
      <span className="hz-tray">
        {now && (
          <time dateTime={now.toISOString()}>
            {now.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })}
          </time>
        )}
      </span>
    </fieldset>
  );
}

/** 쌓인 창 하나: 메뉴로 열었던 화면(제목·주소) */
export type StackedWindow = { title: string; href: string };
/** 쌓인 창끼리 비켜 놓는 거리(Win98 '계단식 배열'처럼 왼쪽 위 → 오른쪽 아래) */
export const STACK_STEP = 24;

/**
 * Win98 청록: 메뉴를 누를 때마다 화면이 쌓인다.
 * 앞의 본문 창(진짜 내용) 뒤에, 전에 열었던 화면들을 제목 줄이 보이는 빈 창으로 계단처럼 쌓아 둔다.
 * 뒤 창을 누르면 그 화면으로 돌아가 맨 앞에 오고, ×로 닫는다. 내용은 맨 앞 창 하나만 보여 준다
 * (회원 화면은 주소마다 한 화면이라 여러 화면을 동시에 띄울 수 없다).
 */
export function DesktopStack({
  current,
  setStack,
  windows,
  mainRef,
  main,
  onOpen,
  onClose,
}: {
  /** 지금 앞 창에 보이는 화면. 바뀔 때마다 쌓는 목록 맨 끝으로 옮긴다 */
  current: StackedWindow | null;
  setStack: Dispatch<SetStateAction<StackedWindow[]>>;
  /** 오래된 것부터. 맨 앞 본문 창은 넣지 않는다 */
  windows: StackedWindow[];
  mainRef: RefObject<HTMLElement | null>;
  main: WindowHandles;
  onOpen: (item: StackedWindow) => void;
  onClose: (item: StackedWindow) => void;
}) {
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const shown = main.mode === 'normal';
  const currentTitle = current?.title;
  const currentHref = current?.href;
  useEffect(() => {
    if (!currentTitle || !currentHref) return;
    setStack((list) => {
      if (list.at(-1)?.title === currentTitle) return list;
      return [
        ...list.filter((item) => item.title !== currentTitle),
        { title: currentTitle, href: currentHref },
      ].slice(-5);
    });
  }, [currentTitle, currentHref, setStack]);
  useLayoutEffect(() => {
    const element = mainRef.current;
    if (!element || !shown || windows.length === 0) return;
    const update = () => {
      const r = element.getBoundingClientRect();
      setRect((previous) =>
        previous &&
        previous.x === r.left &&
        previous.y === r.top &&
        previous.w === r.width &&
        previous.h === r.height
          ? previous
          : { x: r.left, y: r.top, w: r.width, h: r.height },
      );
    };
    update();
    // 창을 끌어 옮기거나(style) 크기가 바뀌면(크기 관찰) 뒤 창도 따라간다
    const resize = new ResizeObserver(update);
    resize.observe(element);
    const moved = new MutationObserver(update);
    moved.observe(element, { attributes: true, attributeFilter: ['style', 'data-win-mode'] });
    window.addEventListener('resize', update);
    // 계단 자리로 옮겨 가는 애니메이션이 끝난 뒤 한 번 더 잰다
    const late = window.setTimeout(update, 260);
    return () => {
      resize.disconnect();
      moved.disconnect();
      window.removeEventListener('resize', update);
      window.clearTimeout(late);
    };
  }, [mainRef, shown, windows.length]);
  if (!shown || !rect || windows.length === 0) return null;
  return (
    <>
      {windows.map((item, index) => {
        const offset = (windows.length - index) * STACK_STEP;
        return (
          <section
            key={item.href}
            className="hz-win hz-stack-win"
            aria-label={`뒤에 쌓인 창: ${item.title}`}
            style={{
              left: Math.max(0, rect.x - offset),
              top: Math.max(32, rect.y - offset),
              width: rect.w,
              height: rect.h,
            }}
          >
            <button
              type="button"
              className="hz-stack-title"
              onClick={() => onOpen(item)}
              title="누르면 이 화면으로 돌아가요"
            >
              {item.title}
            </button>
            <button
              type="button"
              className="hz-stack-close"
              aria-label={`${item.title} 창 닫기`}
              onClick={() => onClose(item)}
            >
              ×
            </button>
          </section>
        );
      })}
    </>
  );
}
