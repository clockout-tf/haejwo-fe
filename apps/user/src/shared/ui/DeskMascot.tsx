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
] as const;

export type DeskMascotName = (typeof names)[number];

/**
 * 꾸밈용 고양이 그림(화면 읽기 프로그램에는 읽히지 않음).
 * 움직임(둥실·깡총·갸우뚱)은 감싼 곳의 CSS가 정하고, 동작 줄이기 설정이면 멈춘다.
 */
export function DeskMascot({
  name,
  width,
  height,
}: {
  name: DeskMascotName;
  width: number;
  height: number;
}) {
  return (
    <span className="hz-mv" aria-hidden="true">
      {/* biome-ignore lint/performance/noImgElement: 고정 크기 마스코트 그림 */}
      <img
        src={`/desk-assets/mascots/${name}.webp`}
        alt=""
        width={width}
        height={height}
        decoding="async"
      />
    </span>
  );
}
