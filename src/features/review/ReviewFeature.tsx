'use client';
import { useState } from 'react';
import { EvidenceRefs, RevisionView } from '@/features/report';
import { call } from '@/shared/api/client';
import type { VersionDiff } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { Empty, FileButton, Panel, QueryState, Result, Status, VersionChanges } from '@/shared/ui';
import { keyed } from '@/shared/ui/keys';
import { safetyWarningLabel } from './findingPresentation';

export function ReviewDetail({ id, onDone }: { id: string; onDone: () => void }) {
  const q = useApi('getReview', { path: { review_id: id } });
  const action = useAction();
  const [reason, setReason] = useState('');
  const [sections, setSections] = useState<string[]>([]);
  const [diff, setDiff] = useState<VersionDiff>();
  const [rejecting, setRejecting] = useState(false);
  const d = q.data;
  return (
    <section className="review-detail" aria-label="검토 상세">
      {!d && (
        <button type="submit" className="text-button" onClick={onDone}>
          ← 검토 목록으로
        </button>
      )}
      <QueryState query={q}>
        {d && (
          <>
            <div className="review-heading">
              <div>
                <p className="eyebrow">검토 상세</p>
                <h1>{d.revision.title}</h1>
              </div>
              <div className="row">
                <Status value={d.review.status} />
                <strong>{d.revision.display_label || `v${d.revision.version_no}`}</strong>
              </div>
            </div>
            <div className={d.review.editing ? 'error' : 'review-banner'}>
              {d.review.editing
                ? '작성자가 수정 중입니다. 미확정 변경은 승인할 수 없습니다.'
                : '최신 정식 버전과 전달 범위를 확인하세요.'}
            </div>
            <div className="review-grid">
              <Panel title="보고서 초안">
                <RevisionView revision={d.revision} showHeading={false} />
              </Panel>
              <Panel title="확인할 항목">
                <details className="review-check" open>
                  <summary>원문 및 전사 근거</summary>
                  <p className="muted">보고서 각 항목의 원문 근거를 읽기 전용으로 확인합니다.</p>
                  {d.revision.body.sections.map((section) => (
                    <div key={section.id} className="review-evidence">
                      <strong>{section.title}</strong>
                      <EvidenceRefs refs={section.source_refs} />
                    </div>
                  ))}
                </details>
                <details className="review-check">
                  <summary>변경 사항</summary>
                  {d.revision.parent_revision_id ? (
                    <button
                      type="submit"
                      className="text-button"
                      onClick={() =>
                        void action.run(async () =>
                          setDiff(
                            await call('diffReport', {
                              path: { report_id: d.review.report_id },
                              query: {
                                left_id: d.revision.parent_revision_id || '',
                                right_id: d.revision.id,
                              },
                            }),
                          ),
                        )
                      }
                    >
                      이전 버전 비교 →
                    </button>
                  ) : (
                    <Empty text="비교할 이전 정식 버전이 없습니다." />
                  )}
                  {diff && <VersionChanges diff={diff} />}
                </details>
                <details className="review-check">
                  <summary>
                    AI 검수 후보 <small>{d.findings.length}개</small>
                  </summary>
                  {keyed(d.findings).map(({ value: f, key }) => {
                    const warningLabel = safetyWarningLabel(f.kind);
                    return (
                      <div key={key} className="item">
                        {warningLabel ? (
                          <div className="notice" role="note" aria-label={warningLabel}>
                            <strong>안전 경고 · {warningLabel}</strong>
                            <p>{f.message}</p>
                          </div>
                        ) : (
                          f.message
                        )}
                        <EvidenceRefs refs={f.source_refs} />
                      </div>
                    );
                  })}
                  {!d.findings.length && <Empty text="표시할 검수 후보가 없습니다." />}
                </details>
                <details className="review-check" open>
                  <summary>전달 조건</summary>
                  <h3>수신 및 참조 범위</h3>
                  {keyed(d.revision.delivery_config.recipients).map(({ value: r, key }) => (
                    <div key={key} className="item">
                      <strong>{r.email}</strong>
                      <small>
                        {r.address_kind === 'cc' ? '참조' : '수신'} ·{' '}
                        {r.recipient_role === 'reference' ? '참조자' : '수신자'}
                      </small>
                      <p>
                        공개 항목:{' '}
                        {r.visible_section_ids
                          .map(
                            (id) => d.revision.body.sections.find((s) => s.id === id)?.title || id,
                          )
                          .join(', ') || '선택 없음'}
                      </p>
                      <p>첨부 {r.attachment_ref_ids.length}개</p>
                    </div>
                  ))}
                  <h3>고정된 대상별 전달 PDF</h3>
                  {d.outputs.map((o) => (
                    <div key={o.id} className="item">
                      <p>{o.author_name} 작성</p>
                      <FileButton file={o.file} />
                      <details className="diagnostic-details">
                        <summary>출력 검증 정보</summary>
                        <p className="muted">
                          대상 {o.audience_key}
                          <br />
                          구성 해시 {o.config_digest}
                        </p>
                      </details>
                    </div>
                  ))}
                  <h3>허용된 첨부</h3>
                  {d.permitted_attachments.map((f) => (
                    <FileButton key={f.id} file={f} />
                  ))}
                  {!d.permitted_attachments.length && <Empty text="허용된 추가 첨부가 없습니다." />}
                </details>
                <p className="muted">수정이 필요한 내용은 작성자에게 요청하세요.</p>
                {d.blocking_codes.length > 0 && (
                  <p className="error">승인 제한: {d.blocking_codes.join(', ')}</p>
                )}
              </Panel>
            </div>
            {rejecting && (
              <Panel title="반려 내용 작성">
                <p>수정이 필요한 항목과 사유를 선택하세요.</p>
                {d.revision.body.sections.map((s) => (
                  <label key={s.id}>
                    <input
                      type="checkbox"
                      checked={sections.includes(s.id)}
                      onChange={(e) =>
                        setSections((old) =>
                          e.target.checked ? [...old, s.id] : old.filter((i) => i !== s.id),
                        )
                      }
                    />
                    {s.title}
                  </label>
                ))}
                <label>
                  반려 사유
                  <textarea value={reason} onChange={(e) => setReason(e.target.value)} />
                </label>
                <div className="row">
                  <button type="submit" className="secondary" onClick={() => setRejecting(false)}>
                    취소
                  </button>
                  <button
                    type="submit"
                    className="danger"
                    disabled={!d.can_reject || !sections.length || !reason.trim() || action.busy}
                    onClick={() =>
                      void action.run(async () => {
                        await call('rejectReport', {
                          path: { review_id: id },
                          body: {
                            expected_revision_id: d.revision.id,
                            section_ids: sections,
                            reason: reason.trim(),
                          },
                        });
                        onDone();
                      })
                    }
                  >
                    반려 확정
                  </button>
                </div>
              </Panel>
            )}
            <div className="review-actions">
              <button type="submit" className="text-button" onClick={onDone}>
                ← 검토 목록으로
              </button>
              <div className="row">
                <button
                  type="submit"
                  className="secondary"
                  disabled={!d.can_reject || action.busy}
                  onClick={() => setRejecting((v) => !v)}
                >
                  반려
                </button>
                <button
                  type="submit"
                  className="dark-button"
                  disabled={!d.can_approve || action.busy}
                  onClick={() => {
                    if (confirm('검토한 정식 버전과 고정 PDF·전달 범위를 승인하시겠습니까?'))
                      void action.run(async () => {
                        await call('approveReport', {
                          path: { review_id: id },
                          body: {
                            expected_revision_id: d.revision.id,
                            expected_config_digest: d.review.config_digest,
                          },
                        });
                        onDone();
                      });
                  }}
                >
                  승인 및 전달
                </button>
              </div>
            </div>
          </>
        )}
      </QueryState>
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
