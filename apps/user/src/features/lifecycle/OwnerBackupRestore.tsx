'use client';

import { useState } from 'react';
import { Modal } from '@/features/personalization';
import type { OwnerBackupImport, OwnerBackupResult, OwnerRef } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { QueryState, Result } from '@/shared/ui';
import { FileSelection } from '@/shared/ui/FileSelection';
import { canRestoreOwnerBackup, type OwnerBackupFiles, restoreOwnerBackup } from './owner-backup';

const inputs = [
  { key: 'json', label: '구조화 JSON', accept: '.json,application/json' },
  { key: 'manifest', label: '서명 목록', accept: '.json,application/json' },
  { key: 'pdf', label: 'PDF', accept: '.pdf,application/pdf' },
] as const;

type RestoreProps = { ownerLabel: string } & (
  | { owner: Extract<OwnerRef, { kind: 'user' }>; onClose?: never }
  | { owner: Extract<OwnerRef, { kind: 'company' }>; onClose: () => void }
);

export function OwnerBackupRestore({ owner, ownerLabel, onClose }: RestoreProps) {
  const [files, setFiles] = useState<OwnerBackupFiles>({});
  const [choice, setChoice] = useState<OwnerBackupImport['conflict_choice']>();
  const [result, setResult] = useState<OwnerBackupResult>();
  const action = useAction();
  const revision = useApi(
    'getRevision',
    { path: { revision_id: result?.revision_id ?? '' } },
    !!result,
  );
  const submit = (
    <button type="submit" disabled={action.busy || !choice || !canRestoreOwnerBackup(owner, files)}>
      {owner.kind === 'user'
        ? choice === 'keep_existing'
          ? '검증만 하기'
          : '보고서 복원'
        : choice === 'keep_existing'
          ? '서명 백업 검증'
          : '서명 백업 복원'}
    </button>
  );
  const form = (
    <form
      className="stack backup-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!choice || !canRestoreOwnerBackup(owner, files)) return;
        const submittedForm = event.currentTarget;
        setResult(undefined);
        void action.run(async () => {
          const response = await restoreOwnerBackup(owner, files, choice);
          setResult(response);
          setFiles({});
          setChoice(undefined);
          submittedForm.reset();
        }, '');
      }}
    >
      <p className="muted">
        {owner.kind === 'user' ? (
          <>
            내 계정에서 받은 보고서 내용과 서명 파일이 필요합니다.
            <br />
            처음부터 PDF가 없는 백업은 두 파일만으로 복원할 수 있습니다.
          </>
        ) : (
          <>{ownerLabel}의 서명된 보고서 백업을 검증하거나 새 버전으로 복원합니다.</>
        )}
      </p>
      {inputs.map(({ key, label, accept }) => (
        <FileSelection
          key={key}
          file={files[key]}
          accept={accept}
          required={key !== 'pdf' || owner.kind === 'company'}
          disabled={action.busy}
          onChange={(event) => {
            setResult(undefined);
            setFiles({ ...files, [key]: event.target.files?.[0] });
          }}
        >
          {owner.kind === 'user'
            ? { json: '보고서 내용 (JSON)', manifest: '서명 파일 (Manifest)', pdf: 'PDF' }[key]
            : label}
          {key === 'pdf' && owner.kind === 'user' ? ' (백업에 포함된 경우 필수)' : ' (필수)'}
        </FileSelection>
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
          <option value="">복원 방식 선택</option>
          <option value="use_imported">백업 내용을 새 정식 버전으로 복원</option>
          <option value="keep_existing">기존 버전을 유지하고 백업 검증</option>
        </select>
      </label>
      {onClose ? (
        <div className="company-actions company-asset-footer">
          <button type="button" className="secondary" disabled={action.busy} onClick={onClose}>
            취소
          </button>
          {submit}
        </div>
      ) : (
        submit
      )}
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
  );
  if (onClose) {
    return (
      <Modal
        open
        iconClose
        title="회사 백업 복원"
        onClose={() => {
          if (!action.busy) onClose();
        }}
      >
        {form}
      </Modal>
    );
  }
  return (
    <details className="subtle" name="personal-backup">
      <summary>
        <strong>내 보고서 복원</strong>
        <small className="muted">백업을 검증하거나 새 버전으로 복원합니다.</small>
      </summary>
      {form}
    </details>
  );
}
