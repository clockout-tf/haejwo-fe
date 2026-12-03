'use client';
import { useState } from 'react';
import { useSession } from '@/features/auth';
import { call } from '@/shared/api/client';
import type { EvidenceCondition, EvidenceSubmit } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result, Status } from '@/shared/ui';
import { SchemaForm } from '@/shared/ui/SchemaForm';

const ruleNames: Record<EvidenceCondition['rule_key'], string> = {
  manual: '독립 검토자 판정',
  gmail_send: '지정 대상에게 메일 발송',
  receipt_confirmation: '지정 수신자의 수신 확인',
  delivery: '결과 제출',
};

export function EvidenceTasks({ initialId }: { initialId?: string }) {
  const q = usePagedApi('listEvidence');
  const [id, setId] = useState(initialId || '');
  return (
    <Panel title="후속 업무 증빙" sub="링크·설명·정의된 값">
      <QueryState query={q}>
        {q.data?.items.map((t) => (
          <div key={t.id} className="item">
            <button type="submit" className="secondary" onClick={() => setId(t.id)}>
              {t.conditions.description}
            </button>{' '}
            <Status value={t.status} />
          </div>
        ))}
        {!q.data?.items.length && <Empty />}
        <PageMore query={q} />
      </QueryState>
      {id && <EvidenceDetail key={id} id={id} />}
    </Panel>
  );
}
function EvidenceDetail({ id }: { id: string }) {
  const q = useApi('getEvidence', { path: { task_id: id } });
  const submissions = usePagedApi('listEvidenceSubmissions', { path: { task_id: id } });
  const user = useSession();
  const action = useAction();
  const [links, setLinks] = useState('');
  const [description, setDescription] = useState('');
  const [values, setValues] = useState<EvidenceSubmit['values']>({});
  const t = q.data;
  return (
    <QueryState query={q}>
      {t && (
        <div className="subtle">
          <h3>{t.conditions.description}</h3>
          <Status value={t.status} />
          <p>판정 기준 · {ruleNames[t.conditions.rule_key]}</p>
          <details className="diagnostic-details">
            <summary>승인 버전 식별자</summary>
            <code>{t.revision_id}</code>
          </details>
          {user?.id === t.assignee_id && !['satisfied', 'cancelled'].includes(t.status) && (
            <form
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
              {t.conditions.allow_links && (
                <label>
                  증빙 링크 (줄마다 1개)
                  <textarea value={links} onChange={(e) => setLinks(e.target.value)} />
                </label>
              )}
              <label>
                설명
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
              </label>
              {t.conditions.required_information.map((f) => (
                <div key={f.key}>
                  <label htmlFor={`evidence-${f.key}`}>
                    {f.label}
                    {f.required ? ' *' : ''}
                  </label>
                  {f.type === 'boolean' ? (
                    <select
                      id={`evidence-${f.key}`}
                      required={f.required}
                      value={String(values[f.key] ?? '')}
                      onChange={(e) =>
                        setValues((old) => ({
                          ...old,
                          [f.key]: e.target.value === '' ? null : e.target.value === 'true',
                        }))
                      }
                    >
                      <option value="">선택</option>
                      <option value="true">예</option>
                      <option value="false">아니오</option>
                    </select>
                  ) : (
                    <input
                      id={`evidence-${f.key}`}
                      required={f.required}
                      type={
                        f.type === 'number' || f.type === 'integer'
                          ? 'number'
                          : f.type === 'date'
                            ? 'date'
                            : f.type === 'url'
                              ? 'url'
                              : 'text'
                      }
                      value={String(values[f.key] ?? '')}
                      onChange={(e) =>
                        setValues((old) => ({
                          ...old,
                          [f.key]:
                            e.target.value === ''
                              ? null
                              : f.type === 'number' || f.type === 'integer'
                                ? Number(e.target.value)
                                : e.target.value,
                        }))
                      }
                    />
                  )}
                </div>
              ))}
              <button disabled={action.busy} type="submit">
                증빙 제출
              </button>
            </form>
          )}
          <h3>제출 기록</h3>
          <QueryState query={submissions}>
            {submissions.data?.items.map((s) => (
              <div className="item" key={s.id}>
                <p>{s.description}</p>
                {s.links.map((l) => (
                  <p key={l}>{l}</p>
                ))}
                {Object.entries(s.values).map(([field, value]) => (
                  <p key={field}>
                    <strong>
                      {t.conditions.required_information.find((item) => item.key === field)
                        ?.label || field}
                    </strong>
                    {' · '}
                    {typeof value === 'boolean' ? (value ? '예' : '아니요') : (value ?? '미입력')}
                  </p>
                ))}
                {user?.id === t.judge_id &&
                  user.id !== t.assignee_id &&
                  user.id !== s.submitted_by && (
                    <SchemaForm
                      op="judgeEvidence"
                      path={{ task_id: id }}
                      initial={{ submission_id: s.id, outcome: 'unverified', reason: '' }}
                      label="독립 증빙 판정"
                      confirm
                    />
                  )}
              </div>
            ))}
            <PageMore query={submissions} />
          </QueryState>
          <Result error={action.error} notice={action.notice} />
        </div>
      )}
    </QueryState>
  );
}
