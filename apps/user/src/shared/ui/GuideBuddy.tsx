import { DeskMascot } from './DeskMascot';

/**
 * '가이드 보기' 칸의 꾸밈(모든 테마 공통): 손 흔드는 고양이 + 말풍선 + 스티커 그림자.
 * 새 그림 없이 기존 cat-hello 그림과 CSS 움직임만 쓴다. 화면 읽기 프로그램에는 읽히지 않는다.
 */
export function GuideBuddyArt({ size = 110 }: { size?: number }) {
  return (
    <span className="hz-guide-art" aria-hidden="true">
      <span className="hz-guide-bubble">같이 둘러볼까요?</span>
      <span className="hz-guide-cat">
        <DeskMascot name="cat-hello" width={size} height={Math.round(size * 0.945)} />
      </span>
    </span>
  );
}

/** '가이드 보기' 글자 앞에 붙는 작은 고양이 발바닥 */
export function PawIcon() {
  return (
    <svg
      className="hz-paw"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <ellipse cx="12" cy="16.5" rx="5.2" ry="4.3" />
      <ellipse cx="5.2" cy="10.6" rx="2.2" ry="2.8" />
      <ellipse cx="9.4" cy="6.2" rx="2.2" ry="2.9" />
      <ellipse cx="14.6" cy="6.2" rx="2.2" ry="2.9" />
      <ellipse cx="18.8" cy="10.6" rx="2.2" ry="2.8" />
    </svg>
  );
}
