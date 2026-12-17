'use client';

import { useState } from 'react';
import type { OwnerBackupImport, OwnerBackupResult, OwnerRef } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { QueryState, Result } from '@/shared/ui';
import { canRestoreOwnerBackup, type OwnerBackupFiles, restoreOwnerBackup } from './owner-backup';

const inputs = [
  { key: 'json', label: '구조화 JSON', accept: '.json,application/json' },
  { key: 'manifest', label: '서명 목록', accept: '.json,application/json' },
  { key: 'pdf', label: 'PDF', accept: '.pdf,application/pdf' },
] as const;

export function OwnerBackupRestore({ owner, ownerLabel }: { owner: OwnerRef; ownerLabel: string }) {
  const [files, setFiles] = useState<OwnerBackupFiles>({});
  const [choice, setChoice] = useState<OwnerBackupImport['conflict_choice']>();
  const [result, setResult] = useState<OwnerBackupResult>();
  const action = useAction();
  const revision = useApi(
    'getRevision',
    { path: { revision_id: result?.revision_id ?? '' } },
    !!result,
  );
  return (
    <details className="subtle">
      <summary>{ownerLabel} 서명 백업 복원</summary>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (!choice || !canRestoreOwnerBackup(owner, files)) return;
          const form = event.currentTarget;
          setResult(undefined);
          void action.run(async () => {
            const response = await restoreOwnerBackup(owner, files, choice);
            setResult(response);
            setFiles({});
            setChoice(undefined);
            form.reset();
          }, '');
        }}
      >
        <p>백업을 만들었을 때의 소유 범위에서 서명과 파일을 검증합니다.</p>
        {inputs.map(({ key, label, accept }) => (
          <label key={key}>
            {label}
            {key === 'pdf' && owner.kind === 'user' ? ' (선택)' : ' (필수)'}
            <input
              type="file"
              accept={accept}
              required={key !== 'pdf' || owner.kind === 'company'}
              disabled={action.busy}
              onChange={(event) => {
                setResult(undefined);
                setFiles({ ...files, [key]: event.target.files?.[0] });
              }}
            />
          </label>
        ))}
        <label>
          복원 동작
          <select
            required
            value={choice ?? ''}
            disabled={action.busy}
            onChange={(event) => {
              const value = event.target.value;
              setChoice(value === 'keep_existing' || value === 'use_imported' ? value : undefined);
            }}
          >
            <option value="">선택하세요</option>
            <option value="use_imported">백업 내용을 새 정식 버전으로 복원</option>
            <option value="keep_existing">기존 버전을 유지하고 백업 검증</option>
          </select>
        </label>
        <button
          type="submit"
          disabled={action.busy || !choice || !canRestoreOwnerBackup(owner, files)}
        >
          {choice === 'keep_existing' ? '서명 백업 검증' : '서명 백업 복원'}
        </button>
        {result && (
          <div>
            <p role="status">
              {result.restored
                ? '백업 내용을 새 정식 버전으로 복원했습니다.'
                : '백업을 검증했습니다. 기존 버전을 유지했습니다.'}
            </p>
            <QueryState query={revision}>
              {revision.data && (
                <a href={`/?panel=report&id=${encodeURIComponent(revision.data.report_id)}`}>
                  {revision.data.title} 보고서 열기
                </a>
              )}
            </QueryState>
          </div>
        )}
        <Result error={action.error} notice="" />
      </form>
    </details>
  );
}
