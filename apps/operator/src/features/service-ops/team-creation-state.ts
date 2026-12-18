import { ApiError } from '@/shared/api/client';

/**
 * 팀 등록 요청이 실패했을 때 결과를 세 가지로 나눈다.
 * - held: 작성자 계정이 활성 가입 상태가 아니거나 확인할 수 없음(404). 팀은 만들어지지 않았다.
 * - rejected: 서버가 요청을 거절함(본인 지정 409, 입력 오류 400·422, 권한 401·403). 팀은 만들어지지 않았다.
 * - unknown: 응답이 없거나 서버 오류(5xx·408·429·네트워크). 팀이 이미 만들어졌을 수 있다.
 * - conflict: 같은 문의 키로 다른 이름의 등록이 이미 성공했다(409 IDEMPOTENCY_CONFLICT).
 *   서버는 성공한 요청만 키를 기억하므로, 이 문의로 팀이 이미 만들어졌다는 뜻이다.
 */
export type CreateFailure = 'held' | 'rejected' | 'unknown' | 'conflict';

/**
 * 문의마다 고정된 멱등 키. 브라우저 저장소가 없어지거나 손상돼도 같은 문의의 재등록은 같은 키로 나가므로
 * 서버가 이전 결과(같은 이름) 또는 IDEMPOTENCY_CONFLICT(다른 이름)를 돌려주고 새 팀을 만들지 않는다.
 * 서버는 운영자별·작업별로 성공한 키를 90일 기억한다. 실패한 요청은 기억하지 않아 같은 키로 다시 시도할 수 있다.
 */
export function teamCreationKey(ticketId: string): string {
  return `team-creation:${ticketId}`;
}

export function classifyCreateFailure(error: unknown): CreateFailure {
  if (!(error instanceof ApiError) || error.status === undefined) return 'unknown';
  const { status } = error;
  if (status === 404) return 'held';
  if (status === 409 && error.info?.code === 'IDEMPOTENCY_CONFLICT') return 'conflict';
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

export type PendingRead =
  | { status: 'none' }
  | { status: 'pending'; pending: PendingTeamCreation }
  | { status: 'unreadable' };

/** 기록 없음과 읽을 수 없음(저장소 접근 실패·손상)을 구분해 돌려준다. */
export function readPending(ticketId: string, store = storage()): PendingRead {
  if (!store) return { status: 'unreadable' };
  try {
    const raw = store.getItem(storageKey(ticketId));
    if (raw === null) return { status: 'none' };
    const value: unknown = JSON.parse(raw);
    if (
      value &&
      typeof value === 'object' &&
      typeof (value as PendingTeamCreation).key === 'string' &&
      typeof (value as PendingTeamCreation).name === 'string'
    ) {
      const { key, name } = value as PendingTeamCreation;
      return { status: 'pending', pending: { key, name } };
    }
  } catch {
    // 아래에서 읽을 수 없음으로 알린다.
  }
  return { status: 'unreadable' };
}

export function loadPending(ticketId: string, store = storage()): PendingTeamCreation | null {
  const read = readPending(ticketId, store);
  return read.status === 'pending' ? read.pending : null;
}

/** 저장에 성공했는지 돌려준다. 실패해도 고정 키 덕분에 중복 생성은 서버에서 막힌다. */
export function savePending(
  ticketId: string,
  pending: PendingTeamCreation,
  store = storage(),
): boolean {
  if (!store) return false;
  try {
    store.setItem(storageKey(ticketId), JSON.stringify(pending));
    return true;
  } catch {
    return false;
  }
}

export function clearPending(ticketId: string, store = storage()): void {
  try {
    store?.removeItem(storageKey(ticketId));
  } catch {
    // 무시
  }
}
