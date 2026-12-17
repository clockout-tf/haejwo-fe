import type { CSSProperties } from 'react';
import p from './ops-pulse.module.css';

/**
 * 시안 12 그라데이션 카드의 흰 빛(시안 13). 카드 가장자리를 따라 길게 퍼지는 빛 하나가
 * 카드 둘레를 천천히 계속 돌며 서서히 밝아지고 길어졌다가 조금 흐려지기를 되풀이한다(사라지지 않음).
 * 같은 각도에 고리 5겹을 겹쳐 가운데는 두껍고 양 끝은 가늘게 보이게 한다.
 * 마우스와 상관없이 늘 움직인다. 꾸밈이라 화면 읽기에서는 건너뛴다.
 * 카드의 바로 아래 자식으로 넣는다(카드는 position: relative).
 */
const RINGS: ReadonlyArray<{ t: number; w: number; a: number; b: number }> = [
  { t: 26, w: 11, a: 0.55, b: 14 }, // 넓고 흐린 빛
  { t: 12, w: 22, a: 0.68, b: 7 }, // 중간 빛
  { t: 4, w: 42, a: 0.8, b: 3 }, // 가늘고 긴 꼬리
  { t: 3, w: 2.5, a: 1, b: 1.5 }, // 쨍한 가운데
  { t: 1, w: 45, a: 1, b: 0 }, // 테두리 선이 밝아짐
];

/**
 * second: 한 화면의 두 번째 빛(분홍 카드). 시안 13 블랙에서만 절반 크기 · 더 빠르게 돈다(ops-pulse.module.css).
 * 크기는 --light-scale(기본 1)로 줄인다.
 */
export function GradLight({ second = false }: { second?: boolean }) {
  const scaled = (value: number, unit: string) => `calc(${value}${unit} * var(--light-scale, 1))`;
  return (
    <span className={p.gradLight} aria-hidden="true" data-second={second ? '' : undefined}>
      {RINGS.map(({ t, w, a, b }) => (
        <span
          key={`${t}-${w}`}
          className={p.gradSoft}
          style={{ '--b': scaled(b, 'px') } as CSSProperties}
        >
          <span
            className={p.gradRing}
            style={{ '--t': scaled(t, 'px'), '--w': scaled(w, 'deg'), '--a': a } as CSSProperties}
          />
        </span>
      ))}
    </span>
  );
}
