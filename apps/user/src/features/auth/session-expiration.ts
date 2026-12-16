import type { QueryClient } from '@tanstack/react-query';

export function expireSession(queryClient: QueryClient, markExpired: () => void): void {
  markExpired();
  void queryClient.cancelQueries();
  queryClient.clear();
}
