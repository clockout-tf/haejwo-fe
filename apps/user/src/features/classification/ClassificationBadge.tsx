import type { ClassificationSummary } from '@/shared/api/generated/types';
import { classificationSummaryLabel } from './presentation';

export function ClassificationBadge({ classification }: { classification: ClassificationSummary }) {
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
        : classification.effective_classification === 'L2'
          ? 'L2 내부용 자료는 같은 경계에서 기존 권한을 가진 사용자만 이용할 수 있습니다.'
          : undefined;
  return message ? <p className="muted">{message}</p> : null;
}
