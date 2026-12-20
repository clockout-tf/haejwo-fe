'use client';

import type { OpsLayout } from './OpsLayout';
import { QUICK_LAYOUTS, QUICK_THEMES } from './OpsQuickRail';
import type { OpsTheme } from './OpsTheme';
import { PREVIEW } from './OpsThemePicker';
import s from './ops-theme-page.module.css';

/** 모노톤은 배치마다 화면이 달라 카드를 따로 둔다: [배치, 미리보기 그림 클래스, 한 줄 설명] */
const MONO_LAYOUTS: Record<OpsLayout, readonly [string, string]> = {
  a: [s.p2a, '왼쪽 메뉴 · 본문 옆에 바로 가기 칸'],
  b: [s.p2b, '위쪽 유리 메뉴 막대 · 본문을 넓게'],
  d: [s.p2d, '왼쪽 메뉴 · 오른쪽에 달력과 바로 가기 패널'],
};

type Entry = {
  key: string;
  name: string;
  shot: string;
  note: string;
  selected: boolean;
  pick: () => void;
};

/**
 * 테마 페이지(메뉴 '테마', 12-16 · 지금은 모노톤 틀에서만 보임).
 * 테마를 카드(화면 일부 그림 + 이름 + 한 줄 설명)로 보여 주고, 누르면 그 테마로 바꾼다.
 * 모노톤은 배치(가운데 정렬 · 위쪽 메뉴 · 오른쪽 패널)마다 카드를 따로 둔다.
 * 고른 값은 이 브라우저(localStorage)에만 저장된다(useOpsTheme · useOpsLayout).
 */
export function OpsThemePage({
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
  const entries: Entry[] = QUICK_THEMES.flatMap(([value, , name]): Entry[] => {
    if (value === '2') {
      return QUICK_LAYOUTS.map(([lay, , layName]) => {
        const [shot, note] = MONO_LAYOUTS[lay];
        return {
          key: `2-${lay}`,
          name: `${name} · ${layName}`,
          shot,
          note,
          selected: theme === '2' && layout === lay,
          pick: () => {
            onLayout(lay);
            if (theme !== '2') onTheme('2');
          },
        };
      });
    }
    const [shot, note] = PREVIEW[value];
    return [
      { key: value, name, shot, note, selected: theme === value, pick: () => onTheme(value) },
    ];
  });

  return (
    <>
      <p className={s.dialTip}>
        <span className={s.dialMark} aria-hidden="true">
          T
        </span>
        <span>
          오른쪽 벽의 <strong>T 동그라미</strong>에 마우스를 올리면 테마 색 원이 펼쳐집니다. 이
          페이지에 오지 않아도 어느 화면에서든 원을 눌러 바로 바꿀 수 있습니다.
        </span>
      </p>
      <ul className={s.grid} aria-label="화면 테마 목록">
        {entries.map((entry) => (
          <li key={entry.key} className={s.card} data-selected={entry.selected ? '' : undefined}>
            <button
              type="button"
              className={s.pick}
              aria-pressed={entry.selected}
              onClick={entry.pick}
            >
              <span className={`${s.shot} ${entry.shot}`} aria-hidden="true" />
              <span className={s.nameRow}>
                <strong className={s.name}>{entry.name}</strong>
                {entry.selected && <span className={s.badge}>사용 중</span>}
              </span>
              <span className={s.note}>{entry.note}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
