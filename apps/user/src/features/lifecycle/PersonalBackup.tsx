'use client';
import { useState } from 'react';
import { useSession } from '@/features/auth';
import { uploadFile } from '@/features/document';
import { call } from '@/shared/api/client';
import type { BackupImport } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { Panel, QueryState, Result } from '@/shared/ui';
import { FileSelection } from '@/shared/ui/FileSelection';
import { OwnerBackupRestore } from './OwnerBackupRestore';
import type { OwnerBackupFiles } from './owner-backup';

export function PersonalBackup() {
  const user = useSession();
  const dashboard = useApi('getDashboard', {}, !!user);
  return (
    <Panel title="백업 복원">
      <QueryState query={dashboard}>
        {user && dashboard.data?.company_contexts !== undefined && (
          <OwnerBackupRestore owner={{ kind: 'user', user_id: user.id }} ownerLabel="개인" />
        )}
      </QueryState>
      <PdfRegistration />
    </Panel>
  );
}

function PdfRegistration() {
  const action = useAction();
  const [files, setFiles] = useState<OwnerBackupFiles>({});
  const [conflict, setConflict] = useState<BackupImport>();
  const [registered, setRegistered] = useState(false);
  function register() {
    const { pdf, json, manifest } = files;
    if (!pdf || !json || !manifest || conflict) return;
    setRegistered(false);
    void action.run(async () => {
      const body = {
        pdf_upload_id: (await uploadFile(pdf, { purpose: 'backup' })).id,
        json_upload_id: (await uploadFile(json, { purpose: 'backup' })).id,
        manifest_upload_id: (await uploadFile(manifest, { purpose: 'backup' })).id,
      };
      const result = await call('importBackup', { body });
      if (result.status === 'conflict') setConflict(body);
      else setRegistered(true);
    }, '');
  }
  return (
    <details name="personal-backup" className="backup-registration">
      <summary>
        <strong>PDF 백업 다시 등록</strong>
        <small className="muted">PDF와 함께 받은 백업 파일 3개를 등록합니다.</small>
      </summary>
      <div className="stack backup-form">
        <p className="muted">
          같은 백업의 보고서 내용, 서명 파일, PDF가 모두 필요합니다.
          <br />
          같은 버전이 있으면 어떤 내용을 보관할지 선택할 수 있습니다.
        </p>
        {(
          [
            ['json', '보고서 내용 (JSON)'],
            ['manifest', '서명 파일 (Manifest)'],
            ['pdf', 'PDF'],
          ] as const
        ).map(([key, label]) => (
          <FileSelection
            key={key}
            file={files[key]}
            disabled={action.busy || !!conflict}
            onChange={(e) => {
              const file = e.target.files?.[0];
              setRegistered(false);
              setFiles((old) => ({ ...old, [key]: file }));
            }}
          >
            {label} (필수)
          </FileSelection>
        ))}
        <button
          type="button"
          disabled={action.busy || !!conflict || !files.pdf || !files.json || !files.manifest}
          onClick={register}
        >
          검증 및 재등록
        </button>
        {conflict && (
          <div role="alert" className="subtle">
            <p>같은 버전에 다른 내용이 있습니다. 선택한 내용을 보관합니다.</p>
            {(['use_imported', 'keep_existing'] as const).map((choice) => (
              <button
                type="button"
                key={choice}
                disabled={action.busy}
                onClick={() =>
                  void action.run(async () => {
                    const result = await call('importBackup', {
                      body: { ...conflict, conflict_choice: choice },
                    });
                    if (result.status === 'conflict')
                      throw new Error('같은 버전의 내용이 변경되었습니다. 다시 확인이 필요합니다.');
                    setConflict(undefined);
                    setRegistered(true);
                  }, '')
                }
              >
                {choice === 'use_imported' ? '가져온 내용 선택' : '기존 내용 선택'}
              </button>
            ))}
            <button
              type="button"
              className="secondary"
              disabled={action.busy}
              onClick={() => setConflict(undefined)}
            >
              취소
            </button>
          </div>
        )}
        <Result error={action.error} notice={registered ? '백업을 다시 등록했습니다.' : ''} />
      </div>
    </details>
  );
}
