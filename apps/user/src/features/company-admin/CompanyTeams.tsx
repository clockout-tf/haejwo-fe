'use client';

import { useState } from 'react';
import { useSession } from '@/features/auth';
import { call } from '@/shared/api/client';
import type { Company, CompanyMember, CompanyTeam } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import {
  attachIndependentCompanyTeam,
  type CompanyTeamMemberSnapshot,
  companyTeamMembershipChange,
  independentAdminTeamIds,
  lookupCompanyTeamMember,
  type TeamRole,
} from './company-team-membership';

export function CompanyTeams({ company, members }: { company: Company; members: CompanyMember[] }) {
  const teams = usePagedApi('listCompanyTeams', {
    path: { company_id: company.id },
    query: { limit: 100 },
  });
  return (
    <Panel title="회사 팀">
      <QueryState query={teams}>
        {!teams.data?.items.length && <Empty text="등록된 팀이 없습니다." />}
        {teams.data?.items.map((team) => (
          <CompanyTeamPanel key={team.id} company={company} team={team} />
        ))}
        <PageMore query={teams} />
      </QueryState>
      <CreateCompanyTeam company={company} members={members} />
      <AttachIndependentTeam company={company} />
    </Panel>
  );
}

function CreateCompanyTeam({ company, members }: { company: Company; members: CompanyMember[] }) {
  const [name, setName] = useState('');
  const [adminId, setAdminId] = useState('');
  const action = useAction();
  const selected = members.find((member) => member.user_id === adminId && member.active);
  return (
    <details>
      <summary>팀 등록</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!selected || !name.trim()) return;
          void action.run(async () => {
            await call('createCompanyTeam', {
              path: { company_id: company.id },
              body: {
                name: name.trim(),
                initial_admin_id: selected.user_id,
                expected_company_revision: company.revision,
              },
            });
            setName('');
            setAdminId('');
          }, '회사 팀을 등록했습니다.');
        }}
      >
        <label>
          팀 이름
          <input
            required
            maxLength={200}
            value={name}
            disabled={action.busy}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          첫 팀 관리자
          <select
            required
            value={selected?.user_id ?? ''}
            disabled={action.busy}
            onChange={(event) => setAdminId(event.target.value)}
          >
            <option value="">활성 회사 구성원을 선택하세요</option>
            {members
              .filter((member) => member.active)
              .map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.display_name}
                </option>
              ))}
          </select>
        </label>
        <button type="submit" disabled={!name.trim() || !selected || action.busy}>
          회사 팀 등록
        </button>
        <Result error={action.error} notice={action.notice} />
      </form>
    </details>
  );
}

function AttachIndependentTeam({ company }: { company: Company }) {
  const user = useSession();
  const dashboard = useApi('getDashboard', {}, !!user);
  const [teamId, setTeamId] = useState('');
  const action = useAction();
  const independent = independentAdminTeamIds(
    user?.admin_org_ids ?? [],
    dashboard.data?.company_contexts,
  );
  return (
    <details>
      <summary>기존 독립 팀 편입</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!user || !independent.includes(teamId)) return;
          void action.run(async () => {
            await attachIndependentCompanyTeam(company.id, teamId, user.email);
            setTeamId('');
          }, '관리하는 독립 팀을 이 회사에 편입했습니다.');
        }}
      >
        <label>
          편입할 독립 팀
          <select
            required
            value={teamId}
            disabled={action.busy || !dashboard.data}
            onChange={(event) => setTeamId(event.target.value)}
          >
            <option value="">내가 관리하는 독립 팀을 선택하세요</option>
            {independent.map((id, index) => (
              <option key={id} value={id}>
                관리 범위 {index + 1} · {id.slice(0, 8)}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={!teamId || !independent.includes(teamId) || action.busy}>
          선택 팀 편입
        </button>
        <Result error={action.error} notice={action.notice} />
      </form>
    </details>
  );
}

const roleLabels: Record<
  NonNullable<CompanyTeamMemberSnapshot['lookup']['membership_state']>,
  string
> = {
  absent: '미소속',
  inactive: '비활성',
  member: '팀원',
  admin: '팀 관리자',
};
const roleActions: Record<TeamRole, string> = {
  inactive: '팀 소속 해제',
  member: '팀원으로 지정',
  admin: '팀 관리자로 지정',
};

function CompanyTeamPanel({ company, team }: { company: Company; team: CompanyTeam }) {
  const [email, setEmail] = useState('');
  const [member, setMember] = useState<CompanyTeamMemberSnapshot>();
  const action = useAction();
  if (team.status === 'retired') return <p>{team.name} · 종료</p>;
  const path = { company_id: company.id, org_id: team.id };
  const current =
    member?.companyRevision === company.revision && member.lookup.team_revision === team.revision
      ? member
      : undefined;

  function changeMembership(role: TeamRole) {
    if (!current?.lookup.user_id || (role !== 'inactive' && !current.activeCompanyMember)) return;
    const body = companyTeamMembershipChange(company.revision, current.lookup, role);
    if (!body) return;
    const user_id = current.lookup.user_id;
    void action.run(async () => {
      await call('setCompanyTeamMembership', { path: { ...path, user_id }, body });
      setMember(undefined);
    }, '팀 구성원 권한을 저장했습니다.');
  }

  return (
    <details className="item">
      <summary>{team.name} · 활성</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setMember(undefined);
          void action.run(async () => {
            setMember(await lookupCompanyTeamMember(company.id, team.id, email.trim()));
          }, '');
        }}
      >
        <label>
          팀 구성원 이메일
          <input
            type="email"
            required
            value={email}
            disabled={action.busy}
            onChange={(event) => {
              setEmail(event.target.value);
              setMember(undefined);
            }}
          />
        </label>
        <button type="submit" disabled={action.busy || !email.trim()}>
          현재 팀 소속 확인
        </button>
      </form>
      {member && !current && (
        <p role="status">회사 또는 팀이 변경되었습니다. 소속을 다시 확인하세요.</p>
      )}
      {current?.lookup.membership_state && (
        <div className="row">
          <span>현재 소속 {roleLabels[current.lookup.membership_state]}</span>
          {(['member', 'admin', 'inactive'] as const).map((role) => (
            <button
              type="button"
              key={role}
              disabled={
                action.busy ||
                (role !== 'inactive' && !current.activeCompanyMember) ||
                !companyTeamMembershipChange(company.revision, current.lookup, role)
              }
              onClick={() => changeMembership(role)}
            >
              {roleActions[role]}
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className="danger"
        disabled={action.busy}
        onClick={() => {
          if (!window.confirm(`${team.name} 팀을 종료하고 팀 구성원의 접근을 중단할까요?`)) return;
          void action.run(
            () =>
              call('retireCompanyTeam', {
                path,
                body: {
                  expected_company_revision: company.revision,
                  expected_org_revision: team.revision,
                },
              }),
            '팀을 종료했습니다.',
          );
        }}
      >
        이 팀 종료
      </button>
      <Result error={action.error} notice={action.notice} />
    </details>
  );
}
