import type { Source } from '@/shared/api/generated/types';

export type BackupSourceChoice = Pick<Source, 'id' | 'kind' | 'purpose' | 'status' | 'locator'>;

export function eligibleBackupSources(sources: readonly BackupSourceChoice[]) {
  return sources.filter((source) => source.purpose === 'output' && source.status === 'active');
}

export function uniqueBackupSourceIds(sourceIds: readonly string[]) {
  return [...new Set(sourceIds.filter(Boolean))];
}

export function unavailableBackupSourceIds(
  selectedIds: readonly string[],
  currentSources: readonly BackupSourceChoice[],
) {
  const currentIds = new Set(eligibleBackupSources(currentSources).map(({ id }) => id));
  return uniqueBackupSourceIds(selectedIds).filter((id) => !currentIds.has(id));
}

export function backupSourceLabel(source: BackupSourceChoice, index: number) {
  const kind = source.kind === 'drive' ? 'Google Drive' : 'PC 폴더';
  return `${kind} ${index + 1}`;
}
