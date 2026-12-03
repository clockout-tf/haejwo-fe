'use client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useSession } from '@/features/auth';
import { TranscriptView } from '@/features/document';
import { ApiError, call } from '@/shared/api/client';
import type {
  EditDraft,
  EditSession,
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
  return (
    <article className="report-sheet">
      {showHeading && <h2>{revision.title}</h2>}
      <p className="muted">
        {revision.display_label || `v${revision.version_no}`} · 보존 기한{' '}
        <DateTime value={revision.expires_at} timezone={timezone} />
      </p>
      {revision.body.sections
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
      {revision.body.followups.length > 0 && <h3>후속 업무 및 확정값</h3>}
      {revision.body.followups.map((f) => (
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
export function ReportPanel({
  reportId,
  onClose,
  extras,
}: {
  reportId: string;
  onClose: () => void;
  extras?: (report: Report) => ReactNode;
}) {
  const q = useApi('getReport', { path: { report_id: reportId } });
  const revisions = usePagedApi('listReportRevisions', {
    path: { report_id: reportId },
    query: { limit: 100 },
  });
  const action = useAction();
  const [editing, setEditing] = useState<EditSession>();
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [diff, setDiff] = useState<VersionDiff>();
  const [past, setPast] = useState<Revision>();
  const r = q.data;
  const rev = r?.current_revision;
  return (
    <Panel title="보고서">
      <button type="submit" className="secondary" onClick={onClose}>
        닫기
      </button>
      <QueryState query={q}>
        {r && (
          <>
            {rev ? (
              <>
                <RevisionView revision={rev} />
                <Checks id={rev.id} />
                {!editing && (
                  <button
                    type="submit"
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
                        const s = await call('startEdit', {
                          path: { report_id: r.id },
                          body: {
                            expected_revision_id: rev.id,
                            observed_review_id: r.reviewer_assignment?.pending_review_id || null,
                            observed_approval_id: observedApproval,
                          },
                        });
                        setEditing(s);
                      })
                    }
                  >
                    직접 수정 시작
                  </button>
                )}
                {editing && (
                  <ReportEditor
                    key={editing.id}
                    session={editing}
                    revision={rev}
                    onFinish={() => setEditing(undefined)}
                  />
                )}
                <ReviewPreparation key={rev.id} report={r} revision={rev} />
              </>
            ) : (
              <p className="error">
                최신 정식 버전이 없습니다. 아래 유효한 과거 버전을 명시 복원하세요. 이전 버전을 자동
                승격하지 않습니다.
              </p>
            )}
            <h3>버전 이력</h3>
            <QueryState query={revisions}>
              {revisions.data?.items.map((v) => (
                <div className="item" key={v.id}>
                  <div className="row">
                    <button type="submit" className="secondary" onClick={() => setPast(v)}>
                      {v.display_label || `v${v.version_no}`} · {v.title}
                    </button>
                    <button
                      type="submit"
                      className="secondary"
                      disabled={action.busy}
                      onClick={() => {
                        if (
                          confirm(
                            '선택 내용을 새 정식 버전으로 복원합니다. 기존 승인 기록은 유지됩니다.',
                          )
                        )
                          void action.run(() =>
                            call('restoreReport', {
                              path: { report_id: r.id },
                              body: {
                                source_version_id: v.id,
                                expected_latest_id: r.latest_revision_id,
                              },
                            }),
                          );
                      }}
                    >
                      명시 복원
                    </button>
                  </div>
                </div>
              ))}
              <PageMore query={revisions} />
              <div className="field-row">
                <label>
                  이전
                  <select value={left} onChange={(e) => setLeft(e.target.value)}>
                    <option value="">선택</option>
                    {revisions.data?.items.map((v) => (
                      <option key={v.id} value={v.id}>
                        v{v.version_no}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  이후
                  <select value={right} onChange={(e) => setRight(e.target.value)}>
                    <option value="">선택</option>
                    {revisions.data?.items.map((v) => (
                      <option key={v.id} value={v.id}>
                        v{v.version_no}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                type="submit"
                disabled={!left || !right || left === right || action.busy}
                onClick={() =>
                  void action.run(async () =>
                    setDiff(
                      await call('diffReport', {
                        path: { report_id: r.id },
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
              <div className="subtle">
                <button type="submit" className="secondary" onClick={() => setPast(undefined)}>
                  과거 버전 닫기
                </button>
                <RevisionView revision={past} />
              </div>
            )}
            {extras?.(r)}
          </>
        )}
      </QueryState>
      <Result error={action.error} notice={action.notice} />
    </Panel>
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
                {f.kind} · {f.message}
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
type EditableDraft = Omit<EditDraft, 'body' | 'delivery_config'> & {
  body: Omit<EditDraft['body'], 'followups'> & { followups: unknown };
  delivery_config: unknown;
};

export function ReportEditor({
  session,
  revision,
  onFinish,
}: {
  session: EditSession;
  revision: Revision;
  onFinish: () => void;
}) {
  const qc = useQueryClient();
  const q = useApi('getEdit', { path: { edit_id: session.id } });
  const action = useAction();
  const [draft, setDraft] = useState<EditableDraft>(
    session.draft || {
      title: revision.title,
      body: revision.body,
      delivery_config: revision.delivery_config,
    },
  );
  const state = useRef(session);
  const current = useRef(draft);
  const saved = useRef(JSON.stringify(draft));
  const busy = useRef(false);
  const blocked = useRef(false);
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
  async function flush() {
    if (busy.current || blocked.current || state.current.status !== 'editing') return false;
    const snapshot = current.current;
    const serialized = JSON.stringify(snapshot);
    if (serialized === saved.current) return true;
    const errs = validate({ $ref: '#/components/schemas/EditDraft' }, snapshot);
    if (errs.length) {
      setNote('임시 저장 전 필드 형식을 확인하세요.');
      return false;
    }
    busy.current = true;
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
      setNote('임시 저장 확인 · ' + new Date().toLocaleTimeString('ko-KR'));
      return true;
    } catch (e) {
      setError(e);
      blocked.current = true;
      setConflict(true);
      void q.refetch();
      return false;
    } finally {
      busy.current = false;
    }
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
    if (busy.current || blocked.current || state.current.status !== 'editing') return;
    busy.current = true;
    void call('heartbeatEdit', {
      path: { edit_id: session.id },
      body: {
        expected_revision_id: state.current.base_revision_id,
        expected_draft_version: state.current.draft_version,
      },
    })
      .then(update)
      .catch((e) => {
        setError(e);
        blocked.current = true;
        setConflict(true);
        void q.refetch();
      })
      .finally(() => {
        busy.current = false;
      });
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
  return (
    <div className="subtle">
      <h3>보고서 직접 편집</h3>
      <Status value={status} />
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
        {draft.body.sections.map((s, i) => (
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
                      sections: old.body.sections.map((section, j) =>
                        j === i ? { ...section, text: e.target.value } : section,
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
                      sections: old.body.sections.map((section, j) =>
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
        <Field
          schema={{
            type: 'array',
            items: { $ref: '#/components/schemas/Followup' },
            description: '후속 업무·담당자·기한·증빙 조건',
          }}
          name="followups"
          value={draft.body.followups}
          onChange={(value) =>
            setDraft((old) => ({ ...old, body: { ...old.body, followups: value } }))
          }
        />
        <Field
          schema={{ $ref: '#/components/schemas/DeliveryConfig' }}
          name="delivery_config"
          value={draft.delivery_config}
          onChange={(value) => setDraft((old) => ({ ...old, delivery_config: value }))}
        />
        <p className="muted">
          참조자 공개 항목 ID는 직접 지정합니다. 기본 미선택입니다. 전달용 구성 변경은 새 정식
          버전과 재승인 대상입니다.
        </p>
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
                    section_ids: current.current.body.sections.map((s) => s.id),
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
function ReviewPreparation({ report, revision }: { report: Report; revision: Revision }) {
  const outputs = useApi('listOutputs', { path: { revision_id: revision.id } });
  const action = useAction();
  const [reviewer, setReviewer] = useState(report.reviewer_assignment?.reviewer_id || '');
  return (
    <section className="subtle">
      <h3>검토 및 고정 PDF 준비</h3>
      <ReviewerPicker selectedId={reviewer} onSelect={setReviewer} />
      <button
        type="submit"
        disabled={!reviewer || action.busy}
        onClick={() =>
          void action.run(() =>
            call('setReviewer', {
              path: { report_id: report.id },
              body: { reviewer_id: reviewer, expected_revision_id: revision.id },
            }),
          )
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
                    section_ids: revision.body.sections.map((s) => s.id),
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
                  body: { expected_revision_id: revision.id },
                }),
              'PDF 준비 작업 접수. 준비된 파일을 확인하세요.',
            )
          }
        >
          전달용 PDF 준비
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
      <button
        type="submit"
        disabled={
          action.busy ||
          !outputs.data?.items.length ||
          !outputs.data.items.every((o) => o.file) ||
          !report.reviewer_assignment?.reviewer_id
        }
        onClick={() =>
          void action.run(
            () =>
              call('requestReview', {
                path: { report_id: report.id },
                body: {
                  expected_revision_id: revision.id,
                  output_ids: outputs.data?.items.map((o) => o.id) || [],
                },
              }),
            '검토 요청을 서버에 등록했습니다.',
          )
        }
      >
        독립 검토 요청
      </button>
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
