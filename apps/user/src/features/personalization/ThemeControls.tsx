'use client';
import Image from 'next/image';
import { type CSSProperties, type KeyboardEvent, useId, useState } from 'react';
import { presets, type ThemeName, useTheme } from '@/shared/theme/ThemeProvider';
import { usePersonalizationPreferences } from './Personalization';

/** T 다이얼 구슬이 손잡이 가운데에서 떨어진 거리(px)와, 반원 한 칸의 각도(13칸 = 180도) */
const RING = 36;
const SLOT = 180 / 12;

/** 구슬 위치: 13칸 반원(맨 위 → 왼쪽 → 맨 아래)의 가운데부터 채운다 */
function orbPosition(index: number, count: number) {
  const slot = 6 - (count - 1) / 2 + index;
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
      onMouseLeave={() => setOpen(false)}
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
              <Image src={preset.shot} alt="" width={110} height={68} unoptimized />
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
    <a className="hz-icon" href="/theme" title="테마" aria-current={current ? 'page' : undefined}>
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
                alt=""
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
