'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, call } from '@/shared/api/client';
import type { ClassificationRequest } from '@/shared/api/generated/types';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result, Status } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { classificationLabel } from './presentation';

export function ClassificationRequestsPanel() {
  const query = usePagedApi('listClassificationRequests', { query: { status: 'pending' } });
  const [notice, setNotice] = useState('');
  const [conflictMessage, setConflictMessage] = useState('');
  const [refreshError, setRefreshError] = useState('');
  return (
    <Panel title="기밀 등급 승인 대기" sub="요청 내용과 서버 정책 버전을 확인하세요.">
      {notice && <p role="status">{notice}</p>}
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
            onDecided={(message) => setNotice(message)}
            onConflict={(message) => setConflictMessage(message)}
            onRefreshFailure={() =>
              setRefreshError(
                '결정은 저장됐지만 대기 목록을 갱신하지 못했습니다. 최신 상태를 다시 조회하세요.',
              )
            }
          />
        ))}
        {!query.data?.items.length && <Empty text="승인 대기 요청이 없습니다." />}
        <PageMore query={query} />
      </QueryState>
    </Panel>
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
  const [decision, setDecision] = useState<'approve' | 'reject'>('approve');
  const [reason, setReason] = useState('');
  const [decisionStored, setDecisionStored] = useState(false);
  const canDecide = request.can_decide === true;

  async function decide() {
    if (!reason.trim()) throw new ApiError('승인 또는 반려 사유를 입력하세요.');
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

  return (
    <div className="item">
      <h3>{request.resource_type === 'document' ? '문서' : '보고서'} 기밀 등급 변경</h3>
      <p>
        현재 {classificationLabel(request.current_classification)} · 요청{' '}
        {classificationLabel(request.requested_classification)} · 유효{' '}
        {classificationLabel(request.effective_classification)}
      </p>
      <p>
        대상 ID <code>{request.resource_id}</code>
      </p>
      <Status value={request.status} />
      {request.decision_due_at && (
        <p>
          승인 기한 <DateTime value={request.decision_due_at} />
        </p>
      )}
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
                  setDecision(event.target.value === 'reject' ? 'reject' : 'approve')
                }
              >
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
            <button type="submit" disabled={!reason.trim() || action.busy || decisionStored}>
              결정 저장
            </button>
          </form>
          <p className="muted">결정 API에서 현재 권한과 정책을 다시 확인합니다.</p>
          <Result error={action.error} notice={action.notice} />
        </>
      ) : (
        <p className="muted">현재 계정에는 이 요청의 결정 권한이 없어 읽기 전용으로 표시합니다.</p>
      )}
    </div>
  );
}
