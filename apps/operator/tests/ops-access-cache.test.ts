import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it } from 'vitest';
import { clearOperatorCache } from '../src/features/service-ops/operator-cache';

const operatorQueries = [
  ['고객 문의', ['listOpsSupportTickets']],
  ['회사', ['listOpsCompanies']],
  ['팀', ['listOpsTeams']],
  ['사용량', ['getOpsUsage']],
] as const;

describe.each(operatorQueries)('%s 권한 회수', (_label, queryKey) => {
  let queryClient: QueryClient;

  afterEach(() => queryClient?.clear());

  it('해당 운영 조회를 캐시에서 제거한다', async () => {
    queryClient = new QueryClient();
    queryClient.setQueryData(queryKey, { sensitive: true });

    await clearOperatorCache(queryClient);

    expect(queryClient.getQueryData(queryKey)).toBeUndefined();
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});

it('권한 회수 시 진행 중인 운영 조회를 취소한 뒤 전체 캐시를 비운다', async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  let markStarted: () => void = () => {};
  let aborted = false;
  const started = new Promise<void>((resolve) => {
    markStarted = resolve;
  });
  const pending = queryClient.fetchQuery({
    queryKey: ['listOpsSupportTickets'],
    queryFn: ({ signal }) =>
      new Promise<never>((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          aborted = true;
          reject(new Error('요청 취소'));
        });
        markStarted();
      }),
  });
  await started;

  await clearOperatorCache(queryClient);

  await expect(pending).rejects.toBeDefined();
  expect(aborted).toBe(true);
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
});
