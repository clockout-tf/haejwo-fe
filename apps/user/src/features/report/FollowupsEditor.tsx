'use client';

import { useEffect, useRef, useState } from 'react';
import { useFlowPracticeNavigation } from '@/features/auth';
import type { Followup } from '@/shared/api/generated/types';
import { createEvidenceCondition, EvidenceConditionEditor } from './EvidenceConditionEditor';
import { FollowupAssignee } from './FollowupAssignee';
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
  reportId,
  value,
  onChange,
  disabled,
}: {
  reportId: string;
  value: Followup[];
  onChange: (value: Followup[]) => void;
  disabled: boolean;
}) {
  const practice = useFlowPracticeNavigation();
  const itemKeys = useStableItemKeys(value.length);

  const [names, setNames] = useState<Record<string, string>>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<{ index: number; item: Followup } | null>(null);
  const followup = pending?.item;
  const index = pending?.index ?? value.length;
  const adding = index === value.length;
  const duplicate = value.some(
    (item, i) => i !== index && item.action_key === followup?.action_key.trim(),
  );

  function updateFollowup(update: Partial<Followup>) {
    setPending((old) => old && { ...old, item: { ...old.item, ...update } });
  }

  function start(index: number) {
    const assignee = practice?.role === 'flow' ? practice.recipientUserId : null;
    const item = value[index] ?? {
      ...createFollowup(assignee),
      action_key: `task-${crypto.randomUUID().slice(0, 8)}`,
    };
    setPending({ index, item });
    dialog.current?.showModal();
  }

  useEffect(() => {
    if (pending?.index !== undefined) dialog.current?.querySelector('textarea')?.focus();
  }, [pending?.index]);

  function apply() {
    if (
      !followup ||
      disabled ||
      duplicate ||
      !followup.description.trim() ||
      !followup.action_key.trim()
    )
      return;
    const item = { ...followup, action_key: followup.action_key.trim() };
    if (adding) itemKeys.add();
    onChange(adding ? [...value, item] : value.map((old, i) => (i === index ? item : old)));
    dialog.current?.close();
  }

  return (
    <section
      className="panel report-support-panel"
      data-flow-practice="followups-panel"
      aria-label="초안 후속 업무"
    >
      <header className="panel-head">
        <h3>
          후속 업무 <small>{value.length}건</small>
        </h3>
        <button
          id="flow-practice-followup-add"
          type="button"
          className="text-button"
          disabled={disabled}
          aria-label="후속 업무 추가"
          onClick={() => start(value.length)}
        >
          ＋ 추가
        </button>
      </header>
      {value.length ? (
        <ul className="report-followup-list">
          {value.map((item, i) => (
            <li key={itemKeys.keys[i]}>
              <div className="draft-task-row">
                <div>
                  {' '}
                  <strong>{item.description || '제목 없는 업무'}</strong>
                  <small>
                    {item.assignee_id ? names[item.assignee_id] || '담당자 지정됨' : '담당자 미정'}
                    {item.deadline_at
                      ? ` · ${toLocalDateTime(item.deadline_at).replace('T', ' ')} 마감`
                      : ''}
                    {!item.conditions ? ' · 증빙 미정' : ''}
                  </small>
                </div>{' '}
                <button
                  type="button"
                  id={i === 0 ? 'flow-practice-followup-edit' : undefined}
                  className="text-button"
                  aria-label={`${item.description || '후속 업무'} 수정`}
                  onClick={() => start(i)}
                  disabled={disabled}
                >
                  수정
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">등록된 후속 업무가 없습니다.</p>
      )}
      <dialog
        className="flow-dialog draft-task-dialog"
        ref={dialog}
        onClose={() => setPending(null)}
        aria-labelledby="draft-task-title"
      >
        {followup && (
          <>
            <h3 id="draft-task-title">{adding ? '후속 업무 추가' : '후속 업무 수정'}</h3>
            <fieldset
              disabled={disabled}
              className="report-editor-fields report-followup-item-fields"
            >
              <label>
                할 일
                <textarea
                  id={index === 0 ? 'flow-practice-followup-description' : undefined}
                  required
                  rows={2}
                  value={followup.description}
                  onChange={(event) => updateFollowup({ description: event.target.value })}
                />
              </label>
              <div className="report-followup-definition">
                <FollowupAssignee
                  reportId={reportId}
                  selected={followup.assignee_id}
                  label={names[followup.assignee_id || '']}
                  onSelect={(id, name) => {
                    if (id && name) setNames((old) => ({ ...old, [id]: name }));
                    updateFollowup({ assignee_id: id });
                  }}
                />
                <label>
                  마감
                  <input
                    type="datetime-local"
                    value={toLocalDateTime(followup.deadline_at)}
                    onChange={(event) =>
                      updateFollowup({ deadline_at: toIsoDateTime(event.target.value) })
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
                  onClick={() => updateFollowup({ assignee_id: practice.recipientUserId })}
                >
                  {followup.assignee_id === practice.recipientUserId
                    ? 'Flow 수신 계정이 담당자입니다'
                    : 'Flow 수신 계정을 담당자로 지정'}
                </button>
              )}
              {followup.conditions ? (
                <details open className="report-followup-details">
                  <summary>
                    증빙 조건 · {followup.conditions.description || '조건 설명 추가'}
                  </summary>
                  <div className="report-followup-details-content">
                    <EvidenceConditionEditor
                      id={index === 0 ? 'flow-practice-followup-condition' : undefined}
                      value={followup.conditions}
                      onChange={(conditions) => updateFollowup({ conditions })}
                    />
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => updateFollowup({ conditions: null })}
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
                  onClick={() => updateFollowup({ conditions: createEvidenceCondition() })}
                >
                  증빙 조건 추가
                </button>
              )}
              <FollowupCandidatesEditor
                value={followup}
                onChange={(update) => updateFollowup(update)}
              />

              <details open={practice?.role === 'flow'} className="report-followup-details">
                <summary>업무 식별 설정</summary>{' '}
                <label>
                  담당자 가입 ID
                  <input
                    id={index === 0 ? 'flow-practice-followup-assignee' : undefined}
                    placeholder="미지정이면 비워 둡니다"
                    value={followup.assignee_id ?? ''}
                    onChange={(event) =>
                      updateFollowup({ assignee_id: event.target.value || null })
                    }
                  />
                </label>
                <label>
                  후속 업무 키
                  <input
                    id={index === 0 ? 'flow-practice-followup-key' : undefined}
                    required
                    value={followup.action_key}
                    onChange={(event) => updateFollowup({ action_key: event.target.value })}
                  />
                  <span className="report-followup-hint">
                    승인된 업무를 시스템에서 식별하는 값입니다.
                  </span>
                </label>
              </details>
              {duplicate && (
                <p role="alert">같은 업무 키가 있습니다. 업무 식별 설정에서 변경하시기 바랍니다.</p>
              )}
            </fieldset>
            <footer>
              {!adding && (
                <button
                  type="button"
                  className="text-button danger"
                  disabled={disabled}
                  onClick={() => {
                    if (!confirm('이 후속 업무를 삭제합니다.')) return;
                    itemKeys.remove(index);
                    onChange(value.filter((_, i) => i !== index));
                    dialog.current?.close();
                  }}
                >
                  삭제
                </button>
              )}
              <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
                취소
              </button>
              <button
                type="button"
                id="flow-practice-apply-followup"
                disabled={
                  disabled ||
                  duplicate ||
                  !followup.action_key.trim() ||
                  !followup.description.trim()
                }
                onClick={apply}
              >
                {adding ? '추가' : '수정 완료'}
              </button>
            </footer>
          </>
        )}
      </dialog>
    </section>
  );
}
