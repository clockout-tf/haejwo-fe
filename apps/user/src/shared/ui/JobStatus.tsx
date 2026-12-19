import type { Job } from '@/shared/api/generated/types';
export const states: Record<Job['status'], string> = {
  pending: '대기',
  running: '처리 중',
  retry_wait: '재시도 대기',
  blocked: '해결 필요',
  paused: '일시 중지',
  succeeded: '성공',
  failed: '실패',
  unknown: '결과 확인 필요',
  cancelled: '취소',
};

const icons: Record<Job['status'], string> = {
  pending: 'Clock3',
  running: 'RefreshCw',
  retry_wait: 'Timer',
  blocked: 'CircleAlert',
  paused: 'CirclePause',
  failed: 'CircleAlert',
  unknown: 'CircleHelp',
  cancelled: 'X',
  succeeded: 'CircleCheck',
};
export function JobStatus({ state }: { state: Job['status'] }) {
  return (
    <span className="compact-status" data-state={state}>
      <svg
        width="15"
        height="15"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <use href={`/desk-assets/icons.svg#${icons[state]}`} />
      </svg>
      {states[state]}
    </span>
  );
}
