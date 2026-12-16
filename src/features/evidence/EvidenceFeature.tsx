'use client';
import type { DriveStep } from 'driver.js';
import { useState } from 'react';
import { useFlowPracticeNavigation, useSession } from '@/features/auth';
import { FlowPracticeGuide } from '@/features/auth/FlowPracticeGuide';
import { call } from '@/shared/api/client';
import type { EvidenceCondition, EvidenceSubmit, EvidenceTask } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { DateTime } from '@/shared/ui/DateTime';
import { SchemaForm } from '@/shared/ui/SchemaForm';

const ruleNames: Record<EvidenceCondition['rule_key'], string> = {
  manual: '독립 검토자 판정',
  gmail_send: '지정 대상에게 메일 발송',
  receipt_confirmation: '지정 수신자의 수신 확인',
  delivery: '결과 제출',
};

const evidenceStatusLabels: Record<EvidenceTask['status'], string> = {
  waiting: '증빙 제출 대기',
  validating: '자동 확인 중',
  in_review: '독립 판정 대기',
  satisfied: '완료',
  unsatisfied: '보완 필요',
  unverified: '확인 불가',
  cancelled: '취소됨',
};

function EvidenceStatus({ value }: { value: EvidenceTask['status'] }) {
  return (
    <span className="status" data-state={value}>
      {evidenceStatusLabels[value]}
    </span>
  );
}

