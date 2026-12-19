import type { ClassificationSummary } from '@/shared/api/generated/types';

export type ClassificationLevel = ClassificationSummary['current_classification'];

export const classificationLevels: readonly ClassificationLevel[] = ['L1', 'L2', 'L3'];

export const levelNames: Record<ClassificationLevel, string> = {
  L1: '일반',
  L2: '내부용',
  L3: '기밀',
};

export function classificationLabel(level: ClassificationLevel): string {
  return `${level} · ${levelNames[level]}`;
}

export function classificationSummaryLabel(summary: ClassificationSummary): string {
  const effective = classificationLabel(summary.effective_classification);
  const current = classificationLabel(summary.current_classification);
  const policy = current === effective ? current : `${current} · 적용 등급 ${effective}`;
  const confirmation = summary.confirmation_state === 'unconfirmed' ? ' · 미확정' : '';
  const viewer = summary.owner_only_read ? ' · 단일 열람 제한' : '';
  return `${policy}${confirmation}${viewer}`;
}
