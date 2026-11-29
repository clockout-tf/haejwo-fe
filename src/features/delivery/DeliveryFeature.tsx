'use client';

import { useState } from 'react';
import { call } from '@/shared/api/client';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, FileButton, PageMore, Panel, QueryState, Result, Status } from '@/shared/ui';

export function DeliveryHistory({ reportId }: { reportId: string }) {
  const query = usePagedApi('listApprovals', { path: { report_id: reportId } });
  return (
    <section>
      <h3>승인 및 전달 이력</h3>
      <QueryState query={query}>
        {query.data?.items.map((approval) => (
          <div className="item" key={approval.id}>
            <p>
              승인 {approval.approved_at} · {approval.revision_id}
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
                <p key={recipient.id}>
                  {recipient.email} · {recipient.accepted_at ? '발송 접수' : '접수 확인 전'}
                  {' · '}
                  {recipient.registered_at_delivery ? '가입 수신자' : '이메일 수신자'}
                </p>
              ))}
            </div>
          ))}
          {query.data.storage.map((task) => (
            <div className="item" data-testid="storage-task" key={task.id}>
              외부 저장 <Status value={task.status} />
              <EffectRecovery jobId={task.job_id} status={task.status} />
              {task.items.map((item) => (
                <p key={item.role}>
                  {item.role} · {item.status} · {item.sha256}
                </p>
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
  return (
    <QueryState query={query}>
      {report && (
        <div className="subtle">
          <h3>{report.title}</h3>
          <p>
            승인 버전 {report.revision_id} · {report.expires_at}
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
          <p>
            열람: {report.viewed_at || '미기록'} · 수신 확인: {report.confirmed_at || '미확인'}
          </p>
          <Result error={action.error} notice={action.notice} />
        </div>
      )}
    </QueryState>
  );
}