export function EvidenceTasks({ initialId }: { initialId?: string }) {
  const q = usePagedApi('listEvidence');
  const receivedReports = usePagedApi('listReceivedReports');
  const [id, setId] = useState(initialId || '');
  const practice = useFlowPracticeNavigation();
  const user = useSession();
  const timezone = user?.timezone;
  const hasTasks = Boolean(q.data?.items.length);
  const hasRecipientReports = Boolean(receivedReports.data?.items.length);
  const practiceTask = q.data?.items.find((task) => task.id === id) || q.data?.items[0];
  const isPracticeAssignee = practiceTask?.assignee_id === user?.id;
  const selectedIsListed = q.data?.items.some((task) => task.id === id) ?? false;
  const evidencePracticeSteps: DriveStep[] = hasTasks
    ? [
        {
          element: '#flow-practice-evidence-first',
          advanceOn: 'click',
          popover: {
            title: '배정된 후속 업무를 여세요',
            description:
              '업무를 선택해 완료 조건과 마감을 확인합니다. 현재 가상 수신 계정이 담당자로 지정된 항목이어야 제출할 수 있습니다.',
            side: 'bottom',
          },
        },
        {
          element: '#flow-practice-evidence-detail',
          popover: {
            title: '제출 조건을 확인하세요',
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
                  title: '완료 내용을 입력하세요',
                  description:
                    '완료한 내용과 표시된 필수 정보를 작성합니다. 제출 버튼은 입력이 끝난 다음 누르세요.',
                  side: 'top' as const,
                },
              },
              {
                element: '#flow-practice-evidence-submit-button',
                advanceOn: 'click',
                popover: {
                  title: '증빙을 실제 제출하세요',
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
                  title: '작성 단계에서 배정을 확인하세요',
                  description:
                    '후속 업무 담당자를 수정하고 보고서를 다시 검토·승인한 뒤 이 화면으로 돌아오세요.',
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
            title: '작성 단계에서 후속 업무를 준비하세요',
            description:
              '실제 후속 업무를 저장하고 검토·승인까지 마치면 이 화면으로 돌아와 증빙을 제출할 수 있습니다.',
            side: 'top',
          },
        },
      ];
  return (
    <Panel title="후속 업무 증빙" sub="해야 할 일, 마감, 제출·판정 상태를 확인합니다.">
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
          {q.data?.items.map((task, index) => (
            <li key={task.id}>
              <button
                id={index === 0 ? 'flow-practice-evidence-first' : undefined}
                type="button"
                className="resource-list-entry"
                aria-pressed={id === task.id}
                aria-expanded={id === task.id}
                aria-controls={id === task.id ? 'flow-practice-evidence-detail' : undefined}
                onClick={() => setId((current) => (current === task.id ? '' : task.id))}
              >
                <span className="resource-list-copy">
                  <strong>{task.conditions.description || '증빙 제출 요청'}</strong>
                  <small>
                    <EvidenceStatus value={task.status} />
                  </small>
                  <small>
                    {task.deadline_at ? (
                      <>
                        마감 · <DateTime value={task.deadline_at} timezone={timezone} />
                      </>
                    ) : (
                      '마감일 미지정'
                    )}
                  </small>
                </span>
                <span className="resource-list-action" aria-hidden="true">
                  {id === task.id ? '선택됨' : '열기'}
                </span>
              </button>
              {id === task.id && <EvidenceDetail key={id} id={id} />}
            </li>
          ))}
        </ul>
        {!q.data?.items.length &&
          (practice?.role === 'recipient' ? (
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
        <PageMore query={q} />
      </QueryState>
      {id && q.data && !selectedIsListed && <EvidenceDetail key={id} id={id} />}
    </Panel>
  );
}
function EvidenceDetail({ id }: { id: string }) {
  const q = useApi('getEvidence', { path: { task_id: id } });
  const submissions = usePagedApi('listEvidenceSubmissions', { path: { task_id: id } });
  const practice = useFlowPracticeNavigation();
  const user = useSession();
  const action = useAction();
  const [links, setLinks] = useState('');
  const [description, setDescription] = useState('');
  const [values, setValues] = useState<EvidenceSubmit['values']>({});
  const timezone = user?.timezone;
  const t = q.data;
  return (
    <QueryState query={q}>
      {t && (
        <section
          className="evidence-detail"
          id="flow-practice-evidence-detail"
          aria-labelledby="evidence-task-title"
        >
          <div className="evidence-detail-heading">
            <div>
              <p className="eyebrow">선택한 후속 업무</p>
              <h3 id="evidence-task-title">{t.conditions.description || '증빙 제출 요청'}</h3>
            </div>
            <EvidenceStatus value={t.status} />
          </div>
          <dl className="evidence-task-summary">
            <dt>확인 방식</dt>
            <dd>{ruleNames[t.conditions.rule_key]}</dd>
            <dt>마감</dt>
            <dd>
              {t.deadline_at ? <DateTime value={t.deadline_at} timezone={timezone} /> : '기한 없음'}
            </dd>
          </dl>
          <p className="evidence-next-step" role="status">
            {user?.id === t.assignee_id && !['satisfied', 'cancelled'].includes(t.status)
              ? '아래 항목을 작성해 증빙을 제출하세요.'
              : user?.id === t.judge_id && t.status !== 'satisfied' && t.status !== 'cancelled'
                ? '제출된 자료를 확인하고 판정하세요.'
                : '제출 기록과 현재 판정 상태를 확인할 수 있습니다.'}
          </p>
          {user?.id === t.assignee_id && !['satisfied', 'cancelled'].includes(t.status) && (
            <form
              id="flow-practice-evidence-submit"
              className="evidence-submit-form"
              onSubmit={(e) => {
                e.preventDefault();
                void action.run(
                  () =>
                    call('submitEvidence', {
                      path: { task_id: id },
                      body: {
                        approval_id: t.approval_id,
                        links: links
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                        description,
                        values,
                      },
                    }),
                  '증빙을 제출했습니다. 판정 상태를 확인하세요.',
                );
              }}
            >
              <h4>증빙 제출</h4>
              <p className="muted">필수 항목을 채우고 제출하면 판정 상태가 여기에 표시됩니다.</p>
              {t.conditions.allow_links && (
                <label>
                  관련 링크 <small>링크는 한 줄에 하나씩 입력합니다.</small>
                  <textarea value={links} onChange={(e) => setLinks(e.target.value)} />
                </label>
              )}
              <label>
                완료 내용
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="완료한 내용과 결과를 적어 주세요."
                />
              </label>
              {t.conditions.required_information.length > 0 && (
                <section
                  className="evidence-required-fields"
                  aria-labelledby="evidence-required-title"
                >
                  <h5 id="evidence-required-title">추가로 필요한 정보</h5>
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
                              required={field.required}
                              value={String(values[field.key] ?? '')}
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
                              id={fieldId}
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
                              value={String(values[field.key] ?? '')}
                              onChange={(event) =>
                                setValues((old) => ({
                                  ...old,
                                  [field.key]:
                                    event.target.value === ''
                                      ? null
                                      : field.type === 'number' || field.type === 'integer'
                                        ? Number(event.target.value)
                                        : event.target.value,
                                }))
                              }
                            />
                          )}
                        </label>
                      );
                    })}
                  </div>
                </section>
              )}
              <button
                id="flow-practice-evidence-submit-button"
                disabled={action.busy}
                type="submit"
              >
                {action.busy ? '제출 중…' : '증빙 제출'}
              </button>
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
          <section className="evidence-submissions" aria-labelledby="evidence-submissions-title">
            <h4 id="evidence-submissions-title">제출 기록</h4>
            <QueryState query={submissions}>
              <ol className="evidence-submission-list">
                {submissions.data?.items.map((submission) => (
                  <li className="evidence-submission" key={submission.id}>
                    <div className="evidence-submission-heading">
                      <h5>제출한 증빙</h5>
                      <DateTime value={submission.submitted_at} timezone={timezone} />
                    </div>
                    <p>{submission.description || '추가 설명 없음'}</p>
                    {submission.links.length > 0 && (
                      <div>
                        <strong>관련 링크</strong>
                        <ul className="evidence-submission-links">
                          {submission.links.map((link) => (
                            <li key={link}>{link}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {Object.entries(submission.values).length > 0 && (
                      <dl className="evidence-submission-values">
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
                    )}
                    {user?.id === t.judge_id &&
                      user.id !== t.assignee_id &&
                      user.id !== submission.submitted_by && (
                        <div className="evidence-judgment">
                          <SchemaForm
                            op="judgeEvidence"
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
          <Result error={action.error} notice={action.notice} />
        </section>
      )}
    </QueryState>
  );
}
