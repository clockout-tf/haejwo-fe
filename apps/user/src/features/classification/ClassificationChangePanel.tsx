'use client';

import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, call } from '@/shared/api/client';
import type { ClassificationPreview, ClassificationSummary } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { Result } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { ClassificationChangeModeDecision } from './ClassificationChangeModeDecision';
import { ClassificationLevelSelect } from './ClassificationLevelSelect';
import { classificationLabel, levelNames } from './presentation';

type ResourceType = 'document' | 'report';
type ModeAwarePreview = ClassificationPreview;

async function refreshClassificationSource(
  queryClient: QueryClient,
  resourceType: ResourceType,
  resourceId: string,
  clearPreview: () => void,
  throwOnError = false,
) {
  clearPreview();
  const queryKey =
    resourceType === 'report' ? ['getReport', { report_id: resourceId }] : ['listDocuments'];
  await queryClient.invalidateQueries({ queryKey }, { throwOnError });
}

function previewClassification(
  resourceType: ResourceType,
  resourceId: string,
  target: ClassificationSummary['current_classification'],
  classification: ClassificationSummary,
) {
  const body = {
    target_classification: target,
    owner_only_read: classification.owner_only_read,
    sole_viewer_user_id: classification.sole_viewer_user_id,
    expected_policy_version: classification.policy_version,
  };
  return resourceType === 'document'
    ? call('previewDocumentClassification', {
        path: { document_id: resourceId },
        body,
      })
    : call('previewReportClassification', {
        path: { report_id: resourceId },
        body,
      });
}

function requestClassificationChange(
  resourceType: ResourceType,
  resourceId: string,
  target: ClassificationSummary['current_classification'],
  classification: ClassificationSummary,
  reason: string,
  ownerConfirmation = false,
) {
  const body = {
    target_classification: target,
    owner_only_read: classification.owner_only_read,
    sole_viewer_user_id: classification.sole_viewer_user_id,
    expected_policy_version: classification.policy_version,
    reason,
    ...(ownerConfirmation ? { owner_confirmation: true } : {}),
  };
  return resourceType === 'document'
    ? call('requestDocumentClassification', {
        path: { document_id: resourceId },
        body,
        key: crypto.randomUUID(),
      })
    : call('requestReportClassification', {
        path: { report_id: resourceId },
        body,
        key: crypto.randomUUID(),
      });
}

