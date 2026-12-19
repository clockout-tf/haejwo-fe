'use client';
import { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSession } from '@/features/auth';
import { uploadFile } from '@/features/document';
import { call, saveBlob } from '@/shared/api/client';
import type {
  BackupImport,
  BackupPackage,
  DeleteImpact,
  DeletePreviewInput,
  LastAdminTeam,
} from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { purgeAccount } from '@/shared/browser/storage';
import { DownloadIcon, FileButton, Panel, QueryState, Result, Status } from '@/shared/ui';
import { BackupJobStatus, useBackupJob } from './BackupJob';
import { BackupSourcePicker, useStorageCheck } from './BackupSourcePicker';
import {
  createLatestRequest,
  type DeletePreview,
  fetchLatestPreview,
  isAccountWithdrawal,
} from './delete-preview';
import { OwnerBackupRestore } from './OwnerBackupRestore';
import { buildDeleteConfirm, isDeleteImpactChanged, type TeamChoice } from './team-disposition';

const BACKUP_CHOICES = [
  ['acknowledged', '백업을 확인했습니다'],
  ['skip', '백업 없이 진행'],
] as const;
const RETENTION_CHOICES = [
  ['retain_90d', '90일 보관 후 삭제'],
  ['delete_now', '즉시 삭제'],
] as const;

