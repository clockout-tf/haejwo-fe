'use client';

import { useRef, useState } from 'react';
import { EvidenceDialog } from '@/features/evidence';
import { useRequestDetails } from '@/features/reminder/Checklist';
import { call } from '@/shared/api/client';
import type { Confirmation, Request, ReviewSummary } from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, QueryState, Result } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { useHistoryPages } from '@/shared/ui/HistoryRange';
import './confirmations.css';

import { exclusionReason, statusNames } from '@/shared/ui/confirmation';

const workStates = { open: '처리 대기', completed: '완료', closed: '종료' };

type InboxProps = {
  reviews: ReviewSummary[];
  timezone?: string;
  onOpen: (request: Request, openEvidence?: () => void) => void;
  openingRequestId: string | null;
};

function summary(item: Confirmation, timezone?: string) {
  if (item.classification === 'excluded') return exclusionReason(item);
  if (item.classification === 'confirmed' && item.confirmed_at) {
    return (
      <>
        확인 · <DateTime value={item.confirmed_at} timezone={timezone} />
      </>
    );
  }
  if (item.opportunity_at) {
    return (
      <>
        확인 가능 시점 · <DateTime value={item.opportunity_at} timezone={timezone} />
      </>
    );
  }
  return '확인 가능 시점이 기록되지 않았습니다.';
}

function CorrectionForm({ id, active }: { id: string; active: boolean }) {
  const [reason, setReason] = useState('');
  const key = useRef<string | null>(null);
  const action = useAction();
  if (!active && !reason) return null;
  if (action.notice)
    return (
      <p className="correction-sent" hidden={!active} role="status">
        {action.notice}
      </p>
    );
  return (
    <details className="correction" hidden={!active}>
      <summary>정정 요청</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!reason.trim() || action.busy) return;
          key.current ??= crypto.randomUUID();
          const requestKey = key.current;
          void action.run(
            () =>
              call('requestCorrection', {
                key: requestKey,
                path: { confirmation_id: id },
                body: { reason: reason.trim() },
              }),
            '정정 요청을 접수했습니다.',
          );
        }}
      >
        <label>
          정정 사유
          <textarea
            required
            rows={3}
            disabled={action.busy}
            value={reason}
            onChange={(event) => {
              key.current = null;
              setReason(event.target.value);
            }}
          />
        </label>
        <Result error={action.error} notice="" />
        <button type="submit" disabled={action.busy || !reason.trim()}>
          {action.busy ? '제출 중…' : '정정 요청 제출'}
        </button>
      </form>
    </details>
  );
}

function RecordFacts({
  item,
  request,
  timezone,
}: {
  item: Confirmation;
  request?: Request;
  timezone?: string;
}) {
  return (
    <dl className="confirmation-facts">
      {request && (
        <div>
          <dt>업무 상태</dt>
          <dd>{workStates[request.status]}</dd>
        </div>
      )}
      {request?.deadline_at && (
        <div>
          <dt>업무 마감</dt>
          <dd>
            <DateTime value={request.deadline_at} timezone={timezone} />
          </dd>
        </div>
      )}
      {item.opportunity_at && (
        <div>
          <dt>확인 가능 시점</dt>
          <dd>
            <DateTime value={item.opportunity_at} timezone={timezone} />
          </dd>
        </div>
      )}
      {item.classification === 'confirmed' && item.confirmed_at && (
        <div>
          <dt>확인 시각</dt>
          <dd>
            <DateTime value={item.confirmed_at} timezone={timezone} />
          </dd>
        </div>
      )}
      {item.classification === 'confirmed' && item.confirmation_kind && (
        <div>
          <dt>확인 방식</dt>
          <dd>{item.confirmation_kind === 'explicit' ? '직접 확인' : '업무 처리로 확인'}</dd>
        </div>
      )}
      {item.classification === 'excluded' && (
        <div>
          <dt>제외 사유</dt>
          <dd>{exclusionReason(item)}</dd>
        </div>
      )}
    </dl>
  );
}

