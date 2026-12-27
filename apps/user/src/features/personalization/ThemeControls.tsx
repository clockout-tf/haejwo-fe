'use client';
import Image from 'next/image';
import {
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
  useId,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { presets, type ThemeName, useTheme } from '@/shared/theme/ThemeProvider';
import { usePersonalizationPreferences } from './Personalization';

/** T 다이얼 구슬이 손잡이 가운데에서 떨어진 거리(px)와, 반원 한 칸의 각도(13칸 = 180도) */
const RING = 42;
const SLOT = 19;

/** 구슬 위치: 반원(맨 위 → 왼쪽 → 맨 아래)의 가운데(왼쪽)부터 한 칸(SLOT도)씩 벌려 채운다 */
function orbPosition(index: number, count: number) {
  const slot = 90 / SLOT - (count - 1) / 2 + index;
  const angle = (slot * SLOT * Math.PI) / 180;
  return { x: -Math.sin(angle) * RING, y: -Math.cos(angle) * RING };
}

/**
 * T 다이얼: 화면 오른쪽 가운데의 흑백 손잡이. 마우스를 올리거나 키보드로 들어오면
 * 테마 구슬이 왼쪽 반원으로 펼쳐지고, 구슬에 머물면 미리보기 카드가 보인다.
 * 구슬은 진짜 선택 단추(라디오)라서 Tab으로 들어와 방향키로 고르고, Esc로 닫는다.
 */
export function ThemeDial({ userId }: { userId: string }) {
  const { theme, setTheme } = useTheme();
  const { update } = usePersonalizationPreferences(userId);
  const [open, setOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  /** 마지막으로 마우스를 올린 구슬: 그 미리보기 카드를 띄워 두어, 카드로 옮겨 가 눌러도 고를 수 있게 한다 */
  const [preview, setPreview] = useState<ThemeName | null>(null);
  const name = useId();
  const items = Object.entries(presets) as [ThemeName, (typeof presets)[ThemeName]][];
  function choose(id: ThemeName) {
    setTheme(id);
    update({ theme: id });
    setAnnouncement(`${presets[id].label} 테마를 적용했습니다.`);
  }
  function onKeyDown(event: KeyboardEvent<HTMLFieldSetElement>) {
    if (event.key !== 'Escape') return;
    setOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
  }
  return (
    <fieldset
      className="hz-dial"
      data-open={open || undefined}
      onKeyDown={onKeyDown}
      onMouseLeave={() => {
        setOpen(false);
        setPreview(null);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <legend className="visually-hidden">화면 테마</legend>
      <span className="hz-dial-knob" aria-hidden="true">
        <b>T</b>
      </span>
      {items.map(([id, preset], index) => {
        const { x, y } = orbPosition(index, items.length);
        return (
          <label
            key={id}
            className="hz-dial-orb"
            data-preview={preview === id || undefined}
            onMouseEnter={() => setPreview(id)}
            style={
              {
                '--x': `${x.toFixed(1)}px`,
                '--y': `${y.toFixed(1)}px`,
                '--dot': preset.dot,
              } as CSSProperties
            }
          >
            <input
              type="radio"
              name={name}
              value={id}
              checked={id === theme}
              aria-describedby={`${name}-${id}`}
              onChange={() => {
                setOpen(true);
                choose(id);
              }}
            />
            <span className="visually-hidden">{preset.label} 테마</span>
            <span className="hz-dial-card" aria-hidden="true">
              <Image
                src={preset.shot}
                alt={`${preset.label} 테마 미리보기`}
                title={`${preset.label} 테마 미리보기`}
                width={110}
                height={68}
                unoptimized
              />
              <b>{preset.label}</b>
              <small id={`${name}-${id}`}>{preset.description}</small>
            </span>
          </label>
        );
      })}
      <span className="visually-hidden" aria-live="polite">
        {announcement}
      </span>
    </fieldset>
  );
}

/** 위쪽 도구 줄의 테마 단추: 테마 페이지(/theme)로 간다. */
export function ThemePageLink({ current }: { current: boolean }) {
  return (
    <a
      className="hz-icon"
      href="/theme"
      data-tip="테마"
      aria-current={current ? 'page' : undefined}
    >
      <span className="visually-hidden">테마</span>
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.4-9-7.4z" />
        <circle cx="7.5" cy="11" r="1" fill="currentColor" />
        <circle cx="10" cy="7" r="1" fill="currentColor" />
        <circle cx="15" cy="7.5" r="1" fill="currentColor" />
      </svg>
    </a>
  );
}

/**
 * 테마 페이지: 시안 테마를 카드(화면 그림 + 이름 + 한 줄 설명)로 보여 주고 고르면 바로 바꾼다.
 * 바이올렛(시안 1)과 하늘·주황(시안 5)이 있고, 시안 테마가 승인되면 presets에 하나씩 더한다.
 * 고른 값은 이 기기(localStorage)에만 저장된다. 서버에는 화면 테마 저장 기능이 없다.
 */
export function ThemePage({ userId }: { userId: string }) {
  const { theme, setTheme } = useTheme();
  const { update } = usePersonalizationPreferences(userId);
  const [announcement, setAnnouncement] = useState('');
  const name = useId();
  const items = Object.entries(presets) as [ThemeName, (typeof presets)[ThemeName]][];
  return (
    <main className="workspace hz-theme-page">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">내 공간</p>
          <h1>테마</h1>
          <p className="muted">업무 화면의 색을 고릅니다. 고른 테마는 이 기기에만 저장돼요.</p>
        </div>
      </div>
      <p className="hz-theme-tip">
        <span className="hz-theme-tip-mark" aria-hidden="true">
          T
        </span>
        <span>
          오른쪽 벽의 <strong>T 동그라미</strong>에 마우스를 올리면 테마 색 원이 펼쳐져요. 이
          페이지에 오지 않아도 어느 화면에서든 바로 바꿀 수 있어요.
        </span>
      </p>
      <fieldset className="hz-theme-grid">
        <legend className="visually-hidden">화면 테마 목록</legend>
        {items.map(([id, preset]) => {
          const selected = id === theme;
          return (
            <label key={id} className="hz-theme-card" data-selected={selected || undefined}>
              <input
                type="radio"
                name={name}
                value={id}
                checked={selected}
                aria-labelledby={`${name}-${id}-name`}
                aria-describedby={`${name}-${id}`}
                onChange={() => {
                  setTheme(id);
                  update({ theme: id });
                  setAnnouncement(`${preset.label} 테마를 적용했습니다.`);
                }}
              />
              <Image
                src={preset.shot}
                alt={`${preset.label} 테마 미리보기`}
                title={`${preset.label} 테마 미리보기`}
                width={320}
                height={198}
                loading="eager"
                unoptimized
              />
              <span className="hz-theme-name">
                <strong id={`${name}-${id}-name`}>{preset.label}</strong>
                {selected && <span className="hz-theme-badge">사용 중</span>}
              </span>
              <small id={`${name}-${id}`}>{preset.description}</small>
            </label>
          );
        })}
      </fieldset>
      <span className="visually-hidden" aria-live="polite">
        {announcement}
      </span>
    </main>
  );
}

/** '화면 테마' 바탕화면 아이콘 그림(팔레트 + 붓). 서비스 관리자 Win98 운영 콘솔과 같은 그림 */
function PaletteIcon({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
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
    </svg>
  );
}

/**
 * Win98 바탕화면의 '화면 테마' 단추와 '화면 테마 등록 정보' 창(서비스 관리자 Win98 운영 콘솔과 같은 모양).
 * - variant 'icon': 바탕화면 아이콘(남보라). iconRef·iconStyle로 끌어 옮길 수 있다(옮긴 자리는 AuthFeature가 저장).
 * - variant 'menu': 왼쪽 트리 메뉴 맨 아래 항목(청록).
 * 목록에서 고르면 모니터 안 캡처 화면만 바뀌고, [확인]·[적용(A)]을 눌러야 실제로 바뀐다. [취소]·×·Esc는 그냥 닫는다.
 * 고른 테마는 T 다이얼·테마 페이지와 같이 이 기기에만 저장된다.
 */
export function DesktopThemeIcon({
  userId,
  variant = 'icon',
  iconRef,
  iconStyle,
  compact = false,
}: {
  userId: string;
  variant?: 'icon' | 'menu';
  iconRef?: RefObject<HTMLButtonElement | null>;
  iconStyle?: CSSProperties;
  /** 접은 트리 메뉴: 글자는 숨기고 그림만 */
  compact?: boolean;
}) {
  const { theme, setTheme } = useTheme();
  const { update } = usePersonalizationPreferences(userId);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ThemeName>(theme);
  const name = useId();
  const pressed = useRef<{ x: number; y: number } | null>(null);
  const items = Object.entries(presets) as [ThemeName, (typeof presets)[ThemeName]][];
  function apply(next: ThemeName) {
    setTheme(next);
    update({ theme: next });
  }
  function close() {
    setOpen(false);
    document.getElementById(`${name}-icon`)?.focus();
  }
  const dialog = (
    <div
      className="hz-w98-theme-dialog"
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${name}-title`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
    >
      <div className="hz-w98-theme-title">
        <PaletteIcon size={16} />
        <span id={`${name}-title`}>화면 테마 등록 정보</span>
        <button type="button" aria-label="화면 테마 창 닫기" onClick={close}>
          ×
        </button>
      </div>
      <div className="hz-w98-theme-body">
        <div className="hz-w98-theme-monitor">
          <div style={{ background: presets[draft].dot }}>
            <Image
              key={draft}
              src={presets[draft].shot}
              alt={`${presets[draft].label} 테마 미리보기 화면`}
              width={164}
              height={94}
            />
          </div>
          <i aria-hidden="true" />
          <b aria-hidden="true" />
        </div>
        <fieldset className="hz-w98-theme-list">
          <legend>테마(T):</legend>
          <div>
            {items.map(([id, preset]) => (
              <label key={id} data-checked={draft === id || undefined}>
                <input
                  type="radio"
                  name={`${name}-theme`}
                  value={id}
                  checked={draft === id}
                  // biome-ignore lint/a11y/noAutofocus: 창이 열리면 지금 고른 테마 줄에 초점을 둔다
                  autoFocus={draft === id}
                  onChange={() => setDraft(id)}
                />
                <span className="hz-w98-theme-swatch" style={{ background: preset.dot }} />
                {preset.label}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="hz-w98-theme-hint">
          고른 테마는 <b>이 기기에만</b> 저장돼요. 다른 기기나 다른 사람 화면에는 바뀌지 않아요.
        </p>
      </div>
      <div className="hz-w98-theme-buttons">
        <button
          type="button"
          onClick={() => {
            if (draft !== theme) apply(draft);
            close();
          }}
        >
          확인
        </button>
        <button type="button" onClick={close}>
          취소
        </button>
        <button type="button" disabled={draft === theme} onClick={() => apply(draft)}>
          적용(A)
        </button>
      </div>
    </div>
  );
  return (
    <>
      <button
        id={`${name}-icon`}
        ref={iconRef}
        type="button"
        className={
          variant === 'menu' ? 'hz-link hz-w98-theme-link' : 'hz-w98-theme-icon hz-win-drag'
        }
        style={variant === 'icon' ? iconStyle : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-on={open || undefined}
        title={
          variant === 'menu'
            ? compact
              ? '화면 테마'
              : '누르면 테마 고르기 창이 열려요'
            : '누르면 테마 고르기 창이 열려요. 끌어서 옮길 수 있어요'
        }
        onPointerDown={(event) => {
          pressed.current = { x: event.clientX, y: event.clientY };
        }}
        onClick={(event) => {
          // 끌어서 옮긴 뒤 손을 뗀 것은 누른 것으로 보지 않는다
          const start = pressed.current;
          pressed.current = null;
          if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4) return;
          setDraft(theme);
          setOpen((current) => !current);
        }}
      >
        {variant === 'menu' ? (
          <>
            <PaletteIcon size={16} />
            <span className="hz-link-label">화면 테마</span>
          </>
        ) : (
          <span className="hz-wander">
            <PaletteIcon />
            <span className="hz-w98-theme-label">화면 테마</span>
          </span>
        )}
      </button>
      {open && (typeof document === 'undefined' ? dialog : createPortal(dialog, document.body))}
    </>
  );
}
