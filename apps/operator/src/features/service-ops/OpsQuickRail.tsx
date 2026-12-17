'use client';

import type { ReactNode } from 'react';
import type { OpsLayout } from './OpsLayout';
import type { OpsTheme } from './OpsTheme';
import styles from './service-ops.module.css';

/**
 * 테마 전환 오른쪽 고정 줄(검정, 단순하게). 모든 테마(Win98 포함)가 같이 쓴다. 이름만 보여 주고 번호는 보이지 않는다.
 * 평소에는 작은 검정 세로 알약 안에 아이콘(테마, 시안 2면 배치도)만 보이고 위아래로 천천히 떠 있다.
 * 아이콘에 마우스를 올리거나 키보드로 들어가면 그 줄이 왼쪽으로 펼쳐져 고를 수 있는 값이 나온다.
 * 로그인·로그아웃은 위쪽 간유리 막대 오른쪽 끝에 있다.
 * 테마·레이아웃 값과 저장 방식은 OpsThemeSwitch·OpsLayoutSwitch와 같다(이 브라우저에만 저장).
 */

/** [테마, 짧은 이름, 설명, 아이콘 색(바탕 --b-bg, 메뉴 --b-side)] — service-ops.module.css 테마 색과 같은 값 */
export const QUICK_THEMES = [
  ['2', '2', '모노톤', '#f4f4f4', '#9b5cf0'],
  ['3', '3', '웜 대시보드', '#f3ede4', '#4e4741'],
  ['6', '6', '에디토리얼 크림', '#fdfbf5', '#191919'],
  ['5-2', '5-2', '보드 · 크림 청록', '#82aaad', '#323840'],
  ['5-3', '5-3', '보드 · 블랙 딥그린', '#b6b9ec', '#0b0909'],
  ['5-7', '5-7', '보드 · 스카이 오렌지', '#b2d5fb', '#ff8946'],
  ['10', '10', 'Win98 운영 콘솔', '#008080', '#000080'],
  ['11', '11', 'Pulse 메시', '#eef0f6', '#2507e5'],
  ['12', '12', 'Pulse 글래스', '#eef0f6', '#5b5fe0'],
  ['13', '13', 'Pulse 블랙', '#05060f', '#8b5cf6'],
] as const satisfies readonly (readonly [OpsTheme, string, string, string, string])[];

/** [레이아웃, 글자, 이름, 아이콘(화면 틀 안의 선)] — 글자 대신 배치 모양 아이콘으로 보여 준다 */
export const QUICK_LAYOUTS = [
  ['a', 'A', '가운데 정렬', 'M9 5v14'],
  ['b', 'B', '위쪽 메뉴', 'M4 9.5h16'],
  ['d', 'D', '오른쪽 패널', 'M9 5v14M15.5 5v14'],
] as const satisfies readonly (readonly [OpsLayout, string, string, string])[];

export function LineIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      width="16"
      height="16"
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

/** 한 줄: 왼쪽으로 펼쳐지는 선택지 + 늘 보이는 아이콘 */
function QuickRow({
  name,
  icon,
  children,
}: {
  name: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: 펼침 메뉴 묶음이라 fieldset이 아니라 role=group으로 묶는다
    <div className={styles.quickRow} role="group" aria-label={name}>
      <div className={styles.quickFlyout}>{children}</div>
      <span className={styles.quickHandle} aria-hidden="true">
        {icon}
      </span>
    </div>
  );
}

export function OpsQuickRail({
  theme,
  onTheme,
  layout,
  onLayout,
}: {
  theme: OpsTheme;
  onTheme: (theme: OpsTheme) => void;
  /** 배치(A·B·D)를 고를 수 있는 시안 2에서만 넘긴다. 없으면 테마 줄만 보인다 */
  layout?: OpsLayout;
  onLayout?: (layout: OpsLayout) => void;
}) {
  return (
    <nav className={styles.quickRail} aria-label={onLayout ? '화면 테마와 배치' : '화면 테마'}>
      <QuickRow
        name="테마"
        icon={
          <LineIcon>
            <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-1.2-1-1.6-1-2.6 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z" />
            <circle cx="7.5" cy="11" r="1" />
            <circle cx="10" cy="7" r="1" />
            <circle cx="14.5" cy="7" r="1" />
          </LineIcon>
        }
      >
        {QUICK_THEMES.map(([value, , name, base, point]) => (
          <button
            key={value}
            type="button"
            className={styles.quickOption}
            aria-pressed={theme === value}
            aria-label={name}
            title={name}
            onClick={() => onTheme(value)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill={base} />
              <path d="M12 2a10 10 0 0 1 0 20z" fill={point} />
            </svg>
          </button>
        ))}
      </QuickRow>
      {onLayout && (
        <QuickRow
          name="배치"
          icon={
            <LineIcon>
              <rect x="3" y="4" width="18" height="16" rx="2.5" />
              <path d="M3 9h18M9 9v11" />
            </LineIcon>
          }
        >
          {QUICK_LAYOUTS.map(([value, , name, line]) => (
            <button
              key={value}
              type="button"
              className={styles.quickOption}
              aria-pressed={layout === value}
              aria-label={`배치 · ${name}`}
              title={name}
              onClick={() => onLayout(value)}
            >
              <LineIcon>
                <rect x="4" y="5" width="16" height="14" rx="2" />
                <path d={line} />
              </LineIcon>
            </button>
          ))}
        </QuickRow>
      )}
    </nav>
  );
}
