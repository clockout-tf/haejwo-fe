import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { autoRefreshable, MANUAL_REFRESH } from '../src/shared/api/refresh';

describe('수동 새로고침 전용 조회', () => {
  it('test_세션_동기화_무효화는_수동_전용_조회를_건너뛰고_나머지는_무효화한다', async () => {
    const client = new QueryClient();
    await client.prefetchQuery({ queryKey: ['getMe'], queryFn: () => ({ id: 'me' }) });
    await client.prefetchQuery({
      queryKey: ['getOpsUsage', 'service'],
      queryFn: () => ({ scope: 'service' }),
      meta: MANUAL_REFRESH,
    });

    await client.invalidateQueries({ predicate: autoRefreshable });

    expect(client.getQueryState(['getMe'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['getOpsUsage', 'service'])?.isInvalidated).toBe(false);
  });
});
