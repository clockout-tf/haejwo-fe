import type { ClassificationSummary } from '@/shared/api/generated/types';

type ClassifiedOutputPolicy = Pick<
  ClassificationSummary,
  'effective_classification' | 'confirmation_state'
>;

export function canPrepareInternalOutput(policy: ClassifiedOutputPolicy): boolean {
  return policy.effective_classification !== 'L3' && policy.confirmation_state === 'confirmed';
}

export function canDownloadClassifiedFile(policy: ClassifiedOutputPolicy): boolean {
  return policy.effective_classification === 'L1' && policy.confirmation_state === 'confirmed';
}
