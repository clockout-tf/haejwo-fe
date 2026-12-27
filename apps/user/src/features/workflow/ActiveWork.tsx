import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from '@/features/auth';
import { getSafeErrorMessage } from '@/shared/api/error-message';
import type { Run, Workflow } from '@/shared/api/generated/types';
import { useApi, usePagedApi } from '@/shared/api/hooks';
import { QueryState, Status } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { DeskMascot } from '@/shared/ui/DeskMascot';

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

/** 업무 제목: 최신 보고서 판의 제목(작성 중·검토 대기일 때만 불러온다) */
function useRunTitle(id: string, workflow?: Workflow) {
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
  return { run, report, title };
}

function RecentRow({
  id,
  workflow,
  onOpen,
  desk = false,
}: OpenRun & { id: string; workflow?: Workflow; desk?: boolean }) {
  const { run, report, title } = useRunTitle(id, workflow);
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

/** 업무 데스크 '할 일' 칸: 대시보드가 알려 준 진행 중 업무 1건. 전체 목록은 진행 중 화면에서만 부른다. */
export function DeskRun({ run, onOpen }: OpenRun & { run: Run }) {
  const workflow = useApi('getWorkflow', { path: { workflow_id: run.workflow_id } });
  return <RecentRow id={run.id} workflow={workflow.data} onOpen={onOpen} desk />;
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

/* ───────── 시안 3 웜 대시보드 · 진행 중인 업무: 위쪽 띠(건수·거르기·고양이) + 묶음 목록 + 단계 표시 + 안내 ───────── */
type BoardFilter = 'all' | 'editing' | 'ai' | 'blocked';
type RunStatus = Run['status'];
const boardFilters: { id: BoardFilter; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'editing', label: '작성 중' },
  { id: 'ai', label: 'AI 작업' },
  { id: 'blocked', label: '해결 필요' },
];
const aiStatuses: readonly RunStatus[] = ['waiting_slot', 'collecting', 'generating', 'checking'];
const matchesFilter = (filter: BoardFilter, status: RunStatus) =>
  filter === 'all' ||
  (filter === 'editing' && status === 'editing') ||
  (filter === 'ai' && aiStatuses.includes(status)) ||
  (filter === 'blocked' && status === 'blocked');
/** 확인이 필요해요 묶음: 해결 필요 상태 */
const needsCheck = (status: RunStatus) => status === 'blocked';
const boardSteps = ['자료', '초안', '검수', '검토'] as const;
const modeNames: Record<Run['input_modes'][number], string> = {
  recording: '녹음',
  automatic: '자동',
  direct: '직접',
};
/** 지금 단계(0~3). 해결 필요는 막힌 곳(error.stage)으로 정하고, 모르면 -1(표시 없음) */
function boardStep(run: Run): number {
  if (run.status === 'blocked') {
    const stage = run.error?.stage;
    if (
      stage &&
      ['input_collection', 'upload', 'extraction', 'recording', 'transcription'].includes(stage)
    )
      return 0;
    if (stage === 'generation' || stage === 'editing') return 1;
    if (stage === 'check') return 2;
    if (stage === 'review' || stage === 'delivery') return 3;
    return -1;
  }
  if (run.status === 'waiting_slot' || run.status === 'collecting') return 0;
  if (run.status === 'generating' || run.status === 'editing') return 1;
  if (run.status === 'checking') return 2;
  if (run.status === 'review_pending') return 3;
  return 4;
}

function BoardRow({
  id,
  workflow,
  group,
  filter,
  onStatus,
  onOpen,
}: OpenRun & {
  id: string;
  workflow?: Workflow;
  group: 'now' | 'check';
  filter: BoardFilter;
  onStatus: (id: string, status: RunStatus) => void;
}) {
  const { run, report, title } = useRunTitle(id, workflow);
  // 보드 줄의 시작일·마감일은 사용자 시간대로 보여 준다.
  const timezone = useSession()?.timezone || 'Asia/Seoul';
  const status = run.data?.status;
  useEffect(() => {
    if (status) onStatus(id, status);
  }, [id, status, onStatus]);
  if (!run.data) return group === 'now' ? <QueryState query={run}>{null}</QueryState> : null;
  if ((needsCheck(run.data.status) ? 'check' : 'now') !== group) return null;
  if (!matchesFilter(filter, run.data.status)) return null;
  const step = boardStep(run.data);
  const blockedMessage =
    run.data.status === 'blocked' && run.data.error
      ? getSafeErrorMessage(run.data.error.code, run.data.error.message)
      : '';
  const scope = run.data.actor_scope?.owner.kind === 'company' ? '회사' : '개인';
  return (
    <div className="hz-act-row">
      <Status value={run.data.status} />
      <div className="hz-act-t">
        <b>{title || (report.isFetching ? '제목 확인 중…' : '제목이 없습니다')}</b>
        <small>{[scope, ...run.data.input_modes.map((mode) => modeNames[mode])].join(' · ')}</small>
        <ol className="hz-act-steps" aria-label="진행 단계">
          {boardSteps.map((name, index) => (
            <li
              key={name}
              data-state={index < step ? 'done' : index === step ? 'now' : undefined}
              aria-current={index === step ? 'step' : undefined}
            >
              <i aria-hidden="true" />
              {name}
            </li>
          ))}
        </ol>
        <span className="hz-act-meta">
          {blockedMessage || (
            <>
              보고 시작일 <DateTime value={run.data.period_start} timezone={timezone} /> · 마감일{' '}
              {run.data.deadline_at ? (
                <DateTime value={run.data.deadline_at} timezone={timezone} />
              ) : (
                '미설정'
              )}
            </>
          )}
        </span>
        <DeliveryAudience run={run.data} workflow={workflow} />
      </div>
      <button
        type="button"
        className={`hz-act-open${step === 1 || needsCheck(run.data.status) ? ' is-primary' : ''}`}
        onClick={() => onOpen(id)}
      >
        업무 열기
      </button>
    </div>
  );
}

export function ActiveBoard({ onOpen }: OpenRun) {
  const { runs, list } = useActiveRuns();
  const [filter, setFilter] = useState<BoardFilter>('all');
  const [states, setStates] = useState<Record<string, RunStatus>>({});
  const onStatus = useCallback(
    (id: string, status: RunStatus) =>
      setStates((current) => (current[id] === status ? current : { ...current, [id]: status })),
    [],
  );
  const entries = Array.from(runs);
  const known = entries.map(([id]) => states[id]).filter((status): status is RunStatus => !!status);
  const count = (id: BoardFilter) =>
    id === 'all' ? entries.length : known.filter((status) => matchesFilter(id, status)).length;
  const shown = known.filter((status) => matchesFilter(filter, status));
  const nowCount = shown.filter((status) => !needsCheck(status)).length;
  const checkCount = shown.filter(needsCheck).length;
  const rows = (group: 'now' | 'check') =>
    entries.map(([id, workflow]) => (
      <BoardRow
        key={id}
        id={id}
        workflow={workflow}
        group={group}
        filter={filter}
        onStatus={onStatus}
        onOpen={onOpen}
      />
    ));
  return (
    <section className="hz-act" aria-label="진행 중인 업무 목록">
      <div className="hz-act-ban">
        <div className="hz-act-tx">
          <h2>진행 중인 업무</h2>
          <p>멈춘 단계부터 이어서 할 수 있어요.</p>
          <fieldset className="hz-act-chips" aria-label="상태로 거르기">
            {boardFilters.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label} <em>{count(id)}</em>
              </button>
            ))}
          </fieldset>
        </div>
        <div className="hz-act-art" aria-hidden="true">
          <span className="hz-act-disc" />
          <DeskMascot name="cat-busy" width={190} height={190} />
        </div>
      </div>
      {entries.length > 0 && (
        <div className="hz-act-list">
          {(nowCount > 0 || known.length < entries.length) && (
            <h3 className="hz-act-grp">
              지금 할 수 있어요 <span>{nowCount}</span>
            </h3>
          )}
          {rows('now')}
          {checkCount > 0 && (
            <h3 className="hz-act-grp">
              확인이 필요해요 <span>{checkCount}</span>
            </h3>
          )}
          {rows('check')}
          {known.length === entries.length && !shown.length && (
            <p className="hz-act-empty" role="status">
              이 상태의 업무가 없어요.
            </p>
          )}
        </div>
      )}
      <QueryState query={list}>
        {!runs.size && list.data && !list.hasNextPage && (
          <p className="hz-act-empty" role="status">
            진행 중인 업무가 없습니다.
          </p>
        )}
      </QueryState>
      {list.hasNextPage && (
        <button
          type="button"
          className="hz-act-more"
          disabled={list.isFetching}
          aria-busy={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? '불러오는 중…' : '이전 업무 더 확인하기'}
        </button>
      )}
      <div className="hz-act-note">
        <DeskMascot name="cat-relax" width={72} height={64} />
        <p>
          <b>AI 작업은 한 사람당 하나씩</b>
          <small>
            새 업무를 시작하면 앞 작업이 끝난 뒤 차례대로 돌아가요. 기다리는 동안은 &quot;슬롯
            대기&quot;로 보여요.
          </small>
        </p>
      </div>
    </section>
  );
}
