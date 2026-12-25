'use client';
import type { DriveStep } from 'driver.js';
import { useEffect, useRef, useState } from 'react';
import { FlowPracticeGuide, useFlowPracticeNavigation, useSession } from '@/features/auth';
import { Modal } from '@/features/personalization';
import { call } from '@/shared/api/client';
import type { EvidenceCondition, EvidenceSubmit, EvidenceTask } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { DeskMascot } from '@/shared/ui/DeskMascot';
import { HistoryRange, useHistoryPages, useHistoryRange } from '@/shared/ui/HistoryRange';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { SchemaForm } from '@/shared/ui/SchemaForm';
import { useRevealDetail } from '@/shared/ui/useRevealDetail';
import {
  discardEvidenceDraft,
  lastEvidenceDraftTask,
  readEvidenceDraft,
  writeEvidenceDraft,
} from './drafts';

const ruleNames: Record<EvidenceCondition['rule_key'], string> = {
  manual: '독립 검토자 판정',
  gmail_send: '지정 대상에게 메일 발송',
  receipt_confirmation: '지정 수신자의 수신 확인',
  delivery: '결과 제출',
};

const evidenceStatusLabels: Record<EvidenceTask['status'], string> = {
  waiting: '제출 대기',
  validating: '자동 확인 중',
  in_review: '검토 대기',
  satisfied: '완료',
  unsatisfied: '보완 필요',
  unverified: '확인 불가',
  cancelled: '취소',
};

/** 목록 꼬리표 색: 제출할 일(노랑) · 확인 중(보라) · 완료(초록) · 그 밖(회색) */
const evidenceTone: Partial<Record<EvidenceTask['status'], string>> = {
  waiting: 'is-wait',
  unsatisfied: 'is-wait',
  validating: 'is-info',
  in_review: 'is-info',
  satisfied: 'is-done',
};

function EvidenceIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 15l2 2 4-4" />
    </svg>
  );
}

function EvidenceStatus({ value }: { value: EvidenceTask['status'] }) {
  return (
    <span className="status" data-state={value}>
      {evidenceStatusLabels[value]}
    </span>
  );
}

