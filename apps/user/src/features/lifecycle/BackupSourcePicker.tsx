'use client';

import { useState } from 'react';
import { call } from '@/shared/api/client';
import type { BackupCheck } from '@/shared/api/generated/types';
import { usePagedApi } from '@/shared/api/hooks';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { BackupJobStatus, useBackupJob } from './BackupJob';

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

function BackupCheckSummary({ check }: { check: BackupCheck }) {
  const checked = new Date(check.checked_at);
  const fullTime = checked.toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
  const shortTime =
    checked.toDateString() === new Date().toDateString()
      ? checked.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false })
      : checked.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
  const presence = { present: '있음', absent: '없음', unverified: '미확인' };
  const match = { match: '일치', mismatch: '불일치', unverified: '미확인' };
  const integrity = { valid: '정상', invalid: '오류', unverified: '미확인' };
  const recovery = {
    restorable: '복원 가능',
    not_restorable: '복원 불가',
    unverified: '복원 여부 미확인',
  };
  return (
    <details
      className="delivery-check"
      open={
        check.integrity === 'invalid' ||
        check.byte_match === 'mismatch' ||
        check.restorability === 'not_restorable'
      }
    >
      <summary>
        <strong>{recovery[check.restorability]}</strong>
        <small>
          <time dateTime={check.checked_at} title={fullTime}>
            {shortTime}
          </time>
        </small>
      </summary>
      <dl>
        <dt>확인 시각</dt>
        <dd>{fullTime}</dd>
        <dt>PDF</dt>
        <dd>{presence[check.pdf_presence]}</dd>
        <dt>파일 내용 비교</dt>
        <dd>{match[check.byte_match]}</dd>
        <dt>보고서 데이터(JSON)</dt>
        <dd>{presence[check.json_presence]}</dd>
        <dt>서명 목록</dt>
        <dd>{presence[check.manifest_presence]}</dd>
        <dt>무결성</dt>
        <dd>{integrity[check.integrity]}</dd>
      </dl>
    </details>
  );
}

export function useStorageCheck(revisionId: string) {
  const action = useBackupJob(revisionId, 'listBackupChecks');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  async function submit() {
    const sourceIds = uniqueBackupSourceIds(selectedIds);
    if (!sourceIds.length) throw new Error('저장 위치를 선택하시기 바랍니다.');
    const currentSources = await loadEligibleSources();
    const unavailableIds = unavailableBackupSourceIds(sourceIds, currentSources);
    if (unavailableIds.length) {
      throw new Error(
        '선택한 저장 위치가 해제되었거나 사용할 수 없습니다. 저장 위치를 다시 확인하시기 바랍니다.',
      );
    }
    return call('checkBackup', {
      body: { revision_id: revisionId, source_ids: sourceIds },
    });
  }

  return {
    action,
    checkingIds: action.busy ? selectedIds : [],
    selectedIds,
    setSelectedIds,
    start: () => action.start(submit),
  };
}

