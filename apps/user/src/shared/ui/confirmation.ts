import type { Confirmation } from '@/shared/api/generated/types';
export const statusNames: Record<Confirmation['classification'], string> = {
  unconfirmed: '미확인',
  confirmed: '확인 완료',
  excluded: '대상 제외',
  unavailable: '확인 불가',
};
const exclusions: Record<string, string> = {
  absence: '부재 기간',
  alert_policy: '전체 알림 제외 설정',
  alert_policy_history: '확인 기간 중 알림 제외 설정',
  manual_correction: '확인 기록 정정',
};
export function exclusionReason(item: Confirmation) {
  return exclusions[item.exclusion_reason ?? ''] ?? '확인 대상에서 제외됐습니다.';
}
