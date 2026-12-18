import type { ClassificationSummary, Run } from '@/shared/api/generated/types';
import { canPrepareInternalOutput } from './classification-output-policy';

type FinalizationRun = Pick<Run, 'id' | 'status' | 'slot_held' | 'completion_policy'>;

export function canFinalizeActiveRun(
  run: FinalizationRun | undefined,
  activeRunId: string | null,
): boolean {
  return Boolean(
    run &&
      run.id === activeRunId &&
      run.status === 'editing' &&
      run.slot_held &&
      run.completion_policy === 'private_finalize',
  );
}

export function canPreparePersonalPdf(
  classification: Pick<ClassificationSummary, 'effective_classification' | 'confirmation_state'>,
): boolean {
  return canPrepareInternalOutput(classification);
}