export function BackupSourcePicker({
  storage,
  locked,
  compact = false,
  checks = [],
}: {
  storage: ReturnType<typeof useStorageCheck>;
  locked: boolean;
  compact?: boolean;
  checks?: BackupCheck[];
}) {
  const sources = usePagedApi('listSources', { query: { limit: pageLimit } });
  const { action, selectedIds, setSelectedIds } = storage;
  const [selectedLabels, setSelectedLabels] = useState<Record<string, string>>({});
  const available = eligibleBackupSources(sources.data?.items ?? []);

  const history = new Map<string, BackupCheck[]>();
  const unmatched: BackupCheck[] = [];
  const activeIds = new Set(available.map((source) => source.id));
  for (const check of [...checks].sort(
    (a, b) => Date.parse(b.checked_at) - Date.parse(a.checked_at),
  )) {
    if (!check.source_id || !activeIds.has(check.source_id)) {
      unmatched.push(check);
      continue;
    }
    const records = history.get(check.source_id) ?? [];
    records.push(check);
    history.set(check.source_id, records);
  }
  const extraSelections = compact ? selectedIds.filter((id) => !activeIds.has(id)) : selectedIds;
  const canCheck =
    selectedIds.length > 0 &&
    !sources.isLoading &&
    !sources.error &&
    !action.busy &&
    !action.uncertain;
  const repeat = selectedIds.every((id) => history.has(id));

  return (
    <section aria-label="보고서 저장 위치 선택" className={compact ? 'storage-picker' : 'stack'}>
      {!compact && (
        <>
          <p>본인에게 등록된 활성 보고서 저장 위치만 선택할 수 있습니다.</p>
          <p className="muted">
            위치를 찾을 수 없으면{' '}
            <a href="/mypage?section=sources">저장 위치를 등록하거나 다시 확인합니다</a>.
          </p>
        </>
      )}
      {sources.isLoading && (
        <LoadingSkeleton variant="line" label="저장 위치를 불러오는 중입니다." />
      )}
      {sources.error && (
        <div role="alert">
          저장 위치를 불러오지 못했습니다. 다시 시도하거나 저장 위치를 확인하시기 바랍니다.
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
          {compact
            ? '사용할 수 있는 저장 위치가 없습니다.'
            : '등록된 활성 보고서 저장 위치가 없습니다. 저장 위치를 먼저 등록하시기 바랍니다.'}
        </p>
      )}
      <fieldset
        hidden={compact && !available.length}
        disabled={locked || sources.isLoading || !!sources.error || action.busy || action.uncertain}
      >
        <legend hidden={compact}>확인할 위치</legend>
        {available.map((source, index) => {
          const [latest, ...older] = history.get(source.id) ?? [];
          return (
            <div key={source.id} className={compact ? 'storage-row' : undefined}>
              <label>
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
              {compact &&
                (storage.checkingIds.includes(source.id) ? (
                  <span role="status" className="backup-job-status">
                    <span className="loading-dot" aria-hidden="true" />
                    저장소 확인 중
                  </span>
                ) : latest ? (
                  <BackupCheckSummary key={latest.id} check={latest} />
                ) : (
                  <small>확인 기록 없음</small>
                ))}
              {!!older.length && (
                <details className="storage-history">
                  <summary>이전 기록 {older.length}건</summary>
                  {older.map((check) => (
                    <BackupCheckSummary key={check.id} check={check} />
                  ))}
                </details>
              )}
            </div>
          );
        })}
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
      {extraSelections.length > 0 && (
        <ul aria-label="선택한 저장 위치">
          {extraSelections.map((id) => (
            <li key={id}>
              {compact && '사용 불가 · '}
              {selectedLabels[id] ?? '사용할 수 없는 위치'}
              <button
                type="button"
                disabled={locked || action.busy || action.uncertain}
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
      {(!compact || !action.busy) && <BackupJobStatus task={action} label="외부 저장소 확인" />}
      <div className={compact ? 'storage-actions' : undefined}>
        {compact && <a href="/mypage?section=sources">저장 위치 설정</a>}
        {(!compact || !!available.length) && (
          <button
            type="button"
            className={compact ? undefined : 'secondary'}
            disabled={locked || !canCheck}
            onClick={() => void storage.start()}
          >
            {!compact
              ? '선택한 위치에서 백업 확인'
              : action.failed
                ? '다시 확인'
                : !selectedIds.length
                  ? '백업 확인'
                  : `선택한 ${selectedIds.length}곳 ${repeat ? '다시 확인' : '확인'}`}
          </button>
        )}
      </div>

      {!!unmatched.length && (
        <details className="storage-history">
          <summary>저장 위치를 확인할 수 없는 기록 {unmatched.length}건</summary>
          {unmatched.map((check) => (
            <BackupCheckSummary key={check.id} check={check} />
          ))}
        </details>
      )}
    </section>
  );
}
