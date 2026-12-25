import type { EvidenceSubmit } from '@/shared/api/generated/types';

/**
 * 작성 중인 증빙. 메뉴를 옮겨 화면이 사라져도 입력이 남도록 계정·업무별로 메모리에만 둔다.
 * 업무 내용이 기기에 남지 않게 localStorage에는 저장하지 않으며, 새로고침·닫기 전에는 브라우저가 묻는다.
 */
export type EvidenceDraft = Pick<EvidenceSubmit, 'values'> & { links: string; description: string };

const drafts = new Map<string, { userId: string; taskId: string; draft: EvidenceDraft }>();
const keyOf = (userId: string, taskId: string) => `${userId}:${taskId}`;

function warnBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
}
function syncUnloadWarning() {
  if (typeof window === 'undefined') return;
  if (drafts.size) window.addEventListener('beforeunload', warnBeforeUnload);
  else window.removeEventListener('beforeunload', warnBeforeUnload);
}

export function readEvidenceDraft(userId: string, taskId: string) {
  return drafts.get(keyOf(userId, taskId))?.draft;
}

/** 가장 최근에 쓰던 업무: 증빙 관리로 돌아오면 이 업무를 다시 연다. */
export function lastEvidenceDraftTask(userId: string) {
  return [...drafts.values()].filter((entry) => entry.userId === userId).at(-1)?.taskId;
}

export function writeEvidenceDraft(userId: string, taskId: string, draft: EvidenceDraft) {
  const key = keyOf(userId, taskId);
  drafts.delete(key);
  if (
    draft.links ||
    draft.description ||
    Object.values(draft.values).some((value) => value !== null && value !== '')
  )
    drafts.set(key, { userId, taskId, draft });
  syncUnloadWarning();
}

export function discardEvidenceDraft(userId: string, taskId: string) {
  drafts.delete(keyOf(userId, taskId));
  syncUnloadWarning();
}

export function clearEvidenceDrafts() {
  drafts.clear();
  syncUnloadWarning();
}
