'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useSession } from '@/features/auth';
import {
  ClassificationBadge,
  ClassificationChangePanel,
  ClassificationNotice,
} from '@/features/classification';
import { TranscriptView } from '@/features/document';
import { ApiError, call } from '@/shared/api/client';
import { getSafeErrorMessage } from '@/shared/api/error-message';
import type {
  EditableBodyV2,
  EditDraft,
  EditSession,
  Finding,
  LegacyEditDraft,
  Report,
  ReportSection,
  Revision,
  SourceRef,
  VersionDiff,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { walkPages } from '@/shared/api/pagination';
import { deref, validate } from '@/shared/api/schema';
import {
  AiErrorGuidance,
  Empty,
  ErrorState,
  FileButton,
  PageMore,
  Panel,
  QueryState,
  Result,
  Status,
  VersionChanges,
} from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { keyed } from '@/shared/ui/keys';
import { ReviewerPicker } from '@/shared/ui/ReviewerPicker';
import { Field } from '@/shared/ui/SchemaForm';
import { BoundDocumentView } from './BoundDocumentView';
import { CompanyPcOutputPicker } from './CompanyPcOutputPicker';
import { canSelectCompanyPcOutput, selectCompanyPcOutput } from './company-report-pc-output';
import { DeliveryEditor } from './DeliveryEditor';
import { makeEditableFlow } from './flow-document-edit';
import { PersonalCompletion } from './PersonalCompletion';
import { revisionItems } from './revision-presentation';

const findingKindLabels: Record<Finding['kind'], string> = {
  duplicate: '중복 가능성',
  missing: '누락 정보',
  contradiction: '상충 가능성',
  uncertain: '원문 확인',
  link_warning: '외부 링크 확인',
  instruction_warning: 'AI 지시 인용',
  sensitive_warning: '민감 정보 보호 확인',
};

function DocumentEvidence({ source }: { source: SourceRef }) {
  const [open, setOpen] = useState(false);
  const query = useQuery({
    queryKey: ['documentEvidence', source.version_id],
    enabled: open,
    retry: false,
    queryFn: async ({ signal }) => {
      for await (const doc of walkPages('listDocuments', { query: { limit: 100 } }, signal)) {
        for await (const version of walkPages(
          'listDocumentVersions',
          { path: { document_id: doc.id }, query: { limit: 100 } },
          signal,
        )) {
          if (version.id === source.version_id)
            return { title: doc.title, version, latestVersionId: doc.latest_version_id };
        }
      }
      throw new ApiError('근거 버전이 만료되었거나 조회 권한이 없습니다.');
    },
  });
  return (
    <div>
      <button type="button" className="secondary" onClick={() => setOpen((value) => !value)}>
        {open ? '근거 닫기' : '허용 원본 열기'}
      </button>
      {open && (
        <QueryState query={query}>
          {query.data && (
            <div>
              <p>
                {query.data.title} · v{query.data.version.version_no} · {source.locator}
              </p>
              {query.data.latestVersionId &&
                query.data.latestVersionId !== query.data.version.id && (
                  <p className="notice">
                    원본의 새 버전이 있습니다. 이 보고서의 근거는 기존 버전으로 유지됩니다.
                  </p>
                )}
              <FileButton file={query.data.version.file} />
              <p className="muted">
                원본 다운로드로 읽기 전용 근거를 확인하세요. 자동 위치 이동은 지원하지 않습니다.
              </p>
            </div>
          )}
        </QueryState>
      )}
    </div>
  );
}
export function EvidenceRefs({ refs }: { refs: SourceRef[] }) {
  return (
    <details>
      <summary>원문 근거 {refs.length}개</summary>
      {keyed(refs).map(({ value: r, key }) => (
        <div className="item" key={key}>
          {r.kind} · {r.locator} · {r.version_id}
          {r.kind === 'transcript' ? (
            <TranscriptView id={r.version_id} />
          ) : (
            <DocumentEvidence source={r} />
          )}
        </div>
      ))}
    </details>
  );
}
function ReportTables({ tables }: { tables: NonNullable<ReportSection['tables']> }) {
  return (
    <>
      {keyed(tables).map(({ value: table, key }, i) => (
        <div key={key} style={{ overflowX: 'auto' }}>
          <table className="report-table">
            <caption>보고서 표 {i + 1}</caption>
            <thead>
              <tr>
                {keyed(table.headers).map(({ value: header, key }) => (
                  <th key={key} scope="col">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {keyed(table.rows).map(({ value: row, key }) => (
                <tr key={key}>
                  {keyed(row).map(({ value: cell, key }) => (
                    <td key={key}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
const tableSchema = deref({ $ref: '#/components/schemas/ReportSection' }).properties?.tables;

export function RevisionView({
  revision,
  showHeading = true,
}: {
  revision: Revision;
  showHeading?: boolean;
}) {
  const timezone = useSession()?.timezone;
  const legacySections = revision.body && 'sections' in revision.body ? revision.body.sections : [];
  const followups = revision.body?.followups ?? [];
  return (
    <article className="report-sheet">
      {showHeading && !revision.document?.print_layout?.header_text && <h2>{revision.title}</h2>}
      <p className="muted">
        {revision.display_label || `v${revision.version_no}`} · 보존 기한{' '}
        <DateTime value={revision.expires_at} timezone={timezone} />
      </p>
      {revision.recalculation_blocked_reason === 'source_unavailable' && (
        <p role="status">
          생성에 사용한 원본이 만료되었거나 삭제되어 같은 자료로 재계산할 수 없습니다.
        </p>
      )}
      {revision.document && (
        <BoundDocumentView
          document={revision.document}
          title={revision.title}
          provenance={
            revision.body && 'body_format' in revision.body
              ? revision.body.data.provenance
              : undefined
          }
        />
      )}
      {legacySections
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((s) => (
          <section key={s.id} className="report-section">
            <h3>{s.title}</h3>
            <p className="section-text">{s.text}</p>
            <ReportTables tables={s.tables || []} />
            <EvidenceRefs refs={s.source_refs} />
          </section>
        ))}
      {followups.length > 0 && <h3>후속 업무 및 확정값</h3>}
      {followups.map((f) => (
        <div className="item" key={f.action_key}>
          {f.description}
          <p>
            담당 {f.assignee_id || '확인 필요'} · 마감{' '}
            {f.deadline_at ? <DateTime value={f.deadline_at} timezone={timezone} /> : '확인 필요'}
          </p>
          <p>{f.conditions?.description || '증빙 조건 확인 필요'}</p>
        </div>
      ))}
    </article>
  );
}
export type ReportPanelStage = 'draft' | 'review-request' | 'review' | 'delivery';

export function ReportPanel({
  reportId,
  onClose,
  extras,
  stage = 'draft',
  readOnly = false,
  companyOwned = false,
}: {
  reportId: string;
  onClose: () => void;
  extras?: (report: Report) => ReactNode;
  stage?: ReportPanelStage;
  readOnly?: boolean;
  companyOwned?: boolean;
}) {
  const q = useApi('getReport', { path: { report_id: reportId } });
  const action = useAction();
  const [editing, setEditing] = useState<EditSession>();
  const [classificationNotice, setClassificationNotice] = useState('');
  const [classificationRefreshError, setClassificationRefreshError] = useState('');
  const r = q.data;
  const rev = r?.current_revision;
  const isPrivate = rev?.completion_policy === 'private_finalize';
  const panelTitle = {
    draft: '보고서',
    'review-request': isPrivate ? '개인 보고서 완료' : '검토 요청 준비',
    review: '검토 상태',
    delivery: '전달·확인',
  }[stage];

  const closeButton = (
    <button type="button" className="secondary" onClick={onClose}>
      닫기
    </button>
  );

  return (
    <div className={`report-workspace report-workspace-${stage}`}>
      {classificationNotice && (
        <p className="notice" role="status">
          {classificationNotice}
        </p>
      )}
      {classificationRefreshError && (
        <p className="error" role="alert">
          {classificationRefreshError}
        </p>
      )}
      <QueryState query={q}>
        {r && (
          <>
            {!readOnly && (
              <section aria-label="보고서 기밀 등급">
                <ClassificationBadge classification={r.classification} />
                <ClassificationNotice classification={r.classification} />
                <ClassificationChangePanel
                  resourceType="report"
                  resourceId={r.id}
                  classification={r.classification}
                  onRequestStart={() => {
                    setClassificationNotice('');
                    setClassificationRefreshError('');
                  }}
                  onRequestAccepted={setClassificationNotice}
                  onRefreshFailure={setClassificationRefreshError}
                />
              </section>
            )}
            {rev && (
              <div hidden={stage !== 'draft'}>
                <Panel
                  title="보고서 본문"
                  sub={`${rev.display_label || `v${rev.version_no}`} · 실제 정식 버전`}
                  action={closeButton}
                >
                  <section className="report-document-panel" aria-label="보고서 본문">
                    {(!editing || readOnly) && <RevisionView revision={rev} />}
                    {!editing && rev.body && !readOnly && (
                      <button
                        type="button"
                        disabled={action.busy}
                        onClick={() =>
                          void action.run(async () => {
                            let observedApproval: string | null = null;
                            for await (const approval of walkPages('listApprovals', {
                              path: { report_id: r.id },
                              query: { limit: 100 },
                            })) {
                              if (approval.revision_id === rev.id) {
                                observedApproval = approval.id;
                                break;
                              }
                            }
                            const session = await call('startEdit', {
                              path: { report_id: r.id },
                              body: {
                                expected_revision_id: rev.id,
                                observed_review_id:
                                  r.reviewer_assignment?.pending_review_id || null,
                                observed_approval_id: observedApproval,
                              },
                            });
                            setEditing(session);
                          })
                        }
                      >
                        보고서 수정
                      </button>
                    )}
                    {readOnly && <p role="status">회사 기록 읽기 전용</p>}
                    {editing && rev.body && !readOnly && (
                      <ReportEditor
                        key={editing.id}
                        session={editing}
                        revision={rev}
                        revisionBody={rev.body}
                        onFinish={() => setEditing(undefined)}
                      />
                    )}
                  </section>
                </Panel>
              </div>
            )}
            {editing && stage !== 'draft' && (
              <p role="status" className="muted">
                보고서 편집 상태를 유지하고 있습니다. 작성 단계로 돌아오면 이어서 수정할 수
                있습니다.
              </p>
            )}
            {stage === 'draft' && rev && (
              <div className="report-draft-support">
                {isPrivate && <PersonalCompletion report={r} revision={rev} editing={!!editing} />}
                <section className="panel report-support-panel" aria-label="AI 검수 결과">
                  <Checks id={rev.id} />
                </section>
                <ReportVersionHistory
                  reportId={r.id}
                  readOnly={readOnly}
                  currentRevisionId={rev.id}
                  latestRevisionId={r.latest_revision_id}
                />
              </div>
            )}
            {stage === 'draft' && !rev && (
              <>
                <Panel title="보고서" action={closeButton}>
                  <p className="error">
                    최신 정식 버전이 없습니다. 유효한 과거 버전을 명시 복원하세요. 이전 버전을 자동
                    승격하지 않습니다.
                  </p>
                </Panel>
                <ReportVersionHistory
                  reportId={r.id}
                  readOnly={readOnly}
                  currentRevisionId={undefined}
                  latestRevisionId={r.latest_revision_id}
                />
              </>
            )}
            {!readOnly && (stage === 'review-request' || (isPrivate && stage !== 'draft')) && (
              <Panel title={isPrivate ? '개인 보고서 완료' : panelTitle} action={closeButton}>
                <section className="report-stage-section">
                  {rev && isPrivate ? (
                    <PersonalCompletion report={r} revision={rev} editing={!!editing} />
                  ) : rev ? (
                    <>
                      <div className="report-stage-summary">
                        <strong>{rev.title}</strong>
                        <span>{rev.display_label || `v${rev.version_no}`}</span>
                        <p className="muted">
                          {companyOwned
                            ? '회사 내부 검토용 PDF를 준비하고 독립 검토자를 지정합니다.'
                            : '검토·승인·전달에 사용할 보고서와 대상별 PDF를 준비합니다.'}
                        </p>
                      </div>
                      <ReviewPreparation
                        key={rev.id}
                        report={r}
                        revision={rev}
                        companyOwned={companyOwned}
                      />
                    </>
                  ) : (
                    <Empty text="검토를 요청할 정식 보고서 버전이 없습니다." />
                  )}
                </section>
              </Panel>
            )}
            {stage === 'review' && !isPrivate && !readOnly && (
              <Panel title={panelTitle} action={closeButton}>
                <section className="report-stage-section">
                  <div className="report-stage-summary">
                    <strong>{rev?.title || '보고서 검토'}</strong>
                    {rev && <span>{rev.display_label || `v${rev.version_no}`}</span>}
                    <p>
                      작성자는 본인 보고서를 승인하거나 반려할 수 없습니다. 실제 검토와 결정은
                      배정된 검토자의 검토 대기함에서 진행합니다.
                    </p>
                  </div>
                  <p>
                    {r.reviewer_assignment?.pending_review_id
                      ? '검토 요청이 접수되었습니다. 검토 결과는 서버의 업무 상태를 다시 조회해 확인하세요.'
                      : r.reviewer_assignment?.reviewer_id
                        ? '검토자가 지정되어 있습니다. 현재 대기 중인 검토 요청은 없습니다.'
                        : '독립 검토자가 지정되지 않았습니다. 이전 단계에서 검토 요청을 준비하세요.'}
                  </p>
                  <a className="text-button" href="/review">
                    검토 대기함 열기 →
                  </a>
                </section>
              </Panel>
            )}
            {stage === 'delivery' && !isPrivate && !readOnly && (
              <Panel title={panelTitle} action={closeButton}>
                <section className="report-stage-section">
                  <p className="muted">
                    Gmail 접수, 수신 확인, 외부 저장 결과와 복구 상태를 각각 확인합니다.
                  </p>
                  {extras?.(r) || <Empty text="연결된 전달 및 보존 이력이 없습니다." />}
                </section>
              </Panel>
            )}
          </>
        )}
      </QueryState>
      <Result error={action.error} notice={action.notice} />
    </div>
  );
}

function ReportVersionHistory({
  reportId,
  currentRevisionId,
  latestRevisionId,
  readOnly = false,
}: {
  reportId: string;
  currentRevisionId?: string;
  latestRevisionId: string | null;
  readOnly?: boolean;
}) {
  const revisions = usePagedApi('listReportRevisions', {
    path: { report_id: reportId },
    query: { limit: 100 },
  });
  const action = useAction();
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [diff, setDiff] = useState<VersionDiff>();
  const [past, setPast] = useState<Revision>();

  return (
    <section
      className="panel report-support-panel report-version-panel"
      aria-labelledby="report-version-title"
    >
      <div className="panel-head">
        <h3 id="report-version-title">버전 이력</h3>
        <small>최근 변경순</small>
      </div>
      <p className="muted">보고서 버전과 업무 시작 시 고정한 양식 버전은 서로 다릅니다.</p>
      <QueryState query={revisions}>
        {revisions.data?.items.length ? (
          <ol className="report-version-timeline">
            {revisions.data.items.map((version) => {
              const isCurrent = version.id === currentRevisionId;
              return (
                <li
                  className={isCurrent ? 'report-version-entry is-current' : 'report-version-entry'}
                  key={version.id}
                >
                  <div className="report-version-content">
                    <div className="report-version-heading">
                      <strong>{version.display_label || `v${version.version_no}`}</strong>
                      {isCurrent && <span className="report-version-current">최신 정식 버전</span>}
                    </div>
                    <p className="report-version-title">{version.title}</p>
                    <p className="muted">
                      보존 기한 <DateTime value={version.expires_at} />
                    </p>
                    <div className="row">
                      <button type="button" className="secondary" onClick={() => setPast(version)}>
                        내용 보기
                      </button>
                      {!readOnly && (
                        <button
                          type="button"
                          className="secondary"
                          disabled={isCurrent || action.busy}
                          onClick={() => {
                            if (
                              confirm(
                                '선택 내용을 새 정식 버전으로 복원합니다. 기존 승인 기록은 유지됩니다.',
                              )
                            ) {
                              void action.run(
                                () =>
                                  call('restoreReport', {
                                    path: { report_id: reportId },
                                    body: {
                                      source_version_id: version.id,
                                      expected_latest_id: latestRevisionId,
                                    },
                                  }),
                                '과거 버전 복원을 요청했습니다. 최신 보고서 상태를 확인하세요.',
                              );
                            }
                          }}
                        >
                          명시 복원
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <Empty text="표시할 보고서 버전이 없습니다." />
        )}
        <PageMore query={revisions} />
        <div className="field-row report-version-compare">
          <label>
            이전 버전
            <select value={left} onChange={(event) => setLeft(event.target.value)}>
              <option value="">선택</option>
              {revisions.data?.items.map((version) => (
                <option key={version.id} value={version.id}>
                  {version.display_label || `v${version.version_no}`}
                </option>
              ))}
            </select>
          </label>
          <label>
            이후 버전
            <select value={right} onChange={(event) => setRight(event.target.value)}>
              <option value="">선택</option>
              {revisions.data?.items.map((version) => (
                <option key={version.id} value={version.id}>
                  {version.display_label || `v${version.version_no}`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          disabled={!left || !right || left === right || action.busy}
          onClick={() =>
            void action.run(async () =>
              setDiff(
                await call('diffReport', {
                  path: { report_id: reportId },
                  query: { left_id: left, right_id: right },
                }),
              ),
            )
          }
        >
          버전 비교
        </button>
      </QueryState>
      {diff && <VersionChanges diff={diff} />}
      {past && (
        <div className="subtle report-version-preview">
          <button type="button" className="secondary" onClick={() => setPast(undefined)}>
            과거 버전 닫기
          </button>
          <RevisionView revision={past} />
        </div>
      )}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}

function Checks({
  id,
  draft,
}: {
  id: string;
  draft?: { edit_session_id: string; draft_version: number };
}) {
  const q = usePagedApi('listChecks', { path: { revision_id: id }, query: draft });
  return (
    <section>
      <h3>{draft ? `임시 저장본 ${draft.draft_version} 검수 후보` : 'AI 검수 후보'}</h3>
      <QueryState query={q}>
        {q.data?.items.map((c) => (
          <div key={c.id} className="item">
            <Status value={c.status} />
            {keyed(c.findings).map(({ value: f, key }) => (
              <div key={key}>
                <strong>{findingKindLabels[f.kind]}</strong> · {f.message}
                <EvidenceRefs refs={f.source_refs} />
              </div>
            ))}
          </div>
        ))}
        {!q.data?.items.length && <Empty text="아직 검수 결과가 없습니다." />}
        <PageMore query={q} />
      </QueryState>
    </section>
  );
}
// Form fields may contain incomplete values until the save boundary validates them.
type LegacyDraftBody = Omit<LegacyEditDraft['body'], 'followups'> & { followups: unknown };

type EditableDraft = Omit<EditDraft, 'body'> & { body: LegacyDraftBody | EditableBodyV2 };

export function ReportEditor({
  session,
  revision,
  revisionBody,
  onFinish,
}: {
  session: EditSession;
  revision: Revision;
  revisionBody: NonNullable<Revision['body']>;
  onFinish: () => void;
}) {
  const userId = useSession()?.id;
  const qc = useQueryClient();
  const q = useApi('getEdit', { path: { edit_id: session.id } });
  const action = useAction();
  const [draft, setDraft] = useState<EditableDraft>(
    session.draft || {
      title: revision.title,
      body: 'body_format' in revisionBody ? makeEditableFlow(revisionBody) : revisionBody,
      delivery_config: revision.delivery_config,
    },
  );
  const state = useRef(session);
  const current = useRef(draft);
  const saved = useRef(JSON.stringify(draft));
  const busy = useRef<Promise<boolean> | null>(null);
  const blocked = useRef(false);
  const policyHold = useRef(false);
  const failedSnapshot = useRef('');
  const [saveHold, setSaveHold] = useState<'sensitive' | 'unavailable' | null>(null);
  const [note, setNote] = useState('정식 버전과 임시 저장을 분리합니다.');
  const [error, setError] = useState<unknown>();
  const [conflict, setConflict] = useState(false);
  const [check, setCheck] = useState<{ id: string; version: number }>();
  const checkJob = useApi('getJob', { path: { job_id: check?.id ?? '' } }, !!check);
  current.current = draft;
  function update(s: EditSession) {
    state.current = s;
    qc.setQueryData(['getEdit', { edit_id: session.id }, {}], s);
  }
  async function flush(): Promise<boolean> {
    if (busy.current) {
      if (!(await busy.current)) return false;
      return flush();
    }
    if (blocked.current || state.current.status !== 'editing') return false;
    const snapshot = current.current;
    const serialized = JSON.stringify(snapshot);
    if (serialized === saved.current) return true;
    const errs = validate({ $ref: '#/components/schemas/EditDraft' }, snapshot);
    if (errs.length) {
      setNote('임시 저장 전 필드 형식을 확인하세요.');
      return false;
    }
    const saving = (async () => {
      try {
        const s = await call('saveDraft', {
          path: { edit_id: session.id },
          body: {
            expected_revision_id: state.current.base_revision_id,
            expected_draft_version: state.current.draft_version,
            draft: snapshot as EditDraft,
          },
        });
        update(s);
        saved.current = serialized;
        policyHold.current = false;
        setSaveHold(null);
        setError(null);
        setNote(`임시 저장 확인 · ${new Date().toLocaleTimeString('ko-KR')}`);
        return true;
      } catch (e) {
        setError(e);
        blocked.current = true;
        if (
          e instanceof ApiError &&
          (e.info?.code === 'SENSITIVE_DATA_BLOCKED' ||
            e.info?.code === 'SENSITIVE_CHECK_UNAVAILABLE')
        ) {
          policyHold.current = true;
          failedSnapshot.current = serialized;
          setSaveHold(e.info.code === 'SENSITIVE_DATA_BLOCKED' ? 'sensitive' : 'unavailable');
        } else {
          policyHold.current = false;
          setConflict(true);
          void q.refetch();
        }
        return false;
      }
    })();
    busy.current = saving;
    let succeeded: boolean;
    try {
      succeeded = await saving;
    } finally {
      if (busy.current === saving) busy.current = null;
    }
    if (!succeeded) return false;
    return serialized === JSON.stringify(current.current) || (await flush());
  }
  useEffect(() => {
    const s = q.data;
    if (s && s.status !== 'editing') {
      state.current = s;
      blocked.current = true;
    } else if (s && state.current.status === 'waiting_slot' && s.status === 'editing') {
      state.current = s;
      blocked.current = false;
      setConflict(false);
    } else if (s && s.draft_version > state.current.draft_version && !busy.current) {
      blocked.current = true;
      setConflict(true);
    }
  }, [q.data]);
  const autoSave = useEffectEvent(() => void flush());
  const heartbeat = useEffectEvent(() => {
    if (
      busy.current ||
      (blocked.current && !policyHold.current) ||
      state.current.status !== 'editing'
    )
      return;
    const beating = call('heartbeatEdit', {
      path: { edit_id: session.id },
      body: {
        expected_revision_id: state.current.base_revision_id,
        expected_draft_version: state.current.draft_version,
      },
    })
      .then((session) => {
        update(session);
        return true;
      })
      .catch((e) => {
        setError(e);
        blocked.current = true;
        setConflict(true);
        void q.refetch();
        return false;
      })
      .finally(() => {
        if (busy.current === beating) busy.current = null;
      });
    busy.current = beating;
  });
  useEffect(() => {
    if (!session.id) return;
    const auto = setInterval(autoSave, 5000);
    const beat = setInterval(heartbeat, 10000);
    return () => {
      clearInterval(auto);
      clearInterval(beat);
    };
  }, [session.id]);
  const status = q.data?.status || state.current.status;
  const disabled = status !== 'editing' || conflict;
  const bound = q.data?.document ?? state.current.document ?? revision.document;
  const flow = 'body_format' in draft.body ? draft.body : undefined;
  const template = useApi(
    'getTemplate',
    { path: { template_id: revision.template_id ?? '' } },
    !!flow && !!revision.template_id,
  );
  const legacySections = 'sections' in draft.body ? draft.body.sections : [];
  const disclosureItems = bound?.groups ?? legacySections;
  const editedItems = bound?.blocks ?? legacySections;
  useEffect(() => {
    if (saveHold !== 'sensitive' || !policyHold.current || JSON.stringify(draft) !== saved.current)
      return;
    policyHold.current = false;
    blocked.current = false;
    failedSnapshot.current = '';
    setSaveHold(null);
    setError(undefined);
    setNote('마지막으로 저장된 내용으로 복원했습니다. 자동 저장을 다시 시작합니다.');
  }, [draft, saveHold]);
  return (
    <div className="subtle">
      <h3>보고서 직접 편집</h3>
      <Status value={status} />
      {saveHold === 'sensitive' && (
        <p role="status">
          민감정보 검사로 임시 저장이 보류되었습니다. 내용을 수정한 뒤 직접 저장하세요.
        </p>
      )}
      {saveHold === 'unavailable' && (
        <p role="status">
          민감정보 검사 서비스가 응답하지 않아 자동 저장을 중지했습니다. 검사 복구 후 다시
          저장하세요.
        </p>
      )}
      {saveHold && !conflict && (
        <button
          type="button"
          disabled={
            action.busy ||
            (saveHold === 'sensitive' && JSON.stringify(draft) === failedSnapshot.current)
          }
          onClick={() => {
            blocked.current = false;
            void flush();
          }}
        >
          {saveHold === 'sensitive' ? '수정한 내용 다시 저장' : '검사 복구 후 다시 저장'}
        </button>
      )}
      <p>{note}</p>
      <ErrorState error={error} />
      {status === 'awaiting_choice' && (
        <div className="error">
          이전 버전의 승인이 먼저 확정됐습니다. 기존 승인본의 발송은 유지됩니다.
          <div className="row">
            {(['continue', 'stop'] as const).map((choice) => (
              <button
                type="submit"
                key={choice}
                onClick={() =>
                  void action.run(async () => {
                    const s = await call('chooseAfterApproval', {
                      path: { edit_id: session.id },
                      body: {
                        choice,
                        expected_draft_version:
                          q.data?.draft_version ?? state.current.draft_version,
                      },
                    });
                    update(s);
                    blocked.current = s.status !== 'editing';
                    setConflict(false);
                    if (choice === 'stop') onFinish();
                  })
                }
              >
                {choice === 'continue' ? '다음 버전 계속 작성' : '작성 중단'}
              </button>
            ))}
          </div>
        </div>
      )}
      {status === 'waiting_slot' && <p>활성 업무 슬롯을 기다리는 중입니다.</p>}
      {conflict && status === 'editing' && (
        <div className="error">
          서버 임시본과 충돌했습니다. 현재 입력은 유지됩니다.
          <button
            type="submit"
            className="secondary"
            onClick={() =>
              void action.run(async () => {
                const s = await call('getEdit', { path: { edit_id: session.id } });
                if (!confirm('현재 로컬 입력을 버리고 서버 임시본을 열까요?')) return;
                if (s.draft) {
                  setDraft(s.draft);
                  saved.current = JSON.stringify(s.draft);
                }
                update(s);
                blocked.current = false;
                setConflict(false);
                setError(null);
              })
            }
          >
            서버 임시본 불러오기
          </button>
        </div>
      )}
      <fieldset disabled={disabled || action.busy}>
        <label>
          실제 제목
          <input
            value={draft.title}
            onChange={(e) => setDraft((old) => ({ ...old, title: e.target.value }))}
          />
        </label>
        {flow && bound && (
          <BoundDocumentView
            document={bound}
            title={draft.title}
            provenance={'body_format' in revisionBody ? revisionBody.data.provenance : undefined}
            edit={{
              body: flow,
              onChange: (body) => setDraft((old) => ({ ...old, body })),
              spec: template.data?.editor_definition?.document_spec,
            }}
          />
        )}
        {flow && !bound && <p role="alert">편집할 문서 모델을 서버에서 받지 못했습니다.</p>}
        {legacySections.map((s, i) => (
          <div className="item" key={s.id}>
            <label>
              {s.title}
              <textarea
                value={s.text}
                onChange={(e) =>
                  setDraft((old) => ({
                    ...old,
                    body: {
                      ...old.body,
                      sections: ('sections' in old.body ? old.body.sections : []).map(
                        (section, j) => (j === i ? { ...section, text: e.target.value } : section),
                      ),
                    },
                  }))
                }
              />
            </label>
            {tableSchema && (
              <Field
                schema={tableSchema}
                name="보고서 표"
                value={s.tables || []}
                onChange={(value) =>
                  setDraft((old) => ({
                    ...old,
                    body: {
                      ...old.body,
                      sections: ('sections' in old.body ? old.body.sections : []).map(
                        (section, j) =>
                          j === i
                            ? { ...section, tables: value as ReportSection['tables'] }
                            : section,
                      ),
                    },
                  }))
                }
              />
            )}
            <EvidenceRefs refs={s.source_refs} />
          </div>
        ))}
        {!flow && (
          <Field
            schema={{
              type: 'array',
              items: { $ref: '#/components/schemas/Followup' },
              description: '후속 업무·담당자·기한·증빙 조건',
            }}
            name="followups"
            value={draft.body.followups}
            onChange={(value) =>
              setDraft((old) =>
                'sections' in old.body ? { ...old, body: { ...old.body, followups: value } } : old,
              )
            }
          />
        )}
        {flow && canSelectCompanyPcOutput(revision, userId) && (
          <CompanyPcOutputPicker
            selected={draft.delivery_config.output_source_ids}
            onToggle={(sourceId, checked) => {
              setDraft((old) => ({
                ...old,
                delivery_config: selectCompanyPcOutput(old.delivery_config, sourceId, checked),
              }));
            }}
            onRemoveUnavailable={(sourceIds) => {
              setDraft((old) => ({
                ...old,
                delivery_config: {
                  ...old.delivery_config,
                  output_source_ids: old.delivery_config.output_source_ids.filter(
                    (id) => !sourceIds.includes(id),
                  ),
                },
              }));
            }}
          />
        )}
        {revision.completion_policy !== 'private_finalize' && (
          <DeliveryEditor
            value={draft.delivery_config}
            sections={disclosureItems}
            onChange={(delivery_config) => setDraft((old) => ({ ...old, delivery_config }))}
          />
        )}
        <div className="row">
          <button
            type="button"
            className="secondary"
            onClick={() =>
              void action.run(async () => {
                if (!(await flush())) throw new ApiError('임시 저장 또는 충돌 해결이 필요합니다.');
                const version = state.current.draft_version;
                const job = await call('requestRecheck', {
                  path: { report_id: revision.report_id },
                  body: {
                    revision_id: state.current.base_revision_id,
                    edit_session_id: session.id,
                    expected_draft_version: version,
                    section_ids: editedItems.map((s) => s.id),
                  },
                });
                setCheck({ id: job.job_id, version });
              }, '저장된 임시본 재검수 요청을 접수했습니다.')
            }
          >
            임시본 재검수
          </button>
          <button
            type="submit"
            onClick={() =>
              void action.run(async () => {
                if (!(await flush())) throw new ApiError('임시 저장 또는 충돌 해결이 필요합니다.');
                await call('commitEdit', {
                  path: { edit_id: session.id },
                  body: {
                    expected_revision_id: state.current.base_revision_id,
                    expected_draft_version: state.current.draft_version,
                  },
                });
                onFinish();
              })
            }
          >
            정식 버전 확정
          </button>
          <button
            type="submit"
            className="secondary"
            onClick={() =>
              void action.run(async () => {
                if (!confirm('미확정 변경을 취소할까요?')) return;
                await call('cancelEdit', {
                  path: { edit_id: session.id },
                  body: {
                    expected_revision_id: state.current.base_revision_id,
                    expected_draft_version: state.current.draft_version,
                  },
                });
                onFinish();
              })
            }
          >
            편집 취소
          </button>
        </div>
      </fieldset>
      {check &&
        check.version === state.current.draft_version &&
        JSON.stringify(draft) === saved.current &&
        status === 'editing' && (
          <QueryState query={checkJob}>
            {checkJob.data && (
              <>
                <p>
                  임시본 v{check.version} 재검수: <Status value={checkJob.data.status} />{' '}
                  {checkJob.data.error_code}
                </p>
                {checkJob.data.error && (
                  <>
                    <p>
                      {getSafeErrorMessage(checkJob.data.error.code, checkJob.data.error.message)}
                    </p>
                    <AiErrorGuidance code={checkJob.data.error.code} />
                  </>
                )}
                {checkJob.data.status === 'succeeded' && (
                  <Checks
                    id={state.current.base_revision_id}
                    draft={{ edit_session_id: session.id, draft_version: check.version }}
                  />
                )}
              </>
            )}
          </QueryState>
        )}
      <Result error={action.error} notice={action.notice} />
    </div>
  );
}
function ReviewPreparation({
  report,
  revision,
  companyOwned,
}: {
  report: Report;
  revision: Revision;
  companyOwned: boolean;
}) {
  const outputs = useApi('listOutputs', { path: { revision_id: revision.id } });
  const reportQuery = useApi('getReport', { path: { report_id: report.id } });
  const action = useAction();
  const [reviewer, setReviewer] = useState(report.reviewer_assignment?.reviewer_id || '');
  const currentReport = reportQuery.data || report;
  const assignment = currentReport.reviewer_assignment;
  const assignedReviewerId = assignment?.reviewer_id || '';
  const reviewRequestPending = Boolean(assignment?.pending_review_id);

  useEffect(() => {
    setReviewer(assignedReviewerId);
  }, [assignedReviewerId]);

  return (
    <section className="subtle">
      <ReviewerPicker selectedId={reviewer} onSelect={setReviewer} />
      <button
        type="submit"
        disabled={!reviewer || reviewer === assignedReviewerId || action.busy}
        onClick={() =>
          void action.run(async () => {
            const result = await call('setReviewer', {
              path: { report_id: report.id },
              body: { reviewer_id: reviewer, expected_revision_id: revision.id },
            });
            const refreshed = await reportQuery.refetch({ throwOnError: true });
            setReviewer(refreshed.data?.reviewer_assignment?.reviewer_id || '');
            return result;
          })
        }
      >
        독립 검토자 지정
      </button>
      <div className="row">
        <button
          type="submit"
          className="secondary"
          disabled={action.busy}
          onClick={() =>
            void action.run(
              () =>
                call('requestRecheck', {
                  path: { report_id: report.id },
                  body: {
                    revision_id: revision.id,
                    section_ids: revisionItems(revision).map((s) => s.id),
                  },
                }),
              'AI 재검수 작업 접수. 본문은 변경하지 않습니다.',
            )
          }
        >
          AI 재검수
        </button>
        <button
          type="submit"
          disabled={action.busy}
          onClick={() =>
            void action.run(
              () =>
                call('prepareOutputs', {
                  path: { revision_id: revision.id },
                  body: {
                    expected_revision_id: revision.id,
                    ...(revision.document ? { purpose: 'review' } : {}),
                  },
                }),
              'PDF 준비 작업을 접수했습니다. 준비된 파일을 확인하세요.',
            )
          }
        >
          {companyOwned ? '내부 검토용 PDF 준비' : '전달용 PDF 준비'}
        </button>
      </div>
      <QueryState query={outputs}>
        {outputs.data?.items.map((o) => (
          <div className="item" key={o.id}>
            공개 범위 {o.audience_key} · 작성자 {o.author_name}
            <p className="muted">구성 해시 {o.config_digest}</p>
            <FileButton file={o.file} />
          </div>
        ))}
      </QueryState>
      {reviewRequestPending && (
        <p role="status">검토 요청이 이미 접수되었습니다. 검토자 응답을 기다려 주세요.</p>
      )}
      <button
        type="submit"
        disabled={
          action.busy ||
          reviewRequestPending ||
          !outputs.data?.items.length ||
          !outputs.data.items.every((o) => o.file) ||
          !assignedReviewerId ||
          reviewer !== assignedReviewerId
        }
        onClick={() =>
          void action.run(async () => {
            const result = await call('requestReview', {
              path: { report_id: report.id },
              body: {
                expected_revision_id: revision.id,
                output_ids: outputs.data?.items.map((o) => o.id) || [],
              },
            });
            await reportQuery.refetch({ throwOnError: true });
            return result;
          }, '검토 요청을 서버에 등록했습니다.')
        }
      >
        {reviewRequestPending ? '검토 요청 접수됨' : '독립 검토 요청'}
      </button>
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
