import { infiniteQueryOptions } from '@tanstack/react-query';
import { fetchPage } from '@/shared/api/pagination';
export function companyMemberOptions(companyId: string) {
  return infiniteQueryOptions({
    staleTime: 1000,
    queryKey: ['listCompanyMembers', { company_id: companyId }, 'directory-pages'],
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      fetchPage(
        'listCompanyMembers',
        { path: { company_id: companyId }, query: { limit: 1000 } },
        pageParam,
        signal,
      ),
    getNextPageParam: (last, _pages, _param, params) => {
      if (last.next_cursor && params.includes(last.next_cursor)) return undefined;
      return last.next_cursor ?? undefined;
    },
    retry: false,
  });
}
