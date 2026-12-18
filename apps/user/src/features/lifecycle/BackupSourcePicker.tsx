'use client';

import { useState } from 'react';
import { call } from '@/shared/api/client';
import { useAction, usePagedApi } from '@/shared/api/hooks';
import { Result } from '@/shared/ui';
import {
  type BackupSourceChoice,
  backupSourceLabel,
  eligibleBackupSources,
  unavailableBackupSourceIds,
  uniqueBackupSourceIds,
} from './backup-source-selection';

const pageLimit = 100;

async function loadEligibleSources() {
  const sources: BackupSourceChoice[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;
  do {
    const page = await call('listSources', {
      query: { limit: pageLimit, ...(cursor ? { cursor } : {}) },
    });
    sources.push(...eligibleBackupSources(page.items));
    cursor = page.next_cursor ?? undefined;
    if (cursor && seenCursors.has(cursor))
      throw new Error('저장 위치 목록을 끝까지 확인하지 못했습니다.');
    if (cursor) seenCursors.add(cursor);
  } while (cursor);
  return sources;
}

export function BackupSourcePicker({ revisionId }: { revisionId: string }) {
  const sources = usePagedApi('listSources', { query: { limit: pageLimit } });
  const action = useAction();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedLabels, setSelectedLabels] = useState<Record<string, string>>({});
  const available = eligibleBackupSources(sources.data?.items ?? []);

  async function submit() {
    const sourceIds = uniqueBackupSourceIds(selectedIds);
    if (!sourceIds.length) return;
    const currentSources = await loadEligibleSources();
    const unavailableIds = unavailableBackupSourceIds(sourceIds, currentSources);
    if (unavailableIds.length) {
      throw new Error(
        '선택한 저장 위치가 해제되었거나 사용할 수 없습니다. 저장 위치를 다시 확인해 주세요.',
      );
    }
    return call('checkBackup', {
      body: { revision_id: revisionId, source_ids: sourceIds },
    });
  }

  return (
    <section aria-label="보고서 저장 위치 선택" className="stack">
      <p>본인에게 등록된 활성 보고서 저장 위치만 선택할 수 있습니다.</p>
      <p className="muted">
        위치를 찾을 수 없으면{' '}
        <a href="/mypage?section=sources">저장 위치를 등록하거나 다시 확인하세요</a>.
      </p>
      {sources.isLoading && <p role="status">저장 위치를 불러오는 중입니다.</p>}
      {sources.error && (
        <div role="alert">
          저장 위치를 불러오지 못했습니다. 다시 시도하거나 저장 위치를 확인해 주세요.
          <button
            type="button"
            disabled={sources.isFetching}
            onClick={() => void sources.refetch()}
          >
            다시 불러오기
          </button>
        </div>
      )}
      {!sources.isLoading && !sources.error && !sources.hasNextPage && available.length === 0 && (
        <p role="status">
          등록된 활성 보고서 저장 위치가 없습니다. 저장 위치를 먼저 등록해 주세요.
        </p>
      )}
      <fieldset disabled={sources.isLoading || !!sources.error || action.busy}>
        <legend>확인할 위치</legend>
        {available.map((source, index) => (
          <label key={source.id}>
            <input
              type="checkbox"
              checked={selectedIds.includes(source.id)}
              onChange={(event) => {
                if (event.target.checked) {
                  setSelectedIds((current) => uniqueBackupSourceIds([...current, source.id]));
                  const sourceIndex = available.findIndex(({ id }) => id === source.id);
                  setSelectedLabels((current) => ({
                    ...current,
                    [source.id]: backupSourceLabel(source, sourceIndex),
                  }));
                } else {
                  setSelectedIds((current) => current.filter((id) => id !== source.id));
                  setSelectedLabels(({ [source.id]: _removed, ...current }) => current);
                }
              }}
            />{' '}
            {backupSourceLabel(source, index)}
          </label>
        ))}
      </fieldset>
      {sources.hasNextPage && (
        <button
          type="button"
          disabled={sources.isFetchingNextPage}
          onClick={() => void sources.fetchNextPage()}
        >
          {sources.isFetchingNextPage ? '다음 위치를 불러오는 중입니다.' : '저장 위치 더 보기'}
        </button>
      )}
      {selectedIds.length > 0 && (
        <ul aria-label="선택한 저장 위치">
          {selectedIds.map((id) => (
            <li key={id}>
              {selectedLabels[id] ?? '사용할 수 없는 위치'}
              <button
                type="button"
                onClick={() => {
                  setSelectedIds((current) => current.filter((selectedId) => selectedId !== id));
                  setSelectedLabels(({ [id]: _removed, ...current }) => current);
                }}
              >
                선택 해제
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="secondary"
        disabled={action.busy || sources.isLoading || !!sources.error || selectedIds.length === 0}
        onClick={() => void action.run(submit, '백업 확인 요청을 접수했습니다.')}
      >
        선택한 위치에서 백업 확인
      </button>
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
