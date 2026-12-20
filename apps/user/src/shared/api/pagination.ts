import type { OperationId, Operations } from '@/shared/api/generated/types';
import { ApiError, call, type TypedOptions } from './client';

export type ListOperation = {
  [K in OperationId]: Operations[K]['data'] extends { items: unknown[]; next_cursor: string | null }
    ? K
    : never;
}[OperationId];

export type ListItem<K extends ListOperation> = Operations[K]['data']['items'][number];

export async function fetchPage<K extends ListOperation>(
  op: K,
  options: TypedOptions<K>,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<{ items: ListItem<K>[]; next_cursor: string | null }> {
  const query = { ...options.query, cursor: cursor ?? undefined } as Operations[K]['query'];
  return call(op, { ...options, query, signal });
}

// Only the few workflows requiring an exact resource across pages use this.
export async function* walkPages<K extends ListOperation>(
  op: K,
  options: TypedOptions<K>,
  signal?: AbortSignal,
) {
  const seen = new Set<string>();
  let cursor: string | null = null;
  do {
    const page: { items: ListItem<K>[]; next_cursor: string | null } = await fetchPage<K>(
      op,
      options,
      cursor,
      signal,
    );
    yield* page.items;
    cursor = page.next_cursor;
    if (cursor && seen.has(cursor))
      throw new ApiError('목록 상태가 변경되었습니다. 다시 조회해야 합니다.');
    if (cursor) seen.add(cursor);
  } while (cursor);
}

// 전체 목록이 있어야 기본값과 실행 가능 여부를 정확히 판단할 수 있는 경우에만 사용한다.
export async function collectPages<K extends ListOperation>(
  op: K,
  options: TypedOptions<K>,
  signal?: AbortSignal,
) {
  const items: ListItem<K>[] = [];
  for await (const item of walkPages(op, options, signal)) items.push(item);
  return { items, next_cursor: null };
}