export function EvidenceTasks({
  initialId,
  inbox = false,
}: {
  initialId?: string;
  inbox?: boolean;
}) {
  const q = usePagedApi('listEvidence');
  const user = useSession();
  const userId = user?.id ?? '';
  const [id, setId] = useState(() => initialId || (inbox && lastEvidenceDraftTask(userId)) || '');
  const detail = useRevealDetail(id);
  const practice = useFlowPracticeNavigation();
  const receivedReports = usePagedApi('listReceivedReports', {}, practice?.role === 'recipient');
  const timezone = user?.timezone;
  const range = useHistoryRange(timezone);
  const searching = useHistoryPages(inbox && range.active, q);
  const visibleItems =
    q.data?.items.filter(
      (task) => !range.active || (task.deadline_at && range.includes(task.deadline_at)),
    ) ?? [];
  const hasTasks = Boolean(q.data?.items.length);
  const hasRecipientReports = Boolean(receivedReports.data?.items.length);
  const practiceTask = q.data?.items.find((task) => task.id === id) || q.data?.items[0];
  const isPracticeAssignee = practiceTask?.assignee_id === user?.id;
  const selected = q.data?.items.find((task) => task.id === id);
  // 오른쪽 칸에서 증빙을 쓰는 중에 다른 업무를 열면, 입력이 사라지기 전에 한 번 묻는다.
  const [pendingId, setPendingId] = useState<string | null>(null);
  function choose(next: string) {
    if (inbox && next !== id && readEvidenceDraft(userId, id)) {
      setPendingId(next);
      return;
    }
    setId(next);
  }
  const evidencePracticeSteps: DriveStep[] = hasTasks
    ? [
        {
          element: '#flow-practice-evidence-first',
          advanceOn: 'click',
          popover: {
            title: '배정된 후속 업무를 엽니다',
            description:
              '업무를 선택해 완료 조건과 마감을 확인합니다. 현재 가상 수신 계정이 담당자로 지정된 항목이어야 제출할 수 있습니다.',
            side: 'bottom',
          },
        },
        {
          element: '#flow-practice-evidence-detail',
          popover: {
            title: '제출 조건을 확인합니다',
            description:
              '확인 방식과 필수 정보가 있으면 먼저 확인합니다. 담당자는 결과를 입력해 제출하고, 판정자는 제출 내용을 확인합니다.',
            side: 'top',
          },
        },
        ...(isPracticeAssignee
          ? [
              {
                element: '#flow-practice-evidence-submit',
                popover: {
                  title: '완료 내용을 입력합니다',
                  description:
                    '완료한 내용과 표시된 필수 정보를 작성합니다. 제출 버튼은 입력이 끝난 다음 누릅니다.',
                  side: 'top' as const,
                },
              },
              {
                element: '#flow-practice-evidence-submit-button',
                advanceOn: 'click',
                popover: {
                  title: '증빙을 실제 제출합니다',
                  description:
                    '증빙 제출을 누르면 서버에 저장되고, 아래 제출 기록과 판정 상태가 갱신됩니다.',
                  side: 'top' as const,
                },
              },
            ]
          : [
              {
                element: '#flow-practice-evidence-not-assigned',
                popover: {
                  title: '현재 실습 계정은 담당자가 아닙니다',
                  description:
                    '이 업무는 다른 담당자에게 배정되어 있습니다. 작성 단계로 돌아가 담당자를 Flow 수신 계정으로 지정해야 여기서 제출할 수 있습니다.',
                  side: 'top' as const,
                },
              },
              {
                element: '#flow-practice-evidence-reassign',
                advanceOn: 'click',
                popover: {
                  title: '작성 단계에서 배정을 확인합니다',
                  description:
                    '후속 업무 담당자를 수정하고 보고서를 다시 검토·승인한 뒤 이 화면으로 돌아옵니다.',
                  side: 'top' as const,
                },
              },
            ]),
      ]
    : [
        {
          element: '#flow-practice-evidence-empty',
          popover: {
            title: '아직 제출할 후속 업무가 없습니다',
            description:
              '작성자가 후속 업무를 등록하고 이 수신 계정을 담당자로 지정한 뒤 보고서를 승인해야 실제 항목이 나타납니다.',
            side: 'bottom',
          },
        },
        {
          element: '#flow-practice-evidence-empty-continue',
          advanceOn: 'click',
          popover: {
            title: '작성 단계에서 후속 업무를 준비합니다',
            description:
              '실제 후속 업무를 저장하고 검토·승인까지 마치면 이 화면으로 돌아와 증빙을 제출할 수 있습니다.',
            side: 'top',
          },
        },
      ];
  const content = (
    <>
      <QueryState query={q}>
        {practice?.role === 'recipient' && q.data && (hasTasks || hasRecipientReports) && (
          <FlowPracticeGuide
            enabled
            tourId={hasTasks ? 'recipient-evidence' : 'recipient-evidence-empty'}
            label="후속 증빙 실습 안내 다시 보기"
            steps={evidencePracticeSteps}
          />
        )}
        <ul className="resource-list" aria-label="후속 업무 증빙 목록">
          {visibleItems.map((task, index) => (
            <li key={task.id}>
              <button
                id={index === 0 ? 'flow-practice-evidence-first' : undefined}
                type="button"
                className="resource-list-entry"
                aria-pressed={id === task.id}
                aria-expanded={id === task.id}
                aria-controls={id === task.id ? 'flow-practice-evidence-detail' : undefined}
                onClick={() => choose(id === task.id ? '' : task.id)}
              >
                {inbox && (
                  <span className="hz-li-ico" aria-hidden="true">
                    <EvidenceIcon />
                  </span>
                )}
                <span className="resource-list-copy">
                  <strong>{task.conditions.description || '증빙 제출 요청'}</strong>
                  {inbox ? (
                    <small className={`hz-tag ${evidenceTone[task.status] ?? ''}`}>
                      {evidenceStatusLabels[task.status]}
                    </small>
                  ) : (
                    <small>
                      <EvidenceStatus value={task.status} />
                    </small>
                  )}
                  <small className="submission-deadline">
                    {task.deadline_at ? (
                      <>
                        {inbox ? '제출 마감' : '마감'} ·{' '}
                        <DateTime value={task.deadline_at} timezone={timezone} />
                      </>
                    ) : (
                      '마감일 미지정'
                    )}
                  </small>
                </span>
                {!inbox && (
                  <span className="resource-list-action" aria-hidden="true">
                    {id === task.id ? '선택됨' : '열기'}
                  </span>
                )}
              </button>
              {!inbox && id === task.id && <EvidenceDetail key={id} id={id} inbox={false} />}
            </li>
          ))}
        </ul>
        {!searching &&
          !visibleItems.length &&
          (range.active ? (
            <p className="history-empty muted" role="status">
              이 기간에 제출 마감인 증빙이 없습니다.
            </p>
          ) : practice?.role === 'recipient' ? (
            <section className="flow-practice-review-empty" id="flow-practice-evidence-empty">
              <h3>후속 증빙 요청이 아직 없습니다</h3>
              <p>
                보고서에 후속 업무를 등록하고 검토·승인한 뒤, 이 계정이 담당자나 판정자로 지정되면
                목록에 나타납니다.
              </p>
              <button
                id="flow-practice-evidence-empty-continue"
                type="button"
                onClick={() => void practice.switchRole('flow')}
              >
                작성 단계에서 후속 업무 확인하기 →
              </button>
            </section>
          ) : (
            <Empty text="확인할 후속 업무 증빙이 없습니다." />
          ))}
        {searching ? <LoadingSkeleton variant="line" label="조회 중…" /> : <PageMore query={q} />}
      </QueryState>
      {!inbox && id && q.data && !selected && <EvidenceDetail key={id} id={id} inbox={false} />}
    </>
  );
  if (inbox)
    return (
      <div className="hz-library">
        <HistoryRange label="제출 마감" active={range.active} onApply={range.setRange} />
        <div className="hz-split">
          <div className="hz-list hz-library-list">{content}</div>
          <aside className="hz-aside" aria-label="선택한 증빙" ref={detail} tabIndex={-1}>
            {id ? (
              <EvidenceDetail key={id} id={id} inbox keepDraft />
            ) : (
              <section className="hz-pane hz-pane-empty">
                <DeskMascot name="cat-question" width={96} height={89} />
                <p>
                  왼쪽 목록에서 업무를 고르면 <b>제출 조건과 증빙 작성</b>이 여기에 열려요.
                </p>
              </section>
            )}
            <div className="hz-note">
              <DeskMascot name="cat-review" width={54} height={50} />
              <p>
                제출하면 <b>판정 결과</b>가 목록 꼬리표에 바로 보여요.
              </p>
            </div>
          </aside>
        </div>
        <Modal
          open={pendingId !== null}
          title="작성 중인 증빙이 있습니다"
          onClose={() => setPendingId(null)}
        >
          <p>다른 업무를 열면 입력한 내용이 사라집니다.</p>
          <div className="row">
            <button type="button" onClick={() => setPendingId(null)}>
              계속 작성
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                discardEvidenceDraft(userId, id);
                setId(pendingId ?? '');
                setPendingId(null);
              }}
            >
              입력 내용 버리기
            </button>
          </div>
        </Modal>
      </div>
    );
  return (
    <Panel title="후속 업무 증빙" sub="해야 할 일, 마감, 제출·판정 상태를 확인합니다.">
      {content}
    </Panel>
  );
}

