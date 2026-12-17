import { expect, test, vi } from 'vitest';
import { runActionAndRefresh } from '@/shared/api/hooks';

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
