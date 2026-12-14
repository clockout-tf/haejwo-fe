import { expect, test, vi } from 'vitest';
import {
  attachIndependentCompanyTeam,
  companyTeamMembershipChange,
  independentAdminTeamIds,
  lookupCompanyTeamMember,
} from '@/features/company-admin/company-team-membership';
import { call } from '@/shared/api/client';

vi.mock('@/shared/api/client', () => ({ call: vi.fn() }));

test('팀 구성원 변경은 회사 버전과 서버 조회 버전·역할을 함께 전송한다', () => {
  expect(
    companyTeamMembershipChange(
      7,
      { user_id: 'member', membership_state: 'admin', team_revision: 9 },
      'member',
    ),
  ).toEqual({
    expected_company_revision: 7,
    expected_org_revision: 9,
    expected_active: true,
    expected_is_admin: true,
    active: true,
    is_admin: false,
  });
  expect(
    companyTeamMembershipChange(
      7,
      { user_id: 'member', membership_state: 'absent', team_revision: 9 },
      'admin',
    ),
  ).toEqual({
    expected_company_revision: 7,
    expected_org_revision: 9,
    expected_active: false,
    expected_is_admin: false,
    active: true,
    is_admin: true,
  });
  expect(
    companyTeamMembershipChange(
      7,
      { user_id: 'member', membership_state: 'member', team_revision: 9 },
      'inactive',
    ),
  ).toMatchObject({
    expected_active: true,
    expected_is_admin: false,
    active: false,
    is_admin: false,
  });
});

test('편입한 회사 팀은 독립 팀 관리·편입 목록에서 제외하며 기존 독립 팀 순서를 유지한다', () => {
  const actorTeams = ['first', 'attached', 'second'];
  expect(
    independentAdminTeamIds(actorTeams, [{ teams: [{ id: 'attached' }, { id: 'unmanaged' }] }]),
  ).toEqual(['first', 'second']);
  expect(independentAdminTeamIds(actorTeams, undefined)).toEqual(actorTeams);
});

test('최근 조회가 없거나 역할이 같으면 팀 구성원 변경을 만들지 않는다', () => {
  expect(
    companyTeamMembershipChange(
      7,
      { user_id: null, membership_state: null, team_revision: 9 },
      'admin',
    ),
  ).toBeUndefined();
  expect(
    companyTeamMembershipChange(
      7,
      { user_id: 'member', membership_state: 'inactive', team_revision: 9 },
      'inactive',
    ),
  ).toBeUndefined();
  expect(
    companyTeamMembershipChange(
      7,
      { user_id: 'member', membership_state: 'admin', team_revision: 9 },
      'admin',
    ),
  ).toBeUndefined();
});

test('팀원 조회 직후 목록 갱신이 늦어도 방금 조회한 회사·팀 버전을 함께 보관한다', async () => {
  vi.mocked(call)
    .mockResolvedValueOnce({ user_id: 'member', membership: { active: true } })
    .mockResolvedValueOnce({ user_id: 'member', membership_state: 'member', team_revision: 9 })
    .mockResolvedValueOnce({
      company_contexts: [
        { company: { id: 'company', revision: 8 }, membership: { active: true, is_admin: true } },
      ],
    });
  const current = await lookupCompanyTeamMember('company', 'team', 'member@example.test');
  expect(current).toEqual({
    activeCompanyMember: true,
    companyRevision: 8,
    lookup: { user_id: 'member', membership_state: 'member', team_revision: 9 },
  });
  expect(
    companyTeamMembershipChange(current.companyRevision, current.lookup, 'admin'),
  ).toMatchObject({
    expected_company_revision: 8,
    expected_org_revision: 9,
  });
});

test('팀 등록 응답 직후 편입은 갱신된 대상 회사 버전과 독립 팀 버전을 쓴다', async () => {
  vi.mocked(call).mockReset();
  vi.mocked(call)
    .mockResolvedValueOnce({ team_revision: 4 })
    .mockResolvedValueOnce({
      company_contexts: [
        {
          company: { id: 'other', revision: 21 },
          membership: { active: true, is_admin: true },
          teams: [],
        },
        {
          company: { id: 'company', revision: 8 },
          membership: { active: true, is_admin: true },
          teams: [{ id: 'registered' }],
        },
      ],
    })
    .mockResolvedValueOnce({ id: 'independent' });

  await attachIndependentCompanyTeam('company', 'independent', 'owner@example.test');

  expect(call).toHaveBeenNthCalledWith(1, 'adminLookupMember', {
    path: { org_id: 'independent' },
    body: { email: 'owner@example.test' },
  });
  expect(call).toHaveBeenNthCalledWith(2, 'getDashboard');
  expect(call).toHaveBeenNthCalledWith(3, 'attachCompanyTeam', {
    path: { company_id: 'company' },
    body: { org_id: 'independent', expected_org_revision: 4, expected_company_revision: 8 },
  });
});

test('새 회사 목록에서 이미 편입됐거나 관리자 권한을 잃은 경우 편입을 보내지 않는다', async () => {
  for (const scope of [
    { membership: { active: true, is_admin: true }, teams: [{ id: 'independent' }] },
    { membership: { active: true, is_admin: false }, teams: [] },
  ]) {
    vi.mocked(call).mockReset();
    vi.mocked(call)
      .mockResolvedValueOnce({ team_revision: 4 })
      .mockResolvedValueOnce({
        company_contexts: [{ company: { id: 'company', revision: 8 }, ...scope }],
      });

    await expect(
      attachIndependentCompanyTeam('company', 'independent', 'owner@example.test'),
    ).rejects.toThrow();
    expect(call).toHaveBeenCalledTimes(2);
  }
});