export function EvidenceDialog({
  id,
  title,
  onClose,
}: {
  id: string;
  title: string;
  onClose: () => void;
}) {
  const hasDraft = useRef(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  function closeTask() {
    if (hasDraft.current) setConfirmDiscard(true);
    else onClose();
  }
  return (
    <>
      <Modal open={Boolean(id)} title={title} onClose={closeTask}>
        {id && (
          <EvidenceDetail
            key={id}
            id={id}
            inbox
            onDraftChange={(dirty) => {
              hasDraft.current = dirty;
            }}
          />
        )}
      </Modal>
      <Modal
        open={confirmDiscard}
        title="작성 중인 증빙이 있습니다"
        onClose={() => setConfirmDiscard(false)}
      >
        <p>창을 닫으면 입력한 내용이 사라집니다.</p>
        <div className="row">
          <button type="button" onClick={() => setConfirmDiscard(false)}>
            계속 작성
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              hasDraft.current = false;
              setConfirmDiscard(false);
              onClose();
            }}
          >
            입력 내용 버리기
          </button>
        </div>
      </Modal>
    </>
  );
}

function EvidenceDetail({
  id,
  inbox,
  keepDraft = false,
  onDraftChange,
}: {
  id: string;
  inbox: boolean;
  /** 화면을 떠나도 입력을 메모리에 남긴다(증빙 관리 화면) */
  keepDraft?: boolean;
  onDraftChange?: (dirty: boolean) => void;
}) {
  const q = useApi('getEvidence', { path: { task_id: id } });
  const submissions = usePagedApi('listEvidenceSubmissions', { path: { task_id: id } });
  const practice = useFlowPracticeNavigation();
  const user = useSession();
  const action = useAction();
  const userId = user?.id ?? '';
  const [saved] = useState(() => (keepDraft ? readEvidenceDraft(userId, id) : undefined));
  const [links, setLinks] = useState(saved?.links ?? '');
  const [description, setDescription] = useState(saved?.description ?? '');
  const pendingSubmission = useRef<{ payload: string; key: string } | null>(null);
  const [values, setValues] = useState<EvidenceSubmit['values']>(saved?.values ?? {});
  useEffect(() => {
    if (keepDraft) writeEvidenceDraft(userId, id, { links, description, values });
  }, [keepDraft, userId, id, links, description, values]);
  const timezone = user?.timezone;
  const t = q.data;
  const params = t?.conditions.rule_parameters;
  const canSubmit =
    !!user && user.id === t?.assignee_id && !['satisfied', 'cancelled'].includes(t.status);
  const submitButton = (
    <button
      id="flow-practice-evidence-submit-button"
      className={inbox ? 'hz-ob is-primary hz-ob-full' : undefined}
      disabled={action.busy}
      type="submit"
      form="flow-practice-evidence-submit"
    >
      {action.busy ? '제출 중…' : '증빙 제출'}
    </button>
  );
  const optionalFields = t && (
    <>
      {t.conditions.allow_links && (
        <label>
          관련 링크{' '}
          {inbox && (params && 'require_link' in params && params.require_link ? '*' : '(선택)')}{' '}
          <small>링크는 한 줄에 하나씩 입력합니다.</small>
          <textarea
            disabled={action.busy}
            required={!!params && 'require_link' in params && params.require_link === true}
            value={links}
            onChange={(e) => {
              const input = e.currentTarget;
              input.setCustomValidity(
                input.required && !input.value.trim() ? '공백만 입력할 수 없습니다.' : '',
              );
              setLinks(input.value);
            }}
          />
        </label>
      )}
      <label>
        완료 내용{' '}
        {inbox &&
          (params && 'require_description' in params && params.require_description
            ? '*'
            : '(선택)')}
        <textarea
          disabled={action.busy}
          required={
            !!params && 'require_description' in params && params.require_description === true
          }
          value={description}
          onChange={(e) => {
            const input = e.currentTarget;
            input.setCustomValidity(
              input.required && !input.value.trim() ? '공백만 입력할 수 없습니다.' : '',
            );
            setDescription(input.value);
          }}
          placeholder="완료한 내용과 결과"
        />
      </label>
    </>
  );
  return (
    <QueryState query={q}>
      {t && (
        <section
          className={inbox ? 'hz-pane evidence-detail' : 'evidence-detail'}
          id="flow-practice-evidence-detail"
          aria-labelledby="evidence-task-title"
        >
          {inbox ? (
            <>
              <span className={`hz-tag ${evidenceTone[t.status] ?? ''}`}>
                {evidenceStatusLabels[t.status]}
              </span>
              <h3 id="evidence-task-title">{t.conditions.description || '증빙 제출 요청'}</h3>
            </>
          ) : (
            <div className="evidence-detail-heading">
              <div>
                <p className="eyebrow">선택한 후속 업무</p>
                <h3 id="evidence-task-title">{t.conditions.description || '증빙 제출 요청'}</h3>
              </div>
              <EvidenceStatus value={t.status} />
            </div>
          )}
          <dl className={inbox ? 'evidence-task-summary receipt-record' : 'evidence-task-summary'}>
            <dt>확인 방식</dt>
            <dd>{ruleNames[t.conditions.rule_key]}</dd>
            <dt>마감</dt>
            <dd>
              {t.deadline_at ? <DateTime value={t.deadline_at} timezone={timezone} /> : '기한 없음'}
            </dd>
          </dl>
          {!inbox && canSubmit && (
            <p className="evidence-next-step" role="status">
              아래 항목을 작성해 증빙을 제출합니다.
            </p>
          )}
          {!canSubmit &&
            user?.id === t.judge_id &&
            !['satisfied', 'cancelled'].includes(t.status) && (
              <p className="evidence-next-step" role="status">
                제출된 자료를 확인하고 판정합니다.
              </p>
            )}
          {canSubmit && (
            <form
              id="flow-practice-evidence-submit"
              className="evidence-submit-form"
              onChange={(event) =>
                onDraftChange?.(
                  Array.from(
                    event.currentTarget.querySelectorAll<
                      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
                    >('input,select,textarea'),
                  ).some((field) => !!field.value),
                )
              }
              onSubmit={(e) => {
                e.preventDefault();
                const body: EvidenceSubmit = {
                  approval_id: t.approval_id,
                  links: links
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  description,
                  values: Object.fromEntries(
                    t.conditions.required_information.flatMap(({ key, type }) => {
                      if (!Object.hasOwn(values, key) || values[key] == null) return [];
                      const value = values[key];
                      return [
                        [key, type === 'number' || type === 'integer' ? Number(value) : value],
                      ];
                    }),
                  ),
                };
                const payload = JSON.stringify(body);
                if (pendingSubmission.current?.payload !== payload) {
                  pendingSubmission.current = { payload, key: crypto.randomUUID() };
                }
                const { key } = pendingSubmission.current;
                void action
                  .run(
                    () => call('submitEvidence', { path: { task_id: id }, body, key }),
                    '증빙을 제출했습니다. 판정 상태를 확인합니다.',
                  )
                  .then((result) => {
                    if (result) {
                      pendingSubmission.current = null;
                      if (keepDraft) discardEvidenceDraft(userId, id);
                      onDraftChange?.(false);
                    }
                  });
              }}
            >
              {!inbox && <h4>증빙 제출</h4>}
              {!inbox && (
                <p className="muted">필수 항목을 채우고 제출하면 판정 상태가 여기에 표시됩니다.</p>
              )}
              {!inbox && optionalFields}
              {t.conditions.required_information.length > 0 && (
                <section
                  className="evidence-required-fields"
                  aria-labelledby="evidence-required-title"
                >
                  <h5
                    className={inbox ? 'visually-hidden' : undefined}
                    id="evidence-required-title"
                  >
                    추가로 필요한 정보
                  </h5>
                  <div className="evidence-field-list">
                    {t.conditions.required_information.map((field) => {
                      const fieldId = `evidence-${id}-${field.key}`;
                      return (
                        <label key={field.key} htmlFor={fieldId}>
                          {field.label}
                          {field.required ? ' *' : ''}
                          {field.type === 'boolean' ? (
                            <select
                              id={fieldId}
                              disabled={action.busy}
                              required={field.required}
                              value={
                                Object.hasOwn(values, field.key)
                                  ? String(values[field.key] ?? '')
                                  : ''
                              }
                              onChange={(event) =>
                                setValues((old) => ({
                                  ...old,
                                  [field.key]:
                                    event.target.value === ''
                                      ? null
                                      : event.target.value === 'true',
                                }))
                              }
                            >
                              <option value="">선택</option>
                              <option value="true">예</option>
                              <option value="false">아니요</option>
                            </select>
                          ) : (
                            <input
                              step={field.type === 'number' ? 'any' : undefined}
                              id={fieldId}
                              disabled={action.busy}
                              required={field.required}
                              type={
                                field.type === 'number' || field.type === 'integer'
                                  ? 'number'
                                  : field.type === 'date'
                                    ? 'date'
                                    : field.type === 'url'
                                      ? 'url'
                                      : 'text'
                              }
                              value={
                                Object.hasOwn(values, field.key)
                                  ? String(values[field.key] ?? '')
                                  : ''
                              }
                              onChange={(event) => {
                                const input = event.currentTarget;
                                const value = input.value;
                                const numeric = field.type === 'number' || field.type === 'integer';
                                const unsafe =
                                  numeric &&
                                  value !== '' &&
                                  (!Number.isFinite(input.valueAsNumber) ||
                                    (Number.isInteger(input.valueAsNumber) &&
                                      !Number.isSafeInteger(input.valueAsNumber)));
                                input.setCustomValidity(
                                  unsafe
                                    ? '정확하게 표현할 수 있는 범위의 숫자를 입력해 주세요.'
                                    : value && !value.trim()
                                      ? '공백만 입력할 수 없습니다.'
                                      : '',
                                );
                                setValues((old) => ({ ...old, [field.key]: value || null }));
                              }}
                            />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}
              {inbox && optionalFields}
              {!inbox && submitButton}
            </form>
          )}
          {practice?.role === 'recipient' &&
            user?.id !== t.assignee_id &&
            user?.id !== t.judge_id && (
              <div id="flow-practice-evidence-not-assigned" className="flow-practice-review-empty">
                <p>
                  이 업무의 담당자로 지정된 계정은 현재 실습 수신 계정과 다릅니다. 담당자를 수신
                  계정으로 수정하면 이 화면에서 증빙을 제출할 수 있습니다.
                </p>
                <button
                  id="flow-practice-evidence-reassign"
                  type="button"
                  onClick={() => void practice.switchRole('flow')}
                >
                  작성 단계로 돌아가기 →
                </button>
              </div>
            )}
          {(!inbox ||
            !submissions.data ||
            submissions.isError ||
            submissions.data.items.length > 0) && (
            <section className="evidence-submissions" aria-label="제출 기록">
              {!inbox && <h4>제출 기록</h4>}
              <QueryState query={submissions}>
                <ol className="evidence-submission-list">
                  {submissions.data?.items.map((submission) => (
                    <li className="evidence-submission" key={submission.id}>
                      <dl className="evidence-submission-values">
                        <div>
                          <dt>제출 일시</dt>
                          <dd>
                            <DateTime value={submission.submitted_at} timezone={timezone} />
                          </dd>
                        </div>
                        {submission.description && (
                          <div>
                            <dt>완료 내용</dt>
                            <dd>{submission.description}</dd>
                          </div>
                        )}
                        {submission.links.length > 0 && (
                          <div>
                            <dt>관련 링크</dt>
                            <dd>
                              <ul className="evidence-submission-links">
                                {submission.links.map((link) => (
                                  <li key={link}>{link}</li>
                                ))}
                              </ul>
                            </dd>
                          </div>
                        )}
                        {Object.entries(submission.values).map(([key, value]) => (
                          <div key={key}>
                            <dt>
                              {t.conditions.required_information.find((field) => field.key === key)
                                ?.label || '추가 정보'}
                            </dt>
                            <dd>
                              {typeof value === 'boolean'
                                ? value
                                  ? '예'
                                  : '아니요'
                                : (value ?? '미입력')}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      {t.status === 'in_review' &&
                        submissions.data?.items[0]?.id === submission.id &&
                        user?.id === t.judge_id &&
                        user.id !== t.assignee_id &&
                        user.id !== submission.submitted_by && (
                          <div className="evidence-judgment">
                            <SchemaForm
                              op="judgeEvidence"
                              fields={['outcome', 'reason']}
                              path={{ task_id: id }}
                              initial={{
                                submission_id: submission.id,
                                outcome: 'unverified',
                                reason: '',
                              }}
                              label="제출 증빙 판정"
                              confirm
                            />
                          </div>
                        )}
                    </li>
                  ))}
                  {!submissions.data?.items.length && (
                    <li className="muted">아직 제출된 증빙이 없습니다.</li>
                  )}
                </ol>
                <PageMore query={submissions} />
              </QueryState>
            </section>
          )}
          <Result error={action.error} notice={action.notice} />
          {inbox && canSubmit && <footer className="evidence-footer">{submitButton}</footer>}
        </section>
      )}
    </QueryState>
  );
}
