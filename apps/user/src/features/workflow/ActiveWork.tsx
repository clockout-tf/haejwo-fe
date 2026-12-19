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
    { path: { report_id: reportId }, query: privateOnly ? {} : { audience: 'nicknames' } },
    hasDraft && !!reportId && workflow?.id === run.workflow_id,
  );
  const modes = (
    <p>
      {run.input_modes
        .map((mode) => ({ recording: '녹음', automatic: '자동 수집', direct: '파일' })[mode])
        .join(' · ')}
    </p>
  );
  function pendingCard(title: string, audience: string) {
    return (
      <>
        <h3 className="active-title-muted">{title}</h3>
        {modes}
        <span className="audience-label">{privateOnly ? '개인 보관 · 전달 없음' : audience}</span>
      </>
    );
  }
  if (!hasDraft) return pendingCard('제목이 없어요', '전달 대상: 미정');
  if (reportId && report.isFetching) return pendingCard('제목 확인 중…', '전달 대상 확인 중…');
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
    return pendingCard('제목 확인 불가', '전달 대상: 확인 불가');
  }
  const title = revision.title?.trim();
  const heading = (
    <h3 className={title ? undefined : 'active-title-muted'}>{title || '제목이 없어요'}</h3>
  );
  if (privateOnly)
    return (
      <>
        {heading}
        {modes}
        <span className="audience-label">개인 보관 · 전달 없음</span>
      </>
    );
  const names = new Map(
    report.data.recipient_nicknames?.map(({ email, nickname }) => [email.toLowerCase(), nickname]),
  );
  const audienceId = `audience-${run.id}`;
  const recipients = revision.delivery_config.recipients;
  const to = recipients.filter((person) => person.address_kind === 'to');
  const cc = recipients.filter((person) => person.address_kind === 'cc');
  return (
    <>
      {heading}
      {modes}
      {recipients.length ? (
        <>
          <button
            type="button"
            className="text-button audience-trigger"
            popoverTarget={audienceId}
            aria-haspopup="dialog"
          >
            전달 예정 ·{' '}
            {[to.length ? `받는 사람 ${to.length}명` : '', cc.length ? `참조 ${cc.length}명` : '']
              .filter(Boolean)
              .join(' · ')}
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
          <div
            className="delivery-audience"
            id={audienceId}
            popover="auto"
            role="dialog"
            aria-label="전달 대상"
          >
            <div className="panel-head">
              <h3>전달 대상</h3>
              <button
                type="button"
                className="text-button"
                popoverTarget={audienceId}
                popoverTargetAction="hide"
              >
                닫기
              </button>
            </div>
            <strong>{title || '제목이 없어요'}</strong>
            <RecipientRows names={names} label="받는 사람" people={to} />
            <RecipientRows names={names} label="참조" people={cc} />
          </div>
        </>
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
            <div className="row active-run-heading">
              <strong>
                {run.data.actor_scope?.owner.kind === 'company' ? '회사' : '개인'} 업무
              </strong>
              <Status value={run.data.status} />
            </div>
            <DeliveryAudience run={run.data} workflow={workflow} />

            <div className="active-run-footer">
              <small>
                보고 기간 <DateTime value={run.data.period_start} /> –{' '}
                <DateTime value={run.data.period_end} />
              </small>
              <button type="button" className="active-run-open" onClick={() => onOpen(id)}>
                업무 열기
              </button>
            </div>
          </>
        )}
      </QueryState>
    </article>
  );
}

function useActiveRuns() {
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
  return { runs, list };
}

type OpenRun = { onOpen: (id: string) => void };

function RecentRow({ id, workflow, onOpen }: OpenRun & { id: string; workflow?: Workflow }) {
  const run = useApi('getRun', { path: { run_id: id } });
  const reportId = workflow?.latest_report_id;
  const report = useApi(
    'getReport',
    { path: { report_id: reportId ?? '' } },
    !!reportId &&
      run.data?.workflow_id === workflow?.id &&
      ['editing', 'review_pending'].includes(run.data?.status ?? ''),
  );
  const revision = report.data?.current_revision;
  const title =
    revision &&
    revision.access_mode !== 'projected' &&
    report.data?.workflow_id === run.data?.workflow_id &&
    report.data?.latest_revision_id === revision.id &&
    revision.report_id === reportId
      ? revision.title?.trim()
      : undefined;
  return (
    <QueryState query={run}>
      {run.data && (
        <button type="button" className="recent-entry" onClick={() => onOpen(id)}>
          <span>
            {title || (report.isFetching ? '제목 확인 중…' : '제목이 없어요')}
            <small>
              보고 시작일 · <DateTime value={run.data.period_start} />
            </small>
          </span>
          <Status value={run.data.status} />
        </button>
      )}
    </QueryState>
  );
}

export function RecentEntries({ onOpen }: OpenRun) {
  const { runs, list } = useActiveRuns();
  const recent = Array.from(runs)
    .sort(
      ([, a], [, b]) =>
        (b ? Date.parse(b.created_at) : Infinity) - (a ? Date.parse(a.created_at) : Infinity),
    )
    .slice(0, 3);
  return (
    <>
      <QueryState query={list}>{null}</QueryState>
      {recent.map(([id, workflow]) => (
        <RecentRow key={id} id={id} workflow={workflow} onOpen={onOpen} />
      ))}
      {list.data && !recent.length && <p>진행 중인 업무가 없어요.</p>}
    </>
  );
}

export function ActiveWork({ onOpen }: OpenRun) {
  const { runs, list } = useActiveRuns();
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
