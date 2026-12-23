import {
  infiniteQueryOptions,
  queryOptions,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useRef, useState } from 'react';
import type { OperationId } from '@/shared/api/generated/types';
import { call, StaleResponseError, type TypedOptions } from './client';
import { collectPages, fetchPage, type ListOperation } from './pagination';

export type ActionRefreshResult<T> =
  | { value: T; refresh: { status: 'success' | 'skipped' } }
  | { value: T; refresh: { status: 'failed'; error: unknown } };

export async function runActionAndRefresh<T>(
  action: () => Promise<T>,
  refresh?: () => Promise<void>,
): Promise<ActionRefreshResult<T>> {
  const value = await action();
  if (!refresh) return { value, refresh: { status: 'skipped' } };

  try {
    await refresh();
    return { value, refresh: { status: 'success' } };
  } catch (error) {
    return { value, refresh: { status: 'failed', error } };
  }
}

export async function runActionWithBackgroundRefresh<T>(
  action: () => Promise<T>,
  refresh?: () => Promise<void>,
  options: { invalidateOnFailure?: boolean } = {},
): Promise<T> {
  let succeeded = false;
  try {
    const value = await action();
    succeeded = true;
    return value;
  } finally {
    if (refresh && (succeeded || options.invalidateOnFailure !== false))
      void refresh().catch(() => undefined);
  }
}

function retryStaleRead(failures: number, error: Error): boolean {
  return failures === 0 && error instanceof StaleResponseError;
}

// Reuse reads across components mounting together. Mutations and sync still invalidate immediately.
const mountWindowMs = 1000;

export function useApi<K extends OperationId>(op: K, opts: TypedOptions<K> = {}, enabled = true) {
  return useQuery({
    queryKey: [op, opts.path || {}, opts.query || {}],
    queryFn: ({ signal }) => call(op, { ...opts, signal }),
    enabled,
    retry: op === 'getRequest' ? false : retryStaleRead,
    retryDelay: 250,
    staleTime: op === 'getDashboard' || op === 'getSettings' ? mountWindowMs : 0,
  });
}
export function useCompleteList<K extends ListOperation>(
  op: K,
  opts: TypedOptions<K> = {},
  enabled = true,
) {
  return useQuery({ ...completeListOptions(op, opts), enabled });
}
export function completeListOptions<K extends ListOperation>(op: K, opts: TypedOptions<K> = {}) {
  return queryOptions({
    queryKey: [op, opts.path || {}, opts.query || {}, 'complete'],
    queryFn: ({ signal }) => collectPages(op, opts, signal),
    staleTime: op === 'listSources' ? mountWindowMs : 0,
    retry: retryStaleRead,
    retryDelay: 250,
  });
}

export function pageOptions<K extends ListOperation>(op: K, opts: TypedOptions<K> = {}) {
  return infiniteQueryOptions({
    queryKey: [op, opts.path || {}, opts.query || {}, 'pages'],
    queryFn: ({ signal, pageParam }) => fetchPage(op, opts, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage, _pages, _lastParam, params) =>
      lastPage.next_cursor && !params.includes(lastPage.next_cursor)
        ? lastPage.next_cursor
        : undefined,
    retry: retryStaleRead,
    retryDelay: 250,
    staleTime:
      op === 'listWorkflows' ||
      op === 'listReceivedReports' ||
      op === 'listEvidence' ||
      op === 'listConfirmations'
        ? mountWindowMs
        : 0,
  });
}

export function usePagedApi<K extends ListOperation>(
  op: K,
  opts: TypedOptions<K> = {},
  enabled = true,
) {
  const query = useInfiniteQuery({ ...pageOptions(op, opts), enabled });
  return {
    ...query,
    data: query.data && {
      items: query.data.pages.flatMap((page) => page.items),
      next_cursor: query.data.pages.at(-1)?.next_cursor ?? null,
    },
  };
}
export function useAction() {
  const client = useQueryClient();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  type RunOptions = {
    awaitInvalidation?: boolean;
    invalidateQueries?: boolean;
    invalidateOnFailure?: boolean;
  };
  async function run<T>(
    fn: () => Promise<T>,
    message = '서버 응답을 받았습니다. 최신 상태를 확인하시기 바랍니다.',
    options: RunOptions = {},
  ): Promise<T | undefined> {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    setNotice('');
    try {
      const shouldInvalidate = options.invalidateQueries !== false;
      if (!options.awaitInvalidation) {
        const value = await runActionWithBackgroundRefresh(
          fn,
          shouldInvalidate ? () => client.invalidateQueries() : undefined,
          { invalidateOnFailure: options.invalidateOnFailure },
        );
        setNotice(message);
        return value;
      }

      const outcome = await runActionAndRefresh(
        fn,
        shouldInvalidate ? () => client.invalidateQueries({}, { throwOnError: true }) : undefined,
      );
      if (outcome.refresh.status === 'failed') {
        setError(
          new Error(
            '변경은 저장됐지만 최신 상태를 다시 불러오지 못했습니다. 다시 조회해야 합니다.',
            {
              cause: outcome.refresh.error,
            },
          ),
        );
      }
      setNotice(outcome.refresh.status === 'failed' ? '저장 완료 · 최신 상태 확인 필요' : message);
      return outcome.value;
    } catch (e) {
      setError(e);
      return undefined;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { run, busy, error, notice };
}
