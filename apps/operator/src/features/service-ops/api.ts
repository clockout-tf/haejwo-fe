import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { call } from '@/shared/api/client';
import type { OpsTeam, OpsTeamMember, OpsUserLookupResult } from '@/shared/api/generated/types';

export function useOpsTeams(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['listOpsTeams', 'service-ops'],
    queryFn: ({ signal, pageParam }) =>
      call('listOpsTeams', { query: { limit: 100, cursor: pageParam ?? undefined }, signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (page, _pages, _last, cursors) =>
      page.next_cursor && !cursors.includes(page.next_cursor) ? page.next_cursor : undefined,
    enabled,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useAllOpsTeams() {
  const teams = useOpsTeams(true);
  const { hasNextPage, isFetching, error, fetchNextPage } = teams;
  useEffect(() => {
    if (hasNextPage && !isFetching && !error) void fetchNextPage();
  }, [hasNextPage, isFetching, error, fetchNextPage]);
  return teams;
}

export function useOpsServiceUsage() {
  return useQuery({
    queryKey: ['getOpsUsage', {}, { scope: 'service' }],
    queryFn: ({ signal }) => call('getOpsUsage', { query: { scope: 'service' }, signal }),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useOpsTeamMembers(orgId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['listOpsTeamMembers', orgId],
    queryFn: ({ signal, pageParam }) =>
      call('listOpsTeamMembers', {
        path: { org_id: orgId },
        query: { limit: 100, cursor: pageParam ?? undefined },
        signal,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    enabled: Boolean(enabled && orgId),
    retry: false,
    staleTime: 0,
  });
}

export async function lookupOpsUser(email: string, orgId?: string): Promise<OpsUserLookupResult> {
  return call('lookupOpsUser', {
    body: { email: email.trim(), ...(orgId ? { org_id: orgId } : {}) },
  });
}

export function teamListData(query: ReturnType<typeof useOpsTeams>) {
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? ([] as OpsTeam[]),
    totalCount: query.data?.pages[0]?.total_count,
  };
}

export function teamMemberData(query: ReturnType<typeof useOpsTeamMembers>) {
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? ([] as OpsTeamMember[]),
    revision: query.data?.pages[0]?.revision,
  };
}
