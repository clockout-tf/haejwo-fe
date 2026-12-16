import type { QueryClient } from '@tanstack/react-query';

export async function clearOperatorCache(queryClient: QueryClient): Promise<void> {
  const cancellation = queryClient.cancelQueries();
  queryClient.clear();
  await cancellation;
}
