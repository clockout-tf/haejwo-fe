'use client';
import { useState } from 'react';
import { useSession } from '@/features/auth';
import { uploadFile } from '@/features/document';
import { call } from '@/shared/api/client';
import type { BackupImport, DeleteImpact, DeletePreviewInput } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { purgeAccount } from '@/shared/browser/storage';
import { FileButton, Panel, QueryState, Result, Status } from '@/shared/ui';
import { SchemaForm } from '@/shared/ui/SchemaForm';
export function Backups({ revisionId }: { revisionId: string }) {
  const action = useAction();
  const q = useApi('listBackups', { path: { revision_id: revisionId } });
  const checks = useApi('listBackupChecks', { path: { revision_id: revisionId } });
  return (
    <section>
      <h3>외부 보존 및 복구</h3>
      <p className="muted">
        PDF 존재, 바이트 일치, JSON·서명 목록 확보, 복원 가능 여부는 서로 다릅니다. 90일 삭제 시한은
        연장되지 않습니다.
      </p>
      <button
        type="submit"
        disabled={action.busy}
        onClick={() =>
          void action.run(
            () => call('prepareBackup', { path: { revision_id: revisionId }, body: {} }),
            '백업 구성 준비 요청을 접수했습니다.',
          )
        }
      >
        복구용 백업 준비
      </button>
      <QueryState query={q}>
        {q.data?.items.map((b) => (
          <div key={b.id} className="item">
            <FileButton file={b.pdf} />
            <FileButton file={b.json_file} />
            <FileButton file={b.manifest} />
          </div>
        ))}
      </QueryState>
      <details>
        <summary>외부 저장소 확인 요청</summary>
        <SchemaForm
          op="checkBackup"
          initial={{ revision_id: revisionId, source_ids: [] }}
          label="백업 확인"
        />
      </details>
      <QueryState query={checks}>
        {checks.data?.items.map((c) => (
          <div className="item" key={c.id}>
            PDF {c.pdf_presence} · 바이트 {c.byte_match}
            <p>
              JSON {c.json_presence} · Manifest {c.manifest_presence} · 무결성 {c.integrity}
            </p>
            <p>복원 가능: {c.restorability}</p>
          </div>
        ))}
      </QueryState>
      <button
        type="submit"
        className="secondary"
        disabled={action.busy || !checks.data?.items.some((c) => c.pdf_preserved)}
        onClick={() => {
          if (
            confirm(
              'PDF만 보존하면 구조·버전 관계를 완전히 복원할 수 없습니다. PDF 단독 보존을 선택할까요?',
            )
          )
            void action.run(() =>
              call('choosePdfOnlyPreservation', {
                path: { revision_id: revisionId },
                body: { choice: 'pdf_only', confirmed: true },
              }),
            );
        }}
      >
        PDF 단독 보존 선택
      </button>
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
export function Lifecycle() {
  const user = useSession();
  const settings = useApi('getSettings');
  const action = useAction();
  const [target, setTarget] = useState<DeletePreviewInput['target_kind']>('document');
  const [targetId, setTargetId] = useState('');
  const [scope, setScope] = useState<DeletePreviewInput['scope']>('source_only');
  const [impact, setImpact] = useState<DeleteImpact>();
  const [remember, setRemember] = useState(false);
  const [files, setFiles] = useState<Record<string, File>>({});
  const [deletionId, setDeletionId] = useState('');
  const [conflict, setConflict] = useState<BackupImport>();
  const deletion = useApi('getDeletion', { path: { deletion_id: deletionId } }, !!deletionId);
  return (
    <Panel title="백업 재등록 · 삭제 · 탈퇴">
      <h3>복구용 백업 재등록</h3>
      {[
        ['pdf', 'PDF'],
        ['json', '구조화 JSON'],
        ['manifest', '서명된 Manifest'],
      ].map(([k, label]) => (
        <label key={k}>
          {label}
          <input
            type="file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setFiles((old) => ({ ...old, [k]: f }));
            }}
          />
        </label>
      ))}
      <button
        type="submit"
        disabled={action.busy || !!conflict || !files.pdf || !files.json || !files.manifest}
        onClick={() =>
          void action.run(async () => {
            const p = await uploadFile(files.pdf, { purpose: 'backup' });
            const j = await uploadFile(files.json, { purpose: 'backup' });
            const m = await uploadFile(files.manifest, { purpose: 'backup' });
            const body = { pdf_upload_id: p.id, json_upload_id: j.id, manifest_upload_id: m.id };
            const r = await call('importBackup', { body });
            if (r.status === 'conflict') {
              setConflict(body);
            }
          }, '백업 재등록 응답을 확인했습니다. 버전 목록을 조회하세요.')
        }
      >
        검증 및 재등록
      </button>
      {conflict && (
        <div role="alert" className="subtle">
          <p>동일한 버전 번호의 다른 내용이 발견되었습니다. 보존할 내용을 명시적으로 선택하세요.</p>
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
                  if (result.status === 'conflict') throw new Error('충돌 상태를 다시 확인하세요.');
                  setConflict(undefined);
                })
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
      <h3>삭제 영향 범위 확인</h3>
      <p className="muted">
        원본만 삭제해도 파생 보고서에 인용이 남을 수 있습니다. 외부 사본은 회수하지 않습니다.
      </p>
      <label>
        삭제 대상
        <select
          value={target}
          onChange={(e) => {
            const v = e.target.value as DeletePreviewInput['target_kind'];
            setTarget(v);
            setImpact(undefined);
            setTargetId(v === 'account' ? user?.id || '' : '');
            setScope(
              v === 'account'
                ? 'account'
                : v === 'source' || v === 'integration'
                  ? 'connection_only'
                  : settings.data?.deletion_default === 'include_derived'
                    ? 'include_derived'
                    : 'source_only',
            );
          }}
        >
          {['document', 'report', 'file_ref', 'integration', 'source', 'account'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        대상 식별자
        <input
          value={targetId}
          disabled={target === 'account'}
          onChange={(e) => {
            setTargetId(e.target.value);
            setImpact(undefined);
          }}
        />
      </label>
      <label>
        삭제 범위
        <select
          value={scope}
          onChange={(e) => {
            setScope(e.target.value as DeletePreviewInput['scope']);
            setImpact(undefined);
          }}
        >
          {['source_only', 'include_derived', 'connection_only', 'account'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={!targetId || action.busy}
        onClick={() =>
          void action.run(async () =>
            setImpact(
              await call('previewDeletion', {
                body: { target_kind: target, target_id: targetId, scope },
              }),
            ),
          )
        }
      >
        영향 범위 조회
      </button>
      {impact && (
        <div className="error">
          <h3>삭제 대상 {impact.affected_resources.length}건</h3>
          <p>승인·전송·첨부 등 관련 기록까지 아래 범위에 포함됩니다.</p>
          <details open>
            <summary>영향받는 자원 목록</summary>
            <ul>
              {impact.affected_resources.map((resource) => (
                <li key={`${resource.kind}:${resource.id}`}>
                  <strong>{resource.kind}</strong> · {resource.id} ·{' '}
                  {resource.access_effect === 'retained_source_unavailable'
                    ? '보고서 유지 / 원본 접근 차단'
                    : resource.access_effect === 'disconnect'
                      ? '연동 해제'
                      : '서버 접근 차단 및 삭제 대상'}
                </li>
              ))}
            </ul>
          </details>
          <label>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            이 삭제 범위 기억 (명시 원본 삭제에만 적용)
          </label>
          <button
            type="submit"
            className="danger"
            disabled={action.busy}
            onClick={() => {
              if (confirm('표시된 범위를 최종 삭제하시겠습니까?'))
                void action.run(async () => {
                  const result = await call('confirmDeletion', {
                    path: { deletion_id: impact.id },
                    body: {
                      impact_digest: impact.impact_digest,
                      remember_scope: remember,
                      confirmed: true,
                    },
                  });
                  setDeletionId(result.id);
                  setImpact(undefined);
                  if (target === 'account' && user) {
                    await purgeAccount(user.id);
                    window.location.assign('/');
                  }
                });
            }}
          >
            최종 삭제 확인
          </button>
        </div>
      )}
      {deletionId && (
        <QueryState query={deletion}>
          {deletion.data && <Status value={deletion.data.status} />}
        </QueryState>
      )}
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}
