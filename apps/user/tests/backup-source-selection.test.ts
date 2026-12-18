import { expect, test } from 'vitest';
import {
  type BackupSourceChoice,
  backupSourceLabel,
  eligibleBackupSources,
  unavailableBackupSourceIds,
  uniqueBackupSourceIds,
} from '@/features/lifecycle/backup-source-selection';

const sources: BackupSourceChoice[] = [
  { id: 'source-output-pc', kind: 'pc', purpose: 'output', status: 'active', locator: '/reports' },
  {
    id: 'source-output-drive',
    kind: 'drive',
    purpose: 'output',
    status: 'active',
    locator: 'Shared reports',
  },
  { id: 'source-input', kind: 'drive', purpose: 'input', status: 'active', locator: 'Inbox' },
  { id: 'source-inactive', kind: 'pc', purpose: 'output', status: 'inactive', locator: '/old' },
];

test('본인 소유 목록에서도 활성 보고서 저장 위치만 고른다', () => {
  expect(eligibleBackupSources(sources).map(({ id }) => id)).toEqual([
    'source-output-pc',
    'source-output-drive',
  ]);
});

test('같은 저장 위치는 checkBackup 본문에 한 번만 포함한다', () => {
  expect(uniqueBackupSourceIds(['pc-a', 'drive-a', 'pc-a', ''])).toEqual(['pc-a', 'drive-a']);
});

test('다음 페이지가 남아 있으면 첫 페이지의 입력 전용 위치를 빈 목록으로 오인하지 않는다', () => {
  expect(eligibleBackupSources([sources[2]])).toEqual([]);
  // 페이지 존재 여부는 UI 상태이며, 전체 빈 상태는 마지막 페이지에서만 판단한다.
});

test('제출 직전 해제된 위치를 찾고 선택 해제 후 다시 선택할 수 있게 한다', () => {
  expect(
    unavailableBackupSourceIds(['source-output-pc', 'source-output-drive'], [sources[1]]),
  ).toEqual(['source-output-pc']);
  expect(unavailableBackupSourceIds(['source-output-drive'], [sources[1]])).toEqual([]);
});

test('위치 종류와 안전한 이름을 보여 주고 원시 UUID를 숨긴다', () => {
  expect(backupSourceLabel(sources[0], 0)).toBe('PC 폴더 1');
  expect(backupSourceLabel(sources[1], 1)).toBe('Google Drive 2');
  expect(
    backupSourceLabel({ ...sources[0], locator: 'a3f4579b-1234-4234-9234-123456789abc' }, 0),
  ).toBe('PC 폴더 1');
  expect(backupSourceLabel({ ...sources[0], locator: '/Users/private/customer-records' }, 0)).toBe(
    'PC 폴더 1',
  );
});

test('두 번째 위치만 선택하거나 역순으로 골라도 목록 순서의 안전한 이름을 유지한다', () => {
  const labelsById = new Map(
    eligibleBackupSources(sources).map((source, index) => [
      source.id,
      backupSourceLabel(source, index),
    ]),
  );
  const selectedSecondOnly = ['source-output-drive'];
  const selectedReverse = ['source-output-drive', 'source-output-pc'];

  expect(selectedSecondOnly.map((id) => labelsById.get(id))).toEqual(['Google Drive 2']);
  expect(selectedReverse.map((id) => labelsById.get(id))).toEqual(['Google Drive 2', 'PC 폴더 1']);
});
