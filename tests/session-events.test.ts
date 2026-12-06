import { afterEach, expect, it, vi } from 'vitest';
import { connectSessionEvents } from '@/features/auth/session-events';

class TestStream extends EventTarget {
  static opened: TestStream[] = [];
  onerror?: () => void;
  close = vi.fn();
  constructor() {
    super();
    TestStream.opened.push(this);
  }
}

afterEach(() => {
  TestStream.opened = [];
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('스트림 오류 후 연결을 닫고 REST 인증이 복구된 다음에만 다시 연결한다', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('EventSource', TestStream);
  const sync = vi.fn<() => Promise<boolean>>().mockResolvedValue(false);
  const stop = connectSessionEvents(sync, vi.fn());
  TestStream.opened[0].onerror?.();
  expect(TestStream.opened[0].close).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(2_000);
  expect(sync).toHaveBeenCalledTimes(2);
  expect(TestStream.opened).toHaveLength(1);
  sync.mockResolvedValue(true);
  await vi.advanceTimersByTimeAsync(4_000);
  expect(TestStream.opened).toHaveLength(2);
  stop();
  expect(TestStream.opened[1].close).toHaveBeenCalledOnce();
});

it('세션 종료 중 도착한 REST 응답은 재연결을 예약하지 않는다', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('EventSource', TestStream);
  let resolveSync: (value: boolean) => void = () => {};
  const promise = new Promise<boolean>((resolve) => {
    resolveSync = resolve;
  });
  const stop = connectSessionEvents(() => promise, vi.fn());
  TestStream.opened[0].onerror?.();
  stop();
  resolveSync(true);
  await vi.runAllTimersAsync();
  expect(TestStream.opened).toHaveLength(1);
});
