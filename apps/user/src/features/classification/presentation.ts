import type { ClassificationSummary } from '@/shared/api/generated/types';

import { type ClassificationLevel, levelNames } from '@/shared/ui/classification-policy';

export {
  type ClassificationLevel,
  classificationLevels,
  levelNames,
} from '@/shared/ui/classification-policy';

export function classificationLabel(level: ClassificationLevel): string {
  return levelNames[level];
}

export function classificationSummaryLabel(summary: ClassificationSummary): string {
  const effective = classificationLabel(summary.effective_classification);
  const current = classificationLabel(summary.current_classification);
  const policy = current === effective ? current : `${current} · 적용 등급 ${effective}`;
  const confirmation = summary.confirmation_state === 'unconfirmed' ? ' · 미확정' : '';
  const viewer = summary.owner_only_read ? ' · 단일 열람 제한' : '';
  return `${policy}${confirmation}${viewer}`;
}
