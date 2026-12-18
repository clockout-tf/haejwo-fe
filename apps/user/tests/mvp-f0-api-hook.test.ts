import { expect, test, vi } from 'vitest';
import { runActionAndRefresh, runActionWithBackgroundRefresh } from '@/shared/api/hooks';

test('요청 실패 시 재조회하지 않고 기존 화면 상태를 유지한다', async () => {
  const actionError = new Error('저장 요청 실패');
  const refresh = vi.fn<() => Promise<void>>();

  await expect(runActionAndRefresh(() => Promise.reject(actionError), refresh)).rejects.toBe(
    actionError,
  );
  expect(refresh).not.toHaveBeenCalled();
});

test('기본 요청은 느린 재조회 완료를 기다리지 않고 결과를 반환한다', async () => {
  let finishRefresh: (() => void) | undefined;
  const refresh = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finishRefresh = resolve;
      }),
  );
  const action = vi.fn().mockResolvedValue('저장됨');

  await expect(runActionWithBackgroundRefresh(action, refresh)).resolves.toBe('저장됨');
  expect(action).toHaveBeenCalledExactlyOnceWith();
  expect(refresh).toHaveBeenCalledExactlyOnceWith();
  finishRefresh?.();
});

test('읽기 전용 요청은 성공해도 캐시 무효화 경로를 건너뛴다', async () => {
  const outcome = await runActionAndRefresh(() => Promise.resolve('미리 보기'), undefined);

  expect(outcome).toEqual({ value: '미리 보기', refresh: { status: 'skipped' } });
});

test('기본 요청 실패도 원래 오류를 보존하고 재조회를 시작한다', async () => {
  const actionError = new Error('저장 요청 실패');
  const refresh = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

  await expect(
    runActionWithBackgroundRefresh(() => Promise.reject(actionError), refresh),
  ).rejects.toBe(actionError);
  expect(refresh).toHaveBeenCalledExactlyOnceWith();
});

test('실패 무효화를 끈 결정 요청은 실패 뒤 재조회를 생략한다', async () => {
  const actionError = new Error('결정 충돌');
  const refresh = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

  await expect(
    runActionWithBackgroundRefresh(() => Promise.reject(actionError), refresh, {
      invalidateOnFailure: false,
    }),
  ).rejects.toBe(actionError);
  expect(refresh).not.toHaveBeenCalled();
});

test('실패 무효화를 꺼도 성공 뒤 재조회는 유지한다', async () => {
  const refresh = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

  await expect(
    runActionWithBackgroundRefresh(() => Promise.resolve('승인됨'), refresh, {
      invalidateOnFailure: false,
    }),
  ).resolves.toBe('승인됨');
  expect(refresh).toHaveBeenCalledExactlyOnceWith();
});

test('대기 요청은 저장 성공과 재조회 실패를 분리해 반환한다', async () => {
  const saved = { revisionId: 'revision-1' };
  const refreshError = new Error('재조회 실패');

  const outcome = await runActionAndRefresh(
    () => Promise.resolve(saved),
    () => Promise.reject(refreshError),
  );

  expect(outcome.value).toBe(saved);
  expect(outcome.refresh).toEqual({ status: 'failed', error: refreshError });
});
