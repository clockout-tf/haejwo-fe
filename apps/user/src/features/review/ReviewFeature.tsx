'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { FlowPracticeGuide, useFlowPracticeNavigation } from '@/features/auth';
import { EvidenceRefs, RevisionView, revisionItems } from '@/features/report';
import { ApiError, call } from '@/shared/api/client';
import type { ReviewDetail as ReviewDetailDto, VersionDiff } from '@/shared/api/generated/types';
import { useAction, useApi } from '@/shared/api/hooks';
import { Empty, FileButton, Panel, QueryState, Result, Status, VersionChanges } from '@/shared/ui';
import { keyed } from '@/shared/ui/keys';
import { ReviewFindings } from './ReviewFindings';
import { SensitiveWarningAcknowledgementPanel } from './SensitiveWarningAcknowledgementPanel';

const CLASSIFICATION_DENIED_REASON =
  '보고서의 기밀 분류 또는 확인 상태에 따라 서버가 승인을 차단했습니다. 최신 승인 권한을 확인한 뒤 다시 진행합니다.';

export function ReviewDetail({ id, onDone }: { id: string; onDone: () => void }) {
  const practice = useFlowPracticeNavigation();
  const queryClient = useQueryClient();
  const q = useApi('getReview', { path: { review_id: id } });
  const action = useAction();
  const runDecision = (callback: () => Promise<void>) =>
    action.run(callback, undefined, { invalidateOnFailure: false });
  const [reason, setReason] = useState('');
  const [sections, setSections] = useState<string[]>([]);
  const [diff, setDiff] = useState<{ identity: string; value: VersionDiff }>();
  const [rejecting, setRejecting] = useState(false);
  const [rejectionIdentity, setRejectionIdentity] = useState('');
  const [conflict, setConflict] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [approvalSavedForWarningAck, setApprovalSavedForWarningAck] = useState(false);
  const [decisionSaved, setDecisionSaved] = useState(false);
  const [classificationDeniedReason, setClassificationDeniedReason] = useState('');
  const [reviewAccessDenied, setReviewAccessDenied] = useState(false);
  const decisionKeys = useRef(new Map<string, string>());
  const d = q.data;
  const decisionIdentity = d ? `${d.review.id}:${d.revision.id}:${d.review.config_digest}` : '';
  function decisionKey(payload: unknown): string {
    const identity = JSON.stringify(payload);
    const existing = decisionKeys.current.get(identity);
    if (existing) return existing;
    const key = crypto.randomUUID();
    decisionKeys.current.set(identity, key);
    return key;
  }
  function needsDecisionRefresh(error: unknown): boolean {
    return (
      !(error instanceof ApiError) || !error.status || error.status === 409 || error.status >= 500
    );
  }
  const items = d ? revisionItems(d.revision) : [];
  const disclosure = d?.revision.document?.groups ?? items;
  const outputCount = d?.revision.delivery_config.output_source_ids.length ?? 0;
  const hasRecipients = !!d?.revision.delivery_config.recipients.length;
  const hasDelivery = hasRecipients || outputCount > 0;
  const companyPcOnly =
    !!d?.revision.document &&
    d.revision.actor_scope?.owner.kind === 'company' &&
    outputCount > 0 &&
    !hasRecipients;
  const approvalLabel = companyPcOnly
    ? '승인 및 PC 저장'
    : hasDelivery
      ? '승인 및 전달'
      : '내부 승인';
  const refreshReviewForWarningAck = async () => {
    try {
      const latest = await call('getReview', { path: { review_id: id } });
      setReviewAccessDenied(false);
      queryClient.setQueryData(['getReview', { review_id: id }, {}], latest);
    } catch (error) {
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
        setReviewAccessDenied(true);
        queryClient.setQueryData<ReviewDetailDto | null>(
          ['getReview', { review_id: id }, {}],
          null,
        );
      }
      throw error;
    }
  };
  function refreshEligibility() {
    setRefreshError(false);
    void q.refetch({ throwOnError: true }).then(
      ({ data }) => {
        if (data?.can_approve) setClassificationDeniedReason('');
        else
          setClassificationDeniedReason(
            '최신 서버 조회에서도 현재 승인 권한이 확인되지 않았습니다. 승인 권한을 다시 확인한 뒤 진행합니다.',
          );
      },
      () => setRefreshError(true),
    );
  }
  return (
    <section className="review-detail" aria-label="검토 상세">
      {conflict && (
        <div className="error" role="status">
          검토 결과 또는 상태를 확인해야 합니다. 최신 검토 상세를 조회한 뒤 다시 판단합니다.
          <button
            type="button"
            className="secondary"
            disabled={q.isFetching}
            onClick={() => {
              setRefreshError(false);
              void q.refetch({ throwOnError: true }).then(
                () => {
                  setRejecting(false);
                  setSections([]);
                  setReason('');
                  setConflict(false);
                },
                () => setRefreshError(true),
              );
            }}
          >
            {q.isFetching ? '최신 상태 확인 중' : '최신 검토 상태 다시 조회'}
          </button>
          {refreshError && (
            <p role="alert">최신 검토 상태를 확인하지 못했습니다. 다시 조회하시기 바랍니다.</p>
          )}
        </div>
      )}
      {!d && (
        <button type="submit" className="text-button" onClick={onDone}>
          ← 검토 목록으로
        </button>
      )}
      <QueryState query={q}>
        {reviewAccessDenied ? (
          <p role="alert">이 검토 항목을 조회할 권한이 없거나 더 이상 존재하지 않습니다.</p>
        ) : (
          d && (
            <>
              <div className="review-heading" id="flow-practice-review-heading">
                <div>
                  <p className="eyebrow">검토 상세</p>
                  <h1>{d.revision.title}</h1>
                </div>
                <div className="row">
                  <Status value={d.review.status} />
                  <strong>{d.revision.display_label || `v${d.revision.version_no}`}</strong>
                </div>
              </div>
              <FlowPracticeGuide
                enabled={practice?.role === 'reviewer'}
                tourId={`review-detail-${id}`}
                label="검토 실습 안내 다시 보기"
                steps={[
                  {
                    element: '#flow-practice-review-heading',
                    popover: {
                      title: '요청된 보고서를 확인합니다',
                      description:
                        '보고서 제목과 버전을 확인한 뒤 본문을 읽습니다. 수정 중 상태면 확정할 수 없습니다.',
                      side: 'bottom',
                    },
                  },
                  {
                    element: '#flow-practice-review-content',
                    popover: {
                      title: '본문과 근거를 대조합니다',
                      description:
                        '원문 근거, 변경 사항, 검토 의견, 수신 범위와 고정 PDF를 확인합니다.',
                      side: 'left',
                    },
                  },
                  {
                    element: '#flow-practice-review-approve',
                    advanceOn: 'click',
                    popover: {
                      title: '검토 결과를 결정합니다',
                      description:
                        '전체 실습을 이어가려면 승인 버튼을 누르고 확인창에서 승인합니다. Flow 실습 계정은 승인 뒤 수신 화면으로 자동 이동합니다. 반려하면 보고서는 전달되지 않습니다.',
                      side: 'top',
                    },
                  },
                ]}
              />
              <div className={d.review.editing ? 'error' : 'review-banner'}>
                {d.review.editing
                  ? '작성자가 수정 중입니다. 미확정 변경은 승인할 수 없습니다.'
                  : hasDelivery
                    ? '최신 정식 버전과 전달 범위를 확인합니다.'
                    : '최신 정식 버전과 고정 PDF를 확인합니다.'}
              </div>
              <div className="review-grid" id="flow-practice-review-content">
                <Panel title="보고서 초안">
                  <RevisionView revision={d.revision} showHeading={false} />
                </Panel>
                <Panel title="확인할 항목">
                  <details className="review-check" open>
                    <summary>원문 및 전사 근거</summary>
                    <p className="muted">보고서 각 항목의 원문 근거를 읽기 전용으로 확인합니다.</p>
                    {items.map((section) => (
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
                            setDiff({
                              identity: decisionIdentity,
                              value: await call('diffReport', {
                                path: { report_id: d.review.report_id },
                                query: {
                                  left_id: d.revision.parent_revision_id || '',
                                  right_id: d.revision.id,
                                },
                              }),
                            }),
                          )
                        }
                      >
                        이전 버전 비교 →
                      </button>
                    ) : (
                      <Empty text="비교할 이전 정식 버전이 없습니다." />
                    )}
                    {diff?.identity === decisionIdentity && <VersionChanges diff={diff.value} />}
                  </details>
                  <ReviewFindings findings={d.findings} />
                  <SensitiveWarningAcknowledgementPanel
                    reviewId={id}
                    acknowledgement={d.sensitive_warning_acknowledgement}
                    refreshReview={refreshReviewForWarningAck}
                  />
                  {decisionSaved && !approvalSavedForWarningAck && (
                    <p className="notice" role="status">
                      승인이 저장되었습니다.
                    </p>
                  )}
                  {approvalSavedForWarningAck && (
                    <p className="notice" role="status">
                      승인은 저장되었습니다. 현재 버전의 보호 경고 확인은 별도 절차입니다. 확인은
                      승인·전송·재시도를 대신하거나 자동 실행하지 않습니다.
                    </p>
                  )}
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
                            .map((id) => disclosure.find((s) => s.id === id)?.title || id)
                            .join(', ') || '선택 없음'}
                        </p>
                        <p>첨부 {r.attachment_ref_ids.length}개</p>
                      </div>
                    ))}
                    {companyPcOnly && <p>승인본 PC 저장 위치 {outputCount}개</p>}
                    <h3>{hasRecipients ? '고정된 대상별 전달 PDF' : '고정된 내부 검토용 PDF'}</h3>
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
                    {!d.permitted_attachments.length && (
                      <Empty text="허용된 추가 첨부가 없습니다." />
                    )}
                  </details>
                  <p className="muted">수정이 필요한 내용은 작성자에게 요청합니다.</p>
                  {d.blocking_codes.length > 0 && (
                    <p className="error">승인 제한: {d.blocking_codes.join(', ')}</p>
                  )}
                  {classificationDeniedReason && (
                    <div className="error" role="alert">
                      <p>{classificationDeniedReason}</p>
                      <button
                        type="button"
                        className="secondary"
                        disabled={q.isFetching}
                        onClick={refreshEligibility}
                      >
                        {q.isFetching ? '최신 승인 권한 확인 중' : '최신 승인 권한 다시 확인'}
                      </button>
                      {refreshError && (
                        <p role="alert">
                          최신 승인 권한을 확인하지 못했습니다. 다시 조회하시기 바랍니다.
                        </p>
                      )}
                    </div>
                  )}
                </Panel>
              </div>
              {rejecting && rejectionIdentity === decisionIdentity && (
                <Panel title="반려 내용 작성">
                  <p>수정이 필요한 항목과 사유를 선택합니다.</p>
                  {items.map((s) => (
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
                      disabled={
                        conflict ||
                        decisionSaved ||
                        !d.can_reject ||
                        !sections.length ||
                        !reason.trim() ||
                        action.busy
                      }
                      onClick={() =>
                        void runDecision(async () => {
                          try {
                            await call('rejectReport', {
                              path: { review_id: id },
                              body: {
                                expected_revision_id: d.revision.id,
                                section_ids: sections,
                                reason: reason.trim(),
                              },
                              key: decisionKey([
                                'reject',
                                decisionIdentity,
                                sections,
                                reason.trim(),
                              ]),
                            });
                            onDone();
                          } catch (error) {
                            if (needsDecisionRefresh(error)) setConflict(true);
                            throw error;
                          }
                        })
                      }
                    >
                      반려 확정
                    </button>
                  </div>
                </Panel>
              )}
              <div className="review-actions" id="flow-practice-review-actions">
                <button type="submit" className="text-button" onClick={onDone}>
                  ← 검토 목록으로
                </button>
                <div className="row">
                  <button
                    type="submit"
                    className="secondary"
                    disabled={conflict || decisionSaved || !d.can_reject || action.busy}
                    onClick={() => {
                      if (rejecting && rejectionIdentity === decisionIdentity) {
                        setRejecting(false);
                      } else {
                        setSections([]);
                        setReason('');
                        setRejectionIdentity(decisionIdentity);
                        setRejecting(true);
                      }
                    }}
                  >
                    반려
                  </button>
                  <button
                    id="flow-practice-review-approve"
                    type="submit"
                    className="dark-button"
                    disabled={
                      conflict ||
                      decisionSaved ||
                      approvalSavedForWarningAck ||
                      Boolean(classificationDeniedReason) ||
                      !d.can_approve ||
                      action.busy
                    }
                    onClick={() => {
                      if (
                        confirm(
                          companyPcOnly
                            ? '정식 버전과 고정 PDF를 승인하고 선택한 PC 폴더에 저장하시겠습니까?'
                            : hasDelivery
                              ? '검토한 정식 버전과 고정 PDF·전달 범위를 승인하시겠습니까?'
                              : '정식 버전과 고정 PDF를 내부 승인하시겠습니까?',
                        )
                      )
                        void runDecision(async () => {
                          try {
                            await call('approveReport', {
                              path: { review_id: id },
                              body: {
                                expected_revision_id: d.revision.id,
                                expected_config_digest: d.review.config_digest,
                              },
                              key: decisionKey(['approve', decisionIdentity]),
                            });
                          } catch (error) {
                            if (needsDecisionRefresh(error)) setConflict(true);
                            if (
                              error instanceof ApiError &&
                              error.info?.code === 'CLASSIFICATION_DENIED'
                            ) {
                              setClassificationDeniedReason(CLASSIFICATION_DENIED_REASON);
                            }
                            throw error;
                          }
                          setDecisionSaved(true);
                          if (
                            d.sensitive_warning_acknowledgement.status === 'required' &&
                            d.sensitive_warning_acknowledgement.can_acknowledge
                          ) {
                            setApprovalSavedForWarningAck(true);
                            void q
                              .refetch({ throwOnError: true })
                              .catch(() => setRefreshError(true));
                          } else if (practice?.role === 'reviewer') {
                            await practice.switchRole('recipient');
                          } else {
                            onDone();
                          }
                        });
                    }}
                  >
                    {approvalLabel}
                  </button>
                </div>
              </div>
            </>
          )
        )}
      </QueryState>
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
