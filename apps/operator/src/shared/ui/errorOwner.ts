import type { Error as ErrorInfo } from '@/shared/api/generated/types';

export function formatErrorOwner(owner: ErrorInfo['resolution_owner']): string {
  return owner === 'undetermined' ? '확인 필요' : owner;
}