export function ClassificationChangePanel({
  resourceType,
  resourceId,
  classification,
  embedded = false,
  onRequestStart,
  onRequestAccepted,
  onRefreshFailure,
}: {
  resourceType: ResourceType;
  resourceId: string;
  classification: ClassificationSummary;
  embedded?: boolean;
  onRequestStart?: () => void;
  onRequestAccepted?: (message: string) => void;
  onRefreshFailure?: (message: string) => void;
}) {
  const action = useAction();
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<ClassificationSummary['current_classification'] | ''>('');
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<ModeAwarePreview>();
  const [previewTarget, setPreviewTarget] =
    useState<ClassificationSummary['current_classification']>();
  const [refreshError, setRefreshError] = useState('');
  const changeMode = preview?.change_mode;

  async function previewChange(selected = target) {
    if (!selected) throw new ApiError('변경할 기밀 등급을 선택합니다.');
    setPreview(undefined);
    await action.run(
      async () => {
        try {
          const result = await previewClassification(
            resourceType,
            resourceId,
            selected,
            classification,
          );
          setPreview(result);
          setPreviewTarget(selected);
        } catch (error) {
          if (error instanceof ApiError && error.status === 409) {
            await refreshClassificationSource(queryClient, resourceType, resourceId, () => {
              setPreview(undefined);
              setPreviewTarget(undefined);
            });
          }
          throw error;
        }
      },
      '',
      { invalidateQueries: false },
    );
  }

  async function requestChange(ownerConfirmation = false) {
    if (!target || !reason.trim()) throw new ApiError('등급과 변경 사유를 확인합니다.');
    if (!preview || previewTarget !== target)
      throw new ApiError('현재 선택한 등급으로 영향 미리보기를 먼저 확인합니다.');
    if (classification.policy_version !== preview.policy_version)
      throw new ApiError('등급 정책이 변경되었습니다. 최신 영향 미리보기를 다시 확인합니다.');
    let requestError: unknown;
    setRefreshError('');
    onRequestStart?.();
    const accepted = await action.run(
      async () => {
        try {
          return await requestClassificationChange(
            resourceType,
            resourceId,
            target,
            {
              ...classification,
              owner_only_read: preview.owner_only_read,
              sole_viewer_user_id: preview.sole_viewer_user_id,
              policy_version: preview.policy_version,
            },
            reason.trim(),
            ownerConfirmation,
          );
        } catch (error) {
          if (error instanceof ApiError && error.status === 409) {
            await refreshClassificationSource(queryClient, resourceType, resourceId, () => {
              setPreview(undefined);
              setPreviewTarget(undefined);
            });
          }
          requestError = error;
          throw error;
        }
      },
      '',
      {
        invalidateQueries: false,
      },
    );
    if (!accepted) throw requestError ?? new ApiError('요청에 실패했습니다.');
    const acceptedMessage = embedded
      ? accepted.status === 'owner_confirmed'
        ? '본인 확인이 완료됐습니다. 등급을 갱신합니다.'
        : '승인 대기 중입니다. 승인 전까지 현재 등급이 유지됩니다.'
      : '등급 변경 요청을 서버에 등록했습니다. 적용 상태를 확인합니다.';
    onRequestAccepted?.(acceptedMessage);
    setReason('');
    try {
      if (embedded && resourceType === 'report' && accepted.status === 'owner_confirmed') {
        // A reassessment job can briefly deny reads. Never retry the mutation.
        const updated = await queryClient.fetchQuery({
          queryKey: ['getReport', { report_id: resourceId }, {}],
          queryFn: ({ signal }) => call('getReport', { path: { report_id: resourceId }, signal }),
          staleTime: 0,
          retry: (attempt, error) =>
            attempt < 5 &&
            error instanceof ApiError &&
            error.info?.code === 'CLASSIFICATION_DENIED',
          retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 3000),
        });
        onRequestAccepted?.(
          updated.classification.effective_classification === target
            ? '기밀 등급을 변경했습니다.'
            : '변경 요청이 접수됐습니다. 적용 상태를 확인합니다.',
        );
      }
      await refreshClassificationSource(
        queryClient,
        resourceType,
        resourceId,
        () => {
          setPreview(undefined);
          setPreviewTarget(undefined);
        },
        true,
      );
    } catch {
      const message =
        '등급 변경 요청은 저장됐습니다. 최신 상태를 불러오지 못했습니다. 목록에서 적용 상태를 확인합니다.';
      if (onRefreshFailure) onRefreshFailure(message);
      else setRefreshError(message);
    }
  }

  const fields = (
    <>
      <p className="muted">권한과 원본 자료 등급에 따라 변경 범위가 달라집니다.</p>
      <p>현재 적용 등급 · {classificationLabel(classification.effective_classification)}</p>
      <ClassificationLevelSelect
        label="변경할 등급"
        value={target}
        disabled={action.busy}
        onChange={(value) => {
          setTarget(value);
          if (embedded && value && value !== classification.current_classification)
            void previewChange(value);
          setPreview(undefined);
          setPreviewTarget(undefined);
          setRefreshError('');
        }}
      />
      {!embedded && (
        <button
          type="button"
          className="secondary"
          disabled={!target || action.busy}
          onClick={() => void previewChange()}
        >
          영향 미리보기
        </button>
      )}
      {embedded && target === classification.current_classification && (
        <p role="status">이미 적용된 등급입니다.</p>
      )}
      {preview && previewTarget === target && (
        <div className="grade-impact" role="status" aria-atomic="true">
          <strong>
            {levelNames[preview.current_classification]} →{' '}
            {levelNames[preview.effective_classification]}
          </strong>
          {preview.affected_report_count > 0 && (
            <p>보고서 {preview.affected_report_count}건에 영향을 줍니다.</p>
          )}
          {preview.access_loss_user_count > 0 && (
            <p>
              <b>{preview.access_loss_user_count}명</b>이 이 자료를 더 이상 열람할 수 없게 됩니다.
            </p>
          )}
          {!preview.affected_report_count && !preview.access_loss_user_count && (
            <p>영향을 받는 보고서나 열람 권한을 잃는 사용자가 없습니다.</p>
          )}
          {preview.decision_due_at && preview.change_mode === 'independent_review' && (
            <p>
              승인 기한 <DateTime value={preview.decision_due_at} />
            </p>
          )}
        </div>
      )}
      <label>
        변경 사유
        <textarea
          value={reason}
          maxLength={1000}
          disabled={action.busy}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <Result
        error={
          embedded &&
          action.error instanceof ApiError &&
          action.error.info?.code === 'CLASSIFICATION_DENIED'
            ? '권한 또는 원본 자료의 등급 제한으로 변경할 수 없습니다. 현재 등급을 유지합니다.'
            : refreshError || (changeMode ? undefined : action.error)
        }
        notice={action.notice}
      />
      {embedded && !preview && (
        <button
          type="button"
          disabled={!target || action.busy || target === classification.current_classification}
          onClick={() => void previewChange()}
        >
          {action.busy
            ? '변경 가능 여부 확인 중…'
            : action.error
              ? '변경 가능 여부 다시 확인'
              : '등급 변경'}
        </button>
      )}
      {preview && previewTarget === target && changeMode && (
        <ClassificationChangeModeDecision
          key={`${resourceType}:${resourceId}:${target}:${preview.policy_version}:${changeMode}`}
          mode={changeMode}
          disabled={
            !target ||
            !reason.trim() ||
            preview.policy_version !== classification.policy_version ||
            action.busy
          }
          onOwnerConfirm={() => requestChange(true)}
          onIndependentReview={() => requestChange()}
        />
      )}
      {preview && previewTarget === target && !changeMode && (
        <p role="alert">서버가 변경 방식을 반환하지 않았습니다. 요청을 제출할 수 없습니다.</p>
      )}
    </>
  );
  return embedded ? (
    fields
  ) : (
    <details className="subtle">
      <summary>기밀 등급 변경 요청</summary>
      {fields}
    </details>
  );
}
