'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { DriveStep } from 'driver.js';
import { useEffect, useRef, useState } from 'react';
import { FlowPracticeGuide, useFlowPracticeNavigation, useSession } from '@/features/auth';
import { ApiError, call, download, NETWORK_FAILURE_MESSAGE } from '@/shared/api/client';
import { getSafeErrorMessage } from '@/shared/api/error-message';
import type { Approval, FileRef, ReceivedReport, Report } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import {
  DownloadButton,
  Empty,
  ErrorState,
  FileButton,
  PageMore,
  Panel,
  QueryState,
  Result,
  Status,
} from '@/shared/ui';
import { CompletionToast } from '@/shared/ui/CompletionToast';
import { DateTime } from '@/shared/ui/DateTime';
import { DeskMascot } from '@/shared/ui/DeskMascot';
import { HistoryRange, useHistoryPages, useHistoryRange } from '@/shared/ui/HistoryRange';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { useRevealDetail } from '@/shared/ui/useRevealDetail';
import { reconciliationState } from './reconciliation';

function deliveryReadError(error: unknown): unknown {
  if (error instanceof ApiError && error.message === NETWORK_FAILURE_MESSAGE) {
    return new Error('조회하지 못했습니다.\n연결을 확인하시기 바랍니다.');
  }
  return error;
}

function recipientLabel(email: string, names: ReadonlyMap<string, string>): string {
  const nickname = names.get(email.toLowerCase());
  return nickname ? `${nickname} · ${email}` : email;
}

function recipientNames(report: Report) {
  return new Map(
    report.recipient_nicknames?.map(({ email, nickname }) => [email.toLowerCase(), nickname]),
  );
}

