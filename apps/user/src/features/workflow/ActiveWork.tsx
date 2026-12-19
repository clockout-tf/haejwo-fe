import { useSession } from '@/features/auth';
import { useApi, usePagedApi } from '@/shared/api/hooks';
import { QueryState, Status } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';

function ActiveRun({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const run = useApi('getRun', { path: { run_id: id } });
  return (
    <article className="item active-run-card">
      <QueryState query={run}>
        {run.data && (
          <>
            <div className="row">
              <Status value={run.data.status} />
              <strong>
                {run.data.actor_scope?.owner.kind === 'company' ? '회사' : '개인'} 업무
              </strong>
            </div>
            <p>
              {run.data.input_modes
                .map(
                  (mode) =>
                    ({ recording: '녹음', automatic: '자동 수집', direct: '직접 파일' })[mode],
                )
                .join(' · ')}
            </p>
            <small>
              보고 기간 <DateTime value={run.data.period_start} /> –{' '}
              <DateTime value={run.data.period_end} />
            </small>
            <button type="button" onClick={() => onOpen(id)}>
              업무 열기
            </button>
          </>
        )}
      </QueryState>
    </article>
  );
}

export function ActiveWork({ onOpen }: { onOpen: (id: string) => void }) {
  const user = useSession();
  const dashboard = useApi('getDashboard');
  const list = usePagedApi('listWorkflows', { query: { limit: 100 } });
  const current = dashboard.data?.active_run;
  const ids = new Set<string>();
  if (current) ids.add(current.id);
  for (const item of list.data?.items ?? []) {
    if (
      item.active_run_id &&
      (item.owner_id === user?.id || item.actor_scope?.assignee_user_id === user?.id)
    )
      ids.add(item.active_run_id);
  }
  return (
    <section className="stack" aria-label="진행 중인 업무 목록">
      <div className="active-run-grid">
        {Array.from(ids, (id) => (
          <ActiveRun key={id} id={id} onOpen={onOpen} />
        ))}
      </div>
      <QueryState query={list}>
        {!ids.size && list.data && !list.hasNextPage && <p>진행 중인 업무가 없습니다.</p>}
      </QueryState>
      {list.hasNextPage && (
        <button
          type="button"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          이전 업무 더 확인하기
        </button>
      )}
    </section>
  );
}
