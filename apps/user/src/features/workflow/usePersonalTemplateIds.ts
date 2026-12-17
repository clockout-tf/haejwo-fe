import { useEffect } from 'react';
import { usePagedApi } from '@/shared/api/hooks';

export function usePersonalTemplateIds(enabled: boolean): {
  ids: ReadonlySet<string> | undefined;
  error: Error | null;
} {
  const { data, error, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } =
    usePagedApi('listMyTemplates', { query: { limit: 100 } }, enabled);
  useEffect(() => {
    if (enabled && hasNextPage && !isFetchingNextPage && !isFetchNextPageError)
      void fetchNextPage();
  }, [enabled, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError]);
  return {
    ids: enabled && data && !hasNextPage ? new Set(data.items.map((item) => item.id)) : undefined,
    error,
  };
}
