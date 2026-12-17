'use client';

import { type CSSProperties, type ReactNode, useState } from 'react';
import type { OpsLayout } from './OpsLayout';
import { LineIcon, QUICK_LAYOUTS, QUICK_THEMES } from './OpsQuickRail';
import type { OpsTheme } from './OpsTheme';
import s from './ops-theme-picker.module.css';

/**
 * 테마 버튼(모든 테마 · 모든 메뉴 화면). 지금은 모두 다이얼을 쓴다(12-16). 부채도 남겨 둠.
 * 사용자가 고른 두 가지만 남김(12-16): 테마마다 둘 중 하나가 보인다.
 * - fan: 부채(오른쪽 아래 흑백 카드 "THEMA"가 부채처럼 펼침, 모노톤 카드 안에 배치 A·B·D)
 * - dial: 다이얼(흑백 손잡이 "T", 둥둥 · 작은 컬러 원이 왼쪽 반원으로 퍼짐)
 * 항목에 마우스를 올리면 그 테마 화면 일부 그림 + 이름 + 한 줄 설명(미리보기 카드)이 뜬다.
 */
type PickerKind = 'fan' | 'dial';

/** 테마마다 어느 버튼을 쓸지. 다이얼이 마음에 든다고 해서(12-16) 모두 다이얼. 부채로 돌리려면 여기만 바꾸면 된다 */
const PICKER_BY_THEME: Record<OpsTheme, PickerKind> = {
  '2': 'dial',
  '3': 'dial',
  '6': 'dial',
  '5-2': 'dial',
  '5-3': 'dial',
  '5-7': 'dial',
  '10': 'dial',
  '11': 'dial',
  '12': 'dial',
  '13': 'dial',
};

type PickerProps = {
  theme: OpsTheme;
  onTheme: (theme: OpsTheme) => void;
  /** 배치(A·B·D). 부채에서 모노톤 카드가 보일 때 그 카드 안에 아이콘으로 나온다 */
  layout?: OpsLayout;
  onLayout?: (layout: OpsLayout) => void;
};

type ThemeRow = (typeof QUICK_THEMES)[number];

function current(theme: OpsTheme) {
  const index = QUICK_THEMES.findIndex(([value]) => value === theme);
  return { index, row: QUICK_THEMES[index] };
}

/** 테마마다 화면 일부를 찍은 작은 그림(ops-theme-picker.module.css의 .p…)과 한 줄 설명 */
export const PREVIEW: Record<OpsTheme, readonly [string, string]> = {
  '2': [s.p2, '흰 바탕 · 보라 포인트의 차분한 기본 화면'],
  '3': [s.p3, '갈색 메뉴 · 숫자를 색 카드로 크게'],
  '6': [s.p6, '크림 종이 · 위 메뉴 · 잡지처럼 가운데 정렬'],
  '5-2': [s.p5_2, '굵은 선 보드 · 크림과 청록'],
  '5-3': [s.p5_3, '굵은 선 보드 · 블랙과 딥그린'],
  '5-7': [s.p5_7, '굵은 선 보드 · 하늘색과 주황'],
  '10': [s.p10, '옛 윈도우 창 · 작업표시줄 모양'],
  '11': [s.p11, '빛 번짐 배경 · 큰 저장량 카드'],
  '12': [s.p12, '유리 카드 · 연회색 바탕'],
  '13': [s.p13, '검정 바탕 · 보라 빛'],
};

/** 부채 i번째 카드 색: 밝은 회색 → 검정(흑백)과 그 위 글자색 */
function grey(i: number): CSSProperties {
  const light = 96 - i * 6.5;
  return {
    '--g': `hsl(0 0% ${light}%)`,
    '--gi': light > 55 ? '#191919' : '#fafafa',
    '--i': i,
  } as CSSProperties;
}

/** 마우스를 올린(없으면 지금) 테마의 작은 화면 그림 + 이름 + 설명 */
function PreviewCard({
  item,
  className,
  children,
}: {
  item: ThemeRow;
  className: string;
  children?: ReactNode;
}) {
  const [shot, note] = PREVIEW[item[0]];
  return (
    <span className={`${s.preview} ${className}`}>
      <span className={`${s.previewShot} ${shot}`} aria-hidden="true" />
      <b className={s.previewName} aria-hidden="true">
        {item[2]}
      </b>
      <span className={s.previewNote} aria-hidden="true">
        {note}
      </span>
      {children}
    </span>
  );
}

/** 모노톤 카드가 보일 때 카드 안에 나오는 배치(A·B·D) 아이콘. 누르면 그 배치로 바꾸고, 다른 테마였으면 모노톤으로도 바꾼다 */
function MonoLayouts({
  theme,
  onTheme,
  layout,
  onLayout,
}: {
  theme: OpsTheme;
  onTheme: (theme: OpsTheme) => void;
  layout: OpsLayout;
  onLayout: (layout: OpsLayout) => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: 배치 버튼 묶음이라 fieldset이 아니라 role=group으로 묶는다
    <span className={s.cardLayouts} role="group" aria-label="모노톤 배치">
      {QUICK_LAYOUTS.map(([value, , name, line]) => (
        <button
          key={value}
          type="button"
          className={s.layoutButton}
          aria-pressed={theme === '2' && layout === value}
          aria-label={`모노톤 배치 · ${name}`}
          title={name}
          onClick={() => {
            onLayout(value);
            if (theme !== '2') onTheme('2');
          }}
        >
          <LineIcon>
            <rect x="4" y="5" width="16" height="14" rx="2" />
            <path d={line} />
          </LineIcon>
        </button>
      ))}
    </span>
  );
}

