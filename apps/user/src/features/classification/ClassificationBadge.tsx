import { useId } from 'react';
import type { ClassificationSummary } from '@/shared/api/generated/types';
import { classificationSummaryLabel } from './presentation';

export function ClassificationBadge({ classification }: { classification: ClassificationSummary }) {
  const hintId = useId();
  const label = classificationSummaryLabel(classification);
  if (
    classification.effective_classification === 'L2' &&
    classification.confirmation_state !== 'unconfirmed'
  ) {
    return (
      <span className="internal-grade">
        <button
          type="button"
          className="status"
          aria-describedby={hintId}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              event.currentTarget.blur();
            }
          }}
        >
          {label.replace('L2 · 내부용', '내부용')}
        </button>
        <span id={hintId} role="tooltip">
          이 업무 공간에서 이미 이 자료를 볼 권한이 있는 사람만 사용할 수 있어요.
        </span>
      </span>
    );
  }
  return (
    <span
      className="status"
      role="status"
      aria-label={`자료 기밀 등급 ${classificationSummaryLabel(classification)}`}
    >
      {classificationSummaryLabel(classification)}
    </span>
  );
}

export function ClassificationNotice({
  classification,
}: {
  classification: ClassificationSummary;
}) {
  const message =
    classification.confirmation_state === 'unconfirmed'
      ? '등급 확인이 끝날 때까지 외부 AI 처리와 전달이 제한됩니다.'
      : classification.effective_classification === 'L3'
        ? 'L3 기밀 자료는 외부 AI·이메일·외부 저장·다운로드·출력이 제한됩니다.'
        : undefined;
  return message ? <p className="muted">{message}</p> : null;
}
