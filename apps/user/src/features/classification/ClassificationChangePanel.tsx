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
import { classificationLabel } from './presentation';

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
  onRequestStart,
  onRequestAccepted,
  onRefreshFailure,
}: {
  resourceType: ResourceType;
  resourceId: string;
  classification: ClassificationSummary;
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

  async function previewChange() {
    if (!target) throw new ApiError('변경할 기밀 등급을 선택하세요.');
    setPreview(undefined);
    await action.run(
      async () => {
        try {
          const result = await previewClassification(
            resourceType,
            resourceId,
            target,
            classification,
          );
          setPreview(result);
          setPreviewTarget(target);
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
      '서버 영향 미리보기를 확인했습니다.',
      { invalidateQueries: false },
    );
  }

  async function requestChange(ownerConfirmation = false) {
    if (!target || !reason.trim()) throw new ApiError('등급과 변경 사유를 확인하세요.');
    if (!preview || previewTarget !== target)
      throw new ApiError('현재 선택한 등급으로 영향 미리보기를 먼저 확인하세요.');
    if (classification.policy_version !== preview.policy_version)
      throw new ApiError('등급 정책이 변경되었습니다. 최신 영향 미리보기를 다시 확인하세요.');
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
    const acceptedMessage = '등급 변경 요청을 서버에 등록했습니다. 적용 상태를 확인하세요.';
    onRequestAccepted?.(acceptedMessage);
    setReason('');
    try {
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
        '등급 변경 요청은 저장됐습니다. 최신 상태를 불러오지 못했습니다. 목록에서 적용 상태를 확인하세요.';
      if (onRefreshFailure) onRefreshFailure(message);
      else setRefreshError(message);
    }
  }

  return (
    <details className="subtle">
      <summary>기밀 등급 변경 요청</summary>
      <p className="muted">
        서버가 권한과 입력 상속 정책을 판정합니다. 하향 변경은 승인 전까지 현재 등급을 유지합니다.
      </p>
      <p>현재 적용 등급 · {classificationLabel(classification.effective_classification)}</p>
      <ClassificationLevelSelect
        label="변경할 등급"
        value={target}
        disabled={action.busy}
        onChange={(value) => {
          setTarget(value);
          setPreview(undefined);
          setPreviewTarget(undefined);
          setRefreshError('');
        }}
      />
      <button
        type="button"
        className="secondary"
        disabled={!target || action.busy}
        onClick={() => void previewChange()}
      >
        영향 미리보기
      </button>
      {preview && previewTarget === target && (
        <div className="item" role="status">
          <p>
            현재 {classificationLabel(preview.current_classification)} · 예상 적용{' '}
            {classificationLabel(preview.effective_classification)}
          </p>
          <p>
            영향 보고서 {preview.affected_report_count}건 · 접근 상실 사용자{' '}
            {preview.access_loss_user_count}명
          </p>
          {preview.decision_due_at && (
            <p>
              독립 승인 기한 <DateTime value={preview.decision_due_at} />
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
        error={refreshError || (changeMode ? undefined : action.error)}
        notice={action.notice}
      />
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
    </details>
  );
}
