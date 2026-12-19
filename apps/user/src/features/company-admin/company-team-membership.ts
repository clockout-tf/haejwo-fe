import { call } from '@/shared/api/client';
import type {
  Company,
  Dashboard,
  TeamMemberLookupResult,
  TeamMembershipSet,
} from '@/shared/api/generated/types';

export type TeamRole = 'member' | 'admin' | 'inactive';
export type CompanyTeamMemberSnapshot = {
  lookup: TeamMemberLookupResult;
  activeCompanyMember: boolean;
  companyRevision: number;
};

function requireManagedCompany(
  companyId: string,
  contexts: Dashboard['company_contexts'],
): Company {
  const scope = contexts?.find((item) => item.company.id === companyId);
  if (!scope?.membership.active || !scope.membership.is_admin)
    throw new Error('회사의 현재 관리자 권한을 확인합니다.');
  return scope.company;
}

export async function lookupCompanyTeamMember(
  companyId: string,
  teamId: string,
  email: string,
): Promise<CompanyTeamMemberSnapshot> {
  const companyMember = await call('lookupCompanyMember', {
    path: { company_id: companyId },
    body: { email },
  });
  const lookup = await call('adminLookupMember', {
    path: { org_id: teamId },
    body: { email },
  });
  if (!lookup.user_id || lookup.user_id !== companyMember.user_id)
    throw new Error('조회한 회사 구성원과 팀 계정이 일치하지 않습니다.');
  const { company_contexts } = await call('getDashboard');
  const company = requireManagedCompany(companyId, company_contexts);
  return {
    lookup,
    activeCompanyMember: !!companyMember.membership?.active,
    companyRevision: company.revision,
  };
}

export async function attachIndependentCompanyTeam(
  companyId: string,
  teamId: string,
  email: string,
): Promise<void> {
  const { team_revision } = await call('adminLookupMember', {
    path: { org_id: teamId },
    body: { email },
  });
  const { company_contexts } = await call('getDashboard');
  const company = requireManagedCompany(companyId, company_contexts);
  if (!independentAdminTeamIds([teamId], company_contexts).length)
    throw new Error('이미 회사에 편입된 팀입니다.');
  await call('attachCompanyTeam', {
    path: { company_id: companyId },
    body: {
      org_id: teamId,
      expected_org_revision: team_revision,
      expected_company_revision: company.revision,
    },
  });
}

export function independentAdminTeamIds(
  adminIds: readonly string[],
  companies?: ReadonlyArray<{ teams: ReadonlyArray<{ id: string }> }>,
): string[] {
  const companyTeams = new Set(companies?.flatMap(({ teams }) => teams.map(({ id }) => id)));
  return adminIds.filter((id) => !companyTeams.has(id));
}

export function companyTeamMembershipChange(
  companyRevision: number,
  current: TeamMemberLookupResult,
  role: TeamRole,
): TeamMembershipSet | undefined {
  if (!current.user_id || !current.membership_state) return;
  const active = role !== 'inactive';
  const isAdmin = role === 'admin';
  const expectedAdmin = current.membership_state === 'admin';
  const expectedActive = expectedAdmin || current.membership_state === 'member';
  if (active === expectedActive && isAdmin === expectedAdmin) return;
  return {
    expected_company_revision: companyRevision,
    expected_org_revision: current.team_revision,
    active,
    is_admin: isAdmin,
    expected_active: expectedActive,
    expected_is_admin: expectedAdmin,
  };
}
