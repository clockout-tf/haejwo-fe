'use client';

import { useEffect, useState } from 'react';
import styles from './service-ops.module.css';

/**
 * 운영 콘솔 화면 배치.
 * a: 왼쪽 메뉴 + 본문 가운데 / b: 위쪽 메뉴 / d: 왼쪽 메뉴 + 오른쪽 패널(달력·바로 가기·감사 안내)
 * 이후 테마·색 전환도 같은 방식(shell의 data-* 속성 + 이 브라우저에만 저장)으로 붙인다.
 */
export type OpsLayout = 'a' | 'b' | 'd';

const LAYOUTS = [
  ['a', 'A', '가운데 정렬'],
  ['b', 'B', '위쪽 메뉴'],
  ['d', 'D', '오른쪽 패널'],
] as const satisfies readonly (readonly [OpsLayout, string, string])[];

const STORAGE_KEY = 'haejwo-ops-layout';

function isOpsLayout(value: unknown): value is OpsLayout {
  return LAYOUTS.some(([layout]) => layout === value);
}

/** 고른 배치를 이 브라우저에만 기억한다. 서버나 다른 관리자 화면에는 영향을 주지 않는다. */
export function useOpsLayout() {
  const [layout, setLayout] = useState<OpsLayout>('a');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isOpsLayout(saved)) setLayout(saved);
    } catch {
      // 저장소를 쓸 수 없는 브라우저에서는 기본 배치(A)를 쓴다.
    }
  }, []);

  function choose(next: OpsLayout) {
    setLayout(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // 저장하지 못해도 지금 화면에서는 바뀐 배치를 쓴다.
    }
  }

  return [layout, choose] as const;
}

export function OpsLayoutSwitch({
  value,
  onChange,
}: {
  value: OpsLayout;
  onChange: (layout: OpsLayout) => void;
}) {
  return (
    <fieldset className={styles.layoutSwitch}>
      <legend className={styles.srOnly}>화면 배치</legend>
      <span className={styles.mono} aria-hidden="true">
        Layout
      </span>
      <div>
        {LAYOUTS.map(([layout, letter, name]) => (
          <button
            key={layout}
            type="button"
            className={value === layout ? styles.layoutOn : styles.layoutOption}
            aria-pressed={value === layout}
            aria-label={`${letter} ${name}`}
            title={`${letter} · ${name}`}
            onClick={() => onChange(layout)}
          >
            {letter}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
