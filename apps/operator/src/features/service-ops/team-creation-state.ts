import { ApiError } from '@/shared/api/client';

/**
 * 팀 등록 요청이 실패했을 때 결과를 세 가지로 나눈다.
 * - held: 작성자 계정이 활성 가입 상태가 아니거나 확인할 수 없음(404). 팀은 만들어지지 않았다.
 * - rejected: 서버가 요청을 거절함(본인 지정 409, 입력 오류 400·422, 권한 401·403). 팀은 만들어지지 않았다.
 * - unknown: 응답이 없거나 서버 오류(5xx·408·429·네트워크). 팀이 이미 만들어졌을 수 있다.
 */
export type CreateFailure = 'held' | 'rejected' | 'unknown';

export function classifyCreateFailure(error: unknown): CreateFailure {
  if (!(error instanceof ApiError) || error.status === undefined) return 'unknown';
  const { status } = error;
  if (status === 404) return 'held';
  // 같은 멱등 키에 다른 내용이 들어간 경우는 이전 요청의 결과를 모르므로 불명확으로 둔다.
  if (status === 409 && error.info?.code === 'IDEMPOTENCY_CONFLICT') return 'unknown';
  if (status === 408 || status === 429 || status >= 500) return 'unknown';
  if (status >= 400) return 'rejected';
  return 'unknown';
}

/** 결과를 확인하지 못한 팀 등록 요청. 같은 키·같은 이름으로만 다시 보낸다. */
export type PendingTeamCreation = { key: string; name: string };

const storageKey = (ticketId: string) => `haejwo.ops.team-creation:${ticketId}`;

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function loadPending(ticketId: string, store = storage()): PendingTeamCreation | null {
  try {
    const value: unknown = JSON.parse(store?.getItem(storageKey(ticketId)) || 'null');
    if (
      value &&
      typeof value === 'object' &&
      typeof (value as PendingTeamCreation).key === 'string' &&
      typeof (value as PendingTeamCreation).name === 'string'
    ) {
      const { key, name } = value as PendingTeamCreation;
      return { key, name };
    }
  } catch {
    // 읽을 수 없는 값은 없는 것으로 본다.
  }
  return null;
}

export function savePending(
  ticketId: string,
  pending: PendingTeamCreation,
  store = storage(),
): void {
  try {
    store?.setItem(storageKey(ticketId), JSON.stringify(pending));
  } catch {
    // 저장소를 쓸 수 없어도 화면 상태의 잠금은 유지된다.
  }
}

export function clearPending(ticketId: string, store = storage()): void {
  try {
    store?.removeItem(storageKey(ticketId));
  } catch {
    // 무시
  }
}
