import type { DeleteImpact, DeletePreviewInput } from '@/shared/api/generated/types';

// 미리보기 응답과 요청 당시 입력을 묶어 확정·로컬 정리가 같은 대상을 쓰게 한다.
export interface DeletePreview {
  input: DeletePreviewInput;
  impact: DeleteImpact;
}

export interface LatestRequest {
  start: () => number;
  isCurrent: (id: number) => boolean;
  invalidate: () => void;
}

// 마지막으로 시작한 조회만 유효하다. 입력이 바뀌면 진행 중인 조회를 무효로 만든다.
export function createLatestRequest(): LatestRequest {
  let current = 0;
  return {
    start: () => {
      current += 1;
      return current;
    },
    isCurrent: (id) => id === current,
    invalidate: () => {
      current += 1;
    },
  };
}

// 늦게 도착한 이전 조회의 응답은 버리고 undefined를 돌려준다.
export async function fetchLatestPreview(
  guard: LatestRequest,
  input: DeletePreviewInput,
  fetchImpact: (input: DeletePreviewInput) => Promise<DeleteImpact>,
): Promise<DeletePreview | undefined> {
  const id = guard.start();
  const impact = await fetchImpact(input);
  return guard.isCurrent(id) ? { input, impact } : undefined;
}

export function isAccountWithdrawal(preview: DeletePreview): boolean {
  return preview.input.target_kind === 'account';
}
