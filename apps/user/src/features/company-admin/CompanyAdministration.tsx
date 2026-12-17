'use client';

import { useState } from 'react';
import { TemplateRegistrationPanel } from '@/features/settings';
import { call } from '@/shared/api/client';
import type {
  Company,
  CompanyMember,
  CompanyWorkItem,
  MyCompany,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result, Status } from '@/shared/ui';
import { CompanyAssets } from './CompanyAssets';
import { CompanySchedules } from './CompanySchedules';
import { CompanyTeams } from './CompanyTeams';
import { CompanyWorkSummary } from './CompanyWorkSummary';

export function CompanyAdministration({ companies }: { companies: MyCompany[] }) {
  const [selectedId, setSelectedId] = useState('');
  const scope = companies.find((item) => item.company.id === selectedId) ?? companies[0];
  if (!scope) return null;
  return (
    <>
      <Panel title="회사 관리자">
        <label>
          관리할 회사
          <select value={scope.company.id} onChange={(event) => setSelectedId(event.target.value)}>
            {companies.map((item) => (
              <option key={item.company.id} value={item.company.id}>
                {item.company.name}
              </option>
            ))}
          </select>
        </label>
      </Panel>
      <CompanyWorkspace scope={scope} key={scope.company.id} />
    </>
  );
}

function CompanyWorkspace({ scope }: { scope: MyCompany }) {
  const { company } = scope;
  const path = { company_id: company.id };
  const members = usePagedApi('listCompanyMembers', { path, query: { limit: 100 } });
  const workloads = usePagedApi('listCompanyWorkflows', { path, query: { limit: 50 } });
  const active = members.data?.items.filter((member) => member.active) ?? [];
  const [dates] = useState(() => {
    const today = new Date();
    return {
      start_at: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)).toISOString(),
      end_at: today.toISOString(),
    };
  });
  const usage = useApi('getCompanyUsage', { path, query: dates });
  return (
    <>
      <CompanyMembers company={company} items={members.data?.items ?? []} />
      <QueryState query={members}>
        <PageMore query={members} />
      </QueryState>
      <CompanyTeams company={company} members={active} />
      <CompanyWorkSummary scope={scope} />
      <CompanySchedules company={company} members={members.data?.items ?? []} />
      <Panel title="회사 업무와 담당자">
        <QueryState query={workloads}>
          {!workloads.data?.items.length && <Empty text="조회할 수 있는 회사 업무가 없습니다." />}
          {workloads.data?.items.map((item) => (
            <CompanyWork key={item.workflow_id} company={company} item={item} members={active} />
          ))}
          <PageMore query={workloads} />
        </QueryState>
      </Panel>
      <Panel title="회사 저장량과 AI 사용량">
        <QueryState query={usage}>
          {usage.data && (
            <dl>
              <dt>사용 용량</dt>
              <dd>{usage.data.storage.used_bytes.toLocaleString('ko-KR')} 바이트</dd>
              <dt>예약 용량</dt>
              <dd>{usage.data.storage.reserved_bytes.toLocaleString('ko-KR')} 바이트</dd>
              <dt>회사 한도</dt>
              <dd>{usage.data.storage.quota_bytes.toLocaleString('ko-KR')} 바이트</dd>
              <dt>입력 및 출력 토큰</dt>
              <dd>
                {(
                  usage.data.ai.confirmed_input_tokens + usage.data.ai.confirmed_output_tokens
                ).toLocaleString('ko-KR')}
              </dd>
              <dt>결과 미확인 건수</dt>
              <dd>{usage.data.ai.unknown_attempt_count}</dd>
            </dl>
          )}
        </QueryState>
      </Panel>
      <CompanyAssets company={company} members={active} />
      <TemplateRegistrationPanel companyId={company.id} />
    </>
  );
}

function CompanyMembers({ company, items }: { company: Company; items: CompanyMember[] }) {
  const [email, setEmail] = useState('');
  const [found, setFound] = useState<{ id: string; current: CompanyMember | null }>();
  const action = useAction();

  function save(id: string, current: CompanyMember | null, active: boolean, isAdmin: boolean) {
    return action.run(
      () =>
        call('setCompanyMembership', {
          path: { company_id: company.id, user_id: id },
          body: {
            expected_company_revision: company.revision,
            expected_member_revision: current?.revision ?? null,
            active,
            is_admin: isAdmin,
          },
        }),
      '서버에서 소속 변경을 확인했습니다.',
    );
  }
  return (
    <Panel title="회사 소속과 권한">
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          setFound(undefined);
          void action.run(async () => {
            const data = await call('lookupCompanyMember', {
              path: { company_id: company.id },
              body: { email: email.trim() },
            });
            if (data.user_id) setFound({ id: data.user_id, current: data.membership });
          });
        }}
      >
        <label>
          추가할 계정 이메일
          <input
            required
            type="email"
            value={email}
            onChange={(event) => {
              setFound(undefined);
              setEmail(event.target.value);
            }}
          />
        </label>
        <button type="submit" disabled={action.busy}>
          계정 찾기
        </button>
      </form>
      {found && !found.current?.active && (
        <button
          type="button"
          disabled={action.busy}
          onClick={() =>
            void save(found.id, found.current, true, false).then((result) => {
              if (result) setFound(undefined);
            })
          }
        >
          회사 구성원 추가
        </button>
      )}
      {items.map((member) => (
        <div className="item row" key={member.user_id}>
          <strong>{member.display_name}</strong>
          <span>{member.active ? (member.is_admin ? '회사 관리자' : '구성원') : '소속 해제'}</span>
          {member.active && (
            <>
              <button
                type="button"
                className="secondary"
                disabled={action.busy}
                onClick={() => void save(member.user_id, member, true, !member.is_admin)}
              >
                {member.is_admin ? '구성원으로 변경' : '관리자로 변경'}
              </button>
              <button
                type="button"
                className="secondary"
                disabled={action.busy}
                onClick={() => {
                  if (window.confirm(`${member.display_name} 님의 회사 소속을 해제할까요?`))
                    void save(member.user_id, member, false, false);
                }}
              >
                소속 해제
              </button>
            </>
          )}
        </div>
      ))}
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}

function CompanyWork({
  company,
  item,
  members,
}: {
  company: Company;
  item: CompanyWorkItem;
  members: CompanyMember[];
}) {
  const [assignee, setAssignee] = useState('');
  const action = useAction();
  return (
    <section className="item">
      <strong>{item.title}</strong> <Status value={item.status} />
      <p>
        담당{' '}
        {members.find((member) => member.user_id === item.assignee_user_id)?.display_name ??
          '확인 필요'}
      </p>
      {item.status === 'blocked' && (
        <>
          <label>
            새 담당자
            <select value={assignee} onChange={(event) => setAssignee(event.target.value)}>
              <option value="">구성원 선택</option>
              {members.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.display_name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={action.busy || !assignee || assignee === item.assignee_user_id}
            onClick={() =>
              void action.run(
                () =>
                  call('reassignCompanyWorkflow', {
                    path: { company_id: company.id, workflow_id: item.workflow_id },
                    body: {
                      expected_company_revision: company.revision,
                      expected_state_version: item.state_version,
                      assignee_user_id: assignee,
                    },
                  }),
                '담당자를 변경했습니다. 새 담당자가 업무를 인수할 수 있습니다.',
              )
            }
          >
            업무 담당자 재배정
          </button>
        </>
      )}
      <Result error={action.error} notice={action.notice} />
    </section>
  );
}
