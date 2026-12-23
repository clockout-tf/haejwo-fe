import type { QueryClient } from '@tanstack/react-query';
import { pageOptions } from '@/shared/api/hooks';

export function prefetchWorkspace(qc: QueryClient, id: string): void {
  if (id === 'history')
    void qc.prefetchInfiniteQuery(
      pageOptions('listWorkflows', { query: { limit: 20, projection: 'history' } }),
    );
  if (id === 'active')
    void qc.prefetchInfiniteQuery(pageOptions('listWorkflows', { query: { limit: 100 } }));
  if (id === 'library') void qc.prefetchInfiniteQuery(pageOptions('listReceivedReports'));
  if (id === 'evidence') void qc.prefetchInfiniteQuery(pageOptions('listEvidence'));
  if (id === 'confirmations') void qc.prefetchInfiniteQuery(pageOptions('listConfirmations'));
}
