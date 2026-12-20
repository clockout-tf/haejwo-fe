'use client';

import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { OpsTeam } from '@/shared/api/generated/types';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { teamListData, useAllOpsTeams, useOpsServiceUsage } from './api';
import { formatOpsBytes, formatOpsDateTime, summarizeTeams } from './format';
import { OpsQueryState } from './OpsAccess';
import { OpsCat, type OpsCatVariant, OpsHeroCat } from './OpsBrand';
import { AUDIT_TEXT, AUDIT_TITLE, SHORTCUTS } from './OpsRail';
import { type OpsTheme, THEMES } from './OpsTheme';
import type { OpsTab } from './ServiceOps';
import styles from './service-ops.module.css';

/**
 * 시안 10 · Win98 운영 콘솔.
 * 배치는 시안 7: 맨 위 메뉴 막대 · 왼쪽 큰 아이콘 단추 줄 · 가운데 창 · 맨 아래 작업표시줄.
 * 왼쪽 단추를 누를 때마다 그 화면을 창으로 띄워 겹겹이 쌓는다.
 * 띄운 창은 아래 작업표시줄 [시작] 옆에 단추로 차례대로 쌓인다(누르면 앞으로, 앞 창이면 숨기기).
 * 창 단추: _ 숨기기 · □ 크게/원래대로 · × 닫기. 메뉴줄(파일·보기…)과 [시작]은 모양만 있는 장식이다.
 * 안쪽 화면(팀 관리·AI 사용량·저장량·고객 문의)은 다른 테마와 같은 부품을 쓰고 모양만 CSS로 바꾼다.
 */

/** 메뉴 앞 작은 선 아이콘(Win98 시안 그림과 같은 모양) */
const W98_ICONS: Record<OpsTab, ReactNode> = {
  companies: (
    <>
      <rect x="4" y="4" width="9" height="17" />
      <rect x="13" y="9" width="7" height="12" />
      <path d="M7 8h3M7 12h3M7 16h3M15.5 13h2M15.5 17h2" />
    </>
  ),
  overview: (
    <>
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="4" />
      <rect x="14" y="10" width="7" height="11" />
      <rect x="3" y="13" width="7" height="8" />
    </>
  ),
  teams: (
    <>
      <circle cx="12" cy="8" r="2.6" />
      <circle cx="5.5" cy="10" r="2" />
      <circle cx="18.5" cy="10" r="2" />
      <path d="M7 18c.6-2.8 2.6-4.3 5-4.3s4.4 1.5 5 4.3M1.8 18c.3-1.8 1.6-3 3.7-3M22.2 18c-.3-1.8-1.6-3-3.7-3" />
    </>
  ),
  ai: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1" />
      <rect x="10" y="10" width="4" height="4" />
      <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
    </>
  ),
  storage: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 13h18M7 16h.01" />
    </>
  ),
  support: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <path d="M3 7l9 6 9-6" />
    </>
  ),
};

