import { describe, expect, it } from 'vitest';
import {
  buildDeleteConfirm,
  isDeleteImpactChanged,
} from '../src/features/lifecycle/team-disposition';
import { ApiError } from '../src/shared/api/client';
import contract from '../src/shared/api/generated/contract.json';
import type { DeleteImpact, Error as ErrorInfo } from '../src/shared/api/generated/types';
import { validate } from '../src/shared/api/schema';

const teamA = { org_id: '8f1d0c2e-5b7a-4c3e-9a1f-2b6d7e8c9a01', name: '가 팀', revision: 3 };
const teamB = { org_id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d', name: '나 팀', revision: 7 };
const impact: DeleteImpact = {
  id: '3c2b1a09-8f7e-4d6c-9b5a-0f1e2d3c4b5a',
  scope: 'account',
  affected_resources: [],
  impact_digest: 'a'.repeat(64),
  requires_confirmation: true,
  last_admin_teams: [teamA, teamB],
};
const confirmSchema = contract.operations.confirmDeletion.body;

describe('마지막 팀 관리자 탈퇴 확정 요청', () => {
  it('test_마지막_관리자_팀이_없으면_팀별_선택_없이_확정한다', () => {
    const body = buildDeleteConfirm({ ...impact, last_admin_teams: [] }, false, {});
    expect(body).toEqual({
      impact_digest: impact.impact_digest,
      remember_scope: false,
      confirmed: true,
    });
    expect(validate(confirmSchema, body)).toEqual([]);
  });

  it('test_모든_팀의_선택이_끝나기_전에는_확정_요청을_만들지_않는다', () => {
    expect(buildDeleteConfirm(impact, false, {})).toBeUndefined();
    expect(
      buildDeleteConfirm(impact, false, {
        [teamA.org_id]: { backup_choice: 'acknowledged', retention: 'retain_90d' },
        [teamB.org_id]: { backup_choice: 'skip' },
      }),
    ).toBeUndefined();
  });

  it('test_미리보기_팀마다_revision과_선택을_담아_확정한다', () => {
    const body = buildDeleteConfirm(impact, false, {
      [teamA.org_id]: { backup_choice: 'acknowledged', retention: 'retain_90d' },
      [teamB.org_id]: { backup_choice: 'skip', retention: 'delete_now' },
      '00000000-0000-4000-8000-000000000000': { backup_choice: 'skip', retention: 'delete_now' },
    });
    expect(body?.team_dispositions).toEqual([
      {
        org_id: teamA.org_id,
        expected_revision: 3,
        backup_choice: 'acknowledged',
        retention: 'retain_90d',
      },
      {
        org_id: teamB.org_id,
        expected_revision: 7,
        backup_choice: 'skip',
        retention: 'delete_now',
      },
    ]);
    expect(validate(confirmSchema, body)).toEqual([]);
  });

  it('test_삭제_영향_변경_오류만_재조회_대상으로_판단한다', () => {
    const info = (code: string) => ({ code }) as ErrorInfo;
    expect(isDeleteImpactChanged(new ApiError('변경', info('DELETE_IMPACT_CHANGED'), 409))).toBe(
      true,
    );
    expect(isDeleteImpactChanged(new ApiError('상태', info('INVALID_STATE'), 409))).toBe(false);
    expect(isDeleteImpactChanged(new Error('DELETE_IMPACT_CHANGED'))).toBe(false);
  });
});
