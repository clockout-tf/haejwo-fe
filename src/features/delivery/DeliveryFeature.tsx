'use client';

import { useState } from 'react';
import { useSession } from '@/features/auth';
import { call } from '@/shared/api/client';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, FileButton, PageMore, Panel, QueryState, Result, Status } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';

export function DeliveryHistory({ reportId }: { reportId: string }) {
  const timezone = useSession()?.timezone;
  const query = usePagedApi('listApprovals', { path: { report_id: reportId } });
  return (
    <section>
      <h3>승인 및 전달 이력</h3>
      <QueryState query={query}>
        {query.data?.items.map((approval) => (
          <div className="item" key={approval.id}>
            <p>
              승인 <DateTime value={approval.approved_at} timezone={timezone} />
            </p>
            <Delivery id={approval.id} />
          </div>
        ))}
        {!query.data?.items.length && <Empty text="승인 기록이 없습니다." />}
        <PageMore query={query} />
      </QueryState>
    </section>
  );
}

function EffectRecovery({ jobId, status }: { jobId?: string; status: string }) {
  const recoverable = Boolean(jobId) && ['unknown', 'failed', 'blocked'].includes(status);
  const job = useApi('getJob', { path: { job_id: jobId || '' } }, recoverable);
  const action = useAction();
  if (!jobId || !recoverable) return null;

  return (
    <div className="subtle">
      <p>
        {status === 'unknown'
          ? '접수 여부 불명확 — 새 전송이나 저장 없이 읽기 대조만 요청합니다.'
          : '실패 원인을 확인한 후 안전한 복구만 가능합니다.'}
      </p>
      {job.data?.error && <p>{job.data.error.message}</p>}
      {status === 'unknown' && (
        <button
          type="button"
          disabled={action.busy}
          onClick={() =>
            void action.run(
              () =>
                call('reconcileUnknown', {
                  path: { job_id: jobId },
                  body: { resolution: 'request_reconciliation', reason: '외부 효과 읽기 대조' },
                }),
              '대조 요청을 접수했습니다. 성공 확정이 아닙니다.',
            )
          }
        >
          읽기 대조 요청
        </button>
      )}
      {status !== 'unknown' && job.data?.error?.retryable && job.data.status !== 'unknown' && (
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
      <Result error={action.error} notice={action.notice} />
    </div>
  );
}

function Delivery({ id }: { id: string }) {
  const query = useApi('getDelivery', { path: { approval_id: id } });
  const timezone = useSession()?.timezone;
  return (
    <QueryState query={query}>
      {query.data && (
        <>
          <p>
            전달 종합 상태 <Status value={query.data.aggregate_status} />
          </p>
          {query.data.messages.map((message) => (
            <div className="item" key={message.id}>
              Gmail <Status value={message.status} />
              {message.status === 'unknown' && <p>접수 여부 불명확. 자동 재발송하지 않습니다.</p>}
              <EffectRecovery jobId={message.job_id} status={message.status} />
              {message.recipients.map((recipient) => (
                <div key={recipient.id}>
                  <p>
                    {recipient.email} ·{' '}
                    {recipient.accepted_at ? 'Gmail 발송 접수' : 'Gmail 접수 확인 전'}
                  </p>
                  {recipient.registered_at_delivery ? (
                    <p>
                      {recipient.confirmed_at ? (
                        <>
                          수신 확인 완료 ·{' '}
                          <DateTime value={recipient.confirmed_at} timezone={timezone} />
                        </>
                      ) : recipient.viewed_at ? (
                        <>
                          열람 완료 · 확인 대기 ·{' '}
                          <DateTime value={recipient.viewed_at} timezone={timezone} />
                        </>
                      ) : (
                        '가입 수신자 · 열람 및 확인 대기'
                      )}
                    </p>
                  ) : (
                    <p>이메일 수신자 · 서비스 내 열람·확인 기록 없음</p>
                  )}
                </div>
              ))}
            </div>
          ))}
          {query.data.storage.map((task) => (
            <div className="item" data-testid="storage-task" key={task.id}>
              외부 저장 <Status value={task.status} />
              <EffectRecovery jobId={task.job_id} status={task.status} />
              {task.items.map((item) => (
                <details key={item.role} className="diagnostic-details">
                  <summary>
                    {item.role} · <Status value={item.status} />
                  </summary>
                  <p>
                    파일 검증값 <code>{item.sha256}</code>
                  </p>
                </details>
              ))}
            </div>
          ))}
        </>
      )}
    </QueryState>
  );
}

export function ReceivedReports({ initialId }: { initialId?: string }) {
  const query = usePagedApi('listReceivedReports');
  const [id, setId] = useState(initialId || '');
  return (
    <Panel title="수신 보고서">
      <QueryState query={query}>
        {query.data?.items.map((report) => (
          <div className="item" key={report.recipient_id}>
            <button type="button" className="secondary" onClick={() => setId(report.recipient_id)}>
              {report.title}
            </button>{' '}
            {report.confirmed_at ? '수신 확인 완료' : '확인 필요'}
          </div>
        ))}
        {!query.data?.items.length && <Empty />}
        <PageMore query={query} />
      </QueryState>
      {id && <ReceivedDetail key={id} id={id} />}
    </Panel>
  );
}

function ReceivedDetail({ id }: { id: string }) {
  const query = useApi('getReceivedReport', { path: { recipient_id: id } });
  const action = useAction();
  const report = query.data;
  const timezone = useSession()?.timezone;
  return (
    <QueryState query={query}>
      {report && (
        <div className="subtle">
          <h3>{report.title}</h3>
          <p>
            보존 기한 <DateTime value={report.expires_at} timezone={timezone} />
          </p>
          <FileButton file={report.pdf} />
          {report.permitted_attachments.map((file) => (
            <FileButton key={file.id} file={file} />
          ))}
          <div className="row">
            <button
              type="button"
              className="secondary"
              disabled={action.busy || Boolean(report.viewed_at)}
              onClick={() =>
                void action.run(() =>
                  call('recordReceiptView', {
                    path: { recipient_id: id },
                    body: {},
                  }),
                )
              }
            >
              서비스 내 열람 기록
            </button>
            <button
              type="button"
              disabled={action.busy || Boolean(report.confirmed_at)}
              onClick={() =>
                void action.run(() =>
                  call('confirmReceipt', {
                    path: { recipient_id: id },
                    body: {},
                  }),
                )
              }
            >
              확인했습니다
            </button>
          </div>
          <dl className="receipt-record">
            <dt>열람</dt>
            <dd>
              {report.viewed_at ? (
                <DateTime value={report.viewed_at} timezone={timezone} />
              ) : (
                '미기록'
              )}
            </dd>
            <dt>수신 확인</dt>
            <dd>
              {report.confirmed_at ? (
                <DateTime value={report.confirmed_at} timezone={timezone} />
              ) : (
                '미확인'
              )}
            </dd>
          </dl>
          <details className="diagnostic-details">
            <summary>승인 버전 식별자</summary>
            <code>{report.revision_id}</code>
          </details>
          <Result error={action.error} notice={action.notice} />
        </div>
      )}
    </QueryState>
  );
}
