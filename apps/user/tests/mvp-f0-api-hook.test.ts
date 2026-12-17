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

test('요청 성공 뒤 재조회가 실패해도 저장 결과를 보존하고 새로고침 실패를 구분한다', async () => {
  const saved = { revisionId: 'revision-1' };
  const refreshError = new Error('재조회 실패');
  const outcome = await runActionAndRefresh(
    () => Promise.resolve(saved),
    () => Promise.reject(refreshError),
  );

  expect(outcome.value).toBe(saved);
  expect(outcome.refresh).toEqual({ status: 'failed', error: refreshError });
});

test('요청과 재조회가 성공하면 최신 상태 동기화를 마친다', async () => {
  const refresh = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const outcome = await runActionAndRefresh(() => Promise.resolve('저장됨'), refresh);

  expect(outcome).toEqual({ value: '저장됨', refresh: { status: 'success' } });
  expect(refresh).toHaveBeenCalledExactlyOnceWith();
});

test('읽기 전용 요청은 성공해도 캐시 무효화 경로를 건너뛴다', async () => {
  const outcome = await runActionAndRefresh(() => Promise.resolve('미리 보기'), undefined);

  expect(outcome).toEqual({ value: '미리 보기', refresh: { status: 'skipped' } });
});

test('느린 관련 없는 재조회가 진행 중이어도 기본 요청 결과를 먼저 반환한다', async () => {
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
  expect(finishRefresh).toBeTypeOf('function');
  finishRefresh?.();
});

test('기본 요청이 실패해도 원래 오류를 보존하고 재조회를 시작한다', async () => {
  const actionError = new Error('저장 요청 실패');
  const refresh = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

  await expect(
    runActionWithBackgroundRefresh(() => Promise.reject(actionError), refresh),
  ).rejects.toBe(actionError);
  expect(refresh).toHaveBeenCalledExactlyOnceWith();
});

test('실패 무효화를 끈 결정 요청은 재조회를 시작하지 않는다', async () => {
  const actionError = new Error('결정 충돌');
  const refresh = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

  await expect(
    runActionWithBackgroundRefresh(() => Promise.reject(actionError), refresh, {
      invalidateOnFailure: false,
    }),
  ).rejects.toBe(actionError);
  expect(refresh).not.toHaveBeenCalled();
});

test('실패 무효화를 꺼도 결정 성공 시 목록 재조회를 시작한다', async () => {
  const refresh = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);

  await expect(
    runActionWithBackgroundRefresh(() => Promise.resolve('승인됨'), refresh, {
      invalidateOnFailure: false,
    }),
  ).resolves.toBe('승인됨');
  expect(refresh).toHaveBeenCalledExactlyOnceWith();
});