function LastAdminTeams({
  impact,
  choices,
  busy,
  onChoose,
  onBackup,
}: {
  impact: DeleteImpact;
  choices: Record<string, TeamChoice>;
  busy: boolean;
  onChoose: (orgId: string, choice: TeamChoice) => void;
  onBackup: (team: LastAdminTeam) => void;
}) {
  return (
    <section aria-labelledby="last-admin-teams">
      <h3 id="last-admin-teams">마지막 팀 관리자인 팀 {impact.last_admin_teams.length}개</h3>
      <p className="muted">
        탈퇴하면 아래 팀은 관리자가 없어 바로 접근이 차단되고 제거됩니다. 팀마다 백업 확인과 팀
        데이터 삭제 시점을 선택해야 탈퇴할 수 있습니다. 백업에는 팀 정보·관리 설정·단어집·팀별
        집계만 들어 있고 서버는 사본을 보관하지 않습니다. 백업에 실패해도 건너뛰고 탈퇴할 수
        있습니다.
      </p>
      {impact.last_admin_teams.map((team) => {
        const choice = choices[team.org_id] ?? {};
        return (
          <div className="item" key={team.org_id}>
            <p>
              <strong>{team.name}</strong> <span className="muted">{team.org_id}</span>
            </p>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => onBackup(team)}
            >
              팀 백업 받기 (ZIP)
            </button>
            <fieldset className="mode-fieldset">
              <legend>백업</legend>
              {BACKUP_CHOICES.map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name={`backup-${team.org_id}`}
                    checked={choice.backup_choice === value}
                    onChange={() => onChoose(team.org_id, { ...choice, backup_choice: value })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <fieldset className="mode-fieldset">
              <legend>팀 데이터 삭제 시점</legend>
              {RETENTION_CHOICES.map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name={`retention-${team.org_id}`}
                    checked={choice.retention === value}
                    onChange={() => onChoose(team.org_id, { ...choice, retention: value })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>
        );
      })}
    </section>
  );
}
function UnavailableDownload({
  label,
  busy,
  message,
}: {
  label: string;
  busy: boolean;
  message: string;
}) {
  const hintId = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="backup-download">
      <button
        type="button"
        className="secondary"
        aria-disabled="true"
        aria-label={label + ' 다운로드'}
        aria-describedby={hintId}
        onMouseEnter={() => setVisible(true)}
        onMouseLeave={() => setVisible(false)}
        onFocus={() => setVisible(true)}
        onBlur={() => setVisible(false)}
        onClick={() => setVisible(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && visible) {
            event.preventDefault();
            event.stopPropagation();
            setVisible(false);
          }
        }}
      >
        {busy ? <span aria-hidden="true" className="loading-dot" /> : <DownloadIcon />}
      </button>
      <span id={hintId} role="tooltip" hidden={!visible}>
        {message}
      </span>
    </div>
  );
}

function RecoveryFiles({
  backup,
  busy,
  uncertain,
}: {
  backup?: BackupPackage;
  busy: boolean;
  uncertain: boolean;
}) {
  const message = busy
    ? '백업을 준비하고 있어요.'
    : uncertain
      ? '백업 준비 상태를 확인해 주세요.'
      : backup
        ? '파일 접근 권한과 보존 상태를 확인해 주세요.'
        : '먼저 백업을 준비해 주세요.';
  const files = [
    { label: '보고서 PDF', format: '열람용 문서', file: backup?.pdf },
    { label: '보고서 데이터', format: 'JSON', file: backup?.json_file },
    { label: '서명 목록', format: '파일 무결성 확인용', file: backup?.manifest },
  ];
  return (
    <ul className="recovery-files" aria-label="복구에 필요한 파일">
      {files.map(({ label, format, file }) => (
        <li key={label}>
          <div>
            <strong>{label}</strong>
            <small>{file?.filename ?? format}</small>
          </div>
          {file && !busy && !uncertain ? (
            <FileButton file={file} iconOnly />
          ) : (
            <UnavailableDownload label={label} busy={busy} message={message} />
          )}
        </li>
      ))}
    </ul>
  );
}

export function Backups({
  revisionId,
  inDialog = false,
  navigation,
  companyOwned = false,
}: {
  revisionId: string;
  inDialog?: boolean;
  navigation?: HTMLElement | null;
  companyOwned?: boolean;
}) {
  const action = useAction();
  const dialog = useRef<HTMLDialogElement>(null);
  const q = useApi('listBackups', { path: { revision_id: revisionId } });
  const checks = useApi('listBackupChecks', { path: { revision_id: revisionId } }, !companyOwned);
  const pdfPreserved = checks.data?.items.some((check) => check.pdf_preserved);
  const [checkingStorage, setCheckingStorage] = useState(false);
  const preparation = useBackupJob(revisionId, 'listBackups');
  const hasBackup = inDialog && !!q.data?.items.length;
  const storage = useStorageCheck(revisionId);
  const preparing = preparation.busy || preparation.uncertain;
  const storageBusy = storage.action.busy || storage.action.uncertain;
  const prepareButton = (
    <button
      type="button"
      className={hasBackup || (inDialog && checkingStorage) ? 'secondary' : undefined}
      aria-busy={preparation.busy}
      disabled={action.busy || preparing || (inDialog && storageBusy)}
      onClick={() =>
        void preparation.start(
          () => call('prepareBackup', { path: { revision_id: revisionId }, body: {} }),
          inDialog && storage.selectedIds.length > 0 ? storage.start : undefined,
        )
      }
    >
      {preparation.busy && !inDialog
        ? '백업 준비 중…'
        : preparation.failed
          ? '백업 준비 다시 시도'
          : hasBackup
            ? '백업 다시 준비'
            : '복구용 백업 준비'}
    </button>
  );
  const content = (
    <>
      {!inDialog && <h3>{companyOwned ? '회사 서명 백업' : '외부 보존 및 복구'}</h3>}
      <p className="muted">
        {inDialog
          ? '보고서 구조와 버전 이력을 복원하려면 아래 세 파일을 함께 보관하세요.'
          : companyOwned
            ? '회사 보고서의 PDF, 구조화 JSON, 서명 목록을 준비할 수 있습니다.'
            : 'PDF 존재, 바이트 일치, JSON·서명 목록 확보, 복원 가능 여부는 서로 다릅니다. 90일 삭제 시한은 연장되지 않습니다.'}
      </p>
      {!inDialog && prepareButton}
      {(!inDialog || !preparation.busy) && <BackupJobStatus task={preparation} label="백업 준비" />}
      <QueryState query={q}>
        {inDialog && q.data?.items.length === 0 && (
          <RecoveryFiles busy={preparation.busy} uncertain={preparation.uncertain} />
        )}
        {q.data?.items.map((b, index) =>
          inDialog ? (
            <div key={b.id}>
              {q.data.items.length > 1 && <strong>백업 {index + 1}</strong>}
              <RecoveryFiles backup={b} busy={preparation.busy} uncertain={preparation.uncertain} />
            </div>
          ) : (
            <div key={b.id} className="item">
              <FileButton file={b.pdf} />
              <FileButton file={b.json_file} />
              <FileButton file={b.manifest} />
            </div>
          ),
        )}
      </QueryState>
      {companyOwned && (
        <button
          type="button"
          className="secondary"
          disabled={q.isFetching}
          onClick={() => void q.refetch()}
        >
          준비된 백업 다시 확인
        </button>
      )}
      {!companyOwned && (
        <>
          <details
            className={inDialog ? 'schedule-section' : undefined}
            onToggle={(event) => setCheckingStorage(event.currentTarget.open)}
          >
            <summary>{inDialog ? '외부 저장소에서 백업 확인' : '외부 저장소 확인 요청'}</summary>
            <BackupSourcePicker
              storage={storage}
              locked={inDialog && preparing}
              compact={inDialog}
              checks={inDialog ? checks.data?.items : undefined}
            />
          </details>
          <QueryState query={checks}>
            {!inDialog &&
              checks.data?.items.map((c) => (
                <div className="item" key={c.id}>
                  PDF {c.pdf_presence} · 바이트 {c.byte_match}
                  <p>
                    JSON {c.json_presence} · Manifest {c.manifest_presence} · 무결성 {c.integrity}
                  </p>
                  <p>복원 가능: {c.restorability}</p>
                </div>
              ))}
          </QueryState>
          {(!inDialog || (pdfPreserved && !checks.error && !action.busy && !preparation.busy)) && (
            <>
              {inDialog && (
                <div className="backup-option">
                  <h3>PDF만 보관</h3>
                  <p className="muted">보고서 구조와 버전 이력은 복원할 수 없어요.</p>
                </div>
              )}
              <button
                type="button"
                className="secondary"
                disabled={action.busy || !pdfPreserved}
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
            </>
          )}
        </>
      )}
      <Result error={action.error} notice={action.notice} />
    </>
  );
  if (!inDialog) return <section>{content}</section>;
  const needsAttention = Boolean(
    q.error ||
      checks.error ||
      action.error ||
      checks.data?.items.some(
        (item) =>
          item.integrity === 'invalid' ||
          item.restorability === 'not_restorable' ||
          item.byte_match === 'mismatch',
      ),
  );
  const trigger = (
    <button
      type="button"
      className={navigation ? undefined : 'secondary'}
      aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}
    >
      보관 및 복구 설정
    </button>
  );
  return (
    <section className="delivery-backup">
      {needsAttention && <span className="delivery-attention">백업 상태를 확인해 주세요.</span>}
      {navigation ? createPortal(trigger, navigation) : trigger}
      <dialog
        ref={dialog}
        className="flow-dialog schedule-dialog"
        aria-labelledby="delivery-backup-heading"
      >
        <div className="stack schedule-form">
          <header>
            <h2 id="delivery-backup-heading">보관 및 복구 설정</h2>
            <p>백업해도 삭제 기한(90일)은 그대로예요.</p>
          </header>
          <div className="schedule-scroll">
            <div className="schedule-fields">
              <h3>복구용 백업</h3>
              {content}
            </div>
          </div>
          <footer>
            <div className="dialog-actions">
              <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
                닫기
              </button>
              {prepareButton}
            </div>
          </footer>
        </div>
      </dialog>
    </section>
  );
}
export function Lifecycle() {
  const user = useSession();
  const dashboard = useApi('getDashboard', {}, !!user);
  const settings = useApi('getSettings');
  const action = useAction();
  const [target, setTarget] = useState<DeletePreviewInput['target_kind']>('document');
  const [targetId, setTargetId] = useState('');
  const [scope, setScope] = useState<DeletePreviewInput['scope']>('source_only');
  const [preview, setPreview] = useState<DeletePreview>();
  const [previewRequest] = useState(createLatestRequest);
  const impact = preview?.impact;
  const [remember, setRemember] = useState(false);
  const [files, setFiles] = useState<Record<string, File>>({});
  const [deletionId, setDeletionId] = useState('');
  const [conflict, setConflict] = useState<BackupImport>();
  const [teamChoices, setTeamChoices] = useState<Record<string, TeamChoice>>({});
  const [impactChanged, setImpactChanged] = useState(false);
  const deletion = useApi('getDeletion', { path: { deletion_id: deletionId } }, !!deletionId);
  const confirmBody = impact && buildDeleteConfirm(impact, remember, teamChoices);
  // 미리보기가 바뀌면 이전 팀 선택을 다시 쓰지 않는다.
  function changePreview(next?: DeletePreview) {
    setPreview(next);
    setTeamChoices({});
    setImpactChanged(false);
  }
  // 대상·식별자·범위가 바뀌면 화면의 미리보기와 진행 중인 조회를 모두 무효로 만든다.
  function changeInput() {
    previewRequest.invalidate();
    changePreview(undefined);
  }
  // 409 DELETE_IMPACT_CHANGED는 이전 미리보기로 계속할 수 없으므로 화면에서 내리고 재조회를 안내한다.
  async function withImpactCheck<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (isDeleteImpactChanged(e)) {
        changePreview(undefined);
        setImpactChanged(true);
      }
      throw e;
    }
  }
  return (
    <Panel title="백업 재등록 · 삭제 · 탈퇴">
      {user && dashboard.data?.company_contexts !== undefined && (
        <OwnerBackupRestore owner={{ kind: 'user', user_id: user.id }} ownerLabel="개인" />
      )}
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
          disabled={action.busy}
          onChange={(e) => {
            const v = e.target.value as DeletePreviewInput['target_kind'];
            setTarget(v);
            changeInput();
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
          disabled={target === 'account' || action.busy}
          onChange={(e) => {
            setTargetId(e.target.value);
            changeInput();
          }}
        />
      </label>
      <label>
        삭제 범위
        <select
          value={scope}
          disabled={action.busy}
          onChange={(e) => {
            setScope(e.target.value as DeletePreviewInput['scope']);
            changeInput();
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
          void action.run(async () => {
            const next = await fetchLatestPreview(
              previewRequest,
              { target_kind: target, target_id: targetId, scope },
              (body) => call('previewDeletion', { body }),
            );
            if (next) changePreview(next);
          })
        }
      >
        영향 범위 조회
      </button>
      {impactChanged && (
        <p role="alert" className="subtle">
          삭제 영향 범위나 팀 상태가 바뀌었습니다. 영향 범위를 다시 조회한 뒤 확인하세요.
        </p>
      )}
      {preview && impact && (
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
          {!!impact.company_impacts?.length && (
            <section aria-label="탈퇴에 따른 회사 영향">
              <h4>회사 소속과 기록</h4>
              <p>탈퇴하면 해당 회사 접근 권한이 회수됩니다. 회사 기록은 회사에 남습니다.</p>
              <ul>
                {impact.company_impacts.map((company) => (
                  <li key={company.company_id}>
                    {company.name} · 보존 자원 {company.company_assets_retained}건 · 영향 받는 업무{' '}
                    {company.affected_runs}건{company.last_admin && ' · 탈퇴 후 회사 관리자 공석'}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {impact.last_admin_teams.length > 0 && (
            <LastAdminTeams
              impact={impact}
              choices={teamChoices}
              busy={action.busy}
              onChoose={(orgId, choice) => setTeamChoices((old) => ({ ...old, [orgId]: choice }))}
              onBackup={(team) =>
                void action.run(
                  () =>
                    withImpactCheck(async () =>
                      saveBlob(
                        await call('exportTeamBackup', {
                          path: { deletion_id: impact.id, org_id: team.org_id },
                          body: {
                            impact_digest: impact.impact_digest,
                            expected_revision: team.revision,
                          },
                        }),
                        `team-backup-${team.org_id.slice(0, 8)}.zip`,
                      ),
                    ),
                  '팀 백업 다운로드를 요청했습니다. 파일을 확인한 뒤 백업 선택을 고르세요.',
                )
              }
            />
          )}
          {!confirmBody && (
            <p className="muted">모든 팀의 백업과 삭제 시점을 선택하면 탈퇴할 수 있습니다.</p>
          )}
          <button
            type="submit"
            className="danger"
            disabled={action.busy || !confirmBody}
            onClick={() => {
              if (confirmBody && confirm('표시된 범위를 최종 삭제하시겠습니까?'))
                void action.run(async () => {
                  // 확정과 로컬 정리는 현재 입력이 아니라 화면에 표시한 미리보기 대상을 기준으로 한다.
                  const result = await withImpactCheck(() =>
                    call('confirmDeletion', {
                      path: { deletion_id: preview.impact.id },
                      body: confirmBody,
                    }),
                  );
                  setDeletionId(result.id);
                  changePreview(undefined);
                  if (isAccountWithdrawal(preview) && user) {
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
