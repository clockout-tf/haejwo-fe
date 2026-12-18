'use client';

import { useFlowPracticeNavigation } from '@/features/auth';
import type { Followup } from '@/shared/api/generated/types';
import { createEvidenceCondition, EvidenceConditionEditor } from './EvidenceConditionEditor';
import { FollowupCandidatesEditor } from './FollowupCandidatesEditor';
import { useStableItemKeys } from './useStableItemKeys';

function createFollowup(assigneeId: string | null): Followup {
  return {
    action_key: '',
    description: '',
    assignee_id: assigneeId,
    deadline_at: null,
    conditions: null,
    judge_id: null,
    assignee_candidates: [],
    deadline_candidate: null,
    condition_candidate: null,
    source_refs: [],
  };
}

function toLocalDateTime(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function toIsoDateTime(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function FollowupsEditor({
  value,
  onChange,
  disabled,
}: {
  value: Followup[];
  onChange: (value: Followup[]) => void;
  disabled: boolean;
}) {
  const practice = useFlowPracticeNavigation();
  const itemKeys = useStableItemKeys(value.length);

  function updateFollowup(index: number, update: Partial<Followup>) {
    onChange(
      value.map((followup, position) =>
        position === index ? { ...followup, ...update } : followup,
      ),
    );
  }

  function removeFollowup(index: number) {
    itemKeys.remove(index);
    onChange(value.filter((_, position) => position !== index));
  }

  function addFollowup() {
    itemKeys.add();
    const defaultAssignee = practice?.role === 'flow' ? practice.recipientUserId : null;
    onChange([...value, createFollowup(defaultAssignee)]);
  }

  return (
    <fieldset disabled={disabled} className="report-editor-fields report-followups-editor">
      <legend className="visually-hidden">후속 업무</legend>
      <header className="report-followups-heading">
        <div>
          <h4>후속 업무</h4>
          <p>보고서 확정 뒤 이어질 일과 담당자, 마감 및 증빙 기준을 정리합니다.</p>
        </div>
        <span>{value.length}개</span>
      </header>
      {value.length ? (
        <ol className="report-followup-list-editor">
          {value.map((followup, index) => (
            <li key={itemKeys.keys[index]} className="report-followup-item-editor">
              <div className="report-followup-item-heading">
                <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <h5>{followup.description || `후속 업무 ${index + 1}`}</h5>
                <button type="button" className="text-button" onClick={() => removeFollowup(index)}>
                  삭제
                </button>
              </div>
              <div className="report-followup-item-fields">
                <label>
                  후속 업무 키
                  <input
                    id={index === 0 ? 'flow-practice-followup-key' : undefined}
                    required
                    value={followup.action_key}
                    onChange={(event) => updateFollowup(index, { action_key: event.target.value })}
                  />
                  <span className="report-followup-hint">
                    승인된 업무를 시스템에서 식별하는 값입니다.
                  </span>
                </label>
                <label>
                  할 일
                  <textarea
                    id={index === 0 ? 'flow-practice-followup-description' : undefined}
                    required
                    rows={2}
                    value={followup.description}
                    onChange={(event) => updateFollowup(index, { description: event.target.value })}
                  />
                </label>
                <div className="report-followup-definition">
                  <label>
                    담당자 가입 ID
                    <input
                      id={index === 0 ? 'flow-practice-followup-assignee' : undefined}
                      placeholder="미지정이면 비워 둡니다"
                      value={followup.assignee_id ?? ''}
                      onChange={(event) =>
                        updateFollowup(index, { assignee_id: event.target.value || null })
                      }
                    />
                  </label>
                  <label>
                    마감
                    <input
                      type="datetime-local"
                      value={toLocalDateTime(followup.deadline_at)}
                      onChange={(event) =>
                        updateFollowup(index, { deadline_at: toIsoDateTime(event.target.value) })
                      }
                    />
                  </label>
                </div>
                {practice?.role === 'flow' && practice.recipientUserId && (
                  <button
                    id={index === 0 ? 'flow-practice-followup-recipient' : undefined}
                    type="button"
                    className="text-button"
                    aria-pressed={followup.assignee_id === practice.recipientUserId}
                    disabled={followup.assignee_id === practice.recipientUserId}
                    onClick={() => updateFollowup(index, { assignee_id: practice.recipientUserId })}
                  >
                    {followup.assignee_id === practice.recipientUserId
                      ? 'Flow 수신 계정이 담당자입니다'
                      : 'Flow 수신 계정을 담당자로 지정'}
                  </button>
                )}
                {followup.conditions ? (
                  <details className="report-followup-details">
                    <summary>
                      증빙 조건 · {followup.conditions.description || '조건 설명 추가'}
                    </summary>
                    <div className="report-followup-details-content">
                      <EvidenceConditionEditor
                        id={index === 0 ? 'flow-practice-followup-condition' : undefined}
                        value={followup.conditions}
                        onChange={(conditions) => updateFollowup(index, { conditions })}
                      />
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => updateFollowup(index, { conditions: null })}
                      >
                        증빙 조건 제거
                      </button>
                    </div>
                  </details>
                ) : (
                  <button
                    id={index === 0 ? 'flow-practice-followup-add-condition' : undefined}
                    type="button"
                    className="secondary report-followup-add-condition"
                    onClick={() => updateFollowup(index, { conditions: createEvidenceCondition() })}
                  >
                    증빙 조건 추가
                  </button>
                )}
                <FollowupCandidatesEditor
                  value={followup}
                  onChange={(update) => updateFollowup(index, update)}
                />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="report-followups-empty">
          아직 후속 업무가 없습니다. 필요한 조치가 있으면 추가하세요.
        </p>
      )}
      <button
        id="flow-practice-followup-add"
        type="button"
        className="secondary report-followup-add"
        onClick={addFollowup}
      >
        후속 업무 추가
      </button>
    </fieldset>
  );
}
