import type { QueryClient } from '@tanstack/react-query';
import { completeListOptions, pageOptions } from '@/shared/api/hooks';

export function prefetchWorkspace(qc: QueryClient, id: string): void {
  if (id === 'desk')
    void qc.prefetchQuery(completeListOptions('listSources', { query: { limit: 100 } }));
  if (id === 'absences')
    void qc.prefetchQuery(completeListOptions('listAbsences', { query: { limit: 100 } }));
  if (id === 'review')
    void qc.prefetchInfiniteQuery(
      pageOptions('listClassificationRequests', { query: { status: 'pending' } }),
    );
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
