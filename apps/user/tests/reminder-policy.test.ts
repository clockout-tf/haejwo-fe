import { expect, test } from 'vitest';
import {
  dueWarningCount,
  nextActiveWarning,
  nextWarning,
  warningInterval,
} from '@/features/reminder/policy';

const now = Date.parse('2026-12-18T00:00:00Z');

function request(
  overrides: Partial<{
    id: string;
    status: string;
    deadline_at: string | null;
    next_notify_at: string | null;
    kind: string;
  }> = {},
) {
  return {
    id: 'request-a',
    status: 'open',
    deadline_at: new Date(now + 20 * 60_000).toISOString(),
    next_notify_at: new Date(now - 1).toISOString(),
    kind: 'review',
    ...overrides,
  };
}

test('마감까지 남은 시간 구간별 반복 간격을 경계에서 적용한다', () => {
  expect(warningInterval(600_001, 30)).toBe(30 * 60_000);
  expect(warningInterval(600_000, 30)).toBe(60_000);
  expect(warningInterval(300_000, 30)).toBe(30_000);
  expect(warningInterval(180_000, 30)).toBe(15_000);
  expect(warningInterval(60_000, 30)).toBe(8_000);
  expect(warningInterval(30_000, 30)).toBe(4_000);
  expect(warningInterval(0, 30)).toBe(30 * 60_000);
});

test('기한 임박 삭제 경고를 먼저 고르고 나머지는 마감·ID 순으로 정한다', () => {
  const later = request({ id: 'later', deadline_at: new Date(now + 9 * 60_000).toISOString() });
  const urgent = request({
    id: 'urgent',
    kind: 'deletion_warning',
    deadline_at: new Date(now + 5 * 60_000).toISOString(),
  });
  const sameDeadline = request({
    id: 'same-deadline',
    deadline_at: new Date(now + 9 * 60_000).toISOString(),
  });

  expect(nextWarning([later, sameDeadline, urgent], now)?.id).toBe('urgent');
  expect(nextWarning([later, sameDeadline], now)?.id).toBe('later');
});

test('열린 알림 중 현재 시각까지 도달한 항목만 세고 선택한다', () => {
  const due = request({ id: 'due' });
  const future = request({ id: 'future', next_notify_at: new Date(now + 60_000).toISOString() });
  const closed = request({ id: 'closed', status: 'closed' });
  const unscheduled = request({ id: 'unscheduled', next_notify_at: null });

  expect(dueWarningCount([due, future, closed, unscheduled], now)).toBe(1);
  expect(nextWarning([due, future, closed, unscheduled], now)?.id).toBe('due');
});

test('같은 예약 시각은 한 번만 표시하고 서버가 시각을 갱신하면 다시 표시한다', () => {
  const due = request({
    id: 'repeat',
    next_notify_at: new Date(now - 2).toISOString(),
  });
  const seen = new Map([[due.id, due.next_notify_at || '']]);
  expect(nextActiveWarning([due], now, seen)).toBeUndefined();

  const rescheduled = { ...due, next_notify_at: new Date(now + 1).toISOString() };
  expect(nextActiveWarning([rescheduled], now, seen)).toBeUndefined();
  const dueAgain = { ...rescheduled, next_notify_at: new Date(now - 1).toISOString() };
  expect(nextActiveWarning([dueAgain], now, seen)?.id).toBe('repeat');
});
