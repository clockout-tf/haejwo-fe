import { useEffect } from 'react';
import type { PersonalTemplate } from '@/shared/api/generated/types';
import { usePagedApi } from '@/shared/api/hooks';

export function usePersonalTemplates(enabled: boolean): {
  templates: PersonalTemplate[] | undefined;
  ids: ReadonlySet<string> | undefined;
  error: Error | null;
  isLoading: boolean;
} {
  const query = usePagedApi('listMyTemplates', { query: { limit: 100 } }, enabled);
  useEffect(() => {
    if (enabled && query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError)
      void query.fetchNextPage();
  }, [
    enabled,
    query.fetchNextPage,
    query.hasNextPage,
    query.isFetchingNextPage,
    query.isFetchNextPageError,
  ]);
  const complete = enabled && query.data !== undefined && !query.hasNextPage;
  const templates = complete && query.data ? query.data.items : undefined;
  return {
    templates,
    ids: templates ? new Set(templates.map((item) => item.id)) : undefined,
    error: query.error,
    isLoading: enabled && !complete && !query.error,
  };
}
