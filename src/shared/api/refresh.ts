import type { Query } from '@tanstack/react-query';

// 첫 진입·새로고침 버튼·브라우저 새로고침 때만 조회하는 화면(서비스 운영 등)의 조회 표시.
// 세션 동기화(SSE·화면 표시·30초 주기)의 전체 무효화에서 제외된다.
export const MANUAL_REFRESH = { manualRefresh: true } as const;

export function autoRefreshable(query: Query): boolean {
  return query.meta?.manualRefresh !== true;
}