export function Confirmations({ reviews, timezone, onOpen, openingRequestId }: InboxProps) {
  const records = usePagedApi('listConfirmations');
  const items = records.data?.items ?? [];
  const [selectedId, setSelectedId] = useState('');
  const [evidence, setEvidence] = useState<{ id: string; title: string } | null>(null);
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  // Listing requests is read-only. Opening an individual request may change its confirmation.
  const requests = usePagedApi('listRequests', { query: { limit: 100 } }, items.length > 0);
  const byId = new Map(requests.data?.items.map((request) => [request.id, request]));
  const resolving = useHistoryPages(
    items.some((item) => !byId.has(item.request_id)),
    requests,
  );
  const related = items.flatMap((item) => byId.get(item.request_id) ?? []);
  const describeRequest = useRequestDetails(related, reviews);
  const work = new Map(related.map((request) => [request.id, describeRequest(request)]));
  const details = selected && work.get(selected.request_id);
  const request = details?.request;
  const back = useRef<HTMLButtonElement>(null);
  const lastRow = useRef<HTMLButtonElement>(null);

  function selectRow(id: string, button: HTMLButtonElement) {
    lastRow.current = button;
    setSelectedId(id);
    requestAnimationFrame(() => {
      if (back.current?.offsetWidth) back.current.focus();
    });
  }

  return (
    <section className="confirmation-inbox" aria-label="내 알림">
      <QueryState query={records}>
        {!selected ? (
          <Empty text="받은 알림이 없습니다." />
        ) : (
          <div className="confirmation-layout" data-selected={selectedId === selected.id}>
            <div className="confirmation-list">
              <h2>
                내 알림{' '}
                <small>
                  {items.length}건{records.hasNextPage && ' 이상'}
                </small>
              </h2>
              <ul>
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={selected.id === item.id}
                      onClick={(event) => selectRow(item.id, event.currentTarget)}
                    >
                      <strong>{work.get(item.request_id)?.title ?? '업무 확인 기록'}</strong>
                      <span className="confirmation-state" data-status={item.classification}>
                        {statusNames[item.classification]}
                      </span>
                      <small>{summary(item, timezone)}</small>
                    </button>
                  </li>
                ))}
              </ul>
              <PageMore query={records} />
            </div>
            <section className="confirmation-detail" aria-label="알림 상세">
              <button
                type="button"
                className="text-button back-to-inbox"
                ref={back}
                onClick={() => {
                  setSelectedId('');
                  requestAnimationFrame(() => lastRow.current?.focus());
                }}
              >
                목록으로
              </button>
              <span className="confirmation-state" data-status={selected.classification}>
                {statusNames[selected.classification]}
              </span>
              <h2>{details?.title ?? '업무 확인 기록'}</h2>
              {!request && (
                <p className="muted">
                  {requests.isLoading || resolving
                    ? '관련 업무를 불러오는 중입니다.'
                    : '관련 업무 정보를 불러올 수 없습니다.'}
                </p>
              )}
              {requests.error && !request && (
                <button type="button" className="secondary" onClick={() => void requests.refetch()}>
                  다시 조회
                </button>
              )}
              {selected.classification === 'unavailable' && (
                <p className="muted">현재 확인 여부를 판단할 수 없습니다.</p>
              )}
              <RecordFacts item={selected} request={request} timezone={timezone} />
              {details && request?.status === 'open' && (
                <button
                  type="button"
                  className="primary"
                  disabled={openingRequestId !== null}
                  aria-haspopup={request.kind === 'evidence' ? 'dialog' : undefined}
                  onClick={() => {
                    if (request.kind === 'evidence') {
                      onOpen(request, () =>
                        setEvidence({ id: request.subject_id, title: details.title }),
                      );
                    } else onOpen(request);
                  }}
                >
                  {openingRequestId === request.id ? '업무 여는 중…' : details.label}
                </button>
              )}
              {items.map((item) => (
                <CorrectionForm key={item.id} id={item.id} active={item.id === selected.id} />
              ))}
            </section>
          </div>
        )}
      </QueryState>
      <div className="report-inbox">
        <EvidenceDialog
          id={evidence?.id ?? ''}
          title={evidence?.title ?? '증빙 요청'}
          onClose={() => setEvidence(null)}
        />
      </div>
    </section>
  );
}
