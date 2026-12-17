'use client';

import { useState } from 'react';
import { ApiError, call } from '@/shared/api/client';
import type { ClassificationPreview, ClassificationSummary } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { Result } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { ClassificationLevelSelect } from './ClassificationLevelSelect';
import { classificationLabel } from './presentation';

type ResourceType = 'document' | 'report';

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
) {
  const body = {
    target_classification: target,
    owner_only_read: classification.owner_only_read,
    sole_viewer_user_id: classification.sole_viewer_user_id,
    expected_policy_version: classification.policy_version,
    reason,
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
}: {
  resourceType: ResourceType;
  resourceId: string;
  classification: ClassificationSummary;
}) {
  const action = useAction();
  const [target, setTarget] = useState<ClassificationSummary['current_classification'] | ''>('');
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<ClassificationPreview>();
  const [previewTarget, setPreviewTarget] =
    useState<ClassificationSummary['current_classification']>();

  async function previewChange() {
    if (!target) throw new ApiError('변경할 기밀 등급을 선택하세요.');
    setPreview(undefined);
    await action.run(
      async () => {
        const result = await previewClassification(
          resourceType,
          resourceId,
          target,
          classification,
        );
        setPreview(result);
        setPreviewTarget(target);
      },
      '서버 영향 미리보기를 확인했습니다.',
      { invalidateQueries: false },
    );
  }

  async function requestChange() {
    if (!target || !reason.trim()) throw new ApiError('등급과 변경 사유를 확인하세요.');
    if (!preview || previewTarget !== target)
      throw new ApiError('현재 선택한 등급으로 영향 미리보기를 먼저 확인하세요.');
    if (classification.policy_version !== preview.policy_version)
      throw new ApiError('등급 정책이 변경되었습니다. 최신 영향 미리보기를 다시 확인하세요.');
    const accepted = await action.run(
      () =>
        requestClassificationChange(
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
        ),
      '등급 변경 요청을 서버에 등록했습니다. 적용 상태를 확인하세요.',
    );
    if (!accepted) return;
    setPreview(undefined);
    setPreviewTarget(undefined);
    setReason('');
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
      <button
        type="button"
        disabled={
          !target ||
          !reason.trim() ||
          !preview ||
          previewTarget !== target ||
          preview.policy_version !== classification.policy_version ||
          action.busy
        }
        onClick={() => void requestChange()}
      >
        독립 등급 변경 요청
      </button>
      <Result error={action.error} notice={action.notice} />
    </details>
  );
}