export function DeliveryOverview({ report }: { report: Report }) {
  const timezone = useSession()?.timezone;
  const pending = Boolean(report.reviewer_assignment?.pending_review_id);
  const query = usePagedApi('listApprovals', { path: { report_id: report.id } }, !pending);
  const names = recipientNames(report);
  if (pending) {
    const recipients = report.current_revision?.delivery_config?.recipients ?? [];
    return (
      <section className="delivery-planned">
        <h3>전달 예정 대상 · {recipients.length}명</h3>
        {recipients.length ? (
          <ul className="delivery-recipient-list">
            {recipients.map((person) => (
              <li className="delivery-recipient-entry" key={person.address_kind + person.email}>
                <span>{person.address_kind === 'cc' ? '참조' : '받는 사람'}</span>
                <strong>{recipientLabel(person.email, names)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <Empty text="등록된 전달 대상이 없습니다." />
        )}
      </section>
    );
  }
  const current = query.data?.items
    .filter((approval) => approval.revision_id === report.latest_revision_id)
    .sort((a, b) => Date.parse(b.approved_at) - Date.parse(a.approved_at))[0];
  return (
    <QueryState query={{ ...query, error: deliveryReadError(query.error) }}>
      <section className="delivery-history">
        <div className="delivery-result-heading">
          <h3>전달 결과</h3>
          {current && (
            <span className="delivery-approved-at">
              승인 · <DateTime value={current.approved_at} timezone={timezone} />
            </span>
          )}
        </div>
        {current ? (
          <Delivery id={current.id} names={names} />
        ) : query.hasNextPage ? (
          <PageMore query={query} />
        ) : (
          <Empty text="현재 버전의 승인 내역이 없습니다. 이전 단계에서 검토 요청을 확인합니다." />
        )}
      </section>
    </QueryState>
  );
}

export function DeliveryHistory({
  report,
  approvals,
}: {
  report: Report;
  approvals: readonly Approval[];
}) {
  const timezone = useSession()?.timezone;
  const [selectedId, setSelectedId] = useState<string>();
  const index = Math.max(
    0,
    approvals.findIndex((item) => item.id === selectedId),
  );
  const approval = approvals[index];
  const current = report.current_revision?.id === approval?.revision_id;
  const revision = useApi(
    'getRevision',
    { path: { revision_id: approval?.revision_id ?? '' } },
    !!approval && !current,
  );
  const version = current ? report.current_revision : revision.data;
  if (!approval) return null;
  const start = Math.max(0, Math.min(index - 2, approvals.length - 5));
  return (
    <section className="workflow-run-history" aria-label="승인 및 전달 이력">
      <article className="approval-record">
        <header className="approval-heading">
          <h3>승인 및 전달 이력</h3>
          <div className="approval-caption" aria-live="polite">
            {current ? (
              <strong>{version?.display_label || `v${version?.version_no}`}</strong>
            ) : (
              <QueryState query={revision}>
                {version && <strong>{version.display_label || `v${version.version_no}`}</strong>}
              </QueryState>
            )}
            <span>승인</span>
            <DateTime value={approval.approved_at} timezone={timezone} />
          </div>
        </header>
        <Delivery key={approval.id} id={approval.id} names={recipientNames(report)} history />
      </article>
      {approvals.length > 1 && (
        <nav className="approval-pages" aria-label="승인 이력 페이지">
          <button
            type="button"
            className="quiet"
            aria-label="이전 이력"
            disabled={!index}
            onClick={() => setSelectedId(approvals[index - 1]?.id)}
          >
            ‹
          </button>
          {approvals.slice(start, start + 5).map((item, offset) => {
            const page = start + offset;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`${page + 1}페이지`}
                aria-current={page === index ? 'page' : undefined}
                className={page === index ? undefined : 'quiet'}
                onClick={() => setSelectedId(item.id)}
              >
                {page + 1}
              </button>
            );
          })}
          <button
            type="button"
            className="quiet"
            aria-label="다음 이력"
            disabled={index === approvals.length - 1}
            onClick={() => setSelectedId(approvals[index + 1]?.id)}
          >
            ›
          </button>
        </nav>
      )}
    </section>
  );
}

function EffectRecovery({ jobId, status }: { jobId?: string; status: string }) {
  const action = useAction();
  // 요청한 뒤 상태가 바뀌어도 결과 안내가 사라지지 않게 한다.
  const [requested, setRequested] = useState(false);
  const refreshDeadline = useRef(0);
  const queryClient = useQueryClient();
  const recoverable = Boolean(jobId) && ['unknown', 'failed', 'blocked'].includes(status);
  const watching = Boolean(jobId) && (recoverable || requested);
  const reconciling = status === 'unknown' || requested;
  const job = useApi('getJob', { path: { job_id: jobId || '' } }, watching);
  const sync = useApi('getSync', {}, watching && reconciling);
  const { refetch: refetchJob } = job;
  const { refetch: refetchSync } = sync;
  useEffect(() => {
    if (!requested) return;
    const timer = setInterval(() => {
      if (Date.now() >= refreshDeadline.current) {
        clearInterval(timer);
        return;
      }
      void Promise.all([
        refetchJob({ cancelRefetch: false }),
        refetchSync({ cancelRefetch: false }),
      ]).then(([result]) => {
        if (
          result.data &&
          ['succeeded', 'failed', 'blocked', 'cancelled'].includes(result.data.status)
        ) {
          clearInterval(timer);
          void queryClient.invalidateQueries({ queryKey: ['getDelivery'] });
        }
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [requested, refetchJob, refetchSync, queryClient]);
  if (!jobId || !watching) return null;

  if (job.isError || (reconciling && sync.isError)) {
    return (
      <div className="subtle">
        <Result error={deliveryReadError(job.error || sync.error)} notice="" />
        <button
          type="button"
          className="secondary"
          disabled={job.isFetching || sync.isFetching}
          onClick={() => {
            if (job.isError) void job.refetch();
            if (reconciling && sync.isError) void sync.refetch();
          }}
        >
          전달 상태 다시 확인
        </button>
      </div>
    );
  }
  if (!job.data || (reconciling && !sync.data))
    return <LoadingSkeleton variant="line" label="전달 상태를 확인하고 있습니다." />;
  const latestStatus = job.data.status;
  const failed = latestStatus === 'failed' || latestStatus === 'blocked';
  const conflicted = action.error instanceof ApiError && action.error.status === 409;
  const view = reconciling
    ? reconciliationState(job.data, sync.data?.pending_pc_commands, conflicted)
    : null;
  const settled = view?.phase === 'confirmed' || view?.phase === 'failed';
  return (
    <div className="subtle" data-reconciliation={view?.phase}>
      <p role={requested ? 'status' : undefined}>
        {view?.message ??
          (status === 'unknown'
            ? '접수 여부 불명확 — 새 전송이나 저장 없이 읽기 대조만 요청합니다.'
            : '실패 원인을 확인한 후 안전한 복구만 가능합니다.')}
      </p>
      {job.data?.error && (
        <div role={failed ? 'alert' : undefined}>
          <p>
            서버 오류 ({job.data.error.code}):{' '}
            {getSafeErrorMessage(job.data.error.code, job.data.error.message)}
          </p>
          {failed && (
            <p>
              {job.data.error.retryable
                ? '서버가 허용한 실패 단계 복구를 요청할 수 있습니다. 아래 버튼을 사용합니다. 저장 전체를 다시 전송하지 않습니다.'
                : '서버가 안전 복구를 허용하지 않았습니다. 저장을 다시 요청하지 말고 오류 코드와 원인을 담당자에게 전달합니다.'}
            </p>
          )}
        </div>
      )}
      {status === 'unknown' && !settled && (
        <button
          type="button"
          disabled={action.busy || job.isFetching || sync.isFetching || view?.canRequest !== true}
          onClick={() => {
            refreshDeadline.current = Date.now() + 90_000;
            setRequested(true);
            void action.run(
              () =>
                call('reconcileUnknown', {
                  path: { job_id: jobId },
                  body: { resolution: 'request_reconciliation', reason: '외부 효과 읽기 대조' },
                }),
              '대조 요청을 접수했습니다. 성공 확정이 아닙니다.',
            );
          }}
        >
          읽기 대조 요청
        </button>
      )}
      {status !== 'unknown' && failed && job.data.error?.retryable && (
        <button
          type="button"
          disabled={action.busy}
          onClick={() =>
            void action.run(
              () => call('retryJob', { path: { job_id: jobId }, body: {} }),
              '안전 복구를 접수했습니다.',
            )
          }
        >
          실패 단계 복구
        </button>
      )}
      {/* 경합(409)은 위의 최신 상태 안내로 대신하고, 여전히 불명확할 때만 서버 사유를 함께 보인다. */}
      <Result
        error={conflicted && view && view.phase !== 'unknown' ? null : action.error}
        notice={action.notice}
      />
    </div>
  );
}

function Delivery({
  id,
  names,
  history = false,
}: {
  id: string;
  names: ReadonlyMap<string, string>;
  history?: boolean;
}) {
  const query = useApi('getDelivery', { path: { approval_id: id } });
  const queryClient = useQueryClient();
  const { refetch } = query;
  const inProgress = Boolean(
    query.data?.messages.some((message) =>
      ['pending', 'sending', 'retry_wait'].includes(message.status),
    ) ||
      query.data?.storage.some((task) =>
        ['pending', 'writing', 'retry_wait'].includes(task.status),
      ),
  );
  useEffect(() => {
    if (!inProgress || query.isError) return;
    const timer = setInterval(() => void refetch({ cancelRefetch: false }), 5000);
    return () => clearInterval(timer);
  }, [inProgress, query.isError, refetch]);
  const singleEmailStatus =
    query.data?.messages.length === 1 &&
    !query.data.storage.length &&
    query.data.messages[0].status === query.data.aggregate_status;
  return (
    <QueryState query={{ ...query, error: deliveryReadError(query.error) }}>
      {query.data && (
        <section className="delivery-detail" aria-label="전달 진행 상태">
          <button
            type="button"
            className="secondary"
            disabled={query.isFetching}
            onClick={() => {
              void refetch();
              for (const item of [
                ...(query.data?.messages ?? []),
                ...(query.data?.storage ?? []),
              ]) {
                if (item.job_id)
                  void queryClient.invalidateQueries({
                    queryKey: ['getJob', { job_id: item.job_id }],
                  });
              }
              void queryClient.invalidateQueries({ queryKey: ['getSync'] });
            }}
          >
            전달 상태 새로고침
          </button>
          {!singleEmailStatus && (
            <div className="delivery-aggregate">
              <div>
                <h4>이메일 및 파일 전달</h4>
                <p className="muted">
                  {query.data.aggregate_status === 'accepted'
                    ? '전달이 접수되었습니다.'
                    : query.data.aggregate_status === 'partial'
                      ? '일부 항목만 처리되었습니다. 아래에서 항목별 상태를 확인하시기 바랍니다.'
                      : query.data.aggregate_status === 'unknown'
                        ? '전달 결과를 확인할 수 없습니다. 자동으로 다시 보내지 않습니다.'
                        : query.data.aggregate_status === 'failed' ||
                            query.data.aggregate_status === 'blocked'
                          ? '전달이 완료되지 않았습니다. 실패한 항목의 안내를 확인합니다.'
                          : '전달 결과를 확인하고 있습니다.'}
                </p>
              </div>
              <Status value={query.data.aggregate_status} />
            </div>
          )}
          {query.data.messages.map((message) => (
            <section className="delivery-channel" aria-label="이메일 전달" key={message.id}>
              {(singleEmailStatus || message.status !== 'accepted') && (
                <Status value={message.status} />
              )}
              {message.status === 'unknown' && (
                <p className="delivery-status-note">
                  접수 여부를 확인하지 못했습니다.
                  <br />
                  자동으로 다시 보내지 않습니다.
                </p>
              )}
              <EffectRecovery jobId={message.job_id} status={message.status} />
              {history && message.recipients.length > 0 && (
                <div className="receipt-columns">
                  <span>수신자</span>
                  <span>상태</span>
                </div>
              )}
              <ul className="delivery-recipient-list">
                {message.recipients.map((recipient) => (
                  <li key={recipient.id} className="delivery-recipient-entry">
                    <div className="delivery-recipient-main">
                      <strong>{recipientLabel(recipient.email, names)}</strong>
                      <span data-unavailable={!recipient.registered_at_delivery}>
                        {!recipient.registered_at_delivery
                          ? '불가'
                          : recipient.confirmed_at
                            ? '확인 완료'
                            : '대기'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {query.data.storage.map((task) => (
            <section className="delivery-channel" data-testid="storage-task" key={task.id}>
              <div className="delivery-channel-heading">
                <h5>연결된 파일 저장</h5>
                <Status value={task.status} />
              </div>
              <EffectRecovery jobId={task.job_id} status={task.status} />
              <ul className="delivery-storage-list">
                {task.items.map((item) => (
                  <li key={item.role}>
                    <span>
                      {{ pdf: 'PDF', json: '보고서 데이터', manifest: '전달 기록' }[item.role]}
                    </span>
                    <Status value={item.status} />
                    {item.sha256 && (
                      <details className="diagnostic-details">
                        <summary>파일 검증 정보</summary>
                        <code>{item.sha256}</code>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      )}
    </QueryState>
  );
}

type ReceiptFilter = 'all' | 'open' | 'confirmed';
const receiptFilters: [ReceiptFilter, string][] = [
  ['all', '받은 보고서'],
  ['open', '확인 대기'],
  ['confirmed', '수신 확인 완료'],
];
function matchesReceipt(report: ReceivedReport, filter: ReceiptFilter) {
  if (filter === 'open') return !report.confirmed_at;
  if (filter === 'confirmed') return Boolean(report.confirmed_at);
  return true;
}
function ReportIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4" />
    </svg>
  );
}

export function ReceivedReports({
  initialId,
  inbox = false,
}: {
  initialId?: string;
  inbox?: boolean;
}) {
  const query = usePagedApi('listReceivedReports');
  const [id, setId] = useState(initialId || '');
  const detail = useRevealDetail(id);
  const practice = useFlowPracticeNavigation();
  const timezone = useSession()?.timezone;
  const range = useHistoryRange(timezone);
  const searching = useHistoryPages(inbox && range.active, query);
  const [filter, setFilter] = useState<ReceiptFilter>('all');
  const rangedItems = query.data?.items.filter((report) => range.includes(report.expires_at)) ?? [];
  const visibleItems = inbox
    ? rangedItems.filter((report) => matchesReceipt(report, filter))
    : rangedItems;
  const hasReports = Boolean(query.data?.items.length);
  const practiceReport =
    query.data?.items.find((report) => report.recipient_id === id) || query.data?.items[0];
  const selected = query.data?.items.find((report) => report.recipient_id === id);
  // 보기·기간을 바꿔 목록에서 빠진 보고서는 상세도 닫는다. 목록을 다 찾기 전에는 외부 링크로 연 선택을 둔다.
  const viewKey = `${filter}|${range.key}`;
  const checkedView = useRef(viewKey);
  const listed = visibleItems.some((report) => report.recipient_id === id);
  const located = Boolean(selected) || (Boolean(query.data) && !searching);
  useEffect(() => {
    if (checkedView.current === viewKey || !located) return;
    checkedView.current = viewKey;
    if (inbox && !listed) setId('');
  }, [viewKey, located, inbox, listed]);
  const receivedPracticeSteps: DriveStep[] = hasReports
    ? [
        {
          element: '#flow-practice-received-first',
          advanceOn: 'click',
          popover: {
            title: '받은 보고서를 엽니다',
            description:
              '목록에서 보고서 제목을 선택하면 파일과 수신 확인 상태가 바로 아래에 열립니다.',
            side: 'bottom',
          },
        },
        {
          element: '#flow-practice-received-detail',
          popover: {
            title: 'PDF와 함께 받은 자료를 확인합니다',
            description: '보고서 파일과 공개된 자료를 확인한 뒤 수신 확인을 완료합니다.',
            side: 'top',
          },
        },
        ...(practiceReport?.confirmed_at
          ? []
          : [
              {
                element: '#flow-practice-confirm-button',
                advanceOn: 'click',
                popover: {
                  title: '수신 확인을 기록합니다',
                  description:
                    '수신 확인을 누르면 열람 기록도 함께 저장됩니다. 후속 증빙이 배정되었다면 증빙 관리에서 이어서 제출합니다.',
                  side: 'top' as const,
                },
              },
            ]),
      ]
    : [
        {
          element: '#flow-practice-received-empty',
          popover: {
            title: '아직 전달된 보고서가 없습니다',
            description:
              '작성자가 이 수신 계정을 추가하고 검토자가 승인해야 실제 보고서가 도착합니다. 작성으로 돌아가 전달 대상을 확인합니다.',
            side: 'bottom',
          },
        },
        {
          element: '#flow-practice-received-empty-continue',
          advanceOn: 'click',
          popover: {
            title: '작성 흐름으로 돌아갑니다',
            description:
              '실제 보고서 요청을 완성한 뒤 수신 역할로 돌아오면 이 화면에서 확인과 증빙을 이어갑니다.',
            side: 'top',
          },
        },
      ];
  const content = (
    <>
      <QueryState query={query}>
        {practice?.role === 'recipient' && query.data && (
          <FlowPracticeGuide
            enabled
            tourId={hasReports ? 'recipient-received-reports' : 'recipient-received-reports-empty'}
            label="받은 보고서 실습 안내 다시 보기"
            steps={receivedPracticeSteps}
          />
        )}
        <ul className="resource-list" aria-label="받은 보고서 목록">
          {visibleItems.map((report, index) => (
            <li key={report.recipient_id}>
              <button
                id={index === 0 ? 'flow-practice-received-first' : undefined}
                type="button"
                className="resource-list-entry"
                aria-pressed={id === report.recipient_id}
                aria-expanded={id === report.recipient_id}
                aria-controls={
                  id === report.recipient_id ? 'flow-practice-received-detail' : undefined
                }
                onClick={() =>
                  setId((current) => (current === report.recipient_id ? '' : report.recipient_id))
                }
              >
                {inbox && (
                  <span className="hz-li-ico" aria-hidden="true">
                    <ReportIcon />
                  </span>
                )}
                <span className="resource-list-copy">
                  <strong>{report.title}</strong>
                  <small
                    className={
                      inbox ? `hz-tag ${report.confirmed_at ? 'is-done' : 'is-wait'}` : undefined
                    }
                    data-state={report.confirmed_at ? 'confirmed' : 'open'}
                  >
                    {report.confirmed_at
                      ? '수신 확인 완료'
                      : report.viewed_at
                        ? inbox
                          ? '열람 기록됨'
                          : '열람 기록됨 · 수신 확인 필요'
                        : inbox
                          ? '확인 대기'
                          : '열람·수신 확인 대기'}
                  </small>
                  <small>
                    보존 기한 · <DateTime value={report.expires_at} timezone={timezone} />
                  </small>
                </span>
                {!inbox && (
                  <span className="resource-list-action" aria-hidden="true">
                    {id === report.recipient_id ? '선택됨' : '열기'}
                  </span>
                )}
              </button>
              {!inbox && id === report.recipient_id && (
                <ReceivedDetail key={id} id={id} inbox={false} />
              )}
            </li>
          ))}
        </ul>
        {!searching &&
          !visibleItems.length &&
          (range.active ? (
            <p className="history-empty muted" role="status">
              이 기간에 보존 기한이 끝나는 보고서가 없습니다.
            </p>
          ) : inbox && rangedItems.length ? (
            <p className="hz-empty" role="status">
              이 보기에 해당하는 보고서가 없습니다.
            </p>
          ) : practice?.role === 'recipient' ? (
            <section className="flow-practice-review-empty" id="flow-practice-received-empty">
              <h3>전달된 보고서가 아직 없습니다</h3>
              <p>
                수신 대상에 Flow 수신자를 추가하고, 검토자가 승인한 뒤 전달이 접수되면 여기에
                보고서가 나타납니다.
              </p>
              <button
                id="flow-practice-received-empty-continue"
                type="button"
                onClick={() => void practice.switchRole('flow')}
              >
                작성 단계에서 전달 대상 확인하기 →
              </button>
            </section>
          ) : (
            <Empty text="받은 보고서가 없습니다." />
          ))}
        {searching ? (
          <LoadingSkeleton variant="line" label="조회 중…" />
        ) : (
          <PageMore query={query} />
        )}
      </QueryState>
      {!inbox && id && query.data && !selected && <ReceivedDetail key={id} id={id} inbox={false} />}
    </>
  );
  if (inbox) {
    const counts = {
      all: rangedItems.length,
      open: rangedItems.filter((report) => matchesReceipt(report, 'open')).length,
      confirmed: rangedItems.filter((report) => matchesReceipt(report, 'confirmed')).length,
    };
    return (
      <div className="hz-library">
        <HistoryRange label="보존 기한" active={range.active} onApply={range.setRange} />
        <fieldset className="hz-seg">
          <legend className="visually-hidden">받은 보고서 보기</legend>
          {receiptFilters.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label} <em>{counts[value]}</em>
            </button>
          ))}
        </fieldset>
        <div className="hz-split">
          <div className="hz-list hz-library-list">{content}</div>
          <aside className="hz-aside" aria-label="선택한 보고서" ref={detail} tabIndex={-1}>
            {id ? (
              <ReceivedDetail key={id} id={id} inbox />
            ) : (
              <section className="hz-pane hz-pane-empty">
                <DeskMascot name="cat-upload" width={96} height={89} />
                <p>
                  왼쪽 목록에서 보고서를 고르면 <b>파일과 수신 확인</b>이 여기에 열려요.
                </p>
              </section>
            )}
            <div className="hz-note">
              <DeskMascot name="cat-question" width={54} height={50} />
              <p>
                후속 증빙이 배정되면 <b>증빙 관리</b>에서 이어서 제출해요.
              </p>
            </div>
          </aside>
        </div>
      </div>
    );
  }
  return (
    <Panel title="받은 보고서" sub="보고서 파일과 수신 확인 상태를 확인합니다.">
      {content}
    </Panel>
  );
}

function InboxFile({ file, kind }: { file: FileRef; kind: string }) {
  const action = useAction();
  return (
    <li>
      <div>
        <small>{kind}</small>
        <strong>{file.filename}</strong>
      </div>
      <DownloadButton
        label={`${action.error ? '다운로드 다시 시도' : '다운로드'} · ${file.filename}`}
        busy={action.busy}
        onClick={() => void action.run(() => download(file), '', { invalidateQueries: false })}
      />
      {action.error ? (
        <p role="alert" className="error">
          다운로드하지 못했습니다. 접근 권한과 보존 기한을 확인합니다.
        </p>
      ) : null}
    </li>
  );
}

function ReceivedDetail({ id, inbox }: { id: string; inbox: boolean }) {
  const query = useApi('getReceivedReport', { path: { recipient_id: id } });
  const action = useAction();
  const report = query.data;
  const queryClient = useQueryClient();
  const viewRequested = useRef(false);
  const [viewKey] = useState(() => crypto.randomUUID());
  const view = useMutation({
    mutationFn: () =>
      call('recordReceiptView', { path: { recipient_id: id }, body: {}, key: viewKey }),
    onSuccess: (receipt) => {
      queryClient.setQueryData<ReceivedReport>(
        ['getReceivedReport', { recipient_id: id }, {}],
        (old) => (old ? { ...old, viewed_at: receipt.viewed_at ?? old.viewed_at } : old),
      );
      void queryClient.invalidateQueries({ queryKey: ['listReceivedReports'] });
    },
  });
  const { mutate: recordView } = view;
  useEffect(() => {
    if (!report || report.viewed_at || report.confirmed_at || viewRequested.current) return;
    viewRequested.current = true;
    recordView();
  }, [report, recordView]);
  const timezone = useSession()?.timezone;
  const confirmButton = report && (
    <button
      id="flow-practice-confirm-button"
      type="button"
      className={inbox ? 'hz-ob is-primary hz-ob-full' : undefined}
      disabled={action.busy || Boolean(report.confirmed_at)}
      onClick={() =>
        void action.run(
          () =>
            call('confirmReceipt', {
              path: { recipient_id: id },
              body: {},
            }),
          '수신 확인을 저장했습니다.',
        )
      }
    >
      {report.confirmed_at ? '수신 확인 완료' : '수신 확인'}
    </button>
  );
  return (
    <QueryState query={query}>
      {report && (
        <section
          className={inbox ? 'hz-pane received-report-detail' : 'received-report-detail'}
          id="flow-practice-received-detail"
          aria-labelledby="received-report-title"
        >
          {inbox && (
            <>
              <span className={`hz-tag ${report.confirmed_at ? 'is-done' : 'is-wait'}`}>
                {report.confirmed_at
                  ? '수신 확인 완료'
                  : report.viewed_at
                    ? '열람 기록됨 · 수신 확인 필요'
                    : '수신 확인 필요'}
              </span>
              <h3 id="received-report-title">{report.title}</h3>
            </>
          )}
          <div className="received-report-heading" hidden={inbox}>
            <div>
              <p className="eyebrow">선택한 보고서</p>
              {!inbox && <h3 id="received-report-title">{report.title}</h3>}
            </div>
            <span className="status" data-state={report.confirmed_at ? 'confirmed' : 'open'}>
              {report.confirmed_at
                ? '수신 확인 완료'
                : report.viewed_at
                  ? '열람 기록됨 · 확인 필요'
                  : '확인 필요'}
            </span>
          </div>
          {!inbox && !report.confirmed_at && (
            <p className="receipt-guidance" role="status">
              {report.viewed_at
                ? '열람 기록이 있습니다. 내용을 확인했다면 수신 확인을 남겨 주시기 바랍니다.'
                : '수신 확인을 누르면 열람 기록도 함께 저장됩니다.'}
            </p>
          )}
          {view.isError && !report.viewed_at && !report.confirmed_at && (
            <p role="alert">
              열람 기록을 저장하지 못했습니다. 수신 확인은 별도로 진행할 수 있습니다.{' '}
              <button type="button" className="secondary" onClick={() => recordView()}>
                열람 기록 다시 저장
              </button>
            </p>
          )}
          {inbox ? (
            <ul className="inbox-files">
              <InboxFile file={report.pdf} kind="보고서" />
              {report.permitted_attachments.map((file) => (
                <InboxFile key={file.id} file={file} kind="첨부파일" />
              ))}
            </ul>
          ) : (
            <div className="received-report-files">
              <section>
                <h4>보고서</h4>
                <FileButton file={report.pdf} />
              </section>
              {report.permitted_attachments.length > 0 && (
                <section>
                  <h4>함께 받은 자료</h4>
                  <ul>
                    {report.permitted_attachments.map((file) => (
                      <li key={file.id}>
                        <FileButton file={file} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
          <dl className="receipt-record">
            <dt>보존 기한</dt>
            <dd>
              <DateTime value={report.expires_at} timezone={timezone} />
            </dd>
            <dt>열람 기록</dt>
            <dd>
              {report.viewed_at ? (
                <DateTime value={report.viewed_at} timezone={timezone} />
              ) : (
                '기록 없음'
              )}
            </dd>
            <dt>수신 확인</dt>
            <dd>
              {report.confirmed_at ? (
                <DateTime value={report.confirmed_at} timezone={timezone} />
              ) : (
                '확인 전'
              )}
            </dd>
          </dl>
          {inbox ? (
            !report.confirmed_at && confirmButton
          ) : (
            <div className="row receipt-actions">{confirmButton}</div>
          )}
          <ErrorState error={action.error} />
          {action.notice && <CompletionToast label={action.notice} />}
        </section>
      )}
    </QueryState>
  );
}
