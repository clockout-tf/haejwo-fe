import { usePagedApi } from '@/shared/api/hooks';

export function useTeamMembers(orgId: string) {
  return usePagedApi(
    'adminListTeamMembers',
    { path: { org_id: orgId }, query: { limit: 50 } },
    Boolean(orgId),
  );
}

export type TeamMembersQuery = ReturnType<typeof useTeamMembers>;
