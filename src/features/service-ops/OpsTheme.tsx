'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import styles from './service-ops.module.css';

/**
 * 운영 콘솔 테마(시안).
 * '2': 모노톤 에디토리얼(기본, 레이아웃 A·B·D 선택 가능)
 * '5-2' · '5-3' · '5-7': 네오 브루탈 보드(시안 5 · 12-16 다시 그리기, 5-7은 스카이 오렌지). 자기 틀(OpsBoard.tsx)을 쓰고 배치는 같고 색만 다르다.
 *       색 값은 ops-board.module.css의 .root[data-color="5-x"] 묶음에 있다(5-1 · 5-4 · 5-5 · 5-6은 12-16 삭제).
 * '10': Win98 운영 콘솔(시안 10). 창·작업표시줄 모양의 자기 틀(OpsWin98.tsx)을 쓴다.
 * '12': Pulse 글래스(시안 12). 틀과 콘텐츠 자리는 시안 2(레이아웃 A)와 같고,
 *       왼쪽 흰 메뉴(둥근 아이콘·알약) + 연회색 바탕 + 유리 카드 모양만 CSS로 바꾼다.
 * '11': Pulse 메시(시안 11). Pulse 틀(OpsPulse.tsx)을 같이 쓰되 위 막대 없이 왼쪽 메뉴에 로고·운영자·로그아웃,
 *       개요는 시안 11 보드 배치(큰 저장량 카드 · 팀 현황 점 막대 · 팀 등록 3단계 · 작은 카드 2장)로 그린다
 *       (ops-pulse.module.css의 .root[data-layout="eleven"]).
 * '3': 웜 대시보드(시안 3). Pulse 틀(OpsPulse.tsx)을 같이 쓰되 갈색 왼쪽 메뉴 · 흰 위 막대(위치 · 기준 시각 · 새로고침)
 *       · 오른쪽 안내 칸(고양이 카드 · 확인 필요)으로 그리고, 개요·AI·저장량 숫자는 색 카드로 보여 준다
 *       (ops-pulse.module.css의 .root[data-layout="three"]).
 * '6': Editorial Cream(시안 6 · 메뉴별 화면 가운데 정렬). 자기 틀(OpsCream.tsx)을 쓴다:
 *       크림 바탕 · 위 메뉴 막대 · 가운데 1160px 본문 · 구역마다 왼쪽 칸(선 그림 · 영어 제목) + 오른쪽 칸
 *       (ops-cream.module.css, 팀 관리 공용 부품 모양은 service-ops.module.css의 [data-ops-color="6"]).
 * '13': Pulse 블랙(시안 13). 시안 12와 같은 틀·배치에 검정 바탕 + 보라 한 가지 톤 색만 바꾼다
 *       (ops-pulse.module.css의 .root[data-tone="black"], service-ops.module.css의 [data-ops-color="13"]).
 */
export type OpsTheme = '2' | '3' | '6' | '5-2' | '5-3' | '5-7' | '10' | '11' | '12' | '13';

/** 테마 목록: [값, 표시 번호, 이름]. Win98 테마의 보기(V) 메뉴도 이 목록을 쓴다 */
export const THEMES = [
  ['2', '2', '모노톤'],
  ['3', '3', '웜 대시보드'],
  ['6', '6', '에디토리얼 크림'],
  ['5-2', '5-2', '보드 · 크림 청록'],
  ['5-3', '5-3', '보드 · 블랙 딥그린'],
  ['5-7', '5-7', '보드 · 스카이 오렌지'],
  ['10', '10', 'Win98 운영 콘솔'],
  ['11', '11', 'Pulse 메시'],
  ['12', '12', 'Pulse 글래스'],
  ['13', '13', 'Pulse 블랙'],
] as const satisfies readonly (readonly [OpsTheme, string, string])[];

/** 로그인 화면도 같은 값을 읽어 Win98 로그인 창을 고른다 */
export const STORAGE_KEY = 'haejwo-ops-theme';

function isOpsTheme(value: unknown): value is OpsTheme {
  return THEMES.some(([theme]) => theme === value);
}

/** 보드 계열 테마인지(시안 5와 색 변형) */
export function isBoardTheme(theme: OpsTheme) {
  return theme === '5-2' || theme === '5-3' || theme === '5-7';
}

/** Pulse 틀(시안 3 웜 대시보드 · 시안 11 메시 · 시안 12 글래스 · 시안 13 블랙)인지 */
export function isPulseTheme(theme: OpsTheme) {
  return theme === '3' || theme === '11' || theme === '12' || theme === '13';
}

/** Editorial Cream(시안 6)인지 */
export function isCreamTheme(theme: OpsTheme) {
  return theme === '6';
}

/** Win98 운영 콘솔(시안 10)인지 */
export function isWin98Theme(theme: OpsTheme) {
  return theme === '10';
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
