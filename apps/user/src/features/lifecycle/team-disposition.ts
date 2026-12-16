import type { ApiError } from '@/shared/api/client';
import type { DeleteConfirm, DeleteImpact, TeamDisposition } from '@/shared/api/generated/types';

export type TeamChoice = Partial<Pick<TeamDisposition, 'backup_choice' | 'retention'>>;

// 마지막 관리자 팀이 있으면 미리보기의 팀마다 선택이 끝나야 확정 요청을 만든다.
// 팀 목록과 revision은 미리보기 응답을 그대로 쓰고, 서버가 확정 시점에 다시 검사한다.
export function buildDeleteConfirm(
  impact: DeleteImpact,
  rememberScope: boolean,
  choices: Record<string, TeamChoice>,
): DeleteConfirm | undefined {
  const body: DeleteConfirm = {
    impact_digest: impact.impact_digest,
    remember_scope: rememberScope,
    confirmed: true,
  };
  if (!impact.last_admin_teams.length) return body;
  const dispositions: TeamDisposition[] = [];
  for (const team of impact.last_admin_teams) {
    const { backup_choice, retention } = choices[team.org_id] ?? {};
    if (!backup_choice || !retention) return undefined;
    dispositions.push({
      org_id: team.org_id,
      expected_revision: team.revision,
      backup_choice,
      retention,
    });
  }
  return { ...body, team_dispositions: dispositions };
}

// 서버가 digest·팀 revision·마지막 관리자 여부가 바뀌었다고 거부하면 새 미리보기가 필요하다.
export function isDeleteImpactChanged(error: unknown): boolean {
  return (
    error instanceof Error && (error as Partial<ApiError>).info?.code === 'DELETE_IMPACT_CHANGED'
  );
}
