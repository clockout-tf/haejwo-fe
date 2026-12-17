import type { Run } from '@/shared/api/generated/types';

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

export function canPreparePersonalPdf(effectiveClassification: 'L1' | 'L2' | 'L3'): boolean {
  return effectiveClassification !== 'L3';
}
