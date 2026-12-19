'use client';

import { useState } from 'react';
import { useSession } from '@/features/auth';
import { Modal } from '@/features/personalization';
import { call } from '@/shared/api/client';
import type { Company, CompanyMember, CompanyTeam } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, PageMore, Panel, QueryState, Result } from '@/shared/ui';
import { CompletionToast } from '@/shared/ui/CompletionToast';
import {
  attachIndependentCompanyTeam,
  type CompanyTeamMemberSnapshot,
  companyTeamMembershipChange,
  independentAdminTeamIds,
  lookupCompanyTeamMember,
  type TeamRole,
} from './company-team-membership';

export function CompanyTeams({ company, members }: { company: Company; members: CompanyMember[] }) {
  const [mode, setMode] = useState<'create' | 'attach' | null>(null);
  const [notice, setNotice] = useState('');
  function open(mode: 'create' | 'attach') {
    setNotice('');
    setMode(mode);
  }
  const teams = usePagedApi('listCompanyTeams', {
    path: { company_id: company.id },
    query: { limit: 100 },
  });
  return (
    <Panel
      title="회사 소속 팀"
      action={
        <div className="company-team-tools">
          <button
            type="button"
            className="secondary"
            aria-haspopup="dialog"
            onClick={() => open('attach')}
          >
            독립 팀 편입
          </button>
          <button
            type="button"
            className="primary"
            aria-haspopup="dialog"
            onClick={() => open('create')}
          >
            팀 등록
          </button>
        </div>
      }
    >
      {notice && <CompletionToast label={notice} />}
      {mode && (
        <CompanyTeamDialog
          company={company}
          members={members}
          mode={mode}
          onClose={() => setMode(null)}
          onSaved={(message) => {
            setMode(null);
            setNotice(message);
          }}
        />
      )}
      <QueryState query={teams}>
        {!teams.data?.items.length && <Empty text="등록된 팀이 없습니다." />}
        {!!teams.data?.items.length && (
          <div className="company-team-line company-columns">
            <span>팀 이름</span>
            <span>상태</span>
            <span>관리</span>
          </div>
        )}
        {teams.data?.items.map((team) => (
          <CompanyTeamPanel key={team.id} company={company} team={team} />
        ))}
        <PageMore query={teams} />
      </QueryState>
    </Panel>
  );
}

function CompanyTeamDialog({
  company,
  members,
  mode,
  onClose,
  onSaved,
}: {
  company: Company;
  members: CompanyMember[];
  mode: 'create' | 'attach';
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const creating = mode === 'create';
  const user = useSession();
  const dashboard = useApi('getDashboard', {}, !creating && !!user);
  const independent = independentAdminTeamIds(
    user?.admin_org_ids ?? [],
    dashboard.data?.company_contexts,
  );
  const [name, setName] = useState('');
  const [adminId, setAdminId] = useState('');
  const [teamId, setTeamId] = useState('');
  const action = useAction();
  const active = members.filter((member) => member.active);
  const canSave = creating
    ? !!name.trim() && active.some((member) => member.user_id === adminId)
    : !!user && dashboard.isSuccess && independent.includes(teamId);

  async function submit() {
    if (action.busy || !canSave) return;
    const message = await action.run(async () => {
      if (creating) {
        await call('createCompanyTeam', {
          path: { company_id: company.id },
          body: {
            name: name.trim(),
            initial_admin_id: adminId,
            expected_company_revision: company.revision,
          },
        });
        return '회사 팀을 등록했습니다.';
      }
      if (!user) return;
      await attachIndependentCompanyTeam(company.id, teamId, user.email);
      return '관리하는 독립 팀을 이 회사에 편입했습니다.';
    }, '');
    if (message) onSaved(message);
  }

  return (
    <Modal
      title={creating ? '팀 등록' : '독립 팀 편입'}
      open
      iconClose
      onClose={() => {
        if (!action.busy) onClose();
      }}
    >
      <p className="muted">{company.name}</p>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {creating ? (
          <>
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
                value={adminId}
                disabled={action.busy}
                onChange={(event) => setAdminId(event.target.value)}
              >
                <option value="">활성 회사 구성원을 선택합니다</option>
                {active.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.display_name}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <QueryState query={dashboard}>
            {independent.length === 0 ? (
              <Empty text="편입할 독립 팀이 없습니다." />
            ) : (
              <label>
                편입할 독립 팀
                <select
                  required
                  value={teamId}
                  disabled={action.busy}
                  onChange={(event) => setTeamId(event.target.value)}
                >
                  <option value="">내가 관리하는 독립 팀을 선택합니다</option>
                  {independent.map((id, index) => (
                    <option key={id} value={id}>
                      독립 팀 {index + 1} · {id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </QueryState>
        )}
        <Result error={action.error} notice="" />
        <div className="company-actions">
          <button type="button" className="secondary" disabled={action.busy} onClick={onClose}>
            취소
          </button>
          <button type="submit" disabled={action.busy || !canSave}>
            {creating ? '회사 팀 등록' : '선택 팀 편입'}
          </button>
        </div>
      </form>
    </Modal>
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
  if (team.status === 'retired')
    return (
      <div className="company-team-line muted">
        <span>{team.name}</span>
        <span>종료</span>
      </div>
    );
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
    <details className="company-team">
      <summary className="company-team-line">
        <strong>{team.name}</strong>
        <span className="company-team-active">활성</span>
        <span className="company-team-toggle">팀 관리</span>
      </summary>
      <div className="company-team-settings">
        <form
          className="company-controls"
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
          <p role="status">회사 또는 팀이 변경되었습니다. 소속을 다시 확인합니다.</p>
        )}
        {current?.lookup.membership_state && (
          <div className="company-team-roles">
            <span>현재 소속 {roleLabels[current.lookup.membership_state]}</span>
            {(['member', 'admin', 'inactive'] as const).map((role) => (
              <button
                type="button"
                className="secondary"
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
        <Result error={action.error} notice={action.notice} />
        <div className="company-team-retire">
          <span className="muted">팀을 종료하면 팀원의 접근 권한이 해제됩니다.</span>
          <button
            type="button"
            className="quiet company-remove"
            disabled={action.busy}
            onClick={() => {
              if (!window.confirm(`${team.name} 팀을 종료하고 팀 구성원의 접근을 중단합니다.`))
                return;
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
        </div>
      </div>
    </details>
  );
}