/* ───── 부채(남보라 → 진한 남보라 카드 · THEMA) ───── */
function FanPicker({ theme, onTheme, layout, onLayout }: PickerProps) {
  const [hover, setHover] = useState<number | null>(null);
  const { index: selected } = current(theme);
  const shown = QUICK_THEMES[hover ?? selected];
  return (
    <nav className={s.fan} aria-label="화면 테마" onMouseLeave={() => setHover(null)}>
      <PreviewCard item={shown} className={s.fanCard}>
        {shown[0] === '2' && layout && onLayout && (
          <MonoLayouts theme={theme} onTheme={onTheme} layout={layout} onLayout={onLayout} />
        )}
      </PreviewCard>
      {QUICK_THEMES.map((item, i) => {
        const stack = item[0] === theme ? 0 : Math.min(i < selected ? i + 1 : i, 3);
        return (
          <button
            key={item[0]}
            type="button"
            className={s.chip}
            style={
              { ...grey(i), '--k': stack, '--z': item[0] === theme ? 30 : 13 - i } as CSSProperties
            }
            aria-pressed={item[0] === theme}
            aria-label={item[2]}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onClick={() => onTheme(item[0])}
          >
            <span className={s.chipWord} aria-hidden="true">
              THEMA
            </span>
          </button>
        );
      })}
    </nav>
  );
}

/** 다이얼 구슬 색: 테마마다 대표 색 하나(반반 색이면 검정 반쪽이 많아서 한 색으로 칠한다) */
const DOT: Record<OpsTheme, string> = {
  '2': '#9b5cf0',
  '3': '#e2663a',
  '6': '#d8c9a3',
  '5-2': '#82aaad',
  '5-3': '#3d6b52',
  '5-7': '#ff8946',
  '10': '#008080',
  '11': '#2507e5',
  '12': '#5b5fe0',
  '13': '#8b5cf6',
};

/** 다이얼 구슬이 손잡이 가운데에서 떨어진 거리(px). 구슬(6px) 13개가 반원에 늘어서는 간격 */
const RING = 36;

/* ───── 다이얼(흑백 손잡이 T · 펼치면 작은 컬러 구슬) ───── */
function DialPicker({ theme, onTheme, layout, onLayout }: PickerProps) {
  const [hover, setHover] = useState<number | null>(null);
  const { index: selected } = current(theme);
  const count = QUICK_THEMES.length;
  const wheel = QUICK_THEMES.map(
    (_, i) => `hsl(0 0% ${96 - i * 6.5}%) ${(i / count) * 360}deg ${((i + 1) / count) * 360}deg`,
  ).join(',');
  return (
    <nav
      className={s.dial}
      aria-label="화면 테마"
      style={
        {
          '--wheel': `conic-gradient(${wheel})`,
          '--turn': `${(-selected / count) * 360 - 90}deg`,
        } as CSSProperties
      }
      onMouseLeave={() => setHover(null)}
    >
      <span className={s.knob} aria-hidden="true">
        <span className={s.knobLetter}>T</span>
      </span>
      {QUICK_THEMES.map((item, i) => {
        // T 손잡이 왼쪽에 바짝 붙은 반원(반지름 RING): 맨 위 → 왼쪽 → 맨 아래
        const angle = ((90 + (i * 180) / (count - 1)) * Math.PI) / 180;
        return (
          <button
            key={item[0]}
            type="button"
            className={s.orb}
            style={
              {
                '--i': i,
                '--dot': DOT[item[0]],
                '--x': `${(Math.cos(angle) * RING).toFixed(1)}px`,
                '--y': `${(-Math.sin(angle) * RING).toFixed(1)}px`,
              } as CSSProperties
            }
            aria-pressed={item[0] === theme}
            aria-label={item[2]}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onClick={() => onTheme(item[0])}
          />
        );
      })}
      <PreviewCard item={QUICK_THEMES[hover ?? selected]} className={s.dialCard}>
        {QUICK_THEMES[hover ?? selected][0] === '2' && layout && onLayout && (
          <MonoLayouts theme={theme} onTheme={onTheme} layout={layout} onLayout={onLayout} />
        )}
      </PreviewCard>
    </nav>
  );
}

export function OpsThemePicker({ layout, onLayout, ...props }: PickerProps) {
  if (PICKER_BY_THEME[props.theme] === 'dial')
    return <DialPicker {...props} layout={layout} onLayout={onLayout} />;
  return <FanPicker {...props} layout={layout} onLayout={onLayout} />;
}