function LineIcon({ children, size = 14 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const PC_ICON = (
  <>
    <rect x="3" y="4" width="18" height="12" rx="1" />
    <path d="M8 20h8M12 16v4" />
  </>
);

/** 화면마다 다른 고양이와 움직임. hero는 반짝이·눈이 움직이는 노트북 고양이 */
const MASCOTS: Record<OpsTab, { variant?: OpsCatVariant; motion: string }> = {
  overview: { variant: 'wave', motion: styles.w98MotionWave },
  teams: { variant: 'headband', motion: styles.w98MotionCheer },
  companies: { variant: 'headband', motion: styles.w98MotionCheer },
  ai: { motion: '' },
  storage: { variant: 'relax', motion: styles.w98MotionBreathe },
  support: { variant: 'confused', motion: styles.w98MotionTilt },
};

/** 제목 오른쪽 고양이. 장식이라 화면 읽기에서는 건너뛴다. 마우스를 올리면 폴짝 뛴다. */
export function Win98Mascot({ tab, size = 52 }: { tab: OpsTab; size?: number }) {
  const mascot = MASCOTS[tab];
  if (!mascot.variant) {
    return (
      <span className={styles.w98Mascot} aria-hidden="true">
        <OpsHeroCat size={size} label="" />
      </span>
    );
  }
  return (
    <span className={`${styles.w98Mascot} ${mascot.motion}`} aria-hidden="true">
      <OpsCat size={size} variant={mascot.variant} />
    </span>
  );
}

/** 작업표시줄 시계(UTC). 처음 그릴 때는 비워 두고 브라우저에서 30초마다 바꾼다. */
function useUtcClock() {
  const [now, setNow] = useState('');
  useEffect(() => {
    const tick = () => setNow(new Date().toISOString().slice(11, 16));
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** 아래 작업표시줄: [시작](장식) · 가운데 칸(창 단추들 또는 고정 이름) · UTC 시계 */
function Win98Taskbar({ children }: { children: ReactNode }) {
  const clock = useUtcClock();
  return (
    <footer className={styles.w98Taskbar}>
      <span className={styles.w98Start} aria-hidden="true">
        <OpsHeroCat size={20} label="" />
        시작
      </span>
      {children}
      <span className={styles.w98Clock}>
        <span className={styles.w98ClockLed} aria-hidden="true" />
        OPS ·<time>{clock ? `UTC ${clock}` : 'UTC —'}</time>
      </span>
    </footer>
  );
}

/** 로그인 대화상자 제목줄 오른쪽 창 단추. 누를 수 없는 장식 */
function WindowButtons({ close = false }: { close?: boolean }) {
  return (
    <span className={styles.w98WinButtons} aria-hidden="true">
      {!close && <span>_</span>}
      {!close && <span>□</span>}
      <span>×</span>
    </span>
  );
}

/**
 * 왼쪽 메뉴: Win98 바탕화면 아이콘(32×32, 해줘 전용으로 새로 그림 · 실제 제품 아이콘 아님).
 * 선택된 메뉴는 같은 그림을 남색으로 한 번 더 겹쳐(.w98DeskTint) 아이콘 모양대로 물들인다.
 */
const DESK_ICONS: Record<OpsTab, ReactNode> = {
  companies: (
    <>
      <rect x="5.5" y="5.5" width="12" height="22" fill="#c0c0c0" stroke="#000" />
      <rect x="17.5" y="12.5" width="9" height="15" fill="#e8e4d4" stroke="#000" />
      <path d="M9 10h5M9 15h5M9 20h5M20 17h3M20 22h3" stroke="#000080" strokeWidth="2" />
    </>
  ),
  overview: (
    <>
      <rect
        x="3.5"
        y="3.5"
        width="25"
        height="19"
        fill="#e8e4d4"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="6.5"
        y="6.5"
        width="19"
        height="13"
        fill="#000080"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="9" y="14" width="3" height="4" fill="#02ff40" />
      <rect x="13" y="11" width="3" height="7" fill="#02ff40" />
      <rect x="17" y="9" width="3" height="9" fill="#ffd400" />
      <rect x="21" y="12" width="3" height="6" fill="#02ff40" />
      <rect x="4" y="4" width="24" height="1" fill="#fff" />
      <rect x="4" y="4" width="1" height="18" fill="#fff" />
      <rect
        x="11.5"
        y="22.5"
        width="9"
        height="3"
        fill="#c8c3b0"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="6.5"
        y="25.5"
        width="19"
        height="3"
        fill="#e8e4d4"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="21" y="26.5" width="3" height="1" fill="#00a000" />
    </>
  ),
  teams: (
    <>
      <circle cx="22" cy="9" r="3.5" fill="#f2c48d" stroke="#000" strokeWidth="1" />
      <path
        d="M15.5 22.5v-4c0-3 2.5-5 6.5-5s6.5 2 6.5 5v4z"
        fill="#2e8b57"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <circle cx="10" cy="10" r="3.5" fill="#f2c48d" stroke="#000" strokeWidth="1" />
      <path
        d="M3.5 23.5v-4c0-3 2.5-5 6.5-5s6.5 2 6.5 5v4z"
        fill="#1e5bd8"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <circle cx="16" cy="15" r="4" fill="#ffd9a8" stroke="#000" strokeWidth="1" />
      <path
        d="M8.5 29.5v-4.5c0-3.4 3-5.5 7.5-5.5s7.5 2.1 7.5 5.5v4.5z"
        fill="#c0392b"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="15" y="22" width="2" height="5" fill="#ffd400" />
    </>
  ),
  ai: (
    <>
      <rect
        x="7.5"
        y="7.5"
        width="17"
        height="17"
        fill="#2f6b3a"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="8" y="8" width="16" height="1" fill="#5fae6c" />
      <rect x="8" y="8" width="1" height="16" fill="#5fae6c" />
      <g fill="#c9a227" stroke="#000" strokeWidth="1" shapeRendering="crispEdges">
        <rect x="10.5" y="3.5" width="2" height="4" />
        <rect x="15.5" y="3.5" width="2" height="4" />
        <rect x="20.5" y="3.5" width="2" height="4" />
        <rect x="10.5" y="24.5" width="2" height="4" />
        <rect x="15.5" y="24.5" width="2" height="4" />
        <rect x="20.5" y="24.5" width="2" height="4" />
        <rect x="3.5" y="10.5" width="4" height="2" />
        <rect x="3.5" y="15.5" width="4" height="2" />
        <rect x="3.5" y="20.5" width="4" height="2" />
        <rect x="24.5" y="10.5" width="4" height="2" />
        <rect x="24.5" y="15.5" width="4" height="2" />
        <rect x="24.5" y="20.5" width="4" height="2" />
      </g>
      <path
        d="M16 9.5l1.8 4.7 4.7 1.8-4.7 1.8-1.8 4.7-1.8-4.7-4.7-1.8 4.7-1.8z"
        fill="#ffe14d"
        stroke="#000"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </>
  ),
  storage: (
    <>
      <rect
        x="5.5"
        y="3.5"
        width="21"
        height="8"
        fill="#b8b4a6"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="5.5"
        y="11.5"
        width="21"
        height="8"
        fill="#b8b4a6"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect
        x="5.5"
        y="19.5"
        width="21"
        height="9"
        fill="#b8b4a6"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <g fill="#fff">
        <rect x="6" y="4" width="20" height="1" />
        <rect x="6" y="12" width="20" height="1" />
        <rect x="6" y="20" width="20" height="1" />
      </g>
      <g fill="#5a574d">
        <rect x="8" y="7" width="10" height="2" />
        <rect x="8" y="15" width="10" height="2" />
        <rect x="8" y="23" width="10" height="2" />
      </g>
      <rect x="21" y="7" width="3" height="2" fill="#02ff40" />
      <rect x="21" y="15" width="3" height="2" fill="#02ff40" />
      <rect x="21" y="23" width="3" height="2" fill="#ffb000" />
    </>
  ),
  support: (
    <>
      <rect
        x="2.5"
        y="8.5"
        width="27"
        height="18"
        fill="#fffef2"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <path d="M3 9l13 10 13-10" fill="none" stroke="#000" strokeWidth="1" />
      <path d="M3 26l10-8M29 26l-10-8" fill="none" stroke="#8a8a8a" strokeWidth="1" />
      <rect
        x="21.5"
        y="10.5"
        width="6"
        height="6"
        fill="#d8322c"
        stroke="#000"
        strokeWidth="1"
        shapeRendering="crispEdges"
      />
      <rect x="23" y="12" width="3" height="3" fill="#ffd400" />
      <circle cx="7" cy="6" r="3.5" fill="#ffd400" stroke="#000" strokeWidth="1" />
      <rect x="6.5" y="4" width="1" height="3" fill="#000" />
      <rect x="6.5" y="8" width="1" height="1" fill="#000" />
    </>
  ),
};

/** 바탕화면 아이콘 아래 짧은 이름(전체 이름은 화면 읽기용 aria-label) */
const DOCK_LABELS: Record<OpsTab, string> = {
  overview: '개요',
  teams: '팀 관리',
  companies: '회사',
  ai: 'AI 사용량',
  storage: '저장량',
  support: '고객 문의',
};

/** 메뉴별 제목 아래 한 줄 안내 */
const SUB_LINES: Record<Exclude<OpsTab, 'overview'>, string> = {
  teams: '팀 등록 · 팀 제거 · 소속 변경 · 서버가 확인한 결과만 성공으로 표시 · 자동 갱신 없음',
  companies: '회사 조회 · 정리 · 서버가 확인한 결과만 성공으로 표시 · 자동 갱신 없음',
  ai: '한 사람의 AI 사용량(토큰·비용)을 기간을 정해 조회합니다. 대상이나 기간을 바꿔도 자동으로 조회하지 않습니다.',
  storage: '서비스 · 개인 · 활성 팀 필터 · 조건 변경 후 새로고침 필요',
  support: '접수됨 문의에만 답변 · 답변 저장 후 이메일 발송 상태 표시 · 자동 갱신 없음',
};

/** 끌어 옮긴 창이 화면 밖으로 사라지지 않게 남겨 둘 최소 폭·높이(px) */
const DRAG_KEEP = 120;

/**
 * 파란 제목줄을 잡고 창을 끌어 옮긴다(마우스·터치·펜).
 * 제목줄 안의 단추를 누를 때는 끌지 않고, 제목줄을 두 번 누르면 처음 자리로 돌아간다.
 * 위치는 화면을 새로 열면 처음 자리로 돌아간다(저장하지 않음).
 */
function useWindowDrag() {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const start = useRef<{
    px: number;
    py: number;
    ox: number;
    oy: number;
    left: number;
    top: number;
    width: number;
  } | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    const box = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!box) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = {
      px: event.clientX,
      py: event.clientY,
      ox: offset.x,
      oy: offset.y,
      left: box.left,
      top: box.top,
      width: box.width,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    const dx = event.clientX - s.px;
    const dy = event.clientY - s.py;
    // 창 왼쪽·위 끝이 갈 수 있는 범위: 제목줄 일부는 늘 화면 안에 남긴다
    const left = Math.min(
      Math.max(s.left + dx, DRAG_KEEP - s.width),
      window.innerWidth - DRAG_KEEP,
    );
    const top = Math.min(Math.max(s.top + dy, 0), window.innerHeight - DRAG_KEEP);
    setOffset({ x: s.ox + left - s.left, y: s.oy + top - s.top });
  };

  const onPointerUp = () => {
    start.current = null;
  };

  return {
    offset,
    reset: () => setOffset({ x: 0, y: 0 }),
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}

/** 아이콘을 이만큼(px) 넘게 움직여야 "끌기"로 본다. 그보다 적으면 그냥 누르기(창 열기) */
const ICON_DRAG_START = 4;

/**
 * 바탕화면 아이콘을 끌어 옮긴다(Win98 바탕화면처럼). 아이콘마다 옮긴 만큼(offset)을 기억하고,
 * 끌고 나서 손을 뗄 때는 창을 열지 않는다. 아이콘 전체가 화면(위 막대·작업표시줄 사이) 안에 남는다.
 * 위치는 화면을 새로 열면 처음 자리로 돌아간다(저장하지 않음). 좁은 화면(900px 이하)에서는 끌지 않는다.
 */
/** 끌 수 있는 바탕화면 아이콘: 메뉴 5개 + 화면 테마 */
type DeskIconKey = OpsTab | 'theme';

function useIconDrag() {
  const [offsets, setOffsets] = useState<Partial<Record<DeskIconKey, { x: number; y: number }>>>(
    {},
  );
  const start = useRef<{
    tab: DeskIconKey;
    px: number;
    py: number;
    ox: number;
    oy: number;
    box: DOMRect;
    moved: boolean;
  } | null>(null);
  // 방금 끌기가 끝났으면 뒤따라오는 click(창 열기)을 한 번 무시한다
  const suppressClick = useRef(false);

  const handlersFor = (tab: DeskIconKey) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || window.matchMedia('(max-width: 900px)').matches) return;
      const o = offsets[tab] ?? { x: 0, y: 0 };
      start.current = {
        tab,
        px: event.clientX,
        py: event.clientY,
        ox: o.x,
        oy: o.y,
        box: event.currentTarget.getBoundingClientRect(),
        moved: false,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
      const s = start.current;
      if (!s || s.tab !== tab) return;
      let dx = event.clientX - s.px;
      let dy = event.clientY - s.py;
      if (!s.moved && Math.hypot(dx, dy) < ICON_DRAG_START) return;
      s.moved = true;
      const desktop = event.currentTarget.closest('[data-w98-shell]');
      const css = desktop ? getComputedStyle(desktop) : null;
      const topH = Number.parseFloat(css?.getPropertyValue('--w98-top-h') ?? '') || 32;
      const barH = Number.parseFloat(css?.getPropertyValue('--w98-taskbar-h') ?? '') || 36;
      // 아이콘이 화면 밖이나 위 막대·작업표시줄 아래로 숨지 않게
      dx = Math.min(Math.max(dx, -s.box.left), window.innerWidth - s.box.right);
      dy = Math.min(Math.max(dy, topH - s.box.top), window.innerHeight - barH - s.box.bottom);
      setOffsets((current) => ({ ...current, [tab]: { x: s.ox + dx, y: s.oy + dy } }));
    },
    onPointerUp: () => {
      if (start.current?.moved) suppressClick.current = true;
      start.current = null;
    },
    onPointerCancel: () => {
      start.current = null;
    },
  });

  /** click 처리 앞에서 부른다: 끌기 직후의 click이면 true(창을 열지 않음) */
  const consumeDragClick = () => {
    const dragged = suppressClick.current;
    suppressClick.current = false;
    return dragged;
  };

  return { offsets, handlersFor, consumeDragClick };
}

/** 창 크기 조절 손잡이로 줄일 수 있는 가장 작은 크기 */
const MIN_WINDOW_W = 420;
const MIN_WINDOW_H = 260;

/**
 * 창 오른쪽 아래 손잡이(Win98 크기 조절 모서리)를 끌어 창 폭·높이를 바꾼다.
 * 창은 가운데 정렬이라 폭은 양쪽으로 같이 변한다 → 손잡이가 마우스를 따라오도록 가로 이동의 2배만큼 바꾼다.
 * 높이를 정하면 창 안 본문이 스크롤된다. null = 처음 크기(시안 폭 1024px, 높이는 내용만큼)
 */
function useWindowResize() {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const start = useRef<{
    px: number;
    py: number;
    w: number;
    h: number;
    max: number;
    side: 1 | -1;
  } | null>(null);

  const onPointerDown = (event: PointerEvent<HTMLSpanElement>) => {
    if (event.button !== 0) return;
    const win = event.currentTarget.closest('section');
    const box = win?.getBoundingClientRect();
    const stack = win?.parentElement?.getBoundingClientRect();
    if (!box || !stack) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = {
      px: event.clientX,
      py: event.clientY,
      w: box.width,
      // 화면 아래로 넘치는 긴 창은 보이는 만큼에서 시작한다
      h: Math.min(box.height, window.innerHeight - Math.max(box.top, 0)),
      max: stack.width,
      // 왼쪽 손잡이는 왼쪽으로 끌수록 넓어진다
      side: event.currentTarget.dataset.side === 'left' ? -1 : 1,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLSpanElement>) => {
    const s = start.current;
    if (!s) return;
    const w = Math.min(Math.max(s.w + (event.clientX - s.px) * 2 * s.side, MIN_WINDOW_W), s.max);
    const h = Math.max(s.h + (event.clientY - s.py), MIN_WINDOW_H);
    setSize({ w: Math.round(w), h: Math.round(h) });
  };

  const onPointerUp = () => {
    start.current = null;
  };

  return {
    size,
    reset: () => setSize(null),
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}

/** 띄운 창 하나. order = 띄운 차례(작업표시줄 순서), layer = 겹친 높이(클수록 앞) */
interface Win98WindowState {
  tab: OpsTab;
  layer: number;
  minimized: boolean;
  maximized: boolean;
}

/**
 * 창 목록 다루기: 띄우기(이미 있으면 앞으로) · 앞으로 · 숨기기 · 크게 · 닫기.
 * 같은 메뉴는 창을 하나만 띄운다(같은 화면 입력칸·목록이 두 벌 생기지 않게).
 */
function useWin98Windows(first: OpsTab) {
  const [windows, setWindows] = useState<Win98WindowState[]>([
    { tab: first, layer: 1, minimized: false, maximized: false },
  ]);
  const topLayer = (list: Win98WindowState[]) => Math.max(0, ...list.map((w) => w.layer)) + 1;

  const open = (tab: OpsTab) => {
    setWindows((list) => {
      const layer = topLayer(list);
      if (list.some((w) => w.tab === tab)) {
        return list.map((w) => (w.tab === tab ? { ...w, layer, minimized: false } : w));
      }
      // 새 창도 개요 창과 같은 자리(맨 위)에서 열린다
      return [...list, { tab, layer, minimized: false, maximized: false }];
    });
  };
  const focus = (tab: OpsTab) =>
    setWindows((list) => {
      const target = list.find((w) => w.tab === tab);
      if (!target || (!target.minimized && target.layer === topLayer(list) - 1)) return list;
      const layer = topLayer(list);
      return list.map((w) => (w.tab === tab ? { ...w, layer, minimized: false } : w));
    });
  const minimize = (tab: OpsTab) =>
    setWindows((list) => list.map((w) => (w.tab === tab ? { ...w, minimized: true } : w)));
  const toggleMaximize = (tab: OpsTab) =>
    setWindows((list) => {
      const layer = topLayer(list);
      return list.map((w) => (w.tab === tab ? { ...w, layer, maximized: !w.maximized } : w));
    });
  const close = (tab: OpsTab) => setWindows((list) => list.filter((w) => w.tab !== tab));

  // 맨 앞에 보이는 창 = 숨기지 않은 창 중 layer가 가장 큰 창
  const active = windows
    .filter((w) => !w.minimized)
    .reduce<Win98WindowState | null>((top, w) => (!top || w.layer > top.layer ? w : top), null);

  return { windows, active: active?.tab ?? null, open, focus, minimize, toggleMaximize, close };
}

/** 창 하나: 제목줄(끌기·창 단추) · 메뉴줄 · 본문 · 상태줄 */
function Win98Window({
  state,
  label,
  active,
  onFocus,
  onMinimize,
  onToggleMaximize,
  onClose,
  children,
}: {
  state: Win98WindowState;
  label: string;
  active: boolean;
  onFocus: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const drag = useWindowDrag();
  const resize = useWindowResize();
  const sized = resize.size !== null && !state.maximized;
  const { tab } = state;
  return (
    <section
      className={styles.w98Window}
      aria-label={`${label} 창`}
      hidden={state.minimized}
      data-active={active ? '' : undefined}
      data-maximized={state.maximized ? '' : undefined}
      data-sized={sized ? '' : undefined}
      style={
        {
          zIndex: state.layer,
          ...(sized && resize.size
            ? { '--w98-win-w': `${resize.size.w}px`, height: `${resize.size.h}px` }
            : {}),
          '--w98-dx': `${drag.offset.x}px`,
          '--w98-dy': `${drag.offset.y}px`,
        } as CSSProperties
      }
      onPointerDownCapture={onFocus}
      onFocusCapture={onFocus}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: 제목줄 끌기는 마우스 보조 기능이고, 같은 동작을 창 단추로도 할 수 있다 */}
      <div
        className={`${styles.w98Title} ${styles.w98TitleDrag}`}
        title="제목줄을 끌어 창을 옮길 수 있습니다. 두 번 누르면 처음 자리·크기로 돌아갑니다."
        onDoubleClick={() => {
          drag.reset();
          resize.reset();
        }}
        {...drag.handlers}
      >
        <LineIcon size={15}>{PC_ICON}</LineIcon>
        <span>서비스 운영 콘솔 v1.0 - [{label} · /ops]</span>
        <span className={styles.w98WinButtons}>
          <button
            className={styles.w98WinButton}
            type="button"
            aria-label={`${label} 창 숨기기`}
            onClick={onMinimize}
          >
            _
          </button>
          <button
            className={styles.w98WinButton}
            type="button"
            aria-label={state.maximized ? `${label} 창 원래 크기로` : `${label} 창 크게`}
            onClick={() => {
              drag.reset();
              resize.reset();
              onToggleMaximize();
            }}
          >
            □
          </button>
          <button
            className={styles.w98WinButton}
            type="button"
            aria-label={`${label} 창 닫기`}
            onClick={onClose}
          >
            ×
          </button>
        </span>
      </div>
      <div className={styles.w98Menubar}>
        <span aria-hidden="true">파일(F)</span>
        <span aria-hidden="true">보기(V)</span>
        <span aria-hidden="true">도구(T)</span>
        <span aria-hidden="true">도움말(H)</span>
        <span className={styles.w98MenuNote}>{AUDIT_TITLE}</span>
      </div>
      <div className={styles.w98Body}>
        <main className={styles.w98Main}>
          {tab !== 'overview' && (
            <header className={styles.w98Header}>
              <div>
                <p className={styles.w98Lede}>
                  서버가 허용한 팀 관리와 집계만 조회합니다. 개인 업무 내용은 표시하지 않습니다.
                </p>
                <h1>{label}</h1>
                <p className={styles.w98Sub}>{SUB_LINES[tab]}</p>
              </div>
              <Win98Mascot tab={tab} />
            </header>
          )}
          <div
            id={`ops-panel-${tab}`}
            className={styles.w98Panels}
            role="tabpanel"
            aria-label={`${label} 화면`}
          >
            {children}
          </div>
        </main>
      </div>
      <div className={styles.w98Status}>
        {/* 왼쪽 아래 크기 조절 손잡이(오른쪽 아래와 같은 동작, 방향만 반대) */}
        <span
          className={`${styles.w98Grip} ${styles.w98GripLeft}`}
          data-side="left"
          aria-hidden="true"
          title="끌어서 창 크기를 바꿀 수 있습니다"
          {...resize.handlers}
        />
        <span>준비 완료 · {label}</span>
        <span>OPS API v1</span>
        <span className={styles.w98StatusTeal}>MANUAL REFRESH</span>
        <span>UTC</span>
        {/* 크기 조절 손잡이: 마우스로 끌어 창을 줄이거나 늘린다(키보드는 □ 크게/원래 크기로) */}
        <span
          className={styles.w98Grip}
          aria-hidden="true"
          title="끌어서 창 크기를 바꿀 수 있습니다"
          {...resize.handlers}
        />
      </div>
    </section>
  );
}

/**
 * 맨 위 막대의 보기(V) 메뉴: 누르면 아래로 화면 테마 목록이 펼쳐진다.
 * 항목을 고르거나, 메뉴 밖을 누르거나, Esc를 누르면 닫힌다(Esc는 보기 단추로 초점을 돌려준다).
 */
function Win98ViewMenu({
  value,
  onChange,
}: {
  value: OpsTheme;
  onChange: (theme: OpsTheme) => void;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: globalThis.PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <span ref={wrap} className={styles.w98MenuWrap}>
      <button
        ref={trigger}
        className={styles.w98MenuButton}
        type="button"
        aria-expanded={open}
        aria-controls="w98-view-menu"
        onClick={() => setOpen((current) => !current)}
      >
        보기(V)
      </button>
      {open && (
        // biome-ignore lint/a11y/useSemanticElements: 메뉴 펼침 묶음이라 fieldset이 아니라 role=group으로 묶는다
        <span
          id="w98-view-menu"
          className={styles.w98MenuPanel}
          role="group"
          aria-label="화면 테마"
        >
          <span className={styles.w98MenuCaption} aria-hidden="true">
            화면 테마
          </span>
          {THEMES.map(([theme, letter, name]) => (
            <button
              key={theme}
              className={styles.w98MenuItem}
              type="button"
              aria-pressed={value === theme}
              aria-label={`시안 ${letter} ${name}`}
              onClick={() => {
                setOpen(false);
                onChange(theme);
              }}
            >
              <span aria-hidden="true">{value === theme ? '●' : ''}</span>
              시안 {letter} · {name}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

/** '화면 테마' 바탕화면 아이콘(팔레트 + 붓, 새로 그림) */
const THEME_ICON = (
  <>
    <path
      d="M15 4.5c7 0 13 4.6 13 10.3 0 3.6-2.7 5.4-5.4 5.4h-2.4c-1.7 0-2.6 1.3-2 2.8.7 1.8-.4 3.5-3.2 3.5C8.3 26.5 3.5 21.5 3.5 15.3 3.5 9.3 8.6 4.5 15 4.5z"
      fill="#e2c27a"
      stroke="#000"
      strokeWidth="1"
    />
    <circle cx="9.5" cy="12" r="2" fill="#d8322c" stroke="#000" strokeWidth=".8" />
    <circle cx="14.5" cy="8.8" r="2" fill="#ffd400" stroke="#000" strokeWidth=".8" />
    <circle cx="20.5" cy="10" r="2" fill="#1e5bd8" stroke="#000" strokeWidth=".8" />
    <circle cx="9" cy="18.5" r="2" fill="#2e8b57" stroke="#000" strokeWidth=".8" />
    <circle cx="14" cy="21.5" r="1.8" fill="#008080" stroke="#000" strokeWidth=".8" />
    <path d="M30 3.5l-9.5 12.5" stroke="#000" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M30 3.5l-9.5 12.5" stroke="#a0522d" strokeWidth="1.6" strokeLinecap="round" />
    <path
      d="M21.6 14.2l-2.8 3.6c-.8 1-1.6 1.2-2.4 2.4 1.6.1 3-.4 4-1.6l2.4-3.1z"
      fill="#000080"
      stroke="#000"
      strokeWidth=".8"
    />
  </>
);

/** 테마 목록의 색 견본(대표 바탕색) */
const THEME_SWATCH: Record<OpsTheme, string> = {
  '2': '#191919',
  '5-2': '#82aaad',
  '5-3': '#334440',
  '5-7': '#b2d5fb',
  '10': '#008080',
  '12': '#5b5fe0',
  '3': '#4e4741',
  '6': '#fdfbf5',
  '11': '#2507e5',
  '13': '#05060f',
};

/**
 * 화면 테마 등록 정보 창(Win98 '디스플레이 등록 정보' 모양).
 * 목록에서 고르면 미리보기만 바뀌고, [확인]·[적용]을 눌러야 실제로 바뀐다. [취소]·×·Esc는 그냥 닫는다.
 * 고른 테마는 이 브라우저에만 저장된다(useOpsTheme와 같음).
 */
function Win98ThemeDialog({
  value,
  onApply,
  onClose,
}: {
  value: OpsTheme;
  onApply: (theme: OpsTheme) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<OpsTheme>(value);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // 창이 열리면 지금 고른 테마 줄로 초점을 옮긴다
    box.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      ref={box}
      className={styles.w98ThemeDialog}
      role="dialog"
      aria-modal="false"
      aria-labelledby="w98-theme-title"
    >
      <div className={styles.w98Title}>
        <svg width="16" height="16" viewBox="0 0 32 32" aria-hidden="true">
          {THEME_ICON}
        </svg>
        <span id="w98-theme-title">화면 테마 등록 정보</span>
        <span className={styles.w98WinButtons}>
          <button
            className={styles.w98WinButton}
            type="button"
            aria-label="화면 테마 창 닫기"
            onClick={onClose}
          >
            ×
          </button>
        </span>
      </div>
      <div className={styles.w98ThemeBody}>
        {/* 미리보기: 고른 테마의 대표 바탕색 위에 작은 창 */}
        <div className={styles.w98ThemeMonitor} aria-hidden="true">
          <div className={styles.w98ThemeScreen} style={{ background: THEME_SWATCH[draft] }}>
            <span />
          </div>
          <i />
          <b />
        </div>
        <fieldset className={styles.w98ThemeList}>
          <legend>테마(T):</legend>
          <div className={styles.w98ThemeOptions}>
            {THEMES.map(([theme, letter, name]) => (
              <label key={theme} data-checked={draft === theme || undefined}>
                <input
                  type="radio"
                  name="w98-theme"
                  value={theme}
                  checked={draft === theme}
                  onChange={() => setDraft(theme)}
                />
                <span
                  className={styles.w98ThemeSwatch}
                  style={{ background: THEME_SWATCH[theme] }}
                />
                <span className={styles.w98ThemeNo}>시안 {letter}</span>
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <p className={styles.w98ThemeHint}>
          고른 테마는 <b>이 브라우저에만</b> 저장됩니다. 서버나 다른 관리자 화면에는 영향을 주지
          않습니다.
        </p>
      </div>
      <div className={styles.w98ThemeButtons}>
        <button
          className={styles.w98Button}
          type="button"
          onClick={() => {
            if (draft !== value) onApply(draft);
            onClose();
          }}
        >
          확인
        </button>
        <button className={styles.w98Button} type="button" onClick={onClose}>
          취소
        </button>
        <button
          className={styles.w98Button}
          type="button"
          disabled={draft === value}
          onClick={() => onApply(draft)}
        >
          적용(A)
        </button>
      </div>
    </div>
  );
}

export function OpsWin98Shell({
  tabs,
  theme,
  onTheme,
  accountName,
  signingOut,
  onSignOut,
  renderTab,
}: {
  tabs: ReadonlyArray<readonly [OpsTab, string]>;
  theme: OpsTheme;
  onTheme: (theme: OpsTheme) => void;
  accountName: string;
  signingOut: boolean;
  onSignOut: () => void;
  /** 메뉴 하나의 화면. open을 부르면 그 메뉴 창을 띄운다(개요의 바로 가기 등) */
  renderTab: (tab: OpsTab, open: (tab: OpsTab) => void) => ReactNode;
}) {
  const win = useWin98Windows('overview');
  const iconDrag = useIconDrag();
  const [themeOpen, setThemeOpen] = useState(false);
  const themeTrigger = useRef<HTMLButtonElement>(null);
  const closeTheme = useCallback(() => {
    setThemeOpen(false);
    themeTrigger.current?.focus();
  }, []);
  const labelOf = (value: OpsTab) => tabs.find(([tab]) => tab === value)?.[1] ?? '';
  const openTab = (value: OpsTab) => {
    win.open(value);
    // 새 창은 화면 위쪽에 뜨므로 맨 위로 올려 보여 준다
    window.scrollTo({ top: 0 });
  };
  const isOpen = (value: OpsTab) => win.windows.some((w) => w.tab === value);
  return (
    <div className={styles.w98Desktop} data-w98-desktop="" data-w98-shell="">
      <header className={styles.w98Topbar}>
        <a className={styles.w98TopBrand} href="/" aria-label="해줘 서비스 운영 홈">
          <OpsHeroCat size={24} label="" />
          <strong>해줘 (Haejwo) OPS v1.0</strong>
          <span>[KOR]</span>
        </a>
        <span className={styles.w98TopMenu}>
          <span aria-hidden="true">파일(F)</span>
          <Win98ViewMenu value={theme} onChange={onTheme} />
          <span aria-hidden="true">도구(T)</span>
          <span aria-hidden="true">도움말(H)</span>
        </span>
        <span className={styles.w98TopRight}>
          <span className={styles.w98Admin}>
            <LineIcon size={13}>
              <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
              <path d="M9 12l2 2 4-4" />
            </LineIcon>
            SERVICE ADMIN · {accountName}
          </span>
          <button
            className={styles.w98AccountButton}
            type="button"
            disabled={signingOut}
            onClick={onSignOut}
          >
            <LineIcon size={13}>
              <path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M10 16l-4-4 4-4M6 12h10" />
            </LineIcon>
            {signingOut ? '로그아웃 중…' : '로그아웃'}
          </button>
        </span>
      </header>
      <div className={styles.w98Dock}>
        <div
          className={styles.w98DockTabs}
          role="tablist"
          aria-label="서비스 운영 메뉴"
          aria-orientation="vertical"
        >
          {tabs.map(([value, name]) => (
            <button
              key={value}
              type="button"
              role="tab"
              className={styles.w98DockItem}
              aria-label={name}
              aria-selected={win.active === value}
              aria-controls={isOpen(value) ? `ops-panel-${value}` : undefined}
              title="누르면 창이 열립니다. 끌어서 아이콘 자리를 옮길 수 있습니다."
              style={
                {
                  '--w98-icon-dx': `${iconDrag.offsets[value]?.x ?? 0}px`,
                  '--w98-icon-dy': `${iconDrag.offsets[value]?.y ?? 0}px`,
                } as CSSProperties
              }
              {...iconDrag.handlersFor(value)}
              onClick={() => {
                if (iconDrag.consumeDragClick()) return;
                openTab(value);
              }}
            >
              {/* 바탕화면 아이콘: 그림(선택 시 남색 겹침) + 아래 흰 이름 */}
              <span className={styles.w98DeskPic}>
                <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
                  {DESK_ICONS[value]}
                </svg>
                <svg
                  className={styles.w98DeskTint}
                  width="32"
                  height="32"
                  viewBox="0 0 32 32"
                  aria-hidden="true"
                >
                  {DESK_ICONS[value]}
                </svg>
              </span>
              <span className={styles.w98DeskLabel}>{DOCK_LABELS[value]}</span>
            </button>
          ))}
        </div>
      </div>
      {/* 화면 테마: 업무 메뉴와 떨어진 왼쪽 아래 바탕화면 아이콘 → 테마 고르기 창 */}
      <div className={styles.w98ThemeIconWrap}>
        <button
          ref={themeTrigger}
          type="button"
          className={styles.w98DockItem}
          aria-haspopup="dialog"
          aria-expanded={themeOpen}
          data-on={themeOpen || undefined}
          title="누르면 테마 고르기 창이 열립니다. 끌어서 아이콘 자리를 옮길 수 있습니다."
          style={
            {
              '--w98-icon-dx': `${iconDrag.offsets.theme?.x ?? 0}px`,
              '--w98-icon-dy': `${iconDrag.offsets.theme?.y ?? 0}px`,
            } as CSSProperties
          }
          {...iconDrag.handlersFor('theme')}
          onClick={() => {
            if (iconDrag.consumeDragClick()) return;
            setThemeOpen((current) => !current);
          }}
        >
          <span className={styles.w98DeskPic}>
            <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
              {THEME_ICON}
            </svg>
            <svg
              className={styles.w98DeskTint}
              width="32"
              height="32"
              viewBox="0 0 32 32"
              aria-hidden="true"
            >
              {THEME_ICON}
            </svg>
          </span>
          <span className={styles.w98DeskLabel}>화면 테마</span>
        </button>
      </div>
      {themeOpen && <Win98ThemeDialog value={theme} onApply={onTheme} onClose={closeTheme} />}
      <div className={styles.w98Stack}>
        {win.windows.map((state) => (
          <Win98Window
            key={state.tab}
            state={state}
            label={labelOf(state.tab)}
            active={win.active === state.tab}
            onFocus={() => win.focus(state.tab)}
            onMinimize={() => win.minimize(state.tab)}
            onToggleMaximize={() => win.toggleMaximize(state.tab)}
            onClose={() => win.close(state.tab)}
          >
            {renderTab(state.tab, openTab)}
          </Win98Window>
        ))}
        {win.windows.length === 0 && (
          <p className={styles.w98Empty}>왼쪽 메뉴를 누르면 그 화면이 창으로 열립니다.</p>
        )}
      </div>
      <Win98Taskbar>
        {/* biome-ignore lint/a11y/useSemanticElements: 작업 표시줄 단추 묶음이라 fieldset이 아니라 role=group으로 묶는다 */}
        <span className={styles.w98Tasks} role="group" aria-label="열린 창">
          {win.windows.map((state) => {
            const label = labelOf(state.tab);
            const front = win.active === state.tab;
            // 작업 단추 + 오른쪽 × (창을 앞으로 꺼내지 않고 바로 닫는다)
            return (
              <span key={state.tab} className={styles.w98TaskItem} data-front={front || undefined}>
                <button
                  className={styles.w98TaskButton}
                  type="button"
                  aria-pressed={front}
                  title={front ? `${label} 창 숨기기` : `${label} 창 앞으로`}
                  onClick={() => (front ? win.minimize(state.tab) : win.focus(state.tab))}
                >
                  <LineIcon>{W98_ICONS[state.tab]}</LineIcon>
                  <span className={styles.w98TaskLabel}>{label}</span>
                </button>
                <button
                  className={styles.w98TaskClose}
                  type="button"
                  aria-label={`작업표시줄에서 ${label} 닫기`}
                  title={`${label} 닫기`}
                  onClick={() => win.close(state.tab)}
                >
                  ×
                </button>
              </span>
            );
          })}
        </span>
      </Win98Taskbar>
    </div>
  );
}

/** 팀 현황판에 보여 줄 최대 줄 수. 나머지는 팀 관리 창에서 본다 */
const BOARD_ROWS = 8;

/** 팀 현황판 줄 순서: 확인 필요(관리자 0명 활성) → 활성 → 삭제 대기 */
function boardRank(team: OpsTeam) {
  if (team.status === 'active' && team.active_admin_count === 0) return 0;
  return team.status === 'active' ? 1 : 2;
}

/** 팀 현황판 "진행 상황" 막대: 정상 · 관리자 지정 필요 · 삭제 예정 */
function TeamProgress({ team }: { team: OpsTeam }) {
  if (team.status === 'retired') {
    return (
      <span className={`${styles.w98Bar} ${styles.w98BarPurge}`}>
        삭제 {team.purge_due_at ? `${team.purge_due_at.slice(0, 10)} UTC` : '예정일 미정'}
      </span>
    );
  }
  if (team.active_admin_count === 0) {
    return <span className={`${styles.w98Bar} ${styles.w98BarNeed}`}>관리자 지정 필요</span>;
  }
  return <span className={`${styles.w98Bar} ${styles.w98BarOk}`}>정상</span>;
}

/**
 * 시안 10 개요(시안 7 배치): 1. 서비스 저장량(LCD 숫자 칸) · 2. 팀 현황판(표) · 3. 바로 가기 · 4. 권한 안내.
 * 숫자는 자동으로 바뀌지 않고, 새로고침을 눌러야 다시 조회한다.
 */
export function OpsWin98Overview({ onNavigate }: { onNavigate: (tab: OpsTab) => void }) {
  const teams = useAllOpsTeams();
  const usage = useOpsServiceUsage();
  const teamsLoading = teams.isPending || (teams.isFetching && !teams.isFetchingNextPage);
  const { items, totalCount } = teamListData(teams);
  const { activeCount, retiredCount, activeWithoutAdminCount } = summarizeTeams(items);
  const refreshing = teams.isFetching || usage.isFetching;
  const serviceUsage = usage.data?.scope === 'service' ? usage.data : undefined;
  const physical = serviceUsage?.physical;
  const rows = [...items].sort((first, second) => boardRank(first) - boardRank(second));
  const shown = rows.slice(0, BOARD_ROWS);

  return (
    <section className={styles.w98Overview} aria-label="서비스 운영 개요">
      <h1 className={styles.srOnly}>개요</h1>
      <p className={styles.w98Lede}>
        서버가 허용한 팀 관리와 집계만 조회합니다. 개인 업무 내용은 표시하지 않습니다.
      </p>

      <section className={styles.w98Box} aria-labelledby="w98-storage">
        <h2 id="w98-storage" className={styles.w98Legend}>
          1. 서비스 저장량 (자동 갱신 없음)
        </h2>
        <OpsQueryState query={usage}>
          {serviceUsage && physical && (
            <div className={styles.w98Lcds}>
              <div className={styles.w98Lcd}>
                <span>S3 PHYSICAL · 물리 저장량</span>
                {physical.status === 'available' ? (
                  <>
                    <strong>{formatOpsBytes(physical.bytes)}</strong>
                    <small>MEASURED {formatOpsDateTime(physical.as_of)}</small>
                  </>
                ) : (
                  <>
                    <strong className={styles.w98LcdAmber}>미확인</strong>
                    <small>측정 데이터 없음 · 0이 아닙니다</small>
                  </>
                )}
              </div>
              <div className={styles.w98Lcd}>
                <span>LOGICAL TOTAL · 논리 사용량</span>
                <strong>{formatOpsBytes(serviceUsage.storage.used_bytes)}</strong>
                <small>개인별 사용량 합계</small>
              </div>
              <div className={`${styles.w98Lcd} ${styles.w98LcdReserved}`}>
                <span>RESERVED · 예약 사용량</span>
                <strong>{formatOpsBytes(serviceUsage.storage.reserved_bytes)}</strong>
                <small>업로드 예약 · 별도 표시</small>
              </div>
              <div className={styles.w98Info}>
                <Win98Mascot tab="overview" size={60} />
                <p>
                  <strong>물리 용량 미확인일 때</strong>0 대신 &quot;미확인&quot;으로 표시합니다.
                  물리와 논리는 기준이 달라 더하지 않습니다.
                </p>
              </div>
            </div>
          )}
        </OpsQueryState>
        <div className={styles.w98BoxFoot}>
          <span />
          <button className={styles.w98Button} type="button" onClick={() => onNavigate('storage')}>
            저장량 창 열기 ▸
          </button>
        </div>
      </section>

      <section className={styles.w98Box} aria-labelledby="w98-teams">
        <h2 id="w98-teams" className={styles.w98Legend}>
          2. 팀 현황판 (불러온 {items.length.toLocaleString('ko-KR')}개
          {totalCount !== undefined ? ` / 전체 ${totalCount.toLocaleString('ko-KR')}개` : ''})
        </h2>
        <OpsQueryState query={{ ...teams, isPending: teamsLoading }}>
          <div className={styles.w98TableBox}>
            <table className={styles.w98Table}>
              <thead>
                <tr>
                  <th scope="col">팀 이름 · ID</th>
                  <th scope="col">상태</th>
                  <th scope="col">활성 구성원</th>
                  <th scope="col">팀 관리자</th>
                  <th scope="col">진행 상황</th>
                  <th scope="col">동작</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((team) => {
                  const needAdmin = team.status === 'active' && team.active_admin_count === 0;
                  return (
                    <tr key={team.id} data-attention={needAdmin ? '' : undefined}>
                      <td>
                        <strong>{team.name}</strong>{' '}
                        <span className={styles.w98Id}>{team.id.slice(0, 8)}</span>
                      </td>
                      <td>{team.status === 'active' ? '활성' : '삭제 대기'}</td>
                      <td>{team.status === 'active' ? `${team.active_member_count}명` : '-'}</td>
                      <td className={needAdmin ? styles.w98Danger : undefined}>
                        {team.status === 'active' ? `${team.active_admin_count}명` : '-'}
                      </td>
                      <td>
                        <TeamProgress team={team} />
                      </td>
                      <td>
                        <button
                          className={styles.w98Button}
                          type="button"
                          aria-label={`${team.name} ${needAdmin ? '관리자 지정' : '상세'}: 팀 관리 창 열기`}
                          onClick={() => onNavigate('teams')}
                        >
                          {needAdmin ? '관리자 지정' : '상세'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={6}>불러온 팀이 없습니다.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className={styles.w98BoxFoot}>
            <span className={styles.w98Summary}>
              활성 팀: <strong>{activeCount.toLocaleString('ko-KR')}개</strong>
              <span aria-hidden="true">|</span>
              삭제 대기: <strong>{retiredCount.toLocaleString('ko-KR')}개</strong>
              <span aria-hidden="true">|</span>
              관리자 0명:{' '}
              <strong className={activeWithoutAdminCount ? styles.w98Danger : undefined}>
                {activeWithoutAdminCount.toLocaleString('ko-KR')}개
              </strong>
              {rows.length > BOARD_ROWS && <small> · 위 {BOARD_ROWS}개만 표시</small>}
            </span>
            <span className={styles.w98BoxButtons}>
              {teams.hasNextPage && (
                <button
                  className={styles.w98Button}
                  type="button"
                  disabled={teams.isFetchingNextPage}
                  onClick={() => void teams.fetchNextPage()}
                >
                  {teams.isFetchingNextPage ? '불러오는 중…' : '팀 더 불러오기'}
                </button>
              )}
              <button
                className={styles.w98Button}
                type="button"
                onClick={() => onNavigate('teams')}
              >
                전체 팀 목록 ▸
              </button>
            </span>
          </div>
        </OpsQueryState>
      </section>

      <div className={styles.w98BoxRow}>
        <section className={styles.w98Box} aria-labelledby="w98-shortcuts">
          <h2 id="w98-shortcuts" className={styles.w98Legend}>
            3. 바로 가기
          </h2>
          <div className={styles.w98ShortcutRow}>
            {SHORTCUTS.map(([target, title]) => (
              <button
                key={target}
                className={styles.w98Button}
                type="button"
                onClick={() => onNavigate(target)}
              >
                {target === 'teams' ? '+ 새 팀 등록…' : `${title}…`}
              </button>
            ))}
          </div>
          <p className={styles.w98Hint}>AI 사용량은 사용자 1명 · UTC 최대 31일까지 조회합니다.</p>
        </section>
        <section className={styles.w98Box} aria-labelledby="w98-access">
          <h2 id="w98-access" className={styles.w98Legend}>
            4. 권한 안내
          </h2>
          <p className={styles.w98Notice98}>
            <LineIcon size={16}>
              <rect x="5" y="11" width="14" height="10" rx="1" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </LineIcon>
            <span>
              <strong>권한이 없으면(403)</strong> 이 창 대신 &quot;서비스 관리자 권한이
              없습니다&quot;가 표시됩니다.
            </span>
          </p>
          <p className={styles.w98Hint}>{AUDIT_TEXT}</p>
        </section>
      </div>

      <div className={styles.w98ActionBar}>
        <p className={styles.w98AsOf}>
          AS OF {serviceUsage ? formatOpsDateTime(serviceUsage.as_of) : '—'}
          <span className={styles.w98Ready}>
            {' '}
            ● {refreshing ? '조회 중' : usage.isError || teams.isError ? '조회 실패' : '조회 완료'}
          </span>
          <small>숫자는 자동으로 바뀌지 않습니다. 필요할 때만 새로고침합니다.</small>
        </p>
        <button
          className={styles.w98Refresh}
          type="button"
          aria-label={refreshing ? '새로고침 중…' : '개요 새로고침'}
          disabled={refreshing}
          onClick={() => void Promise.all([teams.refetch(), usage.refetch()])}
        >
          <LineIcon>
            <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
          </LineIcon>
          {refreshing ? '새로고침 중…' : '새로고침'}
        </button>
      </div>
    </section>
  );
}

/** 시안 10 로그인 창. 확인 중·로그인 전 모두 같은 창을 쓰고, 상태와 오류 안내를 창 안에 보여 준다. */
export function OpsWin98Login({
  checking = false,
  busy = false,
  notice,
  error,
  onSignIn,
}: {
  checking?: boolean;
  busy?: boolean;
  notice?: string;
  error?: string;
  onSignIn?: () => void;
}) {
  const keyIcon = (
    <>
      <circle cx="7" cy="12" r="4" />
      <path d="M11 12h10M18 12v3M21 12v2" />
    </>
  );
  return (
    <div className={`${styles.w98Desktop} ${styles.w98LoginDesktop}`} data-w98-desktop="">
      <main className={styles.w98LoginWrap}>
        <section className={styles.w98Dialog} aria-labelledby="w98-login-title">
          <div className={styles.w98Title}>
            <LineIcon size={15}>{keyIcon}</LineIcon>
            <span>해줘 — 서비스 운영 콘솔 로그인</span>
            <WindowButtons close />
          </div>
          <div className={styles.w98DialogBody}>
            <div className={styles.w98DialogHead}>
              <OpsHeroCat size={62} label="노트북 앞의 해줘 고양이" />
              <div>
                <h1 id="w98-login-title">해줘 서비스 운영 콘솔</h1>
                <p>
                  회원 앱과 분리된 서비스 운영자 전용 콘솔입니다. 권한을 주거나 빼는 기능은 이
                  화면에 없습니다.
                </p>
              </div>
              <span className={`${styles.w98Mascot} ${styles.w98MotionWave}`} aria-hidden="true">
                <OpsCat size={54} variant="wave" />
              </span>
            </div>
            {checking ? (
              <LoadingSkeleton variant="line" label="안전하게 운영 계정을 확인하고 있어요." />
            ) : (
              <button
                className={styles.w98LoginButton}
                type="button"
                disabled={busy}
                onClick={onSignIn}
              >
                <LineIcon size={15}>
                  <path d="M10 17l5-5-5-5M15 12H3M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" />
                </LineIcon>
                {busy ? 'Google 계정 연결 중…' : 'Google로 운영자 로그인'}
              </button>
            )}
            {notice && (
              <p className={styles.w98Notice} role="status">
                {notice}
              </p>
            )}
            {error && (
              <p className={styles.w98Error} role="alert">
                {error}
              </p>
            )}
            <div className={styles.w98LoginHelp}>
              <b>로그인 상태 및 오류 안내</b>
              <span>· 확인 중: 안전하게 운영 계정을 확인하고 있습니다.</span>
              <span>
                · 권한 없음: 이 계정에는 서비스 운영 권한이 없습니다. (접근 권한이 없습니다.)
              </span>
              <span>· 시간 초과: 로그인 확인 시간이 지났습니다.</span>
              <span>· 인증 실패: 인증을 완료하지 못했습니다. 잠시 뒤 다시 시도합니다.</span>
              <span>· 권한 회수: 서비스 운영 권한이 회수되었습니다.</span>
            </div>
            <p className={styles.w98AuditLine}>{AUDIT_TITLE}</p>
          </div>
        </section>
      </main>
      <Win98Taskbar>
        <span className={styles.w98Task} aria-hidden="true">
          <LineIcon>{keyIcon}</LineIcon>
          해줘 - 운영자 로그인
        </span>
      </Win98Taskbar>
    </div>
  );
}
