'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Modal } from '@/features/personalization';
import { ApiError, call } from '@/shared/api/client';
import type { ClassificationRequest } from '@/shared/api/generated/types';
import { useAction, type usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, QueryState, Result } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { levelNames } from './presentation';

export function ClassificationRequestsPanel({
  query,
}: {
  query: ReturnType<typeof usePagedApi<'listClassificationRequests'>>;
}) {
  const [notice, setNotice] = useState<{ message: string } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const [conflictMessage, setConflictMessage] = useState('');
  const [refreshError, setRefreshError] = useState('');
  return (
    <>
      {notice && (
        <div className="toast selection-toast" role="status" aria-atomic="true">
          {notice.message}
        </div>
      )}
      {conflictMessage && <p role="alert">{conflictMessage}</p>}
      {refreshError && (
        <div role="alert">
          <p>{refreshError}</p>
          <button
            type="button"
            className="secondary"
            disabled={query.isFetching}
            onClick={() => {
              void query.refetch({ throwOnError: true }).then(
                () => setRefreshError(''),
                () => undefined,
              );
            }}
          >
            {query.isFetching ? '대기 목록 확인 중' : '대기 목록 다시 조회'}
          </button>
        </div>
      )}
      <QueryState query={query}>
        {query.data?.items.map((request) => (
          <ClassificationRequestDecision
            key={request.id}
            request={request}
            onDecided={(message) => setNotice({ message })}
            onConflict={(message) => setConflictMessage(message)}
            onRefreshFailure={() =>
              setRefreshError(
                '결정은 저장됐지만 대기 목록을 갱신하지 못했습니다. 최신 상태를 다시 조회해야 합니다.',
              )
            }
          />
        ))}
        {!query.data?.items.length && <Empty text="승인 대기 요청이 없습니다." />}
        <PageMore query={query} />
      </QueryState>
    </>
  );
}

function ClassificationRequestDecision({
  request,
  onDecided,
  onConflict,
  onRefreshFailure,
}: {
  request: ClassificationRequest;
  onDecided: (message: string) => void;
  onConflict: (message: string) => void;
  onRefreshFailure: () => void;
}) {
  const action = useAction();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<'approve' | 'reject' | ''>('');
  const [reason, setReason] = useState('');
  const [decisionStored, setDecisionStored] = useState(false);
  const canDecide = request.can_decide === true;

  async function decide() {
    if (!decision || !reason.trim()) throw new ApiError('승인 또는 반려 사유를 입력합니다.');
    try {
      return await call('decideClassificationRequest', {
        path: { request_id: request.id },
        body: {
          decision,
          reason: reason.trim(),
          expected_policy_version: request.policy_version,
        },
        key: crypto.randomUUID(),
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        onConflict(error.message);
        await queryClient.invalidateQueries({ queryKey: ['listClassificationRequests'] });
      }
      throw error;
    }
  }

  const kind = request.resource_type === 'document' ? '문서' : '보고서';
  const title = request.resource_title || `${kind} · ${request.resource_id}`;
  const change =
    levelNames[request.current_classification] +
    ' → ' +
    levelNames[request.requested_classification];
  return (
    <div className="grade-request">
      <button
        type="button"
        className="grade-row"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <span>
          <strong>{title}</strong>
          <small>
            {request.requester_name && `${request.requester_name} · `}
            {change}
          </small>
        </span>
        <small>
          {request.decision_due_at && (
            <>
              승인 기한 <DateTime value={request.decision_due_at} />
            </>
          )}
        </small>
        <span>{decisionStored ? '저장 완료' : canDecide ? '검토하기' : '읽기 전용'}</span>
      </button>
      {open && (
        <Modal open onClose={() => setOpen(false)} title={`${kind} 기밀 등급 변경`}>
          <div className="grade-body">
            <h3>{title}</h3>
            <dl>
              <dt>요청자</dt>
              <dd>{request.requester_name || '정보 없음'}</dd>
              <dt>등급 변경</dt>
              <dd>{change}</dd>
              {request.effective_classification !== request.current_classification && (
                <>
                  <dt>현재 적용 등급</dt>
                  <dd>{levelNames[request.effective_classification]}</dd>
                </>
              )}
              <dt>변경 요청 사유</dt>
              <dd>{request.request_reason || '정보 없음'}</dd>
              {request.decision_due_at && (
                <>
                  <dt>승인 기한</dt>
                  <dd>
                    <DateTime value={request.decision_due_at} />
                  </dd>
                </>
              )}
            </dl>
            {canDecide ? (
              <>
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const message =
                      decision === 'approve'
                        ? '등급 변경 요청을 승인했습니다.'
                        : '등급 변경 요청을 반려했습니다.';
                    void action.run(decide, '', { invalidateQueries: false }).then((result) => {
                      if (!result) return;
                      setDecisionStored(true);
                      setOpen(false);
                      onDecided(message);
                      void queryClient
                        .invalidateQueries(
                          { queryKey: ['listClassificationRequests'] },
                          { throwOnError: true },
                        )
                        .catch(onRefreshFailure);
                    });
                  }}
                >
                  <label>
                    결정
                    <select
                      value={decision}
                      disabled={action.busy || decisionStored}
                      onChange={(event) =>
                        setDecision(
                          event.target.value === 'reject'
                            ? 'reject'
                            : event.target.value === 'approve'
                              ? 'approve'
                              : '',
                        )
                      }
                    >
                      <option value="">선택</option>
                      <option value="approve">승인</option>
                      <option value="reject">반려</option>
                    </select>
                  </label>
                  <label>
                    결정 사유
                    <textarea
                      value={reason}
                      maxLength={1000}
                      required
                      disabled={action.busy || decisionStored}
                      onChange={(event) => setReason(event.target.value)}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={!decision || !reason.trim() || action.busy || decisionStored}
                  >
                    {decision === 'approve'
                      ? '승인하기'
                      : decision === 'reject'
                        ? '반려하기'
                        : '결정 저장'}
                  </button>
                </form>

                <Result error={action.error} notice={action.notice} />
              </>
            ) : (
              <p className="muted">
                현재 계정에는 이 요청의 결정 권한이 없어 읽기 전용으로 표시합니다.
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
