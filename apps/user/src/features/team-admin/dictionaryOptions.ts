import { queryOptions } from '@tanstack/react-query';
import type { Dictionary } from '@/shared/api/generated/types';
import { walkPages } from '@/shared/api/pagination';
export function dictionaryOptions(orgId: string) {
  return queryOptions({
    staleTime: 1000,
    queryKey: ['listDictionaries', { org_id: orgId }, 'directory'],
    queryFn: async ({ signal }) => {
      const items: Dictionary[] = [];
      for await (const dictionary of walkPages(
        'listDictionaries',
        { path: { org_id: orgId }, query: { limit: 100 } },
        signal,
      )) {
        items.push(dictionary);
      }
      return items;
    },
    retry: false,
  });
}
