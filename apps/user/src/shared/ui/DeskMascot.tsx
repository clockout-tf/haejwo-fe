import type { CSSProperties } from 'react';
import { layeredMascots } from './mascot-parts';

/** 시안 1의 고양이 그림 이름 */
const names = [
  'cat-hello',
  'cat-review',
  'cat-typing',
  'cat-clock',
  'cat-alarm',
  'cat-ceo',
  'cat-upload',
  'cat-question',
  'cat-fighting',
  'cat-deadline',
  'cat-relax',
  'working',
  'hooray',
  // 시안 12·13 업무 데스크용(다시 그린 보라 고양이)
  'pl-review',
  'pl-typing',
  'pl-cheer',
  'pl-alarm',
  // 시안 3 웜 대시보드용(cat-busy는 움직이는 그림)
  'cat-busy',
  'cat-wait',
  // 시안 5 업무 이력 띠(움직이는 그림)
  'cat-hooray',
] as const;

/** 움직이는 그림: 동작 줄이기 설정이면 같은 이름의 -still 그림을 보여 준다 */
const animated: readonly string[] = ['cat-busy', 'cat-hooray'];

export type DeskMascotName = (typeof names)[number];

/** 그림 설명: 대체 글자(alt)와 마우스를 올렸을 때 보이는 설명(title)에 같이 쓴다 */
export const mascotDescriptions: Record<DeskMascotName, string> = {
  'cat-hello': '손을 흔들며 인사하는 고양이',
  'cat-review': '서류를 들고 검토하는 고양이',
  'cat-typing': '시계 아래 책상에서 일하는 고양이',
  'cat-clock': '알람 시계를 보며 걱정하는 고양이',
  'cat-alarm': '울리는 알람 시계에 놀란 고양이',
  'cat-ceo': '의자에 앉아 사장님을 꿈꾸는 고양이',
  'cat-upload': '자료 상자를 올리는 고양이',
  'cat-question': '반려된 서류를 들고 갸우뚱하는 고양이',
  'cat-fighting': '머리띠를 두르고 힘내는 고양이',
  'cat-deadline': '모래시계와 서류로 마감을 챙기는 고양이',
  'cat-relax': '쿠션에 기대어 쉬는 고양이',
  working: '노트북 앞에서 서류를 처리하는 고양이',
  hooray: '두 팔을 들고 만세하는 고양이',
  'pl-review': '서류를 들고 검토하는 고양이',
  'pl-typing': '노트북으로 보고서를 쓰는 고양이',
  'pl-cheer': '머리띠를 두르고 응원하는 고양이',
  'pl-alarm': '울리는 알람 시계에 놀란 고양이',
  'cat-busy': '서류 더미 사이에서 바쁘게 일하는 고양이',
  'cat-wait': '알람 시계를 안고 기다리는 고양이',
  'cat-hooray': '두 팔을 들고 기뻐하는 고양이',
};

/**
 * 고양이 그림. 그림마다 설명(대체 글자·마우스 올림 설명)을 단다.
 * 움직임(둥실·깡총·갸우뚱)은 감싼 곳의 CSS가 정하고, 동작 줄이기 설정이면 멈춘다.
 */
export function DeskMascot({
  name,
  width,
  height,
  layered = false,
}: {
  name: DeskMascotName;
  width: number;
  height: number;
  /** 시안 5 서브 띠: 몸은 가만히 두고 조각(음표·느낌표·눈 등)만 움직인다. 조각 자료가 없는 그림은 그대로 그린다. */
  layered?: boolean;
}) {
  const layers = layered ? layeredMascots[name] : undefined;
  const description = mascotDescriptions[name];
  if (layers)
    return (
      // 몸과 조각 여러 장을 한 그림으로 읽히게 묶는다
      <span
        className="hz-mv"
        data-mascot={name}
        role="img"
        aria-label={description}
        title={description}
      >
        <span className="hz-lm" aria-hidden="true">
          {/* biome-ignore lint/performance/noImgElement: 고정 크기 마스코트 그림 */}
          <img
            src={`/desk-assets/mascots/parts/${name}-base.webp`}
            alt=""
            width={width}
            height={height}
            decoding="async"
          />
          {layers.parts.map((part) => (
            // biome-ignore lint/performance/noImgElement: 고정 크기 마스코트 조각
            <img
              key={part.src}
              className="hz-lm-part"
              src={`/desk-assets/mascots/parts/${part.src}.webp`}
              alt=""
              decoding="async"
              style={
                {
                  left: part.left,
                  top: part.top,
                  width: part.width,
                  transformOrigin: part.origin,
                  '--hz-lm-move': part.move,
                } as CSSProperties
              }
            />
          ))}
          {layers.glints.map(([left, top]) => (
            <i key={left} className="hz-lm-gl" style={{ left, top }} />
          ))}
        </span>
      </span>
    );
  const img = (
    // biome-ignore lint/performance/noImgElement: 고정 크기 마스코트 그림
    <img
      src={`/desk-assets/mascots/${name}.webp`}
      alt={description}
      title={description}
      width={width}
      height={height}
      decoding="async"
    />
  );
  return (
    <span className="hz-mv" data-mascot={name}>
      {animated.includes(name) ? (
        <picture>
          <source
            srcSet={`/desk-assets/mascots/${name}-still.webp`}
            media="(prefers-reduced-motion: reduce)"
          />
          {img}
        </picture>
      ) : (
        img
      )}
    </span>
  );
}
