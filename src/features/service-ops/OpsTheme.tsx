'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import styles from './service-ops.module.css';

/**
 * 운영 콘솔 테마(시안).
 * '2': 모노톤 에디토리얼(기본, 레이아웃 A·B·D 선택 가능)
 * '5-1' ~ '5-6': 네오 브루탈 보드(화면 전체 사용, 자기 배치를 씀). 배치는 같고 색만 다르다.
 * 색 값은 service-ops.module.css의 .shell[data-ops-color="5-x"] 묶음에 있다.
 */
export type OpsTheme = '2' | '5-1' | '5-2' | '5-3' | '5-4' | '5-5' | '5-6';

const THEMES = [
  ['2', '2', '모노톤'],
  ['5-1', '5-1', '보드 · 라벤더 블랙'],
  ['5-2', '5-2', '보드 · 크림 청록'],
  ['5-3', '5-3', '보드 · 블랙 딥그린'],
  ['5-4', '5-4', '보드 · 벽돌 샌드'],
  ['5-5', '5-5', '보드 · 포레스트 모스'],
  ['5-6', '5-6', '보드 · 아이보리 네이비'],
] as const satisfies readonly (readonly [OpsTheme, string, string])[];

const STORAGE_KEY = 'haejwo-ops-theme';

function isOpsTheme(value: unknown): value is OpsTheme {
  return THEMES.some(([theme]) => theme === value);
}

/** 보드 계열 테마인지(시안 5와 색 변형) */
export function isBoardTheme(theme: OpsTheme) {
  return theme !== '2';
}

/** 화면 안쪽 부품(날짜 입력 등)이 지금 테마를 알 수 있게 ServiceOps가 내려 준다. */
export const OpsThemeContext = createContext<OpsTheme>('2');

export function useOpsThemeValue() {
  return useContext(OpsThemeContext);
}

/** 고른 테마를 이 브라우저에만 기억한다. 서버나 다른 관리자 화면에는 영향을 주지 않는다. */
export function useOpsTheme() {
  const [theme, setTheme] = useState<OpsTheme>('2');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isOpsTheme(saved)) setTheme(saved);
    } catch {
      // 저장소를 쓸 수 없는 브라우저에서는 기본 테마(2)를 쓴다.
    }
  }, []);

  function choose(next: OpsTheme) {
    setTheme(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 저장하지 못해도 지금 화면에서는 바뀐 테마를 쓴다.
    }
  }

  return [theme, choose] as const;
}

export function OpsThemeSwitch({
  value,
  onChange,
}: {
  value: OpsTheme;
  onChange: (theme: OpsTheme) => void;
}) {
  return (
    <fieldset className={styles.layoutSwitch}>
      <legend className={styles.srOnly}>화면 테마</legend>
      <span className={styles.mono} aria-hidden="true">
        Theme
      </span>
      <div>
        {THEMES.map(([theme, letter, name]) => (
          <button
            key={theme}
            type="button"
            className={`${value === theme ? styles.layoutOn : styles.layoutOption} ${styles.wideOption}`}
            aria-pressed={value === theme}
            aria-label={`시안 ${letter} ${name}`}
            title={`시안 ${letter} · ${name}`}
            onClick={() => onChange(theme)}
          >
            {letter}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
