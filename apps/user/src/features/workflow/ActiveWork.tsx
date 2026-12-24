import { useRef } from 'react';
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
  const audience = useRef<HTMLDialogElement>(null);
  const openedAt = useRef(0);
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
        <h3 className="active-title-muted" aria-live="polite">
          {title}
        </h3>
        {modes}
        <span className="audience-label">{privateOnly ? '개인 보관 · 전달 없음' : audience}</span>
      </>
    );
  }
  if (!hasDraft) return pendingCard('제목이 없습니다', '전달 대상: 미정');
  if (reportId && report.isFetching) return pendingCard('제목 확인 중…', '전달 대상 확인 중…');
  if (reportId && report.isError && workflow?.id === run.workflow_id)
    return (
      <>
        {pendingCard('제목 확인 불가', '전달 대상: 확인 불가')}
        <button type="button" className="text-button" onClick={() => void report.refetch()}>
          보고서 다시 조회
        </button>
      </>
    );
  const revision = report.data?.current_revision;
  if (
    !reportId ||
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
    <h3 className={title ? undefined : 'active-title-muted'}>{title || '제목이 없습니다'}</h3>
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
            aria-controls={audienceId}
            onClick={() => {
              const dialog = audience.current;
              if (!dialog || dialog.open) return;
              openedAt.current = performance.now();
              dialog.showModal();
            }}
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
          <dialog
            ref={audience}
            className="delivery-audience"
            id={audienceId}
            onPointerUp={(event) => {
              if (
                event.target !== event.currentTarget ||
                performance.now() - openedAt.current < 250
              )
                return;
              const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
              const { clientX, clientY } = event;
              if (clientX < left || clientX > right || clientY < top || clientY > bottom)
                event.currentTarget.close();
            }}
            aria-labelledby={`${audienceId}-title`}
          >
            <div className="panel-head">
              <h3 id={`${audienceId}-title`}>전달 대상</h3>
              <button
                type="button"
                className="text-button"
                onClick={() => audience.current?.close()}
              >
                닫기
              </button>
            </div>
            <strong>{title || '제목이 없습니다'}</strong>
            <RecipientRows names={names} label="받는 사람" people={to} />
            <RecipientRows names={names} label="참조" people={cc} />
          </dialog>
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
                마감일 {run.data.deadline_at ? <DateTime value={run.data.deadline_at} /> : '미설정'}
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

export function useActiveRuns() {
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

function RecentRow({
  id,
  workflow,
  onOpen,
  desk = false,
}: OpenRun & { id: string; workflow?: Workflow; desk?: boolean }) {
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
  if (desk)
    return (
      <QueryState query={run}>
        {run.data && (
          <button type="button" className="hz-row" onClick={() => onOpen(id)}>
            <Status value={run.data.status} />
            <span className="hz-row-text">
              <b>{title || (report.isFetching ? '제목 확인 중…' : '제목이 없습니다')}</b>
              <small>
                보고 시작일 · <DateTime value={run.data.period_start} />
              </small>
            </span>
            <svg
              className="hz-row-arrow"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        )}
      </QueryState>
    );
  return (
    <QueryState query={run}>
      {run.data && (
        <button type="button" className="recent-entry" onClick={() => onOpen(id)}>
          <span>
            {title || (report.isFetching ? '제목 확인 중…' : '제목이 없습니다')}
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
      {list.data && !recent.length && <p>진행 중인 업무가 없습니다.</p>}
    </>
  );
}

/** 업무 데스크 '할 일' 칸: 진행 중인 업무 최근 3건(최근 업무와 같은 데이터) */
export function DeskRuns({ onOpen }: OpenRun) {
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
        <RecentRow key={id} id={id} workflow={workflow} onOpen={onOpen} desk />
      ))}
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
        {!runs.size && list.data && !list.hasNextPage && (
          <p role="status">진행 중인 업무가 없습니다.</p>
        )}
      </QueryState>
      {list.hasNextPage && (
        <button
          type="button"
          disabled={list.isFetching}
          aria-busy={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? '불러오는 중…' : '이전 업무 더 확인하기'}
        </button>
      )}
    </section>
  );
}
