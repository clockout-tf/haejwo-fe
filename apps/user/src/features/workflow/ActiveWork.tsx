import { useSession } from '@/features/auth';
import type { Run, Workflow } from '@/shared/api/generated/types';
import { useApi, usePagedApi } from '@/shared/api/hooks';
import { QueryState, Status } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';

function RecipientRows({
  label,
  people,
  names,
}: {
  label: string;
  people: { email: string }[];
  names: ReadonlyMap<string, string>;
}) {
  if (!people.length) return null;
  return (
    <div className="audience-group">
      <span className="audience-label">{label}</span>
      <ul>
        {people.map(({ email }) => (
          <li key={email}>
            {names.has(email.toLowerCase()) && <strong>{names.get(email.toLowerCase())}</strong>}
            <span>{email}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DeliveryAudience({ run, workflow }: { run: Run; workflow?: Workflow }) {
  const privateOnly = run.completion_policy === 'private_finalize';
  const reportId = workflow?.latest_report_id ?? '';
  const hasDraft = run.status === 'editing' || run.status === 'review_pending';
  const report = useApi(
    'getReport',
    { path: { report_id: reportId }, query: { audience: 'nicknames' } },
    hasDraft && !privateOnly && !!reportId && workflow?.id === run.workflow_id,
  );
  if (privateOnly) return <span>개인 보관 · 전달 없음</span>;
  if (!hasDraft) return <span className="audience-label">전달 대상: 미정</span>;
  if (reportId && report.isFetching) return <span>전달 대상 확인 중…</span>;
  const revision = report.data?.current_revision;
  if (
    !reportId ||
    report.isError ||
    !revision ||
    revision.access_mode === 'projected' ||
    report.data?.workflow_id !== run.workflow_id ||
    workflow?.id !== run.workflow_id ||
    report.data.latest_revision_id !== revision.id ||
    revision.report_id !== reportId
  ) {
    return <span>전달 대상: 확인 불가</span>;
  }
  const names = new Map(
    report.data.recipient_nicknames?.map(({ email, nickname }) => [email.toLowerCase(), nickname]),
  );
  const recipients = revision.delivery_config.recipients;
  const to = recipients.filter((person) => person.address_kind === 'to');
  const cc = recipients.filter((person) => person.address_kind === 'cc');
  return (
    <>
      <h3>{revision.title}</h3>
      {recipients.length ? (
        <details className="delivery-audience">
          <summary>
            전달 예정 ·{' '}
            {[to.length ? `받는 사람 ${to.length}명` : '', cc.length ? `참조 ${cc.length}명` : '']
              .filter(Boolean)
              .join(' · ')}
          </summary>
          <RecipientRows names={names} label="받는 사람" people={to} />
          <RecipientRows names={names} label="참조" people={cc} />
        </details>
      ) : (
        <span className="audience-label">전달 대상: 미정</span>
      )}
    </>
  );
}

function ActiveRun({
  id,
  workflow,
  onOpen,
}: {
  id: string;
  workflow?: Workflow;
  onOpen: (id: string) => void;
}) {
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
            <DeliveryAudience run={run.data} workflow={workflow} />
            <p>
              {run.data.input_modes
                .map(
                  (mode) => ({ recording: '녹음', automatic: '자동 수집', direct: '파일' })[mode],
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
  const runs = new Map<string, Workflow | undefined>();
  if (current) runs.set(current.id, undefined);
  for (const item of list.data?.items ?? []) {
    if (
      item.active_run_id &&
      (item.owner_id === user?.id || item.actor_scope?.assignee_user_id === user?.id)
    )
      runs.set(item.active_run_id, item);
  }
  return (
    <section className="stack" aria-label="진행 중인 업무 목록">
      <div className="active-run-grid">
        {Array.from(runs, ([id, workflow]) => (
          <ActiveRun workflow={workflow} key={id} id={id} onOpen={onOpen} />
        ))}
      </div>
      <QueryState query={list}>
        {!runs.size && list.data && !list.hasNextPage && <p>진행 중인 업무가 없습니다.</p>}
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
