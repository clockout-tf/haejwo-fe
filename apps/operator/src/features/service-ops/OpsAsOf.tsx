import s from './ops-asof.module.css';

/**
 * 기준 시각(12-16): 글 대신 시계 아이콘 하나. 마우스를 올리면 "기준 시각 … · 자동 갱신 없음" 말풍선.
 * 화면 읽기 프로그램에는 같은 글이 그대로 읽힌다(말풍선 글을 숨기지 않음).
 * look: 테마마다 옆 단추와 같은 모양 — board(굵은 선 네모) · three(웜 대시보드 흰 네모) · soft(메시 작은 원) · glass(글래스·블랙 큰 원)
 */
export function OpsAsOf({
  time,
  look,
}: {
  time: string | null | undefined;
  look: 'board' | 'three' | 'soft' | 'glass';
}) {
  return (
    <span className={`${s.asOf} ${s[look]}`}>
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </svg>
      <span className={s.tip}>기준 시각 {time ?? '—'} · 자동 갱신 없음</span>
    </span>
  );
}
